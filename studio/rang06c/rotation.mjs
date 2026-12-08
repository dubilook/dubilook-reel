// rang 06c · which layout may take which theme and ground (rotation.json, rules B1 to B8 of ROTATION.md) and the
// daily rotation rule of ROTATION.md §3. Pure: the same inputs always give the same picks.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TH, THEME_ORDER, groundKind, groundOf } from "./base.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROT = JSON.parse(fs.readFileSync(path.join(HERE, "rotation.json"), "utf8"));
export const FACT_LAYOUTS = ["F1", "F2", "F3", "F4", "F5", "F6"];
export const EDU_LAYOUTS = ["E1", "E2", "E3", "E5", "E6"];
export const allowedGrounds = (layout, theme) => ROT.allowedGroundEntries[layout]?.[theme] ?? [];
export const isAllowed = (layout, theme, gi) => allowedGrounds(layout, theme).includes(gi);
export function assertAllowed(layout, theme, gi) {
  if (!ROT.layouts.includes(layout)) throw new Error(`rang 06c: layout ${layout} does not exist (E4 was removed)`);
  if (!ROT.themes.includes(theme) || !TH[theme]) throw new Error(`rang 06c: theme ${theme} is not active`);
  if (!isAllowed(layout, theme, gi)) throw new Error(`rang 06c: ${layout} × ${theme} × ground ${gi} (${groundKind(TH[theme], gi)}${groundOf(TH[theme], gi).grad ? " gradient" : ""}) is blocked by ROTATION.md`);
}
/** the B1 to B8 rules written out again, to prove rotation.json against the themes (test-stills06c.mjs) */
export function blockedByRule(layout, theme, gi) {
  const t = TH[theme], kind = groundKind(t, gi), grad = groundOf(t, gi).grad;
  if (layout === "F3" && kind === "vivid" && grad) return "B1";
  if (layout === "F4" && kind !== "dark") return "B2";
  if (layout === "F6" && t.fonts.display !== "Anton") return "B3";
  if (layout === "E1" && theme === "freshMorning") return "B4";
  if (layout === "E2" && kind === "vivid" && grad) return "B5";
  if (layout === "E3" && theme === "statsAurora") return "B6";
  if (layout === "E5" && kind !== "dark") return "B7";
  if (layout === "E6" && kind === "vivid" && !grad) return "B8";
  return null;
}
const dayNo = (day) => Math.floor(Date.parse(String(day).slice(0, 10) + "T00:00:00Z") / 86400000);

/**
 * The rotation of one day. `history` (optional, HISTORY-SHARED-PROPOSAL-2026-12-08.md) = [{day, format, lang, key,
 * layout, theme, ground}] oldest first; with it the walk continues exactly where the last day stopped. Without it
 * (the site does not send it yet) the start of each walk comes from the day number, so two days never start alike.
 *   pick("fact" | "edu", { key, eligible?: (layout) => boolean, force?: {layout, theme, ground, k} })
 * One news (`key`) gets ONE pick: its story and its Arabic twin use the post's layout, theme and ground.
 */
export function makeRotation({ day, history = [] } = {}) {
  const D = dayNo(day || new Date().toISOString());
  const stills = history.filter((h) => h && h.layout && h.theme);
  const today = String(day || "").slice(0, 10);
  const used = new Set(history.filter((h) => h && h.theme && String(h.day).slice(0, 10) === today).map((h) => h.theme)); // reels of today count too
  // Both walks are «least recently used first»: the list starts at a day seed, every use (history, then today's picks)
  // moves that entry to the end. So a skipped entry (a theme the layout does not allow, a layout the item cannot fill)
  // keeps its turn, every entry comes up before one repeats, and with the shared history the walk continues across days.
  const rotate = (list, at) => [...list.slice(at), ...list.slice(0, at)];
  const touch = (list, x) => { const i = list.indexOf(x); if (i >= 0) { list.splice(i, 1); list.push(x); } };
  const walk = { fact: rotate(FACT_LAYOUTS, (D * 5) % 6), edu: rotate(EDU_LAYOUTS, (D * 3) % 5) };
  const themes = rotate(THEME_ORDER, (D * 7) % THEME_ORDER.length);
  for (const h of history) { if (!h) continue; if (h.layout) { touch(walk.fact, h.layout); touch(walk.edu, h.layout); } if (h.theme) touch(themes, h.theme); }
  const groundUse = new Map(); // theme -> last ground entry used (from history, then from today's picks)
  for (const h of stills) if (Number.isInteger(h.ground)) groundUse.set(h.theme, h.ground);
  const byKey = new Map(); const picks = []; let n = stills.length;
  function pick(group, { key, eligible = () => true, force } = {}) {
    if (key != null && byKey.has(key)) return byKey.get(key);
    const list = group === "edu" ? EDU_LAYOUTS : FACT_LAYOUTS;
    let out = null;
    if (force && force.layout && force.theme) {
      const gi = force.ground ?? allowedGrounds(force.layout, force.theme)[0];
      assertAllowed(force.layout, force.theme, gi);
      out = { layout: force.layout, theme: force.theme, ground: gi, k: force.k ?? n + 1, forced: true };
    } else {
      // layout: the next in the walk that this item can fill; theme: the next in the walk, not used today, allowed by the layout
      for (let i = 0; i < list.length && !out; i++) {
        const layout = force?.layout ?? walk[group][i];
        if (!eligible(layout)) { if (force?.layout) break; continue; }
        for (let j = 0; j < THEME_ORDER.length; j++) {
          const theme = force?.theme ?? themes[j];
          const ok = allowedGrounds(layout, theme);
          if ((used.has(theme) && !force?.theme) || !ok.length) { if (force?.theme) break; continue; }
          // ground: the allowed entry after the last one used with this theme, so the grounds change too
          const last = groundUse.has(theme) ? groundUse.get(theme) : ((D + THEME_ORDER.indexOf(theme) * 3) % 8) - 1;
          const gi = force?.ground ?? (ok.find((g) => g > last) ?? ok[0]);
          if (!ok.includes(gi)) break;
          out = { layout, theme, ground: gi, k: force?.k ?? n + 1 };
          break;
        }
        if (force?.layout) break;
      }
      if (!out) throw new Error(`rang 06c rotation: no free ${group} layout and theme left for this day`);
    }
    used.add(out.theme); groundUse.set(out.theme, out.ground); n++;
    touch(walk[group], out.layout); touch(themes, out.theme);
    out.groundKind = groundKind(TH[out.theme], out.ground);
    if (key != null) byKey.set(key, out);
    picks.push({ group, key, ...out });
    return out;
  }
  return { pick, picks, day: today };
}
