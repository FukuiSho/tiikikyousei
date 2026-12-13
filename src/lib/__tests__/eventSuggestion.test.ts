import {
  buildSuggestionPrompt,
  defaultStartAt,
  parseSuggestion,
  ruleBasedSuggestion,
  seasonOf,
} from "../eventSuggestion";

const now = new Date(2026, 5, 20, 11, 15); // 6/20(土) 11:15

describe("ruleBasedSuggestion", () => {
  it("近くで多い趣味に合う内容を提案する", () => {
    const s = ruleBasedSuggestion({
      areaName: "大阪府大阪市北区",
      now,
      tagCounts: [{ tag: "カラオケ", count: 4 }, { tag: "散歩", count: 2 }],
      nearbyCount: 6,
    });
    expect(s.title).toContain("カラオケ");
    expect(s.title.startsWith("夏の")).toBe(true);
    expect(s.description).toContain("大阪府大阪市北区");
    expect(s.tags).toEqual(["カラオケ"]);
    expect(s.startAt.getTime()).toBeGreaterThan(now.getTime());
    expect(s.endAt.getTime() - s.startAt.getTime()).toBe(2 * 60 * 60 * 1000);
    expect(s.minPeople).toBeGreaterThanOrEqual(2);
  });
  it("合う趣味がなければ交流会", () => {
    const s = ruleBasedSuggestion({ areaName: null, now, tagCounts: [], nearbyCount: 0 });
    expect(s.title).toContain("交流会");
    expect(s.tags).toEqual([]);
  });
});

describe("defaultStartAt", () => {
  it("2 時間以上あとのキリのいい時刻", () => {
    expect(defaultStartAt(now)).toEqual(new Date(2026, 5, 20, 13, 0));
  });
  it("朝早ければ 10 時", () => {
    expect(defaultStartAt(new Date(2026, 5, 20, 6, 30))).toEqual(new Date(2026, 5, 20, 10, 0));
  });
  it("夜遅ければ翌日の 14 時", () => {
    expect(defaultStartAt(new Date(2026, 5, 20, 21, 0))).toEqual(new Date(2026, 5, 21, 14, 0));
    expect(defaultStartAt(new Date(2026, 5, 30, 23, 30))).toEqual(new Date(2026, 6, 1, 14, 0));
  });
});

describe("seasonOf", () => {
  it("月から季節を決める", () => {
    expect(seasonOf(new Date(2026, 2, 1))).toBe("春");
    expect(seasonOf(new Date(2026, 7, 31))).toBe("夏");
    expect(seasonOf(new Date(2026, 10, 1))).toBe("秋");
    expect(seasonOf(new Date(2026, 0, 1))).toBe("冬");
  });
});

describe("buildSuggestionPrompt", () => {
  it("地域・時間・趣味の集計を含む", () => {
    const prompt = buildSuggestionPrompt({ areaName: "東京都渋谷区", now, tagCounts: [{ tag: "読書", count: 3 }], nearbyCount: 5 });
    expect(prompt).toContain("東京都渋谷区");
    expect(prompt).toContain("読書（3人）");
    expect(prompt).toContain("夏");
    expect(prompt).toContain("JSON");
  });
});

describe("parseSuggestion", () => {
  it("コードブロック付きの JSON を読む", () => {
    const raw = '```json\n{"title":"夕涼みカラオケ","description":"歌いましょう","placeName":"近くのカラオケ店","dayOffset":1,"startHour":18,"durationHours":2,"minPeople":4,"tags":["カラオケ","音楽"]}\n```';
    const s = parseSuggestion(raw, now);
    expect(s).not.toBeNull();
    expect(s?.title).toBe("夕涼みカラオケ");
    expect(s?.startAt).toEqual(new Date(2026, 5, 21, 18, 0));
    expect(s?.endAt).toEqual(new Date(2026, 5, 21, 20, 0));
    expect(s?.minPeople).toBe(4);
    expect(s?.tags).toEqual(["カラオケ", "音楽"]);
  });
  it("範囲外の値は丸め、過去の時刻は目安の時刻に直す", () => {
    const s = parseSuggestion('{"title":"t","description":"d","placeName":"p","dayOffset":0,"startHour":9,"durationHours":10,"minPeople":99}', now);
    expect(s?.startAt).toEqual(defaultStartAt(now));
    expect((s!.endAt.getTime() - s!.startAt.getTime()) / 3_600_000).toBe(4);
    expect(s?.minPeople).toBe(10);
  });
  it("必須項目がない・JSON でないときは null", () => {
    expect(parseSuggestion('{"title":"t"}', now)).toBeNull();
    expect(parseSuggestion("ごめんなさい", now)).toBeNull();
    expect(parseSuggestion("{broken", now)).toBeNull();
  });
});
