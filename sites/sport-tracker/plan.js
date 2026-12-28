// Year plan: goals, program templates, 52-week periodization (3 load weeks + 1 deload),
// sessions with weights from your own history, auto-adjustment, quarterly checkpoints,
// guided warm-up / cool-down. Uses globals from app.js and sets.js.

const LS_PLAN = "sport.plan";
let plan = loadJSON(LS_PLAN, null);
if (plan && plan.goal === "spine") { plan.opts = { ...(plan.opts || {}), spine: true }; plan.goal = "fit"; plan.template = "full3"; localStorage.setItem(LS_PLAN, JSON.stringify(plan)); }
const savePlan = () => { if (plan) localStorage.setItem(LS_PLAN, JSON.stringify(plan)); else localStorage.removeItem(LS_PLAN); };

const GOALS = [
  { id: "strength", name: "Сила", desc: "Рост рабочих весов в базовых упражнениях", tpl: "s55", phases: [["База", 12], ["Сила", 12], ["Пик", 8], ["Поддержание", 12], ["Восстановление", 8]] },
  { id: "mass", name: "Масса", desc: "Набор мышц, объёмные тренировки", tpl: "ul4", phases: [["База", 8], ["Гипертрофия", 16], ["Сила", 8], ["Гипертрофия", 12], ["Восстановление", 8]] },
  { id: "cut", name: "Рельеф", desc: "Снижение жира с сохранением силы", tpl: "hybrid", phases: [["База", 8], ["Жиросжигание", 16], ["Сила", 8], ["Жиросжигание", 12], ["Поддержание", 8]] },
  { id: "run10", name: "10 км", desc: "Пробежать 10 км быстрее", tpl: "run10", phases: [["База", 12], ["Объём", 12], ["Скорость", 12], ["Пик", 8], ["Восстановление", 8]] },
  { id: "half", name: "Полумарафон", desc: "Подготовка к 21,1 км", tpl: "half", phases: [["База", 12], ["Объём", 16], ["Темп", 12], ["Подводка", 4], ["Восстановление", 8]] },
  { id: "fit", name: "Общая форма", desc: "Сила, выносливость и здоровье", tpl: "full3", phases: [["База", 12], ["Развитие", 16], ["Сила", 8], ["Поддержание", 12], ["Восстановление", 4]] },
  // women-focused: full-body with extra lower-body/glute volume (hip thrust + RDL + squat + lunge every session) —
  // the pattern most women's programs converge on (StrengthLog, Muscle & Strength, "Strong Curves"), built on standard hypertrophy periodization
  { id: "women_glute", name: "Женская: фулбоди + ягодицы", aud: "women", desc: "Фулбоди с акцентом на ягодицы и ноги, плюс верх тела", tpl: "women_glute", phases: [["База", 8], ["Гипертрофия", 16], ["Сила", 8], ["Гипертрофия", 12], ["Восстановление", 8]] },
  // men-focused: classic Push/Pull/Legs — the most common split for mass + strength (StrengthLog, BarBend, Men's Health)
  { id: "men_ppl", name: "Мужская: Push/Pull/Legs", aud: "men", desc: "Классический сплит тяни-толкай-ноги на массу и силу", tpl: "ppl", phases: [["База", 8], ["Гипертрофия", 16], ["Сила", 8], ["Гипертрофия", 12], ["Восстановление", 8]] },
  // spine problems: no axial (vertical) load on the spine — no barbell on the shoulders, deadlifts, standing or overhead presses;
  // legs via leg press / hip thrust / leg curl & extension, back via chest-supported and seated rows, core via McGill's "big three";
  // moderate loads (no near-max phase), hip thrusts as the deadlift substitute (UCI Health spine surgeon), McGill big three (Harvard Health)
  { id: "spine", name: "Берегу спину: без осевой нагрузки", spine: true, hidden: true, desc: "Мышцы растут без вертикальной нагрузки на позвоночник: тренажёры сидя и лёжа, упор грудью, ягодичный мост, укрепление кора", tpl: "spine_safe", phases: [["Стабилизация", 8], ["Мышцы", 16], ["Сила-щадящая", 8], ["Мышцы", 12], ["Восстановление", 8]] },
  // teen/adolescent: technique-first, moderate reps, no near-max loads, full-body, built-in rest days —
  // follows the NSCA youth resistance training position stand (supervised, age-appropriate load, no 1RM maxing out)
  { id: "teen_fit", name: "Подростковая: лёгкая фулбоди", aud: "teen", desc: "Техника и лёгкие веса, без форсирования нагрузки — безопасно для растущего организма", tpl: "teen_full", phases: [["Техника", 12], ["Развитие-подр", 16], ["Сила-подр", 12], ["Поддержание-подр", 12]] },
];
const GOAL_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g]));
const PHASE_COLORS = {
  "База": "#5B8DEF", "Сила": "#E0A458", "Пик": "#E57A6A", "Поддержание": "#45B8A6", "Восстановление": "#8B93A3", "Гипертрофия": "#B07FE0", "Жиросжигание": "#E0A458", "Развитие": "#45B8A6", "Объём": "#45B8A6", "Скорость": "#E57A6A", "Темп": "#E0A458", "Подводка": "#B07FE0",
  "Стабилизация": "#45B8A6", "Мышцы": "#B07FE0", "Сила-щадящая": "#E0A458",
  "Техника": "#45B8A6", "Развитие-подр": "#5B8DEF", "Сила-подр": "#E0A458", "Поддержание-подр": "#8B93A3",
};
// sets × reps @ % of estimated 1RM
const SCHEME = {
  "База": { s: 4, r: 10, pct: 0.65 }, "Гипертрофия": { s: 4, r: 8, pct: 0.72 }, "Жиросжигание": { s: 4, r: 12, pct: 0.62 },
  "Развитие": { s: 4, r: 8, pct: 0.70 }, "Сила": { s: 4, r: 5, pct: 0.80 }, "Пик": { s: 5, r: 3, pct: 0.87 },
  "Поддержание": { s: 4, r: 6, pct: 0.75 }, "Восстановление": { s: 4, r: 10, pct: 0.55 },
  "Объём": { s: 4, r: 8, pct: 0.70 }, "Скорость": { s: 4, r: 6, pct: 0.75 }, "Темп": { s: 4, r: 6, pct: 0.75 }, "Подводка": { s: 4, r: 5, pct: 0.70 },
  // spine phases: moderate loads only, higher reps, never near-maximal
  "Стабилизация": { s: 4, r: 15, pct: 0.5 }, "Мышцы": { s: 4, r: 12, pct: 0.62 }, "Сила-щадящая": { s: 4, r: 10, pct: 0.68 },
  // teen phases: capped well short of near-maximal loads, higher reps, lower volume per NSCA youth guidance
  "Техника": { s: 3, r: 12, pct: 0.5 }, "Развитие-подр": { s: 3, r: 12, pct: 0.55 }, "Сила-подр": { s: 3, r: 10, pct: 0.6 }, "Поддержание-подр": { s: 3, r: 12, pct: 0.5 },
};
const BLOCK_MULT = [0.97, 1.0, 1.03, 0.85]; // week 4 of every block = deload
// extra age-based safety damper applied only for the teen audience, on top of the SCHEME pct above
function teenAgeFactor(age) {
  if (age == null) return 0.85;
  if (age <= 12) return 0.6;
  if (age <= 14) return 0.75;
  if (age <= 16) return 0.85;
  return 0.95;
}

// Programs. Each session: strength items (exercise ids) or a run.
const TEMPLATES = [
  { id: "full3", name: "Фулбоди 3 раза", days: [0, 2, 4], sessions: [
    { title: "Фулбоди A", items: ["squat", "bench", "row", "plank"] },
    { title: "Фулбоди B", items: ["deadlift", "ohp", "pullup", "crunch"] }] },
  { id: "ul4", name: "Верх / низ 4 раза", days: [0, 1, 3, 5], sessions: [
    { title: "Верх", items: ["bench", "row", "ohp", "pullup", "curl", "triceps"] },
    { title: "Низ", items: ["squat", "rdl", "lunge", "calf", "plank"] }] },
  { id: "s55", name: "Сила 5×5", days: [0, 2, 4], fixed: { s: 5, r: 5 }, sessions: [
    { title: "5×5 A", items: ["squat", "bench", "row"] },
    { title: "5×5 B", items: ["squat", "ohp", "deadlift"] }] },
  { id: "novice", name: "Новичок", days: [0, 2, 4], sessions: [
    { title: "Базовая", items: ["squat", "pushup", "dbrow", "lunge", "plank"] }] },
  { id: "run10", name: "Бег 10 км", days: [1, 3, 5], sessions: [
    { title: "Лёгкий бег", run: "easy" }, { title: "Интервалы", run: "intervals" }, { title: "Длинная пробежка", run: "long" }] },
  { id: "half", name: "Полумарафон", days: [0, 2, 3, 5], sessions: [
    { title: "Лёгкий бег", run: "easy" }, { title: "Темповый бег", run: "tempo" }, { title: "Интервалы", run: "intervals" }, { title: "Длинная пробежка", run: "long" }] },
  { id: "hybrid", name: "Гибрид: сила + бег", days: [0, 1, 3, 5], sessions: [
    { title: "Фулбоди A", items: ["squat", "bench", "row", "plank"] }, { title: "Лёгкий бег", run: "easy" },
    { title: "Фулбоди B", items: ["deadlift", "ohp", "pullup", "crunch"] }, { title: "Длинная пробежка", run: "long" }] },
  // women-focused full-body: every session carries hip-thrust + RDL + squat/lunge for glute volume, plus upper-body pull/push
  { id: "women_glute", name: "Женская: фулбоди + ягодицы", days: [0, 2, 4], sessions: [
    { title: "Фулбоди A", items: ["hipthrust", "squat", "dbrow", "plank"] },
    { title: "Фулбоди B", items: ["rdl", "lunge", "ohp", "crunch"] },
    { title: "Фулбоди C", items: ["hipthrust", "pushup", "curl", "calf"] }] },
  // men-focused classic Push / Pull / Legs split (3×/week: one of each)
  { id: "ppl", name: "Push/Pull/Legs", days: [0, 2, 4], sessions: [
    { title: "Push (грудь, плечи, трицепс)", items: ["bench", "ohp", "dips", "triceps"] },
    { title: "Pull (спина, бицепс)", items: ["row", "pullup", "cablerow", "curl"] },
    { title: "Legs (ноги)", items: ["squat", "rdl", "lunge", "calf"] }] },
  // spine-safe full-body: nothing loads the spine vertically; every session has a back-supported leg move, a supported pull, a supported press and core stability
  { id: "spine_safe", name: "Без осевой нагрузки", spine: true, hidden: true, days: [0, 2, 4], sessions: [
    { title: "Спина бережно A", items: ["legpress", "chestrow", "dbpress", "legcurl", "birddog"] },
    { title: "Спина бережно B", items: ["hipthrust", "pulldown", "machinepress", "legext", "sideplank"] },
    { title: "Спина бережно C", items: ["legpress", "facepull", "incline", "seatedcalf", "curlup"] }] },
  // teen/adolescent: full-body, technique-first, bodyweight-leaning, built-in rest days between sessions
  { id: "teen_full", name: "Подростковая фулбоди", days: [0, 2, 4], sessions: [
    { title: "Техника A", items: ["squat", "pushup", "dbrow", "plank"] },
    { title: "Техника B", items: ["lunge", "crunch", "pullup", "calf"] }] },
];
const TPL_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));
// which goals are offered for a given audience: "women"/"men" add their own programs on top of the general ones;
// "teen" is restricted to teen-safe programs only, so a young person is never offered a near-max-load phase
function goalsForAudience(aud) {
  return goalsForAudience0(aud).filter((g) => !g.hidden);
}
function goalsForAudience0(aud) {
  if (aud === "teen") return GOALS.filter((g) => g.aud === "teen");
  if (aud === "women") return GOALS.filter((g) => !g.aud || g.aud === "women");
  if (aud === "men") return GOALS.filter((g) => !g.aud || g.aud === "men");
  return GOALS.filter((g) => !g.aud);
}
// ---------- extra options layered on top of the main plan ----------
// "spine": no axial (vertical) load — exercises that load the spine are swapped for supported ones, loads stay moderate
const PLAN_OPTIONS = [
  { id: "spine", name: "Без осевой нагрузки", desc: "Для проблем с позвоночником: приседания со штангой, становая, жимы стоя и над головой, тяга в наклоне и выпады с весом заменяются на упражнения сидя, лёжа и с упором. Веса умеренные, без предельных." },
];
const SPINE_SWAP = {
  squat: ["legpress", "legext"], deadlift: ["hipthrust", "legcurl"], rdl: ["legcurl", "hipthrust"], ohp: ["raise", "facepull"],
  row: ["chestrow", "cablerow"], lunge: ["legext", "legpress"], shrug: ["facepull"], kbswing: ["hipthrust"], hyper: ["birddog"],
  crunch: ["curlup"], burpee: ["deadbug"], calf: ["seatedcalf"],
};
const planOpt = (id, p = plan) => !!(p && ((p.opts && p.opts[id]) || (id === "spine" && GOAL_BY_ID[p.goal]?.spine)));
function swapForOptions(items, p = plan) {
  if (!planOpt("spine", p)) return items;
  const out = [];
  items.forEach((id) => {
    const alt = SPINE_SWAP[id];
    const pick = alt ? alt.find((a) => !out.includes(a) && !items.includes(a)) || alt[0] : id;
    if (!out.includes(pick)) out.push(pick);
  });
  return out;
}
const AUDIENCES = [["any", "Не уточнять"], ["women", "Женщина"], ["men", "Мужчина"], ["teen", "Подросток"]];

// ---------- calendar maths ----------
const addDaysKey = (k, n) => { const d = dateFromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const daysBetween = (a, b) => Math.round((dateFromKey(b) - dateFromKey(a)) / MS_DAY);
function planWeek(k) {
  if (!plan) return null;
  const w = Math.floor(daysBetween(plan.start, k) / 7);
  if (w < 0 || w >= 52) return null;
  const goal = GOAL_BY_ID[plan.goal];
  let acc = 0;
  for (let i = 0; i < goal.phases.length; i++) {
    const [name, len] = goal.phases[i];
    if (w < acc + len) {
      const inPhase = w - acc;
      return { week: w, phase: name, phaseIdx: i, phaseWeek: inPhase, phaseLen: len, blockWeek: inPhase % 4, deload: inPhase % 4 === 3 };
    }
    acc += len;
  }
  return null;
}
function phaseDates(i) {
  const goal = GOAL_BY_ID[plan.goal];
  const startW = goal.phases.slice(0, i).reduce((a, p) => a + p[1], 0);
  return { from: addDaysKey(plan.start, startW * 7), to: addDaysKey(plan.start, (startW + goal.phases[i][1]) * 7 - 1) };
}
function isPlanDay(k) { return !!(plan && planWeek(k) && (plan.moved?.[k] != null || plan.days.includes(dowOf(dateFromKey(k))))); }
// training days in the order they come within a plan week (a plan week starts on the plan's start day)
function planDayOrder() { const s0 = dowOf(dateFromKey(plan.start)); return [...plan.days].sort((a, b) => ((a - s0 + 7) % 7) - ((b - s0 + 7) % 7)); }
function planDaysInWeek(w) { const s0 = dowOf(dateFromKey(plan.start)); return planDayOrder().map((d) => addDaysKey(plan.start, w * 7 + ((d - s0 + 7) % 7))); }
function weekCompletion(w) {
  if (!plan || w < 0) return null;
  const ds = planDaysInWeek(w).filter((k) => k <= todayKey);
  if (!ds.length) return null;
  return ds.filter((k) => done[k]).length / ds.length;
}
// Auto-adjustment: missed half a week → lighter; two full weeks → slightly heavier.
function weekAdjust(w) {
  const c1 = weekCompletion(w - 1), c2 = weekCompletion(w - 2);
  if (c1 != null && c1 < 0.5 && w > 0) return { f: 0.92, note: "Прошлая неделя выполнена меньше чем наполовину — эта неделя облегчена на 8%." };
  if (c1 === 1 && c2 === 1) return { f: 1.025, note: "Две недели всё по плану — веса подняты на 2,5%." };
  return { f: 1, note: "" };
}
// a session done earlier than scheduled moves the whole sequence: plan.moved = { day: session index done that day },
// plan.extra = { day: number of additional sessions done that day } — every later day gets the next session
function sessionIndex(k) {
  if (plan.moved?.[k] != null) return plan.moved[k];
  const sorted = planDayOrder();
  const w = planWeek(k).week;
  const shift = Object.entries(plan.extra || {}).reduce((a, [d, n]) => a + (d < k ? n : 0), 0);
  // a session marked "skipped" on day d is dropped: that day and every later one get the next session
  const skipped = Object.entries(plan.skips || {}).reduce((a, [d, n]) => a + (d <= k ? n : 0), 0);
  return w * sorted.length + sorted.indexOf(dowOf(dateFromKey(k))) + shift + skipped;
}
// "Пропущено": drop today's planned session and move on to the next one; the rest of the plan follows
function canSkipToday() {
  const t = keyOf(new Date());
  if (!plan || done[t] || !isPlanDay(t) || plan.moved?.[t] != null) return false;
  const ps = plannedSession(t);
  return !!ps && (ps.run || planProgress(t).done === 0);
}
function skipToday() {
  const t = keyOf(new Date()), ps = plannedSession(t);
  plan.skips = plan.skips || {}; plan.skipLog = plan.skipLog || {};
  plan.skips[t] = (plan.skips[t] || 0) + 1;
  (plan.skipLog[t] = plan.skipLog[t] || []).push(ps?.title || "");
  Object.keys(planDraft).forEach((key) => { if (key.startsWith(t + "|")) delete planDraft[key]; });
  savePlan();
}
function unskipToday() {
  const t = keyOf(new Date());
  if (!plan?.skips?.[t]) return;
  plan.skips[t]--; plan.skipLog?.[t]?.pop();
  if (!plan.skips[t]) { delete plan.skips[t]; delete plan.skipLog?.[t]; }
  savePlan();
}
// a workout from a future day done today goes on today's date; the future day then offers the next session
function pullToToday(k) {
  const t = keyOf(new Date());
  if (k <= t) return k;
  const ps = plan && isPlanDay(k) ? plannedSession(k) : null;
  if (ps) {
    const idxK = sessionIndex(k);
    plan.moved = plan.moved || {}; plan.extra = plan.extra || {};
    const tp = isPlanDay(t) ? plannedSession(t) : null;
    const tStarted = tp && (!!done[t] || (!tp.run && planProgress(t).done > 0));
    if (tp && !tStarted) { const idxT = sessionIndex(t); plan.moved[t] = idxK; plan.moved[k] = idxT; }   // swap: today's session moves to that day
    else if (!tp) { plan.moved[t] = idxK; plan.extra[t] = (plan.extra[t] || 0) + 1; } // rest day used for training: one extra session
    else plan.extra[t] = (plan.extra[t] || 0) + 1;                                      // today's session is done too: an extra one
    savePlan();
    // hand over weights typed in that day's checklist
    Object.keys(planDraft).forEach((key) => { if (key.startsWith(k + "|")) { planDraft[t + key.slice(k.length)] = planDraft[key]; delete planDraft[key]; } });
  }
  return t;
}
const round25 = (v) => Math.max(2.5, Math.round(v / 2.5) * 2.5);
function bestE1rm(exId, until = todayKey) {
  let best = 0;
  exSessions(exId).filter((s) => s.date <= until && daysBetween(s.date, until) <= 120).forEach((s) => { best = Math.max(best, sessionStats(s.sets).e1rm || 0); });
  return best || null;
}
function bestReps(exId) {
  let b = 0; exSessions(exId).forEach((s) => s.sets.forEach((x) => { b = Math.max(b, x.r || 0); })); return b || null;
}
function runTarget(kind, info) {
  const g = plan.goal === "half" ? 21.1 : 10;
  const prog = Math.min(1, info.week / 44);
  const dl = info.deload ? 0.7 : 1;
  const r1 = (v) => Math.round(v * 2) / 2;
  if (kind === "easy") return { km: r1((3 + 4 * prog) * dl * (g > 15 ? 1.3 : 1)), text: "спокойно, можно говорить" };
  if (kind === "long") return { km: r1((5 + (g * (g > 15 ? 0.9 : 1.2) - 5) * prog) * dl), text: "медленно, ровный темп" };
  if (kind === "tempo") return { km: r1((3 + 5 * prog) * dl), text: "темп чуть быстрее комфортного" };
  const reps = info.phase === "База" ? "6 × 400 м" : info.phase === "Скорость" || info.phase === "Темп" ? "6 × 800 м" : info.phase === "Пик" || info.phase === "Подводка" ? "4 × 1 км" : "8 × 400 м";
  return { km: r1(5 * dl), text: `${info.deload ? "4 × 400 м" : reps}, отдых 2 мин трусцой` };
}
// The session planned for a date (or null).
function plannedSession(k) {
  if (!isPlanDay(k)) return null;
  const info = planWeek(k), tpl = TPL_BY_ID[plan.template];
  const sess = tpl.sessions[sessionIndex(k) % tpl.sessions.length];
  const adj = weekAdjust(info.week);
  if (sess.run) {
    const rt = runTarget(sess.run, info);
    return { k, info, title: sess.title, run: sess.run, km: rt.km, text: rt.text, adj };
  }
  let sc = tpl.fixed && !["Восстановление", "Подводка"].includes(info.phase) ? { ...SCHEME[info.phase], ...tpl.fixed } : SCHEME[info.phase];
  if (planOpt("spine")) sc = { ...sc, r: Math.max(sc.r, 8), pct: Math.min(sc.pct, 0.68) }; // no heavy low-rep work on a sensitive spine
  const sets = Math.max(4, sc.s); // standard: at least 4 sets (deload weeks stay lighter by weight)
  const items = swapForOptions(sess.items).map((id) => {
    const ex = exInfo(id);
    if (ex.kind === "time") return { exId: id, sets: 4, t: Math.round(30 + 60 * Math.min(1, info.week / 40)) * (info.deload ? 0.75 : 1) | 0 };
    if (ex.kind === "bw") {
      const br = bestReps(id);
      return { exId: id, sets, r: br ? Math.max(3, Math.round(br * (info.deload ? 0.6 : 0.8) * adj.f)) : sc.r };
    }
    const e1 = bestE1rm(id);
    const reps = id === "deadlift" && tpl.fixed && !planOpt("spine") ? 5 : sc.r;
    const s = id === "deadlift" && tpl.fixed && !planOpt("spine") ? 1 : sets;
    const teenF = plan.audience === "teen" ? teenAgeFactor(plan.age) : 1;
    return { exId: id, sets: s, r: reps, w: e1 ? round25(e1 * sc.pct * teenF * BLOCK_MULT[info.blockWeek] * adj.f) : null };
  });
  return { k, info, title: sess.title, items, adj };
}
function sessionLines(ps) {
  if (!ps) return [];
  if (ps.run) return [`${ps.title}: ${fmt1(ps.km)} км — ${ps.text}`];
  return ps.items.map((it) => {
    const ex = exInfo(it.exId);
    if (it.t) return `${ex.name}: ${it.sets} × ${fmtTime(it.t)}`;
    if (it.w != null) return `${ex.name}: ${it.sets}×${it.r} · ${fmt1(it.w)} кг`;
    return `${ex.name}: ${it.sets}×${it.r}${ex.kind === "w" ? " · подберите вес с запасом 2 повтора" : ""}`;
  });
}
function speakSession(ps) {
  if (!ps) return "";
  if (ps.run) return `${ps.title}, ${fmt1(ps.km)} километра, ${ps.text}.`;
  return `${ps.title}: ` + ps.items.map((it) => {
    const ex = exInfo(it.exId).name.toLowerCase();
    if (it.t) return `${ex} ${it.sets} по ${spokenTime(it.t)}`;
    return `${ex} ${it.sets} ${plural(it.sets, ["подход", "подхода", "подходов"])} по ${it.r}${it.w != null ? ` с весом ${fmt1(it.w)} кг` : ""}`;
  }).join(", ") + ".";
}
// Log the planned session as done (sets as planned; can be edited afterwards).
function executePlan(k) {
  const ps = plannedSession(k);
  if (!ps) return;
  if (ps.run) {
    const prevDet = details[k] ? { ...details[k] } : null;
    details[k] = { ...(details[k] || {}), type: "run", note: `${fmt1(ps.km)} км, ${ps.title.toLowerCase()}` };
    saveDetails();
    setDay(k, true, { extraUndo: () => { if (prevDet) details[k] = prevDet; else delete details[k]; saveDetails(); } });
    return;
  }
  ps.items.forEach((it) => {
    const sets = Array.from({ length: it.sets }, () => (it.t ? { t: it.t } : it.w != null ? { w: it.w, r: it.r } : { r: it.r }));
    addSets(k, it.exId, sets, { quiet: true });
  });
  showToast(`${ps.title}: записано по плану`);
}

// ---------- checkpoints every 13 weeks ----------
function checkpoints() {
  if (!plan) return [];
  return [13, 26, 39, 52].map((w, i) => ({ n: i + 1, w, date: addDaysKey(plan.start, w * 7 - 1) }));
}
const MAIN_LIFTS = ["bench", "squat", "deadlift", "ohp", "pullup"];
function checkpointCompare() {
  const rows = [];
  (planOpt("spine") ? ["legpress", "hipthrust", "chestrow", "pulldown", "dbpress"] : MAIN_LIFTS).forEach((id) => {
    const before = exSessions(id).filter((s) => s.date < plan.start);
    const after = exSessions(id).filter((s) => s.date >= plan.start);
    if (!before.length && !after.length) return;
    const val = (ss) => { const st = ss.map((s) => sessionStats(s.sets)); const w = Math.max(0, ...st.map((x) => x.topW || 0)); return w ? `${fmt1(w)} кг` : `${Math.max(0, ...ss.map((s) => Math.max(...s.sets.map((x) => x.r || 0))))} повт.`; };
    rows.push([exInfo(id).name, before.length ? val(before) : "—", after.length ? val(after) : "—"]);
  });
  METRICS.forEach((m) => {
    const s = metricSeries(m.id);
    const b = s.filter((e) => e.date <= plan.start).pop() || s[0];
    const a = s[s.length - 1];
    if (!a) return;
    rows.push([`${m.name}, ${m.unit}`, b ? fmt1(b[m.id]) : "—", fmt1(a[m.id])]);
  });
  const tr = doneKeys().filter((k) => k >= plan.start).length;
  rows.push(["Тренировок с начала плана", "", String(tr)]);
  return rows;
}

// ---------- guided warm-up / cool-down (runs in the timer) ----------
function warmupSteps(k = todayKey) {
  const ps = plannedSession(k);
  const spine = planOpt("spine");
  const steps = spine ? [
    ["Плечи: круги руками вперёд и назад", 30], ["Кошка-верблюд плавно, без крайних положений", 45], ["Ягодичный мост без веса", 40],
    ["Птица-собака, по очереди", 60], ["Ходьба на месте", 60],
  ] : [
    ["Вращения головой и плечами", 30], ["Круги руками вперёд и назад", 30], ["Наклоны и повороты корпуса", 30],
    ["Вращения тазом и коленями", 30], ["Приседания без веса", 40], ["Выпады на месте", 40], ["Бег на месте или прыжки", 60],
  ];
  if (ps && ps.run) steps.push(["Лёгкий бег трусцой", 300], ["Высокое бедро и захлёст голени", 60], ["Три ускорения по 20 секунд", 90]);
  else if (ps && ps.items) {
    const top = ps.items.find((it) => it.w);
    if (top) {
      const n = exInfo(top.exId).name.toLowerCase();
      steps.push([spine ? `Разминочный подход: ${n}, лёгкий вес × 12` : `Разминочный подход: ${n}, пустой гриф × 10`, 60], ...(spine ? [[`${n}: ${fmt1(round25(top.w * 0.6))} кг × 8`, 75]] : [[`${n}: ${fmt1(round25(top.w * 0.5))} кг × 5`, 75], [`${n}: ${fmt1(round25(top.w * 0.7))} кг × 3`, 90], [`${n}: ${fmt1(round25(top.w * 0.85))} кг × 1`, 90]]));
    }
  }
  return steps;
}
const COOLDOWN = [
  ["Ходьба, восстанавливаем дыхание", 60], ["Растяжка передней поверхности бедра, правая", 30], ["Растяжка передней поверхности бедра, левая", 30],
  ["Наклон к ногам: задняя поверхность бедра", 40], ["Растяжка ягодиц, правая", 30], ["Растяжка ягодиц, левая", 30],
  ["Грудные мышцы у стены", 30], ["Широчайшие: вытяжение рук вверх", 30], ["Икры у стены", 30], ["Дыхание: вдох на 4, выдох на 6", 60],
];
function startGuided(title, steps) {
  guidedTitle = title;
  guidedPhases = steps.map(([label, dur], i) => ({ kind: i % 2 ? "rest" : "work", label, dur, round: i + 1 }));
  openTimer();
  tMode = "guided";
  resetTimer();
  startTimer();
}

// ---------- plan screen ----------
let draft = null;
function nextMondayKey() { const d = new Date(today); d.setDate(d.getDate() + ((7 - dowOf(d)) % 7 || 7)); return keyOf(d); }
const WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
function h(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function chipRow(items, isOn, onPick) {
  const row = h("div", "chips");
  items.forEach(([id, label]) => {
    const b = h("button", "chip" + (isOn(id) ? " on" : ""), label); b.type = "button";
    b.addEventListener("click", () => onPick(id)); row.appendChild(b);
  });
  return row;
}
function renderPlan() {
  const root = document.getElementById("plan-root");
  if (!root) return;
  root.innerHTML = "";
  if (!plan || draft) { renderBuilder(root); return; }
  const goal = GOAL_BY_ID[plan.goal], tpl = TPL_BY_ID[plan.template];
  const info = planWeek(todayKey);

  // header + timeline
  const head = h("section", "panel plan-head");
  const t = h("div", "plan-title", "План на год");
  const sub = h("div", "plan-sub", info
    ? `Неделя ${info.week + 1} из 52 · фаза «${info.phase}» · блок ${Math.floor(info.phaseWeek / 4) + 1}, неделя ${info.blockWeek + 1} из 4${info.deload ? " (разгрузка)" : ""}`
    : todayKey < plan.start ? `Старт ${shortDate(plan.start)} · ${planDayOrder().map((i) => WD[i]).join(", ")}` : "План на год завершён");
  const bar = h("div", "plan-timeline");
  let acc = 0;
  goal.phases.forEach(([name, len], i) => {
    const seg = h("div", "tl-seg"); seg.style.flex = String(len); seg.style.background = PHASE_COLORS[name] || "#5B8DEF";
    seg.title = `${name}: ${shortDate(phaseDates(i).from)} — ${shortDate(phaseDates(i).to)}`;
    bar.appendChild(seg); acc += len;
  });
  if (info) { const mk = h("div", "tl-mark"); mk.style.left = `${((info.week + 0.5) / 52) * 100}%`; bar.appendChild(mk); }
  const legend = h("div", "tl-legend");
  goal.phases.forEach(([name], i) => {
    const s = h("span"); const dot = h("i"); dot.style.background = PHASE_COLORS[name];
    s.append(dot, `${name} с ${shortDate(phaseDates(i).from)}`); legend.appendChild(s);
  });
  const rows = h("div", "plan-main-rows");
  rows.append(h("div", "plan-main-row", `Основной план: ${goal.name} · ${tpl.name}`));
  rows.appendChild(planOptionsBlock(plan, () => { savePlan(); render(); }));
  head.append(t, sub, bar, legend, rows);
  const adj = info ? weekAdjust(info.week) : null;
  if (adj && adj.note) head.appendChild(h("div", "plan-adjust", adj.note));
  root.appendChild(head);

  // this week: the calendar week (Mon–Sun) around today, then the next workouts after it — both follow skips and moves
  const wk = h("section", "panel");
  const wh = h("div", "panel-head"); wh.append(h("span", "panel-title", "Эта неделя"));
  const now = keyOf(new Date());
  const mon = addDaysKey(now, -dowOf(dateFromKey(now)));
  const planned = (k) => isPlanDay(k) && !!plannedSession(k);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysKey(mon, i)).filter((k) => planned(k) || done[k]);
  const past = weekDays.filter((k) => k <= now && planned(k));
  wh.append(h("span", "panel-meta", past.length ? `выполнено ${Math.round((past.filter((k) => done[k]).length / past.length) * 100)}%` : ""));
  wk.appendChild(wh);
  const dayRow = (k) => {
    const ps = planned(k) ? plannedSession(k) : null;
    const row = h("button", "plan-day"); row.type = "button";
    const st = done[k] ? "done" : k === now ? "today" : k < now ? "missed" : "next";
    row.classList.add(st);
    const left = h("div", "pd-left");
    left.append(h("div", "pd-date", `${WD[dowOf(dateFromKey(k))]}, ${shortDate(k)}`), h("div", "pd-title", ps ? ps.title : "Тренировка вне плана"));
    if (ps) left.appendChild(h("div", "pd-lines", sessionLines(ps).join(" · ")));
    if (plan.skipLog?.[k]?.length) left.appendChild(h("div", "pd-skip", `Пропущено: ${plan.skipLog[k].join(", ")}`));
    const badge = h("span", "pd-badge", { done: "✓ выполнено", today: "сегодня", missed: "пропущено", next: "" }[st]);
    row.append(left, badge);
    row.addEventListener("click", () => openDay(k));
    return row;
  };
  if (weekDays.length) weekDays.forEach((k) => wk.appendChild(dayRow(k)));
  else wk.appendChild(h("div", "dp-line", "На этой неделе тренировок по плану нет"));
  // the next few workouts after this week
  const nextDays = [];
  for (let k = addDaysKey(mon, 7), i = 0; nextDays.length < 4 && i < 42; i++, k = addDaysKey(k, 1)) if (planned(k)) nextDays.push(k);
  if (nextDays.length) {
    wk.appendChild(h("div", "field-label pd-next-h", "Следующие тренировки"));
    nextDays.forEach((k) => wk.appendChild(dayRow(k)));
  }
  root.appendChild(wk);

  // next weeks preview
  if (info && info.week < 51) {
    const nx = h("section", "panel");
    const nh = h("div", "panel-head"); nh.append(h("span", "panel-title", "Следующие недели")); nx.appendChild(nh);
    for (let i = 1; i <= 3 && info.week + i < 52; i++) {
      const fk = addDaysKey(plan.start, (info.week + i) * 7);
      const fi = planWeek(fk);
      const row = h("div", "plan-week-row");
      const dot = h("i"); dot.style.background = PHASE_COLORS[fi.phase];
      row.append(dot, h("span", "", `Неделя ${fi.week + 1}: ${fi.phase}${fi.deload ? ", разгрузка" : ""}`), h("span", "panel-meta", `${shortDate(fk)}`));
      nx.appendChild(row);
    }
    root.appendChild(nx);
  }

  // checkpoints
  const cp = h("section", "panel");
  const ch = h("div", "panel-head"); ch.append(h("span", "panel-title", "Контрольные точки")); cp.appendChild(ch);
  checkpoints().forEach((c) => {
    const row = h("div", "plan-week-row cp-row");
    const passed = c.date <= todayKey;
    row.append(h("i", passed ? "cp-done" : "cp-next"), h("span", "", `Точка ${c.n}: тест силы, замеры, фото двойника`), h("span", "panel-meta", shortDate(c.date)));
    cp.appendChild(row);
  });
  const cmpBtn = h("button", "ghost-btn", "Сравнить «было / стало»"); cmpBtn.type = "button";
  cmpBtn.addEventListener("click", () => openCheckpoint());
  cp.appendChild(cmpBtn);
  root.appendChild(cp);

  // technique in 3D for every exercise of the program
  const tplNow = TPL_BY_ID[plan.template];
  const exIds = tplNow ? [...new Set(tplNow.sessions.flatMap((x) => x.items || []))].filter((id) => typeof has3D === "function" && has3D(id)) : [];
  if (exIds.length) {
    const tq = h("section", "panel");
    const th = h("div", "panel-head"); th.append(h("span", "panel-title", "Техника в 3D")); tq.appendChild(th);
    tq.appendChild(h("div", "hint", "Как выполняется каждое упражнение программы"));
    const wrap = h("div", "demo-chips");
    exIds.forEach((id) => { const c = h("button", "chip demo-chip", exInfo(id).name); c.type = "button"; c.addEventListener("click", () => open3DDemo(id)); wrap.appendChild(c); });
    tq.appendChild(wrap);
    root.appendChild(tq);
  }
  // actions
  const act = h("section", "panel plan-actions");
  const b1 = h("button", "ghost-btn", "Разминка"); b1.type = "button"; b1.addEventListener("click", () => startGuided("Разминка", warmupSteps()));
  const b2 = h("button", "ghost-btn", "Заминка"); b2.type = "button"; b2.addEventListener("click", () => startGuided("Заминка", COOLDOWN));
  const b3 = h("button", "ghost-btn", "Изменить план"); b3.type = "button"; b3.addEventListener("click", () => { draft = { ...plan }; renderPlan(); });
  const b4 = h("button", "ghost-btn danger", "Удалить план"); b4.type = "button";
  b4.addEventListener("click", () => { if (!confirm("Удалить годовой план? Отметки и подходы останутся.")) return; const old = plan; plan = null; savePlan(); render(); showToast("План удалён", () => { plan = old; savePlan(); render(); }); });
  act.append(b1, b2, b3, b4);
  root.appendChild(act);
}
// "Основной план … / Дополнительные опции …" — options sit under a line, apart from the main plan; more options will be added here
function planOptionsBlock(p, onChange) {
  const box = h("div", "plan-opts");
  box.appendChild(h("div", "field-label", "Дополнительные опции"));
  PLAN_OPTIONS.forEach((o) => {
    const on = planOpt(o.id, p);
    const row = h("button", "plan-opt" + (on ? " on" : "")); row.type = "button";
    row.setAttribute("role", "switch"); row.setAttribute("aria-checked", String(on));
    const txt = h("span", "plan-opt-txt"); txt.append(h("b", "", o.name), h("span", "", o.desc));
    row.append(txt, h("span", "plan-opt-sw"));
    row.addEventListener("click", () => {
      p.opts = { ...(p.opts || {}), [o.id]: !on };
      if (o.id === "spine" && on && GOAL_BY_ID[p.goal]?.spine) { p.goal = "fit"; } // an old standalone spine plan becomes a normal one when the option is switched off
      onChange();
    });
    box.appendChild(row);
    if (o.id === "spine" && on) box.appendChild(h("div", "hint spine-note", "При грыже, протрузии или после травмы согласуйте нагрузку с врачом; если упражнение даёт боль — пропустите его. Беговые тренировки остаются: если ударная нагрузка запрещена, выберите силовую программу."));
  });
  return box;
}
function renderBuilder(root) {
  if (!draft) draft = { audience: "any", age: null, goal: "strength", template: "s55", days: [...TPL_BY_ID.s55.days], start: nextMondayKey() };
  const p = h("section", "panel");
  p.append(h("div", "plan-title", "План на год"), h("p", "twin-intro", "Выберите цель и программу — приложение разложит год на фазы по 4 недели (3 недели нагрузки и неделя разгрузки), подставит веса из вашей истории и будет подстраиваться под пропуски и прогресс."));

  p.append(h("div", "field-label", "Для кого программа"));
  p.appendChild(chipRow(AUDIENCES, (id) => draft.audience === id, (id) => {
    draft.audience = id;
    if (id !== "teen") draft.age = null;
    const list = goalsForAudience(id);
    if (!list.some((g) => g.id === draft.goal)) {
      draft.goal = list[0].id;
      draft.template = GOAL_BY_ID[draft.goal].tpl;
      draft.days = [...TPL_BY_ID[draft.template].days];
    }
    renderPlan();
  }));
  if (draft.audience === "women") p.appendChild(h("div", "hint", "Добавлены женские программы с акцентом на ягодицы и ноги — выбор остальных целей тоже доступен."));
  if (draft.audience === "men") p.appendChild(h("div", "hint", "Добавлена мужская программа Push/Pull/Legs — выбор остальных целей тоже доступен."));
  if (draft.audience === "teen") {
    p.appendChild(h("div", "hint", "Для подростков доступна только облегчённая программа: техника и умеренные веса, без предельных нагрузок (рекомендации NSCA по тренировкам детей и подростков)."));
    p.append(h("div", "field-label", "Возраст"));
    const ageInp = document.createElement("input");
    ageInp.type = "number"; ageInp.min = "10"; ageInp.max = "17"; ageInp.step = "1"; ageInp.className = "plan-date";
    ageInp.placeholder = "Возраст (10–17)";
    ageInp.value = draft.age ?? "";
    ageInp.addEventListener("change", () => { const v = Number(ageInp.value); draft.age = v >= 10 && v <= 17 ? v : null; });
    p.appendChild(ageInp);
    p.appendChild(h("div", "hint", "Чем младше возраст, тем мягче будут подставляться веса — программа не позволит разгоняться к предельным весам."));
  }

  const goalsList = goalsForAudience(draft.audience);
  p.append(h("div", "field-label", "Цель"));
  p.appendChild(chipRow(goalsList.map((g) => [g.id, g.name]), (id) => draft.goal === id, (id) => { draft.goal = id; draft.template = GOAL_BY_ID[id].tpl; draft.days = [...TPL_BY_ID[draft.template].days]; renderPlan(); }));
  p.appendChild(h("div", "hint", GOAL_BY_ID[draft.goal].desc));

  p.append(h("div", "field-label", "Программа"));
  // for a teen, only the teen-safe template is offered here too, so switching "Программа" can't bring back a near-max-load split
  const tplList = draft.audience === "teen" ? TEMPLATES.filter((t) => t.id === "teen_full") : TEMPLATES.filter((t) => !t.hidden || t.id === draft.template);
  p.appendChild(chipRow(tplList.map((t) => [t.id, t.name]), (id) => draft.template === id, (id) => { draft.template = id; draft.days = [...TPL_BY_ID[id].days]; renderPlan(); }));
  const tpl = TPL_BY_ID[draft.template];
  p.appendChild(h("div", "hint", tpl.sessions.map((s) => s.run ? s.title : `${s.title}: ${swapForOptions(s.items, draft).map((i) => exInfo(i).name.toLowerCase()).join(", ")}`).join(" · ")));
  p.append(h("div", "field-label", `Дни тренировок · ${draft.days.length} в неделю`));
  p.appendChild(chipRow(WD.map((d, i) => [i, d]), (i) => draft.days.includes(i), (i) => {
    draft.days = draft.days.includes(i) ? draft.days.filter((x) => x !== i) : [...draft.days, i].sort();
    if (!draft.days.length) draft.days = [i];
    renderPlan();
  }));
  p.append(h("div", "field-label", "Начало"));
  const inp = document.createElement("input"); inp.type = "date"; inp.value = draft.start; inp.className = "plan-date";
  inp.addEventListener("change", () => { draft.start = inp.value || draft.start; });
  p.appendChild(inp);
  const goal = GOAL_BY_ID[draft.goal];
  p.appendChild(h("div", "hint", `Фазы: ${goal.phases.map(([n, l]) => `${n} ${l} нед.`).join(" → ")}`));
  p.appendChild(planOptionsBlock(draft, () => renderPlan()));
  const go = h("button", "settings-close", plan ? "Сохранить изменения" : "Построить план на год"); go.type = "button";
  go.addEventListener("click", () => {
    const old = plan;
    plan = { goal: draft.goal, template: draft.template, days: draft.days, start: draft.start, created: todayKey, audience: draft.audience, age: draft.age, opts: { ...(draft.opts || {}) } };
    draft = null; savePlan(); render();
    showToast("План на год построен", () => { plan = old; savePlan(); render(); });
  });
  p.appendChild(go);
  if (plan) { const c = h("button", "ghost-btn", "Отмена"); c.type = "button"; c.addEventListener("click", () => { draft = null; renderPlan(); }); p.appendChild(c); }
  root.appendChild(p);
}
function openCheckpoint() {
  const rows = checkpointCompare();
  const box = document.getElementById("cp-body");
  box.innerHTML = "";
  const tbl = h("div", "cp-table");
  [["", `до ${shortDate(plan.start)}`, "сейчас"], ...rows].forEach((r, i) => r.forEach((c, j) => tbl.appendChild(h("div", (i === 0 ? "h " : "") + (j === 0 ? "n" : "v"), c))));
  box.appendChild(tbl);
  document.getElementById("cp-backdrop").hidden = false;
}
document.getElementById("cp-close").addEventListener("click", () => { document.getElementById("cp-backdrop").hidden = true; });
document.getElementById("cp-twin").addEventListener("click", () => { document.getElementById("cp-backdrop").hidden = true; setTab("cal"); document.getElementById("twin-panel").scrollIntoView({ behavior: "smooth" }); });

// day sheet: planned session block
// planned workout of the day as a checklist of sets: tick what you did, see what is left
function plannedSetOf(it) { return it.t ? { t: it.t } : it.w != null ? { w: it.w, r: it.r } : { r: it.r }; }
function loggedSets(k, exId) { return ((setsLog[k] || []).find((e) => e.ex === exId) || { sets: [] }).sets; }
function planProgress(k) {
  const ps = plannedSession(k);
  if (!ps) return null;
  if (ps.run) return { ps, done: done[k] && details[k]?.type === "run" ? 1 : 0, total: 1 };
  let d = 0, t = 0;
  ps.items.forEach((it) => { t += it.sets; d += Math.min(it.sets, loggedSets(k, it.exId).length); });
  return { ps, done: d, total: t };
}
function exNameBtn(id, cls = "ex-link") {
  const b = h("button", cls, exInfo(id).name); b.type = "button";
  b.setAttribute("aria-label", `История: ${exInfo(id).name}`);
  b.addEventListener("click", (e) => { e.stopPropagation(); openExercise(id); });
  return b;
}
function afterSetChange() { renderDaySets(); syncDayDone(); renderDayPlan(); }
const planDraft = {}, planExtra = {};
function updateSet(k, exId, i, vals) {
  const e = (setsLog[k] || []).find((x) => x.ex === exId);
  if (!e || !e.sets[i]) return;
  e.sets[i] = { ...e.sets[i], ...vals };
  saveSets(); render();
}
// ---------- per-set timer for timed exercises (plank): 3-2-1, countdown to the target, then counts up ----------
let setTimer = null;
function setTimerSay(t) { try { if (typeof speakAlways === "function") speakAlways(t); } catch (e) {} }
function setTimerPaint() {
  const T = setTimer; if (!T) return;
  const b = document.querySelector(`[data-timer="${T.key}"]`); if (!b) return;
  const now = Date.now();
  if (now < T.go) { b.textContent = String(Math.ceil((T.go - now) / 1000)); b.className = "pl-timer prep"; return; }
  const el = Math.floor((now - T.go) / 1000), left = T.target - el;
  b.textContent = left > 0 ? fmtSec(left) : `+${fmtSec(-left)}`;
  b.className = "pl-timer " + (left > 0 ? "run" : "over");
}
function setTimerTick() {
  const T = setTimer; if (!T) return;
  const now = Date.now();
  if (now < T.go) { const n = Math.ceil((T.go - now) / 1000); if (n !== T.lastSaid) { T.lastSaid = n; setTimerSay(String(n)); beep(660, 90); } }
  else {
    if (!T.started) { T.started = true; setTimerSay("Начали"); beep(990, 220); buzz(150); }
    const el = Math.floor((now - T.go) / 1000), left = T.target - el;
    if (left === 10 && T.said10 !== true) { T.said10 = true; setTimerSay("Десять секунд"); }
    if (left <= 3 && left > 0 && T.lastLeft !== left) { T.lastLeft = left; beep(880, 80); }
    if (left === 0 && !T.reached) { T.reached = true; setTimerSay("Время! Держи, если можешь"); beep(1200, 400); buzz([200, 100, 200]); }
  }
  setTimerPaint();
}
function startSetTimer(key, target, onStop) {
  if (setTimer) stopSetTimer(false);
  setTimer = { key, target: Math.max(5, target || 30), go: Date.now() + 3000, onStop, lastSaid: 0 };
  setTimer.iv = setInterval(setTimerTick, 200);
  keepAwake(true, "set");
  setTimerTick();
}
function stopSetTimer(save = true) {
  const T = setTimer; if (!T) return;
  clearInterval(T.iv); setTimer = null;
  keepAwake(false, "set");
  const held = Date.now() > T.go ? Math.round((Date.now() - T.go) / 1000) : 0;
  if (save && held > 0) { setTimerSay(`Стоп. ${spokenTime(held)}`); T.onStop(held); }
  else renderDayPlan();
}

// ---------- rest between sets: starts after each set except the last one of an exercise ----------
const LS_REST = "sport.rest";
let restSec = Number(localStorage.getItem(LS_REST)) || 90;
let rest = null;
function paintRestSetting() { const v = document.getElementById("rest-value"); if (v) v.textContent = `${restSec} с`; }
function changeRestSetting(d) { restSec = Math.max(15, Math.min(600, restSec + d)); localStorage.setItem(LS_REST, String(restSec)); paintRestSetting(); }
document.getElementById("rest-dec").addEventListener("click", () => changeRestSetting(-15));
document.getElementById("rest-inc").addEventListener("click", () => changeRestSetting(15));
paintRestSetting();
function restTick() {
  if (!rest) return;
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  document.getElementById("rest-t").textContent = fmtSec(Math.max(0, left));
  document.getElementById("rest-fill").style.width = `${Math.max(0, Math.min(100, (left / rest.total) * 100))}%`;
  if (left === 10 && !rest.s10) { rest.s10 = true; setTimerSay("Десять секунд"); }
  if (left <= 3 && left > 0 && rest.last !== left) { rest.last = left; beep(880, 90); }
  if (left <= 0) {
    beep(1200, 400); buzz([250, 120, 250]);
    setTimerSay(rest.next ? `Отдых окончен. ${rest.next}` : "Отдых окончен");
    stopRest();
  }
}
function startRest(nextLabel) {
  stopRest();
  rest = { end: Date.now() + restSec * 1000, total: restSec, next: nextLabel };
  document.getElementById("rest-next").textContent = nextLabel ? `далее: ${nextLabel}` : "";
  document.getElementById("rest-bar").hidden = false;
  rest.iv = setInterval(restTick, 250);
  keepAwake(true, "rest");
  restTick();
}
function stopRest() {
  if (!rest) return;
  clearInterval(rest.iv); rest = null;
  document.getElementById("rest-bar").hidden = true;
  keepAwake(false, "rest");
}
document.getElementById("rest-skip").addEventListener("click", stopRest);
document.getElementById("rest-plus").addEventListener("click", () => { if (rest) { rest.end += 15000; rest.total += 15; restTick(); } });
document.getElementById("rest-minus").addEventListener("click", () => { if (rest) { rest.end -= 15000; restTick(); } });

// one row = one set: tick + weight + reps, written straight into the log
function setRow(k, it, i, got, extra) {
  const ex = exInfo(it.exId), isDone = i < got.length, key = `${k}|${it.exId}|${i}`;
  const planned = plannedSetOf(it);
  // value shown: logged → own draft → previous row (logged or draft) → plan
  const prev = (j) => (j < 0 ? null : j < got.length ? got[j] : planDraft[`${k}|${it.exId}|${j}`] || prev(j - 1));
  const v = isDone ? got[i] : planDraft[key] || (i > 0 ? prev(i - 1) : null) || planned;
  const row = h("div", "pl-set" + (isDone ? " on" : "") + (extra ? " extra" : "") + (isAssist(it.exId) ? " assist" : ""));
  const chk = h("button", "pl-check"); chk.type = "button";
  chk.innerHTML = isDone ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : "";
  chk.setAttribute("aria-label", `${ex.name}, подход ${i + 1}: ${isDone ? "выполнено, снять отметку" : "отметить выполненным"}`);
  chk.setAttribute("aria-pressed", isDone ? "true" : "false");
  const lab = h("span", "pl-set-n", extra ? `${i + 1} · доп.` : `Подход ${i + 1}`);
  row.append(chk, lab);
  const fields = h("span", "pl-fields");
  const mkIn = (field, unit, step, val) => {
    const wrap = h("label", "pl-in");
    const inp = document.createElement("input");
    const assist = field === "w" && isAssist(it.exId);
    if (assist) { inp.type = "text"; inp.inputMode = "decimal"; inp.placeholder = "0"; inp.autocomplete = "off"; }
    else { inp.type = "number"; inp.inputMode = field === "w" ? "decimal" : "numeric"; inp.min = "0"; inp.step = step; }
    inp.value = val ?? ""; inp.dataset.f = field;
    inp.setAttribute("aria-label", `${ex.name}, подход ${i + 1}: ${unit}`);
    inp.addEventListener("focus", () => inp.select());
    // carry the value down to the next sets that are not ticked and were not edited by hand
    const carry = () => {
      row.parentElement.querySelectorAll(".pl-set:not(.on)").forEach((r) => {
        const j = Number(r.dataset.i);
        if (j > i && !planDraft[`${k}|${it.exId}|${j}`]) { const o = r.querySelector(`input[data-f="${field}"]`); if (o) o.value = inp.value; }
      });
    };
    inp.addEventListener("input", carry);
    inp.addEventListener("change", () => {
      const num = inp.value === "" ? null : parseKg(inp.value);
      if (isDone) updateSet(k, it.exId, i, { [field]: num });
      else planDraft[key] = { ...(planDraft[key] || v), [field]: num };
      carry();
    });
    if (assist) {
      // ± flips the sign: phone number pads often have no minus key
      const pm = h("button", "pl-sign", "±"); pm.type = "button";
      pm.setAttribute("aria-label", `${ex.name}, подход ${i + 1}: противовес или доп. вес`);
      pm.addEventListener("click", (e) => {
        e.preventDefault();
        const n = parseKg(inp.value) || 0;
        inp.value = n ? String(-n) : "-";
        inp.focus();
        if (n) inp.dispatchEvent(new Event("change"));
        inp.dispatchEvent(new Event("input"));
      });
      wrap.append(pm);
    }
    wrap.append(inp, h("span", "pl-unit", unit));
    fields.appendChild(wrap);
    return inp;
  };
  if (ex.kind === "time" || planned.t != null) mkIn("t", "с", "5", v.t ?? planned.t);
  else {
    if (ex.kind !== "bw" || v.w != null || isAssist(it.exId)) mkIn("w", "кг", "0.5", v.w);
    mkIn("r", "повт.", "1", v.r);
  }
  row.appendChild(fields);
  row.dataset.i = i;
  if (ex.kind === "time" || planned.t != null) {
    // stopwatch / countdown right in the row
    const tb = h("button", "pl-timer"); tb.type = "button"; tb.dataset.timer = key;
    tb.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M18.5 6.5l1.5-1.5"/></svg>';
    tb.setAttribute("aria-label", `${ex.name}, подход ${i + 1}: таймер`);
    tb.addEventListener("click", () => {
      if (setTimer && setTimer.key === key) { stopSetTimer(true); return; }
      const inp = row.querySelector('input[data-f="t"]');
      startSetTimer(key, Number(inp && inp.value) || planned.t, (held) => {
        if (i < got.length) { updateSet(k, it.exId, i, { t: held }); renderDayPlan(); return; }
        // fill the row with the time actually held and tick it
        const cur = [...document.querySelectorAll(`[data-timer="${key}"]`)].pop();
        const r = cur && cur.closest(".pl-set");
        if (r) { const t = r.querySelector('input[data-f="t"]'); if (t) t.value = held; r.querySelector(".pl-check").click(); }
      });
    });
    row.appendChild(tb);
    if (setTimer && setTimer.key === key) setTimeout(setTimerPaint, 0);
  }
  const readRow = (r) => {
    const o = {};
    r.querySelectorAll("input").forEach((inp) => { const n = parseKg(inp.value); if (inp.value !== "" && n != null && inp.value !== "-") o[inp.dataset.f] = n; });
    return o;
  };
  chk.addEventListener("click", () => {
    if (isDone) { removeSet(k, it.exId, i); delete planDraft[key]; renderDayPlan(); syncDayDone(); return; }
    // log this set and any unticked ones above it, with the values typed in each row
    const rows = [...row.parentElement.querySelectorAll(".pl-set")].filter((r) => !r.classList.contains("on") && Number(r.dataset.i) <= i);
    const sets = rows.map(readRow).filter((o) => Object.keys(o).length);
    if (!sets.length) { showToast("Укажите вес или повторы"); return; }
    rows.forEach((r) => delete planDraft[`${k}|${it.exId}|${r.dataset.i}`]);
    if (k > keyOf(new Date())) {
      const t = pullToToday(k);
      addSets(t, it.exId, sets, { quiet: true });
      closeDay(); openDay(t);
      if (sets.length < it.sets) startRest(`${ex.name}, подход ${loggedSets(t, it.exId).length + 1}`);
      showToast("Записано на сегодня. План сдвинулся на одну тренировку вперёд");
      return;
    }
    addSets(k, it.exId, sets, { quiet: true });
    afterSetChange();
    // rest before the next set of the same exercise; none after its last set
    const nowDone = loggedSets(k, it.exId).length;
    if (nowDone < it.sets && k === keyOf(new Date())) startRest(`${ex.name}, подход ${nowDone + 1}`);
    else stopRest();
  });
  return row;
}
let planDayShown = null;
document.getElementById("day-other").addEventListener("click", () => {
  const w = document.getElementById("day-sets-wrap"); w.dataset.open = "1"; renderDayPlan();
  document.getElementById("set-ex").focus();
});
function exCard(k, it, onRemove) {
  const got = loggedSets(k, it.exId), ek = `${k}|${it.exId}`;
  const blk = h("div", "pl-ex" + (got.length >= it.sets ? " done" : ""));
  const head = h("div", "pl-ex-head");
  head.append(exNameBtn(it.exId), h("span", "pl-ex-count", `${Math.min(got.length, it.sets)}/${it.sets}`));
  if (typeof has3D === "function" && has3D(it.exId)) head.appendChild(demoBtn(it.exId));
  if (onRemove) {
    const x = h("button", "pl-ex-x"); x.type = "button"; x.textContent = "✕";
    x.setAttribute("aria-label", `Убрать из тренировки: ${exInfo(it.exId).name}`);
    x.addEventListener("click", onRemove);
    head.appendChild(x);
  }
  blk.appendChild(head);
  if (isAssist(it.exId)) blk.appendChild(h("div", "hint pl-assist-hint", "Вес: «+» — отягощение на поясе, «−» — противовес в гравитроне (кнопка ±). Пусто — свой вес."));
  const n = Math.max(it.sets + (planExtra[ek] || 0), got.length);
  for (let i = 0; i < n; i++) blk.appendChild(setRow(k, it, i, got, i >= it.sets));
  const more = h("button", "pl-more", "+ подход"); more.type = "button";
  more.addEventListener("click", () => { planExtra[ek] = Math.max(planExtra[ek] || 0, got.length - it.sets) + 1; renderDayPlan(); });
  blk.appendChild(more);
  return blk;
}

// ---------- exercises added by hand for today: the same set-by-set checklist (ticks, rest timer, weight carried down) ----------
const LS_ADHOC = "sport.adhoc";
let adhoc = loadJSON(LS_ADHOC, {});
(function pruneAdhoc() { const old = addDaysKey(todayKey, -14); Object.keys(adhoc).forEach((d) => { if (d < old) delete adhoc[d]; }); })();
const saveAdhoc = () => localStorage.setItem(LS_ADHOC, JSON.stringify(adhoc));
function addAdhoc(k, exId, sets, n) {
  const ps = plannedSession(k);
  if (ps && ps.items && ps.items.some((it) => it.exId === exId)) { const ek = `${k}|${exId}`; planExtra[ek] = (planExtra[ek] || 0) + n; return; }
  const list = adhoc[k] || (adhoc[k] = []);
  const ex = list.find((it) => it.exId === exId);
  const base = sets[0] || {};
  if (ex) ex.sets += n;
  else list.push({ exId, sets: n, ...(base.t != null ? { t: base.t } : {}), ...(base.w != null ? { w: base.w } : {}), ...(base.r != null ? { r: base.r } : {}) });
  saveAdhoc();
}
function adhocItems(k) { return adhoc[k] || []; }
function renderAdhoc() {
  let box = document.getElementById("day-adhoc");
  const list = document.getElementById("day-sets");
  if (!box && list) { box = h("div", "day-adhoc"); box.id = "day-adhoc"; list.parentNode.insertBefore(box, list); }
  if (!box) return;
  box.innerHTML = "";
  if (!dayKey) return;
  adhocItems(dayKey).forEach((it) => box.appendChild(exCard(dayKey, it, () => {
    adhoc[dayKey] = adhocItems(dayKey).filter((x) => x !== it);
    if (!adhoc[dayKey].length) delete adhoc[dayKey];
    saveAdhoc(); afterSetChange();
  })));
}
function renderDayPlan() {
  renderAdhoc();
  const box = document.getElementById("day-plan");
  if (!box) return;
  if (planDayShown !== dayKey) { planDayShown = dayKey; const w = document.getElementById("day-sets-wrap"); if (w) w.dataset.open = ""; }
  box.innerHTML = "";
  const pr = dayKey ? planProgress(dayKey) : null;
  const other = document.getElementById("day-other"), wrap = document.getElementById("day-sets-wrap");
  const strength = pr && !pr.ps.run;
  if (other && wrap) {
    const extraLogged = strength && ((setsLog[dayKey] || []).some((e) => !pr.ps.items.some((it) => it.exId === e.ex)) || adhocItems(dayKey).length > 0);
    other.hidden = !strength || extraLogged || wrap.dataset.open === "1";
    wrap.hidden = strength && !extraLogged && wrap.dataset.open !== "1";
    document.getElementById("day-sets-label").textContent = strength ? "Другие упражнения" : "Подходы";
  }
  if (!pr) { box.hidden = true; return; }
  const ps = pr.ps, k = dayKey;
  box.hidden = false;
  box.append(h("div", "field-label", `По плану · ${ps.info.phase}${ps.info.deload ? ", разгрузка" : ""}`), h("div", "dp-title", ps.title));
  const pg = h("div", "dp-progress");
  const all = pr.done >= pr.total;
  pg.append(h("span", all ? "dp-pg-t ok" : "dp-pg-t", ps.run ? (all ? "Выполнено" : "Не выполнено") : all ? "Все подходы выполнены" : `Сделано ${pr.done} из ${pr.total} подходов`));
  const bar = h("div", "dp-bar"); const fill = h("i", ""); fill.style.width = `${Math.round((pr.done / pr.total) * 100)}%`; bar.appendChild(fill); pg.appendChild(bar);
  box.appendChild(pg);
  if (ps.run) box.appendChild(h("div", "dp-line", sessionLines(ps)[0]));
  else {
    ps.items.forEach((it) => box.appendChild(exCard(k, it)));
  }
  if (!all) {
    const b = h("button", "ghost-btn dp-go", pr.done ? "Отметить остальное выполненным" : "Выполнено по плану"); b.type = "button";
    b.addEventListener("click", () => {
      if (k > keyOf(new Date())) {
        const t = pullToToday(k);
        closeDay(); executePlan(t);
        showToast("Записано на сегодня. План сдвинулся на одну тренировку вперёд");
        return;
      }
      if (ps.run) executePlan(k);
      else box.querySelectorAll(".pl-ex").forEach((blk) => { const c = [...blk.querySelectorAll(".pl-set:not(.on) .pl-check")].pop(); if (c) c.click(); });
      dayDraft.done = true; if (!dayDraft.type && details[k]?.type) dayDraft.type = details[k].type;
      renderDaySheet(); afterSetChange();
    });
    box.appendChild(b);
  }
  if (!ps.run) box.appendChild(h("div", "hint dp-hint", "Впишите вес и повторы и поставьте галочку — подход запишется. Значение можно поправить и после отметки."));
}

// medals for the plan
ACHIEVEMENTS.push(
  { id: "pweek", mark: "П", name: "Неделя плана без пропусков", test: () => { if (!plan) return false; for (let w = 0; w < 52; w++) { if (addDaysKey(plan.start, w * 7 + 6) >= todayKey) break; if (weekCompletion(w) === 1) return true; } return false; } },
  { id: "pphase", mark: "Ф", name: "Фаза плана пройдена", test: () => !!(plan && phaseDates(0).to < todayKey) },
  { id: "pcheck", mark: "КТ", name: "Контрольная точка", test: () => !!(plan && checkpoints().some((c) => c.date < todayKey)) },
);
