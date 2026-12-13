import { byNewest, byOldest, normalizeReactions, toPost, toProfile, toSettings } from "../mappers";

const ts = (ms: number) => ({ toDate: () => new Date(ms) });

describe("normalizeReactions", () => {
  it("新形式はそのまま、不正な種類は除く", () => {
    expect(normalizeReactions({ u1: "1", u2: "9" })).toEqual({ u1: "1" });
  });
  it("旧形式 {種類: {userIds}} を変換する", () => {
    expect(normalizeReactions({ "2": { count: 2, userIds: ["a", "b"] } })).toEqual({ a: "2", b: "2" });
  });
  it("オブジェクト以外は空", () => {
    expect(normalizeReactions(null)).toEqual({});
    expect(normalizeReactions("x")).toEqual({});
  });
});

describe("toPost", () => {
  it("新形式を読む", () => {
    const post = toPost("p1", {
      authorId: "alice",
      authorName: "ありす",
      text: "こんにちは",
      lat: 35,
      lng: 139,
      createdAt: ts(1000),
      reactions: { bob: "1" },
    });
    expect(post).toMatchObject({
      id: "p1",
      authorName: "ありす",
      latitude: 35,
      longitude: 139,
      imageURL: null,
      reactions: { bob: "1" },
    });
    expect(post?.createdAt?.getTime()).toBe(1000);
  });

  it("旧形式（coordinates・userID・timestamp・photoURL）も読む", () => {
    const post = toPost("p2", {
      userID: "user-123456789",
      text: "旧投稿",
      coordinates: { latitude: 34, longitude: 135 },
      timestamp: ts(2000),
      photoURL: "https://example.com/a.jpg",
      parentPostID: null,
    });
    expect(post).toMatchObject({
      authorId: "user-123456789",
      authorName: "User-456789",
      latitude: 34,
      longitude: 135,
      imageURL: "https://example.com/a.jpg",
    });
  });

  it("座標がないもの・旧形式の返信は null", () => {
    expect(toPost("x", { text: "a" })).toBeNull();
    expect(toPost("y", { lat: 1, lng: 2, parentPostID: "p1" })).toBeNull();
  });
});

describe("toProfile / toSettings", () => {
  it("欠けた項目は既定値で埋める", () => {
    const profile = toProfile("u1", { displayName: "たろう", tags: ["a", 1] });
    expect(profile).toMatchObject({ uid: "u1", displayName: "たろう", tags: ["a"], iconURL: null, worries: "" });
  });
  it("設定がなければすれ違いは OFF・ブロックなし", () => {
    expect(toSettings(undefined)).toEqual({ encounterEnabled: false, blockedUserIds: [] });
    expect(toSettings({ encounterEnabled: false, blockedUserIds: ["x", 2] })).toEqual({
      encounterEnabled: false,
      blockedUserIds: ["x"],
    });
  });
});

describe("並び順", () => {
  const items = [
    { id: "a", createdAt: new Date(2000) },
    { id: "b", createdAt: null },
    { id: "c", createdAt: new Date(3000) },
  ];
  it("新しい順は日時なしが最後", () => {
    expect([...items].sort(byNewest).map((i) => i.id)).toEqual(["c", "a", "b"]);
  });
  it("古い順は日時なし（送信直後）が最後", () => {
    expect([...items].sort(byOldest).map((i) => i.id)).toEqual(["a", "c", "b"]);
  });
});
