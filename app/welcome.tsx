import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormError, TextLink } from "@/src/components/auth/AuthParts";
import { Button } from "@/src/components/Button";
import { useAuthAction } from "@/src/hooks/useAuthAction";
import { enterPop, enterUp } from "@/src/motion";
import { startAnonymous } from "@/src/services/auth";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: "walk-outline", label: "すれ違い" },
  { icon: "phone-portrait-outline", label: "ふるふる" },
  { icon: "calendar-outline", label: "近くのイベント" },
];

/** 未ログイン時の最初の画面 */
export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { busy, error, run } = useAuthAction();

  // 成功するとセッションが切り替わり、プロフィール登録へ自動で移る
  const startAsGuest = () => run(startAnonymous);

  return (
    <View style={styles.root}>
      {/* 緑の背景の上だけ白い文字にする（上にログイン画面などが重なったら元に戻す） */}
      {focused && <StatusBar style="light" />}
      <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[styles.orb, styles.orbTop]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottom]} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Animated.View entering={enterPop(60)} style={[styles.logo, elevation.md]}>
            <Ionicons name="leaf" size={44} color={colors.primary} />
          </Animated.View>
          <Animated.Text entering={enterUp(1)} style={styles.appName} accessibilityRole="header">
            地域共生
          </Animated.Text>
          <Animated.Text entering={enterUp(2)} style={styles.catch}>
            近所の人と、ゆるくつながる。
          </Animated.Text>
          <Animated.Text entering={enterUp(3)} style={styles.lead}>
            すれ違った人を知ったり、近くのイベントに参加したり。{"\n"}となりの誰かと、無理なく出会えるアプリです。
          </Animated.Text>
          <Animated.View entering={enterUp(4)} style={styles.features}>
            {FEATURES.map((f) => (
              <View key={f.label} style={styles.feature}>
                <Ionicons name={f.icon} size={15} color={colors.white} />
                <Text style={styles.featureText}>{f.label}</Text>
              </View>
            ))}
          </Animated.View>
        </View>

        <Animated.View entering={enterUp(5)} style={[styles.panel, elevation.lg]}>
          <Button title="新規登録" icon="person-add-outline" onPress={() => router.push("/auth/signup")} disabled={busy} />
          <Button
            title="ログイン"
            icon="log-in-outline"
            variant="secondary"
            onPress={() => router.push("/auth/login")}
            disabled={busy}
          />
          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>または</Text>
            <View style={styles.orLine} />
          </View>
          <Button title="登録せずにはじめる" icon="walk-outline" variant="ghost" onPress={startAsGuest} loading={busy} />
          <Text style={styles.note}>あとからメールアドレスを登録して、データを引き継ぐこともできます。</Text>
          <FormError message={error} />
          <View style={styles.links}>
            <TextLink title="パスワードを忘れてしまった" onPress={() => router.push("/auth/reset")} />
            <Text style={styles.separator}>・</Text>
            <TextLink title="利用規約とガイドライン" onPress={() => router.push("/terms")} />
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const LOGO = 84;
const ORB = 320;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primary },
  orb: { position: "absolute", width: ORB, height: ORB, borderRadius: ORB / 2, backgroundColor: colors.white, opacity: 0.08 },
  orbTop: { top: -ORB * 0.35, right: -ORB * 0.3 },
  orbBottom: { top: ORB * 0.9, left: -ORB * 0.45 },
  content: { flexGrow: 1, justifyContent: "space-between", paddingHorizontal: spacing.lg + 2, gap: spacing.xl },
  hero: { alignItems: "center", gap: spacing.sm, paddingTop: spacing.xl },
  logo: {
    width: LOGO,
    height: LOGO,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  appName: { fontSize: fontSize.display + 8, fontWeight: "900", color: colors.white, letterSpacing: 2, textAlign: "center" },
  catch: { fontSize: fontSize.xl, fontWeight: "800", color: colors.white, textAlign: "center" },
  lead: { fontSize: fontSize.sm + 1, fontWeight: "600", color: colors.white, textAlign: "center", lineHeight: 22, marginTop: spacing.xs },
  features: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm, marginTop: spacing.md },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  featureText: { fontSize: fontSize.xs + 1, fontWeight: "700", color: colors.white },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  orRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginVertical: spacing.xs },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  orText: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  note: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: "center", lineHeight: 17, marginTop: -spacing.xs },
  links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", marginTop: spacing.xs },
  separator: { fontSize: fontSize.sm, color: colors.textMuted },
});
