import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import type { TurnDirection } from "../../lib/route";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Button } from "../Button";

const TURN_ICON: Record<TurnDirection, keyof typeof Ionicons.glyphMap> = {
  left: "return-up-back",
  right: "return-up-forward",
  arrive: "flag",
};

/**
 * 次の地点を指す矢印。角度が 359° → 1° のように回り込むときも、近い向きへ回す。
 * 回転はゆっくりした補間だけ（行き過ぎて戻る動きはしない）。
 */
function NavArrow({ deg }: { deg: number }) {
  const rotation = useSharedValue(deg);
  useEffect(() => {
    const current = rotation.get();
    const delta = ((((deg - current) % 360) + 540) % 360) - 180;
    rotation.set(withTiming(current + delta, { duration: 260, easing: Easing.out(Easing.quad) }));
  }, [deg, rotation]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  return (
    <View style={styles.arrowRing}>
      <Animated.View style={style}>
        <Ionicons name="arrow-up" size={34} color={colors.white} />
      </Animated.View>
    </View>
  );
}

/** 自分のナビ: 残り距離・到着予想・次の曲がり角・次の地点を指す矢印・マップアプリで開く */
export function NavCard({
  remainingText,
  etaText,
  turnText,
  turnDirection,
  arrowDeg,
  headingAvailable,
  notice,
  arrived,
  straight,
  onOpenMaps,
  children,
}: {
  remainingText: string | null;
  etaText: string;
  turnText: string | null;
  turnDirection: TurnDirection | null;
  /** 矢印の向き（画面の上が 0°）。分からなければ null */
  arrowDeg: number | null;
  /** 端末の向きに合わせて回っているか（false なら北が上） */
  headingAvailable: boolean;
  /** 「現在地を取得しています…」など、案内を出せないときの説明 */
  notice: string | null;
  arrived: boolean;
  /** 経路検索が使えず直線で案内しているか */
  straight: boolean;
  onOpenMaps: () => void;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Ionicons name="navigate-circle" size={22} color={colors.accent} />
        <Text style={styles.title}>あなたのナビ</Text>
      </View>

      {arrived ? (
        <View style={styles.arrivedRow}>
          <Ionicons name="checkmark-circle" size={28} color={colors.primary} />
          <Text style={styles.arrivedText}>目的地に着いています</Text>
        </View>
      ) : notice ? (
        <Text style={styles.notice}>{notice}</Text>
      ) : (
        <View style={styles.main}>
          {arrowDeg !== null ? <NavArrow deg={arrowDeg} /> : null}
          <View style={styles.numbers}>
            <Text style={styles.remaining}>{remainingText ?? "—"}</Text>
            <Text style={styles.eta}>{etaText}</Text>
          </View>
        </View>
      )}

      {!arrived && !notice && turnText && turnDirection ? (
        <View style={styles.turn}>
          <Ionicons name={TURN_ICON[turnDirection]} size={20} color={colors.primaryDeep} />
          <Text style={styles.turnText}>{turnText}</Text>
        </View>
      ) : null}

      {!arrived && !notice ? (
        <Text style={styles.small}>
          {straight ? "道の情報を取得できなかったため、直線で案内しています。" : ""}
          {straight ? "\n" : ""}
          {headingAvailable ? "矢印は端末の向きに合わせて次の地点を指します" : "矢印は北を上にした向きです"}
        </Text>
      ) : null}

      <Button title="マップアプリでナビ" icon="map-outline" variant="secondary" onPress={onOpenMaps} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.accentSoft,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1, fontSize: fontSize.md, fontWeight: "900", color: colors.text },
  main: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  arrowRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  numbers: { flex: 1, gap: 2 },
  remaining: { fontSize: fontSize.xxl, fontWeight: "900", color: colors.text, fontVariant: ["tabular-nums"] },
  eta: { fontSize: fontSize.md, fontWeight: "800", color: colors.textSecondary, fontVariant: ["tabular-nums"] },
  turn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  turnText: { flex: 1, fontSize: fontSize.lg, fontWeight: "900", color: colors.primaryDeep },
  arrivedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  arrivedText: { fontSize: fontSize.lg, fontWeight: "900", color: colors.primaryDeep },
  notice: { fontSize: fontSize.sm + 1, fontWeight: "700", color: colors.textSecondary, lineHeight: 21 },
  small: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "600", lineHeight: 16 },
});
