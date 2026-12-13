export const GENDER_OPTIONS = ["男性", "女性", "その他", "回答しない"] as const;
export const BLOOD_TYPE_OPTIONS = ["A型", "B型", "O型", "AB型", "不明"] as const;
export const PREFECTURES = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
  "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
  "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
  "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県", "海外",
] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD"（端末のローカル日付） */
export const formatBirthday = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "YYYY-MM-DD" → Date（存在しない日付なら null） */
export const parseBirthday = (value: string | null | undefined): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
};

/** "YYYY-MM-DD" → "YYYY年M月D日" */
export const displayBirthday = (value: string | null | undefined): string | null => {
  const date = parseBirthday(value);
  return date ? `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日` : null;
};

// 各星座の開始日（月, 日）。山羊座は 12/22〜1/19 なので先頭と末尾の両方に置く
const ZODIAC: [month: number, day: number, name: string][] = [
  [1, 1, "山羊座"],
  [1, 20, "水瓶座"],
  [2, 19, "魚座"],
  [3, 21, "牡羊座"],
  [4, 20, "牡牛座"],
  [5, 21, "双子座"],
  [6, 22, "蟹座"],
  [7, 23, "獅子座"],
  [8, 23, "乙女座"],
  [9, 23, "天秤座"],
  [10, 24, "蠍座"],
  [11, 23, "射手座"],
  [12, 22, "山羊座"],
];

/** 誕生日から星座を求める */
export const zodiacSign = (birthday: string | null | undefined): string | null => {
  const date = parseBirthday(birthday);
  if (!date) return null;
  const key = (date.getMonth() + 1) * 100 + date.getDate();
  let sign = ZODIAC[0][2];
  for (const [month, day, name] of ZODIAC) {
    if (key >= month * 100 + day) sign = name;
  }
  return sign;
};
