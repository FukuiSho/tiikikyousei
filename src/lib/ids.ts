import { MY_ID_LENGTH } from "./constants";

/** マイID: uid の先頭 8 文字。英数字だけの uid（Firebase Auth の通常の uid）で使える */
export const myIdFromUid = (uid: string): string => uid.slice(0, MY_ID_LENGTH);

/** 入力されたマイID を正規化する（前後の空白を除く）。形式が違えば null */
export const normalizeMyId = (input: string): string | null => {
  const trimmed = input.trim();
  return new RegExp(`^[A-Za-z0-9]{${MY_ID_LENGTH}}$`).test(trimmed) ? trimmed : null;
};

/** 2 人の組み合わせの ID（小さい uid _ 大きい uid）。順番に関係なく同じになる */
export const pairId = (a: string, b: string): string => (a < b ? `${a}_${b}` : `${b}_${a}`);

/** 2 人のうち自分ではない方 */
export const otherMember = (users: readonly string[], me: string): string | null =>
  users.find((u) => u !== me) ?? null;

const QR_PREFIX = "tiikikyousei://friend/";

/** マイQRコードに入れる文字列 */
export const buildFriendQr = (uid: string): string => `${QR_PREFIX}${uid}`;

/** 読み取った QR コードから相手の uid を取り出す。このアプリの QR でなければ null */
export const parseFriendQr = (data: string): string | null => {
  if (!data.startsWith(QR_PREFIX)) return null;
  const uid = data.slice(QR_PREFIX.length).trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(uid) ? uid : null;
};
