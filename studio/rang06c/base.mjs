// rang 06c shared: themes, fonts css, colour rules, small pieces (badge, logo, photo, footer).
// Port of _claude/design-input/rang-06/proposal/base.mjs (Claude Design, approved by the owner 8 Dec 2026) with the
// colour helpers of rang-05 (v2.ts). Values are the ones of LAYOUTS.md version 06c.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = JSON.parse(fs.readFileSync(path.join(HERE, "themes06c.json"), "utf8"));
export const TH = DATA.themes;
export const THEME_ORDER = DATA.order;
export const FACES = DATA.faces;

// [stated owner 8 Dec 2026] digits in Arabic are LATIN, lining and tabular, in the theme's number face.
// LAYOUTS.md §4 (written before that decision) says Arabic Indic digits. One switch: "latin" | "indic".
export const AR_DIGITS = "latin";
const INDIC = "٠١٢٣٤٥٦٧٨٩", PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
export const digits = (s, rtl) => {
  s = String(s ?? "");
  if (!rtl) return s;
  if (AR_DIGITS === "latin") return s.replace(/[٠-٩]/g, (c) => INDIC.indexOf(c)).replace(/[۰-۹]/g, (c) => PERSIAN.indexOf(c)).replace(/٪/g, "%").replace(/٬/g, ",").replace(/٫/g, ".");
  return s.replace(/[0-9]/g, (c) => INDIC[+c]).replace(/%/g, "٪");
};

// ---- fonts.css for the 12 themes (Latin, Arabic, numbers faces)
export function fontsCss(prefix = "/studio/rang06c/fonts/") {
  return FACES.map((f) => `@font-face{font-family:"${f.family}";src:url(${prefix}${f.file}) format("woff2");font-weight:${f.weight};font-display:block;${f.range ? `unicode-range:${f.range};` : ""}${f.sizeAdjust ? `size-adjust:${f.sizeAdjust};` : ""}}`).join("\n");
}

// ---- colour helpers (rang-05 COLOUR-RULES / v2.ts, tightened in 06c)
const lin = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const lum = (h) => { const c = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const minR = (c, g) => Math.min(...g.stops.map((s) => ratio(c, s)));
export const groundOf = (t, gi) => {
  const g = t.groundCycle[((gi % t.groundCycle.length) + t.groundCycle.length) % t.groundCycle.length];
  if (g.startsWith("gradient:")) { const st = t.gradients[g.slice(9)]; return { css: `linear-gradient(160deg, ${st.join(", ")})`, stops: st, grad: true }; }
  return { css: g, stops: [g], grad: false };
};
export const solid = (c) => ({ css: c, stops: [c], grad: false });
export const meanLum = (g) => g.stops.reduce((a, s) => a + lum(s), 0) / g.stops.length;
// vivid = a coloured ground that is neither near white nor near black
export const vivid = (g) => { const L = meanLum(g); return L >= 0.06 && L <= 0.6; };
export const groundKind = (t, gi) => { const g = groundOf(t, gi); const L = meanLum(g); return L > 0.6 ? "light" : L < 0.06 ? "dark" : "vivid"; };
/** D dark · L light · Vs vivid solid · Vg vivid gradient (the letters of ROTATION.md) */
export const groundCode = (t, gi) => { const k = groundKind(t, gi); return k === "dark" ? "D" : k === "light" ? "L" : groundOf(t, gi).grad ? "Vg" : "Vs"; };
export const findGround = (t, kind, avoid = []) => { for (let i = 0; i < t.groundCycle.length; i++) if (!avoid.includes(i) && groundKind(t, i) === kind) return i; return null; };
/** plain text: the theme's ink or paper only when it reaches 7:1 on every stop, else the strongest of ink, paper, white, near black */
export const textOn = (t, g, need = 4.5) => {
  const pref = [t.palette.ink, t.palette.paper].filter((c) => minR(c, g) >= Math.max(7, need));
  if (pref.length) return pref.sort((a, b) => minR(b, g) - minR(a, g))[0];
  return [t.palette.ink, t.palette.paper, "#FFFFFF", "#0B0B12"].sort((a, b) => minR(b, g) - minR(a, g))[0];
};
const hueOf = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.1) return -1;
  const H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (H * 60 + 360) % 360;
};
/** colour k of the set on a ground: the pure colour, else a tone of it (never a deep yellow or orange), else the next colour */
export const colourOn = (t, g, k, need = 3, avoid = []) => {
  const set = t.colors, n = set.length, at = (j) => set[(((k + j) % n) + n) % n], tones = t.tones ?? {};
  for (let j = 0; j < n; j++) {
    const c = at(j);
    if (avoid.includes(c)) continue;
    if (minR(c, g) >= need) return c;
    const tn = tones[c]; if (!tn) continue;
    const h = hueOf(c), warm = h >= 30 && h <= 120;
    const pick = (warm ? [tn[1], tn[0]] : [tn[3], tn[4], tn[1], tn[0]]).find((x) => !avoid.includes(x) && minR(x, g) >= need);
    if (pick) return pick;
  }
  return textOn(t, g, need);
};
/** on a vivid ground no text is ever set in a colour of the set */
export const colOn = (t, g, k, need = 3) => (vivid(g) ? textOn(t, g) : colourOn(t, g, k, need));
export const gradOn = (t, name, g, need = 3) => { const st = t.gradients[name]; return st && st.every((c) => g.stops.every((s) => ratio(c, s) >= need)) ? st : null; };
export const isLight = (g) => meanLum(g) > 0.33;
export const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
export const G = (st, a = 90) => `linear-gradient(${a}deg, ${st.join(", ")})`;
export const hue = hueOf;
// display faces that are condensed grotesques are set in capitals
export const UPPER = new Set(["Anton", "Chakra Petch"]);
// a colour block on the ground (chip, panel, box): the first colour from k that stands apart from the ground
export const apart = (t, g, k) => { for (let i = 0; i < t.colors.length; i++) { const x = t.colors[(k + i) % t.colors.length]; if (minR(x, g) >= 1.6) return x; } return t.colors[k % t.colors.length]; };
export const markCols = (t, g) => { const m = t.colors.filter((c) => minR(c, g) >= 1.6); return m.length ? m : [textOn(t, g)]; };

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// ---- pieces
/** «COMMENT KEYWORD»: top left, flush, never mirrored. Colour: first colour of the set with 1.6 to the ground. Never gold. */
export function badge(t, g, keyword, rtl) {
  const bg = t.colors.find((c) => minR(c, g) >= 1.6) ?? t.colors[0];
  const fg = textOn(t, solid(bg), 4.5);
  return `<div class="badge" style="background:${bg};color:${fg}"><span class="bs">${rtl ? "علّق" : "COMMENT"}</span><span class="bk">${esc(String(keyword).toUpperCase())}</span></div>`;
}
/** «DubiLook™»: the logo file by the ground, ™ beside it in the text font 700 */
export function logo(g, h = 60, extraStyle = "") {
  const light = isLight(g);
  return `<div class="logo" style="${extraStyle}"><img src="/assets/logo-${light ? "light" : "dark"}-bg.png" style="height:${h}px"><sup style="color:${light ? "#141414" : "#FFFFFF"}">™</sup></div>`;
}
/** the photo slot: always the item's own subject photo, cover, focal point from the item, never mirrored */
export const UNDER_OK = 'data-under-badge="approved"'; // photos and panels that start at the top edge by design (F2, F3, E3) and the E6 stripe
export const photo = (p, style = "", attrs = "") => `<div class="ph" ${attrs} style="${style};background-image:url('${p.src}');background-position:${p.pos ?? "center"}"></div>`;

// ---- footer (06c): one place for the logo, the source line and the slide dots, in every layout.
export const FB = (story) => (story ? 560 : 176); // text boxes end here (px from the bottom)
export const CB = (story) => (story ? 600 : 214); // cards end here (their back cards may reach 30 px lower)
export const LB = (story) => (story ? 410 : 50);  // logo row bottom
export const LH = (story) => (story ? 64 : 50);   // logo height
export const BAND = (story) => (story ? 160 : 150); // white band height on vivid grounds
export function foot(c, o = {}) {
  const { t, story } = c; let g = o.g ?? c.g;
  const band = o.band ?? vivid(g);
  let pre = "";
  if (band) {
    const h = BAND(story), bb = story ? 362 : 0;
    pre = `<div class="abs band" style="left:0;right:0;bottom:${bb}px;height:${h}px;background:#FFFFFF"></div>
      <div class="abs band" style="left:0;right:0;bottom:${bb + h - 8}px;height:8px;display:flex">${t.colors.map((x) => `<i style="flex:1;background:${x}"></i>`).join("")}</div>`;
    g = solid("#FFFFFF");
  }
  const tx = textOn(t, g);
  const right = o.right ? o.right(g, tx) : "";
  const x = o.x ?? 72, xe = o.xe ?? x;
  const row = o.align === "centre" ? `left:0;right:0;justify-content:center;gap:40px` : `inset-inline-start:${x}px;inset-inline-end:${xe}px;justify-content:space-between`;
  return `${pre}<div class="abs foot" style="${row};bottom:${LB(story)}px;height:${LH(story)}px;display:flex;align-items:center">${logo(g, LH(story))}${right}</div>`;
}

// ---- story tail [harakat 09]: the part of a 9:16 story under the logo row is outside Instagram's safe area, so no
// text may stand there, and the approved frames left it as plain ground. It read as a half finished frame. The tail
// closes the story with the colours of the theme in the motif of its layout. Decoration only: it starts 100 px or
// more under the logo row (the logo clearance check needs 24), carries no text and is drawn above the ground.
export const TAIL = { F1: "arcs", F2: "bars", F3: "diag", F4: "bars", F5: "bars", F6: "bars", E1: "bars", E2: "arcs", E3: "bars", E5: "arcs", E6: "arcs" };
export const TAIL_TOP = 1610; // nothing of the tail is drawn above this line (the logo row ends at 1510)
export function tail(c, motif) {
  const { t, W, H, rtl } = c; const g0 = c.tailG ?? c.g;
  // a gradient ground ends on its last stop at the foot of the frame: the tail is judged against that colour
  const g = g0.grad ? solid(g0.stops[g0.stops.length - 1]) : g0;
  // colours of the set that can be seen on this ground (on a vivid ground the same list the marks use)
  let set = (vivid(g) ? markCols(t, g) : t.colors).filter((x) => minR(x, g) >= 1.3);
  if (!set.length) set = [textOn(t, g)];
  const col = (i) => set[i % set.length];
  if (motif === "arcs") {
    // five open rings rising from under the frame, on the side away from the logo's neighbour (the source line)
    const cx = rtl ? W - 250 : 250, cy = H + 150;
    const rings = [0, 1, 2, 3, 4].map((i) => `<circle cx="${cx}" cy="${cy}" r="${210 + i * 58}" fill="none" stroke="${col(i)}" stroke-width="${9 - i}" stroke-opacity="${(0.95 - i * 0.12).toFixed(2)}"/>`).join("");
    const dots = [0, 1, 2, 3, 4].map((i) => `<i style="display:block;width:${i ? 34 : 120}px;height:12px;border-radius:6px;background:${col(i)}"></i>`).join("");
    return `<svg class="abs tail" data-tail="arcs" width="${W}" height="${H - TAIL_TOP}" viewBox="0 ${TAIL_TOP} ${W} ${H - TAIL_TOP}" style="left:0;top:${TAIL_TOP}px">${rings}</svg>
      <div class="abs tail" style="inset-inline-end:72px;bottom:84px;display:flex;gap:12px">${dots}</div>`;
  }
  if (motif === "diag") {
    // the slanted bands of the layout once more, then the last colour down to the edge
    const yL = H - 96, yR = H - 300, pt = (pts) => pts.map(([x, y]) => `${rtl ? W - x : x}px ${y}px`).join(",");
    const n = Math.min(4, set.length);
    const bands = Array.from({ length: n }, (_, i) => `<div class="abs tail" style="inset:0;background:${col(i)};clip-path:polygon(${pt([[0, yL + i * 30], [W, yR + i * 30], [W, yR + i * 30 + 22], [0, yL + i * 30 + 22]])})"></div>`).join("");
    return `${bands}<div class="abs tail" data-tail="diag" style="inset:0;background:${col(n)};clip-path:polygon(${pt([[0, yL + n * 30], [W, yR + n * 30], [W, H], [0, H]])})"></div>`;
  }
  // "bars": the colours of the set as bands that grow towards the edge
  const hs = [82, 50, 30, 18, 10], gap = 14; let y = 0; // from the edge upwards
  const rows = hs.map((h, i) => { const r = `<i style="position:absolute;left:0;right:0;bottom:${y}px;height:${h}px;background:${col(i)}"></i>`; y += h + gap; return r; }).join("");
  return `<div class="abs tail" data-tail="bars" style="left:0;right:0;bottom:0;height:${y - gap}px">${rows}</div>`;
}

export const baseCss = (W, H) => `
*{box-sizing:border-box;margin:0;padding:0;font-variant-numeric:lining-nums}
[dir=rtl] *{font-variant-numeric:lining-nums tabular-nums}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000}
.card{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:var(--ft);color:var(--tx)}
.abs{position:absolute}
.badge{position:absolute;top:0;left:0;padding:20px 30px 18px 32px;border-bottom-right-radius:28px;display:flex;flex-direction:column;align-items:center;gap:5px;box-shadow:0 8px 28px rgba(0,0,0,.32);z-index:60;direction:ltr}
.badge .bs{font-family:var(--ftl);font-weight:800;font-size:16px;letter-spacing:5px;opacity:.82;line-height:1}
.badge .bk{font-family:var(--ftl);font-weight:800;font-size:44px;letter-spacing:2px;line-height:1}
[dir=rtl] .badge .bs{letter-spacing:0;font-family:var(--ft);font-size:18px}
.logo{display:flex;align-items:flex-start;direction:ltr}
.logo img{display:block}
.logo sup{font-family:var(--ftl);font-weight:700;font-size:22px;line-height:1;margin-left:3px;margin-top:-2px}
.ph{background-size:cover;background-repeat:no-repeat}
.disp{font-family:var(--fd);line-height:1.04;font-weight:400}
.up{text-transform:uppercase}
.cond{font-family:var(--fc);font-weight:700;letter-spacing:.16em;text-transform:uppercase;line-height:1.1}
[dir=rtl] .cond{font-family:var(--ft);letter-spacing:0;font-weight:700}
.txt{font-family:var(--ft);font-weight:500;line-height:1.34}
[dir=rtl] .disp{line-height:1.36}
[dir=rtl] .txt{line-height:1.6}
.fit{overflow:hidden}
.hl{white-space:normal}
.hl:has(.mk){line-height:1.2 !important;padding-inline-end:.16em}
[dir=rtl] .hl:has(.mk){line-height:1.5 !important}
.mk{padding:0 .14em;margin:0 -.04em;border-radius:.12em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.grain{position:absolute;inset:0;mix-blend-mode:overlay;pointer-events:none;z-index:40}
`;
