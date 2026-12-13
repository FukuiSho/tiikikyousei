import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fontSize, HIT_SLOP, spacing } from "../theme";

type Props = {
  onPress: () => void;
  accessibilityLabel: string;
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  disabled?: boolean;
};

/** ナビゲーションヘッダーに置くボタン */
export function HeaderButton({ onPress, accessibilityLabel, icon, title, disabled }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.base, (pressed || disabled) && styles.dim]}
    >
      {icon && <Ionicons name={icon} size={24} color={colors.primary} />}
      {title && <Text style={styles.title}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { paddingHorizontal: spacing.xs, minHeight: 36, justifyContent: "center", flexDirection: "row", alignItems: "center" },
  title: { fontSize: fontSize.md, color: colors.primary, fontWeight: "700" },
  dim: { opacity: 0.4 },
});
