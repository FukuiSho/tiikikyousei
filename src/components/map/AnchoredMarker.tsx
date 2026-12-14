import React, { useEffect, useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import { MapMarkerProps, Marker } from "react-native-maps";

import { useMarkerTracking } from "../../hooks/useMarkerTracking";

type Props = Omit<MapMarkerProps, "anchor" | "centerOffset" | "tracksViewChanges" | "children"> & {
  /** 見た目を決める値をつなげた文字列。変わったときだけ描き直す（useMarkerTracking） */
  signature: string;
  settleMs?: number;
  children: React.ReactNode;
};

/** Android（Google マップ）: 画像の下端の中央を座標に合わせる */
const BOTTOM_CENTER = { x: 0.5, y: 1 } as const;
/** 高さを測れないまま、この時間が過ぎたら表示だけはする（消えたままにしない） */
const REVEAL_FALLBACK_MS = 1200;

/**
 * 下端の中央（しっぽの先）を座標に合わせるマーカー。
 *
 * - Android（Google マップ）: anchor={x:0.5, y:1} で、マーカー画像の下端の中央が座標にくる。
 * - iOS（Apple マップ）: anchor は無視され、ビューの「中心」が座標に置かれる。
 *   そこで centerOffset={x:0, y:-高さ/2}（単位はポイント。負の値は上へ）で、ビューを高さの半分だけ上げ、下端を座標に合わせる。
 *   高さは文字の折り返しなどで変わるので、中身を onLayout で測る。
 * どちらの地図も、使わないほうの値は無視するので両方渡しておく（iOS で Google マップを使っても anchor が効く）。
 *
 * ずれは画面上で一定のポイント数なので、ズームで地図の縮尺が変わると「ずれて見える」。
 * 測り終えるまでは透明にして、ずれた位置を一瞬も見せない。
 * 測った高さは描き直しの署名に含め、Android では測ったあとの見た目で画像を作り直す。
 *
 * 中身は「しっぽの先がビューの下端ちょうど」になるように作ること（下の余白は禁止、左右の余白は対称に）。
 */
export function AnchoredMarker({ signature, settleMs, children, opacity = 1, ...rest }: Props) {
  const [height, setHeight] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);
  const measured = height > 0;
  const tracks = useMarkerTracking(`${signature}|${height}`, settleMs);

  useEffect(() => {
    if (measured) return;
    const timer = setTimeout(() => setGaveUp(true), REVEAL_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [measured]);

  const onLayout = (e: LayoutChangeEvent) => {
    // 0.5pt 単位にそろえ、小数の揺れで描き直しが続かないようにする
    const h = Math.round(e.nativeEvent.layout.height * 2) / 2;
    if (h > 0) setHeight(h);
  };

  return (
    <Marker
      {...rest}
      anchor={BOTTOM_CENTER}
      centerOffset={{ x: 0, y: -height / 2 }}
      tracksViewChanges={tracks}
      opacity={measured || gaveUp ? opacity : 0}
    >
      <View collapsable={false} onLayout={onLayout} style={styles.box}>
        {children}
      </View>
    </Marker>
  );
}

type TailProps = {
  /** しっぽの中の色（本体の背景と同じ） */
  fill: string;
  /** 縁取りの色。本体の縁取りと同じにすると、しっぽまで一続きの線になる */
  outline?: string;
  /** 縁取りの太さ（本体の borderWidth と同じ）。本体の下の縁に重ねて、つなぎ目を消す */
  outlineWidth?: number;
  halfWidth?: number;
  height?: number;
};

/**
 * 吹き出し・ピンのしっぽ（下向きの三角）。先端がこのビューの下端ちょうどにくる。
 * 縁取りは、外側の三角（縁の色）の上に、同じ形で一回り小さい三角（中の色）を重ねて作る。
 */
export function MarkerTail({ fill, outline, outlineWidth = 0, halfWidth = 8, height = 9 }: TailProps) {
  const hasOutline = !!outline && outlineWidth > 0;
  // 斜めの辺どうしの距離が outlineWidth になるよう、内側の三角の半幅を決める
  const inset = hasOutline ? (outlineWidth * Math.hypot(halfWidth, height)) / height : 0;
  const innerHalf = halfWidth - inset;
  const innerHeight = (innerHalf * height) / halfWidth;
  return (
    <View style={{ width: halfWidth * 2, height, marginTop: -outlineWidth }}>
      <View style={[styles.triangle, triangleSize(halfWidth, height), { borderTopColor: hasOutline ? outline : fill }]} />
      {hasOutline && (
        <View
          style={[
            styles.triangle,
            styles.inner,
            triangleSize(innerHalf, innerHeight),
            { left: inset, borderTopColor: fill },
          ]}
        />
      )}
    </View>
  );
}

const triangleSize = (half: number, height: number) => ({
  borderLeftWidth: half,
  borderRightWidth: half,
  borderTopWidth: height,
});

const styles = StyleSheet.create({
  box: { alignItems: "center" },
  triangle: {
    width: 0,
    height: 0,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  inner: { position: "absolute", top: 0 },
});
