import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import MapView from "react-native-maps";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { confirm } from "@/src/components/actionSheet";
import { EventPin, LabeledPin } from "@/src/components/map/MapPins";
import { MAP_STYLE, regionAround } from "@/src/components/map/mapStyle";
import { TagList } from "@/src/components/map/TagList";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { useEventDetail, useLiveLocations, useShareLiveLocation } from "@/src/hooks/useEventDetail";
import { useClock } from "@/src/hooks/useMapFeeds";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import { LIVE_LOCATION_INTERVAL_MS } from "@/src/lib/constants";
import { describeEventTiming, eventStatus, formatEventSchedule } from "@/src/lib/eventStatus";
import { distanceMeters, formatDistance } from "@/src/lib/geo";
import { formatRelativeTime } from "@/src/lib/time";
import { clearLiveLocation, deleteEvent, joinEvent, leaveEvent } from "@/src/services/events";
import { enterDown, enterFade, enterUp, haptic } from "@/src/motion";
import { colors, fontSize, gradients, radius, spacing } from "@/src/theme";

/** ルールと同じく、開始 30 分前から位置を共有できる（集合の様子を主催者が見られるように） */
const SHARE_BEFORE_START_MS = 30 * 60 * 1000;

export default function EventDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const eventId = typeof params.id === "string" ? params.id : "";
  const { uid, profile } = useReadySession();
  const { location } = useCurrentLocation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useClock(15_000);
  const { event, participants, error } = useEventDetail(eventId);
  const organizer = useUserProfile(event?.organizerId);
  const { busy, run } = useAsyncAction();
  const [sharing, setSharing] = useState(true);
  const [mapTouching, setMapTouching] = useState(false);

  const status = event ? eventStatus(event, now) : null;
  const isOrganizer = !!event && event.organizerId === uid;
  const isParticipant = participants.some((p) => p.uid === uid);
  const sharingWindow =
    !!event &&
    now.getTime() >= event.startAt.getTime() - SHARE_BEFORE_START_MS &&
    now.getTime() <= event.endAt.getTime();
  const shareActive = sharingWindow && isParticipant && !isOrganizer && sharing;

  useShareLiveLocation(eventId, uid, location, shareActive);
  const lives = useLiveLocations(eventId, sharingWindow && isOrganizer);

  const names = useMemo(() => new Map(participants.map((p) => [p.uid, p.name])), [participants]);
  const liveRows = useMemo(
    () =>
      lives
        .filter((l) => l.uid !== uid)
        .map((l) => ({
          ...l,
          name: names.get(l.uid) ?? "参加者",
          meters: location ? distanceMeters(location, l) : null,
        }))
        .sort((a, b) => (a.meters ?? Infinity) - (b.meters ?? Infinity)),
    [lives, names, location, uid]
  );

  if (event === undefined) {
    return (
      <View style={[styles.flex, styles.content]} accessible accessibilityLabel="読み込み中">
        <Skeleton width="70%" height={26} />
        <Skeleton width="45%" height={16} />
        <Skeleton height={180} radius={radius.xl} />
        <Skeleton width="90%" height={14} />
        <Skeleton width="80%" height={14} />
      </View>
    );
  }
  if (event === null) {
    return (
      <View style={[styles.flex, styles.centered]}>
        <EmptyState
          icon="calendar-clear-outline"
          title={error ? "イベントを読み込めませんでした" : "イベントが見つかりません"}
          message={error ? "通信状況を確認して、もう一度お試しください。" : "取りやめられたか、終了して削除された可能性があります。"}
          actionTitle="戻る"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const live = status === "live";
  const ended = status === "ended";
  const count = participants.length;
  const remaining = Math.max(0, event.minPeople - count);
  const progress = Math.min(1, count / Math.max(1, event.minPeople));
  const showLiveMap = isOrganizer && sharingWindow;

  const join = async () => {
    const ok = await run(() => joinEvent(event.id, uid, profile.displayName), "応募できませんでした");
    if (ok) haptic.success();
  };

  const leave = async () => {
    if (!(await confirm("応募を取り消しますか？", "あとからもう一度応募することもできます。", "取り消す"))) return;
    await run(() => leaveEvent(event.id, uid), "応募を取り消せませんでした");
  };

  const cancelEvent = async () => {
    if (!(await confirm("イベントを取りやめますか？", "参加者の応募も消えます。元に戻せません。", "取りやめる"))) return;
    const ok = await run(() => deleteEvent(event.id), "イベントを取りやめられませんでした");
    if (ok) {
      haptic.success();
      router.back();
    }
  };

  const toggleSharing = (on: boolean) => {
    haptic.select();
    setSharing(on);
    if (!on) clearLiveLocation(event.id, uid);
  };

  const openUser = (id: string) => router.push({ pathname: "/user/[id]", params: { id } });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ title: live ? "開催中のイベント" : "イベント" }} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        scrollEnabled={!mapTouching}
      >
        {live ? (
          <Animated.View entering={enterFade()}>
            <LinearGradient colors={gradients.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.liveBand}>
              <Text style={styles.liveBandText} accessibilityRole="header">
                開催中！！！
              </Text>
              <Text style={styles.liveBandSub}>{formatEventSchedule(event.startAt, event.endAt)}</Text>
            </LinearGradient>
          </Animated.View>
        ) : sharingWindow ? (
          <Animated.View entering={enterFade()} style={styles.soonBand}>
            <Ionicons name="alarm-outline" size={18} color={colors.primaryDeep} />
            <Text style={styles.soonText}>まもなく開始（{describeEventTiming(event, now)}）</Text>
          </Animated.View>
        ) : null}

        <Animated.View entering={enterUp(0)} style={styles.titleBlock}>
          {event.aiSuggested && (
            <View style={styles.aiBadge}>
              <Ionicons name="sparkles" size={12} color={colors.primaryDeep} />
              <Text style={styles.aiBadgeText}>AI の提案から企画</Text>
            </View>
          )}
          <Text style={styles.title}>{event.title}</Text>
        </Animated.View>

        <Animated.View entering={enterUp(1)} style={styles.card}>
          <InfoRow icon="calendar" label="日程">
            <Text style={styles.infoValue}>{formatEventSchedule(event.startAt, event.endAt)}</Text>
            <View style={[styles.timing, live && styles.timingLive, ended && styles.timingEnded]}>
              <Text style={[styles.timingText, live && styles.timingTextLive]}>{describeEventTiming(event, now)}</Text>
            </View>
          </InfoRow>
          <InfoRow icon="location" label="場所">
            <Text style={styles.infoValue}>{event.placeName}</Text>
          </InfoRow>
          <View
            style={[styles.mapBox, showLiveMap && styles.mapBoxLarge]}
            onTouchStart={showLiveMap ? () => setMapTouching(true) : undefined}
            onTouchEnd={showLiveMap ? () => setMapTouching(false) : undefined}
            onTouchCancel={showLiveMap ? () => setMapTouching(false) : undefined}
          >
            <MapView
              style={StyleSheet.absoluteFill}
              initialRegion={regionAround(event, showLiveMap ? 0.012 : 0.006)}
              customMapStyle={MAP_STYLE}
              showsUserLocation={showLiveMap}
              showsMyLocationButton={false}
              showsCompass={false}
              toolbarEnabled={false}
              pitchEnabled={false}
              rotateEnabled={false}
              scrollEnabled={showLiveMap}
              zoomEnabled={showLiveMap}
              showsPointsOfInterests={false}
            >
              <EventPin coordinate={event} title={event.placeName || event.title} live={live} />
              {showLiveMap &&
                liveRows.map((l) => (
                  <LabeledPin
                    key={l.uid}
                    coordinate={l}
                    label={l.meters !== null ? `${l.name} · ${formatDistance(l.meters)}` : l.name}
                    color={colors.primary}
                  />
                ))}
            </MapView>
          </View>
          <PressableScale
            onPress={() => openUser(event.organizerId)}
            haptic="select"
            style={styles.organizer}
            accessibilityRole="button"
            accessibilityLabel={`主催者 ${event.organizerName} のプロフィール`}
          >
            <Avatar uri={organizer?.iconURL} name={event.organizerName} size={40} ring />
            <View style={styles.flex}>
              <Text style={styles.small}>主催</Text>
              <Text style={styles.organizerName} numberOfLines={1}>
                {event.organizerName}
                {isOrganizer ? "（あなた）" : ""}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </PressableScale>
        </Animated.View>

        {/* 開催中: 参加者は主催者への位置共有を切り替える */}
        {sharingWindow && isParticipant && !isOrganizer && (
          <Animated.View entering={enterDown()} style={[styles.card, styles.shareCard]}>
            <View style={styles.shareHead}>
              <Ionicons name="navigate-circle" size={22} color={colors.accent} />
              <Text style={styles.shareTitle}>開催中は主催者にだけ現在地が共有されます</Text>
            </View>
            <View style={styles.shareRow}>
              <View style={styles.flex}>
                <Text style={styles.shareLabel}>現在地を主催者に共有</Text>
                <Text style={styles.small}>
                  {!sharing
                    ? "共有していません"
                    : location
                      ? `共有中（${Math.round(LIVE_LOCATION_INTERVAL_MS / 1000)}秒ごと・この画面を開いている間）`
                      : "現在地を取得しています…"}
                </Text>
              </View>
              <Switch
                value={sharing}
                onValueChange={toggleSharing}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.white}
                accessibilityLabel="現在地を主催者に共有"
              />
            </View>
          </Animated.View>
        )}

        {/* 開催中: 主催者は参加者の位置と距離を見る */}
        {showLiveMap && (
          <Animated.View entering={enterDown()} style={styles.card}>
            <Text style={styles.sectionTitle}>参加者の現在地</Text>
            {participants.filter((p) => p.uid !== uid).length === 0 ? (
              <Text style={styles.muted}>まだ参加者がいません</Text>
            ) : (
              participants
                .filter((p) => p.uid !== uid)
                .map((p) => {
                  const row = liveRows.find((l) => l.uid === p.uid);
                  return (
                    <View key={p.uid} style={styles.liveRow}>
                      <Avatar uri={null} name={p.name} size={32} />
                      <Text style={[styles.flex, styles.personName]} numberOfLines={1}>
                        {p.name}
                      </Text>
                      {row ? (
                        <View style={styles.liveMeta}>
                          <Text style={styles.distance}>{row.meters !== null ? formatDistance(row.meters) : "—"}</Text>
                          <Text style={styles.small}>{formatRelativeTime(row.updatedAt, now)}</Text>
                        </View>
                      ) : (
                        <Text style={styles.muted}>共有されていません</Text>
                      )}
                    </View>
                  );
                })
            )}
          </Animated.View>
        )}

        {event.description ? (
          <Animated.View entering={enterUp(2)} style={styles.card}>
            <Text style={styles.sectionTitle}>説明</Text>
            <Text style={styles.description}>{event.description}</Text>
          </Animated.View>
        ) : null}

        {event.tags.length > 0 && (
          <Animated.View entering={enterUp(3)}>
            <TagList tags={event.tags} />
          </Animated.View>
        )}

        <Animated.View entering={enterUp(4)} style={styles.card}>
          <View style={styles.progressHead}>
            <Text style={styles.sectionTitle}>参加者</Text>
            <Text style={styles.progressCount}>
              {count}
              <Text style={styles.small}> / 最低 {event.minPeople}人</Text>
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }, remaining === 0 && styles.progressDone]} />
          </View>
          <Text style={[styles.progressText, remaining === 0 && styles.progressTextDone]}>
            {remaining === 0 ? "最低人数に達しました！" : `あと${remaining}人で最低人数です`}
          </Text>
          <View style={styles.people}>
            {participants.map((p) => (
              <PressableScale
                key={p.uid}
                onPress={() => openUser(p.uid)}
                haptic="select"
                style={styles.person}
                accessibilityRole="button"
                accessibilityLabel={`${p.name} のプロフィール`}
              >
                <Avatar uri={null} name={p.name} size={36} />
                <Text style={[styles.flex, styles.personName]} numberOfLines={1}>
                  {p.name}
                </Text>
                {p.uid === event.organizerId ? (
                  <Text style={styles.roleTag}>主催</Text>
                ) : p.uid === uid ? (
                  <Text style={styles.roleTag}>あなた</Text>
                ) : null}
              </PressableScale>
            ))}
          </View>
        </Animated.View>

        {!ended && (
          <Animated.View entering={enterUp(5)}>
            {isOrganizer ? (
              <Button title="イベントを取りやめる" icon="close-circle" variant="danger" onPress={cancelEvent} loading={busy} />
            ) : isParticipant ? (
              <Button title="応募を取り消す" icon="exit-outline" variant="secondary" onPress={leave} loading={busy} />
            ) : (
              <Button title="応募する！" icon="hand-right" onPress={join} loading={busy} />
            )}
          </Animated.View>
        )}
        {ended && <Text style={[styles.muted, styles.endedText]}>このイベントは終了しました</Text>}
      </ScrollView>
    </View>
  );
}

function InfoRow({ icon, label, children }: { icon: keyof typeof Ionicons.glyphMap; label: string; children: React.ReactNode }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={15} color={colors.primaryDeep} />
      </View>
      <Text style={styles.infoLabel}>{label}</Text>
      <View style={styles.infoBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { justifyContent: "center", backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, backgroundColor: colors.background },
  liveBand: {
    borderRadius: radius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    gap: spacing.xs,
  },
  liveBandText: { fontSize: fontSize.display, fontWeight: "900", color: colors.white, letterSpacing: 2 },
  liveBandSub: { fontSize: fontSize.sm, fontWeight: "700", color: colors.white },
  soonBand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  soonText: { fontSize: fontSize.md, fontWeight: "800", color: colors.primaryDeep },
  titleBlock: { gap: spacing.sm },
  aiBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  aiBadgeText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.primaryDeep },
  title: { fontSize: fontSize.xxl, fontWeight: "900", color: colors.text, letterSpacing: 0.2 },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  infoIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  infoLabel: { width: 40, paddingTop: 5, fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  infoBody: { flex: 1, gap: spacing.xs, paddingTop: 4 },
  infoValue: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  timing: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    height: 22,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  timingLive: { backgroundColor: colors.accent },
  timingEnded: { backgroundColor: colors.border },
  timingText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textSecondary },
  timingTextLive: { color: colors.white },
  mapBox: { height: 170, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surfaceMuted },
  mapBoxLarge: { height: 280 },
  organizer: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  organizerName: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  small: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "600" },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  shareCard: { borderColor: colors.accent, borderWidth: 1.5, backgroundColor: colors.accentSoft },
  shareHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  shareTitle: { flex: 1, fontSize: fontSize.md, fontWeight: "800", color: colors.text, lineHeight: 21 },
  shareRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  shareLabel: { fontSize: fontSize.sm + 1, fontWeight: "800", color: colors.text },
  sectionTitle: { fontSize: fontSize.md, fontWeight: "900", color: colors.text },
  description: { fontSize: fontSize.md, color: colors.text, lineHeight: 23 },
  liveRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  liveMeta: { alignItems: "flex-end" },
  distance: { fontSize: fontSize.md, fontWeight: "900", color: colors.primaryDeep, fontVariant: ["tabular-nums"] },
  progressHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  progressCount: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text, fontVariant: ["tabular-nums"] },
  progressTrack: { height: 10, borderRadius: 5, backgroundColor: colors.surfaceMuted, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 5, backgroundColor: colors.sky },
  progressDone: { backgroundColor: colors.primary },
  progressText: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  progressTextDone: { color: colors.primaryDeep },
  people: { gap: spacing.sm },
  person: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  personName: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  roleTag: {
    fontSize: fontSize.xs,
    fontWeight: "800",
    color: colors.primaryDeep,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  endedText: { textAlign: "center" },
});
