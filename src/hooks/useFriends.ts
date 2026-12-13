import { useEffect, useMemo, useState } from "react";

import { otherMember } from "../lib/ids";
import type { FriendRequest, Friendship } from "../lib/models";
import { subscribeFriendships, subscribeIncomingRequests, subscribeOutgoingRequests } from "../services/friends";

/** 自分の友達（uid の一覧と、友達になった経緯） */
export const useFriends = (uid: string) => {
  const [state, setState] = useState<{ friendships: Friendship[]; loading: boolean; error: boolean }>({
    friendships: [],
    loading: true,
    error: false,
  });
  useEffect(
    () =>
      subscribeFriendships(
        uid,
        (friendships) => setState({ friendships, loading: false, error: false }),
        (error) => {
          console.warn("友達の読み込みに失敗しました", error);
          setState((s) => ({ ...s, loading: false, error: true }));
        }
      ),
    [uid]
  );
  const friendIds = useMemo(
    () => new Set(state.friendships.map((f) => otherMember(f.users, uid)).filter((v): v is string => !!v)),
    [state.friendships, uid]
  );
  return { ...state, friendIds };
};

/** 自分宛ての友達申請と、自分が送った申請 */
export const useFriendRequests = (uid: string) => {
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  useEffect(() => {
    const warn = (error: Error) => console.warn("友達申請の読み込みに失敗しました", error);
    const a = subscribeIncomingRequests(uid, setIncoming, warn);
    const b = subscribeOutgoingRequests(uid, setOutgoing, warn);
    return () => {
      a();
      b();
    };
  }, [uid]);
  return { incoming, outgoing };
};
