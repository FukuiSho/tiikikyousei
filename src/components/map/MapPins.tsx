import { Ionicons } from "@expo/vector-icons";
import React, { memo, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Marker } from "react-native-maps";

import { useMarkerTracking } from "../../hooks/useMarkerTracking";
import type { LatLng } from "../../lib/geo";
import { colors, fontSize, radius, spacing } from "../../theme";
import { DIMMED_OPACITY, PIN_COLORS } from "./mapStyle";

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
  const tracks = useMarkerTracking(`${label}|${color}|${icon}`);
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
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
    </Marker>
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
  const tracks = useMarkerTracking(`${title}|${live}`);
  const color = live ? PIN_COLORS.liveEvent : PIN_COLORS.event;
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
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
    </Marker>
  );
});

/** 思い出の写真（小さなサムネイル） */
export const MemoryPin = memo(function MemoryPin({
  coordinate,
  dimmed,
  highlighted,
  onPress,
  photoURL,
}: BaseProps & { photoURL: string }) {
  // 写真が読み込まれるまでは描き直しを続ける（止めると空の枠のまま残ることがある）
  const [loaded, setLoaded] = useState(false);
  const tracks = useMarkerTracking(`${photoURL}|${loaded}`);
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel="思い出の写真"
      {...layerProps(dimmed, highlighted)}
    >
      <View style={styles.column}>
        <View style={styles.photoFrame}>
          <Image
            source={{ uri: photoURL }}
            style={styles.photo}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
          />
        </View>
        <View style={[styles.tail, { borderTopColor: colors.surface }]} />
      </View>
    </Marker>
  );
});

/** 投稿の小さな点（検索画面用。吹き出しより場所を取らない） */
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
  column: { alignItems: "center", paddingHorizontal: 3, paddingBottom: 2 },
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
  photoFrame: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 2,
  },
  photo: { flex: 1, borderRadius: radius.md - 2, backgroundColor: colors.skeleton },
});
