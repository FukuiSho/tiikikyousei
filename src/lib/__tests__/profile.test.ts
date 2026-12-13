import { displayBirthday, formatBirthday, parseBirthday, zodiacSign } from "../profile";
import { formatRelativeTime, toDate } from "../time";

describe("誕生日", () => {
  it("往復変換できる", () => {
    expect(formatBirthday(new Date(2001, 0, 5))).toBe("2001-01-05");
    expect(parseBirthday("2001-01-05")?.getDate()).toBe(5);
  });
  it("存在しない日付や不正な形式は null", () => {
    expect(parseBirthday("2001-02-30")).toBeNull();
    expect(parseBirthday("2001/01/05")).toBeNull();
    expect(parseBirthday(undefined)).toBeNull();
  });
  it("表示用の文字列", () => {
    expect(displayBirthday("1999-12-31")).toBe("1999年12月31日");
  });
});

describe("zodiacSign", () => {
  it.each([
    ["2000-01-01", "山羊座"],
    ["2000-01-19", "山羊座"],
    ["2000-01-20", "水瓶座"],
    ["2000-03-21", "牡羊座"],
    ["2000-06-21", "双子座"],
    ["2000-06-22", "蟹座"],
    ["2000-11-22", "蠍座"],
    ["2000-12-21", "射手座"],
    ["2000-12-22", "山羊座"],
  ])("%s → %s", (birthday, sign) => {
    expect(zodiacSign(birthday)).toBe(sign);
  });
  it("誕生日がなければ null", () => {
    expect(zodiacSign("")).toBeNull();
  });
});

describe("formatRelativeTime", () => {
  const now = new Date(2025, 6, 10, 12, 0, 0);
  it.each([
    [new Date(2025, 6, 10, 11, 59, 30), "たった今"],
    [new Date(2025, 6, 10, 11, 55), "5分前"],
    [new Date(2025, 6, 10, 9, 0), "3時間前"],
    [new Date(2025, 6, 8, 12, 0), "2日前"],
    [new Date(2025, 5, 19, 12, 0), "6月19日"],
    [new Date(2024, 5, 19, 12, 0), "2024年6月19日"],
  ])("%s → %s", (date, expected) => {
    expect(formatRelativeTime(date, now)).toBe(expected);
  });
  it("null は空文字", () => {
    expect(formatRelativeTime(null, now)).toBe("");
  });
});

describe("toDate", () => {
  it("Timestamp 風オブジェクト・数値・Date を変換する", () => {
    const d = new Date(2025, 0, 1);
    expect(toDate({ toDate: () => d })).toBe(d);
    expect(toDate(d.getTime())?.getTime()).toBe(d.getTime());
    expect(toDate(d)).toBe(d);
    expect(toDate(null)).toBeNull();
    expect(toDate("2025-01-01")).toBeNull();
  });
});
