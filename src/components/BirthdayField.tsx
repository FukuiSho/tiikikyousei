import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { displayBirthday, formatBirthday, parseBirthday, zodiacSign } from "../lib/profile";
import { enterDown, enterPop, exitFade, exitPop, layoutSpring } from "../motion";
import { colors, fontSize, HIT_SLOP, radius, spacing } from "../theme";
import { Button } from "./Button";
import { PressableScale } from "./ui/PressableScale";
import { Sheet } from "./ui/Sheet";

type Props = { value: string | null; onChange: (value: string | null) => void };

const DEFAULT_DATE = new Date(2000, 0, 1);
const MIN_DATE = new Date(1900, 0, 1);

/** 誕生日の入力（星座も表示する）。見た目は SelectField と揃える */
export function BirthdayField({ value, onChange }: Props) {
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDraft, setIosDraft] = useState<Date>(DEFAULT_DATE);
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
        {/* 消すボタンの出入りで幅が変わるので、なめらかに詰める */}
        <Animated.View layout={layoutSpring} style={styles.grow}>
          <PressableScale
            onPress={open}
            haptic="select"
            scaleTo={0.98}
            style={styles.field}
            accessibilityRole="button"
            accessibilityLabel={`誕生日: ${displayBirthday(value) ?? "未設定"}`}
          >
            <Text style={[styles.value, !value && styles.placeholder]}>{displayBirthday(value) ?? "未設定"}</Text>
            <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
          </PressableScale>
        </Animated.View>
        {value ? (
          <Animated.View entering={enterPop()} exiting={exitPop}>
            <PressableScale
              onPress={() => onChange(null)}
              hitSlop={HIT_SLOP}
              haptic="select"
              scaleTo={0.85}
              style={styles.clear}
              accessibilityRole="button"
              accessibilityLabel="誕生日を消す"
            >
              <Ionicons name="close-circle" size={22} color={colors.textMuted} />
            </PressableScale>
          </Animated.View>
        ) : null}
      </View>
      {sign ? (
        <Animated.View entering={enterDown()} exiting={exitFade} style={styles.signChip}>
          <Ionicons name="sparkles" size={12} color={colors.primaryDeep} />
          <Text style={styles.hint}>星座: {sign}（誕生日から自動で決まります）</Text>
        </Animated.View>
      ) : null}

      {Platform.OS === "ios" && (
        <Sheet visible={iosOpen} onClose={() => setIosOpen(false)} title="誕生日">
          <View style={styles.sheetBody}>
            <DateTimePicker
              value={iosDraft}
              mode="date"
              display="spinner"
              locale="ja-JP"
              themeVariant="light"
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
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  grow: { flex: 1 },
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
  clear: { padding: spacing.xs },
  signChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  hint: { fontSize: fontSize.xs, color: colors.primaryDeep, fontWeight: "600" },
  sheetBody: { paddingHorizontal: spacing.lg, gap: spacing.md },
});
