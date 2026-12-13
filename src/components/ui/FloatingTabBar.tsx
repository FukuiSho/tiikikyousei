import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/tabs";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, interpolate, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptic } from "../../motion";
import { colors, glow, gradients, spacing } from "../../theme";
import { Glass } from "./Glass";
import { PressableScale } from "./PressableScale";

const BAR_HEIGHT = 64;
const BAR_MARGIN = 12;
const INDICATOR_INSET = 6;
const CENTER_SIZE = 58;

/** 浮いたタブバーの下に隠れないよう、タブ内の画面が下に空けておく高さ */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, BAR_MARGIN) + BAR_HEIGHT + BAR_MARGIN;
}

export type CenterAction = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
};

type Props = BottomTabBarProps & {
  /** タブの真ん中に置く丸いボタン（画面の切り替えではなく操作を起動する） */
  centerAction?: CenterAction;
};

/**
 * 画面の下に浮かぶすりガラスのタブバー。選択中の背景が横に滑って移動する。
 * centerAction を渡すと、タブの真ん中に一段高い丸ボタンを置く。
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, centerAction }: Props) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const position = useSharedValue(state.index);
  const count = state.routes.length;
  const centerSlot = centerAction ? Math.ceil(count / 2) : -1;
  const slots = count + (centerAction ? 1 : 0);
  const slotWidth = width / Math.max(slots, 1);
  // タブの番号 → 並びの位置（真ん中のボタンの分だけ後ろのタブをずらす）
  const slotOf = (index: number) => (centerAction && index >= centerSlot ? index + 1 : index);
  const indices = state.routes.map((_, i) => i);
  const slotPositions = indices.map((i) => slotOf(i) * slotWidth);

  useEffect(() => {
    position.value = withTiming(state.index, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [state.index, position]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: indices.length > 1 ? interpolate(position.value, indices, slotPositions) : 0 },
    ],
  }));

  const renderTab = (index: number) => {
    const route = state.routes[index];
    const { options } = descriptors[route.key];
    const label = typeof options.title === "string" ? options.title : route.name;
    const focused = state.index === index;
    const badge = options.tabBarBadge;
    const onPress = () => {
      const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        haptic.select();
        navigateToTab(route.key);
      }
    };
    const onLongPress = () => emitter.emit({ type: "tabLongPress", target: route.key });
    return (
      <TabItem
        key={route.key}
        index={index}
        position={position}
        focused={focused}
        label={label}
        badge={badge === undefined || badge === null ? null : String(badge)}
        renderIcon={(color, iconFocused) => options.tabBarIcon?.({ focused: iconFocused, color, size: 22 }) ?? null}
        onPress={onPress}
        onLongPress={onLongPress}
      />
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, BAR_MARGIN) }]}>
      <Glass radius={BAR_HEIGHT / 2} shadow="lg" style={styles.bar}>
        <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
          {width > 0 && (
            <Animated.View style={[styles.indicatorSlot, { width: slotWidth }, indicatorStyle]}>
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.indicator, glow(colors.primary)]}
              />
            </Animated.View>
          )}
          {indices.slice(0, centerAction ? centerSlot : count).map(renderTab)}
          {centerAction && <View style={styles.item} />}
          {centerAction && indices.slice(centerSlot).map(renderTab)}
        </View>
      </Glass>
      {centerAction && (
        <View pointerEvents="box-none" style={styles.centerWrap}>
          <PressableScale
            onPress={centerAction.onPress}
            haptic="medium"
            accessibilityRole="button"
            accessibilityLabel={centerAction.label}
            style={[styles.center, glow(colors.primary)]}
          >
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[StyleSheet.absoluteFill, styles.centerFill]}
            />
            <Ionicons name={centerAction.icon} size={26} color={colors.white} />
          </PressableScale>
          <Text style={styles.centerLabel}>{centerAction.label}</Text>
        </View>
      )}
    </View>
  );
}

type ItemProps = {
  index: number;
  position: SharedValue<number>;
  focused: boolean;
  label: string;
  badge: string | null;
  renderIcon: (color: string, focused: boolean) => React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
};

function TabItem({ index, position, focused, label, badge, renderIcon, onPress, onLongPress }: ItemProps) {
  // 選択中の背景が近づくほど白い表示に切り替わる（色が途中でパッと変わらないようにする）
  const activeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.value - index), [0, 0.6], [1, 0], "clamp"),
  }));
  const inactiveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.value - index), [0, 0.6], [0, 1], "clamp"),
  }));

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      haptic={false}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={badge ? `${label}（新着 ${badge}）` : label}
    >
      <Animated.View style={[styles.layer, inactiveStyle]}>
        {renderIcon(colors.textSecondary, false)}
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
      <Animated.View style={[styles.layer, StyleSheet.absoluteFill, activeStyle]}>
        {renderIcon(colors.white, true)}
        <Text style={[styles.label, styles.labelActive]} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: spacing.md, right: spacing.md, alignItems: "stretch" },
  bar: { height: BAR_HEIGHT },
  row: { flex: 1, flexDirection: "row", alignItems: "stretch" },
  indicatorSlot: { position: "absolute", top: 0, bottom: 0, left: 0, padding: INDICATOR_INSET },
  indicator: { flex: 1, borderRadius: (BAR_HEIGHT - INDICATOR_INSET * 2) / 2 },
  item: { flex: 1 },
  layer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  label: { fontSize: 10, fontWeight: "700", color: colors.textSecondary, letterSpacing: 0.1 },
  labelActive: { color: colors.white },
  badge: {
    position: "absolute",
    top: 7,
    left: "56%",
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.white,
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: "800" },
  centerWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: -CENTER_SIZE / 2 + 6,
    alignItems: "center",
  },
  center: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.white,
  },
  centerFill: { borderRadius: CENTER_SIZE / 2 },
  centerLabel: { marginTop: 2, fontSize: 10, fontWeight: "800", color: colors.primaryDeep },
});
