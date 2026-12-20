// Teile für Kart und Fahrer + Fahrwerte (wie bei Mario Kart 8: Werte ergeben sich aus den Teilen)

// Jeder Wert verändert die Grundwerte (alle starten bei 5, Bereich 1–10)
export const STATS = [
  ['speed', 'Tempo'], ['accel', 'Beschleunigung'], ['handling', 'Lenkung'],
  ['grip', 'Grip'], ['drift', 'Mini-Turbo'], ['weight', 'Gewicht'],
];

export const BODIES = {
  std:   { l: 'Standard',   m: {} },
  sport: { l: 'Sportler',   m: { speed: 2, accel: -1, handling: 1, grip: -1 } },
  buggy: { l: 'Buggy',      m: { speed: -1, accel: 2, handling: 1, grip: 1, drift: 1, weight: -1 } },
  tank:  { l: 'Panzer-Kart', m: { speed: 1, accel: -2, handling: -2, grip: 1, weight: 3 } },
  tub:   { l: 'Badewanne', m: { speed: -1, handling: -1, grip: -2, drift: 2, weight: 2 } },
  hotdog: { l: 'Hotdog', m: { speed: 1, accel: 1, handling: -1 } },
  ufo:   { l: 'Ufo', m: { accel: 1, handling: 2, grip: -1, drift: 1, weight: -2 } },
  cart:  { l: 'Einkaufswagen', m: { speed: -2, accel: 3, handling: 1, weight: -1 } },
  rocket: { l: 'Raketenschlitten', m: { speed: 3, accel: -2, handling: -2, drift: 1 } },
};
export const WHEELS = {
  normal:  { l: 'Normal',          r: .42, w: .42, m: {} },
  small:   { l: 'Klein und flink', r: .3,  w: .32, m: { accel: 2, handling: 1, speed: -1, grip: -1, drift: 1 } },
  monster: { l: 'Monsterreifen',   r: .62, w: .58, m: { grip: 2, accel: -1, handling: -1, weight: 1 } },
  donut:   { l: 'Donuts',          r: .44, w: .36, m: { accel: 1, grip: 1, speed: -1, drift: 1 } },
  gear:    { l: 'Zahnräder',       r: .46, w: .3,  m: { grip: 2, speed: 1, accel: -2 } },
  wood:    { l: 'Holzräder',       r: .45, w: .34, m: { weight: 1, handling: 1, grip: -1 } },
};
export const TOPS = {
  none: { l: 'Kein Aufsatz' }, fin: { l: 'Haifischflosse' }, propeller: { l: 'Propeller' }, horns: { l: 'Teufelshörner' },
  antenna: { l: 'Wackelantenne' }, flowers: { l: 'Blumenkasten' }, party: { l: 'Partyhut' },
};
export const SPOILERS = {
  none:  { l: 'Kein Spoiler',   m: { accel: 1, grip: -1 } },
  small: { l: 'Flügel',         m: { grip: 1 } },
  big:   { l: 'Großer Flügel',  m: { speed: 1, grip: 1, accel: -1 } },
};
export const SIZES = {
  s: { l: 'Klein',  scale: .85, m: { accel: 1, handling: 1, speed: -1, weight: -2 } },
  m: { l: 'Mittel', scale: 1,   m: {} },
  l: { l: 'Groß',   scale: 1.17, m: { speed: 1, accel: -1, handling: -1, weight: 2 } },
};
export const HEADS = { round: { l: 'Rund' }, square: { l: 'Eckig' }, oval: { l: 'Lang' }, robot: { l: 'Roboter' }, alien: { l: 'Alien' }, pumpkin: { l: 'Kürbis' }, fishbowl: { l: 'Fischglas-Helm' } };
export const HATS = { helmet: { l: 'Helm' }, cap: { l: 'Kappe' }, crown: { l: 'Krone' }, tophat: { l: 'Zylinder' }, hair: { l: 'Haare' }, none: { l: 'Nichts' } };
export const EARS = { none: { l: 'Keine' }, cat: { l: 'Katzenohren' }, bunny: { l: 'Hasenohren' }, bear: { l: 'Bärenohren' }, elf: { l: 'Elfenohren' }, horns: { l: 'Hörner' }, antennas: { l: 'Fühler' } };
export const BACKS = { none: { l: 'Nichts' }, wings: { l: 'Flügel' }, cape: { l: 'Umhang' }, jetpack: { l: 'Jetpack' }, shell: { l: 'Schildkrötenpanzer' } };
export const EYES = { big: { l: 'Groß' }, dot: { l: 'Punkte' }, happy: { l: 'Fröhlich' }, sleepy: { l: 'Müde' }, angry: { l: 'Wütend' }, cyclops: { l: 'Zyklop' }, three: { l: 'Drei Augen' }, shades: { l: 'Sonnenbrille' } };
export const MOUTHS = { smile: { l: 'Lächeln' }, grin: { l: 'Grinsen' }, o: { l: 'Staunen' }, flat: { l: 'Cool' }, beak: { l: 'Schnabel' }, fangs: { l: 'Vampirzähne' }, mustache: { l: 'Schnurrbart' } };

export const KART_COLORS = ['#e23b2e', '#ff8a00', '#ffd23a', '#2fbf4a', '#1fb5c9', '#2f6fe0', '#8a4fff', '#e04f8f', '#f2f2f2', '#24262b'];
export const SKIN = ['#f6d5b8', '#f1c39a', '#d9a273', '#c68a5e', '#8d5a3b', '#5c3a26', '#8fd16a', '#7fc8ff', '#c9a6ff'];
export const SUIT = ['#2f6fe0', '#e23b2e', '#2fbf4a', '#ffd23a', '#e04f8f', '#8a4fff', '#ff8a00', '#24262b', '#f2f2f2'];

export const KART_DEFAULTS = [
  { id: 'k1', name: 'Blitz', body: 'std', wheels: 'normal', spoiler: 'small', c1: '#e23b2e', c2: '#24262b' },
  { id: 'k2', name: 'Sandfloh', body: 'buggy', wheels: 'monster', spoiler: 'none', c1: '#ffd23a', c2: '#2f6fe0' },
];
export const DRIVER_DEFAULTS = [
  { id: 'd1', name: 'Max', size: 'm', head: 'round', hat: 'helmet', eyes: 'big', mouth: 'smile', skin: '#f1c39a', suit: '#2f6fe0', hc: '#ffd23a' },
  { id: 'd2', name: 'Kira', size: 's', head: 'oval', hat: 'cap', eyes: 'happy', mouth: 'grin', skin: '#c68a5e', suit: '#e04f8f', hc: '#2fbf4a' },
];

const isColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const pick = (v, obj, def) => (v in obj ? v : def);

export function normalizeKart(k) {
  return {
    id: String(k.id || ''), name: String(k.name || 'Mein Kart').slice(0, 30),
    body: pick(k.body, BODIES, 'std'), wheels: pick(k.wheels, WHEELS, 'normal'), spoiler: pick(k.spoiler, SPOILERS, 'small'), top: pick(k.top, TOPS, 'none'),
    c1: isColor(k.c1) ? k.c1 : '#e23b2e', c2: isColor(k.c2) ? k.c2 : '#24262b',
  };
}
export function normalizeDriver(d) {
  return {
    id: String(d.id || ''), name: String(d.name || 'Fahrer').slice(0, 30),
    size: pick(d.size, SIZES, 'm'), head: pick(d.head, HEADS, 'round'), hat: pick(d.hat, HATS, 'helmet'),
    eyes: pick(d.eyes, EYES, 'big'), mouth: pick(d.mouth, MOUTHS, 'smile'), ears: pick(d.ears, EARS, 'none'), back: pick(d.back, BACKS, 'none'),
    skin: isColor(d.skin) ? d.skin : '#f1c39a', suit: isColor(d.suit) ? d.suit : '#2f6fe0', hc: isColor(d.hc) ? d.hc : '#ffd23a',
  };
}

export function calcStats(k, d) {
  const s = {};
  STATS.forEach(([key]) => { s[key] = 5; });
  [BODIES[k.body].m, WHEELS[k.wheels].m, SPOILERS[k.spoiler].m, SIZES[d.size].m].forEach(m => {
    for (const key in m) s[key] += m[key];
  });
  for (const key in s) s[key] = Math.max(1, Math.min(10, s[key]));
  return s;
}

// Werte 1–10 in Fahrphysik übersetzen (5 = bisheriges Standard-Fahrgefühl)
export function physics(s) {
  return {
    maxSpeed: 24 + s.speed * 1.3,
    accel: 8 + s.accel * 1.7,
    steer: 1.3 + s.handling * 0.16,
    grip: 3 + s.grip * 0.8,
    charge: 0.7 + s.drift * 0.06,
    offroad: 0.4 + s.grip * 0.02,
    bump: 0.45 + s.weight * 0.035,   // wie viel Tempo nach einem Aufprall bleibt
  };
}

export function randomKart(rnd = Math.random) {
  const r = o => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; };
  const c = () => KART_COLORS[Math.floor(rnd() * KART_COLORS.length)];
  return { body: r(BODIES), wheels: r(WHEELS), spoiler: r(SPOILERS), top: rnd() < .5 ? 'none' : r(TOPS), c1: c(), c2: c() };
}
export function randomDriver(rnd = Math.random) {
  const r = o => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; };
  const c = a => a[Math.floor(rnd() * a.length)];
  return { size: r(SIZES), head: r(HEADS), hat: r(HATS), eyes: r(EYES), mouth: r(MOUTHS), ears: rnd() < .5 ? 'none' : r(EARS), back: rnd() < .5 ? 'none' : r(BACKS), skin: c(SKIN), suit: c(SUIT), hc: c(KART_COLORS) };
}
