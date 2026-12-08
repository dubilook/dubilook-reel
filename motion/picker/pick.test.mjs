// Unit tests of the picker rules. Run: node --test picker/pick.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { LATIN_ONLY, MAX_FRAMES, MAX_SCREENS, MIN_FRAMES, MIN_SCREENS, THEMES, balance, clausesOf, dayNumber, figureText, findArea, ideaOf, latinDigits, pick as pickOnDisk } from "./pick.mjs";

// The rules are tested with every picture present, whatever is on this disk (the public copy in the engine has no bank
// pieces and no item photos). The test of a checkout without private assets passes its own `has`.
const pick = (item, history, day, opts = {}) => pickOnDisk(item, history, day, { has: () => true, ...opts });

const api = createRequire(import.meta.url)("./clip-api.cjs");
const load = (n) => JSON.parse(fs.readFileSync(new URL(`./test-items/${n}.json`, import.meta.url), "utf8"));
const ITEMS = { chart: load("item-1087"), number: load("item-1104"), photo: load("item-1104T-airport"), arabic: load("item-1104-ar") };
const dayOf = (n) => new Date(Date.UTC(2026, 10, 1) + n * 86400000).toISOString().slice(0, 10);
/** sixty days of reels and trial reels, each planned with the history of the 14 days before it */
const run = (days = 60) => {
  const pool = [ITEMS.chart, ITEMS.number, ITEMS.photo];
  const history = [];
  const plans = [];
  for (let d = 0; d < days; d++) {
    const day = dayOf(d);
    const recent = () => history.filter((h) => dayNumber(day) - dayNumber(h.day) <= 14);
    const reel = pick({ ...pool[d % 3], id: `r${d}`, trial: false }, recent(), day);
    if (reel.ok) history.push(reel.history);
    const trial = pick({ ...pool[(d + 1) % 3], id: `t${d}`, trial: true }, recent(), day);
    if (trial.ok) history.push(trial.history);
    plans.push({ day, reel, trial });
  }
  return plans;
};
const PLANS = run();

test("same input, same plan", () => {
  const h = [{ day: "2026-11-26", kind: "reel", theme: "stats", techniques: ["L01", "L04", "L11"], end: "A", objects: [] }];
  for (const item of Object.values(ITEMS)) assert.deepEqual(pick(item, h, "2026-11-27"), pick(structuredClone(item), structuredClone(h), "2026-11-27"));
});

test("another day or another item gives its own seed", () => {
  assert.notEqual(pick(ITEMS.number, [], "2026-11-27").seed, pick(ITEMS.number, [], "2026-11-28").seed);
  assert.notEqual(pick(ITEMS.number, [], "2026-11-27").seed, pick({ ...ITEMS.number, id: 9999 }, [], "2026-11-27").seed);
});

test("the theme is one of the 12 active themes, never a removed one", () => {
  assert.equal(THEMES.length, 12);
  for (const t of ["launchNight", "limeGrape", "festival", "tropical", "lemonCobalt", "candyPop"]) assert.ok(!THEMES.includes(t));
  for (const { reel, trial } of PLANS) for (const p of [reel, trial]) if (p.ok) assert.ok(THEMES.includes(p.theme));
});

test("yesterday's theme is never picked again", () => {
  for (let i = 1; i < PLANS.length; i++) {
    const yesterday = [PLANS[i - 1].reel, PLANS[i - 1].trial].filter((p) => p.ok).map((p) => p.theme);
    for (const p of [PLANS[i].reel, PLANS[i].trial]) if (p.ok) assert.ok(!yesterday.includes(p.theme), `${PLANS[i].day}: ${p.theme} was used yesterday`);
  }
});

test("the reel and the trial reel of a day never share theme, opening or ending", () => {
  let both = 0;
  for (const { day, reel, trial } of PLANS) {
    if (!reel.ok || !trial.ok) continue;
    both++;
    assert.notEqual(reel.theme, trial.theme, `${day} theme`);
    assert.notEqual(reel.techniques[0], trial.techniques[0], `${day} opening`);
    assert.notEqual(reel.end, trial.end, `${day} ending`);
  }
  assert.ok(both >= 50, `only ${both} days had both plans`);
});

test("the trial reel has no plan when its only opening is the opening of the reel", () => {
  const only = { id: "x", hook: "Dubai Rents Hold Steady This Quarter", question: "Are you renewing this year?", sub: "Tenants renew more often than they move.", takeaway: "Renewals keep prices calm.", source: "GULF NEWS", date: "2026-11-25", category: "property" };
  const reel = pick({ ...only, trial: false }, [], "2026-11-27");
  if (reel.ok) {
    const trial = pick({ ...only, id: "y", trial: true }, [reel.history], "2026-11-27");
    assert.ok(!trial.ok || trial.techniques[0] !== reel.techniques[0]);
  }
});

test("both endings are in rotation by a fixed rule: they take turns by the day", () => {
  for (let i = 1; i < PLANS.length; i++) if (PLANS[i].reel.ok && PLANS[i - 1].reel.ok) assert.notEqual(PLANS[i].reel.end, PLANS[i - 1].reel.end);
  const ends = new Set(PLANS.filter((p) => p.reel.ok).map((p) => p.reel.end));
  assert.deepEqual([...ends].sort(), ["A", "B"]);
  // not a draw: the ending does not depend on the item
  assert.equal(pick(ITEMS.number, [], "2026-11-27").end, pick(ITEMS.chart, [], "2026-11-27").end);
});

test("3 to 5 screens, 15 to 60 seconds, every screen inside the range of its technique", () => {
  for (const { day, reel, trial } of PLANS)
    for (const p of [reel, trial]) {
      if (!p.ok) continue;
      assert.ok(p.parts.length >= MIN_SCREENS && p.parts.length <= MAX_SCREENS, `${day}: ${p.parts.length} screens`);
      assert.ok(p.frames.total >= MIN_FRAMES && p.frames.total <= MAX_FRAMES, `${day}: ${p.frames.total} frames`);
      assert.equal(p.frames.total, p.parts.reduce((a, x) => a + x.frames, 0) + api.endFrames[p.end]);
      for (const part of p.parts) {
        if (typeof part.offset === "number") continue;
        const r = api.range(part.technique, { ...part.props, direction: p.direction });
        assert.ok(part.frames >= r.min && part.frames <= r.max, `${day} ${part.technique}: ${part.frames} outside ${r.min} to ${r.max}`);
        // the composition will give it exactly this length
        assert.equal(api.duration(part.technique, { ...part.props, direction: p.direction, frames: part.frames }), part.frames);
      }
    }
});

test("no plan below three screens", () => {
  const thin = pick({ id: 1, hook: "Dubai Rents Hold Steady", source: "X", date: "2026-11-25" }, [], "2026-11-27");
  assert.equal(thin.ok, false);
  assert.match(thin.reason, /^no plan/);
  assert.equal(pick({ id: 2, source: "X" }, [], "2026-11-27").ok, false);
});

test("an opening of the last 7 days is not used again when another one fits", () => {
  const h = [1, 2, 3].map((n) => ({ day: dayOf(26 - n), kind: "reel", theme: "lab", techniques: ["L01", "L04", "L11"], end: "A", objects: [] }));
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const p = pick({ ...ITEMS.number, id }, h, dayOf(26));
    assert.ok(p.ok);
    assert.notEqual(p.techniques[0], "L01");
  }
});

test("a technique used often in the last 7 days is picked less often", () => {
  const h = [1, 2, 3, 4, 5, 6].map((n) => ({ day: dayOf(40 - n), kind: "reel", theme: "lab", techniques: ["L02", "L03", "L11"], end: "A", objects: [] }));
  let l03 = 0;
  let l04 = 0;
  for (let id = 0; id < 200; id++) {
    const p = pick({ ...ITEMS.number, id }, h, dayOf(40));
    if (p.techniques.includes("L03")) l03++;
    if (p.techniques.includes("L04")) l04++;
  }
  assert.ok(l04 > l03 * 2, `L04 ${l04}, L03 ${l03}`);
});

test("an object is never shown twice in 14 days", () => {
  const seen = [];
  for (const { day, reel, trial } of PLANS)
    for (const p of [reel, trial]) {
      if (!p.ok) continue;
      for (const o of p.objects) {
        const again = seen.find((s) => s.o === o && dayNumber(day) - dayNumber(s.day) <= 14);
        assert.ok(!again, `${o} on ${day} and on ${again?.day}`);
      }
      assert.equal(new Set(p.objects).size, p.objects.length);
      for (const o of p.objects) seen.push({ o, day });
    }
});

test("content to techniques: a figure, a chart of separate figures, parts of a whole, a place", () => {
  const n = pick(ITEMS.number, [], "2026-11-27");
  assert.ok(n.techniques.some((t) => ["L04", "L03"].includes(t)));
  assert.equal(n.area, "Palm Jebel Ali");
  const c = pick(ITEMS.chart, [], "2026-11-26");
  assert.ok(c.techniques.includes("L02") && !c.techniques.includes("L07"), "97% and 71% do not add up: separate figures");
  const split = pick({ ...ITEMS.chart, id: 5, chart: { unit: "%", bars: [{ label: "Paid more", value: 44 }, { label: "No change", value: 37 }, { label: "Paid less", value: 19 }] } }, [], "2026-11-26");
  assert.ok(split.techniques.includes("L07") && !split.techniques.includes("L02"), "44 + 37 + 19 = 100: parts of a whole");
  const long = pick({ ...ITEMS.number, id: 6, statValue: 12345678, photo: null }, [], "2026-11-27");
  assert.ok(!long.ok || !long.techniques.includes("L04"), "a figure of more than 7 characters is not for L04");
  const noPhoto = pick({ ...ITEMS.number, id: 7, photo: null }, [], "2026-11-27");
  assert.ok(!noPhoto.techniques.includes("L03"), "L03 needs the photo of the item");
});

test("Arabic: right to left, no Latin letter techniques, Latin digits, no capitals", () => {
  for (let id = 0; id < 40; id++) {
    const p = pick({ ...ITEMS.arabic, id: `ar${id}`, contrast: [{ word: "PRICE", line: ["", "Price", " first"] }], acrostic: { word: "RENT", rows: [1, 2, 3, 4].map(() => ({ rest: "X", note: "y" })) } }, [], dayOf(id));
    assert.ok(p.ok, p.reason);
    assert.equal(p.direction, "rtl");
    for (const t of LATIN_ONLY) assert.ok(!p.techniques.includes(t));
    const text = JSON.stringify(p.parts);
    assert.ok(!/[٠-٩۰-۹٪]/.test(text), "Arabic Indic digits in the plan");
    const l01 = p.parts.find((x) => x.technique === "L01");
    if (l01) for (const b of l01.props.beats) assert.ok(/[؀-ۿ]|\d/.test(b.word));
  }
  const indic = pick({ ...ITEMS.arabic, id: "d", hook: "نخيل تمنح عقد فلل بقيمة ١٫٤ مليار درهم", sub: "١٧٦ فيلا ترتفع في نخلة جبل علي بنسبة ٩٧٪" }, [], "2026-11-27");
  assert.ok(indic.ok && !/[٠-٩٪]/.test(JSON.stringify(indic.parts)));
  assert.equal(latinDigits("١٢٪ و ۹۰"), "12% و 90");
  // the same item in English may use them
  const en = pick({ ...ITEMS.number, id: "e", contrast: [{ word: "PRICE", line: ["", "Price", " first"] }] }, [], "2026-11-27");
  assert.equal(en.direction, "ltr");
});

test("small helpers", () => {
  assert.equal(figureText(1.4), "1.4");
  assert.equal(figureText(14000), "14,000");
  assert.equal(figureText(97), "97");
  assert.equal(findArea(["176 villas rise on Palm Jebel Ali"]).name, "Palm Jebel Ali");
  assert.equal(findArea(["rents in Jebel Ali rose"]).name, "Jebel Ali");
  assert.equal(findArea(["فلل نخلة جبل علي"]).name, "Palm Jebel Ali");
  assert.equal(findArea(["a marinade recipe"]), null);
  assert.deepEqual(clausesOf("176 villas rise on Palm Jebel Ali, twice the size of Palm Jumeirah when complete."), ["176 villas rise on Palm Jebel Ali", "twice the size of Palm Jumeirah when complete"]);
  assert.deepEqual(ideaOf("twice the size of Palm Jumeirah when complete", [], "circle"), { small: "twice the size of", big: [{ t: "Palm Jumeirah", mark: "circle" }, "when complete."] });
  assert.deepEqual(balance("WOULD YOU BET ON PALM JEBEL ALI'S NEXT VILLA LAUNCH?", 18, 4), ["WOULD YOU BET ON", "PALM JEBEL ALI'S", "NEXT VILLA LAUNCH?"]);
});

// ---------------------------------------------------------------- [harakat 09] the reading rule [owner 8 Dec 2026 15:42]
const sec = (text, o) => Math.round(api.readingSeconds(text, o) * 100) / 100;
test("reading rule: 0.8 s + 1 s per 2.5 words, + 1 s with a figure, Arabic + 20 %", () => {
  // short text
  assert.equal(sec("Villa deal"), 1.6);
  // long text: 25 words
  const long = Array.from({ length: 25 }, (_, i) => `word${"abcdefghijklmnopqrstuvwxyz"[i]}`.replace(/\d/g, "")).join(" ");
  assert.equal(api.words(long), 25);
  assert.equal(sec(long, { figure: false }), 10.8);
  // a figure adds one second, found by itself or said by the clip
  assert.equal(sec("1.4 Billion Dirham"), 3);
  assert.equal(sec("Billion Dirham", { figure: true }), 2.6);
  // Arabic: 20 % more
  assert.equal(sec("عقد فلل بقيمة", { rtl: true }), 2.4);
  assert.equal(sec("1.4 مليار درهم", { rtl: true }), 3.6);
  // a word that replaces another at the same place starts from 0.4 s, but a figure always gets the full rule
  assert.equal(sec("AWARDS", { inner: true }), 0.8);
  assert.equal(sec("1.4 BILLION", { inner: true }), 2.6);
  // punctuation alone is not a word; frames are rounded up
  assert.equal(api.words("Dubai , UAE ·"), 2);
  assert.equal(api.reading("Villa deal"), 48);
  assert.equal(api.reading(""), 0);
});

test("every text stands at least its reading time from the moment its last word is on screen, in every plan", () => {
  let texts = 0;
  const all = [...PLANS.flatMap((x) => [x.reel, x.trial]), pick(ITEMS.arabic, [], "2026-11-27"), pick({ ...ITEMS.arabic, trial: true }, [], "2026-11-28")];
  for (const p of all) {
    if (!p.ok) continue;
    assert.equal(p.reading.length, p.parts.length);
    for (const r of p.reading)
      for (const t of r.texts) {
        texts++;
        assert.ok(t.got >= t.need, `${p.day} ${r.technique}: "${t.text}" needs ${t.need} s, stands ${t.got} s`);
      }
  }
  assert.ok(texts > 200);
});

test("a text screen is never shortened: asking a technique for fewer frames keeps every reading time", () => {
  for (const direction of ["ltr", "rtl"]) {
    const p = pick(direction === "rtl" ? ITEMS.arabic : ITEMS.number, [], "2026-11-27");
    for (const part of p.parts) {
      if (typeof part.offset === "number") {
        // the closing question has its own floor in the composition
        assert.ok(api.partFrames({ ...part, frames: 30 }, direction) >= api.closingFrames(part.closing, direction === "rtl"));
        continue;
      }
      const props = { ...part.props, direction, frames: 30 };
      for (const t of api.reads(part.technique, props)) assert.ok(t.got >= t.need, `${part.technique} "${t.text}": ${t.got} < ${t.need}`);
      assert.equal(api.duration(part.technique, props), api.range(part.technique, props).min);
    }
  }
});

test("long text makes a longer reel, short text a shorter one; Arabic is longer than the same reel in English", () => {
  const base = { id: 7, category: "property", kicker: "MARKET", source: "X", date: "2026-11-25", statValue: 12, statUnit: "%", question: "Is it time to buy?" };
  const short = pick({ ...base, hook: "Rents rise", statLabel: "rent growth" }, [], "2026-11-27");
  const long = pick({ ...base, hook: "Rents rise again across most Dubai family districts", statLabel: "average rent growth across villas and townhouses in family districts this year, the fastest pace since 2014", question: "Is it time to buy a family home before the next rise, or wait for supply?" }, [], "2026-11-27");
  assert.ok(short.ok && long.ok);
  assert.deepEqual(short.techniques, long.techniques);
  assert.ok(long.frames.total > short.frames.total + 5 * 30, `${long.seconds} s against ${short.seconds} s`);
  const en = pick(ITEMS.number, [], "2026-11-27");
  const ar = pick({ ...ITEMS.arabic, id: ITEMS.number.id }, [], "2026-11-27");
  const same = (a, b) => a.parts.filter((x) => b.techniques.includes(x.technique)).reduce((n, x) => n + x.frames, 0);
  if (en.techniques.join() === ar.techniques.join()) assert.ok(same(ar, en) > same(en, ar));
});

test("past 60 seconds a WHOLE screen of the lowest weight is dropped, never below three screens, and no text is sped up", () => {
  const dropped = PLANS.flatMap((x) => [x.reel, x.trial]).filter((p) => p.ok && p.notes.some((n) => /dropped: the reel was longer than 60 s/.test(n)));
  for (const p of dropped) {
    assert.ok(p.parts.length >= MIN_SCREENS);
    assert.ok(p.frames.total <= MAX_FRAMES);
    for (const r of p.reading) for (const t of r.texts) assert.ok(t.got >= t.need);
    // the headline, the opening and the closing question are never the screen that goes
    assert.ok(p.slots.includes("opening") && p.slots.includes("closing"));
  }
  // an item whose three screens cannot be read in 60 s has no plan (the engine renders today's reel)
  const words = Array.from({ length: 160 }, () => "word").join(" ");
  const none = pick({ id: 8, category: "property", hook: "Rents rise", statValue: 12, statUnit: "%", statLabel: words, question: "Is it time to buy?", source: "X", date: "2026-11-25" }, [], "2026-11-27");
  assert.equal(none.ok, false);
  assert.match(none.reason, /^no plan: three screens of this item need more than 60 seconds/);
});

test("the map: no name lies on another name or on a pin, for every area of the table, English and Arabic", () => {
  const areas = JSON.parse(fs.readFileSync(new URL("./tables/areas.json", import.meta.url), "utf8")).areas;
  const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  let maps = 0;
  for (const lang of ["en", "ar"])
    for (const a of areas) {
      const p = pick({ id: `m-${a.name}`, lang, category: "property", hook: lang === "ar" ? `أسعار ${a.ar} ترتفع` : `${a.name} prices rise`, statValue: 12, statUnit: "%", statLabel: lang === "ar" ? "نمو" : "growth", question: lang === "ar" ? "هل تشتري الآن؟" : "Would you buy now?", source: "X", date: "2026-11-25" }, [], "2026-11-27");
      const map = p.ok ? p.parts.find((x) => x.technique === "L09") : null;
      if (!map) continue;
      maps++;
      const { places, clashes } = api.mapLabels({ ...map.props, direction: p.direction });
      assert.equal(clashes, 0, `${a.name} ${lang}`);
      for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) assert.ok(!hit(places[i].rect, places[j].rect), `${a.name} ${lang}: names ${i} and ${j}`);
      // inside the frame, under the heading, above the caption area, left of the button rail
      for (const x of places) assert.ok(x.rect.l >= 40 && x.rect.r <= 1040 && x.rect.t >= 570 && x.rect.b <= 1500 && !(x.rect.r > 930 && x.rect.b > 1150), `${a.name} ${lang}: ${JSON.stringify(x.rect)}`);
    }
  assert.ok(maps >= 60, `${maps} maps`);
});

test("without the private assets: a whole reel, only simpler. No technique asks for a picture that is not on disk", () => {
  const publicOnly = (f) => /^assets\/(icons3d|brand|own|engine)\//.test(f); // what may sit in the public repo
  const nothing = () => false;
  for (const item of Object.values(ITEMS)) {
    const full = pick(item, [], "2026-11-27");
    const lean = pick(item, [], "2026-11-27", { has: publicOnly });
    assert.ok(lean.ok, `${item.id}: ${lean.reason}`);
    // the photo of the item is not there: no L03. The idea screen stays, with the free 3D set only (16 objects, MIT)
    assert.ok(!lean.techniques.includes("L03"), lean.techniques.join(" "));
    for (const o of lean.objects) assert.match(o, /^assets\/icons3d\//);
    for (const part of lean.parts) for (const f of JSON.stringify(part.props).match(/assets\/[^"]+/g) ?? []) assert.ok(publicOnly(f), `${part.technique} asks for ${f}`);
    assert.ok(lean.parts.length >= MIN_SCREENS);
    // the same plan again
    assert.deepEqual(lean, pick(item, [], "2026-11-27", { has: publicOnly }));
    const bare = pick(item, [], "2026-11-27", { has: nothing });
    if (bare.ok) assert.ok(bare.techniques.every((t) => !["L03", "L05", "L08", "L09"].includes(t)), bare.techniques.join(" "));
    else assert.match(bare.reason, /^no plan/);
    assert.ok(full.ok);
  }
  // every icon of a closing field has its outline in the code
  for (const p of PLANS.flatMap((x) => [x.reel, x.trial])) if (p.ok) for (const part of p.parts) if (part.technique === "L11") for (const i of part.props.icons) assert.ok(api.hasIcon(i), i);
});

