import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  endAt,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAt,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { MEMORY_IMAGE_MAX_EDGE, SHAKE_RADIUS_M } from "../lib/constants";
import { db } from "../lib/firebase";
import { encodeGeohash, geohashRanges, LatLng } from "../lib/geo";
import { toMemory } from "../lib/mappers";
import type { Memory, Shake } from "../lib/models";
import { toDate } from "../lib/time";
import { deleteImage, PickedImage, uploadImage } from "./images";

const shakeRef = (uid: string) => doc(db, "shakes", uid);

/** 位置は小数点以下 4 桁（約 10m）に丸め、必要以上に細かい位置を公開しない */
const round = (value: number) => Math.round(value * 10_000) / 10_000;

/** 振った瞬間の合図を出す（位置と時刻）。同じ時間に近くで振った人がこれを見つける */
export const publishShake = (uid: string, name: string, location: LatLng) => {
  const rounded = { latitude: round(location.latitude), longitude: round(location.longitude) };
  return setDoc(shakeRef(uid), {
    lat: rounded.latitude,
    lng: rounded.longitude,
    geohash: encodeGeohash(rounded),
    name,
    at: serverTimestamp(),
    accepted: [],
  });
};

/** 見つかった相手と「つながる」ことを承認する。お互いが承認すると友達になれる（ルールで確かめる） */
export const acceptShakePartners = (uid: string, partnerIds: string[]) =>
  updateDoc(shakeRef(uid), { accepted: partnerIds.slice(0, 10) });

/** 合図を消す（ふるふる画面を閉じたとき） */
export const clearShake = (uid: string) => deleteDoc(shakeRef(uid)).catch(() => undefined);

/** 近くで振った人の合図を集める（時間と距離の絞り込みは lib/shake の matchShakes で行う） */
export const fetchShakesNear = async (center: LatLng, radiusM: number = SHAKE_RADIUS_M * 2): Promise<Shake[]> => {
  const ranges = geohashRanges(center, radiusM);
  const snaps = await Promise.all(
    ranges.map(([start, end]) =>
      getDocs(query(collection(db, "shakes"), orderBy("geohash"), startAt(start), endAt(end), limit(50)))
    )
  );
  const shakes: Shake[] = [];
  for (const snap of snaps) {
    for (const d of snap.docs) {
      const data = d.data({ serverTimestamps: "estimate" });
      const at = toDate(data.at);
      if (typeof data.lat !== "number" || typeof data.lng !== "number" || !at) continue;
      shakes.push({
        uid: d.id,
        name: typeof data.name === "string" ? data.name : "名無し",
        latitude: data.lat,
        longitude: data.lng,
        atMs: at.getTime(),
      });
    }
  }
  return shakes;
};

/**
 * 写真を思い出として保存する。メンバー（自分を含む）だけが見られる。
 */
export const createMemory = async (params: {
  ownerId: string;
  members: { uid: string; name: string }[];
  image: PickedImage;
  location: LatLng;
  placeName: string;
  takenAt: Date;
}) => {
  if (!params.members.some((m) => m.uid === params.ownerId)) throw new Error("撮った本人をメンバーに含めてください");
  const members = params.members;
  const uploaded = await uploadImage(params.image, "memories", params.ownerId, MEMORY_IMAGE_MAX_EDGE);
  try {
    const ref = await addDoc(collection(db, "memories"), {
      ownerId: params.ownerId,
      memberIds: members.map((m) => m.uid),
      memberNames: members.map((m) => m.name),
      photoURL: uploaded.url,
      photoPath: uploaded.path,
      lat: params.location.latitude,
      lng: params.location.longitude,
      placeName: params.placeName,
      takenAt: Timestamp.fromDate(params.takenAt),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    await deleteImage(uploaded.path);
    throw error;
  }
};

/** 自分が写っている思い出（撮った日時の新しい順） */
export const subscribeMemories = (
  uid: string,
  onChange: (memories: Memory[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(collection(db, "memories"), where("memberIds", "array-contains", uid)),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => toMemory(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter((m): m is Memory => m !== null)
          .sort((a, b) => (b.takenAt?.getTime() ?? 0) - (a.takenAt?.getTime() ?? 0))
      ),
    onError
  );

/** 撮った人以外のメンバーが、思い出から自分を外す */
export const leaveMemory = (memory: Pick<Memory, "id" | "memberIds" | "memberNames">, uid: string) => {
  const keep = memory.memberIds.map((id, i) => ({ id, name: memory.memberNames[i] ?? "" })).filter((m) => m.id !== uid);
  return updateDoc(doc(db, "memories", memory.id), {
    memberIds: keep.map((m) => m.id),
    memberNames: keep.map((m) => m.name),
  });
};

/** 撮った本人が思い出を消す（写真も消す） */
export const deleteMemory = async (memory: Pick<Memory, "id" | "photoPath">) => {
  await deleteDoc(doc(db, "memories", memory.id));
  await deleteImage(memory.photoPath);
};
