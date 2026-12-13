import { Stack, useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Keyboard, StyleSheet } from "react-native";
import Animated from "react-native-reanimated";

import { AuthIntro, AuthLayout, FormCard, FormError, Notice, PasswordField, TextLink } from "@/src/components/auth/AuthParts";
import { validateEmail, validateNewPassword } from "@/src/components/auth/validate";
import { Button } from "@/src/components/Button";
import { TextField } from "@/src/components/TextField";
import { useSession } from "@/src/contexts/SessionContext";
import { useAuthAction } from "@/src/hooks/useAuthAction";
import { DISPLAY_NAME_MAX } from "@/src/lib/constants";
import { validateDisplayName } from "@/src/lib/validation";
import { enterUp, haptic } from "@/src/motion";
import { PASSWORD_MIN_LENGTH, signUpWithEmail } from "@/src/services/auth";
import { spacing } from "@/src/theme";

/**
 * 新規登録。未ログインから来たときはアカウントを作り、
 * 匿名で使っている人が設定から来たときは、今のアカウントにメールアドレスを結びつける。
 */
export default function SignupScreen() {
  const { status, isAnonymous, profile } = useSession();
  const router = useRouter();
  // 登録に成功すると匿名ではなくなるので、開いた時点の状態で画面の種類を決めておく
  const [upgrade] = useState(() => status === "ready" && isAnonymous);
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const { busy, error, run } = useAuthAction();

  const errors = {
    nickname: upgrade ? null : validateDisplayName(nickname),
    email: validateEmail(email),
    password: validateNewPassword(password),
  };

  const submit = async () => {
    Keyboard.dismiss();
    setSubmitted(true);
    if (errors.nickname || errors.email || errors.password) {
      haptic.warning();
      return;
    }
    // 引き継ぎのときはプロフィールの名前をそのまま使う
    const name = upgrade ? (profile?.displayName ?? "") : nickname;
    const ok = await run(() => signUpWithEmail(name, email, password));
    // 未ログインからの登録は、セッションの切り替わりでプロフィール登録へ自動で移る
    if (!ok || !upgrade) return;
    haptic.success();
    router.back();
    Alert.alert(
      "メールアドレスを登録しました",
      "今のデータはそのまま使えます。機種変更などのときは、このメールアドレスとパスワードでログインしてください。"
    );
  };

  const title = upgrade ? "メールアドレスを登録" : "新規登録";

  return (
    <AuthLayout>
      <Stack.Screen options={{ title }} />
      <AuthIntro
        icon={upgrade ? "shield-checkmark-outline" : "person-add-outline"}
        title={upgrade ? "メールアドレスを登録" : "アカウントを作成"}
        lead={
          upgrade
            ? "登録しておくと、機種変更やアプリを入れ直したあとも、ログインして続きから使えます。"
            : "メールアドレスで登録すると、機種変更してもログインして続きから使えます。"
        }
      />

      <FormCard index={3}>
        {upgrade && <Notice icon="sync-outline">今のデータはそのまま引き継がれます。</Notice>}
        {!upgrade && (
          <TextField
            label="ニックネーム"
            value={nickname}
            onChangeText={setNickname}
            placeholder="例: さくら"
            limit={DISPLAY_NAME_MAX}
            error={submitted ? errors.nickname : null}
            autoCorrect={false}
            autoComplete="nickname"
            textContentType="nickname"
          />
        )}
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
        <PasswordField
          value={password}
          onChangeText={setPassword}
          placeholder={`${PASSWORD_MIN_LENGTH}文字以上`}
          error={submitted ? errors.password : null}
          hint={`${PASSWORD_MIN_LENGTH}文字以上で、ほかのサービスと違うものにしてください`}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
      </FormCard>

      <FormError message={error} />

      <Animated.View entering={enterUp(4)}>
        <Button
          title={upgrade ? "登録する" : "登録してはじめる"}
          icon={upgrade ? "checkmark" : "sparkles"}
          onPress={submit}
          loading={busy}
        />
      </Animated.View>

      {!upgrade && (
        <Animated.View entering={enterUp(5)} style={styles.footer}>
          <TextLink title="すでにアカウントをお持ちの方はログイン" onPress={() => router.replace("/auth/login")} />
        </Animated.View>
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: "center", marginTop: -spacing.xs },
});
