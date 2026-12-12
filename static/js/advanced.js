/* ==========================================================================
   ExamForge ADVANCED pack  (load AFTER pages.js, BEFORE main.js)
   - Fixed 2-hour duration for every test
   - Strict full screen: leaving full screen auto-submits the test
   - Test cards with sections, attempts, score and live progress
   - "Sections" tool (split a paper into sections by question range)
   - Resume-or-new prompt when an old draft exists
   ========================================================================== */
const FIXED_MINUTES = 120;          /* constant test time = 2 hours */
const STRICT_FULLSCREEN = true;     /* leaving full screen => auto submit */

(function () {
  const css = `
.secl{display:flex;flex-direction:column;gap:7px;margin-top:2px}.secl .r{display:grid;grid-template-columns:minmax(0,1fr) auto 90px;gap:10px;align-items:center;font-size:13px}
.secl .r span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}.secl .r .progress{height:6px}
.tb-prog{margin-left:auto;display:flex;align-items:center;gap:10px;font-size:15px;color:#333;white-space:nowrap}.tb-prog .bar{width:150px;height:9px;background:#dfe3e6;border-radius:9px;overflow:hidden}.tb-prog .bar i{display:block;height:100%;background:#27ae60;transition:width .3s}
.tb-warnbox{background:#fdecea;border:1px solid #f1aeb5;color:#842029;padding:12px 16px;border-radius:4px;margin:18px 0;font-size:17px}
`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- constant duration ---------- */
(function enforce() { DB.tests.forEach(t => { t.settings.duration = FIXED_MINUTES; }); DB.prefs.duration = FIXED_MINUTES; persist(); })();
const _loadDemo = loadDemo;
loadDemo = function () { DB.tests.forEach(t => { t.settings.duration = FIXED_MINUTES; }); _loadDemo(); DB.tests.forEach(t => { t.settings.duration = FIXED_MINUTES; }); persist(); };
const _startAttempt = startAttempt;
startAttempt = function (t, name) { const att = _startAttempt(t, name); att.settings.duration = FIXED_MINUTES; att.deadline = att.start + FIXED_MINUTES * 60000; persist(); return att; };
const _publish = publish;
publish = function (start) { D.settings.duration = FIXED_MINUTES; _publish(start); };
const _drawPublish = drawPublish;
drawPublish = function (body, foot) {
  D.settings.duration = FIXED_MINUTES; _drawPublish(body, foot);
  const d = $("[data-s=duration]"); if (d) { d.value = FIXED_MINUTES; d.disabled = true; const l = d.closest("label"); if (l && l.firstChild) l.firstChild.textContent = "Duration (fixed: 2 hours)"; }
};
const _tbOther = tbOtherHTML;
tbOtherHTML = function (t, s) {
  return _tbOther(t, s) + (STRICT_FULLSCREEN ? `<div class="tb-warnbox"><b>Strict full-screen mode:</b> the test starts in full screen and the timer of <b>${FIXED_MINUTES / 60} hours</b> runs continuously. If you leave full screen at any time (Esc key, switching apps, etc.) your test will be <b>submitted automatically</b>.</div>` : "");
};

/* ---------- strict full screen + live progress inside the exam ---------- */
const _renderExam = renderExam;
renderExam = function (root, id) {
  const cleanup = _renderExam(root, id), att = getAttempt(id);
  if (!att || att.status !== "running") return cleanup;
  let submitted = false;
  const fb = $("#tbFs"); if (fb && STRICT_FULLSCREEN) { fb.textContent = "Full screen: ON"; fb.disabled = true; fb.style.cursor = "default"; fb.style.opacity = ".75"; }
  const secBar = $(".tb-sec"); if (secBar) secBar.insertAdjacentHTML("beforeend", `<div class="tb-prog"><span>Progress</span><div class="bar"><i id="tbPbar" style="width:0"></i></div><b id="tbPtxt">0/0</b></div>`);
  const decorate = () => {
    $$("#tbSecs button").forEach(b => { if (b.dataset.dec) return; const s = b.dataset.s, qs = att.questions.filter(q => sectionOf(q) === s), a = qs.filter(q => att.resp[q.id] != null).length; b.dataset.dec = 1; b.innerHTML = `${esc(s)} <small style="opacity:.8;font-size:13px">(${a}/${qs.length})</small>`; });
    const tot = att.questions.length, ans = att.questions.filter(q => att.resp[q.id] != null).length, bar = $("#tbPbar"); if (bar) { bar.style.width = (tot ? ans / tot * 100 : 0) + "%"; $("#tbPtxt").textContent = ans + "/" + tot + " answered"; }
  };
  const sb = $("#tbSecs"); const mo = sb ? new MutationObserver(decorate) : null; mo && mo.observe(sb, { childList: true }); decorate();
  const onFs = () => {
    if (!STRICT_FULLSCREEN || document.fullscreenElement || att.status !== "running" || submitted) return;
    submitted = true; cleanup(); att.status = "done"; att.end = Date.now(); att.autoSubmit = "You left full screen mode, so the test was submitted automatically."; persist(); location.hash = "#/result/" + att.id;
  };
  document.addEventListener("fullscreenchange", onFs);
  return () => { document.removeEventListener("fullscreenchange", onFs); mo && mo.disconnect(); cleanup(); };
};
const _renderResult = renderResult;
renderResult = function (view, id) {
  _renderResult(view, id); const a = getAttempt(id);
  if (a && a.autoSubmit && $(".pagehead", view)) $(".pagehead", view).insertAdjacentHTML("afterend", `<div class="alert bad" style="margin-bottom:16px">${ic("alert")}<div><b>Auto-submitted.</b> ${esc(a.autoSubmit)}</div></div>`);
};

/* ---------- progress helpers ---------- */
function tProg(t) {
  const at = DB.attempts.filter(a => a.testId === t.id), run = at.find(a => a.status === "running"), done = at.filter(a => a.status === "done").map(a => ({ a, e: evaluate(a) }));
  const scored = done.filter(x => x.e.nk < x.e.rows.length);
  return { run, done, scored, last: done[0], lastScored: scored[0], best: scored.length ? Math.max(...scored.map(x => x.e.pct)) : null };
}
const miniBar = p => `<div class="progress"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;
function secRows(t, P) {
  const secs = sectionTable(t.questions, t.settings);
  if (P.run) return secs.map(s => { const qs = P.run.questions.filter(q => sectionOf(q) === s.name), a = qs.filter(q => P.run.resp[q.id] != null).length; return `<div class="r"><span>${esc(s.name)}</span><span class="mute">${a}/${s.n} answered</span>${miniBar(s.n ? a / s.n * 100 : 0)}</div>`; }).join("");
  const L = P.lastScored;
  if (L) return secs.map(s => { const x = L.e.sections.find(z => z.name === s.name); return x ? `<div class="r"><span>${esc(s.name)}</span><span class="mute">${x.score}/${num(x.max)}</span>${miniBar(x.max ? Math.max(0, x.score / x.max * 100) : 0)}</div>` : ""; }).join("");
  return secs.map(s => `<div class="r"><span>${esc(s.name)}</span><span class="mute">${s.n} Q &middot; ${s.marks} marks</span>${miniBar(0)}</div>`).join("");
}
function statusOf(t) { const P = tProg(t); return P.run ? "run" : P.done.length ? "done" : "new"; }

/* ---------- advanced test library ---------- */
renderLibrary = function (view) {
  let q = "", sort = "new", flt = "all";
  view.innerHTML = `<div class="pagehead"><div><h1>My tests</h1><p>Sections, attempts, scores and live progress for every test.</p></div><div class="row"><button class="btn" id="imp">${ic("upload", 16)} Import</button><button class="btn" id="demoL">${ic("play", 16)} Demo test</button><a class="btn pri" href="#/create">${ic("plus", 16)} Create test</a></div></div>
    <div class="grid g4" id="libKpi" style="margin-bottom:16px"></div>
    <div class="row" style="margin-bottom:16px"><div style="position:relative;max-width:340px;flex:1"><input id="ls" placeholder="Search tests..." style="padding-left:36px"><span style="position:absolute;left:12px;top:10px;color:var(--mute)">${ic("search", 16)}</span></div>
      <div class="seg" id="lf">${[["all", "All"], ["new", "Not attempted"], ["run", "In progress"], ["done", "Completed"]].map(([k, l]) => `<button data-f="${k}">${l}</button>`).join("")}</div><span class="grow"></span>
      <select id="lsort" style="width:auto"><option value="new">Newest first</option><option value="name">Name A-Z</option><option value="qs">Most questions</option></select></div><div class="grid g2" id="lib"></div><input type="file" id="impF" accept=".json" hidden>`;
  const kpi = () => { const all = DB.tests.map(t => ({ t, s: statusOf(t), P: tProg(t) })), best = all.filter(x => x.P.best != null).map(x => x.P.best);
    $("#libKpi").innerHTML = [["library", DB.tests.length, "Total tests"], ["check", all.filter(x => x.s === "done").length, "Completed"], ["clock", all.filter(x => x.s === "run").length, "In progress"], ["award", best.length ? Math.round(best.reduce((a, b) => a + b, 0) / best.length) + "%" : "-", "Average best score"]].map(([i, v, l]) => `<div class="card tight kpi"><div class="ico">${ic(i, 21)}</div><div><b>${v}</b><span>${l}</span></div></div>`).join(""); };
  const draw = () => {
    kpi(); $$("#lf button").forEach(b => b.classList.toggle("on", b.dataset.f === flt));
    let list = DB.tests.filter(t => (t.title + " " + (t.category || "")).toLowerCase().includes(q.toLowerCase()) && (flt === "all" || statusOf(t) === flt));
    list = list.slice().sort((a, b) => sort === "name" ? a.title.localeCompare(b.title) : sort === "qs" ? b.questions.length - a.questions.length : b.updated - a.updated);
    $("#lib").innerHTML = list.map(t => {
      const P = tProg(t), has = t.key && Object.keys(t.key.answers).length, s = statusOf(t), N = t.questions.length; let pct = 0, line = "Not attempted yet";
      if (P.run) { const a = Object.keys(P.run.resp).length; pct = N ? a / N * 100 : 0; line = `${a} of ${N} answered &middot; ${fmtDur(Math.max(0, P.run.deadline - Date.now()))} left`; }
      else if (P.lastScored) { pct = P.lastScored.e.pct; line = `Last score <b>${P.lastScored.e.score}/${P.lastScored.e.max}</b> (${Math.round(pct)}%) &middot; best ${Math.round(P.best)}% &middot; ${P.done.length} attempt${P.done.length > 1 ? "s" : ""}`; }
      else if (P.done.length) { line = `${P.done.length} attempt(s) &middot; awaiting answer key`; }
      return `<div class="card col" style="gap:13px"><div class="row" style="flex-wrap:nowrap"><span class="badge pri">${esc(t.category || "Test")}</span><span class="badge ${s === "run" ? "warn" : s === "done" ? "ok" : ""}">${s === "run" ? "In progress" : s === "done" ? "Completed" : "Not attempted"}</span><span class="grow"></span><button class="btn icon ghost sm" data-m="${t.id}">${ic("more", 18)}</button></div>
      <div><h3>${esc(t.title)}</h3><p class="mute sm" style="margin:4px 0 0">${esc(t.description || "")}</p></div>
      <div class="row" style="gap:6px"><span class="badge">${ic("list", 12)} ${N} Q</span><span class="badge">${ic("clock", 12)} ${FIXED_MINUTES / 60} hours</span><span class="badge">${ic("award", 12)} ${num(N * t.settings.correct)} marks</span><span class="badge ${has ? "ok" : "warn"}">${has ? ic("check", 12) + " key" : ic("alert", 12) + " no key"}</span></div>
      <div><div class="row" style="justify-content:space-between;margin-bottom:6px"><b class="sm">${s === "run" ? "Progress" : s === "done" ? "Score" : "Status"}</b><span class="sm mute">${Math.round(pct)}%</span></div>${miniBar(pct)}<div class="sm mute" style="margin-top:7px">${line}</div></div>
      <div><div class="b sm" style="margin-bottom:6px">Sections (${secRows(t, P).split('class="r"').length - 1})</div><div class="secl">${secRows(t, P)}</div></div>
      <div class="row" style="margin-top:auto"><a class="btn pri grow" style="justify-content:center" href="#/${s === "run" ? "exam/" + P.run.id : "start/" + t.id}">${ic("play", 15)} ${s === "run" ? "Resume test" : s === "done" ? "Retake test" : "Start test"}</a>${P.done.length ? `<a class="btn" href="#/result/${P.done[0].a.id}">${ic("chart", 15)} Result</a>` : ""}<button class="btn" data-e="${t.id}">${ic("edit", 15)} Edit</button></div></div>`;
    }).join("") || `<div class="card empty" style="grid-column:1/-1">${ic("library", 44)}<p>${DB.tests.length ? "No tests in this view." : "You haven't created any tests yet."}</p>${DB.tests.length ? "" : `<a class="btn pri" href="#/create">${ic("plus", 16)} Create test</a>`}</div>`;
    $$("[data-e]").forEach(b => b.onclick = () => editTest(b.dataset.e, 2));
    $$("[data-m]").forEach(b => b.onclick = e => { e.stopPropagation(); const t = getTest(b.dataset.m); menu(b, [
      { label: "Edit questions", icon: "edit", onClick: () => editTest(t.id, 2) }, { label: "Add / edit answer key", icon: "target", onClick: () => editTest(t.id, 3) },
      { label: "Duplicate", icon: "copy", onClick: () => { const c = clone(t); c.id = uid(); c.title += " (copy)"; c.created = c.updated = Date.now(); DB.tests.unshift(c); persist(); draw(); toast("Duplicated", "ok"); } },
      { label: "Export as JSON", icon: "download", onClick: () => exportTest(t) },
      { label: "Delete", icon: "trash", danger: true, onClick: async () => { if (await confirmBox("Delete test?", `"${esc(t.title)}" will be removed. Past attempts stay in your results.`, "Delete", true)) { DB.tests = DB.tests.filter(x => x.id !== t.id); persist(); draw(); } } }]); });
  };
  $("#ls").oninput = e => { q = e.target.value; draw(); }; $("#lsort").onchange = e => { sort = e.target.value; draw(); }; $$("#lf button").forEach(b => b.onclick = () => { flt = b.dataset.f; draw(); });
  $("#demoL").onclick = loadDemo; $("#imp").onclick = () => $("#impF").click();
  $("#impF").onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (j.format !== "examforge-test") throw 0; const t = j.test; t.id = uid(); t.updated = Date.now(); t.settings.duration = FIXED_MINUTES; DB.tests.unshift(t); persist(); draw(); toast("Test imported", "ok"); } catch { toast("Not a valid ExamForge test file", "err"); } };
  draw();
};

/* ---------- dashboard: add "test progress" table ---------- */
const _renderDashboard = renderDashboard;
renderDashboard = function (view) {
  _renderDashboard(view); if (!DB.tests.length) return;
  view.insertAdjacentHTML("beforeend", `<div class="card" style="margin-top:16px;padding:0;overflow:auto"><div class="row" style="padding:16px 20px 6px"><h3 class="grow">Test progress &amp; scores</h3><a href="#/tests" class="sm">Open library</a></div><table class="t"><thead><tr><th>Test</th><th>Sections</th><th>Status</th><th style="min-width:170px">Progress</th><th>Best score</th><th></th></tr></thead><tbody>${DB.tests.map(t => {
    const P = tProg(t), s = statusOf(t), N = t.questions.length, pct = P.run ? Object.keys(P.run.resp).length / (N || 1) * 100 : P.lastScored ? P.lastScored.e.pct : 0, secs = sectionTable(t.questions, t.settings);
    return `<tr><td class="b">${esc(t.title)}</td><td>${secs.map(x => `<span class="badge" style="margin:2px">${esc(x.name)} &middot; ${x.n}</span>`).join("")}</td><td><span class="badge ${s === "run" ? "warn" : s === "done" ? "ok" : ""}">${s === "run" ? "In progress" : s === "done" ? "Completed" : "Not attempted"}</span></td><td>${miniBar(pct)}<span class="xs mute">${Math.round(pct)}%${P.run ? " answered" : ""}</span></td><td>${P.best != null ? Math.round(P.best) + "%" : "-"}</td><td><a class="btn sm pri" href="#/${s === "run" ? "exam/" + P.run.id : "start/" + t.id}">${s === "run" ? "Resume" : "Start"}</a></td></tr>`; }).join("")}</tbody></table></div>`);
};

/* ---------- Sections tool in the review step ---------- */
const _drawTop = drawTop;
drawTop = function () { _drawTop(); const t = $("#tools"); if (!t) return; const b = document.createElement("button"); b.className = "btn sm"; b.id = "secTool"; b.innerHTML = ic("layers", 15) + " Sections"; b.onclick = sectionsModal; t.before(b); };
function sectionsModal() {
  const rows = []; let cur = null;
  D.questions.forEach(q => { const s = (q.section || "").trim(); if (cur && cur.name === s && q.number === cur.to + 1) cur.to = q.number; else { cur = { name: s, from: q.number, to: q.number }; rows.push(cur); } });
  const body = document.createElement("div");
  const draw = () => {
    body.innerHTML = `<p class="mute sm" style="margin-top:0">Split the paper into sections like a real exam (e.g. <b>Reasoning 1-25</b>, <b>Maths 26-50</b>). Questions whose number falls in a range join that section and appear as tabs in the exam.</p>
      ${rows.map((r, i) => `<div class="row" style="flex-wrap:nowrap;margin-bottom:8px"><input data-i="${i}" data-k="name" value="${esc(r.name)}" placeholder="Section name" style="flex:2"><input data-i="${i}" data-k="from" type="number" value="${r.from}" style="flex:1" title="From question"><span>to</span><input data-i="${i}" data-k="to" type="number" value="${r.to}" style="flex:1" title="To question"><button class="btn sm icon danger ghost" data-del="${i}">${ic("x", 15)}</button></div>`).join("")}
      <div class="row" style="margin-top:12px"><button class="btn sm" id="secAdd">${ic("plus", 14)} Add section</button><span class="grow"></span><span class="sm mute">Auto split into</span><input id="secN" type="number" min="2" max="12" value="4" style="width:70px"><span class="sm mute">equal sections</span><button class="btn sm" id="secAuto">Split</button></div>`;
    $$("input[data-k]", body).forEach(i => i.oninput = () => { const r = rows[+i.dataset.i], k = i.dataset.k; r[k] = k === "name" ? i.value : (parseInt(i.value) || 0); });
    $$("[data-del]", body).forEach(b => b.onclick = () => { rows.splice(+b.dataset.del, 1); draw(); });
    $("#secAdd", body).onclick = () => { const last = rows[rows.length - 1]; rows.push({ name: "Section " + (rows.length + 1), from: last ? last.to + 1 : 1, to: last ? last.to + 10 : 10 }); draw(); };
    $("#secAuto", body).onclick = () => { const n = Math.max(2, Math.min(12, +$("#secN", body).value || 4)), nums = D.questions.map(q => q.number).sort((a, b) => a - b), per = Math.ceil(nums.length / n); rows.length = 0; for (let i = 0; i < n; i++) { const part = nums.slice(i * per, (i + 1) * per); if (part.length) rows.push({ name: "Section " + (i + 1), from: part[0], to: part[part.length - 1] }); } draw(); };
  };
  draw();
  modal({ title: "Define sections", size: "lg", body, actions: [{ label: "Cancel" }, { label: "Apply sections", cls: "pri", onClick: () => { pushUndo(); D.questions.forEach(q => { const r = rows.find(r => q.number >= Math.min(r.from, r.to) && q.number <= Math.max(r.from, r.to)); if (r) q.section = (r.name || "").trim(); }); refreshAll(); toast("Sections applied", "ok"); } }] });
}

/* ---------- ask: continue old draft or start a fresh test ---------- */
const _renderCreate = renderCreate;
renderCreate = function (view, editId) {
  if (!editId && DB.draft && DB.draft.questions && DB.draft.questions.length) {
    view.innerHTML = `<div class="card empty">${ic("file", 40)}<p>You have an unfinished draft.</p></div>`;
    const m = modal({ title: "Unfinished draft found", dismiss: false, body: `<p style="margin:0">You have an unfinished test draft${DB.draft.title ? ` <b>"${esc(DB.draft.title)}"</b>` : ""} with <b>${DB.draft.questions.length} questions</b>. What would you like to do?</p>`,
      actions: [{ label: "Start a new test", onClick: () => { DB.draft = null; persist(); _renderCreate(view); } }, { label: "Continue draft", cls: "pri", onClick: () => _renderCreate(view) }] });
    pageCleanup = () => m.close(); return;
  }
  _renderCreate(view, editId);
};