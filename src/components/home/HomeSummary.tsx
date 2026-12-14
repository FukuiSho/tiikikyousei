import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { enterFade, enterUp } from "../../motion";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { type DayPeriod, greetingFor, type TodaySummary, todayLead } from "./homeLogic";

const PERIOD_ICON: Record<DayPeriod, keyof typeof Ionicons.glyphMap> = {
  morning: "partly-sunny-outline",
  day: "sunny-outline",
  evening: "cloudy-night-outline",
  night: "moon-outline",
};

type StatProps = {
  label: string;
  value: number;
  unit: string;
  /** 数字の色（強調したいときだけ） */
  tone?: string;
  caption?: string;
};

function Stat({ label, value, unit, tone, caption }: StatProps) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}${unit}${caption ? `、${caption}` : ""}`}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.valueRow}>
        {/* 数字が変わったときだけ、ふわっと入れ替える */}
        <Animated.Text key={value} entering={enterFade()} style={[styles.value, tone ? { color: tone } : null]}>
          {value}
        </Animated.Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>
      {caption ? (
        <Text style={styles.caption} numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

/** ホーム上部のあいさつと今日の要約 */
export function HomeSummary({ name, period, summary }: { name: string; period: DayPeriod; summary: TodaySummary }) {
  return (
    <Animated.View entering={enterUp(0)} style={styles.card}>
      <View style={styles.greetRow}>
        <View style={styles.periodIcon}>
          <Ionicons name={PERIOD_ICON[period]} size={20} color={colors.primary} />
        </View>
        <View style={styles.greetBody}>
          <Text style={styles.greeting} numberOfLines={1} accessibilityRole="header">
            {greetingFor(period)}
            {name ? `、${name}さん` : ""}
          </Text>
          <Text style={styles.lead}>{todayLead(summary)}</Text>
        </View>
      </View>
      <View style={styles.stats}>
        <Stat label="今日すれ違った" value={summary.today} unit="人" tone={summary.today > 0 ? colors.primary : undefined} />
        <View style={styles.divider} />
        <Stat
          label="新しい訪問者"
          value={summary.newcomers}
          unit="人"
          tone={summary.newcomers > 0 ? colors.accent : undefined}
        />
        <View style={styles.divider} />
        <Stat label="これまで" value={summary.people} unit="人" caption={`合計 ${summary.total}回`} />
      </View>
    </Animated.View>
  );
}

const ICON = 40;

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  greetRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  periodIcon: {
    width: ICON,
    height: ICON,
    borderRadius: ICON / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  greetBody: { flex: 1, gap: 2 },
  greeting: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
  lead: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
  stats: { flexDirection: "row", alignItems: "stretch" },
  divider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.sm },
  stat: { flex: 1, gap: 2 },
  statLabel: { fontSize: fontSize.xs, fontWeight: "700", color: colors.textMuted },
  valueRow: { flexDirection: "row", alignItems: "baseline", gap: 2 },
  value: {
    fontSize: fontSize.xxl,
    fontWeight: "800",
    color: colors.text,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.5,
  },
  unit: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  caption: { fontSize: fontSize.xs, fontWeight: "600", color: colors.textMuted, fontVariant: ["tabular-nums"] },
});
