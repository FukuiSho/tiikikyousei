import {
  ALL_DOTS_METERS_PER_POINT,
  bubbleRect,
  comparePriority,
  DeclutterItem,
  estimateTextWidth,
  pickFullMarkers,
  projectToScreen,
  rectsOverlap,
  sameScale,
  scaleFromRegion,
} from "../mapDeclutter";

const center = { latitude: 35.681236, longitude: 139.767125 };
const WIDTH = 390;
/** 地図アプリの最初の表示（経度 0.014 度 ≒ 1.3km を幅 390pt に） */
const nearScale = scaleFromRegion({ ...center, latitudeDelta: 0.014, longitudeDelta: 0.014 }, WIDTH)!;

/** 中心から東へ dx ポイント、北へ dy ポイントの位置 */
const at = (dxPt: number, dyPt: number) => ({
  latitude: center.latitude + dyPt / nearScale.pointsPerDegree / (1 / Math.cos((center.latitude * Math.PI) / 180)),
  longitude: center.longitude + dxPt / nearScale.pointsPerDegree,
});

const item = (id: string, pos: { latitude: number; longitude: number }, extra: Partial<DeclutterItem> = {}): DeclutterItem => ({
  id,
  ...pos,
  width: 120,
  height: 60,
  isMine: false,
  reactions: 0,
  createdAtMs: 0,
  ...extra,
});

describe("scaleFromRegion", () => {
  it("経度の幅と地図ビューの幅から縮尺を求める", () => {
    expect(nearScale.pointsPerDegree).toBeCloseTo(WIDTH / 0.014);
    // 東京で 0.014 度 ≒ 1263m を 390pt → 約 3.2m/pt
    expect(nearScale.metersPerPoint).toBeGreaterThan(3);
    expect(nearScale.metersPerPoint).toBeLessThan(3.5);
  });

  it("おかしな値なら null", () => {
    expect(scaleFromRegion({ ...center, latitudeDelta: 0, longitudeDelta: 0 }, WIDTH)).toBeNull();
    expect(scaleFromRegion({ ...center, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 0)).toBeNull();
  });
});

describe("sameScale", () => {
  it("少しの違いは同じとみなし、ズームしたら違うとみなす", () => {
    const slightly = scaleFromRegion({ ...center, latitudeDelta: 0.014, longitudeDelta: 0.0142 }, WIDTH);
    const zoomed = scaleFromRegion({ ...center, latitudeDelta: 0.007, longitudeDelta: 0.007 }, WIDTH);
    expect(sameScale(nearScale, slightly)).toBe(true);
    expect(sameScale(nearScale, zoomed)).toBe(false);
    expect(sameScale(null, null)).toBe(true);
    expect(sameScale(null, nearScale)).toBe(false);
  });
});

describe("projectToScreen", () => {
  it("東は右（x が増える）、北は上（y が減る）", () => {
    const origin = projectToScreen(center, nearScale);
    const east = projectToScreen(at(50, 0), nearScale);
    const north = projectToScreen(at(0, 50), nearScale);
    expect(east.x - origin.x).toBeCloseTo(50, 0);
    expect(north.y - origin.y).toBeCloseTo(-50, 0);
  });

  it("平行移動しても位置の差は変わらない（縮尺だけで決まる）", () => {
    const a = projectToScreen(at(0, 0), nearScale);
    const b = projectToScreen(at(30, -20), nearScale);
    const moved = scaleFromRegion({ latitude: center.latitude + 0.002, longitude: center.longitude + 0.003, latitudeDelta: 0.014, longitudeDelta: 0.014 }, WIDTH)!;
    const a2 = projectToScreen(at(0, 0), moved);
    const b2 = projectToScreen(at(30, -20), moved);
    expect(b2.x - a2.x).toBeCloseTo(b.x - a.x, 6);
    expect(b2.y - a2.y).toBeCloseTo(b.y - a.y, 6);
  });
});

describe("bubbleRect / rectsOverlap", () => {
  it("座標が吹き出しの下端の中央にくる", () => {
    const it1 = item("a", center, { width: 100, height: 40 });
    const { x, y } = projectToScreen(center, nearScale);
    const r = bubbleRect(it1, nearScale);
    expect(r.left).toBeCloseTo(x - 50);
    expect(r.right).toBeCloseTo(x + 50);
    expect(r.bottom).toBeCloseTo(y);
    expect(r.top).toBeCloseTo(y - 40);
  });

  it("接しているだけでは重ならず、すき間を指定すると重なる", () => {
    const a = { left: 0, top: 0, right: 10, bottom: 10 };
    const b = { left: 10, top: 0, right: 20, bottom: 10 };
    expect(rectsOverlap(a, b)).toBe(false);
    expect(rectsOverlap(a, b, 2)).toBe(true);
    expect(rectsOverlap(a, { left: 5, top: 5, right: 15, bottom: 15 })).toBe(true);
  });
});

describe("comparePriority", () => {
  it("自分の投稿 > リアクションが多い > 新しい > id の順", () => {
    const list = [
      item("old", center, { createdAtMs: 1 }),
      item("popular", center, { reactions: 5 }),
      item("new", center, { createdAtMs: 10 }),
      item("mine", center, { isMine: true }),
      item("a-same", center, { createdAtMs: 1 }),
    ].sort(comparePriority);
    expect(list.map((i) => i.id)).toEqual(["mine", "popular", "new", "a-same", "old"]);
  });
});

describe("pickFullMarkers", () => {
  it("離れていればすべて吹き出し", () => {
    const items = [item("a", at(-150, 0)), item("b", at(150, 0)), item("c", at(0, 200))];
    expect([...pickFullMarkers(items, nearScale)].sort()).toEqual(["a", "b", "c"]);
  });

  it("重なるものは優先度の高いほうだけを吹き出しにする", () => {
    const items = [
      item("other", at(20, 10), { reactions: 9, createdAtMs: 99 }),
      item("mine", at(0, 0), { isMine: true }),
      item("far", at(0, 300)),
    ];
    const full = pickFullMarkers(items, nearScale);
    expect(full.has("mine")).toBe(true);
    expect(full.has("other")).toBe(false);
    expect(full.has("far")).toBe(true);
  });

  it("自分の投稿どうしでは、リアクション → 新しさの順", () => {
    const items = [
      item("mine-old", at(0, 0), { isMine: true, createdAtMs: 1 }),
      item("mine-new", at(10, 0), { isMine: true, createdAtMs: 2 }),
    ];
    expect([...pickFullMarkers(items, nearScale)]).toEqual(["mine-new"]);
  });

  it("縦に積み重なる位置でも、吹き出しの高さぶん離れていれば両方出す", () => {
    const items = [item("low", at(0, 0)), item("high", at(0, 70))];
    expect(pickFullMarkers(items, nearScale).size).toBe(2);
    const close = [item("low", at(0, 0)), item("high", at(0, 40))];
    expect(pickFullMarkers(close, nearScale).size).toBe(1);
  });

  it("ズームインすると重なりがほどけて吹き出しが増える", () => {
    const items = [item("a", at(0, 0)), item("b", at(60, 0))];
    expect(pickFullMarkers(items, nearScale).size).toBe(1);
    const zoomIn = scaleFromRegion({ ...center, latitudeDelta: 0.005, longitudeDelta: 0.005 }, WIDTH);
    expect(pickFullMarkers(items, zoomIn).size).toBe(2);
  });

  it("かなり引いた縮尺や縮尺不明のときは、すべて点", () => {
    const items = [item("a", at(-150, 0)), item("b", at(150, 0))];
    const wide = scaleFromRegion({ ...center, latitudeDelta: 0.2, longitudeDelta: 0.2 }, WIDTH)!;
    expect(wide.metersPerPoint).toBeGreaterThan(ALL_DOTS_METERS_PER_POINT);
    expect(pickFullMarkers(items, wide).size).toBe(0);
    expect(pickFullMarkers(items, null).size).toBe(0);
  });

  it("入力の並び順に結果が左右されない", () => {
    const items = [item("x", at(0, 0)), item("y", at(10, 0)), item("z", at(-10, 0))];
    const a = [...pickFullMarkers(items, nearScale)];
    const b = [...pickFullMarkers([...items].reverse(), nearScale)];
    expect(a).toEqual(b);
  });
});

describe("estimateTextWidth", () => {
  it("全角は文字の大きさ、半角はその約半分", () => {
    expect(estimateTextWidth("あいう", 14)).toBeCloseTo(42);
    expect(estimateTextWidth("abcd", 10)).toBeCloseTo(22.4);
    expect(estimateTextWidth("", 14)).toBe(0);
  });
});
