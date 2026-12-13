import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { colors, radius as radii } from "../../theme";

type Props = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** 読み込み中の形だけを見せる灰色の板。光が左から右へ流れる */
export function Skeleton({ width = "100%", height = 14, radius = radii.sm, style }: Props) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const boxWidth = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion]);

  const shimmer = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value * 2 - 1) * boxWidth.value }],
  }));

  return (
    <View
      onLayout={(e) => {
        boxWidth.value = e.nativeEvent.layout.width;
      }}
      style={[styles.base, { width, height, borderRadius: radius }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {!reduceMotion && (
        <Animated.View style={[StyleSheet.absoluteFill, shimmer]}>
          <LinearGradient
            colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.7)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

/** カード型の読み込み中表示（アイコン＋2 行） */
export function SkeletonCard({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>
      <Skeleton width={44} height={44} radius={22} />
      <View style={styles.lines}>
        <Skeleton width="45%" height={12} />
        <Skeleton width="85%" height={12} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.skeleton, overflow: "hidden" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  lines: { flex: 1, gap: 8 },
});
