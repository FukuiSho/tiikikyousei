import { distanceMeters, offsetByMeters } from "../geo";
import {
  angleDiff,
  bearing,
  flatToPath,
  nextTurn,
  pathLength,
  pathToFlat,
  pointAlong,
  projectOnPath,
  simplifyPath,
  slicePath,
  turnLabel,
} from "../route";

const origin = { latitude: 35.681236, longitude: 139.767125 };
/** origin から北へ 300m、そこから東へ 200m の L 字の道（北から東へ = 右折） */
const corner = offsetByMeters(origin, 300, 0);
const end = offsetByMeters(origin, 300, 200);
const lPath = [origin, corner, end];

describe("bearing", () => {
  it("北・東・南・西", () => {
    expect(bearing(origin, offsetByMeters(origin, 100, 0))).toBeCloseTo(0, 0);
    expect(bearing(origin, offsetByMeters(origin, 0, 100))).toBeCloseTo(90, 0);
    expect(bearing(origin, offsetByMeters(origin, -100, 0))).toBeCloseTo(180, 0);
    expect(bearing(origin, offsetByMeters(origin, 0, -100))).toBeCloseTo(270, 0);
  });
  it("角度の差は -180〜180", () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(10, 350)).toBe(-20);
    expect(angleDiff(0, 180)).toBe(180);
  });
});

describe("pathLength / pointAlong", () => {
  it("L 字の道はおよそ 500m", () => {
    expect(pathLength(lPath)).toBeGreaterThan(495);
    expect(pathLength(lPath)).toBeLessThan(505);
    expect(pathLength([])).toBe(0);
    expect(pathLength([origin])).toBe(0);
  });
  it("途中の点と端", () => {
    expect(distanceMeters(pointAlong(lPath, 150), offsetByMeters(origin, 150, 0))).toBeLessThan(1);
    expect(distanceMeters(pointAlong(lPath, 400), offsetByMeters(origin, 300, 100))).toBeLessThan(1);
    expect(pointAlong(lPath, -10)).toEqual(origin);
    expect(pointAlong(lPath, 10_000)).toEqual(end);
  });
  it("残りの道だけを切り出す", () => {
    const rest = slicePath(lPath, 150);
    expect(rest).toHaveLength(3);
    expect(pathLength(rest)).toBeGreaterThan(345);
    expect(pathLength(rest)).toBeLessThan(355);
    expect(slicePath(lPath, 10_000)).toEqual([end]);
  });
});

describe("flatToPath / pathToFlat", () => {
  it("行き来できて、小数 5 桁に丸める", () => {
    const flat = pathToFlat([{ latitude: 35.6812345, longitude: 139.7671256 }]);
    expect(flat).toEqual([35.68123, 139.76713]);
    expect(flatToPath([35, 139, 36, 140])).toEqual([
      { latitude: 35, longitude: 139 },
      { latitude: 36, longitude: 140 },
    ]);
    // 奇数個の末尾は捨てる
    expect(flatToPath([35, 139, 36])).toHaveLength(1);
  });
});

describe("projectOnPath", () => {
  it("経路の横 30m の点は、進んだ距離と離れ具合が分かる", () => {
    const p = offsetByMeters(origin, 100, 30);
    const r = projectOnPath(lPath, p);
    expect(r.along).toBeGreaterThan(98);
    expect(r.along).toBeLessThan(102);
    expect(r.offset).toBeGreaterThan(29);
    expect(r.offset).toBeLessThan(31);
  });
  it("経路の上なら離れ具合は 0 に近い", () => {
    const r = projectOnPath(lPath, offsetByMeters(origin, 300, 50));
    expect(r.offset).toBeLessThan(1);
    expect(r.along).toBeGreaterThan(348);
    expect(r.along).toBeLessThan(352);
  });
});

describe("simplifyPath", () => {
  it("直線上の細かい点は両端だけになる", () => {
    const dense = Array.from({ length: 50 }, (_, i) => offsetByMeters(origin, i * 10, 0));
    expect(simplifyPath(dense)).toHaveLength(2);
  });
  it("曲がり角は残す", () => {
    const dense = [
      ...Array.from({ length: 30 }, (_, i) => offsetByMeters(origin, i * 10, 0)),
      ...Array.from({ length: 20 }, (_, i) => offsetByMeters(origin, 300, i * 10)),
    ];
    const simple = simplifyPath(dense);
    expect(simple.length).toBe(3);
    expect(distanceMeters(simple[1], corner)).toBeLessThan(1);
  });
  it("ジグザグの長い経路も 200 点以下にする", () => {
    const zigzag = Array.from({ length: 1500 }, (_, i) => offsetByMeters(origin, i * 3, i % 2 === 0 ? 0 : 8));
    const simple = simplifyPath(zigzag, 200);
    expect(simple.length).toBeLessThanOrEqual(200);
    expect(simple[0]).toEqual(zigzag[0]);
    expect(simple[simple.length - 1]).toEqual(zigzag[zigzag.length - 1]);
  });
});

describe("nextTurn / turnLabel", () => {
  it("曲がり角の手前では、右折とその距離", () => {
    const turn = nextTurn(lPath, 180);
    expect(turn.direction).toBe("right");
    expect(turn.distance).toBeGreaterThan(115);
    expect(turn.distance).toBeLessThan(125);
    expect(turnLabel(turn)).toBe("120m先を右へ");
  });
  it("左折も分かる", () => {
    const left = [origin, corner, offsetByMeters(origin, 300, -200)];
    expect(nextTurn(left, 0).direction).toBe("left");
  });
  it("曲がり角を過ぎたら目的地を案内する", () => {
    const turn = nextTurn(lPath, 320);
    expect(turn.direction).toBe("arrive");
    expect(turnLabel(turn)).toBe("180m先が目的地");
    expect(turnLabel(nextTurn(lPath, 470))).toBe("まもなく到着");
  });
  it("ゆるい曲がり（40° 未満）は曲がり角とみなさない", () => {
    const gentle = [origin, corner, offsetByMeters(corner, 200, 60)];
    expect(nextTurn(gentle, 0).direction).toBe("arrive");
  });
  it("すぐ先の曲がり角", () => {
    expect(turnLabel({ direction: "left", distance: 6 })).toBe("この先を左へ");
    expect(turnLabel({ direction: "right", distance: 1234 })).toBe("1.2km先を右へ");
  });
});
