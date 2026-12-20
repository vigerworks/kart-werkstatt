// Die Straße als echtes 3D-Band: Fahrbahn, Randsteine, Seitenwände, Brücken mit Pfeilern, Startlinie
import * as THREE from 'three';
import { BRIDGE_DH } from './track.js';

const CURB = .9;
let roadTex = null, curbTex = null;

function textures() {
  if (roadTex) return;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#575a61'; x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; x.fillRect(Math.random() * 64, Math.random() * 256, 2, 2); }
  x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(30.5, 0, 3, 110);
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(2, 0, 1.5, 256); x.fillRect(60.5, 0, 1.5, 256);
  roadTex = new THREE.CanvasTexture(c); roadTex.wrapT = THREE.RepeatWrapping; roadTex.colorSpace = THREE.SRGBColorSpace; roadTex.anisotropy = 4;
  const k = document.createElement('canvas'); k.width = 8; k.height = 64;
  const y = k.getContext('2d'); y.fillStyle = '#fff'; y.fillRect(0, 0, 8, 64); y.fillStyle = '#d8312b'; y.fillRect(0, 0, 8, 32);
  curbTex = new THREE.CanvasTexture(k); curbTex.wrapT = THREE.RepeatWrapping; curbTex.colorSpace = THREE.SRGBColorSpace;
}
export const sharedRoadTextures = () => { textures(); return [roadTex, curbTex]; };

export function buildRoad(path, terrain, roadAt) {
  textures();
  const n = path.length, g = new THREE.Group();
  // Rahmen je Punkt: Seitenvektor (links), Neigung
  const F = path.map((p, i) => {
    const a = path[(i - 1 + n) % n], b = path[(i + 1) % n];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x: p[0], z: p[1], w: p[2], h: p[3], tb: Math.tan(p[4]), lx: tz, lz: -tx };
  });
  // Brückenstellen: Straße deutlich über dem Gelände
  const gap = F.map(f => f.h - terrain.at(f.x, f.z));
  const bridge = gap.map((v, i) => v > 2.2 || !!path[i][5]);

  const road = [], roadUV = [], curb = [], curbUV = [], wall = [], idxR = [], idxC = [], idxW = [];
  let v = 0;
  const yAt = (f, o) => f.h - o * f.tb;
  for (let i = 0; i <= n; i++) {
    const f = F[i % n];
    if (i > 0) { const p = F[i - 1]; v += Math.hypot(f.x - p.x, f.z - p.z); }
    const hw = f.w / 2;
    for (const o of [hw, -hw]) road.push(f.x + f.lx * o, yAt(f, o) + .02, f.z + f.lz * o);
    roadUV.push(0, v / 14, 1, v / 14);
    for (const o of [hw + CURB, hw, -hw, -hw - CURB]) curb.push(f.x + f.lx * o, yAt(f, o) + (Math.abs(o) > hw + .1 ? .08 : .03), f.z + f.lz * o);
    curbUV.push(0, v / 4, 1, v / 4, 0, v / 4, 1, v / 4);
    // Seitenwände bis ins Gelände (bei Brücken: nur eine dünne Platte)
    const drop = bridge[i % n] ? .7 : Math.max(.6, gap[i % n] + 1.2);
    for (const o of [hw + CURB, -hw - CURB]) { const y = yAt(f, o) + .08; wall.push(f.x + f.lx * o, y, f.z + f.lz * o, f.x + f.lx * o, y - drop, f.z + f.lz * o); }
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = a + 2;
    idxR.push(a, a + 1, b, a + 1, b + 1, b);
    const c = i * 4, d = c + 4;
    idxC.push(c, c + 1, d, c + 1, d + 1, d, c + 2, c + 3, d + 2, c + 3, d + 3, d + 2);
    const w = i * 4, x = w + 4;
    idxW.push(w, w + 1, x, x, w + 1, x + 1, w + 2, x + 2, w + 3, w + 3, x + 2, x + 3);
  }
  const mk = (pos, uv, idx, mat) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); g.add(m); return m;
  };
  mk(road, roadUV, idxR, new THREE.MeshLambertMaterial({ map: roadTex }));
  mk(curb, curbUV, idxC, new THREE.MeshLambertMaterial({ map: curbTex }));
  mk(wall, null, idxW, new THREE.MeshLambertMaterial({ color: 0x9a948a, side: THREE.DoubleSide }));

  // Brüstung auf Brücken
  const rail = [], idxRl = [];
  for (let i = 0; i <= n; i++) {
    const f = F[i % n];
    for (const o of [f.w / 2 + CURB, -f.w / 2 - CURB]) { const y = yAt(f, o); rail.push(f.x + f.lx * o, y, f.z + f.lz * o, f.x + f.lx * o, y + .85, f.z + f.lz * o); }
  }
  for (let i = 0; i < n; i++) if (bridge[i] && bridge[(i + 1) % n]) { const w = i * 4, x = w + 4; idxRl.push(w, w + 1, x, x, w + 1, x + 1, w + 2, x + 2, w + 3, w + 3, x + 2, x + 3); }
  if (idxRl.length) mk(rail, null, idxRl, new THREE.MeshLambertMaterial({ color: 0xe4ddcf, side: THREE.DoubleSide }));

  // Unterseite der Brücken + Pfeiler (nicht mitten auf eine darunterliegende Straße)
  const under = [], idxU = [];
  for (let i = 0; i <= n; i++) {
    const f = F[i % n], hw = f.w / 2 + CURB;
    for (const o of [hw, -hw]) under.push(f.x + f.lx * o, yAt(f, o) - .62, f.z + f.lz * o);
  }
  for (let i = 0; i < n; i++) if (bridge[i] || bridge[(i + 1) % n]) { const a = i * 2, b = a + 2; idxU.push(a, a + 1, b, a + 1, b + 1, b); }
  if (idxU.length) mk(under, null, idxU, new THREE.MeshLambertMaterial({ color: 0x7d776e, side: THREE.DoubleSide }));
  const pilG = new THREE.CylinderGeometry(.45, .55, 1, 10), pilM = new THREE.MeshLambertMaterial({ color: 0xb7b0a3 });
  for (let i = 0; i < n; i += 5) {
    if (!bridge[i]) continue;
    const f = F[i];
    for (const o of [f.w / 2 + .3, -f.w / 2 - .3]) {
      const x = f.x + f.lx * o, z = f.z + f.lz * o, top = yAt(f, o) - .6;
      const lower = roadAt(x, z, top - BRIDGE_DH + 1);
      if (lower && top - lower.y > 2) continue; // hier läuft unten eine Straße
      const bot = terrain.at(x, z) - .5, hgt = top - bot;
      if (hgt < .8) continue;
      const p = new THREE.Mesh(pilG, pilM); p.scale.y = hgt; p.position.set(x, bot + hgt / 2, z); g.add(p);
    }
  }

  // Startlinie (Schachbrett) als flaches Band auf der Fahrbahn
  const s0 = F[0], cc = document.createElement('canvas'); cc.width = 64; cc.height = 8;
  const cx = cc.getContext('2d');
  for (let a = 0; a < 3; a++) for (let b = 0; b < 24; b++) { cx.fillStyle = (a + b) % 2 ? '#111' : '#fff'; cx.fillRect(b * 64 / 24, a * 8 / 3, 64 / 24 + .5, 8 / 3 + .5); }
  const st = new THREE.CanvasTexture(cc); st.colorSpace = THREE.SRGBColorSpace; st.magFilter = THREE.NearestFilter;
  const pos = [], hw = s0.w / 2, fx = -s0.lz, fz = s0.lx; // vorwärts
  for (const [o, d] of [[hw, -1.5], [-hw, -1.5], [hw, 1.5], [-hw, 1.5]]) pos.push(s0.x + s0.lx * o + fx * d, yAt(s0, o) + .05, s0.z + s0.lz * o + fz * d);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  sg.setIndex([0, 2, 1, 1, 2, 3]); sg.computeVertexNormals();
  g.add(new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: st, side: THREE.DoubleSide })));
  return g;
}

// Gelände-Mesh mit Höhenfarben (Sand am Wasser, Wiese, dunkler Wald, Fels oben)
export function buildTerrainMesh(terrain, grassTex) {
  const { N, S, data } = terrain, W = N + 1;
  const geo = new THREE.PlaneGeometry(N * S, N * S, N, N);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const i = k % W, j = Math.floor(k / W);
    const h = data[j * W + i];
    pos.setY(k, h);
    if (h < -1.2) c.setRGB(.86, .8, .6);
    else if (h < 7) c.setRGB(1, 1, 1);
    else if (h < 14) c.setRGB(.82 - (h - 7) * .02, .9 - (h - 7) * .03, .8 - (h - 7) * .02);
    else c.setRGB(.78, .74, .7);
    col.set([c.r, c.g, c.b], k * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: grassTex, vertexColors: true }));
}
