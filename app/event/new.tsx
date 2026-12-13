import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import MapView from "react-native-maps";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/src/components/Button";
import { HeaderButton } from "@/src/components/HeaderButton";
import { TextField } from "@/src/components/TextField";
import { confirm } from "@/src/components/actionSheet";
import { DateTimeField } from "@/src/components/map/DateTimeField";
import { MAP_STYLE, regionAround } from "@/src/components/map/mapStyle";
import { decodeSuggestionParam } from "@/src/components/map/suggestionParam";
import { TagList } from "@/src/components/map/TagList";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useAreaName } from "@/src/hooks/useAreaName";
import { useAsyncAction } from "@/src/hooks/useAsyncAction";
import { buildSuggestionInput, useEventSuggestion } from "@/src/hooks/useEventSuggestion";
import { useFriends } from "@/src/hooks/useFriends";
import { useClock } from "@/src/hooks/useMapFeeds";
import {
  EVENT_DESCRIPTION_MAX,
  EVENT_MAX_PEOPLE,
  EVENT_MIN_PEOPLE,
  EVENT_PLACE_MAX,
  EVENT_TITLE_MAX,
  TAG_MAX_COUNT,
} from "@/src/lib/constants";
import { defaultStartAt, EventSuggestion } from "@/src/lib/eventSuggestion";
import type { LatLng } from "@/src/lib/geo";
import { countChars, parseTags } from "@/src/lib/validation";
import { createEvent } from "@/src/services/events";
import { fetchNearbyPeople } from "@/src/services/people";
import { fetchProfiles } from "@/src/services/users";
import { enterDown, enterUp, exitFade, haptic } from "@/src/motion";
import { colors, fontSize, radius, spacing } from "@/src/theme";

const HOUR_MS = 60 * 60 * 1000;
/** イベントの長さの上限（ルールと同じ） */
const MAX_DURATION_MS = 24 * HOUR_MS;
/** 開始日時が少し過去でも、入力している間に過ぎただけなら許す */
const PAST_GRACE_MS = 5 * 60 * 1000;
const MAP_DELTA = 0.006;

const clampPeople = (n: number) => Math.min(EVENT_MAX_PEOPLE, Math.max(EVENT_MIN_PEOPLE, Math.round(n) || 3));

const textError = (label: string, value: string, max: number, required: boolean) => {
  const trimmed = value.trim();
  if (required && !trimmed) return `${label}を入力してください`;
  if (countChars(trimmed) > max) return `${label}は${max}文字以内で入力してください`;
  return null;
};

export default function NewEventScreen() {
  const { uid, profile, blockedUserIds, settings } = useReadySession();
  const { location } = useCurrentLocation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ suggestion?: string }>();
  const now = useClock();
  const areaName = useAreaName(location);
  const { friendIds } = useFriends(uid);
  const mapRef = useRef<MapView>(null);

  // 地図から「募集する！」で来たときは提案を初期値にする
  const [initial] = useState(() => decodeSuggestionParam(params.suggestion));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [placeName, setPlaceName] = useState(initial?.placeName ?? "");
  const [startAt, setStartAt] = useState<Date | null>(initial?.startAt ?? null);
  const [endAt, setEndAt] = useState<Date | null>(initial?.endAt ?? null);
  const [minPeople, setMinPeople] = useState(clampPeople(initial?.minPeople ?? 3));
  const [tagsText, setTagsText] = useState(initial?.tags.join("、") ?? "");
  const [aiSuggested, setAiSuggested] = useState(initial !== null);
  const [point, setPoint] = useState<LatLng | null>(null);
  const [mapTouching, setMapTouching] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { busy, run } = useAsyncAction();
  const suggestion = useEventSuggestion();
  const suggesting = suggestion.state.status === "loading";

  const center = point ?? location;
  const tags = parseTags(tagsText);
  const errors = {
    title: textError("タイトル", title, EVENT_TITLE_MAX, true),
    description: textError("説明", description, EVENT_DESCRIPTION_MAX, false),
    placeName: textError("場所の名前", placeName, EVENT_PLACE_MAX, true),
    startAt: !startAt
      ? "開始日時を選んでください"
      : startAt.getTime() < now.getTime() - PAST_GRACE_MS
        ? "開始日時は今より後にしてください"
        : null,
    endAt: !endAt
      ? "終了日時を選んでください"
      : startAt && endAt.getTime() <= startAt.getTime()
        ? "終了日時は開始より後にしてください"
        : startAt && endAt.getTime() - startAt.getTime() > MAX_DURATION_MS
          ? "イベントの長さは24時間以内にしてください"
          : null,
    location: center ? null : "場所を選んでください",
  };
  const hasError = Object.values(errors).some((e) => e !== null);
  const show = (error: string | null) => (submitted ? error : null);
  const dirty =
    title.trim() !== "" || description.trim() !== "" || placeName.trim() !== "" || tagsText.trim() !== "" || !!startAt;

  const applySuggestion = (s: EventSuggestion) => {
    setTitle(s.title);
    setDescription(s.description);
    setPlaceName(s.placeName);
    setStartAt(s.startAt);
    setEndAt(s.endAt);
    setMinPeople(clampPeople(s.minPeople));
    setTagsText(s.tags.join("、"));
    setAiSuggested(true);
  };

  const askAi = async () => {
    if (dirty && !(await confirm("提案で置き換えますか？", "入力した内容は AI の提案で上書きされます。", "置き換える", false))) {
      return;
    }
    const here = location;
    const result = await suggestion.request(async () => {
      // 近くの人（すれ違いをオンにしているときだけ）と友達の趣味から考えてもらう
      const people =
        here && settings.encounterEnabled
          ? await fetchNearbyPeople(here, { me: uid, friendIds, blocked: blockedUserIds }).catch(() => [])
          : [];
      const profiles = await fetchProfiles([...people.map((p) => p.uid), ...friendIds]);
      return buildSuggestionInput({
        areaName,
        profiles: profiles.filter((p) => !blockedUserIds.has(p.uid)),
        myTags: profile.tags,
        nearbyCount: people.length,
      });
    });
    if (result) {
      haptic.success();
      applySuggestion(result.suggestion);
    }
  };

  const changeStart = (date: Date) => {
    setStartAt(date);
    // 終了が未設定・開始より前になったら、開始の 2 時間後にそろえる
    if (!endAt || endAt.getTime() <= date.getTime() || endAt.getTime() - date.getTime() > MAX_DURATION_MS) {
      setEndAt(new Date(date.getTime() + 2 * HOUR_MS));
    }
  };

  const resetPoint = () => {
    if (!location) return;
    setPoint(null);
    mapRef.current?.animateToRegion(regionAround(location, MAP_DELTA), 400);
  };

  const close = async () => {
    if (busy) return;
    if (dirty && !(await confirm("募集をやめますか？", "入力した内容は保存されません。", "やめる"))) return;
    router.back();
  };

  const submit = async () => {
    setSubmitted(true);
    if (hasError || !startAt || !endAt || !center) {
      haptic.warning();
      return;
    }
    let id = "";
    const ok = await run(async () => {
      id = await createEvent(uid, profile.displayName, {
        title,
        description,
        placeName,
        latitude: center.latitude,
        longitude: center.longitude,
        startAt,
        endAt,
        minPeople,
        tags,
        aiSuggested,
      });
    }, "募集できませんでした");
    if (ok && id) {
      haptic.success();
      router.replace({ pathname: "/event/[id]", params: { id } });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 56 : 0}
    >
      <Stack.Screen
        options={{
          headerLeft: () => <HeaderButton title="キャンセル" variant="plain" accessibilityLabel="募集をやめる" onPress={close} />,
          headerRight: () => (
            <HeaderButton title="募集" accessibilityLabel="募集する" onPress={submit} disabled={busy} />
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={!mapTouching}
      >
        <Animated.View entering={enterUp(0)}>
          {aiSuggested ? (
            <View style={styles.aiNote}>
              <Ionicons name="sparkles" size={16} color={colors.primaryDeep} />
              <Text style={styles.aiNoteText}>
                {suggestion.state.status === "done" && suggestion.state.result.source === "rule"
                  ? "おすすめをもとに入力しました。自由に直してから募集しましょう。"
                  : "AI の提案をもとに入力しました。自由に直してから募集しましょう。"}
              </Text>
            </View>
          ) : null}
          <Button
            title={suggesting ? "考えています…" : aiSuggested ? "AI に別の案を出してもらう" : "AI に提案してもらう"}
            icon="sparkles"
            variant="secondary"
            onPress={askAi}
            loading={suggesting}
            disabled={busy}
            style={aiSuggested ? styles.aiButtonBelow : undefined}
          />
          {suggestion.state.status === "error" && (
            <Animated.Text entering={enterDown()} exiting={exitFade} style={styles.aiError}>
              提案を考えられませんでした。もう一度お試しください。
            </Animated.Text>
          )}
        </Animated.View>

        <Animated.View entering={enterUp(1)}>
          <TextField
            label="タイトル"
            value={title}
            onChangeText={setTitle}
            placeholder="例: みんなでカラオケ会"
            limit={EVENT_TITLE_MAX}
            error={show(errors.title)}
          />
        </Animated.View>

        <Animated.View entering={enterUp(2)}>
          <TextField
            label="説明"
            value={description}
            onChangeText={setDescription}
            placeholder="どんなことをするか、持ち物や集合のしかたなど"
            multiline
            limit={EVENT_DESCRIPTION_MAX}
            error={show(errors.description)}
          />
        </Animated.View>

        <Animated.View entering={enterUp(3)} style={styles.section}>
          <TextField
            label="場所の名前"
            value={placeName}
            onChangeText={setPlaceName}
            placeholder="例: 駅前の公園の入口"
            limit={EVENT_PLACE_MAX}
            error={show(errors.placeName)}
            hint="自宅など個人の場所は書かないでください"
          />
          <Text style={styles.label}>集合場所（地図を動かしてピンの位置に合わせる）</Text>
          {location ? (
            <View
              style={styles.mapBox}
              onTouchStart={() => setMapTouching(true)}
              onTouchEnd={() => setMapTouching(false)}
              onTouchCancel={() => setMapTouching(false)}
            >
              <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                initialRegion={regionAround(location, MAP_DELTA)}
                customMapStyle={MAP_STYLE}
                showsUserLocation
                showsMyLocationButton={false}
                showsCompass={false}
                toolbarEnabled={false}
                pitchEnabled={false}
                rotateEnabled={false}
                showsPointsOfInterests={false}
                onRegionChangeComplete={(r) => setPoint({ latitude: r.latitude, longitude: r.longitude })}
              />
              <View pointerEvents="none" style={styles.centerPin}>
                <Ionicons name="location" size={38} color={colors.accent} />
              </View>
              <PressableScale
                onPress={resetPoint}
                haptic="select"
                scaleTo={0.9}
                style={styles.mapLocate}
                accessibilityRole="button"
                accessibilityLabel="現在地に戻す"
              >
                <Ionicons name="navigate" size={16} color={colors.primaryDeep} />
              </PressableScale>
            </View>
          ) : (
            <View accessible accessibilityLabel="現在地を取得しています…">
              <Skeleton height={190} radius={radius.xl} />
            </View>
          )}
          {show(errors.location) ? <Text style={styles.error}>{errors.location}</Text> : null}
        </Animated.View>

        <Animated.View entering={enterUp(4)} style={styles.dates}>
          <DateTimeField
            label="開始"
            value={startAt}
            onChange={changeStart}
            initial={() => defaultStartAt(new Date())}
            minimumDate={now}
            error={show(errors.startAt)}
          />
          <DateTimeField
            label="終了"
            value={endAt}
            onChange={setEndAt}
            initial={() => new Date((startAt ?? defaultStartAt(new Date())).getTime() + 2 * HOUR_MS)}
            minimumDate={startAt ?? now}
            error={show(errors.endAt)}
          />
        </Animated.View>

        <Animated.View entering={enterUp(5)} style={styles.section}>
          <Text style={styles.label}>最低人数（集まったら開催）</Text>
          <View style={styles.stepper}>
            <PressableScale
              onPress={() => setMinPeople((n) => clampPeople(n - 1))}
              disabled={minPeople <= EVENT_MIN_PEOPLE}
              haptic="select"
              scaleTo={0.9}
              style={[styles.stepButton, minPeople <= EVENT_MIN_PEOPLE && styles.stepDisabled]}
              accessibilityRole="button"
              accessibilityLabel="最低人数を減らす"
            >
              <Ionicons name="remove" size={20} color={colors.primaryDeep} />
            </PressableScale>
            <Text style={styles.stepValue} accessibilityLiveRegion="polite">
              {minPeople}
              <Text style={styles.stepUnit}> 人</Text>
            </Text>
            <PressableScale
              onPress={() => setMinPeople((n) => clampPeople(n + 1))}
              disabled={minPeople >= EVENT_MAX_PEOPLE}
              haptic="select"
              scaleTo={0.9}
              style={[styles.stepButton, minPeople >= EVENT_MAX_PEOPLE && styles.stepDisabled]}
              accessibilityRole="button"
              accessibilityLabel="最低人数を増やす"
            >
              <Ionicons name="add" size={20} color={colors.primaryDeep} />
            </PressableScale>
          </View>
        </Animated.View>

        <Animated.View entering={enterUp(6)} style={styles.section}>
          <TextField
            label="タグ"
            value={tagsText}
            onChangeText={setTagsText}
            placeholder="例: カラオケ、音楽"
            hint={`読点・カンマ・空白で区切って${TAG_MAX_COUNT}個まで`}
            autoCapitalize="none"
          />
          <TagList tags={tags} small />
        </Animated.View>

        <Animated.View entering={enterUp(7)}>
          <Button title="募集する！" icon="megaphone" onPress={submit} loading={busy} disabled={suggesting} />
          {submitted && hasError ? (
            <Animated.Text entering={enterDown()} style={styles.error}>
              入力内容を確認してください
            </Animated.Text>
          ) : null}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  section: { gap: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.2 },
  aiNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  aiNoteText: { flex: 1, fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
  aiButtonBelow: { marginTop: spacing.sm },
  aiError: { marginTop: spacing.sm, fontSize: fontSize.sm, color: colors.danger, fontWeight: "600" },
  mapBox: {
    height: 190,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  centerPin: {
    position: "absolute",
    left: "50%",
    top: "50%",
    marginLeft: -19,
    marginTop: -36,
  },
  mapLocate: {
    position: "absolute",
    right: spacing.sm,
    bottom: spacing.sm,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  dates: { flexDirection: "row", gap: spacing.md },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDisabled: { opacity: 0.4 },
  stepValue: {
    minWidth: 56,
    textAlign: "center",
    fontSize: fontSize.xxl,
    fontWeight: "900",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  stepUnit: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary },
  error: { marginTop: spacing.sm, fontSize: fontSize.sm, color: colors.danger, fontWeight: "600" },
});
