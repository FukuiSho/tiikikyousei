import type { EventSuggestion } from "../../lib/eventSuggestion";

/** 画面の間で提案を受け渡す（router の params は文字列なので JSON にする。日時は ISO 文字列） */
export const encodeSuggestionParam = (s: EventSuggestion): string =>
  JSON.stringify({
    title: s.title,
    description: s.description,
    placeName: s.placeName,
    startAt: s.startAt.toISOString(),
    endAt: s.endAt.toISOString(),
    minPeople: s.minPeople,
    tags: s.tags,
  });

const str = (v: unknown) => (typeof v === "string" ? v : "");
const date = (v: unknown) => {
  if (typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** 受け取った params を提案に戻す。読めなければ null */
export const decodeSuggestionParam = (raw: string | string[] | undefined): EventSuggestion | null => {
  const text = Array.isArray(raw) ? raw[0] : raw;
  if (!text) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const o = data as Record<string, unknown>;
  const startAt = date(o.startAt);
  const endAt = date(o.endAt);
  if (!startAt || !endAt) return null;
  return {
    title: str(o.title),
    description: str(o.description),
    placeName: str(o.placeName),
    startAt,
    endAt,
    minPeople: typeof o.minPeople === "number" && Number.isFinite(o.minPeople) ? Math.round(o.minPeople) : 0,
    tags: Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === "string") : [],
  };
};
