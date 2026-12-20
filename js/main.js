// Hauptmenü und Wechsel zwischen den Bildschirmen
import { initGame, runTrack } from './game.js';
import { loadRecord, fmt } from './race.js';
import { initEditor, openEditor, refreshEditor } from './editor-track.js';
import { createPartEditor, modText } from './editor-parts.js';
import { initPreview } from './preview.js';
import { initShare } from './share.js';
import { buildKart } from './models.js';
import { loadTracks, getTrack, lastTrackId, setLastTrackId, collection } from './storage.js';
import { WORLD, buildPath, drawTrack, trackLength, normalizeTrack } from './track.js';
import { BUILTIN } from './builtin.js';
import { CUPS, POINTS, TROPHY, UNLOCKS, unlockName, lockInfo, report, stats, setAllFree } from './progress.js';
import { AI_NAMES } from './ai.js';
import {
  BODIES, WHEELS, SPOILERS, TOPS, SIZES, HEADS, HATS, EYES, MOUTHS, EARS, BACKS, KART_COLORS, SKIN, SUIT,
  KART_DEFAULTS, DRIVER_DEFAULTS, normalizeKart, normalizeDriver, calcStats, randomKart, randomDriver,
} from './parts.js';

const $ = id => document.getElementById(id);
const SCREENS = ['menu', 'select', 'editor', 'garage', 'driver', 'game', 'award', 'prog'];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const builtins = BUILTIN.map(t => normalizeTrack(JSON.parse(JSON.stringify(t))));
const karts = collection('kart-karts', () => KART_DEFAULTS.map(k => ({ ...k })), normalizeKart);
const drivers = collection('kart-drivers', () => DRIVER_DEFAULTS.map(d => ({ ...d })), normalizeDriver);

function show(name) {
  SCREENS.forEach(s => { $(s).hidden = s !== name; });
  if (name !== 'garage') garage.hide();
  if (name !== 'driver' && name !== 'garage') driverEd.hide();
}

// Renn-Einstellungen (Modus, Schwierigkeit, Gegnerzahl) im Browser merken
const SET = { mode: 'race', difficulty: 'normal', opponents: 5 };
try { Object.assign(SET, JSON.parse(localStorage.getItem('kart-settings') || '{}')); } catch (e) {}
const OPTS = {
  mode: [['gp', 'Grand Prix'], ['race', 'Einzelrennen'], ['time', 'Zeitfahren']],
  difficulty: [['easy', 'Leicht'], ['normal', 'Mittel'], ['hard', 'Schwer']],
  opponents: [[3, '3'], [5, '5'], [7, '7']],
};
function renderSettings() {
  const grp = (k, label) => `<div class="grp"><span>${label}</span>${OPTS[k].map(([v, l]) => `<button class="chip${SET[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  $('s-set').innerHTML = grp('mode', 'Modus') + (SET.mode !== 'time' ? grp('difficulty', 'Gegner-Stärke') + grp('opponents', 'Gegner') : '<div class="grp">Allein gegen die Uhr – dein Bestzeit-Geist fährt mit.</div>');
}

function onResult(ev) {
  const fresh = report({ race: ev.mode === 'race' && ev.opponents > 0, place: ev.place, record: ev.newRecord });
  return fresh.map(unlockName);
}

function drive(track, back, mode = SET.mode === 'gp' ? 'race' : SET.mode) {
  if (!track.id.startsWith('cup-')) setLastTrackId(track.id);
  show('game');
  runTrack(track, karts.active(), drivers.active(), back, mode, { opponents: SET.opponents, difficulty: SET.difficulty, onResult });
}

initShare();
initPreview();
initGame($('game'));
initEditor({
  test: t => drive(t, () => { show('editor'); refreshEditor(); }, 'free'),
  back: () => show('menu'),
});

const garage = createPartEditor({
  sec: 'garage', title: 'Kart', prefix: 'KART', nameNew: 'Neues Kart', focus: 'kart',
  store: karts, normalize: normalizeKart, lockInfo,
  explain: 'Jedes Teil verändert die Fahrwerte. Der aktive Fahrer zählt mit – große Fahrer machen das Kart schwerer und schneller, kleine wendiger.',
  schema: [
    { k: 'body', l: 'Karosserie', type: 'choice', opts: BODIES, info: v => modText(BODIES[v].m) },
    { k: 'wheels', l: 'Räder', type: 'choice', opts: WHEELS, info: v => modText(WHEELS[v].m) },
    { k: 'spoiler', l: 'Spoiler', type: 'choice', opts: SPOILERS, info: v => modText(SPOILERS[v].m) },
    { k: 'top', l: 'Aufsatz', type: 'choice', opts: TOPS },
    { k: 'c1', l: 'Hauptfarbe', type: 'color', palette: KART_COLORS },
    { k: 'c2', l: 'Zweitfarbe', type: 'color', palette: KART_COLORS },
  ],
  newItem: () => ({ body: 'std', wheels: 'normal', spoiler: 'small', c1: '#2f6fe0', c2: '#f2f2f2' }),
  randomFn: () => randomKart(),
  build: k => buildKart(k, drivers.active()).root,
  statsFor: k => { const d = drivers.active(); return { stats: calcStats(k, d), note: 'mit Fahrer: ' + d.name }; },
  onTest: () => drive(getTrack(lastTrackId()), () => { show('garage'); garage.open(); }, 'free'),
  onBack: () => show('menu'),
});

const driverEd = createPartEditor({
  sec: 'driver', title: 'Fahrer', prefix: 'FAHRER', nameNew: 'Neuer Fahrer', focus: 'driver',
  store: drivers, normalize: normalizeDriver, lockInfo,
  explain: 'Nur die Größe verändert die Fahrwerte. Kopf, Gesicht, Ohren, Rücken und Farben sind reine Geschmackssache.',
  schema: [
    { k: 'size', l: 'Größe (Gewichtsklasse)', type: 'choice', opts: SIZES, info: v => modText(SIZES[v].m) },
    { k: 'head', l: 'Kopfform', type: 'choice', opts: HEADS },
    { k: 'hat', l: 'Kopfbedeckung', type: 'choice', opts: HATS },
    { k: 'eyes', l: 'Augen', type: 'choice', opts: EYES },
    { k: 'mouth', l: 'Mund', type: 'choice', opts: MOUTHS },
    { k: 'ears', l: 'Ohren & Hörner', type: 'choice', opts: EARS },
    { k: 'back', l: 'Rücken', type: 'choice', opts: BACKS },
    { k: 'skin', l: 'Hautfarbe', type: 'color', palette: SKIN },
    { k: 'suit', l: 'Anzug', type: 'color', palette: SUIT },
    { k: 'hc', l: 'Helm / Mütze / Haare', type: 'color', palette: KART_COLORS },
  ],
  newItem: () => ({ size: 'm', head: 'round', hat: 'helmet', eyes: 'big', mouth: 'smile', skin: '#f1c39a', suit: '#e23b2e', hc: '#f2f2f2' }),
  randomFn: () => randomDriver(),
  build: d => buildKart(karts.active(), d).root,
  statsFor: d => { const k = karts.active(); return { stats: calcStats(k, d), note: 'im Kart: ' + k.name }; },
  onTest: () => drive(getTrack(lastTrackId()), () => { show('driver'); driverEd.open(); }, 'free'),
  onBack: () => show('menu'),
});

$('m-drive').addEventListener('click', () => { renderSelect(); show('select'); });
$('m-edit').addEventListener('click', () => { show('editor'); openEditor(lastTrackId()); });
$('m-garage').addEventListener('click', () => { show('garage'); garage.open(); });
$('m-char').addEventListener('click', () => { show('driver'); driverEd.open(); });
$('m-prog').addEventListener('click', () => { renderProg(); show('prog'); });
$('p-back').addEventListener('click', () => show('menu'));
$('p-free').addEventListener('change', e => { setAllFree(e.target.checked); renderProg(); });
$('s-back').addEventListener('click', () => show('menu'));
$('s-set').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const k = b.dataset.k; SET[k] = k === 'opponents' ? +b.dataset.v : b.dataset.v;
  try { localStorage.setItem('kart-settings', JSON.stringify(SET)); } catch (er) {}
  renderSelect();
});
$('s-garage').addEventListener('click', () => { show('garage'); garage.open(); });
$('s-driver').addEventListener('click', () => { show('driver'); driverEd.open(); });
addEventListener('keydown', e => { if (e.code === 'Escape' && (!$('select').hidden || !$('prog').hidden || !$('award').hidden)) show('menu'); });

function renderSelect() {
  renderSettings();
  if (SET.mode === 'gp') { renderCups(); return; }
  const list = [...builtins, ...loadTracks()];
  $('s-who').textContent = `Kart: ${karts.active().name} · Fahrer: ${drivers.active().name}`;
  $('s-list').innerHTML = list.map(() => `
    <button class="card">
      <canvas width="180" height="180"></canvas>
      <span class="cname"></span>
      <span class="clen"></span>
      <span class="crec"></span>
    </button>`).join('');
  [...$('s-list').children].forEach((el, i) => {
    const t = list[i], path = buildPath(t.ctrl);
    el.querySelector('.cname').textContent = t.name + (t.cup ? ' (Pokal-Strecke)' : '');
    el.querySelector('.clen').textContent = Math.round(trackLength(path)) + ' m · ' + (t.laps || 3) + ' Runden';
    const r = loadRecord(t);
    el.querySelector('.crec').textContent = r ? `Rekord ${fmt(r.total)} · Runde ${fmt(r.lap)}` : 'Noch kein Rekord';
    drawTrack(el.querySelector('canvas').getContext('2d'), path, 180 / WORLD, false);
    el.addEventListener('click', () => drive(t, () => { renderSelect(); show('select'); }));
  });
}

// ---------------- Grand Prix ----------------
const TROPHY_COL = { 1: '#ffd23a', 2: '#cfd6de', 3: '#d08a4a' };
const trophySvg = (place, size = 120) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
  <path d="M28 14h44v18c0 16-10 28-22 28S28 48 28 32z" fill="${TROPHY_COL[place] || '#55606e'}" stroke="#1a1a1a" stroke-width="3"/>
  <path d="M28 20H14c0 14 8 20 16 20M72 20h14c0 14-8 20-16 20" fill="none" stroke="${TROPHY_COL[place] || '#55606e'}" stroke-width="6"/>
  <rect x="44" y="60" width="12" height="14" fill="${TROPHY_COL[place] || '#55606e'}" stroke="#1a1a1a" stroke-width="3"/>
  <rect x="30" y="74" width="40" height="12" rx="3" fill="#6b4a1e" stroke="#1a1a1a" stroke-width="3"/></svg>`;

function cupTracks(id) {
  if (id === 'eigen') return loadTracks().slice(0, 4);
  return builtins.filter(t => t.cup === id);
}

function renderCups() {
  const best = stats().cups;
  $('s-list').innerHTML = CUPS.map(c => {
    const tr = cupTracks(c.id), b = best[c.id];
    return `<button class="card cupcard" data-cup="${c.id}"${tr.length ? '' : ' disabled'}>
      <div class="cuptop">${trophySvg(b <= 3 ? b : 0, 64)}<div><span class="cname">${c.l}</span><span class="clen">${esc(c.info)}</span>
      <span class="crec">${b <= 3 ? 'Bestes Ergebnis: ' + TROPHY[b] : b ? 'Abgeschlossen, noch kein Pokal' : 'Noch nicht gefahren'}</span></div></div>
      <ol>${tr.map(t => `<li>${esc(t.name)}</li>`).join('') || '<li>Lege zuerst Strecken im Editor an</li>'}</ol></button>`;
  }).join('');
  $('s-list').querySelectorAll('.cupcard').forEach(el => el.addEventListener('click', () => startGP(el.dataset.cup)));
}

let GP = null;
function startGP(cup) {
  const names = [...AI_NAMES].sort(() => Math.random() - .5);
  const presets = Array.from({ length: SET.opponents }, (_, k) => ({
    name: names[k],
    kart: normalizeKart({ ...randomKart(), name: names[k] }),
    driver: normalizeDriver({ ...randomDriver(), name: names[k] }),
  }));
  const pts = { du: 0 }; presets.forEach(p => { pts[p.name] = 0; });
  GP = { cup, tracks: cupTracks(cup), idx: 0, presets, pts };
  runGP();
}

function standings() {
  const me = drivers.active().name;
  return Object.entries(GP.pts).map(([k, v]) => ({ k, name: k === 'du' ? me + ' (du)' : k, v })).sort((a, b) => b.v - a.v);
}

function runGP() {
  const t = GP.tracks[GP.idx], last = GP.idx === GP.tracks.length - 1;
  show('game');
  runTrack(t, karts.active(), drivers.active(), () => { GP = null; renderSelect(); show('select'); }, 'race', {
    opponents: GP.presets.length, difficulty: SET.difficulty, presets: GP.presets, onResult,
    gp: {
      last,
      onFinish(rows) {
        rows.forEach((r, i) => { const key = r.me ? 'du' : r.name; GP.pts[key] = (GP.pts[key] || 0) + (POINTS[i] || 0); });
        const st = standings();
        return `<h3>Grand Prix · Rennen ${GP.idx + 1}/${GP.tracks.length}</h3>` + st.map((r, i) => `<div${r.k === 'du' ? ' class="me"' : ''}><span>${i + 1}. ${esc(r.name)}</span><b>${r.v} P</b></div>`).join('');
      },
      next() { GP.idx++; if (GP.idx < GP.tracks.length) runGP(); else award(); },
    },
  });
}

function award() {
  const st = standings(), place = st.findIndex(r => r.k === 'du') + 1, cup = CUPS.find(c => c.id === GP.cup);
  const fresh = report({ cup: GP.cup, cupPlace: place });
  $('aw-trophy').innerHTML = trophySvg(place <= 3 ? place : 0, 150);
  $('aw-h').textContent = place <= 3 ? `${TROPHY[place]} im ${cup.l}!` : `${place}. Platz im ${cup.l}`;
  $('aw-sub').textContent = place === 1 ? 'Du hast den Pokal gewonnen!' : place <= 3 ? 'Ein Platz auf dem Treppchen!' : 'Für einen Pokal brauchst du Platz 1 bis 3 – nochmal?';
  $('aw-table').innerHTML = st.map((r, i) => `<div${r.k === 'du' ? ' class="me"' : ''}><span>${i + 1}. ${esc(r.name)}</span><b>${r.v} Punkte</b></div>`).join('');
  $('aw-unlock').innerHTML = fresh.map(u => `<div>Neu freigeschaltet: ${unlockName(u)}</div>`).join('');
  show('award');
}
$('aw-again').addEventListener('click', () => startGP(GP.cup));
$('aw-select').addEventListener('click', () => { GP = null; renderSelect(); show('select'); });

// ---------------- Pokale & Freischaltungen ----------------
function renderProg() {
  const s = stats();
  $('p-stats').textContent = `${s.races} Rennen gefahren · ${s.wins} Siege · ${s.records} Zeitfahr-Rekorde`;
  $('p-cups').innerHTML = CUPS.filter(c => c.id !== 'eigen').map(c => {
    const b = s.cups[c.id];
    return `<div class="pc">${trophySvg(b <= 3 ? b : 0, 70)}<b>${c.l}</b><span>${b <= 3 ? TROPHY[b] : b ? 'ohne Pokal' : 'offen'}</span></div>`;
  }).join('');
  $('p-free').checked = !!s.allFree;
  $('p-unlocks').innerHTML = UNLOCKS.map(u => {
    const ok = u.ok(s), free = !ok && s.allFree;
    return `<div class="pu${ok || free ? ' ok' : ''}"><b>${unlockName(u)}</b><span>${ok ? 'Freigeschaltet' : free ? 'Frei über den Schalter – sonst: ' + esc(u.when) : esc(u.when)}</span></div>`;
  }).join('');
}

show('menu');
