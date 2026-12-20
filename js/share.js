// Gemeinsamer Teilen-Dialog: Code kopieren oder fremden Code laden
const $ = id => document.getElementById(id);
let onLoad = null, t = 0;

function msg(text) { $('md-msg').textContent = text; clearTimeout(t); t = setTimeout(() => { $('md-msg').textContent = ''; }, 3500); }

export function initShare() {
  $('md-close').addEventListener('click', closeShare);
  $('md-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('md-code').value); msg('Code kopiert.'); }
    catch (e) { $('md-code').select(); msg('Kopieren nicht erlaubt – Code ist markiert, bitte mit Strg+C kopieren.'); }
  });
  $('md-load').addEventListener('click', () => {
    try { onLoad($('md-code').value); closeShare(); } catch (e) { msg(e.message); }
  });
  $('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeShare(); });
}

export function openShare(title, code, loadFn) {
  $('md-title').textContent = title;
  $('md-code').value = code;
  $('md-msg').textContent = '';
  onLoad = loadFn;
  $('modal').hidden = false;
  $('md-code').focus(); $('md-code').select();
}
export function closeShare() { $('modal').hidden = true; }
export const shareOpen = () => !$('modal').hidden;
