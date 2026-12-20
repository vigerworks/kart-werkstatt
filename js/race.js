// Rennen: Countdown, Runden & Checkpoints, Zeiten, Rekorde und Geister-Kart
import * as THREE from 'three';
import { buildKart, disposeObject } from './models.js';
import { normalizeKart, normalizeDriver } from './parts.js';
import { opponents, progress } from './ai.js';

const $ = id => document.getElementById(id);
const SECTORS = 8;
const GHOST_DT = 0.1;

let scene, path = [], n = 0, mode = 'free', phase = 'wait';
let laps = 3, lap = 1, nextCp = 0, pi = 0, raceT = 0, lapStart = 0, lapTimes = [];
let countT = 0, gasT = -1, wrongT = 0, recKey = '', record = null;
let rec = [], recT = 0, ghost = null, ghostData = null, ghostT = 0;
let hooks = {}, finalPlace = 0, playerName = 'Du', extra = {};

export const fmt = t => {
  if (t == null || !isFinite(t)) return '–:––.––';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};

// Schlüssel für Rekorde: ändert sich, sobald die Strecke verändert wird
export function trackKey(track) {
  const s = JSON.stringify([track.ctrl, track.objects, track.laps]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return 'kart-rec-' + h.toString(36);
}
export function loadRecord(track) {
  try { return JSON.parse(localStorage.getItem(trackKey(track)) || 'null'); } catch (e) { return null; }
}

export function initRace(sc, h) {
  scene = sc; hooks = h;
  $('r-again').addEventListener('click', () => hooks.restart());
  $('r-back').addEventListener('click', () => hooks.exit());
  $('r-next').addEventListener('click', () => { if (extra.gp) extra.gp.next(); });
}

export function setupRace(track, p, m, kartCfg, driverCfg, opts = {}) {
  extra = opts;
  path = p; n = p.length; mode = m;
  laps = track.laps || 3;
  phase = 'wait'; lap = 1; nextCp = 0; pi = n - 4; raceT = 0; lapStart = 0; lapTimes = []; countT = 0; gasT = -1; wrongT = 0;
  rec = []; recT = 0; ghostT = 0;
  recKey = trackKey(track); record = null;
  try { record = JSON.parse(localStorage.getItem(recKey) || 'null'); } catch (e) {}
  // Geist vom Rekord-Lauf
  if (ghost) { scene.remove(ghost.root); disposeObject(ghost.root); ghost = null; }
  ghostData = mode === 'time' && record?.ghost?.length > 2 ? record.ghost : null;
  if (ghostData) {
    ghost = buildKart(normalizeKart(record.kart || {}), normalizeDriver(record.driver || {}));
    ghost.root.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .38; o.material.depthWrite = false; } });
    ghost.root.visible = false;
    scene.add(ghost.root);
  }
  $('race').hidden = mode === 'free';
  $('r-place').hidden = mode !== 'race' || !opponents().length;
  finalPlace = 0; playerName = (driverCfg.name || 'Du');
  $('results').hidden = true;
  $('count').textContent = '';
  $('wrong').hidden = true;
  $('r-best').textContent = record ? 'Rekord ' + fmt(record.total) : '';
  $('r-laps').innerHTML = '';
  hud();
  hooks.kartInfo = { kart: kartCfg, driver: driverCfg };
}

export function beginRace() {
  if (phase !== 'wait') return;
  if (mode === 'race' || mode === 'time') { phase = 'count'; countT = 3.0; }
  else phase = 'free';
}

export const canDrive = () => phase === 'race' || phase === 'free';
export const raceRunning = () => phase === 'race' || phase === 'done';
export const raceTime = () => raceT;
export const raceLaps = () => laps;
export const playerProgress = () => lapTimes.length * n + (nextCp === 0 && pi > n * .8 ? pi - n : pi);

function currentPlace() {
  if (finalPlace) return finalPlace;
  const me = playerProgress();
  return 1 + opponents().filter(a => a.finishT != null || progress(a) > me).length;
}
export const isDone = () => phase === 'done';

// Nächster Pfadpunkt – nur in der Nähe des letzten suchen (wichtig bei Kreuzungen)
function track(x, z, full) {
  let best = pi, bd = Infinity;
  const look = (i) => { const p = path[(i + n) % n], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; best = (i + n) % n; } };
  if (full) for (let i = 0; i < n; i++) look(i);
  else for (let i = pi - 30; i <= pi + 30; i++) look(i);
  if (!full && bd > 30 * 30) return track(x, z, true);
  return best;
}

export function respawnPoint(K) {
  const i = track(K.x, K.z, false), a = path[i], b = path[(i + 2) % n];
  return { x: a[0], z: a[1], y: a[3], h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

export function tickRace(dt, K, gasHeld) {
  if (phase === 'count') {
    pi = track(K.x, K.z, false);
    const before = countT;
    countT -= dt;
    if (gasHeld && gasT < 0) gasT = countT;
    if (!gasHeld) gasT = -1;
    const num = Math.ceil(countT);
    $('count').textContent = countT > 0 ? String(num) : '';
    if (Math.ceil(before) !== num && countT > 0) pulse();
    if (countT <= 0) {
      phase = 'race'; raceT = 0; lapStart = 0;
      $('count').textContent = 'LOS!'; pulse();
      setTimeout(() => { if ($('count').textContent === 'LOS!') $('count').textContent = ''; }, 900);
      // Raketenstart: Gas kurz vor "LOS" gedrückt (nach der 2, aber nicht zu früh)
      if (gasHeld && gasT >= 0 && gasT < 1.4) { K.boost = Math.max(K.boost, 1.2); hooks.msg('Raketenstart!'); }
    }
  }
  if (phase === 'race' || phase === 'done') {
    const prev = pi;
    pi = track(K.x, K.z, false);
    if (phase === 'race') {
      raceT += dt;
      // Checkpoints
      const sec = Math.floor(pi / n * SECTORS);
      while (nextCp < SECTORS && sec >= nextCp && sec - nextCp <= 2) nextCp++;
      // Ziellinie überquert (Index springt vom Ende zum Anfang)
      if (prev > n * .8 && pi < n * .2 && nextCp >= SECTORS) lapDone(K);
      // Falsche Richtung
      const a = path[pi], b = path[(pi + 2) % n];
      const dot = (b[0] - a[0]) * K.vx + (b[1] - a[1]) * K.vz;
      wrongT = dot < -2 && Math.hypot(K.vx, K.vz) > 4 ? wrongT + dt : Math.max(0, wrongT - dt * 2);
      $('wrong').hidden = wrongT < .8;
      // Aufnahme für den Geist
      recT += dt;
      if (recT >= GHOST_DT) { recT -= GHOST_DT; rec.push([+K.x.toFixed(2), +K.y.toFixed(2), +K.z.toFixed(2), +(K.h + K.visYaw).toFixed(3)]); }
    }
    playGhost(dt);
    hud();
  }
}

function lapDone(K) {
  const t = raceT - lapStart;
  lapTimes.push(t); lapStart = raceT; nextCp = 0;
  const best = Math.min(...lapTimes);
  $('r-laps').innerHTML = lapTimes.map((x, i) => `<div${x === best && lapTimes.length > 1 ? ' class="fast"' : ''}>Runde ${i + 1}: ${fmt(x)}</div>`).join('');
  if (lapTimes.length >= laps) { finish(); return; }
  lap++;
  hooks.msg(lap === laps ? 'Letzte Runde!' : 'Runde ' + lap);
}

function finish() {
  phase = 'done';
  finalPlace = 1 + opponents().filter(a => a.finishT != null).length;
  $('wrong').hidden = true;
  const total = raceT, bestLap = Math.min(...lapTimes);
  const newTotal = !record || total < record.total;
  const newLap = !record || bestLap < record.lap;
  if (newTotal || newLap) {
    const r = {
      total: newTotal ? total : record.total,
      lap: newLap ? bestLap : record.lap,
      ghost: newTotal ? rec : record.ghost,
      kart: newTotal ? hooks.kartInfo.kart : record.kart,
      driver: newTotal ? hooks.kartInfo.driver : record.driver,
      date: newTotal ? new Date().toLocaleDateString('de-DE') : record.date,
    };
    try { localStorage.setItem(recKey, JSON.stringify(r)); }
    catch (e) { try { r.ghost = []; localStorage.setItem(recKey, JSON.stringify(r)); } catch (e2) {} }
  }
  $('res-h').textContent = opponents().length ? `${finalPlace}. Platz${finalPlace === 1 ? '!' : ''}` : 'Ziel!';
  $('res-total').textContent = fmt(total);
  rankList(total);
  $('res-new').textContent = newTotal ? (record ? 'Neuer Rekord!' : 'Erster Rekord aufgestellt!') : 'Rekord: ' + fmt(record.total);
  $('res-new').className = newTotal ? 'rec' : '';
  $('res-laps').innerHTML = lapTimes.map((x, i) => `<div><span>Runde ${i + 1}</span><b${x === bestLap ? ' class="fast"' : ''}>${fmt(x)}</b></div>`).join('')
    + `<div class="bl"><span>Schnellste Runde${newLap && record ? ' – neue Bestzeit!' : ''}</span><b>${fmt(bestLap)}</b></div>`;
  const isNewRec = newTotal && !!record;
  setTimeout(() => {
    if (phase !== 'done') return;
    const rows = rankList(total);
    const msgs = extra.onResult ? extra.onResult({ place: finalPlace, mode, newRecord: mode === 'time' && newTotal, opponents: opponents().length }) : [];
    $('res-unlock').innerHTML = msgs.map(m => `<div>Neu freigeschaltet: ${m}</div>`).join('');
    $('res-gp').innerHTML = extra.gp ? extra.gp.onFinish(rows) : '';
    $('r-again').hidden = !!extra.gp; $('r-next').hidden = !extra.gp;
    $('r-next').textContent = extra.gp?.last ? 'Zur Siegerehrung (Enter)' : 'Nächstes Rennen (Enter)';
    $('r-back').textContent = extra.gp ? 'Grand Prix abbrechen' : 'Zurück (Esc)';
    $('results').hidden = false;
    (extra.gp ? $('r-next') : $('r-again')).focus();
  }, 1200);
  hooks.msg('ZIEL!');
}

function playGhost(dt) {
  if (!ghost) return;
  if (phase !== 'race' && phase !== 'done') { ghost.root.visible = false; return; }
  ghostT += dt;
  const f = ghostT / GHOST_DT, i = Math.floor(f);
  if (i >= ghostData.length - 1) { ghost.root.visible = false; return; }
  const a = ghostData[i], b = ghostData[i + 1], t = f - i;
  ghost.root.visible = true;
  ghost.root.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  let dh = b[3] - a[3]; dh = ((dh + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  ghost.root.rotation.y = a[3] + dh * t;
}

function rankList(total) {
  const ops = opponents();
  if (!ops.length) { $('res-rank').innerHTML = ''; return [{ name: playerName, me: true, t: total }]; }
  const rows = [{ name: playerName + ' (du)', t: total, p: Infinity, me: true }, ...ops.map(a => ({ name: a.name, t: a.finishT, p: progress(a) }))];
  rows.sort((a, b) => (a.t != null && b.t != null) ? a.t - b.t : a.t != null ? -1 : b.t != null ? 1 : b.p - a.p);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  $('res-rank').innerHTML = rows.map((r, i) => `<div${r.me ? ' class="me"' : ''}><span>${i + 1}. ${esc(r.name)}</span><b>${r.t != null ? fmt(r.t) : 'fährt noch'}</b></div>`).join('');
  return rows;
}

// Enter im Zielbildschirm
export function resultsEnter() { (extra.gp ? $('r-next') : $('r-again')).click(); }

function hud() {
  if (mode === 'free') return;
  if (!$('r-place').hidden) { const pl = currentPlace(); $('r-place').innerHTML = `${pl}<small>/${opponents().length + 1}</small>`; }
  $('r-lap').textContent = `Runde ${Math.min(lap, laps)}/${laps}`;
  $('r-time').textContent = fmt(phase === 'wait' || phase === 'count' ? 0 : raceT);
}

function pulse() { const c = $('count'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
