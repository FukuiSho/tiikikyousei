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
          headerTintColor: colors.primary,
          headerTitleStyle: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
          headerStyle: { backgroundColor: colors.surface },
          headerShadowVisible: false,
          headerBackTitle: "戻る",
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {/* 起動時の振り分け（読み込み中・エラー表示もここ） */}
        <Stack.Screen name="index" options={{ headerShown: false, animation: "none" }} />

        <Stack.Protected guard={status === "needsOnboarding"}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, animation: "fade" }} />
        </Stack.Protected>

        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen
            name="compose"
            options={{ presentation: "modal", title: "投稿する", gestureEnabled: Platform.OS === "ios" }}
          />
          <Stack.Screen name="post/[id]" options={{ presentation: "modal", title: "投稿" }} />
          <Stack.Screen name="user/[id]" options={{ title: "プロフィール" }} />
          <Stack.Screen name="profile-edit" options={{ presentation: "modal", title: "プロフィールを編集" }} />
          <Stack.Screen name="settings" options={{ title: "設定" }} />
        </Stack.Protected>

        <Stack.Screen name="terms" options={{ title: "利用規約とガイドライン", presentation: "modal" }} />
        <Stack.Screen name="+not-found" options={{ title: "ページが見つかりません" }} />
      </Stack>
      <StatusBar style="dark" />
    </LocationProvider>
  );
}
