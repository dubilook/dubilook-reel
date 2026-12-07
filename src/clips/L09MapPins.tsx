import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { E, Grain, lerp, prog, rgba, rnd } from "../shared/util";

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

export const L09_FRAMES = 366;

// map space is 1000 x 1000. One affine transform tilts it; the same maths places the pins.
const TILT = 0.64;
const project = (x: number, y: number, rotDeg: number, cx: number, cy: number, scale: number) => {
  const a = (rotDeg * Math.PI) / 180;
  const dx = (x - 500) * scale;
  const dy = (y - 500) * scale;
  return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + (dx * Math.sin(a) + dy * Math.cos(a)) * TILT };
};

const bounce = (t: number) => {
  // 0..1, lands at ~0.42 then two smaller bounces
  if (t < 0.42) return (t / 0.42) ** 2;
  if (t < 0.72) return 1 - 0.3 * (1 - ((t - 0.57) / 0.15) ** 2);
  if (t < 0.9) return 1 - 0.1 * (1 - ((t - 0.81) / 0.09) ** 2);
  return 1;
};

const MapArt: React.FC<{ palette: BaseProps["palette"]; highlight: number }> = ({ palette, highlight }) => {
  const road = "#ffffff";
  const casing = "#cfc9bf";
  const land = "#f1ede6";
  const block = "#e3ded5";
  const water = "#bdb7ad";
  return (
    <svg width={1000} height={1000} viewBox="0 0 1000 1000">
      <defs>
        <clipPath id="mapClip">
          <rect x="0" y="0" width="1000" height="1000" rx="46" />
        </clipPath>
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
        <path d="M-40 610 C 160 560, 250 690, 420 640 S 640 420, 760 470 S 930 620, 1060 560" fill="none" stroke="#d8d3ca" strokeWidth="60" strokeLinecap="round" />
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
          stroke={palette.accent}
          strokeWidth="12"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - highlight}
          strokeLinecap="round"
        />
      </g>
      <rect x="3" y="3" width="994" height="994" rx="44" fill="none" stroke="#ffffff" strokeWidth="6" />
    </svg>
  );
};

export const L09MapPins: React.FC<L09Props> = ({ palette, fonts, direction, heading, pins, chosen, pinImage, coordinates, city }) => {
  const f = useCurrentFrame();
  const s = dirSign(direction);

  // map: lands flat on the table with a quarter turn, keeps turning very slowly
  const mapIn = prog(f, 0, 34, E.outQuint);
  const rot = s * (lerp(-70, -27, mapIn) + f * 0.035);
  const mapScale = lerp(0.5, 0.94, mapIn);
  const CXm = W / 2;
  const CYm = 1210;

  // dive into the chosen pin
  const DIVE0 = 214;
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

  return (
    <AbsoluteFill style={{ backgroundColor: palette.paper, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 50% at 50% 55%, #ffffff, ${rgba(palette.paper, 0)} 75%)` }} />
      {!tilePhase || tileIn < 1 ? (
        <AbsoluteFill style={{ transform: viewTransform, transformOrigin: `${target.x}px ${target.y}px`, opacity: 1 - prog(f, DIVE0 + 22, DIVE0 + 34) }}>
          {/* ground shadow + paper thickness */}
          <div style={{ position: "absolute", left: 0, top: 0, width: 1000, height: 1000, transformOrigin: "0 0", transform: `translate(0px, 70px) ${cssMatrix}`, background: rgba(palette.ink, 0.3), borderRadius: 46, filter: "blur(34px)", opacity: mapIn }} />
          {[26, 20, 14, 8].map((dy, i) => (
            <div key={i} style={{ position: "absolute", left: 0, top: 0, width: 1000, height: 1000, transformOrigin: "0 0", transform: `translate(0px, ${dy}px) ${cssMatrix}`, background: i % 2 ? "#cfc8bc" : "#b9b1a4", borderRadius: 46, opacity: mapIn }} />
          ))}
          <div style={{ position: "absolute", left: 0, top: 0, width: 1000, height: 1000, transformOrigin: "0 0", transform: cssMatrix, opacity: Math.min(1, mapIn * 2) }}>
            <div style={{ transform: s === 1 ? undefined : "scaleX(-1)", width: 1000, height: 1000 }}>
              <MapArt palette={palette} highlight={prog(f, 30, 80, E.inOut)} />
            </div>
            {/* landing rings, drawn in the plane of the map */}
            {pins.map((p, i) => {
              const t0 = 46 + i * 24;
              const land = t0 + 14;
              const ring = prog(f, land, land + 26, E.out);
              const hold = i === chosen ? prog(f, 150, 170) : 0;
              const loop = ((f - 150) % 40) / 40;
              const px = s === 1 ? p.x : 1000 - p.x;
              return (
                <React.Fragment key={i}>
                  <div style={{ position: "absolute", left: px - 26, top: p.y - 26, width: 52, height: 52, borderRadius: "50%", background: rgba(palette.ink, 0.28), filter: "blur(5px)", transform: `scale(${prog(f, t0, land, E.in)})` }} />
                  {ring > 0 && ring < 1 ? (
                    <div style={{ position: "absolute", left: px - 120 * ring, top: p.y - 120 * ring, width: 240 * ring, height: 240 * ring, borderRadius: "50%", border: `8px solid ${palette.accent}`, opacity: 1 - ring }} />
                  ) : null}
                  {hold > 0 ? (
                    <div style={{ position: "absolute", left: px - 160 * loop, top: p.y - 160 * loop, width: 320 * loop, height: 320 * loop, borderRadius: "50%", border: `10px solid ${palette.accent}`, opacity: (1 - loop) * hold }} />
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
              const dim = isChosen ? 1 : 1 - prog(f, 150, 170) * 0.65;
              const size = 190 * (isChosen ? 1 + prog(f, 150, 172, E.back) * 0.3 : 1);
              const labelIn = prog(f, t0 + 20, t0 + 34, E.back);
              if (!visible) return null;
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
                    <div
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: size,
                        height: size * 0.6,
                        background: palette.accent,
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
                      left: p.sp.x - 200,
                      width: 400,
                      top: p.sp.y - size * 0.93 - 78,
                      textAlign: "center",
                      opacity: labelIn * dim,
                      transform: `translateY(${(1 - labelIn) * 24}px) scale(${labelIn})`,
                    }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        background: isChosen && f > 150 ? palette.accent : palette.ink,
                        color: isChosen && f > 150 ? palette.ink : palette.paper,
                        fontFamily: fonts.condensed,
                        fontWeight: 700,
                        fontSize: 40,
                        letterSpacing: "0.06em",
                        padding: "8px 20px 10px",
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

      <div style={{ position: "absolute", top: 190, left: 84, right: 84, opacity: headIn, transform: `translateY(${(1 - headIn) * -30}px)` }}>
        <div style={{ fontFamily: fonts.display, fontSize: 132, lineHeight: 1.02, color: palette.ink }}>{heading}</div>
        <div style={{ width: 150, height: 10, background: palette.accent, marginTop: 26 }} />
      </div>

      {/* the dark takes over */}
      <AbsoluteFill style={{ backgroundColor: palette.ink, opacity: dark }} />

      {tilePhase ? (
        <>
          {/* glow behind the tile */}
          <div style={{ position: "absolute", left: W / 2 - 520, top: TY + TILE / 2 - 520, width: 1040, height: 1040, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(palette.accent, 0.42)}, ${rgba(palette.accent, 0)} 62%)`, opacity: tileIn, transform: `scale(${0.9 + Math.sin(f / 12) * 0.05})` }} />
          <div
            style={{
              position: "absolute",
              left: TX,
              top: TY,
              width: TILE,
              height: TILE,
              borderRadius: 130,
              overflow: "hidden",
              background: `linear-gradient(150deg, #26262a 0%, #111113 55%, #09090a 100%)`,
              boxShadow: `0 50px 90px rgba(0,0,0,0.6), inset 0 2px 0 rgba(255,255,255,0.22), inset 0 0 0 2px rgba(255,255,255,0.08)`,
              transform: `scale(${lerp(0.5, 1, tileIn)}) rotate(${(1 - tileIn) * -8 * s}deg)`,
              opacity: Math.min(1, tileIn * 1.6),
            }}
          >
            <svg width={TILE} height={TILE} style={{ position: "absolute", inset: 0, transform: s === 1 ? undefined : "scaleX(-1)" }}>
              <g transform={`rotate(-24 ${TILE / 2} ${TILE / 2})`}>
                {Array.from({ length: 13 }, (_, k) => (
                  <line key={`a${k}`} x1={-200} y1={-120 + k * 82} x2={TILE + 200} y2={-120 + k * 82} stroke="#ffffff" strokeWidth={k % 3 === 0 ? 10 : 4} opacity={k % 3 === 0 ? 0.1 : 0.07} />
                ))}
                {Array.from({ length: 12 }, (_, k) => (
                  <line key={`b${k}`} x1={-140 + k * 96} y1={-200} x2={-140 + k * 96} y2={TILE + 200} stroke="#ffffff" strokeWidth={k % 4 === 0 ? 10 : 4} opacity={k % 4 === 0 ? 0.1 : 0.07} />
                ))}
                {/* light streaks running along the streets */}
                {[
                  { y: -120 + 3 * 82, t0: 0, len: 260, dir: 1 },
                  { y: -120 + 6 * 82, t0: 26, len: 340, dir: -1 },
                  { y: -120 + 9 * 82, t0: 52, len: 220, dir: 1 },
                ].map((st, k) => {
                  const u = ((f - (DIVE0 + 50) - st.t0 + 400) % 78) / 78;
                  const x = st.dir === 1 ? -300 + u * (TILE + 700) : TILE + 300 - u * (TILE + 700);
                  return <line key={`s${k}`} x1={x} y1={st.y} x2={x + st.len} y2={st.y} stroke={palette.accent} strokeWidth={7} strokeLinecap="round" opacity={0.9 * tileIn} style={{ filter: `drop-shadow(0 0 10px ${palette.accent})` }} />;
                })}
                {[{ x: -140 + 4 * 96, t0: 14 }, { x: -140 + 8 * 96, t0: 44 }].map((st, k) => {
                  const u = ((f - (DIVE0 + 50) - st.t0 + 400) % 90) / 90;
                  const y = -300 + u * (TILE + 700);
                  return <line key={`v${k}`} x1={st.x} y1={y} x2={st.x} y2={y + 240} stroke={palette.paper} strokeWidth={5} strokeLinecap="round" opacity={0.55 * tileIn} />;
                })}
              </g>
            </svg>
            {/* the glowing pin */}
            <div style={{ position: "absolute", left: TILE * 0.6 - 150, top: TILE * 0.36 - 150, width: 300, height: 300, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(palette.accent, 0.55)}, ${rgba(palette.accent, 0)} 66%)`, transform: `scale(${0.7 + pinPulse * 0.8})`, opacity: 1 - pinPulse }} />
            <div style={{ position: "absolute", left: TILE * 0.6 - 60, top: TILE * 0.36 - 60, width: 120, height: 120, borderRadius: "50%", border: `5px solid ${palette.accent}`, transform: `scale(${0.4 + pinPulse * 1.6})`, opacity: 1 - pinPulse }} />
            <div style={{ position: "absolute", left: TILE * 0.6 - 26, top: TILE * 0.36 - 26, width: 52, height: 52, borderRadius: "50%", background: palette.accent, boxShadow: `0 0 40px 12px ${rgba(palette.accent, 0.7)}, inset 0 0 0 10px #ffd9c2` }} />
            {/* glass sheen and the darker foot for the text */}
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0) 48%, rgba(0,0,0,0.78) 100%)" }} />
            <div style={{ position: "absolute", left: -100, top: -260, width: 900, height: 420, background: "linear-gradient(180deg, rgba(255,255,255,0.13), rgba(255,255,255,0))", transform: "rotate(-14deg)" }} />
            <div style={{ position: "absolute", left: 64, right: 64, bottom: 62, textAlign: s === 1 ? "left" : "right" }}>
              <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 76, lineHeight: 1, letterSpacing: "0.05em", color: palette.paper, opacity: prog(f, DIVE0 + 54, DIVE0 + 70), transform: `translateY(${(1 - prog(f, DIVE0 + 54, DIVE0 + 74, E.outQuint)) * 30}px)` }}>
                {pins[chosen].name}
              </div>
              <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 38, marginTop: 14, color: palette.paperDim, direction: "ltr", opacity: prog(f, DIVE0 + 64, DIVE0 + 80) }}>{coordinates}</div>
            </div>
          </div>
          <div style={{ position: "absolute", top: TY + TILE + 90, left: 0, right: 0, textAlign: "center", opacity: prog(f, DIVE0 + 70, DIVE0 + 90) }}>
            <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 68, letterSpacing: `${lerp(0.6, 0.3, prog(f, DIVE0 + 70, DIVE0 + 100, E.outQuint))}em`, color: palette.accent }}>{city}</div>
          </div>
        </>
      ) : null}
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
