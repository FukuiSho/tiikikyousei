import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { TextField } from "@/src/components/TextField";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { useSession } from "@/src/contexts/SessionContext";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { DISPLAY_NAME_MAX, ICON_IMAGE_SIZE, ONE_MESSAGE_MAX } from "@/src/lib/constants";
import { DEFAULT_SETTINGS } from "@/src/lib/models";
import { validateDisplayName, validateOneMessage } from "@/src/lib/validation";
import { enterDown, enterPop, enterUp, exitFade, exitPop, haptic } from "@/src/motion";
import { chooseImageSource, deleteImage, pickImage, PickedImage, uploadImage } from "@/src/services/images";
import { createProfile, setEncounterEnabled } from "@/src/services/users";
import { colors, elevation, fontSize, glow, gradients, MIN_TOUCH, radius, spacing } from "@/src/theme";

/** ゆっくり浮き沈みするロゴと、その後ろで呼吸するように広がる光の輪 */
function HeroLogo() {
  const reduceMotion = useReducedMotion();
  const float = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    float.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(float);
  }, [float, reduceMotion]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -8 * float.value }, { rotate: `${(float.value - 0.5) * 6}deg` }],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(float.value, [0, 1], [0.7, 1]),
    transform: [{ scale: interpolate(float.value, [0, 1], [0.9, 1.08]) }],
  }));

  return (
    <Animated.View entering={enterPop(60)} style={styles.logoArea}>
      <Animated.View pointerEvents="none" style={[styles.haloOuter, haloStyle]}>
        <View style={styles.haloInner} />
      </Animated.View>
      <Animated.View style={[styles.logo, glow(colors.primary), logoStyle]}>
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.logoShape]}
        />
        <Ionicons name="leaf" size={42} color={colors.white} />
      </Animated.View>
    </Animated.View>
  );
}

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
  const agreeMissing = submitted && !agreed;

  // すれ違いをオンにするとカードの縁がブランド色に変わる
  const encounterOn = useSharedValue(encounter ? 1 : 0);
  useEffect(() => {
    encounterOn.value = withTiming(encounter ? 1 : 0, { duration: 220 });
  }, [encounter, encounterOn]);
  const encounterCardStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(encounterOn.value, [0, 1], [colors.hairline, colors.primary]),
  }));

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
      <LinearGradient
        pointerEvents="none"
        colors={gradients.heroWash}
        style={[styles.wash, { height: insets.top + 440 }]}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <HeroLogo />
          <Animated.Text entering={enterUp(1)} style={styles.title} accessibilityRole="header">
            地域共生へようこそ
          </Animated.Text>
          <Animated.Text entering={enterUp(2)} style={styles.lead}>
            近くの人の投稿を地図で見たり、すれ違った人を知ったりできます。{"\n"}まずはニックネームを決めましょう。
          </Animated.Text>
        </View>

        <Animated.View entering={enterUp(3)} style={styles.card}>
          <View style={styles.avatarArea}>
            <PressableScale
              onPress={chooseIcon}
              scaleTo={0.94}
              style={styles.avatarButton}
              accessibilityRole="button"
              accessibilityLabel="アイコンを選ぶ（任意）"
            >
              <Avatar uri={icon?.uri} name={name} size={104} ring />
              <View style={styles.avatarBadge}>
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, styles.badgeShape]}
                />
                <Ionicons name="camera" size={16} color={colors.white} />
              </View>
            </PressableScale>
            <Text style={styles.avatarHint}>アイコン（あとで設定することもできます）</Text>
          </View>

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
        </Animated.View>

        <Animated.View entering={enterUp(4)}>
          <Animated.View style={[styles.card, styles.encounterCard, encounterCardStyle]}>
            <View style={styles.encounterHead}>
              <View style={[styles.iconBubble, encounter && styles.iconBubbleOn]}>
                <Ionicons name="walk" size={20} color={encounter ? colors.white : colors.primary} />
              </View>
              <Text style={styles.encounterTitle}>すれ違い機能を使う</Text>
              <Switch
                value={encounter}
                onValueChange={(next) => {
                  haptic.select();
                  setEncounter(next);
                }}
                trackColor={{ true: colors.primary, false: colors.border }}
                ios_backgroundColor={colors.border}
                accessibilityLabel="すれ違い機能を使う"
              />
            </View>
            <Text style={styles.encounterNote}>
              アプリを開いている間だけ、おおよその現在地（約10m単位）を近くの利用者との照合に使い、
              すれ違った人を記録します。あとから設定でいつでも変えられます。
            </Text>
          </Animated.View>
        </Animated.View>

        <Animated.View entering={enterUp(5)} style={styles.agreeBlock}>
          <PressableScale
            onPress={() => setAgreed((v) => !v)}
            haptic="select"
            scaleTo={0.98}
            style={[styles.agreeRow, agreeMissing && styles.agreeRowError]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            accessibilityLabel="利用規約とガイドラインに同意する"
          >
            <View style={[styles.checkbox, agreeMissing && styles.checkboxError]}>
              {agreed && (
                <Animated.View entering={enterPop()} exiting={exitPop} style={styles.checkFill}>
                  <LinearGradient
                    colors={gradients.brand}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <Ionicons name="checkmark" size={18} color={colors.white} />
                </Animated.View>
              )}
            </View>
            <Text style={styles.agreeText}>
              <Text style={styles.link} onPress={() => router.push("/terms")}>
                利用規約とガイドライン
              </Text>
              に同意する
            </Text>
          </PressableScale>
          {agreeMissing && (
            <Animated.Text entering={enterDown()} exiting={exitFade} style={styles.error}>
              はじめるには同意が必要です
            </Animated.Text>
          )}
        </Animated.View>

        <Animated.View entering={enterUp(6)}>
          <Button title="はじめる" icon="sparkles" onPress={start} loading={busy} />
        </Animated.View>
        <Animated.Text entering={enterUp(7)} style={styles.note}>
          メールアドレスなどの登録は不要です。この端末に匿名のアカウントが作られます。
        </Animated.Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const LOGO = 88;
const HALO = 156;
const BADGE = 34;

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  wash: { position: "absolute", top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: spacing.lg + 2, gap: spacing.lg },
  hero: { alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  logoArea: { width: HALO, height: HALO, alignItems: "center", justifyContent: "center" },
  haloOuter: {
    position: "absolute",
    width: HALO,
    height: HALO,
    borderRadius: HALO / 2,
    backgroundColor: "rgba(34, 199, 158, 0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  haloInner: {
    width: HALO - 36,
    height: HALO - 36,
    borderRadius: (HALO - 36) / 2,
    backgroundColor: "rgba(43, 164, 217, 0.12)",
  },
  logo: {
    width: LOGO,
    height: LOGO,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoShape: { borderRadius: radius.xl },
  title: {
    fontSize: fontSize.display,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: 0.5,
    textAlign: "center",
  },
  lead: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", lineHeight: 24 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.lg + 2,
    gap: spacing.lg,
    ...elevation.sm,
  },
  avatarArea: { alignItems: "center", gap: spacing.sm },
  avatarButton: { alignSelf: "center" },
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
    borderColor: colors.surface,
  },
  badgeShape: { borderRadius: BADGE / 2 },
  avatarHint: { textAlign: "center", fontSize: fontSize.xs, color: colors.textMuted },
  encounterCard: { borderWidth: 1.5, gap: spacing.sm },
  encounterHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBubbleOn: { backgroundColor: colors.primary },
  encounterTitle: { flex: 1, fontSize: fontSize.md + 1, fontWeight: "800", color: colors.text },
  encounterNote: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  agreeBlock: { gap: spacing.sm },
  agreeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: MIN_TOUCH + 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.hairline,
  },
  agreeRowError: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  checkboxError: { borderColor: colors.danger },
  checkFill: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  agreeText: { fontSize: fontSize.md, color: colors.text, flex: 1, lineHeight: 22 },
  link: { color: colors.primary, fontWeight: "800", textDecorationLine: "underline" },
  error: { fontSize: fontSize.sm, color: colors.danger, fontWeight: "600", marginLeft: spacing.xs },
  note: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: "center", lineHeight: 18 },
});
