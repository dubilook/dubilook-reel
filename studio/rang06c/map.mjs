// rang 06c · from today's payload fields (the same ones the site sends now) to the fields the 06c layouts draw.
// Nothing here asks the site for a new field; what WOULD make the result better is listed in studio/rang06c/NOTES.md.
import { digits } from "./base.mjs";

const MONTHS_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
export function dateLine(date, rtl) {
  const m = String(date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return rtl ? digits(`${+m[3]} ${MONTHS_AR[+m[2] - 1]} ${m[1]}`, true) : `${+m[3]} ${MONTHS_EN[+m[2] - 1]} ${m[1]}`;
}
const KIND = {
  en: { law: "LAW", term: "TERM", myth: "MYTH", number: "NUMBER", checklist: "CHECKLIST" },
  ar: { law: "قانون", term: "مصطلح", myth: "خرافة", number: "رقم", checklist: "قائمة" },
};
const LABELS = {
  en: { ruleLabel: "THE RULE", refLabel: "WHERE IT IS WRITTEN", defLabel: "WHAT IT MEANS", exLabel: "EXAMPLE", mythLabel: "MYTH", factLabel: "FACT" },
  ar: { ruleLabel: "القاعدة", refLabel: "أين ورد ذلك", defLabel: "معناه", exLabel: "مثال", mythLabel: "خرافة", factLabel: "الحقيقة" },
};
// the closing slide of an education carousel (lab and a future carousel; today's checklist ends on the fixed end poster)
export const CLOSE = {
  en: { save: "Save it for later", cta: (kw, d) => (kw ? `Comment ${kw} and we send you the source` : d.cta || "Send it to someone who needs it"), follow: "One clear rule a day" },
  ar: { save: "احفظه لوقت الحاجة", cta: (kw, d) => (kw ? `اكتب ${kw} في التعليقات ونرسل لك المصدر` : d.cta || "أرسله لمن يحتاجه"), follow: "قاعدة واضحة كل يوم" },
};
// a word before a figure that changes its meaning: such a figure is never lifted out as the hero number
const QUAL = /\b(about|around|nearly|almost|approximately|roughly|over|under|up to|more than|less than|at least|at most|maximum|minimum|estimated|expected)\s*$/i;
const QUAL_AR = /(نحو|حوالي|قرابة|تقريبا|تقريبًا|أكثر من|أقل من|ما يصل إلى|حتى|على الأقل|يقترب من|تقترب من)\s*$/;
const NUM = /(?:AED\s*|Dh\s*|\$)?\d[\d,.]*\d%?|\d%?/;
/** the hero figure of a news item: the site's own `stat`, else a key phrase of the headline that STARTS with a figure */
export function statOf(d, rtl) {
  if (d.stat != null && String(d.stat).trim() !== "") return { stat: String(d.stat), statLabel: String(d.statLabel || d.stat_label || "") };
  const head = String(d.headline || "");
  for (const p of d.red || []) {
    const ph = String(p).trim(), m = ph.match(NUM);
    if (!m || m.index !== 0 || !head.includes(ph)) continue;
    const before = head.slice(0, head.indexOf(ph));
    if (QUAL.test(before) || QUAL_AR.test(before)) continue;
    if (m[0].length > 8) continue;
    return { stat: m[0], statLabel: ph.slice(m[0].length).trim() };
  }
  return null;
}
const clean = (o, rtl) => { for (const k of Object.keys(o)) { if (typeof o[k] === "string") o[k] = digits(o[k], rtl); else if (Array.isArray(o[k])) o[k] = o[k].map((x) => (typeof x === "string" ? digits(x, rtl) : x && typeof x === "object" ? clean({ ...x }, rtl) : x)); } return o; };

/** a news or fact card (post-news, story-news, story-fact, their Arabic twins) → F layout fields */
export function factFields(d) {
  const rtl = d.lang === "ar";
  const label = d.label ? String(d.label).toUpperCase()
    : d.type === "fact" ? (rtl ? "هل تعلم؟" : "DID YOU KNOW?")
    : d.category === "property" ? (rtl ? "أخبار عقارات الإمارات" : "UAE PROPERTY NEWS") : (rtl ? "أخبار الإمارات" : "UAE NEWS");
  const st = statOf(d, rtl);
  // Arabic: the Latin source name and the Arabic date are isolated (FSI … PDI), so the line keeps its order
  const iso = (x) => (rtl && x ? "⁨" + x + "⁩" : x);
  const src = [iso(String(d.source || "").toUpperCase()), iso(dateLine(d.date, rtl))].filter(Boolean).join(" · ");
  return clean({
    label, headline: String(d.headline || ""), hl: (d.red || []).filter((p) => p && String(d.headline || "").includes(p)),
    summary: String(d.summary || ""), stat: st ? st.stat : "", statLabel: st ? st.statLabel : "", source: src,
  }, rtl);
}
/** an education card (edu-law, edu-term, edu-myth, edu-number, edu-checklist) → E layout fields */
export function eduFields(d) {
  const rtl = d.lang === "ar", L = rtl ? "ar" : "en", kind = d.kind;
  if (!KIND.en[kind]) throw new Error("rang 06c: unknown education kind " + kind);
  const out = {
    kind: KIND[L][kind], about: String(d.about || d.subtitle || ""), headline: String(d.headline || ""),
    hl: (d.red || []).filter((p) => p && String(d.headline || "").includes(p)), ...LABELS[L], cta: d.cta || "",
  };
  if (kind === "law") {
    Object.assign(out, { body: d.body || "", ref: d.ref || "" });
    // E2 sets the law's own figure as the giant (the prototype showed «90»): the first short figure among the key phrases
    const m = (d.red || []).map((p) => String(p).match(/\d[\d,.]*%?/)).find((x) => x && x[0].length <= 3);
    out.big = m ? m[0] : "";
  } else if (kind === "term") Object.assign(out, { term: d.term || "", full: d.full || "", definition: d.definition || "", example: d.example || "" });
  else if (kind === "myth") Object.assign(out, { myth: d.myth || "", fact: d.fact || "" });
  else if (kind === "number") Object.assign(out, { number: String(d.number ?? ""), unit: d.unit || "", label: String(d.label || "").toUpperCase(), body: d.body || "" });
  else out.steps = (d.steps || []).map((s) => ({ title: s.title || "", body: s.body || "" }));
  return clean(out, rtl);
}
// [harakat 09] Two figures, one unit. F1 and F6 lift the figure of the headline out as a giant («97%»). When the body
// line carries ANOTHER figure of the same unit («71% of business leaders …») and the giant has no label of its own,
// the reader sees two percentages side by side and cannot tell which is which (post N1 of review R08).
// Rule: a giant figure with a rival of the same unit in the body needs its label (`statLabel`: what the figure counts);
// without one the item does not get a hero figure layout, it gets a layout where both figures stay inside their sentences.
const figUnit = (text, m) => {
  const before = text.slice(Math.max(0, m.index - 6), m.index), after = text.slice(m.index + m[0].length, m.index + m[0].length + 14);
  if (/%/.test(m[0]) || /^\s?(%|percent|في المئة|بالمئة)/i.test(after)) return "%";
  if (/(AED|Dh|Dhs|\$|درهم)\s*$/i.test(before) || /^\s?(AED|dirhams?|billion|million|bn|mn|مليار|مليون|ألف|درهم)/i.test(after) || /[KMB]$/.test(m[0])) return "money";
  return "count";
};
export function figuresOf(text) {
  const t = digits(String(text || ""), true), out = [];
  for (const m of t.matchAll(/%?\d[\d,.]*\d%?[KMB]?|%?\d%?/g)) {
    const raw = m[0].replace(/[.,]$/, ""), value = parseFloat(raw.replace(/[%,KMB]/g, ""));
    if (Number.isFinite(value)) out.push({ raw, value, unit: figUnit(t, m) });
  }
  return out;
}
/** the figure of the body that rivals the hero figure: same unit, another value. null when there is none. */
export function rivalFigure(f) {
  const hero = figuresOf(f.stat)[0];
  if (!hero) return null;
  const unit = hero.unit === "count" ? (figuresOf(`${f.stat} ${f.statLabel || ""}`)[0]?.unit ?? "count") : hero.unit;
  if (unit === "count") return null; // plain counts («176 villas», «128 beach homes») name their own thing in the sentence
  return figuresOf(f.summary).find((x) => x.unit === unit && x.value !== hero.value) || null;
}
/** true when the giant figure would stand beside a rival without saying what it counts */
export const figureClash = (f) => !!f.stat && !String(f.statLabel || "").trim() && !!rivalFigure(f);
/** which fact layouts this item can fill (F1 and F6 draw a hero figure, and the figure must be clear on its own) */
export const factEligible = (f) => (layout) => (layout === "F1" || layout === "F6" ? !!f.stat && !figureClash(f) : true);
