import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { BirthdayField } from "@/src/components/BirthdayField";
import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { SelectField } from "@/src/components/SelectField";
import { TextField } from "@/src/components/TextField";
import { showActionSheet } from "@/src/components/actionSheet";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import {
  DISPLAY_NAME_MAX,
  ICON_IMAGE_SIZE,
  ONE_MESSAGE_MAX,
  SELF_INTRODUCTION_MAX,
  TAG_MAX_COUNT,
  WORRIES_MAX,
} from "@/src/lib/constants";
import { BLOOD_TYPE_OPTIONS, GENDER_OPTIONS, PREFECTURES } from "@/src/lib/profile";
import {
  parseTags,
  validateDisplayName,
  validateOneMessage,
  validateSelfIntroduction,
  validateWorries,
} from "@/src/lib/validation";
import { chooseImageSource, deleteImage, pickImage, PickedImage, uploadImage } from "@/src/services/images";
import { updateProfile } from "@/src/services/users";
import { colors, fontSize, radius, spacing } from "@/src/theme";

/** アイコンの変更内容: そのまま / 新しい画像 / 削除 */
type IconChange = { kind: "keep" } | { kind: "new"; image: PickedImage } | { kind: "remove" };

export default function ProfileEditScreen() {
  const { uid, profile } = useReadySession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { busy, run } = useAsyncAction();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [oneMessage, setOneMessage] = useState(profile.oneMessage);
  const [gender, setGender] = useState(profile.gender);
  const [bloodType, setBloodType] = useState(profile.bloodType);
  const [birthday, setBirthday] = useState(profile.birthday);
  const [hometown, setHometown] = useState(profile.hometown);
  const [selfIntroduction, setSelfIntroduction] = useState(profile.selfIntroduction);
  const [worries, setWorries] = useState(profile.worries);
  const [tagsText, setTagsText] = useState(profile.tags.join("、"));
  const [icon, setIcon] = useState<IconChange>({ kind: "keep" });
  const [submitted, setSubmitted] = useState(false);

  const errors = {
    displayName: validateDisplayName(displayName),
    oneMessage: validateOneMessage(oneMessage),
    selfIntroduction: validateSelfIntroduction(selfIntroduction),
    worries: validateWorries(worries),
  };
  const hasError = Object.values(errors).some(Boolean);
  const tags = parseTags(tagsText);
  const iconPreview =
    icon.kind === "new" ? icon.image.uri : icon.kind === "remove" ? null : profile.iconURL;

  const changeIcon = () => {
    const options = [
      {
        label: "写真を選ぶ",
        onPress: async () => {
          const source = await chooseImageSource();
          if (!source) return;
          const image = await pickImage(source, { square: true });
          if (image) setIcon({ kind: "new", image });
        },
      },
    ];
    if (iconPreview) options.push({ label: "アイコンを削除", onPress: async () => setIcon({ kind: "remove" }) });
    showActionSheet("アイコン", options);
  };

  const save = async () => {
    setSubmitted(true);
    if (hasError) return;
    const ok = await run(async () => {
      let iconURL = profile.iconURL;
      let iconPath = profile.iconPath;
      if (icon.kind === "new") {
        const uploaded = await uploadImage(icon.image, "icons", uid, ICON_IMAGE_SIZE);
        iconURL = uploaded.url;
        iconPath = uploaded.path;
      } else if (icon.kind === "remove") {
        iconURL = null;
        iconPath = null;
      }
      try {
        await updateProfile(uid, {
          displayName,
          oneMessage,
          iconURL,
          iconPath,
          gender,
          bloodType,
          birthday,
          hometown,
          worries,
          selfIntroduction,
          tags,
        });
      } catch (error) {
        if (icon.kind === "new") await deleteImage(iconPath);
        throw error;
      }
      // 古いアイコンは保存が成功してから消す
      if (icon.kind !== "keep" && profile.iconPath && profile.iconPath !== iconPath) {
        await deleteImage(profile.iconPath);
      }
    }, "保存できませんでした");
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
          headerLeft: () => <HeaderButton title="キャンセル" accessibilityLabel="編集をやめる" onPress={() => router.back()} />,
          headerRight: () => <HeaderButton title="保存" accessibilityLabel="保存する" onPress={save} disabled={busy} />,
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={changeIcon} style={styles.avatar} accessibilityRole="button" accessibilityLabel="アイコンを変更">
          <Avatar uri={iconPreview} name={displayName} size={96} />
          <View style={styles.avatarBadge}>
            <Ionicons name="camera" size={16} color={colors.white} />
          </View>
        </Pressable>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>基本</Text>
          <TextField
            label="ニックネーム"
            value={displayName}
            onChangeText={setDisplayName}
            limit={DISPLAY_NAME_MAX}
            error={submitted ? errors.displayName : null}
          />
          <TextField
            label="ひとこと"
            value={oneMessage}
            onChangeText={setOneMessage}
            limit={ONE_MESSAGE_MAX}
            placeholder="例: 朝の散歩仲間を探しています"
            error={submitted ? errors.oneMessage : null}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>詳しいプロフィール（任意）</Text>
          <Text style={styles.sectionNote}>入力した項目は、あなたのプロフィールを開いた人に表示されます。</Text>
          <TextField
            label="自己紹介"
            value={selfIntroduction}
            onChangeText={setSelfIntroduction}
            limit={SELF_INTRODUCTION_MAX}
            multiline
            error={submitted ? errors.selfIntroduction : null}
          />
          <TextField
            label="興味・趣味タグ"
            value={tagsText}
            onChangeText={setTagsText}
            placeholder="例: 散歩、カフェ、子育て"
            hint={`読点・カンマ・空白で区切って${TAG_MAX_COUNT}個まで${tags.length > 0 ? `（${tags.map((t) => `#${t}`).join(" ")}）` : ""}`}
          />
          <SelectField label="性別" value={gender} options={GENDER_OPTIONS} onChange={setGender} />
          <SelectField label="血液型" value={bloodType} options={BLOOD_TYPE_OPTIONS} onChange={setBloodType} />
          <BirthdayField value={birthday} onChange={setBirthday} />
          <SelectField label="出身地" value={hometown} options={PREFECTURES} onChange={setHometown} />
          <TextField
            label="いまの悩み"
            value={worries}
            onChangeText={setWorries}
            limit={WORRIES_MAX}
            multiline
            placeholder="近所の人に相談したいことなど"
            error={submitted ? errors.worries : null}
          />
        </View>

        <Button title="保存する" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  avatar: { alignSelf: "center" },
  avatarBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  section: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.lg },
  sectionTitle: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  sectionNote: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: -spacing.sm },
});
