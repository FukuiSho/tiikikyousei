import { useEffect, useState } from "react";

import type { Memory } from "../lib/models";
import { subscribeMemories } from "../services/furufuru";

type Loaded = { uid: string; memories: Memory[]; error: boolean };

/** 自分が写っている思い出（ふるふる記録のカレンダー用。撮った日時の新しい順） */
export const useMemoryAlbum = (uid: string) => {
  const [state, setState] = useState<Loaded | null>(null);

  useEffect(
    () =>
      subscribeMemories(
        uid,
        (memories) => setState({ uid, memories, error: false }),
        (error) => {
          console.warn("思い出の読み込みに失敗しました", error);
          setState((s) => ({ uid, memories: s?.uid === uid ? s.memories : [], error: true }));
        }
      ),
    [uid]
  );

  const current = state?.uid === uid ? state : null;
  return { memories: current?.memories ?? [], loading: !current, error: current?.error ?? false };
};
