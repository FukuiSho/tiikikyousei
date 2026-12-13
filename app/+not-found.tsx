import { Link, Stack } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontSize, spacing } from "@/src/theme";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "ページが見つかりません" }} />
      <View style={styles.container}>
        <Text style={styles.title}>このページは存在しません</Text>
        <Link href="/" style={styles.link}>
          ホームに戻る
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background },
  title: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
  link: { marginTop: spacing.lg, paddingVertical: spacing.md, fontSize: fontSize.md, color: colors.primary, fontWeight: "700" },
});
