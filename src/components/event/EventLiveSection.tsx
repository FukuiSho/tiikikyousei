import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Linking, Platform, StyleSheet, Switch, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useCurrentLocation } from "../../contexts/LocationContext";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useHeading, useLiveLocations, useShareLiveLocation, useWalkingRoute } from "../../hooks/useEventDetail";
import { useClock } from "../../hooks/useMapFeeds";
import { LIVE_LOCATION_INTERVAL_MS } from "../../lib/constants";
import {
  botPosition,
  DEMO_FAST_FORWARD,
  DEMO_WALK_MPS,
  demoCycleMs,
  hashSeed,
  scatterAround,
  walkedDistance,
} from "../../lib/demoBots";
import { DETOUR_FACTOR, etaFromStraight, etaMinutes, formatEta, isArrived, WALK_METERS_PER_MIN } from "../../lib/eta";
import { distanceMeters, formatDistance, LatLng } from "../../lib/geo";
import type { CommunityEvent, Participant } from "../../lib/models";
import { bearing, nextTurn, pathLength, pointAlong, projectOnPath, slicePath, turnLabel } from "../../lib/route";
import { enterDown, enterUp, haptic } from "../../motion";
import { clearLiveLocation, resetDemo } from "../../services/events";
import { fetchWalkingRoute, ROUTE_ATTRIBUTION } from "../../services/routing";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Button } from "../Button";
import { PressableScale } from "../ui/PressableScale";
import { ArrivalOverlay } from "./ArrivalOverlay";
import { LiveMap, type MapPerson } from "./LiveMap";
import { NavCard } from "./NavCard";
import { type EtaRow, ParticipantEtaList } from "./ParticipantEtaList";

/** 「デモで歩く」の間は、仮の位置をこの間隔で送る（ほかの参加者の画面でも動いて見えるように） */
const DEMO_SHARE_INTERVAL_MS = 5000;
/** 画面を開いた直後は、すでに着いている人の通知を出さない（読み込みが終わっただけなので） */
const NOTICE_GRACE_MS = 3000;
/** これより長く更新のない参加者の位置は古いとみなす（送る間隔の30秒より十分長く） */
const LIVE_STALE_MS = 5 * 60 * 1000;

/** 「デモで歩く」の状態。速さを切り替えても位置が飛ばないよう、基準の時刻と道のりを持つ */
type Walk = {
  path: LatLng[];
  straight: boolean;
  sinceMs: number;
  baseAlong: number;
  fast: boolean;
};

type MyNav = {
  position: LatLng | null;
  path: LatLng[] | null;
  along: number;
  /** 目的地までの残りの道のり */
  remaining: number | null;
  metersPerMin: number;
  arrived: boolean;
  straight: boolean;
};

type Person = EtaRow & { position: LatLng | null; eta: number };

const walkSpeed = (fast: boolean) => DEMO_WALK_MPS * (fast ? DEMO_FAST_FORWARD : 1);

/** 経路の先頭から、いまの時刻を基準に歩き始める（早送りで始める） */
const beginWalk = (path: LatLng[], straight: boolean): Walk => ({
  path,
  straight,
  sinceMs: Date.now(),
  baseAlong: 0,
  fast: true,
});

/** 速さを切り替える。切り替えた瞬間までに進んだ道のりを基準にし直して、位置が飛ばないようにする */
const changeWalkSpeed = (walk: Walk, fast: boolean): Walk => {
  if (walk.fast === fast) return walk;
  const t = Date.now();
  return {
    ...walk,
    sinceMs: t,
    baseAlong: walkedDistance(walk.baseAlong, walk.sinceMs, t, walkSpeed(walk.fast), pathLength(walk.path)),
    fast,
  };
};

/** 地図アプリの徒歩ナビの URL（iOS は Apple のマップ、それ以外は Google マップ） */
const mapsUrl = ({ latitude, longitude }: LatLng) =>
  Platform.OS === "ios"
    ? `http://maps.apple.com/?daddr=${latitude},${longitude}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;

/** 並び順: 到着した人 → 到着予想が早い人 → 位置が分からない人 */
const sortKey = (p: Person) => (p.arrived ? -1 : p.position === null ? Number.POSITIVE_INFINITY : p.eta);

/**
 * 開催中（開始 30 分前〜終了）の参加者・主催者向けの画面: みんなの現在地の地図、自分のナビ、
 * 参加者の到着予想、デモで歩く、到着の演出。位置の共有もここで行う（この画面を離れたら止めて消す）。
 */
export function EventLiveSection({
  event,
  participants,
  uid,
  myName,
  isParticipant,
  isOrganizer,
  onMapTouch,
  onArrivalNotice,
}: {
  event: CommunityEvent;
  participants: Participant[];
  uid: string;
  myName: string;
  isParticipant: boolean;
  isOrganizer: boolean;
  onMapTouch: (touching: boolean) => void;
  /** 「〇〇さんが到着しました」を画面に出す */
  onArrivalNotice: (text: string) => void;
}) {
  const { location, status: locationStatus, requestPermission } = useCurrentLocation();
  // デモ参加者・デモで歩く自分の位置を 1 秒ごとに進める
  const now = useClock(1000);
  const nowMs = now.getTime();
  const { busy, run } = useAsyncAction();
  const demo = event.demo;
  const destination = useMemo(
    () => ({ latitude: event.latitude, longitude: event.longitude }),
    [event.latitude, event.longitude]
  );

  const [sharing, setSharing] = useState(true);
  const [follow, setFollow] = useState(false);
  const [walk, setWalk] = useState<Walk | null>(null);
  const [preparingWalk, setPreparingWalk] = useState(false);
  const [arrivalClosed, setArrivalClosed] = useState(false);
  const walking = walk !== null;

  // 本物の現在地からの経路（経路から外れたら取り直す）
  const straightToDest = location ? distanceMeters(location, destination) : null;
  const realArrived = straightToDest !== null && isArrived(straightToDest);
  const realRoute = useWalkingRoute(location, destination, !walking, { reroute: !realArrived, key: "real" });

  const my: MyNav = (() => {
    if (walk) {
      const total = pathLength(walk.path);
      const along = walkedDistance(walk.baseAlong, walk.sinceMs, nowMs, walkSpeed(walk.fast), total);
      const remaining = Math.max(0, total - along);
      return {
        position: pointAlong(walk.path, along),
        path: walk.path,
        along,
        remaining,
        metersPerMin: walkSpeed(walk.fast) * 60,
        arrived: isArrived(remaining),
        straight: walk.straight,
      };
    }
    if (!location || straightToDest === null) {
      return { position: null, path: null, along: 0, remaining: null, metersPerMin: WALK_METERS_PER_MIN, arrived: false, straight: false };
    }
    if (!realRoute) {
      return {
        position: location,
        path: null,
        along: 0,
        remaining: straightToDest * DETOUR_FACTOR,
        metersPerMin: WALK_METERS_PER_MIN,
        arrived: realArrived,
        straight: false,
      };
    }
    const projection = projectOnPath(realRoute.path, location);
    return {
      position: location,
      path: realRoute.path,
      along: projection.along,
      remaining: Math.max(0, pathLength(realRoute.path) - projection.along),
      metersPerMin: WALK_METERS_PER_MIN,
      arrived: realArrived,
      straight: realRoute.source === "straight",
    };
  })();

  const turn = my.path && !my.arrived ? nextTurn(my.path, my.along) : null;
  const heading = useHeading(my.position !== null && !my.arrived);
  const target = turn?.point ?? destination;
  const arrowDeg = my.position ? bearing(my.position, target) - (heading ?? 0) : null;
  const myEta = my.arrived || my.remaining === null ? 0 : etaMinutes(my.remaining, my.metersPerMin);

  // 位置の共有（デモで歩いている間は仮の位置を短い間隔で）
  useShareLiveLocation(
    event.id,
    uid,
    walking ? my.position : location,
    sharing && isParticipant,
    walking ? DEMO_SHARE_INTERVAL_MS : LIVE_LOCATION_INTERVAL_MS
  );
  const lives = useLiveLocations(event.id, true);

  // デモ参加者の位置は時刻だけで決まる（全員の端末で同じ位置に見える）
  const cycleMs = useMemo(() => (demo ? demoCycleMs(demo.bots) : 0), [demo]);
  const demoStartedAt = demo?.startedAt ?? event.createdAt ?? event.startAt;

  const people: Person[] = [];
  people.push({
    id: uid,
    name: `${myName}（あなた）`,
    kind: "me",
    position: my.position,
    arrived: my.arrived,
    distance: my.arrived ? 0 : my.remaining,
    eta: myEta,
    status: my.arrived ? "到着" : my.position ? formatEta(now, myEta) : "現在地を取得中",
  });
  const livesByUid = new Map(lives.map((l) => [l.uid, l]));
  for (const p of participants) {
    if (p.uid === uid) continue;
    const live = livesByUid.get(p.uid);
    // アプリが強制終了すると最後の位置が消えずに残るため、しばらく更新のない位置は出さない
    if (!live || !live.updatedAt || now.getTime() - live.updatedAt.getTime() > LIVE_STALE_MS) {
      people.push({ id: p.uid, name: p.name, kind: "member", position: null, arrived: false, distance: null, eta: 0, status: "位置共有なし" });
      continue;
    }
    const straight = distanceMeters(live, destination);
    const arrived = isArrived(straight);
    const eta = arrived ? 0 : etaFromStraight(straight);
    people.push({
      id: p.uid,
      name: p.name,
      kind: "member",
      position: { latitude: live.latitude, longitude: live.longitude },
      arrived,
      distance: straight,
      eta,
      status: arrived ? "到着" : formatEta(now, eta),
    });
  }
  demo?.bots.forEach((bot, i) => {
    const state = botPosition(bot, demoStartedAt, nowMs, cycleMs);
    const eta = state.arrived ? 0 : etaMinutes(state.remaining, bot.speed * 60);
    people.push({
      id: `demo-bot-${i}`,
      name: bot.name,
      kind: "bot",
      position: state.position,
      arrived: state.arrived,
      distance: state.remaining,
      eta,
      status: state.arrived ? "到着" : formatEta(now, eta),
    });
  });
  people.sort((a, b) => sortKey(a) - sortKey(b) || a.name.localeCompare(b.name, "ja"));

  const mapPeople: MapPerson[] = people.flatMap((p) =>
    p.position ? [{ id: p.id, name: p.name, kind: p.kind, position: p.position, status: p.status, arrived: p.arrived }] : []
  );
  const earlier = people.filter((p) => p.arrived && p.kind !== "me").map((p) => p.name);

  // 誰かが新しく到着したら短い通知を出す（前回の到着者と比べる）
  const arrivedKey = people
    .filter((p) => p.arrived && p.kind !== "me")
    .map((p) => `${p.id}\t${p.name}`)
    .sort()
    .join("\n");
  const previousArrived = useRef<Set<string> | null>(null);
  const mountedAt = useRef<number | null>(null);
  useEffect(() => {
    const entries = arrivedKey ? arrivedKey.split("\n").map((e) => e.split("\t")) : [];
    const previous = previousArrived.current;
    previousArrived.current = new Set(entries.map(([id]) => id));
    if (mountedAt.current === null) mountedAt.current = Date.now();
    if (!previous || Date.now() - mountedAt.current < NOTICE_GRACE_MS) return;
    const fresh = entries.filter(([id]) => !previous.has(id)).map(([, name]) => name);
    if (fresh.length === 0) return;
    haptic.tap();
    onArrivalNotice(`${fresh.join("さん・")}さんが到着しました`);
  }, [arrivedKey, onArrivalNotice]);

  // 自分が着いたら触覚で知らせる
  useEffect(() => {
    if (my.arrived) haptic.success();
  }, [my.arrived]);

  const startWalk = async () => {
    if (preparingWalk) return;
    haptic.medium();
    setPreparingWalk(true);
    // 目的地から約 600m 離れた、人ごとに違う出発点から歩く
    const [start] = scatterAround(destination, 1, hashSeed(`${uid}:${event.id}`), 560, 640);
    const route = await fetchWalkingRoute(start, destination);
    setPreparingWalk(false);
    setArrivalClosed(false);
    setFollow(true);
    setWalk(beginWalk(route.path, route.source === "straight"));
  };

  const setFast = (fast: boolean) => {
    haptic.select();
    if (walk) setWalk(changeWalkSpeed(walk, fast));
  };

  const stopWalk = () => {
    haptic.select();
    setWalk(null);
    setArrivalClosed(false);
  };

  const toggleSharing = (on: boolean) => {
    haptic.select();
    setSharing(on);
    if (!on) clearLiveLocation(event.id, uid);
  };

  const openMaps = () => {
    Linking.openURL(mapsUrl(destination)).catch(() =>
      Alert.alert("マップアプリを開けませんでした", "マップアプリが入っているか確認してください。")
    );
  };

  const replayDemo = async () => {
    const ok = await run(() => resetDemo(event.id), "デモを最初から再生できませんでした");
    if (ok) haptic.success();
  };

  const notice = my.position
    ? null
    : locationStatus === "denied" || locationStatus === "unavailable"
      ? demo
        ? "位置情報がオフのため、ナビを使えません。下の「デモで歩く」なら位置情報なしで体験できます。"
        : "位置情報がオフのため、ナビを使えません。"
      : "現在地を取得しています…";

  const shareText = !isParticipant
    ? "参加者になると共有できます"
    : !sharing
      ? "共有していません"
      : walking
        ? `デモの位置を共有中（${DEMO_SHARE_INTERVAL_MS / 1000}秒ごと）`
        : location
          ? `共有中（${Math.round(LIVE_LOCATION_INTERVAL_MS / 1000)}秒ごと・この画面を開いている間）`
          : "現在地を取得しています…";

  return (
    <View style={styles.section}>
      <Animated.View entering={enterDown()} style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.sectionTitle}>みんなの現在地</Text>
          {walking ? (
            <View style={styles.demoBadge}>
              <Ionicons name="walk" size={12} color={colors.white} />
              <Text style={styles.demoBadgeText}>デモで歩行中</Text>
            </View>
          ) : null}
        </View>
        <LiveMap
          destination={destination}
          title={event.placeName || "目的地"}
          people={mapPeople}
          me={my.position}
          route={my.path ? slicePath(my.path, my.along) : null}
          follow={follow}
          onFollowChange={setFollow}
          onTouch={onMapTouch}
        />
        <View style={styles.mapFoot}>
          {demo ? <Text style={styles.small}>「（デモ）」の人は自動で目的地へ向かいます（3倍速）</Text> : <View />}
          <Text style={styles.attribution}>{ROUTE_ATTRIBUTION}</Text>
        </View>
      </Animated.View>

      <Animated.View entering={enterUp(1)}>
        <NavCard
          remainingText={my.remaining !== null ? formatDistance(my.remaining) : null}
          etaText={formatEta(now, myEta)}
          turnText={turn ? turnLabel(turn) : null}
          turnDirection={turn?.direction ?? null}
          arrowDeg={arrowDeg}
          headingAvailable={heading !== null}
          notice={notice}
          arrived={my.arrived}
          straight={my.straight}
          onOpenMaps={openMaps}
        >
          {!my.position && locationStatus === "denied" && !walking ? (
            <Button title="位置情報を許可する" icon="location-outline" variant="ghost" onPress={requestPermission} />
          ) : null}
          {demo ? (
            walk ? (
              <View style={styles.walkBox}>
                <Text style={styles.walkTitle}>デモで歩いています</Text>
                <View style={styles.speedRow} accessibilityRole="radiogroup">
                  {[false, true].map((fast) => {
                    const on = walk.fast === fast;
                    return (
                      <PressableScale
                        key={String(fast)}
                        onPress={() => setFast(fast)}
                        haptic={false}
                        style={[styles.speedChip, on && styles.speedChipOn]}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                      >
                        <Ionicons
                          name={fast ? "play-forward" : "walk"}
                          size={14}
                          color={on ? colors.white : colors.textSecondary}
                        />
                        <Text style={[styles.speedText, on && styles.speedTextOn]}>
                          {fast ? `早送り×${DEMO_FAST_FORWARD}` : "等速"}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
                <Button title="デモを終えて本物の位置に戻す" icon="stop-circle-outline" variant="secondary" onPress={stopWalk} />
              </View>
            ) : (
              <View style={styles.walkBox}>
                <Text style={styles.small}>
                  目的地から約600m離れた場所から、経路に沿って歩く体験ができます。あなたの位置はほかの参加者の画面でも動いて見えます。
                </Text>
                <Button title="デモで歩く" icon="walk" onPress={startWalk} loading={preparingWalk} />
              </View>
            )
          ) : null}
        </NavCard>
      </Animated.View>

      <Animated.View entering={enterUp(2)} style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.sectionTitle}>参加者の到着予想</Text>
          <Text style={styles.small}>{people.filter((p) => p.arrived).length}人が到着</Text>
        </View>
        <ParticipantEtaList rows={people} />
      </Animated.View>

      <Animated.View entering={enterUp(3)} style={[styles.card, styles.shareRow]}>
        <View style={styles.flex}>
          <Text style={styles.shareLabel}>現在地を参加者に共有</Text>
          <Text style={styles.small}>{shareText}</Text>
        </View>
        <Switch
          value={sharing && isParticipant}
          onValueChange={toggleSharing}
          disabled={!isParticipant}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.white}
          accessibilityLabel="現在地を参加者に共有"
        />
      </Animated.View>

      {isOrganizer && demo ? (
        <Animated.View entering={enterUp(4)}>
          <Button title="デモを最初から再生" icon="refresh" variant="secondary" onPress={replayDemo} loading={busy} />
        </Animated.View>
      ) : null}

      <ArrivalOverlay visible={my.arrived && !arrivalClosed} earlier={earlier} onClose={() => setArrivalClosed(true)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.lg },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  sectionTitle: { fontSize: fontSize.md, fontWeight: "900", color: colors.text },
  small: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "600", lineHeight: 16 },
  mapFoot: { gap: 2 },
  attribution: { fontSize: fontSize.xs - 1, color: colors.textMuted, textAlign: "right" },
  demoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  demoBadgeText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.white },
  walkBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  walkTitle: { fontSize: fontSize.sm + 1, fontWeight: "900", color: colors.text },
  speedRow: { flexDirection: "row", gap: spacing.sm },
  speedChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  speedChipOn: { backgroundColor: colors.accent },
  speedText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary },
  speedTextOn: { color: colors.white },
  shareRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  shareLabel: { fontSize: fontSize.sm + 1, fontWeight: "800", color: colors.text },
});
