import { colourOn, gradCss, gradOn, gradStops, gradText, isV2, setOf, solidGround, textOn } from "../shared/v2";
import React from "react";
import { emWidth, fitLine, fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, H, RAIL_TOP, RAIL_X, SAFE_BOTTOM, W, dirSign, Palette } from "../shared/props";
import { E, Grain, lerp, prog, rgba, rnd, mix } from "../shared/util";

// L9 · Tilted map with dropping pins, then a dark glass location tile.
// The map is a generic drawing made here (no copied map style): land, a creek, blocks, roads.
// Pins fall and bounce one by one. One pin is chosen, the view dives into it and a glass tile
// with a glowing pin and light streaks takes over.

export type MapPin = { name: string; x: number; y: number };
export type L09Props = BaseProps & {
  heading: string;
  pins: MapPin[];
  /** index of the pin the view dives into */
  chosen: number;
  pinImage: string;
  coordinates: string;
  city: string;
  /** target length in frames; the look at the pins and the hold on the tile stretch or shrink to meet it */
  frames?: number;
};

export const l09Defaults: Omit<L09Props, keyof BaseProps> = {
  heading: "WHERE BUYERS LOOKED",
  pinImage: "assets/icons3d/map-pin.png",
  chosen: 2,
  coordinates: "25.1857° N, 55.2644° E",
  city: "DUBAI, UAE",
  pins: [
    { name: "JVC", x: 250, y: 330 },
    { name: "DUBAI MARINA", x: 240, y: 760 },
    { name: "BUSINESS BAY", x: 640, y: 520 },
    { name: "DOWNTOWN", x: 800, y: 250 },
  ],
};

/** the clock follows the pins (1 to 5): a pin falls every 24 frames, then one is chosen, then the view dives into it */
const clock = (n: number) => {
  const CH = 46 + (Math.max(1, n) - 1) * 24 + 32; // the chosen pin starts to pulse
  const DIVE0 = CH + 64;
  return { CH, DIVE0, natural: DIVE0 + 152 };
};
/** natural clock: 12.2 s for four pins. Elastic: the look at the map once one pin is chosen, and the hold on the glass tile. */
export const l09Timing = (p: Pick<L09Props, "pins" | "frames">): Timing => {
  const c = clock(p.pins.length);
  const rtl = rtlOf(p);
  const q = p as Partial<L09Props>;
  return {
    natural: c.natural,
    elastic: [[c.CH + 22, c.DIVE0 - 8], [c.DIVE0 + 104, c.natural]],
    stretch: 4,
    squeeze: 0.4,
    // [harakat 09] the map: the heading and every name, from the moment the last name is on (2 frames after the chosen
    // pin starts to pulse) until the dive. The tile: the name and the city (the coordinates are a drawing, nobody reads them).
    reads: [
      read([q.heading, ...p.pins.map((x) => x.name)], c.CH + 2, c.DIVE0 - 6, { rtl, figure: false }),
      read([p.pins[q.chosen ?? 0]?.name, q.city], c.DIVE0 + 90, c.natural - CUT_GUARD, { rtl, figure: false }),
    ],
  };
};
export const l09Duration = durationOf(l09Timing);
export const l09Range = rangeOf(l09Timing);
export const L09_FRAMES = clock(4).natural;

// map space is 1000 x 1000. One affine transform tilts it; the same maths places the pins.
const TILT = 0.64;
const project = (x: number, y: number, rotDeg: number, cx: number, cy: number, scale: number) => {
  const a = (rotDeg * Math.PI) / 180;
  const dx = (x - 500) * scale;
  const dy = (y - 500) * scale;
  return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + (dx * Math.sin(a) + dy * Math.cos(a)) * TILT };
};

// ---------------------------------------------------------------- [harakat 09] where the names stand
// Found in the review of R08: two names of the Arabic map lay on top of each other. A name is a chip above its pin;
// when two pins stand close on screen, the chips met. Now the places are worked out once, for the moment the map is
// held (all pins down, the chosen one grown): every chip tries its own place above the pin first, then a little to
// each side, higher, beside the pin, under it, and takes the first place where it touches no other chip and no pin.
// The chosen pin is placed first, so its name keeps the best place. The same boxes are checked by the safe audit
// (`data-audit-solo`), and by `l09Overlaps` in the tests of the picker.
type Rect = { l: number; t: number; r: number; b: number };
export const PIN_SIZE = 190;
const CHIP_PAD_X = 20;
const CHIP_GAP = 10;
const hit = (a: Rect, b: Rect, gap = 0) => a.l < b.r + gap && b.l < a.r + gap && a.t < b.b + gap && b.t < a.b + gap;
/** the size of the letters of a name, its chip, and the room it takes. `max` is the largest letter size (40; smaller on a crowded map). */
export const chipOf = (name: string, family: string, rtl: boolean, max = 40) => {
  const size = fitLine(name, family, max, 350, 700, 0.06);
  const lh = rtl ? 1.5 : 1.2;
  return { size, lh, w: Math.min(350, (emWidth(name, family, 700) + 0.06 * name.length) * size) + 2 * CHIP_PAD_X, h: size * lh + 18 };
};
/** a pin that stands at (x, y), head and stick: what a name may not cover */
const pinRect = (x: number, y: number, size: number): Rect => ({ l: x - size * 0.27, r: x + size * 0.27, t: y - size * 0.93, b: y - 4 });
export type LabelPlace = { dx: number; dy: number; rect: Rect; clash: boolean };
/** places for the names: `pts` are the pins on screen at the hold, `chips` their sizes. `dx` moves the centre of a chip
 *  away from its pin, `dy` moves its top away from the place right above the pin. The places are searched together
 *  (a name may give way so that another one fits); the nearest places are tried first, the chosen pin before the others. */
export const l09Labels = (pts: { x: number; y: number }[], chips: { w: number; h: number }[], chosen: number): LabelPlace[] => {
  const sizeOf = (i: number) => PIN_SIZE * (i === chosen ? 1.3 : 1);
  const pinsR = pts.map((p, i) => pinRect(p.x, p.y, sizeOf(i)));
  const order = pts.map((_, i) => i).sort((a, b) => (a === chosen ? -1 : b === chosen ? 1 : pts[a].y - pts[b].y || a - b));
  // every place a name could take, nearest first, already clear of every pin
  const options = pts.map((pt, i) => {
    const { w, h } = chips[i];
    const size = sizeOf(i);
    const above = pt.y - size * 0.93 - 78; // top of the chip in its first place, right above the pin
    const row = h + CHIP_GAP;
    const rows: [number, number][] = [
      [0, 0],
      [-row, 2],
      [pt.y + 18 - above, 4],
      [-2 * row, 5],
      [pt.y + 18 + row - above, 6],
      [pt.y - size * 0.62 - h / 2 - above, 3], // level with the head of the pin, beside it
    ];
    const list: (LabelPlace & { cost: number })[] = [];
    for (const [dy, rowCost] of rows)
      for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7]) {
        const top = above + dy;
        // the name stays inside the frame, and left of the button rail of Instagram when it sits that low
        const cx = Math.max(w / 2 + 40, Math.min((top + h > RAIL_TOP ? RAIL_X - 6 : W - 40) - w / 2, pt.x + step * 40));
        const rect = { l: cx - w / 2, r: cx + w / 2, t: top, b: top + h };
        if (rect.t < HEAD_BOTTOM || rect.b > SAFE_BOTTOM) continue;
        // its own pin may be close (the first place is right above it) but never under the chip
        if (pinsR.some((o, k) => (k === i ? hit(rect, o) : hit(rect, o, CHIP_GAP)))) continue;
        if (list.some((x) => Math.abs(x.rect.l - rect.l) < 1 && x.rect.t === rect.t)) continue;
        list.push({ dx: cx - pt.x, dy, rect, clash: false, cost: rowCost + Math.abs(cx - pt.x) / 40 });
      }
    return list.sort((x, y) => x.cost - y.cost);
  });
  const placed: (LabelPlace | null)[] = pts.map(() => null);
  let steps = 0;
  const solve = (k: number): boolean => {
    if (k === order.length) return true;
    const i = order[k];
    for (const o of options[i]) {
      if (++steps > 60000) return false;
      if (placed.some((x) => x && hit(o.rect, x.rect, CHIP_GAP))) continue;
      placed[i] = o;
      if (solve(k + 1)) return true;
      placed[i] = null;
    }
    return false;
  };
  if (solve(0)) return placed.map((x) => ({ dx: x!.dx, dy: x!.dy, rect: x!.rect, clash: false }));
  // no clean set of places: every name right above its pin, marked, so the audit refuses the plan
  return pts.map((pt, i) => {
    const above = pt.y - sizeOf(i) * 0.93 - 78;
    return { dx: 0, dy: 0, rect: { l: pt.x - chips[i].w / 2, r: pt.x + chips[i].w / 2, t: above, b: above + chips[i].h }, clash: true };
  });
};
/** the names of a map at the largest letter size at which every one of them finds a clear place: 40, then 34, then 29 px */
export const l09Chips = (pts: { x: number; y: number }[], names: string[], family: string, rtl: boolean, chosen: number) => {
  for (const max of [40, 34, 29]) {
    const chips = names.map((n) => chipOf(n, family, rtl, max));
    const places = l09Labels(pts, chips, chosen);
    if (max === 29 || !places.some((x) => x.clash)) return { chips, places };
  }
  throw new Error("unreachable");
};
/** the heading stands above this line (two lines of 132 px from y 250 and its bar): no name goes higher */
const HEAD_BOTTOM = 570;
/** the map at its hold: where the pins stand on screen (the map still turns 0.035 degrees a frame; the hold is taken at its middle) */
const holdPoints = (pins: MapPin[], s: number) => {
  const { CH, DIVE0 } = clock(pins.length);
  const rot = s * (-27 + ((CH + DIVE0) / 2) * 0.035);
  return pins.map((p) => project(s === 1 ? p.x : 1000 - p.x, p.y, rot, W / 2, 1210, 0.94));
};
/** the places of the names of a map, and whether any name still touches another name or a pin (tests and the picker ask this) */
export const l09Layout = (p: Pick<L09Props, "pins" | "chosen"> & Partial<BaseProps>, family = "sans-serif") => {
  const rtl = p.direction === "rtl";
  const chosen = Math.max(0, Math.min(p.pins.length - 1, p.chosen));
  const { places, chips } = l09Chips(holdPoints(p.pins, rtl ? -1 : 1), p.pins.map((x) => x.name), family, rtl, chosen);
  return { places, chips, clashes: places.filter((x) => x.clash).length };
};

const bounce = (t: number) => {
  // 0..1, lands at ~0.42 then two smaller bounces
  if (t < 0.42) return (t / 0.42) ** 2;
  if (t < 0.72) return 1 - 0.3 * (1 - ((t - 0.57) / 0.15) ** 2);
  if (t < 0.9) return 1 - 0.1 * (1 - ((t - 0.81) / 0.09) ** 2);
  return 1;
};

const MapArt: React.FC<{ palette: Palette; highlight: number; route?: string[] | null }> = ({ palette, highlight, route }) => {
  // every map colour is a step between the theme's paper and its dimmed paper
  const road = palette.highlight;
  const casing = mix(palette.paper, palette.paperDim, 0.5);
  const land = mix(palette.paper, palette.paperDim, 0.06);
  const block = mix(palette.paper, palette.paperDim, 0.25);
  const water = mix(palette.paper, palette.paperDim, 0.75);
  return (
    <svg width={1000} height={1000} viewBox="0 0 1000 1000">
      <defs>
        <clipPath id="mapClip">
          <rect x="0" y="0" width="1000" height="1000" rx="46" />
        </clipPath>
        {route ? (
          <linearGradient id="r5route" gradientUnits="userSpaceOnUse" x1="0" y1="900" x2="1000" y2="180">
            {route.map((c, k) => (
              <stop key={k} offset={k / (route.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ) : null}
        <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
          <line x1="0" y1="0" x2="0" y2="14" stroke={casing} strokeWidth="5" />
        </pattern>
      </defs>
      <g clipPath="url(#mapClip)">
        <rect width="1000" height="1000" fill={land} />
        {/* city blocks */}
        {Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 8 }, (_, c) => {
            const k = r * 8 + c;
            if (rnd(k, 5) < 0.2) return null;
            const x = 22 + c * 122 + rnd(k, 1) * 10;
            const y = 22 + r * 122 + rnd(k, 2) * 10;
            return <rect key={k} x={x} y={y} width={84 + rnd(k, 3) * 16} height={84 + rnd(k, 4) * 16} rx="10" fill={rnd(k, 6) < 0.14 ? "url(#hatch)" : block} />;
          }),
        )}
        {/* the creek */}
        <path d="M-40 610 C 160 560, 250 690, 420 640 S 640 420, 760 470 S 930 620, 1060 560" fill="none" stroke={water} strokeWidth="92" strokeLinecap="round" />
        <path d="M-40 610 C 160 560, 250 690, 420 640 S 640 420, 760 470 S 930 620, 1060 560" fill="none" stroke={mix(palette.paper, palette.paperDim, 0.4)} strokeWidth="60" strokeLinecap="round" />
        {/* streets */}
        {[140, 384, 628, 872].map((v, i) => (
          <React.Fragment key={i}>
            <line x1={v} y1="-20" x2={v + 30} y2="1020" stroke={casing} strokeWidth="26" />
            <line x1={v} y1="-20" x2={v + 30} y2="1020" stroke={road} strokeWidth="18" />
            <line x1="-20" y1={v - 20} x2="1020" y2={v + 10} stroke={casing} strokeWidth="26" />
            <line x1="-20" y1={v - 20} x2="1020" y2={v + 10} stroke={road} strokeWidth="18" />
          </React.Fragment>
        ))}
        {/* the main road, drawn on in the accent */}
        <path d="M-30 900 C 200 860, 330 800, 470 560 S 700 300, 1040 180" fill="none" stroke={casing} strokeWidth="46" />
        <path d="M-30 900 C 200 860, 330 800, 470 560 S 700 300, 1040 180" fill="none" stroke={road} strokeWidth="34" />
        <path
          d="M-30 900 C 200 860, 330 800, 470 560 S 700 300, 1040 180"
          fill="none"
          stroke={route ? "url(#r5route)" : palette.accent}
          strokeWidth={route ? 16 : 12}
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - highlight}
          strokeLinecap="round"
        />
      </g>
      <rect x="3" y="3" width="994" height="994" rx="44" fill="none" stroke={palette.highlight} strokeWidth="6" />
    </svg>
  );
};

const L09Clip: React.FC<L09Props> = ({ theme, direction, heading, pins, chosen: chosenProp, pinImage, coordinates, city }) => {
  const { palette, fonts } = theme;
  const f = useCurrentFrame();
  const s = dirSign(direction);

  // map: lands flat on the table with a quarter turn, keeps turning very slowly
  const mapIn = prog(f, 0, 34, E.outQuint);
  const rot = s * (lerp(-70, -27, mapIn) + f * 0.035);
  const mapScale = lerp(0.5, 0.94, mapIn);
  const CXm = W / 2;
  const CYm = 1210;

  // dive into the chosen pin
  const chosen = Math.max(0, Math.min(pins.length - 1, chosenProp));
  const { CH, DIVE0 } = clock(pins.length);
  const dive = prog(f, DIVE0, DIVE0 + 34, E.expoInOut);
  const dark = prog(f, DIVE0 + 6, DIVE0 + 34, E.inOut);
  const tileIn = prog(f, DIVE0 + 26, DIVE0 + 58, E.back);
  const tilePhase = f >= DIVE0 + 20;

  const P = (x: number, y: number) => project(s === 1 ? x : 1000 - x, y, rot, CXm, CYm, mapScale);
  const target = P(pins[chosen].x, pins[chosen].y);
  const zoom = 1 + dive * 4.2;
  const viewTransform = `translate(${(W / 2 - target.x) * dive}px, ${(870 - target.y) * dive}px) scale(${zoom})`;

  const cssMatrix = `translate(${CXm}px, ${CYm}px) scale(1, ${TILT}) rotate(${rot}deg) scale(${mapScale}) translate(-500px, -500px)`;
  const headIn = prog(f, 8, 28, E.outQuint) * (1 - prog(f, DIVE0 - 6, DIVE0 + 8));

  // the glass tile
  const TILE = 860;
  const TX = W / 2 - TILE / 2;
  const TY = 440;
  const pinPulse = (f % 46) / 46;
  // rang-05 proposal: with a v2 theme every pin has its own colour, the route and the tile glow run through the set
  const v2 = isV2(theme);
  const SET = setOf(theme);
  const pinC = (i: number) => (v2 ? SET[i % SET.length] : palette.accent);
  const hero = v2 ? gradStops(theme, "hero") ?? SET.slice(0, 3) : null;
  const tileC = v2 ? pinC(chosen) : palette.accent;
  const rtl = direction === "rtl";
  const { chips, places } = l09Chips(holdPoints(pins, s), pins.map((p) => p.name), fonts.condensed, rtl, chosen);

  return (
    <AbsoluteFill style={{ backgroundColor: palette.paper, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 50% at 50% 55%, ${palette.highlight}, ${rgba(palette.paper, 0)} 75%)` }} />
      {!tilePhase || tileIn < 1 ? (
        <AbsoluteFill style={{ transform: viewTransform, transformOrigin: `${target.x}px ${target.y}px`, opacity: 1 - prog(f, DIVE0 + 22, DIVE0 + 34) }}>
          {/* ground shadow + paper thickness */}
          <div style={{ position: "absolute", left: 0, top: 0, width: 1000, height: 1000, transformOrigin: "0 0", transform: `translate(0px, 70px) ${cssMatrix}`, background: rgba(palette.ink, 0.3), borderRadius: 46, filter: "blur(34px)", opacity: mapIn }} />
          {[26, 20, 14, 8].map((dy, i) => (
            <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 1000, height: 1000, transformOrigin: "0 0", transform: `translate(0px, ${dy}px) ${cssMatrix}`, background: mix(palette.paper, palette.paperDim, i % 2 ? 0.5 : 0.8), borderRadius: 46, opacity: mapIn }} />
          ))}
          <div style={{ position: "absolute", left: 0, top: 0, width: 1000, height: 1000, transformOrigin: "0 0", transform: cssMatrix, opacity: Math.min(1, mapIn * 2) }}>
            <div style={{ transform: s === 1 ? undefined : "scaleX(-1)", width: 1000, height: 1000 }}>
              <MapArt palette={palette} highlight={prog(f, 30, 80, E.inOut)} route={hero} />
            </div>
            {/* landing rings, drawn in the plane of the map */}
            {pins.map((p, i) => {
              const t0 = 46 + i * 24;
              const land = t0 + 14;
              const ring = prog(f, land, land + 26, E.out);
              const hold = i === chosen ? prog(f, CH, CH + 20) : 0;
              const loop = (((f - CH) % 40) + 40) % 40 / 40;
              const px = s === 1 ? p.x : 1000 - p.x;
              return (
                <React.Fragment key={i}>
                  <div style={{ position: "absolute", left: px - 26, top: p.y - 26, width: 52, height: 52, borderRadius: "50%", background: rgba(palette.ink, 0.28), filter: "blur(5px)", transform: `scale(${prog(f, t0, land, E.in)})` }} />
                  {ring > 0 && ring < 1 ? (
                    <div style={{ position: "absolute", left: px - 120 * ring, top: p.y - 120 * ring, width: 240 * ring, height: 240 * ring, borderRadius: "50%", border: `8px solid ${pinC(i)}`, opacity: 1 - ring }} />
                  ) : null}
                  {hold > 0 ? (
                    <div style={{ position: "absolute", left: px - 160 * loop, top: p.y - 160 * loop, width: 320 * loop, height: 320 * loop, borderRadius: "50%", border: `10px solid ${pinC(i)}`, opacity: (1 - loop) * hold }} />
                  ) : null}
                </React.Fragment>
              );
            })}
          </div>

          {/* pins stand upright in screen space, sorted so nearer pins cover farther ones */}
          {pins
            .map((p, i) => ({ ...p, i, sp: P(p.x, p.y) }))
            .sort((a, b) => a.sp.y - b.sp.y)
            .map((p) => {
              const t0 = 46 + p.i * 24;
              const fall = bounce(prog(f, t0, t0 + 34, (t) => t));
              const visible = f >= t0;
              const impact = Math.max(0, 1 - Math.abs(f - (t0 + 14)) / 4);
              const isChosen = p.i === chosen;
              const dim = isChosen ? 1 : 1 - prog(f, CH, CH + 20) * 0.65;
              const size = 190 * (isChosen ? 1 + prog(f, CH, CH + 22, E.back) * 0.3 : 1);
              const labelIn = prog(f, t0 + 20, t0 + 34, E.back);
              if (!visible) return null;
              // [harakat 09] the place of the name was worked out for the hold (`l09Labels`): it touches no other name and no pin.
              // It rides with its pin while the map turns; the chosen pin grows, and its name rises with it.
              const place = places[p.i];
              const chip = chips[p.i];
              const labelTop = p.sp.y - size * 0.93 - 78 + place.dy;
              const labelX = Math.max(chip.w / 2 + 40, Math.min((labelTop + chip.h > RAIL_TOP ? RAIL_X - 6 : W - 40) - chip.w / 2, p.sp.x + place.dx));
              return (
                <React.Fragment key={p.i}>
                  {/* the kit pin, recoloured to the palette accent: grey copy + colour blend masked by the pin itself */}
                  <div
                    style={{
                      position: "absolute",
                      left: p.sp.x - size / 2,
                      top: p.sp.y - size * 0.93 - (1 - fall) * 900,
                      width: size,
                      height: size,
                      transformOrigin: "50% 93%",
                      transform: `scale(${1 + impact * 0.18}, ${1 - impact * 0.2})`,
                      filter: `drop-shadow(0 10px 10px ${rgba(palette.ink, 0.3)})`,
                      opacity: dim,
                    }}
                  >
                    <Img src={staticFile(pinImage)} style={{ width: size, height: size, filter: "grayscale(1) brightness(1.7) contrast(1.05)" }} />
                    {/* what a name may not cover, for the safe audit: the pin once it has landed */}
                    {f >= t0 + 34 ? <div data-audit-solo="pin" style={{ position: "absolute", left: size * 0.23, top: 0, width: size * 0.54, height: size * 0.93 - 4 }} /> : null}
                    <div
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: size,
                        height: size * 0.6,
                        background: pinC(p.i),
                        mixBlendMode: "color",
                        WebkitMaskImage: `url(${staticFile(pinImage)})`,
                        WebkitMaskSize: `${size}px ${size}px`,
                        WebkitMaskRepeat: "no-repeat",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      left: labelX - 200,
                      width: 400,
                      top: labelTop,
                      textAlign: "center",
                      opacity: labelIn * dim,
                      transform: `translateY(${(1 - labelIn) * 24}px) scale(${labelIn})`,
                    }}
                  >
                    <span
                      data-audit-solo="label"
                      style={{
                        display: "inline-block",
                        lineHeight: chip.lh,
                        background: isChosen && f > CH ? pinC(p.i) : v2 ? pinC(p.i) : palette.ink,
                        color: v2 ? textOn(theme, solidGround(pinC(p.i)), 4.5) : isChosen && f > CH ? palette.ink : palette.paper,
                        fontFamily: fonts.condensed,
                        fontWeight: 700,
                        fontSize: chip.size,
                        whiteSpace: "nowrap",
                        letterSpacing: "0.06em",
                        padding: `8px ${CHIP_PAD_X}px 10px`,
                        borderRadius: 12,
                      }}
                    >
                      {p.name}
                    </span>
                  </div>
                </React.Fragment>
              );
            })}
        </AbsoluteFill>
      ) : null}

      <div style={{ position: "absolute", top: 250, left: 84, right: 84, opacity: headIn, transform: `translateY(${(1 - headIn) * -30}px)` }}>
        <div style={{ fontFamily: fonts.display, fontSize: fitLines(heading, fonts.display, 132, W - 168, 2, 400, 64), lineHeight: 1.02, color: palette.ink }}>{heading}</div>
        <div style={{ width: hero ? 300 : 150, height: 10, background: hero ? gradCss(hero) : palette.accent, marginTop: 26 }} />
      </div>

      {/* the dark takes over */}
      <AbsoluteFill style={{ backgroundColor: palette.ink, opacity: dark }} />

      {tilePhase ? (
        <>
          {/* glow behind the tile */}
          {v2 ? (
            <div style={{ position: "absolute", left: W / 2 - 560, top: TY + TILE / 2 - 560, width: 1120, height: 1120, borderRadius: "50%", background: `conic-gradient(from ${f * 1.5}deg, ${[...SET, SET[0]].join(", ")})`, filter: "blur(90px)", opacity: 0.62 * tileIn, transform: `scale(${0.86 + Math.sin(f / 12) * 0.05})` }} />
          ) : (
            <div style={{ position: "absolute", left: W / 2 - 520, top: TY + TILE / 2 - 520, width: 1040, height: 1040, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(palette.accent, 0.42)}, ${rgba(palette.accent, 0)} 62%)`, opacity: tileIn, transform: `scale(${0.9 + Math.sin(f / 12) * 0.05})` }} />
          )}
          <div
            style={{
              position: "absolute",
              left: TX,
              top: TY,
              width: TILE,
              height: TILE,
              borderRadius: 130,
              overflow: "hidden",
              background: `linear-gradient(150deg, ${mix(palette.inkSoft, palette.highlight, 0.05)} 0%, ${mix(palette.ink, palette.inkSoft, 0.4)} 55%, ${mix(palette.ink, palette.shadow, 0.1)} 100%)`,
              boxShadow: `0 50px 90px ${rgba(palette.shadow, 0.6)}, inset 0 2px 0 ${rgba(palette.highlight, 0.22)}, inset 0 0 0 2px ${rgba(palette.highlight, 0.08)}`,
              transform: `scale(${lerp(0.5, 1, tileIn)}) rotate(${(1 - tileIn) * -8 * s}deg)`,
              opacity: Math.min(1, tileIn * 1.6),
            }}
          >
            <svg width={TILE} height={TILE} style={{ position: "absolute", inset: 0, transform: s === 1 ? undefined : "scaleX(-1)" }}>
              <g transform={`rotate(-24 ${TILE / 2} ${TILE / 2})`}>
                {Array.from({ length: 13 }, (_, k) => (
                  <line key={`a${k}`} x1={-200} y1={-120 + k * 82} x2={TILE + 200} y2={-120 + k * 82} stroke={palette.highlight} strokeWidth={k % 3 === 0 ? 10 : 4} opacity={k % 3 === 0 ? 0.1 : 0.07} />
                ))}
                {Array.from({ length: 12 }, (_, k) => (
                  <line key={`b${k}`} x1={-140 + k * 96} y1={-200} x2={-140 + k * 96} y2={TILE + 200} stroke={palette.highlight} strokeWidth={k % 4 === 0 ? 10 : 4} opacity={k % 4 === 0 ? 0.1 : 0.07} />
                ))}
                {/* light streaks running along the streets */}
                {[
                  { y: -120 + 3 * 82, t0: 0, len: 260, dir: 1 },
                  { y: -120 + 6 * 82, t0: 26, len: 340, dir: -1 },
                  { y: -120 + 9 * 82, t0: 52, len: 220, dir: 1 },
                ].map((st, k) => {
                  const u = ((f - (DIVE0 + 50) - st.t0 + 400) % 78) / 78;
                  const x = st.dir === 1 ? -300 + u * (TILE + 700) : TILE + 300 - u * (TILE + 700);
                  return <line key={`s${k}`} x1={x} y1={st.y} x2={x + st.len} y2={st.y} stroke={v2 ? SET[(k + 1) % SET.length] : palette.accent} strokeWidth={7} strokeLinecap="round" opacity={0.9 * tileIn} style={{ filter: `drop-shadow(0 0 10px ${v2 ? SET[(k + 1) % SET.length] : palette.accent})` }} />;
                })}
                {[{ x: -140 + 4 * 96, t0: 14 }, { x: -140 + 8 * 96, t0: 44 }].map((st, k) => {
                  const u = ((f - (DIVE0 + 50) - st.t0 + 400) % 90) / 90;
                  const y = -300 + u * (TILE + 700);
                  return <line key={`v${k}`} x1={st.x} y1={y} x2={st.x} y2={y + 240} stroke={palette.paper} strokeWidth={5} strokeLinecap="round" opacity={0.55 * tileIn} />;
                })}
              </g>
            </svg>
            {/* the glowing pin */}
            <div style={{ position: "absolute", left: TILE * 0.6 - 150, top: TILE * 0.36 - 150, width: 300, height: 300, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(tileC, 0.55)}, ${rgba(tileC, 0)} 66%)`, transform: `scale(${0.7 + pinPulse * 0.8})`, opacity: 1 - pinPulse }} />
            <div style={{ position: "absolute", left: TILE * 0.6 - 60, top: TILE * 0.36 - 60, width: 120, height: 120, borderRadius: "50%", border: `5px solid ${tileC}`, transform: `scale(${0.4 + pinPulse * 1.6})`, opacity: 1 - pinPulse }} />
            <div style={{ position: "absolute", left: TILE * 0.6 - 26, top: TILE * 0.36 - 26, width: 52, height: 52, borderRadius: "50%", background: tileC, boxShadow: `0 0 40px 12px ${rgba(tileC, 0.7)}, inset 0 0 0 10px ${mix(tileC, palette.highlight, 0.76)}` }} />
            {/* glass sheen and the darker foot for the text */}
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${rgba(palette.shadow, 0)} 48%, ${rgba(palette.shadow, 0.78)} 100%)` }} />
            <div style={{ position: "absolute", left: -100, top: -260, width: 900, height: 420, background: `linear-gradient(180deg, ${rgba(palette.highlight, 0.13)}, ${rgba(palette.highlight, 0)})`, transform: "rotate(-14deg)" }} />
            <div style={{ position: "absolute", left: 64, right: 64, bottom: 62, textAlign: s === 1 ? "left" : "right" }}>
              <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: fitLine(pins[chosen].name, fonts.condensed, 76, TILE - 128, 700, 0.05), whiteSpace: "nowrap", lineHeight: 1, letterSpacing: "0.05em", color: palette.paper, opacity: prog(f, DIVE0 + 54, DIVE0 + 70), transform: `translateY(${(1 - prog(f, DIVE0 + 54, DIVE0 + 74, E.outQuint)) * 30}px)` }}>
                {pins[chosen].name}
              </div>
              <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: fitLine(coordinates, fonts.text, 38, TILE - 128, 600), whiteSpace: "nowrap", marginTop: 14, color: palette.paperDim, direction: "ltr", opacity: prog(f, DIVE0 + 64, DIVE0 + 80) }}>{coordinates}</div>
            </div>
          </div>
          <div style={{ position: "absolute", top: TY + TILE + 90, left: 0, right: 0, textAlign: "center", opacity: prog(f, DIVE0 + 70, DIVE0 + 90) }}>
            <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: fitLine(city, fonts.condensed, 68, W - 2 * (W - RAIL_X) - 24, 700, 0.3), whiteSpace: "nowrap", marginRight: "-0.3em", letterSpacing: `${lerp(0.6, 0.3, prog(f, DIVE0 + 70, DIVE0 + 100, E.outQuint))}em`, ...(hero && gradOn(theme, "hero", solidGround(palette.ink), 3) ? gradText(hero) : { color: v2 ? colourOn(theme, solidGround(palette.ink), chosen, 3) : palette.accent }) }}>{city}</div>
          </div>
        </>
      ) : null}
      <Grain theme={theme} opacity={0.07} />
    </AbsoluteFill>
  );
};

export const L09MapPins = timed(L09Clip, l09Timing);
