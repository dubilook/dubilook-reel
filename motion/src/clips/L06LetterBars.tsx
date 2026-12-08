import { colourOn, conicCss, heroOf, isV2, setAt, solidGround, toneOf } from "../shared/v2";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BaseProps, SAFE, W, dirSign } from "../shared/props";
import { fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { E, Grain, lerp, mix, prog, rad, rgba, rnd } from "../shared/util";

// L6 · Bars that spell a word.
// Every bar carries one letter on top. A dot hops from bar to bar; each landing presses the bar
// and lights its letter. The next word takes over with its own set of bars. The floor mirrors it all.
// [harakat 07] Any number of words from 1 to 3, each of 3 to 9 letters; the clock follows the letters.

export type BarWord = {
  word: string;
  /** one height per letter, 0..1 of the tallest possible bar. Left out: the bars get a lively, repeatable set of heights */
  heights?: number[];
  /** the sentence above: [before, the bold word, after] */
  line: [string, string, string];
};

export type L06Props = BaseProps & {
  /** 1 to 3 words, each with its sentence */
  words?: BarWord[];
  /** the two word form of before harakat 07, still read when `words` is not given */
  first?: BarWord;
  second?: BarWord;
  /** target length in frames; the pause after each word and the last hold stretch or shrink to meet it */
  frames?: number;
};

export const l06Defaults: Omit<L06Props, keyof BaseProps> = {
  words: [
    { word: "PRICE", heights: [0.62, 0.4, 0.74, 0.33, 0.52], line: ["", "Price", " gets you looking…"] },
    { word: "LOCATION", heights: [0.3, 0.38, 0.46, 0.55, 0.63, 0.72, 0.82, 0.93], line: ["", "Location", " keeps the value."] },
  ],
};

// the bars fill the frame between the sentence and the floor; the row is as wide as the safe margin allows
const FLOOR = 1430;
const MAXH = 780;
const MINH = 0.32; // a bar never stands so low that its letter would sit in the button rail of Instagram
const DOT = 32; // dot radius
const HOP = 13;
const TAIL = 71;

const wordsOf = (p: Pick<L06Props, "words" | "first" | "second">): BarWord[] => {
  const w = p.words && p.words.length ? p.words : ([p.first, p.second].filter(Boolean) as BarWord[]);
  return (w.length ? w : l06Defaults.words!).slice(0, 3);
};
const lettersOf = (bw: BarWord) => [...bw.word];
const heightsOf = (bw: BarWord, j: number) => lettersOf(bw).map((_, i) => Math.max(MINH, Math.min(1, bw.heights?.[i] ?? 0.34 + 0.58 * rnd(i, j, lettersOf(bw).length))));

/** when each word rises, when the dot lands on its first and its last bar */
const schedule = (words: BarWord[]) => {
  let t = 0;
  return words.map((w, j) => {
    const n = lettersOf(w).length;
    const rise0 = j === 0 ? 14 : t + 12;
    const hop0 = j === 0 ? 54 : t + 46;
    const end = hop0 + (n - 1) * HOP;
    const item = { start: t, rise0, hop0, end, n };
    t = end + 16; // the bars of this word start to sink, the next word rises
    return item;
  });
};
/** natural clock: 13 frames a letter, plus the change of words and the last hold. Elastic: the pause on the last bar
 *  of every word (the sentence is read there) and the hold at the end. */
export const l06Timing = (p: Pick<L06Props, "words" | "first" | "second" | "frames">): Timing => {
  const sc = schedule(wordsOf(p));
  const last = sc[sc.length - 1];
  const ws = wordsOf(p);
  return {
    natural: last.end + TAIL,
    elastic: [...sc.slice(0, -1).map((w) => [w.end + 2, w.end + 14] as [number, number]), [last.end + 34, last.end + TAIL]],
    stretch: 4,
    squeeze: 0.4,
    // [harakat 09] the sentence of a word is read once the dot stands on its last bar, until the next word rises
    reads: sc.map((w, j) => read([ws[j].line.join(" ")], Math.max(w.end, j === 0 ? 22 : w.start + 30), j < sc.length - 1 ? sc[j + 1].start - 4 : last.end + TAIL - CUT_GUARD, { rtl: rtlOf(p) })),
  };
};
export const l06Duration = durationOf(l06Timing);
export const l06Range = rangeOf(l06Timing);
/** the length with the default words (kept for older code) */
export const L06_FRAMES = l06Duration(l06Defaults);

type Layout = { x: number; h: number; w: number; ls: number }[];
const layout = (bw: BarWord, j: number, s: number): Layout => {
  const n = lettersOf(bw).length;
  const span = Math.min(W - 2 * SAFE - 20, n * 200);
  const step = span / n;
  const w = Math.min(150, step * 0.72);
  const ls = Math.min(150, w * 1.25); // letter size
  const x0 = W / 2 - span / 2 + step / 2;
  return heightsOf(bw, j).map((h, i) => {
    const k = s === 1 ? i : n - 1 - i;
    return { x: x0 + k * step, h: h * MAXH, w, ls };
  });
};

const L06Clip: React.FC<L06Props> = (props) => {
  const { theme, direction } = props;
  const { palette, fonts } = theme;
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const words = wordsOf(props);
  const sc = schedule(words);
  const L = words.map((w, j) => layout(w, j, s));
  const lastW = words.length - 1;
  const END = sc[lastW].end;

  const barsOf = (j: number) =>
    L[j].map((b, i) => {
      const t = sc[j];
      const rise = j === 0 ? prog(f, t.rise0 + i * 4, t.rise0 + i * 4 + 22, E.back) : prog(f, t.rise0 + i * 3, t.rise0 + i * 3 + 24, E.back);
      const sink = j < lastW ? prog(f, sc[j + 1].start + i * 2, sc[j + 1].start + i * 2 + 16, E.in) : 0;
      const land = t.hop0 + i * HOP;
      const press = Math.max(0, 1 - Math.abs(f - land - 1) / 5) * 20;
      return { ...b, ci: i + j * 3, hh: Math.max(0, b.h * rise * (1 - sink) - press), lit: f >= land, flash: f >= land ? Math.max(0, 1 - (f - land) / 10) : 0, letter: lettersOf(words[j])[i], o: (rise > 0 ? 1 : 0) * (1 - sink) };
    });

  // the dot
  const top = (b: { h: number }) => FLOOR - b.h - DOT - 2;
  let dx = 0;
  let dy = 0;
  let squash = 1;
  const hopBetween = (p0: { x: number; y: number }, p1: { x: number; y: number }, u: number, height: number) => {
    dx = lerp(p0.x, p1.x, u);
    dy = lerp(p0.y, p1.y, u) - 4 * height * u * (1 - u);
    squash = 1 - Math.max(0, 1 - Math.min(u, 1 - u) * 9) * 0.28;
  };
  if (f < sc[0].hop0) {
    // falls in from above the first bar
    const u = prog(f, sc[0].hop0 - 22, sc[0].hop0, E.in);
    dx = lerp(L[0][0].x - s * 260, L[0][0].x, u);
    dy = lerp(-80, top(L[0][0]), u * u);
  } else if (f >= END) {
    // rests on the last bar with a small settling bounce
    const u = f - END;
    const b = L[lastW][L[lastW].length - 1];
    dx = b.x;
    dy = top(b) - Math.abs(Math.sin(u / 5.5)) * 70 * Math.exp(-u / 16);
  } else {
    for (let j = 0; j <= lastW; j++) {
      const t = sc[j];
      const A = L[j];
      if (f >= t.hop0 && f < t.end) {
        const i = Math.floor((f - t.hop0) / HOP);
        const u = ((f - t.hop0) % HOP) / HOP;
        hopBetween({ x: A[i].x, y: top(A[i]) }, { x: A[i + 1].x, y: top(A[i + 1]) }, u, j === 0 ? 190 : 150);
        break;
      }
      if (j < lastW && f >= t.end && f < sc[j + 1].hop0) {
        // one long, high hop across the change of words
        const B = L[j + 1];
        hopBetween({ x: A[A.length - 1].x, y: top(A[A.length - 1]) }, { x: B[0].x, y: top(B[0]) }, (f - t.end) / (sc[j + 1].hop0 - t.end), 380);
        break;
      }
    }
  }

  const bars = words.flatMap((_, j) => barsOf(j)).filter((b) => b.hh > 0.5);
  // the sentence of every word: in with its bars, out when the next word takes over
  const lines = words.map((w, j) => {
    const inP = j === 0 ? prog(f, 4, 22, E.outQuint) : prog(f, sc[j].start + 12, sc[j].start + 30, E.outQuint);
    const outP = j < lastW ? prog(f, sc[j + 1].start - 4, sc[j + 1].start + 10, E.in) : 0;
    return { l: w.line, o: (j === 0 ? prog(f, 4, 18) : inP) * (1 - outP), y: (1 - inP) * 40 - outP * 30, size: fitLines(w.line.join(""), fonts.text, 92, W - 2 * (SAFE + 10), 2, 800, 52) };
  });
  const allLit = prog(f, END + 6, END + 30, E.out);

  // schema v2 (COLOUR-RULES L06): bar k is colour k, its cap the light tint of it, its foot the deeper shade; a bar
  // waits in a washed step of its colour and takes the full colour when the ball lands on it
  const v2 = isV2(theme);
  const paperG = solidGround(palette.paper);
  const barC = (k: number) => setAt(theme, k);
  const barFill = (b: { ci: number; lit: boolean }) => {
    const c = barC(b.ci);
    const wait = mix(c, palette.paper, 0.5);
    return b.lit
      ? `linear-gradient(180deg, ${toneOf(theme, c, 1)} 0px, ${toneOf(theme, c, 1)} 26px, ${c} 27px, ${c} 62%, ${toneOf(theme, c, 3)} 100%)`
      : `linear-gradient(180deg, ${wait} 0px, ${wait} 62%, ${mix(toneOf(theme, c, 3), palette.paper, 0.5)} 100%)`;
  };
  const ball = setAt(theme, 0);
  const keyC = (i: number) => (v2 ? colourOn(theme, paperG, i * 3, 3) : palette.accent);
  const hero = heroOf(theme);

  const Bars: React.FC<{ mirror?: boolean }> = ({ mirror }) => (
    <>
      {bars.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: b.x - b.w / 2,
            top: mirror ? FLOOR : FLOOR - b.hh,
            width: b.w,
            height: b.hh,
            background: mirror
              ? `linear-gradient(180deg, ${rgba(v2 ? barC(b.ci) : palette.ink, v2 ? (b.lit ? 0.42 : 0.2) : 0.34)}, ${rgba(v2 ? barC(b.ci) : palette.ink, 0)} 85%)`
              : v2
              ? barFill(b)
              : `linear-gradient(180deg, ${b.lit ? palette.accent : palette.ink} 0px, ${palette.ink} ${b.lit ? 130 : 0}px, ${palette.ink} 60%, ${rgba(palette.ink, 0.78)} 100%)`,
            borderRadius: mirror ? 0 : `${rad(theme, 8)}px ${rad(theme, 8)}px 0 0`,
            opacity: b.o,
          }}
        />
      ))}
    </>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: palette.paper, direction, overflow: "hidden" }}>
      {/* a soft diagonal light, and a floor that darkens */}
      <AbsoluteFill style={{ background: v2 ? `linear-gradient(${s === 1 ? 128 : 232}deg, ${rgba(hero[0], 0.26)} 0%, ${rgba(hero[1 % hero.length], 0.16)} 22%, ${rgba(hero[hero.length - 1], 0)} 46%)` : `linear-gradient(${s === 1 ? 128 : 232}deg, ${rgba(palette.accent, 0.2)} 0%, ${rgba(palette.accent, 0)} 42%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(palette.ink, 0)} ${FLOOR}px, ${rgba(palette.ink, 0.1)} ${FLOOR + 1}px, ${rgba(palette.ink, 0)} ${FLOOR + 520}px)` }} />

      {/* the sentence above */}
      {lines.map((L, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            top: 250, // inside the Instagram safe area (SAFE_TOP 240)
            left: SAFE + 10,
            right: SAFE + 10,
            textAlign: "center",
            fontFamily: fonts.text,
            fontSize: L.size,
            fontWeight: 500,
            lineHeight: 1.2,
            color: palette.ink,
            opacity: L.o,
            transform: `translateY(${L.y}px)`,
          }}
        >
          {L.l[0]}
          <span style={{ fontWeight: 800, color: keyC(i) }}>{L.l[1]}</span>
          {L.l[2]}
        </div>
      ))}

      <Bars />
      <Bars mirror />
      {/* letters on top of the bars, and their faint mirror */}
      {bars.map((b, i) => (
        <React.Fragment key={i}>
          <div
            style={{
              position: "absolute",
              left: b.x - 100,
              width: 200,
              top: FLOOR - b.hh - b.ls * 1.5,
              textAlign: "center",
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: b.ls,
              lineHeight: 1,
              color: b.lit ? (v2 ? colourOn(theme, paperG, b.ci, 3) : palette.accent) : rgba(palette.ink, 0.45),
              // a letter shows once its bar is tall enough to hold it clear of the button rail of Instagram
              opacity: b.o * prog(b.hh, 190, 236, (x) => x),
              transform: `translateY(${-b.flash * 16}px) scale(${1 + b.flash * 0.35 + (b.lit ? allLit * 0.08 : 0)})`,
            }}
          >
            {b.letter}
          </div>
          <div
            style={{
              position: "absolute",
              left: b.x - 100,
              width: 200,
              top: FLOOR + b.hh + b.ls * 0.5,
              textAlign: "center",
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: b.ls,
              lineHeight: 1,
              color: palette.ink,
              opacity: 0.07 * b.o * prog(b.hh, 190, 236, (x) => x),
              transform: "scaleY(-1)",
            }}
          >
            {b.letter}
          </div>
        </React.Fragment>
      ))}
      {/* floor line */}
      <div style={{ position: "absolute", left: SAFE, right: SAFE, top: FLOOR, height: 3, background: rgba(palette.ink, 0.5) }} />

      {/* v2: a small glow through the whole set travels with the ball */}
      {v2 ? <div style={{ position: "absolute", left: dx - 110, top: dy - 110, width: 220, height: 220, borderRadius: "50%", background: conicCss(theme, f * 5), filter: "blur(34px)", WebkitMaskImage: "radial-gradient(circle, #000 25%, transparent 70%)", opacity: 0.7 }} /> : null}
      {/* the dot and its mirror */}
      <div
        style={{
          position: "absolute",
          left: dx - DOT,
          top: dy - DOT,
          width: DOT * 2,
          height: DOT * 2,
          borderRadius: "50%",
          background: v2
            ? `radial-gradient(circle at 34% 30%, ${toneOf(theme, ball, 0)}, ${ball} 46%, ${toneOf(theme, ball, 4)})`
            : `radial-gradient(circle at 34% 30%, ${mix(palette.accent, palette.highlight, 0.55)}, ${palette.accent} 46%, ${palette.accentDeep})`,
          boxShadow: v2 ? undefined : `0 0 34px ${rgba(palette.accent, 0.55)}`,
          transform: `scale(${1 + (1 - squash) * 0.6}, ${squash})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: dx - DOT,
          top: FLOOR + (FLOOR - dy) - DOT,
          width: DOT * 2,
          height: DOT * 2,
          borderRadius: "50%",
          background: v2 ? ball : palette.accent,
          opacity: 0.16,
          filter: "blur(5px)",
        }}
      />
      <Grain theme={theme} opacity={0.07} />
    </AbsoluteFill>
  );
};

export const L06LetterBars = timed(L06Clip, l06Timing);
