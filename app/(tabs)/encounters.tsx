import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { interpolate, SharedValue, useAnimatedStyle } from "react-native-reanimated";

import { dayPeriod, summarizeToday } from "@/src/components/home/homeLogic";
import { HomeSummary } from "@/src/components/home/HomeSummary";
import { RoomSkeleton, RowSkeletons, SummarySkeleton } from "@/src/components/home/HomeSkeleton";
import { useNow } from "@/src/components/home/useNow";
import { EncounterPersonRow } from "@/src/components/social/EncounterPersonRow";
import { EncounterRoom, ROOM_CAPACITY } from "@/src/components/social/EncounterRoom";
import { EncounterWelcomeCard } from "@/src/components/social/EncounterWelcomeCard";
import { FloatingHeader, LargeTitle, useHeaderSpace, useScrollY } from "@/src/components/ui/CollapsingHeader";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useEncounters } from "@/src/hooks/useEncounters";
import { useEncounterWelcome } from "@/src/hooks/useEncounterWelcome";
import { useFriends } from "@/src/hooks/useFriends";
import { enterDown, enterFade, exitFade, layoutSpring } from "@/src/motion";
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

/** すれ違いがオフのときの案内（記録が残っている人向け。誰もいないときは部屋の中で案内する） */
function EncounterOffNotice({ onPress }: { onPress: () => void }) {
  return (
    <Animated.View entering={enterDown()}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.97}
        style={styles.notice}
        accessibilityRole="button"
        accessibilityLabel="すれ違い機能はオフです。設定を開く"
      >
        <LinearGradient colors={gradients.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.noticeIcon}>
          <Ionicons name="pause" size={18} color={colors.white} />
        </LinearGradient>
        <View style={styles.noticeBody}>
          <Text style={styles.noticeTitle}>すれ違い機能はオフです</Text>
          <Text style={styles.noticeText}>オンにすると、新しい訪問者がまた来るようになります。</Text>
        </View>
        <View style={styles.noticeAction}>
          <Text style={styles.noticeActionText}>設定</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.accent} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const Separator = () => <View style={styles.separator} />;

export default function EncountersScreen() {
  const { uid, profile, settings, blockedUserIds } = useReadySession();
  const { encounters, loading, error } = useEncounters(uid);
  const { friendIds } = useFriends(uid);
  const router = useRouter();
  const isFocused = useIsFocused();
  const now = useNow();
  const { scrollY, onScroll } = useScrollY();
  const headerSpace = useHeaderSpace();
  const tabBarSpace = useTabBarSpace();

  const visible = useMemo(
    () => encounters.filter((e) => !blockedUserIds.has(e.uid)),
    [encounters, blockedUserIds]
  );
  const visitors = useMemo(() => visible.slice(0, ROOM_CAPACITY), [visible]);
  const { welcome, entered, ready, enter } = useEncounterWelcome(uid, visible, loading);
  const newUids = useMemo(() => new Set(welcome?.uids ?? []), [welcome]);
  const summary = summarizeToday(visible, now, newUids);
  const openProfile = (id: string) => router.push({ pathname: "/user/[id]", params: { id } });

  const roomEmpty = settings.encounterEnabled
    ? {
        icon: "footsteps-outline" as const,
        title: "まだ誰も来ていません",
        message: "アプリを開いたまま出かけると、近く（約30m以内）ですれ違った人が遊びに来ます。まずは近くの人とふるふるしてみましょう。",
        actionTitle: "ふるふるで友達を作る",
        actionIcon: "phone-portrait-outline" as const,
        onAction: () => router.push("/furufuru"),
      }
    : {
        icon: "pause-circle-outline" as const,
        title: "すれ違いはオフです",
        message: "オンにすると、すれ違った人がこの部屋に遊びに来ます。記録はあなただけが見られます。",
        actionTitle: "設定でオンにする",
        actionIcon: "settings-outline" as const,
        onAction: () => router.push("/settings"),
      };

  const roomArea =
    loading || !ready ? (
      <RoomSkeleton />
    ) : welcome && !entered ? (
      <EncounterWelcomeCard welcome={welcome} onEnter={enter} />
    ) : (
      <Animated.View entering={enterFade()} exiting={exitFade} style={styles.roomSection}>
        <View style={styles.roomHeading}>
          <View style={styles.roomTitleRow}>
            <Text style={styles.roomTitle} accessibilityRole="header">
              あなたの部屋
            </Text>
            {visitors.length > 0 ? (
              <View style={styles.roomPill}>
                <View style={styles.roomPillDot} />
                <Text style={styles.roomPillText}>{visitors.length}人が来ています</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.roomNote}>
            {visible.length > ROOM_CAPACITY
              ? `最近すれ違った${ROOM_CAPACITY}人が遊びに来ています。押すと、ひとことが見られます`
              : visible.length > 0
                ? "訪問者を押すと、ひとことやプロフィールが見られます"
                : "すれ違った人が、アバターになってここに遊びに来ます"}
          </Text>
        </View>
        <EncounterRoom
          visitors={visitors}
          friendIds={friendIds}
          newUids={newUids}
          active={isFocused}
          empty={roomEmpty}
          now={now}
          onOpenProfile={openProfile}
        />
      </Animated.View>
    );

  return (
    <View style={styles.screen}>
      <HeroWash scrollY={scrollY} />
      <Animated.FlatList
        data={loading ? [] : visible}
        keyExtractor={(item) => item.uid}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        itemLayoutAnimation={layoutSpring}
        contentContainerStyle={[styles.content, { paddingTop: headerSpace, paddingBottom: tabBarSpace + spacing.lg }]}
        ListHeaderComponent={
          <View style={styles.header}>
            <LargeTitle title="ホーム" subtitle="すれ違った人があなたの部屋に遊びに来ます" scrollY={scrollY} />
            {loading ? (
              <SummarySkeleton />
            ) : (
              <HomeSummary name={profile.displayName} period={dayPeriod(now.getHours())} summary={summary} />
            )}
            {!settings.encounterEnabled && visible.length > 0 && (
              <EncounterOffNotice onPress={() => router.push("/settings")} />
            )}
            {error && (
              <Animated.View entering={enterDown()} style={styles.error}>
                <Ionicons name="cloud-offline-outline" size={18} color={colors.danger} />
                <Text style={styles.errorText}>記録を読み込めませんでした。通信状況を確認してください。</Text>
              </Animated.View>
            )}
            {roomArea}
            {!loading && visible.length > 0 && (
              <Animated.View entering={enterFade(120)} style={styles.sectionRow}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  最近すれ違った人
                </Text>
                <Text style={styles.sectionCount}>{visible.length}人</Text>
              </Animated.View>
            )}
          </View>
        }
        // 誰もいないときの案内は部屋の中に出す
        ListEmptyComponent={loading ? <RowSkeletons /> : undefined}
        renderItem={({ item, index }) => (
          <EncounterPersonRow
            encounter={item}
            index={index}
            isFriend={friendIds.has(item.uid)}
            isNew={newUids.has(item.uid)}
            onPress={() => openProfile(item.uid)}
          />
        )}
        ItemSeparatorComponent={Separator}
      />
      <FloatingHeader title="ホーム" scrollY={scrollY} />
    </View>
  );
}

const NOTICE_ICON = 36;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 300 },
  content: { paddingHorizontal: spacing.lg },
  header: { gap: spacing.lg, marginBottom: spacing.md },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.accentSoft,
    ...elevation.sm,
  },
  noticeIcon: {
    width: NOTICE_ICON,
    height: NOTICE_ICON,
    borderRadius: NOTICE_ICON / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  noticeBody: { flex: 1, gap: 2 },
  noticeTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  noticeText: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 18 },
  noticeAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  noticeActionText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.accent },

  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: fontSize.sm, fontWeight: "600", lineHeight: 19 },

  roomSection: { gap: spacing.md },
  roomHeading: { gap: spacing.xs, paddingHorizontal: spacing.xs },
  roomTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  roomTitle: { fontSize: fontSize.xl, fontWeight: "800", color: colors.text, letterSpacing: -0.2 },
  roomPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  roomPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  roomPillText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.primaryDeep, fontVariant: ["tabular-nums"] },
  roomNote: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },

  sectionRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
  sectionCount: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textMuted, fontVariant: ["tabular-nums"] },

  separator: { height: spacing.md },
});
