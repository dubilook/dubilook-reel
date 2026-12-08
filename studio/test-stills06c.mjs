// rang 06c stills: the rules that need no browser, plus (with a matrix folder) every rendered frame against rotation.json.
//   node studio/test-stills06c.mjs [matrixOutDir]
import fs from "node:fs";
import path from "node:path";
import { TH, THEME_ORDER, AR_DIGITS, digits, groundOf, tail, TAIL, TAIL_TOP } from "./rang06c/base.mjs";
import { frameHtml } from "./rang06c/render.mjs";
import { ROT, FACT_LAYOUTS, EDU_LAYOUTS, isAllowed, assertAllowed, blockedByRule, makeRotation } from "./rang06c/rotation.mjs";
import { statOf, factFields, eduFields, dateLine, figuresOf, rivalFigure, figureClash, factEligible } from "./rang06c/map.mjs";
import { newsKey } from "./rang06c/stills.mjs";

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log("  ✗ " + m); } };
const throws = (fn) => { try { fn(); return false; } catch { return true; } };
const LAYOUTS = [...FACT_LAYOUTS, ...EDU_LAYOUTS];

// 1. one theme list: the engine's themes are exactly the active 12 of rotation.json, in the same order
ok(JSON.stringify(THEME_ORDER) === JSON.stringify(ROT.themes), "theme order differs from rotation.json: " + THEME_ORDER.join());
ok(THEME_ORDER.length === 12 && THEME_ORDER.every((t) => TH[t] && TH[t].name === t), "12 themes expected");
ok(!TH.launchNight && !TH.limeGrape, "a removed theme is still in the theme file");

// 2. rotation.json says the same as rules B1 to B8 computed here, for every layout × theme × ground entry
let combos = 0, blocked = 0, drift = [];
for (const L of LAYOUTS) for (const t of THEME_ORDER) for (let gi = 0; gi < TH[t].groundCycle.length; gi++) {
  combos++;
  const rule = blockedByRule(L, t, gi), list = isAllowed(L, t, gi);
  if (rule) blocked++;
  if (!!rule === list) drift.push(`${L} ${t} ${gi}: json ${list ? "allows" : "blocks"}, rules say ${rule || "allowed"}`);
  // 3. a blocked combination is refused, an allowed one passes
  ok(throws(() => assertAllowed(L, t, gi)) === !list, `assertAllowed ${L} ${t} ${gi}`);
}
ok(drift.length === 0, "rotation.json and rules B1 to B8 disagree:\n    " + drift.slice(0, 12).join("\n    "));
console.log(`  ${combos} combinations, ${blocked} blocked by a rule, ${combos - blocked} allowed`);
ok(throws(() => assertAllowed("E4", "lab", 0)), "E4 (removed layout) is not refused");
ok(throws(() => assertAllowed("F1", "launchNight", 0)), "a removed theme is not refused");
ok(throws(() => assertAllowed("F6", "poppy", 0)), "F6 outside the Anton themes is not refused");
ok(!Object.keys(ROT.allowedGroundEntries.E1 || {}).some((t) => t === "freshMorning" && ROT.allowedGroundEntries.E1[t].length), "E1 × freshMorning must stay blocked");
ok(!(ROT.allowedGroundEntries.E3.statsAurora || []).length, "E3 × statsAurora must stay blocked");
ok(throws(() => makeRotation({ day: "2026-12-08" }).pick("fact", { key: "x", force: { layout: "F6", theme: "poppy", ground: 0 } })), "a blocked override is not refused");

// 4. the rotation: same input, same picks; one pick per news; a theme once a day; every pick allowed; variety over days
const run = (day, history) => { const r = makeRotation({ day, history }); return ["a", "b", "c", "a", "d", "e", "f"].map((k) => r.pick("fact", { key: k })).concat(["x", "y"].map((k) => r.pick("edu", { key: k }))); };
ok(JSON.stringify(run("2026-12-08")) === JSON.stringify(run("2026-12-08")), "same day and input give different picks");
const p = run("2026-12-08");
ok(JSON.stringify(p[0]) === JSON.stringify(p[3]), "the same news got two different picks (post and story must match)");
ok(new Set(p.filter((_, i) => i !== 3).map((x) => x.theme)).size === 8, "a theme was used twice on one day: " + p.map((x) => x.theme).join());
ok(new Set([p[0], p[1], p[2]].map((x) => x.layout)).size === 3, "neighbouring news share a layout");
ok(p.every((x) => isAllowed(x.layout, x.theme, x.ground)), "the rotation picked a blocked combination");
const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(8 + i).padStart(2, "0")}`);
let all = [], prevTheme = null, repeatLead = 0;
for (const d of days) { const q = run(d); if (q[0].theme === prevTheme) repeatLead++; prevTheme = q[0].theme; all.push(...q); ok(q.every((x) => isAllowed(x.layout, x.theme, x.ground)), d + ": blocked pick"); }
// without the shared history the walk restarts from a day seed, so two days may open on the same theme (F6 only allows three);
// «continues across days» (ROTATION.md §3) is exact only when the site sends `history`
console.log(`  14 days without history: ${repeatLead} day(s) open on the theme of the day before`);
ok(new Set(all.map((x) => x.theme)).size === 12, "14 days do not reach all 12 themes");
ok(FACT_LAYOUTS.every((L) => all.some((x) => x.layout === L)) && EDU_LAYOUTS.every((L) => all.some((x) => x.layout === L)), "14 days do not reach every layout");
// F1 and F6 draw a hero figure: an item without one never gets them
const r2 = makeRotation({ day: "2026-12-08" });
for (let i = 0; i < 12; i++) { const x = r2.pick("fact", { key: "n" + i, eligible: (L) => L !== "F1" && L !== "F6" }); ok(x.layout !== "F1" && x.layout !== "F6", "an item without a figure got " + x.layout); }
// with history the rotation continues after what was used last, across formats
const h = [{ day: "2026-12-07", format: "reel", lang: "en", key: "k", layout: "F3", theme: "lab", ground: 0 }];
const withH = makeRotation({ day: "2026-12-08", history: h }).pick("fact", { key: "a" });
ok(withH.theme !== "lab", "yesterday's last theme (from the shared history) came back first");

// 5. content rules of the mapping
ok(AR_DIGITS === "latin", "AR_DIGITS must be latin (owner, 8 Dec 2026)");
ok(digits("٪١٢ و ۱۲۳", true) === "%12 و 123" && digits("٪١٢", false) === "٪١٢", "digits(): Arabic Indic and Persian digits become Latin in RTL only: " + digits("٪١٢ و ۱۲۳", true));
ok(statOf({ headline: "Dubai Marina rents climb 12% in a year", red: ["12%"] })?.stat === "12%", "a plain figure is the hero number");
ok(statOf({ headline: "Prices rise about 12% this year", red: ["12%"] }) === null, "«about 12%» must not be lifted out as a bare figure");
ok(statOf({ headline: "ترتفع الإيجارات نحو 12% هذا العام", red: ["12%"] }) === null, "«نحو 12%» must not be lifted out as a bare figure");
ok(statOf({ headline: "Rents climb", red: ["climb"], stat: "9%", statLabel: "in a year" })?.stat === "9%", "the site's own stat wins");
const ff = factFields({ type: "news", category: "property", lang: "ar", headline: "ارتفاع ١٢٪", red: ["١٢٪"], summary: "نص", source: "Gulf Today", date: "2026-10-27" });
ok(!/[٠-٩۰-۹]/.test(JSON.stringify(ff)), "Arabic fields still carry Arabic Indic digits: " + JSON.stringify(ff));
ok(dateLine("2026-10-27", false) === "27 OCT 2026" && /27/.test(dateLine("2026-10-27", true)), "dateLine");
ok(eduFields({ kind: "law", headline: "Your landlord needs 90 days notice", red: ["90 days"], body: "b", ref: "r" }).big === "90", "law: the giant is the law's own short figure");
ok(throws(() => eduFields({ kind: "quiz", headline: "x" })), "an unknown education kind is not refused");
const A = { type: "news", headline: "Rents climb 12% in Marina", source: "Gulf News", date: "2026-10-27" };
ok(newsKey(A) === newsKey({ ...A, lang: "ar", headline: "ارتفاع الإيجارات 12% في مارينا" }), "the Arabic twin of a news has another key (it would get another look)");
const dash = /\s[—–-]\s/;
ok(![ff.label, ff.source, dateLine("2026-10-27", false)].some((x) => dash.test(x)), "a dash between words in a written text");
// «DubiLook™»: the logo carries the mark once
const baseSrc = fs.readFileSync(new URL("./rang06c/base.mjs", import.meta.url), "utf8");
ok(/<sup>™<\/sup>|™/.test(baseSrc), "the logo has no ™");
// every theme: each ground entry resolves, fonts exist on disk (Latin, numbers, Arabic)
const DATA = JSON.parse(fs.readFileSync(new URL("./rang06c/themes06c.json", import.meta.url), "utf8"));
for (const f of DATA.faces) ok(fs.existsSync(new URL("./rang06c/fonts/" + f.file, import.meta.url)), "font file missing: " + f.file);
for (const t of THEME_ORDER) {
  ok(TH[t].groundCycle.every((_, i) => groundOf(TH[t], i).stops.length), t + ": a ground does not resolve");
  ok(DATA.faces.some((f) => f.family === TH[t].rtlDisplayFamily) && DATA.faces.some((f) => f.family === TH[t].fontsRtl.text && f.range), t + ": no Arabic face");
}

// 5b. [harakat 09] Arabic headline weight: in the four themes whose Arabic display and text face are one family the
// headline is the regular weight (400), as in the approved rang-06c frames; the other eight keep their display file
for (const t of ["lab", "stats", "statsAurora", "statsUltra"]) {
  ok(TH[t].fontsRtl.display === TH[t].fontsRtl.text, t + ": Arabic display and text are no longer one family, check the weight rule");
  ok(TH[t].rtlDisplayWeight === 400, `${t}: Arabic headline weight is ${TH[t].rtlDisplayWeight}, the approved frames use 400`);
  const face = DATA.faces.find((f) => f.family === TH[t].rtlDisplayFamily);
  ok(face && /-arabic-400-normal\.woff2$/.test(face.file), `${t}: the Arabic headline face is not the 400 file (${face && face.file})`);
}
for (const t of THEME_ORDER.filter((x) => !["lab", "stats", "statsAurora", "statsUltra"].includes(x))) ok(TH[t].rtlDisplayWeight >= 700, `${t}: Arabic display weight ${TH[t].rtlDisplayWeight} (expected the heavy display file)`);

// 5c. [harakat 09] story tail: every layout closes the area under the logo row in a story, never in a post, without text,
// and nothing of it is drawn above TAIL_TOP (the logo row ends at 1510; the logo needs 24 px of clear space)
const sampleD = { label: "L", headline: "Rents climb 12% in Marina", hl: ["12%"], summary: "s", stat: "12%", statLabel: "in a year", source: "S", kind: "LAW", about: "a", body: "b", ref: "r", big: "90", ruleLabel: "R", refLabel: "W", steps: [{ title: "t", body: "b" }], term: "T", full: "F", definition: "D", example: "E", myth: "M", fact: "F", number: "5", unit: "u", defLabel: "d", exLabel: "e", mythLabel: "m", factLabel: "f", cta: "" };
for (const L of LAYOUTS) for (const t of THEME_ORDER) for (const lang of ["en", "ar"]) {
  const gis = ROT.allowedGroundEntries[L][t] || []; if (!gis.length) continue;
  for (const gi of gis) {
    const spec = { layout: L, theme: t, gi, lang, d: sampleD, item: { photo: { src: "x.jpg" }, kw: "KEY" }, k: 1, kind: L[0] === "E" ? "law" : undefined, slide: "step" };
    const story = frameHtml({ ...spec, fmt: "story" }), post = frameHtml({ ...spec, fmt: "post" });
    ok(story.includes(`data-tail="${TAIL[L]}"`), `${L} ${t} ${gi} ${lang}: the story has no tail`);
    ok(!post.includes("data-tail"), `${L} ${t} ${gi} ${lang}: a post got a story tail`);
  }
}
for (const motif of ["arcs", "bars", "diag"]) for (const t of THEME_ORDER) for (let gi = 0; gi < TH[t].groundCycle.length; gi++) for (const rtl of [false, true]) {
  const html = tail({ t: TH[t], g: groundOf(TH[t], gi), W: 1080, H: 1920, rtl }, motif);
  ok(html.replace(/<[^>]*>/g, "").trim() === "", `tail ${motif} ${t}: carries text`);
  // highest painted point: rings (cy - r - half stroke), slanted bands (their y values), bars (their total height)
  let top = 1920;
  for (const m of html.matchAll(/cy="(\d+)" r="(\d+)"[^>]*stroke-width="(\d+)"/g)) top = Math.min(top, +m[1] - +m[2] - +m[3] / 2);
  for (const m of html.matchAll(/px (\d+)px/g)) top = Math.min(top, +m[1]);
  for (const m of html.matchAll(/data-tail="bars" style="[^"]*height:(\d+)px/g)) top = Math.min(top, 1920 - +m[1]);
  for (const m of html.matchAll(/bottom:(\d+)px;display:flex/g)) top = Math.min(top, 1920 - +m[1] - 12);
  ok(top >= TAIL_TOP, `tail ${motif} ${t} ${gi}: starts at ${top}, above ${TAIL_TOP}`);
  ok(!/#[0-9A-Fa-f]{6}/.test(html) || [...html.matchAll(/#[0-9A-Fa-f]{6}/g)].every((m) => [...TH[t].colors, TH[t].palette.ink, TH[t].palette.paper, "#FFFFFF", "#0B0B12"].map((x) => x.toUpperCase()).includes(m[0].toUpperCase())), `tail ${motif} ${t}: a colour outside the theme`);
}

// 5d. [harakat 09] two figures of one unit (post N1 of review R08: «97%» as the giant, «71%» in the body)
const n1 = factFields({ type: "news", headline: "97% of global leaders back UAE infrastructure", red: ["97%"], summary: "HSBC found 71% of business leaders are directing infrastructure capital spending toward the UAE through 2028.", source: "x", date: "2026-11-25" });
ok(n1.stat === "97%" && rivalFigure(n1)?.raw === "71%" && figureClash(n1), "97% and 71% are not seen as a clash");
ok(!factEligible(n1)("F1") && !factEligible(n1)("F6") && factEligible(n1)("F2"), "a bare giant figure beside a rival still gets a hero figure layout");
const n2 = factFields({ type: "news", headline: "Dubai Marina rents climb 12% in a year", red: ["12% in a year"], summary: "Flats ask about AED 110,000 a year, and the best go in 7 days.", source: "x", date: "2026-11-25" });
ok(!figureClash(n2) && factEligible(n2)("F1"), "a figure with no rival of its unit lost the hero figure layout");
const n3 = factFields({ type: "news", headline: "Rents climb", red: [], stat: "97%", statLabel: "of global leaders", summary: "HSBC found 71% are moving capital.", source: "x", date: "2026-11-25" });
ok(rivalFigure(n3) && !figureClash(n3) && factEligible(n3)("F1"), "a labelled giant figure must keep the hero figure layout");
const n4 = factFields({ type: "news", lang: "ar", headline: "97% من القادة يدعمون البنية", red: ["97%"], summary: "وجد البنك أن ٧١٪ من القادة يوجهون الإنفاق.", source: "x", date: "2026-11-25" });
ok(figureClash(n4), "the Arabic twin (Arabic Indic digits in the body) is not seen as a clash");
ok(figuresOf("AED 580K, 4% fee, 176 villas").map((x) => x.unit).join() === "money,%,count", "figuresOf units: " + JSON.stringify(figuresOf("AED 580K, 4% fee, 176 villas")));

// 6. a rendered matrix (studio/stills06c-matrix.mjs): every frame allowed, every check zero, full coverage
const M = process.argv[2];
if (M) {
  const plan = JSON.parse(fs.readFileSync(path.join(M, "checks.json"), "utf8"));
  ok(plan.every((f) => isAllowed(f.layout, f.theme, f.ground)), "a matrix frame uses a blocked combination");
  ok(plan.every((f) => f.ok && !f.overflow.length && !f.low.length && !f.clear.length && !f.under.length && !f.small.length), "a matrix frame has a check hit");
  ok(plan.every((f) => fs.existsSync(path.join(M, "frames", path.basename(f.file)))), "a matrix frame file is missing");
  for (const L of LAYOUTS) {
    const fr = plan.filter((f) => f.layout === L);
    ok(new Set(fr.map((f) => f.theme)).size >= 3, `${L}: fewer than 3 themes in the matrix`);
    ok(["en", "ar"].every((l) => fr.some((f) => f.lang === l)) && ["post", "story"].every((m) => fr.some((f) => f.fmt === m)), `${L}: a language or a format is missing`);
    const possible = new Set(), got = new Set(fr.map((f) => f.groundKind));
    for (const t of THEME_ORDER) for (const gi of ROT.allowedGroundEntries[L][t] || []) { const g = groundOf(TH[t], gi), lm = g.stops.reduce((a, s) => a + lumOf(s), 0) / g.stops.length; possible.add(lm > 0.6 ? "light" : lm < 0.06 ? "dark" : "vivid"); }
    ok([...possible].every((k) => got.has(k)), `${L}: allowed ground kinds ${[...possible]} but the matrix has ${[...got]}`);
  }
  console.log(`  matrix: ${plan.length} frames checked against rotation.json`);
}
function lumOf(h) { const c = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
