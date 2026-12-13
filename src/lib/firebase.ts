import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  Auth,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Firebase の Web 用設定値は公開されても問題ない識別子（アクセス制御はセキュリティルールで行う）。
// 別プロジェクトに向けるときは EXPO_PUBLIC_FIREBASE_* 環境変数で上書きする。
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "AIzaSyCzBqPDX_hvWP5HU8F-hfb9appmpfxxP3o",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "kyouseidb-6e400.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "kyouseidb-6e400",
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "kyouseidb-6e400.firebasestorage.app",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "303304465881",
  // AI（Firebase AI Logic）の呼び出しに必要。Firebase に登録済みの Web アプリの ID
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "1:303304465881:web:10dfcc05f6b62676ed4dc8",
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const createAuth = (): Auth => {
  try {
    // ログイン状態を端末に保存し、再起動しても同じ匿名アカウントを使う
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Fast Refresh などで 2 回目に呼ばれたときは初期化済みのものを使う
    return getAuth(app);
  }
};

export const auth = createAuth();
export const db = getFirestore(app);
export const storage = getStorage(app);
