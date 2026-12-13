import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { interpolate, SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { ProfileDetails, ProfileHero } from "@/src/components/ProfileDetails";
import { StatRow } from "@/src/components/StatCard";
import { FloatingHeader, LargeTitle, useHeaderSpace, useScrollY } from "@/src/components/ui/CollapsingHeader";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { SkeletonCard } from "@/src/components/ui/Skeleton";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useEncounters } from "@/src/hooks/useEncounters";
import { useMyPosts } from "@/src/hooks/useMyPosts";
import { summarizeEncounters } from "@/src/lib/encounter";
import { totalReactions } from "@/src/lib/reactions";
import { formatRelativeTime } from "@/src/lib/time";
import { enterFade, enterPop, enterUp } from "@/src/motion";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

/** スクロールより遅れて流れる、上部の淡いグラデーション */
function HeroWash({ scrollY }: { scrollY: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(scrollY.value, [0, 300], [0, -120], "clamp") }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.wash, style]}>
      <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionDot} />
      <Text style={styles.sectionTitle}>{title}</Text>
      {count ? (
        <Animated.View key={count} entering={enterPop()} style={styles.sectionCount}>
          <Text style={styles.sectionCountText}>{count}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

export default function MyPageScreen() {
  const { uid, profile, blockedUserIds } = useReadySession();
  const { posts, loading } = useMyPosts(uid);
  const { encounters } = useEncounters(uid);
  const router = useRouter();
  const stats = summarizeEncounters(encounters, new Date());
  const { scrollY, onScroll } = useScrollY();
  const headerSpace = useHeaderSpace();
  const tabBarSpace = useTabBarSpace();

  return (
    <View style={styles.screen}>
      <HeroWash scrollY={scrollY} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: headerSpace, paddingBottom: tabBarSpace + spacing.lg }]}
      >
        <LargeTitle title="マイページ" subtitle="あなたのプロフィールと投稿" scrollY={scrollY} />

        <Animated.View entering={enterUp(0)}>
          <ProfileHero iconURL={profile.iconURL} name={profile.displayName} oneMessage={profile.oneMessage}>
            <Button
              title="プロフィールを編集"
              icon="create-outline"
              variant="secondary"
              compact
              onPress={() => router.push("/profile-edit")}
            />
          </ProfileHero>
        </Animated.View>

        <StatRow
          items={[
            { label: "投稿", value: posts.length },
            { label: "すれ違った人数", value: stats.people },
            { label: "すれ違い回数", value: stats.total },
          ]}
        />

        <View style={styles.section}>
          <SectionTitle title="プロフィール" />
          <ProfileDetails
            profile={profile}
            emptyText="自己紹介や趣味を登録すると、すれ違った人に知ってもらえます。"
          />
        </View>

        <View style={styles.section}>
          <SectionTitle title="あなたの投稿" count={loading ? undefined : posts.length} />
          {loading ? (
            <View style={styles.list}>
              {[0, 1].map((i) => (
                <Animated.View key={i} entering={enterFade(i * 70)}>
                  <SkeletonCard style={styles.skeletonCard} />
                </Animated.View>
              ))}
            </View>
          ) : posts.length === 0 ? (
            <Animated.View entering={enterUp(0)} style={styles.emptyCard}>
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.emptyIcon}>
                <Ionicons name="create-outline" size={18} color={colors.white} />
              </LinearGradient>
              <Text style={styles.empty}>まだ投稿はありません。地図の「投稿する」から投稿できます。</Text>
            </Animated.View>
          ) : (
            <View style={styles.list}>
              {posts.map((post, index) => (
                // 外側で順番に出し、内側の PressableScale で押した縮みを付ける
                <Animated.View key={post.id} entering={enterUp(index)}>
                  <PressableScale
                    onPress={() => router.push({ pathname: "/post/[id]", params: { id: post.id } })}
                    scaleTo={0.97}
                    style={styles.postCard}
                    accessibilityRole="button"
                    accessibilityLabel={`投稿: ${post.text}`}
                  >
                    {post.imageURL ? (
                      <Image source={{ uri: post.imageURL }} style={styles.thumb} contentFit="cover" transition={200} />
                    ) : (
                      <LinearGradient
                        colors={gradients.heroWash}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[styles.thumb, styles.thumbEmpty]}
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.primary} />
                      </LinearGradient>
                    )}
                    <View style={styles.postBody}>
                      <Text style={styles.postText} numberOfLines={2}>
                        {post.text}
                      </Text>
                      <View style={styles.postMetaRow}>
                        <Ionicons name="time-outline" size={12} color={colors.textMuted} />
                        <Text style={styles.postMeta}>{formatRelativeTime(post.createdAt)}</Text>
                        <View style={styles.reactionPill}>
                          <Ionicons name="heart" size={11} color={colors.accent} />
                          <Text style={styles.reactionText}>
                            リアクション {totalReactions(post.reactions, blockedUserIds)}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </PressableScale>
                </Animated.View>
              ))}
            </View>
          )}
        </View>
      </Animated.ScrollView>
      <FloatingHeader
        title="マイページ"
        scrollY={scrollY}
        right={
          <HeaderButton icon="settings-outline" accessibilityLabel="設定" onPress={() => router.push("/settings")} />
        }
      />
    </View>
  );
}

const THUMB = 64;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 300 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },

  section: { gap: spacing.md, marginTop: spacing.sm },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.xs },
  sectionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text, letterSpacing: -0.2 },
  sectionCount: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
  },
  sectionCountText: { fontSize: fontSize.xs, fontWeight: "900", color: colors.primary, fontVariant: ["tabular-nums"] },

  list: { gap: spacing.md },
  skeletonCard: { ...elevation.sm },

  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  emptyIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },

  postCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    paddingRight: spacing.sm,
    ...elevation.sm,
  },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  postBody: { flex: 1, gap: spacing.xs + 2 },
  postText: { fontSize: fontSize.md, color: colors.text, fontWeight: "600", lineHeight: 21 },
  postMetaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  postMeta: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  reactionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginLeft: spacing.xs,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  reactionText: { fontSize: fontSize.xs, color: colors.accent, fontWeight: "800" },
});
