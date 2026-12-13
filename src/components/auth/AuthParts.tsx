import { Ionicons } from "@expo/vector-icons";
import { useHeaderHeight } from "@react-navigation/elements";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { enterDown, enterPop, enterUp, exitFade } from "../../motion";
import { colors, elevation, fontSize, glow, gradients, HIT_SLOP, radius, spacing } from "../../theme";
import { TextField } from "../TextField";
import { PressableScale } from "../ui/PressableScale";

type IconName = keyof typeof Ionicons.glyphMap;

/** ログイン系の画面の土台。キーボードが出ても入力欄が隠れないようにする */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? headerHeight : 0}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** 画面上部のアイコン・見出し・説明 */
export function AuthIntro({ icon, title, lead }: { icon: IconName; title: string; lead?: string }) {
  return (
    <View style={styles.intro}>
      <Animated.View entering={enterPop(40)} style={[styles.introIcon, glow(colors.primary)]}>
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.introIconShape]}
        />
        <Ionicons name={icon} size={30} color={colors.white} />
      </Animated.View>
      <Animated.Text entering={enterUp(1)} style={styles.introTitle} accessibilityRole="header">
        {title}
      </Animated.Text>
      {lead ? (
        <Animated.Text entering={enterUp(2)} style={styles.introLead}>
          {lead}
        </Animated.Text>
      ) : null}
    </View>
  );
}

/** 入力欄をまとめる白いカード */
export function FormCard({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <Animated.View entering={enterUp(index)} style={styles.card}>
      {children}
    </Animated.View>
  );
}

/** 淡い緑の案内（引き継ぎの説明など） */
export function Notice({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <View style={styles.notice}>
      <Ionicons name={icon} size={16} color={colors.primaryDeep} />
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

/** 認証の失敗理由。画面の中に出して、何を直せばよいか分かるようにする */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Animated.View
      entering={enterDown()}
      exiting={exitFade}
      style={styles.error}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="alert-circle" size={18} color={colors.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </Animated.View>
  );
}

type PasswordFieldProps = Omit<React.ComponentProps<typeof TextField>, "label" | "secureTextEntry" | "limit"> & {
  label?: string;
};

/** パスワードの入力欄。見出しの右で表示・非表示を切り替えられる */
export function PasswordField({ label = "パスワード", ...rest }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.fieldWrap}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <PressableScale
          onPress={() => setVisible((v) => !v)}
          haptic="select"
          hitSlop={HIT_SLOP}
          scaleTo={0.96}
          style={styles.reveal}
          accessibilityRole="button"
          accessibilityLabel={visible ? "パスワードを隠す" : "パスワードを表示する"}
        >
          <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={16} color={colors.primary} />
          <Text style={styles.revealText}>{visible ? "隠す" : "表示"}</Text>
        </PressableScale>
      </View>
      <TextField
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        accessibilityLabel={label}
        {...rest}
        secureTextEntry={!visible}
      />
    </View>
  );
}

/** 文字だけのリンク（パスワードを忘れた・新規登録へ など） */
export function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      hitSlop={HIT_SLOP}
      scaleTo={0.97}
      style={styles.link}
      accessibilityRole="link"
    >
      <Text style={styles.linkText}>{title}</Text>
    </PressableScale>
  );
}

const INTRO_ICON = 64;

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: spacing.xl, gap: spacing.lg },
  intro: { alignItems: "center", gap: spacing.sm, marginBottom: spacing.xs },
  introIcon: {
    width: INTRO_ICON,
    height: INTRO_ICON,
    borderRadius: radius.lg + 4,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  introIconShape: { borderRadius: radius.lg + 4 },
  introTitle: { fontSize: fontSize.xxl, fontWeight: "900", color: colors.text, textAlign: "center", letterSpacing: 0.3 },
  introLead: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", lineHeight: 23 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.lg + 2,
    gap: spacing.lg,
    ...elevation.sm,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  noticeText: { flex: 1, fontSize: fontSize.sm, color: colors.primaryDeep, lineHeight: 20 },
  error: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
  },
  errorText: { flex: 1, fontSize: fontSize.sm, color: colors.danger, fontWeight: "700", lineHeight: 20 },
  // TextField の見出しと同じ並び・文字にそろえる
  fieldWrap: { gap: spacing.xs + 2 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.2 },
  reveal: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  revealText: { fontSize: fontSize.xs + 1, fontWeight: "700", color: colors.primary },
  link: { paddingVertical: spacing.xs, alignSelf: "center" },
  linkText: { fontSize: fontSize.sm, fontWeight: "700", color: colors.primary, textAlign: "center" },
});
