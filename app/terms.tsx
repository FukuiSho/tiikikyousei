import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { TERMS_SECTIONS } from "@/src/lib/terms";
import { enterUp } from "@/src/motion";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

export default function TermsScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {TERMS_SECTIONS.map((section, i) => (
        <Animated.View key={section.title} entering={enterUp(i)} style={styles.section}>
          <View style={styles.head}>
            {/* 番号は見た目の目印なので読み上げない */}
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.number}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text style={styles.numberText}>{i + 1}</Text>
            </LinearGradient>
            <Text style={styles.title} accessibilityRole="header">
              {section.title}
            </Text>
          </View>
          <Text style={styles.body}>{section.body}</Text>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const NUMBER = 28;

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.lg + 2,
    gap: spacing.md,
    ...elevation.sm,
  },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  number: {
    width: NUMBER,
    height: NUMBER,
    borderRadius: radius.sm + 1,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.white, fontVariant: ["tabular-nums"] },
  title: { flex: 1, fontSize: fontSize.lg, fontWeight: "800", color: colors.text, letterSpacing: 0.2 },
  body: { fontSize: fontSize.md, color: colors.textSecondary, lineHeight: 26, letterSpacing: 0.2 },
});
