import { toEvent, toEventDemo } from "../mappers";

const base = {
  organizerId: "alice",
  organizerName: "ありす",
  title: "集合",
  lat: 35.68,
  lng: 139.69,
  startAt: new Date(2026, 11, 14, 14, 0),
  endAt: new Date(2026, 11, 14, 16, 0),
};

describe("イベントのデモ情報の変換", () => {
  it("ふつうのイベントは demo が null", () => {
    expect(toEvent("e1", base)?.demo).toBeNull();
  });

  it("デモ参加者を読み取り、形の崩れた人だけ除く", () => {
    const startedAt = new Date(2026, 11, 14, 14, 1);
    const demo = toEventDemo({
      startedAt,
      bots: [
        { name: "さくら（デモ）", path: [35.68, 139.69, 35.681, 139.691], speed: 4 },
        { name: "", path: [35.68, 139.69, 35.681, 139.691], speed: 4 },
        { name: "はると（デモ）", path: [35.68, 139.69, 35.681], speed: 4 },
        { name: "ゆい（デモ）", path: [35.68, 139.69, 35.681, 139.691], speed: 0 },
        "こわれたデータ",
      ],
    });
    expect(demo).toEqual({
      startedAt,
      bots: [{ name: "さくら（デモ）", path: [35.68, 139.69, 35.681, 139.691], speed: 4 }],
    });
    expect(toEvent("e1", { ...base, demo })?.demo?.bots).toHaveLength(1);
  });

  it("開始時刻がまだなくても（書き込み直後）読める", () => {
    expect(toEventDemo({ bots: [] })).toEqual({ startedAt: null, bots: [] });
    expect(toEventDemo("x")).toBeNull();
  });
});
