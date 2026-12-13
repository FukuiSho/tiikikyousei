import {
  arrayRemove,
  arrayUnion,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "../lib/firebase";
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

export const updateProfile = (uid: string, input: ProfileInput) =>
  updateDoc(profileRef(uid), { ...cleanProfile(input), updatedAt: serverTimestamp() });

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
