import { Platform } from "react-native";

/** 色・余白・角丸・文字サイズ。画面ごとに色や数値を直書きしない */
export const colors = {
  primary: "#2F7D5B",
  primaryPressed: "#256449",
  primarySoft: "#E5F2EC",
  accent: "#F08A4B",
  background: "#F6F7F5",
  surface: "#FFFFFF",
  surfaceMuted: "#F0F2EF",
  border: "#E1E5E0",
  text: "#1E2522",
  textSecondary: "#5B6660",
  textMuted: "#8A948E",
  danger: "#C8453B",
  dangerSoft: "#FBE9E7",
  overlay: "rgba(18, 24, 21, 0.45)",
  white: "#FFFFFF",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const fontSize = { xs: 11, sm: 13, md: 15, lg: 17, xl: 20, xxl: 26 } as const;

/** 指で押しやすい最小サイズ */
export const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 } as const;
export const MIN_TOUCH = 44;

export const shadow = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  default: { elevation: 4 },
});
