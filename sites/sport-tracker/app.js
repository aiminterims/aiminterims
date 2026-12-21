// All data stays on this device (localStorage). No account, no server, no Claude needed to run this.
const LS_DONE = "sport.done";
const LS_MONTH_GOAL = "sport.monthlyGoal";
const LS_YEAR_GOAL = "sport.yearlyGoal";
const LS_BG = "sport.bgColor";
const DOW = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function loadDone() {
  try { return JSON.parse(localStorage.getItem(LS_DONE)) || {}; } catch { return {}; }
}
function saveDone(done) { localStorage.setItem(LS_DONE, JSON.stringify(done)); }
function loadNum(key, fallback) {
  const v = Number(localStorage.getItem(key));
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

let done = loadDone();
let monthlyGoal = loadNum(LS_MONTH_GOAL, 20);
let yearlyGoal = loadNum(LS_YEAR_GOAL, 150);

const today = new Date();
let viewYear = today.getFullYear();
let viewMonth = today.getMonth(); // 0-based

const key = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// --- background setting ---
function applyBg(value) {
  document.body.style.background = value || "";
}
function loadBg() {
  const v = localStorage.getItem(LS_BG) || "";
  applyBg(v);
  return v;
}
let currentBg = loadBg();

function dateFromKey(k) {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function computeStreaks(doneMap) {
  const MS_DAY = 86400000;
  let current = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!doneMap[key(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (doneMap[key(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const doneDays = Object.keys(doneMap).filter((k) => doneMap[k]).sort();
  let best = 0, run = 0, prev = null;
  for (const k of doneDays) {
    const d = dateFromKey(k);
    run = prev && Math.round((d - prev) / MS_DAY) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return { current, best: Math.max(best, current) };
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 42;
function setRing(id, percent) {
  const ring = document.getElementById(id);
  if (!ring) return;
  const clamped = Math.max(0, Math.min(100, percent));
  ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped / 100));
}

function render() {
  const total = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Monday = 0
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

  const streaks = computeStreaks(done);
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
    btn.setAttribute(
      "aria-label",
      `День ${d}` + (isWeekend ? ", выходной" : "") + (isToday ? ", сегодня" : "") + (isDone ? ", выполнено" : ", не выполнено")
    );
    btn.addEventListener("click", () => {
      done[k] = !done[k];
      if (!done[k]) delete done[k];
      saveDone(done);
      render();
    });
    cell.appendChild(btn);
    grid.appendChild(cell);
  }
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
document.getElementById("today-btn").addEventListener("click", () => {
  goToMonth(today.getFullYear(), today.getMonth());
});

// Tapping the month title opens the native month/year picker (overlaid input[type=month]).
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

document.getElementById("month-goal-dec").addEventListener("click", () => {
  monthlyGoal = Math.max(1, monthlyGoal - 1);
  localStorage.setItem(LS_MONTH_GOAL, monthlyGoal);
  render();
});
document.getElementById("month-goal-inc").addEventListener("click", () => {
  monthlyGoal = monthlyGoal + 1;
  localStorage.setItem(LS_MONTH_GOAL, monthlyGoal);
  render();
});
document.getElementById("year-goal-dec").addEventListener("click", () => {
  yearlyGoal = Math.max(1, yearlyGoal - 1);
  localStorage.setItem(LS_YEAR_GOAL, yearlyGoal);
  render();
});
document.getElementById("year-goal-inc").addEventListener("click", () => {
  yearlyGoal = yearlyGoal + 1;
  localStorage.setItem(LS_YEAR_GOAL, yearlyGoal);
  render();
});

// --- settings panel ---
const backdrop = document.getElementById("settings-backdrop");
const customColorInput = document.getElementById("bg-custom");

function markSelectedSwatch() {
  document.querySelectorAll(".swatch").forEach((el) => {
    el.classList.toggle("selected", el.dataset.value === currentBg);
  });
}
markSelectedSwatch();

document.getElementById("open-settings").addEventListener("click", () => {
  backdrop.hidden = false;
});
document.getElementById("close-settings").addEventListener("click", () => {
  backdrop.hidden = true;
});
backdrop.addEventListener("click", (e) => {
  if (e.target === backdrop) backdrop.hidden = true;
});
document.getElementById("bg-swatches").addEventListener("click", (e) => {
  const el = e.target.closest(".swatch");
  if (!el) return;
  currentBg = el.dataset.value;
  localStorage.setItem(LS_BG, currentBg);
  applyBg(currentBg);
  markSelectedSwatch();
});
customColorInput.addEventListener("input", (e) => {
  currentBg = e.target.value;
  localStorage.setItem(LS_BG, currentBg);
  applyBg(currentBg);
  markSelectedSwatch();
});

render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      // Force an immediate check for a new sw.js every time the app is opened
      // or brought back to the foreground — this bypasses the browser's normal
      // once-a-day throttle on checking for service worker updates.
      reg.update().catch(() => {});
      setInterval(() => reg.update().catch(() => {}), 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });
    }).catch(() => {});

    // When the new service worker takes control (after skipWaiting), reload
    // once so the page itself picks up the new HTML/CSS/JS straight away.
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  });
}
