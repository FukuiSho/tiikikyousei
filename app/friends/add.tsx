import { Ionicons } from "@expo/vector-icons";
import { type BarcodeScanningResult, CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { ActivityIndicator, Keyboard, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/src/components/Button";
import { FriendCandidateCard, type Relation } from "@/src/components/social/FriendCandidateCard";
import { MyQrCode } from "@/src/components/social/MyQrCode";
import { type Segment, SegmentTabs } from "@/src/components/social/SegmentTabs";
import { TextField } from "@/src/components/TextField";
import { useReadySession } from "@/src/contexts/SessionContext";
import { useFriendRequests, useFriends } from "@/src/hooks/useFriends";
import { useUserProfile } from "@/src/hooks/useUserProfile";
import { MY_ID_LENGTH } from "@/src/lib/constants";
import { parseEventLink } from "@/src/lib/eventLink";
import { normalizeMyId, parseFriendQr } from "@/src/lib/ids";
import type { UserProfile } from "@/src/lib/models";
import { enterDown, enterFade, enterUp, haptic } from "@/src/motion";
import { findUsersByMyId } from "@/src/services/users";
import { colors, elevation, fontSize, radius, spacing } from "@/src/theme";

type Mode = "qr" | "scan" | "id";

const MODES: Segment<Mode>[] = [
  { key: "qr", label: "マイQR", icon: "qr-code-outline" },
  { key: "scan", label: "QRを読み取る", icon: "scan-outline" },
  { key: "id", label: "IDで探す", icon: "search-outline" },
];

type RelationOf = (uid: string) => Relation;

/** 案内の小さなカード（読み取りの失敗・検索結果なしなど） */
function Notice({
  icon,
  text,
  tone = "muted",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  tone?: "muted" | "warning";
}) {
  const warning = tone === "warning";
  return (
    <Animated.View entering={enterDown()} style={[styles.notice, warning && styles.noticeWarning]}>
      <Ionicons name={icon} size={18} color={warning ? colors.accent : colors.primary} />
      <Text style={[styles.noticeText, warning && styles.noticeTextWarning]}>{text}</Text>
    </Animated.View>
  );
}

/** 読み取った QR の持ち主 */
function ScannedUser({ uid, relation }: { uid: string; relation: Relation }) {
  const profile = useUserProfile(uid);
  if (profile === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (profile === null) return <Notice icon="person-remove-outline" text="ユーザーが見つかりませんでした。" tone="warning" />;
  return <FriendCandidateCard target={profile} relation={relation} />;
}

type ScanResult = { kind: "found"; uid: string } | { kind: "invalid" } | { kind: "self" } | { kind: "blocked" };

const SCAN_MESSAGES = {
  invalid: "このアプリのマイQRコードではないようです。",
  self: "これはあなたのマイQRコードです。",
  blocked: "ブロック中のユーザーです。設定でブロックを解除すると申請できます。",
} as const;

function QrScanner({ relationOf }: { relationOf: RelationOf }) {
  const { uid, blockedUserIds } = useReadySession();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState<ScanResult | null>(null);
  // 同じ QR を写している間は何度も届くので、最初の 1 回だけ扱う
  const lockedRef = useRef(false);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    haptic.select();
    // イベントの招待 QR なら、そのイベントを開く（この画面は閉じて置き換える）
    const eventId = parseEventLink(data);
    if (eventId) {
      router.replace({ pathname: "/event/[id]", params: { id: eventId } });
      return;
    }
    const target = parseFriendQr(data);
    if (!target) setResult({ kind: "invalid" });
    else if (target === uid) setResult({ kind: "self" });
    else if (blockedUserIds.has(target)) setResult({ kind: "blocked" });
    else setResult({ kind: "found", uid: target });
  };

  const reset = () => {
    lockedRef.current = false;
    setResult(null);
  };

  if (!permission) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permission}>
        <View style={styles.permissionIcon}>
          <Ionicons name="camera-outline" size={28} color={colors.primary} />
        </View>
        <Text style={styles.permissionTitle}>カメラの許可が必要です</Text>
        <Text style={styles.permissionText}>相手のマイQRコードを読み取るために、カメラを使います。</Text>
        <Button
          title={permission.canAskAgain ? "カメラを許可する" : "設定を開く"}
          icon="camera"
          onPress={() => {
            if (permission.canAskAgain) requestPermission();
            else Linking.openSettings();
          }}
        />
      </View>
    );
  }

  if (result?.kind === "found") {
    return (
      <View style={styles.section}>
        <ScannedUser uid={result.uid} relation={relationOf(result.uid)} />
        <Button title="もう一度読み取る" icon="scan-outline" variant="secondary" onPress={reset} />
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.cameraFrame}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={result ? undefined : onScanned}
        />
        <View pointerEvents="none" style={styles.reticle}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>
      </View>
      {result ? (
        <>
          <Notice icon="alert-circle-outline" text={SCAN_MESSAGES[result.kind]} tone="warning" />
          <Button title="もう一度読み取る" icon="scan-outline" variant="secondary" onPress={reset} />
        </>
      ) : (
        <Text style={styles.caption}>
          相手のマイページの「マイQRコード」を枠の中に写してください（イベントの招待QRも読み取れます）
        </Text>
      )}
    </View>
  );
}

function IdSearch({ relationOf }: { relationOf: RelationOf }) {
  const { uid, blockedUserIds } = useReadySession();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<{ users: UserProfile[]; self: boolean } | null>(null);

  const search = async () => {
    const myId = normalizeMyId(input);
    if (!myId) {
      setError(`マイIDは英数字${MY_ID_LENGTH}文字です`);
      haptic.warning();
      return;
    }
    Keyboard.dismiss();
    setError(null);
    setSearching(true);
    try {
      const users = await findUsersByMyId(myId);
      setFound({
        users: users.filter((u) => u.uid !== uid && !blockedUserIds.has(u.uid)),
        self: users.some((u) => u.uid === uid),
      });
    } catch (e) {
      console.warn("マイIDの検索に失敗しました", e);
      setError("検索できませんでした。通信状況を確認して、もう一度お試しください。");
    } finally {
      setSearching(false);
    }
  };

  return (
    <View style={styles.section}>
      <View style={styles.searchCard}>
        <TextField
          label="マイID"
          placeholder="例: a1B2c3D4"
          value={input}
          onChangeText={(text) => {
            setInput(text);
            if (error) setError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          maxLength={MY_ID_LENGTH + 4}
          returnKeyType="search"
          onSubmitEditing={search}
          error={error}
          hint="相手のマイページに表示されている英数字8文字のIDです"
        />
        <Button title="探す" icon="search" loading={searching} disabled={!input.trim()} onPress={search} />
      </View>
      {found ? (
        found.users.length > 0 ? (
          found.users.map((user, index) => (
            <FriendCandidateCard key={user.uid} target={user} relation={relationOf(user.uid)} index={index} />
          ))
        ) : (
          <Notice
            icon={found.self ? "person-circle-outline" : "search-outline"}
            text={found.self ? "これはあなたのマイIDです。" : "見つかりませんでした。IDをもう一度確かめてください。"}
          />
        )
      ) : null}
    </View>
  );
}

/** 友達を追加する: マイQR の表示・QR の読み取り・マイID で探す */
export default function AddFriendScreen() {
  const { uid, profile } = useReadySession();
  const { friendIds } = useFriends(uid);
  const { incoming, outgoing } = useFriendRequests(uid);
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("qr");

  const relationOf: RelationOf = (target) =>
    friendIds.has(target)
      ? "friend"
      : outgoing.some((r) => r.to === target)
        ? "sent"
        : incoming.some((r) => r.from === target)
          ? "received"
          : "none";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <SegmentTabs segments={MODES} value={mode} onChange={setMode} />
      <Animated.View key={mode} entering={enterFade()} style={styles.body}>
        {mode === "qr" ? (
          <Animated.View entering={enterUp(0)} style={styles.section}>
            <MyQrCode profile={profile} />
            <Text style={styles.caption}>
              近くにいる相手には「QRを読み取る」で、離れている相手にはマイIDを送って申請してもらいましょう。
            </Text>
          </Animated.View>
        ) : mode === "scan" ? (
          <QrScanner relationOf={relationOf} />
        ) : (
          <IdSearch relationOf={relationOf} />
        )}
      </Animated.View>
    </ScrollView>
  );
}

const CORNER = 28;
const CORNER_WIDTH = 4;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  body: { gap: spacing.lg },
  section: { gap: spacing.md },
  caption: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: "center", lineHeight: 20 },
  loading: { paddingVertical: spacing.xxl, alignItems: "center" },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  noticeWarning: { backgroundColor: colors.accentSoft },
  noticeText: { flex: 1, fontSize: fontSize.sm, color: colors.primaryDeep, fontWeight: "600", lineHeight: 19 },
  noticeTextWarning: { color: colors.text },

  permission: {
    alignItems: "stretch",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...elevation.sm,
  },
  permissionIcon: {
    alignSelf: "center",
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  permissionTitle: { fontSize: fontSize.lg, fontWeight: "800", color: colors.text, textAlign: "center" },
  permissionText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: "center", lineHeight: 20 },

  cameraFrame: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.xxl,
    overflow: "hidden",
    backgroundColor: colors.text,
  },
  reticle: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, margin: "16%" },
  corner: { position: "absolute", width: CORNER, height: CORNER, borderColor: colors.white },
  cornerTL: { top: 0, left: 0, borderTopWidth: CORNER_WIDTH, borderLeftWidth: CORNER_WIDTH, borderTopLeftRadius: radius.md },
  cornerTR: { top: 0, right: 0, borderTopWidth: CORNER_WIDTH, borderRightWidth: CORNER_WIDTH, borderTopRightRadius: radius.md },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: radius.md,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: radius.md,
  },

  searchCard: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...elevation.sm,
  },
});
