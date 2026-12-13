import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  endAt,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAt,
  updateDoc,
  where,
} from "firebase/firestore";

import { NEARBY_POSTS_LIMIT, POST_IMAGE_MAX_EDGE } from "../lib/constants";
import { db } from "../lib/firebase";
import { encodeGeohash, filterWithinRadius, geohashRanges, LatLng } from "../lib/geo";
import { byNewest, toPost } from "../lib/mappers";
import type { Post, UserProfile } from "../lib/models";
import type { ReactionType } from "../lib/reactions";
import { deleteImage, PickedImage, uploadImage } from "./images";

const postsCol = () => collection(db, "posts");
export const postRef = (postId: string) => doc(db, "posts", postId);

/**
 * 中心から radiusM 以内の投稿をリアルタイムで購読する。
 * ジオハッシュの範囲ごとにクエリを張り、結果をまとめて距離で絞り込み、新しい順に返す。
 */
export const subscribeNearbyPosts = (
  center: LatLng,
  radiusM: number,
  onChange: (posts: Post[]) => void,
  onError?: (error: Error) => void
): (() => void) => {
  const ranges = geohashRanges(center, radiusM);
  const results: Post[][] = ranges.map(() => []);
  let ready = 0;
  const loaded = ranges.map(() => false);

  const emit = () => {
    const unique = new Map<string, Post>();
    for (const posts of results) for (const p of posts) unique.set(p.id, p);
    const nearby = filterWithinRadius([...unique.values()], center, radiusM)
      .sort(byNewest)
      .slice(0, NEARBY_POSTS_LIMIT);
    onChange(nearby);
  };

  const unsubscribes = ranges.map(([start, end], index) =>
    onSnapshot(
      query(postsCol(), orderBy("geohash"), startAt(start), endAt(end), limit(NEARBY_POSTS_LIMIT * 2)),
      (snap) => {
        results[index] = snap.docs
          .map((d) => toPost(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter((p): p is Post => p !== null);
        if (!loaded[index]) {
          loaded[index] = true;
          ready += 1;
        }
        // すべての範囲がそろってから最初の結果を出す（表示のちらつき防止）
        if (ready === ranges.length) emit();
      },
      onError
    )
  );

  return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
};

export const subscribePost = (
  postId: string,
  onChange: (post: Post | null) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    postRef(postId),
    (snap) => onChange(snap.exists() ? toPost(snap.id, snap.data({ serverTimestamps: "estimate" })) : null),
    onError
  );

/** 自分の投稿（新しい順） */
export const subscribeMyPosts = (
  uid: string,
  onChange: (posts: Post[]) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    query(postsCol(), where("authorId", "==", uid)),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => toPost(d.id, d.data({ serverTimestamps: "estimate" })))
          .filter((p): p is Post => p !== null)
          .sort(byNewest)
      ),
    onError
  );

export type NewPostInput = {
  text: string;
  image: PickedImage | null;
  location: LatLng;
  author: UserProfile;
};

/** 投稿する（画像があれば先にアップロードする）。作成した投稿の ID を返す */
export const createPost = async ({ text, image, location, author }: NewPostInput): Promise<string> => {
  const ref = doc(postsCol());
  const uploaded = image ? await uploadImage(image, "posts", author.uid, POST_IMAGE_MAX_EDGE) : null;
  try {
    await setDoc(ref, {
      authorId: author.uid,
      authorName: author.displayName,
      authorIconURL: author.iconURL,
      text: text.trim(),
      imageURL: uploaded?.url ?? null,
      imagePath: uploaded?.path ?? null,
      lat: location.latitude,
      lng: location.longitude,
      geohash: encodeGeohash(location),
      createdAt: serverTimestamp(),
      reactions: {},
    });
  } catch (error) {
    // 投稿の保存に失敗したら、アップロード済みの画像を残さない
    await deleteImage(uploaded?.path);
    throw error;
  }
  return ref.id;
};

/** 自分の投稿を、返信と画像も含めて削除する */
export const deletePost = async (post: Pick<Post, "id" | "imagePath">): Promise<void> => {
  const replies = await getDocs(collection(db, "posts", post.id, "replies"));
  // 他人の返信を消すときはルールが投稿を参照する（get）ため、バッチにまとめず 1 件ずつ消す
  for (let i = 0; i < replies.docs.length; i += 20) {
    await Promise.all(replies.docs.slice(i, i + 20).map((d) => deleteDoc(d.ref)));
  }
  await deleteDoc(postRef(post.id));
  await deleteImage(post.imagePath);
};

/** 自分のリアクションを付ける／外す（null で外す） */
export const setPostReaction = (postId: string, uid: string, type: ReactionType | null) =>
  updateDoc(postRef(postId), { [`reactions.${uid}`]: type ?? deleteField() });
