import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { colors, fontSize, radius, spacing } from "../../theme";
import { Button } from "../Button";
import { PressableScale } from "../ui/PressableScale";
import { Sheet } from "../ui/Sheet";
import { formatShortDateTime } from "./format";

type Props = {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  /** 未設定のときに選び始める日時 */
  initial: () => Date;
  minimumDate?: Date;
  error?: string | null;
};

/** 日付と時刻の入力。Android は日付→時刻の順にダイアログ、iOS はシートで選ぶ（見た目は BirthdayField と揃える） */
export function DateTimeField({ label, value, onChange, initial, minimumDate, error }: Props) {
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date | null>(null);

  const open = () => {
    const start = value ?? initial();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: start,
        mode: "date",
        minimumDate,
        onChange: (event, date) => {
          if (event.type !== "set" || !date) return;
          DateTimePickerAndroid.open({
            value: date,
            mode: "time",
            is24Hour: true,
            onChange: (timeEvent, time) => {
              if (timeEvent.type !== "set" || !time) return;
              const next = new Date(date);
              next.setHours(time.getHours(), time.getMinutes(), 0, 0);
              onChange(next);
            },
          });
        },
      });
      return;
    }
    setDraft(start);
    setIosOpen(true);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <PressableScale
        onPress={open}
        haptic="select"
        scaleTo={0.98}
        style={[styles.field, !!error && styles.fieldError]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatShortDateTime(value) : "未設定"}`}
      >
        <Text style={[styles.value, !value && styles.placeholder]}>{value ? formatShortDateTime(value) : "未設定"}</Text>
        <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
      </PressableScale>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {Platform.OS === "ios" && (
        <Sheet visible={iosOpen} onClose={() => setIosOpen(false)} title={label}>
          <View style={styles.sheetBody}>
            {draft && (
              <DateTimePicker
                value={draft}
                mode="datetime"
                display="spinner"
                locale="ja-JP"
                themeVariant="light"
                minuteInterval={5}
                minimumDate={minimumDate}
                onChange={(_, date) => date && setDraft(date)}
              />
            )}
            <Button
              title="決定"
              onPress={() => {
                if (draft) onChange(draft);
                setIosOpen(false);
              }}
            />
          </View>
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: spacing.xs + 2 },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.2 },
  field: {
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  fieldError: { borderColor: colors.danger },
  value: { flexShrink: 1, fontSize: fontSize.md, color: colors.text, fontWeight: "600" },
  placeholder: { color: colors.textMuted, fontWeight: "400" },
  error: { fontSize: fontSize.sm, color: colors.danger, fontWeight: "600" },
  sheetBody: { paddingHorizontal: spacing.lg, gap: spacing.md, alignItems: "stretch" },
});
