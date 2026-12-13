import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { SuggestionState } from "../../hooks/useEventSuggestion";
import type { EventSuggestion } from "../../lib/eventSuggestion";
import { formatEventSchedule } from "../../lib/eventStatus";
import type { SuggestionResult } from "../../services/ai";
import { enterFade, enterUp } from "../../motion";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Button } from "../Button";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { TagList } from "./TagList";

type Props = {
  visible: boolean;
  state: SuggestionState;
  onClose: () => void;
  /** 別の案を出してもらう（失敗したときはやり直す） */
  onAgain: () => void;
  onAccept: (suggestion: EventSuggestion) => void;
};

/** AI のイベント提案を見せるシート。「募集する！」で作成画面へ内容を渡す */
export function EventSuggestionSheet({ visible, state, onClose, onAgain, onAccept }: Props) {
  const loading = state.status === "loading" || state.status === "idle";
  return (
    <Sheet visible={visible} onClose={onClose} title="みんなで何かしませんか？" maxHeightRatio={0.88}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {state.status === "done" ? (
          <SuggestionCard key={`${state.result.suggestion.title}-${state.result.suggestion.startAt.getTime()}`} result={state.result} />
        ) : state.status === "error" ? (
          <Animated.View entering={enterFade()} style={styles.error}>
            <Ionicons name="cloud-offline-outline" size={28} color={colors.textMuted} />
            <Text style={styles.errorText}>提案を考えられませんでした。通信状況を確認して、もう一度お試しください。</Text>
          </Animated.View>
        ) : (
          <SuggestionSkeleton />
        )}

        <Text style={styles.note}>提案は下書きです。募集する前に内容を自由に直せます。</Text>

        <View style={styles.actions}>
          <Button
            title={state.status === "error" ? "もう一度" : "別の案"}
            variant="secondary"
            icon="refresh"
            onPress={onAgain}
            disabled={loading}
            style={styles.flex}
          />
          <Button
            title="募集する！"
            icon="megaphone"
            onPress={() => {
              if (state.status === "done") onAccept(state.result.suggestion);
            }}
            disabled={state.status !== "done"}
            style={styles.flex}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

function SuggestionCard({ result }: { result: SuggestionResult }) {
  const s = result.suggestion;
  const ai = result.source === "ai";
  return (
    <View style={styles.card}>
      <Animated.View entering={enterFade()} style={[styles.badge, ai ? styles.badgeAi : styles.badgeRule]}>
        <Ionicons name={ai ? "sparkles" : "bulb"} size={12} color={ai ? colors.primaryDeep : colors.accent} />
        <Text style={[styles.badgeText, { color: ai ? colors.primaryDeep : colors.accent }]}>
          {ai ? "AI の提案" : "おすすめ"}
        </Text>
      </Animated.View>
      <Animated.Text entering={enterUp(0)} style={styles.title}>
        {s.title}
      </Animated.Text>
      <Animated.View entering={enterUp(1)} style={styles.rows}>
        <InfoRow icon="location" label="場所" value={s.placeName} />
        <InfoRow icon="calendar" label="日程" value={formatEventSchedule(s.startAt, s.endAt)} />
        <InfoRow icon="people" label="最低人数" value={`${s.minPeople}人から`} />
      </Animated.View>
      <Animated.Text entering={enterUp(2)} style={styles.description}>
        {s.description}
      </Animated.Text>
      {s.tags.length > 0 && (
        <Animated.View entering={enterUp(3)}>
          <TagList tags={s.tags} />
        </Animated.View>
      )}
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={14} color={colors.primaryDeep} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function SuggestionSkeleton() {
  return (
    <View style={styles.card} accessible accessibilityLabel="提案を考えています…">
      <Skeleton width={90} height={22} radius={radius.pill} />
      <Skeleton width="75%" height={22} />
      <View style={styles.rows}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.row}>
            <Skeleton width={26} height={26} radius={13} />
            <Skeleton width="60%" height={14} />
          </View>
        ))}
      </View>
      <Skeleton width="100%" height={12} />
      <Skeleton width="85%" height={12} />
      <Text style={styles.thinking}>近くの人の趣味から考えています…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.background,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    height: 24,
    borderRadius: radius.pill,
  },
  badgeAi: { backgroundColor: colors.primarySoft },
  badgeRule: { backgroundColor: colors.accentSoft },
  badgeText: { fontSize: fontSize.xs, fontWeight: "800" },
  title: { fontSize: fontSize.xl, fontWeight: "900", color: colors.text, letterSpacing: 0.2 },
  rows: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { width: 64, fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "700" },
  rowValue: { flex: 1, fontSize: fontSize.sm + 1, color: colors.text, fontWeight: "700" },
  description: { fontSize: fontSize.sm + 1, color: colors.text, lineHeight: 22 },
  thinking: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  error: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xl },
  errorText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: "center", lineHeight: 20 },
  note: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: "center" },
  actions: { flexDirection: "row", gap: spacing.sm },
});
