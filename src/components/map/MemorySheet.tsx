import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import type { Memory } from "../../lib/models";
import { colors, fontSize, radius, spacing } from "../../theme";
import { Sheet } from "../ui/Sheet";
import { formatDateTime } from "./format";

type Props = { visible: boolean; memory: Memory | null; onClose: () => void };

/** 思い出の写真を大きく見る（撮った日時・場所・一緒にいた人） */
export function MemorySheet({ visible, memory, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="思い出" maxHeightRatio={0.9}>
      {memory && (
        <View style={styles.body}>
          <Image
            source={{ uri: memory.photoURL }}
            style={styles.photo}
            contentFit="cover"
            transition={200}
            accessibilityLabel="思い出の写真"
          />
          <View style={styles.rows}>
            <Row icon="time-outline" text={memory.takenAt ? formatDateTime(memory.takenAt) : "日時不明"} />
            <Row icon="location-outline" text={memory.placeName || "場所の名前はありません"} />
            <Row icon="people-outline" text={memory.memberNames.length > 0 ? memory.memberNames.join("、") : "—"} />
          </View>
        </View>
      )}
    </Sheet>
  );
}

function Row({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.primaryDeep} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.xl, backgroundColor: colors.skeleton },
  rows: { gap: spacing.sm + 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  text: { flex: 1, fontSize: fontSize.md, color: colors.text, fontWeight: "600" },
});
