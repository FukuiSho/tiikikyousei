import { fetchWalkingRoute, straightRoute } from "../routing";

const tokyo = { latitude: 35.6812, longitude: 139.7671 };
const gaien = { latitude: 35.68, longitude: 139.7576 };

/** 公開の目印（東京駅 → 皇居外苑）で確かめた OSRM の応答の形（座標は [経度, 緯度]） */
const osrmBody = {
  code: "Ok",
  routes: [
    {
      distance: 1118,
      duration: 894.4,
      geometry: {
        coordinates: [
          [139.767109, 35.681198],
          [139.767153, 35.681318],
          [139.7648, 35.68166],
          [139.759386, 35.682534],
          [139.757651, 35.6798],
        ],
      },
    },
  ],
};

const mockFetch = (impl: () => Promise<unknown>) => {
  const fn = jest.fn(impl);
  global.fetch = fn as unknown as typeof fetch;
  return fn;
};

const originalFetch = global.fetch;
let warn: jest.SpyInstance;

beforeEach(() => {
  warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  global.fetch = originalFetch;
  warn.mockRestore();
});

describe("fetchWalkingRoute", () => {
  it("OSRM の経路を緯度経度の並びにして返す。座標は小数 5 桁で送る", async () => {
    const fn = mockFetch(async () => ({ ok: true, json: async () => osrmBody }));
    const route = await fetchWalkingRoute(
      { latitude: 35.681236, longitude: 139.7671256 },
      { latitude: 35.6800049, longitude: 139.7576011 }
    );
    expect(fn.mock.calls[0]).toBeDefined();
    const url = String((fn.mock.calls[0] as unknown[])[0]);
    expect(url).toContain("/routed-foot/route/v1/driving/139.76713,35.68124;139.75760,35.68000");
    expect(url).toContain("overview=full&geometries=geojson");
    expect(route.source).toBe("osrm");
    expect(route.distance).toBe(1118);
    expect(route.duration).toBeCloseTo(894.4);
    expect(route.path[0]).toEqual({ latitude: 35.681198, longitude: 139.767109 });
    expect(route.path[route.path.length - 1]).toEqual({ latitude: 35.6798, longitude: 139.757651 });
  });

  it("通信できない・経路がないときは直線に切り替える", async () => {
    mockFetch(async () => {
      throw new Error("network");
    });
    const failed = await fetchWalkingRoute(tokyo, gaien);
    expect(failed.source).toBe("straight");
    expect(failed.path.length).toBeGreaterThan(2);

    mockFetch(async () => ({ ok: true, json: async () => ({ code: "NoRoute", routes: [] }) }));
    expect((await fetchWalkingRoute(tokyo, gaien)).source).toBe("straight");

    mockFetch(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    expect((await fetchWalkingRoute(tokyo, gaien)).source).toBe("straight");
  });
});

describe("straightRoute", () => {
  it("約 25m ごとに点を補い、所要時間は分速 80m", () => {
    const route = straightRoute(tokyo, gaien);
    expect(route.distance).toBeGreaterThan(850);
    expect(route.distance).toBeLessThan(900);
    expect(route.path.length).toBeGreaterThanOrEqual(35);
    expect(route.path[0]).toEqual(tokyo);
    expect(route.path[route.path.length - 1]).toEqual(gaien);
    expect(route.duration).toBeCloseTo((route.distance / 80) * 60);
  });
});
