// rang 06c · five EDUCATION layouts (E1, E2, E3, E5, E6; E4 removed by the owner). Every layout has: cover, step (the
// inner slide of the kind), close, and a story 9:16. Port of _claude/design-input/rang-06/proposal/edu.mjs (approved
// 8 Dec 2026); the values are the ones of LAYOUTS.md.
import { photo, textOn, colOn, gradOn, solid, minR, isLight, rgba, G, UPPER, foot, FB, CB, vivid, apart, markCols, esc, UNDER_OK } from "./base.mjs";
import { hl, cols } from "./facts.mjs";
const up = t => UPPER.has(t.fonts.display) ? "up" : "";
const dir = rtl => rtl ? -1 : 1;
// ---- the content of each kind as a list of fields (same for every layout; layouts only arrange them)
const two = n => String(n).padStart(2, "0");
export function fields(kind, d, story, c = {}) {
  let f;
  if (kind === "law") f = [{ label: d.ruleLabel, text: d.body, role: "body" }, { label: d.refLabel, text: d.ref, role: "ref" }];
  else if (kind === "term") f = [{ role: "hero", text: d.term }, { role: "sub", text: d.full }, { label: d.defLabel, text: d.definition, role: "body" }, { label: d.exLabel, text: d.example, role: "quote" }];
  else if (kind === "myth") f = [{ label: d.mythLabel, text: d.myth, role: "myth" }, { label: d.factLabel, text: d.fact, role: "body" }];
  else if (kind === "number") f = [{ role: "heroNum", text: d.number }, { role: "sub", text: d.unit }, { role: "tag", text: d.label }, { role: "body", text: d.body }];
  else if (kind === "checklist") {
    if (story) return d.steps.map((s, i) => ({ role: "item", n: i + 1, text: s.title }));
    // one step per slide: «03 / 06», the step title, its body (the step shown is c.step, default the last one)
    const n = d.steps.length, i = Math.min(n - 1, Math.max(0, c.step ?? n - 1)), s = d.steps[i];
    f = [{ role: "stepNo", text: `${two(i + 1)} / ${two(n)}` }, { role: "title", text: s.title }, { role: "body", text: s.body }];
  }
  // a field the item does not carry is left out (the layout closes the gap)
  return (f || []).filter(x => x.text != null && String(x.text).trim() !== "");
}
// one field drawn with the layout's colours. sz scales for stories.
export function fieldHtml(f, c, col, tx, k, sz = 1, opts = {}) {
  const { t, g } = c; const s = v => Math.round(v * sz);
  const lab = f.label ? `<div class="cond" style="font-size:calc(${s(26)}px * var(--gs,1));color:${col};margin-bottom:${s(10)}px">${esc(f.label)}</div>` : "";
  switch (f.role) {
    case "hero": return `<div class="disp fitw ${up(t)}" style="white-space:nowrap;font-size:calc(${s(opts.hero ?? 116)}px * var(--dk) * var(--gs,1));line-height:1;color:${col}">${esc(f.text)}</div>`;
    case "heroNum": { const n = opts.numStops; return `<div class="disp fitw" style="font-size:calc(${s(opts.heroNum ?? 200)}px * var(--dk) * var(--gs,1));line-height:1;white-space:nowrap;${n ? `background:${G(n, 100)};-webkit-background-clip:text;color:transparent` : `color:${col}`}">${esc(f.text)}</div>`; }
    case "sub": return `<div class="txt" style="font-size:calc(${s(40)}px * var(--gs,1));font-weight:700;line-height:1.2;color:${tx}">${esc(f.text)}</div>`;
    case "tag": return `<div class="cond" style="font-size:calc(${s(24)}px * var(--gs,1));color:${col}">${esc(f.text)}</div>`;
    case "body": return `<div>${lab}<div class="txt" style="font-size:calc(${s(opts.body ?? 38)}px * var(--gs,1));color:${tx}">${esc(f.text)}</div></div>`;
    case "ref": return `<div>${lab}<div class="txt" style="font-size:calc(${s(30)}px * var(--gs,1));font-weight:600;color:${tx};border-inline-start:6px solid ${col};padding-inline-start:${s(18)}px">${esc(f.text)}</div></div>`;
    case "quote": return `<div>${lab}<div class="txt" style="font-size:calc(${s(34)}px * var(--gs,1));font-style:${c.rtl ? "normal" : "italic"};color:${tx};border-inline-start:6px solid ${col};padding-inline-start:${s(18)}px">${esc(f.text)}</div></div>`;
    case "myth": return `<div style="border:${s(5)}px dashed ${col};border-radius:${s(18)}px;padding:${s(22)}px ${s(26)}px">${lab}<div class="disp ${up(t)}" style="font-size:calc(${s(52)}px * var(--dk) * var(--gs,1));line-height:1.18;color:${tx}">${esc(f.text)}</div></div>`;
    case "stepNo": return `<div class="disp fitw" style="white-space:nowrap;font-size:calc(${s(opts.stepNo ?? 150)}px * var(--dk) * var(--gs,1));line-height:1;color:${col}">${esc(f.text)}</div>`;
    case "title": return `<div class="disp ${up(t)}" style="font-size:calc(${s(72)}px * var(--dk) * var(--gs,1));color:${tx}">${esc(f.text)}</div>`;
    case "item": return `<div style="display:flex;gap:${s(20)}px;align-items:baseline"><span class="disp" style="font-size:calc(${s(56)}px * var(--dk) * var(--gs,1));color:${col};min-width:${s(70)}px">${f.n}</span><span class="txt" style="font-size:calc(${s(38)}px * var(--gs,1));font-weight:700;color:${tx}">${esc(f.text)}</span></div>`;
  }
}
const kindTag = (c, bg, size = 28) => { if (minR(bg, c.g) < 1.6) bg = markCols(c.t, c.g)[0]; const fg = textOn(c.t, solid(bg), 4.5); return `<span class="cond" style="display:inline-block;background:${bg};color:${fg};font-size:${size}px;padding:${size * 0.45}px ${size * 0.8}px ${size * 0.38}px;border-radius:${8 * c.t.radius}px">${esc(c.d.kind)}</span>`; };
const dots = (c, n, i, col, dim) => `<div style="display:flex;gap:12px">${Array.from({ length: n }, (_, k) => `<i style="display:block;width:${k === i ? 44 : 14}px;height:14px;border-radius:7px;background:${k === i ? col : dim}"></i>`).join("")}</div>`;
const slideIx = c => c.slide === "cover" ? 0 : c.slide === "step" ? 1 : 2;
const nSlides = c => c.of ?? (c.kind === "checklist" ? c.d.steps.length + 2 : 3);
const slideNo = c => c.slideNo ?? (c.slide === "cover" ? 0 : c.slide === "close" ? nSlides(c) - 1 : c.kind === "checklist" ? 1 + (c.step ?? c.d.steps.length - 1) : nSlides(c) - 2);
// dots: the active dot takes a colour of the set that reads on the footer ground (white band or frame ground)
const dotsOn = c => (gg, tx) => c.story ? "" : dots(c, nSlides(c), slideNo(c), (vivid(gg) ? textOn(c.t, gg) : colOn(c.t, gg, c.k, 3)), rgba(isLight(gg) ? "#000000" : "#FFFFFF", 0.28));
function footer(c, M, o = {}) { return foot(c, { x: M, right: dotsOn(c), ...o }); }
const numStops = (t, g) => gradOn(t, "number", g) ?? gradOn(t, "hero", g);

// ---------- E1 TAB CARDS ----------
export function E1(c) {
  const { t, g, d, W, H, rtl, item, story, slide, kind } = c;
  const cardBg = isLight(g) ? (isLight(solid(t.palette.ink)) ? t.palette.paper : t.palette.ink) : (isLight(solid(t.palette.paper)) ? t.palette.paper : t.palette.ink);
  const cg = solid(cardBg), ctx = textOn(t, cg), [c1, c2, c3] = cols(t, cg, c.k, 3);
  const M = 64, top = story ? 280 : 170, bot = CB(story);
  const tabC = t.colors[c.k % t.colors.length], back1 = t.colors[(c.k + 1) % t.colors.length], back2 = t.colors[(c.k + 2) % t.colors.length];
  const back = `<div class="abs" style="inset-inline-start:${M + 26}px;inset-inline-end:${M - 10}px;top:${top - 10}px;bottom:${bot - 30}px;background:${back2};border-radius:${24 * t.radius}px;transform:rotate(${3 * dir(rtl)}deg)"></div>
    <div class="abs" style="inset-inline-start:${M - 14}px;inset-inline-end:${M + 18}px;top:${top}px;bottom:${bot - 14}px;background:${back1};border-radius:${24 * t.radius}px;transform:rotate(${-2 * dir(rtl)}deg)"></div>`;
  let inner = "";
  const tab = `<div class="abs" style="inset-inline-start:40px;top:-34px">${kindTag(c, tabC, 30)}</div>`;
  if (slide === "cover" || (story && false)) {
    inner = `${photo(item.photo, `position:absolute;left:24px;right:24px;top:24px;height:${story ? 640 : 470}px;border-radius:${18 * t.radius}px`)}
      <div class="abs fit" style="inset-inline-start:48px;inset-inline-end:48px;top:${(story ? 640 : 470) + 64}px;bottom:36px">
        <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 84 : 70}px * var(--dk));color:${ctx}">${hl(d.headline, d.hl, [c1, c2], "ink", undefined, { t, g: cg })}</div>
        ${d.about ? `<div class="txt" style="font-size:${story ? 38 : 34}px;font-weight:700;margin-top:22px;color:${c3}">${esc(d.about)}</div>` : ""}</div>`;
  } else if (slide === "close") {
    inner = `<div class="abs fit" style="inset:60px 48px 40px;display:flex;flex-direction:column;justify-content:center;gap:34px">
      <div class="disp ${up(t)}" style="font-size:calc(96px * var(--dk));color:${ctx}">${esc(c.close.save)}</div>
      <div style="height:12px;display:flex;gap:10px">${t.colors.map(x => `<i style="flex:1;background:${x};border-radius:6px"></i>`).join("")}</div>
      <div class="txt" style="font-size:46px;font-weight:700;color:${ctx}">${hl(c.close.cta(item.kw), [item.kw], [c1], "ink", undefined, { t, g: cg })}</div>
      <div class="cond" style="font-size:28px;color:${c2}">${esc(c.close.follow)}</div></div>`;
  } else {
    const fs = fields(kind, d, story, c); const sz = 1;
    const ns = numStops(t, cg);
    const head = story ? `${d.about ? `<div class="txt" style="font-size:36px;font-weight:700;color:${c3}">${esc(d.about)}</div>` : ""}` : "";
    const ph = story ? photo(item.photo, `width:100%;height:190px;border-radius:${16 * t.radius}px;flex:none`) : "";
    inner = `<div class="abs fit grow" style="inset:64px 48px 36px;display:flex;flex-direction:column;gap:${story ? 24 : 26}px">${ph}${head}${fs.map((f, i) => fieldHtml(f, c, [c1, c2, c3][i % 3], ctx, i, sz, { numStops: ns })).join("")}</div>`;
  }
  return `<div class="abs" style="inset:0;background:${g.css}"></div>${back}
    <div class="abs" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${top}px;bottom:${bot}px;background:${cardBg};border-radius:${24 * t.radius}px;box-shadow:0 30px 70px rgba(0,0,0,.28)">${tab}${inner}</div>
    ${footer(c, M)}`;
}

// ---------- E2 POSTER: GIANT TYPE ----------
export function E2(c) {
  const { t, g, d, W, H, rtl, item, story, slide, kind } = c;
  const tx = textOn(t, g), [c1, c2, c3, c4] = cols(t, g, c.k, 4); const ns = numStops(t, g); const M = 72;
  const top = story ? 260 : 150, bot = FB(story);
  const giant = (txt, size) => `<div class="disp fitw ${up(t)}" style="white-space:nowrap;font-size:calc(${size}px * var(--dk));line-height:.92;${ns ? `background:${G(ns, 100)};-webkit-background-clip:text;color:transparent` : `color:${c1}`}">${esc(txt)}</div>`;
  if (slide === "cover") {
    const d0 = story ? 720 : 520; const sh = rtl && !story ? 96 : 0; // Arabic posts: the circle is on the badge side, it starts below the badge
    return `<div class="abs" style="inset:0;background:${g.css}"></div>
      ${t.colors.slice(0, 4).map((x, i) => `<div class="abs" style="inset-inline-end:${-d0 * 0.28 - 18 - i * 22}px;top:${top - 40 - i * 22 + sh}px;width:${d0 + 36 + i * 44}px;height:${d0 + 36 + i * 44}px;border-radius:50%;border:${8 - i * 1.5}px solid ${x}"></div>`).join("")}
      ${photo(item.photo, `position:absolute;inset-inline-end:${-d0 * 0.28}px;top:${top - 22 + sh}px;width:${d0}px;height:${d0}px;border-radius:50%`)}
      <div class="abs" style="inset-inline-start:${M}px;top:${top + 20}px">${kindTag(c, t.colors[c.k % t.colors.length], 30)}</div>
      <div class="abs fit" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${top + d0 - 20}px;bottom:${bot}px;display:flex;flex-direction:column;justify-content:flex-end">
        <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 118 : 84}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [c2, c3], "ink", undefined, { t, g })}</div>
        ${d.about ? `<div class="txt" style="font-size:${story ? 40 : 36}px;font-weight:700;margin-top:20px;color:${c4}">${esc(d.about)}</div>` : ""}</div>
      ${footer(c, M)}`;
  }
  if (slide === "close") {
    return `<div class="abs" style="inset:0;background:${g.css}"></div>
      <div class="abs fit" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${top}px;bottom:${bot}px;display:flex;flex-direction:column;justify-content:center;gap:30px">
        <div class="cond" style="font-size:34px;color:${tx}">${rtl ? "علّق" : "COMMENT"}</div>
        ${giant(item.kw, 220)}
        <div class="txt" style="font-size:44px;font-weight:700;color:${tx}">${esc(c.close.cta(item.kw))}</div>
        <div class="disp ${up(t)}" style="font-size:calc(60px * var(--dk));color:${c2}">${esc(c.close.save)}</div></div>
      ${footer(c, M)}`;
  }
  // step: the giant element of the kind, then the rest
  const fs = fields(kind, d, story, c); const sz = 1;
  const big = { law: d.big ? { text: d.big, size: 300 } : null, myth: { text: d.mythLabel, size: 190 }, term: null, number: null, checklist: null }[kind];
  const ph = story ? `<div style="display:flex;gap:28px;align-items:center">${photo(item.photo, `width:200px;height:200px;border-radius:50%;flex:none`)}${d.about ? `<div class="txt" style="font-size:38px;font-weight:700;color:${c3}">${esc(d.about)}</div>` : ""}</div>` : "";
  return `<div class="abs" style="inset:0;background:${g.css}"></div>
    <div class="abs" style="inset-inline-start:${M}px;top:${top}px">${kindTag(c, t.colors[c.k % t.colors.length], 28)}</div>
    <div class="abs fit grow" style="inset-inline-start:${M}px;inset-inline-end:${M}px;top:${top + 80}px;bottom:${bot}px;display:flex;flex-direction:column;gap:${story ? 30 : 24}px">
      ${ph}${big ? giant(big.text, big.size) : ""}
      ${fs.map((f, i) => fieldHtml(f, c, [c2, c3, c4][i % 3], tx, i, sz, { numStops: ns, hero: 140, heroNum: 250, stepNo: 210 })).join("")}</div>
    ${footer(c, M)}`;
}

// ---------- E3 SPLIT PANEL ----------
export function E3(c) {
  const { t, g, d, W, H, rtl, item, story, slide, kind } = c;
  const tx = textOn(t, g), [c1, c2, c3] = cols(t, g, c.k, 3); const ns = numStops(t, g);
  const PW = story ? 0 : 380, M = 60, top = story ? 260 : 140, bot = FB(story);
  const panelC = apart(t, g, c.k), pTx = textOn(t, solid(panelC), 3);
  const vert = (txt, size) => `<div class="disp ${up(t)}" style="font-size:${size}px;color:${pTx};${rtl ? "" : "writing-mode:vertical-rl;transform:rotate(180deg);"}line-height:1;white-space:nowrap">${esc(txt)}</div>`;
  // the panel: photo on the cover, the kind colour with the kind word on the inner slides
  let panel;
  if (story) {
    panel = `${photo(item.photo, `position:absolute;left:0;right:0;top:0;height:${slide === "cover" ? 900 : 480}px`, UNDER_OK)}
      <div class="abs" style="left:0;right:0;top:${slide === "cover" ? 900 : 480}px;height:20px;display:flex">${t.colors.map(x => `<i style="flex:1;background:${x}"></i>`).join("")}</div>`;
  } else if (slide === "cover") {
    panel = `${photo(item.photo, `position:absolute;inset-inline-start:0;top:0;bottom:0;width:${PW}px`, UNDER_OK)}
      <div class="abs" ${UNDER_OK} style="inset-inline-start:${PW}px;top:0;bottom:0;width:18px;display:flex;flex-direction:column">${t.colors.map(x => `<i style="flex:1;background:${x}"></i>`).join("")}</div>`;
  } else {
    panel = `<div class="abs" ${UNDER_OK} style="inset-inline-start:0;top:0;bottom:0;width:${PW}px;background:${panelC};display:flex;align-items:flex-end;justify-content:center;padding-bottom:150px">${rtl ? `<div class="disp" style="font-size:96px;color:${pTx};position:absolute;top:160px">${esc(d.kind)}</div>` : vert(d.kind, 150)}</div>
      <div class="abs" ${UNDER_OK} style="inset-inline-start:${PW}px;top:0;bottom:0;width:18px;display:flex;flex-direction:column">${t.colors.filter(x => x !== panelC).map(x => `<i style="flex:1;background:${x}"></i>`).join("")}</div>`;
  }
  const X = story ? M : PW + 18 + 54; const fs = fields(kind, d, story, c); const sz = 1;
  let body;
  if (slide === "cover") body = `<div>${kindTag(c, panelC, 28)}</div>
      <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 96 : 76}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [c2, c3], "ink", undefined, { t, g })}</div>
      ${d.about ? `<div class="txt" style="font-size:${story ? 40 : 34}px;font-weight:700;color:${c3}">${esc(d.about)}</div>` : ""}`;
  else if (slide === "close") body = `<div class="disp ${up(t)}" style="font-size:calc(86px * var(--dk));color:${tx}">${esc(c.close.save)}</div>
      <div class="txt" style="font-size:42px;font-weight:700;color:${tx}">${hl(c.close.cta(item.kw), [item.kw], [c1], "ink", undefined, { t, g })}</div>
      <div class="cond" style="font-size:28px;color:${c2}">${esc(c.close.follow)}</div>`;
  else body = (story ? `<div style="display:flex;gap:20px;align-items:center">${kindTag(c, panelC, 28)}${d.about ? `<span class="txt" style="font-size:34px;font-weight:700;color:${c3}">${esc(d.about)}</span>` : ""}</div>` : "") + fs.map((f, i) => fieldHtml(f, c, [c1, c2, c3][i % 3], tx, i, sz, { numStops: ns, hero: 104, heroNum: 190, stepNo: 150, body: 36 })).join("");
  const T = story ? (slide === "cover" ? 960 : 540) : top;
  return `<div class="abs" style="inset:0;background:${g.css}"></div>${panel}
    <div class="abs fit ${slide === "step" ? "grow" : ""}" style="inset-inline-start:${X}px;inset-inline-end:${M}px;top:${T}px;bottom:${bot}px;display:flex;flex-direction:column;gap:${story ? 28 : 26}px;${slide === "close" ? "justify-content:center" : ""}">${body}</div>
    ${foot(c, { x: X, xe: M, right: dotsOn(c) })}`;
}

// ---------- E5 RAIL WITH COLOUR NODES ----------
export function E5(c) {
  const { t, g, d, W, H, rtl, item, story, slide, kind } = c;
  const tx = textOn(t, g), cs = cols(t, g, c.k, 5); const ns = numStops(t, g);
  const M = 72, X = M + 56, top = story ? 260 : 150, bot = FB(story);
  const node = (col, n) => `<div class="abs" style="inset-inline-start:${-56 - 3}px;top:6px;width:36px;height:36px;border-radius:50%;background:${col};box-shadow:0 0 0 8px ${rgba(col, 0.25)}"></div>`;
  const rail = `<div class="abs" style="inset-inline-start:${M + 15}px;top:${top}px;bottom:${bot}px;width:6px;border-radius:3px;background:${G(t.colors, 180)}"></div>`;
  let items;
  if (slide === "cover") {
    const archH = story ? 700 : 470;
    items = `<div style="position:relative">${node(cs[0])}${kindTag(c, t.colors[c.k % t.colors.length], 28)}</div>
      ${photo(item.photo, `width:100%;height:${archH}px;border-radius:${300}px ${300}px ${20 * t.radius}px ${20 * t.radius}px;flex:none`)}
      <div style="position:relative">${node(cs[1])}<div class="disp ${up(t)} hl" style="font-size:calc(${story ? 92 : 72}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [cs[2], cs[3]], "ink", undefined, { t, g })}</div></div>
      ${d.about ? `<div style="position:relative">${node(cs[4])}<div class="txt" style="font-size:${story ? 38 : 34}px;font-weight:700;color:${tx}">${esc(d.about)}</div></div>` : ""}`;
  } else if (slide === "close") {
    items = [`<div class="disp ${up(t)}" style="font-size:calc(90px * var(--dk));color:${tx}">${esc(c.close.save)}</div>`, `<div class="txt" style="font-size:44px;font-weight:700;color:${tx}">${hl(c.close.cta(item.kw), [item.kw], [cs[1]], "ink", undefined, { t, g })}</div>`, `<div class="cond" style="font-size:30px;color:${cs[2]}">${esc(c.close.follow)}</div>`].map((h, i) => `<div style="position:relative">${node(cs[i])}${h}</div>`).join("");
  } else {
    const fs = fields(kind, d, story, c); const sz = 1;
    const head = story ? `<div style="position:relative;display:flex;gap:24px;align-items:center">${node(cs[4])}${photo(item.photo, `width:200px;height:200px;border-radius:50%;flex:none`)}${d.about ? `<div class="txt" style="font-size:36px;font-weight:700;color:${cs[3]}">${esc(d.about)}</div>` : ""}</div>` : "";
    items = `<div style="position:relative">${node(cs[0])}${kindTag(c, t.colors[c.k % t.colors.length], 28)}</div>` + head + fs.map((f, i) => `<div style="position:relative">${node(cs[(i + 1) % 5])}${fieldHtml(f, c, cs[(i + 1) % 5], tx, i, sz, { numStops: ns, hero: 112, heroNum: 210, stepNo: 160, body: 37 })}</div>`).join("");
  }
  return `<div class="abs" style="inset:0;background:${g.css}"></div>${rail}
    <div class="abs fit ${slide === "step" ? "grow" : ""}" style="inset-inline-start:${X}px;inset-inline-end:${M}px;top:${top}px;bottom:${bot}px;display:flex;flex-direction:column;gap:${story ? 34 : 26}px;padding-top:4px;${slide === "close" ? "justify-content:center" : ""}">${items}</div>
    ${footer(c, M)}`;
}

// ---------- E6 MAGAZINE ARCH, CENTRED ----------
export function E6(c) {
  const { t, g, d, W, H, rtl, item, story, slide, kind } = c;
  const tx = textOn(t, g), cs = cols(t, g, c.k, 4); const ns = numStops(t, g);
  const M = 80, top = story ? 250 : 120, bot = FB(story);
  const diamond = (col) => `<div style="display:flex;justify-content:center;gap:16px">${t.colors.slice(0, 5).map(x => `<i style="display:block;width:16px;height:16px;transform:rotate(45deg);background:${x}"></i>`).join("")}</div>`;
  const archW = story ? 760 : 600, archH = story ? 820 : 560;
  if (slide === "cover") {
    return `<div class="abs" style="inset:0;background:${g.css}"></div>
      <div class="abs" style="left:${(W - archW) / 2 - 22}px;top:${top - 22}px;width:${archW + 44}px;height:${archH + 22}px;border-radius:${(archW + 44) / 2}px ${(archW + 44) / 2}px 0 0;background:${G(t.gradients.hero, 180)}"></div>
      ${photo(item.photo, `position:absolute;left:${(W - archW) / 2}px;top:${top}px;width:${archW}px;height:${archH}px;border-radius:${archW / 2}px ${archW / 2}px 0 0`)}
      <div class="abs" style="left:0;right:0;top:${top + archH - 30}px;display:flex;justify-content:center">${kindTag(c, t.colors[c.k % t.colors.length], 30)}</div>
      <div class="abs fit" style="left:${M}px;right:${M}px;top:${top + archH + 60}px;bottom:${bot}px;text-align:center">
        <div class="disp ${up(t)} hl" style="font-size:calc(${story ? 90 : 70}px * var(--dk));color:${tx}">${hl(d.headline, d.hl, [cs[1], cs[2]], "ink", undefined, { t, g })}</div>
        ${d.about ? `<div class="txt" style="font-size:${story ? 38 : 32}px;font-weight:700;margin-top:20px;color:${cs[3]}">${esc(d.about)}</div>` : ""}</div>
      ${foot(c, { align: "centre" })}`;
  }
  let inner;
  if (slide === "close") inner = `<div style="display:flex;flex-direction:column;justify-content:center;gap:30px;height:100%">${diamond()}<div class="disp ${up(t)}" style="font-size:calc(92px * var(--dk));color:${tx}">${esc(c.close.save)}</div><div class="txt" style="font-size:42px;font-weight:700;color:${tx}">${hl(c.close.cta(item.kw), [item.kw], [cs[1]], "ink", undefined, { t, g })}</div><div class="cond" style="font-size:28px;color:${cs[2]}">${esc(c.close.follow)}</div>${diamond()}</div>`;
  else {
    const fs = fields(kind, d, story, c); const sz = 1;
    const head = story ? `${photo(item.photo, `width:300px;height:150px;margin:0 auto;border-radius:180px 180px ${16 * t.radius}px ${16 * t.radius}px;flex:none`)}${d.about ? `<div class="txt" style="font-size:36px;font-weight:700;color:${cs[3]}">${esc(d.about)}</div>` : ""}` : "";
    inner = `<div style="display:flex;flex-direction:column;gap:${story ? 18 : 24}px;align-items:stretch;justify-content:center;min-height:100%">${head}<div>${kindTag(c, t.colors[c.k % t.colors.length], 28)}</div>${fs.map((f, i) => fieldHtml(f, c, cs[(i + 1) % 4], tx, i, sz, { numStops: ns, hero: 120, heroNum: 220, stepNo: 180, body: 37 }) + (i < fs.length - 1 && !["hero", "heroNum", "stepNo", "item"].includes(f.role) ? diamond() : "")).join("")}</div>`;
  }
  return `<div class="abs" style="inset:0;background:${g.css}"></div>
    <div class="abs" ${UNDER_OK} style="left:0;right:0;top:0;height:14px;display:flex">${t.colors.map(x => `<i style="flex:1;background:${x}"></i>`).join("")}</div>
    <div class="abs fit ${slide === "step" ? "grow" : ""}" style="left:${M}px;right:${M}px;top:${top + (slide === "close" || story ? 0 : 30)}px;bottom:${bot}px;text-align:center">${inner}</div>
    ${foot(c, { align: "centre", right: dotsOn(c) })}`;
}
export const EDU_LAYOUTS = { E1: ["Tab cards", E1], E2: ["Giant type poster", E2], E3: ["Split panel", E3], E5: ["Colour rail", E5], E6: ["Magazine arch", E6] };
