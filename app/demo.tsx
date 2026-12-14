import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/src/components/Button";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { SkeletonCard } from "@/src/components/ui/Skeleton";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { useActiveDemoEvents } from "@/src/hooks/useEventDetail";
import { useClock } from "@/src/hooks/useMapFeeds";
import { DEMO_BOT_COUNT } from "@/src/lib/demoBots";
import { formatClock } from "@/src/lib/eta";
import { eventStatus } from "@/src/lib/eventStatus";
import { distanceMeters, formatDistance } from "@/src/lib/geo";
import type { CommunityEvent } from "@/src/lib/models";
import { enterUp, haptic, layoutSpring } from "@/src/motion";
import { createDemoEvent } from "@/src/services/events";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

/** 体験の入口のカード */
function EntryCard({
  index,
  icon,
  title,
  text,
  children,
}: {
  index: number;
  icon: IconName;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <Animated.View entering={enterUp(index)} style={styles.card}>
      <View style={styles.cardHead}>
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cardIcon}>
          <Ionicons name={icon} size={20} color={colors.white} />
        </LinearGradient>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <Text style={styles.cardText}>{text}</Text>
      {children}
    </Animated.View>
  );
}

/** 開催中のデモイベントの 1 行 */
function DemoEventRow({
  event,
  index,
  uid,
  distance,
  now,
  onPress,
}: {
  event: CommunityEvent;
  index: number;
  uid: string;
  distance: number | null;
  now: Date;
  onPress: () => void;
}) {
  const live = eventStatus(event, now) === "live";
  return (
    <Animated.View entering={enterUp(index)} layout={layoutSpring}>
      <PressableScale
        onPress={onPress}
        haptic="select"
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`${event.title}、主催 ${event.organizerName}`}
      >
        <View style={[styles.rowIcon, live && styles.rowIconLive]}>
          <Ionicons name="flag" size={18} color={live ? colors.white : colors.primaryDeep} />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {event.organizerId === uid ? "あなたが作ったデモ" : `${event.organizerName}さんのデモ`}
          </Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {[
              live ? "開催中" : "まもなく",
              distance !== null ? `ここから${formatDistance(distance)}` : null,
              `${formatClock(event.endAt)}まで`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </PressableScale>
    </Animated.View>
  );
}

/** デモの入口: ふるふる後の体験、デモイベントを作る、開催中のデモイベントに参加する */
export default function DemoScreen() {
  const { uid, profile } = useReadySession();
  const { status, location, requestPermission } = useCurrentLocation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { busy, run } = useAsyncAction();
  const { events, loaded, error } = useActiveDemoEvents();
  const now = useClock(30_000);

  const openEvent = (id: string) => router.push({ pathname: "/event/[id]", params: { id } });

  const createDemo = async () => {
    if (!location) return;
    let id: string | null = null;
    const ok = await run(async () => {
      id = await createDemoEvent(uid, profile.displayName, location);
    }, "デモイベントを作れませんでした");
    if (ok && id) {
      haptic.success();
      openEvent(id);
    }
  };

  const locationOff = status === "denied" || status === "unavailable";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
    >
      <Animated.View entering={enterUp(0)} style={styles.intro}>
        <Text style={styles.introTitle}>アプリの「その後」をデモで体験</Text>
        <Text style={styles.introText}>
          相手やイベントがなくても、ふるふるの後やイベント当日の様子を試せます。
        </Text>
      </Animated.View>

      <EntryCard
        index={1}
        icon="phone-portrait-outline"
        title="ふるふる後を体験"
        text="近くの人とふるふるでつながった後の流れを、デモの相手と体験します。"
      >
        <Button title="ふるふる後を体験" icon="sparkles" onPress={() => router.push("/furufuru?demo=1")} />
      </EntryCard>

      <EntryCard
        index={2}
        icon="navigate"
        title="イベント当日を体験"
        text={`現在地から400〜700m離れた場所を集合場所にしたデモイベントを作ります。デモ参加者${DEMO_BOT_COUNT}人が目的地へ向かう様子、みんなの到着予想、あなたのナビを体験できます。`}
      >
        {locationOff ? (
          <>
            <View style={styles.notice}>
              <Ionicons name="location-outline" size={18} color={colors.accent} />
              <Text style={styles.noticeText}>
                デモイベントは現在地の近くに作るため、位置情報の許可が必要です。
              </Text>
            </View>
            <Button title="位置情報を許可する" icon="location" variant="secondary" onPress={requestPermission} />
          </>
        ) : (
          <Button
            title={busy ? "経路を準備しています…" : location ? "デモイベントを作る" : "現在地を取得しています…"}
            icon="add-circle"
            onPress={createDemo}
            loading={busy}
            disabled={!location}
          />
        )}
      </EntryCard>

      <Animated.View entering={enterUp(3)} style={styles.listSection}>
        <View style={styles.listHead}>
          <Text style={styles.sectionTitle}>開催中のデモイベント</Text>
          {loaded && events.length > 0 ? <Text style={styles.count}>{events.length}件</Text> : null}
        </View>
        <View style={styles.hint}>
          <Ionicons name="people-outline" size={16} color={colors.primaryDeep} />
          <Text style={styles.hintText}>
            ほかの人もこの一覧から参加できます。開いて「応募する！」を押すと、みんなの現在地とナビが表示されます。
          </Text>
        </View>
        {!loaded ? (
          <View style={styles.list}>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : error ? (
          <Text style={styles.muted}>読み込めませんでした。通信状況を確認してください。</Text>
        ) : events.length === 0 ? (
          <Text style={styles.muted}>いま開催中のデモイベントはありません。上の「デモイベントを作る」から始めましょう。</Text>
        ) : (
          <View style={styles.list}>
            {events.map((event, index) => (
              <DemoEventRow
                key={event.id}
                event={event}
                index={index}
                uid={uid}
                distance={location ? distanceMeters(location, event) : null}
                now={now}
                onPress={() => openEvent(event.id)}
              />
            ))}
          </View>
        )}
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  intro: { gap: spacing.xs },
  introTitle: { fontSize: fontSize.xl, fontWeight: "900", color: colors.text },
  introText: { fontSize: fontSize.sm + 1, color: colors.textSecondary, lineHeight: 21 },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    ...elevation.sm,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  cardIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  cardTitle: { flex: 1, fontSize: fontSize.lg, fontWeight: "900", color: colors.text },
  cardText: { fontSize: fontSize.sm + 1, color: colors.textSecondary, lineHeight: 21 },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
  },
  noticeText: { flex: 1, fontSize: fontSize.sm, fontWeight: "700", color: colors.text, lineHeight: 19 },
  listSection: { gap: spacing.md },
  listHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text },
  count: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary },
  hint: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  hintText: { flex: 1, fontSize: fontSize.sm, fontWeight: "700", color: colors.primaryDeep, lineHeight: 19 },
  list: { gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowIconLive: { backgroundColor: colors.accent },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  rowMeta: { fontSize: fontSize.xs, fontWeight: "700", color: colors.textSecondary },
  muted: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
});
