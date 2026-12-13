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
  writeBatch,
} from "firebase/firestore";

import { EVENT_RADIUS_M } from "../lib/constants";
import { db } from "../lib/firebase";
import { encodeGeohash, filterWithinRadius, geohashRanges, LatLng } from "../lib/geo";
import { toEvent, toLiveLocation, toParticipant } from "../lib/mappers";
import type { CommunityEvent, EventInput, LiveLocation, Participant } from "../lib/models";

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

/** 開催中に、参加者が主催者へ自分の位置を知らせる（ルールで開催中だけ書ける） */
export const updateLiveLocation = (eventId: string, uid: string, location: LatLng) =>
  setDoc(liveRef(eventId, uid), { lat: location.latitude, lng: location.longitude, updatedAt: serverTimestamp() });

export const clearLiveLocation = (eventId: string, uid: string) =>
  deleteDoc(liveRef(eventId, uid)).catch(() => undefined);

/** 主催者が参加者の位置を見る（主催者以外はルールで拒否される） */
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
