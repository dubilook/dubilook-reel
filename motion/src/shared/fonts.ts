import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { FACES, Face, RTL_DISPLAY } from "./fontFaces";
import { Direction, Theme } from "./props";

// Local font files only (no network at render time). The table of faces is generated from the theme
// files by `scripts/gen-themes.mjs` (`fontFaces.ts`). A render loads only the faces of the theme it uses.
// Anton + Manrope: kit `rang-01/brand/fonts`. Every other face: Google Fonts, OFL 1.1 (see assets-manifest.md).

// the Arabic subset files carry Persian letters and digits only; Latin letters fall through to the Latin face
const ARABIC = "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+200C-200E, U+FB50-FDFF, U+FE70-FEFC";
// [harakat 06] a display face with uneven digits is registered twice under one family name: its own file for
// everything but the digits, a numbers face for the digits only. Every place that draws or measures the display
// face (DOM text, canvas text, measureText) then gets even digits without knowing about it.
const RANGES = { arabic: ARABIC, digits: "U+0030-0039", letters: "U+0000-002F, U+003A-10FFFF" } as const;
/** lining figures are asked from the face itself, so canvas text and text measures get them too (a CSS feature on an element does not reach a canvas) */
const FIGURES = '"lnum" 1';
/** CSS for any element that shows numbers: lining figures. Set once on the wrapper of every clip. */
export const LINING: React.CSSProperties = { fontVariantNumeric: "lining-nums", fontFeatureSettings: '"lnum" 1' };
/** CSS for a number whose digits count or roll: lining and tabular figures (the Digits component also pitches the digits itself, for faces without the feature) */
export const TABULAR: React.CSSProperties = { fontVariantNumeric: "lining-nums tabular-nums", fontFeatureSettings: '"lnum" 1, "tnum" 1' };
/** the family name a display face and its numbers face share (must match scripts/gen-themes.mjs) */
export const figuresFamily = (display: string, numbers: string) => `${bareFamily(display)} Figures ${bareFamily(numbers)}`;

const loading = new Map<string, Promise<void>>();
const loadFace = (f: Face): Promise<void> => {
  const key = `${f.family}|${f.file}|${f.weight}|${f.range ?? ""}`;
  let p = loading.get(key);
  if (!p) {
    p = (async () => {
      // the local render server sometimes drops a request when many tabs start at once: try again before giving up
      let last: unknown = null;
      for (let attempt = 0; attempt < 6; attempt++) {
        try {
          const face = new FontFace(f.family, `url(${staticFile(f.file)}${attempt ? `?r=${attempt}` : ""}) format("woff2")`, {
            weight: f.weight,
            style: "normal",
            ...(f.range ? { unicodeRange: RANGES[f.range] } : {}),
            ...(f.sizeAdjust ? { sizeAdjust: f.sizeAdjust } : {}),
            featureSettings: FIGURES,
          });
          await face.load();
          (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
          return;
        } catch (e) {
          last = e;
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        }
      }
      // a missing face must never pass silently: the frame would be drawn in a fallback face
      throw new Error(`font load failed: ${f.family} ${f.file} ${String(last)}`);
    })();
    loading.set(key, p);
  }
  return p;
};

/** loads every file of the given families; resolves when all of them can be measured and drawn */
export const loadFamilies = (families: string[]): Promise<void> =>
  typeof document === "undefined" ? Promise.resolve() : Promise.all(FACES.filter((f) => families.includes(f.family)).map(loadFace)).then(() => undefined);

/** a family name as written in a theme -> the bare name (no quotes, first of a stack) */
export const bareFamily = (f: string) => f.split(",")[0].trim().replace(/^["']|["']$/g, "");
/** CSS needs quotes around a family name with a digit or a space run in it ("Exo 2"): quote every name */
export const cssFamily = (f: string) => (f.includes(",") || f.includes('"') || f.includes("'") ? f : `"${f}"`);

/** the display family as it is registered: with its numbers face when the theme names one */
const displayFamily = (theme: Theme) => (theme.fonts.numbers ? figuresFamily(theme.fonts.display, theme.fonts.numbers) : theme.fonts.display);
/** the families a theme needs for a direction */
export const themeFamilies = (theme: Theme, direction: Direction): string[] => {
  const out = [displayFamily(theme), theme.fonts.condensed, theme.fonts.text].map(bareFamily);
  if (direction === "rtl" && theme.fontsRtl) out.push(RTL_DISPLAY[theme.name] ?? bareFamily(theme.fontsRtl.display), bareFamily(theme.fontsRtl.text));
  return [...new Set(out)];
};

/** the theme as the clips get it: every family quoted; for RTL the Persian face first, the Latin face behind it */
export const withFonts = (theme: Theme, direction: Direction): Theme => {
  const q = cssFamily;
  const { condensed, text } = theme.fonts;
  const display = displayFamily(theme);
  if (direction === "rtl" && theme.fontsRtl) {
    const d = RTL_DISPLAY[theme.name] ?? bareFamily(theme.fontsRtl.display);
    const t = bareFamily(theme.fontsRtl.text);
    return { ...theme, fonts: { ...theme.fonts, display: `"${d}", ${q(display)}`, condensed: `"${t}", ${q(condensed)}`, text: `"${t}", ${q(text)}` } };
  }
  return { ...theme, fonts: { ...theme.fonts, display: q(display), condensed: q(condensed), text: q(text) } };
};

/** holds the render until the faces of this theme are in; a clip is only drawn once its fonts can be measured */
export const useThemeFonts = (theme: Theme, direction: Direction): boolean => {
  const families = useMemo(() => themeFamilies(theme, direction), [theme, direction]);
  const key = families.join("|");
  const [ready, setReady] = useState<string | null>(null);
  const [handle] = useState(() => delayRender("theme fonts"));
  useEffect(() => {
    let live = true;
    loadFamilies(families)
      .then(() => {
        if (live) setReady(key);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ready === key;
};

/** the three kit faces, for code that only needs to know they are in (kept from harakat 01) */
export const fontsReady: Promise<void> = loadFamilies(["Anton", "Manrope", "Barlow Condensed"]).catch((e) => console.error(e));
