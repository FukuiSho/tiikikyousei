/**
 * デモイベントの「デモ参加者」と「デモで歩く」の純粋関数。
 * デモ参加者の位置は時刻だけで決まる（startedAt からの経過時間）。全員の端末で同じ位置に見えるようにするため。
 */
import { ARRIVAL_RADIUS_M, WALK_METERS_PER_MIN } from "./eta";
import { LatLng, offsetByMeters } from "./geo";
import { flatToPath, pathLength, pointAlong } from "./route";

/** デモイベントに付けるタグ（一覧はこのタグで探す） */
export const DEMO_TAG = "デモ";
/** デモイベントを作るときのデモ参加者の人数（ルールの上限は 6 人） */
export const DEMO_BOT_COUNT = 4;
/** デモ参加者の速さ（m/秒）。歩く速さ（約 1.33m/秒）の 3 倍にして、数分で集合の様子が見られるようにする */
export const DEMO_BOT_SPEED_MPS = 4;
/** 到着してから最初に戻るまでの待ち時間 */
export const DEMO_ARRIVED_HOLD_MS = 45_000;
/** 周期の下限（経路がとても短くても、到着の様子が見えるように） */
const MIN_CYCLE_MS = 60_000;
/** 「デモで歩く」の歩く速さ（m/秒） */
export const DEMO_WALK_MPS = WALK_METERS_PER_MIN / 60;
/** 「デモで歩く」の早送りの倍率 */
export const DEMO_FAST_FORWARD = 4;

const NICKNAMES = ["さくら", "はると", "ゆい", "そうた", "みお", "けんじ", "あおい", "ひなた", "りく", "ことね"];

/** 同じ seed なら同じ並びになる乱数（mulberry32） */
export const seededRandom = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** 文字列から seed を作る（FNV-1a）。人ごと・イベントごとに違う出発点にするため */
export const hashSeed = (text: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** デモ参加者の名前（日本語のニックネーム +「（デモ）」）。seed ごとに選び方が変わる */
export const pickDemoNames = (count: number, seed: number): string[] => {
  const random = seededRandom(seed);
  const pool = [...NICKNAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return Array.from({ length: count }, (_, i) => `${pool[i % pool.length]}（デモ）`);
};

/** center の周り minM〜maxM の範囲に、向きが重ならないよう count 個の点を置く */
export const scatterAround = (center: LatLng, count: number, seed: number, minM: number, maxM: number): LatLng[] => {
  const random = seededRandom(seed);
  const base = random() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = base + (i / Math.max(1, count)) * Math.PI * 2 + (random() - 0.5) * (Math.PI / Math.max(2, count));
    const distance = minM + random() * (maxM - minM);
    return offsetByMeters(center, distance * Math.cos(angle), distance * Math.sin(angle));
  });
};

/** デモ参加者の出発点（目的地の周り 400〜900m） */
export const demoStartPoints = (destination: LatLng, count: number, seed: number): LatLng[] =>
  scatterAround(destination, count, seed, 400, 900);

/** 保存されている形のデモ参加者（path は [lat, lng, …] の平らな配列） */
export type DemoBotLike = { path: readonly number[]; speed: number };

const ms = (value: Date | number) => (typeof value === "number" ? value : value.getTime());

/** 出発から最後まで歩くのにかかる時間 */
export const botTravelMs = (bot: DemoBotLike): number =>
  bot.speed > 0 ? (pathLength(flatToPath(bot.path)) / bot.speed) * 1000 : 0;

/** 繰り返しの周期: いちばん遅い人が着いてから少し待つまで */
export const demoCycleMs = (bots: readonly DemoBotLike[]): number =>
  Math.max(MIN_CYCLE_MS, Math.ceil(Math.max(0, ...bots.map(botTravelMs)) + DEMO_ARRIVED_HOLD_MS));

export type BotState = {
  position: LatLng;
  /** 出発点から進んだ道のり */
  traveled: number;
  /** 目的地までの残りの道のり */
  remaining: number;
  arrived: boolean;
};

/**
 * デモ参加者の now の位置。startedAt からの経過時間を周期で割った余りだけで決まる。
 * 開始前（端末の時計のずれなど）は出発点にいる。
 */
export const botPosition = (
  bot: DemoBotLike,
  startedAt: Date | number,
  now: Date | number,
  cycleMs: number
): BotState => {
  const path = flatToPath(bot.path);
  const total = pathLength(path);
  const elapsed = Math.max(0, ms(now) - ms(startedAt));
  const phase = cycleMs > 0 ? elapsed % cycleMs : elapsed;
  const traveled = Math.min(total, (phase / 1000) * Math.max(0, bot.speed));
  const remaining = Math.max(0, total - traveled);
  return { position: pointAlong(path, traveled), traveled, remaining, arrived: remaining <= ARRIVAL_RADIUS_M };
};

/** 「デモで歩く」: 基準の時刻 sinceMs に baseAlong まで進んでいて、そこから mps で歩いたときの道のり */
export const walkedDistance = (baseAlong: number, sinceMs: number, nowMs: number, mps: number, total: number): number =>
  Math.min(total, Math.max(0, baseAlong + (Math.max(0, nowMs - sinceMs) / 1000) * mps));
