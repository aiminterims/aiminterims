// Progress inside an exercise: several charts per exercise (weight, estimated 1RM, reps, volume…),
// and the same for cardio (run, walk, bike, swim): distance, pace, time, speed, heart rate, calories.

// ---------- one trend chart ----------
// pts: [{ date, v }] oldest first; opt: { unit, fmt, lowerBetter, color, onTap(date) }
function drawTrend(box, pts, opt) {
  const W = 340, H = 150, pl = 36, pr = 10, pt = 18, pb = 20;
  const vs = pts.map((p) => p.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const pad = Math.max(hi === lo ? Math.abs(hi) * 0.1 || 1 : 0, (hi - lo) * 0.18); lo -= pad; hi += pad;
  const X = (i) => pts.length === 1 ? (pl + W - pr) / 2 : pl + (i / (pts.length - 1)) * (W - pl - pr);
  const Y = (v) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  const f = opt.fmt || ((v) => fmt1(Math.round(v * 10) / 10));
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${opt.title}: ${vs.map(f).join(", ")}` });
  [hi - pad, lo + pad].forEach((v) => {
    svg.appendChild(el("line", { x1: pl, x2: W - pr, y1: Y(v), y2: Y(v), stroke: "rgba(255,255,255,0.08)", "stroke-width": 1 }));
    svg.appendChild(el("text", { x: pl - 6, y: Y(v) + 3, "text-anchor": "end", "font-size": 9, style: "fill:var(--ink-dim)" }, f(v)));
  });
  const col = opt.color || "#5B8DEF";
  if (pts.length > 1) {
    const d = vs.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
    const area = `${d} L${X(vs.length - 1).toFixed(1)},${H - pb} L${X(0).toFixed(1)},${H - pb} Z`;
    const gid = "g" + Math.random().toString(36).slice(2, 8);
    const defs = el("defs", {}); const lg = el("linearGradient", { id: gid, x1: 0, x2: 0, y1: 0, y2: 1 });
    lg.append(el("stop", { offset: "0", "stop-color": col, "stop-opacity": 0.28 }), el("stop", { offset: "1", "stop-color": col, "stop-opacity": 0 }));
    defs.appendChild(lg); svg.appendChild(defs);
    svg.appendChild(el("path", { d: area, fill: `url(#${gid})` }));
    svg.appendChild(el("path", { d, fill: "none", stroke: col, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
  }
  const best = opt.lowerBetter ? Math.min(...vs) : Math.max(...vs);
  vs.forEach((v, i) => {
    const last = i === vs.length - 1, isBest = v === best;
    svg.appendChild(el("circle", { cx: X(i), cy: Y(v), r: last ? 4.5 : isBest ? 3.8 : 2.6, fill: last ? "#ECEEF2" : isBest ? "#E3B341" : col }));
    if (last || (isBest && vs.indexOf(best) === i)) svg.appendChild(el("text", { x: Math.min(W - pr - 2, Math.max(pl + 12, X(i))), y: Y(v) - 8, "text-anchor": "middle", "font-size": 10, "font-weight": 700, style: `fill:${last ? "#ECEEF2" : "#E3B341"}` }, f(v)));
    if (opt.onTap) {
      const hit = el("rect", { x: X(i) - 12, y: 0, width: 24, height: H, fill: "transparent", style: "cursor:pointer" });
      hit.addEventListener("click", () => opt.onTap(pts[i].date)); svg.appendChild(hit);
    }
  });
  svg.appendChild(el("text", { x: pl, y: H - 4, "text-anchor": "start", "font-size": 9, style: "fill:var(--ink-dim)" }, shortDate(pts[0].date)));
  if (pts.length > 1) svg.appendChild(el("text", { x: W - pr, y: H - 4, "text-anchor": "end", "font-size": 9, style: "fill:var(--ink-dim)" }, shortDate(pts[pts.length - 1].date)));
  const ch = h("div", "chart"); ch.setAttribute("translate", "no"); ch.appendChild(svg);
  box.appendChild(ch);
  // the change: from the first to the last, and against about a month ago
  if (pts.length > 1) {
    const first = vs[0], last = vs[vs.length - 1], d = last - first;
    const monthAgo = [...pts].reverse().find((p) => p.date <= addDaysKey(todayKey, -28));
    const good = (x) => (opt.lowerBetter ? x < 0 : x > 0);
    const line = h("div", "pg-delta");
    const one = (label, x) => {
      if (!x) { line.appendChild(h("span", "", `${label}: без изменений`)); return; }
      const s = h("span", good(x) ? "up" : "down", `${label}: ${x > 0 ? "+" : "−"}${f(Math.abs(x))}${opt.unit ? " " + opt.unit : ""}`);
      line.appendChild(s);
    };
    one(`с ${shortDate(pts[0].date)}`, d);
    if (monthAgo && monthAgo.date !== pts[0].date) one("за месяц", last - monthAgo.v);
    box.appendChild(line);
  }
}

// a row of chips that picks which metric the chart shows; remembered per kind
const pgPick = {};
function trendSwitcher(box, kind, metrics, pointsOf) {
  box.innerHTML = "";
  const avail = metrics.filter((m) => pointsOf(m).length);
  if (!avail.length) return;
  let cur = avail.find((m) => m.id === pgPick[kind]) || avail[0];
  const chips = h("div", "chips pg-chips");
  const body = h("div", "pg-body");
  const show = () => {
    chips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.id === cur.id));
    body.innerHTML = "";
    const pts = pointsOf(cur);
    body.appendChild(h("div", "pg-title", `${cur.name}${cur.unit ? ", " + cur.unit : ""}`));
    drawTrend(body, pts, { ...cur, title: cur.name, onTap: (d) => { closeExercise(); openDay(d); } });
    if (cur.hint) body.appendChild(h("div", "chart-cap", cur.hint));
    if (pts.length < 2) body.appendChild(h("div", "chart-cap", "Линия появится со второй тренировки"));
  };
  avail.forEach((m) => {
    const b = h("button", "chip", m.name); b.type = "button"; b.dataset.id = m.id;
    b.addEventListener("click", () => { cur = m; pgPick[kind] = m.id; show(); });
    chips.appendChild(b);
  });
  box.append(chips, body);
  show();
}

// ---------- strength / bodyweight / timed exercises ----------
function renderExCharts(id, stats) {
  const box = document.getElementById("exs-chart");
  const ex = exInfo(id);
  const timed = ex.kind === "time" || stats.some((x) => x.maxT);
  const weighted = !timed && stats.some((x) => x.topW != null);
  const metrics = timed ? [
    { id: "maxT", name: "Лучшее время", fmt: fmtTime, get: (x) => x.maxT, color: "#5B8DEF" },
    { id: "sumT", name: "Время за тренировку", fmt: fmtTime, get: (x) => x.sumT, color: "#45B8A6" },
    { id: "n", name: "Подходы", fmt: (v) => String(Math.round(v)), get: (x) => x.n, color: "#8C7CE6" },
  ] : weighted ? [
    { id: "topW", name: "Рабочий вес", unit: "кг", get: (x) => x.topW, color: "#5B8DEF", hint: "Самый тяжёлый подход тренировки" },
    { id: "e1rm", name: "1ПМ (оценка)", unit: "кг", get: (x) => x.e1rm, color: "#E3B341", hint: "Расчётный максимум на 1 повтор по формуле Эпли" },
    { id: "topR", name: "Повторы", fmt: (v) => String(Math.round(v)), get: (x) => x.topR, color: "#45B8A6", hint: "Лучший подход по повторам на рабочем весе" },
    { id: "volume", name: "Объём", unit: "кг", fmt: (v) => fmtInt(v), get: (x) => x.volume, color: "#D9A05B", hint: "Сумма вес × повторы за тренировку" },
    { id: "reps", name: "Всего повторов", fmt: (v) => String(Math.round(v)), get: (x) => x.reps, color: "#8C7CE6" },
  ] : [
    { id: "reps", name: "Повторов за тренировку", fmt: (v) => String(Math.round(v)), get: (x) => x.reps, color: "#5B8DEF" },
    { id: "maxR", name: "Лучший подход", fmt: (v) => String(Math.round(v)), get: (x) => x.maxR, color: "#45B8A6" },
    { id: "n", name: "Подходы", fmt: (v) => String(Math.round(v)), get: (x) => x.n, color: "#8C7CE6" },
  ];
  const rows = stats.map((x) => ({
    ...x,
    sumT: x.sets ? x.sets.reduce((a, s) => a + (s.t || 0), 0) : 0,
    maxR: x.sets ? Math.max(0, ...x.sets.map((s) => s.r || 0)) : 0,
    topR: x.atTop ? Math.max(0, ...x.atTop.map((s) => s.r || 0)) : 0,
  }));
  trendSwitcher(box, timed ? "time" : weighted ? "w" : "bw", metrics, (m) => rows.filter((r) => m.get(r) != null && !isNaN(m.get(r)) && (m.id !== "e1rm" || m.get(r) > 0)).map((r) => ({ date: r.date, v: m.get(r) })));
  if (!stats.length) box.appendChild(h("div", "chart-empty", "Графики появятся после первой тренировки с этим упражнением"));
}

// ---------- cardio: run, walk, bike, swim ----------
const CARDIO_TYPES = ["run", "walk", "bike", "swim"];
function cardioSessions(type) {
  return Object.keys(details).filter((k) => details[k]?.type === type && details[k].act && (details[k].act.km || details[k].act.m || details[k].act.min)).sort().map((k) => {
    const a = details[k].act, km = type === "swim" ? (a.m || 0) / 1000 : a.km || 0, min = a.min || 0;
    return { date: k, km, m: a.m || 0, min, pace: km && min ? min / km : null, speed: km && min ? km / (min / 60) : null, hr: a.hr || null, kcal: typeof dayKcal === "function" ? dayKcal(k) : 0, steps: a.steps || null, gain: a.gain || null };
  });
}
const paceFmt = (v) => { const m = Math.floor(v), s = Math.round((v - m) * 60); return `${s === 60 ? m + 1 : m}:${String(s === 60 ? 0 : s).padStart(2, "0")}`; };
function openCardio(type) {
  hideToast();
  exOpen = null;
  const name = TYPE_BY_ID[type]?.name || type, ss = cardioSessions(type);
  document.getElementById("exs-title").textContent = name;
  document.getElementById("exs-backdrop").dataset.cardio = "1";
  const rec = document.getElementById("exs-records"); rec.innerHTML = "";
  const addRec = (v, l) => { const d = h("div", ""); const b = h("b", "", v); b.setAttribute("translate", "no"); d.append(b, h("span", "", l)); rec.appendChild(d); };
  const swim = type === "swim";
  if (ss.length) {
    const longest = Math.max(...ss.map((x) => x.km));
    if (longest) addRec(swim ? `${fmtInt(longest * 1000)} м` : `${fmt1(Math.round(longest * 100) / 100)} км`, "самая длинная");
    const paces = ss.filter((x) => x.pace).map((x) => x.pace);
    if (paces.length && !swim) addRec(type === "bike" ? `${fmt1(Math.round(Math.max(...ss.filter((x) => x.speed).map((x) => x.speed)) * 10) / 10)} км/ч` : `${paceFmt(Math.min(...paces))} /км`, type === "bike" ? "лучшая скорость" : "лучший темп");
    if (paces.length && swim) addRec(`${paceFmt(Math.min(...paces) / 10)} /100 м`, "лучший темп");
    const total = ss.reduce((a, x) => a + x.km, 0);
    addRec(swim ? `${fmtInt(total * 1000)} м` : `${fmt1(Math.round(total * 10) / 10)} км`, "всего");
  }
  addRec(String(ss.length), plural(ss.length, ["тренировка", "тренировки", "тренировок"]));
  const fq = document.getElementById("exs-freq"); fq.innerHTML = "";
  if (ss.length) {
    const last = ss[ss.length - 1].date, ago = Math.round((dateFromKey(todayKey) - dateFromKey(last)) / 864e5);
    const in30 = ss.filter((x) => x.date >= addDaysKey(todayKey, -29));
    const cell = (v, l) => { const d = h("div", ""); d.append(h("b", "", v), h("span", "", l)); fq.appendChild(d); };
    cell(ago === 0 ? "сегодня" : ago === 1 ? "вчера" : `${ago} ${plural(ago, ["день", "дня", "дней"])} назад`, "последний раз");
    cell(`${in30.length} ${plural(in30.length, ["раз", "раза", "раз"])}`, "за 30 дней");
    cell(swim ? `${fmtInt(in30.reduce((a, x) => a + x.m, 0))} м` : `${fmt1(Math.round(in30.reduce((a, x) => a + x.km, 0) * 10) / 10)} км`, "за 30 дней");
    cell(`${fmtInt(in30.reduce((a, x) => a + x.kcal, 0))} ккал`, "за 30 дней");
  }
  const metrics = [
    { id: "km", name: "Дистанция", unit: swim ? "м" : "км", fmt: swim ? (v) => fmtInt(v) : undefined, get: (x) => (swim ? x.m : x.km) || null, color: "#5B8DEF" },
    swim ? { id: "pace", name: "Темп", unit: "мин/100 м", fmt: paceFmt, lowerBetter: true, get: (x) => (x.pace ? x.pace / 10 : null), color: "#45B8A6", hint: "Меньше — быстрее" }
      : type === "bike" ? { id: "speed", name: "Скорость", unit: "км/ч", get: (x) => x.speed, color: "#45B8A6" }
      : { id: "pace", name: "Темп", unit: "мин/км", fmt: paceFmt, lowerBetter: true, get: (x) => x.pace, color: "#45B8A6", hint: "Среднее время на километр: меньше — быстрее" },
    type === "bike" ? null : type === "swim" ? null : { id: "speed", name: "Скорость", unit: "км/ч", get: (x) => x.speed, color: "#8C7CE6" },
    { id: "min", name: "Время", unit: "мин", fmt: (v) => String(Math.round(v)), get: (x) => x.min || null, color: "#D9A05B" },
    { id: "hr", name: "Пульс", unit: "уд/мин", fmt: (v) => String(Math.round(v)), lowerBetter: true, get: (x) => x.hr, color: "#E05A4E", hint: "Средний пульс: при том же темпе ниже — значит выносливее" },
    type === "walk" ? { id: "steps", name: "Шаги", fmt: (v) => fmtInt(v), get: (x) => x.steps, color: "#9DB36B" } : null,
    { id: "kcal", name: "Калории", unit: "ккал", fmt: (v) => fmtInt(v), get: (x) => x.kcal || null, color: "#E8913A" },
  ].filter(Boolean);
  const box = document.getElementById("exs-chart");
  trendSwitcher(box, "cardio-" + type, metrics, (m) => ss.filter((x) => m.get(x) != null).map((x) => ({ date: x.date, v: m.get(x) })));
  if (!ss.length) box.innerHTML = "", box.appendChild(h("div", "chart-empty", "Запишите тренировку с временем и дистанцией — здесь появятся графики"));
  // history
  const hist = document.getElementById("exs-history"); hist.innerHTML = "";
  [...ss].reverse().forEach((x) => {
    const r = h("button", "body-row hist-row"); r.type = "button";
    const vals = h("span", "vals");
    const main = [swim ? `${fmtInt(x.m)} м` : x.km ? `${fmt1(Math.round(x.km * 100) / 100)} км` : "", x.min ? `${Math.round(x.min)} мин` : ""].filter(Boolean).join(" · ");
    const b = h("b", "", main); b.setAttribute("translate", "no");
    const sub = [x.pace && !swim && type !== "bike" ? `${paceFmt(x.pace)} /км` : "", x.speed && type === "bike" ? `${fmt1(Math.round(x.speed * 10) / 10)} км/ч` : "", x.pace && swim ? `${paceFmt(x.pace / 10)} /100 м` : "", x.hr ? `♥ ${x.hr}` : "", x.kcal ? `${fmtInt(x.kcal)} ккал` : ""].filter(Boolean).join(" · ");
    vals.append(b, h("span", "hist-sub", sub));
    r.append(h("span", "when", x.date === todayKey ? "сегодня" : shortDate(x.date)), vals, h("span", "hist-go", "›"));
    r.addEventListener("click", () => { closeExercise(); openDay(x.date); });
    hist.appendChild(r);
  });
  document.getElementById("exs-backdrop").hidden = false;
}

// strength sheet shows its own extras again; cardio hides them
const _openExercise = openExercise;
openExercise = function (id) {
  delete document.getElementById("exs-backdrop").dataset.cardio;
  _openExercise(id);
};

// the exercise list also lists cardio with its latest numbers
if (typeof renderExercises === "function") {
  const _renderExercises = renderExercises;
  renderExercises = function () {
    _renderExercises();
    const list = document.getElementById("ex-list-main");
    if (!list || (typeof exGroup !== "undefined" && exGroup !== "all")) return;
    const rows = CARDIO_TYPES.map((t) => ({ t, ss: cardioSessions(t) })).filter((x) => x.ss.length);
    if (!rows.length) return;
    list.querySelector(".chart-empty")?.remove();
    const frag = document.createDocumentFragment();
    rows.sort((a, b) => b.ss[b.ss.length - 1].date.localeCompare(a.ss[a.ss.length - 1].date)).forEach(({ t, ss }) => {
      const last = ss[ss.length - 1], prev = ss[ss.length - 2];
      const row = h("button", "ex-row"); row.type = "button";
      const top = h("div", "ex-top");
      const badge = h("span", "ex-badge");
      if (prev && last.pace && prev.pace && t !== "bike") { const d = last.pace - prev.pace; if (Math.abs(d) >= 1 / 60) { badge.textContent = `${d < 0 ? "быстрее" : "медленнее"} на ${paceFmt(Math.abs(d))}`; badge.classList.add(d < 0 ? "up" : "down"); } }
      else if (prev && last.km !== prev.km) { const d = last.km - prev.km; badge.textContent = `${d > 0 ? "+" : "−"}${fmt1(Math.round(Math.abs(d) * 10) / 10)} км`; badge.classList.add(d > 0 ? "up" : "down"); }
      top.append(h("span", "ex-name", TYPE_BY_ID[t]?.name || t), badge);
      const main = [t === "swim" ? `${fmtInt(last.m)} м` : last.km ? `${fmt1(Math.round(last.km * 100) / 100)} км` : "", last.min ? `${Math.round(last.min)} мин` : "", last.pace && t !== "bike" && t !== "swim" ? `${paceFmt(last.pace)} /км` : ""].filter(Boolean).join(" · ");
      const sub = h("div", "ex-sub", `${last.date === todayKey ? "сегодня" : shortDate(last.date)} · ${main}`);
      row.append(top, sub);
      row.addEventListener("click", () => openCardio(t));
      frag.appendChild(row);
    });
    list.prepend(frag);
  };
}

try { renderExercises(); } catch (e) {}
