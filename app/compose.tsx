import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { TextField } from "@/src/components/TextField";
import { confirm } from "@/src/components/actionSheet";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { POST_TEXT_MAX } from "@/src/lib/constants";
import { validatePostText } from "@/src/lib/validation";
import { chooseImageSource, pickImage, PickedImage } from "@/src/services/images";
import { createPost } from "@/src/services/posts";
import { colors, fontSize, radius, spacing } from "@/src/theme";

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
    if (picked) setImage(picked);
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
    if (ok) router.back();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 56 : 0}
    >
      <Stack.Screen
        options={{
          headerLeft: () => <HeaderButton title="キャンセル" accessibilityLabel="投稿をやめる" onPress={close} />,
          headerRight: () => (
            <HeaderButton title="投稿" accessibilityLabel="投稿する" onPress={submit} disabled={!canSubmit} />
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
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

        {image ? (
          <View style={styles.preview}>
            <Image source={{ uri: image.uri }} style={[styles.previewImage, { aspectRatio: image.width / image.height || 4 / 3 }]} contentFit="cover" />
            <Pressable
              onPress={() => setImage(null)}
              style={styles.removeImage}
              accessibilityRole="button"
              accessibilityLabel="写真を外す"
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={colors.white} />
            </Pressable>
          </View>
        ) : (
          <Button title="写真を追加" icon="image-outline" variant="secondary" onPress={addImage} />
        )}

        <View style={styles.info}>
          <Ionicons name="location" size={18} color={colors.primary} />
          <Text style={styles.infoText}>
            {location
              ? `現在地${location.accuracy ? `（誤差 約${Math.round(location.accuracy)}m）` : ""}に投稿され、半径1km にいる人の地図に表示されます。`
              : "現在地を取得しています…"}
          </Text>
        </View>
        <Text style={styles.guide}>
          自宅の場所や個人情報、他の人を傷つける内容は投稿しないでください。
        </Text>

        <Button title="投稿する" onPress={submit} loading={busy} disabled={!location} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  preview: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surfaceMuted },
  previewImage: { width: "100%", maxHeight: 360 },
  removeImage: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.overlay,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  infoText: { flex: 1, fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
  guide: { fontSize: fontSize.xs, color: colors.textMuted, lineHeight: 18 },
});
