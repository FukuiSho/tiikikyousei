import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { Avatar } from "@/src/components/Avatar";
import { haptic } from "@/src/motion";
import { colors, elevation, glow } from "@/src/theme";

import { slowFade, TIMELINE } from "./timeline";

type Person = { uid: string; name: string; iconURL: string | null };

type Props = {
  me: { name: string; iconURL: string | null };
  partners: Person[];
};

const AVATAR = 92;
const SMALL_AVATAR = 72;
const RING = 132;
const EASE_OUT = Easing.out(Easing.cubic);

/** 出会った瞬間に広がって消える光の輪（1 回だけ。繰り返さない） */
function GlowRing({ delay }: { delay: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, { duration: TIMELINE.ringDuration, easing: EASE_OUT })));
    return () => cancelAnimation(progress);
  }, [delay, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.1, 1], [0, 0.7, 0]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.5, 2.7]) }],
  }));

  return <Animated.View style={[styles.ring, glow(colors.primary), style]} />;
}

/** ステージの高さ。光の輪はこの中心から広がる */
export const MEETING_STAGE_HEIGHT = 200;

/**
 * 出会いの瞬間に広がる光の輪。スクロールの枠で切れないよう、ScrollView の外（後ろ）に重ねて置く。
 * 視差効果を減らす設定では出さない。
 */
export function GlowRings({ centerY }: { centerY: number }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={[styles.rings, { top: centerY - RING / 2 }]}>
      {TIMELINE.rings.map((delay) => (
        <GlowRing key={delay} delay={TIMELINE.meet + delay} />
      ))}
    </View>
  );
}

/**
 * 自分と相手のアバターが左右からゆっくり寄り、出会った瞬間、2人の間にハートが灯る（光の輪は GlowRings）。
 * 触覚は出会いの瞬間に success、続けて軽く 2 回。
 * 視差効果を減らす設定では、寄る動きを省いてフェードだけにする。
 */
export function MeetingStage({ me, partners }: Props) {
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const slide = width * 0.42;
  const approach = useSharedValue(0);
  const met = useSharedValue(0);
  const shown = partners.slice(0, 3);
  const size = shown.length > 1 ? SMALL_AVATAR : AVATAR;

  useEffect(() => {
    if (!reduceMotion) approach.set(withTiming(1, { duration: TIMELINE.meet, easing: EASE_OUT }));
    met.set(
      withDelay(
        TIMELINE.meet,
        withTiming(1, { duration: 700, easing: EASE_OUT, reduceMotion: ReduceMotion.Never })
      )
    );
    const timers = [
      setTimeout(() => haptic.success(), TIMELINE.meet),
      ...TIMELINE.afterTaps.map((ms) => setTimeout(() => haptic.tap(), TIMELINE.meet + ms)),
    ];
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimation(approach);
      cancelAnimation(met);
    };
  }, [approach, met, reduceMotion]);

  const fromLeft = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 1 : interpolate(approach.value, [0, 0.35], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: reduceMotion ? 0 : interpolate(approach.value, [0, 1], [-slide, 0]) }],
  }));
  const fromRight = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 1 : interpolate(approach.value, [0, 0.35], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: reduceMotion ? 0 : interpolate(approach.value, [0, 1], [slide, 0]) }],
  }));
  const heart = useAnimatedStyle(() => ({ opacity: met.value }));

  return (
    <Animated.View
      // 視差効果を減らす設定では、並んだ状態でゆっくりフェードで出す
      entering={reduceMotion ? slowFade(0, 1_000) : undefined}
      style={styles.stage}
      accessible
      accessibilityLabel={`${me.name}さんと${shown.map((p) => `${p.name}さん`).join("、")}`}
    >
      <View style={styles.row}>
        <Animated.View style={fromLeft}>
          <Avatar uri={me.iconURL} name={me.name} size={size} ring />
        </Animated.View>
        <Animated.View style={[styles.heart, heart]}>
          <Ionicons name="heart" size={18} color={colors.accent} />
        </Animated.View>
        <Animated.View style={[styles.partners, fromRight]}>
          {shown.map((p, i) => (
            <View key={p.uid} style={i > 0 && styles.overlap}>
              <Avatar uri={p.iconURL} name={p.name} size={size} ring />
            </View>
          ))}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { height: MEETING_STAGE_HEIGHT, alignItems: "center", justifyContent: "center" },
  rings: { position: "absolute", left: 0, right: 0, height: RING, alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute",
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderWidth: 1.5,
    borderColor: "rgba(16, 163, 127, 0.35)",
  },
  row: { flexDirection: "row", alignItems: "center" },
  partners: { flexDirection: "row", alignItems: "center" },
  overlap: { marginLeft: -18 },
  heart: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginHorizontal: -10,
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    ...elevation.sm,
  },
});
