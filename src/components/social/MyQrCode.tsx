import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Share, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { buildFriendQr, myIdFromUid } from "../../lib/ids";
import type { UserProfile } from "../../lib/models";
import { colors, elevation, fontSize, HIT_SLOP, radius, spacing } from "../../theme";
import { Avatar } from "../Avatar";
import { PressableScale } from "../ui/PressableScale";

/** マイID（古いアカウントでまだ保存されていなければ uid から作る） */
export const myIdOf = (profile: Pick<UserProfile, "uid" | "myId">) => profile.myId || myIdFromUid(profile.uid);

/** マイID を共有シートで送る（クリップボードの代わり。「コピー」もここから選べる） */
export const shareMyId = (myId: string) => {
  Share.share({ message: `地域共生アプリのマイID: ${myId}\n「友達を追加する」→「IDで探す」から申請してね。` }).catch(
    () => undefined
  );
};

/** マイID のピル。押すと共有シートを開く */
export function MyIdPill({ myId }: { myId: string }) {
  return (
    <PressableScale
      onPress={() => shareMyId(myId)}
      hitSlop={HIT_SLOP}
      scaleTo={0.96}
      style={styles.idPill}
      accessibilityRole="button"
      accessibilityLabel={`マイID ${myId}。共有する`}
    >
      <Text style={styles.idLabel}>マイID</Text>
      <Text style={styles.idValue} selectable>
        {myId}
      </Text>
      <Ionicons name="share-outline" size={14} color={colors.primary} />
    </PressableScale>
  );
}

const QR_SIZE = 200;

/** マイQRコード（読み取ると友達申請ができる）とマイID */
export function MyQrCode({ profile }: { profile: UserProfile }) {
  return (
    <View style={styles.card}>
      <View style={styles.who}>
        <Avatar uri={profile.iconURL} name={profile.displayName} size={36} />
        <Text style={styles.name} numberOfLines={1}>
          {profile.displayName}
        </Text>
      </View>
      <View style={styles.qrFrame} accessible accessibilityLabel="マイQRコード">
        <QRCode value={buildFriendQr(profile.uid)} size={QR_SIZE} color={colors.text} backgroundColor={colors.white} />
      </View>
      <Text style={styles.hint}>相手に読み取ってもらうと、友達申請ができます</Text>
      <MyIdPill myId={myIdOf(profile)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...elevation.sm,
  },
  who: { flexDirection: "row", alignItems: "center", gap: spacing.sm, maxWidth: "100%" },
  name: { flexShrink: 1, fontSize: fontSize.lg, fontWeight: "800", color: colors.text },
  qrFrame: {
    padding: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: "center", lineHeight: 19 },
  idPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  idLabel: { fontSize: fontSize.xs, fontWeight: "800", color: colors.primaryDeep },
  idValue: {
    fontSize: fontSize.md,
    fontWeight: "900",
    color: colors.primary,
    letterSpacing: 1,
    fontVariant: ["tabular-nums"],
  },
});
