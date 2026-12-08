import type React from "react";
// Theme v2 colour helpers (from the rang-05 proposal of Claude Design, applied in harakat 05).
// A theme without the v2 keys behaves exactly as before.
import { Theme } from "./props";

/** kept as a name for the clips of the rang-05 proposal: the v2 keys now live in `Theme` itself */
export type ThemeV2 = Theme;

const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lum = (h: string) => {
  const c = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const ratio = (a: string, b: string) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** the worst contrast of a colour against every stop of a ground */
export const minRatio = (c: string, stops: string[]) => Math.min(...stops.map((s) => ratio(c, s)));

export const isV2 = (t: Theme) => Array.isArray((t as ThemeV2).colors) && (t as ThemeV2).colors!.length > 0;
/** the colour set in the order clips should use it */
export const setOf = (t: Theme): string[] => {
  const v = t as ThemeV2;
  return v.colors && v.colors.length ? v.colors : [t.palette.accent, t.palette.accent2, ...(t.fields ?? [])];
};
export const gradStops = (t: Theme, name: string): string[] | null => {
  const g = (t as ThemeV2).gradients?.[name];
  return g && g.length > 1 ? g : null;
};
export const gradCss = (stops: string[], angle = 90) => `linear-gradient(${angle}deg, ${stops.join(", ")})`;

export type GroundV2 = { css: string; stops: string[]; isGradient: boolean };
/** the ground of beat i: a colour or a named gradient from groundCycle */
export const groundAt = (t: Theme, i: number, angle = 160): GroundV2 => {
  const cyc = (t as ThemeV2).groundCycle;
  const g = cyc && cyc.length ? cyc[((i % cyc.length) + cyc.length) % cyc.length] : t.palette.ink;
  if (g.startsWith("gradient:")) {
    const st = gradStops(t, g.slice(9)) ?? [t.palette.ink];
    return { css: gradCss(st, angle), stops: st, isGradient: true };
  }
  return { css: g, stops: [g], isGradient: false };
};
export const solidGround = (c: string): GroundV2 => ({ css: c, stops: [c], isGradient: false });

/** the most readable plain text colour on a ground: ink or paper first, then white or near black */
export const textOn = (t: Theme, g: GroundV2, need = 4.5): string => {
  const cands = [t.palette.paper, t.palette.ink, "#FFFFFF", "#0B0B12"];
  for (const c of cands.slice(0, 2)) if (minRatio(c, g.stops) >= need) return c;
  return cands.reduce((a, b) => (minRatio(b, g.stops) > minRatio(a, g.stops) ? b : a));
};
/** colour k of the set (or the next one that reads) on a ground; falls back to the text colour */
const hueOf = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.1) return -1;
  const H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (H * 60 + 360) % 360;
};
/** colour k of the set on a ground: the pure colour, else a tone of the same colour (deeper or lighter; never a deep
 *  yellow or orange, which turn olive or brown), else the next colour; last the text colour. */
export const colourOn = (t: Theme, g: GroundV2, k: number, need = 3, avoid: string[] = []): string => {
  const set = setOf(t);
  const n = set.length;
  const at = (j: number) => set[(((k + j) % n) + n) % n];
  const tones = (t as ThemeV2).tones ?? {};
  for (let j = 0; j < n; j++) {
    const c = at(j);
    if (avoid.includes(c)) continue;
    if (minRatio(c, g.stops) >= need) return c;
    const tn = tones[c];
    if (!tn) continue;
    const h = hueOf(c);
    const warm = h >= 30 && h <= 120;
    const pick = (warm ? [tn[1], tn[0]] : [tn[3], tn[4], tn[1], tn[0]]).find((x) => !avoid.includes(x) && minRatio(x, g.stops) >= need);
    if (pick) return pick;
  }
  return textOn(t, g, need);
};
/** a named gradient as text fill, only if every stop reads on the ground */
export const gradOn = (t: Theme, name: string, g: GroundV2, need = 3): string[] | null => {
  const st = gradStops(t, name);
  if (!st) return null;
  return st.every((c) => minRatio(c, g.stops) >= need) ? st : null;
};
/** css for text filled with a gradient */
export const gradText = (stops: string[], angle = 90): React.CSSProperties => ({
  backgroundImage: gradCss(stops, angle),
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  // [harakat 08] the gradient is painted only inside the box of the text. With line height 1 the box is shorter than
  // the letters, and Arabic lost what hangs under the line (the final yeh of «في», the dots of «ي», the tail of «ن»).
  // The box grows by 0.45 em above and below and the margin takes the same back, so the layout does not move.
  paddingBlock: "0.45em",
  marginBlock: "-0.45em",
  WebkitBoxDecorationBreak: "clone",
  boxDecorationBreak: "clone",
});

// ---- added in harakat 05 for the techniques Claude Design did not build ----
/** colour k of the set, pure (for graphics: bars, rings, pins, signs) */
export const setAt = (t: Theme, k: number): string => {
  const s = setOf(t);
  return s[((k % s.length) + s.length) % s.length];
};
/** a step of a set colour: 0 tint2, 1 tint1, 2 base, 3 shade1, 4 shade2. Falls back to a mix with white or black. */
export const toneOf = (t: Theme, c: string, step: 0 | 1 | 2 | 3 | 4): string => {
  const tn = t.tones?.[c];
  if (tn && tn[step]) return tn[step];
  const k = [0.62, 0.32, 0, 0.24, 0.48][step];
  const to = step < 2 ? 255 : 0;
  const ch = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return "#" + ch.map((v) => Math.round(v + (to - v) * k).toString(16).padStart(2, "0")).join("").toUpperCase();
};
/** true when a ground is light (decide light or dark by the brightness, never by the theme name) */
export const isLight = (c: string) => lum(c) > 0.4;
/** a conic gradient through the whole set, closed on its first colour: the glow behind an object */
export const conicCss = (t: Theme, fromDeg = 0) => {
  const s = setOf(t);
  return `conic-gradient(from ${fromDeg}deg, ${[...s, s[0]].join(", ")})`;
};
/** the hero gradient stops, or the first three colours of the set */
export const heroOf = (t: Theme): string[] => gradStops(t, "hero") ?? setOf(t).slice(0, 3);
/** the stops of an SVG linear gradient */
export const svgStops = (stops: string[]) => stops.map((c, k) => ({ offset: stops.length > 1 ? k / (stops.length - 1) : 0, color: c }));
/** one given colour made readable on a ground: itself, else a tone of it (never a deep warm tone), else the text colour */
export const readable = (t: Theme, c: string, g: GroundV2, need = 3): string => {
  if (minRatio(c, g.stops) >= need) return c;
  const tn = t.tones?.[c];
  if (tn) {
    const h = hueOf(c);
    const warm = h >= 30 && h <= 120;
    const pick = (warm ? [tn[1], tn[0]] : [tn[3], tn[4], tn[1], tn[0]]).find((x) => minRatio(x, g.stops) >= need);
    if (pick) return pick;
  }
  return textOn(t, g, need);
};
/** a gradient whose every stop is made readable on a ground (for strokes and fills that must be seen on it) */
export const readableStops = (t: Theme, stops: string[], g: GroundV2, need = 3): string[] => stops.map((c) => readable(t, c, g, need));
/** the fill of a big number on a ground: the number gradient when it reads, else the hero gradient, else nothing (take a colour) */
export const numberOn = (t: Theme, g: GroundV2, need = 3): string[] | null => gradOn(t, "number", g, need) ?? gradOn(t, "hero", g, need);
