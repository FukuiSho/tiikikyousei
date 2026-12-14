import type { ReactionMap } from "./reactions";

/** 公開プロフィール（users/{uid}） */
export type UserProfile = {
  uid: string;
  /** 友達検索に使う短い ID（uid の先頭 8 文字） */
  myId: string;
  displayName: string;
  iconURL: string | null;
  iconPath: string | null;
  oneMessage: string;
  gender: string | null;
  bloodType: string | null;
  /** "YYYY-MM-DD" */
  birthday: string | null;
  hometown: string | null;
  worries: string;
  selfIntroduction: string;
  tags: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
};

/** プロフィールの編集できる項目 */
export type ProfileInput = Omit<UserProfile, "uid" | "myId" | "createdAt" | "updatedAt">;

/** 本人だけが読み書きする設定（users/{uid}/private/settings） */
export type UserSettings = {
  encounterEnabled: boolean;
  blockedUserIds: string[];
};

/** すれ違い（位置の公開）は本人が明示的にオンにしたときだけ有効にする */
export const DEFAULT_SETTINGS: UserSettings = {
  encounterEnabled: false,
  blockedUserIds: [],
};

/** 投稿（posts/{postId}） */
export type Post = {
  id: string;
  authorId: string;
  authorName: string;
  authorIconURL: string | null;
  text: string;
  imageURL: string | null;
  imagePath: string | null;
  latitude: number;
  longitude: number;
  createdAt: Date | null;
  reactions: ReactionMap;
};

/** 返信（posts/{postId}/replies/{replyId}） */
export type Reply = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorIconURL: string | null;
  text: string;
  createdAt: Date | null;
  reactions: ReactionMap;
};

/** すれ違いの記録（users/{uid}/encounters/{otherUid}） */
export type Encounter = {
  uid: string;
  count: number;
  firstAt: Date | null;
  lastAt: Date | null;
};

export type ReportTarget =
  | { type: "post"; postId: string; targetUserId: string }
  | { type: "reply"; postId: string; replyId: string; targetUserId: string }
  | { type: "user"; targetUserId: string };

/** 友達申請（friendRequests/{from}_{to}） */
export type FriendRequest = {
  id: string;
  from: string;
  to: string;
  fromName: string;
  createdAt: Date | null;
};

/** 友達関係（friendships/{小さい uid}_{大きい uid}） */
export type Friendship = {
  id: string;
  users: [string, string];
  via: "request" | "shake";
  createdAt: Date | null;
};

/** イベント（events/{eventId}） */
export type CommunityEvent = {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  description: string;
  placeName: string;
  latitude: number;
  longitude: number;
  startAt: Date;
  endAt: Date;
  minPeople: number;
  tags: string[];
  aiSuggested: boolean;
  createdAt: Date | null;
  /** デモイベントだけにある。デモ参加者が目的地へ向かう様子を再生する */
  demo: EventDemo | null;
};

/** デモ参加者。path は [lat, lng, lat, lng, …] の平らな配列（Firestore は配列の中に配列を入れられないため） */
export type DemoBot = {
  name: string;
  path: number[];
  /** 歩く速さ（m/秒） */
  speed: number;
};

/** デモイベントの再生情報（events/{eventId} の demo） */
export type EventDemo = {
  /** 再生を始めた時刻。デモ参加者の位置はここからの経過時間だけで決まる */
  startedAt: Date | null;
  bots: DemoBot[];
};

/** 作成・編集の入力（デモの再生情報は別に扱う） */
export type EventInput = Omit<CommunityEvent, "id" | "organizerId" | "organizerName" | "createdAt" | "demo">;

/** イベントの参加者（events/{eventId}/participants/{uid}） */
export type Participant = {
  uid: string;
  name: string;
  joinedAt: Date | null;
};

/** 開催中の参加者の位置（events/{eventId}/liveLocations/{uid}）。主催者と参加者が読める */
export type LiveLocation = {
  uid: string;
  latitude: number;
  longitude: number;
  updatedAt: Date | null;
};

/** ふるふるで撮った思い出（memories/{memoryId}）。写っているメンバーだけが読める */
export type Memory = {
  id: string;
  ownerId: string;
  memberIds: string[];
  memberNames: string[];
  photoURL: string;
  photoPath: string;
  latitude: number;
  longitude: number;
  placeName: string;
  takenAt: Date | null;
  createdAt: Date | null;
};

/** ふるふるした瞬間の合図（shakes/{uid}） */
export type Shake = {
  uid: string;
  name: string;
  latitude: number;
  longitude: number;
  atMs: number;
};

/** 地図に出す「近くの人」。位置はぼかしてある（友達は正確な位置） */
export type NearbyPerson = {
  uid: string;
  latitude: number;
  longitude: number;
  updatedAtMs: number;
  isFriend: boolean;
};
