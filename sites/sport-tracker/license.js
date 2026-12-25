// Trial and activation codes.
// 30 days free from the first launch on a device; then a code is needed. A code works for 1 month and
// belongs to the first phone that activates it (checked on the server, Supabase project aim-portal,
// schema sport_angels; the app only calls two functions: sa_status and sa_activate).
const LIC_API = "https://yzhwtuorejhjfspizkvp.supabase.co/rest/v1/rpc/";
const LIC_KEY = "sb_publishable_pdkhQTngtJeFfRU4oD2XMA_lIgkPCKS";
const LIC_TRIAL_DAYS = 30;
const LS_LIC = "sport.license";
const DAY = 864e5;

const lic = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS_LIC) || "{}"); } catch (e) {}
  if (!s.device) {
    const r = crypto.getRandomValues(new Uint8Array(16));
    s.device = "d-" + [...r].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  if (!s.firstSeen) s.firstSeen = Date.now();
  if (typeof s.skew !== "number") s.skew = 0; // server time − device time
  return s;
})();
const licSave = () => { try { localStorage.setItem(LS_LIC, JSON.stringify(lic)); } catch (e) {} };
licSave();
const licNow = () => Date.now() + (lic.skew || 0);
const licTrialEnd = () => lic.firstSeen + LIC_TRIAL_DAYS * DAY;
const licPaid = () => (lic.paidUntil && lic.paidUntil > licNow() ? lic.paidUntil : 0);
const licLocked = () => licNow() > licTrialEnd() && !licPaid();
const licShortId = () => lic.device.slice(2, 6).toUpperCase() + "-" + lic.device.slice(-4).toUpperCase();
const licDate = (t) => new Intl.DateTimeFormat(typeof LOCALE !== "undefined" ? LOCALE : "ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(t));

async function licRpc(fn, body) {
  const r = await fetch(LIC_API + fn, { method: "POST", headers: { apikey: LIC_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
function licApply(j) {
  if (j.now) lic.skew = Date.parse(j.now) - Date.now();
  if (j.first_seen) lic.firstSeen = Math.min(lic.firstSeen, Date.parse(j.first_seen)) || Date.parse(j.first_seen);
  if (j.paid_until !== undefined) lic.paidUntil = j.paid_until ? Date.parse(j.paid_until) : null;
  lic.checkedAt = Date.now();
  licSave();
}
async function licRefresh() {
  try { const j = await licRpc("sa_status", { p_device: lic.device }); if (j && j.ok) licApply(j); } catch (e) {}
  licPaint();
}
async function licActivate(code, msgEl, btn) {
  const c = String(code || "").trim();
  if (!c) { msgEl.textContent = "Введите код"; msgEl.className = "lic-msg err"; return; }
  btn.disabled = true; msgEl.className = "lic-msg"; msgEl.textContent = "Проверяю код…";
  try {
    const j = await licRpc("sa_activate", { p_device: lic.device, p_code: c });
    if (j.ok) {
      licApply(j);
      msgEl.className = "lic-msg ok"; msgEl.textContent = `Готово! Активировано до ${licDate(lic.paidUntil)}`;
      if (typeof showToast === "function") showToast(`Активировано до ${licDate(lic.paidUntil)}`);
      setTimeout(licPaint, 900);
    } else {
      msgEl.className = "lic-msg err";
      msgEl.textContent = j.error === "used" ? "Этот код уже активирован на другом телефоне" : "Код не найден. Проверьте буквы и цифры";
    }
  } catch (e) {
    msgEl.className = "lic-msg err"; msgEl.textContent = "Нет связи с сервером. Для активации нужен интернет";
  }
  btn.disabled = false;
}

// ---------- screens ----------
function licPaint() {
  const lock = document.getElementById("lic-lock");
  const locked = licLocked();
  lock.hidden = !locked;
  document.documentElement.classList.toggle("lic-locked", locked);
  if (locked) {
    document.getElementById("lic-title").textContent = lic.paidUntil ? "Срок активации закончился" : "Пробный период закончился";
    document.getElementById("lic-id").textContent = `ID устройства: ${licShortId()}`;
  }
  // settings block
  const st = document.getElementById("lic-status");
  if (st) {
    const paid = licPaid();
    if (paid) st.textContent = `Активировано до ${licDate(paid)}`;
    else if (!locked) { const d = Math.max(1, Math.ceil((licTrialEnd() - licNow()) / DAY)); st.textContent = `Пробный период: осталось ${d} ${typeof plural === "function" ? plural(d, ["день", "дня", "дней"]) : "дн."}`; }
    else st.textContent = "Нужен код активации";
    document.getElementById("lic-set-id").textContent = `ID устройства: ${licShortId()}`;
  }
}
function licRemind() {
  if (licLocked()) return;
  const end = licPaid() || licTrialEnd(), left = Math.ceil((end - licNow()) / DAY);
  const key = new Date().toISOString().slice(0, 10);
  if (left <= 3 && lic.remindedOn !== key && typeof showToast === "function") {
    lic.remindedOn = key; licSave();
    setTimeout(() => showToast(licPaid() ? `Активация закончится через ${left} ${plural(left, ["день", "дня", "дней"])}` : `Пробный период закончится через ${left} ${plural(left, ["день", "дня", "дней"])}`), 2500);
  }
}
(function () {
  const wire = (inputId, btnId, msgId) => {
    const inp = document.getElementById(inputId), btn = document.getElementById(btnId), msg = document.getElementById(msgId);
    if (!inp || !btn) return;
    inp.addEventListener("input", () => {
      // SA-XXXX-XXXX-XXXX as you type
      const raw = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 14);
      const parts = [raw.slice(0, 2), raw.slice(2, 6), raw.slice(6, 10), raw.slice(10, 14)].filter(Boolean);
      inp.value = parts.join("-");
    });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") btn.click(); });
    btn.addEventListener("click", () => licActivate(inp.value, msg, btn));
  };
  wire("lic-code", "lic-go", "lic-msg");
  wire("lic-set-code", "lic-set-go", "lic-set-msg");
  licPaint();
  licRemind();
  licRefresh();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { licPaint(); if (Date.now() - (lic.checkedAt || 0) > 6 * 3600e3) licRefresh(); } });
  setInterval(licPaint, 60e3);
})();

try { document.getElementById("app-ver").textContent = `Sport Angels · v${APP_VER}`; } catch (e) {}
