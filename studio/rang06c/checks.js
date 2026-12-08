// page checks for rang-06c, run inside the rendered frame.
// __contrast(): every text run against what is really painted under it (element stack at the text), min ratio per text.
// __clear(): nothing painted (line, card, text, decoration) comes within 24 px of the logo row.
window.__parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
window.__L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
window.__R = (a, b) => { const x = __L(a), y = __L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
window.__cols = bi => [...bi.matchAll(/rgba?\([^)]+\)/g)].map(m => __parse(m[0])).filter(c => c && c.a > 0.5);
window.__bgAt = (x, y, self) => {
  for (const e of document.elementsFromPoint(x, y)) {
    if (e.classList.contains("grain")) continue;
    if (e.classList.contains("ph")) return "photo";
    const cs = getComputedStyle(e);
    const clipText = (cs.webkitBackgroundClip || cs.backgroundClip) === "text";
    if (!clipText) {
      const bc = __parse(cs.backgroundColor); if (bc && bc.a > 0.5) return [bc];
      if (cs.backgroundImage && cs.backgroundImage.includes("gradient")) { const g = __cols(cs.backgroundImage); if (g.length) return g; }
    }
  }
  return [{ r: 0, g: 0, b: 0, a: 1 }];
};
window.__contrast = () => {
  const out = [];
  for (const el of document.querySelectorAll(".card *")) {
    const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    if (!own.length) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
    let tc = __parse(cs.color); let texts = tc && tc.a > 0.5 ? [tc] : [];
    if ((cs.webkitBackgroundClip || cs.backgroundClip) === "text") texts = __cols(cs.backgroundImage);
    if (!texts.length) continue;
    const size = parseFloat(cs.fontSize);
    let min = 99, photo = false, sample = "";
    for (const n of own) {
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of [...rg.getClientRects()].slice(0, 4)) {
        if (r.width < 2 || r.height < 2) continue;
        for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]]) {
          const bg = __bgAt(r.left + r.width * fx, r.top + r.height * fy, el);
          if (bg === "photo") { photo = true; continue; }
          for (const t of texts) for (const b of bg) { const v = __R(t, b); if (v < min) { min = v; sample = `rgb(${t.r},${t.g},${t.b}) on rgb(${b.r},${b.g},${b.b})`; } }
        }
      }
    }
    if (min === 99) continue;
    out.push({ text: own.map(n => n.textContent.trim()).join(" ").slice(0, 40), size, min: +min.toFixed(2), sample, photo });
  }
  return out;
};
window.__clear = () => {
  const f = document.querySelector(".foot"); if (!f) return ["no footer"];
  const logo = f.querySelector(".logo").getBoundingClientRect();
  const box = { l: logo.left - 24, r: logo.right + 24, t: logo.top - 24, b: logo.bottom + 24 };
  const W = innerWidth, H = innerHeight; const hits = [];
  for (const el of document.querySelectorAll(".card *")) {
    if (f.contains(el) || el.closest(".band") || el.classList.contains("grain")) continue;
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    if (r.width * r.height > 0.5 * W * H) continue; // the frame ground itself
    const cs = getComputedStyle(el);
    const paints = (__parse(cs.backgroundColor)?.a > 0) || cs.backgroundImage !== "none" || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderRightWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!paints) continue;
    // rotated cards: use their painted box (getBoundingClientRect already includes the rotation)
    if (r.left < box.r && r.right > box.l && r.top < box.b && r.bottom > box.t) hits.push((el.className || el.tagName) + " " + Math.round(r.top) + "-" + Math.round(r.bottom));
  }
  return hits;
};
// __badge(): nothing painted under the COMMENT badge (posts) except the frame ground
window.__badge = () => {
  const b = document.querySelector(".badge"); if (!b) return [];
  const br = b.getBoundingClientRect(); const box = { l: br.left, r: br.right + 12, t: br.top, b: br.bottom + 12 };
  const W = innerWidth, H = innerHeight; const hits = [];
  for (const el of document.querySelectorAll(".card *")) {
    if (b.contains(el) || el.classList.contains("grain")) continue;
    if (el.closest('[data-under-badge="approved"]')) continue; // top edge photos and panels of F2, F3, E3 and the E6 stripe (LAYOUTS.md, badge rule)
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.width * r.height > 0.5 * W * H) continue;
    const cs = getComputedStyle(el);
    const paints = el.classList.contains("ph") || (__parse(cs.backgroundColor)?.a > 0) || cs.backgroundImage !== "none" || ["Top","Left","Right","Bottom"].some(s => parseFloat(cs["border" + s + "Width"]) > 0) || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!paints) continue;
    // circles: test the painted ring, not its square box
    const round = parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 - 1;
    let hit = r.left < box.r && r.right > box.l && r.top < box.b && r.bottom > box.t;
    if (hit && round) { const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, R = r.width / 2; const nx = Math.max(box.l, Math.min(cx, box.r)), ny = Math.max(box.t, Math.min(cy, box.b)); hit = Math.hypot(nx - cx, ny - cy) < R; }
    if (hit) hits.push((el.className || el.tagName) + " " + Math.round(r.left) + "," + Math.round(r.top));
  }
  return hits;
};
