// rang 06c lab CLI: the new posts and stories of one or more items, in today's payload shape.
//   node studio/stills06c.mjs <job.json> <outDir>
// job = { day?, history?, items: [ { id, template, data, override?: { layout, theme, ground, k } } ] }  (or one item alone)
//   data = what the site sends today (post-news / story-news / story-fact / edu-*), plus for the lab:
//   data.lang "en" | "ar", data.photo = a URL or a local file, data.photo_pos = CSS focal point ("50% 40%").
// Writes for a news item <id>-post.jpg (with the COMMENT badge when dm_keyword is set), <id>-post-clean.jpg, <id>-story.jpg;
// for an education item <id>-cover.jpg, <id>-step[-n].jpg, <id>-close.jpg, <id>-story.jpg; and checks.json.
// Exit code 1 when any automatic check has a hit or a blocked layout × theme × ground was asked for.
import fs from "node:fs";
import path from "node:path";
import { makeStills } from "./rang06c/stills.mjs";

const job0 = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const job = Array.isArray(job0.items) ? job0 : { items: [job0] };
const out = path.resolve(process.argv[3] || "out-stills06c"); fs.mkdirSync(out, { recursive: true });
const jobDir = path.dirname(path.resolve(process.argv[2]));
const cache = new Map();
async function photoData(url) { // http(s) photo → data URL (the page never loads a remote file itself)
  if (cache.has(url)) return cache.get(url);
  let v = null;
  for (let a = 0; a < 3 && !v; a++) { try { const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 stills-lab" } }); if (r.ok) v = `data:${r.headers.get("content-type") || "image/jpeg"};base64,` + Buffer.from(await r.arrayBuffer()).toString("base64"); } catch (e) { console.warn("! photo", e.message); } }
  cache.set(url, v); return v;
}
for (const it of job.items) { const d = it.data || {}; if (d.photo && !/^(https?:|data:)/.test(d.photo) && !path.isAbsolute(d.photo)) d.photo = path.join(jobDir, d.photo); if (it.lang && !d.lang) d.lang = it.lang; }
const S = await makeStills({ day: job.day || new Date().toISOString().slice(0, 10), history: job.history || [], items: job.items, photoData });
const results = []; let fails = 0;
const put = (id, name, r) => { if (!r) { console.log(`  · ${id} ${name}: classic (see checks.json)`); return; } results.push({ id, name, pick: r.pick, ...r.checks }); if (!r.checks.ok) { fails++; console.log(`  ✗ ${id} ${name}: ${S.failText(r.checks)}`); } else console.log(`  ✓ ${id} ${name}: ${r.pick.layout} · ${r.pick.theme} · ground ${r.pick.ground} (${r.pick.groundKind})${r.checks.warnings.length ? " · " + r.checks.warnings.join("; ") : ""}`); };
for (const it of job.items) {
  const d = it.data || {}, id = it.id ?? "item", f = (n) => path.join(out, `${id}-${n}.jpg`), ov = it.override || null;
  try {
    if (String(it.template || "").startsWith("edu-") || (d.kind && !d.type)) {
      const o = { override: ov };
      if (d.photo) put(id, "cover", await S.edu(d, { ...o, slide: "cover", file: f("cover") }));
      if (d.kind === "checklist") for (let k = 0; k < d.steps.length; k++) put(id, `step-${k + 1}`, await S.edu(d, { ...o, slide: "step", step: k, file: f(`step-${k + 1}`) }));
      else put(id, "step", await S.edu(d, { ...o, slide: "step", file: f("step") }));
      put(id, "close", await S.edu(d, { ...o, slide: "close", file: f("close") }));
      if (d.photo) put(id, "story", await S.edu(d, { ...o, fmt: "story", file: f("story") }));
    } else {
      put(id, "post", await S.news(d, "post", { override: ov, file: f("post") }));
      if (d.dm_keyword) put(id, "post-clean", await S.news(d, "post", { override: ov, badge: false, file: f("post-clean") }));
      put(id, "story", await S.news(d, "story", { override: ov, file: f("story") }));
    }
  } catch (e) { fails++; console.log(`  ✗ ${id}: ${e.message}`); results.push({ id, error: e.message }); }
}
await S.close();
fs.writeFileSync(path.join(out, "checks.json"), JSON.stringify({ day: S.rotation.day, picks: S.rotation.picks, results, log: S.log.filter((l) => l.look === "classic") }, null, 1));
console.log(`${results.length} files · ${fails} failed · ${path.join(out, "checks.json")}`);
process.exit(fails ? 1 : 0);
