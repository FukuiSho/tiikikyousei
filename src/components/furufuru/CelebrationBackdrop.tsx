import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { buildPetals, Petal } from "@/src/lib/celebration";
import { colors, gradients } from "@/src/theme";

import { slowFade, TIMELINE } from "./timeline";

const PETAL_COUNT = 15;
const PETAL_ICONS = ["leaf", "flower", "heart"] as const;
const PETAL_COLORS = [colors.primary, colors.accent, colors.sky, gradients.sunrise[0], gradients.sunrise[2]];
const BACKDROP = [colors.primarySoft, colors.accentSoft, colors.background] as const;

function FallingPetal({ petal, width, fall }: { petal: Petal; width: number; fall: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(TIMELINE.meet + petal.delay, withTiming(1, { duration: petal.duration, easing: Easing.linear }))
    );
    return () => cancelAnimation(progress);
  }, [petal, progress]);

  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.12, 0.7, 1], [0, 0.95, 0.8, 0]),
      transform: [
        // 揺れ続けないよう、落ちる間に一度だけゆるく流れて戻りかける
        { translateX: petal.x * width + interpolate(p, [0, 0.5, 1], [0, petal.drift, petal.drift * 0.4]) },
        { translateY: interpolate(p, [0, 1], [-28, fall]) },
        { rotate: `${petal.rotateFrom + petal.spin * p}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[styles.petal, style]}>
      <Ionicons
        name={PETAL_ICONS[petal.kind]}
        size={petal.size}
        color={PETAL_COLORS[petal.colorIndex % PETAL_COLORS.length]}
      />
    </Animated.View>
  );
}

/** 出会った瞬間から、葉・花びら・ハートがゆっくり舞い落ちて消える（約 4 秒で止まる） */
function FallingPetals() {
  const { width, height } = useWindowDimensions();
  const petals = useMemo(() => buildPetals(PETAL_COUNT, PETAL_COLORS.length, 7), []);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {petals.map((p) => (
        <FallingPetal key={p.key} petal={p} width={width - 20} fall={height * 0.78} />
      ))}
    </View>
  );
}

/**
 * 成立画面の背景。柔らかいグラデーションにゆっくり変わり、粒が舞う。
 * 視差効果を減らす設定では粒を出さず、グラデーションのフェードだけにする。
 */
export function CelebrationBackdrop() {
  const reduceMotion = useReducedMotion();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View entering={slowFade(0, TIMELINE.backdropFade)} style={StyleSheet.absoluteFill}>
        <LinearGradient colors={BACKDROP} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {reduceMotion ? null : <FallingPetals />}
    </View>
  );
}

const styles = StyleSheet.create({
  petal: { position: "absolute", top: 0, left: 0 },
});
