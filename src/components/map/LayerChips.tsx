import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { colors, fontSize, radius, spacing } from "../../theme";
import { PressableScale } from "../ui/PressableScale";
import { PIN_COLORS } from "./mapStyle";

export type MapLayer = "posts" | "people" | "friends" | "events" | "memories";

export type LayerVisibility = Record<MapLayer, boolean>;

export const ALL_LAYERS_ON: LayerVisibility = { posts: true, people: true, friends: true, events: true, memories: true };

const LAYERS: { key: MapLayer; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { key: "posts", label: "投稿", icon: "chatbubble-ellipses", color: PIN_COLORS.post },
  { key: "people", label: "近くの人", icon: "person", color: PIN_COLORS.person },
  { key: "friends", label: "友達", icon: "heart", color: PIN_COLORS.friend },
  { key: "events", label: "イベント", icon: "people", color: PIN_COLORS.event },
  { key: "memories", label: "思い出", icon: "images", color: PIN_COLORS.memory },
];

type Props = {
  value: LayerVisibility;
  onToggle: (layer: MapLayer) => void;
  /** 表示中の件数（分からないものは省く） */
  counts?: Partial<Record<MapLayer, number>>;
};

/** 地図に出すものの切り替え（横に並んだチップ） */
export function LayerChips({ value, onToggle, counts }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {LAYERS.map((layer) => {
        const on = value[layer.key];
        const count = counts?.[layer.key];
        return (
          <PressableScale
            key={layer.key}
            onPress={() => onToggle(layer.key)}
            haptic="select"
            scaleTo={0.95}
            style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
            accessibilityRole="switch"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${layer.label}を地図に表示`}
          >
            <View style={[styles.icon, { backgroundColor: on ? layer.color : colors.border }]}>
              <Ionicons name={layer.icon} size={11} color={colors.white} />
            </View>
            <Text style={[styles.text, !on && styles.textOff]}>{layer.label}</Text>
            {on && count !== undefined && count > 0 ? <Text style={styles.count}>{count > 99 ? "99+" : count}</Text> : null}
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: 2 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingLeft: 6,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipOn: { backgroundColor: colors.surface, borderColor: colors.border },
  chipOff: { backgroundColor: colors.glass, borderColor: colors.glassBorder },
  icon: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  text: { fontSize: fontSize.xs + 1, fontWeight: "800", color: colors.text },
  textOff: { color: colors.textMuted, fontWeight: "700" },
  count: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textSecondary, fontVariant: ["tabular-nums"] },
});
