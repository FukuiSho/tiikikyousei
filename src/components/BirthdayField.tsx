import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { displayBirthday, formatBirthday, parseBirthday, zodiacSign } from "../lib/profile";
import { colors, fontSize, radius, spacing } from "../theme";
import { Button } from "./Button";

type Props = { value: string | null; onChange: (value: string | null) => void };

const DEFAULT_DATE = new Date(2000, 0, 1);
const MIN_DATE = new Date(1900, 0, 1);

/** 誕生日の入力（星座も表示する） */
export function BirthdayField({ value, onChange }: Props) {
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDraft, setIosDraft] = useState<Date>(DEFAULT_DATE);
  const insets = useSafeAreaInsets();
  const current = parseBirthday(value);
  const sign = zodiacSign(value);

  const open = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: current ?? DEFAULT_DATE,
        mode: "date",
        maximumDate: new Date(),
        minimumDate: MIN_DATE,
        onChange: (event, date) => {
          if (event.type === "set" && date) onChange(formatBirthday(date));
        },
      });
      return;
    }
    setIosDraft(current ?? DEFAULT_DATE);
    setIosOpen(true);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>誕生日</Text>
      <View style={styles.row}>
        <Pressable
          onPress={open}
          style={({ pressed }) => [styles.field, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`誕生日: ${displayBirthday(value) ?? "未設定"}`}
        >
          <Text style={[styles.value, !value && styles.placeholder]}>{displayBirthday(value) ?? "未設定"}</Text>
          <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
        </Pressable>
        {value && (
          <Pressable onPress={() => onChange(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="誕生日を消す">
            <Ionicons name="close-circle" size={22} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {sign && <Text style={styles.hint}>星座: {sign}（誕生日から自動で決まります）</Text>}

      {Platform.OS === "ios" && (
        <Modal visible={iosOpen} transparent animationType="slide" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)} accessibilityLabel="閉じる" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <DateTimePicker
              value={iosDraft}
              mode="date"
              display="spinner"
              locale="ja-JP"
              maximumDate={new Date()}
              minimumDate={MIN_DATE}
              onChange={(_, date) => date && setIosDraft(date)}
            />
            <Button
              title="決定"
              onPress={() => {
                onChange(formatBirthday(iosDraft));
                setIosOpen(false);
              }}
            />
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  field: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  value: { fontSize: fontSize.md, color: colors.text },
  placeholder: { color: colors.textMuted },
  hint: { fontSize: fontSize.xs, color: colors.textMuted },
  pressed: { opacity: 0.7 },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
