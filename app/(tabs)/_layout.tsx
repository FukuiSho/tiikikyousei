import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs, useRouter } from "expo-router";
import React from "react";

import { HeaderButton } from "@/src/components/HeaderButton";
import { useSession } from "@/src/contexts/SessionContext";
import { colors, fontSize } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const tabIcon = (active: IconName, inactive: IconName) => {
  function TabIcon({ color, focused, size }: { color: string; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : inactive} size={size} color={color} />;
  }
  return TabIcon;
};

export default function TabLayout() {
  const { status } = useSession();
  const router = useRouter();
  if (status !== "ready") return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: fontSize.xs, fontWeight: "600" },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        headerTitleStyle: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="map"
        options={{ title: "地図", headerShown: false, tabBarIcon: tabIcon("map", "map-outline") }}
      />
      <Tabs.Screen
        name="encounters"
        options={{ title: "すれ違い", tabBarIcon: tabIcon("people", "people-outline") }}
      />
      <Tabs.Screen
        name="mypage"
        options={{
          title: "マイページ",
          tabBarIcon: tabIcon("person-circle", "person-circle-outline"),
          headerRight: () => (
            <HeaderButton icon="settings-outline" accessibilityLabel="設定" onPress={() => router.push("/settings")} />
          ),
          headerRightContainerStyle: { paddingRight: 12 },
        }}
      />
    </Tabs>
  );
}
