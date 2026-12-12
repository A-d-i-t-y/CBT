/* ExamForge core: utilities, icons, store, modal/toast, API, evaluation, charts */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const LET = "ABCDE";
const clone = o => JSON.parse(JSON.stringify(o));
const debounce = (f, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const fmtDur = ms => { ms = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60; return (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s).padStart(2, "0"); };
const fmtDate = t => new Date(t).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const num = v => Math.round(v * 100) / 100;

/* ---------- icons (Lucide-style, inline) ---------- */
const ICONS = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  library: '<path d="M4 4h5v16H4zM11 4h5v16h-5zM18 6l3 .8-3.6 13.2-2.4-.6"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>', file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>',
  check: '<path d="M20 6L9 17l-5-5"/>', x: '<path d="M18 6L6 18M6 6l12 12"/>', edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  play: '<path d="M6 4l14 8-14 8z"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h4"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/>', left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>', up: '<path d="M18 15l-6-6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z"/>',
  refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>', save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  layers: '<path d="M12 2L2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>', bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>', undo: '<path d="M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8"/>',
  merge: '<path d="M8 6l4-4 4 4M12 2v10M6 22c0-6 12-6 12-12"/>', book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>', award: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13.5L17 22l-5-3-5 3 1.5-8.5"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
};
const ic = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ""}</svg>`;

/* ---------- store ---------- */
const STORE_KEY = "examforge.v2";
const DEFAULT_INSTRUCTIONS = `The countdown timer at the top right shows the time remaining. When it reaches zero the test is submitted automatically.
The Question Palette on the right shows the status of every question using the symbols in the legend.
Click a question number in the palette to jump to it. Your current answer is saved automatically.
To answer: click an option. To change it, click another option. To deselect it, use "Clear Response".
Use "Save & Next" to save and move on, or "Mark for Review & Next" to flag a question you want to revisit.
A question that is answered and marked for review WILL be evaluated. Marked questions without an answer will not.
Do not refresh, close the tab, or switch to another window – tab switches are recorded.`;
const defaultDB = () => ({ tests: [], attempts: [], draft: null, prefs: { theme: "auto", fontScale: 1, candidate: "", ocrLang: "hin+eng", correct: 1, negative: 0.25, duration: 60 } });
let DB = (() => { try { const d = JSON.parse(localStorage.getItem(STORE_KEY)); return d ? { ...defaultDB(), ...d, prefs: { ...defaultDB().prefs, ...(d.prefs || {}) } } : defaultDB(); } catch { return defaultDB(); } })();
function persist() { try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); return true; } catch (e) { toast("Browser storage is full – export and delete old data (Settings).", "err"); return false; } }
const persistSoon = debounce(persist, 350);
const getTest = id => DB.tests.find(t => t.id === id);
const getAttempt = id => DB.attempts.find(a => a.id === id);
function applyTheme() { document.documentElement.dataset.theme = DB.prefs.theme; }

/* ---------- toast / modal / menu ---------- */
function toast(msg, kind = "") { const t = document.createElement("div"); t.className = "toast " + kind; t.innerHTML = `${ic(kind === "ok" ? "check" : kind === "err" ? "alert" : "info", 16)}<span>${esc(msg)}</span>`; $("#toasts").appendChild(t); setTimeout(() => t.remove(), kind === "err" ? 6000 : 3200); }
function modal({ title, body, actions = [], size = "", onClose, dismiss = true }) {
  const bg = document.createElement("div"); bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${size}" role="dialog"><header><span>${title || ""}</span>${dismiss ? `<button class="btn icon ghost" data-x>${ic("x")}</button>` : ""}</header><div class="body"></div>${actions.length ? "<footer></footer>" : ""}</div>`;
  const b = $(".body", bg); typeof body === "string" ? b.innerHTML = body : b.appendChild(body);
  const close = () => { bg.remove(); onClose && onClose(); };
  actions.forEach(a => { const btn = document.createElement("button"); btn.className = "btn " + (a.cls || ""); btn.innerHTML = a.label; btn.onclick = () => { if (!a.keep) close(); a.onClick && a.onClick(bg, close); }; $("footer", bg).appendChild(btn); });
  if (dismiss) { $("[data-x]", bg).onclick = close; bg.addEventListener("mousedown", e => { if (e.target === bg) close(); }); }
  $("#modal-root").appendChild(bg); return { el: bg, close };
}
const confirmBox = (title, msg, okLabel = "Confirm", danger = false) => new Promise(res => { let done = false; modal({ title, body: `<p style="margin:0">${msg}</p>`, onClose: () => { if (!done) res(false); }, actions: [{ label: "Cancel", onClick: () => { done = true; res(false); } }, { label: okLabel, cls: danger ? "danger" : "pri", onClick: () => { done = true; res(true); } }] }); });
function menu(anchor, items) {
  $$(".menu").forEach(m => m.remove()); const m = document.createElement("div"); m.className = "menu";
  items.filter(Boolean).forEach(it => { const b = document.createElement("button"); b.className = it.danger ? "danger" : ""; b.innerHTML = (it.icon ? ic(it.icon, 16) : "") + esc(it.label); b.onclick = () => { m.remove(); it.onClick(); }; m.appendChild(b); });
  document.body.appendChild(m); const r = anchor.getBoundingClientRect(); m.style.top = Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 10) + "px"; m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + "px";
  setTimeout(() => document.addEventListener("click", function h() { m.remove(); document.removeEventListener("click", h); }), 0);
}

/* ---------- API ---------- */
async function api(url, opts) {
  let r; try { r = await fetch(url, opts); } catch { throw new Error("Cannot reach the server. Is it running?"); }
  const d = await r.json().catch(() => ({ error: "Unexpected server response" }));
  if (!r.ok || d.error) throw new Error(d.error || "Request failed");
  return d;
}
const postJSON = (url, body) => api(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
let OCR = null;
async function loadOcr() { try { OCR = (await api("/api/health")).ocr; } catch { OCR = { available: false, languages: [], hindi: false }; } return OCR; }
const ocrLabel = () => !OCR ? "Checking OCR…" : !OCR.available ? "OCR not installed" : OCR.hindi ? "OCR ready · Hindi + English" : "OCR ready · English only";
const ocrClass = () => !OCR ? "" : !OCR.available ? "bad" : OCR.hindi ? "ok" : "warn";

/* ---------- question model helpers ---------- */
const ensureIds = qs => { qs.forEach(q => { q.id = q.id || uid(); q.passage = q.passage || ""; q.section = q.section || ""; q.options = q.options || []; }); return qs; };
const sectionOf = q => (q.section || "").trim() || "General";
const qProblems = q => { const p = []; if (!q.text.trim()) p.push("Empty question text"); if (q.options.length < 2) p.push("Fewer than 2 options"); else if (q.options.some(o => !o.trim())) p.push("Has an empty option"); if (q.options.length > 5) p.push("More than 5 options"); return p; };
function qHTML(q, { sel = null, onlyView = false, letters = true, optOrder = null } = {}) {
  const order = optOrder || q.options.map((_, i) => i);
  return `${q.passage ? `<div class="pass">${esc(q.passage)}</div>` : ""}<div class="qtext">${esc(q.text) || '<span class="mute">(empty question)</span>'}</div>` +
    order.map((oi, k) => `<div class="choice ${sel === oi ? "sel" : ""}" data-k="${oi}"><span class="r"></span><span class="l">${LET[k] || k + 1}.</span><span class="t">${esc(q.options[oi])}</span></div>`).join("");
}

/* ---------- evaluation ---------- */
function attemptKey(att) { if (att.key && Object.keys(att.key).length) return att.key; const t = getTest(att.testId); return t && t.key ? t.key.answers || {} : {}; }
function evaluate(att) {
  const key = attemptKey(att), s = att.settings, secs = {};
  const rows = att.questions.map(q => {
    const ans = key[q.number], r = att.resp[q.id], mine = r == null ? null : LET[r];
    const st = !ans ? "nokey" : mine == null ? "u" : mine === ans ? "c" : "w";
    const marks = st === "c" ? s.correct : st === "w" ? -s.negative : 0;
    const sec = sectionOf(q); const S = secs[sec] = secs[sec] || { name: sec, total: 0, c: 0, w: 0, u: 0, score: 0, max: 0, time: 0 };
    S.total++; S.max += s.correct; S.score += marks; S.time += att.times[q.id] || 0; if (st === "c") S.c++; else if (st === "w") S.w++; else S.u++;
    return { q, key: ans, mine, st, marks, time: att.times[q.id] || 0, marked: !!att.marked[q.id], visited: !!att.visited[q.id] };
  });
  const c = rows.filter(r => r.st === "c").length, w = rows.filter(r => r.st === "w").length, nk = rows.filter(r => r.st === "nokey").length, attempted = rows.filter(r => r.mine != null).length;
  const score = num(c * s.correct - w * s.negative), max = num(rows.length * s.correct);
  return { rows, c, w, u: rows.length - c - w - nk, nk, attempted, score, max, pct: max ? Math.max(0, score / max * 100) : 0, acc: attempted ? c / attempted * 100 : 0, time: (att.end || Date.now()) - att.start, sections: Object.values(secs).map(x => ({ ...x, score: num(x.score) })) };
}
const grade = p => p >= 85 ? ["Outstanding", "ok"] : p >= 70 ? ["Very Good", "ok"] : p >= 50 ? ["Good", "pri"] : p >= 33 ? ["Average", "warn"] : ["Needs Improvement", "bad"];

/* ---------- charts (inline SVG) ---------- */
function ring(pct, label, sub, size = 150, color = "var(--pri)") {
  const r = size / 2 - 11, C = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="11"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C * p / 100} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="${sub ? "47%" : "53%"}" text-anchor="middle" font-size="${size / 5.2}" font-weight="800" fill="var(--ink)">${label}</text>${sub ? `<text x="50%" y="64%" text-anchor="middle" font-size="12" fill="var(--mute)">${sub}</text>` : ""}</svg>`;
}
function donut(parts, size = 150) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1, r = size / 2 - 10, C = 2 * Math.PI * r; let off = 0;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="20"/>` + parts.map(p => { const d = C * p.v / tot, el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${p.color}" stroke-width="20" stroke-dasharray="${d} ${C - d}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${p.label}: ${p.v}</title></circle>`; off += d; return el; }).join("") + `<text x="50%" y="54%" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">${tot}</text></svg>`;
}
function barChart(vals, { h = 130, color = "var(--pri)", labels = [], max } = {}) {
  const m = max || Math.max(1, ...vals.map(v => v.v ?? v)); return `<div class="bars" style="height:${h}px">` + vals.map((v, i) => { const val = v.v ?? v; return `<i title="${esc(v.t || labels[i] || "")}" style="height:${Math.max(3, val / m * 100)}%;background:${v.c || color}"></i>`; }).join("") + "</div>";
}
