import { Easing, FadeIn, FadeInDown, ReduceMotion } from "react-native-reanimated";

/**
 * ふるふる成立の演出の時間割（ms、成立画面が出た瞬間を 0 とする）。
 * 弾ませず、ゆっくりしたフェードと寄り添う動きだけで「出会えた」ことを味わってもらう。
 */
export const TIMELINE = {
  /** 背景が柔らかいグラデーションに変わる */
  backdropFade: 1_200,
  /** 左右からアバターが寄ってくる時間。寄りきった瞬間が「出会い」 */
  meet: 1_500,
  /** 出会いのあとの軽い振動 2 回 */
  afterTaps: [380, 760],
  /** 光の輪（出会いからの遅れ） */
  rings: [0, 420, 840],
  ringDuration: 2_400,
  heading: 1_800,
  metLine: 2_400,
  note: 2_800,
  /** ここから下は導入（約 3 秒）のあとに順に出る */
  preview: 3_300,
  perksTitle: 3_900,
  perkStep: 260,
  primaryButton: 5_000,
  secondaryButtons: 5_300,
} as const;

const EASE_OUT = Easing.out(Easing.cubic);

/**
 * 演出用のゆっくりした登場。視差効果を減らす設定ではフェードだけにする
 * （Reanimated の既定では設定時にフェードも省かれるので、フェードは常に動かす）。
 */
export const gentleIn = (delay: number, reduceMotion: boolean, duration = 800) =>
  reduceMotion
    ? FadeIn.duration(duration).delay(delay).reduceMotion(ReduceMotion.Never)
    : FadeInDown.duration(duration).easing(EASE_OUT).withInitialValues({ transform: [{ translateY: 12 }] }).delay(delay);

/** 見出しなど、動かさずにフェードだけで出すもの */
export const slowFade = (delay: number, duration = 900) =>
  FadeIn.duration(duration).delay(delay).reduceMotion(ReduceMotion.Never);
