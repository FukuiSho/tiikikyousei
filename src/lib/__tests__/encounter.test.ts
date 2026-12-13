import {
  findEncounterCandidates,
  shouldCountEncounter,
  summarizeEncounters,
} from "../encounter";
import { offsetByMeters } from "../geo";

const here = { latitude: 35.0, longitude: 135.0 };
const me = { uid: "me", ...here };
const now = 1_700_000_000_000;
const opts = { radiusM: 30, activeWindowMs: 5 * 60_000 };

describe("findEncounterCandidates", () => {
  it("近くで最近更新した人だけを、近い順に返す", () => {
    const result = findEncounterCandidates(
      me,
      [
        { uid: "me", ...here, updatedAtMs: now },
        { uid: "near", ...offsetByMeters(here, 10, 0), updatedAtMs: now - 60_000 },
        { uid: "nearer", ...offsetByMeters(here, 3, 0), updatedAtMs: now },
        { uid: "far", ...offsetByMeters(here, 100, 0), updatedAtMs: now },
        { uid: "stale", ...here, updatedAtMs: now - 10 * 60_000 },
        { uid: "future", ...here, updatedAtMs: now + 10 * 60_000 },
      ],
      now,
      opts
    );
    expect(result.map((r) => r.uid)).toEqual(["nearer", "near"]);
    expect(result[0].distanceM).toBeLessThan(4);
  });
  it("同じ人が複数あれば近いほうを使う", () => {
    const result = findEncounterCandidates(
      me,
      [
        { uid: "x", ...offsetByMeters(here, 20, 0), updatedAtMs: now },
        { uid: "x", ...offsetByMeters(here, 5, 0), updatedAtMs: now },
      ],
      now,
      opts
    );
    expect(result).toHaveLength(1);
    expect(result[0].distanceM).toBeLessThan(6);
  });
});

describe("shouldCountEncounter", () => {
  const cooldown = 3 * 60 * 60_000;
  it("初めてなら数える", () => {
    expect(shouldCountEncounter(null, now, cooldown)).toBe(true);
    expect(shouldCountEncounter(undefined, now, cooldown)).toBe(true);
  });
  it("前回から間隔が空いていなければ数えない", () => {
    expect(shouldCountEncounter(now - cooldown + 1, now, cooldown)).toBe(false);
    expect(shouldCountEncounter(now - cooldown, now, cooldown)).toBe(true);
  });
});

describe("summarizeEncounters", () => {
  it("人数・合計回数・今日の人数を数える", () => {
    const today = new Date(2025, 6, 10, 12, 0);
    const stats = summarizeEncounters(
      [
        { count: 3, lastAt: new Date(2025, 6, 10, 8, 0) },
        { count: 1, lastAt: new Date(2025, 6, 9, 23, 59) },
        { count: 2, lastAt: null },
      ],
      today
    );
    expect(stats).toEqual({ people: 3, total: 6, today: 1 });
  });
});
