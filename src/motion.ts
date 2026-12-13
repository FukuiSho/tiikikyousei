import * as Haptics from "expo-haptics";
import {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutUp,
  LinearTransition,
  WithSpringConfig,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";

/**
 * 動きの共通設定。画面ごとにばねの値を直書きしない。
 * 出入りのアニメーションは端末の「視差効果を減らす」設定に従う（Reanimated の既定）。
 */
export const springs = {
  /** 押したときの縮み・タブの移動など、すぐ反応してほしい動き */
  snappy: { damping: 18, stiffness: 300, mass: 0.7 },
  /** 離したときの戻り・ポップ。少しだけ弾む */
  bouncy: { damping: 11, stiffness: 260, mass: 0.8 },
  /** 大きな要素の移動 */
  gentle: { damping: 22, stiffness: 170, mass: 1 },
  /** ボトムシート */
  sheet: { damping: 28, stiffness: 280, mass: 0.9 },
} satisfies Record<string, WithSpringConfig>;

const MAX_STAGGER = 8;
const STAGGER_MS = 45;

/** リストの項目が下からふわっと出る。index ごとに少しずつ遅らせる */
export const enterUp = (index = 0) =>
  FadeInDown.springify()
    .damping(18)
    .stiffness(170)
    .delay(Math.min(index, MAX_STAGGER) * STAGGER_MS);

/** 上から降りてくる（バナーなど） */
export const enterDown = (delay = 0) => FadeInUp.springify().damping(18).stiffness(200).delay(delay);

export const enterFade = (delay = 0) => FadeIn.duration(280).delay(delay);

/** ポンと弾けて出る（バッジ・リアクションなど） */
export const enterPop = (delay = 0) => ZoomIn.springify().damping(12).stiffness(240).delay(delay);

export const exitFade = FadeOut.duration(160);
export const exitUp = FadeOutUp.duration(180);
export const exitPop = ZoomOut.duration(160);

/** 並びが変わったときになめらかに詰める */
export const layoutSpring = LinearTransition.springify().damping(20).stiffness(210);

const ignore = () => undefined;

/** 触覚フィードバック。非対応端末では何もしない */
export const haptic = {
  tap: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore);
  },
  medium: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore);
  },
  select: () => {
    Haptics.selectionAsync().catch(ignore);
  },
  success: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
  },
  warning: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(ignore);
  },
  error: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(ignore);
  },
} as const;

export type HapticKind = keyof typeof haptic;
