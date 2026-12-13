// app.json を土台に、ビルド時の環境変数だけを差し込む。
// Android の地図表示には Google Maps の API キーが必要（Expo Go では不要）。
module.exports = ({ config }) => {
  const androidMapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  if (!androidMapsKey) return config;
  return {
    ...config,
    android: {
      ...config.android,
      config: {
        ...(config.android?.config ?? {}),
        googleMaps: { apiKey: androidMapsKey },
      },
    },
  };
};
