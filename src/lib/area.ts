/** expo-location の reverseGeocodeAsync の結果のうち使う項目 */
export type GeocodedAddress = {
  region?: string | null;
  city?: string | null;
  subregion?: string | null;
  district?: string | null;
  street?: string | null;
  name?: string | null;
};

/**
 * 地名の表示（「大阪府大阪市北区」「東京都渋谷区」）。
 * 端末によって市区の入る項目が違うので、重複を除いてつなげる。分からなければ null。
 */
export const formatAreaName = (address: GeocodedAddress | null | undefined): string | null => {
  if (!address) return null;
  const parts: string[] = [];
  for (const value of [address.region, address.subregion, address.city, address.district]) {
    const v = value?.trim();
    if (!v || parts.includes(v)) continue;
    // 「大阪市」と「大阪市北区」のように片方がもう片方を含むときは長い方だけ残す
    const containedIndex = parts.findIndex((p) => v.includes(p) && p !== parts[0]);
    if (containedIndex >= 0) parts[containedIndex] = v;
    else if (!parts.some((p) => p.includes(v))) parts.push(v);
  }
  return parts.length > 0 ? parts.join("") : null;
};
