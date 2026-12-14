import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, fontSize, radius, spacing } from "../../theme";
import { tierLevelLabel, type TierProgress as TierProgressData } from "./homeLogic";

const NODE = 22;
const COL = 64;

/** 吹き出しに出す「すれ違いで見られる範囲」。1 回・3 回・5 回の段階と、次までの回数 */
export function TierProgress({ progress, isFriend }: { progress: TierProgressData; isFriend: boolean }) {
  const caption = isFriend
    ? "友達なので、すべて見られます"
    : progress.allOpen || progress.remaining === null
      ? "すべての項目が見られます"
      : null;

  return (
    <View style={styles.box}>
      <View style={styles.headRow}>
        <Text style={styles.title}>すれ違いで見られる範囲</Text>
        {caption ? (
          <Text style={styles.captionDone}>{caption}</Text>
        ) : (
          <Text style={styles.caption}>
            あと<Text style={styles.captionStrong}>{progress.remaining}回</Text>で{progress.nextLabel}
          </Text>
        )}
      </View>
      <View style={styles.track} accessible accessibilityLabel={progress.steps.map((s) => `${s.at}回で${s.label}${s.reached ? "、見られます" : ""}`).join("。")}>
        {progress.steps.map((step, i) => (
          <React.Fragment key={step.at}>
            {i > 0 ? (
              <View style={styles.segment}>
                <View style={[styles.segmentFill, { width: `${Math.round(progress.segments[i - 1] * 100)}%` }]} />
              </View>
            ) : null}
            <View style={styles.col}>
              <View style={[styles.node, step.reached && styles.nodeOn]}>
                {step.reached ? (
                  <Ionicons name="checkmark" size={13} color={colors.white} />
                ) : (
                  <Ionicons name="lock-closed" size={10} color={colors.textMuted} />
                )}
              </View>
              <Text style={[styles.stepLabel, step.reached && styles.stepLabelOn]} numberOfLines={1}>
                {step.short}
              </Text>
              <Text style={styles.stepAt}>{step.at}回</Text>
            </View>
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

/** 一覧の行に出す小さな段階のしるし（点 3 つと短い名前） */
export function TierBadge({ level }: { level: number }) {
  return (
    <View style={styles.badge} accessible accessibilityLabel={`公開段階 ${tierLevelLabel(level)}`}>
      <View style={styles.pips}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={[styles.pip, n <= level && styles.pipOn]} />
        ))}
      </View>
      <Text style={[styles.badgeText, level >= 3 && styles.badgeTextFull]}>{tierLevelLabel(level)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  title: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textSecondary },
  caption: { flexShrink: 1, fontSize: fontSize.xs, fontWeight: "700", color: colors.textSecondary, textAlign: "right" },
  captionStrong: { color: colors.accent, fontWeight: "900" },
  captionDone: { flexShrink: 1, fontSize: fontSize.xs, fontWeight: "800", color: colors.primary, textAlign: "right" },
  track: { flexDirection: "row", alignItems: "flex-start" },
  col: { width: COL, alignItems: "center", gap: 2, zIndex: 1 },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 2,
  },
  nodeOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  // 線は両隣の丸の中心までつなぐ
  segment: {
    flex: 1,
    height: 3,
    marginTop: NODE / 2 - 1.5,
    marginHorizontal: -(COL - NODE) / 2,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  segmentFill: { height: "100%", backgroundColor: colors.primary },
  stepLabel: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textMuted },
  stepLabelOn: { color: colors.text },
  stepAt: { fontSize: 10, fontWeight: "700", color: colors.textMuted, fontVariant: ["tabular-nums"] },

  badge: { flexDirection: "row", alignItems: "center", gap: 5 },
  pips: { flexDirection: "row", gap: 2 },
  pip: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  pipOn: { backgroundColor: colors.primary },
  badgeText: { fontSize: fontSize.xs, fontWeight: "700", color: colors.textSecondary },
  badgeTextFull: { color: colors.primary },
});
