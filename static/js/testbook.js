/* ==========================================================================
   Testbook-style full-screen exam + instructions screens.
   Overrides renderStart() and renderExam() from exam.js (load AFTER exam.js).
   ========================================================================== */
(function () {
  const css = `
.tb{position:fixed;inset:0;display:flex;flex-direction:column;background:#fff;color:#212529;font-family:Arial,"Noto Sans Devanagari","Mangal","Nirmala UI",sans-serif;z-index:50;font-size:18px}
.tb *{box-sizing:border-box}
.tb button{font-family:inherit}
.tb-top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:74px;padding:0 24px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.14);position:relative;z-index:3;gap:16px}
.tb-brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:26px;color:#0c8fb0;letter-spacing:-.5px}
.tb-brand .lg{width:34px;height:34px;border-radius:9px;background:#0c8fb0;display:grid;place-items:center;color:#fff}
.tb-title{font-size:19px;color:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tb-timer{display:flex;align-items:center;gap:8px;background:#f3f4f5;padding:10px 18px;border-radius:6px;font-size:23px}
.tb-timer b{margin-right:8px;font-weight:700}.tb-timer .d{background:#6b6f73;color:#fff;padding:3px 7px;border-radius:3px;font-weight:600;min-width:38px;text-align:center}
.tb-timer.low .d{background:#c0392b}.tb-timer i{font-style:normal;font-weight:700}
.tb-tr{display:flex;justify-content:flex-end;gap:10px;align-items:center}
.tb-fs{background:#fff;border:1px solid #2b8fd0;color:#1c6fb0;padding:11px 18px;border-radius:4px;font-size:17px;cursor:pointer}.tb-fs:hover{background:#eef7fd}
.tb-ibtn{background:#fff;border:1px solid #cfd6db;color:#455;border-radius:4px;width:44px;height:44px;cursor:pointer;display:grid;place-items:center}
.tb-sec{display:flex;align-items:center;gap:16px;min-height:64px;padding:10px 24px;background:#f6f7f8;border-bottom:1px solid #dcdfe2}
.tb-sec .lbl{font-size:17px;color:#333;letter-spacing:.4px}.tb-sec .sep{width:1px;height:26px;background:#cfd3d6}
.tb-sec .tabs{display:flex;gap:10px;overflow:auto}.tb-sec .tabs button{background:#e4e8ea;color:#355;border:0;padding:9px 44px;border-radius:3px;font-size:19px;cursor:pointer;white-space:nowrap}
.tb-sec .tabs button.on{background:#17657f;color:#fff}
.tb-body{flex:1;display:flex;min-height:0}
.tb-main{flex:1;display:flex;flex-direction:column;min-width:0;position:relative}
.tb-qh{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 24px;border-bottom:1px solid #e3e5e7;flex-wrap:wrap;min-height:78px}
.tb-qh .qn{font-size:20px;font-weight:700}.tb-qh .meta{display:flex;align-items:center;gap:26px;flex-wrap:wrap}
.tb-qh .m{display:flex;flex-direction:column;gap:3px;font-size:15.5px;color:#333}.tb-qh .m .row2{display:flex;gap:7px;align-items:center}
.tb-pill{color:#fff;font-weight:700;padding:3px 15px;border-radius:12px;font-size:15px}.tb-pill.g{background:#27ae60}.tb-pill.r{background:#c0392b}
.tb-qh .tsz button{border:1px solid #cfd6db;background:#fff;border-radius:4px;padding:3px 9px;font-size:14px;cursor:pointer}
.tb-rep{color:#17657f;background:none;border:0;cursor:pointer;font-size:16px;display:flex;gap:6px;align-items:center}
.tb-q{flex:1;overflow:auto;padding:22px 24px;font-size:calc(22px*var(--qfs,1));line-height:1.55}
.tb-q .pass{font-size:calc(19px*var(--qfs,1));background:#f7f9fa;border-left:4px solid #17657f;padding:12px 16px;margin-bottom:18px;white-space:pre-wrap}
.tb-q .qt{white-space:pre-wrap;margin-bottom:30px}
.tb-opt{display:flex;align-items:flex-start;gap:16px;margin-bottom:26px;cursor:pointer;padding:2px 0}
.tb-opt .rad{width:22px;height:22px;border:2px solid #6d7378;border-radius:50%;flex:none;margin-top:5px;display:grid;place-items:center}
.tb-opt.sel .rad{border-color:#17657f}.tb-opt.sel .rad::after{content:"";width:12px;height:12px;border-radius:50%;background:#17657f}.tb-opt .tx{white-space:pre-wrap}
.tb-opt:hover .rad{border-color:#17657f}
.tb-foot{display:flex;gap:10px;align-items:center;padding:13px 24px;background:#f3f4f5;border-top:1px solid #dcdfe2}
.tb-btn{border:0;border-radius:3px;padding:12px 20px;font-size:18px;cursor:pointer}.tb-btn.light{background:#b3d6ee;color:#1d3f5e}.tb-btn.light:hover{background:#9fcae8}
.tb-btn.cyan{background:#1fb5d4;color:#fff}.tb-btn.cyan:hover{background:#10a2c1}.tb-btn:disabled{opacity:.45;cursor:not-allowed}.tb-grow{flex:1}
.tb-handle{position:absolute;right:0;top:50%;transform:translateY(-50%);width:24px;height:76px;background:#2b2f33;color:#fff;border:0;border-radius:5px 0 0 5px;cursor:pointer;display:grid;place-items:center;z-index:4}
.tb-pal{width:min(30vw,430px);background:#d9ecf7;display:flex;flex-direction:column;min-height:0}.tb-body.collapsed .tb-pal{display:none}
.tb-who{display:flex;align-items:center;gap:14px;padding:14px 20px 4px;font-size:20px}.tb-av{width:46px;height:46px;border-radius:50%;background:#1fb5d4;color:#fff;display:grid;place-items:center;flex:none}
.tb-leg{display:grid;grid-template-columns:repeat(3,auto);gap:10px 12px;padding:10px 20px 16px;font-size:15.5px;justify-content:start}.tb-leg div{display:flex;gap:7px;align-items:center}
.tp{display:inline-grid;place-items:center;width:32px;height:28px;border:1px solid #333;background:#fff;color:#000;font-size:14px;font-weight:400;flex:none}
.tp.ans{background:#27ae60;border-color:#27ae60;color:#fff;border-radius:16px 16px 3px 3px}
.tp.na{background:#c0392b;border-color:#c0392b;color:#fff;border-radius:3px 3px 16px 16px}
.tp.mr,.tp.amr{background:#9b59b6;border-color:#9b59b6;color:#fff;border-radius:99px;position:relative}
.tp.amr::after{content:"";position:absolute;right:-2px;top:-5px;width:11px;height:6px;border-left:3px solid #27ae60;border-bottom:3px solid #27ae60;transform:rotate(-45deg)}
.tb-secbar{background:#b8d9ec;padding:12px 20px;font-weight:700;font-size:19px;letter-spacing:.2px}
.tb-grid{flex:1;overflow:auto;padding:22px 20px;display:grid;grid-template-columns:repeat(5,1fr);gap:20px 16px;align-content:start}
.tb-grid .tp{width:100%;height:38px;font-size:19px;cursor:pointer}.tb-grid .tp.cur.nv,.tb-grid .tp.cur{border-radius:99px}.tb-grid .tp.cur.nv{border:2px solid #222}.tb-grid .tp.cur:not(.nv){box-shadow:0 0 0 3px #17657f}
.tb-pbot{padding:14px 18px 16px;border-top:1px solid #bcd9ea;display:flex;flex-direction:column;gap:12px}.tb-pbot .two{display:flex;gap:12px}.tb-pbot .two .tb-btn{flex:1;padding:12px 6px;font-size:17px}.tb-pbot .tb-btn.cyan{padding:15px;font-size:20px}
.tb-guard{position:fixed;inset:0;background:rgba(10,20,30,.92);z-index:120;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:#fff;text-align:center;padding:20px}
.tb-guard h2{margin:0;font-size:28px}.tb-guard p{margin:0;max-width:520px;opacity:.85;font-size:18px}
/* instructions pages */
.tb-ins{display:flex;flex:1;min-height:0}.tb-doc{flex:1;overflow:auto;padding:20px 28px 40px;line-height:1.6;color:#222}
.tb-doc h2{font-size:25px;margin:6px 0 14px}.tb-doc h3{font-size:20px;margin:22px 0 8px}.tb-doc ol{padding-left:36px;margin:8px 0}.tb-doc li{margin:10px 0}.tb-doc ol ol{list-style:decimal}
.tb-doc .lg{display:flex;align-items:center;gap:10px;margin:14px 0 14px 48px}.tb-doc .tp{width:38px;height:30px}
.tb-doc table{border-collapse:collapse;margin:8px 0}.tb-doc td,.tb-doc th{border:1px solid #cfd6db;padding:8px 18px;text-align:left}.tb-doc th{background:#f1f5f7}
.tb-side{width:270px;background:#e6f4fa;padding:26px 20px;display:flex;flex-direction:column;align-items:center;gap:12px;border-left:1px solid #d3e6ef}
.tb-side .big{width:92px;height:92px;border-radius:50%;background:#1fb5d4;color:#fff;display:grid;place-items:center}
.tb-side input{width:100%;padding:11px 12px;border:1px solid #9cc6dc;border-radius:4px;font-size:17px;text-align:center;background:#fff;color:#111}
.tb-bar{display:flex;align-items:center;justify-content:space-between;padding:14px 26px;border-top:1px solid #dcdfe2;background:#fff;min-height:76px;gap:12px;flex-wrap:wrap}.tb-bar a,.tb-bar .lnk{color:#1c8dc4;font-size:19px;text-decoration:none;cursor:pointer;background:none;border:0}
.tb-chk{display:flex;gap:12px;align-items:flex-start;font-size:17px;margin:20px 0}.tb-chk input{width:20px;height:20px;margin-top:3px}
@media(max-width:900px){.tb-pal{position:absolute;right:0;top:0;bottom:0;width:min(86vw,380px);z-index:6;box-shadow:-8px 0 24px rgba(0,0,0,.3)}.tb-top{grid-template-columns:1fr auto}.tb-title{display:none}.tb-side{display:none}.tb-timer{font-size:17px;padding:6px 10px}}
`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();

const TB_LEG = [["nv", "You have not visited the question yet."], ["na", "You have not answered the question."], ["ans", "You have answered the question."], ["mr", "You have NOT answered the question, but have marked the question for review."], ["amr", "You have answered the question, but marked it for review."]];
function tbGeneralHTML() {
  return `<h2>General Instructions:</h2><ol>
  <li>The clock will be set at the server. The countdown timer at the top of the screen will display the remaining time available for you to complete the examination. When the timer reaches zero, the examination will end by itself. You need not terminate the examination or submit your paper.</li>
  <li>The Question Palette displayed on the right side of the screen will show the status of each question using one of the following symbols:</li></ol>
  ${TB_LEG.map(([c, t]) => `<div class="lg"><span class="tp ${c}"></span><span>${t}</span></div>`).join("")}
  <p>The <b>Mark For Review</b> status for a question simply indicates that you would like to look at that question again. If a question is answered, but marked for review, then the answer will be considered for evaluation unless the status is modified by the candidate.</p>
  <h3>Navigating to a Question :</h3><ol start="3"><li>To answer a question, do the following:
   <ol><li>Click on the question number in the Question Palette at the right of your screen to go to that numbered question directly. Note that using this option does NOT save your answer to the current question.</li>
   <li>Click on <b>Save &amp; Next</b> to save your answer for the current question and then go to the next question.</li>
   <li>Click on <b>Mark for Review &amp; Next</b> to save your answer for the current question and also mark it for review, and then go to the next question.</li></ol></li></ol>
  <p>Note that your answer for the current question will not be saved, if you navigate to another question directly by clicking on a question number without saving the answer to the previous question.</p>
  <p>You can view all the questions by clicking on the <b>Question Paper</b> button. This feature is provided so that you can see the entire question paper at a glance.</p>`;
}
function tbOtherHTML(t, s) {
  const lines = (s.instructions || "").split("\n").map(x => x.trim()).filter(Boolean), secs = sectionTable(t.questions, s);
  return `<h2>Other Important Instructions</h2><table><tr><th>Test</th><td>${esc(t.title)}</td></tr><tr><th>Duration</th><td>${s.duration} minutes</td></tr><tr><th>Total questions</th><td>${t.questions.length}</td></tr><tr><th>Maximum marks</th><td>${num(t.questions.length * s.correct)}</td></tr></table>
  <h3>Marking scheme</h3><table><tr><th>Section</th><th>Questions</th><th>Correct</th><th>Wrong</th></tr>${secs.map(x => `<tr><td>${esc(x.name)}</td><td>${x.n}</td><td style="color:#27ae60">+${s.correct}</td><td style="color:#c0392b">&minus;${s.negative}</td></tr>`).join("")}</table>
  <h3>Please note</h3><ol>${lines.map(l => `<li>${esc(l)}</li>`).join("")}<li>Do not refresh the page, press Back or close the window during the test. Leaving full screen or switching tabs is recorded.</li></ol>`;
}
const tbUserIcon = (n = 26) => ic("user", n);

/* ---------------- instructions (2 pages) ---------------- */
function renderStart(view, id) {
  const t = getTest(id); if (!t) { location.hash = "#/tests"; return; }
  shellReady = false; const root = $("#root"), s = t.settings, running = DB.attempts.find(a => a.testId === id && a.status === "running"); let page = 1;
  const draw = () => {
    const name = $("#tbName") ? $("#tbName").value : DB.prefs.candidate;
    root.innerHTML = `<div class="tb"><div class="tb-top" style="display:flex;gap:28px"><div class="tb-brand"><span class="lg">${ic("check", 20)}</span>ExamForge</div><div class="tb-title">${esc(t.title)}</div></div>
      <div class="tb-ins"><div class="tb-doc">${running ? `<div style="background:#fff3cd;border:1px solid #ffe08a;padding:10px 14px;border-radius:4px;margin-bottom:14px">You have an unfinished attempt of this test. <a href="#/exam/${running.id}" style="font-weight:700">Resume it</a></div>` : ""}
        ${page === 1 ? tbGeneralHTML() : tbOtherHTML(t, s) + `<label class="tb-chk"><input type="checkbox" id="tbAgree"><span>I have read and understood all the instructions. I confirm that I will not use any unfair means during this test and that I am responsible for my own answers.</span></label>`}</div>
        <aside class="tb-side"><div class="big">${tbUserIcon(48)}</div><b>Candidate</b><input id="tbName" placeholder="Enter your name" value="${esc(name || "")}"></aside></div>
      <div class="tb-bar">${page === 1 ? `<a href="#/tests">&larr; Back to tests</a><button class="tb-btn light" id="tbNext">Next</button>` : `<button class="lnk" id="tbPrev">&larr; Previous</button><button class="tb-btn cyan" id="tbGo" disabled>I am ready to begin</button>`}</div></div>`;
    const upd = () => { const g = $("#tbGo"); if (g) g.disabled = !($("#tbName").value.trim() && $("#tbAgree").checked); };
    if ($("#tbNext")) $("#tbNext").onclick = () => { page = 2; draw(); }; if ($("#tbPrev")) $("#tbPrev").onclick = () => { page = 1; draw(); };
    $("#tbName").oninput = upd; if ($("#tbAgree")) $("#tbAgree").onchange = upd; upd();
    if ($("#tbGo")) $("#tbGo").onclick = () => { const n = $("#tbName").value.trim(); DB.prefs.candidate = n; const att = startAttempt(t, n); try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => { }); } catch (e) { } location.hash = "#/exam/" + att.id; };
  };
  draw();
}

/* ---------------- exam ---------------- */
function renderExam(root, id) {
  const att = getAttempt(id); if (!att) { location.hash = "#/dashboard"; return () => { }; }
  if (att.status === "done") { location.hash = "#/result/" + id; return () => { }; }
  att.reports = att.reports || {}; att.fsExits = att.fsExits || 0;
  let qStart = Date.now(), timer = null, warned = {}, closing = false, pend, collapsed = innerWidth < 900, guardShown = false;
  root.innerHTML = `<div class="tb" id="tb"><div class="tb-top"><div class="tb-title">${esc(att.title)}</div>
    <div class="tb-timer" id="tbTimer"><b>Time Left</b><span class="d" id="tH">00</span><i>:</i><span class="d" id="tM">00</span><i>:</i><span class="d" id="tS">00</span></div>
    <div class="tb-tr"><button class="tb-ibtn" id="tbCalc" title="Calculator">${ic("calc", 20)}</button><button class="tb-fs" id="tbFs">Switch Full Screen</button></div></div>
    <div class="tb-sec"><span class="lbl">SECTIONS</span><span class="sep"></span><div class="tabs" id="tbSecs"></div></div>
    <div class="tb-body" id="tbBody"><div class="tb-main"><div class="tb-qh" id="tbQh"></div><div class="tb-q" id="tbQ"></div><div class="tb-foot" id="tbFoot"></div><button class="tb-handle" id="tbHandle"></button></div><aside class="tb-pal" id="tbPal"></aside></div></div>`;
  const tb = $("#tb"); tb.style.setProperty("--qfs", att.fs || 1);
  const Q = () => att.questions[att.order[att.cur]];
  const flush = () => { const q = Q(); att.times[q.id] = (att.times[q.id] || 0) + (Date.now() - qStart); qStart = Date.now(); };
  const state = x => { const a = att.resp[x.id] != null, m = att.marked[x.id]; return a && m ? "amr" : m ? "mr" : a ? "ans" : att.visited[x.id] ? "na" : "nv"; };
  const commit = () => { const q = Q(); if (pend !== undefined) { pend === null ? delete att.resp[q.id] : att.resp[q.id] = pend; } pend = undefined; att.visited[q.id] = true; };
  const jump = i => { i = Math.max(0, Math.min(att.order.length - 1, i)); flush(); att.visited[Q().id] = true; att.cur = i; pend = undefined; persist(); draw(); };
  const advance = () => att.cur < att.order.length - 1 ? jump(att.cur + 1) : (toast("This is the last question. Click Submit Test when you are done."), persist(), draw());
  const curSel = () => pend !== undefined ? pend : att.resp[Q().id];
  const all = () => att.order.map(i => att.questions[i]);

  function draw() {
    const q = Q(), sec = sectionOf(q), list = all(), secs = [...new Set(list.map(sectionOf))], keep = $("#tbQ").scrollTop, sel = curSel(), ord = att.optOrder[q.id];
    $("#tbSecs").innerHTML = secs.map(s => `<button class="${s === sec ? "on" : ""}" data-s="${esc(s)}">${esc(s)}</button>`).join("");
    $$("#tbSecs button").forEach(b => b.onclick = () => jump(list.findIndex(x => sectionOf(x) === b.dataset.s)));
    $("#tbQh").innerHTML = `<div class="qn">Question No. ${att.cur + 1}</div><div class="meta"><div class="m">Marks<div class="row2"><span class="tb-pill g">+${att.settings.correct}</span><span class="tb-pill r">-${att.settings.negative}</span></div></div>
      <div class="m">Time<b id="qtime" style="font-weight:400;font-size:17px">00:00</b></div><div class="m tsz">Text size<div class="row2"><button id="fm">A&minus;</button><button id="fp">A+</button></div></div><button class="tb-rep" id="tbRep">${ic("alert", 18)} Report</button></div>`;
    $("#tbQ").innerHTML = `${q.passage ? `<div class="pass">${esc(q.passage)}</div>` : ""}<div class="qt">${esc(q.text)}</div>` + ord.map(oi => `<div class="tb-opt ${sel === oi ? "sel" : ""}" data-k="${oi}"><span class="rad"></span><span class="tx">${esc(q.options[oi])}</span></div>`).join("");
    $("#tbQ").scrollTop = keep; $$("#tbQ .tb-opt").forEach(o => o.onclick = () => { pend = +o.dataset.k; draw(); });
    $("#tbFoot").innerHTML = `<button class="tb-btn light" id="bMr">Mark for Review &amp; Next</button><button class="tb-btn light" id="bClr">Clear Response</button><span class="tb-grow"></span><button class="tb-btn cyan" id="bSave">Save &amp; Next</button>`;
    $("#bSave").onclick = () => { commit(); delete att.marked[q.id]; persist(); advance(); }; $("#bMr").onclick = () => { commit(); att.marked[q.id] = true; persist(); advance(); };
    $("#bClr").onclick = () => { pend = undefined; delete att.resp[q.id]; persist(); draw(); };
    $("#fm").onclick = () => fs(-.1); $("#fp").onclick = () => fs(.1); $("#tbRep").onclick = reportModal;
    const cnt = { ans: 0, na: 0, nv: 0, mr: 0, amr: 0 }; list.forEach(x => cnt[state(x)]++);
    $("#tbPal").innerHTML = `<div class="tb-who"><span class="tb-av">${tbUserIcon(26)}</span><span>${esc(att.candidate)}</span></div>
      <div class="tb-leg"><div><span class="tp ans">${cnt.ans}</span>Answered</div><div><span class="tp mr">${cnt.mr}</span>Marked</div><div><span class="tp nv">${cnt.nv}</span>Not Visited</div><div style="grid-column:1/3"><span class="tp amr">${cnt.amr}</span>Marked and answered</div><div><span class="tp na">${cnt.na}</span>Not Answered</div></div>
      <div class="tb-secbar">SECTION : ${esc(sec)}</div><div class="tb-grid">${list.map((x, i) => ({ x, i })).filter(o => sectionOf(o.x) === sec).map(o => `<button class="tp ${state(o.x)} ${o.i === att.cur ? "cur" : ""}" data-i="${o.i}">${o.i + 1}</button>`).join("")}</div>
      <div class="tb-pbot"><div class="two"><button class="tb-btn light" id="bPaper">Question Paper</button><button class="tb-btn light" id="bIns">Instructions</button></div><button class="tb-btn cyan" id="bSub">Submit Test</button></div>`;
    $$("#tbPal .tb-grid .tp").forEach(b => b.onclick = () => jump(+b.dataset.i)); $("#bSub").onclick = confirmSubmit; $("#bPaper").onclick = paperModal; $("#bIns").onclick = insModal;
    $("#tbBody").classList.toggle("collapsed", collapsed); $("#tbHandle").innerHTML = ic(collapsed ? "left" : "right", 18); tickQ();
  }
  const fs = d => { att.fs = Math.max(.8, Math.min(1.7, num((att.fs || 1) + d))); tb.style.setProperty("--qfs", att.fs); DB.prefs.fontScale = att.fs; persist(); };
  const paperModal = () => { const list = all(); let last = ""; modal({ title: "Question Paper", size: "xl", body: list.map((q, i) => { const s = sectionOf(q), h = s !== last ? `<h3 style="margin:18px 0 8px;color:#17657f">${esc(s)}</h3>` : ""; last = s; return `${h}<div style="padding:12px 0;border-bottom:1px solid var(--line)"><b>Q${i + 1}.</b> ${q.passage ? `<div class="pass">${esc(q.passage)}</div>` : ""}<span style="white-space:pre-wrap">${esc(q.text)}</span>${q.options.map((o, k) => `<div style="margin:5px 0 0 22px;white-space:pre-wrap">${LET[k]}) ${esc(o)}</div>`).join("")}</div>`; }).join(""), actions: [{ label: "Close", cls: "pri" }] }); };
  const insModal = () => modal({ title: "Instructions", size: "xl", body: `<div class="tb-doc" style="padding:0;color:inherit">${tbGeneralHTML()}</div>`, actions: [{ label: "Close", cls: "pri" }] });
  const reportModal = () => { const q = Q(), b = document.createElement("div"); b.innerHTML = `<label class="f">What is wrong with this question?<select id="rr">${["Question text is incorrect", "Option(s) incorrect or missing", "Typing / spelling mistake", "Figure or image missing", "Other"].map(x => `<option>${x}</option>`).join("")}</select></label><label class="f" style="margin-top:12px">Details (optional)<textarea id="rd" rows="3"></textarea></label>`; modal({ title: "Report this question", body: b, actions: [{ label: "Cancel" }, { label: "Submit report", cls: "pri", onClick: bg => { att.reports[q.id] = { reason: $("#rr", bg).value, note: $("#rd", bg).value }; persist(); toast("Thanks - your report has been saved.", "ok"); } }] }); };
  function confirmSubmit() {
    commit(); flush(); persist(); const m = {}; all().forEach(q => { const k = sectionOf(q), r = m[k] = m[k] || { n: 0, ans: 0, na: 0, nv: 0, mr: 0 }, s = state(q); r.n++; if (s === "ans" || s === "amr") r.ans++; else if (s === "na") r.na++; else if (s === "nv") r.nv++; if (s === "mr" || s === "amr") r.mr++; });
    modal({ title: "Submit test?", size: "lg", body: `<p style="margin-top:0">Time left: <b>${fmtDur(Math.max(0, att.deadline - Date.now()))}</b>. After submitting you cannot change your answers.</p><table class="t"><thead><tr><th>Section</th><th>Questions</th><th>Answered</th><th>Not answered</th><th>Not visited</th><th>Marked</th></tr></thead><tbody>${Object.entries(m).map(([k, r]) => `<tr><td>${esc(k)}</td><td>${r.n}</td><td style="color:#27ae60"><b>${r.ans}</b></td><td style="color:#c0392b">${r.na}</td><td>${r.nv}</td><td style="color:#9b59b6">${r.mr}</td></tr>`).join("")}</tbody></table>`, actions: [{ label: "Go back to test" }, { label: "Yes, submit", cls: "pri", onClick: finalize }] });
  }
  function finalize() { if (closing) return; closing = true; commit(); flush(); att.status = "done"; att.end = Math.min(Date.now(), att.deadline + 1000); persist(); location.hash = "#/result/" + att.id; }
  const p2 = n => String(n).padStart(2, "0");
  function tickQ() { const e = $("#qtime"); if (e) e.textContent = fmtDur((att.times[Q().id] || 0) + (Date.now() - qStart)).replace(/^(\d+:\d\d)$/, "$1"); }
  function tick() {
    const left = Math.max(0, att.deadline - Date.now()), s = Math.floor(left / 1000); if (!$("#tH")) return;
    $("#tH").textContent = p2(Math.floor(s / 3600)); $("#tM").textContent = p2(Math.floor(s % 3600 / 60)); $("#tS").textContent = p2(s % 60); $("#tbTimer").classList.toggle("low", left < 300000); tickQ();
    [[300000, "5 minutes remaining"], [60000, "Only 1 minute left!"]].forEach(([t, m]) => { if (left < t && !warned[t] && left > 0) { warned[t] = 1; toast(m, "warn"); } });
    if (left <= 0) { clearInterval(timer); $$(".modal-bg").forEach(m => m.remove()); modal({ title: "Time is up", body: "<p style='margin:0'>Your test is being submitted automatically.</p>", dismiss: false, actions: [{ label: "View result", cls: "pri", onClick: finalize }] }); setTimeout(finalize, 2500); }
  }
  /* full-screen guard (like the real exam) */
  const guard = () => { if (guardShown || closing || !document.fullscreenEnabled || document.fullscreenElement || att.status !== "running") return; guardShown = true; const g = document.createElement("div"); g.className = "tb-guard"; g.innerHTML = `<h2>${ic("full", 34)} Full screen required</h2><p>This test must be taken in full screen. Click the button below to return to the test. Leaving full screen is recorded.</p><button class="tb-btn cyan" style="font-size:20px;padding:14px 34px">Return to full screen</button>`; $("button", g).onclick = () => { document.documentElement.requestFullscreen().catch(() => { }); g.remove(); guardShown = false; }; document.body.appendChild(g); };
  const fsChange = () => { if (!document.fullscreenElement && att.status === "running" && !closing) { att.fsExits++; persist(); guard(); } };
  $("#tbFs").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { });
  $("#tbCalc").onclick = openCalc; $("#tbHandle").onclick = () => { collapsed = !collapsed; $("#tbBody").classList.toggle("collapsed", collapsed); $("#tbHandle").innerHTML = ic(collapsed ? "left" : "right", 18); };
  const keyh = e => {
    if ($("#modal-root").children.length || $(".tb-guard") || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(), q = Q(), ord = att.optOrder[q.id];
    const li = "abcde".indexOf(k) >= 0 ? "abcde".indexOf(k) : /^[1-5]$/.test(k) ? +k - 1 : -1;
    if (li >= 0 && li < ord.length) { pend = ord[li]; draw(); } else if (k === "s") { commit(); delete att.marked[q.id]; persist(); advance(); } else if (k === "m") { commit(); att.marked[q.id] = true; persist(); advance(); } else if (k === "c") { pend = undefined; delete att.resp[q.id]; persist(); draw(); }
    else if (k === "arrowright" || k === "n") jump(att.cur + 1); else if (k === "arrowleft" || k === "p") jump(att.cur - 1); else if (k === "?") helpModal();
  };
  const vis = () => { if (document.hidden && att.status === "running") { att.tabSwitches++; persist(); toast("Tab switch detected (" + att.tabSwitches + "). This is recorded.", "warn"); } };
  const bu = e => { if (att.status === "running") { e.preventDefault(); e.returnValue = ""; } };
  document.addEventListener("keydown", keyh); document.addEventListener("visibilitychange", vis); window.addEventListener("beforeunload", bu); document.addEventListener("fullscreenchange", fsChange);
  draw(); tick(); timer = setInterval(tick, 500); setTimeout(guard, 900);
  return () => { clearInterval(timer); document.removeEventListener("keydown", keyh); document.removeEventListener("visibilitychange", vis); window.removeEventListener("beforeunload", bu); document.removeEventListener("fullscreenchange", fsChange); $$(".tb-guard").forEach(g => g.remove()); if (att.status === "running") { flush(); persist(); } if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
}