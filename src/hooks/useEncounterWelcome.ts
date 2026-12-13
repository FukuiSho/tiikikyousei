import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import type { Encounter } from "../lib/models";
import { markEncountersSeen, useEncountersLastSeen } from "./useEncounterBadge";

export type EncounterWelcome = { count: number; uids: string[] };

type State = {
  /** 開いた瞬間の新着（なければ null） */
  welcome: EncounterWelcome | null;
  /** 歓迎を閉じて部屋に入ったか（新着がなければ最初から部屋） */
  entered: boolean;
  /** 一度でも数え終えたか */
  ready: boolean;
};

/**
 * ホームを開いた瞬間の「新着のすれ違い」を覚えてから既読にする（タブのバッジが消える）。
 * 開いている間に増えた分は既読にするだけで、歓迎の表示には足さない。
 */
export const useEncounterWelcome = (uid: string, encounters: readonly Encounter[], loading: boolean) => {
  const lastSeen = useEncountersLastSeen(uid);
  const [state, setState] = useState<State>({ welcome: null, entered: false, ready: false });
  const countedRef = useRef(false);

  // 画面から離れたら、次に開いたときにまた数え直す
  useFocusEffect(
    useCallback(
      () => () => {
        countedRef.current = false;
      },
      []
    )
  );

  useFocusEffect(
    useCallback(() => {
      // 記録と「最後に見た時刻」の両方がそろうまで待つ（先に既読にすると新着を数え損ねる）
      if (loading || lastSeen === null) return;
      const fresh = encounters.filter((e) => (e.lastAt?.getTime() ?? 0) > lastSeen);
      if (!countedRef.current) {
        countedRef.current = true;
        setState({
          welcome: fresh.length > 0 ? { count: fresh.length, uids: fresh.map((e) => e.uid) } : null,
          entered: fresh.length === 0,
          ready: true,
        });
      }
      if (fresh.length > 0) {
        // 端末の時計がずれていても同じ記録を新着と数え直さないよう、記録の時刻より後を既読にする
        const newest = Math.max(Date.now(), ...fresh.map((e) => e.lastAt?.getTime() ?? 0));
        markEncountersSeen(uid, newest);
      }
    }, [uid, encounters, loading, lastSeen])
  );

  const enter = useCallback(() => setState((s) => ({ ...s, entered: true })), []);
  return { ...state, enter };
};
