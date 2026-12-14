/**
 * 友達・ふるふる・イベント・思い出・限定プロフィールのセキュリティルールのテスト。
 * 実行: npm run test:rules
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { readFileSync } from "fs";
import { join } from "path";

let env: RulesTestEnvironment;

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const alice = () => as("alice");
const bob = () => as("bob");
const carol = () => as("carol");

const seed = async (path: string, data: Record<string, unknown>) => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), path), data);
  });
};

const minutesFromNow = (m: number) => Timestamp.fromMillis(Date.now() + m * 60_000);

/** 申請・応募・イベントの名前はプロフィールの名前と一致する必要がある */
const seedProfiles = async () => {
  await seed("users/alice", { displayName: "ありす" });
  await seed("users/bob", { displayName: "ぼぶ" });
  await seed("users/carol", { displayName: "きゃろる" });
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-tiikikyousei-social",
    firestore: { rules: readFileSync(join(__dirname, "../../firestore.rules"), "utf8") },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe("マイID", () => {
  const profile = (myId: unknown) => ({
    myId,
    displayName: "ありす",
    tags: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  it("uid の先頭 8 文字なら保存できる", async () => {
    await assertSucceeds(setDoc(doc(as("aliceUid12345"), "users/aliceUid12345"), profile("aliceUid")));
  });

  it("他人の uid のマイID や形式違いは拒否", async () => {
    await assertFails(setDoc(doc(as("aliceUid12345"), "users/aliceUid12345"), profile("bobUid12")));
    await assertFails(setDoc(doc(as("aliceUid12345"), "users/aliceUid12345"), profile("alice")));
    await assertFails(setDoc(doc(as("aliceUid12345"), "users/aliceUid12345"), profile("alice.*.")));
  });

  it("マイID で人を探せる", async () => {
    await seed("users/aliceUid12345", { myId: "aliceUid", displayName: "ありす" });
    await assertSucceeds(getDocs(query(collection(bob(), "users"), where("myId", "==", "aliceUid"), limit(5))));
  });
});

describe("限定プロフィール", () => {
  const closed = () => ({ text: "限定の自己紹介", updatedAt: serverTimestamp() });

  it("本人は書けて読める。他人は書けない", async () => {
    await assertSucceeds(setDoc(doc(alice(), "users/alice/closed/profile"), closed()));
    await assertSucceeds(getDoc(doc(alice(), "users/alice/closed/profile")));
    await assertFails(setDoc(doc(bob(), "users/alice/closed/profile"), closed()));
    await assertFails(setDoc(doc(alice(), "users/alice/closed/other"), closed()));
  });

  it("本人の端末で 5 回以上すれ違った人だけが読める", async () => {
    await seed("users/alice/closed/profile", { text: "秘密", updatedAt: Timestamp.now() });
    await assertFails(getDoc(doc(bob(), "users/alice/closed/profile")));
    await seed("users/alice/encounters/bob", { count: 4, firstAt: Timestamp.now(), lastAt: Timestamp.now() });
    await assertFails(getDoc(doc(bob(), "users/alice/closed/profile")));
    await seed("users/alice/encounters/bob", { count: 5, firstAt: Timestamp.now(), lastAt: Timestamp.now() });
    await assertSucceeds(getDoc(doc(bob(), "users/alice/closed/profile")));
  });

  it("自分の側の記録だけ増やしても読めない", async () => {
    await seed("users/alice/closed/profile", { text: "秘密", updatedAt: Timestamp.now() });
    await seed("users/bob/encounters/alice", { count: 99, firstAt: Timestamp.now(), lastAt: Timestamp.now() });
    await assertFails(getDoc(doc(bob(), "users/alice/closed/profile")));
  });

  it("友達なら読める", async () => {
    await seed("users/alice/closed/profile", { text: "秘密", updatedAt: Timestamp.now() });
    await seed("friendships/alice_bob", { users: ["alice", "bob"], via: "request", createdAt: Timestamp.now() });
    await assertSucceeds(getDoc(doc(bob(), "users/alice/closed/profile")));
    await assertFails(getDoc(doc(carol(), "users/alice/closed/profile")));
  });
});

describe("友達申請", () => {
  const request = (from: string, to: string, extra: Record<string, unknown> = {}) => ({
    from,
    to,
    fromName: "ありす",
    createdAt: serverTimestamp(),
    ...extra,
  });

  it("自分から相手への申請を作れる", async () => {
    await seedProfiles();
    await assertSucceeds(setDoc(doc(alice(), "friendRequests/alice_bob"), request("alice", "bob")));
  });

  it("申請に載せる名前はプロフィールの名前と同じでなければならない", async () => {
    await seedProfiles();
    await assertFails(setDoc(doc(alice(), "friendRequests/alice_bob"), request("alice", "bob", { fromName: "運営" })));
  });

  it("なりすまし・ID の不一致・自分宛ては拒否", async () => {
    await seedProfiles();
    await assertFails(setDoc(doc(carol(), "friendRequests/alice_bob"), request("alice", "bob")));
    await assertFails(setDoc(doc(alice(), "friendRequests/alice_carol"), request("alice", "bob")));
    await assertFails(setDoc(doc(alice(), "friendRequests/alice_alice"), request("alice", "alice")));
    await assertFails(setDoc(doc(alice(), "friendRequests/alice_bob"), request("alice", "bob", { extra: 1 })));
  });

  it("送った人と受け取った人だけが読めて消せる", async () => {
    await seed("friendRequests/alice_bob", { from: "alice", to: "bob", fromName: "ありす", createdAt: Timestamp.now() });
    await assertSucceeds(getDocs(query(collection(bob(), "friendRequests"), where("to", "==", "bob"))));
    await assertSucceeds(getDocs(query(collection(alice(), "friendRequests"), where("from", "==", "alice"))));
    await assertFails(getDocs(query(collection(carol(), "friendRequests"), where("to", "==", "bob"))));
    await assertFails(getDoc(doc(carol(), "friendRequests/alice_bob")));
    await assertFails(deleteDoc(doc(carol(), "friendRequests/alice_bob")));
    await assertSucceeds(deleteDoc(doc(bob(), "friendRequests/alice_bob")));
  });

  it("まだない申請も自分に関係する ID なら確かめられる", async () => {
    await assertSucceeds(getDoc(doc(alice(), "friendRequests/bob_alice")));
    await assertFails(getDoc(doc(alice(), "friendRequests/bob_carol")));
  });
});

describe("友達", () => {
  const friendship = (users: string[], via = "request") => ({ users, via, createdAt: serverTimestamp() });

  it("相手から申請が届いていれば承認して友達になれる", async () => {
    await seed("friendRequests/alice_bob", { from: "alice", to: "bob", fromName: "ありす", createdAt: Timestamp.now() });
    await assertSucceeds(setDoc(doc(bob(), "friendships/alice_bob"), friendship(["alice", "bob"])));
  });

  it("申請がない・自分の申請だけ・並びや ID が違うときは拒否", async () => {
    await assertFails(setDoc(doc(bob(), "friendships/alice_bob"), friendship(["alice", "bob"])));
    await seed("friendRequests/bob_alice", { from: "bob", to: "alice", fromName: "ぼぶ", createdAt: Timestamp.now() });
    // 自分が送った申請では自分で友達を作れない
    await assertFails(setDoc(doc(bob(), "friendships/alice_bob"), friendship(["alice", "bob"])));
    await seed("friendRequests/alice_bob", { from: "alice", to: "bob", fromName: "ありす", createdAt: Timestamp.now() });
    await assertFails(setDoc(doc(bob(), "friendships/bob_alice"), friendship(["bob", "alice"])));
    await assertFails(setDoc(doc(bob(), "friendships/alice_carol"), friendship(["alice", "carol"])));
    await assertFails(setDoc(doc(carol(), "friendships/alice_bob"), friendship(["alice", "bob"])));
  });

  const shakeOf = (name: string, accepted: string[], extra: Record<string, unknown> = {}) => ({
    lat: 35.68,
    lng: 139.69,
    geohash: "xn",
    name,
    at: Timestamp.now(),
    accepted,
    ...extra,
  });

  it("直前に近くで一緒にふるふるし、お互いが「つながる」を押していれば友達になれる", async () => {
    await seed("shakes/alice", shakeOf("ありす", ["bob"]));
    await seed("shakes/bob", shakeOf("ぼぶ", ["alice"], { lat: 35.6805, lng: 139.6905 }));
    await assertSucceeds(setDoc(doc(alice(), "friendships/alice_bob"), friendship(["alice", "bob"], "shake")));
  });

  it("相手が「つながる」を押していなければ、位置を合わせても友達になれない", async () => {
    await seed("shakes/alice", shakeOf("ありす", ["bob"]));
    await seed("shakes/bob", shakeOf("ぼぶ", []));
    await assertFails(setDoc(doc(alice(), "friendships/alice_bob"), friendship(["alice", "bob"], "shake")));
    await seed("shakes/bob", shakeOf("ぼぶ", ["carol"]));
    await assertFails(setDoc(doc(alice(), "friendships/alice_bob"), friendship(["alice", "bob"], "shake")));
  });

  it("ふるふるの時刻が古い・場所が遠いときは拒否", async () => {
    await seed("shakes/alice", shakeOf("ありす", ["bob", "carol"]));
    await seed("shakes/bob", shakeOf("ぼぶ", ["alice"], { at: minutesFromNow(-10) }));
    await assertFails(setDoc(doc(alice(), "friendships/alice_bob"), friendship(["alice", "bob"], "shake")));
    await seed("shakes/bob", shakeOf("ぼぶ", ["alice"], { lat: 35.70 }));
    await assertFails(setDoc(doc(alice(), "friendships/alice_bob"), friendship(["alice", "bob"], "shake")));
    await assertFails(setDoc(doc(alice(), "friendships/alice_carol"), friendship(["alice", "carol"], "shake")));
  });

  it("友達の 2 人だけが読めて、どちらからでも解除できる", async () => {
    await seed("friendships/alice_bob", { users: ["alice", "bob"], via: "request", createdAt: Timestamp.now() });
    await assertSucceeds(
      getDocs(query(collection(alice(), "friendships"), where("users", "array-contains", "alice")))
    );
    await assertSucceeds(getDoc(doc(bob(), "friendships/alice_bob")));
    await assertSucceeds(getDoc(doc(bob(), "friendships/bob_carol")));
    await assertFails(getDoc(doc(carol(), "friendships/alice_bob")));
    await assertFails(deleteDoc(doc(carol(), "friendships/alice_bob")));
    await assertSucceeds(deleteDoc(doc(bob(), "friendships/alice_bob")));
  });
});

describe("ふるふるの合図", () => {
  const shake = (extra: Record<string, unknown> = {}) => ({
    lat: 35.68,
    lng: 139.69,
    geohash: "xn76",
    name: "ありす",
    at: serverTimestamp(),
    accepted: [],
    ...extra,
  });

  it("自分の合図だけ出せて、時刻はサーバーの時刻", async () => {
    await assertSucceeds(setDoc(doc(alice(), "shakes/alice"), shake()));
    await assertFails(setDoc(doc(alice(), "shakes/bob"), shake()));
    await assertFails(setDoc(doc(alice(), "shakes/alice"), shake({ at: minutesFromNow(5) })));
  });

  it("あとから書き足せるのは「つながる」を押した相手だけ", async () => {
    await assertSucceeds(setDoc(doc(alice(), "shakes/alice"), shake()));
    await assertSucceeds(updateDoc(doc(alice(), "shakes/alice"), { accepted: ["bob"] }));
    await assertFails(updateDoc(doc(alice(), "shakes/alice"), { lat: 35.7 }));
    await assertFails(updateDoc(doc(bob(), "shakes/alice"), { accepted: ["bob"] }));
  });

  it("近くの合図を 50 件まで探せる", async () => {
    await assertSucceeds(getDocs(query(collection(bob(), "shakes"), limit(50))));
    await assertFails(getDocs(query(collection(bob(), "shakes"), limit(51))));
  });
});

describe("イベント", () => {
  const event = (organizerId: string, extra: Record<string, unknown> = {}) => ({
    organizerId,
    organizerName: "ありす",
    title: "カラオケ会",
    description: "歌いましょう",
    placeName: "近くのカラオケ店",
    lat: 35.68,
    lng: 139.69,
    geohash: "xn76",
    startAt: minutesFromNow(60),
    endAt: minutesFromNow(180),
    minPeople: 3,
    tags: ["カラオケ"],
    aiSuggested: true,
    createdAt: serverTimestamp(),
    ...extra,
  });

  const seedEvent = (startOffsetMin: number, endOffsetMin: number) =>
    seed("events/e1", {
      ...event("alice"),
      startAt: minutesFromNow(startOffsetMin),
      endAt: minutesFromNow(endOffsetMin),
      createdAt: Timestamp.now(),
    });

  beforeEach(seedProfiles);

  it("自分が主催者のイベントを作れる", async () => {
    await assertSucceeds(setDoc(doc(alice(), "events/e1"), event("alice")));
  });

  it("イベントの作成と主催者の参加をまとめて書ける", async () => {
    const db = alice();
    const batch = writeBatch(db);
    batch.set(doc(db, "events/e2"), event("alice"));
    batch.set(doc(db, "events/e2/participants/alice"), { name: "ありす", joinedAt: serverTimestamp() });
    await assertSucceeds(batch.commit());
  });

  it("主催者名・参加者名の詐称は拒否", async () => {
    await assertFails(setDoc(doc(alice(), "events/e1"), event("alice", { organizerName: "運営" })));
    await seedEvent(60, 180);
    await assertFails(setDoc(doc(bob(), "events/e1/participants/bob"), { name: "運営", joinedAt: serverTimestamp() }));
  });

  it("なりすまし・日時の逆転・人数の範囲外は拒否", async () => {
    await assertFails(setDoc(doc(bob(), "events/e1"), event("alice")));
    await assertFails(setDoc(doc(alice(), "events/e1"), event("alice", { endAt: minutesFromNow(10) })));
    await assertFails(setDoc(doc(alice(), "events/e1"), event("alice", { minPeople: 1 })));
    await assertFails(setDoc(doc(alice(), "events/e1"), event("alice", { title: "" })));
  });

  it("主催者だけが直せて消せる", async () => {
    await seedEvent(60, 180);
    await assertFails(updateDoc(doc(bob(), "events/e1"), { title: "のっとり" }));
    await assertSucceeds(updateDoc(doc(alice(), "events/e1"), { title: "変更" }));
    await assertFails(updateDoc(doc(alice(), "events/e1"), { organizerId: "bob" }));
    await assertFails(deleteDoc(doc(bob(), "events/e1")));
    await assertSucceeds(deleteDoc(doc(alice(), "events/e1")));
  });

  it("自分だけ応募・取り消しできる。主催者は参加者を外せる", async () => {
    await seedEvent(60, 180);
    const participant = { name: "ぼぶ", joinedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(bob(), "events/e1/participants/bob"), participant));
    await assertFails(setDoc(doc(bob(), "events/e1/participants/carol"), participant));
    await assertFails(setDoc(doc(bob(), "events/none/participants/bob"), participant));
    await assertSucceeds(getDocs(collection(carol(), "events/e1/participants")));
    await assertFails(deleteDoc(doc(carol(), "events/e1/participants/bob")));
    await assertSucceeds(deleteDoc(doc(alice(), "events/e1/participants/bob")));
  });

  it("参加者は開催中だけ位置を送れて、主催者と参加者だけが見られる", async () => {
    await seedEvent(-10, 60);
    await seed("events/e1/participants/bob", { name: "ぼぶ", joinedAt: Timestamp.now() });
    const live = { lat: 35.681, lng: 139.691, updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(bob(), "events/e1/liveLocations/bob"), live));
    await assertFails(setDoc(doc(carol(), "events/e1/liveLocations/carol"), live));
    await assertSucceeds(getDocs(collection(alice(), "events/e1/liveLocations")));
    await assertSucceeds(getDoc(doc(bob(), "events/e1/liveLocations/bob")));
    await assertSucceeds(getDocs(collection(bob(), "events/e1/liveLocations")));
    await assertFails(getDocs(collection(carol(), "events/e1/liveLocations")));
    await assertFails(getDoc(doc(carol(), "events/e1/liveLocations/bob")));
  });

  it("参加者はほかの参加者の位置を読める。参加していない人は読めない", async () => {
    await seedEvent(-10, 60);
    await seed("events/e1/participants/bob", { name: "ぼぶ", joinedAt: Timestamp.now() });
    await seed("events/e1/participants/carol", { name: "きゃろる", joinedAt: Timestamp.now() });
    await seed("events/e1/liveLocations/carol", { lat: 35.681, lng: 139.691, updatedAt: Timestamp.now() });
    await assertSucceeds(getDoc(doc(bob(), "events/e1/liveLocations/carol")));
    await assertSucceeds(getDocs(collection(bob(), "events/e1/liveLocations")));
    // 参加していない人（dave）は 1 件も一覧も読めない
    await assertFails(getDoc(doc(as("dave"), "events/e1/liveLocations/carol")));
    await assertFails(getDocs(collection(as("dave"), "events/e1/liveLocations")));
    // 取り消したら読めなくなる
    await assertSucceeds(deleteDoc(doc(bob(), "events/e1/participants/bob")));
    await assertFails(getDoc(doc(bob(), "events/e1/liveLocations/carol")));
  });

  describe("デモの再生情報", () => {
    const bot = (extra: Record<string, unknown> = {}) => ({
      name: "さくら（デモ）",
      path: [35.68, 139.69, 35.681, 139.691],
      speed: 4,
      ...extra,
    });
    const demo = (bots: unknown[], extra: Record<string, unknown> = {}) => ({
      demo: { startedAt: serverTimestamp(), bots, ...extra },
    });

    it("正しいデモ付きのイベントを作れて、主催者は最初から再生し直せる", async () => {
      await assertSucceeds(setDoc(doc(alice(), "events/e1"), event("alice", demo([bot(), bot({ name: "はると（デモ）" })]))));
      const path400 = Array.from({ length: 400 }, (_, i) => (i % 2 === 0 ? 35.68 : 139.69));
      await assertSucceeds(
        setDoc(doc(alice(), "events/e2"), event("alice", demo(Array.from({ length: 6 }, () => bot({ path: path400 })))))
      );
      await assertSucceeds(updateDoc(doc(alice(), "events/e1"), { "demo.startedAt": serverTimestamp() }));
      await assertFails(updateDoc(doc(bob(), "events/e1"), { "demo.startedAt": serverTimestamp() }));
    });

    it("デモ参加者 7 人・長すぎる名前・余計なキー・範囲外の値は拒否", async () => {
      const create = (data: Record<string, unknown>) => setDoc(doc(alice(), "events/e1"), event("alice", data));
      await assertFails(create(demo(Array.from({ length: 7 }, () => bot()))));
      await assertFails(create(demo([bot({ name: "あ".repeat(21) })])));
      await assertFails(create(demo([bot({ name: "" })])));
      await assertFails(create(demo([bot({ extra: true })])));
      await assertFails(create(demo([bot()], { extra: true })));
      await assertFails(create(demo([bot({ speed: 7 })])));
      await assertFails(create(demo([bot({ speed: 0.1 })])));
      await assertFails(create(demo([bot({ path: Array.from({ length: 401 }, () => 35) })])));
      await assertFails(create({ demo: { startedAt: "今", bots: [bot()] } }));
      await assertFails(create({ demo: { bots: [bot()] } }));
      await assertFails(create({ demo: "デモ" }));
    });
  });

  it("開催前（30 分より前）と終了後は位置を送れない", async () => {
    await seedEvent(120, 240);
    await seed("events/e1/participants/bob", { name: "ぼぶ", joinedAt: Timestamp.now() });
    const live = { lat: 35.681, lng: 139.691, updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(bob(), "events/e1/liveLocations/bob"), live));
    await seedEvent(-120, -10);
    await assertFails(setDoc(doc(bob(), "events/e1/liveLocations/bob"), live));
    await seedEvent(20, 120);
    await assertSucceeds(setDoc(doc(bob(), "events/e1/liveLocations/bob"), live));
  });
});

describe("思い出", () => {
  const memory = (ownerId: string, extra: Record<string, unknown> = {}) => ({
    ownerId,
    memberIds: [ownerId, "bob"],
    memberNames: ["ありす", "ぼぶ"],
    photoURL: "https://example.com/p.jpg",
    photoPath: `memories/${ownerId}/p.jpg`,
    lat: 35.68,
    lng: 139.69,
    placeName: "東京都渋谷区",
    takenAt: Timestamp.now(),
    createdAt: serverTimestamp(),
    ...extra,
  });

  const befriend = () =>
    seed("friendships/alice_bob", { users: ["alice", "bob"], via: "shake", createdAt: Timestamp.now() });

  it("自分と友達が入った思い出を作れる", async () => {
    await befriend();
    await assertSucceeds(setDoc(doc(alice(), "memories/m1"), memory("alice")));
    await assertSucceeds(
      setDoc(doc(alice(), "memories/m2"), memory("alice", { memberIds: ["alice"], memberNames: ["ありす"] }))
    );
  });

  it("友達でない人は思い出に入れられない", async () => {
    await assertFails(setDoc(doc(alice(), "memories/m1"), memory("alice")));
    await befriend();
    await assertFails(
      setDoc(
        doc(alice(), "memories/m1"),
        memory("alice", { memberIds: ["alice", "bob", "carol"], memberNames: ["ありす", "ぼぶ", "きゃろる"] })
      )
    );
  });

  it("撮った人以外のメンバーは自分を外せる", async () => {
    await seed("memories/m1", { ...memory("alice"), createdAt: Timestamp.now() });
    await assertSucceeds(updateDoc(doc(bob(), "memories/m1"), { memberIds: ["alice"], memberNames: ["ありす"] }));
    await seed("memories/m1", { ...memory("alice"), memberIds: ["alice", "bob", "carol"], memberNames: ["a", "b", "c"], createdAt: Timestamp.now() });
    await assertFails(updateDoc(doc(bob(), "memories/m1"), { memberIds: ["bob"], memberNames: ["b"] }));
    await assertFails(updateDoc(doc(alice(), "memories/m1"), { memberIds: ["bob", "carol"], memberNames: ["b", "c"] }));
  });

  it("なりすまし・自分が入っていない・他人の写真パスは拒否", async () => {
    await befriend();
    await assertFails(setDoc(doc(bob(), "memories/m1"), memory("alice")));
    await assertFails(setDoc(doc(alice(), "memories/m1"), memory("alice", { memberIds: ["bob", "carol"] })));
    await assertFails(setDoc(doc(alice(), "memories/m1"), memory("alice", { photoPath: "memories/bob/p.jpg" })));
    await assertFails(setDoc(doc(alice(), "memories/m1"), memory("alice", { memberNames: ["ありす"] })));
  });

  it("メンバーだけが見られて、撮った人だけが消せる", async () => {
    await seed("memories/m1", { ...memory("alice"), createdAt: Timestamp.now() });
    await assertSucceeds(getDocs(query(collection(bob(), "memories"), where("memberIds", "array-contains", "bob"))));
    await assertSucceeds(getDoc(doc(bob(), "memories/m1")));
    await assertFails(getDoc(doc(carol(), "memories/m1")));
    await assertFails(getDocs(collection(carol(), "memories")));
    await assertFails(deleteDoc(doc(bob(), "memories/m1")));
    await assertSucceeds(deleteDoc(doc(alice(), "memories/m1")));
  });
});
