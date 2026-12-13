import {
  countChars,
  parseTags,
  validateDisplayName,
  validateOneMessage,
  validatePostText,
  validateReplyText,
} from "../validation";

describe("validatePostText", () => {
  it("空や空白だけはエラー", () => {
    expect(validatePostText("")).toBe("投稿内容を入力してください");
    expect(validatePostText("  \n ")).toBe("投稿内容を入力してください");
  });
  it("300 文字までは通し、超えたらエラー", () => {
    expect(validatePostText("あ".repeat(300))).toBeNull();
    expect(validatePostText("あ".repeat(301))).toBe("投稿内容は300文字以内で入力してください");
  });
  it("絵文字は 1 文字として数える", () => {
    expect(countChars("😀😀")).toBe(2);
    expect(validatePostText("😀".repeat(300))).toBeNull();
  });
});

describe("その他の入力チェック", () => {
  it("返信は 200 文字まで", () => {
    expect(validateReplyText("a".repeat(200))).toBeNull();
    expect(validateReplyText("a".repeat(201))).not.toBeNull();
  });
  it("ニックネームは必須で 20 文字まで", () => {
    expect(validateDisplayName(" ")).toBe("ニックネームを入力してください");
    expect(validateDisplayName("たろう")).toBeNull();
    expect(validateDisplayName("あ".repeat(21))).not.toBeNull();
  });
  it("ひとことは空でもよい", () => {
    expect(validateOneMessage("")).toBeNull();
    expect(validateOneMessage("あ".repeat(51))).not.toBeNull();
  });
});

describe("parseTags", () => {
  it("区切り文字・# ・重複を処理する", () => {
    expect(parseTags("#料理, 散歩　カフェ、料理 ＃読書")).toEqual(["料理", "散歩", "カフェ", "読書"]);
  });
  it("10 個まで、各 15 文字まで", () => {
    const many = Array.from({ length: 12 }, (_, i) => `t${i}`).join(",");
    expect(parseTags(many)).toHaveLength(10);
    expect(parseTags("あ".repeat(20))[0]).toHaveLength(15);
  });
  it("空入力は空配列", () => {
    expect(parseTags("  ,, ")).toEqual([]);
  });
});
