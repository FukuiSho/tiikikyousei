/**
 * イベント提案の材料づくりと、AI が使えないときのルールによる提案。
 * AI（Gemini）への問い合わせは src/services/ai.ts が行い、その入出力の組み立てと検査をここで行う。
 */
import {
  EVENT_DESCRIPTION_MAX,
  EVENT_MAX_PEOPLE,
  EVENT_MIN_PEOPLE,
  EVENT_PLACE_MAX,
  EVENT_TITLE_MAX,
  TAG_MAX_COUNT,
  TAG_MAX_LENGTH,
} from "./constants";
import { normalizeTag } from "./tags";

export type SuggestionInput = {
  /** 「大阪府大阪市北区」など。分からなければ null */
  areaName: string | null;
  now: Date;
  /** 近くの人の趣味・興味タグの集計（多い順） */
  tagCounts: { tag: string; count: number }[];
  /** 近くにいる人の数（おおよそ） */
  nearbyCount: number;
};

export type EventSuggestion = {
  title: string;
  description: string;
  placeName: string;
  startAt: Date;
  endAt: Date;
  minPeople: number;
  tags: string[];
};

type Season = "春" | "夏" | "秋" | "冬";

export const seasonOf = (date: Date): Season => {
  const m = date.getMonth() + 1;
  if (m >= 3 && m <= 5) return "春";
  if (m >= 6 && m <= 8) return "夏";
  if (m >= 9 && m <= 11) return "秋";
  return "冬";
};

export const timeOfDayOf = (date: Date): string => {
  const h = date.getHours();
  if (h < 5) return "深夜";
  if (h < 11) return "朝";
  if (h < 16) return "昼";
  if (h < 19) return "夕方";
  return "夜";
};

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

type Template = { keywords: string[]; title: string; description: string; placeName: string; minPeople: number };

/** よくある趣味と、それに合うイベントのひな形 */
const TEMPLATES: Template[] = [
  { keywords: ["カラオケ", "歌", "音楽", "バンド"], title: "みんなでカラオケ会", description: "近くの歌好きで集まって、気軽に歌いましょう。聴くだけの参加も歓迎です。", placeName: "近くのカラオケ店", minPeople: 3 },
  { keywords: ["カフェ", "コーヒー", "紅茶", "スイーツ", "お茶"], title: "ご近所カフェ会", description: "おすすめのカフェでお茶をしながら、ゆるくおしゃべりしましょう。", placeName: "近くのカフェ", minPeople: 3 },
  { keywords: ["散歩", "ウォーキング", "街歩き", "写真", "カメラ"], title: "まち歩きフォト散歩", description: "近所を歩きながら、好きな景色を写真に撮りましょう。歩きやすい靴で来てください。", placeName: "近くの公園の入口", minPeople: 3 },
  { keywords: ["ランニング", "ジョギング", "マラソン", "筋トレ", "ジム"], title: "ゆるランニング会", description: "自分のペースで走る会です。初心者も歓迎、途中で歩いても大丈夫です。", placeName: "近くの公園", minPeople: 2 },
  { keywords: ["サッカー", "フットサル", "バスケ", "野球", "テニス", "バドミントン", "スポーツ"], title: "ご近所スポーツ交流", description: "体を動かして交流しましょう。経験は問いません。", placeName: "近くの運動広場", minPeople: 4 },
  { keywords: ["読書", "本", "小説", "マンガ", "漫画"], title: "おすすめ本の紹介会", description: "好きな本を 1 冊持ち寄って紹介し合いましょう。", placeName: "近くのカフェ", minPeople: 3 },
  { keywords: ["ゲーム", "ボードゲーム", "将棋", "囲碁", "麻雀"], title: "ボードゲーム会", description: "初めての人でも遊べるゲームを中心に、みんなで楽しみましょう。", placeName: "近くのコミュニティスペース", minPeople: 3 },
  { keywords: ["料理", "グルメ", "ラーメン", "食べ歩き", "お酒", "ビール", "ワイン"], title: "ご近所グルメ会", description: "近所のおいしいお店にみんなで行きましょう。お店は当日相談して決めます。", placeName: "駅前の待ち合わせ場所", minPeople: 3 },
  { keywords: ["映画", "アニメ", "ドラマ"], title: "好きな作品を語る会", description: "最近見た映画やアニメについて、ゆるく語り合いましょう。", placeName: "近くのカフェ", minPeople: 3 },
  { keywords: ["子育て", "ママ", "パパ", "子ども", "育児"], title: "子育てお話し会", description: "子育て中の人どうしで情報交換しましょう。お子さん連れ歓迎です。", placeName: "近くの公園", minPeople: 2 },
  { keywords: ["ボランティア", "ゴミ拾い", "清掃", "地域"], title: "まちのゴミ拾い", description: "近所を歩きながらゴミ拾いをします。軍手と袋はこちらで用意します。", placeName: "近くの公園の入口", minPeople: 3 },
  { keywords: ["犬", "猫", "ペット"], title: "ペット好きの集まり", description: "ペットの話をしながら散歩しましょう。ペット連れも、話を聞くだけも歓迎です。", placeName: "近くの公園", minPeople: 2 },
];

const DEFAULT_TEMPLATE: Template = {
  keywords: [],
  title: "ご近所交流会",
  description: "近くに住む人・働く人どうしで、気軽に顔を合わせてみませんか。",
  placeName: "近くのカフェ",
  minPeople: 3,
};

const SEASON_PREFIX: Record<Season, string> = { 春: "春の", 夏: "夏の", 秋: "秋の", 冬: "冬の" };

/** 開始時刻の目安: 次の「キリのいい時刻」から 2 時間以上あと。10〜19 時に収め、遅ければ翌日 14 時 */
export const defaultStartAt = (now: Date): Date => {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 2);
  if (start.getHours() < 10) start.setHours(10);
  if (start.getHours() > 19 || start.getDate() !== now.getDate()) {
    start.setTime(now.getTime());
    start.setDate(now.getDate() + 1);
    start.setHours(14, 0, 0, 0);
  }
  return start;
};

const clampInt = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

/** AI が使えないときの提案。近くで多い趣味タグに合うひな形を選ぶ */
export const ruleBasedSuggestion = (input: SuggestionInput): EventSuggestion => {
  let template = DEFAULT_TEMPLATE;
  let matchedTag: string | null = null;
  for (const { tag } of input.tagCounts) {
    const key = normalizeTag(tag);
    const found = TEMPLATES.find((t) => t.keywords.some((k) => key.includes(normalizeTag(k))));
    if (found) {
      template = found;
      matchedTag = tag;
      break;
    }
  }
  const startAt = defaultStartAt(input.now);
  const endAt = new Date(startAt.getTime() + 2 * 60 * 60 * 1000);
  const area = input.areaName ? `${input.areaName}の` : "";
  const title = `${SEASON_PREFIX[seasonOf(startAt)]}${template.title}`.slice(0, EVENT_TITLE_MAX);
  const reason = matchedTag ? `近くに「${matchedTag}」が好きな人が多いようです。` : "";
  return {
    title,
    description: `${reason}${area}${template.description}`.slice(0, EVENT_DESCRIPTION_MAX),
    placeName: template.placeName,
    startAt,
    endAt,
    minPeople: clampInt(Math.min(template.minPeople, Math.max(input.nearbyCount, EVENT_MIN_PEOPLE)), EVENT_MIN_PEOPLE, EVENT_MAX_PEOPLE),
    tags: matchedTag ? [matchedTag] : [],
  };
};

/** Gemini に渡す指示文 */
export const buildSuggestionPrompt = (input: SuggestionInput): string => {
  const tagLines =
    input.tagCounts.length > 0
      ? input.tagCounts.map((t) => `- ${t.tag}（${t.count}人）`).join("\n")
      : "- （情報なし）";
  const now = input.now;
  return [
    "あなたは地域コミュニティアプリのイベント企画係です。",
    "近所に住む人どうしが気軽に参加できる、安全で小規模な対面イベントを 1 つ提案してください。",
    "",
    `地域: ${input.areaName ?? "不明"}`,
    `現在: ${now.getMonth() + 1}月${now.getDate()}日(${WEEKDAYS[now.getDay()]}) ${now.getHours()}時ごろ（季節: ${seasonOf(now)}、時間帯: ${timeOfDayOf(now)}）`,
    `近くにいる人: 約${input.nearbyCount}人`,
    "近くの人の趣味・興味（多い順）:",
    tagLines,
    "",
    "条件:",
    "- 多くの人の趣味に合う内容にする。季節と時間帯に合わせる。",
    "- お金がかかりすぎない、初対面でも参加しやすい内容にする。",
    "- 特定の店名・個人名は出さず、「近くの公園」のような場所の種類で書く。",
    "- 開始は今から 2 時間以上あと、7 日以内。",
    "",
    "次の JSON だけを返してください（説明文やコードブロックは不要）:",
    `{"title": "${EVENT_TITLE_MAX}文字以内", "description": "${Math.floor(EVENT_DESCRIPTION_MAX / 2)}文字以内", "placeName": "${EVENT_PLACE_MAX}文字以内の場所の種類", "dayOffset": 0〜7の整数（今日が0）, "startHour": 0〜23の整数, "durationHours": 1〜4の整数, "minPeople": ${EVENT_MIN_PEOPLE}〜10の整数, "tags": ["関連する趣味タグ", "最大3つ"]}`,
  ].join("\n");
};

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

const int = (value: unknown): number | null => {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null;
};

/**
 * AI の返答（JSON。前後に余計な文字やコードブロックが付いていてもよい）を提案に変換する。
 * 必須項目が欠けている・読めないときは null（呼び出し側でルールによる提案に切り替える）。
 */
export const parseSuggestion = (raw: string, now: Date): EventSuggestion | null => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const title = text(data.title, EVENT_TITLE_MAX);
  const description = text(data.description, EVENT_DESCRIPTION_MAX);
  const placeName = text(data.placeName, EVENT_PLACE_MAX);
  if (!title || !description || !placeName) return null;

  const dayOffset = clampInt(int(data.dayOffset) ?? 0, 0, 7);
  const startHour = clampInt(int(data.startHour) ?? 14, 0, 23);
  const durationHours = clampInt(int(data.durationHours) ?? 2, 1, 4);
  const startAt = new Date(now);
  startAt.setDate(now.getDate() + dayOffset);
  startAt.setHours(startHour, 0, 0, 0);
  // 過去や直前になってしまう場合は、ルールの開始時刻の目安に寄せる
  const startTime = startAt.getTime() < now.getTime() + 60 * 60 * 1000 ? defaultStartAt(now) : startAt;
  const tags = Array.isArray(data.tags)
    ? [...new Set(data.tags.map((t) => text(t, TAG_MAX_LENGTH)).filter((t): t is string => t !== null))].slice(0, Math.min(3, TAG_MAX_COUNT))
    : [];
  return {
    title,
    description,
    placeName,
    startAt: startTime,
    endAt: new Date(startTime.getTime() + durationHours * 60 * 60 * 1000),
    minPeople: clampInt(int(data.minPeople) ?? 3, EVENT_MIN_PEOPLE, 10),
    tags,
  };
};
