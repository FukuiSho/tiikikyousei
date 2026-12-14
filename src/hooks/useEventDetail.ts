import * as Location from "expo-location";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { LIVE_LOCATION_INTERVAL_MS } from "../lib/constants";
import type { LatLng } from "../lib/geo";
import type { CommunityEvent, LiveLocation, Participant } from "../lib/models";
import { projectOnPath } from "../lib/route";
import {
  clearLiveLocation,
  subscribeActiveDemoEvents,
  subscribeEvent,
  subscribeLiveLocations,
  subscribeParticipants,
  updateLiveLocation,
} from "../services/events";
import { fetchWalkingRoute, type WalkingRoute } from "../services/routing";

const NO_PARTICIPANTS: Participant[] = [];
const NO_LIVE: LiveLocation[] = [];

/**
 * 1 件のイベントと参加者。
 * event は読み込み中なら undefined、見つからない（取りやめられた）なら null。
 */
export const useEventDetail = (eventId: string) => {
  const [event, setEvent] = useState<{ id: string; value: CommunityEvent | null; error: boolean } | null>(null);
  const [participants, setParticipants] = useState<{ id: string; list: Participant[] } | null>(null);

  useEffect(
    () =>
      subscribeEvent(
        eventId,
        (value) => setEvent({ id: eventId, value, error: false }),
        (error) => {
          console.warn("イベントの読み込みに失敗しました", error);
          setEvent({ id: eventId, value: null, error: true });
        }
      ),
    [eventId]
  );

  useEffect(
    () =>
      subscribeParticipants(
        eventId,
        (list) => setParticipants({ id: eventId, list }),
        (error) => console.warn("参加者の読み込みに失敗しました", error)
      ),
    [eventId]
  );

  const current = event?.id === eventId ? event : null;
  return {
    event: current ? current.value : undefined,
    error: current?.error ?? false,
    participants: participants?.id === eventId ? participants.list : NO_PARTICIPANTS,
  };
};

/** 主催者・参加者が、開催中の参加者の位置を見る（enabled の間だけ購読する） */
export const useLiveLocations = (eventId: string, enabled: boolean): LiveLocation[] => {
  const [list, setList] = useState<LiveLocation[]>(NO_LIVE);
  useEffect(() => {
    if (!enabled) return;
    return subscribeLiveLocations(eventId, setList, (error) =>
      console.warn("参加者の位置の読み込みに失敗しました", error)
    );
  }, [eventId, enabled]);
  return enabled ? list : NO_LIVE;
};

/**
 * 開催中、参加者がほかの参加者へ現在地を intervalMs ごとに知らせる（active の間だけ）。
 * 「デモで歩く」の間は仮の位置を短い間隔で送る。
 */
export const useShareLiveLocation = (
  eventId: string,
  uid: string,
  location: LatLng | null,
  active: boolean,
  intervalMs: number = LIVE_LOCATION_INTERVAL_MS
) => {
  // 送るたびに最新の現在地を使う（現在地が動くたびにタイマーを作り直さない）
  const latest = useRef<LatLng | null>(location);
  const hasLocation = location !== null;
  // 別の画面を上に開いている間やアプリが裏にある間は、共有を止めて位置を消す
  const focused = useIsFocused();
  const foreground = useForeground();
  const sharing = active && focused && foreground;

  useEffect(() => {
    latest.current = location;
  }, [location]);

  useEffect(() => {
    if (!sharing || !hasLocation) return;
    let sent = false;
    const send = () => {
      const loc = latest.current;
      if (!loc) return;
      sent = true;
      updateLiveLocation(eventId, uid, { latitude: loc.latitude, longitude: loc.longitude }).catch((error) =>
        console.warn("現在地を参加者に送れませんでした", error)
      );
    };
    send();
    const timer = setInterval(send, intervalMs);
    // 共有をやめた・イベントが終わった・画面を閉じたときは、ほかの参加者に最後の位置が残らないよう消す
    return () => {
      clearInterval(timer);
      if (sent) clearLiveLocation(eventId, uid);
    };
  }, [sharing, hasLocation, eventId, uid, intervalMs]);
};

/** アプリが前面にあるか */
const useForeground = () => {
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => sub.remove();
  }, []);
  return foreground;
};

/** 経路からこれ以上離れたら経路を取り直す（メートル） */
const OFF_ROUTE_M = 40;
/** 経路の取り直しは、最短でもこの間隔をあける（公開の経路検索に負担をかけないため） */
const REROUTE_INTERVAL_MS = 30_000;

type RouteState = WalkingRoute & { key: string; fetchedAt: number };

/**
 * from から to までの徒歩の経路。enabled の間だけ調べる。
 * reroute なら、from が経路から OFF_ROUTE_M 以上外れたときに取り直す（REROUTE_INTERVAL_MS 以上あけて）。
 * key が変わったら（目的地や出発点を変えたとき）調べ直す。
 */
export const useWalkingRoute = (
  from: LatLng | null,
  to: LatLng,
  enabled: boolean,
  options: { reroute: boolean; key: string }
): WalkingRoute | null => {
  const [route, setRoute] = useState<RouteState | null>(null);
  // 取り直すときは最新の現在地から（現在地が動くたびに調べ直さない）
  const latestFrom = useRef<LatLng | null>(from);
  useEffect(() => {
    latestFrom.current = from;
  }, [from]);

  const key = `${options.key}|${to.latitude},${to.longitude}`;
  const current = route?.key === key ? route : null;
  const offRoute = options.reroute && !!current && !!from && projectOnPath(current.path, from).offset > OFF_ROUTE_M;
  const needed = enabled && from !== null && (!current || offRoute);
  const fetchedAt = current?.fetchedAt ?? 0;
  const toLat = to.latitude;
  const toLng = to.longitude;

  useEffect(() => {
    if (!needed) return;
    let cancelled = false;
    const wait = Math.max(0, fetchedAt + REROUTE_INTERVAL_MS - Date.now());
    const timer = setTimeout(() => {
      const origin = latestFrom.current;
      if (!origin) return;
      fetchWalkingRoute(origin, { latitude: toLat, longitude: toLng }).then((result) => {
        if (!cancelled) setRoute({ ...result, key, fetchedAt: Date.now() });
      });
    }, wait);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needed, fetchedAt, key, toLat, toLng]);

  return enabled ? current : null;
};

/**
 * 端末の向き（北が 0°、時計回り）。enabled の間だけコンパスを監視する。取れなければ null。
 * 細かい揺れで描き直し続けないよう、3° 以上変わったときだけ更新する。
 */
export const useHeading = (enabled: boolean): number | null => {
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;
    Location.watchHeadingAsync((h) => {
      const value = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      if (!Number.isFinite(value) || value < 0) return;
      setHeading((prev) => (prev === null || Math.abs(((value - prev + 540) % 360) - 180) >= 3 ? value : prev));
    })
      .then((sub) => {
        if (cancelled) sub.remove();
        else subscription = sub;
      })
      .catch((error) => console.warn("端末の向きを取得できませんでした", error));
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled]);
  return enabled ? heading : null;
};

/** 開催中・開催予定のデモイベント（場所を問わず） */
export const useActiveDemoEvents = () => {
  const [state, setState] = useState<{ events: CommunityEvent[]; loaded: boolean; error: boolean }>({
    events: [],
    loaded: false,
    error: false,
  });
  useEffect(
    () =>
      subscribeActiveDemoEvents(
        (events) => setState({ events, loaded: true, error: false }),
        (error) => {
          console.warn("デモイベントの読み込みに失敗しました", error);
          setState((prev) => ({ ...prev, loaded: true, error: true }));
        }
      ),
    []
  );
  return state;
};
