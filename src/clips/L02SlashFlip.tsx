import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BaseProps, H, Palette, W, dirSign } from "../shared/props";
import { E, Grain, prog } from "../shared/util";

// L2 · Slash wipe and colour field flip.
// Four different diagonal transitions between colour fields. Each field shows one figure
// with a rotated vertical word beside it.

type Ground = "ink" | "accent" | "paper";
export type SlashScene = { ground: Ground; big: string; vertical: string; label: string };
export type SlashKind = "slash" | "shutter" | "split" | "blinds";

export type L02Props = BaseProps & {
  scenes: SlashScene[];
  transitions: SlashKind[];
  sceneFrames: number;
  transitionFrames: number;
};

export const l02Defaults: Omit<L02Props, keyof BaseProps> = {
  sceneFrames: 64,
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

export const l02Duration = (p: Pick<L02Props, "scenes" | "sceneFrames" | "transitionFrames">) =>
  p.scenes.length * p.sceneFrames + p.transitionFrames + 6;

const colours = (g: Ground, p: Palette) =>
  g === "ink"
    ? { bg: p.ink, fg: p.paper, hi: p.accent, dim: p.paperDim }
    : g === "accent"
      ? { bg: p.accent, fg: p.ink, hi: p.paper, dim: p.ink }
      : { bg: p.paper, fg: p.ink, hi: p.accent, dim: "#6d6a64" };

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

const Card: React.FC<{ scene: SlashScene; index: number; count: number; t: number } & BaseProps> = ({
  scene,
  index,
  count,
  t,
  palette,
  fonts,
  direction,
}) => {
  const c = colours(scene.ground, palette);
  const s = dirSign(direction);
  // even scenes: figure at the start side, vertical word at the end side. Odd scenes swap.
  const flip = index % 2 === 1 ? -1 : 1;
  const side = s * flip; // +1: figure on the left
  const width = [...scene.big].reduce((a, ch) => a + em(ch), 0);
  const size = Math.min(520, 640 / width);
  const up = prog(t, 8, 26, E.outQuint);
  const vert = prog(t, 12, 34, E.outQuint);
  const lab = prog(t, 22, 38, E.out);
  const drift = t * 0.35;
  return (
    <AbsoluteFill style={{ backgroundColor: c.bg, overflow: "hidden" }}>
      {/* two hairline blades in the ground: the field always carries the slash angle */}
      <AbsoluteFill style={{ clipPath: blade(1180 + drift, 1186 + drift, side), background: c.fg, opacity: 0.22 }} />
      <AbsoluteFill style={{ clipPath: blade(1240 + drift * 1.6, 1420 + drift * 1.6, side), background: c.hi, opacity: scene.ground === "accent" ? 0.16 : 0.1 }} />

      <div
        style={{
          position: "absolute",
          top: 150,
          [side === 1 ? "left" : "right"]: 84,
          fontFamily: fonts.condensed,
          fontWeight: 700,
          fontSize: 44,
          letterSpacing: "0.12em",
          color: c.fg,
          opacity: 0.75 * lab,
        }}
      >
        {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
      </div>

      {/* the figure, revealed from behind its own baseline */}
      <div
        style={{
          position: "absolute",
          top: 720,
          [side === 1 ? "left" : "right"]: 78,
          height: size * 1.02,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: size,
            lineHeight: 1,
            color: c.hi,
            whiteSpace: "nowrap",
            transform: `translateY(${(1 - up) * 105}%) skewX(${(1 - up) * -12 * side}deg)`,
          }}
        >
          {scene.big}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 720 + size * 1.02 + 34,
          [side === 1 ? "left" : "right"]: 84,
          width: 600,
          textAlign: side === 1 ? "left" : "right",
          opacity: lab,
          transform: `translateX(${(1 - lab) * -40 * side}px)`,
        }}
      >
        <div style={{ width: 120 * lab, height: 8, background: c.fg, marginBottom: 26, marginLeft: side === 1 ? 0 : "auto" }} />
        <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 50, lineHeight: 1.2, color: c.fg }}>{scene.label}</div>
      </div>

      {/* the rotated vertical word running up the far edge */}
      <div
        style={{
          position: "absolute",
          bottom: 130,
          [side === 1 ? "right" : "left"]: 64,
          height: 1560,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
        }}
      >
        <div style={{ transform: `translateY(${(1 - vert) * 1000}px)` }}>
          <div
            style={{
              writingMode: "vertical-rl",
              transform: side === 1 ? "rotate(180deg)" : undefined,
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: 232,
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
    </AbsoluteFill>
  );
};

export const L02SlashFlip: React.FC<L02Props> = (props) => {
  const { palette, fonts, direction, scenes, transitions, sceneFrames, transitionFrames } = props;
  const frame = useCurrentFrame();
  const s = dirSign(direction);
  const base = { palette, fonts, direction };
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

  const current = <Card {...base} scene={scenes[i]} index={i} count={count} t={isLast && inTransition ? sceneFrames + tt : t} />;
  const next = isLast ? (
    <AbsoluteFill style={{ backgroundColor: palette.ink }} />
  ) : (
    <Card {...base} scene={scenes[i + 1]} index={i + 1} count={count} t={tt - transitionFrames} />
  );
  const leadColour = isLast ? palette.paper : colours(scenes[i + 1].ground, palette).hi;

  let layers: React.ReactNode = current;
  if (inTransition) {
    if (kind === "slash") {
      // one blade: a sliver first, then it opens to both sides
      const w = (q: number) => 14 * Math.min(1, tt / 4) + 3400 * q;
      const cx = 1320 - 250 * p;
      layers = (
        <>
          {current}
          <AbsoluteFill style={{ clipPath: blade(cx - w(lead) / 2, cx + w(lead) / 2, s), backgroundColor: leadColour }} />
          <AbsoluteFill style={{ clipPath: blade(cx - w(p) / 2, cx + w(p) / 2, s) }}>{next}</AbsoluteFill>
        </>
      );
    } else if (kind === "shutter") {
      // two blades close from both sides and meet
      const mid = 880;
      layers = (
        <>
          {current}
          <AbsoluteFill style={{ clipPath: blade(-200, -200 + (mid + 200) * lead, s), backgroundColor: leadColour }} />
          <AbsoluteFill style={{ clipPath: blade(1900 - (1900 - mid) * lead, 1900, s), backgroundColor: leadColour }} />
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
              backgroundColor: leadColour,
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
                <AbsoluteFill style={{ clipPath: blade(a, a + stripW * ql + 1, s), backgroundColor: leadColour }} />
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
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};
