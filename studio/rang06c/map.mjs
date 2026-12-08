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
/** which fact layouts this item can fill (F1 and F6 draw a hero figure) */
export const factEligible = (f) => (layout) => (layout === "F1" || layout === "F6" ? !!f.stat : true);
