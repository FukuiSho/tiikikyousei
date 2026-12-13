import { SHAKE_RADIUS_M, SHAKE_THRESHOLD_G, SHAKE_WINDOW_MS } from "./constants";
import { distanceMeters } from "./geo";
import type { Shake } from "./models";

/** 加速度（x, y, z。単位 G、重力込み）の大きさが閾値を超えたら「振った」 */
export const isShakeSample = (
  sample: { x: number; y: number; z: number },
  thresholdG: number = SHAKE_THRESHOLD_G
): boolean => Math.sqrt(sample.x ** 2 + sample.y ** 2 + sample.z ** 2) >= thresholdG;

/**
 * 自分と同じ時間帯（前後 windowMs）に、近く（radiusM 以内）で振った人を選ぶ。
 * 自分自身とブロックしている人は除き、近い順に返す。
 */
export const matchShakes = (
  me: Shake,
  others: Shake[],
  options: { windowMs?: number; radiusM?: number; blocked?: ReadonlySet<string> } = {}
): Shake[] => {
  const windowMs = options.windowMs ?? SHAKE_WINDOW_MS;
  const radiusM = options.radiusM ?? SHAKE_RADIUS_M;
  const seen = new Set<string>();
  return others
    .filter((o) => {
      if (o.uid === me.uid || seen.has(o.uid) || options.blocked?.has(o.uid)) return false;
      if (Math.abs(o.atMs - me.atMs) > windowMs) return false;
      seen.add(o.uid);
      return distanceMeters(me, o) <= radiusM;
    })
    .sort((a, b) => distanceMeters(me, a) - distanceMeters(me, b));
};
