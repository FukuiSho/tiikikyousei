import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateAuthProfile,
} from "firebase/auth";

import { auth } from "../lib/firebase";

export const PASSWORD_MIN_LENGTH = 6;

/**
 * 新規登録で入力したニックネーム。登録直後に開くプロフィール作成画面の初期値に使う
 * （認証の表示名の保存より先に画面が開くことがあるため、ここにも残しておく）
 */
let pendingNickname: string | null = null;
export const getPendingNickname = () => pendingNickname;

/** 登録せずにはじめる（匿名アカウント） */
export const startAnonymous = () => signInAnonymously(auth);

/**
 * メールアドレスで新規登録する。
 * 匿名アカウントで使っている途中なら、そのアカウントにメールアドレスを結びつけてデータを引き継ぐ。
 * ニックネームは認証の表示名に入れておき、プロフィール作成画面の初期値に使う。
 */
export const signUpWithEmail = async (nickname: string, email: string, password: string) => {
  const name = nickname.trim();
  if (name) pendingNickname = name;
  const current = auth.currentUser;
  const credential = EmailAuthProvider.credential(email.trim(), password);
  const result = current?.isAnonymous
    ? await linkWithCredential(current, credential)
    : await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name) await updateAuthProfile(result.user, { displayName: name }).catch(() => undefined);
  // 表示名の変更は onAuthStateChanged に通知されないので、最新の状態を読み直させる
  await result.user.reload().catch(() => undefined);
  return result.user;
};

export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email.trim(), password);

export const sendPasswordReset = (email: string) => sendPasswordResetEmail(auth, email.trim());

export const signOutUser = () => signOut(auth);

/** 認証のエラーを画面に出す文にする */
export const describeAuthError = (error: unknown): string => {
  const code = error instanceof FirebaseError ? error.code : "";
  switch (code) {
    case "auth/invalid-email":
      return "メールアドレスの形式が正しくありません。";
    case "auth/email-already-in-use":
    case "auth/credential-already-in-use":
      return "このメールアドレスはすでに登録されています。ログインしてください。";
    case "auth/weak-password":
      return `パスワードは${PASSWORD_MIN_LENGTH}文字以上にしてください。`;
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/invalid-login-credentials":
      return "メールアドレスまたはパスワードが違います。";
    case "auth/user-not-found":
      return "このメールアドレスで登録されたアカウントが見つかりません。入力内容を確かめてください。";
    case "auth/too-many-requests":
      return "試行回数が多すぎます。しばらく待ってからお試しください。";
    case "auth/network-request-failed":
      return "通信できませんでした。電波の良いところで再度お試しください。";
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return "この方法でのログインは現在使えません。運営にお問い合わせください。";
    case "auth/requires-recent-login":
      return "安全のため、もう一度ログインしてからお試しください。";
    default:
      return "うまくいきませんでした。時間をおいて再度お試しください。";
  }
};

/** メールアドレスの簡単な形式チェック（正確な判定は Firebase に任せる） */
export const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
