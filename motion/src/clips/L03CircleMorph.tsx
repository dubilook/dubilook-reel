import { colourOn, gradCss, gradStops, gradText, heroOf, isLight, isV2, numberOn, readable, setAt, solidGround, textOn } from "../shared/v2";
import { fitLine, fitLines, lineCount } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { Digits, widestDigits } from "../shared/Digits";
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, H, RAIL_X, W, dirSign } from "../shared/props";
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
  /** target length in frames; the four holds (label, number, place, closing line) stretch or shrink to meet it */
  frames?: number;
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
/** natural clock 12 s. Elastic: the label on the pulsing disc, the number once it has counted, the place on the photo, the closing line. */
/** [harakat 09] Reading: the word on the disc, the figure with its line (from the moment the count has finished),
 *  the place on the photo, the closing line. */
export const l03Timing = (p: Partial<Pick<L03Props, "kicker" | "figure" | "figureSuffix" | "figureLabel" | "place" | "placeLine" | "closing">> & { frames?: number }): Timing => {
  const rtl = rtlOf(p);
  return {
    natural: L03_FRAMES,
    elastic: [[24, 50], [142, 162], [218, 244], [330, 360]],
    stretch: 3.2,
    squeeze: 0.45,
    reads: [
      read([p.kicker], 22, 52, { rtl }),
      read([`${p.figure ?? ""}${p.figureSuffix ?? ""}`, p.figureLabel], 140, 164, { rtl, figure: true }),
      read([p.place, p.placeLine], 216, 244, { rtl }),
      read([p.closing], 326, L03_FRAMES - CUT_GUARD, { rtl }),
    ],
  };
};
export const l03Duration = durationOf(l03Timing);
export const l03Range = rangeOf(l03Timing);

// A small quiet companion for the empty corners: three tiny dots on a slowly turning arc.
// (It replaces the little cross marks, which the owner did not like.)
const Dots: React.FC<{ x: number; y: number; size?: number; colour: string; rot?: number; o?: number }> = ({ x, y, size = 44, colour, rot = 0, o = 1 }) => (
  <div style={{ position: "absolute", left: x - size, top: y - size, width: size * 2, height: size * 2, transform: `rotate(${rot}deg)`, opacity: o }}>
    {[0, 1, 2].map((i) => {
      const a = (i * 34 * Math.PI) / 180;
      const d = size * 0.3 - i * size * 0.07;
      return <div key={i} style={{ position: "absolute", left: size + Math.cos(a) * size - d / 2, top: size + Math.sin(a) * size - d / 2, width: d, height: d, borderRadius: "50%", background: colour, opacity: 1 - i * 0.28 }} />;
    })}
  </div>
);

const L03Clip: React.FC<L03Props> = ({ theme, direction, kicker, figure, figureSuffix, figureLabel, photo, place, placeLine, closing }) => {
  const { palette, fonts } = theme;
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
  const d2r = lerp(lerp(lerp(lerp(120, 400, rise), 440, toPhoto) * breathe, 16, shrink), 330, regrow);
  const d2y = lerp(lerp(lerp(2300, 860, rise), 800, toPhoto), 820, shrink);

  // ripple that flips the ground back to the accent at the end
  const flip = prog(f, 276, 304, E.expoInOut);
  const dotOut = 0;

  // number
  // [harakat 08] a figure with decimals ("56.5") counts with the same decimals, so its width never jumps at the end
  const decimals = Math.min(2, (String(figure).split(".")[1] ?? "").length);
  const count = interpolate(f, [100, 140], [0, figure], { ...clamp, easing: E.outQuint }).toFixed(decimals);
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

  // schema v2 (COLOUR-RULES L03): the colour ground is colour 0, every ring its own colour, the disc carries the
  // ground gradient with the figure in the number fill, the photo disc gets a rim in the hero gradient
  const v2 = isV2(theme);
  const A = v2 ? setAt(theme, 0) : palette.accent;
  const AG = solidGround(A);
  const inkG = solidGround(palette.ink);
  const onA = v2 ? textOn(theme, AG, 3) : palette.ink;
  const ringOnA = (i: number) => {
    if (!v2) return palette.ink;
    const c = setAt(theme, i + 1);
    return readable(theme, c, AG, 1.6);
  };
  const ringOnInk = (i: number) => (v2 ? setAt(theme, i) : palette.accent);
  const ringK = v2 ? (isLight(palette.ink) ? 1 : 0.55 / 0.85) : 1;
  const hero = heroOf(theme);
  const discStops = v2 ? gradStops(theme, "ground") : null;
  const discG = discStops ? { css: gradCss(discStops, 140), stops: discStops, isGradient: true } : solidGround(palette.paper);
  const numFill = v2 ? numberOn(theme, discG) : null;
  const numC = v2 ? textOn(theme, discG, 3) : palette.ink;
  const sufC = v2 ? colourOn(theme, discG, 1, 3, [numC]) : palette.accent;
  const endFill = v2 ? numberOn(theme, inkG) : null;
  const endSuf = v2 ? colourOn(theme, inkG, 3, 3) : palette.accent;
  const lineC = v2 ? colourOn(theme, inkG, 1, 4.5) : palette.accent;
  const figSize = Math.min(330, fitLine(widestDigits(`${figure}${figureSuffix}`, fonts.display), fonts.display, 330, 400 * 2 - 150) * 1.18);
  // Instagram safe area: every line under the disc stays left of the button rail (x 930) and above y 1500,
  // so the lines are centred in a column of 780 px and sized to end in time
  const SIDE = W - RAIL_X;
  const COL = W - 2 * SIDE;
  const labelSize = fitLines(figureLabel, fonts.text, 60, COL, 2, 700, 40);
  // the place opens with wide tracking that closes to 0.01em: it is fitted at 0.03em so it never reaches the rail on the way
  const placeSize = fitLine(place, fonts.display, 104, COL - 12, 400, 0.03);
  const placeLineSize = fitLine(placeLine, fonts.text, 46, COL, 600);
  // [harakat 08] the word on the pulsing disc stays inside it (the disc is 530 px wide): one line when short, two when
  // a real kicker is long («البنية التحتية والمطارات»). Tracking is 0.14em for Latin and none for Arabic.
  const KICKER_W = 450;
  const kTrack = direction === "rtl" ? 0 : 0.14;
  const kickerSize = fitLines(kicker, fonts.condensed, 96, KICKER_W, 2, 700, 44, kTrack);
  const kickerLines = lineCount(kicker, fonts.condensed, kickerSize, KICKER_W, 700, kTrack).lines;
  const closingSize = fitLines(closing, fonts.display, 112, COL, 2, 400, 60);

  return (
    <AbsoluteFill style={{ backgroundColor: groundDark ? palette.ink : A, overflow: "hidden", direction }}>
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
                  border: `${8 * (1 - k) + 1}px solid ${ringOnA(i)}`,
                  opacity: (1 - k) * (v2 ? 0.9 : 0.6) * prog(f, 6, 20) * (1 - d1grow),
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
              marginTop: 900 - (kickerLines * kickerSize * 1.16) / 2,
              width: KICKER_W,
              textAlign: "center",
              lineHeight: 1.16,
              fontFamily: fonts.condensed,
              fontWeight: 700,
              fontSize: kickerSize,
              letterSpacing: "0.14em",
              color: palette.paper,
              transform: `scale(${1 + pulse * 0.04})`,
            }}
          >
            {kicker}
          </div>
        </AbsoluteFill>
      ) : null}
      {!groundDark ? <Dots x={CX + s * 330} y={500} colour={v2 ? ringOnA(1) : palette.ink} rot={f * 0.5} o={prog(f, 14, 26) * (1 - d1grow)} /> : null}
      {!groundDark ? <Dots x={CX - s * 360} y={1260} size={30} colour={v2 ? ringOnA(3) : palette.ink} rot={-f * 0.4} o={prog(f, 20, 32) * (1 - d1grow)} /> : null}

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
              background: A,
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
                    style={{ position: "absolute", left: CX - r, top: d2y - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `${8 * (1 - k) + 1}px solid ${ringOnA(i + 2)}`, opacity: (1 - k) * (v2 ? 0.9 : 0.55) * regrow }}
                  />
                );
              })
            : null}
          {/* breathing rings */}
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            <defs>
              <linearGradient id="l03hero" gradientUnits="userSpaceOnUse" x1={CX - 520} y1={d2y - 520} x2={CX + 520} y2={d2y + 520}>
                {hero.map((c, k) => (
                  <stop key={k} offset={k / (hero.length - 1)} stopColor={c} />
                ))}
              </linearGradient>
            </defs>
            {rings.map((r, i) => (
              <circle key={i} cx={CX} cy={d2y} r={r.r} fill="none" stroke={ringOnInk(i)} strokeWidth={r.w} opacity={r.o * ringK} />
            ))}
            {/* a big quiet arc, half out of frame, for depth */}
            <circle cx={CX - s * 420} cy={1860} r={620 + Math.sin(f / 14) * 16} fill="none" stroke={palette.paper} strokeWidth={3} opacity={0.12 * ringsOn} />
            {/* the dashed orbit of the photo phase */}
            <circle
              cx={CX}
              cy={d2y}
              r={orbitR}
              fill="none"
              stroke={v2 ? "url(#l03hero)" : palette.accent}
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
              stroke={v2 ? "url(#l03hero)" : palette.accent}
              strokeWidth={7}
              strokeDasharray={`${orbitR * 1.3} ${orbitR * 6}`}
              strokeLinecap="round"
              opacity={orbit}
              transform={`rotate(${((orbitA * 180) / Math.PI - 70) % 360} ${CX} ${d2y})`}
            />
            <circle cx={CX + Math.cos(orbitA) * orbitR} cy={d2y + Math.sin(orbitA) * orbitR} r={15} fill={palette.paper} opacity={orbit} />
          </svg>

          {/* v2: a rim in the hero gradient around the photo disc, turning slowly */}
          {v2 && orbit > 0 ? (
            <div style={{ position: "absolute", left: CX - d2r - 10, top: d2y - d2r - 10, width: d2r * 2 + 20, height: d2r * 2 + 20, borderRadius: "50%", background: `conic-gradient(from ${f * 1.2 * s}deg, ${[...hero, hero[0]].join(", ")})`, opacity: orbit }} />
          ) : null}
          {/* the disc itself: number frame, then photo frame, then dot */}
          <div
            style={{
              position: "absolute",
              left: CX - d2r,
              top: d2y - d2r,
              width: d2r * 2,
              height: d2r * 2,
              borderRadius: "50%",
              background: flip > 0.02 ? palette.ink : discG.css,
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
            <div style={{ position: "absolute", inset: 0, background: v2 ? gradCss(hero, 140) : palette.accent, mixBlendMode: "multiply", opacity: (v2 ? 0.36 : 0.28) * photoIn * (1 - photoOut) }} />
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: prog(f, 300, 314) }}>
              <div style={{ fontFamily: fonts.display, fontSize: (figSize * 270) / 330, lineHeight: 1, color: palette.paper, display: "flex", alignItems: "flex-start", direction: "ltr" }}>
                {endFill ? <span style={gradText(endFill, 100)}><Digits text={figure} family={fonts.display} /></span> : <Digits text={figure} family={fonts.display} />}
                <span style={{ fontSize: (figSize * 124) / 330, marginTop: (figSize * 28) / 330, color: endSuf }}>{figureSuffix}</span>
              </div>
            </AbsoluteFill>
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: numIn * (1 - numOut) }}>
              <div style={{ fontFamily: fonts.display, fontSize: figSize, lineHeight: 1, color: numC, display: "flex", alignItems: "flex-start", direction: "ltr" }}>
                {numFill ? <span style={gradText(numFill, 100)}><Digits text={count} family={fonts.display} /></span> : <Digits text={count} family={fonts.display} />}
                <span style={{ fontSize: (figSize * 150) / 330, marginTop: (figSize * 34) / 330, color: sufC }}>{figureSuffix}</span>
              </div>
            </AbsoluteFill>
          </div>

          {/* text under the disc */}
          <div style={{ position: "absolute", left: SIDE, right: SIDE, top: 1340, textAlign: "center", opacity: prog(f, 112, 126) * (1 - numOut) }}>
            <div style={{ fontFamily: fonts.text, fontWeight: 700, fontSize: labelSize, lineHeight: 1.2, color: palette.paper, transform: `translateY(${(1 - prog(f, 112, 130, E.outQuint)) * 40}px)` }}>
              {figureLabel}
            </div>
          </div>
          <div style={{ position: "absolute", left: SIDE, right: SIDE, top: 1300, textAlign: "center", opacity: prog(f, 192, 206) * (1 - prog(f, 244, 254)) }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: placeSize,
                lineHeight: 1,
                whiteSpace: "nowrap",
                color: palette.paper,
                letterSpacing: `${lerp(0.08, 0.01, prog(f, 192, 216, E.outQuint))}em`,
                marginRight: `${-lerp(0.12, 0.01, prog(f, 192, 216, E.outQuint))}em`,
              }}
            >
              {place}
            </div>
            <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: placeLineSize, whiteSpace: "nowrap", marginTop: 20, color: lineC }}>{placeLine}</div>
          </div>
          <div style={{ position: "absolute", left: SIDE, right: SIDE, top: 1230, textAlign: "center", opacity: prog(f, 306, 320) * (1 - dotOut) }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: closingSize,
                lineHeight: 1.05,
                color: onA,
                transform: `translateY(${(1 - prog(f, 306, 326, E.outQuint)) * 50}px)`,
              }}
            >
              {closing}
            </div>
          </div>
          <Dots x={CX + s * 400} y={420} colour={textDark ? (v2 ? setAt(theme, 2) : palette.accent) : onA} rot={f * 0.5} o={ringsOn * 0.9} />
          <Dots x={CX - s * 410} y={1180} size={28} colour={textDark ? (v2 ? setAt(theme, 4) : palette.paper) : onA} rot={-f * 0.4} o={ringsOn * 0.7} />
        </>
      ) : null}
      <Grain theme={theme} opacity={0.08} />
    </AbsoluteFill>
  );
};

export const L03CircleMorph = timed(L03Clip, l03Timing);
