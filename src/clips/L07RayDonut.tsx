import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { E, Grain, Vignette, clamp, prog, rgba } from "../shared/util";

// L7 · Ray donut with callouts.
// A sunburst of thin rays opens, the rays pull back and a donut sweeps in over them segment by
// segment. A thin callout line runs from every segment to its own row, where the share counts up.

export type DonutPart = { value: number; name: string; tone: "accent" | "paper" | "dim" };
export type L07Props = BaseProps & {
  title: string;
  subtitle: string;
  parts: DonutPart[];
};

export const l07Defaults: Omit<L07Props, keyof BaseProps> = {
  title: "PAYMENT PLAN",
  subtitle: "Sample off plan tower, Business Bay",
  parts: [
    { value: 60, name: "on handover", tone: "accent" },
    { value: 30, name: "while it is built", tone: "paper" },
    { value: 10, name: "on booking", tone: "dim" },
  ],
};

export const L07_FRAMES = 318;

const CX = W / 2;
const CY = 760;
const R_IN = 168;
const R_OUT = 318;
const RAYS = 96;

const polar = (r: number, a: number) => [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;

export const L07RayDonut: React.FC<L07Props> = ({ palette, fonts, direction, title, subtitle, parts }) => {
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const total = parts.reduce((a, p) => a + p.value, 0);
  const colour = (t: DonutPart["tone"]) => (t === "accent" ? palette.accent : t === "paper" ? palette.paper : "#6c6862");

  // rays: burst out one after the other around the dial, then pull back to the hub
  const pull = prog(f, 56, 86, E.inOut);
  const spin = (f * 0.12 * Math.PI) / 180;

  // segments start at 12 o'clock and sweep in the reading direction
  const SEG0 = 62;
  const SEG_GAP = 34;
  let acc = 0;
  const segs = parts.map((p, i) => {
    const a0 = -Math.PI / 2 + s * (acc / total) * Math.PI * 2;
    acc += p.value;
    const a1 = -Math.PI / 2 + s * (acc / total) * Math.PI * 2;
    const sweep = prog(f, SEG0 + i * SEG_GAP, SEG0 + i * SEG_GAP + 30, E.inOut);
    // after everything is drawn, each segment steps forward once, in turn
    const popAt = 214 + i * 24;
    const pop = Math.max(0, 1 - Math.abs(f - popAt - 8) / 12);
    return { ...p, a0, a1, sweep, pop, mid: (a0 + a1) / 2, i };
  });

  const rMid = (R_IN + R_OUT) / 2;
  const thick = R_OUT - R_IN;
  const circ = 2 * Math.PI * rMid;

  // rows under the dial
  const ROW0 = 1260;
  const ROW_H = 170;
  const rowY = (i: number) => ROW0 + i * ROW_H;
  // the gutter and the row sit on the same side as the segment, so no line crosses the dial
  const onRight = (mid: number) => Math.cos(mid) > 0.05;
  const gutter = (i: number, mid: number) => (onRight(mid) ? W - 60 - i * 22 : 60 + i * 22);

  const titleIn = prog(f, 4, 24, E.outQuint);

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${CX}px ${CY}px, ${rgba(palette.accent, 0.16)}, ${rgba(palette.accent, 0)} 46%)` }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* rays */}
        {Array.from({ length: RAYS }, (_, k) => {
          const a = -Math.PI / 2 + s * ((k / RAYS) * Math.PI * 2 + spin);
          const grow = prog(f, 4 + k * 0.42, 22 + k * 0.42, E.outQuint);
          const long = k % 4 === 0;
          const rOuter = interpolate(pull, [0, 1], [long ? 410 : 360, R_IN - 14]) * grow;
          const rInner = 46;
          if (rOuter <= rInner) return null;
          const [x1, y1] = polar(rInner, a);
          const [x2, y2] = polar(rOuter, a);
          return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={palette.paper} strokeWidth={long ? 3 : 2} opacity={long ? 0.85 : 0.45} />;
        })}
        {/* outer tick ring, appears as the rays pull back */}
        {Array.from({ length: 60 }, (_, k) => {
          const a = (k / 60) * Math.PI * 2 - s * spin * 2;
          const [x1, y1] = polar(R_OUT + 26, a);
          const [x2, y2] = polar(R_OUT + (k % 5 === 0 ? 50 : 38), a);
          return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={palette.paper} strokeWidth={2} opacity={0.28 * pull} />;
        })}

        {/* donut segments */}
        {segs.map((g) => {
          const frac = (Math.abs(g.a1 - g.a0) / (Math.PI * 2)) * g.sweep;
          if (frac <= 0) return null;
          const ox = g.pop * 16 * Math.cos(g.mid);
          const oy = g.pop * 16 * Math.sin(g.mid);
          const startDeg = (Math.min(g.a0, s === 1 ? g.a0 : g.a0 - (Math.abs(g.a1 - g.a0)) * g.sweep) * 180) / Math.PI;
          return (
            <circle
              key={g.i}
              cx={CX + ox}
              cy={CY + oy}
              r={rMid}
              fill="none"
              stroke={colour(g.tone)}
              strokeWidth={thick + g.pop * 10}
              strokeDasharray={`${Math.max(0, frac * circ - 5)} ${circ}`}
              transform={`rotate(${startDeg} ${CX + ox} ${CY + oy})`}
            />
          );
        })}

        {/* callout lines: from the segment, out to the side gutter, down to the row */}
        {segs.map((g) => {
          const [sx, sy] = polar(R_OUT + 6, g.mid);
          const [ex, ey] = polar(R_OUT + 74, g.mid);
          const gx = gutter(g.i, g.mid);
          const ry = rowY(g.i) + 62;
          const rowX = onRight(g.mid) ? W - 150 : 150;
          const d = `M${sx} ${sy} L${ex} ${ey} L${gx} ${ey} L${gx} ${ry} L${rowX} ${ry}`;
          const draw = prog(f, SEG0 + g.i * SEG_GAP + 22, SEG0 + g.i * SEG_GAP + 58, E.inOut);
          return (
            <g key={g.i} opacity={draw > 0 ? 1 : 0}>
              <path d={d} fill="none" stroke={colour(g.tone)} strokeWidth={3} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} strokeLinejoin="round" />
              <circle cx={sx} cy={sy} r={9} fill={palette.ink} stroke={colour(g.tone)} strokeWidth={3} />
              <circle cx={rowX} cy={ry} r={9 * prog(f, SEG0 + g.i * SEG_GAP + 52, SEG0 + g.i * SEG_GAP + 62, E.back)} fill={colour(g.tone)} />
            </g>
          );
        })}

        {/* hub */}
        <circle cx={CX} cy={CY} r={30 + Math.sin(f / 6) * 3} fill={palette.accent} />
        <circle cx={CX} cy={CY} r={11} fill={palette.ink} />
      </svg>

      {/* title */}
      <div style={{ position: "absolute", top: 150, left: 84, right: 84, opacity: titleIn, transform: `translateY(${(1 - titleIn) * -30}px)` }}>
        <div style={{ fontFamily: fonts.display, fontSize: 124, lineHeight: 1, color: palette.paper }}>{title}</div>
        <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 44, marginTop: 18, color: palette.paperDim }}>{subtitle}</div>
      </div>

      {/* rows */}
      {segs.map((g) => {
        const at = SEG0 + g.i * SEG_GAP + 50;
        const inP = prog(f, at, at + 18, E.outQuint);
        const n = Math.round(interpolate(f, [at, at + 28], [0, g.value], { ...clamp, easing: E.outQuint }));
        const right = onRight(g.mid);
        return (
          <div
            key={g.i}
            style={{
              position: "absolute",
              top: rowY(g.i),
              [right ? "right" : "left"]: 190,
              display: "flex",
              flexDirection: right ? "row-reverse" : "row",
              alignItems: "baseline",
              gap: 30,
              direction: "ltr",
              opacity: inP,
              transform: `translateX(${(1 - inP) * (right ? 40 : -40)}px) scale(${1 + g.pop * 0.05})`,
              transformOrigin: right ? "100% 50%" : "0 50%",
            }}
          >
            <div style={{ fontFamily: fonts.display, fontSize: 136, lineHeight: 1, color: colour(g.tone) }}>{n}%</div>
            <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 54, color: palette.paper }}>{g.name}</div>
          </div>
        );
      })}
      <Vignette strength={0.4} />
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
