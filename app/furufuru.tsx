import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { CelebrationBackdrop } from "@/src/components/furufuru/CelebrationBackdrop";
import { DemoBadge } from "@/src/components/furufuru/DemoBadge";
import { CelebrationPartner, FurufuruCelebration } from "@/src/components/furufuru/FurufuruCelebration";
import { MemoryPhotoView } from "@/src/components/furufuru/MemoryPhotoView";
import { HeaderButton } from "@/src/components/HeaderButton";
import { ShakeRipple } from "@/src/components/social/ShakeRipple";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAreaName } from "@/src/hooks/useAreaName";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { useFriends } from "@/src/hooks/useFriends";
import { useShakeDetector } from "@/src/hooks/useShakeDetector";
import { formatPolaroidDate } from "@/src/lib/celebration";
import { MEMORY_MAX_MEMBERS } from "@/src/lib/constants";
import { DEMO_PARTNER } from "@/src/lib/demoPartner";
import type { Shake } from "@/src/lib/models";
import { matchShakes } from "@/src/lib/shake";
import { enterFade, enterPop, enterUp, haptic } from "@/src/motion";
import { connectByShake } from "@/src/services/friends";
import { acceptShakePartners, clearShake, createMemory, fetchShakesNear, publishShake } from "@/src/services/furufuru";
import { PickedImage, pickImage } from "@/src/services/images";
import { fetchProfiles } from "@/src/services/users";
import { colors, fontSize, glow, gradients, spacing } from "@/src/theme";

/** 相手を探す時間と、問い合わせの間隔 */
const SEARCH_TIMEOUT_MS = 15_000;
const POLL_INTERVAL_MS = 2_000;
/** 「つながる」を押したあと、相手も押すのを待つ時間 */
const CONSENT_TIMEOUT_MS = 30_000;
/** デモで「探している」「つながっている」を見せる時間 */
const DEMO_SEARCH_MS = 2_000;
const DEMO_CONNECT_MS = 1_500;
const HAND = 148;

type Phase =
  | "ready"
  | "needLocation"
  | "searching"
  /** 見つかった相手を見せて「つながる」か聞いている */
  | "confirm"
  /** 自分は「つながる」を押し、相手も押すのを待っている */
  | "connecting"
  /** 成立した（演出を見せる） */
  | "found"
  | "notFound"
  /** 相手が「つながる」を押さなかった */
  | "declined"
  /** 1 人で思い出を残した */
  | "done";
type Partner = CelebrationPartner;
type MemoryPhoto = { uri: string; takenAt: Date };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** カメラで撮る。カメラが使えない（許可がない・シミュレーターなど）ときは写真の選択に切り替える */
const takeMemoryPhoto = async (): Promise<PickedImage | null> => {
  const permission = await ImagePicker.requestCameraPermissionsAsync().catch(() => null);
  if (!permission?.granted) return pickImage("library");
  try {
    return await pickImage("camera");
  } catch (error) {
    console.warn("カメラを使えなかったため、写真の選択に切り替えます", error);
    return pickImage("library");
  }
};

/**
 * ふるふる: 近くの友達と同時に端末を振ってつながり、写真を思い出として残す。
 * /furufuru?demo=1（または待機画面の「デモで体験する」）では、Firestore に一切書き込まずに
 * デモの相手と成立までの流れと、成立後の演出を体験できる。
 */
export default function FurufuruScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ demo?: string }>();
  const openedAsDemo = params.demo === "1";
  const { uid, profile, blockedUserIds } = useReadySession();
  const { status: locationStatus, location, requestPermission } = useCurrentLocation();
  const areaName = useAreaName(location);
  const { friendIds } = useFriends(uid);
  const { busy: saving, run } = useAsyncAction();
  const [demo, setDemo] = useState(openedAsDemo);
  const [phase, setPhase] = useState<Phase>("ready");
  const [candidates, setCandidates] = useState<Partner[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [alreadyFriends, setAlreadyFriends] = useState(false);
  const [metAt, setMetAt] = useState<Date | null>(null);
  const [memoryPhoto, setMemoryPhoto] = useState<MemoryPhoto | null>(null);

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
  /** 本物の合図を出したか */
  const publishedRef = useRef(false);
  /** デモを使ったか。デモを使ったあとは、本物の合図を出していない限り Firestore に何も書かない */
  const demoUsedRef = useRef(openedAsDemo);

  // 画面を閉じたら探索をやめ、出していた合図を消す（加速度の購読は useShakeDetector が止める）
  useEffect(() => {
    aliveRef.current = true;
    const published = publishedRef;
    const demoUsed = demoUsedRef;
    return () => {
      aliveRef.current = false;
      if (published.current || !demoUsed.current) clearShake(uid);
    };
  }, [uid]);

  // 位置の許可待ちのあいだに現在地が取れたら、そのまま振れる状態に戻す
  const view: Phase = phase === "needLocation" && location ? "ready" : phase;

  const isCurrent = (id: number) => aliveRef.current && searchIdRef.current === id;

  /** 新しい探索を始める（前の探索の結果は捨てる） */
  const beginSearch = () => {
    const id = searchIdRef.current + 1;
    searchIdRef.current = id;
    setCandidates([]);
    setPartners([]);
    setAlreadyFriends(false);
    setMetAt(null);
    setMemoryPhoto(null);
    setPhase("searching");
    return id;
  };

  // 見つかった相手を見せて、つながるかどうかを本人に選んでもらう（相手の同意なしに友達にはしない）
  const connect = async (matches: Shake[], id: number) => {
    const profiles = await fetchProfiles(matches.map((m) => m.uid)).catch(() => []);
    if (!isCurrent(id)) return;
    setCandidates(
      matches.map((m) => {
        const p = profiles.find((x) => x.uid === m.uid);
        return {
          uid: m.uid,
          name: p?.displayName ?? m.name,
          iconURL: p?.iconURL ?? null,
          oneMessage: p?.oneMessage ?? "",
          tags: p?.tags ?? [],
        };
      })
    );
    setPhase("confirm");
    haptic.success();
  };

  /** 成立。触覚と演出は FurufuruCelebration が出会いの瞬間に合わせて出す */
  const celebrate = (joined: Partner[], already: boolean) => {
    setPartners(joined);
    setAlreadyFriends(already);
    setMetAt(new Date());
    setMemoryPhoto(null);
    setPhase("found");
  };

  // 「つながる」を押したら合図に承認を書き、相手も承認したら友達になる（ルールで両方の承認を確かめる）
  const accept = async () => {
    const id = searchIdRef.current;
    setPhase("connecting");
    if (demo) {
      // デモは書き込まずに、つながる様子だけを見せる
      await wait(DEMO_CONNECT_MS);
      if (!isCurrent(id)) return;
      celebrate(candidates, false);
      return;
    }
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
    celebrate(joined, alreadyAll);
  };

  const startSearch = async () => {
    haptic.medium();
    const loc = locationRef.current;
    if (!loc) {
      setPhase("needLocation");
      if (locationStatus !== "granted") requestPermission();
      return;
    }
    const id = beginSearch();

    const me: Shake = {
      uid,
      name: profile.displayName,
      latitude: loc.latitude,
      longitude: loc.longitude,
      atMs: Date.now(),
    };
    try {
      publishedRef.current = true;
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

  // デモ: 少し探す様子を見せてから、デモの相手を候補として出す（位置も通信も使わない）
  const startDemoSearch = async () => {
    haptic.medium();
    const id = beginSearch();
    await wait(DEMO_SEARCH_MS);
    if (!isCurrent(id)) return;
    setCandidates([
      {
        uid: DEMO_PARTNER.uid,
        name: DEMO_PARTNER.name,
        iconURL: DEMO_PARTNER.iconURL,
        oneMessage: DEMO_PARTNER.oneMessage,
        tags: DEMO_PARTNER.tags,
        closedProfile: DEMO_PARTNER.closedProfile,
      },
    ]);
    setPhase("confirm");
    haptic.success();
  };

  const stopSearch = () => {
    searchIdRef.current += 1;
    setPhase("ready");
  };

  const enterDemo = () => {
    searchIdRef.current += 1;
    demoUsedRef.current = true;
    // 本物の合図が残っていると、近くの人に見つかってしまうので消しておく
    if (publishedRef.current) {
      publishedRef.current = false;
      clearShake(uid);
    }
    setDemo(true);
    setPhase("ready");
  };

  const exitDemo = () => {
    searchIdRef.current += 1;
    setDemo(false);
    setPhase("ready");
  };

  useShakeDetector(
    view === "ready" || view === "notFound" || view === "declined",
    demo ? startDemoSearch : startSearch
  );

  const savePhoto = (members: Partner[]) =>
    run(async () => {
      const loc = locationRef.current;
      if (!loc) throw new Error("現在地がわからないため、思い出を保存できませんでした。");
      const image = await takeMemoryPhoto();
      if (!image) return;
      const takenAt = new Date();
      await createMemory({
        ownerId: uid,
        members: [{ uid, name: profile.displayName }, ...members.map((m) => ({ uid: m.uid, name: m.name }))],
        image,
        location: loc,
        placeName: (areaName ?? "").slice(0, 80),
        takenAt,
      });
      if (!aliveRef.current) return;
      setMemoryPhoto({ uri: image.uri, takenAt });
      if (members.length === 0) setPhase("done");
      haptic.success();
    }, "思い出を保存できませんでした");

  // デモの写真は画面で見せるだけで、どこにも保存しない
  const takeDemoPhoto = () =>
    run(async () => {
      const image = await takeMemoryPhoto();
      if (!image || !aliveRef.current) return;
      setMemoryPhoto({ uri: image.uri, takenAt: new Date() });
      haptic.success();
    }, "写真を撮れませんでした");

  const openProfile = (id: string) => {
    // モーダルの上に積むと隠れることがあるので、ふるふるを閉じてからプロフィールを開く
    router.replace({ pathname: "/user/[id]", params: { id } });
  };

  const candidateNames = candidates.map((p) => p.name).join("・");

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.heroWash} style={StyleSheet.absoluteFill} />
      {view === "found" ? <CelebrationBackdrop /> : null}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.brandRow}>
          <Text style={styles.brand}>ふるふる</Text>
          {demo ? <DemoBadge /> : null}
        </View>
        <HeaderButton icon="close" accessibilityLabel="閉じる" onPress={() => router.back()} />
      </View>

      {view === "found" && metAt ? (
        <FurufuruCelebration
          me={{ name: profile.displayName, iconURL: profile.iconURL }}
          partners={partners}
          metAt={metAt}
          areaName={areaName}
          demo={demo}
          alreadyFriends={alreadyFriends}
          photoUri={memoryPhoto?.uri ?? null}
          saving={saving}
          bottomInset={insets.bottom}
          onTakePhoto={() => (demo ? takeDemoPhoto() : savePhoto(partners))}
          onDismissPhoto={() => setMemoryPhoto(null)}
          onOpenProfile={demo ? undefined : openProfile}
          onClose={() => router.back()}
        />
      ) : view === "done" && memoryPhoto ? (
        <MemoryPhotoView
          uri={memoryPhoto.uri}
          caption={[formatPolaroidDate(memoryPhoto.takenAt), areaName].filter(Boolean).join("  ")}
          demo={false}
          bottomInset={insets.bottom}
          onClose={() => router.back()}
          style={styles.flex}
        />
      ) : (
        <>
          <View style={styles.center}>
            {view === "confirm" || view === "connecting" ? (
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
                    : demo
                      ? "お互いに「つながる」を押すと友達になれます（デモなので、実際には友達になりません）"
                      : "お互いに「つながる」を押すと友達になれます。知らない人ならやめておこう"}
                </Animated.Text>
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
                <Animated.View key={`${view}-${demo}`} entering={enterFade()} style={styles.texts}>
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
                  ) : demo ? (
                    <>
                      <Text style={styles.title}>スマホを振ってみよう</Text>
                      <Text style={styles.message}>
                        デモでは、近くにいる「{DEMO_PARTNER.name}」さんが見つかります。友達になったあとまで体験できます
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
            {view === "confirm" ? (
              <>
                <Button title="つながる" icon="link" onPress={accept} />
                <Button title="やめる" variant="secondary" onPress={stopSearch} />
              </>
            ) : view === "connecting" || view === "searching" ? (
              <Button title="やめる" variant="secondary" onPress={stopSearch} />
            ) : view === "needLocation" ? (
              locationStatus === "granted" || locationStatus === "checking" ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Button title="位置情報を許可する" icon="location" onPress={() => requestPermission()} />
              )
            ) : demo ? (
              <>
                {/* 実機で振れない場面でも体験できるように */}
                <Button
                  title="振ったことにする"
                  icon="phone-portrait-outline"
                  variant="secondary"
                  onPress={startDemoSearch}
                />
                {openedAsDemo ? null : (
                  <PressableScale
                    onPress={exitDemo}
                    haptic="select"
                    style={styles.link}
                    accessibilityRole="button"
                    accessibilityLabel="デモをやめる"
                  >
                    <Ionicons name="arrow-undo-outline" size={13} color={colors.textMuted} />
                    <Text style={styles.linkText}>デモをやめる</Text>
                  </PressableScale>
                )}
              </>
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
                <View style={styles.links}>
                  {/* シミュレーターなど、振れない環境での確認用 */}
                  <PressableScale
                    onPress={startSearch}
                    haptic="select"
                    style={styles.link}
                    accessibilityRole="button"
                    accessibilityLabel="振ったことにする"
                  >
                    <Ionicons name="phone-portrait-outline" size={13} color={colors.textMuted} />
                    <Text style={styles.linkText}>振ったことにする</Text>
                  </PressableScale>
                  <PressableScale
                    onPress={enterDemo}
                    haptic="select"
                    style={styles.link}
                    accessibilityRole="button"
                    accessibilityLabel="デモで体験する"
                  >
                    <Ionicons name="sparkles-outline" size={13} color={colors.primary} />
                    <Text style={[styles.linkText, styles.linkAccent]}>デモで体験する</Text>
                  </PressableScale>
                </View>
              </>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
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
  overlap: { marginLeft: -20 },
  bottom: { paddingHorizontal: spacing.xl, gap: spacing.md, minHeight: 120, justifyContent: "flex-end" },
  links: { flexDirection: "row", justifyContent: "center", gap: spacing.sm },
  link: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  linkText: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "700" },
  linkAccent: { color: colors.primary },
});
