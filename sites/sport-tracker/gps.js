// GPS workouts for running, walking and cycling: live tracking, route on a map, speed/heart-rate charts.
// The phone's browser records GPS only while the app is open on screen, so the screen is kept awake.
// Tracks are stored in IndexedDB; the day's summary goes to details[date].act (km, min, kcal, gps id).

const GPS_TYPES = ["run", "walk", "bike"];
const GPS_MAXV = { run: 9, walk: 4, bike: 25 };   // m/s: faster jumps are GPS glitches
const GPS_MAX_ACC = 35;                            // m: worse fixes are ignored
// OpenStreetMap's own tiles need no key; a CSS filter turns them dark to match the app
const GPS_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const GPS_ATTR = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

// --- storage (IndexedDB) ---
let gpsDbP = null;
function gpsDb() {
  if (!gpsDbP) gpsDbP = new Promise((res, rej) => {
    const r = indexedDB.open("sport-gps", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("tracks", { keyPath: "id" }); r.result.createObjectStore("live", { keyPath: "id" }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return gpsDbP;
}
async function gpsPut(store, val) { const db = await gpsDb(); return new Promise((res, rej) => { const tx = db.transaction(store, "readwrite"); tx.objectStore(store).put(val); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function gpsGet(store, id) { const db = await gpsDb(); return new Promise((res, rej) => { const q = db.transaction(store).objectStore(store).get(id); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function gpsDel(store, id) { const db = await gpsDb(); return new Promise((res) => { const tx = db.transaction(store, "readwrite"); tx.objectStore(store).delete(id); tx.oncomplete = res; tx.onerror = res; }); }

// --- maths ---
function haversine(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dla = (b[1] - a[1]) * r, dlo = (b[2] - a[2]) * r;
  const x = Math.sin(dla / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dlo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const gpsMet = (type, kmh) => metBySpeed(kmh, type === "run" ? RUN_MET : type === "walk" ? WALK_MET : BIKE_MET);
const mmss = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`; };
const paceStr = (kmh) => (kmh > 0.5 ? mmss(3600 / kmh) : "—");
const T_ = (s) => (typeof tr === "function" ? tr(s) : s);
// points: [t(ms), lat, lon, alt|null, hr|null, segment]
function trackStats(pts, type) {
  let dist = 0, moving = 0, kcal = 0, vmax = 0, gain = 0, lastAlt = null;
  const kg = kcalWeight().kg, cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a[5] !== b[5]) { cum.push(dist); lastAlt = null; continue; }
    const d = haversine(a, b), dt = (b[0] - a[0]) / 1000;
    dist += d; cum.push(dist);
    if (dt > 0 && dt < 60) { moving += dt; const kmh = (d / dt) * 3.6; kcal += gpsMet(type, kmh) * kg * (dt / 3600); }
    if (b[3] != null) { if (lastAlt != null && b[3] - lastAlt > 1) gain += b[3] - lastAlt; if (lastAlt == null || Math.abs(b[3] - lastAlt) > 1) lastAlt = b[3]; }
  }
  // max speed over ~15 s windows, so single jumpy fixes don't count
  for (let i = 1, j = 0; i < pts.length; i++) {
    while (j < i && pts[i][0] - pts[j][0] > 15000) j++;
    if (pts[i][5] === pts[j][5] && pts[i][0] - pts[j][0] >= 8000) vmax = Math.max(vmax, ((cum[i] - cum[j]) / ((pts[i][0] - pts[j][0]) / 1000)) * 3.6);
  }
  return { dist, moving, kcal, vmax, gain, cum };
}
function hrStats(hrs) {
  const v = hrs.map((x) => x[1]).filter((x) => x > 30 && x < 240);
  return v.length ? { avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.max(...v) } : null;
}

// --- Leaflet, loaded only when a map is needed ---
let leafletP = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletP) leafletP = new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "./vendor/leaflet/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "./vendor/leaflet/leaflet.js"; s.onload = () => res(window.L); s.onerror = () => { leafletP = null; rej(new Error("leaflet")); };
    document.head.appendChild(s);
  });
  return leafletP;
}
function baseMap(el, L) {
  const m = L.map(el, { zoomControl: false, attributionControl: true });
  L.tileLayer(GPS_TILES, { maxZoom: 19, attribution: GPS_ATTR, className: "gps-tiles" }).addTo(m);
  m.attributionControl.setPrefix(false);
  return m;
}

// --- screens (markup) ---
document.body.insertAdjacentHTML("beforeend", `
<div class="gps-screen" id="gps-screen" hidden>
  <div class="gps-top">
    <div class="chips gps-types" id="gps-types"></div>
    <button type="button" class="icon-btn gps-close" id="gps-close" aria-label="Закрыть">✕</button>
  </div>
  <div class="gps-map-wrap"><div class="gps-map" id="gps-map"></div><button type="button" class="gps-center" id="gps-center" aria-label="К моей точке" hidden>◎</button></div>
  <div class="gps-status" id="gps-status">Ищем спутники…</div>
  <div class="gps-stats" id="gps-stats"></div>
  <div class="gps-actions" id="gps-actions"></div>
  <button type="button" class="ghost-btn gps-hr-btn" id="gps-hr-btn" hidden>Подключить пульсометр</button>
  <p class="hint gps-note">Не блокируйте экран и не сворачивайте приложение: браузер телефона записывает GPS только на открытом экране. Экран останется включённым.</p>
</div>
<div class="gps-screen route-screen" id="route-screen" hidden>
  <div class="gps-top"><h2 class="route-title" id="route-title">Маршрут</h2><button type="button" class="icon-btn gps-close" id="route-close" aria-label="Закрыть">✕</button></div>
  <div class="gps-map-wrap route-map-wrap"><div class="gps-map" id="route-map"></div></div>
  <div class="route-legend" id="route-legend"></div>
  <div class="gps-stats route-stats" id="route-stats"></div>
  <div id="route-charts"></div>
  <div id="route-splits"></div>
  <button type="button" class="ghost-btn route-del" id="route-del">Удалить запись маршрута</button>
</div>`);

// --- live tracking ---
let gps = null;          // current session
let gpsMap = null, gpsLine = null, gpsDot = null, gpsFollow = true, gpsTick = null, gpsWake = null, hrDevice = null;
function newSession(type) {
  return { id: "t" + Date.now(), type, day: todayKey, start: null, state: "ready", pts: [], hrs: [], seg: 0, pausedMs: 0, pauseAt: null, km: 0, dist: 0, last: null, hr: null, acc: null, kmh: 0 };
}
async function gpsKeepAwake() { try { if ("wakeLock" in navigator && !gpsWake) { gpsWake = await navigator.wakeLock.request("screen"); gpsWake.addEventListener("release", () => { gpsWake = null; }); } } catch {} }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && gps && gps.state === "rec") gpsKeepAwake(); });
function gpsSay(text) { try { const u = new SpeechSynthesisUtterance(text); u.lang = SPEECH_LOCALE; speechSynthesis.speak(u); } catch {} }
function elapsed() { if (!gps?.start) return 0; const end = gps.state === "paused" ? gps.pauseAt : Date.now(); return (end - gps.start - gps.pausedMs) / 1000; }

let watchId = null;
function startWatch() {
  if (watchId != null || !navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition(onPos, onPosErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function stopWatch() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }
function onPosErr(e) {
  document.getElementById("gps-status").textContent = e.code === 1 ? "Нет доступа к геолокации — разрешите её для сайта в настройках браузера" : "Сигнал GPS потерян — ищем снова…";
}
function onPos(p) {
  if (!gps) return;
  const c = p.coords, now = p.timestamp || Date.now();
  gps.acc = c.accuracy;
  const pt = [now, c.latitude, c.longitude, c.altitude != null ? Math.round(c.altitude * 10) / 10 : null, gps.hr, gps.seg];
  gps.here = pt;
  if (gps.state !== "rec" || c.accuracy > GPS_MAX_ACC) { drawLive(); return; }
  const last = gps.last;
  if (!last || last[5] !== gps.seg) { gps.pts.push(pt); gps.last = pt; drawLive(); return; }
  const d = haversine(last, pt), dt = (now - last[0]) / 1000;
  if (dt <= 0) return;
  if (d / dt > GPS_MAXV[gps.type]) return;                 // a jump, not movement
  if (d < Math.max(4, c.accuracy * 0.4)) { if (dt > 8) gps.kmh = 0; drawLive(); return; } // standing / jitter
  gps.pts.push(pt); gps.last = pt; gps.dist += d;
  // current speed over the last ~20 s
  let j = gps.pts.length - 1, dd = 0;
  while (j > 0 && pt[0] - gps.pts[j - 1][0] < 20000 && gps.pts[j - 1][5] === gps.seg) { dd += haversine(gps.pts[j - 1], gps.pts[j]); j--; }
  const span = (pt[0] - gps.pts[j][0]) / 1000;
  gps.kmh = span > 3 ? (dd / span) * 3.6 : (d / dt) * 3.6;
  const km = Math.floor(gps.dist / 1000);
  if (km > gps.km) {
    gps.km = km;
    const avg = gps.dist / 1000 / (elapsed() / 3600);
    if (gps.type === "run") { const s = Math.round(3600 / avg); gpsSay(`Километр ${km}. Темп ${Math.floor(s / 60)} минут ${s % 60} секунд`); }
    else gpsSay(`Километр ${km}. Скорость ${Math.round(avg)} километров в час`);
  }
  drawLive();
}
async function saveLive() { if (gps && gps.start) try { await gpsPut("live", { ...gps, id: "live", savedAt: Date.now() }); } catch {} }

function statCell(v, l, id) { return `<div class="gps-stat"${id ? ` id="${id}"` : ""}><b translate="no">${v}</b><span>${l}</span></div>`; }
function renderGpsStats() {
  if (!gps) return;
  const sec = elapsed(), km = gps.dist / 1000, avg = sec > 0 ? km / (sec / 3600) : 0;
  const st = trackStats(gps.pts, gps.type);
  const run = gps.type === "run";
  document.getElementById("gps-stats").innerHTML =
    statCell(mmss(sec), "время") + statCell(fmt1(Math.round(km * 100) / 100), "км") +
    statCell(run ? paceStr(gps.kmh) : fmt1(Math.round(gps.kmh * 10) / 10), run ? "темп сейчас, мин/км" : "скорость, км/ч") +
    statCell(run ? paceStr(avg) : fmt1(Math.round(avg * 10) / 10), run ? "средний темп" : "средняя, км/ч") +
    statCell(gps.hr ? String(gps.hr) : "—", "пульс") + statCell(String(Math.round(st.kcal)), "ккал");
  const s = document.getElementById("gps-status");
  if (gps.state === "paused") s.textContent = "Пауза";
  else if (gps.acc == null) s.textContent = "Ищем спутники…";
  else s.textContent = gps.acc > GPS_MAX_ACC ? `Слабый сигнал GPS (±${Math.round(gps.acc)} м) — ждём точнее` : `GPS ±${Math.round(gps.acc)} м`;
}
function renderGpsActions() {
  const a = document.getElementById("gps-actions");
  a.innerHTML = "";
  const btn = (txt, cls, fn) => { const b = h("button", cls, txt); b.type = "button"; b.addEventListener("click", fn); a.appendChild(b); };
  if (gps.state === "ready") btn("Старт", "settings-close gps-go", gpsStart);
  else if (gps.state === "rec") { btn("Пауза", "ghost-btn", gpsPause); btn("Финиш", "settings-close gps-finish", gpsFinish); }
  else { btn("Продолжить", "ghost-btn", gpsResume); btn("Финиш", "settings-close gps-finish", gpsFinish); }
  const types = document.getElementById("gps-types");
  types.innerHTML = "";
  GPS_TYPES.forEach((id) => {
    const t = TYPE_BY_ID[id], b = h("button", "chip" + (gps.type === id ? " on" : "")); b.type = "button";
    const dot = h("i", ""); dot.style.background = t.color; b.append(dot, t.name);
    b.disabled = gps.state !== "ready" && gps.type !== id;
    b.addEventListener("click", () => { if (gps.state === "ready") { gps.type = id; renderGpsActions(); renderGpsStats(); } });
    types.appendChild(b);
  });
}
async function drawLive() {
  renderGpsStats();
  if (!gpsMap || !window.L) return;
  const segs = []; let cur = [];
  gps.pts.forEach((p, i) => { if (i && p[5] !== gps.pts[i - 1][5]) { segs.push(cur); cur = []; } cur.push([p[1], p[2]]); });
  segs.push(cur);
  gpsLine.setLatLngs(segs);
  if (gps.here) {
    const ll = [gps.here[1], gps.here[2]];
    gpsDot.setLatLng(ll);
    if (!gpsDot._map) gpsDot.addTo(gpsMap);
    if (!gps.fixed) { gps.fixed = true; gpsMap.setView(ll, 16, { animate: false }); }
    else if (gpsFollow) gpsMap.panTo(ll, { animate: false });
  }
}
async function openGps(type, restored) {
  gps = restored || newSession(type && GPS_TYPES.includes(type) ? type : "run");
  document.getElementById("gps-screen").hidden = false;
  document.getElementById("gps-hr-btn").hidden = !navigator.bluetooth;
  renderGpsActions(); renderGpsStats();
  startWatch(); gpsKeepAwake();
  clearInterval(gpsTick); gpsTick = setInterval(() => { renderGpsStats(); }, 1000);
  try {
    const L = await loadLeaflet();
    if (!gpsMap) {
      gpsMap = baseMap(document.getElementById("gps-map"), L);
      gpsMap.setView([55.751, 37.618], 3);
      gpsLine = L.polyline([], { color: "#5B8DEF", weight: 5, opacity: 0.95 }).addTo(gpsMap);
      gpsDot = L.circleMarker([0, 0], { radius: 7, color: "#fff", weight: 2, fillColor: "#5B8DEF", fillOpacity: 1 });
      gpsMap.on("dragstart", () => { gpsFollow = false; document.getElementById("gps-center").hidden = false; });
    }
    gps.fixed = false;
    setTimeout(() => { gpsMap.invalidateSize(); if (gps.pts.length) { gpsMap.fitBounds(L.latLngBounds(gps.pts.map((p) => [p[1], p[2]])), { maxZoom: 16 }); gps.fixed = true; } drawLive(); }, 60);
  } catch { document.getElementById("gps-map").textContent = "Карта загрузится, когда будет интернет. Запись идёт и без неё."; }
}
document.getElementById("gps-center").addEventListener("click", () => { gpsFollow = true; document.getElementById("gps-center").hidden = true; drawLive(); });
function gpsStart() {
  if (!navigator.geolocation) { alert("На этом устройстве нет GPS в браузере"); return; }
  gps.start = Date.now(); gps.id = "t" + gps.start; gps.state = "rec"; gps.day = todayKey;
  renderGpsActions(); saveLive(); gpsSay(gps.type === "run" ? "Пробежка началась" : "Тренировка началась");
}
function gpsPause() { gps.state = "paused"; gps.pauseAt = Date.now(); gps.kmh = 0; renderGpsActions(); renderGpsStats(); saveLive(); }
function gpsResume() { gps.pausedMs += Date.now() - gps.pauseAt; gps.pauseAt = null; gps.state = "rec"; gps.seg++; gps.last = null; renderGpsActions(); saveLive(); }
let liveSaver = setInterval(() => { if (gps && gps.state === "rec") saveLive(); }, 10000);
function closeGpsScreen() {
  stopWatch(); clearInterval(gpsTick);
  document.getElementById("gps-screen").hidden = true;
  if (gpsWake) { gpsWake.release().catch(() => {}); gpsWake = null; }
}
document.getElementById("gps-close").addEventListener("click", () => {
  if (gps && gps.start) { if (gps.state === "rec") gpsPause(); if (!confirm("Тренировка на паузе. Закрыть без сохранения?")) return; gpsDel("live", "live"); }
  gps = null; closeGpsScreen();
});
async function gpsFinish() {
  if (gps.state === "paused") { gps.pausedMs += Date.now() - gps.pauseAt; gps.pauseAt = null; }
  const end = Date.now();
  const st = trackStats(gps.pts, gps.type);
  if (st.dist < 50 && !confirm("Записано меньше 50 метров. Всё равно сохранить?")) return;
  // keep at most ~3000 points
  let pts = gps.pts;
  if (pts.length > 3000) { const step = Math.ceil(pts.length / 3000); pts = pts.filter((p, i) => i % step === 0 || i === pts.length - 1 || p[5] !== pts[Math.max(0, i - 1)][5]); }
  const hr = hrStats(gps.hrs);
  const track = { id: gps.id, type: gps.type, day: gps.day, start: gps.start, end, pausedMs: gps.pausedMs, pts, hrs: gps.hrs };
  try { await gpsPut("tracks", track); } catch {}
  const k = gps.day, prev = details[k] || {};
  const act = { min: Math.max(1, Math.round(st.moving / 60)), km: Math.round(st.dist / 10) / 100, kcal: Math.round(st.kcal), gps: gps.id };
  if (st.vmax) act.vmax = Math.round(st.vmax * 10) / 10;
  if (st.gain) act.gain = Math.round(st.gain);
  if (hr) { act.hr = hr.avg; act.hrMax = hr.max; }
  if (prev.act?.gps && prev.act.gps !== gps.id) gpsDel("tracks", prev.act.gps);
  details[k] = { ...prev, type: gps.type, act };
  saveDetails();
  await gpsDel("live", "live");
  closeGpsScreen();
  const id = gps.id; gps = null;
  if (!done[k]) setDay(k, true, { quiet: true }); else render();
  try { renderDash(); } catch {}
  showToast(`Сохранено: ${fmt1(act.km)} км, ${act.kcal} ккал`);
  openRoute(id);
}

// heart rate from a Bluetooth chest strap or watch (standard Heart Rate service; Chrome on Android)
document.getElementById("gps-hr-btn").addEventListener("click", async () => {
  const b = document.getElementById("gps-hr-btn");
  try {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
    const server = await dev.gatt.connect();
    const ch = await (await server.getPrimaryService("heart_rate")).getCharacteristic("heart_rate_measurement");
    await ch.startNotifications();
    hrDevice = dev;
    ch.addEventListener("characteristicvaluechanged", (e) => {
      const v = e.target.value, flags = v.getUint8(0);
      const bpm = flags & 1 ? v.getUint16(1, true) : v.getUint8(1);
      if (!gps) return;
      gps.hr = bpm;
      const last = gps.hrs[gps.hrs.length - 1];
      if (gps.state === "rec" && (!last || Date.now() - last[0] >= 5000)) gps.hrs.push([Date.now(), bpm]);
    });
    dev.addEventListener("gattserverdisconnected", () => { b.textContent = "Пульсометр отключился — подключить снова"; if (gps) gps.hr = null; });
    b.textContent = `Пульсометр: ${dev.name || "подключён"}`;
  } catch (e) { if (e && e.name !== "NotFoundError") b.textContent = "Не удалось подключить пульсометр — попробуйте ещё раз"; }
});

// --- route view ---
let routeMap = null, routeLayer = null, routeId = null;
const SPEED_COLORS = ["#5B8DEF", "#45B8A6", "#9DB36B", "#E0A458", "#E57A6A"];
function speedsOf(pts, cum) {
  const v = new Array(pts.length).fill(0);
  for (let i = 1, j = 0; i < pts.length; i++) {
    if (pts[i][5] !== pts[i - 1][5]) { j = i; continue; }
    while (j < i - 1 && pts[i][0] - pts[j][0] > 15000) j++;
    const dt = (pts[i][0] - pts[j][0]) / 1000;
    v[i] = dt > 0 ? ((cum[i] - cum[j]) / dt) * 3.6 : v[i - 1];
  }
  v[0] = v[1] || 0;
  return v;
}
function lineChart(title, xs, ys, { color, unit, xUnit, fmtY }) {
  const wrap = h("div", "panel route-chart");
  const W = 340, H = 130, pl = 30, pb = 18, pt = 12;
  const lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1, xmax = xs[xs.length - 1] || 1;
  const X = (x) => pl + (x / xmax) * (W - pl - 6), Y = (y) => H - pb - ((y - lo) / span) * (H - pb - pt);
  const head = h("div", "panel-head"); head.append(h("span", "panel-title", title), h("span", "panel-meta", unit)); wrap.appendChild(head);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": title });
  const grid = cssVar("--border"), dim = cssVar("--ink-dim");
  [lo, (lo + hi) / 2, hi].forEach((g) => { svg.appendChild(el("line", { x1: pl, x2: W - 6, y1: Y(g), y2: Y(g), stroke: grid, "stroke-width": 1 })); svg.appendChild(el("text", { x: pl - 4, y: Y(g) + 3, "text-anchor": "end", "font-size": 9, fill: dim }, fmtY(g))); });
  let d = ""; xs.forEach((x, i) => { d += `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(ys[i]).toFixed(1)}`; });
  svg.appendChild(el("path", { d: `${d}L${X(xs[xs.length - 1])} ${H - pb}L${X(xs[0])} ${H - pb}Z`, fill: color, opacity: 0.15 }));
  svg.appendChild(el("path", { d, fill: "none", stroke: color, "stroke-width": 1.8, "stroke-linejoin": "round" }));
  [0, xmax / 2, xmax].forEach((x) => svg.appendChild(el("text", { x: X(x), y: H - 4, "text-anchor": "middle", "font-size": 9, fill: dim }, `${fmt1(Math.round(x * 10) / 10)} ${xUnit}`)));
  const c = h("div", "chart"); c.appendChild(svg); wrap.appendChild(c);
  return wrap;
}
async function openRoute(id) {
  const tr0 = await gpsGet("tracks", id).catch(() => null);
  if (!tr0) { gpsForget(id); showToast("Запись маршрута не найдена на этом телефоне — можно записать новую"); return; }
  routeId = id;
  const scr = document.getElementById("route-screen"); scr.hidden = false; scr.scrollTop = 0;
  const pts = tr0.pts, st = trackStats(pts, tr0.type), v = speedsOf(pts, st.cum), hr = hrStats(tr0.hrs || []);
  const t = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(tr0.start));
  document.getElementById("route-title").textContent = `${TYPE_BY_ID[tr0.type].name} · ${t}`;
  const run = tr0.type === "run", km = st.dist / 1000, avg = st.moving ? km / (st.moving / 3600) : 0;
  const total = (tr0.end - tr0.start - (tr0.pausedMs || 0)) / 1000;
  document.getElementById("route-stats").innerHTML =
    statCell(fmt1(Math.round(km * 100) / 100), "км") + statCell(mmss(total), "время") +
    statCell(run ? paceStr(avg) : fmt1(Math.round(avg * 10) / 10), run ? "средний темп, мин/км" : "средняя, км/ч") +
    statCell(run ? paceStr(st.vmax) : fmt1(Math.round(st.vmax * 10) / 10), run ? "лучший темп" : "макс., км/ч") +
    statCell(String(Math.round(st.kcal)), "ккал") +
    (hr ? statCell(String(hr.avg), `${T_("пульс ср.")} · ${T_("макс.")} ${hr.max}`) : st.gain ? statCell(`${Math.round(st.gain)} м`, "набор высоты") : statCell(mmss(st.moving), "в движении"));
  // charts
  const charts = document.getElementById("route-charts"); charts.innerHTML = "";
  const n = pts.length, step = Math.max(1, Math.floor(n / 300));
  const idx = []; for (let i = 0; i < n; i += step) idx.push(i);
  if (n > 2) charts.appendChild(lineChart("Скорость", idx.map((i) => st.cum[i] / 1000), idx.map((i) => v[i]), { color: "#5B8DEF", unit: "км/ч", xUnit: "км", fmtY: (y) => String(Math.round(y)) }));
  const hrs = (tr0.hrs || []).filter((x) => x[1] > 30);
  if (hrs.length > 2) charts.appendChild(lineChart("Пульс", hrs.map((x) => (x[0] - tr0.start) / 60000), hrs.map((x) => x[1]), { color: "#E57A6A", unit: "уд/мин", xUnit: "мин", fmtY: (y) => String(Math.round(y)) }));
  const alt = idx.filter((i) => pts[i][3] != null);
  if (alt.length > n / step / 2 && st.gain > 3) charts.appendChild(lineChart("Высота", alt.map((i) => st.cum[i] / 1000), alt.map((i) => pts[i][3]), { color: "#9DB36B", unit: "м", xUnit: "км", fmtY: (y) => String(Math.round(y)) }));
  // splits per km
  const sp = document.getElementById("route-splits"); sp.innerHTML = "";
  if (km >= 1) {
    const box = h("div", "panel route-splits"); const head = h("div", "panel-head"); head.append(h("span", "panel-title", "По километрам"), h("span", "panel-meta", run ? "мин/км" : "км/ч")); box.appendChild(head);
    let mark = 1000, tPrev = pts[0][0], moved = 0;
    const rows = [];
    for (let i = 1; i < n; i++) {
      if (pts[i][5] !== pts[i - 1][5]) { tPrev += pts[i][0] - pts[i - 1][0]; continue; }
      if (st.cum[i] >= mark) { const sec = (pts[i][0] - tPrev) / 1000; rows.push(sec); tPrev = pts[i][0]; mark += 1000; }
      moved = i;
    }
    const best = Math.min(...rows), worst = Math.max(...rows);
    rows.forEach((sec, i) => {
      const r = h("div", "split-row"); const bar = h("i", ""); bar.style.width = `${30 + 70 * ((worst - sec) / ((worst - best) || 1))}%`;
      const val = h("b", "", run ? mmss(sec) : fmt1(Math.round((3600 / sec) * 10) / 10)); val.setAttribute("translate", "no");
      r.append(h("span", "", String(i + 1)), h("span", "split-bar"), val); r.children[1].appendChild(bar); if (sec === best) r.classList.add("best");
      box.appendChild(r);
    });
    sp.appendChild(box);
  }
  // map
  const legend = document.getElementById("route-legend");
  const vs = v.filter((x) => x > 0).sort((a, b) => a - b);
  const q = (p) => vs.length ? vs[Math.min(vs.length - 1, Math.floor(p * vs.length))] : 0;
  const lo = q(0.1), hi = q(0.9);
  legend.innerHTML = vs.length ? `<span translate="no">${run ? paceStr(lo) : fmt1(Math.round(lo))}</span><i></i><span translate="no">${run ? paceStr(hi) : fmt1(Math.round(hi))}</span><em>${run ? T_("мин/км") : T_("км/ч")} · ${T_("медленнее — быстрее")}</em>` : "";
  try {
    const L = await loadLeaflet();
    if (!routeMap) routeMap = baseMap(document.getElementById("route-map"), L);
    if (routeLayer) routeLayer.remove();
    routeLayer = L.layerGroup().addTo(routeMap);
    const bucket = (s) => Math.max(0, Math.min(4, Math.floor(((s - lo) / ((hi - lo) || 1)) * 5)));
    let run0 = null;
    for (let i = 1; i < n; i++) {
      if (pts[i][5] !== pts[i - 1][5]) { run0 = null; continue; }
      const b = bucket(v[i]);
      if (!run0 || run0.b !== b) { run0 = { b, ll: [[pts[i - 1][1], pts[i - 1][2]]] }; L.polyline(run0.ll, { color: SPEED_COLORS[b], weight: 5, opacity: 0.95 }).addTo(routeLayer); run0.line = routeLayer.getLayers().slice(-1)[0]; }
      run0.ll.push([pts[i][1], pts[i][2]]); run0.line.setLatLngs(run0.ll);
    }
    if (n) {
      L.circleMarker([pts[0][1], pts[0][2]], { radius: 7, color: "#fff", weight: 2, fillColor: "#3DA874", fillOpacity: 1 }).bindTooltip(T_("Старт")).addTo(routeLayer);
      L.circleMarker([pts[n - 1][1], pts[n - 1][2]], { radius: 7, color: "#fff", weight: 2, fillColor: "#E57A6A", fillOpacity: 1 }).bindTooltip(T_("Финиш")).addTo(routeLayer);
      setTimeout(() => { routeMap.invalidateSize(); routeMap.fitBounds(L.latLngBounds(pts.map((p) => [p[1], p[2]])), { padding: [24, 24], maxZoom: 17 }); }, 60);
    }
  } catch { document.getElementById("route-map").textContent = "Карта загрузится, когда будет интернет."; }
}
document.getElementById("route-close").addEventListener("click", () => { document.getElementById("route-screen").hidden = true; });
document.getElementById("route-del").addEventListener("click", async () => {
  if (!routeId || !confirm("Удалить запись маршрута? Километры и калории за день останутся.")) return;
  await gpsDel("tracks", routeId);
  gpsForget(routeId);
  document.getElementById("route-screen").hidden = true; routeId = null;
});

// --- entry points: day sheet, dashboard ---
// a day can point at a route that is gone (deleted, or never saved): forget the link and re-render
function gpsForget(id) {
  let changed = false;
  for (const k in details) if (details[k]?.act?.gps === id) { delete details[k].act.gps; changed = true; }
  if (changed) saveDetails();
  if (typeof dayDraft !== "undefined" && dayDraft?.act?.gps === id) delete dayDraft.act.gps;
  if (dayKey) renderDayAct();
  try { renderToday(); } catch {}
}
async function gpsValidate(id) { if (id && !(await gpsGet("tracks", id).catch(() => null))) gpsForget(id); }
function gpsRecordBtn(type, hasRoute) {
  const b = h("button", "ghost-btn gps-start-btn", hasRoute ? "Записать новый маршрут по GPS" : "Записать по GPS"); b.type = "button";
  b.addEventListener("click", () => {
    if (hasRoute && !confirm("Новая запись заменит сегодняшний маршрут. Продолжить?")) return;
    if (dayKey) closeDay();
    openGps(type);
  });
  return b;
}
function gpsDayBlock(box) {
  const t = dayDraft?.type, a = dayDraft?.act || {};
  if (a.gps) {
    const b = h("button", "ghost-btn gps-open-route", "Маршрут, скорость и пульс на карте"); b.type = "button";
    b.addEventListener("click", () => openRoute(a.gps));
    box.appendChild(b);
    gpsValidate(a.gps);
  }
  if (GPS_TYPES.includes(t) && dayKey === todayKey) box.appendChild(gpsRecordBtn(t, !!a.gps));
}
if (typeof renderDayAct === "function") {
  const _rda = renderDayAct;
  renderDayAct = function () { _rda(); const box = document.getElementById("day-act"); if (box && !box.hidden) gpsDayBlock(box); };
}
if (typeof renderToday === "function") {
  const _rt = renderToday;
  renderToday = function () {
    _rt();
    const c = document.getElementById("today-card");
    const row = h("div", "gps-today");
    const a = details[todayKey]?.act;
    if (a?.gps) { const b = h("button", "ghost-btn", "Маршрут сегодня"); b.type = "button"; b.addEventListener("click", () => openRoute(a.gps)); row.appendChild(b); gpsValidate(a.gps); }
    const b = h("button", "ghost-btn", "Бег, ходьба или велосипед по GPS"); b.type = "button"; b.addEventListener("click", () => openGps(details[todayKey]?.type));
    row.appendChild(b); c.appendChild(row);
  };
}
// a session interrupted by the app closing comes back on the next start
gpsGet("live", "live").then((s) => {
  if (!s || !s.start || Date.now() - s.savedAt > 6 * 3600e3) { if (s) gpsDel("live", "live"); return; }
  if (s.state === "rec") { s.state = "paused"; s.pauseAt = s.savedAt; }
  s.id = "t" + s.start; s.last = null;
  openGps(s.type, s);
  showToast("Незавершённая GPS-тренировка восстановлена — нажмите «Продолжить» или «Финиш»");
}).catch(() => {});
try { renderDash(); } catch {}
