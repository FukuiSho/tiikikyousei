import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import { AppState, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { useUserProfile } from "../../hooks/useUserProfile";
import type { Encounter } from "../../lib/models";
import { enterFade, enterPop } from "../../motion";
import { colors, elevation, fontSize, gradients, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { PressableScale } from "../ui/PressableScale";
import { VisitorBubble } from "./VisitorBubble";

/** 部屋に入れる最大人数（多すぎると重なって押しにくい） */
export const ROOM_CAPACITY = 12;

const WALL_RATIO = 0.38;
/** 部屋の白い縁取りの太さ（中の座標は縁の内側から数える） */
const ROOM_BORDER = 4;
const AVATAR = 46;
const LABEL_H = 18;
const UNIT_W = AVATAR + 26;
const UNIT_H = AVATAR + 4 + LABEL_H;
/** 歩く速さ（px/秒）。ゆっくりうろうろする程度 */
const WALK_SPEED = 24;
const STEP_MIN = 40;
const STEP_MAX = 150;
const WALK_EASE = Easing.inOut(Easing.quad);

type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** uid から決まる 0〜1 の値（初めの立ち位置を人ごとにばらけさせる） */
const hash01 = (text: string, salt: number) => {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
};

/** 最初の立ち位置。床を 4×3 のマスに分けて、人ごとに少しずらす */
const initialSpot = (uid: string, index: number, b: Bounds) => {
  const cols = 4;
  const rows = 3;
  const cellW = (b.maxX - b.minX) / cols;
  const cellH = (b.maxY - b.minY) / rows;
  const col = index % cols;
  const row = Math.floor(index / cols) % rows;
  return {
    x: clamp(b.minX + cellW * (col + 0.2 + hash01(uid, 1) * 0.6), b.minX, b.maxX),
    y: clamp(b.minY + cellH * (row + 0.2 + hash01(uid, 2) * 0.6), b.minY, b.maxY),
  };
};

type WalkerProps = {
  encounter: Encounter;
  index: number;
  bounds: Bounds;
  /** 歩いてよいか（画面が見えていない・吹き出しを開いているときは止める） */
  walking: boolean;
  selected: boolean;
  isFriend: boolean;
  isNew: boolean;
  onPress: (centerX: number) => void;
};

/** 部屋の中をゆっくり歩き回る訪問者 */
function WalkingVisitor({ encounter, index, bounds, walking, selected, isFriend, isNew, onPress }: WalkerProps) {
  const profile = useUserProfile(encounter.uid);
  const [start] = useState(() => initialSpot(encounter.uid, index, bounds));
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const { minX, maxX, minY, maxY } = bounds;

  useEffect(() => {
    if (!walking) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const step = () => {
      // 今いる場所から少し離れた地点を選び、距離に応じた時間をかけて歩く → 少し止まる、を繰り返す
      const angle = Math.random() * Math.PI * 2;
      const distance = STEP_MIN + Math.random() * (STEP_MAX - STEP_MIN);
      const tx = clamp(x.get() + Math.cos(angle) * distance, minX, maxX);
      const ty = clamp(y.get() + Math.sin(angle) * distance * 0.6, minY, maxY);
      const travelled = Math.hypot(tx - x.get(), ty - y.get());
      const duration = clamp((travelled / WALK_SPEED) * 1000, 1500, 6500);
      x.set(withTiming(tx, { duration, easing: WALK_EASE }));
      y.set(withTiming(ty, { duration, easing: WALK_EASE }));
      timer = setTimeout(step, duration + 1200 + Math.random() * 2600);
    };
    // 全員が同時に歩き出さないよう、最初の一歩を人ごとにずらす
    timer = setTimeout(step, 300 + Math.random() * 2200);
    return () => {
      if (timer) clearTimeout(timer);
      cancelAnimation(x);
      cancelAnimation(y);
    };
  }, [walking, minX, maxX, minY, maxY, x, y]);

  const style = useAnimatedStyle(() => ({
    // 手前（下）にいる人ほど前に重ねる
    zIndex: Math.round(y.value),
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  // 退会済みのユーザーは部屋に出さない
  if (profile === null) return null;
  const name = profile?.displayName ?? "";

  return (
    <Animated.View style={[styles.unit, style]}>
      <PressableScale
        onPress={() => onPress(x.get() + UNIT_W / 2)}
        scaleTo={0.96}
        style={styles.unitInner}
        accessibilityRole="button"
        accessibilityLabel={`${name || "訪問者"}、${encounter.count}回すれ違い。吹き出しを開く`}
        accessibilityState={{ selected }}
      >
        <Animated.View entering={enterPop(80 + index * 40)} style={styles.avatarWrap}>
          <View style={styles.shadow} />
          <Avatar uri={profile?.iconURL} name={name} size={AVATAR} ring={selected} />
          {isFriend ? (
            <View style={styles.friendBadge}>
              <Ionicons name="people" size={9} color={colors.white} />
            </View>
          ) : null}
          {isNew ? (
            <View style={styles.newBadge}>
              <Text style={styles.newText}>NEW</Text>
            </View>
          ) : null}
        </Animated.View>
        <View style={[styles.nameTag, selected && styles.nameTagSelected]}>
          <Text style={[styles.nameText, selected && styles.nameTextSelected]} numberOfLines={1}>
            {name || "…"}
          </Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** 壁と床、窓や絵などの飾り（画像素材は使わず View とグラデーションで描く） */
function RoomBackdrop({ width, height }: { width: number; height: number }) {
  const wallH = height * WALL_RATIO;
  const floorH = height - wallH;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={gradients.heroWash} style={[styles.wall, { height: wallH }]} />
      <View
        style={[
          styles.window,
          { left: width * 0.1, top: wallH * 0.16, width: width * 0.32, height: wallH * 0.5 },
        ]}
      >
        <LinearGradient colors={gradients.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.windowSky} />
        <View style={styles.windowBarV} />
        <View style={styles.windowBarH} />
      </View>
      <View
        style={[
          styles.frame,
          { right: width * 0.13, top: wallH * 0.24, width: width * 0.18, height: wallH * 0.34 },
        ]}
      >
        <LinearGradient colors={gradients.sunrise} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.frameArt} />
      </View>
      <LinearGradient
        colors={[colors.surfaceMuted, colors.skeleton]}
        style={[styles.floor, { top: wallH, height: floorH }]}
      >
        {[0.22, 0.48, 0.76].map((r) => (
          <View key={r} style={[styles.floorLine, { top: floorH * r }]} />
        ))}
      </LinearGradient>
      <View style={[styles.baseboard, { top: wallH - 5 }]} />
      <View
        style={[
          styles.rug,
          {
            left: width * 0.2,
            width: width * 0.6,
            top: wallH + floorH * 0.38,
            height: floorH * 0.36,
          },
        ]}
      />
      <View style={[styles.plant, { right: width * 0.04, top: wallH - 44 }]}>
        <View style={[styles.leaf, styles.leafA]} />
        <View style={[styles.leaf, styles.leafB]} />
        <View style={styles.pot} />
      </View>
    </View>
  );
}

type EmptyInfo = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionTitle?: string;
  onAction?: () => void;
};

type Props = {
  /** 部屋に出す人（最近の順。ROOM_CAPACITY 人まで） */
  visitors: readonly Encounter[];
  friendIds: ReadonlySet<string>;
  newUids?: ReadonlySet<string>;
  /** 画面が見えているか（見えていないときは歩かせない） */
  active: boolean;
  /** 誰もいないときの案内 */
  empty: EmptyInfo;
  onOpenProfile: (uid: string) => void;
};

/** 画面が前面にあるか（アプリを閉じている間は動きを止める） */
const useAppActive = () => {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => subscription.remove();
  }, []);
  return active;
};

/** すれ違い訪問者の部屋。押した人の吹き出しを部屋の下に出す */
export function EncounterRoom({ visitors, friendIds, newUids, active, empty, onOpenProfile }: Props) {
  const reduceMotion = useReducedMotion();
  const appActive = useAppActive();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [selection, setSelection] = useState<{ uid: string; anchorX: number } | null>(null);

  const selected = selection ? (visitors.find((v) => v.uid === selection.uid) ?? null) : null;
  const canWalk = active && appActive && !reduceMotion;

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width - ROOM_BORDER * 2;
    const height = e.nativeEvent.layout.height - ROOM_BORDER * 2;
    setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  };

  const bounds: Bounds | null = size
    ? {
        minX: 6,
        maxX: Math.max(6, size.width - UNIT_W - 6),
        minY: size.height * WALL_RATIO - AVATAR * 0.55,
        maxY: Math.max(size.height * WALL_RATIO, size.height - UNIT_H - 8),
      }
    : null;

  return (
    <View style={styles.container}>
      <View style={styles.room} onLayout={onLayout}>
        {size && bounds ? (
          <>
            <RoomBackdrop width={size.width} height={size.height} />
            {/* 床を押すと吹き出しを閉じる */}
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setSelection(null)}
              accessible={false}
              disabled={!selection}
            />
            {visitors.map((encounter, index) => (
              <WalkingVisitor
                key={encounter.uid}
                encounter={encounter}
                index={index}
                bounds={bounds}
                walking={canWalk && selected?.uid !== encounter.uid}
                selected={selected?.uid === encounter.uid}
                isFriend={friendIds.has(encounter.uid)}
                isNew={newUids?.has(encounter.uid) ?? false}
                onPress={(centerX) =>
                  setSelection((prev) =>
                    prev?.uid === encounter.uid
                      ? null
                      : { uid: encounter.uid, anchorX: clamp(centerX + ROOM_BORDER, spacing.xl, size.width - spacing.xl) }
                  )
                }
              />
            ))}
            {visitors.length === 0 ? (
              <Animated.View
                entering={enterFade(120)}
                pointerEvents="box-none"
                style={[styles.emptyWrap, { top: size.height * WALL_RATIO * 0.55 }]}
              >
                <View style={styles.emptyCard}>
                  <View style={styles.emptyIcon}>
                    <Ionicons name={empty.icon} size={20} color={colors.primary} />
                  </View>
                  <Text style={styles.emptyTitle}>{empty.title}</Text>
                  <Text style={styles.emptyMessage}>{empty.message}</Text>
                  {empty.actionTitle && empty.onAction ? (
                    <Button title={empty.actionTitle} onPress={empty.onAction} compact />
                  ) : null}
                </View>
              </Animated.View>
            ) : null}
          </>
        ) : null}
      </View>
      {selected && selection ? (
        <VisitorBubble
          key={selected.uid}
          encounter={selected}
          isFriend={friendIds.has(selected.uid)}
          anchorX={selection.anchorX}
          onClose={() => setSelection(null)}
          onOpenProfile={() => onOpenProfile(selected.uid)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  room: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.xxl,
    overflow: "hidden",
    backgroundColor: colors.surfaceMuted,
    borderWidth: ROOM_BORDER,
    borderColor: colors.surface,
    ...elevation.sm,
  },
  wall: { position: "absolute", top: 0, left: 0, right: 0 },
  window: {
    position: "absolute",
    borderRadius: radius.md,
    borderWidth: 4,
    borderColor: colors.surface,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  windowSky: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, opacity: 0.35 },
  windowBarV: { position: "absolute", top: 0, bottom: 0, left: "50%", width: 3, marginLeft: -1.5, backgroundColor: colors.surface },
  windowBarH: { position: "absolute", left: 0, right: 0, top: "50%", height: 3, marginTop: -1.5, backgroundColor: colors.surface },
  frame: {
    position: "absolute",
    borderRadius: radius.sm,
    borderWidth: 4,
    borderColor: colors.surface,
    overflow: "hidden",
    backgroundColor: colors.surface,
    ...elevation.sm,
  },
  frameArt: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, opacity: 0.55 },
  floor: { position: "absolute", left: 0, right: 0 },
  floorLine: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.hairline },
  baseboard: { position: "absolute", left: 0, right: 0, height: 5, backgroundColor: colors.border },
  rug: {
    position: "absolute",
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 3,
    borderColor: colors.surface,
  },
  plant: { position: "absolute", width: 40, height: 56, alignItems: "center" },
  leaf: { position: "absolute", borderRadius: radius.pill },
  leafA: { width: 26, height: 30, top: 0, left: 2, backgroundColor: colors.primary },
  leafB: { width: 22, height: 26, top: 8, right: 2, backgroundColor: colors.primaryPressed },
  pot: {
    position: "absolute",
    bottom: 0,
    width: 26,
    height: 22,
    borderBottomLeftRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: colors.accent,
  },

  unit: { position: "absolute", top: 0, left: 0, width: UNIT_W, height: UNIT_H },
  unitInner: { flex: 1, alignItems: "center", gap: 4 },
  avatarWrap: { width: AVATAR, height: AVATAR, alignItems: "center" },
  shadow: {
    position: "absolute",
    bottom: -4,
    width: AVATAR * 0.7,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.hairline,
  },
  friendBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  newBadge: {
    position: "absolute",
    top: -6,
    right: -10,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  newText: { fontSize: 9, fontWeight: "900", color: colors.white, letterSpacing: 0.4 },
  nameTag: {
    maxWidth: UNIT_W,
    height: LABEL_H,
    justifyContent: "center",
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
  },
  nameTagSelected: { backgroundColor: colors.primary },
  nameText: { fontSize: 10, fontWeight: "800", color: colors.text },
  nameTextSelected: { color: colors.white },

  emptyWrap: { position: "absolute", left: spacing.lg, right: spacing.lg, alignItems: "center" },
  emptyCard: {
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.glass,
    borderRadius: radius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    ...elevation.sm,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  emptyTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text, textAlign: "center" },
  emptyMessage: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: "center", lineHeight: 19 },
});
