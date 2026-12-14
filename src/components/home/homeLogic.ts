import { PROFILE_TIER_CLOSED, PROFILE_TIER_ONE_MESSAGE, PROFILE_TIER_TAGS } from "../../lib/constants";
import { isSameLocalDay } from "../../lib/encounter";
import { profileTier } from "../../lib/profileTier";

/* ---------- 時間帯とあいさつ ---------- */

export type DayPeriod = "morning" | "day" | "evening" | "night";

/** 時刻（0〜23 時）から時間帯を決める。部屋の窓の空もこれに合わせる */
export const dayPeriod = (hour: number): DayPeriod => {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
};

const GREETINGS: Record<DayPeriod, string> = {
  morning: "おはようございます",
  day: "こんにちは",
  evening: "こんばんは",
  night: "こんばんは",
};

export const greetingFor = (period: DayPeriod): string => GREETINGS[period];

/* ---------- 今日の要約 ---------- */

export type TodaySummary = {
  /** 今日すれ違った人数 */
  today: number;
  /** 前回ホームを見たあとに来た人数（新しい訪問者。部屋と一覧の NEW と同じ人） */
  newcomers: number;
  /** これまでにすれ違った人数 */
  people: number;
  /** すれ違いの合計回数 */
  total: number;
};

export const summarizeToday = (
  encounters: readonly { uid: string; count: number; lastAt: Date | null }[],
  now: Date,
  newUids: ReadonlySet<string>
): TodaySummary => ({
  today: encounters.filter((e) => e.lastAt && isSameLocalDay(e.lastAt, now)).length,
  newcomers: encounters.filter((e) => newUids.has(e.uid)).length,
  people: encounters.length,
  total: encounters.reduce((sum, e) => sum + Math.max(0, e.count || 0), 0),
});

/** あいさつの下に出す一文 */
export const todayLead = (s: TodaySummary): string => {
  if (s.people === 0) return "すれ違った人が、あなたの部屋に遊びに来ます";
  if (s.newcomers > 0) {
    return s.today > 0
      ? `今日は${s.today}人とすれ違い、新しい訪問者が${s.newcomers}人います`
      : `新しい訪問者が${s.newcomers}人来ています`;
  }
  if (s.today > 0) return `今日は${s.today}人が遊びに来ました`;
  return "今日はまだ誰も来ていません";
};

/* ---------- プロフィールの公開段階 ---------- */

export type TierStep = { at: number; label: string; short: string; reached: boolean };

export type TierProgress = {
  /** 1 回・3 回・5 回の各段階 */
  steps: TierStep[];
  /** 段階と段階のあいだの進み具合（0〜1） */
  segments: number[];
  /** 見られる段階の数（0〜3） */
  level: number;
  /** 次の段階まであと何回か（すべて見られるなら null） */
  remaining: number | null;
  nextLabel: string | null;
  allOpen: boolean;
};

const STEP_DEFS = [
  { at: PROFILE_TIER_ONE_MESSAGE, label: "ひとこと", short: "ひとこと" },
  { at: PROFILE_TIER_TAGS, label: "趣味・興味タグ", short: "タグ" },
  { at: PROFILE_TIER_CLOSED, label: "限定プロフィール", short: "限定" },
] as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** すれ違った回数から、公開段階の進み具合をまとめる（友達はすべて見られる） */
export const tierProgress = (count: number, isFriend = false): TierProgress => {
  const tier = profileTier(count, isFriend);
  const flags = [tier.oneMessage, tier.tags, tier.closed];
  const n = Math.max(0, Math.floor(count));
  return {
    steps: STEP_DEFS.map((d, i) => ({ at: d.at, label: d.label, short: d.short, reached: flags[i] })),
    segments: STEP_DEFS.slice(1).map((d, i) =>
      isFriend ? 1 : clamp01((n - STEP_DEFS[i].at) / (d.at - STEP_DEFS[i].at))
    ),
    level: flags.filter(Boolean).length,
    remaining: tier.remainingToNext,
    nextLabel: tier.nextLabel,
    allOpen: tier.closed,
  };
};

const LEVEL_LABELS = ["未公開", "ひとこと", "タグまで", "限定公開"] as const;

/** 一覧の行に出す段階の短い名前 */
export const tierLevelLabel = (level: number): string =>
  LEVEL_LABELS[Math.min(LEVEL_LABELS.length - 1, Math.max(0, Math.floor(level)))];

/* ---------- 部屋の中の立ち位置 ---------- */

/** 人の左上の座標が動ける範囲 */
export type RoomArea = { minX: number; maxX: number; minY: number; maxY: number };

/** 持ち場（中心の座標と、うろうろしてよい半径） */
export type Spot = { cx: number; cy: number; rx: number; ry: number };

/** 文字列から決まる 0〜1 の値（人ごとに位置を少しずらす） */
export const hash01 = (text: string, salt: number): number => {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
};

/**
 * 人数と床の広さから、何列×何行に並べるかを決める。
 * マスの形が人の形に近く、空きマスが少ない並びを選ぶ。
 */
export const roomGrid = (count: number, spanW: number, spanH: number, unitAspect = 1) => {
  const n = Math.max(1, Math.floor(count));
  let best = { cols: 1, rows: n };
  let bestScore = Number.POSITIVE_INFINITY;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cellAspect = spanW / cols / (spanH / rows);
    const score = Math.abs(Math.log(cellAspect / unitAspect)) + ((cols * rows - n) / n) * 0.8;
    if (score < bestScore - 1e-9) {
      bestScore = score;
      best = { cols, rows };
    }
  }
  return best;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * 訪問者ごとの持ち場を決める。床をマスに分けて 1 人 1 マスにするので、
 * 持ち場の近くをうろうろしても重なりすぎない。手前の列から順に埋める。
 */
export const planSpots = (keys: readonly string[], area: RoomArea, unit: { w: number; h: number }): Spot[] => {
  const n = keys.length;
  if (n === 0) return [];
  const rangeW = Math.max(0, area.maxX - area.minX);
  const rangeH = Math.max(0, area.maxY - area.minY);
  const spanW = rangeW + unit.w;
  const spanH = rangeH + unit.h;
  const { cols, rows } = roomGrid(n, spanW, spanH, unit.w / unit.h);
  const cellH = spanH / rows;
  return keys.map((key, i) => {
    const rowFromFront = Math.floor(i / cols);
    const row = rows - 1 - rowFromFront;
    const inRow = rowFromFront === rows - 1 ? n - rowFromFront * cols : cols;
    const col = i % cols;
    const cellW = spanW / inRow;
    // 列を少し互い違いにし、人ごとにわずかにずらして整列しすぎないようにする
    const stagger = rows > 1 && inRow > 1 ? (row % 2 === 0 ? -1 : 1) * cellW * 0.1 : 0;
    const jitterX = (hash01(key, 1) - 0.5) * cellW * 0.16;
    const jitterY = (hash01(key, 2) - 0.5) * cellH * 0.2;
    return {
      cx: clamp(area.minX + (col + 0.5) * cellW - unit.w / 2 + stagger + jitterX, area.minX, area.maxX),
      cy: clamp(area.minY + (row + 0.5) * cellH - unit.h / 2 + jitterY, area.minY, area.maxY),
      rx: cellW * 0.3,
      ry: cellH * 0.25,
    };
  });
};

/** 持ち場の中の次の行き先（r1, r2 は 0〜1 の乱数） */
export const wanderTarget = (spot: Spot, area: RoomArea, r1: number, r2: number) => ({
  x: clamp(spot.cx + (r1 * 2 - 1) * spot.rx, area.minX, area.maxX),
  y: clamp(spot.cy + (r2 * 2 - 1) * spot.ry, area.minY, area.maxY),
});
