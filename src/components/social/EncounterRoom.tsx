import { Ionicons } from "@expo/vector-icons";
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
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { dayPeriod, planSpots, type RoomArea, type Spot, wanderTarget } from "../home/homeLogic";
import { RoomIllustration } from "../home/RoomIllustration";
import { PressableScale } from "../ui/PressableScale";
import { VisitorBubble } from "./VisitorBubble";

/** 部屋に入れる最大人数（多すぎると重なって押しにくい） */
export const ROOM_CAPACITY = 10;

/** 部屋の高さのうち壁が占める割合 */
const WALL_RATIO = 0.4;
/** 部屋の白い縁取りの太さ（中の座標は縁の内側から数える） */
const ROOM_BORDER = 4;
const LABEL_H = 18;
/** アイコンの周りの色の輪（友達・新しい訪問者・選択中の見分けに使う） */
const RING = 2.5;
/** 歩く速さ（px/秒）。ゆっくりうろうろする程度 */
const WALK_SPEED = 22;
/** 弾まない、ゆっくりした加減速 */
const WALK_EASE = Easing.inOut(Easing.ease);

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** 人数に応じた訪問者の大きさ（多いときは少し小さくして重なりを減らす） */
const metricsFor = (count: number) => {
  const avatar = count > 6 ? 40 : 48;
  const head = avatar + RING * 2;
  const bodyW = Math.round(avatar * 0.8);
  const bodyH = Math.round(avatar * 0.36);
  const bodyTop = head - Math.round(avatar * 0.2);
  const feet = bodyTop + bodyH;
  const unitW = Math.max(avatar + 30, 72);
  return { avatar, head, bodyW, bodyH, bodyTop, feet, unitW, unitH: feet + 4 + LABEL_H };
};

type Metrics = ReturnType<typeof metricsFor>;

type WalkerProps = {
  encounter: Encounter;
  index: number;
  spot: Spot;
  area: RoomArea;
  m: Metrics;
  /** 歩いてよいか（画面が見えていない・吹き出しを開いているときは止める） */
  walking: boolean;
  /** 視差効果を減らす設定のときは、移動も瞬時にする */
  still: boolean;
  selected: boolean;
  isFriend: boolean;
  isNew: boolean;
  onPress: (centerX: number) => void;
};

/** 部屋の中の持ち場の近くを、ゆっくり歩き回る訪問者（アイコンの頭・体・名札） */
function WalkingVisitor({
  encounter,
  index,
  spot,
  area,
  m,
  walking,
  still,
  selected,
  isFriend,
  isNew,
  onPress,
}: WalkerProps) {
  const profile = useUserProfile(encounter.uid);
  const [start] = useState(() => ({ x: spot.cx, y: spot.cy }));
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const { cx, cy, rx, ry } = spot;
  const { minX, maxX, minY, maxY } = area;

  // 人数が変わって持ち場が移ったら、持ち場まで歩いて戻る
  useEffect(() => {
    const away = Math.abs(x.get() - cx) > rx + 1 || Math.abs(y.get() - cy) > ry + 1;
    if (!away) return;
    if (still) {
      x.set(cx);
      y.set(cy);
      return;
    }
    const duration = clamp((Math.hypot(x.get() - cx, y.get() - cy) / WALK_SPEED) * 500, 600, 3000);
    x.set(withTiming(cx, { duration, easing: WALK_EASE }));
    y.set(withTiming(cy, { duration, easing: WALK_EASE }));
  }, [cx, cy, rx, ry, still, x, y]);

  useEffect(() => {
    if (!walking) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const bounds = { minX, maxX, minY, maxY };
    const step = () => {
      // 持ち場の中の少し離れた地点へ、距離に応じた時間をかけて歩く → しばらく立ち止まる、を繰り返す
      const target = wanderTarget({ cx, cy, rx, ry }, bounds, Math.random(), Math.random());
      const travelled = Math.hypot(target.x - x.get(), target.y - y.get());
      const duration = clamp((travelled / WALK_SPEED) * 1000, 1400, 7000);
      x.set(withTiming(target.x, { duration, easing: WALK_EASE }));
      y.set(withTiming(target.y, { duration, easing: WALK_EASE }));
      timer = setTimeout(step, duration + 1600 + Math.random() * 3200);
    };
    // 全員が同時に歩き出さないよう、最初の一歩を人ごとにずらす
    timer = setTimeout(step, 500 + Math.random() * 2500);
    return () => {
      if (timer) clearTimeout(timer);
      cancelAnimation(x);
      cancelAnimation(y);
    };
  }, [walking, cx, cy, rx, ry, minX, maxX, minY, maxY, x, y]);

  const style = useAnimatedStyle(() => {
    // 奥（上）にいる人ほど少し小さく見せて、部屋の奥行きを出す
    const depth = maxY > minY ? (y.value - minY) / (maxY - minY) : 1;
    return {
      zIndex: Math.round(y.value),
      transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 0.9 + 0.1 * Math.min(1, Math.max(0, depth)) }],
    };
  });

  // 退会済みのユーザーは部屋に出さない
  if (profile === null) return null;
  const name = profile?.displayName ?? "";
  const ringColor = selected ? colors.primary : isNew ? colors.accent : colors.surface;
  const label = [name || "訪問者", isFriend ? "友達" : null, isNew ? "新しい訪問者" : null, `${encounter.count}回すれ違い`]
    .filter(Boolean)
    .join("、");

  return (
    <Animated.View style={[styles.unit, { width: m.unitW, height: m.unitH }, style]}>
      <PressableScale
        onPress={() => onPress(x.get() + m.unitW / 2)}
        scaleTo={0.96}
        style={styles.fill}
        accessibilityRole="button"
        accessibilityLabel={`${label}。吹き出しを開く`}
        accessibilityState={{ selected }}
      >
        <Animated.View entering={enterPop(80 + index * 40)} style={styles.fill}>
          <View
            style={[
              styles.shadow,
              { top: m.feet - 4, width: m.bodyW * 1.15, left: (m.unitW - m.bodyW * 1.15) / 2 },
            ]}
          />
          <View
            style={[
              styles.body,
              {
                top: m.bodyTop,
                left: (m.unitW - m.bodyW) / 2,
                width: m.bodyW,
                height: m.bodyH,
                borderTopLeftRadius: m.bodyH,
                borderTopRightRadius: m.bodyH,
                backgroundColor: isFriend ? colors.primary : colors.sky,
              },
            ]}
          />
          <View
            style={[
              styles.head,
              {
                left: (m.unitW - m.head) / 2,
                width: m.head,
                height: m.head,
                borderRadius: m.head / 2,
                backgroundColor: ringColor,
              },
            ]}
          >
            <Avatar uri={profile?.iconURL} name={name} size={m.avatar} />
          </View>
          {isNew ? (
            <View style={[styles.newBadge, { left: (m.unitW + m.head) / 2 - 20 }]}>
              <Text style={styles.newText}>NEW</Text>
            </View>
          ) : null}
          <View style={[styles.tagRow, { top: m.feet + 4 }]}>
            <View style={[styles.nameTag, selected && styles.nameTagSelected]}>
              {isFriend ? <Ionicons name="people" size={10} color={selected ? colors.white : colors.primary} /> : null}
              <Text style={[styles.nameText, selected && styles.nameTextSelected]} numberOfLines={1}>
                {name || "…"}
              </Text>
            </View>
          </View>
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
}

type EmptyInfo = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionTitle?: string;
  actionIcon?: keyof typeof Ionicons.glyphMap;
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
  /** 今の時刻（窓の空と時計に使う） */
  now: Date;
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

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

/** すれ違い訪問者の部屋。押した人の吹き出しを部屋の下に出す */
export function EncounterRoom({ visitors, friendIds, newUids, active, empty, now, onOpenProfile }: Props) {
  const reduceMotion = useReducedMotion();
  const appActive = useAppActive();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [selection, setSelection] = useState<{ uid: string; anchorX: number } | null>(null);

  const selected = selection ? (visitors.find((v) => v.uid === selection.uid) ?? null) : null;
  const canWalk = active && appActive && !reduceMotion;
  const m = metricsFor(visitors.length);
  const hasNew = visitors.some((v) => newUids?.has(v.uid));

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width - ROOM_BORDER * 2;
    const height = e.nativeEvent.layout.height - ROOM_BORDER * 2;
    setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  };

  // 足もとが床に乗る範囲だけを歩けるようにする
  const area: RoomArea | null = size
    ? (() => {
        const minY = size.height * WALL_RATIO + 10 - m.feet;
        return {
          minX: 4,
          maxX: Math.max(4, size.width - m.unitW - 4),
          minY,
          maxY: Math.max(minY, size.height - m.unitH - 4),
        };
      })()
    : null;
  const spots = area ? planSpots(visitors.map((v) => v.uid), area, { w: m.unitW, h: m.unitH }) : [];

  return (
    <View style={styles.container}>
      <View style={styles.room} onLayout={onLayout}>
        {size && area ? (
          <>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <RoomIllustration
                width={size.width}
                height={size.height}
                wallRatio={WALL_RATIO}
                period={dayPeriod(now.getHours())}
                hour={now.getHours()}
                minute={now.getMinutes()}
              />
            </View>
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
                spot={spots[index]}
                area={area}
                m={m}
                walking={canWalk && selected?.uid !== encounter.uid}
                still={reduceMotion}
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
              <Animated.View entering={enterFade(120)} pointerEvents="box-none" style={styles.emptyWrap}>
                <View style={styles.emptyCard}>
                  <View style={styles.emptyHead}>
                    <View style={styles.emptyIcon}>
                      <Ionicons name={empty.icon} size={18} color={colors.primary} />
                    </View>
                    <Text style={styles.emptyTitle}>{empty.title}</Text>
                  </View>
                  <Text style={styles.emptyMessage}>{empty.message}</Text>
                  {empty.actionTitle && empty.onAction ? (
                    <Button title={empty.actionTitle} icon={empty.actionIcon} onPress={empty.onAction} compact />
                  ) : null}
                </View>
              </Animated.View>
            ) : null}
          </>
        ) : null}
      </View>

      {visitors.length > 0 ? (
        <View style={styles.legend}>
          <LegendItem color={colors.primary} label="友達" />
          <LegendItem color={colors.sky} label="すれ違った人" />
          {hasNew ? (
            <View style={styles.legendItem}>
              <View style={styles.legendNew}>
                <Text style={styles.legendNewText}>NEW</Text>
              </View>
              <Text style={styles.legendText}>新しい訪問者</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {selected && selection ? (
        <VisitorBubble
          key={selected.uid}
          encounter={selected}
          isFriend={friendIds.has(selected.uid)}
          isNew={newUids?.has(selected.uid) ?? false}
          anchorX={selection.anchorX}
          onClose={() => setSelection(null)}
          onOpenProfile={() => onOpenProfile(selected.uid)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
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
  fill: { flex: 1 },

  unit: { position: "absolute", top: 0, left: 0 },
  shadow: { position: "absolute", height: 7, borderRadius: 4, backgroundColor: colors.hairline },
  body: { position: "absolute", borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
  head: { position: "absolute", top: 0, alignItems: "center", justifyContent: "center" },
  newBadge: {
    position: "absolute",
    top: -6,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  newText: { fontSize: 9, fontWeight: "900", color: colors.white, letterSpacing: 0.4 },
  tagRow: { position: "absolute", left: 0, right: 0, height: LABEL_H, alignItems: "center" },
  nameTag: {
    maxWidth: "100%",
    height: LABEL_H,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  nameTagSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  nameText: { flexShrink: 1, fontSize: 10, fontWeight: "800", color: colors.text },
  nameTextSelected: { color: colors.white },

  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: spacing.lg,
    rowGap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: fontSize.xs, fontWeight: "700", color: colors.textSecondary },
  legendNew: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 5, paddingVertical: 1 },
  legendNewText: { fontSize: 9, fontWeight: "900", color: colors.white, letterSpacing: 0.4 },

  emptyWrap: { position: "absolute", left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
  emptyCard: {
    gap: spacing.sm,
    backgroundColor: colors.glass,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.md,
  },
  emptyHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  emptyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  emptyTitle: { flex: 1, fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  emptyMessage: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19, marginBottom: spacing.xs },
});
