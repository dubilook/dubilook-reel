// rang 06c · one frame: HTML and CSS of the approved layouts, drawn in Chromium, measured, checked, saved as JPEG.
// Port of _claude/design-input/rang-06/proposal/render.mjs. EVERY render runs the automatic checks (checks.js):
//   overflow · contrast against what is really painted under the text · logo clearance (24 px) · nothing under the badge
// plus the rotation rule (a blocked layout × theme × ground is refused before drawing) and a photo size warning.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { TH, groundOf, baseCss, fontsCss, badge, UPPER, digits, tail, TAIL, solid } from "./base.mjs";
import { FACT_LAYOUTS } from "./facts.mjs";
import { EDU_LAYOUTS } from "./edu.mjs";
import { assertAllowed } from "./rotation.mjs";
import { CLOSE } from "./map.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const LAYOUT_FN = { ...Object.fromEntries(Object.entries(FACT_LAYOUTS).map(([k, v]) => [k, v[1]])), ...Object.fromEntries(Object.entries(EDU_LAYOUTS).map(([k, v]) => [k, v[1]])) };
export const LAYOUT_NAMES = { ...Object.fromEntries(Object.entries(FACT_LAYOUTS).map(([k, v]) => [k, v[0]])), ...Object.fromEntries(Object.entries(EDU_LAYOUTS).map(([k, v]) => [k, v[0]])) };
export const FACT_GROW = true; // short real texts fill the frame (see render())
export const MIN_PHOTO = 1080; // a photo under 1080 px on its short side is flagged (lesson 141)

// grain: seeded noise drawn once in the page (the proposal used a grain.png; same overlay blend, no extra file)
const GRAIN_JS = `(() => { const el = document.querySelector(".grain"); if (!el) return; const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), im = x.createImageData(256, 256); let s = 20261208; for (let i = 0; i < im.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = s >>> 24; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); el.style.backgroundImage = "url(" + c.toDataURL() + ")"; })();`;

export function frameHtml(spec) {
  const t = TH[spec.theme]; const rtl = spec.lang === "ar"; const story = spec.fmt === "story";
  const W = 1080, H = story ? 1920 : 1350; const g = groundOf(t, spec.gi);
  // Arabic: the Arabic face first (its unicode-range is Arabic only), then the Latin face of the theme, which also
  // carries the theme's numbers face: Latin digits inside Arabic text come from it [stated owner 8 Dec 2026]
  const fd = rtl ? `"${t.rtlDisplayFamily}", "${t.fonts.display}"` : `"${t.fonts.display}"`;
  const ft = rtl ? `"${t.fontsRtl.text}", "${t.fonts.text}"` : `"${t.fonts.text}"`;
  const kw = spec.item.kw ? String(spec.item.kw).toUpperCase() : null;
  const L = rtl ? "ar" : "en";
  const close = { save: spec.closeSave || CLOSE[L].save, follow: CLOSE[L].follow, cta: () => digits(CLOSE[L].cta(kw, spec.d), rtl) };
  const c = { t, g, d: spec.d, W, H, rtl, story, item: { ...spec.item, kw: kw || "" }, k: spec.k ?? 0, date: spec.date || "", slide: spec.slide, kind: spec.kind, close, step: spec.step, of: spec.of, slideNo: spec.slideNo };
  const body = LAYOUT_FN[spec.layout](c);
  // [harakat 09] stories: the area under the logo row is closed with the theme's colours (F5 stands on its dark scrim)
  const tailHtml = story && TAIL[spec.layout] ? tail({ ...c, tailG: spec.layout === "F5" ? solid("#0B0B12") : g }, TAIL[spec.layout]) : "";
  const badgeHtml = !story && kw && spec.badge !== false ? badge(t, g, kw, rtl) : "";
  return `<!doctype html><html dir="${rtl ? "rtl" : "ltr"}" lang="${L}"><head><meta charset="utf-8"><style>${fontsCss()}${baseCss(W, H)}
:root{--fd:${fd};--fc:"${t.fonts.condensed}";--ft:${ft};--ftl:"${t.fonts.text}";--dk:1}</style></head>
<body><div class="card" id="card">${body}${tailHtml}${badgeHtml}${t.grain > 0 ? `<div class="grain" style="opacity:${0.12 * t.grain}"></div>` : ""}</div></body></html>`;
}

export async function makeRenderer({ browser: given, chromium, executablePath } = {}) {
  // a tiny static server: fonts and logos from the repo, the frame page from memory, local photos by token
  const pages = new Map(), files = new Map(); let seq = 0;
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    if (u.pathname.startsWith("/__p/")) { const h = pages.get(u.pathname); if (!h) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[".html"] }); return res.end(h); }
    if (u.pathname.startsWith("/__f/")) { const f = files.get(u.pathname); if (!f || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[path.extname(f).toLowerCase()] || "application/octet-stream" }); return fs.createReadStream(f).pipe(res); }
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser = given, own = false;
  if (!browser) {
    const pw = chromium || (await import("playwright-core")).chromium;
    const exe = executablePath || process.env.CHROME_PATH || (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);
    // With no Chrome given, Playwright starts the browser of ITS OWN version. A workflow step like `npx playwright install`
    // fetches the browser of the NEWEST Playwright instead (8 Dec 2026: 1.65 against the locked 1.63, every still died in
    // 1 s with "Executable doesn't exist"). So the browser of the version that is really loaded is installed here; when it
    // is already there this takes a moment and downloads nothing. `render-job.mjs` does the same for the live renders.
    if (!(exe && fs.existsSync(exe))) {
      try {
        const cli = path.join(path.dirname(createRequire(import.meta.url).resolve("playwright-core/package.json")), "cli.js");
        const r = spawnSync(process.execPath, [cli, "install", "chromium"], { stdio: "inherit" });
        if (r.status !== 0) console.warn("! the browser of the loaded playwright-core could not be installed (exit " + r.status + ")");
      } catch (e) { console.warn("! playwright-core cli not found: " + e.message); }
    }
    browser = await pw.launch({ executablePath: exe && fs.existsSync(exe) ? exe : undefined }); own = true;
  }
  const page = await browser.newPage();
  const checksJs = fs.readFileSync(path.join(HERE, "checks.js"), "utf8");
  const log = [];

  /** a photo source the page can load: a data: URL as is, a local file through the server, http(s) as given */
  function photoSrc(src) {
    if (!src) return null;
    if (/^(data:|https?:)/.test(src)) return src;
    const key = `/__f/${++seq}${path.extname(src)}`; files.set(key, path.resolve(src)); return base + key;
  }

  async function render(spec, file) {
    assertAllowed(spec.layout, spec.theme, spec.gi);
    if (!LAYOUT_FN[spec.layout]) throw new Error("rang 06c: no layout " + spec.layout);
    const t = TH[spec.theme]; const rtl = spec.lang === "ar"; const story = spec.fmt === "story";
    const W = 1080, H = story ? 1920 : 1350;
    const item = { ...spec.item, photo: spec.item.photo ? { ...spec.item.photo, src: photoSrc(spec.item.photo.src) } : null };
    const html = frameHtml({ ...spec, item });
    if (/\bclass="ph"[^>]*url\('(null|undefined)?'\)/.test(html) || (html.includes('class="ph"') && !item.photo)) throw new Error(`rang 06c: ${spec.layout} ${spec.slide || ""} ${spec.fmt} needs the item's photo`);
    const key = `/__p/${++seq}.html`; pages.set(key, html);
    await page.setViewportSize({ width: W, height: H });
    await page.goto(base + key, { waitUntil: "load" });
    pages.delete(key);
    await page.evaluate(() => document.fonts.ready);
    // the photo must really be there (a broken photo would give an empty slot): load it and read its size
    const ph = item.photo ? await page.evaluate(async (src) => { const im = new Image(); im.src = src; try { await im.decode(); } catch (e) { return null; } return { w: im.naturalWidth, h: im.naturalHeight }; }, item.photo.src) : null;
    if (item.photo && !ph) throw new Error("rang 06c: the photo could not be loaded");
    await page.evaluate(GRAIN_JS);
    // display size class of this face: measured width per character of a sample in the face
    const info = await page.evaluate(([rtl, upper]) => {
      const s = document.createElement("span"); s.style.cssText = `font-family:var(--fd);font-size:100px;white-space:nowrap;position:absolute;visibility:hidden;${upper ? "text-transform:uppercase" : ""}`;
      s.textContent = rtl ? "إيجارات دبي مارينا ترتفع مع نفاد الشقق" : "Dubai Marina rents climb as flats run out";
      document.body.appendChild(s); const em = s.getBoundingClientRect().width / 100 / s.textContent.length; s.remove();
      const dk = rtl ? (em <= 0.42 ? 1 : em <= 0.5 ? 0.9 : 0.8) : (em <= 0.44 ? 1 : em <= 0.54 ? 0.86 : 0.72);
      document.documentElement.style.setProperty("--dk", dk);
      return { em: +em.toFixed(3), dk };
    }, [rtl, UPPER.has(t.fonts.display)]);
    // inner slides: the text grows (never shrinks) until the column is full, at most 1.4x
    await page.evaluate(() => {
      window.__over = (el) => { if (el.scrollHeight > el.clientHeight + 3) return true; for (const k of el.querySelectorAll("*")) { const cs = getComputedStyle(k); if (cs.overflow === "hidden" && k.scrollHeight > k.clientHeight + 3) return true; } return false; };
      for (const el of document.querySelectorAll(".grow")) { let g = 1; el.style.setProperty("--gs", g); if (__over(el)) continue; while (g < 1.4) { el.style.setProperty("--gs", g + 0.04); if (__over(el)) { el.style.setProperty("--gs", g); break; } g += 0.04; } }
    });
    // [harakat 08, not in the proposal] real news is often much shorter than the longest case the boards were drawn
    // with (headline 60 + summary 130, education headline 70), and then the headline box leaves the frame empty. When
    // the text is under three quarters of that length AND its box is under 72 % full, the box (covers and fact cards:
    // a .fit box with a headline) grows its text in 4 % steps, like the inner slides, until it is 86 % full, at most
    // 1.28x. Texts near the tested length (every approved 06c frame) are never touched.
    const len = (x) => String(x || "").length;
    const q = rtl ? 0.5 : 0.75; // Arabic says the same in fewer letters
    const short = spec.kind ? len(spec.d.headline) < q * 70 : len(spec.d.headline) + len(spec.d.summary) < q * 190;
    const grown = !FACT_GROW || !short ? 1 : await page.evaluate(() => {
      let most = 1;
      const fill = (el) => { const k = [...el.children].filter((x) => x.getBoundingClientRect().height > 0); if (!k.length) return 1; const top = Math.min(...k.map((x) => x.getBoundingClientRect().top)), bot = Math.max(...k.map((x) => x.getBoundingClientRect().bottom)); return (bot - top) / el.clientHeight; };
      for (const el of document.querySelectorAll(".fit:not(.grow)")) {
        if (!el.querySelector(".hl") || __over(el) || fill(el) >= 0.72) continue;
        const kids = [el, ...el.querySelectorAll("*")].filter((k) => [...k.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
        const base = kids.map((k) => parseFloat(getComputedStyle(k).fontSize));
        let f = 1; const set = (v) => kids.forEach((k, i) => { k.style.fontSize = base[i] * v + "px"; });
        while (f + 0.04 <= 1.281 && fill(el) < 0.86) { const nf = +(f + 0.04).toFixed(2); set(nf); if (__over(el) || el.scrollWidth > el.clientWidth + 2) { set(f); break; } f = nf; }
        most = Math.max(most, f);
      }
      return most;
    });
    // one word giants (a number, a term, a keyword) shrink to the width of their column, never wrap
    await page.evaluate(() => { for (const el of document.querySelectorAll(".fitw")) { el.style.whiteSpace = "nowrap"; let fs = parseFloat(getComputedStyle(el).fontSize); while (el.scrollWidth > el.clientWidth + 1 && fs > 30) { fs -= 4; el.style.fontSize = fs + "px"; } } });
    // real news can be longer than the tested limits (headline 60, summary 130): a box that is still too full shrinks its
    // text in 3 % steps, never under the minimum sizes of LAYOUTS.md (body 34 post / 36 story, nothing under 22).
    // The factor is reported (checks.shrunk); a box that cannot fit even then stays an overflow failure.
    const shrunk = await page.evaluate((story) => {
      let worst = 1; const floorBody = story ? 36 : 34;
      for (const el of document.querySelectorAll(".fit")) {
        if (!__over(el)) continue;
        const kids = [el, ...el.querySelectorAll("*")].filter((k) => [...k.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
        const base = kids.map((k) => parseFloat(getComputedStyle(k).fontSize));
        let f = 1;
        // [harakat 09] each text stops at its own floor and the others go on (before, the first text at its floor stopped
        // the whole box: a long Arabic headline over a 37 px summary could give back only 6 % and stayed an overflow)
        const floor = kids.map((k, i) => Math.min(base[i], k.classList.contains("txt") && base[i] >= floorBody ? floorBody : 22));
        while (__over(el) && f > 0.7) {
          const nf = +(f - 0.03).toFixed(2);
          if (kids.every((k, i) => base[i] * nf < floor[i])) break;
          f = nf; kids.forEach((k, i) => { k.style.fontSize = Math.max(floor[i], base[i] * f) + "px"; });
        }
        worst = Math.min(worst, f);
      }
      return worst;
    }, story);
    const wide = await page.evaluate(() => [...document.querySelectorAll(".fit, .fitw")].filter((el) => el.scrollWidth > el.clientWidth + 2).length);
    const overflow = await page.evaluate(() => [...document.querySelectorAll(".fit")].map((el) => (__over(el) ? Math.max(1, el.scrollHeight - el.clientHeight) : 0)).filter((x) => x > 0));
    if (wide) overflow.push("wide");
    await page.addScriptTag({ content: checksJs });
    const con = await page.evaluate(() => __contrast());
    const clear = await page.evaluate(() => __clear());
    const under = await page.evaluate(() => __badge());
    const low = con.filter((x) => !x.photo && (x.min < 3 || (x.min < 4.5 && x.size < 32)));
    const small = await page.evaluate(() => [...document.querySelectorAll(".card *")].filter((el) => !el.closest(".badge") && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ s: parseFloat(getComputedStyle(el).fontSize), t: el.textContent.trim().slice(0, 30) })).filter((x) => x.s < 22));
    const warnings = [];
    if (shrunk < 1) warnings.push(`text shrunk to ${Math.round(shrunk * 100)} % to fit`);
    if (ph && Math.min(ph.w, ph.h) < MIN_PHOTO) warnings.push(`photo ${ph.w}x${ph.h}: under ${MIN_PHOTO} px on the short side`);
    const jpeg = await page.screenshot({ type: "jpeg", quality: 92 });
    if (file) fs.writeFileSync(file, jpeg);
    const nonPhoto = con.filter((x) => !x.photo).map((x) => x.min);
    const res = {
      file: file ? path.basename(file) : null, layout: spec.layout, theme: spec.theme, ground: spec.gi, fmt: spec.fmt, lang: spec.lang, slide: spec.slide || null, kind: spec.kind || null,
      em: info.em, dk: info.dk, shrunk, grown, minContrast: nonPhoto.length ? Math.min(...nonPhoto) : null,
      overflow, low, clear, under, small, photo: ph, warnings,
      ok: !overflow.length && !low.length && !clear.length && !under.length && !small.length,
    };
    log.push(res);
    return { jpeg, checks: res };
  }
  return { render, log, base, close: async () => { await page.close(); if (own) await browser.close(); server.close(); } };
}
/** one line per failed check, for an error message */
export const failText = (c) => [c.overflow.length && `overflow ${JSON.stringify(c.overflow)}`, c.low.length && `contrast ${JSON.stringify(c.low.map((x) => [x.text, x.size, x.min]))}`, c.clear.length && `logo clearance ${JSON.stringify(c.clear)}`, c.under.length && `under the badge ${JSON.stringify(c.under)}`, c.small.length && `text under 22 px ${JSON.stringify(c.small)}`].filter(Boolean).join("; ");
