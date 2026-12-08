import { colourOn, gradCss, heroOf, isV2, setAt, solidGround, textOn } from "../shared/v2";
import { emWidth, fitLine } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BaseProps, RAIL_X, SAFE_BOTTOM, W, dirSign, SAFE } from "../shared/props";
import { E, Grain, Vignette, lerp, prog, rgba } from "../shared/util";

// L12 · Acrostic word unfold.
// A word stands on one line. Its letters travel into a column, and each letter grows into a word
// of its own. A focus passes down the column, then everything folds back into the first word.

export type AcrosticRow = { rest: string; note: string };
export type L12Props = BaseProps & {
  word: string;
  rows: AcrosticRow[];
  /** advance width of each letter in em, for the display face */
  /** widths of the letters in em; measured from the display face when it is left out or does not match the word */
  letterEm?: number[];
  /** target length in frames; the time the focus rests on every row stretches or shrinks to meet it */
  frames?: number;
};

export const l12Defaults: Omit<L12Props, keyof BaseProps> = {
  word: "DUBAI",
  letterEm: [0.5, 0.5, 0.5, 0.5, 0.27],
  rows: [
    { rest: "EMAND", note: "more buyers than homes" },
    { rest: "PSIDE", note: "prices with room to grow" },
    { rest: "UYERS", note: "from every continent" },
    { rest: "CCESS", note: "two airports, one port" },
    { rest: "NCOME", note: "rent that pays every month" },
  ],
};

const FOCUS0 = 140;
const FOCUS_LEN = 26;
/** natural clock: 26 frames a letter (12.4 s for five letters). Works for words of 3 to 7 letters.
 *  Elastic: the time the focus rests on each row (its note is read there), and the last hold. */
export const l12Timing = (p: Pick<L12Props, "word" | "frames">): Timing => {
  const n = [...p.word].length;
  const natural = 242 + FOCUS_LEN * n;
  const rows = (p as Partial<L12Props>).rows ?? [];
  return {
    natural,
    elastic: [...Array.from({ length: n }, (_, i) => [FOCUS0 + i * FOCUS_LEN + 10, FOCUS0 + (i + 1) * FOCUS_LEN - 8] as [number, number]), [natural - 24, natural]],
    stretch: 4.5,
    squeeze: 0.45,
    // [harakat 09] every row is read while the focus rests on it (one row after the other at the same column: `inner`)
    reads: rows.slice(0, n).map((r, i) => read([`${[...p.word][i]}${r.rest}`, r.note], FOCUS0 + i * FOCUS_LEN + 9, FOCUS0 + (i + 1) * FOCUS_LEN - 7, { rtl: rtlOf(p), inner: true })),
  };
};
export const l12Duration = durationOf(l12Timing);
export const l12Range = rangeOf(l12Timing);
export const L12_FRAMES = 242 + FOCUS_LEN * 5;

const BIG0 = 300; // letter size while the word stands
const SMALL0 = 200; // letter size in the column
const WORD_Y = 800;
const COL_X = 150;
const COL_TOP = 250; // Instagram safe area: the column runs from y 250 to y 1490, whatever the number of letters
// the column of n rows is centred in the safe area: see PITCH and ROW0 inside the component

/** the colours of the set that the hero gradient does not use, so a long bar shows the whole set */
const setOfRest = (theme: BaseProps["theme"], hero: string[]) => (theme.colors ?? []).filter((c) => !hero.includes(c));

const L12Clip: React.FC<L12Props> = ({ theme, direction, word, rows, letterEm: letterEmProp }) => {
  const { palette, fonts } = theme;
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const n = word.length;
  const ROOM = SAFE_BOTTOM - 10 - COL_TOP;
  const PITCH = Math.min(256, Math.floor(ROOM / n));
  const ROW0 = Math.round(COL_TOP + (ROOM - n * PITCH) / 2);
  const noteBase = n >= 6 ? 34 : n === 5 ? 38 : 44;
  const noteLine = Math.round(noteBase * 1.25);
  // schema v2 (COLOUR-RULES L12): the big letter of row k is colour k (a step that reads on the ground), the rest of
  // the word and the note are the text colour, every row has a thin rule in its colour, rail and underline are hero
  const v2 = isV2(theme);
  const inkG = solidGround(palette.ink);
  const hero = heroOf(theme);
  const rowC = (k: number) => (v2 ? colourOn(theme, inkG, k, 3) : palette.accent);
  // a v2 theme may bring a wide display face: the letters are measured in it and both sizes shrink until the standing
  // word and the longest row keep the safe margin (Anton keeps the designed sizes and the given letter widths)
  const letterEm = v2 || !letterEmProp || letterEmProp.length !== n ? word.split("").map((ch) => emWidth(ch, fonts.display)) : letterEmProp;
  const wordEm = letterEm.reduce((a, b) => a + b, 0) + (n - 1) * 0.035;
  const BIG = v2 ? Math.min(BIG0, (W - 2 * SAFE) / wordEm) : BIG0;
  const restEm = v2 ? Math.max(...rows.map((r, i) => (letterEm[i] ?? 0.5) + emWidth(r?.rest ?? "", fonts.display) * 1.02)) : 0;
  // a row holds its letters and its note; it ends before the button rail of Instagram (x 930)
  const SMALL = Math.min(SMALL0, PITCH - noteLine - 6, v2 ? (RAIL_X - COL_X - 20) / Math.max(0.1, restEm) : SMALL0);
  const noteSize = Math.min(...rows.slice(0, n).map((r) => fitLine(r?.note ?? "", fonts.text, noteBase, RAIL_X - COL_X - SMALL * 0.62 - 40, 600)));

  const UNFOLD = 52;
  const GROW = 100;
  const FOLD = FOCUS0 + n * FOCUS_LEN + 8;
  const BACK = FOLD + 22;

  // x of every letter while the word stands
  const totalEm = letterEm.reduce((a, b) => a + b, 0) + (n - 1) * 0.035;
  let run = W / 2 - (totalEm * BIG) / 2;
  const homeX = letterEm.map((w) => {
    const x = run;
    run += (w + 0.035) * BIG;
    return x;
  });

  const active = f >= FOCUS0 && f < FOLD ? Math.min(n - 1, Math.floor((f - FOCUS0) / FOCUS_LEN)) : -1;

  const underline = prog(f, 14, 36, E.inOut) * (1 - prog(f, UNFOLD - 6, UNFOLD + 10, E.in)) + prog(f, BACK + 26, BACK + 46, E.inOut);
  const rail = prog(f, UNFOLD + 24, GROW, E.inOut) * (1 - prog(f, FOLD, FOLD + 16, E.in));

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 45% at 50% 50%, ${rgba(palette.paper, 0.07)}, ${rgba(palette.paper, 0)} 70%)` }} />

      {/* the accent rail beside the column */}
      <div
        style={{
          position: "absolute",
          [s === 1 ? "left" : "right"]: COL_X - 46,
          top: ROW0 - 10,
          width: 10,
          height: (n * PITCH - 40) * rail,
          background: v2 ? gradCss([...hero, ...setOfRest(theme, hero)], 180) : palette.accent,
          borderRadius: 5,
        }}
      />
      {/* a marker on the rail that follows the focus */}
      {active >= 0 ? (
        <div
          style={{
            position: "absolute",
            [s === 1 ? "left" : "right"]: COL_X - 60,
            top: ROW0 + lerp(active, Math.min(n - 1, active + 1), prog(f, FOCUS0 + (active + 1) * FOCUS_LEN - 7, FOCUS0 + (active + 1) * FOCUS_LEN, E.inOut)) * PITCH + 62,
            width: 38,
            height: 38,
            borderRadius: "50%",
            background: palette.paper,
            boxShadow: `0 0 30px ${v2 ? setAt(theme, active) : palette.accent}`,
          }}
        />
      ) : null}

      {word.split("").map((ch, i) => {
        // order of travel: in LTR the first letter leaves first
        const go = prog(f, UNFOLD + i * 5, UNFOLD + i * 5 + 30, E.inOut);
        const back = prog(f, BACK + (n - 1 - i) * 4, BACK + (n - 1 - i) * 4 + 28, E.inOut);
        const k = go * (1 - back); // 0 on the line, 1 in the column
        const hx = s === 1 ? homeX[i] : W - homeX[n - 1 - i] - letterEm[n - 1 - i] * BIG; // RTL: same word, mirrored travel
        const cx = s === 1 ? COL_X : W - COL_X - letterEm[i] * SMALL;
        const x = lerp(hx, cx, k);
        const baseY = lerp(WORD_Y, ROW0 + i * PITCH, k);
        // the letter turns as it travels: a quarter turn out and back, on an arc
        const arc = Math.sin(k * Math.PI);
        const y = baseY - arc * (70 + i * 16);
        const turn = arc * -90 * s * (go < 1 || back > 0 ? 1 : 0);
        const size = lerp(BIG, SMALL, k);
        const enter = prog(f, 4 + i * 4, 26 + i * 4, E.outQuint);
        const isActive = active === i;
        const dimmed = active >= 0 && !isActive;
        const grow = prog(f, GROW + i * 6, GROW + i * 6 + 22, E.outQuint) * (1 - prog(f, FOLD + (n - 1 - i) * 3, FOLD + (n - 1 - i) * 3 + 14, E.in));
        const row = rows[i];
        const focusIn = isActive ? prog(f, FOCUS0 + i * FOCUS_LEN, FOCUS0 + i * FOCUS_LEN + 9, E.outQuint) : 0;
        return (
          <React.Fragment key={i}>
            {/* the rest of the word, growing out of its letter */}
            {grow > 0 && row ? (
              <div
                style={{
                  position: "absolute",
                  top: ROW0 + i * PITCH,
                  [s === 1 ? "left" : "right"]: COL_X + letterEm[i] * SMALL + 8 + focusIn * 22,
                  overflow: "hidden",
                  width: (RAIL_X - COL_X - letterEm[i] * SMALL - 8 - 22) * grow,
                  height: PITCH,
                  opacity: dimmed ? 0.3 : 1,
                }}
              >
                {v2 ? <div style={{ position: "absolute", [s === 1 ? "left" : "right"]: 0, top: Math.min(PITCH - 7, SMALL + noteLine + 3), width: 150 + focusIn * 210, height: 5, borderRadius: 3, background: setAt(theme, i), opacity: 0.55 + focusIn * 0.45 }} /> : null}
                <div
                  style={{
                    fontFamily: fonts.display,
                    fontSize: SMALL,
                    lineHeight: 1,
                    whiteSpace: "nowrap",
                    color: isActive ? palette.paper : rgba(palette.paper, 0.72),
                    letterSpacing: `${lerp(0.3, 0.01, grow)}em`,
                    direction: "ltr",
                    textAlign: s === 1 ? "left" : "right",
                  }}
                >
                  {row.rest}
                </div>
                <div
                  style={{
                    fontFamily: fonts.text,
                    fontWeight: 600,
                    fontSize: noteSize,
                    lineHeight: `${noteLine}px`,
                    color: v2 ? textOn(theme, inkG, 4.5) : palette.accent,
                    marginTop: -2,
                    opacity: focusIn,
                    transform: `translateY(${(1 - focusIn) * 14}px)`,
                    whiteSpace: "nowrap",
                    textAlign: s === 1 ? "left" : "right",
                  }}
                >
                  {row.note}
                </div>
              </div>
            ) : null}
            {/* the letter itself */}
            <div
              style={{
                position: "absolute",
                left: x + (s === 1 ? focusIn * 22 : -focusIn * 22),
                top: y + (1 - enter) * 160,
                fontFamily: fonts.display,
                fontSize: size,
                lineHeight: 1,
                color: k > 0.5 ? rowC(i) : palette.paper,
                opacity: enter * (dimmed ? 0.45 : 1),
                transform: `rotate(${turn}deg) scale(${1 + focusIn * 0.08})`,
                transformOrigin: "50% 60%",
              }}
            >
              {ch}
            </div>
          </React.Fragment>
        );
      })}

      {/* underline of the standing word */}
      <div
        style={{
          position: "absolute",
          left: W / 2 - (totalEm * BIG) / 2,
          top: WORD_Y + BIG * 1.02,
          width: totalEm * BIG * underline,
          height: 14,
          background: v2 ? gradCss([...hero, ...setOfRest(theme, hero)], 90) : palette.accent,
          borderRadius: 7,
          marginLeft: s === 1 ? 0 : totalEm * BIG * (1 - underline),
          boxShadow: `0 0 34px ${rgba(v2 ? hero[1 % hero.length] : palette.accent, 0.7)}`,
        }}
      />
      <Vignette theme={theme} strength={0.5} />
      <Grain theme={theme} opacity={0.07} />
    </AbsoluteFill>
  );
};

export const L12Acrostic = timed(L12Clip, l12Timing);
