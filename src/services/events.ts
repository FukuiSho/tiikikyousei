import {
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
  writeBatch,
} from "firebase/firestore";

import { EVENT_RADIUS_M } from "../lib/constants";
import {
  DEMO_BOT_COUNT,
  DEMO_BOT_SPEED_MPS,
  DEMO_TAG,
  demoStartPoints,
  pickDemoNames,
  scatterAround,
  seededRandom,
} from "../lib/demoBots";
import { db } from "../lib/firebase";
import { encodeGeohash, filterWithinRadius, geohashRanges, LatLng } from "../lib/geo";
import { toEvent, toLiveLocation, toParticipant } from "../lib/mappers";
import type { CommunityEvent, EventInput, LiveLocation, Participant } from "../lib/models";
import { pathToFlat } from "../lib/route";
import { fetchWalkingRoute } from "./routing";

const eventsCol = () => collection(db, "events");
const eventRef = (eventId: string) => doc(db, "events", eventId);
const participantRef = (eventId: string, uid: string) => doc(db, "events", eventId, "participants", uid);
const liveRef = (eventId: string, uid: string) => doc(db, "events", eventId, "liveLocations", uid);

const toFields = (input: EventInput) => ({
  title: input.title.trim(),
  description: input.description.trim(),
  placeName: input.placeName.trim(),
  lat: input.latitude,
  lng: input.longitude,
  geohash: encodeGeohash(input),
  startAt: Timestamp.fromDate(input.startAt),
  endAt: Timestamp.fromDate(input.endAt),
  minPeople: Math.round(input.minPeople),
  tags: input.tags,
  aiSuggested: input.aiSuggested,
});

/** イベントを作って募集する。主催者も参加者に入れる（まとめて書き、片方だけ残らないようにする）。作ったイベントの ID を返す */
export const createEvent = async (organizerId: string, organizerName: string, input: EventInput) => {
  const ref = doc(eventsCol());
  const batch = writeBatch(db);
  batch.set(ref, { ...toFields(input), organizerId, organizerName, createdAt: serverTimestamp() });
  batch.set(participantRef(ref.id, organizerId), { name: organizerName, joinedAt: serverTimestamp() });
  await batch.commit();
  return ref.id;
};

/** 主催者がイベントの内容を直す */
export const updateEvent = (eventId: string, input: EventInput) => updateDoc(eventRef(eventId), toFields(input));

/** 主催者がイベントを取りやめる（参加者と位置の記録も消す） */
export const deleteEvent = async (eventId: string) => {
  const [participants, lives] = await Promise.all([
    getDocs(collection(db, "events", eventId, "participants")),
    getDocs(collection(db, "events", eventId, "liveLocations")),
  ]);
  await Promise.all([...participants.docs, ...lives.docs].map((d) => deleteDoc(d.ref).catch(() => undefined)));
  await deleteDoc(eventRef(eventId));
};

/**
 * 中心から radiusM 以内の、まだ終わっていないイベントを購読する（開始が近い順）。
 */
export const subscribeNearbyEvents = (
  center: LatLng,
  onChange: (events: CommunityEvent[]) => void,
  onError?: (error: Error) => void,
  radiusM: number = EVENT_RADIUS_M
): (() => void) => {
  const ranges = geohashRanges(center, radiusM);
  const results: CommunityEvent[][] = ranges.map(() => []);
  const emit = () => {
    const unique = new Map<string, CommunityEvent>();
    for (const list of results) for (const e of list) unique.set(e.id, e);
    const now = Date.now();
    onChange(
      filterWithinRadius([...unique.values()], center, radiusM)
        .filter((e) => e.endAt.getTime() >= now)
        .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
    );
  };
  const unsubscribes = ranges.map(([start, end], index) =>
    onSnapshot(
      query(eventsCol(), orderBy("geohash"), startAt(start), endAt(end), limit(100)),
      (snap) => {
        results[index] = snap.docs
          .map((d) => toEvent(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter((e): e is CommunityEvent => e !== null);
        emit();
      },
      onError
    )
  );
  return () => unsubscribes.forEach((u) => u());
};

/** 1 件のイベント（消えたら null） */
export const subscribeEvent = (
  eventId: string,
  onChange: (event: CommunityEvent | null) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    eventRef(eventId),
    (snap) => onChange(snap.exists() ? toEvent(snap.id, snap.data({ serverTimestamps: "estimate" })) : null),
    onError
  );

/** 参加者の一覧（応募した順） */
export const subscribeParticipants = (
  eventId: string,
  onChange: (participants: Participant[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    collection(db, "events", eventId, "participants"),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => toParticipant(d.id, d.data({ serverTimestamps: "estimate" })))
          .sort((a, b) => (a.joinedAt?.getTime() ?? 0) - (b.joinedAt?.getTime() ?? 0))
      ),
    onError
  );

/** 応募する */
export const joinEvent = (eventId: string, uid: string, name: string) =>
  setDoc(participantRef(eventId, uid), { name, joinedAt: serverTimestamp() });

/** 応募を取り消す（共有していた位置も消す） */
export const leaveEvent = async (eventId: string, uid: string) => {
  await deleteDoc(liveRef(eventId, uid)).catch(() => undefined);
  await deleteDoc(participantRef(eventId, uid));
};

/** 開催中に、参加者がほかの参加者へ自分の位置を知らせる（ルールで開催中だけ書ける） */
export const updateLiveLocation = (eventId: string, uid: string, location: LatLng) =>
  setDoc(liveRef(eventId, uid), { lat: location.latitude, lng: location.longitude, updatedAt: serverTimestamp() });

export const clearLiveLocation = (eventId: string, uid: string) =>
  deleteDoc(liveRef(eventId, uid)).catch(() => undefined);

/** 開催中の参加者の位置（主催者と参加者だけが読める。それ以外はルールで拒否される） */
export const subscribeLiveLocations = (
  eventId: string,
  onChange: (locations: LiveLocation[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    collection(db, "events", eventId, "liveLocations"),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => toLiveLocation(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter((l): l is LiveLocation => l !== null)
      ),
    onError
  );

/** デモイベントの長さ */
const DEMO_DURATION_MS = 2 * 60 * 60 * 1000;
/** デモ一覧のために読む、終了前のイベントの最大数（デモ以外も含む） */
const DEMO_LIST_LIMIT = 50;

/**
 * デモイベントを作る。現在地から 400〜700m 離れた点を目的地にし、
 * そのまわりから目的地へ歩いて向かうデモ参加者（DEMO_BOT_COUNT 人）の経路を調べて一緒に保存する。
 * 作ったイベントの ID を返す。
 */
export const createDemoEvent = async (organizerId: string, organizerName: string, center: LatLng) => {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const [destination] = scatterAround(center, 1, seed, 400, 700);
  const starts = demoStartPoints(destination, DEMO_BOT_COUNT, seed + 1);
  const names = pickDemoNames(DEMO_BOT_COUNT, seed + 2);
  const random = seededRandom(seed + 3);
  const routes = await Promise.all(starts.map((start) => fetchWalkingRoute(start, destination)));
  // 目的地が建物や川の中に落ちることがあるので、道に沿った経路が取れたらその終点（道の上）を集合場所にする
  const snapped = routes.find((r) => r.source === "osrm");
  const place = snapped ? snapped.path[snapped.path.length - 1] : destination;
  // 全員が同時に着かないよう、速さを ±10% ずらす
  const bots = routes.map((route, i) => ({
    name: names[i],
    path: pathToFlat(route.path),
    speed: Math.round(DEMO_BOT_SPEED_MPS * (0.9 + random() * 0.2) * 100) / 100,
  }));

  const now = new Date();
  const ref = doc(eventsCol());
  const batch = writeBatch(db);
  batch.set(ref, {
    ...toFields({
      title: "【デモ】みんなで集合してみよう",
      description:
        "デモ用のイベントです。参加すると、参加者の現在地と到着予想、目的地までのナビを体験できます。" +
        "「（デモ）」の付いた参加者は自動で目的地へ向かいます（3倍速）。",
      placeName: "デモの集合場所",
      latitude: place.latitude,
      longitude: place.longitude,
      startAt: now,
      endAt: new Date(now.getTime() + DEMO_DURATION_MS),
      minPeople: 2,
      tags: [DEMO_TAG],
      aiSuggested: false,
    }),
    organizerId,
    organizerName,
    createdAt: serverTimestamp(),
    demo: { startedAt: serverTimestamp(), bots },
  });
  batch.set(participantRef(ref.id, organizerId), { name: organizerName, joinedAt: serverTimestamp() });
  await batch.commit();
  return ref.id;
};

/** デモを最初から再生する（デモ参加者が出発点に戻る）。主催者だけ */
export const resetDemo = (eventId: string) => updateDoc(eventRef(eventId), { "demo.startedAt": serverTimestamp() });

/**
 * 開催中・開催予定のデモイベント（場所を問わず）。開始が新しい順。
 * 複合インデックスを作らずに済むよう、タグだけで問い合わせて終了済みは端末側で除く。
 */
export const subscribeActiveDemoEvents = (
  onChange: (events: CommunityEvent[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    // タグで絞ると終わったデモがたまって開催中のものが押し出されるため、終了前のイベントだけを取り、デモかどうかは端末で絞る
    // （終了時刻の範囲指定だけなので複合インデックスは要らない）
    query(eventsCol(), where("endAt", ">", Timestamp.now()), orderBy("endAt"), limit(DEMO_LIST_LIMIT)),
    (snap) => {
      const now = Date.now();
      onChange(
        snap.docs
          .map((d) => toEvent(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter(
            (e): e is CommunityEvent =>
              e !== null && e.endAt.getTime() >= now && (e.demo !== undefined || e.tags.includes(DEMO_TAG))
          )
          .sort((a, b) => b.startAt.getTime() - a.startAt.getTime())
      );
    },
    onError
  );
