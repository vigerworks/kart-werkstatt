// 3D-Modelle für Kart und Fahrer aus den gewählten Teilen
import * as THREE from 'three';
import { WHEELS, SIZES } from './parts.js';

const cap = (r, len, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, 12), mat);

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
  tub(box, c1, c2, silver) {
    const g = box.g;
    const t = cap(.9, 1.3, c1); t.rotation.x = Math.PI / 2; t.scale.set(1, 1, .62); t.position.set(0, .82, 0); g.add(t);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshLambertMaterial({ color: 0x7fd0ff, transparent: true, opacity: .85 }));
    water.rotation.x = -Math.PI / 2; water.scale.set(.78, 1.4, 1); water.position.set(0, 1.24, 0); g.add(water);
    for (const [x, z] of [[.6, .9], [-.6, .9], [.6, -.9], [-.6, -.9]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), lam(0xd4a72c)); f.position.set(x, .3, z); g.add(f); }
    // Quietscheente vorne auf dem Rand
    const duck = new THREE.Group(); duck.position.set(.35, 1.3, 1.25); g.add(duck);
    const db = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), lam(0xffd23a)); db.scale.set(1, .8, 1.2); duck.add(db);
    const dh = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), lam(0xffd23a)); dh.position.set(0, .2, .12); duck.add(dh);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(.06, .14, 6), lam(0xff8a00)); bk.rotation.x = Math.PI / 2; bk.position.set(0, .18, .28); duck.add(bk);
    // Duschkopf hinten
    box(.08, 1.3, .08, silver, -.5, 1.75, -1.35);
    box(.08, .08, .45, silver, -.5, 2.38, -1.15);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(.18, .1, .12, 10), silver); sh.position.set(-.5, 2.32, -.92); g.add(sh);
    return { seat: [.55, -.25], front: [.85, .95], rear: [.85, -.95], spoiler: [1.3, -1.5], exhaust: [.7, -1.6], wheelY: .45, top: [1.3, 1.25] };
  },
  hotdog(box, c1, c2, silver) {
    const g = box.g, bun = lam(0xd99a4e);
    for (const x of [.62, -.62]) { const b = cap(.42, 2.4, bun); b.rotation.x = Math.PI / 2; b.position.set(x, .72, 0); g.add(b); }
    box(1.2, .25, 2.6, bun, 0, .5, 0);
    const s = cap(.36, 3.0, lam(0xb5442a)); s.rotation.x = Math.PI / 2; s.position.set(0, .78, .15); g.add(s);
    for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, .12), lam(0xffd23a)); m.position.set(0, 1.12, -1.1 + i * .38); m.rotation.y = i % 2 ? .6 : -.6; g.add(m); }
    box(1.7, .12, 2.9, c1, 0, .3, 0);
    return { seat: [.75, -.55], front: [.95, 1.1], rear: [.95, -1.0], spoiler: [1.0, -1.45], exhaust: [.6, -1.7], wheelY: .45, top: [1.2, 1.4] };
  },
  ufo(box, c1, c2, silver) {
    const g = box.g;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.95, .35, 28), c1); disc.position.y = .72; g.add(disc);
    const under = new THREE.Mesh(new THREE.ConeGeometry(1.5, .45, 28), c2); under.rotation.x = Math.PI; under.position.y = .33; g.add(under);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, .07, 6, 32), silver); rim.rotation.x = Math.PI / 2; rim.position.y = .72; g.add(rim);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe94a : 0x7fe0ff })); l.position.set(Math.cos(a) * 1.75, .72, Math.sin(a) * 1.75); g.add(l); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.85, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9fe6ff, transparent: true, opacity: .35, depthWrite: false }));
    dome.position.y = .9; dome.scale.set(1, 1.35, 1); g.add(dome);
    return { seat: [.8, -.15], front: [.85, .8], rear: [.85, -.8], spoiler: [.95, -1.45], exhaust: [.7, -1.7], wheelY: .45, top: [2.05, 0], wheelScale: .6 };
  },
  cart(box, c1, c2, silver) {
    const g = box.g;
    box(1.5, .06, 2.4, silver, 0, .55, 0);
    for (const x of [.74, -.74]) for (const z of [1.18, -1.18]) box(.06, 1.0, .06, silver, x, 1.05, z);
    for (const y of [.8, 1.1, 1.52]) { box(1.54, .05, .05, silver, 0, y, 1.18); box(1.54, .05, .05, silver, 0, y, -1.18); box(.05, .05, 2.4, silver, .74, y, 0); box(.05, .05, 2.4, silver, -.74, y, 0); }
    for (let i = -2; i <= 2; i++) { box(.04, .95, .04, silver, i * .3, 1.05, 1.18); box(.04, .95, .04, silver, .74, 1.05, i * .45); box(.04, .95, .04, silver, -.74, 1.05, i * .45); }
    box(.06, .06, .5, silver, .6, 1.7, -1.4); box(.06, .06, .5, silver, -.6, 1.7, -1.4);
    box(1.3, .12, .12, c1, 0, 1.72, -1.65);
    box(.9, .5, .06, c1, 0, 1.25, -1.1);
    return { seat: [.6, -.1], front: [.68, 1.05], rear: [.68, -1.05], spoiler: [1.55, -1.25], exhaust: [.6, -1.5], wheelY: .45, top: [1.6, 1.2] };
  },
  rocket(box, c1, c2, silver) {
    const g = box.g;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.55, .6, 3.0, 16), c1); tube.rotation.x = Math.PI / 2; tube.position.set(0, .75, -.1); g.add(tube);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.1, 16), c2); nose.rotation.x = Math.PI / 2; nose.position.set(0, .75, 1.95); g.add(nose);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 2, f = new THREE.Mesh(new THREE.BoxGeometry(.08, .6, .7), c2); f.position.set(Math.cos(a) * .7, .75 + Math.sin(a) * .7, -1.3); f.rotation.z = a - Math.PI / 2; g.add(f); }
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, .4, 12), silver); noz.rotation.x = Math.PI / 2; noz.position.set(0, .75, -1.8); g.add(noz);
    box(.9, .14, 1.4, lam(0x24262b), 0, 1.3, -.2);
    return { seat: [1.0, -.4], front: [.85, 1.0], rear: [.85, -1.1], spoiler: [1.3, -1.25], exhaust: [.75, -2.0], wheelY: .45, top: [1.3, 1.25] };
  },
};

// Aufsätze fürs Kart
function addTop(g, type, c1, c2, y, z, spinners) {
  const L = c => lam(c);
  if (type === 'fin') {
    const sh = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.4, 0), new THREE.Vector2(-.15, .9)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false }); geo.translate(0, 0, -.05); geo.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(geo, L(0x6f7c88)); m.position.set(0, y, z - .6); g.add(m);
  } else if (type === 'propeller') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .6, 6), L(0x8b8f96)); pole.position.set(0, y + .3, z); g.add(pole);
    const hub = new THREE.Group(); hub.position.set(0, y + .62, z); g.add(hub);
    for (const a of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.9, .03, .14), L(c2.color ? c2.color.getHex() : 0xe23b2e)); b.position.x = Math.cos(a) * .45; hub.add(b); }
    const cap2 = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), L(0xffd23a)); hub.add(cap2);
    spinners.push(hub);
  } else if (type === 'horns') {
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.12, .55, 8), L(0xf2efe6)); h.position.set(s * .5, y + .2, z); h.rotation.z = -s * .5; g.add(h); }
  } else if (type === 'antenna') {
    const piv = new THREE.Group(); piv.position.set(.55, y, z - .3); g.add(piv);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.1, 5), L(0x24262b)); pole.position.y = .55; piv.add(pole);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), L(0xff4f6d)); ball.position.y = 1.12; piv.add(ball);
    piv.userData.wobble = true; spinners.push(piv);
  } else if (type === 'flowers') {
    const bx = new THREE.Mesh(new THREE.BoxGeometry(.9, .22, .3), L(0x8a5a2b)); bx.position.set(0, y + .11, z); g.add(bx);
    [0xff4f6d, 0xffd23a, 0xb46bff].forEach((c, i) => {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 4), L(0x2f7d32)); st.position.set(-.28 + i * .28, y + .37, z); g.add(st);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), L(c)); fl.position.set(-.28 + i * .28, y + .55, z); g.add(fl);
    });
  } else if (type === 'party') {
    const c = document.createElement('canvas'); c.width = 32; c.height = 64;
    const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffd23a' : '#e04f8f'; x.fillRect(0, i * 8, 32, 8); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const h = new THREE.Mesh(new THREE.ConeGeometry(.28, .7, 14), new THREE.MeshLambertMaterial({ map: t })); h.position.set(0, y + .35, z); g.add(h);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), L(0xffffff)); pom.position.set(0, y + .72, z); g.add(pom);
  }
}

// Räder in verschiedenen Bauarten
function makeWheel(type, wd, r, mats, x) {
  const w = new THREE.Group();
  const { dark, silver, c2, tyreG, hubG } = mats;
  if (type === 'donut') {
    const d = new THREE.Mesh(new THREE.TorusGeometry(r * .7, r * .3, 8, 16), lam(0xd99a4e)); d.rotation.y = Math.PI / 2; w.add(d);
    const ice = new THREE.Mesh(new THREE.TorusGeometry(r * .7, r * .22, 8, 16), lam(0xff8fc0)); ice.rotation.y = Math.PI / 2; ice.position.x = x > 0 ? wd * .25 : -wd * .25; w.add(ice);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, sp = new THREE.Mesh(new THREE.BoxGeometry(.03, .1, .03), lam([0xffd23a, 0x4cc3ff, 0x2fbf4a][i % 3])); sp.position.set(x > 0 ? wd * .45 : -wd * .45, Math.sin(a) * r * .7, Math.cos(a) * r * .7); w.add(sp); }
    return w;
  }
  if (type === 'gear') {
    const c = new THREE.Mesh(tyreG, silver); c.scale.set(wd, r * .82, r * .82); w.add(c);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(wd, r * .3, r * .28), silver); t.position.set(0, Math.sin(a) * r * .86, Math.cos(a) * r * .86); t.rotation.x = -a; w.add(t); }
    const hb = new THREE.Mesh(hubG, c2); hb.scale.set(wd, r * .5, r * .5); w.add(hb);
    return w;
  }
  if (type === 'wood') {
    const c = new THREE.Mesh(tyreG, lam(0x9c6b3a)); c.scale.set(wd, r, r); w.add(c);
    for (const a of [0, Math.PI / 2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(wd * 1.08, r * 1.7, .1), lam(0x6b4422)); s.rotation.x = a; w.add(s); }
    return w;
  }
  const t = new THREE.Mesh(tyreG, dark); t.scale.set(wd, r, r); w.add(t);
  const hb = new THREE.Mesh(hubG, type === 'monster' ? c2 : silver); hb.scale.set(wd, r, r); w.add(hb);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(.05, r * 1.6, .12), silver); sp.position.x = x > 0 ? wd / 2 : -wd / 2; w.add(sp);
  if (type === 'monster') for (let i = 0; i < 8; i++) { const tr = new THREE.Mesh(new THREE.BoxGeometry(wd * .98, .1, .14), dark); const a = i / 8 * Math.PI * 2; tr.position.set(0, Math.sin(a) * r, Math.cos(a) * r); tr.rotation.x = -a; w.add(tr); }
  return w;
}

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
  if (eyes === 'cyclops') { x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 50, 24, 0, 7); x.fill(); x.lineWidth = 5; x.stroke(); x.fillStyle = '#2f6fe0'; x.beginPath(); x.arc(66, 52, 12, 0, 7); x.fill(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(66, 52, 6, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(71, 46, 4, 0, 7); x.fill(); }
  if (eyes === 'three') [[38, 56], [90, 56], [64, 30]].forEach(([a, b]) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 11, 0, 7); x.fill(); x.lineWidth = 3; x.stroke(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(a + 1, b + 1, 5, 0, 7); x.fill(); });
  if (eyes === 'shades') { x.fillStyle = '#1a1a1a'; x.beginPath(); x.roundRect(22, 40, 38, 24, 8); x.fill(); x.beginPath(); x.roundRect(68, 40, 38, 24, 8); x.fill(); x.lineWidth = 5; x.beginPath(); x.moveTo(58, 48); x.lineTo(70, 48); x.stroke(); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(28, 44, 10, 4); x.fillRect(74, 44, 10, 4); }
  if (eyes === 'angry') E.forEach(([a, b], i) => { x.beginPath(); x.arc(a, b + 4, 7, 0, 7); x.fill(); x.beginPath(); const d = i ? -1 : 1; x.moveTo(a - 14, b - 12 - d * 6); x.lineTo(a + 14, b - 12 + d * 6); x.stroke(); });
  x.lineWidth = 6;
  if (mouth === 'smile') { x.beginPath(); x.arc(64, 78, 18, Math.PI * .15, Math.PI * .85); x.stroke(); }
  if (mouth === 'grin') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(42, 84); x.lineTo(86, 84); x.arc(64, 84, 22, 0, Math.PI); x.closePath(); x.fill(); x.lineWidth = 4; x.stroke(); }
  if (mouth === 'o') { x.lineWidth = 5; x.beginPath(); x.ellipse(64, 92, 8, 10, 0, 0, 7); x.stroke(); }
  if (mouth === 'flat') { x.beginPath(); x.moveTo(50, 92); x.lineTo(80, 90); x.stroke(); }
  if (mouth === 'beak') { x.fillStyle = '#ff9a1f'; x.beginPath(); x.moveTo(44, 76); x.lineTo(84, 76); x.lineTo(64, 104); x.closePath(); x.fill(); x.lineWidth = 3; x.stroke(); x.beginPath(); x.moveTo(48, 84); x.lineTo(80, 84); x.stroke(); }
  if (mouth === 'fangs') { x.beginPath(); x.arc(64, 76, 20, Math.PI * .15, Math.PI * .85); x.stroke(); x.fillStyle = '#fff'; for (const a of [52, 76]) { x.beginPath(); x.moveTo(a - 5, 92); x.lineTo(a + 5, 92); x.lineTo(a, 106); x.closePath(); x.fill(); x.lineWidth = 2; x.stroke(); } }
  if (mouth === 'mustache') { x.fillStyle = '#5c3a26'; x.beginPath(); x.moveTo(64, 80); x.bezierCurveTo(52, 70, 30, 74, 26, 90); x.bezierCurveTo(36, 84, 50, 92, 64, 86); x.bezierCurveTo(78, 92, 92, 84, 102, 90); x.bezierCurveTo(98, 74, 76, 70, 64, 80); x.fill(); x.lineWidth = 4; x.beginPath(); x.moveTo(56, 98); x.lineTo(72, 98); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------- Fahrer ----------------
export function buildDriver(d, spinners = []) {
  const g = new THREE.Group();
  const suit = lam(d.suit), skin = lam(d.skin), hc = lam(d.hc);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, .7, 10), suit); torso.position.y = .42; g.add(torso);
  for (const x of [.32, -.32]) { const a = new THREE.Mesh(new THREE.BoxGeometry(.15, .15, .6), suit); a.position.set(x, .58, .32); g.add(a); }
  const hy = 1.0;
  let head, front = .32, top = .32;
  if (d.head === 'square') { head = new THREE.Mesh(new THREE.BoxGeometry(.58, .56, .58), skin); front = .295; top = .28; }
  else if (d.head === 'oval') { head = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 12), skin); head.scale.set(.95, 1.22, 1); front = .3; top = .37; }
  else if (d.head === 'robot') { head = new THREE.Mesh(new THREE.BoxGeometry(.6, .54, .54), lam(0xaab2bc)); front = .28; top = .27;
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .1, 10), lam(0xe23b2e)); b.rotation.z = Math.PI / 2; b.position.set(s * .33, hy, 0); g.add(b); }
    const an = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .25, 5), lam(0x24262b)); an.position.set(0, hy + .38, 0); g.add(an);
    const ab = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4f4f })); ab.position.set(0, hy + .52, 0); g.add(ab); }
  else if (d.head === 'alien') { head = new THREE.Mesh(new THREE.SphereGeometry(.32, 16, 12), skin); head.scale.set(1.05, 1.3, 1); head.position.y = .06; front = .31; top = .45; }
  else if (d.head === 'pumpkin') { head = new THREE.Mesh(new THREE.SphereGeometry(.36, 16, 12), lam(0xff8a00)); head.scale.set(1.12, .88, 1.05); front = .36; top = .3;
    for (let i = 0; i < 6; i++) { const r2 = new THREE.Mesh(new THREE.SphereGeometry(.36, 12, 10), lam(0xe57400)); r2.scale.set(.35, .86, 1.02); r2.rotation.y = i / 6 * Math.PI; r2.position.y = hy; g.add(r2); }
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, .16, 6), lam(0x2f7d32)); st.position.y = hy + .34; st.rotation.z = .3; g.add(st); }
  else head = new THREE.Mesh(new THREE.SphereGeometry(.32, 14, 12), skin);
  head.position.y += hy; g.add(head);
  const bowl = d.head === 'fishbowl';
  if (bowl) {
    const gl = new THREE.Mesh(new THREE.SphereGeometry(.5, 18, 14), new THREE.MeshLambertMaterial({ color: 0xbfeaff, transparent: true, opacity: .28, depthWrite: false }));
    gl.position.y = hy + .02; g.add(gl);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .05, 6, 18), lam(0xb8bec6)); ring.rotation.x = Math.PI / 2; ring.position.y = hy - .38; g.add(ring);
    const fish = new THREE.Group(); fish.position.set(.22, hy + .22, .05); g.add(fish);
    const fb = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), lam(0xff8a00)); fb.scale.set(1.5, 1, .6); fish.add(fb);
    const ft = new THREE.Mesh(new THREE.ConeGeometry(.04, .08, 4), lam(0xff8a00)); ft.rotation.z = Math.PI / 2; ft.position.x = -.1; fish.add(ft);
    fish.userData.swim = true; spinners.push(fish);
  }
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.48, .48), new THREE.MeshLambertMaterial({ map: faceTexture(d.eyes, d.mouth), transparent: true }));
  face.position.set(0, hy - .03, front + .012); g.add(face);
  const ty = hy + top;
  addEars(g, d, hy, top, front, skin, hc);
  addBack(g, d, hc, spinners);
  if (bowl || d.hat === 'none') { /* keine Kopfbedeckung */ }
  else if (d.hat === 'helmet') {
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
    const h = new THREE.Mesh(new THREE.SphereGeometry(.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * .4), hc); h.position.set(0, hy + .04, -.04); h.scale.set(1, top / .32, 1); g.add(h);
    const back = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), hc); back.position.set(0, hy - .05, -.16); g.add(back);
  }
  g.scale.setScalar(SIZES[d.size].scale);
  return g;
}

function addEars(g, d, hy, top, front, skin, hc) {
  const e = d.ears; if (!e || e === 'none' || d.head === 'fishbowl') return;
  const y = hy + top * .8;
  for (const s of [-1, 1]) {
    if (e === 'cat') { const c = new THREE.Mesh(new THREE.ConeGeometry(.12, .26, 4), lam(d.hc)); c.position.set(s * .2, y + .1, 0); c.rotation.z = -s * .25; g.add(c); }
    if (e === 'bunny') { const c = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), skin); c.scale.set(1, 4, .6); c.position.set(s * .13, y + .36, -.02); c.rotation.z = -s * .15; g.add(c);
      const i2 = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), lam(0xff9ec4)); i2.scale.set(1, 4.5, .4); i2.position.set(s * .13, y + .36, .03); i2.rotation.z = -s * .15; g.add(i2); }
    if (e === 'bear') { const c = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), lam(d.hc)); c.position.set(s * .24, y + .05, 0); g.add(c); }
    if (e === 'elf') { const c = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6), skin); c.rotation.z = -s * 1.25; c.position.set(s * .42, hy + .05, -.02); g.add(c); }
    if (e === 'horns') { const c = new THREE.Mesh(new THREE.ConeGeometry(.07, .3, 8), lam(0xf2efe6)); c.position.set(s * .2, y + .14, .05); c.rotation.z = -s * .45; g.add(c); }
    if (e === 'antennas') { const p = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .4, 4), lam(0x24262b)); p.position.set(s * .1, y + .2, 0); p.rotation.z = -s * .3; g.add(p);
      const b = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), lam(d.hc)); b.position.set(s * .16, y + .39, 0); g.add(b); }
  }
}

function addBack(g, d, hc, spinners) {
  const b = d.back; if (!b || b === 'none') return;
  if (b === 'wings') {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.3, .5, .8, .6, 1.0, .45); sh.bezierCurveTo(.8, .3, .7, .15, .9, .05); sh.bezierCurveTo(.6, -.05, .3, -.1, 0, 0);
    const geo = new THREE.ShapeGeometry(sh);
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * .15, .6, -.3); g.add(piv);
      const w = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide })); w.scale.set(s * .8, .8, 1); piv.add(w);
      piv.userData.flap = s; spinners.push(piv);
    }
  } else if (b === 'cape') {
    const piv = new THREE.Group(); piv.position.set(0, .78, -.32); g.add(piv);
    const geo = new THREE.PlaneGeometry(.7, .9, 1, 4); geo.translate(0, -.45, 0);
    const c = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: d.hc, side: THREE.DoubleSide })); piv.add(c);
    piv.userData.cape = true; spinners.push(piv);
  } else if (b === 'jetpack') {
    for (const s of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .5, 10), lam(0xb8bec6)); t.position.set(s * .14, .55, -.42); g.add(t);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(.11, .14, 10), lam(0xe23b2e)); tip.position.set(s * .14, .87, -.42); g.add(tip);
      const f = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 8), new THREE.MeshBasicMaterial({ color: 0xffb02e })); f.rotation.x = Math.PI; f.position.set(s * .14, .15, -.42); g.add(f);
      f.userData.flicker = true; spinners.push(f);
    }
  } else if (b === 'shell') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x3f8a30, flatShading: true }));
    s.rotation.x = -Math.PI / 2; s.position.set(0, .5, -.3); s.scale.set(1, 1, .6); g.add(s);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.42, .04, 6, 20), lam(0xd9c27a)); rim.position.set(0, .5, -.3); g.add(rim);
  }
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
  const spinners = [];
  const tp = B.top || [B.seat[0] + .1, B.front[1] + .45];
  addTop(car, k.top, c1, c2, tp[0], tp[1], spinners);

  // Lenkrad + Fahrer
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(.24, .05, 6, 12), dark);
  wheel.position.set(0, B.seat[0] + .56, B.seat[1] + .7); wheel.rotation.x = -0.9; car.add(wheel);
  if (d) { const drv = buildDriver(d, spinners); drv.position.set(0, B.seat[0], B.seat[1]); car.add(drv); }

  // Räder
  const tyreG = new THREE.CylinderGeometry(1, 1, 1, k.wheels === 'monster' ? 10 : 14); tyreG.rotateZ(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(.5, .5, 1.04, 8); hubG.rotateZ(Math.PI / 2);
  const wheels = [], pivots = [];
  const spread = k.wheels === 'monster' ? .12 : 0;
  [[B.rear[0] + spread, B.rear[1], 1.08, true], [-B.rear[0] - spread, B.rear[1], 1.08, true], [B.front[0] + spread, B.front[1], 1, false], [-B.front[0] - spread, B.front[1], 1, false]].forEach(([x, z, f, rear]) => {
    const r = W.r * f, wd = W.w * (rear ? 1 : .9);
    const piv = new THREE.Group(); piv.position.set(x, r, z); body.add(piv);
    const w = makeWheel(k.wheels, wd, r, { dark, silver, c2, tyreG, hubG }, x); piv.add(w);
    if (B.wheelScale) { piv.scale.setScalar(B.wheelScale); piv.position.y = r * B.wheelScale; }
    wheels.push(w); if (!rear) pivots.push(piv);
  });

  const flame = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xff9a1f }));
  flame.rotation.x = -Math.PI / 2; flame.position.set(0, B.exhaust[0] + lift, B.exhaust[1] - .3); flame.visible = false; body.add(flame);
  const km = { root, body, wheels, pivots, flame, spinners, wheelR: W.r * (B.wheelScale || 1), rearZ: B.rear[1] - .3 };
  root.userData.km = km;
  return km;
}

// Propeller drehen, Antenne wackeln (für Spiel und Vorschau)
export function animateKart(m, dt, speed = 0) {
  if (!m.spinners || !m.spinners.length) return;
  m.t = (m.t || 0) + dt;
  for (const s of m.spinners) {
    if (s.userData.flap) { s.rotation.y = -s.userData.flap * (.3 + Math.sin(m.t * 10) * .35); }
    else if (s.userData.cape) { s.rotation.x = -(.2 + Math.min(1.1, Math.abs(speed) * .035)) - Math.sin(m.t * 12) * .05; }
    else if (s.userData.flicker) { s.scale.y = .6 + Math.random() * .8; }
    else if (s.userData.swim) { s.position.x = Math.cos(m.t * 1.5) * .22; s.position.z = Math.sin(m.t * 1.5) * .22 + .02; s.rotation.y = -m.t * 1.5 - Math.PI / 2; }
    else if (s.userData.wobble) { s.rotation.x = -Math.sin(m.t * 9) * (.08 + Math.min(.3, Math.abs(speed) * .01)); s.rotation.z = Math.sin(m.t * 6.3) * .1; }
    else s.rotation.y += dt * (5 + Math.abs(speed) * .6);
  }
}

export function disposeObject(o) {
  o.traverse(n => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  });
}
