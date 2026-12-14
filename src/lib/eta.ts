/**
 * 到着予想の純粋関数。
 * 経路が分かっていれば道のりから、分からなければ直線距離に遠回りの分を足して見積もる。
 */

/** 歩く速さ（分速。不動産の表示と同じ 80m） */
export const WALK_METERS_PER_MIN = 80;
/** 直線距離から道のりを見積もるときの遠回りの係数 */
export const DETOUR_FACTOR = 1.3;
/** 目的地からこの距離以内なら「到着」とみなす（GPS の誤差を考えて少し広め） */
export const ARRIVAL_RADIUS_M = 40;

/** 道のり distanceM を分速 metersPerMin で歩いたときの分数（0 より大きければ最低 1 分） */
export const etaMinutes = (distanceM: number, metersPerMin: number = WALK_METERS_PER_MIN): number => {
  if (!Number.isFinite(distanceM) || distanceM <= 0 || !(metersPerMin > 0)) return 0;
  return Math.max(1, Math.ceil(distanceM / metersPerMin));
};

/** 直線距離からの到着予想（分）。経路が分からない人（ほかの参加者）に使う */
export const etaFromStraight = (straightM: number, metersPerMin: number = WALK_METERS_PER_MIN): number =>
  etaMinutes(straightM * DETOUR_FACTOR, metersPerMin);

/** 目的地に着いたか */
export const isArrived = (distanceM: number): boolean => Number.isFinite(distanceM) && distanceM <= ARRIVAL_RADIUS_M;

/** 「14:32」 */
export const formatClock = (date: Date): string =>
  `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;

/** 「7分」「1時間5分」 */
const formatMinutes = (minutes: number): string => {
  if (minutes < 60) return `${minutes}分`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
};

/** 「あと7分（14:32着）」。0 分なら「まもなく到着」 */
export const formatEta = (now: Date, minutes: number): string => {
  if (!Number.isFinite(minutes) || minutes <= 0) return "まもなく到着";
  const rounded = Math.ceil(minutes);
  const arrival = new Date(now.getTime() + rounded * 60_000);
  return `あと${formatMinutes(rounded)}（${formatClock(arrival)}着）`;
};
