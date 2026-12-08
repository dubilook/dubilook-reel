// [harakat 08] PLAN -> mp4. The motion renderer of the daily reel (ENGINE-MOVE-PLAN part 2).
// Usage: node render-reel.mjs <plan.json | item.json> <out.mp4> [--day 2026-11-27] [--history history.json]
//          [--music <folder | file | none>] [--audit-every 10] [--no-audit] [--concurrency N]
//   1. an item file (it has `hook`) is planned first with picker/pick.mjs; a plan file is used as it is
//   2. SAFE AUDIT: stills of the whole reel with the Instagram safe area measured on them. A plan with any text outside
//      is REFUSED (exit 3, the list is written to <out>.audit.json): the engine then renders today's reel instead.
//   3. the video is rendered silent
//   4. the music step of the engine (scripts/music-step.mjs): licence gate, day pick, fades to the real length, audio.json
// Beside the mp4: <out>.plan.json (what the site stores as `meta.motion`), <out>.audio.json, <out>.timing.json.
// Exit codes: 0 done · 2 no plan · 3 refused by the safe audit · 1 anything else.
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pick, reelProps } from "./picker/pick.mjs";
import { addMusic } from "./scripts/music-step.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const has = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const day = opt("--day", null);
const historyFile = opt("--history", null);
// the music folder of the engine: `../assets/music` when this folder is the engine's `motion/`, the engine beside the lab otherwise
const MUSIC_DIRS = [path.resolve(HERE, "../assets/music"), path.resolve(HERE, "../instagram-studio/engine/assets/music")];
const MUSIC = opt("--music", process.env.REEL_MUSIC ?? MUSIC_DIRS.find((d) => fs.existsSync(d)) ?? MUSIC_DIRS[0]);
const every = Number(opt("--audit-every", 10));
const concurrency = opt("--concurrency", null);
const noAudit = has("--no-audit");
const [inFile, outFile] = args;
if (!inFile || !outFile) {
  console.error("usage: render-reel.mjs <plan.json | item.json> <out.mp4> [--day YYYY-MM-DD] [--history history.json] [--music <folder|file|none>] [--audit-every N] [--no-audit]");
  process.exit(1);
}
const stem = outFile.replace(/\.mp4$/i, "");
const T = { start: Date.now() };
const lap = (k, t0) => { T[k] = Math.round((Date.now() - t0) / 100) / 10; };

// 1) the plan
let plan = JSON.parse(fs.readFileSync(inFile, "utf8"));
if (!Array.isArray(plan.parts)) {
  const item = plan;
  // [harakat 09] The site sends the photo of an item as a URL. It is fetched for this render only, into a folder git
  // ignores (the engine repo is public, a photo is never stored in it). If it cannot be fetched the item is planned
  // without its photo: the picker then leaves out what needs it and the reel is still whole.
  if (/^https?:/.test(item.photo ?? "")) {
    const rel = `assets/items/photo-${String(item.id ?? "item").replace(/[^\w-]/g, "_")}.jpg`;
    let saved = false;
    for (let a = 0; a < 3 && !saved; a++) {
      try {
        const r = await fetch(item.photo, { headers: { "User-Agent": "Mozilla/5.0 reel-render" }, signal: AbortSignal.timeout(30000) });
        const type = r.headers.get("content-type") ?? "";
        if (!r.ok || !/^image\//.test(type)) throw new Error(`HTTP ${r.status} ${type}`);
        const file = path.join(HERE, "public", rel);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
        saved = true;
      } catch (e) { console.warn(`! photo, try ${a + 1}: ${e.message}`); }
    }
    if (saved) item.photo = rel;
    else { console.warn("! the photo of the item could not be fetched: planned without it"); item.photo = null; }
  }
  plan = pick(item, historyFile ? JSON.parse(fs.readFileSync(historyFile, "utf8")) : [], day ?? item.day ?? new Date().toISOString().slice(0, 10));
}
if (plan.ok === false) {
  console.error(plan.reason);
  process.exit(2);
}
const props = reelProps(plan);
fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });

let t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.join(HERE, "src/index.ts"), publicDir: path.join(HERE, "public"), webpackOverride: (c) => c });
lap("bundle", t0);
const browser = await openBrowser("chrome");
let code = 0;
try {
  // 2) the safe audit of THIS plan, before any video frame is rendered
  if (!noAudit) {
    t0 = Date.now();
    const auditProps = { ...props, audit: true };
    const comp = await selectComposition({ serveUrl, id: "DailyReel", inputProps: auditProps, puppeteerInstance: browser, logLevel: "error" });
    const frames = [];
    for (let f = 0; f < comp.durationInFrames; f += every) frames.push(f);
    if (frames[frames.length - 1] !== comp.durationInFrames - 1) frames.push(comp.durationInFrames - 1);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "reel-audit-"));
    const rows = [];
    let next = 0;
    const worker = async () => {
      for (;;) {
        const i = next++;
        if (i >= frames.length) return;
        await renderStill({ composition: comp, serveUrl, output: path.join(tmp, `a${frames[i]}.jpg`), frame: frames[i], inputProps: auditProps, scale: 0.2, imageFormat: "jpeg", jpegQuality: 60, puppeteerInstance: browser, logLevel: "error",
          onBrowserLog: (l) => { if (String(l.text).startsWith("SAFEAUDIT ")) rows.push(JSON.parse(String(l.text).slice(10))); } });
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    fs.rmSync(tmp, { recursive: true, force: true });
    // one line per still: the frame it was asked for is the last line a still prints
    const byFrame = new Map(rows.map((r) => [r.frame, r]));
    const bad = [...byFrame.values()].filter((r) => r.out.length).sort((a, b) => a.frame - b.frame);
    lap("audit", t0);
    const report = { frames: frames.length, measured: byFrame.size, every, textsAtRest: [...byFrame.values()].reduce((n, r) => n + r.seen, 0), framesWithTextOutside: bad.length, outside: bad.map((r) => ({ frame: r.frame, texts: r.out.map((o) => `${o.why}: ${o.text}`) })) };
    fs.writeFileSync(`${stem}.audit.json`, JSON.stringify(report, null, 1));
    if (byFrame.size < frames.length) throw new Error(`safe audit: only ${byFrame.size} of ${frames.length} stills were measured`);
    if (bad.length) {
      console.error(`REFUSED by the safe audit: text outside the Instagram safe area, or a name on another name or pin, in ${bad.length} of ${frames.length} stills (see ${stem}.audit.json)`);
      code = 3;
    } else console.log(`safe audit: ${frames.length} stills, ${report.textsAtRest} texts, zero outside (${T.audit} s)`);
  }
  if (!code) {
    // 3) the video, silent
    t0 = Date.now();
    const composition = await selectComposition({ serveUrl, id: "DailyReel", inputProps: props, puppeteerInstance: browser, logLevel: "error" });
    const silent = `${stem}.silent.mp4`;
    await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: silent, inputProps: props, crf: 19, pixelFormat: "yuv420p", imageFormat: "jpeg", jpegQuality: 96, muted: true, puppeteerInstance: browser, logLevel: "error", ...(concurrency ? { concurrency: Number(concurrency) } : {}) });
    lap("render", t0);
    // 4) the music step of the engine
    t0 = Date.now();
    const seconds = composition.durationInFrames / composition.fps;
    const which = plan.kind === "trial" ? "trial_reel" : "reel";
    const audio = addMusic({ silent, outFile, seconds, music: MUSIC, runDate: plan.day ?? day ?? new Date().toISOString().slice(0, 10), which });
    fs.rmSync(silent);
    lap("music", t0);
    T.total = Math.round((Date.now() - T.start) / 100) / 10;
    const { start: _s, ...timing } = T;
    fs.writeFileSync(`${stem}.plan.json`, JSON.stringify({ motion: { theme: plan.theme, techniques: plan.techniques, end: plan.end, objects: plan.objects ?? [], frames: composition.durationInFrames, kind: plan.kind ?? null, day: plan.day ?? null }, plan }, null, 1));
    fs.writeFileSync(`${stem}.timing.json`, JSON.stringify({ videoSeconds: seconds, frames: composition.durationInFrames, ...timing, workPerVideoSecond: Math.round((T.total / seconds) * 100) / 100, cpus: os.cpus().length }, null, 1));
    console.log(`done: ${outFile} (${seconds.toFixed(1)} s video, ${(fs.statSync(outFile).size / 1048576).toFixed(1)} MB) in ${T.total} s: bundle ${T.bundle}, audit ${T.audit ?? 0}, render ${T.render}, music ${T.music}` + (audio.audio.type === "music" ? ` · music: ${audio.audio.file} from ${audio.audio.start_sec}s` : " · NO AUDIO"));
  }
} catch (e) {
  console.error(String(e?.stack ?? e).slice(0, 1500));
  code = 1;
} finally {
  await browser.close({ silent: true });
}
process.exit(code);
