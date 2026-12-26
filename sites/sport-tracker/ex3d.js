// 3D exercise demos: a jointed mannequin animates each exercise with its equipment,
// working muscles highlighted, drag to rotate, slow motion, voice cues. Loaded on demand.
import * as THREE from "./vendor/three/three.module.min.js";

const D = Math.PI / 180;
// ---------- mannequin ----------
const C = { body: 0x8a93a6, joint: 0x5b6373, main: 0x3da874, help: 0x2e6f52, metal: 0xc9ced8, plate: 0x4a5266, wood: 0x4a3f36 };
function mat(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 }); }
// ---------- virtual bodybuilder ----------
// Same joint hierarchy as before (pelvis → spine → neck; shoulders → elbows → hands; hips → knees → ankles),
// but the body is sculpted from muscle shapes: V-taper torso, pecs, abs, lats, traps, delts, biceps, triceps,
// quads, hamstrings, glutes, calves. Working muscles glow and "pump" with the effort.
const MUSCLE_KEYS = ["chest", "abs", "lats", "traps", "lowerback", "shoulders", "biceps", "triceps", "forearms", "glutes", "quads", "hamstrings", "calves"];
function skinMat() {
  return new THREE.MeshPhysicalMaterial({ color: 0xb4774f, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color(0xffc9a8), emissive: 0xe0452a, emissiveIntensity: 0 });
}
const ell = (material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); return m;
};
// limb along -y from its joint: profile [[t 0..1, radius], ...]
function lathe(material, len, prof, sx = 1, sz = 1) {
  const pts = prof.map(([t, r]) => new THREE.Vector2(r, -t * len)).reverse(); // bottom→top: normals face out
  const g = new THREE.LatheGeometry(pts, 24);
  const m = new THREE.Mesh(g, material); m.scale.set(sx, 1, sz); return m;
}
function buildBody() {
  const skin = skinMat();
  const M = { skin };
  MUSCLE_KEYS.forEach((k) => { M[k] = skinMat(); });
  M.glutes = new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.8, emissive: 0xe0452a, emissiveIntensity: 0 }); // under the shorts
  const shorts = new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: 0.8 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0x5b8def, roughness: 0.6 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.6 });
  const sole = new THREE.MeshStandardMaterial({ color: 0xe8eaee, roughness: 0.7 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.9 });
  const root = new THREE.Group();
  const J = { root };

  // pelvis in shorts + glutes
  const trunks = lathe(shorts, 0.22, [[0, 0.135], [0.35, 0.15], [0.8, 0.155], [1, 0.12]], 1.18, 0.82); trunks.position.y = 0.09; root.add(trunks);
  for (const s of [-1, 1]) root.add(ell(M.glutes, 0.065 * s, -0.05, -0.055, 0.08, 0.09, 0.07));


  const spine = new THREE.Group(); root.add(spine); J.spine = spine;
  // trunk: narrow waist → wide chest (V-taper)
  const trunk = lathe(skin, 0.6, [[0, 0.075], [0.08, 0.15], [0.2, 0.178], [0.4, 0.172], [0.62, 0.14], [0.85, 0.125], [1, 0.13]], 1.18, 0.62);
  trunk.position.y = 0.6; spine.add(trunk);
  // chest
  for (const s of [-1, 1]) spine.add(ell(M.chest, 0.08 * s, 0.44, 0.088, 0.095, 0.065, 0.05, 0.2, 0, -0.2 * s));
  // abs 3×2 + obliques
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) spine.add(ell(M.abs, 0.032 * s, 0.14 + r * 0.07, 0.07 + r * 0.006, 0.029, 0.03, 0.022));
  for (const s of [-1, 1]) spine.add(ell(M.abs, 0.12 * s, 0.18, 0.03, 0.04, 0.09, 0.05, 0, 0, 0.12 * s));
  // lats (the wings) and upper back
  for (const s of [-1, 1]) spine.add(ell(M.lats, 0.165 * s, 0.35, -0.03, 0.055, 0.15, 0.075, 0, 0, 0.3 * s));
  spine.add(ell(M.lats, 0, 0.41, -0.07, 0.15, 0.12, 0.05));
  // traps
  spine.add(ell(M.traps, 0, 0.56, -0.025, 0.13, 0.06, 0.065));
  // spinal erectors
  for (const s of [-1, 1]) spine.add(ell(M.lowerback, 0.04 * s, 0.17, -0.068, 0.035, 0.11, 0.03));

  const neck = new THREE.Group(); neck.position.y = 0.6; spine.add(neck); J.neck = neck;
  const nk = lathe(skin, 0.1, [[0, 0.066], [1, 0.07]]); nk.position.y = 0.09; neck.add(nk);
  const head = new THREE.Group(); head.position.y = 0.15; neck.add(head);
  head.add(ell(skin, 0, 0, 0.005, 0.085, 0.105, 0.095));
  head.add(ell(skin, 0, -0.05, 0.025, 0.06, 0.042, 0.055)); // jaw
  head.add(ell(hair, 0, 0.03, -0.01, 0.089, 0.085, 0.096)); // short hair
  for (const s of [-1, 1]) head.add(ell(skin, 0.085 * s, 0, -0.005, 0.015, 0.025, 0.015)); // ears

  for (const s of ["L", "R"]) {
    const sx = s === "L" ? -1 : 1;
    // arm
    const sh = new THREE.Group(); sh.position.set(0.22 * sx, 0.52, 0); spine.add(sh); J["sh" + s] = sh;
    sh.add(ell(M.shoulders, 0.012 * sx, -0.02, 0, 0.085, 0.095, 0.085)); // deltoid cap
    sh.add(lathe(skin, 0.3, [[0, 0.055], [0.5, 0.055], [0.85, 0.045], [1, 0.04]]));
    sh.add(ell(M.biceps, 0, -0.15, 0.03, 0.044, 0.085, 0.045));
    sh.add(ell(M.triceps, 0, -0.12, -0.028, 0.046, 0.1, 0.042));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el); J["el" + s] = el;
    el.add(ell(skin, 0, 0, 0, 0.04, 0.04, 0.04));
    el.add(lathe(M.forearms, 0.27, [[0, 0.042], [0.25, 0.05], [0.6, 0.04], [1, 0.028]], 1.1, 0.9));
    const hand = new THREE.Group(); hand.position.y = -0.29; el.add(hand); J["hand" + s] = hand;
    hand.add(ell(skin, 0, -0.01, 0.005, 0.028, 0.05, 0.04));
    // leg
    const hip = new THREE.Group(); hip.position.set(0.1 * sx, -0.04, 0); root.add(hip); J["hip" + s] = hip;
    hip.add(lathe(skin, 0.45, [[0, 0.09], [0.35, 0.085], [0.8, 0.062], [1, 0.05]]));
    hip.add(lathe(shorts, 0.16, [[0, 0.098], [1, 0.094]]));
    const st = lathe(stripe, 0.014, [[0, 0.096], [1, 0.096]]); st.position.y = -0.145; hip.add(st);
    hip.add(ell(M.quads, 0.02 * sx, -0.26, 0.035, 0.07, 0.17, 0.065)); // sweep
    hip.add(ell(M.quads, -0.035 * sx, -0.37, 0.03, 0.04, 0.06, 0.04)); // teardrop
    hip.add(ell(M.hamstrings, 0, -0.26, -0.032, 0.065, 0.16, 0.06));
    const kn = new THREE.Group(); kn.position.y = -0.45; hip.add(kn); J["kn" + s] = kn;
    kn.add(ell(skin, 0, 0, 0.003, 0.05, 0.048, 0.048));
    kn.add(lathe(skin, 0.43, [[0, 0.05], [0.4, 0.045], [0.8, 0.032], [1, 0.03]]));
    kn.add(ell(M.calves, 0, -0.14, -0.03, 0.05, 0.1, 0.045));
    const an = new THREE.Group(); an.position.y = -0.43; kn.add(an); J["an" + s] = an;
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.16, 6, 12), shoe); f.rotation.x = Math.PI / 2; f.scale.set(1.05, 1, 0.75); f.position.set(0, -0.035, 0.07); an.add(f);
    const so = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.25), sole); so.position.set(0, -0.062, 0.07); an.add(so);
    const toe = new THREE.Group(); toe.position.set(0, -0.07, 0.19); an.add(toe); J["toe" + s] = toe;
    const heel = new THREE.Group(); heel.position.set(0, -0.07, -0.05); an.add(heel); J["heel" + s] = heel;
  }
  return { root, J, M };
}
// pose: degrees; positive = forward flexion (hips/shoulders), knee bends back, elbow bends forward
function applyPose(J, p) {
  const v = (k, side) => (p[k + side] ?? p[k] ?? 0);
  J.spine.rotation.x = (p.lean || 0) * D;
  J.neck.rotation.x = (p.neck || 0) * D;
  for (const s of ["L", "R"]) {
    const sx = s === "L" ? -1 : 1;
    J["hip" + s].rotation.set(-v("hip", s) * D, 0, v("hipAbd", s) * D * sx);
    J["kn" + s].rotation.x = v("knee", s) * D;
    J["an" + s].rotation.x = (p.freeFeet ? v("ankle", s) : v("hip", s) - v("knee", s) + v("ankle", s)) * D;
    J["sh" + s].rotation.set(-v("sh", s) * D, v("tw", s) * D * sx, v("abd", s) * D * sx, "ZXY");
    J["el" + s].rotation.x = -v("el", s) * D;
  }
  J.root.rotation.set((p.pitch || 0) * D, 0, (p.roll || 0) * D);
  J.root.position.set(0, p.y ?? 1, p.z || 0);
}
const wp = (o) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return v; };
// equipment lives inside the turntable group: positions in its local frame
const lp = (o) => holder.worldToLocal(wp(o));

// ---------- equipment ----------
function barbell() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.9, 10), mat(C.metal)); bar.rotation.z = Math.PI / 2; g.add(bar);
  for (const sx of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 28), mat(C.plate)); pl.rotation.z = Math.PI / 2; pl.position.x = 0.7 * sx; g.add(pl);
    const pl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 24), mat(C.plate)); pl2.rotation.z = Math.PI / 2; pl2.position.x = 0.75 * sx; g.add(pl2);
  }
  return g;
}
function dumbbell() {
  const g = new THREE.Group();
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), mat(C.metal)); h.rotation.z = Math.PI / 2; g.add(h);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14), mat(C.plate)); w.rotation.z = Math.PI / 2; w.position.x = 0.1 * sx; g.add(w); }
  return g;
}
function kettlebell() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), mat(C.plate)); b.position.y = -0.1; g.add(b);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16, Math.PI), mat(C.metal)); g.add(hd);
  return g;
}
function bench(len = 1.2, h = 0.45, incline = 0) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, len), mat(C.wood)); top.position.y = h; top.rotation.x = -incline * D; g.add(top);
  for (const z of [-len / 2 + 0.1, len / 2 - 0.1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), mat(C.plate)); leg.position.set(0, h / 2, z); g.add(leg); }
  return g;
}
function pullBar(y, w = 1.2) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, w, 10), mat(C.metal)); bar.rotation.z = Math.PI / 2; bar.position.y = y; g.add(bar);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, y, 0.06), mat(C.plate)); p.position.set((w / 2) * sx, y / 2, 0); g.add(p); }
  return g;
}
function parallelBars(y) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 10), mat(C.metal)); b.rotation.x = Math.PI / 2; b.position.set(0.28 * sx, y, 0); g.add(b);
    for (const z of [-0.45, 0.45]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, y, 0.05), mat(C.plate)); p.position.set(0.28 * sx, y / 2, z); g.add(p); }
  }
  return g;
}

// ---------- exercise library ----------
// A/B = poses; eq = equipment; fix = how the body meets the world.
const hang = (lean) => ({ sh: lean }); // arms vertical while torso leans
const EX = {
  squat: { name: "Приседания со штангой", eq: "barBack", fix: "feet",
    A: { lean: 8, hip: 0, knee: 0, sh: -25, abd: 60, tw: 90, el: 75 }, B: { lean: 40, hip: 100, knee: 135, sh: -25, abd: 60, tw: 90, el: 75 },
    cues: ["Стопы на ширине плеч, носки чуть врозь", "Таз назад и вниз, колени по линии носков", "Опустись до параллели бёдер с полом", "Спина ровная, вес на середине стопы, вставай мощно"] },
  deadlift: { name: "Становая тяга", eq: "barHands", fix: "feet",
    A: { lean: 58, hip: 70, knee: 92, ...hang(58), el: 0 }, B: { lean: 0, hip: 0, knee: 0, sh: 0, el: 0 }, startB: false,
    cues: ["Гриф над серединой стопы, почти касается голеней", "Спина прямая, грудь вперёд, взгляд перед собой", "Толкай пол ногами — гриф скользит вдоль ног", "Вверху выпрямись полностью, без прогиба назад"] },
  rdl: { name: "Румынская тяга", eq: "barHands", fix: "feet",
    A: { lean: 0, hip: 5, knee: 15, sh: 0 }, B: { lean: 75, hip: 15, knee: 32, ...hang(75) },
    cues: ["Колени чуть согнуты и не меняют угол", "Таз уходит назад, корпус наклоняется со спиной прямой", "Гриф скользит по бёдрам до середины голени", "Почувствуй растяжение задней поверхности бедра и вернись"] },
  bench: { name: "Жим лёжа", eq: "barHands", bench: true, fix: "lying",
    A: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 90, abd: 15, el: 0 }, B: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 28, abd: 45, el: 100 },
    cues: ["Лопатки сведены, стопы упираются в пол", "Опускай гриф на низ груди, локти под 45°", "Коснись груди без отбива", "Выжми вверх и чуть к голове до прямых рук"] },
  dbpress: { name: "Жим гантелей лёжа", eq: "dumbbells", bench: true, fix: "lying",
    A: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 90, abd: 10, el: 0 }, B: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 25, abd: 55, el: 95 },
    cues: ["Гантели над грудью, лопатки сведены", "Опускай до уровня груди, локти под 45–60°", "Выжимай вверх по дуге", "Не стучи гантелями вверху"] },
  incline: { name: "Жим на наклонной скамье", eq: "barHands", bench: 30, fix: "lying",
    A: { pitch: -60, y: 0.6, hip: 30, knee: 90, sh: 120, abd: 15, el: 0 }, B: { pitch: -60, y: 0.6, hip: 30, knee: 90, sh: 55, abd: 45, el: 100 },
    cues: ["Наклон скамьи 30°", "Опускай гриф на верх груди", "Локти под 45°", "Выжми вверх до прямых рук"] },
  fly: { name: "Разводка гантелей", eq: "dumbbells", bench: true, fix: "lying",
    A: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 90, abd: 0, el: 15 }, B: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 80, abd: 80, el: 20 },
    cues: ["Руки чуть согнуты в локтях и не меняют угол", "Разводи по широкой дуге до растяжения груди", "Своди руки, как будто обнимаешь бочку"] },
  ohp: { name: "Жим стоя", eq: "barHands", fix: "feet",
    A: { sh: 45, abd: 35, el: 130 }, B: { sh: 175, abd: 10, el: 0 },
    cues: ["Гриф на груди, локти чуть впереди грифа", "Ягодицы и пресс напряжены, без прогиба в пояснице", "Выжимай строго вверх, голову слегка назад", "Вверху гриф над серединой стопы"] },
  row: { name: "Тяга штанги в наклоне", eq: "barHands", fix: "feet",
    A: { lean: 50, hip: 25, knee: 45, ...hang(50), el: 0 }, B: { lean: 50, hip: 25, knee: 45, sh: -15, abd: 20, el: 100 },
    cues: ["Наклон около 45°, спина прямая", "Тяни гриф к низу живота", "Локти идут назад вдоль корпуса", "Вверху сведи лопатки, опускай подконтрольно"] },
  dbrow: { name: "Тяга гантели в наклоне", eq: "dumbbellR", fix: "feet",
    A: { lean: 60, hip: 25, knee: 45, shL: 40, elL: 10, shR: 60, elR: 0 }, B: { lean: 60, hip: 25, knee: 45, shL: 40, elL: 10, shR: -10, abdR: 10, elR: 100 },
    cues: ["Свободная рука упирается в бедро или скамью", "Спина ровная, параллельно полу", "Тяни гантель к поясу локтем назад", "Не разворачивай корпус"] },
  pullup: { name: "Подтягивания", eq: "pullbar", fix: "hands", bar: 2.25,
    A: { abd: 165, el: 0, hip: 10, knee: 30 }, B: { abd: 70, sh: 10, el: 120, hip: 15, knee: 35 },
    cues: ["Хват чуть шире плеч, начинай с виса на прямых руках", "Сведи лопатки и тяни локти вниз к рёбрам", "Подбородок над перекладиной", "Опускайся медленно до прямых рук"] },
  pulldown: { name: "Тяга верхнего блока", eq: "barHands", fix: "seated",
    A: { hip: 90, knee: 85, abd: 160, el: 0, lean: -5 }, B: { hip: 90, knee: 85, abd: 70, sh: 10, el: 115, lean: -12 },
    cues: ["Сядь, бёдра зафиксированы", "Тяни рукоять к верху груди", "Локти вниз и назад, лопатки сведены", "Возвращай медленно до полного растяжения"] },
  cablerow: { name: "Тяга горизонтального блока", eq: "barHands", fix: "seated",
    A: { hip: 80, knee: 25, sh: 85, el: 0, lean: 10 }, B: { hip: 80, knee: 25, sh: -10, el: 100, lean: 0 },
    cues: ["Спина ровная, колени чуть согнуты", "Тяни рукоять к животу", "Сведи лопатки в конце", "Не раскачивайся корпусом"] },
  pushup: { name: "Отжимания", eq: null, fix: "plank",
    A: { pitch: 72, sh: 72, el: 0 }, B: { pitch: 84, sh: 40, abd: 30, el: 95 },
    cues: ["Ладони под плечами, тело в одну линию", "Пресс и ягодицы напряжены", "Опускайся, пока грудь почти не коснётся пола", "Локти под 45° к корпусу"] },
  plank: { name: "Планка", eq: null, fix: "plank", static: true,
    A: { pitch: 80, sh: 80, el: 95 }, B: { pitch: 80, sh: 80, el: 95 },
    cues: ["Локти под плечами", "Тело — прямая линия от головы до пяток", "Таз не проваливается и не поднимается", "Дыши ровно, держи пресс"] },
  crunch: { name: "Скручивания на пресс", eq: null, fix: "back",
    A: { pitch: -90, y: 0.15, hip: 60, knee: 100, sh: 150, el: 120, lean: 0 }, B: { pitch: -90, y: 0.15, hip: 60, knee: 100, sh: 150, el: 120, lean: 35, neck: 10 },
    cues: ["Лёжа на спине, колени согнуты", "Поднимай плечи от пола, скручивая корпус", "Поясница прижата к полу", "Выдох на подъёме"] },
  lunge: { name: "Выпады", eq: "dumbbells", fix: "feet",
    A: { hipL: 0, kneeL: 0, hipR: 0, kneeR: 0, sh: 0 }, B: { hipL: 80, kneeL: 90, hipR: -12, kneeR: 88, ankleR: 55, sh: 0 },
    cues: ["Длинный шаг вперёд", "Опускайся вертикально вниз", "Переднее колено над стопой, заднее почти касается пола", "Оттолкнись передней ногой и вернись"] },
  calf: { name: "Подъёмы на носки", eq: "dumbbells", fix: "feet",
    A: { ankle: 0, sh: 0 }, B: { ankle: 32, sh: 0 },
    cues: ["Встань прямо, колени выпрямлены", "Поднимись на носки как можно выше", "Задержись на секунду", "Опускайся медленно"] },
  curl: { name: "Подъём на бицепс", eq: "dumbbells", fix: "feet",
    A: { sh: 2, el: 5 }, B: { sh: 12, el: 140 },
    cues: ["Локти прижаты к корпусу", "Поднимай вес только сгибанием в локте", "Вверху напряги бицепс", "Опускай медленно до прямых рук"] },
  triceps: { name: "Разгибания на трицепс", eq: "dumbbellBoth", fix: "feet",
    A: { sh: 168, el: 140 }, B: { sh: 168, el: 5 },
    cues: ["Гантель над головой двумя руками", "Локти смотрят вверх и не расходятся", "Опускай за голову сгибанием в локтях", "Разгибай до прямых рук"] },
  french: { name: "Французский жим", eq: "barHands", bench: true, fix: "lying",
    A: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 100, el: 0 }, B: { pitch: -90, y: 0.6, hip: -20, knee: 110, sh: 115, el: 120 },
    cues: ["Лёжа на скамье, руки вертикально", "Опускай гриф ко лбу сгибанием локтей", "Плечи неподвижны", "Разгибай до прямых рук"] },
  dips: { name: "Брусья", eq: "dipbars", fix: "hands", bar: 1.4,
    A: { sh: 0, el: 0, knee: 70, hip: 10 }, B: { sh: -45, el: 95, knee: 70, hip: 20, lean: 15 },
    cues: ["Упор на прямых руках", "Опускайся до угла в локтях 90°", "Корпус слегка вперёд — больше грудь, вертикально — трицепс", "Выжми себя вверх"] },
  raise: { name: "Махи гантелями в стороны", eq: "dumbbells", fix: "feet",
    A: { abd: 10, el: 15 }, B: { abd: 85, el: 15 },
    cues: ["Локти чуть согнуты", "Поднимай руки через стороны до уровня плеч", "Не поднимай плечи к ушам", "Опускай медленно"] },
  shrug: { name: "Шраги", eq: "dumbbells", fix: "feet", shrug: true,
    A: { sh: 0 }, B: { sh: 0 },
    cues: ["Руки прямые, гантели по бокам", "Поднимай плечи вверх к ушам", "Задержись наверху", "Не вращай плечами"] },
  hyper: { name: "Гиперэкстензия", eq: null, fix: "hyper",
    A: { pitch: 90, y: 0.95, lean: 75, sh: 140, el: 130 }, B: { pitch: 90, y: 0.95, lean: 0, sh: 140, el: 130 },
    cues: ["Валик под тазобедренными суставами", "Опускайся с прямой спиной", "Поднимайся до прямой линии тела", "Не переразгибайся в пояснице"] },
  hipthrust: { name: "Ягодичный мост", eq: "barHips", fix: "bridge",
    A: { pitch: -90, hip: 50, knee: 140, sh: 0, el: 0 }, B: { pitch: -115, hip: 0, knee: 115, sh: 0, el: 0 },
    cues: ["Лопатки на полу (или на скамье), стопы рядом с тазом", "Толкай таз вверх пятками", "Вверху тело — прямая от плеч до коленей", "Сожми ягодицы на секунду"] },
  legpress: { name: "Жим ногами", eq: null, fix: "lying",
    A: { pitch: -50, y: 0.55, hip: 20, knee: 10, sh: 10, el: 10 }, B: { pitch: -50, y: 0.55, hip: 105, knee: 100, sh: 10, el: 10 },
    cues: ["Спина и таз прижаты к спинке", "Стопы на ширине плеч на платформе", "Опускай до угла в коленях около 90°", "Не выпрямляй колени до щелчка"] },
  legext: { name: "Разгибания ног", eq: null, fix: "seated",
    A: { hip: 90, knee: 90, sh: 10, el: 10 }, B: { hip: 90, knee: 5, sh: 10, el: 10 },
    cues: ["Сядь, спина прижата", "Разгибай ноги до прямых", "Задержись вверху", "Опускай медленно"] },
  legcurl: { name: "Сгибания ног", eq: null, bench: true, fix: "lying",
    A: { pitch: 90, y: 0.6, knee: 0, sh: 150, el: 60 }, B: { pitch: 90, y: 0.6, knee: 110, sh: 150, el: 60 },
    cues: ["Лёжа на животе, валик над пятками", "Сгибай ноги к ягодицам", "Таз прижат к скамье", "Опускай подконтрольно"] },
  kbswing: { name: "Махи гирей", eq: "kettlebell", fix: "feet",
    A: { lean: 65, hip: 35, knee: 55, sh: 45, el: 0 }, B: { lean: 0, hip: 0, knee: 5, sh: 90, el: 0 },
    cues: ["Наклон за счёт таза, спина прямая", "Мощно разгибай таз — гиря летит вперёд", "Руки только направляют, работают ягодицы", "Вверху тело прямое, гиря на уровне груди"] },
  burpee: { name: "Берпи", eq: null, fix: "feet",
    A: { lean: 0, hip: 0, knee: 0, sh: 160, el: 0 }, B: { lean: 60, hip: 115, knee: 150, sh: 60, el: 0 },
    cues: ["Присядь и поставь ладони на пол", "Прыжком в упор лёжа, отжимание", "Прыжком верни ноги к рукам", "Выпрыгни вверх с хлопком над головой"] },
};
const ALIAS = { legpress: "legpress", pulldown: "pulldown" };


// ---------- realistic human (CC0 MakeHuman character, Mixamo-named skeleton) ----------
// The invisible procedural skeleton above keeps doing all the posing and contact logic; the realistic
// character copies its joint rotations every frame. Its bone lengths are written back into that skeleton,
// so hands meet the bar and feet meet the floor exactly. Working muscles glow through the skin by bone.
let human = null, humanLoading = null;
const GLOW_MAP = {
  chest: [["Spine2", "F"]], abs: [["Spine", "F"], ["Spine1", "F"]], lats: [["Spine1", "B"], ["Spine2", "B"]],
  traps: [["Neck", "B"], ["LeftShoulder", "B"], ["RightShoulder", "B"]], lowerback: [["Spine", "B"]],
  shoulders: [["LeftShoulder", "A"], ["RightShoulder", "A"]], biceps: [["LeftArm", "F"], ["RightArm", "F"]],
  triceps: [["LeftArm", "B"], ["RightArm", "B"]], forearms: [["LeftForeArm", "A"], ["RightForeArm", "A"]],
  glutes: [["Hips", "B"]], quads: [["LeftUpLeg", "F"], ["RightUpLeg", "F"]], hamstrings: [["LeftUpLeg", "B"], ["RightUpLeg", "B"]],
  calves: [["LeftLeg", "B"], ["RightLeg", "B"]],
};
function loadHuman() {
  if (!humanLoading) humanLoading = import("./vendor/three/GLTFLoader.js").then(({ GLTFLoader }) => new Promise((res) => {
    new GLTFLoader().load("./vendor/models/athlete.glb", (g) => { try { res(prepHuman(g)); } catch (e) { console.error(e); res(null); } }, undefined, (e) => { console.warn(e); res(null); });
  })).catch(() => null);
  return humanLoading;
}
function prepHuman(g) {
  const sc = g.scene, B = {};
  let skinned = null; const meshes = [];
  sc.traverse((o) => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) { skinned = skinned || o; meshes.push(o); o.frustumCulled = false; } });
  if (!B.Hips || !skinned) return null;
  sc.updateMatrixWorld(true);
  const rest = {};
  Object.values(B).forEach((b) => { rest[b.name] = { q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.getWorldPosition(new THREE.Vector3()), lq: b.quaternion.clone() }; });
  // which model side is on +x
  const posSide = rest.LeftArm.p.x > 0 ? "Left" : "Right";
  // glow through the skin
  const bones = skinned.skeleton.bones, n = bones.length;
  const uF = new Float32Array(64), uB = new Float32Array(64), uni = { uGlowF: { value: uF }, uGlowB: { value: uB }, uPulse: { value: 1 } };
  meshes.flatMap((o) => (Array.isArray(o.material) ? o.material : [o.material])).forEach((m) => {
    if (!/^skin/i.test(m.name)) return;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = "uniform float uGlowF[64];\nuniform float uGlowB[64];\nvarying float vGlow;\n" + sh.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        vGlow = 0.0;
        #ifdef USE_SKINNING
        { float fz = smoothstep(-0.35, 0.35, objectNormal.z);
          vGlow = skinWeight.x * mix(uGlowB[int(skinIndex.x)], uGlowF[int(skinIndex.x)], fz)
                + skinWeight.y * mix(uGlowB[int(skinIndex.y)], uGlowF[int(skinIndex.y)], fz)
                + skinWeight.z * mix(uGlowB[int(skinIndex.z)], uGlowF[int(skinIndex.z)], fz)
                + skinWeight.w * mix(uGlowB[int(skinIndex.w)], uGlowF[int(skinIndex.w)], fz); }
        #endif`);
      sh.fragmentShader = "uniform float uPulse;\nvarying float vGlow;\n" + sh.fragmentShader
        .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.16, 0.08), clamp(vGlow * uPulse * 0.75, 0.0, 0.8));")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(0.5, 0.06, 0.02) * vGlow * uPulse;");
    };
    m.needsUpdate = true;
  });
  const idx = {}; bones.forEach((b, i) => { idx[b.name] = i; });
  // a gripping hand: curl the fingers once (they are not driven by the poses)
  const ax = "x", sgn = 1, fingers = [];
  Object.values(B).forEach((b) => {
    const m = b.name.match(/Hand(Index|Middle|Ring|Pinky|Thumb)([123])$/);
    if (!m) return;
    const thumb = m[1] === "Thumb", ang = (thumb ? (m[2] === "1" ? 0 : 25) : m[2] === "1" ? 60 : 75) * D * sgn * (/^Left/.test(b.name) ? 1 : 1);
    const axis = new THREE.Vector3(ax === "x" ? 1 : 0, 0, ax === "z" ? 1 : 0);
    const open = b.quaternion.clone();
    fingers.push({ b, open, fist: open.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, ang)) });
  });
  return { fingers, scene: sc, B, rest, posSide, uF, uB, uni, idx, n, maps: null };
}
const dist = (a, b) => a.distanceTo(b);
// write the character's proportions into the procedural skeleton (my L is on -x)
function fitSkeletonTo(H, J) {
  const R = H.rest, side = (my) => (my === "R") === (H.posSide === "Left") ? "Left" : "Right";
  const hp = R.Hips.p;
  for (const s of ["L", "R"]) {
    const m = side(s), sx = s === "L" ? -1 : 1;
    const arm = R[m + "Arm"].p, fore = R[m + "ForeArm"].p, hand = R[m + "Hand"].p;
    J["sh" + s].position.set(Math.abs(arm.x - hp.x) * sx, arm.y - hp.y, 0);
    J["el" + s].position.y = -dist(arm, fore);
    J["hand" + s].position.y = -(dist(fore, hand) + 0.075);
    const up = R[m + "UpLeg"].p, leg = R[m + "Leg"].p, foot = R[m + "Foot"].p, toe = R[m + "ToeBase"].p;
    J["hip" + s].position.set(Math.abs(up.x - hp.x) * sx, up.y - hp.y, 0);
    J["kn" + s].position.y = -dist(up, leg);
    J["an" + s].position.y = -dist(leg, foot);
    J["toe" + s].position.set(0, -foot.y, Math.max(0.14, toe.z - foot.z + 0.06));
    J["heel" + s].position.set(0, -foot.y, -0.05);
  }
  J.neck.position.y = R.Neck.p.y - hp.y;
  J.shBaseY = J.shR.position.y;
  // hide the sculpted stand-in
  J.root.traverse((o) => { if (o.isMesh) o.visible = false; });
}
// retarget table: model bone → my joint group, built at my zero pose
function buildMaps(H, J) {
  const R = H.rest, side = (my) => (my === "R") === (H.posSide === "Left") ? "Left" : "Right";
  const rows = [["Hips", "root", ["Spine2", "Neck"], [0, 1, 0]], ["Spine", "spine:0.35", ["Spine", "Spine1"], [0, 1, 0]], ["Spine1", "spine:0.7", ["Spine1", "Spine2"], [0, 1, 0]],
    ["Spine2", "spine", ["Spine2", "Neck"], [0, 1, 0]], ["Neck", "neck", ["Neck", "Head"], [0, 1, 0]], ["Head", "neck", ["Head", "HeadTop_End"], [0, 1, 0]]];
  for (const s of ["L", "R"]) {
    const m = side(s), toeZ = J["toe" + s].position.z, fy = -J["toe" + s].position.y;
    rows.push([m + "Arm", "sh" + s, [m + "Arm", m + "ForeArm"], [0, -1, 0]], [m + "ForeArm", "el" + s, [m + "ForeArm", m + "Hand"], [0, -1, 0]],
      [m + "Hand", "el" + s, [m + "ForeArm", m + "Hand"], [0, -1, 0]], [m + "UpLeg", "hip" + s, [m + "UpLeg", m + "Leg"], [0, -1, 0]],
      [m + "Leg", "kn" + s, [m + "Leg", m + "Foot"], [0, -1, 0]], [m + "Foot", "an" + s, [m + "Foot", m + "ToeBase"], [0, -fy + 0.03, toeZ - 0.06]]);
  }
  return rows.filter((r) => H.B[r[0]] && R[r[2][0]] && R[r[2][1]]).map(([bone, grp, [a, b], my]) => {
    const md = R[b].p.clone().sub(R[a].p).normalize(), myd = new THREE.Vector3(...my).normalize();
    const off = new THREE.Quaternion().setFromUnitVectors(md, myd);
    const [g, frac] = grp.split(":");
    const twist = /(ForeArm|Hand)$/.test(bone) ? (bone.startsWith(H.posSide) ? 1 : -1) : 0;
    return { bone: H.B[bone], grp: g, frac: frac ? Number(frac) : null, pre: off.multiply(R[bone].q), twist };
  });
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _hInv = new THREE.Quaternion();
function hq(o, out) { o.getWorldQuaternion(out); return out.premultiply(_hInv); }
const _Y = new THREE.Vector3(0, 1, 0);
function retarget(H, J, pron = 0) {
  holder.getWorldQuaternion(_hInv).invert();
  const done = new Map();
  const parentQ = (o) => {
    if (o === H.scene || !o) return new THREE.Quaternion();
    if (done.has(o)) return done.get(o).clone();
    return parentQ(o.parent).multiply(o.quaternion);
  };
  const qRoot = hq(J.root, new THREE.Quaternion());
  for (const m of H.maps) {
    let my;
    if (m.frac != null) my = qRoot.clone().slerp(hq(J.spine, _q2), m.frac);
    else my = hq(J[m.grp], new THREE.Quaternion());
    const target = my.multiply(m.pre);
    if (m.twist && pron) target.multiply(_q.setFromAxisAngle(_Y, pron * D * m.twist));
    const pq = parentQ(m.bone.parent);
    m.bone.quaternion.copy(pq.invert().multiply(target));
    done.set(m.bone, target);
  }
  // pelvis position follows the procedural root
  const p = lp(J.root);
  const par = H.B.Hips.parent; par.updateMatrixWorld(true);
  H.B.Hips.position.copy(par.worldToLocal(holder.localToWorld(p)));
  H.scene.updateMatrixWorld(true);
}
// where the hand closes, and the line of the knuckles (index → pinky), in the turntable frame
function grip(H, side) {
  const m = side === "R" ? (H.posSide === "Left" ? "Left" : "Right") : (H.posSide === "Left" ? "Right" : "Left");
  const mid = H.B[m + "HandMiddle1"], ix = H.B[m + "HandIndex1"], pk = H.B[m + "HandPinky1"], hd = H.B[m + "Hand"];
  if (!mid || !ix || !pk) return null;
  const c = lp(hd).lerp(lp(mid), 0.75), a = lp(pk).sub(lp(ix)).normalize();
  return { c, a };
}
function setGlow(H, exId, effort) {
  if (!H.glowFor || H.glowFor !== exId) {
    H.uF.fill(0); H.uB.fill(0);
    const m = typeof exMuscles === "function" ? exMuscles(exId) : {};
    Object.entries(m).forEach(([k, v]) => {
      const lvl = v >= 0.9 ? 0.85 : v >= 0.4 ? 0.35 : 0;
      (GLOW_MAP[k] || []).forEach(([b, f]) => {
        const i = H.idx[b]; if (i == null) return;
        if (f !== "B") H.uF[i] = Math.max(H.uF[i], lvl);
        if (f !== "F") H.uB[i] = Math.max(H.uB[i], lvl);
      });
    });
    H.glowFor = exId;
  }
  H.uni.uPulse.value = 0.55 + 0.6 * effort;
}
function adoptHuman() {
  if (!human || !body) return;
  if (human.scene.parent !== holder) holder.add(human.scene);
  fitSkeletonTo(human, body.J);
  // maps are measured at the zero pose
  applyPose(body.J, {}); body.J.root.position.set(0, 1, 0);
  human.maps = buildMaps(human, body.J);
  if (cur) { cur.fit = fitFor(cur.ex, cur.eq); setFingers(cur.ex); }
}
// a fist round the handle, open hands on the floor
function setFingers(ex) { if (human) human.fingers.forEach((f) => f.b.quaternion.copy(ex.eq && ex.eq !== "pullbar" && ex.eq !== "dipbars" || ex.eq === "pullbar" ? f.fist : f.open)); }

// ---------- scene ----------
let freezeK = null, freezeYaw = null, blob = null;
let renderer, scene, camera, body, eqGroup, holder, raf = null, cur = null, t0 = 0, speed = 1, dragging = false, yaw = -0.65, lastX = 0, autoSpin = true;
let curContainer = null; // whichever container last received the canvas (the launch splash, or the in-app 3D stage)
function setupScene(container) {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  container.innerHTML = ""; container.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x1a1e27, 1.25));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(2.5, 4, 3); scene.add(dl);
  const rim = new THREE.DirectionalLight(0x8fb3f7, 0.6); rim.position.set(-3, 2, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshStandardMaterial({ color: 0x1a1e27, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.58, 1.62, 64), new THREE.MeshBasicMaterial({ color: 0x2b3140 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
  const fill = new THREE.DirectionalLight(0xffd9bf, 0.5); fill.position.set(-2, 1, 3); scene.add(fill);
  holder = new THREE.Group(); scene.add(holder);
  // soft contact shadow under the athlete
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const g2 = cv.getContext("2d"), rg = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, "rgba(0,0,0,0.55)"); rg.addColorStop(1, "rgba(0,0,0,0)"); g2.fillStyle = rg; g2.fillRect(0, 0, 64, 64);
  blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.004; blob.scale.set(0.9, 0.9, 1); holder.add(blob);
  const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; autoSpin = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => { if (!dragging) return; yaw += (e.clientX - lastX) * 0.012; lastX = e.clientX; });
  el.addEventListener("pointerup", () => { dragging = false; });
  el.style.touchAction = "none";
}
function resize(container) {
  const w = container.clientWidth, h = container.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
let glow = [];
function highlight(exId) {
  const m = typeof exMuscles === "function" ? exMuscles(exId) : {};
  glow = [];
  MUSCLE_KEYS.forEach((k) => {
    const v = m[k] || 0, mt = body.M[k];
    mt.userData.base = v >= 0.9 ? 0.55 : v >= 0.4 ? 0.22 : 0;
    mt.emissiveIntensity = mt.userData.base;
    if (mt.userData.base) glow.push(mt);
  });
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v }));
}
function buildEquipment(ex) {
  eqGroup = new THREE.Group(); holder.add(eqGroup);
  const eq = { bar: null, dbs: [], fixed: [] };
  if (ex.bench === 30) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.4), mat(C.wood)); seat.position.set(0, 0.44, 0.08); eqGroup.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 1.0), mat(C.wood)); back.position.set(0, 0.71, -0.5); back.rotation.x = 30 * D; eqGroup.add(back);
    for (const [z, hgt] of [[0.2, 0.44], [-0.8, 0.86]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, hgt, 0.05), mat(C.plate)); leg.position.set(0, hgt / 2, z); eqGroup.add(leg); }
  } else if (ex.bench) eqGroup.add(bench(1.3, 0.42));
  if (["barHands", "barBack", "barHips"].includes(ex.eq)) { eq.bar = barbell(); eqGroup.add(eq.bar); }
  if (ex.eq === "dumbbells" || ex.eq === "dumbbellR") { for (const s of ex.eq === "dumbbellR" ? ["R"] : ["L", "R"]) { const d = dumbbell(); d.userData.side = s; eq.dbs.push(d); eqGroup.add(d); } }
  if (ex.eq === "dumbbellBoth") { const d = dumbbell(); d.rotation.z = Math.PI / 2; d.userData.side = "both"; eq.dbs.push(d); eqGroup.add(d); }
  if (ex.eq === "kettlebell") { const k = kettlebell(); k.userData.side = "both"; eq.dbs.push(k); eqGroup.add(k); }
  if (ex.eq === "pullbar") eqGroup.add(pullBar(ex.bar));
  if (ex.eq === "dipbars") eqGroup.add(parallelBars(ex.bar));
  if (ex.fix === "seated") { const s = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), mat(C.wood)); s.position.set(0, 0.225, -0.15); eqGroup.add(s); }
  if (ex.fix === "hyper") { const s = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.9), mat(C.wood)); s.position.set(0, 0.85, -0.2); eqGroup.add(s); }
  return eq;
}
function lerpPose(a, b, k) {
  const out = {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach((key) => { const x = a[key] ?? 0, y = b[key] ?? (key === "y" ? 1 : 0); out[key] = x + (y - x) * k; });
  if (a.y == null && b.y == null) delete out.y;
  return out;
}
function placeBody(ex, pose) {
  const J = body.J;
  const wp = lp;
  applyPose(J, pose);
  J.root.updateMatrixWorld(true);
  if (ex.fix === "feet" || ex.fix === "seated") {
    // lowest of heels/toes on the floor; seated: hips on the seat
    let minY = Infinity;
    ["toeL", "toeR", "heelL", "heelR"].forEach((k) => { minY = Math.min(minY, wp(J[k]).y); });
    J.root.position.y -= minY;
    if (ex.fix === "seated") { J.root.position.y = 0.55; J.root.position.z = -0.1; }
    // keep feet roughly in place horizontally
    const heel = (wp(J.heelL).z + wp(J.heelR).z) / 2;
    J.root.position.z -= heel + 0.03;
  } else if (ex.fix === "hands") {
    J.root.position.y = 1; J.root.updateMatrixWorld(true);
    const hy = (wp(J.handL).y + wp(J.handR).y) / 2;
    J.root.position.y += ex.bar - hy;
  } else if (ex.fix === "bridge") {
    J.root.position.set(0, 1, 0); J.root.updateMatrixWorld(true);
    J.root.position.y -= wp(J.neck).y - 0.11;
    J.root.updateMatrixWorld(true);
    const ft = Math.min(wp(J.heelL).y, wp(J.toeL).y);
    if (ft < 0) J.root.position.y -= ft;
  } else if (ex.fix === "plank") {
    // rotate the straight body around the toes: toes fixed on the floor
    J.root.position.set(0, 1, 0); J.root.updateMatrixWorld(true);
    const toe = wp(J.toeL);
    J.root.position.y -= toe.y; J.root.position.z -= toe.z + 0.6;
    J.root.updateMatrixWorld(true);
    // hands (or elbows) on the floor: tilt adjust height
    const hand = ex.id === "plank" ? wp(J.elL) : wp(J.handL);
    J.root.position.y -= Math.min(0, hand.y);
  }
  J.root.updateMatrixWorld(true);
}
function placeEquipment(ex, eq) {
  const J = body.J;
  if (eq.bar) {
    let p;
    if (ex.eq === "barBack") { p = new THREE.Vector3(); J.spine.localToWorld(p.set(0, 0.53, -0.12)); holder.worldToLocal(p); }
    else if (ex.eq === "barHips") { p = new THREE.Vector3(0, -0.02, 0.2); J.root.localToWorld(p); holder.worldToLocal(p); }
    else p = lp(J.handL).add(lp(J.handR)).multiplyScalar(0.5);
    eq.bar.position.copy(p);
  }
  eq.dbs.forEach((d) => {
    if (d.userData.side === "both") d.position.copy(lp(J.handL).add(lp(J.handR)).multiplyScalar(0.5));
    else d.position.copy(lp(J["hand" + d.userData.side]));
  });
}
const _X = new THREE.Vector3(1, 0, 0);
function placeGrips(ex, eq) {
  const gL = grip(human, "L"), gR = grip(human, "R");
  if (!gL || !gR) return;
  if (eq.bar && ex.eq === "barHands") eq.bar.position.copy(gL.c).add(gR.c).multiplyScalar(0.5);
  eq.dbs.forEach((d) => {
    if (d.userData.side === "both") { d.position.copy(gL.c).add(gR.c).multiplyScalar(0.5); return; }
    const g = d.userData.side === "L" ? gL : gR;
    d.position.copy(g.c);
    if (ex.eq !== "kettlebell") d.quaternion.setFromUnitVectors(_X, g.a);
  });
}
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!cur) return;
  const ex = cur.ex;
  const period = (ex.static ? 4 : 3.2) / speed;
  const t = ((now - t0) / 1000) % period;
  // hold – move – hold – move back
  const ph = t / period;
  let k = ph < 0.15 ? 0 : ph < 0.5 ? (ph - 0.15) / 0.35 : ph < 0.65 ? 1 : 1 - (ph - 0.65) / 0.35;
  k = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, k)));
  if (freezeK != null) k = freezeK;
  const pose = lerpPose(ex.A, ex.B, k);
  const effort = ex.static ? 0.6 + 0.4 * Math.sin(now / 500) : Math.sin(Math.PI * k);
  glow.forEach((mt) => { mt.emissiveIntensity = mt.userData.base * (0.65 + 0.55 * effort); });
  if (ex.static) pose.pitch = (ex.A.pitch || 0) + Math.sin(now / 600) * 0.6;
  if (autoSpin && !dragging) yaw += 0.004 * speed;
  holder.rotation.y = freezeYaw != null ? freezeYaw : yaw;
  holder.updateMatrixWorld(true);
  placeBody(ex, pose);
  if (ex.shrug) { body.J.shL.position.y = (body.J.shBaseY || 0.52) + 0.05 * Math.sin((now - t0) / (500 / speed)) ** 2; body.J.shR.position.y = body.J.shL.position.y; }
  placeEquipment(ex, cur.eq);
  if (human && human.maps && human.scene.parent === holder) {
    retarget(human, body.J, ex.pron ?? (["barHands", "barBack"].includes(ex.eq) ? 90 : 0));
    setGlow(human, cur.exId, effort);
    placeGrips(ex, cur.eq);
  }
  const pr = lp(body.J.root); blob.position.x = pr.x; blob.position.z = pr.z;
  const lyingNow = ["lying", "plank", "back", "hyper", "bridge"].includes(ex.fix);
  blob.scale.set(lyingNow ? 0.8 : 0.7, lyingNow ? 1.9 : 0.7, 1);
  const f = cur.fit;
  camera.position.set(0, f.cy + f.r * 0.35, f.dist);
  camera.lookAt(0, f.cy, 0);
  renderer.render(scene, camera);
}

// frame the whole movement: union of body+equipment boxes over the range of motion
function fitFor(ex, eq) {
  const box = new THREE.Box3();
  for (const k of [0, 0.5, 1]) {
    placeBody(ex, lerpPose(ex.A, ex.B, k)); placeEquipment(ex, eq);
    holder.updateMatrixWorld(true);
    box.expandByObject(body.root); box.expandByObject(eqGroup);
  }
  box.min.y = Math.min(box.min.y, 0);
  const c = new THREE.Vector3(), sz = new THREE.Vector3(); box.getCenter(c); box.getSize(sz);
  // radius in the horizontal plane is what the turntable sweeps
  const rH = Math.max(Math.hypot(box.min.x, box.min.z), Math.hypot(box.max.x, box.max.z), Math.hypot(box.min.x, box.max.z), Math.hypot(box.max.x, box.min.z));
  const halfH = sz.y / 2, vfov = camera.fov * D / 2, aspect = Math.max(0.5, camera.aspect || 1);
  const hfov = Math.atan(Math.tan(vfov) * aspect);
  const dist = Math.max(halfH / Math.tan(vfov), rH / Math.tan(hfov)) * 1.08 + rH * 0.35;
  return { cy: c.y, r: halfH, dist: Math.max(2.2, dist) };
}
export function freeze(k, yaw) { freezeK = k; freezeYaw = yaw; }
// opts.container lets a caller other than the in-app 3D stage (the launch splash) host the same
// renderer; opts.silent skips the title/cues/muscle text, which that caller doesn't have on screen.
export function open3D(exId, opts = {}) {
  const key = EX[exId] ? exId : ALIAS[exId];
  const ex = EX[key];
  const box = opts.container || document.getElementById("ex3d-stage");
  curContainer = box;
  if (!renderer) setupScene(box);
  else if (!box.contains(renderer.domElement)) box.appendChild(renderer.domElement);
  if (body) holder.remove(body.root);
  if (eqGroup) holder.remove(eqGroup);
  body = buildBody(); holder.add(body.root);
  if (human) adoptHuman();
  else loadHuman().then((h) => { human = h; if (h && body) adoptHuman(); });
  const ttl = opts.silent ? null : document.getElementById("ex3d-title");
  const cues = opts.silent ? null : document.getElementById("ex3d-cues");
  const mus = opts.silent ? null : document.getElementById("ex3d-muscles");
  if (cues) cues.innerHTML = "";
  if (!ex) {
    cur = null; if (ttl) ttl.textContent = opts.name || "Упражнение";
    if (mus) mus.textContent = "Для этого упражнения 3D-демонстрации пока нет.";
    return false;
  }
  ex.id = key;
  const list = highlight(key === "kbswing" || key === "burpee" ? key : exId);
  if (ttl) ttl.textContent = ex.name;
  if (cues) ex.cues.forEach((c, i) => { const li = document.createElement("li"); li.textContent = c; cues.appendChild(li); });
  if (mus) {
    const names = (typeof MUSCLES !== "undefined" ? list.filter((x) => x.v >= 0.4).map((x) => MUSCLES[x.k].toLowerCase()) : []);
    mus.innerHTML = "";
    if (names.length) { const b = document.createElement("b"); b.textContent = "Работают: "; mus.append(b, names.join(", ")); }
  }
  cur = { ex, exId: key, eq: buildEquipment(ex) };
  setFingers(ex);
  cur.fit = fitFor(ex, cur.eq);
  t0 = performance.now(); autoSpin = true; yaw = -0.65;
  resize(box); cur.fit = fitFor(ex, cur.eq);
  if (!raf) raf = requestAnimationFrame(frame);
  return true;
}
export function close3D() { if (raf) cancelAnimationFrame(raf); raf = null; cur = null; }
export function setSpeed(s) { speed = s; t0 = performance.now(); }
export function cuesText() { return cur ? `${cur.ex.name}. ${cur.ex.cues.join(". ")}.` : ""; }
export const HAS_3D = Object.keys(EX);
window.addEventListener("resize", () => { if (renderer && cur && curContainer) resize(curContainer); });
