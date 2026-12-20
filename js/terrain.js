// Gelände: Höhengitter aus Landschaftsart (Rauschen), Bergrand, Pinselstrichen und eingebetteter Straße.
// Wird vom Spiel (3D) und vom Editor (Höhenkarte) benutzt – ohne three.js.
import { WORLD, HALF, makeRng, hashCtrl } from './track.js';

export const WATER_Y = -1.6;

// Ist hier See? (nur natürliche Senken, nicht der Einschnitt neben einer tiefen Straße)
export const isLake = (T, x, z) => T.nat(x, z) < WATER_Y && T.at(x, z) < WATER_Y;

// Farbe für Straßenhöhe: tief = blau, 0 = grau, hoch = orange
export function heightColor(h) {
  if (h < -.5) { const t = Math.min(1, -h / 6); return `rgb(${87 - t * 40},${90 + t * 30},${97 + t * 110})`; }
  if (h < .5) return '#575a61';
  const t = Math.min(1, h / 16); return `rgb(${110 + t * 130},${95 + t * 50},${80 - t * 40})`;
}
const LAND = {
  flat:      { amp: 0,   rim: 0,   ridge: 0 },
  hills:     { amp: 5.5, rim: .9,  ridge: 0 },
  mountains: { amp: 11,  rim: 1.6, ridge: 6 },
};

// Glattes Wertrauschen (reproduzierbar je Strecke)
function makeNoise(seed) {
  const rnd = makeRng(seed), P = new Float32Array(256 * 256);
  for (let i = 0; i < P.length; i++) P[i] = rnd() * 2 - 1;
  const v = (x, z) => P[((x & 255) << 8) | (z & 255)];
  return (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = v(xi, zi), b = v(xi + 1, zi), c = v(xi, zi + 1), d = v(xi + 1, zi + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  };
}

// Natürliches Gelände ohne Straße
export function naturalHeight(track, noise) {
  const L = LAND[track.land] || LAND.flat;
  const strokes = track.terra || [];
  return (x, z) => {
    let h = 0;
    if (L.amp) {
      h += (noise(x / 70, z / 70) * .5 + .5) * L.amp + (noise(x / 28 + 50, z / 28) * .5 + .5) * L.amp * .35;
      if (L.ridge) h += Math.max(0, 1 - Math.abs(noise(x / 55 + 9, z / 55 - 3)) * 3) * L.ridge;
      const e = Math.max(Math.abs(x), Math.abs(z));
      if (e > 105) h += (e - 105) ** 1.6 * .09 * L.rim;
    }
    for (const s of strokes) {
      const [sx, sz, r, a, mode] = s, d2 = (x - sx) ** 2 + (z - sz) ** 2;
      if (d2 > r * r * 4) continue;
      const g = Math.exp(-d2 / (r * r));
      if (mode === 1) h *= 1 - .7 * g;
      else if (mode === 2) h += (WATER_Y - 2.6 - h) * Math.min(1, g * 1.25); // See: auf Seegrund absenken
      else h += a * g;
    }
    return h;
  };
}

// Spatial-Hash der Streckenabschnitte für schnelle Abfragen
export function segmentGrid(path, cell = 10) {
  const n = path.length, grid = new Map();
  for (let i = 0; i < n; i++) {
    const a = path[i], b = path[(i + 1) % n], pad = Math.max(a[2], b[2]) / 2 + 20;
    const x0 = Math.floor((Math.min(a[0], b[0]) - pad) / cell), x1 = Math.floor((Math.max(a[0], b[0]) + pad) / cell);
    const z0 = Math.floor((Math.min(a[1], b[1]) - pad) / cell), z1 = Math.floor((Math.max(a[1], b[1]) + pad) / cell);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 1000 + z; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); }
  }
  return { cell, get: (x, z) => grid.get(Math.floor(x / cell) * 1000 + Math.floor(z / cell)) || [] };
}

// Abstand zu Abschnitt i: liefert {d, t, h, w, o (seitlicher Versatz, + = links), bank}
export function segInfo(path, i, x, z) {
  const n = path.length, a = path[i], b = path[(i + 1) % n];
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t));
  const px = a[0] + dx * t, pz = a[1] + dz * t, l = Math.sqrt(l2);
  const o = ((x - px) * (dz / l) - (z - pz) * (dx / l)); // links positiv (Seitenvektor cos h, -sin h)
  return { d: Math.hypot(x - px, z - pz), t, o, h: a[3] + (b[3] - a[3]) * t, w: a[2] + (b[2] - a[2]) * t, bank: a[4] + (b[4] - a[4]) * t };
}

// Höhengitter mit eingebetteter Straße (Böschung). N = Zellen pro Seite.
export function computeTerrain(track, path, N = 128) {
  const noise = makeNoise(hashCtrl(track.ctrl) ^ 0x5bd1);
  const nat = naturalHeight(track, noise);
  const sg = segmentGrid(path);
  const S = WORLD / N, data = new Float32Array((N + 1) * (N + 1));
  const BL = 16;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = -HALF + i * S, z = -HALF + j * S;
    let h = nat(x, z), bw = 0, bh = 0;
    for (const k of sg.get(x, z)) {
      const s = segInfo(path, k, x, z), core = s.w / 2 + 3.2;
      const w = s.d <= core ? 1 : s.d >= core + BL ? 0 : 1 - smooth((s.d - core) / BL);
      if (w <= 0) continue;
      const oc = Math.max(-s.w / 2 - 1, Math.min(s.w / 2 + 1, s.o)); // Neigung bis zum Rand berücksichtigen
      const rh = s.h - oc * Math.tan(s.bank) - .4;
      if (w > bw + 1e-4 || (Math.abs(w - bw) < 1e-4 && rh < bh)) { bw = w; bh = rh; }
    }
    if (bw > 0) h = h + (bh - h) * bw;
    data[j * (N + 1) + i] = h;
  }
  const at = (x, z) => {
    const fx = Math.max(0, Math.min(N - 1e-6, (x + HALF) / S)), fz = Math.max(0, Math.min(N - 1e-6, (z + HALF) / S));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = N + 1;
    const a = data[j * W + i], b = data[j * W + i + 1], c = data[(j + 1) * W + i], d = data[(j + 1) * W + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return { N, S, data, at, nat, sg };
}
const smooth = t => t * t * (3 - 2 * t);

// Straßenoberfläche: Höhe an (x,z) – bei Brücken die Ebene, die zu yHint passt. null = nicht auf der Straße
export function roadQuery(path, sg) {
  return (x, z, yHint = 1e9) => {
    let best = null, bd = Infinity;
    for (const k of sg.get(x, z)) {
      const s = segInfo(path, k, x, z);
      if (s.d > s.w / 2 + 1.0) continue;
      const y = s.h - s.o * Math.tan(s.bank);
      // passende Ebene: möglichst nah unter dem Kart (etwas Toleranz nach oben)
      const score = yHint === 1e9 ? -y : (y <= yHint + 1.2 ? yHint - y : 1000 + y - yHint);
      if (score < bd) { bd = score; best = { y, s, k }; }
    }
    return best;
  };
}
