import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { EncounterTracker } from "@/src/components/EncounterTracker";
import { LocationProvider } from "@/src/contexts/LocationContext";
import { SessionProvider, useSession } from "@/src/contexts/SessionContext";
import { colors, fontSize } from "@/src/theme";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** 下から重なる画面。Android でも下から滑り込ませ、iOS はカード型のモーダルになる */
const MODAL = { presentation: "modal", animation: "slide_from_bottom" } as const;

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { status } = useSession();
  const ready = status === "ready";

  useEffect(() => {
    if (status !== "loading") SplashScreen.hideAsync().catch(() => undefined);
    // 読み込みが長引いてもスプラッシュで止まり続けないようにする
    const timer = setTimeout(() => SplashScreen.hideAsync().catch(() => undefined), 8000);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <LocationProvider enabled={ready}>
      {ready && <EncounterTracker />}
      <Stack
        screenOptions={{
          headerTintColor: colors.primaryDeep,
          headerTitleStyle: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerBackTitle: "戻る",
          contentStyle: { backgroundColor: colors.background },
          // iOS と同じ横からのスライドを Android でも使い、端末間で手触りを揃える
          animation: "ios_from_right",
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        {/* 起動時の振り分け（読み込み中・エラー表示もここ） */}
        <Stack.Screen name="index" options={{ headerShown: false, animation: "none" }} />

        <Stack.Protected guard={status === "signedOut"}>
          <Stack.Screen name="welcome" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen name="auth/login" options={{ title: "ログイン" }} />
          <Stack.Screen name="auth/reset" options={{ title: "パスワードの再設定" }} />
        </Stack.Protected>

        {/* 新規登録は、未ログインのときと、匿名で使っている人がメールアドレスを登録するときに使う */}
        <Stack.Protected guard={status === "signedOut" || ready}>
          <Stack.Screen name="auth/signup" options={{ title: "新規登録" }} />
        </Stack.Protected>

        <Stack.Protected guard={status === "needsOnboarding"}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, animation: "fade" }} />
        </Stack.Protected>

        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen
            name="compose"
            options={{ ...MODAL, title: "投稿する", gestureEnabled: Platform.OS === "ios" }}
          />
          <Stack.Screen name="post/[id]" options={{ ...MODAL, title: "投稿" }} />
          <Stack.Screen name="user/[id]" options={{ title: "プロフィール" }} />
          <Stack.Screen name="profile-edit" options={{ ...MODAL, title: "プロフィールを編集" }} />
          <Stack.Screen name="settings" options={{ title: "設定" }} />
          <Stack.Screen name="furufuru" options={{ ...MODAL, headerShown: false, gestureEnabled: Platform.OS === "ios" }} />
          <Stack.Screen name="friends/add" options={{ ...MODAL, title: "友達を追加" }} />
          <Stack.Screen name="event/new" options={{ ...MODAL, title: "イベントを募集", gestureEnabled: Platform.OS === "ios" }} />
          <Stack.Screen name="event/[id]" options={{ title: "イベント" }} />
          <Stack.Screen name="demo" options={{ title: "デモを体験" }} />
        </Stack.Protected>

        <Stack.Screen name="terms" options={{ ...MODAL, title: "利用規約とガイドライン" }} />
        <Stack.Screen name="+not-found" options={{ title: "ページが見つかりません" }} />
      </Stack>
      <StatusBar style="dark" />
    </LocationProvider>
  );
}
