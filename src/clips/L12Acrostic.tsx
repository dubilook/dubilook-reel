import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BaseProps, W, dirSign } from "../shared/props";
import { E, Grain, Vignette, lerp, prog, rgba } from "../shared/util";

// L12 · Acrostic word unfold.
// A word stands on one line. Its letters travel into a column, and each letter grows into a word
// of its own. A focus passes down the column, then everything folds back into the first word.

export type AcrosticRow = { rest: string; note: string };
export type L12Props = BaseProps & {
  word: string;
  rows: AcrosticRow[];
  /** advance width of each letter in em, for the display face */
  letterEm: number[];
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

export const L12_FRAMES = 372;

const BIG = 300; // letter size while the word stands
const SMALL = 176; // letter size in the column
const WORD_Y = 840;
const COL_X = 150;
const ROW0 = 430;
const PITCH = 224;

export const L12Acrostic: React.FC<L12Props> = ({ palette, fonts, direction, word, rows, letterEm }) => {
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const n = word.length;

  const UNFOLD = 52;
  const GROW = 100;
  const FOCUS0 = 140;
  const FOCUS_LEN = 26;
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
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 45% at 50% 46%, ${rgba(palette.paper, 0.07)}, ${rgba(palette.paper, 0)} 70%)` }} />

      {/* the accent rail beside the column */}
      <div
        style={{
          position: "absolute",
          [s === 1 ? "left" : "right"]: COL_X - 46,
          top: ROW0 - 10,
          width: 10,
          height: (n * PITCH - 40) * rail,
          background: palette.accent,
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
            boxShadow: `0 0 30px ${palette.accent}`,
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
                  width: 760 * grow,
                  height: PITCH,
                  opacity: dimmed ? 0.3 : 1,
                }}
              >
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
                    fontSize: 38,
                    color: palette.accent,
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
                color: k > 0.5 ? palette.accent : palette.paper,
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
          background: palette.accent,
          borderRadius: 7,
          marginLeft: s === 1 ? 0 : totalEm * BIG * (1 - underline),
          boxShadow: `0 0 34px ${rgba(palette.accent, 0.7)}`,
        }}
      />
      <Vignette strength={0.5} />
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
