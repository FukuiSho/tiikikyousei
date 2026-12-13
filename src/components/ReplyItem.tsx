import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useUserProfile } from "../hooks/useUserProfile";
import type { Reply } from "../lib/models";
import type { ReactionType } from "../lib/reactions";
import { formatRelativeTime } from "../lib/time";
import { colors, fontSize, HIT_SLOP, spacing } from "../theme";
import { Avatar } from "./Avatar";
import { ReactionBar } from "./ReactionBar";
import { PressableScale } from "./ui/PressableScale";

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
      <PressableScale
        onPress={() => onAuthorPress(reply.authorId)}
        haptic="select"
        scaleTo={0.9}
        accessibilityRole="button"
        accessibilityLabel={`${name}のプロフィール`}
      >
        <Avatar uri={icon} name={name} size={36} />
      </PressableScale>
      <View style={styles.body}>
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
            {reply.authorId === uid ? "（あなた）" : ""}
          </Text>
          <Text style={styles.time}>{formatRelativeTime(reply.createdAt)}</Text>
          <PressableScale
            onPress={() => onMenu(reply)}
            hitSlop={HIT_SLOP}
            haptic="select"
            scaleTo={0.85}
            accessibilityRole="button"
            accessibilityLabel="返信のメニュー"
            style={styles.menu}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={colors.textMuted} />
          </PressableScale>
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
  wrap: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.md + 2 },
  body: { flex: 1, gap: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { fontSize: fontSize.sm + 1, fontWeight: "800", color: colors.text, flexShrink: 1 },
  time: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  menu: {
    marginLeft: "auto",
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  text: { fontSize: fontSize.md, color: colors.text, lineHeight: 23 },
});
