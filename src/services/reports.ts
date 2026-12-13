import { addDoc, collection, serverTimestamp } from "firebase/firestore";

import { db } from "../lib/firebase";
import type { ReportTarget } from "../lib/models";

/** 不適切な投稿・返信・ユーザーを運営に通報する */
export const submitReport = (reporterId: string, target: ReportTarget, reason: string) =>
  addDoc(collection(db, "reports"), {
    reporterId,
    targetType: target.type,
    targetUserId: target.targetUserId,
    postId: target.type === "user" ? null : target.postId,
    replyId: target.type === "reply" ? target.replyId : null,
    reason: reason.trim(),
    createdAt: serverTimestamp(),
  });
