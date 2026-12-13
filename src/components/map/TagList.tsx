import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { normalizeTag } from "../../lib/tags";
import { colors, fontSize, radius, spacing } from "../../theme";

type Props = {
  tags: readonly string[];
  /** 検索語（normalizeTag 済み）。部分一致するタグを強調する */
  highlight?: readonly string[];
  small?: boolean;
};

/** 「#カラオケ」のようなタグの並び */
export function TagList({ tags, highlight, small }: Props) {
  if (tags.length === 0) return null;
  return (
    <View style={styles.row}>
      {tags.map((tag) => {
        const key = normalizeTag(tag);
        const hit = !!highlight?.some((term) => key.includes(term));
        return (
          <View key={tag} style={[styles.tag, small && styles.tagSmall, hit && styles.tagHit]}>
            <Text style={[styles.text, small && styles.textSmall, hit && styles.textHit]}>#{tag}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 },
  tag: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  tagSmall: { paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagHit: { backgroundColor: colors.primary },
  text: { fontSize: fontSize.sm, fontWeight: "700", color: colors.primaryDeep },
  textSmall: { fontSize: fontSize.xs },
  textHit: { color: colors.white },
});
