const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const pad = (n: number) => String(n).padStart(2, "0");

/** 「12/14(日) 15:30」 */
export const formatShortDateTime = (d: Date): string =>
  `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]}) ${d.getHours()}:${pad(d.getMinutes())}`;

/** 「2026/12/14(日) 15:30」 */
export const formatDateTime = (d: Date): string => `${d.getFullYear()}/${formatShortDateTime(d)}`;
