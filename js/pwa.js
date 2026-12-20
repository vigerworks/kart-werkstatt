// App-Funktionen: Offline-Betrieb, Installieren, Update-Hinweis, Spielstand sichern/laden
const $ = id => document.getElementById(id);

// ---------- Service Worker (offline spielen + Updates) ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      const offer = w => {
        $('update').hidden = false;
        $('update-btn').onclick = () => w.postMessage('skipWaiting');
      };
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
      });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
      // Beim Start und danach stündlich nach Updates schauen
      setInterval(() => reg.update().catch(() => {}), 3600 * 1000);
    } catch (e) { /* ohne Service Worker läuft das Spiel trotzdem */ }
  });
}

// ---------- Als App installieren ----------
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('m-install').hidden = false; });
addEventListener('appinstalled', () => { $('m-install').hidden = true; deferred = null; });
$('m-install').addEventListener('click', async () => {
  if (!deferred) return;
  deferred.prompt();
  await deferred.userChoice.catch(() => {});
  deferred = null; $('m-install').hidden = true;
});

// ---------- Spielstand sichern / laden ----------
const keys = () => Object.keys(localStorage).filter(k => k.startsWith('kart'));
function note(t) { $('save-msg').textContent = t; clearTimeout(note.t); note.t = setTimeout(() => { $('save-msg').textContent = ''; }, 5000); }

$('m-export').addEventListener('click', () => {
  const data = { app: 'kart-werkstatt', version: 1, saved: new Date().toISOString(), data: {} };
  keys().forEach(k => { data.data[k] = localStorage.getItem(k); });
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kart-werkstatt-spielstand-' + new Date().toLocaleDateString('de-DE').replace(/\./g, '-') + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  note('Spielstand gespeichert (Downloads-Ordner).');
});

let pending = null;
$('m-import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!o || o.app !== 'kart-werkstatt' || typeof o.data !== 'object') throw new Error();
    pending = o;
    $('import-q').hidden = false;
    $('import-when').textContent = o.saved ? new Date(o.saved).toLocaleString('de-DE') : 'unbekannt';
  } catch (er) { note('Diese Datei ist kein Kart-Werkstatt-Spielstand.'); }
});
$('import-yes').addEventListener('click', () => {
  if (!pending) return;
  keys().forEach(k => localStorage.removeItem(k));
  for (const [k, v] of Object.entries(pending.data)) if (k.startsWith('kart') && typeof v === 'string') localStorage.setItem(k, v);
  location.reload();
});
$('import-no').addEventListener('click', () => { pending = null; $('import-q').hidden = true; });
