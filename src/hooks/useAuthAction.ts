import { useCallback, useRef, useState } from "react";

import { haptic } from "../motion";
import { describeAuthError } from "../services/auth";

/**
 * ログイン・新規登録などの認証の操作。二重実行を防ぎ、失敗したら画面に出す文を error に入れる。
 * ダイアログではなく画面内に理由を出したいので useAsyncAction とは分けている。成功したら true を返す。
 */
export const useAuthAction = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = useCallback(async (task: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
      return true;
    } catch (e) {
      console.warn("認証の操作に失敗しました", e);
      haptic.error();
      setError(describeAuthError(e));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, error, run };
};
