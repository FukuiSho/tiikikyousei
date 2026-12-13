/**
 * Storage セキュリティルールのテスト。
 * 実行: npm run test:rules（Firebase エミュレーターを起動して実行する）
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";
import { readFileSync } from "fs";
import { join } from "path";

let env: RulesTestEnvironment;

const image = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const jpeg = { contentType: "image/jpeg" };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-tiikikyousei",
    storage: { rules: readFileSync(join(__dirname, "../../storage.rules"), "utf8") },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearStorage();
});

const storageOf = (uid: string | null) =>
  uid ? env.authenticatedContext(uid).storage() : env.unauthenticatedContext().storage();

describe.each(["posts", "icons", "memories"])("%s/", (folder) => {
  it("自分のフォルダに画像をアップロードできる", async () => {
    await assertSucceeds(uploadBytes(ref(storageOf("alice"), `${folder}/alice/a.jpg`), image, jpeg));
  });

  it("他人のフォルダ・画像以外・未ログインは拒否", async () => {
    await assertFails(uploadBytes(ref(storageOf("bob"), `${folder}/alice/a.jpg`), image, jpeg));
    await assertFails(
      uploadBytes(ref(storageOf("alice"), `${folder}/alice/a.txt`), image, { contentType: "text/plain" })
    );
    await assertFails(uploadBytes(ref(storageOf(null), `${folder}/alice/a.jpg`), image, jpeg));
  });

  it("5MB 以上は拒否", async () => {
    const big = new Uint8Array(5 * 1024 * 1024);
    await assertFails(uploadBytes(ref(storageOf("alice"), `${folder}/alice/big.jpg`), big, jpeg));
  });

  it("他人は読めるが削除できず、本人は削除できる", async () => {
    const path = `${folder}/alice/a.jpg`;
    await assertSucceeds(uploadBytes(ref(storageOf("alice"), path), image, jpeg));
    await assertSucceeds(getBytes(ref(storageOf("bob"), path)));
    await assertFails(deleteObject(ref(storageOf("bob"), path)));
    await assertSucceeds(deleteObject(ref(storageOf("alice"), path)));
  });
});
