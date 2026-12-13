import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { colors } from "../../theme";

const RING_COUNT = 3;
const DURATION = 2600;

function Ring({ size, delay }: { size: number; delay: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(delay, withRepeat(withTiming(1, { duration: DURATION, easing: Easing.out(Easing.quad) }), -1, false))
    );
    return () => cancelAnimation(progress);
  }, [delay, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.15, 1], [0, 0.3, 0]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 2.2]) }],
  }));

  return <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

/** 相手を探している間の波紋。ゆっくり広がって消えるだけ（視差効果を減らす設定なら出さない） */
export function ShakeRipple({ size }: { size: number }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      {Array.from({ length: RING_COUNT }, (_, i) => (
        <Ring key={i} size={size} delay={(DURATION / RING_COUNT) * i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", backgroundColor: colors.primary },
});
