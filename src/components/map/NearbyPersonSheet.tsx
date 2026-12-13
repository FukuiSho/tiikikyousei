import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { FUZZ_CELL_M } from "../../lib/constants";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Sheet } from "../ui/Sheet";
import { PIN_COLORS } from "./mapStyle";
import { TagList } from "./TagList";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** その人の趣味タグ（分からなければ空） */
  tags: readonly string[];
  highlight?: readonly string[];
};

/** 近くの人のピンを押したとき。名前や正確な位置は出さない */
export function NearbyPersonSheet({ visible, onClose, tags, highlight }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.body}>
        <View style={styles.head}>
          <View style={styles.icon}>
            <Ionicons name="person" size={20} color={colors.white} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.title}>この辺りにいる人</Text>
            <Text style={styles.sub}>{`約${FUZZ_CELL_M}mの範囲のどこか`}</Text>
          </View>
        </View>
        {tags.length > 0 && (
          <View style={styles.tags}>
            <Text style={styles.label}>趣味・興味</Text>
            <TagList tags={tags.slice(0, 6)} highlight={highlight} small />
          </View>
        )}
        <View style={styles.note}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.primaryDeep} />
          <Text style={styles.noteText}>
            すれ違いをオンにしている人だけが表示されます。位置はおおよそで、名前や正確な場所は表示されません。
          </Text>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: spacing.lg, gap: spacing.lg, paddingBottom: spacing.sm },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PIN_COLORS.person,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text },
  sub: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  tags: { gap: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary },
  note: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  noteText: { flex: 1, fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
});
