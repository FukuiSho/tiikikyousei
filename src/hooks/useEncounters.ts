import { useEffect, useState } from "react";

import type { Encounter } from "../lib/models";
import { subscribeEncounters } from "../services/encounters";

/** 自分のすれ違い記録（最近の順） */
export const useEncounters = (uid: string) => {
  const [state, setState] = useState<{ encounters: Encounter[]; loading: boolean; error: boolean }>({
    encounters: [],
    loading: true,
    error: false,
  });
  useEffect(
    () =>
      subscribeEncounters(
        uid,
        (encounters) => setState({ encounters, loading: false, error: false }),
        (error) => {
          console.warn("すれ違い記録の読み込みに失敗しました", error);
          setState((s) => ({ ...s, loading: false, error: true }));
        }
      ),
    [uid]
  );
  return state;
};
