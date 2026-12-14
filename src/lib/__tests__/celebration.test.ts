import {
  buildPetals,
  formatJapaneseDate,
  formatMetLine,
  formatPolaroidDate,
  honorificNames,
  PETALS_TOTAL_MS,
} from "../celebration";
import { DEMO_PARTNER } from "../demoPartner";

describe("honorificNames", () => {
  it("1人・2人・3人の呼び方", () => {
    expect(honorificNames(["さくら"])).toBe("さくらさん");
    expect(honorificNames(["A", "B"])).toBe("AさんとBさん");
    expect(honorificNames(["A", "B", "C"])).toBe("Aさん・Bさん・Cさん");
  });

  it("多いときは「ほか○人」にまとめる", () => {
    expect(honorificNames(["A", "B", "C", "D", "E"])).toBe("Aさん・Bさん・Cさん ほか2人");
  });

  it("空なら空文字", () => {
    expect(honorificNames([])).toBe("");
  });
});

describe("出会った日付と場所", () => {
  const date = new Date(2026, 11, 14, 15, 30);

  it("日付を日本語で出す", () => {
    expect(formatJapaneseDate(date)).toBe("2026年12月14日");
    expect(formatPolaroidDate(new Date(2026, 0, 5))).toBe("2026.01.05");
  });

  it("場所があれば「・場所で出会いました」", () => {
    expect(formatMetLine(date, "大阪府大阪市北区")).toBe("2026年12月14日・大阪府大阪市北区で出会いました");
  });

  it("場所が分からなければ日付だけ", () => {
    expect(formatMetLine(date, null)).toBe("2026年12月14日に出会いました");
    expect(formatMetLine(date, "  ")).toBe("2026年12月14日に出会いました");
  });
});

describe("buildPetals", () => {
  it("同じ seed なら同じ配置になる", () => {
    expect(buildPetals(14, 5, 7)).toEqual(buildPetals(14, 5, 7));
    expect(buildPetals(14, 5, 7)).not.toEqual(buildPetals(14, 5, 8));
  });

  it("すべての粒が上限時間内に落ちきり、値が範囲に収まる", () => {
    const petals = buildPetals(16, 5, 3);
    expect(petals).toHaveLength(16);
    for (const p of petals) {
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.delay + p.duration).toBeLessThanOrEqual(PETALS_TOTAL_MS);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1);
      expect(p.size).toBeGreaterThanOrEqual(12);
      expect(p.size).toBeLessThanOrEqual(20);
      expect([0, 1, 2]).toContain(p.kind);
      expect(p.colorIndex).toBeGreaterThanOrEqual(0);
      expect(p.colorIndex).toBeLessThan(5);
    }
    expect(new Set(petals.map((p) => p.key)).size).toBe(16);
  });

  it("0 個なら空", () => {
    expect(buildPetals(0, 5)).toEqual([]);
  });
});

describe("デモの相手", () => {
  it("写真なしで表示でき、タグは3つ", () => {
    expect(DEMO_PARTNER.iconURL).toBeNull();
    expect(DEMO_PARTNER.name).toBe("さくら（デモ）");
    expect(DEMO_PARTNER.tags).toHaveLength(3);
    expect(DEMO_PARTNER.closedProfile.length).toBeGreaterThan(0);
  });
});
