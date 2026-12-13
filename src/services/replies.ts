import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "../lib/firebase";
import { byOldest, toReply } from "../lib/mappers";
import type { Reply, UserProfile } from "../lib/models";
import type { ReactionType } from "../lib/reactions";

const repliesCol = (postId: string) => collection(db, "posts", postId, "replies");
const replyRef = (postId: string, replyId: string) => doc(db, "posts", postId, "replies", replyId);

/** 投稿への返信（古い順）をリアルタイムで購読する */
export const subscribeReplies = (
  postId: string,
  onChange: (replies: Reply[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(repliesCol(postId), orderBy("createdAt", "asc")),
    { includeMetadataChanges: false },
    (snap) => onChange(snap.docs.map((d) => toReply(postId, d.id, d.data({ serverTimestamps: "estimate" }))).sort(byOldest)),
    onError
  );

export const createReply = async (postId: string, text: string, author: UserProfile) => {
  const ref = doc(repliesCol(postId));
  await setDoc(ref, {
    authorId: author.uid,
    authorName: author.displayName,
    authorIconURL: author.iconURL,
    text: text.trim(),
    createdAt: serverTimestamp(),
    reactions: {},
  });
  return ref.id;
};

export const deleteReply = (postId: string, replyId: string) => deleteDoc(replyRef(postId, replyId));

export const setReplyReaction = (postId: string, replyId: string, uid: string, type: ReactionType | null) =>
  updateDoc(replyRef(postId, replyId), { [`reactions.${uid}`]: type ?? deleteField() });
