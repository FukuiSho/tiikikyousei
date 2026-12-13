// https://docs.expo.dev/guides/using-firebase/#configure-metro
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Firebase JS SDK を React Native 向けビルド（package.json の "react-native" フィールド）で解決させる。
// package exports を有効にしたままだと firebase/auth がブラウザ版に解決され、
// 「Component auth has not been registered yet」で起動に失敗する。
config.resolver.sourceExts.push("cjs");
config.resolver.unstable_enablePackageExports = false;

module.exports = config;
