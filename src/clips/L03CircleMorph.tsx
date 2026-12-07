import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { E, Grain, clamp, lerp, prog } from "../shared/util";

// L3 · Pulsing circle morph.
// One circle carries the whole clip: it pulses, swallows the ground, becomes the frame
// of a number, then the frame of a photo, then shrinks to a dot. Thin rings breathe around it.

export type L03Props = BaseProps & {
  kicker: string;
  figure: number;
  figureSuffix: string;
  figureLabel: string;
  photo: string;
  place: string;
  placeLine: string;
  closing: string;
};

export const l03Defaults: Omit<L03Props, keyof BaseProps> = {
  kicker: "OFF PLAN",
  figure: 72,
  figureSuffix: "%",
  figureLabel: "of sales this quarter were off plan",
  photo: "assets/photos/marina.jpg",
  place: "DUBAI MARINA",
  placeLine: "where most of that demand sits",
  closing: "ONE AREA. ONE NUMBER.",
};

export const L03_FRAMES = 360;

const Plus: React.FC<{ x: number; y: number; size?: number; colour: string; rot?: number; o?: number }> = ({ x, y, size = 44, colour, rot = 0, o = 1 }) => (
  <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, transform: `rotate(${rot}deg)`, opacity: o }}>
    <div style={{ position: "absolute", left: size / 2 - 2, top: 0, width: 4, height: size, background: colour }} />
    <div style={{ position: "absolute", top: size / 2 - 2, left: 0, height: 4, width: size, background: colour }} />
  </div>
);

export const L03CircleMorph: React.FC<L03Props> = ({ palette, fonts, direction, kicker, figure, figureSuffix, figureLabel, photo, place, placeLine, closing }) => {
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const CX = W / 2;

  // --- the master circle: radius, centre, colour over time ---------------------------
  // A 0..64     small dark disc pulsing on the accent ground
  // A>B 56..80  it swallows the ground (the ground becomes dark)
  // B 80..168   a light disc rises and frames the number
  // C 168..250  the same disc becomes a photo frame, a dashed orbit turns around it
  // D 250..336  it shrinks to a dot, one ripple flips the ground, the dot settles
  const pulse = Math.sin(f / 5.2) * 0.5 + 0.5;

  // disc 1 (dark, phase A)
  const d1grow = prog(f, 56, 82, E.expoInOut);
  const d1r = lerp(250 + pulse * 26, 1500, d1grow) * prog(f, 0, 14, E.back);
  const groundDark = f >= 80;

  // disc 2 (light, phases B..D)
  const rise = prog(f, 78, 104, E.outQuint);
  const toPhoto = prog(f, 168, 196, E.inOut);
  const shrink = prog(f, 250, 274, E.expoInOut);
  const regrow = prog(f, 292, 316, E.back);
  const breathe = 1 + Math.sin(f / 9) * 0.012;
  const d2r = lerp(lerp(lerp(lerp(120, 400, rise), 470, toPhoto) * breathe, 16, shrink), 330, regrow);
  const d2y = lerp(lerp(lerp(2300, 860, rise), 800, toPhoto), 820, shrink);

  // ripple that flips the ground back to the accent at the end
  const flip = prog(f, 276, 304, E.expoInOut);
  const dotOut = 0;

  // number
  const count = Math.round(interpolate(f, [100, 140], [0, figure], { ...clamp, easing: E.outQuint }));
  const numIn = prog(f, 98, 112, E.out);
  const numOut = prog(f, 164, 176, E.in);
  const photoIn = prog(f, 174, 198, E.out);
  const photoOut = prog(f, 248, 258, E.in);

  // rings around disc 2
  const ringsOn = rise * (1 - shrink);
  const rings = [0, 1, 2].map((i) => {
    const ph = f / 26 + i * 0.33;
    const k = ph - Math.floor(ph); // 0..1 travelling outwards
    return { r: d2r + 26 + k * 190, w: 7 * (1 - k) + 1, o: (1 - k) * 0.85 * ringsOn * (1 - toPhoto) };
  });
  const orbit = toPhoto * (1 - shrink);
  const orbitR = d2r + 54;
  const orbitA = (f / 60) * Math.PI * 2 * s;

  const textDark = groundDark && flip < 0.5;

  return (
    <AbsoluteFill style={{ backgroundColor: groundDark ? palette.ink : palette.accent, overflow: "hidden" }}>
      {/* phase A: rings breathing out of the small disc */}
      {!groundDark
        ? [0, 1, 2, 3].map((i) => {
            const ph = f / 22 + i * 0.25;
            const k = ph - Math.floor(ph);
            const r = 250 + k * 600;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: CX - r,
                  top: 900 - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: "50%",
                  border: `${8 * (1 - k) + 1}px solid ${palette.ink}`,
                  opacity: (1 - k) * 0.6 * prog(f, 6, 20) * (1 - d1grow),
                }}
              />
            );
          })
        : null}
      {!groundDark ? (
        <div
          style={{
            position: "absolute",
            left: CX - d1r,
            top: 900 - d1r,
            width: d1r * 2,
            height: d1r * 2,
            borderRadius: "50%",
            background: palette.ink,
          }}
        />
      ) : null}
      {!groundDark ? (
        <AbsoluteFill style={{ alignItems: "center", opacity: prog(f, 10, 22) * (1 - prog(f, 52, 60)) }}>
          <div
            style={{
              marginTop: 900 - 56,
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: 96,
              letterSpacing: "0.14em",
              color: palette.paper,
              transform: `scale(${1 + pulse * 0.04})`,
            }}
          >
            {kicker}
          </div>
        </AbsoluteFill>
      ) : null}
      {!groundDark ? <Plus x={CX + s * 330} y={500} colour={palette.ink} rot={f * 1.2} o={prog(f, 14, 26) * (1 - d1grow)} /> : null}
      {!groundDark ? <Plus x={CX - s * 360} y={1260} size={30} colour={palette.ink} rot={-f * 0.9} o={prog(f, 20, 32) * (1 - d1grow)} /> : null}

      {/* phases B..D on the dark ground */}
      {groundDark ? (
        <>
          {/* the accent ground coming back as one big ripple from the dot */}
          <div
            style={{
              position: "absolute",
              left: CX - flip * 1500,
              top: d2y - flip * 1500,
              width: flip * 3000,
              height: flip * 3000,
              borderRadius: "50%",
              background: palette.accent,
            }}
          />
          {/* closing rings: the opening gesture again, on the accent ground */}
          {regrow > 0
            ? [0, 1, 2].map((i) => {
                const ph = f / 24 + i * 0.33;
                const k = ph - Math.floor(ph);
                const r = 330 + k * 420;
                return (
                  <div
                    key={i}
                    style={{ position: "absolute", left: CX - r, top: d2y - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `${8 * (1 - k) + 1}px solid ${palette.ink}`, opacity: (1 - k) * 0.55 * regrow }}
                  />
                );
              })
            : null}
          {/* breathing rings */}
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            {rings.map((r, i) => (
              <circle key={i} cx={CX} cy={d2y} r={r.r} fill="none" stroke={palette.accent} strokeWidth={r.w} opacity={r.o} />
            ))}
            {/* a big quiet arc, half out of frame, for depth */}
            <circle cx={CX - s * 420} cy={1860} r={620 + Math.sin(f / 14) * 16} fill="none" stroke={palette.paper} strokeWidth={3} opacity={0.12 * ringsOn} />
            {/* the dashed orbit of the photo phase */}
            <circle
              cx={CX}
              cy={d2y}
              r={orbitR}
              fill="none"
              stroke={palette.accent}
              strokeWidth={5}
              strokeDasharray="2 22"
              strokeLinecap="round"
              opacity={orbit}
              transform={`rotate(${(f * 0.5 * s) % 360} ${CX} ${d2y})`}
            />
            <circle
              cx={CX}
              cy={d2y}
              r={orbitR}
              fill="none"
              stroke={palette.accent}
              strokeWidth={7}
              strokeDasharray={`${orbitR * 1.3} ${orbitR * 6}`}
              strokeLinecap="round"
              opacity={orbit}
              transform={`rotate(${((orbitA * 180) / Math.PI - 70) % 360} ${CX} ${d2y})`}
            />
            <circle cx={CX + Math.cos(orbitA) * orbitR} cy={d2y + Math.sin(orbitA) * orbitR} r={15} fill={palette.paper} opacity={orbit} />
          </svg>

          {/* the disc itself: number frame, then photo frame, then dot */}
          <div
            style={{
              position: "absolute",
              left: CX - d2r,
              top: d2y - d2r,
              width: d2r * 2,
              height: d2r * 2,
              borderRadius: "50%",
              background: flip > 0.02 ? palette.ink : palette.paper,
              overflow: "hidden",
              opacity: 1 - dotOut,
              transform: `scale(${1 + (flip > 0 && flip < 1 ? Math.sin(flip * Math.PI) * 0.8 : 0)})`,
            }}
          >
            {photoIn > 0 && photoOut < 1 ? (
              <Img
                src={staticFile(photo)}
                style={{
                  position: "absolute",
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  filter: "grayscale(1) contrast(1.15)",
                  opacity: photoIn * (1 - photoOut),
                  transform: `scale(${1.25 - 0.17 * prog(f, 174, 256, E.out)}) translateX(${s * lerp(-3, 3, prog(f, 174, 256, E.inOut))}%)`,
                }}
              />
            ) : null}
            {/* a thin accent wash so the photo sits in the palette */}
            <div style={{ position: "absolute", inset: 0, background: palette.accent, mixBlendMode: "multiply", opacity: 0.28 * photoIn * (1 - photoOut) }} />
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: prog(f, 300, 314) }}>
              <div style={{ fontFamily: fonts.display, fontSize: 270, lineHeight: 1, color: palette.paper, display: "flex", alignItems: "flex-start", direction: "ltr" }}>
                {figure}
                <span style={{ fontSize: 124, marginTop: 28, color: palette.accent }}>{figureSuffix}</span>
              </div>
            </AbsoluteFill>
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: numIn * (1 - numOut) }}>
              <div style={{ fontFamily: fonts.display, fontSize: 330, lineHeight: 1, color: palette.ink, display: "flex", alignItems: "flex-start", direction: "ltr" }}>
                {count}
                <span style={{ fontSize: 150, marginTop: 34, color: palette.accent }}>{figureSuffix}</span>
              </div>
            </AbsoluteFill>
          </div>

          {/* text under the disc */}
          <div style={{ position: "absolute", left: 90, right: 90, top: 1380, textAlign: "center", opacity: prog(f, 112, 126) * (1 - numOut) }}>
            <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: 60, lineHeight: 1.2, color: palette.paper, transform: `translateY(${(1 - prog(f, 112, 130, E.outQuint)) * 40}px)` }}>
              {figureLabel}
            </div>
          </div>
          <div style={{ position: "absolute", left: 60, right: 60, top: 1400, textAlign: "center", opacity: prog(f, 192, 206) * (1 - prog(f, 244, 254)) }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: 150,
                lineHeight: 1,
                color: palette.paper,
                letterSpacing: `${lerp(0.2, 0.01, prog(f, 192, 216, E.outQuint))}em`,
              }}
            >
              {place}
            </div>
            <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 52, marginTop: 28, color: palette.accent }}>{placeLine}</div>
          </div>
          <div style={{ position: "absolute", left: 60, right: 60, top: 1270, textAlign: "center", opacity: prog(f, 306, 320) * (1 - dotOut) }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: 128,
                lineHeight: 1.05,
                color: palette.ink,
                transform: `translateY(${(1 - prog(f, 306, 326, E.outQuint)) * 50}px)`,
              }}
            >
              {closing}
            </div>
          </div>
          <Plus x={CX + s * 400} y={420} colour={textDark ? palette.accent : palette.ink} rot={f * 1.1} o={ringsOn * 0.9} />
          <Plus x={CX - s * 410} y={1180} size={28} colour={textDark ? palette.paper : palette.ink} rot={-f} o={ringsOn * 0.7} />
        </>
      ) : null}
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};
