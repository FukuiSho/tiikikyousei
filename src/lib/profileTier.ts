import { PROFILE_TIER_CLOSED, PROFILE_TIER_ONE_MESSAGE, PROFILE_TIER_TAGS } from "./constants";

export type ProfileTier = {
  /** ひとこと */
  oneMessage: boolean;
  /** 興味・趣味タグ */
  tags: boolean;
  /** 限定プロフィール（5 回以上すれ違った人と友達だけ） */
  closed: boolean;
  /** 次に見られる項目が増えるまでのすれ違い回数（すべて見られるなら null） */
  remainingToNext: number | null;
  /** 次に増える項目の名前 */
  nextLabel: string | null;
};

/** すれ違った回数（と友達かどうか）から、相手のプロフィールのどこまで見られるかを決める */
export const profileTier = (count: number, isFriend = false): ProfileTier => {
  if (isFriend) return { oneMessage: true, tags: true, closed: true, remainingToNext: null, nextLabel: null };
  const n = Math.max(0, Math.floor(count));
  const tier: ProfileTier = {
    oneMessage: n >= PROFILE_TIER_ONE_MESSAGE,
    tags: n >= PROFILE_TIER_TAGS,
    closed: n >= PROFILE_TIER_CLOSED,
    remainingToNext: null,
    nextLabel: null,
  };
  if (!tier.oneMessage) {
    tier.remainingToNext = PROFILE_TIER_ONE_MESSAGE - n;
    tier.nextLabel = "ひとこと";
  } else if (!tier.tags) {
    tier.remainingToNext = PROFILE_TIER_TAGS - n;
    tier.nextLabel = "趣味・興味";
  } else if (!tier.closed) {
    tier.remainingToNext = PROFILE_TIER_CLOSED - n;
    tier.nextLabel = "限定プロフィール";
  }
  return tier;
};
