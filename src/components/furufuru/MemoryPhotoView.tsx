import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { Button } from "@/src/components/Button";
import { colors, fontSize, radius, spacing } from "@/src/theme";

import { PolaroidCard } from "./PolaroidCard";
import { gentleIn, slowFade } from "./timeline";

type Props = {
  uri: string;
  caption: string;
  /** デモなら保存していないことを伝える */
  demo: boolean;
  bottomInset: number;
  onClose: () => void;
  /** 成立画面に戻る。なければ「閉じる」だけ出す */
  onBack?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** 撮った写真をポラロイドで見せ、思い出に残ったこと（デモなら保存されないこと）を伝える */
export function MemoryPhotoView({ uri, caption, demo, bottomInset, onClose, onBack, style }: Props) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View entering={slowFade(0, 500)} style={[styles.layer, { paddingBottom: bottomInset + spacing.lg }, style]}>
      <View style={styles.center}>
        <PolaroidCard uri={uri} caption={caption} />
        <Animated.View entering={gentleIn(1_300, reduceMotion)} style={styles.texts}>
          <View style={[styles.pill, demo && styles.pillDemo]}>
            <Ionicons
              name={demo ? "camera" : "calendar"}
              size={14}
              color={demo ? colors.accent : colors.primary}
            />
            <Text style={[styles.pillText, demo && styles.pillTextDemo]}>
              {demo ? "すてきな1枚が撮れました" : "思い出カレンダーに追加しました"}
            </Text>
          </View>
          <Text style={styles.message}>
            {demo
              ? "デモなので保存されません。本物の友達とふるふるすると思い出カレンダーに残ります"
              : "マイページの「ふるふる記録」から、いつでも見返せます"}
          </Text>
        </Animated.View>
      </View>
      <Animated.View entering={gentleIn(1_700, reduceMotion)} style={styles.buttons}>
        <Button title="閉じる" icon="checkmark" onPress={onClose} />
        {onBack ? <Button title="もどる" variant="secondary" onPress={onBack} /> : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { backgroundColor: colors.glass, paddingHorizontal: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl },
  texts: { alignItems: "center", gap: spacing.sm },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  pillDemo: { backgroundColor: colors.accentSoft },
  pillText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.primaryDeep },
  pillTextDemo: { color: colors.accent },
  message: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  buttons: { gap: spacing.md },
});
