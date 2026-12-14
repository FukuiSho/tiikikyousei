/** ふるふる成立の演出で使う、表示の文言と舞い落ちる粒の配置（画面に依存しない純粋関数） */

/** 「さくらさん」「AさんとBさん」「Aさん・Bさん・Cさん ほか1人」 */
export const honorificNames = (names: readonly string[], max = 3): string => {
  const shown = names.slice(0, max).map((n) => `${n}さん`);
  if (shown.length === 0) return "";
  const rest = names.length - shown.length;
  const joined = shown.length === 2 ? `${shown[0]}と${shown[1]}` : shown.join("・");
  return rest > 0 ? `${joined} ほか${rest}人` : joined;
};

/** 「2026年12月14日」 */
export const formatJapaneseDate = (date: Date): string =>
  `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;

/** 「2026年12月14日・大阪市北区で出会いました」。場所が分からなければ日付だけにする */
export const formatMetLine = (date: Date, areaName: string | null | undefined): string => {
  const place = areaName?.trim();
  return place ? `${formatJapaneseDate(date)}・${place}で出会いました` : `${formatJapaneseDate(date)}に出会いました`;
};

/** ポラロイドの余白に書く短い日付「2026.12.14」 */
export const formatPolaroidDate = (date: Date): string =>
  `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;

export type Petal = {
  key: string;
  /** 横位置（画面幅に対する 0〜1） */
  x: number;
  /** 落ちる間に横へ流れる量（px） */
  drift: number;
  size: number;
  /** 舞い始めるまでの待ち（ms） */
  delay: number;
  /** 落ちきるまでの時間（ms） */
  duration: number;
  rotateFrom: number;
  /** 落ちる間に回る角度（度） */
  spin: number;
  /** 0: 葉, 1: 花びら, 2: ハート */
  kind: 0 | 1 | 2;
  colorIndex: number;
};

/** 粒がすべて消えるまでの上限。演出をだらだら続けない */
export const PETALS_TOTAL_MS = 4_000;
const DELAY_MAX = 900;
const DURATION_MIN = 2_400;

/** 同じ seed なら同じ並びになる簡単な乱数（毎回の描画で配置が変わらないように） */
const seeded = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** 舞い落ちる粒の配置。すべて PETALS_TOTAL_MS 以内に落ちきる */
export const buildPetals = (count: number, colorCount: number, seed = 1): Petal[] => {
  const rand = seeded(seed);
  const between = (min: number, max: number) => min + (max - min) * rand();
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const delay = Math.round(between(0, DELAY_MAX));
    const duration = Math.round(between(DURATION_MIN, PETALS_TOTAL_MS - delay));
    const kind = Math.floor(rand() * 3) as 0 | 1 | 2;
    return {
      key: `petal-${i}`,
      // 端に寄りすぎないよう、横幅を等分した区画の中でずらす
      x: (i + between(0.15, 0.85)) / Math.max(1, count),
      drift: Math.round(between(-36, 36)),
      size: Math.round(between(12, 20)),
      delay,
      duration,
      rotateFrom: Math.round(between(-40, 40)),
      spin: Math.round(between(60, 160)) * (rand() < 0.5 ? -1 : 1),
      kind,
      colorIndex: Math.floor(rand() * Math.max(1, colorCount)),
    };
  });
};
