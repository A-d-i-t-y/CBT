/* Create / edit test wizard: Upload -> Review -> Answer key -> Publish */
const PDFURL = { paper: null };
let D = null, UNDO = [], navFilter = "all", navSearch = "", sideTab = "view", wizCleanup = null;
const STEP_DEFS = [["Upload", "Question paper PDF"], ["Review", "Verify & edit questions"], ["Answer Key", "Upload & verify"], ["Publish", "Settings & save"]];

function newDraft(test) {
  const p = DB.prefs;
  if (test) return { id: test.id, edit: true, step: 2, title: test.title, category: test.category || "", description: test.description || "", questions: clone(test.questions), key: test.key ? clone(test.key) : null, settings: clone(test.settings), paper: null, sel: 0, created: test.created };
  return { id: null, step: 1, title: "", category: "", description: "", questions: [], key: null, paper: null, sel: 0,
    settings: { duration: p.duration, correct: p.correct, negative: p.negative, shuffleQ: false, shuffleO: false, showAnswers: true, instructions: DEFAULT_INSTRUCTIONS } };
}
const saveDraft = () => { persistSoon(); };
const pushUndo = () => { UNDO.push(JSON.stringify({ q: D.questions, sel: D.sel, key: D.key ? D.key.answers : null })); if (UNDO.length > 30) UNDO.shift(); };
const blankQ = n => ({ id: uid(), number: n, text: "", options: ["", "", "", ""], section: "", passage: "" });
const keyObj = () => (D.key = D.key || { answers: {}, rawText: "", parser: "manual", candidates: [], warnings: [], fileName: "" });

function renderCreate(view, editId) {
  if (editId) { const t = getTest(editId); if (!t) { location.hash = "#/tests"; return; } if (!DB.draft || DB.draft.id !== editId) { DB.draft = newDraft(t); persist(); } }
  if (!DB.draft) DB.draft = newDraft();
  D = DB.draft; ensureIds(D.questions); UNDO = [];
  view.innerHTML = `<div class="pagehead"><div><h1>${D.edit ? "Edit test" : "Create a new test"}</h1><p>Turn any question-paper PDF into a full computer-based test – Hindi, English or mixed, text or scanned.</p></div>
    <button class="btn danger" id="wzDiscard">${ic("trash", 16)} ${D.edit ? "Discard changes" : "Start over"}</button></div>
    <div class="stepper" id="stepper"></div><div id="wizBody"></div><div class="wizfoot" id="wizFoot"></div>`;
  $("#wzDiscard").onclick = async () => { if (await confirmBox(D.edit ? "Discard changes?" : "Start over?", "Everything in this draft will be removed.", "Discard", true)) { const was = D.edit; DB.draft = null; persist(); if (was) location.hash = "#/tests"; else { location.hash = "#/create"; route(); } } };
  drawStep();
}
function gotoStep(n) { D.step = n; persist(); drawStep(); window.scrollTo(0, 0); }
function drawStep() {
  wizCleanup && wizCleanup(); wizCleanup = null;
  $("#stepper").innerHTML = STEP_DEFS.map((s, i) => `<div class="st ${D.step === i + 1 ? "on" : D.step > i + 1 ? "done" : ""}" data-s="${i + 1}"><span class="n">${D.step > i + 1 ? ic("check", 15) : i + 1}</span><div style="min-width:0"><b>${s[0]}</b><small>${s[1]}</small></div></div>`).join("");
  $$(".st.done", $("#stepper")).forEach(e => e.onclick = () => gotoStep(+e.dataset.s));
  const body = $("#wizBody"), foot = $("#wizFoot");
  ({ 1: drawUpload, 2: drawReview, 3: drawKey, 4: drawPublish })[D.step](body, foot);
}
const footer = (foot, left, right) => { foot.innerHTML = `<div class="row">${left}</div><div class="row">${right}</div>`; };

/* ---------- shared: dropzone + staged progress ---------- */
const dropHTML = (id, title, sub) => `<label class="drop" id="${id}"><input type="file" accept="application/pdf,.pdf" hidden><div class="big">${ic("upload", 30)}</div><h3>${title}</h3><p class="mute" style="margin:6px 0 0">${sub}</p></label>`;
function bindDrop(id, cb) {
  const d = $("#" + id), i = $("input", d); i.onchange = () => i.files[0] && cb(i.files[0]);
  d.ondragover = e => { e.preventDefault(); d.classList.add("over"); }; d.ondragleave = () => d.classList.remove("over");
  d.ondrop = e => { e.preventDefault(); d.classList.remove("over"); const f = e.dataTransfer.files[0]; f && (/pdf$/i.test(f.name) ? cb(f) : toast("Please drop a PDF file", "err")); };
}
function runStages(el, title, labels) {
  let i = 0; const draw = () => { el.innerHTML = `<div class="center" style="padding:26px 10px"><h3>${title}</h3><p class="mute sm" style="margin:6px 0 16px">Scanned pages take longer because OCR reads every page.</p><div class="stages">${labels.map((l, k) => `<div class="stage ${k < i ? "done" : k === i ? "on" : ""}"><span class="d">${k < i ? "✓" : ""}</span>${l}</div>`).join("")}</div></div>`; };
  draw(); const t = setInterval(() => { if (i < labels.length - 1) { i++; draw(); } }, 2300); return () => clearInterval(t);
}
const parserOptions = (info) => (info.candidates || []).map(c => `<option value="${c.name}" ${c.name === info.parser ? "selected" : ""}>${esc(c.label)} — ${c.valid !== undefined ? c.valid + "/" + c.questions + " valid" : c.count + " found"}</option>`).join("");

/* ---------- step 1: upload ---------- */
function drawUpload(body, foot) {
  const resume = D.questions.length ? `<div class="alert info" style="margin-bottom:16px">${ic("info")}<div class="grow"><b>This draft already has ${D.questions.length} questions.</b> Uploading a new PDF will replace them.</div><button class="btn sm pri" id="resume">Continue editing →</button></div>` : "";
  body.innerHTML = `${resume}<div class="grid g32"><div class="card" id="upBox">
    <div class="tabs"><button class="on" data-t="pdf">Upload PDF</button><button data-t="txt">Paste text</button></div>
    <div id="tabPdf">${dropHTML("dz", "Drop the question paper PDF here", "or click to browse · text & scanned PDFs · up to 60 MB")}
      <div class="row" style="margin-top:14px"><label class="f" style="width:230px">OCR language<select id="olang"><option value="hin+eng">Hindi + English</option><option value="eng">English only</option><option value="hin">Hindi only</option></select></label>
      <label class="chk" style="margin-top:20px"><input type="checkbox" id="oforce"> Force OCR on every page</label></div></div>
    <div id="tabTxt" class="hide"><textarea id="ptxt" rows="12" placeholder="Paste the question paper text here…&#10;&#10;1. Capital of India?&#10;(a) Mumbai (b) New Delhi (c) Kolkata (d) Chennai"></textarea><div class="row" style="margin-top:12px"><button class="btn pri" id="ptxtGo">${ic("bolt", 16)} Detect &amp; parse</button></div></div></div>
    <div class="col"><div class="card tight"><h3 class="row" style="margin-bottom:8px">${ic("eye")} OCR engine</h3><span class="badge ${ocrClass()}" id="ocrB">${ocrLabel()}</span>
      <p class="mute sm" style="margin:10px 0 0">OCR starts <b>automatically</b> for scanned or image-only pages. Hindi needs the <code>hin</code> language pack installed with Tesseract.</p></div>
    <div class="card tight"><h3 class="row" style="margin-bottom:8px">${ic("bolt")} Smart detection</h3><ul class="sm mute" style="margin:0;padding-left:18px;line-height:1.8"><li>Q1. · 1. · 1) · (1) · प्रश्न 1 · unnumbered</li><li>Options A) (A) a. (1) ① (क) – inline or stacked</li><li>Two-column layouts &amp; “Directions (13-17)” passages</li><li>Hindi + English mixed text</li></ul></div>
    <div class="card tight"><h3 style="margin-bottom:8px">No PDF handy?</h3><div class="row"><button class="btn sm" id="blank">${ic("plus", 15)} Start blank</button><button class="btn sm" id="demo">${ic("play", 15)} Load demo test</button></div></div></div></div>`;
  loadOcr().then(() => { const b = $("#ocrB"); if (b) { b.className = "badge " + ocrClass(); b.textContent = ocrLabel(); } });
  $("#olang").value = DB.prefs.ocrLang;
  $$(".tabs button", body).forEach(b => b.onclick = () => { $$(".tabs button", body).forEach(x => x.classList.toggle("on", x === b)); $("#tabPdf").classList.toggle("hide", b.dataset.t !== "pdf"); $("#tabTxt").classList.toggle("hide", b.dataset.t !== "txt"); });
  bindDrop("dz", f => uploadPaper(f, { force: $("#oforce").checked, lang: $("#olang").value }));
  $("#ptxtGo").onclick = async () => { const t = $("#ptxt").value.trim(); if (!t) return toast("Paste some text first", "err"); try { applyParsed(await postJSON("/api/reparse", { kind: "questions", text: t }), "Pasted text"); } catch (e) { toast(e.message, "err"); } };
  $("#blank").onclick = () => { D.questions = [blankQ(1)]; D.sel = 0; D.paper = null; gotoStep(2); };
  $("#demo").onclick = () => { const t = makeDemoTest(); D.title = t.title; D.questions = ensureIds(t.questions); D.key = t.key; D.paper = null; D.sel = 0; gotoStep(2); };
  const r = $("#resume"); r && (r.onclick = () => gotoStep(2));
  footer(foot, "", `<button class="btn pri" id="n1" ${D.questions.length ? "" : "disabled"}>Next: Review questions ${ic("right", 16)}</button>`); $("#n1").onclick = () => gotoStep(2);
}
function applyParsed(d, name) {
  D.paper = { ...d, fileName: name }; D.questions = ensureIds(d.questions || []); D.sel = 0; D.key = null;
  if (!D.title) D.title = name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
  if (!D.questions.length) { toast("No questions detected – you can switch format or edit the raw text in the next step.", "warn"); }
  gotoStep(2);
}
async function uploadPaper(file, o) {
  DB.prefs.ocrLang = o.lang; const box = $("#upBox"), stop = runStages(box, "Reading “" + file.name + "”", ["Uploading file", "Extracting text · OCR for scanned pages", "Detecting question format", "Parsing questions & options"]);
  try {
    const fd = new FormData(); fd.append("file", file); fd.append("force_ocr", o.force ? "1" : "0"); fd.append("lang", o.lang);
    const d = await api("/api/parse/questions", { method: "POST", body: fd }); stop();
    PDFURL.paper && URL.revokeObjectURL(PDFURL.paper); PDFURL.paper = URL.createObjectURL(file); applyParsed(d, file.name);
  } catch (e) { stop(); toast(e.message, "err"); drawStep(); }
}

/* ---------- step 2: review & edit ---------- */
function drawReview(body, foot) {
  if (!D.questions.length) D.questions = [blankQ(1)];
  D.sel = Math.min(D.sel, D.questions.length - 1);
  body.innerHTML = `<div class="card tight row" id="rvTop" style="margin-bottom:16px"></div>
    <div class="review"><aside class="card rv-nav"><div class="row" style="flex-wrap:nowrap"><div style="position:relative;flex:1"><input id="nvS" placeholder="Search questions…" style="padding-left:34px">
      <span style="position:absolute;left:10px;top:9px;color:var(--mute)">${ic("search", 16)}</span></div></div>
      <div class="seg" id="nvF"><button data-f="all">All</button><button data-f="bad">Needs attention</button></div><div class="qlist" id="qlist"></div></aside>
    <section class="card" id="rvEdit"></section><aside class="card rv-side" id="rvSide"></aside></div><datalist id="secs"></datalist>`;
  $("#nvS").value = navSearch; $("#nvS").oninput = e => { navSearch = e.target.value; drawNav(); };
  $$("#nvF button").forEach(b => b.onclick = () => { navFilter = b.dataset.f; drawNav(); });
  drawTop(); drawNav(); drawEditor(); drawSide();
  const keyh = e => { if (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); selectQ(D.sel + (e.key === "ArrowDown" ? 1 : -1)); } };
  document.addEventListener("keydown", keyh); wizCleanup = () => document.removeEventListener("keydown", keyh);
  const nBad = D.questions.filter(q => qProblems(q).length).length;
  footer(foot, `<button class="btn" id="b2">${ic("left", 16)} Back</button>`, `<span class="mute sm">${nBad ? ic("alert", 15) + " " + nBad + " need attention" : ic("check", 15) + " All questions look fine"}</span><button class="btn pri" id="n2">Next: Answer key ${ic("right", 16)}</button>`);
  $("#b2").onclick = () => gotoStep(1);
  $("#n2").onclick = async () => { const bad = D.questions.filter(q => qProblems(q).length).length; if (bad && !(await confirmBox("Some questions need attention", `${bad} question(s) still have problems (empty text or fewer than 2 options). Continue anyway?`, "Continue"))) return; D.questions = D.questions.filter(q => q.text.trim() || q.options.some(o => o.trim())); D.questions.forEach(q => { q.passage = (q.passage || "").trim(); }); gotoStep(3); };
}
function drawTop() {
  const P = D.paper, bad = D.questions.filter(q => qProblems(q).length).length;
  $("#rvTop").innerHTML = `<span class="badge pri">${ic("list", 14)} ${D.questions.length} questions</span><span class="badge ${bad ? "warn" : "ok"}">${bad ? ic("alert", 14) + " " + bad + " need attention" : ic("check", 14) + " all valid"}</span>
    ${P && (P.ocrPages || []).length ? `<span class="badge">${ic("eye", 14)} OCR on ${P.ocrPages.length}/${P.pageCount} pages</span>` : ""}
    ${P && P.candidates && P.candidates.length ? `<label class="row sm mute" style="gap:6px">Detected format <select id="fmt" style="width:auto;max-width:340px;padding:6px 28px 6px 10px">${parserOptions(P)}</select></label>` : ""}
    <span class="grow"></span>${P && P.rawText ? `<button class="btn sm" id="raw">${ic("file", 15)} Raw text</button>` : ""}
    <button class="btn sm" id="undo" ${UNDO.length ? "" : "disabled"}>${ic("undo", 15)} Undo</button><button class="btn sm" id="tools">${ic("settings", 15)} Tools ${ic("down", 13)}</button><button class="btn sm pri" id="addq">${ic("plus", 15)} Add question</button>`;
  const w = [...((P && P.extractWarnings) || []), ...((P && P.warnings) || [])]; const old = $("#rvWarn"); old && old.remove();
  if (w.length) $("#rvTop").insertAdjacentHTML("afterend", `<div id="rvWarn" class="alert" style="margin-bottom:16px">${ic("alert")}<div>${w.map(esc).join("<br>")}</div></div>`);
  const f = $("#fmt"); f && (f.onchange = () => reparseQ(D.paper.rawText, f.value));
  const r = $("#raw"); r && (r.onclick = () => rawModal("questions"));
  $("#undo").onclick = doUndo; $("#addq").onclick = () => { pushUndo(); const n = Math.max(0, ...D.questions.map(q => +q.number || 0)) + 1; D.questions.push(blankQ(n)); selectQ(D.questions.length - 1); };
  $("#tools").onclick = e => menu(e.currentTarget, [
    { label: "Renumber 1 … N", icon: "list", onClick: () => { pushUndo(); D.questions.forEach((q, i) => q.number = i + 1); refreshAll(); toast("Renumbered", "ok"); } },
    { label: "Sort by number", icon: "chart", onClick: () => { pushUndo(); D.questions.sort((a, b) => a.number - b.number); refreshAll(); } },
    { label: "Remove empty questions", icon: "trash", onClick: () => { pushUndo(); D.questions = D.questions.filter(q => q.text.trim() || q.options.some(o => o.trim())); D.sel = 0; if (!D.questions.length) D.questions = [blankQ(1)]; refreshAll(); } },
    { label: "Trim all whitespace", icon: "check", onClick: () => { pushUndo(); D.questions.forEach(q => { q.text = q.text.trim(); q.options = q.options.map(o => o.trim()); }); refreshAll(); } }]);
}
function refreshAll() { drawTop(); drawNav(); drawEditor(); drawSide(); saveDraft(); }
function doUndo() { const s = UNDO.pop(); if (!s) return; const o = JSON.parse(s); D.questions = o.q; D.sel = o.sel; if (D.key && o.key) D.key.answers = o.key; refreshAll(); }
function selectQ(i) { D.sel = Math.max(0, Math.min(D.questions.length - 1, i)); drawNav(); drawEditor(); drawSide(); const a = $(".qi.on"); a && a.scrollIntoView({ block: "nearest" }); }
function drawNav() {
  $$("#nvF button").forEach(b => b.classList.toggle("on", b.dataset.f === navFilter)); const s = navSearch.toLowerCase();
  const items = D.questions.map((q, i) => ({ q, i })).filter(({ q }) => (navFilter === "all" || qProblems(q).length) && (!s || (q.text + " " + q.number + " " + q.options.join(" ")).toLowerCase().includes(s)));
  $("#qlist").innerHTML = items.map(({ q, i }) => { const bad = qProblems(q).length, ka = D.key && D.key.answers[q.number]; return `<button class="qi ${i === D.sel ? "on" : ""} ${bad ? "bad" : "ok"}" data-i="${i}"><span class="qn">${q.number}</span><span class="tx">${esc(q.text) || "<i class='mute'>(empty)</i>"}</span><span class="dot ${ka ? "k" : ""} ${bad ? "w" : ""}" title="${ka ? "Answer: " + ka : ""}"></span></button>`; }).join("") || `<p class="mute sm center" style="padding:20px">No questions match.</p>`;
  $$(".qi", $("#qlist")).forEach(b => b.onclick = () => selectQ(+b.dataset.i));
}
function drawEditor() {
  const q = D.questions[D.sel], pr = qProblems(q), ans = D.key && D.key.answers[q.number], el = $("#rvEdit");
  $("#secs").innerHTML = [...new Set(D.questions.map(x => x.section).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join("");
  el.innerHTML = `<div class="toolbar"><label class="f" style="width:84px">No.<input type="number" min="1" data-f="number" value="${q.number}"></label><label class="f" style="width:210px">Section<input list="secs" data-f="section" value="${esc(q.section)}" placeholder="optional"></label><span class="grow"></span>
    <button class="btn sm" data-a="up" ${D.sel ? "" : "disabled"} title="Append this question into the previous one">${ic("merge", 15)} Merge up</button><button class="btn sm" data-a="ins">${ic("plus", 15)} Insert below</button><button class="btn sm" data-a="dup">${ic("copy", 15)} Duplicate</button><button class="btn sm danger" data-a="del">${ic("trash", 15)} Delete</button></div>
    ${pr.length ? `<div class="alert" style="margin-bottom:14px">${ic("alert")}<div>${pr.join(" · ")}</div></div>` : ""}
    ${q.passage ? `<label class="f" style="margin-bottom:12px">Directions / passage <span style="font-weight:400">(shown above the question)</span><textarea data-f="passage" rows="3">${esc(q.passage)}</textarea></label>` : `<button class="btn sm ghost" data-a="addpass" style="margin-bottom:12px">${ic("plus", 14)} Add directions / passage</button>`}
    <label class="f">Question text<textarea data-f="text" rows="4" placeholder="Type the question…">${esc(q.text)}</textarea></label>
    <div class="row" style="margin:18px 0 2px"><h3 class="grow">Options <span class="mute sm" style="font-weight:400">· select the radio to set the correct answer</span></h3></div>
    ${q.options.map((o, k) => `<div class="opt-edit ${ans === LET[k] ? "correct" : ""}"><input type="radio" name="corr" data-a="corr" data-k="${k}" ${ans === LET[k] ? "checked" : ""} title="Correct answer"><span class="L">${LET[k] || k + 1}</span><input type="text" data-f="opt" data-k="${k}" value="${esc(o)}" placeholder="Option ${LET[k] || k + 1}"><button class="btn sm icon danger ghost" data-a="delopt" data-k="${k}" title="Remove option">${ic("x", 15)}</button></div>`).join("")}
    <div class="row" style="margin-top:12px"><button class="btn sm" data-a="addopt" ${q.options.length >= 5 ? "disabled" : ""}>${ic("plus", 14)} Add option</button><span class="grow"></span><button class="btn sm" data-a="prev" ${D.sel ? "" : "disabled"}>${ic("left", 14)} Prev</button><button class="btn sm" data-a="next" ${D.sel < D.questions.length - 1 ? "" : "disabled"}>Next ${ic("right", 14)}</button></div>`;
  $$("textarea", el).forEach(t => { t.style.height = "auto"; t.style.height = Math.max(60, t.scrollHeight + 2) + "px"; });
}
document.addEventListener("input", e => {
  const el = e.target.closest("#rvEdit"); if (!el || !D || D.step !== 2) return; const q = D.questions[D.sel], f = e.target.dataset.f; if (!f) return;
  if (f === "text" || f === "passage") { q[f] = e.target.value; e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + 2 + "px"; } else if (f === "opt") q.options[+e.target.dataset.k] = e.target.value;
  else if (f === "number") q.number = parseInt(e.target.value) || 0; else if (f === "section") q.section = e.target.value;
  drawSide(); const it = $(`.qi[data-i="${D.sel}"]`); if (it) { $(".qn", it).textContent = q.number; $(".tx", it).textContent = q.text || "(empty)"; it.classList.toggle("bad", qProblems(q).length > 0); } saveDraft();
});
document.addEventListener("click", e => {
  const b = e.target.closest("#rvEdit [data-a]"); if (!b || !D || D.step !== 2) return; const a = b.dataset.a, q = D.questions[D.sel], k = +b.dataset.k;
  if (a === "corr") { const kk = keyObj(); if (kk.answers[q.number] === LET[k]) { delete kk.answers[q.number]; b.checked = false; } else kk.answers[q.number] = LET[k]; drawEditor(); drawNav(); drawSide(); saveDraft(); return; }
  if (a === "prev") return selectQ(D.sel - 1); if (a === "next") return selectQ(D.sel + 1);
  pushUndo();
  if (a === "addopt") q.options.push(""); else if (a === "delopt") q.options.splice(k, 1); else if (a === "addpass") q.passage = " ";
  else if (a === "ins") { D.questions.splice(D.sel + 1, 0, blankQ(q.number + 1)); D.sel++; }
  else if (a === "dup") { D.questions.splice(D.sel + 1, 0, { ...clone(q), id: uid(), number: q.number + 1 }); D.sel++; }
  else if (a === "up") { const p = D.questions[D.sel - 1]; p.text = (p.text + " " + q.text).trim(); p.options = p.options.concat(q.options); D.questions.splice(D.sel, 1); D.sel--; }
  else if (a === "del") { if (D.questions.length === 1) { D.questions[0] = blankQ(1); } else { D.questions.splice(D.sel, 1); D.sel = Math.min(D.sel, D.questions.length - 1); } }
  refreshAll();
});
function drawSide() {
  const q = D.questions[D.sel], ans = D.key && D.key.answers[q.number], el = $("#rvSide"); if (!el) return;
  el.innerHTML = `<div class="tabs"><button data-t="view" class="${sideTab === "view" ? "on" : ""}">Candidate view</button><button data-t="pdf" class="${sideTab === "pdf" ? "on" : ""}">Original PDF</button></div>` +
    (sideTab === "view" ? `<div class="row" style="margin-bottom:10px"><span class="badge pri">Question ${q.number}</span><span class="badge ok">+${D.settings.correct}</span><span class="badge bad">−${D.settings.negative}</span>${q.section ? `<span class="badge">${esc(q.section)}</span>` : ""}</div>${qHTML(q, { sel: ans ? LET.indexOf(ans) : null })}<p class="mute xs" style="margin-bottom:0">Live preview – exactly how the candidate will see it. ${ans ? "Highlighted option = correct answer." : ""}</p>`
      : PDFURL.paper ? `<iframe src="${PDFURL.paper}" style="width:100%;height:70vh;border:1px solid var(--line);border-radius:10px"></iframe>` : `<div class="empty">${ic("file", 36)}<p>The original PDF is only available in the session where it was uploaded.</p></div>`);
  $$(".tabs button", el).forEach(b => b.onclick = () => { sideTab = b.dataset.t; drawSide(); });
}
async function reparseQ(text, parser) {
  if (D.questions.some(q => q.text.trim()) && !(await confirmBox("Re-parse questions?", "This replaces the current question list, including your manual edits.", "Re-parse"))) { drawTop(); return; }
  try { const d = await postJSON("/api/reparse", { kind: "questions", text, parser }); pushUndo(); D.paper = { ...D.paper, ...d }; D.questions = ensureIds(d.questions); D.sel = 0; refreshAll(); toast(`Parsed ${d.questions.length} questions`, "ok"); } catch (e) { toast(e.message, "err"); }
}
function rawModal(kind) {
  const src = kind === "questions" ? D.paper : D.key; if (!src) return;
  const body = document.createElement("div"); body.innerHTML = `<p class="mute sm" style="margin-top:0">This is the text extracted from the PDF. Fix OCR mistakes or paste the correct text, then re-parse.</p><textarea id="rawT" rows="16" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px"></textarea>
    ${src.candidates && src.candidates.length ? `<label class="f" style="margin-top:12px">Format<select id="rawP">${parserOptions(src)}</select></label>` : ""}`; $("#rawT", body).value = src.rawText || "";
  modal({ title: "Extracted text", size: "lg", body, actions: [{ label: "Close" }, { label: ic("refresh", 15) + " Re-parse this text", cls: "pri", keep: true, onClick: async (bg, close) => { const text = $("#rawT", bg).value, p = $("#rawP", bg) ? $("#rawP", bg).value : undefined; close(); if (kind === "questions") { D.paper.rawText = text; reparseQ(text, p); } else reparseKey(text, p); } }] });
}

/* ---------- step 3: answer key ---------- */
function drawKey(body, foot) {
  const K = D.key, N = D.questions.length;
  if (!K) {
    body.innerHTML = `<div class="grid g32"><div class="card" id="kBox"><h2 style="margin-bottom:4px">Upload the answer key</h2><p class="mute" style="margin:0 0 16px">Optional now – you can also add it after the test. Works with <code>1.A</code> <code>1-B</code> <code>Q1 (c)</code> <code>1 ②</code> <code>1.क</code>, solution lists and answer tables.</p>
      ${dropHTML("kdz", "Drop the answer key PDF here", "text or scanned · or this same PDF if it contains solutions")}<label class="chk" style="margin-top:12px"><input type="checkbox" id="kforce"> Force OCR</label></div>
      <div class="col"><div class="card tight"><h3 style="margin-bottom:8px">Other ways</h3><div class="col"><button class="btn" id="kman">${ic("edit", 16)} Enter answers manually (OMR grid)</button><button class="btn" id="kpaste">${ic("file", 16)} Paste answers text</button><button class="btn" id="kself" ${D.paper && D.paper.rawText ? "" : "disabled"}>${ic("book", 16)} Extract from the question PDF (solutions section)</button></div></div></div></div>`;
    bindDrop("kdz", f => uploadKey(f, { force: $("#kforce").checked, lang: DB.prefs.ocrLang }));
    $("#kman").onclick = () => { keyObj(); drawStep(); }; $("#kpaste").onclick = () => keyPasteModal();
    $("#kself").onclick = () => reparseKey(D.paper.rawText);
    footer(foot, `<button class="btn" id="b3">${ic("left", 16)} Back</button>`, `<button class="btn" id="s3">Skip for now</button>`); $("#b3").onclick = () => gotoStep(2); $("#s3").onclick = () => gotoStep(4); return;
  }
  const nums = new Set(D.questions.map(q => String(q.number))), extras = Object.keys(K.answers).filter(n => !nums.has(n)), done = D.questions.filter(q => K.answers[q.number]).length;
  const bad = q => { const a = K.answers[q.number]; return !a || LET.indexOf(a) >= Math.max(q.options.length, 2); };
  const filt = body.dataset.kf || "all";
  body.innerHTML = `<div class="card tight row" style="margin-bottom:16px"><div style="min-width:220px"><div class="row" style="justify-content:space-between"><b>${done} / ${N} answers set</b><span class="mute sm">${Math.round(done / (N || 1) * 100)}%</span></div><div class="progress" style="margin-top:6px"><i style="width:${done / (N || 1) * 100}%"></i></div></div>
    ${K.candidates && K.candidates.length ? `<label class="row sm mute" style="gap:6px">Format <select id="kfmt" style="width:auto;max-width:330px;padding:6px 28px 6px 10px">${parserOptions(K)}</select></label>` : ""}
    ${K.fileName ? `<span class="badge">${ic("file", 13)} ${esc(K.fileName)}</span>` : ""}${(K.ocrPages || []).length ? `<span class="badge">OCR ${K.ocrPages.length} pg</span>` : ""}<span class="grow"></span>
    <div class="seg" id="kf"><button data-f="all">All</button><button data-f="bad">Missing / invalid</button></div>
    ${K.rawText ? `<button class="btn sm" id="kraw">${ic("file", 15)} Raw text</button>` : ""}<button class="btn sm" id="kpaste">${ic("edit", 15)} Paste</button><button class="btn sm" id="krep">${ic("upload", 15)} Replace PDF</button><button class="btn sm danger" id="kclr">${ic("trash", 15)} Clear</button></div>
    ${[...(K.extractWarnings || []), ...(K.warnings || [])].length ? `<div class="alert" style="margin-bottom:12px">${ic("alert")}<div>${[...(K.extractWarnings || []), ...(K.warnings || [])].slice(0, 4).map(esc).join("<br>")}</div></div>` : ""}
    ${extras.length ? `<div class="alert bad" style="margin-bottom:12px">${ic("alert")}<div class="grow">${extras.length} answer(s) don't match any question number: ${extras.slice(0, 12).join(", ")}${extras.length > 12 ? "…" : ""}</div><button class="btn sm" id="kex">Remove extras</button></div>` : ""}
    <div class="alert info" style="margin-bottom:14px">${ic("info")}<div>Click a bubble to set the correct answer; click again to clear. <b>Yellow rows</b> have no answer or an answer outside the available options.</div></div>
    <div class="omr">${D.questions.filter(q => filt === "all" || bad(q)).map(q => { const a = K.answers[q.number], cnt = Math.min(5, Math.max(2, q.options.length || 4)); return `<div class="omr-row ${bad(q) ? "bad" : ""}"><span class="qn">${q.number}</span><div class="row" style="gap:6px;flex-wrap:nowrap">${[...LET].slice(0, cnt).map(l => `<button class="bub ${a === l ? "on" : ""}" data-n="${q.number}" data-l="${l}">${l}</button>`).join("")}</div><span class="grow mute xs" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(q.text)}">${esc(q.text.slice(0, 48))}</span></div>`; }).join("") || `<div class="empty grow">${ic("check", 36)}<p>Nothing missing – every question has an answer.</p></div>`}</div>`;
  $$("#kf button").forEach(b => { b.classList.toggle("on", b.dataset.f === filt); b.onclick = () => { body.dataset.kf = b.dataset.f; drawKey(body, foot); }; });
  $$(".bub", body).forEach(b => b.onclick = () => { const n = b.dataset.n; K.answers[n] === b.dataset.l ? delete K.answers[n] : K.answers[n] = b.dataset.l; saveDraft(); const sy = scrollY; drawKey(body, foot); scrollTo(0, sy); });
  const f = $("#kfmt"); f && (f.onchange = () => reparseKey(K.rawText, f.value)); const r = $("#kraw"); r && (r.onclick = () => rawModal("key"));
  $("#kpaste").onclick = keyPasteModal; $("#kclr").onclick = async () => { if (await confirmBox("Clear answer key?", "All answers will be removed.", "Clear", true)) { D.key = null; persist(); drawStep(); } };
  $("#krep").onclick = () => { D.key = null; drawStep(); }; const ex = $("#kex"); ex && (ex.onclick = () => { extras.forEach(n => delete K.answers[n]); persist(); drawKey(body, foot); });
  footer(foot, `<button class="btn" id="b3">${ic("left", 16)} Back</button>`, `<span class="mute sm">${done < N ? ic("alert", 15) + " " + (N - done) + " without an answer" : ic("check", 15) + " Key complete"}</span><button class="btn pri" id="n3">Next: Publish ${ic("right", 16)}</button>`);
  $("#b3").onclick = () => gotoStep(2); $("#n3").onclick = () => gotoStep(4);
}
async function uploadKey(file, o) {
  const box = $("#kBox"), stop = runStages(box, "Reading answer key", ["Uploading file", "Extracting text · OCR if scanned", "Detecting key format", "Matching answers to questions"]);
  try { const fd = new FormData(); fd.append("file", file); fd.append("force_ocr", o.force ? "1" : "0"); fd.append("lang", o.lang); fd.append("total", D.questions.length); const d = await api("/api/parse/answers", { method: "POST", body: fd }); stop(); D.key = { ...d, fileName: file.name }; persist(); drawStep(); toast(`Detected ${Object.keys(d.answers).length} answers`, "ok"); }
  catch (e) { stop(); toast(e.message, "err"); drawStep(); }
}
async function reparseKey(text, parser) { try { const d = await postJSON("/api/reparse", { kind: "answers", text, parser, total: D.questions.length }); D.key = { ...(D.key || {}), ...d, fileName: (D.key && D.key.fileName) || "" }; persist(); drawStep(); toast(`Detected ${Object.keys(d.answers).length} answers`, "ok"); } catch (e) { toast(e.message, "err"); } }
function keyPasteModal() {
  const b = document.createElement("div"); b.innerHTML = `<p class="mute sm" style="margin-top:0">Paste in any common format, e.g. <code>1-A 2-C 3-B</code> or one per line <code>1. (b)</code>.</p><textarea id="kp" rows="9"></textarea>`;
  modal({ title: "Paste answer key", body: b, actions: [{ label: "Cancel" }, { label: "Detect answers", cls: "pri", onClick: bg => reparseKey($("#kp", bg).value) }] });
}

/* ---------- step 4: publish ---------- */
function drawPublish(body, foot) {
  const s = D.settings, N = D.questions.length, nums = D.questions.map(q => q.number), dup = nums.filter((n, i) => nums.indexOf(n) !== i);
  const bad = D.questions.filter(q => qProblems(q).length).length, ans = D.key ? D.questions.filter(q => D.key.answers[q.number]).length : 0;
  const checks = [[!!D.title.trim(), "Test title is set"], [N > 0, `${N} questions ready`], [!dup.length, dup.length ? `Duplicate question numbers: ${[...new Set(dup)].join(", ")}` : "Question numbers are unique"], [!bad, bad ? `${bad} question(s) still have problems` : "All questions are valid", "warn"], [ans === N && N > 0, D.key ? `Answer key covers ${ans}/${N} questions` : "No answer key yet (you can add it later)", "warn"], [s.duration > 0, `Duration ${s.duration} min`]];
  const marks = num(N * s.correct);
  body.innerHTML = `<div class="grid g32"><div class="col" style="gap:16px">
    <div class="card"><h3 style="margin-bottom:14px">Test details</h3><div class="grid g2"><label class="f" style="grid-column:1/-1">Test title *<input data-p="title" value="${esc(D.title)}" placeholder="e.g. SSC CGL Tier 2 – Quant Mock 01"></label>
      <label class="f">Category / subject<input data-p="category" value="${esc(D.category)}" placeholder="e.g. Quantitative Aptitude"></label><label class="f">Duration (minutes)<input type="number" min="1" data-s="duration" value="${s.duration}"></label>
      <label class="f" style="grid-column:1/-1">Description<textarea data-p="description" rows="2" placeholder="Shown on the test card">${esc(D.description)}</textarea></label></div></div>
    <div class="card"><h3 style="margin-bottom:14px">Marking scheme &amp; behaviour</h3><div class="grid g2"><label class="f">Marks per correct answer<input type="number" step="0.25" min="0" data-s="correct" value="${s.correct}"></label><label class="f">Negative marks per wrong answer<input type="number" step="0.25" min="0" data-s="negative" value="${s.negative}"></label></div>
      <div class="col" style="margin-top:14px;gap:10px"><label class="chk"><input type="checkbox" data-c="shuffleQ" ${s.shuffleQ ? "checked" : ""}> Shuffle question order</label><label class="chk"><input type="checkbox" data-c="shuffleO" ${s.shuffleO ? "checked" : ""}> Shuffle option order</label><label class="chk"><input type="checkbox" data-c="showAnswers" ${s.showAnswers ? "checked" : ""}> Show correct answers in the result review</label></div></div>
    <div class="card"><h3 style="margin-bottom:6px">Candidate instructions</h3><p class="mute sm" style="margin:0 0 10px">One instruction per line – shown on the instructions screen before the test.</p><textarea data-s="instructions" rows="8">${esc(s.instructions)}</textarea></div></div>
    <div class="col" style="gap:16px"><div class="card"><h3 style="margin-bottom:12px">Pre-publish checklist</h3><div class="col" style="gap:9px">${checks.map(([ok, t, lvl]) => `<div class="row" style="flex-wrap:nowrap;gap:9px"><span style="color:var(--${ok ? "ok" : lvl === "warn" ? "warn" : "bad"})">${ic(ok ? "check" : "alert", 17)}</span><span class="sm">${esc(t)}</span></div>`).join("")}</div></div>
      <div class="card"><h3 style="margin-bottom:12px">Summary</h3><div class="grid g2" style="gap:10px"><div class="kpi"><div class="ico">${ic("list")}</div><div><b>${N}</b><span>Questions</span></div></div><div class="kpi"><div class="ico">${ic("award")}</div><div><b>${marks}</b><span>Total marks</span></div></div><div class="kpi"><div class="ico">${ic("clock")}</div><div><b>${s.duration}</b><span>Minutes</span></div></div><div class="kpi"><div class="ico">${ic("target")}</div><div><b>${ans}</b><span>Keyed answers</span></div></div></div></div></div></div>`;
  $$("[data-p]", body).forEach(i => i.oninput = () => { D[i.dataset.p] = i.value; saveDraft(); }); $$("[data-s]", body).forEach(i => i.oninput = () => { s[i.dataset.s] = i.type === "number" ? (parseFloat(i.value) || 0) : i.value; saveDraft(); });
  $$("[data-c]", body).forEach(i => i.onchange = () => { s[i.dataset.c] = i.checked; saveDraft(); });
  $$("[data-p],[data-s]", body).forEach(i => i.addEventListener("change", () => { drawPublish(body, foot); }));
  const can = D.title.trim() && N && !dup.length && s.duration > 0;
  footer(foot, `<button class="btn" id="b4">${ic("left", 16)} Back</button>`, `<button class="btn" id="sv" ${can ? "" : "disabled"}>${ic("save", 16)} Save test</button><button class="btn pri" id="svs" ${can ? "" : "disabled"}>${ic("play", 16)} Save &amp; start now</button>`);
  $("#b4").onclick = () => gotoStep(3); $("#sv").onclick = () => publish(false); $("#svs").onclick = () => publish(true);
}
function publish(start) {
  const now = Date.now(), t = { id: D.id || uid(), title: D.title.trim(), category: D.category.trim(), description: D.description.trim(), created: D.created || now, updated: now, questions: clone(D.questions).map(q => ({ ...q, passage: (q.passage || "").trim() })), key: D.key ? { answers: clone(D.key.answers), fileName: D.key.fileName || "", parser: D.key.parser } : null, settings: clone(D.settings), source: { fileName: (D.paper && D.paper.fileName) || (getTest(D.id) || {}).source?.fileName || "" } };
  const i = DB.tests.findIndex(x => x.id === t.id); i >= 0 ? DB.tests[i] = t : DB.tests.unshift(t); DB.draft = null; if (persist()) { toast("Test saved to your library", "ok"); location.hash = start ? "#/start/" + t.id : "#/tests"; }
}
