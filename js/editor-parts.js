// Gemeinsamer Baukasten-Editor für Garage (Kart) und Fahrer
import { STATS } from './parts.js';
import { showPreview, hidePreview } from './preview.js';
import { newId, encodeObj, decodeObj } from './storage.js';
import { openShare, closeShare, shareOpen } from './share.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createPartEditor(cfg) {
  const sec = document.getElementById(cfg.sec), P = cfg.sec;
  const q = id => document.getElementById(P + '-' + id);
  let item = null, delArmed = false, mt = 0, undo = [];

  sec.innerHTML = `
    <div class="tbar">
      <button class="btn" id="${P}-back">Menü</button>
      <select id="${P}-list" aria-label="${cfg.title} auswählen"></select>
      <input id="${P}-name" maxlength="30" aria-label="Name">
      <button class="btn" id="${P}-new">Neu</button>
      <button class="btn" id="${P}-rand">Zufall</button>
      <button class="btn" id="${P}-copy">Kopie</button>
      <button class="btn warn" id="${P}-del">Löschen</button>
      <button class="btn" id="${P}-undo">Rückgängig</button>
      <button class="btn" id="${P}-share">Teilen-Code</button>
      <span class="sp"></span>
      <button class="btn main" id="${P}-test">Probefahrt</button>
    </div>
    <div class="pgrid">
      <div class="opts" id="${P}-opts"></div>
      <div class="pview"><div class="pv" id="${P}-pv"></div><div class="pvhint">Ziehen zum Drehen · Mausrad zum Zoomen</div><div class="pmsg" id="${P}-msg"></div></div>
      <div class="stats"><h3>Fahrwerte</h3><div class="snote" id="${P}-note"></div><div id="${P}-stats"></div><p class="sexp">${cfg.explain}</p></div>
    </div>`;

  // Optionen aufbauen
  q('opts').innerHTML = cfg.schema.map(g => {
    if (g.type === 'color') {
      return `<div class="og"><h4>${g.l}</h4><div class="chips">${g.palette.map(c => `<button class="sw" data-k="${g.k}" data-v="${c}" style="background:${c}" aria-label="Farbe ${c}"></button>`).join('')}
        <label class="cpick" title="Eigene Farbe"><input type="color" data-k="${g.k}" aria-label="${g.l} frei wählen"><span>Eigene</span></label></div></div>`;
    }
    return `<div class="og"><h4>${g.l}</h4><div class="chips">${Object.entries(g.opts).map(([v, o]) => `<button class="chip" data-k="${g.k}" data-v="${v}">${o.l}</button>`).join('')}</div>${g.info ? `<div class="oinfo" id="${P}-info-${g.k}"></div>` : ''}</div>`;
  }).join('');
  q('opts').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const lk = cfg.lockInfo && cfg.lockInfo(b.dataset.k, b.dataset.v);
    if (lk) { msg('Gesperrt – ' + lk); return; }
    set(b.dataset.k, b.dataset.v);
  });
  q('opts').addEventListener('input', e => { if (e.target.type === 'color') set(e.target.dataset.k, e.target.value, true); });
  q('opts').addEventListener('change', e => { if (e.target.type === 'color') { pushUndo(); } });

  function set(k, v, live) {
    if (item[k] === v) return;
    if (!live) pushUndo();
    item[k] = v; save(); refresh();
  }
  function pushUndo() { undo.push(JSON.stringify(item)); if (undo.length > 60) undo.shift(); }

  q('back').addEventListener('click', () => cfg.onBack());
  q('list').addEventListener('change', e => open(e.target.value));
  q('name').addEventListener('input', e => { item.name = e.target.value.slice(0, 30) || cfg.nameNew; save(); fillList(); refreshStats(); });
  q('new').addEventListener('click', () => create({ ...cfg.newItem(), name: cfg.nameNew }));
  q('rand').addEventListener('click', () => {
    pushUndo();
    const r = cfg.randomFn();
    // Gesperrte Teile durch freie ersetzen
    cfg.schema.forEach(g => {
      if (g.type !== 'choice' || !(g.k in r) || !cfg.lockInfo || !cfg.lockInfo(g.k, r[g.k])) return;
      const free = Object.keys(g.opts).filter(v => !cfg.lockInfo(g.k, v));
      r[g.k] = free[Math.floor(Math.random() * free.length)];
    });
    Object.assign(item, r); save(); refresh(); msg('Zufällig neu zusammengebaut.');
  });
  q('copy').addEventListener('click', () => create({ ...item, name: item.name + ' (Kopie)' }));
  q('undo').addEventListener('click', () => { if (!undo.length) { msg('Nichts mehr rückgängig zu machen.'); return; } item = JSON.parse(undo.pop()); save(); refresh(); });
  q('del').addEventListener('click', () => {
    if (!delArmed) { delArmed = true; q('del').textContent = 'Wirklich löschen?'; setTimeout(() => { delArmed = false; q('del').textContent = 'Löschen'; }, 3000); return; }
    if (!cfg.store.del(item.id)) { msg('Der letzte Eintrag kann nicht gelöscht werden.'); return; }
    open(cfg.store.all()[0].id); msg('Gelöscht.');
  });
  q('share').addEventListener('click', () => openShare('Teilen-Code: ' + cfg.title, encodeObj(cfg.prefix, item), code => {
    const o = cfg.normalize(decodeObj(cfg.prefix, code));
    create({ ...o, name: o.name });
    msg('„' + o.name + '“ geladen.');
  }));
  q('test').addEventListener('click', () => cfg.onTest());
  addEventListener('keydown', e => {
    if (sec.hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Escape') { if (shareOpen()) closeShare(); else cfg.onBack(); }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); q('undo').click(); }
  });

  function create(o) {
    const it = cfg.normalize({ ...o, id: newId() });
    cfg.store.put(it); open(it.id);
  }
  function save() { cfg.store.put(item); cfg.store.setActive(item.id); }
  function fillList() {
    q('list').innerHTML = '';
    cfg.store.all().forEach(x => { const o = document.createElement('option'); o.value = x.id; o.textContent = x.name; o.selected = x.id === item.id; q('list').appendChild(o); });
  }
  function open(id) {
    item = JSON.parse(JSON.stringify(cfg.store.get(id)));
    cfg.store.setActive(item.id);
    undo = []; delArmed = false; q('del').textContent = 'Löschen';
    q('name').value = item.name;
    fillList(); refresh();
  }
  function refresh() {
    sec.querySelectorAll('[data-k]').forEach(b => {
      if (b.tagName === 'BUTTON') {
        b.classList.toggle('on', item[b.dataset.k] === b.dataset.v);
        const lk = b.classList.contains('chip') && cfg.lockInfo ? cfg.lockInfo(b.dataset.k, b.dataset.v) : null;
        b.classList.toggle('lock', !!lk); b.title = lk ? 'Gesperrt – ' + lk : '';
      }
      else if (b.type === 'color') b.value = item[b.dataset.k];
    });
    cfg.schema.forEach(g => { if (g.info) q('info-' + g.k).textContent = g.info(item[g.k]); });
    showPreview(q('pv'), cfg.build(item), cfg.focus);
    refreshStats();
  }
  function refreshStats() {
    const { stats, note } = cfg.statsFor(item);
    q('note').textContent = note;
    q('stats').innerHTML = STATS.map(([k, l]) => `<div class="srow"><span>${l}</span><div class="sbar"><i style="width:${stats[k] * 10}%"></i></div><b>${stats[k]}</b></div>`).join('');
  }
  function msg(t) { q('msg').textContent = t; clearTimeout(mt); mt = setTimeout(() => { q('msg').textContent = ''; }, 3000); }

  return {
    open() { open(cfg.store.activeId()); },
    hide() { hidePreview(); },
  };
}

// Kurzbeschreibung der Wert-Änderungen eines Teils, z. B. "Tempo +2 · Beschleunigung −1"
export function modText(m) {
  const names = Object.fromEntries(STATS);
  const parts = Object.entries(m).map(([k, v]) => `${names[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
  return parts.length ? parts.join(' · ') : 'ausgewogen, keine Änderung';
}
export { esc };
