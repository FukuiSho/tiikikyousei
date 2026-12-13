import React from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { haptic, HapticKind } from "../../motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** 押している間の縮み具合（1 で縮まない） */
  scaleTo?: number;
  /** 押したときの触覚フィードバック。false で無し */
  haptic?: HapticKind | false;
};

/** 押すとわずかに縮み、離すと戻るボタンの土台（弾ませない） */
export function PressableScale({
  style,
  children,
  scaleTo = 0.98,
  haptic: hapticKind = "tap",
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: Props) {
  const pressed = useSharedValue(0);
  // 強く縮むと「弾む」印象になるため、縮みは最大 4% までにとどめる
  const minScale = Math.max(scaleTo, 0.96);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, minScale]) }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        pressed.set(withTiming(1, { duration: 90 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.set(withTiming(0, { duration: 160 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (hapticKind) haptic[hapticKind]();
        onPress?.(e);
      }}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
