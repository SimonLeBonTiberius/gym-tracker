"use strict";
const $ = s => document.querySelector(s);
const KEY = "gymtracker.v1", TKEY = "gymtracker.timer";
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = v => v.toLocaleString("it-IT", { maximumFractionDigits: 2 });
const signed = d => Math.abs(d) < .05 ? "0" : (d > 0 ? "+" : "−") + fmt(Math.abs(d));
const tone = d => Math.abs(d) < .05 ? "mut" : d > 0 ? "up" : "down";
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clock = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const ROLE = { fundamental: ["Fondamentale", "FOND."], complementary: ["Complementare", "COMP."] };

// ---------- Dati ----------
const num = (v, d, lo, hi) => typeof v === "number" && isFinite(v) ? clamp(v, lo, hi) : d;
const arr = v => Array.isArray(v) ? v : [];
// Riporta a una forma valida sia i dati salvati sia un backup importato.
function normalize(s) {
  if (!s || !Array.isArray(s.days) || !Array.isArray(s.history)) return null;
  return {
    goal: Object.hasOwn(GOALS, s.goal) ? s.goal : "hypertrophy",
    month: Math.round(num(s.month, 1, 1, 6)),
    applied: s.applied && Object.hasOwn(GOALS, s.applied.goal) ? { goal: s.applied.goal, month: Math.round(num(s.applied.month, 1, 1, 6)) } : null,
    days: s.days.map(d => ({ title: String(d?.title ?? "Giorno"), exercises: arr(d?.exercises).map(e => ({
      name: String(e?.name ?? "Esercizio"), role: e?.role === "complementary" ? "complementary" : "fundamental",
      rest: Math.round(num(e?.rest, 90, 5, 900)), mult: num(e?.mult, 1, .1, 5),
      ...(Number.isFinite(e?.base) && Number.isFinite(e?.scaled) ? { base: e.base, scaled: e.scaled } : {}),
      sets: arr(e?.sets).map(x => ({ reps: Math.round(num(x?.reps, 0, 0, 999)), kg: num(x?.kg, 0, 0, 9999), done: !!x?.done }))
    })) })),
    history: s.history.filter(h => h && !isNaN(new Date(h.date))).map(h => ({
      date: new Date(h.date).toISOString(), title: String(h.title ?? ""),
      volume: num(h.volume, 0, 0, 1e9), done: num(h.done, 0, 0, 1e4), total: num(h.total, 0, 0, 1e4),
      exercises: arr(h.exercises).map(e => ({ name: String(e?.name ?? ""), done: num(e?.done, 0, 0, 1e4), total: num(e?.total, 0, 0, 1e4), volume: num(e?.volume, 0, 0, 1e9), max: num(e?.max, 0, 0, 9999) }))
    })).sort((a, b) => b.date.localeCompare(a.date))
  };
}
function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
let S = normalize(load(KEY)) || { goal: "hypertrophy", month: 1, applied: null, days: sampleDays(), history: [] };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Salvataggio non riuscito: memoria non disponibile"); }
}

// ---------- Calcoli ----------
const vol = s => s.reps * s.kg;
const exDone = e => sum(e.sets.filter(s => s.done), vol);
const exPlan = e => sum(e.sets, vol);
const anyDone = e => e.sets.some(s => s.done);
const exVol = e => anyDone(e) ? exDone(e) : exPlan(e);
const exMax = e => Math.max(0, ...(anyDone(e) ? e.sets.filter(s => s.done) : e.sets).map(s => s.kg));
const dayDone = d => sum(d.exercises, exDone);
const dayPlan = d => sum(d.exercises, exPlan);
const dayVol = d => d.exercises.some(anyDone) ? dayDone(d) : dayPlan(d);
const doneSets = d => sum(d.exercises, e => e.sets.filter(s => s.done).length);
const allSets = d => sum(d.exercises, e => e.sets.length);
const phase = () => PHASES[S.goal][S.month - 1];
const lastFor = title => S.history.find(h => same(h.title, title));

// Il peso di riferimento (100%) resta memorizzato: cambiare mese più volte non accumula i moltiplicatori.
function applyPhase() {
  const p = phase();
  for (const d of S.days) for (const e of d.exercises) {
    const r = p[e.role], cur = e.sets.length ? Math.max(...e.sets.map(s => s.kg)) : 20;
    const base = e.base !== undefined && cur === e.scaled ? e.base : cur / e.mult;
    const kg = base > 0 ? Math.round(Math.max(2.5, base * r.mult) * 2) / 2 : 0;
    Object.assign(e, { base, scaled: kg, mult: r.mult, rest: r.rest, sets: Array.from({ length: r.sets }, () => ({ reps: r.reps, kg, done: false })) });
  }
  S.applied = { goal: S.goal, month: S.month };
}
// Nello storico finiscono solo le serie davvero completate.
function logSession(d) {
  S.history.unshift({
    date: new Date().toISOString(), title: d.title, volume: dayDone(d), done: doneSets(d), total: allSets(d),
    exercises: d.exercises.map(e => ({ name: e.name, done: e.sets.filter(s => s.done).length, total: e.sets.length, volume: exDone(e), max: anyDone(e) ? exMax(e) : 0 }))
  });
  for (const e of d.exercises) for (const s of e.sets) s.done = false;
}

// ---------- Schermate ----------
let tab = "days", openDay = null;
const F = { ex: "", day: "", metric: "volume" };
const ICON = {
  days: '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v5M16 2v5"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const seg = (act, items, cur, label) => `<div class="seg" role="group" aria-label="${label}">${items.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v == cur}">${t}</button>`).join("")}</div>`;

function viewDays() {
  const p = phase();
  return `<header><h1>Schede Pesi</h1><button class="plus" data-act="newDay" aria-label="Nuovo giorno">+</button></header>
  <div class="card"><div class="b">${GOALS[S.goal].title} • Mese ${S.month}/6</div>
  <p class="xs mut">Fond. ${p.fundamental.range} (${p.fundamental.rest}s) • Comp. ${p.complementary.range} (${p.complementary.rest}s)</p></div>
  ${S.days.map((d, i) => {
    const l = lastFor(d.title), delta = l && dayVol(d) - l.volume;
    return `<div class="card daycard"><button class="open" data-act="open" data-d="${i}"><h3>${esc(d.title)}</h3>
    <p class="sm mut num">${doneSets(d)}/${allSets(d)} serie • Carico: ${fmt(dayVol(d))} kg</p>
    ${l ? `<p class="xs num ${tone(delta)}">Ultima sessione: ${fmt(l.volume)} kg (${signed(delta)} kg)</p>` : ""}</button>
    <button class="x" data-act="delDay" data-d="${i}" aria-label="Elimina ${esc(d.title)}">×</button></div>`;
  }).join("") || '<div class="card mut">Nessuna scheda. Tocca + per crearne una.</div>'}`;
}

function viewSet(s, n, at) {
  return `<div class="set"><button class="check" data-act="check" ${at} data-s="${n}" aria-pressed="${s.done}" aria-label="Serie ${n + 1} completata"><i>${s.done ? "✓" : ""}</i></button><span class="sm b">S${n + 1}</span>
  <label class="f"><input inputmode="decimal" autocomplete="off" data-in="kg" ${at} data-s="${n}" value="${String(s.kg).replace(".", ",")}" aria-label="Peso serie ${n + 1}">kg</label>
  <label class="f"><input inputmode="numeric" autocomplete="off" data-in="reps" ${at} data-s="${n}" value="${s.reps}" aria-label="Ripetizioni serie ${n + 1}">rep</label>
  <button class="x" data-act="delSet" ${at} data-s="${n}" aria-label="Elimina serie ${n + 1}">×</button></div>`;
}
function viewExercise(e, x, last) {
  const pr = last?.exercises.find(h => same(h.name, e.name) && h.done > 0), at = `data-e="${x}"`;
  return `<section class="card"><div class="row"><h3>${esc(e.name)}</h3><button class="x" data-act="delEx" ${at} aria-label="Elimina ${esc(e.name)}">×</button></div>
  <div class="row xs mut num"><span class="badge ${e.role === "fundamental" ? "" : "c"}">${ROLE[e.role][1]}</span><span data-live="v${x}">${fmt(exDone(e))} kg completati</span></div>
  ${e.sets.map((s, n) => viewSet(s, n, at)).join("")}
  ${pr ? `<div class="xs num" data-live="c${x}" style="margin-top:10px"><div class="row mut"><span>Ultima sessione</span><span>${fmt(pr.volume)} kg • Max ${fmt(pr.max)} kg</span></div>
    <div class="row b ${tone(exVol(e) - pr.volume)}"><span>Confronto</span><span>${signed(exVol(e) - pr.volume)} kg (Max ${signed(exMax(e) - pr.max)} kg)</span></div></div>` : ""}
  <div class="row" style="margin-top:12px"><button class="pill" data-act="addSet" ${at}>+ Serie</button><button class="pill orange" data-act="rest" ${at}>Recupero ${e.rest}s</button></div></section>`;
}
function viewDay(i) {
  const d = S.days[i], l = lastFor(d.title), delta = l && dayVol(d) - l.volume;
  return `<button class="back" data-act="back">‹ Schede</button>
  <header><h1>${esc(d.title)}</h1><button class="plus" data-act="newEx" aria-label="Nuovo esercizio">+</button></header>
  <div class="card"><div data-live="tot"><div class="sm mut">Carico totale giornata</div>
    <div class="big num">${fmt(dayDone(d))} kg completati</div>
    <p class="xs mut num">Con tutte le serie previste: ${fmt(dayPlan(d))} kg</p>
    ${l ? `<p class="sm b num ${tone(delta)}">Rispetto all'ultima sessione (${fmt(l.volume)} kg): ${signed(delta)} kg</p>` : '<p class="xs mut">Nessuna sessione precedente salvata per questa giornata</p>'}</div>
    <button class="btn green" data-act="log">Salva sessione nello Storico</button></div>
  ${d.exercises.map((e, x) => viewExercise(e, x, l)).join("") || '<div class="card mut">Nessun esercizio. Tocca + per aggiungerne uno.</div>'}`;
}

function viewPlan() {
  const p = phase(), line = r => `${r.range} • ${r.sets} × ${r.reps} • Rec ${r.rest}s`;
  const isOn = S.applied && S.applied.goal === S.goal && S.applied.month === S.month;
  return `<header><h1>Progetto 6 Mesi</h1></header>
  <h2>Obiettivo</h2><div class="card">${seg("goal", Object.entries(GOALS).map(([k, g]) => [k, g.short]), S.goal, "Obiettivo")}
  <p class="sm mut" style="margin-top:10px">${GOALS[S.goal].subtitle}</p></div>
  <h2>Mese</h2><div class="card">${seg("month", [1, 2, 3, 4, 5, 6].map(m => [m, m]), S.month, "Mese")}</div>
  <h2>${p.weeks}</h2><div class="card"><h3>${p.title}</h3><p class="sm mut">${p.focus}</p>
  <p class="b sm" style="margin-top:12px">Fondamentali</p><p class="sm mut num">${line(p.fundamental)}</p>
  <p class="b sm" style="margin-top:8px">Complementari</p><p class="sm mut num">${line(p.complementary)}</p>
  <button class="btn" data-act="apply">${isOn ? "Riapplica" : "Applica"} mese ${S.month} alle schede</button></div>
  <h2>Regole del mese</h2><ul class="card sm">${p.rules.map(r => `<li>${r}</li>`).join("")}</ul>
  <h2>Panoramica</h2><ul class="card">${PHASES[S.goal].map(q => `<li><div class="sm ${q.month === S.month ? "b" : ""}">Mese ${q.month}: ${q.title}${q.month === S.month ? " ✓" : ""}</div>
  <div class="xs mut">${q.weeks} • Fond. ${q.fundamental.range} (${q.fundamental.rest}s) • Comp. ${q.complementary.range} (${q.complementary.rest}s)</div></li>`).join("")}</ul>`;
}

const uniq = names => names.reduce((a, n) => a.some(x => same(x, n)) ? a : [...a, n], []);
let points = [];
function viewHistory() {
  const backup = `<h2>Backup</h2><div class="card"><p class="sm mut" style="margin-top:0">I dati restano solo su questo telefono. Esportali ogni tanto per non perderli.</p>
  <div class="row"><button class="pill" data-act="export">Esporta</button><button class="pill" data-act="import">Importa</button></div></div>`;
  if (!S.history.length) return `<header><h1>Storico</h1></header><div class="card"><h3>Nessun allenamento salvato</h3><p class="sm mut">Apri una giornata, spunta le serie fatte e tocca "Salva sessione nello Storico".</p></div>${backup}`;
  const days = uniq(S.history.map(h => h.title)), exs = uniq(S.history.flatMap(h => h.exercises.filter(e => e.done).map(e => e.name)));
  if (!days.includes(F.day)) F.day = "";
  if (!exs.includes(F.ex)) F.ex = "";
  points = S.history.flatMap(h => {
    if (!F.ex) return !F.day || same(h.title, F.day) ? [{ t: +new Date(h.date), v: h.volume }] : [];
    const e = h.exercises.find(e => same(e.name, F.ex) && e.done);
    return e ? [{ t: +new Date(h.date), v: F.metric === "max" ? e.max : e.volume }] : [];
  }).reverse();
  const opt = (v, t, c) => `<option value="${esc(v)}" ${v === c ? "selected" : ""}>${esc(t)}</option>`;
  return `<header><h1>Storico</h1></header><div class="card">
  <label class="field" style="margin-top:0"><span>Mostra</span><select data-f="ex">${opt("", "Totale giornata", F.ex)}${exs.map(n => opt(n, n, F.ex)).join("")}</select></label>
  ${F.ex ? `<div style="margin-top:12px">${seg("metric", [["volume", "Carico (kg)"], ["max", "Peso max (kg)"]], F.metric, "Metrica")}</div>`
    : `<label class="field"><span>Giornata</span><select data-f="day">${opt("", "Tutte", F.day)}${days.map(n => opt(n, n, F.day)).join("")}</select></label>`}
  <div class="row" style="margin-top:14px"><div><div class="xs mut">Media</div><div class="b num">${fmt(Math.round(sum(points, p => p.v) / points.length * 10) / 10)} kg</div></div>
  <div style="text-align:right"><div class="xs mut">Picco</div><div class="b num">${fmt(Math.max(...points.map(p => p.v)))} kg</div></div></div>${chart()}</div>
  <h2>Sessioni</h2>${S.history.map((h, i) => `<section class="card"><div class="row"><div><h3>${esc(h.title)}</h3><div class="xs mut">${new Date(h.date).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" })}</div></div>
  <button class="x" data-act="delHist" data-h="${i}" aria-label="Elimina sessione">×</button></div>
  <div class="row num"><span class="b">${fmt(h.volume)} kg</span><span class="sm mut">${h.done}/${h.total} serie</span></div>
  <ul style="margin-top:6px">${h.exercises.map(e => `<li class="row sm"><span>${esc(e.name)}</span><span class="mut num" style="text-align:right">${e.done ? `${fmt(e.volume)} kg • Max ${fmt(e.max)}` : "Saltato"}</span></li>`).join("")}</ul></section>`).join("")}${backup}`;
}

// ---------- Grafico ----------
const G = { w: 350, h: 190, l: 46, r: 14, t: 26, b: 24 };
let xy = [];
const shortDate = t => new Date(t).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
function chart() {
  let lo = Math.min(...points.map(p => p.v)), hi = Math.max(...points.map(p => p.v));
  const raw = Math.max(hi - lo, hi * .1, 1) / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find(k => k * mag >= raw) * mag;
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step; if (hi <= lo) hi = lo + step;
  const t0 = points[0].t, t1 = points.at(-1).t, y = v => G.h - G.b - (v - lo) / (hi - lo) * (G.h - G.t - G.b), mid = (G.l + G.w - G.r) / 2;
  xy = points.map(p => [t1 === t0 ? mid : G.l + 6 + (p.t - t0) / (t1 - t0) * (G.w - G.r - G.l - 12), y(p.v)]);
  let grid = "";
  for (let v = lo; v <= hi + step / 2; v += step) grid += `<line class="grid" x1="${G.l}" x2="${G.w - G.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${G.l - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  const dates = shortDate(t0) === shortDate(t1) ? `<text x="${mid}" y="${G.h - 5}" text-anchor="middle">${shortDate(t0)}</text>`
    : `<text x="${G.l}" y="${G.h - 5}">${shortDate(t0)}</text><text x="${G.w - G.r}" y="${G.h - 5}" text-anchor="end">${shortDate(t1)}</text>`;
  return `<svg class="chart" id="chart" viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="Andamento in kg su ${points.length} sessioni; i valori sono nell'elenco sotto">${grid}${dates}<g id="sel">${mark(points.length - 1)}</g>
  <path class="ln" d="M${xy.map(p => p.join(" ")).join("L")}"/>${xy.map(p => `<circle class="pt" cx="${p[0]}" cy="${p[1]}" r="5"/>`).join("")}</svg>`;
}
function mark(i) {
  const x = xy[i][0];
  return `<line class="cross" x1="${x}" x2="${x}" y1="${G.t - 6}" y2="${G.h - G.b}"/><text class="val" x="${clamp(x, G.l + 50, G.w - 64)}" y="13" text-anchor="middle">${shortDate(points[i].t)}: ${fmt(points[i].v)} kg</text>`;
}
function pick(ev) {
  const c = ev.target.closest?.("#chart"); if (!c) return;
  const r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * G.w;
  $("#sel").innerHTML = mark(xy.reduce((b, p, i) => Math.abs(p[0] - x) < Math.abs(xy[b][0] - x) ? i : b, 0));
}
document.addEventListener("pointermove", pick);
document.addEventListener("pointerdown", pick);

// ---------- Render ----------
const view = () => tab === "plan" ? viewPlan() : tab === "history" ? viewHistory() : openDay !== null && S.days[openDay] ? viewDay(openDay) : viewDays();
function render(top) {
  $("#main").innerHTML = view();
  $("#tabs").innerHTML = [["days", "Schede"], ["plan", "Piano 6M"], ["history", "Storico"]].map(([k, t]) => `<button data-act="tab" data-v="${k}" ${tab === k ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${t}</button>`).join("");
  if (top) scrollTo(0, 0);
}
// Mentre si scrive aggiorna solo i totali, così il campo non perde il cursore.
function refreshLive() {
  const t = document.createElement("template"); t.innerHTML = view();
  for (const n of [...t.content.querySelectorAll("[data-live]")]) $(`#main [data-live="${n.dataset.live}"]`)?.replaceWith(n);
}
let toastT;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3000); }

// ---------- Timer: si basa sull'orario di fine, quindi resta giusto anche dopo il blocco schermo ----------
let T = load(TKEY), audio, lock;
if (!T || typeof T.left !== "number" || typeof T.total !== "number") T = null;
const left = () => !T ? 0 : T.end ? Math.max(0, Math.ceil((T.end - Date.now()) / 1000)) : T.left;
const keepT = () => { try { T ? localStorage.setItem(TKEY, JSON.stringify(T)) : localStorage.removeItem(TKEY); } catch {} };
function unlockAudio() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} }
function beep() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (let i = 0; i < 3; i++) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .28;
    o.frequency.value = 880; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .22);
  }
}
// Tiene lo schermo acceso mentre il recupero scorre (iOS 16.4+).
async function wake() {
  if (T?.end && !document.hidden) { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request("screen"); } catch {} }
  if (!T?.end && lock) { lock.release().catch(() => {}); lock = null; }
}
function syncTimer() { keepT(); drawTimer(); wake(); }
function startTimer(sec, label) { unlockAudio(); T = { total: sec, left: sec, end: Date.now() + sec * 1000, label }; syncTimer(); }
function moveTimer(d) {
  const s = Math.max(0, left() + d), run = T.end || !left();
  T.left = s; T.end = run && s ? Date.now() + s * 1000 : null; unlockAudio(); syncTimer();
}
function drawTimer() {
  const b = $("#timer"); b.hidden = !T; document.body.classList.toggle("timing", !!T); if (!T) return;
  const s = left(), over = s === 0;
  b.innerHTML = `<div class="row"><div class="lab"><div class="xs b down">${over ? "Recupero finito" : "Recupero"}</div><div class="lab sm b">${esc(T.label)}</div></div><div class="time num">${clock(s)}</div></div>
  <div class="row"><button class="pill" data-act="t-">−15s</button><button class="pill orange" data-act="tt">${over ? "Ripeti" : T.end ? "Pausa" : "Avvia"}</button><button class="pill" data-act="t+">+15s</button><button class="x" data-act="tx" aria-label="Chiudi timer">×</button></div>`;
}
function tick() {
  if (!T?.end) return;
  if (left() > 0) { $("#timer .time").textContent = clock(left()); return; }
  const late = Date.now() - T.end;
  T.end = null; T.left = 0; syncTimer();
  if (late < 3000) beep();
}
setInterval(tick, 250);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tick(); wake(); } });

// ---------- Finestre ----------
let D; // bozza del nuovo esercizio
const STEP = { sets: ["Serie", 1, 1, 10], reps: ["Ripetizioni", 1, 1, 50], rest: ["Recupero (s)", 5, 15, 300] };
const draft = role => { const r = phase()[role]; return { role, sets: r.sets, reps: r.reps, rest: r.rest }; };
const sheetEnd = ok => `<button class="btn">${ok}</button><button type="button" class="btn plain" data-act="close">Annulla</button></form>`;
function sheetDay() {
  $("#sheet").innerHTML = `<form data-form="day"><h3>Nuovo giorno</h3><label class="field"><span>Nome</span><input name="label" required maxlength="80" autocomplete="off" placeholder="es. Giorno 5 - Full Body"></label>${sheetEnd("Salva")}`;
  $("#sheet").showModal();
}
function sheetEx() {
  D = draft("fundamental");
  $("#sheet").innerHTML = `<form data-form="ex"><h3>Nuovo esercizio</h3><label class="field"><span>Nome</span><input name="label" required maxlength="80" autocomplete="off" placeholder="es. Squat"></label>
  <div id="exOpts" style="margin-top:12px"></div><label class="field"><span>Peso iniziale (kg)</span><input name="kg" inputmode="decimal" value="20" autocomplete="off"></label>${sheetEnd("Aggiungi")}`;
  drawOpts(); $("#sheet").showModal();
}
function drawOpts() {
  $("#exOpts").innerHTML = seg("role", Object.entries(ROLE).map(([k, v]) => [k, v[0]]), D.role, "Ruolo") +
    Object.entries(STEP).map(([k, [t]]) => `<div class="row" style="margin-top:10px"><span>${t}</span><div class="step"><button type="button" data-act="step" data-k="${k}" data-v="-1" aria-label="Meno ${t}">−</button><output>${D[k]}</output><button type="button" data-act="step" data-k="${k}" data-v="1" aria-label="Più ${t}">+</button></div></div>`).join("");
}
const parseKg = v => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? clamp(n, 0, 9999) : 0; };

// ---------- Azioni ----------
async function exportData() {
  const f = new File([JSON.stringify(S, null, 1)], `gym-tracker-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" });
  if (navigator.maxTouchPoints && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function importData() {
  const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => {
    let n = null; try { n = normalize(JSON.parse(await i.files[0].text())); } catch {}
    if (!n) return toast("File non valido: scegli un backup di Gym Tracker");
    if (!confirm(`Sostituire i dati attuali con il backup (${n.days.length} schede, ${n.history.length} sessioni)?`)) return;
    S = n; openDay = null; save(); render(true); toast("Backup importato");
  };
  i.click();
}
const changed = () => { save(); render(); };
const A = {
  tab: b => { tab = b.dataset.v; openDay = null; render(true); },
  open: b => { openDay = +b.dataset.d; render(true); },
  back: () => { openDay = null; render(true); },
  newDay: sheetDay, newEx: sheetEx, close: () => $("#sheet").close(),
  delDay: b => { if (confirm(`Eliminare "${S.days[b.dataset.d].title}"? Lo storico resta.`)) { S.days.splice(b.dataset.d, 1); changed(); } },
  delEx: (b, d, e) => { if (confirm(`Eliminare "${e.name}" dalla scheda?`)) { d.exercises.splice(b.dataset.e, 1); changed(); } },
  delSet: (b, d, e) => { e.sets.splice(b.dataset.s, 1); changed(); },
  addSet: (b, d, e) => { const l = e.sets.at(-1) || { reps: 10, kg: 20 }; e.sets.push({ reps: l.reps, kg: l.kg, done: false }); changed(); },
  check: (b, d, e) => { const s = e.sets[b.dataset.s]; s.done = !s.done; changed(); if (s.done) startTimer(e.rest, `${e.name} • Serie ${+b.dataset.s + 1}`); },
  rest: (b, d, e) => startTimer(e.rest, e.name),
  log: (b, d) => {
    if (!doneSets(d)) return toast("Spunta almeno una serie completata prima di salvare");
    logSession(d); save(); T = null; syncTimer(); render(true); toast("Sessione salvata nello Storico");
  },
  goal: b => { S.goal = b.dataset.v; changed(); },
  month: b => { S.month = +b.dataset.v; changed(); },
  apply: () => {
    if (!confirm(`Applicare ${GOALS[S.goal].title}, mese ${S.month}, a tutte le schede? Serie, ripetizioni, pesi e recuperi vengono ricalcolati e le spunte azzerate.`)) return;
    applyPhase(); changed(); toast("Piano applicato alle schede");
  },
  metric: b => { F.metric = b.dataset.v; render(); },
  delHist: b => { if (confirm("Eliminare questa sessione dallo storico?")) { S.history.splice(b.dataset.h, 1); changed(); } },
  export: exportData, import: importData,
  role: b => { D = draft(b.dataset.v); drawOpts(); },
  step: b => { const [, st, lo, hi] = STEP[b.dataset.k]; D[b.dataset.k] = clamp(D[b.dataset.k] + st * b.dataset.v, lo, hi); drawOpts(); },
  "t-": () => moveTimer(-15), "t+": () => moveTimer(15),
  tt: () => {
    if (!left()) return startTimer(T.total, T.label);
    unlockAudio();
    if (T.end) { T.left = left(); T.end = null; } else T.end = Date.now() + T.left * 1000;
    syncTimer();
  },
  tx: () => { T = null; syncTimer(); },
  later: laterInstall, install: doInstall
};
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-act]"); if (!b) return;
  const d = S.days[openDay]; A[b.dataset.act](b, d, d?.exercises[b.dataset.e]);
});
document.addEventListener("input", ev => {
  const i = ev.target, k = i.dataset.in; if (!k) return;
  S.days[openDay].exercises[i.dataset.e].sets[i.dataset.s][k] = k === "kg" ? parseKg(i.value) : clamp(parseInt(i.value) || 0, 0, 999);
  save(); refreshLive();
});
document.addEventListener("focusin", ev => { if (ev.target.dataset.in) ev.target.select(); });
document.addEventListener("change", ev => { const k = ev.target.dataset.f; if (k) { F[k] = ev.target.value; render(); } });
document.addEventListener("submit", ev => {
  ev.preventDefault();
  const f = ev.target, name = f.elements.label.value.trim(); if (!name) return;
  if (f.dataset.form === "day") {
    if (S.days.some(d => same(d.title, name))) return alert("Esiste già una giornata con questo nome.");
    S.days.push({ title: name, exercises: [] });
  } else {
    const day = S.days[openDay], kg = parseKg(f.elements.kg.value), a = S.applied;
    if (day.exercises.some(e => same(e.name, name))) return alert("Questo esercizio è già nella giornata.");
    day.exercises.push({ name, role: D.role, rest: D.rest, mult: a ? PHASES[a.goal][a.month - 1][D.role].mult : 1, sets: Array.from({ length: D.sets }, () => ({ reps: D.reps, kg, done: false })) });
  }
  $("#sheet").close(); changed();
});

// ---------- Invito a installare ----------
// iOS non permette di avviare l'installazione da codice: lì si mostrano i passaggi. Altrove si usa la richiesta del browser.
const IKEY = "gymtracker.installAsk", UA = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
let installEv = null;
function askInstall() {
  if (installed() || $("#sheet").open || Date.now() < (load(IKEY) || 0)) return;
  if (!isIOS && !installEv) return;
  $("#sheet").innerHTML = `<h3>Installa Gym Tracker</h3><p class="sm mut">Avrai l'icona sul telefono e l'app a schermo intero, anche senza rete.</p>
  ${isIOS ? `<ol class="steps"><li>Tocca <b>Condividi</b> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg> (se non lo vedi, è nel menu <b>⋯</b>)</li>
    <li>Scegli <b>Aggiungi alla schermata Home</b></li><li>Apri l'app dalla nuova icona</li></ol>
    <p class="xs mut">Fallo prima di registrare allenamenti: i dati inseriti qui non passano all'icona. Se la voce non c'è, apri il link in Safari.</p>`
    : '<button class="btn" data-act="install">Installa</button>'}
  <button class="btn plain" data-act="later">${isIOS ? "Ho capito" : "Non ora"}</button>`;
  $("#sheet").showModal();
}
// Dopo la chiusura non lo ripropone per 7 giorni.
function laterInstall() { try { localStorage.setItem(IKEY, Date.now() + 7 * 864e5); } catch {} $("#sheet").close(); }
async function doInstall() { const e = installEv; installEv = null; laterInstall(); await e?.prompt(); }
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEv = e; askInstall(); });

render(); drawTimer(); tick(); wake(); askInstall();
navigator.storage?.persist?.().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
