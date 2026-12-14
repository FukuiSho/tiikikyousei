/**
 * 経路（緯度経度の点の並び）を扱う純粋関数。ナビの残り距離・次の曲がり角・デモ参加者の位置に使う。
 * 数百メートル〜数キロの徒歩の経路が対象なので、線分の中は平面（正距円筒図法）で近似する。
 */
import { distanceMeters, formatDistance, LatLng } from "./geo";

const METERS_PER_DEGREE = 111_320;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** origin を原点にした東・北方向のメートル座標（近い範囲だけで使う） */
const toLocal = (origin: LatLng, p: LatLng) => ({
  x: (p.longitude - origin.longitude) * METERS_PER_DEGREE * Math.cos(toRad(origin.latitude)),
  y: (p.latitude - origin.latitude) * METERS_PER_DEGREE,
});

/** [lat, lng, lat, lng, …] の平らな配列 → 点の並び（Firestore は配列の中に配列を入れられないため平らにして保存する） */
export const flatToPath = (flat: readonly number[]): LatLng[] => {
  const path: LatLng[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const latitude = flat[i];
    const longitude = flat[i + 1];
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) path.push({ latitude, longitude });
  }
  return path;
};

/** 点の並び → 平らな配列。保存する大きさを抑えるため小数 5 桁（約 1m）に丸める */
export const pathToFlat = (path: readonly LatLng[]): number[] =>
  path.flatMap((p) => [Math.round(p.latitude * 1e5) / 1e5, Math.round(p.longitude * 1e5) / 1e5]);

/** a から b への向き（北が 0°、時計回り、0〜360） */
export const bearing = (a: LatLng, b: LatLng): number => {
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
};

/** 角度の差を -180〜180 にそろえる（正なら右回り） */
export const angleDiff = (from: number, to: number): number => {
  const d = (((to - from) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
};

/** 各点までの道のり（先頭は 0） */
export const cumulativeLengths = (path: readonly LatLng[]): number[] => {
  const result: number[] = [];
  let total = 0;
  path.forEach((p, i) => {
    if (i > 0) total += distanceMeters(path[i - 1], p);
    result.push(total);
  });
  return result;
};

/** 経路の長さ（メートル） */
export const pathLength = (path: readonly LatLng[]): number => {
  const lengths = cumulativeLengths(path);
  return lengths.length > 0 ? lengths[lengths.length - 1] : 0;
};

const lerp = (a: LatLng, b: LatLng, t: number): LatLng => ({
  latitude: a.latitude + (b.latitude - a.latitude) * t,
  longitude: a.longitude + (b.longitude - a.longitude) * t,
});

/** pointAlong の本体（各点までの道のり lengths を使い回す） */
const pointAt = (path: readonly LatLng[], lengths: readonly number[], distance: number): LatLng => {
  if (path.length === 0) return { latitude: 0, longitude: 0 };
  if (path.length === 1 || !(distance > 0)) return path[0];
  const total = lengths[lengths.length - 1];
  if (distance >= total) return path[path.length - 1];
  for (let i = 1; i < path.length; i++) {
    if (lengths[i] >= distance) {
      const seg = lengths[i] - lengths[i - 1];
      return seg > 0 ? lerp(path[i - 1], path[i], (distance - lengths[i - 1]) / seg) : path[i];
    }
  }
  return path[path.length - 1];
};

/** 経路の先頭から distance メートル進んだ点（範囲外は端に止める） */
export const pointAlong = (path: readonly LatLng[], distance: number): LatLng =>
  pointAt(path, cumulativeLengths(path), distance);

/** distance メートル進んだところから先の経路（地図に「残りの道」だけを線で出す） */
export const slicePath = (path: readonly LatLng[], distance: number): LatLng[] => {
  if (path.length < 2 || !(distance > 0)) return [...path];
  const lengths = cumulativeLengths(path);
  const start = pointAt(path, lengths, distance);
  const rest = path.filter((_, i) => lengths[i] > distance);
  return rest.length > 0 ? [start, ...rest] : [path[path.length - 1]];
};

export type PathProjection = {
  /** 経路上で最も近い位置までの道のり（メートル） */
  along: number;
  /** 経路からの離れ具合（メートル） */
  offset: number;
  /** 経路上で最も近い点 */
  point: LatLng;
};

/** 点を経路に当てはめる（いまどこまで進んだか・経路から外れていないか） */
export const projectOnPath = (path: readonly LatLng[], p: LatLng): PathProjection => {
  if (path.length === 0) return { along: 0, offset: 0, point: p };
  if (path.length === 1) return { along: 0, offset: distanceMeters(path[0], p), point: path[0] };
  const lengths = cumulativeLengths(path);
  let best: PathProjection = { along: 0, offset: Infinity, point: path[0] };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = toLocal(a, path[i]);
    const q = toLocal(a, p);
    const len2 = b.x * b.x + b.y * b.y;
    const t = len2 > 0 ? Math.min(1, Math.max(0, (q.x * b.x + q.y * b.y) / len2)) : 0;
    const dx = q.x - b.x * t;
    const dy = q.y - b.y * t;
    const offset = Math.sqrt(dx * dx + dy * dy);
    if (offset < best.offset) {
      best = {
        along: lengths[i - 1] + (lengths[i] - lengths[i - 1]) * t,
        offset,
        point: lerp(a, path[i], t),
      };
    }
  }
  return best;
};

/** 点 p と線分 a-b の距離（メートル） */
const segmentDistance = (p: LatLng, a: LatLng, b: LatLng) => {
  const bl = toLocal(a, b);
  const pl = toLocal(a, p);
  const len2 = bl.x * bl.x + bl.y * bl.y;
  const t = len2 > 0 ? Math.min(1, Math.max(0, (pl.x * bl.x + pl.y * bl.y) / len2)) : 0;
  const dx = pl.x - bl.x * t;
  const dy = pl.y - bl.y * t;
  return Math.sqrt(dx * dx + dy * dy);
};

/** Douglas-Peucker（再帰の深さで落ちないよう、積み上げで回す） */
const douglasPeucker = (path: readonly LatLng[], tolerance: number): LatLng[] => {
  if (path.length <= 2) return [...path];
  const keep = new Array<boolean>(path.length).fill(false);
  keep[0] = true;
  keep[path.length - 1] = true;
  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let maxDist = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = segmentDistance(path[i], path[first], path[last]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (index !== -1 && maxDist > tolerance) {
      keep[index] = true;
      stack.push([first, index], [index, last]);
    }
  }
  return path.filter((_, i) => keep[i]);
};

/**
 * 経路の点を減らす。形を保ったまま maxPoints 点以下になるまで許容誤差を広げて Douglas-Peucker をかける。
 * 保存できる大きさ（ルールで path は 400 要素 = 200 点まで）に収めるため。
 */
export const simplifyPath = (path: readonly LatLng[], maxPoints = 200, initialToleranceM = 2): LatLng[] => {
  // 同じ点が続くと向きが決まらないので先に除く
  const unique = path.filter(
    (p, i) => i === 0 || p.latitude !== path[i - 1].latitude || p.longitude !== path[i - 1].longitude
  );
  const limit = Math.max(2, maxPoints);
  let tolerance = initialToleranceM;
  let result = douglasPeucker(unique, tolerance);
  for (let i = 0; i < 40 && result.length > limit; i++) {
    tolerance *= 1.6;
    result = douglasPeucker(unique, tolerance);
  }
  return result;
};

export type TurnDirection = "left" | "right" | "arrive";

export type NextTurn = {
  direction: TurnDirection;
  /** 曲がり角（または目的地）までの道のり（メートル） */
  distance: number;
  /** 曲がり角（または目的地）の位置。案内の矢印が指す先 */
  point: LatLng;
};

/** 曲がったとみなす向きの変化（度） */
export const TURN_THRESHOLD_DEG = 40;
/** 曲がり角の前後の向きは、細かいジグザグに惑わされないよう少し離れた点で測る */
const TURN_WINDOW_M = 12;

/**
 * distance メートル進んだところから見て、次に進行方向が 40° 以上変わる頂点（なければ目的地）。
 */
export const nextTurn = (path: readonly LatLng[], distance: number, thresholdDeg = TURN_THRESHOLD_DEG): NextTurn => {
  const end = path.length > 0 ? path[path.length - 1] : { latitude: 0, longitude: 0 };
  const lengths = cumulativeLengths(path);
  const total = lengths.length > 0 ? lengths[lengths.length - 1] : 0;
  const along = Math.min(Math.max(0, distance), total);
  for (let i = 1; i < path.length - 1; i++) {
    if (lengths[i] <= along) continue;
    const before = pointAt(path, lengths, Math.max(0, lengths[i] - TURN_WINDOW_M));
    const after = pointAt(path, lengths, Math.min(total, lengths[i] + TURN_WINDOW_M));
    if (distanceMeters(before, path[i]) < 1 || distanceMeters(path[i], after) < 1) continue;
    const turn = angleDiff(bearing(before, path[i]), bearing(path[i], after));
    if (Math.abs(turn) >= thresholdDeg) {
      return { direction: turn > 0 ? "right" : "left", distance: lengths[i] - along, point: path[i] };
    }
  }
  return { direction: "arrive", distance: total - along, point: end };
};

/** これより近い目的地は「まもなく到着」と案内する */
const ARRIVE_SOON_M = 50;
/** これより近い曲がり角は距離を言わずに案内する */
const TURN_NOW_M = 10;

/** 案内の距離は 10m 単位に丸める（細かく変わり続けると読みにくい） */
const roundForGuide = (meters: number) =>
  meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)}m` : formatDistance(meters);

/** 「120m先を右へ」「まもなく到着」 */
export const turnLabel = (turn: Pick<NextTurn, "direction" | "distance">): string => {
  if (turn.direction === "arrive") {
    return turn.distance <= ARRIVE_SOON_M ? "まもなく到着" : `${roundForGuide(turn.distance)}先が目的地`;
  }
  const side = turn.direction === "right" ? "右" : "左";
  return turn.distance <= TURN_NOW_M ? `この先を${side}へ` : `${roundForGuide(turn.distance)}先を${side}へ`;
};
