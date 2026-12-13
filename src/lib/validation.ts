import {
  DISPLAY_NAME_MAX,
  ONE_MESSAGE_MAX,
  POST_TEXT_MAX,
  REPLY_TEXT_MAX,
  REPORT_REASON_MAX,
  SELF_INTRODUCTION_MAX,
  TAG_MAX_COUNT,
  TAG_MAX_LENGTH,
  WORRIES_MAX,
} from "./constants";

/** 絵文字なども 1 文字として数える（サーバー側ルールは UTF-16 の長さで上限を見ているので、こちらが厳しめになる） */
export const countChars = (text: string): number => [...text].length;

const required = (label: string, value: string, max: number): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return `${label}を入力してください`;
  if (countChars(trimmed) > max) return `${label}は${max}文字以内で入力してください`;
  return null;
};

const optional = (label: string, value: string, max: number): string | null =>
  countChars(value.trim()) > max ? `${label}は${max}文字以内で入力してください` : null;

export const validatePostText = (text: string) => required("投稿内容", text, POST_TEXT_MAX);
export const validateReplyText = (text: string) => required("返信", text, REPLY_TEXT_MAX);
export const validateDisplayName = (name: string) => required("ニックネーム", name, DISPLAY_NAME_MAX);
export const validateOneMessage = (text: string) => optional("ひとこと", text, ONE_MESSAGE_MAX);
export const validateWorries = (text: string) => optional("悩み", text, WORRIES_MAX);
export const validateSelfIntroduction = (text: string) =>
  optional("自己紹介", text, SELF_INTRODUCTION_MAX);
export const validateReportReason = (text: string) => optional("通報の理由", text, REPORT_REASON_MAX);

/**
 * 「#料理, 散歩　カフェ」のような入力をタグ配列にする。
 * 区切りはカンマ・読点・空白（全角含む）。先頭の # は外し、重複を除き、長すぎるものは切り詰める。
 */
export const parseTags = (input: string): string[] => {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of input.split(/[,、，\s]+/u)) {
    const tag = [...raw.replace(/^[#＃]+/u, "").trim()].slice(0, TAG_MAX_LENGTH).join("");
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length >= TAG_MAX_COUNT) break;
  }
  return tags;
};
