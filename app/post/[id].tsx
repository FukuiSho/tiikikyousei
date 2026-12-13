import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { EmptyState } from "@/src/components/EmptyState";
import { HeaderButton } from "@/src/components/HeaderButton";
import { Loading } from "@/src/components/Loading";
import { ReactionBar } from "@/src/components/ReactionBar";
import { ReplyItem } from "@/src/components/ReplyItem";
import { confirm, showActionSheet } from "@/src/components/actionSheet";
import { useCurrentLocation } from "@/src/contexts/LocationContext";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useModerationActions } from "@/src/hooks/useModerationActions";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import { REPLY_TEXT_MAX } from "@/src/lib/constants";
import { distanceMeters, formatDistance } from "@/src/lib/geo";
import type { Post, Reply } from "@/src/lib/models";
import type { ReactionType } from "@/src/lib/reactions";
import { formatRelativeTime } from "@/src/lib/time";
import { countChars, validateReplyText } from "@/src/lib/validation";
import { deletePost, setPostReaction, subscribePost } from "@/src/services/posts";
import { createReply, deleteReply, setReplyReaction, subscribeReplies } from "@/src/services/replies";
import { colors, fontSize, radius, spacing } from "@/src/theme";

const showError = (title: string) => (error: unknown) => {
  console.warn(title, error);
  Alert.alert(title, "通信状況を確認して、もう一度お試しください。");
};

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { uid, profile, blockedUserIds } = useReadySession();
  const { location } = useCurrentLocation();
  const { report, block, unblock } = useModerationActions();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [imageRatio, setImageRatio] = useState(4 / 3);

  useEffect(() => {
    if (!id) return;
    return subscribePost(id, setPost, (error) => {
      console.warn("投稿の読み込みに失敗しました", error);
      setPost(null);
    });
  }, [id]);

  useEffect(() => {
    if (!id) return;
    return subscribeReplies(id, setReplies, (error) => console.warn("返信の読み込みに失敗しました", error));
  }, [id]);

  const author = useUserProfile(post?.authorId);
  const authorName = author?.displayName ?? post?.authorName ?? "";
  const authorIcon = author ? author.iconURL : post?.authorIconURL;
  const visibleReplies = useMemo(
    () => replies.filter((r) => !blockedUserIds.has(r.authorId)),
    [replies, blockedUserIds]
  );
  const hiddenCount = replies.length - visibleReplies.length;
  const isMine = post?.authorId === uid;

  const openProfile = useCallback(
    (authorId: string) => {
      if (authorId === uid) router.push("/mypage");
      else router.push({ pathname: "/user/[id]", params: { id: authorId } });
    },
    [router, uid]
  );

  const onPostMenu = () => {
    if (!post) return;
    if (isMine) {
      showActionSheet(undefined, [
        {
          label: "投稿を削除",
          destructive: true,
          onPress: async () => {
            if (!(await confirm("投稿を削除しますか？", "返信もすべて削除されます。元に戻せません。", "削除"))) return;
            try {
              await deletePost(post);
              router.back();
            } catch (error) {
              showError("削除できませんでした")(error);
            }
          },
        },
      ]);
      return;
    }
    showActionSheet(undefined, [
      { label: "投稿を通報", onPress: () => report({ type: "post", postId: post.id, targetUserId: post.authorId }) },
      {
        label: `${authorName}さんをブロック`,
        destructive: true,
        onPress: async () => {
          if (await block(post.authorId, authorName)) router.back();
        },
      },
    ]);
  };

  const onReplyMenu = useCallback(
    (reply: Reply) => {
      if (!post) return;
      const canDelete = reply.authorId === uid || post.authorId === uid;
      const options = [];
      if (canDelete) {
        options.push({
          label: "返信を削除",
          destructive: true,
          onPress: async () => {
            if (!(await confirm("返信を削除しますか？", "元に戻せません。", "削除"))) return;
            deleteReply(post.id, reply.id).catch(showError("削除できませんでした"));
          },
        });
      }
      if (reply.authorId !== uid) {
        options.push({
          label: "返信を通報",
          onPress: () =>
            report({ type: "reply", postId: post.id, replyId: reply.id, targetUserId: reply.authorId }),
        });
        if (!canDelete) {
          options.push({
            label: `${reply.authorName}さんをブロック`,
            destructive: true,
            onPress: () => {
              block(reply.authorId, reply.authorName);
            },
          });
        }
      }
      showActionSheet(undefined, options);
    },
    [post, uid, report, block]
  );

  const onPostReaction = (next: ReactionType | null) => {
    if (!post) return;
    setPostReaction(post.id, uid, next).catch(showError("リアクションできませんでした"));
  };

  const onReplyReaction = useCallback(
    (reply: Reply, next: ReactionType | null) => {
      setReplyReaction(reply.postId, reply.id, uid, next).catch(showError("リアクションできませんでした"));
    },
    [uid]
  );

  const send = async () => {
    if (!post || sending) return;
    const error = validateReplyText(draft);
    if (error) {
      Alert.alert("返信できません", error);
      return;
    }
    setSending(true);
    try {
      await createReply(post.id, draft, profile);
      setDraft("");
    } catch (e) {
      showError("返信できませんでした")(e);
    } finally {
      setSending(false);
    }
  };

  const closeButton =
    Platform.OS === "ios"
      ? () => <HeaderButton icon="close" accessibilityLabel="閉じる" onPress={() => router.back()} />
      : undefined;

  if (post === undefined) {
    return (
      <>
        <Stack.Screen options={{ headerLeft: closeButton }} />
        <Loading />
      </>
    );
  }

  if (post === null) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerLeft: closeButton }} />
        <EmptyState icon="trash-outline" title="この投稿は削除されました" actionTitle="地図に戻る" onAction={() => router.back()} />
      </View>
    );
  }

  if (blockedUserIds.has(post.authorId)) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerLeft: closeButton }} />
        <EmptyState
          icon="eye-off-outline"
          title="ブロック中のユーザーの投稿です"
          actionTitle="ブロックを解除して表示"
          onAction={() => unblock(post.authorId)}
        />
      </View>
    );
  }

  const distance = location ? distanceMeters(location, post) : null;
  const over = countChars(draft) > REPLY_TEXT_MAX;

  const header = (
    <View style={styles.postCard}>
      <View style={styles.authorRow}>
        <Pressable
          onPress={() => openProfile(post.authorId)}
          style={styles.authorButton}
          accessibilityRole="button"
          accessibilityLabel={`${authorName}のプロフィール`}
        >
          <Avatar uri={authorIcon} name={authorName} size={44} />
          <View style={styles.authorText}>
            <Text style={styles.authorName} numberOfLines={1}>
              {authorName}
              {isMine ? "（あなた）" : ""}
            </Text>
            <Text style={styles.meta}>
              {formatRelativeTime(post.createdAt)}
              {distance !== null ? `・ここから${formatDistance(distance)}` : ""}
            </Text>
          </View>
        </Pressable>
        <Pressable onPress={onPostMenu} hitSlop={12} accessibilityRole="button" accessibilityLabel="投稿のメニュー">
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>

      <Text style={styles.postText} selectable>
        {post.text}
      </Text>

      {post.imageURL ? (
        <Image
          source={{ uri: post.imageURL }}
          style={[styles.postImage, { aspectRatio: imageRatio }]}
          contentFit="cover"
          transition={200}
          onLoad={(e) => {
            if (e.source.width && e.source.height) setImageRatio(Math.max(0.6, e.source.width / e.source.height));
          }}
          accessibilityLabel="投稿の写真"
        />
      ) : null}

      <ReactionBar reactions={post.reactions} uid={uid} blockedUserIds={blockedUserIds} onChange={onPostReaction} />

      <Text style={styles.repliesTitle}>
        返信 {visibleReplies.length}件{hiddenCount > 0 ? `（ブロック中の${hiddenCount}件を非表示）` : ""}
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 56 : 0}
    >
      <Stack.Screen options={{ headerLeft: closeButton }} />
      <FlatList
        data={visibleReplies}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View style={styles.replyWrap}>
            <ReplyItem
              reply={item}
              uid={uid}
              blockedUserIds={blockedUserIds}
              onReaction={onReplyReaction}
              onMenu={onReplyMenu}
              onAuthorPress={openProfile}
            />
          </View>
        )}
        ListEmptyComponent={<Text style={styles.noReplies}>まだ返信はありません。最初の返信をしてみましょう。</Text>}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      />

      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="返信を書く"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, over && styles.inputOver]}
          multiline
          accessibilityLabel="返信の入力欄"
        />
        {sending ? (
          <ActivityIndicator color={colors.primary} style={styles.send} />
        ) : (
          <Pressable
            onPress={send}
            disabled={!draft.trim() || over}
            style={({ pressed }) => [styles.send, (!draft.trim() || over) && styles.sendDisabled, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="返信を送信"
          >
            <Ionicons name="send" size={18} color={colors.white} />
          </Pressable>
        )}
      </View>
      {over && (
        <Text style={styles.overText}>
          返信は{REPLY_TEXT_MAX}文字までです（{countChars(draft)}文字）
        </Text>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  list: { paddingBottom: spacing.xl },
  postCard: { backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.md, marginBottom: spacing.sm },
  authorRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  authorButton: { flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 },
  authorText: { flex: 1 },
  authorName: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  meta: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  postText: { fontSize: fontSize.lg, color: colors.text, lineHeight: 26 },
  postImage: { width: "100%", borderRadius: radius.lg, backgroundColor: colors.surfaceMuted },
  repliesTitle: { fontSize: fontSize.sm, fontWeight: "700", color: colors.textSecondary, marginTop: spacing.sm },
  replyWrap: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  noReplies: { textAlign: "center", color: colors.textMuted, fontSize: fontSize.sm, padding: spacing.xl },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: fontSize.md,
    color: colors.text,
  },
  inputOver: { borderWidth: 1, borderColor: colors.danger },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendDisabled: { backgroundColor: colors.textMuted },
  pressed: { opacity: 0.7 },
  overText: { backgroundColor: colors.surface, color: colors.danger, fontSize: fontSize.xs, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
});
