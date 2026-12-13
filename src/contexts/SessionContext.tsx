import { FirebaseError } from "firebase/app";
import { onIdTokenChanged, User } from "firebase/auth";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { auth } from "../lib/firebase";
import { DEFAULT_SETTINGS, UserProfile, UserSettings } from "../lib/models";
import { subscribeOwnProfile, subscribeSettings } from "../services/users";

/**
 * loading: 起動中 / signedOut: 未ログイン（ようこそ画面へ）/ error: 読み込み失敗
 * needsOnboarding: ログイン済みでプロフィール未登録 / ready: 使える状態
 */
export type SessionStatus = "loading" | "signedOut" | "error" | "needsOnboarding" | "ready";

type SessionValue = {
  status: SessionStatus;
  user: User | null;
  /** 匿名アカウント（メールアドレス未登録）か */
  isAnonymous: boolean;
  email: string | null;
  profile: UserProfile | null;
  settings: UserSettings;
  blockedUserIds: ReadonlySet<string>;
  errorMessage: string | null;
  retry: () => void;
  /** 直近で使えた状態の uid とプロフィール（アカウント削除の途中など、プロフィールが消えた瞬間の表示用） */
  lastReady: { uid: string; profile: UserProfile } | null;
};

const SessionContext = createContext<SessionValue | null>(null);

const describeError = (error: unknown): string => {
  if (error instanceof FirebaseError) {
    if (error.code === "auth/network-request-failed" || error.code === "unavailable") {
      return "通信できませんでした。電波の良いところで再度お試しください。";
    }
    if (error.code === "permission-denied") {
      return "データを読み込む権限がありません。アプリを最新版に更新してください。";
    }
  }
  return "読み込みに失敗しました。時間をおいて再度お試しください。";
};

type Loaded<T> = { uid: string; value: T };

/**
 * ログイン状態・自分のプロフィール・設定をアプリ全体に配る。
 * 未ログインならようこそ画面（新規登録・ログイン・登録せずにはじめる）、プロフィールがなければオンボーディングへ進める。
 */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [authResolved, setAuthResolved] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  // メールアドレスの登録（匿名アカウントとの結びつけ）は同じ User のまま中身が変わるので、変化を数えて再計算する
  const [authVersion, setAuthVersion] = useState(0);
  const [profileState, setProfileState] = useState<Loaded<UserProfile | null> | null>(null);
  const [settingsState, setSettingsState] = useState<Loaded<UserSettings> | null>(null);
  const [lastReady, setLastReady] = useState<{ uid: string; profile: UserProfile } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(
    () =>
      onIdTokenChanged(auth, (nextUser) => {
        setUser(nextUser);
        setAuthVersion((v) => v + 1);
        setAuthResolved(true);
      }),
    [attempt]
  );

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    const unsubscribeProfile = subscribeOwnProfile(
      uid,
      (next) => {
        setProfileState({ uid, value: next });
        if (next) setLastReady({ uid, profile: next });
      },
      setError
    );
    const unsubscribeSettings = subscribeSettings(uid, (next) => setSettingsState({ uid, value: next }), setError);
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
    const profileLoaded = !!uid && profileState?.uid === uid;
    const settingsLoaded = !!uid && settingsState?.uid === uid;
    const profile = profileLoaded ? (profileState?.value ?? null) : null;
    const settings = settingsLoaded && settingsState ? settingsState.value : DEFAULT_SETTINGS;
    let status: SessionStatus;
    if (!authResolved) status = "loading";
    else if (!user) status = "signedOut";
    else if (error) status = "error";
    else if (!profileLoaded || !settingsLoaded) status = "loading";
    else status = profile ? "ready" : "needsOnboarding";
    return {
      status,
      user,
      isAnonymous: user?.isAnonymous ?? false,
      email: user?.email ?? null,
      profile,
      settings,
      blockedUserIds: new Set(settings.blockedUserIds),
      errorMessage: error ? describeError(error) : null,
      retry,
      lastReady,
    };
    // authVersion: 同じ User のまま isAnonymous / email が変わったときに作り直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authResolved, user, authVersion, uid, profileState, settingsState, lastReady, error, retry]);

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
  if (!session.lastReady) {
    throw new Error("プロフィール登録前の画面で useReadySession が呼ばれました");
  }
  return { ...session, uid: session.lastReady.uid, profile: session.lastReady.profile };
};
