// Handy/Tablet: Touch-Tasten, Lenken durch Neigen, Vibration, Vollbild und Querformat
const $ = id => document.getElementById(id);

export const TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
if (TOUCH) document.documentElement.classList.add('touch');

const SET = { tilt: false, vibe: true };
try { Object.assign(SET, JSON.parse(localStorage.getItem('kart-touch') || '{}')); } catch (e) {}
const saveSet = () => { try { localStorage.setItem('kart-touch', JSON.stringify(SET)); } catch (e) {} };
export const touchSettings = SET;
export function setTouchSetting(k, v) { SET[k] = v; saveSet(); if (k === 'tilt' && v) askTilt(); }

// ---------- Vibration ----------
export function vibrate(p) { if (TOUCH && SET.vibe && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }

// ---------- Neigen ----------
let tiltRaw = null;
function onTilt(e) {
  if (e.beta == null) return;
  const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  // Im Querformat steuert die Längsneigung (beta) links/rechts
  let v = ang === 90 ? -e.beta : ang === -90 || ang === 270 ? e.beta : -e.gamma;
  tiltRaw = v;
}
async function askTilt() {
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) {}
  addEventListener('deviceorientation', onTilt);
}
if (SET.tilt) askTilt();
// -1 … 1 oder null (wenn Neigen aus ist)
export function tiltSteer() {
  if (!TOUCH || !SET.tilt || tiltRaw === null) return null;
  const v = tiltRaw / 22; // ca. 22° = voller Einschlag
  return Math.abs(v) < .08 ? 0 : Math.max(-1, Math.min(1, v));
}

// ---------- Vollbild + Querformat ----------
export async function goFullscreen() {
  if (!TOUCH) return;
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {}
  try { await screen.orientation.lock('landscape'); } catch (e) {}
}

// ---------- Touch-Tasten ----------
// keys: das Tasten-Objekt des Spiels; extra: { item(), pause() }
export function initTouch(keys, extra) {
  if (!TOUCH) return;
  const bind = (id, codes) => {
    const el = $(id); if (!el) return;
    const on = e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); codes.forEach(c => { keys[c] = true; }); el.classList.add('down'); vibrate(8); };
    const off = e => { e.preventDefault(); codes.forEach(c => { keys[c] = false; }); el.classList.remove('down'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', e => e.preventDefault());
  };
  bind('tc-l', ['ArrowLeft']);
  bind('tc-r', ['ArrowRight']);
  bind('tc-gas', ['ArrowUp']);
  bind('tc-brake', ['ArrowDown']);
  bind('tc-drift', ['Space']);
  $('islot').addEventListener('pointerdown', e => { e.preventDefault(); extra.item(); });
  $('tc-pause').addEventListener('click', () => extra.pause());
  // Kein Scrollen/Zoomen beim Fahren
  $('game').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}
