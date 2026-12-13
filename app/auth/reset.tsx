import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { AuthIntro, AuthLayout, FormCard, FormError } from "@/src/components/auth/AuthParts";
import { validateEmail } from "@/src/components/auth/validate";
import { Button } from "@/src/components/Button";
import { TextField } from "@/src/components/TextField";
import { useAuthAction } from "@/src/hooks/useAuthAction";
import { enterUp, haptic } from "@/src/motion";
import { sendPasswordReset } from "@/src/services/auth";
import { colors, fontSize, spacing } from "@/src/theme";

const TROUBLESHOOTING = [
  "数分たっても届かないときは、迷惑メールのフォルダも確認してください。",
  "メールアドレスに入力の誤りがないか確かめてください。",
  "登録されていないメールアドレスには、メールは届きません。",
];

/** パスワードの再設定メールを送る */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  // ログイン画面で入力していたメールアドレスを最初から入れておく
  const [email, setEmail] = useState(() => (typeof params.email === "string" ? params.email : ""));
  const [submitted, setSubmitted] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, error, run } = useAuthAction();

  const emailError = validateEmail(email);

  const submit = async () => {
    Keyboard.dismiss();
    setSubmitted(true);
    if (emailError) {
      haptic.warning();
      return;
    }
    const ok = await run(() => sendPasswordReset(email));
    if (!ok) return;
    haptic.success();
    setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <AuthLayout>
        <AuthIntro
          icon="mail-open-outline"
          title="メールを送りました"
          lead={`${sentTo} あてに、パスワードを再設定するためのリンクを送りました。メールのリンクを開いて、新しいパスワードを決めてください。`}
        />
        <FormCard index={3}>
          <Text style={styles.helpTitle}>メールが届かないときは</Text>
          <View style={styles.helpList}>
            {TROUBLESHOOTING.map((line) => (
              <View key={line} style={styles.helpRow}>
                <View style={styles.bullet} />
                <Text style={styles.helpText}>{line}</Text>
              </View>
            ))}
          </View>
        </FormCard>
        <Animated.View entering={enterUp(4)} style={styles.actions}>
          {/* ログイン画面から来たときは戻り、ようこそ画面から来たときはログイン画面に置き換える */}
          <Button title="ログイン画面へ" icon="log-in-outline" onPress={() => router.dismissTo("/auth/login")} />
          <Button title="別のメールアドレスで送り直す" variant="ghost" onPress={() => setSentTo(null)} />
        </Animated.View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthIntro
        icon="key-outline"
        title="パスワードの再設定"
        lead="登録したメールアドレスを入力してください。パスワードを決め直すためのリンクをお送りします。"
      />
      <FormCard index={3}>
        <TextField
          label="メールアドレス"
          value={email}
          onChangeText={setEmail}
          placeholder="例: sakura@example.com"
          error={submitted ? emailError : null}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={submit}
        />
      </FormCard>

      <FormError message={error} />

      <Animated.View entering={enterUp(4)}>
        <Button title="再設定のメールを送る" icon="paper-plane-outline" onPress={submit} loading={busy} />
      </Animated.View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  helpTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  helpList: { gap: spacing.sm, marginTop: -spacing.xs },
  helpRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 },
  helpText: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  actions: { gap: spacing.sm },
});
