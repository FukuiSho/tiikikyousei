import { useEffect, useState } from "react";

import type { Post } from "../lib/models";
import { subscribeMyPosts } from "../services/posts";

export const useMyPosts = (uid: string) => {
  const [state, setState] = useState<{ posts: Post[]; loading: boolean }>({ posts: [], loading: true });
  useEffect(
    () =>
      subscribeMyPosts(
        uid,
        (posts) => setState({ posts, loading: false }),
        (error) => {
          console.warn("自分の投稿の読み込みに失敗しました", error);
          setState((s) => ({ ...s, loading: false }));
        }
      ),
    [uid]
  );
  return state;
};
