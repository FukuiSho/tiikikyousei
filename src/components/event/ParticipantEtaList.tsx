import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { formatDistance } from "../../lib/geo";
import { layoutSpring } from "../../motion";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import type { LivePinKind } from "./LivePins";

export type EtaRow = {
  id: string;
  name: string;
  kind: LivePinKind;
  /** 「到着」「あと7分（14:32着）」「位置共有なし」 */
  status: string;
  arrived: boolean;
  /** 目的地までの距離（位置が分からなければ null） */
  distance: number | null;
};

/** 参加者の一覧（到着予想が早い順）。並びが変わったときは詰める動きだけにする */
export function ParticipantEtaList({ rows }: { rows: EtaRow[] }) {
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <Animated.View key={row.id} layout={layoutSpring} style={styles.row}>
          <View>
            <Avatar uri={null} name={row.name} size={34} />
            {row.kind === "bot" ? (
              <View style={styles.botBadge}>
                <Ionicons name="sparkles" size={9} color={colors.white} />
              </View>
            ) : null}
          </View>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {row.name}
            </Text>
            {row.arrived ? (
              <View style={styles.arrivedPill}>
                <Ionicons name="checkmark-circle" size={13} color={colors.primaryDeep} />
                <Text style={styles.arrivedText}>到着</Text>
              </View>
            ) : (
              <Text style={[styles.status, row.distance === null && styles.statusMuted]} numberOfLines={1}>
                {row.status}
              </Text>
            )}
          </View>
          <Text style={styles.distance}>{row.distance !== null && !row.arrived ? formatDistance(row.distance) : ""}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  botBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.sky,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  status: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary, fontVariant: ["tabular-nums"] },
  statusMuted: { color: colors.textMuted, fontWeight: "600" },
  arrivedPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: spacing.sm,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  arrivedText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.primaryDeep },
  distance: { fontSize: fontSize.md, fontWeight: "900", color: colors.primaryDeep, fontVariant: ["tabular-nums"] },
});
