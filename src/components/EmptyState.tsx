import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { enterUp } from "../motion";
import { colors, fontSize, spacing } from "../theme";
import { Button } from "./Button";

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  actionTitle?: string;
  onAction?: () => void;
};

/** 中身がないときの案内。アイコンがゆっくり浮き沈みする */
export function EmptyState({ icon, title, message, actionTitle, onAction }: Props) {
  const reduceMotion = useReducedMotion();
  const float = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    float.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(float);
  }, [float, reduceMotion]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * float.value }, { rotate: `${float.value * 4}deg` }],
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View entering={enterUp(0)}>
        <Animated.View style={floatStyle}>
          <LinearGradient colors={["#DDF6EC", "#DCEEFB"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconWrap}>
            <Ionicons name={icon} size={36} color={colors.primary} />
          </LinearGradient>
        </Animated.View>
      </Animated.View>
      <Animated.Text entering={enterUp(1)} style={styles.title}>
        {title}
      </Animated.Text>
      {message ? (
        <Animated.Text entering={enterUp(2)} style={styles.message}>
          {message}
        </Animated.Text>
      ) : null}
      {actionTitle && onAction ? (
        <Animated.View entering={enterUp(3)} style={styles.action}>
          <Button title={actionTitle} onPress={onAction} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl, gap: spacing.sm },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  title: { fontSize: fontSize.xl, fontWeight: "800", color: colors.text, textAlign: "center", letterSpacing: 0.2 },
  message: { fontSize: fontSize.sm + 1, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  action: { marginTop: spacing.lg, alignSelf: "stretch" },
});
