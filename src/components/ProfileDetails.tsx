import React from "react";
import { StyleSheet, Text, View } from "react-native";

import type { UserProfile } from "../lib/models";
import { displayBirthday, zodiacSign } from "../lib/profile";
import { colors, fontSize, radius, spacing } from "../theme";

/** プロフィールの詳細項目（設定されている項目だけ表示する） */
export function ProfileDetails({ profile, emptyText }: { profile: UserProfile; emptyText?: string }) {
  const rows: [string, string | null][] = [
    ["性別", profile.gender],
    ["血液型", profile.bloodType],
    ["誕生日", displayBirthday(profile.birthday)],
    ["星座", zodiacSign(profile.birthday)],
    ["出身地", profile.hometown],
  ];
  const filled = rows.filter((r): r is [string, string] => !!r[1]);
  const hasText = !!profile.selfIntroduction || !!profile.worries || profile.tags.length > 0;

  if (filled.length === 0 && !hasText) {
    return emptyText ? <Text style={styles.empty}>{emptyText}</Text> : null;
  }

  return (
    <View style={styles.wrap}>
      {profile.selfIntroduction ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>自己紹介</Text>
          <Text style={styles.blockText}>{profile.selfIntroduction}</Text>
        </View>
      ) : null}
      {profile.tags.length > 0 && (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>興味・趣味</Text>
          <View style={styles.tags}>
            {profile.tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
      {filled.length > 0 && (
        <View style={styles.table}>
          {filled.map(([label, value]) => (
            <View key={label} style={styles.row}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text style={styles.rowValue}>{value}</Text>
            </View>
          ))}
        </View>
      )}
      {profile.worries ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>いまの悩み</Text>
          <Text style={styles.blockText}>{profile.worries}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  empty: { fontSize: fontSize.sm, color: colors.textMuted },
  block: { gap: spacing.xs },
  blockTitle: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  blockText: { fontSize: fontSize.md, color: colors.text, lineHeight: 22 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  tagText: { fontSize: fontSize.sm, color: colors.primary, fontWeight: "600" },
  table: { borderRadius: radius.md, backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.md },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLabel: { fontSize: fontSize.sm, color: colors.textSecondary },
  rowValue: { fontSize: fontSize.sm, color: colors.text, fontWeight: "600" },
});
