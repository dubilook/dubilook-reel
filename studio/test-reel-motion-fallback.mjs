// [harakat 13] A reel the site asks as "reel-motion" must never cost the day's reel: when the motion renderer passes
// its limit, or the run has no room left for it, render-job.mjs makes today's reel for the item and says why in the
// upload meta (the site writes it to its log as `render_fallback`). Runs render-job.mjs with RENDER_DRY_DIR (no site).
//   node studio/test-reel-motion-fallback.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reel = JSON.parse(fs.readFileSync(path.join(ROOT, "motion/test/item-1087.json"), "utf8"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rmf-"));
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log("  ✗ " + m); } };

function run(name, data, env) {
  const pf = path.join(tmp, `${name}.json`), dir = path.join(tmp, name);
  fs.writeFileSync(pf, JSON.stringify({ brand: "test", job: 1, day: "2026-12-09", items: [
    { id: 7, format: "reel", template: "reel-motion", data },
    { id: 8, format: "story", template: "story-cover", data: { title: data.hook, hooks: [], label: "NEW REEL", parent_id: 7 } }] }));
  const r = spawnSync(process.execPath, [path.join(ROOT, "studio/render-job.mjs"), pf], { env: { ...process.env, IG_API_SECRET: "", RENDER_DRY_DIR: dir, ...env }, encoding: "utf8", maxBuffer: 64 << 20 });
  const m = fs.existsSync(path.join(dir, "manifest.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")) : null;
  return { code: r.status, log: (r.stdout || "") + (r.stderr || ""), m, at: (pos) => m && m.files.find((f) => f.item === 7 && f.position === pos), dir };
}
const seconds = (file) => parseFloat(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout);

// 1) the motion renderer passes its limit (here: 1.2 s) → today's reel, with its badge-free copy and its cover
{
  const r = run("limit", { ...reel, dm_keyword: "Backed" }, { MOTION_LIMIT_MIN: "0.02" });
  ok(r.code === 0 && r.m && r.m.failed.length === 0 && r.m.done.includes(7) && r.m.done.includes(8), "limit: the item is not done: exit " + r.code + " " + JSON.stringify(r.m && r.m.failed));
  const v = r.at(0);
  ok(v && v.kind === "video" && /^motion reel: passed its limit of 0\.02 min, the reel of before was made$/.test(v.meta.fallback || ""), "limit: no meta.fallback on the video: " + JSON.stringify(v && v.meta));
  ok(v && !v.meta.motion && v.meta.trial === false && "audio" in v.meta, "limit: the video of before carries a motion plan, or lost audio / trial");
  ok(v && v.bytes > 500000 && Math.abs(seconds(path.join(r.dir, v.file)) - 25.1) < 1.5, "limit: the file is not today's 25 s reel: " + (v && seconds(path.join(r.dir, v.file))));
  ok(r.at(22) && r.at(22).meta.variant === "clean" && !r.at(22).meta.fallback, "limit: the reel of before has no badge-free copy at 22");
  ok(r.at(21) && r.at(21).meta.variant === "cover", "limit: no cover at 21");
  ok(/✗ FALLBACK motion reel of item 7: passed its limit of 0\.02 min/.test(r.log) && /FALLBACK item 7 0\.mp4: motion reel: passed its limit/.test(r.log), "limit: the run log does not say it");
  ok(r.m.fallbacks.length === 1 && r.m.plans.length === 0, "limit: fallbacks " + JSON.stringify(r.m.fallbacks));
}
// 2) the run has no room left for a motion reel → it is not even started
{
  const t0 = Date.now();
  const r = run("room", { ...reel, dm_keyword: null }, { RUN_BUDGET_MIN: "0" });
  const v = r.at(0);
  ok(r.code === 0 && v && /^motion reel: no room left in this run for a motion reel/.test(v.meta.fallback || ""), "room: " + JSON.stringify(v && v.meta));
  ok(!/safe audit|bundle/.test(r.log), "room: the motion renderer was started");
  ok(!r.at(22), "room: a reel without a keyword got a badge-free copy");
  ok(r.at(21) && r.m.done.length === 2, "room: cover or story missing");
  console.log(`  (room: ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
// 3) the same item asked as before ("reel-news"): no motion, no fallback, nothing new in the meta
{
  const pf = path.join(tmp, "plain.json"), dir = path.join(tmp, "plain");
  fs.writeFileSync(pf, JSON.stringify({ brand: "test", job: 1, day: "2026-12-09", items: [{ id: 7, format: "reel", template: "reel-news", data: reel }] }));
  const r = spawnSync(process.execPath, [path.join(ROOT, "studio/render-job.mjs"), pf], { env: { ...process.env, RENDER_DRY_DIR: dir }, encoding: "utf8", maxBuffer: 64 << 20 });
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")), v = m.files.find((f) => f.position === 0);
  ok(r.status === 0 && v && JSON.stringify(Object.keys(v.meta)) === '["audio","trial"]', "plain: meta of a reel of before changed: " + JSON.stringify(v && v.meta));
  ok(!/FALLBACK|new render method/.test(r.stdout + r.stderr), "plain: the log speaks of the new method");
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
