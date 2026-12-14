/**
 * 徒歩の経路検索。FOSSGIS が公開している OSRM（OpenStreetMap のデータ）を使う。
 * 使えないとき（通信できない・時間切れ・経路が見つからない）は、途中の点を補った直線に切り替える。
 * 経路を表示する画面には「経路: © OpenStreetMap contributors」を出すこと（ROUTE_ATTRIBUTION）。
 */
import { WALK_METERS_PER_MIN } from "../lib/eta";
import { distanceMeters, LatLng } from "../lib/geo";
import { pathLength, simplifyPath } from "../lib/route";

export const ROUTE_ATTRIBUTION = "経路: © OpenStreetMap contributors";

const OSRM_FOOT_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/driving";
const TIMEOUT_MS = 8000;
/** 保存・描画する経路の点の上限（ルールで path は 400 要素 = 200 点まで） */
export const ROUTE_MAX_POINTS = 200;
/** 直線に切り替えたとき、この間隔で点を補う（経路に沿った位置の計算が滑らかになる） */
const STRAIGHT_STEP_M = 25;

export type WalkingRoute = {
  path: LatLng[];
  /** 道のり（メートル） */
  distance: number;
  /** 所要時間（秒） */
  duration: number;
  /** osrm: 道に沿った経路 / straight: 直線（経路検索が使えなかった） */
  source: "osrm" | "straight";
};

/** 座標は小数 5 桁（約 1m）に丸めて送る */
const coord = (p: LatLng) => `${p.longitude.toFixed(5)},${p.latitude.toFixed(5)}`;

/** 直線の経路（途中の点を補う） */
export const straightRoute = (from: LatLng, to: LatLng): WalkingRoute => {
  const distance = distanceMeters(from, to);
  const steps = Math.min(ROUTE_MAX_POINTS - 1, Math.max(1, Math.ceil(distance / STRAIGHT_STEP_M)));
  const path = Array.from({ length: steps + 1 }, (_, i) => ({
    latitude: from.latitude + ((to.latitude - from.latitude) * i) / steps,
    longitude: from.longitude + ((to.longitude - from.longitude) * i) / steps,
  }));
  return { path, distance, duration: (distance / WALK_METERS_PER_MIN) * 60, source: "straight" };
};

const isPair = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length >= 2 &&
  typeof value[0] === "number" &&
  typeof value[1] === "number" &&
  Number.isFinite(value[0]) &&
  Number.isFinite(value[1]);

/** OSRM の応答から経路を取り出す。形が違えば null */
const parseOsrm = (json: unknown): WalkingRoute | null => {
  if (typeof json !== "object" || json === null) return null;
  const body = json as { code?: unknown; routes?: unknown };
  if (body.code !== "Ok" || !Array.isArray(body.routes) || body.routes.length === 0) return null;
  const route = body.routes[0] as { distance?: unknown; duration?: unknown; geometry?: { coordinates?: unknown } };
  const coords = route.geometry?.coordinates;
  if (!Array.isArray(coords)) return null;
  // GeoJSON は [経度, 緯度] の順
  const raw = coords.filter(isPair).map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
  if (raw.length < 2) return null;
  const path = simplifyPath(raw, ROUTE_MAX_POINTS);
  const distance = typeof route.distance === "number" ? route.distance : pathLength(raw);
  const duration = typeof route.duration === "number" ? route.duration : (distance / WALK_METERS_PER_MIN) * 60;
  return { path, distance, duration, source: "osrm" };
};

/**
 * from から to までの徒歩の経路。失敗しても例外は投げず、直線の経路を返す。
 */
export const fetchWalkingRoute = async (from: LatLng, to: LatLng): Promise<WalkingRoute> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const url = `${OSRM_FOOT_URL}/${coord(from)};${coord(to)}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`経路検索の応答が ${response.status} でした`);
    const route = parseOsrm(await response.json());
    if (!route) throw new Error("経路が見つかりませんでした");
    return route;
  } catch (error) {
    console.warn("経路を取得できなかったので直線で案内します", error);
    return straightRoute(from, to);
  } finally {
    clearTimeout(timer);
  }
};
