import {
  isReactionType,
  myReaction,
  summarizeReactions,
  toggleReaction,
  totalReactions,
} from "../reactions";

describe("summarizeReactions", () => {
  it("種類ごとに数え、定義順に並べる", () => {
    expect(summarizeReactions({ u1: "3", u2: "1", u3: "3" })).toEqual([
      { type: "1", count: 1 },
      { type: "3", count: 2 },
    ]);
  });
  it("不正な種類とブロック中のユーザーを除く", () => {
    expect(
      summarizeReactions({ u1: "1", u2: "😀", u3: "2" }, new Set(["u3"]))
    ).toEqual([{ type: "1", count: 1 }]);
  });
  it("空・undefined は空配列", () => {
    expect(summarizeReactions(undefined)).toEqual([]);
    expect(summarizeReactions({})).toEqual([]);
  });
});

describe("totalReactions / myReaction", () => {
  it("合計を数える", () => {
    expect(totalReactions({ a: "1", b: "2", c: "x" })).toBe(2);
  });
  it("自分のリアクションを返す", () => {
    expect(myReaction({ me: "4" }, "me")).toBe("4");
    expect(myReaction({ me: "bad" }, "me")).toBeNull();
    expect(myReaction({}, "me")).toBeNull();
  });
});

describe("toggleReaction", () => {
  it("同じものは取り消し、違うものは付け替え", () => {
    expect(toggleReaction("1", "1")).toBeNull();
    expect(toggleReaction("1", "2")).toBe("2");
    expect(toggleReaction(null, "5")).toBe("5");
  });
});

describe("isReactionType", () => {
  it("1〜6 だけを受け付ける", () => {
    expect(isReactionType("6")).toBe(true);
    expect(isReactionType("7")).toBe(false);
    expect(isReactionType(1)).toBe(false);
  });
});
