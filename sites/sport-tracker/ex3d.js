// 3D exercise demos: a jointed mannequin animates each exercise with its equipment,
// working muscles highlighted, drag to rotate, slow motion, voice cues. Loaded on demand.
import * as THREE from "./vendor/three/three.module.min.js";

const D = Math.PI / 180;
// ---------- mannequin ----------
const C = { body: 0x8a93a6, joint: 0x5b6373, main: 0x3da874, help: 0x2e6f52, metal: 0xc9ced8, plate: 0x4a5266, wood: 0x4a3f36 };
function mat(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 }); }
function capsule(len, r, material) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 14), material);
  m.position.y = -len / 2; return m;
}
function buildBody() {
  const M = { torso: mat(C.body), arm: mat(C.body), fore: mat(C.body), thigh: mat(C.body), shin: mat(C.body), joint: mat(C.joint), head: mat(C.body), shoulder: mat(C.joint), glute: mat(C.body) };
  const root = new THREE.Group();
  const J = { root };
  // spine (torso leans around the pelvis)
  const spine = new THREE.Group(); root.add(spine); J.spine = spine;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 8, 16), M.torso); torso.scale.set(1.25, 1, 0.72); torso.position.y = 0.3; spine.add(torso);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), M.glute); pelvis.scale.set(1.15, 0.75, 0.85); root.add(pelvis);
  const neck = new THREE.Group(); neck.position.y = 0.6; spine.add(neck); J.neck = neck;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), M.head); head.position.y = 0.13; head.scale.set(0.9, 1.08, 1); neck.add(head);
  const nm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), M.joint); nm.position.y = 0.03; neck.add(nm);
  for (const s of ["L", "R"]) {
    const sx = s === "L" ? -1 : 1;
    // arm
    const sh = new THREE.Group(); sh.position.set(0.22 * sx, 0.52, 0); spine.add(sh); J["sh" + s] = sh;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), M.shoulder); sh.add(ball);
    sh.add(capsule(0.3, 0.055, M.arm));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el); J["el" + s] = el;
    el.add(new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), M.joint));
    el.add(capsule(0.27, 0.045, M.fore));
    const hand = new THREE.Group(); hand.position.y = -0.29; el.add(hand); J["hand" + s] = hand;
    hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M.joint));
    // leg
    const hip = new THREE.Group(); hip.position.set(0.1 * sx, -0.04, 0); root.add(hip); J["hip" + s] = hip;
    hip.add(capsule(0.45, 0.075, M.thigh));
    const kn = new THREE.Group(); kn.position.y = -0.45; hip.add(kn); J["kn" + s] = kn;
    kn.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.joint));
    kn.add(capsule(0.43, 0.058, M.shin));
    const an = new THREE.Group(); an.position.y = -0.43; kn.add(an); J["an" + s] = an;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.24), M.joint); foot.position.set(0, -0.03, 0.07); an.add(foot);
    const toe = new THREE.Group(); toe.position.set(0, -0.06, 0.19); an.add(toe); J["toe" + s] = toe;
    const heel = new THREE.Group(); heel.position.set(0, -0.06, -0.05); an.add(heel); J["heel" + s] = heel;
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
    J["sh" + s].rotation.set(-v("sh", s) * D, 0, v("abd", s) * D * sx, "ZXY");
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
    A: { lean: 8, hip: 0, knee: 0, sh: 20, abd: 75, el: 115 }, B: { lean: 40, hip: 100, knee: 135, sh: 20, abd: 75, el: 115 },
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

// ---------- scene ----------
let freezeK = null, freezeYaw = null;
let renderer, scene, camera, body, eqGroup, holder, raf = null, cur = null, t0 = 0, speed = 1, dragging = false, yaw = -0.65, lastX = 0, autoSpin = true;
function setupScene(container) {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  container.innerHTML = ""; container.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x1a1e27, 1.25));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(2.5, 4, 3); scene.add(dl);
  const rim = new THREE.DirectionalLight(0x8fb3f7, 0.6); rim.position.set(-3, 2, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshStandardMaterial({ color: 0x1a1e27, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.58, 1.62, 64), new THREE.MeshBasicMaterial({ color: 0x2b3140 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
  holder = new THREE.Group(); scene.add(holder);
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
function highlight(exId) {
  const m = typeof exMuscles === "function" ? exMuscles(exId) : {};
  const lv = (ids) => Math.max(0, ...ids.map((k) => m[k] || 0));
  const paint = (material, v) => material.color.setHex(v >= 0.9 ? C.main : v >= 0.4 ? C.help : C.body);
  paint(body.M.thigh, lv(["quads", "hamstrings"]));
  paint(body.M.glute, lv(["glutes"]));
  paint(body.M.shin, lv(["calves"]));
  paint(body.M.torso, lv(["chest", "lats", "traps", "lowerback", "abs"]));
  paint(body.M.shoulder, lv(["shoulders"]));
  paint(body.M.arm, lv(["biceps", "triceps"]));
  paint(body.M.fore, lv(["forearms"]));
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
  if (ex.static) pose.pitch = (ex.A.pitch || 0) + Math.sin(now / 600) * 0.6;
  placeBody(ex, pose);
  if (ex.shrug) { body.J.shL.position.y = 0.52 + 0.05 * Math.sin((now - t0) / (500 / speed)) ** 2; body.J.shR.position.y = body.J.shL.position.y; }
  placeEquipment(ex, cur.eq);
  if (autoSpin && !dragging) yaw += 0.004 * speed;
  holder.rotation.y = freezeYaw != null ? freezeYaw : yaw;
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
export function open3D(exId, opts = {}) {
  const key = EX[exId] ? exId : ALIAS[exId];
  const ex = EX[key];
  const box = document.getElementById("ex3d-stage");
  if (!renderer) setupScene(box);
  else if (!box.contains(renderer.domElement)) box.appendChild(renderer.domElement);
  if (body) holder.remove(body.root);
  if (eqGroup) holder.remove(eqGroup);
  body = buildBody(); holder.add(body.root);
  const ttl = document.getElementById("ex3d-title"), cues = document.getElementById("ex3d-cues"), mus = document.getElementById("ex3d-muscles");
  cues.innerHTML = "";
  if (!ex) {
    cur = null; ttl.textContent = opts.name || "Упражнение";
    mus.textContent = "Для этого упражнения 3D-демонстрации пока нет.";
    return false;
  }
  ex.id = key;
  const list = highlight(key === "kbswing" || key === "burpee" ? key : exId);
  ttl.textContent = ex.name;
  ex.cues.forEach((c, i) => { const li = document.createElement("li"); li.textContent = c; cues.appendChild(li); });
  const names = (typeof MUSCLES !== "undefined" ? list.filter((x) => x.v >= 0.4).map((x) => MUSCLES[x.k].toLowerCase()) : []);
  mus.innerHTML = "";
  if (names.length) { const b = document.createElement("b"); b.textContent = "Работают: "; mus.append(b, names.join(", ")); }
  cur = { ex, eq: buildEquipment(ex) };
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
window.addEventListener("resize", () => { if (renderer && cur) resize(document.getElementById("ex3d-stage")); });
