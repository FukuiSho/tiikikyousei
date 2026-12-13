import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { TextField } from "@/src/components/TextField";
import { useSession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { DISPLAY_NAME_MAX, ICON_IMAGE_SIZE, ONE_MESSAGE_MAX } from "@/src/lib/constants";
import { DEFAULT_SETTINGS } from "@/src/lib/models";
import { validateDisplayName, validateOneMessage } from "@/src/lib/validation";
import { chooseImageSource, deleteImage, pickImage, PickedImage, uploadImage } from "@/src/services/images";
import { createProfile, setEncounterEnabled } from "@/src/services/users";
import { colors, fontSize, radius, spacing } from "@/src/theme";

/** 初回起動時のニックネーム登録 */
export default function OnboardingScreen() {
  const { user } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [oneMessage, setOneMessage] = useState("");
  const [icon, setIcon] = useState<PickedImage | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [encounter, setEncounter] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { busy, run } = useAsyncAction();

  const nameError = validateDisplayName(name);
  const messageError = validateOneMessage(oneMessage);

  const chooseIcon = async () => {
    const source = await chooseImageSource();
    if (!source) return;
    const picked = await pickImage(source, { square: true });
    if (picked) setIcon(picked);
  };

  const start = () => {
    setSubmitted(true);
    if (nameError || messageError || !agreed || !user) return;
    run(async () => {
      // 設定を先に保存し、地図に移った時点で選んだ内容どおりに動くようにする
      await setEncounterEnabled(user.uid, DEFAULT_SETTINGS, encounter);
      const uploaded = icon ? await uploadImage(icon, "icons", user.uid, ICON_IMAGE_SIZE) : null;
      try {
        await createProfile(user.uid, {
          displayName: name,
          oneMessage,
          iconURL: uploaded?.url ?? null,
          iconPath: uploaded?.path ?? null,
          gender: null,
          bloodType: null,
          birthday: null,
          hometown: null,
          worries: "",
          selfIntroduction: "",
          tags: [],
        });
      } catch (error) {
        await deleteImage(uploaded?.path);
        throw error;
      }
      // 画面の切り替えはセッションの状態変化（プロフィール作成）で自動的に行われる
    }, "登録できませんでした");
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.logo}>
            <Ionicons name="people" size={36} color={colors.white} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            地域共生へようこそ
          </Text>
          <Text style={styles.lead}>
            近くの人の投稿を地図で見たり、すれ違った人を知ったりできます。{"\n"}まずはニックネームを決めましょう。
          </Text>
        </View>

        <Pressable
          onPress={chooseIcon}
          style={styles.avatarButton}
          accessibilityRole="button"
          accessibilityLabel="アイコンを選ぶ（任意）"
        >
          <Avatar uri={icon?.uri} name={name} size={88} />
          <View style={styles.avatarBadge}>
            <Ionicons name="camera" size={16} color={colors.white} />
          </View>
        </Pressable>
        <Text style={styles.avatarHint}>アイコン（あとで設定することもできます）</Text>

        <View style={styles.form}>
          <TextField
            label="ニックネーム"
            value={name}
            onChangeText={setName}
            placeholder="例: さくら"
            limit={DISPLAY_NAME_MAX}
            error={submitted ? nameError : null}
            returnKeyType="next"
            autoCorrect={false}
          />
          <TextField
            label="ひとこと（任意）"
            value={oneMessage}
            onChangeText={setOneMessage}
            placeholder="例: 散歩が好きです"
            limit={ONE_MESSAGE_MAX}
            error={submitted ? messageError : null}
          />

          <View style={styles.encounterCard}>
            <View style={styles.encounterText}>
              <Text style={styles.encounterTitle}>すれ違い機能を使う</Text>
              <Text style={styles.encounterNote}>
                アプリを開いている間だけ、おおよその現在地（約10m単位）を近くの利用者との照合に使い、
                すれ違った人を記録します。あとから設定でいつでも変えられます。
              </Text>
            </View>
            <Switch
              value={encounter}
              onValueChange={setEncounter}
              trackColor={{ true: colors.primary, false: colors.border }}
              accessibilityLabel="すれ違い機能を使う"
            />
          </View>

          <Pressable
            onPress={() => setAgreed((v) => !v)}
            style={styles.agreeRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            accessibilityLabel="利用規約とガイドラインに同意する"
          >
            <Ionicons
              name={agreed ? "checkbox" : "square-outline"}
              size={24}
              color={submitted && !agreed ? colors.danger : colors.primary}
            />
            <Text style={styles.agreeText}>
              <Text style={styles.link} onPress={() => router.push("/terms")}>
                利用規約とガイドライン
              </Text>
              に同意する
            </Text>
          </Pressable>
          {submitted && !agreed && <Text style={styles.error}>はじめるには同意が必要です</Text>}
        </View>

        <Button title="はじめる" onPress={start} loading={busy} style={styles.submit} />
        <Text style={styles.note}>
          メールアドレスなどの登録は不要です。この端末に匿名のアカウントが作られます。
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, gap: spacing.lg },
  hero: { alignItems: "center", gap: spacing.md },
  logo: {
    width: 72,
    height: 72,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.text },
  lead: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  avatarButton: { alignSelf: "center", marginTop: spacing.md },
  avatarBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.background,
  },
  avatarHint: { textAlign: "center", fontSize: fontSize.xs, color: colors.textMuted, marginTop: -spacing.sm },
  form: { gap: spacing.lg },
  encounterCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  encounterText: { flex: 1, gap: spacing.xs },
  encounterTitle: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  encounterNote: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 18 },
  agreeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  agreeText: { fontSize: fontSize.md, color: colors.text, flex: 1 },
  link: { color: colors.primary, fontWeight: "700", textDecorationLine: "underline" },
  error: { fontSize: fontSize.sm, color: colors.danger, marginTop: -spacing.sm },
  submit: { marginTop: spacing.sm },
  note: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: "center", lineHeight: 18 },
});
