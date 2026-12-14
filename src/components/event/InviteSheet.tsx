import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Share, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { buildEventLink } from "../../lib/eventLink";
import { formatEventSchedule } from "../../lib/eventStatus";
import type { CommunityEvent } from "../../lib/models";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Button } from "../Button";
import { Sheet } from "../ui/Sheet";

const QR_SIZE = 200;

/** 招待の文面（共有シートで送る） */
const inviteMessage = (event: CommunityEvent) =>
  [
    `「${event.title}」に参加しませんか？`,
    `日程: ${formatEventSchedule(event.startAt, event.endAt)}`,
    event.demo
      ? "地域共生アプリの「マイページ → デモを体験する → 開催中のデモイベント」から参加できます。"
      : "地域共生アプリの地図から参加できます。",
    "アプリの「友達を追加 → QRを読み取る」で招待QRを読み取っても開けます。",
    buildEventLink(event.id),
  ].join("\n");

/** イベントの招待: QR コードと、文面を送るボタン */
export function InviteSheet({ event, visible, onClose }: { event: CommunityEvent; visible: boolean; onClose: () => void }) {
  const share = () => {
    Share.share({ message: inviteMessage(event) }).catch(() => undefined);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="招待する" maxHeightRatio={0.9}>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.qrFrame} accessible accessibilityLabel="イベントの招待QRコード">
          <QRCode value={buildEventLink(event.id)} size={QR_SIZE} color={colors.text} backgroundColor={colors.white} />
        </View>
        <View style={styles.hintRow}>
          <Ionicons name="scan-outline" size={16} color={colors.primary} />
          <Text style={styles.hint}>相手のアプリの「友達を追加 → QRを読み取る」で読み取ると、このイベントが開きます</Text>
        </View>
        <Button title="招待の文面を送る" icon="share-outline" onPress={share} style={styles.full} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: "center", gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  title: { fontSize: fontSize.lg, fontWeight: "900", color: colors.text, textAlign: "center" },
  qrFrame: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  hintRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  hint: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  full: { alignSelf: "stretch" },
});
