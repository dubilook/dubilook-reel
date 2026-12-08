import { fitLine, fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { colourOn, gradOn, gradText, groundAt, isV2, setOf, textOn } from "../shared/v2";
import { Digits } from "../shared/Digits";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BaseProps, H, Palette, RAIL_X, SAFE, SAFE_BOTTOM, SAFE_TOP, W, dirSign } from "../shared/props";
import { E, Grain, mix, prog, rad } from "../shared/util";

// L2 · Slash wipe and colour field flip.
// Four different diagonal transitions between colour fields. Each field shows one figure
// with a rotated vertical word beside it.
// Rules [owner 7 Dec 2026]: no word is ever cut by a mask or a wipe. Words come in whole from
// outside the frame after a wipe has finished and leave whole before the next one starts, so a
// wipe only ever crosses empty colour. The counter keeps one fixed place for the whole clip.
// The hairlines in the ground are short and sit only where no word can be.

type Ground = "ink" | "accent" | "paper";
export type SlashScene = { ground: Ground; big: string; vertical: string; label: string };
export type SlashKind = "slash" | "shutter" | "split" | "blinds";

export type L02Props = BaseProps & {
  scenes: SlashScene[];
  transitions: SlashKind[];
  sceneFrames: number;
  transitionFrames: number;
  /** target length in frames; the time each figure stands stretches or shrinks to meet it (see `l02Range`) */
  frames?: number;
};

export const l02Defaults: Omit<L02Props, keyof BaseProps> = {
  sceneFrames: 74,
  transitionFrames: 18,
  transitions: ["slash", "shutter", "split", "blinds", "slash"],
  scenes: [
    { ground: "ink", big: "Q4", vertical: "HANDOVER", label: "Creek side tower, sample date 2026" },
    { ground: "accent", big: "40/60", vertical: "PAYMENT PLAN", label: "40% while it is built, 60% on handover" },
    { ground: "paper", big: "+8.4%", vertical: "RENT IN ONE YEAR", label: "Business Bay, one bedroom" },
    { ground: "ink", big: "1,240", vertical: "NEW UNITS", label: "launched in JVC this quarter" },
    { ground: "accent", big: "90", vertical: "DAYS NOTICE", label: "before any change in rent" },
  ],
};

type L02Time = Pick<L02Props, "scenes" | "sceneFrames" | "transitionFrames" | "frames">;
/** natural clock: scenes x sceneFrames and the last wipe. Elastic: the moment every figure stands with its label
 *  (the words are in by frame 30 of a scene and start to leave 15 frames before its wipe). */
export const l02Timing = (p: L02Time): Timing => ({
  natural: p.scenes.length * p.sceneFrames + p.transitionFrames + 6,
  elastic: p.scenes.map((_, i) => [i * p.sceneFrames + 30, i * p.sceneFrames + p.sceneFrames - p.transitionFrames - 15] as [number, number]),
  stretch: 7,
  squeeze: 0.5,
  // [harakat 09] every scene: the figure, its word and its line are all in by frame 30 and start to leave 14 frames before the wipe
  reads: p.scenes.map((sc, i) => read([sc.big, sc.vertical, sc.label], i * p.sceneFrames + 30, i * p.sceneFrames + p.sceneFrames - p.transitionFrames - 14, { rtl: rtlOf(p), figure: true })),
});
export const l02Duration = durationOf<L02Time>(l02Timing);
export const l02Range = rangeOf<L02Time>(l02Timing);

const colours = (g: Ground, p: Palette) =>
  g === "ink"
    ? { bg: p.ink, fg: p.paper, hi: p.accent, dim: p.paperDim }
    : g === "accent"
      ? { bg: p.accent, fg: p.ink, hi: p.paper, dim: p.ink }
      : { bg: p.paper, fg: p.ink, hi: p.accent, dim: mix(p.ink, p.paper, 0.45) };

// rang-05 proposal: a v2 theme gives every scene its own ground from groundCycle and a figure in the number gradient
const colV2 = (theme: BaseProps["theme"], index: number) => {
  if (!isV2(theme)) return null;
  const g = groundAt(theme, index, 150);
  return { bg: g.css, fg: textOn(theme, g, 4.5), hi: colourOn(theme, g, index), dim: textOn(theme, g, 3), num: gradOn(theme, "number", g) ?? gradOn(theme, "hero", g) };
};

const em = (ch: string) => (ch === "%" ? 0.8 : ch === "+" ? 0.5 : "/".includes(ch) ? 0.4 : ".,".includes(ch) ? 0.24 : ch === "1" ? 0.34 : 0.48);

// the slant of every blade: x shifts by SLANT * y
const SLANT = -0.34;
const blade = (a: number, b: number, s: number) => {
  // a, b: x of the two edges at the top of the frame, in LTR space
  const k = SLANT * H;
  const pts: [number, number][] = [
    [a, 0],
    [b, 0],
    [b + k, H],
    [a + k, H],
  ];
  return `polygon(${pts.map(([x, y]) => `${s === 1 ? x : W - x}px ${y}px`).join(",")})`;
};

const Card: React.FC<{ scene: SlashScene; index: number; t: number; out: number } & BaseProps> = ({ scene, index, t, out, theme, direction }) => {
  const { palette, fonts } = theme;
  const c: { bg: string; fg: string; hi: string; dim: string; num?: string[] | null } = colV2(theme, index) ?? colours(scene.ground, palette);
  const s = dirSign(direction);
  // even scenes: figure at the start side, vertical word at the end side. Odd scenes swap.
  const flip = index % 2 === 1 ? -1 : 1;
  const side = s * flip; // +1: figure on the left
  const width = [...scene.big].reduce((a, ch) => a + em(ch), 0);
  // rang-05 proposal: measure the real face, so a wide display face never runs into the vertical word
  const size = Math.min(520, 620 / width, isV2(theme) ? fitLine(scene.big, fonts.display, 520, 620) : Infinity);
  // in: whole, from outside the frame. out: whole, back out of the frame.
  const up = prog(t, 2, 20, E.outQuint);
  const vert = prog(t, 5, 26, E.outQuint);
  const lab = prog(t, 16, 30, E.out) * (1 - prog(out, 0, 0.5));
  // Instagram safe area: on the right, every word ends before the button rail (x 930); the vertical word runs from
  // y 250 to y 1500 only, so it is a little smaller than the frame is tall
  const RIGHT = W - RAIL_X + 6;
  // on odd scenes the word stands on the side of the counter chip (top 250, about 80 px high): it starts below the chip
  const V_TOP = flip === -1 ? 356 : SAFE_TOP + 10;
  const vSize = fitLine(scene.vertical, fonts.condensed, 204, SAFE_BOTTOM - V_TOP - 10, 700, 0.012);
  const labSize = fitLines(scene.label, fonts.text, 50, 600, 3, 700, 34);
  const rtl = direction === "rtl";
  // the horizontal word of an Arabic scene: between the left margin and the button rail, never wider
  const H_W = RAIL_X - 6 - 84;
  const H_LH = 1.3;
  const hSize = fitLine(scene.vertical, fonts.condensed, 150, H_W, 700);
  const drift = t * 0.35;
  return (
    <AbsoluteFill style={{ background: c.bg, overflow: "hidden" }}>
      {/* short hairlines that carry the slash angle. They live only in the empty top band and the
          empty bottom band on the figure's side, so they can never cross a word. */}
      <AbsoluteFill style={{ clipPath: `inset(0 0 ${H - 600}px 0)` }}>
        <AbsoluteFill style={{ clipPath: blade(690 + drift, 696 + drift, side), background: c.fg, opacity: 0.22 }} />
        <AbsoluteFill style={{ clipPath: blade(560 + drift * 1.6, 650 + drift * 1.6, side), background: c.hi, opacity: scene.ground === "accent" ? 0.16 : 0.1 }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `inset(1560px 0 0 0)` }}>
        <AbsoluteFill style={{ clipPath: blade(940 - drift, 946 - drift, side), background: c.fg, opacity: 0.22 }} />
        <AbsoluteFill style={{ clipPath: blade(820 - drift * 1.6, 900 - drift * 1.6, side), background: c.hi, opacity: scene.ground === "accent" ? 0.16 : 0.1 }} />
      </AbsoluteFill>

      {/* the figure: slides in whole from its own side of the frame, and back out the same way */}
      <div
        style={{
          position: "absolute",
          top: 720,
          [side === 1 ? "left" : "right"]: side === 1 ? 78 : RIGHT,
          height: size * 1.02,
        }}
      >
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: size,
            lineHeight: 1,
            ...(c.num ? gradText(c.num, 100) : { color: c.hi }),
            whiteSpace: "nowrap",
            transform: `translateX(${-(1 - up * (1 - E.in(out))) * 900 * side}px) skewX(${(1 - up) * -14 * side}deg)`,
          }}
        >
          {scene.big}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 720 + size * 1.02 + 34,
          [side === 1 ? "left" : "right"]: side === 1 ? 84 : RIGHT + 6,
          width: 600,
          textAlign: side === 1 ? "left" : "right",
          opacity: lab,
          transform: `translateX(${(1 - lab) * -40 * side}px)`,
        }}
      >
        <div style={{ width: 120 * lab, height: 8, background: c.fg, marginBottom: 26, marginLeft: side === 1 ? 0 : "auto" }} />
        <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: labSize, lineHeight: 1.2, color: c.fg, direction }}>{scene.label}</div>
      </div>

      {rtl ? (
        // [harakat 09, owner 8 Dec 2026: "L02 Arabic vertical word: make it HORIZONTAL"] Arabic is not read turned on its
        // side. The word stands as one horizontal line above the figure, on the figure's own edge, as wide as the frame
        // allows (left of the button rail); it comes in from the far side while the figure comes in from its own side.
        <div style={{ position: "absolute", top: 720 - hSize * H_LH - 6, [side === 1 ? "left" : "right"]: side === 1 ? 84 : RIGHT + 6, width: H_W, textAlign: side === 1 ? "left" : "right", overflow: "visible" }}>
          <div
            style={{
              display: "inline-block",
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: hSize,
              lineHeight: H_LH,
              color: c.fg,
              whiteSpace: "nowrap",
              direction,
              transform: `translateX(${((1 - vert) + E.in(out)) * 1300 * side}px)`,
            }}
          >
            {scene.vertical}
          </div>
        </div>
      ) : (
        <>
      {/* the rotated vertical word running up the far edge */}
        <div
          style={{
            position: "absolute",
            bottom: H - SAFE_BOTTOM,
            [side === 1 ? "right" : "left"]: side === 1 ? RIGHT - 4 : 64,
            height: SAFE_BOTTOM - V_TOP,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
          }}
        >
          <div style={{ transform: `translateY(${(1 - vert) * 1900 - E.in(out) * 1900}px)` }}>
            <div
              style={{
                writingMode: "vertical-rl",
                transform: side === 1 ? "rotate(180deg)" : undefined,
                fontFamily: fonts.condensed,
                fontWeight: 700,
                fontSize: vSize,
                lineHeight: 1,
                letterSpacing: "0.01em",
                color: c.fg,
                whiteSpace: "nowrap",
              }}
            >
              {scene.vertical}
            </div>
          </div>
        </div>
        </>
      )}
    </AbsoluteFill>
  );
};

const L02Clip: React.FC<L02Props> = (props) => {
  const { theme, direction, scenes, transitions, sceneFrames, transitionFrames } = props;
  const frame = useCurrentFrame();
  const s = dirSign(direction);
  const { palette, fonts } = theme;
  const base = { theme, direction };
  const count = scenes.length;
  const i = Math.min(count - 1, Math.floor(frame / sceneFrames));
  const t = frame - i * sceneFrames;
  const tStart = sceneFrames - transitionFrames;
  const isLast = i === count - 1;
  // the last scene leaves into a plain dark field
  const inTransition = isLast ? frame >= count * sceneFrames : t >= tStart;
  const tt = isLast ? frame - count * sceneFrames : t - tStart;
  const p = inTransition ? prog(tt, 0, transitionFrames, E.expoInOut) : 0;
  const lead = inTransition ? prog(tt + 3, 0, transitionFrames, E.expoInOut) : 0;
  const kind = transitions[i % transitions.length];

  // words are gone before a wipe starts
  const out = prog(t, tStart - 14, tStart - 1, (x) => x);
  const outLast = prog(frame, count * sceneFrames - 14, count * sceneFrames - 1, (x) => x);
  const current = <Card {...base} scene={scenes[i]} index={i} t={isLast && inTransition ? sceneFrames + tt : t} out={isLast ? outLast : out} />;
  const next = isLast ? (
    <AbsoluteFill style={{ backgroundColor: palette.ink }} />
  ) : (
    <Card {...base} scene={scenes[i + 1]} index={i + 1} t={tt - transitionFrames} out={0} />
  );
  const leadColour = isLast ? palette.paper : colours(scenes[i + 1].ground, palette).hi;

  // rang-05 proposal: every band of a bundle in its own colour of the set
  const SET = setOf(theme);
  const band = (k: number) => (isV2(theme) ? SET[(i * 2 + k) % SET.length] : leadColour);
  let layers: React.ReactNode = current;
  if (inTransition) {
    if (kind === "slash") {
      // one blade: a sliver first, then it opens to both sides
      const w = (q: number) => 14 * Math.min(1, tt / 4) + 3400 * q;
      const cx = 1320 - 250 * p;
      layers = (
        <>
          {current}
          {isV2(theme) ? (
            <>
              <AbsoluteFill style={{ clipPath: blade(cx - w(prog(tt + 7, 0, transitionFrames, E.expoInOut)) / 2, cx + w(prog(tt + 7, 0, transitionFrames, E.expoInOut)) / 2, s), backgroundColor: band(2) }} />
              <AbsoluteFill style={{ clipPath: blade(cx - w(prog(tt + 5, 0, transitionFrames, E.expoInOut)) / 2, cx + w(prog(tt + 5, 0, transitionFrames, E.expoInOut)) / 2, s), backgroundColor: band(1) }} />
            </>
          ) : null}
          <AbsoluteFill style={{ clipPath: blade(cx - w(lead) / 2, cx + w(lead) / 2, s), backgroundColor: band(0) }} />
          <AbsoluteFill style={{ clipPath: blade(cx - w(p) / 2, cx + w(p) / 2, s) }}>{next}</AbsoluteFill>
        </>
      );
    } else if (kind === "shutter") {
      // two blades close from both sides and meet
      const mid = 880;
      layers = (
        <>
          {current}
          {isV2(theme) ? (
            <>
              <AbsoluteFill style={{ clipPath: blade(-200, -200 + (mid + 200) * prog(tt + 6, 0, transitionFrames, E.expoInOut), s), backgroundColor: band(2) }} />
              <AbsoluteFill style={{ clipPath: blade(1900 - (1900 - mid) * prog(tt + 6, 0, transitionFrames, E.expoInOut), 1900, s), backgroundColor: band(3) }} />
            </>
          ) : null}
          <AbsoluteFill style={{ clipPath: blade(-200, -200 + (mid + 200) * lead, s), backgroundColor: band(0) }} />
          <AbsoluteFill style={{ clipPath: blade(1900 - (1900 - mid) * lead, 1900, s), backgroundColor: band(1) }} />
          <AbsoluteFill style={{ clipPath: blade(-200, -200 + (mid + 200) * p, s) }}>{next}</AbsoluteFill>
          <AbsoluteFill style={{ clipPath: blade(1900 - (1900 - mid) * p, 1900, s) }}>{next}</AbsoluteFill>
        </>
      );
    } else if (kind === "split") {
      // the old field is cut along the slash and its two halves slide apart
      const cut = 900;
      const off = p * 1500;
      layers = (
        <>
          {next}
          <AbsoluteFill style={{ clipPath: blade(-3000, cut, s), transform: `translate(${-off * s}px, ${off * 0.2}px)` }}>{current}</AbsoluteFill>
          <AbsoluteFill style={{ clipPath: blade(cut, 4000, s), transform: `translate(${off * s}px, ${-off * 0.2}px)` }}>{current}</AbsoluteFill>
          <AbsoluteFill
            style={{
              clipPath: blade(cut - 5 - off, cut + 5 - off, s),
              backgroundColor: band(0),
              opacity: 1 - p,
            }}
          />
        </>
      );
    } else {
      // blinds: six parallel strips open one after the other
      const n = 6;
      const stripW = 2300 / n;
      layers = (
        <>
          {current}
          {Array.from({ length: n }, (_, k) => {
            const a = -150 + k * stripW;
            const q = prog(tt, k * 1.6, k * 1.6 + transitionFrames - 8, E.expoInOut);
            const ql = prog(tt + 3, k * 1.6, k * 1.6 + transitionFrames - 8, E.expoInOut);
            return (
              <React.Fragment key={k}>
                <AbsoluteFill style={{ clipPath: blade(a, a + stripW * ql + 1, s), backgroundColor: band(k) }} />
                <AbsoluteFill style={{ clipPath: blade(a, a + stripW * q + 1, s) }}>{next}</AbsoluteFill>
              </React.Fragment>
            );
          })}
        </>
      );
    }
  }

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink }}>
      {layers}
      {/* the counter: one fixed place for the whole clip, above every wipe, never cut */}
      <div
        style={{
          position: "absolute",
          top: 250, // inside the Instagram safe area (SAFE_TOP 240)
          [s === 1 ? "left" : "right"]: SAFE + 16,
          background: palette.ink,
          color: palette.paper,
          border: `3px solid ${palette.paper}`,
          borderRadius: rad(theme, 14),
          padding: "8px 22px 10px",
          fontFamily: fonts.condensed,
          fontWeight: 700,
          fontSize: 44,
          letterSpacing: "0.12em",
          direction: "ltr",
          opacity: prog(frame, 4, 16) * (1 - prog(frame, count * sceneFrames, count * sceneFrames + 8)),
        }}
      >
        <Digits text={`${String(Math.min(count, i + 1 + (inTransition && !isLast && p > 0.5 ? 1 : 0))).padStart(2, "0")} / ${String(count).padStart(2, "0")}`} family={fonts.condensed} weight={700} />
      </div>
      <Grain theme={theme} opacity={0.08} />
    </AbsoluteFill>
  );
};

export const L02SlashFlip = timed(L02Clip, l02Timing);
