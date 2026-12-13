import { useCallback, useSyncExternalStore } from "react";

import type { UserProfile } from "../lib/models";
import { subscribeProfile } from "../services/users";

type Entry = {
  profile: UserProfile | null | undefined; // undefined = 読み込み中
  listeners: Set<() => void>;
  unsubscribe: (() => void) | null;
  releaseTimer: ReturnType<typeof setTimeout> | null;
};

/** 同じユーザーのプロフィールを複数の画面で見ても、購読は 1 本にまとめる */
const entries = new Map<string, Entry>();

const getEntry = (uid: string): Entry => {
  let entry = entries.get(uid);
  if (!entry) {
    entry = { profile: undefined, listeners: new Set(), unsubscribe: null, releaseTimer: null };
    entries.set(uid, entry);
  }
  return entry;
};

const subscribe = (uid: string, listener: () => void) => {
  const entry = getEntry(uid);
  entry.listeners.add(listener);
  if (entry.releaseTimer) {
    clearTimeout(entry.releaseTimer);
    entry.releaseTimer = null;
  }
  if (!entry.unsubscribe) {
    entry.unsubscribe = subscribeProfile(
      uid,
      (profile) => {
        entry.profile = profile;
        entry.listeners.forEach((l) => l());
      },
      () => {
        entry.profile = null;
        entry.listeners.forEach((l) => l());
      }
    );
  }
  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size === 0) {
      // 画面を行き来するたびに張り直さないよう、少し待ってから解除する
      entry.releaseTimer = setTimeout(() => {
        entry.unsubscribe?.();
        entries.delete(uid);
      }, 30_000);
    }
  };
};

const noop = () => () => {};

/**
 * 他のユーザーのプロフィール。undefined は読み込み中、null は存在しない（退会済みなど）。
 * uid が空なら undefined のまま。
 */
export const useUserProfile = (uid: string | null | undefined): UserProfile | null | undefined => {
  const subscribeToUid = useCallback(
    (listener: () => void) => (uid ? subscribe(uid, listener) : noop()),
    [uid]
  );
  return useSyncExternalStore(subscribeToUid, () => (uid ? entries.get(uid)?.profile : undefined));
};
