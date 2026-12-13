import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { ProfileDetails, ProfileHero } from "@/src/components/ProfileDetails";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useClosedProfileText } from "@/src/hooks/useClosedProfileText";
import { useFriends } from "@/src/hooks/useFriends";
import { useModerationActions } from "@/src/hooks/useModerationActions";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import type { Encounter } from "@/src/lib/models";
import { profileTier } from "@/src/lib/profileTier";
import { formatRelativeTime } from "@/src/lib/time";
import { enterPop, enterUp } from "@/src/motion";
import { subscribeEncounterWith } from "@/src/services/encounters";
import { colors, elevation, fontSize, gradients, radius, spacing } from "@/src/theme";

/** 他のユーザーの公開プロフィール */
export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { uid, blockedUserIds } = useReadySession();
  const { report, block, unblock } = useModerationActions();
  const profile = useUserProfile(id);
  const router = useRouter();
  const [encounter, setEncounter] = useState<Encounter | null>(null);

  useEffect(() => {
    if (!id || id === uid) return;
    return subscribeEncounterWith(uid, id, setEncounter);
  }, [uid, id]);

  // 限定プロフィールは、5 回以上すれ違った人と友達だけが読める（ルールでも同じ条件を確かめる）
  const { friendIds } = useFriends(uid);
  const isOther = !!id && id !== uid && !blockedUserIds.has(id);
  const tier = profileTier(encounter?.count ?? 0, !!id && friendIds.has(id));
  const closed = useClosedProfileText(isOther && tier.closed ? id : null);

  if (profile === undefined) return <Loading />;
  if (profile === null) {
    return (
      <View style={styles.center}>
        <EmptyState icon="person-remove-outline" title="このユーザーは退会しました" />
      </View>
    );
  }

  const isSelf = id === uid;
  const blocked = blockedUserIds.has(profile.uid);

  return (
    <View style={styles.screen}>
      <LinearGradient pointerEvents="none" colors={gradients.heroWash} style={styles.wash} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack.Screen options={{ title: profile.displayName }} />
        <Animated.View entering={enterUp(0)}>
          <ProfileHero
            iconURL={blocked ? null : profile.iconURL}
            name={profile.displayName}
            oneMessage={blocked ? null : profile.oneMessage}
          >
            {encounter && (
              <Animated.View entering={enterPop(220)} style={styles.encounter}>
                <Ionicons name="footsteps" size={14} color={colors.primary} />
                <Text style={styles.encounterText}>
                  {encounter.count}回すれ違い・最後は{formatRelativeTime(encounter.lastAt)}
                </Text>
              </Animated.View>
            )}
          </ProfileHero>
        </Animated.View>

        {blocked ? (
          <Animated.View entering={enterUp(1)} style={styles.blockedCard}>
            <View style={styles.blockedIcon}>
              <Ionicons name="ban-outline" size={18} color={colors.textSecondary} />
            </View>
            <Text style={styles.blockedText}>このユーザーをブロックしています。</Text>
          </Animated.View>
        ) : (
          <ProfileDetails profile={profile} emptyText="プロフィールはまだ登録されていません。" />
        )}

        {isOther && tier.closed && closed.text ? (
          <Animated.View entering={enterUp(4)} style={styles.closedCard}>
            <View style={styles.closedHead}>
              <Ionicons name="lock-open-outline" size={16} color={colors.primary} />
              <Text style={styles.closedTitle}>限定プロフィール</Text>
            </View>
            <Text style={styles.closedText}>{closed.text}</Text>
            <Text style={styles.closedNote}>5回以上すれ違った人と友達だけに表示されています</Text>
          </Animated.View>
        ) : isOther && !tier.closed ? (
          <Animated.View entering={enterUp(4)} style={styles.blockedCard}>
            <View style={styles.blockedIcon}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
            </View>
            <Text style={styles.blockedText}>
              あと{tier.remainingToNext ?? 0}回すれ違うか友達になると、限定プロフィールが見られます
            </Text>
          </Animated.View>
        ) : null}

        {!isSelf && (
          <Animated.View entering={enterUp(5)} style={styles.actions}>
            {blocked ? (
              <Button title="ブロックを解除" variant="secondary" onPress={() => unblock(profile.uid)} />
            ) : (
              <Button
                title="ブロック"
                icon="ban-outline"
                variant="danger"
                onPress={async () => {
                  if (await block(profile.uid, profile.displayName)) router.back();
                }}
              />
            )}
            <Button
              title="このユーザーを通報"
              icon="flag-outline"
              variant="ghost"
              onPress={() => report({ type: "user", targetUserId: profile.uid })}
            />
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 300 },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  encounter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm - 2,
  },
  encounterText: { fontSize: fontSize.sm, color: colors.primaryDeep, fontWeight: "800" },
  blockedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  blockedIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  blockedText: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: "600" },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  closedCard: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  closedHead: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2 },
  closedTitle: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  closedText: { fontSize: fontSize.md, color: colors.text, lineHeight: 22 },
  closedNote: { fontSize: fontSize.xs, color: colors.textMuted },
});
