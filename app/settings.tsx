import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { confirm } from "@/src/components/actionSheet";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { useModerationActions } from "@/src/hooks/useModerationActions";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import { enterFade, enterUp, exitFade, haptic, layoutSpring } from "@/src/motion";
import { deleteAccount, RecentLoginRequiredError } from "@/src/services/account";
import { signOutUser } from "@/src/services/auth";
import { clearPresence } from "@/src/services/encounters";
import { clearShake } from "@/src/services/furufuru";
import { setEncounterEnabled } from "@/src/services/users";
import { colors, elevation, fontSize, MIN_TOUCH, radius, spacing } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

/** 行の左に置く角丸のアイコン */
function IconBubble({ name, tone = "primary" }: { name: IconName; tone?: "primary" | "muted" | "danger" }) {
  const palette = {
    primary: { bg: colors.primarySoft, fg: colors.primary },
    muted: { bg: colors.surfaceMuted, fg: colors.textSecondary },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
  }[tone];
  return (
    <View style={[styles.bubble, { backgroundColor: palette.bg }]}>
      <Ionicons name={name} size={18} color={palette.fg} />
    </View>
  );
}

/** 見出しとカードのまとまり。順番にふわっと出す */
function Section({ index, icon, title, children }: { index: number; icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <Animated.View entering={enterUp(index)} style={styles.group}>
      <View style={styles.sectionHeader}>
        <Ionicons name={icon} size={14} color={colors.textMuted} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.card}>{children}</View>
    </Animated.View>
  );
}

function BlockedRow({ uid, onUnblock }: { uid: string; onUnblock: () => void }) {
  const profile = useUserProfile(uid);
  const name = profile?.displayName ?? (profile === null ? "退会したユーザー" : "読み込み中…");
  return (
    <View style={styles.blockedRow}>
      <Avatar uri={profile?.iconURL} name={profile?.displayName} size={38} />
      <Text style={styles.blockedName} numberOfLines={1}>
        {name}
      </Text>
      <Button title="解除" variant="secondary" compact onPress={onUnblock} />
    </View>
  );
}

export default function SettingsScreen() {
  const { uid, profile, settings, isAnonymous, email } = useReadySession();
  const { unblock } = useModerationActions();
  const router = useRouter();
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { busy: signingOut, run: runSignOut } = useAsyncAction();

  const toggleEncounter = async (enabled: boolean) => {
    setToggling(true);
    try {
      await setEncounterEnabled(uid, settings, enabled);
    } catch (error) {
      console.warn("設定の保存に失敗しました", error);
      Alert.alert("保存できませんでした", "通信状況を確認して、もう一度お試しください。");
    } finally {
      setToggling(false);
    }
  };

  const signOutNow = () =>
    runSignOut(async () => {
      // ログアウトすると書き込めなくなるので、公開中の現在地とふるふるの合図を先に消しておく
      await Promise.all([clearPresence(uid).catch(() => undefined), clearShake(uid)]);
      await signOutUser();
      // 画面の切り替えはセッションの状態変化（未ログイン）で自動的に行われる
    }, "ログアウトできませんでした");

  // 匿名のままログアウトすると誰も戻れないデータが残るので、アカウントごと削除してから抜ける
  const confirmAnonymousSignOut = async () => {
    const ok = await confirm(
      "本当にログアウトしますか？",
      "この操作は取り消せません。ログアウトすると、このアカウントとデータ（プロフィール・投稿・すれ違いや友達の記録・写真）は削除されます。",
      "削除してログアウト"
    );
    if (ok) runSignOut(() => deleteAccount(uid, profile.iconPath), "ログアウトできませんでした");
  };

  const logout = async () => {
    if (!isAnonymous) {
      const ok = await confirm(
        "ログアウトしますか？",
        "登録したメールアドレスとパスワードで、いつでもまたログインできます。",
        "ログアウト",
        false
      );
      if (ok) signOutNow();
      return;
    }
    // 匿名のままログアウトすると戻る手段がないので、強く確認してメールアドレスの登録を勧める
    haptic.warning();
    Alert.alert(
      "このアカウントに戻れなくなります",
      "メールアドレスを登録していないため、ログアウトすると二度とこのアカウントに戻れません。ログアウトの際にデータは削除されます。",
      [
        { text: "メールアドレスを登録する", onPress: () => router.push("/auth/signup") },
        { text: "キャンセル", style: "cancel" },
        { text: "ログアウトする", style: "destructive", onPress: confirmAnonymousSignOut },
      ],
      { cancelable: true }
    );
  };

  const removeAccount = async () => {
    const first = await confirm(
      "アカウントを削除しますか？",
      "プロフィール、投稿、返信、リアクション、すれ違いの記録、画像がすべて削除されます。元に戻すことはできません。",
      "削除に進む"
    );
    if (!first) return;
    const second = await confirm("本当に削除しますか？", "この操作は取り消せません。", "完全に削除する");
    if (!second) return;
    setDeleting(true);
    try {
      await deleteAccount(uid, profile.iconPath);
      // 削除後はセッションが未ログインに変わり、ようこそ画面に戻る
    } catch (error) {
      console.warn("アカウント削除に失敗しました", error);
      Alert.alert(
        "削除できませんでした",
        error instanceof RecentLoginRequiredError ? error.message : "通信状況を確認して、もう一度お試しください。"
      );
      setDeleting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Section index={0} icon="walk-outline" title="すれ違い">
        <View style={styles.row}>
          <IconBubble name="walk" tone={settings.encounterEnabled ? "primary" : "muted"} />
          <Text style={[styles.itemTitle, styles.grow]}>すれ違い機能</Text>
          <Switch
            value={settings.encounterEnabled}
            onValueChange={(enabled) => {
              haptic.select();
              toggleEncounter(enabled);
            }}
            disabled={toggling}
            trackColor={{ true: colors.primary, false: colors.border }}
            ios_backgroundColor={colors.border}
            accessibilityLabel="すれ違い機能"
          />
        </View>
        <Text style={[styles.itemNote, styles.indentedNote]}>
          オンの間は、アプリを開いているときだけ、おおよその現在地（約10m単位）を近くの利用者との照合に使います。
          アプリを閉じるかオフにすると、公開していた現在地は削除されます。
        </Text>
      </Section>

      <Section index={1} icon="hand-left-outline" title="ブロック中のユーザー">
        {settings.blockedUserIds.length === 0 ? (
          <Animated.View entering={enterFade()} style={styles.row}>
            <IconBubble name="shield-checkmark-outline" tone="muted" />
            <Text style={[styles.itemNote, styles.grow]}>ブロックしているユーザーはいません。</Text>
          </Animated.View>
        ) : (
          settings.blockedUserIds.map((blockedUid, i) => (
            <Animated.View
              key={blockedUid}
              entering={enterFade()}
              exiting={exitFade}
              layout={layoutSpring}
              style={i > 0 ? styles.divided : undefined}
            >
              <BlockedRow uid={blockedUid} onUnblock={() => unblock(blockedUid)} />
            </Animated.View>
          ))
        )}
      </Section>

      <Section index={2} icon="information-circle-outline" title="このアプリについて">
        <PressableScale
          onPress={() => router.push("/terms")}
          haptic="select"
          scaleTo={0.98}
          style={styles.row}
          accessibilityRole="button"
        >
          <IconBubble name="document-text-outline" />
          <Text style={[styles.itemTitle, styles.grow]}>利用規約とガイドライン</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </PressableScale>
        <View style={[styles.row, styles.divided]}>
          <IconBubble name="pricetag-outline" tone="muted" />
          <Text style={[styles.itemTitle, styles.grow]}>バージョン</Text>
          <Text style={styles.version}>{Constants.expoConfig?.version ?? "-"}</Text>
        </View>
      </Section>

      <Section index={3} icon="person-circle-outline" title="アカウント">
        {isAnonymous ? (
          <View style={styles.upgradeCard}>
            <View style={styles.accountNote}>
              <IconBubble name="shield-checkmark-outline" />
              <View style={styles.grow}>
                <Text style={styles.itemTitle}>メールアドレスを登録してアカウントを守る</Text>
                <Text style={[styles.itemNote, styles.upgradeNote]}>
                  いまは登録なしで使っています。機種変更やアプリの削除をすると、このアカウントのデータには二度と戻れません。
                  登録しても今のデータはそのまま使えます。
                </Text>
              </View>
            </View>
            <Button title="メールアドレスを登録" icon="mail-outline" onPress={() => router.push("/auth/signup")} />
          </View>
        ) : (
          <View style={styles.row}>
            <IconBubble name="mail-outline" />
            <View style={styles.grow}>
              <Text style={styles.itemCaption}>登録したメールアドレス</Text>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {email ?? "-"}
              </Text>
            </View>
          </View>
        )}
        <PressableScale
          onPress={logout}
          disabled={signingOut}
          haptic="select"
          scaleTo={0.98}
          style={[styles.row, styles.divided, signingOut && styles.dim]}
          accessibilityRole="button"
          accessibilityState={{ disabled: signingOut, busy: signingOut }}
        >
          <IconBubble name="log-out-outline" tone="muted" />
          <Text style={[styles.itemTitle, styles.grow]}>ログアウト</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </PressableScale>
        <View style={[styles.accountBody, styles.divided]}>
          <Text style={styles.itemNote}>
            プロフィール・投稿・すれ違いの記録などをすべて削除して退会します。
          </Text>
          <Button title="アカウントを削除" icon="trash-outline" variant="danger" onPress={removeAccount} loading={deleting} />
        </View>
      </Section>
    </ScrollView>
  );
}

const BUBBLE = 34;

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl * 2 },
  group: { gap: spacing.sm },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2, marginLeft: spacing.sm },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    ...elevation.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: MIN_TOUCH + 12,
    paddingVertical: spacing.sm,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  grow: { flex: 1 },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: radius.md - 2,
    alignItems: "center",
    justifyContent: "center",
  },
  itemTitle: { fontSize: fontSize.md, color: colors.text, fontWeight: "700" },
  itemNote: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  indentedNote: { marginLeft: BUBBLE + spacing.md, paddingBottom: spacing.md },
  version: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: "600", fontVariant: ["tabular-nums"] },
  blockedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: MIN_TOUCH + 16,
    paddingVertical: spacing.sm,
  },
  blockedName: { flex: 1, fontSize: fontSize.md, fontWeight: "600", color: colors.text },
  accountBody: { gap: spacing.md, paddingVertical: spacing.md },
  accountNote: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  upgradeCard: {
    gap: spacing.md,
    marginVertical: spacing.md,
    padding: spacing.md + 2,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  upgradeNote: { marginTop: spacing.xs },
  itemCaption: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600", marginBottom: 2 },
  dim: { opacity: 0.5 },
});
