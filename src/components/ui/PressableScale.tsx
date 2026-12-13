import React from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { haptic, HapticKind, springs } from "../../motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** 押している間の縮み具合（1 で縮まない） */
  scaleTo?: number;
  /** 押したときの触覚フィードバック。false で無し */
  haptic?: HapticKind | false;
};

/** 押すとばねで縮み、離すと弾んで戻るボタンの土台 */
export function PressableScale({
  style,
  children,
  scaleTo = 0.96,
  haptic: hapticKind = "tap",
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: Props) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, scaleTo]) }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        pressed.value = withSpring(1, springs.snappy);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = withSpring(0, springs.bouncy);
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
