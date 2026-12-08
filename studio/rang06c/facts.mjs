// rang 06c · six FACT / NEWS layouts (F1 to F6). Each takes any allowed theme: ground from the theme's groundCycle,
// colours by the 06c rules. Port of _claude/design-input/rang-06/proposal/facts.mjs (approved 8 Dec 2026); the values
// are the ones of LAYOUTS.md. The photo is always the news item's own subject photo.
import { photo, textOn, colOn, gradOn, solid, isLight, rgba, G, UPPER, foot, FB, CB, vivid, ratio, apart, markCols as markColsOf, esc, hue, UNDER_OK } from "./base.mjs";
export { esc };
// headline with its key phrases in colours of the set (each phrase its own colour); mode "ink" = coloured text, "mark" = coloured block behind
export function hl(text, phrases, colours, mode = "ink", onMark = () => "#fff", vg = null) {
  let html = esc(text);
  if (vg && mode === "ink" && vivid(vg.g)) { mode = "mark"; colours = markColsOf(vg.t, vg.g); onMark = x => textOn(vg.t, solid(x)); }
  (phrases || []).forEach((p, i) => {
    const c = colours[i % colours.length]; if (!c || !p) return;
    const span = mode === "mark" ? `<span class="mk" style="background:${c};color:${onMark(c)}">${esc(p)}</span>` : `<span style="color:${c}">${esc(p)}</span>`;
    html = html.replace(esc(p), span);
  });
  return html;
}
const up = t => UPPER.has(t.fonts.display) ? "up" : "";
// distinct readable colours of the set on a ground, starting at k
export function cols(t, g, k, n, need = 4.5, avoid = []) { const out = []; for (let i = 0; out.length < n && i < 14; i++) { const c = colOn(t, g, k + i, need); if (!out.includes(c) && !avoid.includes(c)) out.push(c); } while (out.length < n) out.push(out[out.length - 1] ?? textOn(t, g, need)); return out; }
const stripe = (t, h, dir = "row") => `<div style="display:flex;flex-direction:${dir};height:${h}px;width:100%">${t.colors.map(c => `<i style="flex:1;background:${c}"></i>`).join("")}</div>`;
const mirror = (rtl, W, pts) => pts.map(([x, y]) => `${rtl ? W - x : x}px ${y}px`).join(",");

// ---------- F1 HERO NUMBER ----------
export function F1(c) {
  const { t, g, d, W, H, rtl, item, story } = c; const tx = textOn(t, g); const [c1, c2, c3, c4] = cols(t, g, c.k, 4);
  const num = gradOn(t, "number", g) ?? gradOn(t, "hero", g);
  const top = story ? 250 : 150, M = 72;
  const ring = (story ? 400 : 410), py = top + (story ? 40 : 20);
  const ringCols = t.colors.slice(0, rtl && !story ? 2 : 4); // Arabic posts: the photo is on the badge side, the two widest rings would run under the badge
  const rings = ringCols.map((col, i) => `<div class="abs" style="inset-inline-end:${M - 30 + i * 0}px;top:${py - 18 - i * 16}px;width:${ring + 36 + i * 32}px;height:${ring + 36 + i * 32}px;margin-inline-end:${-18 - i * 16}px;border-radius:50%;border:${7 - i}px solid ${col};opacity:${0.95 - i * 0.18};clip-path:inset(0 0 ${i % 2 ? 50 : 0}% 0)"></div>`).join("");
  const numSize = story ? 260 : 270;
  return `
  <div class="abs" style="inset:0;background:${g.css}"></div>
  ${rings}
  ${photo(item.photo, `position:absolute;inset-inline-end:${M}px;top:${py}px;width:${ring}px;height:${ring}px;border-radius:50%;box-shadow:0 30px 60px ${rgba("#000000", 0.28)}`)}
  <div class="abs cond" style="inset-inline-start:${M}px;top:${top + (story ? 20 : 0)}px;font-size:30px;color:${c1};max-width:430px">${esc(d.label)}</div>
  <div class="abs disp fitw" style="inset-inline-start:${M - 6}px;max-width:${W - ring - M * 2 - 8}px;top:${top + (story ? 70 : 46)}px;font-size:calc(${numSize}px * var(--dk));line-height:1;${num ? `background:${G(num, 100)};-webkit-background-clip:text;color:transparent` : `color:${c2}`};white-space:nowrap">${esc(d.stat)}</div>
  <div class="abs txt" style="inset-inline-start:${M}px;top:${top + (story ? 70 : 46) + numSize + 6}px;font-size:36px;font-weight:700;color:${tx};max-width:${W - ring - M * 2 - 20}px">${esc(d.statLabel)}</div>
  <div class="abs" style="inset-inline-start:${M}px;width:${W - 2 * M - ring - 90}px;top:${story ? 750 : 624}px;height:10px;display:flex;gap:10px">${(vivid(g) ? markColsOf(t, g) : t.colors).slice(0, 5).map(x => `<i style="flex:1;background:${x};border-radius:5px"></i>`).join("")}</div>
  <div class="abs fit" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${story ? 790 : 664}px;bottom:${FB(story)}px">
    <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 92 : 80}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [c3, c4], "ink", undefined, { t, g })}</div>
    <div class="txt" style="font-size:${story ? 42 : 38}px;margin-top:${story ? 34 : 24}px;color:${tx}">${esc(d.summary)}</div>
  </div>
  ${foot(c, { x: M, right: (gg, tx) => `<span class="cond" style="font-size:22px;color:${tx};opacity:.9">${esc(d.source)}</span>` })}`;
}

// ---------- F2 PHOTO TOP, TEXT BOTTOM ----------
export function F2(c) {
  const { t, g, d, W, H, rtl, item, story } = c; const tx = textOn(t, g); const [c1, c2, c3] = cols(t, g, c.k, 3);
  const ph = story ? 740 : 640, M = 72;
  const chip = apart(t, g, c.k), chipTx = textOn(t, solid(chip), 4.5);
  return `
  <div class="abs" style="inset:0;background:${g.css}"></div>
  ${photo(item.photo, `position:absolute;left:0;right:0;top:0;height:${ph}px`, UNDER_OK)}
  <div class="abs" style="left:0;right:0;top:${ph}px">${stripe(t, 18)}</div>
  <div class="abs cond" style="inset-inline-start:${M}px;top:${ph - 40}px;background:${chip};color:${chipTx};font-size:30px;padding:16px 26px 14px;border-radius:${10 * t.radius}px;box-shadow:0 14px 30px rgba(0,0,0,.25)">${esc(d.label)}</div>
  <div class="abs fit" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${ph + (story ? 90 : 76)}px;bottom:${FB(story)}px">
    <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 88 : 78}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [c2, c3], "ink", undefined, { t, g })}</div>
    <div class="txt" style="font-size:${story ? 42 : 37}px;margin-top:22px;color:${tx}">${esc(d.summary)}</div>
  </div>
  ${foot(c, { x: M, right: (gg, tx) => `<span class="cond" style="font-size:22px;color:${tx};opacity:.9">${esc(d.source)}</span>` })}`;
}

// ---------- F3 DIAGONAL SPLIT ----------
export function F3(c) {
  const { t, g, d, W, H, rtl, item, story } = c; const tx = textOn(t, g); const [c1, c2, c3] = cols(t, g, c.k + 1, 3);
  const yA = story ? 590 : 520, yB = story ? 360 : 330, M = 72; // slant: high at the end side
  const band = (o, col, w) => `<div class="abs" style="inset:0;background:${col};clip-path:polygon(${mirror(rtl, W, [[0, yA + o], [W, yB + o], [W, yB + o + w], [0, yA + o + w]])})"></div>`;
  const bands = t.colors.slice(0, 4).map((col, i) => band(i * 30, col, 22)).join("");
  return `
  <div class="abs" style="inset:0;background:${g.css}"></div>
  ${photo(item.photo, `position:absolute;inset:0;bottom:auto;height:${yA + 10}px;clip-path:polygon(${mirror(rtl, W, [[0, 0], [W, 0], [W, yB], [0, yA]])})`, UNDER_OK)}
  ${bands}
  <div class="abs cond" style="inset-inline-start:${M}px;top:${yA + 120}px;font-size:30px;color:${c1}">${esc(d.label)}</div>
  <div class="abs fit" style="inset-inline-start:${M}px;inset-inline-end:${M + 70}px;top:${yA + 175}px;bottom:${FB(story)}px">
    <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 88 : 76}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [c2, c3], "ink", undefined, { t, g })}</div>
    <div class="txt" style="font-size:${story ? 42 : 36}px;margin-top:22px;color:${tx}">${esc(d.summary)}</div>
  </div>
  ${foot(c, { x: M, right: (gg, tx) => `<span class="cond" style="font-size:22px;color:${tx};opacity:.9">${esc(d.source)}</span>` })}`;
}

// ---------- F4 FRAMED CARD ON TEXTURE ----------
export function F4(c) {
  const { t, g, d, W, H, rtl, item, story } = c;
  // the card is the opposite of the ground: a light card on a dark ground, a dark card on a light ground
  const cardBg = isLight(g) ? (isLight(solid(t.palette.ink)) ? t.palette.paper : t.palette.ink) : (isLight(solid(t.palette.paper)) ? t.palette.paper : t.palette.ink);
  const cg = solid(cardBg); const ctx = textOn(t, cg); const [c1, c2, c3] = cols(t, cg, c.k, 3);
  const M = 70, top = story ? 230 : 150, bot = CB(story);
  const rings = t.colors.map((col, i) => `<div class="abs" style="left:50%;top:50%;width:${600 + i * 240}px;height:${600 + i * 240}px;margin:-${300 + i * 120}px 0 0 -${300 + i * 120}px;border-radius:50%;border:3px solid ${rgba(col, 0.55)}"></div>`).join("");
  const tabs = t.colors.slice(0, 4).map((col, i) => { const pos = [["top", "inset-inline-start"], ["top", "inset-inline-end"], ["bottom", "inset-inline-end"], ["bottom", "inset-inline-start"]][i]; return `<div class="abs" style="${pos[0]}:-14px;${pos[1]}:-14px;width:64px;height:64px;border-radius:${12 * t.radius}px;background:${col}"></div>`; }).join("");
  const phH = story ? 430 : 420;
  return `
  <div class="abs" style="inset:0;background:${g.css}"></div>${rings}
  <div class="abs" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${top}px;bottom:${bot}px;background:${cardBg};border-radius:${26 * t.radius}px;box-shadow:0 40px 80px rgba(0,0,0,.3)">
    ${tabs}
    ${photo(item.photo, `position:absolute;left:28px;right:28px;top:28px;height:${phH}px;border-radius:${18 * t.radius}px`)}
    <div class="abs cond" style="inset-inline-start:52px;top:${phH + 58}px;font-size:28px;color:${c1}">${esc(d.label)}</div>
    <div class="abs fit" style="inset-inline-start:52px;inset-inline-end:52px;top:${phH + 108}px;bottom:40px">
      <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 82 : 64}px * var(--dk));color:${ctx}">${hl(d.headline, d.hl, [c2, c3], "ink", undefined, { t, g: cg })}</div>
      <div class="txt" style="font-size:${story ? 40 : 34}px;margin-top:18px;color:${ctx}">${esc(d.summary)}</div>
    </div>
  </div>
  ${foot(c, { align: "centre" })}`;
}

// ---------- F5 FULL BLEED PHOTO ----------
export function F5(c) {
  const { t, g, d, W, H, rtl, item, story } = c;
  const cool = t.colors.filter(x => { const h = hue(x); return h < 0 || h > 150; }); const pool = cool.length ? cool : t.colors; const deep0 = t.tones[pool[c.k % pool.length]][4]; const deep = ratio("#FFFFFF", deep0) >= 7 ? deep0 : "#0B0B12"; // the deepest tone of the theme colour carries the text
  const scrim = solid("#0B0B12"); const tx = "#FFFFFF";
  const markCols = t.colors.filter(x => true);
  const M = 72;
  const ph = item.photo;
  return `
  ${photo(ph, `position:absolute;inset:0`)}
  <div class="abs" style="inset:0;background:linear-gradient(180deg, ${rgba(deep, 0)} ${story ? 30 : 22}%, ${rgba(deep, 0.78)} ${story ? 52 : 46}%, ${rgba("#08080C", 0.96)} 100%)"></div>
  <div class="abs" style="inset-inline-start:${M}px;top:${story ? 720 : 590}px;display:flex;gap:12px">
    ${t.colors.slice(0, 5).map((x, i) => `<i style="display:block;width:${i ? 34 : 120}px;height:12px;border-radius:6px;background:${x}"></i>`).join("")}</div>
  <div class="abs cond" style="inset-inline-start:${M}px;top:${story ? 760 : 628}px;font-size:30px;color:#FFFFFF">${esc(d.label)}</div>
  <div class="abs fit" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${story ? 820 : 680}px;bottom:${FB(story)}px">
    <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 90 : 78}px * var(--dk));color:${tx};line-height:${rtl ? 1.5 : 1.16}">${hl(d.headline, d.hl, markCols.slice(c.k % 3), "mark", x => textOn(t, solid(x), 3))}</div>
    <div class="txt" style="font-size:${story ? 42 : 36}px;margin-top:24px;color:${tx}">${esc(d.summary)}</div>
  </div>
  ${foot(c, { x: M, g: scrim, band: false, right: (gg, tx2) => `<span class="cond" style="font-size:22px;color:#FFFFFF;opacity:.9">${esc(d.source)}</span>` })}`;
}

// ---------- F6 EDITORIAL COLUMNS ----------
export function F6(c) {
  const { t, g, d, W, H, rtl, item, story, date } = c; const tx = textOn(t, g); const [c1, c2, c3, c4] = cols(t, g, c.k, 4);
  const M = 64, top = story ? 250 : 150, colW = story ? 400 : 370, gap = 36;
  const num = gradOn(t, "number", g) ?? gradOn(t, "hero", g);
  const rules = [c1, c2, c3].map((x, i) => `<div style="height:${8 - i * 2}px;background:${x};margin-top:${i ? 6 : 0}px"></div>`).join("");
  const boxBg = apart(t, g, c.k + 2), boxTx = textOn(t, solid(boxBg), 3);
  return `
  <div class="abs" style="inset:0;background:${g.css}"></div>
  <div class="abs" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${top}px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end" class="cond"><span style="font-size:30px;color:${tx}">${esc(d.label)}</span><span style="font-size:24px;color:${tx}">${esc(date)}</span></div>
    <div style="margin-top:14px">${rules}</div>
  </div>
  ${photo(item.photo, `position:absolute;inset-inline-start:${M}px;top:${top + 90}px;width:${colW}px;height:${story ? 760 : 660}px;border-radius:${8 * t.radius}px`)}
  <div class="abs" style="inset-inline-start:${M}px;top:${top + 90 + (story ? 760 : 660) + 22}px;width:${colW}px;background:${boxBg};color:${boxTx};border-radius:${8 * t.radius}px;padding:16px 22px">
    <div class="disp" style="font-size:calc(${story ? 120 : 96}px * var(--dk));line-height:1">${esc(d.stat)}</div>
    <div class="txt" style="font-size:30px;font-weight:700;line-height:1.2">${esc(d.statLabel)}</div></div>
  <div class="abs fit" style="inset-inline-start:${M + colW + gap}px;inset-inline-end:${M}px;top:${top + 90}px;bottom:${FB(story)}px;border-inline-start:3px solid ${rgba(tx === "#FFFFFF" || isLight(solid(tx)) ? "#FFFFFF" : "#000000", 0.18)};padding-inline-start:${gap}px">
    <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 86 : 72}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [c2, c4], "ink", undefined, { t, g })}</div>
    <div style="width:120px;height:8px;background:${G(t.gradients.hero)};margin:28px 0 24px;border-radius:4px"></div>
    <div class="txt" style="font-size:${story ? 42 : 36}px;color:${tx}">${esc(d.summary)}</div>
  </div>
  ${foot(c, { x: M, right: (gg, tx) => `<span class="cond" style="font-size:22px;color:${tx};opacity:.9">${esc(d.source)}</span>` })}`;
}
export const FACT_LAYOUTS = { F1: ["Hero number", F1], F2: ["Photo top, text bottom", F2], F3: ["Diagonal split", F3], F4: ["Framed card on rings", F4], F5: ["Full bleed photo", F5], F6: ["Editorial columns", F6] };
