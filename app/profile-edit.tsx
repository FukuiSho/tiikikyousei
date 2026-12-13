import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { BirthdayField } from "@/src/components/BirthdayField";
import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { SelectField } from "@/src/components/SelectField";
import { TextField } from "@/src/components/TextField";
import { showActionSheet } from "@/src/components/actionSheet";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import {
  CLOSED_PROFILE_MAX,
  DISPLAY_NAME_MAX,
  ICON_IMAGE_SIZE,
  ONE_MESSAGE_MAX,
  PROFILE_TIER_CLOSED,
  SELF_INTRODUCTION_MAX,
  TAG_MAX_COUNT,
  WORRIES_MAX,
} from "@/src/lib/constants";
import { BLOOD_TYPE_OPTIONS, GENDER_OPTIONS, PREFECTURES } from "@/src/lib/profile";
import {
  countChars,
  parseTags,
  validateDisplayName,
  validateOneMessage,
  validateSelfIntroduction,
  validateWorries,
} from "@/src/lib/validation";
import { enterPop, enterUp } from "@/src/motion";
import { saveClosedProfile, subscribeClosedProfile } from "@/src/services/closedProfile";
import { chooseImageSource, deleteImage, pickImage, PickedImage, uploadImage } from "@/src/services/images";
import { updateProfile } from "@/src/services/users";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

/** アイコンの変更内容: そのまま / 新しい画像 / 削除 */
type IconChange = { kind: "keep" } | { kind: "new"; image: PickedImage } | { kind: "remove" };

/** カードの上に置く小さな見出し */
function SectionHeader({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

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
  // 限定プロフィール: 保存済みの内容（読み込み中は null）と、編集した内容（未編集なら null）を分けて持つ。
  // 未編集なら保存しないので、読み込みが終わる前に保存しても消えたり上書きされたりしない
  const [closedSaved, setClosedSaved] = useState<{ text: string; denied: boolean } | null>(null);
  const [closedDraft, setClosedDraft] = useState<string | null>(null);

  useEffect(
    () => subscribeClosedProfile(uid, (text, denied) => setClosedSaved({ text: text ?? "", denied })),
    [uid]
  );

  const closedEditable = closedSaved !== null && !closedSaved.denied;
  const closedText = closedDraft ?? closedSaved?.text ?? "";
  const closedChanged = closedDraft !== null && closedDraft.trim() !== (closedSaved?.text ?? "").trim();

  const errors = {
    displayName: validateDisplayName(displayName),
    oneMessage: validateOneMessage(oneMessage),
    selfIntroduction: validateSelfIntroduction(selfIntroduction),
    worries: validateWorries(worries),
    closed:
      countChars(closedText.trim()) > CLOSED_PROFILE_MAX
        ? `限定プロフィールは${CLOSED_PROFILE_MAX}文字以内で入力してください`
        : null,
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
      if (closedChanged && closedDraft !== null) {
        try {
          await saveClosedProfile(uid, closedDraft);
        } catch (error) {
          console.warn("限定プロフィールの保存に失敗しました", error);
          throw new Error("プロフィールは保存しましたが、限定プロフィールを保存できませんでした。もう一度お試しください。");
        }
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
          headerLeft: () => (
            <HeaderButton title="キャンセル" variant="plain" accessibilityLabel="編集をやめる" onPress={() => router.back()} />
          ),
          headerRight: () => <HeaderButton title="保存" accessibilityLabel="保存する" onPress={save} disabled={busy} />,
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={enterPop()} style={styles.avatarArea}>
          <PressableScale
            onPress={changeIcon}
            scaleTo={0.94}
            style={styles.avatarButton}
            accessibilityRole="button"
            accessibilityLabel="アイコンを変更"
          >
            <View>
              <Avatar uri={iconPreview} name={displayName} size={112} ring />
              <View style={styles.avatarBadge}>
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, styles.badgeShape]}
                />
                <Ionicons name="camera" size={16} color={colors.white} />
              </View>
            </View>
            <Text style={styles.avatarHint}>アイコンを変更</Text>
          </PressableScale>
        </Animated.View>

        <Animated.View entering={enterUp(1)} style={styles.group}>
          <SectionHeader icon="person-outline" title="基本" />
          <View style={styles.card}>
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
        </Animated.View>

        <Animated.View entering={enterUp(2)} style={styles.group}>
          <SectionHeader icon="sparkles-outline" title="詳しいプロフィール（任意）" />
          <View style={styles.card}>
            <View style={styles.notice}>
              <Ionicons name="eye-outline" size={16} color={colors.primaryDeep} />
              <Text style={styles.noticeText}>入力した項目は、あなたのプロフィールを開いた人に表示されます。</Text>
            </View>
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
        </Animated.View>

        <Animated.View entering={enterUp(3)} style={styles.group}>
          <SectionHeader icon="lock-closed-outline" title="限定プロフィール（任意）" />
          <View style={styles.card}>
            <View style={styles.notice}>
              <Ionicons name="people-outline" size={16} color={colors.primaryDeep} />
              <Text style={styles.noticeText}>{PROFILE_TIER_CLOSED}回以上すれ違った人と友達だけに表示されます。</Text>
            </View>
            <TextField
              label="限定プロフィール"
              value={closedText}
              onChangeText={setClosedDraft}
              limit={CLOSED_PROFILE_MAX}
              multiline
              editable={closedEditable}
              placeholder={closedSaved === null ? "読み込み中…" : "例: 平日の朝は○○公園を散歩しています。見かけたら声をかけてください"}
              hint={closedSaved?.denied ? "限定プロフィールを読み込めませんでした。時間をおいて開き直してください。" : undefined}
              error={submitted ? errors.closed : null}
            />
          </View>
        </Animated.View>

        <Animated.View entering={enterUp(4)}>
          <Button title="保存する" icon="checkmark" onPress={save} loading={busy} />
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const BADGE = 36;

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.xl },
  avatarArea: { alignItems: "center", marginTop: spacing.sm },
  avatarButton: { alignItems: "center", gap: spacing.sm },
  avatarBadge: {
    position: "absolute",
    right: 0,
    bottom: 2,
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.background,
  },
  badgeShape: { borderRadius: BADGE / 2 },
  avatarHint: { fontSize: fontSize.sm, fontWeight: "700", color: colors.primary },
  group: { gap: spacing.sm },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2, marginLeft: spacing.sm },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.lg,
    gap: spacing.lg,
    ...elevation.sm,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  noticeText: { flex: 1, fontSize: fontSize.xs + 1, color: colors.primaryDeep, lineHeight: 18 },
});
