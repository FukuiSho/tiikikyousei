import { useEffect, useState } from "react";

/** 今の時刻。1 分ごとに更新する（あいさつ・窓の空・時計・「今日」の数え直しに使う） */
export const useNow = (intervalMs = 60_000): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
};
