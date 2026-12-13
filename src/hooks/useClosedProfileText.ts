import { useEffect, useState } from "react";

import { subscribeClosedProfile } from "../services/closedProfile";

type Loaded = { uid: string; text: string | null; denied: boolean };

/**
 * 限定プロフィールの本文。uid が null なら読まない（見られない人の分は問い合わせない）。
 * denied は読む権限がなかったとき（すれ違い回数が足りない・友達でない）。
 */
export const useClosedProfileText = (uid: string | null) => {
  const [state, setState] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!uid) return;
    return subscribeClosedProfile(uid, (text, denied) => setState({ uid, text, denied }));
  }, [uid]);

  const current = uid && state?.uid === uid ? state : null;
  return { text: current?.text ?? null, denied: current?.denied ?? false, loading: !!uid && !current };
};
