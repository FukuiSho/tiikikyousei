import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import MapView, { Circle, Region } from "react-native-maps";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { estimatePostMarkerSize, PostMarker } from "@/src/components/PostMarker";
import { EventSuggestionSheet } from "@/src/components/map/EventSuggestionSheet";
import { ALL_LAYERS_ON, LayerChips, LayerVisibility, MapLayer } from "@/src/components/map/LayerChips";
import { EventPin, FriendPin, MemoryPin, PersonPin, photoPinSize } from "@/src/components/map/MapPins";
import { INITIAL_DELTA, MAP_STYLE, regionAround } from "@/src/components/map/mapStyle";
import { MemorySheet } from "@/src/components/map/MemorySheet";
import { NearbyPersonSheet } from "@/src/components/map/NearbyPersonSheet";
import { encodeSuggestionParam } from "@/src/components/map/suggestionParam";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { Glass } from "@/src/components/ui/Glass";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAreaName } from "@/src/hooks/useAreaName";
import { buildSuggestionInput, useEventSuggestion } from "@/src/hooks/useEventSuggestion";
import { useFriends } from "@/src/hooks/useFriends";
import {
  useClock,
  useFriendLocationsFeed,
  useMemoriesFeed,
  useNearbyEventsFeed,
  useNearbyPeopleFeed,
  useProfilesFor,
} from "@/src/hooks/useMapFeeds";
import { useNearbyPosts } from "@/src/hooks/useNearbyPosts";
import { NEARBY_RADIUS_M } from "@/src/lib/constants";
import type { EventSuggestion } from "@/src/lib/eventSuggestion";
import { eventStatus } from "@/src/lib/eventStatus";
import { distanceMeters, spreadOverlapping } from "@/src/lib/geo";
import { DeclutterItem, MapScale, pickFullMarkers, sameScale, scaleFromRegion } from "@/src/lib/mapDeclutter";
import type { Memory, Post } from "@/src/lib/models";
import { spreadOverlapping as spreadPeople } from "@/src/lib/privacy";
import { totalReactions } from "@/src/lib/reactions";
import { fetchProfiles } from "@/src/services/users";
import { enterDown, enterFade, enterUp, exitFade, exitUp } from "@/src/motion";
import { colors, fontSize, glow, gradients, radius, spacing } from "@/src/theme";

/** 地名が分からないまま、この時間が過ぎたらスケルトンをやめる */
const AREA_WAIT_MS = 6000;
/** シートが閉じきってから次の画面を開く（閉じる途中のモーダルと重ならないように） */
const SHEET_CLOSE_MS = 260;

export default function MapScreen() {
  const { uid, profile, blockedUserIds, settings } = useReadySession();
  const { status, location, requestPermission } = useCurrentLocation();
  const { posts, loading, error } = useNearbyPosts(location);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const isFocused = useIsFocused();
  const mapRef = useRef<MapView>(null);
  const now = useClock();
  const areaName = useAreaName(location);
  const [areaWaitOver, setAreaWaitOver] = useState(false);

  const [layers, setLayers] = useState<LayerVisibility>(ALL_LAYERS_ON);
  const toggleLayer = useCallback((layer: MapLayer) => setLayers((v) => ({ ...v, [layer]: !v[layer] })), []);

  const { friendIds } = useFriends(uid);
  const nearby = useNearbyPeopleFeed(location, {
    me: uid,
    friendIds,
    blocked: blockedUserIds,
    enabled: isFocused && settings.encounterEnabled,
  });
  const friendLocations = useFriendLocationsFeed(friendIds, isFocused);
  const { events } = useNearbyEventsFeed(location, isFocused);
  const memories = useMemoriesFeed(uid, isFocused);

  const [personSheetOpen, setPersonSheetOpen] = useState(false);
  const [memorySheet, setMemorySheet] = useState<{ open: boolean; memory: Memory | null }>({ open: false, memory: null });
  const [suggestOpen, setSuggestOpen] = useState(false);
  const suggestion = useEventSuggestion();

  useEffect(() => {
    const timer = setTimeout(() => setAreaWaitOver(true), AREA_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const visiblePosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          !blockedUserIds.has(p.authorId) &&
          (!location || distanceMeters(location, p) <= NEARBY_RADIUS_M)
      ),
    [posts, blockedUserIds, location]
  );
  const postCoords = useMemo(() => spreadOverlapping(visiblePosts), [visiblePosts]);

  // 友達は「友達」のピンで出すので、近くの人からは除く。同じマスの人は少しずらす
  const strangers = useMemo(
    () => spreadPeople(nearby.people.filter((p) => !p.isFriend).sort((a, b) => (a.uid < b.uid ? -1 : 1))),
    [nearby.people]
  );
  const visibleFriends = useMemo(
    () => friendLocations.filter((p) => !blockedUserIds.has(p.uid)),
    [friendLocations, blockedUserIds]
  );
  const friendProfiles = useProfilesFor(visibleFriends.map((p) => p.uid));
  const activeEvents = useMemo(
    () =>
      events
        .filter((e) => !blockedUserIds.has(e.organizerId))
        .map((e) => ({ event: e, status: eventStatus(e, now) }))
        .filter((e) => e.status !== "ended"),
    [events, blockedUserIds, now]
  );

  const openPost = useCallback(
    (post: Post) => router.push({ pathname: "/post/[id]", params: { id: post.id } }),
    [router]
  );
  const openMemory = useCallback((memory: Memory) => setMemorySheet({ open: true, memory }), []);

  // 重なりの整理。結果は縮尺（ズーム）だけで決まるので、縮尺がほぼ同じなら state を変えず、平行移動では描き直さない
  const { width: mapWidth } = useWindowDimensions();
  const [scale, setScale] = useState<MapScale | null>(null);
  const roughLatitude = Math.round(location?.latitude ?? 35);
  // 地図が最初の範囲を知らせてくるまでは、最初に表示する範囲（縦長の画面では経度の幅がそのまま画面の幅）で見積もる
  const initialScale = useMemo(
    () =>
      scaleFromRegion(
        { latitude: roughLatitude, longitude: 0, latitudeDelta: INITIAL_DELTA, longitudeDelta: INITIAL_DELTA },
        mapWidth
      ),
    [roughLatitude, mapWidth]
  );
  const onRegionChangeComplete = useCallback(
    (region: Region) => {
      const next = scaleFromRegion(region, mapWidth);
      if (next) setScale((prev) => (sameScale(prev, next) ? prev : next));
    },
    [mapWidth]
  );
  const currentScale = scale ?? initialScale;

  const declutterItems = useMemo(() => {
    const items: DeclutterItem[] = [];
    if (layers.posts) {
      for (const post of visiblePosts) {
        const isMine = post.authorId === uid;
        const reactions = totalReactions(post.reactions, blockedUserIds);
        const at = postCoords.get(post.id) ?? post;
        items.push({
          id: `post:${post.id}`,
          latitude: at.latitude,
          longitude: at.longitude,
          ...estimatePostMarkerSize(post, reactions, isMine),
          isMine,
          reactions,
          createdAtMs: post.createdAt?.getTime() ?? 0,
        });
      }
    }
    if (layers.memories) {
      // 思い出は自分のものなので「自分の投稿」と同じ優先度
      const size = photoPinSize(false);
      for (const m of memories) {
        items.push({
          id: `memory:${m.id}`,
          latitude: m.latitude,
          longitude: m.longitude,
          ...size,
          isMine: true,
          reactions: 0,
          createdAtMs: (m.takenAt ?? m.createdAt)?.getTime() ?? 0,
        });
      }
    }
    return items;
  }, [layers.posts, layers.memories, visiblePosts, postCoords, memories, uid, blockedUserIds]);
  const fullIds = useMemo(() => pickFullMarkers(declutterItems, currentScale), [declutterItems, currentScale]);

  const recenter = () => {
    if (!location) return;
    mapRef.current?.animateToRegion(regionAround(location), 600);
  };

  const openSuggestion = () => {
    setSuggestOpen(true);
    const peopleUids = nearby.people.map((p) => p.uid);
    const nearbyCount = nearby.people.length;
    const myTags = profile.tags;
    suggestion.request(async () => {
      const profiles = await fetchProfiles([...peopleUids, ...friendIds]);
      return buildSuggestionInput({
        areaName,
        profiles: profiles.filter((p) => !blockedUserIds.has(p.uid)),
        myTags,
        nearbyCount,
      });
    });
  };

  const acceptSuggestion = (s: EventSuggestion) => {
    setSuggestOpen(false);
    const param = encodeSuggestionParam(s);
    setTimeout(() => router.push({ pathname: "/event/new", params: { suggestion: param } }), SHEET_CLOSE_MS);
  };

  if (status === "checking") return <Loading message="位置情報を確認しています…" />;
  if (status === "denied" || status === "unavailable") {
    return (
      <View style={[styles.center, { paddingTop: insets.top, paddingBottom: tabBarSpace }]}>
        <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
        <EmptyState
          icon="location-outline"
          title={status === "denied" ? "位置情報の利用を許可してください" : "現在地を取得できません"}
          message={
            "地域共生は、いる場所の近くの投稿を地図に表示します。\n" +
            (status === "denied"
              ? "設定で位置情報を「使用中のみ許可」にしてください。"
              : "端末の位置情報サービスがオンになっているか確認してください。")
          }
          actionTitle={status === "denied" ? "位置情報を許可する" : "もう一度試す"}
          onAction={requestPermission}
        />
      </View>
    );
  }
  if (!location) return <Loading message="現在地を取得しています…" />;

  const empty = layers.posts && !loading && visiblePosts.length === 0 && !error;

  return (
    <View style={styles.flex}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={regionAround(location, INITIAL_DELTA)}
        customMapStyle={MAP_STYLE}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        showsPointsOfInterests={false}
        mapPadding={{ top: insets.top + 130, bottom: tabBarSpace + 70, left: 0, right: 0 }}
        onRegionChangeComplete={onRegionChangeComplete}
      >
        <Circle
          center={location}
          radius={NEARBY_RADIUS_M}
          strokeColor="rgba(16, 163, 127, 0.45)"
          fillColor="rgba(16, 163, 127, 0.06)"
          strokeWidth={1.5}
        />
        {layers.memories &&
          memories.map((m) => (
            <MemoryMarker
              key={`memory-${m.id}`}
              memory={m}
              compact={!fullIds.has(`memory:${m.id}`)}
              onOpen={openMemory}
            />
          ))}
        {layers.events &&
          activeEvents.map(({ event, status: s }) => (
            <EventPin
              key={`event-${event.id}`}
              coordinate={event}
              title={event.title}
              live={s === "live"}
              onPress={() => router.push({ pathname: "/event/[id]", params: { id: event.id } })}
            />
          ))}
        {layers.people &&
          strangers.map((p) => (
            <PersonPin key={`person-${p.uid}`} coordinate={p} onPress={() => setPersonSheetOpen(true)} />
          ))}
        {layers.friends &&
          visibleFriends.map((p) => (
            <FriendPin
              key={`friend-${p.uid}`}
              coordinate={p}
              name={friendProfiles.get(p.uid)?.displayName ?? "友達"}
              onPress={() => router.push({ pathname: "/user/[id]", params: { id: p.uid } })}
            />
          ))}
        {layers.posts &&
          visiblePosts.map((post) => (
            <PostMarker
              key={post.id}
              post={post}
              coordinate={postCoords.get(post.id) ?? post}
              reactionCount={totalReactions(post.reactions, blockedUserIds)}
              isMine={post.authorId === uid}
              onPress={openPost}
              compact={!fullIds.has(`post:${post.id}`)}
            />
          ))}
      </MapView>

      {/* 上部: 地名・すれ違いの状態・表示の切り替え */}
      <View style={[styles.top, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <Animated.View entering={enterDown(80)} style={styles.headerWrap}>
          <Glass radius={radius.xl} style={styles.summary} contentStyle={styles.summaryInner}>
            <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
              <Ionicons name="location" size={18} color={colors.white} />
            </LinearGradient>
            <View style={styles.summaryText} accessibilityRole="summary">
              {areaName ? (
                <Animated.Text entering={enterFade()} style={styles.areaName} numberOfLines={1}>
                  {areaName}
                </Animated.Text>
              ) : areaWaitOver ? (
                <Text style={styles.areaName} numberOfLines={1}>
                  現在地のまわり
                </Text>
              ) : (
                <View style={styles.areaSkeleton} accessible accessibilityLabel="地名を調べています">
                  <Skeleton width={150} height={14} />
                </View>
              )}
              <View style={styles.countRow}>
                {loading ? (
                  <>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.summarySub}>読み込み中…</Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.summarySub}>半径1km · ひとこと</Text>
                    <Animated.Text key={visiblePosts.length} entering={enterDown()} style={styles.count}>
                      {visiblePosts.length}
                    </Animated.Text>
                    <Text style={styles.summarySub}>件</Text>
                  </>
                )}
              </View>
            </View>
            <PressableScale
              onPress={() => router.push("/settings")}
              haptic="select"
              scaleTo={0.92}
              style={[styles.encounterChip, settings.encounterEnabled ? styles.chipOn : styles.chipOff]}
              accessibilityRole="button"
              accessibilityLabel={`すれ違い機能は${settings.encounterEnabled ? "オン" : "オフ"}です。設定を開く`}
            >
              <PulseDot active={settings.encounterEnabled} />
              <Text style={[styles.chipText, settings.encounterEnabled && styles.chipTextOn]}>
                すれ違い {settings.encounterEnabled ? "ON" : "OFF"}
              </Text>
            </PressableScale>
          </Glass>
        </Animated.View>

        <Animated.View entering={enterDown(140)}>
          <LayerChips
            value={layers}
            onToggle={toggleLayer}
            counts={{
              posts: visiblePosts.length,
              people: strangers.length,
              friends: visibleFriends.length,
              events: activeEvents.length,
              memories: memories.length,
            }}
          />
        </Animated.View>

        {layers.people && !settings.encounterEnabled && (
          <Animated.View entering={enterDown()} exiting={exitUp} style={styles.noticeWrap}>
            <PressableScale
              onPress={() => router.push("/settings")}
              haptic="select"
              style={styles.notice}
              accessibilityRole="button"
              accessibilityLabel="すれ違いをオンにすると近くの人が表示されます。設定を開く"
            >
              <Ionicons name="person-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.noticeText}>すれ違いをオンにすると近くの人が表示されます</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </PressableScale>
          </Animated.View>
        )}

        {error && (
          <Animated.View
            entering={enterDown()}
            exiting={exitUp}
            style={styles.banner}
            accessibilityLiveRegion="polite"
          >
            <Ionicons name="cloud-offline" size={18} color={colors.danger} />
            <Text style={styles.bannerText}>投稿を読み込めませんでした。通信状況を確認してください。</Text>
          </Animated.View>
        )}
      </View>

      {empty && (
        <Animated.View
          entering={enterUp(2)}
          exiting={exitFade}
          style={[styles.hintWrap, { bottom: tabBarSpace + 76 }]}
          pointerEvents="none"
        >
          <Glass radius={radius.xl} contentStyle={styles.hintCard}>
            <Text style={styles.hintEmoji}>🌱</Text>
            <View>
              <Text style={styles.hintTitle}>まだ近くに投稿がありません</Text>
              <Text style={styles.hintText}>最初のひとことを投稿してみましょう</Text>
            </View>
          </Glass>
        </Animated.View>
      )}

      {/* 下部: AI のイベント提案・投稿・現在地 */}
      <Animated.View entering={enterFade(250)} style={[styles.suggest, { bottom: tabBarSpace + spacing.sm }]}>
        <PressableScale
          onPress={openSuggestion}
          haptic="medium"
          scaleTo={0.9}
          accessibilityRole="button"
          accessibilityLabel="AI にイベントを提案してもらう"
        >
          <Glass radius={26} contentStyle={styles.roundInner}>
            <Ionicons name="people" size={22} color={colors.primaryDeep} />
            <View style={styles.sparkle}>
              <Ionicons name="sparkles" size={12} color={colors.accent} />
            </View>
          </Glass>
        </PressableScale>
      </Animated.View>

      <Animated.View entering={enterFade(250)} style={[styles.locate, { bottom: tabBarSpace + spacing.sm }]}>
        <PressableScale
          onPress={recenter}
          haptic="select"
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel="現在地に戻る"
        >
          <Glass radius={26} contentStyle={styles.roundInner}>
            <Ionicons name="navigate" size={20} color={colors.primaryDeep} />
          </Glass>
        </PressableScale>
      </Animated.View>

      <Animated.View entering={enterUp(3)} style={[styles.fabWrap, { bottom: tabBarSpace + spacing.sm }]}>
        <PressableScale
          onPress={() => router.push("/compose")}
          haptic="medium"
          scaleTo={0.93}
          style={[styles.fab, glow(colors.primary)]}
          accessibilityRole="button"
          accessibilityLabel="ここに投稿する"
        >
          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]}
          />
          <Ionicons name="add-circle" size={22} color={colors.white} />
          <Text style={styles.fabText}>投稿する</Text>
        </PressableScale>
      </Animated.View>

      <NearbyPersonSheet visible={personSheetOpen} onClose={() => setPersonSheetOpen(false)} tags={[]} />
      <MemorySheet
        visible={memorySheet.open}
        memory={memorySheet.memory}
        onClose={() => setMemorySheet((s) => ({ ...s, open: false }))}
      />
      <EventSuggestionSheet
        visible={suggestOpen}
        state={suggestion.state}
        onClose={() => setSuggestOpen(false)}
        onAgain={() => (suggestion.state.status === "error" ? openSuggestion() : suggestion.again())}
        onAccept={acceptSuggestion}
      />
    </View>
  );
}

/** 思い出のピン。押したときの処理を安定させ、縮尺が変わっても大きさの変わらないピンは描き直さない */
const MemoryMarker = memo(function MemoryMarker({
  memory,
  compact,
  onOpen,
}: {
  memory: Memory;
  compact: boolean;
  onOpen: (memory: Memory) => void;
}) {
  return <MemoryPin coordinate={memory} photoURL={memory.photoURL} compact={compact} onPress={() => onOpen(memory)} />;
});

/** すれ違いがオンのとき、波紋が広がり続ける小さな点 */
function PulseDot({ active }: { active: boolean }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(pulse);
      pulse.set(0);
      return;
    }
    pulse.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false));
    return () => cancelAnimation(pulse);
  }, [active, reduceMotion, pulse]);

  const ripple = useAnimatedStyle(() => ({
    opacity: active ? interpolate(pulse.value, [0, 1], [0.6, 0]) : 0,
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 2.8]) }],
  }));

  const color = active ? colors.primary : colors.textMuted;
  return (
    <View style={styles.dotArea}>
      <Animated.View style={[styles.dot, { backgroundColor: color }, ripple]} />
      <View style={[styles.dot, styles.dotAbs, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  top: { position: "absolute", left: 0, right: 0, gap: spacing.sm },
  headerWrap: { paddingHorizontal: spacing.md },
  summary: { minHeight: 64 },
  summaryInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingLeft: spacing.sm + 2,
    paddingRight: spacing.sm + 2,
  },
  logo: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  summaryText: { flex: 1 },
  areaName: { fontSize: fontSize.md, fontWeight: "900", color: colors.text, letterSpacing: 0.2 },
  areaSkeleton: { height: 20, justifyContent: "center" },
  countRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
  summarySub: { fontSize: fontSize.xs + 1, color: colors.textSecondary, fontWeight: "600" },
  count: { fontSize: fontSize.sm, color: colors.primaryDeep, fontWeight: "900", fontVariant: ["tabular-nums"] },
  encounterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radius.pill,
  },
  chipOn: { backgroundColor: colors.primarySoft },
  chipOff: { backgroundColor: colors.surfaceMuted },
  chipText: { fontSize: fontSize.xs + 1, fontWeight: "800", color: colors.textSecondary },
  chipTextOn: { color: colors.primaryDeep },
  dotArea: { width: 8, height: 8, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotAbs: { position: "absolute" },
  noticeWrap: { alignItems: "center", paddingHorizontal: spacing.md },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  noticeText: { fontSize: fontSize.xs + 1, color: colors.textSecondary, fontWeight: "700" },
  banner: {
    marginHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(229, 72, 77, 0.25)",
  },
  bannerText: { flex: 1, color: colors.danger, fontSize: fontSize.sm, fontWeight: "700" },
  hintWrap: { position: "absolute", alignSelf: "center" },
  hintCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  hintEmoji: { fontSize: 26 },
  hintTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  hintText: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  suggest: { position: "absolute", left: spacing.lg },
  locate: { position: "absolute", right: spacing.lg },
  roundInner: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  sparkle: { position: "absolute", top: 9, right: 9 },
  fabWrap: { position: "absolute", alignSelf: "center" },
  fab: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl + 4,
    height: 54,
  },
  fabText: { color: colors.white, fontSize: fontSize.md + 1, fontWeight: "900", letterSpacing: 0.5 },
});
