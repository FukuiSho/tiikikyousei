import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";

type Props = { uri: string | null | undefined; name?: string | null; size?: number };

/** アイコン。画像がなければ名前の 1 文字目を表示する */
export function Avatar({ uri, name, size = 40 }: Props) {
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.base, style]}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const initial = [...(name?.trim() || "?")][0];
  return (
    <View style={[styles.base, styles.placeholder, style]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.surfaceMuted },
  placeholder: { alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  initial: { color: colors.primary, fontWeight: "700" },
});
