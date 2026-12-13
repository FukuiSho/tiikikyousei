import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import {
  myReaction,
  REACTION_LABELS,
  REACTION_TYPES,
  ReactionMap,
  ReactionType,
  summarizeReactions,
  toggleReaction,
} from "../lib/reactions";
import { colors, fontSize, radius, shadow, spacing } from "../theme";
import { reactionImages } from "./reactionImages";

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
    Haptics.selectionAsync().catch(() => undefined);
    onChange(toggleReaction(mine, type));
  };

  return (
    <View style={styles.row}>
      {summary.map(({ type, count }) => {
        const active = mine === type;
        return (
          <Pressable
            key={type}
            onPress={() => choose(type)}
            accessibilityRole="button"
            accessibilityLabel={`${REACTION_LABELS[type]} ${count}件${active ? "（自分も選択中）" : ""}`}
            style={({ pressed }) => [
              styles.chip,
              small && styles.chipSmall,
              active && styles.chipActive,
              pressed && styles.pressed,
            ]}
          >
            <Image source={reactionImages[type]} style={{ width: iconSize, height: iconSize }} />
            <Text style={[styles.count, active && styles.countActive]}>{count}</Text>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() => setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="リアクションを選ぶ"
        style={({ pressed }) => [styles.chip, small && styles.chipSmall, styles.addChip, pressed && styles.pressed]}
      >
        <Ionicons name="happy-outline" size={iconSize - 2} color={colors.textSecondary} />
        <Ionicons name="add" size={12} color={colors.textSecondary} />
      </Pressable>

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)} accessibilityLabel="閉じる">
          <View style={styles.picker}>
            <Text style={styles.pickerTitle}>リアクションを選ぶ</Text>
            <View style={styles.grid}>
              {REACTION_TYPES.map((type) => (
                <Pressable
                  key={type}
                  onPress={() => {
                    setPickerOpen(false);
                    choose(type);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={REACTION_LABELS[type]}
                  style={({ pressed }) => [styles.option, mine === type && styles.optionActive, pressed && styles.pressed]}
                >
                  <Image source={reactionImages[type]} style={styles.optionImage} />
                  <Text style={styles.optionLabel}>{REACTION_LABELS[type]}</Text>
                </Pressable>
              ))}
            </View>
            {mine && <Text style={styles.pickerHint}>選択中のものをもう一度押すと取り消せます</Text>}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: "transparent",
  },
  chipSmall: { height: 28, paddingHorizontal: spacing.sm },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  addChip: { gap: 0 },
  count: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "600" },
  countActive: { color: colors.primary },
  pressed: { opacity: 0.7 },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center", padding: spacing.xl },
  picker: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    width: "100%",
    maxWidth: 340,
    ...shadow,
  },
  pickerTitle: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text, textAlign: "center", marginBottom: spacing.lg },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.md },
  option: {
    width: "31%",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionImage: { width: 40, height: 40 },
  optionLabel: { marginTop: spacing.xs, fontSize: fontSize.xs, color: colors.textSecondary },
  pickerHint: { marginTop: spacing.lg, fontSize: fontSize.xs, color: colors.textMuted, textAlign: "center" },
});
