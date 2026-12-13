import { deleteUser, signOut } from "firebase/auth";
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";

import { auth, db } from "../lib/firebase";
import { deleteEvent } from "./events";
import { clearShake, deleteMemory } from "./furufuru";
import { REACTION_TYPES } from "../lib/reactions";
import { clearPresence } from "./encounters";
import { deleteImage } from "./images";
import { deletePost } from "./posts";
import { profileRef, settingsRef } from "./users";

/** 認証アカウントの削除に必要な「最近のログイン」の目安（Firebase の制限は約 5 分） */
const RECENT_LOGIN_MS = 4 * 60 * 1000;

/** 削除の前にログインし直してもらう必要があるとき */
export class RecentLoginRequiredError extends Error {
  constructor() {
    super("安全のため、いったんログアウトしてもう一度ログインしてから削除してください。");
    this.name = "RecentLoginRequiredError";
  }
}

/** 一部の削除に失敗しても残りは続ける */
const attempt = async (label: string, task: () => Promise<unknown>) => {
  try {
    await task();
  } catch (error) {
    console.warn(`アカウント削除: ${label}に失敗しました`, error);
  }
};

/**
 * アカウントと、そのユーザーが作ったデータをすべて削除する。
 * 投稿（返信・画像を含む）、他の投稿への返信、付けたリアクション、すれ違い記録、設定、プロフィール、アイコン、位置。
 * 最後に匿名アカウント自体を削除する（失敗した場合はログアウトする）。
 */
export const deleteAccount = async (uid: string, iconPath: string | null): Promise<void> => {
  // メールで登録した人は、最近ログインしていないと認証アカウントを消せない。データだけ消えて
  // アカウントが残るのを防ぐため、先に確かめて止める
  const current = auth.currentUser;
  if (current && !current.isAnonymous) {
    const { authTime } = await current.getIdTokenResult();
    if (Date.now() - Date.parse(authTime) > RECENT_LOGIN_MS) throw new RecentLoginRequiredError();
  }

  await attempt("位置情報の削除", () => clearPresence(uid));

  const myPosts = await getDocs(query(collection(db, "posts"), where("authorId", "==", uid)));
  for (const d of myPosts.docs) {
    const imagePath = typeof d.data().imagePath === "string" ? d.data().imagePath : null;
    await attempt("投稿の削除", () => deletePost({ id: d.id, imagePath }));
  }

  await attempt("返信の削除", async () => {
    const myReplies = await getDocs(query(collectionGroup(db, "replies"), where("authorId", "==", uid)));
    await Promise.all(myReplies.docs.map((d) => deleteDoc(d.ref)));
  });

  await attempt("リアクションの削除", async () => {
    const reacted = await getDocs(
      query(collection(db, "posts"), where(`reactions.${uid}`, "in", [...REACTION_TYPES]))
    );
    await Promise.all(reacted.docs.map((d) => updateDoc(d.ref, { [`reactions.${uid}`]: deleteField() })));
  });

  await attempt("すれ違い記録の削除", async () => {
    const encounters = await getDocs(collection(db, "users", uid, "encounters"));
    await Promise.all(encounters.docs.map((d) => deleteDoc(d.ref)));
  });

  await attempt("友達の削除", async () => {
    const friendships = await getDocs(query(collection(db, "friendships"), where("users", "array-contains", uid)));
    await Promise.all(friendships.docs.map((d) => deleteDoc(d.ref)));
  });

  await attempt("友達申請の削除", async () => {
    const [sent, received] = await Promise.all([
      getDocs(query(collection(db, "friendRequests"), where("from", "==", uid))),
      getDocs(query(collection(db, "friendRequests"), where("to", "==", uid))),
    ]);
    await Promise.all([...sent.docs, ...received.docs].map((d) => deleteDoc(d.ref)));
  });

  await attempt("思い出の削除", async () => {
    const memories = await getDocs(query(collection(db, "memories"), where("memberIds", "array-contains", uid)));
    const own = memories.docs.filter((d) => d.data().ownerId === uid);
    await Promise.all(own.map((d) => deleteMemory({ id: d.id, photoPath: String(d.data().photoPath ?? "") })));
  });

  await attempt("主催イベントの削除", async () => {
    const events = await getDocs(query(collection(db, "events"), where("organizerId", "==", uid)));
    for (const d of events.docs) await deleteEvent(d.id);
  });

  await attempt("ふるふるの合図の削除", () => clearShake(uid));
  await attempt("限定プロフィールの削除", () => deleteDoc(doc(db, "users", uid, "closed", "profile")));
  await attempt("設定の削除", () => deleteDoc(settingsRef(uid)));
  await deleteImage(iconPath);
  await deleteDoc(profileRef(uid));
  // 削除中にすれ違い検出が位置を書き戻していても、ここで確実に消す（プロフィール削除後は検出が止まる）
  await attempt("位置情報の削除", () => clearPresence(uid));

  const user = auth.currentUser;
  if (user) {
    try {
      await deleteUser(user);
    } catch (error) {
      console.warn("認証アカウントの削除に失敗したためログアウトします", error);
      await signOut(auth);
    }
  }
};
