import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { ProfileDetails } from "@/src/components/ProfileDetails";
import { StatRow } from "@/src/components/StatCard";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useEncounters } from "@/src/hooks/useEncounters";
import { useMyPosts } from "@/src/hooks/useMyPosts";
import { summarizeEncounters } from "@/src/lib/encounter";
import { totalReactions } from "@/src/lib/reactions";
import { formatRelativeTime } from "@/src/lib/time";
import { colors, fontSize, radius, spacing } from "@/src/theme";

export default function MyPageScreen() {
  const { uid, profile, blockedUserIds } = useReadySession();
  const { posts, loading } = useMyPosts(uid);
  const { encounters } = useEncounters(uid);
  const router = useRouter();
  const stats = summarizeEncounters(encounters, new Date());

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.profileCard}>
        <Avatar uri={profile.iconURL} name={profile.displayName} size={80} />
        <Text style={styles.name}>{profile.displayName}</Text>
        {profile.oneMessage ? <Text style={styles.oneMessage}>{profile.oneMessage}</Text> : null}
        <Button
          title="プロフィールを編集"
          icon="create-outline"
          variant="secondary"
          compact
          onPress={() => router.push("/profile-edit")}
        />
      </View>

      <StatRow
        items={[
          { label: "投稿", value: posts.length },
          { label: "すれ違った人数", value: stats.people },
          { label: "すれ違い回数", value: stats.total },
        ]}
      />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>プロフィール</Text>
        <ProfileDetails
          profile={profile}
          emptyText="自己紹介や趣味を登録すると、すれ違った人に知ってもらえます。"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>あなたの投稿</Text>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : posts.length === 0 ? (
          <Text style={styles.empty}>まだ投稿はありません。地図の「投稿する」から投稿できます。</Text>
        ) : (
          posts.map((post) => (
            <Pressable
              key={post.id}
              onPress={() => router.push({ pathname: "/post/[id]", params: { id: post.id } })}
              style={({ pressed }) => [styles.postRow, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`投稿: ${post.text}`}
            >
              {post.imageURL ? (
                <Image source={{ uri: post.imageURL }} style={styles.thumb} contentFit="cover" />
              ) : (
                <View style={[styles.thumb, styles.thumbEmpty]}>
                  <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
                </View>
              )}
              <View style={styles.postBody}>
                <Text style={styles.postText} numberOfLines={2}>
                  {post.text}
                </Text>
                <Text style={styles.postMeta}>
                  {formatRelativeTime(post.createdAt)}・リアクション {totalReactions(post.reactions, blockedUserIds)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  name: { fontSize: fontSize.xl, fontWeight: "800", color: colors.text, marginTop: spacing.xs },
  oneMessage: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center", marginBottom: spacing.sm },
  section: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
  sectionTitle: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  empty: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  postRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.xs },
  thumb: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  thumbEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  postBody: { flex: 1, gap: 2 },
  postText: { fontSize: fontSize.md, color: colors.text },
  postMeta: { fontSize: fontSize.xs, color: colors.textMuted },
  pressed: { opacity: 0.7 },
});
