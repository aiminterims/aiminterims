// Activity-specific fields per workout type (run, swim, walk…) and calorie estimates.
// Fields live in details[date].act; calories are computed on the fly from them (MET × weight × hours).

const ACT_LEVELS = [
  { id: "easy", name: "Спокойно" },
  { id: "mid", name: "Средне" },
  { id: "hard", name: "Интенсивно" },
];
const SWIM_STYLES = [
  { id: "free", name: "Кроль", met: 8.3 },
  { id: "breast", name: "Брасс", met: 5.3 },
  { id: "back", name: "На спине", met: 4.8 },
  { id: "fly", name: "Баттерфляй", met: 13.8 },
];
// num: number inputs; seg: one-of choices
const ACT_FIELDS = {
  run: { num: [["min", "Время, мин", 1, "30"], ["km", "Дистанция, км", 0.01, "5"], ["hr", "Пульс, уд/мин", 1, "150"]] },
  walk: { num: [["min", "Время, мин", 1, "45"], ["km", "Дистанция, км", 0.01, "4"], ["steps", "Шаги", 1, "6000"]] },
  bike: { num: [["min", "Время, мин", 1, "60"], ["km", "Дистанция, км", 0.1, "20"], ["hr", "Пульс, уд/мин", 1, "135"]] },
  swim: { num: [["min", "Время, мин", 1, "40"], ["m", "Дистанция, м", 25, "1000"]], seg: ["style", "Стиль", SWIM_STYLES] },
  yoga: { num: [["min", "Время, мин", 1, "60"]], seg: ["level", "Темп", ACT_LEVELS] },
  gym: { num: [["min", "Длительность, мин", 1, "60"]], seg: ["level", "Темп", ACT_LEVELS] },
  other: { num: [["min", "Время, мин", 1, "45"]], seg: ["level", "Темп", ACT_LEVELS] },
};
// only the fields of the chosen type are kept (switching run → swim → run leaves no stray metres)
function actClean(t, a) {
  const spec = ACT_FIELDS[t]; if (!spec || !a) return {};
  const ids = spec.num.map((f) => f[0]).concat(spec.seg ? [spec.seg[0]] : []);
  ids.push("gps", "kcal", "vmax", "gain", "hr", "hrMax");
  return Object.fromEntries(ids.filter((id) => a[id] !== "" && a[id] != null && !(typeof a[id] === "number" && isNaN(a[id]))).map((id) => [id, a[id]]));
}
const ACT_DEFAULT_MIN = { run: 30, walk: 45, bike: 45, swim: 40, yoga: 50, gym: 60, other: 45 };
const CARDIO = ["run", "walk", "bike", "swim", "yoga"];

// Body weight for the estimate: the latest entry in the body log, or 75 kg if none yet
function kcalWeight() {
  const ws = body.filter((e) => e.weight != null).sort((a, b) => a.date.localeCompare(b.date));
  return ws.length ? { kg: ws[ws.length - 1].weight, known: true } : { kg: 75, known: false };
}
// piecewise-linear MET by speed (Compendium of Physical Activities)
function metBySpeed(v, table) {
  if (v <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [v1, m1] = table[i];
    if (v <= v1) { const [v0, m0] = table[i - 1]; return m0 + ((v - v0) / (v1 - v0)) * (m1 - m0); }
  }
  return table[table.length - 1][1];
}
const RUN_MET = [[6.4, 6], [8, 8.3], [9.7, 9.8], [11.3, 11], [12.9, 11.8], [14.5, 12.8], [16, 14.5], [19.3, 19]];
const WALK_MET = [[3.2, 2.8], [4.8, 3.5], [5.6, 4.3], [6.4, 5], [7.2, 7], [8, 8.3]];
const BIKE_MET = [[12, 3.5], [16, 5.8], [19, 6.8], [22, 8], [25.5, 10], [30, 12], [35, 15.8]];
const LEVEL_MET = { yoga: [2.5, 3, 4], gym: [3.5, 5, 6], other: [3.5, 5, 7] };

function actKm(t, a) {
  if (a.km) return Number(a.km);
  if (t === "walk" && a.steps) return Number(a.steps) * 0.00075;
  return 0;
}
// minutes of a session: what was entered, else the note, else an estimate (4 sets ≈ 10 min in the gym)
function actMinutes(k, t, a) {
  if (a.min) return Number(a.min);
  const nm = (typeof noteMin === "function" && !details[k]?.act?.min) ? noteMin(k) : 0;
  if (nm) return nm;
  if (t === "walk" && a.steps) return Number(a.steps) / 110;
  const sets = (setsLog[k] || []).reduce((s, e) => s + e.sets.length, 0);
  if ((t === "gym" || !t) && sets) return Math.max(20, sets * 2.5);
  return ACT_DEFAULT_MIN[t] || 45;
}
function actMet(t, a, min) {
  const km = actKm(t, a), v = km && min ? km / (min / 60) : 0;
  const lvl = Math.max(0, ACT_LEVELS.findIndex((l) => l.id === (a.level || "mid")));
  if (t === "run") return v ? metBySpeed(v, RUN_MET) : 9.8;
  if (t === "walk") return v ? metBySpeed(v, WALK_MET) : 3.5;
  if (t === "bike") return v ? metBySpeed(v, BIKE_MET) : 7;
  if (t === "swim") return (SWIM_STYLES.find((s) => s.id === a.style) || { met: 6 }).met;
  return (LEVEL_MET[t] || LEVEL_MET.other)[lvl];
}
// estimate for a day; `draft` lets the day sheet show a live number before saving
// a day counts as a workout when it is marked done, or has logged sets, or a recorded activity (GPS, distance, time)
function hadWorkout(k) {
  const a = details[k]?.act || {};
  return !!(done[k] || (setsLog[k] || []).some((e) => e.sets?.length) || a.kcal || a.gps || a.min || a.km || a.m || a.steps);
}
function dayKcal(k, draft) {
  if (!draft && !hadWorkout(k)) return 0;
  const t = draft ? draft.type : details[k]?.type || (setsLog[k] ? "gym" : "");
  const a = draft ? actClean(t, draft.act) : details[k]?.act || {};
  if (a.kcal) return Math.round(a.kcal);
  const min = actMinutes(k, t, a);
  return Math.round(actMet(t || "other", a, min) * kcalWeight().kg * (min / 60));
}
const fmtInt = (n) => Math.round(n).toLocaleString(LOCALE);
const pad2 = (n) => String(n).padStart(2, "0");
// rendered with translate="no": the label words go through tr(), the numbers stay as they are
function paceText(t, a) {
  const T = typeof tr === "function" ? tr : (x) => x;
  const min = Number(a.min) || 0;
  if (!min) return "";
  const mmss = (p) => `${Math.floor(p)}:${pad2(Math.round((p % 1) * 60) % 60)}`;
  if (t === "run") { const km = actKm(t, a); return km ? `${T("Темп")} ${mmss(min / km)} ${T("мин/км")}` : ""; }
  if (t === "walk" || t === "bike") { const km = actKm(t, a); return km ? `${T("Скорость")} ${fmt1(Math.round((km / (min / 60)) * 10) / 10)} ${T("км/ч")}` : ""; }
  if (t === "swim" && a.m) return `${mmss(min / (a.m / 100))} ${T("на 100 м")}`;
  return "";
}

// --- day sheet ---
function actHidesSets(t) {
  return CARDIO.includes(t) && !(setsLog[dayKey] || []).length;
}
function applyActVisibility() {
  if (!dayKey || !dayDraft) return;
  const wrap = document.getElementById("day-sets-wrap"), other = document.getElementById("day-other");
  if (actHidesSets(dayDraft.type)) { wrap.hidden = true; other.hidden = true; }
}
function renderDayKcal() {
  const box = document.getElementById("day-kcal");
  if (!box || !dayKey || !dayDraft) return;
  const show = dayDraft.done || dayDraft.type;
  box.hidden = !show;
  if (!show) return;
  const w = kcalWeight();
  box.innerHTML = "";
  box.append(h("span", "dk-v", `≈ ${fmtInt(dayKcal(dayKey, dayDraft))} ккал`),
    h("span", "dk-l", w.known ? `при весе ${fmt1(w.kg)} кг` : "при весе 75 кг — запишите вес в «Замерах» для точности"));
}
function renderDayAct() {
  const box = document.getElementById("day-act");
  if (!box || !dayKey || !dayDraft) return;
  const t = dayDraft.type, spec = ACT_FIELDS[t];
  box.innerHTML = "";
  box.hidden = !spec;
  if (spec) {
    const a = dayDraft.act || (dayDraft.act = {});
    const grid = h("div", "act-grid");
    const derived = h("div", "act-derived"); derived.setAttribute("translate", "no");
    const upd = () => { derived.textContent = paceText(t, a); derived.hidden = !derived.textContent; renderDayKcal(); };
    spec.num.forEach(([id, label, step, ph]) => {
      const l = h("label", "act-field");
      l.append(h("span", "", label));
      const inp = document.createElement("input");
      inp.type = "number"; inp.inputMode = step < 1 ? "decimal" : "numeric"; inp.min = "0"; inp.step = String(step); inp.placeholder = ph;
      inp.value = a[id] ?? "";
      inp.addEventListener("input", () => {
        const v = inp.value === "" ? "" : Number(inp.value.replace(",", "."));
        if (v === "" || isNaN(v)) delete a[id]; else a[id] = v;
        delete a.kcal; // the GPS estimate no longer matches hand-edited numbers
        if (v !== "" && !dayDraft.done) { dayDraft.done = true; document.getElementById("day-done").setAttribute("aria-pressed", "true"); }
        upd();
      });
      l.appendChild(inp);
      grid.appendChild(l);
    });
    box.appendChild(grid);
    if (spec.seg) {
      const [id, label, opts] = spec.seg;
      box.appendChild(h("div", "field-label act-seg-label", label));
      const seg = h("div", "chips act-seg");
      opts.forEach((o) => {
        const b = h("button", "chip" + (a[id] === o.id ? " on" : ""), o.name); b.type = "button";
        b.setAttribute("aria-pressed", String(a[id] === o.id));
        b.addEventListener("click", () => { if (a[id] === o.id) delete a[id]; else a[id] = o.id; renderDayAct(); });
        seg.appendChild(b);
      });
      box.appendChild(seg);
    }
    box.appendChild(derived);
    upd();
  } else renderDayKcal();
  if (actHidesSets(t)) applyActVisibility();
  else {
    // switching away from a cardio type brings the sets back (plan days keep their own rule)
    const wrap = document.getElementById("day-sets-wrap");
    if (typeof planProgress === "function" && planProgress(dayKey)) renderDayPlan();
    else wrap.hidden = false;
  }
}
if (typeof renderDayPlan === "function") {
  const _renderDayPlan = renderDayPlan;
  renderDayPlan = function () { _renderDayPlan(); applyActVisibility(); renderDayKcal(); };
}

// --- statistics ---
function kcalMonth(y, m) {
  const prefix = key(y, m, 1).slice(0, 8);
  const ks = [...new Set([...doneKeys(), ...Object.keys(setsLog), ...Object.keys(details)])].filter((k) => k.startsWith(prefix) && hadWorkout(k)).sort();
  const byType = {};
  let total = 0;
  ks.forEach((k) => { const c = dayKcal(k); total += c; const t = details[k]?.type || (setsLog[k] ? "gym" : "other"); byType[t] = (byType[t] || 0) + c; });
  return { total, n: ks.length, byType };
}
function renderKcalSummary() {
  const box = document.getElementById("kcal-summary");
  if (!box) return;
  const cur = kcalMonth(viewYear, viewMonth);
  box.innerHTML = "";
  box.hidden = !cur.n;
  if (!cur.n) return;
  const pm = viewMonth === 0 ? [viewYear - 1, 11] : [viewYear, viewMonth - 1];
  const prev = kcalMonth(pm[0], pm[1]);
  const head = h("div", "ks-head");
  head.append(h("span", "ks-title", "Калории"), h("span", "ks-v", `${fmtInt(cur.total)} ккал`));
  box.appendChild(head);
  let sub = `≈ ${fmtInt(cur.total / cur.n)} за тренировку`;
  if (prev.total) { const d = Math.round(((cur.total - prev.total) / prev.total) * 100); if (d) sub += ` · ${d > 0 ? "+" : "−"}${Math.abs(d)}% к прошлому месяцу`; }
  box.appendChild(h("div", "ks-sub", sub));
  const bar = h("div", "ks-bar"), leg = h("div", "type-breakdown ks-legend");
  TYPES.filter((t) => cur.byType[t.id]).sort((a, b) => cur.byType[b.id] - cur.byType[a.id]).forEach((t) => {
    const seg = h("i", ""); seg.style.flex = String(cur.byType[t.id]); seg.style.background = t.color; seg.title = t.name; bar.appendChild(seg);
    const s = document.createElement("span"); const dot = document.createElement("i"); dot.style.background = t.color;
    const b = document.createElement("b"); b.textContent = fmtInt(cur.byType[t.id]);
    s.append(dot, `${t.name} `, b); leg.appendChild(s);
  });
  box.append(bar, leg);
}
function renderKcalCard() {
  const c = document.getElementById("kcal-card");
  if (!c) return;
  c.innerHTML = "";
  const thisMon = mondayOf(today), weeks = [];
  for (let i = 11; i >= 0; i--) {
    const m = new Date(thisMon); m.setDate(thisMon.getDate() - i * 7);
    let n = 0;
    for (let j = 0; j < 7; j++) { const d = new Date(m); d.setDate(m.getDate() + j); n += dayKcal(keyOf(d)); }
    weeks.push({ m, n });
  }

  const W = 340, H = 120, padB = 16, padT = 16;
  const max = Math.max(500, ...weeks.map((w) => w.n));
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Калории за 12 недель: ${weeks.map((w) => w.n).join(", ")}` });
  const bw = W / 12;
  weeks.forEach((w, i) => {
    const bh = w.n ? Math.max(3, (w.n / max) * (H - padB - padT)) : 2;
    const x = i * bw + bw * 0.2, y = H - padB - bh;
    svg.appendChild(el("rect", { x, y, width: bw * 0.6, height: bh, rx: 3, fill: i === 11 ? cssVar("--accent") : cssVar("--ink-faint") || "#5B6373", opacity: w.n ? 1 : 0.4 }));
    if (i === 11 || w.n === max) svg.appendChild(el("text", { x: x + bw * 0.3, y: y - 4, "text-anchor": "middle", "font-size": 9, fill: cssVar("--ink-dim") }, w.n >= 1000 ? `${fmt1(Math.round(w.n / 100) / 10)}k` : String(w.n)));
    if (i % 3 === 2 || i === 11) svg.appendChild(el("text", { x: x + bw * 0.3, y: H - 3, "text-anchor": "middle", "font-size": 9, fill: cssVar("--ink-dim") }, new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short" }).format(w.m).replace(".", "")));
  });
  const chart = h("div", "chart"); chart.appendChild(svg); c.appendChild(chart);
  const w = kcalWeight();
  c.appendChild(h("div", "hint kcal-hint", `эта неделя ${fmtInt(weeks[11].n)} ккал · ${w.known ? `вес ${fmt1(w.kg)} кг` : "вес 75 кг — запишите вес в «Замерах»"}`));
}

// "По неделям": workouts or calories, one panel
document.getElementById("weeks-seg").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const kc = b.dataset.m === "kcal";
  document.querySelectorAll("#weeks-seg button").forEach((x) => x.classList.toggle("on", x === b));
  document.getElementById("weeks-chart").hidden = kc;
  document.getElementById("kcal-card").hidden = !kc;
});
if (typeof render === "function") {
  const _render = render;
  render = function () { _render(); try { renderKcalSummary(); } catch (e) {} };
}
if (typeof renderDash === "function") {
  const _renderDash = renderDash;
  renderDash = function () { _renderDash(); try { renderKcalCard(); } catch (e) {} };
}
try { render(); } catch (e) {}
try { renderDash(); } catch (e) {}
