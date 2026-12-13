import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs, useRouter } from "expo-router";
import React, { useEffect } from "react";
import type { ColorValue } from "react-native";

import { FloatingTabBar } from "@/src/components/ui/FloatingTabBar";
import { useSession } from "@/src/contexts/SessionContext";
import { useNewEncounterCount } from "@/src/hooks/useEncounterBadge";
import { clearShake } from "@/src/services/furufuru";
import { colors } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const tabIcon = (active: IconName, inactive: IconName) => {
  function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : inactive} size={size} color={typeof color === "number" ? undefined : (color ?? undefined)} />;
  }
  return TabIcon;
};

/** 各タブの画面は自前の見出し（大きなタイトル＋すりガラスの小見出し）を持つので、ネイティブのヘッダーは出さない */
export default function TabLayout() {
  const { status, user } = useSession();
  if (status !== "ready" || !user) return <Redirect href="/" />;
  return <ReadyTabs uid={user.uid} />;
}

function ReadyTabs({ uid }: { uid: string }) {
  const router = useRouter();
  const newEncounters = useNewEncounterCount(uid);

  // ふるふるの途中でアプリが終了すると合図（位置）が残るので、起動時に消しておく
  useEffect(() => {
    clearShake(uid);
  }, [uid]);

  return (
    <Tabs
      tabBar={(props) => (
        <FloatingTabBar
          {...props}
          centerAction={{ icon: "hand-left", label: "ふるふる", onPress: () => router.push("/furufuru") }}
        />
      )}
      screenOptions={{
        headerShown: false,
        animation: "fade",
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="map" options={{ title: "地図", tabBarIcon: tabIcon("map", "map-outline") }} />
      <Tabs.Screen name="search" options={{ title: "検索", tabBarIcon: tabIcon("search", "search-outline") }} />
      <Tabs.Screen
        name="encounters"
        options={{
          title: "ホーム",
          tabBarIcon: tabIcon("home", "home-outline"),
          tabBarBadge: newEncounters > 0 ? (newEncounters > 99 ? "99+" : newEncounters) : undefined,
        }}
      />
      <Tabs.Screen
        name="mypage"
        options={{ title: "マイページ", tabBarIcon: tabIcon("person-circle", "person-circle-outline") }}
      />
    </Tabs>
  );
}
