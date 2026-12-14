import {
  botPosition,
  demoCycleMs,
  DEMO_ARRIVED_HOLD_MS,
  demoStartPoints,
  hashSeed,
  pickDemoNames,
  scatterAround,
  seededRandom,
  walkedDistance,
} from "../demoBots";
import { distanceMeters, offsetByMeters } from "../geo";
import { pathToFlat } from "../route";

const dest = { latitude: 35.681236, longitude: 139.767125 };
/** 目的地の南 400m から北へまっすぐ目的地まで */
const bot = { path: pathToFlat([offsetByMeters(dest, -400, 0), dest]), speed: 4 };

describe("seededRandom / hashSeed", () => {
  it("同じ seed なら同じ乱数の並び", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const listA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(listA);
    listA.forEach((v) => {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    });
  });
  it("文字列ごとに違う seed", () => {
    expect(hashSeed("alice:e1")).toBe(hashSeed("alice:e1"));
    expect(hashSeed("alice:e1")).not.toBe(hashSeed("bob:e1"));
  });
});

describe("pickDemoNames", () => {
  it("重ならない日本語のニックネームに「（デモ）」が付く", () => {
    const names = pickDemoNames(4, 7);
    expect(names).toHaveLength(4);
    expect(new Set(names).size).toBe(4);
    names.forEach((n) => {
      expect(n.endsWith("（デモ）")).toBe(true);
      expect(n.length).toBeLessThanOrEqual(20);
    });
    expect(pickDemoNames(4, 7)).toEqual(names);
  });
});

describe("demoStartPoints / scatterAround", () => {
  it("目的地の周り 400〜900m に、seed で同じ点ができる", () => {
    const points = demoStartPoints(dest, 4, 123);
    expect(points).toHaveLength(4);
    points.forEach((p) => {
      const d = distanceMeters(dest, p);
      expect(d).toBeGreaterThanOrEqual(398);
      expect(d).toBeLessThanOrEqual(902);
    });
    expect(demoStartPoints(dest, 4, 123)).toEqual(points);
    expect(demoStartPoints(dest, 4, 124)).not.toEqual(points);
  });
  it("範囲を指定できる", () => {
    const [p] = scatterAround(dest, 1, 9, 580, 620);
    const d = distanceMeters(dest, p);
    expect(d).toBeGreaterThanOrEqual(578);
    expect(d).toBeLessThanOrEqual(622);
  });
});

describe("botPosition / demoCycleMs", () => {
  const start = new Date(2026, 11, 14, 14, 0, 0);
  const cycle = demoCycleMs([bot]);
  const at = (sec: number) => new Date(start.getTime() + sec * 1000);

  it("周期は 400m ÷ 4m/秒 = 100 秒 + 到着後の待ち時間", () => {
    expect(cycle).toBeGreaterThanOrEqual(100_000 + DEMO_ARRIVED_HOLD_MS - 1000);
    expect(cycle).toBeLessThanOrEqual(100_000 + DEMO_ARRIVED_HOLD_MS + 1000);
  });
  it("時刻だけで位置が決まる", () => {
    const s = botPosition(bot, start, at(50), cycle);
    expect(s.traveled).toBeCloseTo(200, 0);
    expect(distanceMeters(s.position, offsetByMeters(dest, -200, 0))).toBeLessThan(2);
    expect(s.arrived).toBe(false);
    expect(botPosition(bot, start.getTime(), at(50).getTime(), cycle)).toEqual(s);
  });
  it("着いたら待って、最初から繰り返す", () => {
    const arrived = botPosition(bot, start, at(101), cycle);
    expect(arrived.arrived).toBe(true);
    expect(arrived.remaining).toBe(0);
    const again = botPosition(bot, start, new Date(start.getTime() + cycle + 10_000), cycle);
    expect(again.traveled).toBeCloseTo(40, 0);
    expect(again.arrived).toBe(false);
  });
  it("開始前は出発点", () => {
    expect(botPosition(bot, start, at(-30), cycle).traveled).toBe(0);
  });
});

describe("walkedDistance", () => {
  it("基準からの経過時間 × 速さ。範囲に収める", () => {
    expect(walkedDistance(100, 0, 10_000, 4, 1000)).toBe(140);
    expect(walkedDistance(100, 0, 1_000_000, 4, 1000)).toBe(1000);
    expect(walkedDistance(0, 5000, 0, 4, 1000)).toBe(0);
  });
});
