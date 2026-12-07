import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BaseProps, W, dirSign } from "../shared/props";
import { E, Grain, lerp, prog, rgba } from "../shared/util";

// L6 · Bars that spell a word.
// Every bar carries one letter on top. A dot hops from bar to bar; each landing presses the bar
// and lights its letter. A second word takes over with its own set of bars. The floor mirrors it all.

export type BarWord = {
  word: string;
  /** one height per letter, 0..1 of the tallest possible bar */
  heights: number[];
  /** the sentence above: [before, the bold word, after] */
  line: [string, string, string];
};

export type L06Props = BaseProps & {
  first: BarWord;
  second: BarWord;
};

export const l06Defaults: Omit<L06Props, keyof BaseProps> = {
  first: { word: "PRICE", heights: [0.62, 0.4, 0.74, 0.33, 0.52], line: ["", "Price", " gets you looking…"] },
  second: { word: "LOCATION", heights: [0.3, 0.38, 0.46, 0.55, 0.63, 0.72, 0.82, 0.93], line: ["", "Location", " keeps the value."] },
};

export const L06_FRAMES = 330;

const FLOOR = 1240;
const MAXH = 640;
const HOP = 13;

type Layout = { x: number; h: number; w: number }[];
const layout = (bw: BarWord, s: number): Layout => {
  const n = bw.word.length;
  const span = Math.min(860, n * 118);
  const w = Math.min(86, (span / n) * 0.66);
  const step = span / n;
  const x0 = W / 2 - span / 2 + step / 2;
  return bw.heights.map((h, i) => {
    const k = s === 1 ? i : n - 1 - i;
    return { x: x0 + k * step, h: h * MAXH, w };
  });
};

export const L06LetterBars: React.FC<L06Props> = ({ palette, fonts, direction, first, second }) => {
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const A = layout(first, s);
  const B = layout(second, s);

  // timeline
  const A_RISE = 14;
  const A_HOP0 = 54; // dot lands on the first bar
  const A_END = A_HOP0 + (A.length - 1) * HOP;
  const SWAP = A_END + 16; // bars of the first word sink, the second word rises
  const B_HOP0 = SWAP + 46;
  const B_END = B_HOP0 + (B.length - 1) * HOP;

  const landA = (i: number) => A_HOP0 + i * HOP;
  const landB = (i: number) => B_HOP0 + i * HOP;

  const barsA = A.map((b, i) => {
    const rise = prog(f, A_RISE + i * 4, A_RISE + i * 4 + 22, E.back);
    const sink = prog(f, SWAP + i * 2, SWAP + i * 2 + 16, E.in);
    const press = Math.max(0, 1 - Math.abs(f - landA(i) - 1) / 5) * 20;
    return { ...b, hh: Math.max(0, b.h * rise * (1 - sink) - press), lit: f >= landA(i), flash: f >= landA(i) ? Math.max(0, 1 - (f - landA(i)) / 10) : 0, letter: first.word[i], o: 1 - sink };
  });
  const barsB = B.map((b, i) => {
    const rise = prog(f, SWAP + 12 + i * 3, SWAP + 12 + i * 3 + 24, E.back);
    const press = Math.max(0, 1 - Math.abs(f - landB(i) - 1) / 5) * 20;
    return { ...b, hh: Math.max(0, b.h * rise - press), lit: f >= landB(i), flash: f >= landB(i) ? Math.max(0, 1 - (f - landB(i)) / 10) : 0, letter: second.word[i], o: rise > 0 ? 1 : 0 };
  });

  // the dot
  const top = (b: { h: number }) => FLOOR - b.h - 26;
  let dx = 0;
  let dy = 0;
  let squash = 1;
  const hopBetween = (p0: { x: number; y: number }, p1: { x: number; y: number }, u: number, height: number) => {
    dx = lerp(p0.x, p1.x, u);
    dy = lerp(p0.y, p1.y, u) - 4 * height * u * (1 - u);
    squash = 1 - Math.max(0, 1 - Math.min(u, 1 - u) * 9) * 0.28;
  };
  const start = { x: A[0].x - s * 260, y: -80 };
  if (f < A_HOP0) {
    const u = prog(f, A_HOP0 - 22, A_HOP0, E.in);
    dx = lerp(start.x, A[0].x, u);
    dy = lerp(start.y, top(A[0]), u * u);
  } else if (f < A_END) {
    const i = Math.floor((f - A_HOP0) / HOP);
    const u = ((f - A_HOP0) % HOP) / HOP;
    hopBetween({ x: A[i].x, y: top(A[i]) }, { x: A[i + 1].x, y: top(A[i + 1]) }, u, 150);
  } else if (f < B_HOP0) {
    // one long, high hop across the change of words
    const u = (f - A_END) / (B_HOP0 - A_END);
    hopBetween({ x: A[A.length - 1].x, y: top(A[A.length - 1]) }, { x: B[0].x, y: top(B[0]) }, u, 420);
  } else if (f < B_END) {
    const i = Math.floor((f - B_HOP0) / HOP);
    const u = ((f - B_HOP0) % HOP) / HOP;
    hopBetween({ x: B[i].x, y: top(B[i]) }, { x: B[i + 1].x, y: top(B[i + 1]) }, u, 130);
  } else {
    // rests on the last bar with a small settling bounce
    const u = f - B_END;
    dx = B[B.length - 1].x;
    dy = top(B[B.length - 1]) - Math.abs(Math.sin(u / 5.5)) * 70 * Math.exp(-u / 16);
  }

  const bars = [...barsA, ...barsB].filter((b) => b.hh > 0.5);
  const lineA = 1 - prog(f, SWAP - 4, SWAP + 10, E.in);
  const lineB = prog(f, SWAP + 12, SWAP + 30, E.outQuint);
  const allLit = prog(f, B_END + 6, B_END + 30, E.out);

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
              ? `linear-gradient(180deg, ${rgba(palette.ink, 0.34)}, ${rgba(palette.ink, 0)} 85%)`
              : `linear-gradient(180deg, ${b.lit ? palette.accent : palette.ink} 0px, ${palette.ink} ${b.lit ? 90 : 0}px, ${palette.ink} 60%, ${rgba(palette.ink, 0.78)} 100%)`,
            borderRadius: mirror ? 0 : "4px 4px 0 0",
            opacity: b.o,
          }}
        />
      ))}
    </>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: palette.paper, direction, overflow: "hidden" }}>
      {/* a soft diagonal light, and a floor that darkens */}
      <AbsoluteFill style={{ background: `linear-gradient(${s === 1 ? 128 : 232}deg, ${rgba(palette.accent, 0.2)} 0%, ${rgba(palette.accent, 0)} 42%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(palette.ink, 0)} ${FLOOR}px, ${rgba(palette.ink, 0.1)} ${FLOOR + 1}px, ${rgba(palette.ink, 0)} ${FLOOR + 520}px)` }} />

      {/* the sentence above */}
      {[
        { l: first.line, o: lineA, y: (1 - prog(f, 4, 22, E.outQuint)) * 40 - (1 - lineA) * 30 },
        { l: second.line, o: lineB, y: (1 - lineB) * 40 },
      ].map((L, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            top: 300,
            left: 80,
            right: 80,
            textAlign: "center",
            fontFamily: fonts.text,
            fontSize: 78,
            fontWeight: 500,
            lineHeight: 1.2,
            color: palette.ink,
            opacity: L.o * (i === 0 ? prog(f, 4, 18) : 1),
            transform: `translateY(${L.y}px)`,
          }}
        >
          {L.l[0]}
          <span style={{ fontWeight: 800, color: palette.accent }}>{L.l[1]}</span>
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
              left: b.x - 60,
              width: 120,
              top: FLOOR - b.hh - 112,
              textAlign: "center",
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: 74,
              lineHeight: 1,
              color: b.lit ? palette.accent : rgba(palette.ink, 0.45),
              opacity: b.o,
              transform: `translateY(${-b.flash * 16}px) scale(${1 + b.flash * 0.35 + (b.lit ? allLit * 0.08 : 0)})`,
            }}
          >
            {b.letter}
          </div>
          <div
            style={{
              position: "absolute",
              left: b.x - 60,
              width: 120,
              top: FLOOR + b.hh + 38,
              textAlign: "center",
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: 74,
              lineHeight: 1,
              color: palette.ink,
              opacity: 0.07 * b.o,
              transform: "scaleY(-1)",
            }}
          >
            {b.letter}
          </div>
        </React.Fragment>
      ))}
      {/* floor line */}
      <div style={{ position: "absolute", left: 70, right: 70, top: FLOOR, height: 3, background: rgba(palette.ink, 0.5) }} />

      {/* the dot and its mirror */}
      <div
        style={{
          position: "absolute",
          left: dx - 24,
          top: dy - 24,
          width: 48,
          height: 48,
          borderRadius: "50%",
          background: `radial-gradient(circle at 34% 30%, #ffb38a, ${palette.accent} 46%, ${palette.accentDeep})`,
          boxShadow: `0 0 34px ${rgba(palette.accent, 0.55)}`,
          transform: `scale(${1 + (1 - squash) * 0.6}, ${squash})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: dx - 24,
          top: FLOOR + (FLOOR - dy) - 24,
          width: 48,
          height: 48,
          borderRadius: "50%",
          background: palette.accent,
          opacity: 0.16,
          filter: "blur(5px)",
        }}
      />
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
