// Shared props for every lab clip. The LOOK is one `theme` object (palette, fonts, texture,
// accent style, corner radius, grain); the MOTION is the technique component. A clip never
// hard codes a colour, a font or a texture: it reads them from the theme.

export type Palette = {
  /** the one strong colour */
  accent: string;
  /** a darker shade of the accent, for depth */
  accentDeep: string;
  /** a second colour that supports the accent (may equal `paper` in a one accent theme) */
  accent2: string;
  /** the dark ground / dark text */
  ink: string;
  /** a softer dark, for surfaces on the dark ground */
  inkSoft: string;
  /** the light ground / light text */
  paper: string;
  /** a dimmed light, for secondary text and lines */
  paperDim: string;
  /** colour of cast shadows and vignettes */
  shadow: string;
  /** colour of sheens, light streaks and glass edges */
  highlight: string;
};

export type Fonts = {
  /** big punch words and numbers */
  display: string;
  /** tall condensed labels */
  condensed: string;
  /** reading text and captions */
  text: string;
  /** optional: a face with even lining digits. When set, every digit drawn in the display face comes from it (the display face of this theme draws uneven digits) */
  numbers?: string;
};

/** the Persian / Arabic pairing of a theme: used when `direction` is "rtl" */
export type FontsRtl = { display: string; text: string };
/** five steps of one colour: [tint2, tint1, base, shade1, shade2] */
export type ToneSteps = [string, string, string, string, string] | string[];
export type GradientName = "hero" | "ground" | "number" | (string & {});

export type Theme = {
  name: string;
  /** one line on the feeling of the theme, for people and for the engine */
  mood?: string;
  palette: Palette;
  fonts: Fonts;
  fontsRtl?: FontsRtl;
  /** optional run of strong colours for clips that give every beat its own colour field; falls back to accent and accent2 */
  fields?: string[];
  /** tiling background texture under `public/`, or null for a flat ground */
  texture: string | null;
  /** how a key word is marked in running text: a filled block behind it, or coloured text with a line */
  accentStyle: "block" | "line";
  /** multiplies every corner radius: 0 = square, 1 = as designed, 2 = pill like */
  radius: number;
  /** film grain strength: 0 = off, 1 = as designed */
  grain: number;
  // schema v2 (rang-05). A theme without these four keys renders as before.
  /** the colour set, 5 to 7 colours, in the order clips hand it out; every colour is used on screen */
  colors?: string[];
  /** for every colour of `colors` its five steps; a clip takes a step when the pure colour does not read on a ground */
  tones?: Record<string, ToneSteps>;
  /** named gradients: `hero` (lines, rays, bars), `ground` (a full screen ground), `number` (fill of big numbers) */
  gradients?: Partial<Record<GradientName, string[]>>;
  /** the ground of beat 1, 2, 3 ... repeating: a colour or "gradient:<name>" */
  groundCycle?: string[];
};

export type Direction = "ltr" | "rtl";

export type BaseProps = {
  theme: Theme;
  direction: Direction;
};

export const W = 1080;
export const H = 1920;
export const FPS = 30;
/** nothing readable comes closer to a frame edge than this (6 % of the width) */
export const SAFE = Math.round(W * 0.06);
// Instagram reel safe area, measured on a real post (C:/Projects/Dubilook-Backup/CLAUDE.md, «Instagram safe area»):
// text stays between SAFE_TOP and SAFE_BOTTOM, and left of the button rail (x >= RAIL_X from RAIL_TOP down). Decoration may leave it.
export const SAFE_TOP = 240;
export const SAFE_BOTTOM = 1500;
export const RAIL_X = 930;
export const RAIL_TOP = 1150;

/** +1 for LTR, -1 for RTL: multiply every horizontal travel, tilt and sweep by this. */
export const dirSign = (d: Direction) => (d === "rtl" ? -1 : 1);
/** Mirror an x coordinate inside the frame for RTL. */
export const mx = (x: number, d: Direction, width = W) => (d === "rtl" ? width - x : x);
