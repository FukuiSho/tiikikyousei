import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useReadySession } from "../../contexts/SessionContext";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import type { UserProfile } from "../../lib/models";
import { enterPop, enterUp, haptic } from "../../motion";
import { sendFriendRequest } from "../../services/friends";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { myIdOf } from "./MyQrCode";

/** 相手との今の関係（申請ボタンの出し分けに使う） */
export type Relation = "friend" | "sent" | "received" | "none";

const RESULT_TEXT = {
  sent: "申請しました",
  accepted: "友達になりました",
  already: "すでに友達です",
} as const;

type Props = {
  target: UserProfile;
  relation: Relation;
  index?: number;
};

/** QR やマイID で見つけた人。プロフィールの要約と「友達申請」 */
export function FriendCandidateCard({ target, relation, index = 0 }: Props) {
  const { uid, profile } = useReadySession();
  const { busy, run } = useAsyncAction();
  const [result, setResult] = useState<keyof typeof RESULT_TEXT | null>(null);

  const request = () =>
    run(async () => {
      const outcome = await sendFriendRequest(uid, profile.displayName, target.uid);
      setResult(outcome);
      haptic.success();
    }, "申請できませんでした");

  const status: { icon: keyof typeof Ionicons.glyphMap; text: string } | null = result
    ? { icon: "checkmark-circle", text: RESULT_TEXT[result] }
    : relation === "friend"
      ? { icon: "people", text: "すでに友達です" }
      : relation === "sent"
        ? { icon: "time-outline", text: "申請済みです。承認を待っています" }
        : null;

  return (
    <Animated.View entering={enterUp(index)} style={styles.card}>
      <View style={styles.head}>
        <Avatar uri={target.iconURL} name={target.displayName} size={56} ring />
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {target.displayName}
          </Text>
          {target.oneMessage ? (
            <Text style={styles.message} numberOfLines={2}>
              {target.oneMessage}
            </Text>
          ) : null}
          <Text style={styles.meta}>マイID {myIdOf(target)}</Text>
        </View>
      </View>
      {status ? (
        <Animated.View key={status.text} entering={enterPop()} style={styles.status}>
          <Ionicons name={status.icon} size={16} color={colors.primary} />
          <Text style={styles.statusText}>{status.text}</Text>
        </Animated.View>
      ) : (
        <Button
          title={relation === "received" ? "申請を承認して友達になる" : "友達申請"}
          icon="person-add-outline"
          loading={busy}
          onPress={request}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  body: { flex: 1, gap: 3 },
  name: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
  message: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
  meta: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "700", letterSpacing: 0.3 },
  status: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    minHeight: 48,
  },
  statusText: { fontSize: fontSize.md, fontWeight: "800", color: colors.primaryDeep },
});
