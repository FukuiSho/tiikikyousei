import { FirebaseError } from "firebase/app";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";

import { db } from "../lib/firebase";
import { pairId } from "../lib/ids";
import { toFriendRequest, toFriendship } from "../lib/mappers";
import type { FriendRequest, Friendship } from "../lib/models";

const requestRef = (from: string, to: string) => doc(db, "friendRequests", `${from}_${to}`);
const friendshipRef = (a: string, b: string) => doc(db, "friendships", pairId(a, b));

/** 友達かどうか */
export const isFriendWith = async (me: string, other: string): Promise<boolean> =>
  (await getDoc(friendshipRef(me, other))).exists();

/**
 * 友達申請を送る。相手からすでに申請が来ていれば、そのまま承認して友達になる。
 * 戻り値: "sent"（申請した）/ "accepted"（友達になった）/ "already"（すでに友達）
 */
export const sendFriendRequest = async (
  me: string,
  /** ルールでプロフィールの名前と一致することを確かめる */
  myName: string,
  to: string
): Promise<"sent" | "accepted" | "already"> => {
  if (me === to) throw new Error("自分自身には申請できません");
  if (await isFriendWith(me, to)) return "already";
  const reverse = await getDoc(requestRef(to, me));
  if (reverse.exists()) {
    await acceptFriendRequest(me, to);
    return "accepted";
  }
  await setDoc(requestRef(me, to), { from: me, to, fromName: myName, createdAt: serverTimestamp() });
  return "sent";
};

/** 届いた申請を承認する（from → me の申請があることをルールで確かめる） */
export const acceptFriendRequest = async (me: string, from: string) => {
  const [a, b] = [me, from].sort();
  await setDoc(friendshipRef(me, from), { users: [a, b], via: "request", createdAt: serverTimestamp() });
  await deleteDoc(requestRef(from, me)).catch(() => undefined);
  // 自分からも申請していた場合はそれも片付ける
  await deleteDoc(requestRef(me, from)).catch(() => undefined);
};

/** 届いた申請を断る／送った申請を取り消す */
export const deleteFriendRequest = (from: string, to: string) => deleteDoc(requestRef(from, to));

/** 友達をやめる */
export const removeFriend = (me: string, other: string) => deleteDoc(friendshipRef(me, other));

/**
 * ふるふるで友達になる。お互いが直前に近くで振ったことをルールで確かめる。
 * すでに友達なら何もしない。
 */
export const befriendByShake = async (me: string, other: string) => {
  if (await isFriendWith(me, other)) return;
  const [a, b] = [me, other].sort();
  await setDoc(friendshipRef(me, other), { users: [a, b], via: "shake", createdAt: serverTimestamp() });
};

/**
 * ふるふるでつながる。お互いが「つながる」を押していれば友達になる（すでに友達なら何もしない）。
 * 相手がまだ押していなければ "waiting"（ルールで拒否される）。
 */
export const connectByShake = async (me: string, other: string): Promise<"connected" | "waiting"> => {
  if (await isFriendWith(me, other)) return "connected";
  try {
    await befriendByShake(me, other);
    return "connected";
  } catch (error) {
    if (error instanceof FirebaseError && error.code === "permission-denied") return "waiting";
    throw error;
  }
};

/** 自分宛ての友達申請 */
export const subscribeIncomingRequests = (
  me: string,
  onChange: (requests: FriendRequest[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(collection(db, "friendRequests"), where("to", "==", me)),
    (snap) => onChange(snap.docs.map((d) => toFriendRequest(d.id, d.data({ serverTimestamps: "estimate" })))),
    onError
  );

/** 自分が送った友達申請 */
export const subscribeOutgoingRequests = (
  me: string,
  onChange: (requests: FriendRequest[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(collection(db, "friendRequests"), where("from", "==", me)),
    (snap) => onChange(snap.docs.map((d) => toFriendRequest(d.id, d.data({ serverTimestamps: "estimate" })))),
    onError
  );

/** 自分の友達関係 */
export const subscribeFriendships = (
  me: string,
  onChange: (friendships: Friendship[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(collection(db, "friendships"), where("users", "array-contains", me)),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => toFriendship(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter((f): f is Friendship => f !== null)
      ),
    onError
  );
