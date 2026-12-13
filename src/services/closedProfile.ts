import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "../lib/firebase";

const closedRef = (uid: string) => doc(db, "users", uid, "closed", "profile");

/**
 * 限定プロフィール（5 回以上すれ違った人と友達だけが読める）を購読する。
 * 読む権限がないときは onChange(null, true)。
 */
export const subscribeClosedProfile = (
  uid: string,
  onChange: (text: string | null, denied: boolean) => void
) =>
  onSnapshot(
    closedRef(uid),
    (snap) => {
      const text = snap.data()?.text;
      onChange(typeof text === "string" && text.trim() ? text : null, false);
    },
    () => onChange(null, true)
  );

/** 自分の限定プロフィールを保存する。空なら削除する */
export const saveClosedProfile = async (uid: string, text: string) => {
  const trimmed = text.trim();
  if (!trimmed) {
    await deleteDoc(closedRef(uid));
    return;
  }
  await setDoc(closedRef(uid), { text: trimmed, updatedAt: serverTimestamp() });
};
