/**
 * Firestore のドキュメント → アプリ内のモデル への変換。
 * 旧バージョン（プロトタイプ）の投稿形式（coordinates / userID / timestamp / reactions{絵文字: {userIds}}）も読めるようにしている。
 */
import { myIdFromUid } from "./ids";
import type {
  CommunityEvent,
  DemoBot,
  Encounter,
  EventDemo,
  FriendRequest,
  Friendship,
  LiveLocation,
  Memory,
  Participant,
  Post,
  Reply,
  UserProfile,
  UserSettings,
} from "./models";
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
  myId: str(data.myId) || myIdFromUid(uid),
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

const strList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

export const toFriendRequest = (id: string, data: Data): FriendRequest => ({
  id,
  from: str(data.from),
  to: str(data.to),
  fromName: str(data.fromName, "名無し"),
  createdAt: toDate(data.createdAt),
});

export const toFriendship = (id: string, data: Data): Friendship | null => {
  const users = strList(data.users);
  if (users.length !== 2) return null;
  return {
    id,
    users: [users[0], users[1]],
    via: data.via === "shake" ? "shake" : "request",
    createdAt: toDate(data.createdAt),
  };
};

/** 日時や位置が欠けたイベントは表示できないので null */
export const toEvent = (id: string, data: Data): CommunityEvent | null => {
  const latitude = num(data.lat);
  const longitude = num(data.lng);
  const startAt = toDate(data.startAt);
  const endAt = toDate(data.endAt);
  if (latitude === null || longitude === null || !startAt || !endAt) return null;
  return {
    id,
    organizerId: str(data.organizerId),
    organizerName: str(data.organizerName, "名無し"),
    title: str(data.title, "イベント"),
    description: str(data.description),
    placeName: str(data.placeName),
    latitude,
    longitude,
    startAt,
    endAt,
    minPeople: num(data.minPeople) ?? 2,
    tags: strList(data.tags),
    aiSuggested: data.aiSuggested === true,
    createdAt: toDate(data.createdAt),
    demo: toEventDemo(data.demo),
  };
};

/** デモ参加者の形が崩れていたら、その人だけ除く（経路は 2 点以上・速さは正の数） */
const toDemoBot = (value: unknown): DemoBot | null => {
  if (typeof value !== "object" || value === null) return null;
  const bot = value as Data;
  const name = str(bot.name);
  const speed = num(bot.speed);
  const path = Array.isArray(bot.path) ? bot.path.filter((v): v is number => typeof v === "number" && Number.isFinite(v)) : [];
  if (!name || speed === null || speed <= 0 || path.length < 4 || path.length % 2 !== 0) return null;
  return { name, path, speed };
};

/** デモの再生情報。なければ（ふつうのイベントなら）null */
export const toEventDemo = (value: unknown): EventDemo | null => {
  if (typeof value !== "object" || value === null) return null;
  const demo = value as Data;
  const bots = Array.isArray(demo.bots) ? demo.bots.map(toDemoBot).filter((b): b is DemoBot => b !== null) : [];
  return { startedAt: toDate(demo.startedAt), bots };
};

export const toParticipant = (uid: string, data: Data): Participant => ({
  uid,
  name: str(data.name, "名無し"),
  joinedAt: toDate(data.joinedAt),
});

export const toLiveLocation = (uid: string, data: Data): LiveLocation | null => {
  const latitude = num(data.lat);
  const longitude = num(data.lng);
  if (latitude === null || longitude === null) return null;
  return { uid, latitude, longitude, updatedAt: toDate(data.updatedAt) };
};

export const toMemory = (id: string, data: Data): Memory | null => {
  const latitude = num(data.lat);
  const longitude = num(data.lng);
  const photoURL = strOrNull(data.photoURL);
  if (latitude === null || longitude === null || !photoURL) return null;
  return {
    id,
    ownerId: str(data.ownerId),
    memberIds: strList(data.memberIds),
    memberNames: strList(data.memberNames),
    photoURL,
    photoPath: str(data.photoPath),
    latitude,
    longitude,
    placeName: str(data.placeName),
    takenAt: toDate(data.takenAt) ?? toDate(data.createdAt),
    createdAt: toDate(data.createdAt),
  };
};
