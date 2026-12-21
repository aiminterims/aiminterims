// Glue for 3D exercise demos: sheet, buttons next to planned exercises, lazy-loads ex3d.js (three.js).
const EX3D_IDS = ["squat", "deadlift", "rdl", "bench", "dbpress", "incline", "fly", "ohp", "row", "dbrow", "pullup", "pulldown", "cablerow", "pushup", "plank", "crunch", "lunge", "calf", "curl", "triceps", "french", "dips", "raise", "shrug", "hyper", "hipthrust", "legpress", "legext", "legcurl", "kbswing", "burpee"];
const has3D = (id) => EX3D_IDS.includes(id);
let ex3dMod = null, ex3dId = null;

async function open3DDemo(exId) {
  if (!has3D(exId)) { showToast("Для этого упражнения 3D пока нет"); return; }
  hideToast();
  ex3dId = exId;
  const bd = document.getElementById("ex3d-backdrop");
  bd.hidden = false;
  document.getElementById("ex3d-title").textContent = exInfo(exId).name;
  document.getElementById("ex3d-loading").hidden = false;
  try {
    ex3dMod = ex3dMod || (await import("./ex3d.js"));
    document.getElementById("ex3d-loading").hidden = true;
    ex3dMod.setSpeed(ex3dSpeed);
    ex3dMod.open3D(exId);
  } catch (e) {
    document.getElementById("ex3d-loading").textContent = "3D не запустилось на этом устройстве";
    console.error(e);
  }
}
function close3DDemo() {
  document.getElementById("ex3d-backdrop").hidden = true;
  if (ex3dMod) ex3dMod.close3D();
  try { speechSynthesis.cancel(); } catch (e) {}
}
let ex3dSpeed = 1;
document.getElementById("ex3d-close").addEventListener("click", close3DDemo);
document.getElementById("ex3d-backdrop").addEventListener("click", (e) => { if (e.target.id === "ex3d-backdrop") close3DDemo(); });
document.getElementById("ex3d-slow").addEventListener("click", (e) => {
  ex3dSpeed = ex3dSpeed === 1 ? 0.5 : 1;
  e.currentTarget.textContent = ex3dSpeed === 1 ? "Медленно" : "Обычно";
  ex3dMod && ex3dMod.setSpeed(ex3dSpeed);
});
document.getElementById("ex3d-say").addEventListener("click", () => {
  if (!ex3dMod) return;
  const t = ex3dMod.cuesText();
  try {
    speechSynthesis.cancel();
    if (typeof pickVoice === "function" && !ruVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(t); u.lang = "ru-RU"; if (typeof ruVoice !== "undefined" && ruVoice) u.voice = ruVoice;
    speechSynthesis.speak(u);
  } catch (e) {}
});
document.getElementById("ex3d-log").addEventListener("click", () => { const id = ex3dId; close3DDemo(); if (typeof openExercise === "function") openExercise(id); });

// a small "3D" button for a row
function demoBtn(exId) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "demo-btn"; b.textContent = "3D";
  b.setAttribute("aria-label", "Показать в 3D: " + exInfo(exId).name);
  b.addEventListener("click", (e) => { e.stopPropagation(); open3DDemo(exId); });
  return b;
}
// planned session lines with 3D buttons; falls back to plain lines for runs
function sessionRows(ps) {
  const lines = sessionLines(ps);
  return lines.map((l, i) => {
    const row = document.createElement("div");
    row.className = "dp-line dp-row";
    const t = document.createElement("span"); t.textContent = l; row.appendChild(t);
    const id = !ps.run && ps.items[i] && ps.items[i].exId;
    if (id && has3D(id)) row.appendChild(demoBtn(id));
    return row;
  });
}

document.getElementById("exs-3d").addEventListener("click", () => { const id = exOpen; if (!id) return; closeExercise(); open3DDemo(id); });
