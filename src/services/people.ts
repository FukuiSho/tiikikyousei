import { collection, doc, endAt, getDocs, limit, onSnapshot, orderBy, query, startAt } from "firebase/firestore";

import { NEARBY_PEOPLE_RADIUS_M } from "../lib/constants";
import { db } from "../lib/firebase";
import { filterWithinRadius, geohashRanges, LatLng } from "../lib/geo";
import type { NearbyPerson } from "../lib/models";
import { fuzzLocation } from "../lib/privacy";
import { toDate } from "../lib/time";

/** これより古い位置は「もういない」とみなす */
const STALE_MS = 30 * 60 * 1000;

/**
 * 近くにいる人（すれ違いをオンにしている人だけが位置を公開している）。
 * 友達は正確な位置、それ以外は約 150m 単位にぼかした位置を返す。自分とブロックした人は除く。
 */
export const fetchNearbyPeople = async (
  center: LatLng,
  options: { me: string; friendIds: ReadonlySet<string>; blocked: ReadonlySet<string>; radiusM?: number }
): Promise<NearbyPerson[]> => {
  const radiusM = options.radiusM ?? NEARBY_PEOPLE_RADIUS_M;
  const snaps = await Promise.all(
    geohashRanges(center, radiusM).map(([start, end]) =>
      getDocs(query(collection(db, "locations"), orderBy("geohash"), startAt(start), endAt(end), limit(100)))
    )
  );
  const now = Date.now();
  const people = new Map<string, NearbyPerson>();
  for (const snap of snaps) {
    for (const d of snap.docs) {
      if (d.id === options.me || options.blocked.has(d.id)) continue;
      const data = d.data();
      const updatedAt = toDate(data.updatedAt);
      if (typeof data.lat !== "number" || typeof data.lng !== "number" || !updatedAt) continue;
      if (now - updatedAt.getTime() > STALE_MS) continue;
      people.set(d.id, {
        uid: d.id,
        latitude: data.lat,
        longitude: data.lng,
        updatedAtMs: updatedAt.getTime(),
        isFriend: options.friendIds.has(d.id),
      });
    }
  }
  return filterWithinRadius([...people.values()], center, radiusM).map((p) =>
    p.isFriend ? p : { ...p, ...fuzzLocation(p) }
  );
};

/** 友達の現在地（すれ違いをオンにしてアプリを使っている友達だけ）を購読する。距離に関係なく出す */
export const subscribeFriendLocations = (
  friendIds: readonly string[],
  onChange: (people: NearbyPerson[]) => void
): (() => void) => {
  const current = new Map<string, NearbyPerson>();
  const emit = () => onChange([...current.values()]);
  const unsubscribes = friendIds.map((uid) =>
    onSnapshot(
      doc(db, "locations", uid),
      (snap) => {
        const data = snap.data();
        const updatedAt = toDate(data?.updatedAt);
        if (!data || typeof data.lat !== "number" || typeof data.lng !== "number" || !updatedAt) {
          current.delete(uid);
        } else if (Date.now() - updatedAt.getTime() > STALE_MS) {
          current.delete(uid);
        } else {
          current.set(uid, { uid, latitude: data.lat, longitude: data.lng, updatedAtMs: updatedAt.getTime(), isFriend: true });
        }
        emit();
      },
      () => {
        current.delete(uid);
        emit();
      }
    )
  );
  if (friendIds.length === 0) emit();
  return () => unsubscribes.forEach((u) => u());
};
