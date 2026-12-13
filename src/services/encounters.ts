import {
  collection,
  deleteDoc,
  doc,
  endAt,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAt,
} from "firebase/firestore";

import { ENCOUNTER_COOLDOWN_MS, ENCOUNTER_RADIUS_M } from "../lib/constants";
import type { Presence } from "../lib/encounter";
import { shouldCountEncounter } from "../lib/encounter";
import { db } from "../lib/firebase";
import { encodeGeohash, geohashRanges, LatLng } from "../lib/geo";
import { toEncounter } from "../lib/mappers";
import type { Encounter } from "../lib/models";
import { toDate } from "../lib/time";

const locationRef = (uid: string) => doc(db, "locations", uid);
const encounterRef = (uid: string, otherUid: string) => doc(db, "users", uid, "encounters", otherUid);

/** 位置は小数点以下 4 桁（約 10m）に丸めて保存し、必要以上に細かい位置を公開しない */
const round = (value: number) => Math.round(value * 10_000) / 10_000;

/** すれ違い検出のために自分の現在地を公開する */
export const updatePresence = (uid: string, location: LatLng) => {
  const rounded = { latitude: round(location.latitude), longitude: round(location.longitude) };
  return setDoc(locationRef(uid), {
    geohash: encodeGeohash(rounded),
    lat: rounded.latitude,
    lng: rounded.longitude,
    updatedAt: serverTimestamp(),
  });
};

/** 公開していた現在地を消す（すれ違い OFF・アプリを閉じたとき） */
export const clearPresence = async (uid: string) => {
  try {
    await deleteDoc(locationRef(uid));
  } catch (error) {
    console.warn("位置情報の削除に失敗しました", error);
  }
};

/** 近くにいる人の位置を取得する（ルールに合わせて 1 クエリ 100 件まで） */
export const fetchNearbyPresences = async (center: LatLng): Promise<Presence[]> => {
  const ranges = geohashRanges(center, ENCOUNTER_RADIUS_M * 2);
  const snapshots = await Promise.all(
    ranges.map(([start, end]) =>
      getDocs(
        query(collection(db, "locations"), orderBy("geohash"), startAt(start), endAt(end), limit(100))
      )
    )
  );
  const presences: Presence[] = [];
  for (const snap of snapshots) {
    for (const d of snap.docs) {
      const data = d.data();
      const updatedAt = toDate(data.updatedAt);
      if (typeof data.lat !== "number" || typeof data.lng !== "number" || !updatedAt) continue;
      presences.push({ uid: d.id, latitude: data.lat, longitude: data.lng, updatedAtMs: updatedAt.getTime() });
    }
  }
  return presences;
};

/**
 * すれ違いを自分側に記録する。前回から一定時間たっていなければ数えない。
 * 新しく数えたら true。
 */
export const recordEncounter = (uid: string, otherUid: string, nowMs = Date.now()) =>
  runTransaction(db, async (tx) => {
    const ref = encounterRef(uid, otherUid);
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, { count: 1, firstAt: serverTimestamp(), lastAt: serverTimestamp() });
      return true;
    }
    const lastAt = toDate(snap.data().lastAt);
    if (!shouldCountEncounter(lastAt?.getTime(), nowMs, ENCOUNTER_COOLDOWN_MS)) return false;
    tx.update(ref, { count: increment(1), lastAt: serverTimestamp() });
    return true;
  });

/** すれ違った人の一覧（最近すれ違った順） */
export const subscribeEncounters = (
  uid: string,
  onChange: (encounters: Encounter[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(collection(db, "users", uid, "encounters"), orderBy("lastAt", "desc")),
    (snap) => onChange(snap.docs.map((d) => toEncounter(d.id, d.data()))),
    onError
  );

/** 特定の相手とのすれ違い記録 */
export const subscribeEncounterWith = (
  uid: string,
  otherUid: string,
  onChange: (encounter: Encounter | null) => void
) =>
  onSnapshot(
    encounterRef(uid, otherUid),
    (snap) => onChange(snap.exists() ? toEncounter(snap.id, snap.data()) : null),
    () => onChange(null)
  );
