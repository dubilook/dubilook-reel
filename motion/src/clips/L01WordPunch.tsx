import { colourOn, gradOn, gradText, groundAt, isV2, solidGround, textOn } from "../shared/v2";
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BaseProps, SAFE, W, dirSign } from "../shared/props";
import { fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { E, Grain, clamp, prog, rad } from "../shared/util";

// L1 · Kinetic word punch.
// The full sentence stands small at the top as a headline. One word at a time punches big below,
// and the same word is marked inside the headline at the same moment (karaoke), so the viewer
// always knows which sentence is being stressed. Hard cuts between dark and light grounds.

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
  /** target length in frames; the holds of the beats stretch or shrink to meet it (see `l01Range`) */
  frames?: number;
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

/** [harakat 07] Beats for any sentences, when nobody wrote them by hand: one beat a word, short words (up to three
 * letters) ride with the next word, the word that ends a sentence and every word with a digit is held longer and
 * drawn as an accent. Grounds and entrances rotate so two beats in a row never look the same. */
/** [harakat 08] `upper: false` keeps the words as they were written: Arabic has no capitals, and a face that is not set
 * in capitals keeps its own case. `phrases` are key phrases of the sentence (the `hookGold` of an item): each stays on
 * ONE beat and is drawn as an accent. A figure takes its unit with it ("1.4 BILLION", "176 VILLAS"). */
export const l01Beats = (captions: string[], upper = true, phrases: string[] = []): PunchBeat[] => {
  const enters: NonNullable<PunchBeat["enter"]>[] = ["blur", "rise", "slam", "track"];
  const beats: PunchBeat[] = [];
  const bare = (w: string) => w.replace(/[^\p{L}\p{N}%]/gu, "").toLowerCase();
  const keys = phrases.map((p) => p.trim().split(/\s+/).filter(Boolean).map(bare)).filter((k) => k.length > 0 && k.length <= 3);
  captions.forEach((sentence, ci) => {
    const words = sentence.trim().split(/\s+/).filter(Boolean);
    // group the words: a key phrase, a figure with its unit, or a single word. `first` and `end` are word indexes of the caption.
    const groups: { text: string; first: number; end: number; key: boolean }[] = [];
    for (let wi = 0; wi < words.length; ) {
      const key = keys.find((k) => k.every((kw, j) => wi + j < words.length && bare(words[wi + j]) === kw));
      const hasDigit = /\d/.test(words[wi]);
      // the unit of a figure: the next word, unless the figure already carries its unit ("97%") or the next word is a small joining word
      const unitNext = hasDigit && wi + 1 < words.length && !/[%٪]/.test(words[wi]) && !/\d/.test(words[wi + 1]) && !/[.,;:!?]$/.test(words[wi]) && bare(words[wi + 1]).length > 2 && `${words[wi]} ${words[wi + 1]}`.length <= 13;
      const n = key ? key.length : unitNext ? 2 : 1;
      groups.push({ text: words.slice(wi, wi + n).join(" "), first: wi, end: wi + n - 1, key: !!key });
      wi += n;
    }
    for (let gi = 0; gi < groups.length; gi++) {
      let { text, first, end, key } = groups[gi];
      // a short word is not a beat of its own, and a beat never ends on one ("LED THE" reads badly, "LED THE DEMAND." does):
      // it takes the next word with it, up to three words on a beat
      // (a name written in capitals, "UAE", "JVC", is a word of its own however short it is)
      const short = (w: string) => !w.includes(" ") && w.replace(/[^\p{L}\p{N}]/gu, "").length <= 3 && !/\d/.test(w) && !/^[A-Z]{2,}[.,;:!?]?$/.test(w);
      for (let n = 1; n < 3 && short(groups[gi].text) && !key && gi < groups.length - 1 && !groups[gi + 1].key && `${text} ${groups[gi + 1].text}`.length <= 18; n++) {
        gi++;
        text = `${text} ${groups[gi].text}`;
        end = groups[gi].end;
      }
      const last = gi === groups.length - 1;
      const strong = last || key || /\d/.test(text);
      const k = beats.length;
      beats.push({
        word: upper ? text.toUpperCase() : text,
        frames: Math.round(14 + Math.min(12, text.length) * 1.4 + (strong ? 14 : 0)),
        ground: k % 3 === 1 ? "paper" : "ink",
        accent: strong || undefined,
        enter: strong ? "slam" : enters[k % enters.length],
        caption: [ci, last ? end : first],
      });
    }
  });
  return beats;
};

/** natural clock: the beats as given plus the fade of the last word. Elastic: the hold of every beat (a word arrives in 7 frames and leaves in 3). */
/** [harakat 09] Reading: every beat is read from the moment its word has arrived (7 frames) until it leaves. A beat with
 *  a figure gets the full reading rule (it is the number of the news); a plain word replaces the word before it at the
 *  same place, so it starts from 0.4 s (`inner`). */
export const l01Timing = (p: Pick<L01Props, "beats">): Timing => {
  const elastic: [number, number][] = [];
  const rtl = rtlOf(p);
  const reads = [];
  let start = 0;
  for (const b of p.beats) {
    elastic.push([start + 9, start + b.frames - 4]);
    reads.push(read([b.word], start + 7, start + b.frames - 3, { rtl, inner: true }));
    start += b.frames;
  }
  return { natural: start + 10, elastic, stretch: 3, squeeze: 0.4, reads };
};
export const l01Duration = durationOf<Pick<L01Props, "beats" | "frames">>(l01Timing);
export const l01Range = rangeOf<Pick<L01Props, "beats" | "frames">>(l01Timing);

// Real width of a word in the display face, in em. Measured on a canvas (the fonts are loaded
// before the first frame); the rough table is only the fallback outside a browser.
const roughEm = (ch: string) => (ch === "%" ? 0.8 : "MW".includes(ch) ? 0.64 : ch === " " ? 0.22 : ".,'".includes(ch) ? 0.24 : "I1".includes(ch) ? 0.3 : 0.48);
const widthEm = (word: string, family: string) => {
  if (typeof document !== "undefined") {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = `200px ${family.includes('"') || family.includes(",") ? family : `"${family}"`}`;
      const w = ctx.measureText(word).width / 200;
      if (w > 0) return w;
    }
  }
  return [...word].reduce((a, c) => a + roughEm(c), 0);
};
/** largest size at which the word, at its biggest held scale, keeps the safe margin on both sides */
const fitSize = (word: string, family: string) => Math.min(560, (W - 2 * SAFE) / 1.05 / Math.max(1.1, widthEm(word, family)));

const L01Clip: React.FC<L01Props> = ({ theme, direction, beats, captions }) => {
  const { palette, fonts } = theme;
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
  // rang-04 proposal: on the paper ground take whichever of accent / accentDeep reads better
  const lumi = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a: string, b: string) => { const x = lumi(a), y = lumi(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const accOn = (g: string) => (cr(palette.accent, g) >= 3 ? palette.accent : palette.accentDeep);
  const fg0 = beat.accent ? (beat.ground === "ink" ? accOn(palette.ink) : accOn(palette.paper)) : beat.ground === "ink" ? palette.paper : palette.ink;
  const capFg0 = beat.ground === "ink" ? palette.paper : palette.ink;
  // rang-05 proposal: with a v2 theme every beat takes its own ground from groundCycle and its own colour from the set
  const g2 = isV2(theme) ? groundAt(theme, idx) : null;
  const bgCss = g2 ? g2.css : bg;
  const fg = g2 ? colourOn(theme, g2, idx) : fg0;
  const numV2 = g2 && beat.accent ? gradOn(theme, "number", g2) ?? gradOn(theme, "hero", g2) : null;
  const capFg = g2 ? textOn(theme, g2, 3) : capFg0;
  const markC = g2 ? colourOn(theme, g2, idx + 2, 3, [fg]) : null;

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

  const size = fitSize(beat.word, fonts.display);
  const [ci, wi] = beat.caption;
  const words = (captions[ci] ?? "").split(" ");
  // a long sentence shrinks until it takes three lines at most, so it never reaches the big word
  const capSize = Math.min(...captions.map((c) => fitLines(c, fonts.text, 68, W - 2 * (SAFE + 20) - 20, 3, 800, 40, 16 / 68 / 6)));
  const capIn = prog(local, 0, 6, E.out);
  const sameSentence = idx > 0 && beats[idx - 1].caption[0] === ci;

  // accent beats get one impact ring: the number or word "lands"
  const ring = beat.accent ? prog(local, 2, 20, E.outQuint) : 0;

  return (
    <AbsoluteFill style={{ background: ended ? palette.ink : bgCss, direction }}>
      {beat.accent && !ended ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              width: 300 + ring * 1500,
              height: 300 + ring * 1500,
              borderRadius: "50%",
              border: `${Math.max(0, 14 * (1 - ring))}px solid ${markC ?? palette.accent}`,
              opacity: 0.55 * (1 - ring),
              marginTop: -140,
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
              ...(numV2 ? gradText(numV2, 100) : { color: fg }),
              letterSpacing: `${-0.01 + spacing}em`,
              whiteSpace: "nowrap",
              // the word stands a little above the middle: its foot stays above the button rail of Instagram (y 1150)
              transform: `translate(${tx}px, ${ty - 70}px) scale(${scale})`,
              filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
              opacity,
            }}
          >
            {beat.word}
          </div>
        </AbsoluteFill>
      ) : null}

      {/* headline: the full sentence, small, at the top. The word that punches below is marked here. */}
      {!ended ? (
        <div
          style={{
            position: "absolute",
            left: SAFE + 20,
            right: SAFE + 20,
            top: 210,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 30,
            opacity: sameSentence ? 1 : capIn,
            transform: `translateY(${sameSentence ? 0 : (1 - capIn) * 18}px)`,
          }}
        >
          <div style={{ width: 90, height: 8, background: markC ?? palette.accent, borderRadius: rad(theme, 4) }} />
          <div
            style={{
              fontFamily: fonts.text,
              fontWeight: 800,
              fontSize: capSize,
              lineHeight: 1.32,
              color: capFg,
              display: "flex",
              flexWrap: "wrap",
              columnGap: 16,
              rowGap: 4,
            }}
          >
            {words.map((w, i) => {
              const spoken = i <= wi;
              const now = i === wi || (i > (idx > 0 && sameSentence ? beats[idx - 1].caption[1] : -1) && i <= wi);
              const block = theme.accentStyle === "block";
              return (
                <span
                  key={i}
                  style={{
                    color: now ? (block ? (markC ? textOn(theme, solidGround(markC), 3) : palette.ink) : markC ?? accOn(beat.ground === "ink" ? palette.ink : palette.paper)) : capFg,
                    background: now && block ? markC ?? palette.accent : "transparent",
                    boxShadow: now && !block ? `inset 0 -8px 0 ${markC ?? accOn(beat.ground === "ink" ? palette.ink : palette.paper)}` : undefined,
                    borderRadius: rad(theme, 10),
                    padding: "0 10px",
                    margin: "0 -10px",
                    opacity: spoken ? 1 : 0.34,
                  }}
                >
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
            left: SAFE + 20,
            right: SAFE + 20,
            bottom: 150,
            display: "flex",
            gap: 8,
            flexDirection: direction === "rtl" ? "row-reverse" : "row",
          }}
        >
          {beats.map((b, i) => (
            <div key={i} style={{ flex: b.frames, height: 8, background: capFg, opacity: 0.2, borderRadius: rad(theme, 3), overflow: "hidden" }}>
              <div
                style={{
                  width: `${i < idx ? 100 : i === idx ? (local / b.frames) * 100 : 0}%`,
                  height: "100%",
                  background: i === idx ? markC ?? palette.accent : capFg,
                  marginLeft: direction === "rtl" ? "auto" : 0,
                }}
              />
            </div>
          ))}
        </div>
      ) : null}
      <Grain theme={theme} opacity={0.1} />
    </AbsoluteFill>
  );
};

export const L01WordPunch = timed(L01Clip, l01Timing);
