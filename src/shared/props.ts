// Shared props for every lab clip. Colours, fonts and direction are always props,
// because final reels will not share one palette and must work in RTL.

export type Palette = {
  /** the one strong colour (lab: orange) */
  accent: string;
  /** a darker shade of the accent for depth */
  accentDeep: string;
  /** the dark ground / dark text (lab: black) */
  ink: string;
  /** a softer dark, for surfaces on the dark ground */
  inkSoft: string;
  /** the light ground / light text (lab: white) */
  paper: string;
  /** a dimmed light, for secondary text and lines */
  paperDim: string;
};

export type Fonts = {
  /** big punch words and numbers */
  display: string;
  /** tall condensed labels */
  condensed: string;
  /** reading text and captions */
  text: string;
};

export type Direction = "ltr" | "rtl";

export type BaseProps = {
  palette: Palette;
  fonts: Fonts;
  direction: Direction;
};

// [stated owner 7 Dec 2026] all 12 lab clips share this test palette: orange, black, white.
export const TEST_PALETTE: Palette = {
  accent: "#FF5A0A",
  accentDeep: "#C93F00",
  ink: "#0A0A0B",
  inkSoft: "#1B1B1E",
  paper: "#F5F2EC",
  paperDim: "#A9A49B",
};

export const LATIN_FONTS: Fonts = {
  display: "Anton",
  condensed: "Barlow Condensed",
  text: "Manrope",
};

export const BASE_DEFAULTS: BaseProps = {
  palette: TEST_PALETTE,
  fonts: LATIN_FONTS,
  direction: "ltr",
};

export const W = 1080;
export const H = 1920;
export const FPS = 30;

/** +1 for LTR, -1 for RTL: multiply every horizontal travel, tilt and sweep by this. */
export const dirSign = (d: Direction) => (d === "rtl" ? -1 : 1);
/** Mirror an x coordinate inside the frame for RTL. */
export const mx = (x: number, d: Direction, width = W) => (d === "rtl" ? width - x : x);
