import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colors, fontSize, spacing } from "../theme";

export function Loading({ message }: { message?: string }) {
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={message ?? "読み込み中"}>
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? <Text style={styles.text}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, backgroundColor: colors.background },
  text: { fontSize: fontSize.sm, color: colors.textSecondary },
});
