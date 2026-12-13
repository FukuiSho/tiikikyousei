import * as Location from "expo-location";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking } from "react-native";

import type { LatLng } from "../lib/geo";

export type LocationStatus = "checking" | "granted" | "denied" | "unavailable";

export type CurrentLocation = LatLng & { accuracy: number | null; timestamp: number };

type LocationValue = {
  status: LocationStatus;
  location: CurrentLocation | null;
  /** 許可を求める。一度拒否されていたら設定アプリを開く */
  requestPermission: () => Promise<void>;
};

const LocationContext = createContext<LocationValue | null>(null);

const toCurrent = (position: Location.LocationObject): CurrentLocation => ({
  latitude: position.coords.latitude,
  longitude: position.coords.longitude,
  accuracy: position.coords.accuracy ?? null,
  timestamp: position.timestamp,
});

/** 許可の状態を調べる。まだ一度も聞いていなければ、その場で許可を求める */
const readPermission = async (ask: boolean) => {
  const current = ask
    ? await Location.requestForegroundPermissionsAsync()
    : await Location.getForegroundPermissionsAsync();
  if (!ask && !current.granted && current.status === "undetermined") {
    return Location.requestForegroundPermissionsAsync();
  }
  return current;
};

/** 現在地を監視してアプリ全体に配る（アプリを使っている間だけ） */
export function LocationProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const [status, setStatus] = useState<LocationStatus>("checking");
  const [location, setLocation] = useState<CurrentLocation | null>(null);
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const canAskAgain = useRef(true);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => subscription.remove();
  }, []);

  const checkPermission = useCallback(async (ask: boolean) => {
    try {
      const current = await readPermission(ask);
      canAskAgain.current = current.canAskAgain;
      setStatus(current.granted ? "granted" : "denied");
    } catch {
      setStatus("unavailable");
    }
  }, []);

  // 起動時と、設定アプリから戻ってきたときに許可状態を確認する
  useEffect(() => {
    if (!enabled || !appActive) return;
    let active = true;
    readPermission(false)
      .then((current) => {
        if (!active) return;
        canAskAgain.current = current.canAskAgain;
        setStatus(current.granted ? "granted" : "denied");
      })
      .catch(() => {
        if (active) setStatus("unavailable");
      });
    return () => {
      active = false;
    };
  }, [enabled, appActive]);

  useEffect(() => {
    if (!enabled || !appActive || status !== "granted") return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      try {
        const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
        if (!cancelled && last) setLocation((prev) => prev ?? toCurrent(last));
        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10, timeInterval: 10_000 },
          (position) => setLocation(toCurrent(position))
        );
        if (cancelled) subscription.remove();
      } catch (error) {
        console.warn("現在地を取得できませんでした", error);
        if (!cancelled) setStatus("unavailable");
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled, appActive, status]);

  const requestPermission = useCallback(async () => {
    if (!canAskAgain.current) {
      await Linking.openSettings();
      return;
    }
    await checkPermission(true);
  }, [checkPermission]);

  const value = useMemo(() => ({ status, location, requestPermission }), [status, location, requestPermission]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export const useCurrentLocation = (): LocationValue => {
  const value = useContext(LocationContext);
  if (!value) throw new Error("useCurrentLocation は LocationProvider の内側で使ってください");
  return value;
};
