import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { Marker } from "react-native-maps";

import { useMarkerTracking } from "../../hooks/useMarkerTracking";
import type { LatLng } from "../../lib/geo";
import { colors, fontSize, radius, spacing } from "../../theme";

/**
 * 開催中のイベント画面の地図のピン。
 * マーカーの中では Reanimated の動きやグラデーションを使わない（描画が欠けるため）。
 * 見た目が変わったときだけ描き直す（useMarkerTracking）。位置が動くだけなら描き直さない。
 */

export type LivePinKind = "me" | "member" | "bot";

const KIND_COLOR: Record<LivePinKind, string> = {
  me: colors.accent,
  member: colors.primary,
  bot: colors.sky,
};

const KIND_ICON: Record<LivePinKind, keyof typeof Ionicons.glyphMap> = {
  me: "navigate",
  member: "person",
  bot: "walk",
};

/** 札の高さ（2 行）と丸の大きさ。上下対称にするため固定する */
const LABEL_H = 34;
const DOT = 30;
const GAP = 3;

/**
 * 参加者のピン（名前と到着予想の札付き）。
 * 丸の中心を座標に合わせたいので、丸の下に札と同じ高さの透明な余白を置いて上下対称にしている。
 * こうすると iOS（Apple Maps は anchor が効かず中心が座標に来る）でも Android（anchor で中心を指定）でも同じ位置になる。
 */
export const ParticipantPin = memo(function ParticipantPin({
  coordinate,
  name,
  status,
  kind,
  arrived,
}: {
  coordinate: LatLng;
  name: string;
  status: string;
  kind: LivePinKind;
  arrived: boolean;
}) {
  const color = arrived ? colors.primaryDeep : KIND_COLOR[kind];
  const tracks = useMarkerTracking(`${name}|${status}|${kind}|${arrived}`);
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracks}
      zIndex={kind === "me" ? 30 : arrived ? 10 : 20}
      accessibilityLabel={`${name}、${status}`}
    >
      <View style={styles.personColumn}>
        <View style={[styles.personLabel, { borderColor: color }]}>
          <Text style={[styles.personName, { color }]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.personStatus} numberOfLines={1}>
            {status}
          </Text>
        </View>
        <View style={[styles.dot, { backgroundColor: color }]}>
          <Ionicons name={arrived ? "checkmark" : KIND_ICON[kind]} size={15} color={colors.white} />
        </View>
        <View style={styles.spacer} />
      </View>
    </Marker>
  );
});

/** 目的地のピンの大きさ（下端の先を座標に合わせる） */
const DEST_LABEL_H = 22;
const DEST_BOX = 40;
const DEST_TAIL = 9;
const DEST_H = DEST_LABEL_H + GAP + DEST_BOX + DEST_TAIL;
/** 目的地は参加者の色と見分けやすいよう濃い色にする */
const DEST_COLOR = colors.text;

/** iOS の Apple Maps は anchor が効かないので centerOffset（ビューの中心からのずれ）で下端を合わせる */
const bottomAnchor =
  Platform.OS === "ios" ? { centerOffset: { x: 0, y: -DEST_H / 2 } } : { anchor: { x: 0.5, y: 1 } };

/** 目的地（集合場所）のピン */
export const DestinationPin = memo(function DestinationPin({ coordinate, title }: { coordinate: LatLng; title: string }) {
  const tracks = useMarkerTracking(title);
  return (
    <Marker
      coordinate={coordinate}
      {...bottomAnchor}
      tracksViewChanges={tracks}
      zIndex={5}
      accessibilityLabel={`目的地: ${title}`}
    >
      <View style={styles.destColumn}>
        <View style={styles.destLabel}>
          <Text style={styles.destLabelText} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.destBox}>
          <Ionicons name="flag" size={20} color={colors.white} />
        </View>
        <View style={styles.destTail} />
      </View>
    </Marker>
  );
});

const styles = StyleSheet.create({
  personColumn: { alignItems: "center", gap: GAP, paddingHorizontal: 2 },
  personLabel: {
    height: LABEL_H,
    maxWidth: 170,
    paddingHorizontal: spacing.sm,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  personName: { fontSize: fontSize.xs, lineHeight: 14, fontWeight: "800" },
  personStatus: { fontSize: fontSize.xs - 1, lineHeight: 13, fontWeight: "700", color: colors.textSecondary },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  spacer: { height: LABEL_H },
  destColumn: { height: DEST_H, alignItems: "center", paddingHorizontal: 2 },
  destLabel: {
    height: DEST_LABEL_H,
    marginBottom: GAP,
    maxWidth: 170,
    paddingHorizontal: spacing.sm,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: DEST_COLOR,
  },
  destLabelText: { fontSize: fontSize.xs, fontWeight: "800", color: colors.white },
  destBox: {
    width: DEST_BOX,
    height: DEST_BOX,
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: colors.white,
    backgroundColor: DEST_COLOR,
    alignItems: "center",
    justifyContent: "center",
  },
  destTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: DEST_TAIL,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: DEST_COLOR,
  },
});
