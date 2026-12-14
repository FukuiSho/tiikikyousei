/** イベントの招待リンク（QR コードに入れる）。アプリのスキーム tiikikyousei:// で開ける */
const EVENT_LINK_PREFIX = "tiikikyousei://event/";

/** 招待 QR に入れる文字列 */
export const buildEventLink = (eventId: string): string => `${EVENT_LINK_PREFIX}${eventId}`;

/** 読み取った QR からイベントの ID を取り出す。イベントの招待 QR でなければ null */
export const parseEventLink = (data: string): string | null => {
  const text = data.trim();
  if (!text.startsWith(EVENT_LINK_PREFIX)) return null;
  // 末尾の「/」やクエリは付いていても無視する
  const id = text.slice(EVENT_LINK_PREFIX.length).split(/[/?#]/)[0];
  return /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : null;
};
