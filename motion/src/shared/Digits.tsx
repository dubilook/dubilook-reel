import React from "react";
import { emWidth } from "./fitLine";
import { TABULAR } from "./fonts";

// [harakat 06] A number whose digits count or roll must not shake: every digit sits in a cell of the same width.
// Only the DIGITS are pitched. Letters, spaces, points, commas, % and currency keep their own width
// (past lesson: a routine that pitched every character drew «AED 52.3B» with a double space).
// The cell is the widest digit of the face, measured in the real face, so it works for faces without a "tnum" feature too.

const cache = new Map<string, number>();
/** the width of the widest digit of a face, in em */
export const digitEm = (family: string, weight: number | string = 400): number => {
  const key = `${family}|${weight}`;
  let w = cache.get(key);
  if (w === undefined) {
    w = Math.max(...Array.from("0123456789", (d) => emWidth(d, family, weight)));
    if (typeof document !== "undefined") cache.set(key, w);
  }
  return w;
};
/** the text with every digit replaced by the widest digit of the face: use it to MEASURE a line that Digits will draw */
export const widestDigits = (text: string | number, family: string, weight: number | string = 400): string => {
  let best = "0";
  let bw = 0;
  for (const d of "0123456789") {
    const w = emWidth(d, family, weight);
    if (w > bw) (bw = w), (best = d);
  }
  return String(text).replace(/[0-9]/g, best);
};

export const Digits: React.FC<{ text: string | number; family: string; weight?: number | string }> = ({ text, family, weight = 400 }) => {
  const cell = `${digitEm(family, weight).toFixed(4)}em`;
  const parts = String(text).split(/([0-9])/).filter((p) => p !== "");
  return (
    // one left to right unit, so a number keeps its order inside right to left text
    <span style={{ ...TABULAR, direction: "ltr", unicodeBidi: "isolate", whiteSpace: "nowrap" }}>
      {parts.map((p, i) =>
        /^[0-9]$/.test(p) ? (
          <span key={i} style={{ display: "inline-block", width: cell, textAlign: "center" }}>
            {p}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </span>
  );
};
