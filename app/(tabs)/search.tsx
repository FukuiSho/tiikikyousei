import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import { FlatList, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import MapView from "react-native-maps";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { EventPin, FriendPin, PersonPin, PostDotPin } from "@/src/components/map/MapPins";
import { MAP_STYLE, PIN_COLORS, regionAround } from "@/src/components/map/mapStyle";
import { NearbyPersonSheet } from "@/src/components/map/NearbyPersonSheet";
import { TagList } from "@/src/components/map/TagList";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { Glass } from "@/src/components/ui/Glass";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useFriends } from "@/src/hooks/useFriends";
import {
  useClock,
  useFriendLocationsFeed,
  useNearbyEventsFeed,
  useNearbyPeopleFeed,
  useProfilesFor,
} from "@/src/hooks/useMapFeeds";
import { useNearbyPosts } from "@/src/hooks/useNearbyPosts";
import { NEARBY_RADIUS_M } from "@/src/lib/constants";
import { describeEventTiming, eventStatus, formatEventSchedule } from "@/src/lib/eventStatus";
import { distanceMeters, formatDistance, LatLng } from "@/src/lib/geo";
import type { CommunityEvent, Post } from "@/src/lib/models";
import { spreadOverlapping as spreadPeople } from "@/src/lib/privacy";
import { matchesTagQuery, matchesTextQuery, parseTagQuery, topTags } from "@/src/lib/tags";
import { enterDown, enterFade, enterUp, exitFade } from "@/src/motion";
import { colors, fontSize, gradients, radius, spacing } from "@/src/theme";

const CARD_WIDTH = 268;
const CARD_GAP = spacing.sm + 2;
const FOCUS_DELTA = 0.007;

type Result =
  | { kind: "event"; key: string; coordinate: LatLng; event: CommunityEvent; live: boolean }
  | { kind: "friend"; key: string; coordinate: LatLng; uid: string; name: string; tags: string[] }
  | { kind: "person"; key: string; coordinate: LatLng; uid: string; tags: string[] }
  | { kind: "post"; key: string; coordinate: LatLng; post: Post };

const KIND_ORDER: Record<Result["kind"], number> = { event: 0, friend: 1, person: 2, post: 3 };

export default function SearchScreen() {
  const { uid, blockedUserIds, settings } = useReadySession();
  const { status, location, requestPermission } = useCurrentLocation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const isFocused = useIsFocused();
  const mapRef = useRef<MapView>(null);
  const now = useClock();

  const [query, setQuery] = useState("");
  const terms = useMemo(() => parseTagQuery(query), [query]);
  const searching = terms.length > 0;
  const [selected, setSelected] = useState<string | null>(null);
  const [personSheet, setPersonSheet] = useState<{ open: boolean; tags: string[] }>({ open: false, tags: [] });

  const { friendIds } = useFriends(uid);
  const nearby = useNearbyPeopleFeed(location, {
    me: uid,
    friendIds,
    blocked: blockedUserIds,
    enabled: isFocused && settings.encounterEnabled,
  });
  const friendLocations = useFriendLocationsFeed(friendIds, isFocused);
  const { events } = useNearbyEventsFeed(location, isFocused);
  const { posts } = useNearbyPosts(location);

  const strangers = useMemo(
    () => spreadPeople(nearby.people.filter((p) => !p.isFriend).sort((a, b) => (a.uid < b.uid ? -1 : 1))),
    [nearby.people]
  );
  const visibleFriends = useMemo(
    () => friendLocations.filter((p) => !blockedUserIds.has(p.uid)),
    [friendLocations, blockedUserIds]
  );
  const profiles = useProfilesFor([...strangers.map((p) => p.uid), ...visibleFriends.map((p) => p.uid)]);
  const activeEvents = useMemo(
    () =>
      events
        .filter((e) => !blockedUserIds.has(e.organizerId))
        .map((e) => ({ event: e, status: eventStatus(e, now) }))
        .filter((e) => e.status !== "ended"),
    [events, blockedUserIds, now]
  );
  const visiblePosts = useMemo(
    () =>
      posts.filter(
        (p) => !blockedUserIds.has(p.authorId) && (!location || distanceMeters(location, p) <= NEARBY_RADIUS_M)
      ),
    [posts, blockedUserIds, location]
  );

  // 近くの人と友達のタグから、検索の候補を出す（近くに誰もいなければイベントのタグ）
  const suggestions = useMemo(() => {
    const lists = [...strangers, ...visibleFriends].map((p) => profiles.get(p.uid)?.tags ?? []);
    const fromPeople = topTags(lists, 8);
    if (fromPeople.length > 0) return fromPeople.map((t) => t.tag);
    return topTags(activeEvents.map((e) => e.event.tags), 8).map((t) => t.tag);
  }, [strangers, visibleFriends, profiles, activeEvents]);

  const results = useMemo<Result[]>(() => {
    if (!searching) return [];
    const list: Result[] = [];
    for (const { event, status: s } of activeEvents) {
      if (
        matchesTagQuery(event.tags, terms) ||
        matchesTextQuery(event.title, terms) ||
        matchesTextQuery(event.description, terms)
      ) {
        list.push({ kind: "event", key: `event:${event.id}`, coordinate: event, event, live: s === "live" });
      }
    }
    for (const p of visibleFriends) {
      const profile = profiles.get(p.uid);
      if (profile && matchesTagQuery(profile.tags, terms)) {
        list.push({ kind: "friend", key: `friend:${p.uid}`, coordinate: p, uid: p.uid, name: profile.displayName, tags: profile.tags });
      }
    }
    for (const p of strangers) {
      const tags = profiles.get(p.uid)?.tags ?? [];
      if (matchesTagQuery(tags, terms)) list.push({ kind: "person", key: `person:${p.uid}`, coordinate: p, uid: p.uid, tags });
    }
    for (const post of visiblePosts) {
      if (matchesTextQuery(post.text, terms)) list.push({ kind: "post", key: `post:${post.id}`, coordinate: post, post });
    }
    const dist = (r: Result) => (location ? distanceMeters(location, r.coordinate) : 0);
    return list.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || dist(a) - dist(b));
  }, [searching, terms, activeEvents, visibleFriends, strangers, visiblePosts, profiles, location]);

  const matched = useMemo(() => new Set(results.map((r) => r.key)), [results]);
  const pinState = (key: string) => ({
    dimmed: searching && !matched.has(key),
    highlighted: selected === key || (searching && matched.has(key)),
  });

  const focusResult = (r: Result) => {
    Keyboard.dismiss();
    setSelected(r.key);
    mapRef.current?.animateToRegion(regionAround(r.coordinate, FOCUS_DELTA), 500);
  };

  const openResult = (r: Result) => {
    switch (r.kind) {
      case "event":
        router.push({ pathname: "/event/[id]", params: { id: r.event.id } });
        return;
      case "friend":
        router.push({ pathname: "/user/[id]", params: { id: r.uid } });
        return;
      case "post":
        router.push({ pathname: "/post/[id]", params: { id: r.post.id } });
        return;
      case "person":
        setPersonSheet({ open: true, tags: r.tags });
    }
  };

  if (status === "checking") return <Loading message="位置情報を確認しています…" />;
  if (status === "denied" || status === "unavailable") {
    return (
      <View style={[styles.center, { paddingTop: insets.top, paddingBottom: tabBarSpace }]}>
        <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
        <EmptyState
          icon="location-outline"
          title={status === "denied" ? "位置情報の利用を許可してください" : "現在地を取得できません"}
          message="近くの人・イベント・投稿を探すには、現在地が必要です。"
          actionTitle={status === "denied" ? "位置情報を許可する" : "もう一度試す"}
          onAction={requestPermission}
        />
      </View>
    );
  }
  if (!location) return <Loading message="現在地を取得しています…" />;

  return (
    <View style={styles.flex}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={regionAround(location)}
        customMapStyle={MAP_STYLE}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        showsPointsOfInterests={false}
        onPress={Keyboard.dismiss}
        mapPadding={{ top: insets.top + 110, bottom: tabBarSpace + (searching ? 150 : 90), left: 0, right: 0 }}
      >
        {activeEvents.map(({ event, status: s }) => (
          <EventPin
            key={`event-${event.id}`}
            coordinate={event}
            title={event.title}
            live={s === "live"}
            {...pinState(`event:${event.id}`)}
            onPress={() => router.push({ pathname: "/event/[id]", params: { id: event.id } })}
          />
        ))}
        {strangers.map((p) => (
          <PersonPin
            key={`person-${p.uid}`}
            coordinate={p}
            {...pinState(`person:${p.uid}`)}
            onPress={() => setPersonSheet({ open: true, tags: profiles.get(p.uid)?.tags ?? [] })}
          />
        ))}
        {visibleFriends.map((p) => (
          <FriendPin
            key={`friend-${p.uid}`}
            coordinate={p}
            name={profiles.get(p.uid)?.displayName ?? "友達"}
            {...pinState(`friend:${p.uid}`)}
            onPress={() => router.push({ pathname: "/user/[id]", params: { id: p.uid } })}
          />
        ))}
        {visiblePosts.map((post) => (
          <PostDotPin
            key={`post-${post.id}`}
            coordinate={post}
            text={post.text}
            {...pinState(`post:${post.id}`)}
            onPress={() => router.push({ pathname: "/post/[id]", params: { id: post.id } })}
          />
        ))}
      </MapView>

      {/* 上部: 検索欄とタグの候補 */}
      <View style={[styles.top, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <Animated.View entering={enterDown(60)} style={styles.searchWrap}>
          <Glass radius={radius.xl} contentStyle={styles.searchInner}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                setSelected(null);
              }}
              placeholder="タグ：カラオケ 趣味"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="never"
              accessibilityLabel="タグや言葉で検索"
            />
            {query.length > 0 && (
              <Animated.View entering={enterFade()} exiting={exitFade}>
                <PressableScale
                  onPress={() => {
                    setQuery("");
                    setSelected(null);
                  }}
                  haptic="select"
                  scaleTo={0.85}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="検索語を消す"
                >
                  <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                </PressableScale>
              </Animated.View>
            )}
          </Glass>
        </Animated.View>

        {suggestions.length > 0 && (
          <Animated.View entering={enterDown(120)}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.chips}
            >
              <View style={styles.chipLabel}>
                <Ionicons name="pricetags" size={12} color={colors.textSecondary} />
                <Text style={styles.chipLabelText}>近くで多い</Text>
              </View>
              {suggestions.map((tag) => {
                const active = terms.length === 1 && parseTagQuery(tag)[0] === terms[0];
                return (
                  <PressableScale
                    key={tag}
                    onPress={() => {
                      Keyboard.dismiss();
                      setQuery(active ? "" : tag);
                      setSelected(null);
                    }}
                    haptic="select"
                    scaleTo={0.95}
                    style={[styles.chip, active && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${tag}で検索`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>#{tag}</Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}
      </View>

      {/* 下部: 結果の一覧（押すと地図をその場所へ） */}
      <View style={[styles.bottom, { bottom: tabBarSpace + spacing.xs }]} pointerEvents="box-none">
        {!searching ? (
          <Animated.View key="hint" entering={enterUp(1)} exiting={exitFade} style={styles.hintWrap}>
            <Glass radius={radius.xl} contentStyle={styles.hintCard}>
              <Ionicons name="sparkles" size={18} color={colors.primary} />
              <View style={styles.flex}>
                <Text style={styles.hintTitle}>趣味が合う人やイベントを探そう</Text>
                <Text style={styles.hintText}>
                  {settings.encounterEnabled
                    ? "タグや言葉で、近くの人・友達・イベント・投稿を探せます"
                    : "すれ違いをオンにすると、近くの人も検索できます"}
                </Text>
              </View>
            </Glass>
          </Animated.View>
        ) : results.length === 0 ? (
          <Animated.View key="none" entering={enterUp(0)} exiting={exitFade} style={styles.hintWrap}>
            <Glass radius={radius.xl} contentStyle={styles.hintCard}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <View style={styles.flex}>
                <Text style={styles.hintTitle}>見つかりませんでした</Text>
                <Text style={styles.hintText}>別の言葉や、候補のタグで探してみましょう</Text>
              </View>
            </Glass>
          </Animated.View>
        ) : (
          <Animated.View key="results" entering={enterUp(0)} exiting={exitFade}>
            <View style={styles.countPill}>
              <Text style={styles.countText}>{results.length}件 見つかりました</Text>
            </View>
            <FlatList
              data={results}
              keyExtractor={(r) => r.key}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              snapToInterval={CARD_WIDTH + CARD_GAP}
              decelerationRate="fast"
              contentContainerStyle={styles.cards}
              renderItem={({ item }) => (
                <ResultCard
                  result={item}
                  terms={terms}
                  selected={selected === item.key}
                  distance={formatDistance(distanceMeters(location, item.coordinate))}
                  now={now}
                  onFocus={() => focusResult(item)}
                  onOpen={() => openResult(item)}
                />
              )}
            />
          </Animated.View>
        )}
      </View>

      <NearbyPersonSheet
        visible={personSheet.open}
        onClose={() => setPersonSheet((s) => ({ ...s, open: false }))}
        tags={personSheet.tags}
        highlight={terms}
      />
    </View>
  );
}

type CardProps = {
  result: Result;
  terms: readonly string[];
  selected: boolean;
  distance: string;
  now: Date;
  onFocus: () => void;
  onOpen: () => void;
};

/** 結果のカード。本体を押すと地図をその場所へ、右下のボタンで詳細へ */
function ResultCard({ result, terms, selected, distance, now, onFocus, onOpen }: CardProps) {
  const head = (() => {
    switch (result.kind) {
      case "event":
        return {
          icon: "people" as const,
          color: result.live ? PIN_COLORS.liveEvent : PIN_COLORS.event,
          kind: result.live ? "開催中のイベント" : "イベント",
          title: result.event.title,
          open: "詳しく見る",
        };
      case "friend":
        return { icon: "person" as const, color: PIN_COLORS.friend, kind: "友達", title: result.name, open: "プロフィール" };
      case "person":
        return { icon: "person" as const, color: PIN_COLORS.person, kind: "近くの人", title: "この辺りにいる人", open: "くわしく" };
      case "post":
        return { icon: "chatbubble-ellipses" as const, color: PIN_COLORS.post, kind: "投稿", title: result.post.authorName, open: "投稿を見る" };
    }
  })();

  return (
    <PressableScale
      onPress={onFocus}
      haptic="select"
      scaleTo={0.98}
      style={[styles.card, selected && styles.cardSelected]}
      accessibilityRole="button"
      accessibilityLabel={`${head.kind}: ${head.title}。地図で場所を見る`}
    >
      <View style={styles.cardHead}>
        <View style={[styles.cardIcon, { backgroundColor: head.color }]}>
          <Ionicons name={head.icon} size={14} color={colors.white} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.cardKind}>
            {head.kind} · {result.kind === "person" ? `約${distance}` : distance}
          </Text>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {head.title}
          </Text>
        </View>
      </View>
      <View style={styles.cardBody}>
        {result.kind === "event" ? (
          <>
            <Text style={styles.cardText} numberOfLines={1}>
              {formatEventSchedule(result.event.startAt, result.event.endAt)} · {describeEventTiming(result.event, now)}
            </Text>
            <TagList tags={result.event.tags.slice(0, 3)} highlight={terms} small />
          </>
        ) : result.kind === "post" ? (
          <Text style={styles.cardText} numberOfLines={2}>
            {result.post.text}
          </Text>
        ) : (
          <TagList
            tags={result.tags.filter((t) => matchesTagQuery([t], terms)).slice(0, 4)}
            highlight={terms}
            small
          />
        )}
      </View>
      <PressableScale
        onPress={onOpen}
        haptic="tap"
        scaleTo={0.95}
        style={styles.openButton}
        accessibilityRole="button"
        accessibilityLabel={head.open}
      >
        <Text style={styles.openText}>{head.open}</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.primaryDeep} />
      </PressableScale>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  top: { position: "absolute", left: 0, right: 0, gap: spacing.sm },
  searchWrap: { paddingHorizontal: spacing.md },
  searchInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md + 2,
    height: 52,
  },
  input: { flex: 1, fontSize: fontSize.md, color: colors.text, paddingVertical: 0 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.md, alignItems: "center" },
  chipLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
  },
  chipLabelText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textSecondary },
  chip: {
    height: 32,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: fontSize.sm, fontWeight: "700", color: colors.primaryDeep },
  chipTextActive: { color: colors.white },
  bottom: { position: "absolute", left: 0, right: 0 },
  hintWrap: { paddingHorizontal: spacing.md },
  hintCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  hintTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  hintText: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  countPill: {
    alignSelf: "flex-start",
    marginLeft: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 26,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
  },
  countText: { fontSize: fontSize.xs + 1, fontWeight: "800", color: colors.textSecondary },
  cards: { gap: CARD_GAP, paddingHorizontal: spacing.md },
  card: {
    width: CARD_WIDTH,
    minHeight: 132,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  cardSelected: { borderColor: colors.primary },
  cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardIcon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardKind: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "700" },
  cardTitle: { fontSize: fontSize.md, color: colors.text, fontWeight: "900" },
  cardBody: { flex: 1, gap: spacing.xs + 2 },
  cardText: { fontSize: fontSize.sm, color: colors.text, lineHeight: 19 },
  openButton: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: spacing.sm + 2,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  openText: { fontSize: fontSize.xs + 1, fontWeight: "800", color: colors.primaryDeep },
});
