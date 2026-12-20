// Fortschritt: Statistik, Pokale und Freischaltungen (im Browser gespeichert)
import { BODIES, WHEELS, SPOILERS, HATS, TOPS, HEADS, BACKS, EYES } from './parts.js';

export const CUPS = [
  { id: 'bluete', l: 'Blüten-Cup', info: 'Vier breite, freundliche Strecken zum Einstieg' },
  { id: 'donner', l: 'Donner-Cup', info: 'Enger, mit Rampen, Felsen und Hütchen' },
  { id: 'eigen', l: 'Eigener Cup', info: 'Deine eigenen Strecken aus dem Editor (bis zu 4)' },
];
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const TROPHY = { 1: 'Gold', 2: 'Silber', 3: 'Bronze' };

// Was ist gesperrt und wie bekommt man es?
export const UNLOCKS = [
  { k: 'body', v: 'sport', when: 'Gewinne ein Rennen', ok: s => s.wins >= 1 },
  { k: 'wheels', v: 'small', when: 'Fahre 3 Rennen zu Ende', ok: s => s.races >= 3 },
  { k: 'spoiler', v: 'big', when: 'Schließe einen Grand Prix ab', ok: s => Object.keys(s.cups).length >= 1 },
  { k: 'wheels', v: 'monster', when: 'Hole einen Pokal im Blüten-Cup', ok: s => (s.cups.bluete || 9) <= 3 },
  { k: 'hat', v: 'tophat', when: 'Stelle 3 Zeitfahr-Rekorde auf', ok: s => s.records >= 3 },
  { k: 'body', v: 'buggy', when: 'Gewinne 5 Rennen', ok: s => s.wins >= 5 },
  { k: 'hat', v: 'crown', when: 'Gold im Blüten-Cup', ok: s => s.cups.bluete === 1 },
  { k: 'body', v: 'tank', when: 'Gold im Donner-Cup', ok: s => s.cups.donner === 1 },
  { k: 'body', v: 'tub', when: 'Fahre 10 Rennen zu Ende', ok: s => s.races >= 10 },
  { k: 'top', v: 'propeller', when: 'Gewinne 3 Rennen', ok: s => s.wins >= 3 },
  { k: 'wheels', v: 'gear', when: 'Stelle 5 Zeitfahr-Rekorde auf', ok: s => s.records >= 5 },
  { k: 'body', v: 'ufo', when: 'Silber oder besser im Donner-Cup', ok: s => (s.cups.donner || 9) <= 2 },
  { k: 'body', v: 'rocket', when: 'Gewinne 10 Rennen', ok: s => s.wins >= 10 },
  { k: 'head', v: 'robot', when: 'Fahre 6 Rennen zu Ende', ok: s => s.races >= 6 },
  { k: 'head', v: 'alien', when: 'Gewinne 2 Rennen', ok: s => s.wins >= 2 },
  { k: 'eyes', v: 'cyclops', when: 'Schließe zwei verschiedene Grand Prix ab', ok: s => Object.keys(s.cups).length >= 2 },
  { k: 'back', v: 'wings', when: 'Hole einen Pokal im Donner-Cup', ok: s => (s.cups.donner || 9) <= 3 },
  { k: 'back', v: 'jetpack', when: 'Gewinne 7 Rennen', ok: s => s.wins >= 7 },
];
const PART_NAME = { body: ['Karosserie', BODIES], wheels: ['Räder', WHEELS], spoiler: ['Spoiler', SPOILERS], hat: ['Kopfbedeckung', HATS], top: ['Aufsatz', TOPS], head: ['Kopf', HEADS], back: ['Rücken', BACKS], eyes: ['Augen', EYES] };
export const unlockName = u => `${PART_NAME[u.k][0]}: ${PART_NAME[u.k][1][u.v].l}`;

const KEY = 'kart-progress';
let S = null;
export function stats() {
  if (S) return S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  S = Object.assign({ races: 0, wins: 0, records: 0, cups: {}, seen: [] }, S || {});
  return S;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

export function lockInfo(k, v) {
  if (stats().allFree) return null;
  const u = UNLOCKS.find(x => x.k === k && x.v === v);
  return u && !u.ok(stats()) ? u.when : null;
}

// Schalter: alles sofort verfügbar (der echte Fortschritt bleibt erhalten)
export function setAllFree(on) { stats().allFree = !!on; save(); }

// Ereignisse melden; liefert neu freigeschaltete Teile
export function report(ev) {
  const s = stats();
  if (ev.race) { s.races++; if (ev.place === 1) s.wins++; }
  if (ev.record) s.records++;
  if (ev.cup && ev.cup !== 'eigen') { const old = s.cups[ev.cup] || 9; s.cups[ev.cup] = Math.min(old, ev.cupPlace <= 3 ? ev.cupPlace : 4); }
  const fresh = UNLOCKS.filter(u => u.ok(s) && !s.seen.includes(u.k + '.' + u.v));
  fresh.forEach(u => s.seen.push(u.k + '.' + u.v));
  save();
  return fresh;
}
