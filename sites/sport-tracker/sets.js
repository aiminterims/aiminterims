// Strength log: exercises, sets, weights, progress and "next time" suggestions.
// Works by voice (voice.js calls parseWorkoutText) and by hand (day sheet form).
// Uses globals from app.js: done, details, setDay, saveDetails, render, plural, fmt1, shortDate, dateFromKey, todayKey, MS_DAY, EX_RULES, MUSCLES, el, cssVar.

const LS_SETS = "sport.sets";
let setsLog = loadJSON(LS_SETS, {}); // { "2026-12-21": [ { ex: "bench", sets: [ { w: 60, r: 10 } ] } ] }
const saveSets = () => localStorage.setItem(LS_SETS, JSON.stringify(setsLog));

// kind: w = with weight, bw = body weight (reps), time = seconds. inc = step for "add weight next time", kg.
const EXERCISES = [
  // spine-friendly additions (no axial load): chest-supported, seated-machine and floor core work
  { id: "chestrow", name: "Тяга с упором грудью", re: /тяг[а-я]* (с )?упор[а-я]* (в )?груд[а-я]*|тяг[а-я]* лежа на наклонной/, inc: 2, kind: "w" },
  { id: "facepull", name: "Тяга к лицу", re: /тяг[а-я]* к лицу|фейс ?пул[а-я]*/, inc: 1, kind: "w" },
  { id: "machinepress", name: "Жим в тренажёре сидя", re: /жим[а-я]* (в|на) тренажер[а-я]*( сидя)?/, inc: 2.5, kind: "w" },
  { id: "seatedcalf", name: "Икры сидя", re: /икр[а-я]* сидя|подъем[а-я]* на носки сидя/, inc: 5, kind: "w" },
  { id: "sideplank", name: "Боковая планка", re: /боков[а-я]* планк[а-я]*/, inc: 0, kind: "time" },
  { id: "birddog", name: "Птица-собака", re: /птиц[а-я]*[- ]собак[а-я]*|берд ?дог/, inc: 0, kind: "bw" },
  { id: "deadbug", name: "Мёртвый жук", re: /мертв[а-я]* жук[а-я]*/, inc: 0, kind: "bw" },
  { id: "curlup", name: "Скручивания Макгилла", re: /макгилл[а-я]*|керл[- ]?ап/, inc: 0, kind: "bw" },
  { id: "legpress", name: "Жим ногами", re: /жим[а-я]* ногами|жим[а-я]* платформ[а-я]*/, inc: 10, kind: "w" },
  { id: "ohp", name: "Жим стоя", re: /жим[а-я]* (стоя|над голов[а-я]*)|армейск[а-я]*( жим[а-я]*)?/, inc: 2.5, kind: "w" },
  { id: "dbpress", name: "Жим гантелей лёжа", re: /жим[а-я]* гантел[а-я]*( лежа)?/, inc: 2, kind: "w" },
  { id: "incline", name: "Жим на наклонной", re: /жим[а-я]* (на )?наклонн[а-я]*/, inc: 2.5, kind: "w" },
  { id: "french", name: "Французский жим", re: /французск[а-я]*( жим[а-я]*)?/, inc: 1, kind: "w" },
  { id: "bench", name: "Жим лёжа", re: /жим[а-я]*( штанг[а-я]*)?( лежа)?/, inc: 2.5, kind: "w" },
  { id: "squat", name: "Приседания", re: /присед[а-я]*/, inc: 5, kind: "w" },
  { id: "rdl", name: "Румынская тяга", re: /румынск[а-я]*( тяг[а-я]*)?/, inc: 5, kind: "w" },
  { id: "deadlift", name: "Становая тяга", re: /станов[а-я]*( тяг[а-я]*)?/, inc: 5, kind: "w" },
  { id: "dbrow", name: "Тяга гантели", re: /тяг[а-я]* гантел[а-я]*/, inc: 2, kind: "w" },
  { id: "pulldown", name: "Тяга верхнего блока", re: /тяг[а-я]* (верхн[а-я]* |вертикальн[а-я]* )?блок[а-я]*|верхн[а-я]* блок[а-я]*/, inc: 2.5, kind: "w" },
  { id: "cablerow", name: "Тяга горизонтального блока", re: /тяг[а-я]* (нижн[а-я]*|горизонтальн[а-я]*)( блок[а-я]*)?/, inc: 2.5, kind: "w" },
  { id: "row", name: "Тяга штанги в наклоне", re: /тяг[а-я]*( штанг[а-я]*)?( в наклон[а-я]*)?/, inc: 2.5, kind: "w" },
  { id: "pullup", name: "Подтягивания", re: /подтягиван[а-я]*|подтянул[а-я]*/, inc: 2.5, kind: "bw" },
  { id: "pushup", name: "Отжимания", re: /отжиман[а-я]*|отжал[а-я]*/, inc: 0, kind: "bw" },
  { id: "dips", name: "Брусья", re: /брусь[а-я]*|брусья[а-я]*/, inc: 2.5, kind: "bw" },
  { id: "lunge", name: "Выпады", re: /выпад[а-я]*|болгарск[а-я]*/, inc: 2, kind: "w" },
  { id: "curl", name: "Бицепс", re: /бицепс[а-я]*|сгибани[а-я]* рук[а-я]*|молот[а-я]*/, inc: 1, kind: "w" },
  { id: "triceps", name: "Трицепс", re: /трицепс[а-я]*|разгибани[а-я]* рук[а-я]*/, inc: 1, kind: "w" },
  { id: "kbswing", name: "Махи гирей", re: /мах[а-я]* гир[а-я]*|свинг[а-я]*/, inc: 4, kind: "w" },
  { id: "raise", name: "Махи гантелями", re: /мах[а-я]*( гантел[а-я]*)?( в сторон[а-я]*)?/, inc: 1, kind: "w" },
  { id: "fly", name: "Разводка", re: /разводк[а-я]*|бабочк[а-я]*|кроссовер[а-я]*/, inc: 1, kind: "w" },
  { id: "shrug", name: "Шраги", re: /шраг[а-я]*/, inc: 5, kind: "w" },
  { id: "hyper", name: "Гиперэкстензия", re: /гиперэкстенз[а-я]*/, inc: 2.5, kind: "bw" },
  { id: "hipthrust", name: "Ягодичный мост", re: /ягодичн[а-я]*( мост[а-я]*)?/, inc: 5, kind: "w" },
  { id: "legext", name: "Разгибания ног", re: /разгибани[а-я]* ног[а-я]*/, inc: 2.5, kind: "w" },
  { id: "legcurl", name: "Сгибания ног", re: /сгибани[а-я]* ног[а-я]*/, inc: 2.5, kind: "w" },
  { id: "calf", name: "Икры", re: /икр[а-я]*|подъем[а-я]* на носк[а-я]*/, inc: 5, kind: "w" },
  { id: "crunch", name: "Пресс", re: /пресс[а-я]*|скручиван[а-я]*/, inc: 0, kind: "bw" },
  { id: "plank", name: "Планка", re: /планк[а-я]*/, inc: 0, kind: "time" },
  { id: "burpee", name: "Берпи", re: /берпи/, inc: 0, kind: "bw" },
];
const EX_BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
// body-weight moves done with extra weight (+) or in an assisted machine with a counterweight (−)
const ASSIST_EX = ["pullup", "dips"];
const isAssist = (id) => ASSIST_EX.includes(id);
const parseKg = (v) => { const n = Number(String(v).trim().replace(",", ".").replace(/[−–—]/g, "-")); return isNaN(n) ? null : n; };
function exInfo(id) {
  if (EX_BY_ID[id]) return EX_BY_ID[id];
  const name = id.startsWith("c:") ? id.slice(2) : id;
  return { id, name: name.charAt(0).toUpperCase() + name.slice(1), inc: 2.5, kind: "w", custom: true };
}
function exMuscles(id) {
  const t = ` ${exInfo(id).name.toLowerCase().replace(/ё/g, "е")} `;
  for (const [re, m] of EX_RULES) if (new RegExp(re.source).test(t)) return m;
  return {};
}
const MUSCLE_GROUPS = [
  ["all", "Все", null],
  ["chest", "Грудь", ["chest"]],
  ["back", "Спина", ["lats", "traps", "lowerback"]],
  ["legs", "Ноги", ["quads", "hamstrings", "glutes", "calves"]],
  ["shoulders", "Плечи", ["shoulders"]],
  ["arms", "Руки", ["biceps", "triceps", "forearms"]],
  ["abs", "Пресс", ["abs"]],
];
const groupOfMuscle = (m) => (MUSCLE_GROUPS.find((g) => g[2] && g[2].includes(m)) || ["all"])[0];
function exInGroup(id, g) {
  if (g === "all") return true;
  const ids = MUSCLE_GROUPS.find((x) => x[0] === g)[2];
  const m = exMuscles(id);
  return ids.some((k) => (m[k] || 0) >= 0.9);
}

// ---------- parsing spoken or typed sets ----------
// t is normalized text from voice.js normalize(): lower case, digits, " " padded.
function findExercises(t) {
  const found = [], taken = new Array(t.length).fill(false);
  for (const ex of EXERCISES) {
    const re = new RegExp(`(?<= )(?:${ex.re.source})(?= )`, "g");
    let m;
    while ((m = re.exec(t))) {
      const a = m.index, b = a + m[0].length;
      if (taken.slice(a, b).some(Boolean)) continue;
      for (let i = a; i < b; i++) taken[i] = true;
      found.push({ ex, a, b });
    }
  }
  return found.sort((x, y) => x.a - y.a);
}
function parseSetsSegment(seg, ex) {
  let s = ` ${seg} `;
  const sets = [];
  const kgM = s.match(/ (\d+(?:\.\d+)?) (кг|килограмм[а-я]*|кило) /);
  let w0 = kgM ? Number(kgM[1]) : null;
  const eat = (m) => { s = s.slice(0, m.index) + " ".repeat(m[0].length) + s.slice(m.index + m[0].length); };
  const nSets = (() => { const m = s.match(/ (\d+) (подход[а-я]*|сет[а-я]*) /); return m ? Number(m[1]) : null; })();

  if (ex.kind === "time") {
    let m = s.match(/ (\d+(?:\.\d+)?) (минут[а-я]*|мин) /), sec = 0;
    if (m) sec += Number(m[1]) * 60;
    m = s.match(/ (\d+) (секунд[а-я]*|сек) /);
    if (m) sec += Number(m[1]);
    if (/ минуту /.test(s) && !sec) sec = 60;
    if (sec) for (let i = 0; i < (nSets || 1); i++) sets.push({ t: Math.round(sec) });
    return sets;
  }
  // "60 на 10 на 3" = 60 kg × 10 reps × 3 sets
  let m;
  const triple = / (\d+(?:\.\d+)?)(?: кг| килограмм[а-я]*)? на (\d+)(?: раз[а-я]*)? на (\d+) /g;
  while ((m = triple.exec(s))) { for (let i = 0; i < Number(m[3]); i++) sets.push({ w: Number(m[1]), r: Number(m[2]) }); eat(m); triple.lastIndex = 0; }
  // "3 подхода по 10" / "3 по 10" / "3x10"
  const byRe = / (\d+) (?:подход[а-я]* |сет[а-я]* )?(?:по|x|х) (\d+)(?: раз[а-я]*| повтор[а-я]*)?(?: (?:по|с весом|весом) (\d+(?:\.\d+)?)(?: кг| килограмм[а-я]*)?)? /g;
  while ((m = byRe.exec(s))) {
    const n = Number(m[1]), r = Number(m[2]);
    if (n > 10) continue;
    const w = m[3] ? Number(m[3]) : w0;
    for (let i = 0; i < n; i++) sets.push(ex.kind === "bw" && !w ? { r } : { w, r });
    eat(m); byRe.lastIndex = 0;
  }
  // "60 на 10", "60 кг на 8", "3 на 10" (small first number = sets × reps)
  const pairRe = / (\d+(?:\.\d+)?)( кг| килограмм[а-я]*| кило)? на (\d+)(?: раз[а-я]*| повтор[а-я]*)? /g;
  const pairs = [];
  while ((m = pairRe.exec(s))) {
    const a = Number(m[1]), r = Number(m[3]);
    if (!m[2] && a <= 5 && Number.isInteger(a) && ex.kind !== "bw" && !w0) { for (let i = 0; i < a; i++) pairs.push({ w: null, r }); }
    else if (!m[2] && a <= 5 && Number.isInteger(a) && w0) { for (let i = 0; i < a; i++) pairs.push({ w: w0, r }); }
    else pairs.push(ex.kind === "bw" && a <= 5 && !m[2] ? { r } : { w: a, r });
    eat(m); pairRe.lastIndex = 0;
  }
  if (pairs.length === 1 && nSets && nSets > 1) for (let i = 0; i < nSets; i++) sets.push({ ...pairs[0] });
  else sets.push(...pairs);
  if (sets.length) return sets;

  // "10 раз", "по 12 раз 3 подхода", bodyweight list "10 8 7"
  const repsM = s.match(/ (?:по )?(\d+) (раз[а-я]*|повтор[а-я]*|повторени[а-я]*) /);
  if (repsM) {
    const r = Number(repsM[1]);
    for (let i = 0; i < (nSets || 1); i++) sets.push(ex.kind === "bw" && !w0 ? { r } : { w: w0, r });
    return sets;
  }
  if (ex.kind === "bw") {
    const nums = [...s.matchAll(/ (\d+)(?= )/g)].map((x) => Number(x[1])).filter((n, i, a) => n > 0 && n <= 200 && !(nSets && n === nSets));
    const clean = s.replace(/ (\d+) (подход[а-я]*|сет[а-я]*) /, " ");
    const nums2 = [...clean.matchAll(/ (\d+)(?= )/g)].map((x) => Number(x[1])).filter((n) => n > 0 && n <= 200 && n !== w0);
    if (nums2.length === 1 && nSets) for (let i = 0; i < nSets; i++) sets.push({ r: nums2[0] });
    else nums2.forEach((r) => sets.push(w0 ? { w: w0, r } : { r }));
    void nums;
    return sets;
  }
  if (w0 != null) for (let i = 0; i < (nSets || 1); i++) sets.push({ w: w0, r: null });
  return sets;
}
// Returns [{ exId, sets }] found in a normalized phrase.
function parseWorkoutText(t) {
  const found = findExercises(t);
  return found.map((f, i) => {
    const seg = t.slice(f.b, i + 1 < found.length ? found[i + 1].a : t.length);
    return { exId: f.ex.id, sets: parseSetsSegment(seg, f.ex) };
  });
}
// "ещё подход 80 на 6" without the exercise name → sets for a generic weighted exercise
function parseLooseSets(t) { return parseSetsSegment(t, { kind: "w" }); }

// ---------- stats ----------
function exSessions(id) {
  const out = [];
  Object.keys(setsLog).sort().forEach((d) => {
    const sets = setsLog[d].filter((e) => e.ex === id).flatMap((e) => e.sets);
    if (sets.length) out.push({ date: d, sets });
  });
  return out;
}
function sessionStats(sets) {
  const ws = sets.filter((x) => x.w != null);
  const topW = ws.length ? Math.max(...ws.map((x) => x.w)) : null;
  const atTop = topW != null ? sets.filter((x) => x.w === topW) : sets;
  const reps = sets.reduce((a, x) => a + (x.r || 0), 0);
  const volume = ws.reduce((a, x) => a + Math.max(0, x.w) * (x.r || 0), 0); // a counterweight (negative) adds no volume
  const e1rm = ws.filter((x) => x.r && x.r <= 15).reduce((a, x) => Math.max(a, x.w * (1 + x.r / 30)), 0) || null;
  const maxT = Math.max(0, ...sets.map((x) => x.t || 0)) || null;
  return { topW, atTop, reps, volume, e1rm, maxT, n: sets.length };
}
const kg = (v) => `${fmt1(v)} кг`;
function fmtSets(sets) {
  if (!sets.length) return "";
  if (sets[0].t != null) return sets.map((x) => fmtTime(x.t)).join(", ");
  const groups = [];
  sets.forEach((x) => {
    const g = groups[groups.length - 1];
    if (g && g.w === x.w && g.r === x.r) g.n++; else groups.push({ w: x.w, r: x.r, n: 1 });
  });
  return groups.map((g) => {
    if (g.w != null && g.n === 1) return g.r != null ? `${kg(g.w)} × ${g.r}` : kg(g.w);
    const reps = g.r != null ? `${g.n > 1 ? `${g.n}×` : ""}${g.r}` : `${g.n} ${plural(g.n, ["подход", "подхода", "подходов"])}`;
    return g.w != null ? `${reps} · ${kg(g.w)}` : reps;
  }).join(", ");
}
function fmtSetsSpeech(sets) {
  if (!sets.length) return "";
  if (sets[0].t != null) return sets.map((x) => spokenTime(x.t)).join(", ");
  const groups = [];
  sets.forEach((x) => { const g = groups[groups.length - 1]; if (g && g.w === x.w && g.r === x.r) g.n++; else groups.push({ w: x.w, r: x.r, n: 1 }); });
  return groups.map((g) => {
    const head = g.n > 1 ? `${g.n} ${plural(g.n, ["подход", "подхода", "подходов"])}${g.r != null ? ` по ${g.r}` : ""}` : g.r != null ? `${g.r} ${plural(g.r, ["раз", "раза", "раз"])}` : "один подход";
    return g.w != null ? `${head} с весом ${fmt1(g.w)} кг` : head;
  }).join(", ");
}
const fmtTime = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s} с`);
const spokenTime = (s) => (s >= 60 ? `${Math.floor(s / 60)} мин${s % 60 ? ` ${s % 60} сек` : ""}` : `${s} секунд`);

// Double progression: if every working set hit the planned reps → add weight; else keep weight and add reps.
function suggestNext(id) {
  const ex = exInfo(id), ss = exSessions(id);
  if (!ss.length) return null;
  const last = ss[ss.length - 1].sets, st = sessionStats(last);
  if (ex.kind === "time" || st.maxT) {
    const t = (st.maxT || 30) + 15;
    return { sets: Array.from({ length: Math.max(4, last.length) }, () => ({ t })), why: "добавьте 15 секунд" };
  }
  const working = st.topW != null ? st.atTop : last;
  const target = Math.max(...working.map((x) => x.r || 0));
  const allHit = working.every((x) => (x.r || 0) >= target) && target > 0;
  const n = Math.max(4, working.length); // standard: 4 sets
  if (st.topW == null) { // bodyweight
    if (target >= 15 && ex.inc) return { sets: Array.from({ length: n }, () => ({ w: ex.inc * 2, r: 8 })), why: "много повторов — пора добавить отягощение" };
    if (!allHit) return { sets: Array.from({ length: n }, () => ({ r: target })), why: "доделайте все подходы на это число повторов" };
    return { sets: Array.from({ length: n }, () => ({ r: target + 1 })), why: "добавьте по одному повтору" };
  }
  if (!target) return { sets: Array.from({ length: n }, (_, i) => ({ w: (working[i] || working[working.length - 1]).w, r: null })), why: "запишите повторы, чтобы приложение могло подсказать" };
  if (allHit && target >= 12) return { sets: Array.from({ length: n }, () => ({ w: st.topW + ex.inc, r: 8 })), why: "повторов уже 12 — повышаем вес и начинаем с 8" };
  if (allHit) return { sets: Array.from({ length: n }, () => ({ w: st.topW + (ex.inc || 2.5), r: target })), why: `все подходы выполнены — добавьте ${fmt1(ex.inc || 2.5)} кг` };
  return { sets: Array.from({ length: n }, () => ({ w: st.topW, r: target })), why: "вес оставьте, добейте все подходы до плана" };
}
function compareToPrev(id, date) {
  const ss = exSessions(id).filter((s) => s.date <= date);
  const cur = ss.find((s) => s.date === date), prev = ss.filter((s) => s.date < date).pop();
  if (!cur || !prev) return null;
  const a = sessionStats(cur.sets), b = sessionStats(prev.sets);
  const allPrev = exSessions(id).filter((s) => s.date < date).map((s) => sessionStats(s.sets));
  const rec = a.topW != null ? a.topW > Math.max(0, ...allPrev.map((x) => x.topW || 0)) : a.reps > Math.max(0, ...allPrev.map((x) => x.reps));
  return {
    prev, dW: a.topW != null && b.topW != null ? Math.round((a.topW - b.topW) * 10) / 10 : null,
    dVol: b.volume ? Math.round(((a.volume - b.volume) / b.volume) * 100) : null,
    dReps: a.reps - b.reps, record: rec,
  };
}

// ---------- writing ----------
function addSets(date, exId, sets, { quiet = false } = {}) {
  if (!sets.length) return;
  const before = JSON.stringify(setsLog[date] || null), wasDone = !!done[date], prevDet = details[date] ? { ...details[date] } : null;
  setsLog[date] = setsLog[date] || [];
  const e = setsLog[date].find((x) => x.ex === exId);
  if (e) e.sets.push(...sets); else setsLog[date].push({ ex: exId, sets: sets.map((x) => ({ ...x })) });
  saveSets();
  if (!details[date]?.type) { details[date] = { ...(details[date] || {}), type: "gym" }; saveDetails(); }
  const undo = () => {
    const b = JSON.parse(before); if (b) setsLog[date] = b; else delete setsLog[date]; saveSets();
    if (prevDet) details[date] = prevDet; else delete details[date]; saveDetails();
  };
  if (!wasDone) setDay(date, true, { quiet, extraUndo: undo });
  else { render(); if (!quiet) showToast(`${exInfo(exId).name}: записано`, () => { undo(); render(); }); }
  return undo;
}
function removeSet(date, exId, idx) {
  const e = (setsLog[date] || []).find((x) => x.ex === exId);
  if (!e) return;
  const removed = e.sets.splice(idx, 1)[0];
  if (!e.sets.length) setsLog[date] = setsLog[date].filter((x) => x !== e);
  if (!setsLog[date].length) delete setsLog[date];
  saveSets(); render(); renderDaySets(); if (typeof renderDayPlan === "function") renderDayPlan();
  showToast("Подход удалён", () => {
    setsLog[date] = setsLog[date] || [];
    let x = setsLog[date].find((y) => y.ex === exId);
    if (!x) { x = { ex: exId, sets: [] }; setsLog[date].push(x); }
    x.sets.splice(idx, 0, removed); saveSets(); render(); renderDaySets(); if (typeof renderDayPlan === "function") renderDayPlan();
  });
}

// ---------- day sheet: sets for the open day ----------
function renderDaySets() {
  const box = document.getElementById("day-sets");
  if (!box || !dayKey) return;
  box.innerHTML = "";
  // on a plan day the planned exercises live in the checklist above; here only the rest
  const ps = typeof plannedSession === "function" ? plannedSession(dayKey) : null;
  const planned = new Set(ps && ps.items ? ps.items.map((it) => it.exId) : []);
  if (typeof adhocItems === "function") adhocItems(dayKey).forEach((it) => planned.add(it.exId)); // shown as a checklist above
  (setsLog[dayKey] || []).filter((e) => !planned.has(e.ex)).forEach((e) => {
    const row = document.createElement("div"); row.className = "dset";
    const name = document.createElement("button"); name.type = "button"; name.className = "dset-name ex-link"; name.textContent = exInfo(e.ex).name;
    name.setAttribute("aria-label", `История: ${exInfo(e.ex).name}`);
    name.addEventListener("click", () => openExercise(e.ex));
    const chips = document.createElement("div"); chips.className = "dset-chips";
    e.sets.forEach((x, i) => {
      const c = document.createElement("button"); c.type = "button"; c.className = "set-chip";
      c.textContent = x.t != null ? fmtTime(x.t) : x.w != null ? `${fmt1(x.w)}×${x.r ?? "?"}` : `${x.r}`;
      c.title = "Удалить подход"; c.setAttribute("aria-label", `Подход ${i + 1}: ${c.textContent}. Удалить`);
      c.addEventListener("click", () => removeSet(dayKey, e.ex, i));
      chips.appendChild(c);
    });
    const more = document.createElement("button"); more.type = "button"; more.className = "set-chip add"; more.textContent = "+ подход";
    more.addEventListener("click", () => { addSets(dayKey, e.ex, [{ ...e.sets[e.sets.length - 1] }], { quiet: true }); renderDaySets(); syncDayDone(); });
    chips.appendChild(more);
    row.append(name, chips);
    box.appendChild(row);
  });
}
function syncDayDone() {
  if (typeof dayDraft !== "undefined" && dayDraft && dayKey && done[dayKey]) { dayDraft.done = true; if (!dayDraft.type && details[dayKey]?.type) dayDraft.type = details[dayKey].type; renderDaySheet(); }
}
function exIdFromName(name) {
  const t = ` ${name.toLowerCase().replace(/ё/g, "е").trim()} `;
  const exact = EXERCISES.find((e) => e.name.toLowerCase().replace(/ё/g, "е") === t.trim() || (typeof tr === "function" && tr(e.name).toLowerCase() === t.trim()));
  if (exact) return exact.id;
  const f = findExercises(t)[0];
  return f ? f.ex.id : `c:${name.trim().toLowerCase()}`;
}
function prefillFromSuggestion() {
  const name = document.getElementById("set-ex").value.trim();
  if (!name) return;
  const sg = suggestNext(exIdFromName(name));
  if (!sg) return;
  const x = sg.sets[0];
  if (x.w != null && !document.getElementById("set-w").value) document.getElementById("set-w").value = x.w;
  if (x.r != null && !document.getElementById("set-r").value) document.getElementById("set-r").value = x.r;
  document.getElementById("set-n").value = sg.sets.length;
  document.getElementById("set-hint").textContent = `Совет: ${fmtSets(sg.sets)} — ${sg.why}`;
}
(function initDayForm() {
  const dl = document.getElementById("ex-list");
  EXERCISES.forEach((e) => { const o = document.createElement("option"); o.value = typeof tr === "function" ? tr(e.name) : e.name; dl.appendChild(o); });
  document.getElementById("set-ex").addEventListener("change", prefillFromSuggestion);
  document.getElementById("set-add").addEventListener("click", () => {
    const name = document.getElementById("set-ex").value.trim();
    const w = parseKg(document.getElementById("set-w").value) ?? NaN;
    const r = parseInt(document.getElementById("set-r").value, 10);
    const n = Math.max(1, Math.min(20, parseInt(document.getElementById("set-n").value, 10) || 1));
    if (!name) { document.getElementById("set-hint").textContent = "Укажите упражнение"; return; }
    const wOk = w > 0 || (w < 0 && ["pullup", "dips"].some((x) => x === exIdFromName(name)));
    if (!(r > 0) && !wOk) { document.getElementById("set-hint").textContent = "Укажите вес или повторы"; return; }
    const id = exIdFromName(name), ex = exInfo(id);
    const set = ex.kind === "time" ? { t: r } : { ...(w > 0 || (w < 0 && isAssist(id)) ? { w: Math.round(w * 10) / 10 } : {}), r: r > 0 ? r : null };
    if (set.w == null && ex.kind !== "time") delete set.w;
    ["set-w", "set-r", "set-ex"].forEach((f) => { document.getElementById(f).value = ""; });
    document.getElementById("set-n").value = 4;
    if (dayKey === keyOf(new Date()) && typeof addAdhoc === "function") {
      // today: a checklist of n sets — tick each one, rest timer runs between them, weight carries down
      addAdhoc(dayKey, id, [set], n);
      document.getElementById("set-hint").textContent = `${ex.name}: отмечайте подходы галочкой`;
      renderDaySets(); renderDayPlan();
      return;
    }
    addSets(dayKey, id, Array.from({ length: n }, () => ({ ...set })), { quiet: true });
    const cmp = compareToPrev(id, dayKey);
    document.getElementById("set-hint").textContent = cmp && cmp.record ? `${ex.name}: новый рекорд!` : `${ex.name}: записано`;
    renderDaySets(); syncDayDone();
  });
})();

// ---------- main panel: exercises & progress ----------
let exGroup = "all";
function renderExercises() {
  const chipsBox = document.getElementById("ex-groups");
  if (!chipsBox) return;
  if (typeof muscleSel !== "undefined" && muscleSel) exGroup = groupOfMuscle(muscleSel);
  chipsBox.innerHTML = "";
  MUSCLE_GROUPS.forEach(([id, name]) => {
    const b = document.createElement("button"); b.type = "button";
    b.className = "chip" + (exGroup === id ? " on" : ""); b.textContent = name;
    b.addEventListener("click", () => { exGroup = id; if (typeof muscleSel !== "undefined") muscleSel = null; render(); });
    chipsBox.appendChild(b);
  });
  const ids = [...new Set(Object.values(setsLog).flat().map((e) => e.ex))];
  const rows = ids.filter((id) => exInGroup(id, exGroup)).map((id) => ({ id, ss: exSessions(id) }))
    .sort((a, b) => b.ss[b.ss.length - 1].date.localeCompare(a.ss[a.ss.length - 1].date));
  const list = document.getElementById("ex-list-main");
  list.innerHTML = "";
  document.getElementById("ex-meta").textContent = ids.length ? `${ids.length} ${plural(ids.length, ["упражнение", "упражнения", "упражнений"])}` : "";
  if (!rows.length) {
    const p = document.createElement("div"); p.className = "chart-empty";
    p.textContent = ids.length ? "В этой группе мышц пока нет упражнений" : "Скажите тренеру: «Жим лёжа 60 на 10, три подхода» — или добавьте подходы в окне дня (долгое нажатие на день)";
    list.appendChild(p); return;
  }
  rows.forEach(({ id, ss }) => {
    const last = ss[ss.length - 1];
    const cmp = compareToPrev(id, last.date);
    const sg = suggestNext(id);
    const row = document.createElement("button"); row.type = "button"; row.className = "ex-row";
    const top = document.createElement("div"); top.className = "ex-top";
    const n = document.createElement("span"); n.className = "ex-name"; n.textContent = exInfo(id).name;
    const badge = document.createElement("span"); badge.className = "ex-badge";
    if (cmp) {
      if (cmp.record) { badge.textContent = "рекорд"; badge.classList.add("up"); }
      else if (cmp.dW) { badge.textContent = `${cmp.dW > 0 ? "+" : "−"}${fmt1(Math.abs(cmp.dW))} кг`; badge.classList.add(cmp.dW > 0 ? "up" : "down"); }
      else if (cmp.dReps) { badge.textContent = `${cmp.dReps > 0 ? "+" : "−"}${Math.abs(cmp.dReps)} повт.`; badge.classList.add(cmp.dReps > 0 ? "up" : "down"); }
      else badge.textContent = "как в прошлый раз";
    }
    top.append(n, badge);
    const sub = document.createElement("div"); sub.className = "ex-sub";
    sub.textContent = `${last.date === todayKey ? "сегодня" : shortDate(last.date)} · ${fmtSets(last.sets)}`;
    row.append(top, sub);
    if (sg) { const nx = document.createElement("div"); nx.className = "ex-next"; nx.textContent = `Дальше: ${fmtSets(sg.sets)}`; row.appendChild(nx); }
    row.addEventListener("click", () => openExercise(id));
    list.appendChild(row);
  });
}

// ---------- exercise sheet: history, records, chart, suggestion ----------
let exOpen = null;
function openExercise(id) {
  hideToast();
  exOpen = id;
  const ex = exInfo(id), ss = exSessions(id);
  document.getElementById("exs-title").textContent = ex.name;
  const stats = ss.map((s) => ({ ...sessionStats(s.sets), date: s.date }));
  const rec = document.getElementById("exs-records");
  rec.innerHTML = "";
  const addRec = (v, l) => { const d = document.createElement("div"); const b = document.createElement("b"); b.textContent = v; const s = document.createElement("span"); s.textContent = l; d.append(b, s); rec.appendChild(d); };
  if (ex.kind === "time" || stats.some((x) => x.maxT)) addRec(fmtTime(Math.max(...stats.map((x) => x.maxT || 0))), "лучшее время");
  else if (stats.some((x) => x.topW != null)) {
    addRec(kg(Math.max(...stats.map((x) => x.topW || 0))), "макс. вес");
    const e1 = Math.max(...stats.map((x) => x.e1rm || 0));
    if (e1) addRec(kg(Math.round(e1 * 2) / 2), "1ПМ (оценка)");
    addRec(`${Math.round(Math.max(...stats.map((x) => x.volume))).toLocaleString(LOCALE)} кг`, "макс. объём");
  } else {
    addRec(String(Math.max(...ss.map((s) => Math.max(...s.sets.map((x) => x.r || 0))))), "макс. повторов");
    addRec(String(Math.max(...stats.map((x) => x.reps))), "повторов за трен.");
  }
  addRec(String(ss.length), plural(ss.length, ["тренировка", "тренировки", "тренировок"]));

  // chart: top weight (or reps / time) per session
  const box = document.getElementById("exs-chart");
  box.innerHTML = "";
  const val = (x) => (x.maxT ? x.maxT : x.topW != null ? x.topW : x.reps);
  if (stats.length >= 2) {
    const W = 340, H = 120, pl = 30, pr = 8, pt = 10, pb = 18;
    const vs = stats.map(val); let lo = Math.min(...vs), hi = Math.max(...vs);
    const pad = Math.max(1, (hi - lo) * 0.15); lo -= pad; hi += pad;
    const X = (i) => pl + (i / (stats.length - 1)) * (W - pl - pr);
    const Y = (v) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Прогресс: ${vs.map(fmt1).join(", ")}` });
    [hi - pad, lo + pad].forEach((v) => {
      svg.appendChild(el("line", { x1: pl, x2: W - pr, y1: Y(v), y2: Y(v), stroke: cssVar("--border"), "stroke-width": 1 }));
      svg.appendChild(el("text", { x: pl - 5, y: Y(v) + 3, "text-anchor": "end" }, fmt1(v)));
    });
    const d = vs.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
    svg.appendChild(el("path", { d, fill: "none", stroke: cssVar("--done"), "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    vs.forEach((v, i) => svg.appendChild(el("circle", { cx: X(i), cy: Y(v), r: i === vs.length - 1 ? 4 : 2.5, fill: i === vs.length - 1 ? cssVar("--ink") : cssVar("--done") })));
    svg.appendChild(el("text", { x: pl, y: H - 3, "text-anchor": "start" }, shortDate(stats[0].date)));
    svg.appendChild(el("text", { x: W - pr, y: H - 3, "text-anchor": "end" }, shortDate(stats[stats.length - 1].date)));
    box.appendChild(svg);
    const cap = document.createElement("div"); cap.className = "chart-cap";
    cap.textContent = stats.some((x) => x.maxT) ? "Лучшее время за тренировку" : stats.some((x) => x.topW != null) ? "Рабочий вес по тренировкам" : "Повторов за тренировку";
    box.appendChild(cap);
  } else {
    const p = document.createElement("div"); p.className = "chart-empty"; p.textContent = "График появится после второй тренировки с этим упражнением"; box.appendChild(p);
  }

  const sg = suggestNext(id);
  document.getElementById("exs-next").textContent = sg ? `${fmtSets(sg.sets)}` : "—";
  document.getElementById("exs-why").textContent = sg ? sg.why.charAt(0).toUpperCase() + sg.why.slice(1) : "";

  // how often
  const fq = document.getElementById("exs-freq");
  fq.innerHTML = "";
  if (ss.length) {
    const first = ss[0].date, last = ss[ss.length - 1].date;
    const ago = Math.round((dateFromKey(todayKey) - dateFromKey(last)) / 864e5);
    const weeks = Math.max(1, (dateFromKey(todayKey) - dateFromKey(first)) / (7 * 864e5));
    const in30 = ss.filter((s) => s.date >= addDaysKey(todayKey, -29)).length;
    const setsTotal = ss.reduce((a, s) => a + s.sets.length, 0);
    const cell = (v, l) => { const d = document.createElement("div"); const b = document.createElement("b"); b.textContent = v; const t = document.createElement("span"); t.textContent = l; d.append(b, t); fq.appendChild(d); };
    cell(ago === 0 ? "сегодня" : ago === 1 ? "вчера" : `${ago} ${plural(ago, ["день", "дня", "дней"])} назад`, "последний раз");
    cell(ss.length < 2 ? "—" : `${fmt1(Math.round((ss.length / weeks) * 10) / 10)} в неделю`, "в среднем");
    cell(`${in30} ${plural(in30, ["раз", "раза", "раз"])}`, "за 30 дней");
    cell(String(setsTotal), `${plural(setsTotal, ["подход", "подхода", "подходов"])} всего, с ${shortDate(first)}`);
  }

  // full history, newest first, grouped by month; a row opens that day
  const hist = document.getElementById("exs-history");
  hist.innerHTML = "";
  let month = "";
  [...ss].reverse().forEach((s) => {
    const m = s.date.slice(0, 7);
    if (m !== month) {
      month = m;
      const t = new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric" }).format(dateFromKey(s.date)).replace(/\s*г\.?$/, "");
      const hd = document.createElement("div"); hd.className = "hist-month"; hd.textContent = t.charAt(0).toUpperCase() + t.slice(1);
      hist.appendChild(hd);
    }
    const st = sessionStats(s.sets);
    const r = document.createElement("button"); r.type = "button"; r.className = "body-row hist-row";
    const a = document.createElement("span"); a.className = "when"; a.textContent = s.date === todayKey ? "сегодня" : shortDate(s.date);
    const b = document.createElement("span"); b.className = "vals";
    const bb = document.createElement("b"); bb.textContent = s.sets.map((x) => (x.t != null ? fmtTime(x.t) : x.w != null ? `${fmt1(x.w)}×${x.r ?? "?"}` : `${x.r}`)).join("  ");
    const sub = document.createElement("span"); sub.className = "hist-sub";
    sub.textContent = [`${s.sets.length} ${plural(s.sets.length, ["подход", "подхода", "подходов"])}`, st.volume ? `${Math.round(st.volume).toLocaleString(LOCALE)} кг` : st.reps ? `${st.reps} повт.` : ""].filter(Boolean).join(" · ");
    b.append(bb, sub);
    const c = document.createElement("span"); c.className = "hist-go"; c.textContent = "›";
    r.append(a, b, c);
    r.setAttribute("aria-label", `${a.textContent}: ${bb.textContent}. Открыть день`);
    r.addEventListener("click", () => { closeExercise(); openDay(s.date); });
    hist.appendChild(r);
  });
  document.getElementById("exs-backdrop").hidden = false;
}
function closeExercise() { document.getElementById("exs-backdrop").hidden = true; exOpen = null; }
document.getElementById("exs-close").addEventListener("click", closeExercise);
document.getElementById("exs-backdrop").addEventListener("click", (e) => { if (e.target.id === "exs-backdrop") closeExercise(); });
document.getElementById("exs-log").addEventListener("click", () => {
  const id = exOpen; closeExercise(); openDay(todayKey);
  document.getElementById("set-ex").value = typeof tr === "function" ? tr(exInfo(id).name) : exInfo(id).name;
  ["set-w", "set-r"].forEach((f) => { document.getElementById(f).value = ""; });
  prefillFromSuggestion();
  document.getElementById("set-form").scrollIntoView({ block: "center" });
});

render();
