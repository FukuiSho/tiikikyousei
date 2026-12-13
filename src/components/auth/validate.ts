import { looksLikeEmail, PASSWORD_MIN_LENGTH } from "../../services/auth";

/** 入力欄の下に出すエラー。問題なければ null */
export const validateEmail = (value: string): string | null => {
  if (!value.trim()) return "メールアドレスを入力してください";
  if (!looksLikeEmail(value)) return "メールアドレスの形式が正しくありません";
  return null;
};

/** 新しく決めるパスワード（長さも確かめる） */
export const validateNewPassword = (value: string): string | null => {
  if (!value) return "パスワードを入力してください";
  if (value.length < PASSWORD_MIN_LENGTH) return `パスワードは${PASSWORD_MIN_LENGTH}文字以上にしてください`;
  return null;
};

/** ログイン時のパスワード（長さの判定は Firebase に任せる） */
export const validateCurrentPassword = (value: string): string | null =>
  value ? null : "パスワードを入力してください";
