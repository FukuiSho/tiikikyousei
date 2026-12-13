import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { enterPop } from "../motion";
import { colors, fontSize, MIN_TOUCH, radius, spacing } from "../theme";
import { PressableScale } from "./ui/PressableScale";
import { Sheet } from "./ui/Sheet";

type Props = {
  label: string;
  value: string | null;
  options: readonly string[];
  onChange: (value: string | null) => void;
  placeholder?: string;
};

/** 選択肢から 1 つ選ぶ入力欄（未設定に戻すこともできる）。下から出るシートで選ぶ */
export function SelectField({ label, value, options, onChange, placeholder = "未設定" }: Props) {
  const [open, setOpen] = useState(false);

  const select = (next: string | null) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <PressableScale
        onPress={() => setOpen(true)}
        haptic="select"
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? placeholder}`}
        style={styles.field}
      >
        <Text style={[styles.value, !value && styles.placeholder]}>{value ?? placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </PressableScale>

      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <FlatList
          data={[null, ...options]}
          keyExtractor={(item) => item ?? "__none__"}
          style={styles.listBox}
          contentContainerStyle={styles.list}
          initialScrollIndex={Math.max(0, options.indexOf(value ?? "") + 1 - 3)}
          getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
          renderItem={({ item }) => {
            const selected = item === value;
            return (
              <PressableScale
                onPress={() => select(item)}
                haptic="select"
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.option, selected && styles.optionSelected]}
              >
                <Text style={[styles.optionText, !item && styles.placeholder, selected && styles.selectedText]}>
                  {item ?? placeholder}
                </Text>
                {selected && (
                  <Animated.View entering={enterPop()}>
                    <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                  </Animated.View>
                )}
              </PressableScale>
            );
          }}
        />
      </Sheet>
    </View>
  );
}

const ROW = MIN_TOUCH + 8;

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.2 },
  field: {
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md + 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  value: { fontSize: fontSize.md, color: colors.text },
  placeholder: { color: colors.textMuted },
  listBox: { flexGrow: 0, flexShrink: 1 },
  list: { paddingHorizontal: spacing.md },
  option: {
    height: ROW,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionSelected: { backgroundColor: colors.primarySoft },
  optionText: { fontSize: fontSize.md, color: colors.text },
  selectedText: { color: colors.primaryDeep, fontWeight: "800" },
});
