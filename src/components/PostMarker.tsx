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
 */
function PostMarkerBase({ post, coordinate, reactionCount, isMine, onPress }: Props) {
  const [tracks, setTracks] = useState(true);
  const text = snippet(post.text);

  useEffect(() => {
    setTracks(true);
    const timer = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(timer);
  }, [text, reactionCount, isMine, post.imageURL]);

  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
      onPress={() => onPress(post)}
      accessibilityLabel={`${post.authorName}の投稿: ${text}`}
    >
      <View style={styles.wrap}>
        <View style={[styles.bubble, isMine && styles.bubbleMine]}>
          <Text style={[styles.author, isMine && styles.textMine]} numberOfLines={1}>
            {isMine ? "あなた" : post.authorName}
          </Text>
          <Text style={[styles.text, isMine && styles.textMine]} numberOfLines={2}>
            {post.imageURL ? "📷 " : ""}
            {text}
          </Text>
          {reactionCount > 0 && (
            <Text style={[styles.meta, isMine && styles.textMine]}>♥ {reactionCount}</Text>
          )}
        </View>
        <View style={[styles.tail, isMine && styles.tailMine]} />
      </View>
    </Marker>
  );
}

export const PostMarker = memo(PostMarkerBase);

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingBottom: 2 },
  bubble: {
    maxWidth: 180,
    minWidth: 64,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleMine: { backgroundColor: colors.primary, borderColor: colors.primary },
  author: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "700" },
  text: { fontSize: fontSize.sm, color: colors.text, lineHeight: 18 },
  meta: { fontSize: fontSize.xs, color: colors.accent, marginTop: 2, fontWeight: "700" },
  textMine: { color: colors.white },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 9,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: colors.surface,
    marginTop: -1,
  },
  tailMine: { borderTopColor: colors.primary },
});
