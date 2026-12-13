/**
 * Firestore のドキュメント → アプリ内のモデル への変換。
 * 旧バージョン（プロトタイプ）の投稿形式（coordinates / userID / timestamp / reactions{絵文字: {userIds}}）も読めるようにしている。
 */
import type { Encounter, Post, Reply, UserProfile, UserSettings } from "./models";
import { DEFAULT_SETTINGS } from "./models";
import { isReactionType, ReactionMap } from "./reactions";
import { toDate } from "./time";

type Data = Record<string, unknown>;

const str = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback);
const strOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** 新形式 {uid: 種類} と旧形式 {種類: {userIds: [...]}} の両方を {uid: 種類} にそろえる */
export const normalizeReactions = (value: unknown): ReactionMap => {
  const result: ReactionMap = {};
  if (!value || typeof value !== "object") return result;
  for (const [key, entry] of Object.entries(value as Data)) {
    if (typeof entry === "string") {
      if (isReactionType(entry)) result[key] = entry;
    } else if (entry && typeof entry === "object" && isReactionType(key)) {
      const userIds = (entry as { userIds?: unknown }).userIds;
      if (Array.isArray(userIds)) {
        for (const uid of userIds) if (typeof uid === "string" && !(uid in result)) result[uid] = key;
      }
    }
  }
  return result;
};

/** 投稿として表示できないもの（座標がない・旧形式の返信）は null */
export const toPost = (id: string, data: Data): Post | null => {
  const coordinates = (data.coordinates ?? null) as { latitude?: unknown; longitude?: unknown } | null;
  const latitude = num(data.lat) ?? num(coordinates?.latitude);
  const longitude = num(data.lng) ?? num(coordinates?.longitude);
  if (latitude === null || longitude === null) return null;
  if (strOrNull(data.parentPostID)) return null;
  const authorId = str(data.authorId) || str(data.userID);
  return {
    id,
    authorId,
    authorName: str(data.authorName) || (authorId ? `User-${authorId.slice(-6)}` : "ゲスト"),
    authorIconURL: strOrNull(data.authorIconURL),
    text: str(data.text),
    imageURL: strOrNull(data.imageURL) ?? strOrNull(data.photoURL),
    imagePath: strOrNull(data.imagePath),
    latitude,
    longitude,
    createdAt: toDate(data.createdAt) ?? toDate(data.timestamp),
    reactions: normalizeReactions(data.reactions),
  };
};

export const toReply = (postId: string, id: string, data: Data): Reply => ({
  id,
  postId,
  authorId: str(data.authorId),
  authorName: str(data.authorName, "ゲスト"),
  authorIconURL: strOrNull(data.authorIconURL),
  text: str(data.text),
  createdAt: toDate(data.createdAt),
  reactions: normalizeReactions(data.reactions),
});

export const toProfile = (uid: string, data: Data): UserProfile => ({
  uid,
  displayName: str(data.displayName, "名無し"),
  iconURL: strOrNull(data.iconURL),
  iconPath: strOrNull(data.iconPath),
  oneMessage: str(data.oneMessage),
  gender: strOrNull(data.gender),
  bloodType: strOrNull(data.bloodType),
  birthday: strOrNull(data.birthday),
  hometown: strOrNull(data.hometown),
  worries: str(data.worries),
  selfIntroduction: str(data.selfIntroduction),
  tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === "string") : [],
  createdAt: toDate(data.createdAt),
  updatedAt: toDate(data.updatedAt),
});

export const toSettings = (data: Data | undefined): UserSettings => ({
  encounterEnabled:
    typeof data?.encounterEnabled === "boolean" ? data.encounterEnabled : DEFAULT_SETTINGS.encounterEnabled,
  blockedUserIds: Array.isArray(data?.blockedUserIds)
    ? data.blockedUserIds.filter((v): v is string => typeof v === "string")
    : [],
});

export const toEncounter = (uid: string, data: Data): Encounter => ({
  uid,
  count: num(data.count) ?? 0,
  firstAt: toDate(data.firstAt),
  lastAt: toDate(data.lastAt),
});

/** 新しい順（日時がないものは最後） */
export const byNewest = <T extends { createdAt: Date | null }>(a: T, b: T): number =>
  (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);

/** 古い順（返信の並び） */
export const byOldest = <T extends { createdAt: Date | null }>(a: T, b: T): number =>
  (a.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER);
