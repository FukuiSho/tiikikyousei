// firebase/auth の型定義には React Native 版の getReactNativePersistence が含まれないため補う。
// 実体は Metro が @firebase/auth の "react-native" エントリ（dist/rn）から読み込む（metro.config.js 参照）。
import type { Persistence } from "firebase/auth";

declare module "firebase/auth" {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
