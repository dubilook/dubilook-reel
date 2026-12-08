// [harakat 08] THE PICKER. One pure function: pick(item, history, day) -> plan.
// Same input, same plan: every choice that is not forced by a rule is drawn from a seed made of the day, the item id
// and the kind of reel (reel or trial reel), so a second render of the same item gives the same reel.
//
//   item     one reel item in the shape the site sends today (`kicker`, `hook`, `hookGold`, `sub`, `statLabelShort`,
//            `chart` or `statValue` / `statUnit` / `statLabel`, `detail`, `takeaway`, `question`, `source`, `date`,
//            `trial`, `photo`), plus `id`, `category`, and `lang` ("en" or "ar"; the texts are already in that language).
//            Optional richer fields the picker understands when they are sent: `steps`, `acrostic`, `contrast`.
//   history  the plans of the last 14 days: [{ day, kind, theme, techniques, end, objects }]
//   day      "2026-12-08"
//
//   plan     { ok: true, theme, direction, lang, parts: [{ technique, props, frames }], end, ... }
//            or { ok: false, reason } ("no plan": the engine renders today's reel instead)
//
// Rules: ENGINE-MOVE-PLAN-2026-12-08.md part 3, and the owner's decisions of 8 Dec 2026 (both endings in rotation by a
// fixed rule; the reel and the trial reel of a day never share theme, opening or ending; Latin digits in Arabic).
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const api = require("./clip-api.cjs");
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), "utf8"));
const AREAS = readJson("./tables/areas.json");
const OBJECTS = readJson("./tables/objects.json");
export const THEMES = readJson("./tables/themes.json").active;
// [harakat 09] The engine repo is public: bank pieces and photos live in a private asset repo that the workflow copies
// into `public/assets/` (plan part 4). A checkout WITHOUT them must still give a whole reel, only a simpler one: a
// technique whose picture is not on disk is not a candidate (L03 without its photo, L05 without an object, L08 and L09
// without their 3D icons), and an icon of the closing field whose outline is not in the code is left out of the field.
const PUBLIC = new URL("../public/", import.meta.url);
export const hasAsset = (rel) => typeof rel === "string" && rel.length > 0 && !/^(https?:|data:)/.test(rel) && fs.existsSync(new URL(rel, PUBLIC));

export const FPS = 30;
export const MIN_FRAMES = 15 * FPS;
// [harakat 09, owner 8 Dec 2026 15:42] «the length must follow the content»: there is no short cap any more. 60 s is a
// SAFETY limit only. A reel that needs more loses a WHOLE screen of the lowest weight (never below three screens);
// a text is never sped up to fit.
export const MAX_FRAMES = 60 * FPS;
export const MIN_SCREENS = 3;
export const MAX_SCREENS = 5;
/** techniques that work on single Latin letters: never for Arabic */
export const LATIN_ONLY = ["L06", "L12"];

// ---------------------------------------------------------------- seed
const hash32 = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};
const rngOf = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** one of `list` by weight; a weight of 0 is never drawn */
const draw = (rng, list) => {
  const live = list.filter((x) => x.w > 0);
  if (!live.length) return null;
  let r = rng() * live.reduce((a, x) => a + x.w, 0);
  for (const x of live) if ((r -= x.w) < 0) return x;
  return live[live.length - 1];
};
export const dayNumber = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);

// ---------------------------------------------------------------- words
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const WORDS = {
  en: { source: "Source:", step: "STEP", stepsLine: "{n} steps, in order", of: "of", day: "DAY", days: /^days?$/i, weekdays: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"], months: EN_MONTHS.map((m) => m.toUpperCase()) },
  ar: { source: "المصدر:", step: "الخطوة", stepsLine: "{n} خطوات بالترتيب", of: "من", day: "اليوم", days: /^(يوم|يوماً|أيام)$/, weekdays: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], months: AR_MONTHS },
};
const isRtl = (lang) => lang === "ar" || lang === "fa";
/** Arabic Indic and Persian digits become Latin digits [stated owner 8 Dec 2026: Latin digits, also inside Arabic text] */
export const latinDigits = (s) => String(s ?? "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/٪/g, "%").replace(/٫/g, ".").replace(/٬/g, ",");
const clean = (s) => latinDigits(s).replace(/\s+/g, " ").trim();
const up = (s, lang) => (lang === "en" ? s.toUpperCase() : s);
const words = (s) => clean(s).split(" ").filter(Boolean);
const titleCase = (s) => clean(s).toLowerCase().replace(/(^|[\s|/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
/** 1.4 -> "1.4", 14000 -> "14,000", 97 -> "97" */
export const figureText = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return clean(v);
  const [i, d] = String(Math.round(n * 100) / 100).split(".");
  return (Math.abs(n) >= 10000 ? i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : i) + (d ? `.${d}` : "");
};
const dateLine = (iso, lang) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!m) return clean(iso);
  return `${Number(m[3])} ${(isRtl(lang) ? AR_MONTHS : EN_MONTHS)[Number(m[2]) - 1]} ${m[1]}`;
};
/** breaks a sentence into `n` lines of about the same length, never inside a word */
export const balance = (text, maxChars, maxLines) => {
  const ws = words(text);
  const total = ws.join(" ").length;
  for (let n = Math.max(1, Math.ceil(total / maxChars)); n <= maxLines; n++) {
    const target = total / n;
    const lines = [];
    let cur = "";
    for (const w of ws) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && lines.length < n - 1 && next.length > target + 3) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    lines.push(cur);
    if (lines.every((l) => l.length <= maxChars) || n === maxLines) return lines;
  }
  return [ws.join(" ")];
};
const allText = (v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(allText) : v && typeof v === "object" ? Object.entries(v).filter(([k]) => !["object", "icon", "photo", "pinImage", "icons", "enter", "ground", "move", "tone", "mark", "shape", "transitions", "months", "weekdays", "startDate"].includes(k)).flatMap(([, x]) => allText(x)) : []);

// ---------------------------------------------------------------- tables
/** the first area of the table named in the texts (longest name first, so "Palm Jebel Ali" wins over "Jebel Ali") */
export const findArea = (texts) => {
  const hay = ` ${clean(texts.join(" · ")).toLowerCase()} `;
  const names = AREAS.areas.flatMap((a) => [a.name, a.ar, ...a.aliases].map((n) => ({ n: n.toLowerCase(), a }))).sort((x, y) => y.n.length - x.n.length);
  for (const { n, a } of names) {
    const at = hay.indexOf(n);
    if (at < 0) continue;
    const before = hay[at - 1];
    const after = hay[at + n.length];
    const edge = (c) => !c || !/[\p{L}\p{N}]/u.test(c);
    if (edge(before) && (edge(after) || /[؀-ۿ]/.test(n))) return a;
  }
  return null;
};
/** the chosen area and up to three well known neighbours of the same city, placed in the map space of L09 */
export const mapPins = (area, lang, rng) => {
  const same = AREAS.areas.filter((a) => a.city === area.city && a.name !== area.name && a.anchor);
  const far = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 101);
  // neighbours: not on top of the chosen area, and not on top of each other; the nearest ones tell where it is
  const picked = [];
  for (const a of same.sort((x, y) => far(x, area) - far(y, area) || x.name.localeCompare(y.name))) {
    if (far(a, area) < 4) continue;
    if (picked.some((p) => far(p, a) < 6)) continue;
    picked.push(a);
    if (picked.length === 3) break;
  }
  const all = [area, ...picked];
  const { x0, x1, y0, y1 } = AREAS.box;
  const lons = all.map((a) => a.lon);
  const lats = all.map((a) => a.lat);
  const span = (v) => Math.max(1e-6, Math.max(...v) - Math.min(...v));
  let pins = all.map((a) => ({
    name: up(isRtl(lang) ? a.ar : a.name, lang),
    x: all.length === 1 ? 500 : x0 + ((a.lon - Math.min(...lons)) / span(lons)) * (x1 - x0),
    y: all.length === 1 ? 520 : y1 - ((a.lat - Math.min(...lats)) / span(lats)) * (y1 - y0),
  }));
  // pins that land too close are pushed apart (the map is a drawing: order and side matter, not the metres)
  for (let k = 0; k < 40; k++) {
    let moved = false;
    for (let i = 0; i < pins.length; i++)
      for (let j = i + 1; j < pins.length; j++) {
        const dx = pins[j].x - pins[i].x;
        const dy = pins[j].y - pins[i].y;
        const d = Math.hypot(dx, dy) || 1;
        if (d >= 230) continue;
        const push = (230 - d) / 2;
        const ux = dx / d || (rng() - 0.5);
        const uy = dy / d || (rng() - 0.5);
        pins[i] = { ...pins[i], x: pins[i].x - ux * push, y: pins[i].y - uy * push };
        pins[j] = { ...pins[j], x: pins[j].x + ux * push, y: pins[j].y + uy * push };
        moved = true;
      }
    pins = pins.map((p) => ({ ...p, x: Math.round(Math.max(x0 - 30, Math.min(x1 + 30, p.x))), y: Math.round(Math.max(y0 - 30, Math.min(y1 + 30, p.y))) }));
    if (!moved) break;
  }
  const deg = (v, pos, neg) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
  return { pins, chosen: 0, coordinates: `${deg(area.lat, "N", "S")}, ${deg(area.lon, "E", "W")}`, city: isRtl(lang) ? area.cityAr : area.city };
};
/** objects of the category that were not on screen in the last 14 days, best tag match first.
 *  Without any match the general objects come first (a skyline, a tower, a chart say "Dubai property" for any idea). */
export const objectsFor = (category, text, used, turn = 0, has = () => true) => {
  // only pictures that are on disk count: without the private asset repo the bank pieces are missing and the free 3D set carries the idea alone
  const list = (OBJECTS.categories[category] ?? OBJECTS.categories.property).filter((f) => has(f));
  if (list.length < OBJECTS.min) return [];
  const bag = new Set(words(text.toLowerCase()).map((w) => w.replace(/['’]s$/, "").replace(/[^\p{L}\p{N}]/gu, "")));
  const free = OBJECTS.objects.filter((o) => list.includes(o.file) && !used.includes(o.file));
  const general = free.filter((o) => o.general);
  return free
    .map((o) => ({ ...o, score: o.tags.filter((t) => bag.has(t) || bag.has(`${t}s`)).length, g: o.general ? (general.indexOf(o) - turn + 64 * general.length) % general.length : 99 }))
    .sort((a, b) => b.score - a.score || a.g - b.g || a.file.localeCompare(b.file));
};

// ---------------------------------------------------------------- content -> props
const NUMBER_RE = /\d[\d.,]*%?/;
/** a sentence in clauses: "176 villas rise on Palm Jebel Ali, twice the size of Palm Jumeirah" is two ideas */
export const clausesOf = (sentence) => {
  const raw = clean(sentence).replace(/\.$/, "").split(/[,;:،؛]\s+/).filter(Boolean);
  const out = [];
  for (const c of raw) {
    if (out.length && (c.split(" ").length < 3 || out[out.length - 1].split(" ").length < 3)) out[out.length - 1] += `, ${c}`;
    else out.push(c);
  }
  return out;
};
/** a clause as one idea of L05: a small line, then the key words big, the first of them marked.
 *  The key is tried in this order: an area of the map table, a key phrase of the item, a figure with its unit, the last two words. */
export const ideaOf = (clause, keys, mark) => {
  const s = clean(clause).replace(/\.$/, "");
  const ws = s.split(" ");
  if (ws.length < 3) return null;
  const bareW = (w) => w.replace(/[.,;:!?،؛]$/, "").toLowerCase();
  const tries = [];
  const area = findArea([s]);
  for (const key of [...(area ? [area.name, area.ar, ...area.aliases] : []), ...keys].map(clean).filter(Boolean)) {
    const kw = key.split(" ");
    const at = ws.findIndex((_, i) => kw.every((k, j) => bareW(ws[i + j] ?? "") === k.toLowerCase()));
    if (at > 0) tries.push([at, kw.length]);
  }
  const num = ws.findIndex((w, i) => i > 0 && NUMBER_RE.test(w));
  if (num > 0) tries.push([num, num + 1 < ws.length && !/[.,;:!?%]$/.test(ws[num]) ? 2 : 1]);
  tries.push([Math.max(1, ws.length - 2), ws.length - Math.max(1, ws.length - 2)]);
  for (const [a, n] of tries) {
    const small = ws.slice(0, a).join(" ");
    const key = ws.slice(a, a + n).join(" ");
    const rest = ws.slice(a + n).join(" ");
    if (small.length > 84 || key.length > 22 || rest.length > 26) continue;
    return { small, big: [{ t: key + (rest ? "" : "."), mark }, ...(rest ? [`${rest}.`] : [])] };
  }
  return null;
};
const niceCeil = (v) => {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, v))));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return Math.round(m * p * 100) / 100;
  return 10 * p;
};
// "B" and "M" are English short forms: an Arabic reel shows the bare figure and names the unit in the line under it
const scaleSuffix = (unit, lang = "en") => (/^%|percent/i.test(unit) ? "%" : isRtl(lang) ? "" : /billion/i.test(unit) ? "B" : /million/i.test(unit) ? "M" : "");
const comma = (lang) => (isRtl(lang) ? "، " : ", ");

/** every screen the item could have, by role, each with the techniques that fit it */
export const candidates = (item, ctx) => {
  const { lang, usedObjects, rng, has } = ctx;
  const W = WORDS[isRtl(lang) ? "ar" : "en"];
  const L = (s) => up(clean(s), lang);
  const notes = [];
  const out = { opening: [], data: [], place: [], steps: [], idea: [], closing: [] };
  const hook = clean(item.hook);
  const gold = clean(item.hookGold);
  const sub = clean(item.sub);
  const detail = clean(item.detail);
  const takeaway = clean(item.takeaway);
  const question = clean(item.question);
  const kicker = clean(item.kicker);
  const area = findArea([hook, sub, detail, takeaway, clean(item.statLabel)]);
  const off = (id) => isRtl(lang) && LATIN_ONLY.includes(id);

  // ---- the headline: L01. `sub` rides with it when no idea screen carries it (decided in `pick`).
  if (hook) {
    const make = (withSub) => {
      const captions = [hook, ...(withSub && sub ? [sub] : [])];
      return { technique: "L01", props: { captions, beats: api.beats(captions, lang === "en", gold ? [gold] : []) } };
    };
    if (words(hook).length <= 14) out.opening.push({ ...make(false), withSub: make });
    else notes.push("L01 left out: the hook is longer than 14 words");
  }

  // ---- one hero figure
  if (item.statValue != null && item.statValue !== "") {
    const fig = figureText(item.statValue);
    const unit = clean(item.statUnit);
    const label = clean(item.statLabel) || clean(item.statLabelShort);
    const value = Number(String(item.statValue).replace(/,/g, ""));
    if (fig.length <= 7) out.data.push({ technique: "L04", props: { figure: fig, unit: L(unit), label, scaleMin: 0, scaleMax: /^%|percent/i.test(unit) && value <= 100 ? 100 : niceCeil(value / 0.7), scaleSuffix: scaleSuffix(unit, lang), hud: false, note: L(kicker) } });
    else notes.push(`L04 left out: the figure "${fig}" is longer than 7 characters`);
    if (item.photo && !has(item.photo)) notes.push("L03 left out: the photo of the item is not on disk");
    else if (item.photo && String(Math.trunc(Math.abs(value))).length <= 4 && fig.replace(/[.,]/g, "").length <= 4) {
      const place = area ? (isRtl(lang) ? area.ar : area.name) : gold || kicker;
      out.data.push({ technique: "L03", props: { kicker: L(kicker), figure: value, figureSuffix: scaleSuffix(unit, lang), figureLabel: /^%/.test(unit) ? label : `${unit}${label ? `${comma(lang)}${label}` : ""}`, photo: item.photo, place: L(place), placeLine: clean(item.statLabelShort) ? titleOrSame(item.statLabelShort, lang) : sub, closing: L(gold || hook) } });
    } else if (!item.photo) notes.push("L03 left out: the item has no photo");
    if (W.days.test(unit) && Number.isInteger(value) && value >= 1 && value <= 999) out.data.push({ technique: "L10", props: { title: L(`${fig} ${unit} ${clean(item.statLabelShort)}`.trim()), startDate: /^\d{4}-\d{2}-\d{2}/.test(String(item.date)) ? String(item.date).slice(0, 10) : ctx.day, days: value, months: W.months, weekdays: W.weekdays, dayLabel: W.day, doneLine: label, turns: Math.max(2, Math.min(20, Math.round(value / 8))), ofWord: W.of } });
  }

  // ---- a chart: parts of a whole (L07) or separate figures (L02)
  const bars = (item.chart?.bars ?? []).filter((b) => Number.isFinite(Number(b.value)));
  if (bars.length >= 2) {
    const unit = clean(item.chart.unit);
    const sum = bars.reduce((a, b) => a + Number(b.value), 0);
    const whole = item.chart.kind === "split" || (unit === "%" && Math.abs(sum - 100) <= 1);
    if (whole && bars.length <= 5 && bars.every((b) => clean(b.label).length <= 30)) out.data.push({ technique: "L07", props: { title: L(clean(item.statLabelShort) || kicker), subtitle: clean(item.chart.title) || sub, unit: unit === "%" ? "%" : "", parts: bars.map((b, i) => ({ value: Number(b.value), name: clean(b.label), tone: ["accent", "paper", "dim"][i % 3] })) } });
    if (!whole && bars.length <= 7) {
      const big = (b) => `${figureText(b.value)}${unit === "%" ? "%" : ""}`;
      if (bars.every((b) => big(b).length <= 9)) {
        // the vertical word is the short name of the figure; the line under it says what it is
        const scenes = bars.map((b, i) => ({ ground: ["ink", "accent", "paper"][i % 3], big: big(b), vertical: L(clean(b.short) || words(b.label).slice(0, 3).join(" ")).slice(0, 24), label: clean(b.label) + (b.badge ? `${comma(lang)}${clean(b.badge)}` : "") + (unit && unit !== "%" ? ` (${unit})` : "") }));
        out.data.push({ technique: "L02", props: { scenes, transitions: ["slash", "shutter", "split", "blinds", "slash", "shutter"].slice(0, Math.max(1, scenes.length - 1)), sceneFrames: 74, transitionFrames: 18 } });
      } else notes.push("L02 left out: a figure is longer than 9 characters");
    }
  }

  // ---- the place
  const PIN = "assets/icons3d/map-pin.png";
  if (area && !has(PIN)) notes.push("L09 left out: the pin picture is not on disk");
  else if (area) {
    const m = mapPins(area, lang, rng);
    // [harakat 09] no name may lie on another name or on a pin: the clip places the names, the picker asks whether every one found a clear place
    if (api.mapLabels({ pins: m.pins, chosen: m.chosen, direction: isRtl(lang) ? "rtl" : "ltr" }).clashes) notes.push("L09 left out: the names of the pins do not all find a clear place");
    else out.place.push({ technique: "L09", props: { heading: L(isRtl(lang) ? area.ar : area.name), pinImage: PIN, ...m }, area: area.name });
  } else notes.push("L09 left out: no area of the map table is named in the texts");

  // ---- steps in order (only when the item sends them: today's payload has no such field)
  const stepIcon = (st) => [st.icon, "assets/icons3d/check.png"].find((f) => f && has(f));
  if (Array.isArray(item.steps) && item.steps.length >= 2 && item.steps.length <= 7 && !item.steps.every(stepIcon)) notes.push("L08 left out: the pictures of the signs are not on disk");
  else if (Array.isArray(item.steps) && item.steps.length >= 2 && item.steps.length <= 7) out.steps.push({ technique: "L08", props: { heading: L(kicker || hook), steps: item.steps.map((s) => ({ name: L(s.name ?? s), icon: stepIcon(s) })), finish: L(item.finish ?? gold ?? ""), stepWord: W.step, stepsLine: W.stepsLine } });

  // ---- the idea: the clauses of `sub` and `takeaway`, each with an object of the category (L05, up to 3 ideas)
  {
    const marks = ["marker", "circle"];
    const moves = ["fromHorizon", "fromCamera", "swing"];
    const ideas = [];
    const taken = [];
    const carries = [];
    const shift = Math.floor(rng() * 3);
    for (const [name, sentence] of [["sub", sub], ["takeaway", takeaway]]) {
      if (!sentence) continue;
      const made = clausesOf(sentence).map((c, i) => ({ c, idea: ideaOf(c, [gold], marks[(ideas.length + i) % 2]) }));
      if (made.some((m) => !m.idea) || ideas.length + made.length > 3) {
        notes.push(`L05 does not carry "${name}": ${made.some((m) => !m.idea) ? "a clause does not split into a small line and a key word" : "more than 3 ideas"}`);
        continue;
      }
      const withObj = [];
      for (const m of made) {
        const obj = objectsFor(item.category ?? "property", m.c, [...usedObjects, ...taken, ...withObj.map((w) => w.object)], shift + ideas.length + withObj.length, has)[0];
        if (!obj) break;
        withObj.push({ ...m.idea, object: obj.file, move: moves[(ideas.length + withObj.length + shift) % 3], size: 780 + ((ideas.length + withObj.length) % 2) * 40 });
      }
      if (withObj.length !== made.length) {
        notes.push((OBJECTS.categories[item.category ?? "property"] ?? []).filter((f) => has(f)).length < OBJECTS.min ? `L05 left out: fewer than ${OBJECTS.min} objects for category "${item.category}"` : `L05 does not carry "${name}": every fitting object was used in the last 14 days`);
        continue;
      }
      ideas.push(...withObj);
      taken.push(...withObj.map((w) => w.object));
      carries.push(name);
    }
    if (ideas.length) out.idea.push({ technique: "L05", props: { ideaFrames: 108, objectTone: "mono", tag: L(kicker || "IDEA"), ideas }, objects: taken, carries });
    if (takeaway && !carries.includes("takeaway")) notes.push("the takeaway is not on screen in this plan");
  }
  // a contrast of two words (L06) and a word that opens letter by letter (L12): Latin letters only, and only when the item says so
  if (!off("L06") && Array.isArray(item.contrast) && item.contrast.length >= 1 && item.contrast.length <= 3 && item.contrast.every((c) => /^[A-Za-z]{3,9}$/.test(c.word ?? ""))) out.idea.push({ technique: "L06", props: { words: item.contrast.map((c) => ({ word: c.word.toUpperCase(), line: c.line })) } });
  if (!off("L12") && item.acrostic && /^[A-Za-z]{3,7}$/.test(item.acrostic.word ?? "") && item.acrostic.rows?.length === item.acrostic.word.length) out.idea.push({ technique: "L12", props: { word: item.acrostic.word.toUpperCase(), rows: item.acrostic.rows } });

  // ---- the closing question on the icon field (L11), or as a word punch (L01) when the opening is something else
  if (question) {
    const lines = balance(up(question, lang), isRtl(lang) ? 20 : 18, 4);
    const key = area ? lines.findIndex((l) => l.toLowerCase().includes((isRtl(lang) ? area.ar : area.name).split(" ")[0].toLowerCase())) : -1;
    const src = clean(item.source);
    out.closing.push({
      technique: "L11",
      props: { icons: (ICONS[item.category] ?? ICONS.property).filter(api.hasIcon), count: 54, loopFrames: 300, shape: (item.category ?? "property") === "property" ? "house" : "skyline", title: [], kicker: "" },
      offset: 60,
      closing: { lines, keyLine: key >= 0 ? key : Math.min(lines.length - 1, 1), source: `${W.source} ${lang === "en" ? titleCase(src) : src}`, date: dateLine(item.date, lang) },
    });
    if (words(question).length <= 14) out.closing.push({ technique: "L01", props: { captions: [question], beats: api.beats([question], lang === "en", []) } });
  }
  return { out, notes, area };
};
const titleOrSame = (s, lang) => (lang === "en" ? titleCase(s) : clean(s));
const ICONS = {
  property: ["house", "key-round", "map-pin", "bank:coin", "bank:building", "file-text", "handshake", "bed-double", "calendar", "tag", "lock"],
  uae: ["bank:building", "map-pin", "briefcase-business", "bank:coin", "calendar", "award", "handshake", "shield", "search", "scale", "clock"],
};

// ---------------------------------------------------------------- the pick
/** [harakat 09] the length a screen wants. Reading rule (one place: `src/shared/timing.tsx`, read through the clip API):
 *  every text gets 0.8 s + 1 s per 2.5 words (+ 1 s with a figure, Arabic + 20 %) from the moment its last word is on
 *  screen. The technique has already grown its natural length where a text needed it, and its `min` never cuts a
 *  reading time. A screen without text keeps the natural (fast) length it was designed with. */
const wanted = (p, direction) => {
  if (typeof p.offset === "number") {
    const need = api.closingFrames(p.closing, direction === "rtl");
    return { min: need, want: Math.max(150, need), max: Math.max(300, need) };
  }
  const r = api.range(p.technique, { ...p.props, direction });
  return { min: r.min, want: r.natural, max: r.max };
};
/** per screen: every text, the seconds it needs and the seconds it stands on screen */
export const readingOf = (parts, direction) =>
  parts.map((p) => {
    const sec = (f) => Math.round((f / FPS) * 10) / 10;
    if (typeof p.offset === "number") {
      if (!p.closing) return { technique: p.technique, seconds: sec(p.frames), texts: [] };
      const r = api.closingRead(p.closing, direction === "rtl");
      const frames = api.partFrames(p, direction);
      return { technique: p.technique, seconds: sec(frames), texts: [{ text: r.text, need: sec(r.need), got: sec(frames - r.from - 12) }] };
    }
    const props = { ...p.props, direction, frames: p.frames };
    return { technique: p.technique, seconds: sec(api.duration(p.technique, props)), texts: api.reads(p.technique, props).map((t) => ({ text: t.text, need: sec(t.need), got: sec(t.got) })) };
  });

/** `opts.has(file)` says whether a picture under `public/` is on disk (default: it looks). Tests pass their own. */
export function pick(item, history = [], day, opts = {}) {
  if (!item || !day) throw new Error("pick(item, history, day): item and day are needed");
  const lang = item.lang === "ar" || item.lang === "fa" ? item.lang : "en";
  const kind = item.trial ? "trial" : "reel";
  const seed = hash32(`${day}|${item.id ?? item.hook ?? ""}|${kind}`);
  const rng = rngOf(seed);
  const today = dayNumber(day);
  const ago = (h) => today - dayNumber(h.day);
  const past = history.filter((h) => ago(h) >= 1 && ago(h) <= 14);
  // the other reel of the same day (the trial reel for the reel, the reel for the trial reel), when it was already planned
  const twin = history.find((h) => ago(h) === 0 && (h.kind ?? "reel") !== kind) ?? null;
  const usedObjects = [...past, ...(twin ? [twin] : [])].flatMap((h) => h.objects ?? []);
  const { out, notes, area } = candidates(item, { lang, usedObjects, rng, day, has: opts.has ?? hasAsset });

  // ---- variety weights
  const week = past.filter((h) => ago(h) <= 7);
  const usedTimes = (id) => week.reduce((n, h) => n + (h.techniques ?? []).filter((t) => t === id).length, 0);
  const weight = (id) => 1 / (1 + usedTimes(id));
  const recentOpenings = new Set(week.map((h) => (h.techniques ?? [])[0]).filter(Boolean));
  const choose = (list, banned = []) => draw(rng, list.filter((c) => !banned.includes(c.technique)).map((c) => ({ ...c, w: weight(c.technique) })));

  // ---- the opening: the headline (L01) or, when the item has a figure or a chart, the figure first and the headline after it
  const openings = [...out.opening.map((c) => ({ ...c, role: "headline" })), ...out.data.map((c) => ({ ...c, role: "data" }))];
  const twinOpening = twin ? (twin.techniques ?? [])[0] : null;
  let allowed = openings.filter((c) => c.technique !== twinOpening);
  if (!allowed.length) return { ok: false, reason: twinOpening ? `no plan: the only opening that fits (${twinOpening}) is the opening of the other reel of ${day}` : "no plan: the item has neither a headline that fits nor a figure", notes };
  const fresh = allowed.filter((c) => !recentOpenings.has(c.technique));
  if (fresh.length) allowed = fresh;
  // the headline is the natural opening: it gets twice the weight of a figure first opening
  const opening = draw(rng, allowed.map((c) => ({ ...c, w: weight(c.technique) * (c.role === "headline" ? 2 : 1) })));

  // ---- the other screens, in telling order
  const screens = [{ ...opening, slot: "opening", keep: 3 }];
  const inReel = () => screens.map((s) => s.technique);
  if (opening.role === "data") {
    const head = out.opening[0];
    if (head) screens.push({ ...head, slot: "headline", keep: 3 });
  } else {
    const data = choose(out.data);
    if (data) screens.push({ ...data, slot: "data", keep: 2 });
  }
  const idea = choose(out.idea, inReel());
  const place = choose(out.place, inReel());
  const steps = choose(out.steps, inReel());
  if (place) screens.push({ ...place, slot: "place", keep: 1 });
  if (steps) screens.push({ ...steps, slot: "steps", keep: 1.5 });
  if (idea) screens.push({ ...idea, slot: "idea", keep: 1.2 });
  const closing = choose(out.closing, inReel());
  if (closing) screens.push({ ...closing, slot: "closing", keep: 3 });
  // the sub line rides with the headline when no idea screen carries it
  const headline = screens.find((s) => s.technique === "L01" && s.withSub);
  if (headline && !screens.some((s) => s.carries?.includes("sub"))) Object.assign(headline, headline.withSub(true));

  // ---- 3 to 5 screens
  const droppable = () => screens.filter((s) => s.keep < 3).sort((a, b) => a.keep * weight(a.technique) - b.keep * weight(b.technique));
  while (screens.length > MAX_SCREENS) screens.splice(screens.indexOf(droppable()[0]), 1);
  if (screens.length < MIN_SCREENS) return { ok: false, reason: `no plan: only ${screens.length} screen(s) can be filled (${inReel().join(", ") || "none"}); a reel needs ${MIN_SCREENS}`, notes };

  // ---- the ending: A and B take turns by the day, and the trial reel takes the other one [stated owner 8 Dec 2026]
  const end = (today + (kind === "trial" ? 1 : 0)) % 2 === 0 ? "A" : "B";
  const endLen = api.endFrames[end];

  // ---- the length follows the content: every screen gets what it wants (its texts their full reading time)
  const direction = isRtl(lang) ? "rtl" : "ltr";
  let lens = screens.map((sc) => wanted(sc, direction));
  const total = () => lens.reduce((a, l) => a + l.want, 0) + endLen;
  // past the safety limit of 60 s. First what is NOT reading time gives way (`min` of a screen keeps every reading
  // time whole, so only looks get faster). When that is not enough, a WHOLE screen of the lowest weight is dropped
  // (never below three screens) and the others keep their full length. A text is never sped up; when three screens
  // still need more than 60 s there is no plan and the engine renders today's reel.
  for (;;) {
    const over = total() - MAX_FRAMES;
    if (over <= 0) break;
    const give = lens.reduce((a, l) => a + (l.want - l.min), 0);
    if (give >= over) {
      let left = over;
      lens = lens.map((l, i) => {
        const cut = i === lens.length - 1 ? Math.min(left, l.want - l.min) : Math.min(left, l.want - l.min, Math.ceil(((l.want - l.min) / give) * over));
        left -= cut;
        return { ...l, want: l.want - cut };
      });
      notes.push(`${Math.round((over / FPS) * 10) / 10} s taken from holds without text: the reel was longer than 60 s`);
      break;
    }
    const drop = screens.length > MIN_SCREENS ? droppable()[0] : null;
    if (!drop) return { ok: false, reason: "no plan: three screens of this item need more than 60 seconds to be read", notes };
    notes.push(`${drop.technique} dropped: the reel was longer than 60 s`);
    const i = screens.indexOf(drop);
    screens.splice(i, 1);
    lens.splice(i, 1);
  }
  if (total() < MIN_FRAMES) {
    const room = lens.reduce((a, l) => a + (l.max - l.want), 0);
    const need = MIN_FRAMES - total();
    if (room < need) return { ok: false, reason: "no plan: the reel cannot reach 15 seconds", notes };
    let left = need;
    lens = lens.map((l, i) => {
      const add = i === lens.length - 1 ? Math.min(left, l.max - l.want) : Math.min(left, Math.ceil(((l.max - l.want) / room) * need));
      left -= add;
      return { ...l, want: l.want + add };
    });
  }

  // ---- the theme: never yesterday's, never the twin's; the last five days weigh little
  const yesterday = new Set(past.filter((h) => ago(h) === 1).map((h) => h.theme));
  const lastFive = new Set(past.filter((h) => ago(h) <= 5).map((h) => h.theme));
  const theme = draw(rngOf(hash32(`theme|${seed}`)), THEMES.map((t) => ({ t, w: yesterday.has(t) || t === twin?.theme ? 0 : lastFive.has(t) ? 0.15 : 1 })))?.t;
  if (!theme) return { ok: false, reason: "no plan: no theme is free", notes };

  const parts = screens.map((s, i) => ({ technique: s.technique, props: s.props, frames: Math.round(lens[i].want), ...(typeof s.offset === "number" ? { offset: s.offset } : {}), ...(s.closing ? { closing: s.closing } : {}) }));
  const techniques = parts.map((p) => p.technique);
  const objects = screens.flatMap((s) => s.objects ?? []);
  const body = parts.reduce((a, p) => a + p.frames, 0);
  return {
    ok: true,
    id: item.id ?? null,
    day,
    kind,
    seed,
    lang,
    direction,
    theme,
    parts,
    end,
    techniques,
    slots: screens.map((s) => s.slot),
    area: area?.name ?? null,
    objects,
    frames: { body, end: endLen, total: body + endLen },
    seconds: Math.round(((body + endLen) / FPS) * 10) / 10,
    /** per screen: every text, the seconds it needs to be read and the seconds it stands */
    reading: readingOf(parts, direction),
    notes,
    /** what the site stores for the next 14 days (the `meta.motion` of the upload) */
    history: { day, kind, theme, techniques, end, objects },
  };
}

/** only what DailyReel needs as props */
export const reelProps = (plan) => ({ theme: plan.theme, direction: plan.direction, lang: plan.lang, parts: plan.parts, end: plan.end });
