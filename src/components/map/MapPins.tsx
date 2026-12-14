import { Ionicons } from "@expo/vector-icons";
import React, { memo, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Marker } from "react-native-maps";

import { useMarkerTracking } from "../../hooks/useMarkerTracking";
import type { LatLng } from "../../lib/geo";
import { colors, fontSize, radius, spacing } from "../../theme";
import { AnchoredMarker, MarkerTail } from "./AnchoredMarker";
import { DIMMED_OPACITY, MARKER_OUTLINE, MARKER_OUTLINE_WIDTH, PIN_COLORS } from "./mapStyle";

type IconName = keyof typeof Ionicons.glyphMap;

type BaseProps = {
  coordinate: LatLng;
  /** 検索で該当しないとき薄く表示する */
  dimmed?: boolean;
  /** 検索で該当したとき・選んだときに手前に出す */
  highlighted?: boolean;
  onPress?: () => void;
};

/**
 * 地図のピン。
 * 独自ビューのマーカーは描画し続けると重く、Android ではちらつくため、見た目が変わったときだけ描き直す（useMarkerTracking）。
 * 薄くする・手前に出すはマーカー自体の opacity / zIndex で行い、描き直しを起こさない。
 * マーカーの中では Reanimated の動きやグラデーションを使わない（描画が間に合わず欠けることがある）。
 * しっぽのあるピンは AnchoredMarker で、しっぽの先を座標に合わせる（iOS では anchor が効かないため）。
 */
const layerProps = (dimmed?: boolean, highlighted?: boolean) => ({
  opacity: dimmed ? DIMMED_OPACITY : 1,
  zIndex: highlighted ? 20 : dimmed ? 0 : 5,
});

/** 近くにいる人（おおよその位置）。名前は出さない */
export const PersonPin = memo(function PersonPin({ coordinate, dimmed, highlighted, onPress }: BaseProps) {
  const tracks = useMarkerTracking(highlighted ? "person-on" : "person");
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel="この辺りにいる人"
      {...layerProps(dimmed, highlighted)}
    >
      <View style={styles.personWrap}>
        <View style={[styles.person, highlighted && styles.personOn]}>
          <Ionicons name="person" size={14} color={colors.white} />
        </View>
      </View>
    </Marker>
  );
});

type LabeledProps = BaseProps & { label: string; color: string; icon?: IconName };

/** 名前などのラベル付きの丸いピン（友達・イベントの参加者） */
export const LabeledPin = memo(function LabeledPin({
  coordinate,
  dimmed,
  highlighted,
  onPress,
  label,
  color,
  icon = "person",
}: LabeledProps) {
  return (
    <AnchoredMarker
      coordinate={coordinate}
      signature={`${label}|${color}|${icon}`}
      onPress={onPress}
      accessibilityLabel={label}
      {...layerProps(dimmed, highlighted)}
    >
      <View style={styles.column}>
        <View style={[styles.label, { borderColor: color }]}>
          <Text style={[styles.labelText, { color }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
        <View style={[styles.round, { backgroundColor: color }]}>
          <Ionicons name={icon} size={16} color={colors.white} />
        </View>
        <View style={[styles.tail, { borderTopColor: color }]} />
      </View>
    </AnchoredMarker>
  );
});

/** 友達（正確な位置） */
export const FriendPin = memo(function FriendPin(props: BaseProps & { name: string }) {
  return <LabeledPin {...props} label={props.name} color={PIN_COLORS.friend} icon="person" />;
});

/** イベント。開催中は色を変えて大きく出す */
export const EventPin = memo(function EventPin({
  coordinate,
  dimmed,
  highlighted,
  onPress,
  title,
  live,
}: BaseProps & { title: string; live: boolean }) {
  const color = live ? PIN_COLORS.liveEvent : PIN_COLORS.event;
  return (
    <AnchoredMarker
      coordinate={coordinate}
      signature={`${title}|${live}`}
      onPress={onPress}
      accessibilityLabel={`${live ? "開催中のイベント" : "イベント"}: ${title}`}
      {...layerProps(dimmed, highlighted || live)}
    >
      <View style={styles.column}>
        <View style={[styles.label, { borderColor: color }, live && { backgroundColor: color }]}>
          {live && <View style={styles.liveDot} />}
          <Text style={[styles.labelText, { color: live ? colors.white : colors.text }]} numberOfLines={1}>
            {live ? `開催中 ${title}` : title}
          </Text>
        </View>
        <View style={[styles.square, live && styles.squareLive, { backgroundColor: color }]}>
          <Ionicons name="people" size={live ? 22 : 18} color={colors.white} />
        </View>
        <View style={[styles.tail, { borderTopColor: color }]} />
      </View>
    </AnchoredMarker>
  );
});

/** 写真ピンの寸法（重なり整理で、画面上の大きさを見積もるのにも使う） */
const PHOTO = { full: 64, compact: 30 } as const;
const PHOTO_PAD = { full: 3, compact: 2 } as const;
const PHOTO_TAIL = { full: { halfWidth: 8, height: 9 }, compact: { halfWidth: 5, height: 6 } } as const;
const CAPTION_GAP = 3;
const CAPTION_LINE = 14;

/** 写真ピンの画面上の大きさ（ポイント）。しっぽまで含む */
export const photoPinSize = (hasCaption: boolean, compact = false): { width: number; height: number } => {
  const size = compact ? "compact" : "full";
  const card = PHOTO[size] + PHOTO_PAD[size] * 2 + MARKER_OUTLINE_WIDTH * 2;
  const caption = hasCaption && !compact ? CAPTION_GAP + CAPTION_LINE : 0;
  return { width: card, height: card + caption + PHOTO_TAIL[size].height - MARKER_OUTLINE_WIDTH };
};

type PhotoPinProps = BaseProps & {
  photoURL: string;
  /** 写真の下に小さく添える 1 行（投稿者名など）。小さい表示では出さない */
  caption?: string;
  /** 種類の印。思い出は小さなハート */
  badge?: "memory";
  /** 自分の投稿は緑の枠 */
  mine?: boolean;
  /** 重なっているときの小さな写真の点 */
  compact?: boolean;
  accessibilityLabel: string;
};

/**
 * 写真のピン（思い出・写真付きの投稿で共通）。白い枠に写真、下にしっぽ。
 * 種類の違い（思い出のハート、投稿の投稿者名）だけを出し分ける。
 */
export const PhotoPin = memo(function PhotoPin({
  coordinate,
  dimmed,
  highlighted,
  onPress,
  photoURL,
  caption,
  badge,
  mine = false,
  compact = false,
  accessibilityLabel,
}: PhotoPinProps) {
  // 写真が読み込まれたら描き直す（止めたままだと空の枠のまま残ることがある）。
  // 大きさが変わると Image を作り直すので、どの大きさで読み込んだかまで覚える
  const loadKey = `${photoURL}|${compact ? "s" : "l"}`;
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loaded = loadedFor === loadKey;
  const size = compact ? "compact" : "full";
  const showCaption = !compact && !!caption;

  return (
    <AnchoredMarker
      coordinate={coordinate}
      signature={`photo|${loadKey}|${loaded}|${showCaption ? caption : ""}|${badge ?? ""}|${mine}`}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      opacity={dimmed ? DIMMED_OPACITY : 1}
      zIndex={highlighted ? 20 : dimmed ? 0 : compact ? 4 : mine ? 8 : 7}
    >
      <View style={[styles.photoCard, compact && styles.photoCardCompact, mine && styles.photoCardMine]}>
        <Image
          source={{ uri: photoURL }}
          style={[styles.photo, compact && styles.photoCompact]}
          onLoad={() => setLoadedFor(loadKey)}
          onError={() => setLoadedFor(loadKey)}
        />
        {showCaption && (
          <Text style={[styles.caption, mine && styles.captionMine]} numberOfLines={1}>
            {caption}
          </Text>
        )}
        {badge === "memory" && !compact && (
          <View style={styles.memoryBadge}>
            <Ionicons name="heart" size={10} color={colors.white} />
          </View>
        )}
      </View>
      <MarkerTail
        fill={mine ? colors.primary : colors.surface}
        outline={mine ? MARKER_OUTLINE.mine : MARKER_OUTLINE.other}
        outlineWidth={MARKER_OUTLINE_WIDTH}
        {...PHOTO_TAIL[size]}
      />
    </AnchoredMarker>
  );
});

/** 思い出の写真 */
export const MemoryPin = memo(function MemoryPin(props: BaseProps & { photoURL: string; compact?: boolean }) {
  return <PhotoPin {...props} badge="memory" accessibilityLabel="思い出の写真" />;
});

/** 投稿の小さな点（検索画面と、地図で吹き出しが重なったとき。吹き出しより場所を取らない） */
export const PostDotPin = memo(function PostDotPin({ coordinate, dimmed, highlighted, onPress, text }: BaseProps & { text: string }) {
  const tracks = useMarkerTracking(highlighted ? "post-on" : "post");
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={`投稿: ${text}`}
      {...layerProps(dimmed, highlighted)}
    >
      <View style={styles.personWrap}>
        <View style={[styles.postDot, highlighted && styles.personOn]}>
          <Ionicons name="chatbubble-ellipses" size={13} color={colors.white} />
        </View>
      </View>
    </Marker>
  );
});

const styles = StyleSheet.create({
  personWrap: { padding: 4 },
  person: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: PIN_COLORS.person,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  personOn: { borderColor: colors.text },
  postDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: PIN_COLORS.post,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  // 下に余白を置かない（しっぽの先をビューの下端ちょうどにする）。左右の余白は対称に
  column: { alignItems: "center", paddingHorizontal: 3 },
  label: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: 150,
    paddingHorizontal: spacing.sm,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    marginBottom: 3,
  },
  labelText: { fontSize: fontSize.xs, fontWeight: "800", flexShrink: 1 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  round: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  square: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  squareLive: { width: 44, height: 44, borderRadius: radius.lg, borderWidth: 3 },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    marginTop: -1,
  },
  photoCard: {
    alignItems: "center",
    padding: PHOTO_PAD.full,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: MARKER_OUTLINE_WIDTH,
    borderColor: MARKER_OUTLINE.other,
  },
  photoCardCompact: { padding: PHOTO_PAD.compact, borderRadius: radius.sm },
  photoCardMine: { backgroundColor: colors.primary, borderColor: MARKER_OUTLINE.mine },
  photo: {
    width: PHOTO.full,
    height: PHOTO.full,
    borderRadius: radius.md - PHOTO_PAD.full,
    backgroundColor: colors.skeleton,
  },
  photoCompact: { width: PHOTO.compact, height: PHOTO.compact, borderRadius: radius.sm - PHOTO_PAD.compact },
  caption: {
    maxWidth: PHOTO.full,
    marginTop: CAPTION_GAP,
    fontSize: fontSize.xs,
    lineHeight: CAPTION_LINE,
    fontWeight: "800",
    color: colors.textSecondary,
    textAlign: "center",
  },
  captionMine: { color: colors.white },
  memoryBadge: {
    position: "absolute",
    top: PHOTO_PAD.full + 4,
    right: PHOTO_PAD.full + 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
