import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { fontsReady } from "../shared/fonts";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { E, Grain, Vignette, prog, rnd } from "../shared/util";

// L4 · Proximity number.
// The figure is built of horizontal lines. A dot travels through it and the lines near the dot
// spread apart, break and change colour, then heal behind it.

export type L04Props = BaseProps & {
  figure: string;
  unit: string;
  label: string;
  note: string;
};

export const l04Defaults: Omit<L04Props, keyof BaseProps> = {
  figure: "7.2",
  unit: "% RENTAL YIELD",
  label: "JVC, studio, sample average",
  note: "PROXIMITY",
};

export const L04_FRAMES = 306;

type Span = { y: number; x0: number; x1: number };
const ROW = 15; // distance between lines
const THICK = 7.5;
const SEG = 30; // a line is drawn in short segments so it can break locally
const RADIUS = 270;

const buildSpans = (text: string, font: string, size: number, cy: number): Span[] => {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${size}px "${font}"`;
  g.fillText(text, W / 2, cy);
  const spans: Span[] = [];
  const top = Math.round(cy - size * 0.62);
  const bottom = Math.round(cy + size * 0.62);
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

export const L04ProximityNumber: React.FC<L04Props> = ({ palette, fonts, direction, figure, unit, label, note }) => {
  const frame = useCurrentFrame();
  const s = dirSign(direction);
  const ref = useRef<HTMLCanvasElement>(null);
  const [spans, setSpans] = useState<Span[] | null>(null);
  const [handle] = useState(() => delayRender("L04 glyph rows"));
  const CY = 840;
  const size = Math.min(980, 1010 / Math.max(1.05, [...figure].reduce((a, ch) => a + (".,".includes(ch) ? 0.24 : ch === "1" ? 0.34 : 0.48), 0)));

  useEffect(() => {
    fontsReady.then(() => {
      setSpans(buildSpans(figure, fonts.display, size, CY));
      continueRender(handle);
    });
  }, [figure, fonts.display, size, handle]);

  // the dot: enters, crosses the figure three times on different heights, parks under it
  const travel = prog(frame, 44, 252, E.inOut);
  const park = prog(frame, 246, 276, E.inOut);
  const pathX = W / 2 - 400 * Math.cos(travel * Math.PI * 3);
  const pathY = CY + 330 * Math.sin(travel * Math.PI * 2 * 1.25 + 3.6);
  const dx0 = pathX + (W / 2 - pathX) * park;
  const dy0 = pathY + (CY + 500 - pathY) * park;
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
        let colour = palette.paper;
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
          if (rnd(rowIndex, 7) < inf * 1.5 && rnd(seed, tick, 7) < 0.8) colour = palette.accent;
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

    // the dot, with a short trail and a soft glow
    if (dotOn > 0) {
      for (let i = 6; i >= 1; i--) {
        const tf = frame - i * 1.2;
        const tr = prog(tf, 44, 252, E.inOut);
        const tx0 = W / 2 - 400 * Math.cos(tr * Math.PI * 3);
        const ty = CY + 330 * Math.sin(tr * Math.PI * 2 * 1.25 + 3.6);
        g.globalAlpha = 0.09 * (7 - i) * dotOn * (1 - park);
        g.fillStyle = palette.accent;
        g.beginPath();
        g.arc(s === 1 ? tx0 : W - tx0, ty, 22 - i * 2.2, 0, Math.PI * 2);
        g.fill();
      }
      const glow = g.createRadialGradient(dotX, dotY, 0, dotX, dotY, 150);
      glow.addColorStop(0, palette.accent + "66");
      glow.addColorStop(1, palette.accent + "00");
      g.globalAlpha = dotOn;
      g.fillStyle = glow;
      g.fillRect(dotX - 150, dotY - 150, 300, 300);
      g.fillStyle = palette.accent;
      g.beginPath();
      g.arc(dotX, dotY, 24 * (1 + Math.sin(frame / 4) * 0.06), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
  }, [frame, spans, palette, s, dotX, dotY, dotOn, power, park]);

  const unitIn = prog(frame, 258, 280, E.outQuint);
  const labelIn = prog(frame, 268, 290, E.outQuint);
  const noteIn = prog(frame, 10, 30);
  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction }}>
      <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 84,
          right: 84,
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
        <span style={{ color: palette.accent, direction: "ltr" }}>
          x {String(Math.round(dotX)).padStart(4, "0")} · y {String(Math.round(dotY)).padStart(4, "0")}
        </span>
      </div>
      {/* the unit sits beside the parked dot, the label under it */}
      <div style={{ position: "absolute", top: 1420, left: 84, right: 84, textAlign: "center" }}>
        <div
          style={{
            fontFamily: fonts.condensed,
            fontWeight: 700,
            fontSize: 104,
            letterSpacing: `${0.34 - 0.2 * unitIn}em`,
            color: palette.paper,
            opacity: unitIn,
          }}
        >
          {unit}
        </div>
        <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 50, marginTop: 30, color: palette.paperDim, opacity: labelIn, transform: `translateY(${(1 - labelIn) * 24}px)` }}>
          {label}
        </div>
      </div>
      <Vignette strength={0.5} />
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
