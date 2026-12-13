import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import React, { useEffect, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { EncounterPersonRow } from "@/src/components/social/EncounterPersonRow";
import { EncounterRoom, ROOM_CAPACITY } from "@/src/components/social/EncounterRoom";
import { EncounterWelcomeCard } from "@/src/components/social/EncounterWelcomeCard";
import { StatRow } from "@/src/components/StatCard";
import { FloatingHeader, LargeTitle, useHeaderSpace, useScrollY } from "@/src/components/ui/CollapsingHeader";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Skeleton, SkeletonCard } from "@/src/components/ui/Skeleton";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useEncounters } from "@/src/hooks/useEncounters";
import { useEncounterWelcome } from "@/src/hooks/useEncounterWelcome";
import { useFriends } from "@/src/hooks/useFriends";
import { summarizeEncounters } from "@/src/lib/encounter";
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

/** すれ違いがオフのときの案内。アイコンの周りに波紋が広がる */
function EncounterOffNotice({ onPress }: { onPress: () => void }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);

  const ripple = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.5, 0]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.9]) }],
  }));

  return (
    <Animated.View entering={enterDown()}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.97}
        style={styles.notice}
        accessibilityRole="button"
        accessibilityLabel="すれ違い機能はオフです。設定を開く"
      >
        <View style={styles.noticeIconArea}>
          {!reduceMotion && <Animated.View style={[styles.noticeRipple, ripple]} />}
          <LinearGradient colors={gradients.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.noticeIcon}>
            <Ionicons name="pause" size={20} color={colors.white} />
          </LinearGradient>
        </View>
        <View style={styles.noticeBody}>
          <Text style={styles.noticeTitle}>すれ違い機能はオフです</Text>
          <Text style={styles.noticeText}>オンにすると記録が始まります。</Text>
        </View>
        <View style={styles.noticeAction}>
          <Text style={styles.noticeActionText}>設定を開く</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.accent} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** 読み込み中の形 */
function LoadingList() {
  return (
    <View style={styles.skeletons}>
      {[0, 1, 2, 3].map((i) => (
        <Animated.View key={i} entering={enterFade(i * 70)}>
          <SkeletonCard style={styles.skeletonCard} />
        </Animated.View>
      ))}
    </View>
  );
}

const Separator = () => <View style={styles.separator} />;

export default function EncountersScreen() {
  const { uid, settings, blockedUserIds } = useReadySession();
  const { encounters, loading, error } = useEncounters(uid);
  const { friendIds } = useFriends(uid);
  const router = useRouter();
  const isFocused = useIsFocused();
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
  const stats = summarizeEncounters(visible, new Date());
  const openProfile = (id: string) => router.push({ pathname: "/user/[id]", params: { id } });

  const roomEmpty = settings.encounterEnabled
    ? {
        icon: "footsteps-outline" as const,
        title: "まだ誰も来ていません",
        message:
          "アプリを開いたまま出かけると、近く（約30m以内）にいた人がこの部屋に遊びに来ます。記録はあなただけが見られます。",
      }
    : {
        icon: "pause-circle-outline" as const,
        title: "すれ違いはオフです",
        message: "オンにすると、すれ違った人がこの部屋に遊びに来ます。",
      };

  const roomArea =
    loading || !ready ? (
      <View style={styles.roomSkeleton} />
    ) : welcome && !entered ? (
      <EncounterWelcomeCard welcome={welcome} onEnter={enter} />
    ) : (
      <Animated.View entering={enterFade()} exiting={exitFade} style={styles.roomSection}>
        <View style={styles.roomHeading}>
          {visible.length > 0 ? (
            <Text style={styles.roomTitle}>
              これまでに <Text style={styles.roomCount}>{visible.length}</Text> 人とすれ違いました
            </Text>
          ) : (
            <Text style={styles.roomTitle}>あなたの部屋</Text>
          )}
          <Text style={styles.roomNote}>
            {visible.length > ROOM_CAPACITY
              ? `最近の${ROOM_CAPACITY}人が遊びに来ています。押すとプロフィールが見られます`
              : visible.length > 0
                ? "訪問者を押すと、プロフィールが見られます"
                : "すれ違った人がここに遊びに来ます"}
          </Text>
        </View>
        <EncounterRoom
          visitors={visitors}
          friendIds={friendIds}
          newUids={newUids}
          active={isFocused}
          empty={roomEmpty}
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
            {!settings.encounterEnabled && <EncounterOffNotice onPress={() => router.push("/settings")} />}
            {error && (
              <Animated.View entering={enterDown()} style={styles.error}>
                <Ionicons name="cloud-offline-outline" size={18} color={colors.danger} />
                <Text style={styles.errorText}>記録を読み込めませんでした。通信状況を確認してください。</Text>
              </Animated.View>
            )}
            {roomArea}
            {loading ? (
              <View style={styles.statSkeletons}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={styles.statSkeleton}>
                    <Skeleton height={84} radius={radius.xl} />
                  </View>
                ))}
              </View>
            ) : (
              <StatRow
                items={[
                  { label: "今日すれ違った人", value: stats.today },
                  { label: "すれ違った人数", value: stats.people },
                  { label: "合計回数", value: stats.total },
                ]}
              />
            )}
            {!loading && visible.length > 0 && (
              <Animated.View entering={enterFade(120)} style={styles.sectionRow}>
                <View style={styles.sectionDot} />
                <Text style={styles.sectionTitle}>最近すれ違った人</Text>
              </Animated.View>
            )}
          </View>
        }
        // 誰もいないときの案内は部屋の中に出す
        ListEmptyComponent={loading ? <LoadingList /> : undefined}
        renderItem={({ item, index }) => (
          <EncounterPersonRow
            encounter={item}
            index={index}
            isFriend={friendIds.has(item.uid)}
            onPress={() => openProfile(item.uid)}
          />
        )}
        ItemSeparatorComponent={Separator}
      />
      <FloatingHeader title="ホーム" scrollY={scrollY} />
    </View>
  );
}

const NOTICE_ICON = 40;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 300 },
  content: { paddingHorizontal: spacing.lg },
  header: { gap: spacing.md, marginBottom: spacing.md },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.accentSoft,
    ...elevation.sm,
  },
  noticeIconArea: { width: NOTICE_ICON, height: NOTICE_ICON, alignItems: "center", justifyContent: "center" },
  noticeRipple: {
    position: "absolute",
    width: NOTICE_ICON,
    height: NOTICE_ICON,
    borderRadius: NOTICE_ICON / 2,
    backgroundColor: colors.accent,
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

  statSkeletons: { flexDirection: "row", gap: spacing.sm },
  statSkeleton: { flex: 1 },

  sectionRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  sectionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.3 },

  roomSection: { gap: spacing.md },
  roomHeading: { gap: 2, paddingHorizontal: spacing.xs },
  roomTitle: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
  roomCount: { fontSize: fontSize.xxl, fontWeight: "900", color: colors.primary, fontVariant: ["tabular-nums"] },
  roomNote: { fontSize: fontSize.xs + 1, color: colors.textMuted, fontWeight: "600" },
  roomSkeleton: { width: "100%", aspectRatio: 1, borderRadius: radius.xxl, backgroundColor: colors.skeleton },

  skeletons: { gap: spacing.md },
  skeletonCard: { ...elevation.sm },
  separator: { height: spacing.md },
});
