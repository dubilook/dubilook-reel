import React from "react";
import { AbsoluteFill, Freeze, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { EndFrame, endFrameDefaults, endGround } from "../shared/EndFrame";
import { fitLine } from "../shared/fitLine";
import { BaseProps, H, W } from "../shared/props";
import { colourOn, gradCss, gradText, heroOf, isLight, isV2, numberOn, solidGround } from "../shared/v2";
import { E, prog, rad, rgba } from "../shared/util";
import { hasFigure, readFrames } from "../shared/timing";
import { Wipe } from "./Reel01";
import { TECHNIQUES } from "./techniques";

// [harakat 08] THE DAILY REEL. It plays a PLAN: which techniques, with which content, for how long, and how it ends.
// The plan is made by `picker/pick.mjs` from one news item; this file holds no content, no colour and no font.
//   parts   the screens in order: a technique id, its props, and the length it should have (`frames`)
//   end     "A" = the end frame in the look of the theme, then the logo motion · "B" = the logo motion only
// The length of the composition is the sum of the parts (each held inside the range of its technique) plus the ending;
// `calculateMetadata` in Root asks `dailyReelDuration`.

export type ReelClosing = {
  /** the closing question, already broken into lines (2 to 4) */
  lines: string[];
  /** index of the line drawn in the number gradient of the theme */
  keyLine: number;
  /** the small lines under the rule: "Source: The National", "26 November 2026" */
  source: string;
  date: string;
};

export type ReelPart = {
  /** "L01" … "L12" */
  technique: string;
  /** the technique's own props (content), without theme and direction */
  props: Record<string, unknown>;
  /** the length this screen should have; the technique holds it inside its own range */
  frames: number;
  /** play the technique's natural clock from this frame instead of fitting it to `frames` (a loop used as a ground) */
  offset?: number;
  /** the closing question and the source line, drawn over this screen */
  closing?: ReelClosing;
};

export type ReelEnd = "A" | "B";

export type DailyReelProps = BaseProps & {
  lang: "en" | "ar" | "fa";
  parts: ReelPart[];
  end: ReelEnd;
  /** which logo motion closes the reel; "auto" follows the ground of the end frame of the theme */
  logoEnd?: "auto" | "dark" | "light";
};

/** frames of the theme end frame before the logo motion takes over (ending A) */
export const END_A_FRAMES = 96;
/** the two meet in a cross fade of this many frames */
export const END_CROSS = 10;
/** the owner's logo motion, 4.13 s */
export const LOGO_FRAMES = 124;
const FADE = 12;
const LOGO = { dark: "assets/engine/logo-end-dark.mp4", light: "assets/engine/logo-end-light.mp4" };

/** [harakat 09] the closing question: its last line has risen at 34 + 9 a line, the source line stands at 78; from
 *  then the whole block is read (reading rule of `shared/timing`), and the screen fades to black in its last 12 frames */
export const closingRead = (c: ReelClosing, rtl: boolean) => {
  const text = [...c.lines, c.source, c.date].join(" ");
  const from = Math.max(78, 34 + (c.lines.length - 1) * 9);
  return { text, from, need: readFrames(text, { rtl, figure: hasFigure(c.lines.join(" ")) }) };
};
export const closingFrames = (c: ReelClosing, rtl: boolean) => {
  const r = closingRead(c, rtl);
  return r.from + r.need + FADE;
};
/** the length a screen really has. A text screen is never shorter than its reading time, whatever `frames` says:
 *  the technique holds `frames` inside its own range (`shared/timing`), and the closing question has its own floor. */
export const partFrames = (p: ReelPart, direction: BaseProps["direction"] = "ltr"): number => {
  const t = TECHNIQUES[p.technique];
  if (!t) throw new Error(`DailyReel: unknown technique "${p.technique}"`);
  if (typeof p.offset === "number") return Math.max(1, Math.round(p.frames), p.closing ? closingFrames(p.closing, direction === "rtl") : 1);
  return t.duration({ ...p.props, direction, frames: p.frames });
};
export const endFrames = (end: ReelEnd) => (end === "A" ? END_A_FRAMES - END_CROSS + LOGO_FRAMES : LOGO_FRAMES);
export const dailyReelBody = (p: Pick<DailyReelProps, "parts" | "direction">) => p.parts.reduce((a, x) => a + partFrames(x, p.direction), 0);
export const dailyReelDuration = (p: Pick<DailyReelProps, "parts" | "end" | "direction">) => dailyReelBody(p) + endFrames(p.end);

/** the closing question over the last screen, with the source line */
const Closing: React.FC<BaseProps & ReelClosing> = ({ theme, direction, lines, keyLine, source, date }) => {
  const f = useCurrentFrame();
  const { palette, fonts } = theme;
  const rtl = direction === "rtl";
  const src = prog(f, 58, 78, E.outQuint);
  const v2 = isV2(theme);
  // the pool behind the question is the dark side of the theme, whatever the theme calls it
  const dark = isLight(palette.ink) ? palette.paper : palette.ink;
  const lightText = isLight(palette.ink) ? palette.ink : palette.paper;
  const G = solidGround(dark);
  const keyFill = v2 ? numberOn(theme, G) : null;
  const keyC = v2 ? colourOn(theme, G, 0, 3) : palette.accent;
  // a wide display face shrinks until the longest line fits the clear pool in the middle
  const POOL = W - 2 * 226;
  const qSize = Math.min(...lines.map((l) => fitLine(l, fonts.display, rtl ? 70 : 76, POOL)));
  const blockH = lines.length * qSize * (rtl ? 1.5 : 1.14) + 150;
  const top = Math.round(960 - blockH / 2);
  return (
    <AbsoluteFill style={{ direction }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 46% ${Math.round(16 + lines.length * 3)}% at 50% 50%, ${rgba(dark, 0.95)} 45%, ${rgba(dark, 0)} 100%)` }} />
      <div style={{ position: "absolute", left: 226, right: 226, top, textAlign: "center" }}>
        {lines.map((l, i) => {
          const inP = prog(f, 14 + i * 9, 34 + i * 9, E.outQuint);
          return (
            <div key={i} style={{ overflow: "hidden", paddingTop: rtl ? 14 : 6, paddingBottom: rtl ? 10 : 0 }}>
              <div style={{ fontFamily: fonts.display, fontSize: qSize, lineHeight: rtl ? 1.32 : 1.14, whiteSpace: "nowrap", display: "inline-block", ...(i === keyLine ? (keyFill ? gradText(keyFill, 90) : { color: keyC }) : { color: lightText }), transform: `translateY(${(1 - inP) * 120}%)` }}>{l}</div>
            </div>
          );
        })}
        <div style={{ width: (v2 ? 180 : 90) * src, height: 8, background: v2 ? gradCss(heroOf(theme), 90) : palette.accent, borderRadius: rad(theme, 4), margin: "34px auto 26px" }} />
        <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 34, lineHeight: rtl ? 1.6 : 1.35, color: lightText, opacity: src * 0.82 }}>
          {source}
          <br />
          {date}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const DailyReel: React.FC<DailyReelProps> = ({ theme, direction, parts, end, logoEnd = "auto" }) => {
  const f = useCurrentFrame();
  const base: BaseProps = { theme, direction };
  let start = 0;
  const cuts: number[] = [];
  const body = parts.map((part, i) => {
    const t = TECHNIQUES[part.technique];
    const frames = partFrames(part, direction);
    const from = start;
    start += frames;
    if (i < parts.length - 1) cuts.push(start);
    const local = Math.max(0, f - from);
    return (
      <Sequence key={`${i}-${part.technique}`} from={from} durationInFrames={frames} layout="none">
        <AbsoluteFill>
          {typeof part.offset === "number" ? (
            <Freeze frame={part.offset + local}>
              <t.Cmp {...base} {...part.props} />
            </Freeze>
          ) : (
            <Freeze frame={local}>
              <t.Cmp {...base} {...part.props} frames={part.frames} />
            </Freeze>
          )}
          {part.closing ? (
            <Freeze frame={local}>
              <Closing {...base} {...part.closing} />
            </Freeze>
          ) : null}
        </AbsoluteFill>
      </Sequence>
    );
  });
  const bodyEnd = start;
  const toBlack = prog(f, bodyEnd - FADE, bodyEnd, E.in);
  const lightEnd = logoEnd === "auto" ? isLight(endGround(theme.palette.ink)) : logoEnd === "light";
  const logoFile = lightEnd ? LOGO.light : LOGO.dark;
  const logoFrom = end === "A" ? bodyEnd + END_A_FRAMES - END_CROSS : bodyEnd;
  return (
    <AbsoluteFill style={{ backgroundColor: theme.palette.shadow }}>
      {body}
      {cuts.map((c, i) => (
        <Wipe key={c} {...base} at={c} flip={i % 2 === 1} index={i} />
      ))}
      <AbsoluteFill style={{ backgroundColor: theme.palette.shadow, opacity: toBlack }} />
      {end === "A" ? (
        <Sequence from={bodyEnd} durationInFrames={END_A_FRAMES} layout="none">
          <AbsoluteFill style={{ opacity: prog(f, bodyEnd, bodyEnd + 8, E.out) }}>
            <Freeze frame={Math.max(0, f - bodyEnd)}>
              <EndFrame {...base} {...endFrameDefaults} />
            </Freeze>
          </AbsoluteFill>
        </Sequence>
      ) : null}
      <Sequence from={logoFrom} durationInFrames={LOGO_FRAMES} layout="none">
        <AbsoluteFill style={{ opacity: prog(f, logoFrom, logoFrom + (end === "A" ? END_CROSS : 8), E.out) }}>
          <OffthreadVideo src={staticFile(logoFile)} muted style={{ width: W, height: H }} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
