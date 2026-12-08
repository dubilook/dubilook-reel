// rang 06c proof matrix: every layout × themes × ground kinds, English and Arabic, post and story, longest texts.
//   node studio/stills06c-matrix.mjs <outDir> [photoDir] [only: F1,E3]
// Same plan as the approved 163 frames (proposal/produce.mjs) plus extra rows, so each frame can be compared with
// _claude/design-input/rang-06/frames/<same name>. Writes <outDir>/frames/*.jpg and <outDir>/checks.json; exit 1 on any hit.
import fs from "node:fs";
import path from "node:path";
import { TH, findGround, digits, groundCode } from "./rang06c/base.mjs";
import { makeRenderer, failText } from "./rang06c/render.mjs";
import { isAllowed } from "./rang06c/rotation.mjs";
import { FACTS, EDU, CLOSE as TCLOSE } from "./rang06c/test-content.mjs";

const out = path.resolve(process.argv[2] || "out-matrix"), photoDir = process.argv[3] || "C:/Projects/Dubilook/_claude/design-input/rang-01/photos";
const only = process.argv[4] ? process.argv[4].split(",") : null;
fs.mkdirSync(path.join(out, "frames"), { recursive: true });
const POOLS = {
  marina: [["dubai2-15.jpg", "50% 60%"], ["marina.jpg", "60% 50%"], ["dubai-24.jpg", "45% 50%"]],
  metro: [["dubai-28.jpg", "40% 50%"], ["dubai-8.jpg", "50% 50%"], ["dubai2-19.jpg", "50% 55%"]],
  notice: [["dubai2-19.jpg", "45% 50%"], ["dubai2-13.jpg", "50% 50%"], ["dubai-14.jpg", "50% 55%"]],
  law: [["dubai-14.jpg", "50% 55%"], ["dubai2-19.jpg", "45% 50%"], ["dubai2-13.jpg", "50% 50%"]],
  term: [["marina.jpg", "55% 50%"], ["dubai-3.jpg", "50% 30%"], ["dubai-22.jpg", "50% 40%"]],
  myth: [["dubai-14.jpg", "50% 55%"], ["dubai2-1.jpg", "50% 50%"], ["dubai2-15.jpg", "50% 60%"]],
  number: [["dubai2-13.jpg", "50% 50%"], ["dubai-8.jpg", "50% 50%"], ["dubai-24.jpg", "50% 50%"]],
  checklist: [["dubai2-22.jpg", "50% 45%"], ["dubai2-19.jpg", "45% 50%"], ["dubai2-15.jpg", "50% 60%"]],
};
// rows: [theme, ground kind]; the first rows of each layout are the approved 06c plan, rows after "+" are extra coverage
const FPLAN = {
  F1: { item: "marina", rows: [["lab", "dark"], ["freshMorning", "light"], ["dubaiSunset", "vivid"]], ar: ["statsAurora", "dark"], extra: [["platinumNoir", "light"], ["stats", "vivid"]], arExtra: [["poppy", "vivid"]] },
  F2: { item: "metro", rows: [["neonNight", "dark"], ["poppy", "light"], ["statsUltra", "vivid"]], ar: ["duel", "light"], extra: [["midnightLagoon", "dark"]], arExtra: [["dubaiSunset", "vivid"]] },
  F3: { item: "notice", rows: [["midnightLagoon", "dark"], ["poppy", "light"], ["neonNight", "vivid"]], ar: ["plumOrchid", "vivid"], extra: [["statsAurora", "dark"]], arExtra: [["lab", "light"]] },
  F4: { item: "metro", rows: [["platinumNoir", "dark"], ["statsUltra", "dark"], ["neonNight", "dark"]], ar: ["plumOrchid", "dark"], extra: [["lab", "dark"], ["dubaiSunset", "dark"]], arExtra: [] },
  F5: { item: "marina", rows: [["statsUltra", "dark"], ["dubaiSunset", "light"], ["poppy", "vivid"]], ar: ["neonNight", "dark"], extra: [["freshMorning", "vivid"]], arExtra: [] },
  F6: { item: "notice", rows: [["lab", "light"], ["duel", "dark"], ["stats", "light"]], ar: ["lab", "dark"], extra: [["duel", "vivid"], ["stats", "vivid"]], arExtra: [["stats", "dark"]] },
};
const EPLAN = {
  E1: { rows: [["lab", "dark", "law"], ["poppy", "light", "term"], ["neonNight", "dark", "myth"], ["statsUltra", "dark", "number"], ["midnightLagoon", "dark", "checklist"]], ar: ["duel", "vivid", "myth"], arExtra: [["plumOrchid", "light", "law"]] },
  E2: { rows: [["neonNight", "dark", "term"], ["statsAurora", "dark", "myth"], ["platinumNoir", "light", "number"], ["plumOrchid", "light", "checklist"], ["midnightLagoon", "dark", "law"]], ar: ["poppy", "light", "number"], arExtra: [["lab", "vivid", "term"]] },
  E3: { rows: [["stats", "vivid", "myth"], ["plumOrchid", "light", "number"], ["poppy", "light", "checklist"], ["duel", "vivid", "law"], ["lab", "light", "term"]], ar: ["neonNight", "dark", "checklist"], arExtra: [["dubaiSunset", "vivid", "law"]] },
  E5: { rows: [["platinumNoir", "dark", "checklist"], ["neonNight", "dark", "law"], ["midnightLagoon", "dark", "term"], ["stats", "dark", "myth"], ["statsUltra", "dark", "number"]], ar: ["statsAurora", "dark", "term"], arExtra: [["lab", "dark", "number"]] },
  E6: { rows: [["duel", "light", "law"], ["statsAurora", "vivid", "term"], ["poppy", "light", "myth"], ["statsUltra", "dark", "number"], ["neonNight", "dark", "checklist"]], ar: ["freshMorning", "light", "myth"], arExtra: [["dubaiSunset", "vivid", "checklist"]] },
};
// the ground entry of a kind that the layout allows (06c frames used the first entry of the kind)
const gi = (layout, th, kind) => { let avoid = []; for (;;) { const i = findGround(TH[th], kind, avoid); if (i === null) throw new Error(`${layout} ${th}: no allowed ${kind} ground`); if (isAllowed(layout, th, i)) return i; avoid.push(i); } };
const arD = (d) => JSON.parse(JSON.stringify(d), (k, v) => (typeof v === "string" ? digits(v, true) : v));
const R = await makeRenderer(); const plan = [];
const photoOf = (pool, i) => { const [f, pos] = POOLS[pool][i % POOLS[pool].length]; return { src: path.join(photoDir, f), pos, name: f }; };
let li = 0;
for (const [id, P] of Object.entries(FPLAN)) {
  li++; if (only && !only.includes(id)) continue;
  const rows = [...P.rows.map((r) => [...r, "en", 0]), [...P.ar, "ar", 0], ...P.extra.map((r) => [...r, "en", 1]), ...P.arExtra.map((r) => [...r, "ar", 1])];
  for (const [ri, [th, kind, lang, extra]] of rows.entries()) {
    const base = FACTS[P.item], ph = photoOf(P.item, ri + li), d = lang === "ar" ? arD(base.ar) : base.en;
    for (const fmt of ["post", "story"]) {
      const file = `fact-${id}-${th}-${kind}-${fmt}-${lang}.jpg`;
      const g = gi(id, th, kind);
      const r = await R.render({ layout: id, theme: th, gi: g, fmt, lang, d, item: { photo: ph, kw: base.kw }, k: li + ri, date: lang === "ar" ? "8 ديسمبر 2026" : "8 DEC 2026" }, path.join(out, "frames", file));
      plan.push({ group: "fact", extra, item: P.item, photoFile: ph.name, groundKind: kind, code: groundCode(TH[th], g), ...r.checks });
    }
  }
}
li = 0;
for (const [id, P] of Object.entries(EPLAN)) {
  li++; if (only && !only.includes(id)) continue;
  const rows = [...P.rows.map((r) => [...r, "en", 0]), [...P.ar, "ar", 0], ...P.arExtra.map((r) => [...r, "ar", 1])];
  for (const [ri, [th, kind, eduKind, lang, extra]] of rows.entries()) {
    const ph = photoOf(eduKind, ri + li), base = EDU[eduKind], d0 = lang === "ar" ? arD(base.ar) : base.en;
    const d = eduKind === "law" ? { ...d0, big: "90" } : d0; // the law's own figure, as the site's key phrase gives it (map.mjs eduFields)
    const slides = [["cover", "post"], ["step", "post"], ["close", "post"], ["step", "story"]];
    for (const [slide, fmt] of slides) {
      const file = `edu-${id}-${eduKind}-${th}-${kind}-${slide}-${fmt}-${lang}.jpg`;
      const g = gi(id, th, kind);
      const r = await R.render({ layout: id, theme: th, gi: g, fmt, lang, d, item: { photo: ph, kw: base.kw }, k: li + ri, kind: eduKind, slide, closeSave: TCLOSE[lang].save }, path.join(out, "frames", file));
      plan.push({ group: "edu", extra, photoFile: ph.name, groundKind: kind, code: groundCode(TH[th], g), ...r.checks });
    }
  }
}
await R.close();
fs.writeFileSync(path.join(out, "checks.json"), JSON.stringify(plan, null, 1));
const bad = plan.filter((p) => !p.ok);
console.log(`frames ${plan.length} · overflow ${plan.filter((p) => p.overflow.length).length} · low contrast ${plan.filter((p) => p.low.length).length} · logo not clear ${plan.filter((p) => p.clear.length).length} · under the badge ${plan.filter((p) => p.under.length).length} · text under 22 px ${plan.filter((p) => p.small.length).length} · photo warnings ${plan.filter((p) => p.warnings.length).length}`);
for (const b of bad) console.log(" ✗", b.file, failText(b));
process.exit(bad.length ? 1 : 0);
