import { useEffect, useRef, useState } from "react";

import { LIVE_LOCATION_INTERVAL_MS } from "../lib/constants";
import type { LatLng } from "../lib/geo";
import type { CommunityEvent, LiveLocation, Participant } from "../lib/models";
import {
  clearLiveLocation,
  subscribeEvent,
  subscribeLiveLocations,
  subscribeParticipants,
  updateLiveLocation,
} from "../services/events";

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

/** 主催者が参加者の位置を見る（enabled の間だけ購読する） */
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

/** 開催中、参加者が主催者へ現在地を LIVE_LOCATION_INTERVAL_MS ごとに知らせる（active の間だけ） */
export const useShareLiveLocation = (eventId: string, uid: string, location: LatLng | null, active: boolean) => {
  // 送るたびに最新の現在地を使う（現在地が動くたびにタイマーを作り直さない）
  const latest = useRef<LatLng | null>(location);
  const hasLocation = location !== null;

  useEffect(() => {
    latest.current = location;
  }, [location]);

  useEffect(() => {
    if (!active || !hasLocation) return;
    let sent = false;
    const send = () => {
      const loc = latest.current;
      if (!loc) return;
      sent = true;
      updateLiveLocation(eventId, uid, { latitude: loc.latitude, longitude: loc.longitude }).catch((error) =>
        console.warn("現在地を主催者に送れませんでした", error)
      );
    };
    send();
    const timer = setInterval(send, LIVE_LOCATION_INTERVAL_MS);
    // 共有をやめた・イベントが終わった・画面を閉じたときは、主催者に最後の位置が残らないよう消す
    return () => {
      clearInterval(timer);
      if (sent) clearLiveLocation(eventId, uid);
    };
  }, [active, hasLocation, eventId, uid]);
};
