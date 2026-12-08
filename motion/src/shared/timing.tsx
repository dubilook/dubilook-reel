import React from "react";
import { Freeze, useCurrentFrame } from "remotion";

// [harakat 07] Flexible length for every technique.
// A technique is written on its NATURAL clock (the speed it was designed at). Its timing function says how long that
// clock is for the content it was given (more words, steps, pins or parts make it longer) and which spans of it are
// ELASTIC: holds where the viewer reads, counts, long travels. A target length (`frames`) is met by stretching or
// squeezing the elastic spans first, so entrances, hits and wipes keep the speed they were designed with; only when
// the elastic spans reach their limit does the rest of the motion change speed, and never by more than a fifth.
// The technique itself never knows: it is drawn inside a <Freeze> at the frame of its natural clock.

/** [harakat 09, owner 8 Dec 2026 15:42] A text the viewer has to READ: from the natural frame at which its LAST word
 *  is fully on screen (`from`) to the natural frame at which it starts to leave (`to`). `need` is the reading time in
 *  frames (`readFrames`). The time between `from` and `to` is never shorter than `need`, whatever length is asked. */
export type Read = { text: string; from: number; to: number; need: number };

export type Timing = {
  /** frames at the designed speed, for this content */
  natural: number;
  /** spans of the natural clock that stretch and shrink first: [from, to) */
  elastic: [number, number][];
  /** the most an elastic span may grow (times its natural length). Default 3. */
  stretch?: number;
  /** the least an elastic span may shrink to. Default 0.45. */
  squeeze?: number;
  /** the texts of the screen and when they can be read. A clip without texts to read (pure motion) leaves it out. */
  reads?: Read[];
};

/** the rest of the motion may run at most this much slower or faster */
const MOTION_SLOW = 1.2;
const MOTION_FAST = 0.82;
/** the wipe between two screens of a reel covers this many frames on each side of the cut: a text is not readable there */
export const CUT_GUARD = 9;

export type Plan = {
  /** the length the clip will really have */
  frames: number;
  min: number;
  /** the designed length, grown where a text needed more time to be read */
  natural: number;
  max: number;
  /** output frame -> frame of the natural clock */
  at: (frame: number) => number;
  /** natural frame -> output frame */
  out: (natural: number) => number;
  /** every text of the screen: the frames it needs and the frames it really stands */
  reads: { text: string; need: number; got: number }[];
};

type Span = { a: number; b: number; base: number; lo: number; hi: number };

const tidy = (t: Timing): [number, number][] => {
  const spans = t.elastic
    .map(([a, b]) => [Math.max(0, Math.min(t.natural, a)), Math.max(0, Math.min(t.natural, b))] as [number, number])
    .filter(([a, b]) => b - a > 0.5)
    .sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const sp of spans) {
    const last = out[out.length - 1];
    if (last && sp[0] <= last[1]) last[1] = Math.max(last[1], sp[1]);
    else out.push([sp[0], sp[1]]);
  }
  return out;
};

export const planOf = (t: Timing, target?: number | null): Plan => {
  const stretch = t.stretch ?? 3;
  const squeeze = t.squeeze ?? 0.45;
  const reads = (t.reads ?? []).map((r) => ({ ...r, from: Math.max(0, Math.min(t.natural, r.from)), to: Math.max(0, Math.min(t.natural, r.to)) })).filter((r) => r.to > r.from);
  // a text that has no elastic span inside its window gets one: its last two frames hold as long as the reading needs
  const raw = tidy(t);
  for (const r of reads) if (!raw.some(([a, b]) => Math.min(b, r.to) - Math.max(a, r.from) > 0.5)) raw.push([Math.max(r.from, r.to - 2), r.to]);
  // cut the spans at the borders of the reading windows, so every piece is either inside a window or outside it
  const cuts = [...new Set(reads.flatMap((r) => [r.from, r.to]))].sort((x, y) => x - y);
  const spans: Span[] = [];
  for (const [a, b] of tidy({ ...t, elastic: raw })) {
    const ps = [a, ...cuts.filter((c) => c > a && c < b), b];
    for (let i = 0; i < ps.length - 1; i++) spans.push({ a: ps[i], b: ps[i + 1], base: 1, lo: squeeze, hi: stretch });
  }
  // every reading window: its elastic pieces grow until the text stands as long as it needs, and never shrink below that
  for (const r of reads) {
    const inside = spans.filter((sp) => sp.a >= r.from && sp.b <= r.to);
    const e = inside.reduce((n, sp) => n + (sp.b - sp.a), 0);
    if (e <= 0) continue;
    const k = (r.need - (r.to - r.from - e)) / e;
    for (const sp of inside) {
      sp.base = Math.max(sp.base, k);
      sp.lo = Math.max(sp.lo, Math.min(sp.base, k));
      sp.hi = Math.max(sp.hi, sp.base);
    }
  }
  const el = spans.reduce((n, sp) => n + (sp.b - sp.a), 0);
  const mo = t.natural - el;
  const sum = (key: "base" | "lo" | "hi") => spans.reduce((n, sp) => n + (sp.b - sp.a) * sp[key], 0);
  const natural = mo + sum("base");
  // a screen with texts never runs its motion faster: the entrances of the words are part of the time to read them
  const fast = reads.length ? 1 : MOTION_FAST;
  const min = Math.ceil(mo * fast + sum("lo") - 1e-6);
  const max = Math.max(min, Math.floor(mo * MOTION_SLOW + sum("hi") + 1e-6));
  const want = typeof target === "number" && Number.isFinite(target) && target > 0 ? Math.round(target) : Math.round(natural);
  const frames = Math.max(min, Math.min(max, want));
  let ms = 1;
  let scale = (sp: Span) => sp.base;
  if (Math.abs(frames - natural) > 0.01) {
    if (el <= 0) ms = frames / t.natural;
    else if (frames > natural) {
      const room = sum("hi") - sum("base");
      const lam = room > 0 ? Math.min(1, (frames - natural) / room) : 1;
      scale = (sp) => sp.base + lam * (sp.hi - sp.base);
    } else {
      const room = sum("base") - sum("lo");
      const lam = room > 0 ? Math.min(1, (natural - frames) / room) : 1;
      scale = (sp) => sp.base - lam * (sp.base - sp.lo);
    }
    if (mo > 0) ms = (frames - spans.reduce((n, sp) => n + (sp.b - sp.a) * scale(sp), 0)) / mo;
  }
  // the pieces of the natural clock, each with its own scale
  const pieces: { n0: number; n1: number; k: number }[] = [];
  let c = 0;
  for (const sp of spans) {
    if (sp.a > c) pieces.push({ n0: c, n1: sp.a, k: ms });
    pieces.push({ n0: sp.a, n1: sp.b, k: scale(sp) });
    c = sp.b;
  }
  if (c < t.natural) pieces.push({ n0: c, n1: t.natural, k: ms });
  const at = (frame: number) => {
    let o = 0;
    for (const p of pieces) {
      const len = (p.n1 - p.n0) * p.k;
      if (frame < o + len) return p.n0 + (frame - o) / p.k;
      o += len;
    }
    return t.natural + (frame - o);
  };
  const out = (nat: number) => {
    let o = 0;
    for (const p of pieces) {
      if (nat <= p.n1) return o + Math.max(0, nat - p.n0) * p.k;
      o += (p.n1 - p.n0) * p.k;
    }
    return o + (nat - t.natural);
  };
  return { frames, min, natural: Math.round(natural), max, at, out, reads: reads.map((r) => ({ text: r.text, need: r.need, got: Math.round(out(r.to) - out(r.from)) })) };
};

/** wraps a technique so it meets `frames` (its target length), inside the range its timing allows */
export function timed<P extends { frames?: number }>(Cmp: React.FC<P>, timing: (p: P) => Timing): React.FC<P> {
  const Timed: React.FC<P> = (props) => {
    const f = useCurrentFrame();
    const plan = planOf(timing(props), props.frames);
    return (
      <Freeze frame={plan.at(f)}>
        <Cmp {...props} />
      </Freeze>
    );
  };
  Timed.displayName = `Timed(${Cmp.displayName ?? Cmp.name ?? "clip"})`;
  return Timed;
}

/** the length a technique will have for these props (use it for `durationInFrames`) */
export const durationOf =
  <P extends { frames?: number }>(timing: (p: P) => Timing) =>
  (p: P) =>
    planOf(timing(p), p.frames).frames;

/** min, natural and max length for these props (the engine asks this before it shares out the length of a reel) */
export const rangeOf =
  <P extends { frames?: number }>(timing: (p: P) => Timing) =>
  (p: P) => {
    const { min, natural, max } = planOf(timing(p), null);
    return { min, natural, max };
  };

/** min, natural and max length for these props, and the reading report at the natural length */
export const readsOf =
  <P extends { frames?: number }>(timing: (p: P) => Timing) =>
  (p: P) =>
    planOf(timing(p), p.frames).reads;

// ---------------------------------------------------------------- the reading rule [owner, 8 Dec 2026 15:42]
// «Screens that are there for the look may be fast, but screens with more text must give time to read; the length must
// follow the content.» One rule for the clips and for the picker:
//   0.8 s to find the text + 1 s for every 2.5 words · + 1 s when the text carries a figure · Arabic (and Persian) + 20 %
// counted from the moment the LAST word is on screen. `inner` is for a word that replaces another word at the SAME
// place inside a running screen (a beat of the word punch, a sign along the road, a row of the acrostic): the eye is
// already there, so the start is 0.4 s instead of 0.8 s. A beat with a figure always gets the full rule.
export type ReadOpts = { figure?: boolean; rtl?: boolean; inner?: boolean; fps?: number };
export const READ = { start: 0.8, innerStart: 0.4, wordsPerSecond: 2.5, figure: 1, rtl: 1.2 };
/** words a viewer reads: anything with a letter or a digit ("1.4", "40%" and "Jebel" are one word each) */
export const countWords = (text: string) => text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const hasFigure = (text: string) => /\d/.test(text);
export const readSeconds = (text: string, o: ReadOpts = {}) => {
  const words = countWords(text);
  if (!words) return 0;
  const figure = o.figure ?? hasFigure(text);
  return ((o.inner && !figure ? READ.innerStart : READ.start) + words / READ.wordsPerSecond + (figure ? READ.figure : 0)) * (o.rtl ? READ.rtl : 1);
};
/** frames a viewer needs to read a text once */
export const readFrames = (text: string, o: ReadOpts = {}) => Math.max(0, Math.ceil(readSeconds(text, o) * (o.fps ?? 30) - 1e-6));
/** a reading window for a timing function; texts are joined with a space, empty ones are left out */
export const read = (texts: (string | number | null | undefined)[], from: number, to: number, o: ReadOpts = {}): Read => {
  // a text that stands twice on the same screen (the heading of the map and the name on its pin) is read once
  const seen = new Set<string>();
  const text = texts
    .map((x) => String(x ?? "").trim())
    .filter((x) => x && !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()))
    .join(" ");
  return { text, from, to, need: readFrames(text, o) };
};
/** the clips get `direction` with their props; a timing function asks this to know whether the text is Arabic */
export const rtlOf = (p: unknown) => (p as { direction?: string } | null)?.direction === "rtl";
