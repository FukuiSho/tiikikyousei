import type { LatLng } from "./geo";

/**
 * 地図の吹き出しの重なり整理。
 * 地図の表示範囲（region）と地図ビューの幅から、各ピンが画面上で占めるおおよその矩形を求め、
 * 優先度の高い順に「重ならないものだけ吹き出し、残りは点」にする。
 */

/** 地図の縮尺。経度 1 度が画面で何ポイントか、1 ポイントが何メートルか */
export type MapScale = { pointsPerDegree: number; metersPerPoint: number };

export type RegionLike = LatLng & { latitudeDelta: number; longitudeDelta: number };

export type ScreenRect = { left: number; top: number; right: number; bottom: number };

export type DeclutterItem = LatLng & {
  id: string;
  /** 吹き出しの大きさ（ポイント）。座標が下端の中央にくる */
  width: number;
  height: number;
  isMine: boolean;
  reactions: number;
  /** 新しさ（ミリ秒）。分からなければ 0 */
  createdAtMs: number;
};

export type DeclutterOptions = {
  /** 吹き出し同士の最低限のすき間（ポイント） */
  gap?: number;
  /** 1 ポイントがこれより広い（かなり引いた）縮尺では、すべて点にする */
  allDotsMetersPerPoint?: number;
};

const METERS_PER_DEGREE = 111_320;
const DEFAULT_GAP = 4;
/** 縦長の画面（幅 390pt）でおよそ 4km 四方より広く見えているとき */
export const ALL_DOTS_METERS_PER_POINT = 10;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** 表示範囲と地図ビューの幅から縮尺を求める。値がおかしいときは null */
export const scaleFromRegion = (region: RegionLike, viewWidth: number): MapScale | null => {
  if (!(viewWidth > 0) || !(region.longitudeDelta > 0) || !Number.isFinite(region.longitudeDelta)) return null;
  const pointsPerDegree = viewWidth / region.longitudeDelta;
  const metersPerPoint = (METERS_PER_DEGREE * Math.cos(toRad(region.latitude))) / pointsPerDegree;
  return { pointsPerDegree, metersPerPoint };
};

/** 縮尺がほぼ同じか。指の小さな揺れや平行移動だけで計算し直さないために使う */
export const sameScale = (a: MapScale | null, b: MapScale | null, tolerance = 0.04): boolean => {
  if (!a || !b) return a === b;
  return Math.abs(Math.log(a.pointsPerDegree / b.pointsPerDegree)) <= tolerance;
};

/** 緯度をメルカトル図法の縦位置にする（経度と同じ「度」の単位。地図アプリの見た目と同じ縦横比になる） */
const mercatorY = (latitude: number) => {
  const lat = Math.max(-85, Math.min(85, latitude));
  return (Math.log(Math.tan(Math.PI / 4 + toRad(lat) / 2)) * 180) / Math.PI;
};

/**
 * 画面上のおおよその位置（ポイント）。
 * 重なりは位置の差だけで決まるので、原点は地図の中心でなくてよい。
 * こうしておくと、地図を平行移動しただけでは結果が変わらず、ピンの描き直しが起きない。
 */
export const projectToScreen = (p: LatLng, scale: MapScale): { x: number; y: number } => ({
  x: p.longitude * scale.pointsPerDegree,
  y: -mercatorY(p.latitude) * scale.pointsPerDegree,
});

/** 座標を下端の中央に置いたときの、吹き出しの画面上の矩形 */
export const bubbleRect = (item: DeclutterItem, scale: MapScale): ScreenRect => {
  const { x, y } = projectToScreen(item, scale);
  return { left: x - item.width / 2, right: x + item.width / 2, top: y - item.height, bottom: y };
};

export const rectsOverlap = (a: ScreenRect, b: ScreenRect, gap = 0): boolean =>
  a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;

/** 優先度の高い順に並べる比較: 自分の投稿 > リアクションが多い > 新しい（同じなら id で固定） */
export const comparePriority = (a: DeclutterItem, b: DeclutterItem): number =>
  Number(b.isMine) - Number(a.isMine) ||
  b.reactions - a.reactions ||
  b.createdAtMs - a.createdAtMs ||
  (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * 吹き出しで出すピンの id を返す（入っていないものは点で出す）。
 * 優先度の高い順に置いていき、すでに置いた吹き出しと重なるものは点にする。
 */
export const pickFullMarkers = (
  items: readonly DeclutterItem[],
  scale: MapScale | null,
  options: DeclutterOptions = {}
): Set<string> => {
  const full = new Set<string>();
  const gap = options.gap ?? DEFAULT_GAP;
  const limit = options.allDotsMetersPerPoint ?? ALL_DOTS_METERS_PER_POINT;
  if (!scale || scale.metersPerPoint > limit) return full;

  const placed: ScreenRect[] = [];
  for (const item of [...items].sort(comparePriority)) {
    const rect = bubbleRect(item, scale);
    if (placed.some((p) => rectsOverlap(p, rect, gap))) continue;
    placed.push(rect);
    full.add(item.id);
  }
  return full;
};

/** 文字列のおおよその表示幅（ポイント）。全角（漢字・かな・絵文字など）は文字の大きさ、半角はその約半分で数える */
export const estimateTextWidth = (text: string, fontSize: number): number => {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    width += code >= 0x2e80 ? fontSize : fontSize * 0.56;
  }
  return width;
};
