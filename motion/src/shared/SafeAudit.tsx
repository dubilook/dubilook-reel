import React, { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Freeze, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { RAIL_TOP, RAIL_X, SAFE_BOTTOM, SAFE_TOP } from "./props";

// [harakat 07] The safe area audit. Not a clip: a check tool, switched on with the prop `audit: true`.
// It measures every piece of TEXT the clip has drawn on this frame (DOM text and SVG text, after every transform),
// cuts each piece to what its clipping parents let through, and marks what lies outside the Instagram safe area:
// above SAFE_TOP, below SAFE_BOTTOM, or in the button rail (right of RAIL_X from RAIL_TOP down).
// Text that is nearly invisible (a faint mirror, a word fading in) is decoration and is not counted.
// Text in flight is not counted either: a second, hidden copy of the clip is drawn one frame earlier, and a text whose
// box moved or grew by more than FLIGHT px since then is on its way in or out (40 px a frame is 1,200 px a second,
// nobody reads that). Slow travel, like a sign that scrolls with the road, IS counted, with one allowance: a text
// that is still moving (more than SETTLE px a frame) and is outside by less than EDGE px (90, about one line of text) is settling into its place
// or just leaving it. Both kinds are counted apart (`flying`, `settling`) and written to the audit file.
// A clip that draws text on a canvas gives its bounds with a `data-audit-rect` element (see L04).
// [harakat 09] Things that may never lie on each other carry `data-audit-solo`: "label" (a name chip) and "pin" on the
// map of L09. A label that touches another label or a pin is reported like a text outside (`why: "overlap"`), so a
// plan with names on top of each other is refused before it is rendered.
// Result: red boxes on the frame, a green or red tag in the corner, and one console line `SAFEAUDIT {json}` that
// `scripts/safe-audit.mjs` collects, so "zero text outside" is counted, not judged by eye.

type Box = { x: number; y: number; w: number; h: number; text: string; why: string };
const MIN_OPACITY = 0.25;
const TOL = 2;
const FLIGHT = 40;
const SETTLE = 3;
const EDGE = 90;

type Raw = { l: number; t: number; r: number; b: number };
/** the first box of every text of a tree, keyed by the text and its turn among equal texts */
const boxesOf = (root: HTMLElement): Map<string, Raw> => {
  const m = new Map<string, Raw>();
  const n: Record<string, number> = {};
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.nodeValue ?? "").trim();
    if (!text) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    n[text] = (n[text] ?? 0) + 1;
    m.set(`${text}#${n[text]}`, { l: r.left, t: r.top, r: r.right, b: r.bottom });
  }
  return m;
};

const measure = (root: HTMLElement, before: HTMLElement | null, W: number, H: number): { seen: number; flying: number; settling: number; out: Box[] } => {
  const frame = root.getBoundingClientRect();
  const k = W / frame.width; // the page may be scaled
  const toFrame = (r: DOMRect | { left: number; top: number; right: number; bottom: number }) => ({ l: (r.left - frame.left) * k, t: (r.top - frame.top) * k, r: (r.right - frame.left) * k, b: (r.bottom - frame.top) * k });
  const out: Box[] = [];
  let seen = 0;
  let flying = 0;
  let settling = 0;
  const was = before ? boxesOf(before) : null;
  const turn: Record<string, number> = {};
  const check = (el: Element, rects: { l: number; t: number; r: number; b: number }[], text: string, speed = 0) => {
    // how visible is it, and what do its parents cut away
    let opacity = 1;
    let clip = { l: 0, t: 0, r: W, b: H };
    for (let p: Element | null = el; p && p !== root.parentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      opacity *= parseFloat(cs.opacity || "1");
      if (p !== root && (cs.overflowX !== "visible" || cs.overflowY !== "visible")) {
        const c = toFrame(p.getBoundingClientRect());
        clip = { l: Math.max(clip.l, c.l), t: Math.max(clip.t, c.t), r: Math.min(clip.r, c.r), b: Math.min(clip.b, c.b) };
      }
    }
    if (opacity < MIN_OPACITY) return;
    for (const r0 of rects) {
      const r = { l: Math.max(r0.l, clip.l), t: Math.max(r0.t, clip.t), r: Math.min(r0.r, clip.r), b: Math.min(r0.b, clip.b) };
      if (r.r - r.l < 3 || r.b - r.t < 3) continue;
      seen++;
      const why: string[] = [];
      if (r.t < SAFE_TOP - TOL) why.push("top");
      if (r.b > SAFE_BOTTOM + TOL) why.push("bottom");
      if (r.r > RAIL_X + TOL && r.b > RAIL_TOP + TOL) why.push("rail");
      const depth = Math.max(SAFE_TOP - r.t, r.b - SAFE_BOTTOM, Math.min(r.r - RAIL_X, r.b - RAIL_TOP));
      if (why.length && speed > SETTLE && depth <= EDGE) {
        settling++;
        continue;
      }
      if (why.length) out.push({ x: Math.round(r.l), y: Math.round(r.t), w: Math.round(r.r - r.l), h: Math.round(r.b - r.t), text: text.slice(0, 40), why: why.join("+") });
    }
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.nodeValue ?? "").trim();
    if (!text || !n.parentElement) continue;
    range.selectNodeContents(n);
    let speed = 0;
    if (was) {
      turn[text] = (turn[text] ?? 0) + 1;
      const p = was.get(`${text}#${turn[text]}`);
      const c = range.getBoundingClientRect();
      if (p) speed = Math.max(Math.abs(c.left - p.l), Math.abs(c.top - p.t), Math.abs(c.right - p.r), Math.abs(c.bottom - p.b)) * k;
      if (speed > FLIGHT) {
        flying++;
        continue;
      }
    }
    // the font box of a line holds empty room above the capitals and below the baseline: cut it to the letters
    // (0.86 of the font size keeps ascenders and descenders; a scaled element is measured with its scale)
    const cs = getComputedStyle(n.parentElement);
    const el = n.parentElement as HTMLElement;
    const box = el.getBoundingClientRect();
    const vertical = cs.writingMode.startsWith("vertical");
    const scale = el.offsetHeight ? (vertical ? box.width / el.offsetWidth : box.height / el.offsetHeight) : 1;
    const keep = (parseFloat(cs.fontSize) || 0) * 0.86 * (Number.isFinite(scale) && scale > 0 ? scale : 1) * k;
    const rects = Array.from(range.getClientRects()).map((r) => {
      const f = toFrame(r);
      if (vertical) {
        const pad = Math.max(0, (f.r - f.l - keep) / 2);
        return { l: f.l + pad, t: f.t, r: f.r - pad, b: f.b };
      }
      const pad = Math.max(0, (f.b - f.t - keep) / 2);
      return { l: f.l, t: f.t + pad, r: f.r, b: f.b - pad };
    });
    check(n.parentElement, rects, text, speed);
  }
  root.querySelectorAll("[data-audit-rect]").forEach((el) => check(el, [toFrame(el.getBoundingClientRect())], el.getAttribute("data-audit-rect") ?? "canvas text"));
  // things that may not lie on each other
  const solo: { kind: string; text: string; r: { l: number; t: number; r: number; b: number } }[] = [];
  root.querySelectorAll("[data-audit-solo]").forEach((el) => {
    let opacity = 1;
    for (let p: Element | null = el; p && p !== root.parentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      opacity *= parseFloat(cs.opacity || "1");
    }
    if (opacity < MIN_OPACITY) return;
    const r = toFrame(el.getBoundingClientRect());
    if (r.r - r.l < 3 || r.b - r.t < 3) return;
    solo.push({ kind: el.getAttribute("data-audit-solo") ?? "", text: (el.textContent ?? "").trim().slice(0, 40), r });
  });
  for (let i = 0; i < solo.length; i++)
    for (let j = i + 1; j < solo.length; j++) {
      const a = solo[i];
      const b = solo[j];
      if (a.kind !== "label" && b.kind !== "label") continue;
      const l = Math.max(a.r.l, b.r.l);
      const t = Math.max(a.r.t, b.r.t);
      const r = Math.min(a.r.r, b.r.r);
      const bt = Math.min(a.r.b, b.r.b);
      if (r - l > 2 * TOL && bt - t > 2 * TOL) out.push({ x: Math.round(l), y: Math.round(t), w: Math.round(r - l), h: Math.round(bt - t), text: `${a.text || a.kind} / ${b.text || b.kind}`.slice(0, 60), why: "overlap" });
    }
  return { seen, flying, settling, out };
};

export const SafeAudit: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLDivElement>(null);
  const [res, setRes] = useState<{ frame: number; seen: number; flying: number; settling: number; out: Box[] } | null>(null);
  useEffect(() => {
    const handle = delayRender(`safe audit ${frame}`);
    // after the clip has painted this frame (fonts and canvas work are done before it mounts or under their own delay)
    const t = setTimeout(() => {
      if (ref.current) {
        const m = measure(ref.current, frame > 0 ? prev.current : null, W, H);
        // eslint-disable-next-line no-console
        console.log(`SAFEAUDIT ${JSON.stringify({ id, frame, seen: m.seen, flying: m.flying, settling: m.settling, out: m.out })}`);
        setRes({ frame, ...m });
      }
      continueRender(handle);
    }, 120);
    return () => clearTimeout(t);
  }, [frame, W, H, id]);
  const bad = res && res.frame === frame ? res.out : [];
  const ok = res && res.frame === frame && bad.length === 0;
  const line = "rgba(0,229,255,0.9)";
  return (
    <AbsoluteFill>
      {/* the same clip one frame earlier, never seen: only its text boxes are read */}
      <AbsoluteFill ref={prev} style={{ visibility: "hidden" }}>
        <Freeze frame={Math.max(0, frame - 1)}>{children}</Freeze>
      </AbsoluteFill>
      <AbsoluteFill ref={ref}>{children}</AbsoluteFill>
      <AbsoluteFill data-audit-skip style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: SAFE_TOP, background: "rgba(0,0,0,0.28)", borderBottom: `3px dashed ${line}` }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: SAFE_BOTTOM, bottom: 0, background: "rgba(0,0,0,0.28)", borderTop: `3px dashed ${line}` }} />
        <div style={{ position: "absolute", left: RAIL_X, right: 0, top: RAIL_TOP, height: SAFE_BOTTOM - RAIL_TOP, background: "rgba(0,0,0,0.28)", borderLeft: `3px dashed ${line}`, borderTop: `3px dashed ${line}` }} />
        {bad.map((b, i) => (
          <div key={i} style={{ position: "absolute", left: b.x - 4, top: b.y - 4, width: b.w + 8, height: b.h + 8, border: "6px solid #FF0033", background: "rgba(255,0,51,0.22)" }} />
        ))}
        <div style={{ position: "absolute", left: 20, top: 20, padding: "10px 22px", background: ok ? "#00C853" : "#FF0033", color: "#fff", fontFamily: "Arial, sans-serif", fontWeight: 700, fontSize: 44 }}>
          {id} f{frame} · {ok ? `SAFE (${res?.seen ?? 0} texts)` : `${bad.length} OUTSIDE`}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
