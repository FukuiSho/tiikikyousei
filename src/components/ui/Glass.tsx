import { BlurView } from "expo-blur";
import React from "react";
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";

import { colors, elevation } from "../../theme";

type Props = {
  style?: StyleProp<ViewStyle>;
  /** 中身の並び方など（ぼかしの内側に当てるスタイル） */
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  intensity?: number;
  shadow?: keyof typeof elevation | false;
  children?: React.ReactNode;
};

/**
 * すりガラスの面。iOS は本物のぼかし、Android は半透明の白で代用する
 * （Android のぼかしは地図の上だと重く、端末によって描画が崩れるため）。
 */
export function Glass({ style, contentStyle, radius = 20, intensity = 60, shadow = "md", children }: Props) {
  const shape = { borderRadius: radius };
  return (
    <View style={[shape, shadow ? elevation[shadow] : null, styles.outer, style]}>
      {Platform.OS === "ios" ? (
        <BlurView intensity={intensity} tint="systemChromeMaterialLight" style={[styles.fill, shape, contentStyle]}>
          {children}
        </BlurView>
      ) : (
        <View style={[styles.fill, shape, contentStyle]}>{children}</View>
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape, styles.border]} />
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { backgroundColor: Platform.OS === "ios" ? "transparent" : colors.glass },
  fill: { overflow: "hidden", flexGrow: 1 },
  border: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassBorder },
});
