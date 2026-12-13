import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { TextField } from "@/src/components/TextField";
import { confirm } from "@/src/components/actionSheet";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { POST_TEXT_MAX } from "@/src/lib/constants";
import { validatePostText } from "@/src/lib/validation";
import { chooseImageSource, pickImage, PickedImage } from "@/src/services/images";
import { createPost } from "@/src/services/posts";
import { enterPop, enterUp, exitPop, haptic, layoutSpring } from "@/src/motion";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

export default function ComposeScreen() {
  const { profile } = useReadySession();
  const { location } = useCurrentLocation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [image, setImage] = useState<PickedImage | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const { busy, run } = useAsyncAction();

  const textError = validatePostText(text);
  const canSubmit = !textError && !!location && !busy;

  const addImage = async () => {
    const source = await chooseImageSource();
    if (!source) return;
    const picked = await pickImage(source);
    if (picked) {
      haptic.success();
      setImage(picked);
    }
  };

  const close = async () => {
    if ((text.trim() || image) && !(await confirm("投稿を破棄しますか？", "入力した内容は保存されません。", "破棄する"))) {
      return;
    }
    router.back();
  };

  const submit = async () => {
    setSubmitted(true);
    if (textError) return;
    const ok = await run(async () => {
      if (!location) throw new Error("現在地を取得できていません。少し待ってからもう一度お試しください。");
      await createPost({ text, image, location, author: profile });
    }, "投稿できませんでした");
    if (ok) {
      haptic.success();
      router.back();
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 56 : 0}
    >
      <Stack.Screen
        options={{
          headerLeft: () => <HeaderButton title="キャンセル" variant="plain" accessibilityLabel="投稿をやめる" onPress={close} />,
          headerRight: () => (
            <HeaderButton title="投稿" accessibilityLabel="投稿する" onPress={submit} disabled={!canSubmit} />
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={enterUp(0)} style={styles.authorRow}>
          <Avatar uri={profile.iconURL} name={profile.displayName} size={40} ring />
          <View style={styles.authorText}>
            <Text style={styles.authorName} numberOfLines={1}>
              {profile.displayName}
            </Text>
            <Text style={styles.audience}>半径1km にいる人へ</Text>
          </View>
        </Animated.View>

        <Animated.View entering={enterUp(1)}>
          <TextField
            value={text}
            onChangeText={setText}
            placeholder="この場所のこと、近くの人に伝えたいことを書いてみましょう"
            multiline
            autoFocus
            limit={POST_TEXT_MAX}
            error={submitted ? textError : null}
            accessibilityLabel="投稿内容"
          />
        </Animated.View>

        <Animated.View layout={layoutSpring}>
          {image ? (
            <Animated.View key={image.uri} entering={enterPop()} exiting={exitPop} style={styles.preview}>
              <Image
                source={{ uri: image.uri }}
                style={[styles.previewImage, { aspectRatio: image.width / image.height || 4 / 3 }]}
                contentFit="cover"
                transition={250}
              />
              <PressableScale
                onPress={() => setImage(null)}
                haptic="select"
                scaleTo={0.85}
                style={styles.removeImage}
                accessibilityRole="button"
                accessibilityLabel="写真を外す"
                hitSlop={8}
              >
                <Ionicons name="close" size={18} color={colors.white} />
              </PressableScale>
            </Animated.View>
          ) : (
            <Animated.View entering={enterUp(2)} exiting={exitPop}>
              <PressableScale
                onPress={addImage}
                haptic="select"
                scaleTo={0.97}
                style={styles.addImage}
                accessibilityRole="button"
                accessibilityLabel="写真を追加"
              >
                <LinearGradient colors={["#DDF6EC", "#DCEEFB"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.addIcon}>
                  <Ionicons name="images" size={22} color={colors.primaryDeep} />
                </LinearGradient>
                <View style={styles.addText}>
                  <Text style={styles.addTitle}>写真を追加</Text>
                  <Text style={styles.addSub}>カメラで撮る・ライブラリから選ぶ</Text>
                </View>
                <Ionicons name="add-circle" size={26} color={colors.primary} />
              </PressableScale>
            </Animated.View>
          )}
        </Animated.View>

        <Animated.View entering={enterUp(3)} layout={layoutSpring} style={styles.info}>
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.infoIcon}>
            <Ionicons name="location" size={16} color={colors.white} />
          </LinearGradient>
          {location ? (
            <Text style={styles.infoText}>
              {`現在地${location.accuracy ? `（誤差 約${Math.round(location.accuracy)}m）` : ""}に投稿され、半径1km にいる人の地図に表示されます。`}
            </Text>
          ) : (
            <View style={styles.infoLoading} accessible accessibilityLabel="現在地を取得しています…">
              <Text style={styles.infoText}>現在地を取得しています…</Text>
              <Skeleton width="70%" height={10} />
            </View>
          )}
        </Animated.View>
        <Animated.Text entering={enterUp(4)} style={styles.guide}>
          自宅の場所や個人情報、他の人を傷つける内容は投稿しないでください。
        </Animated.Text>

        <Animated.View entering={enterUp(5)}>
          <Button title="投稿する" icon="paper-plane" onPress={submit} loading={busy} disabled={!location} />
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  authorRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  authorText: { flex: 1 },
  authorName: { fontSize: fontSize.md, fontWeight: "900", color: colors.text },
  audience: { fontSize: fontSize.xs, color: colors.primaryDeep, fontWeight: "700", marginTop: 2 },
  preview: { borderRadius: radius.xl, overflow: "hidden", backgroundColor: colors.surfaceMuted, ...elevation.md },
  previewImage: { width: "100%", maxHeight: 360 },
  removeImage: {
    position: "absolute",
    top: spacing.sm + 2,
    right: spacing.sm + 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(8, 18, 14, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  addImage: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: "dashed",
  },
  addIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  addText: { flex: 1 },
  addTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  addSub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  info: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.xl,
    padding: spacing.md,
  },
  infoIcon: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  infoLoading: { flex: 1, gap: spacing.sm },
  infoText: { flex: 1, fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
  guide: { fontSize: fontSize.xs, color: colors.textMuted, lineHeight: 18, paddingHorizontal: spacing.xs },
});
