import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Circle } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { PostMarker } from "@/src/components/PostMarker";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useNearbyPosts } from "@/src/hooks/useNearbyPosts";
import { NEARBY_RADIUS_M } from "@/src/lib/constants";
import { distanceMeters, spreadOverlapping } from "@/src/lib/geo";
import type { Post } from "@/src/lib/models";
import { totalReactions } from "@/src/lib/reactions";
import { colors, fontSize, MIN_TOUCH, radius, shadow, spacing } from "@/src/theme";

const INITIAL_DELTA = 0.014;

export default function MapScreen() {
  const { uid, blockedUserIds, settings } = useReadySession();
  const { status, location, requestPermission } = useCurrentLocation();
  const { posts, loading, error } = useNearbyPosts(location);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const visiblePosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          !blockedUserIds.has(p.authorId) &&
          (!location || distanceMeters(location, p) <= NEARBY_RADIUS_M)
      ),
    [posts, blockedUserIds, location]
  );

  const displayCoords = useMemo(() => spreadOverlapping(visiblePosts), [visiblePosts]);

  const openPost = useCallback(
    (post: Post) => router.push({ pathname: "/post/[id]", params: { id: post.id } }),
    [router]
  );

  const recenter = () => {
    if (!location) return;
    mapRef.current?.animateToRegion(
      { latitude: location.latitude, longitude: location.longitude, latitudeDelta: INITIAL_DELTA, longitudeDelta: INITIAL_DELTA },
      500
    );
  };

  if (status === "checking") return <Loading message="位置情報を確認しています…" />;
  if (status === "denied" || status === "unavailable") {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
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

  return (
    <View style={styles.flex}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: INITIAL_DELTA,
          longitudeDelta: INITIAL_DELTA,
        }}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        showsPointsOfInterest={false}
      >
        <Circle
          center={location}
          radius={NEARBY_RADIUS_M}
          strokeColor="rgba(47, 125, 91, 0.35)"
          fillColor="rgba(47, 125, 91, 0.05)"
          strokeWidth={1}
        />
        {visiblePosts.map((post) => (
          <PostMarker
            key={post.id}
            post={post}
            coordinate={displayCoords.get(post.id) ?? post}
            reactionCount={totalReactions(post.reactions, blockedUserIds)}
            isMine={post.authorId === uid}
            onPress={openPost}
          />
        ))}
      </MapView>

      <View style={[styles.topBar, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <View style={styles.pill} accessibilityRole="summary">
          <Ionicons name="chatbubbles" size={16} color={colors.primary} />
          <Text style={styles.pillText}>
            {loading ? "読み込み中…" : `半径1km の投稿 ${visiblePosts.length}件`}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/settings")}
          style={[styles.pill, !settings.encounterEnabled && styles.pillMuted]}
          accessibilityRole="button"
          accessibilityLabel={`すれ違い機能は${settings.encounterEnabled ? "オン" : "オフ"}です。設定を開く`}
        >
          <View style={[styles.dot, { backgroundColor: settings.encounterEnabled ? colors.primary : colors.textMuted }]} />
          <Text style={styles.pillText}>すれ違い {settings.encounterEnabled ? "ON" : "OFF"}</Text>
        </Pressable>
      </View>

      {error && (
        <View style={[styles.banner, { top: insets.top + 56 }]} accessibilityLiveRegion="polite">
          <Text style={styles.bannerText}>投稿を読み込めませんでした。通信状況を確認してください。</Text>
        </View>
      )}

      {!loading && visiblePosts.length === 0 && !error && (
        <View style={styles.hintCard} pointerEvents="none">
          <Text style={styles.hintTitle}>まだ近くに投稿がありません</Text>
          <Text style={styles.hintText}>最初のひとことを投稿してみましょう</Text>
        </View>
      )}

      <Pressable
        onPress={recenter}
        style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="現在地に戻る"
      >
        <Ionicons name="locate" size={22} color={colors.primary} />
      </Pressable>

      <Pressable
        onPress={() => router.push("/compose")}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityRole="button"
        accessibilityLabel="ここに投稿する"
      >
        <Ionicons name="create" size={20} color={colors.white} />
        <Text style={styles.fabText}>投稿する</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  topBar: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    ...shadow,
  },
  pillMuted: { backgroundColor: colors.surfaceMuted },
  pillText: { fontSize: fontSize.sm, fontWeight: "700", color: colors.text },
  dot: { width: 8, height: 8, borderRadius: 4 },
  banner: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  bannerText: { color: colors.danger, fontSize: fontSize.sm, fontWeight: "600" },
  hintCard: {
    position: "absolute",
    alignSelf: "center",
    bottom: 96,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    ...shadow,
  },
  hintTitle: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  hintText: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  roundButton: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg + 4,
    width: MIN_TOUCH + 4,
    height: MIN_TOUCH + 4,
    borderRadius: (MIN_TOUCH + 4) / 2,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  fab: {
    position: "absolute",
    alignSelf: "center",
    bottom: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    height: 52,
    ...shadow,
  },
  fabPressed: { backgroundColor: colors.primaryPressed },
  fabText: { color: colors.white, fontSize: fontSize.md, fontWeight: "800" },
  pressed: { opacity: 0.7 },
});
