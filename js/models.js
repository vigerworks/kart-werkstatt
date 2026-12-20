// 3D-Modelle für Kart und Fahrer aus den gewählten Teilen
import * as THREE from 'three';
import { WHEELS, SIZES } from './parts.js';

const lam = c => new THREE.MeshLambertMaterial({ color: c });

// Karosserien: zeichnen in die Gruppe g und liefern Sitz, Radpositionen, Spoiler- und Auspuffstelle
const BODY_BUILD = {
  std(box, c1, c2, silver) {
    box(1.7, .35, 2.6, c1, 0, .5, 0);
    box(1.3, .3, .7, c1, 0, .48, 1.55);
    box(1.9, .2, .3, c2, 0, .4, 1.95);
    box(.3, .3, 1.4, c1, .95, .5, -.1); box(.3, .3, 1.4, c1, -.95, .5, -.1);
    box(.9, .7, .2, c2, 0, .95, -.65);
    box(1, .4, .6, silver, 0, .8, -1.05);
    return { seat: [.62, -.3], front: [.9, .95], rear: [.95, -.9], spoiler: [1.0, -1.3], exhaust: [.8, -1.6], wheelY: .45 };
  },
  sport(box, c1, c2, silver) {
    box(1.5, .28, 3.0, c1, 0, .42, 0);
    box(1.0, .22, 1.0, c1, 0, .4, 1.9);
    box(2.2, .08, .45, c2, 0, .3, 2.4);
    box(.08, .25, .45, c2, 1.08, .38, 2.4); box(.08, .25, .45, c2, -1.08, .38, 2.4);
    box(.35, .32, 1.6, c1, .85, .46, -.1); box(.35, .32, 1.6, c1, -.85, .46, -.1);
    box(.95, .14, 1.2, c2, 0, .6, -.05);
    box(.8, .6, .18, c2, 0, .85, -.72);
    box(.9, .45, .8, silver, 0, .72, -1.2);
    return { seat: [.5, -.35], front: [.95, 1.3], rear: [.95, -1.05], spoiler: [.95, -1.5], exhaust: [.72, -1.7], wheelY: .45 };
  },
  buggy(box, c1, c2, silver) {
    box(1.5, .25, 2.2, c1, 0, .62, 0);
    box(1.1, .35, .55, c1, 0, .72, 1.25);
    box(1.4, .1, .35, c2, 0, .5, 1.55);
    box(.8, .7, .15, c2, 0, 1.12, -.62);
    box(.9, .5, .6, silver, 0, .98, -1.0);
    // Überrollbügel
    for (const x of [.58, -.58]) {
      box(.08, 1.15, .08, c2, x, 1.3, -.75);
      box(.08, .9, .08, c2, x, 1.2, .35);
      box(.08, .08, 1.18, c2, x, 1.86, -.2);
    }
    box(1.24, .08, .08, c2, 0, 1.86, -.75);
    box(1.24, .08, .08, c2, 0, 1.64, .35);
    return { seat: [.75, -.3], front: [1.0, 1.0], rear: [1.0, -.9], spoiler: [1.25, -1.15], exhaust: [.98, -1.4], wheelY: .5 };
  },
  tank(box, c1, c2, silver) {
    box(2.0, .6, 2.4, c1, 0, .75, -.1);
    const f = box(2.0, .45, .9, c1, 0, .7, 1.35); f.rotation.x = .45;
    box(.14, .45, 2.5, c2, 1.07, .6, 0); box(.14, .45, 2.5, c2, -1.07, .6, 0);
    box(1.1, .25, 1.1, c2, 0, 1.15, -.25);
    box(.9, .6, .18, c2, 0, 1.35, -.82);
    for (const x of [.65, -.65]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .7, 8), silver); p.position.set(x, 1.35, -1.15); box.g.add(p); }
    return { seat: [1.0, -.3], front: [1.02, .95], rear: [1.02, -.95], spoiler: [1.25, -1.2], exhaust: [1.1, -1.5], wheelY: .5 };
  },
};

function addSpoiler(box, type, c1, c2, y, z) {
  if (type === 'small') {
    box(1.7, .08, .38, c1, 0, y + .15, z);
    box(.07, .25, .07, c2, .5, y, z); box(.07, .25, .07, c2, -.5, y, z);
  } else if (type === 'big') {
    box(2.15, .1, .62, c1, 0, y + .6, z);
    box(.06, .5, .66, c2, 1.08, y + .5, z); box(.06, .5, .66, c2, -1.08, y + .5, z);
    box(.08, .65, .08, c2, .6, y + .27, z); box(.08, .65, .08, c2, -.6, y + .27, z);
  }
}

// ---------------- Gesicht (Canvas-Textur) ----------------
function faceTexture(eyes, mouth) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1a1a1a'; x.fillStyle = '#1a1a1a'; x.lineWidth = 7;
  const E = [[42, 52], [86, 52]];
  if (eyes === 'big') E.forEach(([a, b]) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 15, 0, 7); x.fill(); x.lineWidth = 4; x.stroke(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(a + 2, b + 2, 8, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(a + 5, b - 2, 3, 0, 7); x.fill(); });
  if (eyes === 'dot') E.forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); });
  if (eyes === 'happy') E.forEach(([a, b]) => { x.beginPath(); x.arc(a, b + 6, 11, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); });
  if (eyes === 'sleepy') E.forEach(([a, b]) => { x.beginPath(); x.arc(a, b - 2, 11, Math.PI * .1, Math.PI * .9); x.stroke(); });
  if (eyes === 'angry') E.forEach(([a, b], i) => { x.beginPath(); x.arc(a, b + 4, 7, 0, 7); x.fill(); x.beginPath(); const d = i ? -1 : 1; x.moveTo(a - 14, b - 12 - d * 6); x.lineTo(a + 14, b - 12 + d * 6); x.stroke(); });
  x.lineWidth = 6;
  if (mouth === 'smile') { x.beginPath(); x.arc(64, 78, 18, Math.PI * .15, Math.PI * .85); x.stroke(); }
  if (mouth === 'grin') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(42, 84); x.lineTo(86, 84); x.arc(64, 84, 22, 0, Math.PI); x.closePath(); x.fill(); x.lineWidth = 4; x.stroke(); }
  if (mouth === 'o') { x.lineWidth = 5; x.beginPath(); x.ellipse(64, 92, 8, 10, 0, 0, 7); x.stroke(); }
  if (mouth === 'flat') { x.beginPath(); x.moveTo(50, 92); x.lineTo(80, 90); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------- Fahrer ----------------
export function buildDriver(d) {
  const g = new THREE.Group();
  const suit = lam(d.suit), skin = lam(d.skin), hc = lam(d.hc);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, .7, 10), suit); torso.position.y = .42; g.add(torso);
  for (const x of [.32, -.32]) { const a = new THREE.Mesh(new THREE.BoxGeometry(.15, .15, .6), suit); a.position.set(x, .58, .32); g.add(a); }
  const hy = 1.0;
  let head, front = .32, top = .32;
  if (d.head === 'square') { head = new THREE.Mesh(new THREE.BoxGeometry(.58, .56, .58), skin); front = .295; top = .28; }
  else if (d.head === 'oval') { head = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 12), skin); head.scale.set(.95, 1.22, 1); front = .3; top = .37; }
  else head = new THREE.Mesh(new THREE.SphereGeometry(.32, 14, 12), skin);
  head.position.y = hy; g.add(head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.48, .48), new THREE.MeshLambertMaterial({ map: faceTexture(d.eyes, d.mouth), transparent: true }));
  face.position.set(0, hy - .03, front + .012); g.add(face);
  const ty = hy + top;
  if (d.hat === 'helmet') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * .5), hc); h.position.y = hy + .02; h.scale.set(1, top / .32, 1.02); g.add(h);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.4, .04, 6, 20), hc); rim.rotation.x = Math.PI / 2; rim.position.y = hy + .02; g.add(rim);
  } else if (d.hat === 'cap') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(.35, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5), hc); h.position.y = ty - .18; g.add(h);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.44, .04, .3), hc); b.position.set(0, ty - .16, .38); g.add(b);
  } else if (d.hat === 'crown') {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(.24, .26, .16, 12, 1, true), hc); ring.material.side = THREE.DoubleSide; ring.position.y = ty + .02; g.add(ring);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = new THREE.Mesh(new THREE.ConeGeometry(.06, .16, 6), hc); s.position.set(Math.cos(a) * .24, ty + .17, Math.sin(a) * .24); g.add(s); }
  } else if (d.hat === 'tophat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .04, 16), hc); brim.position.y = ty - .04; g.add(brim);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .48, 16), hc); tube.position.y = ty + .2; g.add(tube);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.255, .255, .08, 16), lam(0x1a1a1a)); band.position.y = ty + .02; g.add(band);
  } else {
    const h = new THREE.Mesh(new THREE.SphereGeometry(.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * .55), hc); h.position.set(0, hy + .02, -.03); h.scale.set(1, top / .32, 1); g.add(h);
    const back = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), hc); back.position.set(0, hy - .05, -.16); g.add(back);
  }
  g.scale.setScalar(SIZES[d.size].scale);
  return g;
}

// ---------------- Kart ----------------
export function buildKart(k, d) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const W = WHEELS[k.wheels];
  const lift = W.r - .42;
  const car = new THREE.Group(); car.position.y = lift; body.add(car);
  const c1 = lam(k.c1), c2 = lam(k.c2), dark = lam(0x24262b), silver = lam(0xb8bec6);
  const box = (w, h, dd, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat); b.position.set(x, y, z); car.add(b); return b; };
  box.g = car;
  const B = BODY_BUILD[k.body](box, c1, c2, silver);
  addSpoiler(box, k.spoiler, c1, c2, B.spoiler[0], B.spoiler[1]);

  // Lenkrad + Fahrer
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(.24, .05, 6, 12), dark);
  wheel.position.set(0, B.seat[0] + .56, B.seat[1] + .7); wheel.rotation.x = -0.9; car.add(wheel);
  if (d) { const drv = buildDriver(d); drv.position.set(0, B.seat[0], B.seat[1]); car.add(drv); }

  // Räder
  const tyreG = new THREE.CylinderGeometry(1, 1, 1, k.wheels === 'monster' ? 10 : 14); tyreG.rotateZ(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(.5, .5, 1.04, 8); hubG.rotateZ(Math.PI / 2);
  const hubMat = k.wheels === 'monster' ? c2 : silver;
  const wheels = [], pivots = [];
  const spread = k.wheels === 'monster' ? .12 : 0;
  [[B.rear[0] + spread, B.rear[1], 1.08, true], [-B.rear[0] - spread, B.rear[1], 1.08, true], [B.front[0] + spread, B.front[1], 1, false], [-B.front[0] - spread, B.front[1], 1, false]].forEach(([x, z, f, rear]) => {
    const r = W.r * f, wd = W.w * (rear ? 1 : .9);
    const piv = new THREE.Group(); piv.position.set(x, r, z); body.add(piv);
    const w = new THREE.Group(); piv.add(w);
    const t = new THREE.Mesh(tyreG, dark); t.scale.set(wd, r, r); w.add(t);
    const hb = new THREE.Mesh(hubG, hubMat); hb.scale.set(wd, r, r); w.add(hb);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(.05, r * 1.6, .12), silver); sp.position.x = x > 0 ? wd / 2 : -wd / 2; w.add(sp);
    if (k.wheels === 'monster') for (let i = 0; i < 8; i++) { const tr = new THREE.Mesh(new THREE.BoxGeometry(wd * .98, .1, .14), dark); const a = i / 8 * Math.PI * 2; tr.position.set(0, Math.sin(a) * r, Math.cos(a) * r); tr.rotation.x = -a; w.add(tr); }
    wheels.push(w); if (!rear) pivots.push(piv);
  });

  const flame = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xff9a1f }));
  flame.rotation.x = -Math.PI / 2; flame.position.set(0, B.exhaust[0] + lift, B.exhaust[1] - .3); flame.visible = false; body.add(flame);
  return { root, body, wheels, pivots, flame, wheelR: W.r, rearZ: B.rear[1] - .3 };
}

export function disposeObject(o) {
  o.traverse(n => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  });
}
