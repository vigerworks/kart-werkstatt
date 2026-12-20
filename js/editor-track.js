// Strecken-Editor (E1 + E2): Draufsicht, Punkte, Straßenbreite, Objekte, Start und Richtung
import { computeTerrain, WATER_Y, isLake, heightColor } from './terrain.js';
import { WORLD, HALF, SEG, LIMIT, W_MIN, W_MAX, H_MIN, H_MAX, LANDS, OBJ, RAMP, buildPath, drawTrack, trackLength, overlaps, findCrossing, nearestOnPath, itemRow, randomCtrl, ovalCtrl, defaultObjects } from './track.js';
import { portalPairs, PORTAL_COLORS, ICE_R, MUD_R, SPIN_R, TRAMP_R, PORTAL_R } from './features.js';
import { openShare, closeShare, shareOpen } from './share.js';
import { loadTracks, getTrack, upsertTrack, deleteTrack, newId, encodeTrack, decodeTrack, setLastTrackId } from './storage.js';

const $ = id => document.getElementById(id);
const MAX_OBJ = 300;
const HINTS = {
  points: ['<b>Punkt ziehen</b> – verschieben', '<b>Klick auf Straße</b> – neuer Punkt', '<b>Rechtsklick / Entf / lange drücken</b> – Punkt löschen', '<b>Punkt anklicken</b> – Breite, Höhe, Start', '<b>Mausrad / zwei Finger</b> – zoomen'],
  boost: ['<b>Klick auf Straße</b> – Boost-Feld setzen', 'Richtung folgt der Strecke', '<b>Ziehen</b> – verschieben', '<b>Rechtsklick</b> – entfernen'],
  item: ['<b>Klick auf Straße</b> – Reihe aus 3 Boxen', '<b>Klick daneben</b> – einzelne Box', '<b>Ziehen</b> – verschieben', '<b>Rechtsklick</b> – entfernen'],
  tree: ['<b>Klick</b> – Baum pflanzen', '<b>Ziehen</b> – verschieben', '<b>Rechtsklick</b> – entfernen'],
  cone: ['<b>Klick</b> – Hütchen aufstellen', 'Hütchen fliegen beim Umfahren weg', '<b>Rechtsklick</b> – entfernen'],
  rock: ['<b>Klick</b> – Felsen setzen', 'Felsen sind harte Hindernisse', '<b>Rechtsklick</b> – entfernen'],
  tramp: ['<b>Klick</b> – Trampolin setzen', 'Schleudert steil nach oben – in der Luft <b>Shift</b> = Trick', '<b>Rechtsklick</b> – entfernen'],
  portal: ['<b>Klick auf Straße</b> – Portal setzen', 'Je zwei Portale (gleiche Farbe) gehören zusammen: rein bei A, raus bei B', 'Einzelnes Portal ist noch ohne Partner (blass)', '<b>Rechtsklick</b> – entfernen'],
  ice: ['<b>Klick</b> – Eisfläche setzen', 'Rutschig: kaum Grip, schwerer zu lenken', '<b>Rechtsklick</b> – entfernen'],
  mud: ['<b>Klick</b> – Schlammpfütze setzen', 'Halbiert das Tempo', '<b>Rechtsklick</b> – entfernen'],
  spin: ['<b>Klick auf Straße</b> – Drehkreisel setzen', 'Wirbelt jedes Kart herum', '<b>Rechtsklick</b> – entfernen'],
  hammer: ['<b>Klick auf Straße</b> – Pendelhammer setzen', 'Schwingt quer über die Straße – Treffer schleudert weg', '<b>Rechtsklick</b> – entfernen'],
  coin: ['<b>Klick auf Straße</b> – Reihe aus 4 Münzen', '<b>Klick daneben</b> – einzelne Münze', 'Jede Münze macht etwas schneller (max. 10)', '<b>Rechtsklick</b> – entfernen'],
  terra: ['<b>Ziehen</b> – Gelände formen', '<b>See</b> – gräbt sofort bis unter die Wasserlinie (blau)', '<b>Senke</b> – nur eine Mulde; wird erst blau, wenn sie tief genug ist', 'Wer ins Wasser fällt, wird zurückgesetzt'],
  ramp: ['<b>Klick auf Straße</b> – Rampe setzen', 'Größe unten wählen (gilt auch für die markierte Rampe)', '<b>Ziehen</b> – verschieben', '<b>Rechtsklick</b> – entfernen', 'In der Luft <b>Shift</b> = Trick + Boost'],
  erase: ['<b>Klick auf Objekt</b> – entfernen', 'Punkte löschst du im Modus „Strecke“'],
};

let cv, ctx, dpr = 1, scale = 1, offX = 0, offY = 0;
let track = null, path = [], mode = 'points';
let dragP = -1, dragO = -1, hover = null, sel = -1, selObj = -1, rampSize = 2;
let terra = null, hmCanvas = null, terraT = 0, brush = 'hill', brushSize = 14, lastStamp = null, painting = false;
let undo = [], delArmed = false, msgTimer = 0, cb = {};

export function initEditor(callbacks) {
  cb = callbacks;
  cv = $('ed-canvas'); ctx = cv.getContext('2d');

  cv.addEventListener('pointerdown', gDown);
  cv.addEventListener('pointermove', gMove);
  cv.addEventListener('pointerup', gUp);
  cv.addEventListener('pointercancel', gUp);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
  $('ed-zoom0').addEventListener('click', () => { zoom = 1; panX = panY = 0; applyView(); });
  cv.addEventListener('pointerleave', () => { hover = null; draw(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('resize', () => { if (visible()) resize(); });
  addEventListener('keydown', e => {
    if (!visible() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.code === 'Delete' || e.code === 'Backspace') && sel >= 0) { e.preventDefault(); removePoint(sel); }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); doUndo(); }
    if (sel >= 0 && (e.key === '+' || e.key === '-')) { setWidth(sel, track.ctrl[sel][2] + (e.key === '+' ? 1 : -1), true); }
    if (e.code === 'Escape') { if (shareOpen()) closeShare(); else cb.back(); }
  });

  $('ed-tools').innerHTML = [['points', 'Strecke'], ['boost', 'Boost-Feld'], ['item', 'Item-Box'], ['tree', 'Baum'], ['cone', 'Hütchen'], ['rock', 'Felsen'], ['ramp', 'Rampe'], ['tramp', 'Trampolin'], ['portal', 'Portal'], ['ice', 'Eis'], ['mud', 'Schlamm'], ['spin', 'Kreisel'], ['hammer', 'Hammer'], ['coin', 'Münzen'], ['terra', 'Gelände'], ['erase', 'Radierer']]
    .map(([m, l]) => `<button class="tool" data-m="${m}"><i class="ic ic-${m}"></i>${l}</button>`).join('')
    + `<div class="rsz" id="ed-tb" hidden><button data-b="hill">Hügel</button><button data-b="dip">Senke</button><button data-b="flat">Glätten</button><button data-b="lake">See</button></div><div class="rsz" id="ed-tsz" hidden><button data-z="8">S</button><button data-z="14">M</button><button data-z="22">L</button><button data-clear="1">Alles zurück</button></div>`
    + `<div class="rsz" id="ed-rs" hidden>${Object.entries(RAMP).map(([k, r]) => `<button data-s="${k}">${r.l}</button>`).join('')}</div>`;
  $('ed-tools').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.b) { brush = b.dataset.b; updateRampUI(); return; }
    if (b.dataset.z) { brushSize = +b.dataset.z; updateRampUI(); return; }
    if (b.dataset.clear) { if (!track.terra.length) return; pushUndo(); track.terra = []; save(); rebuild(); msg('Gelände zurückgesetzt.'); return; }
    if (b.dataset.s) {
      rampSize = +b.dataset.s; updateRampUI();
      const o = track.objects[selObj];
      if (o && o.t === 'ramp' && o.s !== rampSize) { pushUndo(); o.s = rampSize; save(); draw(); }
      return;
    }
    setMode(b.dataset.m);
  });

  $('ed-list').addEventListener('change', e => open(e.target.value));
  $('ed-name').addEventListener('input', e => { track.name = e.target.value.slice(0, 40) || 'Ohne Namen'; save(); fillList(); });
  $('ed-new').addEventListener('click', () => { const c = ovalCtrl(); create('Neue Strecke', c, defaultObjects(c)); });
  $('ed-rand').addEventListener('click', () => { const c = randomCtrl(); create('Zufallsstrecke', c, defaultObjects(c)); });
  $('ed-copy').addEventListener('click', () => create(track.name + ' (Kopie)', clone(track.ctrl), clone(track.objects), track.forest));
  $('ed-del').addEventListener('click', onDelete);
  $('ed-undo').addEventListener('click', doUndo);
  $('ed-rev').addEventListener('click', () => {
    pushUndo();
    const nb = track.ctrl.length, br = track.ctrl.map(p => p[5] ? 1 : 0); // Brücke gehört zum Abschnitt k→k+1
    track.ctrl = [track.ctrl[0], ...track.ctrl.slice(1).reverse()];
    track.ctrl.forEach((p, i) => { const orig = i === 0 ? 0 : nb - i, prev = (orig - 1 + nb) % nb; p[5] = br[prev]; });
    sel = -1; save(); rebuild(); msg('Fahrtrichtung umgedreht.');
  });
  $('ed-laps').addEventListener('change', e => { pushUndo(); track.laps = +e.target.value; save(); });
  $('ed-land').addEventListener('change', e => { pushUndo(); track.land = e.target.value; save(); rebuild(); });
  $('pt-h').addEventListener('pointerdown', () => pushUndo());
  $('pt-h').addEventListener('keydown', () => pushUndo());
  $('pt-h').addEventListener('input', e => { if (sel < 0) return; track.ctrl[sel][3] = +e.target.value; save(); rebuild(); });
  $('pt-bank').addEventListener('change', e => { if (sel < 0) return; pushUndo(); track.ctrl[sel][4] = e.target.checked ? 1 : 0; save(); rebuild(); });
  $('pt-bridge').addEventListener('change', e => { if (sel < 0) return; pushUndo(); track.ctrl[sel][5] = e.target.checked ? 1 : 0; save(); rebuild(); });
  $('ed-mkbridge').addEventListener('click', autoBridge);
  $('ed-forest').addEventListener('change', e => { pushUndo(); track.forest = e.target.checked; save(); draw(); });
  $('ed-test').addEventListener('click', () => cb.test(clone(track)));
  $('ed-back').addEventListener('click', () => cb.back());
  $('ed-share').addEventListener('click', () => openShare('Teilen-Code: Strecke', encodeTrack(track), code => {
    const t = decodeTrack(code);
    create(t.name, t.ctrl, t.objects, t.forest);
    msg('Strecke „' + t.name + '“ geladen.');
  }));

  $('pt-w').addEventListener('pointerdown', () => pushUndo());
  $('pt-w').addEventListener('keydown', () => pushUndo());
  $('pt-w').addEventListener('input', e => setWidth(sel, +e.target.value, false));
  $('pt-start').addEventListener('click', () => {
    if (sel <= 0) return;
    pushUndo();
    track.ctrl = [...track.ctrl.slice(sel), ...track.ctrl.slice(0, sel)];
    sel = 0; save(); rebuild(); msg('Neuer Startpunkt gesetzt.');
  });
  $('pt-del').addEventListener('click', () => { if (sel >= 0) removePoint(sel); });

}

const visible = () => !$('editor').hidden;
const clone = o => JSON.parse(JSON.stringify(o));

export function refreshEditor() { resize(); }

// ---------------- Zoom, Zwei-Finger-Gesten, Langdruck ----------------
let zoom = 1, panX = 0, panY = 0, baseScale = 1, baseOX = 0, baseOY = 0;
const ptrs = new Map();
let pinch = null, gestureUndo = false, lp = null;
function applyView() {
  scale = baseScale * zoom; offX = baseOX + panX; offY = baseOY + panY;
  $('ed-zoom0').hidden = zoom <= 1.01;
  draw();
}
function zoomAt(cx, cy, z) {
  const r = cv.getBoundingClientRect(), mx = cx - r.left, my = cy - r.top;
  const wx = (mx - offX) / scale, wy = (my - offY) / scale;
  zoom = Math.max(1, Math.min(5, z));
  scale = baseScale * zoom;
  panX = mx - wx * scale - baseOX; panY = my - wy * scale - baseOY;
  if (zoom <= 1.01) { panX = panY = 0; }
  applyView();
}
function gDown(e) {
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
  if (ptrs.size === 2) {
    clearTimeout(lp?.t); lp = null;
    // Zwei Finger: begonnene Aktion des ersten Fingers zurücknehmen, dann zoomen/verschieben
    if (gestureUndo) { dragP = dragO = -1; painting = false; doUndo(); gestureUndo = false; }
    dragP = dragO = -1; painting = false;
    const [a, b] = [...ptrs.values()];
    pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, px: panX, py: panY };
    const r = cv.getBoundingClientRect();
    pinch.wx = (pinch.mx - r.left - offX) / scale; pinch.wy = (pinch.my - r.top - offY) / scale;
    return;
  }
  if (ptrs.size > 2) return;
  const before = undo.length;
  onDown(e);
  gestureUndo = undo.length > before;
  // Langdruck (Touch) auf Punkt oder Objekt = löschen
  if (e.pointerType === 'touch' && (dragP >= 0 || dragO >= 0)) {
    const which = dragP >= 0 ? ['p', dragP] : ['o', dragO];
    lp = { t: setTimeout(() => {
      if (!lp) return;
      if (gestureUndo) { undo.pop(); gestureUndo = false; }
      dragP = dragO = -1;
      if (which[0] === 'p') removePoint(which[1]); else removeObj(which[1]);
      if (navigator.vibrate) try { navigator.vibrate(40); } catch (er) {}
      lp = null;
    }, 550) };
  }
}
function gMove(e) {
  const p = ptrs.get(e.pointerId);
  if (p) { p.x = e.clientX; p.y = e.clientY; if (lp && Math.hypot(p.x - p.x0, p.y - p.y0) > 10) { clearTimeout(lp.t); lp = null; } }
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], r = cv.getBoundingClientRect();
    zoom = Math.max(1, Math.min(5, pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0));
    scale = baseScale * zoom;
    const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    panX = mx - pinch.wx * scale - baseOX; panY = my - pinch.wy * scale - baseOY;
    applyView();
    return;
  }
  if (pinch) return;
  onMove(e);
}
function gUp(e) {
  ptrs.delete(e.pointerId);
  if (lp) { clearTimeout(lp.t); lp = null; }
  if (pinch) { if (ptrs.size < 2) { pinch = null; ptrs.clear(); } return; }
  onUp(e);
  gestureUndo = false;
}

export function openEditor(id) {
  zoom = 1; panX = panY = 0;
  open(id);
  setMode(mode);
  resize();
}

function setMode(m) {
  mode = m;
  [...$('ed-tools').children].forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('ed-hint').innerHTML = HINTS[m].map(h => `<div>${h}</div>`).join('') + '<div><b>Strg + Z</b> – rückgängig</div>';
  if (m !== 'points') sel = -1;
  selObj = -1;
  $('ed-rs').hidden = m !== 'ramp'; $('ed-tb').hidden = $('ed-tsz').hidden = m !== 'terra'; updateRampUI();
  updatePanel(); draw();
}

function updateRampUI() {
  [...$('ed-rs').children].forEach(b => b.classList.toggle('on', +b.dataset.s === rampSize));
  [...$('ed-tb').children].forEach(b => b.classList.toggle('on', b.dataset.b === brush));
  [...$('ed-tsz').children].forEach(b => b.classList.toggle('on', +b.dataset.z === brushSize));
}

function open(id) {
  track = clone(getTrack(id));
  setLastTrackId(track.id);
  undo = []; sel = -1; dragP = dragO = -1; delArmed = false;
  $('ed-del').textContent = 'Löschen';
  $('ed-name').value = track.name;
  $('ed-forest').checked = track.forest;
  $('ed-laps').value = track.laps;
  $('ed-land').value = track.land;
  fillList();
  rebuild();
}

function fillList() {
  const list = $('ed-list');
  list.innerHTML = '';
  loadTracks().forEach(t => {
    const o = document.createElement('option');
    o.value = t.id; o.textContent = t.name; o.selected = t.id === track.id;
    list.appendChild(o);
  });
}

function create(name, ctrl, objects, forest = true) {
  const t = { id: newId(), name, ctrl, objects, forest, laps: track?.laps || 3, land: track?.land || 'flat', terra: [] };
  upsertTrack(t);
  open(t.id);
  draw();
}

function onDelete() {
  if (!delArmed) { delArmed = true; $('ed-del').textContent = 'Wirklich löschen?'; setTimeout(() => { delArmed = false; $('ed-del').textContent = 'Löschen'; }, 3000); return; }
  if (!deleteTrack(track.id)) { msg('Die letzte Strecke kann nicht gelöscht werden.'); return; }
  open(loadTracks()[0].id); draw();
  msg('Strecke gelöscht.');
}

function save() { upsertTrack(track); }

function rebuild() {
  path = buildPath(track.ctrl);
  const len = trackLength(path), ov = overlaps(path);
  const cnt = t => track.objects.filter(o => o.t === t).length;
  $('ed-info').textContent = `Länge: ${Math.round(len)} m · ${track.ctrl.length} Punkte · ${cnt('boost')} Boost · ${cnt('item')} Item-Boxen · ${track.objects.length} Objekte`;
  $('ed-warn').textContent = ov ? 'Achtung: Die Strecke kreuzt sich auf gleicher Höhe.' : '';
  $('ed-mkbridge').hidden = !ov;
  updatePanel();
  updateTerrain();
  draw();
}

// Kreuzung auf gleicher Höhe: den höheren Abschnitt anheben und als Brücke markieren
function autoBridge() {
  pushUndo();
  const n = track.ctrl.length;
  for (let tries = 0; tries < 4; tries++) {
    const p = buildPath(track.ctrl), c = findCrossing(p);
    if (!c) break;
    const [i, j] = c, up = p[i][3] > p[j][3] ? i : j, low = up === i ? j : i;
    const k = Math.floor(up / SEG), k2 = (k + 1) % n, hh = Math.min(H_MAX, Math.max(Math.round(p[low][3]) + 6, track.ctrl[k][3] || 0));
    track.ctrl[k][3] = Math.max(track.ctrl[k][3] || 0, hh); track.ctrl[k2][3] = Math.max(track.ctrl[k2][3] || 0, hh);
    track.ctrl[k][5] = 1;
    const loc = up % SEG; // Kreuzung nahe am Abschnittsende: Nachbarabschnitt gehört mit zur Brücke
    if (loc > SEG * .6) track.ctrl[k2][5] = 1;
    if (loc < SEG * .4) track.ctrl[(k - 1 + n) % n][5] = 1;
    sel = k;
  }
  save(); rebuild();
  msg(findCrossing(path) ? 'Brücke gebaut – an einer Stelle ist es noch zu eng, bitte Höhe prüfen.' : 'Brücke gebaut.');
}

function updatePanel() {
  const p = $('ed-pt');
  if (sel < 0 || !track || sel >= track.ctrl.length) { p.hidden = true; return; }
  p.hidden = false;
  $('pt-title').textContent = sel === 0 ? 'Startpunkt' : 'Punkt ' + (sel + 1);
  $('pt-w').value = track.ctrl[sel][2];
  $('pt-wv').textContent = track.ctrl[sel][2] + ' m';
  $('pt-start').disabled = sel === 0;
  $('pt-h').value = track.ctrl[sel][3] || 0;
  $('pt-hv').textContent = (track.ctrl[sel][3] || 0) + ' m';
  $('pt-bank').checked = !!track.ctrl[sel][4];
  $('pt-bridge').checked = !!track.ctrl[sel][5];
}

// Höhenkarte für die Draufsicht (grob, schnell)
function updateTerrain() {
  terra = computeTerrain(track, path, 64);
  const N = terra.N, W = N + 1;
  if (!hmCanvas) { hmCanvas = document.createElement('canvas'); }
  hmCanvas.width = hmCanvas.height = W;
  const c = hmCanvas.getContext('2d'), img = c.createImageData(W, W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const h = terra.data[j * W + i], k = (j * W + i) * 4;
    let r, g, b;
    const lake = isLake(terra, -HALF + i * terra.S, -HALF + j * terra.S);
    if (lake) { r = 60; g = 140; b = 214; }
    else if (h < -.5) { r = 70; g = 120; b = 70; }
    else if (h < 1) { r = 95; g = 174; b = 74; }
    else if (h < 12) { const t = (h - 1) / 11; r = 95 + t * 80; g = 174 - t * 40; b = 74 + t * 10; }
    else { const t = Math.min(1, (h - 12) / 14); r = 175 + t * 50; g = 134 + t * 80; b = 84 + t * 120; }
    const contour = Math.abs(h % 3) < .35 && h > WATER_Y ? .82 : 1;
    img.data[k] = r * contour; img.data[k + 1] = g * contour; img.data[k + 2] = b * contour; img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}

function setWidth(i, w, withUndo) {
  if (i < 0) return;
  if (withUndo) pushUndo();
  track.ctrl[i][2] = Math.max(W_MIN, Math.min(W_MAX, Math.round(w)));
  save(); rebuild();
}

function pushUndo() {
  undo.push(JSON.stringify({ c: track.ctrl, o: track.objects, f: track.forest, l: track.laps, la: track.land, t: track.terra }));
  if (undo.length > 80) undo.shift();
}
function doUndo() {
  if (!undo.length) { msg('Nichts mehr rückgängig zu machen.'); return; }
  const s = JSON.parse(undo.pop());
  track.ctrl = s.c; track.objects = s.o; track.forest = s.f; track.laps = s.l || 3; track.land = s.la || 'flat'; track.terra = s.t || [];
  $('ed-land').value = track.land;
  $('ed-forest').checked = track.forest; $('ed-laps').value = track.laps;
  sel = -1; save(); rebuild();
}

function removePoint(i) {
  if (track.ctrl.length <= 4) { msg('Eine Strecke braucht mindestens 4 Punkte.'); return; }
  pushUndo();
  track.ctrl.splice(i, 1); sel = -1; hover = null;
  save(); rebuild();
}
function removeObj(i) {
  pushUndo();
  track.objects.splice(i, 1); hover = null; selObj = -1;
  save(); rebuild();
}

// ---------------- Koordinaten ----------------
function resize() {
  dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const size = Math.min(w, h) * 0.96;
  baseScale = size / WORLD; baseOX = (w - size) / 2; baseOY = (h - size) / 2;
  applyView();
}
const toWorld = e => {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left - offX) / scale - HALF, (e.clientY - r.top - offY) / scale - HALF];
};
const toScreen = (x, z) => [offX + (x + HALF) * scale, offY + (z + HALF) * scale];
const clamp = v => Math.max(-LIMIT, Math.min(LIMIT, v));
const r1 = v => Math.round(v * 10) / 10;
const iconR = (t, o) => t === 'ramp' ? Math.max(RAMP[o?.s || 2].L / 2 * scale, 9) : Math.max({ boost: 3.5, item: 1, tree: 2.2, cone: .5, rock: 1.6, tramp: TRAMP_R, portal: PORTAL_R, ice: ICE_R, mud: MUD_R, spin: SPIN_R, hammer: 2, coin: .55 }[t] * scale, t === 'boost' ? 9 : t === 'coin' ? 5 : 7);

function mousePx(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function hitPoint(e) {
  const [mx, my] = mousePx(e);
  let best = -1, bd = 14 * 14;
  track.ctrl.forEach((p, i) => { const [sx, sy] = toScreen(p[0], p[1]), d = (sx - mx) ** 2 + (sy - my) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}
function hitObj(e) {
  const [mx, my] = mousePx(e);
  let best = -1, bd = Infinity;
  track.objects.forEach((o, i) => {
    const [sx, sy] = toScreen(o.x, o.z), d = (sx - mx) ** 2 + (sy - my) ** 2, r = Math.max(10, iconR(o.t, o));
    if (d < r * r && d < bd) { bd = d; best = i; }
  });
  return best;
}

// ---------------- Maus / Touch ----------------
function onDown(e) {
  const w = toWorld(e), x = clamp(w[0]), z = clamp(w[1]);
  const oi = hitObj(e), pi = mode === 'points' ? hitPoint(e) : -1;

  if (e.button === 2) {
    if (pi >= 0) removePoint(pi); else if (oi >= 0) removeObj(oi);
    return;
  }
  if (mode === 'erase') { if (oi >= 0) removeObj(oi); return; }
  if (mode === 'terra') { pushUndo(); painting = true; lastStamp = null; stamp(x, z); cv.setPointerCapture(e.pointerId); return; }

  if (mode === 'points') {
    if (pi >= 0) { pushUndo(); dragP = pi; sel = pi; }
    else {
      const n = nearestOnPath(path, w[0], w[1]);
      if (n.d < n.w / 2 + 3) {
        pushUndo();
        const ci = Math.floor(n.i / SEG) + 1, wid = track.ctrl[ci - 1][2];
        const hp = track.ctrl[ci - 1][3] || 0, hn = track.ctrl[ci % track.ctrl.length][3] || 0;
        track.ctrl.splice(ci, 0, [Math.round(x), Math.round(z), wid, Math.round((hp + hn) / 2), 0]);
        dragP = ci; sel = ci;
        rebuild();
      } else { sel = -1; updatePanel(); draw(); return; }
    }
  } else {
    if (oi >= 0) { pushUndo(); dragO = oi; selObj = oi; if (track.objects[oi].t === 'ramp') { rampSize = track.objects[oi].s; updateRampUI(); } }
    else {
      if (track.objects.length >= MAX_OBJ) { msg('Maximal ' + MAX_OBJ + ' Objekte pro Strecke.'); return; }
      const n = nearestOnPath(path, w[0], w[1]), onTrack = n.d < n.w / 2 + 1;
      if (/^(boost|ramp|portal|spin|hammer)$/.test(mode) && !onTrack) { msg(OBJ[mode].name + ' gehört auf die Straße.'); return; }
      pushUndo();
      if (mode === 'item' && onTrack) track.objects.push(...itemRow(path, n.i));
      else if (mode === 'coin' && onTrack) { for (let k = 0; k < 4; k++) { const p = path[(n.i + k * 2) % path.length]; track.objects.push({ t: 'coin', x: r1(p[0]), z: r1(p[1]) }); } }
      else if (mode === 'hammer') { const p = path[n.i]; track.objects.push({ t: 'hammer', x: r1(p[0]), z: r1(p[1]) }); }
      else { const o = { t: mode, x: r1(x), z: r1(z) }; if (mode === 'ramp') o.s = rampSize; track.objects.push(o); dragO = selObj = track.objects.length - 1; }
      save(); rebuild();
    }
  }
  cv.setPointerCapture(e.pointerId);
  updatePanel(); draw();
}
function stamp(x, z) {
  if (lastStamp && Math.hypot(x - lastStamp[0], z - lastStamp[1]) < brushSize * .35) return;
  lastStamp = [x, z];
  if (track.terra.length >= 600) { msg('Maximale Anzahl Pinselstriche erreicht – „Alles zurück“ oder Rückgängig nutzen.'); return; }
  track.terra.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, brushSize, brush === 'hill' ? 1.6 : brush === 'dip' ? -2 : 0, brush === 'flat' ? 1 : brush === 'lake' ? 2 : 0]);
  const now = performance.now();
  if (now - terraT > 120) { terraT = now; updateTerrain(); draw(); }
}

function onMove(e) {
  if (painting) { const w = toWorld(e); stamp(clamp(w[0]), clamp(w[1])); return; }
  if (dragP >= 0) {
    const w = toWorld(e);
    track.ctrl[dragP][0] = Math.round(clamp(w[0])); track.ctrl[dragP][1] = Math.round(clamp(w[1]));
    rebuild();
  } else if (dragO >= 0) {
    const w = toWorld(e), o = track.objects[dragO];
    o.x = r1(clamp(w[0])); o.z = r1(clamp(w[1]));
    draw();
  } else {
    const pi = mode === 'points' ? hitPoint(e) : -1, oi = pi < 0 && mode !== 'points' ? hitObj(e) : -1;
    const h = pi >= 0 ? 'p' + pi : oi >= 0 ? 'o' + oi : null;
    if (h !== hover) { hover = h; draw(); }
    let cur = 'default';
    if (pi >= 0 || oi >= 0) cur = mode === 'erase' ? 'not-allowed' : 'grab';
    else if (mode === 'points') { const n = nearestOnPath(path, ...toWorld(e)); if (n.d < n.w / 2 + 3) cur = 'copy'; }
    else if (mode !== 'erase') cur = 'crosshair';
    cv.style.cursor = cur;
  }
}
function onUp() {
  if (painting) { painting = false; save(); updateTerrain(); draw(); return; }
  if (dragP >= 0 || dragO >= 0) {
    if (dragO >= 0 && /^(boost|ramp|portal|spin|hammer)$/.test(track.objects[dragO]?.t)) {
      const o = track.objects[dragO], n = nearestOnPath(path, o.x, o.z);
      if (n.d > n.w / 2 + 1) { o.x = r1(path[n.i][0]); o.z = r1(path[n.i][1]); msg('Zurück auf die Straße gesetzt.'); }
    }
    dragP = dragO = -1; save(); rebuild();
  }
}

// ---------------- Zeichnen ----------------
function drawObj(o, hot) {
  const [x, y] = toScreen(o.x, o.z), r = iconR(o.t, o);
  ctx.save(); ctx.translate(x, y);
  if (o.t === 'boost') {
    const n = nearestOnPath(path, o.x, o.z);
    ctx.rotate(-n.h);
    const w = Math.max(5 * scale, 12), l = Math.max(7 * scale, 16);
    ctx.fillStyle = '#ff8a00'; ctx.fillRect(-w / 2, -l / 2, w, l);
    ctx.strokeStyle = '#ffe94a'; ctx.lineWidth = Math.max(2, scale * .8); ctx.lineJoin = 'round';
    for (const k of [-.2, .2]) { ctx.beginPath(); ctx.moveTo(-w * .35, (k - .15) * l); ctx.lineTo(0, (k + .1) * l); ctx.lineTo(w * .35, (k - .15) * l); ctx.stroke(); }
  } else if (o.t === 'ramp') {
    const n = nearestOnPath(path, o.x, o.z), R = RAMP[o.s];
    ctx.rotate(-n.h);
    const w = Math.max(R.W * scale, 12), l = Math.max(R.L * scale, 12);
    const g = ctx.createLinearGradient(0, -l / 2, 0, l / 2);
    g.addColorStop(0, '#2f6fe0'); g.addColorStop(1, '#bfe0ff');
    ctx.fillStyle = g; ctx.fillRect(-w / 2, -l / 2, w, l);
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-w / 2, l / 2 - 3, w, 3);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(-w / 2, -l / 2, w, l);
    ctx.rotate(n.h); ctx.fillStyle = '#fff'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(['', 'S', 'M', 'L'][o.s], 0, 1);
  } else if (o.t === 'tramp') {
    ctx.fillStyle = '#e23b2e'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#24262b'; ctx.beginPath(); ctx.arc(0, 0, r * .75, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * .2 : r * .45; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill();
  } else if (o.t === 'portal') {
    const pp = portalPairs(track.objects).find(q => q.o === o), col = '#' + PORTAL_COLORS[pp.pair % PORTAL_COLORS.length].toString(16).padStart(6, '0');
    const n = nearestOnPath(path, o.x, o.z); ctx.rotate(-n.h);
    ctx.globalAlpha = pp.other ? 1 : .45;
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, scale * .6); ctx.beginPath(); ctx.ellipse(0, 0, r, Math.max(3, r * .3), 0, 0, 7); ctx.stroke();
    ctx.rotate(n.h); ctx.fillStyle = '#fff'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pp.other ? (track.objects.filter(q => q.t === 'portal').indexOf(o) % 2 ? 'B' : 'A') : '?', 0, 1);
    ctx.globalAlpha = 1;
  } else if (o.t === 'ice') {
    ctx.fillStyle = 'rgba(210,240,255,.85)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r * .5, -r * .2); ctx.lineTo(r * .4, r * .3); ctx.moveTo(-r * .1, r * .5); ctx.lineTo(r * .3, -r * .4); ctx.stroke();
  } else if (o.t === 'mud') {
    ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, rr = r * (.85 + .15 * Math.sin(i * 2.7)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill();
  } else if (o.t === 'spin') {
    ctx.fillStyle = '#8a4fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); for (let t = 0; t < 1; t += .05) { const a = t * 9, rr = t * r * .9; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke();
  } else if (o.t === 'hammer') {
    const n = nearestOnPath(path, o.x, o.z), w = Math.max((n.w / 2 + 1.5) * scale, 12);
    ctx.rotate(-n.h);
    ctx.strokeStyle = '#6b4a1e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(w, 0); ctx.stroke();
    ctx.fillStyle = '#e23b2e'; ctx.fillRect(-r * .9, -r * .5, r * 1.8, r);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(-r * .15, -r * .5, r * .3, r);
  } else if (o.t === 'coin') {
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a6400'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (o.t === 'item') {
    const s = r * 1.6, g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    ['#ff4f6d', '#ffe94a', '#4fe08a', '#4cc3ff', '#b46bff'].forEach((c, i) => g.addColorStop(i / 4, c));
    ctx.fillStyle = g; ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(-s / 2, -s / 2, s, s);
  } else if (o.t === 'tree') {
    ctx.fillStyle = '#2f7d32'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.arc(0, 0, r * .3, 0, Math.PI * 2); ctx.fill();
  } else if (o.t === 'cone') {
    ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(0, -r * 1.2); ctx.lineTo(r, r * .8); ctx.lineTo(-r, r * .8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-r * .45, -r * .05, r * .9, r * .3);
  } else if (o.t === 'rock') {
    ctx.fillStyle = '#8b8f96'; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * .85); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#5f636a'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
  if (hot) { ctx.beginPath(); ctx.arc(x, y, Math.max(10, r) + 3, 0, Math.PI * 2); ctx.strokeStyle = mode === 'erase' ? '#ff4f4f' : '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
}

// Brücken auf der Karte: helle Brüstung an beiden Seiten
function drawBridges() {
  const n = path.length;
  ctx.lineCap = 'butt';
  for (const [lw, col] of [[Math.max(4, scale * 1.4), '#3a2f25'], [Math.max(2, scale * .7), '#f4efe2']]) {
    ctx.lineWidth = lw; ctx.strokeStyle = col;
    for (let i = 0; i < n; i++) {
      if (!path[i][5]) continue;
      const a = path[i], b = path[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lx = (b[1] - a[1]) / l, lz = -(b[0] - a[0]) / l;
      for (const s of [1, -1]) {
        const oa = s * (a[2] / 2 + 1), ob = s * (b[2] / 2 + 1);
        ctx.beginPath(); ctx.moveTo((a[0] + lx * oa + HALF) * scale, (a[1] + lz * oa + HALF) * scale); ctx.lineTo((b[0] + lx * ob + HALF) * scale, (b[1] + lz * ob + HALF) * scale); ctx.stroke();
      }
    }
  }
}

function draw() {
  if (!ctx || !track) return;
  const w = cv.clientWidth, h = cv.clientHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#244a2a'; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.translate(offX, offY);
  if (hmCanvas) { ctx.imageSmoothingEnabled = true; ctx.drawImage(hmCanvas, 0, 0, WORLD * scale, WORLD * scale); }
  drawTrack(ctx, path, scale, false, Math.random, !hmCanvas, path.some(p => Math.abs(p[3]) > .5) ? heightColor : null);
  drawBridges();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e23b2e'; ctx.strokeRect(0, 0, WORLD * scale, WORLD * scale);
  ctx.setLineDash([6, 6]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.strokeRect((HALF - LIMIT) * scale, (HALF - LIMIT) * scale, LIMIT * 2 * scale, LIMIT * 2 * scale);
  if (mode === 'points') {
    ctx.beginPath();
    track.ctrl.forEach((p, i) => { const x = (p[0] + HALF) * scale, y = (p[1] + HALF) * scale; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.stroke();
  }
  ctx.setLineDash([]);
  // Fahrtrichtungspfeile entlang der Strecke
  ctx.fillStyle = 'rgba(255,216,74,.85)';
  for (let i = 0; i < path.length; i += SEG * 2) {
    const a = path[i], b = path[(i + 3) % path.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), s = i === 0 ? 1.4 : 0.8;
    ctx.save(); ctx.translate((a[0] + HALF) * scale, (a[1] + HALF) * scale); ctx.rotate(ang); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(i === 0 ? 26 : 8, 0); ctx.lineTo(i === 0 ? 12 : -4, -8); ctx.lineTo(i === 0 ? 12 : -4, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Objekte
  track.objects.forEach((o, i) => drawObj(o, hover === 'o' + i || (i === selObj && mode !== 'points')));
  // Punkte
  ctx.font = '700 11px "Baloo 2", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const faded = mode !== 'points';
  ctx.globalAlpha = faded ? 0.45 : 1;
  track.ctrl.forEach((p, i) => {
    const [x, y] = toScreen(p[0], p[1]), hot = hover === 'p' + i || i === sel, r = hot ? 11 : faded ? 6 : 9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#2fbf4a' : i === sel ? '#ff8a00' : '#ffd84a'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = hover === 'p' + i ? '#fff' : '#1a1a1a'; ctx.stroke();
    if (!faded) { ctx.fillStyle = '#1a1a1a'; ctx.fillText(i === 0 ? 'S' : String(i + 1), x, y + 1); }
    if (!faded && (p[3] || p[4])) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 3; const t = (p[3] ? (p[3] > 0 ? '+' : '') + p[3] + ' m' : '') + (p[4] ? ' ⟋' : ''); ctx.strokeText(t, x, y - 16); ctx.fillText(t, x, y - 16); }
  });
  ctx.globalAlpha = 1;
}

// ---------------- Teilen-Dialog / Meldungen ----------------
function msg(text, id = 'ed-msg') {
  const el = $(id); el.textContent = text;
  clearTimeout(msgTimer); msgTimer = setTimeout(() => { el.textContent = ''; }, 3500);
}
