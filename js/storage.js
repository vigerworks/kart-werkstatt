// Speichern im Browser + Teilen-Codes
import { DEFAULT_CTRL, LIMIT, ROAD_W, W_MIN, W_MAX, OBJ_TYPES, normalizeTrack } from './track.js';

const KEY = 'kart-tracks';
let tracks = null;

export function loadTracks() {
  if (tracks) return tracks;
  try { tracks = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { tracks = null; }
  if (!Array.isArray(tracks) || !tracks.length) {
    tracks = [{ id: 'std', name: 'Teststrecke', ctrl: DEFAULT_CTRL.map(p => [...p]) }];
  }
  tracks.forEach(normalizeTrack);
  return tracks;
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(tracks)); } catch (e) {}
}

export function getTrack(id) {
  const list = loadTracks();
  return list.find(t => t.id === id) || list[0];
}

export function upsertTrack(t) {
  const list = loadTracks(), i = list.findIndex(x => x.id === t.id);
  const copy = normalizeTrack(JSON.parse(JSON.stringify(t)));
  if (i >= 0) list[i] = copy; else list.push(copy);
  persist();
}

export function deleteTrack(id) {
  const list = loadTracks();
  if (list.length <= 1) return false;
  tracks = list.filter(t => t.id !== id);
  persist();
  return true;
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const b64e = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

export function encodeTrack(t) {
  const o = {
    n: t.name,
    c: t.ctrl.map(p => { const w = Math.round(p[2] ?? ROAD_W), h = Math.round(p[3] || 0), k = (p[4] ? 1 : 0) | (p[5] ? 2 : 0), a = [Math.round(p[0]), Math.round(p[1])]; if (w !== ROAD_W || h || k) a.push(w); if (h || k) a.push(h); if (k) a.push(k); return a; }),
    la: t.land, t: t.terra.map(s => s.map(v => Math.round(v * 10) / 10)),
    o: t.objects.map(b => { const a = [OBJ_TYPES.indexOf(b.t), Math.round(b.x * 10) / 10, Math.round(b.z * 10) / 10]; if (b.t === 'ramp') a.push(b.s); return a; }),
    f: t.forest ? 1 : 0,
    l: t.laps,
  };
  return 'STRECKE-' + b64e(JSON.stringify(o));
}

const lim = v => Math.max(-LIMIT, Math.min(LIMIT, +v));

// Gibt {name, ctrl, objects, forest} zurück oder wirft einen Fehler mit verständlicher Meldung
export function decodeTrack(code) {
  const raw = String(code).trim().replace(/\s+/g, '').replace(/^STRECKE-/i, '');
  let o;
  try { o = JSON.parse(b64d(raw)); } catch (e) { throw new Error('Der Code ist ungültig.'); }
  if (!o || !Array.isArray(o.c) || o.c.length < 4) throw new Error('Der Code enthält keine gültige Strecke.');
  const ctrl = o.c.map(p => {
    if (!Array.isArray(p) || p.length < 2 || !isFinite(p[0]) || !isFinite(p[1])) throw new Error('Der Code enthält fehlerhafte Punkte.');
    return [lim(p[0]), lim(p[1]), Math.max(W_MIN, Math.min(W_MAX, isFinite(p[2]) ? +p[2] : ROAD_W)), isFinite(p[3]) ? +p[3] : 0, (+p[4] || 0) & 1 ? 1 : 0, (+p[4] || 0) & 2 ? 1 : 0];
  });
  const t = { name: String(o.n || 'Geteilte Strecke').slice(0, 40), ctrl };
  if (Array.isArray(o.o)) t.objects = o.o.filter(b => Array.isArray(b) && OBJ_TYPES[b[0]] && isFinite(b[1]) && isFinite(b[2])).slice(0, 400).map(b => ({ t: OBJ_TYPES[b[0]], x: lim(b[1]), z: lim(b[2]), s: +b[3] || 2 }));
  if ('f' in o) t.forest = !!o.f;
  if ('l' in o) t.laps = o.l;
  if (o.la) t.land = o.la;
  if (Array.isArray(o.t)) t.terra = o.t.slice(0, 600);
  return normalizeTrack(t);
}

// Zuletzt benutzte Strecke merken
export function lastTrackId() { try { return localStorage.getItem('kart-last') || ''; } catch (e) { return ''; } }
export function setLastTrackId(id) { try { localStorage.setItem('kart-last', id); } catch (e) {} }

// ---------------- Allgemeine Sammlung (Karts, Fahrer) ----------------
export function collection(key, seed, normalize) {
  let list = null;
  const load = () => {
    if (list) return list;
    try { list = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { list = null; }
    if (!Array.isArray(list) || !list.length) list = seed();
    list = list.map(normalize);
    return list;
  };
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {} };
  return {
    all: load,
    get(id) { const l = load(); return l.find(x => x.id === id) || l.find(x => x.id === this.activeId()) || l[0]; },
    put(item) { const l = load(), c = normalize(JSON.parse(JSON.stringify(item))), i = l.findIndex(x => x.id === c.id); if (i >= 0) l[i] = c; else l.push(c); persist(); },
    del(id) { const l = load(); if (l.length <= 1) return false; list = l.filter(x => x.id !== id); persist(); return true; },
    activeId() { try { return localStorage.getItem(key + '-active') || ''; } catch (e) { return ''; } },
    setActive(id) { try { localStorage.setItem(key + '-active', id); } catch (e) {} },
    active() { return this.get(this.activeId()); },
  };
}

export function encodeObj(prefix, obj) {
  const o = { ...obj }; delete o.id;
  return prefix + '-' + b64e(JSON.stringify(o));
}
export function decodeObj(prefix, code) {
  const raw = String(code).trim().replace(/\s+/g, '').replace(new RegExp('^' + prefix + '-', 'i'), '');
  try { const o = JSON.parse(b64d(raw)); if (o && typeof o === 'object') return o; } catch (e) {}
  throw new Error('Der Code ist ungültig.');
}
