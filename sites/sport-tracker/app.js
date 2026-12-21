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

// --- background setting ---
function applyBg(value) { document.body.style.background = value || ""; }
let currentBg = localStorage.getItem(LS_BG) || "";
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

function setDay(k, value, { quiet = false } = {}) {
  const before = unlockedIds();
  const was = !!done[k];
  if (value) done[k] = true; else delete done[k];
  saveDone(done);
  render();
  if (quiet) return;
  const fresh = [...unlockedIds()].filter((id) => !before.has(id));
  const undo = () => { if (was) done[k] = true; else delete done[k]; saveDone(done); render(); };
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
function renderWeek() {
  const mon = mondayOf(today);
  const wrap = document.getElementById("week-days");
  wrap.innerHTML = "";
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(mon); d.setDate(mon.getDate() + i);
    const k = keyOf(d);
    const isDone = !!done[k];
    if (isDone) count++;
    const cell = document.createElement("div");
    cell.className = "week-day" + (d > today && k !== todayKey ? " future" : "");
    const dot = document.createElement("div");
    dot.className = "week-dot" + (isDone ? " done" : "") + (k === todayKey ? " today" : "");
    const lbl = document.createElement("span");
    lbl.textContent = DOW[i];
    cell.append(dot, lbl);
    wrap.appendChild(cell);
  }
  const meta = document.getElementById("week-count");
  meta.textContent = count >= weeklyGoal ? `${count} из ${weeklyGoal} · цель выполнена` : `${count} из ${weeklyGoal}`;
  meta.classList.toggle("met", count >= weeklyGoal);
  document.getElementById("week-goal-count").textContent = `${count}/${weeklyGoal}`;
  document.getElementById("week-goal-value").textContent = weeklyGoal;
  document.getElementById("week-goal-dec").disabled = weeklyGoal <= 1;
  document.getElementById("week-goal-inc").disabled = weeklyGoal >= 7;
}

function renderSummary(total) {
  const monthName = new Intl.DateTimeFormat("ru-RU", { month: "long" }).format(new Date(viewYear, viewMonth, 1));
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
    document.getElementById("sum-gap").textContent = `${String(v).replace(".", ",")} ${Number.isInteger(v) ? plural(v, ["день", "дня", "дней"]) : "дня"}`;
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
  const monthLabel = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(new Date(viewYear, viewMonth, 1));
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
    btn.setAttribute("aria-label", `День ${d}` + (isWeekend ? ", выходной" : "") + (isToday ? ", сегодня" : "") + (isDone ? ", выполнено" : ", не выполнено"));
    btn.addEventListener("click", () => setDay(k, !done[k]));
    cell.appendChild(btn);
    grid.appendChild(cell);
  }

  renderWeek();
  renderSummary(total);
  renderHeatmap();
  renderBadges();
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
document.getElementById("open-settings").addEventListener("click", () => { backdrop.hidden = false; });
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
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  });
}
