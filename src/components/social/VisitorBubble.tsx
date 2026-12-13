import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useClosedProfileText } from "../../hooks/useClosedProfileText";
import { useUserProfile } from "../../hooks/useUserProfile";
import { PROFILE_TIER_CLOSED } from "../../lib/constants";
import type { Encounter } from "../../lib/models";
import { profileTier } from "../../lib/profileTier";
import { formatRelativeTime } from "../../lib/time";
import { enterDown, exitFade } from "../../motion";
import { colors, elevation, fontSize, HIT_SLOP, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { PressableScale } from "../ui/PressableScale";
import { Skeleton } from "../ui/Skeleton";

type Props = {
  encounter: Encounter;
  isFriend: boolean;
  /** 吹き出しのしっぽの位置（左端からの距離） */
  anchorX: number;
  onClose: () => void;
  onOpenProfile: () => void;
};

const TAIL = 14;

/** 部屋の訪問者を押したときの吹き出し。すれ違った回数に応じて見られる項目が増える */
export function VisitorBubble({ encounter, isFriend, anchorX, onClose, onOpenProfile }: Props) {
  const profile = useUserProfile(encounter.uid);
  const tier = profileTier(encounter.count, isFriend);
  // 見られない段階では問い合わせない（権限エラーを無駄に出さない）
  const closed = useClosedProfileText(tier.closed ? encounter.uid : null);
  const remainingToClosed = Math.max(0, PROFILE_TIER_CLOSED - encounter.count);

  return (
    <Animated.View entering={enterDown()} exiting={exitFade} style={styles.wrap}>
      <View style={[styles.tail, { left: Math.max(spacing.lg, anchorX - TAIL / 2) }]} />
      <View style={styles.bubble}>
        <View style={styles.head}>
          <Avatar uri={profile?.iconURL} name={profile?.displayName} size={44} />
          <View style={styles.headBody}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {profile === null ? "退会したユーザー" : (profile?.displayName ?? "読み込み中…")}
              </Text>
              {isFriend ? (
                <View style={styles.friendPill}>
                  <Ionicons name="people" size={10} color={colors.primary} />
                  <Text style={styles.friendText}>友達</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.meta}>
              {encounter.count}回すれ違い・最後は{formatRelativeTime(encounter.lastAt)}
            </Text>
          </View>
          <PressableScale
            onPress={onClose}
            hitSlop={HIT_SLOP}
            haptic="select"
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="吹き出しを閉じる"
          >
            <Ionicons name="close" size={16} color={colors.textSecondary} />
          </PressableScale>
        </View>

        {profile === undefined ? (
          <View style={styles.skeletons}>
            <Skeleton width="70%" />
            <Skeleton width="45%" />
          </View>
        ) : profile ? (
          <>
            {tier.oneMessage && profile.oneMessage ? (
              <Text style={styles.oneMessage}>「{profile.oneMessage}」</Text>
            ) : null}

            {tier.tags && profile.tags.length > 0 ? (
              <View style={styles.tags}>
                {profile.tags.map((tag) => (
                  <View key={tag} style={styles.tag}>
                    <Text style={styles.tagText}>#{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {tier.closed ? (
              closed.loading ? (
                <Skeleton height={36} radius={radius.md} />
              ) : closed.text ? (
                <View style={styles.closedBox}>
                  <View style={styles.closedTitleRow}>
                    <Ionicons name="lock-open-outline" size={13} color={colors.primary} />
                    <Text style={styles.closedTitle}>限定プロフィール</Text>
                  </View>
                  <Text style={styles.closedText}>{closed.text}</Text>
                </View>
              ) : closed.denied ? (
                <LockedRow text="限定プロフィールはまだ見られません" />
              ) : null
            ) : (
              <LockedRow text={`限定プロフィールは あと${remainingToClosed}回で見られます`} />
            )}

            {tier.remainingToNext !== null && tier.nextLabel ? (
              <View style={styles.nextRow}>
                <Ionicons name="sparkles" size={13} color={colors.accent} />
                <Text style={styles.nextText}>
                  あと{tier.remainingToNext}回すれ違うと{tier.nextLabel}が見られます
                </Text>
              </View>
            ) : null}

            <Button title="プロフィールを見る" icon="person-outline" compact onPress={onOpenProfile} />
          </>
        ) : null}
      </View>
    </Animated.View>
  );
}

function LockedRow({ text }: { text: string }) {
  return (
    <View style={styles.locked}>
      <View style={styles.lockIcon}>
        <Ionicons name="lock-closed" size={12} color={colors.textMuted} />
      </View>
      <Text style={styles.lockedText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: TAIL / 2 },
  tail: {
    position: "absolute",
    top: 0,
    width: TAIL,
    height: TAIL,
    borderRadius: 3,
    backgroundColor: colors.surface,
    transform: [{ rotate: "45deg" }],
  },
  bubble: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.md,
  },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  headBody: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2 },
  name: { flexShrink: 1, fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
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
  meta: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  skeletons: { gap: spacing.sm },
  oneMessage: { fontSize: fontSize.md, color: colors.text, lineHeight: 22, fontWeight: "600" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 },
  tag: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  tagText: { fontSize: fontSize.xs + 1, fontWeight: "700", color: colors.primaryDeep },
  closedBox: { gap: spacing.xs, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md },
  closedTitleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  closedTitle: { fontSize: fontSize.xs, fontWeight: "800", color: colors.primary },
  closedText: { fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
  locked: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    padding: spacing.sm + 2,
  },
  lockIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  lockedText: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "600" },
  nextRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  nextText: { flex: 1, fontSize: fontSize.xs + 1, color: colors.accent, fontWeight: "700" },
});
