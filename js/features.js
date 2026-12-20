// Besondere Streckenteile: Trampolin, Portale, Eis, Schlamm, Drehkreisel, Pendelhammer, Münzen
import * as THREE from 'three';
import { nearestOnPath } from './track.js';
import { spinOut } from './items.js';

export const ICE_R = 7, MUD_R = 5.5, SPIN_R = 3.5, TRAMP_R = 2.2, PORTAL_R = 2.6, COIN_MAX = 10;
export const PORTAL_COLORS = [0x4cc3ff, 0xff8a00, 0xb46bff, 0x2fbf4a, 0xe04f8f];

let group = null, path = [], hooks = {}, T = 0;
let tramps = [], portals = [], zones = [], spins = [], hammers = [], coins = [];

const lam = c => new THREE.MeshLambertMaterial({ color: c });
const basic = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1 });

// Portale bilden Paare in der Reihenfolge, in der sie gesetzt wurden (1+2, 3+4, …)
export function portalPairs(objs) {
  const ps = objs.filter(o => o.t === 'portal');
  return ps.map((o, i) => ({ o, pair: Math.floor(i / 2), other: ps[i % 2 ? i - 1 : i + 1] || null }));
}

// Eis und Schlamm werden direkt auf den Boden gemalt
export function drawGroundFeatures(ctx, scale, objs, HALF) {
  const P = v => (v + HALF) * scale;
  for (const o of objs) {
    if (o.t === 'ice') {
      const g = ctx.createRadialGradient(P(o.x), P(o.z), 0, P(o.x), P(o.z), ICE_R * scale);
      g.addColorStop(0, 'rgba(225,245,255,.95)'); g.addColorStop(.8, 'rgba(190,230,255,.85)'); g.addColorStop(1, 'rgba(190,230,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P(o.x), P(o.z), ICE_R * scale, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1, scale * .15);
      for (let i = 0; i < 6; i++) { const a = i * 1.1, r = ICE_R * .55 * scale; ctx.beginPath(); ctx.moveTo(P(o.x) + Math.cos(a) * r * .2, P(o.z) + Math.sin(a) * r * .2); ctx.lineTo(P(o.x) + Math.cos(a) * r, P(o.z) + Math.sin(a + .3) * r); ctx.stroke(); }
    }
    if (o.t === 'mud') {
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = MUD_R * (0.85 + 0.15 * Math.sin(i * 2.7)) * scale; ctx.lineTo(P(o.x) + Math.cos(a) * r, P(o.z) + Math.sin(a) * r); }
      ctx.fill();
      ctx.fillStyle = 'rgba(40,25,10,.5)';
      for (let i = 0; i < 6; i++) { const a = i * 1.7; ctx.beginPath(); ctx.arc(P(o.x) + Math.cos(a) * MUD_R * .45 * scale, P(o.z) + Math.sin(a) * MUD_R * .45 * scale, scale * .7, 0, 7); ctx.fill(); }
    }
  }
}

export function buildFeatures(parent, p, objs, h) {
  group = new THREE.Group(); parent.add(group);
  path = p; hooks = h; T = 0;
  tramps = []; portals = []; zones = []; spins = []; hammers = []; coins = [];

  const base = o => h.groundY(o.x, o.z, 1e9);
  for (const o of objs) {
    o._b = base(o);
    if (o.t === 'ice' || o.t === 'mud') {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      drawGroundFeatures(c.getContext('2d'), 128 / ((o.t === 'ice' ? ICE_R : MUD_R) * 2), [{ t: o.t, x: 0, z: 0 }], o.t === 'ice' ? ICE_R : MUD_R);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const R = o.t === 'ice' ? ICE_R : MUD_R;
      group.add(h.decal(new THREE.CircleGeometry(R, 24, 0, Math.PI * 2), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }), o.x, o.z, 0, .07, o._b + 1));
    }
    if (o.t === 'tramp') {
      const g = new THREE.Group(); g.position.set(o.x, o._b, o.z);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(TRAMP_R, TRAMP_R + .1, .35, 20), lam(0xe23b2e)); ring.position.y = .17; g.add(ring);
      const mat = new THREE.Mesh(new THREE.CylinderGeometry(TRAMP_R * .82, TRAMP_R * .82, .37, 20), lam(0x24262b)); mat.position.y = .19; g.add(mat);
      const star = new THREE.Mesh(new THREE.CircleGeometry(TRAMP_R * .45, 5), basic(0xffd23a)); star.rotation.x = -Math.PI / 2; star.position.y = .39; g.add(star);
      group.add(g); tramps.push({ o, g, sq: 0 });
    }
    if (o.t === 'ice' || o.t === 'mud') zones.push({ o, r: o.t === 'ice' ? ICE_R : MUD_R });
    if (o.t === 'spin') {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'); x.fillStyle = '#8a4fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round';
      for (let k = 0; k < 3; k++) { x.beginPath(); for (let t = 0; t < 1; t += .05) { const a = k * 2.09 + t * 3.5, r = 8 + t * 50; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke(); }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      tex.center.set(.5, .5);
      group.add(h.decal(new THREE.CircleGeometry(SPIN_R, 28), new THREE.MeshBasicMaterial({ map: tex }), o.x, o.z, 0, .08, o._b + 1));
      spins.push({ o, tex });
    }
    if (o.t === 'hammer') {
      const n = nearestOnPath(path, o.x, o.z), w = n.w / 2 + 1.5;
      const cx = Math.cos(n.h), cz = -Math.sin(n.h); // quer zur Fahrtrichtung
      const g = new THREE.Group(); g.position.set(o.x, o._b, o.z); g.rotation.y = n.h;
      const postM = lam(0x6b4a1e);
      for (const s of [-1, 1]) { const pst = new THREE.Mesh(new THREE.BoxGeometry(.5, 6.6, .5), postM); pst.position.set(s * w, 3.3, 0); g.add(pst); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + .5, .5, .5), postM); beam.position.y = 6.5; g.add(beam);
      const piv = new THREE.Group(); piv.position.y = 6.4; g.add(piv);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 5, 6), lam(0x8b8f96)); arm.position.y = -2.5; piv.add(arm);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 2.2, 14), lam(0xe23b2e)); head.rotation.z = Math.PI / 2; head.position.y = -5.4; piv.add(head);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.92, .92, .3, 14), lam(0xffd23a)); band.rotation.z = Math.PI / 2; band.position.y = -5.4; piv.add(band);
      group.add(g);
      hammers.push({ o, piv, cx, cz, ph: (o.x * 7 + o.z * 3) % 6.28, ang: 0 });
    }
    if (o.t === 'coin') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .14, 16), new THREE.MeshLambertMaterial({ color: 0xffd23a, emissive: 0x6b4a00 }));
      m.rotation.x = Math.PI / 2;
      const g = new THREE.Group(); g.add(m); g.position.set(o.x, o._b + 1, o.z); group.add(g);
      coins.push({ o, g, t: 0 });
    }
  }
  for (const pp of portalPairs(objs)) {
    const n = nearestOnPath(path, pp.o.x, pp.o.z);
    const col = PORTAL_COLORS[pp.pair % PORTAL_COLORS.length];
    const g = new THREE.Group(); g.position.set(pp.o.x, base(pp.o), pp.o.z); g.rotation.y = n.h;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R, .3, 8, 28), basic(col)); ring.position.y = PORTAL_R + .2; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_R - .2, 28), basic(col, pp.other ? .45 : .15)); disc.position.y = PORTAL_R + .2; disc.material.side = THREE.DoubleSide; g.add(disc);
    group.add(g);
    portals.push({ o: pp.o, other: pp.other, h: n.h, g, disc, col });
  }
}

// Jedes Bild: Animationen
export function animateFeatures(dt) {
  T += dt;
  for (const s of spins) s.tex.rotation = T * 3;
  for (const hm of hammers) { hm.ang = 1.05 * Math.sin(T * 1.6 + hm.ph); hm.piv.rotation.z = hm.ang; }
  for (const c of coins) { if (c.t > 0) { c.t -= dt; c.g.visible = c.t <= 0; } c.g.rotation.y = T * 3; }
  for (const tr of tramps) { tr.sq = Math.max(0, tr.sq - dt * 3); tr.g.scale.y = 1 - tr.sq * .5; }
  for (const p of portals) p.disc.material.opacity = (p.other ? .4 : .12) + Math.sin(T * 4) * .08;
}

// Wirkung auf ein Kart (Spieler oder Gegner). Liefert Faktoren für Tempo, Grip und Lenkung.
export function affect(r, dt) {
  const m = { cap: 1, grip: 1, steer: 1 };
  const gy = r.gy ?? 0, low = r.y - gy < .5;
  for (const z of zones) {
    if (!low || (r.x - z.o.x) ** 2 + (r.z - z.o.z) ** 2 > z.r * z.r) continue;
    if (z.o.t === 'ice') { m.grip = .12; m.steer = .7; }
    else { m.cap = .5; if (Math.random() < .5 && r.speed > 5) hooks.splash(r, 0x6b4a2a); }
  }
  for (const s of spins) {
    if (low && (r.x - s.o.x) ** 2 + (r.z - s.o.z) ** 2 < SPIN_R * SPIN_R) { r.h -= 4.5 * dt; m.cap = Math.min(m.cap, .8); }
  }
  for (const tr of tramps) {
    if (r.grounded && Math.abs(r.y - tr.o._b) < .6 && (r.x - tr.o.x) ** 2 + (r.z - tr.o.z) ** 2 < TRAMP_R * TRAMP_R) {
      r.grounded = false; r.flight = true; r.vy = 16; r.tricked = false; r.trick = 0; tr.sq = 1;
      if (r.drifting) { r.drifting = false; r.charge = 0; }
      if (r.isPlayer) hooks.msg('Hui!');
    }
  }
  if (!(r.portalCd > 0)) {
    for (const p of portals) {
      if (!p.other) continue;
      if ((r.x - p.o.x) ** 2 + (r.z - p.o.z) ** 2 < PORTAL_R * PORTAL_R && Math.abs(r.y - p.g.position.y - 1) < PORTAL_R * 1.5) {
        const q = portals.find(x => x.o === p.other);
        const fx = Math.sin(q.h), fz = Math.cos(q.h), sp = Math.max(8, Math.abs(r.speed));
        r.x = q.o.x + fx * 3; r.z = q.o.z + fz * 3; r.h = q.h; r.y = hooks.groundY(r.x, r.z, q.g.position.y + 2); r.vyG = 0; r.vy = 0; r.grounded = true; r.vx = fx * sp; r.vz = fz * sp; r.speed = sp;
        r.portalCd = 1; r.teleported = true;
        hooks.portal(r, q.col);
        break;
      }
    }
  } else r.portalCd -= dt;
  for (const hm of hammers) {
    const hx = hm.o.x + hm.cx * Math.sin(hm.ang) * 5.4, hz = hm.o.z + hm.cz * Math.sin(hm.ang) * 5.4;
    const hy = 6.4 - Math.cos(hm.ang) * 5.4;
    if (hy < 2.4 && (r.x - hx) ** 2 + (r.z - hz) ** 2 < 2.6 && r.y - hm.o._b < 2) {
      const res = spinOut(r);
      if (res === 'hit') { const dir = Math.sign(Math.cos(T * 1.6 + hm.ph)) || 1; r.vx += hm.cx * dir * 14; r.vz += hm.cz * dir * 14; }
      if (res !== 'already') hooks.hammer(r, res);
    }
  }
  for (const c of coins) {
    if (c.t <= 0 && (r.x - c.o.x) ** 2 + (r.z - c.o.z) ** 2 < 2.6 && Math.abs(r.y + .6 - 1 - c.o._b) < 1.6) {
      c.t = 8; c.g.visible = false;
      r.coins = Math.min(COIN_MAX, (r.coins || 0) + 1);
      hooks.coin(r, c.g.position);
    }
  }
  m.cap *= 1 + .008 * (r.coins || 0);
  return m;
}

export function clearFeatures() { group = null; tramps = []; portals = []; zones = []; spins = []; hammers = []; coins = []; }
