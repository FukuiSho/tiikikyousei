import { useEffect, useState } from "react";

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
  // 購読の中心は描画中にそろえる（effect の中で setState しないため）
  if (center && (!anchor || distanceMeters(anchor, center) >= NEARBY_RESUBSCRIBE_DISTANCE_M)) {
    setAnchor({ latitude: center.latitude, longitude: center.longitude });
  }
  // どの中心で受け取った結果かを覚えておき、中心が変わったら受け取るまで読み込み中とみなす（投稿は前のまま見せる）
  const [result, setResult] = useState<{ anchor: LatLng | null; posts: Post[]; error: Error | null }>({
    anchor: null,
    posts: [],
    error: null,
  });

  useEffect(() => {
    if (!anchor) return;
    // 半径の外側に少し余裕を持たせ、中心が動いても端の投稿が消えにくくする
    return subscribeNearbyPosts(
      anchor,
      NEARBY_RADIUS_M + NEARBY_RESUBSCRIBE_DISTANCE_M,
      (posts) => setResult({ anchor, posts, error: null }),
      (error) => setResult((s) => ({ anchor, posts: s.posts, error }))
    );
  }, [anchor]);

  const settled = anchor !== null && result.anchor === anchor;
  return { posts: result.posts, loading: !settled, error: settled ? result.error : null };
};
