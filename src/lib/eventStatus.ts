export type EventStatus = "upcoming" | "live" | "ended";

/** 開始前・開催中・終了 */
export const eventStatus = (event: { startAt: Date; endAt: Date }, now: Date = new Date()): EventStatus => {
  const t = now.getTime();
  if (t < event.startAt.getTime()) return "upcoming";
  if (t <= event.endAt.getTime()) return "live";
  return "ended";
};

const pad = (n: number) => String(n).padStart(2, "0");
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 「6/21(土) 14:00〜16:00」「6/21(土) 22:00〜6/22(日) 1:00」 */
export const formatEventSchedule = (startAt: Date, endAt: Date): string => {
  const day = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
  const time = (d: Date) => `${d.getHours()}:${pad(d.getMinutes())}`;
  const sameDay =
    startAt.getFullYear() === endAt.getFullYear() &&
    startAt.getMonth() === endAt.getMonth() &&
    startAt.getDate() === endAt.getDate();
  return sameDay
    ? `${day(startAt)} ${time(startAt)}〜${time(endAt)}`
    : `${day(startAt)} ${time(startAt)}〜${day(endAt)} ${time(endAt)}`;
};

/** 開始までの残り時間などの短い表示（「あと2時間」「開催中」「終了」） */
export const describeEventTiming = (event: { startAt: Date; endAt: Date }, now: Date = new Date()): string => {
  const status = eventStatus(event, now);
  if (status === "live") return "開催中";
  if (status === "ended") return "終了";
  const minutes = Math.ceil((event.startAt.getTime() - now.getTime()) / 60_000);
  if (minutes < 60) return `あと${minutes}分`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `あと${hours}時間`;
  return `あと${Math.floor(hours / 24)}日`;
};
