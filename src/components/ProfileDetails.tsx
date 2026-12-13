import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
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

import type { UserProfile } from "../lib/models";
import { displayBirthday, zodiacSign } from "../lib/profile";
import { enterPop, enterUp } from "../motion";
import { colors, elevation, fontSize, gradients, radius, spacing } from "../theme";
import { Avatar } from "./Avatar";

type IconName = keyof typeof Ionicons.glyphMap;

const HERO_AVATAR = 104;
const AVATAR_FRAME = 4;

/** ヒーローの帯。光の玉がゆっくり漂う（視差効果を減らす設定なら止める） */
function HeroCover() {
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    drift.value = withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(drift);
  }, [drift, reduceMotion]);

  const orbA = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(drift.value, [0, 1], [-16, 28]) },
      { translateY: interpolate(drift.value, [0, 1], [6, -10]) },
    ],
  }));
  const orbB = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(drift.value, [0, 1], [18, -22]) },
      { scale: interpolate(drift.value, [0, 1], [1, 1.18]) },
    ],
  }));

  return (
    <LinearGradient colors={gradients.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
      <Animated.View style={[styles.orb, styles.orbA, orbA]} />
      <Animated.View style={[styles.orb, styles.orbB, orbB]} />
    </LinearGradient>
  );
}

type HeroProps = {
  iconURL: string | null | undefined;
  name: string;
  oneMessage?: string | null;
  /** 名前の下に置く操作やバッジ */
  children?: React.ReactNode;
};

/** プロフィールの主役表示。グラデーションの帯に大きなアイコンを重ねる */
export function ProfileHero({ iconURL, name, oneMessage, children }: HeroProps) {
  return (
    <View style={styles.hero}>
      <HeroCover />
      <View style={styles.heroBody}>
        <Animated.View entering={enterPop(80)} style={styles.heroAvatar}>
          <Avatar uri={iconURL} name={name} size={HERO_AVATAR} ring />
        </Animated.View>
        <Text style={styles.heroName} numberOfLines={2}>
          {name}
        </Text>
        {oneMessage ? <Text style={styles.heroMessage}>{oneMessage}</Text> : null}
        {children ? <View style={styles.heroExtra}>{children}</View> : null}
      </View>
    </View>
  );
}

function CardTitle({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.cardTitleRow}>
      <View style={styles.cardIcon}>
        <Ionicons name={icon} size={15} color={colors.primary} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
    </View>
  );
}

/** プロフィールの詳細項目（設定されている項目だけ表示する） */
export function ProfileDetails({ profile, emptyText }: { profile: UserProfile; emptyText?: string }) {
  const rows: [string, string | null, IconName][] = [
    ["性別", profile.gender, "person-outline"],
    ["血液型", profile.bloodType, "water-outline"],
    ["誕生日", displayBirthday(profile.birthday), "gift-outline"],
    ["星座", zodiacSign(profile.birthday), "star-outline"],
    ["出身地", profile.hometown, "home-outline"],
  ];
  const filled = rows.filter((r): r is [string, string, IconName] => !!r[1]);
  const hasText = !!profile.selfIntroduction || !!profile.worries || profile.tags.length > 0;

  if (filled.length === 0 && !hasText) {
    return emptyText ? (
      <Animated.View entering={enterUp(0)} style={[styles.card, styles.emptyCard]}>
        <View style={styles.cardIcon}>
          <Ionicons name="sparkles-outline" size={15} color={colors.primary} />
        </View>
        <Text style={styles.empty}>{emptyText}</Text>
      </Animated.View>
    ) : null;
  }

  // 表示する項目だけをカードにして、上から順にふわっと出す
  const cards: { key: string; node: React.ReactNode }[] = [];
  if (profile.selfIntroduction) {
    cards.push({
      key: "intro",
      node: (
        <>
          <CardTitle icon="chatbubble-ellipses-outline" title="自己紹介" />
          <Text style={styles.blockText}>{profile.selfIntroduction}</Text>
        </>
      ),
    });
  }
  if (profile.tags.length > 0) {
    cards.push({
      key: "tags",
      node: (
        <>
          <CardTitle icon="pricetags-outline" title="興味・趣味" />
          <View style={styles.tags}>
            {profile.tags.map((tag, i) => (
              <Animated.View key={tag} entering={enterPop(120 + Math.min(i, 10) * 35)} style={styles.tag}>
                <Text style={styles.tagHash}>#</Text>
                <Text style={styles.tagText}>{tag}</Text>
              </Animated.View>
            ))}
          </View>
        </>
      ),
    });
  }
  if (filled.length > 0) {
    cards.push({
      key: "facts",
      node: (
        <View style={styles.grid}>
          {filled.map(([label, value, icon]) => (
            <View key={label} style={styles.tile}>
              <View style={styles.tileIcon}>
                <Ionicons name={icon} size={16} color={colors.primary} />
              </View>
              <View style={styles.tileBody}>
                <Text style={styles.tileLabel}>{label}</Text>
                <Text style={styles.tileValue} numberOfLines={2}>
                  {value}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ),
    });
  }
  if (profile.worries) {
    cards.push({
      key: "worries",
      node: (
        <>
          <CardTitle icon="help-buoy-outline" title="いまの悩み" />
          <Text style={styles.blockText}>{profile.worries}</Text>
        </>
      ),
    });
  }

  return (
    <View style={styles.wrap}>
      {cards.map((card, i) => (
        <Animated.View key={card.key} entering={enterUp(i + 1)} style={styles.card}>
          {card.node}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // ヒーロー
  hero: { backgroundColor: colors.surface, borderRadius: radius.xl, ...elevation.sm },
  cover: {
    height: 112,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: "hidden",
  },
  orb: { position: "absolute", borderRadius: radius.pill, backgroundColor: "rgba(255, 255, 255, 0.2)" },
  orbA: { width: 150, height: 150, top: -60, left: -30 },
  orbB: { width: 110, height: 110, bottom: -56, right: 24 },
  heroBody: { alignItems: "center", paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  heroAvatar: {
    marginTop: -(HERO_AVATAR / 2 + AVATAR_FRAME),
    padding: AVATAR_FRAME,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...elevation.md,
  },
  heroName: {
    marginTop: spacing.md,
    fontSize: fontSize.xxl,
    fontWeight: "900",
    color: colors.text,
    textAlign: "center",
    letterSpacing: -0.3,
  },
  heroMessage: {
    marginTop: spacing.xs,
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  heroExtra: { marginTop: spacing.lg, alignItems: "center", gap: spacing.sm },

  // 詳細カード
  wrap: { gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...elevation.sm,
  },
  emptyCard: { flexDirection: "row", alignItems: "center" },
  empty: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.3 },
  blockText: { fontSize: fontSize.md, color: colors.text, lineHeight: 24 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(16, 163, 127, 0.25)",
  },
  tagHash: { fontSize: fontSize.sm, color: colors.primary, fontWeight: "900", marginRight: 2, opacity: 0.6 },
  tagText: { fontSize: fontSize.sm, color: colors.primaryDeep, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: "45%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  tileBody: { flex: 1, gap: 1 },
  tileLabel: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "700" },
  tileValue: { fontSize: fontSize.md, color: colors.text, fontWeight: "800" },
});
