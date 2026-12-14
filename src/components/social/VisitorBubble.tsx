import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useClosedProfileText } from "../../hooks/useClosedProfileText";
import { useUserProfile } from "../../hooks/useUserProfile";
import { PROFILE_TIER_TAGS } from "../../lib/constants";
import type { Encounter } from "../../lib/models";
import { profileTier } from "../../lib/profileTier";
import { formatRelativeTime } from "../../lib/time";
import { enterDown, exitFade } from "../../motion";
import { colors, elevation, fontSize, HIT_SLOP, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { tierProgress } from "../home/homeLogic";
import { TierProgress } from "../home/TierProgress";
import { PressableScale } from "../ui/PressableScale";
import { Skeleton } from "../ui/Skeleton";

type Props = {
  encounter: Encounter;
  isFriend: boolean;
  /** 前回ホームを見たあとに来た人 */
  isNew?: boolean;
  /** 吹き出しのしっぽの位置（左端からの距離） */
  anchorX: number;
  onClose: () => void;
  onOpenProfile: () => void;
};

const TAIL = 14;

function Section({ title, icon, children }: { title: string; icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Ionicons name={icon} size={12} color={colors.textMuted} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

/** 部屋の訪問者を押したときの吹き出し。すれ違った回数に応じて見られる項目が増える */
export function VisitorBubble({ encounter, isFriend, isNew, anchorX, onClose, onOpenProfile }: Props) {
  const profile = useUserProfile(encounter.uid);
  const tier = profileTier(encounter.count, isFriend);
  const progress = tierProgress(encounter.count, isFriend);
  // 見られない段階では問い合わせない（権限エラーを無駄に出さない）
  const closed = useClosedProfileText(tier.closed ? encounter.uid : null);
  const remainingToTags = Math.max(0, PROFILE_TIER_TAGS - encounter.count);
  const lastSeen = formatRelativeTime(encounter.lastAt);

  return (
    <Animated.View entering={enterDown()} exiting={exitFade} style={styles.wrap}>
      <View style={[styles.tail, { left: Math.max(spacing.lg, anchorX - TAIL / 2) }]} />
      <View style={styles.bubble}>
        <View style={styles.head}>
          <Avatar uri={profile?.iconURL} name={profile?.displayName} size={48} ring={isFriend} />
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
              {isNew ? (
                <View style={styles.newPill}>
                  <Text style={styles.newText}>NEW</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaStrong}>{encounter.count}回すれ違い</Text>
              {lastSeen ? <Text style={styles.meta}>・最後は{lastSeen}</Text> : null}
            </View>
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
            <Skeleton height={72} radius={radius.lg} />
          </View>
        ) : profile ? (
          <>
            <Section title="ひとこと" icon="chatbubble-ellipses-outline">
              {!tier.oneMessage ? (
                <LockedRow text="1回すれ違うと見られます" />
              ) : profile.oneMessage ? (
                <View style={styles.quote}>
                  <Text style={styles.quoteText}>{profile.oneMessage}</Text>
                </View>
              ) : (
                <Text style={styles.none}>まだ書かれていません</Text>
              )}
            </Section>

            <Section title="趣味・興味" icon="pricetags-outline">
              {!tier.tags ? (
                <LockedRow text={`あと${remainingToTags}回すれ違うと見られます`} />
              ) : profile.tags.length > 0 ? (
                <View style={styles.tags}>
                  {profile.tags.map((tag) => (
                    <View key={tag} style={styles.tag}>
                      <Text style={styles.tagText}>#{tag}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.none}>まだ登録されていません</Text>
              )}
            </Section>

            {tier.closed ? (
              <Section title="限定プロフィール" icon="lock-open-outline">
                {closed.loading ? (
                  <Skeleton height={36} radius={radius.md} />
                ) : closed.text ? (
                  <View style={styles.closedBox}>
                    <Text style={styles.closedText}>{closed.text}</Text>
                  </View>
                ) : closed.denied ? (
                  <LockedRow text="限定プロフィールはまだ見られません" />
                ) : (
                  <Text style={styles.none}>まだ書かれていません</Text>
                )}
              </Section>
            ) : null}

            <TierProgress progress={progress} isFriend={isFriend} />

            <Button title="プロフィールを見る" icon="person-outline" onPress={onOpenProfile} />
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
        <Ionicons name="lock-closed" size={11} color={colors.textMuted} />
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
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.md,
  },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  headBody: { flex: 1, gap: 3 },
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
  newPill: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 },
  newText: { fontSize: 9, fontWeight: "900", color: colors.white, letterSpacing: 0.4 },
  metaRow: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap" },
  metaStrong: { fontSize: fontSize.xs, color: colors.primaryDeep, fontWeight: "800", fontVariant: ["tabular-nums"] },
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

  section: { gap: spacing.sm },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 4 },
  sectionTitle: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.3 },
  quote: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    borderTopLeftRadius: radius.sm / 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  quoteText: { fontSize: fontSize.md, color: colors.text, lineHeight: 22, fontWeight: "600" },
  none: { fontSize: fontSize.sm, color: colors.textMuted },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 },
  tag: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  tagText: { fontSize: fontSize.xs + 1, fontWeight: "700", color: colors.primaryDeep },
  closedBox: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md },
  closedText: { fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
  locked: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
  },
  lockIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  lockedText: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "600" },
});
