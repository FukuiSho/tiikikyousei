import { dayKey, groupByDay, monthGrid, shiftMonth } from "../calendar";
import { formatAreaName } from "../area";
import { describeEventTiming, eventStatus, formatEventSchedule } from "../eventStatus";
import { distanceMeters } from "../geo";
import { buildFriendQr, myIdFromUid, normalizeMyId, otherMember, pairId, parseFriendQr } from "../ids";
import type { Shake } from "../models";
import { fuzzLocation, spreadOverlapping } from "../privacy";
import { profileTier } from "../profileTier";
import { isShakeSample, matchShakes } from "../shake";
import { matchesTagQuery, matchesTextQuery, normalizeTag, parseTagQuery, topTags } from "../tags";

describe("ids", () => {
  it("マイID は uid の先頭 8 文字", () => {
    expect(myIdFromUid("X3fahDpXh9YE2oqAE8ujqMKyFRw2")).toBe("X3fahDpX");
  });
  it("マイID の入力を検査する", () => {
    expect(normalizeMyId("  X3fahDpX ")).toBe("X3fahDpX");
    expect(normalizeMyId("X3fah")).toBeNull();
    expect(normalizeMyId("X3fah-pX")).toBeNull();
  });
  it("組み合わせの ID は順番に関係なく同じ", () => {
    expect(pairId("bob", "alice")).toBe("alice_bob");
    expect(pairId("alice", "bob")).toBe("alice_bob");
  });
  it("相手の uid を取り出す", () => {
    expect(otherMember(["alice", "bob"], "alice")).toBe("bob");
    expect(otherMember(["alice", "bob"], "bob")).toBe("alice");
  });
  it("QR コードの中身を作って読める", () => {
    expect(parseFriendQr(buildFriendQr("abc123"))).toBe("abc123");
    expect(parseFriendQr("https://example.com")).toBeNull();
    expect(parseFriendQr("tiikikyousei://friend/../x")).toBeNull();
  });
});

describe("fuzzLocation", () => {
  const base = { latitude: 35.6849, longitude: 139.6954 };
  it("ぼかした位置は元の位置から 150m のマスの半分の対角線以内", () => {
    const fuzzed = fuzzLocation(base);
    expect(distanceMeters(base, fuzzed)).toBeLessThanOrEqual(110);
  });
  it("同じマスの中の近い 2 点は同じ点になる", () => {
    const a = fuzzLocation(base);
    const cellCenter = a;
    const b = fuzzLocation({ latitude: cellCenter.latitude + 0.0001, longitude: cellCenter.longitude + 0.0001 });
    expect(b).toEqual(a);
  });
  it("重なったピンは少しずらす（先頭はそのまま）", () => {
    const p = fuzzLocation(base);
    const spread = spreadOverlapping([p, p, p]);
    expect(spread[0]).toEqual(p);
    expect(spread[1]).not.toEqual(p);
    expect(distanceMeters(p, spread[1])).toBeLessThan(40);
    expect(distanceMeters(spread[1], spread[2])).toBeGreaterThan(1);
  });
});

describe("profileTier", () => {
  it("回数でひとこと → タグ → 限定プロフィールと増える", () => {
    expect(profileTier(0)).toMatchObject({ oneMessage: false, tags: false, closed: false, remainingToNext: 1 });
    expect(profileTier(1)).toMatchObject({ oneMessage: true, tags: false, closed: false, remainingToNext: 2 });
    expect(profileTier(3)).toMatchObject({ oneMessage: true, tags: true, closed: false, remainingToNext: 2, nextLabel: "限定プロフィール" });
    expect(profileTier(5)).toMatchObject({ oneMessage: true, tags: true, closed: true, remainingToNext: null });
  });
  it("友達ならすべて見える", () => {
    expect(profileTier(0, true)).toMatchObject({ oneMessage: true, tags: true, closed: true });
  });
});

describe("eventStatus", () => {
  const event = { startAt: new Date(2026, 5, 20, 14, 0), endAt: new Date(2026, 5, 20, 16, 0) };
  it("開始前・開催中・終了", () => {
    expect(eventStatus(event, new Date(2026, 5, 20, 13, 59))).toBe("upcoming");
    expect(eventStatus(event, new Date(2026, 5, 20, 14, 0))).toBe("live");
    expect(eventStatus(event, new Date(2026, 5, 20, 16, 0))).toBe("live");
    expect(eventStatus(event, new Date(2026, 5, 20, 16, 1))).toBe("ended");
  });
  it("日程の表示", () => {
    expect(formatEventSchedule(event.startAt, event.endAt)).toBe("6/20(土) 14:00〜16:00");
    expect(formatEventSchedule(new Date(2026, 5, 20, 22, 0), new Date(2026, 5, 21, 1, 30))).toBe(
      "6/20(土) 22:00〜6/21(日) 1:30"
    );
  });
  it("残り時間の表示", () => {
    expect(describeEventTiming(event, new Date(2026, 5, 20, 13, 30))).toBe("あと30分");
    expect(describeEventTiming(event, new Date(2026, 5, 20, 11, 0))).toBe("あと3時間");
    expect(describeEventTiming(event, new Date(2026, 5, 18, 14, 0))).toBe("あと2日");
    expect(describeEventTiming(event, new Date(2026, 5, 20, 15, 0))).toBe("開催中");
  });
});

describe("shake", () => {
  const me: Shake = { uid: "me", name: "わたし", latitude: 35.6849, longitude: 139.6954, atMs: 1_000_000 };
  const at = (uid: string, dLat: number, dt: number): Shake => ({
    uid,
    name: uid,
    latitude: me.latitude + dLat,
    longitude: me.longitude,
    atMs: me.atMs + dt,
  });
  it("強く振ったときだけ反応する", () => {
    expect(isShakeSample({ x: 0, y: 0, z: 1 })).toBe(false);
    expect(isShakeSample({ x: 2, y: 1.5, z: 1 })).toBe(true);
  });
  it("同じ時間帯に近くで振った人だけを近い順に選ぶ", () => {
    const result = matchShakes(me, [
      at("far", 0.01, 0),
      at("late", 0, 61_000),
      at("near2", 0.0005, 10_000),
      at("near1", 0.0001, -5_000),
      at("me", 0, 0),
      at("blocked", 0, 0),
    ], { blocked: new Set(["blocked"]) });
    expect(result.map((s) => s.uid)).toEqual(["near1", "near2"]);
  });
});

describe("tags", () => {
  it("タグをそろえる", () => {
    expect(normalizeTag(" #ＡＢＣ ")).toBe("abc");
    expect(parseTagQuery("カラオケ　趣味,カラオケ")).toEqual(["カラオケ", "趣味"]);
  });
  it("部分一致で探す", () => {
    expect(matchesTagQuery(["ひとりカラオケ", "散歩"], ["カラオケ"])).toBe(true);
    expect(matchesTagQuery(["散歩"], ["カラオケ"])).toBe(false);
    expect(matchesTagQuery(["散歩"], [])).toBe(false);
    expect(matchesTextQuery("週末にカラオケ行きたい", ["カラオケ"])).toBe(true);
  });
  it("多いタグから数える", () => {
    expect(topTags([["散歩", "カラオケ"], ["カラオケ"], ["読書", "散歩", "カラオケ"]], 2)).toEqual([
      { tag: "カラオケ", count: 3 },
      { tag: "散歩", count: 2 },
    ]);
  });
});

describe("calendar", () => {
  it("2026年6月は月曜はじまりなので先頭に空白が 1 つ", () => {
    const grid = monthGrid(2026, 5);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBeNull();
    expect(grid[1]?.getDate()).toBe(1);
    expect(grid.filter(Boolean)).toHaveLength(30);
  });
  it("日ごとにまとめる", () => {
    const items = [
      { id: "a", at: new Date(2026, 5, 1, 9) },
      { id: "b", at: new Date(2026, 5, 1, 18) },
      { id: "c", at: new Date(2026, 5, 2, 9) },
      { id: "d", at: null },
    ];
    const groups = groupByDay(items, (i) => i.at);
    expect(groups.get("2026-06-01")?.map((i) => i.id)).toEqual(["b", "a"]);
    expect(groups.get(dayKey(new Date(2026, 5, 2)))?.map((i) => i.id)).toEqual(["c"]);
    expect(groups.size).toBe(2);
  });
  it("月をまたいで前後へ動く", () => {
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
  });
});

describe("formatAreaName", () => {
  it("都道府県・市・区をつなげる", () => {
    expect(formatAreaName({ region: "大阪府", city: "大阪市", district: "北区" })).toBe("大阪府大阪市北区");
    expect(formatAreaName({ region: "東京都", city: "渋谷区", district: "渋谷区" })).toBe("東京都渋谷区");
    expect(formatAreaName({ region: "大阪府", subregion: "大阪市", city: "大阪市北区" })).toBe("大阪府大阪市北区");
    expect(formatAreaName(null)).toBeNull();
  });
});
