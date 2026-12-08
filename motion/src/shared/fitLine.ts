// From the rang-04 proposal of Claude Design: a line in a wide display face shrinks to stay inside a width
// (Anton never needed it). The family may come quoted or as a stack, as the themed clips get it.
const fam = (family: string) => (family.includes(",") || family.includes('"') ? family : `"${family}"`);
let ctx: CanvasRenderingContext2D | null | undefined;
const context = () => {
  if (typeof document === "undefined") return null;
  if (ctx === undefined) ctx = document.createElement("canvas").getContext("2d");
  return ctx;
};
// the faces of a theme are loaded before a clip is mounted (see `themed` in Root), so a measure never changes
const cache = new Map<string, number>();

/** the width of a text in em of the given face (1 = the font size) */
export const emWidth = (text: string, family: string, weight: number | string = 400): number => {
  const c = context();
  if (!c) return text.length * 0.5;
  const key = `${weight}|${family}|${text}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  c.font = `${weight} 200px ${fam(family)}`;
  const w = c.measureText(text).width / 200;
  if (cache.size > 4000) cache.clear();
  cache.set(key, w);
  return w;
};

/** the largest size up to `base` at which one line stays inside `width` */
export const fitLine = (text: string, family: string, base: number, width: number, weight: number | string = 400, tracking = 0): number => {
  if (typeof document === "undefined") return base;
  const w = emWidth(text, family, weight) + tracking * text.length;
  return w > 0 ? Math.min(base, Math.floor(width / w)) : base;
};

/** how many lines a text takes at a size, wrapped at spaces (a word longer than the width counts as a line that overflows) */
export const lineCount = (text: string, family: string, size: number, width: number, weight: number | string = 400, tracking = 0): { lines: number; overflow: boolean } => {
  const space = emWidth(" ", family, weight) + tracking;
  let lines = 1;
  let run = 0;
  let overflow = false;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = (emWidth(word, family, weight) + tracking * word.length) * size;
    if (w > width) overflow = true;
    if (run > 0 && run + space * size + w > width) {
      lines++;
      run = w;
    } else run += (run > 0 ? space * size : 0) + w;
  }
  return { lines, overflow };
};

/** the largest size up to `base` at which a wrapping text takes at most `maxLines` lines and no word overflows; never under `floor` */
export const fitLines = (text: string, family: string, base: number, width: number, maxLines: number, weight: number | string = 400, floor = Math.round(base * 0.45), tracking = 0): number => {
  if (typeof document === "undefined") return base;
  for (let size = base; size > floor; size -= Math.max(1, Math.round(base / 60))) {
    const r = lineCount(text, family, size, width * 0.985, weight, tracking);
    if (r.lines <= maxLines && !r.overflow) return size;
  }
  return floor;
};
