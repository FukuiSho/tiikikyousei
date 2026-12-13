import {
  distanceBetween,
  geohashForLocation,
  geohashQueryBounds,
} from "geofire-common";

export type LatLng = { latitude: number; longitude: number };

const METERS_PER_DEGREE_LAT = 111_320;

/** 座標からジオハッシュ（10 桁）を作る */
export const encodeGeohash = (p: LatLng): string =>
  geohashForLocation([p.latitude, p.longitude]);

/** 2 点間の距離（メートル） */
export const distanceMeters = (a: LatLng, b: LatLng): number =>
  distanceBetween([a.latitude, a.longitude], [b.latitude, b.longitude]) * 1000;

/** 中心から半径 radiusM を覆うジオハッシュの範囲（Firestore の範囲クエリ用） */
export const geohashRanges = (
  center: LatLng,
  radiusM: number
): [start: string, end: string][] =>
  geohashQueryBounds([center.latitude, center.longitude], radiusM).map(
    ([start, end]) => [start, end] as [string, string]
  );

/** 中心から radiusM 以内のものだけを残す */
export const filterWithinRadius = <T extends LatLng>(
  items: T[],
  center: LatLng,
  radiusM: number
): T[] => items.filter((item) => distanceMeters(center, item) <= radiusM);

/** 距離を「120m」「1.2km」の形にする */
export const formatDistance = (meters: number): string => {
  if (!Number.isFinite(meters) || meters < 0) return "";
  if (meters < 1000) return `${Math.max(1, Math.round(meters))}m`;
  return `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)}km`;
};

/** 座標を東西南北に meters ずらす */
export const offsetByMeters = (
  origin: LatLng,
  northM: number,
  eastM: number
): LatLng => {
  const latitude = origin.latitude + northM / METERS_PER_DEGREE_LAT;
  const cosLat = Math.cos((origin.latitude * Math.PI) / 180);
  const longitude =
    origin.longitude +
    eastM / (METERS_PER_DEGREE_LAT * Math.max(cosLat, 1e-6));
  return { latitude, longitude };
};

/**
 * ほぼ同じ場所にある投稿が地図上で重ならないよう、円状に少しずらした表示座標を返す。
 * 元データは変えず、id → 表示座標 の対応を返す。並びは id 順で決まるので毎回同じ配置になる。
 */
export const spreadOverlapping = <T extends LatLng & { id: string }>(
  items: T[],
  thresholdM = 8,
  spreadRadiusM = 12
): Map<string, LatLng> => {
  const sorted = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const groups: { anchor: LatLng; members: T[] }[] = [];

  for (const item of sorted) {
    const group = groups.find((g) => distanceMeters(g.anchor, item) <= thresholdM);
    if (group) group.members.push(item);
    else groups.push({ anchor: { latitude: item.latitude, longitude: item.longitude }, members: [item] });
  }

  const result = new Map<string, LatLng>();
  for (const { anchor, members } of groups) {
    if (members.length === 1) {
      const only = members[0];
      result.set(only.id, { latitude: only.latitude, longitude: only.longitude });
      continue;
    }
    members.forEach((member, index) => {
      const angle = (2 * Math.PI * index) / members.length;
      result.set(
        member.id,
        offsetByMeters(anchor, spreadRadiusM * Math.cos(angle), spreadRadiusM * Math.sin(angle))
      );
    });
  }
  return result;
};
