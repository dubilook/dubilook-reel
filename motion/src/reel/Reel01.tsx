import React from "react";
import { AbsoluteFill, Audio, Freeze, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { L01WordPunch, L01Props, l01Duration } from "../clips/L01WordPunch";
import { L05HeroObject, L05Props, l05Duration } from "../clips/L05HeroObject";
import { L07RayDonut, L07Props, l07Duration } from "../clips/L07RayDonut";
import { L09MapPins, L09Props, l09Duration } from "../clips/L09MapPins";
import { L11IconParticles, L11Props } from "../clips/L11IconParticles";
import { EndFrame, endFrameDefaults } from "../shared/EndFrame";
import { fitLine } from "../shared/fitLine";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { colourOn, gradCss, gradText, heroOf, isV2, numberOn, setAt, solidGround } from "../shared/v2";
import { E, clamp, prog, rad, rgba } from "../shared/util";

// REEL 01 · the first full reel, assembled from five lab techniques and the engine's end card.
// Every word and figure comes from one item the live engine published (see `source` below).
// The look is whatever `theme` is passed; the reel itself holds no colour, font or texture.

/** the published item this reel is built from: engine item 1104, reel, 27 Nov 2026 */
export const reel01Source = {
  engineItem: 1104,
  publishedAt: "2026-11-27T18:31:13+04:00",
  permalink: "https://www.instagram.com/reel/DgP5gw3BvXY/",
  headline: "Nakheel Awards 1.4 Billion Dirham Villa Deal",
  sub: "176 villas rise on Palm Jebel Ali, twice the size of Palm Jumeirah when complete.",
  detail: "The 1.4 Billion Dirham deal covers 128 beach villas and 48 coral villas across fronds A to D.",
  question: "Would you bet on Palm Jebel Ali's next villa launch?",
  source: "The National",
  date: "26 November 2026",
};

type Omitted<T> = Omit<T, keyof BaseProps>;

const headline: Omitted<L01Props> = {
  captions: [reel01Source.headline],
  beats: [
    { word: "NAKHEEL", frames: 30, ground: "paper", enter: "blur", caption: [0, 0] },
    { word: "AWARDS", frames: 24, ground: "ink", enter: "rise", caption: [0, 1] },
    { word: "1.4 BILLION", frames: 48, ground: "ink", accent: true, enter: "slam", caption: [0, 3] },
    { word: "DIRHAM", frames: 24, ground: "paper", enter: "blur", caption: [0, 4] },
    { word: "VILLA DEAL", frames: 54, ground: "ink", accent: true, enter: "track", caption: [0, 6] },
  ],
};

const hero: Omitted<L05Props> = {
  ideaFrames: 108,
  objectTone: "mono",
  tag: "LAUNCH",
  ideas: [
    { small: "176 villas rise on", big: [{ t: "Palm Jebel Ali,", mark: "marker" }], object: "assets/bank/house-3ccdd3fc4e92.png", move: "fromHorizon", size: 820 },
    { small: "twice the size of", big: [{ t: "Palm Jumeirah", mark: "circle" }, "when complete."], object: "assets/bank/key-9a0db34d50b4.png", move: "fromCamera", size: 780 },
  ],
};

const map: Omitted<L09Props> = {
  heading: "PALM JEBEL ALI",
  pinImage: "assets/icons3d/map-pin.png",
  chosen: 1,
  coordinates: "Fronds A to D",
  city: "DUBAI, UAE",
  pins: [
    { name: "PALM JUMEIRAH", x: 760, y: 300 },
    { name: "PALM JEBEL ALI", x: 330, y: 620 },
  ],
};

const split: Omitted<L07Props> = {
  title: "176 VILLAS",
  subtitle: "Palm Jebel Ali, fronds A to D",
  unit: "",
  parts: [
    { value: 128, name: "beach villas", tone: "accent" },
    { value: 48, name: "coral villas", tone: "paper" },
  ],
};

const field: Omitted<L11Props> = {
  icons: ["house", "key-round", "map-pin", "bank:coin", "bank:building", "file-text", "handshake", "bed-double", "calendar", "tag", "lock"],
  count: 54,
  loopFrames: 300,
  shape: "house",
  title: [],
  kicker: "",
};

// One part of the reel: `frames` on the reel's clock, and the clip's own frame for each of them.
type Part = { id: string; frames: number; at: (t: number) => number; render: (p: BaseProps) => React.ReactNode };

// [harakat 07] every technique is asked for the length the reel gives it (`frames`); none is played faster any more
// [harakat 09] and a technique whose texts need more time to be read takes it (reading rule of `shared/timing`):
// the length of a part is what the technique really plays for that target, so no screen is cut before it ends
const partsOf = (direction: BaseProps["direction"]): Part[] => {
  const d = { direction } as any;
  const n01 = l01Duration({ ...d, ...headline, frames: 180 });
  const n05 = l05Duration({ ...d, ...hero, frames: 216 });
  const n09 = l09Duration({ ...d, ...map, frames: 232 });
  const n07 = l07Duration({ ...d, ...split, frames: 226 });
  return [
    { id: "L01", frames: n01, at: (t) => t, render: (p) => <L01WordPunch {...p} {...headline} frames={180} /> },
    { id: "L05", frames: n05, at: (t) => t, render: (p) => <L05HeroObject {...p} {...hero} frames={216} /> },
    { id: "L09", frames: n09, at: (t) => t, render: (p) => <L09MapPins {...p} {...map} frames={232} /> },
    { id: "L07", frames: n07, at: (t) => t, render: (p) => <L07RayDonut {...p} {...split} frames={226} /> },
    // the icon field from frame 60 of its loop: the icons gather into the house while the question stands
    { id: "L11", frames: 156, at: (t) => 60 + t, render: (p) => <L11IconParticles {...p} {...field} /> },
  ];
};
const END_FRAMES = 124; // the engine's end card, 4.13 s
const FADE = 12;

export const reel01DurationOf = (p: { direction?: BaseProps["direction"] }) => partsOf(p.direction ?? "ltr").reduce((a, x) => a + x.frames, 0) + END_FRAMES;
export const reel01Duration = reel01DurationOf({ direction: "ltr" });

/** a slanted band of the accent colour crosses the frame; the cut happens while it covers everything */
export const Wipe: React.FC<BaseProps & { at: number; flip: boolean; index?: number }> = ({ theme, direction, at, flip, index = 0 }) => {
  const f = useCurrentFrame();
  const HALF = 9;
  if (f < at - HALF || f > at + HALF) return null;
  const p = (f - (at - HALF)) / (HALF * 2);
  const s = dirSign(direction) * (flip ? -1 : 1);
  const BW = W * 1.9;
  const left = interpolate(p, [0, 1], [-BW - 320, W + 320]);
  const { palette } = theme;
  // schema v2: every cut takes its own three colours of the set (edge, hairline, body), so no two wipes look the same
  const v2 = isV2(theme);
  const cEdge = v2 ? setAt(theme, index * 2 + 1) : palette.accent2;
  const cBody = v2 ? setAt(theme, index * 2) : palette.accent;
  const cLine = v2 ? setAt(theme, index * 2 + 3) : palette.ink;
  return (
    <AbsoluteFill style={{ transform: s === 1 ? undefined : "scaleX(-1)", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left,
          top: -200,
          width: BW,
          height: H + 400,
          transform: "skewX(-14deg)",
          background: `linear-gradient(90deg, ${cEdge} 0, ${cEdge} 70px, ${cLine} 70px, ${cLine} 84px, ${cBody} 84px, ${cBody} calc(100% - 84px), ${cLine} calc(100% - 84px), ${cLine} calc(100% - 70px), ${cEdge} calc(100% - 70px))`,
        }}
      />
    </AbsoluteFill>
  );
};

/** the closing question over the icon field, with the source line */
const Closing: React.FC<BaseProps> = ({ theme, direction }) => {
  const f = useCurrentFrame();
  const { palette, fonts } = theme;
  const lines = ["WOULD YOU BET ON", "PALM JEBEL ALI'S", "NEXT VILLA LAUNCH?"];
  const src = prog(f, 58, 78, E.outQuint);
  const v2 = isV2(theme);
  const inkG = solidGround(palette.ink);
  const keyFill = v2 ? numberOn(theme, inkG) : null;
  const keyC = v2 ? colourOn(theme, inkG, 0, 3) : palette.accent;
  // a wide display face shrinks until the longest line fits the clear pool in the middle
  const qSize = Math.min(...lines.map((l) => fitLine(l, fonts.display, 76, W - 2 * 226)));
  return (
    <AbsoluteFill style={{ direction }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 46% 24% at 50% 52%, ${rgba(palette.ink, 0.95)} 45%, ${rgba(palette.ink, 0)} 100%)` }} />
      <div style={{ position: "absolute", left: 226, right: 226, top: 810, textAlign: "center" }}>
        {lines.map((l, i) => {
          const inP = prog(f, 14 + i * 9, 34 + i * 9, E.outQuint);
          return (
            <div key={i} style={{ overflow: "hidden", paddingTop: 6 }}>
              <div style={{ fontFamily: fonts.display, fontSize: qSize, lineHeight: 1.14, whiteSpace: "nowrap", display: "inline-block", ...(i === 1 ? (keyFill ? gradText(keyFill, 90) : { color: keyC }) : { color: palette.paper }), transform: `translateY(${(1 - inP) * 110}%)` }}>{l}</div>
            </div>
          );
        })}
        <div style={{ width: (v2 ? 180 : 90) * src, height: 8, background: v2 ? gradCss(heroOf(theme), 90) : palette.accent, borderRadius: rad(theme, 4), margin: "34px auto 26px" }} />
        <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 34, lineHeight: 1.35, color: palette.paperDim, opacity: src }}>
          Source: {reel01Source.source}
          <br />
          {reel01Source.date}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type Reel01Props = BaseProps & {
  /** music file under `public/`, or "" for a silent reel */
  music: string;
  /** where the track starts, seconds */
  musicStart: number;
  /** end card video under `public/`, "theme" for the end frame in the look of the theme, or "" to stop on a clean last frame */
  endCard: string;
};

export const reel01Defaults: Omit<Reel01Props, keyof BaseProps> = {
  music: "assets/engine/music-dox-pt2.mp3",
  musicStart: 46.5,
  endCard: "assets/engine/logo-end-dark.mp4",
};

export const Reel01: React.FC<Reel01Props> = ({ theme, direction, music, musicStart, endCard }) => {
  const f = useCurrentFrame();
  const base: BaseProps = { theme, direction };
  let start = 0;
  const cuts: number[] = [];
  const PARTS = partsOf(direction);
  const body = PARTS.map((part, i) => {
    const from = start;
    start += part.frames;
    if (i < PARTS.length - 1) cuts.push(start);
    return (
      <Sequence key={part.id} from={from} durationInFrames={part.frames} layout="none">
        <AbsoluteFill>
          <Freeze frame={part.at(Math.max(0, f - from))}>{part.render(base)}</Freeze>
          {part.id === "L11" ? (
            <Freeze frame={Math.max(0, f - from)}>
              <Closing {...base} />
            </Freeze>
          ) : null}
        </AbsoluteFill>
      </Sequence>
    );
  });
  const bodyEnd = start;
  const toBlack = prog(f, bodyEnd - FADE, bodyEnd, E.in);
  const total = bodyEnd + END_FRAMES;
  return (
    <AbsoluteFill style={{ backgroundColor: theme.palette.shadow }}>
      {body}
      {cuts.map((c, i) => (
        <Wipe key={c} {...base} at={c} flip={i % 2 === 1} index={i} />
      ))}
      <AbsoluteFill style={{ backgroundColor: theme.palette.shadow, opacity: toBlack }} />
      <Sequence from={bodyEnd} durationInFrames={END_FRAMES} layout="none">
        {endCard === "theme" ? (
          <AbsoluteFill style={{ opacity: prog(f, bodyEnd, bodyEnd + 8, E.out) }}>
            <Freeze frame={Math.max(0, f - bodyEnd)}>
              <EndFrame {...base} {...endFrameDefaults} />
            </Freeze>
          </AbsoluteFill>
        ) : endCard ? (
          <AbsoluteFill style={{ opacity: prog(f, bodyEnd, bodyEnd + 8, E.out) }}>
            <OffthreadVideo src={staticFile(endCard)} muted style={{ width: W, height: H }} />
          </AbsoluteFill>
        ) : null}
      </Sequence>
      {music ? <Audio src={staticFile(music)} startFrom={Math.round(musicStart * 30)} volume={(t) => 0.8 * interpolate(t, [0, 12, total - 36, total - 2], [0, 1, 1, 0], clamp)} /> : null}
    </AbsoluteFill>
  );
};
