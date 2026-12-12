/* ==========================================================================
   ExamForge KEY-AFTER-TEST pack  (load AFTER advanced.js, BEFORE main.js)
   - Creating a test no longer asks for (or shows) the answer key
   - When the test is finished, the result screen asks for the answer key:
     upload PDF / paste / manual grid -> verify -> evaluate
   ========================================================================== */
(function () {
  const st = document.createElement("style");
  st.textContent = ".opt-edit input[type=radio]{display:none}";
  document.head.appendChild(st);
})();

/* ---------- 1. wizard: Upload -> Review -> Publish (no answer-key step) ---------- */
STEP_DEFS.splice(2, 1);
drawKey = function (body, foot) { drawPublish(body, foot); };
const _kfDrawPublish = drawPublish;
drawPublish = function (body, foot) {
  _kfDrawPublish(body, foot); const b = $("#b4"); if (b) b.onclick = () => gotoStep(2);
  $$(".sm", body).forEach(e => { if (e.textContent.indexOf("No answer key yet") === 0) e.textContent = "Answer key will be asked after the test, so answers stay hidden"; });
  $$(".kpi", body).forEach(k => { const sp = $("span", k); if (sp && sp.textContent === "Keyed answers") { $("b", k).textContent = "After test"; sp.textContent = "Answer key"; } });
};
const _kfDrawReview = drawReview;
drawReview = function (body, foot) { _kfDrawReview(body, foot); const n = $("#n2"); if (n) n.innerHTML = "Next: Publish " + ic("right", 16); };
const _kfRenderCreate = renderCreate;
renderCreate = function (view, editId) { if (DB.draft && DB.draft.step === 4) DB.draft.step = 3; _kfRenderCreate(view, editId); };

/* never show answers while creating / reviewing */
const _kfHide = fn => function (...a) { const k = D && D.key; if (D) D.key = null; try { return fn.apply(this, a); } finally { if (D) D.key = k; } };
drawEditor = _kfHide(drawEditor); drawSide = _kfHide(drawSide); drawNav = _kfHide(drawNav);
const _kfDE = drawEditor;
drawEditor = function () { _kfDE(); const s = $("#rvEdit h3 span"); if (s) s.remove(); };

/* keep a private copy of the paper's "Solutions" section so it can be offered AFTER the test */
const _kfPublish = publish;
publish = function (start) {
  const id = D.id, raw = (D.paper && D.paper.rawText) || "", old = id ? getTest(id) : null; let hint = old && old.keyHint;
  const ms = [...raw.matchAll(/^\s*(answer\s*key|answers?|solutions?)\s*:?\s*$/gim)], last = ms[ms.length - 1];
  if (last && raw.length - last.index > 200) hint = raw.slice(last.index);
  _kfPublish(start);
  const t = id ? getTest(id) : DB.tests[0]; if (t) { if (hint) t.keyHint = hint; persist(); }
};

/* adding a key is only possible after the test */
const _kfEditTest = editTest;
editTest = function (id, step) {
  if (step === 3) {
    const done = DB.attempts.find(a => a.testId === id && a.status === "done");
    if (!done) { toast("The answer key can be added after you finish the test.", "warn"); return; }
    KEYEDIT = done.id; KP = null; if (location.hash === "#/result/" + done.id) route(); else location.hash = "#/result/" + done.id; return;
  }
  _kfEditTest(id, step);
};

/* ---------- 2. result screen: ask for the key after the test ---------- */
let KEYEDIT = null, KP = null;
const hasKeyFor = att => Object.keys(attemptKey(att)).length > 0;
const _kfRenderResult = renderResult;
renderResult = function (view, id) {
  const att = getAttempt(id);
  if (!att || att.status !== "done") return _kfRenderResult(view, id);
  if (!hasKeyFor(att) || KEYEDIT === id) return keyGate(view, att);
  _kfRenderResult(view, id);
  const row = $(".pagehead .row", view);
  if (row) { const b = document.createElement("button"); b.className = "btn"; b.innerHTML = ic("target", 16) + " Change answer key"; b.onclick = () => { KEYEDIT = id; KP = null; renderResult(view, id); }; row.prepend(b); }
};

function keyGate(view, att) {
  const test = getTest(att.testId), N = att.questions.length, hasOld = hasKeyFor(att);
  if (!KP || KP.id !== att.id) KP = { id: att.id, stage: hasOld && KEYEDIT === att.id ? "preview" : "upload", answers: hasOld && KEYEDIT === att.id ? clone(attemptKey(att)) : {}, rawText: "", parser: "", candidates: [], warnings: [], fileName: "", filter: "all" };
  const answered = att.questions.filter(q => att.resp[q.id] != null).length, marked = Object.keys(att.marked).length;
  const head = `<div class="pagehead"><div><h1>${KP.stage === "upload" ? "Test submitted" : "Verify the answer key"}</h1><p>${esc(att.title)} &middot; ${esc(att.candidate)} &middot; ${fmtDate(att.start)}</p></div></div>`;

  const applyKey = (d, name) => {
    KP.answers = {}; Object.entries(d.answers || {}).forEach(([k, v]) => { if (+k <= 9999) KP.answers[k] = v; });
    KP.rawText = d.rawText || ""; KP.parser = d.parser; KP.candidates = d.candidates || []; KP.warnings = [...(d.extractWarnings || []), ...(d.warnings || [])]; KP.fileName = name || KP.fileName; KP.stage = "preview"; draw();
    toast(`Detected ${Object.keys(KP.answers).length} answers - please verify`, "ok");
  };
  const reparse = async (text, parser, name) => { try { applyKey(await postJSON("/api/reparse", { kind: "answers", text, parser, total: N }), name); } catch (e) { toast(e.message, "err"); } };
  const upload = async (file, o) => {
    const box = $("#kgBox"), stop = runStages(box, "Reading answer key", ["Uploading file", "Extracting text - OCR if scanned", "Detecting key format", "Matching answers to questions"]);
    try { const fd = new FormData(); fd.append("file", file); fd.append("force_ocr", o.force ? "1" : "0"); fd.append("lang", o.lang); fd.append("total", N); const d = await api("/api/parse/answers", { method: "POST", body: fd }); stop(); applyKey(d, file.name); }
    catch (e) { stop(); toast(e.message, "err"); draw(); }
  };
  const pasteModal = () => { const b = document.createElement("div"); b.innerHTML = `<p class="mute sm" style="margin-top:0">Paste in any common format, e.g. <code>1-A 2-C 3-B</code> or one per line <code>1. (b)</code>.</p><textarea id="kgp" rows="9"></textarea>`; modal({ title: "Paste answer key", body: b, actions: [{ label: "Cancel" }, { label: "Detect answers", cls: "pri", onClick: bg => reparse($("#kgp", bg).value) }] }); };
  const rawModal2 = () => { const b = document.createElement("div"); b.innerHTML = `<p class="mute sm" style="margin-top:0">Text extracted from the key. Fix mistakes, then re-parse.</p><textarea id="kgr" rows="14" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px"></textarea>`; $("#kgr", b).value = KP.rawText; modal({ title: "Extracted text", size: "lg", body: b, actions: [{ label: "Close" }, { label: "Re-parse", cls: "pri", onClick: bg => reparse($("#kgr", bg).value, undefined, KP.fileName) }] }); };

  function draw() {
    if (KP.stage === "upload") {
      view.innerHTML = head + `<div class="grid g2"><div class="card center"><div style="width:74px;height:74px;border-radius:50%;background:var(--ok-soft);color:var(--ok);display:grid;place-items:center;margin:0 auto 12px">${ic("check", 36)}</div><h2>Your test has been submitted</h2><p class="mute">Your responses are saved. The answer key is added only now, after the test.</p>
        <div class="grid g2" style="gap:10px;margin-top:16px;text-align:left"><div class="card flat tight kpi"><div class="ico">${ic("check", 20)}</div><div><b>${answered}/${N}</b><span>Answered</span></div></div><div class="card flat tight kpi"><div class="ico">${ic("clock", 20)}</div><div><b>${fmtDur((att.end || Date.now()) - att.start)}</b><span>Time taken</span></div></div><div class="card flat tight kpi"><div class="ico">${ic("flag", 20)}</div><div><b>${marked}</b><span>Marked for review</span></div></div><div class="card flat tight kpi"><div class="ico">${ic("alert", 20)}</div><div><b>${att.tabSwitches || 0}</b><span>Tab switches</span></div></div></div>
        ${att.autoSubmit ? `<div class="alert bad" style="margin-top:14px;text-align:left">${ic("alert")}<div>${esc(att.autoSubmit)}</div></div>` : ""}</div>
        <div class="card" id="kgBox"><h2 style="margin-bottom:4px">Upload the answer key to see your result</h2><p class="mute" style="margin:0 0 16px">Works with <code>1.A</code> <code>1-B</code> <code>Q1 (c)</code> <code>1 (2)</code> <code>1.&#2325;</code>, solution lists and answer tables. You can verify and correct it before evaluation.</p>
        ${dropHTML("kgdz", "Drop the answer key PDF here", "text or scanned PDF")}<label class="chk" style="margin-top:12px"><input type="checkbox" id="kgforce"> Force OCR</label>
        <div class="col" style="margin-top:14px;gap:8px">${test && test.keyHint ? `<button class="btn" id="kgHint">${ic("book", 16)} Use the solutions printed in the question paper</button>` : ""}<button class="btn" id="kgPaste">${ic("file", 16)} Paste answers text</button><button class="btn" id="kgMan">${ic("edit", 16)} Enter answers manually (OMR grid)</button><button class="btn ghost" id="kgSkip">Skip &ndash; I'll add the key later</button></div></div></div>`;
      bindDrop("kgdz", f => upload(f, { force: $("#kgforce").checked, lang: DB.prefs.ocrLang }));
      $("#kgPaste").onclick = pasteModal; $("#kgMan").onclick = () => { KP.stage = "preview"; draw(); }; $("#kgSkip").onclick = () => { KP = null; KEYEDIT = null; location.hash = "#/tests"; };
      const h = $("#kgHint"); h && (h.onclick = () => reparse(test.keyHint, undefined, "question paper (solutions section)"));
      return;
    }
    const done = att.questions.filter(q => KP.answers[q.number]).length, bad = q => { const a = KP.answers[q.number]; return !a || LET.indexOf(a) >= Math.max(q.options.length, 2); };
    const extras = Object.keys(KP.answers).filter(n => !att.questions.some(q => String(q.number) === n)), list = att.questions.filter(q => KP.filter === "all" || bad(q));
    view.innerHTML = head + `<div class="card tight row" style="margin-bottom:16px"><div style="min-width:220px"><div class="row" style="justify-content:space-between"><b>${done} / ${N} answers set</b><span class="mute sm">${Math.round(done / (N || 1) * 100)}%</span></div><div class="progress" style="margin-top:6px"><i style="width:${done / (N || 1) * 100}%"></i></div></div>
      ${KP.candidates.length ? `<label class="row sm mute" style="gap:6px">Format <select id="kgFmt" style="width:auto;max-width:330px;padding:6px 28px 6px 10px">${KP.candidates.map(c => `<option value="${c.name}" ${c.name === KP.parser ? "selected" : ""}>${esc(c.label)} - ${c.count} found</option>`).join("")}</select></label>` : ""}
      ${KP.fileName ? `<span class="badge">${ic("file", 13)} ${esc(KP.fileName)}</span>` : ""}<span class="grow"></span><div class="seg" id="kgF"><button data-f="all">All</button><button data-f="bad">Missing / invalid</button></div>
      ${KP.rawText ? `<button class="btn sm" id="kgRaw">${ic("file", 15)} Raw text</button>` : ""}<button class="btn sm" id="kgPaste2">${ic("edit", 15)} Paste</button><button class="btn sm" id="kgRep">${ic("upload", 15)} Replace</button></div>
      ${KP.warnings.length ? `<div class="alert" style="margin-bottom:12px">${ic("alert")}<div>${KP.warnings.slice(0, 3).map(esc).join("<br>")}</div></div>` : ""}
      ${extras.length ? `<div class="alert bad" style="margin-bottom:12px">${ic("alert")}<div class="grow">${extras.length} answer(s) don't match any question: ${extras.slice(0, 10).join(", ")}</div><button class="btn sm" id="kgEx">Remove extras</button></div>` : ""}
      <div class="alert info" style="margin-bottom:14px">${ic("info")}<div>Click a bubble to set the correct answer; click again to clear. <b>Yellow rows</b> have no answer or one outside the options.</div></div>
      <div class="omr">${list.map(q => { const a = KP.answers[q.number], c = Math.min(5, Math.max(2, q.options.length || 4)); return `<div class="omr-row ${bad(q) ? "bad" : ""}"><span class="qn">${q.number}</span><div class="row" style="gap:6px;flex-wrap:nowrap">${[...LET].slice(0, c).map(l => `<button class="bub ${a === l ? "on" : ""}" data-n="${q.number}" data-l="${l}">${l}</button>`).join("")}</div><span class="grow mute xs" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(q.text)}">${esc(q.text.slice(0, 46))}</span></div>`; }).join("") || `<div class="empty grow">${ic("check", 36)}<p>Nothing missing.</p></div>`}</div>
      <div class="wizfoot"><div class="row"><button class="btn" id="kgBack">${ic("left", 16)} ${hasOld ? "Cancel" : "Back"}</button></div><div class="row"><span class="mute sm">${done < N ? ic("alert", 15) + " " + (N - done) + " without an answer" : ic("check", 15) + " Key complete"}</span><button class="btn pri" id="kgGo">${ic("check", 16)} Evaluate my test</button></div></div>`;
    $$("#kgF button").forEach(b => { b.classList.toggle("on", b.dataset.f === KP.filter); b.onclick = () => { KP.filter = b.dataset.f; draw(); }; });
    $$(".bub", view).forEach(b => b.onclick = () => { const n = b.dataset.n; KP.answers[n] === b.dataset.l ? delete KP.answers[n] : KP.answers[n] = b.dataset.l; const y = scrollY; draw(); scrollTo(0, y); });
    const f = $("#kgFmt"); f && (f.onchange = () => reparse(KP.rawText, f.value)); const r = $("#kgRaw"); r && (r.onclick = rawModal2);
    $("#kgPaste2").onclick = pasteModal; $("#kgRep").onclick = () => { KP.stage = "upload"; KP.answers = {}; draw(); }; const ex = $("#kgEx"); ex && (ex.onclick = () => { extras.forEach(n => delete KP.answers[n]); draw(); });
    $("#kgBack").onclick = () => { if (hasOld) { KEYEDIT = null; KP = null; renderResult(view, att.id); } else { KP.stage = "upload"; draw(); } };
    $("#kgGo").onclick = async () => {
      if (!Object.keys(KP.answers).length) return toast("The answer key is empty", "err");
      if (done < N && !(await confirmBox("Some answers are missing", `${N - done} question(s) have no answer and will not be scored. Continue?`, "Evaluate"))) return;
      const key = clone(KP.answers); att.key = clone(key); const t = getTest(att.testId);
      if (t) { t.key = { answers: clone(key), fileName: KP.fileName, parser: KP.parser }; t.updated = Date.now(); }
      DB.attempts.forEach(a => { if (a.testId === att.testId && a.questions.length === att.questions.length) a.key = clone(key); });
      KEYEDIT = null; KP = null; persist(); toast("Answer key saved - here is your result", "ok"); renderResult(view, att.id);
    };
  }
  draw();
}