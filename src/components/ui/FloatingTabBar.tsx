import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolate,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptic, springs } from "../../motion";
import { colors, fontSize, glow, gradients, spacing } from "../../theme";
import { Glass } from "./Glass";
import { PressableScale } from "./PressableScale";

const BAR_HEIGHT = 64;
const BAR_MARGIN = 12;
const INDICATOR_INSET = 6;

/** 浮いたタブバーの下に隠れないよう、タブ内の画面が下に空けておく高さ */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, BAR_MARGIN) + BAR_HEIGHT + BAR_MARGIN;
}

/** 画面の下に浮かぶすりガラスのタブバー。選択中の背景がばねで滑って移動する */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const position = useSharedValue(state.index);
  const count = state.routes.length;
  const itemWidth = width / Math.max(count, 1);

  useEffect(() => {
    position.value = withSpring(state.index, springs.snappy);
  }, [state.index, position]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * itemWidth }],
  }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, BAR_MARGIN) }]}>
      <Glass radius={BAR_HEIGHT / 2} shadow="lg" style={styles.bar}>
        <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
          {width > 0 && (
            <Animated.View style={[styles.indicatorSlot, { width: itemWidth }, indicatorStyle]}>
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.indicator, glow(colors.primary)]}
              />
            </Animated.View>
          )}
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label = typeof options.title === "string" ? options.title : route.name;
            const focused = state.index === index;
            const onPress = () => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptic.select();
                navigation.navigate(route.name, route.params);
              }
            };
            const onLongPress = () => navigation.emit({ type: "tabLongPress", target: route.key });
            return (
              <TabItem
                key={route.key}
                index={index}
                position={position}
                focused={focused}
                label={label}
                renderIcon={(color, iconFocused) =>
                  options.tabBarIcon?.({ focused: iconFocused, color, size: 22 }) ?? null
                }
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          })}
        </View>
      </Glass>
    </View>
  );
}

type ItemProps = {
  index: number;
  position: SharedValue<number>;
  focused: boolean;
  label: string;
  renderIcon: (color: string, focused: boolean) => React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
};

function TabItem({ index, position, focused, label, renderIcon, onPress, onLongPress }: ItemProps) {
  const bounce = useSharedValue(1);

  useEffect(() => {
    if (focused) bounce.value = withSequence(withSpring(1.18, springs.snappy), withSpring(1, springs.bouncy));
  }, [focused, bounce]);

  // 選択中の背景が近づくほど白い表示に切り替わる（色が途中でパッと変わらないようにする）
  const activeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.value - index), [0, 0.6], [1, 0], "clamp"),
  }));
  const inactiveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(position.value - index), [0, 0.6], [0, 1], "clamp"),
  }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      haptic={false}
      scaleTo={0.9}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.layer, inactiveStyle]}>
        <Animated.View style={iconStyle}>{renderIcon(colors.textSecondary, false)}</Animated.View>
        <Text style={styles.label}>{label}</Text>
      </Animated.View>
      <Animated.View style={[styles.layer, StyleSheet.absoluteFill, activeStyle]}>
        <Animated.View style={iconStyle}>{renderIcon(colors.white, true)}</Animated.View>
        <Text style={[styles.label, styles.labelActive]}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: spacing.lg, right: spacing.lg, alignItems: "stretch" },
  bar: { height: BAR_HEIGHT },
  row: { flex: 1, flexDirection: "row", alignItems: "stretch" },
  indicatorSlot: { position: "absolute", top: 0, bottom: 0, left: 0, padding: INDICATOR_INSET },
  indicator: { flex: 1, borderRadius: (BAR_HEIGHT - INDICATOR_INSET * 2) / 2 },
  item: { flex: 1 },
  layer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  label: { fontSize: fontSize.xs, fontWeight: "700", color: colors.textSecondary, letterSpacing: 0.2 },
  labelActive: { color: colors.white },
});
