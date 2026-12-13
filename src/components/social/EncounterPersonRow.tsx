import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useUserProfile } from "../../hooks/useUserProfile";
import type { Encounter } from "../../lib/models";
import { formatRelativeTime } from "../../lib/time";
import { enterUp } from "../../motion";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { PressableScale } from "../ui/PressableScale";

type Props = {
  encounter: Encounter;
  index: number;
  onPress: () => void;
  isFriend?: boolean;
};

/** すれ違った人の 1 行（アバター・名前・ひとこと・最後にすれ違った時刻・回数） */
export function EncounterPersonRow({ encounter, index, onPress, isFriend }: Props) {
  const profile = useUserProfile(encounter.uid);
  // 退会済みのユーザーは一覧に出さない
  if (profile === null) return null;
  const name = profile?.displayName ?? "読み込み中…";
  const lastSeen = formatRelativeTime(encounter.lastAt);
  return (
    // 最初の画面分だけ順番に遅らせ、スクロールで現れる行はすぐ出す
    <Animated.View entering={enterUp(index < 12 ? index : 0)}>
      <PressableScale
        onPress={onPress}
        disabled={!profile}
        scaleTo={0.97}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`${name}、${encounter.count}回すれ違い、最後は${lastSeen}`}
      >
        <Avatar uri={profile?.iconURL} name={profile?.displayName} size={52} />
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {isFriend ? (
              <View style={styles.friendPill}>
                <Ionicons name="people" size={10} color={colors.primary} />
                <Text style={styles.friendText}>友達</Text>
              </View>
            ) : null}
          </View>
          {profile?.oneMessage ? (
            <Text style={styles.message} numberOfLines={1}>
              {profile.oneMessage}
            </Text>
          ) : null}
          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={12} color={colors.textMuted} />
            <Text style={styles.meta}>{lastSeen}</Text>
          </View>
        </View>
        <View style={styles.countPill}>
          <Text style={styles.countValue}>{encounter.count}</Text>
          <Text style={styles.countUnit}>回目</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    paddingRight: spacing.sm,
    ...elevation.sm,
  },
  body: { flex: 1, gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2 },
  name: { flexShrink: 1, fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  friendPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  friendText: { fontSize: 10, fontWeight: "800", color: colors.primary },
  message: { fontSize: fontSize.sm, color: colors.textSecondary },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  meta: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  countPill: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 1,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  countValue: { fontSize: fontSize.lg, fontWeight: "900", color: colors.primary, fontVariant: ["tabular-nums"] },
  countUnit: { fontSize: fontSize.xs, fontWeight: "800", color: colors.primaryDeep },
});
