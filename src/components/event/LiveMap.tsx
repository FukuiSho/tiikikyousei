import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Polyline } from "react-native-maps";

import type { LatLng } from "../../lib/geo";
import { haptic } from "../../motion";
import { colors, elevation, fontSize, radius, spacing } from "../../theme";
import { MAP_STYLE, regionAround } from "../map/mapStyle";
import { PressableScale } from "../ui/PressableScale";
import { DestinationPin, ParticipantPin, type LivePinKind } from "./LivePins";

export type MapPerson = {
  id: string;
  name: string;
  kind: LivePinKind;
  position: LatLng;
  status: string;
  arrived: boolean;
};

/** 追従中の拡大の度合い（緯度経度の幅） */
const FOLLOW_DELTA = 0.006;
/** 最初はデモ参加者の出発点（目的地から最大 900m）まで入る広さで出す */
const OVERVIEW_DELTA = 0.022;

/**
 * 開催中の地図: 目的地・参加者全員の現在地（名前と到着予想の札付き）・自分の経路。
 * 追従をオンにすると自分の位置に合わせて地図が動く。地図を指で動かすと追従は切れる。
 */
export function LiveMap({
  destination,
  title,
  people,
  me,
  route,
  follow,
  onFollowChange,
  onTouch,
}: {
  destination: LatLng;
  title: string;
  people: MapPerson[];
  me: LatLng | null;
  /** 自分の残りの経路 */
  route: LatLng[] | null;
  follow: boolean;
  onFollowChange: (follow: boolean) => void;
  /** 地図を触っている間は外側のスクロールを止める */
  onTouch: (touching: boolean) => void;
}) {
  const mapRef = useRef<MapView>(null);
  const meLat = me?.latitude;
  const meLng = me?.longitude;

  // 追従中は自分の位置に合わせて地図を動かす
  useEffect(() => {
    if (!follow || meLat === undefined || meLng === undefined) return;
    mapRef.current?.animateCamera({ center: { latitude: meLat, longitude: meLng } }, { duration: 600 });
  }, [follow, meLat, meLng]);

  const toggleFollow = () => {
    haptic.select();
    const next = !follow;
    onFollowChange(next);
    if (next && me) mapRef.current?.animateToRegion(regionAround(me, FOLLOW_DELTA), 500);
  };

  const showAll = () => {
    haptic.select();
    onFollowChange(false);
    const points = [destination, ...people.map((p) => p.position)];
    mapRef.current?.fitToCoordinates(points, {
      edgePadding: { top: 80, right: 60, bottom: 60, left: 60 },
      animated: true,
    });
  };

  return (
    <View
      style={styles.box}
      onTouchStart={() => onTouch(true)}
      onTouchEnd={() => onTouch(false)}
      onTouchCancel={() => onTouch(false)}
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={regionAround(destination, OVERVIEW_DELTA)}
        customMapStyle={MAP_STYLE}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        showsPointsOfInterests={false}
        onPanDrag={() => {
          if (follow) onFollowChange(false);
        }}
      >
        {route && route.length >= 2 ? (
          <Polyline
            coordinates={route}
            strokeColor={colors.accent}
            strokeWidth={5}
            lineCap="round"
            lineJoin="round"
          />
        ) : null}
        <DestinationPin coordinate={destination} title={title} />
        {people.map((p) => (
          <ParticipantPin
            key={p.id}
            coordinate={p.position}
            name={p.name}
            status={p.status}
            kind={p.kind}
            arrived={p.arrived}
          />
        ))}
      </MapView>
      <View style={styles.controls} pointerEvents="box-none">
        <PressableScale
          onPress={showAll}
          haptic={false}
          style={styles.control}
          accessibilityRole="button"
          accessibilityLabel="全員が入るように表示"
        >
          <Ionicons name="scan-outline" size={16} color={colors.text} />
          <Text style={styles.controlText}>全員</Text>
        </PressableScale>
        <PressableScale
          onPress={toggleFollow}
          haptic={false}
          disabled={!me}
          style={[styles.control, follow && styles.controlOn, !me && styles.controlDisabled]}
          accessibilityRole="switch"
          accessibilityState={{ checked: follow, disabled: !me }}
          accessibilityLabel="自分の位置を追従"
        >
          <Ionicons name={follow ? "locate" : "locate-outline"} size={16} color={follow ? colors.white : colors.text} />
          <Text style={[styles.controlText, follow && styles.controlTextOn]}>{follow ? "追従中" : "追従"}</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 340, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surfaceMuted },
  controls: { position: "absolute", top: spacing.sm, right: spacing.sm, flexDirection: "row", gap: spacing.sm },
  control: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    ...elevation.sm,
  },
  controlOn: { backgroundColor: colors.accent },
  controlDisabled: { opacity: 0.5 },
  controlText: { fontSize: fontSize.sm, fontWeight: "800", color: colors.text },
  controlTextOn: { color: colors.white },
});
