import React, { useMemo } from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { getLength, getPointAtLength, getTangentAtLength } from "@remotion/paths";
import { BaseProps, H, W, mx } from "../shared/props";
import { E, Grain, prog, rgba, rnd } from "../shared/util";

// L8 · Road journey with step signs.
// Seen from above: a winding road, a car drives up it, and a sign stands up beside the road
// for every step as the car gets near.

export type RoadStep = { name: string; icon: string };
export type L08Props = BaseProps & {
  heading: string;
  steps: RoadStep[];
  finish: string;
};

export const l08Defaults: Omit<L08Props, keyof BaseProps> = {
  heading: "BUYING OFF PLAN",
  finish: "KEYS IN HAND",
  steps: [
    { name: "CHOOSE", icon: "assets/icons3d/house.png" },
    { name: "RESERVE", icon: "assets/icons3d/coin.png" },
    { name: "SIGN THE SPA", icon: "assets/icons3d/memo.png" },
    { name: "REGISTER", icon: "assets/icons3d/building-classical.png" },
    { name: "HANDOVER", icon: "assets/icons3d/key.png" },
  ],
};

export const L08_FRAMES = 360;

const WORLD_TOP = -500;
const WORLD_BOTTOM = 6400;
const ROAD_W = 250;
const roadX = (y: number) => 540 + 215 * Math.sin(y / 470 + 0.8) + 45 * Math.sin(y / 190);

const Car: React.FC<{ body: string; glass: string; light: string; shade: string }> = ({ body, glass, light, shade }) => (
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
    <rect x="14" y="20" width="136" height="282" rx="46" fill="rgba(0,0,0,0.28)" transform="translate(10 12)" />
    {/* wheels */}
    {[
      [6, 52],
      [128, 52],
      [6, 206],
      [128, 206],
    ].map(([x, y], i) => (
      <rect key={i} x={x} y={y} width="16" height="46" rx="6" fill="#111" />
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
    <rect x="22" y="284" width="26" height="8" rx="4" fill="#d5291a" />
    <rect x="102" y="284" width="26" height="8" rx="4" fill="#d5291a" />
  </svg>
);

export const L08RoadJourney: React.FC<L08Props> = ({ palette, fonts, direction, heading, steps, finish }) => {
  const f = useCurrentFrame();

  const { d, len } = useMemo(() => {
    const pts: string[] = [];
    for (let y = WORLD_BOTTOM + 360; y >= WORLD_TOP; y -= 24) pts.push(`${pts.length ? "L" : "M"}${mx(roadX(y), direction).toFixed(1)} ${y}`);
    const path = pts.join(" ");
    return { d: path, len: getLength(path) };
  }, [direction]);

  // the car: starts gently, cruises, slows at the finish line
  const FINISH_Y = 320;
  const travel = prog(f, 6, 332, (t) => 0.72 * t + 0.28 * t * t * (3 - 2 * t));
  const l0 = 780;
  const l1 = len - (FINISH_Y - WORLD_TOP) - 40;
  const at = l0 + (l1 - l0) * Math.min(1, Math.max(0, travel));
  const p = getPointAtLength(d, at)!;
  const tan = getTangentAtLength(d, at)!;
  const angle = (Math.atan2(tan.y, tan.x) * 180) / Math.PI + 90;

  // camera: the car sits low in the frame so the road ahead is visible
  const camY = Math.max(WORLD_TOP + 260, Math.min(WORLD_BOTTOM - H, p.y - 1330));
  const toScreen = (y: number) => y - camY;

  // signs: evenly along the way, on the outside of the bend
  const signs = steps.map((st, i) => {
    const y = WORLD_BOTTOM - 1150 - i * ((WORLD_BOTTOM - 1150 - 950) / (steps.length - 1));
    const rx = mx(roadX(y), direction);
    const left = rx > W / 2;
    const x = left ? Math.max(184, rx - 380) : Math.min(W - 184, rx + 380);
    const dist = p.y - y; // positive while the car is still below the sign
    const up = prog(980 - dist, 0, 300, E.back);
    const passed = prog(-dist, 0, 240, E.out);
    return { ...st, x, y, up, passed, i, rx };
  });

  const headIn = prog(f, 6, 26, E.outQuint) * (1 - prog(f, 70, 92, E.in));
  const finishIn = prog(f, 300, 326, E.outQuint);

  return (
    <AbsoluteFill style={{ backgroundColor: palette.accent, direction, overflow: "hidden" }}>
      {/* ground texture: small marks that scroll with the world, so the speed can be felt */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 150 }, (_, k) => {
          const wy = WORLD_TOP + rnd(k, 1) * (WORLD_BOTTOM - WORLD_TOP);
          const sy = toScreen(wy);
          if (sy < -40 || sy > H + 40) return null;
          const x = rnd(k, 2) * W;
          if (Math.abs(x - mx(roadX(wy), direction)) < ROAD_W / 2 + 70) return null;
          const r = 4 + rnd(k, 3) * 10;
          return k % 3 === 0 ? (
            <circle key={k} cx={x} cy={sy} r={r} fill={palette.accentDeep} opacity={0.55} />
          ) : (
            <path key={k} d={`M${x - r} ${sy} L${x + r} ${sy} M${x} ${sy - r} L${x} ${sy + r}`} stroke={palette.ink} strokeWidth={3} opacity={0.22} />
          );
        })}
        <g transform={`translate(0 ${-camY})`}>
          {/* shoulder, tarmac, edge lines, centre dashes */}
          <path d={d} fill="none" stroke={palette.accentDeep} strokeWidth={ROAD_W + 70} strokeLinecap="round" />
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
          <div key={sg.i} style={{ position: "absolute", left: sg.x - 170, top: sy - 300, width: 340, height: 420 }}>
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
                  background: lit ? palette.ink : palette.paper,
                  border: `7px solid ${palette.ink}`,
                  borderRadius: 22,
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
                  <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 38, letterSpacing: "0.12em", color: palette.accent }}>STEP {sg.i + 1}</div>
                  <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: sg.name.length > 9 ? 40 : sg.name.length > 6 ? 46 : 58, lineHeight: 1, color: lit ? palette.paper : palette.ink }}>{sg.name}</div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* the car */}
      <div style={{ position: "absolute", left: p.x - 75, top: toScreen(p.y) - 150, width: 150, height: 300, transform: `rotate(${angle}deg) scale(0.86)` }}>
        <Car body={palette.paper} glass={palette.ink} light="#fff3d6" shade="#b9b4aa" />
      </div>

      {/* heading at the start, a line at the finish */}
      <div style={{ position: "absolute", top: 170, left: 0, right: 0, textAlign: "center", opacity: headIn, transform: `translateY(${(1 - headIn) * -40}px)` }}>
        <div style={{ display: "inline-block", background: palette.ink, color: palette.paper, fontFamily: fonts.display, fontSize: 104, lineHeight: 1, padding: "30px 48px 30px", borderRadius: 18 }}>
          {heading}
          <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 46, color: palette.accent, marginTop: 14 }}>{steps.length} steps, in order</div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 1440, left: 0, right: 0, textAlign: "center", opacity: finishIn, transform: `translateY(${(1 - finishIn) * 60}px)` }}>
        <div style={{ display: "inline-block", background: palette.ink, color: palette.paper, fontFamily: fonts.display, fontSize: 124, lineHeight: 1, padding: "30px 48px 24px", borderRadius: 18 }}>{finish}</div>
      </div>
      {/* progress rail */}
      <div style={{ position: "absolute", bottom: 110, left: 90, right: 90, height: 10, background: rgba(palette.ink, 0.25), borderRadius: 5 }}>
        <div style={{ width: `${Math.min(1, travel) * 100}%`, height: "100%", background: palette.ink, borderRadius: 5, marginLeft: direction === "rtl" ? "auto" : 0 }} />
      </div>
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};
