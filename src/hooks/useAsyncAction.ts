import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";

/**
 * ボタンから呼ぶ非同期処理。二重実行を防ぎ、失敗したらメッセージを出す。
 * 成功したら true を返す。
 */
export const useAsyncAction = () => {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = useCallback(async (task: () => Promise<unknown>, failureTitle = "うまくいきませんでした") => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    try {
      await task();
      return true;
    } catch (error) {
      console.warn(failureTitle, error);
      const message =
        error instanceof Error && /[ぁ-んァ-ヶ一-龠]/.test(error.message)
          ? error.message
          : "通信状況を確認して、もう一度お試しください。";
      Alert.alert(failureTitle, message);
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, run };
};
