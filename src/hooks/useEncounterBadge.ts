import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import { useEncounters } from "./useEncounters";

/** ホーム（すれ違い訪問者の部屋）を最後に見た時刻を端末に保存し、それ以降のすれ違いを「新着」として数える */
const keyOf = (uid: string) => `encounters:lastSeenAt:${uid}`;
const listeners = new Set<(uid: string, at: number) => void>();
const cache = new Map<string, number>();

/** ホームを開いたときに呼ぶ。新着の数が 0 に戻る */
export const markEncountersSeen = async (uid: string, at: number = Date.now()) => {
  cache.set(uid, at);
  listeners.forEach((listener) => listener(uid, at));
  await AsyncStorage.setItem(keyOf(uid), String(at)).catch(() => undefined);
};

/** 最後に見た時刻（まだ一度も見ていなければ 0） */
export const useEncountersLastSeen = (uid: string): number | null => {
  const [state, setState] = useState<{ uid: string; at: number } | null>(() =>
    cache.has(uid) ? { uid, at: cache.get(uid)! } : null
  );
  useEffect(() => {
    let active = true;
    const listener = (changedUid: string, at: number) => {
      if (changedUid === uid) setState({ uid, at });
    };
    listeners.add(listener);
    if (!cache.has(uid)) {
      AsyncStorage.getItem(keyOf(uid))
        .then((value) => {
          if (!active || cache.has(uid)) return;
          const at = value ? Number(value) || 0 : 0;
          cache.set(uid, at);
          setState({ uid, at });
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, [uid]);
  return state && state.uid === uid ? state.at : null;
};

/** 前回ホームを見たあとに新しくすれ違った（回数が増えた）人の数 */
export const useNewEncounterCount = (uid: string): number => {
  const { encounters } = useEncounters(uid);
  const lastSeen = useEncountersLastSeen(uid);
  if (lastSeen === null) return 0;
  return encounters.filter((e) => (e.lastAt?.getTime() ?? 0) > lastSeen).length;
};
