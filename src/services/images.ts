import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Alert, Linking } from "react-native";

import { IMAGE_MAX_BYTES } from "../lib/constants";
import { storage } from "../lib/firebase";

export type PickedImage = { uri: string; width: number; height: number };

const openSettingsAlert = (what: string) =>
  Alert.alert(`${what}へのアクセスが許可されていません`, "設定アプリから許可してください。", [
    { text: "キャンセル", style: "cancel" },
    { text: "設定を開く", onPress: () => Linking.openSettings() },
  ]);

/** 写真ライブラリまたはカメラから 1 枚選ぶ。キャンセル時は null */
export const pickImage = async (
  source: "library" | "camera",
  options: { square?: boolean } = {}
): Promise<PickedImage | null> => {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    openSettingsAlert(source === "camera" ? "カメラ" : "写真");
    return null;
  }
  const pickerOptions: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: options.square ?? false,
    aspect: options.square ? [1, 1] : undefined,
    quality: 1,
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, width: asset.width, height: asset.height };
};

/** 「写真を撮る / ライブラリから選ぶ」を選ばせる */
export const chooseImageSource = (): Promise<"library" | "camera" | null> =>
  new Promise((resolve) => {
    Alert.alert("写真を追加", undefined, [
      { text: "写真を撮る", onPress: () => resolve("camera") },
      { text: "ライブラリから選ぶ", onPress: () => resolve("library") },
      { text: "キャンセル", style: "cancel", onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });

/** 長辺 maxEdge 以下に縮小して JPEG にする */
const shrink = async (image: PickedImage, maxEdge: number) => {
  const longest = Math.max(image.width, image.height);
  const actions: ImageManipulator.Action[] =
    longest > maxEdge
      ? [{ resize: image.width >= image.height ? { width: maxEdge } : { height: maxEdge } }]
      : [];
  return ImageManipulator.manipulateAsync(image.uri, actions, {
    compress: 0.75,
    format: ImageManipulator.SaveFormat.JPEG,
  });
};

const randomName = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;

/**
 * 画像を縮小して Storage の <folder>/<uid>/ にアップロードする。
 * 戻り値の path は削除用に Firestore へ保存する。
 */
export const uploadImage = async (
  image: PickedImage,
  folder: "posts" | "icons" | "memories",
  uid: string,
  maxEdge: number
): Promise<{ url: string; path: string }> => {
  const resized = await shrink(image, maxEdge);
  const blob = await (await fetch(resized.uri)).blob();
  if (blob.size >= IMAGE_MAX_BYTES) {
    throw new Error("画像のサイズが大きすぎます（5MB 未満にしてください）");
  }
  const path = `${folder}/${uid}/${randomName()}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  return { url: await getDownloadURL(storageRef), path };
};

/** 画像を削除する。すでに消えている場合などの失敗は無視する */
export const deleteImage = async (path: string | null | undefined): Promise<void> => {
  if (!path) return;
  try {
    await deleteObject(ref(storage, path));
  } catch (error) {
    console.warn("画像の削除に失敗しました", path, error);
  }
};
