import { useEffect, useRef, useState } from "react";

import { NEARBY_RADIUS_M, NEARBY_RESUBSCRIBE_DISTANCE_M } from "../lib/constants";
import { distanceMeters, LatLng } from "../lib/geo";
import type { Post } from "../lib/models";
import { subscribeNearbyPosts } from "../services/posts";

type State = { posts: Post[]; loading: boolean; error: Error | null };

/**
 * 中心の周辺の投稿をリアルタイムで受け取る。
 * 中心が少し動いただけでは購読を張り直さない（NEARBY_RESUBSCRIBE_DISTANCE_M 以上動いたら張り直す）。
 */
export const useNearbyPosts = (center: LatLng | null): State => {
  const [anchor, setAnchor] = useState<LatLng | null>(null);
  const [state, setState] = useState<State>({ posts: [], loading: true, error: null });
  const anchorRef = useRef<LatLng | null>(null);

  useEffect(() => {
    if (!center) return;
    const prev = anchorRef.current;
    if (!prev || distanceMeters(prev, center) >= NEARBY_RESUBSCRIBE_DISTANCE_M) {
      anchorRef.current = { latitude: center.latitude, longitude: center.longitude };
      setAnchor(anchorRef.current);
    }
  }, [center]);

  useEffect(() => {
    if (!anchor) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    // 半径の外側に少し余裕を持たせ、中心が動いても端の投稿が消えにくくする
    return subscribeNearbyPosts(
      anchor,
      NEARBY_RADIUS_M + NEARBY_RESUBSCRIBE_DISTANCE_M,
      (posts) => setState({ posts, loading: false, error: null }),
      (error) => setState((s) => ({ ...s, loading: false, error }))
    );
  }, [anchor]);

  return state;
};
