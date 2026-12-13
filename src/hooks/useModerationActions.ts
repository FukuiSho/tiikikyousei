import { useCallback } from "react";
import { Alert } from "react-native";

import { chooseReportReason, confirm } from "../components/actionSheet";
import { useReadySession } from "../contexts/SessionContext";
import type { ReportTarget } from "../lib/models";
import { submitReport } from "../services/reports";
import { blockUser, unblockUser } from "../services/users";

/** 通報・ブロックの操作（確認ダイアログと結果の通知まで含む） */
export const useModerationActions = () => {
  const { uid, settings } = useReadySession();

  const report = useCallback(
    async (target: ReportTarget) => {
      const reason = await chooseReportReason();
      if (!reason) return;
      try {
        await submitReport(uid, target, reason);
        Alert.alert("通報しました", "ご協力ありがとうございます。運営が内容を確認します。");
      } catch (error) {
        console.warn("通報に失敗しました", error);
        Alert.alert("通報できませんでした", "通信状況を確認して、もう一度お試しください。");
      }
    },
    [uid]
  );

  /** ブロックしたら true */
  const block = useCallback(
    async (targetUid: string, name: string) => {
      const ok = await confirm(
        `${name}さんをブロックしますか？`,
        "この人の投稿・返信・リアクションが表示されなくなり、すれ違いも記録されなくなります。設定からいつでも解除できます。",
        "ブロック"
      );
      if (!ok) return false;
      try {
        await blockUser(uid, settings, targetUid);
        return true;
      } catch (error) {
        console.warn("ブロックに失敗しました", error);
        Alert.alert("ブロックできませんでした", "通信状況を確認して、もう一度お試しください。");
        return false;
      }
    },
    [uid, settings]
  );

  const unblock = useCallback(
    async (targetUid: string) => {
      try {
        await unblockUser(uid, settings, targetUid);
      } catch (error) {
        console.warn("ブロック解除に失敗しました", error);
        Alert.alert("解除できませんでした", "通信状況を確認して、もう一度お試しください。");
      }
    },
    [uid, settings]
  );

  return { report, block, unblock };
};
