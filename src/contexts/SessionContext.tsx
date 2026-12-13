import { FirebaseError } from "firebase/app";
import { onAuthStateChanged, signInAnonymously, User } from "firebase/auth";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { auth } from "../lib/firebase";
import { DEFAULT_SETTINGS, UserProfile, UserSettings } from "../lib/models";
import { subscribeProfile, subscribeSettings } from "../services/users";

export type SessionStatus = "loading" | "error" | "needsOnboarding" | "ready";

type SessionValue = {
  status: SessionStatus;
  user: User | null;
  profile: UserProfile | null;
  settings: UserSettings;
  blockedUserIds: ReadonlySet<string>;
  errorMessage: string | null;
  retry: () => void;
};

const SessionContext = createContext<SessionValue | null>(null);

const describeError = (error: unknown): string => {
  if (error instanceof FirebaseError) {
    if (error.code === "auth/operation-not-allowed" || error.code === "auth/admin-restricted-operation") {
      return "ログインの準備ができていません。運営にお問い合わせください（匿名ログインが無効になっています）。";
    }
    if (error.code === "auth/network-request-failed" || error.code === "unavailable") {
      return "通信できませんでした。電波の良いところで再度お試しください。";
    }
    if (error.code === "permission-denied") {
      return "データを読み込む権限がありません。アプリを最新版に更新してください。";
    }
  }
  return "読み込みに失敗しました。時間をおいて再度お試しください。";
};

/**
 * ログイン状態・自分のプロフィール・設定をアプリ全体に配る。
 * 未ログインなら匿名ログインし、プロフィールがなければオンボーディングへ進める。
 */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setProfile(null);
      setProfileLoaded(false);
      setSettings(DEFAULT_SETTINGS);
      setSettingsLoaded(false);
      setUser(nextUser);
      if (!nextUser) {
        signInAnonymously(auth).catch(setError);
      }
    });
  }, [attempt]);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    const unsubscribeProfile = subscribeProfile(
      uid,
      (next) => {
        setProfile(next);
        setProfileLoaded(true);
      },
      setError
    );
    const unsubscribeSettings = subscribeSettings(
      uid,
      (next) => {
        setSettings(next);
        setSettingsLoaded(true);
      },
      setError
    );
    return () => {
      unsubscribeProfile();
      unsubscribeSettings();
    };
  }, [uid, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo<SessionValue>(() => {
    let status: SessionStatus;
    if (error) status = "error";
    else if (!user || !profileLoaded || !settingsLoaded) status = "loading";
    else status = profile ? "ready" : "needsOnboarding";
    return {
      status,
      user,
      profile,
      settings,
      blockedUserIds: new Set(settings.blockedUserIds),
      errorMessage: error ? describeError(error) : null,
      retry,
    };
  }, [error, user, profile, profileLoaded, settings, settingsLoaded, retry]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = (): SessionValue => {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession は SessionProvider の内側で使ってください");
  return value;
};

/**
 * ログイン済み・プロフィール登録済みの画面で使う。uid とプロフィールが必ずある。
 * アカウント削除の直後など、画面が閉じられる途中でプロフィールが消えた場合は直前の値を返す
 * （その間に例外で落ちないようにするため）。
 */
export const useReadySession = () => {
  const session = useSession();
  const last = useRef<{ uid: string; profile: UserProfile } | null>(null);
  if (session.user && session.profile) {
    last.current = { uid: session.user.uid, profile: session.profile };
  }
  if (!last.current) {
    throw new Error("プロフィール登録前の画面で useReadySession が呼ばれました");
  }
  return { ...session, uid: last.current.uid, profile: last.current.profile };
};
