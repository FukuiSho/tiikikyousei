import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { confirm } from "@/src/components/actionSheet";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useModerationActions } from "@/src/hooks/useModerationActions";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import { deleteAccount } from "@/src/services/account";
import { setEncounterEnabled } from "@/src/services/users";
import { colors, fontSize, radius, spacing } from "@/src/theme";

function BlockedRow({ uid, onUnblock }: { uid: string; onUnblock: () => void }) {
  const profile = useUserProfile(uid);
  const name = profile?.displayName ?? (profile === null ? "退会したユーザー" : "読み込み中…");
  return (
    <View style={styles.blockedRow}>
      <Avatar uri={profile?.iconURL} name={profile?.displayName} size={36} />
      <Text style={styles.blockedName} numberOfLines={1}>
        {name}
      </Text>
      <Button title="解除" variant="secondary" compact onPress={onUnblock} />
    </View>
  );
}

export default function SettingsScreen() {
  const { uid, profile, settings } = useReadySession();
  const { unblock } = useModerationActions();
  const router = useRouter();
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
      // 削除後は新しい匿名アカウントで最初の登録画面に戻る
    } catch (error) {
      console.warn("アカウント削除に失敗しました", error);
      Alert.alert("削除できませんでした", "通信状況を確認して、もう一度お試しください。");
      setDeleting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>すれ違い</Text>
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.itemTitle}>すれ違い機能</Text>
            <Text style={styles.itemNote}>
              オンの間は、アプリを開いているときだけ、おおよその現在地（約10m単位）を近くの利用者との照合に使います。
              アプリを閉じるかオフにすると、公開していた現在地は削除されます。
            </Text>
          </View>
          <Switch
            value={settings.encounterEnabled}
            onValueChange={toggleEncounter}
            disabled={toggling}
            trackColor={{ true: colors.primary, false: colors.border }}
            accessibilityLabel="すれ違い機能"
          />
        </View>
      </View>

      <Text style={styles.sectionTitle}>ブロック中のユーザー</Text>
      <View style={styles.card}>
        {settings.blockedUserIds.length === 0 ? (
          <Text style={styles.itemNote}>ブロックしているユーザーはいません。</Text>
        ) : (
          settings.blockedUserIds.map((blockedUid) => (
            <BlockedRow key={blockedUid} uid={blockedUid} onUnblock={() => unblock(blockedUid)} />
          ))
        )}
      </View>

      <Text style={styles.sectionTitle}>このアプリについて</Text>
      <View style={styles.card}>
        <Pressable
          onPress={() => router.push("/terms")}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.itemTitle}>利用規約とガイドライン</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <View style={styles.linkRow}>
          <Text style={styles.itemTitle}>バージョン</Text>
          <Text style={styles.itemNote}>{Constants.expoConfig?.version ?? "-"}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>アカウント</Text>
      <View style={styles.card}>
        <Text style={styles.itemNote}>
          この端末の匿名アカウントです。アプリを削除したり端末を変えたりすると、同じアカウントには戻れません。
        </Text>
        <Button title="アカウントを削除" icon="trash-outline" variant="danger" onPress={removeAccount} loading={deleting} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary, marginTop: spacing.md, marginLeft: spacing.xs },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  switchText: { flex: 1, gap: spacing.xs },
  itemTitle: { fontSize: fontSize.md, color: colors.text, fontWeight: "600" },
  itemNote: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  blockedRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  blockedName: { flex: 1, fontSize: fontSize.md, color: colors.text },
  linkRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 36 },
  pressed: { opacity: 0.7 },
});
