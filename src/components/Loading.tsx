import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { enterFade } from "../motion";
import { colors, fontSize, glow, gradients, spacing } from "../theme";

/** 全画面の読み込み中表示。ロゴが呼吸するように脈打ち、波紋が広がる */
export function Loading({ message }: { message?: string }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);

  const ripple = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.45, 0]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 2.1]) }],
  }));
  const breathe = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.value, [0, 0.5, 1], [1, 1.06, 1]) }],
  }));

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={message ?? "読み込み中"}>
      <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
      <View style={styles.logoArea}>
        {!reduceMotion && <Animated.View style={[styles.ripple, ripple]} />}
        <Animated.View style={breathe}>
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.logo, glow()]}>
            <Ionicons name="leaf" size={34} color={colors.white} />
          </LinearGradient>
        </Animated.View>
      </View>
      {message ? (
        <Animated.Text entering={enterFade(150)} style={styles.text}>
          {message}
        </Animated.Text>
      ) : null}
    </View>
  );
}

const LOGO = 76;

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl, backgroundColor: colors.background },
  logoArea: { width: LOGO * 2.2, height: LOGO * 2.2, alignItems: "center", justifyContent: "center" },
  ripple: {
    position: "absolute",
    width: LOGO,
    height: LOGO,
    borderRadius: LOGO / 2,
    backgroundColor: colors.primary,
  },
  logo: { width: LOGO, height: LOGO, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  text: { fontSize: fontSize.sm + 1, color: colors.textSecondary, fontWeight: "600", letterSpacing: 0.3 },
});
