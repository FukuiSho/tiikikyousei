/** 日付をその日のキー（"YYYY-MM-DD"、端末のタイムゾーン）にする */
export const dayKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * 月のカレンダーのマス（日曜はじまり・6 週 × 7 日）。前後の月の日は null。
 * month は 0〜11。
 */
export const monthGrid = (year: number, month: number): (Date | null)[] => {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length < 42) cells.push(null);
  return cells;
};

/** 日付ごとにまとめる（日付がないものは除く）。各日の中は新しい順 */
export const groupByDay = <T>(items: readonly T[], getDate: (item: T) => Date | null): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const date = getDate(item);
    if (!date) continue;
    const key = dayKey(date);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => (getDate(b)?.getTime() ?? 0) - (getDate(a)?.getTime() ?? 0));
  }
  return groups;
};

/** 前の月・次の月（年をまたぐ） */
export const shiftMonth = (year: number, month: number, delta: number): { year: number; month: number } => {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
};
