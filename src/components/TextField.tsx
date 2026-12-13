import React, { useEffect } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { enterDown, exitFade } from "../motion";
import { countChars } from "../lib/validation";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = Omit<TextInputProps, "style"> & {
  label?: string;
  /** 文字数カウンターの上限（表示用） */
  limit?: number;
  error?: string | null;
  hint?: string;
};

/** 入力欄。選択中は枠が色づいて柔らかく光る。文字数が上限に近づくとカウンターの色が変わる */
export function TextField({ label, limit, error, hint, multiline, value = "", onFocus, onBlur, ...rest }: Props) {
  const length = countChars(value);
  const over = limit !== undefined && length > limit;
  const near = limit !== undefined && !over && length >= limit * 0.9;
  const invalid = !!error || over;

  const focus = useSharedValue(0);
  const danger = useSharedValue(invalid ? 1 : 0);
  useEffect(() => {
    danger.value = withTiming(invalid ? 1 : 0, { duration: 180 });
  }, [invalid, danger]);

  const frameStyle = useAnimatedStyle(() => {
    const base = interpolateColor(focus.value, [0, 1], [colors.border, colors.primary]);
    return {
      borderColor: interpolateColor(danger.value, [0, 1], [base as string, colors.danger]),
      backgroundColor: interpolateColor(focus.value, [0, 1], [colors.surfaceMuted, colors.surface]),
      shadowOpacity: focus.value * 0.18,
    };
  });

  return (
    <View style={styles.wrap}>
      {(label || limit !== undefined) && (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {limit !== undefined && (
            <Text style={[styles.counter, near && styles.counterNear, over && styles.counterOver]}>
              {length}/{limit}
            </Text>
          )}
        </View>
      )}
      <Animated.View style={[styles.frame, frameStyle]}>
        <TextInput
          value={value}
          multiline={multiline}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          style={[styles.input, multiline && styles.multiline]}
          textAlignVertical={multiline ? "top" : "center"}
          accessibilityLabel={label}
          onFocus={(e) => {
            focus.value = withTiming(1, { duration: 200 });
            onFocus?.(e);
          }}
          onBlur={(e) => {
            focus.value = withTiming(0, { duration: 200 });
            onBlur?.(e);
          }}
          {...rest}
        />
      </Animated.View>
      {error ? (
        <Animated.Text entering={enterDown()} exiting={exitFade} style={styles.error}>
          {error}
        </Animated.Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.2 },
  counter: { fontSize: fontSize.xs, color: colors.textMuted, fontVariant: ["tabular-nums"] },
  counterNear: { color: colors.accent, fontWeight: "700" },
  counterOver: { color: colors.danger, fontWeight: "800" },
  frame: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    shadowColor: colors.primary,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  input: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
    minHeight: 50,
  },
  multiline: { minHeight: 128, paddingTop: spacing.md },
  error: { fontSize: fontSize.sm, color: colors.danger, fontWeight: "600" },
  hint: { fontSize: fontSize.xs, color: colors.textMuted, lineHeight: 16 },
});
