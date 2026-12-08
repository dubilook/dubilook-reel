import React, { useEffect, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { Digits } from "./Digits";
import { bareFamily, LINING, loadFamilies } from "./fonts";

// [harakat 06] The digit test strip of one face. Not a clip: a check tool.
// Top: the face as its file draws it, nothing turned on ("before").
// Below: the face as the clips draw it now ("after": lining figures on, digits from the numbers face where a theme has one).
// Then one character per cell (H, 0 to 9, and the Arabic digits) so `scripts/digit-measure.py` can measure each height.
// Black on white, no smoothing tricks: the picture is a measuring sheet.

export const STRIP_W = 2000;
export const STRIP_H = 1120;
export const STRIP = { cell: 150, size: 150, x0: 70, rowBefore: 520, rowAfter: 720, rowArabic: 920, rowH: 190 };
export const STRIP_TEXT = "0123456789  12%  7.2  Q4 2026  AED 52.3B  1,240  88";
export const STRIP_ARABIC = "٠١٢٣٤٥٦٧٨٩";

export type DigitStripProps = {
  /** what the sheet is about, e.g. "Bodoni Moda · display of platinumNoir" */
  title: string;
  /** the font file under public/, for the "before" rows */
  file: string;
  /** the CSS family (or stack) the clips use now, for the "after" rows */
  stack: string;
  weight: number;
  /** true when the file is an Arabic subset: the Latin cells are skipped */
  arabicOnly?: boolean;
};

export const digitStripDefaults: DigitStripProps = { title: "Anton", file: "fonts/anton.woff2", stack: '"Anton"', weight: 400 };

export const DigitStrip: React.FC<DigitStripProps> = ({ title, file, stack, weight, arabicOnly }) => {
  const raw = `raw ${file}`;
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("digit strip fonts"));
  useEffect(() => {
    const families = stack.split(",").map(bareFamily);
    const face = new FontFace(raw, `url(${staticFile(file)}) format("woff2")`, { weight: "100 900" });
    Promise.all([loadFamilies(families), face.load().then((f) => (document.fonts as unknown as { add: (f: FontFace) => void }).add(f))])
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!ready) return null;
  const label: React.CSSProperties = { position: "absolute", left: STRIP.x0, fontFamily: "Arial, sans-serif", fontSize: 24, color: "#9a9a9a" };
  const cells = (chars: string, top: number, family: string, feature: boolean) =>
    Array.from(chars, (ch, i) => (
      <div
        key={`${top}-${i}`}
        style={{
          position: "absolute",
          left: STRIP.x0 + i * STRIP.cell,
          top,
          width: STRIP.cell,
          height: STRIP.rowH,
          textAlign: "center",
          fontFamily: family,
          fontWeight: weight,
          fontSize: STRIP.size,
          lineHeight: `${STRIP.rowH}px`,
          color: "#000",
          direction: "ltr",
          ...(feature ? LINING : { fontFeatureSettings: "normal", fontVariantNumeric: "normal" }),
        }}
      >
        {ch}
      </div>
    ));
  const line = (top: number, family: string, feature: boolean, text: React.ReactNode) => (
    <div style={{ position: "absolute", left: STRIP.x0, top, fontFamily: family, fontWeight: weight, fontSize: 60, lineHeight: 1.5, color: "#000", whiteSpace: "pre", direction: "ltr", ...(feature ? LINING : { fontFeatureSettings: "normal", fontVariantNumeric: "normal" }) }}>{text}</div>
  );
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff" }}>
      <div style={{ ...label, top: 24, fontSize: 32, color: "#000", whiteSpace: "nowrap" }}>{title}</div>
      <div style={{ ...label, top: 86 }}>before: the font file as it is</div>
      {line(116, `"${raw}"`, false, `${STRIP_TEXT}  ${STRIP_ARABIC}`)}
      <div style={{ ...label, top: 230 }}>after: as the clips draw it now (lining figures on; digits from the numbers face where the theme has one)</div>
      {line(260, stack, true, `${STRIP_TEXT}  ${STRIP_ARABIC}`)}
      <div style={{ ...label, top: 374 }}>after, counting number (digits in equal cells, the rest untouched):</div>
      {line(404, stack, true, <><Digits text="AED 52.3B" family={stack} weight={weight} />{"   "}<Digits text="1,240" family={stack} weight={weight} />{"   "}<Digits text="11.1%" family={stack} weight={weight} />{"   "}<Digits text="88 / 90" family={stack} weight={weight} /></>)}
      <div style={{ ...label, top: STRIP.rowBefore - 30 }}>before, one character per cell</div>
      {arabicOnly ? cells(STRIP_ARABIC, STRIP.rowBefore, `"${raw}"`, false) : cells("H0123456789", STRIP.rowBefore, `"${raw}"`, false)}
      <div style={{ ...label, top: STRIP.rowAfter - 30 }}>after, one character per cell</div>
      {arabicOnly ? cells(STRIP_ARABIC, STRIP.rowAfter, stack, true) : cells("H0123456789", STRIP.rowAfter, stack, true)}
      {arabicOnly ? null : (
        <>
          <div style={{ ...label, top: STRIP.rowArabic - 30 }}>after, Arabic digits (from the Arabic face of the stack, if any)</div>
          {cells(STRIP_ARABIC, STRIP.rowArabic, stack, true)}
        </>
      )}
    </AbsoluteFill>
  );
};
