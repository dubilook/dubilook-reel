import { colourOn, gradStops, isV2, setOf, solidGround } from "../shared/v2";
import { emWidth, fitLine } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { Digits, widestDigits } from "../shared/Digits";
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BaseProps, H, SAFE_BOTTOM, W, dirSign } from "../shared/props";
import { E, Grain, Vignette, clamp, prog, rgba, mix } from "../shared/util";

// L7 · Ray donut with callouts.
// A sunburst of thin rays opens, the rays pull back and a donut sweeps in over them segment by
// segment. A thin callout line runs from every segment to its own row, where the share counts up.

export type DonutPart = { value: number; name: string; tone: "accent" | "paper" | "dim" };
export type L07Props = BaseProps & {
  title: string;
  subtitle: string;
  parts: DonutPart[];
  /** written after every value: "%" for shares, "" for plain counts */
  unit: string;
  /** target length in frames; the hold on the finished dial and the last hold stretch or shrink to meet it */
  frames?: number;
};

export const l07Defaults: Omit<L07Props, keyof BaseProps> = {
  title: "PAYMENT PLAN",
  unit: "%",
  subtitle: "Sample off plan tower, Business Bay",
  parts: [
    { value: 60, name: "on handover", tone: "accent" },
    { value: 30, name: "while it is built", tone: "paper" },
    { value: 10, name: "on booking", tone: "dim" },
  ],
};

const CX = W / 2;
const RAYS = 96;
const SEG0 = 62;
const SEG_GAP = 34;
const TOP = 250; // the title starts inside the Instagram safe area
const TITLE_H = 200;

/** when the parts step forward one by one, and when the clip ends: both follow the number of parts (2 to 5) */
const clock = (n: number) => {
  const POP0 = SEG0 + (n - 1) * SEG_GAP + 84;
  return { POP0, natural: POP0 + (n - 1) * 24 + 56 };
};
/** natural clock: 10.6 s for three parts, 34 frames more or less for each part. Elastic: the hold on the finished dial
 *  before the parts step forward, and the last hold. */
/** [harakat 09] Reading: title, line and every row with its value stand from the moment the last row has counted
 *  (6 frames before the parts step forward) to the end. */
export const l07Timing = (p: Pick<L07Props, "parts" | "frames"> & Partial<Pick<L07Props, "title" | "subtitle" | "unit">>): Timing => {
  const c = clock(Math.max(1, p.parts.length));
  return {
    natural: c.natural,
    elastic: [[c.POP0 - 22, c.POP0 - 2], [c.natural - 36, c.natural]],
    stretch: 4,
    squeeze: 0.4,
    reads: [read([p.title, p.subtitle, ...p.parts.map((x) => `${x.value}${p.unit ?? ""} ${x.name}`)], c.POP0 - 6, c.natural - CUT_GUARD, { rtl: rtlOf(p), figure: true })],
  };
};
export const l07Duration = durationOf(l07Timing);
export const l07Range = rangeOf(l07Timing);
export const L07_FRAMES = clock(3).natural;

/** Instagram safe area [owner 8 Dec 2026]: title, dial and every row sit between y 250 and y 1500. The rows get
 *  lower as the parts get more, and the dial takes the room that is left. */
const layoutOf = (n: number) => {
  const ROW_H = n <= 2 ? 150 : n === 3 ? 120 : n === 4 ? 100 : 92;
  const outer = Math.min(368, (SAFE_BOTTOM - TOP - TITLE_H - n * ROW_H - 36) / 2); // the dial with its tick ring
  const k = outer / 368;
  return { ROW_H, k, CY: TOP + TITLE_H + outer, ROW0: TOP + TITLE_H + 2 * outer + 30, R_IN: 168 * k, R_OUT: 318 * k };
};

const L07Clip: React.FC<L07Props> = ({ theme, direction, title, subtitle, parts, unit }) => {
  const { palette, fonts } = theme;
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const { ROW_H, k, CY, ROW0, R_IN, R_OUT } = layoutOf(parts.length);
  const { POP0 } = clock(parts.length);
  const polar = (r: number, a: number) => [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;
  const colour = (t: DonutPart["tone"]) => (t === "accent" ? palette.accent : t === "paper" ? palette.paper : mix(palette.ink, palette.paperDim, 0.62));

  // rang-05 proposal: with a v2 theme every segment takes its own colour of the set, the rays run through the hero gradient
  const v2 = isV2(theme);
  const inkG = solidGround(palette.ink);
  const segC = (g: { tone: DonutPart["tone"]; i: number }) => (v2 ? colourOn(theme, inkG, g.i, 3) : colour(g.tone));
  // segments and lines are graphics: they keep the pure colour of the set; the numbers take a readable step of it
  const segG = (g: { tone: DonutPart["tone"]; i: number }) => (v2 ? setOf(theme)[g.i % setOf(theme).length] : colour(g.tone));
  const heroStops = gradStops(theme, "hero") ?? setOf(theme).slice(0, 3);
  // rays: burst out one after the other around the dial, then pull back to the hub
  const pull = prog(f, 56, 86, E.inOut);
  const spin = (f * 0.12 * Math.PI) / 180;

  // segments start at 12 o'clock and sweep in the reading direction
  let acc = 0;
  const segs = parts.map((p, i) => {
    const a0 = -Math.PI / 2 + s * (acc / total) * Math.PI * 2;
    acc += p.value;
    const a1 = -Math.PI / 2 + s * (acc / total) * Math.PI * 2;
    const sweep = prog(f, SEG0 + i * SEG_GAP, SEG0 + i * SEG_GAP + 30, E.inOut);
    // after everything is drawn, each segment steps forward once, in turn
    const popAt = POP0 + i * 24;
    const pop = Math.max(0, 1 - Math.abs(f - popAt - 8) / 12);
    return { ...p, a0, a1, sweep, pop, mid: (a0 + a1) / 2, i };
  });

  const rMid = (R_IN + R_OUT) / 2;
  const thick = R_OUT - R_IN;
  const circ = 2 * Math.PI * rMid;

  // rows under the dial
  const rowY = (i: number) => ROW0 + i * ROW_H;
  const numSize = Math.round(ROW_H * 0.8);
  const nameBase = Math.round(ROW_H * (parts.length >= 4 ? 0.4 : 0.37));
  // the widest number of the rows: every name is sized so number and name end before the button rail
  const numEm = Math.max(...parts.map((p) => emWidth(widestDigits(`${p.value}${unit}`, fonts.display), fonts.display)));
  const nameSize = Math.min(...parts.map((p) => fitLine(p.name, fonts.text, nameBase, 700 - numEm * numSize - 30, 700)));
  // the gutter and the row sit on the same side as the segment, so no line crosses the dial
  const onRight = (mid: number) => Math.cos(mid) > 0.05;
  const gutter = (i: number, mid: number) => (onRight(mid) ? W - 60 - i * 22 : 60 + i * 22);

  const titleIn = prog(f, 4, 24, E.outQuint);

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${CX}px ${CY}px, ${rgba(palette.accent, 0.16)}, ${rgba(palette.accent, 0)} 46%)` }} />
      {v2 ? (
        <AbsoluteFill
          style={{
            background: heroStops
              .map((c, q) => `radial-gradient(circle at ${CX + Math.cos(f / 40 + (q * Math.PI * 2) / heroStops.length) * 260}px ${CY + Math.sin(f / 40 + (q * Math.PI * 2) / heroStops.length) * 200}px, ${rgba(c, 0.22)}, ${rgba(c, 0)} 34%)`)
              .join(", "),
          }}
        />
      ) : null}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {v2 ? (
          <defs>
            <linearGradient id="r5rays" gradientUnits="userSpaceOnUse" x1={CX - 420} y1={CY - 420} x2={CX + 420} y2={CY + 420}>
              {heroStops.map((c, q) => (
                <stop key={q} offset={q / (heroStops.length - 1)} stopColor={c} />
              ))}
            </linearGradient>
          </defs>
        ) : null}
        {/* rays */}
        {Array.from({ length: RAYS }, (_, q) => {
          const a = -Math.PI / 2 + s * ((q / RAYS) * Math.PI * 2 + spin);
          const grow = prog(f, 4 + q * 0.42, 22 + q * 0.42, E.outQuint);
          const long = q % 4 === 0;
          const rOuter = interpolate(pull, [0, 1], [(long ? 410 : 360) * k, R_IN - 14 * k]) * grow;
          const rInner = 46 * k;
          if (rOuter <= rInner) return null;
          const [x1, y1] = polar(rInner, a);
          const [x2, y2] = polar(rOuter, a);
          return <line key={q} x1={x1} y1={y1} x2={x2} y2={y2} stroke={v2 ? "url(#r5rays)" : palette.paper} strokeWidth={long ? 3 : 2} opacity={long ? (v2 ? 0.95 : 0.85) : v2 ? 0.6 : 0.45} />;
        })}
        {/* outer tick ring, appears as the rays pull back */}
        {Array.from({ length: 60 }, (_, q) => {
          const a = (q / 60) * Math.PI * 2 - s * spin * 2;
          const [x1, y1] = polar(R_OUT + 26 * k, a);
          const [x2, y2] = polar(R_OUT + (q % 5 === 0 ? 50 : 38) * k, a);
          return <line key={q} x1={x1} y1={y1} x2={x2} y2={y2} stroke={palette.paper} strokeWidth={2} opacity={0.28 * pull} />;
        })}

        {/* donut segments */}
        {segs.map((g) => {
          const frac = (Math.abs(g.a1 - g.a0) / (Math.PI * 2)) * g.sweep;
          if (frac <= 0) return null;
          const ox = g.pop * 16 * k * Math.cos(g.mid);
          const oy = g.pop * 16 * k * Math.sin(g.mid);
          const startDeg = (Math.min(g.a0, s === 1 ? g.a0 : g.a0 - (Math.abs(g.a1 - g.a0)) * g.sweep) * 180) / Math.PI;
          return (
            <circle
              key={g.i}
              cx={CX + ox}
              cy={CY + oy}
              r={rMid}
              fill="none"
              stroke={segG(g)}
              strokeWidth={thick + g.pop * 10 * k}
              strokeDasharray={`${Math.max(0, frac * circ - 5)} ${circ}`}
              transform={`rotate(${startDeg} ${CX + ox} ${CY + oy})`}
            />
          );
        })}

        {/* callout lines: from the segment, out to the side gutter, down to the row */}
        {segs.map((g) => {
          const [sx, sy] = polar(R_OUT + 6, g.mid);
          const [ex, ey] = polar(R_OUT + 74 * k, g.mid);
          const gx = gutter(g.i, g.mid);
          const ry = rowY(g.i) + numSize * 0.46;
          const rowX = onRight(g.mid) ? W - 150 : 150;
          const d = `M${sx} ${sy} L${ex} ${ey} L${gx} ${ey} L${gx} ${ry} L${rowX} ${ry}`;
          const draw = prog(f, SEG0 + g.i * SEG_GAP + 22, SEG0 + g.i * SEG_GAP + 58, E.inOut);
          return (
            <g key={g.i} opacity={draw > 0 ? 1 : 0}>
              <path d={d} fill="none" stroke={segG(g)} strokeWidth={3} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} strokeLinejoin="round" />
              <circle cx={sx} cy={sy} r={9} fill={palette.ink} stroke={segC(g)} strokeWidth={3} />
              <circle cx={rowX} cy={ry} r={9 * prog(f, SEG0 + g.i * SEG_GAP + 52, SEG0 + g.i * SEG_GAP + 62, E.back)} fill={segC(g)} />
            </g>
          );
        })}

        {/* hub */}
        <circle cx={CX} cy={CY} r={(30 + Math.sin(f / 6) * 3) * k} fill={palette.accent} />
        <circle cx={CX} cy={CY} r={11 * k} fill={palette.ink} />
      </svg>

      {/* title */}
      <div style={{ position: "absolute", top: TOP, left: 84, right: 84, opacity: titleIn, transform: `translateY(${(1 - titleIn) * -30}px)` }}>
        <div style={{ fontFamily: fonts.display, fontSize: fitLine(title, fonts.display, 112, W - 168), lineHeight: 1, whiteSpace: "nowrap", color: palette.paper }}>{title}</div>
        <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: fitLine(subtitle, fonts.text, 44, W - 168, 600), whiteSpace: "nowrap", marginTop: 16, color: palette.paperDim }}>{subtitle}</div>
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
            <div style={{ fontFamily: fonts.display, fontSize: numSize, lineHeight: 1, whiteSpace: "nowrap", color: segC(g) }}><Digits text={n} family={fonts.display} />{unit}</div>
            <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: nameSize, whiteSpace: "nowrap", color: palette.paper }}>{g.name}</div>
          </div>
        );
      })}
      <Vignette theme={theme} strength={0.4} />
      <Grain theme={theme} opacity={0.07} />
    </AbsoluteFill>
  );
};

export const L07RayDonut = timed(L07Clip, l07Timing);
