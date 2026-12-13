import type { ReactionMap } from "./reactions";

/** 公開プロフィール（users/{uid}） */
export type UserProfile = {
  uid: string;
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
export type ProfileInput = Omit<UserProfile, "uid" | "createdAt" | "updatedAt">;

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
