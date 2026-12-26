// Interface language: Russian (source), English, Italian.
// The app is written in Russian; this layer translates whatever reaches the screen, a canvas or the speaker:
// exact phrases first, then phrase patterns with values ({} slots), then single words (with number-aware plurals).
const LANGS = { ru: "Русский", en: "English", it: "Italiano" };
const LANG = (() => {
  try { const s = localStorage.getItem("sport.lang"); if (LANGS[s]) return s; } catch (e) {}
  const n = (navigator.language || "ru").slice(0, 2).toLowerCase();
  return n === "ru" || n === "uk" || n === "be" || n === "kk" ? "ru" : n === "it" ? "it" : "en";
})();
const LOCALE = { ru: "ru-RU", en: "en-GB", it: "it-IT" }[LANG];
const SPEECH_LOCALE = { ru: "ru-RU", en: "en-US", it: "it-IT" }[LANG];
document.documentElement.lang = LANG;
// reload into the new language; the Back-button layer must not step history at the same moment (that cancelled the reload)
function setLang(l) { try { localStorage.setItem("sport.lang", l); } catch (e) {} window.__leaving = true; location.reload(); }

const CYR = /[А-Яа-яЁё]/;
const i18nMiss = new Set();
let I18N_D = null, I18N_W = null, I18N_P = null;
const i18nCache = new Map();
function i18nInit() {
  if (LANG === "ru" || typeof I18N === "undefined") return;
  const src = I18N[LANG] || {};
  I18N_D = new Map(); I18N_P = [];
  for (const [k, v] of Object.entries(src)) {
    if (k.includes("{}")) {
      const parts = k.split("{}").map((x) => x.replace(/[.*+?^$()|[\]\\]/g, "\\$&"));
      const len = k.replace(/\{\}/g, "").replace(/[^А-Яа-яЁёA-Za-z]/g, "").length;
      I18N_P.push({ re: new RegExp("^" + parts.join("(.+?)") + "$", "s"), to: v, len, short: len < 6 });
    } else I18N_D.set(k, v);
  }
  I18N_P.sort((a, b) => b.len - a.len);
  I18N_W = new Map(Object.entries((I18N.words && I18N.words[LANG]) || {}).map(([k, v]) => [k.toLowerCase(), v]));
}
// single words: "5 тренировок" → "5 workouts"; value may be "one|many"
function i18nWords(s) {
  if (!I18N_W) return s;
  let prevNum = null;
  return s.replace(/[А-Яа-яЁё]+(?:[-‑][А-Яа-яЁё]+)*|\d+(?:[.,]\d+)?/g, (w) => {
    if (/^\d/.test(w)) { prevNum = Number(w.replace(",", ".")); return w; }
    const v = I18N_W.get(w.toLowerCase());
    if (v == null) { prevNum = null; return w; }
    let out = v;
    if (v.includes("|")) { const [one, many] = v.split("|"); out = prevNum === 1 ? one : many; }
    prevNum = null;
    if (w[0] !== w[0].toLowerCase()) out = out[0].toUpperCase() + out.slice(1);
    return out;
  });
}
function tr(s) {
  if (!I18N_D || s == null) return s;
  s = String(s);
  if (!CYR.test(s)) return s;
  const hit = i18nCache.get(s);
  if (hit !== undefined) return hit;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const core = m[2];
  let out = I18N_D.get(core);
  if (out === undefined && core) {
    // same phrase with the other first-letter case
    const up = core[0] === core[0].toUpperCase();
    const alt = I18N_D.get((up ? core[0].toLowerCase() : core[0].toUpperCase()) + core.slice(1));
    if (alt !== undefined && alt) out = (up ? alt[0].toUpperCase() : alt[0].toLowerCase()) + alt.slice(1);
  }
  if (out === undefined) {
    const e = core.match(/^([«"(“]*)([\s\S]*?)([.!?…:»")”]*)$/);
    if (e && (e[1] || e[3]) && e[2] && I18N_D.has(e[2])) out = e[1] + I18N_D.get(e[2]) + e[3];
  }
  if (out === undefined && /, | · | — | – | \/ |: |\n|; /.test(core)) {
    const seps = core.split(/(, | · | — | – | \/ |: |\n|; )/);
    out = seps.map((x, i) => (i % 2 ? x : tr(x))).join("");
  }
  if (out === undefined) {
    for (const p of I18N_P) {
      const mm = core.match(p.re);
      if (!mm || (p.short && mm.slice(1).some((c) => CYR.test(c)))) continue;
      const caps = mm.slice(1).map((c) => tr(c));
      let i = 0;
      out = p.to.replace(/\{(\d?)\}/g, (_, n) => (n ? caps[Number(n) - 1] : caps[i++]) ?? "");
      out = i18nWords(out);
      break;
    }
  }
  if (out === undefined) {
    // sentences, then edge punctuation, then words
    const parts = core.split(/(?<=[.!?])\s+/);
    if (parts.length > 1) out = parts.map((x) => tr(x)).join(" ");
    else {
      const e = core.match(/^([«"(“]*)([\s\S]*?)([.!?…»")”]*)$/);
      out = e && (e[1] || e[3]) && e[2] && e[2] !== core ? e[1] + tr(e[2]) + e[3] : i18nWords(core);
    }
  }
  if (CYR.test(out)) i18nMiss.add(core);
  out = m[1] + out + m[3];
  if (i18nCache.size < 5000) i18nCache.set(s, out);
  return out;
}
// translate text between tags of an HTML string (printable report)
function trHTML(html) { return I18N_D ? html.replace(/>([^<>]*[А-Яа-яЁё][^<>]*)</g, (_, t) => ">" + tr(t) + "<").replace(/(title|placeholder|aria-label|alt)="([^"]*[А-Яа-яЁё][^"]*)"/g, (_, a, t) => `${a}="${tr(t)}"`) : html; }

// --- the screen ---
const I18N_ATTRS = ["placeholder", "aria-label", "title", "alt"];
function setAttrTr(n, a) { const v = n.getAttribute(a); if (v && CYR.test(v)) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } }
function trNode(n) {
  if (n.nodeType === 3) {
    if (n.parentElement && n.parentElement.closest("[translate=no]")) return;
    if (CYR.test(n.nodeValue)) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    return;
  }
  if (n.nodeType !== 1 || n.tagName === "SCRIPT" || n.tagName === "STYLE" || n.closest?.("[translate=no]")) return;
  for (const a of I18N_ATTRS) setAttrTr(n, a);
  if (n.tagName === "INPUT" && (n.type === "button" || n.type === "submit") && CYR.test(n.value) && tr(n.value) !== n.value) n.value = tr(n.value);
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (x) => (x.nodeType === 1 && x.getAttribute("translate") === "no" ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let c;
  while ((c = w.nextNode())) {
    if (c.nodeType === 3) { if (CYR.test(c.nodeValue)) { const v = tr(c.nodeValue); if (v !== c.nodeValue) c.nodeValue = v; } }
    else if (c.tagName === "SCRIPT" || c.tagName === "STYLE") continue;
    else for (const a of I18N_ATTRS) setAttrTr(c, a);
  }
}
function i18nStart() {
  i18nInit();
  if (!I18N_D) return;
  document.title = tr(document.title);
  trNode(document.body);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "characterData") trNode(m.target);
      else if (m.type === "attributes") setAttrTr(m.target, m.attributeName);
      else m.addedNodes.forEach(trNode);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
  // canvas text (stories, reports, charts)
  const C2 = CanvasRenderingContext2D.prototype;
  for (const f of ["fillText", "strokeText", "measureText"]) {
    const orig = C2[f];
    C2[f] = function (text, ...rest) { return orig.call(this, typeof text === "string" ? tr(text) : text, ...rest); };
  }
  // dialogs
  const oc = window.confirm.bind(window), oa = window.alert.bind(window);
  window.confirm = (t) => oc(tr(t)); window.alert = (t) => oa(tr(t));
}
// --- the speaker: speak translated text in the interface language ---
(function () {
  if (!("speechSynthesis" in window)) return;
  const orig = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = (u) => {
    if (LANG !== "ru" && u && u.text) {
      const t = tr(u.text);
      if (!CYR.test(t)) {
        u.text = t; u.lang = SPEECH_LOCALE;
        const vs = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith(LANG));
        u.voice = vs.find((v) => /google/i.test(v.name)) || vs[0] || null;
      }
    }
    return orig(u);
  };
})();

// language switch in settings
(function () {
  const seg = document.getElementById("lang-seg");
  if (!seg) return;
  seg.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("on", b.dataset.lang === LANG);
    b.addEventListener("click", () => { if (b.dataset.lang !== LANG) setLang(b.dataset.lang); });
  });
})();

// language circle in the header: RU / EN / IT
(function () {
  const btn = document.getElementById("lang-btn"), menu = document.getElementById("lang-menu");
  if (!btn || !menu) return;
  btn.textContent = LANG.toUpperCase();
  menu.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("on", b.dataset.lang === LANG);
    b.addEventListener("click", () => { if (b.dataset.lang !== LANG) setLang(b.dataset.lang); else menu.hidden = true; });
  });
  btn.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); });
  document.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
})();

// the dictionary (~170 KB) is only needed for English and Italian; Russian is the source language
if (LANG !== "ru") document.write('<script src="./i18n-dict.js"><\/script>');
