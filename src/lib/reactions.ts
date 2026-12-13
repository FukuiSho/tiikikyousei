/** リアクションの種類。値は Firestore に保存する文字列（旧データの "1"〜"6" と互換） */
export const REACTION_TYPES = ["1", "2", "3", "4", "5", "6"] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];

export const REACTION_LABELS: Record<ReactionType, string> = {
  "1": "大好き",
  "2": "にっこり",
  "3": "おもしろい",
  "4": "うーん",
  "5": "びっくり",
  "6": "まいった",
};

/** userId → リアクション種別 */
export type ReactionMap = Record<string, string>;

export type ReactionSummary = { type: ReactionType; count: number };

export const isReactionType = (value: unknown): value is ReactionType =>
  typeof value === "string" && (REACTION_TYPES as readonly string[]).includes(value);

/**
 * リアクションを種類ごとに数える。不正な種類とブロック中のユーザーの分は除く。
 * 戻り値は REACTION_TYPES の順で、0 件の種類は含まない。
 */
export const summarizeReactions = (
  reactions: ReactionMap | undefined | null,
  excludeUserIds: ReadonlySet<string> = new Set()
): ReactionSummary[] => {
  const counts = new Map<ReactionType, number>();
  for (const [userId, type] of Object.entries(reactions ?? {})) {
    if (excludeUserIds.has(userId) || !isReactionType(type)) continue;
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return REACTION_TYPES.filter((t) => counts.has(t)).map((type) => ({
    type,
    count: counts.get(type) ?? 0,
  }));
};

export const totalReactions = (
  reactions: ReactionMap | undefined | null,
  excludeUserIds?: ReadonlySet<string>
): number =>
  summarizeReactions(reactions, excludeUserIds).reduce((sum, r) => sum + r.count, 0);

/** 自分のリアクション（なければ null） */
export const myReaction = (
  reactions: ReactionMap | undefined | null,
  userId: string
): ReactionType | null => {
  const value = reactions?.[userId];
  return isReactionType(value) ? value : null;
};

/** 同じものを押したら取り消し（null）、違うものなら付け替え */
export const toggleReaction = (
  current: ReactionType | null,
  chosen: ReactionType
): ReactionType | null => (current === chosen ? null : chosen);
