import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useUserProfile } from "../hooks/useUserProfile";
import type { Reply } from "../lib/models";
import type { ReactionType } from "../lib/reactions";
import { formatRelativeTime } from "../lib/time";
import { colors, fontSize, HIT_SLOP, spacing } from "../theme";
import { Avatar } from "./Avatar";
import { ReactionBar } from "./ReactionBar";

type Props = {
  reply: Reply;
  uid: string;
  blockedUserIds: ReadonlySet<string>;
  onReaction: (reply: Reply, next: ReactionType | null) => void;
  onMenu: (reply: Reply) => void;
  onAuthorPress: (authorId: string) => void;
};

export function ReplyItem({ reply, uid, blockedUserIds, onReaction, onMenu, onAuthorPress }: Props) {
  // 名前とアイコンは最新のプロフィールを優先する（退会済みなら投稿時の名前）
  const author = useUserProfile(reply.authorId);
  const name = author?.displayName ?? reply.authorName;
  const icon = author ? author.iconURL : reply.authorIconURL;

  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => onAuthorPress(reply.authorId)} accessibilityRole="button" accessibilityLabel={`${name}のプロフィール`}>
        <Avatar uri={icon} name={name} size={32} />
      </Pressable>
      <View style={styles.body}>
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
            {reply.authorId === uid ? "（あなた）" : ""}
          </Text>
          <Text style={styles.time}>{formatRelativeTime(reply.createdAt)}</Text>
          <Pressable
            onPress={() => onMenu(reply)}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="返信のメニュー"
            style={styles.menu}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
        <Text style={styles.text} selectable>
          {reply.text}
        </Text>
        <ReactionBar
          reactions={reply.reactions}
          uid={uid}
          blockedUserIds={blockedUserIds}
          onChange={(next) => onReaction(reply, next)}
          small
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.md },
  body: { flex: 1, gap: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { fontSize: fontSize.sm, fontWeight: "700", color: colors.text, flexShrink: 1 },
  time: { fontSize: fontSize.xs, color: colors.textMuted },
  menu: { marginLeft: "auto", padding: 2 },
  text: { fontSize: fontSize.md, color: colors.text, lineHeight: 22 },
});
