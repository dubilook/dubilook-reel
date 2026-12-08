import { GroundV2, colourOn, groundAt, heroOf, isLight as isLightV2, isV2, numberOn, setOf, solidGround, textOn } from "../shared/v2";
import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BaseProps, Theme, dirSign } from "../shared/props";
import { E, Grain, lerp, mix, prog, rgba } from "../shared/util";

// CHANNEL LOOP · the moving visual of the permanent landing post in the channel.
// Built on the full L02 set (slash wipe, colour field flip), second version [owner 7 Dec 2026]:
// - every word owns one colour field; between every two beats a DIFFERENT transition:
//   fan, slash bundle, blinds, split, converge. None is used twice in the loop.
// - every transition is a bundle: several bands of different widths, colours and speeds, with thin
//   lines that run with them. Nothing moves as one rigid block.
// - the ground never stands still: rings that keep growing, diagonal guide lines that drift, two
//   translucent bands, a moving light, faint grain.
// - every word has its own way in and the same way out: masked rise, a band that uncovers it,
//   a slide through a slanted window, a drop. A word is never cut while it stands.
// - the closing line is uncovered by bands that meet in the middle and open onto it.
// It is a loop, it starts on a full «Buyers.» and it reads the frame size (1:1 and 16:9).

export type ChannelLoopProps = BaseProps & {
  /** one word per beat, each on its own colour field */
  words: string[];
  /** the line that lands last and holds; one entry per line on a square frame */
  closing: string[];
  /** frames each word owns */
  wordFrames: number;
  /** frames the closing line owns */
  closingFrames: number;
  /** wordmark for a dark ground and for a light ground, under `public/`. Never recoloured or stretched. */
  logoOnDark: string;
  logoOnLight: string;
  /** ground of the closing beat */
  closingGround: "ink" | "paper";
};

export const channelLoopDefaults: Omit<ChannelLoopProps, keyof BaseProps> = {
  words: ["Buyers.", "Sellers.", "Investors.", "Brokers."],
  closing: ["One", "community."],
  wordFrames: 54,
  closingFrames: 81,
  logoOnDark: "assets/brand/logo-dark-bg.png",
  logoOnLight: "assets/brand/logo-light-bg.png",
  closingGround: "ink",
};

export const channelLoopDuration = (p: Pick<ChannelLoopProps, "words" | "wordFrames" | "closingFrames">) => p.words.length * p.wordFrames + p.closingFrames;

// ---------- timing
type Kind = "fan" | "slash" | "blinds" | "split" | "converge";
// the transition INTO scene i. The closing always gets "converge", the first word always "fan".
const WORD_KINDS: Kind[] = ["fan", "slash", "blinds", "split"];
const TR: Record<Kind, number> = { fan: 16, slash: 16, blinds: 18, split: 18, converge: 24 };
const LETTER = 9; // frames one letter needs
const STAGGER = 0.6;
const OUT_LEN = 11;
/** the loop starts this far into the first scene, so frame 0 is a full first word */
const START = 26;

type WordMode = "rise" | "band" | "slide" | "drop";
const MODES: WordMode[] = ["rise", "band", "slide", "drop"];

// ---------- geometry: everything slanted shares one angle, x shifts by SLANT * y
const SLANT = -0.34;
type Geo = { W: number; H: number; k: number; X0: number; X1: number; D: number; u: number };
const makeGeo = (W: number, H: number): Geo => {
  const k = SLANT * H;
  const X0 = -80;
  const X1 = W - k + 80;
  return { W, H, k, X0, X1, D: X1 - X0, u: Math.min(W, H) / 1080 };
};
/** a slanted blade between two x positions measured at the top of the frame. flip: 1 mirrors x, 2 mirrors y */
const blade = (g: Geo, a: number, b: number, flip = 0) => {
  const pts: [number, number][] = [
    [a, -2],
    [b, -2],
    [b + g.k, g.H + 2],
    [a + g.k, g.H + 2],
  ];
  return `polygon(${pts.map(([x, y]) => `${flip & 1 ? g.W - x : x}px ${flip & 2 ? g.H - y : y}px`).join(",")})`;
};
/** a wedge around a pivot, angles in degrees, counter clockwise from the x axis */
const wedge = (px: number, py: number, R: number, a0: number, a1: number, mirror: boolean, W: number) => {
  const pts: [number, number][] = [[px, py]];
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 8));
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    pts.push([px + R * Math.cos(a), py - R * Math.sin(a)]);
  }
  return `polygon(${pts.map(([x, y]) => `${mirror ? W - x : x}px ${y}px`).join(",")})`;
};

const widthEm = (text: string, family: string) => {
  if (typeof document !== "undefined") {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = `200px ${family.includes('"') || family.includes(",") ? family : `"${family}"`}`;
      const w = ctx.measureText(text).width / 200;
      if (w > 0) return w;
    }
  }
  return text.length * 0.46;
};

const isLight = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
};

const Fill: React.FC<{ clip: string; colour: string; opacity?: number }> = ({ clip, colour, opacity }) => <AbsoluteFill style={{ clipPath: clip, backgroundColor: colour, opacity }} />;

// ---------- the living ground of one scene
const Ground: React.FC<{ g: Geo; t: number; i: number; ground: string; css?: string; fg: string; hi: string; closing: boolean; glows: string[]; s: number }> = ({ g, t, i, ground, css, fg, hi, closing, glows, s }) => {
  const { W, H, u } = g;
  const flip = (i % 2 === 1 ? 1 : 0) ^ (s === 1 ? 0 : 1);
  const light = isLight(ground);
  const cx = W / 2 + Math.sin(t / 37 + i) * 46 * u;
  const cy = H * 0.47 + Math.cos(t / 45 + i * 2) * 26 * u;
  const Rmax = 0.78 * Math.max(W, H);
  const rings = 5;
  const lines = [0.9, -0.6, 1.5, -1.1, 0.7, -0.8];
  return (
    <AbsoluteFill style={{ background: css ?? ground, overflow: "hidden" }}>
      {closing ? (
        <>
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 58% 58% at ${30 + Math.sin(t / 30) * 9}% ${13 + Math.cos(t / 26) * 6}%, ${rgba(glows[1 % glows.length], 0.34)}, ${rgba(ground, 0)} 70%)` }} />
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 58% 58% at ${76 + Math.cos(t / 34) * 9}% ${20 + Math.sin(t / 28) * 7}%, ${rgba(glows[3 % glows.length], 0.38)}, ${rgba(ground, 0)} 70%)` }} />
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 50% 40% at ${50 + Math.sin(t / 40) * 14}% 104%, ${rgba(glows[2 % glows.length], 0.26)}, ${rgba(ground, 0)} 72%)` }} />
        </>
      ) : (
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 66% 66% at ${50 + Math.sin(t / 33 + i) * 12}% ${44 + Math.cos(t / 41) * 8}%, ${rgba("#ffffff", light ? 0.32 : 0.18)}, ${rgba("#ffffff", 0)} 72%)` }} />
      )}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {/* rings that keep growing out of the middle, as on the stats page hero */}
        {Array.from({ length: rings }, (_, k) => {
          const fr = (((k + t / 64) % rings) + rings) % rings / rings;
          return <circle key={k} cx={cx} cy={cy} r={Math.max(1, fr * Rmax)} fill="none" stroke={fg} strokeOpacity={Math.sin(fr * Math.PI) * (light ? 0.22 : closing ? 0.16 : 0.2)} strokeWidth={(k % 2 ? 1.4 : 2.2) * u} strokeDasharray={k === 2 ? `${3 * u} ${10 * u}` : undefined} />;
        })}
        {/* thin diagonal guide lines, each with its own slow drift */}
        {lines.map((sp, j) => {
          const span = g.D;
          const x0 = g.X0 + ((((j + 0.5) / lines.length) * span + t * sp * 1.5 * u) % span + span) % span;
          const xa = flip & 1 ? W - x0 : x0;
          const xb = flip & 1 ? W - (x0 + g.k) : x0 + g.k;
          return <line key={j} x1={xa} y1={0} x2={xb} y2={H} stroke={j === 2 ? hi : fg} strokeOpacity={j === 2 ? 0.34 : 0.13} strokeWidth={(j === 4 ? 3 : 1.5) * u} strokeDasharray={j === 1 ? `${2 * u} ${12 * u}` : j === 4 ? `${40 * u} ${18 * u}` : undefined} />;
        })}
      </svg>
      {/* two translucent bands, one in the empty top zone and one in the empty bottom zone (as in L02) */}
      <AbsoluteFill style={{ clipPath: `inset(0 0 ${H * 0.79}px 0)` }}>
        <Fill clip={blade(g, g.X0 + g.D * 0.56 + t * 0.9 * u, g.X0 + g.D * 0.63 + t * 0.9 * u, flip)} colour={hi} opacity={closing ? 0.2 : 0.16} />
        <Fill clip={blade(g, g.X0 + g.D * 0.66 + t * 1.5 * u, g.X0 + g.D * 0.665 + t * 1.5 * u, flip)} colour={fg} opacity={0.3} />
      </AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `inset(${H * 0.8}px 0 0 0)` }}>
        <Fill clip={blade(g, g.X0 + g.D * 0.5 - t * 0.9 * u, g.X0 + g.D * 0.58 - t * 0.9 * u, flip)} colour={hi} opacity={closing ? 0.2 : 0.16} />
        <Fill clip={blade(g, g.X0 + g.D * 0.47 - t * 1.6 * u, g.X0 + g.D * 0.475 - t * 1.6 * u, flip)} colour={fg} opacity={0.3} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- one word with its own way in and the same way out
const Word: React.FC<{ text: string; mode: WordMode; t: number; in0: number; out0: number; size: number; family: string; colour: string; bar: string; bar2: string; s: number }> = ({ text, mode, t, in0, out0, size, family, colour, bar, bar2, s }) => {
  const em = widthEm(text, family);
  const boxW = em * size;
  const boxH = size * 1.2;
  const pad = size * 0.08;
  const letters = [...text];
  const n = letters.length;
  const inEnd = in0 + (n - 1) * STAGGER + LETTER;
  const pIn = prog(t, in0, inEnd, E.outQuint);
  const pOut = prog(t, out0, out0 + OUT_LEN, E.in);
  const base: React.CSSProperties = { fontFamily: family, fontSize: size, lineHeight: `${boxH}px`, letterSpacing: "0.005em", whiteSpace: "nowrap", color: colour };
  const sl = boxH * -SLANT;
  // a slanted polygon inside the word box, x measured at the top
  const poly = (a: number, b: number) => `polygon(${a}px ${-pad}px, ${b}px ${-pad}px, ${b - sl * 1.14}px ${boxH + pad}px, ${a - sl * 1.14}px ${boxH + pad}px)`;

  if (mode === "rise" || mode === "drop") {
    const dir = mode === "rise" ? 1 : -1;
    return (
      <div style={{ position: "relative", width: boxW, height: boxH, clipPath: `inset(${-pad}px ${-size * 0.3}px)` }}>
        <div style={{ ...base, display: "flex", justifyContent: "center", direction: "ltr" }}>
          {letters.map((ch, k) => {
            const idx = mode === "rise" ? k : n - 1 - k;
            const a = prog(t, in0 + idx * STAGGER, in0 + idx * STAGGER + LETTER, E.outQuint);
            const b = prog(t, out0 + idx * 0.45, out0 + idx * 0.45 + OUT_LEN - n * 0.45, E.in);
            const y = (1 - a) * dir * boxH * 1.3 - b * dir * boxH * 1.3;
            const r = mode === "drop" ? (1 - a) * (k % 2 ? 9 : -9) + b * (k % 2 ? -7 : 7) : 0;
            return (
              <span key={k} style={{ display: "inline-block", transform: `translateY(${y}px) rotate(${r}deg)` }}>
                {ch}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === "band") {
    // a band runs across and uncovers the word behind it. A second band takes the word away the same way.
    const span = boxW + sl + size * 0.5;
    const b = -size * 0.2 + span * pIn;
    const a = -size * 0.2 + span * pOut;
    const w = (p: number) => size * 0.42 * Math.sin(Math.PI * Math.min(1, p * 1.05)) + 1;
    const m = s === 1 ? undefined : "scaleX(-1)";
    return (
      <div style={{ position: "relative", width: boxW, height: boxH }}>
        <div style={{ position: "absolute", inset: 0, transform: m }}>
          <div style={{ position: "absolute", inset: 0, clipPath: poly(a, b) }}>
            <div style={{ ...base, textAlign: "center", transform: m }}>{text}</div>
          </div>
          {pIn < 1 ? (
            <>
              <div style={{ position: "absolute", inset: 0, clipPath: poly(b, b + w(pIn)), background: bar }} />
              <div style={{ position: "absolute", inset: 0, clipPath: poly(b + w(pIn) + size * 0.07, b + w(pIn) + size * 0.11), background: bar2, opacity: 1 - pIn }} />
              <div style={{ position: "absolute", inset: 0, clipPath: poly(b - size * 0.16 * (1 - pIn), b - size * 0.16 * (1 - pIn) + size * 0.03), background: bar2, opacity: 0.7 * (1 - pIn) }} />
            </>
          ) : null}
          {pOut > 0 && pOut < 1 ? (
            <>
              <div style={{ position: "absolute", inset: 0, clipPath: poly(a - w(pOut), a), background: bar }} />
              <div style={{ position: "absolute", inset: 0, clipPath: poly(a + size * 0.07, a + size * 0.1), background: bar2, opacity: 0.8 }} />
            </>
          ) : null}
        </div>
      </div>
    );
  }

  // slide: the word runs through a slanted window, in from one side and out at the other
  const mg = size * 0.1;
  const travel = boxW + sl + mg * 3;
  const x = (-(1 - pIn) * travel + pOut * travel) * s;
  const skew = ((1 - pIn) * -12 + pOut * -12) * s;
  const edge = Math.max(Math.sin(Math.PI * pIn) * (pIn < 1 ? 1 : 0), Math.sin(Math.PI * pOut));
  return (
    <div style={{ position: "relative", width: boxW, height: boxH }}>
      <div style={{ position: "absolute", inset: 0, clipPath: poly(-mg, boxW + sl * 1.14 + mg) }}>
        <div style={{ ...base, textAlign: "center", transform: `translateX(${x}px) skewX(${skew}deg)` }}>{text}</div>
      </div>
      <div style={{ position: "absolute", inset: 0, clipPath: poly(-mg - size * 0.035, -mg), background: bar2, opacity: edge }} />
      <div style={{ position: "absolute", inset: 0, clipPath: poly(boxW + sl * 1.14 + mg, boxW + sl * 1.14 + mg + size * 0.035), background: bar2, opacity: edge }} />
      <div style={{ position: "absolute", inset: 0, clipPath: poly(-mg - size * 0.2, -mg - size * 0.1), background: bar, opacity: edge * 0.9 }} />
      <div style={{ position: "absolute", inset: 0, clipPath: poly(boxW + sl * 1.14 + mg + size * 0.1, boxW + sl * 1.14 + mg + size * 0.2), background: bar, opacity: edge * 0.9 }} />
    </div>
  );
};

// ---------- the transitions. `tt` frames since the start, `len` its length.
type TProps = { g: Geo; tt: number; len: number; under: React.ReactNode; over: React.ReactNode; c: string[]; ink: string; hi: string; s: number };

const slashT = ({ g, tt, len, under, over, c, ink, hi, s }: TProps) => {
  // a bundle sweeping across: four bands with their own start, speed and width, the new field last
  const fl = s === 1 ? 0 : 1;
  const k = len / 16;
  const e = (d: number, dur: number, extra = 0) => g.X0 - 40 + (g.D + 80 + extra) * prog(tt, d * k, (d + dur) * k, E.inOut);
  const e1 = e(0, 11);
  const e2 = e(1.2, 11.6);
  const e3 = e(2.6, 11.4);
  const e4 = e(3.2, 12);
  const eN = e(4.6, 11.4);
  const A = g.X0 - 400;
  return (
    <>
      {under}
      {/* thin lines that run ahead of the bundle */}
      <Fill clip={blade(g, e1 + 70 * g.u * (1 + Math.sin(tt / 3)), e1 + 70 * g.u * (1 + Math.sin(tt / 3)) + 5 * g.u, fl)} colour={hi} opacity={0.9} />
      <Fill clip={blade(g, e(0, 9.5) + 190 * g.u, e(0, 9.5) + 193 * g.u, fl)} colour={ink} opacity={0.75} />
      <Fill clip={blade(g, A, e1, fl)} colour={c[0]} />
      <Fill clip={blade(g, A, e2, fl)} colour={ink} />
      <Fill clip={blade(g, A, e3, fl)} colour={hi} />
      <Fill clip={blade(g, A, e4, fl)} colour={c[1]} />
      <AbsoluteFill style={{ clipPath: blade(g, A, eN, fl) }}>{over}</AbsoluteFill>
      {/* thin lines that follow inside the new field and fade */}
      <Fill clip={blade(g, eN - 90 * g.u, eN - 84 * g.u, fl)} colour={hi} opacity={0.7 * (1 - prog(tt, len * 0.55, len))} />
      <Fill clip={blade(g, eN - 230 * g.u, eN - 227 * g.u, fl)} colour={hi} opacity={0.5 * (1 - prog(tt, len * 0.5, len))} />
      <Fill clip={blade(g, eN - 150 * g.u, eN - 118 * g.u, fl)} colour={c[0]} opacity={0.55 * (1 - prog(tt, len * 0.45, len * 0.95))} />
    </>
  );
};

const blindsT = ({ g, tt, len, under, over, c, ink, hi, s }: TProps) => {
  // seven strips of different widths open one after the other, each with its own colour in front
  const fl = (s === 1 ? 1 : 0) | 2;
  const weights = [1.3, 0.7, 1.1, 0.6, 1.25, 0.8, 1.0];
  const sum = weights.reduce((a, b) => a + b, 0);
  const lead = [c[0], hi, c[1], ink, c[0], c[1], hi];
  let x = g.X0 - 20;
  const dur = len - 9;
  return (
    <>
      {under}
      {weights.map((w, k) => {
        const a = x;
        const sw = ((g.D + 40) * w) / sum;
        x += sw;
        const d = k * 1.25;
        const q1 = prog(tt, d, d + dur - 2, E.inOut);
        const q2 = prog(tt, d + 1.4, d + dur - 0.6, E.inOut);
        const q3 = prog(tt, d + 2.6, d + dur, E.inOut);
        return (
          <React.Fragment key={k}>
            <Fill clip={blade(g, a, a + sw * q1 + 1, fl)} colour={lead[k]} />
            <Fill clip={blade(g, a, a + sw * q2 + 1, fl)} colour={k % 2 ? c[0] : ink} />
            <AbsoluteFill style={{ clipPath: blade(g, a, a + sw * q3 + 1, fl) }}>{over}</AbsoluteFill>
            <Fill clip={blade(g, a + sw * q1 + 10 * g.u, a + sw * q1 + 14 * g.u, fl)} colour={hi} opacity={Math.sin(Math.PI * q1) * 0.9} />
          </React.Fragment>
        );
      })}
    </>
  );
};

const splitT = ({ g, tt, len, under, over, c, ink, hi, s }: TProps) => {
  // the old field is cut along the slash and slides apart; under it three more layers part at their own speed
  const fl = s === 1 ? 0 : 1;
  const cut = g.X0 + g.D * 0.5;
  const far = g.D * 0.62;
  const k = len / 18;
  const off = (d: number, dur: number) => far * prog(tt, d * k, (d + dur) * k, E.inOut);
  const o0 = off(0, 12.5);
  const o1 = off(1.4, 13);
  const o2 = off(2.8, 13.4);
  const o3 = off(4, 14);
  const B = 4000;
  const pair = (o: number, colour: string, key: string) => (
    <React.Fragment key={key}>
      <Fill clip={blade(g, cut - B, cut - o, fl)} colour={colour} />
      <Fill clip={blade(g, cut + o, cut + B, fl)} colour={colour} />
    </React.Fragment>
  );
  const sign = fl & 1 ? -1 : 1;
  return (
    <>
      {over}
      {pair(o3, c[1], "a")}
      {pair(o2, hi, "b")}
      {pair(o1, c[0], "c")}
      <AbsoluteFill style={{ clipPath: blade(g, cut - B, cut, fl), transform: `translateX(${-o0 * sign}px)` }}>{under}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: blade(g, cut, cut + B, fl), transform: `translateX(${o0 * sign}px)` }}>{under}</AbsoluteFill>
      {/* thin lines in the opening */}
      <Fill clip={blade(g, cut - o3 * 0.55 - 3 * g.u, cut - o3 * 0.55 + 3 * g.u, fl)} colour={hi} opacity={Math.sin(Math.PI * prog(tt, 2, len - 1)) * 0.8} />
      <Fill clip={blade(g, cut + o3 * 0.7 - 2 * g.u, cut + o3 * 0.7 + 2 * g.u, fl)} colour={ink} opacity={Math.sin(Math.PI * prog(tt, 3, len)) * 0.7} />
      <Fill clip={blade(g, cut + o3 * 0.3 - 9 * g.u, cut + o3 * 0.3 + 9 * g.u, fl)} colour={c[0]} opacity={Math.sin(Math.PI * prog(tt, 3, len - 2)) * 0.6} />
    </>
  );
};

const convergeT = ({ g, tt, len, under, over, c, ink, hi, s }: TProps) => {
  // bands come in from both sides, meet in the middle, then open from the middle onto the new field
  const fl = (s === 1 ? 0 : 1) | 2;
  const m = g.X0 + g.D * 0.5;
  const half = g.D * 0.5 + 60;
  const close = len * 0.5;
  const cin = (d: number, stop: number) => (half - stop * g.D) * prog(tt, d, d + close - 3, E.inOut);
  // on the way out every band also slides back a little, so the opening has depth
  const back = (d: number) => g.D * 0.2 * prog(tt, close - 1 + d, len, E.inOut);
  const L = (d: number, stop: number) => g.X0 - 60 + cin(d, stop) - back(d);
  const R = (d: number, stop: number) => g.X1 + 60 - cin(d, stop) + back(d);
  const o = (d: number, dur: number) => (half + 80) * prog(tt, close - 2 + d, close - 2 + d + dur, E.inOut);
  const B = 4000;
  const oA = o(0, len * 0.5 - 1);
  const oB = o(1.3, len * 0.5 - 1);
  const oN = o(2.6, len * 0.5 - 0.6);
  return (
    <>
      {under}
      <Fill clip={blade(g, -B, L(0, 0), fl)} colour={c[0]} />
      <Fill clip={blade(g, R(0.6, 0), B, fl)} colour={c[1]} />
      <Fill clip={blade(g, -B, L(1.6, 0.1), fl)} colour={hi} />
      <Fill clip={blade(g, R(2.2, 0.07), B, fl)} colour={ink} />
      <Fill clip={blade(g, -B, L(2.6, 0.13), fl)} colour={ink} />
      <Fill clip={blade(g, R(3, 0.1), B, fl)} colour={hi} />
      <Fill clip={blade(g, -B, L(3.4, 0.27), fl)} colour={c[2]} />
      <Fill clip={blade(g, R(4, 0.24), B, fl)} colour={c[0]} />
      {/* thin lines that run in with the bands */}
      <Fill clip={blade(g, L(0, 0) + 26 * g.u, L(0, 0) + 31 * g.u, fl)} colour={hi} opacity={1 - prog(tt, close - 4, close)} />
      <Fill clip={blade(g, R(0.6, 0) - 31 * g.u, R(0.6, 0) - 26 * g.u, fl)} colour={hi} opacity={1 - prog(tt, close - 4, close)} />
      {/* the opening: two slivers first, then the new field */}
      <Fill clip={blade(g, m - oA, m + oA, fl)} colour={hi} />
      <Fill clip={blade(g, m - oB, m + oB, fl)} colour={c[1]} />
      <AbsoluteFill style={{ clipPath: blade(g, m - oN, m + oN, fl) }}>{over}</AbsoluteFill>
      <Fill clip={blade(g, m - oN + 44 * g.u, m - oN + 49 * g.u, fl)} colour={hi} opacity={0.75 * (1 - prog(tt, len - 7, len - 1))} />
      <Fill clip={blade(g, m + oN - 49 * g.u, m + oN - 44 * g.u, fl)} colour={hi} opacity={0.75 * (1 - prog(tt, len - 7, len - 1))} />
      <Fill clip={blade(g, m - oN + 120 * g.u, m - oN + 123 * g.u, fl)} colour={c[0]} opacity={0.8 * (1 - prog(tt, len - 8, len - 1))} />
      <Fill clip={blade(g, m + oN - 123 * g.u, m + oN - 120 * g.u, fl)} colour={c[2]} opacity={0.8 * (1 - prog(tt, len - 8, len - 1))} />
    </>
  );
};

const fanT = ({ g, tt, len, under, over, c, ink, hi, s }: TProps) => {
  // blades turn around one corner like a fan, each a little behind the one before
  const { W, H } = g;
  const px = -W * 0.08;
  const py = H * 1.1;
  const Rr = 3 * Math.max(W, H);
  const a0 = 104;
  const a1 = -12;
  const k = len / 16;
  const ang = (d: number, dur: number) => lerp(a0, a1, prog(tt, d * k, (d + dur) * k, E.inOut));
  const mirror = s !== 1;
  const w = (a: number, b: number) => wedge(px, py, Rr, a, b, mirror, W);
  const x1 = ang(0, 11.4);
  const x2 = ang(1.2, 11.8);
  const x3 = ang(2.4, 11.6);
  const x4 = ang(3.2, 12);
  const xN = ang(4.6, 11.4);
  return (
    <>
      {under}
      <Fill clip={w(x1 - 3.2, x1 - 2.9)} colour={hi} opacity={0.9} />
      <Fill clip={w(ang(0, 10) - 7, ang(0, 10) - 6.8)} colour={c[1]} opacity={0.9} />
      <Fill clip={w(a0 + 2, x1)} colour={c[0]} />
      <Fill clip={w(a0 + 2, x2)} colour={hi} />
      <Fill clip={w(a0 + 2, x3)} colour={c[1]} />
      <Fill clip={w(a0 + 2, x4)} colour={ink} />
      <AbsoluteFill style={{ clipPath: w(a0 + 2, xN) }}>{over}</AbsoluteFill>
      <Fill clip={w(xN + 3.4, xN + 3.1)} colour={ink} opacity={0.55 * (1 - prog(tt, len * 0.55, len))} />
      <Fill clip={w(xN + 8.4, xN + 7.4)} colour={hi} opacity={0.4 * (1 - prog(tt, len * 0.5, len * 0.95))} />
    </>
  );
};

const TRANSITIONS: Record<Kind, (p: TProps) => React.ReactNode> = { fan: fanT, slash: slashT, blinds: blindsT, split: splitT, converge: convergeT };

// ---------- the closing line with the wordmark
const Closing: React.FC<{ g: Geo; t: number; len: number; in0: number; lines: string[]; size: number; theme: Theme; fields: string[]; plain?: boolean; logo: string; wide: boolean; s: number }> = ({ g, t, len, in0, lines, size, theme, fields, plain, logo, wide, s }) => {
  const { palette, fonts } = theme;
  const { H, u } = g;
  const boxH = size * 1.14;
  const settle = prog(t, in0 - 6, in0 + 22, E.outQuint);
  const out0 = len - 15;
  const logoIn = prog(t, in0 + 12, in0 + 28, E.outQuint);
  const logoOut = prog(t, out0 - 2, out0 + 7, E.in);
  const logoH = Math.round((wide ? 96 : 100) * u);
  const gradient = plain ? `linear-gradient(90deg, ${fields.join(", ")})` : `linear-gradient(90deg, ${fields.join(", ")}, ${mix(fields[fields.length - 1], palette.highlight, 0.45)})`;
  // a thin rule that draws itself between the line and the wordmark
  const rule = prog(t, in0 + 8, in0 + 26, E.outQuint) * (1 - prog(t, out0, out0 + 8, E.in));
  return (
    <>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ transform: `translateY(${-78 * u}px) scale(${1.16 - 0.16 * settle})`, textAlign: "center" }}>
          {lines.map((l, k) => {
            const o = prog(t, out0 + k * 2.5, out0 + k * 2.5 + 10, E.in);
            const side = (k % 2 ? 1 : -1) * s;
            return (
              // each line leaves upward through its own mask, the way the first word came in
              <div key={k} style={{ height: boxH, clipPath: `inset(${-size * 0.02}px ${-size}px ${-size * 0.06}px ${-size}px)` }}>
                <div
                  style={{
                    fontFamily: fonts.display,
                    fontSize: size,
                    lineHeight: `${boxH}px`,
                    letterSpacing: `${0.005 + (1 - settle) * 0.05}em`,
                    whiteSpace: "nowrap",
                    backgroundImage: gradient,
                    backgroundClip: "text",
                    WebkitBackgroundClip: "text",
                    color: "transparent",
                    padding: `0 ${0.05 * size}px`,
                    transform: `translate(${(1 - settle) * 70 * u * side}px, ${-o * boxH * 1.25}px)`,
                  }}
                >
                  {l}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: (wide ? 0.125 : 0.15) * H + logoH + 34 * u, display: "flex", justifyContent: "center" }}>
        <div style={{ width: 150 * u * rule, height: 4 * u, borderRadius: 2 * u, background: gradient }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: (wide ? 0.125 : 0.15) * H, display: "flex", justifyContent: "center", opacity: logoIn * (1 - logoOut), transform: `translateY(${(1 - logoIn) * 26 * u + logoOut * 18 * u}px)` }}>
        <Img src={staticFile(logo)} style={{ height: logoH, width: "auto", display: "block" }} />
      </div>
    </>
  );
};

export const ChannelLoop: React.FC<ChannelLoopProps> = ({ theme, direction, words, closing, wordFrames, closingFrames, logoOnDark, logoOnLight, closingGround }) => {
  const { palette, fonts } = theme;
  const { width: W, height: H } = useVideoConfig();
  const s = dirSign(direction);
  const g = makeGeo(W, H);
  const total = words.length * wordFrames + closingFrames;
  const f = (((useCurrentFrame() + START) % total) + total) % total;
  const wide = W / H > 1.4;

  // schema v2 (COLOUR-RULES, channel loop): bands and glows take the whole colour set, every word stands on the next
  // ground of the ground cycle (a ground equal to the closing ground is skipped, so the seam always changes colour)
  const v2 = isV2(theme);
  const fields = v2 ? setOf(theme) : theme.fields && theme.fields.length ? theme.fields : [palette.accent, palette.accent2];
  const closeHex = closingGround === "ink" ? palette.ink : palette.paper;
  const cycle: GroundV2[] = v2
    ? Array.from({ length: (theme.groundCycle ?? []).length }, (_, k) => groundAt(theme, k, 150)).filter((G) => G.isGradient || G.stops[0].toUpperCase() !== closeHex.toUpperCase())
    : [];
  const G2 = (i: number): GroundV2 | null => (!v2 ? null : i < words.length ? cycle[i % cycle.length] ?? solidGround(fields[i % fields.length]) : solidGround(closeHex));
  const n = words.length + 1;
  const starts = Array.from({ length: n }, (_, i) => i * wordFrames);
  const lens = Array.from({ length: n }, (_, i) => (i < words.length ? wordFrames : closingFrames));
  const kinds: Kind[] = Array.from({ length: n }, (_, i) => (i === words.length ? "converge" : WORD_KINDS[i % WORD_KINDS.length]));
  const groundOf = (i: number) => {
    const G = G2(i);
    if (G) return G.stops[Math.floor(G.stops.length / 2)];
    return i < words.length ? fields[i % fields.length] : closeHex;
  };

  // one size for all four words, so the beat is even. At least 8 % of the width stays free on each side.
  const longest = Math.max(...words.map((w) => widthEm(w, fonts.display)));
  const wordSize = Math.min((W * 0.8) / longest, (H * 0.46) / 1.2, 400 * g.u);
  const closingLines = wide ? [closing.join(" ")] : closing;
  const closingLongest = Math.max(...closingLines.map((l) => widthEm(l, fonts.display)));
  const closingSize = Math.min((W * 0.82) / closingLongest / 1.06, (H * 0.46) / (closingLines.length * 1.14), 400 * g.u);

  const scene = (i: number, t: number) => {
    const ground = groundOf(i);
    const G = G2(i);
    const light = G ? isLightV2(ground) : isLight(ground);
    const fg = G ? textOn(theme, G, 3) : light ? palette.ink : palette.highlight;
    const isClosing = i === words.length;
    const ruleC = G ? colourOn(theme, G, i + 2, 3, [fg]) : fg;
    const closeFill = G && isClosing ? numberOn(theme, G) ?? heroOf(theme) : fields;
    const hi = isClosing ? fields[1 % fields.length] : light ? palette.highlight : mix(ground, palette.highlight, 0.55);
    const len = lens[i];
    const in0 = TR[kinds[i]] - 3;
    const other = fields.filter((c) => c !== ground);
    return (
      <AbsoluteFill>
        <Ground g={g} t={t} i={i} ground={ground} css={G?.css} fg={fg} hi={hi} closing={isClosing} glows={fields} s={s} />
        {isClosing ? (
          <Closing g={g} t={t} len={len} in0={TR.converge * 0.5} lines={closingLines} size={closingSize} theme={theme} fields={closeFill} plain={v2} logo={(v2 ? !isLightV2(closeHex) : closingGround === "ink") ? logoOnDark : logoOnLight} wide={wide} s={s} />
        ) : (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ transform: `translateY(${-10 * g.u}px)`, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <Word text={words[i]} mode={MODES[i % MODES.length]} t={t} in0={in0} out0={len - OUT_LEN - 1} size={wordSize} family={fonts.display} colour={fg} bar={light ? palette.ink : other[i % other.length]} bar2={palette.highlight} s={s} />
              {/* a short rule under the word, drawn after it lands and gone before it leaves */}
              <div style={{ height: 10 * g.u, marginTop: wordSize * 0.07, width: wordSize * 1.3, display: "flex", justifyContent: "center" }}>
                <div style={{ width: `${prog(t, in0 + 8, in0 + 20, E.outQuint) * (1 - prog(t, len - OUT_LEN - 5, len - OUT_LEN + 2, E.in)) * 100}%`, height: "100%", background: ruleC, borderRadius: 5 * g.u }} />
              </div>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
    );
  };

  let cur = n - 1;
  for (let i = 0; i < n; i++) if (f >= starts[i]) cur = i;
  const t = f - starts[cur];
  const kind = kinds[cur];
  const prev = (cur - 1 + n) % n;
  let body: React.ReactNode;
  if (t < TR[kind]) {
    const used = [groundOf(prev), groundOf(cur)];
    const c = fields.filter((x) => !used.includes(x));
    while (c.length < 3) c.push(c.length ? c[c.length - 1] : palette.accent);
    const inkBand = used.includes(palette.ink) ? palette.shadow : palette.ink;
    body = TRANSITIONS[kind]({ g, tt: t, len: TR[kind], under: scene(prev, lens[prev] + t), over: scene(cur, t), c, ink: inkBand, hi: palette.highlight, s });
  } else {
    body = scene(cur, t);
  }

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink }}>
      {body}
      <Grain theme={theme} opacity={0.1} />
    </AbsoluteFill>
  );
};
