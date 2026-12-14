import { etaFromStraight, etaMinutes, formatClock, formatEta, isArrived } from "../eta";

describe("etaMinutes", () => {
  it("分速 80m で切り上げ", () => {
    expect(etaMinutes(560)).toBe(7);
    expect(etaMinutes(561)).toBe(8);
    expect(etaMinutes(10)).toBe(1);
    expect(etaMinutes(0)).toBe(0);
    expect(etaMinutes(Number.NaN)).toBe(0);
  });
  it("速さを変えられる（デモの早送りなど）", () => {
    expect(etaMinutes(600, 240)).toBe(3);
  });
  it("直線距離からは遠回りの 1.3 倍で見積もる", () => {
    // 400m × 1.3 = 520m → 6.5 分 → 7 分
    expect(etaFromStraight(400)).toBe(7);
  });
});

describe("isArrived", () => {
  it("40m 以内なら到着", () => {
    expect(isArrived(40)).toBe(true);
    expect(isArrived(41)).toBe(false);
    expect(isArrived(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("formatEta", () => {
  const now = new Date(2026, 11, 14, 14, 25, 10);
  it("あと何分と到着時刻", () => {
    expect(formatEta(now, 7)).toBe("あと7分（14:32着）");
    expect(formatEta(now, 65)).toBe("あと1時間5分（15:30着）");
    expect(formatEta(now, 60)).toBe("あと1時間（15:25着）");
  });
  it("0 分ならまもなく到着", () => {
    expect(formatEta(now, 0)).toBe("まもなく到着");
  });
  it("時刻は分を 2 桁にする", () => {
    expect(formatClock(new Date(2026, 0, 1, 9, 5))).toBe("9:05");
  });
});
