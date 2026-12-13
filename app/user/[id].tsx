import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/src/components/Avatar";
import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { Loading } from "@/src/components/Loading";
import { ProfileDetails } from "@/src/components/ProfileDetails";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useModerationActions } from "@/src/hooks/useModerationActions";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import type { Encounter } from "@/src/lib/models";
import { formatRelativeTime } from "@/src/lib/time";
import { subscribeEncounterWith } from "@/src/services/encounters";
import { colors, fontSize, radius, spacing } from "@/src/theme";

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
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: profile.displayName }} />
      <View style={styles.card}>
        <Avatar uri={blocked ? null : profile.iconURL} name={profile.displayName} size={88} />
        <Text style={styles.name}>{profile.displayName}</Text>
        {!blocked && profile.oneMessage ? <Text style={styles.oneMessage}>{profile.oneMessage}</Text> : null}
        {encounter && (
          <View style={styles.encounter}>
            <Text style={styles.encounterText}>
              {encounter.count}回すれ違い・最後は{formatRelativeTime(encounter.lastAt)}
            </Text>
          </View>
        )}
      </View>

      {blocked ? (
        <Text style={styles.blockedText}>このユーザーをブロックしています。</Text>
      ) : (
        <View style={styles.section}>
          <ProfileDetails profile={profile} emptyText="プロフィールはまだ登録されていません。" />
        </View>
      )}

      {!isSelf && (
        <View style={styles.actions}>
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
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, alignItems: "center", gap: spacing.sm },
  name: { fontSize: fontSize.xl, fontWeight: "800", color: colors.text, marginTop: spacing.xs },
  oneMessage: { fontSize: fontSize.md, color: colors.textSecondary, textAlign: "center" },
  encounter: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, marginTop: spacing.xs },
  encounterText: { fontSize: fontSize.sm, color: colors.primary, fontWeight: "700" },
  section: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg },
  blockedText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: "center" },
  actions: { gap: spacing.sm },
});
