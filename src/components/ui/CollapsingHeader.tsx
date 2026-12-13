import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolate,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fontSize, spacing } from "../../theme";
import { Glass } from "./Glass";

export const COMPACT_HEADER_HEIGHT = 52;
const COLLAPSE_DISTANCE = 44;

/** スクロール量を UI スレッドで追う。Animated.ScrollView / FlatList の onScroll に渡す */
export function useScrollY() {
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  return { scrollY, onScroll };
}

/** 上部に空けておく高さ（ヘッダーの下に内容が隠れないようにする） */
export function useHeaderSpace() {
  const insets = useSafeAreaInsets();
  return insets.top + COMPACT_HEADER_HEIGHT;
}

type LargeTitleProps = { title: string; subtitle?: string; scrollY: SharedValue<number> };

/** スクロールの先頭に置く大きな見出し。引っ張ると少し拡大し、上へ流すと小さく消える */
export function LargeTitle({ title, subtitle, scrollY }: LargeTitleProps) {
  const style = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      opacity: interpolate(y, [0, COLLAPSE_DISTANCE], [1, 0], "clamp"),
      transform: [
        { translateX: interpolate(y, [-120, 0], [12, 0], "clamp") },
        { scale: interpolate(y, [-120, 0, COLLAPSE_DISTANCE], [1.1, 1, 0.94], "clamp") },
      ],
    };
  });
  return (
    <Animated.View style={[styles.large, style]}>
      <Text style={styles.largeTitle} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </Animated.View>
  );
}

type FloatingHeaderProps = {
  title: string;
  scrollY: SharedValue<number>;
  left?: React.ReactNode;
  right?: React.ReactNode;
};

/**
 * 画面上端に固定する小さな見出し。大きな見出しが消えるのに合わせて、
 * すりガラスの背景とタイトルがふわっと現れる。
 */
export function FloatingHeader({ title, scrollY, left, right }: FloatingHeaderProps) {
  const insets = useSafeAreaInsets();
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [COLLAPSE_DISTANCE * 0.5, COLLAPSE_DISTANCE], [0, 1], "clamp"),
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [COLLAPSE_DISTANCE * 0.6, COLLAPSE_DISTANCE + 8], [0, 1], "clamp"),
    transform: [
      { translateY: interpolate(scrollY.value, [COLLAPSE_DISTANCE * 0.6, COLLAPSE_DISTANCE + 8], [8, 0], "clamp") },
    ],
  }));

  return (
    <View pointerEvents="box-none" style={[styles.header, { height: insets.top + COMPACT_HEADER_HEIGHT }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, backdropStyle]}>
        <Glass radius={0} shadow="sm" style={StyleSheet.absoluteFill} />
      </Animated.View>
      <View style={[styles.bar, { marginTop: insets.top }]} pointerEvents="box-none">
        <View style={styles.side}>{left}</View>
        <Animated.Text style={[styles.compactTitle, titleStyle]} numberOfLines={1}>
          {title}
        </Animated.Text>
        <View style={[styles.side, styles.sideRight]}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  large: { paddingHorizontal: spacing.xs, paddingBottom: spacing.lg, transformOrigin: "left center" },
  largeTitle: { fontSize: fontSize.display, fontWeight: "900", color: colors.text, letterSpacing: -0.5 },
  subtitle: { marginTop: spacing.xs, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
  header: { position: "absolute", top: 0, left: 0, right: 0 },
  bar: {
    height: COMPACT_HEADER_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
  },
  side: { minWidth: 44, flexDirection: "row", alignItems: "center" },
  sideRight: { justifyContent: "flex-end" },
  compactTitle: { flex: 1, textAlign: "center", fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
});
