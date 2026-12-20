// Items: Auswahl nach Platzierung, Einsatz durch Spieler und Gegner, Geschosse und Fallen
import * as THREE from 'three';

export const ITEMS = {
  turbo:  { l: 'Turbo' },
  turbo3: { l: '3× Turbo' },
  banana: { l: 'Bananenschale' },
  ball:   { l: 'Bowlingkugel' },
  rocket: { l: 'Lenkrakete' },
  shield: { l: 'Schutzblase' },
};

// Kleine SVG-Bilder für die Item-Anzeige
export const ICONS = {
  turbo: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#ff8a00"/><path d="M20 20l14 12-14 12M32 20l14 12-14 12" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  turbo3: '<svg viewBox="0 0 64 64"><circle cx="20" cy="22" r="12" fill="#ff8a00"/><circle cx="44" cy="22" r="12" fill="#ff8a00"/><circle cx="32" cy="44" r="12" fill="#ff8a00"/><path d="M16 17l6 5-6 5M40 17l6 5-6 5M28 39l6 5-6 5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  banana: '<svg viewBox="0 0 64 64"><path d="M14 18c4 24 22 34 38 28-12-2-24-12-28-30z" fill="#ffd23a" stroke="#b8860b" stroke-width="3" stroke-linejoin="round"/><path d="M12 14l6 2" stroke="#6b4a1e" stroke-width="5" stroke-linecap="round"/></svg>',
  ball: '<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="24" fill="#4a2f8f"/><circle cx="26" cy="24" r="4" fill="#1d1238"/><circle cx="36" cy="22" r="4" fill="#1d1238"/><circle cx="33" cy="32" r="4" fill="#1d1238"/><path d="M18 40a16 16 0 0 0 12 10" stroke="#8b72d6" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
  rocket: '<svg viewBox="0 0 64 64"><path d="M10 40l10-4 0 10z" fill="#ffd23a"/><rect x="20" y="30" width="26" height="14" rx="5" fill="#e23b2e"/><path d="M46 30q12 7 0 14z" fill="#f2f2f2"/><path d="M24 30l-6-8h8l4 8zM24 44l-6 8h8l4-8z" fill="#24262b"/></svg>',
  shield: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="25" fill="#7fd0ff" fill-opacity=".55" stroke="#bfeaff" stroke-width="4"/><path d="M20 24a14 14 0 0 1 12-8" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/></svg>',
};

let scene, hooks, objs = [], bubbles = new Map();
const tmp = new THREE.Vector3();
const lam = c => new THREE.MeshLambertMaterial({ color: c });
let G = null;

export function initItems(sc, h) {
  scene = sc; hooks = h;
  // Geometrien/Materialien einmal anlegen (werden nicht freigegeben)
  const banana = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(.38, .13, 6, 10, Math.PI), lam(0xffd23a)); arc.rotation.z = Math.PI; banana.add(arc);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .2, 5), lam(0x6b4a1e)); tip.position.set(-.38, .1, 0); banana.add(tip);
  G = {
    banana,
    ball: new THREE.Mesh(new THREE.SphereGeometry(.55, 14, 10), new THREE.MeshLambertMaterial({ color: 0x4a2f8f, emissive: 0x150a30 })),
    rocket: (() => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 1.1, 10), lam(0xe23b2e)); b.rotation.x = Math.PI / 2; g.add(b);
      const n = new THREE.Mesh(new THREE.ConeGeometry(.22, .45, 10), lam(0xf2f2f2)); n.rotation.x = Math.PI / 2; n.position.z = .77; g.add(n);
      for (const r of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.04, .3, .3), lam(0x24262b)); f.position.set(Math.cos(r) * .25, Math.sin(r) * .25, -.45); f.rotation.z = r; g.add(f); }
      const fl = new THREE.Mesh(new THREE.ConeGeometry(.16, .6, 8), new THREE.MeshBasicMaterial({ color: 0xffb02e })); fl.rotation.x = -Math.PI / 2; fl.position.z = -.85; g.add(fl);
      return g;
    })(),
    bubbleGeo: new THREE.SphereGeometry(2.1, 18, 12),
    bubbleMat: new THREE.MeshLambertMaterial({ color: 0x7fd0ff, transparent: true, opacity: .28, emissive: 0x1d4a66, depthWrite: false }),
  };
}

export function clearItems() {
  for (const o of objs) scene.remove(o.m);
  objs = [];
  for (const m of bubbles.values()) scene.remove(m);
  bubbles.clear();
}

// Welches Item gibt es? Hinten im Feld eher starke Items, vorne eher Fallen
export function rollItem(place, total, mode) {
  if (mode === 'time') return 'turbo';
  const f = total > 1 ? (place - 1) / (total - 1) : .5;
  const w = { turbo: 2 + 3 * f, turbo3: 4 * f, banana: 4 - 3 * f, ball: 3, rocket: total > 1 ? 4 * f : 0, shield: 2 };
  let sum = 0; for (const k in w) sum += w[k];
  let r = Math.random() * sum;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'turbo';
}

// Item-Box berührt: kurze Auswahl-Animation, dann steht das Item fest
export function grantRoulette(r) { if (!r.item && !(r.roul > 0)) { r.roul = 1.0; return true; } return false; }

export function tickRoulette(r, dt, place, total, mode) {
  if (r.roul > 0) {
    r.roul -= dt;
    if (r.roul <= 0) { r.item = rollItem(place, total, mode); r.itemN = r.item === 'turbo3' ? 3 : 1; r.roul = 0; return true; }
  }
  return false;
}

// Item benutzen. back = nach hinten werfen (Bowlingkugel)
export function useItem(r, racers, back = false) {
  const it = r.item; if (!it || r.roul > 0) return false;
  const fx = Math.sin(r.h), fz = Math.cos(r.h);
  if (it === 'turbo' || it === 'turbo3') { r.boost = Math.max(r.boost, 1.4); }
  if (it === 'shield') { r.shield = 7; }
  if (it === 'banana') add('banana', r, r.x - fx * 2.6, r.z - fz * 2.6, 0, 0, 40);
  if (it === 'ball') {
    const d = back ? -1 : 1, sp = d > 0 ? 44 + Math.max(0, r.speed) : 34;
    add('ball', r, r.x + fx * 2.4 * d, r.z + fz * 2.4 * d, fx * sp * d, fz * sp * d, 5);
  }
  if (it === 'rocket') {
    const o = add('rocket', r, r.x + fx * 2.2, r.z + fz * 2.2, fx * 50, fz * 50, 7);
    o.target = targetAhead(r, racers); o.h = r.h;
  }
  r.itemN = (r.itemN || 1) - 1;
  if (r.itemN <= 0) { r.item = null; r.itemN = 0; }
  return true;
}

function targetAhead(r, racers) {
  const me = r.prog;
  let best = null, bd = Infinity;
  for (const o of racers) if (o !== r && o.prog > me && o.prog - me < bd) { bd = o.prog - me; best = o; }
  return best;
}

function add(type, owner, x, z, vx, vz, life) {
  const m = G[type].clone(); scene.add(m);
  const o = { type, owner, x, z, y: hooks.groundAt(x, z, owner.y + 1).y + (type === 'rocket' ? 1.1 : type === 'ball' ? .55 : .15), vx, vz, life, age: 0, m };
  objs.push(o);
  if (objs.length > 40) { const old = objs.shift(); scene.remove(old.m); }
  place(o);
  return o;
}

function place(o) {
  o.m.position.set(o.x, o.y, o.z);
  if (o.type === 'rocket') o.m.rotation.y = o.h;
  if (o.type === 'ball') o.m.rotation.x += .3;
}

export function spinOut(r) {
  if (r.shield > 0) { r.shield = 0; return 'shield'; }
  if (r.spinT > 0) return 'already';
  r.spinT = 1.1; r.speed *= .25; r.boost = 0;
  r.coins = Math.max(0, (r.coins || 0) - 3);
  r.vy = 4.5; r.grounded = false; r.flight = false;
  if (r.drifting) { r.drifting = false; r.charge = 0; }
  return 'hit';
}

export function updateItems(dt, racers) {
  for (let i = objs.length - 1; i >= 0; i--) {
    const o = objs[i];
    o.age += dt; o.life -= dt;
    if (o.type === 'rocket') {
      if (o.target) {
        const want = Math.atan2(o.target.x - o.x, o.target.z - o.z);
        let d = want - o.h; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        o.h += Math.max(-3 * dt, Math.min(3 * dt, d));
      }
      o.vx = Math.sin(o.h) * 50; o.vz = Math.cos(o.h) * 50;
      if (Math.random() < .7) { tmp.set(o.x - Math.sin(o.h), o.y, o.z - Math.cos(o.h)); hooks.spawn(tmp, 0xffb02e, 1.5, .5, .25); }
    }
    o.x += o.vx * dt; o.z += o.vz * dt;
    if (o.type === 'ball') {
      if (Math.abs(o.x) > 147) { o.x = Math.sign(o.x) * 147; o.vx *= -1; }
      if (Math.abs(o.z) > 147) { o.z = Math.sign(o.z) * 147; o.vz *= -1; }
      for (const c of hooks.colliders()) { const dx = o.x - c.x, dz = o.z - c.z, rr = c.r + .6; if (dx * dx + dz * dz < rr * rr) { const d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, dot = o.vx * nx + o.vz * nz; o.vx -= 2 * dot * nx; o.vz -= 2 * dot * nz; o.x = c.x + nx * rr; o.z = c.z + nz * rr; } }
      o.y = hooks.groundAt(o.x, o.z, o.y + .6).y + .55;
    }
    if (o.type === 'rocket') o.y += ((hooks.groundAt(o.x, o.z, o.y + 1).y + 1.1) - o.y) * Math.min(1, dt * 6);
    place(o);
    // Treffer
    let hit = false;
    for (const r of racers) {
      if (r === o.owner && o.age < (o.type === 'banana' ? 1.2 : .5)) continue;
      if (o.type === 'rocket' && o.target && r !== o.target && o.age < 6) { /* Lenkrakete trifft auch andere im Weg */ }
      const dx = r.x - o.x, dz = r.z - o.z;
      if (dx * dx + dz * dz < (o.type === 'banana' ? 2.2 : 3.2) && Math.abs(r.y + .6 - o.y) < 1.6) {
        const res = spinOut(r);
        hooks.onHit(r, o.owner, o.type, res);
        hit = true; break;
      }
    }
    // Kugeln zerstören Bananen
    if (!hit && o.type === 'ball') for (const b of objs) if (b !== o && b.type === 'banana' && (b.x - o.x) ** 2 + (b.z - o.z) ** 2 < 2) { b.life = 0; hit = true; break; }
    if (hit || o.life <= 0) {
      tmp.set(o.x, o.y, o.z);
      for (let j = 0; j < (hit ? 14 : 5); j++) hooks.spawn(tmp, o.type === 'banana' ? 0xffd23a : o.type === 'rocket' ? 0xff4f2e : 0x8b72d6, 7, 4, .5);
      scene.remove(o.m); objs.splice(i, 1);
    }
  }
  // Schutzblasen
  for (const r of racers) {
    let b = bubbles.get(r);
    if (r.shield > 0) {
      r.shield -= dt;
      if (!b) { b = new THREE.Mesh(G.bubbleGeo, G.bubbleMat); scene.add(b); bubbles.set(r, b); }
      b.position.set(r.x, r.y + 1.0, r.z);
      b.visible = r.shield > 1.5 || Math.floor(r.shield * 8) % 2 === 0;
    } else if (b) { scene.remove(b); bubbles.delete(r); }
  }
}

export const hazards = () => objs;

// Einfache Gegner-Logik: wann setzt der Computer sein Item ein?
export function aiItem(a, dt, racers) {
  if (!a.item || a.roul > 0) { a.holdT = 0; return; }
  a.holdT = (a.holdT || 0) + dt;
  if (a.holdT < (a.itemWait || 0)) return; // Mittel/Schwer: etwas zögerlicher
  const fx = Math.sin(a.h), fz = Math.cos(a.h);
  const near = (front, maxD, cone) => racers.some(o => {
    if (o === a) return false;
    const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz);
    if (d > maxD || d < .1) return false;
    const dot = (dx * fx + dz * fz) / d;
    return front ? dot > cone : dot < -cone;
  });
  let go = false, back = false;
  switch (a.item) {
    case 'turbo': case 'turbo3': go = a.holdT > .6 + Math.random() * .6 && a.speed > 12; break;
    case 'banana': go = near(false, 14, .6) || a.holdT > 5; break;
    case 'ball': if (near(true, 38, .93)) go = true; else if (near(false, 18, .8)) { go = true; back = true; } else go = a.holdT > 7; break;
    case 'rocket': go = a.holdT > .8; break;
    case 'shield': go = objs.some(o => o.owner !== a && o.type !== 'banana' && (o.x - a.x) ** 2 + (o.z - a.z) ** 2 < 160) || a.holdT > 8; break;
  }
  if (go) { useItem(a, racers, back); a.holdT = 0; }
}
