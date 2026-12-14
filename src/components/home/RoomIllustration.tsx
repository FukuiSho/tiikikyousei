import React, { memo } from "react";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { colors, gradients } from "../../theme";
import type { DayPeriod } from "./homeLogic";

type Props = {
  width: number;
  height: number;
  /** 高さのうち壁が占める割合（残りが床） */
  wallRatio: number;
  period: DayPeriod;
  hour: number;
  minute: number;
};

/** 時間帯ごとの窓の空（色はテーマのものだけを使う） */
const SKY: Record<DayPeriod, { top: string; bottom: string; topOpacity: number }> = {
  morning: { top: gradients.sunrise[0], bottom: gradients.heroWash[1], topOpacity: 0.4 },
  day: { top: colors.sky, bottom: gradients.heroWash[1], topOpacity: 0.5 },
  evening: { top: gradients.sunrise[1], bottom: gradients.sunrise[0], topOpacity: 0.55 },
  night: { top: colors.text, bottom: colors.primaryDeep, topOpacity: 1 },
};

const FLAG_COLORS = [colors.primary, colors.accent, colors.sky] as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

type Pt = { x: number; y: number };

/** 2 次ベジェ曲線上の点 */
const quadPoint = (p0: Pt, c: Pt, p1: Pt, t: number): Pt => ({
  x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c.x + t ** 2 * p1.x,
  y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * c.y + t ** 2 * p1.y,
});

/** 根元 (bx, by) から角度 angle（0 で真上）に伸びる葉の形 */
const leafPath = (bx: number, by: number, angle: number, len: number, wid: number) => {
  const a = (angle * Math.PI) / 180;
  const tx = bx + Math.sin(a) * len;
  const ty = by - Math.cos(a) * len;
  const mx = (bx + tx) / 2;
  const my = (by + ty) / 2;
  const nx = Math.cos(a) * wid;
  const ny = Math.sin(a) * wid;
  return `M${r1(bx)},${r1(by)} Q${r1(mx + nx)},${r1(my + ny)} ${r1(tx)},${r1(ty)} Q${r1(mx - nx)},${r1(my - ny)} ${r1(bx)},${r1(by)} Z`;
};

/** 糸に三角の旗を吊るした飾り */
function Flags({
  from,
  to,
  sag,
  count,
  size,
  palette,
  opacities,
  stroke,
}: {
  from: Pt;
  to: Pt;
  sag: number;
  count: number;
  size: number;
  palette: readonly string[];
  opacities?: readonly number[];
  stroke: string;
}) {
  const control = { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + sag };
  return (
    <G>
      <Path
        d={`M${r1(from.x)},${r1(from.y)} Q${r1(control.x)},${r1(control.y)} ${r1(to.x)},${r1(to.y)}`}
        stroke={stroke}
        strokeWidth={1.2}
        fill="none"
      />
      {Array.from({ length: count }, (_, i) => {
        const p = quadPoint(from, control, to, (i + 0.5) / count);
        const half = size * 0.55;
        return (
          <Path
            key={i}
            d={`M${r1(p.x - half)},${r1(p.y)} L${r1(p.x + half)},${r1(p.y)} L${r1(p.x)},${r1(p.y + size)} Z`}
            fill={palette[i % palette.length]}
            fillOpacity={opacities ? opacities[i % opacities.length] : 0.85}
          />
        );
      })}
    </G>
  );
}

/** ようこそカードなどに使う旗飾り。幅に合わせて伸縮する */
export function Garland({ height = 30, count = 9, palette, opacities }: {
  height?: number;
  count?: number;
  palette: readonly string[];
  opacities?: readonly number[];
}) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 300 30" preserveAspectRatio="xMidYMin meet" pointerEvents="none">
      <Flags
        from={{ x: 4, y: 3 }}
        to={{ x: 296, y: 3 }}
        sag={10}
        count={count}
        size={14}
        palette={palette}
        opacities={opacities}
        stroke={palette[0]}
      />
    </Svg>
  );
}

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G fill={colors.surface} fillOpacity={0.9}>
      <Ellipse cx={x} cy={y} rx={9 * s} ry={4 * s} />
      <Ellipse cx={x + 4 * s} cy={y - 3 * s} rx={5.5 * s} ry={4.5 * s} />
      <Ellipse cx={x - 4 * s} cy={y - 1.5 * s} rx={4.5 * s} ry={3.5 * s} />
    </G>
  );
}

/**
 * 「あなたの部屋」の絵。壁・腰壁・窓・カーテン・額・時計・旗飾り・床・ラグ・ソファ・植物を
 * 平面的に描く。座標は実際の幅と高さから割り出し、小物の大きさは s で端末幅に合わせる。
 */
function RoomIllustrationBase({ width: w, height: h, wallRatio, period, hour, minute }: Props) {
  if (w <= 0 || h <= 0) return null;
  const s = Math.min(w, h) / 340;
  const wallH = h * wallRatio;
  const floorH = h - wallH;
  const sky = SKY[period];
  const bright = period === "morning" || period === "day";

  // 窓
  const winW = Math.min(w * 0.32, 150 * s);
  const winX = w * 0.1;
  const winY = wallH * 0.25;
  const winH = wallH * 0.4;
  const rodY = winY - 8 * s;
  const curtainBottom = winY + winH + 7 * s;

  // 腰壁
  const wainY = wallH * 0.73;
  const panelCount = Math.max(3, Math.round(w / (72 * s)));
  const panelGap = 8 * s;
  const panelW = (w - panelGap * (panelCount + 1)) / panelCount;

  // 額と時計
  const frameW = 54 * s;
  const frameH = 42 * s;
  const frameX = w * 0.53;
  const frameY = wallH * 0.36;
  const clockR = 15 * s;
  const clockX = w * 0.83;
  const clockY = wallH * 0.48;
  const hourAngle = (((hour % 12) + minute / 60) * 30 * Math.PI) / 180;
  const minuteAngle = (minute * 6 * Math.PI) / 180;

  // 床の板目（手前ほど広がる線）
  const vanishY = wallH - floorH * 2.4;
  const plankLines = Array.from({ length: 15 }, (_, i) => {
    const xTop = w / 2 + (i - 7) * (w / 11);
    const xBottom = w / 2 + (xTop - w / 2) * ((h - vanishY) / (wallH - vanishY));
    return { xTop, xBottom };
  });
  const seams = [0.14, 0.34, 0.6, 0.9].map((r) => wallH + floorH * r);

  // ソファ
  const sofaX = w * 0.06;
  const sofaW = Math.min(w * 0.4, 170 * s);
  const sofaTop = wallH - 26 * s;
  const sofaSeatY = wallH - 4 * s;

  // 植物
  const potX = w * 0.9;
  const potTop = wallH - 18 * s;
  const potH = 26 * s;
  const potW = 28 * s;
  const leaves = [
    { a: -52, l: 30, c: colors.primaryPressed },
    { a: -26, l: 42, c: colors.primary },
    { a: 2, l: 50, c: colors.primaryDeep },
    { a: 24, l: 40, c: colors.primary },
    { a: 50, l: 28, c: colors.primaryPressed },
  ];

  // ラグ
  const rugCx = w * 0.52;
  const rugCy = wallH + floorH * 0.6;
  const rugRx = w * 0.36;
  const rugRy = floorH * 0.25;

  return (
    <Svg width={w} height={h} pointerEvents="none">
      <Defs>
        <LinearGradient id={`wall-${period}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gradients.heroWash[0]} />
          <Stop offset="1" stopColor={gradients.heroWash[2]} />
        </LinearGradient>
        <LinearGradient id={`sky-${period}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky.top} stopOpacity={sky.topOpacity} />
          <Stop offset="1" stopColor={sky.bottom} />
        </LinearGradient>
        <LinearGradient id={`floor-${period}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.surfaceMuted} />
          <Stop offset="1" stopColor={colors.skeleton} />
        </LinearGradient>
        <LinearGradient id={`sun-${period}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.surface} stopOpacity={0.55} />
          <Stop offset="1" stopColor={colors.surface} stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {/* 壁と腰壁 */}
      <Rect x={0} y={0} width={w} height={wallH} fill={`url(#wall-${period})`} />
      <Rect x={0} y={wainY} width={w} height={wallH - wainY} fill={colors.surfaceMuted} />
      {Array.from({ length: panelCount }, (_, i) => (
        <Rect
          key={i}
          x={panelGap + i * (panelW + panelGap)}
          y={wainY + 7 * s}
          width={panelW}
          height={Math.max(0, wallH - wainY - 15 * s)}
          rx={3 * s}
          fill="none"
          stroke={colors.hairline}
          strokeWidth={1}
        />
      ))}
      <Rect x={0} y={wainY - 2 * s} width={w} height={4 * s} fill={colors.surface} />

      {/* 旗飾り */}
      <Flags
        from={{ x: w * 0.48, y: wallH * 0.1 }}
        to={{ x: w * 0.93, y: wallH * 0.08 }}
        sag={wallH * 0.1}
        count={7}
        size={12 * s}
        palette={FLAG_COLORS}
        stroke={colors.border}
      />

      {/* 窓 */}
      <Rect x={winX - 4 * s} y={winY - 4 * s} width={winW + 8 * s} height={winH + 8 * s} rx={6 * s} fill={colors.surface} />
      <Rect x={winX} y={winY} width={winW} height={winH} rx={3 * s} fill={`url(#sky-${period})`} />
      {period === "night" ? (
        <G>
          <Circle cx={winX + winW * 0.72} cy={winY + winH * 0.3} r={7 * s} fill={colors.surface} fillOpacity={0.95} />
          <Circle cx={winX + winW * 0.72 + 3.5 * s} cy={winY + winH * 0.3 - 2 * s} r={6 * s} fill={sky.top} />
          {[
            [0.2, 0.25],
            [0.36, 0.62],
            [0.86, 0.72],
            [0.58, 0.16],
          ].map(([fx, fy]) => (
            <Circle key={`${fx}`} cx={winX + winW * fx} cy={winY + winH * fy} r={1.2 * s} fill={colors.surface} fillOpacity={0.8} />
          ))}
        </G>
      ) : period === "evening" ? (
        <Circle cx={winX + winW * 0.68} cy={winY + winH * 0.82} r={10 * s} fill={colors.accent} fillOpacity={0.6} />
      ) : (
        <G>
          <Circle
            cx={winX + winW * 0.76}
            cy={winY + winH * (period === "morning" ? 0.62 : 0.26)}
            r={7 * s}
            fill={period === "morning" ? colors.accent : colors.surface}
            fillOpacity={period === "morning" ? 0.45 : 0.9}
          />
          <Cloud x={winX + winW * 0.3} y={winY + winH * 0.35} s={s} />
          <Cloud x={winX + winW * 0.62} y={winY + winH * 0.72} s={s * 0.8} />
        </G>
      )}
      <Line x1={winX + winW / 2} y1={winY} x2={winX + winW / 2} y2={winY + winH} stroke={colors.surface} strokeWidth={3.5 * s} />
      <Line x1={winX} y1={winY + winH * 0.45} x2={winX + winW} y2={winY + winH * 0.45} stroke={colors.surface} strokeWidth={3.5 * s} />
      <Rect x={winX - 10 * s} y={winY + winH + 3 * s} width={winW + 20 * s} height={5 * s} rx={2.5 * s} fill={colors.surface} />

      {/* カーテン */}
      <Line x1={winX - 16 * s} y1={rodY} x2={winX + winW + 16 * s} y2={rodY} stroke={colors.textMuted} strokeWidth={2.2 * s} strokeLinecap="round" />
      <Path
        d={`M${r1(winX - 13 * s)},${r1(rodY)} L${r1(winX + winW * 0.2)},${r1(rodY)} Q${r1(winX + winW * 0.04)},${r1(winY + winH * 0.55)} ${r1(winX + winW * 0.03)},${r1(curtainBottom)} L${r1(winX - 13 * s)},${r1(curtainBottom)} Z`}
        fill={colors.accentSoft}
      />
      <Path
        d={`M${r1(winX + winW + 13 * s)},${r1(rodY)} L${r1(winX + winW * 0.8)},${r1(rodY)} Q${r1(winX + winW * 0.96)},${r1(winY + winH * 0.55)} ${r1(winX + winW * 0.97)},${r1(curtainBottom)} L${r1(winX + winW + 13 * s)},${r1(curtainBottom)} Z`}
        fill={colors.accentSoft}
      />
      <Line x1={winX - 3 * s} y1={rodY + 4 * s} x2={winX - 3 * s} y2={curtainBottom - 2 * s} stroke={colors.accent} strokeOpacity={0.18} strokeWidth={1.5 * s} />
      <Line x1={winX + winW + 3 * s} y1={rodY + 4 * s} x2={winX + winW + 3 * s} y2={curtainBottom - 2 * s} stroke={colors.accent} strokeOpacity={0.18} strokeWidth={1.5 * s} />

      {/* 額 */}
      <Rect x={frameX} y={frameY} width={frameW} height={frameH} rx={3 * s} fill={colors.surface} stroke={colors.border} strokeWidth={1} />
      <Rect x={frameX + 4 * s} y={frameY + 4 * s} width={frameW - 8 * s} height={frameH - 8 * s} rx={2 * s} fill={colors.accentSoft} />
      <Circle cx={frameX + frameW * 0.7} cy={frameY + frameH * 0.36} r={4 * s} fill={colors.accent} fillOpacity={0.8} />
      <Path
        d={`M${r1(frameX + 4 * s)},${r1(frameY + frameH - 4 * s)} Q${r1(frameX + frameW * 0.3)},${r1(frameY + frameH * 0.38)} ${r1(frameX + frameW * 0.62)},${r1(frameY + frameH - 4 * s)} Z`}
        fill={colors.primary}
        fillOpacity={0.75}
      />
      <Path
        d={`M${r1(frameX + frameW * 0.38)},${r1(frameY + frameH - 4 * s)} Q${r1(frameX + frameW * 0.7)},${r1(frameY + frameH * 0.5)} ${r1(frameX + frameW - 4 * s)},${r1(frameY + frameH - 4 * s)} Z`}
        fill={colors.primaryDeep}
        fillOpacity={0.7}
      />

      {/* 時計（今の時刻を指す） */}
      <Circle cx={clockX} cy={clockY} r={clockR} fill={colors.surface} stroke={colors.border} strokeWidth={2 * s} />
      {[0, 1, 2, 3].map((q) => {
        const a = (q * Math.PI) / 2;
        return (
          <Line
            key={q}
            x1={clockX + Math.sin(a) * clockR * 0.72}
            y1={clockY - Math.cos(a) * clockR * 0.72}
            x2={clockX + Math.sin(a) * clockR * 0.86}
            y2={clockY - Math.cos(a) * clockR * 0.86}
            stroke={colors.textMuted}
            strokeWidth={1.4 * s}
            strokeLinecap="round"
          />
        );
      })}
      <Line
        x1={clockX}
        y1={clockY}
        x2={clockX + Math.sin(hourAngle) * clockR * 0.45}
        y2={clockY - Math.cos(hourAngle) * clockR * 0.45}
        stroke={colors.primaryDeep}
        strokeWidth={2.2 * s}
        strokeLinecap="round"
      />
      <Line
        x1={clockX}
        y1={clockY}
        x2={clockX + Math.sin(minuteAngle) * clockR * 0.68}
        y2={clockY - Math.cos(minuteAngle) * clockR * 0.68}
        stroke={colors.text}
        strokeWidth={1.5 * s}
        strokeLinecap="round"
      />
      <Circle cx={clockX} cy={clockY} r={1.6 * s} fill={colors.accent} />

      {/* 床 */}
      <Rect x={0} y={wallH} width={w} height={floorH} fill={`url(#floor-${period})`} />
      {plankLines.map(({ xTop, xBottom }, i) => (
        <Line key={i} x1={xTop} y1={wallH} x2={xBottom} y2={h} stroke={colors.hairline} strokeWidth={1} />
      ))}
      {seams.map((y) => (
        <Line key={y} x1={0} y1={y} x2={w} y2={y} stroke={colors.hairline} strokeWidth={1} />
      ))}
      <Rect x={0} y={wallH - 5 * s} width={w} height={5 * s} fill={colors.surface} />
      <Line x1={0} y1={wallH} x2={w} y2={wallH} stroke={colors.border} strokeWidth={1} />

      {/* 窓から差し込む光 */}
      {bright ? (
        <Path
          d={`M${r1(winX + winW * 0.08)},${r1(wallH + 2)} L${r1(winX + winW * 0.92)},${r1(wallH + 2)} L${r1(winX + winW * 1.35)},${r1(wallH + floorH * 0.5)} L${r1(winX + winW * 0.42)},${r1(wallH + floorH * 0.5)} Z`}
          fill={`url(#sun-${period})`}
        />
      ) : null}

      {/* ラグ */}
      <Ellipse cx={rugCx} cy={rugCy} rx={rugRx} ry={rugRy} fill={colors.primary} fillOpacity={0.13} />
      <Ellipse
        cx={rugCx}
        cy={rugCy}
        rx={Math.max(0, rugRx - 10 * s)}
        ry={Math.max(0, rugRy - 7 * s)}
        fill="none"
        stroke={colors.surface}
        strokeWidth={2 * s}
        strokeDasharray={`${6 * s} ${5 * s}`}
      />

      {/* ソファ */}
      <Ellipse cx={sofaX + sofaW / 2} cy={sofaSeatY + 16 * s} rx={sofaW * 0.5} ry={4 * s} fill={colors.hairline} />
      {/* 下地を白で塗ってから色を重ね、後ろの腰壁が透けないようにする */}
      <Rect x={sofaX + 8 * s} y={sofaTop} width={sofaW - 16 * s} height={30 * s} rx={10 * s} fill={colors.surface} />
      <Rect x={sofaX + 8 * s} y={sofaTop} width={sofaW - 16 * s} height={30 * s} rx={10 * s} fill={colors.primary} fillOpacity={0.3} />
      <Rect x={sofaX + 6 * s} y={sofaSeatY} width={sofaW - 12 * s} height={14 * s} rx={5 * s} fill={colors.surface} />
      <Rect x={sofaX + 6 * s} y={sofaSeatY} width={sofaW - 12 * s} height={14 * s} rx={5 * s} fill={colors.primary} fillOpacity={0.24} />
      <Line x1={sofaX + sofaW / 2} y1={sofaSeatY + 2 * s} x2={sofaX + sofaW / 2} y2={sofaSeatY + 12 * s} stroke={colors.surface} strokeOpacity={0.7} strokeWidth={1.2 * s} />
      {[sofaX, sofaX + sofaW - 14 * s].map((ax) => (
        <G key={ax}>
          <Rect x={ax} y={sofaTop + 10 * s} width={14 * s} height={30 * s} rx={7 * s} fill={colors.surface} />
          <Rect x={ax} y={sofaTop + 10 * s} width={14 * s} height={30 * s} rx={7 * s} fill={colors.primary} fillOpacity={0.36} />
        </G>
      ))}
      <Rect
        x={sofaX + 20 * s}
        y={sofaTop + 6 * s}
        width={20 * s}
        height={16 * s}
        rx={5 * s}
        fill={colors.accent}
        fillOpacity={0.55}
        transform={`rotate(-8 ${r1(sofaX + 30 * s)} ${r1(sofaTop + 14 * s)})`}
      />

      {/* 植物 */}
      <Ellipse cx={potX} cy={potTop + potH + 2 * s} rx={potW * 0.7} ry={3.5 * s} fill={colors.hairline} />
      {leaves.map((leaf) => (
        <Path key={leaf.a} d={leafPath(potX, potTop + 2 * s, leaf.a, leaf.l * s, 7 * s)} fill={leaf.c} />
      ))}
      <Path
        d={`M${r1(potX - potW / 2)},${r1(potTop)} L${r1(potX + potW / 2)},${r1(potTop)} L${r1(potX + potW * 0.36)},${r1(potTop + potH)} L${r1(potX - potW * 0.36)},${r1(potTop + potH)} Z`}
        fill={colors.accent}
      />
      <Rect x={potX - potW / 2 - 2 * s} y={potTop - 2 * s} width={potW + 4 * s} height={6 * s} rx={2 * s} fill={colors.accent} />
      <Rect x={potX - potW / 2 - 2 * s} y={potTop + 3 * s} width={potW + 4 * s} height={1.5 * s} fill={colors.text} fillOpacity={0.08} />
    </Svg>
  );
}

/** 絵は時刻が変わったときだけ描き直す（訪問者の動きでは描き直さない） */
export const RoomIllustration = memo(RoomIllustrationBase);
