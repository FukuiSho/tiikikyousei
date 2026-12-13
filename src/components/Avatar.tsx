import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, gradients } from "../theme";

type Props = {
  uri: string | null | undefined;
  name?: string | null;
  size?: number;
  /** グラデーションの縁取りを付ける（プロフィールの主役表示など） */
  ring?: boolean;
};

const RING_WIDTH = 3;

/** アイコン。画像がなければ名前の 1 文字目を表示する */
export function Avatar({ uri, name, size = 40, ring }: Props) {
  const inner = ring ? size - RING_WIDTH * 2 - 2 : size;
  const shape = { width: inner, height: inner, borderRadius: inner / 2 };
  const content = uri ? (
    <Image
      source={{ uri }}
      style={[styles.base, shape]}
      contentFit="cover"
      transition={220}
      accessibilityIgnoresInvertColors
    />
  ) : (
    <LinearGradient colors={["#E6F7F0", "#D7EEF8"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.placeholder, shape]}>
      <Text style={[styles.initial, { fontSize: inner * 0.42 }]}>{[...(name?.trim() || "?")][0]}</Text>
    </LinearGradient>
  );
  if (!ring) return content;
  return (
    <LinearGradient
      colors={gradients.aurora}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <View style={[styles.gap, { width: inner + 2, height: inner + 2, borderRadius: (inner + 2) / 2 }]}>{content}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.surfaceMuted },
  placeholder: { alignItems: "center", justifyContent: "center" },
  initial: { color: colors.primaryDeep, fontWeight: "800" },
  ring: { alignItems: "center", justifyContent: "center" },
  gap: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
});
