import { parseFriendQr } from "../ids";
import { buildEventLink, parseEventLink } from "../eventLink";

describe("eventLink", () => {
  it("作った招待リンクから ID を取り出せる", () => {
    expect(buildEventLink("abc123")).toBe("tiikikyousei://event/abc123");
    expect(parseEventLink(buildEventLink("abc_DEF-9"))).toBe("abc_DEF-9");
    expect(parseEventLink(" tiikikyousei://event/abc123/?x=1 ")).toBe("abc123");
  });
  it("ほかの QR は null", () => {
    expect(parseEventLink("tiikikyousei://friend/abc123")).toBeNull();
    expect(parseEventLink("https://example.com/event/abc")).toBeNull();
    expect(parseEventLink("tiikikyousei://event/")).toBeNull();
    expect(parseEventLink("tiikikyousei://event/a b")).toBeNull();
  });
  it("友達の QR とは取り違えない", () => {
    expect(parseFriendQr(buildEventLink("abc123"))).toBeNull();
  });
});
