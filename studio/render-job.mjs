// Render every item of a site payload and upload the files to the site.
//   node studio/render-job.mjs payload.json            (GitHub Actions or the owner's PC)
// payload = { brand, job, callback, items:[{id, format, template, data, image_mode}], delivery?, report?, day? }
// Each item → one or more files → POST callback (multipart: item, position, kind, file, meta)
// then POST <callback-base>/render-complete {brand, items:[ids], failed:[{item,error}]}.
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { digestHtml, postHtml } from "./digest-renderer.mjs";
import { reelCoverCard } from "./reel-cover.mjs";
import { makeStills } from "./rang06c/stills.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const payload = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const SECRET = process.env.IG_API_SECRET;
if (!SECRET) { console.error("IG_API_SECRET missing"); process.exit(2); }
const callback = payload.callback;
const completeUrl = callback.replace(/render-callback$/, "render-complete");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "ig-render-"));

// ── static server for the canvas host page ──
const MIME = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ttf": "font/ttf", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
// The workflow's `npx playwright install` can fetch a NEWER Playwright than the locked playwright-core
// (2026-10-08: 1.64 vs 1.63 → no matching Chromium → every render died in 1 s). Install our own version's browser.
if (!process.env.CHROME_PATH && process.platform !== "win32") {
  const cli = path.join(ROOT, "studio/node_modules/playwright-core/cli.js");
  if (fs.existsSync(cli)) spawnSync(process.execPath, [cli, "install", "chromium"], { stdio: "inherit" });
}
const exe = process.env.CHROME_PATH || (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);
// A crash before the first item used to end the run without calling render-complete, so the site never heard of it
// (2026-10-08). Now every item is reported as failed — the site marks them and alerts the owner at once.
async function reportCrash(e) {
  console.error("✗ engine crashed before rendering:", e);
  try {
    await fetch(completeUrl, { method: "POST", headers: { "X-IG-Secret": SECRET, "Content-Type": "application/json" },
      body: JSON.stringify({ brand: payload.brand, items: [], failed: payload.items.map((i) => ({ item: i.id, error: "engine crashed: " + String(e?.message || e).slice(0, 250) })) }) });
  } catch (err) { console.error("render-complete unreachable:", err.message); }
  process.exit(1);
}
let browser, page;
try {
  browser = await chromium.launch({ executablePath: exe && fs.existsSync(exe) ? exe : undefined });
  page = await browser.newPage();
  await page.goto(base + "/studio/host.html");
  await page.evaluate(() => window.ready);
} catch (e) { await reportCrash(e); }

// Image bank photos come as https://dubilook.com/media/… URLs. The canvas page is on 127.0.0.1, so a cross-origin
// image would taint the canvas: download it here and hand the page a data: URL instead (cached per URL).
const photoCache = new Map();
async function photoData(url) {
  if (!url || typeof url !== "string" || !/^https?:/.test(url)) return null;
  if (photoCache.has(url)) return photoCache.get(url);
  let out = null;
  for (let attempt = 0; attempt < 3 && !out; attempt++) {
    try {
      const r = await fetch(url);
      if (r.ok) out = "data:image/jpeg;base64," + Buffer.from(await r.arrayBuffer()).toString("base64");
    } catch (e) { console.warn("! photo", url, e.message); }
    if (!out) await new Promise((res) => setTimeout(res, 5000));
  }
  photoCache.set(url, out);
  return out;
}
// rang 06c (8 Dec 2026): news, fact and education stills are drawn by the approved 06c layouts (studio/rang06c/) when
// the item can fill one; the card of before («classic», the canvas renderers) stays as the fallback: an item without
// its own photo, a kind 06c has no layout for (carousel-news, story-cover, reel cover, digest), or a 06c render whose
// checks hit. Same files, same positions. payload.stills = "classic" (or STILLS_LOOK=classic) switches 06c off.
const CLASSIC = payload.stills === "classic" || process.env.STILLS_LOOK === "classic";
let S06 = null;
const stillHits = [];
if (!CLASSIC) {
  try { S06 = await makeStills({ browser, day: payload.day, history: payload.history || [], items: payload.items, photoData }); }
  catch (e) { console.error("✗ rang 06c could not start, every still is drawn classic:", e.message); }
}
/** draw one 06c still into `file`; false = draw the classic card (the reason is printed) */
async function still06(s6, file) {
  if (!S06 || !s6) return false;
  try {
    const r = s6.type === "edu" ? await S06.edu(s6.d, { ...s6.opts, file }) : await S06.news(s6.d, s6.fmt, { ...s6.opts, file });
    if (!r) return false;
    if (!r.checks.ok) {
      stillHits.push({ file: path.basename(file), ...r.checks });
      console.error(`✗ rang 06c checks hit on ${path.basename(file)} (${r.checks.layout} ${r.checks.theme}): ${S06.failText(r.checks)} — classic card drawn instead`);
      return false;
    }
    for (const w of r.checks.warnings || []) console.warn(`! ${path.basename(file)}: ${w}`);
    return true;
  } catch (e) { console.error(`✗ rang 06c failed on ${path.basename(file)}: ${e.message} — classic card drawn instead`); return false; }
}
async function still(kind, card, file, s6 = null) {
  if (await still06(s6, file)) return;
  if (card.photo) {
    const data = await photoData(card.photo);
    if (data) { card = { ...card, photo: data }; await page.evaluate((u) => window.DUBILOOK_POSTS.photo(u), data); }
    else { const { photo, ...rest } = card; card = rest; console.warn("! photo unavailable — classic card"); }
  }
  const dataUrl = await page.evaluate(([k, c]) => window.renderCard(k, c, 0.92), [kind, card]);
  fs.writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
}
// Owner 2026-10-10 (sample C): the owner's logo motion (assets/logo-end-dark.mp4, 2.5× speed, 4.13 s) replaces the
// reel's built-in end card (scene 6 starts at 21.4 s in reel.html). 0.4 s cross-fade; the reel's own music keeps
// playing under the logo and fades out in the last second. Any ffmpeg problem keeps the original reel.
const REEL_END_CUT = 21.4, XFADE = 0.4;
function appendLogoEnd(file, d) {
  const logo = path.join(ROOT, "assets", d.logo_end === "light" ? "logo-end-light.mp4" : "logo-end-dark.mp4");
  if (d.logo_end === false || !fs.existsSync(logo)) return false;
  const pr = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", logo], { encoding: "utf8" });
  const L = parseFloat(pr.stdout) || 4.134;
  const off = REEL_END_CUT - XFADE, total = (off + L).toFixed(3);
  const tmp = file.replace(/\.mp4$/, "-end.mp4");
  const p = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-i", logo, "-filter_complex",
    `[0:v]trim=0:${REEL_END_CUT},setpts=PTS-STARTPTS,fps=30,settb=1/30,format=yuv420p,setsar=1[a];` +
    `[1:v]setpts=PTS-STARTPTS,fps=30,settb=1/30,format=yuv420p,setsar=1[b];` +
    `[a][b]xfade=transition=fade:duration=${XFADE}:offset=${off}[v];` +
    `[0:a]apad,atrim=0:${total},afade=t=out:st=${(total - 1).toFixed(3)}:d=1[au]`,
    "-map", "[v]", "-map", "[au]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-ar", "48000", "-b:a", "160k", "-movflags", "+faststart", tmp], { stdio: "inherit" });
  if (p.status || !fs.existsSync(tmp)) { console.warn("! logo end card failed — the reel keeps its own ending"); return false; }
  fs.renameSync(tmp, file);
  console.log(`  + logo end card (${L.toFixed(2)} s), reel now ${total} s`);
  return true;
}

async function upload(itemId, position, kind, file, meta = {}) {
  const fd = new FormData();
  fd.append("item", String(itemId)); fd.append("position", String(position)); fd.append("kind", kind); fd.append("meta", JSON.stringify(meta));
  fd.append("file", new Blob([fs.readFileSync(file)], { type: kind === "video" ? "video/mp4" : kind === "pdf" ? "application/pdf" : "image/jpeg" }), path.basename(file));
  // The site is sometimes slow; a network error or 5xx gets 4 more tries (10 s, 30 s, 60 s, 120 s apart).
  for (let attempt = 0; ; attempt++) {
    let r, err;
    try { r = await fetch(callback, { method: "POST", headers: { "X-IG-Secret": SECRET }, body: fd }); } catch (e) { err = e; }
    if (r) {
      if (r.ok) return;
      err = new Error(`upload ${path.basename(file)} → HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
      if (r.status < 500) throw err;
    }
    if (attempt >= 4) throw err;
    const wait = [10, 30, 60, 120][attempt];
    console.warn(`! ${err.message} — retry in ${wait}s`);
    await new Promise((res) => setTimeout(res, wait * 1000));
  }
}
const cardOf = (d) => ({ type: d.type || "news", category: d.category, headline: d.headline, red: d.red || [], summary: d.summary, angle: d.angle || "", source: d.source, date: d.date, label: d.label, dm_keyword: d.dm_keyword });   // Q1: the keyword CTA pill draws only when this is set
// image bank fields (site ImageBank): photo URL (or false = decided: no photo), credit line, layout panel|bar|overlay
const photoOf = (d) => (d.photo ? { photo: d.photo, photo_credit: d.photo_credit || "", layout: d.layout } : {});

// 2026-10-12: the story that announces a reel had hooks:[] → empty screen. Take the reel's number, its sub line and its
// photo from the parent item (same payload; the site may also send stat/sub/photo itself, which wins).
const byId = new Map((payload.items || []).map((i) => [i.id, i]));
function coverExtras(d) {
  const p = d.parent_id ? byId.get(d.parent_id) : null, r = (p && p.data) || {};
  const out = {
    stat: d.stat ?? (p && p.format === "reel" ? r.statValue ?? null : null),
    statLabel: d.statLabel ?? (p && p.format === "reel" ? r.statLabelShort || r.statUnit || "" : ""),
    sub: d.sub ?? (p && p.format === "reel" ? r.sub || "" : ""),
  };
  const ph = d.photo ? d : (r.photo ? r : null);
  if (ph) Object.assign(out, { photo: ph.photo, photo_credit: ph.photo_credit || "" });
  return out;
}

// Daily PDF digest (IG-COMMENT-DM, design approved 2026-10-15): the 20:00 post image (main file, position 0) and the
// PDF (variant "digest-pdf", position 30 — never part of the Instagram post). Heroes are the published post images.
async function renderDigest(it, f) {
  const d = it.data.digest || {};
  const cards = [];
  for (const c of d.cards || []) cards.push({ ...c, hero: c.hero ? await photoData(c.hero) : null });
  const data = { ...d, keyword: it.data.dm_keyword, cards };
  const dp = await browser.newPage();
  try {
    await dp.goto(base + "/assets/digest/blank.html");
    await dp.setContent(digestHtml(data), { waitUntil: "load" });
    await dp.evaluate(() => document.fonts.ready);
    await dp.pdf({ path: f("digest.pdf"), preferCSSPageSize: true, printBackground: true });
    // 2026-10-17 PART 6: an image of page 1 — the preview on dubilook.com/today/{date} (the host cannot rasterise a PDF)
    const pp = await browser.newPage({ deviceScaleFactor: 2 });
    try {
      await pp.goto(base + "/assets/digest/blank.html");
      await pp.setContent(digestHtml(data), { waitUntil: "load" });
      await pp.evaluate(() => document.fonts.ready);
      await pp.emulateMedia({ media: "print" });
      await (await pp.$(".sheet")).screenshot({ path: f("page1.jpg"), type: "jpeg", quality: 85 });
    } finally { await pp.close(); }
    await dp.setViewportSize({ width: 1080, height: 1350 });
    await dp.setContent(postHtml(data), { waitUntil: "load" });
    await dp.evaluate(() => document.fonts.ready);
    await dp.screenshot({ path: f("0.jpg"), type: "jpeg", quality: 92 });
  } finally { await dp.close(); }
  await upload(it.id, 0, "image", f("0.jpg"));
  await upload(it.id, 30, "pdf", f("digest.pdf"), { variant: "digest-pdf", date: d.date, cards: cards.length });
  await upload(it.id, 31, "image", f("page1.jpg"), { variant: "digest-page1", date: d.date });
}

// R68 (owner 2026-10-17 [stated]): every carousel ends on the fixed «publish this news under your name» poster —
// a static asset, never rendered per carousel (source: assets/end-poster-src/). It replaces «Send this to a colleague».
// Instagram allows 10 slides: cover + at most 8 content slides + the poster (the poster takes the last place).
const END_POSTER = path.join(ROOT, "assets", "end-poster.jpg");
const MAX_SLIDES = 10;

// Fix pack 2026-10-20 #8 (owner decision, reverses R68 «same image everywhere»): comment→DM works only on Instagram, so
// every file that carries the corner keyword badge also gets a BADGE-FREE copy for Telegram and Facebook — variant
// "clean" at CLEAN_BASE + its own position (0 → 40, carousel slide k → 40 + k; the end poster «… COMMENT IT» is not in
// the clean set — commenting only works on Instagram; the reel video at 22). Instagram keeps the badge file; the site picks the clean set for the other platforms.
const CLEAN_BASE = 40;
async function cleanCopy(it, kind, card, file, position, s6 = null) {
  if (!card.dm_keyword) return false;
  await still(kind, { ...card, dm_keyword: null }, file, s6 && { ...s6, opts: { ...s6.opts, badge: false } });
  await upload(it.id, CLEAN_BASE + position, "image", file, { variant: "clean", of: position });
  return true;
}

const done = [], failed = [];
for (const it of payload.items) {
  try {
    const d = it.data || {};
    const f = (n) => path.join(work, `item${it.id}-${n}`);
    if (it.template === "post-digest") { await renderDigest(it, f); done.push(it.id); console.log(`✓ item ${it.id} (digest)`); continue; }
    // light-theme education cards (edu-renderer.js): one 4:5 image, or a checklist carousel
    if (String(it.template || "").startsWith("edu-")) {
      if (d.kind === "checklist") {
        // R69 (R68 high K1 + owner 2026-10-17 21:25 [stated]): the keyword badge on the cover and every step, and the
        // same fixed end poster as news carousels instead of the checklist's own light end slide; ≤ 10 slides
        const steps = (d.steps || []).slice(0, MAX_SLIDES - 2), of = steps.length + 2, kw = d.dm_keyword || null;
        if ((d.steps || []).length > steps.length) console.warn(`! checklist ${it.id}: ${d.steps.length} steps, ${steps.length} fit before the end poster`);
        const cover = { type: "list-cover", title: d.headline, red: d.red || [], subtitle: d.subtitle || "", of, dm_keyword: kw };
        // rang 06c: the whole carousel in one look. The 06c cover needs the item's own photo; without it, or when any
        // 06c slide fails its checks, every slide is the classic light card.
        const e6 = (o) => (six ? { type: "edu", d: { ...d, steps }, opts: { of, ...o } } : null);
        let six = !!(S06 && d.photo);
        if (six) {
          const probe = [[f("0.jpg"), { slide: "cover", slideNo: 0 }], ...steps.map((s, k) => [f(`${k + 1}.jpg`), { slide: "step", step: k, slideNo: k + 1 }])];
          for (const [file, o] of probe) if (!(await still06(e6(o), file))) { six = false; break; }
          if (!six) console.warn(`! checklist ${it.id}: drawn classic (see the line above)`);
        }
        if (!six) await still("edu", cover, f("0.jpg"));
        await upload(it.id, 0, "image", f("0.jpg"));
        const clean = await cleanCopy(it, "edu", cover, f("clean-0.jpg"), 0, e6({ slide: "cover", slideNo: 0 }));
        for (const [k, s] of steps.entries()) {
          const card = { type: "list-item", n: k + 1, title: s.title, body: s.body, slide: { n: k + 2, of }, dm_keyword: kw };
          if (!six) await still("edu", card, f(`${k + 1}.jpg`));
          await upload(it.id, k + 1, "image", f(`${k + 1}.jpg`));
          await cleanCopy(it, "edu", card, f(`clean-${k + 1}.jpg`), k + 1, e6({ slide: "step", step: k, slideNo: k + 1 }));
        }
        await upload(it.id, of - 1, "image", END_POSTER, { end_poster: true });

      } else {
        // rang 06c: the one image of a law, term, myth or number card is the layout's inner slide (it needs no photo)
        const e6 = { type: "edu", d, opts: { slide: "step" } };
        await still("edu", { ...d, type: d.kind }, f("0.jpg"), e6);
        await upload(it.id, 0, "image", f("0.jpg"));
        await cleanCopy(it, "edu", { ...d, type: d.kind }, f("clean-0.jpg"), 0, e6);
      }
      done.push(it.id); console.log(`✓ item ${it.id} (${it.template})`);
      continue;
    }
    // rang 06c for a news or fact card of this item (post 4:5 or story 9:16); the classic card is the fallback
    const n6 = (fmt, opts = {}) => ({ type: "news", d, fmt, opts });
    // Arabic news cards (ar-renderer.js, RTL): 9:16 story (+ the 4:5 card for Telegram) or 4:5 feed post
    if (d.lang === "ar") {
      const card = { ...cardOf(d), type: "news" };
      if (it.format === "story") {
        await still("ar-story", card, f("0.jpg"), n6("story")); await upload(it.id, 0, "image", f("0.jpg"));
        await still("ar", card, f("tg.jpg"), n6("post", { badge: false })); await upload(it.id, 20, "image", f("tg.jpg"), { variant: "telegram" });
      } else if (it.format === "image") {
        await still("ar", card, f("0.jpg"), n6("post")); await upload(it.id, 0, "image", f("0.jpg"));
        await cleanCopy(it, "ar", card, f("clean-0.jpg"), 0, n6("post"));
      } else throw new Error("Arabic " + it.format + " is not built yet");
      done.push(it.id); console.log(`✓ item ${it.id} (${it.template})`);
      continue;
    }
    switch (it.format) {
      case "story":
        if (it.template === "story-cover") { await still("post-story", { type: "story-cover", title: d.title, hooks: d.hooks || [], label: d.label || "NEW POST", ...coverExtras(d) }, f("0.jpg")); }
        else {
          await still("story", cardOf(d), f("0.jpg"), n6("story"));
          // a 9:16 story card is tiny in a Telegram feed — give the channel the 4:5 post card of the same news
          await still("post", cardOf(d), f("tg.jpg"), n6("post", { badge: false }));
        }
        await upload(it.id, 0, "image", f("0.jpg"));
        if (fs.existsSync(f("tg.jpg"))) await upload(it.id, 20, "image", f("tg.jpg"), { variant: "telegram" });
        break;
      case "image":
        await still("post", { ...cardOf(d), ...photoOf(d) }, f("0.jpg"), n6("post"));
        await upload(it.id, 0, "image", f("0.jpg"));
        await cleanCopy(it, "post", { ...cardOf(d), ...photoOf(d) }, f("clean-0.jpg"), 0, n6("post"));
        break;
      case "carousel": {
        const slides = (d.slides || []).slice(0, MAX_SLIDES - 2);
        if ((d.slides || []).length > slides.length) console.warn(`! carousel ${it.id}: ${d.slides.length} stories, ${slides.length} fit before the end poster`);
        // fix pack 2026-10-20 #6 (owner decision): every news slide shows ITS OWN keyword (the slide's dm_keyword), the cover
        // none. A carousel from before (one carousel-level word, slides without) keeps that word on every slide.
        const of = slides.length + 2, perSlide = slides.some((s) => s && s.dm_keyword), kw = perSlide ? null : (d.dm_keyword || null);
        const cover = { type: "cover", title: d.cover_title, date: d.date, hooks: d.cover_hooks || [], of, dm_keyword: kw, ...photoOf(d) };
        await still("post", cover, f("0.jpg"));
        await upload(it.id, 0, "image", f("0.jpg"));
        let clean = await cleanCopy(it, "post", cover, f("clean-0.jpg"), 0);
        for (const [k, s] of slides.entries()) {
          const card = { ...cardOf(s), dm_keyword: perSlide ? (s.dm_keyword || null) : kw, slide: { n: k + 2, of } };
          await still("post", card, f(`${k + 1}.jpg`)); await upload(it.id, k + 1, "image", f(`${k + 1}.jpg`));
          clean = (await cleanCopy(it, "post", card, f(`clean-${k + 1}.jpg`), k + 1)) || clean;
        }
        await upload(it.id, of - 1, "image", END_POSTER, { end_poster: true });   // a main file (a "variant" would leave the post)
        // the clean set must be complete (Telegram/Facebook post it as one album): a slide without a badge is its own clean
        // copy. The end poster («… COMMENT IT») is left out — commenting only works on Instagram.
        if (clean) for (let p = 0; p < of - 1; p++) if (!fs.existsSync(f(`clean-${p}.jpg`))) await upload(it.id, CLEAN_BASE + p, "image", f(`${p}.jpg`), { variant: "clean", of: p });
        break;
      }
      case "reel": {
        // build-reel.mjs reads a delivery; wrap this item's data in a minimal one
        const mini = { run_date: payload.day || new Date().toISOString().slice(0, 10), news: [{ source_domain: d.source_domain || "dubilook.com", source_name: d.source, date: d.date || payload.day, evidence: [] }],
                       reel: { ...d, news_index: 0 } };
        const miniFile = f("delivery.json"); fs.writeFileSync(miniFile, JSON.stringify(mini));
        const out = f("0.mp4");
        const r = spawnSync("node", [path.join(ROOT, "studio/build-reel.mjs"), miniFile, "reel", out, "--workers", "2"], { stdio: "inherit" });
        if (r.status) throw new Error("build-reel failed");
        appendLogoEnd(out, d);
        const audio = fs.existsSync(f("0.audio.json")) ? JSON.parse(fs.readFileSync(f("0.audio.json"), "utf8")) : {};
        await upload(it.id, 0, "video", out, { audio: audio.audio || null, trial: !!d.trial });
        // fix pack 2026-10-20 #8: the keyword badge is burned into S5 → a second, badge-free video for Telegram/Facebook
        if (d.dm_keyword) {
          const miniClean = f("delivery-clean.json"); fs.writeFileSync(miniClean, JSON.stringify({ ...mini, reel: { ...mini.reel, dm_keyword: null } }));
          const outClean = f("clean.mp4");
          const rc = spawnSync("node", [path.join(ROOT, "studio/build-reel.mjs"), miniClean, "reel", outClean, "--workers", "2"], { stdio: "inherit" });
          if (rc.status) console.warn(`! reel ${it.id}: the badge-free copy failed — Telegram/Facebook get the Instagram video`);
          else { appendLogoEnd(outClean, d); await upload(it.id, 22, "video", outClean, { variant: "clean", of: 0 }); }
        }
        // reel cover (grid + Reels tab), sent as variant "cover", used only as cover_url: the hook over the bank photo,
        // or (bundle 2a, OI-103) a template cover when the reel has no photo or the photo cannot be fetched. Always sent.
        await still("post-story", reelCoverCard(d, photoOf(d)), f("cover.jpg"));
        await upload(it.id, 21, "image", f("cover.jpg"), { variant: "cover", template: !d.photo });
        break;
      }
      default: throw new Error("unknown format " + it.format);
    }
    done.push(it.id); console.log(`✓ item ${it.id} (${it.format})`);
  } catch (e) {
    failed.push({ item: it.id, error: String(e.message || e).slice(0, 300) }); console.error(`✗ item ${it.id}: ${e.message}`);
  }
}
if (S06) {
  const six = S06.log.filter((l) => l.look === "06c").length, cls = S06.log.filter((l) => l.look === "classic");
  console.log(`rang 06c: ${six} stills · classic instead ${cls.length} · checks hit ${stillHits.length}`);
  for (const c of cls) console.log(`  classic: ${c.why} · ${c.headline}`);
  if (process.env.STILLS_LOG) fs.writeFileSync(process.env.STILLS_LOG, JSON.stringify({ day: S06.rotation.day, picks: S06.rotation.picks, log: S06.log, hits: stillHits }, null, 1));
  await S06.close();
}
await browser.close(); server.close();
const r = await fetch(completeUrl, { method: "POST", headers: { "X-IG-Secret": SECRET, "Content-Type": "application/json" }, body: JSON.stringify({ brand: payload.brand, items: done, failed }) });
console.log(`render-complete → HTTP ${r.status} · done ${done.length} · failed ${failed.length}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(failed.length && !done.length ? 1 : 0);
