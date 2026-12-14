import { Image } from "expo-image";
import React, { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { colors, elevation, fontSize, radius, spacing } from "@/src/theme";

type Props = {
  uri: string;
  /** 下の余白に書く一言（日付と相手の名前など） */
  caption: string;
  size?: number;
};

const FALL_MS = 1_400;
const EASE_OUT = Easing.out(Easing.cubic);

/**
 * ポラロイド風の写真カード。上から静かに落ちてきて、少し傾いた位置で止まる（行き過ぎない）。
 * 視差効果を減らす設定ではフェードだけにする。
 */
export function PolaroidCard({ uri, caption, size = 232 }: Props) {
  const reduceMotion = useReducedMotion();
  const fall = useSharedValue(reduceMotion ? 1 : 0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.set(withTiming(1, { duration: 900, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }));
    if (!reduceMotion) fall.set(withTiming(1, { duration: FALL_MS, easing: EASE_OUT }));
    return () => {
      cancelAnimation(opacity);
      cancelAnimation(fall);
    };
  }, [fall, opacity, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: interpolate(fall.value, [0, 1], [-180, 0]) },
      { rotate: `${interpolate(fall.value, [0, 1], [-10, -3])}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.card, style]} accessible accessibilityLabel={`写真。${caption}`}>
      <Image source={{ uri }} style={[styles.photo, { width: size, height: size }]} contentFit="cover" transition={300} />
      <Text style={[styles.caption, { maxWidth: size }]} numberOfLines={2}>
        {caption}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    paddingBottom: spacing.lg,
    borderRadius: radius.sm / 2,
    gap: spacing.md,
    alignItems: "center",
    ...elevation.lg,
  },
  photo: { backgroundColor: colors.surfaceMuted },
  caption: {
    fontSize: fontSize.sm,
    fontWeight: "700",
    color: colors.textSecondary,
    textAlign: "center",
    letterSpacing: 0.4,
  },
});
