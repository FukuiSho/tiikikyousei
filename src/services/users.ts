import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "../lib/firebase";
import { myIdFromUid } from "../lib/ids";
import { toProfile, toSettings } from "../lib/mappers";
import type { ProfileInput, UserProfile, UserSettings } from "../lib/models";

export const profileRef = (uid: string) => doc(db, "users", uid);
export const settingsRef = (uid: string) => doc(db, "users", uid, "private", "settings");

export const subscribeProfile = (
  uid: string,
  onChange: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void
) =>
  onSnapshot(
    profileRef(uid),
    (snap) => onChange(snap.exists() ? toProfile(uid, snap.data()) : null),
    onError
  );

/**
 * 自分のプロフィールを購読する。以前のバージョンで作ってマイID がないときは足しておく。
 */
export const subscribeOwnProfile = (
  uid: string,
  onChange: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void
) => {
  let healed = false;
  return onSnapshot(
    profileRef(uid),
    (snap) => {
      if (snap.exists() && typeof snap.data().myId !== "string" && !healed) {
        healed = true;
        ensureMyId(uid).catch((error) => console.warn("マイID の保存に失敗しました", error));
      }
      onChange(snap.exists() ? toProfile(uid, snap.data()) : null);
    },
    onError
  );
};

export const subscribeSettings = (
  uid: string,
  onChange: (settings: UserSettings) => void,
  onError?: (error: Error) => void
) => onSnapshot(settingsRef(uid), (snap) => onChange(toSettings(snap.data())), onError);

const emptyToNull = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const cleanProfile = (input: ProfileInput) => ({
  displayName: input.displayName.trim(),
  iconURL: input.iconURL,
  iconPath: input.iconPath,
  oneMessage: input.oneMessage.trim(),
  gender: emptyToNull(input.gender),
  bloodType: emptyToNull(input.bloodType),
  birthday: emptyToNull(input.birthday),
  hometown: emptyToNull(input.hometown),
  worries: input.worries.trim(),
  selfIntroduction: input.selfIntroduction.trim(),
  tags: input.tags,
});

export const createProfile = (uid: string, input: ProfileInput) =>
  setDoc(profileRef(uid), {
    ...cleanProfile(input),
    myId: myIdFromUid(uid),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

export const updateProfile = (uid: string, input: ProfileInput) =>
  updateDoc(profileRef(uid), { ...cleanProfile(input), myId: myIdFromUid(uid), updatedAt: serverTimestamp() });

/** 以前のバージョンで作ったプロフィールにマイID を足す */
export const ensureMyId = (uid: string) =>
  updateDoc(profileRef(uid), { myId: myIdFromUid(uid), updatedAt: serverTimestamp() });

/** マイID で人を探す（ブロックの判定は呼び出し側で行う） */
export const findUsersByMyId = async (myId: string): Promise<UserProfile[]> => {
  const snap = await getDocs(query(collection(db, "users"), where("myId", "==", myId), limit(5)));
  return snap.docs.map((d) => toProfile(d.id, d.data()));
};

/** 複数人のプロフィールをまとめて読む（見つからない人は除く） */
export const fetchProfiles = async (uids: readonly string[]): Promise<UserProfile[]> => {
  const unique = [...new Set(uids)];
  const snaps = await Promise.all(unique.map((uid) => getDoc(profileRef(uid)).catch(() => null)));
  return snaps.flatMap((snap) => (snap?.exists() ? [toProfile(snap.id, snap.data())] : []));
};

/** 設定を保存する。ルールで両方の項目が必須なので常にそろえて書く */
const writeSettings = (
  uid: string,
  current: UserSettings,
  patch: { encounterEnabled?: boolean; blockedUserIds?: ReturnType<typeof arrayUnion> }
) =>
  setDoc(
    settingsRef(uid),
    {
      encounterEnabled: patch.encounterEnabled ?? current.encounterEnabled,
      blockedUserIds: patch.blockedUserIds ?? current.blockedUserIds,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

export const setEncounterEnabled = (uid: string, current: UserSettings, enabled: boolean) =>
  writeSettings(uid, current, { encounterEnabled: enabled });

export const blockUser = (uid: string, current: UserSettings, targetUid: string) =>
  writeSettings(uid, current, { blockedUserIds: arrayUnion(targetUid) });

export const unblockUser = (uid: string, current: UserSettings, targetUid: string) =>
  writeSettings(uid, current, { blockedUserIds: arrayRemove(targetUid) });
