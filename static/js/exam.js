/* Instructions screen, live exam interface, calculator */
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function sectionTable(qs, s) { const m = {}; qs.forEach(q => { const k = sectionOf(q); m[k] = (m[k] || 0) + 1; }); return Object.entries(m).map(([k, n]) => ({ name: k, n, marks: num(n * s.correct) })); }

function renderStart(view, id) {
  const t = getTest(id); if (!t) { location.hash = "#/tests"; return; }
  const s = t.settings, secs = sectionTable(t.questions, s), running = DB.attempts.find(a => a.testId === id && a.status === "running");
  const lines = (s.instructions || "").split("\n").map(x => x.trim()).filter(Boolean);
  view.innerHTML = `<div class="pagehead"><div><h1>${esc(t.title)}</h1><p>${esc(t.category || "Computer based test")} · ${t.questions.length} questions · ${s.duration} minutes · ${num(t.questions.length * s.correct)} marks</p></div></div>
    ${running ? `<div class="alert info" style="margin-bottom:16px">${ic("info")}<div class="grow"><b>You have an unfinished attempt</b> started ${fmtDate(running.start)}.</div><a class="btn sm pri" href="#/exam/${running.id}">Resume</a></div>` : ""}
    <div class="instr"><div class="col" style="gap:16px"><div class="card"><h2 style="margin-bottom:6px">General instructions</h2><ol>${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ol></div>
      <div class="card"><h3 style="margin-bottom:12px">Marking scheme</h3><table class="t"><thead><tr><th>Section</th><th>Questions</th><th>Marks</th><th>Correct</th><th>Wrong</th></tr></thead><tbody>${secs.map(x => `<tr><td>${esc(x.name)}</td><td>${x.n}</td><td>${x.marks}</td><td style="color:var(--ok)">+${s.correct}</td><td style="color:var(--bad)">−${s.negative}</td></tr>`).join("")}</tbody></table></div>
      <div class="card"><h3 style="margin-bottom:12px">Question palette legend</h3><div class="grid g2" style="gap:10px"><div class="row"><span class="sw"></span> Not visited</div><div class="row"><span class="sw na"></span> Not answered</div><div class="row"><span class="sw ans"></span> Answered</div><div class="row"><span class="sw mr"></span> Marked for review</div><div class="row"><span class="sw amr"></span> Answered &amp; marked for review (will be evaluated)</div></div>
      <p class="mute sm" style="margin:14px 0 0">Shortcuts: <kbd>A</kbd>–<kbd>E</kbd> choose option · <kbd>S</kbd> save &amp; next · <kbd>M</kbd> mark &amp; next · <kbd>C</kbd> clear · <kbd>←</kbd> <kbd>→</kbd> navigate · <kbd>?</kbd> help</p></div></div>
    <div class="card" style="position:sticky;top:84px"><div class="row" style="gap:14px;margin-bottom:16px"><div class="avatar" id="av">?</div><div class="grow"><h3>Candidate</h3><span class="mute sm">Enter your name to begin</span></div></div>
      <label class="f">Full name<input id="cname" value="${esc(DB.prefs.candidate)}" placeholder="Your name"></label>
      <label class="chk" style="margin:16px 0;align-items:flex-start"><input type="checkbox" id="agree" style="margin-top:4px"><span class="sm">I have read and understood the instructions. I will not use unfair means during the test.</span></label>
      <button class="btn pri lg" id="go" style="width:100%;justify-content:center" disabled>${ic("play", 18)} Start test</button>
      <p class="mute xs center" style="margin:12px 0 0">The timer starts as soon as you click Start.</p></div></div>`;
  const upd = () => { const n = $("#cname").value.trim(); $("#av").textContent = (n[0] || "?").toUpperCase(); $("#go").disabled = !(n && $("#agree").checked); };
  $("#cname").oninput = upd; $("#agree").onchange = upd; upd();
  $("#go").onclick = () => { const n = $("#cname").value.trim(); DB.prefs.candidate = n; const att = startAttempt(t, n); location.hash = "#/exam/" + att.id; };
}
function startAttempt(t, name) {
  const qs = clone(t.questions); let order = qs.map((_, i) => i);
  if (t.settings.shuffleQ) { const groups = {}; order.forEach(i => (groups[sectionOf(qs[i])] = groups[sectionOf(qs[i])] || []).push(i)); order = Object.values(groups).flatMap(g => shuffle(g)); }
  const optOrder = {}; qs.forEach(q => { const idx = q.options.map((_, i) => i); optOrder[q.id] = t.settings.shuffleO ? shuffle(idx) : idx; });
  const now = Date.now(), att = { id: uid(), testId: t.id, title: t.title, candidate: name, start: now, deadline: now + t.settings.duration * 60000, end: null, status: "running", settings: clone(t.settings), questions: qs, key: t.key ? clone(t.key.answers) : {}, order, optOrder, cur: 0, resp: {}, marked: {}, visited: {}, times: {}, tabSwitches: 0, fs: DB.prefs.fontScale || 1 };
  DB.attempts.unshift(att); persist(); return att;
}

/* ---------- exam ---------- */
function renderExam(root, id) {
  const att = getAttempt(id); if (!att) { location.hash = "#/dashboard"; return () => { }; }
  if (att.status === "done") { location.hash = "#/result/" + id; return () => { }; }
  let qStart = Date.now(), timer = null, warned = {}, closing = false;
  root.innerHTML = `<div class="ex" id="ex"><div class="ex-head"><button class="btn icon" id="palT" style="display:none" title="Palette">${ic("menu")}</button><div class="logo" style="width:34px;height:34px">${ic("check", 19)}</div><div class="grow"><div class="tt">${esc(att.title)}</div><div class="xs" style="opacity:.75">${esc(att.candidate)}</div></div>
    <button class="btn sm" id="fsm" title="Smaller text">A−</button><button class="btn sm" id="fsp" title="Larger text">A+</button><button class="btn sm icon" id="calcB" title="Calculator">${ic("calc", 17)}</button><button class="btn sm icon" id="fsc" title="Full screen">${ic("full", 17)}</button><button class="btn sm icon" id="hlp" title="Shortcuts">?</button>
    <div class="timerbox" id="tbox"><small>TIME LEFT</small><b id="clock">--:--</b></div></div>
    <div class="ex-body"><div class="ex-main"><div class="ex-sec" id="secs"></div><div class="ex-qhead" id="qhead"></div><div class="ex-q" id="qarea"></div><div class="ex-foot" id="qfoot"></div></div><aside class="ex-pal" id="pal"></aside></div></div>`;
  const ex = $("#ex"); ex.style.setProperty("--qfs", att.fs);
  const Q = () => att.questions[att.order[att.cur]];
  const flush = () => { const q = Q(); att.times[q.id] = (att.times[q.id] || 0) + (Date.now() - qStart); qStart = Date.now(); };
  const jump = i => { i = Math.max(0, Math.min(att.order.length - 1, i)); flush(); att.cur = i; persist(); draw(); };
  const st = id => { const a = att.resp[id] != null, m = att.marked[id]; return a && m ? "amr" : m ? "mr" : a ? "ans" : att.visited[id] ? "na" : "nv"; };
  const next = () => att.cur < att.order.length - 1 ? jump(att.cur + 1) : (toast("This is the last question – submit when ready."), persist(), draw());
  function draw() {
    const q = Q(), sec = sectionOf(q); att.visited[q.id] = true;
    const all = att.order.map(i => att.questions[i]), secs = [...new Set(all.map(sectionOf))], keep = $("#qarea") ? $("#qarea").scrollTop : 0;
    $("#secs").innerHTML = secs.length > 1 ? secs.map(s => `<button class="${s === sec ? "on" : ""}" data-s="${esc(s)}">${esc(s)}</button>`).join("") : ""; $("#secs").style.display = secs.length > 1 ? "flex" : "none";
    $$("#secs button").forEach(b => b.onclick = () => { const i = all.findIndex(x => sectionOf(x) === b.dataset.s); jump(i); });
    $("#qhead").innerHTML = `<span class="badge pri" style="font-size:13px;padding:5px 12px">Question ${att.cur + 1} of ${all.length}</span>${secs.length > 1 ? `<span class="badge">${esc(sec)}</span>` : ""}<span class="grow"></span><span class="badge ok">+${att.settings.correct}</span><span class="badge bad">−${att.settings.negative}</span>${att.marked[q.id] ? `<span class="badge mr">${ic("flag", 12)} Marked</span>` : ""}`;
    $("#qarea").innerHTML = qHTML(q, { sel: att.resp[q.id], optOrder: att.optOrder[q.id] }); $("#qarea").scrollTop = keep;
    $$("#qarea .choice").forEach(c => c.onclick = () => { att.resp[q.id] = +c.dataset.k; persist(); draw(); });
    $("#qfoot").innerHTML = `<button class="btn" id="bPrev" ${att.cur ? "" : "disabled"}>${ic("left", 16)} Previous</button><button class="btn" id="bClr">Clear Response</button><span class="grow"></span><button class="btn mr" id="bMr">${ic("flag", 15)} Mark for Review &amp; Next</button><button class="btn ok" id="bSave">Save &amp; Next ${ic("right", 16)}</button>`;
    $("#bPrev").onclick = () => jump(att.cur - 1); $("#bClr").onclick = () => { delete att.resp[q.id]; persist(); draw(); };
    $("#bMr").onclick = () => { att.marked[q.id] = true; next(); }; $("#bSave").onclick = () => { delete att.marked[q.id]; next(); };
    const cnt = { ans: 0, na: 0, nv: 0, mr: 0, amr: 0 }; all.forEach(x => cnt[st(x.id)]++);
    const inSec = all.map((x, i) => ({ x, i })).filter(o => sectionOf(o.x) === sec);
    $("#pal").innerHTML = `<div class="cand"><div class="avatar">${esc((att.candidate[0] || "?").toUpperCase())}</div><div><b>${esc(att.candidate)}</b><div class="mute xs">${esc(att.title)}</div></div></div>
      <div class="legend"><div><span class="sw ans">${cnt.ans}</span> Answered</div><div><span class="sw na">${cnt.na}</span> Not answered</div><div><span class="sw">${cnt.nv}</span> Not visited</div><div><span class="sw mr">${cnt.mr}</span> Marked</div><div style="grid-column:1/-1"><span class="sw amr">${cnt.amr}</span> Answered &amp; marked for review</div></div>
      ${secs.length > 1 ? `<div class="b sm" style="padding:10px 16px 0">${esc(sec)}</div>` : ""}<div class="pal-grid">${inSec.map(o => `<button class="pb ${st(o.x.id)} ${o.i === att.cur ? "cur" : ""}" data-i="${o.i}">${o.i + 1}</button>`).join("")}</div>
      <div style="padding:14px 16px;border-top:1px solid var(--line)"><button class="btn pri lg" id="bSub" style="width:100%;justify-content:center">Submit test</button></div>`;
    $$("#pal .pb").forEach(b => b.onclick = () => { jump(+b.dataset.i); $("#pal").classList.remove("open"); }); $("#bSub").onclick = confirmSubmit;
  }
  function summaryRows() {
    const all = att.order.map(i => att.questions[i]), m = {};
    all.forEach(q => { const k = sectionOf(q), r = m[k] = m[k] || { n: 0, ans: 0, na: 0, nv: 0, mr: 0 }; r.n++; const s = st(q.id); if (s === "ans" || s === "amr") r.ans++; else if (s === "na") r.na++; else if (s === "nv") r.nv++; if (s === "mr" || s === "amr") r.mr++; });
    return Object.entries(m);
  }
  function confirmSubmit() {
    flush(); persist(); const rows = summaryRows(), left = Math.max(0, att.deadline - Date.now());
    modal({ title: "Submit test?", size: "lg", body: `<p style="margin-top:0">Time remaining <b>${fmtDur(left)}</b>. Once submitted you cannot change your answers.</p><table class="t"><thead><tr><th>Section</th><th>Questions</th><th>Answered</th><th>Not answered</th><th>Not visited</th><th>Marked</th></tr></thead><tbody>${rows.map(([k, r]) => `<tr><td>${esc(k)}</td><td>${r.n}</td><td style="color:var(--ok)"><b>${r.ans}</b></td><td style="color:var(--bad)">${r.na}</td><td>${r.nv}</td><td style="color:var(--mr)">${r.mr}</td></tr>`).join("")}</tbody></table>`, actions: [{ label: "Continue test" }, { label: "Yes, submit", cls: "pri", onClick: () => finalize() }] });
  }
  function finalize() { if (closing) return; closing = true; flush(); att.status = "done"; att.end = Math.min(Date.now(), att.deadline + 1000); persist(); location.hash = "#/result/" + att.id; }
  function tick() {
    const left = att.deadline - Date.now(), c = $("#clock"); if (!c) return; c.textContent = fmtDur(left); $("#tbox").classList.toggle("low", left < 300000);
    [[300000, "5 minutes remaining"], [60000, "Only 1 minute left!"]].forEach(([t, m]) => { if (left < t && !warned[t]) { warned[t] = 1; if (left > 0) toast(m, "warn"); } });
    if (left <= 0) { clearInterval(timer); $$(".modal-bg").forEach(m => m.remove()); modal({ title: "Time is up", body: "<p style='margin:0'>Your test is being submitted automatically.</p>", dismiss: false, actions: [{ label: "View result", cls: "pri", onClick: finalize }] }); setTimeout(finalize, 2500); }
  }
  const calcCtl = () => openCalc();
  $("#calcB").onclick = calcCtl; $("#hlp").onclick = helpModal; $("#fsc").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { });
  const fs = d => { att.fs = Math.max(.85, Math.min(1.6, num(att.fs + d))); ex.style.setProperty("--qfs", att.fs); DB.prefs.fontScale = att.fs; persist(); };
  $("#fsm").onclick = () => fs(-.1); $("#fsp").onclick = () => fs(.1);
  const palT = $("#palT"); if (innerWidth <= 900) { palT.style.display = ""; palT.onclick = () => $("#pal").classList.toggle("open"); }
  const keyh = e => {
    if ($("#modal-root").children.length || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(), q = Q(), ord = att.optOrder[q.id];
    const li = "abcde".indexOf(k) >= 0 ? "abcde".indexOf(k) : /^[1-5]$/.test(k) ? +k - 1 : -1;
    if (li >= 0 && li < ord.length) { att.resp[q.id] = ord[li]; persist(); draw(); } else if (k === "s") { delete att.marked[q.id]; next(); } else if (k === "m") { att.marked[q.id] = true; next(); } else if (k === "c") { delete att.resp[q.id]; persist(); draw(); }
    else if (k === "arrowright" || k === "n") jump(att.cur + 1); else if (k === "arrowleft" || k === "p") jump(att.cur - 1); else if (k === "?") helpModal();
  };
  const vis = () => { if (document.hidden && att.status === "running") { att.tabSwitches++; persist(); toast("Tab switch detected (" + att.tabSwitches + "). This is recorded.", "warn"); } };
  const bu = e => { if (att.status === "running") { e.preventDefault(); e.returnValue = ""; } };
  document.addEventListener("keydown", keyh); document.addEventListener("visibilitychange", vis); window.addEventListener("beforeunload", bu);
  draw(); tick(); timer = setInterval(tick, 500);
  return () => { clearInterval(timer); document.removeEventListener("keydown", keyh); document.removeEventListener("visibilitychange", vis); window.removeEventListener("beforeunload", bu); if (att.status === "running") { flush(); persist(); } if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
}
function helpModal() {
  modal({ title: "Keyboard shortcuts", body: `<table class="t"><tbody>${[["A – E  or  1 – 5", "Select option"], ["S", "Save & next"], ["M", "Mark for review & next"], ["C", "Clear response"], ["→  /  N", "Next question"], ["←  /  P", "Previous question"], ["?", "Show this help"]].map(([k, d]) => `<tr><td><kbd>${k}</kbd></td><td>${d}</td></tr>`).join("")}</tbody></table>`, actions: [{ label: "Close", cls: "pri" }] });
}
function openCalc() {
  let expr = "", shown = "0";
  const b = document.createElement("div"); b.innerHTML = `<div class="calc-screen"><small id="cx"></small><div id="cr">0</div></div><div class="calc">${["C", "⌫", "√", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "±", "0", ".", "="].map(k => `<button class="${/[÷×−+√]/.test(k) ? "op" : k === "=" ? "eq" : ""}" data-k="${k}">${k}</button>`).join("")}</div>`;
  const upd = () => { $("#cx", b).textContent = expr; $("#cr", b).textContent = shown; };
  const ev = s => { const js = s.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-"); if (!/^[0-9+\-*/.() ]+$/.test(js)) return NaN; try { return Function('"use strict";return(' + js + ")")(); } catch { return NaN; } };
  b.onclick = e => { const k = e.target.dataset.k; if (!k) return;
    if (k === "C") { expr = ""; shown = "0"; } else if (k === "⌫") { expr = expr.slice(0, -1); shown = expr || "0"; } else if (k === "=") { const r = ev(expr); shown = isNaN(r) ? "Error" : String(num(r)); expr = isNaN(r) ? "" : String(num(r)); }
    else if (k === "√") { const r = Math.sqrt(ev(expr)); shown = isNaN(r) ? "Error" : String(num(r)); expr = isNaN(r) ? "" : String(num(r)); } else if (k === "±") { if (expr) { expr = expr.startsWith("−") ? expr.slice(1) : "−" + expr; shown = expr; } } else { expr += k; shown = expr; } upd(); };
  modal({ title: "Calculator", body: b, size: "", actions: [] });
}
