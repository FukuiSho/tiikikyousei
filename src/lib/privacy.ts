import { FUZZ_CELL_M } from "./constants";
import type { LatLng } from "./geo";

const METERS_PER_DEGREE_LAT = 111_320;

/**
 * 位置を約 cellM メートルのマス目の中心にそろえる。
 * 同じマスにいる人は同じ点に見えるので、正確な位置は分からない。
 */
export const fuzzLocation = (p: LatLng, cellM: number = FUZZ_CELL_M): LatLng => {
  const latStep = cellM / METERS_PER_DEGREE_LAT;
  const latitude = (Math.floor(p.latitude / latStep) + 0.5) * latStep;
  // 経度方向の 1 度の長さは緯度で変わるので、マスの中心の緯度で幅を決める
  const lngStep = cellM / (METERS_PER_DEGREE_LAT * Math.max(Math.cos((latitude * Math.PI) / 180), 0.01));
  const longitude = (Math.floor(p.longitude / lngStep) + 0.5) * lngStep;
  return { latitude, longitude };
};

/**
 * 同じマスに重なった人を少しずつずらして、ピンが完全に重ならないようにする（ずらす量は数十メートル）。
 * 並び順に依存させるため、呼び出し側で uid 順などに並べてから渡す。
 */
export const spreadOverlapping = <T extends LatLng>(items: T[], radiusM = 25): T[] => {
  const groups = new Map<string, number>();
  return items.map((item) => {
    const key = `${item.latitude.toFixed(6)},${item.longitude.toFixed(6)}`;
    const index = groups.get(key) ?? 0;
    groups.set(key, index + 1);
    if (index === 0) return item;
    const angle = (index * 137.5 * Math.PI) / 180;
    const distance = radiusM * Math.sqrt(index);
    const dLat = (distance * Math.cos(angle)) / METERS_PER_DEGREE_LAT;
    const dLng =
      (distance * Math.sin(angle)) /
      (METERS_PER_DEGREE_LAT * Math.max(Math.cos((item.latitude * Math.PI) / 180), 0.01));
    return { ...item, latitude: item.latitude + dLat, longitude: item.longitude + dLng };
  });
};
