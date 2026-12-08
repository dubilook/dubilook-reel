// The safe area audit of every technique: stills with the safe area drawn on them, every text outside it boxed in red,
// and a count. "Zero text outside" is a number here, not a judgement.
// Usage: node scripts/safe-audit.mjs <outDir> [variants.json] [every]
//   variants.json: [{ "tag": "L08-min", "id": "L08", "props": { ... } }, ...]   (default: the 12 techniques with their default props)
//   every: one audited still every N frames (default 12)
// Writes <outDir>/audit.json (every text found outside, per frame), <outDir>/summary.json and one contact sheet per variant.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
const [dir = "out/review/h07/safe", variantsFile, everyArg] = process.argv.slice(2);
const every = Number(everyArg ?? 12);
const ids = Array.from({ length: 12 }, (_, i) => `L${String(i + 1).padStart(2, "0")}`);
const variants = variantsFile ? JSON.parse(fs.readFileSync(variantsFile, "utf8")) : ids.map((id) => ({ tag: id, id, props: {} }));
fs.mkdirSync(dir, { recursive: true });
const jobs = variants.map((v) => ({ id: v.id, tag: v.tag, props: { ...(v.props ?? {}), audit: true }, every, out: `${dir}/frames/${v.tag}-{f}.jpg`, scale: 0.25 }));
fs.writeFileSync(`${dir}/jobs.json`, JSON.stringify(jobs));
const r = spawnSync("node", ["scripts/stills.mjs", `${dir}/jobs.json`], { stdio: "inherit", env: { ...process.env, AUDIT_OUT: `${dir}/audit.json` } });
if (r.status !== 0) process.exitCode = 1;
const audit = JSON.parse(fs.readFileSync(`${dir}/audit.json`, "utf8"));
const summary = {};
for (const v of variants) {
  const rows = audit.filter((a) => a.tag === v.tag);
  const bad = rows.filter((a) => a.out.length);
  const texts = {};
  for (const a of bad) for (const o of a.out) (texts[`${o.why}: ${o.text}`] ??= []).push(a.frame);
  summary[v.tag] = { frames: rows.length, texts: rows.reduce((n, a) => n + a.seen, 0), inFlight: rows.reduce((n, a) => n + (a.flying ?? 0), 0), settling: rows.reduce((n, a) => n + (a.settling ?? 0), 0), framesWithTextOutside: bad.length, outside: Object.fromEntries(Object.entries(texts).map(([k, f]) => [k, `${f.length} frames, ${Math.min(...f)} to ${Math.max(...f)}`])) };
  const files = fs.readdirSync(`${dir}/frames`).filter((f) => f.startsWith(`${v.tag}-`)).sort();
  const cols = Math.min(12, files.length);
  const rowsN = Math.ceil(files.length / cols);
  fs.writeFileSync(`${dir}/list-${v.tag}.txt`, files.map((f) => `file 'frames/${f}'`).join("\n"));
  spawnSync(`ffmpeg -y -v error -f concat -safe 0 -i ${dir}/list-${v.tag}.txt -vf "tile=${cols}x${rowsN}:padding=4:color=0x222222" -frames:v 1 -q:v 4 ${dir}/sheet-${v.tag}.jpg`, { shell: true, stdio: "inherit" });
  fs.rmSync(`${dir}/list-${v.tag}.txt`);
}
fs.writeFileSync(`${dir}/summary.json`, JSON.stringify(summary, null, 1));
const total = Object.values(summary).reduce((n, s) => n + s.framesWithTextOutside, 0);
for (const [k, s] of Object.entries(summary)) console.log(`${k}: ${s.frames} frames, ${s.texts} texts at rest (${s.inFlight} in flight, ${s.settling} settling), ${s.framesWithTextOutside} frames with text outside`, s.framesWithTextOutside ? JSON.stringify(s.outside) : "");
console.log(total ? `TEXT OUTSIDE in ${total} frames` : "ZERO text outside the safe area");
