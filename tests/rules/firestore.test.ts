/**
 * Firestore セキュリティルールのテスト。
 * 実行: npm run test:rules（Firebase エミュレーターを起動して実行する）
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
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { readFileSync } from "fs";
import { join } from "path";

let env: RulesTestEnvironment;

const alice = () => env.authenticatedContext("alice").firestore();
const bob = () => env.authenticatedContext("bob").firestore();
const guest = () => env.unauthenticatedContext().firestore();

const profile = (extra: Record<string, unknown> = {}) => ({
  displayName: "ありす",
  oneMessage: "よろしく",
  tags: ["散歩"],
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...extra,
});

const newPost = (authorId: string, extra: Record<string, unknown> = {}) => ({
  authorId,
  authorName: "ありす",
  authorIconURL: null,
  text: "こんにちは",
  imageURL: null,
  imagePath: null,
  lat: 35.68,
  lng: 139.76,
  geohash: "xn76urx6",
  createdAt: serverTimestamp(),
  reactions: {},
  ...extra,
});

const newReply = (authorId: string, extra: Record<string, unknown> = {}) => ({
  authorId,
  authorName: "ぼぶ",
  authorIconURL: null,
  text: "返信です",
  createdAt: serverTimestamp(),
  reactions: {},
  ...extra,
});

/** ルールを通さずに初期データを入れる */
const seed = async (path: string, data: Record<string, unknown>) => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), path), data);
  });
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-tiikikyousei",
    firestore: { rules: readFileSync(join(__dirname, "../../firestore.rules"), "utf8") },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe("users", () => {
  it("未ログインは読めない", async () => {
    await seed("users/alice", { displayName: "ありす" });
    await assertFails(getDoc(doc(guest(), "users/alice")));
  });

  it("ログイン済みなら他人のプロフィールも読める", async () => {
    await seed("users/alice", { displayName: "ありす" });
    await assertSucceeds(getDoc(doc(bob(), "users/alice")));
  });

  it("自分のプロフィールは作成・更新できる", async () => {
    await assertSucceeds(setDoc(doc(alice(), "users/alice"), profile()));
    await assertSucceeds(
      updateDoc(doc(alice(), "users/alice"), { oneMessage: "変更", updatedAt: serverTimestamp() })
    );
  });

  it("他人のプロフィールは作れない", async () => {
    await assertFails(setDoc(doc(bob(), "users/alice"), profile()));
  });

  it("ニックネームが空・知らない項目・createdAt の書き換えは拒否", async () => {
    await assertFails(setDoc(doc(alice(), "users/alice"), profile({ displayName: "" })));
    await assertFails(setDoc(doc(alice(), "users/alice"), profile({ isAdmin: true })));
    await assertSucceeds(setDoc(doc(alice(), "users/alice"), profile()));
    await assertFails(
      updateDoc(doc(alice(), "users/alice"), {
        createdAt: Timestamp.fromMillis(0),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it("アイコンのパスは自分のフォルダだけ", async () => {
    await assertSucceeds(
      setDoc(doc(alice(), "users/alice"), profile({ iconPath: "icons/alice/a.jpg", iconURL: "https://x" }))
    );
    await assertFails(
      setDoc(doc(alice(), "users/alice"), profile({ iconPath: "icons/bob/a.jpg", iconURL: "https://x" }))
    );
  });

  it("設定は本人しか読み書きできない", async () => {
    const settings = { encounterEnabled: true, blockedUserIds: [], updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(alice(), "users/alice/private/settings"), settings));
    await assertFails(getDoc(doc(bob(), "users/alice/private/settings")));
    await assertFails(setDoc(doc(bob(), "users/alice/private/settings"), settings));
    await assertFails(
      setDoc(doc(alice(), "users/alice/private/settings"), { ...settings, encounterEnabled: "yes" })
    );
  });
});

describe("encounters", () => {
  it("自分の記録は 1 回目を作成し、1 ずつ増やせる", async () => {
    const ref = (db = alice()) => doc(db, "users/alice/encounters/bob");
    await assertSucceeds(
      setDoc(ref(), { count: 1, firstAt: serverTimestamp(), lastAt: serverTimestamp() })
    );
    await assertSucceeds(updateDoc(ref(), { count: increment(1), lastAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(), { count: increment(5), lastAt: serverTimestamp() }));
  });

  it("他人の記録は読み書きできず、自分自身とのすれ違いも作れない", async () => {
    const data = { count: 1, firstAt: serverTimestamp(), lastAt: serverTimestamp() };
    await assertFails(setDoc(doc(bob(), "users/alice/encounters/bob"), data));
    await assertFails(setDoc(doc(alice(), "users/alice/encounters/alice"), data));
    await seed("users/alice/encounters/bob", { count: 1, firstAt: Timestamp.now(), lastAt: Timestamp.now() });
    await assertFails(getDoc(doc(bob(), "users/alice/encounters/bob")));
  });
});

describe("locations", () => {
  const presence = () => ({ geohash: "xn76urx6", lat: 35.68, lng: 139.76, updatedAt: serverTimestamp() });

  it("自分の位置だけ書ける", async () => {
    await assertSucceeds(setDoc(doc(alice(), "locations/alice"), presence()));
    await assertFails(setDoc(doc(bob(), "locations/alice"), presence()));
    await assertFails(setDoc(doc(alice(), "locations/alice"), { ...presence(), lat: 999 }));
  });

  it("一覧は件数の上限つきクエリだけ許可", async () => {
    await assertSucceeds(getDocs(query(collection(bob(), "locations"), limit(50))));
    await assertFails(getDocs(collection(bob(), "locations")));
    await assertFails(getDocs(query(collection(guest(), "locations"), limit(50))));
  });

  it("自分の位置は消せる・他人のは消せない", async () => {
    await seed("locations/alice", { geohash: "x", lat: 0, lng: 0, updatedAt: Timestamp.now() });
    await assertFails(deleteDoc(doc(bob(), "locations/alice")));
    await assertSucceeds(deleteDoc(doc(alice(), "locations/alice")));
  });
});

describe("posts", () => {
  it("自分名義の投稿だけ作れる", async () => {
    await assertSucceeds(setDoc(doc(alice(), "posts/p1"), newPost("alice")));
    await assertFails(setDoc(doc(alice(), "posts/p2"), newPost("bob")));
    await assertFails(setDoc(doc(guest(), "posts/p3"), newPost("alice")));
  });

  it("本文が空・長すぎる・リアクション入り・他人の画像パスは拒否", async () => {
    await assertFails(setDoc(doc(alice(), "posts/p1"), newPost("alice", { text: "" })));
    await assertFails(setDoc(doc(alice(), "posts/p1"), newPost("alice", { text: "あ".repeat(601) })));
    await assertFails(setDoc(doc(alice(), "posts/p1"), newPost("alice", { reactions: { bob: "1" } })));
    await assertFails(
      setDoc(doc(alice(), "posts/p1"), newPost("alice", { imagePath: "posts/bob/x.jpg", imageURL: "https://x" }))
    );
    await assertSucceeds(
      setDoc(doc(alice(), "posts/p1"), newPost("alice", { imagePath: "posts/alice/x.jpg", imageURL: "https://x" }))
    );
  });

  it("他人の投稿は自分のリアクションだけ付け外しできる", async () => {
    await seed("posts/p1", { ...newPost("alice"), createdAt: Timestamp.now() });
    const ref = doc(bob(), "posts/p1");
    await assertSucceeds(updateDoc(ref, { "reactions.bob": "3" }));
    await assertSucceeds(updateDoc(ref, { "reactions.bob": "1" }));
    await assertSucceeds(updateDoc(ref, { "reactions.bob": deleteField() }));
    await assertFails(updateDoc(ref, { "reactions.alice": "1" }));
    await assertFails(updateDoc(ref, { "reactions.bob": "99" }));
    await assertFails(updateDoc(ref, { text: "書き換え" }));
  });

  it("削除できるのは作成者だけ", async () => {
    await seed("posts/p1", { ...newPost("alice"), createdAt: Timestamp.now() });
    await assertFails(deleteDoc(doc(bob(), "posts/p1")));
    await assertSucceeds(deleteDoc(doc(alice(), "posts/p1")));
  });
});

describe("replies", () => {
  beforeEach(async () => {
    await seed("posts/p1", { ...newPost("alice"), createdAt: Timestamp.now() });
  });

  it("存在する投稿に自分名義で返信できる", async () => {
    await assertSucceeds(setDoc(doc(bob(), "posts/p1/replies/r1"), newReply("bob")));
    await assertFails(setDoc(doc(bob(), "posts/p1/replies/r2"), newReply("alice")));
    await assertFails(setDoc(doc(bob(), "posts/nope/replies/r3"), newReply("bob")));
  });

  it("返信の削除は返信者と投稿者だけ", async () => {
    await seed("posts/p1/replies/r1", { ...newReply("bob"), createdAt: Timestamp.now() });
    await seed("posts/p1/replies/r2", { ...newReply("bob"), createdAt: Timestamp.now() });
    const carol = env.authenticatedContext("carol").firestore();
    await assertFails(deleteDoc(doc(carol, "posts/p1/replies/r1")));
    await assertSucceeds(deleteDoc(doc(bob(), "posts/p1/replies/r1")));
    await assertSucceeds(deleteDoc(doc(alice(), "posts/p1/replies/r2")));
  });

  it("返信へのリアクションも自分の分だけ", async () => {
    await seed("posts/p1/replies/r1", { ...newReply("bob"), createdAt: Timestamp.now() });
    await assertSucceeds(updateDoc(doc(alice(), "posts/p1/replies/r1"), { "reactions.alice": "2" }));
    await assertFails(updateDoc(doc(alice(), "posts/p1/replies/r1"), { "reactions.bob": "2" }));
  });
});

describe("reports", () => {
  const report = (reporterId: string) => ({
    reporterId,
    targetType: "post",
    targetUserId: "bob",
    postId: "p1",
    replyId: null,
    reason: "迷惑な内容",
    createdAt: serverTimestamp(),
  });

  it("自分名義で作成でき、誰も読めない", async () => {
    await assertSucceeds(setDoc(doc(alice(), "reports/r1"), report("alice")));
    await assertFails(setDoc(doc(alice(), "reports/r2"), report("bob")));
    await assertFails(getDoc(doc(alice(), "reports/r1")));
  });
});
