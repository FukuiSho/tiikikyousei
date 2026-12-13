import React from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";

import { countChars } from "../lib/validation";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = Omit<TextInputProps, "style"> & {
  label?: string;
  /** 文字数カウンターの上限（表示用） */
  limit?: number;
  error?: string | null;
  hint?: string;
};

export function TextField({ label, limit, error, hint, multiline, value = "", ...rest }: Props) {
  const length = countChars(value);
  const over = limit !== undefined && length > limit;
  return (
    <View style={styles.wrap}>
      {(label || limit !== undefined) && (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {limit !== undefined && (
            <Text style={[styles.counter, over && styles.counterOver]}>
              {length}/{limit}
            </Text>
          )}
        </View>
      )}
      <TextInput
        value={value}
        multiline={multiline}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && styles.multiline, (error || over) && styles.inputError]}
        textAlignVertical={multiline ? "top" : "center"}
        accessibilityLabel={label}
        {...rest}
      />
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  label: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  counter: { fontSize: fontSize.xs, color: colors.textMuted },
  counterOver: { color: colors.danger, fontWeight: "700" },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
    minHeight: 48,
  },
  multiline: { minHeight: 120, paddingTop: spacing.md },
  inputError: { borderColor: colors.danger },
  error: { fontSize: fontSize.sm, color: colors.danger },
  hint: { fontSize: fontSize.xs, color: colors.textMuted },
});
