import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { AuthIntro, AuthLayout, FormCard, FormError, PasswordField, TextLink } from "@/src/components/auth/AuthParts";
import { validateCurrentPassword, validateEmail } from "@/src/components/auth/validate";
import { Button } from "@/src/components/Button";
import { TextField } from "@/src/components/TextField";
import { useAuthAction } from "@/src/hooks/useAuthAction";
import { enterUp, haptic } from "@/src/motion";
import { signInWithEmail } from "@/src/services/auth";
import { spacing } from "@/src/theme";

/** メールアドレスとパスワードでログインする */
export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const { busy, error, run } = useAuthAction();

  const errors = { email: validateEmail(email), password: validateCurrentPassword(password) };

  const submit = () => {
    Keyboard.dismiss();
    setSubmitted(true);
    if (errors.email || errors.password) {
      haptic.warning();
      return;
    }
    // 成功するとセッションが切り替わり、行き先（地図・プロフィール登録）へ自動で移る
    run(() => signInWithEmail(email, password));
  };

  const openReset = () => {
    // 入力済みのメールアドレスは再設定の画面に引き継ぐ
    const typed = email.trim();
    router.push(typed ? { pathname: "/auth/reset", params: { email: typed } } : "/auth/reset");
  };

  return (
    <AuthLayout>
      <AuthIntro icon="log-in-outline" title="おかえりなさい" lead="登録したメールアドレスとパスワードを入力してください。" />

      <FormCard index={3}>
        <TextField
          label="メールアドレス"
          value={email}
          onChangeText={setEmail}
          placeholder="例: sakura@example.com"
          error={submitted ? errors.email : null}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
        <View style={styles.passwordBlock}>
          <PasswordField
            value={password}
            onChangeText={setPassword}
            error={submitted ? errors.password : null}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <View style={styles.forgot}>
            <TextLink title="パスワードを忘れてしまった" onPress={openReset} />
          </View>
        </View>
      </FormCard>

      <FormError message={error} />

      <Animated.View entering={enterUp(4)}>
        <Button title="ログイン" icon="log-in-outline" onPress={submit} loading={busy} />
      </Animated.View>

      <Animated.View entering={enterUp(5)} style={styles.footer}>
        <TextLink title="はじめての方は新規登録" onPress={() => router.replace("/auth/signup")} />
      </Animated.View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  passwordBlock: { gap: spacing.xs },
  forgot: { alignItems: "flex-end" },
  footer: { alignItems: "center", marginTop: -spacing.xs },
});
