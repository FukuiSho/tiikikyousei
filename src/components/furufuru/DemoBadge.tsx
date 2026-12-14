import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { enterFade } from "@/src/motion";
import { colors, fontSize, radius, spacing } from "@/src/theme";

/** デモ中であることを示す小さな印（本物と取り違えないように常に出す） */
export function DemoBadge() {
  return (
    <Animated.View entering={enterFade()} style={styles.badge} accessibilityLabel="デモ中です">
      <View style={styles.inner}>
        <Ionicons name="sparkles" size={11} color={colors.accent} />
        <Text style={styles.text}>デモ</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 122, 89, 0.35)",
  },
  inner: { flexDirection: "row", alignItems: "center", gap: 3 },
  text: { fontSize: fontSize.xs, fontWeight: "900", color: colors.accent, letterSpacing: 0.5 },
});
