import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { EncounterWelcome } from "../../hooks/useEncounterWelcome";
import { useUserProfile } from "../../hooks/useUserProfile";
import { enterPop, enterUp, exitFade } from "../../motion";
import { colors, fontSize, glow, gradients, HIT_SLOP, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { Garland } from "../home/RoomIllustration";
import { PressableScale } from "../ui/PressableScale";

const STACK_MAX = 5;
/** 緑のカードの上で目立ちすぎない、白の濃淡の旗 */
const GARLAND_COLORS = [colors.white] as const;
const GARLAND_OPACITY = [0.95, 0.55, 0.8] as const;
const STACK_AVATAR = 44;

function StackedAvatar({ uid, index }: { uid: string; index: number }) {
  const profile = useUserProfile(uid);
  return (
    <Animated.View entering={enterPop(160 + index * 60)} style={[styles.stackItem, index > 0 && styles.stackOverlap]}>
      <Avatar uri={profile?.iconURL} name={profile?.displayName} size={STACK_AVATAR} />
    </Animated.View>
  );
}

/** ホームを開いたときに一度だけ出る「◯人とすれ違いました！！」。閉じると部屋に入る */
export function EncounterWelcomeCard({ welcome, onEnter }: { welcome: EncounterWelcome; onEnter: () => void }) {
  const shown = welcome.uids.slice(0, STACK_MAX);
  const rest = welcome.uids.length - shown.length;
  return (
    <Animated.View entering={enterUp(0)} exiting={exitFade} style={[styles.card, glow(colors.primary)]}>
      <LinearGradient
        colors={gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, styles.radius]}
      />
      <View pointerEvents="none" style={styles.garland}>
        <Garland palette={GARLAND_COLORS} opacities={GARLAND_OPACITY} />
      </View>
      <PressableScale
        onPress={onEnter}
        hitSlop={HIT_SLOP}
        haptic="select"
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel="閉じて部屋に入る"
      >
        <Ionicons name="close" size={18} color={colors.white} />
      </PressableScale>

      <View style={styles.stack}>
        {shown.map((uid, index) => (
          <StackedAvatar key={uid} uid={uid} index={index} />
        ))}
        {rest > 0 ? (
          <Animated.View entering={enterPop(160 + shown.length * 60)} style={[styles.stackItem, styles.stackOverlap, styles.more]}>
            <Text style={styles.moreText}>+{rest}</Text>
          </Animated.View>
        ) : null}
      </View>

      <Text style={styles.title} accessibilityRole="header">
        {welcome.count}人とすれ違いました！！
      </Text>
      <Text style={styles.message}>新しい訪問者があなたの部屋で待っています</Text>

      <PressableScale
        onPress={onEnter}
        scaleTo={0.97}
        style={styles.enter}
        accessibilityRole="button"
        accessibilityLabel="部屋に入る"
      >
        <Ionicons name="home" size={16} color={colors.primary} />
        <Text style={styles.enterText}>部屋に入る</Text>
        <Ionicons name="arrow-forward" size={16} color={colors.primary} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.xxl,
    paddingTop: spacing.xxl + spacing.xl,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  radius: { borderRadius: radius.xxl },
  // 閉じるボタンに重ならないよう、左右を空けて吊るす
  garland: { position: "absolute", top: spacing.md, left: spacing.xxl + spacing.lg, right: spacing.xxl + spacing.lg },
  close: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glassBorder,
  },
  stack: { flexDirection: "row", marginBottom: spacing.sm },
  stackItem: {
    width: STACK_AVATAR + 6,
    height: STACK_AVATAR + 6,
    borderRadius: (STACK_AVATAR + 6) / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  stackOverlap: { marginLeft: -14 },
  more: { backgroundColor: colors.primarySoft },
  moreText: { fontSize: fontSize.sm, fontWeight: "900", color: colors.primaryDeep },
  title: { fontSize: fontSize.xxl, fontWeight: "900", color: colors.white, textAlign: "center", letterSpacing: -0.3 },
  message: { fontSize: fontSize.sm, color: colors.white, opacity: 0.9, textAlign: "center" },
  enter: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    minHeight: 46,
  },
  enterText: { fontSize: fontSize.md, fontWeight: "800", color: colors.primary },
});
