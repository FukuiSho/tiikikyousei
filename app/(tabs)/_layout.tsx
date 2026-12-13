import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import React from "react";

import { FloatingTabBar } from "@/src/components/ui/FloatingTabBar";
import { useSession } from "@/src/contexts/SessionContext";
import { colors } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const tabIcon = (active: IconName, inactive: IconName) => {
  function TabIcon({ color, focused, size }: { color: string; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : inactive} size={size} color={color} />;
  }
  return TabIcon;
};

/** 各タブの画面は自前の見出し（大きなタイトル＋すりガラスの小見出し）を持つので、ネイティブのヘッダーは出さない */
export default function TabLayout() {
  const { status } = useSession();
  if (status !== "ready") return <Redirect href="/" />;

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: "shift",
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="map" options={{ title: "地図", tabBarIcon: tabIcon("map", "map-outline") }} />
      <Tabs.Screen name="encounters" options={{ title: "すれ違い", tabBarIcon: tabIcon("people", "people-outline") }} />
      <Tabs.Screen
        name="mypage"
        options={{ title: "マイページ", tabBarIcon: tabIcon("person-circle", "person-circle-outline") }}
      />
    </Tabs>
  );
}
