// Streckendaten: aus Kontrollpunkten [x, z, breite] wird eine geschlossene Kurve (Catmull-Rom),
// daraus Bodentextur, Straßenmaske, Startposition und Objekte.
export const WORLD = 300, HALF = 150, ROAD_W = 16, SEG = 24, LIMIT = 135;
export const W_MIN = 10, W_MAX = 28, H_MIN = -6, H_MAX = 24;
export const LANDS = { flat: 'flach', hills: 'hügelig', mountains: 'bergig' };

// Objektarten: Kurzcode für Teilen-Codes, Kollisionsradius (0 = keine Kollision)
export const OBJ_TYPES = ['boost', 'item', 'tree', 'cone', 'rock', 'ramp', 'tramp', 'portal', 'ice', 'mud', 'spin', 'hammer', 'coin'];
export const OBJ = {
  boost: { name: 'Boost-Feld', r: 0 },
  item:  { name: 'Item-Box', r: 0 },
  tree:  { name: 'Baum', r: 0.9 },
  cone:  { name: 'Hütchen', r: 0.45 },
  rock:  { name: 'Felsen', r: 1.6 },
  ramp:  { name: 'Rampe', r: 0 },
  tramp: { name: 'Trampolin', r: 0 },
  portal: { name: 'Portal', r: 0 },
  ice:   { name: 'Eisfläche', r: 0 },
  mud:   { name: 'Schlamm', r: 0 },
  spin:  { name: 'Drehkreisel', r: 0 },
  hammer: { name: 'Pendelhammer', r: 0 },
  coin:  { name: 'Münze', r: 0 },
};
// Rampengrößen: Breite, Länge, Höhe (Meter)
export const RAMP = {
  1: { l: 'Klein', W: 6, L: 4, H: 0.8 },
  2: { l: 'Mittel', W: 7, L: 5.5, H: 1.6 },
  3: { l: 'Groß', W: 8, L: 7, H: 2.6 },
};

export const DEFAULT_CTRL = [[-110,-20],[-95,-90],[0,-112],[90,-98],[122,-35],[85,18],[35,2],[5,40],[50,88],[5,122],[-80,108],[-122,50]];

const wOf = p => (p[2] ?? ROAD_W);
const angD = (a, b) => ((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

export function buildPath(ctrl) {
  const out = [], n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    const w1 = wOf(p1), w2 = wOf(p2), b1 = p1[4] || 0, b2 = p2[4] || 0;
    const H = [p0, p1, p2, p3].map(p => p[3] || 0);
    for (let j = 0; j < SEG; j++) {
      const t = j / SEG, t2 = t * t, t3 = t2 * t, sm = 3 * t2 - 2 * t3;
      const f = c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      const h = 0.5 * (2 * H[1] + (-H[0] + H[2]) * t + (2 * H[0] - 5 * H[1] + 4 * H[2] - H[3]) * t2 + (-H[0] + 3 * H[1] - 3 * H[2] + H[3]) * t3);
      out.push([f(0), f(1), w1 + (w2 - w1) * sm, h, b1 + (b2 - b1) * sm, p1[5] ? 1 : 0]);
    }
  }
  // Steilkurven: Neigungswinkel aus der Krümmung (nach innen geneigt), nur wo eingeschaltet
  const m = out.length, hd = i => { const a = out[(i + m) % m], b = out[(i + 1 + m) % m]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  const raw = out.map((p, i) => {
    const a = out[(i - 3 + m) % m], b = out[(i + 3) % m], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return Math.max(-.42, Math.min(.42, angD(hd(i + 2), hd(i - 3)) / d * 16)) * p[4];
  });
  out.forEach((p, i) => { let s = 0; for (let k = -3; k <= 3; k++) s += raw[(i + k + m) % m]; p[4] = s / 7; });
  return out;
}

export function makeRng(seed) {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function hashCtrl(ctrl) {
  let h = 7;
  for (const p of ctrl) h = (h * 31 + Math.round(p[0]) * 7 + Math.round(p[1]) * 13) >>> 0;
  return h;
}

// Straße abschnittsweise zeichnen (damit die Breite variieren kann)
function strokeSegments(ctx, path, scale, extra, dash, band = null) {
  const n = path.length;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = path[i], b = path[(i + 1) % n];
    if (band !== null && Math.round(a[3] / 3) !== band) { acc += Math.hypot(b[0] - a[0], b[1] - a[1]); continue; }
    ctx.lineWidth = (a[2] + extra) * scale;
    if (dash) ctx.lineDashOffset = acc * scale;
    ctx.beginPath();
    ctx.moveTo((a[0] + HALF) * scale, (a[1] + HALF) * scale);
    ctx.lineTo((b[0] + HALF) * scale, (b[1] + HALF) * scale);
    ctx.stroke();
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  ctx.lineDashOffset = 0;
}

function strokeCenter(ctx, path, scale) {
  ctx.beginPath();
  path.forEach((p, i) => { const x = (p[0] + HALF) * scale, y = (p[1] + HALF) * scale; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath(); ctx.stroke();
}

// Zeichnet Wiese + Straße. Koordinatenursprung = Ecke (-HALF,-HALF) der Welt.
export function drawTrack(ctx, path, scale, detail, rnd = Math.random, bg = true, colorFn = null) {
  const S = WORLD * scale, toPx = v => (v + HALF) * scale;
  ctx.fillStyle = '#5fae4a';
  if (bg) ctx.fillRect(0, 0, S, S);
  if (detail) {
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = rnd() < .5 ? 'rgba(40,110,40,.25)' : 'rgba(150,205,95,.22)';
      const r = 2 + rnd() * 7;
      ctx.fillRect(rnd() * S, rnd() * S, r, r);
    }
  }
  ctx.lineJoin = ctx.lineCap = 'round';
  // in Höhenbändern zeichnen, damit Brücken über der unteren Straße liegen
  const bands = [...new Set(path.map(p => Math.round(p[3] / 3)))].sort((a, b) => a - b);
  for (const bd of bands) {
    const B = bands.length > 1 ? bd : null;
    if (B !== null) { ctx.strokeStyle = 'rgba(0,0,0,.35)'; strokeSegments(ctx, path, scale, 3.5, false, B); }
    ctx.strokeStyle = '#ffffff'; strokeSegments(ctx, path, scale, 1.8, false, B);
    ctx.lineCap = 'butt'; ctx.setLineDash([2.2 * scale, 2.2 * scale]); ctx.strokeStyle = '#d8312b'; strokeSegments(ctx, path, scale, 1.8, true, B); ctx.setLineDash([]); ctx.lineCap = 'round';
    if (colorFn) { const n = path.length; ctx.lineWidth = 1; for (let i = 0; i < n; i++) { const a = path[i], b = path[(i + 1) % n]; if (B !== null && Math.round(a[3] / 3) !== B) continue; ctx.lineWidth = a[2] * scale; ctx.strokeStyle = colorFn(a[3]); ctx.beginPath(); ctx.moveTo((a[0] + HALF) * scale, (a[1] + HALF) * scale); ctx.lineTo((b[0] + HALF) * scale, (b[1] + HALF) * scale); ctx.stroke(); } }
    else { ctx.strokeStyle = '#575a61'; strokeSegments(ctx, path, scale, 0, false, B); }
  }
  if (detail) {
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)';
      const p = path[Math.floor(rnd() * path.length)];
      ctx.fillRect(toPx(p[0] + (rnd() - .5) * p[2] * .9), toPx(p[1] + (rnd() - .5) * p[2] * .9), 3, 3);
    }
  }
  ctx.lineWidth = Math.max(1, 0.35 * scale); ctx.setLineDash([3 * scale, 4 * scale]);
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; strokeCenter(ctx, path, scale); ctx.setLineDash([]);
  // Startlinie (Schachbrett) über die ganze Straßenbreite
  const s0 = path[0], s1 = path[2], ang = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
  const cells = Math.round(s0[2]);
  ctx.save(); ctx.translate(toPx(s0[0]), toPx(s0[1])); ctx.rotate(ang);
  for (let a = 0; a < 3; a++) for (let b = 0; b < cells; b++) {
    ctx.fillStyle = (a + b) % 2 ? '#111' : '#fff';
    ctx.fillRect((-1.5 + a) * scale, (-cells / 2 + b) * scale, scale + .5, scale + .5);
  }
  ctx.restore();
}

// Maske: ist (x,z) auf der Straße?
export function buildMask(path) {
  const M = 512, mk = M / WORLD;
  const c = document.createElement('canvas'); c.width = c.height = M;
  const m = c.getContext('2d');
  m.fillStyle = '#000'; m.fillRect(0, 0, M, M);
  m.strokeStyle = '#fff'; m.lineJoin = m.lineCap = 'round';
  strokeSegments(m, path, mk, 1.8, false);
  const data = m.getImageData(0, 0, M, M).data;
  return (x, z) => {
    const px = Math.floor((x + HALF) * mk), py = Math.floor((z + HALF) * mk);
    if (px < 0 || py < 0 || px >= M || py >= M) return false;
    return data[(py * M + px) * 4] > 127;
  };
}

// Ab diesem Höhenunterschied wird eine Kreuzung zur Brücke
export const BRIDGE_DH = 5;

export function trackLength(path) {
  let l = 0;
  for (let i = 0; i < path.length; i++) {
    const a = path[i], b = path[(i + 1) % path.length];
    l += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return l;
}

// Grobe Prüfung, ob sich die Straße mit sich selbst überschneidet
export function overlaps(path) {
  const n = path.length, gap = 14;
  for (let i = 0; i < n; i += 2) for (let j = i + gap; j < n; j += 2) {
    if (n - j + i < gap) continue;
    const dx = path[i][0] - path[j][0], dz = path[i][1] - path[j][1], lim = (path[i][2] + path[j][2]) / 2 * 0.95;
    if (dx * dx + dz * dz < lim * lim && Math.abs(path[i][3] - path[j][3]) < BRIDGE_DH) return true;
  }
  return false;
}

// Erste Stelle, an der sich die Strecke auf gleicher Höhe kreuzt: [i, j] (Proben-Indizes) oder null
export function findCrossing(path) {
  const n = path.length, gap = 14;
  for (let i = 0; i < n; i += 2) for (let j = i + gap; j < n; j += 2) {
    if (n - j + i < gap) continue;
    const dx = path[i][0] - path[j][0], dz = path[i][1] - path[j][1], lim = (path[i][2] + path[j][2]) / 2 * 0.95;
    if (dx * dx + dz * dz < lim * lim && Math.abs(path[i][3] - path[j][3]) < BRIDGE_DH) return [i, j];
  }
  return null;
}

// Nächster Punkt der Mittellinie: Index, Abstand und Fahrtrichtung dort
export function nearestOnPath(path, x, z) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < path.length; i++) { const d = (path[i][0] - x) ** 2 + (path[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } }
  const a = path[best], b = path[(best + 1) % path.length];
  return { i: best, d: Math.sqrt(bd), w: a[2], h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

// Start ein Stück vor der Startlinie, Blick Richtung Linie
export function startInfo(path) {
  const a = path[path.length - 4], b = path[0];
  return { x: a[0], z: a[1], y: a[3], h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

// Reihe von Item-Boxen quer zur Straße an Pfad-Index i
export function itemRow(path, i) {
  const a = path[i], b = path[(i + 1) % path.length];
  let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
  const step = Math.min(4.5, a[2] / 4);
  return [-1, 0, 1].map(k => ({ t: 'item', x: Math.round((a[0] - tz * step * k) * 10) / 10, z: Math.round((a[1] + tx * step * k) * 10) / 10 }));
}

export function defaultObjects(ctrl) {
  const path = buildPath(ctrl), n = path.length, objs = [];
  [0.2, 0.46, 0.74].forEach(f => { const p = path[Math.floor(f * n)]; objs.push({ t: 'boost', x: Math.round(p[0]), z: Math.round(p[1]) }); });
  objs.push(...itemRow(path, Math.floor(0.33 * n)), ...itemRow(path, Math.floor(0.86 * n)));
  return objs;
}

// Ältere Strecken auf das aktuelle Format bringen
export function normalizeTrack(t) {
  t.ctrl = t.ctrl.map(p => [p[0], p[1], Math.max(W_MIN, Math.min(W_MAX, p[2] ?? ROAD_W)), Math.max(H_MIN, Math.min(H_MAX, Math.round(+p[3] || 0))), p[4] ? 1 : 0, p[5] ? 1 : 0]);
  if (!LANDS[t.land]) t.land = 'flat';
  if (!Array.isArray(t.terra)) t.terra = [];
  t.terra = t.terra.filter(s => Array.isArray(s) && s.length >= 5 && s.every(isFinite)).slice(-600);
  if (!Array.isArray(t.objects)) t.objects = defaultObjects(t.ctrl);
  t.objects = t.objects.filter(o => OBJ[o.t]);
  t.objects.forEach(o => { if (o.t === 'ramp') o.s = RAMP[o.s] ? +o.s : 2; else delete o.s; });
  if (typeof t.forest !== 'boolean') t.forest = true;
  t.laps = Math.max(1, Math.min(5, Math.round(+t.laps || 3)));
  return t;
}

export function randomCtrl(rnd = Math.random) {
  const n = 8 + Math.floor(rnd() * 5), pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rnd() - .5) * 0.35;
    const r = 55 + rnd() * 70;
    pts.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), ROAD_W, Math.round(Math.max(0, Math.sin(a * 2 + rnd() * 6) * 6)), 0]);
  }
  return pts;
}

export function ovalCtrl() {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push([Math.round(Math.cos(a) * 100), Math.round(Math.sin(a) * 70), ROAD_W]);
  }
  return pts;
}
