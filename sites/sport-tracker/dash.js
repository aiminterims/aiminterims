// Athlete dashboard: today, readiness & wellness, weekly KPIs, records, load, body, year forecast,
// challenges, levels, reports. Also the tab bar. Uses globals from app.js, sets.js, plan.js.

const LS_WELL = "sport.wellness";
let wellness = loadJSON(LS_WELL, {});
const saveWell = () => localStorage.setItem(LS_WELL, JSON.stringify(wellness));
const LS_TAB = "sport.tab";

// ---------- tabs ----------
let curTab = localStorage.getItem(LS_TAB) || "cal";
function setTab(t) {
  curTab = t; localStorage.setItem(LS_TAB, t);
  document.querySelectorAll(".tab").forEach((el) => { el.hidden = el.dataset.tab !== t; });
  document.querySelectorAll("#tabbar button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === t); b.setAttribute("aria-current", b.dataset.tab === t ? "page" : "false"); });
  window.scrollTo({ top: 0 });
  render();
}
document.getElementById("tabbar").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setTab(b.dataset.tab); });

// ---------- numbers from data ----------
function noteKm(k) { if (details[k]?.act?.km) return Number(details[k].act.km); const m = (details[k]?.note || "").match(/(\d+(?:[.,]\d+)?)\s*км/); return m ? Number(m[1].replace(",", ".")) : 0; }
function noteMin(k) {
  if (details[k]?.act?.min) return Number(details[k].act.min);
  const n = details[k]?.note || "";
  let mins = 0;
  const hm = n.match(/(\d+(?:[.,]\d+)?)\s*ч/); if (hm) mins += Number(hm[1].replace(",", ".")) * 60;
  const mm = n.match(/(\d+)\s*мин/); if (mm) mins += Number(mm[1]);
  return mins;
}
function dayTonnage(k) { return (setsLog[k] || []).reduce((a, e) => a + e.sets.reduce((b, x) => b + Math.max(0, x.w || 0) * (x.r || 0), 0), 0); }
function rangeKeys(fromK, toK) { const out = []; for (let k = fromK; k <= toK; k = addDaysKey(k, 1)) out.push(k); return out; }
function periodStats(fromK, toK) {
  const ks = rangeKeys(fromK, toK);
  const tr = ks.filter((k) => done[k]);
  const km = tr.filter((k) => details[k]?.type === "run").reduce((a, k) => a + noteKm(k), 0);
  const ton = tr.reduce((a, k) => a + dayTonnage(k), 0);
  const min = tr.reduce((a, k) => a + (noteMin(k) || (setsLog[k] ? 60 : 45)), 0);
  const sl = ks.map((k) => wellness[k]?.sleep).filter(Boolean);
  const kcal = typeof dayKcal === "function" ? tr.reduce((a, k) => a + dayKcal(k), 0) : 0;
  return { n: tr.length, km, ton, min, kcal, sleep: sl.length ? sl.reduce((a, b) => a + b, 0) / sl.length : null };
}
// Session load ≈ minutes × intensity; acute (7 d) vs chronic (28 d, per week) ratio
function dayLoad(k) {
  if (!done[k]) return 0;
  const t = details[k]?.type;
  const inten = t === "run" ? 1.1 : t === "gym" ? 1 : t === "walk" || t === "yoga" ? 0.5 : 0.9;
  return (noteMin(k) || (setsLog[k] ? 60 : 45)) * inten;
}
function acwr() {
  let acute = 0, chronic = 0;
  for (let i = 0; i < 28; i++) { const l = dayLoad(addDaysKey(todayKey, -i)); if (i < 7) acute += l; chronic += l; }
  chronic = chronic / 4;
  return { acute, chronic, ratio: chronic ? acute / chronic : null };
}
function readiness() {
  let score = 75; const why = [];
  const a = acwr();
  if (a.ratio == null) why.push("Мало данных о нагрузке — оценка по умолчанию");
  else if (a.ratio > 1.5) { score -= 25; why.push(`Нагрузка за неделю в ${fmt1(Math.round(a.ratio * 10) / 10)} раза выше обычной — риск перетренированности`); }
  else if (a.ratio > 1.3) { score -= 10; why.push("Нагрузка растёт быстрее обычного"); }
  else if (a.ratio < 0.8) { score += 5; why.push("Нагрузка ниже обычной — организм свежий"); }
  else { score += 10; why.push("Нагрузка в оптимальной зоне"); }
  let run = 0; for (let i = 1; i <= 7; i++) { if (done[addDaysKey(todayKey, -i)]) run++; else break; }
  if (run >= 4) { score -= 12; why.push(`${run} ${plural(run, ["день", "дня", "дней"])} подряд без отдыха`); }
  else if (!done[addDaysKey(todayKey, -1)]) { score += 5; why.push("Вчера был отдых"); }
  const w = wellness[todayKey];
  if (w?.sleep) { score += (w.sleep - 3) * 7; why.push(`Сон: ${w.sleep} из 5`); }
  if (w?.mood) { score += (w.mood - 3) * 5; why.push(`Самочувствие: ${w.mood} из 5`); }
  if (!w) why.push("Отметьте сон и самочувствие — оценка станет точнее");
  score = Math.max(15, Math.min(100, Math.round(score)));
  const label = score >= 80 ? "Можно в полную силу" : score >= 60 ? "Обычная тренировка" : score >= 40 ? "Лучше полегче" : "День восстановления";
  return { score, label, why, acwr: a };
}

// ---------- levels & XP ----------
const RANKS = [[1, "Новичок"], [4, "Любитель"], [7, "Атлет"], [11, "Профи"], [16, "Элита"], [21, "Легенда"]];
const xpForLevel = (L) => 50 * L * (L - 1);
function xpTotal() {
  let xp = doneKeys().length * 10;
  const ids = [...new Set(Object.values(setsLog).flat().map((e) => e.ex))];
  ids.forEach((id) => { exSessions(id).forEach((s) => { const c = compareToPrev(id, s.date); if (c && c.record) xp += 25; }); });
  if (plan) for (let w = 0; w < 52; w++) { const d = addDaysKey(plan.start, w * 7 + 6); if (d >= todayKey) break; if (weekCompletion(w) === 1) xp += 30; }
  xp += unlockedIds().size * 20;
  xp += challengeList().filter((c) => c.done).length * 100;
  return xp;
}
function levelInfo() {
  const xp = xpTotal();
  let L = 1; while (xpForLevel(L + 1) <= xp) L++;
  const rank = [...RANKS].reverse().find(([from]) => L >= from)[1];
  const a = xpForLevel(L), b = xpForLevel(L + 1);
  return { xp, L, rank, into: xp - a, need: b - a, nextRank: (RANKS.find(([from]) => from > L) || [null, null])[1] };
}

// ---------- challenges ----------
function challengeList() {
  const y = today.getFullYear(), m = today.getMonth();
  const yStart = `${y}-01-01`, yEnd = `${y}-12-31`;
  const q = Math.floor(m / 3), qStart = key(y, q * 3, 1), qEnd = keyOf(new Date(y, q * 3 + 3, 0));
  const winterY = m >= 11 ? y : y - 1;
  const wStart = `${winterY}-12-01`, wEnd = keyOf(new Date(winterY + 1, 2, 0));
  const nextJanY = m === 0 ? y : y + 1;
  const jan = periodStats(`${nextJanY}-01-01`, `${nextJanY}-01-31`);
  const yr = periodStats(yStart, yEnd), qu = periodStats(qStart, qEnd), wi = periodStats(wStart, wEnd);
  const bestWeek = (() => { let b = 0; for (let i = 0; i < 53; i++) { const mon = addDaysKey(keyOf(mondayOf(today)), -7 * i); b = Math.max(b, periodStats(mon, addDaysKey(mon, 6)).n); } return b; })();
  const list = [
    { id: "jan", name: `Январь ${nextJanY} без пропусков`, desc: "12 тренировок за январь", v: jan.n, goal: 12, unit: "" },
    { id: "y100", name: `100 тренировок за ${y}`, desc: "по одной почти через день", v: yr.n, goal: 100, unit: "" },
    { id: "km1000", name: `1000 км бега за ${y}`, desc: "километры из заметок пробежек", v: Math.round(yr.km), goal: 1000, unit: " км" },
    { id: "winter", name: "Зимний марафон", desc: `30 тренировок с 1 декабря по ${shortDate(wEnd)}`, v: wi.n, goal: 30, unit: "" },
    { id: "q100t", name: `100 тонн за ${q + 1}-й квартал`, desc: "суммарный тоннаж подходов", v: Math.round(qu.ton / 100) / 10, goal: 100, unit: " т" },
    { id: "week5", name: "Идеальная неделя", desc: "5 тренировок за одну неделю", v: bestWeek, goal: 5, unit: "" },
  ];
  list.forEach((c) => { c.done = c.v >= c.goal; c.pct = Math.min(100, Math.round((c.v / c.goal) * 100)); });
  return list;
}

// ---------- small render helpers ----------
const hh = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function headRow(title, meta) { const r = hh("div", "panel-head"); r.append(hh("span", "panel-title", title)); if (meta != null) r.append(typeof meta === "string" ? hh("span", "panel-meta", meta) : meta); return r; }
function sparkline(vals, color) {
  const W = 120, H = 34;
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "spark" });
  if (vals.length < 2) return svg;
  let lo = Math.min(...vals), hi = Math.max(...vals); if (hi === lo) { hi += 1; lo -= 1; }
  const X = (i) => 2 + (i / (vals.length - 1)) * (W - 4), Y = (v) => 3 + (1 - (v - lo) / (hi - lo)) * (H - 6);
  svg.appendChild(el("path", { d: vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" "), fill: "none", stroke: color, "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  svg.appendChild(el("circle", { cx: X(vals.length - 1), cy: Y(vals[vals.length - 1]), r: 3, fill: color }));
  return svg;
}
function arrow(cur, prev, betterUp = true) {
  if (prev == null || cur === prev) return hh("span", "kpi-d", prev == null ? "" : "=");
  const up = cur > prev; const good = up === betterUp;
  return hh("span", `kpi-d ${good ? "good" : "bad"}`, `${up ? "▲" : "▼"} ${fmt1(Math.round(Math.abs(cur - prev) * 10) / 10)}`);
}

// ---------- cards ----------
function renderToday() {
  const c = document.getElementById("today-card");
  c.innerHTML = "";
  const t = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long" }).format(today);
  c.append(headRow(t.charAt(0).toUpperCase() + t.slice(1), done[todayKey] ? "✓ тренировка отмечена" : ""));
  const r = readiness();
  const top = hh("div", "today-top");
  const ring = el("svg", { viewBox: "0 0 100 100", class: "ready-ring" });
  const col = r.score >= 80 ? "#3DA874" : r.score >= 60 ? "#5B8DEF" : r.score >= 40 ? "#E0A458" : "#E57A6A";
  ring.appendChild(el("circle", { cx: 50, cy: 50, r: 42, fill: "none", stroke: "#232834", "stroke-width": 9 }));
  const C = 2 * Math.PI * 42;
  ring.appendChild(el("circle", { cx: 50, cy: 50, r: 42, fill: "none", stroke: col, "stroke-width": 9, "stroke-linecap": "round", "stroke-dasharray": C, "stroke-dashoffset": C * (1 - r.score / 100), transform: "rotate(-90 50 50)" }));
  ring.appendChild(el("text", { x: 50, y: 50, "text-anchor": "middle", "dominant-baseline": "central", class: "ready-num" }, r.score));
  const txt = hh("div", "today-txt");
  txt.append(hh("div", "ready-label", r.label), hh("div", "ready-sub", "готовность к тренировке"));
  top.append(ring, txt);
  c.appendChild(top);

  // morning check-in
  const w = wellness[todayKey] || {};
  const chk = hh("div", "checkin");
  [["sleep", "Сон"], ["mood", "Самочувствие"]].forEach(([k, label]) => {
    const row = hh("div", "ck-row"); row.append(hh("span", "ck-label", label));
    const dots = hh("div", "ck-dots");
    for (let i = 1; i <= 5; i++) {
      const b = hh("button", "ck-dot" + (w[k] >= i ? " on" : ""), String(i)); b.type = "button";
      b.setAttribute("aria-label", `${label}: ${i} из 5`);
      b.addEventListener("click", () => { wellness[todayKey] = { ...(wellness[todayKey] || {}), [k]: i }; saveWell(); render(); });
      dots.appendChild(b);
    }
    row.appendChild(dots); chk.appendChild(row);
  });
  c.appendChild(chk);

  // plan for today
  const ps = typeof plannedSession === "function" ? plannedSession(todayKey) : null;
  const pl = hh("div", "today-plan");
  if (ps) {
    pl.append(hh("div", "field-label", `По плану · ${ps.info.phase}${ps.info.deload ? ", разгрузка" : ""} · неделя ${ps.info.week + 1}`), hh("div", "dp-title", ps.title));
    const pr = planProgress(todayKey);
    if (ps.run) pl.appendChild(hh("div", "dp-line", sessionLines(ps)[0]));
    else {
      const lines = sessionLines(ps);
      ps.items.forEach((it, i) => {
        const got = Math.min(it.sets, loggedSets(todayKey, it.exId).length), full = got >= it.sets;
        const row = hh("div", "dp-line dp-row today-ex" + (full ? " done" : ""));
        const left = hh("span", "today-ex-l");
        left.append(exNameBtn(it.exId), hh("span", "today-ex-t", lines[i].slice(lines[i].indexOf(":") + 1).trim()));
        const right = hh("span", "today-ex-r");
        right.appendChild(hh("span", "pl-ex-count", full ? "✓" : `${got}/${it.sets}`));
        if (typeof has3D === "function" && has3D(it.exId)) right.appendChild(demoBtn(it.exId));
        row.append(left, right); pl.appendChild(row);
      });
      const pg = hh("div", "dp-progress");
      pg.appendChild(hh("span", pr.done >= pr.total ? "dp-pg-t ok" : "dp-pg-t", pr.done >= pr.total ? "Все подходы выполнены" : `Сделано ${pr.done} из ${pr.total} подходов`));
      const bar = hh("div", "dp-bar"); const fill = hh("i", ""); fill.style.width = `${Math.round((pr.done / pr.total) * 100)}%`; bar.appendChild(fill); pg.appendChild(bar);
      pl.appendChild(pg);
    }
    if (r.score < 40 && !ps.run) pl.appendChild(hh("div", "plan-adjust", "Готовность низкая: снизьте веса на 10–15% или замените на лёгкую тренировку."));
  } else if (plan && isPlanDay(todayKey) === false && planWeek(todayKey)) pl.append(hh("div", "dp-title", "По плану — день отдыха"), hh("div", "dp-line", "Прогулка, растяжка или полный отдых"));
  else if (!plan) { pl.append(hh("div", "dp-line", "Плана на год пока нет.")); }
  c.appendChild(pl);

  const btns = hh("div", "today-btns");
  const mk = (label, fn, cls = "ghost-btn") => { const b = hh("button", cls, label); b.type = "button"; b.addEventListener("click", fn); btns.appendChild(b); };
  mk("Разминка", () => startGuided("Разминка", warmupSteps()));
  if (ps && ps.run) mk(done[todayKey] ? "Открыть день" : "Выполнено по плану", () => { if (done[todayKey]) openDay(todayKey); else executePlan(todayKey); });
  else if (ps) { const pr = planProgress(todayKey); mk(pr.done >= pr.total ? "Открыть тренировку" : pr.done ? "Продолжить тренировку" : "Начать тренировку", () => openDay(todayKey), "ghost-btn today-go"); }
  else if (!plan) mk("Создать план", () => setTab("plan"));
  else mk("Записать тренировку", () => openDay(todayKey));
  mk("Заминка", () => startGuided("Заминка", COOLDOWN));
  c.appendChild(btns);
  const cb = hh("button", "ghost-btn cam-cta", "Камера-тренер: считает повторы и правит технику"); cb.type = "button";
  cb.addEventListener("click", () => openCamera());
  c.appendChild(cb);
}
function renderLevel() {
  const c = document.getElementById("level-card");
  c.innerHTML = "";
  const L = levelInfo();
  const row = hh("div", "level-row");
  const badge = hh("div", "level-badge"); const img = document.createElement("img"); img.src = "./icons/icon-192.png"; img.alt = "";
  badge.append(img, hh("span", "level-num", String(L.L)));
  const info = hh("div", "level-info");
  info.append(hh("div", "level-rank", `${L.rank} · уровень ${L.L}`));
  const bar = hh("div", "xp-bar"); const fill = hh("div", "xp-fill"); fill.style.width = `${Math.round((L.into / L.need) * 100)}%`; bar.appendChild(fill);
  info.append(bar, hh("div", "level-sub", `${L.xp} XP · до уровня ${L.L + 1}: ${L.need - L.into} XP${L.nextRank ? ` · следующий ранг «${L.nextRank}»` : ""}`));
  row.append(badge, info);
  c.appendChild(row);
  c.appendChild(hh("div", "hint level-hint", "Опыт: тренировка +10, рекорд +25, неделя плана без пропусков +30, медаль +20, челлендж +100"));
}
function renderKpi() {
  const c = document.getElementById("kpi-card");
  c.innerHTML = "";
  const mon = keyOf(mondayOf(today));
  const cur = periodStats(mon, todayKey);
  const prevMon = addDaysKey(mon, -7);
  const prev = periodStats(prevMon, addDaysKey(prevMon, daysBetween(mon, todayKey)));
  const planned = plan && planWeek(todayKey) ? planDaysInWeek(planWeek(todayKey).week).length : weeklyGoal;
  c.append(headRow("Неделя", "к тому же дню прошлой недели"));
  const g = hh("div", "kpi-grid");
  const add = (val, label, d) => { const b = hh("div", "kpi"); b.append(hh("div", "kpi-v", val), hh("div", "kpi-l", label), d || hh("span", "kpi-d", "")); g.appendChild(b); };
  add(`${cur.n} из ${planned}`, "тренировки", arrow(cur.n, prev.n));
  add(cur.ton ? `${fmt1(Math.round(cur.ton / 100) / 10)} т` : "0 т", "тоннаж", arrow(Math.round(cur.ton / 100) / 10, Math.round(prev.ton / 100) / 10));
  add(`${fmt1(Math.round(cur.km * 10) / 10)} км`, "бег", arrow(Math.round(cur.km * 10) / 10, Math.round(prev.km * 10) / 10));
  add(`${fmt1(Math.round(cur.min / 6) / 10)} ч`, "время", arrow(Math.round(cur.min / 6) / 10, Math.round(prev.min / 6) / 10));
  add(`${Math.round(cur.kcal).toLocaleString(LOCALE)}`, "ккал", arrow(Math.round(cur.kcal), Math.round(prev.kcal)));
  add(cur.sleep ? fmt1(Math.round(cur.sleep * 10) / 10) : "—", "сон, из 5", cur.sleep && prev.sleep ? arrow(Math.round(cur.sleep * 10) / 10, Math.round(prev.sleep * 10) / 10) : null);
  c.appendChild(g);
}
function renderReadiness() {
  const c = document.getElementById("readiness-card");
  c.innerHTML = "";
  const r = readiness();
  c.append(headRow("Нагрузка и восстановление", `${r.score} / 100`));
  const a = r.acwr;
  const gauge = hh("div", "acwr");
  [["недогруз", 0.8, "#5B6373"], ["оптимум", 0.5, "#3DA874"], ["осторожно", 0.2, "#E0A458"], ["риск", 0.5, "#E57A6A"]].forEach(([l, f, col]) => { const s = hh("div", "acwr-seg"); s.style.flex = String(f); s.style.background = col; s.title = l; gauge.appendChild(s); });
  if (a.ratio != null) { const mk = hh("div", "acwr-mark"); mk.style.left = `${Math.min(100, (a.ratio / 2) * 100)}%`; gauge.appendChild(mk); }
  const lab = hh("div", "acwr-labels"); [0, 0.8, 1.3, 1.5, 2].forEach((t) => lab.appendChild(hh("span", "", fmt1(t))));
  c.append(gauge, lab);
  c.appendChild(hh("div", "acwr-text", a.ratio == null ? "Отмечайте тренировки пару недель — появится оценка нагрузки." : `Нагрузка за 7 дней к средней за 4 недели: ${fmt1(Math.round(a.ratio * 100) / 100)}. ${a.ratio > 1.5 ? "Резкий рост — пора разгрузиться." : a.ratio > 1.3 ? "Рост быстрее обычного — следите за самочувствием." : a.ratio < 0.8 ? "Можно добавить нагрузку." : "Зелёная зона: так держать."}`));
  const ul = hh("ul", "why"); r.why.forEach((x) => ul.appendChild(hh("li", "", x))); c.appendChild(ul);
}
function renderRecords() {
  const c = document.getElementById("records-card");
  c.innerHTML = "";
  c.append(headRow("Рекорды", "лучший вес · 1ПМ (оценка)"));
  let any = false;
  const list = hh("div", "rec-list");
  MAIN_LIFTS.forEach((id) => {
    const ss = exSessions(id); if (!ss.length) return; any = true;
    const st = ss.map((s) => sessionStats(s.sets));
    const row = hh("button", "rec-row"); row.type = "button";
    const w = Math.max(0, ...st.map((x) => x.topW || 0)), e1 = Math.max(0, ...st.map((x) => x.e1rm || 0));
    const r = Math.max(0, ...ss.map((s) => Math.max(...s.sets.map((x) => x.r || 0))));
    row.append(hh("span", "rec-name", exInfo(id).name), hh("span", "rec-v", w ? `${fmt1(w)} кг` : `${r} повт.`), hh("span", "rec-e", e1 ? `${fmt1(Math.round(e1 * 2) / 2)} кг` : ""));
    row.addEventListener("click", () => openExercise(id));
    list.appendChild(row);
  });
  if (!any) { c.appendChild(hh("div", "chart-empty", "Записывайте жим, присед, становую и подтягивания — здесь появятся рекорды и сумма силы.")); return; }
  c.appendChild(list);
  // strength total (bench + squat + deadlift, best e1RM), by month
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i + 1, 0);
    const until = keyOf(d);
    const tot = ["bench", "squat", "deadlift"].reduce((a, id) => a + (exSessions(id).filter((s) => s.date <= until).reduce((b, s) => Math.max(b, sessionStats(s.sets).e1rm || 0), 0)), 0);
    months.push(Math.round(tot));
  }
  const nowTot = months[months.length - 1];
  if (nowTot) {
    const tr = hh("div", "total-row");
    const l = hh("div", ""); l.append(hh("div", "total-v", `${nowTot} кг`), hh("div", "kpi-l", "сумма силы: жим + присед + становая (1ПМ)"));
    tr.append(l, sparkline(months.filter((v, i) => v || i === months.length - 1), "#E0A458"));
    c.appendChild(tr);
  }
}
function renderBodyDash() {
  const c = document.getElementById("body-dash-card");
  c.innerHTML = "";
  c.append(headRow("Форма тела", "за 90 дней"));
  const g = hh("div", "body-grid");
  let any = false;
  ["weight", "waist"].forEach((m) => {
    const s = metricSeries(m).filter((e) => daysBetween(e.date, todayKey) <= 90);
    if (!s.length) return; any = true;
    const last = s[s.length - 1][m], first = s[0][m], d = Math.round((last - first) * 10) / 10;
    const b = hh("div", "bd");
    b.append(hh("div", "kpi-l", MET[m].name), hh("div", "kpi-v", `${fmt1(last)} ${MET[m].unit}`), hh("span", `kpi-d ${d < 0 ? "good" : d > 0 ? "bad" : ""}`, d ? `${d > 0 ? "▲" : "▼"} ${fmt1(Math.abs(d))}` : "="), sparkline(s.map((e) => e[m]), "#5B8DEF"));
    g.appendChild(b);
  });
  if (!any) { c.appendChild(hh("div", "chart-empty", "Запишите вес и талию в «Замерах» — здесь появится динамика.")); return; }
  c.appendChild(g);
  const p = projectMetric("weight", 3, false);
  if (p != null) c.appendChild(hh("div", "hint", `Цифровой двойник: через 3 месяца вес около ${fmt1(p)} кг при текущем темпе.`));
}
function renderYear() {
  const c = document.getElementById("year-card");
  c.innerHTML = "";
  const y = today.getFullYear();
  const st = periodStats(`${y}-01-01`, todayKey);
  const day = daysBetween(`${y}-01-01`, todayKey) + 1;
  const pace = st.n / day;
  c.append(headRow("Годовая цель", `${st.n} из ${yearlyGoal}`));
  const bar = hh("div", "xp-bar year-bar"); const fill = hh("div", "xp-fill"); fill.style.width = `${Math.min(100, Math.round((st.n / yearlyGoal) * 100))}%`; bar.appendChild(fill); c.appendChild(bar);
  let txt;
  if (st.n >= yearlyGoal) txt = "Годовая цель выполнена!";
  else if (pace > 0) {
    const need = yearlyGoal - st.n, daysNeed = Math.ceil(need / pace);
    const fin = addDaysKey(todayKey, daysNeed);
    const left = Math.max(1, daysBetween(todayKey, `${y}-12-31`) + 1), perWeek = need / (left / 7);
    const endEst = Math.round(st.n + pace * left);
    txt = fin.startsWith(String(y)) ? `В таком темпе выполните годовую цель ${shortDate(fin)}.`
      : perWeek <= 6 ? `В таком темпе к концу года будет около ${endEst}. Чтобы успеть, нужно ${fmt1(Math.round(perWeek * 10) / 10)} в неделю.`
      : `В таком темпе к концу года будет около ${endEst}. Эту цель уже не догнать — поставьте цель на ${y + 1} год в настройках.`;
  } else txt = "Отметьте первую тренировку года.";
  c.appendChild(hh("div", "acwr-text", txt));
  if (plan) {
    const info = planWeek(todayKey);
    c.appendChild(hh("div", "hint", info ? `План: неделя ${info.week + 1} из 52, фаза «${info.phase}». Следующая контрольная точка — ${shortDate((checkpoints().find((x) => x.date >= todayKey) || {}).date || plan.start)}.` : `План начнётся ${shortDate(plan.start)}.`));
  }
}
function renderChallenges() {
  const c = document.getElementById("challenges-card");
  c.innerHTML = "";
  const list = challengeList();
  c.append(headRow("Челленджи", `${list.filter((x) => x.done).length} из ${list.length} выполнено`));
  list.forEach((ch) => {
    const r = hh("div", "ch-row" + (ch.done ? " done" : ""));
    const top = hh("div", "ch-top"); top.append(hh("span", "ch-name", ch.name), hh("span", "panel-meta", `${fmt1(ch.v)}${ch.unit} / ${ch.goal}${ch.unit}`));
    const bar = hh("div", "xp-bar"); const f = hh("div", "xp-fill"); f.style.width = `${ch.pct}%`; bar.appendChild(f);
    r.append(top, bar, hh("div", "ch-desc", ch.done ? "Выполнено · +100 XP" : ch.desc));
    c.appendChild(r);
  });
}
function renderReports() {
  const c = document.getElementById("reports-card");
  c.innerHTML = "";
  c.append(headRow("Отчёты", null));
  const g = hh("div", "rep-btns");
  const mk = (label, fn) => { const b = hh("button", "ghost-btn", label); b.type = "button"; b.addEventListener("click", fn); g.appendChild(b); };
  const y = today.getFullYear(), m = today.getMonth(), q = Math.floor(m / 3);
  mk("Итоги месяца — картинка", () => shareReportImage("month"));
  mk("Итоги квартала — картинка", () => shareReportImage("quarter"));
  mk("Отчёт для тренера (PDF)", () => printReport(key(y, q * 3, 1), todayKey));
  c.appendChild(g);
  c.appendChild(hh("div", "hint", "PDF открывается для печати: в Chrome выберите «Сохранить как PDF»."));
}
function muscleBalanceLine() {
  const st = muscleStats(30);
  const up = ["chest", "shoulders", "lats", "traps", "biceps", "triceps"].reduce((a, k) => a + (st.sum[k] || 0), 0);
  const lo = ["quads", "hamstrings", "glutes", "calves"].reduce((a, k) => a + (st.sum[k] || 0), 0);
  if (up + lo < 3) return "";
  const r = up / Math.max(0.1, lo);
  if (r > 2.2) return "Баланс за 30 дней: верх тела перегружен, ноги отстают — добавьте день ног.";
  if (r < 0.6) return "Баланс за 30 дней: ноги нагружены сильнее верха — добавьте жимы и тяги.";
  return "Баланс верха и низа за 30 дней — в норме.";
}

// ---------- reports ----------
async function shareReportImage(kind) {
  const y = today.getFullYear(), m = today.getMonth(), q = Math.floor(m / 3);
  const from = kind === "month" ? key(y, m, 1) : key(y, q * 3, 1);
  const st = periodStats(from, todayKey);
  const title = kind === "month" ? new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric" }).format(today).replace(/\s*г\.?$/, "") : `${q + 1}-й квартал ${y}`;
  if (document.fonts?.ready) await document.fonts.ready;
  if (!logoImg.complete) await new Promise((r) => { logoImg.onload = logoImg.onerror = r; });
  const W = 1080, H = 1920, F = 'Inter, -apple-system, Roboto, sans-serif';
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  x.fillStyle = "#10131A"; x.fillRect(0, 0, W, H);
  x.save(); roundRect(x, 72, 110, 112, 112, 28); x.clip(); x.drawImage(logoImg, 72, 110, 112, 112); x.restore();
  x.fillStyle = "#ECEEF2"; x.font = `700 58px ${F}`; x.textBaseline = "middle"; x.fillText("Sport Angels", 212, 168);
  x.textBaseline = "alphabetic"; x.font = `500 40px ${F}`; x.fillStyle = "#8B93A3"; x.fillText("Итоги", 72, 340);
  x.font = `700 88px ${F}`; x.fillStyle = "#ECEEF2"; x.fillText(title.charAt(0).toUpperCase() + title.slice(1), 72, 430);
  const L = levelInfo();
  x.font = `600 38px ${F}`; x.fillStyle = "#5B8DEF"; x.fillText(`${L.rank} · уровень ${L.L}`, 72, 500);
  const tiles = [[String(st.n), plural(st.n, ["тренировка", "тренировки", "тренировок"])], [`${fmt1(Math.round(st.ton / 100) / 10)} т`, "тоннаж"], [`${fmt1(Math.round(st.km * 10) / 10)} км`, "бег"], [`${fmt1(Math.round(st.min / 6) / 10)} ч`, "в тренировках"]];
  tiles.forEach(([v, l], i) => {
    const tx = 72 + (i % 2) * 476, ty = 580 + Math.floor(i / 2) * 260;
    x.fillStyle = "#1A1E27"; roundRect(x, tx, ty, 460, 230, 36); x.fill();
    x.fillStyle = "#ECEEF2"; x.font = `700 84px ${F}`; x.fillText(v, tx + 40, ty + 120);
    x.fillStyle = "#8B93A3"; x.font = `500 34px ${F}`; x.fillText(l, tx + 40, ty + 178);
  });
  // records in period
  const recs = [];
  [...new Set(Object.values(setsLog).flat().map((e) => e.ex))].forEach((id) => exSessions(id).filter((s) => s.date >= from).forEach((s) => { const c = compareToPrev(id, s.date); if (c && c.record) recs.push(`${exInfo(id).name}: ${fmtSets(s.sets).split(",")[0]}`); }));
  x.fillStyle = "#ECEEF2"; x.font = `700 46px ${F}`; x.fillText("Рекорды", 72, 1160);
  x.font = `500 38px ${F}`; x.fillStyle = recs.length ? "#3DA874" : "#8B93A3";
  (recs.length ? recs.slice(-5) : ["Рекорды впереди"]).forEach((r, i) => x.fillText(r, 72, 1230 + i * 58));
  const ws = metricSeries("weight").filter((e) => e.date >= from);
  if (ws.length > 1) { const d = Math.round((ws[ws.length - 1].weight - ws[0].weight) * 10) / 10; x.fillStyle = "#ECEEF2"; x.font = `600 40px ${F}`; x.fillText(`Вес: ${d > 0 ? "+" : d < 0 ? "−" : ""}${fmt1(Math.abs(d))} кг`, 72, 1560); }
  x.fillStyle = "#ECEEF2"; x.font = `600 40px ${F}`; x.fillText(`Лучшая серия: ${longestRun(doneKeys().filter((k) => k >= from))} дн.`, 72, 1630);
  x.fillStyle = "#5B6373"; x.font = `500 30px ${F}`; x.textAlign = "center"; x.fillText("AF · Sport Angels", W / 2, H - 90);
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  const file = new File([blob], `sport-itogi-${kind}.png`, { type: "image/png" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); showToast("Картинка сохранена в «Загрузки»"); }
  } catch (e) { if (e.name !== "AbortError") showToast("Не получилось поделиться картинкой"); }
}
function printReport(from, to) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const st = periodStats(from, to);
  const rows = rangeKeys(from, to).filter((k) => done[k]).map((k) => {
    const d = details[k] || {};
    const sets = (setsLog[k] || []).map((e) => `${exInfo(e.ex).name}: ${fmtSets(e.sets)}`).join("<br>");
    return `<tr><td>${shortDate(k)}</td><td>${esc(TYPE_BY_ID[d.type]?.name || "—")}</td><td>${[d.note ? esc(d.note) : "", sets].filter(Boolean).join("<br>")}</td></tr>`;
  }).join("");
  const recs = MAIN_LIFTS.map((id) => {
    const ss = exSessions(id).filter((s) => s.date <= to); if (!ss.length) return "";
    const s = ss.map((x) => sessionStats(x.sets)); const w = Math.max(0, ...s.map((x) => x.topW || 0)), e1 = Math.max(0, ...s.map((x) => x.e1rm || 0));
    const reps = Math.max(0, ...ss.map((x) => Math.max(...x.sets.map((y) => y.r || 0))));
    return `<tr><td>${exInfo(id).name}</td><td>${w ? `${fmt1(w)} кг` : `${reps} повт.`}</td><td>${e1 ? `${fmt1(Math.round(e1 * 2) / 2)} кг` : "—"}</td></tr>`;
  }).join("");
  const bodyRows = body.filter((e) => e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date)).map((e) => `<tr><td>${shortDate(e.date)}</td>${METRICS.map((m) => `<td>${e[m.id] != null ? fmt1(e[m.id]) : ""}</td>`).join("")}</tr>`).join("");
  const info = plan ? planWeek(to) : null;
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Отчёт ${shortDate(from)} — ${shortDate(to)}</title>
<style>body{font-family:Inter,Arial,sans-serif;color:#171A21;margin:32px;font-size:12px}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px}
.sub{color:#5C6474;margin-bottom:16px}.kpi{display:flex;gap:12px}.kpi div{border:1px solid #DEE2E8;border-radius:8px;padding:8px 12px}.kpi b{display:block;font-size:18px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #E5E7EB;padding:5px 6px;text-align:left;vertical-align:top}th{color:#5C6474;font-weight:600}
@media print{body{margin:12mm}}</style></head><body>
<h1>Отчёт тренировок · ${shortDate(from)} — ${shortDate(to)}</h1>
<div class="sub">Sport Angels${plan ? ` · план: ${GOAL_BY_ID[plan.goal].name}, ${TPL_BY_ID[plan.template].name}${info ? `, неделя ${info.week + 1} из 52, фаза «${info.phase}»` : ""}` : ""}</div>
<div class="kpi"><div><b>${st.n}</b>тренировок</div><div><b>${fmt1(Math.round(st.ton / 100) / 10)} т</b>тоннаж</div><div><b>${fmt1(Math.round(st.km * 10) / 10)} км</b>бег</div><div><b>${fmt1(Math.round(st.min / 6) / 10)} ч</b>время</div></div>
<h2>Рекорды</h2><table><tr><th>Упражнение</th><th>Лучший вес</th><th>1ПМ (оценка)</th></tr>${recs || '<tr><td colspan="3">Нет данных</td></tr>'}</table>
<h2>Тренировки</h2><table><tr><th>Дата</th><th>Вид</th><th>Заметка и подходы</th></tr>${rows || '<tr><td colspan="3">Нет тренировок</td></tr>'}</table>
<h2>Замеры</h2><table><tr><th>Дата</th>${METRICS.map((m) => `<th>${m.name}, ${m.unit}</th>`).join("")}</tr>${bodyRows || `<tr><td colspan="${METRICS.length + 1}">Нет замеров</td></tr>`}</table>
<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`;
  const url = URL.createObjectURL(new Blob([trHTML(html).replace('<html lang="ru">', `<html lang="${LANG}">`)], { type: "text/html" }));
  const w = window.open(url, "_blank");
  if (!w) { const a = document.createElement("a"); a.href = url; a.download = "sport-otchet.html"; document.body.appendChild(a); a.click(); a.remove(); showToast("Отчёт сохранён — откройте и распечатайте в PDF"); }
}

function renderDash() {
  if (curTab !== "dash") return;
  [renderToday, renderLevel, renderKpi, renderReadiness, renderRecords, renderBodyDash, renderYear, renderChallenges, renderReports].forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  const bal = muscleBalanceLine();
  if (bal) { const s = document.getElementById("muscle-stale"); if (s && !s.querySelector(".bal")) { s.append(document.createElement("br")); s.append(hh("span", "bal", bal)); } }
}

// first paint for the stored tab
setTab(curTab);
