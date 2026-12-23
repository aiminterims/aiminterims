// Fasting: a plan (which days, how many hours), a live fasting timer with approximate stages,
// white marks on the calendar, a day-sheet switch, and results with a chart.
// Storage: sport.fast (plan), sport.fastLog ({ "YYYY-MM-DD": { h: hours } }), sport.fastNow (running timer).
const LS_FAST = "sport.fast", LS_FAST_LOG = "sport.fastLog", LS_FAST_NOW = "sport.fastNow";
let fast = loadJSON(LS_FAST, { on: false, days: [], hours: 16, extra: {}, skip: {} });
let fastLog = loadJSON(LS_FAST_LOG, {});
let fastNow = loadJSON(LS_FAST_NOW, null);
const saveFast = () => { localStorage.setItem(LS_FAST, JSON.stringify(fast)); };
const saveFastLog = () => { localStorage.setItem(LS_FAST_LOG, JSON.stringify(fastLog)); };
const saveFastNow = () => { if (fastNow) localStorage.setItem(LS_FAST_NOW, JSON.stringify(fastNow)); else localStorage.removeItem(LS_FAST_NOW); };
fast.extra = fast.extra || {}; fast.skip = fast.skip || {};

const FAST_TYPES = [
  { h: 14, name: "14:10", hint: "мягкий старт" },
  { h: 16, name: "16:8", hint: "самый популярный" },
  { h: 18, name: "18:6", hint: "" },
  { h: 20, name: "20:4", hint: "" },
  { h: 24, name: "24 часа", hint: "сутки" },
  { h: 36, name: "36 часов", hint: "для опытных" },
];
// approximate, popular-science stages — shown as orientation, not as medical facts
const FAST_STAGES = [
  { from: 0, name: "Пищеварение", text: "организм работает на последнем приёме пищи" },
  { from: 4, name: "Снижение инсулина", text: "уровень сахара и инсулина опускается" },
  { from: 12, name: "Переход на жиры", text: "начинается кетоз — энергия из жировых запасов" },
  { from: 16, name: "Аутофагия", text: "клетки активнее перерабатывают старые белки" },
  { from: 24, name: "Глубокая аутофагия", text: "пик обновления клеток" },
  { from: 36, name: "Длительное голодание", text: "не затягивайте без опыта и консультации врача" },
];
const fastStage = (h) => [...FAST_STAGES].reverse().find((s) => h >= s.from);
const fastBlocked = () => { try { return plan && plan.audience === "teen"; } catch (e) { return false; } };
function isFastPlanned(k) {
  if (!fast.on || fastBlocked()) return false;
  if (fast.extra[k]) return true;
  if (fast.skip[k]) return false;
  return fast.days.includes(dowOf(dateFromKey(k)));
}
const fastDone = (k) => !!(fastLog[k] && fastLog[k].h > 0);
const fastHoursFmt = (h) => `${fmt1(Math.round(h * 10) / 10)} ч`;
const fel = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// ---------- calendar ----------
function fastDecorate(btn, k) {
  const planned = isFastPlanned(k), did = fastDone(k);
  if (!planned && !did) return;
  btn.classList.add(did ? "fast-done" : k < todayKey ? "fast-missed" : "fast-planned");
  if (did) { const m = fel("span", "fast-mark"); btn.appendChild(m); }
  btn.setAttribute("aria-label", btn.getAttribute("aria-label") + (did ? `, голодание ${fastHoursFmt(fastLog[k].h)}` : planned ? ", день голодания" : ""));
}

// ---------- timer ----------
let fastIv = null;
function fastElapsedH() { return fastNow ? (Date.now() - fastNow.start) / 3600e3 : 0; }
function startFast(hours) {
  fastNow = { start: Date.now(), target: hours || fast.hours || 16, day: todayKey };
  saveFastNow(); renderFast();
  try { speakAlways(`Голодание началось. Цель ${fastNow.target} часов`); } catch (e) {}
  showToast(`Голодание началось · цель ${fastNow.target} ч`);
}
function stopFast(save = true) {
  if (!fastNow) return;
  const h = fastElapsedH(), day = fastNow.day || todayKey;
  if (save && h >= 0.5) {
    fastLog[day] = { h: Math.round(h * 10) / 10, target: fastNow.target };
    saveFastLog();
    showToast(`Голодание записано: ${fastHoursFmt(h)}`);
  }
  fastNow = null; saveFastNow(); render();
}
function fastTick() {
  if (!fastNow) return;
  const h = fastElapsedH();
  const t = document.getElementById("fast-clock");
  if (t) {
    const s = Math.floor((Date.now() - fastNow.start) / 1000);
    t.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const ring = document.getElementById("fast-ring");
    if (ring) ring.style.setProperty("--p", Math.min(1, h / fastNow.target));
    const st = fastStage(h), se = document.getElementById("fast-stage");
    if (se && se.dataset.n !== st.name) { se.dataset.n = st.name; se.textContent = st.name; document.getElementById("fast-stage-t").textContent = st.text; }
    const left = document.getElementById("fast-left");
    if (left) left.textContent = h < fastNow.target ? `до цели ${fastHoursFmt(fastNow.target - h)}` : `цель ${fastNow.target} ч достигнута`;
  }
  if (h >= fastNow.target && !fastNow.reached) {
    fastNow.reached = true; saveFastNow();
    try { beep(1200, 400); buzz([200, 100, 200]); speakAlways(`Цель голодания достигнута: ${fastNow.target} часов. Отличная работа`); } catch (e) {}
  }
}

// ---------- dashboard card: timer + results + chart ----------
function fastStats(fromKey, toKey) {
  let planned = 0, done = 0, hours = 0, longest = 0;
  for (let k = fromKey; k <= toKey; k = addDaysKey(k, 1)) {
    if (isFastPlanned(k) && k <= todayKey) planned++;
    if (fastDone(k)) { done++; hours += fastLog[k].h; longest = Math.max(longest, fastLog[k].h); }
  }
  return { planned, done, hours, longest };
}
function fastStreak() {
  // planned fasting days in a row that were done (today may still be in progress)
  let n = 0, k = todayKey, guard = 0;
  if (isFastPlanned(k) && !fastDone(k)) k = addDaysKey(k, -1);
  while (guard++ < 400) {
    if (isFastPlanned(k)) { if (fastDone(k)) n++; else break; }
    else if (fastDone(k)) n++;
    k = addDaysKey(k, -1);
    if (k < "2020-01-01") break;
  }
  return n;
}
function fastChart(box) {
  // hours per week for 12 weeks (white bars) + weight line from the body log
  const W = 320, H = 130, P = { l: 26, r: 30, t: 10, b: 20 };
  const weeks = [];
  const start0 = addDaysKey(todayKey, -dowOf(dateFromKey(todayKey)) - 7 * 11);
  for (let i = 0; i < 12; i++) {
    const a = addDaysKey(start0, i * 7), b = addDaysKey(a, 6);
    let h = 0; for (let k = a; k <= b; k = addDaysKey(k, 1)) if (fastDone(k)) h += fastLog[k].h;
    const wts = body.filter((e) => e.date >= a && e.date <= b && e.weight).map((e) => e.weight);
    weeks.push({ a, h, w: wts.length ? wts[wts.length - 1] : null });
  }
  const maxH = Math.max(24, ...weeks.map((x) => x.h));
  const ws = weeks.map((x) => x.w).filter((x) => x != null);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "fast-chart");
  svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Часы голодания по неделям и вес");
  const add = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, v); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  const iw = (W - P.l - P.r) / 12, ih = H - P.t - P.b;
  [0, 0.5, 1].forEach((f) => { const y = P.t + ih * (1 - f); add("line", { x1: P.l, x2: W - P.r, y1: y, y2: y, class: "fc-grid" }); add("text", { x: P.l - 4, y: y + 3, class: "fc-ax", "text-anchor": "end" }, String(Math.round(maxH * f))); });
  weeks.forEach((x, i) => {
    const bh = (x.h / maxH) * ih;
    if (x.h > 0) add("rect", { x: P.l + i * iw + iw * 0.18, y: P.t + ih - bh, width: iw * 0.64, height: Math.max(1.5, bh), rx: 2.5, class: "fc-bar" });
    if (i % 3 === 0 || i === 11) { const d = dateFromKey(x.a); add("text", { x: P.l + i * iw + iw / 2, y: H - 5, class: "fc-ax", "text-anchor": "middle" }, `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`); }
  });
  if (ws.length >= 2) {
    const lo = Math.min(...ws) - 0.5, hi = Math.max(...ws) + 0.5;
    const pts = weeks.map((x, i) => (x.w == null ? null : [P.l + i * iw + iw / 2, P.t + ih * (1 - (x.w - lo) / (hi - lo))])).filter(Boolean);
    add("polyline", { points: pts.map((p) => p.join(",")).join(" "), class: "fc-line" });
    pts.forEach((p) => add("circle", { cx: p[0], cy: p[1], r: 2.6, class: "fc-dot" }));
    add("text", { x: W - P.r + 4, y: P.t + 6, class: "fc-ax fc-w" }, fmt1(Math.round(hi * 10) / 10));
    add("text", { x: W - P.r + 4, y: P.t + ih, class: "fc-ax fc-w" }, fmt1(Math.round(lo * 10) / 10));
  }
  box.appendChild(svg);
  const lg = fel("div", "fc-legend");
  lg.innerHTML = '<span><i class="b"></i></span><span><i class="l"></i></span>';
  lg.children[0].append("часы голодания за неделю"); lg.children[1].append("вес, кг");
  box.appendChild(lg);
}
function renderFastCard() {
  const card = document.getElementById("fast-card");
  if (!card) return;
  card.innerHTML = "";
  const head = fel("div", "panel-head"); head.appendChild(fel("span", "panel-title", "Голодание"));
  card.appendChild(head);
  if (fastBlocked()) { card.appendChild(fel("div", "hint", "В подростковой программе голодание выключено: растущему организму нужно регулярное питание.")); return; }
  // live timer / today's status
  const top = fel("div", "fast-top");
  if (fastNow) {
    const ring = fel("div", "fast-ring"); ring.id = "fast-ring";
    const inner = fel("div", "fast-ring-in");
    const clock = fel("b", "fast-clock", "0:00:00"); clock.id = "fast-clock";
    const left = fel("span", "fast-left"); left.id = "fast-left";
    inner.append(clock, left); ring.appendChild(inner);
    const side = fel("div", "fast-side");
    const st = fel("b", "fast-stage"); st.id = "fast-stage";
    const stt = fel("span", "fast-stage-t"); stt.id = "fast-stage-t";
    const since = fel("span", "fast-since", `с ${new Date(fastNow.start).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" })} · цель ${fastNow.target} ч`);
    const stop = fel("button", "ghost-btn fast-stop", "Завершить и записать"); stop.type = "button";
    stop.addEventListener("click", () => stopFast(true));
    side.append(st, stt, since, stop);
    top.append(ring, side);
    card.appendChild(top);
    card.appendChild(fel("div", "hint fast-note", "Этапы указаны ориентировочно и у всех проходят по-разному."));
    setTimeout(fastTick, 0);
  } else if (fast.on) {
    const planned = isFastPlanned(todayKey), did = fastDone(todayKey);
    const line = fel("div", "fast-today", did ? `Сегодня: голодание ${fastHoursFmt(fastLog[todayKey].h)} ✓` : planned ? `Сегодня день голодания · ${fast.hours} ч` : `Сегодня не день голодания · следующий: ${fastNextLabel()}`);
    card.appendChild(line);
    if (!did) {
      const b = fel("button", planned ? "settings-close fast-go" : "ghost-btn fast-go", planned ? "Начать голодание" : "Начать голодание вне плана"); b.type = "button";
      b.addEventListener("click", () => startFast(fast.hours));
      card.appendChild(b);
    }
  } else {
    card.appendChild(fel("div", "hint", "Выберите дни и длительность голодания во вкладке «План» — дни подсветятся в календаре белым."));
    const b = fel("button", "ghost-btn fast-go", "Настроить план голодания"); b.type = "button";
    b.addEventListener("click", () => { setTab("plan"); setTimeout(() => document.getElementById("fast-plan")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100); });
    card.appendChild(b);
  }
  // results
  const m0 = todayKey.slice(0, 8) + "01";
  const mo = fastStats(m0, todayKey), all = fastStats("2024-01-01", todayKey);
  if (all.done) {
    const g = fel("div", "fast-kpis");
    const kpi = (v, l) => { const d = fel("div"); d.append(fel("b", "", v), fel("span", "", l)); g.appendChild(d); };
    kpi(mo.planned ? `${mo.done} из ${mo.planned}` : String(mo.done), "дней в этом месяце");
    kpi(fastHoursFmt(mo.hours), "часов за месяц");
    kpi(String(fastStreak()), "подряд по плану");
    kpi(fastHoursFmt(all.longest), "самое долгое");
    card.appendChild(g);
    fastChart(card);
  }
}
function fastNextLabel() {
  for (let i = 1; i <= 14; i++) { const k = addDaysKey(todayKey, i); if (isFastPlanned(k)) return shortDate(k); }
  return "—";
}

// ---------- plan tab: choose days and hours ----------
function renderFastPlan() {
  const box = document.getElementById("fast-plan");
  if (!box) return;
  box.innerHTML = "";
  const head = fel("div", "panel-head"); head.appendChild(fel("span", "panel-title", "План голодания"));
  box.appendChild(head);
  if (fastBlocked()) { box.appendChild(fel("div", "hint", "В подростковой программе голодание выключено: растущему организму нужно регулярное питание.")); return; }
  box.appendChild(fel("div", "field-label", "Длительность"));
  const types = fel("div", "chips fast-types");
  FAST_TYPES.forEach((t) => {
    const b = fel("button", "chip" + (fast.hours === t.h ? " on" : "")); b.type = "button";
    b.append(fel("b", "", t.name)); if (t.hint) b.append(fel("span", "fast-hint", t.hint));
    b.setAttribute("aria-pressed", String(fast.hours === t.h));
    b.addEventListener("click", () => { fast.hours = t.h; saveFast(); render(); });
    types.appendChild(b);
  });
  box.appendChild(types);
  box.appendChild(fel("div", "field-label", "Дни голодания"));
  const days = fel("div", "fast-days");
  ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].forEach((d, i) => {
    const on = fast.days.includes(i);
    const b = fel("button", "fast-day" + (on ? " on" : ""), d); b.type = "button";
    b.setAttribute("aria-pressed", String(on));
    b.addEventListener("click", () => {
      fast.days = on ? fast.days.filter((x) => x !== i) : [...fast.days, i].sort();
      fast.on = fast.days.length > 0 || Object.keys(fast.extra).length > 0;
      saveFast(); render();
    });
    days.appendChild(b);
  });
  box.appendChild(days);
  const all = fel("div", "fast-quick");
  [["Каждый день", [0, 1, 2, 3, 4, 5, 6]], ["Будни", [0, 1, 2, 3, 4]], ["Пн и Чт", [0, 3]], ["Очистить", []]].forEach(([l, v]) => {
    const b = fel("button", "pl-more", l); b.type = "button";
    b.addEventListener("click", () => { fast.days = v; fast.on = v.length > 0 || Object.keys(fast.extra).length > 0; saveFast(); render(); });
    all.appendChild(b);
  });
  box.appendChild(all);
  const per = fast.days.length;
  box.appendChild(fel("div", "fast-summary-line", fast.on && per ? `${per} ${plural(per, ["день", "дня", "дней"])} в неделю по ${fast.hours} ч · ≈ ${per * fast.hours} ч голодания в неделю` : "Отдельный день можно отметить в окне дня (долгое нажатие на день в календаре)."));
  box.appendChild(fel("div", "hint fast-safety", "Голодание не подходит при беременности и кормлении, диабете, расстройствах пищевого поведения, до 18 лет и при ряде хронических болезней — посоветуйтесь с врачом. Пейте воду, а длительные голодания (24 ч и больше) начинайте постепенно."));
}

// ---------- day sheet ----------
function renderDayFast() {
  const box = document.getElementById("day-fast");
  if (!box) return;
  box.innerHTML = "";
  const k = dayKey;
  if (!k || fastBlocked()) { box.hidden = true; return; }
  box.hidden = false;
  const planned = isFastPlanned(k), did = fastDone(k);
  const row = fel("div", "dfast-row");
  const tg = fel("button", "done-toggle dfast-toggle"); tg.type = "button"; tg.setAttribute("aria-pressed", String(did));
  tg.append(fel("span", "done-box"), fel("span", "", "Голодание было"));
  tg.addEventListener("click", () => {
    if (did) delete fastLog[k]; else fastLog[k] = { h: fast.hours || 16 };
    saveFastLog(); render(); renderDayFast();
  });
  row.appendChild(tg);
  if (did) {
    const wrap = fel("label", "pl-in");
    const inp = document.createElement("input"); inp.type = "number"; inp.min = "1"; inp.max = "120"; inp.step = "0.5"; inp.inputMode = "decimal";
    inp.value = fastLog[k].h; inp.setAttribute("aria-label", "Часов голодания");
    inp.addEventListener("change", () => { const v = Number(inp.value); if (v > 0) { fastLog[k].h = v; saveFastLog(); render(); } });
    wrap.append(inp, fel("span", "pl-unit", "ч"));
    row.appendChild(wrap);
  }
  box.appendChild(row);
  const pl = fel("button", "pl-more dfast-plan", planned ? "Убрать из плана голодания" : "Сделать днём голодания"); pl.type = "button";
  pl.addEventListener("click", () => {
    const rec = fast.days.includes(dowOf(dateFromKey(k)));
    if (planned) { if (fast.extra[k]) delete fast.extra[k]; else if (rec) fast.skip[k] = true; }
    else { if (fast.skip[k]) delete fast.skip[k]; else fast.extra[k] = true; fast.on = true; }
    saveFast(); render(); renderDayFast();
  });
  box.appendChild(pl);
}

// ---------- calendar month summary ----------
function renderFastSummary() {
  const el = document.getElementById("fast-summary");
  if (!el) return;
  const prefix = key(viewYear, viewMonth, 1).slice(0, 8);
  let done = 0, hours = 0, planned = 0;
  const total = new Date(viewYear, viewMonth + 1, 0).getDate();
  for (let d = 1; d <= total; d++) {
    const k = prefix + String(d).padStart(2, "0");
    if (fastDone(k)) { done++; hours += fastLog[k].h; }
    if (isFastPlanned(k)) planned++;
  }
  el.hidden = !done && !planned;
  el.innerHTML = "";
  if (el.hidden) return;
  el.append(fel("span", "fs-dot"), fel("span", "", `Голодание: ${done} из ${planned || done} ${plural(planned || done, ["дня", "дней", "дней"])} · ${fastHoursFmt(hours)}`));
}

function renderFast() { try { renderFastCard(); renderFastPlan(); renderFastSummary(); if (dayKey) renderDayFast(); } catch (e) { console.error(e); } }
fastIv = setInterval(() => { if (fastNow && document.visibilityState === "visible") fastTick(); }, 1000);
try { render(); } catch (e) {}
