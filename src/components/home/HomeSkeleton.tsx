import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";

import { enterFade } from "../../motion";
import { colors, elevation, radius, spacing } from "../../theme";
import { Skeleton } from "../ui/Skeleton";

/** あいさつと今日の要約の読み込み中の形 */
export function SummarySkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.greetRow}>
        <Skeleton width={40} height={40} radius={20} />
        <View style={styles.lines}>
          <Skeleton width="55%" height={16} />
          <Skeleton width="75%" height={12} />
        </View>
      </View>
      <View style={styles.stats}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.stat}>
            <Skeleton width="60%" height={10} />
            <Skeleton width={44} height={26} radius={radius.sm} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** 部屋の読み込み中の形（見出し＋正方形の部屋） */
export function RoomSkeleton({ horizontalPadding = spacing.lg }: { horizontalPadding?: number }) {
  const { width } = useWindowDimensions();
  const roomWidth = Math.max(0, width - horizontalPadding * 2);
  return (
    <View style={styles.room}>
      <View style={styles.roomHeading}>
        <Skeleton width={120} height={18} />
        <Skeleton width="62%" height={12} />
      </View>
      <View style={[styles.roomBox, { height: roomWidth }]}>
        <Skeleton height={roomWidth} radius={radius.xxl} />
        {/* 壁と床の境目をうっすら見せ、部屋の形だと分かるようにする */}
        <View style={[styles.roomLine, { top: roomWidth * 0.4 }]} />
      </View>
    </View>
  );
}

/** 一覧の行の読み込み中の形 */
export function RowSkeletons({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.rows}>
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} entering={enterFade(i * 70)} style={styles.row}>
          <Skeleton width={48} height={48} radius={24} />
          <View style={styles.lines}>
            <Skeleton width="40%" height={14} />
            <Skeleton width="70%" height={11} />
            <Skeleton width="32%" height={10} />
          </View>
          <Skeleton width={30} height={26} radius={radius.sm} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  greetRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  lines: { flex: 1, gap: spacing.sm },
  stats: { flexDirection: "row", gap: spacing.lg },
  stat: { flex: 1, gap: spacing.sm },
  room: { gap: spacing.md },
  roomHeading: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  roomBox: { width: "100%" },
  roomLine: { position: "absolute", left: 0, right: 0, height: 2, backgroundColor: colors.surface, opacity: 0.6 },
  rows: { gap: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...elevation.sm,
  },
});
