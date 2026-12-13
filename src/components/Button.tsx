import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";

import { colors, fontSize, MIN_TOUCH, radius, spacing } from "../theme";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  compact?: boolean;
};

const palette: Record<Variant, { bg: string; pressed: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.white },
  secondary: { bg: colors.surface, pressed: colors.surfaceMuted, fg: colors.text, border: colors.border },
  danger: { bg: colors.dangerSoft, pressed: "#F6D5D1", fg: colors.danger },
  ghost: { bg: "transparent", pressed: colors.surfaceMuted, fg: colors.primary },
};

export function Button({ title, onPress, variant = "primary", icon, loading, disabled, style, compact }: Props) {
  const p = palette[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        { backgroundColor: pressed ? p.pressed : p.bg, borderColor: p.border ?? "transparent" },
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={compact ? 16 : 18} color={p.fg} />}
          <Text style={[styles.title, compact && styles.compactTitle, { color: p.fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  compact: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { fontSize: fontSize.md, fontWeight: "700" },
  compactTitle: { fontSize: fontSize.sm },
  inactive: { opacity: 0.5 },
});
