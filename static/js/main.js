/* App shell + hash router */
const NAV = [["#/dashboard", "home", "Dashboard"], ["#/tests", "library", "My Tests"], ["#/create", "plus", "Create Test"], ["#/results", "chart", "Results & Analytics"], ["#/settings", "settings", "Settings"]];
let shellReady = false, pageCleanup = null;
const TITLES = { dashboard: "Dashboard", tests: "My Tests", create: "Create Test", edit: "Edit Test", results: "Results & Analytics", result: "Result Analysis", settings: "Settings", start: "Test Instructions" };
const NAV_OF = { dashboard: "#/dashboard", tests: "#/tests", start: "#/tests", create: "#/create", edit: "#/tests", results: "#/results", result: "#/results", settings: "#/settings" };

function buildShell() {
  $("#root").innerHTML = `<div class="app"><aside class="side" id="side"><div class="brand"><div class="logo">${ic("check", 22)}</div>ExamForge</div>
    ${NAV.map(([h, i, l]) => `<a class="nav" href="${h}" data-h="${h}">${ic(i, 19)}${l}</a>`).join("")}<div class="sp"></div>
    <div class="side-card"><div class="row" style="gap:8px;margin-bottom:6px;color:#fff;font-weight:700">${ic("eye", 16)} OCR engine</div><div id="sideOcr">${ocrLabel()}</div><div style="margin-top:10px;opacity:.6">ExamForge CBT · v2.0</div></div></aside>
    <div class="main"><div class="topbar"><button class="btn icon ghost burger" id="burger">${ic("menu", 20)}</button><h3 id="ptitle" class="grow"></h3>
      <span class="badge ${ocrClass()}" id="topOcr" title="OCR status">${ic("eye", 13)} <span>${ocrLabel()}</span></span><button class="btn icon ghost" id="themeB" title="Toggle theme"></button><a class="btn pri sm" href="#/create">${ic("plus", 15)} New test</a></div><div class="view" id="view"></div></div></div>`;
  $("#burger").onclick = () => $("#side").classList.toggle("open");
  $("#themeB").onclick = () => { const o = ["auto", "light", "dark"]; DB.prefs.theme = o[(o.indexOf(DB.prefs.theme) + 1) % 3]; applyTheme(); persist(); themeIcon(); toast("Theme: " + DB.prefs.theme); };
  $("#side").addEventListener("click", e => e.target.closest(".nav") && $("#side").classList.remove("open")); themeIcon(); shellReady = true;
}
const themeIcon = () => { const b = $("#themeB"); if (b) b.innerHTML = ic(DB.prefs.theme === "dark" ? "moon" : "sun", 19); };
function ocrChips() { const t = $("#topOcr"); if (t) { t.className = "badge " + ocrClass(); $("span", t).textContent = ocrLabel(); } const s = $("#sideOcr"); if (s) s.textContent = ocrLabel(); }

function route() {
  pageCleanup && pageCleanup(); pageCleanup = null; $$(".menu").forEach(m => m.remove());
  const h = location.hash || "#/dashboard", [, page, arg] = h.match(/^#\/([^/]*)\/?(.*)$/) || [, "dashboard", ""];
  if (page === "exam") { shellReady = false; $("#root").innerHTML = ""; pageCleanup = renderExam($("#root"), arg); return; }
  if (!shellReady || !$("#view")) buildShell();
  const known = TITLES[page] ? page : "dashboard"; $("#ptitle").textContent = TITLES[known];
  $$(".nav").forEach(n => n.classList.toggle("on", n.dataset.h === NAV_OF[known])); const v = $("#view"); v.innerHTML = ""; window.scrollTo(0, 0);
  ({ dashboard: () => renderDashboard(v), tests: () => renderLibrary(v), create: () => renderCreate(v), edit: () => renderCreate(v, arg), results: () => renderAttempts(v), result: () => renderResult(v, arg), settings: () => renderSettings(v), start: () => renderStart(v, arg) })[known]();
}
applyTheme(); window.addEventListener("hashchange", route); route(); loadOcr().then(ocrChips);
