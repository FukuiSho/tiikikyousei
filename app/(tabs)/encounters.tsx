import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/src/components/Avatar";
import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { StatRow } from "@/src/components/StatCard";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useEncounters } from "@/src/hooks/useEncounters";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import { summarizeEncounters } from "@/src/lib/encounter";
import type { Encounter } from "@/src/lib/models";
import { formatRelativeTime } from "@/src/lib/time";
import { colors, fontSize, radius, spacing } from "@/src/theme";

function EncounterRow({ encounter, onPress }: { encounter: Encounter; onPress: () => void }) {
  const profile = useUserProfile(encounter.uid);
  // 退会済みのユーザーは一覧に出さない
  if (profile === null) return null;
  const name = profile?.displayName ?? "読み込み中…";
  return (
    <Pressable
      onPress={onPress}
      disabled={!profile}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${name}、${encounter.count}回すれ違い、最後は${formatRelativeTime(encounter.lastAt)}`}
    >
      <Avatar uri={profile?.iconURL} name={profile?.displayName} size={48} />
      <View style={styles.rowBody}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {profile?.oneMessage ? (
          <Text style={styles.message} numberOfLines={1}>
            {profile.oneMessage}
          </Text>
        ) : null}
        <Text style={styles.meta}>
          {formatRelativeTime(encounter.lastAt)}・{encounter.count}回目
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function EncountersScreen() {
  const { uid, settings, blockedUserIds } = useReadySession();
  const { encounters, loading, error } = useEncounters(uid);
  const router = useRouter();

  const visible = useMemo(
    () => encounters.filter((e) => !blockedUserIds.has(e.uid)),
    [encounters, blockedUserIds]
  );
  const stats = summarizeEncounters(visible, new Date());

  if (loading) return <Loading />;

  return (
    <FlatList
      data={visible}
      keyExtractor={(item) => item.uid}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.header}>
          {!settings.encounterEnabled && (
            <Pressable
              onPress={() => router.push("/settings")}
              style={styles.notice}
              accessibilityRole="button"
              accessibilityLabel="すれ違い機能はオフです。設定を開く"
            >
              <Ionicons name="pause-circle" size={20} color={colors.accent} />
              <Text style={styles.noticeText}>すれ違い機能はオフです。オンにすると記録が始まります。</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
          )}
          {error && <Text style={styles.error}>記録を読み込めませんでした。通信状況を確認してください。</Text>}
          <StatRow
            items={[
              { label: "今日すれ違った人", value: stats.today },
              { label: "すれ違った人数", value: stats.people },
              { label: "合計回数", value: stats.total },
            ]}
          />
          {visible.length > 0 && <Text style={styles.sectionTitle}>最近すれ違った人</Text>}
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="footsteps-outline"
          title="まだ誰ともすれ違っていません"
          message={
            "アプリを開いたまま出かけると、近く（約30m以内）にいた利用者が記録されます。\n" +
            "記録はあなただけが見られます。"
          }
        />
      }
      renderItem={({ item }) => (
        <EncounterRow
          encounter={item}
          onPress={() => router.push({ pathname: "/user/[id]", params: { id: item.uid } })}
        />
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.md },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "#FDF0E7",
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noticeText: { flex: 1, fontSize: fontSize.sm, color: colors.text },
  error: { color: colors.danger, fontSize: fontSize.sm },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary, marginTop: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  rowBody: { flex: 1, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  message: { fontSize: fontSize.sm, color: colors.textSecondary },
  meta: { fontSize: fontSize.xs, color: colors.textMuted },
  separator: { height: spacing.sm },
  pressed: { opacity: 0.7 },
});
