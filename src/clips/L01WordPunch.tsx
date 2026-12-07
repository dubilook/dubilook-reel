import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BaseProps, W, dirSign } from "../shared/props";
import { E, Grain, clamp, prog } from "../shared/util";

// L1 · Kinetic word punch.
// One big word at a time, blur in and out, hard cuts between dark and light grounds,
// one accent word per sentence, and a caption bar that follows the voice rhythm.

export type PunchBeat = {
  /** the big word on screen */
  word: string;
  /** frames this beat lasts (the rhythm of the voice) */
  frames: number;
  ground: "ink" | "paper";
  /** accent word: drawn in the accent colour */
  accent?: boolean;
  /** how the word arrives; each one is a different gesture */
  enter?: "blur" | "slam" | "rise" | "track";
  /** index of the caption sentence and of the word inside it that is spoken now */
  caption: [number, number];
};

export type L01Props = BaseProps & {
  beats: PunchBeat[];
  captions: string[];
};

export const l01Defaults: Omit<L01Props, keyof BaseProps> = {
  captions: ["Rents are up twelve percent in Dubai Marina.", "JVC is still calm.", "So check before you sign."],
  beats: [
    { word: "RENTS", frames: 24, ground: "paper", enter: "blur", caption: [0, 0] },
    { word: "ARE UP", frames: 22, ground: "ink", enter: "rise", caption: [0, 2] },
    { word: "12%", frames: 40, ground: "ink", accent: true, enter: "slam", caption: [0, 4] },
    { word: "IN", frames: 14, ground: "paper", enter: "blur", caption: [0, 5] },
    { word: "DUBAI", frames: 20, ground: "ink", enter: "track", caption: [0, 6] },
    { word: "MARINA.", frames: 34, ground: "paper", enter: "blur", caption: [0, 7] },
    { word: "JVC", frames: 22, ground: "ink", enter: "slam", caption: [1, 0] },
    { word: "STILL", frames: 18, ground: "paper", enter: "blur", caption: [1, 2] },
    { word: "CALM.", frames: 36, ground: "paper", accent: true, enter: "track", caption: [1, 3] },
    { word: "SO", frames: 12, ground: "ink", enter: "blur", caption: [2, 0] },
    { word: "CHECK", frames: 24, ground: "ink", enter: "rise", caption: [2, 1] },
    { word: "BEFORE", frames: 20, ground: "paper", enter: "blur", caption: [2, 2] },
    { word: "YOU SIGN.", frames: 44, ground: "ink", accent: true, enter: "slam", caption: [2, 4] },
  ],
};

export const l01Duration = (p: Pick<L01Props, "beats">) => p.beats.reduce((a, b) => a + b.frames, 0) + 10;

// rough Anton advance widths (em), enough to keep any word inside the frame
const em = (ch: string) => (ch === "%" ? 0.8 : "MW".includes(ch) ? 0.64 : ch === " " ? 0.22 : ".,'".includes(ch) ? 0.24 : "I1".includes(ch) ? 0.3 : 0.48);
const fitSize = (word: string) => Math.min(600, (W - 170) / Math.max(1.1, [...word].reduce((a, c) => a + em(c), 0)));

export const L01WordPunch: React.FC<L01Props> = ({ palette, fonts, direction, beats, captions }) => {
  const frame = useCurrentFrame();
  const s = dirSign(direction);
  const total = beats.reduce((a, b) => a + b.frames, 0);

  // which beat are we in
  let start = 0;
  let idx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) {
    if (frame < start + beats[i].frames) {
      idx = i;
      break;
    }
    if (i < beats.length - 1) start += beats[i].frames;
  }
  const beat = beats[idx];
  const local = frame - start;
  const isLast = idx === beats.length - 1;
  const ended = frame >= total;

  const bg = beat.ground === "ink" ? palette.ink : palette.paper;
  const fg = beat.accent ? palette.accent : beat.ground === "ink" ? palette.paper : palette.ink;
  const capFg = beat.ground === "ink" ? palette.paper : palette.ink;

  // entrance gestures
  const inP = prog(local, 0, beat.enter === "slam" ? 5 : 7, E.outQuint);
  const outP = isLast ? prog(local, beat.frames - 2, beat.frames + 8, E.in) : prog(local, beat.frames - 3, beat.frames, E.in);
  let blur = 0;
  let scale = 1;
  let ty = 0;
  let tx = 0;
  let spacing = 0;
  const enter = beat.enter ?? "blur";
  if (enter === "blur") {
    blur = (1 - inP) * 34;
    scale = 1.16 - 0.16 * inP;
  } else if (enter === "slam") {
    scale = 2.3 - 1.3 * inP;
    blur = (1 - inP) * 18;
  } else if (enter === "rise") {
    ty = (1 - inP) * 220;
    blur = (1 - inP) * 10;
  } else if (enter === "track") {
    spacing = (1 - inP) * 0.5;
    blur = (1 - inP) * 22;
    tx = s * (1 - inP) * -60;
  }
  // slow push while the word is held, so nothing ever stands still
  const hold = interpolate(local, [0, beat.frames], [0, 1], clamp);
  scale *= 1 + hold * 0.035;
  blur += outP * 30;
  const opacity = (enter === "slam" ? Math.min(1, inP * 3) : inP) * (1 - outP * (isLast ? 1 : 0.6));

  const size = fitSize(beat.word);
  const [ci, wi] = beat.caption;
  const words = captions[ci].split(" ");
  const capIn = prog(local, 0, 6, E.out);
  const sameSentence = idx > 0 && beats[idx - 1].caption[0] === ci;

  // accent beats get one impact ring: the number or word "lands"
  const ring = beat.accent ? prog(local, 2, 20, E.outQuint) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: ended ? palette.ink : bg, direction }}>
      {beat.accent && !ended ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              width: 300 + ring * 1500,
              height: 300 + ring * 1500,
              borderRadius: "50%",
              border: `${Math.max(0, 14 * (1 - ring))}px solid ${palette.accent}`,
              opacity: 0.55 * (1 - ring),
              marginTop: -220,
            }}
          />
        </AbsoluteFill>
      ) : null}

      {!ended ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              fontFamily: fonts.display,
              fontSize: size,
              lineHeight: 0.9,
              color: fg,
              letterSpacing: `${-0.01 + spacing}em`,
              whiteSpace: "nowrap",
              transform: `translate(${tx}px, ${ty - 220}px) scale(${scale})`,
              filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
              opacity,
            }}
          >
            {beat.word}
          </div>
        </AbsoluteFill>
      ) : null}

      {/* caption bar: the spoken sentence, the current word lit */}
      {!ended ? (
        <div
          style={{
            position: "absolute",
            left: 90,
            right: 90,
            top: 1210,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 26,
            opacity: sameSentence ? 1 : capIn,
            transform: `translateY(${sameSentence ? 0 : (1 - capIn) * 18}px)`,
          }}
        >
          <div style={{ width: 64, height: 6, background: palette.accent, borderRadius: 3 }} />
          <div
            style={{
              fontFamily: fonts.text,
              fontWeight: 700,
              fontSize: 56,
              lineHeight: 1.25,
              textAlign: "center",
              color: capFg,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              columnGap: 13,
            }}
          >
            {words.map((w, i) => {
              const spoken = i <= wi;
              const now = i === wi || (i > (idx > 0 && sameSentence ? beats[idx - 1].caption[1] : -1) && i <= wi);
              return (
                <span key={i} style={{ color: now ? palette.accent : capFg, opacity: spoken ? 1 : 0.32 }}>
                  {w}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* rhythm ticks: one tick per beat, the played ones filled */}
      {!ended ? (
        <div
          style={{
            position: "absolute",
            left: 90,
            right: 90,
            bottom: 150,
            display: "flex",
            gap: 8,
            flexDirection: direction === "rtl" ? "row-reverse" : "row",
          }}
        >
          {beats.map((b, i) => (
            <div key={i} style={{ flex: b.frames, height: 8, background: capFg, opacity: 0.2, borderRadius: 3, overflow: "hidden" }}>
              <div
                style={{
                  width: `${i < idx ? 100 : i === idx ? (local / b.frames) * 100 : 0}%`,
                  height: "100%",
                  background: i === idx ? palette.accent : capFg,
                  marginLeft: direction === "rtl" ? "auto" : 0,
                }}
              />
            </div>
          ))}
        </div>
      ) : null}
      <Grain opacity={0.1} />
    </AbsoluteFill>
  );
};
