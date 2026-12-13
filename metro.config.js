// https://docs.expo.dev/guides/using-firebase/#configure-metro
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Firebase JS SDK を React Native 向けビルド（package.json の "react-native" フィールド）で解決させる。
// package exports を有効にしたままだと firebase/auth がブラウザ版に解決され、
// 「Component auth has not been registered yet」で起動に失敗する。
config.resolver.sourceExts.push("cjs");
// RN 0.88 以降は react-native/setup-env などを package exports で解決するため、無効化は Firebase だけに限定する
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (/^@?firebase(\/|$)/.test(moduleName)) {
    return context.resolveRequest({ ...context, unstable_enablePackageExports: false }, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
