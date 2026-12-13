import { useEffect, useState } from "react";

/**
 * 地図の独自ビューのマーカーで tracksViewChanges を切り替える。
 * 描き続けると重く、Android ではちらつくため、見た目（signature）が変わったあと少しだけ描き直してから止める。
 */
export const useMarkerTracking = (signature: string, settleMs = 500): boolean => {
  const [settled, setSettled] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(signature), settleMs);
    return () => clearTimeout(timer);
  }, [signature, settleMs]);

  return settled !== signature;
};
