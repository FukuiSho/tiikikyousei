import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/src/components/Avatar";
import { EmptyState } from "@/src/components/EmptyState";
import { HeaderButton } from "@/src/components/HeaderButton";
import { ReactionBar } from "@/src/components/ReactionBar";
import { ReplyItem } from "@/src/components/ReplyItem";
import { confirm, showActionSheet } from "@/src/components/actionSheet";
import { PressableScale } from "@/src/components/ui/PressableScale";
import { Skeleton } from "@/src/components/ui/Skeleton";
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
import { enterFade, enterPop, enterUp, exitFade, haptic, layoutSpring, springs } from "@/src/motion";
import { colors, elevation, fontSize, glow, gradients, radius, spacing } from "@/src/theme";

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
      haptic.success();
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
        <PostSkeleton />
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
    <View>
      <Animated.View entering={enterUp(0)} style={styles.postCard}>
        <View style={styles.authorRow}>
          <PressableScale
            onPress={() => openProfile(post.authorId)}
            haptic="select"
            scaleTo={0.97}
            style={styles.authorButton}
            accessibilityRole="button"
            accessibilityLabel={`${authorName}のプロフィール`}
          >
            <Avatar uri={authorIcon} name={authorName} size={48} ring />
            <View style={styles.authorText}>
              <Text style={styles.authorName} numberOfLines={1}>
                {authorName}
                {isMine ? "（あなた）" : ""}
              </Text>
              <View style={styles.metaRow}>
                <View style={styles.metaChip}>
                  <Ionicons name="time-outline" size={11} color={colors.textSecondary} />
                  <Text style={styles.meta}>{formatRelativeTime(post.createdAt)}</Text>
                </View>
                {distance !== null && (
                  <View style={[styles.metaChip, styles.metaChipAccent]}>
                    <Ionicons name="navigate" size={10} color={colors.primaryDeep} />
                    <Text style={[styles.meta, styles.metaAccent]}>ここから{formatDistance(distance)}</Text>
                  </View>
                )}
              </View>
            </View>
          </PressableScale>
          <PressableScale
            onPress={onPostMenu}
            haptic="select"
            scaleTo={0.85}
            hitSlop={12}
            style={styles.menuButton}
            accessibilityRole="button"
            accessibilityLabel="投稿のメニュー"
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
          </PressableScale>
        </View>

        <Text style={styles.postText} selectable>
          {post.text}
        </Text>

        {post.imageURL ? (
          <Animated.View entering={enterFade(120)} style={styles.imageFrame}>
            <Image
              source={{ uri: post.imageURL }}
              style={[styles.postImage, { aspectRatio: imageRatio }]}
              contentFit="cover"
              transition={300}
              onLoad={(e) => {
                if (e.source.width && e.source.height) setImageRatio(Math.max(0.6, e.source.width / e.source.height));
              }}
              accessibilityLabel="投稿の写真"
            />
          </Animated.View>
        ) : null}

        <ReactionBar reactions={post.reactions} uid={uid} blockedUserIds={blockedUserIds} onChange={onPostReaction} />
      </Animated.View>

      <Animated.View entering={enterUp(1)} style={styles.repliesHeader}>
        <Text style={styles.repliesTitle}>返信</Text>
        <Animated.View key={visibleReplies.length} entering={enterPop()} style={styles.countPill}>
          <Text style={styles.countPillText}>{visibleReplies.length}</Text>
        </Animated.View>
        {hiddenCount > 0 ? <Text style={styles.hiddenNote}>ブロック中の{hiddenCount}件を非表示</Text> : null}
      </Animated.View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 56 : 0}
    >
      <Stack.Screen options={{ headerLeft: closeButton }} />
      <Animated.FlatList
        data={visibleReplies}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        itemLayoutAnimation={layoutSpring}
        renderItem={({ item, index }) => (
          <Animated.View entering={enterUp(index + 2)} exiting={exitFade} style={styles.replyWrap}>
            <ReplyItem
              reply={item}
              uid={uid}
              blockedUserIds={blockedUserIds}
              onReaction={onReplyReaction}
              onMenu={onReplyMenu}
              onAuthorPress={openProfile}
            />
          </Animated.View>
        )}
        ListEmptyComponent={
          <Animated.View entering={enterUp(2)} style={styles.noReplies}>
            <Text style={styles.noRepliesEmoji}>💬</Text>
            <Text style={styles.noRepliesText}>まだ返信はありません。最初の返信をしてみましょう。</Text>
          </Animated.View>
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      />

      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        {over && (
          <Animated.Text entering={enterFade()} exiting={exitFade} style={styles.overText}>
            返信は{REPLY_TEXT_MAX}文字までです（{countChars(draft)}文字）
          </Animated.Text>
        )}
        <View style={styles.inputRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="返信を書く…"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            style={[styles.input, over && styles.inputOver]}
            multiline
            accessibilityLabel="返信の入力欄"
          />
          <SendButton sending={sending} enabled={!!draft.trim() && !over} onPress={send} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** 送信ボタン。送れる状態になるとポンと大きくなり、グラデーションが灯る */
function SendButton({ sending, enabled, onPress }: { sending: boolean; enabled: boolean; onPress: () => void }) {
  const active = useSharedValue(enabled ? 1 : 0);
  useEffect(() => {
    active.value = withSpring(enabled ? 1 : 0, springs.bouncy);
  }, [enabled, active]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + active.value * 0.65,
    transform: [{ scale: 0.82 + active.value * 0.18 }, { rotate: `${(1 - active.value) * -30}deg` }],
  }));

  if (sending) return <ActivityIndicator color={colors.primary} style={styles.send} />;
  return (
    <PressableScale
      onPress={onPress}
      disabled={!enabled}
      haptic="tap"
      scaleTo={0.85}
      accessibilityRole="button"
      accessibilityLabel="返信を送信"
      accessibilityState={{ disabled: !enabled }}
    >
      <Animated.View style={[styles.send, enabled && glow(colors.primary), style]}>
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 21 }]}
        />
        <Ionicons name="arrow-up" size={20} color={colors.white} />
      </Animated.View>
    </PressableScale>
  );
}

/** 投稿を読み込んでいる間の形だけの表示 */
function PostSkeleton() {
  return (
    <View style={styles.flex}>
      <View style={[styles.postCard, styles.skeletonCard]}>
        <View style={styles.authorRow}>
          <Skeleton width={48} height={48} radius={24} />
          <View style={styles.skeletonLines}>
            <Skeleton width="40%" height={14} />
            <Skeleton width="60%" height={10} />
          </View>
        </View>
        <Skeleton height={16} />
        <Skeleton width="80%" height={16} />
        <Skeleton height={180} radius={radius.xl} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  list: { paddingBottom: spacing.xl, paddingTop: spacing.sm },
  postCard: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.md + 2,
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    borderRadius: radius.xxl,
    ...elevation.sm,
  },
  skeletonCard: { marginTop: spacing.sm },
  skeletonLines: { flex: 1, gap: spacing.sm },
  authorRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  authorButton: { flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 },
  authorText: { flex: 1, gap: 4 },
  authorName: { fontSize: fontSize.md + 1, fontWeight: "900", color: colors.text },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: spacing.sm,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  metaChipAccent: { backgroundColor: colors.primarySoft },
  meta: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: "700" },
  metaAccent: { color: colors.primaryDeep },
  menuButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  postText: { fontSize: fontSize.lg + 1, color: colors.text, lineHeight: 28, letterSpacing: 0.2 },
  imageFrame: { borderRadius: radius.xl, ...elevation.md, backgroundColor: colors.surface },
  postImage: { width: "100%", borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
  repliesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg + 4,
    marginBottom: spacing.sm,
  },
  repliesTitle: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text },
  countPill: {
    minWidth: 26,
    height: 22,
    paddingHorizontal: spacing.sm,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  countPillText: { fontSize: fontSize.xs + 1, fontWeight: "900", color: colors.primaryDeep, fontVariant: ["tabular-nums"] },
  hiddenNote: { fontSize: fontSize.xs, color: colors.textMuted, flexShrink: 1 },
  replyWrap: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: radius.xl,
    ...elevation.sm,
  },
  noReplies: { alignItems: "center", gap: spacing.sm, padding: spacing.xl },
  noRepliesEmoji: { fontSize: 32 },
  noRepliesText: { textAlign: "center", color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  inputBar: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    gap: spacing.xs,
    ...elevation.lg,
  },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    borderRadius: 21,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.lg,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: fontSize.md,
    color: colors.text,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  inputOver: { borderColor: colors.danger },
  send: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  overText: { color: colors.danger, fontSize: fontSize.xs, fontWeight: "700", paddingHorizontal: spacing.sm },
});
