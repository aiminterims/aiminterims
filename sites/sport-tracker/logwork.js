// "Записать тренировку": log your own workout when it differs from the plan — pick the kind (run, swim…),
// enter its numbers (metres and time for swimming, km and time for running…), save, then see its charts.
let lwType = "swim", lwDay = null, lwAct = {};

document.body.insertAdjacentHTML("beforeend", `
<div class="settings-backdrop" id="lw-backdrop" hidden>
  <div class="settings-panel">
    <div class="voice-head"><h2>Записать тренировку</h2><button type="button" class="icon-btn" id="lw-close" aria-label="Закрыть">✕</button></div>
    <label class="lw-date">Дата<input type="date" id="lw-date" /></label>
    <div class="field-label">Что это была за тренировка</div>
    <div class="chips lw-types" id="lw-types"></div>
    <div class="form-grid lw-fields" id="lw-fields"></div>
    <div class="lw-seg" id="lw-seg"></div>
    <div class="lw-derived" id="lw-derived" translate="no"></div>
    <label class="lw-note">Заметка<input type="text" id="lw-note" maxlength="200" placeholder="Например: интервалы 8×50 м" /></label>
    <p class="form-error" id="lw-err" hidden></p>
    <button type="button" class="settings-close" id="lw-save">Записать</button>
  </div>
</div>`);

function openLogWorkout(k) {
  lwDay = k || keyOf(new Date());
  const d = details[lwDay] || {};
  // an existing own workout of that day opens for editing; otherwise start fresh (swimming first, as asked most)
  lwType = d.type && d.type !== "gym" ? d.type : lwType;
  lwAct = d.type === lwType && d.act ? { ...d.act } : {};
  const di = document.getElementById("lw-date"); di.value = lwDay; di.max = keyOf(new Date());
  document.getElementById("lw-note").value = d.type === lwType ? d.note || "" : "";
  document.getElementById("lw-err").hidden = true;
  document.getElementById("lw-backdrop").hidden = false;
  renderLogWorkout();
}
function closeLogWorkout() { document.getElementById("lw-backdrop").hidden = true; }

function renderLogWorkout() {
  const types = document.getElementById("lw-types"); types.innerHTML = "";
  TYPES.forEach((t) => {
    const b = h("button", "chip lw-type" + (t.id === lwType ? " on" : "")); b.type = "button";
    const dot = h("i", ""); dot.style.background = t.color; b.append(dot, t.name);
    b.addEventListener("click", () => { if (lwType !== t.id) { lwType = t.id; lwAct = {}; renderLogWorkout(); } });
    types.appendChild(b);
  });
  const spec = ACT_FIELDS[lwType] || ACT_FIELDS.other;
  const grid = document.getElementById("lw-fields"); grid.innerHTML = "";
  spec.num.forEach(([id, label, step, ph]) => {
    const l = h("label", "", label);
    const i = document.createElement("input"); i.type = "number"; i.inputMode = "decimal"; i.min = "0"; i.step = String(step); i.placeholder = ph; i.id = "lw-" + id;
    i.value = lwAct[id] ?? "";
    i.addEventListener("input", () => { const v = Number(i.value.replace(",", ".")); if (i.value === "" || isNaN(v)) delete lwAct[id]; else lwAct[id] = v; derived(); });
    l.appendChild(i); grid.appendChild(l);
  });
  const segBox = document.getElementById("lw-seg"); segBox.innerHTML = "";
  if (spec.seg) {
    const [id, label, opts] = spec.seg;
    segBox.appendChild(h("div", "field-label", label));
    const row = h("div", "chips");
    opts.forEach((o) => {
      const b = h("button", "chip" + (lwAct[id] === o.id ? " on" : ""), o.name); b.type = "button";
      b.addEventListener("click", () => { lwAct[id] = lwAct[id] === o.id ? undefined : o.id; if (!lwAct[id]) delete lwAct[id]; renderLogWorkout(); });
      row.appendChild(b);
    });
    segBox.appendChild(row);
  }
  derived();
}
// pace / speed and calories while typing
function derived() {
  const box = document.getElementById("lw-derived");
  const a = actClean(lwType, lwAct), p = paceText(lwType, a);
  const kc = a.min ? dayKcal(lwDay, { type: lwType, act: a }) : 0;
  box.textContent = [p, kc ? `≈ ${fmtInt(kc)} ${tr("ккал")}` : ""].filter(Boolean).join(" · ");
  box.hidden = !box.textContent;
}

document.getElementById("lw-close").addEventListener("click", closeLogWorkout);
document.getElementById("lw-backdrop").addEventListener("click", (e) => { if (e.target.id === "lw-backdrop") closeLogWorkout(); });
document.getElementById("lw-date").addEventListener("change", (e) => { if (e.target.value) lwDay = e.target.value > keyOf(new Date()) ? keyOf(new Date()) : e.target.value; derived(); });
document.getElementById("lw-save").addEventListener("click", () => {
  const a = actClean(lwType, lwAct), err = document.getElementById("lw-err");
  if (!a.min) { err.textContent = "Укажите время тренировки"; err.hidden = false; document.getElementById("lw-min")?.focus(); return; }
  err.hidden = true;
  const k = lwDay, prev = details[k] ? JSON.parse(JSON.stringify(details[k])) : null, wasDone = !!done[k];
  const note = document.getElementById("lw-note").value.trim();
  details[k] = { ...(details[k] || {}), type: lwType, act: { ...(details[k]?.type === lwType ? details[k].act : {}), ...a } };
  if (note) details[k].note = note;
  saveDetails();
  done[k] = true; saveDone(done);
  closeLogWorkout();
  if (typeof render === "function") render();
  const name = TYPE_BY_ID[lwType]?.name || "";
  const cardio = ["run", "walk", "bike", "swim"].includes(lwType);
  showToast(`Записано: ${name}`, () => { if (prev) details[k] = prev; else delete details[k]; saveDetails(); if (!wasDone) { delete done[k]; saveDone(done); } render(); });
  if (cardio && typeof openCardio === "function") setTimeout(() => openCardio(lwType), 250);
});

// the button sits under the workout block on the Activities tab
if (typeof renderToday === "function") {
  const _renderToday = renderToday;
  renderToday = function () {
    _renderToday();
    const card = document.getElementById("today-card");
    if (!card || card.querySelector(".lw-open")) return;
    const b = h("button", "lw-open"); b.type = "button";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    b.appendChild(h("span", "", "Записать тренировку"));
    b.addEventListener("click", () => openLogWorkout());
    card.appendChild(b);
    card.appendChild(h("div", "lw-hint", "Если тренировка не по плану: бег, плавание, велосипед и другие"));
  };
  try { renderToday(); } catch (e) {}
}
