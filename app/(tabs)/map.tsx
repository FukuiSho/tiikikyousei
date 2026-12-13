import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import MapView, { Circle } from "react-native-maps";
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
import { PostMarker } from "@/src/components/PostMarker";
import { useTabBarSpace } from "@/src/components/ui/FloatingTabBar";
import { Glass } from "@/src/components/ui/Glass";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useNearbyPosts } from "@/src/hooks/useNearbyPosts";
import { NEARBY_RADIUS_M } from "@/src/lib/constants";
import { distanceMeters, spreadOverlapping } from "@/src/lib/geo";
import type { Post } from "@/src/lib/models";
import { totalReactions } from "@/src/lib/reactions";
import { enterDown, enterFade, enterUp, exitFade, exitUp } from "@/src/motion";
import { colors, fontSize, glow, gradients, radius, spacing } from "@/src/theme";

const INITIAL_DELTA = 0.014;

/** Google マップ（Android）用の落ち着いた地図の色。店舗などの細かい表示を減らして吹き出しを目立たせる */
const MAP_STYLE = [
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ saturation: -60 }, { lightness: 20 }] },
  { featureType: "transit", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ lightness: 25 }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ saturation: -30 }, { lightness: 8 }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#CFE8F3" }] },
];

export default function MapScreen() {
  const { uid, blockedUserIds, settings } = useReadySession();
  const { status, location, requestPermission } = useCurrentLocation();
  const { posts, loading, error } = useNearbyPosts(location);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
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
      600
    );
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

  const empty = !loading && visiblePosts.length === 0 && !error;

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
        customMapStyle={MAP_STYLE}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        showsPointsOfInterest={false}
        mapPadding={{ top: insets.top + 80, bottom: tabBarSpace + 70, left: 0, right: 0 }}
      >
        <Circle
          center={location}
          radius={NEARBY_RADIUS_M}
          strokeColor="rgba(16, 163, 127, 0.45)"
          fillColor="rgba(16, 163, 127, 0.06)"
          strokeWidth={1.5}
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

      {/* 上部: 件数とすれ違いの状態 */}
      <Animated.View
        entering={enterDown(80)}
        style={[styles.topBar, { top: insets.top + spacing.sm }]}
        pointerEvents="box-none"
      >
        <Glass radius={radius.xl} style={styles.summary} contentStyle={styles.summaryInner}>
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
            <Ionicons name="leaf" size={18} color={colors.white} />
          </LinearGradient>
          <View style={styles.summaryText} accessibilityRole="summary">
            <Text style={styles.summaryTitle}>近くのひとこと</Text>
            <View style={styles.countRow}>
              {loading ? (
                <>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.summarySub}>読み込み中…</Text>
                </>
              ) : (
                <>
                  <Text style={styles.summarySub}>半径1km ·</Text>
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

      {error && (
        <Animated.View
          entering={enterDown()}
          exiting={exitUp}
          style={[styles.banner, { top: insets.top + 84 }]}
          accessibilityLiveRegion="polite"
        >
          <Ionicons name="cloud-offline" size={18} color={colors.danger} />
          <Text style={styles.bannerText}>投稿を読み込めませんでした。通信状況を確認してください。</Text>
        </Animated.View>
      )}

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

      {/* 下部: 現在地ボタンと投稿ボタン */}
      <Animated.View entering={enterFade(250)} style={[styles.locate, { bottom: tabBarSpace + spacing.sm }]}>
        <PressableScale
          onPress={recenter}
          haptic="select"
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel="現在地に戻る"
        >
          <Glass radius={26} contentStyle={styles.locateInner}>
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
    </View>
  );
}

/** すれ違いがオンのとき、波紋が広がり続ける小さな点 */
function PulseDot({ active }: { active: boolean }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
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
  topBar: { position: "absolute", left: spacing.md, right: spacing.md },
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
  summaryTitle: { fontSize: fontSize.md, fontWeight: "900", color: colors.text, letterSpacing: 0.2 },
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
  banner: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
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
  locate: { position: "absolute", right: spacing.lg },
  locateInner: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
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
