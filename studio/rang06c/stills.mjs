// rang 06c · the stills of one payload: which layout, theme and ground each news or education item gets (rotation),
// the item's own photo, the render and its checks. Used by studio/render-job.mjs and by the lab CLI studio/stills06c.mjs.
import { makeRenderer, failText } from "./render.mjs";
import { makeRotation, EDU_LAYOUTS } from "./rotation.mjs";
import { factFields, eduFields, factEligible, dateLine, figureClash, rivalFigure } from "./map.mjs";

/** one news told in several items (post, story, Arabic twin): the same source, date and figures */
export function newsKey(d) {
  const nums = (String(d.headline || "").match(/\d[\d.,]*/g) || []).map((x) => x.replace(/[.,]$/, "")).sort().join("_");
  return nums ? `${String(d.source || "").toUpperCase()}|${String(d.date || "").slice(0, 10)}|${nums}` : `h|${String(d.headline || "").toLowerCase()}`;
}
const isNews = (d) => d && typeof d.headline === "string" && (d.type === "news" || d.type === "fact");

export async function makeStills({ browser, day, history = [], items = [], photoData = null } = {}) {
  const R = await makeRenderer({ browser });
  const rot = makeRotation({ day, history });
  const log = [];
  // photo of a news: the item's own, else the photo of the same news in this payload (today the site sends the photo
  // only with the English feed post; stories and Arabic items of the same news borrow it)
  const photos = new Map();
  for (const it of items) { const d = it && it.data; if (d && d.photo && isNews(d)) { const k = newsKey(d); if (!photos.has(k)) photos.set(k, { src: d.photo, pos: d.photo_pos, credit: d.photo_credit || "" }); } }
  async function photoOf(d, key) {
    const p = d.photo ? { src: d.photo, pos: d.photo_pos, credit: d.photo_credit || "" } : photos.get(key);
    if (!p || !p.src) return null;
    let src = p.src;
    if (/^https?:/.test(src) && photoData) { src = await photoData(src); if (!src) return null; }
    return { src, pos: p.pos || "center", credit: p.credit };
  }
  const note = (o) => { log.push(o); return o; };
  const classic = (why, d) => { note({ look: "classic", why, headline: String(d.headline || d.title || "").slice(0, 60) }); return null; };

  /** a news or fact card, 4:5 post or 9:16 story. Returns {jpeg, checks, pick} or null (= draw the classic card; the reason is in the log) */
  async function news(d, fmt, { badge = true, override = null, file = null } = {}) {
    if (!isNews(d)) return null;
    const key = override?.key ?? newsKey(d);
    const ph = await photoOf(d, key);
    if (!ph) return classic("no photo for this news", d);
    const f = factFields(d);
    let pick;
    try { pick = rot.pick("fact", { key, eligible: factEligible(f), force: override }); } catch (e) { if (override) throw e; return classic(e.message, d); }
    const { checks, jpeg } = await R.render({ layout: pick.layout, theme: pick.theme, gi: pick.ground, fmt, lang: d.lang === "ar" ? "ar" : "en", d: f, item: { photo: ph, kw: badge ? d.dm_keyword : null }, k: pick.k, date: dateLine(d.date, d.lang === "ar") }, file);
    // a forced hero figure layout (lab override) keeps the clash: it is said, never hidden
    if ((pick.layout === "F1" || pick.layout === "F6") && figureClash(f)) checks.warnings.push(`two figures of one unit: ${f.stat} stands alone as the hero figure and the body line says ${rivalFigure(f).raw}`);
    note({ look: "06c", key, fmt, ...checks });
    return { jpeg, checks, pick };
  }
  /** an education card. slide: "cover" | "step" | "close"; fmt "post" | "story" (a story is always the step slide). Cover and story need a photo. */
  async function edu(d, { slide = "step", fmt = "post", step, of, slideNo, badge = true, override = null, file = null } = {}) {
    const key = override?.key ?? `edu|${String(d.headline || "").toLowerCase()}`;
    const needsPhoto = slide === "cover" || fmt === "story";
    const ph = d.photo ? await photoOf(d, key) : null;
    if (needsPhoto && !ph) return classic("no photo for this education card", d);
    const f = eduFields(d);
    let pick;
    try { pick = rot.pick("edu", { key, force: override }); } catch (e) { if (override) throw e; return classic(e.message, d); }
    const { checks, jpeg } = await R.render({ layout: pick.layout, theme: pick.theme, gi: pick.ground, fmt, lang: d.lang === "ar" ? "ar" : "en", d: f, item: { photo: ph, kw: badge ? d.dm_keyword : null }, k: pick.k, kind: d.kind, slide: fmt === "story" ? "step" : slide, step, of, slideNo }, file);
    note({ look: "06c", key, fmt, ...checks });
    return { jpeg, checks, pick };
  }
  return { news, edu, log, rotation: rot, failText, close: () => R.close(), EDU_LAYOUTS };
}
