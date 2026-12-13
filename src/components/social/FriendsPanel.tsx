import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useUserProfile } from "../../hooks/useUserProfile";
import { otherMember } from "../../lib/ids";
import type { FriendRequest, Friendship } from "../../lib/models";
import { formatRelativeTime } from "../../lib/time";
import { enterFade, enterUp } from "../../motion";
import { acceptFriendRequest, deleteFriendRequest, removeFriend } from "../../services/friends";
import { colors, elevation, fontSize, HIT_SLOP, radius, spacing } from "../../theme";
import { confirm, showActionSheet } from "../actionSheet";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { PressableScale } from "../ui/PressableScale";
import { SkeletonCard } from "../ui/Skeleton";

type Props = {
  uid: string;
  friendships: readonly Friendship[];
  loading: boolean;
  incoming: readonly FriendRequest[];
  outgoing: readonly FriendRequest[];
  blockedUserIds: ReadonlySet<string>;
  onOpenProfile: (uid: string) => void;
  onAddFriend: () => void;
};

function Heading({ title, count }: { title: string; count?: number }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.headingText}>{title}</Text>
      {count ? <Text style={styles.headingCount}>{count}</Text> : null}
    </View>
  );
}

function IncomingRow({ uid, request, index }: { uid: string; request: FriendRequest; index: number }) {
  const profile = useUserProfile(request.from);
  const { busy, run } = useAsyncAction();
  const name = profile?.displayName ?? request.fromName;
  return (
    <Animated.View entering={enterUp(index)} style={[styles.row, styles.incoming]}>
      <Avatar uri={profile?.iconURL} name={name} size={44} />
      <View style={styles.rowBody}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta}>友達申請が届きました・{formatRelativeTime(request.createdAt)}</Text>
      </View>
      <View style={styles.rowActions}>
        <Button
          title="承認"
          compact
          disabled={busy}
          onPress={() => run(() => acceptFriendRequest(uid, request.from), "承認できませんでした")}
        />
        <Button
          title="断る"
          variant="secondary"
          compact
          disabled={busy}
          onPress={() => run(() => deleteFriendRequest(request.from, uid), "断れませんでした")}
        />
      </View>
    </Animated.View>
  );
}

function OutgoingRow({ uid, request, index }: { uid: string; request: FriendRequest; index: number }) {
  const profile = useUserProfile(request.to);
  const { busy, run } = useAsyncAction();
  const name = profile?.displayName ?? "…";
  return (
    <Animated.View entering={enterUp(index)} style={styles.row}>
      <Avatar uri={profile?.iconURL} name={profile?.displayName} size={40} />
      <View style={styles.rowBody}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta}>承認を待っています・{formatRelativeTime(request.createdAt)}</Text>
      </View>
      <Button
        title="取り消し"
        variant="secondary"
        compact
        loading={busy}
        onPress={() => run(() => deleteFriendRequest(uid, request.to), "取り消せませんでした")}
      />
    </Animated.View>
  );
}

function FriendRow({
  uid,
  friendship,
  index,
  onOpenProfile,
}: {
  uid: string;
  friendship: Friendship;
  index: number;
  onOpenProfile: (uid: string) => void;
}) {
  const other = otherMember(friendship.users, uid);
  const profile = useUserProfile(other);
  const { run } = useAsyncAction();
  // 退会済みのユーザーは出さない
  if (!other || profile === null) return null;
  const name = profile?.displayName ?? "読み込み中…";

  const openMenu = () =>
    showActionSheet(name, [
      { label: "プロフィールを見る", onPress: () => onOpenProfile(other) },
      {
        label: "友達をやめる",
        destructive: true,
        onPress: async () => {
          const ok = await confirm(
            `${name}さんと友達をやめますか？`,
            "相手に通知はされません。もう一度友達になるには、申請し直す必要があります。",
            "友達をやめる"
          );
          if (ok) await run(() => removeFriend(uid, other), "友達をやめられませんでした");
        },
      },
    ]);

  return (
    <Animated.View entering={enterUp(index)}>
      <PressableScale
        onPress={() => onOpenProfile(other)}
        onLongPress={openMenu}
        disabled={!profile}
        scaleTo={0.97}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={`${name}のプロフィールを見る`}
        accessibilityHint="長押しで、友達をやめるなどの操作"
      >
        <Avatar uri={profile?.iconURL} name={profile?.displayName} size={48} />
        <View style={styles.rowBody}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          {profile?.oneMessage ? (
            <Text style={styles.message} numberOfLines={1}>
              {profile.oneMessage}
            </Text>
          ) : null}
          <View style={styles.viaRow}>
            <Ionicons
              name={friendship.via === "shake" ? "hand-left-outline" : "person-add-outline"}
              size={11}
              color={colors.textMuted}
            />
            <Text style={styles.meta}>{friendship.via === "shake" ? "ふるふるで友達に" : "申請で友達に"}</Text>
          </View>
        </View>
        <PressableScale
          onPress={openMenu}
          hitSlop={HIT_SLOP}
          haptic="select"
          style={styles.more}
          accessibilityRole="button"
          accessibilityLabel={`${name}のメニュー`}
        >
          <Ionicons name="ellipsis-horizontal" size={18} color={colors.textSecondary} />
        </PressableScale>
      </PressableScale>
    </Animated.View>
  );
}

/** マイページの「友達」タブ。届いた申請・送った申請・友達の一覧 */
export function FriendsPanel({
  uid,
  friendships,
  loading,
  incoming,
  outgoing,
  blockedUserIds,
  onOpenProfile,
  onAddFriend,
}: Props) {
  const received = incoming.filter((r) => !blockedUserIds.has(r.from));
  const sent = outgoing.filter((r) => !blockedUserIds.has(r.to));
  const friends = friendships
    .filter((f) => {
      const other = otherMember(f.users, uid);
      return !!other && !blockedUserIds.has(other);
    })
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  return (
    <View style={styles.wrap}>
      {received.length > 0 ? (
        <View style={styles.group}>
          <Heading title="届いた申請" count={received.length} />
          {received.map((request, index) => (
            <IncomingRow key={request.id} uid={uid} request={request} index={index} />
          ))}
        </View>
      ) : null}

      <View style={styles.group}>
        <View style={styles.headingRow}>
          <Heading title="友達" count={friends.length} />
          <Button title="友達を追加" icon="person-add-outline" variant="ghost" compact onPress={onAddFriend} />
        </View>
        {loading ? (
          [0, 1].map((i) => <SkeletonCard key={i} style={styles.skeleton} />)
        ) : friends.length === 0 ? (
          <Animated.View entering={enterFade()} style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.emptyText}>
              まだ友達はいません。QRコードやマイID、ふるふるで友達になれます。
            </Text>
          </Animated.View>
        ) : (
          friends.map((friendship, index) => (
            <FriendRow
              key={friendship.id}
              uid={uid}
              friendship={friendship}
              index={index}
              onOpenProfile={onOpenProfile}
            />
          ))
        )}
      </View>

      {sent.length > 0 ? (
        <View style={styles.group}>
          <Heading title="送った申請" count={sent.length} />
          {sent.map((request, index) => (
            <OutgoingRow key={request.id} uid={uid} request={request} index={index} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  group: { gap: spacing.sm + 2 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.xs },
  headingText: { fontSize: fontSize.md, fontWeight: "800", color: colors.textSecondary },
  headingCount: {
    fontSize: fontSize.xs,
    fontWeight: "900",
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    overflow: "hidden",
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    fontVariant: ["tabular-nums"],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...elevation.sm,
  },
  incoming: { borderWidth: 1, borderColor: colors.accentSoft },
  rowBody: { flex: 1, gap: 2 },
  rowActions: { gap: spacing.xs + 2 },
  name: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  message: { fontSize: fontSize.sm, color: colors.textSecondary },
  meta: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  viaRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  more: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  skeleton: { ...elevation.sm },
  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  emptyText: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
});
