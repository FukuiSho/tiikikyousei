import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { TERMS_SECTIONS } from "@/src/lib/terms";
import { colors, fontSize, radius, spacing } from "@/src/theme";

export default function TermsScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {TERMS_SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.title} accessibilityRole="header">
            {section.title}
          </Text>
          <Text style={styles.body}>{section.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  section: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  title: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  body: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 22 },
});
