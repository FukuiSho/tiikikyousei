import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import {
  myReaction,
  REACTION_LABELS,
  REACTION_TYPES,
  ReactionMap,
  ReactionType,
  summarizeReactions,
  toggleReaction,
} from "../lib/reactions";
import { enterDown, enterPop, exitPop, haptic, layoutSpring } from "../motion";
import { colors, fontSize, radius, spacing } from "../theme";
import { reactionImages } from "./reactionImages";
import { PressableScale } from "./ui/PressableScale";
import { Sheet } from "./ui/Sheet";

type Props = {
  reactions: ReactionMap;
  uid: string;
  blockedUserIds: ReadonlySet<string>;
  /** 新しい自分のリアクション（null は取り消し） */
  onChange: (next: ReactionType | null) => void;
  small?: boolean;
};

/** リアクションの一覧と追加ボタン。押すと自分のリアクションを付け外しする */
export function ReactionBar({ reactions, uid, blockedUserIds, onChange, small }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const summary = summarizeReactions(reactions, blockedUserIds);
  const mine = myReaction(reactions, uid);
  const iconSize = small ? 16 : 20;

  const choose = (type: ReactionType) => {
    const next = toggleReaction(mine, type);
    if (next) haptic.medium();
    else haptic.select();
    onChange(next);
  };

  return (
    <Animated.View style={styles.row} layout={layoutSpring}>
      {summary.map(({ type, count }) => (
        <Chip
          key={type}
          type={type}
          count={count}
          active={mine === type}
          small={small}
          iconSize={iconSize}
          onPress={() => choose(type)}
        />
      ))}
      <Animated.View layout={layoutSpring}>
        <PressableScale
          onPress={() => setPickerOpen(true)}
          haptic="select"
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel="リアクションを選ぶ"
          style={[styles.chip, small && styles.chipSmall, styles.addChip]}
        >
          <Ionicons name="happy-outline" size={iconSize - 2} color={colors.textSecondary} />
          <Ionicons name="add" size={12} color={colors.textSecondary} />
        </PressableScale>
      </Animated.View>

      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="リアクションを選ぶ">
        <View style={styles.grid}>
          {REACTION_TYPES.map((type, i) => {
            const selected = mine === type;
            return (
              <Animated.View key={type} entering={pickerOpen ? enterPop(i * 35) : undefined} style={styles.optionSlot}>
                <PressableScale
                  onPress={() => {
                    setPickerOpen(false);
                    choose(type);
                  }}
                  haptic={false}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={REACTION_LABELS[type]}
                  style={[styles.option, selected && styles.optionActive]}
                >
                  <Image source={reactionImages[type]} style={styles.optionImage} />
                  <Text style={[styles.optionLabel, selected && styles.optionLabelActive]}>{REACTION_LABELS[type]}</Text>
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>
        {mine && (
          <Animated.Text entering={enterDown(200)} style={styles.pickerHint}>
            選択中のものをもう一度押すと取り消せます
          </Animated.Text>
        )}
      </Sheet>
    </Animated.View>
  );
}

type ChipProps = {
  type: ReactionType;
  count: number;
  active: boolean;
  small?: boolean;
  iconSize: number;
  onPress: () => void;
};

/** リアクション 1 種類分。自分が付けた瞬間にアイコンが一瞬だけ小さく沈んで戻る（拡大はしない） */
function Chip({ type, count, active, small, iconSize, onPress }: ChipProps) {
  const bounce = useSharedValue(1);
  const wasActive = useRef(active);

  useEffect(() => {
    if (active && !wasActive.current) {
      bounce.set(withSequence(withTiming(0.88, { duration: 90 }), withTiming(1, { duration: 150 })));
    }
    wasActive.current = active;
  }, [active, bounce]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));

  return (
    <Animated.View entering={enterPop()} exiting={exitPop} layout={layoutSpring}>
      <PressableScale
        onPress={onPress}
        haptic={false}
        scaleTo={0.88}
        accessibilityRole="button"
        accessibilityLabel={`${REACTION_LABELS[type]} ${count}件${active ? "（自分も選択中）" : ""}`}
        style={[styles.chip, small && styles.chipSmall, active && styles.chipActive]}
      >
        <Animated.View style={iconStyle}>
          <Image source={reactionImages[type]} style={{ width: iconSize, height: iconSize }} />
        </Animated.View>
        <Animated.Text key={count} entering={enterDown()} style={[styles.count, active && styles.countActive]}>
          {count}
        </Animated.Text>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 1,
    paddingHorizontal: spacing.sm + 4,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  chipSmall: { height: 30, paddingHorizontal: spacing.sm + 2 },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  addChip: { gap: 0, backgroundColor: colors.surface, borderColor: colors.border, borderStyle: "dashed" },
  count: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "700", fontVariant: ["tabular-nums"] },
  countActive: { color: colors.primaryDeep },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
  },
  optionSlot: { width: "31%" },
  option: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionImage: { width: 44, height: 44 },
  optionLabel: { marginTop: spacing.sm, fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "700" },
  optionLabelActive: { color: colors.primaryDeep },
  pickerHint: {
    marginTop: spacing.lg,
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: "center",
    paddingHorizontal: spacing.xl,
  },
});
