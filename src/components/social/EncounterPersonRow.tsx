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
import { tierLevelLabel, tierProgress } from "../home/homeLogic";
import { TierBadge } from "../home/TierProgress";
import { PressableScale } from "../ui/PressableScale";

type Props = {
  encounter: Encounter;
  index: number;
  onPress: () => void;
  isFriend?: boolean;
  /** 前回ホームを見たあとに来た人 */
  isNew?: boolean;
};

const AVATAR = 48;

/** すれ違った人の 1 行（アバター・名前・友達の印・ひとこと・最後に会った時刻・公開段階・回数） */
export function EncounterPersonRow({ encounter, index, onPress, isFriend = false, isNew = false }: Props) {
  const profile = useUserProfile(encounter.uid);
  // 退会済みのユーザーは一覧に出さない
  if (profile === null) return null;
  const name = profile?.displayName ?? "読み込み中…";
  const lastSeen = formatRelativeTime(encounter.lastAt);
  const progress = tierProgress(encounter.count, isFriend);
  // ひとことは見られる段階になってから出す
  const message = progress.steps[0].reached ? profile?.oneMessage : "";
  const label = [
    name,
    isFriend ? "友達" : null,
    isNew ? "新しい訪問者" : null,
    `${encounter.count}回すれ違い`,
    lastSeen ? `最後は${lastSeen}` : null,
    `公開段階 ${tierLevelLabel(progress.level)}`,
  ]
    .filter(Boolean)
    .join("、");

  return (
    // 最初の画面分だけ順番に遅らせ、スクロールで現れる行はすぐ出す
    <Animated.View entering={enterUp(index < 12 ? index : 0)}>
      <PressableScale
        onPress={onPress}
        disabled={!profile}
        scaleTo={0.97}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View>
          <Avatar uri={profile?.iconURL} name={profile?.displayName} size={AVATAR} />
          {isNew ? <View style={styles.newDot} /> : null}
        </View>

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
          {message ? (
            <Text style={styles.message} numberOfLines={1}>
              {message}
            </Text>
          ) : null}
          <View style={styles.metaRow}>
            {lastSeen ? (
              <>
                <Ionicons name="time-outline" size={12} color={colors.textMuted} />
                <Text style={styles.meta}>{lastSeen}</Text>
                <View style={styles.metaDot} />
              </>
            ) : null}
            <TierBadge level={progress.level} />
          </View>
        </View>

        <View style={styles.count}>
          <Text style={styles.countValue}>{encounter.count}</Text>
          <Text style={styles.countUnit}>回</Text>
        </View>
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
    paddingRight: spacing.lg,
    ...elevation.sm,
  },
  newDot: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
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
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
  meta: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.border, marginHorizontal: 3 },
  count: { alignItems: "center", minWidth: 32 },
  countValue: {
    fontSize: fontSize.xl,
    fontWeight: "800",
    color: colors.primary,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  countUnit: { fontSize: 10, fontWeight: "700", color: colors.textMuted, marginTop: -2 },
});
