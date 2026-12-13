import * as Haptics from "expo-haptics";
import {
  Easing,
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
 * 方針は「軽いインタラクティブ」: 弾ませず、短いフェードと控えめな動きだけにする。
 * 出入りのアニメーションは端末の「視差効果を減らす」設定に従う（Reanimated の既定）。
 */
export const springs = {
  /** 押したときの縮み・タブの移動など、すぐ反応してほしい動き（行き過ぎない） */
  snappy: { damping: 26, stiffness: 340, mass: 0.7 },
  /** 離したときの戻り。互換のため名前は残すが、弾まない設定にしている */
  bouncy: { damping: 24, stiffness: 300, mass: 0.8 },
  /** 大きな要素の移動 */
  gentle: { damping: 26, stiffness: 180, mass: 1 },
  /** ボトムシート */
  sheet: { damping: 32, stiffness: 300, mass: 0.9 },
} satisfies Record<string, WithSpringConfig>;

const MAX_STAGGER = 6;
const STAGGER_MS = 30;
const EASE_OUT = Easing.out(Easing.cubic);

/** リストの項目が少し下からフェードで出る。index ごとにわずかに遅らせる */
export const enterUp = (index = 0) =>
  FadeInDown.duration(240)
    .easing(EASE_OUT)
    .withInitialValues({ transform: [{ translateY: 8 }] })
    .delay(Math.min(index, MAX_STAGGER) * STAGGER_MS);

/** 少し上からフェードで出る（バナーなど） */
export const enterDown = (delay = 0) =>
  FadeInUp.duration(220).easing(EASE_OUT).withInitialValues({ transform: [{ translateY: -6 }] }).delay(delay);

export const enterFade = (delay = 0) => FadeIn.duration(220).delay(delay);

/** 小さな要素の出現（バッジ・チェックなど）。拡大はわずかにとどめる */
export const enterPop = (delay = 0) =>
  ZoomIn.duration(180).easing(EASE_OUT).withInitialValues({ transform: [{ scale: 0.92 }] }).delay(delay);

export const exitFade = FadeOut.duration(140);
export const exitUp = FadeOutUp.duration(160);
export const exitPop = ZoomOut.duration(140);

/** 並びが変わったときに詰める */
export const layoutSpring = LinearTransition.duration(220).easing(EASE_OUT);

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
