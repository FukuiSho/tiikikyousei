import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { enterFade } from "../motion";
import { colors, elevation, fontSize, glow, gradients, MIN_TOUCH, radius, spacing } from "../theme";
import { PressableScale } from "./ui/PressableScale";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
};

const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, fg: colors.white },
  secondary: { bg: colors.surface, fg: colors.text, border: colors.border },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  ghost: { bg: "transparent", fg: colors.primary },
};

/** 主な操作ボタン。primary はグラデーションと光る影、押すとばねで縮む */
export function Button({ title, onPress, variant = "primary", icon, loading, disabled, style, compact }: Props) {
  const p = palette[variant];
  const inactive = disabled || loading;
  const shape = compact ? styles.compact : styles.base;
  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      haptic={variant === "ghost" ? "select" : "tap"}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[
        shape,
        { backgroundColor: p.bg, borderColor: p.border ?? "transparent" },
        variant === "primary" && !inactive && glow(colors.primary),
        variant === "secondary" && elevation.sm,
        inactive && styles.inactive,
        style,
      ]}
    >
      {variant === "primary" && (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: compact ? radius.pill : radius.lg }]}
        />
      )}
      {loading ? (
        <Animated.View entering={enterFade()}>
          <ActivityIndicator color={p.fg} />
        </Animated.View>
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={compact ? 16 : 19} color={p.fg} />}
          <Text style={[styles.title, compact && styles.compactTitle, { color: p.fg }]}>{title}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH + 8,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  compact: {
    minHeight: 38,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: fontSize.md + 1, fontWeight: "800", letterSpacing: 0.3 },
  compactTitle: { fontSize: fontSize.sm, fontWeight: "700" },
  inactive: { opacity: 0.45 },
});
