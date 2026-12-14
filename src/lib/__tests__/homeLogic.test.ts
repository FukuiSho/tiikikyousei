import {
  dayPeriod,
  greetingFor,
  planSpots,
  roomGrid,
  summarizeToday,
  tierLevelLabel,
  tierProgress,
  todayLead,
  wanderTarget,
} from "../../components/home/homeLogic";

describe("dayPeriod / greetingFor", () => {
  it("時刻から時間帯とあいさつを決める", () => {
    expect(dayPeriod(4)).toBe("night");
    expect(dayPeriod(5)).toBe("morning");
    expect(dayPeriod(10)).toBe("morning");
    expect(dayPeriod(11)).toBe("day");
    expect(dayPeriod(16)).toBe("day");
    expect(dayPeriod(17)).toBe("evening");
    expect(dayPeriod(19)).toBe("evening");
    expect(dayPeriod(20)).toBe("night");
    expect(dayPeriod(0)).toBe("night");
    expect(greetingFor("morning")).toBe("おはようございます");
    expect(greetingFor("day")).toBe("こんにちは");
    expect(greetingFor("night")).toBe("こんばんは");
  });
});

describe("summarizeToday", () => {
  const now = new Date(2026, 11, 14, 15, 0);
  const today = new Date(2026, 11, 14, 9, 0);
  const yesterday = new Date(2026, 11, 13, 21, 0);

  it("今日すれ違った人と、前回から来た新しい訪問者を数える", () => {
    const s = summarizeToday(
      [
        { uid: "a", count: 1, lastAt: today },
        { uid: "b", count: 4, lastAt: today },
        { uid: "c", count: 2, lastAt: yesterday },
        { uid: "d", count: 1, lastAt: null },
      ],
      now,
      new Set(["a", "c", "zzz"])
    );
    expect(s).toEqual({ today: 2, newcomers: 2, people: 4, total: 8 });
  });

  it("一文の要約は状況で変わる", () => {
    expect(todayLead({ today: 0, newcomers: 0, people: 0, total: 0 })).toContain("遊びに来ます");
    expect(todayLead({ today: 0, newcomers: 0, people: 3, total: 5 })).toBe("今日はまだ誰も来ていません");
    expect(todayLead({ today: 2, newcomers: 0, people: 3, total: 5 })).toBe("今日は2人が遊びに来ました");
    expect(todayLead({ today: 2, newcomers: 1, people: 3, total: 5 })).toBe("今日は2人とすれ違い、新しい訪問者が1人います");
    expect(todayLead({ today: 0, newcomers: 1, people: 3, total: 5 })).toBe("新しい訪問者が1人来ています");
  });
});

describe("tierProgress", () => {
  it("1 回はひとことだけ。次はタグまであと 2 回", () => {
    const p = tierProgress(1);
    expect(p.steps.map((s) => s.reached)).toEqual([true, false, false]);
    expect(p.level).toBe(1);
    expect(p.remaining).toBe(2);
    expect(p.segments).toEqual([0, 0]);
    expect(p.allOpen).toBe(false);
  });

  it("4 回はタグまで。限定まであと 1 回で、線は途中まで進む", () => {
    const p = tierProgress(4);
    expect(p.level).toBe(2);
    expect(p.remaining).toBe(1);
    expect(p.nextLabel).toBe("限定プロフィール");
    expect(p.segments).toEqual([1, 0.5]);
  });

  it("5 回以上と友達はすべて見られる", () => {
    expect(tierProgress(7)).toMatchObject({ level: 3, remaining: null, allOpen: true, segments: [1, 1] });
    expect(tierProgress(1, true)).toMatchObject({ level: 3, remaining: null, allOpen: true, segments: [1, 1] });
  });

  it("段階の短い名前", () => {
    expect(tierLevelLabel(0)).toBe("未公開");
    expect(tierLevelLabel(1)).toBe("ひとこと");
    expect(tierLevelLabel(2)).toBe("タグまで");
    expect(tierLevelLabel(3)).toBe("限定公開");
    expect(tierLevelLabel(9)).toBe("限定公開");
  });
});

describe("roomGrid / planSpots / wanderTarget", () => {
  const area = { minX: 4, maxX: 260, minY: 90, maxY: 255 };
  const unit = { w: 72, h: 75 };

  it("人数分以上のマスを、空きが少なく人の形に近い並びで用意する", () => {
    expect(roomGrid(1, 300, 200)).toEqual({ cols: 1, rows: 1 });
    for (const n of [2, 3, 5, 8, 10]) {
      const { cols, rows } = roomGrid(n, 332, 240, unit.w / unit.h);
      expect(cols * rows).toBeGreaterThanOrEqual(n);
      expect((rows - 1) * cols).toBeLessThan(n);
    }
  });

  it("持ち場は範囲の中にあり、同じ列の人は人の幅以上離れる", () => {
    const keys = Array.from({ length: 10 }, (_, i) => `user-${i}`);
    const spots = planSpots(keys, area, unit);
    expect(spots).toHaveLength(10);
    for (const s of spots) {
      expect(s.cx).toBeGreaterThanOrEqual(area.minX);
      expect(s.cx).toBeLessThanOrEqual(area.maxX);
      expect(s.cy).toBeGreaterThanOrEqual(area.minY);
      expect(s.cy).toBeLessThanOrEqual(area.maxY);
    }
    // 持ち場どうしがぴったり重なることはない
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const d = Math.hypot(spots[i].cx - spots[j].cx, spots[i].cy - spots[j].cy);
        expect(d).toBeGreaterThan(unit.w * 0.6);
      }
    }
  });

  it("同じ uid なら同じ持ち場になる（並びが変わらない限り）", () => {
    expect(planSpots(["a", "b"], area, unit)).toEqual(planSpots(["a", "b"], area, unit));
    expect(planSpots([], area, unit)).toEqual([]);
  });

  it("行き先は持ち場の近くで、範囲からはみ出さない", () => {
    const [spot] = planSpots(["solo"], area, unit);
    for (const [r1, r2] of [
      [0, 0],
      [1, 1],
      [0.5, 0.5],
      [0.1, 0.9],
    ]) {
      const t = wanderTarget(spot, area, r1, r2);
      expect(t.x).toBeGreaterThanOrEqual(area.minX);
      expect(t.x).toBeLessThanOrEqual(area.maxX);
      expect(t.y).toBeGreaterThanOrEqual(area.minY);
      expect(t.y).toBeLessThanOrEqual(area.maxY);
      expect(Math.abs(t.x - spot.cx)).toBeLessThanOrEqual(spot.rx + 1e-9);
    }
  });
});
