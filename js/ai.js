// Computer-Gegner: folgen der Ideallinie, bremsen vor Kurven, nutzen Boost-Felder und Rampen
import * as THREE from 'three';
import { buildKart, disposeObject, animateKart } from './models.js';
import { calcStats, physics, normalizeKart, normalizeDriver, randomKart, randomDriver } from './parts.js';

export const AI_NAMES = ['Bruno', 'Lotte', 'Ziggy', 'Mira', 'Kalle', 'Pina', 'Rudi', 'Smilla', 'Otto', 'Fenja'];
export const DIFF = {
  easy:   { l: 'Leicht', skill: .84, corner: .55, wobble: .5,  rubber: .10 },
  normal: { l: 'Mittel', skill: .93, corner: .47, wobble: .28, rubber: .055, wait: .9 },
  hard:   { l: 'Schwer', skill: 1.01, corner: .38, wobble: .12, rubber: .04, wait: .6 },
};
const SECTORS = 8;
const angDiff = (a, b) => ((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

let scene, path = [], n = 0, spacing = 3, ais = [], shadowTex = null, diff = DIFF.normal;

export const opponents = () => ais;

export function clearOpponents() {
  for (const a of ais) { scene.remove(a.m.root, a.shadow); disposeObject(a.m.root); a.shadow.geometry.dispose(); a.shadow.material.dispose(); }
  ais = [];
}

// Startaufstellung: Slot k (0 = vorne). Liefert Position und Blickrichtung.
export function gridSlot(p, k) {
  const N = p.length;
  let i = N - 4, dist = 0, want = 3 + Math.floor(k / 2) * 6 + (k % 2) * 2.5;
  while (dist < want) { const a = p[(i + N) % N], b = p[(i - 1 + N) % N]; dist += Math.hypot(a[0] - b[0], a[1] - b[1]); i--; }
  i = (i + N) % N;
  const a = p[i], b = p[(i + 2) % N];
  let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
  const side = (k % 2 ? 1 : -1) * a[2] * 0.22;
  return { x: a[0] - tz * side, z: a[1] + tx * side, y: a[3], h: Math.atan2(tx, tz), pi: i };
}

export function makeOpponents(sc, p, count, difficulty, seed = Math.random, presets = null) {
  scene = sc; clearOpponents();
  path = p; n = p.length; diff = DIFF[difficulty] || DIFF.normal;
  let len = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  spacing = len / n;
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const names = [...AI_NAMES].sort(() => seed() - .5);
  for (let k = 0; k < count; k++) {
    const pre = presets && presets[k];
    const kc = pre ? pre.kart : normalizeKart({ ...randomKart(seed), name: names[k] });
    const dc = pre ? pre.driver : normalizeDriver({ ...randomDriver(seed), name: names[k] });
    if (pre) names[k] = pre.name;
    const m = buildKart(kc, dc); scene.add(m.root);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.8), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    const g = gridSlot(path, k);
    ais.push({
      name: names[k], kart: kc, driver: dc, m, shadow,
      P: physics(calcStats(kc, dc)), weight: calcStats(kc, dc).weight,
      x: g.x, z: g.z, y: g.y, vy: 0, vyG: 0, gy: g.y, h: g.h, speed: 0, vx: 0, vz: 0, pi: g.pi,
      lane: (k % 2 ? 1 : -1) * .6, laneT: 1 + seed() * 3, laneTarget: 0, boost: 0, grounded: true, flight: false, rampVy: 0,
      visYaw: 0, pitch: 0, wheelRot: 0, laps: 0, nextCp: 0, finishT: null, wob: seed() * 10,
      item: null, itemN: 0, roul: 0, shield: 0, spinT: 0, prog: 0, holdT: 0, itemWait: diff.wait || 0, coins: 0, portalCd: 0,
    });
  }
  ais.forEach(a => place(a));
}

export function progress(a) { return a.laps * n + (a.nextCp === 0 && a.pi > n * .8 ? a.pi - n : a.pi); }

function nearest(a) {
  let best = a.pi, bd = Infinity;
  const full = a.teleported; a.teleported = false;
  const from = full ? 0 : a.pi - 20, to = full ? n - 1 : a.pi + 20;
  for (let i = from; i <= to; i++) { const q = path[(i + n) % n], d = (q[0] - a.x) ** 2 + (q[1] - a.z) ** 2; if (d < bd) { bd = d; best = (i + n) % n; } }
  return best;
}

// env: { running, raceT, laps, groundAt, onRoad, pads, touchItems, playerProgress }
export function updateOpponents(dt, env) {
  for (const a of ais) {
    const P = a.P;
    let mods = { cap: 1, grip: 1, steer: 1 };
    if (env.running) mods = env.affect(a, dt);
    if (env.running) {
      const prev = a.pi;
      a.pi = nearest(a);
      // Runden / Checkpoints
      const sec = Math.floor(a.pi / n * SECTORS);
      while (a.nextCp < SECTORS && sec >= a.nextCp && sec - a.nextCp <= 2) a.nextCp++;
      if (prev > n * .8 && a.pi < n * .2 && a.nextCp >= SECTORS) { a.laps++; a.nextCp = 0; if (a.laps >= env.laps && a.finishT == null) a.finishT = env.raceT; }

      // Spurwechsel
      a.laneT -= dt;
      if (a.laneT < 0) { a.laneT = 2 + Math.random() * 3; a.laneTarget = (Math.random() * 2 - 1) * .8; }
      a.lane += (a.laneTarget - a.lane) * Math.min(1, dt * .8);

      // Zielpunkt vor dem Kart
      const la = Math.max(3, Math.round((7 + a.speed * .55) / spacing));
      const ti = (a.pi + la) % n, t = path[ti], t2 = path[(ti + 1) % n];
      let tx = t2[0] - t[0], tz = t2[1] - t[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const off = a.lane * t[2] * .28 + Math.sin(env.raceT * 1.3 + a.wob) * diff.wobble;
      const gx = t[0] - tz * off, gz = t[1] + tx * off;
      const want = Math.atan2(gx - a.x, gz - a.z);
      const d = angDiff(want, a.h), maxTurn = P.steer * 1.25 * dt * mods.steer;
      a.h += Math.max(-maxTurn, Math.min(maxTurn, d));

      // Kurven erkennen: Richtungsänderung weiter vorne
      const c0 = path[a.pi], c1 = path[(a.pi + 1) % n], f = path[(a.pi + la * 2) % n], f1 = path[(a.pi + la * 2 + 1) % n];
      const curve = Math.abs(angDiff(Math.atan2(f1[0] - f[0], f1[1] - f[1]), Math.atan2(c1[0] - c0[0], c1[1] - c0[1])));
      // Gummiband: wer weit hinten liegt, holt etwas auf
      const gap = (env.playerProgress - progress(a)) / n;
      const rubber = 1 + Math.max(-.5, Math.min(1, gap * 2)) * diff.rubber;
      let target = P.maxSpeed * diff.skill * rubber * mods.cap * (1 - Math.min(diff.corner, curve * .38));
      if (!env.onRoad(a.x, a.z)) target = Math.min(target, P.maxSpeed * P.offroad);
      if (a.boost > 0) { a.boost -= dt; target = P.maxSpeed * 1.4; }
      if (a.finishT != null) target *= .7;
      if (a.spinT > 0) { a.spinT -= dt; target = 0; }
      if (a.speed < target) a.speed = Math.min(target, a.speed + (a.boost > 0 ? 45 : P.accel) * dt);
      else a.speed = Math.max(target, a.speed - 22 * dt);

      a.visYaw += ((curve > .35 && a.speed > 14 ? Math.sign(d) * Math.min(.45, curve * .6) : 0) - a.visYaw) * Math.min(1, dt * 5);
    } else {
      a.speed = 0;
    }

    // Bewegung (wie beim Spieler, etwas vereinfacht)
    const fx = Math.sin(a.h), fz = Math.cos(a.h), k = 1 - Math.exp(-P.grip * mods.grip * dt);
    a.vx += (fx * a.speed - a.vx) * k; a.vz += (fz * a.speed - a.vz) * k;
    const nx = a.x + a.vx * dt, nz = a.z + a.vz * dt;
    const step = Math.hypot(a.vx, a.vz) * dt;
    const gN = env.groundAt(nx, nz, a.y + .5);
    if (gN.r && gN.y > a.y + .45 + step * .75) { a.speed *= .3; a.vx *= -.3; a.vz *= -.3; } else { a.x = nx; a.z = nz; }
    const lim = 148; a.x = Math.max(-lim, Math.min(lim, a.x)); a.z = Math.max(-lim, Math.min(lim, a.z));
    const gr = env.groundAt(a.x, a.z, a.y + .5);
    a.gy = gr.y;
    if (a.grounded) {
      const pred = a.y + a.vyG * dt - 14 * dt * dt;
      if (gr.y >= pred - .05) { a.vyG = gr.y - a.y > .3 ? 0 : Math.max(-30, Math.min(25, (gr.y - a.y) / Math.max(dt, .001))); a.y = gr.y; }
      else { a.grounded = false; a.vy = a.vyG; a.flight = a.vy > 3; if (a.flight) a.vy += 1.5; }
      // Steigung wirkt aufs Tempo
      a.speed -= Math.max(-1, Math.min(1, a.vyG / Math.max(4, a.speed))) * 11 * dt;
    }
    if (!a.grounded) {
      a.vy -= (a.flight ? 18 : 28) * dt; a.y += a.vy * dt;
      if (a.y <= gr.y) { a.y = gr.y; a.vy = 0; a.vyG = 0; a.grounded = true; if (a.flight && Math.random() < .5) a.boost = Math.max(a.boost, .8); a.flight = false; }
    }
    // Ins Wasser gefallen: zurück auf die Strecke
    if (env.inLake(a.x, a.z, a.y)) { const q = path[a.pi], q2 = path[(a.pi + 2) % n]; a.x = q[0]; a.z = q[1]; a.y = q[3]; a.h = Math.atan2(q2[0] - q[0], q2[1] - q[1]); a.speed = 0; a.vx = a.vz = a.vy = a.vyG = 0; a.grounded = true; }
    if (a.y - a.gy < .3) for (const p of env.pads) if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 14) a.boost = Math.max(a.boost, 1.1);
    if (env.touchItems(a.x, a.y, a.z)) env.gotBox(a);

    let pt = 0;
    if (a.grounded) pt = -Math.atan(a.vyG / Math.max(4, a.speed));
    else if (a.flight) pt = -Math.max(-.45, Math.min(.45, a.vy * .035));
    a.pitch += (pt - a.pitch) * Math.min(1, dt * 10);
    place(a, dt);
  }
}

function place(a, dt = 0) {
  const m = a.m;
  m.root.position.set(a.x, a.y, a.z);
  m.root.rotation.y = a.h;
  m.body.rotation.set(a.pitch, a.visYaw + (a.spinT > 0 ? (1 - a.spinT / 1.1) * Math.PI * 4 : 0), 0, 'YXZ');
  a.wheelRot += a.speed * dt / m.wheelR;
  m.wheels.forEach(w => { w.rotation.x = a.wheelRot; });
  animateKart(m, dt, a.speed);
  m.pivots.forEach(p => { p.rotation.y = a.visYaw * .6; });
  m.flame.visible = a.boost > 0;
  if (a.boost > 0) m.flame.scale.set(1, .8 + Math.random() * .6, 1);
  a.shadow.position.set(a.x, (a.gy ?? a.y) + .08, a.z);
  a.shadow.rotation.z = a.h + a.visYaw;
}
