import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { ShakeRipple } from "@/src/components/social/ShakeRipple";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAreaName } from "@/src/hooks/useAreaName";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { useFriends } from "@/src/hooks/useFriends";
import { useShakeDetector } from "@/src/hooks/useShakeDetector";
import { MEMORY_MAX_MEMBERS } from "@/src/lib/constants";
import type { Shake } from "@/src/lib/models";
import { matchShakes } from "@/src/lib/shake";
import { enterFade, enterPop, enterUp, haptic } from "@/src/motion";
import { connectByShake } from "@/src/services/friends";
import { acceptShakePartners, clearShake, createMemory, fetchShakesNear, publishShake } from "@/src/services/furufuru";
import { pickImage } from "@/src/services/images";
import { fetchProfiles } from "@/src/services/users";
import { colors, elevation, fontSize, glow, gradients, radius, spacing } from "@/src/theme";

/** 相手を探す時間と、問い合わせの間隔 */
const SEARCH_TIMEOUT_MS = 15_000;
const POLL_INTERVAL_MS = 2_000;
/** 「つながる」を押したあと、相手も押すのを待つ時間 */
const CONSENT_TIMEOUT_MS = 30_000;
/** 保存できたら少し見せてから閉じる */
const CLOSE_AFTER_DONE_MS = 1_800;
const HAND = 148;

type Phase =
  | "ready"
  | "needLocation"
  | "searching"
  /** 見つかった相手を見せて「つながる」か聞いている */
  | "confirm"
  /** 自分は「つながる」を押し、相手も押すのを待っている */
  | "connecting"
  | "found"
  | "notFound"
  /** 相手が「つながる」を押さなかった */
  | "declined"
  | "done";
type Partner = { uid: string; name: string; iconURL: string | null };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** ふるふる: 近くの友達と同時に端末を振ってつながり、写真を思い出として残す */
export default function FurufuruScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { uid, profile, blockedUserIds } = useReadySession();
  const { status: locationStatus, location, requestPermission } = useCurrentLocation();
  const areaName = useAreaName(location);
  const { friendIds } = useFriends(uid);
  const { busy: saving, run } = useAsyncAction();
  const [phase, setPhase] = useState<Phase>("ready");
  const [candidates, setCandidates] = useState<Partner[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [friendNote, setFriendNote] = useState<string | null>(null);

  // 非同期の探索から最新の値を読むための写し
  const locationRef = useRef(location);
  const blockedRef = useRef(blockedUserIds);
  const friendIdsRef = useRef(friendIds);
  useEffect(() => {
    locationRef.current = location;
    blockedRef.current = blockedUserIds;
    friendIdsRef.current = friendIds;
  }, [location, blockedUserIds, friendIds]);

  const aliveRef = useRef(true);
  /** 探索の世代。やめる・やり直すと増やし、古い探索の結果を捨てる */
  const searchIdRef = useRef(0);

  // 画面を閉じたら探索をやめ、出していた合図を消す（加速度の購読は useShakeDetector が止める）
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      clearShake(uid);
    };
  }, [uid]);

  // 位置の許可待ちのあいだに現在地が取れたら、そのまま振れる状態に戻す
  const view: Phase = phase === "needLocation" && location ? "ready" : phase;

  const isCurrent = (id: number) => aliveRef.current && searchIdRef.current === id;

  // 見つかった相手を見せて、つながるかどうかを本人に選んでもらう（相手の同意なしに友達にはしない）
  const connect = async (matches: Shake[], id: number) => {
    const profiles = await fetchProfiles(matches.map((m) => m.uid)).catch(() => []);
    if (!isCurrent(id)) return;
    setCandidates(
      matches.map((m) => {
        const p = profiles.find((x) => x.uid === m.uid);
        return { uid: m.uid, name: p?.displayName ?? m.name, iconURL: p?.iconURL ?? null };
      })
    );
    setPhase("confirm");
    haptic.success();
  };

  // 「つながる」を押したら合図に承認を書き、相手も承認したら友達になる（ルールで両方の承認を確かめる）
  const accept = async () => {
    const id = searchIdRef.current;
    setPhase("connecting");
    const alreadyAll = candidates.every((p) => friendIdsRef.current.has(p.uid));
    try {
      await acceptShakePartners(
        uid,
        candidates.map((c) => c.uid)
      );
    } catch (error) {
      console.warn("ふるふるの承認を送れませんでした", error);
    }
    const connected = new Set<string>();
    const deadline = Date.now() + CONSENT_TIMEOUT_MS;
    while (Date.now() < deadline && connected.size < candidates.length) {
      if (!isCurrent(id)) return;
      for (const c of candidates) {
        if (connected.has(c.uid)) continue;
        const result = await connectByShake(uid, c.uid).catch(() => "waiting" as const);
        if (result === "connected") connected.add(c.uid);
      }
      if (connected.size < candidates.length) await wait(POLL_INTERVAL_MS);
    }
    if (!isCurrent(id)) return;
    const joined = candidates.filter((c) => connected.has(c.uid));
    if (joined.length === 0) {
      setPhase("declined");
      haptic.warning();
      return;
    }
    setPartners(joined);
    setFriendNote(alreadyAll ? "すでに友達です" : "友達になりました！");
    setPhase("found");
    haptic.success();
  };

  const startSearch = async () => {
    haptic.medium();
    const loc = locationRef.current;
    if (!loc) {
      setPhase("needLocation");
      if (locationStatus !== "granted") requestPermission();
      return;
    }
    const id = searchIdRef.current + 1;
    searchIdRef.current = id;
    setCandidates([]);
    setPartners([]);
    setFriendNote(null);
    setPhase("searching");

    const me: Shake = {
      uid,
      name: profile.displayName,
      latitude: loc.latitude,
      longitude: loc.longitude,
      atMs: Date.now(),
    };
    try {
      await publishShake(uid, profile.displayName, loc);
    } catch (error) {
      console.warn("ふるふるの合図を出せませんでした", error);
      if (!isCurrent(id)) return;
      setPhase("ready");
      Alert.alert("ふるふるできませんでした", "通信状況を確認して、もう一度お試しください。");
      return;
    }

    const deadline = Date.now() + SEARCH_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (!isCurrent(id)) return;
      try {
        const shakes = await fetchShakesNear(loc);
        const matches = matchShakes(me, shakes, { blocked: blockedRef.current });
        if (matches.length > 0) {
          await connect(matches.slice(0, MEMORY_MAX_MEMBERS - 1), id);
          return;
        }
      } catch (error) {
        console.warn("ふるふるの相手を探せませんでした", error);
      }
      await wait(POLL_INTERVAL_MS);
    }
    if (!isCurrent(id)) return;
    setPhase("notFound");
    haptic.warning();
  };

  const stopSearch = () => {
    searchIdRef.current += 1;
    setPhase("ready");
  };

  useShakeDetector(view === "ready" || view === "notFound" || view === "declined", startSearch);

  const savePhoto = (members: Partner[]) =>
    run(async () => {
      const loc = locationRef.current;
      if (!loc) throw new Error("現在地がわからないため、思い出を保存できませんでした。");
      const image = await pickImage("camera");
      if (!image) return;
      await createMemory({
        ownerId: uid,
        members: [{ uid, name: profile.displayName }, ...members.map((m) => ({ uid: m.uid, name: m.name }))],
        image,
        location: loc,
        placeName: (areaName ?? "").slice(0, 80),
        takenAt: new Date(),
      });
      if (!aliveRef.current) return;
      setPhase("done");
      haptic.success();
    }, "思い出を保存できませんでした");

  // 保存できたことを少し見せてから閉じる
  useEffect(() => {
    if (phase !== "done") return;
    const timer = setTimeout(() => {
      if (router.canGoBack()) router.back();
    }, CLOSE_AFTER_DONE_MS);
    return () => clearTimeout(timer);
  }, [phase, router]);

  const partnerNames = partners.map((p) => p.name).join("・");
  const candidateNames = candidates.map((p) => p.name).join("・");

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.brand}>ふるふる</Text>
        <HeaderButton icon="close" accessibilityLabel="閉じる" onPress={() => router.back()} />
      </View>

      <View style={styles.center}>
        {view === "found" ? (
          <Animated.View key="found" entering={enterFade()} style={styles.stage}>
            <View style={styles.pair}>
              <Animated.View entering={enterPop(60)}>
                <Avatar uri={profile.iconURL} name={profile.displayName} size={84} ring />
              </Animated.View>
              <Animated.View entering={enterPop(160)} style={styles.link}>
                <Ionicons name="link" size={20} color={colors.white} />
              </Animated.View>
              {partners.slice(0, 3).map((p, i) => (
                <Animated.View key={p.uid} entering={enterPop(240 + i * 80)} style={i > 0 && styles.overlap}>
                  <Avatar uri={p.iconURL} name={p.name} size={84} ring />
                </Animated.View>
              ))}
            </View>
            <Animated.Text entering={enterUp(2)} style={styles.title}>
              {partnerNames}さんと{"\n"}つながりました！
            </Animated.Text>
            {friendNote ? (
              <Animated.View entering={enterUp(3)} style={styles.notePill}>
                <Ionicons name="people" size={14} color={colors.primary} />
                <Text style={styles.noteText}>{friendNote}</Text>
              </Animated.View>
            ) : null}
            <Animated.Text entering={enterUp(4)} style={styles.message}>
              一緒に写真を撮って、今日の思い出を地図に残そう
            </Animated.Text>
          </Animated.View>
        ) : view === "confirm" || view === "connecting" ? (
          <Animated.View key="confirm" entering={enterFade()} style={styles.stage}>
            <View style={styles.pair}>
              {candidates.slice(0, 3).map((p, i) => (
                <Animated.View key={p.uid} entering={enterPop(60 + i * 80)} style={i > 0 && styles.overlap}>
                  <Avatar uri={p.iconURL} name={p.name} size={84} ring />
                </Animated.View>
              ))}
            </View>
            <Animated.Text entering={enterUp(2)} style={styles.title}>
              {candidateNames}さんが{"\n"}見つかりました
            </Animated.Text>
            <Animated.Text entering={enterUp(3)} style={styles.message}>
              {view === "connecting"
                ? "相手が「つながる」を押すのを待っています…"
                : "お互いに「つながる」を押すと友達になれます。知らない人ならやめておこう"}
            </Animated.Text>
          </Animated.View>
        ) : view === "done" ? (
          <Animated.View key="done" entering={enterFade()} style={styles.stage}>
            <Animated.View entering={enterPop(80)}>
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.doneIcon}>
                <Ionicons name="checkmark" size={56} color={colors.white} />
              </LinearGradient>
            </Animated.View>
            <Text style={styles.title}>思い出を地図に残しました</Text>
            <Text style={styles.message}>マイページの「ふるふる記録」からも見られます</Text>
          </Animated.View>
        ) : (
          <View style={styles.stage}>
            <View style={styles.handArea}>
              {view === "searching" ? <ShakeRipple size={HAND} /> : null}
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.hand, glow(colors.primary)]}
              >
                <Ionicons name="hand-left" size={72} color={colors.white} />
              </LinearGradient>
            </View>
            <Animated.View key={view} entering={enterFade()} style={styles.texts}>
              {view === "searching" ? (
                <>
                  <Text style={styles.title}>近くの友達を探しています…</Text>
                  <Text style={styles.message}>そのまま少し待ってね</Text>
                </>
              ) : view === "notFound" ? (
                <>
                  <Text style={styles.title}>見つかりませんでした</Text>
                  <Text style={styles.message}>相手と同時に振ってみてね</Text>
                </>
              ) : view === "declined" ? (
                <>
                  <Text style={styles.title}>つながれませんでした</Text>
                  <Text style={styles.message}>相手も「つながる」を押すと友達になれます。もう一度振ってみてね</Text>
                </>
              ) : view === "needLocation" ? (
                <>
                  <Text style={styles.title}>現在地が必要です</Text>
                  <Text style={styles.message}>
                    {locationStatus === "granted" || locationStatus === "checking"
                      ? "現在地を確認しています…"
                      : "近くで振った人を見つけるために、位置情報の利用を許可してください"}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.title}>スマホを振ってね</Text>
                  <Text style={styles.message}>近くの友達と同時にスマホを振ってね</Text>
                </>
              )}
            </Animated.View>
          </View>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]}>
        {view === "found" ? (
          <>
            <Button title="写真を撮る" icon="camera" loading={saving} onPress={() => savePhoto(partners)} />
            <Button title="閉じる" variant="secondary" disabled={saving} onPress={() => router.back()} />
          </>
        ) : view === "confirm" ? (
          <>
            <Button title="つながる" icon="link" onPress={accept} />
            <Button title="やめる" variant="secondary" onPress={stopSearch} />
          </>
        ) : view === "connecting" ? (
          <Button title="やめる" variant="secondary" onPress={stopSearch} />
        ) : view === "done" ? null : view === "searching" ? (
          <Button title="やめる" variant="secondary" onPress={stopSearch} />
        ) : view === "needLocation" ? (
          locationStatus === "granted" || locationStatus === "checking" ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Button title="位置情報を許可する" icon="location" onPress={() => requestPermission()} />
          )
        ) : (
          <>
            {view === "notFound" || view === "declined" ? (
              <Button title="もう一度さがす" icon="refresh" onPress={startSearch} />
            ) : null}
            <Button
              title="1人で思い出を残す"
              icon="camera-outline"
              variant="secondary"
              loading={saving}
              onPress={() => savePhoto([])}
            />
            {/* シミュレーターなど、振れない環境での確認用 */}
            <PressableScale
              onPress={startSearch}
              haptic="select"
              style={styles.simulate}
              accessibilityRole="button"
              accessibilityLabel="振ったことにする"
            >
              <Ionicons name="phone-portrait-outline" size={13} color={colors.textMuted} />
              <Text style={styles.simulateText}>振ったことにする</Text>
            </PressableScale>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
  },
  brand: { fontSize: fontSize.xl, fontWeight: "900", color: colors.text, letterSpacing: -0.3 },
  center: { flex: 1, justifyContent: "center", paddingHorizontal: spacing.xl },
  stage: { alignItems: "center", gap: spacing.lg },
  handArea: { width: HAND * 2.2, height: HAND * 2.2, alignItems: "center", justifyContent: "center" },
  hand: {
    width: HAND,
    height: HAND,
    borderRadius: HAND / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  texts: { alignItems: "center", gap: spacing.sm },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: "900",
    color: colors.text,
    textAlign: "center",
    letterSpacing: -0.3,
    lineHeight: 34,
  },
  message: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  pair: { flexDirection: "row", alignItems: "center" },
  link: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginHorizontal: -6,
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.surface,
    ...elevation.sm,
  },
  overlap: { marginLeft: -20 },
  notePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  noteText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.primaryDeep },
  doneIcon: { width: 112, height: 112, borderRadius: 56, alignItems: "center", justifyContent: "center" },
  bottom: { paddingHorizontal: spacing.xl, gap: spacing.md, minHeight: 120, justifyContent: "flex-end" },
  simulate: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  simulateText: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "700" },
});
