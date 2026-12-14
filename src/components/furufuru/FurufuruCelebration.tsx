import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { formatMetLine, formatPolaroidDate, honorificNames } from "@/src/lib/celebration";
import { subscribeClosedProfile } from "@/src/services/closedProfile";
import { colors, elevation, fontSize, radius, spacing } from "@/src/theme";

import { GlowRings, MEETING_STAGE_HEIGHT, MeetingStage } from "./MeetingStage";
import { MemoryPhotoView } from "./MemoryPhotoView";
import { gentleIn, slowFade, TIMELINE } from "./timeline";

export type CelebrationPartner = {
  uid: string;
  name: string;
  iconURL: string | null;
  oneMessage: string;
  tags: string[];
  /** デモの相手だけが持つ限定プロフィール。本物の相手は購読して読む */
  closedProfile?: string;
};

type Props = {
  me: { name: string; iconURL: string | null };
  partners: CelebrationPartner[];
  metAt: Date;
  areaName: string | null;
  demo: boolean;
  /** もともと友達だった（見出しを「友達になりました」にしない） */
  alreadyFriends: boolean;
  /** 撮った写真。あればポラロイドで見せる */
  photoUri: string | null;
  saving: boolean;
  bottomInset: number;
  onTakePhoto: () => void;
  onDismissPhoto: () => void;
  /** プロフィールを開く（デモでは渡さない） */
  onOpenProfile?: (uid: string) => void;
  onClose: () => void;
};

/** 友達になって読めるようになった限定プロフィール。本物は購読し、デモは固定の本文を出す */
function ClosedProfileNote({ partner, showName }: { partner: CelebrationPartner; showName: boolean }) {
  const fixed = partner.closedProfile;
  const [loaded, setLoaded] = useState<{ uid: string; text: string | null } | null>(null);

  useEffect(() => {
    if (fixed !== undefined) return;
    const uid = partner.uid;
    return subscribeClosedProfile(uid, (text) => setLoaded({ uid, text }));
  }, [partner.uid, fixed]);

  const text = fixed !== undefined ? fixed : loaded?.uid === partner.uid ? loaded.text : undefined;
  return (
    <View style={styles.closedBox}>
      {showName ? <Text style={styles.closedName}>{partner.name}さん</Text> : null}
      <Text style={text ? styles.closedText : styles.muted}>
        {text === undefined ? "読み込んでいます…" : text || "まだ書かれていません"}
      </Text>
    </View>
  );
}

function PerkRow({
  icon,
  title,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.perk}>
      <View style={styles.perkIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.perkBody}>
        <Text style={styles.perkTitle}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

function PartnerPreview({ partner, onPress }: { partner: CelebrationPartner; onPress?: () => void }) {
  const body = (
    <>
      <Avatar uri={partner.iconURL} name={partner.name} size={56} />
      <View style={styles.previewBody}>
        <Text style={styles.previewName} numberOfLines={1}>
          {partner.name}
        </Text>
        <Text style={partner.oneMessage ? styles.previewMessage : styles.muted} numberOfLines={3}>
          {partner.oneMessage || "ひとことはまだありません"}
        </Text>
        {partner.tags.length > 0 ? (
          <View style={styles.tags}>
            {partner.tags.slice(0, 6).map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagHash}>#</Text>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </>
  );
  if (!onPress) return <View style={[styles.card, styles.preview]}>{body}</View>;
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      style={[styles.card, styles.preview]}
      accessibilityRole="button"
      accessibilityLabel={`${partner.name}さんのプロフィールを見る`}
    >
      {body}
    </PressableScale>
  );
}

/**
 * ふるふる成立の演出（本物とデモで共通）。
 * 0〜1.5 秒: アバターが左右から寄る → 1.5 秒: 出会い（光の輪・粒・触覚）→ 1.8〜2.8 秒: 見出しと日付・場所
 * → 3.3 秒〜: プロフィール、見られるようになったこと、写真のボタンが順にフェードで出る。
 * 背景のグラデーションと粒は CelebrationBackdrop が受け持つ。
 */
export function FurufuruCelebration({
  me,
  partners,
  metAt,
  areaName,
  demo,
  alreadyFriends,
  photoUri,
  saving,
  bottomInset,
  onTakePhoto,
  onDismissPhoto,
  onOpenProfile,
  onClose,
}: Props) {
  const reduceMotion = useReducedMotion();
  const names = honorificNames(partners.map((p) => p.name));
  const shown = partners.slice(0, 3);
  const many = partners.length > 1;
  const first = partners[0];
  const perkAt = (i: number) => TIMELINE.perksTitle + TIMELINE.perkStep * (i + 1);

  return (
    <View style={styles.root}>
      <GlowRings centerY={MEETING_STAGE_HEIGHT / 2} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <MeetingStage me={me} partners={partners} />

        <View style={styles.headline}>
          <Animated.Text entering={slowFade(TIMELINE.heading)} style={styles.title} accessibilityRole="header">
            {names}と{"\n"}
            {alreadyFriends ? "またふるふるしました" : "友達になりました"}
          </Animated.Text>
          <Animated.View entering={slowFade(TIMELINE.metLine)} style={styles.metRow}>
            <Ionicons name="location-outline" size={14} color={colors.primaryDeep} />
            <Text style={styles.metText}>{formatMetLine(metAt, areaName)}</Text>
          </Animated.View>
          {alreadyFriends ? (
            <Animated.View entering={slowFade(TIMELINE.note)} style={styles.notePill}>
              <Ionicons name="people" size={14} color={colors.primary} />
              <Text style={styles.noteText}>すでに友達です</Text>
            </Animated.View>
          ) : null}
        </View>

        {shown.map((p, i) => (
          <Animated.View key={p.uid} entering={gentleIn(TIMELINE.preview + i * 200, reduceMotion)}>
            <PartnerPreview partner={p} onPress={onOpenProfile ? () => onOpenProfile(p.uid) : undefined} />
          </Animated.View>
        ))}

        <Animated.View entering={gentleIn(TIMELINE.perksTitle, reduceMotion)} style={[styles.card, styles.perks]}>
          <View style={styles.perksHeader}>
            <Ionicons name="gift-outline" size={16} color={colors.accent} />
            <Text style={styles.perksTitle}>
              {alreadyFriends ? "友達だから見られること" : "友達になって見られるようになったこと"}
            </Text>
          </View>
          <Animated.View entering={gentleIn(perkAt(0), reduceMotion)}>
            <PerkRow icon="lock-open-outline" title="限定プロフィール">
              {shown.map((p) => (
                <ClosedProfileNote key={p.uid} partner={p} showName={many} />
              ))}
            </PerkRow>
          </Animated.View>
          <Animated.View entering={gentleIn(perkAt(1), reduceMotion)}>
            <PerkRow icon="map-outline" title="地図に友達の位置が出る">
              <Text style={styles.perkText}>{names}が位置を公開している間、地図に今いる場所が表示されます</Text>
            </PerkRow>
          </Animated.View>
          <Animated.View entering={gentleIn(perkAt(2), reduceMotion)}>
            <PerkRow icon="images-outline" title="一緒に思い出を残せる">
              <Text style={styles.perkText}>
                一緒に撮った写真は、{many ? "みんな" : "2人"}の思い出カレンダーに残ります
              </Text>
            </PerkRow>
          </Animated.View>
        </Animated.View>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: bottomInset + spacing.lg }]}>
        <Animated.View entering={gentleIn(TIMELINE.primaryButton, reduceMotion)} style={styles.primary}>
          <Button title="一緒に写真を撮って思い出に残す" icon="camera" loading={saving} onPress={onTakePhoto} />
          {demo ? <Text style={styles.demoHint}>デモでは写真は保存されません</Text> : null}
        </Animated.View>
        <Animated.View entering={gentleIn(TIMELINE.secondaryButtons, reduceMotion)} style={styles.row}>
          {onOpenProfile && first ? (
            <Button
              title="プロフィールを見る"
              icon="person-outline"
              variant="secondary"
              disabled={saving}
              style={styles.flex}
              onPress={() => onOpenProfile(first.uid)}
            />
          ) : null}
          <Button title="閉じる" variant="secondary" disabled={saving} style={styles.flex} onPress={onClose} />
        </Animated.View>
      </View>

      {photoUri ? (
        <MemoryPhotoView
          uri={photoUri}
          caption={`${formatPolaroidDate(metAt)}  ${names}と`}
          demo={demo}
          bottomInset={bottomInset}
          onClose={onClose}
          onBack={onDismissPhoto}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  headline: { alignItems: "center", gap: spacing.sm, marginTop: -spacing.sm, marginBottom: spacing.sm },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: "900",
    color: colors.text,
    textAlign: "center",
    letterSpacing: -0.3,
    lineHeight: 36,
  },
  metRow: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.md },
  metText: { flexShrink: 1, fontSize: fontSize.sm, fontWeight: "700", color: colors.primaryDeep, textAlign: "center" },
  notePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  noteText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.primaryDeep },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  preview: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  previewBody: { flex: 1, gap: spacing.xs },
  previewName: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text },
  previewMessage: { fontSize: fontSize.md, color: colors.textSecondary, lineHeight: 21 },
  muted: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2, marginTop: spacing.xs },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  tagHash: { fontSize: fontSize.xs, color: colors.primary, fontWeight: "900", marginRight: 2, opacity: 0.6 },
  tagText: { fontSize: fontSize.xs, color: colors.primaryDeep, fontWeight: "700" },
  perks: { gap: spacing.lg },
  perksHeader: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2 },
  perksTitle: { flexShrink: 1, fontSize: fontSize.sm, fontWeight: "800", color: colors.textSecondary, letterSpacing: 0.3 },
  perk: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  perkIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  perkBody: { flex: 1, gap: spacing.xs },
  perkTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  perkText: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  closedBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 2,
  },
  closedName: { fontSize: fontSize.xs, fontWeight: "800", color: colors.textMuted },
  closedText: { fontSize: fontSize.sm, color: colors.text, lineHeight: 21 },
  bottom: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md },
  primary: { gap: spacing.xs + 2 },
  demoHint: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: "center", fontWeight: "700" },
  row: { flexDirection: "row", gap: spacing.md },
  flex: { flex: 1 },
});
