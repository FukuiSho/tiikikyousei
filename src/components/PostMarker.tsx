import { Ionicons } from "@expo/vector-icons";
import React, { memo, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Marker } from "react-native-maps";

import type { LatLng } from "../lib/geo";
import type { Post } from "../lib/models";
import { colors, fontSize, radius, spacing } from "../theme";

type Props = {
  post: Post;
  coordinate: LatLng;
  reactionCount: number;
  isMine: boolean;
  onPress: (post: Post) => void;
};

const snippet = (text: string) => {
  const chars = [...text.replace(/\s+/g, " ").trim()];
  return chars.length > 24 ? `${chars.slice(0, 24).join("")}…` : chars.join("");
};

/**
 * 地図上の吹き出し。
 * 独自ビューのマーカーを描画し続けると重く、Android では表示が欠けることもあるため、
 * 最初の描画が終わったら tracksViewChanges を切る（内容が変わったときだけ描き直す）。
 * 同じ理由で、マーカーの中では Reanimated の動きやグラデーション（描画が間に合わず欠けることがある）を使わない。
 */
function PostMarkerBase({ post, coordinate, reactionCount, isMine, onPress }: Props) {
  const [tracks, setTracks] = useState(true);
  const text = snippet(post.text);

  useEffect(() => {
    setTracks(true);
    const timer = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(timer);
  }, [text, reactionCount, isMine, post.imageURL]);

  const fg = isMine ? colors.white : colors.text;
  const sub = isMine ? "rgba(255,255,255,0.85)" : colors.textMuted;

  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
      onPress={() => onPress(post)}
      accessibilityLabel={`${post.authorName}の投稿: ${text}`}
    >
      <View style={styles.wrap}>
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
          <View style={styles.header}>
            <View style={[styles.dot, { backgroundColor: isMine ? colors.white : colors.primary }]} />
            <Text style={[styles.author, { color: sub }]} numberOfLines={1}>
              {isMine ? "あなた" : post.authorName}
            </Text>
          </View>
          <Text style={[styles.text, { color: fg }]} numberOfLines={2}>
            {text}
          </Text>
          {(post.imageURL || reactionCount > 0) && (
            <View style={styles.meta}>
              {post.imageURL ? <Ionicons name="image" size={12} color={sub} /> : null}
              {reactionCount > 0 && (
                <View style={[styles.badge, isMine && styles.badgeMine]}>
                  <Ionicons name="heart" size={10} color={isMine ? colors.white : colors.accent} />
                  <Text style={[styles.badgeText, isMine && styles.badgeTextMine]}>{reactionCount}</Text>
                </View>
              )}
            </View>
          )}
        </View>
        <View style={[styles.tail, { borderTopColor: isMine ? colors.primary : colors.surface }]} />
      </View>
    </Marker>
  );
}

export const PostMarker = memo(PostMarkerBase);

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingBottom: 3, paddingHorizontal: 3 },
  bubble: {
    maxWidth: 190,
    minWidth: 72,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  bubbleOther: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bubbleMine: { backgroundColor: colors.primary },
  header: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  author: { fontSize: fontSize.xs, fontWeight: "800", flexShrink: 1 },
  text: { fontSize: fontSize.sm, lineHeight: 18, fontWeight: "600" },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accentSoft,
  },
  badgeMine: { backgroundColor: "rgba(255,255,255,0.22)" },
  badgeText: { fontSize: 10, fontWeight: "800", color: colors.accent },
  badgeTextMine: { color: colors.white },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 9,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    marginTop: -1,
  },
});
