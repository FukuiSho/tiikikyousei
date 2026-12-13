import { useEffect, useMemo, useRef, useState } from "react";

import { NEARBY_PEOPLE_REFRESH_MS, NEARBY_RESUBSCRIBE_DISTANCE_M } from "../lib/constants";
import { distanceMeters, LatLng } from "../lib/geo";
import type { CommunityEvent, Memory, NearbyPerson, UserProfile } from "../lib/models";
import { subscribeNearbyEvents } from "../services/events";
import { subscribeMemories } from "../services/furufuru";
import { fetchNearbyPeople, subscribeFriendLocations } from "../services/people";
import { fetchProfiles } from "../services/users";

const NO_PEOPLE: NearbyPerson[] = [];

/** uid の集まりを、依存配列に入れられる文字列にする（中身が同じなら同じ値） */
const idsKey = (ids: Iterable<string>) => [...new Set(ids)].sort().join(",");
const splitKey = (key: string) => (key ? key.split(",") : []);

/** 一定間隔で進む現在時刻（イベントの「開催中」などの表示を時間で切り替えるため） */
export const useClock = (intervalMs = 30_000): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
};

/**
 * 近くにいる人（すれ違いをオンにしている人）。enabled の間だけ NEARBY_PEOPLE_REFRESH_MS ごとに取り直す。
 * 友達も含む（友達は正確な位置、それ以外はぼかした位置）。
 */
export const useNearbyPeopleFeed = (
  center: LatLng | null,
  options: { me: string; friendIds: ReadonlySet<string>; blocked: ReadonlySet<string>; enabled: boolean }
) => {
  const { me, enabled } = options;
  const [state, setState] = useState<{ people: NearbyPerson[]; loaded: boolean; error: boolean }>({
    people: NO_PEOPLE,
    loaded: false,
    error: false,
  });
  // 取り直すたびに最新の現在地を使う（現在地が少し動くたびに取り直しはしない）
  const centerRef = useRef<LatLng | null>(center);
  const friendKey = idsKey(options.friendIds);
  const blockedKey = idsKey(options.blocked);
  const hasCenter = center !== null;

  useEffect(() => {
    centerRef.current = center;
  }, [center]);

  useEffect(() => {
    if (!enabled || !hasCenter) return;
    let active = true;
    const friendIds = new Set(splitKey(friendKey));
    const blocked = new Set(splitKey(blockedKey));
    const load = () => {
      const current = centerRef.current;
      if (!current) return;
      fetchNearbyPeople(current, { me, friendIds, blocked })
        .then((people) => {
          if (active) setState({ people, loaded: true, error: false });
        })
        .catch((error) => {
          console.warn("近くの人の読み込みに失敗しました", error);
          if (active) setState((s) => ({ ...s, loaded: true, error: true }));
        });
    };
    load();
    const timer = setInterval(load, NEARBY_PEOPLE_REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [enabled, hasCenter, me, friendKey, blockedKey]);

  return {
    people: enabled ? state.people : NO_PEOPLE,
    loading: enabled && !state.loaded,
    error: enabled && state.error,
  };
};

/** 友達の現在地（すれ違いをオンにしている友達だけ）。enabled の間だけ購読する */
export const useFriendLocationsFeed = (friendIds: ReadonlySet<string>, enabled: boolean): NearbyPerson[] => {
  const key = idsKey(friendIds);
  const [people, setPeople] = useState<NearbyPerson[]>(NO_PEOPLE);

  useEffect(() => {
    if (!enabled) return;
    return subscribeFriendLocations(splitKey(key), setPeople);
  }, [key, enabled]);

  // 友達でなくなった人は、購読が張り直されるまでの間も出さない
  return useMemo(() => people.filter((p) => friendIds.has(p.uid)), [people, friendIds]);
};

/**
 * 近くのまだ終わっていないイベント（開始が近い順）。
 * 現在地が少し動いただけでは購読を張り直さない（NEARBY_RESUBSCRIBE_DISTANCE_M 以上動いたら張り直す）。
 */
export const useNearbyEventsFeed = (center: LatLng | null, enabled = true) => {
  const [anchor, setAnchor] = useState<LatLng | null>(null);
  if (center && (!anchor || distanceMeters(anchor, center) >= NEARBY_RESUBSCRIBE_DISTANCE_M)) {
    setAnchor({ latitude: center.latitude, longitude: center.longitude });
  }
  const [state, setState] = useState<{ events: CommunityEvent[]; loaded: boolean; error: boolean }>({
    events: [],
    loaded: false,
    error: false,
  });

  useEffect(() => {
    if (!anchor || !enabled) return;
    return subscribeNearbyEvents(
      anchor,
      (events) => setState({ events, loaded: true, error: false }),
      (error) => {
        console.warn("近くのイベントの読み込みに失敗しました", error);
        setState((s) => ({ ...s, loaded: true, error: true }));
      }
    );
  }, [anchor, enabled]);

  return { events: state.events, loading: !state.loaded, error: state.error };
};

/** 自分が写っている思い出。enabled の間だけ購読する */
export const useMemoriesFeed = (uid: string, enabled = true): Memory[] => {
  const [memories, setMemories] = useState<Memory[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return subscribeMemories(uid, setMemories, (error) => console.warn("思い出の読み込みに失敗しました", error));
  }, [uid, enabled]);
  return memories;
};

/**
 * 複数人のプロフィール（タグ・名前を出すため）。一度読んだ人は読み直さない。
 * 見つからない人は結果に含まれない。
 */
export const useProfilesFor = (uids: readonly string[]): ReadonlyMap<string, UserProfile> => {
  const key = idsKey(uids);
  const [profiles, setProfiles] = useState<ReadonlyMap<string, UserProfile>>(() => new Map());
  const requested = useRef(new Set<string>());

  useEffect(() => {
    const missing = splitKey(key).filter((uid) => !requested.current.has(uid));
    if (missing.length === 0) return;
    missing.forEach((uid) => requested.current.add(uid));
    fetchProfiles(missing)
      .then((list) => {
        if (list.length === 0) return;
        setProfiles((prev) => {
          const next = new Map(prev);
          for (const p of list) next.set(p.uid, p);
          return next;
        });
      })
      .catch((error) => {
        console.warn("プロフィールの読み込みに失敗しました", error);
        // 次に同じ人が必要になったときに読み直せるようにする
        missing.forEach((uid) => requested.current.delete(uid));
      });
  }, [key]);

  return profiles;
};
