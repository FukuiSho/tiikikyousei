import {
  distanceMeters,
  encodeGeohash,
  filterWithinRadius,
  formatDistance,
  geohashRanges,
  offsetByMeters,
  spreadOverlapping,
} from "../geo";

const tokyo = { latitude: 35.681236, longitude: 139.767125 };

describe("distanceMeters", () => {
  it("同じ点は 0m", () => {
    expect(distanceMeters(tokyo, tokyo)).toBeCloseTo(0, 5);
  });
  it("東京駅〜新宿駅はおよそ 6.2km", () => {
    const shinjuku = { latitude: 35.690921, longitude: 139.700258 };
    expect(distanceMeters(tokyo, shinjuku)).toBeGreaterThan(6000);
    expect(distanceMeters(tokyo, shinjuku)).toBeLessThan(6400);
  });
});

describe("offsetByMeters", () => {
  it("北に 100m・東に 100m ずらすと距離はおよそ 141m", () => {
    const moved = offsetByMeters(tokyo, 100, 100);
    expect(distanceMeters(tokyo, moved)).toBeGreaterThan(139);
    expect(distanceMeters(tokyo, moved)).toBeLessThan(143);
  });
});

describe("geohashRanges", () => {
  it("中心のジオハッシュはいずれかの範囲に入る", () => {
    const hash = encodeGeohash(tokyo);
    const ranges = geohashRanges(tokyo, 1000);
    expect(ranges.length).toBeGreaterThan(0);
    expect(ranges.some(([start, end]) => hash >= start && hash <= end)).toBe(true);
  });
  it("半径 1km 以内の点はどれも範囲に入る（境界の取りこぼしがない）", () => {
    const ranges = geohashRanges(tokyo, 1000);
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      const p = offsetByMeters(tokyo, 990 * Math.cos(rad), 990 * Math.sin(rad));
      const hash = encodeGeohash(p);
      expect(ranges.some(([start, end]) => hash >= start && hash <= end)).toBe(true);
    }
  });
});

describe("filterWithinRadius", () => {
  it("半径の外を除く", () => {
    const near = { ...offsetByMeters(tokyo, 500, 0), id: "near" };
    const far = { ...offsetByMeters(tokyo, 1500, 0), id: "far" };
    expect(filterWithinRadius([near, far], tokyo, 1000).map((p) => p.id)).toEqual(["near"]);
  });
});

describe("formatDistance", () => {
  it.each([
    [0.3, "1m"],
    [120.4, "120m"],
    [999, "999m"],
    [1234, "1.2km"],
    [15_000, "15km"],
    [-1, ""],
    [Number.NaN, ""],
  ])("%s → %s", (input, expected) => {
    expect(formatDistance(input)).toBe(expected);
  });
});

describe("spreadOverlapping", () => {
  it("離れた投稿はそのままの座標", () => {
    const a = { id: "a", ...tokyo };
    const b = { id: "b", ...offsetByMeters(tokyo, 200, 0) };
    const result = spreadOverlapping([a, b]);
    expect(result.get("a")).toEqual(tokyo);
    expect(distanceMeters(result.get("b")!, b)).toBeCloseTo(0, 5);
  });
  it("同じ場所の投稿は互いに離して配置し、入力順に左右されない", () => {
    const items = ["c", "a", "b"].map((id) => ({ id, ...tokyo }));
    const result = spreadOverlapping(items);
    const points = ["a", "b", "c"].map((id) => result.get(id)!);
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        expect(distanceMeters(points[i], points[j])).toBeGreaterThan(10);
      }
    }
    const again = spreadOverlapping([...items].reverse());
    expect(again.get("a")).toEqual(result.get("a"));
  });
});
