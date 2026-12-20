// Fahrmodus: 3D-Szene, Kart, Arcade-Physik, Kamera, HUD
import * as THREE from 'three';
import { buildKart, disposeObject, animateKart } from './models.js';
import { resultsEnter } from './race.js';
import { initRace, setupRace, beginRace, canDrive, isDone, tickRace, respawnPoint, raceRunning, raceTime, raceLaps, playerProgress } from './race.js';
import { makeOpponents, clearOpponents, updateOpponents, opponents, gridSlot, progress } from './ai.js';
import { TOUCH, initTouch, tiltSteer, vibrate, goFullscreen, touchSettings, setTouchSetting } from './touch.js';
import { computeTerrain, roadQuery, WATER_Y, isLake, heightColor } from './terrain.js';
import { buildRoad, buildTerrainMesh } from './road.js';
import { buildFeatures, drawGroundFeatures, animateFeatures, affect, COIN_MAX } from './features.js';
import { initItems, clearItems, updateItems, useItem, grantRoulette, tickRoulette, aiItem, ICONS, ITEMS } from './items.js';
import { calcStats, physics, normalizeKart, normalizeDriver } from './parts.js';
import { WORLD, HALF, buildPath, drawTrack, buildMask, makeRng, hashCtrl, startInfo, nearestOnPath, RAMP } from './track.js';

const $ = id => document.getElementById(id);

// Fahrwerte kommen aus den Teilen (parts.js)
let P = physics(calcStats(normalizeKart({}), normalizeDriver({})));

let renderer, scene, camera, container, kart, shadow, padTex;
let active = false, started = false, onExit = null, lastRun = null, camMode = 0, helpOn = true;
let TER = null, roadAt = () => null, grassTex = null;
let mini = null, miniOn = true, miniT = 0, paused = false, offT = 0;
let trackGroup = null, onRoad = () => true, colliders = [], pads = [], items = [], cones = [], ramps = [], PATH = [], itemMat, rampTex, msgT = 0;
const keys = {};
const parts = [];
let pi = 0;
const lam = c => new THREE.MeshLambertMaterial({ color: c });

export function initGame(el) {
  container = el;

  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, TOUCH ? 1 : 1.25));
  renderer.setSize(innerWidth, innerHeight);
  container.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd3ff);
  scene.fog = new THREE.Fog(0x8fd3ff, 130, 360);
  camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 700);
  scene.add(new THREE.HemisphereLight(0xe6f6ff, 0x4f7f3a, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(60, 100, 40); scene.add(sun);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  // Feste Umgebung
  // Wiese rund um das Gelände (nur außerhalb, damit Seen im Gelände nicht verdeckt werden)
  const outerM = lam(0x5aa646), F = 700;
  for (const [w, d, x, z] of [[F * 2, F - HALF, 0, -(HALF + (F - HALF) / 2)], [F * 2, F - HALF, 0, HALF + (F - HALF) / 2], [F - HALF, WORLD, -(HALF + (F - HALF) / 2), 0], [F - HALF, WORLD, HALF + (F - HALF) / 2, 0]]) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), outerM); o.rotation.x = -Math.PI / 2; o.position.set(x, -0.05, z); scene.add(o);
  }
  [[0, -HALF, 0], [0, HALF, 0], [-HALF, 0, 1], [HALF, 0, 1]].forEach(([x, z, rot], i) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(WORLD, 1.2, 0.8), lam(i % 2 ? 0xffffff : 0xe23b2e));
    w.position.set(x, 0.6, z); w.rotation.y = rot ? Math.PI / 2 : 0; scene.add(w);
  });
  const hr = makeRng(42);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + hr() * .3, r = 260 + hr() * 80, h = 40 + hr() * 60;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(50 + hr() * 40, h, 6), new THREE.MeshLambertMaterial({ color: i % 2 ? 0x4f8f4a : 0x6a9a5a, flatShading: true }));
    hill.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); scene.add(hill);
  }

  // Boost-Feld-Textur (wird von allen Feldern geteilt)
  const pc = document.createElement('canvas'); pc.width = 64; pc.height = 128;
  const c = pc.getContext('2d'); c.fillStyle = '#ff8a00'; c.fillRect(0, 0, 64, 128);
  c.strokeStyle = '#ffe94a'; c.lineWidth = 10; c.lineJoin = 'round';
  for (let y = 0; y < 128; y += 64) { c.beginPath(); c.moveTo(8, y + 10); c.lineTo(32, y + 44); c.lineTo(56, y + 10); c.stroke(); }
  padTex = new THREE.CanvasTexture(pc); padTex.wrapT = THREE.RepeatWrapping; padTex.repeat.set(1, 2); padTex.colorSpace = THREE.SRGBColorSpace;

  // Item-Box-Material (Regenbogen mit Fragezeichen)
  const ic = document.createElement('canvas'); ic.width = ic.height = 64;
  const ix = ic.getContext('2d'), ig = ix.createLinearGradient(0, 0, 64, 64);
  ['#ff4f6d', '#ffb02e', '#ffe94a', '#4fe08a', '#4cc3ff', '#b46bff'].forEach((c, i, a) => ig.addColorStop(i / (a.length - 1), c));
  ix.fillStyle = ig; ix.fillRect(0, 0, 64, 64);
  ix.strokeStyle = 'rgba(255,255,255,.9)'; ix.lineWidth = 4; ix.strokeRect(2, 2, 60, 60);
  ix.fillStyle = '#fff'; ix.font = 'bold 44px sans-serif'; ix.textAlign = 'center'; ix.textBaseline = 'middle'; ix.fillText('?', 32, 35);
  const itex = new THREE.CanvasTexture(ic); itex.colorSpace = THREE.SRGBColorSpace;
  // Rampen-Belag: gelb-schwarze Pfeile Richtung Kante
  const rc = document.createElement('canvas'); rc.width = 64; rc.height = 128;
  const rx = rc.getContext('2d'); rx.fillStyle = '#ffd23a'; rx.fillRect(0, 0, 64, 128);
  rx.strokeStyle = '#1a1a1a'; rx.lineWidth = 9; rx.lineJoin = 'round';
  for (let y = 0; y < 128; y += 42) { rx.beginPath(); rx.moveTo(8, y + 8); rx.lineTo(32, y + 32); rx.lineTo(56, y + 8); rx.stroke(); }
  rampTex = new THREE.CanvasTexture(rc); rampTex.colorSpace = THREE.SRGBColorSpace;
  itemMat = new THREE.MeshLambertMaterial({ map: itex, transparent: true, opacity: .88, emissive: 0x333333 });

  kart = buildKart(normalizeKart({}), normalizeDriver({})); scene.add(kart.root);
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);

  const sparkG = new THREE.BoxGeometry(.16, .16, .16);
  for (let i = 0; i < 120; i++) { const p = new THREE.Mesh(sparkG, new THREE.MeshBasicMaterial({ color: 0xffffff })); p.visible = false; scene.add(p); parts.push({ m: p, life: 0, max: 1, v: new THREE.Vector3() }); }

  // Eingabe
  $('g-start').addEventListener('click', () => begin());
  addEventListener('keydown', e => {
    if (!active) return;
    if (e.target.tagName === 'INPUT') e.target.blur();
    if (e.code === 'Escape') { e.stopImmediatePropagation(); exit(); return; }
    if (isDone() && !$('results').hidden) { if (e.code === 'Enter') { e.preventDefault(); resultsEnter(); } return; }
    begin();
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyR') respawn();
    if (e.code === 'KeyE' && canDrive() && !(K.spinT > 0)) useItem(K, racers(), down('KeyS', 'ArrowDown'));
    if (e.code === 'KeyC') camMode ^= 1;
    if (e.code === 'KeyM') { miniOn = !miniOn; $('minimap').hidden = !miniOn; }
    if (e.code === 'KeyH') { helpOn = !helpOn; $('help').style.display = helpOn ? 'block' : 'none'; }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', clearKeys);
  $('g-back').addEventListener('click', exit);
  initTouch(keys, { item: () => { begin(); if (canDrive() && !(K.spinT > 0)) useItem(K, racers(), down('KeyS', 'ArrowDown')); }, pause: () => setPause(true) });
  $('p-resume').addEventListener('click', () => setPause(false));
  $('p-restart').addEventListener('click', () => { setPause(false); runTrack(...lastRun); });
  $('p-quit').addEventListener('click', () => { setPause(false); exit(); });
  $('p-tilt').checked = touchSettings.tilt; $('p-vibe').checked = touchSettings.vibe;
  $('p-tilt').addEventListener('change', e => setTouchSetting('tilt', e.target.checked));
  $('p-vibe').addEventListener('change', e => setTouchSetting('vibe', e.target.checked));
  $('p-map').addEventListener('change', e => { miniOn = e.target.checked; $('minimap').hidden = !miniOn; });
  initRace(scene, { msg: showMsg, exit, restart: () => runTrack(...lastRun) });
  initItems(scene, {
    groundAt, spawn, colliders: () => colliders,
    onHit(r, owner, type, res) {
      if (r === K) { showMsg(res === 'shield' ? 'Schutzblase geplatzt!' : res === 'hit' ? 'Getroffen!' : ''); vibrate(res === 'hit' ? [90, 40, 90] : 40); }
      else if (owner === K && res === 'hit') showMsg('Treffer: ' + r.name + '!');
    },
  });

  requestAnimationFrame(loop);
}

function showMsg(t) { $('gmsg').textContent = t; msgT = 1.6; if (t === 'ZIEL!') vibrate([60, 50, 60, 50, 160]); else if (t === 'Bumm!' || t === 'Platsch!') vibrate(120); }
function setPause(on) {
  if (!active) return;
  paused = on; $('pause').hidden = !on; clearKeys();
  document.querySelectorAll('#tc .down').forEach(b => b.classList.remove('down'));
  if (!on) clock.getDelta();
}
function clearKeys() { for (const c in keys) keys[c] = false; }
function begin() { if (!started) { started = true; $('g-start').style.display = 'none'; beginRace(); goFullscreen(); } }

export function runTrack(track, kartCfg, driverCfg, exitCb, mode = 'race', opts = {}) {
  lastRun = [track, kartCfg, driverCfg, exitCb, mode, opts];
  onExit = exitCb;
  scene.remove(kart.root); disposeObject(kart.root);
  kart = buildKart(kartCfg, driverCfg); scene.add(kart.root);
  P = physics(calcStats(kartCfg, driverCfg));
  $('g-who').textContent = `${kartCfg.name} · ${driverCfg.name}`;
  loadTrack(track);
  const opp = mode === 'race' ? (opts.opponents ?? 5) : 0;
  clearItems();
  if (opp > 0) { makeOpponents(scene, PATH, opp, opts.difficulty || 'normal', Math.random, opts.presets || null); startPos = gridSlot(PATH, opp); }
  else { clearOpponents(); startPos = null; }
  playerWeight = calcStats(kartCfg, driverCfg).weight;
  reset();
  setupRace(track, PATH, mode, kartCfg, driverCfg, opts);
  started = false;
  $('g-name').textContent = track.name;
  $('g-mode').textContent = mode === 'free' ? 'Freies Fahren (Testfahrt)' : `${mode === 'race' ? 'Rennen gegen ' + opp + ' Gegner' : 'Zeitfahren gegen deinen Geist'} · ${track.laps || 3} Runden – Gas kurz vor LOS gibt einen Raketenstart`;
  $('g-start').style.display = 'flex';
  clearKeys();
  active = true;
  clock.getDelta();
}

function exit() {
  active = false; paused = false; $('pause').hidden = true; clearKeys();
  if (onExit) onExit();
}

// ---------------- Strecke laden ----------------
function disposeGroup(g) {
  g.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m === itemMat) return; if (m.map && m.map !== padTex && m.map !== rampTex) m.map.dispose(); m.dispose(); });
  });
}

function loadTrack(track) {
  if (trackGroup) { scene.remove(trackGroup); disposeGroup(trackGroup); }
  trackGroup = new THREE.Group(); scene.add(trackGroup);
  const ctrl = track.ctrl, objs = track.objects || [];
  PATH = buildPath(ctrl);
  const rnd = makeRng(hashCtrl(ctrl));

  // Gelände + Straße als 3D-Band
  TER = computeTerrain(track, PATH, TOUCH ? 96 : 128);
  roadAt = roadQuery(PATH, TER.sg);
  if (!grassTex) {
    const gc = document.createElement('canvas'); gc.width = gc.height = 512;
    const gx = gc.getContext('2d'), gr = makeRng(11);
    gx.fillStyle = '#5fae4a'; gx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2500; i++) { gx.fillStyle = gr() < .5 ? 'rgba(40,110,40,.25)' : 'rgba(150,205,95,.22)'; const r = 2 + gr() * 6; gx.fillRect(gr() * 512, gr() * 512, r, r); }
    grassTex = new THREE.CanvasTexture(gc); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(10, 10);
    grassTex.colorSpace = THREE.SRGBColorSpace; grassTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  trackGroup.add(buildTerrainMesh(TER, grassTex));
  trackGroup.add(buildRoad(PATH, TER, roadAt));
  // Seen: Wasserflächen nur über echten Senken (nicht über tiefen Straßen)
  const wpos = [], { N: TN, S: TS } = TER;
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) {
    const x = -HALF + (i + .5) * TS, z = -HALF + (j + .5) * TS;
    if (!isLake(TER, x, z)) continue;
    const rr = roadAt(x, z); if (rr && rr.y < WATER_Y + 1.5) continue;
    const x0 = x - TS * .5, x1 = x + TS * .5, z0 = z - TS * .5, z1 = z + TS * .5;
    wpos.push(x0, WATER_Y, z0, x0, WATER_Y, z1, x1, WATER_Y, z0, x1, WATER_Y, z0, x0, WATER_Y, z1, x1, WATER_Y, z1);
  }
  if (wpos.length) {
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.computeVertexNormals();
    trackGroup.add(new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ color: 0x3f8fd6, transparent: true, opacity: .82, emissive: 0x0a2a4a, side: THREE.DoubleSide })));
  }

  onRoad = buildMask(PATH);
  buildMinimap();
  buildFeatures(trackGroup, PATH, objs, {
    msg: showMsg, groundY: (x, z, y) => groundAt(x, z, y).y, decal: makeDecal,
    splash(r, c) { tmp.set(r.x, r.y + .3, r.z); spawn(tmp, c, 4, 2.5, .4); },
    coin(r, pos) { for (let j = 0; j < 6; j++) spawn(pos, 0xffd23a, 4, 3, .4); },
    portal(r, c) { tmp.set(r.x, r.y + 1.2, r.z); for (let j = 0; j < 16; j++) spawn(tmp, c, 8, 4, .5); if (r === K) showMsg('Teleport!'); },
    hammer(r, res) { if (r === K) showMsg(res === 'shield' ? 'Schutzblase geplatzt!' : 'Bumm!'); },
  });
  colliders = []; pads = []; items = []; cones = []; ramps = [];
  const d = new THREE.Object3D();

  // Bäume: automatischer Wald + selbst gesetzte
  const treePos = objs.filter(o => o.t === 'tree').map(o => [o.x, o.z, 1.1]);
  if (track.forest !== false) {
    const near = [[0,0],[13,0],[-13,0],[0,13],[0,-13],[9,9],[-9,-9],[9,-9],[-9,9]];
    let n = 0;
    for (let t = 0; t < 800 && n < 90; t++) {
      const x = (rnd() - .5) * 280, z = (rnd() - .5) * 280, s = 0.8 + rnd() * 0.7;
      if (near.some(([a, b]) => onRoad(x + a, z + b)) || TER.nat(x, z) < WATER_Y + .4) continue;
      treePos.push([x, z, s]); n++;
    }
  }
  if (treePos.length) {
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35, .45, 2, 6), lam(0x7a5230), treePos.length);
    const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 5, 7), new THREE.MeshLambertMaterial({ color: 0x2f7d32, flatShading: true }), treePos.length);
    treePos.forEach(([x, z, s], i) => {
      const y0 = surf(x, z);
      d.position.set(x, y0 + s, z); d.scale.setScalar(s); d.rotation.set(0, 0, 0); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
      d.position.set(x, y0 + 4.3 * s, z); d.updateMatrix(); leaves.setMatrixAt(i, d.matrix);
      colliders.push({ x, z, r: 0.7 * s, base: y0, hgt: 6 * s });
    });
    trackGroup.add(trunks, leaves);
  }

  // Felsen
  const rocks = objs.filter(o => o.t === 'rock');
  if (rocks.length) {
    const rm = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.6, 0), new THREE.MeshLambertMaterial({ color: 0x8b8f96, flatShading: true }), rocks.length);
    rocks.forEach((o, i) => {
      const y0 = surf(o.x, o.z);
      d.position.set(o.x, y0 + 0.9, o.z); d.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); d.scale.set(1, 0.75, 1); d.updateMatrix(); rm.setMatrixAt(i, d.matrix);
      colliders.push({ x: o.x, z: o.z, r: 1.5, base: y0, hgt: 2.2 });
    });
    trackGroup.add(rm);
  }

  // Hütchen (umfahrbar, stehen nach ein paar Sekunden wieder)
  const coneG = new THREE.ConeGeometry(.4, 1, 10), coneM = lam(0xff7a1a), stripeM = lam(0xffffff);
  const stripeG = new THREE.CylinderGeometry(.23, .29, .14, 10);
  objs.filter(o => o.t === 'cone').forEach(o => {
    const y0 = surf(o.x, o.z);
    const g = new THREE.Group(); g.position.set(o.x, y0, o.z);
    const c = new THREE.Mesh(coneG, coneM); c.position.y = .5; g.add(c);
    const s = new THREE.Mesh(stripeG, stripeM); s.position.y = .55; g.add(s);
    trackGroup.add(g);
    cones.push({ g, hx: o.x, hz: o.z, hy: y0, hit: false, t: 0, v: new THREE.Vector3(), spin: 0 });
  });

  // Item-Boxen
  const boxG = new THREE.BoxGeometry(1.6, 1.6, 1.6);
  objs.filter(o => o.t === 'item').forEach((o, i) => {
    const yb = surf(o.x, o.z);
    const m = new THREE.Mesh(boxG, itemMat); m.position.set(o.x, yb + 1.3, o.z);
    trackGroup.add(m);
    items.push({ m, x: o.x, z: o.z, yb, t: 0, ph: i * 0.7 });
  });

  // Boost-Felder: Richtung folgt automatisch der Strecke
  // Rampen: Keil aus Dreiecks-Profil, steigt in Fahrtrichtung an
  objs.filter(o => o.t === 'ramp').forEach(o => {
    const R = RAMP[o.s] || RAMP[2], n = nearestOnPath(PATH, o.x, o.z);
    const shape = new THREE.Shape([new THREE.Vector2(-R.L / 2, 0), new THREE.Vector2(R.L / 2, 0), new THREE.Vector2(R.L / 2, R.H)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: R.W, bevelEnabled: false });
    geo.translate(0, 0, -R.W / 2); geo.rotateY(-Math.PI / 2);
    const base = surf(o.x, o.z);
    const grp = new THREE.Group(); grp.position.set(o.x, base, o.z); grp.rotation.y = n.h;
    grp.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x2f6fe0, flatShading: true })));
    const th = Math.atan2(R.H, R.L), hyp = Math.hypot(R.L, R.H);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(R.W * .96, hyp), new THREE.MeshLambertMaterial({ map: rampTex }));
    top.rotation.x = -Math.PI / 2 - th; top.position.set(0, R.H / 2 + .02, -.02);
    grp.add(top); trackGroup.add(grp);
    ramps.push({ x: o.x, z: o.z, base, h: n.h, s: Math.sin(n.h), c: Math.cos(n.h), W: R.W, L: R.L, H: R.H });
  });

  objs.filter(o => o.t === 'boost').forEach(o => {
    const n = nearestOnPath(PATH, o.x, o.z);
    trackGroup.add(makeDecal(new THREE.PlaneGeometry(5, 7, 4, 6), new THREE.MeshBasicMaterial({ map: padTex }), o.x, o.z, n.h, .06));
    pads.push({ x: o.x, z: o.z });
  });
}

// ---------------- Partikel ----------------
function spawn(pos, color, spread, up, life) {
  const p = parts[pi = (pi + 1) % parts.length];
  p.m.position.copy(pos); p.m.material.color.setHex(color); p.m.visible = true;
  p.v.set((Math.random() - .5) * spread, up * (0.5 + Math.random()), (Math.random() - .5) * spread);
  p.life = p.max = life;
}
function updateParts(dt) {
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
    p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < .05) { p.m.position.y = .05; p.v.y *= -.3; }
    p.m.scale.setScalar(Math.max(.1, p.life / p.max));
  }
}

// ---------------- Fahrphysik (Arcade) ----------------
const K = {};
let camH = 0, camInit = true, startPos = null, playerWeight = 5;
const level = c => c > 3.6 ? 3 : c > 2.2 ? 2 : c > 1.0 ? 1 : 0;
const DCOL = [0x9aa3ad, 0x4cc3ff, 0xff9a1f, 0xff4fd8];
const DNAME = ['', 'Mini-Turbo: Blau', 'Super-Turbo: Orange', 'Ultra-Turbo: Pink'];
const angDiff = (a, b) => ((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const tmp = new THREE.Vector3();
const down = (...c) => c.some(x => keys[x]);

// Oberfläche ohne Rampen: Straße (passende Ebene bei Brücken) oder Gelände
function surf(x, z, yHint = 1e9) {
  const r = roadAt(x, z, yHint);
  return r ? r.y : (TER ? TER.at(x, z) : 0);
}
function groundAt(x, z, yHint = 1e9) {
  let y = surf(x, z, yHint), r = null;
  for (const q of ramps) {
    const dx = x - q.x, dz = z - q.z, f = dx * q.s + dz * q.c, sd = dx * q.c - dz * q.s;
    if (Math.abs(sd) <= q.W / 2 && Math.abs(f) <= q.L / 2) { const h = q.base + q.H * (f + q.L / 2) / q.L; if (h > y && h < yHint + 3) { y = h; r = q; } }
  }
  return { y, r };
}

// Flache Fläche (in XZ), die sich an Straße/Gelände anschmiegt
function makeDecal(geo, mat, cx, cz, rotY, off = .05, yHint = 1e9) {
  if (geo.parameters && geo.type === 'PlaneGeometry') geo.rotateX(-Math.PI / 2);
  else if (geo.type === 'CircleGeometry') geo.rotateX(-Math.PI / 2);
  geo.rotateY(rotY); geo.translate(cx, 0, cz);
  const pos = geo.attributes.position, hint = yHint === 1e9 ? surf(cx, cz) + 1 : yHint;
  for (let i = 0; i < pos.count; i++) pos.setY(i, surf(pos.getX(i), pos.getZ(i), hint) + off);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function racers() { return [K, ...opponents()]; }

// ---------------- Übersichtskarte ----------------
function buildMinimap() {
  const cv = $('minimap'), S = cv.width;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of PATH) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const pad = 14, sc = (S - pad * 2) / Math.max(x1 - x0, z1 - z0, 40);
  const ox = pad + ((S - pad * 2) - (x1 - x0) * sc) / 2 - x0 * sc, oz = pad + ((S - pad * 2) - (z1 - z0) * sc) / 2 - z0 * sc;
  const bg = document.createElement('canvas'); bg.width = bg.height = S;
  const c = bg.getContext('2d');
  c.lineJoin = c.lineCap = 'round';
  // Höhere Abschnitte zuletzt, damit Brücken oben liegen
  const n = PATH.length, segs = [...Array(n).keys()].sort((a, b) => PATH[a][3] - PATH[b][3]);
  const hilly = PATH.some(p => Math.abs(p[3]) > .5);
  for (const i of segs) {
    const a = PATH[i], b = PATH[(i + 1) % n];
    for (const [w, col] of [[10, 'rgba(0,0,0,.55)'], [6, hilly ? heightColor(a[3]) : '#e8e8ea']]) {
      c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(ox + a[0] * sc, oz + a[1] * sc); c.lineTo(ox + b[0] * sc, oz + b[1] * sc); c.stroke();
    }
  }
  // Ziellinie
  const s0 = PATH[0], s1 = PATH[2], ang = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
  c.save(); c.translate(ox + s0[0] * sc, oz + s0[1] * sc); c.rotate(ang);
  for (let k = -2; k < 2; k++) { c.fillStyle = k % 2 ? '#111' : '#fff'; c.fillRect(-1.5, k * 2.5, 3, 2.5); c.fillStyle = k % 2 ? '#fff' : '#111'; c.fillRect(1.5, k * 2.5, 3, 2.5); }
  c.restore();
  mini = { bg, sc, ox, oz };
}

function drawMinimap(dt) {
  if (!mini || !miniOn) return;
  miniT += dt; if (miniT < 1 / 20) return; miniT = 0;
  const cv = $('minimap'), c = cv.getContext('2d'), { sc, ox, oz } = mini;
  c.clearRect(0, 0, cv.width, cv.height);
  c.drawImage(mini.bg, 0, 0);
  const dot = (x, z, r, fill, ring) => { c.beginPath(); c.arc(ox + x * sc, oz + z * sc, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = ring; c.stroke(); };
  const ops = opponents();
  const lead = ops.length ? racers().reduce((b, r) => (r.prog > b.prog ? r : b)) : null;
  for (const a of ops) dot(a.x, a.z, a === lead ? 5.5 : 4.5, a.kart.c1, a === lead ? '#ffd84a' : '#1a1a1a');
  // Spieler: Pfeil in Fahrtrichtung
  const px = ox + K.x * sc, pz = oz + K.z * sc;
  c.save(); c.translate(px, pz); c.rotate(-K.h + Math.PI);
  c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath();
  c.fillStyle = '#ffd84a'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#1a1a1a'; c.stroke();
  c.restore();
}

let hudKey = '';
function itemHud() {
  let key, icon;
  if (K.roul > 0) { const ks = Object.keys(ICONS); key = ks[Math.floor(K.roul * 12) % ks.length]; icon = ICONS[key]; key = 'r' + key; }
  else if (K.item) { key = K.item + K.itemN; icon = ICONS[K.item]; }
  else { key = ''; icon = ''; }
  if (key === hudKey) return;
  hudKey = key;
  $('islot-i').innerHTML = icon;
  $('islot-l').textContent = K.roul > 0 ? '…' : K.item ? ITEMS[K.item].l + (K.itemN > 1 ? ' ×' + K.itemN : '') + ' – E' : 'kein Item';
  $('islot').classList.toggle('full', !!K.item && !(K.roul > 0));
}

function touchItems(x, y, z) {
  let hit = false;
  for (const it of items) {
    if (it.t <= 0 && (x - it.x) ** 2 + (z - it.z) ** 2 + (y + 0.6 - 1.3 - it.yb) ** 2 < 4.4) {
      it.t = 3; it.m.visible = false; hit = true;
      for (let j = 0; j < 14; j++) spawn(it.m.position, [0xff4f6d, 0xffe94a, 0x4fe08a, 0x4cc3ff, 0xb46bff][j % 5], 7, 5, .6);
    }
  }
  return hit;
}

// Kart gegen Kart: auseinanderschieben, schwere Karts schubsen leichte stärker
function bumpKarts() {
  const all = [{ o: K, w: playerWeight, me: true }, ...opponents().map(a => ({ o: a, w: a.weight }))];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const A = all[i].o, B = all[j].o, dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz;
    if (d2 > 2.3 * 2.3 || Math.abs(A.y - B.y) > 1.2) continue;
    const d = Math.sqrt(d2) || .01, nx = dx / d, nz = dz / d, over = 2.3 - d;
    const mA = 1 + all[i].w * .15, mB = 1 + all[j].w * .15, sum = mA + mB;
    A.x -= nx * over * mB / sum; A.z -= nz * over * mB / sum;
    B.x += nx * over * mA / sum; B.z += nz * over * mA / sum;
    const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
    if (vn < 0) {
      const jI = -1.4 * vn / (1 / mA + 1 / mB);
      A.vx -= jI / mA * nx; A.vz -= jI / mA * nz; B.vx += jI / mB * nx; B.vz += jI / mB * nz;
      A.speed *= .97; B.speed *= .97;
      if (all[i].me || all[j].me) { tmp.set((A.x + B.x) / 2, .8, (A.z + B.z) / 2); for (let q = 0; q < 5; q++) spawn(tmp, 0xffe94a, 5, 3, .3); }
    }
  }
}

// Brüstung: Wer auf einer Brücke fährt, kann nicht seitlich herunterfallen (gleitet an der Kante entlang)
function railBlock(x, z, nx, nz, y) {
  const r = roadAt(x, z, y + .5);
  if (!r || !(r.s.br || r.y - TER.at(x, z) > 2.2) || roadAt(nx, nz, y + .5)) return false;
  if (groundAt(nx, nz, y + .5).y > y - 1.5) return false;
  const a = PATH[r.k], b = PATH[(r.k + 1) % PATH.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  const vp = K.vx * dx + K.vz * dz;
  K.vx = dx * vp * .9; K.vz = dz * vp * .9; K.speed *= .92;
  K.h += angDiff(Math.atan2(dx * Math.sign(vp || 1), dz * Math.sign(vp || 1)), K.h) * .25;
  return true;
}

function respawn() {
  if (!canDrive()) return;
  const r = respawnPoint(K);
  Object.assign(K, { x: r.x, z: r.z, h: r.h, y: surf(r.x, r.z, r.y + 2), vy: 0, vyG: 0, speed: 0, vx: 0, vz: 0, drifting: false, charge: 0, grounded: true, flight: false, trick: 0, spinT: 0 });
  camH = K.h; camInit = true;
}

function reset() {
  offT = 0;
  const s = startPos || startInfo(PATH);
  Object.assign(K, { x: s.x, z: s.z, y: surf(s.x, s.z, (s.y ?? 0) + 2), vy: 0, vyG: 0, h: s.h, speed: 0, vx: 0, vz: 0, steer: 0,
    drifting: false, dDir: 0, charge: 0, boost: 0, visYaw: 0, grounded: true, hopWin: 0, wheelRot: 0, prevDrift: false,
    rampVy: 0, flight: false, trick: 0, tricked: false, pitch: 0, squash: 0, gy: 0,
    item: null, itemN: 0, roul: 0, shield: 0, spinT: 0, prog: 0, isPlayer: true, name: 'Du', coins: 0, portalCd: 0 });
  hudKey = '-';
  camH = K.h; camInit = true;
  for (const p of parts) { p.life = 0; p.m.visible = false; }
  for (const it of items) { it.t = 0; it.m.visible = true; }
  for (const c of cones) { c.hit = false; c.g.position.set(c.hx, c.hy, c.hz); c.g.rotation.set(0, 0, 0); }
  if ($('gmsg')) $('gmsg').textContent = '';
}

function update(dt) {
  const stun = K.spinT > 0;
  if (stun) K.spinT -= dt;
  const go = started && canDrive() && !stun;
  const thr = go ? (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0) : 0;
  const tilt = tiltSteer();
  const st = go ? (tilt !== null && !down('KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight') ? tilt : (down('KeyA', 'ArrowLeft') ? 1 : 0) - (down('KeyD', 'ArrowRight') ? 1 : 0)) : 0;
  const dk = go && down('ShiftLeft', 'ShiftRight', 'Space');
  K.steer += (st - K.steer) * Math.min(1, dt * 8);

  const road = onRoad(K.x, K.z);
  let cap = P.maxSpeed * (road ? 1 : P.offroad);
  if (K.boost > 0) { cap = P.maxSpeed * 1.4; K.boost -= dt; }
  const fm = affect(K, dt);
  cap *= fm.cap;
  if (K.teleported) { K.teleported = false; camH = K.h; camInit = true; }

  if (K.boost > 0 && K.speed < cap) K.speed = Math.min(cap, K.speed + 45 * dt);
  if (thr > 0) {
    if (K.speed < cap) K.speed = Math.min(cap, K.speed + P.accel * dt * (1 - 0.6 * Math.max(0, K.speed) / cap));
  } else if (thr < 0) {
    if (K.speed > 0.5) K.speed -= 32 * dt; else K.speed = Math.max(-P.maxSpeed * 0.35, K.speed - P.accel * 0.6 * dt);
  } else {
    K.speed -= Math.sign(K.speed) * Math.min(Math.abs(K.speed), 7 * dt);
  }
  // Bergauf langsamer, bergab schneller
  if (K.grounded) {
    const slope = Math.max(-1, Math.min(1, K.vyG / Math.max(4, Math.abs(K.speed))));
    K.speed -= slope * 11 * dt * Math.sign(K.speed || 1);
    if (slope < 0) cap *= 1 - slope * 1.2;
  }
  if (K.speed > cap) K.speed = Math.max(cap, K.speed - (road ? 10 : 35) * dt);

  const dkEdge = dk && !K.prevDrift;
  if (dkEdge && K.grounded) { K.vy = 5; K.grounded = false; K.hopWin = 0.45; }
  if (dkEdge && K.flight && !K.tricked) { K.tricked = true; K.trick = 0.001; }
  K.prevDrift = dk;
  K.hopWin -= dt;
  if (dk && !K.drifting && K.hopWin > 0 && Math.abs(st) > 0 && K.speed > 10) { K.drifting = true; K.dDir = Math.sign(st); K.charge = 0; }

  const sp = Math.abs(K.speed);
  const sr = Math.min(1, sp / 8) * (K.speed < 0 ? -1 : 1);
  let turn;
  if (K.drifting) {
    const into = st * K.dDir;
    turn = K.dDir * (0.7 + 0.5 * into) * P.steer * 1.1;
    if (K.grounded) K.charge += dt * (1 + Math.max(0, into) * 0.8) * P.charge;
    K.speed *= 1 - 0.04 * dt;
    if (!dk || K.speed < 8) {
      const lv = level(K.charge);
      if (!dk && lv > 0) K.boost = Math.max(K.boost, [0, .7, 1.2, 1.8][lv]);
      K.drifting = false; K.charge = 0;
    }
  } else {
    turn = K.steer * P.steer * (1 - 0.3 * Math.min(1, sp / P.maxSpeed));
  }
  K.h += turn * sr * dt * fm.steer;

  const fx = Math.sin(K.h), fz = Math.cos(K.h);
  const grip = (K.drifting ? P.grip * 0.35 : P.grip) * fm.grip;
  const a = 1 - Math.exp(-grip * dt);
  K.vx += (fx * K.speed - K.vx) * a; K.vz += (fz * K.speed - K.vz) * a;
  // Bewegung – eine zu hohe Rampenkante wirkt wie eine Wand
  const nx = K.x + K.vx * dt, nz = K.z + K.vz * dt, step = Math.hypot(K.vx, K.vz) * dt;
  const gN = groundAt(nx, nz, K.y + .5);
  if (gN.r && gN.y > K.y + 0.45 + step * .75) { K.speed *= -0.25; K.vx *= -0.3; K.vz *= -0.3; }
  else if (K.grounded && railBlock(K.x, K.z, nx, nz, K.y)) { vibrate(20); }
  else { K.x = nx; K.z = nz; }

  // Boden / Rampe / Kuppe: Fällt der Boden schneller weg, als die Schwerkraft zieht, hebt das Kart ab
  const gr = groundAt(K.x, K.z, K.y + .5);
  K.gy = gr.y;
  if (K.grounded) {
    const pred = K.y + K.vyG * dt - 14 * dt * dt;
    if (gr.y >= pred - .05) {
      K.vyG = gr.y - K.y > .3 ? 0 : Math.max(-30, Math.min(25, (gr.y - K.y) / Math.max(dt, .001)));
      K.y = gr.y;
    } else {
      K.grounded = false; K.vy = K.vyG; K.flight = K.vy > 3;
      if (K.flight) K.vy += 1.5;
      K.tricked = false; K.trick = 0;
      if (K.flight && K.drifting) { K.drifting = false; K.charge = 0; }
    }
  }
  if (!K.grounded) {
    K.vy -= (K.flight ? 18 : 28) * dt; K.y += K.vy * dt;
    if (K.y <= gr.y) {
      const hard = K.vy < -8;
      K.y = gr.y; K.vy = 0; K.vyG = 0; K.grounded = true;
      if (K.flight) {
        K.squash = hard ? 1 : .6;
        if (K.tricked) { K.boost = Math.max(K.boost, 0.9); showMsg('Trick-Boost!'); }
        for (let j = 0; j < 10; j++) { tmp.set(K.x, K.y + .2, K.z); spawn(tmp, 0xd8d2c4, 6, 2, .5); }
      }
      K.flight = false; K.trick = 0;
    }
  }

  // Zu lange neben der Strecke? Nach 3 Sekunden zurücksetzen
  if (started && canDrive() && !onRoad(K.x, K.z)) {
    const before = offT; offT += dt;
    if (before < 1.2 && offT >= 1.2) showMsg('Zurück zur Strecke!');
    if (offT >= 3) { offT = 0; showMsg('Zurückgesetzt'); respawn(); }
  } else offT = 0;

  // Ins Wasser gefallen?
  if (K.y < WATER_Y - .25 && canDrive() && isLake(TER, K.x, K.z) && !roadAt(K.x, K.z, K.y + 1)) {
    tmp.set(K.x, WATER_Y, K.z); for (let j = 0; j < 16; j++) spawn(tmp, 0x9fd8ff, 6, 5, .6);
    showMsg('Platsch!'); respawn();
  }

  const lim = HALF - 2;
  if (Math.abs(K.x) > lim) { K.x = Math.sign(K.x) * lim; K.vx *= -0.3; K.speed *= 0.5; }
  if (Math.abs(K.z) > lim) { K.z = Math.sign(K.z) * lim; K.vz *= -0.3; K.speed *= 0.5; }
  for (const c of colliders) {
    const dx = K.x - c.x, dz = K.z - c.z, rr = c.r + 1.1, d2 = dx * dx + dz * dz;
    if (K.y - c.base < c.hgt && d2 < rr * rr) { const d = Math.sqrt(d2) || .01; K.x = c.x + dx / d * rr; K.z = c.z + dz / d * rr; K.speed *= P.bump; K.vx *= .5; K.vz *= .5; }
  }
  for (const p of pads) if (K.y - K.gy < .3 && (K.x - p.x) ** 2 + (K.z - p.z) ** 2 < 14) { if (K.boost <= 0) vibrate(25); K.boost = Math.max(K.boost, 1.1); }
  for (const c of cones) {
    if (!c.hit && K.y - K.gy < 1 && (K.x - c.g.position.x) ** 2 + (K.z - c.g.position.z) ** 2 < 2.4) {
      c.hit = true; c.t = 4; c.spin = (Math.random() - .5) * 14;
      c.v.set(K.vx * .8 + (Math.random() - .5) * 4, 4 + sp * .15, K.vz * .8 + (Math.random() - .5) * 4);
      K.speed *= 0.8 + P.bump * 0.15;
    }
  }
  if (touchItems(K.x, K.y, K.z)) grantRoulette(K);

  // Gegner fahren lassen und Zusammenstöße zwischen allen Karts auflösen
  if (opponents().length) {
    updateOpponents(dt, { inLake: (x, z, y) => y < WATER_Y - .25 && isLake(TER, x, z) && !roadAt(x, z, y + 1), affect, running: raceRunning(), raceT: raceTime(), laps: raceLaps(), groundAt, onRoad, pads, touchItems, gotBox: grantRoulette, playerProgress: playerProgress() });
    bumpKarts();
  }

  // Items: Platzierung bestimmen, Auswahl-Animation, Computer setzen Items ein, Geschosse bewegen
  const all = racers();
  K.prog = playerProgress();
  for (const a of opponents()) a.prog = progress(a);
  const mode = lastRun ? lastRun[4] : 'free';
  for (const r of all) {
    const place = 1 + all.filter(o => o !== r && o.prog > r.prog).length;
    tickRoulette(r, dt, place, all.length, mode);
    if (r !== K && raceRunning()) aiItem(r, dt, all);
  }
  updateItems(dt, all);
  itemHud();

  tickRace(dt, K, started && down('KeyW', 'ArrowUp'));

  // Darstellung
  K.visYaw += ((K.drifting ? K.dDir * 0.5 : 0) - K.visYaw) * Math.min(1, dt * 6);
  kart.root.position.set(K.x, K.y, K.z);
  kart.root.rotation.y = K.h;
  // Neigung: auf der Rampe Nase hoch, im Flug je nach Steig-/Sinkgeschwindigkeit
  let pt = 0, rl = 0;
  if (K.grounded) {
    const fx2 = Math.sin(K.h), fz2 = Math.cos(K.h), lx = Math.cos(K.h), lz = -Math.sin(K.h), yh = K.y + .8;
    const hf = groundAt(K.x + fx2 * 1.2, K.z + fz2 * 1.2, yh).y, hb = groundAt(K.x - fx2 * 1.2, K.z - fz2 * 1.2, yh).y;
    const hl = groundAt(K.x + lx, K.z + lz, yh).y, hr = groundAt(K.x - lx, K.z - lz, yh).y;
    pt = -Math.atan2(hf - hb, 2.4); rl = Math.atan2(hl - hr, 2);
  } else if (K.flight) pt = -Math.max(-.45, Math.min(.45, K.vy * .035));
  K.pitch += (pt - K.pitch) * Math.min(1, dt * 10);
  K.roll = (K.roll || 0) + (rl - (K.roll || 0)) * Math.min(1, dt * 10);
  if (K.trick > 0) K.trick = Math.min(1, K.trick + dt / .45);
  const spin = (K.trick > 0 && K.trick < 1 ? (1 - Math.cos(K.trick * Math.PI)) * Math.PI : 0) + (K.spinT > 0 ? (1 - K.spinT / 1.1) * Math.PI * 4 : 0);
  K.squash = Math.max(0, K.squash - dt * 4);
  kart.body.rotation.set(K.pitch, K.visYaw + spin, K.roll - K.steer * 0.05 * Math.min(1, sp / P.maxSpeed), 'YXZ');
  kart.body.scale.set(1 + K.squash * .12, 1 - K.squash * .2, 1 + K.squash * .12);
  K.wheelRot += K.speed * dt / kart.wheelR;
  kart.wheels.forEach(w => w.rotation.x = K.wheelRot);
  animateKart(kart, dt, K.speed);
  const wheelYaw = K.drifting ? K.dDir * 0.25 + K.steer * 0.15 : K.steer * 0.4;
  kart.pivots.forEach(p => p.rotation.y = wheelYaw);
  kart.flame.visible = K.boost > 0;
  if (K.boost > 0) { kart.flame.scale.set(1, 0.8 + Math.random() * 0.6, 1); kart.flame.material.color.setHex(Math.random() < .5 ? 0xff9a1f : 0xffe94a); }
  shadow.position.set(K.x, K.gy + 0.08, K.z); shadow.rotation.z = K.h + K.visYaw;
  const sh = 1 - Math.min(.6, (K.y - K.gy) * .15); shadow.scale.set(sh, sh, 1);

  kart.root.updateMatrixWorld();
  const lv = level(K.charge);
  if (K.drifting && K.grounded) {
    for (const sx of [.95, -.95]) {
      tmp.set(sx, .15, kart.rearZ); kart.body.localToWorld(tmp);
      if (lv > 0 || Math.random() < .4) spawn(tmp, DCOL[lv], 3, lv ? 3 : 1, lv ? .35 : .5);
    }
  }
  if (!road && sp > 8 && K.grounded && Math.random() < .6) { tmp.set((Math.random() - .5) * 1.8, .2, -1.2); kart.body.localToWorld(tmp); spawn(tmp, 0x3f8a30, 2, 2, .4); }
  if (K.boost > 0) { tmp.set(0, .8, -2.3); kart.body.localToWorld(tmp); spawn(tmp, 0xffc21f, 1, 1, .25); }
  for (const it of items) {
    if (it.t > 0) { it.t -= dt; if (it.t <= 0) it.m.visible = true; }
    it.ph += dt; it.m.rotation.set(0.5, it.ph * 1.6, 0.3); it.m.position.y = it.yb + 1.3 + Math.sin(it.ph * 2.5) * 0.2;
  }
  for (const c of cones) {
    if (!c.hit) continue;
    c.t -= dt;
    const p = c.g.position;
    if (c.t <= 0) { c.hit = false; p.set(c.hx, c.hy, c.hz); c.g.rotation.set(0, 0, 0); continue; }
    c.v.y -= 20 * dt; p.addScaledVector(c.v, dt);
    const cg = surf(p.x, p.z, p.y + 1);
    if (p.y < cg) { p.y = cg; c.v.y *= -0.3; c.v.x *= .7; c.v.z *= .7; c.spin *= .7; }
    c.g.rotation.x += c.spin * dt; c.g.rotation.z += c.spin * .6 * dt;
  }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('gmsg').textContent = ''; }
  updateParts(dt);
  padTex.offset.y -= dt * 1.2;
  animateFeatures(dt);
  drawMinimap(dt);
  $('coinhud').textContent = (K.coins || 0) + (K.coins >= COIN_MAX ? ' (voll)' : '');

  // Kamera
  const target = K.h - K.visYaw * 0.5;
  camH += angDiff(target, camH) * Math.min(1, dt * 4);
  const dist = camMode ? 11 : 7, hgt = camMode ? 5 : 3.2;
  K.camY = K.camY === undefined || camInit ? K.y : K.camY + (K.y - K.camY) * Math.min(1, dt * 6);
  const cx = K.x - Math.sin(camH) * dist, cz = K.z - Math.cos(camH) * dist;
  tmp.set(cx, Math.max(K.camY + hgt, (TER ? TER.at(cx, cz) : 0) + 1.6), cz);
  if (camInit) { camera.position.copy(tmp); camInit = false; } else camera.position.lerp(tmp, Math.min(1, dt * 10));
  camera.lookAt(K.x + Math.sin(camH) * 5, 1.2 + K.camY, K.z + Math.cos(camH) * 5);
  const fov = 68 + 14 * Math.min(1, sp / P.maxSpeed) + (K.boost > 0 ? 8 : 0);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix();

  // HUD
  $('spd').firstChild.nodeValue = Math.round(sp * 3.6);
  const bar = $('bar');
  bar.style.width = (K.drifting ? Math.min(100, K.charge / 3.6 * 100) : 0) + '%';
  bar.style.background = '#' + DCOL[lv].toString(16).padStart(6, '0');
  $('lbl').textContent = K.drifting ? (DNAME[lv] || 'Drift …') : (K.boost > 0 ? 'BOOST!' : '');
  $('lbl').style.color = K.boost > 0 && !K.drifting ? '#ffd84a' : '#fff';
  $('surf').textContent = road ? '' : 'Gras – langsamer!';
}

// ---------------- Schleife ----------------
const clock = new THREE.Clock();
let fpsT = 0, fpsN = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  if (!active || paused) return;
  update(dt);
  renderer.render(scene, camera);
  fpsT += dt; fpsN++;
  if (fpsT > 1) { $('fps').textContent = 'FPS: ' + Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
}
