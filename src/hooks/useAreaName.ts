import * as Location from "expo-location";
import { useEffect, useState } from "react";

import { formatAreaName } from "../lib/area";
import type { LatLng } from "../lib/geo";

/** 地名は約 500m 単位で覚えておき、少し動いただけでは問い合わせ直さない */
const cache = new Map<string, string | null>();
const cellKey = (p: LatLng) => `${(Math.round(p.latitude * 200) / 200).toFixed(3)},${(Math.round(p.longitude * 200) / 200).toFixed(3)}`;

/** 現在地の地名（「大阪府大阪市北区」など）。調べている間・分からないときは null */
export const useAreaName = (location: LatLng | null | undefined): string | null => {
  const key = location ? cellKey(location) : null;
  const [state, setState] = useState<{ key: string; name: string | null } | null>(null);

  useEffect(() => {
    if (!key || !location) return;
    if (cache.has(key)) return;
    let active = true;
    Location.reverseGeocodeAsync({ latitude: location.latitude, longitude: location.longitude })
      .then((results) => {
        const name = formatAreaName(results[0]);
        cache.set(key, name);
        if (active) setState({ key, name });
      })
      .catch((error) => console.warn("地名の取得に失敗しました", error));
    return () => {
      active = false;
    };
    // 位置そのものではなくマス目（key）が変わったときだけ問い合わせる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!key) return null;
  if (cache.has(key)) return cache.get(key) ?? null;
  return state?.key === key ? state.name : null;
};
