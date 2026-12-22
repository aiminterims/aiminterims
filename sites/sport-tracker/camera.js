// Camera coach: pose estimation on the phone (MediaPipe Pose, offline), rep counting,
// form checks with voice corrections, and logging the set. Video never leaves the device.
// Uses globals: say/speakAlways, addSets, todayKey, exInfo, fmt1, plural, showToast, hideToast.

const LM = { nose: 0, ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 };
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

// ---------- geometry ----------
let camW = 640, camH = 480;
const P = (lm, i) => ({ x: lm[i].x * camW, y: lm[i].y * camH, v: lm[i].visibility ?? 1 });
function angle(a, b, c) { // angle at b, degrees
  const ab = { x: a.x - b.x, y: a.y - b.y }, cb = { x: c.x - b.x, y: c.y - b.y };
  const d = (ab.x * cb.x + ab.y * cb.y) / (Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI;
}
const fromVertical = (top, bottom) => (Math.atan2(Math.abs(top.x - bottom.x), Math.abs(bottom.y - top.y)) * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function side(lm) { // the side better visible to the camera
  const l = [LM.ls, LM.le, LM.lw, LM.lh, LM.lk, LM.la].reduce((a, i) => a + (lm[i].visibility ?? 0), 0);
  const r = [LM.rs, LM.re, LM.rw, LM.rh, LM.rk, LM.ra].reduce((a, i) => a + (lm[i].visibility ?? 0), 0);
  return l >= r ? { s: LM.ls, e: LM.le, w: LM.lw, h: LM.lh, k: LM.lk, a: LM.la } : { s: LM.rs, e: LM.re, w: LM.rw, h: LM.rh, k: LM.rk, a: LM.ra };
}
const visible = (lm, ids, t = 0.5) => ids.every((i) => (lm[i].visibility ?? 0) >= t);

// ---------- exercises ----------
// metric(lm) → { value, extra } ; rep: value goes past "down" then back past "up".
// check(lm, rep) adds issues during the rep; final(rep) → issues at the end.
const CAM_EX = [
  {
    id: "squat", name: "Приседания", exId: "squat", setup: "Встаньте боком или под углом 45° к камере, 2–3 метра, чтобы всё тело было в кадре",
    need: (s) => [s.h, s.k, s.a, s.s], down: 120, up: 155, dir: -1,
    metric: (lm, s) => angle(P(lm, s.h), P(lm, s.k), P(lm, s.a)),
    check(lm, s, rep) {
      const lean = fromVertical(P(lm, s.s), P(lm, s.h));
      if (rep.min < 125 && lean > 55) rep.issues.add("lean");
      const sw = dist(P(lm, LM.ls), P(lm, LM.rs)), tl = dist(P(lm, s.s), P(lm, s.h));
      if (sw > 0.55 * tl && visible(lm, [LM.lk, LM.rk, LM.la, LM.ra]) && rep.min < 125) {
        const kd = dist(P(lm, LM.lk), P(lm, LM.rk)), ad = dist(P(lm, LM.la), P(lm, LM.ra));
        if (ad > 0 && kd / ad < 0.75) rep.issues.add("valgus");
      }
    },
    final(rep) { if (rep.min > 105) rep.issues.add("shallow"); },
  },
  {
    id: "pushup", name: "Отжимания", exId: "pushup", setup: "Положите телефон на пол сбоку от себя, 1,5–2 метра, всё тело в кадре",
    need: (s) => [s.s, s.e, s.w, s.h, s.a], down: 115, up: 145, dir: -1,
    metric: (lm, s) => angle(P(lm, s.s), P(lm, s.e), P(lm, s.w)),
    check(lm, s, rep) {
      const sh = P(lm, s.s), hp = P(lm, s.h), an = P(lm, s.a);
      const line = angle(sh, hp, an);
      if (line < 155) {
        const yOnLine = sh.y + ((hp.x - sh.x) / ((an.x - sh.x) || 1)) * (an.y - sh.y);
        rep.issues.add(hp.y < yOnLine ? "pike" : "sag");
      }
    },
    final(rep) { if (rep.min > 100) rep.issues.add("shallowPush"); },
    ready(lm, s) { return fromVertical(P(lm, s.s), P(lm, s.a)) > 55; },
    notReady: "Встаньте в упор лёжа боком к камере",
  },
  {
    id: "lunge", name: "Выпады", exId: "lunge", setup: "Встаньте боком к камере, 2–3 метра, всё тело в кадре",
    need: () => [LM.lh, LM.rh, LM.lk, LM.rk, LM.la, LM.ra], down: 120, up: 155, dir: -1,
    metric: (lm) => Math.min(angle(P(lm, LM.lh), P(lm, LM.lk), P(lm, LM.la)), angle(P(lm, LM.rh), P(lm, LM.rk), P(lm, LM.ra))),
    check(lm, s, rep) { if (fromVertical(P(lm, s.s), P(lm, s.h)) > 30 && rep.min < 130) rep.issues.add("leanLunge"); },
    final(rep) { if (rep.min > 105) rep.issues.add("shallowLunge"); },
  },
  {
    id: "curl", name: "Бицепс", exId: "curl", setup: "Встаньте боком к камере, рабочая рука ближе к телефону, видно от головы до бёдер",
    need: (s) => [s.s, s.e, s.w, s.h], down: 70, up: 145, dir: -1,
    metric: (lm, s) => angle(P(lm, s.s), P(lm, s.e), P(lm, s.w)),
    check(lm, s, rep) {
      const tl = dist(P(lm, s.s), P(lm, s.h));
      if (Math.abs(P(lm, s.e).x - P(lm, s.s).x) > 0.4 * tl) rep.issues.add("elbow");
      const lean = fromVertical(P(lm, s.s), P(lm, s.h));
      rep.leanMin = Math.min(rep.leanMin ?? 99, lean); rep.leanMax = Math.max(rep.leanMax ?? 0, lean);
    },
    final(rep) { if ((rep.leanMax - rep.leanMin) > 14) rep.issues.add("swing"); if (rep.min > 60) rep.issues.add("shortCurl"); },
  },
  {
    id: "jacks", name: "Прыжки «звёздочка»", exId: null, sport: "other", setup: "Встаньте лицом к камере, 2–3 метра, всё тело в кадре",
    need: () => [LM.nose, LM.ls, LM.rs, LM.lw, LM.rw, LM.la, LM.ra, LM.lh, LM.rh], down: 0.5, up: 0.5, dir: 1,
    metric(lm) {
      const sw = dist(P(lm, LM.ls), P(lm, LM.rs));
      const armsUp = P(lm, LM.lw).y < P(lm, LM.nose).y && P(lm, LM.rw).y < P(lm, LM.nose).y;
      const legsOpen = dist(P(lm, LM.la), P(lm, LM.ra)) > 1.4 * sw;
      return armsUp && legsOpen ? 1 : 0;
    },
    check(lm, s, rep) {
      const sw = dist(P(lm, LM.ls), P(lm, LM.rs));
      if (P(lm, LM.lw).y < P(lm, LM.nose).y) rep.arms = true;
      if (dist(P(lm, LM.la), P(lm, LM.ra)) > 1.4 * sw) rep.legs = true;
    },
    final(rep) { if (!rep.arms) rep.issues.add("armsUp"); if (!rep.legs) rep.issues.add("legsWide"); },
  },
  {
    id: "plank", name: "Планка", exId: "plank", time: true, setup: "Положите телефон на пол сбоку, всё тело в кадре",
    need: (s) => [s.s, s.h, s.a],
    metric: (lm, s) => angle(P(lm, s.s), P(lm, s.h), P(lm, s.a)),
    ready(lm, s) { return fromVertical(P(lm, s.s), P(lm, s.a)) > 55; },
    notReady: "Встаньте в планку боком к камере",
  },
];
const CAM_BY_ID = Object.fromEntries(CAM_EX.map((e) => [e.id, e]));
const ISSUE_TEXT = {
  lean: "Грудь выше, не заваливайся вперёд", valgus: "Колени наружу, по линии носков", shallow: "Ниже — бёдра до параллели",
  pike: "Опусти таз, тело в одну линию", sag: "Подтяни живот, не проваливай поясницу", shallowPush: "Ниже, грудь почти к полу",
  leanLunge: "Корпус ровно", shallowLunge: "Глубже, колено почти до пола",
  elbow: "Локоть прижат к корпусу", swing: "Не раскачивай корпус", shortCurl: "Поднимай до конца",
  armsUp: "Руки выше головы", legsWide: "Ноги шире",
};

// ---------- rep counter (pure, testable) ----------
function newCounter(ex) { return { ex, state: "up", rep: null, reps: [], ema: null, plankMs: 0, plankGood: false, lastT: null }; }
function feed(c, lm, t) { // returns events: [{type:'rep', rep} | {type:'issue', key} | {type:'hint', text}]
  const ex = c.ex, ev = [];
  const s = side(lm);
  if (!visible(lm, ex.need(s), 0.5)) { ev.push({ type: "hint", text: "Отойдите, чтобы всё тело было в кадре" }); c.lastT = t; return ev; }
  if (ex.ready && !ex.ready(lm, s)) { ev.push({ type: "hint", text: ex.notReady }); c.lastT = t; if (ex.time) c.plankGood = false; return ev; }
  const raw = ex.metric(lm, s);
  c.ema = c.ema == null ? raw : c.ema * 0.45 + raw * 0.55;
  const v = c.ema;
  if (ex.time) { // plank: count time only with a straight body
    const ok = v >= 160;
    if (c.lastT != null && ok) c.plankMs += t - c.lastT;
    if (!ok && c.plankGood !== false) {
      const sh = P(lm, s.s), hp = P(lm, s.h), an = P(lm, s.a);
      const yOn = sh.y + ((hp.x - sh.x) / ((an.x - sh.x) || 1)) * (an.y - sh.y);
      ev.push({ type: "issue", key: hp.y < yOn ? "pike" : "sag" });
    }
    c.plankGood = ok; c.lastT = t;
    return ev;
  }
  c.lastT = t;
  const isDown = ex.dir < 0 ? v < ex.down : v > ex.down;
  const isUp = ex.dir < 0 ? v > ex.up : v < ex.up || (ex.id === "jacks" && v === 0);
  if (c.state === "up" && isDown) { c.state = "down"; c.rep = { start: t, min: v, max: v, issues: new Set() }; }
  if (c.state === "down") {
    c.rep.min = Math.min(c.rep.min, v); c.rep.max = Math.max(c.rep.max, v);
    if (ex.check) ex.check(lm, s, c.rep);
    if (isUp) {
      if (ex.final) ex.final(c.rep);
      c.rep.end = t; c.rep.clean = c.rep.issues.size === 0;
      c.reps.push(c.rep); ev.push({ type: "rep", rep: c.rep });
      c.state = "up"; c.rep = null;
    }
  }
  return ev;
}

// ---------- UI ----------
let camEx = CAM_EX[0], camStream = null, camFacing = "environment", camPose = null, camLoop = false, camCounter = null, camRunning = false;
let lastHintAt = 0, lastIssue = { key: null, at: 0 }, camLm = null;
const $ = (id) => document.getElementById(id);
function camSay(text, interrupt = false) { try { if (typeof speakAlways === "function") { if (interrupt) speakAlways(text); else { const u = new SpeechSynthesisUtterance(text); u.lang = "ru-RU"; if (ruVoice) u.voice = ruVoice; u.rate = 1.1; speechSynthesis.speak(u); } } } catch {} }
function loadPoseLib() {
  if (window.Pose) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "./vendor/mediapipe/pose.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function ensurePose() {
  if (camPose) return camPose;
  $("cam-status").textContent = "Загружаю модель распознавания… (первый раз около 10 МБ)";
  await loadPoseLib();
  camPose = new window.Pose({ locateFile: (f) => `./vendor/mediapipe/${f}` });
  camPose.setOptions({ modelComplexity: 0, smoothLandmarks: true, enableSegmentation: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  camPose.onResults(onPoseResults);
  await camPose.initialize();
  return camPose;
}
function renderCamChips() {
  const box = $("cam-ex");
  box.innerHTML = "";
  CAM_EX.forEach((e) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "chip" + (e === camEx ? " on" : ""); b.textContent = e.name;
    b.addEventListener("click", () => { if (camRunning) stopCount(); camEx = e; resetCount(); renderCamChips(); });
    box.appendChild(b);
  });
}
function resetCount() {
  camCounter = newCounter(camEx);
  $("cam-setup").textContent = camEx.setup;
  $("cam-weight-row").hidden = !!camEx.time || ["pushup", "jacks"].includes(camEx.id);
  updateHud();
}
function updateHud() {
  const c = camCounter;
  if (camEx.time) {
    $("cam-count").textContent = fmtTime(Math.floor(c.plankMs / 1000));
    $("cam-count-l").textContent = "в правильной планке";
  } else {
    const clean = c.reps.filter((r) => r.clean).length;
    $("cam-count").textContent = String(c.reps.length);
    $("cam-count-l").textContent = c.reps.length ? `${plural(c.reps.length, ["повтор", "повтора", "повторов"])} · чистых ${clean}` : "повторов";
  }
  const dots = $("cam-reps"); dots.innerHTML = "";
  c.reps.slice(-20).forEach((r) => { const d = document.createElement("span"); d.className = "rep-dot" + (r.clean ? "" : " bad"); d.title = r.clean ? "Чисто" : [...r.issues].map((k) => ISSUE_TEXT[k]).join(", "); dots.appendChild(d); });
  $("cam-save").disabled = camEx.time ? c.plankMs < 3000 : !c.reps.length;
}
function drawSkeleton(lm, badSet) {
  const cv = $("cam-canvas"), ctx = cv.getContext("2d");
  const v = $("cam-video");
  cv.width = v.videoWidth || 640; cv.height = v.videoHeight || 480;
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (!lm) return;
  const pt = (i) => ({ x: lm[i].x * cv.width, y: lm[i].y * cv.height, v: lm[i].visibility ?? 1 });
  ctx.lineWidth = Math.max(3, cv.width / 160); ctx.lineCap = "round";
  BONES.forEach(([a, b]) => {
    const A = pt(a), B = pt(b); if (A.v < 0.4 || B.v < 0.4) return;
    ctx.strokeStyle = badSet ? "rgba(224,164,88,0.95)" : "rgba(76,203,138,0.95)";
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  });
  [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((i) => {
    const p = pt(i); if (p.v < 0.4) return;
    ctx.fillStyle = "#ECEEF2"; ctx.beginPath(); ctx.arc(p.x, p.y, ctx.lineWidth * 1.1, 0, Math.PI * 2); ctx.fill();
  });
}
function onPoseResults(res) {
  const lm = res.poseLandmarks || null;
  camLm = lm;
  const v = $("cam-video"); camW = v.videoWidth || 640; camH = v.videoHeight || 480;
  let bad = false;
  if (lm && camRunning && camCounter) {
    const now = performance.now();
    const ev = feed(camCounter, lm, now);
    ev.forEach((e) => {
      if (e.type === "hint") { $("cam-hint").textContent = e.text; if (now - lastHintAt > 7000) { lastHintAt = now; camSay(e.text); } }
      if (e.type === "issue") {
        bad = true; $("cam-hint").textContent = ISSUE_TEXT[e.key];
        if (lastIssue.key !== e.key || now - lastIssue.at > 4000) { lastIssue = { key: e.key, at: now }; camSay(ISSUE_TEXT[e.key], true); }
      }
      if (e.type === "rep") {
        const n = camCounter.reps.length;
        if (e.rep.clean) { $("cam-hint").textContent = "Чисто!"; camSay(String(n), true); }
        else {
          bad = true;
          const key = [...e.rep.issues][0];
          $("cam-hint").textContent = ISSUE_TEXT[key];
          const fresh = lastIssue.key !== key || now - lastIssue.at > 4000;
          camSay(fresh ? `${n}. ${ISSUE_TEXT[key]}` : String(n), true);
          if (fresh) lastIssue = { key, at: now };
        }
        if (typeof buzz === "function") buzz(e.rep.clean ? 40 : [40, 60, 40]);
      }
    });
    if (!ev.length && camCounter.state === "down") $("cam-hint").textContent = "";
    updateHud();
  } else if (!lm && camRunning) $("cam-hint").textContent = "Не вижу человека в кадре";
  drawSkeleton(lm, bad || (camCounter && camCounter.rep && camCounter.rep.issues.size > 0));
}
async function frameLoop() {
  const v = $("cam-video");
  while (camLoop) {
    if (v.readyState >= 2 && camPose) { try { await camPose.send({ image: v }); } catch (e) { console.error(e); } }
    await new Promise((r) => requestAnimationFrame(r));
  }
}
async function startCamera() {
  stopCamera(true);
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camFacing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  } catch (e) {
    $("cam-status").textContent = e.name === "NotAllowedError" ? "Нет доступа к камере. Разрешите камеру для этого сайта в настройках Chrome." : "Камера недоступна на этом устройстве.";
    return false;
  }
  const v = $("cam-video");
  v.srcObject = camStream; v.classList.toggle("mirror", camFacing === "user");
  $("cam-canvas").classList.toggle("mirror", camFacing === "user");
  await v.play().catch(() => {});
  try { await ensurePose(); } catch (e) { $("cam-status").textContent = "Не удалось загрузить модель распознавания. Проверьте интернет для первого запуска."; return false; }
  $("cam-status").textContent = "";
  camLoop = true; frameLoop();
  return true;
}
function stopCamera(keepScreen) {
  camLoop = false;
  if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
  if (!keepScreen) $("cam-video").srcObject = null;
}
function startCount() {
  resetCount();
  let n = 5; // 5 seconds to get to the machine
  $("cam-go").disabled = true;
  const tick = () => {
    if (n > 0) { $("cam-hint").textContent = String(n); camSay(String(n), true); n--; setTimeout(tick, 1000); return; }
    camRunning = true; $("cam-go").disabled = false; $("cam-go").textContent = "Стоп";
    $("cam-hint").textContent = "Начинайте"; camSay("Начинайте", true);
    if (typeof keepAwake === "function") keepAwake(true);
  };
  tick();
}
function stopCount() {
  camRunning = false; $("cam-go").textContent = "Старт";
  const c = camCounter;
  if (camEx.time) { const s = Math.floor(c.plankMs / 1000); if (s) camSay(`Стоп. ${spokenTime(s)} в правильной планке`, true); }
  else if (c.reps.length) {
    const clean = c.reps.filter((r) => r.clean).length;
    const tempo = c.reps.length > 1 ? (c.reps[c.reps.length - 1].end - c.reps[0].start) / 1000 / c.reps.length : null;
    const top = {}; c.reps.forEach((r) => r.issues.forEach((k) => { top[k] = (top[k] || 0) + 1; }));
    const worst = Object.entries(top).sort((a, b) => b[1] - a[1])[0];
    const txt = `Стоп. ${c.reps.length} ${plural(c.reps.length, ["повтор", "повтора", "повторов"])}, чистых ${clean}.${tempo ? ` Темп ${fmt1(Math.round(tempo * 10) / 10)} секунды на повтор.` : ""}${worst ? ` Главное на следующий подход: ${ISSUE_TEXT[worst[0]].toLowerCase()}.` : " Отличная техника!"}`;
    $("cam-hint").textContent = txt.replace(/^Стоп\. /, "");
    camSay(txt, true);
  }
  if (typeof keepAwake === "function") keepAwake(false);
  updateHud();
}
function saveCamSet() {
  const c = camCounter;
  const w = parseFloat(String($("cam-weight").value).replace(",", "."));
  const k = todayKey;
  if (camEx.time) {
    const t = Math.floor(c.plankMs / 1000);
    addSets(k, "plank", [{ t }], { quiet: true });
    showToast(`Планка ${fmtTime(t)} записана`);
  } else if (camEx.exId) {
    const set = w > 0 ? { w: Math.round(w * 10) / 10, r: c.reps.length } : { r: c.reps.length };
    addSets(k, camEx.exId, [set], { quiet: true });
    const clean = c.reps.filter((r) => r.clean).length;
    const prev = details[k] ? { ...details[k] } : {};
    const tag = `камера: ${exInfo(camEx.exId).name.toLowerCase()} ${clean} чистых из ${c.reps.length}`;
    details[k] = { ...prev, type: prev.type || "gym", note: prev.note ? `${prev.note}; ${tag}` : tag }; saveDetails(); render();
    showToast(`${exInfo(camEx.exId).name}: ${c.reps.length} повторов записано`);
  } else {
    const prev = details[k] ? { ...details[k] } : {};
    const tag = `прыжки «звёздочка» ${c.reps.length}`;
    details[k] = { ...prev, type: prev.type || "other", note: prev.note ? `${prev.note}; ${tag}` : tag }; saveDetails();
    if (!done[k]) setDay(k, true, { quiet: true }); else render();
    showToast(`Прыжки: ${c.reps.length} записано`);
  }
  camSay("Подход записан", true);
  resetCount();
}
// ---------- voice commands on the camera screen: «старт», «стоп», «запиши» ----------
const CAM_WORDS = {
  ru: { start: /(^|\s)(старт|начали|поехали|начать)(\s|$)/, stop: /(^|\s)(стоп|хватит|закончил)(\s|$)/, save: /(^|\s)(запиши|записать|сохрани)(\s|$)/ },
  en: { start: /(^|\s)(start|go)(\s|$)/, stop: /(^|\s)(stop|done)(\s|$)/, save: /(^|\s)(save|log it)(\s|$)/ },
  it: { start: /(^|\s)(start|via|vai)(\s|$)/, stop: /(^|\s)(stop|basta|fine)(\s|$)/, save: /(^|\s)(salva|registra)(\s|$)/ },
};
let camRec = null, camRecOn = false, camRecLast = 0;
function camVoiceStatus(t) { const el = $("cam-voice"); if (el) el.textContent = t; }
function camVoiceStart() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { camVoiceStatus(""); return; }
  if (camRecOn) return;
  camRecOn = true;
  const W = CAM_WORDS[typeof LANG !== "undefined" ? LANG : "ru"] || CAM_WORDS.ru;
  const listen = () => {
    if (!camRecOn || $("cam-screen").hidden) return;
    camRec = new SR();
    camRec.lang = typeof SPEECH_LOCALE !== "undefined" ? SPEECH_LOCALE : "ru-RU";
    camRec.continuous = true; camRec.interimResults = true; camRec.maxAlternatives = 3;
    camRec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const alts = [...e.results[i]].map((a) => " " + a.transcript.toLowerCase().replace(/[.,!?]/g, " ").trim() + " ");
        const now = Date.now();
        if (now - camRecLast < 2000) continue;
        const hit = (re) => alts.some((t) => re.test(t));
        if (!camRunning && hit(W.start) && !$("cam-go").disabled) { camRecLast = now; startCount(); }
        else if (camRunning && hit(W.stop)) { camRecLast = now; stopCount(); }
        else if (!camRunning && hit(W.save) && !$("cam-save").disabled) { camRecLast = now; saveCamSet(); }
      }
    };
    camRec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { camRecOn = false; camVoiceStatus("Голосовые команды: разрешите микрофон"); }
    };
    camRec.onend = () => { if (camRecOn && !$("cam-screen").hidden) setTimeout(listen, 250); };
    try { camRec.start(); camVoiceStatus("🎙 Скажите «Старт» — через 5 секунд начнётся подход. «Стоп» — закончить, «Запиши» — сохранить"); } catch (err) { setTimeout(listen, 1000); }
  };
  listen();
}
function camVoiceStop() { camRecOn = false; try { camRec && camRec.abort(); } catch (e) {} camRec = null; }
function openCamera(exId) {
  if (typeof hideToast === "function") hideToast();
  if (exId && CAM_BY_ID[exId]) camEx = CAM_BY_ID[exId];
  $("cam-screen").hidden = false;
  renderCamChips(); resetCount();
  $("cam-hint").textContent = "";
  if (!navigator.mediaDevices?.getUserMedia) { $("cam-status").textContent = "Камера доступна только в Chrome на телефоне."; return; }
  startCamera();
  camVoiceStart();
}
function closeCamera() { camVoiceStop(); if (camRunning) stopCount(); stopCamera(false); $("cam-screen").hidden = true; }
$("cam-close").addEventListener("click", closeCamera);
$("cam-flip").addEventListener("click", () => { camFacing = camFacing === "user" ? "environment" : "user"; startCamera(); });
$("cam-go").addEventListener("click", () => { if (camRunning) stopCount(); else startCount(); });
$("cam-save").addEventListener("click", () => { if (camRunning) stopCount(); saveCamSet(); });
document.getElementById("open-camera").addEventListener("click", () => openCamera());
window.openCamera = openCamera;
