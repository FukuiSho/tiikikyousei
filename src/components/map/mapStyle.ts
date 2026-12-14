import type { Region } from "react-native-maps";

import type { LatLng } from "../../lib/geo";
import { colors, gradients } from "../../theme";

/** 最初に表示する範囲（緯度経度の幅） */
export const INITIAL_DELTA = 0.014;

/** Google マップ（Android）用の落ち着いた地図の色。店舗などの細かい表示を減らしてピンを目立たせる */
export const MAP_STYLE = [
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ saturation: -60 }, { lightness: 20 }] },
  { featureType: "transit", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ lightness: 25 }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ saturation: -30 }, { lightness: 8 }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#CFE8F3" }] },
];

export const regionAround = (p: LatLng, delta: number = INITIAL_DELTA): Region => ({
  latitude: p.latitude,
  longitude: p.longitude,
  latitudeDelta: delta,
  longitudeDelta: delta,
});

/** 検索で該当しないピンの濃さ */
export const DIMMED_OPACITY = 0.28;

/**
 * 吹き出し・写真ピンの縁取り。マーカー内の影は Android で欠けやすいので、縁の線で地図の地色から浮かせる。
 * 自分のもの（緑の地）は濃い緑、ほかの人のもの（白い地）は文字色を薄くした線。
 */
export const MARKER_OUTLINE = { mine: colors.primaryDeep, other: "rgba(14, 26, 21, 0.24)" } as const;
export const MARKER_OUTLINE_WIDTH = 1.5;

/** 種類ごとのピンの色（テーマの色から選ぶ。友達はオーロラのグラデーションの紫） */
export const PIN_COLORS = {
  post: colors.primary,
  person: colors.textMuted,
  friend: gradients.aurora[2],
  event: colors.sky,
  liveEvent: colors.accent,
  memory: colors.primaryDeep,
} as const;
