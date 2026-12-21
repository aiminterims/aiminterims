// Voice coach: speak a phrase → the app logs it or answers from your own data.
// Speech recognition is Chrome's (needs internet); understanding and answers are local rules, no AI service.
// Uses globals from app.js: done, details, body, TYPES, METRICS, setDay, saveDetails, saveBody, render, etc.

// ---------- text normalisation ----------
const NUMW = {
  ноль: 0, один: 1, одна: 1, одно: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9,
  десять: 10, одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16,
  семнадцать: 17, восемнадцать: 18, девятнадцать: 19, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50,
  шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, двести: 200, триста: 300, четыреста: 400,
  пятьсот: 500, шестьсот: 600, семьсот: 700, восемьсот: 800, девятьсот: 900,
  // genitive ordinals for dates: «двадцать первого декабря»
  первого: 1, второго: 2, третьего: 3, четвертого: 4, пятого: 5, шестого: 6, седьмого: 7, восьмого: 8, девятого: 9,
  десятого: 10, одиннадцатого: 11, двенадцатого: 12, тринадцатого: 13, четырнадцатого: 14, пятнадцатого: 15,
  шестнадцатого: 16, семнадцатого: 17, восемнадцатого: 18, девятнадцатого: 19, двадцатого: 20, тридцатого: 30,
};
function wordsToDigits(t) {
  const toks = t.split(" ");
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const w = toks[i];
    if (w === "полтора" || w === "полторы") { out.push("1.5"); continue; }
    if (!(w in NUMW)) { out.push(w); continue; }
    let sum = 0, j = i, lastPlace = 1e9;
    while (j < toks.length && toks[j] in NUMW) {
      const v = NUMW[toks[j]];
      const place = v >= 100 ? 100 : v >= 20 ? 10 : 1;
      if (place >= lastPlace || (v < 20 && v >= 10 && lastPlace <= 10)) break; // «пять пять» → two numbers
      sum += v; lastPlace = v >= 10 && v < 20 ? 1 : place; j++;
    }
    let num = String(sum);
    if (toks[j] === "с" && /^половин/.test(toks[j + 1] || "")) { num = String(sum + 0.5); j += 2; }
    else if (toks[j] === "целых" && toks[j + 1] in NUMW) { num = `${sum}.${NUMW[toks[j + 1]]}`; j += 2; if (/^десят|^сот/.test(toks[j] || "")) j++; }
    out.push(num);
    i = j - 1;
  }
  return out.join(" ");
}
function normalize(raw) {
  let t = String(raw || "").toLowerCase().replace(/ё/g, "е");
  t = t.replace(/(\d)[,.](\d)/g, "$1.$2");            // 82,4 → 82.4
  t = t.replace(/(\d)\s*[xх×*]\s*(\d)/g, "$1 x $2");    // 3x10 → 3 x 10
  t = t.replace(/(\d)\s*(км|кг|см|мин|ч)(?=[^а-я]|$)/g, "$1 $2");
  t = t.replace(/(\d+)-(го|е|ого|ое)/g, "$1");          // 21-го → 21
  t = t.replace(/[«»"!?;:()\-–—]/g, " ").replace(/,/g, " ").replace(/\.(?!\d)/g, " ");
  t = t.replace(/\s+/g, " ").trim();
  t = wordsToDigits(t);
  return ` ${t} `;
}
const has = (t, re) => re.test(t);
const NUM = "(\\d+(?:\\.\\d+)?)";

// ---------- dates ----------
const MONTHS_GEN = ["январ", "феврал", "март", "апрел", "ма[йя]", "июн", "июл", "август", "сентябр", "октябр", "ноябр", "декабр"];
const WEEKDAYS = [["понедельник"], ["вторник"], ["сред", "среду"], ["четверг"], ["пятниц", "пятницу"], ["суббот", "субботу"], ["воскресень"]];
function parseDate(t) {
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (has(t, / позавчера /)) { base.setDate(base.getDate() - 2); return { key: keyOf(base), word: "позавчера" }; }
  if (has(t, / вчера /)) { base.setDate(base.getDate() - 1); return { key: keyOf(base), word: "вчера" }; }
  let m = t.match(/ (\d{1,2}) (январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]* /);
  if (m) {
    const mi = MONTHS_GEN.findIndex((r) => new RegExp(`^${r}`).test(m[2]));
    let y = today.getFullYear();
    const d = new Date(y, mi, Number(m[1]));
    if (d > today) d.setFullYear(y - 1);
    return { key: keyOf(d), word: shortDate(keyOf(d)) };
  }
  m = t.match(/ (\d{1,2}) числа /);
  if (m) { const d = new Date(today.getFullYear(), today.getMonth(), Number(m[1])); if (d > today) d.setMonth(d.getMonth() - 1); return { key: keyOf(d), word: shortDate(keyOf(d)) }; }
  for (let i = 0; i < 7; i++) {
    if (WEEKDAYS[i].some((w) => has(t, new RegExp(` (в |во )?${w}[а-я]* `)))) {
      const d = new Date(base);
      let back = (dowOf(d) - i + 7) % 7;
      d.setDate(d.getDate() - back);
      return { key: keyOf(d), word: back === 0 ? "сегодня" : shortDate(keyOf(d)) };
    }
  }
  return { key: todayKey, word: "сегодня", implicit: !has(t, / сегодня /) };
}

// ---------- workout types ----------
const TYPE_RULES = [
  ["swim", / (плав[а-я]*|бассейн[а-я]*|проплыл[а-я]*|поплавал[а-я]*|заплыв[а-я]*) /],
  ["bike", / (велосипед[а-я]*|велик[а-я]*|вело[а-я]*|велотренажер[а-я]*|проехал[а-я]*|покатал[а-я]*|сайкл[а-я]*) /],
  ["run", / (бег[а-я]*|бегал[а-я]*|пробежк[а-я]*|пробежал[а-я]*|побегал[а-я]*|забег[а-я]*|кросс|кросса|кроссе|беговая|беговой|бегу|побежал[а-я]*) /],
  ["gym", / (зал[а-я]*|брусья|брусьях|шраги|гиперэкстензи[а-я]*|скручивани[а-я]*|выпад[а-я]*|берпи|разводк[а-я]*|тренажерн[а-я]*|тренажер[а-я]*|качал[а-я]*|качалк[а-я]*|жим[а-я]*|штанг[а-я]*|гантел[а-я]*|присед[а-я]*|становая|становой|подтягиван[а-я]*|отжиман[а-я]*|силов[а-я]*|кроссфит[а-я]*|турник[а-я]*) /],
  ["yoga", / (йог[а-я]*|растяжк[а-я]*|стретчинг[а-я]*|пилатес[а-я]*|медитац[а-я]*|мобильност[а-я]*) /],
  ["walk", / (ходьб[а-я]*|прогулк[а-я]*|гулял[а-я]*|погулял[а-я]*|пешк[а-я]*|шагов|шаги|шагал[а-я]*|скандинавск[а-я]*|поход[а-я]*) /],
  ["other", / (футбол[а-я]*|теннис[а-я]*|бокс[а-я]*|единоборств[а-я]*|лыж[а-я]*|хокке[а-я]*|волейбол[а-я]*|баскетбол[а-я]*|танц[а-я]*|сквош[а-я]*|падел[а-я]*|сноуборд[а-я]*|коньк[а-я]*|скалодром[а-я]*|зарядк[а-я]*|фитнес[а-я]*|гимнастик[а-я]*|бадминтон[а-я]*|гребл[а-я]*) /],
];
function detectType(t) {
  for (const [id, re] of TYPE_RULES) if (re.test(t)) return id;
  return null;
}
const TYPE_WORD = { run: "бег", gym: "зал", bike: "велосипед", swim: "плавание", yoga: "йога", walk: "ходьба", other: "тренировка" };

// ---------- details: distance, duration, feeling ----------
function parseDistance(t) {
  let m = t.match(new RegExp(` ${NUM} (км|километр[а-я]*) `));
  if (m) return `${fmt1(Number(m[1]))} км`;
  m = t.match(/ (\d+) (м|метр[а-я]*) /);
  if (m && Number(m[1]) >= 50) return `${m[1]} м`;
  return null;
}
function parseDuration(t) {
  let h = 0, min = 0, found = false;
  let m = t.match(new RegExp(` ${NUM} (час[а-я]*|ч) `));
  if (m) { h = Number(m[1]); found = true; }
  else if (has(t, / (за |в течение |около )?(час|часик) /)) { h = 1; found = true; }
  m = t.match(/ (\d+) (минут[а-я]*|мин) /);
  if (m) { min = Number(m[1]); found = true; }
  if (has(t, / полчаса /)) { min += 30; found = true; }
  if (!found) return null;
  const total = Math.round(h * 60 + min);
  if (total >= 60) return `${Math.floor(total / 60)} ч${total % 60 ? ` ${total % 60} мин` : ""}`;
  return `${total} мин`;
}
const FEELINGS = [
  [/ (отличн[а-я]*|супер|прекрасн[а-я]*|огонь|великолепн[а-я]*) /, "отлично"],
  [/ (хорош[а-я]*|бодр[а-я]*) /, "хорошо"],
  [/ (нормальн[а-я]*|нормально|норм) /, "нормально"],
  [/ (так себе|средне|средн[а-я]*) /, "так себе"],
  [/ (устал[а-я]*|вымотал[а-я]*|выдохся|без сил) /, "устал"],
  [/ (тяжел[а-я]*|сложно|тяжко) /, "тяжело"],
  [/ (плох[а-я]*|болит|болело|болела|травм[а-я]*) /, "плохо"],
  [/ (легк[а-я]*|легко) /, "легко"],
];
function parseFeeling(t) {
  for (const [re, w] of FEELINGS) if (re.test(t)) return w;
  return null;
}
// Words that are commands, not content of the note
const FILLER = / (отметь[а-я]*|отмечай|запиши[а-я]*|записать|добавь[а-я]*|пожалуйста|у меня|сегодня|вчера|позавчера|была|был|было|тренировка|тренировку|самочувствие|я|мне|сделай|сделал[а-я]*|что|в|во|на|за|и|а|еще) /g;
function buildNote(t, type) {
  const parts = [];
  const dist = parseDistance(t), dur = parseDuration(t), feel = parseFeeling(t);
  // free fragments for gym: «жим 60 кг», «присед 100 на 5»
  const ex = [];
  const exRe = / (жим[а-я]*( ногами| гантел[а-я]*| штанг[а-я]*)?|присед[а-я]*|становая( тяга)?|становой|румынск[а-я]* тяг[а-я]*|тяга( штанги| гантели| блока| в наклоне)?|тягу|подтягивани[а-я]*|отжимани[а-я]*|брусья|брусьях|планк[а-я]*|выпад[а-я]*|бицепс|трицепс|пресс|скручивани[а-я]*|разводк[а-я]*|шраги|махи( гирей| гантелями)?|гиперэкстензи[а-я]*|ягодичный мост|икры|подъемы на носки|берпи|французский жим)( лежа| стоя| сидя)?( \d+(?:\.\d+)?( кг| раз)?)?( на \d+)?( по \d+)?( подход[а-я]*)?/g;
  let m;
  while ((m = exRe.exec(t))) ex.push(m[0].trim().replace(/(\d)\.(\d)/g, "$1,$2"));
  if (type === "gym" && has(t, / кроссфит[а-я]* /)) parts.push("кроссфит");
  if (dist) parts.push(dist);
  if (dur) parts.push(dur);
  const steps = t.match(/ (\d+(?:\.\d+)?) (шагов|шага|шаги) /);
  if (steps) parts.push(`${Number(steps[1]).toLocaleString("ru-RU")} шагов`);
  parts.push(...ex);
  if (feel) parts.push(`самочувствие ${feel}`);
  if (type === "other") {
    const sport = (t.match(TYPE_RULES.find((r) => r[0] === "other")[1]) || [])[1];
    if (sport) parts.unshift(sport);
  }
  return parts.join(", ");
}

// ---------- measurements ----------
const MEASURE_RULES = [
  ["weight", / (вес|вешу|весил[а-я]*|взвесил[а-я]*|масса) /],
  ["waist", / (тали[а-я]*) /],
  ["chest", / (груд[а-я]*|грудн[а-я]* клетк[а-я]*) /],
  ["biceps", / (бицепс[а-я]*|рук[аи]|плеч[а-я]*) /],
  ["thigh", / (бедро|бедре|ляжк[а-я]*) /],
  ["hips", / (таз[а-я]*|бедра|бедер|ягодиц[а-я]*) /],
];
function parseMeasures(t) {
  const out = {};
  for (const [id, re] of MEASURE_RULES) {
    const rx = new RegExp(re.source.replace(/ $/, "") + "(?: [а-я]+){0,2} (?<num>\\d+(?:\\.\\d+)?)(?: и (?<dec>\\d)(?= ))?(?: (?:кг|килограмм[а-я]*|см|сантиметр[а-я]*))? ");
    const m = t.match(rx);
    if (!m) continue;
    let v = Number(m.groups.num);
    if (m.groups.dec && !m.groups.num.includes(".")) v = Number(`${m.groups.num}.${m.groups.dec}`);
    if (!Number.isFinite(v)) continue;
    if (id === "weight" && (v < 25 || v > 300)) continue;
    if (id !== "weight" && (v < 15 || v > 250)) continue;
    out[id] = Math.round(v * 10) / 10;
  }
  return out;
}

// ---------- intent detection ----------
const QUESTION = /^ (сколько|какой|какая|какие|каков|когда|что|как|покажи|скажи|расскажи|напомни|есть ли|ли) /;
function parse(raw) {
  const t = normalize(raw);
  const date = parseDate(t);
  const type = detectType(t);
  const measures = parseMeasures(t);
  const isQ = QUESTION.test(t) || / (сколько|какой у меня|какая у меня) /.test(t);

  if (has(t, / (что ты умеешь|помощь|помоги|команды|что можно сказать|что сказать) /)) return { intent: "help" };
  if (has(t, / (покажи|как делать|как выполнять|как правильно|что значит|что такое|техника|технику) /) && !has(t, / (камер[а-я]*|проверь|следи) /)) {
    const f = typeof findExercises === "function" ? findExercises(t) : [];
    const hit = f.map((x) => (x.ex && x.ex.id) || x).find((id) => typeof id === "string" && typeof has3D === "function" && has3D(id));
    if (hit) return { intent: "demo3d", ex: hit };
  }
  if (has(t, / (камер[а-я]*|считай|посчитай|проверь технику|проверь мою технику|следи за техникой) /)) {
    const ex = has(t, / отжиман[а-я]* /) ? "pushup" : has(t, / выпад[а-я]* /) ? "lunge" : has(t, / (бицепс[а-я]*|сгибани[а-я]*) /) ? "curl" : has(t, / (звездочк[а-я]*|прыжк[а-я]*|джампинг) /) ? "jacks" : has(t, / планк[а-я]* /) ? "plank" : "squat";
    return { intent: "camera", ex };
  }
  if (has(t, / (разминк[а-я]*) /)) return { intent: "warmup" };
  if (has(t, / (заминк[а-я]*) /)) return { intent: "cooldown" };
  if (has(t, / (готовност[а-я]*|восстановил[а-я]*|восстановлени[а-я]*|можно ли (сегодня )?тренироваться|перетренир[а-я]*) /)) return { intent: "readiness" };
  if (has(t, / (уровень|уровне|ранг|опыт[а-я]*) /) && !has(t, / \d/)) return { intent: "level" };
  if (has(t, / (по плану|план на сегодня|что сегодня|какая (сегодня )?тренировка|что делать сегодня|тренировка на сегодня|что у меня сегодня) /) && !/ (на|для) (грудь|груди|спин|ноги|ног|плеч|руки|рук|пресс)/.test(t)) return { intent: "planToday" };
  const sleepM = t.match(/ (сон|спал[а-я]*|поспал[а-я]*) (\d|отлично|хорошо|нормально|плохо|ужасно|мало|отвратительно)/);
  const moodM = t.match(/ (самочувстви[а-я]*|настроени[а-я]*|энерги[а-я]*|чувствую себя) (\d|отлично|отличное|хорошо|хорошее|нормально|нормальное|плохо|плохое|ужасно|так себе)/);
  if ((sleepM || (moodM && !detectType(t))) && !parseWorkoutText(t).some((w) => w.sets.length)) {
    const val = (w) => /^\d$/.test(w) ? Math.max(1, Math.min(5, Number(w))) : /^отлич/.test(w) ? 5 : /^хорош/.test(w) ? 4 : /^(норм|так)/.test(w) ? 3 : /^(плох|мало)/.test(w) ? 2 : 1;
    return { intent: "wellness", sleep: sleepM ? val(sleepM[2]) : null, mood: moodM ? val(moodM[2]) : null };
  }
  const exFound = findExercises(t);
  const gp = t.match(/ (на|для) (грудь|груди|спин[уаы]|ноги|ног|плеч[иа]|руки|рук|бицепс|трицепс|пресс) /);
  if (gp && has(t, / (что|какие|какое|план|делать|сделать|потренировать|покачать|упражнени[а-я]*) /) && !has(t, / \d/)) {
    const w = gp[2];
    const g = /^груд/.test(w) ? "chest" : /^спин/.test(w) ? "back" : /^ног/.test(w) ? "legs" : /^плеч/.test(w) ? "shoulders" : /^пресс/.test(w) ? "abs" : "arms";
    return { intent: "groupPlan", group: g };
  }
  if (exFound.length && (QUESTION.test(t) || has(t, / (какие|какой|прогресс[а-я]*|рекорд[а-я]*|сколько я жал|сколько жму|прошлый раз|в прошлый) /)) && !has(t, / \d+ на \d+ /)) {
    return { intent: "exInfo", exId: exFound[0].ex.id };
  }
  if (has(t, / (еще|добавь|плюс) (один |1 )?подход /) && !exFound.length) {
    return { intent: "addSet", date: parseDate(t), sets: parseLooseSets(t) };
  }
  const workouts = parseWorkoutText(t).filter((w) => w.sets.length);
  if (workouts.length) return { intent: "logSets", date: parseDate(t), workouts, type, feel: parseFeeling(t), dur: parseDuration(t) };
  if (has(t, / (мышц[а-я]*|групп[а-я]* мышц|давно не (тренировал|качал|нагружал)[а-я]*|что (мне )?(потренировать|покачать)|что качать) /)) return { intent: "muscles" };
  if (has(t, / (сторис|картинк[а-я]*|поделись|поделиться|инстаграм[а-я]*) /)) return { intent: "share" };

  // timer commands
  if (has(t, / (стоп|пауза|останови[а-я]*|остановись|хватит|выключи таймер) /)) return { intent: "timerStop" };
  const restCmd = has(t, / отдых[а-я]* /) && (has(t, / (запусти|включи|засеки|поставь|начни|давай) /) || has(t, / \d+(?:\.\d+)? (секунд[а-я]*|сек|минут[а-я]*|мин) /) || has(t, / (минуту|полминуты) /)) && !Object.keys(measures).length && !type;
  if (has(t, / (табат[а-я]*|интервал[а-я]*|таймер[а-я]*|секундомер[а-я]*) /) || restCmd) {
    const r = { intent: "timer", mode: "interval" };
    if (has(t, / секундомер[а-я]* /)) r.mode = "stopwatch";
    else if (has(t, / табат[а-я]* /)) Object.assign(r, { work: 20, rest: 10, rounds: 8 });
    else if (has(t, / отдых[а-я]* /) && !has(t, / интервал[а-я]* /)) {
      r.mode = "rest";
      const sec = t.match(/ (\d+(?:\.\d+)?) (секунд[а-я]*|сек) /), mn = t.match(/ (\d+(?:\.\d+)?) (минут[а-я]*|мин) /);
      if (sec) r.restDur = Math.round(Number(sec[1]));
      else if (mn) r.restDur = Math.round(Number(mn[1]) * 60);
      else if (has(t, / минуту /)) r.restDur = 60;
      else if (has(t, / полминуты /)) r.restDur = 30;
    }
    const wr = t.match(/ (\d+) (?:на|через|отдых) (\d+) /);
    if (wr && r.mode === "interval") { r.work = Number(wr[1]); r.rest = Number(wr[2]); }
    const rd = t.match(/ (\d+) (раунд[а-я]*|круг[а-я]*|подход[а-я]*|раз) /);
    if (rd && r.mode === "interval") r.rounds = Number(rd[1]);
    return r;
  }

  // questions
  if (isQ || has(t, / (прогноз|сводк[а-я]*|итог[а-я]*|брифинг|статистик[а-я]*|отчет) /)) {
    if (has(t, / (прогноз[а-я]*|через \d+ (месяц[а-я]*|мес|недел[а-я]*)|что будет|двойник[а-я]*|буду весить|будет вес|буду выглядеть|через полгода|через год) /)) {
      const mm = t.match(/ через (\d+) (месяц[а-я]*|мес|недел[а-я]*) /);
      let months = 6;
      if (mm) months = /недел/.test(mm[2]) ? Math.max(1, Math.round(Number(mm[1]) / 4.3)) : Number(mm[1]);
      if (has(t, / (через )?(полгода) /)) months = 6;
      if (has(t, / (через )?год /)) months = 12;
      return { intent: "forecast", months: Math.min(24, months) };
    }
    if (has(t, / (сери[а-я]*|подряд) /)) return { intent: "streak" };
    if (has(t, / (когда) /) && (type || has(t, / последн[а-я]* /))) return { intent: "lastType", type };
    if (has(t, / (до цели|цел[а-я]*|осталось|план[а-я]*) /)) return { intent: "goal" };
    const mq = MEASURE_RULES.find(([, re]) => re.test(t));
    if (mq && !Object.keys(measures).length && !has(t, / (тренировал|занимал|раз|тренировок) /)) return { intent: "measureQ", metric: mq[0] };
    if (has(t, / (сколько|число|количеств[а-я]*) /) && (has(t, / (тренир[а-я]*|занимал[а-я]*|раз|тренировок|бегал|ходил|плавал|был[а-я]*) /) || type)) {
      return { intent: "count", type: type === "other" ? null : type, period: parsePeriod(t) };
    }
    if (has(t, / (сводк[а-я]*|итог[а-я]*|брифинг|статистик[а-я]*|отчет|как дела|как я|как у меня) /)) return { intent: "briefing" };
    if (has(t, / (что было|что я делал|чем я занимал[а-я]*) /)) return { intent: "dayInfo", date };
  }

  // undo / remove a workout
  if (has(t, / (отмени[а-я]*|удали[а-я]*|сними[а-я]*|убери[а-я]*|сотри[а-я]*|не было|не тренировал[а-я]*|пропустил[а-я]*) /)) {
    return { intent: "unmark", date };
  }

  const wantsMark = type || has(t, / (тренировк[а-я]*|позанимался|отметь[а-я]*|отмечай|запиши[а-я]*|добавь[а-я]*|тренировал[а-я]*|позанимал[а-я]*|занимал[а-я]*|потренировал[а-я]*|позанимался|тренировка был[а-я]*) /);
  if (Object.keys(measures).length) return { intent: "measure", date, measures, alsoMark: type ? { type, note: buildNote(t, type) } : null };
  if (wantsMark) return { intent: "mark", date, type, note: buildNote(t, type) };

  if (has(t, / (сводк[а-я]*|итог[а-я]*|как дела|привет|доброе утро|добрый день|добрый вечер) /)) return { intent: "briefing" };
  return { intent: "unknown", text: t.trim() };
}
function parsePeriod(t) {
  if (has(t, / (недел[а-я]*) /)) return { kind: "week" };
  if (has(t, / (год[а-я]*|за год) /) && !has(t, / прошл[а-я]* год /)) return { kind: "year" };
  if (has(t, / (всего|за все время|вообще) /)) return { kind: "all" };
  const m = t.match(/ (январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]* /);
  if (m) {
    const mi = MONTHS_GEN.findIndex((r) => new RegExp(`^${r}`).test(m[1]));
    let y = today.getFullYear();
    if (mi > today.getMonth()) y--;
    return { kind: "month", y, m: mi };
  }
  if (has(t, / прошл[а-я]* месяц[а-я]* /)) { const d = new Date(today.getFullYear(), today.getMonth() - 1, 1); return { kind: "month", y: d.getFullYear(), m: d.getMonth() }; }
  return { kind: "month", y: today.getFullYear(), m: today.getMonth() };
}

// ---------- answers ----------
const ORD_F = ["", "первая", "вторая", "третья", "четвертая", "пятая", "шестая", "седьмая", "восьмая", "девятая", "десятая",
  "одиннадцатая", "двенадцатая", "тринадцатая", "четырнадцатая", "пятнадцатая", "шестнадцатая", "семнадцатая", "восемнадцатая", "девятнадцатая", "двадцатая"];
const ordF = (n) => ORD_F[n] || `${n}-я`;
const trn = (n) => `${n} ${plural(n, ["тренировка", "тренировки", "тренировок"])}`;
const dayW = (n) => `${n} ${plural(n, ["день", "дня", "дней"])}`;
const MONTH_PREP = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
function weekCount() {
  const mon = mondayOf(today); let n = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); if (done[keyOf(d)]) n++; }
  return n;
}
function monthCount(y, m) {
  const p = key(y, m, 1).slice(0, 8);
  return doneKeys().filter((k) => k.startsWith(p)).length;
}
function dateWord(k) {
  if (k === todayKey) return "сегодня";
  const y = new Date(today); y.setDate(today.getDate() - 1);
  if (k === keyOf(y)) return "вчера";
  return shortDate(k);
}
function weekLine() {
  const w = weekCount();
  if (w >= weeklyGoal) return w === weeklyGoal ? "Недельная цель выполнена." : `Это уже ${w} за неделю, цель перевыполнена.`;
  return `До недельной цели еще ${weeklyGoal - w}.`;
}

function act(p) {
  switch (p.intent) {
    case "help":
      return { text: "Подходы: «Жим лёжа 60 на 10, три подхода», «Присед 100 на 5, 110 на 3», «Подтягивания 10, 8, 7», «Ещё подход 80 на 6». Вопросы: «Какие веса были в жиме?», «Что сегодня делать на грудь?». Также: «Отметь сегодня бег 5 километров за 28 минут», «Вчера был зал, жим 60 килограмм», «Вес 82 и 4, талия 89», «Сколько тренировок в декабре?», «Какая у меня серия?», «Прогноз на полгода», «Запусти табату», «Отдых 90 секунд»." };

    case "mark": {
      const k = p.date.key;
      if (k > todayKey) return { text: "Будущие дни отмечать нельзя.", miss: true };
      const prevDet = details[k] ? { ...details[k] } : null;
      const next = { ...(details[k] || {}) };
      if (p.type) next.type = p.type;
      if (p.note) next.note = p.note;
      if (next.type || next.note) details[k] = next;
      saveDetails();
      const restore = () => { if (prevDet) details[k] = prevDet; else delete details[k]; saveDetails(); };
      const was = !!done[k];
      setDay(k, true, { extraUndo: restore });
      const dw = dateWord(k);
      let txt = `Записал ${/^\d/.test(dw) ? `на ${dw}` : `на ${dw}`}: ${p.type ? TYPE_WORD[p.type] : "тренировка"}${p.note ? `, ${p.note}` : ""}.`;
      if (!was) {
        const inWeek = keyOf(mondayOf(dateFromKey(k))) === keyOf(mondayOf(today));
        if (inWeek) txt += ` Это ${ordF(weekCount())} тренировка на неделе. ${weekLine()}`;
        const st = computeStreaks().current;
        if (st >= 2 && k === todayKey) txt += ` Серия ${dayW(st)} подряд.`;
      } else txt += " Детали обновил.";
      return { text: txt };
    }

    case "unmark": {
      const k = p.date.key;
      if (!done[k]) return { text: `${dateWord(k).replace(/^./, (c) => c.toUpperCase())} тренировка и так не отмечена.`, miss: true };
      setDay(k, false);
      return { text: `Снял отметку за ${dateWord(k) === "сегодня" ? "сегодня" : dateWord(k)}. Если ошибся — нажмите «Отменить».` };
    }

    case "measure": {
      const date = p.date.key;
      const prevBody = body.map((e) => ({ ...e }));
      const prevLatest = {};
      METRICS.forEach((m) => { const s = metricSeries(m.id).filter((e) => e.date < date); if (s.length) prevLatest[m.id] = s[s.length - 1]; });
      let entry = body.find((e) => e.date === date);
      if (!entry) { entry = { date }; body.push(entry); }
      Object.assign(entry, p.measures);
      saveBody();
      const parts = [], deltas = [];
      Object.entries(p.measures).forEach(([id, v]) => {
        const m = MET[id];
        parts.push(`${m.name.toLowerCase()} ${fmt1(v)} ${m.unit}`);
        const pr = prevLatest[id];
        if (pr) {
          const d = Math.round((v - pr[id]) * 10) / 10;
          const days = Math.round((dateFromKey(date) - dateFromKey(pr.date)) / MS_DAY);
          if (d) deltas.push(`${m.name.toLowerCase()} ${d > 0 ? "плюс" : "минус"} ${fmt1(Math.abs(d))} ${m.unit} за ${dayW(days)}`);
          else deltas.push(`${m.name.toLowerCase()} без изменений`);
        }
      });
      if (p.alsoMark) act({ intent: "mark", date: p.date, type: p.alsoMark.type, note: p.alsoMark.note });
      else render();
      showToast("Замер сохранен", () => { body = prevBody; saveBody(); render(); });
      let txt = `Записал: ${parts.join(", ")}${p.date.word !== "сегодня" ? `, ${p.date.word}` : ""}.`;
      if (deltas.length) txt += ` ${deltas.join("; ").replace(/^./, (c) => c.toUpperCase())}.`;
      if (deltas.some((d) => / минус /.test(` ${d} `)) && (p.measures.weight || p.measures.waist)) txt += " Так держать.";
      return { text: txt };
    }

    case "measureQ": {
      const s = metricSeries(p.metric);
      const m = MET[p.metric];
      if (!s.length) return { text: `${m.name} еще не записан${p.metric === "weight" ? "" : "а"}. Скажите, например: «${m.name} ${m.ph}».`, miss: true };
      const last = s[s.length - 1];
      let txt = `${m.name}: ${fmt1(last[p.metric])} ${m.unit}, замер ${dateWord(last.date)}.`;
      if (s.length > 1) {
        const first = s[0];
        const d = Math.round((last[p.metric] - first[p.metric]) * 10) / 10;
        txt += ` С ${shortDate(first.date)} ${d === 0 ? "без изменений" : `${d > 0 ? "плюс" : "минус"} ${fmt1(Math.abs(d))} ${m.unit}`}.`;
      }
      return { text: txt };
    }

    case "count": {
      const pr = p.period;
      let keys = doneKeys(), label;
      if (pr.kind === "week") { const mon = keyOf(mondayOf(today)); keys = keys.filter((k) => k >= mon); label = "на этой неделе"; }
      else if (pr.kind === "year") { keys = keys.filter((k) => k.startsWith(`${today.getFullYear()}-`)); label = `в ${today.getFullYear()} году`; }
      else if (pr.kind === "all") label = "всего";
      else { const pre = key(pr.y, pr.m, 1).slice(0, 8); keys = keys.filter((k) => k.startsWith(pre)); label = `в ${MONTH_PREP[pr.m]}`; }
      if (p.type) {
        const n = keys.filter((k) => details[k]?.type === p.type).length;
        return { text: `${TYPE_WORD[p.type].replace(/^./, (c) => c.toUpperCase())} ${label}: ${n} ${plural(n, ["раз", "раза", "раз"])}.` };
      }
      let txt = `${label.replace(/^./, (c) => c.toUpperCase())} ${trn(keys.length)}.`;
      const byType = {};
      keys.forEach((k) => { const tp = details[k]?.type; if (tp) byType[tp] = (byType[tp] || 0) + 1; });
      const top = Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (top.length) txt += ` Из них ${top.map(([tp, n]) => `${TYPE_WORD[tp]} ${n}`).join(", ")}.`;
      if (pr.kind === "month" && pr.y === today.getFullYear() && pr.m === today.getMonth()) {
        const left = monthlyGoal - keys.length;
        txt += left > 0 ? ` До цели месяца ${left}.` : " Цель месяца выполнена.";
      }
      if (pr.kind === "week") txt += ` ${weekLine()}`;
      return { text: txt };
    }

    case "streak": {
      const s = computeStreaks();
      if (!s.current) return { text: `Сейчас серии нет. Лучшая серия — ${dayW(s.best)}. Отметьте сегодняшнюю тренировку, чтобы начать новую.` };
      return { text: `Серия ${dayW(s.current)} подряд. Лучшая — ${dayW(s.best)}.${s.current >= s.best && s.current > 1 ? " Это ваш рекорд." : ""}` };
    }

    case "goal": {
      const mc = monthCount(today.getFullYear(), today.getMonth());
      const yc = doneKeys().filter((k) => k.startsWith(`${today.getFullYear()}-`)).length;
      const daysLeft = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate();
      const ml = monthlyGoal - mc;
      let txt = ml > 0 ? `До цели месяца ${trn(ml)}, осталось ${dayW(daysLeft)}.` : "Цель месяца выполнена.";
      const wl = weeklyGoal - weekCount();
      txt += wl > 0 ? ` На этой неделе нужно еще ${wl}.` : " Недельная цель выполнена.";
      const yl = yearlyGoal - yc;
      txt += yl > 0 ? ` До годовой цели ${yl}.` : " Годовая цель выполнена.";
      return { text: txt };
    }

    case "lastType": {
      const keys = doneKeys().filter((k) => !p.type || p.type === "other" || details[k]?.type === p.type);
      if (!keys.length) return { text: p.type ? `${TYPE_WORD[p.type].replace(/^./, (c) => c.toUpperCase())} еще не записан.` : "Тренировок еще нет.", miss: true };
      const k = keys[keys.length - 1];
      const ago = Math.round((dateFromKey(todayKey) - dateFromKey(k)) / MS_DAY);
      const note = details[k]?.note ? ` (${details[k].note})` : "";
      return { text: `Последний раз ${p.type ? TYPE_WORD[p.type] : "тренировка"} ${dateWord(k)}${ago > 1 ? `, ${dayW(ago)} назад` : ""}${note}.` };
    }

    case "dayInfo": {
      const k = p.date.key;
      if (!done[k]) return { text: `${dateWord(k).replace(/^./, (c) => c.toUpperCase())} тренировки не было.` };
      const d = details[k] || {};
      return { text: `${dateWord(k).replace(/^./, (c) => c.toUpperCase())}: ${d.type ? TYPE_WORD[d.type] : "тренировка"}${d.note ? `, ${d.note}` : ""}.` };
    }

    case "forecast": {
      const n = p.months;
      const w0 = projectMetric("weight", 0), t0 = projectMetric("waist", 0);
      if (w0 == null && t0 == null) return { text: "Для прогноза нужен хотя бы один замер. Скажите, например: «Вес 82 и 4».", miss: true };
      const pace = fmt1(Math.round(paceNow() * 10) / 10);
      const fmtP = (plus) => [w0 != null ? `вес около ${fmt1(projectMetric("weight", n, plus))} кг` : null, t0 != null ? `талия ${fmt1(projectMetric("waist", n, plus))} см` : null].filter(Boolean).join(", ");
      const mw = `${n} ${plural(n, ["месяц", "месяца", "месяцев"])}`;
      return { text: `Через ${mw} при текущем темпе, ${pace} в неделю: ${fmtP(false)}. С одной тренировкой в неделю сверху: ${fmtP(true)}. Это оценка по вашим замерам.`, twin: true };
    }

    case "briefing": {
      const st = computeStreaks().current;
      const rd = readiness();
      const psB = plan ? plannedSession(todayKey) : null;
      const mc = monthCount(today.getFullYear(), today.getMonth());
      let txt = `Готовность ${rd.score} из 100 — ${rd.label.toLowerCase()}. `;
      txt += psB ? `По плану: ${speakSession(psB)} ` : plan && planWeek(todayKey) ? "По плану сегодня отдых. " : "";
      txt += done[todayKey] ? "Сегодня тренировка уже отмечена." : "Сегодня тренировки пока нет.";
      txt += ` На этой неделе ${weekCount()} из ${weeklyGoal}. В ${MONTH_PREP[today.getMonth()]} ${trn(mc)}${mc < monthlyGoal ? `, до цели ${monthlyGoal - mc}` : ", цель выполнена"}.`;
      if (st) txt += ` Серия ${dayW(st)}.`;
      const ws = metricSeries("weight");
      if (ws.length) {
        const last = ws[ws.length - 1];
        const since = Math.round((dateFromKey(todayKey) - dateFromKey(last.date)) / MS_DAY);
        txt += ` Вес ${fmt1(last.weight)} кг${since >= 7 ? `, последний замер ${dayW(since)} назад — пора взвеситься` : ""}.`;
      }
      return { text: txt };
    }

    case "timer": {
      closeVoice(true);
      if (p.mode === "interval") Object.assign(tcfg, { work: p.work ?? tcfg.work, rest: p.rest ?? tcfg.rest, rounds: p.rounds ?? tcfg.rounds });
      if (p.mode === "rest" && p.restDur) tcfg.restDur = Math.max(5, Math.min(1800, p.restDur));
      saveTcfg();
      openTimer();
      tMode = p.mode;
      resetTimer();
      startTimer();
      return { text: null };
    }
    case "timerStop": {
      if (T && T.running) { pauseTimer(); return { text: "Поставил таймер на паузу." }; }
      return { text: "Таймер и так не запущен.", miss: true };
    }
    case "logSets": {
      const k = p.date.key;
      if (k > todayKey) return { text: "Будущие дни отмечать нельзя.", miss: true };
      const wasDone = !!done[k], prevDet = details[k] ? { ...details[k] } : null, prevSets = JSON.stringify(setsLog[k] || null);
      p.workouts.forEach((w) => addSets(k, w.exId, w.sets, { quiet: true }));
      if (p.type && p.type !== "gym" || p.feel || p.dur) {
        const d = { ...(details[k] || {}) };
        if (p.type && p.type !== "other") d.type = p.type;
        const extra = [p.dur, p.feel ? `самочувствие ${p.feel}` : null].filter(Boolean).join(", ");
        if (extra) d.note = d.note ? `${d.note}, ${extra}` : extra;
        details[k] = d; saveDetails(); render();
      }
      window.voiceUndo = () => {
        const b = JSON.parse(prevSets); if (b) setsLog[k] = b; else delete setsLog[k]; saveSets();
        if (prevDet) details[k] = prevDet; else delete details[k]; saveDetails();
        if (!wasDone) { delete done[k]; saveDone(done); }
        render();
      };
      const parts = p.workouts.map((w) => {
        const ex = exInfo(w.exId);
        let line = `${ex.name}: ${fmtSetsSpeech(w.sets)}.`;
        const cmp = compareToPrev(w.exId, k);
        if (cmp) {
          if (cmp.record) line += " Новый рекорд!";
          else if (cmp.dW) line += ` Это на ${fmt1(Math.abs(cmp.dW))} кг ${cmp.dW > 0 ? "больше" : "меньше"}, чем ${shortDate(cmp.prev.date)}.`;
          else if (cmp.dVol) line += ` Объём ${cmp.dVol > 0 ? "плюс" : "минус"} ${Math.abs(cmp.dVol)}% к прошлому разу.`;
          else if (cmp.dReps) line += ` Повторов ${cmp.dReps > 0 ? "больше" : "меньше"} на ${Math.abs(cmp.dReps)}.`;
          else line += " Как в прошлый раз.";
        } else line += " Первая запись этого упражнения.";
        return line;
      });
      let txt = `Записал${k === todayKey ? "" : ` на ${dateWord(k)}`}. ${parts.join(" ")}`;
      if (p.workouts.length === 1) {
        const sg = suggestNext(p.workouts[0].exId);
        if (sg && k === todayKey) txt += ` В следующий раз: ${fmtSetsSpeech(sg.sets)}.`;
      }
      return { text: txt, exId: p.workouts.length === 1 ? p.workouts[0].exId : null };
    }

    case "addSet": {
      const k = p.date.key;
      const day = setsLog[k];
      if (!day || !day.length) return { text: "Сначала назовите упражнение, например: «Жим лёжа 80 на 6».", miss: true };
      if (!p.sets.length) return { text: "Не расслышал вес и повторы. Скажите, например: «Ещё подход 80 на 6».", miss: true };
      const withW = p.sets.some((x) => x.w != null && x.w > 0);
      const last = [...day].reverse().find((e) => !withW || exInfo(e.ex).kind === "w" || e.sets.some((x) => x.w)) || day[day.length - 1];
      const prev = JSON.stringify(setsLog[k]);
      addSets(k, last.ex, p.sets, { quiet: true });
      window.voiceUndo = () => { setsLog[k] = JSON.parse(prev); saveSets(); render(); };
      const total = setsLog[k].find((e) => e.ex === last.ex).sets.length;
      return { text: `Добавил подход: ${exInfo(last.ex).name.toLowerCase()}, ${fmtSetsSpeech(p.sets)}. Всего подходов: ${total}.` };
    }

    case "exInfo": {
      const ex = exInfo(p.exId), ss = exSessions(p.exId);
      if (!ss.length) return { text: `${ex.name} еще не записан. Скажите, например: «${ex.name} 60 на 10, три подхода».`, miss: true };
      const last = ss[ss.length - 1], st = ss.map((x) => sessionStats(x.sets));
      let txt = `${ex.name}: в прошлый раз, ${last.date === todayKey ? "сегодня" : shortDate(last.date)}, ${fmtSetsSpeech(last.sets)}.`;
      const maxW = Math.max(0, ...st.map((x) => x.topW || 0));
      if (maxW) txt += ` Рекорд — ${fmt1(maxW)} кг.`;
      if (ss.length >= 2 && st[0].topW && maxW) {
        const d = Math.round((st[st.length - 1].topW - st[0].topW) * 10) / 10;
        if (d) txt += ` С ${shortDate(ss[0].date)} ${d > 0 ? "плюс" : "минус"} ${fmt1(Math.abs(d))} кг.`;
      }
      const sg = suggestNext(p.exId);
      if (sg) txt += ` Сегодня: ${fmtSetsSpeech(sg.sets)} — ${sg.why}.`;
      return { text: txt, exId: p.exId };
    }

    case "groupPlan": {
      const DEF = { chest: ["bench", "pushup", "fly"], back: ["pullup", "row", "hyper"], legs: ["squat", "lunge", "rdl"], shoulders: ["ohp", "raise"], arms: ["curl", "triceps", "dips"], abs: ["plank", "crunch"] };
      const G = { chest: "грудь", back: "спину", legs: "ноги", shoulders: "плечи", arms: "руки", abs: "пресс" };
      const ids = [...new Set(Object.values(setsLog).flat().map((e) => e.ex))].filter((id) => exInGroup(id, p.group))
        .sort((a, b) => exSessions(b).pop().date.localeCompare(exSessions(a).pop().date)).slice(0, 4);
      if (!ids.length) return { text: `На ${G[p.group]} пока нет записей. Хороший базовый набор: ${DEF[p.group].map((id) => EX_BY_ID[id].name.toLowerCase()).join(", ")}. Говорите подходы — я запомню веса и подскажу прогресс.` };
      const lines = ids.map((id) => { const sg = suggestNext(id); return `${exInfo(id).name.toLowerCase()} — ${sg ? fmtSetsSpeech(sg.sets) : "как в прошлый раз"}`; });
      return { text: `План на ${G[p.group]}: ${lines.join("; ")}.`, group: p.group };
    }

    case "planToday": {
      if (!plan) return { text: "Плана на год пока нет. Откройте вкладку «План» — соберу его за минуту под вашу цель.", miss: true };
      const ps = plannedSession(todayKey);
      const info = planWeek(todayKey);
      if (!info) return { text: todayKey < plan.start ? `План начнётся ${shortDate(plan.start)}.` : "Годовой план завершён." };
      const r = readiness();
      if (!ps) return { text: `Сегодня по плану отдых. Неделя ${info.week + 1}, фаза «${info.phase}». Готовность ${r.score} из 100.` };
      let txt = `Неделя ${info.week + 1} из 52, фаза «${info.phase}»${info.deload ? ", разгрузочная неделя" : ""}. Сегодня — ${speakSession(ps)} Готовность ${r.score} из 100: ${r.label.toLowerCase()}.`;
      if (r.score < 40 && !ps.run) txt += " Советую снизить веса на 10–15 процентов.";
      return { text: txt, plan: true };
    }
    case "wellness": {
      const prev = wellness[todayKey] ? { ...wellness[todayKey] } : null;
      wellness[todayKey] = { ...(wellness[todayKey] || {}), ...(p.sleep ? { sleep: p.sleep } : {}), ...(p.mood ? { mood: p.mood } : {}) };
      saveWell(); render();
      window.voiceUndo = () => { if (prev) wellness[todayKey] = prev; else delete wellness[todayKey]; saveWell(); render(); };
      const r = readiness();
      return { text: `Записал${p.sleep ? ` сон ${p.sleep} из 5` : ""}${p.sleep && p.mood ? "," : ""}${p.mood ? ` самочувствие ${p.mood} из 5` : ""}. Готовность ${r.score} из 100 — ${r.label.toLowerCase()}.` };
    }
    case "readiness": {
      const r = readiness();
      return { text: `Готовность ${r.score} из 100 — ${r.label.toLowerCase()}. ${r.why.slice(0, 3).join(". ")}.` };
    }
    case "level": {
      const L = levelInfo();
      return { text: `${L.rank}, уровень ${L.L}. ${L.xp} очков опыта, до следующего уровня ${L.need - L.into}.` };
    }
    case "demo3d": { closeVoice(true); open3DDemo(p.ex); return { text: null }; }
    case "camera": { closeVoice(true); openCamera(p.ex); return { text: null }; }
    case "warmup": { closeVoice(true); startGuided("Разминка", warmupSteps()); return { text: null }; }
    case "cooldown": { closeVoice(true); startGuided("Заминка", COOLDOWN); return { text: null }; }

    case "muscles": {
      const st = muscleStats(7);
      if (!Object.keys(st.last).length) return { text: "Пока не знаю, какие мышцы работали. Говорите упражнения, например: «Зал, жим 60, тяга 50, присед 80».", miss: true };
      const top = Object.entries(st.sum).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => MUSCLES[id].toLowerCase());
      const groups = [["ноги", ["quads", "hamstrings", "glutes", "calves"]], ["спину", ["lats", "traps", "lowerback"]], ["грудь", ["chest"]], ["руки", ["biceps", "triceps"]], ["плечи", ["shoulders"]], ["пресс", ["abs"]]];
      const stale = groups.map(([n, ids]) => { const l = ids.map((id) => st.last[id]).filter(Boolean).sort().pop(); return [n, l ? Math.round((dateFromKey(todayKey) - dateFromKey(l)) / MS_DAY) : null]; })
        .filter(([, d]) => d === null || d >= 7).sort((a, b) => (b[1] ?? 999) - (a[1] ?? 999));
      let txt = top.length ? `За неделю больше всего работали: ${top.join(", ")}.` : "За последнюю неделю нагрузки на мышцы не было.";
      if (stale.length) txt += ` Давно не тренировали: ${stale.map(([n, d]) => d === null ? `${n} — ни разу` : `${n} — ${dayW(d)}`).join(", ")}. Следующую тренировку стоит посвятить: ${stale[0][0]}.`;
      else txt += " Все группы получали нагрузку, баланс хороший.";
      return { text: txt, muscles: true };
    }
    case "share":
      return { text: "Нажмите кнопку ниже — сделаю картинку с календарем месяца для сторис.", share: true };
    default:
      return { text: `Не понял, что сделать с «${p.text}». Скажите, например: «Отметь сегодня бег 5 километров» или «Сколько тренировок в этом месяце?».`, miss: true };
  }
}

// ---------- UI + speech ----------
const vb = document.getElementById("voice-backdrop");
const vp = vb.querySelector(".voice-panel");
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false, gotFinal = false;
const EXAMPLES = [
  "Считай приседания",
  "Что сегодня по плану?",
  "Сон 4, самочувствие 5",
  "Запусти разминку",
  "Жим лёжа 60 на 10, три подхода",
  "Ещё подход 70 на 8",
  "Какие веса были в жиме?",
  "Что сегодня делать на ноги?",
  "Отметь сегодня бег 5 км за 28 минут, самочувствие отличное",
  "Вчера был зал, жим 60 кг",
  "Вес 82,4, талия 89",
  "Сколько тренировок в этом месяце?",
  "Какая у меня серия?",
  "Прогноз на полгода",
  "Сводка",
  "Какие мышцы я давно не тренировал?",
  "Запусти табату",
];
function speakAlways(text) {
  if (!text || !("speechSynthesis" in window)) return;
  try {
    speechSynthesis.cancel();
    if (!ruVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(text.replace(/«|»/g, ""));
    u.lang = "ru-RU"; if (ruVoice) u.voice = ruVoice; u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch {}
}
function setVState(state, label) {
  vp.classList.toggle("listening", state === "listening");
  vp.classList.toggle("thinking", state === "thinking");
  document.getElementById("voice-state").textContent = label;
}
function showReply(res) {
  const box = document.getElementById("voice-reply");
  const actions = document.getElementById("voice-actions");
  actions.innerHTML = "";
  if (!res || !res.text) { box.hidden = true; return; }
  box.hidden = false;
  box.textContent = res.text;
  box.classList.toggle("miss", !!res.miss);
  if (res.share) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Сделать картинку";
    b.addEventListener("click", () => { closeVoice(true); document.getElementById("open-share").click(); });
    actions.appendChild(b);
  }
  if (res.undo) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Отменить";
    b.addEventListener("click", () => {
      const fn = res.undo; res.undo = null; window.voiceUndo = null;
      fn(); actions.innerHTML = "";
      box.textContent = "Отменил."; box.classList.add("miss"); speakAlways("Отменил");
    });
    actions.appendChild(b);
  }
  if (res.plan) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Открыть план";
    b.addEventListener("click", () => { closeVoice(true); setTab("plan"); });
    actions.appendChild(b);
  }
  if (res.exId) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Открыть прогресс";
    b.addEventListener("click", () => { closeVoice(true); openExercise(res.exId); });
    actions.appendChild(b);
  }
  if (res.group) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Показать упражнения";
    b.addEventListener("click", () => { closeVoice(true); exGroup = res.group; muscleSel = null; render(); document.getElementById("ex-panel").scrollIntoView({ behavior: "smooth" }); });
    actions.appendChild(b);
  }
  if (res.muscles) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Показать карту мышц";
    b.addEventListener("click", () => { closeVoice(true); document.getElementById("muscle-panel").scrollIntoView({ behavior: "smooth" }); });
    actions.appendChild(b);
  }
  if (res.twin) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ghost-btn"; b.textContent = "Показать двойника";
    b.addEventListener("click", () => { closeVoice(true); document.getElementById("twin-panel").scrollIntoView({ behavior: "smooth" }); });
    actions.appendChild(b);
  }
  speakAlways(res.text);
}
function handleUtterance(alts) {
  const list = (Array.isArray(alts) ? alts : [alts]).filter(Boolean);
  let chosen = null, parsed = null;
  for (const a of list) { const p = parse(a); if (p.intent !== "unknown") { chosen = a; parsed = p; break; } }
  if (!parsed) { chosen = list[0] || ""; parsed = parse(chosen); }
  document.getElementById("voice-heard").textContent = chosen ? `«${chosen}»` : "";
  setVState("idle", "Нажмите, чтобы сказать еще");
  let res;
  window.voiceUndo = null;
  try { res = act(parsed); } catch (e) { res = { text: "Что-то пошло не так. Попробуйте сказать иначе.", miss: true }; }
  if (res) res.undo = window.voiceUndo;
  if (res && res.text !== null) showReply(res);
  return { parsed, res };
}
function startListening() {
  if (!SR) {
    setVState("idle", "Распознавание речи недоступно");
    showReply({ text: "Этот браузер не умеет распознавать речь. Откройте приложение в Chrome или нажмите на пример ниже.", miss: true });
    return;
  }
  try { speechSynthesis.cancel(); } catch {}
  if (typeof audioCtx !== "undefined" && audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  rec = new SR();
  rec.lang = "ru-RU"; rec.interimResults = true; rec.maxAlternatives = 3; rec.continuous = false;
  gotFinal = false;
  document.getElementById("voice-heard").textContent = "";
  document.getElementById("voice-reply").hidden = true;
  document.getElementById("voice-actions").innerHTML = "";
  rec.onstart = () => { listening = true; setVState("listening", "Слушаю…"); };
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        gotFinal = true;
        const alts = []; for (let j = 0; j < r.length; j++) alts.push(r[j].transcript);
        setVState("thinking", "Записываю…");
        handleUtterance(alts);
      } else interim += r[0].transcript;
    }
    if (interim && !gotFinal) document.getElementById("voice-heard").textContent = interim;
  };
  rec.onerror = (e) => {
    listening = false;
    const msg = {
      "not-allowed": "Нет доступа к микрофону. Разрешите его для этого сайта в настройках Chrome.",
      "service-not-allowed": "Нет доступа к микрофону. Разрешите его для этого сайта в настройках Chrome.",
      "no-speech": "Ничего не услышал. Нажмите и скажите еще раз.",
      "audio-capture": "Микрофон не найден или занят другим приложением.",
      network: "Нет интернета: распознавание речи в Chrome работает онлайн. Можно нажать на пример ниже.",
    }[e.error];
    if (e.error === "aborted") return;
    setVState("idle", "Нажмите и говорите");
    if (msg) showReply({ text: msg, miss: true });
  };
  rec.onend = () => { listening = false; if (!gotFinal) setVState("idle", "Нажмите и говорите"); };
  try { rec.start(); } catch { setVState("idle", "Нажмите и говорите"); }
}
function stopListening() { try { rec && rec.stop(); } catch {} }
function openVoice() {
  hideToast();
  window.voiceOpen = true;
  vb.hidden = false;
  document.getElementById("voice-heard").textContent = "";
  document.getElementById("voice-reply").hidden = true;
  document.getElementById("voice-actions").innerHTML = "";
  const ex = document.getElementById("voice-examples");
  ex.innerHTML = "";
  EXAMPLES.forEach((s) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = s;
    b.addEventListener("click", () => { stopListening(); handleUtterance([s]); });
    ex.appendChild(b);
  });
  startListening();
}
function closeVoice(keepSpeech) {
  stopListening();
  if (!keepSpeech) { try { speechSynthesis.cancel(); } catch {} }
  vb.hidden = true;
  window.voiceOpen = false;
  setVState("idle", "Нажмите и говорите");
}
document.getElementById("mic-fab").addEventListener("click", openVoice);
document.getElementById("voice-orb").addEventListener("click", () => { if (listening) stopListening(); else startListening(); });
document.getElementById("voice-close").addEventListener("click", () => closeVoice(false));
vb.addEventListener("click", (e) => { if (e.target === vb) closeVoice(false); });

// "Голосовой тренер" shortcut from the home-screen icon
if (new URLSearchParams(location.search).get("open") === "voice") {
  history.replaceState(null, "", location.pathname);
  vb.hidden = false; openVoice();
}
