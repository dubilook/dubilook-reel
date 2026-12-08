import { colourOn, gradText, heroOf, isLight, isV2, numberOn, setAt, setOf, solidGround, toneOf } from "../shared/v2";
import { fitLine } from "../shared/fitLine";
import { Timing, durationOf, rangeOf, timed } from "../shared/timing";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BANK_ICONS, ICON_TRANSFORM } from "../shared/bankIcons";
import { LUCIDE } from "../shared/lucideIcons";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { E, Grain, lerp, prog, rgba, rnd } from "../shared/util";

// L11 · Related element particle background.
// A field of real estate line icons (keys, houses, pins, coins, locks, contracts) on three depth
// layers: the far ones small and soft, the near ones large and crisp, and a slow camera drift
// moves each layer by a different amount (parallax). Thin lines join icons that pass near each
// other. Once per loop the icons travel onto the outline of a house (or the Dubai skyline), the
// outline draws itself through them, holds, and then everything scatters again.
// Frame 0 equals frame `loopFrames`, so it loops without a seam and can sit behind any text.

export type L11Props = BaseProps & {
  /** icon names: Lucide names from the kit set, or bank names with the prefix "bank:" */
  icons: string[];
  /** how many icons in all, over the three layers */
  count: number;
  /** loop length in frames: frame 0 equals frame loopFrames */
  loopFrames: number;
  /** the shape the icons gather into once per loop; "none" keeps them floating */
  shape: "house" | "skyline" | "none";
  /** text on top, to prove the background works behind a title. Empty array hides it. */
  title: string[];
  /** small line above the title; empty hides it */
  kicker: string;
  /** target length in frames: the whole loop is played slower or faster, so it still closes without a seam */
  frames?: number;
};

export const l11Defaults: Omit<L11Props, keyof BaseProps> = {
  icons: ["key-round", "house", "map-pin", "bank:coin", "lock", "bank:building", "file-text", "tag", "handshake", "calculator", "bed-double", "calendar", "bank:chart", "briefcase-business", "shield", "search", "award", "scale", "clock"],
  count: 54,
  loopFrames: 300,
  shape: "house",
  title: ["DUBAI", "MARKET", "THIS WEEK"],
  kicker: "",
};

/** natural clock: one loop of `loopFrames`. All of it is elastic: half to twice the speed. */
export const l11Timing = (p: Pick<L11Props, "loopFrames" | "frames">): Timing => ({ natural: p.loopFrames, elastic: [[0, p.loopFrames]], stretch: 2, squeeze: 0.5 });
export const l11Duration = durationOf(l11Timing);
export const l11Range = rangeOf(l11Timing);

type Pt = { x: number; y: number };

// outlines as open polylines in frame pixels; the title sits inside the house, above the skyline
const SHAPES: Record<"house" | "skyline", Pt[][]> = {
  house: [
    [
      { x: 110, y: 760 },
      { x: 540, y: 350 },
      { x: 970, y: 760 },
    ],
    [
      { x: 200, y: 676 },
      { x: 200, y: 1570 },
      { x: 880, y: 1570 },
      { x: 880, y: 676 },
    ],
    [
      { x: 452, y: 1570 },
      { x: 452, y: 1318 },
      { x: 628, y: 1318 },
      { x: 628, y: 1570 },
    ],
    [
      { x: 760, y: 560 },
      { x: 760, y: 432 },
      { x: 846, y: 432 },
      { x: 846, y: 642 },
    ],
  ],
  skyline: [
    [
      [70, 1700], [70, 1560], [150, 1560], [150, 1490], [226, 1490], [226, 1610], [290, 1610], [290, 1440], [330, 1400], [370, 1440], [370, 1640],
      [440, 1640], [440, 1530], [498, 1530], [498, 1470], [522, 1470], [522, 1400], [540, 1400], [540, 1330], [552, 1330], [552, 1270], [560, 1270],
      [560, 1190], [568, 1270], [576, 1270], [576, 1330], [588, 1330], [588, 1400], [606, 1400], [606, 1470], [630, 1470], [630, 1620], [700, 1620],
      [700, 1500], [760, 1460], [760, 1650], [830, 1650], [830, 1420], [906, 1420], [906, 1540], [1010, 1540], [1010, 1700],
    ].map(([x, y]) => ({ x, y })),
  ],
};

const polyLength = (p: Pt[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q.x - p[i].x, q.y - p[i].y), 0);
const pointAt = (p: Pt[], d: number): Pt => {
  for (let i = 1; i < p.length; i++) {
    const seg = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    if (d <= seg) return { x: lerp(p[i - 1].x, p[i].x, d / seg), y: lerp(p[i - 1].y, p[i].y, d / seg) };
    d -= seg;
  }
  return p[p.length - 1];
};
/** n points spread evenly over all the polylines of a shape */
const beads = (polys: Pt[][], n: number): Pt[] => {
  const lens = polys.map(polyLength);
  const total = lens.reduce((a, b) => a + b, 0);
  const out: Pt[] = [];
  let left = n;
  polys.forEach((p, pi) => {
    const k = pi === polys.length - 1 ? left : Math.max(2, Math.round((n * lens[pi]) / total));
    left -= k;
    for (let j = 0; j < k; j++) out.push(pointAt(p, (lens[pi] * (j + 0.5)) / k));
  });
  return out;
};

const halton = (i: number, b: number) => {
  let f = 1;
  let r = 0;
  let n = i + 1;
  while (n > 0) {
    f /= b;
    r += f * (n % b);
    n = Math.floor(n / b);
  }
  return r;
};

type Shape = { tag: string; attrs: Record<string, string> };
const iconData = (name: string): { viewBox: string; transform?: string; els: Shape[]; unit: number } | null => {
  if (name.startsWith("bank:")) {
    const b = BANK_ICONS[name.slice(5)];
    if (!b) return null;
    const side = Number(b.viewBox.split(" ")[2]);
    // the bank glyphs sit under a 1.333 matrix: stroke widths are divided by it
    return { viewBox: b.viewBox, transform: ICON_TRANSFORM, els: b.paths.map((d) => ({ tag: "path", attrs: { d } })), unit: side / 1.3333333 };
  }
  const l = LUCIDE[name];
  return l ? { viewBox: l.viewBox, els: l.els, unit: 24 } : null;
};

const Icon: React.FC<{ name: string; size: number; draw: number; colour: string; width: number; glow: boolean }> = ({ name, size, draw, colour, width, glow }) => {
  const ic = iconData(name);
  if (!ic) return null;
  const k = ic.unit / size; // px -> viewBox units
  // glow without a CSS filter: two wide soft strokes under the crisp line
  const layers = glow
    ? [
        { w: width * 5, o: 0.1 },
        { w: width * 2.4, o: 0.22 },
        { w: width, o: 1 },
      ]
    : [{ w: width, o: 1 }];
  return (
    <svg width={size} height={size} viewBox={ic.viewBox} style={{ overflow: "visible", display: "block" }}>
      <g transform={ic.transform}>
        {layers.map((layer, li) =>
          ic.els.map((el, i) =>
            React.createElement(el.tag, {
              key: `${li}-${i}`,
              ...el.attrs,
              fill: "none",
              stroke: colour,
              strokeOpacity: layer.o,
              strokeWidth: layer.w * k,
              strokeLinecap: "round",
              strokeLinejoin: "round",
              pathLength: 1,
              strokeDasharray: "1 1",
              strokeDashoffset: 1 - draw,
            }),
          ),
        )}
      </g>
    </svg>
  );
};

// three depth layers, back to front
const LAYERS = [
  { share: 0.36, size: [46, 74], blur: 4.5, opacity: 0.34, parallax: 0.22, width: 2.4 },
  { share: 0.36, size: [84, 124], blur: 1.2, opacity: 0.7, parallax: 0.6, width: 3.2 },
  { share: 0.28, size: [138, 206], blur: 0, opacity: 1, parallax: 1.25, width: 4.6 },
];

const L11Clip: React.FC<L11Props> = ({ theme, direction, icons, count, loopFrames, shape, title, kicker }) => {
  const { palette, fonts } = theme;
  const frame = useCurrentFrame();
  const s = dirSign(direction);
  const L = loopFrames;
  const f = ((frame % L) + L) % L;
  const phi = (f / L) * Math.PI * 2;
  const v2 = isV2(theme);
  const SET = setOf(theme);
  const inkG = solidGround(palette.ink);
  const hero = heroOf(theme);
  const lightInk = isLight(palette.ink);

  // slow camera drift, a closed figure of eight: every layer follows it by its own amount
  const cam = { x: s * 150 * Math.sin(phi), y: 96 * Math.sin(phi * 2 + 0.6) };

  // gather timing, as shares of the loop
  const gIn = [0.3 * L, 0.46 * L];
  const gOut = [0.66 * L, 0.82 * L];
  const polys = shape === "none" ? null : SHAPES[shape];
  const beadSize = shape === "skyline" ? 42 : 58;

  // who gathers: the middle and near layers. The far layer keeps floating behind as depth.
  const all = Array.from({ length: count }, (_, i) => {
    const r = i / count;
    const li = r < LAYERS[0].share ? 0 : r < LAYERS[0].share + LAYERS[1].share ? 1 : 2;
    return { i, li };
  });
  const gatherers = all.filter((p) => p.li > 0);
  const targets = polys ? beads(polys, gatherers.length) : [];
  // pair each gatherer with a bead in a shuffled order, so neighbours on screen do not stay neighbours
  const order = gatherers.map((_, k) => k).sort((a, b) => rnd(a, 91) - rnd(b, 91));

  const parts = all.map(({ i, li }) => {
    const lay = LAYERS[li];
    const size = lerp(lay.size[0], lay.size[1], rnd(i, 3));
    const bx0 = -60 + halton(i, 2) * (W + 120);
    const bx = s === 1 ? bx0 : W - bx0;
    const by = -60 + halton(i, 3) * (H + 120);
    // own slow wander: whole turns per loop, so it closes
    const wx = (26 + 44 * rnd(i, 4)) * Math.sin(phi * (1 + Math.floor(rnd(i, 5) * 2)) + rnd(i, 6) * 6.28);
    const wy = (30 + 50 * rnd(i, 7)) * Math.cos(phi * (1 + Math.floor(rnd(i, 8) * 2)) + rnd(i, 9) * 6.28);
    const free = { x: bx + cam.x * lay.parallax + wx, y: by + cam.y * lay.parallax + wy };

    let g = 0;
    let target: Pt | null = null;
    const gi = gatherers.findIndex((p) => p.i === i);
    if (polys && gi >= 0) {
      const d = rnd(i, 11) * 0.05 * L;
      g = prog(f, gIn[0] + d, gIn[1] + d, E.inOut) * (1 - prog(f, gOut[0] + d, gOut[1] + d, E.inOut));
      const t = targets[order[gi]];
      target = { x: t.x + cam.x * 0.25, y: t.y + cam.y * 0.25 };
    }
    const x = target ? lerp(free.x, target.x, g) : free.x;
    const y = target ? lerp(free.y, target.y, g) : free.y;

    // each icon wipes itself off and draws itself again once per loop, outside the gather moment
    const h = (((f - (0.86 + rnd(i, 12) * 0.34) * L) % L) + L) % L; // frames since this icon's own "redraw" moment
    const undraw = prog(h, L - 22, L, E.in); // the 22 frames before the moment: wipe off
    const draw = h < L - 22 ? prog(h, 0, 30, E.inOut) : 1 - undraw;

    const rot = lerp((rnd(i, 13) - 0.5) * 36 + 7 * Math.sin(phi + i), 0, g);
    const sz = lerp(size, beadSize, g);
    // schema v2 (COLOUR-RULES L11): icon k takes colour k of the set
    const colour = v2 ? setAt(theme, i) : i % 5 === 2 ? palette.paper : i % 7 === 3 ? palette.accent2 : palette.accent;
    return { i, li, x, y, sz, rot, draw, g, colour, name: icons[i % icons.length], lay };
  });

  // thin lines between icons that are near each other (same or neighbouring layer)
  const links: { a: (typeof parts)[number]; b: (typeof parts)[number]; o: number }[] = [];
  for (let a = 0; a < parts.length; a++) {
    for (let b = a + 1; b < parts.length; b++) {
      const A = parts[a];
      const B = parts[b];
      if (Math.abs(A.li - B.li) > 1) continue;
      const reach = 250 + 40 * Math.min(A.li, B.li);
      const d = Math.hypot(A.x - B.x, A.y - B.y);
      const gap = (A.sz + B.sz) * 0.62;
      if (d > reach || d < gap + 16) continue;
      const o = (1 - d / reach) * Math.min(A.draw, B.draw) * (1 - Math.max(A.g, B.g)) * Math.min(A.lay.opacity, B.lay.opacity);
      if (o > 0.02) links.push({ a: A, b: B, o });
    }
  }

  // the outline draws itself through the gathered icons
  const shapeIn = prog(f, gIn[0] + 0.03 * L, gIn[1] + 0.05 * L, E.inOut);
  const shapeOut = prog(f, gOut[0], gOut[0] + 0.07 * L, E.in);
  const shapeO = shapeIn * (1 - shapeOut);

  const numFill = v2 ? numberOn(theme, inkG) : null;

  const renderLayer = (li: number) =>
    parts
      .filter((p) => p.li === li && p.draw > 0.001)
      .map((p) => {
        const blur = lerp(p.lay.blur, 0, p.g);
        return (
          <div
            key={p.i}
            style={{
              position: "absolute",
              left: p.x - p.sz / 2,
              top: p.y - p.sz / 2,
              width: p.sz,
              height: p.sz,
              opacity: lerp(p.lay.opacity, 1, p.g) * (0.86 + 0.14 * Math.sin(phi * 3 + p.i)),
              transform: `rotate(${p.rot}deg)`,
              filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
            }}
          >
            <Icon name={p.name} size={p.sz} draw={p.draw} colour={p.colour} width={lerp(p.lay.width, 3, p.g)} glow={li === 2 || p.g > 0.5} />
          </div>
        );
      });

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 85% 62% at ${50 + (cam.x / W) * 14}% ${50 + (cam.y / H) * 14}%, ${rgba(palette.accent, 0.13)}, ${rgba(palette.accent, 0)} 72%)` }} />
      {/* v2: large soft shapes in the lightest tint of every colour of the set drift behind the icons (one full turn per loop) */}
      {v2
        ? SET.map((c, k) => {
            const a = phi * (k % 2 ? -1 : 1) + (k * Math.PI * 2) / SET.length;
            const R = 520 + (k % 3) * 90;
            const bx = W / 2 + Math.cos(a) * (300 + (k % 2) * 120) + cam.x * 0.12;
            const by = H / 2 + Math.sin(a) * (620 - (k % 3) * 110) + cam.y * 0.12;
            return <div key={`d${k}`} style={{ position: "absolute", left: bx - R / 2, top: by - R / 2, width: R, height: R, borderRadius: k % 2 ? "50%" : "38% 62% 55% 45%", background: toneOf(theme, c, 0), opacity: lightInk ? 0.5 : 0.11, filter: "blur(60px)", transform: `rotate(${(a * 180) / Math.PI}deg)` }} />;
          })
        : null}

      <AbsoluteFill>{renderLayer(0)}</AbsoluteFill>

      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="l11hero" gradientUnits="userSpaceOnUse" x1={110} y1={350} x2={970} y2={1570}>
            {hero.map((c, k) => (
              <stop key={k} offset={k / (hero.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        </defs>
        {links.map((l, k) => {
          const d = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
          const ux = (l.b.x - l.a.x) / d;
          const uy = (l.b.y - l.a.y) / d;
          const ra = l.a.sz * 0.62;
          const rb = l.b.sz * 0.62;
          return (
            <g key={k} opacity={l.o}>
              <line x1={l.a.x + ux * ra} y1={l.a.y + uy * ra} x2={l.b.x - ux * rb} y2={l.b.y - uy * rb} stroke={palette.paperDim} strokeWidth={1.6} strokeLinecap="round" />
              <circle cx={l.a.x + ux * ra} cy={l.a.y + uy * ra} r={3.2} fill={v2 ? l.a.colour : palette.accent} />
              <circle cx={l.b.x - ux * rb} cy={l.b.y - uy * rb} r={3.2} fill={v2 ? l.b.colour : palette.accent} />
            </g>
          );
        })}
        {polys && shapeO > 0.001 ? (
          <g transform={`translate(${cam.x * 0.25} ${cam.y * 0.25})`} opacity={shapeO}>
            {[
              { w: 16, o: v2 ? 0.16 : 0.1, c: v2 ? "url(#l11hero)" : palette.accent },
              { w: 7, o: v2 ? 0.34 : 0.2, c: v2 ? "url(#l11hero)" : palette.accent },
              { w: 2.4, o: 0.85, c: palette.paper },
            ].map((st, si) =>
              polys.map((p, pi) => (
                <polyline
                  key={`${si}-${pi}`}
                  points={p.map((q) => `${q.x},${q.y}`).join(" ")}
                  fill="none"
                  stroke={st.c}
                  strokeOpacity={st.o}
                  strokeWidth={st.w}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1 - shapeIn}
                />
              )),
            )}
          </g>
        ) : null}
      </svg>

      <AbsoluteFill>{renderLayer(1)}</AbsoluteFill>
      <AbsoluteFill>{renderLayer(2)}</AbsoluteFill>

      {title.length ? (
        <>
          {/* a soft dark pool so any title stays readable */}
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 50% 24% at 50% 49%, ${rgba(palette.ink, 0.94)} 40%, ${rgba(palette.ink, 0)} 100%)` }} />
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center", marginTop: -40 }}>
              {kicker ? <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 40, letterSpacing: "0.4em", color: v2 ? colourOn(theme, inkG, 1, 4.5) : palette.accent, marginBottom: 30 }}>{kicker}</div> : null}
              {title.map((line, i) => (
                <div key={i} style={{ fontFamily: fonts.display, fontSize: v2 ? fitLine(line, fonts.display, i === title.length - 1 ? 120 : 220, W * 0.46) : i === title.length - 1 ? 120 : 220, lineHeight: v2 ? 1.06 : 1, whiteSpace: v2 ? "nowrap" : undefined, ...(i === title.length - 1 ? (v2 && numFill ? gradText(numFill, 100) : { color: v2 ? colourOn(theme, inkG, 0, 3) : palette.accent }) : { color: palette.paper }) }}>
                  {line}
                </div>
              ))}
            </div>
          </AbsoluteFill>
        </>
      ) : null}
      <Grain theme={theme} opacity={0.06} />
    </AbsoluteFill>
  );
};

export const L11IconParticles = timed(L11Clip, l11Timing);
