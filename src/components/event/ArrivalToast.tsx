import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text } from "react-native";
import Animated from "react-native-reanimated";

import { enterDown, exitFade } from "../../motion";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";

/** 「〇〇さんが到着しました」の短い通知（画面の上に少しだけ出る。押しても何も起きない） */
export function ArrivalToast({ notice }: { notice: { id: number; text: string } | null }) {
  if (!notice) return null;
  return (
    <Animated.View
      key={notice.id}
      entering={enterDown()}
      exiting={exitFade}
      pointerEvents="none"
      style={styles.toast}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Ionicons name="flag" size={16} color={colors.white} />
      <Text style={styles.text} numberOfLines={2}>
        {notice.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryDeep,
    ...elevation.md,
  },
  text: { flex: 1, fontSize: fontSize.sm + 1, fontWeight: "800", color: colors.white },
});
