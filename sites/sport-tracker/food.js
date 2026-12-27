// Food diary: calories in (meals) against calories out (base metabolism + workouts).
// Entries per day in sport.food, own products in sport.foods, profile for the base metabolism in sport.foodProfile.
// Products: a built-in list of common foods, the person's own, recent ones, and Open Food Facts (search and barcode).

const LS_FOOD = "sport.food", LS_FOODS = "sport.foods", LS_FOODPROF = "sport.foodProfile";
let foodLog = loadJSON(LS_FOOD, {});
let myFoods = loadJSON(LS_FOODS, []);
let foodProf = loadJSON(LS_FOODPROF, {});
const saveFood = () => localStorage.setItem(LS_FOOD, JSON.stringify(foodLog));
const saveMyFoods = () => localStorage.setItem(LS_FOODS, JSON.stringify(myFoods));
const saveFoodProf = () => localStorage.setItem(LS_FOODPROF, JSON.stringify(foodProf));

const MEALS = [
  { id: "breakfast", name: "Завтрак" }, { id: "lunch", name: "Обед" }, { id: "dinner", name: "Ужин" }, { id: "snack", name: "Перекус" },
];
// per 100 g: kcal, protein, fat, carbs; g = a usual portion. Approximate reference values.
let FOOD_REF = [
  ["Гречка варёная", 110, 4.2, 1.1, 21.3, 200], ["Рис варёный", 116, 2.2, 0.5, 24.9, 200], ["Овсяные хлопья", 352, 12.3, 6.1, 59.5, 60],
  ["Макароны варёные", 112, 3.5, 0.4, 23.2, 200], ["Картофель варёный", 82, 2, 0.4, 16.7, 200], ["Хлеб пшеничный", 245, 8.1, 3, 48, 30],
  ["Хлеб ржаной", 210, 6.6, 1.2, 40, 30], ["Куриная грудка варёная", 137, 29.8, 1.8, 0.5, 150], ["Индейка, филе", 114, 24, 1.5, 0, 150],
  ["Говядина варёная", 254, 25.8, 16.8, 0, 150], ["Лосось", 208, 20, 13, 0, 150], ["Минтай", 72, 15.9, 0.9, 0, 150],
  ["Тунец консервированный", 116, 25.5, 1, 0, 100], ["Яйцо куриное", 157, 12.7, 11.5, 0.7, 55], ["Яичный белок", 44, 11, 0, 0.7, 33],
  ["Творог 5%", 121, 17.2, 5, 1.8, 180], ["Творог обезжиренный", 71, 16.5, 0, 1.3, 180], ["Молоко 2,5%", 52, 2.8, 2.5, 4.7, 250],
  ["Кефир 1%", 40, 3, 1, 4, 250], ["Йогурт греческий 2%", 66, 9, 2, 3.6, 150], ["Сыр твёрдый", 350, 25, 27, 0, 30],
  ["Масло сливочное", 717, 0.8, 81, 0.8, 10], ["Масло оливковое", 898, 0, 99.8, 0, 10], ["Банан", 96, 1.5, 0.5, 21.8, 120],
  ["Яблоко", 47, 0.4, 0.4, 9.8, 150], ["Апельсин", 43, 0.9, 0.2, 8.1, 150], ["Огурец", 14, 0.8, 0.1, 2.5, 100],
  ["Помидор", 20, 0.6, 0.2, 4.2, 100], ["Брокколи", 34, 2.8, 0.4, 6.6, 150], ["Авокадо", 160, 2, 14.7, 8.5, 100],
  ["Грецкие орехи", 654, 15.2, 65.2, 7, 30], ["Миндаль", 609, 18.6, 53.7, 13, 30], ["Арахисовая паста", 588, 25, 50, 20, 20],
  ["Протеин сывороточный", 380, 75, 5, 8, 30], ["Мёд", 329, 0.8, 0, 81.5, 20], ["Шоколад тёмный", 546, 5, 36, 48, 25],
  ["Фасоль варёная", 123, 7.8, 0.5, 21.5, 150], ["Чечевица варёная", 116, 9, 0.4, 20.1, 150], ["Борщ", 49, 1.1, 2.2, 6.7, 300],
  ["Пельмени варёные", 275, 12, 13, 29, 200], ["Сок апельсиновый", 45, 0.7, 0.2, 10.4, 250], ["Кофе с молоком", 30, 1.5, 1.4, 2.6, 250],
].map(([name, kcal, p, f, c, g]) => ({ id: "ref:" + name, name, kcal, p, f, c, g, src: "ref" }));

// ---------- numbers ----------
const r0 = (x) => Math.round(x || 0);
const r1 = (x) => Math.round((x || 0) * 10) / 10;
function foodDay(k) { return foodLog[k] || []; }
function foodTotals(k) {
  return foodDay(k).reduce((t, e) => ({ kcal: t.kcal + e.kcal, p: t.p + e.p, f: t.f + e.f, c: t.c + e.c }), { kcal: 0, p: 0, f: 0, c: 0 });
}
function profileDefaults() {
  const sex = foodProf.sex || (plan?.audience === "women" ? "f" : plan?.audience === "men" ? "m" : "m");
  const age = foodProf.birth ? new Date().getFullYear() - foodProf.birth : plan?.age || 30;
  const goal = foodProf.goal || (plan && /mass|strength|men_mass|gain/.test(plan.goal) ? "gain" : plan && /fat|cut|lose|slim/.test(plan.goal) ? "lose" : "keep");
  return { sex, age, height: foodProf.height || (sex === "f" ? 165 : 178), goal };
}
// base metabolism (Mifflin–St Jeor) × 1.2 for everyday life, plus the day's workouts
function bmr() {
  const p = profileDefaults(), kg = kcalWeight().kg;
  return 10 * kg + 6.25 * p.height - 5 * p.age + (p.sex === "f" ? -161 : 5);
}
function burnedOn(k) { return bmr() * 1.2 + (typeof dayKcal === "function" ? dayKcal(k) : 0); }
// grams per kg of body weight by goal; carbs take the calories that are left
const MACRO_RULES = { lose: { p: 2, f: 0.8, k: 0.85 }, keep: { p: 1.6, f: 1, k: 1 }, gain: { p: 1.8, f: 1, k: 1.1 } };
// own numbers (any of kcal, protein, fat, carbs) are kept; the rest is worked out around them
function autoTargets(own = {}, day = keyOf(new Date())) {
  const p = profileDefaults(), kg = kcalWeight().kg, rule = MACRO_RULES[p.goal];
  // one steady target for every day: base metabolism × 1.2, adjusted for the goal (workouts are counted in the balance, not here)
  const keep = bmr() * 1.2;
  const kcal = own.kcal || keep * rule.k;
  const pr = own.p || kg * rule.p;
  let fat = own.f || Math.max(kg * rule.f, (kcal * 0.2) / 9);
  let carb = own.c || (kcal - pr * 4 - fat * 9) / 4;
  if (!own.c && carb < 50) { if (!own.f) fat = Math.max(30, fat - (50 - carb) * 4 / 9); carb = Math.max(50, (kcal - pr * 4 - fat * 9) / 4); }
  return { kcal: r0(kcal), p: r0(pr), f: r0(fat), c: r0(carb), goal: p.goal, rule };
}
function foodTargets(day) {
  const own = foodProf.custom || {};
  return { ...autoTargets(own, day), own };
}
const GOALS_FOOD = { lose: "Снижение веса", keep: "Поддержание", gain: "Набор массы" };

// ---------- the food tab ----------
// the day the food tab shows and logs to: today unless the person picks another day or taps a day on a chart
let foodDayKey = null;
// planning ahead is allowed: up to two weeks after today
const FOOD_AHEAD = 14;
const foodMaxDay = () => { const d = new Date(); d.setDate(d.getDate() + FOOD_AHEAD); return keyOf(d); };
const foodDay0 = () => { if (!foodDayKey) foodDayKey = keyOf(new Date()); if (foodDayKey > foodMaxDay()) foodDayKey = foodMaxDay(); return foodDayKey; };
function dayTitle(k) {
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const d = new Date(k + "T12:00:00"), diff = Math.round((today - d) / 864e5);
  if (diff === 0) return "Сегодня";
  if (diff === 1) return "Вчера";
  if (diff === 2) return "Позавчера";
  if (diff === -1) return "Завтра";
  if (diff === -2) return "Послезавтра";
  return new Intl.DateTimeFormat(LOCALE, { weekday: "short", day: "numeric", month: "long", ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}) }).format(d);
}
function shiftFoodDay(n) { const d = new Date(foodDay0() + "T12:00:00"); d.setDate(d.getDate() + n); foodDayKey = keyOf(d); renderFood(); }
// from any chart: open that day on the food tab
function openFoodDay(k) {
  foodDayKey = k;
  if (typeof setTab === "function" && curTab !== "food") setTab("food"); else renderFood();
  requestAnimationFrame(() => document.getElementById("food-card")?.scrollIntoView({ block: "start", behavior: "smooth" }));
}
function renderFoodCard() {
  const c = document.getElementById("food-card");
  if (!c) return;
  const k = foodDay0(), t = foodTotals(k), tg = foodTargets(), burned = burnedOn(k), isToday = k === keyOf(new Date());
  c.innerHTML = "";
  // day switcher: ‹ day › and a calendar to jump to any date
  const nav = h("div", "food-daynav");
  const prev = h("button", "food-daynav-btn", "‹"); prev.type = "button"; prev.setAttribute("aria-label", "Предыдущий день");
  prev.addEventListener("click", () => shiftFoodDay(-1));
  const mid = h("label", "food-daynav-mid");
  const tl = h("span", "food-daynav-t", dayTitle(k)); if (!["Сегодня", "Вчера", "Позавчера", "Завтра", "Послезавтра"].includes(tl.textContent)) tl.setAttribute("translate", "no");
  const cal = document.createElement("input"); cal.type = "date"; cal.className = "food-daynav-date"; cal.value = k; cal.max = foodMaxDay();
  cal.addEventListener("change", () => { if (cal.value) { foodDayKey = cal.value; renderFood(); } });
  mid.append(tl, h("span", "food-daynav-ic", "▾"), cal);
  const next = h("button", "food-daynav-btn", "›"); next.type = "button"; next.setAttribute("aria-label", "Следующий день"); next.disabled = k >= foodMaxDay();
  next.addEventListener("click", () => shiftFoodDay(1));
  nav.append(prev, mid, next);
  c.appendChild(nav);
  const head = h("div", "panel-head food-dayhead");
  head.appendChild(h("span", "panel-meta", GOALS_FOOD[tg.goal]));
  if (!isToday) { const back = h("button", "food-today-btn", "К сегодня"); back.type = "button"; back.addEventListener("click", () => { foodDayKey = null; renderFood(); }); head.appendChild(back); }
  c.appendChild(head);
  if (k > keyOf(new Date())) c.appendChild(h("div", "food-future", "Планируете заранее: еда войдёт в статистику и баланс, когда этот день наступит"));
  c.appendChild(foodTop(t, tg));
  const bal = r0(t.kcal - burned);
  c.appendChild(h("div", "food-balance-line", `Потрачено ≈ ${fmtInt(burned)} ккал · баланс ${bal > 0 ? "+" : bal < 0 ? "−" : ""}${fmtInt(Math.abs(bal))} ккал`));
  // meals
  MEALS.forEach((meal) => {
    const list = foodDay(k).filter((e) => e.meal === meal.id);
    const box = h("div", "food-meal");
    const mh = h("div", "food-meal-head");
    const sum = list.reduce((a, e) => a + e.kcal, 0);
    // meal name with its protein, fat, carbs underneath
    const nameBox = h("div", "food-meal-namebox");
    nameBox.appendChild(h("span", "food-meal-name", meal.name));
    if (list.length) {
      const mt = list.reduce((a, e) => ({ p: a.p + (e.p || 0), f: a.f + (e.f || 0), c: a.c + (e.c || 0) }), { p: 0, f: 0, c: 0 });
      const mm = h("span", "food-meal-macros");
      [["p", "Б"], ["f", "Ж"], ["c", "У"]].forEach(([key, l]) => {
        const it = h("span", "food-mm"); const dot = h("i", ""); dot.style.background = MACRO_COL[key];
        it.append(dot, h("span", "", `${l} ${r0(mt[key])} г`)); mm.appendChild(it);
      });
      nameBox.appendChild(mm);
    }
    mh.append(nameBox, h("span", "food-meal-kcal", sum ? `${fmtInt(sum)} ккал` : ""));
    const add = h("button", "food-add-btn", "+"); add.type = "button"; add.setAttribute("aria-label", `Добавить: ${meal.name}`);
    add.addEventListener("click", () => openFoodAdd(meal.id));
    mh.appendChild(add);
    box.appendChild(mh);
    const have = new Set(list.map((e) => e.name));
    const quick = frequentFoods(meal.id, 12).filter((f) => f.atMeal >= 2 && !have.has(f.name)).slice(0, 4);
    if (quick.length) {
      const chips = h("div", "food-quick");
      quick.forEach((f) => {
        const b = h("button", "food-chip"); b.type = "button";
        b.append("+ ", nameSpan("", f.name));
        b.setAttribute("aria-label", `Добавить сразу: ${f.name}`);
        b.addEventListener("click", () => quickAdd(f, meal.id));
        chips.appendChild(b);
      });
      box.appendChild(chips);
    }
    list.forEach((e) => {
      const row = h("div", "food-row");
      const nm = nameSpan("food-row-name", e.name);
      const meta = h("span", "food-row-meta", `${amountText(e)} · ${fmtInt(e.kcal)} ккал`);
      const x = h("button", "food-row-x", "✕"); x.type = "button"; x.setAttribute("aria-label", `Удалить: ${e.name}`);
      x.addEventListener("click", () => {
        foodLog[k] = foodDay(k).filter((y) => y !== e); if (!foodLog[k].length) delete foodLog[k];
        saveFood(); renderFood();
        showToast("Удалено", () => { (foodLog[k] = foodLog[k] || []).push(e); saveFood(); renderFood(); });
      });
      const tap = h("button", "food-row-tap"); tap.type = "button"; tap.setAttribute("aria-label", `Изменить: ${localName(e.name)}`);
      tap.append(nm, meta);
      tap.addEventListener("click", () => openFoodEdit(e, k));
      row.append(tap, x);
      box.appendChild(row);
    });
    c.appendChild(box);
  });
}

// status of a value against its target: under, on target (±10%), over
function goalState(x, goal) {
  const pct = goal ? (x / goal) * 100 : 0;
  return { pct: Math.round(pct), st: pct > 110 ? "over" : pct >= 90 ? "ok" : "under" };
}
const MACRO_COL = { p: "#A285F0", f: "#E3B341", c: "#4FB286" };
function foodTop(t, tg) {
  const wrap = h("div", "food-top");
  // calories: a ring with the number inside
  const ks = goalState(t.kcal, tg.kcal);
  const ring = h("div", "food-ring " + ks.st);
  const R = 46, L = 2 * Math.PI * R, frac = Math.min(1, t.kcal / tg.kcal), over = Math.min(1, Math.max(0, t.kcal / tg.kcal - 1));
  const svg = el("svg", { viewBox: "0 0 108 108", "aria-hidden": "true" });
  svg.appendChild(el("circle", { cx: 54, cy: 54, r: R, fill: "none", stroke: "var(--surface-2)", "stroke-width": 9 }));
  svg.appendChild(el("circle", { cx: 54, cy: 54, r: R, fill: "none", class: "ring-fill", "stroke-width": 9, "stroke-linecap": "round", "stroke-dasharray": `${L * frac} ${L}`, transform: "rotate(-90 54 54)" }));
  if (over > 0) svg.appendChild(el("circle", { cx: 54, cy: 54, r: R, fill: "none", stroke: "#E8913A", "stroke-width": 9, "stroke-linecap": "round", "stroke-dasharray": `${L * over} ${L}`, transform: "rotate(-90 54 54)" }));
  ring.appendChild(svg);
  const mid = h("div", "food-ring-mid");
  const kv = h("b", "", fmtInt(t.kcal)); kv.setAttribute("translate", "no");
  mid.append(kv, h("span", "", `из ${fmtInt(tg.kcal)} ккал`), h("em", "", `${ks.pct}%`));
  ring.appendChild(mid);
  wrap.appendChild(ring);
  // protein, fat, carbs: a bar each, with the target mark and the state in words
  const rows = h("div", "food-mrows");
  [["p", "Белки", t.p, tg.p], ["f", "Жиры", t.f, tg.f], ["c", "Углеводы", t.c, tg.c]].forEach(([key, n, x, goal]) => {
    const g = goalState(x, goal), left = r0(goal - x);
    const row = h("div", "food-mrow " + g.st);
    const top = h("div", "food-mrow-top");
    top.append(h("span", "food-mname", n), h("span", "food-mval", `${r0(x)} / ${goal} г`));
    const bar = h("div", "food-mbar"); const fill = h("i", "");
    fill.style.width = `${Math.min(100, (x / goal) * 100 / 1.3)}%`; fill.style.background = MACRO_COL[key];
    const mark = h("u", ""); mark.style.left = `${100 / 1.3}%`;
    bar.append(fill, mark);
    const st = h("div", "food-mstate");
    st.append(h("b", "", `${g.pct}%`), h("span", "", g.st === "ok" ? "в норме" : g.st === "over" ? `больше на ${r0(x - goal)} г` : `ещё ${left} г`));
    row.append(top, bar, st);
    rows.appendChild(row);
  });
  wrap.appendChild(rows);
  return wrap;
}

// bars for 14 days: eaten vs spent, the balance printed for today
function renderFoodBalance(id, days = 14) {
  const c = document.getElementById(id);
  if (!c) return;
  c.innerHTML = "";
  const today0 = new Date(); today0.setHours(12, 0, 0, 0);
  const rows = [];
  for (let i = days - 1; i >= 0; i--) { const d = new Date(today0); d.setDate(d.getDate() - i); const k = keyOf(d); rows.push({ k, d, eat: foodTotals(k).kcal, out: foodTargets(k).kcal }); } // the same daily target as everywhere else
  const logged = rows.filter((r) => r.eat > 0);
  const head = h("div", "panel-head");
  const avg = logged.length ? r0(logged.reduce((a, r) => a + (r.eat - r.out), 0) / logged.length) : null;
  head.append(h("span", "panel-title", "Баланс калорий"), h("span", "panel-meta", avg == null ? `${days} дней` : `в среднем ${avg > 0 ? "+" : avg < 0 ? "−" : ""}${fmtInt(Math.abs(avg))} ккал к цели в день`));
  c.appendChild(head);
  if (!logged.length) { c.appendChild(h("div", "hint", "Записывайте еду во вкладке «Питание» — здесь появится сравнение съеденного с целью")); return; }
  const W = 340, H = 160, pb = 16, pt = 18;
  const max = Math.max(...rows.map((r) => Math.max(r.eat, r.out)), 1000);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Съедено и цель по дням" });
  const bw = W / days, GREEN = "#3DA874", RED = "#E05A4E";
  const Y = (v) => H - pb - (v / max) * (H - pb - pt);
  rows.forEach((r, i) => {
    const x = i * bw + bw * 0.14, w = bw * 0.72;
    // the norm (what was spent) behind, the food eaten in front of it
    svg.appendChild(el("rect", { x, y: Y(r.out), width: w, height: H - pb - Y(r.out), rx: 3, fill: "rgba(255,255,255,0.16)" }));
    if (r.eat) {
      const over = r.eat > r.out;
      svg.appendChild(el("rect", { x, y: Y(r.eat), width: w, height: H - pb - Y(r.eat), rx: 3, fill: over ? RED : GREEN }));
      if (over) svg.appendChild(el("line", { x1: x - 2, x2: x + w + 2, y1: Y(r.out), y2: Y(r.out), stroke: "#7A1C14", "stroke-width": 1.6, "stroke-dasharray": "3 2" }));
      const pct = Math.round((r.eat / r.out) * 100);
      const t = el("text", { x: x + w / 2, y: Math.min(Y(r.eat), Y(r.out)) - 4, "text-anchor": "middle", "font-size": 8.5, "font-weight": 700, style: `fill:${over ? RED : GREEN}` }, `${pct}%`);
      svg.appendChild(t);
    }
    if (i % 3 === days % 3 || i === days - 1) svg.appendChild(el("text", { x: x + w / 2, y: H - 3, "text-anchor": "middle", "font-size": 9, fill: cssVar("--ink-dim") }, String(r.d.getDate())));
    const hit = el("rect", { x: i * bw, y: 0, width: bw, height: H, fill: "transparent", style: "cursor:pointer", "data-day": r.k });
    hit.addEventListener("click", () => openFoodDay(r.k)); svg.appendChild(hit);
  });
  const ch = h("div", "chart"); ch.setAttribute("translate", "no"); ch.appendChild(svg); c.appendChild(ch);
  const leg = h("div", "food-legend");
  [["rgba(255,255,255,0.25)", "цель по калориям"], [GREEN, "съедено, недобор"], [RED, "съедено, перебор"]].forEach(([col, n]) => { const s2 = h("span", ""); const i = h("i", ""); i.style.background = col; s2.append(i, n); leg.appendChild(s2); });
  c.appendChild(leg);
}

function renderFoodProfile() {
  const c = document.getElementById("food-profile");
  if (!c) return;
  const p = profileDefaults();
  c.innerHTML = "";
  const head = h("div", "panel-head"); head.append(h("span", "panel-title", "Данные для расчёта"), h("span", "panel-meta", `обмен ≈ ${fmtInt(bmr())} ккал`)); c.appendChild(head);
  const grid = h("div", "form-grid");
  const num = (label, val, onv) => {
    const l = h("label", "", label); const inp = document.createElement("input"); inp.type = "number"; inp.inputMode = "numeric"; inp.value = val ?? "";
    inp.addEventListener("change", () => { onv(Number(inp.value) || null); saveFoodProf(); renderFood(); });
    l.appendChild(inp); grid.appendChild(l);
  };
  num("Рост, см", foodProf.height || "", (v) => { foodProf.height = v; });
  num("Год рождения", foodProf.birth || "", (v) => { foodProf.birth = v; });
  c.appendChild(grid);
  const segRow = (label, opts, cur, onv) => {
    c.appendChild(h("div", "field-label", label));
    const s = h("div", "chips");
    opts.forEach(([id, n]) => { const b = h("button", "chip" + (cur === id ? " on" : ""), n); b.type = "button"; b.addEventListener("click", () => { onv(id); saveFoodProf(); renderFood(); }); s.appendChild(b); });
    c.appendChild(s);
  };
  segRow("Пол", [["m", "Мужской"], ["f", "Женский"]], p.sex, (v) => { foodProf.sex = v; });
  segRow("Цель", Object.entries(GOALS_FOOD), p.goal, (v) => { foodProf.goal = v; });
  // daily targets: the calculation as a placeholder, the person's own number over it
  const cu = foodProf.custom || {}, tg = foodTargets(), auto = { ...tg };
  const gh = h("div", "food-goals-head");
  gh.append(h("span", "field-label", "Цели на день"));
  if (Object.values(cu).some(Boolean)) {
    const reset = h("button", "food-reset", "Вернуть расчёт"); reset.type = "button";
    reset.addEventListener("click", () => { foodProf.custom = {}; saveFoodProf(); renderFood(); });
    gh.appendChild(reset);
  }
  c.appendChild(gh);
  const gg = h("div", "food-goals");
  [["kcal", "Калории, ккал", auto.kcal], ["p", "Белки, г", auto.p], ["f", "Жиры, г", auto.f], ["c", "Углеводы, г", auto.c]].forEach(([key, label, a]) => {
    const l = h("label", "food-goal" + (cu[key] ? " own" : ""));
    const top = h("span", "food-goal-l"); top.append(h("span", "", label), h("em", "", cu[key] ? "своя" : "авто"));
    const inp = document.createElement("input"); inp.type = "number"; inp.inputMode = "numeric"; inp.min = "0";
    inp.placeholder = String(a); inp.value = cu[key] || "";
    inp.addEventListener("change", () => { const v = Math.round(Number(inp.value)); foodProf.custom = { ...(foodProf.custom || {}), [key]: v > 0 ? v : null }; saveFoodProf(); renderFood(); });
    l.append(top, inp); gg.appendChild(l);
  });
  c.appendChild(gg);
  const sum = r0(tg.p * 4 + tg.f * 9 + tg.c * 4);
  const gh2 = h("div", "hint food-goals-hint");
  const r = auto.rule;
  gh2.appendChild(h("span", "", `Расчёт: белки ${fmt1(r.p)} г на кг веса, жиры ${fmt1(r.f)} г на кг, углеводы — остаток калорий.`));
  if (Math.abs(sum - tg.kcal) > tg.kcal * 0.1) { gh2.append(" "); gh2.appendChild(h("span", "food-goals-warn", `Белки, жиры и углеводы дают ${fmtInt(sum)} ккал, а цель ${fmtInt(tg.kcal)} ккал.`)); }
  c.appendChild(gh2);
  const w = kcalWeight();
  const hint = h("div", "hint");
  [w.known ? `Вес ${fmt1(w.kg)} кг из «Замеров».` : "Вес 75 кг: запишите свой в «Замерах».", "Расход = обмен × 1.2 + тренировки.", "Это ориентир, не медицинский расчёт."]
    .forEach((t, i) => { if (i) hint.append(" "); hint.appendChild(h("span", "", t)); });
  c.appendChild(hint);
}

// ---------- statistics over a period: calories and each of protein, fat, carbs ----------
const STAT_PERIODS = [["1", "День"], ["3", "3 дня"], ["7", "Неделя"], ["30", "Месяц"], ["365", "Год"], ["range", "Период"]];
const STAT_METRICS = [["kcal", "Калории", "ккал"], ["p", "Белки", "г"], ["f", "Жиры", "г"], ["c", "Углеводы", "г"]];
let statPeriod = localStorage.getItem("sport.foodStatPeriod") || String(Number(localStorage.getItem("sport.foodStatDays")) || 7);
let statRange = loadJSON("sport.foodStatRange", null);
let statMetric = localStorage.getItem("sport.foodStatMetric") || "kcal";
function renderAllStats() { renderFoodStats("food-stats"); renderFoodStats("food-stats-dash"); }
const dFmt = (d, opt) => new Intl.DateTimeFormat(LOCALE, opt).format(d);
function statBounds() {
  const today = new Date(); today.setHours(12, 0, 0, 0);
  if (statPeriod === "range" && statRange?.from && statRange?.to) {
    let a = new Date(statRange.from + "T12:00:00"), b = new Date(statRange.to + "T12:00:00");
    if (b > today) b = today;
    if (a > b) [a, b] = [b, a];
    const min = new Date(b); min.setFullYear(min.getFullYear() - 3); if (a < min) a = min;
    return [a, b];
  }
  const n = Number(statPeriod) || 7, a = new Date(today); a.setDate(a.getDate() - (n - 1));
  return [a, today];
}
function renderFoodStats(id = "food-stats") {
  const c = document.getElementById(id);
  if (!c) return;
  c.innerHTML = "";
  const head = h("div", "panel-head");
  head.appendChild(h("span", "panel-title", "Питание"));
  c.appendChild(head);
  const chips = h("div", "chips fstat-periods");
  STAT_PERIODS.forEach(([v, label]) => {
    const b = h("button", "chip" + (v === statPeriod ? " on" : ""), label); b.type = "button";
    b.addEventListener("click", () => {
      statPeriod = v; localStorage.setItem("sport.foodStatPeriod", v);
      if (v === "range" && !statRange) { const t = new Date(); const f = new Date(); f.setDate(t.getDate() - 13); statRange = { from: keyOf(f), to: keyOf(t) }; localStorage.setItem("sport.foodStatRange", JSON.stringify(statRange)); }
      renderAllStats();
    });
    chips.appendChild(b);
  });
  c.appendChild(chips);
  if (statPeriod === "range") {
    const row = h("div", "fstat-range");
    [["from", "С"], ["to", "По"]].forEach(([key, label]) => {
      const l = h("label", "", label); const i = document.createElement("input"); i.type = "date"; i.value = statRange[key]; i.max = keyOf(new Date());
      i.addEventListener("change", () => { if (!i.value) return; statRange = { ...statRange, [key]: i.value }; localStorage.setItem("sport.foodStatRange", JSON.stringify(statRange)); renderAllStats(); });
      l.appendChild(i); row.appendChild(l);
    });
    c.appendChild(row);
  }
  // the days of the period, oldest first; only days with food count for averages
  const [from, to] = statBounds();
  const days = [];
  for (const d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) { const k = keyOf(d); days.push({ k, d: new Date(d), t: foodTotals(k), tg: foodTargets(k), has: foodDay(k).length > 0 }); }
  const nDays = days.length;
  const logged = days.filter((x) => x.has);
  // totals for the whole period: every day counts toward both the eaten sum and the target sum,
  // logged or not — so the tiles actually change when the period changes, instead of staying at a
  // per-day average that looks the same whatever period is picked
  const total = (key, src) => days.reduce((a, x) => a + (x[src][key] || 0), 0);
  const span = nDays === 1 ? (keyOf(days[0].d) === keyOf(new Date()) ? "Сегодня" : dFmt(days[0].d, { day: "numeric", month: "long", year: "numeric" }))
    : `${dFmt(from, { day: "numeric", month: "short", ...(from.getFullYear() !== to.getFullYear() ? { year: "numeric" } : {}) })} – ${dFmt(to, { day: "numeric", month: "short", year: "numeric" })}`;
  const sub = h("div", "fstat-sub");
  const sp = h("span", "", span); sp.setAttribute("translate", "no"); sub.appendChild(sp);
  if (nDays > 1) { sub.append(" · "); sub.appendChild(h("span", "", logged.length ? `сумма за период, записано ${logged.length} из ${nDays} дней` : `нет записей за ${nDays} дней`)); }
  c.appendChild(sub);
  // four tiles: total eaten over the period, % of the period's target; a tap picks what the chart shows
  const tiles = h("div", "fstat-tiles");
  STAT_METRICS.forEach(([key, name, unit]) => {
    const x = total(key, "t"), goal = total(key, "tg") || foodTargets()[key] * nDays, g = goalState(x, goal);
    const b = h("button", "fstat-tile " + g.st + (statMetric === key ? " on" : "")); b.type = "button";
    b.style.setProperty("--mc", key === "kcal" ? "var(--accent)" : MACRO_COL[key]);
    const v = h("b", "", `${fmtInt(x)}`); v.setAttribute("translate", "no");
    const bar = h("span", "fstat-bar"); const fi = h("i", ""); fi.style.width = `${Math.min(100, g.pct / 1.3)}%`; const mk = h("u", ""); bar.append(fi, mk);
    b.append(h("span", "fstat-name", name), v, h("span", "fstat-of", key === "kcal" ? `из ${fmtInt(goal)}` : `из ${fmtInt(goal)} ${unit}`), bar, h("span", "fstat-pct", logged.length ? `${g.pct}%` : "—"));
    b.addEventListener("click", () => { statMetric = key; localStorage.setItem("sport.foodStatMetric", key); renderAllStats(); });
    tiles.appendChild(b);
  });
  c.appendChild(tiles);
  const [mKey, mName, mUnit] = STAT_METRICS.find((m) => m[0] === statMetric);
  const col = mKey === "kcal" ? "#5B8DEF" : MACRO_COL[mKey], OVER = "#E8913A";
  const W = 340, H = 150, pb = 18, pt = 18;
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": mName });
  delete c.dataset.unit;
  if (nDays === 1) {
    // one day: how the chosen value splits across meals
    const k = days[0].k, goal = days[0].tg[mKey];
    const vals = MEALS.map((m) => ({ n: m.name, v: foodDay(k).filter((e) => e.meal === m.id).reduce((a, e) => a + (e[mKey] || 0), 0) }));
    const max = Math.max(goal * 0.5, ...vals.map((x) => x.v), 1), bw = W / 4;
    vals.forEach((x, i) => {
      const bh = (x.v / max) * (H - pb - pt), X = i * bw + bw * 0.2, w = bw * 0.6;
      svg.appendChild(el("rect", { x: X, y: H - pb - (H - pb - pt), width: w, height: H - pb - pt, rx: 4, fill: "rgba(255,255,255,0.06)" }));
      if (x.v) svg.appendChild(el("rect", { x: X, y: H - pb - bh, width: w, height: bh, rx: 4, fill: col }));
      svg.appendChild(el("text", { x: X + w / 2, y: H - pb - bh - 4, "text-anchor": "middle", "font-size": 10, "font-weight": 700, style: `fill:${col}` }, x.v ? `${fmtInt(x.v)}` : ""));
      svg.appendChild(el("text", { x: X + w / 2, y: H - 4, "text-anchor": "middle", "font-size": 10, style: "fill:var(--ink-dim)" }, tr(x.n)));
    });
  } else {
    // several days: one bar per day; longer periods group by week or by month (average of the days with food)
    const unit = nDays <= 31 ? "day" : nDays <= 120 ? "week" : "month";
    const buckets = [];
    days.forEach((x) => {
      const key = unit === "day" ? x.k : unit === "month" ? x.k.slice(0, 7) : (() => { const m = new Date(x.d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return keyOf(m); })();
      let b = buckets[buckets.length - 1];
      if (!b || b.key !== key) { b = { key, d: x.d, sum: 0, n: 0, goal: x.tg[mKey], from: x.k }; buckets.push(b); }
      b.to = x.k;
      if (x.has) { b.sum += x.t[mKey]; b.n++; }
    });
    buckets.forEach((b) => { b.v = b.n ? b.sum / b.n : 0; });
    const max = Math.max(...buckets.map((b) => Math.max(b.v, b.goal)), 1), bw = W / buckets.length, Y = (v) => H - pb - (v / max) * (H - pb - pt);
    const showPct = buckets.length <= 12, every = Math.max(1, Math.ceil(buckets.length / 8));
    const label = (b) => unit === "month" ? dFmt(b.d, { month: buckets.length > 8 ? "narrow" : "short" }) : unit === "week" ? `${b.d.getDate()}.${String(b.d.getMonth() + 1).padStart(2, "0")}` : buckets.length <= 7 ? dFmt(b.d, { weekday: "short" }) : String(b.d.getDate());
    buckets.forEach((b, i) => {
      const X = i * bw + bw * 0.16, w = bw * 0.68, v = b.v, goal = b.goal, over = v > goal * 1.1;
      if (v) svg.appendChild(el("rect", { x: X, y: Y(v), width: w, height: H - pb - Y(v), rx: Math.min(4, w / 3), fill: over ? OVER : col }));
      svg.appendChild(el("line", { x1: X - 1.5, x2: X + w + 1.5, y1: Y(goal), y2: Y(goal), stroke: over ? "#7A3A0A" : "rgba(255,255,255,0.55)", "stroke-width": 1.4, "stroke-dasharray": "3 2" }));
      if (v && showPct) svg.appendChild(el("text", { x: X + w / 2, y: Math.min(Y(v), Y(goal)) - 4, "text-anchor": "middle", "font-size": buckets.length > 7 ? 8 : 9.5, "font-weight": 700, style: `fill:${over ? OVER : col}` }, `${Math.round((v / goal) * 100)}%`));
      const hit = el("rect", { x: i * bw, y: 0, width: bw, height: H, fill: "transparent", style: "cursor:pointer", "data-day": b.from });
      hit.addEventListener("click", () => {
        if (unit === "day") openFoodDay(b.key);
        else { statPeriod = "range"; statRange = { from: b.from, to: b.to }; localStorage.setItem("sport.foodStatPeriod", "range"); localStorage.setItem("sport.foodStatRange", JSON.stringify(statRange)); renderAllStats(); }
      });
      svg.appendChild(hit);
      if (unit === "month" && buckets.length <= 13 || i % every === (buckets.length - 1) % every) svg.appendChild(el("text", { x: X + w / 2, y: H - 4, "text-anchor": "middle", "font-size": 9, style: "fill:var(--ink-dim)" }, label(b)));
    });
    c.dataset.unit = unit;
  }
  const ch = h("div", "chart fstat-chart"); ch.setAttribute("translate", "no"); ch.appendChild(svg); c.appendChild(ch);
  const sumP = logged.reduce((a, x) => a + x.t[mKey], 0);
  const per = c.dataset.unit === "week" ? "столбик — среднее за день недели" : c.dataset.unit === "month" ? "столбик — среднее за день месяца" : "";
  c.appendChild(h("div", "fstat-caption", nDays === 1 ? `${mName} по приёмам пищи, ${mUnit}` : `${mName}: всего ${fmtInt(sumP)} ${mUnit}${per ? " · " + per : ""} · пунктир — цель`));
  // where the calories come from: actual shares against the target shares
  const tot = logged.reduce((a, x) => ({ p: a.p + x.t.p, f: a.f + x.t.f, c: a.c + x.t.c }), { p: 0, f: 0, c: 0 });
  const tgt = foodTargets();
  const share = (o) => { const k = o.p * 4 + o.f * 9 + o.c * 4 || 1; return { p: (o.p * 4) / k * 100, f: (o.f * 9) / k * 100, c: (o.c * 4) / k * 100 }; };
  const box = h("div", "fstat-split");
  box.appendChild(h("div", "fstat-split-t", "Откуда калории"));
  [["Съедено", logged.length ? share(tot) : null], ["Цель", share(tgt)]].forEach(([label, sh]) => {
    const row = h("div", "fstat-split-row");
    row.appendChild(h("span", "fstat-split-l", label));
    const bar = h("div", "fstat-split-bar");
    if (sh) ["p", "f", "c"].forEach((key) => { const seg2 = h("i", ""); seg2.style.width = `${sh[key]}%`; seg2.style.background = MACRO_COL[key]; if (sh[key] >= 9) { seg2.textContent = `${Math.round(sh[key])}%`; seg2.setAttribute("translate", "no"); } bar.appendChild(seg2); });
    row.appendChild(bar);
    box.appendChild(row);
  });
  const leg = h("div", "food-legend");
  [["p", "Белки"], ["f", "Жиры"], ["c", "Углеводы"]].forEach(([key, n]) => { const s2 = h("span", ""); const i = h("i", ""); i.style.background = MACRO_COL[key]; s2.append(i, n); leg.appendChild(s2); });
  box.appendChild(leg);
  c.appendChild(box);
}

// ---------- energy result: eaten − (everyday life + workouts), deficit or surplus ----------
const ENERGY_PERIODS = [["1", "День"], ["3", "3 дня"], ["7", "Неделя"], ["30", "Месяц"], ["365", "Год"]];
let energyPeriod = localStorage.getItem("sport.energyPeriod") || "7";
const KCAL_PER_KG_FAT = 7700;
const signed = (x) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${fmtInt(Math.abs(x))}`;
function energyDay(k) {
  const eaten = foodTotals(k).kcal, base = bmr() * 1.2, work = typeof dayKcal === "function" ? dayKcal(k) : 0;
  return { k, eaten, base, work, out: base + work, bal: eaten - base - work, has: foodDay(k).length > 0 };
}
function renderAllEnergy() { renderEnergy("energy-dash"); renderEnergy("energy-food"); }
function renderEnergy(id) {
  const c = document.getElementById(id);
  if (!c) return;
  c.innerHTML = "";
  const head = h("div", "panel-head"); head.appendChild(h("span", "panel-title", "Итог калорий")); c.appendChild(head);
  const chips = h("div", "chips fstat-periods");
  ENERGY_PERIODS.forEach(([v, label]) => {
    const b = h("button", "chip" + (v === energyPeriod ? " on" : ""), label); b.type = "button";
    b.addEventListener("click", () => { energyPeriod = v; localStorage.setItem("sport.energyPeriod", v); renderAllEnergy(); });
    chips.appendChild(b);
  });
  c.appendChild(chips);
  const n = Number(energyPeriod), today = new Date(); today.setHours(12, 0, 0, 0);
  const days = [];
  for (let i = n - 1; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); days.push({ ...energyDay(keyOf(d)), d }); }
  const logged = days.filter((x) => x.has);
  const sum = logged.reduce((a, x) => ({ eaten: a.eaten + x.eaten, base: a.base + x.base, work: a.work + x.work, bal: a.bal + x.bal }), { eaten: 0, base: 0, work: 0, bal: 0 });
  const GREEN = "#3DA874", RED = "#E05A4E";
  const sub = h("div", "fstat-sub");
  sub.appendChild(h("span", "", n === 1 ? "Сегодня" : logged.length ? `учтено ${logged.length} из ${n} дней с записями еды` : `нет записей еды за ${n} дней`));
  c.appendChild(sub);
  // the sum: eaten − (everyday life + workouts) = result
  const eq = h("div", "en-eq");
  const cell = (label, v, cls) => { const x = h("div", "en-cell " + (cls || "")); const b = h("b", "", v); b.setAttribute("translate", "no"); x.append(b, h("span", "", label)); return x; };
  eq.append(cell("съедено", fmtInt(sum.eaten)), h("span", "en-op", "−"), cell("обычная жизнь", fmtInt(sum.base)), h("span", "en-op", "−"), cell("тренировки", fmtInt(sum.work)), h("span", "en-op", "="),
    cell(!logged.length ? "итог" : sum.bal < 0 ? "дефицит" : sum.bal > 0 ? "профицит" : "ровно", logged.length ? signed(sum.bal) : "—", !logged.length ? "" : sum.bal < 0 ? "def" : "sur"));
  c.appendChild(eq);
  if (logged.length) {
    const fat = Math.round(Math.abs(sum.bal) / KCAL_PER_KG_FAT * 1000);
    c.appendChild(h("div", "en-note", `${sum.bal < 0 ? "Дефицит" : "Профицит"} ≈ ${fmtInt(fat)} г жировой ткани${n > 1 ? ` · в среднем ${signed(sum.bal / logged.length)} ккал в день` : ""}`));
  }
  // chart: one bar per day (or per month for a year) up from zero for a surplus, down for a deficit, with its number
  const W = 340, H = 170, top = 16, bottom = 18;
  let bars;
  if (n === 365) {
    const m = new Map();
    days.forEach((x) => { const key = x.k.slice(0, 7); const b = m.get(key) || { key, d: x.d, bal: 0, has: false }; if (x.has) { b.bal += x.bal; b.has = true; } m.set(key, b); });
    bars = [...m.values()];
  } else if (n === 1) {
    bars = null;
  } else bars = days.map((x) => ({ key: x.k, d: x.d, bal: x.bal, has: x.has }));
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Итог калорий по дням" });
  if (!bars) {
    // one day: eaten against spent, side by side
    const x = days[0], max = Math.max(x.eaten, x.out, 1), bw = 88, Y = (v) => H - bottom - (v / max) * (H - bottom - top - 6);
    const col1 = W / 2 - bw - 16, col2 = W / 2 + 16;
    svg.appendChild(el("rect", { x: col1, y: Y(x.eaten), width: bw, height: H - bottom - Y(x.eaten), rx: 6, fill: x.bal > 0 ? RED : GREEN }));
    svg.appendChild(el("rect", { x: col2, y: Y(x.base), width: bw, height: H - bottom - Y(x.base), rx: 6, fill: "rgba(255,255,255,0.18)" }));
    if (x.work) svg.appendChild(el("rect", { x: col2, y: Y(x.out), width: bw, height: Y(x.base) - Y(x.out), rx: 6, fill: "#5B8DEF" }));
    [[col1, x.eaten, "Съедено"], [col2, x.out, "Потрачено"]].forEach(([X, v, l]) => {
      svg.appendChild(el("text", { x: X + bw / 2, y: Y(v) - 5, "text-anchor": "middle", "font-size": 11, "font-weight": 700, style: "fill:var(--ink)" }, fmtInt(v)));
      svg.appendChild(el("text", { x: X + bw / 2, y: H - 4, "text-anchor": "middle", "font-size": 10, style: "fill:var(--ink-dim)" }, tr(l)));
    });
  } else {
    const ext = Math.max(300, ...bars.filter((b) => b.has).map((b) => Math.abs(b.bal)));
    const mid = top + (H - top - bottom) / 2, half = (H - top - bottom) / 2 - 10, bw = W / bars.length;
    svg.appendChild(el("line", { x1: 0, x2: W, y1: mid, y2: mid, stroke: "rgba(255,255,255,0.35)", "stroke-width": 1 }));
    const showNum = bars.length <= 14, every = Math.max(1, Math.ceil(bars.length / 8));
    bars.forEach((b, i) => {
      const X = i * bw + bw * 0.16, w = bw * 0.68;
      if (b.has) {
        const hgt = Math.max(1.5, (Math.abs(b.bal) / ext) * half), up = b.bal > 0;
        svg.appendChild(el("rect", { x: X, y: up ? mid - hgt : mid, width: w, height: hgt, rx: Math.min(3, w / 3), fill: up ? RED : GREEN }));
        if (showNum) svg.appendChild(el("text", { x: X + w / 2, y: up ? mid - hgt - 4 : mid + hgt + 10, "text-anchor": "middle", "font-size": bars.length > 7 ? 7.5 : 9.5, "font-weight": 700, style: `fill:${up ? RED : GREEN}` }, signed(b.bal)));
      }
      const lab = n === 365 ? dFmt(b.d, { month: "narrow" }) : n <= 7 ? dFmt(b.d, { weekday: "short" }) : String(b.d.getDate());
      if (n === 365 || i % every === (bars.length - 1) % every) svg.appendChild(el("text", { x: X + w / 2, y: H - 4, "text-anchor": "middle", "font-size": 9, style: "fill:var(--ink-dim)" }, lab));
      if (n !== 365) { const hit = el("rect", { x: i * bw, y: 0, width: bw, height: H, fill: "transparent", style: "cursor:pointer", "data-day": b.key }); hit.addEventListener("click", () => openFoodDay(b.key)); svg.appendChild(hit); }
    });
  }
  const ch = h("div", "chart"); ch.setAttribute("translate", "no"); ch.appendChild(svg); c.appendChild(ch);
  const leg = h("div", "food-legend");
  (bars ? [[GREEN, "дефицит"], [RED, "профицит"]] : [[x0col(days[0], GREEN, RED), "съедено"], ["rgba(255,255,255,0.3)", "обычная жизнь"], ["#5B8DEF", "тренировки"]]).forEach(([col, nm]) => { const s2 = h("span", ""); const i = h("i", ""); i.style.background = col; s2.append(i, nm); leg.appendChild(s2); });
  c.appendChild(leg);
  const cap = h("div", "fstat-caption");
  cap.append(h("div", "", "Обычная жизнь — базовый обмен × 1,2 (по весу, росту, возрасту и полу)"), h("div", "", "Тренировки — калории записанных тренировок"));
  c.appendChild(cap);
}
const x0col = (x, g, r) => (x.bal > 0 ? r : g);

function renderFood() {
  if (!foodsDbState && (typeof curTab === "undefined" || curTab === "food")) loadFoodsDb();
  renderFoodCard();
  renderAllStats();
  renderAllEnergy();
  renderFoodBalance("food-balance");
  renderFoodBalance("food-balance-dash");
  renderFoodProfile();
}

// ---------- add-food sheet ----------
let faMeal = "breakfast", faPick = null, faOnline = [];
// the full reference (1000 foods, foods-db.js) loads on first use; until then the short list above serves
let FOOD_CATS = [], REF_BY_NAME = new Map(FOOD_REF.map((f) => [f.name, f])), foodsDbState = 0;
function loadFoodsDb() {
  if (foodsDbState) return;
  foodsDbState = 1;
  const sc = document.createElement("script"); sc.src = "./foods-db.js";
  sc.onload = () => {
    FOOD_CATS = FOODS_DB.cats;
    FOOD_REF = FOODS_DB.rows.map(([name, en, it, kcal, p, f, c, g, cat]) => ({ id: "ref:" + name, name, en, it, kcal, p, f, c, g, cat, src: "ref" }));
    REF_BY_NAME = new Map(FOOD_REF.map((f) => [f.name, f]));
    foodsDbState = 2; renderFood();
    if (!document.getElementById("food-backdrop").hidden) renderFoodAdd();
  };
  sc.onerror = () => { foodsDbState = 0; };
  document.head.appendChild(sc);
}
const isRef = (name) => REF_BY_NAME.has(name);
// grams in one piece for foods people count rather than weigh (an egg, an apple, a slice of bread, a cutlet)
const PIECES = {"Яйцо куриное":55,"Яйцо варёное вкрутую":55,"Яйцо перепелиное":10,"Яичный белок":33,"Яичный желток":17,"Яйца пашот":55,
"Яблоко":150,"Яблоко зелёное":150,"Яблоко печёное":150,"Груша":150,"Банан":120,"Апельсин":150,"Мандарин":80,"Грейпфрут":300,"Лимон":100,"Лайм":60,"Киви":75,"Персик":150,"Нектарин":150,"Абрикос":40,"Слива":40,"Хурма":200,"Гранат":250,"Манго":300,"Авокадо":150,"Финики":8,"Курага":8,"Чернослив":8,"Инжир":50,"Инжир сушёный":20,"Маракуйя":40,"Фейхоа":40,
"Огурец":120,"Помидор":120,"Помидоры черри":15,"Перец болгарский":150,"Картофель сырой":100,"Картофель варёный":100,"Картофель запечённый":150,"Морковь":80,"Лук репчатый":80,"Чеснок":5,"Огурец солёный":60,"Огурцы маринованные":30,"Кукуруза варёная":200,"Драники":70,"Оливки":4,"Маслины":4,
"Хлеб пшеничный":30,"Хлеб ржаной":30,"Хлеб бородинский":30,"Хлеб цельнозерновой":30,"Хлеб с отрубями":30,"Хлеб тостовый":25,"Батон нарезной":30,"Хлебцы ржаные":10,"Хлебцы гречневые":10,"Хлебцы рисовые":9,"Сушки":10,"Баранки":40,"Бублик":90,"Лаваш тонкий":60,"Тортилья пшеничная":60,"Пита":60,
"Булочка сдобная":70,"Булочка с маком":80,"Булочка для бургера":60,"Круассан":60,"Круассан с шоколадом":70,"Пирожок жареный с капустой":80,"Пирожок печёный с мясом":80,"Пирожок печёный с яблоком":80,"Беляш":120,"Чебурек":130,"Самса":120,"Ватрушка с творогом":80,"Слойка с творогом":80,"Слойка с вишней":80,"Пончик":60,
"Блины":50,"Блины с творогом":120,"Блины с мясом":120,"Оладьи":30,"Сырники":50,"Панкейки":40,"Вафли бельгийские":80,"Хачапури по-аджарски":300,"Хачапури по-имеретински":200,"Хачапури по-мегрельски":200,
"Котлета говяжья жареная":100,"Котлета свиная жареная":100,"Котлета домашняя (свинина и говядина)":100,"Котлета на пару говяжья":100,"Котлета куриная":100,"Котлета из индейки":100,"Рыбные котлеты":100,"Котлеты рыбные на пару":100,"Фрикадельки":20,"Голубцы":120,"Перец фаршированный":200,"Шницель":150,"Отбивная из говядины":150,"Свиная отбивная жареная":150,
"Наггетсы куриные":18,"Наггетсы 6 шт":100,"Куриная голень":120,"Куриные крылья запечённые":40,"Куриные крылья гриль":40,"Крылья острые":40,"Рыбные палочки":25,"Крабовые палочки":17,
"Сосиски молочные":50,"Сосиски куриные":50,"Сардельки":100,"Колбаски для гриля":100,"Хот-дог":120,"Хот-дог французский":150,
"Пельмени варёные":12,"Пельмени замороженные":12,"Вареники с картофелем":25,"Вареники с творогом":25,"Вареники с вишней":25,"Манты":50,"Хинкали":60,"Гёдза":20,"Димсамы":25,"Равиоли с сыром":10,"Долма":40,
"Сырок глазированный":45,"Творожок детский":100,"Йогурт фруктовый":125,"Скир":140,
"Шоколадный батончик Сникерс":50,"Шоколадный батончик Марс":50,"Батончик Твикс":55,"Батончик Баунти":55,"Батончик Киткат":42,"Конфеты шоколадные":10,"Конфеты ассорти":10,"Конфеты карамель":5,"Ириска":7,"Зефир":30,"Маршмеллоу":6,"Пастила":25,
"Печенье овсяное":15,"Печенье сахарное":10,"Печенье юбилейное":8,"Печенье шоколадное":15,"Печенье песочное":10,"Печенье с начинкой (Орео)":11,"Крекер":5,"Галеты":10,"Пряник":40,"Кекс":60,"Маффин шоколадный":100,"Маффин черничный":100,"Брауни":60,
"Пирожное эклер":60,"Пирожное картошка":50,"Пирожное корзиночка":50,"Макарон":15,"Синнабон":100,"Профитроли":15,
"Протеиновый батончик":50,"Протеиновый батончик без сахара":60,"Протеиновое печенье":60,"Батончик мюсли":30,"Батончик ореховый":35,"Батончик финиковый":40,"Рисовые хлебцы с шоколадом":17,
"Гамбургер":110,"Чизбургер":120,"Биг Мак":210,"Бургер с говядиной":250,"Бургер с курицей":220,"Шаурма с курицей":350,"Шаурма классическая":350,"Шаурма в пите":300,"Донер кебаб":350,"Буррито с курицей":300,"Тако":100,"Кесадилья с курицей":200,"Пирожок с вишней (фастфуд)":80,
"Ролл Филадельфия":30,"Ролл Калифорния":30,"Ролл с лососем (маки)":20,"Ролл с огурцом (маки)":20,"Ролл запечённый":35,"Ролл темпура":35,"Нигири с лососем":30,"Гункан с икрой":35,"Спринг-роллы":50,
"Сэндвич с курицей":200,"Сэндвич с ветчиной и сыром":150,"Сэндвич с яйцом":150,"Бутерброд с маслом":40,"Бутерброд с сыром":50,"Бутерброд с колбасой":50,"Бутерброд с красной рыбой":50,"Бутерброд с икрой":40,"Бутерброд с арахисовой пастой":60,"Бутерброд с творожным сыром и лососем":80,"Тост с авокадо":120,"Тост с яйцом и авокадо":170,"Гренки":50,"Ролл с курицей":250,
"Креветки королевские":20,"Устрицы":15,"Гребешки":20,"Пицца Маргарита":100,"Пицца Пепперони":100,"Пицца с ветчиной и грибами":100,"Пицца домашняя":100,"Чизкейк":120,"Шарлотка":120,"Пирог яблочный":120,"Пирог с капустой":120,"Пирог с мясом":120,"Тирамису":120};
const pcOf = (f) => f.pc || PIECES[f.name] || 0;
// a reference food's name in the app's language; other names as they were written
function localName(name) { const r = REF_BY_NAME.get(name); return r && LANG !== "ru" && r[LANG] ? r[LANG] : name; }
function nameSpan(cls, name) { const n = h("span", cls, localName(name)); if (REF_BY_NAME.get(name)?.[LANG] || !isRef(name)) n.setAttribute("translate", "no"); return n; }
const normQ = (x) => String(x).toLowerCase().replace(/ё/g, "е");
let faCat = null;
const entryFood = (e, src) => ({ id: src + ":" + e.name, name: e.name, kcal: e.per.kcal, p: e.per.p, f: e.per.f, c: e.per.c, g: e.g, n: e.n, pc: e.pc, src });
// "2 шт · 110 г" for counted foods, "110 г" for weighed ones
const amountText = (x) => x.n ? `${fmt1(x.n)} шт · ${r0(x.g)} г` : `${r0(x.g)} г`;
// foods eaten again and again over the last 60 days, the ones of this meal first; the usual portion is the latest one
function frequentFoods(meal, n = 8) {
  const since = new Date(); since.setDate(since.getDate() - 60);
  const from = keyOf(since), stat = new Map();
  Object.keys(foodLog).filter((k) => k >= from).sort().forEach((k) => {
    const day = new Set();
    foodLog[k].forEach((e) => {
      const st = stat.get(e.name) || { days: 0, meal: 0, last: e };
      if (!day.has(e.name)) { st.days++; day.add(e.name); }
      if (e.meal === meal) st.meal++;
      st.last = e; stat.set(e.name, st);
    });
  });
  return [...stat.values()].filter((st) => st.days >= 2)
    .sort((a, b) => (b.meal * 2 + b.days) - (a.meal * 2 + a.days) || b.last.t - a.last.t)
    .slice(0, n).map((st) => ({ ...entryFood(st.last, "freq"), times: st.days, atMeal: st.meal }));
}
function recentFoods(skip = new Set()) {
  const seen = new Set(skip), out = [];
  Object.keys(foodLog).sort().reverse().forEach((k) => foodLog[k].slice().reverse().forEach((e) => {
    if (out.length < 8 && !seen.has(e.name)) { seen.add(e.name); out.push(entryFood(e, "recent")); }
  }));
  return out;
}
// one tap: log a food with its usual portion
function quickAdd(f, meal) {
  const k = foodDay0(), m = f.g / 100;
  const per = { kcal: f.kcal, p: f.p, f: f.f, c: f.c };
  const e = { meal, name: f.name, g: f.g, kcal: r0(per.kcal * m), p: r1(per.p * m), f: r1(per.f * m), c: r1(per.c * m), per, t: Date.now(), ...(f.n ? { n: f.n, pc: f.pc } : {}) };
  (foodLog[k] = foodLog[k] || []).push(e);
  saveFood(); renderFood();
  showToast(`Добавлено: ${f.name}, ${fmtInt(e.kcal)} ккал`, () => { foodLog[k] = foodDay(k).filter((y) => y !== e); if (!foodLog[k].length) delete foodLog[k]; saveFood(); renderFood(); });
}
function openFoodAdd(meal) {
  faMeal = meal || faMeal; faPick = null; faOnline = []; faCat = null; loadFoodsDb(); fitFoodSheet();
  document.getElementById("fa-q").value = "";
  document.getElementById("food-backdrop").hidden = false;
  renderFoodAdd();
}
// keep the sheet inside the part of the screen the keyboard leaves free
function fitFoodSheet() {
  const vv = window.visualViewport, panel = document.querySelector("#food-backdrop .settings-panel");
  if (panel) panel.style.setProperty("--food-vh", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
}
window.visualViewport?.addEventListener("resize", fitFoodSheet);
window.visualViewport?.addEventListener("scroll", () => { if (!document.getElementById("food-backdrop").hidden) window.scrollTo(0, window.scrollY); });
// tap a logged food: change its grams, meal or composition in place
function openFoodEdit(e, k) {
  faMeal = e.meal; faOnline = []; faCat = null;
  faPick = { src: "edit", entry: e, day: k, name: e.name, kcal: e.per.kcal, p: e.per.p, f: e.per.f, c: e.per.c, g: e.g, n: e.n, pc: e.pc, unit: e.n ? "pc" : "g" };
  document.getElementById("fa-q").value = "";
  document.getElementById("food-backdrop").hidden = false;
  fitFoodSheet(); renderFoodAdd();
}
function closeFoodAdd() { stopScan(); document.getElementById("food-backdrop").hidden = true; }
function renderFoodAdd() {
  const seg = document.getElementById("fa-meals"); seg.innerHTML = "";
  MEALS.forEach((m) => { const b = h("button", "chip" + (m.id === faMeal ? " on" : ""), m.name); b.type = "button"; b.addEventListener("click", () => { faMeal = m.id; renderFoodAdd(); }); seg.appendChild(b); });
  const dk = foodDay0();
  document.querySelector("#food-backdrop h2").textContent = (faPick?.src === "edit" ? "Изменить запись" : "Добавить еду") + (dk === keyOf(new Date()) ? "" : " — " + dayTitle(dk));
  const pick = document.getElementById("fa-pick"), list = document.getElementById("fa-list");
  pick.hidden = !faPick;
  list.hidden = !!faPick;
  document.getElementById("fa-search").hidden = !!faPick;
  if (faPick) { renderPick(); return; }
  const q = normQ(document.getElementById("fa-q").value.trim());
  list.innerHTML = "";
  const words = q.split(/\s+/).filter(Boolean);
  const hay = (f) => normQ([f.name, f.en, f.it].filter(Boolean).join(" "));
  const match = (f) => !words.length || words.every((w) => hay(f).includes(w));
  // best first: the name starts with the query, then a word of it does, then the rest
  const rank = (f) => { const n = normQ(localName(f.name)); return n === q ? -1 : n.startsWith(q + " ") || n.startsWith(q + ",") ? -0.5 : n.startsWith(q) ? 0 : (" " + n).includes(" " + words[0]) ? 1 : 2; };
  const freq = frequentFoods(faMeal).filter(match);
  const refHits = words.length ? FOOD_REF.filter(match).sort((a, b) => rank(a) - rank(b)).slice(0, 60) : faCat != null ? FOOD_REF.filter((f) => f.cat === faCat) : [];
  const groups = [["Частые", freq], ["Недавние", q ? [] : recentFoods(new Set(freq.map((f) => f.name)))], ["Мои продукты", myFoods.filter(match)], [faCat != null && !q ? null : "Справочник", refHits], ["Open Food Facts", faOnline]];
  const row = (f) => {
    const usual = f.src === "freq" || f.src === "recent";
    const r = h("div", "fa-row");
    const b = h("button", "fa-item"); b.type = "button";
    b.append(nameSpan("fa-name", f.name), h("span", "fa-meta", usual ? `${amountText(f)} · ${fmtInt(f.kcal * f.g / 100)} ккал` : pcOf(f) ? `${fmtInt(f.kcal)} ккал / 100 г · 1 шт ≈ ${pcOf(f)} г` : `${fmtInt(f.kcal)} ккал / 100 г`));
    b.addEventListener("click", () => { faPick = f; renderFoodAdd(); });
    r.appendChild(b);
    if (usual) {
      const plus = h("button", "fa-quick", "+"); plus.type = "button"; plus.setAttribute("aria-label", `Добавить сразу: ${localName(f.name)}`);
      plus.addEventListener("click", () => { const meal = faMeal; closeFoodAdd(); quickAdd(f, meal); });
      r.appendChild(plus);
    }
    return r;
  };
  groups.forEach(([title, items], gi) => {
    if (gi === 3 && !q && FOOD_CATS.length) {
      // the reference by category when nothing is typed
      list.appendChild(h("div", "fa-group", "Справочник"));
      const chips = h("div", "fa-cats");
      FOOD_CATS.forEach((cat, i) => {
        const b = h("button", "chip" + (faCat === i ? " on" : ""), LANG === "ru" ? cat[0] : LANG === "en" ? cat[1] : cat[2]); b.type = "button"; b.setAttribute("translate", "no");
        b.addEventListener("click", () => {
          faCat = faCat === i ? null : i; renderFoodAdd();
          if (faCat != null) document.querySelector("#fa-list .fa-cats")?.nextElementSibling?.scrollIntoView({ block: "start", behavior: "smooth" });
        });
        chips.appendChild(b);
      });
      list.appendChild(chips);
      items.forEach((f) => list.appendChild(row(f)));
      return;
    }
    if (!items.length) return;
    if (title) list.appendChild(h("div", "fa-group", title));
    items.forEach((f) => list.appendChild(row(f)));
  });
  if (words.length && !freq.length && !refHits.length && !myFoods.some(match)) {
    const st = document.getElementById("fa-status");
    if (st.hidden) list.appendChild(h("p", "hint fa-none", "В справочнике такого нет. Поищите в Open Food Facts или добавьте свой продукт"));
  }
  if (q) {
    const on = h("button", "ghost-btn fa-online", "Найти в Open Food Facts"); on.type = "button";
    on.addEventListener("click", () => searchOFF(document.getElementById("fa-q").value.trim()));
    list.appendChild(on);
  }
  const own = h("button", "ghost-btn fa-own", "Свой продукт"); own.type = "button";
  own.addEventListener("click", () => { faPick = { id: "new", name: document.getElementById("fa-q").value.trim(), kcal: "", p: "", f: "", c: "", g: 100, src: "new" }; renderFoodAdd(); });
  list.appendChild(own);
}
function renderPick() {
  if (faPick.src === "photo") { renderPhotoPick(); return; }
  const f = faPick, box = document.getElementById("fa-pick");
  box.innerHTML = "";
  const isNew = f.src === "new", isEdit = f.src === "edit";
  const title = h("div", "fa-pick-title");
  title.appendChild(isNew ? h("span", "", "Свой продукт") : nameSpan("", f.name));
  box.appendChild(title);
  const vals = { name: f.name, kcal: f.kcal, p: f.p, f: f.f, c: f.c, g: f.g || 100 };
  const grid = h("div", "form-grid");
  const inp = (key, label, type = "number") => {
    const l = h("label", "", label); const i = document.createElement("input"); i.type = type; if (type === "number") { i.inputMode = "decimal"; i.step = "0.1"; i.min = "0"; }
    i.value = vals[key] ?? ""; i.id = "fa-" + key;
    i.addEventListener("input", () => { vals[key] = type === "number" ? Number(i.value.replace(",", ".")) : i.value; f[key] = vals[key]; upd(); });
    l.appendChild(i); grid.appendChild(l); return i;
  };
  if (isNew) { const l = inp("name", "Название", "text"); l.parentElement.classList.add("wide"); inp("kcal", "Ккал на 100 г"); inp("p", "Белки, г"); inp("f", "Жиры, г"); inp("c", "Углеводы, г"); }
  box.appendChild(grid);
  // how much: in grams, or in pieces with the weight of one piece
  if (!f.unit) f.unit = pcOf(f) && !(f.src === "freq" || f.src === "recent") || f.n ? "pc" : "g";
  if (f.unit === "pc") { f.pc = f.pc || pcOf(f) || f.g || 100; f.n = f.n || 1; vals.g = f.n * f.pc; }
  const unitSeg = h("div", "seg fa-unit");
  [["g", "Граммы"], ["pc", "Штуки"]].forEach(([u, label]) => {
    const b = h("button", f.unit === u ? "on" : "", label); b.type = "button";
    b.addEventListener("click", () => {
      if (f.unit === u) return;
      if (u === "pc") { f.pc = f.pc || pcOf(f) || 100; f.n = Math.max(0.5, Math.round((vals.g || f.pc) / f.pc * 2) / 2); }
      else { f.g = vals.g; delete f.n; }
      f.unit = u; renderFoodAdd();
    });
    unitSeg.appendChild(b);
  });
  box.appendChild(unitSeg);
  const amt = h("div", "form-grid fa-amount");
  if (f.unit === "g") {
    const l = h("label", "", "Сколько, г"); const i = document.createElement("input"); i.type = "number"; i.inputMode = "decimal"; i.min = "0"; i.id = "fa-g"; i.value = vals.g ?? "";
    i.addEventListener("input", () => { vals.g = Number(i.value.replace(",", ".")); f.g = vals.g; upd(); });
    l.appendChild(i); amt.appendChild(l);
  } else {
    const l = h("label", "", "Сколько, шт"); const row = h("div", "fa-count");
    const minus = h("button", "fa-step", "−"), plus = h("button", "fa-step", "+"); minus.type = plus.type = "button";
    const i = document.createElement("input"); i.type = "number"; i.inputMode = "decimal"; i.min = "0"; i.step = "0.5"; i.id = "fa-n"; i.value = f.n;
    const setN = (n) => { f.n = Math.max(0, Math.round(n * 2) / 2); i.value = f.n; vals.g = f.n * f.pc; upd(); };
    minus.addEventListener("click", () => setN(f.n - (f.n > 1 ? 1 : 0.5)));
    plus.addEventListener("click", () => setN(f.n + (f.n < 1 ? 0.5 : 1)));
    i.addEventListener("input", () => { f.n = Number(i.value.replace(",", ".")) || 0; vals.g = f.n * f.pc; upd(); });
    row.append(minus, i, plus); l.appendChild(row); amt.appendChild(l);
    const l2 = h("label", "", "1 шт, г"); const i2 = document.createElement("input"); i2.type = "number"; i2.inputMode = "decimal"; i2.min = "0"; i2.id = "fa-pc"; i2.value = f.pc;
    i2.addEventListener("input", () => { f.pc = Number(i2.value.replace(",", ".")) || 0; vals.g = f.n * f.pc; upd(); });
    l2.appendChild(i2); amt.appendChild(l2);
  }
  box.appendChild(amt);
  if (isEdit) {
    // composition stays as it was unless the person opens it (useful after a photo estimate)
    const more = document.createElement("details"); more.className = "fa-more";
    const sm = document.createElement("summary"); sm.textContent = "Состав на 100 г"; more.appendChild(sm);
    const g2 = h("div", "form-grid");
    [["kcal", "Ккал на 100 г"], ["p", "Белки, г"], ["f", "Жиры, г"], ["c", "Углеводы, г"]].forEach(([key, label]) => {
      const l = h("label", "", label); const i = document.createElement("input"); i.type = "number"; i.inputMode = "decimal"; i.step = "0.1"; i.min = "0"; i.value = vals[key] ?? "";
      i.addEventListener("input", () => { vals[key] = Number(i.value.replace(",", ".")); f[key] = vals[key]; upd(); });
      l.appendChild(i); g2.appendChild(l);
    });
    more.appendChild(g2); box.appendChild(more);
  }
  const sum = h("div", "fa-sum"); box.appendChild(sum);
  const upd = () => { const k = (vals.g || 0) / 100; sum.textContent = `${f.unit === "pc" ? r0(vals.g) + " г · " : ""}${fmtInt((vals.kcal || 0) * k)} ккал · Б ${r1((vals.p || 0) * k)} · Ж ${r1((vals.f || 0) * k)} · У ${r1((vals.c || 0) * k)}`; };
  upd();
  const err = h("p", "form-error", ""); err.hidden = true; box.appendChild(err);
  const save = h("button", "settings-close", isEdit ? "Сохранить" : "Добавить"); save.type = "button";
  save.addEventListener("click", () => {
    if (isEdit) {
      if (!(vals.g > 0)) { err.textContent = "Укажите вес порции"; err.hidden = false; return; }
      const e = f.entry, per = { kcal: Number(vals.kcal) || 0, p: Number(vals.p) || 0, f: Number(vals.f) || 0, c: Number(vals.c) || 0 }, m = vals.g / 100;
      const before = { ...e };
      Object.assign(e, { meal: faMeal, g: r0(vals.g), kcal: r0(per.kcal * m), p: r1(per.p * m), f: r1(per.f * m), c: r1(per.c * m), per });
      if (f.unit === "pc") { e.n = f.n; e.pc = f.pc; } else { delete e.n; delete e.pc; }
      saveFood(); closeFoodAdd(); renderFood();
      showToast(`Сохранено: ${localName(e.name)}, ${fmtInt(e.kcal)} ккал`, () => { Object.assign(e, before); saveFood(); renderFood(); });
      return;
    }
    if (isNew && (!String(vals.name || "").trim() || !(vals.kcal >= 0) || vals.kcal === "")) { err.textContent = "Укажите название и калорийность"; err.hidden = false; return; }
    if (!(vals.g > 0)) { err.textContent = "Укажите вес порции"; err.hidden = false; return; }
    const per = { kcal: Number(vals.kcal) || 0, p: Number(vals.p) || 0, f: Number(vals.f) || 0, c: Number(vals.c) || 0 };
    const name = String(vals.name).trim();
    if (isNew || f.src === "off") {
      if (!myFoods.some((m) => m.name === name)) { myFoods.unshift({ id: "mine:" + Date.now(), name, ...per, g: vals.g, src: "mine", code: f.code, ...(f.unit === "pc" ? { pc: f.pc } : {}) }); saveMyFoods(); }
    }
    const k = foodDay0(), m = vals.g / 100;
    (foodLog[k] = foodLog[k] || []).push({ meal: faMeal, name, g: r0(vals.g), kcal: r0(per.kcal * m), p: r1(per.p * m), f: r1(per.f * m), c: r1(per.c * m), per, t: Date.now(), ...(f.unit === "pc" ? { n: f.n, pc: f.pc } : {}) });
    saveFood(); closeFoodAdd(); renderFood();
    showToast(`Добавлено: ${name}, ${fmtInt(per.kcal * m)} ккал`);
  });
  box.appendChild(save);
  const back = h("button", "ghost-btn", isEdit ? "Отмена" : "Назад к списку"); back.type = "button";
  back.addEventListener("click", () => { if (isEdit) closeFoodAdd(); else { faPick = null; renderFoodAdd(); } });
  box.appendChild(back);
}

// ---------- photo recognition (AI on the server; the person confirms before anything is logged) ----------
const PHOTO_API = "https://yzhwtuorejhjfspizkvp.supabase.co/functions/v1/sa-food-photo";
let photoBusy = false;
function shrinkPhoto(file, max = 1280) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement("canvas"); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      ok(cv.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error("image")); };
    img.src = url;
  });
}
async function recognizePhoto(file) {
  if (photoBusy || !file) return;
  const st = document.getElementById("fa-status"), btn = document.getElementById("fa-photo");
  photoBusy = true; btn.disabled = true; btn.classList.add("busy");
  st.textContent = "Распознаю еду на фото…"; st.hidden = false;
  try {
    const dataUrl = await shrinkPhoto(file);
    const r = await fetch(PHOTO_API, { method: "POST", headers: { "Content-Type": "application/json", apikey: LIC_KEY },
      body: JSON.stringify({ device: lic.device, image: dataUrl.split(",")[1], mime: "image/jpeg", lang: LANG }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      st.textContent = j.error === "not_configured" ? "Распознавание по фото пока не подключено"
        : j.error === "limit" ? `На сегодня лимит ${j.limit} фото исчерпан` : "Не удалось распознать фото, попробуйте ещё раз";
      return;
    }
    if (!j.items?.length) { st.textContent = j.note || "На фото не видно еды"; return; }
    st.hidden = true;
    faPick = { src: "photo", thumb: dataUrl, note: j.note, items: j.items.map((it) => ({ ...it, on: true, g0: it.grams })) };
    renderFoodAdd();
  } catch (e) {
    st.textContent = "Нет связи с сервером, проверьте интернет";
  } finally {
    photoBusy = false; btn.disabled = false; btn.classList.remove("busy");
    document.getElementById("fa-photo-file").value = "";
  }
}
function renderPhotoPick() {
  const box = document.getElementById("fa-pick"), P = faPick;
  box.innerHTML = "";
  box.appendChild(h("div", "fa-pick-title", "Проверьте, что на фото"));
  const top = h("div", "fa-photo-top");
  const im = document.createElement("img"); im.src = P.thumb; im.alt = ""; im.className = "fa-photo-thumb";
  const sumBox = h("div", "fa-photo-sum");
  top.append(im, sumBox);
  box.appendChild(top);
  const scaled = (it) => { const k = it.grams / (it.g0 || 1); return { kcal: it.kcal * k, p: it.p * k, f: it.f * k, c: it.c * k }; };
  const upd = () => {
    const t = P.items.filter((i) => i.on).map(scaled).reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p, f: a.f + x.f, c: a.c + x.c }), { kcal: 0, p: 0, f: 0, c: 0 });
    sumBox.innerHTML = "";
    const b = h("b", "", `${fmtInt(t.kcal)} ккал`); sumBox.appendChild(b);
    sumBox.appendChild(h("span", "", `Б ${r1(t.p)} · Ж ${r1(t.f)} · У ${r1(t.c)}`));
    save.disabled = !P.items.some((i) => i.on);
  };
  const list = h("div", "fa-photo-list");
  P.items.forEach((it) => {
    const row = h("div", "fa-photo-row" + (it.on ? "" : " off"));
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = it.on; cb.setAttribute("aria-label", it.name);
    const nm = h("div", "fa-photo-name");
    const n = h("span", "", it.name); n.setAttribute("translate", "no");
    const meta = h("span", "fa-photo-meta");
    nm.append(n, meta);
    const g = document.createElement("input"); g.type = "number"; g.inputMode = "numeric"; g.min = "0"; g.value = r0(it.grams); g.className = "fa-photo-g";
    const gl = h("label", "fa-photo-gl"); gl.append(g, h("span", "", "г"));
    const line = () => { const x = scaled(it); meta.textContent = `${fmtInt(x.kcal)} ккал · Б ${r1(x.p)} · Ж ${r1(x.f)} · У ${r1(x.c)}`; };
    cb.addEventListener("change", () => { it.on = cb.checked; row.classList.toggle("off", !it.on); upd(); });
    g.addEventListener("input", () => { it.grams = Math.max(0, Number(g.value.replace(",", ".")) || 0); line(); upd(); });
    line();
    row.append(cb, nm, gl);
    list.appendChild(row);
  });
  box.appendChild(list);
  if (P.note) { const nt = h("p", "hint fa-photo-note", P.note); nt.setAttribute("translate", "no"); box.appendChild(nt); }
  box.appendChild(h("p", "hint fa-photo-note", "Это оценка по фото: поправьте граммы, если знаете точнее."));
  const save = h("button", "settings-close", "Подтвердить и занести"); save.type = "button";
  save.addEventListener("click", () => {
    const k = foodDay0(), added = [];
    P.items.filter((i) => i.on && i.grams > 0).forEach((it) => {
      const x = scaled(it), per = { kcal: r0(it.kcal / it.g0 * 100), p: r1(it.p / it.g0 * 100), f: r1(it.f / it.g0 * 100), c: r1(it.c / it.g0 * 100) };
      const e = { meal: faMeal, name: it.name, g: r0(it.grams), kcal: r0(x.kcal), p: r1(x.p), f: r1(x.f), c: r1(x.c), per, t: Date.now(), ai: true };
      (foodLog[k] = foodLog[k] || []).push(e); added.push(e);
    });
    saveFood(); closeFoodAdd(); renderFood();
    showToast(`Добавлено: ${added.length} · ${fmtInt(added.reduce((a, e) => a + e.kcal, 0))} ккал`, () => {
      foodLog[k] = foodDay(k).filter((y) => !added.includes(y)); if (!foodLog[k].length) delete foodLog[k]; saveFood(); renderFood();
    });
  });
  box.appendChild(save);
  const back = h("button", "ghost-btn", "Отмена"); back.type = "button";
  back.addEventListener("click", () => { faPick = null; renderFoodAdd(); });
  box.appendChild(back);
  upd();
}

// ---------- Open Food Facts ----------
const OFF = "https://world.openfoodfacts.org";
function offToFood(p) {
  const n = p.nutriments || {};
  const kcal = n["energy-kcal_100g"] ?? (n["energy_100g"] ? n["energy_100g"] / 4.184 : null);
  if (kcal == null) return null;
  const name = [p.product_name_ru || p.product_name, p.brands ? p.brands.split(",")[0] : ""].filter(Boolean).join(", ");
  if (!name) return null;
  return { id: "off:" + p.code, code: p.code, name, kcal: r0(kcal), p: r1(n.proteins_100g), f: r1(n.fat_100g), c: r1(n.carbohydrates_100g), g: 100, src: "off" };
}
const OFF_FIELDS = "code,product_name,product_name_ru,brands,nutriments";
async function searchOFF(q) {
  const st = document.getElementById("fa-status");
  st.textContent = "Ищу в Open Food Facts…"; st.hidden = false;
  try {
    const r = await fetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&lc=ru&fields=${OFF_FIELDS}`);
    const j = await r.json();
    faOnline = (j.products || []).map(offToFood).filter(Boolean);
    st.textContent = faOnline.length ? "" : "В Open Food Facts ничего не нашлось — добавьте свой продукт";
    st.hidden = !!faOnline.length;
  } catch { st.textContent = "Нет связи с Open Food Facts — проверьте интернет"; }
  renderFoodAdd();
}
async function lookupBarcode(code) {
  const st = document.getElementById("fa-status");
  code = String(code).replace(/\D/g, "");
  if (code.length < 8) { st.textContent = "Штрихкод — это 8–13 цифр под полосками"; st.hidden = false; return; }
  const mine = myFoods.find((m) => m.code === code);
  if (mine) { faPick = mine; renderFoodAdd(); return; }
  st.textContent = "Ищу продукт по штрихкоду…"; st.hidden = false;
  try {
    const r = await fetch(`${OFF}/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
    const j = await r.json();
    const f = j.status === 1 && j.product ? offToFood({ ...j.product, code }) : null;
    if (f) { st.hidden = true; faPick = f; renderFoodAdd(); }
    else { st.textContent = "Этого продукта нет в Open Food Facts — внесите его как свой, дальше он будет в «Моих продуктах»"; faPick = { id: "new", name: "", kcal: "", p: "", f: "", c: "", g: 100, src: "new", code }; renderFoodAdd(); }
  } catch { st.textContent = "Нет связи с Open Food Facts — проверьте интернет"; }
}
// camera barcode scanner (Chrome on Android); elsewhere the code is typed
let scanStream = null, scanTimer = null;
async function startScan() {
  const st = document.getElementById("fa-status");
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices) {
    st.textContent = "Этот браузер не умеет сканировать — введите цифры штрихкода"; st.hidden = false;
    document.getElementById("fa-code-row").hidden = false; document.getElementById("fa-code").focus();
    return;
  }
  try {
    const det = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const v = document.getElementById("fa-video"); v.srcObject = scanStream; document.getElementById("fa-scanbox").hidden = false; document.getElementById("fa-scanbox").classList.remove("hit"); await v.play();
    document.getElementById("fa-scan-stop").hidden = false;
    scanTimer = setInterval(async () => {
      try { const found = await det.detect(v); if (found.length) { const code = found[0].rawValue; clearInterval(scanTimer); document.getElementById("fa-scanbox").classList.add("hit"); if (navigator.vibrate) navigator.vibrate(60); setTimeout(() => { stopScan(); lookupBarcode(code); }, 350); } } catch {}
    }, 300);
  } catch { st.textContent = "Нет доступа к камере — разрешите её или введите цифры штрихкода"; st.hidden = false; document.getElementById("fa-code-row").hidden = false; }
}
function stopScan() {
  clearInterval(scanTimer); scanTimer = null;
  if (scanStream) scanStream.getTracks().forEach((t) => t.stop()); scanStream = null;
  const v = document.getElementById("fa-video"); if (v) { document.getElementById("fa-scanbox").hidden = true; v.srcObject = null; }
  const b = document.getElementById("fa-scan-stop"); if (b) b.hidden = true;
}

// ---------- markup ----------
document.body.insertAdjacentHTML("beforeend", `
<div class="settings-backdrop" id="food-backdrop" hidden>
  <div class="settings-panel">
    <div class="voice-head"><h2>Добавить еду</h2><button type="button" class="icon-btn" id="fa-close" aria-label="Закрыть">✕</button></div>
    <div class="chips fa-meals" id="fa-meals"></div>
    <div id="fa-search">
      <div class="fa-search-row">
        <input type="search" id="fa-q" placeholder="Продукт, например «творог»" autocomplete="off" />
        <button type="button" class="icon-btn fa-scan" id="fa-scan" aria-label="Сканировать штрихкод"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7V5h3M17 5h3v2M20 17v2h-3M7 19H4v-2M8 8v8M11 8v8M14 8v8M17 8v8"/></svg></button>
      </div>
      <button type="button" class="fa-photo-btn" id="fa-photo"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>Распознать еду по фото</span></button>
      <input type="file" id="fa-photo-file" accept="image/*" capture="environment" hidden />
      <div class="fa-code-row" id="fa-code-row" hidden><input type="text" inputmode="numeric" id="fa-code" placeholder="Цифры штрихкода" /><button type="button" class="ghost-btn" id="fa-code-go">Найти</button></div>
      <div class="fa-scanbox" id="fa-scanbox" hidden>
        <video id="fa-video" class="fa-video" playsinline muted></video>
        <div class="fa-scanframe" aria-hidden="true"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><b class="fa-scanline"></b></div>
        <span class="fa-scanhint">Наведите красную линию на штрихкод</span>
      </div>
      <button type="button" class="ghost-btn" id="fa-scan-stop" hidden>Остановить сканер</button>
      <p class="hint fa-status" id="fa-status" hidden></p>
    </div>
    <div class="fa-list" id="fa-list"></div>
    <div class="fa-pick" id="fa-pick" hidden></div>
  </div>
</div>`);
document.getElementById("fa-close").addEventListener("click", closeFoodAdd);
document.getElementById("food-backdrop").addEventListener("click", (e) => { if (e.target.id === "food-backdrop") closeFoodAdd(); });
document.getElementById("fa-q").addEventListener("input", () => { faOnline = []; document.getElementById("fa-status").hidden = true; renderFoodAdd(); });
document.getElementById("fa-scan").addEventListener("click", startScan);
document.getElementById("fa-photo").addEventListener("click", () => document.getElementById("fa-photo-file").click());
document.getElementById("fa-photo-file").addEventListener("change", (e) => recognizePhoto(e.target.files[0]));
document.getElementById("fa-scan-stop").addEventListener("click", stopScan);
document.getElementById("fa-code-go").addEventListener("click", () => lookupBarcode(document.getElementById("fa-code").value));
document.getElementById("food-add-main")?.addEventListener("click", () => openFoodAdd());

if (typeof render === "function") {
  const _render = render;
  render = function () { _render(); try { renderFood(); } catch (e) {} };
}
try { renderFood(); } catch (e) {}
