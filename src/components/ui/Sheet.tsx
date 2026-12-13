import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, elevation, fontSize, radius, spacing } from "../../theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** シートの高さの上限（画面に対する割合） */
  maxHeightRatio?: number;
  children: React.ReactNode;
};

const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;

/**
 * 下から出てくるシート。つまみを下へ引くか、背景を押すと閉じる。
 * Modal の出入りは自前のばねで動かす（OS 既定のスライドより速く、なめらかにする）。
 */
export function Sheet({ visible, onClose, title, maxHeightRatio = 0.7, children }: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  // 開くときは描画中にすぐ表示状態にする（閉じるときはアニメが終わってから外す）
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const sheetHeight = useSharedValue(screenHeight);

  useEffect(() => {
    if (visible) {
      dragY.set(0);
      progress.set(withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) }));
    } else {
      progress.set(
        withTiming(0, { duration: 200 }, (finished) => {
          if (finished) runOnJS(setMounted)(false);
        })
      );
    }
  }, [visible, progress, dragY]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      // 上へ引いたときは少しだけ動かして、引っ張れる感触だけ出す
      dragY.set(e.translationY > 0 ? e.translationY : e.translationY * 0.15);
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        runOnJS(onClose)();
      } else {
        dragY.set(withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) }));
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [sheetHeight.value + 40, 0]) + dragY.value },
    ],
  }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.flex}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
          <Pressable style={styles.flex} onPress={onClose} accessibilityRole="button" accessibilityLabel="閉じる" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          onLayout={(e) => {
            sheetHeight.value = e.nativeEvent.layout.height;
          }}
          style={[
            styles.sheet,
            { maxHeight: screenHeight * maxHeightRatio, paddingBottom: insets.bottom + spacing.md },
            sheetStyle,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.header} accessibilityRole="header">
              <View style={styles.handle} />
              {title ? <Text style={styles.title}>{title}</Text> : null}
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { backgroundColor: colors.overlay },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    ...elevation.lg,
  },
  header: { alignItems: "center", paddingTop: spacing.sm + 2, paddingBottom: spacing.md, gap: spacing.md },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border },
  title: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text, letterSpacing: 0.2 },
});
