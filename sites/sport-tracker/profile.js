// The person's first and last name: asked for once at start (the app waits until both are filled), editable in Settings.
const LS_WHO = "sport.user";
let who = loadJSON(LS_WHO, {});
const cleanName = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 40);
const hasName = () => !!(cleanName(who.first) && cleanName(who.last));
function saveWho(first, last) {
  who = { ...who, first: cleanName(first), last: cleanName(last) };
  localStorage.setItem(LS_WHO, JSON.stringify(who));
  showWhoName();
}
const fullName = () => [cleanName(who.first), cleanName(who.last)].filter(Boolean).join(" ");
function showWhoName() { const el2 = document.getElementById("wm-user"); el2.textContent = fullName(); el2.hidden = !fullName(); }
function syncWhoSettings() {
  showWhoName();
  document.getElementById("who-first").value = who.first || "";
  document.getElementById("who-last").value = who.last || "";
}
function showWhoLock() {
  const lock = document.getElementById("who-lock");
  lock.hidden = hasName();
  document.documentElement.classList.toggle("who-locked", !lock.hidden);
  if (!lock.hidden) {
    document.getElementById("who-lock-first").value = who.first || "";
    document.getElementById("who-lock-last").value = who.last || "";
    setTimeout(() => document.getElementById(who.first ? "who-lock-last" : "who-lock-first").focus(), 300);
  }
}
document.getElementById("who-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = cleanName(document.getElementById("who-lock-first").value), l = cleanName(document.getElementById("who-lock-last").value);
  const msg = document.getElementById("who-msg");
  if (!f || !l) { msg.textContent = !f && !l ? "Введите имя и фамилию" : !f ? "Введите имя" : "Введите фамилию"; (!f ? document.getElementById("who-lock-first") : document.getElementById("who-lock-last")).focus(); return; }
  msg.textContent = "";
  saveWho(f, l); syncWhoSettings(); showWhoLock();
  showToast(`Привет, ${f}!`);
});
// in Settings: a field left empty keeps the old value, so the name can't be erased by accident
["who-first", "who-last"].forEach((id) => {
  document.getElementById(id).addEventListener("change", (e) => {
    const v = cleanName(e.target.value), msg = document.getElementById("who-set-msg");
    if (!v) { e.target.value = id === "who-first" ? who.first || "" : who.last || ""; msg.textContent = id === "who-first" ? "Имя не может быть пустым" : "Фамилия не может быть пустой"; return; }
    msg.textContent = "";
    saveWho(id === "who-first" ? v : who.first, id === "who-last" ? v : who.last);
  });
});
syncWhoSettings();
showWhoLock();
