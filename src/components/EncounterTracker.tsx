import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

import { useCurrentLocation } from "../contexts/LocationContext";
import { useSession } from "../contexts/SessionContext";
import {
  ENCOUNTER_ACTIVE_WINDOW_MS,
  ENCOUNTER_RADIUS_M,
  PRESENCE_UPLOAD_INTERVAL_MS,
} from "../lib/constants";
import { findEncounterCandidates } from "../lib/encounter";
import {
  clearPresence,
  fetchNearbyPresences,
  recordEncounter,
  updatePresence,
} from "../services/encounters";

/**
 * すれ違いの検出（画面には何も表示しない）。
 * すれ違い ON の間、アプリを開いている間だけ 1 分ごとに現在地を公開し、近くにいる人を記録する。
 * OFF にしたとき・アプリを閉じたときは公開していた位置を消す。
 */
export function EncounterTracker() {
  const { user, settings, blockedUserIds } = useSession();
  const { location } = useCurrentLocation();
  const uid = user?.uid ?? null;
  const enabled = settings.encounterEnabled;

  const locationRef = useRef(location);
  const blockedRef = useRef(blockedUserIds);
  const enabledRef = useRef(enabled);
  const lastRunAt = useRef(0);
  const running = useRef(false);

  // 非同期の確認処理から最新の値を読めるよう、描画のあとで ref に写す
  // （下の effect より先に宣言して、同じ描画では先に走らせる）
  useEffect(() => {
    locationRef.current = location;
    blockedRef.current = blockedUserIds;
    enabledRef.current = enabled;
  }, [location, blockedUserIds, enabled]);

  const tick = useCallback(async () => {
    const current = locationRef.current;
    if (!uid || !current || running.current) return;
    if (Date.now() - lastRunAt.current < PRESENCE_UPLOAD_INTERVAL_MS) return;
    running.current = true;
    lastRunAt.current = Date.now();
    try {
      await updatePresence(uid, current);
      // 書き込み中にオフにされた・アプリが閉じられた場合は、書いたばかりの位置を消して終える
      if (!enabledRef.current || AppState.currentState === "background") {
        await clearPresence(uid);
        return;
      }
      const others = await fetchNearbyPresences(current);
      const candidates = findEncounterCandidates({ uid, ...current }, others, Date.now(), {
        radiusM: ENCOUNTER_RADIUS_M,
        activeWindowMs: ENCOUNTER_ACTIVE_WINDOW_MS,
      }).filter((c) => !blockedRef.current.has(c.uid));
      for (const candidate of candidates) {
        await recordEncounter(uid, candidate.uid);
      }
    } catch (error) {
      console.warn("すれ違いの確認に失敗しました", error);
    } finally {
      running.current = false;
    }
  }, [uid]);

  // OFF にしたら公開中の位置を消す
  useEffect(() => {
    if (uid && !enabled) {
      lastRunAt.current = 0;
      clearPresence(uid);
    }
  }, [uid, enabled]);

  // 位置が変わったとき＋一定間隔で確認する（止まっていても位置の公開を更新し続ける）
  useEffect(() => {
    if (!uid || !enabled) return;
    tick();
    const timer = setInterval(tick, PRESENCE_UPLOAD_INTERVAL_MS / 2);
    return () => clearInterval(timer);
  }, [uid, enabled, tick, location]);

  // アプリを閉じたら位置を消し、戻ったらすぐ確認する
  useEffect(() => {
    if (!uid || !enabled) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        lastRunAt.current = 0;
        tick();
      } else if (state === "background") {
        clearPresence(uid);
      }
    });
    return () => subscription.remove();
  }, [uid, enabled, tick]);

  return null;
}
