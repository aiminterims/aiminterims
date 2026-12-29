// Phone "Back" button: closes the screen or sheet on top, then returns to the previous tab.
// Every overlay and tab switch gets its own history entry; Back pops it instead of leaving the app.

const NAV_CLOSE = {
  "route-screen": "#route-close", "muscle-zoom": "#mz-close", "gps-screen": "#gps-close", "timer-screen": "#timer-close",
  "voice-backdrop": "#voice-close", "ex3d-backdrop": "#ex3d-close", "exs-backdrop": "#exs-close", "cp-backdrop": "#cp-close",
  "settings-backdrop": "#close-settings", "body-backdrop": "#body-cancel", "food-backdrop": "#fa-close", "lw-backdrop": "#lw-close", "lang-menu": null,
};
const navEls = () => [...document.querySelectorAll(".settings-backdrop, .gps-screen, .timer-screen, #lang-menu")].filter((e) => e.id);
const navStack = [];          // overlays in the order they were opened
let navSkip = 0;              // popstate events we caused ourselves
let navClosingByBack = null;  // the overlay Back is closing right now

const isOpen = (el) => el && !el.hidden;
function navTop() {
  for (let i = navStack.length - 1; i >= 0; i--) { const el = document.getElementById(navStack[i]); if (isOpen(el)) return el; }
  return null;
}
function closeOverlay(el) {
  const sel = NAV_CLOSE[el.id];
  const btn = sel && document.querySelector(sel);
  if (btn) btn.click();
  else if (el.classList.contains("settings-backdrop")) el.dispatchEvent(new MouseEvent("click", { bubbles: true })); // same as a tap outside the sheet
  else el.hidden = true;
}

function onOverlayChange(el) {
  if (window.__leaving) return;
  const open = isOpen(el), id = el.id;
  if (open) {
    if (!navStack.includes(id)) { navStack.push(id); history.pushState({ ov: id, tab: curTab }, ""); }
    return;
  }
  const i = navStack.indexOf(id);
  if (i < 0) return;
  navStack.splice(i, 1);
  if (navClosingByBack === id) return;           // Back already removed its history entry
  if (history.state && history.state.ov === id) { navSkip++; history.back(); } // closed with its own button: drop the entry quietly
}
const navObs = new MutationObserver((ms) => { const seen = new Set(); ms.forEach((m) => { if (!seen.has(m.target)) { seen.add(m.target); onOverlayChange(m.target); } }); });
navEls().forEach((el) => navObs.observe(el, { attributes: true, attributeFilter: ["hidden"] }));
// overlays added later (e.g. built by scripts) are picked up too
new MutationObserver(() => navEls().forEach((el) => { if (!el.dataset.navWatched) { el.dataset.navWatched = "1"; navObs.observe(el, { attributes: true, attributeFilter: ["hidden"] }); if (isOpen(el)) onOverlayChange(el); } }))
  .observe(document.body, { childList: true });
navEls().forEach((el) => { el.dataset.navWatched = "1"; });

// tab switches become history entries
const _navSetTab = setTab;
let navTabFromBack = false;
setTab = function (t) {
  const prev = curTab;
  _navSetTab(t);
  if (!navTabFromBack && t !== prev) history.pushState({ tab: t }, "");
};

window.addEventListener("popstate", () => {
  if (window.__leaving) return;
  if (navSkip > 0) { navSkip--; return; }
  if (document.documentElement.classList.contains("lic-locked") || document.documentElement.classList.contains("who-locked")) return;
  const top = navTop();
  if (top) {
    navClosingByBack = top.id;
    closeOverlay(top);
    // the sheet may refuse to close (e.g. "close without saving?" answered No) — keep it reachable by Back
    setTimeout(() => {
      navClosingByBack = null;
      if (isOpen(top)) history.pushState({ ov: top.id, tab: curTab }, "");
    }, 0);
    return;
  }
  const t = (history.state && history.state.tab) || "cal";
  if (t !== curTab) { navTabFromBack = true; setTab(t); navTabFromBack = false; }
});

// starting point: the current tab, plus any overlay already open (e.g. a shortcut from the home screen)
history.replaceState({ tab: "cal" }, "");
if (curTab !== "cal") history.pushState({ tab: curTab }, "");
navEls().forEach((el) => { if (isOpen(el)) onOverlayChange(el); });
