import { Platform, ViewStyle } from "react-native";

/** 色・余白・角丸・文字サイズ。画面ごとに色や数値を直書きしない */
export const colors = {
  primary: "#10A37F",
  primaryPressed: "#0C8A6B",
  primaryDeep: "#0A6B54",
  primarySoft: "#E1F5EE",
  accent: "#FF7A59",
  accentSoft: "#FFEDE6",
  sky: "#2BA4D9",
  background: "#F3F6F4",
  surface: "#FFFFFF",
  surfaceMuted: "#EDF2EF",
  border: "#E0E7E3",
  hairline: "rgba(14, 26, 21, 0.08)",
  text: "#0E1A15",
  textSecondary: "#4E5D56",
  textMuted: "#8A9791",
  danger: "#E5484D",
  dangerSoft: "#FDECEC",
  overlay: "rgba(8, 18, 14, 0.5)",
  white: "#FFFFFF",
  skeleton: "#E4EAE7",
  /** Android など、ぼかしが使えないときのすりガラス代わり */
  glass: "rgba(255, 255, 255, 0.93)",
  glassBorder: "rgba(255, 255, 255, 0.65)",
} as const;

/** グラデーション（expo-linear-gradient にそのまま渡す） */
export const gradients = {
  brand: ["#22C79E", "#10A37F", "#0B8A8F"],
  sunrise: ["#FFB36B", "#FF7A59", "#FF5C8A"],
  aurora: ["#22C79E", "#2BA4D9", "#6D7CFF"],
  heroWash: ["#DDF6EC", "#EAF4FB", "#F3F6F4"],
  danger: ["#FF6B6B", "#E5484D"],
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, pill: 999 } as const;

export const fontSize = { xs: 11, sm: 13, md: 15, lg: 17, xl: 20, xxl: 26, display: 32 } as const;

/** 指で押しやすい最小サイズ */
export const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 } as const;
export const MIN_TOUCH = 44;

const makeShadow = (opacity: number, blur: number, y: number, elevation: number, color = "#0B2A1F"): ViewStyle =>
  Platform.select<ViewStyle>({
    ios: { shadowColor: color, shadowOpacity: opacity, shadowRadius: blur, shadowOffset: { width: 0, height: y } },
    default: { elevation, shadowColor: color },
  });

/** 影の強さ。カードは sm、浮いているボタンは md、シートやバーは lg */
export const elevation = {
  sm: makeShadow(0.06, 10, 4, 2),
  md: makeShadow(0.12, 18, 8, 6),
  lg: makeShadow(0.18, 28, 14, 12),
} as const;

/** 色付きの光るような影（グラデーションのボタンに使う） */
export const glow = (color: string = colors.primary): ViewStyle => makeShadow(0.35, 16, 8, 8, color);

/** 互換用（従来の shadow） */
export const shadow = elevation.md;
