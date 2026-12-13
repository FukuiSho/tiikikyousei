import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { enterPop } from "../../motion";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { PressableScale } from "../ui/PressableScale";

export type Segment<K extends string> = {
  key: K;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** 右上に出す件数（0 や未指定なら出さない） */
  badge?: number;
};

type Props<K extends string> = {
  segments: readonly Segment<K>[];
  value: K;
  onChange: (key: K) => void;
};

const PADDING = 4;
const EASE = Easing.out(Easing.cubic);

/** 横並びの切り替え。選んだ項目の下地が滑るように移動する（弾ませない） */
export function SegmentTabs<K extends string>({ segments, value, onChange }: Props<K>) {
  const index = Math.max(
    0,
    segments.findIndex((s) => s.key === value)
  );
  const position = useSharedValue(index);
  const segmentWidth = useSharedValue(0);

  useEffect(() => {
    position.set(withTiming(index, { duration: 220, easing: EASE }));
  }, [index, position]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: segmentWidth.value,
    transform: [{ translateX: position.value * segmentWidth.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    segmentWidth.set((e.nativeEvent.layout.width - PADDING * 2) / segments.length);
  };

  return (
    <View style={styles.track} onLayout={onLayout} accessibilityRole="tablist">
      <Animated.View pointerEvents="none" style={[styles.indicator, indicatorStyle]} />
      {segments.map((segment) => {
        const selected = segment.key === value;
        return (
          <PressableScale
            key={segment.key}
            onPress={() => {
              if (!selected) onChange(segment.key);
            }}
            haptic={selected ? false : "select"}
            scaleTo={0.97}
            style={styles.segment}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={segment.badge ? `${segment.label}、${segment.badge}件` : segment.label}
          >
            {segment.icon ? (
              <Ionicons name={segment.icon} size={15} color={selected ? colors.primary : colors.textMuted} />
            ) : null}
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {segment.label}
            </Text>
            {segment.badge ? (
              <Animated.View key={segment.badge} entering={enterPop()} style={styles.badge}>
                <Text style={styles.badgeText}>{segment.badge > 99 ? "99+" : segment.badge}</Text>
              </Animated.View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    padding: PADDING,
  },
  indicator: {
    position: "absolute",
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...elevation.sm,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: spacing.xs,
  },
  label: { flexShrink: 1, fontSize: fontSize.sm, fontWeight: "700", color: colors.textMuted },
  labelSelected: { color: colors.text, fontWeight: "800" },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  badgeText: { fontSize: 10, fontWeight: "900", color: colors.white, fontVariant: ["tabular-nums"] },
});
