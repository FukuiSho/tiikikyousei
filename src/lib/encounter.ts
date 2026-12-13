import { distanceMeters, LatLng } from "./geo";

/** 他のユーザーの直近の位置（locations コレクションの 1 件） */
export type Presence = LatLng & { uid: string; updatedAtMs: number };

export type EncounterCandidate = { uid: string; distanceM: number };

export type EncounterOptions = {
  radiusM: number;
  activeWindowMs: number;
};

/**
 * 自分の近くにいて、最近位置を更新した人を探す。
 * 自分・古い位置・遠い人は除き、同じ人が重複していたら近いほうを使う。
 */
export const findEncounterCandidates = (
  me: LatLng & { uid: string },
  others: Presence[],
  nowMs: number,
  { radiusM, activeWindowMs }: EncounterOptions
): EncounterCandidate[] => {
  const nearest = new Map<string, number>();
  for (const other of others) {
    if (other.uid === me.uid) continue;
    if (nowMs - other.updatedAtMs > activeWindowMs) continue;
    if (other.updatedAtMs - nowMs > activeWindowMs) continue; // 端末時計のずれが大きすぎるもの
    const d = distanceMeters(me, other);
    if (d > radiusM) continue;
    const prev = nearest.get(other.uid);
    if (prev === undefined || d < prev) nearest.set(other.uid, d);
  }
  return [...nearest.entries()]
    .map(([uid, distanceM]) => ({ uid, distanceM }))
    .sort((a, b) => a.distanceM - b.distanceM);
};

/** 前回のすれ違いから cooldownMs 以上たっていれば新しいすれ違いとして数える */
export const shouldCountEncounter = (
  lastAtMs: number | null | undefined,
  nowMs: number,
  cooldownMs: number
): boolean => lastAtMs == null || nowMs - lastAtMs >= cooldownMs;

export const isSameLocalDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export type EncounterStats = {
  /** すれ違った人数 */
  people: number;
  /** すれ違いの合計回数 */
  total: number;
  /** 今日すれ違った人数 */
  today: number;
};

export const summarizeEncounters = (
  encounters: { count: number; lastAt: Date | null }[],
  now: Date
): EncounterStats => ({
  people: encounters.length,
  total: encounters.reduce((sum, e) => sum + Math.max(0, e.count || 0), 0),
  today: encounters.filter((e) => e.lastAt && isSameLocalDay(e.lastAt, now)).length,
});
