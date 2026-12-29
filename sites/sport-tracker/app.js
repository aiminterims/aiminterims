// All data stays on this device (localStorage). No account, no server, no Claude needed to run this.
const LS_DONE = "sport.done";
const LS_MONTH_GOAL = "sport.monthlyGoal";
const LS_YEAR_GOAL = "sport.yearlyGoal";
const LS_WEEK_GOAL = "sport.weeklyGoal";
const LS_BG = "sport.bgColor";
const DOW = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const DOW_LONG = ["по понедельникам", "по вторникам", "по средам", "по четвергам", "по пятницам", "по субботам", "по воскресеньям"];
const MONTH_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const MS_DAY = 86400000;

function loadDone() {
  try { return JSON.parse(localStorage.getItem(LS_DONE)) || {}; } catch { return {}; }
}
function saveDone(d) { localStorage.setItem(LS_DONE, JSON.stringify(d)); }
function loadNum(k, fallback) {
  const v = Number(localStorage.getItem(k));
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

let done = loadDone();
let monthlyGoal = loadNum(LS_MONTH_GOAL, 20);
let yearlyGoal = loadNum(LS_YEAR_GOAL, 150);
let weeklyGoal = loadNum(LS_WEEK_GOAL, 3);

const today = new Date();
let viewYear = today.getFullYear();
let viewMonth = today.getMonth(); // 0-based

const key = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const keyOf = (dt) => key(dt.getFullYear(), dt.getMonth(), dt.getDate());
const todayKey = keyOf(today);
const APP_VER = "85";
// an installed app can stay open in the background past midnight: then "today" is stale, so reload on the new day
function checkDayRollover() {
  if (keyOf(new Date()) === todayKey) return;
  const busy = (typeof rest !== "undefined" && rest) || (typeof setTimer !== "undefined" && setTimer) || (typeof gps !== "undefined" && gps && gps.start) || (typeof T !== "undefined" && T && T.running) || (typeof dayKey !== "undefined" && dayKey);
  if (!busy) location.reload();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkDayRollover(); });
setInterval(checkDayRollover, 60000);
const dowOf = (dt) => (dt.getDay() + 6) % 7; // Monday = 0
function dateFromKey(k) {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function mondayOf(dt) {
  const m = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  m.setDate(m.getDate() - dowOf(m));
  return m;
}
const doneKeys = () => Object.keys(done).filter((k) => done[k]).sort();

// Russian plural: plural(5, ["день", "дня", "дней"])
function plural(n, forms) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

const fmt1 = (v) => Number(v).toLocaleString(LOCALE, { maximumFractionDigits: 1 });
function loadJSON(k, fallback) {
  try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fallback; } catch { return fallback; }
}

// --- workout types & per-day details ---
const LS_DETAILS = "sport.details";
const LS_BODY = "sport.body";
const LS_REMIND = "sport.remind";
const TYPES = [
  { id: "run", name: "Бег", color: "#5B8DEF" },
  { id: "gym", name: "Зал", color: "#D9A05B" },
  { id: "bike", name: "Велосипед", color: "#45B8A6" },
  { id: "swim", name: "Плавание", color: "#8C7CE6" },
  { id: "yoga", name: "Йога", color: "#D97FA6" },
  { id: "walk", name: "Ходьба", color: "#9DB36B" },
  { id: "other", name: "Другое", color: "#8B93A3" },
];
const TYPE_BY_ID = Object.fromEntries(TYPES.map((t) => [t.id, t]));
let details = loadJSON(LS_DETAILS, {});
let body = loadJSON(LS_BODY, []);
let remind = loadJSON(LS_REMIND, { day: 0, time: "08:00" });
const saveDetails = () => localStorage.setItem(LS_DETAILS, JSON.stringify(details));
const saveBody = () => localStorage.setItem(LS_BODY, JSON.stringify(body));

// Short tap toggles the day; a long press (~0.45 s) opens the day sheet.
function attachDayPress(btn, k) {
  let timer = null, long = false, sx = 0, sy = 0;
  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
  btn.addEventListener("pointerdown", (e) => {
    long = false; sx = e.clientX; sy = e.clientY;
    timer = setTimeout(() => { long = true; timer = null; openDay(k); }, 450);
  });
  btn.addEventListener("pointermove", (e) => { if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) cancel(); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, cancel));
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("click", () => {
    if (long) { long = false; return; }
    // a day with a workout opens its details; an empty day gets marked
    if (done[k]) openDay(k); else setDay(k, true);
  });
}

let dayKey = null, dayDraft = null;
function openDay(k) {
  hideToast();
  dayKey = k;
  dayDraft = { done: !!done[k], type: details[k]?.type || "", act: { ...(details[k]?.act || {}) } };
  const t = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long" }).format(dateFromKey(k));
  document.getElementById("day-title").textContent = t.charAt(0).toUpperCase() + t.slice(1);
  document.getElementById("day-note").value = details[k]?.note || "";
  renderDaySheet();
  ["set-ex", "set-w", "set-r"].forEach((f) => { document.getElementById(f).value = ""; });
  document.getElementById("set-n").value = 4;
  document.getElementById("set-hint").textContent = "Или скажите тренеру: «Жим лёжа 60 на 10, три подхода»";
  try { renderDaySets(); } catch {}
  try { renderDayPlan(); } catch {}
  try { renderDayFast(); } catch {}
  document.getElementById("day-backdrop").hidden = false;
}
function renderDaySheet() {
  document.getElementById("day-done").setAttribute("aria-pressed", String(dayDraft.done));
  const wrap = document.getElementById("day-types");
  wrap.innerHTML = "";
  TYPES.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (dayDraft.type === t.id ? " on" : "");
    b.setAttribute("aria-pressed", String(dayDraft.type === t.id));
    const dot = document.createElement("i");
    dot.style.background = t.color;
    b.append(dot, t.name);
    b.addEventListener("click", () => {
      dayDraft.type = dayDraft.type === t.id ? "" : t.id;
      if (dayDraft.type) dayDraft.done = true;
      renderDaySheet();
    });
    wrap.appendChild(b);
  });
  if (typeof renderDayAct === "function") renderDayAct();
}
function closeDay() { document.getElementById("day-backdrop").hidden = true; dayKey = null; }
document.getElementById("day-done").addEventListener("click", () => { dayDraft.done = !dayDraft.done; renderDaySheet(); });
document.getElementById("day-backdrop").addEventListener("click", (e) => { if (e.target.id === "day-backdrop") closeDay(); });
document.getElementById("day-save").addEventListener("click", () => {
  let k = dayKey;
  if (!k) return;
  // saving a coming day as done → it was today's workout
  const fromFuture = dayDraft.done && !done[k] && k > keyOf(new Date()) ? k : null;
  if (fromFuture) { k = typeof pullToToday === "function" ? pullToToday(k) : keyOf(new Date()); if (details[k] && !dayDraft.type && details[k].type) dayDraft.type = details[k].type; }
  const note = document.getElementById("day-note").value.trim();
  const prevDet = details[k] ? { ...details[k] } : null;
  const next = {};
  if (dayDraft.type) next.type = dayDraft.type;
  if (note) next.note = note;
  const act = typeof actClean === "function" ? actClean(dayDraft.type, dayDraft.act) : {};
  if (dayDraft.type && Object.keys(act).length) next.act = act;
  if (fromFuture) { if (Object.keys(next).length) details[k] = { ...(details[k] || {}), ...next }; }
  else if (Object.keys(next).length) details[k] = next; else delete details[k];
  saveDetails();
  const restore = () => { if (prevDet) details[k] = prevDet; else delete details[k]; saveDetails(); };
  closeDay();
  if (fromFuture) { done[k] = true; saveDone(done); render(); showToast((fromFuture === addDaysKey(keyOf(new Date()), 1) ? "Записано на сегодня, а не на завтра" : "Записано на сегодня, а не на будущий день")); return; }
  if (!!done[k] !== dayDraft.done) setDay(k, dayDraft.done, { extraUndo: restore });
  else { render(); showToast(`${k === todayKey ? "Сегодня" : shortDate(k)}: сохранено`, () => { restore(); render(); }); }
});

function renderTypeBreakdown() {
  const prefix = key(viewYear, viewMonth, 1).slice(0, 8);
  const counts = {};
  let untyped = 0;
  doneKeys().filter((k) => k.startsWith(prefix)).forEach((k) => {
    const t = details[k]?.type;
    if (t) counts[t] = (counts[t] || 0) + 1; else untyped++;
  });
  const wrap = document.getElementById("type-breakdown");
  wrap.innerHTML = "";
  const typed = TYPES.filter((t) => counts[t.id]);
  if (!typed.length) return;
  typed.sort((a, b) => counts[b.id] - counts[a.id]).forEach((t) => {
    const s = document.createElement("span");
    const i = document.createElement("i"); i.style.background = t.color;
    const b = document.createElement("b"); b.textContent = counts[t.id];
    s.append(i, `${t.name} `, b);
    wrap.appendChild(s);
  });
  if (untyped) {
    const s = document.createElement("span");
    s.textContent = `без вида ${untyped}`;
    wrap.appendChild(s);
  }
}

// --- charts (plain SVG) ---
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const SVG_NS = "http://www.w3.org/2000/svg";
function el(tag, attrs, text) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const a in attrs) n.setAttribute(a, attrs[a]);
  if (text != null) n.textContent = text;
  return n;
}
function renderWeeksChart() {
  const W = 340, H = 120, padB = 16, padT = 14;
  const thisMon = mondayOf(today);
  const weeks = [];
  for (let i = 11; i >= 0; i--) {
    const m = new Date(thisMon); m.setDate(thisMon.getDate() - i * 7);
    let n = 0;
    for (let j = 0; j < 7; j++) { const d = new Date(m); d.setDate(m.getDate() + j); if (done[keyOf(d)]) n++; }
    weeks.push({ m, n });
  }
  const max = Math.max(7, ...weeks.map((w) => w.n));
  const scale = (v) => (H - padB) - (v / max) * (H - padB - padT);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Тренировки за последние 12 недель: ${weeks.map((w) => w.n).join(", ")}` });
  const slot = W / weeks.length, bw = slot * 0.56;
  svg.appendChild(el("line", { x1: 0, x2: W, y1: H - padB, y2: H - padB, stroke: cssVar("--border"), "stroke-width": 1 }));
  const gy = scale(weeklyGoal);
  svg.appendChild(el("line", { x1: 0, x2: W, y1: gy, y2: gy, stroke: cssVar("--accent"), "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0.7 }));
  svg.appendChild(el("text", { x: W, y: gy - 3, "text-anchor": "end", fill: cssVar("--accent") }, `цель ${weeklyGoal}`));
  weeks.forEach((w, i) => {
    const x = i * slot + (slot - bw) / 2;
    const y = scale(w.n);
    const isNow = i === weeks.length - 1;
    if (w.n > 0) {
      svg.appendChild(el("rect", { x, y, width: bw, height: (H - padB) - y, rx: 3, fill: w.n >= weeklyGoal ? cssVar("--done") : cssVar("--done-soft"), opacity: isNow ? 1 : 0.9 }));
      svg.appendChild(el("text", { x: x + bw / 2, y: y - 3, "text-anchor": "middle", fill: cssVar("--ink") }, w.n));
    } else {
      svg.appendChild(el("rect", { x, y: H - padB - 2, width: bw, height: 2, rx: 1, fill: cssVar("--border") }));
    }
    if (i % 3 === 2 || isNow) {
      const label = isNow ? "эта" : `${w.m.getDate()}.${String(w.m.getMonth() + 1).padStart(2, "0")}`;
      svg.appendChild(el("text", { x: x + bw / 2, y: H - 3, "text-anchor": "middle", fill: isNow ? cssVar("--accent") : undefined }, label));
    }
  });
  const box = document.getElementById("weeks-chart");
  box.innerHTML = "";
  box.appendChild(svg);
}

// --- body measurements ---
let bodyMetric = "weight";
const METRICS = [
  { id: "weight", name: "Вес", unit: "кг", step: 0.1, ph: "82,4" },
  { id: "waist", name: "Талия", unit: "см", step: 0.5, ph: "88" },
  { id: "chest", name: "Грудь", unit: "см", step: 0.5, ph: "102" },
  { id: "biceps", name: "Бицепс", unit: "см", step: 0.5, ph: "36" },
  { id: "thigh", name: "Бедро", unit: "см", step: 0.5, ph: "58" },
  { id: "hips", name: "Таз", unit: "см", step: 0.5, ph: "100" },
];
const MET = Object.fromEntries(METRICS.map((m) => [m.id, m]));
const UNIT = Object.fromEntries(METRICS.map((m) => [m.id, m.unit]));
(function buildBodyUI() {
  const seg = document.getElementById("body-seg");
  seg.innerHTML = "";
  METRICS.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.metric = m.id; b.textContent = m.name;
    if (i === 0) b.className = "on";
    seg.appendChild(b);
  });
  const grid = document.getElementById("body-fields");
  grid.innerHTML = "";
  METRICS.forEach((m) => {
    const l = document.createElement("label");
    l.textContent = `${m.name}, ${m.unit}`;
    const inp = document.createElement("input");
    Object.assign(inp, { type: "number", id: `body-${m.id}`, step: String(m.step), min: "1", max: "400", placeholder: m.ph });
    inp.setAttribute("inputmode", "decimal");
    l.appendChild(inp);
    grid.appendChild(l);
  });
})();
function renderBody() {
  const pts = body.filter((e) => e[bodyMetric] != null).sort((a, b) => a.date.localeCompare(b.date));
  const valEl = document.getElementById("body-value"), deltaEl = document.getElementById("body-delta");
  const box = document.getElementById("body-chart");
  box.innerHTML = "";
  deltaEl.className = "body-delta";
  if (!pts.length) {
    valEl.textContent = "—";
    deltaEl.textContent = "ещё нет замеров";
  } else {
    const last = pts[pts.length - 1];
    valEl.textContent = `${fmt1(last[bodyMetric])} ${UNIT[bodyMetric]}`;
    if (pts.length > 1) {
      const lastD = dateFromKey(last.date);
      const target = new Date(lastD); target.setDate(target.getDate() - 30);
      let base = pts[0];
      for (const p of pts) if (dateFromKey(p.date) <= target) base = p;
      const diff = Math.round((last[bodyMetric] - base[bodyMetric]) * 10) / 10;
      const days = Math.round((lastD - dateFromKey(base.date)) / MS_DAY);
      const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
      deltaEl.textContent = `${sign}${fmt1(Math.abs(diff))} ${UNIT[bodyMetric]} за ${days} ${plural(days, ["день", "дня", "дней"])}`;
      if (diff < 0) deltaEl.classList.add("down");
    } else {
      deltaEl.textContent = shortDate(last.date);
    }
  }
  if (pts.length >= 2) {
    const W = 340, H = 130, padL = 30, padR = 8, padT = 10, padB = 18;
    const t0 = dateFromKey(pts[0].date).getTime(), t1 = dateFromKey(pts[pts.length - 1].date).getTime();
    const vals = pts.map((p) => p[bodyMetric]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max(0.5, (hi - lo) * 0.15); lo -= pad; hi += pad;
    const X = (t) => padL + (t1 === t0 ? (W - padL - padR) / 2 : ((t - t0) / (t1 - t0)) * (W - padL - padR));
    const Y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `График: ${pts.map((p) => fmt1(p[bodyMetric])).join(", ")} ${UNIT[bodyMetric]}` });
    [hi - pad, lo + pad].forEach((v) => {
      svg.appendChild(el("line", { x1: padL, x2: W - padR, y1: Y(v), y2: Y(v), stroke: cssVar("--border"), "stroke-width": 1 }));
      svg.appendChild(el("text", { x: padL - 5, y: Y(v) + 3, "text-anchor": "end" }, fmt1(v)));
    });
    const d = pts.map((p, i) => `${i ? "L" : "M"}${X(dateFromKey(p.date).getTime()).toFixed(1)},${Y(p[bodyMetric]).toFixed(1)}`).join(" ");
    const area = `${d} L${X(t1).toFixed(1)},${H - padB} L${X(t0).toFixed(1)},${H - padB} Z`;
    svg.appendChild(el("path", { d: area, fill: cssVar("--accent"), opacity: 0.1 }));
    svg.appendChild(el("path", { d, fill: "none", stroke: cssVar("--accent"), "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    pts.forEach((p, i) => {
      const last = i === pts.length - 1;
      svg.appendChild(el("circle", { cx: X(dateFromKey(p.date).getTime()), cy: Y(p[bodyMetric]), r: last ? 4 : 2.5, fill: last ? cssVar("--ink") : cssVar("--accent") }));
    });
    svg.appendChild(el("text", { x: padL, y: H - 3, "text-anchor": "start" }, shortDate(pts[0].date)));
    svg.appendChild(el("text", { x: W - padR, y: H - 3, "text-anchor": "end" }, shortDate(pts[pts.length - 1].date)));
    box.appendChild(svg);
  } else {
    const p = document.createElement("div");
    p.className = "chart-empty";
    p.textContent = "График появится после двух замеров";
    box.appendChild(p);
  }

  const list = document.getElementById("body-list");
  list.innerHTML = "";
  [...body].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).forEach((e) => {
    const row = document.createElement("div");
    row.className = "body-row";
    const when = document.createElement("span"); when.className = "when"; when.textContent = shortDate(e.date);
    const vals = document.createElement("span"); vals.className = "vals";
    const parts = [];
    METRICS.forEach((m) => { if (e[m.id] != null) parts.push(m.id === "weight" ? `${fmt1(e.weight)} кг` : `${m.name.toLowerCase()} ${fmt1(e[m.id])}`); });
    const b = document.createElement("b"); b.textContent = parts.join(" · ");
    vals.appendChild(b);
    const del = document.createElement("button");
    del.type = "button"; del.textContent = "×"; del.setAttribute("aria-label", `Удалить замер ${shortDate(e.date)}`);
    del.addEventListener("click", () => {
      const idx = body.indexOf(e);
      body.splice(idx, 1); saveBody(); render();
      showToast("Замер удалён", () => { body.splice(idx, 0, e); saveBody(); render(); });
    });
    row.append(when, vals, del);
    list.appendChild(row);
  });

  // weekly reminder banner
  const banner = document.getElementById("body-banner");
  const lastAny = [...body].sort((a, b) => b.date.localeCompare(a.date))[0];
  const since = lastAny ? Math.round((dateFromKey(todayKey) - dateFromKey(lastAny.date)) / MS_DAY) : null;
  if (since !== null && since >= 7) {
    banner.hidden = false;
    document.getElementById("body-banner-text").textContent = `Пора записать вес: прошло ${since} ${plural(since, ["день", "дня", "дней"])}`;
  } else {
    banner.hidden = true;
  }
}
document.getElementById("body-seg").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  bodyMetric = b.dataset.metric;
  document.querySelectorAll("#body-seg button").forEach((x) => x.classList.toggle("on", x === b));
  renderBody();
});
function openBody() {
  hideToast();
  document.getElementById("body-date").value = todayKey;
  const existing = body.find((e) => e.date === todayKey);
  METRICS.forEach((m) => { document.getElementById(`body-${m.id}`).value = existing?.[m.id] ?? ""; });
  document.getElementById("body-error").hidden = true;
  document.getElementById("body-backdrop").hidden = false;
}
const closeBody = () => { document.getElementById("body-backdrop").hidden = true; };
document.getElementById("body-add").addEventListener("click", openBody);
document.getElementById("body-banner-btn").addEventListener("click", openBody);
document.getElementById("body-cancel").addEventListener("click", closeBody);
document.getElementById("body-backdrop").addEventListener("click", (e) => { if (e.target.id === "body-backdrop") closeBody(); });
const num = (id) => {
  const v = parseFloat(String(document.getElementById(id).value).replace(",", "."));
  return Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : null;
};
document.getElementById("body-save").addEventListener("click", () => {
  const date = document.getElementById("body-date").value || todayKey;
  const vals = Object.fromEntries(METRICS.map((m) => [m.id, num(`body-${m.id}`)]));
  if (METRICS.every((m) => vals[m.id] == null)) { document.getElementById("body-error").hidden = false; return; }
  const prev = body.map((e) => ({ ...e }));
  const entry = body.find((e) => e.date === date);
  if (entry) METRICS.forEach((m) => { if (vals[m.id] != null) entry[m.id] = vals[m.id]; });
  else body.push({ date, ...vals });
  body = body.map((e) => { const o = { date: e.date }; METRICS.forEach((m) => { if (e[m.id] != null) o[m.id] = e[m.id]; }); return o; });
  saveBody();
  closeBody();
  render();
  showToast("Замер сохранён", () => { body = prev; saveBody(); render(); });
});

// --- weekly reminder via Google Calendar (works even when the app is closed) ---
function gcalLink() {
  const [hh, mm] = (remind.time || "08:00").split(":").map(Number);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hh, mm);
  let add = (remind.day - dowOf(start) + 7) % 7;
  if (add === 0 && start <= new Date()) add = 7;
  start.setDate(start.getDate() + add);
  const end = new Date(start.getTime() + 15 * 60000);
  const f = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
  const appUrl = location.origin + location.pathname;
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: "Sport Angels: записать вес и замеры",
    details: `Откройте приложение Sport Angels и запишите вес и талию: ${appUrl}`,
    dates: `${f(start)}/${f(end)}`,
    recur: "RRULE:FREQ=WEEKLY",
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
function syncRemindUI() {
  document.getElementById("remind-day").value = String(remind.day);
  document.getElementById("remind-time").value = remind.time;
  document.getElementById("remind-gcal").href = gcalLink();
}
document.getElementById("remind-day").addEventListener("change", (e) => { remind.day = Number(e.target.value); localStorage.setItem(LS_REMIND, JSON.stringify(remind)); syncRemindUI(); });
document.getElementById("remind-time").addEventListener("change", (e) => { remind.time = e.target.value || "08:00"; localStorage.setItem(LS_REMIND, JSON.stringify(remind)); syncRemindUI(); });
syncRemindUI();

// --- stories image (1080×1920) with the month calendar and the AF logo ---
const logoImg = new Image();
logoImg.src = "./icons/icon-512.png";
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
async function makeStory() {
  if (document.fonts?.ready) await document.fonts.ready;
  if (!logoImg.complete) await new Promise((r) => { logoImg.onload = logoImg.onerror = r; });
  const T = typeof tr === "function" ? tr : (s) => s;
  const W = 1080, H = 1920, F = 'Inter, -apple-system, Roboto, "Segoe UI", sans-serif';
  const INK = "#ECEEF2", DIM = "#8B93A3", FAINT = "#5B6373", CARD = "#181C25", BLUE = "#5B8DEF", GREEN = "#3DA874", RED = "#E05A4E", ORANGE = "#E8913A";
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#151A24"); bg.addColorStop(1, "#0D1016");
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const text = (s, X, Y, size, color, weight = 600, align = "left") => { x.font = `${weight} ${size}px ${F}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = "alphabetic"; x.fillText(s, X, Y); };

  // big logo and app name
  const L = 200, lx = (W - L) / 2, ly = 70;
  x.save(); x.shadowColor = "rgba(91,141,239,0.35)"; x.shadowBlur = 50; roundRect(x, lx, ly, L, L, 48); x.fillStyle = "#10131A"; x.fill(); x.restore();
  x.save(); roundRect(x, lx, ly, L, L, 48); x.clip(); x.drawImage(logoImg, lx, ly, L, L); x.restore();
  text("Sport Angels", W / 2, 375, 104, INK, 800, "center");
  // the athlete's name under the app name
  const who0 = (() => { try { const u = JSON.parse(localStorage.getItem("sport.user") || "{}"); return [u.first, u.last].filter(Boolean).join(" "); } catch { return ""; } })();
  const nameShift = who0 ? 64 : 0;
  if (who0) {
    let fs = 52; x.font = `700 ${fs}px ${F}`; while (x.measureText(who0).width > W - 160 && fs > 30) { fs -= 2; x.font = `700 ${fs}px ${F}`; }
    text(who0, W / 2, 448, fs, BLUE, 700, "center");
  }

  // month and workout count
  const prefix = key(viewYear, viewMonth, 1).slice(0, 8);
  const total = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const monthKeys = Array.from({ length: total }, (_, i) => key(viewYear, viewMonth, i + 1));
  const trained = (k) => (typeof hadWorkout === "function" ? hadWorkout(k) : !!done[k]);
  const cnt = monthKeys.filter(trained).length;
  const title = new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric" }).format(new Date(viewYear, viewMonth, 1)).replace(/\s*г\.?$/, "");
  text(title.charAt(0).toUpperCase() + title.slice(1), W / 2, 462 + nameShift, 56, INK, 700, "center");
  text(`${cnt} ${T(plural(cnt, ["тренировка", "тренировки", "тренировок"]))} ${T("из")} ${monthlyGoal}`, W / 2, 512 + nameShift, 34, DIM, 500, "center");

  // calendar
  const cell = who0 ? 80 : 84, gap = who0 ? 10 : 12, left = (W - (7 * cell + 6 * gap)) / 2, top0 = 580 + nameShift;
  x.textAlign = "center";
  DOW.forEach((d, i) => text(T(d), left + i * (cell + gap) + cell / 2, top0, 28, i >= 5 ? DIM : FAINT, 600, "center"));
  const gridTop = top0 + 26;
  let rows = 0;
  for (let d = 1; d <= total; d++) {
    const idx = firstDow + d - 1, col = idx % 7, row = Math.floor(idx / 7);
    rows = row + 1;
    const cx = left + col * (cell + gap), cy = gridTop + row * (cell + gap);
    const k = key(viewYear, viewMonth, d), isDone = trained(k), weekend = col >= 5;
    if (weekend) roundRect(x, cx + 3, cy + 3, cell - 6, cell - 6, 22);
    else { x.beginPath(); x.arc(cx + cell / 2, cy + cell / 2, cell / 2 - 3, 0, Math.PI * 2); }
    if (isDone) {
      x.fillStyle = details[k]?.type ? (TYPE_BY_ID[details[k].type]?.color || GREEN) : GREEN; x.fill();
      x.strokeStyle = "#0E1510"; x.lineWidth = 7; x.lineCap = "round"; x.lineJoin = "round";
      x.beginPath(); x.moveTo(cx + cell * 0.32, cy + cell * 0.52); x.lineTo(cx + cell * 0.45, cy + cell * 0.64); x.lineTo(cx + cell * 0.68, cy + cell * 0.38); x.stroke();
    } else {
      x.fillStyle = weekend ? "#232834" : "#1A1E27"; x.fill();
      x.strokeStyle = "#2B3140"; x.lineWidth = 2; x.stroke();
      x.font = `600 30px ${F}`; x.fillStyle = DIM; x.textBaseline = "middle"; x.textAlign = "center"; x.fillText(String(d), cx + cell / 2, cy + cell / 2 + 1);
    }
    if (k === todayKey) {
      x.strokeStyle = BLUE; x.lineWidth = 5;
      if (weekend) roundRect(x, cx - 2, cy - 2, cell + 4, cell + 4, 26); else { x.beginPath(); x.arc(cx + cell / 2, cy + cell / 2, cell / 2 + 1, 0, Math.PI * 2); }
      x.stroke();
    }
  }

  // four chart cards
  const cy0 = gridTop + rows * (cell + gap) + 30, cardW = (W - 72 * 2 - 24) / 2, cardH = (1800 - cy0 - 24) / 2;
  const card = (i, j, label) => {
    const X = 72 + j * (cardW + 24), Y = cy0 + i * (cardH + 24);
    roundRect(x, X, Y, cardW, cardH, 32); x.fillStyle = CARD; x.fill();
    text(T(label), X + 32, Y + 56, 30, DIM, 600);
    return { X, Y };
  };
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const monthEnd = new Date(viewYear, viewMonth + 1, 0, 12); const end = monthEnd < now ? monthEnd : now;

  // 1) workouts per week, last 8 weeks
  { const { X, Y } = card(0, 0, "Тренировки по неделям");
    const weeks = [];
    const mon = new Date(end); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    for (let w = 7; w >= 0; w--) { const s0 = new Date(mon); s0.setDate(s0.getDate() - w * 7); let n = 0; for (let j = 0; j < 7; j++) { const d = new Date(s0); d.setDate(s0.getDate() + j); if (d <= end && trained(keyOf(d))) n++; } weeks.push(n); }
    const avg = weeks.reduce((a, b) => a + b, 0) / weeks.length;
    text(fmt1(Math.round(avg * 10) / 10), X + 32, Y + 136, 64, INK, 800); text(T("в неделю"), X + 32 + x.measureText(fmt1(Math.round(avg * 10) / 10)).width + 14, Y + 136, 28, DIM, 500);
    const bx = X + 32, by = Y + cardH - 36, bw = (cardW - 64) / 8, mx = Math.max(3, ...weeks), bh = cardH - 250;
    weeks.forEach((n, i) => { const hh = Math.max(6, (n / mx) * bh); roundRect(x, bx + i * bw + bw * 0.15, by - hh, bw * 0.7, hh, 10); x.fillStyle = i === 7 ? BLUE : "#3A4760"; x.fill(); if (n) text(String(n), bx + i * bw + bw / 2, by - hh - 10, 24, i === 7 ? INK : DIM, 700, "center"); });
  }
  // 2) workout calories this month, by week
  { const { X, Y } = card(0, 1, "Калории тренировок");
    const kc = monthKeys.map((k) => (typeof dayKcal === "function" ? dayKcal(k) : 0));
    const sum = kc.reduce((a, b) => a + b, 0);
    text(fmtInt(sum), X + 32, Y + 136, 64, INK, 800); text(T("ккал"), X + 32 + x.measureText(fmtInt(sum)).width + 14, Y + 136, 28, DIM, 500);
    const bx = X + 32, by = Y + cardH - 40, bw = (cardW - 64) / total, mx = Math.max(200, ...kc), bh = cardH - 200;
    kc.forEach((v, i) => { if (!v) return; const hh = Math.max(6, (v / mx) * bh); roundRect(x, bx + i * bw + bw * 0.12, by - hh, bw * 0.76, hh, Math.min(6, bw * 0.3)); x.fillStyle = ORANGE; x.fill(); });
    x.fillStyle = "#2B3140"; x.fillRect(bx, by, cardW - 64, 2);
  }
  // nutrition numbers for the month (days with food only)
  const foodOn = typeof foodTotals === "function";
  const fk = foodOn ? monthKeys.filter((k) => foodDay(k).length && k <= keyOf(now)) : [];
  // 3) nutrition: average calories against the target, as a ring
  { const { X, Y } = card(1, 0, "Питание к цели");
    const R = cardH * 0.2, rx = X + cardW / 2, ry = Y + cardH / 2 + 8;
    x.lineWidth = 20; x.lineCap = "round";
    x.beginPath(); x.arc(rx, ry, R, 0, Math.PI * 2); x.strokeStyle = "#262B36"; x.stroke();
    if (fk.length) {
      const avg = fk.reduce((a, k) => a + foodTotals(k).kcal, 0) / fk.length, goal = foodTargets().kcal, pct = Math.round((avg / goal) * 100);
      const col = pct > 110 ? ORANGE : pct >= 90 ? GREEN : BLUE;
      x.beginPath(); x.arc(rx, ry, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, pct / 100)); x.strokeStyle = col; x.stroke();
      text(`${pct}%`, rx, ry + 15, 44, INK, 800, "center");
      text(`${fmtInt(avg)} / ${fmtInt(goal)} ${T("ккал")}`, rx, Y + cardH - 26, 26, DIM, 500, "center");
    } else text("—", rx, ry + 18, 60, FAINT, 800, "center");
  }
  // 4) calorie result for the month: deficit or surplus, a bar per day
  { const { X, Y } = card(1, 1, "Итог калорий");
    if (fk.length && typeof energyDay === "function") {
      const bals = monthKeys.map((k) => (fk.includes(k) ? energyDay(k).bal : null));
      const sum = bals.reduce((a, b) => a + (b || 0), 0), col = sum > 0 ? RED : GREEN;
      const sign = `${sum > 0 ? "+" : sum < 0 ? "−" : ""}${fmtInt(Math.abs(sum))}`;
      text(sign, X + 32, Y + 136, 60, col, 800);
      text(T(sum < 0 ? "дефицит" : "профицит"), X + 32, Y + 176, 26, DIM, 500);
      const bx = X + 32, mid = Y + cardH - 110, bw = (cardW - 64) / total, ext = Math.max(300, ...bals.filter((b) => b != null).map(Math.abs)), half = 80;
      x.fillStyle = "#3A4150"; x.fillRect(bx, mid, cardW - 64, 2);
      bals.forEach((v, i) => { if (v == null) return; const hh = Math.max(4, (Math.abs(v) / ext) * half); x.fillStyle = v > 0 ? RED : GREEN; roundRect(x, bx + i * bw + bw * 0.12, v > 0 ? mid - hh : mid + 2, bw * 0.76, hh, Math.min(5, bw * 0.3)); x.fill(); });
    } else { text("—", X + 32, Y + 136, 60, FAINT, 800); text(T("питание не записано"), X + 32, Y + 180, 26, DIM, 500); }
  }

  text("AF · Sport Angels", W / 2, H - 62, 30, FAINT, 600, "center");
  return new Promise((res) => c.toBlob(res, "image/png"));
}
document.getElementById("open-share").addEventListener("click", async () => {
  try {
    const blob = await makeStory();
    const name = `sport-${viewYear}-${String(viewMonth + 1).padStart(2, "0")}.png`;
    const file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== "AbortError") throw e; }
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast("Картинка сохранена в «Загрузки»");
    }
  } catch (e) {
    showToast("Не получилось сделать картинку");
  }
});

// --- workout timer: intervals, rest, stopwatch ---
// Time is computed from timestamps (not by counting ticks), so it stays exact
// even if the browser slows the page down.
const LS_TIMER = "sport.timer";
const tcfg = Object.assign({ work: 20, rest: 10, rounds: 8, restDur: 60, sound: true, voice: true }, loadJSON(LS_TIMER, {}));

// --- voice coach (speech synthesis built into the phone, works offline) ---
const ORD = ["", "Первый", "Второй", "Третий", "Четвёртый", "Пятый", "Шестой", "Седьмой", "Восьмой", "Девятый", "Десятый",
  "Одиннадцатый", "Двенадцатый", "Тринадцатый", "Четырнадцатый", "Пятнадцатый", "Шестнадцатый", "Семнадцатый", "Восемнадцатый", "Девятнадцатый", "Двадцатый"];
const COUNT = { 3: "Три", 2: "Два", 1: "Один" };
const CHEERS = ["Держи темп", "Дыши ровно", "Отлично идёшь", "Ещё немного", "Не сбавляй", "Ты справляешься", "Работаем"];
let ruVoice = null, voiceWarned = false;
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices();
    ruVoice = vs.find((v) => /^ru/i.test(v.lang) && /google/i.test(v.name)) || vs.find((v) => /^ru/i.test(v.lang)) || null;
  } catch {}
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, interrupt = false) {
  if (!tcfg.voice || !("speechSynthesis" in window)) return;
  try {
    if (!ruVoice) pickVoice();
    if (!ruVoice && !voiceWarned && speechSynthesis.getVoices().length) {
      voiceWarned = true;
      showToast("Русский голос не найден: включите его в настройках телефона → Синтез речи");
    }
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ru-RU"; if (ruVoice) u.voice = ruVoice;
    u.rate = 1.05; u.pitch = 1;
    speechSynthesis.speak(u);
  } catch {}
}
const ord = (n) => ORD[n] || `${n}-й`;
const secWord = (n) => `${n} ${plural(n, ["секунда", "секунды", "секунд"])}`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function spokenDur(sec) {
  const m = Math.floor(sec / 60), r = sec % 60;
  if (!m) return secWord(r);
  const mw = m === 1 ? "минута" : m === 2 ? "две минуты" : `${m} ${plural(m, ["минута", "минуты", "минут"])}`;
  const mm = m === 1 ? "Одна минута" : mw;
  return r ? `${mm} ${r === 30 ? "тридцать секунд" : secWord(r)}` : mm;
}
function coachPhase(p) {
  if (tMode === "guided") { say(`${p.label}. ${spokenDur(p.dur)}`, true); return; }
  if (tMode === "rest") { say(`Отдых. ${spokenDur(p.dur)}`, true); return; }
  if (p.kind === "prep") { say(`Приготовьтесь. ${tcfg.rounds} ${plural(tcfg.rounds, ["раунд", "раунда", "раундов"])} по ${secWord(tcfg.work)}`, true); return; }
  if (p.kind === "work") {
    let t;
    if (p.round === 1) t = "Поехали! Первый раунд";
    else if (p.round === tcfg.rounds) t = "Последний раунд! Выложись полностью";
    else if (tcfg.rounds >= 4 && p.round === Math.floor(tcfg.rounds / 2) + 1) t = `Половина позади. ${ord(p.round)} раунд`;
    else t = `${ord(p.round)} раунд. ${pick(["Работа", "Вперёд", "Погнали"])}`;
    say(t, true); return;
  }
  if (p.kind === "rest") {
    const nextLast = p.round + 1 === tcfg.rounds;
    say(`Отдых. ${secWord(p.dur)}${nextLast ? ". Дальше последний раунд" : ""}`, true);
  }
}
const saveTcfg = () => localStorage.setItem(LS_TIMER, JSON.stringify(tcfg));
const INTERVAL_PRESETS = [
  { name: "Табата 20/10 × 8", work: 20, rest: 10, rounds: 8 },
  { name: "30/30 × 10", work: 30, rest: 30, rounds: 10 },
  { name: "40/20 × 8", work: 40, rest: 20, rounds: 8 },
  { name: "45/15 × 12", work: 45, rest: 15, rounds: 12 },
];
const REST_PRESETS = [30, 45, 60, 90, 120, 180];
const DIAL_C = 2 * Math.PI * 46;
const ts = document.getElementById("timer-screen");
let tMode = "interval";
let guidedPhases = [], guidedTitle = "Разминка";
let T = null; // running/paused session state
let tTick = null, wakeLock = null, audioCtx = null;
let swLaps = [];

const fmtSec = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const fmtDur = (s) => (s >= 60 ? (s % 60 ? `${Math.floor(s / 60)} мин ${s % 60} с` : `${s / 60} мин`) : `${s} с`);

function beep(freq = 880, ms = 140, vol = 0.25) {
  if (!tcfg.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = "sine";
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + ms / 1000);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + ms / 1000 + 0.02);
  } catch {}
}
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
// one screen wake lock shared by the timer, rest, plank timer and GPS: released only when nobody needs it
const awakeFor = new Set();
async function keepAwake(on, why = "timer") {
  if (on) awakeFor.add(why); else awakeFor.delete(why);
  try {
    if (awakeFor.size && "wakeLock" in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (!awakeFor.size && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && awakeFor.size) { wakeLock = null; keepAwake(true, [...awakeFor][0]); } });

function buildPhases() {
  if (tMode === "guided") return guidedPhases.map((p) => ({ ...p }));
  if (tMode === "rest") return [{ kind: "rest", label: "Отдых", dur: tcfg.restDur }];
  const ph = [{ kind: "prep", label: "Приготовьтесь", dur: 5 }];
  for (let r = 1; r <= tcfg.rounds; r++) {
    ph.push({ kind: "work", label: "Работа", dur: tcfg.work, round: r });
    if (r < tcfg.rounds && tcfg.rest > 0) ph.push({ kind: "rest", label: "Отдых", dur: tcfg.rest, round: r });
  }
  return ph;
}

function renderTimerConfig() {
  document.getElementById("cfg-work").textContent = `${tcfg.work} с`;
  document.getElementById("cfg-rest").textContent = `${tcfg.rest} с`;
  document.getElementById("cfg-rounds").textContent = tcfg.rounds;
  const ip = document.getElementById("interval-presets");
  ip.innerHTML = "";
  INTERVAL_PRESETS.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    const on = p.work === tcfg.work && p.rest === tcfg.rest && p.rounds === tcfg.rounds;
    b.className = "chip" + (on ? " on" : "");
    b.textContent = p.name;
    b.addEventListener("click", () => { Object.assign(tcfg, { work: p.work, rest: p.rest, rounds: p.rounds }); saveTcfg(); resetTimer(); });
    ip.appendChild(b);
  });
  const rp = document.getElementById("rest-presets");
  rp.innerHTML = "";
  REST_PRESETS.forEach((sec) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (tcfg.restDur === sec ? " on" : "");
    b.textContent = fmtDur(sec);
    b.addEventListener("click", () => { tcfg.restDur = sec; saveTcfg(); resetTimer(); });
    rp.appendChild(b);
  });
  document.querySelectorAll("#timer-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.mode === tMode));
  document.getElementById("cfg-interval").hidden = tMode !== "interval";
  document.getElementById("timer-tabs").classList.toggle("guided", tMode === "guided");
  document.getElementById("cfg-rest-mode").hidden = tMode !== "rest";
  document.getElementById("cfg-stopwatch").hidden = tMode !== "stopwatch";
  const snd = document.getElementById("timer-sound");
  snd.setAttribute("aria-pressed", String(tcfg.sound));
  snd.setAttribute("aria-label", tcfg.sound ? "Звук включён" : "Звук выключен");
  const vb = document.getElementById("timer-voice");
  vb.setAttribute("aria-pressed", String(tcfg.voice));
  vb.setAttribute("aria-label", tcfg.voice ? "Голосовой тренер включён" : "Голосовой тренер выключен");
}
document.querySelectorAll(".timer-config .stepper[data-cfg]").forEach((b) => {
  b.addEventListener("click", () => {
    const k = b.dataset.cfg, d = Number(b.dataset.d);
    const lim = { work: [5, 600], rest: [0, 600], rounds: [1, 50] }[k];
    tcfg[k] = Math.min(lim[1], Math.max(lim[0], tcfg[k] + d));
    saveTcfg(); resetTimer();
  });
});

function setDial(frac) {
  const f = Math.max(0, Math.min(1, frac));
  const v = document.getElementById("dial-value");
  v.style.strokeDashoffset = String(DIAL_C * (1 - f));
  v.style.opacity = f > 0.002 ? "1" : "0";
}

function drawTimer() {
  const main = document.getElementById("timer-main"), sec = document.getElementById("timer-secondary");
  const running = !!(T && T.running);
  ts.classList.toggle("running", running);
  main.textContent = running ? "Пауза" : T && !T.finished && T.started ? "Продолжить" : "Старт";
  if (tMode === "stopwatch") {
    sec.textContent = running ? "Круг" : "Сброс";
    const elapsed = T ? (T.running ? Date.now() - T.t0 : T.acc) / 1000 : 0;
    ts.dataset.kind = "work";
    document.getElementById("dial-phase").textContent = running ? "Идёт" : T && T.started ? "Пауза" : "Секундомер";
    const tenths = Math.floor((elapsed * 10) % 10);
    document.getElementById("dial-time").innerHTML = `${fmtSec(elapsed)}<small>.${tenths}</small>`;
    document.getElementById("dial-sub").textContent = swLaps.length ? `кругов: ${swLaps.length}` : "";
    document.getElementById("dial-next").textContent = "";
    setDial((elapsed % 60) / 60);
    return;
  }
  sec.textContent = "Сброс";
  const phases = T ? T.phases : buildPhases();
  if (T && T.finished) {
    ts.dataset.kind = "work";
    document.getElementById("dial-phase").textContent = "Готово";
    document.getElementById("dial-time").textContent = "0:00";
    document.getElementById("dial-sub").textContent = tMode === "interval" ? `${tcfg.rounds} ${plural(tcfg.rounds, ["раунд", "раунда", "раундов"])} позади` : tMode === "guided" ? `${guidedTitle} завершена` : "";
    document.getElementById("dial-next").textContent = "";
    setDial(1);
    return;
  }
  const i = T ? T.i : 0;
  const p = phases[i];
  const idleShow = phases.find((x) => x.kind !== "prep") || p;
  const left = T ? Math.max(0, (T.running ? T.end - Date.now() : T.left) / 1000) : idleShow.dur;
  ts.dataset.kind = T && T.started ? p.kind : "";
  document.getElementById("dial-phase").textContent = tMode === "guided" ? (T && T.started ? p.label : guidedTitle) : T && T.started ? p.label : tMode === "rest" ? "Отдых" : "Готов";
  document.getElementById("dial-time").textContent = fmtSec(Math.ceil(left - 1e-6));
  let sub = "";
  if (tMode === "guided") {
    const total = phases.slice(i).reduce((s, x) => s + x.dur, 0) - (p.dur - left);
    sub = `Шаг ${i + 1} из ${phases.length} · всего ${fmtSec(Math.ceil(total))}`;
  } else if (tMode === "interval") {
    const total = phases.slice(i).reduce((s, x) => s + x.dur, 0) - (p.dur - left);
    sub = p.round ? `Раунд ${p.round} из ${tcfg.rounds} · всего ${fmtSec(Math.ceil(total))}` : `всего ${fmtSec(Math.ceil(total))}`;
  }
  document.getElementById("dial-sub").textContent = sub;
  const nx = phases[i + 1];
  document.getElementById("dial-next").textContent = T && T.started && nx ? `Далее: ${nx.label.toLowerCase()} ${fmtDur(nx.dur)}` : "";
  setDial(T && T.started ? (p.dur - left) / p.dur : 0);
}

function tickTimer() {
  if (!T || !T.running) return;
  if (tMode === "stopwatch") {
    const mins = Math.floor((Date.now() - T.t0) / 60000);
    if (mins > 0 && mins % 5 === 0 && T.minSaid !== mins) { T.minSaid = mins; say(`Прошло ${mins} ${plural(mins, ["минута", "минуты", "минут"])}`); }
  }
  if (tMode !== "stopwatch") {
    let now = Date.now();
    while (T.running && now >= T.end) {
      const over = now - T.end;
      T.i++;
      if (T.i >= T.phases.length) { finishTimer(); return; }
      const p = T.phases[T.i];
      T.end = now - over + p.dur * 1000;
      T.lastBeep = null;
      T.midSaid = false; T.tenSaid = false;
      if (p.kind === "work") { beep(1175, 380, 0.3); buzz(300); } else { beep(660, 380, 0.3); buzz([120, 80, 120]); }
      coachPhase(p);
    }
    const leftS = Math.ceil((T.end - now) / 1000);
    const cur = T.phases[T.i];
    if (leftS <= 3 && leftS >= 1 && T.lastBeep !== leftS) {
      T.lastBeep = leftS;
      if (tcfg.voice && cur.dur > 4) say(COUNT[leftS]); else beep(880, 110, 0.2);
    }
    if (cur.kind === "work" && cur.dur >= 20 && !T.midSaid && (T.end - now) / 1000 <= cur.dur / 2) { T.midSaid = true; say(pick(CHEERS)); }
    if (tMode === "rest" && cur.dur >= 30 && !T.tenSaid && leftS === 10) { T.tenSaid = true; say("Десять секунд"); }
  }
  drawTimer();
}
function finishTimer() {
  T.running = false; T.finished = true;
  clearInterval(tTick); tTick = null;
  keepAwake(false);
  beep(988, 200, 0.3); setTimeout(() => beep(1319, 420, 0.3), 230);
  if (tMode === "guided") say(`${guidedTitle} завершена. ${guidedTitle === "Разминка" ? "Можно начинать тренировку" : "Отличная работа"}`, true);
  else if (tMode === "rest") say("Отдых окончен. Подход! Поехали", true);
  else say(`Тренировка завершена. ${tcfg.rounds} ${plural(tcfg.rounds, ["раунд", "раунда", "раундов"])}. Отличная работа!`, true);
  buzz([200, 100, 200, 100, 400]);
  document.getElementById("timer-mark").hidden = !!done[todayKey] || tMode === "guided";
  drawTimer();
}
function startTimer() {
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  if (tcfg.sound && !audioCtx) beep(440, 1, 0.0001); // unlock audio on this tap
  const resuming = !!(T && T.started && !T.finished);
  if (tMode === "stopwatch") {
    if (!T) { T = { acc: 0, started: true, minSaid: 0 }; say("Секундомер запущен", true); } else say("Продолжаем", true);
    T.t0 = Date.now() - T.acc; T.running = true;
  } else {
    if (!T || T.finished) {
      const phases = buildPhases();
      T = { phases, i: 0, started: true, left: phases[0].dur * 1000 };
      if (phases[0].kind !== "prep") beep(1175, 300, 0.3);
      coachPhase(phases[0]);
    } else if (resuming) say("Продолжаем", true);
    T.end = Date.now() + T.left; T.running = true;
  }
  document.getElementById("timer-mark").hidden = true;
  keepAwake(true);
  clearInterval(tTick); tTick = setInterval(tickTimer, 100);
  drawTimer();
}
function pauseTimer() {
  if (!T) return;
  if (tMode === "stopwatch") T.acc = Date.now() - T.t0; else T.left = Math.max(0, T.end - Date.now());
  T.running = false;
  clearInterval(tTick); tTick = null;
  keepAwake(false);
  say("Пауза", true);
  drawTimer();
}
function resetTimer() {
  try { speechSynthesis.cancel(); } catch {}
  clearInterval(tTick); tTick = null;
  T = null; swLaps = [];
  document.getElementById("laps").innerHTML = "";
  document.getElementById("timer-mark").hidden = true;
  keepAwake(false);
  renderTimerConfig();
  drawTimer();
}
function addLap() {
  const total = (Date.now() - T.t0) / 1000;
  const prev = swLaps.length ? swLaps[swLaps.length - 1] : 0;
  swLaps.push(total);
  const row = document.createElement("div");
  row.className = "lap";
  const a = document.createElement("span"); a.textContent = `Круг ${swLaps.length}`;
  const b = document.createElement("b"); b.textContent = `${fmtSec(total - prev)}.${Math.floor(((total - prev) * 10) % 10)}`;
  row.append(a, b);
  document.getElementById("laps").prepend(row);
  beep(880, 80, 0.15);
  const lt = Math.round(total - prev);
  say(`Круг ${swLaps.length}. ${spokenDur(lt)}`, true);
}
document.getElementById("timer-main").addEventListener("click", () => { if (T && T.running) pauseTimer(); else startTimer(); });
document.getElementById("timer-secondary").addEventListener("click", () => {
  if (tMode === "stopwatch" && T && T.running) addLap(); else resetTimer();
});
document.getElementById("timer-tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.dataset.mode === tMode) return;
  tMode = b.dataset.mode;
  resetTimer();
});
document.getElementById("timer-sound").addEventListener("click", () => { tcfg.sound = !tcfg.sound; saveTcfg(); renderTimerConfig(); });
document.getElementById("timer-voice").addEventListener("click", () => {
  tcfg.voice = !tcfg.voice; saveTcfg(); renderTimerConfig();
  if (tcfg.voice) say("Голосовой тренер включён", true); else { try { speechSynthesis.cancel(); } catch {} }
  showToast(tcfg.voice ? "Голосовой тренер включён" : "Голосовой тренер выключен");
});
document.getElementById("timer-mark").addEventListener("click", () => {
  document.getElementById("timer-mark").hidden = true;
  setDay(todayKey, true);
});
function openTimer() { hideToast(); ts.hidden = false; renderTimerConfig(); drawTimer(); }
function closeTimer() { if (T && T.running) pauseTimer(); try { speechSynthesis.cancel(); } catch {} ts.hidden = true; keepAwake(false); }
document.getElementById("open-timer").addEventListener("click", openTimer);
document.getElementById("timer-close").addEventListener("click", closeTimer);

// --- muscle map: which muscle groups got work, from day notes and workout types ---
const MUSCLES = {
  chest: "Грудь", shoulders: "Плечи", biceps: "Бицепс", triceps: "Трицепс", forearms: "Предплечья",
  abs: "Пресс", lats: "Широчайшие", traps: "Трапеции", lowerback: "Поясница",
  glutes: "Ягодицы", quads: "Квадрицепсы", hamstrings: "Задняя поверхность бедра", calves: "Икры",
};
// exercise words (stems) → muscle load: 1 = main muscle, less = helpers
const EX_RULES = [
  [/тяг[а-я]* к лицу|фейс ?пул/, { shoulders: 1, traps: 0.6 }],
  [/птиц[а-я]*[- ]собак|берд ?дог/, { lowerback: 0.6, glutes: 0.5, abs: 0.5, shoulders: 0.3 }],
  [/мертв[а-я]* жук/, { abs: 1 }],
  [/боков[а-я]* планк/, { abs: 1, glutes: 0.3 }],
  [/жим[а-я]* (стоя|сидя над|над голов|армейск)|армейск[а-я]* жим|жим[а-я]* гантел[а-я]* (стоя|сидя)/, { shoulders: 1, triceps: 0.5 }],
  [/жим[а-я]* ногами|жим[а-я]* платформ/, { quads: 1, glutes: 0.5 }],
  [/жим[а-я]*/, { chest: 1, triceps: 0.5, shoulders: 0.4 }],
  [/отжиман[а-я]*/, { chest: 1, triceps: 0.6, shoulders: 0.4, abs: 0.3 }],
  [/брусь[а-я]*|брусья/, { triceps: 1, chest: 0.6, shoulders: 0.3 }],
  [/разводк[а-я]*|бабочк[а-я]*|кроссовер[а-я]*/, { chest: 0.9, shoulders: 0.3 }],
  [/присед[а-я]*/, { quads: 1, glutes: 0.8, hamstrings: 0.3, lowerback: 0.3 }],
  [/выпад[а-я]*|болгарск[а-я]*/, { quads: 1, glutes: 0.8, hamstrings: 0.4 }],
  [/разгибани[а-я]* ног|сгибани[а-я]* ног/, { quads: 0.6, hamstrings: 0.6 }],
  [/станов[а-я]*( тяг[а-я]*)?|румынск[а-я]*( тяг[а-я]*)?|мертв[а-я]* тяг[а-я]*/, { hamstrings: 1, glutes: 0.8, lowerback: 1, traps: 0.4, forearms: 0.4 }],
  [/подтягиван[а-я]*|турник[а-я]*/, { lats: 1, biceps: 0.7, forearms: 0.3 }],
  [/тяг[а-я]*|гребл[а-я]*/, { lats: 1, biceps: 0.5, traps: 0.4 }],
  [/бицепс[а-я]*|сгибани[а-я]* рук|молот[а-я]*/, { biceps: 1, forearms: 0.3 }],
  [/трицепс[а-я]*|французск[а-я]*|разгибани[а-я]* рук/, { triceps: 1 }],
  [/махи? гир[а-я]*|свинг[а-я]*/, { glutes: 0.8, hamstrings: 0.8, lowerback: 0.5, shoulders: 0.3 }],
  [/мах[а-я]*|дельт[а-я]*|плеч[а-я]*/, { shoulders: 1 }],
  [/шраг[а-я]*|трапец[а-я]*/, { traps: 1 }],
  [/гиперэкстенз[а-я]*|поясниц[а-я]*/, { lowerback: 1, glutes: 0.5 }],
  [/ягодичн[а-я]*|мостик[а-я]*|мост /, { glutes: 1, hamstrings: 0.4 }],
  [/планк[а-я]*/, { abs: 1, lowerback: 0.3, shoulders: 0.3 }],
  [/пресс[а-я]*|скручиван[а-я]*|кор /, { abs: 1 }],
  [/икр[а-я]*|носк[а-я]*/, { calves: 1 }],
  [/берпи/, { quads: 0.6, chest: 0.5, shoulders: 0.4, abs: 0.4, calves: 0.3 }],
];
const TYPE_MUSCLES = {
  run: { quads: 0.6, hamstrings: 0.5, calves: 0.8, glutes: 0.4 },
  bike: { quads: 0.9, glutes: 0.4, calves: 0.4, hamstrings: 0.3 },
  swim: { lats: 0.8, shoulders: 0.7, chest: 0.4, triceps: 0.3, abs: 0.3 },
  walk: { calves: 0.4, quads: 0.3, glutes: 0.2 },
  yoga: { abs: 0.4, lowerback: 0.4, hamstrings: 0.4, shoulders: 0.2 },
};
const SPORT_MUSCLES = [
  [/футбол|хокке|баскетбол|волейбол/, { quads: 0.7, hamstrings: 0.6, calves: 0.6, glutes: 0.5 }],
  [/теннис|сквош|падел|бадминтон/, { shoulders: 0.5, forearms: 0.5, quads: 0.4, calves: 0.4 }],
  [/бокс|единоборств/, { shoulders: 0.7, triceps: 0.4, abs: 0.4, calves: 0.3 }],
  [/лыж|сноуборд|коньк/, { quads: 0.8, glutes: 0.6, calves: 0.4, abs: 0.3 }],
  [/скалодром/, { forearms: 1, lats: 0.8, biceps: 0.6 }],
];
function dayMuscles(k) {
  if (!done[k]) return null;
  const det = details[k] || {};
  const logged = typeof setsLog !== "undefined" && setsLog[k] ? setsLog[k].map((e) => exInfo(e.ex).name).join(" ") : "";
  const text = ` ${(`${det.note || ""} ${logged}`).toLowerCase().replace(/ё/g, "е")} `;
  const load = {};
  const add = (m) => { for (const id in m) load[id] = Math.max(load[id] || 0, m[id]) + (load[id] ? m[id] * 0.25 : 0); };
  let rest = text, hit = false;
  for (const [re, m] of EX_RULES) {
    const g = new RegExp(re.source, "g");
    if (g.test(rest)) { add(m); hit = true; rest = rest.replace(new RegExp(re.source, "g"), " "); }
  }
  if (!hit && det.type === "other") for (const [re, m] of SPORT_MUSCLES) if (re.test(text)) { add(m); hit = true; break; }
  if (!hit && TYPE_MUSCLES[det.type]) { add(TYPE_MUSCLES[det.type]); hit = true; }
  return hit ? load : {};
}
let muscleDays = 7, muscleSel = null;
function muscleStats(days) {
  const sum = {}, sessions = {}, last = {};
  let unknown = 0;
  for (let i = 0; i < 180; i++) {
    const d = new Date(today); d.setDate(today.getDate() - i);
    const k = keyOf(d);
    const m = dayMuscles(k);
    if (!m) continue;
    if (i < days && !Object.keys(m).length) unknown++;
    for (const id in m) {
      if (!last[id]) last[id] = k;
      if (i < days) { sum[id] = (sum[id] || 0) + m[id]; sessions[id] = (sessions[id] || 0) + 1; }
    }
  }
  return { sum, sessions, last, unknown };
}
const levelOf = (v, days) => { const w = (v || 0) / (days / 7); return w <= 0 ? 0 : w < 1 ? 1 : w < 2.2 ? 2 : 3; };

// Simple anatomical shapes on a 120×240 canvas; left side is mirrored for the right.
function renderMuscles() {
  const st = muscleStats(muscleDays);
  const lv = {};
  Object.keys(MUSCLES).forEach((id) => { lv[id] = levelOf(st.sum[id], muscleDays); });
  drawPhotoMap("map-front", "front", lv, muscleSel);
  drawPhotoMap("map-back", "back", lv, muscleSel);
  document.querySelectorAll("#muscle-seg button").forEach((b) => b.classList.toggle("on", Number(b.dataset.days) === muscleDays));

  const info = document.getElementById("muscle-info");
  if (muscleSel) {
    const n = st.sessions[muscleSel] || 0, l = st.last[muscleSel];
    info.textContent = `${MUSCLES[muscleSel]}: ${n ? `${n} ${plural(n, ["тренировка", "тренировки", "тренировок"])} за ${muscleDays} дней` : `не нагружались ${muscleDays} дней`}${l ? `, последний раз ${l === todayKey ? "сегодня" : shortDate(l)}` : ""}`;
  } else info.textContent = "";

  // neglected groups, readable for people: legs / back / chest / arms / shoulders / core
  const GROUPS = [["ноги", ["quads", "hamstrings", "glutes", "calves"]], ["спина", ["lats", "traps", "lowerback"]], ["грудь", ["chest"]],
    ["руки", ["biceps", "triceps", "forearms"]], ["плечи", ["shoulders"]], ["пресс", ["abs"]]];
  const staleEl = document.getElementById("muscle-stale");
  const anyData = Object.keys(st.last).length;
  if (!anyData) {
    staleEl.textContent = "Пишите упражнения в заметку дня (долгое нажатие на день) или скажите тренеру: «Зал, жим 60, тяга 50, присед 80». Бег, велосипед и плавание учитываются сами.";
    return;
  }
  const stale = GROUPS.map(([name, ids]) => {
    const lastK = ids.map((id) => st.last[id]).filter(Boolean).sort().pop();
    const days = lastK ? Math.round((dateFromKey(todayKey) - dateFromKey(lastK)) / MS_DAY) : null;
    return { name, days };
  }).filter((g) => g.days === null || g.days >= 7).sort((a, b) => (b.days ?? 999) - (a.days ?? 999));
  staleEl.innerHTML = "";
  if (stale.length) {
    const b = document.createElement("b"); b.textContent = "Давно не нагружались: ";
    staleEl.append(b, stale.map((g) => g.days === null ? `${g.name} — еще ни разу` : `${g.name} — ${g.days} ${plural(g.days, ["день", "дня", "дней"])}`).join(", "));
  } else staleEl.textContent = "Все группы мышц получали нагрузку за последнюю неделю.";
  if (st.unknown) staleEl.append(document.createElement("br"), `${st.unknown} ${plural(st.unknown, ["тренировка", "тренировки", "тренировок"])} без упражнений — добавьте их в заметку, чтобы карта была точнее.`);
}
document.getElementById("muscle-seg").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  muscleDays = Number(b.dataset.days); renderMuscles();
});
// tapping a small figure opens it large, with muscle names; tapping a muscle there shows its load
let mzSide = "front", mzName = null;
function muscleLevels() {
  const st = muscleStats(muscleDays), lv = {};
  Object.keys(MUSCLES).forEach((id) => { lv[id] = levelOf(st.sum[id], muscleDays); });
  return { st, lv };
}
function renderMuscleZoom() {
  const { st, lv } = muscleLevels();
  drawPhotoMap("mz-map", mzSide, lv, muscleSel, { labels: true });
  document.querySelectorAll("#mz-seg button").forEach((b) => b.classList.toggle("on", b.dataset.s === mzSide));
  const info = document.getElementById("mz-info");
  if (!muscleSel) { info.textContent = "Нажмите на мышцу, чтобы увидеть нагрузку"; return; }
  const n = st.sessions[muscleSel] || 0, l = st.last[muscleSel];
  const lvName = ["не нагружалась", "слегка", "средне", "сильно"][lv[muscleSel] || 0];
  info.textContent = `${mzName && mzName !== MUSCLES[muscleSel] ? `${mzName} · ` : ""}${MUSCLES[muscleSel]}: ${lvName} — ${n ? `${n} ${plural(n, ["тренировка", "тренировки", "тренировок"])} за ${muscleDays} дней` : `${muscleDays} дней без нагрузки`}${l ? `, последний раз ${l === todayKey ? "сегодня" : shortDate(l)}` : ""}`;
}
function openMuscleZoom(side, m) {
  mzSide = side; muscleSel = m ? m.dataset.m : null; mzName = m ? m.dataset.n : null;
  document.getElementById("muscle-zoom").hidden = false;
  renderMuscleZoom();
}
document.getElementById("mz-map").addEventListener("click", (e) => {
  const m = e.target.closest(".mus");
  if (m && muscleSel === m.dataset.m && mzName === m.dataset.n) { muscleSel = null; mzName = null; }
  else { muscleSel = m ? m.dataset.m : null; mzName = m ? m.dataset.n : null; }
  renderMuscleZoom(); renderMuscles();
});
document.getElementById("mz-seg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { mzSide = b.dataset.s; renderMuscleZoom(); } });
document.getElementById("mz-close").addEventListener("click", () => { document.getElementById("muscle-zoom").hidden = true; });
["map-front", "map-back"].forEach((id) => document.getElementById(id).addEventListener("click", (e) => {
  openMuscleZoom(id === "map-front" ? "front" : "back", e.target.closest(".mus")); renderMuscles();
  try { if (!muscleSel) exGroup = "all"; renderExercises(); } catch {}
}));

// --- dictation into the day note ---
let dictRec = null;
document.getElementById("day-dictate").addEventListener("click", () => {
  const btn = document.getElementById("day-dictate");
  const SRc = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SRc) { showToast("Диктовка работает в Chrome"); return; }
  if (dictRec) { try { dictRec.stop(); } catch {} return; }
  const ta = document.getElementById("day-note");
  const before = ta.value.trim();
  dictRec = new SRc();
  dictRec.lang = SPEECH_LOCALE; dictRec.interimResults = true; dictRec.continuous = false;
  btn.classList.add("on"); btn.querySelector("span").textContent = "Слушаю…";
  dictRec.onresult = (e) => {
    let txt = "";
    for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
    txt = txt.trim();
    ta.value = (before ? `${before}${/[.,]$/.test(before) ? " " : ", "}` : "") + (before ? txt : txt.charAt(0).toUpperCase() + txt.slice(1));
  };
  dictRec.onerror = (e) => { if (e.error === "not-allowed") showToast("Разрешите микрофон для этого сайта"); else if (e.error === "network") showToast("Для диктовки нужен интернет"); };
  dictRec.onend = () => { dictRec = null; btn.classList.remove("on"); btn.querySelector("span").textContent = "Надиктовать"; };
  try { dictRec.start(); } catch { dictRec = null; }
});

// --- digital twin: photo-based projection for 3/6/9/12 months ---
// The photo is kept in this browser's IndexedDB only; nothing is uploaded.
function idbOpen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("sport", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const db = await idbOpen();
  return new Promise((res) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); });
}
async function idbSet(k, v) {
  const db = await idbOpen();
  return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
async function idbDel(k) {
  const db = await idbOpen();
  return new Promise((res) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = res; t.onerror = res; });
}

const LS_TWIN = "sport.twin";
const twinPrefs = Object.assign({ cx: 0.5, cy: 0.55, r: 0.19 }, loadJSON(LS_TWIN, {}));
const saveTwinPrefs = () => localStorage.setItem(LS_TWIN, JSON.stringify(twinPrefs));
const HORIZONS = [0, 3, 6, 9, 12];
let twinBase = null;          // ImageData of the stored photo
let twinScenario = "pace", twinMonths = 6, twinMarking = false;

// Assumptions (shown to the user in the note under the table):
// - observed trend per measurement (linear fit, last 120 days), capped to safe weekly rates;
// - effect fades over time (people plateau): effective weeks = 16·(1 − e^(−t/16)), capped total change;
// - one extra session ≈ 350 kcal/week ≈ 0.045 kg/week without changing food;
//   circumferences follow weight change with typical ratios.
const EXTRA_KG_PER_WEEK = 0.045;
const CM_PER_KG = { waist: 0.8, hips: 0.6, chest: 0.4, thigh: 0.35, biceps: 0.1 };

function paceNow() {
  let n = 0;
  for (let i = 0; i < 56; i++) { const d = new Date(today); d.setDate(today.getDate() - i); if (done[keyOf(d)]) n++; }
  return n / 8;
}
function metricSeries(m) {
  return body.filter((e) => e[m] != null).sort((a, b) => a.date.localeCompare(b.date));
}
function metricTrend(m) {
  const cutoff = new Date(today); cutoff.setDate(today.getDate() - 120);
  const pts = metricSeries(m).filter((e) => dateFromKey(e.date) >= cutoff);
  if (pts.length < 2) return { slope: 0, ok: false };
  const xs = pts.map((p) => (dateFromKey(p.date) - dateFromKey(pts[0].date)) / (7 * MS_DAY));
  if (xs[xs.length - 1] < 2) return { slope: 0, ok: false };
  const ys = pts.map((p) => p[m]);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return { slope: den ? num / den : 0, ok: true };
}
function projectMetric(m, months, plus) {
  const series = metricSeries(m);
  if (!series.length) return null;
  const cur = series[series.length - 1][m];
  if (!months) return cur;
  const weeks = months * 4.345;
  const tEff = 16 * (1 - Math.exp(-weeks / 16)); // progress slows down: most of the change comes in the first months
  let slope = metricTrend(m).slope;
  const cap = (m === "weight" ? 0.007 : 0.006) * cur;
  slope = Math.max(-cap, Math.min(cap, slope));
  let d = slope * tEff;
  if (plus) {
    const extraKg = -EXTRA_KG_PER_WEEK * tEff;
    if (m === "weight") d += extraKg;                     // extraKg is negative: lighter
    else if (m === "biceps") d -= extraKg * CM_PER_KG.biceps; // arms: slight growth from extra training
    else d += extraKg * (CM_PER_KG[m] || 0);              // waist, hips, chest, thigh: slimmer
  }
  const maxShare = m === "weight" ? 0.12 : m === "biceps" ? 0.08 : 0.1; // never project more than this total change
  d = Math.max(-maxShare * cur, Math.min(maxShare * cur, d));
  return Math.round((cur + d) * 10) / 10;
}
function waistFactor(months, plus) {
  const w0 = projectMetric("waist", 0), w1 = projectMetric("waist", months, plus);
  if (w0 && w1) return w1 / w0;
  const k0 = projectMetric("weight", 0), k1 = projectMetric("weight", months, plus);
  if (k0 && k1) return (90 + (k1 - k0) * CM_PER_KG.waist) / 90;
  return 1;
}

function warpTwin(factor) {
  const cv = document.getElementById("twin-canvas");
  const W = twinBase.width, H = twinBase.height;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  if (Math.abs(factor - 1) < 0.002) { ctx.putImageData(twinBase, 0, 0); return; }
  const src = twinBase.data, out = ctx.createImageData(W, H), dst = out.data;
  const cx = twinPrefs.cx * W, cy = twinPrefs.cy * H, R = twinPrefs.r * W, sig = 0.15 * H;
  for (let y = 0; y < H; y++) {
    const g = Math.exp(-(((y - cy) / sig) ** 2));
    const row = y * W * 4;
    if (g < 0.01) { dst.set(src.subarray(row, row + W * 4), row); continue; }
    for (let x = 0; x < W; x++) {
      const dx = x - cx;
      const h = Math.exp(-((dx / (R * 1.7)) ** 4));
      const se = 1 + (factor - 1) * g * h;
      let sx = cx + dx / se;
      if (sx < 0) sx = 0; else if (sx > W - 1.001) sx = W - 1.001;
      const x0 = sx | 0, t = sx - x0, i0 = row + x0 * 4, i1 = i0 + 4, o = row + x * 4;
      dst[o] = src[i0] + (src[i1] - src[i0]) * t;
      dst[o + 1] = src[i0 + 1] + (src[i1 + 1] - src[i0 + 1]) * t;
      dst[o + 2] = src[i0 + 2] + (src[i1 + 2] - src[i0 + 2]) * t;
      dst[o + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
}

function placeGuide() {
  const g = document.getElementById("twin-guide"), cv = document.getElementById("twin-canvas"), st = document.getElementById("twin-stage");
  if (!twinMarking) { g.hidden = true; return; }
  const cr = cv.getBoundingClientRect(), sr = st.getBoundingClientRect();
  const left = cr.left - sr.left + (twinPrefs.cx - twinPrefs.r) * cr.width;
  g.style.left = `${left}px`;
  g.style.width = `${twinPrefs.r * 2 * cr.width}px`;
  g.style.top = `${cr.top - sr.top + twinPrefs.cy * cr.height}px`;
  g.hidden = false;
}

function renderTwin() {
  const has = !!twinBase;
  document.getElementById("twin-empty").hidden = has;
  document.getElementById("twin-body").hidden = !has;
  document.getElementById("twin-photo-btn").hidden = !has;
  if (!has) return;
  const plus = twinScenario === "plus";
  document.querySelectorAll("#twin-scn button").forEach((b) => b.classList.toggle("on", b.dataset.s === twinScenario));
  const hz = document.getElementById("twin-horizons");
  hz.innerHTML = "";
  HORIZONS.forEach((m) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (m === twinMonths ? " on" : "");
    b.textContent = m ? `${m} мес` : "Сейчас";
    b.addEventListener("click", () => { twinMonths = m; renderTwin(); });
    hz.appendChild(b);
  });
  const hasData = METRICS.some((m) => projectMetric(m.id, 0) != null);
  warpTwin(twinMarking || !hasData ? 1 : waistFactor(twinMonths, plus));
  const pace = paceNow();
  const paceTxt = fmt1(Math.round(pace * 10) / 10);
  const plusTxt = fmt1(Math.round((pace + 1) * 10) / 10);
  document.getElementById("twin-badge").textContent = twinMarking ? "Разметка талии"
    : twinMonths ? `Через ${twinMonths} мес · ${plus ? `${plusTxt} трен./нед` : `${paceTxt} трен./нед`}` : "Сейчас";

  const tbl = document.getElementById("twin-table");
  tbl.innerHTML = "";
  const cell = (cls, text, sub, good) => {
    const d = document.createElement("div"); d.className = cls; d.textContent = text;
    if (sub) { const s = document.createElement("span"); s.className = "d" + (good ? " good" : ""); s.textContent = sub; d.appendChild(s); }
    tbl.appendChild(d);
  };
  const h = twinMonths || 6;
  cell("h n", ""); cell("h", "Сейчас"); cell("h", `${h} мес, темп`); cell("h", `${h} мес, +1`);
  let rows = 0;
  METRICS.forEach((m) => {
    const c = projectMetric(m.id, 0);
    if (c == null) return;
    rows++;
    const a = projectMetric(m.id, h, false), b = projectMetric(m.id, h, true);
    const dl = (v) => { const d = Math.round((v - c) * 10) / 10; return d ? `${d > 0 ? "+" : "−"}${fmt1(Math.abs(d))}` : "без изм."; };
    const better = (v) => (m.id === "biceps" || m.id === "chest" ? v > c : v < c);
    cell("n", `${m.name}, ${m.unit}`);
    cell("v", fmt1(c));
    cell("v" + (!plus && twinMonths ? " sel" : ""), fmt1(a), dl(a), better(a));
    cell("v" + (plus && twinMonths ? " sel" : ""), fmt1(b), dl(b), better(b));
  });
  cell("n", "Тренировок в неделю"); cell("v", paceTxt); cell("v", paceTxt); cell("v", plusTxt);
  if (!rows) { const e = document.createElement("div"); e.className = "empty"; e.textContent = "Запишите вес или талию в «Замерах», чтобы построить прогноз"; tbl.prepend(e); }

  const anyTrend = METRICS.some((m) => metricTrend(m.id).ok);
  document.getElementById("twin-note").textContent =
    `Оценка по вашим замерам за последние 4 месяца и среднему темпу ${paceTxt} трен./нед. ` +
    `Дополнительная тренировка — около 350 ккал в неделю без изменения питания. Со временем изменения замедляются, это учтено. ` +
    (anyTrend ? "" : "Замеров пока мало: записывайте вес и талию раз в неделю, и прогноз станет точнее. ") +
    "Фигура на фото изменена схематично по прогнозу талии; это не медицинский прогноз.";
  document.getElementById("twin-mark").textContent = twinMarking ? "Готово" : "Указать талию на фото";
  document.getElementById("twin-stage").classList.toggle("marking", twinMarking);
  document.getElementById("twin-adjust").hidden = !twinMarking;
  document.getElementById("twin-width").value = twinPrefs.r;
  requestAnimationFrame(placeGuide);
}

async function loadTwinPhoto(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, 900 / img.naturalHeight, 700 / img.naturalWidth);
    const W = Math.round(img.naturalWidth * scale), H = Math.round(img.naturalHeight * scale);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0, W, H);
    twinBase = x.getImageData(0, 0, W, H);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
document.getElementById("twin-upload").addEventListener("click", () => document.getElementById("twin-file").click());
document.getElementById("twin-photo-btn").addEventListener("click", () => document.getElementById("twin-file").click());
document.getElementById("twin-file").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const c = await loadTwinPhoto(f);
    const small = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
    await idbSet("twinPhoto", small);
    Object.assign(twinPrefs, { cx: 0.5, cy: 0.55, r: 0.19 }); saveTwinPrefs();
    twinMarking = true; twinMonths = 6;
    renderTwin();
    showToast("Фото сохранено на телефоне. Отметьте талию касанием");
  } catch { showToast("Не получилось открыть фото"); }
});
document.getElementById("twin-canvas").addEventListener("click", (e) => {
  if (!twinMarking) return;
  const r = e.currentTarget.getBoundingClientRect();
  twinPrefs.cx = Math.min(0.95, Math.max(0.05, (e.clientX - r.left) / r.width));
  twinPrefs.cy = Math.min(0.95, Math.max(0.05, (e.clientY - r.top) / r.height));
  saveTwinPrefs(); placeGuide();
});
document.getElementById("twin-width").addEventListener("input", (e) => { twinPrefs.r = Number(e.target.value); saveTwinPrefs(); placeGuide(); });
document.getElementById("twin-mark").addEventListener("click", () => { twinMarking = !twinMarking; renderTwin(); });
document.getElementById("twin-scn").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  twinScenario = b.dataset.s; if (!twinMonths) twinMonths = 6; renderTwin();
});
document.getElementById("twin-remove").addEventListener("click", async () => {
  if (!confirm("Удалить фото двойника с этого телефона?")) return;
  await idbDel("twinPhoto"); twinBase = null; twinMarking = false; renderTwin();
  showToast("Фото удалено");
});
window.addEventListener("resize", () => requestAnimationFrame(placeGuide));
(async () => {
  try { const b = await idbGet("twinPhoto"); if (b) await loadTwinPhoto(b); } catch {}
  renderTwin();
})();

// --- background setting ---
function applyBg(value) { document.body.style.background = value || ""; }
let currentBg = localStorage.getItem(LS_BG) || "";
if (currentBg === "#10131A") { currentBg = ""; localStorage.removeItem(LS_BG); } // old explicit default → same graphite, stored as default
applyBg(currentBg);

// --- streaks ---
function longestRun(keys) {
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    const d = dateFromKey(k);
    run = prev && Math.round((d - prev) / MS_DAY) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}
function computeStreaks() {
  let current = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!done[keyOf(cursor)]) cursor.setDate(cursor.getDate() - 1);
  while (done[keyOf(cursor)]) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { current, best: Math.max(longestRun(doneKeys()), current) };
}

// --- achievements ---
function stats() {
  const keys = doneKeys();
  const perMonth = {}, perWeek = {};
  for (const k of keys) {
    perMonth[k.slice(0, 7)] = (perMonth[k.slice(0, 7)] || 0) + 1;
    const w = keyOf(mondayOf(dateFromKey(k)));
    perWeek[w] = (perWeek[w] || 0) + 1;
  }
  const perYear = {};
  for (const k of keys) perYear[k.slice(0, 4)] = (perYear[k.slice(0, 4)] || 0) + 1;
  return {
    total: keys.length,
    best: computeStreaks().best,
    monthGoalHit: Object.values(perMonth).some((n) => n >= monthlyGoal),
    weekGoalHit: Object.values(perWeek).some((n) => n >= weeklyGoal),
    yearGoalHit: Object.values(perYear).some((n) => n >= yearlyGoal),
  };
}
const ACHIEVEMENTS = [
  { id: "t1", mark: "1", name: "Первая тренировка", test: (s) => s.total >= 1 },
  { id: "t10", mark: "10", name: "10 тренировок", test: (s) => s.total >= 10 },
  { id: "t25", mark: "25", name: "25 тренировок", test: (s) => s.total >= 25 },
  { id: "t50", mark: "50", name: "50 тренировок", test: (s) => s.total >= 50 },
  { id: "t100", mark: "100", name: "100 тренировок", test: (s) => s.total >= 100 },
  { id: "t250", mark: "250", name: "250 тренировок", test: (s) => s.total >= 250 },
  { id: "s3", mark: "3д", name: "3 дня подряд", test: (s) => s.best >= 3 },
  { id: "s7", mark: "7д", name: "Неделя подряд", test: (s) => s.best >= 7 },
  { id: "s14", mark: "14д", name: "2 недели подряд", test: (s) => s.best >= 14 },
  { id: "s30", mark: "30д", name: "Месяц подряд", test: (s) => s.best >= 30 },
  { id: "gw", mark: "Н", name: "Цель недели", test: (s) => s.weekGoalHit },
  { id: "gm", mark: "М", name: "Цель месяца", test: (s) => s.monthGoalHit },
  { id: "gy", mark: "Г", name: "Цель года", test: (s) => s.yearGoalHit },
];
const unlockedIds = () => {
  const s = stats();
  return new Set(ACHIEVEMENTS.filter((a) => a.test(s)).map((a) => a.id));
};

// --- toast with undo ---
let toastTimer = null, undoFn = null;
function showToast(text, undo) {
  if (window.voiceOpen) { window.voiceUndo = undo || window.voiceUndo || null; return; } // the coach sheet shows its own undo
  document.getElementById("toast-text").textContent = text;
  undoFn = undo || null;
  document.getElementById("toast-undo").hidden = !undo;
  document.getElementById("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 4500);
}
function hideToast() {
  document.getElementById("toast").hidden = true;
  undoFn = null;
}
document.getElementById("toast-undo").addEventListener("click", () => {
  const fn = undoFn;
  hideToast();
  if (fn) fn();
});

function shortDate(k) {
  const d = dateFromKey(k);
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

function setDay(k, value, { quiet = false, extraUndo = null } = {}) {
  // a workout can't be done in the future: marking a coming day means it was done today
  if (value && k > keyOf(new Date())) {
    const from = k;
    k = typeof pullToToday === "function" ? pullToToday(k) : keyOf(new Date());
    if (done[k]) { render(); showToast("Записано на сегодня как дополнительная тренировка. План сдвинулся на одну тренировку вперёд"); return; }
    if (!quiet) { done[k] = true; saveDone(done); render(); showToast((from === addDaysKey(keyOf(new Date()), 1) ? "Записано на сегодня, а не на завтра" : "Записано на сегодня, а не на будущий день"), () => { delete done[k]; saveDone(done); render(); }); return; }
  }
  const before = unlockedIds();
  const was = !!done[k];
  if (value) done[k] = true; else delete done[k];
  saveDone(done);
  render();
  if (quiet) return;
  const fresh = [...unlockedIds()].filter((id) => !before.has(id));
  const undo = () => { if (was) done[k] = true; else delete done[k]; if (extraUndo) extraUndo(); saveDone(done); render(); };
  if (fresh.length) {
    const a = ACHIEVEMENTS.find((x) => x.id === fresh[fresh.length - 1]);
    showToast(`Новое достижение: ${a.name}`, undo);
  } else {
    const label = k === todayKey ? "Сегодня" : shortDate(k);
    showToast(value ? `${label}: отмечено` : `${label}: отметка снята`, undo);
  }
}

// --- rings ---
const RING_CIRCUMFERENCE = 2 * Math.PI * 42;
function setRing(id, percent) {
  const ring = document.getElementById(id);
  if (!ring) return;
  const clamped = Math.max(0, Math.min(100, percent));
  ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped / 100));
}

// --- render pieces ---
// weekly goal counter in Settings
function renderWeek() {
  const mon = mondayOf(today);
  let count = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); if (done[keyOf(d)]) count++; }
  document.getElementById("week-goal-count").textContent = `${count}/${weeklyGoal}`;
  document.getElementById("week-goal-value").textContent = weeklyGoal;
  document.getElementById("week-goal-dec").disabled = weeklyGoal <= 1;
  document.getElementById("week-goal-inc").disabled = weeklyGoal >= 7;
}

function renderSummary(total) {
  const monthName = new Intl.DateTimeFormat(LOCALE, { month: "long" }).format(new Date(viewYear, viewMonth, 1));
  document.getElementById("summary-title").textContent = `Итоги: ${monthName}`;
  const prefix = key(viewYear, viewMonth, 1).slice(0, 8);
  const keys = doneKeys().filter((k) => k.startsWith(prefix));
  document.getElementById("sum-total").textContent = keys.length;

  const pm = new Date(viewYear, viewMonth - 1, 1);
  const prevPrefix = key(pm.getFullYear(), pm.getMonth(), 1).slice(0, 8);
  const prevCount = doneKeys().filter((k) => k.startsWith(prevPrefix)).length;
  const diff = keys.length - prevCount;
  const sub = document.getElementById("sum-delta");
  sub.textContent = diff > 0 ? `+${diff} к прошлому месяцу` : diff < 0 ? `${diff} к прошлому месяцу` : "как в прошлом месяце";
  sub.classList.toggle("up", diff > 0);

  const byDow = new Array(7).fill(0);
  keys.forEach((k) => byDow[dowOf(dateFromKey(k))]++);
  const max = Math.max(...byDow);
  const leaders = byDow.filter((n) => n === max).length;
  document.getElementById("sum-dow").textContent = max >= 2 && leaders === 1 ? DOW_LONG[byDow.indexOf(max)] : "—";

  if (keys.length >= 2) {
    const first = dateFromKey(keys[0]), last = dateFromKey(keys[keys.length - 1]);
    const avg = Math.round((last - first) / MS_DAY) / (keys.length - 1);
    const v = Math.round(avg * 10) / 10;
    document.getElementById("sum-gap").textContent = `${fmt1(v)} ${Number.isInteger(v) ? plural(v, ["день", "дня", "дней"]) : "дня"}`;
  } else {
    document.getElementById("sum-gap").textContent = "—";
  }
  const run = longestRun(keys);
  document.getElementById("sum-streak").textContent = `${run} ${plural(run, ["день", "дня", "дней"])}`;
}

function renderHeatmap() {
  const y = viewYear;
  const jan1 = new Date(y, 0, 1);
  const offset = dowOf(jan1);
  const days = Math.round((new Date(y + 1, 0, 1) - jan1) / MS_DAY);
  const cols = Math.ceil((offset + days) / 7);
  const heat = document.getElementById("heatmap");
  const months = document.getElementById("heat-months");
  heat.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  months.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  heat.innerHTML = "";
  months.innerHTML = "";

  let count = 0;
  for (let i = 0; i < offset; i++) {
    const c = document.createElement("div");
    c.className = "heat-cell blank";
    heat.appendChild(c);
  }
  const monthCol = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(y, 0, 1 + i);
    const k = keyOf(d);
    const col = Math.floor((offset + i) / 7);
    if (d.getDate() === 1) monthCol.push([d.getMonth(), col]);
    const c = document.createElement("div");
    c.className = "heat-cell" + (done[k] ? " done" : "") + (k === todayKey ? " today" : "") + (d > today ? " future" : "");
    if (done[k]) count++;
    c.title = `${shortDate(k)}${done[k] ? " — тренировка" : ""}`;
    c.addEventListener("click", () => {
      goToMonth(d.getFullYear(), d.getMonth());
      document.getElementById("month-nav").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    heat.appendChild(c);
  }
  monthCol.forEach(([m, col]) => {
    const s = document.createElement("span");
    s.textContent = MONTH_SHORT[m];
    s.style.gridColumn = `${col + 1} / span 4`;
    s.style.gridRow = "1";
    months.appendChild(s);
  });
  document.getElementById("heat-title").textContent = `${y} год`;
  document.getElementById("heat-meta").textContent = `${count} ${plural(count, ["тренировка", "тренировки", "тренировок"])}`;
}

function renderBadges() {
  const got = unlockedIds();
  const wrap = document.getElementById("badges");
  wrap.innerHTML = "";
  ACHIEVEMENTS.forEach((a) => {
    const el = document.createElement("div");
    el.className = "badge" + (got.has(a.id) ? " got" : "");
    el.setAttribute("aria-label", `${a.name}${got.has(a.id) ? ", получено" : ", ещё не получено"}`);
    const mark = document.createElement("div");
    mark.className = "badge-mark";
    mark.textContent = a.mark;
    const name = document.createElement("div");
    name.className = "badge-name";
    name.textContent = a.name;
    el.append(mark, name);
    wrap.appendChild(el);
  });
  document.getElementById("ach-meta").textContent = `${got.size} из ${ACHIEVEMENTS.length}`;
}

function render() {
  const total = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();

  let doneThisMonth = 0;
  for (let d = 1; d <= total; d++) if (done[key(viewYear, viewMonth, d)]) doneThisMonth++;
  const percentMonth = Math.round((doneThisMonth / monthlyGoal) * 100);

  let doneThisYear = 0;
  const yearPrefix = viewYear + "-";
  for (const k in done) if (done[k] && k.startsWith(yearPrefix)) doneThisYear++;
  const percentYear = Math.round((doneThisYear / yearlyGoal) * 100);

  document.getElementById("month-percent").textContent = percentMonth + "%";
  document.getElementById("year-percent").textContent = percentYear + "%";
  setRing("month-ring", percentMonth);
  setRing("year-ring", percentYear);
  const monthLabel = new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric" }).format(new Date(viewYear, viewMonth, 1)).replace(/\s*г\.?$/, "");
  document.getElementById("month-title").textContent = monthLabel;
  document.getElementById("month-picker").value = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
  document.getElementById("month-count").textContent = `${doneThisMonth}/${monthlyGoal}`;
  document.getElementById("month-goal-value").textContent = monthlyGoal;
  document.getElementById("year-goal-value").textContent = yearlyGoal;
  document.getElementById("year-count").textContent = `${doneThisYear}/${yearlyGoal}`;
  document.getElementById("month-goal-dec").disabled = monthlyGoal <= 1;
  document.getElementById("month-goal-inc").disabled = monthlyGoal >= total;
  document.getElementById("year-goal-dec").disabled = yearlyGoal <= 1;

  const streaks = computeStreaks();
  document.getElementById("streak-current").textContent = streaks.current;
  document.getElementById("streak-best").textContent = streaks.best;
  document.getElementById("today-btn").hidden = isCurrentMonth;

  const dowRow = document.getElementById("dow-row");
  dowRow.innerHTML = "";
  DOW.forEach((d, i) => {
    const span = document.createElement("span");
    span.textContent = d;
    if (i >= 5) span.className = "weekend";
    dowRow.appendChild(span);
  });

  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  for (let i = 0; i < firstDow; i++) {
    const cell = document.createElement("div");
    cell.className = "cell blank";
    grid.appendChild(cell);
  }
  for (let d = 1; d <= total; d++) {
    const weekday = (firstDow + d - 1) % 7;
    const isWeekend = weekday >= 5;
    const k = key(viewYear, viewMonth, d);
    const isDone = !!done[k];
    const isToday = isCurrentMonth && d === today.getDate();

    const cell = document.createElement("div");
    cell.className = "cell";
    const btn = document.createElement("button");
    btn.className = "day" + (isWeekend ? " weekend" : "") + (isDone ? " done" : "") + (isToday ? " today" : "");
    const numSpan = document.createElement("span");
    numSpan.className = "day-num";
    numSpan.textContent = d;
    btn.appendChild(numSpan);
    const det = details[k];
    if (isDone && det && det.type) {
      const dot = document.createElement("span");
      dot.className = "type-dot";
      dot.style.background = TYPE_BY_ID[det.type]?.color || "";
      btn.appendChild(dot);
    }
    if (det && det.note) btn.classList.add("has-note");
    btn.setAttribute("aria-label", `День ${d}` + (isWeekend ? ", выходной" : "") + (isToday ? ", сегодня" : "") + (isDone ? ", выполнено" : ", не выполнено") + (det?.type ? `, ${TYPE_BY_ID[det.type]?.name || ""}` : "") + (det?.note ? ", есть заметка" : ""));
    try { if (!isDone && k >= todayKey && isPlanDay(k)) { btn.classList.add("planned"); btn.setAttribute("aria-label", btn.getAttribute("aria-label") + ", по плану"); } } catch {}
    try { fastDecorate(btn, k); } catch {}
    attachDayPress(btn, k);
    cell.appendChild(btn);
    grid.appendChild(cell);
  }

  renderWeek();
  renderSummary(total);
  renderTypeBreakdown();
  try { renderMuscles(); } catch {}
  try { renderExercises(); } catch {}
  try { renderPlan(); } catch {}
  try { renderDash(); } catch {}
  renderWeeksChart();
  renderBody();
  try { renderTwin(); } catch {}
  renderHeatmap();
  renderBadges();
  try { renderFast(); } catch {}
}

function goToMonth(y, m) {
  viewYear = y;
  viewMonth = m;
  render();
}

document.getElementById("prev-month").addEventListener("click", () => {
  let m = viewMonth - 1, y = viewYear;
  if (m < 0) { m = 11; y--; }
  goToMonth(y, m);
});
document.getElementById("next-month").addEventListener("click", () => {
  let m = viewMonth + 1, y = viewYear;
  if (m > 11) { m = 0; y++; }
  goToMonth(y, m);
});
document.getElementById("today-btn").addEventListener("click", () => goToMonth(today.getFullYear(), today.getMonth()));

const monthPicker = document.getElementById("month-picker");
document.getElementById("month-title").addEventListener("click", () => {
  if (typeof monthPicker.showPicker === "function") {
    try { monthPicker.showPicker(); return; } catch {}
  }
  monthPicker.focus();
});
monthPicker.addEventListener("change", (e) => {
  const [y, m] = e.target.value.split("-").map(Number);
  if (y && m) goToMonth(y, m - 1);
});

document.getElementById("month-goal-dec").addEventListener("click", () => { monthlyGoal = Math.max(1, monthlyGoal - 1); localStorage.setItem(LS_MONTH_GOAL, monthlyGoal); render(); });
document.getElementById("month-goal-inc").addEventListener("click", () => { monthlyGoal += 1; localStorage.setItem(LS_MONTH_GOAL, monthlyGoal); render(); });
document.getElementById("year-goal-dec").addEventListener("click", () => { yearlyGoal = Math.max(1, yearlyGoal - 1); localStorage.setItem(LS_YEAR_GOAL, yearlyGoal); render(); });
document.getElementById("year-goal-inc").addEventListener("click", () => { yearlyGoal += 1; localStorage.setItem(LS_YEAR_GOAL, yearlyGoal); render(); });
document.getElementById("week-goal-dec").addEventListener("click", () => { weeklyGoal = Math.max(1, weeklyGoal - 1); localStorage.setItem(LS_WEEK_GOAL, weeklyGoal); render(); });
document.getElementById("week-goal-inc").addEventListener("click", () => { weeklyGoal = Math.min(7, weeklyGoal + 1); localStorage.setItem(LS_WEEK_GOAL, weeklyGoal); render(); });

// --- settings panel ---
const backdrop = document.getElementById("settings-backdrop");
function markSelectedSwatch() {
  document.querySelectorAll(".swatch").forEach((el) => el.classList.toggle("selected", el.dataset.value === currentBg));
}
markSelectedSwatch();
document.getElementById("open-settings").addEventListener("click", () => { hideToast(); backdrop.hidden = false; });
document.getElementById("close-settings").addEventListener("click", () => { backdrop.hidden = true; });
backdrop.addEventListener("click", (e) => { if (e.target === backdrop) backdrop.hidden = true; });
document.getElementById("bg-swatches").addEventListener("click", (e) => {
  const el = e.target.closest(".swatch");
  if (!el) return;
  currentBg = el.dataset.value;
  localStorage.setItem(LS_BG, currentBg);
  applyBg(currentBg);
  markSelectedSwatch();
});
document.getElementById("bg-custom").addEventListener("input", (e) => {
  currentBg = e.target.value;
  localStorage.setItem(LS_BG, currentBg);
  applyBg(currentBg);
  markSelectedSwatch();
});

render();

// --- "Отметить сегодня" shortcut from the home-screen icon (long press) ---
const params = new URLSearchParams(location.search);
if (params.get("open") === "timer") {
  history.replaceState(null, "", location.pathname);
  openTimer();
}
if (params.get("mark") === "today") {
  history.replaceState(null, "", location.pathname);
  if (done[todayKey]) showToast("Сегодня уже отмечено");
  else setDay(todayKey, true);
}

// --- automatic updates ---
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      reg.update().catch(() => {});
      setInterval(() => reg.update().catch(() => {}), 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });
    }).catch(() => {});
    let reloaded = false;
    const hadController = !!navigator.serviceWorker.controller; // false on the very first install: no reload then
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded || !hadController) return;
      reloaded = true;
      window.location.reload();
    });
  });
}
