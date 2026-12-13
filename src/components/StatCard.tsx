import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { enterPop, enterUp } from "../motion";
import { colors, elevation, fontSize, radius, spacing } from "../theme";

/** 数字の並び。カードが順にふわっと出て、値が変わるとポンと弾む */
export function StatRow({ items }: { items: { label: string; value: number | string }[] }) {
  return (
    <View style={styles.row}>
      {items.map((item, i) => (
        <Animated.View
          key={item.label}
          entering={enterUp(i)}
          style={styles.card}
          accessible
          accessibilityLabel={`${item.label} ${item.value}`}
        >
          <Animated.Text key={String(item.value)} entering={enterPop()} style={styles.value}>
            {item.value}
          </Animated.Text>
          <Text style={styles.label}>{item.label}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.lg,
    alignItems: "center",
    gap: 2,
    ...elevation.sm,
  },
  value: {
    fontSize: fontSize.xxl,
    fontWeight: "900",
    color: colors.primary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.5,
  },
  label: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "700" },
});
