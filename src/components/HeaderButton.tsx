import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text } from "react-native";

import { colors, elevation, fontSize, gradients, HIT_SLOP, radius, spacing } from "../theme";
import { PressableScale } from "./ui/PressableScale";

type Props = {
  onPress: () => void;
  accessibilityLabel: string;
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  disabled?: boolean;
  /** 文字ありのときの見た目。primary はグラデーションのピル、plain は文字だけ（キャンセルなど） */
  variant?: "primary" | "plain";
};

/**
 * ナビゲーションヘッダーに置くボタン。
 * アイコンだけなら丸いボタン、文字ありなら主操作としてグラデーションの小さなピルにする。
 */
export function HeaderButton({ onPress, accessibilityLabel, icon, title, disabled, variant = "primary" }: Props) {
  const isAction = !!title && variant === "primary";
  const isPlain = !!title && variant === "plain";
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      hitSlop={HIT_SLOP}
      scaleTo={0.9}
      haptic={isAction ? "tap" : "select"}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      style={[isAction ? styles.pill : isPlain ? styles.plain : styles.circle, disabled && styles.dim]}
    >
      {isAction && (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]}
        />
      )}
      {icon && <Ionicons name={icon} size={isAction ? 16 : 20} color={isAction ? colors.white : colors.text} />}
      {title && <Text style={[styles.title, isPlain && styles.plainTitle]}>{title}</Text>}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    ...elevation.sm,
  },
  pill: {
    minHeight: 34,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  plain: { minHeight: 34, paddingHorizontal: spacing.xs, justifyContent: "center" },
  title: { fontSize: fontSize.sm + 1, color: colors.white, fontWeight: "800" },
  plainTitle: { color: colors.textSecondary, fontWeight: "700", fontSize: fontSize.md },
  dim: { opacity: 0.4 },
});
