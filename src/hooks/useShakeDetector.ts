import { Accelerometer } from "expo-sensors";
import { useEffect, useRef } from "react";

import { isShakeSample } from "../lib/shake";

const SAMPLE_INTERVAL_MS = 100;
/** 一度振ったと判定したら、しばらくは次を数えない（1 回の振りで何度も反応しないように） */
const COOLDOWN_MS = 1500;

/**
 * 端末を振ったら onShake を呼ぶ。enabled が false の間は加速度センサーを止める。
 * センサーがない端末（シミュレーターなど）では何もしない。
 */
export const useShakeDetector = (enabled: boolean, onShake: () => void) => {
  const callback = useRef(onShake);
  useEffect(() => {
    callback.current = onShake;
  }, [onShake]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let lastAt = 0;
    let subscription: { remove: () => void } | null = null;

    Accelerometer.isAvailableAsync()
      .then((available) => {
        if (!available || cancelled) return;
        Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
        subscription = Accelerometer.addListener((sample) => {
          const now = Date.now();
          if (now - lastAt < COOLDOWN_MS || !isShakeSample(sample)) return;
          lastAt = now;
          callback.current();
        });
      })
      .catch((error) => console.warn("加速度センサーを使えませんでした", error));

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled]);
};
