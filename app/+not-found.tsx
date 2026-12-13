import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Link, Stack } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { EmptyState } from "@/src/components/EmptyState";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { enterUp } from "@/src/motion";
import { colors, fontSize, glow, gradients, MIN_TOUCH, radius, spacing } from "@/src/theme";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "ページが見つかりません" }} />
      <View style={styles.container}>
        <EmptyState icon="compass-outline" title="このページは存在しません" />
        {/* 遷移は従来どおり Link に任せ、見た目だけ主ボタンに揃える */}
        <Animated.View entering={enterUp(3)} style={styles.action}>
          <Link href="/" asChild>
            <PressableScale accessibilityRole="link" style={[styles.button, glow(colors.primary)]}>
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, styles.buttonShape]}
              />
              <Ionicons name="home" size={18} color={colors.white} />
              <Text style={styles.buttonText}>ホームに戻る</Text>
            </PressableScale>
          </Link>
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background },
  action: { alignSelf: "stretch", paddingHorizontal: spacing.xl },
  button: {
    minHeight: MIN_TOUCH + 8,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  buttonShape: { borderRadius: radius.lg },
  buttonText: { fontSize: fontSize.md + 1, fontWeight: "800", color: colors.white, letterSpacing: 0.3 },
});
