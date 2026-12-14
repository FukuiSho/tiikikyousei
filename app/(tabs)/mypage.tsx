import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { interpolate, SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { ProfileDetails, ProfileHero } from "@/src/components/ProfileDetails";
import { EncounterPersonRow } from "@/src/components/social/EncounterPersonRow";
import { FriendsPanel } from "@/src/components/social/FriendsPanel";
import { MemoryCalendar } from "@/src/components/social/MemoryCalendar";
import { MyIdPill, myIdOf, MyQrCode } from "@/src/components/social/MyQrCode";
import { type Segment, SegmentTabs } from "@/src/components/social/SegmentTabs";
import { StatRow } from "@/src/components/StatCard";
import { FloatingHeader, LargeTitle, useHeaderSpace, useScrollY } from "@/src/components/ui/CollapsingHeader";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Sheet } from "@/src/components/ui/Sheet";
import { Skeleton, SkeletonCard } from "@/src/components/ui/Skeleton";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAreaName } from "@/src/hooks/useAreaName";
import { useClosedProfileText } from "@/src/hooks/useClosedProfileText";
import { useEncounters } from "@/src/hooks/useEncounters";
import { useFriendRequests, useFriends } from "@/src/hooks/useFriends";
import { useMyPosts } from "@/src/hooks/useMyPosts";
import { PROFILE_TIER_CLOSED } from "@/src/lib/constants";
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

type TabKey = "profile" | "encounters" | "memories" | "friends";

/** 中身がないときの小さな案内カード */
function EmptyCard({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <Animated.View entering={enterUp(0)} style={styles.emptyCard}>
      <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.emptyIcon}>
        <Ionicons name={icon} size={18} color={colors.white} />
      </LinearGradient>
      <Text style={styles.empty}>{text}</Text>
    </Animated.View>
  );
}

function SkeletonList({ count }: { count: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} entering={enterFade(i * 70)}>
          <SkeletonCard style={styles.skeletonCard} />
        </Animated.View>
      ))}
    </View>
  );
}

/** 限定プロフィール（すれ違いを重ねた人と友達だけが読める）の本文 */
function ClosedProfileCard({ uid, onEdit }: { uid: string; onEdit: () => void }) {
  const { text, loading } = useClosedProfileText(uid);
  return (
    <Animated.View entering={enterUp(0)} style={styles.closedCard}>
      <View style={styles.closedHead}>
        <View style={styles.closedIcon}>
          <Ionicons name="lock-closed" size={13} color={colors.accent} />
        </View>
        <Text style={styles.closedTitle}>{PROFILE_TIER_CLOSED}回以上すれ違った人に公開</Text>
      </View>
      {loading ? (
        <View style={styles.closedSkeleton}>
          <Skeleton width="85%" />
          <Skeleton width="60%" />
        </View>
      ) : text ? (
        <Text style={styles.closedText}>{text}</Text>
      ) : (
        <Text style={styles.closedEmpty}>まだ書いていません。仲良くなった人にだけ伝えたいことを書いてみましょう。</Text>
      )}
      <View style={styles.closedFoot}>
        <Text style={styles.closedNote}>友達にも公開されます</Text>
        <Button title={text ? "編集する" : "書く"} icon="create-outline" variant="secondary" compact onPress={onEdit} />
      </View>
    </Animated.View>
  );
}

export default function MyPageScreen() {
  const { uid, profile, blockedUserIds } = useReadySession();
  const { posts, loading } = useMyPosts(uid);
  const { encounters, loading: encountersLoading } = useEncounters(uid);
  const { friendships, friendIds, loading: friendsLoading } = useFriends(uid);
  const { incoming, outgoing } = useFriendRequests(uid);
  const { location } = useCurrentLocation();
  const areaName = useAreaName(location);
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("profile");
  const [qrOpen, setQrOpen] = useState(false);
  const stats = summarizeEncounters(encounters, new Date());
  const { scrollY, onScroll } = useScrollY();
  const headerSpace = useHeaderSpace();
  const tabBarSpace = useTabBarSpace();

  const visibleEncounters = useMemo(
    () => encounters.filter((e) => !blockedUserIds.has(e.uid)),
    [encounters, blockedUserIds]
  );
  const requestCount = incoming.filter((r) => !blockedUserIds.has(r.from)).length;
  const openProfile = (id: string) => router.push({ pathname: "/user/[id]", params: { id } });
  const editProfile = () => router.push("/profile-edit");
  const addFriend = () => router.push("/friends/add");

  // 地域は現在地の地名。分からなければ出身地
  const region = areaName
    ? { icon: "location" as const, text: areaName }
    : profile.hometown
      ? { icon: "home-outline" as const, text: `出身 ${profile.hometown}` }
      : null;

  const tabs: Segment<TabKey>[] = [
    { key: "profile", label: "プロフィール" },
    { key: "encounters", label: "すれ違った人" },
    { key: "memories", label: "ふるふる記録" },
    { key: "friends", label: "友達", badge: requestCount },
  ];

  return (
    <View style={styles.screen}>
      <HeroWash scrollY={scrollY} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: headerSpace, paddingBottom: tabBarSpace + spacing.lg }]}
      >
        <LargeTitle title="マイページ" subtitle="あなたのプロフィールとつながり" scrollY={scrollY} />

        <Animated.View entering={enterUp(0)}>
          <ProfileHero iconURL={profile.iconURL} name={profile.displayName} oneMessage={profile.oneMessage}>
            {region ? (
              <View style={styles.regionRow}>
                <Ionicons name={region.icon} size={13} color={colors.textMuted} />
                <Text style={styles.regionText} numberOfLines={1}>
                  {region.text}
                </Text>
              </View>
            ) : null}
            <MyIdPill myId={myIdOf(profile)} />
            <View style={styles.heroActions}>
              <Button
                title="マイQRコード"
                icon="qr-code-outline"
                variant="secondary"
                compact
                onPress={() => setQrOpen(true)}
              />
              <Button title="友達を追加する" icon="person-add-outline" compact onPress={addFriend} />
            </View>
          </ProfileHero>
        </Animated.View>

        <StatRow
          items={[
            { label: "投稿", value: posts.length },
            { label: "すれ違った人数", value: stats.people },
            { label: "すれ違い回数", value: stats.total },
          ]}
        />

        <Animated.View entering={enterUp(1)}>
          <PressableScale
            onPress={() => router.push("/demo")}
            haptic="select"
            style={styles.demoCard}
            accessibilityRole="button"
            accessibilityLabel="デモを体験する"
          >
            <LinearGradient colors={gradients.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.demoIcon}>
              <Ionicons name="play" size={18} color={colors.white} />
            </LinearGradient>
            <View style={styles.demoBody}>
              <Text style={styles.demoTitle}>デモを体験する</Text>
              <Text style={styles.demoText} numberOfLines={2}>
                ふるふるの後や、イベント当日のナビと到着予想を試せます
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </PressableScale>
        </Animated.View>

        <SegmentTabs segments={tabs} value={tab} onChange={setTab} />

        <Animated.View key={tab} entering={enterFade()} style={styles.tabBody}>
          {tab === "profile" ? (
            <>
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <SectionTitle title="公開プロフィール" />
                  <Button title="編集" icon="create-outline" variant="ghost" compact onPress={editProfile} />
                </View>
                <ProfileDetails
                  profile={profile}
                  emptyText="自己紹介や趣味を登録すると、すれ違った人に知ってもらえます。"
                />
              </View>

              <View style={styles.section}>
                <SectionTitle title="限定プロフィール" />
                <ClosedProfileCard uid={uid} onEdit={editProfile} />
              </View>

              <View style={styles.section}>
                <SectionTitle title="あなたの投稿" count={loading ? undefined : posts.length} />
                {loading ? (
                  <SkeletonList count={2} />
                ) : posts.length === 0 ? (
                  <EmptyCard icon="create-outline" text="まだ投稿はありません。地図の「投稿する」から投稿できます。" />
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
            </>
          ) : tab === "encounters" ? (
            <View style={styles.section}>
              <SectionTitle title="すれ違った人" count={encountersLoading ? undefined : visibleEncounters.length} />
              {encountersLoading ? (
                <SkeletonList count={3} />
              ) : visibleEncounters.length === 0 ? (
                <EmptyCard
                  icon="footsteps-outline"
                  text="まだ誰ともすれ違っていません。すれ違いをオンにして出かけると、ここに記録されます。"
                />
              ) : (
                <View style={styles.list}>
                  {visibleEncounters.map((encounter, index) => (
                    <EncounterPersonRow
                      key={encounter.uid}
                      encounter={encounter}
                      index={index}
                      isFriend={friendIds.has(encounter.uid)}
                      onPress={() => openProfile(encounter.uid)}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : tab === "memories" ? (
            <View style={styles.section}>
              <SectionTitle title="ふるふる記録" />
              <MemoryCalendar uid={uid} />
            </View>
          ) : (
            <FriendsPanel
              uid={uid}
              friendships={friendships}
              loading={friendsLoading}
              incoming={incoming}
              outgoing={outgoing}
              blockedUserIds={blockedUserIds}
              onOpenProfile={openProfile}
              onAddFriend={addFriend}
            />
          )}
        </Animated.View>
      </Animated.ScrollView>
      <FloatingHeader
        title="マイページ"
        scrollY={scrollY}
        right={
          <HeaderButton icon="settings-outline" accessibilityLabel="設定" onPress={() => router.push("/settings")} />
        }
      />
      <Sheet visible={qrOpen} onClose={() => setQrOpen(false)} title="マイQRコード" maxHeightRatio={0.9}>
        <View style={styles.sheetBody}>
          <MyQrCode profile={profile} />
        </View>
      </Sheet>
    </View>
  );
}

const THUMB = 64;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 300 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },

  regionRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  regionText: { flexShrink: 1, fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "600" },
  heroActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm },
  tabBody: { gap: spacing.lg },
  sheetBody: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  demoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    ...elevation.sm,
  },
  demoIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  demoBody: { flex: 1, gap: 2 },
  demoTitle: { fontSize: fontSize.md, fontWeight: "900", color: colors.text },
  demoText: { fontSize: fontSize.xs, fontWeight: "600", color: colors.textSecondary, lineHeight: 16 },

  closedCard: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.accentSoft,
    ...elevation.sm,
  },
  closedHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  closedIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentSoft,
  },
  closedTitle: { flex: 1, fontSize: fontSize.sm, fontWeight: "800", color: colors.text },
  closedSkeleton: { gap: spacing.sm },
  closedText: { fontSize: fontSize.md, color: colors.text, lineHeight: 22 },
  closedEmpty: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  closedFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  closedNote: { flex: 1, fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },

  section: { gap: spacing.md, marginTop: spacing.sm },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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
