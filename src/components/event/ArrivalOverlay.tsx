import { Ionicons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { enterFade, enterUp } from "../../motion";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { Button } from "../Button";

/** ゆっくり広がって消える光の輪（1 回だけ。弾ませない） */
function LightRing({ progress }: { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.15, 1], [0, 0.45, 0]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.6, 2.6]) }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.ring, style]} />;
}

/**
 * 自分が目的地に着いたときの演出。光の輪がゆっくり広がり、文字がフェードで出る。
 * 先に着いている人も表示する。
 */
export function ArrivalOverlay({
  visible,
  earlier,
  onClose,
}: {
  visible: boolean;
  /** 先に着いている人の名前 */
  earlier: string[];
  onClose: () => void;
}) {
  const first = useSharedValue(0);
  const second = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    const easing = Easing.out(Easing.cubic);
    first.set(0);
    second.set(0);
    first.set(withTiming(1, { duration: 1800, easing }));
    second.set(withDelay(600, withTiming(1, { duration: 1800, easing })));
  }, [visible, first, second]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.stage}>
          <LightRing progress={first} />
          <LightRing progress={second} />
          <Animated.View entering={enterFade(150)} style={styles.badge}>
            <Ionicons name="flag" size={40} color={colors.white} />
          </Animated.View>
        </View>
        <Animated.View entering={enterUp(3)} style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            到着しました！
          </Text>
          <Text style={styles.sub}>おつかれさまでした。目的地に着きました。</Text>
          {earlier.length > 0 ? (
            <View style={styles.earlier}>
              <Text style={styles.earlierLabel}>先に着いている人</Text>
              <View style={styles.chips}>
                {earlier.map((name) => (
                  <View key={name} style={styles.chip}>
                    <Ionicons name="checkmark-circle" size={13} color={colors.primaryDeep} />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text style={styles.sub}>あなたが一番乗りです。</Text>
          )}
          <Button title="閉じる" onPress={onClose} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const BADGE = 96;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.xl,
  },
  stage: { width: BADGE, height: BADGE, alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute",
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    backgroundColor: colors.primarySoft,
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    ...elevation.lg,
  },
  card: {
    alignSelf: "stretch",
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    ...elevation.lg,
  },
  title: { fontSize: fontSize.xxl, fontWeight: "900", color: colors.text, textAlign: "center" },
  sub: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  earlier: { gap: spacing.sm },
  earlierLabel: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    paddingHorizontal: spacing.sm + 2,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  chipText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.primaryDeep, flexShrink: 1 },
});
