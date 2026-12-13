import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useMemoryAlbum } from "../../hooks/useMemoryAlbum";
import { dayKey, groupByDay, monthGrid, shiftMonth } from "../../lib/calendar";
import type { Memory } from "../../lib/models";
import { enterFade, enterUp } from "../../motion";
import { deleteMemory, leaveMemory } from "../../services/furufuru";
import { colors, elevation, fontSize, HIT_SLOP, radius, spacing } from "../../theme";
import { confirm } from "../actionSheet";
import { Button } from "../Button";
import { PressableScale } from "../ui/PressableScale";
import { Sheet } from "../ui/Sheet";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

/** 6 週分のマスを週ごとに分け、末尾の空の週は省く */
const toWeeks = (cells: (Date | null)[]) => {
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  while (weeks.length > 0 && weeks[weeks.length - 1].every((d) => d === null)) weeks.pop();
  return weeks;
};

const formatTime = (date: Date | null) =>
  date ? `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}` : "";

function MemoryItem({ memory, uid, index, onDeleted }: { memory: Memory; uid: string; index: number; onDeleted: () => void }) {
  const { busy, run } = useAsyncAction();
  const isOwner = memory.ownerId === uid;
  const others = memory.memberNames.filter((_, i) => memory.memberIds[i] !== uid);

  const remove = async () => {
    const ok = await confirm(
      "この思い出を削除しますか？",
      "写真も削除され、一緒に写っている人からも見えなくなります。",
      "削除する"
    );
    if (!ok) return;
    const done = await run(() => deleteMemory(memory), "削除できませんでした");
    if (done) onDeleted();
  };

  // 撮った人以外は、写真を消す代わりに自分をメンバーから外せる（自分の記録からは見えなくなる）
  const leave = async () => {
    const ok = await confirm(
      "この思い出から外れますか？",
      "あなたのふるふる記録からは見えなくなります。写真はほかのメンバーには残ります。",
      "外れる"
    );
    if (!ok) return;
    const done = await run(() => leaveMemory(memory, uid), "外れられませんでした");
    if (done) onDeleted();
  };

  return (
    <Animated.View entering={enterUp(index)} style={styles.memory}>
      <Image source={{ uri: memory.photoURL }} style={styles.photo} contentFit="cover" transition={200} />
      <View style={styles.memoryBody}>
        <View style={styles.memoryMetaRow}>
          <Ionicons name="time-outline" size={13} color={colors.textMuted} />
          <Text style={styles.memoryMeta}>{formatTime(memory.takenAt)}</Text>
          {memory.placeName ? (
            <>
              <Ionicons name="location-outline" size={13} color={colors.textMuted} />
              <Text style={[styles.memoryMeta, styles.shrink]} numberOfLines={1}>
                {memory.placeName}
              </Text>
            </>
          ) : null}
        </View>
        <Text style={styles.memoryMembers} numberOfLines={2}>
          {others.length > 0 ? `${others.join("、")} と` : "ひとりで"}
        </Text>
        {isOwner ? (
          <Button title="削除" icon="trash-outline" variant="danger" compact loading={busy} onPress={remove} />
        ) : (
          <Button title="思い出から外れる" icon="exit-outline" variant="secondary" compact loading={busy} onPress={leave} />
        )}
      </View>
    </Animated.View>
  );
}

/** ふるふる記録。思い出の写真を撮った日のマスに小さく並べるカレンダー */
export function MemoryCalendar({ uid }: { uid: string }) {
  const { memories, loading, error } = useMemoryAlbum(uid);
  const [current, setCurrent] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [sheet, setSheet] = useState<{ open: boolean; key: string | null }>({ open: false, key: null });

  const byDay = useMemo(() => groupByDay(memories, (m) => m.takenAt), [memories]);
  const weeks = toWeeks(monthGrid(current.year, current.month));
  const todayKey = dayKey(new Date());
  const monthCount = weeks.flat().reduce((n, d) => n + (d ? (byDay.get(dayKey(d))?.length ?? 0) : 0), 0);
  const dayMemories = sheet.key ? (byDay.get(sheet.key) ?? []) : [];
  const [sheetMonth, sheetDay] = sheet.key ? sheet.key.split("-").slice(1).map(Number) : [0, 0];

  const move = (delta: number) => setCurrent((c) => shiftMonth(c.year, c.month, delta));

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.monthRow}>
          <PressableScale
            onPress={() => move(-1)}
            hitSlop={HIT_SLOP}
            haptic="select"
            style={styles.monthButton}
            accessibilityRole="button"
            accessibilityLabel="前の月"
          >
            <Ionicons name="chevron-back" size={18} color={colors.text} />
          </PressableScale>
          <View style={styles.monthTitleWrap}>
            <Text style={styles.monthTitle} accessibilityRole="header">
              {current.year}年{current.month + 1}月
            </Text>
            <Text style={styles.monthCount}>{loading ? "読み込み中…" : `思い出 ${monthCount}枚`}</Text>
          </View>
          <PressableScale
            onPress={() => move(1)}
            hitSlop={HIT_SLOP}
            haptic="select"
            style={styles.monthButton}
            accessibilityRole="button"
            accessibilityLabel="次の月"
          >
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </PressableScale>
        </View>

        <View style={styles.week}>
          {WEEKDAYS.map((w, i) => (
            <Text key={w} style={[styles.weekday, i === 0 && styles.sunday, i === 6 && styles.saturday]}>
              {w}
            </Text>
          ))}
        </View>

        <Animated.View key={`${current.year}-${current.month}`} entering={enterFade()} style={styles.grid}>
          {weeks.map((week, wi) => (
            <View key={wi} style={styles.week}>
              {week.map((date, di) => {
                if (!date) return <View key={di} style={styles.cell} />;
                const key = dayKey(date);
                const items = byDay.get(key) ?? [];
                const has = items.length > 0;
                const isToday = key === todayKey;
                return (
                  <PressableScale
                    key={di}
                    disabled={!has}
                    onPress={() => setSheet({ open: true, key })}
                    scaleTo={0.96}
                    haptic="select"
                    style={styles.cell}
                    accessibilityRole={has ? "button" : undefined}
                    accessibilityLabel={`${date.getMonth() + 1}月${date.getDate()}日${has ? `、思い出${items.length}枚` : ""}`}
                  >
                    <View style={[styles.cellInner, isToday && styles.cellToday]}>
                      {has ? (
                        <Image source={{ uri: items[0].photoURL }} style={styles.thumb} contentFit="cover" transition={150} />
                      ) : null}
                      <Text
                        style={[
                          styles.dayNumber,
                          di === 0 && styles.sunday,
                          di === 6 && styles.saturday,
                          has && styles.dayNumberOnPhoto,
                          isToday && !has && styles.dayNumberToday,
                        ]}
                      >
                        {date.getDate()}
                      </Text>
                      {items.length > 1 ? (
                        <View style={styles.countBadge}>
                          <Text style={styles.countText}>{items.length}</Text>
                        </View>
                      ) : null}
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </Animated.View>
      </View>

      {error ? (
        <Text style={styles.note}>思い出を読み込めませんでした。通信状況を確認してください。</Text>
      ) : !loading && memories.length === 0 ? (
        <Animated.View entering={enterFade()} style={styles.hintCard}>
          <Ionicons name="camera-outline" size={18} color={colors.primary} />
          <Text style={styles.hintText}>
            ふるふるで撮った写真が、撮った日のマスに残ります。下のまん中のボタンから始められます。
          </Text>
        </Animated.View>
      ) : null}

      <Sheet
        visible={sheet.open}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        title={sheet.key ? `${sheetMonth}月${sheetDay}日の思い出` : undefined}
        maxHeightRatio={0.85}
      >
        <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetContent}>
          {dayMemories.length === 0 ? (
            <Text style={styles.note}>この日の思い出はありません。</Text>
          ) : (
            dayMemories.map((memory, index) => (
              <MemoryItem
                key={memory.id}
                memory={memory}
                uid={uid}
                index={index}
                onDeleted={() => {
                  if (dayMemories.length <= 1) setSheet((s) => ({ ...s, open: false }));
                }}
              />
            ))
          )}
        </ScrollView>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm, ...elevation.sm },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: spacing.xs },
  monthButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  monthTitleWrap: { alignItems: "center", gap: 1 },
  monthTitle: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text, fontVariant: ["tabular-nums"] },
  monthCount: { fontSize: fontSize.xs, fontWeight: "700", color: colors.textMuted },
  grid: { gap: 4 },
  week: { flexDirection: "row", gap: 4 },
  weekday: { flex: 1, textAlign: "center", fontSize: fontSize.xs, fontWeight: "800", color: colors.textMuted },
  sunday: { color: colors.danger },
  saturday: { color: colors.sky },
  cell: { flex: 1, aspectRatio: 1 },
  cellInner: {
    flex: 1,
    borderRadius: radius.sm,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  cellToday: { borderWidth: 2, borderColor: colors.primary },
  thumb: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  dayNumber: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary, fontVariant: ["tabular-nums"] },
  dayNumberOnPhoto: {
    position: "absolute",
    top: 2,
    left: 4,
    fontSize: fontSize.xs,
    fontWeight: "900",
    color: colors.white,
    textShadowColor: colors.overlay,
    textShadowRadius: 3,
  },
  dayNumberToday: { color: colors.primary, fontWeight: "900" },
  countBadge: {
    position: "absolute",
    right: 2,
    bottom: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  countText: { fontSize: 9, fontWeight: "900", color: colors.white },
  note: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
  hintCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  hintText: { flex: 1, fontSize: fontSize.sm, color: colors.primaryDeep, lineHeight: 19, fontWeight: "600" },
  sheetScroll: { flexShrink: 1 },
  sheetContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.lg },
  memory: { gap: spacing.sm },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted },
  memoryBody: { gap: spacing.xs + 2, alignItems: "flex-start" },
  memoryMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "stretch" },
  memoryMeta: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "700" },
  shrink: { flexShrink: 1 },
  memoryMembers: { fontSize: fontSize.sm, color: colors.text, lineHeight: 19 },
});
