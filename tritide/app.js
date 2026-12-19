/* ============================================================
   Tri-Tide · app.js
   © 2026 Ethan Carson · Free to use, open source (MIT License).
   Vibe-coded with AI: written with an AI assistant, may contain bugs.
   ============================================================ */
/* A three-block day journal. Vanilla JS, no build step. */
(() => {
"use strict";

/* ---------- constants ---------- */
const KEY = "tritide.v1";
const PIDS = ["morning", "evening", "night"];
const STATS = ["mind", "grit", "craft", "heart", "shine"];
const STAT_COLOR = { mind: "#3aa0ff", grit: "#ff7a3d", craft: "#2fbf5a", heart: "#ff4f8b", shine: "#f5b800" };
const THEME_COLOR = { morning: "#2fb4ff", evening: "#c55aa6", night: "#06204d" };
const CHORDS = { morning: [523.25, 659.25, 783.99, 1046.5], evening: [440, 554.37, 659.25, 880], night: [392, 466.16, 587.33, 698.46] };
const DEFAULTS = () => ({
  lang: "en",
  periods: [ { id: "morning", name: "", start: "06:00" }, { id: "evening", name: "", start: "14:00" }, { id: "night", name: "", start: "20:00" } ],
  h24: false, sound: true, notify: false, calm: false, onboarded: false, lastBackup: null
});

/* ---------- owner config (see config.js) ---------- */
const CFG = Object.assign({ owner: "", year: "", logo: "", logoAlt: "", logoBacking: "light", logoLink: "", repoUrl: "" }, window.TRITIDE_CONFIG || {});
const safeUrl = (u) => (/^https:\/\//i.test(String(u || "")) ? String(u) : "");

/* ---------- storage (localStorage with in-memory fallback) ---------- */
let memStore = null;
const store = {
  load() { try { return localStorage.getItem(KEY); } catch (e) { return memStore; } },
  save(s) { try { localStorage.setItem(KEY, s); } catch (e) { memStore = s; } }
};
function loadData() {
  let d = null;
  try { d = JSON.parse(store.load() || "null"); } catch (e) { d = null; }
  if (!d || typeof d !== "object") d = {};
  const s = Object.assign(DEFAULTS(), d.settings || {});
  if (!Array.isArray(s.periods) || s.periods.length !== 3) s.periods = DEFAULTS().periods;
  return { v: 1, settings: s, entries: Array.isArray(d.entries) ? d.entries : [] };
}
const data = loadData();
const save = () => store.save(JSON.stringify(data));
const S = () => data.settings;

/* ---------- ui state ---------- */
const state = {
  viewDay: null,        // null = today
  selPeriod: null,      // pid shown in tabs
  selStat: null,        // null = auto
  draft: { text: "", good: "" },
  where: null,          // last computed {day, pid}
  preview: null,        // {pid, timer}
  pendingShift: null,
  nudged: false,
  sheet: null
};

/* ---------- i18n ---------- */
const base = () => (S().lang === "en" ? "en" : "tp");
const t = (k) => { const v = I18N[base()][k]; return v === undefined ? I18N.en[k] : v; };
const fmt = (str, o) => str.replace(/\{(\w+)\}/g, (_, k) => (o[k] !== undefined ? o[k] : ""));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const T = (k) => `<span class="t">${esc(t(k))}</span>`;
const L = (s) => `<span class="latin">${esc(s)}</span>`;
const pick = (arr, seed) => arr[Math.abs(seed == null ? Math.floor(Math.random() * 1e9) : seed) % arr.length];
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

function periodOf(pid) { return S().periods.find((p) => p.id === pid); }
function pname(pid) { const p = periodOf(pid); return p && p.name ? `<span class="user">${esc(p.name)}</span>` : T("period_" + pid); }
function pnamePlain(pid, lang) { const p = periodOf(pid); return p && p.name ? p.name : (lang ? I18N[lang]["period_" + pid] : t("period_" + pid)); }
function statName(st, lang) { return lang ? I18N[lang]["stat_" + st] : t("stat_" + st); }

/* ---------- time ---------- */
const pad = (n) => String(n).padStart(2, "0");
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const starts = () => S().periods.map((p) => toMin(p.start));

function whereIs(date = new Date()) {
  const m = date.getHours() * 60 + date.getMinutes();
  const st = starts();
  if (m < st[0]) { const y = new Date(date); y.setDate(y.getDate() - 1); return { day: dayKey(y), pid: PIDS[2], idx: 2 }; }
  let idx = 0; for (let i = 0; i < 3; i++) if (m >= st[i]) idx = i;
  return { day: dayKey(date), pid: PIDS[idx], idx };
}
function nextBoundary(date = new Date()) {
  const st = starts(); const m = date.getHours() * 60 + date.getMinutes();
  const at = (dayOffset, mins) => { const d = new Date(date); d.setDate(d.getDate() + dayOffset); d.setHours(Math.floor(mins / 60), mins % 60, 0, 0); return d; };
  for (let i = 0; i < 3; i++) if (m < st[i]) return { when: at(0, st[i]), idx: i };
  return { when: at(1, st[0]), idx: 0 };
}
function fmtClock(ts) {
  const d = new Date(ts);
  if (S().h24) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const h = d.getHours() % 12 || 12; return `${h}:${pad(d.getMinutes())} ${d.getHours() < 12 ? "AM" : "PM"}`;
}
function fmtStart(hhmm) { const [h, m] = hhmm.split(":").map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return fmtClock(d); }
function fmtDay(k, long = true) {
  if (base() === "tp") return k;
  return parseDay(k).toLocaleDateString(undefined, long ? { weekday: "long", month: "short", day: "numeric" } : { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
function fmtLeft(ms) {
  const mins = Math.max(0, Math.ceil(ms / 60000)); const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/* ---------- stats ---------- */
const pts = (e) => 1 + (e.good ? 1 : 0);
function totals(entries = data.entries) { const o = {}; STATS.forEach((s) => (o[s] = 0)); entries.forEach((e) => { if (o[e.stat] !== undefined) o[e.stat] += pts(e); }); return o; }
const thr = (k) => (3 * (k - 1) * k) / 2;           // rank k needs thr(k) points: 0,3,9,18,30,45…
function rankOf(p) { let k = 1; while (thr(k + 1) <= p) k++; return { rank: k, cur: p - thr(k), need: thr(k + 1) - thr(k) }; }
function guessStat(text) {
  const words = text.toLowerCase().split(/[^a-z\u00c0-\u024f]+/).filter(Boolean);
  let best = null, bestN = 0;
  for (const st of STATS) {
    const n = words.reduce((a, w) => a + (STAT_KEYWORDS[st].some((k) => w.startsWith(k)) ? 1 : 0), 0);
    if (n > bestN) { best = st; bestN = n; }
  }
  return best || "shine";
}
function streak() {
  const days = new Set(data.entries.map((e) => e.day));
  const d = parseDay(whereIs().day); let n = 0;
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------- icons (hand-made inline SVG) ---------- */
const ICON = {
  morning: `<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"><circle cx="24" cy="24" r="9" fill="#fff"/>${[0,45,90,135,180,225,270,315].map(a=>{const r=a*Math.PI/180;return `<line x1="${24+Math.cos(r)*14}" y1="${24+Math.sin(r)*14}" x2="${24+Math.cos(r)*20}" y2="${24+Math.sin(r)*20}"/>`;}).join("")}</svg>`,
  evening: `<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"><path d="M12 32a12 12 0 0 1 24 0" fill="#fff"/><line x1="5" y1="32" x2="43" y2="32"/><line x1="10" y1="39" x2="38" y2="39" opacity=".7"/><line x1="24" y1="9" x2="24" y2="14"/><line x1="9" y1="17" x2="12" y2="20"/><line x1="39" y1="17" x2="36" y2="20"/></svg>`,
  night: `<svg viewBox="0 0 48 48" fill="#fff"><path d="M30 6a17 17 0 1 0 12 26A14 14 0 0 1 30 6z"/><path d="M38 9l1.5 3.5L43 14l-3.5 1.5L38 19l-1.5-3.5L33 14l3.5-1.5z" opacity=".9"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>`,
  history: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  recap: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.3L21 9l-5.2 4.2L17.5 20 12 16.3 6.5 20l1.7-6.8L3 9l6.8-.7z"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>`,
  logo: `<img class="logo" src="icons/icon.svg" alt="">`
};

/* ---------- theming ---------- */
function shownPid() { return state.preview ? state.preview.pid : whereIs().pid; }
function applyTheme() {
  const pid = shownPid();
  document.body.className = `p-${pid}` + (S().calm ? " calm" : "");
  document.querySelectorAll(".sky").forEach((el) => el.classList.toggle("on", el.dataset.p === pid));
  const mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.content = THEME_COLOR[pid];
  const html = document.documentElement;
  html.classList.toggle("sp", S().lang === "tp-sp");
  html.lang = base() === "tp" ? "tok" : "en";
}
function makeBackdrop() {
  const b = document.getElementById("bubbles"); b.innerHTML = "";
  for (let i = 0; i < 16; i++) {
    const el = document.createElement("div"); el.className = "bubble";
    const s = 14 + Math.random() * 60;
    Object.assign(el.style, { width: s + "px", height: s + "px", left: Math.random() * 100 + "%", animationDuration: 14 + Math.random() * 18 + "s", animationDelay: -Math.random() * 30 + "s" });
    el.style.setProperty("--drift", (Math.random() * 80 - 40).toFixed(0) + "px");
    b.appendChild(el);
  }
  const sh = [];
  for (let i = 0; i < 110; i++) sh.push(`${(Math.random() * 100).toFixed(2)}vw ${(Math.random() * 65).toFixed(2)}vh 0 ${(Math.random() < .15 ? 1 : 0)}px rgba(255,255,255,${(.4 + Math.random() * .6).toFixed(2)})`);
  document.getElementById("stars").style.boxShadow = sh.join(",");
}

/* ---------- sound (WebAudio, no files) ---------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (actx.state === "suspended") actx.resume().catch(() => {});
  return actx;
}
function tone(freq, at, dur, vol, type = "sine") {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, a.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, a.currentTime + at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + dur);
  o.connect(g).connect(a.destination); o.start(a.currentTime + at); o.stop(a.currentTime + at + dur + 0.05);
}
function chime(pid) { if (!S().sound) return; CHORDS[pid].forEach((f, i) => { tone(f, i * 0.13, 1.8, 0.12); tone(f * 2, i * 0.13 + 0.02, 0.9, 0.03, "triangle"); }); }
function blip(up = false) { if (!S().sound) return; tone(880, 0, 0.18, 0.08); tone(up ? 1568 : 1318.5, 0.08, 0.3, 0.07); if (up) [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, 0.25 + i * 0.09, 0.6, 0.06)); }
document.addEventListener("pointerdown", () => { if (actx && actx.state === "suspended") actx.resume(); }, { passive: true });

/* ---------- notifications ---------- */
function notify(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const opts = { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "tritide-shift", renotify: true };
  const fallback = () => { try { new Notification(title, opts); } catch (e) { /* e.g. Android Chrome only allows SW notifications */ } };
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistration().then((r) => (r ? r.showNotification(title, opts) : fallback())).catch(fallback);
  } else fallback();
}

/* ---------- toasts ---------- */
function toast(html, { cls = "", ms = 3200, action = null } = {}) {
  const box = document.getElementById("toasts");
  const el = document.createElement("div"); el.className = `toast glass ${cls}`; el.innerHTML = html;
  if (action) { const b = document.createElement("button"); b.className = "btn small"; b.innerHTML = action.label; b.onclick = () => { action.fn(); kill(); }; el.appendChild(b); }
  box.appendChild(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 400); };
  setTimeout(kill, ms);
}

/* ---------- in-page confirm (native confirm() is blocked in some frames) ---------- */
function ask(msg, yesLabel, onYes) {
  const bg = document.createElement("div"); bg.className = "sheet-bg show"; bg.style.zIndex = 70; bg.style.alignItems = "center";
  bg.innerHTML = `<div class="sheet glass" style="border-radius:26px;max-width:380px;margin:16px"><p style="font-weight:700;margin:0 0 16px">${esc(msg)}</p>
    <div class="btns"><button class="btn small danger" data-yes>${yesLabel}</button><button class="btn small ghost" data-no>${T("cancel")}</button></div></div>`;
  const done = (ok) => { bg.remove(); if (ok) onYes(); };
  bg.addEventListener("click", (e) => { e.stopPropagation(); if (e.target.closest("[data-yes]")) done(true); else if (e.target.closest("[data-no]") || e.target === bg) done(false); });
  document.body.appendChild(bg); bg.querySelector("[data-no]").focus();
}

/* ---------- the tide shift ---------- */
function playShift(pid) {
  applyTheme();
  const ov = document.getElementById("shift");
  document.getElementById("shiftK").textContent = t("shiftTitle");
  const big = document.getElementById("shiftBig"); big.innerHTML = pname(pid);
  document.getElementById("shiftLine").textContent = pick(t("shiftLines"));
  ov.classList.remove("go"); void ov.offsetWidth; ov.classList.add("go");
  chime(pid);
  clearTimeout(playShift._t); playShift._t = setTimeout(() => ov.classList.remove("go"), 3400);
}
function onShift(prev, next) {
  if (state.viewDay === null && (!prev || state.selPeriod === prev.pid || prev.day !== next.day)) state.selPeriod = next.pid;
  if (state.preview) { clearTimeout(state.preview.timer); state.preview = null; }
  const title = `${t("appName")} · ${pnamePlain(next.pid)}`;
  if (S().notify) notify(title, pick(t("shiftLines")));
  if (document.visibilityState === "visible") playShift(next.pid); else state.pendingShift = next.pid;
  render();
}
function previewNext() {
  const cur = shownPid(); const nxt = PIDS[(PIDS.indexOf(cur) + 1) % 3];
  if (state.preview) clearTimeout(state.preview.timer);
  state.preview = { pid: nxt, timer: setTimeout(() => { state.preview = null; applyTheme(); renderHero(); }, 9000) };
  closeSheet(); playShift(nxt); renderHero();
}

/* ---------- ticking ---------- */
let boundaryTimer = null;
function tick() {
  const w = whereIs();
  if (state.where && (w.pid !== state.where.pid || w.day !== state.where.day)) { const prev = state.where; state.where = w; onShift(prev, w); }
  else state.where = w;
  renderHero();
  clearTimeout(boundaryTimer);
  const nb = nextBoundary(); boundaryTimer = setTimeout(tick, Math.min(nb.when - Date.now() + 400, 2 ** 31 - 1));
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  tick();
  if (state.pendingShift) { const p = state.pendingShift; state.pendingShift = null; playShift(p); }
});

/* ---------- entries ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const curDay = () => state.viewDay || whereIs().day;
const entriesFor = (day, pid) => data.entries.filter((e) => e.day === day && (!pid || e.period === pid)).sort((a, b) => a.ts - b.ts);

function addEntry() {
  const text = state.draft.text.trim(); if (!text) { document.getElementById("fText")?.focus(); return; }
  const good = state.draft.good.trim();
  const stat = state.selStat || guessStat(text + " " + good);
  const before = rankOf(totals()[stat]).rank;
  const e = { id: uid(), day: curDay(), period: state.selPeriod, ts: Date.now(), text, good: good || "", stat };
  data.entries.push(e); save();
  const after = rankOf(totals()[stat]).rank;
  state.draft = { text: "", good: "" }; state.selStat = null;
  render();
  const fl = pick(FLAVOR[base()][stat]);
  toast(`<span><span class="t">${esc(fl)}</span>${e.good ? `<br><small>✦ ${T("bonus")} +1</small>` : ""}</span><span class="pts" style="background:${STAT_COLOR[stat]}">+${pts(e)} ${T("stat_" + stat)}</span>`);
  if (after > before) { setTimeout(() => toast(`★ ${T("rankUp")} ${T("stat_" + stat)} → ${T("rank")} ${L(after)}`, { cls: "rank", ms: 4200 }), 700); blip(true); }
  else blip(false);
  maybeNudge();
}
function deleteEntry(id) {
  ask(t("confirmDelete"), T("del"), () => { data.entries = data.entries.filter((e) => e.id !== id); save(); render(); });
}

/* ---------- recap (local, rule-based, free) ---------- */
function recapLines(day) {
  const es = entriesFor(day);
  const lines = [];
  if (!es.length) { lines.push([{ s: t("recapEmpty") }]); return lines; }
  lines.push([{ s: fmt(t("recapIntro"), { date: fmtDay(day), n: es.length }) }]);
  PIDS.forEach((pid) => {
    const n = es.filter((e) => e.period === pid).length;
    const p = periodOf(pid);
    lines.push([{ s: "• " }, { s: pnamePlain(pid), user: !!(p && p.name) }, { s: ": " + n }]);
  });
  const tt = totals(es); const top = STATS.slice().sort((a, b) => tt[b] - tt[a])[0];
  lines.push([{ s: "" }]);
  lines.push([{ s: fmt(t("recapTop"), { stat: statName(top), pts: tt[top] }) }]);
  const goods = es.filter((e) => e.good).slice(0, 6);
  if (goods.length) { lines.push([{ s: "" }]); lines.push([{ s: t("recapGood") }]); goods.forEach((e) => lines.push([{ s: "✦ " }, { s: e.good, user: true }])); }
  lines.push([{ s: "" }]);
  lines.push([{ s: pick(t("recapOutro"), hash(day)) }]);
  return lines;
}
const digitsLatin = (s) => esc(s).replace(/[(+\d][\d\-:()+]*/g, (m) => `<span class="latin">${m}</span>`);
const recapHTML = (day) => recapLines(day).map((l) => l.map((seg) => (seg.user ? `<span class="user">${esc(seg.s)}</span>` : `<span class="t">${digitsLatin(seg.s)}</span>`)).join("")).join("\n");
const recapText = (day) => recapLines(day).map((l) => l.map((s) => s.s).join("")).join("\n");
function aiPrompt(day) {
  const es = entriesFor(day); const st = S().periods;
  let out = t("aiPrompt") + `Date: ${day}\n`;
  PIDS.forEach((pid, i) => {
    out += `\n## ${pnamePlain(pid, "en")} (from ${st[i].start})\n`;
    const list = es.filter((e) => e.period === pid);
    if (!list.length) out += "- (nothing logged)\n";
    list.forEach((e) => { out += `- ${e.text}${e.good ? ` (the good part: ${e.good})` : ""} [${I18N.en["stat_" + e.stat]}]\n`; });
  });
  return out;
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(T("copied"), { ms: 1600 }); return; } catch (e) { /* clipboard API refused: try the fallback below */ }
  try {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); toast(ok ? T("copied") : T("copyFail"), { ms: 2200 });
  } catch (e) { toast(T("copyFail")); }
}

/* ---------- backup ---------- */
const backupPayload = () => ({ app: "tritide", v: 1, exported: new Date().toISOString(), settings: data.settings, entries: data.entries });
function exportData() {
  const payload = backupPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `tritide-backup-${dayKey(new Date())}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  S().lastBackup = Date.now(); save(); if (state.sheet === "settings") openSettings();
}
function validEntry(e) { return e && typeof e.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.day) && PIDS.includes(e.period) && typeof e.text === "string" && STATS.includes(e.stat); }
function importData(file) {
  const r = new FileReader();
  r.onload = () => {
    let d; try { d = JSON.parse(r.result); } catch (e) { d = null; }
    if (!d || d.app !== "tritide" || !Array.isArray(d.entries)) { toast(T("importBad")); return; }
    const have = new Set(data.entries.map((e) => e.id)); let n = 0;
    d.entries.forEach((e) => { if (validEntry(e) && !have.has(e.id)) { data.entries.push({ id: e.id, day: e.day, period: e.period, ts: Number(e.ts) || Date.now(), text: e.text.slice(0, 500), good: String(e.good || "").slice(0, 500), stat: e.stat }); n++; } });
    if (n && data.entries.length === n && d.settings && Array.isArray(d.settings.periods) && d.settings.periods.length === 3) data.settings.periods = d.settings.periods; // fresh device: adopt periods
    save(); render(); if (state.sheet === "settings") openSettings();
    toast(fmt(esc(t("importDone")), { n: L(n) }));
  };
  r.readAsText(file);
}
function maybeNudge() {
  if (state.nudged || data.entries.length < 5) return;
  const week = 7 * 864e5; const first = Math.min(...data.entries.map((e) => e.ts));
  const due = S().lastBackup ? Date.now() - S().lastBackup > week : Date.now() - first > week;
  if (due) { state.nudged = true; toast(T("backupNudge"), { ms: 9000, action: { label: T("exportBtn"), fn: exportData } }); }
}

/* ---------- owner logo + credits ---------- */
// YOUR LOGO GOES HERE: the image path comes from config.js (CFG.logo).
function logoBox(big = false) {
  const inner = CFG.logo ? `<img src="${esc(CFG.logo)}" alt="${esc(CFG.logoAlt || CFG.owner)}">` : `<span class="logo-ph latin">LOGO</span>`;
  const link = safeUrl(CFG.logoLink);
  return `<div class="logo-frame ${CFG.logoBacking === "dark" ? "dark" : ""} ${big ? "big" : ""}">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${inner}</a>` : inner}</div>`;
}
function wireLogos(root = document) { // swap a missing/broken logo for a tidy placeholder
  root.querySelectorAll(".logo-frame img").forEach((img) => {
    const fail = () => { const ph = document.createElement("span"); ph.className = "logo-ph latin"; ph.textContent = "LOGO"; img.replaceWith(ph); };
    if (img.complete && img.naturalWidth === 0) fail(); else img.addEventListener("error", fail, { once: true });
  });
}
const ownerLine = () => `${T("madeBy")} <b class="latin">${esc(CFG.owner)}</b> · <span class="latin">© ${esc(CFG.year)}</span>`;
const licenseLine = () => `${T("openSource")} <span class="latin">(MIT License)</span>${safeUrl(CFG.repoUrl) ? ` · <a href="${esc(safeUrl(CFG.repoUrl))}" target="_blank" rel="noopener">${T("sourceCode")}</a>` : ""}`;
function creditsHTML() {
  return `<footer class="card glass credits">
    ${logoBox()}
    <div><span class="ai-badge">⚠ ${T("aiBadge")}</span>
      <div class="made">${ownerLine()}</div>
      <div class="note">${T("aiNotice")}</div>
      <div class="note">${licenseLine()}</div></div>
  </footer>`;
}

/* ---------- render: main ---------- */
const app = document.getElementById("app");
function renderHero() {
  const el = document.getElementById("hero"); if (!el) return;
  const pid = shownPid(); const nb = nextBoundary();
  el.querySelector(".orb").innerHTML = ICON[pid];
  el.querySelector(".pname").innerHTML = pname(pid);
  el.querySelector(".count").innerHTML = state.preview ? `${T("previewShift")}` :
    `<b class="latin">${fmtLeft(nb.when - Date.now())}</b> ${T("until")} ${pname(PIDS[nb.idx])} <span class="latin">(${fmtStart(S().periods[nb.idx].start)})</span>`;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("cur", state.viewDay === null && b.dataset.p === whereIs().pid));
}
function render() {
  applyTheme();
  const w = whereIs(); if (!state.selPeriod) state.selPeriod = w.pid;
  const day = curDay(); const st = streak(); const tt = totals();
  const focused = document.activeElement && document.activeElement.id;

  app.innerHTML = `
  <header class="top glass">
    ${ICON.logo}
    <div class="brand"><h1>${T("appName")}</h1><div class="sub">${base() === "tp" ? L(fmtDay(w.day)) : esc(fmtDay(w.day))}</div></div>
    ${st ? `<div class="streak">🔥 ${L(st)} ${T("streak")}</div>` : ""}
  </header>

  <section class="hero glass card" id="hero">
    <div class="orb"></div>
    <div><div class="label">${T("now")}</div><div class="pname"></div><div class="count"></div></div>
  </section>

  <div class="viewing-bar glass ${state.viewDay ? "show" : ""}">
    <span>${T("viewing")}: <b>${state.viewDay ? (base() === "tp" ? L(state.viewDay) : esc(fmtDay(state.viewDay))) : ""}</b></span>
    <button class="btn small ghost" data-act="today">${T("backToToday")}</button>
  </div>

  <div class="tabs" role="tablist">
    ${PIDS.map((pid, i) => `<button class="tab ${state.selPeriod === pid ? "sel" : ""}" role="tab" aria-selected="${state.selPeriod === pid}" data-p="${pid}">
      ${pname(pid)}<span class="n latin">${fmtStart(S().periods[i].start)} · ${entriesFor(day, pid).length}</span></button>`).join("")}
  </div>

  <section class="card glass">
    <label class="f" for="fText">${T("whatDid")}</label>
    <input class="in" id="fText" maxlength="500" autocomplete="off" placeholder="${esc(t("whatDidPh"))}" value="${esc(state.draft.text)}">
    <label class="f" for="fGood">${T("goodPart")}</label>
    <input class="in" id="fGood" maxlength="500" autocomplete="off" placeholder="${esc(t("goodPartPh"))}" value="${esc(state.draft.good)}">
    <label class="f">${T("stat")}</label>
    <div class="chips">
      <button class="chip ${state.selStat === null ? "sel" : ""}" data-stat="">✨ ${T("auto")}</button>
      ${STATS.map((s) => `<button class="chip ${state.selStat === s ? "sel" : ""}" data-stat="${s}"><i style="background:${STAT_COLOR[s]}"></i>${T("stat_" + s)}</button>`).join("")}
    </div>
    <button class="btn wide" data-act="add">${T("logIt")} ✦</button>
  </section>

  <section class="card glass">
    <h2>${pname(state.selPeriod)} <span class="latin" style="font-size:.8rem;font-weight:600;color:var(--ink-soft)">${entriesFor(day, state.selPeriod).length}</span></h2>
    ${listHTML(entriesFor(day, state.selPeriod))}
  </section>

  <section class="card glass">
    <h2>${T("stats")}</h2>
    ${STATS.map((s) => { const r = rankOf(tt[s]); const pct = Math.round((r.cur / r.need) * 100);
      return `<div class="stat-row"><span>${T("stat_" + s)}</span><div class="bar" role="progressbar" aria-label="${esc(statName(s))}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(4, pct)}%;background:linear-gradient(180deg,${STAT_COLOR[s]}cc,${STAT_COLOR[s]})"></span></div><span class="rk">${T("rank")} ${L(r.rank)} · ${L(r.need - r.cur)} ${T("toNext")}</span></div>`; }).join("")}
  </section>
  <p class="hint">✦ ${T("tagline")} ✦<br>${T("install")}</p>
  ${creditsHTML()}`;

  renderHero(); renderDock(); wireLogos(app);
  if (focused && document.getElementById(focused)) document.getElementById(focused).focus();
}
function listHTML(es) {
  if (!es.length) return `<div class="empty">${T("nothingYet")}</div>`;
  return `<ul class="entries">${es.map((e) => `
    <li class="entry">
      <span class="dot" style="background:linear-gradient(180deg,${STAT_COLOR[e.stat]}aa,${STAT_COLOR[e.stat]})">+${pts(e)}</span>
      <div class="body"><div class="txt user">${esc(e.text)}</div>${e.good ? `<div class="good user">${esc(e.good)}</div>` : ""}
        <div class="meta">${L(fmtClock(e.ts))} · ${T("stat_" + e.stat)}</div></div>
      <button class="x" data-del="${e.id}" aria-label="${esc(t("del"))}">×</button>
    </li>`).join("")}</ul>`;
}
function renderDock() {
  const d = document.getElementById("dock");
  const btn = (act, icon, label) => `<button class="iconbtn ${state.sheet === act || (act === "home" && !state.sheet) ? "on" : ""}" data-act="${act}">${ICON[icon]}${T(label)}</button>`;
  d.innerHTML = btn("home", "home", "today") + btn("history", "history", "history") + btn("recap", "recap", "recap") + btn("settings", "gear", "settings");
}

/* ---------- sheets ---------- */
const sheetBg = document.getElementById("sheetBg"), sheet = document.getElementById("sheet");
function openSheet(name, html) { state.sheet = name; sheetBg.setAttribute("aria-label", t(name === "welcome" ? "welcome" : name)); sheet.innerHTML = html; sheetBg.classList.add("show"); renderDock(); wireLogos(sheet); }
function closeSheet() { state.sheet = null; sheetBg.classList.remove("show"); renderDock(); }
sheetBg.addEventListener("click", (e) => { if (e.target === sheetBg && S().onboarded) closeSheet(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.sheet && S().onboarded) closeSheet(); });
const head = (k) => `<h2>${T(k)}<button class="btn small ghost" data-act="close">${T("close")}</button></h2>`;

function openHistory() {
  const byDay = {}; data.entries.forEach((e) => { (byDay[e.day] = byDay[e.day] || [0, 0, 0])[PIDS.indexOf(e.period)]++; });
  const days = Object.keys(byDay).sort().reverse();
  openSheet("history", head("history") + (days.length ? days.map((k) => `
    <button class="day-item glass" data-day="${k}">
      <span><b>${base() === "tp" ? L(k) : esc(fmtDay(k, false))}</b><br><small>${L(byDay[k].reduce((a, b) => a + b, 0))} ${T("entries")}</small></span>
      <span class="pdots">${byDay[k].map((n, i) => `<i class="pd-${"men"[i]} ${n ? "" : "zero"} latin">${n}</i>`).join("")}</span>
    </button>`).join("") : `<div class="empty">${T("noDays")}</div>`));
}
function openRecap() {
  const day = curDay();
  openSheet("recap", head("recap") + `<pre class="recap">${recapHTML(day)}</pre>
    <div class="btns"><button class="btn small" data-act="copyRecap">${T("copyRecap")}</button><button class="btn small ghost" data-act="copyPrompt">${T("copyPrompt")}</button></div>`);
}
function periodsEditor() {
  return `${S().periods.map((p, i) => `
    <div class="prow">
      <input class="in" id="pn${i}" maxlength="24" placeholder="${esc(I18N[base()]["period_" + p.id])}" value="${esc(p.name)}" aria-label="${esc(t("name"))}">
      <input class="in latin" id="ps${i}" type="time" value="${p.start}" aria-label="${esc(t("startsAt"))}">
    </div>`).join("")}<div class="err" id="perr"></div>`;
}
function readPeriods() {
  const ps = S().periods.map((p, i) => ({ id: p.id, name: document.getElementById("pn" + i).value.trim(), start: document.getElementById("ps" + i).value || p.start }));
  const m = ps.map((p) => toMin(p.start));
  if (!(m[0] < m[1] && m[1] < m[2])) { document.getElementById("perr").textContent = t("badOrder"); return false; }
  S().periods = ps; save(); state.where = whereIs(); state.selPeriod = state.viewDay ? state.selPeriod : state.where.pid; render(); tick(); return true;
}
const toggle = (id, on, label) => `<div class="row"><span class="grow" id="${id}L">${T(label)}</span><label class="toggle"><input type="checkbox" id="${id}" aria-labelledby="${id}L" ${on ? "checked" : ""}><span></span></label></div>`;
const langSelect = () => `<select class="in latin" id="sLang" aria-label="${esc(t("language"))}" style="margin:0">
  ${["en", "tp-sp", "tp-sl"].map((v) => `<option value="${v}" ${S().lang === v ? "selected" : ""}>${esc(I18N.en["lang_" + v.replace("-", "_")])}</option>`).join("")}</select>`;
function openSettings() {
  const nsupport = "Notification" in window;
  openSheet("settings", head("settings") + `
    <h3>${T("language")}</h3>${langSelect()}
    <h3>${T("periods")}</h3><p class="help">${T("periodsHelp")}</p>${periodsEditor()}
    <button class="btn small" data-act="savePeriods">${T("save")}</button>
    <h3>${T("prefs")}</h3>
    ${toggle("sH24", S().h24, "clock24")}${toggle("sSound", S().sound, "sound")}${toggle("sCalm", S().calm, "reduceMotion")}
    ${toggle("sNotify", S().notify && nsupport && Notification.permission === "granted", "notify")}
    <p class="help">${T("notifyHelp")}</p><div class="err" id="nerr">${nsupport ? (Notification.permission === "denied" ? esc(t("notifyDenied")) : "") : esc(t("notifyUnsupported"))}</div>
    <div class="btns"><button class="btn small ghost" data-act="testNotify">${T("testNotify")}</button><button class="btn small ghost" data-act="preview">${T("previewShift")}</button></div>
    <h3>${T("data")}</h3><p class="help">${T("privacy")}</p>
    <p class="help">${T("lastBackup")}: ${S().lastBackup ? L(new Date(S().lastBackup).toLocaleString()) : T("never")}</p>
    <div class="btns"><button class="btn small" data-act="export">${T("exportBtn")}</button><button class="btn small ghost" data-act="copyBackup">${T("copyBackup")}</button><button class="btn small ghost" data-act="import">${T("importBtn")}</button><button class="btn small danger" data-act="wipe">${T("deleteAll")}</button></div>
    <h3>${T("about")}</h3>
    <div class="welcome-logo">${logoBox(true)}</div>
    <p class="help"><span class="ai-badge">⚠ ${T("aiBadge")}</span><br>${T("aiNotice")}</p>
    <p class="help">${ownerLine()}<br>${licenseLine()}</p>
    <p class="help">${T("aboutLead")} <span class="latin">Source Sans 3 (OFL 1.1) · nasin nanpa, jan Itan (MIT)</span></p>`);
}
function openWelcome() {
  openSheet("welcome", `<div class="welcome-logo">${logoBox(true)}</div><h2>${T("welcome")}</h2><p>${T("welcomeText")}</p>
    <h3>${T("language")}</h3>${langSelect()}
    <h3>${T("periods")}</h3>${periodsEditor()}
    <p class="help">${T("privacy")}</p>
    <p class="help"><span class="ai-badge">⚠ ${T("aiBadge")}</span> ${ownerLine()}. ${licenseLine()}</p>
    <button class="btn wide" data-act="startApp">${T("start")} ✦</button>`);
}

/* ---------- events ---------- */
document.addEventListener("input", (e) => {
  if (e.target.id === "fText") state.draft.text = e.target.value;
  if (e.target.id === "fGood") state.draft.good = e.target.value;
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target.id === "fText" || e.target.id === "fGood")) { e.preventDefault(); addEntry(); } });
document.addEventListener("change", async (e) => {
  const id = e.target.id;
  if (id === "sLang") { S().lang = e.target.value; save(); render(); state.sheet === "welcome" ? openWelcome() : openSettings(); }
  if (id === "sH24") { S().h24 = e.target.checked; save(); render(); }
  if (id === "sSound") { S().sound = e.target.checked; save(); if (S().sound) chime(shownPid()); }
  if (id === "sCalm") { S().calm = e.target.checked; save(); applyTheme(); }
  if (id === "sNotify") {
    const err = document.getElementById("nerr");
    if (!e.target.checked) { S().notify = false; save(); return; }
    if (!("Notification" in window)) { e.target.checked = false; err.textContent = t("notifyUnsupported"); return; }
    let p = Notification.permission; if (p === "default") { try { p = await Notification.requestPermission(); } catch (x) { p = "denied"; } }
    if (p !== "granted") { e.target.checked = false; S().notify = false; err.textContent = t("notifyDenied"); save(); return; }
    S().notify = true; err.textContent = ""; save();
  }
  if (id === "importFile" && e.target.files[0]) { importData(e.target.files[0]); e.target.value = ""; }
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act],[data-p],[data-stat],[data-del],[data-day]"); if (!el) return;
  if (el.dataset.p && el.classList.contains("tab")) { state.selPeriod = el.dataset.p; render(); return; }
  if (el.dataset.stat !== undefined && el.classList.contains("chip")) { state.selStat = el.dataset.stat || null; render(); return; }
  if (el.dataset.del) { deleteEntry(el.dataset.del); return; }
  if (el.dataset.day) { state.viewDay = el.dataset.day === whereIs().day ? null : el.dataset.day; const es = entriesFor(el.dataset.day); state.selPeriod = es.length ? es[es.length - 1].period : "morning"; closeSheet(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  switch (el.dataset.act) {
    case "add": addEntry(); break;
    case "today": state.viewDay = null; state.selPeriod = whereIs().pid; render(); break;
    case "home": closeSheet(); break;
    case "history": openHistory(); break;
    case "recap": openRecap(); break;
    case "settings": openSettings(); break;
    case "close": closeSheet(); break;
    case "copyRecap": copy(recapText(curDay())); break;
    case "copyPrompt": copy(aiPrompt(curDay())); break;
    case "savePeriods": if (readPeriods()) toast(T("save") + " ✓", { ms: 1400 }); break;
    case "testNotify":
      if ("Notification" in window && Notification.permission === "granted") notify(t("appName"), pick(t("shiftLines")));
      else document.getElementById("nerr").textContent = "Notification" in window ? t("notifyDenied") : t("notifyUnsupported");
      chime(shownPid()); break;
    case "preview": previewNext(); break;
    case "export": exportData(); break;
    case "import": document.getElementById("importFile").click(); break;
    case "wipe": ask(t("confirmDeleteAll"), T("deleteAll"), () => { const lang = S().lang; data.entries = []; data.settings = Object.assign(DEFAULTS(), { lang, onboarded: true }); save(); state.viewDay = null; state.selPeriod = null; render(); openSettings(); }); break;
    case "copyBackup": copy(JSON.stringify(backupPayload())); S().lastBackup = Date.now(); save(); break;
    case "startApp": if (readPeriods()) { S().onboarded = true; save(); closeSheet(); playShift(whereIs().pid); } break;
  }
});

/* ---------- boot ---------- */
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
makeBackdrop();
state.where = whereIs();
render();
tick();
setInterval(tick, 10000);
if (document.fonts && document.fonts.load) document.fonts.load('1em "nasin-nanpa"', "toki").catch(() => {});
if (!S().onboarded) openWelcome(); else maybeNudge();

// tiny debug hook for testing: window.__tritide
window.__tritide = { data, state, whereIs, previewNext, playShift, render };
})();
