import { LinearGradient } from "expo-linear-gradient";
import { Redirect } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { useSession } from "@/src/contexts/SessionContext";
import { colors, gradients, spacing } from "@/src/theme";

/** 起動時の振り分け。ログインとプロフィールの読み込みが終わったら行き先へ移る */
export default function Gate() {
  const { status, errorMessage, retry } = useSession();

  if (status === "ready") return <Redirect href="/map" />;
  if (status === "needsOnboarding") return <Redirect href="/onboarding" />;
  if (status === "signedOut") return <Redirect href="/welcome" />;
  if (status === "error") {
    return (
      <View style={styles.center}>
        <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
        <EmptyState icon="cloud-offline-outline" title="読み込めませんでした" message={errorMessage ?? undefined} />
        <Button title="もう一度試す" icon="refresh" onPress={retry} style={styles.retry} />
      </View>
    );
  }
  return <Loading message="準備しています…" />;
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background },
  retry: { marginHorizontal: spacing.xl },
});
