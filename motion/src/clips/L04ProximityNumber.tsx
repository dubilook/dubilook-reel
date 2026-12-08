import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { colourOn, conicCss, gradCss, gradText, heroOf, isV2, numberOn, readableStops, setAt, setOf, solidGround } from "../shared/v2";
import { emWidth, fitLine, fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { BaseProps, H, RAIL_X, SAFE, W, dirSign } from "../shared/props";
import { E, Grain, Vignette, prog, rnd } from "../shared/util";

// L4 · Proximity number.
// The figure is built of horizontal lines. A dot travels through it and the lines near the dot
// spread apart, break and change colour, then heal behind it. Under the figure a scale waits:
// the dot ends its trip on the scale, exactly at the figure's value, so the number is also read
// as a position between a low and a high.

export type L04Props = BaseProps & {
  figure: string;
  unit: string;
  label: string;
  /** the scale under the figure: the dot parks on it at the figure's value */
  scaleMin: number;
  scaleMax: number;
  scaleSuffix: string;
  /** optional technical read out at the top (name + dot position). Off by default. */
  hud: boolean;
  note: string;
  /** target length in frames; the trip of the dot and the last hold stretch or shrink to meet it */
  frames?: number;
};

export const l04Defaults: Omit<L04Props, keyof BaseProps> = {
  figure: "7.2",
  unit: "% RENTAL YIELD",
  label: "JVC, studio, sample average",
  scaleMin: 0,
  scaleMax: 10,
  scaleSuffix: "%",
  hud: false,
  note: "PROXIMITY",
};

export const L04_FRAMES = 306;
/** natural clock 10.2 s. Elastic: the trip of the dot through the figure, and the hold once it has parked on the scale. */
/** [harakat 09] Reading: the figure, its unit and its line all stand from frame 62 to the end. */
export const l04Timing = (p: Partial<Pick<L04Props, "figure" | "unit" | "label">> & { frames?: number }): Timing => ({
  natural: L04_FRAMES,
  elastic: [[62, 238], [284, 306]],
  stretch: 2.4,
  squeeze: 0.5,
  reads: [read([p.figure, p.unit, p.label], 62, L04_FRAMES - CUT_GUARD, { rtl: rtlOf(p), figure: true })],
});
export const l04Duration = durationOf(l04Timing);
export const l04Range = rangeOf(l04Timing);

type Span = { y: number; x0: number; x1: number };
const ROW = 15; // distance between lines
const THICK = 7.5;
const SEG = 30; // a line is drawn in short segments so it can break locally
const RADIUS = 270;

// the figure stands in this band of the frame (its real ink, measured): under the top of the Instagram safe area,
// above its own name. The size is the largest that fits the band in width and in height.
const ZONE_TOP = 258;
const ZONE_BOTTOM = 906;
const buildSpans = (text: string, font: string, ink: string): Span[] => {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  // the largest size that keeps the safe margin on both sides, from the real width of the glyphs
  g.font = `200px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const m200 = g.measureText(text);
  const inkH200 = Math.max(1, m200.actualBoundingBoxAscent + m200.actualBoundingBoxDescent);
  const size = Math.min(900, ((W - 2 * SAFE - 24) / Math.max(1, m200.width)) * 200, ((ZONE_BOTTOM - ZONE_TOP) / inkH200) * 200);
  g.fillStyle = ink;
  g.font = `${size}px ${font}`;
  const m = g.measureText(text);
  const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  // the ink is centred in the band
  const top = Math.round(ZONE_TOP + (ZONE_BOTTOM - ZONE_TOP - inkH) / 2);
  const bottom = Math.round(top + inkH);
  g.fillText(text, W / 2, top + m.actualBoundingBoxAscent);
  const spans: Span[] = [];
  for (let y = top; y <= bottom; y += ROW) {
    const row = g.getImageData(0, y, W, 1).data;
    let start = -1;
    for (let x = 0; x < W; x++) {
      const on = row[x * 4 + 3] > 110;
      if (on && start < 0) start = x;
      if ((!on || x === W - 1) && start >= 0) {
        if (x - start > 6) spans.push({ y, x0: start, x1: x });
        start = -1;
      }
    }
  }
  return spans;
};

const L04Clip: React.FC<L04Props> = ({ theme, direction, figure, unit, label, scaleMin, scaleMax, scaleSuffix, hud, note }) => {
  const { palette, fonts } = theme;
  const frame = useCurrentFrame();
  const s = dirSign(direction);
  const ref = useRef<HTMLCanvasElement>(null);
  const [spans, setSpans] = useState<Span[] | null>(null);
  const [handle] = useState(() => delayRender("L04 glyph rows"));
  // Instagram safe area [owner 8 Dec 2026]: the figure, its name, the scale and its numbers all sit between y 240 and
  // y 1500, and the scale ends before the button rail (x 930). Only the hairlines of the ground run on below.
  const CY = (ZONE_TOP + ZONE_BOTTOM) / 2;
  // the scale
  const GX0 = 250;
  const GX1 = W - 250;
  const GY = 1390;
  // "1,240.5" and "12,480": the comma groups thousands. "7,2": the comma is the decimal mark.
  const value = parseFloat(/,\d{3}(\D|$)/.test(figure) ? figure.replace(/,/g, "") : figure.replace(",", "."));
  const share = Math.max(0, Math.min(1, ((Number.isFinite(value) ? value : scaleMin) - scaleMin) / (scaleMax - scaleMin || 1)));
  const markX0 = GX0 + (GX1 - GX0) * share; // in LTR space

  // the clip is only mounted once the faces of its theme are loaded (see `themed` in Root), so the glyphs can be read now
  useEffect(() => {
    const fam = fonts.display.includes('"') || fonts.display.includes(",") ? fonts.display : `"${fonts.display}"`;
    setSpans(buildSpans(figure, fam, palette.paper));
    continueRender(handle);
  }, [figure, fonts.display, palette.paper, handle]);

  // schema v2 (COLOUR-RULES L04): the lines of the figure carry the hero gradient from left to right, every row
  // shifted a little so the gradient walks down the digit; near the dot the broken pieces take the colours of the set
  const v2 = isV2(theme);
  const inkG = solidGround(palette.ink);
  const SET = setOf(theme);
  const heroLine = v2 ? readableStops(theme, heroOf(theme), inkG, 3) : null;
  const dotC = v2 ? setAt(theme, 0) : palette.accent;

  // the dot: enters, crosses the figure three times on different heights, parks under it
  const travel = prog(frame, 44, 252, E.inOut);
  const park = prog(frame, 246, 276, E.inOut);
  const pathX = W / 2 - 400 * Math.cos(travel * Math.PI * 3);
  const pathY = CY + 300 * Math.sin(travel * Math.PI * 2 * 1.25 + 3.6);
  const dx0 = pathX + (markX0 - pathX) * park;
  const dy0 = pathY + (GY - pathY) * park;
  const dotX = s === 1 ? dx0 : W - dx0;
  const dotY = dy0;
  const dotOn = prog(frame, 40, 50) ;
  const power = dotOn * (1 - park); // how strongly the dot disturbs the lines

  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !spans) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, W, H);

    // the quiet field: one hairline on every row across the frame
    const fieldIn = prog(frame, 0, 26, E.out);
    g.lineCap = "butt";
    const top = spans[0]?.y ?? 0;
    const bottom = spans[spans.length - 1]?.y ?? 0;
    for (let y = top - ROW * 8; y <= bottom + ROW * 8; y += ROW) {
      const d = Math.abs(y - dotY);
      const near = Math.max(0, 1 - d / RADIUS) * power;
      g.strokeStyle = palette.paper;
      g.globalAlpha = (0.1 + near * 0.14) * fieldIn;
      g.lineWidth = 1.5;
      g.beginPath();
      const len = W * fieldIn;
      g.moveTo(s === 1 ? 0 : W, y);
      g.lineTo(s === 1 ? len : W - len, y);
      g.stroke();
    }

    // v2: one gradient per row, mirrored at both ends so the shift from row to row never shows a jump
    const fx0 = spans.reduce((a, sp) => Math.min(a, sp.x0), W);
    const fx1 = spans.reduce((a, sp) => Math.max(a, sp.x1), 0);
    const fw = Math.max(1, fx1 - fx0);
    const rowFill = (row: number): string | CanvasGradient => {
      if (!heroLine) return palette.paper;
      const shift = ((row * 0.045 + frame * 0.004) % 2) * fw;
      const gr = g.createLinearGradient(fx0 - shift - fw * 2, 0, fx0 - shift + fw * 4, 0);
      const cyc = [...heroLine, ...[...heroLine].reverse().slice(1, -1)];
      const n = cyc.length * 3;
      for (let q = 0; q <= n; q++) gr.addColorStop(q / n, cyc[q % cyc.length]);
      return gr;
    };

    // the figure: thick lines, drawn on row by row, disturbed near the dot
    let rowIndex = -1;
    let lastY = -1;
    for (let k = 0; k < spans.length; k++) {
      const sp = spans[k];
      if (sp.y !== lastY) {
        rowIndex++;
        lastY = sp.y;
      }
      // draw-on: every row wipes in from the start side, rows staggered
      const reveal = prog(frame, 8 + rowIndex * 0.55, 30 + rowIndex * 0.55, E.outQuint);
      if (reveal <= 0) continue;
      const a = s === 1 ? sp.x0 : sp.x0 + (sp.x1 - sp.x0) * (1 - reveal);
      const b = s === 1 ? sp.x0 + (sp.x1 - sp.x0) * reveal : sp.x1;
      for (let x = a; x < b; x += SEG) {
        const x2 = Math.min(b, x + SEG);
        const mxp = (x + x2) / 2;
        const ddx = mxp - dotX;
        const ddy = sp.y - dotY;
        const dist = Math.hypot(ddx, ddy);
        let inf = Math.max(0, 1 - dist / RADIUS);
        inf = inf * inf * (3 - 2 * inf) * power;
        const seed = k * 97 + Math.round(x);
        const tick = Math.floor(frame / 2);
        let ox = 0;
        let oy = 0;
        let w = THICK;
        let len = 1;
        let colour: string | CanvasGradient = rowFill(rowIndex);
        let alpha = 1;
        if (inf > 0.002) {
          const ux = ddx / (dist || 1);
          const uy = ddy / (dist || 1);
          // spread: pushed away from the dot, mostly sideways, the rows open like a fan
          // the whole row slides sideways (each row its own way), plus a push away from the dot
          const rowDir = rnd(rowIndex, Math.floor(frame / 5)) > 0.5 ? 1 : -1;
          ox = rowDir * inf * 130 * (0.4 + rnd(rowIndex, 11)) + ux * inf * 70 + (rnd(seed, tick) - 0.5) * inf * 46;
          oy = uy * inf * 58;
          // break: some segments shorten or drop out, some thicken
          const r1 = rnd(seed, tick, 3);
          if (r1 < inf * 0.1) alpha = 0;
          len = 1 - inf * 0.45 * rnd(seed, tick, 5);
          w = THICK * (1 + inf * (rnd(seed, 9) > 0.5 ? 0.9 : -0.45));
          if (rnd(rowIndex, 7) < inf * 1.5 && rnd(seed, tick, 7) < 0.8) colour = v2 ? SET[Math.floor(rnd(seed, 21) * SET.length) % SET.length] : palette.accent;
        }
        if (alpha === 0) continue;
        const cx = (x + x2) / 2 + ox;
        const half = ((x2 - x) / 2) * len + 0.6;
        g.globalAlpha = alpha;
        g.fillStyle = colour;
        g.fillRect(cx - half, sp.y + oy - w / 2, half * 2, w);
      }
    }
    g.globalAlpha = 1;

    // the ground below the safe area keeps the same hairlines, fading out, so the foot of the frame is not empty
    for (let y = 1560, q = 0; y < H; y += ROW, q++) {
      g.strokeStyle = palette.paper;
      g.globalAlpha = 0.12 * fieldIn * Math.max(0, 1 - q / 26);
      g.lineWidth = 1.5;
      g.beginPath();
      const len = W * fieldIn;
      g.moveTo(s === 1 ? 0 : W, y);
      g.lineTo(s === 1 ? len : W - len, y);
      g.stroke();
    }
    g.globalAlpha = 1;

    // the dot, with a short trail and a soft glow
    if (dotOn > 0) {
      for (let i = 6; i >= 1; i--) {
        const tf = frame - i * 1.2;
        const tr = prog(tf, 44, 252, E.inOut);
        const tx0 = W / 2 - 400 * Math.cos(tr * Math.PI * 3);
        const ty = CY + 300 * Math.sin(tr * Math.PI * 2 * 1.25 + 3.6);
        g.globalAlpha = 0.09 * (7 - i) * dotOn * (1 - park);
        g.fillStyle = v2 ? SET[i % SET.length] : palette.accent;
        g.beginPath();
        g.arc(s === 1 ? tx0 : W - tx0, ty, 22 - i * 2.2, 0, Math.PI * 2);
        g.fill();
      }
      if (!v2) {
        const glow = g.createRadialGradient(dotX, dotY, 0, dotX, dotY, 150);
        glow.addColorStop(0, palette.accent + "66");
        glow.addColorStop(1, palette.accent + "00");
        g.globalAlpha = dotOn;
        g.fillStyle = glow;
        g.fillRect(dotX - 150, dotY - 150, 300, 300);
      }
      g.globalAlpha = dotOn;
      g.fillStyle = v2 ? palette.paper : palette.accent;
      g.beginPath();
      g.arc(dotX, dotY, 24 * (1 + Math.sin(frame / 4) * 0.06), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
  }, [frame, spans, palette, s, dotX, dotY, dotOn, power, park, v2]);

  const unitIn = prog(frame, 26, 50, E.outQuint);
  const labelIn = prog(frame, 36, 58, E.outQuint);
  const landed = prog(frame, 262, 282, E.outQuint);
  const noteIn = prog(frame, 10, 30);
  const TICKS = 21;
  const markX = s === 1 ? markX0 : W - markX0;
  const flagSize = fitLine(`${figure}${scaleSuffix}`, fonts.display, 84, 196);
  // [harakat 08] the label sits below y 1150, so it must end before the button rail (x 930) on both sides of the
  // centre. One line when that keeps it at 40 px or more, otherwise two balanced lines; it never reaches the flag.
  const LABEL_W = 2 * (RAIL_X - W / 2) - 24;
  const oneLine = fitLine(label, fonts.text, 50, LABEL_W, 600);
  const labelTwo = oneLine < 40;
  const labelSize = labelTwo ? fitLines(label, fonts.text, 46, LABEL_W, 2, 600, 34, 0) : oneLine;
  const rtl = direction === "rtl";
  // the bounds of the figure itself (it is drawn on the canvas), for the safe area audit
  const ink = spans && spans.length ? { l: Math.min(...spans.map((sp) => sp.x0)), r: Math.max(...spans.map((sp) => sp.x1)), t: spans[0].y, b: spans[spans.length - 1].y } : null;
  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction }}>
      {/* v2: the glow of the dot runs through the whole set (never one colour); it sits under the lines */}
      {v2 && dotOn > 0 ? (
        <div style={{ position: "absolute", left: dotX - 230, top: dotY - 230, width: 460, height: 460, borderRadius: "50%", background: conicCss(theme, frame * 2.4), filter: "blur(70px)", WebkitMaskImage: "radial-gradient(circle, #000 30%, transparent 70%)", opacity: 0.78 * dotOn }} />
      ) : null}
      <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />
      {ink ? <div data-audit-rect={`figure ${figure}`} style={{ position: "absolute", left: ink.l, top: ink.t, width: ink.r - ink.l, height: ink.b - ink.t, pointerEvents: "none" }} /> : null}
      {hud ? (
        <div
          style={{
            position: "absolute",
            top: 250,
            left: SAFE + 20,
            right: SAFE + 20,
            display: "flex",
            justifyContent: "space-between",
            fontFamily: fonts.condensed,
            fontWeight: 600,
            fontSize: 40,
            letterSpacing: "0.22em",
            color: palette.paperDim,
            opacity: noteIn,
          }}
        >
          <span>{note}</span>
          <span style={{ color: v2 ? colourOn(theme, inkG, 1, 4.5) : palette.accent, direction: "ltr" }}>
            x {String(Math.round(dotX)).padStart(4, "0")} · y {String(Math.round(dotY)).padStart(4, "0")}
          </span>
        </div>
      ) : null}

      {/* what the figure is: there from the start, so the lower half is never empty */}
      <div style={{ position: "absolute", top: 960, left: SAFE, right: SAFE, textAlign: "center" }}>
        <div
          style={{
            fontFamily: fonts.condensed,
            fontWeight: 700,
            fontSize: v2 ? Math.min(104, (W - 2 * SAFE) / (emWidth(unit, fonts.condensed, 700) + unit.length * 0.14)) : 104,
            whiteSpace: v2 ? "nowrap" : undefined,
            letterSpacing: `${0.34 - 0.2 * unitIn}em`,
            lineHeight: rtl ? 1.25 : undefined,
            color: palette.paper,
            opacity: unitIn,
          }}
        >
          {unit}
        </div>
        <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: labelSize, lineHeight: 1.22, width: LABEL_W, margin: `${rtl ? 8 : 22}px auto 0`, whiteSpace: labelTwo ? undefined : "nowrap", textWrap: "balance" as any, color: palette.paperDim, opacity: labelIn, transform: `translateY(${(1 - labelIn) * 24}px)` }}>
          {label}
        </div>
      </div>

      {/* the scale: ticks draw on one by one, the travelled part fills when the dot lands */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="l04hero" gradientUnits="userSpaceOnUse" x1={s === 1 ? GX0 : W - GX0} y1={0} x2={s === 1 ? GX1 : W - GX1} y2={0}>
            {heroOf(theme).map((c, k, a) => (
              <stop key={k} offset={k / (a.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        </defs>
        {Array.from({ length: TICKS }, (_, k) => {
          const x0 = GX0 + ((GX1 - GX0) * k) / (TICKS - 1);
          const x = s === 1 ? x0 : W - x0;
          const up = prog(frame, 40 + k * 1.6, 54 + k * 1.6, E.outQuint);
          const major = k % 5 === 0;
          const passed = x0 <= markX0 + 1;
          const h = (major ? 54 : 30) * up;
          return <line key={k} x1={x} x2={x} y1={GY + 44} y2={GY + 44 + h} stroke={passed && landed > 0.5 ? (v2 ? SET[Math.floor(k / 5) % SET.length] : palette.accent) : v2 ? palette.paperDim : palette.paper} strokeWidth={major ? 5 : 3} opacity={v2 && passed && landed > 0.5 ? 1 : major ? 0.9 : 0.45} />;
        })}
        <line x1={s === 1 ? GX0 : W - GX0} x2={s === 1 ? GX0 + (GX1 - GX0) * prog(frame, 40, 76, E.inOut) : W - GX0 - (GX1 - GX0) * prog(frame, 40, 76, E.inOut)} y1={GY} y2={GY} stroke={palette.paper} strokeWidth={4} opacity={0.3} />
        <line x1={s === 1 ? GX0 : W - GX0} x2={s === 1 ? GX0 + (markX0 - GX0) * landed : W - GX0 - (markX0 - GX0) * landed} y1={GY} y2={GY} stroke={v2 ? "url(#l04hero)" : palette.accent} strokeWidth={8} strokeLinecap="round" />
      </svg>
      {[
        { x: s === 1 ? GX0 : W - GX0, t: `${scaleMin}${scaleSuffix}` },
        { x: s === 1 ? GX1 : W - GX1, t: `${scaleMax}${scaleSuffix}` },
      ].map((e, i) => (
        // the two ends of the scale are named above the line; an end steps back when the value flag lands on it
        <div key={i} style={{ position: "absolute", left: e.x - 100, width: 200, top: GY - 84, textAlign: "center", fontFamily: fonts.condensed, fontWeight: 700, fontSize: 46, letterSpacing: "0.06em", color: palette.paperDim, direction: "ltr", opacity: prog(frame, 60 + i * 20, 80 + i * 20) * (Math.abs(e.x - markX) < 200 ? 1 - landed : 1) }}>
          {e.t}
        </div>
      ))}
      {/* the value flag over the landed dot */}
      <div
        style={{
          position: "absolute",
          left: markX - 130,
          width: 260,
          top: GY - 150,
          textAlign: "center",
          fontFamily: fonts.display,
          fontSize: flagSize,
          lineHeight: 1,
          ...(v2 && numberOn(theme, inkG) ? gradText(numberOn(theme, inkG)!, 100) : { color: v2 ? colourOn(theme, inkG, 0, 3) : palette.accent }),
          direction: "ltr",
          opacity: landed,
          transform: `translateY(${(1 - landed) * 30}px)`,
        }}
      >
        {figure}
        {scaleSuffix}
      </div>
      <Vignette theme={theme} strength={0.5} />
      <Grain theme={theme} opacity={0.07} />
    </AbsoluteFill>
  );
};

export const L04ProximityNumber = timed(L04Clip, l04Timing);
