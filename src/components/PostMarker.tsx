import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import type { LatLng } from "../lib/geo";
import { estimateTextWidth } from "../lib/mapDeclutter";
import type { Post } from "../lib/models";
import { colors, elevation, fontSize, radius } from "../theme";
import { AnchoredMarker, MarkerTail } from "./map/AnchoredMarker";
import { photoPinSize, PhotoPin, PostDotPin } from "./map/MapPins";
import { MARKER_OUTLINE, MARKER_OUTLINE_WIDTH } from "./map/mapStyle";

type Props = {
  post: Post;
  coordinate: LatLng;
  reactionCount: number;
  isMine: boolean;
  onPress: (post: Post) => void;
  /** 画面上でほかの吹き出しと重なるとき、小さな点（写真付きは小さな写真）で出す */
  compact?: boolean;
};

/** 吹き出しの寸法（重なり整理で、画面上の大きさを見積もるのにも使う） */
const MAX_WIDTH = 224;
const PAD_V = 6;
const PAD_LEFT = 6;
const PAD_RIGHT = 10;
const AVATAR = 26;
const AVATAR_GAP = 8;
const NAME_SIZE = fontSize.xs;
const NAME_LINE = 14;
const TEXT_SIZE = fontSize.sm + 1;
const TEXT_LINE = 19;
const LINE_GAP = 1;
const TAIL = { halfWidth: 8, height: 9 } as const;
/** 本文以外の横幅（縁取り・余白・頭文字の丸） */
const CHROME_W = MARKER_OUTLINE_WIDTH * 2 + PAD_LEFT + AVATAR + AVATAR_GAP + PAD_RIGHT;
const CONTENT_MAX = MAX_WIDTH - CHROME_W;
/** リアクションの小さな印のおおよその幅 */
const BADGE_W = 36;

const snippet = (text: string) => {
  const chars = [...text.replace(/\s+/g, " ").trim()];
  return chars.length > 40 ? `${chars.slice(0, 40).join("")}…` : chars.join("");
};

const displayName = (post: Post, isMine: boolean) => (isMine ? "あなた" : post.authorName || "だれか");
const initialOf = (name: string) => [...(name.trim() || "?")][0];

/** 地図の上での大きさ（ポイント）の見積もり。座標が下端の中央にくる */
export const estimatePostMarkerSize = (
  post: Post,
  reactionCount: number,
  isMine: boolean
): { width: number; height: number } => {
  if (post.imageURL) return photoPinSize(true);
  const textW = estimateTextWidth(snippet(post.text), TEXT_SIZE);
  const nameW = estimateTextWidth(displayName(post, isMine), NAME_SIZE) + (reactionCount > 0 ? BADGE_W : 0);
  const lines = textW > CONTENT_MAX ? 2 : 1;
  const content = Math.min(CONTENT_MAX, Math.max(textW, nameW));
  const body = Math.max(AVATAR, NAME_LINE + LINE_GAP + TEXT_LINE * lines);
  const bubbleH = MARKER_OUTLINE_WIDTH * 2 + PAD_V * 2 + body;
  return { width: CHROME_W + content, height: bubbleH + TAIL.height - MARKER_OUTLINE_WIDTH };
};

/**
 * 地図上の投稿。
 * - 文字だけの投稿: 吹き出し（頭文字・名前・本文 2 行まで）。重なるときは小さな点。
 * - 写真付きの投稿: 思い出と同じ写真のピン（下に投稿者名）。重なるときは小さな写真。
 * 独自ビューのマーカーを描画し続けると重く、Android では表示が欠けることもあるため、
 * 見た目が変わったときだけ描き直す（AnchoredMarker → useMarkerTracking）。
 * 同じ理由で、マーカーの中では Reanimated の動きやグラデーション、影（Android）を使わず、縁取りで地図から浮かせる。
 */
function PostMarkerBase({ post, coordinate, reactionCount, isMine, onPress, compact = false }: Props) {
  const text = snippet(post.text);
  const name = displayName(post, isMine);
  const open = () => onPress(post);

  if (post.imageURL) {
    return (
      <PhotoPin
        coordinate={coordinate}
        photoURL={post.imageURL}
        caption={name}
        mine={isMine}
        compact={compact}
        onPress={open}
        accessibilityLabel={`${name}の写真の投稿${text ? `: ${text}` : ""}`}
      />
    );
  }

  if (compact) return <PostDotPin coordinate={coordinate} text={`${name}「${text}」`} onPress={open} />;

  const fg = isMine ? colors.white : colors.text;
  const sub = isMine ? "rgba(255,255,255,0.88)" : colors.textSecondary;

  return (
    <AnchoredMarker
      coordinate={coordinate}
      signature={`${text}|${name}|${reactionCount}|${isMine}`}
      settleMs={600}
      onPress={open}
      zIndex={isMine ? 9 : 8}
      accessibilityLabel={`${name}の投稿: ${text}`}
    >
      <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther, iosLift]}>
        <View style={[styles.avatar, isMine ? styles.avatarMine : styles.avatarOther]}>
          <Text style={styles.avatarText}>{initialOf(post.authorName || name)}</Text>
        </View>
        <View style={styles.body}>
          <View style={styles.header}>
            <Text style={[styles.author, { color: sub }]} numberOfLines={1}>
              {name}
            </Text>
            {reactionCount > 0 && (
              <View style={[styles.badge, isMine && styles.badgeMine]}>
                <Ionicons name="heart" size={10} color={isMine ? colors.white : colors.accent} />
                <Text style={[styles.badgeText, isMine && styles.badgeTextMine]}>{reactionCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.text, { color: fg }]} numberOfLines={2}>
            {text}
          </Text>
        </View>
      </View>
      <MarkerTail
        fill={isMine ? colors.primary : colors.surface}
        outline={isMine ? MARKER_OUTLINE.mine : MARKER_OUTLINE.other}
        outlineWidth={MARKER_OUTLINE_WIDTH}
        {...TAIL}
      />
    </AnchoredMarker>
  );
}

export const PostMarker = memo(PostMarkerBase);

/** iOS（Apple マップ）はマーカーが普通のビューなので、影も欠けずに出せる。Android は縁取りだけ */
const iosLift = Platform.OS === "ios" ? elevation.sm : null;

const styles = StyleSheet.create({
  bubble: {
    maxWidth: MAX_WIDTH,
    flexDirection: "row",
    alignItems: "center",
    gap: AVATAR_GAP,
    borderRadius: radius.lg,
    borderWidth: MARKER_OUTLINE_WIDTH,
    paddingVertical: PAD_V,
    paddingLeft: PAD_LEFT,
    paddingRight: PAD_RIGHT,
  },
  bubbleOther: { backgroundColor: colors.surface, borderColor: MARKER_OUTLINE.other },
  bubbleMine: { backgroundColor: colors.primary, borderColor: MARKER_OUTLINE.mine },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarOther: { backgroundColor: colors.primarySoft },
  avatarMine: { backgroundColor: colors.white },
  avatarText: { fontSize: fontSize.sm - 1, fontWeight: "900", color: colors.primaryDeep },
  body: { flexShrink: 1, gap: LINE_GAP },
  header: { flexDirection: "row", alignItems: "center", gap: 6 },
  author: { fontSize: NAME_SIZE, lineHeight: NAME_LINE, fontWeight: "800", flexShrink: 1 },
  text: { fontSize: TEXT_SIZE, lineHeight: TEXT_LINE, fontWeight: "700" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 5,
    height: NAME_LINE,
    borderRadius: NAME_LINE / 2,
    backgroundColor: colors.accentSoft,
  },
  badgeMine: { backgroundColor: "rgba(255,255,255,0.22)" },
  badgeText: { fontSize: 10, fontWeight: "800", color: colors.accent },
  badgeTextMine: { color: colors.white },
});
