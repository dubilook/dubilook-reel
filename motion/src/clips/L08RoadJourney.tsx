import { colourOn, gradCss, gradStops, heroOf, isV2, readable, setAt, solidGround, textOn, toneOf } from "../shared/v2";
import { fitLine, fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import React, { useMemo } from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { getLength, getPointAtLength, getTangentAtLength } from "@remotion/paths";
import { BaseProps, H, RAIL_X, SAFE, W, mx } from "../shared/props";
import { E, Grain, mix, prog, rad, rgba, rnd } from "../shared/util";

// L8 · Road journey with step signs.
// Seen from above: a winding road, a car drives up it, and a sign stands up beside the road
// for every step as the car gets near.
// The road bends once per step and every sign stands in the open ground inside its own bend:
// its place is worked out from where the road really runs beside it, so a sign is never on the
// road, and it only stands up once it is clear of the heading box.

export type RoadStep = { name: string; icon: string };
export type L08Props = BaseProps & {
  heading: string;
  steps: RoadStep[];
  finish: string;
  /** the small word on every sign before its number ("STEP 2") */
  stepWord?: string;
  /** the line under the heading; "{n}" becomes the number of steps */
  stepsLine?: string;
  /** target length in frames; the drive stretches or shrinks to meet it (the car goes slower or faster) */
  frames?: number;
};

export const l08Defaults: Omit<L08Props, keyof BaseProps> = {
  heading: "BUYING OFF PLAN",
  finish: "KEYS IN HAND",
  stepWord: "STEP",
  stepsLine: "{n} steps, in order",
  steps: [
    { name: "CHOOSE", icon: "assets/icons3d/house.png" },
    { name: "RESERVE", icon: "assets/icons3d/coin.png" },
    { name: "SIGN THE SPA", icon: "assets/icons3d/memo.png" },
    { name: "REGISTER", icon: "assets/icons3d/building-classical.png" },
    { name: "HANDOVER", icon: "assets/icons3d/key.png" },
  ],
};

/** natural clock: 64 frames a step and 40 for start and finish (12 s for five steps). Works for 2 to 7 steps.
 *  Elastic: the whole drive between the heading and the finish line. */
const naturalOf = (n: number) => 40 + 64 * Math.max(1, n);
export const l08Timing = (p: Pick<L08Props, "steps" | "frames">): Timing => {
  const N = naturalOf(p.steps.length);
  const rtl = rtlOf(p);
  const q = p as Partial<L08Props>;
  return {
    natural: N,
    elastic: [[50, N - 70]],
    stretch: 1.9,
    squeeze: 0.6,
    // [harakat 09] the heading before the drive, every sign for the 64 frames the car needs to reach and pass it
    // (one sign replaces the other along the road: `inner`), the finish line from the moment it stands
    reads: [
      read([q.heading, (q.stepsLine ?? "").replace("{n}", String(p.steps.length))], 26, 70, { rtl }),
      ...p.steps.map((st, i) => read([st.name], 18 + 64 * i, 18 + 64 * (i + 1), { rtl, inner: true })),
      read([q.finish], N - 34, N - CUT_GUARD, { rtl }),
    ],
  };
};
export const l08Duration = durationOf(l08Timing);
export const l08Range = rangeOf(l08Timing);
export const L08_FRAMES = naturalOf(5);

const WORLD_TOP = -500;
// Instagram safe area [owner 8 Dec 2026]: the car drives at y 1200, a sign stands up 600 px ahead of it (its words are
// then below y 240), lights up before the car reaches it and lies down again before its words pass y 1500.
const CAR_Y = 1200;
const ROAD_W = 250;
const SHOULDER = 35;
const BEND = 342; // one bend every BEND * PI px of road, see bendY
const roadX = (y: number) => 540 + 225 * Math.sin(y / BEND + 0.8) + 22 * Math.sin(y / 170);
/** y of the k-th bend (where the road is furthest to one side) */
const bendY = (k: number) => BEND * (Math.PI / 2 - 0.8 + k * Math.PI);
const SIGN_W = 340;
/** the road is as long as the steps need: one bend a step, the first sign in the lowest bend */
const worldBottom = (n: number) => Math.round(bendY(n) + 764);

const Car: React.FC<{ body: string; glass: string; light: string; shade: string; tyre: string; tail: string; shadow: string }> = ({ body, glass, light, shade, tyre, tail, shadow }) => (
  // drawn nose up, 150 x 300
  <svg width={150} height={300} viewBox="0 0 150 300" style={{ overflow: "visible" }}>
    <defs>
      <linearGradient id="carBody" x1="0" x2="1">
        <stop offset="0" stopColor={shade} />
        <stop offset="0.22" stopColor={body} />
        <stop offset="0.78" stopColor={body} />
        <stop offset="1" stopColor={shade} />
      </linearGradient>
      <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor={light} stopOpacity="0.55" />
        <stop offset="1" stopColor={light} stopOpacity="0" />
      </linearGradient>
    </defs>
    {/* head light beams */}
    <path d="M30 18 L-22 -170 L74 -170 L64 18 Z" fill="url(#beam)" />
    <path d="M120 18 L172 -170 L76 -170 L86 18 Z" fill="url(#beam)" />
    {/* soft shadow */}
    <rect x="14" y="20" width="136" height="282" rx="46" fill={shadow} transform="translate(10 12)" />
    {/* wheels */}
    {[
      [6, 52],
      [128, 52],
      [6, 206],
      [128, 206],
    ].map(([x, y], i) => (
      <rect key={i} x={x} y={y} width="16" height="46" rx="6" fill={tyre} />
    ))}
    {/* body */}
    <path d="M38 6 Q75 -6 112 6 Q136 14 138 60 L140 240 Q138 286 112 294 Q75 302 38 294 Q12 286 10 240 L12 60 Q14 14 38 6 Z" fill="url(#carBody)" />
    {/* bonnet crease */}
    <path d="M40 22 Q75 12 110 22" stroke={shade} strokeWidth="3" fill="none" opacity="0.7" />
    {/* wind screen */}
    <path d="M28 96 Q75 70 122 96 L114 132 Q75 120 36 132 Z" fill={glass} />
    {/* roof */}
    <rect x="34" y="134" width="82" height="78" rx="12" fill={body} stroke={shade} strokeWidth="2" />
    {/* side windows */}
    <path d="M24 108 L32 136 L32 208 L24 226 Z" fill={glass} />
    <path d="M126 108 L118 136 L118 208 L126 226 Z" fill={glass} />
    {/* rear screen */}
    <path d="M36 214 Q75 224 114 214 L120 244 Q75 258 30 244 Z" fill={glass} />
    {/* mirrors */}
    <rect x="2" y="92" width="14" height="10" rx="4" fill={body} />
    <rect x="134" y="92" width="14" height="10" rx="4" fill={body} />
    {/* lamps */}
    <rect x="22" y="8" width="26" height="10" rx="5" fill={light} />
    <rect x="102" y="8" width="26" height="10" rx="5" fill={light} />
    <rect x="22" y="284" width="26" height="8" rx="4" fill={tail} />
    <rect x="102" y="284" width="26" height="8" rx="4" fill={tail} />
  </svg>
);

// the name of a step on its board (190 px wide, room for three lines): two lines when that keeps it at 40 px or more,
// otherwise three lines, never under 32 px
const nameFit = (name: string, family: string, rtl = false) => {
  // [harakat 08] Arabic lines are taller (marks above and below), so they get line height 1.14 and a lower ceiling:
  // the board has 140 px for the name under the step word
  // the words really have 180 px beside the icon; Arabic is fitted to 166 so a line never breaks one word later
  const w = rtl ? 166 : 190;
  const two = fitLines(name, family, rtl ? 54 : 58, w, 2, 700, 30, 0);
  if (two >= 40) return two;
  return Math.max(rtl ? 30 : 32, Math.min(rtl ? 40 : 46, fitLines(name, family, rtl ? 40 : 46, w, 3, 700, 30, 0)));
};
const L08Clip: React.FC<L08Props> = ({ theme, direction, heading, steps, finish, stepWord = "STEP", stepsLine = "{n} steps, in order" }) => {
  const { palette, fonts } = theme;
  const f = useCurrentFrame();

  const n = steps.length;
  const N = naturalOf(n);
  const WORLD_BOTTOM = worldBottom(n);
  const { d, len } = useMemo(() => {
    const pts: string[] = [];
    for (let y = WORLD_BOTTOM + 360; y >= WORLD_TOP; y -= 24) pts.push(`${pts.length ? "L" : "M"}${mx(roadX(y), direction).toFixed(1)} ${y}`);
    const path = pts.join(" ");
    return { d: path, len: getLength(path) };
  }, [direction, WORLD_BOTTOM]);

  // the car: starts gently, cruises, slows at the finish line
  const FINISH_Y = 320;
  const travel = prog(f, 6, N - 28, (t) => 0.72 * t + 0.28 * t * t * (3 - 2 * t));
  const l0 = 780;
  const l1 = len - (FINISH_Y - WORLD_TOP) - 40;
  const at = l0 + (l1 - l0) * Math.min(1, Math.max(0, travel));
  const p = getPointAtLength(d, at)!;
  const tan = getTangentAtLength(d, at)!;
  const angle = (Math.atan2(tan.y, tan.x) * 180) / Math.PI + 90;

  // camera: the car sits low in the frame so the road ahead is visible
  const camY = Math.max(WORLD_TOP + 260, Math.min(WORLD_BOTTOM - H, p.y - CAR_Y));
  const toScreen = (y: number) => y - camY;

  // signs: one per bend, in the open ground inside the bend
  const firstBend = n; // the lowest bend the car meets (see worldBottom)
  const signs = steps.map((st, i) => {
    const y = bendY(firstBend - i);
    // where does the road run beside the whole sign (board, posts, shadow)?
    let lo = Infinity;
    let hi = -Infinity;
    for (let yy = y - 330; yy <= y + 140; yy += 10) {
      const x = mx(roadX(yy), direction);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
    const edge = ROAD_W / 2 + SHOULDER + 26; // road, shoulder and a clear strip of ground
    const roomLeft = lo - edge - SAFE;
    const roomRight = RAIL_X - 12 - (hi + edge); // a sign on the right ends before the button rail of Instagram
    const onLeft = roomLeft > roomRight;
    // centred in the free ground on that side
    const x = onLeft ? SAFE + roomLeft / 2 : hi + edge + roomRight / 2;
    const dist = p.y - y; // positive while the car is still below the sign
    // stands up late enough to be below the heading box (the sign is then lower than 430 px on screen)
    const up = prog(600 - dist, 0, 260, E.back) * prog(f, 8 + i * 4, 28 + i * 4, E.out);
    // it lights up while the car is still coming, so it is read in the middle of the frame
    const passed = prog(250 - dist, 0, 240, E.out);
    // and lies down again behind the car, before its words reach y 1500
    const down = prog(-dist, 250, 370, E.in);
    return { ...st, x, y, up: up * (1 - down), down, passed, i, fits: Math.max(roomLeft, roomRight) >= SIGN_W, nameSize: nameFit(st.name, fonts.condensed, direction === "rtl") };
  });

  // schema v2 (COLOUR-RULES L08): the land is colour 0 and its shoulder the deep shade of it; every sign has its own
  // colour (signs start at colour 1, so no sign has the colour of the land), the tail light is colour 3, the finish
  // banner and the progress rail run through the hero gradient
  const v2 = isV2(theme);
  const land = v2 ? setAt(theme, 0) : palette.accent;
  // variety guard: the land is drawn as the theme's ground gradient (it starts from colour 0 where the theme has none),
  // so two themes that share a first colour (lab and stats are both orange) still give two different roads
  const landStops = v2 ? gradStops(theme, "ground") ?? [land] : [land];
  const landCss = landStops.length > 1 ? gradCss(landStops, 168) : land;
  const landG = { css: landCss, stops: landStops, isGradient: landStops.length > 1 };
  const shoulder = v2 ? toneOf(theme, land, 4) : palette.accentDeep;
  const speck = v2 ? toneOf(theme, land, 3) : palette.accentDeep;
  const signC = (i: number) => setAt(theme, i + 1);
  const hero = heroOf(theme);
  const heroG = { css: gradCss(hero, 100), stops: hero, isGradient: true };
  const inkG = solidGround(palette.ink);
  const headSize = fitLine(heading, fonts.display, 104, W - 2 * SAFE - 96);
  const finishSize = fitLine(finish, fonts.display, 124, W - 2 * SAFE - 96);

  const headIn = prog(f, 6, 26, E.outQuint) * (1 - prog(f, 70, 92, E.in));
  const finishIn = prog(f, N - 60, N - 34, E.outQuint);

  return (
    <AbsoluteFill style={{ background: landCss, direction, overflow: "hidden" }}>
      {/* ground texture: small marks that scroll with the world, so the speed can be felt */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 30 * n }, (_, k) => {
          const wy = WORLD_TOP + rnd(k, 1) * (WORLD_BOTTOM - WORLD_TOP);
          const sy = toScreen(wy);
          if (sy < -40 || sy > H + 40) return null;
          const x = rnd(k, 2) * W;
          if (Math.abs(x - mx(roadX(wy), direction)) < ROAD_W / 2 + 70) return null;
          const r = 4 + rnd(k, 3) * 10;
          return k % 3 === 0 ? (
            <circle key={k} cx={x} cy={sy} r={r} fill={v2 ? (k % 2 ? speck : readable(theme, setAt(theme, 1 + (k % 5)), landG, 1.5)) : palette.accentDeep} opacity={v2 ? 0.7 : 0.55} />
          ) : (
            <path key={k} d={`M${x - r} ${sy} L${x + r} ${sy} M${x} ${sy - r} L${x} ${sy + r}`} stroke={palette.ink} strokeWidth={3} opacity={0.22} />
          );
        })}
        <g transform={`translate(0 ${-camY})`}>
          {/* shoulder, tarmac, edge lines, centre dashes */}
          <path d={d} fill="none" stroke={shoulder} strokeWidth={ROAD_W + SHOULDER * 2} strokeLinecap="round" />
          <path d={d} fill="none" stroke={palette.ink} strokeWidth={ROAD_W} />
          <path d={d} fill="none" stroke={rgba(palette.paper, 0.22)} strokeWidth={ROAD_W - 26} />
          <path d={d} fill="none" stroke={palette.ink} strokeWidth={ROAD_W - 34} />
          <path d={d} fill="none" stroke={palette.paper} strokeWidth={8} strokeDasharray="70 80" opacity={0.9} />
          {/* finish line: a chequered band across the road */}
          {Array.from({ length: 2 }, (_, row) =>
            Array.from({ length: 8 }, (_, col) => {
              const x0 = mx(roadX(FINISH_Y), direction) - ROAD_W / 2 + 10 + col * ((ROAD_W - 20) / 8);
              return <rect key={`${row}-${col}`} x={x0} y={FINISH_Y + row * 30} width={(ROAD_W - 20) / 8} height={30} fill={(row + col) % 2 ? palette.paper : palette.ink} />;
            }),
          )}
        </g>
      </svg>

      {/* signs */}
      {signs.map((sg) => {
        const sy = toScreen(sg.y);
        if (sy < -420 || sy > H + 300 || sg.up <= 0) return null;
        const lit = sg.passed > 0;
        return (
          <div key={sg.i} style={{ position: "absolute", left: sg.x - 170, top: sy - 300, width: 340, height: 420, opacity: 1 - prog(sg.down, 0.7, 1, (x) => x) }}>
            {/* shadow on the ground */}
            <div style={{ position: "absolute", left: 60, top: 292, width: 240, height: 34, borderRadius: "50%", background: rgba(palette.ink, 0.3), filter: "blur(8px)", transform: `scaleX(${sg.up})` }} />
            {/* posts + board stand up from the ground */}
            <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 300px", transform: `scaleY(${sg.up}) rotate(${Math.sin(f / 9 + sg.i) * 1.2 + (lit ? Math.exp(-sg.passed * 5) * 0 : 0)}deg)` }}>
              <div style={{ position: "absolute", left: 96, top: 190, width: 10, height: 112, background: palette.ink }} />
              <div style={{ position: "absolute", left: 234, top: 190, width: 10, height: 112, background: palette.ink }} />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: 340,
                  height: 212,
                  background: lit ? (v2 ? signC(sg.i) : palette.ink) : palette.paper,
                  border: `7px solid ${palette.ink}`,
                  borderRadius: rad(theme, 22),
                  boxShadow: `0 16px 0 ${rgba(palette.ink, 0.25)}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "0 18px",
                  boxSizing: "border-box",
                  flexDirection: direction === "rtl" ? "row-reverse" : "row",
                }}
              >
                <Img src={staticFile(sg.icon)} style={{ width: 100, height: 100, transform: `scale(${1 + Math.max(0, 1 - Math.abs(sg.passed - 0.25) * 4) * 0.25})` }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 38, lineHeight: direction === "rtl" ? 1.15 : undefined, letterSpacing: "0.12em", color: v2 ? (lit ? textOn(theme, solidGround(signC(sg.i)), 4.5) : colourOn(theme, solidGround(palette.paper), sg.i + 1, 4.5)) : palette.accent, opacity: v2 && lit ? 0.82 : 1 }}>{stepWord} {sg.i + 1}</div>
                  <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: sg.nameSize, lineHeight: direction === "rtl" ? 1.14 : 1, color: lit ? (v2 ? textOn(theme, solidGround(signC(sg.i)), 4.5) : palette.paper) : palette.ink }}>{sg.name}</div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* the car */}
      <div style={{ position: "absolute", left: p.x - 75, top: toScreen(p.y) - 150, width: 150, height: 300, transform: `rotate(${angle}deg) scale(0.86)` }}>
        <Car body={palette.paper} glass={palette.ink} light={mix(palette.highlight, palette.accent, 0.12)} shade={mix(palette.paper, palette.ink, 0.28)} tyre={palette.shadow} tail={v2 ? setAt(theme, 3) : palette.accentDeep} shadow={rgba(palette.shadow, 0.28)} />
      </div>

      {/* heading at the start, a line at the finish */}
      <div style={{ position: "absolute", top: 250, left: 0, right: 0, textAlign: "center", opacity: headIn, transform: `translateY(${(1 - headIn) * -40}px)` }}>
        <div style={{ display: "inline-block", background: palette.ink, color: palette.paper, fontFamily: fonts.display, fontSize: headSize, lineHeight: 1, padding: "28px 48px 28px", borderRadius: rad(theme, 18) }}>
          {heading}
          <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 46, lineHeight: direction === "rtl" ? 1.25 : undefined, color: v2 ? colourOn(theme, inkG, 1, 4.5) : palette.accent, marginTop: 14 }}>{stepsLine.replace("{n}", String(steps.length))}</div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 250, left: 0, right: 0, textAlign: "center", opacity: finishIn, transform: `translateY(${(1 - finishIn) * -60}px)` }}>
        <div style={{ display: "inline-block", background: v2 ? heroG.css : palette.ink, color: v2 ? textOn(theme, heroG, 3) : palette.paper, fontFamily: fonts.display, fontSize: finishSize, lineHeight: 1, whiteSpace: "nowrap", padding: "30px 48px 24px", borderRadius: rad(theme, 18), boxShadow: v2 ? `0 0 0 8px ${palette.ink}` : undefined }}>{finish}</div>
      </div>
      {/* progress rail */}
      <div style={{ position: "absolute", bottom: 110, left: 90, right: 90, height: 10, background: rgba(palette.ink, 0.25), borderRadius: 5 }}>
        <div style={{ width: `${Math.min(1, travel) * 100}%`, height: "100%", background: v2 ? gradCss(hero, 90) : palette.ink, boxShadow: v2 ? `0 0 0 3px ${palette.ink}` : undefined, borderRadius: 5, marginLeft: direction === "rtl" ? "auto" : 0 }} />
      </div>
      <Grain theme={theme} opacity={0.08} />
    </AbsoluteFill>
  );
};

export const L08RoadJourney = timed(L08Clip, l08Timing);
