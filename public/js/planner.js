/* Plan-Editor (Beta): Site-Plan & Truss-Builder pro Projekt */
(() => {
  'use strict';
  const { LIB, MAP, DEFS } = window.PL;
  // Lautsprecher kommen aus der Beschallung (eine Quelle). Alte Planer-Lautsprecher bleiben nur als Bestand und lassen sich übernehmen.
  const LEG_MAP = { pa: { m: 'ig5tr' }, pa2: { m: 'ig2tr' }, array: { m: 'ig5tr' }, side: { m: 'ig4tr' }, column: { m: 'ig2tr' }, delay: { m: 'ig3tr' }, wedge: { m: 'dm12' }, sub: { m: 'sub918' }, sub2: { m: 'sub918', n: 2 } };
  Object.keys(LEG_MAP).forEach(id => { if (MAP[id]) MAP[id].inv = true; }); // nicht mehr in der Bibliothek anbieten
  let spkSel = null; // gewählter Lautsprecher aus der Beschallung
  let acx = null; // Beschallungsdaten des Plans (Lautsprecherliste)
  async function loadAcx() { try { const r = await api.get('/api/plans/' + PLAN_ID + '/acoustics'); acx = (r && r.data && (r.data.spk || (r.data.rf && r.data.rf.dev && r.data.rf.dev.length))) ? r.data : null; if (acx && !acx.spk) acx.spk = []; } catch (e) { acx = null; } }
  const acxSvg = () => { if (!acx || !window.AC || !visible('ton') || !acxOn()) return ''; return acx.spk.map(s => { const m = AC.byId(s.m); if (!m) { const q = AC.stackPos(s, acx.spk); return `<g class="acx" data-spk="${s.id}" style="cursor:grab"><rect x="${r2(q[0] - .3)}" y="${r2(q[1] - .3)}" width=".6" height=".6" fill="#fff" stroke="#c00" stroke-width=".05" stroke-dasharray=".12 .08"/><text x="${r2(q[0])}" y="${r2(q[1] + .1)}" font-size=".3" text-anchor="middle" fill="#c00" font-weight="700">?</text></g>`; } const p = AC.stackPos(s, acx.spk), d3 = m.dim.split('×').map(parseFloat), dd = Math.max(.2, d3[2] / 1000) / 2 + .25; return `<g class="acx" data-spk="${s.id}" style="cursor:grab">${spkSel === s.id ? `<rect class="selbox" x="${r2(p[0] - Math.max(.3, d3[0] / 2000) - .12)}" y="${r2(p[1] - Math.max(.3, d3[2] / 2000) - .12)}" width="${r2(Math.max(.6, d3[0] / 1000) + .24)}" height="${r2(Math.max(.6, d3[2] / 1000) + .24)}"/>` : ''}${AC.symbolSvg(s, m, [p[0], p[1]])}<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="${r2(Math.max(.3, Math.max(d3[0] / 1000, d3[2] / 1000) / 2))}" fill="transparent"/>${data.settings.acxLabels === false ? '' : `<text x="${r2(p[0])}" y="${r2(p[1] + dd + .3)}" font-size="0.3" text-anchor="middle" fill="#111" font-family="Helvetica,Arial,sans-serif" font-weight="700">${esc(m.name)}${(s.n || 1) > 1 ? ' ×' + s.n : ''}</text>`}</g>`; }).join(''); };
  // Funkstrecken, Antennen und Access Points der Funkplanung (Beschallung) als Symbole; vom Planer gesetzte Access Points sind eigene Objekte
  // Kamera-Simulation: Sichtkegel (Bildwinkel aus Sensorformat und Brennweite), bei Schwenk der überstrichene Bereich
  const camSvg = forPlot => {
    const cs = window.PL && PL.camsim; if (!cs || forPlot || !data.objects.some(o => o.cmm || o.cf)) return '';
    return data.objects.filter(o => (o.cmm || o.cf) && o.cfv !== false && onFl(o) && visible(layerOf(o)) && cs.isCam(o, MAP[o.lib])).map(o => {
      const sp = cs.spec(o), D = Math.max(4, Math.min(30, 1.2 * sp.f / 4)), a = (+o.cpa || 0), h = sp.h / 2, r0 = (o.r || 0), P = (r, d) => [o.x + Math.sin(r * Math.PI / 180) * d, o.y - Math.cos(r * Math.PI / 180) * d].map(r2).join(','), sel1 = sel.has(o.id);
      const wedge = (r1, r2_, op) => `<polygon points="${o.x},${o.y} ${P(r1, D)} ${P((r1 + r2_) / 2, D / Math.cos(Math.min(80, (r2_ - r1) / 2) * Math.PI / 180))} ${P(r2_, D)}" fill="#2563eb" fill-opacity="${op}" stroke="#2563eb" stroke-opacity=".5" stroke-width=".02" stroke-dasharray=".12 .08"/>`;
      return `<g class="camfov" pointer-events="none">${a ? wedge(r0 - a - h, r0 + a + h, sel1 ? .08 : .05) : ''}${wedge(r0 - h, r0 + h, sel1 ? .2 : .12)}</g>`;
    }).join('');
  };
  const rfSvg = () => {
    if (!acx || !acx.rf || !acx.rf.dev || !acxOn()) return '';
    return acx.rf.dev.filter(d => !d.pl).map(d => { const m = (acx.rf.models || []).find(q => q.id === d.m); if (!m) return ''; const lib = m.k === 'mic' ? 'wlrack' : m.k === 'rx' ? 'ant' : 'ap', L = MAP[lib]; if (!L || !visible(m.k === 'ap' ? 'netzwerk' : 'ton')) return '';
      return `<g class="acx" data-rfd="${d.id}" style="cursor:grab" transform="translate(${r2(d.x)} ${r2(d.y)})">${L.draw(L.w, L.h)}${data.settings.acxLabels === false ? '' : `<text class="ptext" y="${r2(L.h / 2 + .3)}" font-size="0.25" text-anchor="middle">${esc(d.name + (m.k === 'mic' ? ' ×' + (d.n || 1) : ''))}</text>`}</g>`; }).join('');
  };
  if (PL.net) PL.net.apModels = () => (acx && acx.rf && acx.rf.models ? acx.rf.models.filter(m => m.k === 'ap').map(m => m.name) : null);
  function legacyCount() { const f0 = data.floors[0].id; return data.objects.filter(o => LEG_MAP[o.lib] && (o.fl || f0) === f0).length; }
  // Lautsprecher, die im Plan gesetzt (oder eingefügt) werden, wandern automatisch in die Beschallung
  let accBusy = false;
  async function autoToAcx() { if (accBusy || !legacyCount()) return; accBusy = true; try { await migrateLegacy(); } catch (e) { /* bleibt als Bestand */ } finally { accBusy = false; } }
  async function migrateLegacy() {
    const f0 = data.floors[0].id, legacy = data.objects.filter(o => LEG_MAP[o.lib] && (o.fl || f0) === f0); if (!legacy.length) return;
    const cur = (await api.get('/api/plans/' + PLAN_ID + '/acoustics')).data || {}; const base = Object.assign({ spk: [], aud: [], vars: [], prices: {}, budget: 0, set: {}, hall: {}, tgt: {}, perm: {} }, cur);
    base.spk = (base.spk || []).concat(legacy.map(o => ({ id: uid(), m: LEG_MAP[o.lib].m, x: r2(o.x), y: r2(o.y), r: o.r || 0, n: LEG_MAP[o.lib].n || 1 })));
    await api.put('/api/plans/' + PLAN_ID + '/acoustics', { data: base }); acx = base;
    data.objects = data.objects.filter(o => !legacy.includes(o)); commit(); refresh(); showToast(legacy.length + ' Lautsprecher in die Beschallung übernommen. Modelle in der Beschallung prüfen.', 'success', 5000);
  }
  function syncMigrateBtn() { const bt = $('#pl-acx-mig'), n = legacyCount(); if (!n) { if (bt) bt.remove(); return; } if (bt) { bt.textContent = 'Lautsprecher übernehmen (' + n + ')'; return; } const ab = $('#pl-acoustic'); if (!ab) return; const b = document.createElement('button'); b.id = 'pl-acx-mig'; b.className = 'btn btn-secondary btn-sm'; b.title = 'Alte Planer-Lautsprecher in die Beschallung übernehmen'; b.textContent = 'Lautsprecher übernehmen (' + n + ')'; b.addEventListener('click', migrateLegacy); ab.parentNode.insertBefore(b, ab); } const trussSvg = window.PL.h.truss, { R, C, L, P } = window.PL.h;
  const $ = s => document.querySelector(s);
  const PLAN_ID = new URLSearchParams(location.search).get('id');
  const NS = 'http://www.w3.org/2000/svg';
  const uid = () => Math.random().toString(36).slice(2, 10);
  const r2 = n => Math.round(n * 100) / 100;
  const fmtM = n => (Math.round(n * 10) / 10).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m';

  const LAYERS = [
    { id: 'hintergrund', name: 'Plan-Grundlage (Import)', color: '#94a3b8' }, { id: 'gelaende', name: 'Gelände & Halle', color: '#34d399' }, { id: 'raeume', name: 'Räume', color: '#3b82f6' }, { id: 'buehne', name: 'Bühne', color: '#a78bfa' },
    { id: 'ton', name: 'Ton', color: '#60a5fa' }, { id: 'licht', name: 'Licht', color: '#fbbf24' },
    { id: 'netzwerk', name: 'Netzwerk', color: '#22c55e' }, { id: 'video', name: 'Video', color: '#f472b6' }, { id: 'strom', name: 'Strom', color: '#f87171' },
    { id: 'bestuhlung', name: 'Bestuhlung', color: '#0ea5e9' }, { id: 'bubbles', name: 'Beschriftungs-Bubbles', color: '#fb923c' }, { id: 'fluchtweg', name: 'Fluchtwege & Sperrzonen', color: '#ef4444' }, { id: 'beschr', name: 'Beschriftungen & Text', color: '#c084fc' }, { id: 'notiz', name: 'Maße & Marker', color: '#9ca3af' }];
  const LAYER_BY = Object.fromEntries(LAYERS.map(l => [l.id, l]));
  const CABLES = { dmx: { n: 'DMX', c: '#a855f7', layer: 'licht' }, strom: { n: 'Strom', c: '#e5352b', layer: 'strom' }, audio: { n: 'Audio', c: '#2f7bf5', layer: 'ton' }, netz: { n: 'Netzwerk', c: '#16a34a', layer: 'netzwerk' }, video: { n: 'Video', c: '#f08a00', layer: 'video' } };

  let plan = null, data = null, rev = 0;
  let sel = new Set(), tool = 'select', drag = null, temp = null, cursor = { x: 0, y: 0 };
  let wallForm = 'poly', wallType = 'wall'; // Werkzeug-Einstellung, wird nicht im Plan gespeichert
  let hist = [], histPos = -1, clip = null, tab = 'obj', dirty = false, saveTimer = null, blocked = false;
  let v3 = false, vw = 'top', vsaved = {}, showAll = false, base = '', peers = [], myColor = '#888', cid = uid() + uid().slice(0, 4), syncTimer = 0, lastPeerSig = '';
  let itemsAll = [], projectItemIds = new Set(), groups = [];
  const svg = $('#pl-svg'), world = $('#pl-world'), stage = $('#pl-stage');

  // Text nie auf dem Kopf: Winkel zwischen 90 und 270 Grad werden um 180 Grad gedreht
  const upright = r => { const n = ((r % 360) + 360) % 360; return n > 90 && n <= 270 ? r + 180 : r; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Chromium rechnet Text mit Mini-Schriftgrössen (<1) falsch -> Text x100 und per scale(.01) zurück
  function fixText(h) {
    return h.replace(/<text\b([^>]*)>/g, (m, a) => {
      const f = a.match(/font-size="([\d.]+)"/); if (!f || +f[1] >= 3) return m;
      const num = (n) => { const r = a.match(new RegExp('\\b' + n + '="(-?[\\d.]+)"')); return r ? +r[1] : null; };
      const x = num('x'), y = num('y'), tr = (a.match(/transform="([^"]*)"/) || [])[1] || '';
      let b = a.replace(/font-size="[\d.]+"/, `font-size="${+f[1] * 100}"`).replace(/\btransform="[^"]*"/, '').replace(/\bx="-?[\d.]+"/, '').replace(/\by="-?[\d.]+"/, '');
      const dy = a.match(/\bdy="(-?[\d.]+)"/);
      return `<text${b} ${x !== null ? `x="${x * 100}" ` : ''}${y !== null ? `y="${y * 100}" ` : ''}transform="${(x !== null || y !== null ? '' : '')}${tr ? tr + ' ' : ''}scale(.01)">`;
    });
  }
  const fs = (base, px) => (window._plot ? base * 1.45 : Math.max(base, px / data.view.z));
  // Kabelbeschriftung: auf dem Bildschirm immer 9 bis 13 px (nicht mit dem Zoom wachsend), im Plot wie bisher
  const cfs = () => (window._plot ? 0.18 * 1.45 : Math.min(13, Math.max(9, 0.18 * data.view.z)) / data.view.z);
  const isTruss = () => plan && plan.kind === 'truss';
  const FREE = () => data.settings.freeMove === true; // „Ganz freies Bewegen“: nirgends einrasten
  const step = () => (data.settings.snap && !FREE() ? (+data.settings.gridStep > 0 ? +data.settings.gridStep : (isTruss() ? 0.25 : 0.1)) : 0);
  const snapV = (v, force) => { const s = force != null ? force : step(); return s ? Math.round(v / s) * s : v; };
  const cstep = () => (data.settings.snap && !FREE() ? (data.settings.cableStep != null ? +data.settings.cableStep : 0.05) : 0);
  const onFl = o => (o.fl || data.floors[0].id) === data.floor;
  // Beschallung (Lautsprecher, Funk) gehört zu einem Stockwerk: gespeichert in acoustics.fl, ohne Angabe das erste. Vorher galt immer das erste Stockwerk,
  // auf anderen Stockwerken war die Beschallung im 2D unsichtbar.
  const acxFl = () => (acx && acx.fl && data.floors.some(f => f.id === acx.fl)) ? acx.fl : data.floors[0].id;
  const acxOn = () => acxFl() === data.floor;
  function acxHint() {
    let el = document.getElementById('pl-acxfl'); const has = acx && ((acx.spk && acx.spk.length) || (acx.rf && acx.rf.dev && acx.rf.dev.length));
    if (!has || acxOn() || data.floors.length < 2) { if (el) el.remove(); return; }
    const f = data.floors.find(x => x.id === acxFl());
    if (!el) { el = document.createElement('div'); el.id = 'pl-acxfl'; el.className = 'pl-acxfl'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:60;display:flex;gap:8px;align-items:center;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px 10px 8px 14px;box-shadow:0 8px 24px rgba(0,0,0,.18);font-size:13px'; document.body.appendChild(el); }
    el.innerHTML = `<span>Die Beschallung liegt auf „${esc((f && f.name) || 'Stockwerk 1')}“.</span><button type="button" class="btn btn-secondary btn-sm" data-mv>Auf dieses Stockwerk legen</button><button type="button" class="btn btn-ghost btn-sm" data-x aria-label="Hinweis schließen">×</button>`;
    el.querySelector('[data-x]').onclick = () => el.remove();
    el.querySelector('[data-mv]').onclick = async () => { try { const cur = (await api.get('/api/plans/' + PLAN_ID + '/acoustics')).data || {}; cur.fl = data.floor; await api.put('/api/plans/' + PLAN_ID + '/acoustics', { data: cur }); acx.fl = data.floor; el.remove(); refresh(); showToast('Beschallung liegt jetzt auf diesem Stockwerk', 'success', 1800); } catch (e) { showToast(e.message, 'error'); } };
  }
  const UMB = { b: { n: 'Bestand', c: '#6b7280' }, n: { n: 'Neu', c: '#dc2626' }, a: { n: 'Abbruch', c: '#d4a900' } };
  const stOf = o => o.st || 'b';
  const cLayer = c => (c.layer && LAYER_BY[c.layer]) ? c.layer : (CABLES[c.type] || CABLES.dmx).layer;
  const layerOf = o => (MAP[o.lib] && (MAP[o.lib].text && (!o.layer || o.layer === 'notiz') ? 'beschr' : (o.layer || (o.lib === 'room' ? 'raeume' : MAP[o.lib].layer)))) || 'notiz';
  const visible = id => !(data.layers[id] && data.layers[id].v === false);
  const locked = id => !!(data.layers[id] && data.layers[id].l);

  // ───────── Laden / Speichern ─────────
  async function load() {
    document.getElementById('pl-defs').innerHTML = DEFS + gridDefs;
    try { plan = await api.get('/api/plans/' + PLAN_ID); } catch (e) { stage.innerHTML = `<div class="empty-state" style="padding:60px">Plan nicht gefunden.</div>`; return; }
    rev = plan.rev; data = plan.data || {};
    data.objects = data.objects || []; data.cables = data.cables || []; data.dims = data.dims || []; data.links = data.links || {}; data.layers = data.layers || {};
    data.settings = Object.assign({ snap: true, grid: true, reserve: 10, cable: 'dmx', wallT: 0.24, roofH: 8, trussH: 5 }, data.settings || {}); applySty();
    data.invDefs = data.invDefs || {}; regInvDefs(data.invDefs);
    if (!Array.isArray(data.floors) || !data.floors.length) data.floors = [{ id: 'f0', name: 'Erdgeschoss' }];
    if (!data.floors.some(f => f.id === data.floor)) data.floor = data.floors[0].id;
    data.bg = data.bg || [];
    [data.objects, data.cables, data.dims, data.bg].forEach(a => a.forEach(o => { if (!o.fl) o.fl = data.floors[0].id; }));
    await loadAcx(); syncMigrateBtn(); acxHint(); if (!window.PLVIEW) setTimeout(autoToAcx, 400); if (innerWidth <= 1000) setTimeout(fit, 50);
    // Änderungen in der Beschallung wirken hier, sobald der Planer wieder im Vordergrund ist
    window.addEventListener('focus', async () => { const old = JSON.stringify(acx); await loadAcx(); if (JSON.stringify(acx) !== old) { render(); acxHint(); } syncMigrateBtn(); });
    const r = stage.getBoundingClientRect();
    data.view = data.view || { x: r.width * 0.25, y: r.height * 0.25, z: isTruss() ? 70 : 30 };
    $('#pl-name').value = plan.name; document.title = plan.name + ' – TechWaWi';
    $('#pl-back').href = '/project-detail.html?id=' + plan.project_id; $('#pl-back').textContent = '‹ ' + plan.project_name;
    WorkNav.mount($('#wn'), { pid: PLAN_ID, projectId: plan.project_id, projectName: plan.project_name, name: plan.name, sp: data.sp || '', here: isTruss() ? 'truss' : 'plan', beforeLeave: async () => { if (dirty) await save(); } });
    if (data.sp) { $('#pl-back').href = '/planner.html?id=' + encodeURIComponent(data.sp); $('#pl-back').textContent = '‹ Site-Plan'; }
    hist = [snapshot()]; histPos = 0; base = snapshot();
    buildLib(); buildTools(); renderFloors(); render(); renderPanel(); loadItems(); startCollab();
  }
  const snapshot = () => JSON.stringify({ objects: data.objects, cables: data.cables, dims: data.dims, bg: data.bg || [] });
  // Funk-Geräte im Plan (Funkstrecken-Rack, Case mit Funkmikros, Antenne, Access Point) für die Funkplanung markieren: die Beschallung übernimmt sie automatisch
  const RF_WL = /funk|wireless|mikroport|qlx|ulx|slx|axient|\bew[ -]?(d|dx|\d)|sennheiser|\bxsw|\bem ?\d|\bsk ?\d|\bskm|\bsks|\bsm ?\d{3}\b.*(g\d|funk)|shure sl|handsender|taschensender|bodypack|digital 6000|\bd ?6000|speechline|funkstrecke/i, RF_RX = /empf|receiver|rx\b|qlxd4|ulxd4|slxd4|\bek\b|\bem ?\d|ew[ -]?\w*.*\bek\b|ew[ -]?d?x? ?em/i;
  function rfTag() {
    const before = JSON.stringify(data.objects.map(o => [o.rfk, o.rfn, o.rfm]));
    data.objects.forEach(o => { const l = MAP[o.lib]; if (!l) return; let k = null, n = 0, hint = null;
      if (o.lib === 'ap' || o.lib === 'apDesk') k = 'ap'; else if (o.lib === 'ant') k = 'rx'; else if (o.lib === 'wlrack') { k = 'mic'; n = Math.max(1, +o.rfn || 1); }
      else if (l.isCase && Array.isArray(l.contents) && l.contents.length) { const w = l.contents.filter(x => RF_WL.test(x)); if (w.length) { k = 'mic'; const rx = w.filter(x => RF_RX.test(x)).length; n = Math.max(1, rx || w.length); if (o.rfn) n = +o.rfn; hint = w[0]; } }
      if (k) { o.rfk = k; if (k === 'mic') o.rfn = n; if (hint) o.rfm = hint; else delete o.rfm; } else { delete o.rfk; delete o.rfm; if (o.rfn != null && !(o.lib === 'wlrack')) delete o.rfn; } });
    return before !== JSON.stringify(data.objects.map(o => [o.rfk, o.rfn, o.rfm]));
  }
  // Am Träger montierte Geräte behalten ihre eingestellte Richtung: die Richtung relativ zum Träger (dr) folgt immer der aktuellen Drehung
  function keepDir() { data.objects.forEach(c => { if (!c.on) return; const p = objById(c.on); if (!p || !(p.lib === 'pipe' || (MAP[p.lib] && MAP[p.lib].tw))) return; const d = ((((c.r || 0) - (p.r || 0)) % 360) + 540) % 360 - 180; c.dr = Math.round(d * 100) / 100; }); }
  function commit() { keepDir(); rfTag(); [data.objects, data.cables, data.dims, data.bg || []].forEach(a => a.forEach(o => { if (!o.fl) o.fl = data.floor; })); const s = snapshot(); if (hist[histPos] === s) return; hist = hist.slice(0, histPos + 1); hist.push(s); if (hist.length > 120) hist.shift(); histPos = hist.length - 1; markDirty(); if (!accBusy && PLAN_ID && data.floors && data.objects.some(o => LEG_MAP[o.lib])) setTimeout(autoToAcx, 0); }
  function restore(i) { histPos = i; const s = JSON.parse(hist[i]); data.objects = s.objects; data.cables = s.cables; data.dims = s.dims; data.bg = s.bg || []; sel = new Set([...sel].filter(id => findAny(id))); markDirty(); refresh(); }
  const undo = () => { if (histPos > 0) restore(histPos - 1); };
  const redo = () => { if (histPos < hist.length - 1) restore(histPos + 1); };
  function markDirty() { if (blocked || window.PLVIEW) return; dirty = true; setSave('Ungespeichert …'); clearTimeout(saveTimer); saveTimer = setTimeout(save, peers.length ? 350 : 1200); }
  function setSave(t, err) { const e = $('#pl-save'); e.textContent = t; e.classList.toggle('err', !!err); }
  async function save(opts) {
    if (!dirty || blocked || window.PLVIEW) return; clearTimeout(saveTimer); dirty = false; setSave('Speichert …');
    const body = JSON.stringify({ rev, name: $('#pl-name').value, data });
    try {
      if (opts && opts.keepalive) { fetch('/api/plans/' + PLAN_ID, { method: 'PUT', keepalive: true, headers: Object.assign({ 'Content-Type': 'application/json' }, getAuthHeader()), body }); return; }
      const r = await api.put('/api/plans/' + PLAN_ID, JSON.parse(body)); rev = r.rev; base = snapshot(); setSave(peers.length ? 'Gespeichert · live' : 'Gespeichert');
    } catch (e) {
      if (/woanders|zwischenzeitlich/.test(e.message || '')) { dirty = true; await pull(true); if (dirty) save(); }
      else { dirty = true; setSave('Speichern fehlgeschlagen', true); saveTimer = setTimeout(save, 5000); }
    }
  }

  // ───────── Live-Zusammenarbeit (Beta) ─────────
  // Gleichzeitige Änderungen werden pro Objekt (id) per Drei-Wege-Vergleich zusammengeführt:
  // was ich seit dem letzten Abgleich geändert habe, gewinnt; alles andere kommt von den anderen.
  const COLL = ['objects', 'cables', 'dims', 'bg'];
  function mergeData(b, l, r) {
    const out = {};
    COLL.forEach(k => {
      const bm = new Map((b[k] || []).map(o => [o.id, JSON.stringify(o)])), lm = new Map((l[k] || []).map(o => [o.id, o])), rm = new Map((r[k] || []).map(o => [o.id, o]));
      const ids = [...new Set([...rm.keys(), ...lm.keys()])], res = [];
      ids.forEach(id => {
        const lo = lm.get(id), ro = rm.get(id), bj = bm.get(id);
        const lchg = (lo ? JSON.stringify(lo) : null) !== (bj != null ? bj : null);
        const pick = lchg ? lo : ro; if (pick) res.push(pick);
      });
      out[k] = res;
    });
    return out;
  }
  async function pull(force) {
    let remote; try { remote = await api.get('/api/plans/' + PLAN_ID); } catch (e) { return; }
    if (remote.rev === rev && !force) return;
    const rd = remote.data || {}, bd = base ? JSON.parse(base) : { objects: [], cables: [], dims: [], bg: [] };
    const local = { objects: data.objects, cables: data.cables, dims: data.dims, bg: data.bg || [] };
    const merged = dirty ? mergeData(bd, local, rd) : { objects: rd.objects || [], cables: rd.cables || [], dims: rd.dims || [], bg: rd.bg || [] };
    if (rd.invDefs) { data.invDefs = Object.assign({}, rd.invDefs, data.invDefs || {}); regInvDefs(data.invDefs); }
    data.objects = merged.objects; data.cables = merged.cables; data.dims = merged.dims; data.bg = merged.bg;
    if (!dirty) { data.links = rd.links || data.links; if (Array.isArray(rd.floors) && rd.floors.length) { data.floors = rd.floors; if (!data.floors.some(f => f.id === data.floor)) data.floor = data.floors[0].id; renderFloors(); } }
    rev = remote.rev; base = JSON.stringify({ objects: rd.objects || [], cables: rd.cables || [], dims: rd.dims || [], bg: rd.bg || [] });
    sel = new Set([...sel].filter(id => findAny(id)));
    const sn = snapshot(); hist = [sn]; histPos = 0;
    dirty = sn !== base; if (!dirty) setSave('Aktualisiert');
    await loadAcx(); refresh(); syncMigrateBtn();
    if (dirty) markDirty(); // eigene, noch nicht gespeicherte Änderungen nach dem Zusammenführen speichern
  }
  // Mauszeiger der anderen: Stream (~30 Updates/s) statt nur alle 0,7 s
  let curSend = 0, curBusy = false, curN = 0, curTimer = null, curLast = '', streamCtl = null;
  function sendCursor() {
    curTimer = null; if (!peers.length || blocked || document.visibilityState === 'hidden') return;
    const k = cursor.x.toFixed(3) + ',' + cursor.y.toFixed(3) + ',' + cursorOn; if (k === curLast) return; curLast = k; curSend = Date.now();
    if (curBusy) { curLast = ''; return queueCursor(); }
    curBusy = true; curN++;
    fetch('/api/plans/' + PLAN_ID + '/cursor', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, getAuthHeader()), body: JSON.stringify({ cid, n: curN, x: cursor.x, y: cursor.y, on: cursorOn }) }).catch(() => { }).finally(() => { curBusy = false; });
  }
  function queueCursor() { if (curTimer) return; curTimer = setTimeout(sendCursor, Math.max(0, 33 - (Date.now() - curSend))); }
  function movePeer(m) {
    const p = peers.find(q => q.id === m.c); if (!p) return; p.x = m.x; p.y = m.y; p.on = m.on; p.st = Date.now();
    const el = $('#pl-peers') && $('#pl-peers').querySelector(`[data-pid="${CSS.escape(m.c)}"]`), v = data.view;
    if (el) { el.style.transform = `translate(${p.x * v.z + v.x}px,${p.y * v.z + v.y}px)`; el.style.display = p.on ? '' : 'none'; } else renderPeers();
  }
  async function openStream() {
    if (streamCtl) return; streamCtl = new AbortController();
    try {
      const r = await fetch('/api/plans/' + PLAN_ID + '/stream?cid=' + encodeURIComponent(cid), { headers: getAuthHeader(), signal: streamCtl.signal });
      if (!r.ok || !r.body) throw new Error('stream');
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) { const part = buf.slice(0, i); buf = buf.slice(i + 2); if (part.startsWith('data: ')) { try { movePeer(JSON.parse(part.slice(6))); } catch (e) { } } } }
    } catch (e) { }
    streamCtl = null; if (!window.__plLeaving) setTimeout(openStream, 1500);
  }
  window.addEventListener('beforeunload', () => { window.__plLeaving = 1; try { streamCtl && streamCtl.abort(); } catch (e) { } });
  function startCollab() {
    openStream();
    const tick = async () => {
      if (document.visibilityState === 'hidden' || blocked) return;
      try {
        const r = await api.post('/api/plans/' + PLAN_ID + '/sync', { cid, p: { x: cursor.x, y: cursor.y, sel: [...sel], tool, floor: data.floor || '', on: cursorOn && !window.PLVIEW } });
        myColor = r.color; { const now = Date.now(), old = new Map(peers.map(q => [q.id, q])); peers = r.peers.map(q => { const o = old.get(q.id); if (o && o.st && now - o.st < 1500) { q.x = o.x; q.y = o.y; q.on = o.on; q.st = o.st; } return q; }); } renderPeers();
        if (r.rev !== rev && !dirty && !drag) await pull();
      } catch (e) {}
    };
    syncTimer = setInterval(tick, 700); tick();
    window.addEventListener('beforeunload', () => { try { navigator.sendBeacon && fetch('/api/plans/' + PLAN_ID + '/sync', { method: 'POST', keepalive: true, headers: Object.assign({ 'Content-Type': 'application/json' }, getAuthHeader()), body: JSON.stringify({ cid, leave: true }) }); } catch (e) {} });
  }
  let cursorOn = false;
  function renderPeers() {
    const el = $('#pl-peers'); if (!el) return;
    const v = data.view, here = peers.filter(p => !p.floor || p.floor === (data.floor || ''));
    const key = here.map(p => p.id + '|' + p.name + '|' + p.color).join(';');
    if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = here.map(p => `<div class="pl-peer" data-pid="${esc(p.id)}" style="transition:transform 45ms linear;--c:${p.color}"><svg width="16" height="20" viewBox="0 0 16 20"><path d="M1 1l13 7-6 2-3 8z" fill="${p.color}" stroke="#fff" stroke-width="1.2"/></svg><span>${esc(p.name)}</span></div>`).join(''); }
    here.forEach(p => { const e = el.querySelector(`[data-pid="${CSS.escape(p.id)}"]`); if (!e) return; e.style.transform = `translate(${p.x * v.z + v.x}px,${p.y * v.z + v.y}px)`; e.style.display = p.on ? '' : 'none'; });
    const who = $('#pl-who'); if (who) who.innerHTML = peers.map(p => `<i style="background:${p.color}" title="${esc(p.name)}${p.floor !== (data.floor || '') ? ' (anderes Stockwerk)' : ''}">${esc((p.name || '?').slice(0, 1).toUpperCase())}</i>`).join('');
    const sig = JSON.stringify(peers.map(p => [p.id, p.sel])); if (sig !== lastPeerSig) { lastPeerSig = sig; render(); }
  }
  svg.addEventListener('pointerenter', () => { cursorOn = true; queueCursor(); }); svg.addEventListener('pointerleave', () => { cursorOn = false; queueCursor(); });
  window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save({ keepalive: true }); });
  { let _lt = 0; const rl = () => { if (document.visibilityState !== 'hidden' && Date.now() - _lt > 3000) { _lt = Date.now(); loadItems(); } }; window.addEventListener('focus', rl); document.addEventListener('visibilitychange', rl); }
  window.addEventListener('beforeunload', () => { if (dirty) save({ keepalive: true }); });

  // ───────── Geometrie ─────────
  const rad = d => d * Math.PI / 180;
  const rot = (x, y, d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [x * c - y * s, x * s + y * c]; };
  const toLocal = (o, p) => rot(p[0] - o.x, p[1] - o.y, -(o.r || 0));
  const corners = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => { const [a, b] = rot(sx * o.w / 2, sy * o.h / 2, o.r || 0); return [o.x + a, o.y + b]; });
  const findAny = id => data.objects.find(o => o.id === id) || data.cables.find(c => c.id === id) || data.dims.find(d => d.id === id) || (data.bg || []).find(b => b.id === id);
  // Lautsprecher aus der Beschallung als Kabelziel: Ersatzobjekt aus den Beschallungsdaten (Position, Größe, Drehung)
  const acObj = id => { if (!acx || !acx.spk || !window.AC || !/^ac:/.test(String(id))) return null; const s = acx.spk.find(q => 'ac:' + q.id === id), m = s && AC.byId(s.m); if (!m) return null;
    const p = AC.stackPos(s, acx.spk), d3 = m.dim.split('×').map(parseFloat), n = Math.max(1, s.n || 1), lib = m.t === 'mon' ? 'wedge' : MAP['spk_' + m.id] ? 'spk_' + m.id : m.t === 'mon' ? 'wedge' : 'spkStand';
    return { id, lib: MAP['spk_' + m.id] || m.t === 'mon' ? lib : 'wedge', x: p[0], y: p[1], w: Math.max(.15, d3[0] / 1000) * n, h: Math.max(.15, (d3[2] || 400) / 1000), r: s.r || 0, name: m.name, fl: data.floors[0].id, acx: 1, spkBack: m.t !== 'mon' }; };
  const objById = id => data.objects.find(o => o.id === id) || (typeof id === 'string' && id.charAt(0) === 'a' && id.charAt(1) === 'c' && id.charAt(2) === ':' ? acObj(id) : null);
  function cablePts(c) {
    const p = c.pts.map(a => a.slice());
    const a = c.a && objById(c.a), b = c.b && objById(c.b);
    if (a) { p[0] = [a.x, a.y]; } if (b) { p[p.length - 1] = [b.x, b.y]; }
    return p;
  }
  const polyLen = pts => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
  // Hoch/runter-Stellen am Kabel: Pfeil mit Meterzahl; selVs = gewählte Stelle (Tasten + / − ändern sie)
  let selVs = null, vsPick = null;
  // Beim Rauszoomen: nahe beieinander liegende Hoch/Runter-Symbole (auch verschiedener Kabel) werden zu einem Symbol mit Anzahl und Summe
  let vsGrp = new Map();
  function vsCluster() {
    vsGrp = new Map(); const th = 26 / data.view.z, all = [];
    data.cables.forEach(c => { if (!onFl(c) || !visible(cLayer(c)) || sel.has(c.id)) return; (c.vs || []).forEach((v, i) => all.push({ k: c.id + ':' + i, x: v.x, y: v.y, m: v.m })); });
    const used = new Set();
    all.forEach(v => { if (used.has(v.k)) return; const mem = all.filter(w => !used.has(w.k) && Math.hypot(w.x - v.x, w.y - v.y) < th); if (mem.length < 2) return; mem.forEach(w => used.add(w.k)); vsGrp.set(v.k, { n: mem.length, up: mem.filter(w => w.m > 0).reduce((a, w) => a + w.m, 0), dn: mem.filter(w => w.m < 0).reduce((a, w) => a - w.m, 0) }); mem.forEach(w => { if (w.k !== v.k) vsGrp.set(w.k, 'hide'); }); });
  }
  function vsSvg(list, t, selIdx, hit) {
    const z = window._plot ? fs(0.2, 11) : Math.min(15, Math.max(11, 0.2 * data.view.z)) / data.view.z, sw = z * .14;
    return list.map((v, i) => { const up = v.m > 0, on = i === selIdx, g = !window._plot && v._k && vsGrp.get(v._k);
      if (g === 'hide') return '';
      if (g) return `<g class="cvert" pointer-events="none" transform="translate(${v.x} ${v.y})"><circle r="${z * 1.05}" fill="#fff" stroke="${t.c}" stroke-width="${z * .2}"/><text x="0" y="0" font-size="${z * .85}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#111">${g.n}×</text><text class="clabel" x="${z * 1.35}" y="0" font-size="${z * .8}" dominant-baseline="central" fill="${t.c}">${g.up ? '↑ ' + r2(g.up) + ' m' : ''}${g.up && g.dn ? ' · ' : ''}${g.dn ? '↓ ' + r2(g.dn) + ' m' : ''}</text></g>`;
      return `<g class="cvert" ${hit ? `data-vs="${i}" style="cursor:grab"` : 'pointer-events="none"'} transform="translate(${v.x} ${v.y})"><circle r="${z * (on ? 1.05 : .78)}" fill="${on ? '#fff7d6' : '#fff'}" stroke="${on ? '#111' : t.c}" stroke-width="${z * (on ? .2 : .13)}"/><path d="${up ? `M0 ${z * .45} L0 ${-z * .45} M${-z * .28} ${-z * .15} L0 ${-z * .45} L${z * .28} ${-z * .15}` : `M0 ${-z * .45} L0 ${z * .45} M${-z * .28} ${z * .15} L0 ${z * .45} L${z * .28} ${z * .15}`}" fill="none" stroke="#111" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/><text class="clabel" x="${z * 1.15}" y="0" font-size="${z * .8}" dominant-baseline="central" fill="${t.c}">${up ? '↑ ' : '↓ '}${Math.abs(v.m)} m</text></g>`; }).join('');
  }
  const vertSum = c => (c.vs || []).reduce((a, v) => a + Math.abs(v.m), 0);
  const TABLE_H = { table: .75, tableR: .75, tableS: 1.1, beerset: .78, bar: 1.05 };
  // Untergrund eines Geräts: Tisch, auf dessen Platte es steht (Mitte in der Tischfläche)
  const supportOf = o => { if (!o || TABLE_H[o.lib]) return null; const inR = (t, x, y) => { const a = (t.r || 0) * Math.PI / 180, dx = x - t.x, dy = y - t.y; return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= t.w / 2 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= t.h / 2; }; return data.objects.find(t => TABLE_H[t.lib] && onFl(t) && inR(t, o.x, o.y)) || null; };
  // Länge = gezeichneter Weg (mit Anschluss am Geräterand) + Hoch/Runter-Stellen + Weg vom Tisch auf den Boden (wenn die Enden nicht auf demselben Tisch stehen)
  const tableDrop = c => { const A = c.a && objById(c.a), B = c.b && objById(c.b), sa = supportOf(A), sb = supportOf(B); if (sa === sb) return 0; return (sa ? TABLE_H[sa.lib] : 0) + (sb ? TABLE_H[sb.lib] : 0); };
  const cableLen = c => (polyLen(laneMap.get(c.id) || cablePts(c)) + vertSum(c) + tableDrop(c)) * (1 + (c.reserve != null ? c.reserve : data.settings.reserve) / 100);
  function nearOnCable(c, p) { const pts = cablePts(c); let best = null; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), x = a[0] + t * dx, y = a[1] + t * dy, d = Math.hypot(p[0] - x, p[1] - y); if (!best || d < best.d) best = { x: r2(x), y: r2(y), d }; } return best || { x: p[0], y: p[1], d: 0 }; }
  function addVert(c, dm) { const pts = cablePts(c), n = nearOnCable(c, cursor ? [cursor.x, cursor.y] : midPoint(pts)); c.vs = c.vs || []; const ex = c.vs.find(v => Math.hypot(v.x - n.x, v.y - n.y) < 0.5); if (ex) { ex.m += dm; if (!ex.m) c.vs = c.vs.filter(v => v !== ex); } else c.vs.push({ x: n.x, y: n.y, m: dm }); if (!c.vs.length) delete c.vs; commit(); refresh(); }
  // Kabel: Steckertyp, empfohlene Lagerlänge, Entzerrung dicht nebeneinander liegender Strecken
  const CB = () => window.PL.cab;
  const cabPick = c => CB().pick(c, cableLen(c), data.settings);
  let laneMap = new Map();
  const cableDrawPts = c => laneMap.get(c.id) || cablePts(c);
  // Kabel-Regelwerk: Anschluss am Geräterand, verteilt, rechtwinklig; danach parallele Strecken mit festem Abstand (data.settings.cablePitch, Standard 15 cm)
  // Austrittsseite der Kabel: Monitore, PCs, Pulte, Licht und Ton hinten (lokal +y), Laptops seitlich
  const exitSide = o => { if (o.acx) return o.spkBack ? 'b' : 'lr'; const L0 = MAP[o.lib]; let l = o.lib || ''; if (/^inv:/.test(l) && L0) l = L0.base && L0.base !== 'gBox' ? L0.base : ((window.PL && PL.classify ? (PL.classify(L0.name, '') || {}).base : '') || l); const c = MAP[l]?.cat || L0?.cat || '';
    if (/^(monitor\d*|fieldMon|prompter|tvS|monitor42Cart|tv55Roll)$/.test(l)) return 't'; /* Bildschirm: Standfuß/Rückseite liegt oben (−y) */ if (/^(foh|mix[A-Z]\w*|dj|lcon\w*|vcon)$/.test(l) || (window.PL && PL.desk && PL.desk.byLib && PL.desk.byLib[l])) return 't'; /* Pulte: Bedienseite unten (+y), Anschlüsse an der Oberkante */ if (/^(notebook|macbook|wedge)/.test(l) || /^spk_.*(mon|wedge|floor)/i.test(l) || /monitor ?(box|lautsprecher|wedge)|wedge/i.test(MAP[l]?.name || '')) return 'lr'; if (/^spk_/.test(l)) return 'b'; if (/^(tv|tvS|monitor\d*|pcTower|server|foh|mix[A-Z]\w*|dj|lcon\w*|vcon|ledP?)$/.test(l) || c === 'Licht' || c === 'Ton') return 'b'; return null; };
  // Mehrfachsteckdosen/Verteilerleisten: Das Kabel geht am Stecker in beliebiger Richtung ab (kein Anschluss am Rand, kein erzwungener rechter Winkel)
  const isStrip = o => { let l = o.lib || ''; const L0 = MAP[l]; if (/^inv:/.test(l) && L0) l = L0.base && L0.base !== 'gBox' ? L0.base : ((window.PL && PL.classify ? (PL.classify(L0.name, '') || {}).base : '') || l); return /^(mss\d+|hulk8s|pdu|steckleiste\w*|powerstrip\w*)$/.test(l); };
  // Zuleitung einer Steckdosenleiste: Kabel zwischen Leiste und Wanddose/Bodentank oder zwischen zwei Leisten. Festes schwarzes Leistenkabel, nicht im Lager, nicht in der Packliste.
  const isPortObj = o => !!(o && MAP[o.lib] && MAP[o.lib].port);
  const feedOf = c => { const ao = c.a && objById(c.a), bo = c.b && objById(c.b); if (!ao || !bo) return null; const sa = isStrip(ao), sb = isStrip(bo); if (sa && (sb || isPortObj(bo))) return { hold: 'a' }; if (sb && isPortObj(ao)) return { hold: 'b' }; return null; };
  const FEED_COL = '#1f2328';
  const calcLanes = cs => { const gap = +(data.settings.cablePitch || 0.15), ob = id => { const o = id && objById(id); if (!o || MAP[o.lib]?.area || isStrip(o)) return null; const ex = exitSide(o); return ex ? Object.assign({}, o, { ex }) : o; };
    const rt = data.settings.cableRoute === false ? new Map() : CB().route(cs.map(c => ({ id: c.id, pts: cablePts(c), A: ob(c.a), B: ob(c.b) })), gap);
    laneMap = CB().lanes(cs.map(c => ({ id: c.id, pts: rt.get(c.id) || cablePts(c), fixA: !!(c.a && objById(c.a)), fixB: !!(c.b && objById(c.b)) })), gap, Math.max(0.25, gap * 1.7));
    rt.forEach((v, k) => { if (!laneMap.has(k)) laneMap.set(k, v); }); };
  function scr2w(e) { const r = svg.getBoundingClientRect(), v = data.view; return [(e.clientX - r.left - v.x) / v.z, (e.clientY - r.top - v.y) / v.z]; }

  // ───────── Zeichnen ─────────
  // Gruppen: Blöcke mit gemeinsamer Nummerierung. Reihenfolge = Reihenfolge im Plan (Anlage). Der Versatz je Block ergibt sich aus den Plätzen davor.
  function groupTabOffsets() { const out = {}, acc = {}; data.objects.forEach(o => { if (!o.grp || !o.sb) return; const a = acc[o.grp] || 0; out[o.id] = a; acc[o.grp] = a + (o.sb.kind === 'tables' || o.sb.kind === 'ftables' ? PL.seat.visTables(o).length : 0); }); return out; }
  // Nummerierungsoptionen je Gruppe: dir (Richtung), rot (Start um n Plätze verschoben)
  const GN_DIRS = [['stage', 'Von der Bühne weg, links nach rechts'], ['stageR', 'Von der Bühne weg, rechts nach links'], ['rowsLR', 'Zeilen von oben, links nach rechts'], ['rowsRL', 'Zeilen von oben, rechts nach links'], ['colsLR', 'Spalten von links, von der Bühne weg'], ['colsRL', 'Spalten von rechts, von der Bühne weg']];
  const grpNum = gid => ((data.grpNum || {})[gid]) || {};
  function setGrpNum(gid, patch) { data.grpNum = data.grpNum || {}; data.grpNum[gid] = Object.assign({}, grpNum(gid), patch); commit(); refresh(); }
  // Tischnummern einer Gruppe: von der Bühne aus weggehend (Reihe für Reihe, links nach rechts). Start also vorne links.
  // Ohne Bühne im Plan: von oben nach unten. Rückgabe: { [objId]: Map(tischNr im Block → Nummer in der Gruppe) }
  function groupTabMaps() {
    const out = {}, groups = {};
    data.objects.forEach(o => { if (o.grp && o.sb && onFl(o) && (o.sb.kind === 'tables' || o.sb.kind === 'ftables')) (groups[o.grp] = groups[o.grp] || []).push(o); });
    const stages = data.objects.filter(q => onFl(q) && layerOf(q) === 'buehne');
    Object.values(groups).forEach(list => {
      const pts = []; list.forEach(o => PL.seat.visTables(o).forEach(t => { const a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); pts.push({ o, no: t.no, x: o.x + t.x * c - t.y * s, y: o.y + t.x * s + t.y * c }); }));
      if (!pts.length) return;
      const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
      let S = null; if (stages.length) S = stages.reduce((b, q) => (!b || Math.hypot(q.x - cx, q.y - cy) < Math.hypot(b.x - cx, b.y - cy) ? q : b), null);
      let sx = S ? S.x : cx, sy = S ? S.y : Math.min(...pts.map(p => p.y)) - 1, dx = cx - sx, dy = cy - sy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl; if (!S) { dx = 0; dy = 1; }
      const px = dy, py = -dx; // Querrichtung: links nach rechts, von der Bühne aus gesehen
      pts.forEach(p => { p.depth = (p.x - sx) * dx + (p.y - sy) * dy; p.lat = (p.x - sx) * px + (p.y - sy) * py; });
      const gid = list[0].grp, gn = grpNum(gid), dir = gn.dir || 'stage', rot = gn.rot || 0;
      const K = {
        stage: (a, b) => Math.round(a.depth) - Math.round(b.depth) || a.lat - b.lat,
        stageR: (a, b) => Math.round(a.depth) - Math.round(b.depth) || b.lat - a.lat,
        rowsLR: (a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x,
        rowsRL: (a, b) => Math.round(a.y) - Math.round(b.y) || b.x - a.x,
        colsLR: (a, b) => Math.round(a.x) - Math.round(b.x) || a.depth - b.depth,
        colsRL: (a, b) => Math.round(b.x) - Math.round(a.x) || a.depth - b.depth }[dir] || ((a, b) => Math.round(a.depth) - Math.round(b.depth) || a.lat - b.lat);
      pts.sort(K);
      const N = pts.length;
      pts.forEach((p, i) => { const id = p.o.id; if (!out[id]) out[id] = new Map(); out[id].set(p.no, ((i + rot) % N + N) % N + 1); });
    });
    return out;
  }
  // Gesamtzahlen einer Gruppe: Blöcke, Tische, Stühle
  function grpTotals(gid) { let b = 0, t = 0, s = 0; data.objects.forEach(o => { if (o.grp !== gid || !o.sb) return; b++; s += PL.seat.vis(o).length; if (o.sb.kind === 'tables' || o.sb.kind === 'ftables') t += PL.seat.visTables(o).length; }); return { b, t, s }; }
  function grpInfo(gid) { const g = grpTotals(gid), gn = grpNum(gid); return `<div class="pl-warn" style="background:rgba(14,165,233,.12);border-color:rgba(14,165,233,.5);color:inherit"><b>Gruppe: ${g.b} Blöcke · ${g.t} Tische · ${g.s} Stühle</b></div>${g.t ? `<div style="margin-top:6px"><label>Tischnummerierung<select class="form-input" data-gn-dir="${gid}">${GN_DIRS.map(([v, n]) => `<option value="${v}" ${(gn.dir || 'stage') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="pl-row" style="gap:6px"><button type="button" class="btn btn-secondary btn-sm" data-gn-rot="${gid}" data-d="1" title="Nummern um einen Tisch weiterdrehen">↻ Start weiter</button><button type="button" class="btn btn-secondary btn-sm" data-gn-rot="${gid}" data-d="-1" title="Nummern um einen Tisch zurückdrehen">↺ Start zurück</button>${gn.dir || gn.rot ? `<button type="button" class="btn btn-ghost btn-sm" data-gn-reset="${gid}">Standard</button>` : ''}</div>` : ''}`; }
  function groupOffsets() { const out = {}, acc = {}; data.objects.forEach(o => { if (!o.grp || !o.sb) return; const a = acc[o.grp] || 0; out[o.id] = a; acc[o.grp] = a + PL.seat.vis(o).length; }); return out; }
  function expandGrp(s) { const g = new Set(s); s.forEach(id => { const o = objById(id); if (o && o.grp) data.objects.forEach(q => { if (q.grp === o.grp) g.add(q.id); }); }); return g; }
  function groupSel() { const os = [...sel].map(objById).filter(Boolean); if (os.length < 2) return; const gid = uid(); os.forEach(o => { o.grp = gid; }); commit(); refresh(); showToast(os.some(o => o.sb) && os.every(o => o.sb) ? os.length + ' Blöcke zusammengefügt, fortlaufende Nummerierung' : os.length + ' Objekte gruppiert: Auswählen, Verschieben und Drehen wirken auf die ganze Gruppe', 'success'); }
  function ungroupSel() { const gs = new Set([...sel].map(objById).filter(o => o && o.grp).map(o => o.grp)); data.objects.forEach(o => { if (gs.has(o.grp)) delete o.grp; }); commit(); refresh(); }
  // Freiform-Polygon: Farbe nach Art der Fläche
  const polyBody = o => { const c = o.lib === 'seatcut' ? ['rgba(239,68,68,.12)', '#ef4444', '4 3'] : o.lib === 'escape' ? ['rgba(31,157,85,.18)', '#1f9d55', '6 4'] : ['rgba(107,114,128,.06)', '#9ca3af', '5 4']; return PL.seat.polyPath(o.poly, c[0], c[1], c[2]) + (o.arr ? `<g stroke="#117a3d" stroke-width=".06" fill="none" stroke-linecap="round" stroke-linejoin="round">${o.arr.map(([x, y, g, k]) => `<path transform="translate(${x} ${y}) rotate(${g})" d="M${-k * .6} ${-k} L${k * .6} 0 L${-k * .6} ${k}"/>`).join('')}</g>` : ''); };
  // Polygon-Ecken und Kanten: p = Ecke ziehen, q = Kante ziehen (fügt Ecke ein)
  function polyHandles(o, hs) {
    const n = o.poly.length; let s = '';
    o.poly.forEach((q, i) => { s += `<circle class="handle" data-h="p${i}" cx="${q[0]}" cy="${q[1]}" r="${hs}"/>`; });
    o.poly.forEach((q, k) => { const b = o.poly[(k + 1) % n]; s += `<circle class="handle mid" data-h="q${k}" cx="${(q[0] + b[0]) / 2}" cy="${(q[1] + b[1]) / 2}" r="${hs * .7}" opacity=".6"/>`; });
    return s;
  }
  // Polygon in Mitte 0,0 und Rahmen w/h nachziehen, Objektmitte mitführen
  function normPoly(o) {
    const P = o.poly; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; P.forEach(([x, y]) => { x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); });
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2; if (cx || cy) { const wv = rot(cx, cy, o.r || 0); o.x = r2(o.x + wv[0]); o.y = r2(o.y + wv[1]); }
    o.poly = P.map(([x, y]) => [r2(x - cx), r2(y - cy)]); o.w = r2(Math.max(.2, x2 - x1)); o.h = r2(Math.max(.2, y2 - y1));
  }
  function toPoly(o) { const w = o.w / 2, h = o.h / 2; o.poly = [[-w, -h], [w, -h], [w, h], [-w, h]]; }
  function polyDrag(o, d, p, s, e) {
    let w = s ? [snapV(p[0], s), snapV(p[1], s)] : p;
    if (e && !e.altKey) { const sp = snapPts(p, e, new Set([o.id])); if (sp) { w = sp.p; snapMark = sp.p; snapKind = sp.kind; guides = []; } else { snapMark = null; snapKind = ''; w = guideSnap(w, e, o.id); } }
    if (d.h[0] === 'q' && !d.inserted) { const k = +d.h.slice(1), a = o.poly[k], b = o.poly[(k + 1) % o.poly.length]; const l = rot(w[0] - o.x, w[1] - o.y, -(o.r || 0)); o.poly.splice(k + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); d.inserted = true; d.h = 'p' + (k + 1); }
    const i = +d.h.slice(1); if (!o.poly[i]) return; const l = rot(w[0] - o.x, w[1] - o.y, -(o.r || 0)); o.poly[i] = [r2(l[0]), r2(l[1])]; normPoly(o);
  }
  // Darstellung: Wandfarbe und Helligkeit je Gruppe (gilt auch im Export)
  const STY_BR = [['buehne', 'Bühne'], ['seat', 'Bestuhlung und Tische'], ['furn', 'Möbel und Gastro'], ['gel', 'Gelände und Gebäude']];
  const styOf = () => data.settings.sty || {};
  function applySty() { PL.wallCol = styOf().wall || '#9097a2'; }
  function shade(hex, k) { const n = parseInt(String(hex).replace('#', ''), 16) || 0, f = v => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0'); return '#' + f(n >> 16 & 255) + f(n >> 8 & 255) + f(n & 255); }
  function brGroup(o) { const l = MAP[o.lib]; if (!l || l.text || isWallObj(o)) return null; const ly = layerOf(o); return ly === 'buehne' ? 'buehne' : ly === 'bestuhlung' ? 'seat' : l.cat === 'Möbel & Gastro' ? 'furn' : ly === 'gelaende' ? 'gel' : null; }
  const objTf = o => { const l = MAP[o.lib] || {}, fl = o.fx === true || o.fy ? ` scale(${o.fx === true ? -1 : 1} ${o.fy ? -1 : 1})` : ''; return `translate(${o.x} ${o.y}) rotate(${l.text ? upright(o.r || 0) : (o.r || 0)})${fl}`; };
  function objSvg(o) {
    const l = MAP[o.lib]; if (!l) return '';
    const pk = l.port && PL.ports ? PL.ports.k(o, data.view.z, window._plot) : 0; // Anschlüsse: Mindestgröße auf dem Bildschirm
    const body = pk ? `<g transform="${PL.ports.tf(o, pk)}">${PL.ports.draw(o)}</g>` : l.text ? textSvg(o, upright(o.r || 0) !== (o.r || 0)) : typeof l.gen === 'function' ? l.gen(o) : l.stair && o.sf && window.PLSTAIR && window.PLSTAIR.svg(o) ? window.PLSTAIR.svg(o) : o.poly ? polyBody(o) : l.draw(o.w, o.h);
    const texB = ''; // Bodenbelag (o.tex) wird nur in 3D dargestellt
    const stG = !pk && l.stair && o.sf && window.PLSTAIR ? window.PLSTAIR.geo(o) : null; // L-/U-Treppe: nur Läufe und Podest sind anklick- und greifbar, nicht das leere Eck
    const hit = pk ? PL.ports.hit(o, pk) : stG ? [...stG.lands, ...stG.flights].map(q => `<rect x="${q.x0}" y="${q.y0}" width="${q.x1 - q.x0}" height="${q.y1 - q.y0}" fill="transparent"/>`).join('') : o.poly && o.poly.length > 2 && o.poly.every(p => p && isFinite(p[0]) && isFinite(p[1])) ? `<polygon points="${o.poly.map(p => p[0] + ',' + p[1]).join(' ')}" fill="transparent"/>` : `<rect x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}" fill="transparent"/>`; // Freiform: nur die Form selbst ist anklickbar, nicht ihr Umriss-Rechteck
    let u = '', cls = 'obj', ex = '';
    if (data.settings.umbau && !l.text) {
      const st = stOf(o), col = UMB[st].c;
      if (st === 'b') ex = ' style="opacity:.55"';
      else u = `<rect x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}" fill="${st === 'a' ? 'url(#pAbbr)' : 'rgba(220,38,38,.16)'}" stroke="${col}" stroke-width="1.6" ${st === 'a' ? 'stroke-dasharray="5 3"' : ''} vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    }
    const fl = o.fx === true || o.fy ? ` scale(${o.fx === true ? -1 : 1} ${o.fy ? -1 : 1})` : '';
    { const g = brGroup(o), b = g && (styOf().br || {})[g]; if (b && b !== 1) ex = ex ? ex.replace('style="', `style="filter:brightness(${b});`) : ` style="filter:brightness(${b})"`; }
    return `<g class="${cls}" data-id="${o.id}" transform="${objTf(o)}"${ex}>${texB}${body}${u}${l.text ? '' : hit}</g>`;
  }
  // Plan-Grundlage: Bild in Metern, Mitte als Drehpunkt; fixiert = klickdurch
  function bgSvg(b) {
    const fix = b.lk || locked('hintergrund');
    return `<g data-id="${b.id}" class="bgimg" transform="translate(${b.x} ${b.y}) rotate(${b.r || 0})" opacity="${b.op == null ? 0.5 : b.op}" pointer-events="${fix ? 'none' : 'all'}"><image href="${b.src}" x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}" preserveAspectRatio="none"/></g>`;
  }
  function labelSvg(o) {
    const l = MAP[o.lib]; if (!l || l.text || !visible('beschr')) return '';
    if (l.port && PL.ports) return PL.ports.label(o, data.view.z, window._plot, fs(0.16, 10));
    const t = [o.label || (PL.net && PL.net.tag(o)), l.dmx && o.uni && o.addr ? `${o.uni}.${String(o.addr).padStart(3, '0')}` : ''].filter(Boolean).join(' · '); if (!t) return '';
    const a = rad(o.r || 0), hy = (Math.abs(o.w * Math.sin(a)) + Math.abs(o.h * Math.cos(a))) / 2;
    return `<text class="plabel" x="${o.x}" y="${o.y + hy + 0.2}" font-size="${fs(0.2, 11)}" text-anchor="middle">${esc(t)}</text>`;
  }
  // Beschriftungs-Bubble: Name in einer Blase neben dem Gerät, mit Linie zum Gerät. Blase ziehen verschiebt sie (o.co = Versatz in m)
  function calloutSvg(o) {
    const l = MAP[o.lib]; if (!o.co || !l || l.text || data.settings.callouts === false || !visible('bubbles')) return '';
    const t = String(o.label || l.name || '').trim(); if (!t) return '';
    const a = rad(o.r || 0), hx = (Math.abs(o.w * Math.cos(a)) + Math.abs(o.h * Math.sin(a))) / 2, hy = (Math.abs(o.w * Math.sin(a)) + Math.abs(o.h * Math.cos(a))) / 2, c = typeof o.co === 'object' ? o.co : {};
    const f = fs(0.2, 11), w = Math.max(f * 3, t.length * f * 0.58 + f * 1.4), h = f * 1.8, bx = o.x + (c.x != null ? c.x : hx + 0.45 + w / 2), by = o.y + (c.y != null ? c.y : -(hy + 0.45 + h / 2));
    const ax = Math.max(bx - w / 2, Math.min(bx + w / 2, o.x)), ay = Math.max(by - h / 2, Math.min(by + h / 2, o.y)), z = window._plot ? 60 : data.view.z, sk = sel.has(o.id) ? '#0ea5e9' : '#475569';
    return `<g class="pco" data-co="${o.id}" style="cursor:move"><line x1="${o.x}" y1="${o.y}" x2="${ax}" y2="${ay}" stroke="${sk}" stroke-width="${1.4 / z}" pointer-events="none"/><circle cx="${o.x}" cy="${o.y}" r="${3 / z}" fill="${sk}" pointer-events="none"/>` +
      `<rect x="${bx - w / 2}" y="${by - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="#ffffff" stroke="${sk}" stroke-width="${1.4 / z}"/><text x="${bx}" y="${by}" font-size="${f}" text-anchor="middle" dominant-baseline="central" fill="#111827" font-weight="600" pointer-events="none">${esc(t)}</text></g>`;
  }
  function cableSvg(c, forPlot) {
    const t = feedOf(c) ? Object.assign({}, CABLES[c.type] || CABLES.dmx, { c: FEED_COL }) : (CABLES[c.type] || CABLES.dmx), pts = cableDrawPts(c), d = pts.map(p => p.join(',')).join(' ');
    const lp = cLbl.get(c.id) || (() => { const m = pts.length > 1 ? midPoint(pts) : pts[0]; return { x: m[0], y: m[1] - cfs() * .6 }; })();
    const txt = !window._plot && data.view.z < 7 && !sel.has(c.id) ? '' : `<text class="clabel" x="${lp.x}" y="${lp.y}" font-size="${cfs()}" text-anchor="middle" dominant-baseline="central" fill="${t.c}">${esc(cableText(c))}</text>`;
    const vm = vsSvg((c.vs || []).map((v, i) => Object.assign({}, v, nearOnCable(c, [v.x, v.y]), { _k: c.id + ':' + i })), t, sel.size === 1 && sel.has(c.id) ? selVs : null, true);
    return `<g data-id="${c.id}"><polyline class="chit" points="${d}"/><polyline class="cable-halo" points="${d}"/><polyline class="cable" points="${d}" stroke="${t.c}"/>${vm}${txt}</g>`;
  }

  // ----- Text (Illustrator-artig) -----
  const TFONT = { sans: 'Inter, system-ui, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: 'ui-monospace, Menlo, Consolas, monospace', cond: '"Arial Narrow", "Helvetica Neue", Arial, sans-serif' };
  function liveLines(o) {
    const bl = data.objects.filter(q => q.sb && onFl(q) && visible(layerOf(q))), isTb = q => q.sb.kind === 'tables' || q.sb.kind === 'ftables';
    const seats = bl.reduce((n, q) => n + PL.seat.vis(q).length, 0), tabs = bl.filter(isTb).reduce((n, q) => n + PL.seat.visTables(q).length, 0), L = [(o.label && o.label !== 'Text') ? o.label : 'Gesamt'];
    if (tabs) L.push(tabs + ' Tische'); L.push(seats + ' Stühle'); return L;
  }
  const tLines = o => { const l = MAP[o.lib]; if (l && l.live) return liveLines(o); return String(o.label == null || o.label === '' ? 'Text' : o.label).split('\n'); };
  function textBox(o) { const L = tLines(o), f = o.h || 0.5, cw = f * (o.ff === 'mono' ? 0.6 : o.ff === 'cond' ? 0.48 : 0.56) * (o.b ? 1.06 : 1) + (o.ls || 0) * f / 100; return { w: Math.max(Math.max(...L.map(x => x.length)) * cw, f * 0.6), h: f * (o.lh || 1.2) * L.length }; }
  const ovb = o => (o && MAP[o.lib] && MAP[o.lib].text ? Object.assign({}, o, textBox(o)) : o);
  function textSvg(o, turned) {
    const L = tLines(o), n = L.length, f = o.h || 0.5, k = f < 3 ? 100 : 1, lh = f * (o.lh || 1.2), tb = textBox(o), al = turned ? ({ l: 'r', r: 'l' }[o.al] || o.al || 'c') : (o.al || 'c');
    const ax = al === 'l' ? -tb.w / 2 : al === 'r' ? tb.w / 2 : 0, anc = al === 'l' ? 'start' : al === 'r' ? 'end' : 'middle';
    const st = `font-family:${TFONT[o.ff] || TFONT.sans};font-weight:${o.b ? 800 : 500};${o.i ? 'font-style:italic;' : ''}${o.col ? 'fill:' + o.col + ';' : ''}${o.ls ? 'letter-spacing:' + o.ls / 100 + 'em;' : ''}`;
    return `<rect x="${-tb.w / 2}" y="${-tb.h / 2}" width="${tb.w}" height="${tb.h}" fill="transparent"/><text class="ptext" font-size="${f}" text-anchor="${anc}" dominant-baseline="central" style="${st}"${o.u ? ' text-decoration="underline"' : ''}>${L.map((x, i) => `<tspan x="${ax * k}" y="${(i - (n - 1) / 2) * lh * k}">${esc(x) || '&#160;'}</tspan>`).join('')}</text>`;
  }
  let editing = null;
  const editSoon = (...a) => svg.addEventListener('pointerup', () => setTimeout(() => editLabel(...a), 0), { once: true });
  function editLabel(kind, obj, isNew) {
    if (editing) editing.done(true);
    const z = data.view.z, r = svg.getBoundingClientRect(); let wx, wy, px, val;
    if (kind === 'text') { wx = obj.x; wy = obj.y; px = (obj.h || 0.5) * z; val = isNew ? '' : (obj.label || ''); }
    else if (kind === 'cable') { const lp = cLbl.get(obj.id) || (() => { const m = midPoint(cableDrawPts(obj)); return { x: m[0], y: m[1] }; })(); wx = lp.x; wy = lp.y; px = cfs() * z; val = obj.label || ''; }
    else { const g = dimGeo(obj); wx = g.m[0]; wy = g.m[1]; px = fs(0.22, 12) * z; val = obj.txt || ''; }
    px = Math.max(px, 13);
    const ta = document.createElement('textarea'); ta.className = 'pl-inline'; ta.value = val; ta.rows = 1; ta.spellcheck = false;
    if (kind === 'text') { ta.style.fontFamily = TFONT[obj.ff] || TFONT.sans; ta.style.fontWeight = obj.b ? 800 : 500; ta.style.fontStyle = obj.i ? 'italic' : 'normal'; ta.style.textAlign = ({ l: 'left', r: 'right' })[obj.al] || 'center'; }
    ta.placeholder = kind === 'cable' ? 'Kabelname' : kind === 'dim' ? 'Maßtext (leer = automatisch)' : 'Text';
    ta.style.fontSize = px + 'px'; ta.style.position = 'fixed'; ta.style.zIndex = 60;
    document.body.appendChild(ta);
    const size = () => { const ls = ta.value.split('\n'); ta.rows = ls.length; const w = Math.max(80, Math.max(...ls.map(x => x.length), 8) * px * 0.62 + 16); ta.style.width = w + 'px'; ta.style.left = (r.left + data.view.x + wx * z - w / 2) + 'px'; ta.style.top = (r.top + data.view.y + wy * z - ta.offsetHeight / 2) + 'px'; };
    let fin = false;
    const done = cancel => {
      if (fin) return; fin = true; editing = null; const v = ta.value.replace(/\s+$/, ''); ta.remove();
      if (kind === 'text') { if (isNew && (cancel || !v)) { data.objects = data.objects.filter(x => x !== obj); sel.clear(); } else if (!cancel && v) obj.label = v; }
      else if (!cancel) { if (kind === 'cable') obj.label = v.replace(/\n/g, ' '); else obj.txt = v.replace(/\n/g, ' ') || undefined; }
      commit(); refresh();
    };
    editing = { done };
    ta.addEventListener('input', size);
    ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); done(false); } else if (e.key === 'Enter' && (kind !== 'text' || e.ctrlKey || e.metaKey)) { e.preventDefault(); done(false); } });
    ta.addEventListener('blur', () => done(false));
    ta.addEventListener('pointerdown', e => e.stopPropagation());
    size(); ta.focus(); ta.select();
  }

  // Kabel an ein bestücktes Case: Auswahl, an welches Gerät im Case es geht
  async function askCaseDev(c) {
    for (const [k, f] of [['a', 'ad'], ['b', 'bd']]) {
      const o = c[k] && objById(c[k]), l = o && MAP[o.lib], ct = l && l.isCase && l.contents || []; if (!ct.length) continue;
      const i = await askChoice('Kabel an ' + (l.name || 'Case') + ' (' + (k === 'a' ? 'Anfang' : 'Ende') + '): an welches Gerät im Case?', ct);
      if (i != null) { c[f] = ct[i]; commit(); render(); renderLists(); }
    }
  }
  // ----- Kabel-Beschriftung ohne Überlappung -----
  let cLbl = new Map();
  const cableText0 = c => feedOf(c) ? (c.label || 'Zuleitung') : (c.label ? c.label + ' · ' : '') + CB().fmtL(cabPick(c).parts) + (c.ad || c.bd ? ' · ' + [c.ad && 'A: ' + c.ad, c.bd && 'B: ' + c.bd].filter(Boolean).join(', ') : '');
  // Export: Jedes Kabel trägt Start und Ziel sowie die Beschreibung (Bemerkung) im Plan
  const cableText = c => { const b = cableText0(c); if (!window._plot) return b; const nm = id => { const q = id && objById(id); return q ? (q.label || (MAP[q.lib] || {}).name || '') : ''; }, a = nm(c.a), z = nm(c.b), ds = String(c.desc || '').replace(/\s+/g, ' ').trim(); return b + (a || z ? ' · ' + (a || '?') + ' → ' + (z || '?') : '') + (ds ? ' · ' + (ds.length > 60 ? ds.slice(0, 59) + '…' : ds) : ''); };
  function ptAt(pts, d) { let acc = 0; for (let i = 1; i < pts.length; i++) { const sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + sl >= d || i === pts.length - 1) { const k = sl ? Math.min(1, (d - acc) / sl) : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; } acc += sl; } return pts[0]; }
  function placeCableLabels(cs) {
    cLbl = new Map(); const placed = [], f = cfs(), h = f * 1.15;
    cs.forEach(c => {
      const pts = cableDrawPts(c); if (pts.length < 2) return; const w = cableText(c).length * f * 0.62 + f * 0.3, tot = polyLen(pts); let pick = null;
      outer: for (const k of [0.5, 0.35, 0.65, 0.22, 0.78, 0.1, 0.9]) for (const sd of [-1, 1, -2.1, 2.1]) {
        const q = ptAt(pts, tot * k), cx = q[0], cy = q[1] + sd * h * 0.7;
        if (!pick) pick = { x: cx, y: cy, w, h };
        if (!placed.some(b => Math.abs(b.x - cx) < (b.w + w) / 2 && Math.abs(b.y - cy) < (b.h + h) / 2)) { pick = { x: cx, y: cy, w, h }; break outer; }
      }
      placed.push(pick); cLbl.set(c.id, pick);
    });
  }

  // ----- Bemaßung wie im CAD -----
  const dimDef = () => Object.assign({ tick: 'slash', unit: 'm', dec: 2 }, data.settings.dimDef || {});
  function dimFmt(d, len) {
    const u = d.unit || 'm', dec = d.dec != null ? d.dec : 1, v = u === 'cm' ? len * 100 : u === 'mm' ? len * 1000 : len;
    return v.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ((d.us != null ? d.us : u === 'm') ? ' ' + u : '');
  }
  function dimGeo(d) {
    const dx = d.b[0] - d.a[0], dy = d.b[1] - d.a[1], len = Math.hypot(dx, dy) || 1e-6, ux = dx / len, uy = dy / len, nx = uy, ny = -ux, off = d.off || 0;
    const P1 = [d.a[0] + nx * off, d.a[1] + ny * off], P2 = [d.b[0] + nx * off, d.b[1] + ny * off];
    return { len, ux, uy, nx, ny, off, P1, P2, m: [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2], ang: Math.atan2(dy, dx) * 180 / Math.PI };
  }
  function dimSvg(d) {
    const g = dimGeo(d); if (g.len < 1e-5) return ''; const sg = g.off < 0 ? -1 : 1, e = Math.abs(g.off) > 0.02, tk = d.tick || 'slash', flip = Math.abs(g.ang) > 90 ? 180 : 0;
    let h = `<g data-id="${d.id}" class="dim"><line class="chit dhit" x1="${g.P1[0]}" y1="${g.P1[1]}" x2="${g.P2[0]}" y2="${g.P2[1]}"/>`;
    if (e) [[d.a, g.P1], [d.b, g.P2]].forEach(([A, P]) => { h += `<line class="dline dext" x1="${A[0] + g.nx * sg * 0.1}" y1="${A[1] + g.ny * sg * 0.1}" x2="${P[0] + g.nx * sg * 0.18}" y2="${P[1] + g.ny * sg * 0.18}"/>`; });
    const ov = tk === 'slash' ? 0.14 : 0;
    h += `<line class="dline" x1="${g.P1[0] - g.ux * ov}" y1="${g.P1[1] - g.uy * ov}" x2="${g.P2[0] + g.ux * ov}" y2="${g.P2[1] + g.uy * ov}"/>`;
    [[g.P1, 0], [g.P2, 180]].forEach(([P, rv]) => {
      const sh = tk === 'arrow' ? `<path d="M0 0 L0.28 -0.07 L0.28 0.07 Z" fill="#222" stroke="none"/>` : tk === 'dot' ? `<circle r="0.06" fill="#222" stroke="none"/>` : `<line class="dline dtick" x1="-0.11" y1="0.11" x2="0.11" y2="-0.11"/>`;
      h += `<g transform="translate(${P[0]} ${P[1]}) rotate(${g.ang + rv})">${sh}</g>`;
    });
    { const f = fs(0.22, 12), tx = String(d.txt || dimFmt(d, g.len)), tw = tx.length * f * 0.62 + f * 0.8; // große, unsichtbare Klickfläche um den Maßtext und entlang der Maßhilfslinien
      h += `<rect class="dhitr" transform="translate(${g.m[0]} ${g.m[1]}) rotate(${g.ang + flip})" x="${-tw / 2}" y="${-f * 1.5}" width="${tw}" height="${f * 2}"/>`;
      if (e) [[d.a, g.P1], [d.b, g.P2]].forEach(([A, P]) => { h += `<line class="chit dhit" x1="${A[0]}" y1="${A[1]}" x2="${P[0]}" y2="${P[1]}"/>`; }); }
    return h + `<text class="dtext" transform="translate(${g.m[0]} ${g.m[1]}) rotate(${g.ang + flip})" y="${window._plot ? -0.07 : -0.12}" font-size="${window._plot ? 0.15 : fs(0.22, 12)}" text-anchor="middle">${esc(d.txt || dimFmt(d, g.len))}</text></g>`;
  }
  function autoDims() {
    const walls = data.objects.filter(o => onFl(o) && visible(layerOf(o)) && isWallObj(o)), src = walls.length ? walls : data.objects.filter(o => onFl(o) && MAP[o.lib] && MAP[o.lib].area && !MAP[o.lib].text);
    if (!src.length) return showToast('Keine Wände oder Flächen zum Bemaßen.', 'info');
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    src.forEach(o => { const a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const px = o.x + sx * o.w / 2 * c - sy * o.h / 2 * sn, py = o.y + sx * o.w / 2 * sn + sy * o.h / 2 * c; x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }); });
    const df = dimDef(), mk = (a, b, off) => Object.assign({ id: uid(), a: a.map(r2), b: b.map(r2), off }, df);
    const nd = [mk([x1, y2], [x2, y2], -1.2), mk([x2, y1], [x2, y2], 1.2)]; nd.forEach(d => data.dims.push(d)); sel = new Set(nd.map(d => d.id)); commit(); refresh();
  }
  function midPoint(pts) { const half = polyLen(pts) / 2; let acc = 0; for (let i = 1; i < pts.length; i++) { const sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + sl >= half) { const k = sl ? (half - acc) / sl : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; } acc += sl; } return pts[0]; }
  function content(forPlot) {
    const rank = o => { const l = MAP[o.lib] || {}; return l.z === 0 ? 0 : isWallObj(o) ? 1 : l.wi === true ? 3 : 2; };
    const objs = data.objects.filter(o => onFl(o) && visible(layerOf(o))).sort((a, b) => rank(a) - rank(b));
    // Wände: erst alle Konturen, dann alle Füllungen. So verschmelzen Wände an Ecken und Kreuzungen zu einer Form ohne Striche dazwischen.
    const wallUnder = objs.filter(isWallObj).map(o => { const c = o.lib === 'glasswall' ? '#2a7fa8' : shade(PL.wallCol || '#9097a2', .55), fade = data.settings.umbau && stOf(o) === 'b' ? ' opacity=".55"' : ''; return `<g transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})" pointer-events="none"${fade}><rect x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}" fill="${c}" stroke="${c}" stroke-width=".07" stroke-linejoin="miter"/></g>`; }).join('');
    const isTx = o => !!(MAP[o.lib] && MAP[o.lib].text); const txObjs = objs.filter(isTx);
    let underDone = false; const objHtml = () => objs.filter(o => !isTx(o)).map(o => { const pre = !underDone && isWallObj(o) ? (underDone = true, wallUnder) : ''; let h = ''; try { h = objSvg(o); } catch (er) { console.error('objSvg', o && o.lib, er); } return pre + h; }).join('');
    let ghost = '';
    const fi = data.floors.findIndex(f => f.id === data.floor);
    if (!forPlot && fi > 0 && data.settings.ghost !== false) { const gid = data.floors[fi - 1].id; ghost = `<g class="ghost" opacity=".22" pointer-events="none">` + data.objects.filter(o => (o.fl || data.floors[0].id) === gid && visible(layerOf(o)) && MAP[o.lib] && !MAP[o.lib].text).map(o => objSvg(o).replace('class="obj" data-id', 'class="gh" data-x')).join('') + '</g>'; }
    let bgs = ''; try { bgs = (data.bg || []).filter(b => onFl(b) && visible('hintergrund')).map(bgSvg).join(''); } catch (er) { plPartErr('Hintergrund', er); }
    try {
    PL.seat.flags = Object.assign({}, PL.seat.FL, data.settings.sl);
    PL.seat.cuts = data.objects.filter(q => onFl(q) && ['seatcut', 'escape', 'wall', 'glasswall'].includes(q.lib)).map(q => ({ x: q.x, y: q.y, w: q.w, h: q.h, r: q.r || 0, poly: q.poly || null }));
    PL.seat.grpOff = groupOffsets(); PL.seat.grpTab = groupTabOffsets(); PL.seat.grpMap = groupTabMaps();
    } catch (er) { plPartErr('Sitzplan', er); }
    // Jeder Teil wird einzeln abgesichert: ein Fehler in z. B. den Kabeln oder Beschriftungen lässt den übrigen Plan stehen (statt alles weiß)
    const sp = (nm, fn) => { try { return fn(); } catch (er) { plPartErr(nm, er); return ''; } };
    sp('Kabel-Vorbereitung', () => { const vc = data.cables.filter(c => onFl(c) && visible(cLayer(c)) && (!window._cabOnly || c.type === window._cabOnly)); calcLanes(vc); placeCableLabels(vc); return ''; });
    return sp('Hintergrund', () => bgs) + ghost + sp('Objekte', objHtml) + sp('Beschallung', acxSvg) + sp('Lautsprecher-Raster', rfSvg) + sp('Kameras', () => camSvg(forPlot)) +
      sp('Kabel', () => data.cables.filter(c => onFl(c) && visible(cLayer(c)) && (!window._cabOnly || c.type === window._cabOnly)).map(c => cableSvg(c, forPlot)).join('')) +
      sp('Notizen', () => data.dims.filter(d => onFl(d) && visible('notiz')).map(dimSvg).join('')) + sp('Beschriftungen', () => objs.map(labelSvg).join('')) + sp('Textobjekte', () => txObjs.map(objSvg).join('')) + sp('Callouts', () => objs.map(calloutSvg).join(''));
  }
  const selSt = o => { const c = o && (LAYER_BY[layerOf(o)] || {}).color; return c ? `style="stroke:${c};fill:${c}22"` : ''; }; // Auswahlrahmen in der Farbe der Ebene
  // Fehler in der Auswahl-Darstellung dürfen das Zeichnen des Plans nie anhalten (sonst erscheinen neue Objekte erst nach Neuladen und Klicks zeigen nichts)
  const _plErrSeen = new Set();
  function plPartErr(name, er) { console.error(name, er); const k = name + er.message; if (_plErrSeen.has(k)) return; _plErrSeen.add(k); try { const loc = String(er.stack || '').split('\n').slice(1, 3).map(x => x.replace(/^.*\/(js\/[^)]*)\)?$/, '$1').trim()).join(' < '); window.__plErrors = (window.__plErrors || []).concat([{ name, message: er.message, stack: er.stack }]); showToast('Darstellungsfehler (' + name + '): ' + er.message + (loc ? ' · ' + loc : ''), 'error'); } catch (e2) { /* ohne Hinweis */ } }
  const plGuard = (name, fn, fb) => (...a) => { try { return fn(...a); } catch (er) { plPartErr(name, er); return fb; } };
  const overlay = plGuard('Auswahl', function () {
    const z = data.view.z, hs = 6 / z; let s = '';
    if (vw !== 'top') { sel.forEach(id => { const o = objById(id); if (o && sideRelevant(o)) { const b = sideBox(o, vw); s += `<rect class="selbox" ${selSt(o)} x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>`; } }); return s; }
    sel.forEach(id => {
      const o = ovb(objById(id));
      if (!o) { const b = (data.bg || []).find(x => x.id === id); if (b) s += `<g transform="translate(${b.x} ${b.y}) rotate(${b.r || 0})"><rect class="selbox" x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}"/></g>`; return; }
      s += `<g transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})"><rect class="selbox" ${selSt(o)} x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}"/></g>`;
    });
    if (sel.size === 1) {
      const id = [...sel][0], o = ovb(objById(id));
      if (o && isWallObj(o) && !locked(layerOf(o))) { wEnds(o).forEach((q, k) => { s += `<circle class="handle" data-h="w${k}" cx="${q[0]}" cy="${q[1]}" r="${hs}"/>`; }); }
      else if (o && !locked(layerOf(o))) {
        const l = MAP[o.lib];
        s += `<g transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})">`;
        s += `<line class="rotline" x1="0" y1="${-o.h / 2}" x2="0" y2="${-o.h / 2 - 22 / z}"/><circle class="handle rot" data-h="rot" cx="0" cy="${-o.h / 2 - 22 / z}" r="${hs * 1.15}"/>`;
        if (o.poly) s += polyHandles(o, hs);
        if ((l.area || l.text) && !o.poly) [[-1, -1, 'nw'], [1, -1, 'ne'], [1, 1, 'se'], [-1, 1, 'sw']].forEach(([sx, sy, n]) => { s += `<rect class="handle" data-h="${n}" x="${sx * o.w / 2 - hs}" y="${sy * o.h / 2 - hs}" width="${hs * 2}" height="${hs * 2}"/>`; });
        if (l.area && !l.text && !o.poly) [[0, -1, 'n'], [1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w']].forEach(([sx, sy, n]) => { s += `<rect class="handle edge" data-h="${n}" x="${sx * o.w / 2 - hs * .8}" y="${sy * o.h / 2 - hs * .8}" width="${hs * 1.6}" height="${hs * 1.6}" rx="${hs * .3}"/>`; });
        if (wallItem(l) && !l.port) [-1, 1].forEach(sg => { s += `<circle class="handle" data-h="d${sg < 0 ? 'l' : 'r'}" cx="${sg * o.w / 2}" cy="0" r="${hs}"/>`; });
        s += '</g>';
      }
      const c = data.cables.find(c => c.id === id);
      if (c) {
        // Griffe sitzen auf dem gezeichneten Pfad (nicht an den gespeicherten Punkten): jeder Punkt wird auf die tatsächliche Linie (Spur-Versatz, Geräterand) gelegt, die Mitten liegen auf der Linie dazwischen
        const pts = cablePts(c), dp = cableDrawPts(c), cum = [0]; for (let i = 1; i < dp.length; i++) cum.push(cum[i - 1] + Math.hypot(dp[i][0] - dp[i - 1][0], dp[i][1] - dp[i - 1][1]));
        const proj = p => { let best = { d: 1e18, s: 0, x: p[0], y: p[1] }; for (let i = 1; i < dp.length; i++) { const ax = dp[i - 1][0], ay = dp[i - 1][1], bx = dp[i][0], by = dp[i][1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - ax) * vx + (p[1] - ay) * vy) / L2)), x = ax + vx * t, y = ay + vy * t, d = (x - p[0]) ** 2 + (y - p[1]) ** 2; if (d < best.d) best = { d, s: cum[i - 1] + Math.sqrt(L2) * t, x, y }; } return best; };
        const atS = sv => { for (let i = 1; i < dp.length; i++) if (sv <= cum[i] || i === dp.length - 1) { const L = cum[i] - cum[i - 1] || 1e-12, t = Math.max(0, Math.min(1, (sv - cum[i - 1]) / L)); return [dp[i - 1][0] + (dp[i][0] - dp[i - 1][0]) * t, dp[i - 1][1] + (dp[i][1] - dp[i - 1][1]) * t]; } return dp[0]; };
        const hp = dp.length > 1 ? pts.map(proj) : pts.map(p => ({ x: p[0], y: p[1], s: 0 }));
        hp.forEach((p, i) => { s += `<rect class="handle sq" data-h="v${i}" x="${p.x - hs * .85}" y="${p.y - hs * .85}" width="${hs * 1.7}" height="${hs * 1.7}"/>`; if (i) { const q = hp[i - 1], m = dp.length > 1 ? atS((p.s + q.s) / 2) : [(p.x + q.x) / 2, (p.y + q.y) / 2]; s += `<circle class="handle mid" data-h="m${i}" cx="${m[0]}" cy="${m[1]}" r="${hs * 0.75}"/>`; } });
      }
      const d = data.dims.find(d => d.id === id);
      if (d) { const g = dimGeo(d); s += `<circle class="handle" data-h="da" cx="${d.a[0]}" cy="${d.a[1]}" r="${hs}"/><circle class="handle" data-h="db" cx="${d.b[0]}" cy="${d.b[1]}" r="${hs}"/><circle class="handle mid" data-h="do" cx="${g.m[0]}" cy="${g.m[1]}" r="${hs * 0.8}"/>`; }
    }
    sel.forEach(id => { const c = data.cables.find(c => c.id === id); if (!c) return; const dp = cableDrawPts(c); s += `<polyline class="selpath" points="${dp.map(p => p.join(',')).join(' ')}"/>`; if (sel.size > 1) dp.forEach(p => { s += `<rect class="selanc" x="${p[0] - hs * .8}" y="${p[1] - hs * .8}" width="${hs * 1.6}" height="${hs * 1.6}"/>`; }); }); /* wie Illustrator: nur der Pfad mit Ankerpunkten, keine Umrandung */
    peers.forEach(p => (p.sel || []).forEach(id => { const o = objById(id); if (o && (!p.floor || p.floor === (data.floor || ''))) s += `<g transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})"><rect class="peersel" x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}" stroke="${p.color}"/></g>`; }));
    guides.forEach(g => {
      if (!g.gap) { s += `<line class="sguide" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}"/>`; return; }
      const t = 5 / z, h = g.x1 === g.x2, mx = (g.x1 + g.x2) / 2, my = (g.y1 + g.y2) / 2;
      s += `<line class="sguide sgap" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}"/>` + (h ? `<line class="sguide" x1="${g.x1 - t}" y1="${g.y1}" x2="${g.x1 + t}" y2="${g.y1}"/><line class="sguide" x1="${g.x1 - t}" y1="${g.y2}" x2="${g.x1 + t}" y2="${g.y2}"/>` : `<line class="sguide" x1="${g.x1}" y1="${g.y1 - t}" x2="${g.x1}" y2="${g.y1 + t}"/><line class="sguide" x1="${g.x2}" y1="${g.y1 - t}" x2="${g.x2}" y2="${g.y1 + t}"/>`) +
        `<text class="sgtxt" x="${mx}" y="${my - 5 / z}" font-size="${11 / z}" text-anchor="middle">${fmtM(Math.abs(h ? g.y2 - g.y1 : g.x2 - g.x1))}</text>`;
    });
    if (snapMark) s += `<circle class="snapmark" cx="${snapMark[0]}" cy="${snapMark[1]}" r="${8 / z}"/>` + (snapKind ? `<text class="sgtxt" x="${snapMark[0] + 11 / z}" y="${snapMark[1] - 9 / z}" font-size="${11 / z}">${snapKind}</text>` : '');
    if (edgeHint) { const q = edgeHint.p, a = 5 / z; s += `<g pointer-events="none"><circle class="snapmark" cx="${q[0]}" cy="${q[1]}" r="${8 / z}"/><path d="M${q[0] - a} ${q[1]}H${q[0] + a}M${q[0]} ${q[1] - a}V${q[1] + a}" stroke="#e11d9a" stroke-width="${1.6 / z}"/></g>`; }
    if (pasting) s += pasteGhost();
    if (temp) s += temp;
    return s;
  }, '');
  function render() {
    if (!data || !data.view) return; const v = data.view; try { vsCluster(); } catch (er) { plPartErr('Kabelpunkte', er); }
    world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.z})`);
    { // Kabelstärke: wächst langsam mit dem Zoom (echtes Kabel ~1 cm), wird aber nie dicker als der Kabelabstand, damit parallele Kabel getrennt bleiben
      const pp = (+data.settings.cablePitch || 0.15) * v.z; let cw = Math.max(0.9, Math.min(3.2, 0.9 + v.z * 0.02)); cw = Math.min(cw, Math.max(0.8, pp * 0.6));
      const ho = Math.min(cw + 2.4, Math.max(cw + 0.6, pp * 0.95));
      svg.style.setProperty('--cw', cw.toFixed(2)); svg.style.setProperty('--chalo', ho.toFixed(2) + 'px'); }
    const gridCls = data.settings.grid ? (v.z >= 14 ? 'g-minor' : 'g-major') : 'g-off';
    stage.dataset.grid = gridCls; stage.dataset.fine = v.z >= 80 ? '1' : '0';
    world.innerHTML = `<rect class="gridrect fine" x="-400" y="-400" width="800" height="800" fill="url(#pGridFine)"/><rect class="gridrect minor" x="-400" y="-400" width="800" height="800" fill="url(#pGridMinor)"/><rect class="gridrect major" x="-400" y="-400" width="800" height="800" fill="url(#pGridMajor)"/><rect class="origin" x="-0.02" y="-400" width="0.04" height="800"/><rect class="origin" x="-400" y="-0.02" width="800" height="0.04"/>` + fixText(vw === 'top' ? plGuard('Plan', content, '')(false) : sideContent(vw, false)) + `<g id="pl-ov">${overlay()}</g>`;
    try { updateHud(); } catch (er) { plPartErr('Anzeige', er); } try { renderPeers(); } catch (er) { plPartErr('Mitarbeitende', er); }
  }
  function refresh(o) { render(); renderLists(); if (!o || o.props !== false) renderPanel(); if (window.PL3D && PL3D.isOpen()) PL3D.rebuild(); }
  function updateHud() {
    const z = data.view.z, nice = [0.5, 1, 2, 5, 10, 20, 50].find(m => m * z >= 70) || 100;
    $('#pl-scale').innerHTML = `<i style="width:${nice * z}px"></i>${nice} m`;
  }

  // ───────── Bibliothek ─────────
  function thumb(l) {
    const pad = 0.1, w = l.w, h = l.h; const k = l.text ? '<text x="0" y="0" font-size="0.5" text-anchor="middle" dominant-baseline="central" fill="#555">Aa</text>' : l.draw(w, h);
    return `<svg viewBox="${-w / 2 - pad} ${-h / 2 - pad} ${w + 2 * pad} ${h + 2 * pad}" preserveAspectRatio="xMidYMid meet" class="pl-th">${k}</svg>`;
  }
  // Gruppen der Bibliothek sind zunächst zugeklappt; was man öffnet, bleibt beim Neuaufbau offen
  const libOpen = new Set(); try { JSON.parse(localStorage.getItem('pl_libopen') || '[]').forEach(k => libOpen.add(k)); } catch (e) { }
  document.addEventListener('toggle', e => { const d = e.target; if (!d.matches || !d.matches('#pl-lib details.pl-cat') || !d.dataset.k || ($('#pl-q').value || '').trim()) return; d.open ? libOpen.add(d.dataset.k) : libOpen.delete(d.dataset.k); try { localStorage.setItem('pl_libopen', JSON.stringify([...libOpen])); } catch (e) { } }, true);
  function buildLib() {
    if (libMode === 'inv') return buildInv();
    const q = ($('#pl-q').value || '').toLowerCase().trim();
    const order = (isTruss() ? window.PL.ORDER_TRUSS : window.PL.ORDER_SITE).concat([...new Set(LIB.map(l => l.cat))].filter(c => c !== 'Inventar' && !(window.PL.ORDER_SITE || []).includes(c)));
    let h = '';
    const hide = isTruss() ? ['Möbel & Gastro', 'Gelände & Gebäude', 'Gebäude (Wände, Türen)'] : [];
    order.filter(c => !hide.includes(c)).forEach(cat => {
      const items = LIB.filter(l => !l.inv && !(l.siteHid && !isTruss()) && l.cat === cat && (!q || l.name.toLowerCase().includes(q) || cat.toLowerCase().includes(q) || (l.kw || []).some(k => k.includes(q))));
      if (!items.length) return;
      const open = q || libOpen.has('s:' + cat);
      h += `<details class="pl-cat" data-k="s:${esc(cat)}" ${open ? 'open' : ''}><summary>${esc(cat)} <span>${items.length}</span></summary><div class="pl-grid">` +
        items.map(l => `<div class="pl-it" draggable="true" data-lib="${l.id}" title="${esc(l.name)} – ziehen oder anklicken">${thumb(l)}<div>${esc(l.name)}</div></div>`).join('') + '</div></details>';
    });
    if (q && groups.length) { const hits = invGroups().slice(0, 60); if (hits.length) h += `<details class="pl-cat" open><summary>Aus dem Inventar <span>${hits.length}</span></summary><div class="pl-grid">` + hits.map(g => { const l = regInv(g); return `<div class="pl-it" draggable="true" data-lib="${esc(l.id)}" title="${esc(g.name)}">${thumb(l)}<div>${esc(g.name)}</div></div>`; }).join('') + '</div></details>'; }
    $('#pl-lib').innerHTML = h || '<div class="muted" style="padding:12px;font-size:13px">Nichts gefunden.</div>';
  }
  $('#pl-q').addEventListener('input', buildLib);
  $('#pl-lib').addEventListener('dragstart', e => { const it = e.target.closest('[data-lib]'); if (!it) return; e.dataTransfer.setData('text/plain', 'lib:' + it.dataset.lib); e.dataTransfer.effectAllowed = 'copy'; });
  $('#pl-lib').addEventListener('click', e => { const it = e.target.closest('[data-lib]'); if (!it) return; if (v3 && window.PL3D && PL3D.isOpen()) { const t = PL3D.dropPoint ? PL3D.dropPoint() : PL3D.tgt(); place(it.dataset.lib, t.x, t.z); PL3D.sfx && PL3D.sfx('drop'); document.body.classList.remove('pl-show-l'); return; } if (vw !== 'top') { showToast('Zum Platzieren in die Draufsicht wechseln', 'info'); return; } const r = svg.getBoundingClientRect(), v = data.view; place(it.dataset.lib, (r.width / 2 - v.x) / v.z, (r.height / 2 - v.y) / v.z); document.body.classList.remove('pl-show-l'); });
  // Bibliothek → Plan ziehen auch ohne HTML5-Drag (Safari, Touch-Stifte): eigener Zeiger-Zug mit Vorschau, Loslassen löst ein Drop-Ereignis aus
  { let pd = null; const stop = () => { if (pd && pd.gh) pd.gh.remove(); pd = null; };
    $('#pl-lib').addEventListener('pointerdown', e => { if (e.button !== 0 || e.pointerType === 'touch') return; const it = e.target.closest('[data-lib]'); pd = it ? { id: it.dataset.lib, x: e.clientX, y: e.clientY, on: false, gh: null } : null; });
    $('#pl-lib').addEventListener('dragstart', stop); window.addEventListener('pointercancel', stop);
    window.addEventListener('pointermove', e => { if (!pd) return; if (!pd.on) { if (Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < 8) return; pd.on = true; pd.gh = document.createElement('div'); pd.gh.className = 'pd-ghost'; pd.gh.textContent = (MAP[pd.id] || {}).name || ''; document.body.appendChild(pd.gh); } pd.gh.style.left = (e.clientX + 12) + 'px'; pd.gh.style.top = (e.clientY + 12) + 'px'; });
    window.addEventListener('pointerup', e => { const d = pd; if (!d) return; const on = d.on; stop(); if (!on) return; const t = document.elementFromPoint(e.clientX, e.clientY); if (!t || t.closest('#pl-lib')) return;
      try { const dt = new DataTransfer(); dt.setData('text/plain', 'lib:' + d.id); t.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true })); } catch (er) { showToast('Ziehen nicht möglich – Symbol anklicken', 'info'); } }); }
  svg.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  svg.addEventListener('drop', e => { e.preventDefault(); if (vw !== 'top') { showToast('Zum Platzieren in die Draufsicht wechseln', 'info'); return; } const t = e.dataTransfer.getData('text/plain'); if (t.startsWith('lib:')) { const p = scr2w(e); place(t.slice(4), p[0], p[1]); } });
  function place(libId, x, y) {
    const l = MAP[libId]; if (!l) return;
    const o = { id: uid(), lib: libId, x: snapV(x), y: snapV(y), r: 0, w: l.w, h: l.h, label: l.text ? 'Text' : '' };
    if (l.seat) { o.sb = JSON.parse(JSON.stringify(l.seat)); PL.seat.fit(o); setTimeout(buildTools, 50); }
    if (l.inv) { if (!data.links[libId] && !l.isCase) data.links[libId] = l.inv; const g = groups.find(x => x.key === l.inv); data.invDefs = data.invDefs || {}; data.invDefs[libId] = { key: l.inv, name: l.name, cat: g ? g.cat : '', base: l.base, w: l.w, h: l.h, svg: l.svgObj || undefined }; }
    if (l.dmx) o.ch = l.ch || 1;
    if (l.port && PL.ports) PL.ports.fix(o);
    if (l.isCase && l.rack && !l.slots) setTimeout(() => loadCaseSlots(l.inv), 50);
    data.objects.push(o); if (isTruss() && l.tw) o.z = data.settings.trussH; else if (isTruss() && l.cls === 'tower') o.z = 0; if (data.settings.umbau && !l.text) o.st = 'n'; if (l.cp) trussSnap(o); else if (wallItem(l)) wallSnap(o); else { trussAttach(o); if (!rackSnap(o)) cableSnap(o); } snapMark = null; sel = new Set([o.id]); commit(); tab = 'obj'; refresh();
    if (l.text) { o.label = ''; setTimeout(() => { render(); editLabel('text', o, true); }, 30); }
  }


  // ───────── Inventar-Pipeline: jeder Artikel als Plan-Symbol ─────────
  let libMode = 'sym', symOv = {};
  const initials = n => { const w = String(n || '').replace(/[^\wÄÖÜäöüß ]+/g, ' ').trim().split(/\s+/).filter(Boolean); return (w.length > 1 ? w.slice(0, 3).map(x => x[0]).join('') : (w[0] || '').slice(0, 3)).toUpperCase(); };
  function resolveSym(g) {
    const ov = symOv[g.key];
    if (ov) { let svg = null; try { svg = ov.svg ? JSON.parse(ov.svg) : null; } catch (e) { } return { base: ov.base, w: ov.w, h: ov.h, svg, manual: true }; }
    const c = window.PL.classify(g.name, g.cat); return { base: c.base, w: c.w, h: c.h, svg: null, manual: false, matched: c.matched };
  }
  function regInv(g, forced) {
    const id = 'inv:' + g.key, d = forced || resolveSym(g), b = MAP[d.base] || MAP.gBox, w = d.w || b.w, h = d.h || b.h, ini = initials(g.name), sv = d.svg;
    const e = { id, name: g.name, cat: 'Inventar', layer: b.layer === 'notiz' ? 'licht' : b.layer, w: r2(w), h: r2(h), area: !g.isCase && !!(b.area || b.gen || sv), min: b.min || 0.05, z: b.z, pack: true, dmx: b.dmx, ch: b.ch, cls: b.cls, hz: b.hz, kg: b.kg, tw: b.tw, cp: b.cp, prof: b.prof, cap: b.cap, wi: b.wi,
      ic: g.isCase ? undefined : [g.cat || ''], isCase: !!g.isCase, kw: [], inv: g.key, svgObj: sv || null, base: d.base, manual: d.manual, matched: d.matched !== false,
      draw: sv ? (ww, hh) => `<svg x="${-ww / 2}" y="${-hh / 2}" width="${ww}" height="${hh}" viewBox="${sv.vb.join(' ')}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${sv.inner}</svg>` : (ww, hh) => b.draw(ww, hh, b.gen ? ini : '') };
    if (g.isCase && g.cd) { // Case: Maße aus dem Inventar (Länge × Breite × Höhe in cm), sonst aus den Rack-Daten, sonst Standard
      const cd = g.cd, rack = +cd.ru > 0, L = (+cd.l || (rack ? 60 : 80)) / 100, B = (+cd.b || (rack ? (+cd.rd || 45) + 10 : 60)) / 100, H = (+cd.h || (rack ? Math.round(+cd.ru * 4.45 + 12) : 60)) / 100;
      e.w = r2(L); e.h = r2(B); e.hz = r2(H); e.flight = true; e.photo = cd.img || ''; e.slots = cd.slots || null; e.rx = cd.rx || null; e.ru = +cd.ru || 0; e.ccolor = cd.color || ''; e.wheels = !!+cd.wh; e.rack = rack; e.contents = (cd.contents || []).slice(); e.area = false; e.cls = 'box'; delete e.sbk; }
    const old = MAP[id]; if (old) Object.assign(old, e); else { LIB.push(e); MAP[id] = e; }
    return MAP[id];
  }
  function regInvDefs(defs) {
    Object.entries(defs || {}).forEach(([id, d]) => { if (MAP[id] && MAP[id].inv) return; regInv({ key: d.key, name: d.name, cat: d.cat || '', isCase: /^c:/.test(d.key) }, { base: d.base, w: d.w, h: d.h, svg: d.svg || null, manual: !!d.svg, matched: true }); });
  }
  async function loadSymbols() { try { symOv = Object.fromEntries((await api.get('/api/plan-symbols')).map(r => [r.key, r])); } catch (e) { } }
  function invGroups() { const q = ($('#pl-q').value || '').toLowerCase().trim(); return groups.filter(g => !q || g.name.toLowerCase().includes(q) || g.cat.includes(q)); }
  function buildInv() {
    const el = $('#pl-lib'); if (!groups.length) { el.innerHTML = '<div class="muted" style="padding:12px;font-size:13px">Inventar wird geladen …</div>'; return; }
    const by = {}; invGroups().forEach(g => (by[g.cat || 'ohne Kategorie'] = by[g.cat || 'ohne Kategorie'] || []).push(g));
    const cats = Object.keys(by).sort((a, b) => a.localeCompare(b, 'de')), q = ($('#pl-q').value || '').trim();
    let h = `<div class="pl-invbar"><span>${groups.length} Artikel</span><button type="button" class="btn btn-secondary btn-sm" id="pl-symmap">Symbole zuordnen …</button></div>`;
    cats.forEach(c => {
      h += `<details class="pl-cat" data-k="i:${esc(c)}" ${q || libOpen.has('i:' + c) ? 'open' : ''}><summary>${esc(c)} <span>${by[c].length}</span></summary><div class="pl-grid">` + by[c].slice(0, 200).map(g => {
        const l = regInv(g); return `<div class="pl-it" draggable="true" data-lib="${esc(l.id)}" title="${esc(g.name)}${l.manual ? ' (Symbol manuell gewählt)' : l.matched ? '' : ' (allgemeine Vorlage – über „Symbole zuordnen“ ändern)'}">${thumb(l)}<div>${esc(g.name)}</div></div>`;
      }).join('') + '</div></details>';
    });
    if (q) { const ql = q.toLowerCase(), hits = LIB.filter(l => !l.inv && !(l.siteHid && !isTruss()) && (l.name.toLowerCase().includes(ql) || l.cat.toLowerCase().includes(ql) || (l.kw || []).some(k => k.includes(ql)))).slice(0, 60); if (hits.length) h += `<details class="pl-cat" open><summary>Aus der Bibliothek <span>${hits.length}</span></summary><div class="pl-grid">` + hits.map(l => `<div class="pl-it" draggable="true" data-lib="${l.id}" title="${esc(l.name)}">${thumb(l)}<div>${esc(l.name)}</div></div>`).join('') + '</div></details>'; }
    el.innerHTML = h || '<div class="muted" style="padding:12px;font-size:13px">Nichts gefunden.</div>';
  }
  $('#pl-modes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; libMode = b.dataset.mode; document.querySelectorAll('#pl-modes [data-mode]').forEach(x => x.classList.toggle('active', x === b)); $('#pl-q').placeholder = libMode === 'inv' ? 'Artikel suchen …' : 'Bibliothek durchsuchen …'; buildLib(); });
  $('#pl-lib').addEventListener('click', e => { if (e.target.closest('#pl-symmap')) openSymMap(); });
  function openSymMap() {
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Inventar-Symbole zuordnen</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form cb-modal"><div class="form-hint" style="margin:0 0 8px">Jeder Artikel bekommt automatisch ein Symbol (Erkennung über Name und Kategorie). Hier korrigierst du es: anderes Symbol wählen, Größe in Metern setzen oder ein eigenes SVG (Draufsicht, mit viewBox) einfügen.</div>
        <div class="pl-pl-grid"><input class="form-input" id="sm-q" placeholder="Artikel suchen …"><button type="button" class="btn btn-secondary btn-sm" id="sm-aiall" title="Für alle gefilterten Artikel ohne eigenes SVG ein Symbol per KI zeichnen">KI für alle</button><select class="form-input" id="sm-f"><option value="all">Alle</option><option value="gen">Nur allgemeine Vorlage (nicht erkannt)</option><option value="man">Nur manuell</option></select></div>
        <div class="pl-2" style="margin-top:8px;font-size:12px"><label style="font-size:12px">Hinweis für die KI (optional, gilt für den nächsten Klick auf „KI“)<input class="form-input" id="sm-hint" maxlength="200" placeholder="z. B. Linse mittig, Anschlüsse an der Rückseite, eher quadratisch"></label><label class="pl-chk" style="align-self:end"><input type="checkbox" id="sm-refine" checked> Qualitätsprüfung (2. Durchlauf, etwas teurer)</label></div><div id="sm-list" class="pl-smlist"></div></div>
      <div class="modal-footer"><button type="button" class="btn btn-primary" data-close>Fertig</button></div>`);
    m.querySelector('.modal').style.maxWidth = '860px';
    const opts = (() => { const by = {}; LIB.filter(l => !l.inv).forEach(l => (by[l.cat] = by[l.cat] || []).push(l)); return Object.keys(by).map(c => `<optgroup label="${esc(c)}">${by[c].map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</optgroup>`).join(''); })();
    const draw = () => {
      const q = m.querySelector('#sm-q').value.toLowerCase().trim(), f = m.querySelector('#sm-f').value;
      const rows = groups.filter(g => (!q || g.name.toLowerCase().includes(q) || g.cat.includes(q)) && (f === 'all' || (f === 'man' ? symOv[g.key] : (!symOv[g.key] && regInv(g).matched === false)))).slice(0, 60);
      m.querySelector('#sm-list').innerHTML = rows.map(g => { const l = regInv(g); return `<div class="pl-smrow" data-k="${esc(g.key)}"><div class="pl-smth">${thumb(l)}</div><div class="pl-smname"><b>${esc(g.name)}</b><span>${esc(g.cat || '')}${l.manual ? ' · manuell' : l.matched ? ' · erkannt' : ' · allgemeine Vorlage'}</span></div>
        <select class="form-input sm-base">${opts.replace(`value="${l.base}"`, `value="${l.base}" selected`)}</select><input class="form-input sm-w" type="number" step="0.05" min="0.03" placeholder="B m" value="${symOv[g.key] && symOv[g.key].w || ''}" title="Breite in m"><input class="form-input sm-h" type="number" step="0.05" min="0.03" placeholder="T m" value="${symOv[g.key] && symOv[g.key].h || ''}" title="Tiefe in m"><button class="btn btn-ghost btn-sm sm-svg" title="Eigenes SVG einfügen">SVG</button><button class="btn btn-ghost btn-sm sm-ai" title="Symbol per KI zeichnen lassen">KI</button>${symOv[g.key] ? '<button class="btn btn-ghost btn-sm sm-reset" title="Automatisch">↺</button>' : ''}</div>`; }).join('') || '<div class="muted" style="padding:12px">Keine Artikel.</div>';
    };
    m.querySelector('#sm-q').addEventListener('input', draw); m.querySelector('#sm-f').addEventListener('change', draw); draw();
    const aiGen = async (k, btn) => {
      const g = groups.find(x => x.key === k); if (!g) return true; const l = regInv(g), cur = symOv[k] || {};
      if (btn) { btn.disabled = true; btn.textContent = '…'; }
      try { const bb = MAP[cur.base || l.base], ww = cur.w || l.w || (bb && bb.w) || 0.5, hh = cur.h || l.h || (bb && bb.h) || 0.5; let ref = ''; try { if (bb && !(cur.svg)) ref = `<svg viewBox="${-ww / 2} ${-hh / 2} ${ww} ${hh}">${bb.draw(ww, hh, '')}</svg>`.replace(/url\(#\w+\)/g, '#d9dce1'); } catch (e) { }
      await api.post('/api/plan-symbols/' + encodeURIComponent(k) + '/ai', { name: g.name, cat: g.cat, base: cur.base || l.base, w: ww, h: hh, ref: ref.slice(0, 5000), hint: btn ? ((m.querySelector('#sm-hint') || {}).value || '') : '', refine: !!(m.querySelector('#sm-refine') || {}).checked }); await loadSymbols(); regInv(g); draw(); refresh(); return true; }
      catch (e) { showToast(e.message || 'KI-Symbol fehlgeschlagen', 'error'); if (btn) { btn.disabled = false; btn.textContent = 'KI'; } return false; }
    };
    m.querySelector('#sm-aiall').addEventListener('click', async e => {
      const b = e.currentTarget, rows = [...m.querySelectorAll('#sm-list [data-k]')].map(r => r.dataset.k).filter(k => !(symOv[k] && symOv[k].svg));
      if (!rows.length) return showToast('Keine passenden Artikel in der Liste.', 'info');
      if (!await askConfirm(rows.length + ' Symbole per KI zeichnen lassen? Das verbraucht API-Guthaben (wenige Cent).')) return;
      b.disabled = true; let n = 0;
      for (const k of rows) { b.textContent = 'KI ' + (++n) + '/' + rows.length; if (!(await aiGen(k, null))) break; }
      b.disabled = false; b.textContent = 'KI für alle';
    });
    const save = async (key, patch) => {
      const cur = symOv[key] || {}, g = groups.find(x => x.key === key), auto = g ? window.PL.classify(g.name, g.cat) : {};
      const body = { base: patch.base || cur.base || auto.base || 'gBox', w: patch.w !== undefined ? patch.w : cur.w, h: patch.h !== undefined ? patch.h : cur.h };
      if (patch.svg) body.svg = patch.svg; else if (cur.svg && patch.base === undefined) body.keepSvg = true;
      try { await api.put('/api/plan-symbols/' + encodeURIComponent(key), body); await loadSymbols(); groups.forEach(x => { if (x.key === key) regInv(x); }); draw(); refresh(); } catch (e) { showToast(e.message || 'Speichern fehlgeschlagen', 'error'); }
    };
    m.querySelector('#sm-list').addEventListener('change', e => { const row = e.target.closest('[data-k]'); if (!row) return; const k = row.dataset.k;
      if (e.target.classList.contains('sm-base')) save(k, { base: e.target.value, svg: null }); else if (e.target.classList.contains('sm-w')) save(k, { w: +e.target.value || null }); else if (e.target.classList.contains('sm-h')) save(k, { h: +e.target.value || null }); });
    m.querySelector('#sm-list').addEventListener('click', async e => { const row = e.target.closest('[data-k]'); if (!row) return; const k = row.dataset.k;
      if (e.target.closest('.sm-reset')) { await api.del('/api/plan-symbols/' + encodeURIComponent(k)); delete symOv[k]; groups.forEach(x => { if (x.key === k) regInv(x); }); draw(); refresh(); }
      if (e.target.closest('.sm-ai')) { await aiGen(k, e.target.closest('.sm-ai')); }
      if (e.target.closest('.sm-svg')) { askPrompt('SVG der Draufsicht einfügen\n\nNur einfache Formen, mit viewBox.', '', { label: 'Übernehmen' }).then(t => { if (t && t.trim()) save(k, { svg: t.trim() }); }); } });
  }

  // ───────── Werkzeuge ─────────
  const TOOLS = [['select', 'Auswählen', 'V'], ['hand', 'Verschieben', 'H'], ['cable', 'Kabel', 'K'], ['wall', 'Wand', 'W'], ['dim', 'Messen', 'M'], ['text', 'Text', 'T']];
  const ICONS = {
    select: '<path d="M6 3l12 9-5.5 1.2L10 19z"/>',
    hand: '<path d="M8 12V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7a7 7 0 01-7 7h-.5a6 6 0 01-5-2.7L3 14a1.5 1.5 0 012.6-1.5L8 15"/>',
    cable: '<path d="M4 18c5 0 4-12 8-12s3 12 8 12"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="18" r="1.6"/>',
    wall: '<rect x="3" y="8" width="18" height="8"/><path d="M7 8l-4 4M12 8l-8 8M17 8l-8 8M21 8l-8 8M21 13l-3 3"/>',
    dim: '<path d="M4 12h16M4 8v8M20 8v8M7 10l-3 2 3 2M17 10l3 2-3 2"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    lib: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',
    undo: '<path d="M9 8H5V4"/><path d="M5 8a8 8 0 11-1 6"/>', redo: '<path d="M15 8h4V4"/><path d="M19 8a8 8 0 10 1 6"/>',
    dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>', rot: '<path d="M20 11a8 8 0 10-2.3 6"/><path d="M20 4v7h-7"/>',
    flip: '<path d="M12 3v18"/><path d="M8 7L3 12l5 5zM16 7l5 5-5 5z"/>', group: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M11 7h3a2 2 0 012 2v4"/>',
    ungroup: '<rect x="3" y="3" width="8" height="8" rx="1" stroke-dasharray="2 2"/><rect x="13" y="13" width="8" height="8" rx="1" stroke-dasharray="2 2"/>', del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    zin: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8v6M8 11h6"/>', zout: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M8 11h6"/>', fit: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><rect x="9" y="9" width="6" height="6"/>',
    grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>', snap: '<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
    speaker: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7.5" r="1"/>', export: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 13v6h14v-6"/>' };
  let ctrlSig = '';
  const ctrlSigNow = () => tool + '|' + [...sel].join(',');
  const anyGrouped = () => [...sel].some(id => (objById(id) || {}).grp);
  const canGroup = () => sel.size > 1 && new Set([...sel].map(id => (objById(id) || {}).grp || id)).size > 1;
  // Ausrichten und Verteilen als Symbolleiste (wie Illustrator), erscheint ab zwei gewählten Objekten
  const AL_IC = {
    alL: '<path d="M2 1.5v13"/><rect x="4.5" y="3.5" width="9" height="3" rx=".6"/><rect x="4.5" y="9.5" width="5" height="3" rx=".6"/>',
    alCx: '<path d="M8 1.5v13"/><rect x="3" y="3.5" width="10" height="3" rx=".6"/><rect x="5" y="9.5" width="6" height="3" rx=".6"/>',
    alR: '<path d="M14 1.5v13"/><rect x="2.5" y="3.5" width="9" height="3" rx=".6"/><rect x="6.5" y="9.5" width="5" height="3" rx=".6"/>',
    alT: '<path d="M1.5 2h13"/><rect x="3.5" y="4.5" width="3" height="9" rx=".6"/><rect x="9.5" y="4.5" width="3" height="5" rx=".6"/>',
    alCy: '<path d="M1.5 8h13"/><rect x="3.5" y="3" width="3" height="10" rx=".6"/><rect x="9.5" y="5" width="3" height="6" rx=".6"/>',
    alB: '<path d="M1.5 14h13"/><rect x="3.5" y="2.5" width="3" height="9" rx=".6"/><rect x="9.5" y="6.5" width="3" height="5" rx=".6"/>',
    distx: '<path d="M1.5 2v12M14.5 2v12"/><rect x="6.5" y="4.5" width="3" height="7" rx=".6"/>',
    disty: '<path d="M2 1.5h12M2 14.5h12"/><rect x="4.5" y="6.5" width="7" height="3" rx=".6"/>',
    gapx: '<rect x="1.5" y="4" width="3.5" height="8" rx=".6"/><rect x="11" y="4" width="3.5" height="8" rx=".6"/><path d="M6 8h4M7 6.5 5.8 8 7 9.5M9 6.5 10.2 8 9 9.5"/>',
    gapy: '<rect x="4" y="1.5" width="8" height="3.5" rx=".6"/><rect x="4" y="11" width="8" height="3.5" rx=".6"/><path d="M8 6v4M6.5 7 8 5.8 9.5 7M6.5 9 8 10.2 9.5 9"/>'
  };
  const AL_T = { alL: 'Links ausrichten', alCx: 'Horizontal zentrieren', alR: 'Rechts ausrichten', alT: 'Oben ausrichten', alCy: 'Vertikal zentrieren', alB: 'Unten ausrichten', distx: 'Gleiche Abstände horizontal', disty: 'Gleiche Abstände vertikal', gapx: 'Fester Abstand horizontal …', gapy: 'Fester Abstand vertikal …' };
  const alignOn = () => [...sel].map(objById).filter(o => o && !isWallObj(o)).length;
  const alignStrip = () => { const n = alignOn(); if (n < 2) return ''; const b = k => `<button type="button" class="btn btn-ghost btn-sm pl-alb" data-act="${k}" title="${AL_T[k]}" aria-label="${AL_T[k]}" ${/^(distx|disty)$/.test(k) && n < 3 ? 'disabled' : ''}><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${AL_IC[k]}</svg></button>`;
    return `<span class="pl-al" role="group" aria-label="Ausrichten und verteilen">${['alL', 'alCx', 'alR', 'alT', 'alCy', 'alB'].map(b).join('')}<i class="pl-als"></i>${['distx', 'disty', 'gapx', 'gapy'].map(b).join('')}</span>`; };
  function selCtrl() {
    const n = sel.size;
    return `<span class="pl-ctx">${n} ausgewählt</span>${alignStrip()}<button type="button" class="btn btn-secondary btn-sm" data-act="dup" title="Strg+D">Duplizieren</button><button type="button" class="btn btn-secondary btn-sm" data-act="rot" title="R">Drehen 90°</button><button type="button" class="btn btn-secondary btn-sm" data-act="flipx" title="X">Spiegeln</button>${canGroup() ? '<button type="button" class="btn btn-secondary btn-sm" data-act="group">Gruppieren</button>' : ''}${anyGrouped() ? '<button type="button" class="btn btn-secondary btn-sm" data-act="ungroup">Gruppierung aufheben</button>' : ''}<button type="button" class="btn btn-ghost btn-sm" data-act="del" style="color:var(--red-text)" title="Entf">Löschen</button><button type="button" class="btn btn-ghost btn-sm pl-more" data-more title="Alle Befehle für die Auswahl (auch per Rechtsklick)">Mehr …</button>`;
  }
  function buildTools() {
    const rb = (k, n, o = {}) => `<button type="button" class="pl-rt ${o.on ? 'on' : ''}" ${o.tool ? `data-tool="${k}"` : `data-act="${k}"`} ${o.off ? 'disabled' : ''} title="${n}${o.h ? ' (' + o.h + ')' : ''}" aria-label="${n}"><svg viewBox="0 0 24 24">${ICONS[o.ic || k]}</svg>${o.h && o.tool ? `<b>${o.h}</b>` : ''}</button>`, sep = '<span class="pl-rsep"></span>', ns = !sel.size;
    // Linke Leiste: nur Zeichenwerkzeuge und Zoom. Bearbeiten-Befehle stehen in der Kontextleiste oben, im Menü „Objekt“ und im Rechtsklick.
    $('#pl-rail').innerHTML = TOOLS.filter(x => !isTruss() || x[0] !== 'wall').map(([k, n, h]) => rb(k, n, { tool: 1, h, on: tool === k })).join('') + `<span class="pl-rsep pl-r2d"></span>` + rb('zin', 'Hineinzoomen') + rb('zout', 'Herauszoomen') + rb('fit', 'Alles zeigen', { h: 'F' }) +
      `<span class="pl-rbot"></span>` + rb('full', 'Vollbild', { on: !!(document.fullscreenElement || document.webkitFullscreenElement) }) + rb('tog-l', 'Bibliothek ein/aus', { ic: 'lib' }) + rb('tog-r', 'Eigenschaften ein/aus', { ic: 'panel' });
    const ctx = sel.size && tool === 'select' ? selCtrl() : `<span class="pl-ctx">${(TOOLS.find(x => x[0] === tool) || [0, 'Auswählen'])[1]}</span><span class="form-hint">${TOOL_HINT[tool] || ''}</span>`;
    $('#pl-tools').innerHTML = `<div class="pl-views">${(isTruss() ? VIEWS : [['top', '2D']]).concat([['3d', '3D']]).map(([k, n]) => `<button type="button" class="pl-vw ${(k === '3d' ? v3 : !v3 && vw === k) ? 'on' : ''}" data-view="${k}">${n}</button>`).join('')}</div><span class="pl-sep"></span>` + ctx +
      (tool === 'cable' ? cabStepHtml() + '<span class="pl-sep"></span>' + cabBarHtml() : '') +
      (tool === 'dim' ? `<span class="pl-sep"></span><label class="pl-chk">Markierung<select class="form-input pl-wt" id="pl-dtick">${[['slash', 'Schräg'], ['arrow', 'Pfeil'], ['dot', 'Punkt']].map(([k, n]) => `<option value="${k}" ${dimDef().tick === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="pl-chk">Einheit<select class="form-input pl-wt" id="pl-dunit">${['m', 'cm', 'mm'].map(k => `<option ${dimDef().unit === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label class="pl-chk">Nachkomma<select class="form-input pl-wt" id="pl-ddec">${[0, 1, 2, 3].map(k => `<option ${dimDef().dec === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label><button type="button" class="btn btn-secondary btn-sm" data-act="autodim" title="Gesamtlänge und -breite aller Wände bemaßen">Außenmaße</button>` : '') +
      (tool === 'wall' ? `<span class="pl-sep"></span>${wallOpts()}<label class="pl-chk">Dicke (m)<input class="form-input pl-wt" id="pl-wallt" type="number" step="0.01" min="0.05" max="1.5" value="${data.settings.wallT}"></label>` : '') +
      (isTruss() ? `<span class="pl-sep"></span><label class="pl-chk" title="Unterkante der Traversen beim Platzieren">UK<input class="form-input pl-wt" id="pl-trh" type="number" step="0.25" min="0" value="${data.settings.trussH}"></label><label class="pl-chk" title="Hallenhöhe / Hängepunkthöhe">Dach<input class="form-input pl-wt" id="pl-roof" type="number" step="0.5" min="1" value="${data.settings.roofH}"></label>` : '') +
      `<span class="pl-fang"><label class="pl-chk" title="Raster im Plan anzeigen"><input type="checkbox" id="pl-grid" ${data.settings.grid ? 'checked' : ''}> Raster</label><label class="pl-chk" title="Fangraster beim Zeichnen und Verschieben (Alt hält das Einrasten kurz aus)"><input type="checkbox" id="pl-snap" ${data.settings.snap ? 'checked' : ''}> Einrasten</label><select class="form-input pl-wt" id="pl-gstep" title="Fangraster beim Zeichnen und Verschieben (Alt hält das Einrasten kurz aus)">${[[0.05, '5 cm'], [0.1, '10 cm'], [0.25, '25 cm'], [0.5, '50 cm'], [1, '1 m']].map(([v, n]) => `<option value="${v}" ${step() === v || (!data.settings.snap && (+data.settings.gridStep || (isTruss() ? 0.25 : 0.1)) === v) ? 'selected' : ''}>${n}</option>`).join('')}</select></span>`;
    ctrlSig = ctrlSigNow();
  }
  const TOOL_HINT = { select: 'Klicken wählt aus · Doppelklick bearbeitet · Rechtsklick zeigt alle Befehle', hand: 'Ziehen verschiebt die Ansicht · Doppelklick zeigt alles', cable: 'Punkte klicken · Doppelklick oder Rechtsklick beendet', wall: 'Punkte klicken · Doppelklick oder Rechtsklick beendet', dim: 'Zwei Punkte klicken', text: 'In den Plan klicken und schreiben' };
  // Menüs (Datei, Bearbeiten, Ansicht, Objekt) und Kontextmenü
  const SEATFL = [['row', 'Reihen'], ['seat', 'Plätze'], ['tab', 'Tische'], ['name', 'Namen'], ['dim', 'Maße']];
  const chk = (id, n, on) => ({ chk: id, n, on });
  function menuItems(k) {
    const ns = !sel.size, seats = data.objects.some(o => o.sb && onFl(o)), sl = Object.assign({}, PL.seat.FL, data.settings.sl);
    if (k === 'file') return [['bgimport', 'Plan importieren …'], ['bgtrace', 'Plan erkennen (KI) …'], '-', ['presets', 'Vorlagen (Presets) …'], '-', ['export', 'Exportieren: Plot / Bericht …', 'Strg+P'], isTruss() ? null : ['acoustic', 'Beschallung öffnen', 'B']];
    if (k === 'edit') return [['undo', 'Rückgängig', 'Strg+Z'], ['redo', 'Wiederholen', 'Strg+Y'], '-', ['selall', 'Alles auswählen', 'Strg+A'], ['copy', 'Kopieren', 'Strg+C', ns], ['paste', 'Einfügen', 'Strg+V', !clip], ['dup', 'Duplizieren', 'Strg+D', ns], ['del', 'Löschen', 'Entf', ns]];
    if (k === 'view') return [chk('pl-free', 'Ganz freies Bewegen (kein Einrasten)', data.settings.freeMove === true), chk('pl-grid', 'Raster', data.settings.grid), chk('pl-guides', 'Hilfslinien (Verschieben und Zeichnen)', data.settings.sguides !== false), chk('pl-snap', 'Einrasten am Raster', data.settings.snap), '#Einrasten an Punkten', chk('pl-sx-Ec', 'Ecken', data.settings.sxEc !== false), chk('pl-sx-Mi', 'Mitten', data.settings.sxMi !== false), chk('pl-sx-We', 'Wandenden', data.settings.sxWe !== false), chk('pl-sn-km', 'Kantenmitten', data.settings.snKm === true), chk('pl-sn-kp', 'Kabel- und Maßpunkte', data.settings.snKp === true), chk('pl-sn-bx', 'Boxen aus der Beschallung', data.settings.snBx !== false),
      '#Einrasten an Objekten', chk('pl-sx-Hs', 'Geräte mittig auf Tische und Pulte', data.settings.sxHs !== false), chk('pl-sx-St', 'Aufeinander stapeln (3D-Höhe)', data.settings.sxSt !== false), chk('pl-sx-Gp', 'Gleiche Abstände', data.settings.sxGp !== false), chk('pl-sx-Wd', 'Türen und Fenster in Wände', data.settings.sxWd !== false), chk('pl-sx-Tr', 'Traversen-Anschlüsse', data.settings.sxTr !== false), chk('pl-sx-Sm', 'Gleiche Teile aneinander', data.settings.sxSm !== false), chk('pl-sx-Cb', 'Adapter an Kabel', data.settings.sxCb !== false), chk('pl-sx-Rk', '19"-Geräte in Serverschrank', data.settings.sxRk !== false), '#Beschriftung', chk('pl-callouts', 'Beschriftungs-Bubbles zeigen', data.settings.callouts !== false), isTruss() ? null : chk('pl-umbau', 'Umbau-Ansicht (Bestand / Neu / Abbruch)', data.settings.umbau), ...(seats ? ['#Bestuhlung anzeigen', ...SEATFL.map(([f, n]) => chk('pl-sl-' + f, n, sl[f]))] : []), '-', ['fit', 'Alles zeigen', 'F'], ['tog-l', 'Bibliothek ein/aus'], ['tog-r', 'Bedienfelder ein/aus'], ['focus', 'Fokus: alle Leisten aus/ein', 'H'], chk('pl-fullscr', 'Vollbild (Browserleiste ausblenden)', !!(document.fullscreenElement || document.webkitFullscreenElement)), '-', chk('pl-sd', 'Stream Deck verbinden', window.SDLink && SDLink.enabled()), ['sd-setup', 'Stream Deck einrichten …']];
    if (k === 'win') { const P = window.PLPanels; if (!P) return []; const m = (b, n) => (b ? '✓  ' : '      ') + n; return [['winl', m(P.shown('l'), 'Bibliothek')], ['winr', m(P.shown('r'), 'Bedienfelder')], '-', ['windock', 'Alle Fenster andocken'], ['winreset', 'Fenster zurücksetzen']]; }
    if (k === 'obj') return [['rot', 'Drehen 90°', 'R', ns], ['rotl', 'Drehen −90°', 'Umschalt+R', ns], ['cotog', 'Beschriftung als Bubble ein/aus', '', ns], ['flipx', 'Horizontal spiegeln', 'X', ns], ['flipy', 'Vertikal spiegeln', 'Y', ns], '-', ['front', 'In den Vordergrund', '', ns], ['fwd', 'Eine Ebene nach vorn', '', ns], ['bwd', 'Eine Ebene nach hinten', '', ns], ['back', 'In den Hintergrund', '', ns], '-', ['alL', 'Links ausrichten', '', alignOn() < 2], ['alCx', 'Horizontal zentrieren', '', alignOn() < 2], ['alR', 'Rechts ausrichten', '', alignOn() < 2], ['alT', 'Oben ausrichten', '', alignOn() < 2], ['alCy', 'Vertikal zentrieren', '', alignOn() < 2], ['alB', 'Unten ausrichten', '', alignOn() < 2], ['distx', 'Gleiche Abstände horizontal', '', alignOn() < 3], ['disty', 'Gleiche Abstände vertikal', '', alignOn() < 3], ['gapx', 'Abstand festlegen horizontal …', '', alignOn() < 2], ['gapy', 'Abstand festlegen vertikal …', '', alignOn() < 2], '-', ['group', 'Gruppieren', '', !canGroup()], ['ungroup', 'Gruppierung aufheben', '', !anyGrouped()], '-', ['parallel', 'Parallel versetzen', 'P', tool !== 'select'], ['autodim', 'Außenmaße der Wände'], ['merge', 'Flächen vereinen', 'U', areaSel().length < 2], '-', ['replace', 'Ersetzen durch …', '', !swappable().length]];
    if (k === 'ctx-sel') { const one = sel.size === 1 ? objById([...sel][0]) : null, nm = one ? ((one.label && String(one.label).trim()) || (MAP[one.lib] || {}).name || 'Objekt') : sel.size + ' Objekte';
      return ['#' + nm, ['props', 'Eigenschaften zeigen'], ['cotog', 'Beschriftung als Bubble ein/aus'], '-', ['dup', 'Duplizieren', 'Strg+D'], ['copy', 'Kopieren', 'Strg+C'], clip ? ['paste', 'Einfügen', 'Strg+V'] : null, '-', ['rot', 'Drehen 90°', 'R'], ['rotl', 'Drehen −90°', 'Umschalt+R'], ['flipx', 'Horizontal spiegeln', 'X'], ['flipy', 'Vertikal spiegeln', 'Y'],
        ...(alignOn() >= 2 ? ['#Ausrichten', ['alL', 'Links ausrichten'], ['alCx', 'Horizontal zentrieren'], ['alR', 'Rechts ausrichten'], ['alT', 'Oben ausrichten'], ['alCy', 'Vertikal zentrieren'], ['alB', 'Unten ausrichten'], alignOn() >= 3 ? ['distx', 'Gleiche Abstände horizontal'] : null, alignOn() >= 3 ? ['disty', 'Gleiche Abstände vertikal'] : null] : []),
        '#Reihenfolge', ['front', 'In den Vordergrund'], ['fwd', 'Eine Ebene nach vorn'], ['bwd', 'Eine Ebene nach hinten'], ['back', 'In den Hintergrund'],
        (canGroup() || anyGrouped() || swappable().length) ? '-' : null, canGroup() ? ['group', 'Gruppieren'] : null, anyGrouped() ? ['ungroup', 'Gruppierung aufheben'] : null, swappable().length ? ['replace', 'Ersetzen durch …'] : null, '-', ['del', 'Löschen', 'Entf']]; }
    if (k === 'ctx-empty') return ['#Plan', ['paste', 'Einfügen', 'Strg+V', !clip], ['selall', 'Alles auswählen', 'Strg+A'], ['fit', 'Alles zeigen', 'F'], '-', ['undo', 'Rückgängig', 'Strg+Z'], ['redo', 'Wiederholen', 'Strg+Y'], '-', chk('pl-grid', 'Raster', data.settings.grid), chk('pl-snap', 'Einrasten', data.settings.snap)];
    return [];
  }
  function menuHtml(k) {
    return menuItems(k).filter(Boolean).map(it => it === '-' ? '<div class="pl-ms"></div>' : typeof it === 'string' ? `<div class="pl-mh">${esc(it.slice(1))}</div>` : it.chk ? `<label class="pl-mi"><input type="checkbox" id="${it.chk}" ${it.on ? 'checked' : ''}><span>${esc(it.n)}</span></label>` : `<button type="button" class="pl-mi" data-act="${it[0]}" ${it[3] ? 'disabled' : ''}><span>${esc(it[1])}</span>${it[2] ? `<kbd>${it[2]}</kbd>` : ''}</button>`).join('');
  }
  // Vollbild: blendet die Browserleiste aus, ohne dass man die Tastenkombination kennen muss
  function toggleFullscreen() { const d = document; try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const e = d.documentElement; (e.requestFullscreen || e.webkitRequestFullscreen).call(e); } } catch (x) { showToast('Vollbild ist in diesem Browser nicht verfügbar.', 'warning'); } closeMenus(); }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { const b = document.querySelector('#pl-rail [data-act="full"]'); if (b) b.classList.toggle('on', !!(document.fullscreenElement || document.webkitFullscreenElement)); }));
  let menuOpen = null;
  const UZ = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uz')) || 1; // Menüs liegen im skalierten Raum: Koordinaten durch den Faktor teilen
  function closeMenus() { menuOpen = null; $('#pl-dd').hidden = true; $('#pl-cm').hidden = true; document.querySelectorAll('.pl-mb.on').forEach(b => b.classList.remove('on')); }
  function openMenu(btn) {
    const k = btn.dataset.menu, dd = $('#pl-dd'), r = btn.getBoundingClientRect(); closeMenus(); menuOpen = k; btn.classList.add('on');
    dd.innerHTML = menuHtml(k); dd.hidden = false; const z = UZ(), top = r.bottom + 4; dd.style.top = top / z + 'px'; dd.style.maxHeight = Math.max(160, innerHeight - top - 10) / z + 'px'; dd.style.left = Math.max(8, Math.min(r.left, innerWidth - dd.offsetWidth * z - 8)) / z + 'px'; // passt sich dem Display an, sonst scrollt das Menü
  }
  function openCtx(x, y, k) {
    const m = $('#pl-cm'); closeMenus(); m.innerHTML = menuHtml(k); m.hidden = false;
    const z = UZ(); m.style.maxHeight = (innerHeight - 16) / z + 'px'; const w = m.offsetWidth * z, h = m.offsetHeight * z; m.style.left = Math.min(x, innerWidth - w - 8) / z + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) / z + 'px';
  }
  function zoomBy(f) { const v = data.view, r = svg.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, wx = (cx - v.x) / v.z, wy = (cy - v.y) / v.z; v.z = Math.max(2, Math.min(800, v.z * f)); v.x = cx - wx * v.z; v.y = cy - wy * v.z; render(); }
  function runAct(a) {
    closeMenus();
    const fx = {
      replace: () => replaceDialog(), merge: () => mergeAreas(),
      patch: () => { const o = objById([...sel][0]); if (DK(o)) patchDialog(o); },
      cotog: () => { const os = [...sel].map(objById).filter(q => q && MAP[q.lib] && !MAP[q.lib].text); const all = os.length && os.every(q => q.co); os.forEach(q => { if (all) delete q.co; else q.co = q.co || true; }); commit(); refresh(); if (v3 && window.PL3D && PL3D.rebuild) PL3D.rebuild(); },
      full: () => toggleFullscreen(),
      focus: () => { const b = document.body, all = b.classList.contains('pl-hide-l') && b.classList.contains('pl-hide-r'); b.classList.toggle('pl-hide-l', !all); b.classList.toggle('pl-hide-r', !all); render(); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); },
      winl: () => { document.body.classList.toggle(innerWidth <= 1000 ? 'pl-show-l' : 'pl-hide-l'); render(); }, winr: () => { document.body.classList.toggle(innerWidth <= 1000 ? 'pl-show-r' : 'pl-hide-r'); render(); }, windock: () => PLPanels.dockAll(), winreset: () => PLPanels.reset(),
      front: () => orderSel('front'), back: () => orderSel('back'), fwd: () => orderSel('fwd'), bwd: () => orderSel('bwd'), dup: () => duplicateSel(), rot: () => rotateSel(90), rotl: () => rotateSel(-90), flipx: () => flipSel('fx'), flipy: () => flipSel('fy'),
      group: () => groupSel(), ungroup: () => ungroupSel(), del: () => deleteSel(), copy: () => copySel(), paste: () => startPaste(), ...Object.fromEntries(['alL', 'alCx', 'alR', 'alT', 'alCy', 'alB', 'distx', 'disty', 'gapx', 'gapy'].map(a => [a, () => arrange(a)])), undo: () => undo(), redo: () => redo(),
      selall: () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true })),
      fit: () => (v3 ? PL3D.fit() : fit()), autodim: () => autoDims(), bgimport: () => importBg(), bgtrace: () => traceImport(), presets: () => $('#pl-presets').click(), export: () => $('#pl-plot').click(),
      acoustic: () => openAcoustic(), parallel: () => startParallel(), props: () => { tab = 'obj'; renderPanel(); },
      zin: () => zoomBy(1.25), zout: () => zoomBy(0.8), gridtog: () => { data.settings.grid = !data.settings.grid; markDirty(); render(); buildTools(); }, snaptog: () => { data.settings.snap = !data.settings.snap; markDirty(); render(); buildTools(); },
      'sd-setup': async () => { let k = ''; try { k = (await api.get('/api/sd/info')).key; } catch (e) { return showToast('Stream Deck: ' + e.message, 'error'); }
        const L = (d, n) => `<a class="btn btn-secondary" style="margin:4px 6px 4px 0" href="/sd/plugin/${d}?key=${encodeURIComponent(k)}">${n}</a>`;
        const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Stream Deck einrichten</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="modal-form"><div class="form-hint" style="margin:0 0 8px">1. Plugin für dein Gerät laden und doppelklicken. Die Adresse dieses WaWi und der Schlüssel sind schon eingebaut. 2. Unter Ansicht „Stream Deck verbinden“ anhaken. 3. Das Profil legt sich bei der Installation an.</div><div>${L('xl', 'Stream Deck XL (32 Tasten)')}${L('15', 'Stream Deck (15 Tasten)')}${L('mini', 'Stream Deck Mini (6 Tasten)')}</div><div class="form-hint" style="margin-top:8px">Nur eins der drei Plugins installieren. Die Verbindung läuft verschlüsselt über dieselbe Adresse wie das WaWi. Der Schlüssel gehört nur in Plugins, die du selbst geladen hast.</div></div><div class="modal-footer"><button type="button" class="btn btn-primary" data-close>Fertig</button></div>`); },
      'tog-l': () => { document.body.classList.toggle(innerWidth <= 1000 ? 'pl-show-l' : 'pl-hide-l'); render(); },
      'tog-r': () => { document.body.classList.toggle(innerWidth <= 1000 ? 'pl-show-r' : 'pl-hide-r'); render(); } }[a];
    if (fx) fx();
  }
  $('#pl-menus').addEventListener('click', e => { const b = e.target.closest('.pl-mb'); if (b) { if (menuOpen === b.dataset.menu) closeMenus(); else openMenu(b); return; } const it = e.target.closest('[data-act]'); if (it && !it.disabled) runAct(it.dataset.act); });
  $('#pl-menus').addEventListener('mouseover', e => { const b = e.target.closest('.pl-mb'); if (b && menuOpen && menuOpen !== b.dataset.menu) openMenu(b); });
  $('#pl-cm').addEventListener('click', e => { const it = e.target.closest('[data-act]'); if (it && !it.disabled) runAct(it.dataset.act); });
  $('#pl-rail').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) return setTool(b.dataset.tool); const a = e.target.closest('[data-act]'); if (a) runAct(a.dataset.act); });
  $('#pl-rail').addEventListener('dblclick', e => { if (e.target.closest('[data-tool="hand"]')) fit(); });
  document.addEventListener('pointerdown', e => { if (menuOpen === null && $('#pl-cm').hidden) return; if (!e.target.closest('#pl-dd, #pl-cm, .pl-mb')) closeMenus(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (menuOpen !== null || !$('#pl-cm').hidden)) { closeMenus(); e.stopImmediatePropagation(); } }, true);
  $('#pl-tools').addEventListener('click', e => {
    if (e.target.closest('#pl-rdet')) { const n = detectRooms(); if (n < 0) showToast('Keine Wände vorhanden.', 'error'); else if (!n) showToast('Keine neuen geschlossenen Räume gefunden. Sind die Wände rundum geschlossen?', 'error'); else { commit(); showToast(n + ' Raum/Räume angelegt.', 'success'); roomSel = (roomsOn().slice(-1)[0] || {}).id || null; buildTools(); refresh(); } return; }
    const mo = e.target.closest('[data-more]'); if (mo) { const r = mo.getBoundingClientRect(); return openCtx(r.left, r.bottom + 4, 'ctx-sel'); }
    const act = e.target.closest('[data-act]'); if (act) return runAct(act.dataset.act);
    const vb = e.target.closest('[data-view]'); if (vb) { if (vb.dataset.view === '3d') return v3 ? set3D(false) : set3D(true); if (v3) set3D(false); return setView(vb.dataset.view); }
    const b = e.target.closest('button[data-tool]'); if (b) return setTool(b.dataset.tool);
    const c = e.target.closest('[data-cable],[data-cmode]'); if (c) cabBarClick(c);
  });
  const toolsChange = e => { if (cabBarChange(e)) return; if (e.target.id === 'pl-sd' && window.SDLink) { SDLink.enable(e.target.checked); return; } if (e.target.id === 'pl-gstep') data.settings.gridStep = +e.target.value; if (e.target.id === 'pl-guides') data.settings.sguides = e.target.checked; if (e.target.id === 'pl-free') data.settings.freeMove = e.target.checked; if (/^pl-sx-/.test(e.target.id)) { data.settings['sx' + e.target.id.slice(6)] = e.target.checked; if (e.target.id === 'pl-sx-St' || e.target.id === 'pl-sx-Hs') { markDirty(); if (v3 && window.PL3D && PL3D.isOpen && PL3D.isOpen()) PL3D.refresh && PL3D.refresh(); } } if (e.target.id === 'pl-callouts') { data.settings.callouts = e.target.checked; if (v3 && window.PL3D && PL3D.isOpen && PL3D.isOpen()) PL3D.rebuild && PL3D.rebuild(); } if (e.target.id === 'pl-fullscr') { toggleFullscreen(); return; } if (e.target.id === 'pl-sn-km') data.settings.snKm = e.target.checked; if (e.target.id === 'pl-sn-kp') data.settings.snKp = e.target.checked; if (e.target.id === 'pl-sn-bx') data.settings.snBx = e.target.checked; if (/^pl-sl-/.test(e.target.id)) { data.settings.sl = Object.assign({}, PL.seat.FL, data.settings.sl, { [e.target.id.slice(6)]: e.target.checked }); } if (e.target.id === 'pl-cstep') data.settings.cableStep = +e.target.value; if (e.target.id === 'pl-csub') data.settings.cableSub = Object.assign({}, data.settings.cableSub, { [data.settings.cable]: e.target.value }); if (/^pl-d(tick|unit|dec)$/.test(e.target.id)) { const dd = data.settings.dimDef = Object.assign({}, dimDef()); const k = e.target.id.slice(4); dd[k] = k === 'dec' ? +e.target.value : e.target.value; if (k === 'unit') { dd.dec = e.target.value === 'm' ? 2 : 0; buildTools(); } } if (e.target.id === 'pl-wform') wallForm = e.target.value; if (e.target.id === 'pl-wtype') wallType = e.target.value; if (e.target.id === 'pl-rsel') { roomSel = e.target.value || null; sel = roomSel ? new Set([roomSel]) : new Set(); buildTools(); refresh(); return; } if (e.target.id === 'pl-rz') { const ro = objById(roomSel); if (ro) { const v = Math.max(0, Math.min(10, +e.target.value || 0)); if (v) ro.z = v; else delete ro.z; commit(); refresh(); } return; } if (e.target.id === 'pl-umbau') { data.settings.umbau = e.target.checked; renderPanel(); } if (e.target.id === 'pl-trh') data.settings.trussH = Math.max(0, +e.target.value || 0); if (e.target.id === 'pl-roof') data.settings.roofH = Math.max(1, +e.target.value || 8); if (e.target.id === 'pl-wallt') data.settings.wallT = Math.max(0.05, +e.target.value || 0.24); if (e.target.id === 'pl-snap') data.settings.snap = e.target.checked; if (e.target.id === 'pl-grid') data.settings.grid = e.target.checked; markDirty(); render(); };
  $('#pl-tools').addEventListener('change', toolsChange); $('#pl-dd').addEventListener('change', toolsChange); $('#pl-cm').addEventListener('change', toolsChange);
  // 3D-Ansicht (nur ansehen): liest den Plan, ändert ihn nie. Auswahl wird mit 2D geteilt.
  // Schnittstelle für Fernbedienungen (Stream Deck): wenige direkte Funktionen, der Rest läuft über die normalen Tastenkürzel
  window.PLAPI = {
    is3D: () => v3, set3D: on => set3D(on), selCount: () => sel.size, fit: () => (v3 && window.PL3D ? PL3D.fit() : fit()),
    rotate: d => rotateSel(d), undo: () => undo(), redo: () => redo(), dup: () => duplicateSel(v3 ? .5 : 1, v3 ? .5 : 1), del: () => deleteSel(), flip: k => flipSel(k),
    lift: dz => { const ids = [...sel].filter(id => { const o = objById(id); return o && !o.on && !isWallObj(o) && !locked(layerOf(o)); }); if (!ids.length) return 0; ids.forEach(id => { const o = objById(id); o.z = Math.max(0, Math.round(((o.z || 0) + dz) * 1000) / 1000); if (!o.z) delete o.z; }); commit(); refresh(); return ids.length; },
    deselect: () => { sel.clear(); if (v3 && window.PL3D) PL3D.syncSel(); refresh(); },
    panels: () => { const b = document.body, hid = b.classList.contains('pl-hide-l') && b.classList.contains('pl-hide-r'); b.classList.toggle('pl-hide-l', !hid); b.classList.toggle('pl-hide-r', !hid); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); return !hid; },
    name: () => (($('#pl-name') || {}).value || ''),
    act: a => runAct(a), tool: t => setTool(t), toolName: () => (v3 ? '3d' : tool), grid: () => !!data.settings.grid, snap: () => !!data.settings.snap, zoom2D: f => zoomBy(f)
  };
  function set3D(on) {
    if (on === v3 || !window.PL3D) return; v3 = on; if (!on) cabBar3D(false); stage.classList.toggle('pl-3don', on); document.body.classList.toggle('pl-3dmode', on);
    if (on) {
      cancelTemp(); if (tool !== 'select') { tool = 'select'; stage.dataset.tool = 'select'; }
      // Bearbeiten in 3D läuft über dieselben Wege wie 2D: Historie (commit), Speichern, Live-Abgleich, Truss-Einhängen
      const edit3 = fn => { if (window.PLVIEW) return; fn(); commit(); refresh(); };
      PL3D.open({ host: stage, planId: PLAN_ID, get data() { return data; }, MAP, get sel() { return sel; }, isWall: isWallObj, onFl: () => true /* 3D zeigt alle Stockwerke zusammen */, visible, layerOf, locked: l => !!window.PLVIEW || locked(l),
        objById, edit: edit3, step: () => step(), snapOn: () => !!data.settings.snap && !FREE(), selColor: id => { const o = objById(id); return o ? ((LAYER_BY[layerOf(o)] || {}).color || null) : null }, uid,
        cables: () => { const vc = data.cables.filter(c => onFl(c) && visible(cLayer(c)) && (!window._cabOnly || c.type === window._cabOnly)); calcLanes(vc); return vc.map(c => { const fd = feedOf(c); return { id: c.id, a: c.a, b: c.b, type: c.type, sub: c.sub, vs: c.vs || [], col: fd ? FEED_COL : (CABLES[c.type] || CABLES.dmx).c, feed: fd ? fd.hold : null, r: fd ? .0075 : undefined, pts: cableDrawPts(c) }; }); },
        connect: (aId, bId) => (window.PLVIEW ? null : connect3D(aId, bId)),
        after: o => { const l = MAP[o.lib]; if (l && l.tw) syncChildren(o); else if (attachable(l)) trussAttach(o); },
        rotate: d => rotateSel(d), flip: k => flipSel(k), del: () => deleteSel(), dup: () => duplicateSel(0.5, 0.5), undo: () => undo(), redo: () => redo(),
        dupHere: () => duplicateSel(0, 0), copy: () => { if (!sel.size) return false; copySel(); return true; }, cut: () => { if (!sel.size) return false; copySel(); deleteSel(); return true; },
        paste: () => { if (!clip || !clip.length) return false; const t = PL3D.dropPoint ? PL3D.dropPoint() : null, b = clipBox(); if (t) pasteClip(t.x - (b.x1 + b.x2) / 2, t.z - (b.y1 + b.y2) / 2); else pasteClip(0.5, 0.5); return true; },
        setSetting: (k, v) => { data.settings[k] = v; markDirty(); }, panel: () => renderPanel(), place: (id, x, y) => (window.PLVIEW ? null : place(id, x, y)),
        onPick: (ids, add) => { if (window.PLVIEW) return PLVIEW.pick(ids[0]); ids = ids.filter(i => !String(i).startsWith('ac:') && !(objById(i) && locked(layerOf(objById(i))))); if (!add) sel.clear(); ids.forEach(i => (add && sel.has(i) ? sel.delete(i) : sel.add(i))); if (!add && ids.length) { const g = expandGrp(sel); g.forEach(i => sel.add(i)); } PL3D.syncSel(); renderPanel(); } });
    } else PL3D.close();
    buildTools();
  }
  function setTool(t) { if (v3) set3D(false); cancelTemp(); tool = t; stage.dataset.tool = t; buildTools(); if (t !== 'select') { sel.clear(); renderPanel(); } render(); }
  function cancelTemp() { guides = []; edgeHint = null; snapMark = null; snapKind = ''; pasting = null; if (drag && drag.mode === 'cable' && drag.resume) { const c = drag.resume; if (drag.flip) c.pts = c.pts; data.cables.push(c); } drag = null; temp = null; }
  async function openLight() { try { if (dirty) await save(); } catch (e) {} WorkNav.go('/lighting.html?id=' + encodeURIComponent(PLAN_ID)); }
  async function openAcoustic() { try { if (dirty) await save(); } catch (e) {} WorkNav.go('/acoustics.html?id=' + encodeURIComponent(PLAN_ID)); }
  { const b = $('#pl-light'); if (b) b.addEventListener('click', openLight); }
  { const b = $('#pl-acoustic'); if (b) { b.addEventListener('click', openAcoustic); if (window.PLAN_KIND_TRUSS) b.hidden = true; const chk = () => plan ? (b.hidden = isTruss()) : setTimeout(chk, 400); chk(); } }
  function startParallel() {
    const id = [...sel][0]; if (sel.size !== 1 || !data.cables.find(c => c.id === id)) return;
    drag = { mode: 'parallel', src: id }; temp = null; showToast('Maus zur Seite bewegen, klicken zum Ablegen, Esc beendet.', 'info', 4000);
  }
  function offsetPts(pts, d) {
    const n = pts.length, seg = [];
    for (let i = 0; i < n - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], L = Math.hypot(dx, dy); if (L < 1e-6) continue; const nx = -dy / L * d, ny = dx / L * d; seg.push({ a: [pts[i][0] + nx, pts[i][1] + ny], b: [pts[i + 1][0] + nx, pts[i + 1][1] + ny], u: [dx / L, dy / L] }); }
    if (!seg.length) return pts.map(p => p.slice());
    const out = [seg[0].a];
    for (let i = 0; i < seg.length - 1; i++) {
      const s1 = seg[i], s2 = seg[i + 1], den = s1.u[0] * s2.u[1] - s1.u[1] * s2.u[0];
      if (Math.abs(den) < 1e-6) { out.push(s1.b); continue; }
      const t = ((s2.a[0] - s1.a[0]) * s2.u[1] - (s2.a[1] - s1.a[1]) * s2.u[0]) / den, q = [s1.a[0] + s1.u[0] * t, s1.a[1] + s1.u[1] * t];
      out.push(Math.hypot(q[0] - s1.b[0], q[1] - s1.b[1]) > 4 * Math.abs(d) + 0.01 ? s1.b : q);
    }
    out.push(seg[seg.length - 1].b);
    return out.map(p => [r2(p[0] * 1000) / 1000, r2(p[1] * 1000) / 1000]);
  }
  function parallelD(src, p, e) {
    const pts = cablePts(src); let best = null, bd = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-9) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), dist = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
      if (dist < bd) { bd = dist; best = { sd: ((p[0] - a[0]) * -dy + (p[1] - a[1]) * dx) / Math.sqrt(L2) }; }
    }
    if (!best) return 0;
    const s = e && (e.altKey || FREE()) ? 0 : (cstep() || 0.05); let d = s ? Math.round(best.sd / s) * s : best.sd;
    return Math.abs(d) < 0.01 ? 0 : d;
  }
  function parallelPreview(p, e) {
    const src = data.cables.find(c => c.id === drag.src); if (!src) return cancelTemp();
    const d = parallelD(src, p, e), t = CABLES[src.type];
    if (!d) { temp = null; return raf(render); }
    const pts = offsetPts(cablePts(src), d);
    temp = `<polyline class="cable temp" points="${pts.map(a => a.join(',')).join(' ')}" stroke="${t.c}"/><text class="clabel" x="${p[0] + 0.15}" y="${p[1] - 0.15}" font-size="0.2" fill="${t.c}">${Math.round(Math.abs(d) * 100)} cm</text>`; raf(render);
  }
  function placeParallel(p, e) {
    const src = data.cables.find(c => c.id === drag.src); if (!src) return cancelTemp();
    const d = parallelD(src, p, e); if (!d) return;
    const c = { id: uid(), type: src.type, sub: src.sub, pts: offsetPts(cablePts(src), d), a: null, b: null, label: '', reserve: src.reserve, fl: src.fl || data.floor };
    data.cables.push(c); commit(); render(); renderLists(); askCaseDev(c);
  }


  // ───────── Ansichten (Truss-Plan): Draufsicht, Vorderansicht (x/z), Seitenansicht (y/z) ─────────
  const VIEWS = [['top', 'Oben'], ['front', 'Vorne'], ['side', 'Seite']];
  const zOf = o => o.z || (o.lib === 'pipe' ? +data.settings.trussH || 5 : 0), hzOf = o => (o.hz != null && +o.hz > 0 ? +o.hz : (MAP[o.lib] && MAP[o.lib].hz)) || 0.3;
  // Kombinieren: Subwoofer / Boxenständer unten, Distanzstange darüber, Lautsprecher oben. Jedes Teil bekommt die Höhe über Boden aus den Teilen darunter.
  const STK_TOP = new Set(['pa', 'pa2', 'side', 'column']);
  const stkRole = o => { if (!o || o.on || isWallObj(o)) return null; const k = o.lib; if (/^sub/i.test(k)) return 0; if (k === 'spkStand') return 0; if (k === 'pole') return 1; if (STK_TOP.has(k) || /^(top|sat)/i.test(k)) return 2; return null; };
  const stkH = o => (o.hz != null && +o.hz > 0 ? +o.hz : o.lib === 'spkStand' ? 1.85 : o.lib === 'pole' ? 1 : 0.6);
  const stkList = () => { const os = [...sel].map(objById).filter(Boolean); if (os.length < 2 || os.some(o => stkRole(o) == null)) return null; const rk = os.map(stkRole); return new Set(rk).size >= 2 && rk.filter(r => r === 0).length >= 1 ? os.slice().sort((a, b) => stkRole(a) - stkRole(b) || (a.z || 0) - (b.z || 0)) : null; };
  function stkCombine() {
    const os = stkList(); if (!os) return; const base = os[0]; let z = +base.z || 0;
    os.forEach((o, i) => { if (i) { o.x = base.x; o.y = base.y; o.r = base.r || 0; o.z = r2(z); } z += stkH(o); });
    if (!(+base.z)) delete base.z; commit(); refresh(); renderPanel(); showToast(os.length + ' Teile übereinander gestellt, Gesamthöhe ' + r2(z - (+base.z || 0)) + ' m', 'success', 3000);
  }
  // Lifte (Tower, Hub-Lift, Stahl-Tower): Höhe in 0,5-m-Schritten. Traversen und Rohre, die auf dem Lift liegen, fahren mit, samt allem, was daran hängt.
  const isLift = o => !!o && ['tower', 'hubLift', 'sTower'].includes(o.lib) && !o.on;
  const liftH = o => (o.hz != null && +o.hz > 0 ? +o.hz : (MAP[o.lib] && MAP[o.lib].hz) || ((+data.settings.trussH || 5) + 0.3));
  function liftTrusses(L) {
    const ll = MAP[L.lib] || {}, reach = Math.max(0.35, Math.min(L.w || ll.w || 1, L.h || ll.h || 1) / 2);
    return data.objects.filter(q => {
      const ql = MAP[q.lib]; if (!ql || q === L || q.on || !(q.lib === 'pipe' || (ql.tw && ql.cp && ql.cp.length === 2)) || !onFl(q)) return false;
      const r = ((q.r || 0) * Math.PI) / 180, hw = (q.w || ql.w || 1) / 2, ax = q.x - hw * Math.cos(r), ay = q.y - hw * Math.sin(r), bx = q.x + hw * Math.cos(r), by = q.y + hw * Math.sin(r);
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((L.x - ax) * dx + (L.y - ay) * dy) / L2));
      return Math.hypot(L.x - ax - u * dx, L.y - ay - u * dy) <= reach;
    });
  }
  function liftSet(L, nv) {
    nv = Math.max(0.5, Math.min(30, Math.round(nv * 2) / 2)); const d = nv - liftH(L); if (!d) return;
    const T = liftTrusses(L), grp = new Set([L]);
    T.forEach(q => data.objects.forEach(x => { if (isLift(x) && x !== L && onFl(x) && liftTrusses(x).includes(q)) grp.add(x); })); // Lifte unter derselben Traverse fahren gemeinsam
    grp.forEach(x => { x.hz = nv; });
    T.forEach(q => { q.z = r2(Math.max(0, zOf(q) + d)); syncChildren(q); });
    commit(); refresh(); renderPanel();
    showToast('Lift ' + nv + ' m' + (T.length ? ', ' + T.length + ' Traverse' + (T.length > 1 ? 'n' : '') + ' fährt mit' : ''), 'success', 2200);
  }
  const extOf = (o, v) => { const a = rad(o.r || 0); return v === 'front' ? Math.abs(o.w * Math.cos(a)) + Math.abs(o.h * Math.sin(a)) : Math.abs(o.w * Math.sin(a)) + Math.abs(o.h * Math.cos(a)); };
  const uOf = (o, v) => v === 'front' ? o.x : o.y;
  const sideRelevant = o => { const l = MAP[o.lib]; return l && !l.text && (l.tw || l.cls === 'fix' || l.cls === 'hoist' || l.cls === 'tower' || l.cls === 'stand' || l.cls === 'screen' || l.cls === 'base' || o.z != null); };
  function sideShape(o, v, forPlot) {
    const l = MAP[o.lib], ext = Math.max(0.05, extOf(o, v)), hz = hzOf(o), z0 = zOf(o), u = uOf(o, v), roof = data.settings.roofH || 8, cy = -(z0 + hz / 2);
    const OLs = 'class="ol"'; let g = '';
    const a = (l.prof && l.hz) || hz;
    if (l.tw) {
      const straight = l.cp && l.cp.length === 2, endOn = straight && ext <= a * 1.15;
      if (endOn) g = R(-ext / 2, -hz / 2, ext, hz, `fill="url(#gMetal)" ${OLs}`) + L(-ext / 2, -hz / 2, ext / 2, hz / 2, 'stroke="#555" stroke-width=".015"') + L(ext / 2, -hz / 2, -ext / 2, hz / 2, 'stroke="#555" stroke-width=".015"');
      else if (straight) g = trussSvg(ext, hz);
      else g = R(-ext / 2, -hz / 2, ext, hz, `fill="url(#gMetal)" ${OLs}`) + R(-ext / 2, -hz / 2, ext, hz, 'fill="url(#pTruss)" opacity=".7"');
    } else if (l.cls === 'hoist') {
      g = R(-ext / 2, -hz / 2, ext, hz, `fill="#fff" ${OLs} rx=".02"`) + C(0, 0, Math.min(ext, hz) * 0.25, 'fill="#e1e4e9" stroke="#222" stroke-width=".01"') +
        `<line x1="0" y1="${-hz / 2}" x2="0" y2="${-(roof - (z0 + hz / 2))}" stroke="#444" stroke-width=".02" stroke-dasharray=".1 .06"/>` + `<circle cx="0" cy="${-(roof - (z0 + hz / 2))}" r=".07" fill="#fff" stroke="#b01e1e" stroke-width=".02"/>`;
    } else if (l.cls === 'fix') {
      g = L(0, -hz / 2, 0, -hz / 2 - 0.08, 'stroke="#222" stroke-width=".025"') + R(-ext / 2, -hz / 2, ext, hz, `fill="url(#gBlack)" ${OLs} rx=".03"`) + C(0, hz * 0.12, Math.min(ext, hz) * 0.26, 'fill="#fff" stroke="#222" stroke-width=".01"');
    } else if (l.cls === 'tower') {
      g = R(-ext / 2, -hz / 2, ext, hz, `fill="url(#gMetal)" ${OLs}`) + R(-ext / 2, -hz / 2, ext, hz, 'fill="url(#pTruss)" opacity=".7"') + R(-ext * 0.8, hz / 2 - 0.04, ext * 1.6, 0.04, 'fill="#59606b"');
    } else if (l.cls === 'stand') {
      g = R(-0.03, -hz / 2, 0.06, hz, `fill="url(#gGrey)" ${OLs}`) + L(0, hz / 2, -ext / 2, hz / 2, 'stroke="#222" stroke-width=".03"') + L(0, hz / 2, ext / 2, hz / 2, 'stroke="#222" stroke-width=".03"');
    } else g = R(-ext / 2, -hz / 2, ext, hz, `fill="url(#gBlack)" ${OLs} rx=".02"`);
    const lab = [o.label, l.tw && z0 ? `UK ${fmtM(z0)}` : ''].filter(Boolean).join(' · ');
    const t = lab ? `<text class="plabel" x="${u}" y="${cy - hz / 2 - (l.cls === 'fix' ? 0.2 : 0.12)}" font-size="${fs(0.2, 11)}" text-anchor="middle">${esc(lab)}</text>` : '';
    return `<g class="obj" data-id="${o.id}" transform="translate(${u} ${cy})">${g}<rect x="${-ext / 2}" y="${-hz / 2}" width="${ext}" height="${hz}" fill="transparent"/></g>${t}`;
  }
  function sideBox(o, v) { const hz = hzOf(o), z0 = zOf(o), e = extOf(o, v), u = uOf(o, v); return { x: u - e / 2, y: -(z0 + hz), w: e, h: hz }; }
  function sideContent(v, forPlot) {
    const roof = data.settings.roofH || 8, b = sideBounds(v), x1 = b.x1 - 1, x2 = b.x2 + 1;
    const objs = data.objects.filter(o => visible(layerOf(o)) && sideRelevant(o)).sort((p, q) => (MAP[p.lib].tw ? 0 : 1) - (MAP[q.lib].tw ? 0 : 1));
    let g = `<line x1="${x1}" y1="0" x2="${x2}" y2="0" stroke="#111" stroke-width="${forPlot ? 0.5 : 2}" vector-effect="non-scaling-stroke"/>`;
    for (let i = 0; i < (x2 - x1) / 0.25; i++) g += `<line x1="${x1 + i * 0.25}" y1="0" x2="${x1 + i * 0.25 - 0.18}" y2="0.18" stroke="#777" stroke-width=".01"/>`;
    g += `<line x1="${x1}" y1="${-roof}" x2="${x2}" y2="${-roof}" stroke="#555" stroke-width="${forPlot ? 0.35 : 1.2}" stroke-dasharray="8 5" vector-effect="non-scaling-stroke"/><text class="plabel" x="${x1 + 0.1}" y="${-roof - 0.12}" font-size="${fs(0.2, 11)}">Dach / Hängepunkthöhe ${fmtM(roof)}</text>`;
    g += objs.map(o => sideShape(o, v, forPlot)).join('');
    // Höhenmaße links: UK jeder Traverse
    const seen = new Set(); objs.filter(o => MAP[o.lib].tw && o.z > 0).forEach(o => { const k = r2(o.z); if (seen.has(k)) return; seen.add(k);
      g += `<g><line x1="${x1 + 0.4}" y1="0" x2="${x1 + 0.4}" y2="${-k}" stroke="#111" stroke-width=".015" vector-effect="non-scaling-stroke"/><line x1="${x1 + 0.3}" y1="${-k}" x2="${x1 + 0.5}" y2="${-k}" stroke="#111" stroke-width=".015" vector-effect="non-scaling-stroke"/><text class="dtext" transform="translate(${x1 + 0.34} ${-k / 2}) rotate(-90)" font-size="${fs(0.2, 11)}" text-anchor="middle">UK ${fmtM(k)}</text></g>`; });
    return g;
  }
  function sideBounds(v) {
    let x1 = 1e9, x2 = -1e9, y1 = -(data.settings.roofH || 8), y2 = 0.3;
    data.objects.filter(o => visible(layerOf(o)) && sideRelevant(o)).forEach(o => { const bx = sideBox(o, v); x1 = Math.min(x1, bx.x); x2 = Math.max(x2, bx.x + bx.w); y1 = Math.min(y1, bx.y - 0.4); });
    if (x1 > x2) { x1 = -3; x2 = 3; }
    return { x1, x2, y1, y2 };
  }
  function setView(v) {
    if (v === vw) return; vsaved[vw] = Object.assign({}, data.view); vw = v; sel.clear(); cancelTemp(); if (tool !== 'select' && tool !== 'hand') { tool = 'select'; stage.dataset.tool = 'select'; }
    if (vsaved[v]) data.view = vsaved[v]; else fit(); buildTools(); refresh();
  }

  // ───────── Zeiger ─────────
  const lockedId = id => { const o = objById(id); if (o) return locked(layerOf(o)); const c = data.cables.find(x => x.id === id); return !!c && locked(cLayer(c)); };
  // Treffer: gesperrte Ebenen sind durchlässig – es zählt das oberste Element darunter, das nicht gesperrt ist (wie in Adobe-Programmen)
  function hitInfo(e) { const h = e.target.closest('[data-h]'); if (h) return { handle: h.dataset.h }; const t = e.target.closest('[data-id]'); if (!t || !t.closest('#pl-world')) return {}; if (!lockedId(t.dataset.id)) return { id: t.dataset.id };
    if (e.clientX != null && document.elementsFromPoint) for (const el of document.elementsFromPoint(e.clientX, e.clientY)) { const g = el.closest && el.closest('[data-id]'); if (g && g.closest('#pl-world') && !lockedId(g.dataset.id)) return { id: g.dataset.id }; }
    return {}; }
  function snapPoint(p, e) {
    // Kabel/Maße rasten an Objektmitten ein
    // Rastet an Geräten ein: Zeiger auf der Fläche des Geräts (kleinstes zuerst) oder nahe der Mitte
    let best = null, bd = Math.max(0.3, 14 / data.view.z), ba = 1e9; const mg = 6 / data.view.z;
    if (!(e && (e.altKey || FREE()))) data.objects.forEach(o => { if (!onFl(o) || !visible(layerOf(o)) || locked(layerOf(o)) || !MAP[o.lib] || MAP[o.lib].area || MAP[o.lib].text || isWallObj(o)) return;
      const a = rad(o.r || 0), dx = p[0] - o.x, dy = p[1] - o.y, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a), inside = Math.abs(lx) <= o.w / 2 + mg && Math.abs(ly) <= o.h / 2 + mg, area = o.w * o.h;
      if (inside) { if (area < ba) { ba = area; best = o; bd = 0; } } else if (!ba || ba === 1e9) { const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = o; } } });
    if (best) return { p: [best.x, best.y], obj: best.id };
    const s = e && (e.altKey || FREE()) ? 0 : cstep();
    return { p: [snapV(p[0], s), snapV(p[1], s)] };
  }
  // ───────── Fangpunkte, Einfügen mit Vorschau, Ausrichten (3.291) ─────────
  let snapKind = '', edgeHint = null, pasting = null;
  // Fangpunkte: Ecken, Mitten, Kantenmitten, Wandenden, Kabel- und Maßpunkte (Alt hält den Fang aus)
  function snapPts(p, e, skip, thrPx = 10) {
    if (e && (e.altKey || FREE())) return null;
    let best = null, bd = thrPx / data.view.z;
    const SN = data.settings, off = { Kantenmitte: SN.snKm !== true, Kabelpunkt: SN.snKp !== true, 'Maßpunkt': SN.snKp !== true, Box: SN.snBx === false, Ecke: SN.sxEc === false, Mitte: SN.sxMi === false, Wandende: SN.sxWe === false }; // Kantenmitten, Kabel- und Maßpunkte sind standardmäßig aus (Menü Ansicht)
    const add = (q, kind) => { if (off[kind]) return; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = { p: [r2(q[0]), r2(q[1])], kind }; } };
    data.objects.forEach(o => {
      if ((skip && skip.has(o.id)) || !onFl(o) || !visible(layerOf(o)) || !MAP[o.lib] || MAP[o.lib].text) return;
      if (isWallObj(o)) { wEnds(o).forEach(q => add(q, 'Wandende')); return; }
      const a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a), W = (x, y) => [o.x + x * c - y * sn, o.y + x * sn + y * c];
      const vs = o.poly || [[-o.w / 2, -o.h / 2], [o.w / 2, -o.h / 2], [o.w / 2, o.h / 2], [-o.w / 2, o.h / 2]];
      vs.forEach((q, i) => { add(W(q[0], q[1]), 'Ecke'); const n = vs[(i + 1) % vs.length]; add(W((q[0] + n[0]) / 2, (q[1] + n[1]) / 2), 'Kantenmitte'); });
      add([o.x, o.y], 'Mitte');
    });
    if (acx && acx.spk && window.AC && acxOn() && visible('ton')) acx.spk.forEach(sp => { if (skip && skip.has('spk:' + sp.id)) return; try { const q = AC.stackPos(sp, acx.spk); add([q[0], q[1]], 'Box'); } catch (x) { /* ohne Modell */ } }); // Boxen aus der Beschallung: Ständer rasten an ihrer Mitte ein
    data.cables.forEach(cb => { if (!onFl(cb) || !visible(cLayer(cb))) return; try { cablePts(cb).forEach(q => add(q, 'Kabelpunkt')); } catch (x) { /* ohne Punkte */ } });
    (data.dims || []).forEach(d => { add(d.a, 'Maßpunkt'); add(d.b, 'Maßpunkt'); });
    return best;
  }
  function hoverMark(p, e) { const sp = snapPts(p, e); snapMark = sp ? sp.p : null; snapKind = sp ? sp.kind : ''; }
  // Rechte Winkel: Segment fast waagerecht oder senkrecht (unter 6 Grad) wird gerade, Alt oder Umschalt schalten es ab
  function ortho(last, q, e, keep) {
    if (keep || !last || (e && (e.altKey || e.shiftKey))) return q;
    const dx = q[0] - last[0], dy = q[1] - last[1], t = 0.105;
    if (Math.abs(dx) < t * Math.abs(dy)) return [last[0], q[1]];
    if (Math.abs(dy) < t * Math.abs(dx)) return [q[0], last[1]];
    return q;
  }
  // Freiform: Punkt auf der Kante anbieten (wie Illustrator), Klick fügt ihn ein und lässt ihn ziehen
  function edgeAt(p) {
    if (tool !== 'select' || sel.size !== 1) return null; const o = objById([...sel][0]); if (!o || !o.poly || locked(layerOf(o))) return null;
    const a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a), P = o.poly.map(q => [o.x + q[0] * c - q[1] * sn, o.y + q[0] * sn + q[1] * c]), z = data.view.z; let best = null, bd = 10 / z;
    for (let k = 0; k < P.length; k++) {
      const A = P[k], B = P[(k + 1) % P.length], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2)), q = [A[0] + t * dx, A[1] + t * dy], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < bd && Math.hypot(q[0] - A[0], q[1] - A[1]) > 14 / z && Math.hypot(q[0] - B[0], q[1] - B[1]) > 14 / z && Math.hypot(q[0] - (A[0] + B[0]) / 2, q[1] - (A[1] + B[1]) / 2) > 16 / z) { bd = d; best = { k, p: q, id: o.id }; }
    }
    return best;
  }
  // Einfügen mit Vorschau: Kopie hängt am Zeiger, rastet mit Ecken, Mitten und Kanten an, Klick setzt, Esc bricht ab
  function clipBox() {
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; const ex = (x, y) => { x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); };
    clip.forEach(it => { const d = it.data; if (it.kind === 'cable') d.pts.forEach(q => ex(q[0], q[1])); else if (it.kind === 'dim') { ex(d.a[0], d.a[1]); ex(d.b[0], d.b[1]); } else { const b = bboxOf(ovb(d)); ex(b.x1, b.y1); ex(b.x2, b.y2); } });
    return { x1, y1, x2, y2 };
  }
  function startPaste() {
    if (!clip || !clip.length || vw !== 'top') return; cancelTemp(); pasting = { b: clipBox(), d: [1, 1] };
    if (cursor) pasteMove([cursor.x, cursor.y], {}); else render();
    showToast('Klicken zum Einfügen, Esc bricht ab', 'info');
  }
  function pasteMove(p, e) {
    const b = pasting.b, cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2, s = e && e.altKey ? 0 : cstep();
    let dx = snapV(p[0], s) - cx, dy = snapV(p[1], s) - cy, best = null;
    [[b.x1, b.y1], [cx, b.y1], [b.x2, b.y1], [b.x1, cy], [cx, cy], [b.x2, cy], [b.x1, b.y2], [cx, b.y2], [b.x2, b.y2]].forEach(a => {
      const sp = snapPts([a[0] + dx, a[1] + dy], e, null, 12); if (!sp) return;
      const d = Math.hypot(sp.p[0] - a[0] - dx, sp.p[1] - a[1] - dy); if (!best || d < best.d) best = { d, dx: sp.p[0] - a[0], dy: sp.p[1] - a[1], at: sp.p, kind: sp.kind };
    });
    if (best) { dx = best.dx; dy = best.dy; snapMark = best.at; snapKind = best.kind; } else { snapMark = null; snapKind = ''; }
    pasting.d = [r2(dx), r2(dy)]; raf(render);
  }
  function pasteGhost() {
    const [dx, dy] = pasting.d;
    return `<g opacity=".55" pointer-events="none" transform="translate(${dx} ${dy})">` + clip.map(it => it.kind === 'cable' ? `<polyline points="${it.data.pts.map(q => q.join(',')).join(' ')}" fill="none" stroke="#e11d9a" stroke-width=".06"/>` : it.kind === 'dim' ? `<line x1="${it.data.a[0]}" y1="${it.data.a[1]}" x2="${it.data.b[0]}" y2="${it.data.b[1]}" stroke="#e11d9a" stroke-width=".04"/>` : it.kind === 'bg' ? '' : `<g transform="translate(${it.data.x} ${it.data.y}) rotate(${it.data.r || 0})">${objSvg(it.data)}</g>`).join('') + '</g>';
  }
  // Ausrichten und Verteilen wie in Illustrator (Abstand gleich oder fest)
  async function arrange(k) {
    const all = [...sel].map(id => objById(id)).filter(Boolean), os = all.filter(o => !isWallObj(o));
    if (os.length < 2) { showToast(all.length >= 2 ? 'Wände werden nicht ausgerichtet. Wähle mindestens zwei andere Objekte.' : 'Zum Ausrichten mindestens zwei Objekte auswählen (Umschalt+Klick).', 'info'); return; }
    // Kanten in der aktuellen Ansicht: oben = Draufsicht (x/y), Vorne/Seite = waagerecht x bzw. y, senkrecht Höhe (z).
    // Vorher wurde in Vorne/Seite immer in der Draufsicht verschoben, dann änderte sich sichtbar nichts.
    const elev = !v3 && vw !== 'top';
    const box = o => { if (!elev) return bboxOf(ovb(o)); const u = uOf(o, vw), e = Math.max(0.05, extOf(o, vw)) / 2, z0 = zOf(o), z1 = z0 + hzOf(o); return { x1: u - e, x2: u + e, y1: -z1, y2: -z0 }; };
    const B = os.map(o => ({ o, b: box(o), x0: o.x, y0: o.y, z0: o.z }));
    const before = new Map(data.objects.map(o => [o.id, [o.x, o.y]])); // für die Kabel: wer hat sich wie weit bewegt
    const mv = (it, dx, dy) => {
      const o = it.o;
      if (!elev) { o.x = r2(o.x + dx); o.y = r2(o.y + dy); }
      else { if (dx) { if (vw === 'front') o.x = r2(o.x + dx); else o.y = r2(o.y + dx); } if (dy) o.z = r2(Math.max(0, zOf(o) - dy)); }
    };
    const mn = f => Math.min(...B.map(f)), mx = f => Math.max(...B.map(f));
    if (k === 'alL') { const v = mn(i => i.b.x1); B.forEach(i => mv(i, v - i.b.x1, 0)); }
    else if (k === 'alR') { const v = mx(i => i.b.x2); B.forEach(i => mv(i, v - i.b.x2, 0)); }
    else if (k === 'alCx') { const v = (mn(i => i.b.x1) + mx(i => i.b.x2)) / 2; B.forEach(i => mv(i, v - (i.b.x1 + i.b.x2) / 2, 0)); }
    else if (k === 'alT') { const v = mn(i => i.b.y1); B.forEach(i => mv(i, 0, v - i.b.y1)); }
    else if (k === 'alB') { const v = mx(i => i.b.y2); B.forEach(i => mv(i, 0, v - i.b.y2)); }
    else if (k === 'alCy') { const v = (mn(i => i.b.y1) + mx(i => i.b.y2)) / 2; B.forEach(i => mv(i, 0, v - (i.b.y1 + i.b.y2) / 2)); }
    else {
      const ax = /x$/.test(k) ? 0 : 1, [p1, p2] = ax === 0 ? ['x1', 'x2'] : ['y1', 'y2']; B.sort((u, v) => u.b[p1] - v.b[p1]);
      const tot = B[B.length - 1].b[p2] - B[0].b[p1], sum = B.reduce((a, i) => a + (i.b[p2] - i.b[p1]), 0); let gap = (tot - sum) / (B.length - 1);
      if (k.startsWith('gap')) { const v = await askPrompt('Abstand zwischen den Objekten (Meter)', String(r2(Math.max(0, gap))).replace('.', ','), { label: 'Verteilen' }); if (v === null) return; gap = parseFloat(String(v).replace(',', '.')); if (!isFinite(gap)) return showToast('Bitte eine Zahl eingeben, z. B. 0,5', 'error'); }
      else if (B.length < 3) return showToast('Gleiche Abstände brauchen mindestens drei Objekte. Für zwei: „Abstand festlegen …“.', 'info');
      let pos = B[0].b[p1]; B.forEach(i => { const d = pos - i.b[p1]; mv(i, ax === 0 ? d : 0, ax === 1 ? d : 0); pos += (i.b[p2] - i.b[p1]) + gap; });
    }
    // Traversen nehmen ihre Scheinwerfer mit, Scheinwerfer hängen sich an die Traverse unter ihnen
    B.forEach(i => { const l = MAP[i.o.lib]; if (l && l.tw) syncChildren(i.o); else if (attachable(l)) trussAttach(i.o); });
    const moved = B.filter(i => i.o.x !== i.x0 || i.o.y !== i.y0 || i.o.z !== i.z0).length;
    cablesFollow(before);
    commit(); refresh(); renderPanel();
    const skipped = all.length - os.length;
    if (!moved) showToast('Die Objekte stehen schon so.' + (skipped ? ' Wände bleiben stehen.' : ''), 'info', 2200);
    else if (skipped) showToast(skipped + (skipped > 1 ? ' Wände bleiben' : ' Wand bleibt') + ' stehen, nur Objekte werden ausgerichtet.', 'info', 2600);
  }
  // Kabel an verschobenen Geräten nachführen. Bisher folgte nur das Kabelende dem Gerät, die Zwischenpunkte blieben stehen:
  // Nach Ausrichten/Verteilen liefen die Kabel kreuz und quer durch den Plan.
  // Beide Enden gleich weit bewegt → ganzes Kabel mitschieben; sonst neuen Weg um Hindernisse legen; ohne möglichen Weg gerade verbinden.
  function cablesFollow(before) {
    const mv = new Map(); before.forEach((p, id) => { const o = objById(id); if (o && (Math.abs(o.x - p[0]) > 1e-6 || Math.abs(o.y - p[1]) > 1e-6)) mv.set(id, [o.x - p[0], o.y - p[1]]); });
    if (!mv.size) return 0;
    const re = [];
    data.cables.forEach(c => {
      const da = c.a && mv.get(c.a), db = c.b && mv.get(c.b); if (!da && !db) return;
      const same = da && db && Math.abs(da[0] - db[0]) < 1e-6 && Math.abs(da[1] - db[1]) < 1e-6, one = (da && !c.b) || (db && !c.a);
      if (same || one) { const d = da || db; c.pts = c.pts.map(q => [r2(q[0] + d[0]), r2(q[1] + d[1])]); (c.vs || []).forEach(v => { v.x = r2(v.x + d[0]); v.y = r2(v.y + d[1]); }); return; }
      re.push(c);
    });
    if (re.length) {
      const old = new Map(re.map(c => [c.id, JSON.stringify(c.pts)]));
      try { planCables(re, 'rec'); } catch (e) { /* ohne Wegeplanung */ }
      re.forEach(c => { if (JSON.stringify(c.pts) === old.get(c.id)) { const p = cablePts(c); c.pts = [p[0], p[p.length - 1]]; } (c.vs || []).forEach(v => { const q = nearOnCable(c, [v.x, v.y]); v.x = q.x; v.y = q.y; }); }); // Hoch/Runter-Stellen bleiben erhalten und rutschen auf den neuen Weg
    }
    return mv.size;
  }
  // Funkstrecken, Antennen und Access Points der Funkplanung im Plan verschieben (Lage wird in der Beschallung gespeichert)
  svg.addEventListener('pointerdown', e => {
    if (e.button !== 0 || tool !== 'select') return;
    if (vsPick) { const c = data.cables.find(x => x.id === vsPick); vsPick = null; if (c) { e.stopPropagation(); e.preventDefault(); const n = nearOnCable(c, scr2w(e)); c.vs = c.vs || []; c.vs.push({ x: n.x, y: n.y, m: 1 }); selVs = c.vs.length - 1; sel = new Set([c.id]); commit(); refresh(); } return; }
    const g = e.target.closest && e.target.closest('.cvert[data-vs]'); if (!g) return;
    const cg = g.closest('[data-id]'), c = cg && data.cables.find(x => x.id === cg.dataset.id); if (!c || !c.vs) return; const i = +g.dataset.vs;
    e.stopPropagation(); e.preventDefault(); sel = new Set([c.id]); selVs = i; refresh(); let moved = false;
    const mv = ev => { const n = nearOnCable(c, scr2w(ev)); c.vs[i].x = n.x; c.vs[i].y = n.y; moved = true; render(); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (moved) { commit(); renderPanel(); } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }, true);
  svg.addEventListener('pointerdown', e => {
    // Lautsprecher aus der Beschallung im Plan verschieben (Lage wird in der Beschallung gespeichert)
    const g = e.target.closest && e.target.closest('[data-spk]'); if (!g || e.button !== 0 || tool !== 'select' || spaceDown || !acx || !acx.spk) return;
    let sp = acx.spk.find(q => String(q.id) === g.dataset.spk); if (!sp) return; for (let n = 0; sp.on && n < 8; n++) { const par = acx.spk.find(q => q.id === sp.on); if (!par) break; sp = par; }
    e.stopPropagation(); e.preventDefault();
    const p0 = scr2w(e), o = [sp.x, sp.y]; let moved = false; sel.clear(); rfSel = null; spkSel = g.dataset.spk; renderPanel(); render();
    const mv = ev => { const p = scr2w(ev); let nx = Math.round((o[0] + p[0] - p0[0]) * 10) / 10, ny = Math.round((o[1] + p[1] - p0[1]) * 10) / 10; const hit = snapPts([nx, ny], ev, new Set(['spk:' + sp.id])); if (hit && hit.kind === 'Mitte') { nx = hit.p[0]; ny = hit.p[1]; snapMark = hit.p; snapKind = 'Ständer'; } else { snapMark = null; snapKind = ''; } sp.x = nx; sp.y = ny; moved = true; render(); };
    const up = async () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); snapMark = null; snapKind = ''; render(); if (moved) { try { await api.put('/api/plans/' + PLAN_ID + '/acoustics', { data: acx }); } catch (err) { showToast('Lage nicht gespeichert', 'error'); } } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }, true);
  svg.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('[data-rfd]'); if (!g || e.button !== 0 || tool !== 'select' || spaceDown || !acx || !acx.rf) return;
    const d = acx.rf.dev.find(q => q.id === g.dataset.rfd); if (!d) return; e.stopPropagation(); e.preventDefault();
    const p0 = scr2w(e), o = [d.x, d.y]; let moved = false; sel.clear(); rfSel = d.id; refresh();
    const mv = ev => { const p = scr2w(ev); d.x = Math.round((o[0] + p[0] - p0[0]) * 10) / 10; d.y = Math.round((o[1] + p[1] - p0[1]) * 10) / 10; moved = true; render(); };
    const up = async () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (moved) { try { await api.put('/api/plans/' + PLAN_ID + '/acoustics', { data: acx }); } catch (err) { showToast('Lage nicht gespeichert', 'error'); } } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }, true);
  svg.addEventListener('pointerdown', e => {
    if (e.button === 2) return;
    { const cg = tool === 'select' && e.button === 0 && e.target.closest && e.target.closest('[data-co]'), co = cg && objById(cg.dataset.co);
      if (co && !locked(layerOf(co))) { e.preventDefault(); sel = new Set([co.id]); const p0 = scr2w(e), c0 = typeof co.co === 'object' && co.co.x != null ? { x: co.co.x, y: co.co.y } : null, a = rad(co.r || 0), hx = (Math.abs(co.w * Math.cos(a)) + Math.abs(co.h * Math.sin(a))) / 2, hy = (Math.abs(co.w * Math.sin(a)) + Math.abs(co.h * Math.cos(a))) / 2, st = c0 || { x: hx + 0.45 + 0.5, y: -(hy + 0.45 + 0.2) }; let mv = false;
        svg.setPointerCapture(e.pointerId);
        const mm = ev => { const p = scr2w(ev); co.co = { x: r2(st.x + p[0] - p0[0]), y: r2(st.y + p[1] - p0[1]) }; mv = true; render(); };
        const up = () => { svg.removeEventListener('pointermove', mm); svg.removeEventListener('pointerup', up); if (mv) commit(); refresh(); };
        svg.addEventListener('pointermove', mm); svg.addEventListener('pointerup', up); return; } }
    if (pasting && e.button === 0) { e.preventDefault(); const dd = pasting.d; pasting = null; snapMark = null; snapKind = ''; pasteClip(dd[0], dd[1]); return; }
    if (rfSel || spkSel) { rfSel = null; spkSel = null; renderPanel(); } selVs = null;
    svg.setPointerCapture(e.pointerId);
    const p = scr2w(e), hi = hitInfo(e);
    if (e.button === 1 || tool === 'hand' || e.spaceKey || spaceDown || (e.pointerType === 'touch' && tool === 'select' && !hi.id && !hi.handle)) { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: data.view.x, vy: data.view.y }; stage.classList.add('panning'); return; }
    if (drag && drag.mode === 'parallel') { placeParallel(p, e); return; }
    if (tool === 'select' && e.button === 0 && hi.id) {
      const now = Date.now(), ld = window._ld; window._ld = { t: now, x: e.clientX, y: e.clientY, id: hi.id };
      if (ld && now - ld.t < 450 && ld.id === hi.id && Math.hypot(ld.x - e.clientX, ld.y - e.clientY) < 6) {
        const o = objById(hi.id), c = data.cables.find(x => x.id === hi.id), d = data.dims.find(x => x.id === hi.id); window._ld = null;
        if (o && MAP[o.lib] && MAP[o.lib].text) { sel = new Set([o.id]); drag = null; editSoon('text', o, false); return; }
        if (c) { sel = new Set([c.id]); drag = null; editSoon('cable', c); return; }
        if (d) { sel = new Set([d.id]); drag = null; editSoon('dim', d); return; }
      }
    }
    if (vw !== 'top' && ['cable', 'wall', 'dim', 'text'].includes(tool)) return;
    if (tool === 'cable') { cableClick(p, e); return; }
    if (tool === 'wall') { wallClick(p, e); return; }
    if (tool === 'dim') { dimClick(p, e); return; }
    if (tool === 'text') { const ex = hi.id && objById(hi.id); if (ex && MAP[ex.lib] && MAP[ex.lib].text) { setTool('select'); sel = new Set([ex.id]); refresh(); editSoon('text', ex, false); return; } const o = { id: uid(), lib: 'text', x: snapV(p[0]), y: snapV(p[1]), r: 0, w: 2, h: 0.5, label: '', fl: data.floor }; data.objects.push(o); setTool('select'); sel = new Set([o.id]); render(); editSoon('text', o, true); return; }
    // Doppelklick auf eine Truss im Site-Plan öffnet ihren Truss-Plan (wird beim ersten Mal angelegt)
    if (hi.id && !isTruss()) {
      const now = Date.now(), prev = lastTrussClick; lastTrussClick = { id: hi.id, t: now };
      const to = findAny(hi.id);
      if (prev && prev.id === hi.id && now - prev.t < 500 && to && to.lib && MAP[to.lib] && MAP[to.lib].cat === 'Truss & Rigging') { lastTrussClick = null; openTrussPlan(to); return; }
    }
    // Auswahl
    if (edgeHint && tool === 'select' && !hi.handle) { const o = objById(edgeHint.id); if (o && o.poly) { const l = rot(edgeHint.p[0] - o.x, edgeHint.p[1] - o.y, -(o.r || 0)); o.poly.splice(edgeHint.k + 1, 0, [r2(l[0]), r2(l[1])]); const hh = 'p' + (edgeHint.k + 1); edgeHint = null; startHandle(hh, p); drag.inserted = true; refresh(); return; } }
    if (hi.handle) { startHandle(hi.handle, p); return; }
    if (hi.id) {
      const o = findAny(hi.id);
      if (o && ((o.lib && locked(layerOf(o))) || (o.src && (o.lk || locked('hintergrund'))))) { sel.clear(); refresh(); return; }
      if (e.shiftKey) { sel.has(hi.id) ? sel.delete(hi.id) : sel.add(hi.id); } else if (!sel.has(hi.id)) sel = new Set([hi.id]);
      sel = expandGrp(sel);
      const cp = !!(e.altKey && sel.size); if (cp) duplicateSel(0, 0, true);
      startMove(p, hi.id); if (cp && drag) drag.copy = true; refresh(); return;
    }
    if (!e.shiftKey) sel.clear();
    drag = { mode: 'box', a: p, b: p, base: new Set(sel) }; refresh();
  });
  let spaceDown = false, lastTrussClick = null;


  // Wände zeichnen: jeder Klick setzt einen Eckpunkt, Doppelklick/Enter beendet; Segmente werden als Wand-Objekte angelegt
  // Strg (Mac: Cmd) beim Wand-Werkzeug: Rechteck ziehen bzw. Segment im 45-Grad-Raster
  const wallMod = e => !!(e && (e.ctrlKey || e.metaKey));
  const ang45_unused = (last, q) => { const dx = q[0] - last[0], dy = q[1] - last[1], L = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4); return [r2(last[0] + L * Math.cos(a)), r2(last[1] + L * Math.sin(a))]; };
  // Smarte Hilfslinien beim Zeichnen von Wänden und Kabeln: rastet waagerecht/senkrecht an Punkten ein, die schon gezeichnet sind (Linienzug, Wand-Enden, Kabelpunkte)
  function guideSnap(q, e, skipId) {
    guides = [];
    if (data.settings.sguides === false || (e && (e.altKey || FREE()))) return q;
    const R = [];
    if (drag && drag.pts) drag.pts.forEach(a => R.push(a));
    data.objects.forEach(w => { if (isWallObj(w) && onFl(w) && visible(layerOf(w))) wEnds(w).forEach(E => R.push(E)); });
    if (tool !== 'cable') data.cables.forEach(c => { if (onFl(c) && visible(cLayer(c))) { try { cablePts(c).forEach(a => R.push(a)); } catch (x) { /* ohne Punkte */ } } }); // beim Kabelziehen rasten Punkte nicht an anderen Kabeln ein (parallele Kabel)
    // Ecken, Kantenmitten und Mitten von Flächen und Objekten (Sitzplan, Fluchtweg, Bühne …)
    data.objects.forEach(o => { if (o.id === skipId || isWallObj(o) || !onFl(o) || !visible(layerOf(o)) || !MAP[o.lib] || MAP[o.lib].text || R.length > 1500) return; const a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a), vs = o.poly || [[-o.w / 2, -o.h / 2], [o.w / 2, -o.h / 2], [o.w / 2, o.h / 2], [-o.w / 2, o.h / 2]]; vs.forEach(v => R.push([o.x + v[0] * c - v[1] * sn, o.y + v[0] * sn + v[1] * c])); R.push([o.x, o.y]); });
    const thr = 8 / data.view.z; let gx = null, gy = null;
    R.forEach(r => { const dx = Math.abs(r[0] - q[0]), dy = Math.abs(r[1] - q[1]); if (dx < thr && (!gx || dx < gx.d)) gx = { d: dx, v: r[0] }; if (dy < thr && (!gy || dy < gy.d)) gy = { d: dy, v: r[1] }; });
    const n = [gx ? gx.v : q[0], gy ? gy.v : q[1]], ex = 0.4;
    if (gx) { const m = R.filter(r => Math.abs(r[0] - n[0]) < 1e-6).map(r => r[1]).concat([n[1]]); guides.push({ x1: n[0], x2: n[0], y1: Math.min(...m) - ex, y2: Math.max(...m) + ex }); }
    if (gy) { const m = R.filter(r => Math.abs(r[1] - n[1]) < 1e-6).map(r => r[0]).concat([n[0]]); guides.push({ y1: n[1], y2: n[1], x1: Math.min(...m) - ex, x2: Math.max(...m) + ex }); }
    return n;
  }
  function wallClick(p, e) {
    const start = !drag || drag.mode !== 'wall';
    if (start ? (wallForm === 'rect' || wallMod(e)) : drag.rect) {
      const q = guideSnap(wallPointSnap(p, e, start), e);
      if (start) { drag = { mode: 'wall', pts: [q], rect: true }; previewTemp(p, e); return; }
      const a0 = drag.pts[0];
      if (Math.hypot(q[0] - a0[0], q[1] - a0[1]) < 0.05) return;
      drag.pts = [a0, [q[0], a0[1]], q, [a0[0], q[1]], a0]; finishWall(); return;
    }
    const q = start ? guideSnap(wallPointSnap(p, e, start), e) : wallPointSnap(p, e, start);
    if (start) { drag = { mode: 'wall', pts: [q] }; previewTemp(p, e); return; }
    const last = drag.pts[drag.pts.length - 1];
    let n = q; if (e.shiftKey || wallMod(e)) n = angSnap(last, p); else { const kp = wallEndsAt(q, new Set()).length > 0; n = ortho(last, guideSnap(q, e), e, kp); }
    // Kreis schließen: nahe am Startpunkt endet die Wand automatisch
    if (drag.pts.length >= 3 && near2(n, drag.pts[0], 0.3)) { drag.pts.push(drag.pts[0]); finishWall(); return; }
    if (Math.hypot(n[0] - last[0], n[1] - last[1]) < 0.05) { if (e.detail >= 2) finishWall(); return; }
    drag.pts.push(n); previewTemp(p, e);
  }
  function wallObjs(pts) {
    const t = data.settings.wallT || 0.24, out = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      if (len < 0.05) continue;
      out.push({ id: uid(), inv: wallType === 'inv' ? true : undefined, lib: wallType === 'glass' ? 'glasswall' : 'wall', x: r2((a[0] + b[0]) / 2), y: r2((a[1] + b[1]) / 2), r: r2(ang), w: r2(len + t), h: t, label: '', st: data.settings.umbau ? 'n' : undefined });
    }
    return out;
  }
  function finishWall() {
    if (!drag || drag.mode !== 'wall') return;
    const ws = drag.pts.length >= 2 ? wallObjs(drag.pts) : [];
    drag = null; temp = null; guides = [];
    if (ws.length) { ws.forEach(w => { if (!w.st) delete w.st; data.objects.push(w); }); sel = new Set(ws.map(w => w.id)); commit(); }
    buildTools(); refresh();
  }
  const wallItem = l => l && (l.wi === true);
  // Wand-Geometrie: x/y ist die Mitte, w die Länge plus Dicke (h). Die Endpunkte ergeben sich daraus.
  const isWallObj = o => !!o && (o.lib === 'wall' || o.lib === 'glasswall');
  const wEnds = o => { const hh = (o.w - o.h) / 2, c = Math.cos((o.r || 0) * Math.PI / 180), s = Math.sin((o.r || 0) * Math.PI / 180); return [[o.x - c * hh, o.y - s * hh], [o.x + c * hh, o.y + s * hh]]; };
  const setWallEnds = (o, A, B) => { const len = Math.hypot(B[0] - A[0], B[1] - A[1]); if (len < 0.05) return false; o.x = r2((A[0] + B[0]) / 2); o.y = r2((A[1] + B[1]) / 2); o.r = r2(Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI); o.w = r2(len + o.h); return true; };
  // Wandstärke nachträglich ändern: Mittellinie und Enden bleiben, nur die Dicke wächst; Türen/Fenster in der Wand ziehen mit
  function setWallT(o, t) { t = Math.max(0.02, Math.min(1.5, r2(t))); const d = t - o.h; o.h = t; o.w = r2(o.w + d); resnapWi(); }
  const near2 = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
  // Wände, deren Endpunkt an pt liegt (ohne die Ids in skip)
  function wallEndsAt(pt, skip) { const out = []; data.objects.forEach(w => { if (!isWallObj(w) || skip.has(w.id) || !onFl(w)) return; wEnds(w).forEach((E, k) => { if (near2(E, pt, 0.08)) out.push({ id: w.id, end: k }); }); }); return out; }
  // Fang für Wandpunkte: Endpunkte anderer Wände (0,3 m); ohne Treffer Mittellinie (0,25 m, nur beim Start) oder Raster
  function wallPointSnap(p, e, allowMid, skip) {
    let best = null, bd = 0.3;
    data.objects.forEach(w => { if (!isWallObj(w) || !onFl(w) || (skip && skip.has(w.id))) return; wEnds(w).forEach(E => { const d = Math.hypot(E[0] - p[0], E[1] - p[1]); if (d < bd) { bd = d; best = E.slice(); } }); });
    if (best) return best;
    if (allowMid) { let bm = 0.25; data.objects.forEach(w => { if (!isWallObj(w) || !onFl(w) || (skip && skip.has(w.id))) return; const [lx, ly] = toLocal(w, p); if (Math.abs(lx) > w.w / 2) return; const d = Math.abs(ly); if (d < bm) { bm = d; const [dx, dy] = rot(lx, 0, w.r || 0); best = [w.x + dx, w.y + dy]; } }); if (best) return best; }
    return e && (e.altKey || FREE()) ? p.slice() : [snapV(p[0]), snapV(p[1])];
  }
  // Türen und Fenster neu an die Wände fangen (wenn eine Wand bewegt wurde)
  const resnapWi = () => data.objects.forEach(it => { if (wallItem(MAP[it.lib]) && onFl(it)) wallSnap(it); });
  // ───────── Räume: aus Wänden erkennen, auswählen, anheben ─────────
  let roomSel = null;
  const roomsOn = () => data.objects.filter(o => o.lib === 'room' && onFl(o));
  const roomName = (o, i) => o.label || 'Raum ' + (i + 1);
  const roomArea = o => { const P = o.poly || []; let a = 0; P.forEach((q, i) => { const b = P[(i + 1) % P.length]; a += q[0] * b[1] - b[0] * q[1]; }); return Math.abs(a) / 2; };
  const roomOpts = () => { const rs = roomsOn(), cur = rs.find(o => o.id === roomSel) || null; return `<button type="button" class="btn btn-secondary btn-sm" id="pl-rdet" title="Erkennt geschlossene Räume aus den Wänden und legt je Raum eine Bodenfläche an">Räume erkennen</button>` + (rs.length ? `<label class="pl-chk">Raum<select class="form-input pl-wt" id="pl-rsel"><option value="">–</option>${rs.map((o, i) => `<option value="${o.id}" ${o.id === roomSel ? 'selected' : ''}>${esc(roomName(o, i))} (${r2(roomArea(o))} m²)</option>`).join('')}</select></label>` + (cur ? `<label class="pl-chk" title="Hebt den Boden dieses Raums in 3D an. Wände im Raum heben mit.">Höhe (m)<input class="form-input pl-wt" id="pl-rz" type="number" step="0.1" min="0" max="10" value="${cur.z ? r2(cur.z) : 0}" style="width:70px"></label>` : '') : ''); };
  function detectRooms() {
    const BAR = new Set(['wall', 'glasswall', 'wall115']), ws = data.objects.filter(o => BAR.has(o.lib) && onFl(o)); if (!ws.length) return -1;
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; ws.forEach(o => { const b = bboxOf(o); x1 = Math.min(x1, b.x1); y1 = Math.min(y1, b.y1); x2 = Math.max(x2, b.x2); y2 = Math.max(y2, b.y2); });
    x1 -= 1; y1 -= 1; x2 += 1; y2 += 1; const cs = Math.max(0.1, Math.max(x2 - x1, y2 - y1) / 1400), nx = Math.ceil((x2 - x1) / cs), ny = Math.ceil((y2 - y1) / cs), wall = new Uint8Array(nx * ny);
    ws.forEach(o => { const b = bboxOf(o), i0 = Math.max(0, Math.floor((b.x1 - x1) / cs) - 1), i1 = Math.min(nx - 1, Math.ceil((b.x2 - x1) / cs) + 1), j0 = Math.max(0, Math.floor((b.y1 - y1) / cs) - 1), j1 = Math.min(ny - 1, Math.ceil((b.y2 - y1) / cs) + 1), hw = o.w / 2 + cs * .35, hh = o.h / 2 + cs * .35;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = toLocal(o, [x1 + (i + .5) * cs, y1 + (j + .5) * cs]); if (Math.abs(l[0]) <= hw && Math.abs(l[1]) <= hh) wall[j * nx + i] = 1; } });
    const lab = new Int32Array(nx * ny), regs = []; let nl = 0;
    for (let st = 0; st < nx * ny; st++) { if (wall[st] || lab[st]) continue; nl++; const cells = [], stack = [st]; lab[st] = nl; let out = false;
      while (stack.length) { const c = stack.pop(); cells.push(c); const i = c % nx, j = (c / nx) | 0; if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) out = true;
        [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].forEach(([a, b]) => { if (a < 0 || b < 0 || a >= nx || b >= ny) return; const k = b * nx + a; if (!wall[k] && !lab[k]) { lab[k] = nl; stack.push(k); } }); }
      if (!out && cells.length * cs * cs >= 1.5) regs.push({ id: nl, cells }); }
    const ex = roomsOn(), made = [];
    regs.forEach(R => {
      if (ex.some(o => { const i = Math.floor((o.x - x1) / cs), j = Math.floor((o.y - y1) / cs); return i >= 0 && j >= 0 && i < nx && j < ny && lab[j * nx + i] === R.id; })) return;
      const K = (i, j) => j * (nx + 1) + i, nxt = new Map(), add = (a, b) => { (nxt.get(a) || nxt.set(a, []).get(a)).push(b); }, inR = (a, b) => a >= 0 && b >= 0 && a < nx && b < ny && lab[b * nx + a] === R.id;
      R.cells.forEach(c => { const i = c % nx, j = (c / nx) | 0; if (!inR(i, j - 1)) add(K(i, j), K(i + 1, j)); if (!inR(i + 1, j)) add(K(i + 1, j), K(i + 1, j + 1)); if (!inR(i, j + 1)) add(K(i + 1, j + 1), K(i, j + 1)); if (!inR(i - 1, j)) add(K(i, j + 1), K(i, j)); });
      const pt = k => [x1 + (k % (nx + 1)) * cs, y1 + ((k / (nx + 1)) | 0) * cs], loops = [];
      while (nxt.size) { const s0 = nxt.keys().next().value, loop = [s0]; let cur = s0;
        for (let g = 0; g < 2e6; g++) { const a = nxt.get(cur); if (!a) break; const n = a.pop(); if (!a.length) nxt.delete(cur); if (n === s0) break; loop.push(n); cur = n; }
        loops.push(loop.map(pt)); }
      const ar = P => { let a = 0; P.forEach((q, i) => { const b = P[(i + 1) % P.length]; a += q[0] * b[1] - b[0] * q[1]; }); return Math.abs(a) / 2; };
      let P = loops.sort((a, b) => ar(b) - ar(a))[0]; if (!P || P.length < 3) return;
      const dp = (A, eps) => { if (A.length < 3) return A; const a = A[0], b = A[A.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9; let md = 0, mi = 0; for (let i = 1; i < A.length - 1; i++) { const d = Math.abs((A[i][0] - a[0]) * dy - (A[i][1] - a[1]) * dx) / L; if (d > md) { md = d; mi = i; } } return md > eps ? dp(A.slice(0, mi + 1), eps).slice(0, -1).concat(dp(A.slice(mi), eps)) : [a, b]; };
      let f = 0, fd = 0; P.forEach((q, i) => { const d = Math.hypot(q[0] - P[0][0], q[1] - P[0][1]); if (d > fd) { fd = d; f = i; } });
      P = dp(P.slice(0, f + 1), cs * 1.2).slice(0, -1).concat(dp(P.slice(f).concat([P[0]]), cs * 1.2).slice(0, -1));
      const o = { id: uid(), lib: 'room', x: 0, y: 0, r: 0, w: 1, h: 1, poly: P.map(q => [r2(q[0]), r2(q[1])]), label: '' }; normPoly(o); made.push(o);
    });
    made.forEach((o, k) => { o.label = 'Raum ' + (ex.length + k + 1); data.objects.unshift(o); }); return made.length;
  }
  const wallOpts = () => `<label class="pl-chk">Form<select class="form-input pl-wt" id="pl-wform"><option value="poly" ${wallForm !== 'rect' ? 'selected' : ''}>Linienzug</option><option value="rect" ${wallForm === 'rect' ? 'selected' : ''}>Rechteck</option></select></label><label class="pl-chk">Typ<select class="form-input pl-wt" id="pl-wtype"><option value="wall" ${wallType !== 'glass' ? 'selected' : ''}>Mauer</option><option value="glass" ${wallType === 'glass' ? 'selected' : ''}>Glasfront</option><option value="inv" ${wallType === 'inv' ? 'selected' : ''}>Unsichtbar (nur Raumgrenze)</option></select></label>${roomOpts()}`;
  function wallSnap(o, force, side0) {
    const l = MAP[o.lib]; if (!wallItem(l)) return false;
    if (!force && data.settings.sxWd === false) return false;
    if (l.port) { // Wanddose: sitzt auf der Wandoberfläche, Vorderseite zeigt in den Raum
      let pb = null, pd = force ? 1e9 : 0.8;
      data.objects.forEach(q => { if (!isWallObj(q) || !onFl(q) || q.id === o.id) return; const [lx, ly] = toLocal(q, [o.x, o.y]); if (Math.abs(lx) > q.w / 2 + 0.2) return; const d = Math.abs(ly) - q.h / 2; if (d < pd) { pd = d; pb = { q, lx, ly }; } });
      if (!pb) return false;
      const q = pb.q, side = side0 || (pb.ly >= 0 ? 1 : -1), half = Math.max(0, (q.w - q.h) / 2 - o.w / 2), lx = Math.max(-half, Math.min(half, pb.lx));
      const [dx, dy] = rot(lx, side * (q.h / 2 + o.h / 2), q.r || 0); o.x = r2(q.x + dx); o.y = r2(q.y + dy); o.r = r2(((q.r || 0) + (side > 0 ? 180 : 0)) % 360); return true;
    }
    let best = null, bd = force ? 1e9 : 1.0;
    data.objects.forEach(q => {
      if (!isWallObj(q) || !onFl(q) || q.id === o.id) return;
      const [lx, ly] = toLocal(q, [o.x, o.y]); if (!force && Math.abs(lx) > q.w / 2 + 0.2) return;
      const d = Math.abs(ly); if (d < bd) { bd = d; best = { q, lx: o.w >= q.w ? lx : Math.max(-q.w / 2 + o.w / 2, Math.min(q.w / 2 - o.w / 2, lx)) }; }
    });
    if (!best) return false;
    const [dx, dy] = rot(best.lx, 0, best.q.r || 0); o.x = r2(best.q.x + dx); o.y = r2(best.q.y + dy); o.h = best.q.h;
    const flip = Math.abs((((o.r || 0) - (best.q.r || 0)) % 360 + 540) % 360 - 180) > 90; o.r = r2(((best.q.r || 0) + (flip ? 180 : 0)) % 360); return true;
  }

  // ───────── Traversen: Einrasten an Anschlusspunkten, Geräte an Traversen anheften ─────────
  // Anschlusspunkte einer Traverse: bei geänderter Länge (o.w) wandern die beiden Enden mit
  const cpOf = o => { const l = MAP[o.lib] || {}, cp = l.cp || []; if (cp.length === 2 && l.w > 0 && o.w > 0 && Math.abs(o.w - l.w) > 1e-6 && cp.every(c => !c[1] && !(c[2] % 180))) { const f = o.w / l.w; return cp.map(c => [c[0] * f, c[1], c[2]]); } return cp; };
  const cpW = o => cpOf(o).map(c => { const [x, y] = rot(c[0], c[1], o.r || 0); return { x: o.x + x, y: o.y + y, a: (c[2] + (o.r || 0)) % 360 }; });
  let snapMark = null, guides = [];
  const bboxOf = o => { const a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a), w = o.w || 0, h = o.h || 0; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const px = o.x + sx * w / 2 * c - sy * h / 2 * sn, py = o.y + sx * w / 2 * sn + sy * h / 2 * c; x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }); return { x1, y1, x2, y2 }; };
  // Smarte Hilfslinien: Kanten und Mitten anderer Objekte (wie Illustrator)
  // Kleine Geräte (Laptop, PC, DI-Box, Mikro …) rasten auf größeren Objekten (Tisch, Pult, Podest) ein, auch wenn diese gedreht sind:
  // Mitte und Randabstand (3 cm) in der Achse des Tisches, Drehung wird an den Tisch angeglichen. Alt hält es aus.
  function hostSnap(o) {
    if (data.settings.sxHs === false) return;
    const g = drag && drag.orig[o.id], l = MAP[o.lib]; if (!g || g.x == null || !l || l.area || l.text || isWallObj(o)) return;
    if (g.r != null) o.r = g.r;
    const area = o.w * o.h; let host = null, ha = 1e9;
    data.objects.forEach(q => { const ql = MAP[q.lib]; if (q.id === o.id || !ql || ql.area || ql.text || ql.tw || isWallObj(q) || !onFl(q) || !visible(layerOf(q)) || q.on) return;
      const qa = q.w * q.h; if (qa < area * 1.15 || qa > 40) return; const [lx, ly] = toLocal(q, [o.x, o.y]); if (Math.abs(lx) > q.w / 2 || Math.abs(ly) > q.h / 2) return; if (qa < ha) { ha = qa; host = q; } });
    if (!host) return;
    const rel = ((((o.r || 0) - (host.r || 0)) % 360) + 360) % 360, q90 = Math.round(rel / 90) * 90, near = Math.abs(rel - q90) < 20 || Math.abs(rel - q90 - 360) < 20;
    let r = o.r || 0; if (near) { r = (host.r || 0) + q90; o.r = ((r % 360) + 360) % 360; }
    const sw = near && q90 % 180 === 90, ew = (sw ? o.h : o.w) / 2, eh = (sw ? o.w : o.h) / 2, gap = 0.03, thr = 8 / data.view.z; let [lx, ly] = toLocal(host, [o.x, o.y]), ch = false;
    const pick = (v, c) => { let b = v, bd = thr; c.forEach(t => { if (Math.abs(t - v) < bd) { bd = Math.abs(t - v); b = t; } }); if (b !== v) ch = true; return b; };
    lx = pick(lx, [0, -host.w / 2 + ew + gap, host.w / 2 - ew - gap]); ly = pick(ly, [0, -host.h / 2 + eh + gap, host.h / 2 - eh - gap]);
    if (ch) { const [wx, wy] = rot(lx, ly, host.r || 0); o.x = r2(host.x + wx); o.y = r2(host.y + wy); }
  }
  function smartGuides(dx, dy) {
    const mv = [...sel].map(id => { const o = objById(id), g = drag.orig[id]; return o && g && g.x != null ? bboxOf(ovb(Object.assign({}, o, { x: g.x + dx, y: g.y + dy }))) : null; }).filter(Boolean);
    guides = []; if (!mv.length) return [0, 0];
    const M = { x1: Math.min(...mv.map(b => b.x1)), y1: Math.min(...mv.map(b => b.y1)), x2: Math.max(...mv.map(b => b.x2)), y2: Math.max(...mv.map(b => b.y2)) };
    const areaMv = [...sel].every(id => { const q = objById(id), ql = q && MAP[q.lib]; return ql && ql.area && !ql.text; }); // Flächen rasten primär an anderen Flächen (nur Kanten), nicht an allen Hilfslinien
    const mx = areaMv ? [M.x1, M.x2] : [M.x1, (M.x1 + M.x2) / 2, M.x2], my = areaMv ? [M.y1, M.y2] : [M.y1, (M.y1 + M.y2) / 2, M.y2], thr = 8 / data.view.z;
    const T = data.objects.filter(o => !sel.has(o.id) && onFl(o) && visible(layerOf(o)) && MAP[o.lib] && (!areaMv || MAP[o.lib].area || isWallObj(o)) && !(MAP[o.lib].area && MAP[o.lib].z === 0 && Math.max(o.w, o.h) > 20)).map(o => { const b = bboxOf(ovb(o)); b.xs = areaMv ? [b.x1, b.x2] : [b.x1, (b.x1 + b.x2) / 2, b.x2]; b.ys = areaMv ? [b.y1, b.y2] : [b.y1, (b.y1 + b.y2) / 2, b.y2]; if (isWallObj(o)) wEnds(o).forEach(q => { b.xs.push(q[0]); b.ys.push(q[1]); }); return b; });
    let bx = null, by = null;
    T.forEach(b => { b.xs.forEach(t => mx.forEach(m => { const d = t - m; if (Math.abs(d) < thr && (!bx || Math.abs(d) < Math.abs(bx))) bx = d; })); b.ys.forEach(t => my.forEach(m => { const d = t - m; if (Math.abs(d) < thr && (!by || Math.abs(d) < Math.abs(by))) by = d; })); });
    let ax = bx || 0, ay = by || 0; const E = 1e-3;
    T.forEach(b => {
      if (bx != null) b.xs.forEach(t => mx.forEach(m => { if (Math.abs(t - (m + ax)) < E) guides.push({ x1: t, x2: t, y1: Math.min(b.y1, M.y1 + ay) - 0.4, y2: Math.max(b.y2, M.y2 + ay) + 0.4 }); }));
      if (by != null) b.ys.forEach(t => my.forEach(m => { if (Math.abs(t - (m + ay)) < E) guides.push({ y1: t, y2: t, x1: Math.min(b.x1, M.x1 + ax) - 0.4, x2: Math.max(b.x2, M.x2 + ax) + 0.4 }); }));
    });
    // gleiche Abstände (wie Illustrator): Verschobenes passt so ein, dass Lücken gleich groß sind
    const gapSnap = (Ms, axis) => {
      const [a1, a2, b1, b2] = axis === 0 ? ['x1', 'x2', 'y1', 'y2'] : ['y1', 'y2', 'x1', 'x2'];
      const ov = T.filter(t => t[b1] < Ms[b2] && t[b2] > Ms[b1]).sort((p, q) => p[a1] - q[a1]); let best = null;
      const cons = (d, chain) => { if (Math.abs(d) < thr && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, chain }; };
      for (let i = 0; i + 1 < ov.length; i++) {
        const A = ov[i], B = ov[i + 1], g = B[a1] - A[a2]; if (g < 0.02) continue;
        if (Ms[a2] <= A[a1] + 1e-6) cons(A[a1] - g - Ms[a2], [Ms, A, B]);
        if (Ms[a1] >= B[a2] - 1e-6) cons(B[a2] + g - Ms[a1], [A, B, Ms]);
        if (Ms[a1] >= A[a2] - 1e-6 && Ms[a2] <= B[a1] + 1e-6) cons(A[a2] + (B[a1] - A[a2] - (Ms[a2] - Ms[a1])) / 2 - Ms[a1], [A, Ms, B]);
      }
      if (!best) return null;
      const sh = best.d, ch = best.chain.map(b => b === Ms ? Object.assign({}, b, { [a1]: b[a1] + sh, [a2]: b[a2] + sh }) : b);
      for (let i = 0; i + 1 < ch.length; i++) {
        const P = ch[i], Q = ch[i + 1], c = (Math.max(P[b1], Q[b1]) + Math.min(P[b2], Q[b2])) / 2;
        guides.push(axis === 0 ? { x1: P[a2], x2: Q[a1], y1: c, y2: c, gap: true } : { y1: P[a2], y2: Q[a1], x1: c, x2: c, gap: true });
      }
      return sh;
    };
    if (data.settings.sxGp === false) return [ax, ay];
    if (bx == null && !areaMv) { const r = gapSnap({ x1: M.x1, x2: M.x2, y1: M.y1 + ay, y2: M.y2 + ay }, 0); if (r != null) ax = r; }
    if (by == null && !areaMv) { const r = gapSnap({ x1: M.x1 + ax, x2: M.x2 + ax, y1: M.y1, y2: M.y2 }, 1); if (r != null) ay = r; }
    return [ax, ay];
  }
  function trussSnap(o) {
    snapMark = null; if (data.settings.sxTr === false) return; const l = MAP[o.lib]; if (!l || !l.cp || !l.cp.length) return;
    let best = null, bd = 0.7;
    data.objects.forEach(q => {
      if (q.id === o.id || q.on === o.id || !onFl(q) || !visible(layerOf(q))) return;
      cpW(q).forEach(d => cpOf(o).forEach(c => {
        const r2_ = ((d.a + 180 - c[2]) % 360 + 360) % 360, [rx, ry] = rot(c[0], c[1], r2_), nx = d.x - rx, ny = d.y - ry, dist = Math.hypot(nx - o.x, ny - o.y);
        if (dist < bd) { bd = dist; best = { x: nx, y: ny, r: r2_ > 180 ? r2_ - 360 : r2_, at: [d.x, d.y], z: q.z }; }
      }));
    });
    if (best) { o.x = r2(best.x); o.y = r2(best.y); o.r = best.r; if (best.z != null) o.z = best.z; snapMark = best.at; }
  }
  // Gleiche Objekte rasten Kante an Kante ein (wie Traversen): z. B. Kabelbrücken, Podeste, Bodenplatten nacheinander legen
  // Einbau in Serverschränke: 19"-Geräte (lib.rackU) rasten in einem Schrank (Serverschrank, Bestandsschrank, Rack) ein und stapeln sich ab 10 cm Höhe nach oben
  const RACK_LIBS = /^(serverRack|rackBuilding|rack|ampRack)$/;
  function rackSnap(o) {
    const l = MAP[o.lib]; if (data.settings.sxRk === false || !l || !l.rackU || o.on) return false;
    const cand = data.objects.filter(q => q.id !== o.id && RACK_LIBS.test(q.lib) && onFl(q) && visible(layerOf(q)));
    const inR = (q, x, y) => { const a = rad(q.r || 0), dx = x - q.x, dy = y - q.y, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(lx) <= q.w / 2 + 0.05 && Math.abs(ly) <= q.h / 2 + 0.05; };
    const rk = cand.filter(q => inR(q, o.x, o.y)).sort((a, b) => a.w * a.h - b.w * b.h)[0]; if (!rk) { if (o.rk) { delete o.rk; } return false; }
    const U = 0.0445, hz = Math.max(U, +l.hz || U), others = data.objects.filter(q => q.id !== o.id && q.rk === rk.id && q.z != null).map(q => [+q.z, +q.z + Math.max(U, +(MAP[q.lib] || {}).hz || U)]);
    const free = z => !others.some(([a, b]) => z < b - 0.001 && z + hz > a + 0.001);
    let z = o.rk === rk.id && o.z != null && free(+o.z) ? +o.z : 0.1; while (!free(z) && z < 2.2) z += U;
    const a = rad(rk.r || 0), off = Math.max(0, rk.h / 2 - o.h / 2 - 0.04); // an die Front des Schranks (oben in 2D)
    o.x = r2(rk.x + Math.sin(a) * off); o.y = r2(rk.y - Math.cos(a) * off); o.r = rk.r || 0; o.z = Math.round(z * 1000) / 1000; o.rk = rk.id; return true;
  }
  // Adapter (Y-Kabel, Adapter, Spezialkabel) rasten auf der nächsten Kabelstrecke ein und drehen sich in Kabelrichtung
  const isAdapter = lib => lib === 'conn' || /^ad[A-Z]/.test(lib || '');
  function cableSnap(o) {
    if (FREE() || data.settings.sxCb === false || !isAdapter(o.lib)) return false;
    let best = null, bd = 0.35;
    data.cables.forEach(c => { if (!onFl(o) || !visible(cLayer(c))) return; const P = cablePts(c);
      for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], ay = P[i - 1][1], dx = P[i][0] - ax, dy = P[i][1] - ay, L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy) / L2)), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(o.x - px, o.y - py);
        if (d < bd) { bd = d; best = { x: px, y: py, r: Math.atan2(dy, dx) * 180 / Math.PI }; } } });
    if (!best) return false; o.x = r2(best.x); o.y = r2(best.y); o.r = Math.round(((best.r % 360) + 360) % 360); return true;
  }
  function sameSnap(o) {
    if (data.settings.sxSm === false) return false;
    const l = MAP[o.lib]; if (!l || l.cp || l.tw || l.text || l.wi === true || isWallObj(o) || o.on || !o.w || !o.h) return false;
    let best = null, bd = 0.4;
    data.objects.forEach(q => {
      if (q.id === o.id || q.lib !== o.lib || !onFl(q) || !visible(layerOf(q)) || !q.w || !q.h) return;
      const dr = (((o.r || 0) - (q.r || 0)) % 180 + 180) % 180; if (dr > 25 && dr < 155) return;
      const [lx, ly] = toLocal(q, [o.x, o.y]), ex = (q.w + o.w) / 2, ey = (q.h + o.h) / 2;
      const c = [];
      if (Math.abs(ly) < ey) { const sx = lx < 0 ? -1 : 1; c.push([sx * ex, Math.abs(ly) < .25 ? 0 : ly]); }
      if (Math.abs(lx) < ex) { const sy = ly < 0 ? -1 : 1; c.push([Math.abs(lx) < .25 ? 0 : lx, sy * ey]); }
      c.forEach(([cx, cy]) => { const d = Math.hypot(cx - lx, cy - ly); if (d < bd) { bd = d; best = { q, cx, cy }; } });
    });
    if (!best) return false;
    const [dx, dy] = rot(best.cx, best.cy, best.q.r || 0), qr = best.q.r || 0, flip = Math.abs((((o.r || 0) - qr) % 360 + 540) % 360 - 180) < 90;
    o.x = r2(best.q.x + dx); o.y = r2(best.q.y + dy); o.r = r2((qr + (flip ? 180 : 0)) % 360); snapMark = [o.x, o.y]; return true;
  }
  function syncChildren(par) {
    data.objects.forEach(c => { if (c.on !== par.id) return; const [dx, dy] = rot(c.t || 0, c.s || 0, par.r || 0); c.x = r2(par.x + dx); c.y = r2(par.y + dy); c.r = ((par.r || 0) + (c.dr || 0)) % 360; const cl = MAP[c.lib] || {}; c.z = r2(cl.cls === 'hoist' ? zOf(par) + hzOf(par) : Math.max(0, zOf(par) - (cl.hz || 0.3))); });
  }
  const attachable = l => l && !l.tw && !l.area && !l.text && (l.cls === 'fix' || l.cls === 'hoist' || l.cls === 'box' && l.layer === 'licht') && l.pack !== false || (l && (l.cls === 'fix' || l.cls === 'hoist'));
  function trussAttach(o) {
    const l = MAP[o.lib]; delete o.on; delete o.t; delete o.s; delete o.dr;
    if (!attachable(l)) return;
    let best = null, bd = 1e9;
    data.objects.forEach(q => {
      const ql = MAP[q.lib]; if (!ql || !(q.lib === 'pipe' || (ql.tw && ql.cp && ql.cp.length === 2)) || q.id === o.id || !onFl(q)) return; // Traversen und Rohre (Pipes)
      const [lx, ly] = toLocal(q, [o.x, o.y]), half = q.w / 2, m = Math.max(0.3, q.h);
      if (Math.abs(lx) <= half + 0.05 && Math.abs(ly) <= m && Math.abs(ly) < bd) { bd = Math.abs(ly); best = { q, lx: Math.max(-half, Math.min(half, lx)) }; }
    });
    if (best) { o.on = best.q.id; o.t = r2(best.lx); o.s = 0; o.dr = ((o.r || 0) - (best.q.r || 0)) % 360; syncChildren(best.q); }
    if (!o.on) delete o.z;
  }
  function startMove(p, primary) {
    const orig = {};
    sel.forEach(id => { const o = findAny(id); if (!o) return; orig[id] = o.pts ? { pts: o.pts.map(a => a.slice()) } : o.a && o.b && !o.lib ? { a: o.a.slice(), b: o.b.slice() } : { x: o.x, y: o.y, z: o.z || 0, r: o.r || 0 }; });
    const conn = [];
    sel.forEach(id => { const w = findAny(id); if (!isWallObj(w)) return; wEnds(w).forEach((E, k) => wallEndsAt(E, sel).forEach(c => conn.push({ id: c.id, end: c.end, wid: id, mend: k }))); });
    drag = { mode: 'move', start: p, orig, primary, moved: false, conn };
  }
  function startHandle(h, p) {
    const id = [...sel][0], o = findAny(id); if (!o) return;
    drag = { mode: 'handle', h, id, start: p, orig: JSON.parse(JSON.stringify(o)) };
    if (isWallObj(o) && /^w[01]$/.test(h)) drag.conn = wallEndsAt(wEnds(o)[+h[1]], new Set([o.id]));
  }
  svg.addEventListener('pointermove', e => {
    const p = scr2w(e); cursor = { x: p[0], y: p[1] }; queueCursor(); $('#pl-coord').textContent = `x ${r2(p[0]).toLocaleString('de-DE')} m · y ${r2(p[1]).toLocaleString('de-DE')} m`;
    if (pasting) { pasteMove(p, e); return; }
    if (!drag && tool === 'select') { const eh = edgeAt(p), was = !!edgeHint; edgeHint = eh; if (eh || was) raf(render); }
    if (drag && drag.mode === 'parallel') return parallelPreview(p, e);
    if (!drag || (drag.mode === 'cable' && tool === 'cable') || (drag.mode === 'wall' && tool === 'wall') || ((drag.mode === 'dim' || drag.mode === 'dimoff') && tool === 'dim')) { if (tool === 'cable' || tool === 'dim' || tool === 'wall') previewTemp(p, e); return; }
    if (drag.mode === 'pan') { data.view.x = drag.vx + e.clientX - drag.sx; data.view.y = drag.vy + e.clientY - drag.sy; return fastView(); }
    if (drag.mode === 'box') { drag.b = p; sel = new Set(drag.base); const x1 = Math.min(drag.a[0], p[0]), x2 = Math.max(drag.a[0], p[0]), y1 = Math.min(drag.a[1], p[1]), y2 = Math.max(drag.a[1], p[1]);
      data.objects.forEach(o => { if (!onFl(o) || !visible(layerOf(o)) || locked(layerOf(o))) return; if (o.x >= x1 && o.x <= x2 && o.y >= y1 && o.y <= y2) sel.add(o.id); });
      data.cables.forEach(c => { if (onFl(c) && cablePts(c).every(q => q[0] >= x1 && q[0] <= x2 && q[1] >= y1 && q[1] <= y2)) sel.add(c.id); });
      temp = `<rect class="boxsel" x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}"/>`; return raf(render); }
    if (drag.mode === 'move') {
      let dx = p[0] - drag.start[0], dy = p[1] - drag.start[1];
      if (!drag.moved && Math.hypot(dx, dy) * data.view.z < 3) return; drag.moved = true;
      if (vw !== 'top') {
        const al = (e.altKey && !drag.copy) || FREE(), sn = data.settings.snap && !al ? 0.25 : 0;
        sel.forEach(id => { const o = objById(id), g = drag.orig[id]; if (!o || !g || o.on || locked(layerOf(o))) return; const du = snapV(dx, sn), dz = snapV(-dy, sn);
          if (vw === 'front') o.x = r2(g.x + du); else o.y = r2(g.y + du); o.z = r2(Math.max(0, g.z + dz)); });
        sel.forEach(id => { const o = objById(id); if (o && MAP[o.lib] && MAP[o.lib].tw) syncChildren(o); });
        return raf(() => { render(); renderLists(); });
      }
      const al = (e.altKey && !drag.copy) || FREE(), prim = drag.orig[drag.primary], s = al ? 0 : step();
      if (prim && prim.x != null && s) { dx = snapV(prim.x + dx, s) - prim.x; dy = snapV(prim.y + dy, s) - prim.y; } else if (s) { dx = snapV(dx, s); dy = snapV(dy, s); }
      guides = []; if (data.settings.sguides !== false && !al && vw === 'top') { const [gx, gy] = smartGuides(dx, dy); dx += gx; dy += gy; }
      sel.forEach(id => { const o = findAny(id), g = drag.orig[id]; if (!o || !g) return; if (g.pts) { o.pts = g.pts.map(a => [a[0] + dx, a[1] + dy]); } else if (g.a) { o.a = [g.a[0] + dx, g.a[1] + dy]; o.b = [g.b[0] + dx, g.b[1] + dy]; } else { o.x = r2(g.x + dx); o.y = r2(g.y + dy); } });
      if ((drag.conn || []).length || [...sel].some(id => isWallObj(findAny(id)))) {
        (drag.conn || []).forEach(c => { const cw = findAny(c.id), mw = findAny(c.wid); if (!cw || !mw) return; const E = wEnds(cw), M = wEnds(mw); E[c.end] = M[c.mend]; setWallEnds(cw, E[0], E[1]); });
        resnapWi();
      }
      if (sel.size === 1 && !al && data.settings.sguides !== false && vw === 'top') { const oh = objById([...sel][0]); if (oh) hostSnap(oh); }
      if (sel.size === 1 && !al) { const o1 = objById([...sel][0]); if (o1) { if (MAP[o1.lib] && MAP[o1.lib].cp) trussSnap(o1); else if (wallItem(MAP[o1.lib]) && MAP[o1.lib].port) { wallSnap(o1); } else if (wallItem(MAP[o1.lib])) { if (!wallSnap(o1, true)) { const g0 = drag.orig[o1.id]; if (g0) { o1.x = g0.x; o1.y = g0.y; } } } else { trussAttach(o1); if (!e.altKey && !rackSnap(o1) && !cableSnap(o1)) sameSnap(o1); } } } else snapMark = null;
      sel.forEach(id => { const o = objById(id); if (o && MAP[o.lib] && MAP[o.lib].tw) syncChildren(o); });
      // Schneller Weg beim Ziehen: nur Lage der gezogenen Objekte und die Auswahl-Ebene ändern, nicht den ganzen Plan neu aufbauen
      const fast = vw === 'top' && !(drag.conn || []).length && [...sel].every(id => { const o = objById(id); return o && MAP[o.lib] && !isWallObj(o) && !MAP[o.lib].tw && !MAP[o.lib].cp && !o.tr && !data.cables.some(c => c.a === id || c.b === id) && !data.objects.some(q => q.on === id); });
      if (fast) return raf(() => { const ov = world.querySelector('#pl-ov'); let ok = !!ov; sel.forEach(id => { const o = objById(id), el = world.querySelector('g.obj[data-id="' + id + '"]'); if (!o || !el) { ok = false; return; } el.setAttribute('transform', objTf(o)); }); if (ok) ov.innerHTML = overlay(); else { render(); renderLists(); } });
      return raf(() => { render(); renderLists(); });
    }
    if (drag.mode === 'handle') return handleMove(p, e);
  });
  svg.addEventListener('pointerup', e => {
    if (!drag) return; const m = drag.mode; stage.classList.remove('panning');
    if (m === 'pan') { drag = null; markDirty(); return; }
    if (m === 'box') { drag = null; temp = null; refresh(); return; }
    if (m === 'move' && !drag.moved) { drag = null; refresh(); return; }
    if (m === 'move' || m === 'handle') { drag = null; snapMark = null; guides = []; commit(); refresh(); return; }
  });
  svg.addEventListener('dblclick', e => {
    if (tool === 'cable') { finishCable(); return; }
    if (tool === 'wall') { finishWall(); return; }
    if (editing) return;
    let hi = hitInfo(e); if (!hi.id) { const t = document.elementFromPoint(e.clientX, e.clientY), g = t && t.closest('#pl-world [data-id]'); if (g) hi = { id: g.dataset.id }; }
    if (hi.id && sel.size > 1 && (objById(hi.id) || {}).grp && sel.has(hi.id)) { sel = new Set([hi.id]); refresh(); showToast('Einzelnes Objekt der Gruppe ausgewählt', 'info', 1800); return; }
    if (hi.id && tab !== 'obj') { tab = 'obj'; renderPanel(); }
    if (hi.id) { const o = objById(hi.id), c = data.cables.find(x => x.id === hi.id), d = data.dims.find(x => x.id === hi.id);
      if (o && MAP[o.lib] && MAP[o.lib].text) { sel = new Set([o.id]); editLabel('text', o, false); return; }
      if (c) { sel = new Set([c.id]); editLabel('cable', c); return; }
      if (d) { sel = new Set([d.id]); editLabel('dim', d); return; } }
    const i = $('#pr-label'); if (i) { i.focus(); i.select(); }
  });
  svg.addEventListener('contextmenu', e => {
    e.preventDefault(); if (tool === 'cable' && drag && drag.mode === 'cable') { finishCable(); return; }
    if (tool === 'wall' && drag) { finishWall(); return; }
    let hi = hitInfo(e); if (!hi.id) { const t = document.elementFromPoint(e.clientX, e.clientY), g = t && t.closest('#pl-world [data-id]'); if (g) hi = { id: g.dataset.id }; }
    if (hi.id && !sel.has(hi.id)) { sel = expandGrp(new Set([hi.id])); refresh(); }
    openCtx(e.clientX, e.clientY, hi.id ? 'ctx-sel' : 'ctx-empty');
  });
  // Zoomen/Verschieben: nur die Ansichts-Transformation setzen (billig), den teuren Neuaufbau des Plans erst, wenn die Bewegung kurz ruht
  let viewTimer = 0, viewDirty = false;
  function fastView(dirty) { const v = data.view; world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.z})`); updateHud(); viewDirty = viewDirty || !!dirty; clearTimeout(viewTimer); viewTimer = setTimeout(() => { const d = viewDirty; viewDirty = false; render(); if (d) markDirty(); }, 140); }
  let rafId = 0; function raf(fn) { if (rafId) return; rafId = requestAnimationFrame(() => { rafId = 0; fn(); }); }
  TouchNav(stage, () => data.view, v => { Object.assign(data.view, v); raf(render); }, { start: () => { drag = null; temp = null; stage.classList.remove('panning'); }, end: () => markDirty() });
  svg.addEventListener('wheel', e => {
    e.preventDefault(); const v = data.view, r = svg.getBoundingClientRect();
    const zoomy = e.ctrlKey || e.metaKey || e.deltaMode === 1 || (Math.abs(e.deltaY) >= 100 && e.deltaX === 0);
    if (!zoomy) { v.x -= e.deltaX; v.y -= e.deltaY; return fastView(); }
    const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), nz = Math.min(500, Math.max(2, v.z * k)), mx = e.clientX - r.left, my = e.clientY - r.top;
    v.x = mx - (mx - v.x) * nz / v.z; v.y = my - (my - v.y) * nz / v.z; v.z = nz; fastView(true);
  }, { passive: false });

  // Flächen beim Aufziehen an Kanten und Mitten anderer Objekte einrasten (Breite und Lage der Nachbarfläche übernehmen), mit Hilfslinien
  function objSnapLocal(val, ax, g, e, skipId) {
    if ((e.altKey || FREE()) || data.settings.sguides === false || vw !== 'top' || Math.abs(((g.r || 0) % 90 + 90) % 90) > 0.01) return val;
    const u = rot(ax === 0 ? 1 : 0, ax === 0 ? 0 : 1, g.r || 0), wax = Math.abs(u[0]) > .5 ? 0 : 1, uc = u[wax], base = wax === 0 ? g.x : g.y, cur = base + uc * val, thr = 10 / data.view.z; let best = null;
    data.objects.forEach(o => { if (o.id === skipId || !onFl(o) || !visible(layerOf(o)) || !MAP[o.lib] || MAP[o.lib].text || (MAP[o.lib].area && MAP[o.lib].z === 0 && Math.max(o.w, o.h) > 20)) return;
      const b = bboxOf(ovb(o)), ts = wax === 0 ? [b.x1, (b.x1 + b.x2) / 2, b.x2] : [b.y1, (b.y1 + b.y2) / 2, b.y2];
      ts.forEach(t => { const d = t - cur; if (Math.abs(d) < thr && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t, b }; }); });
    if (!best) return val;
    const b = best.b, ext = (g.w + g.h) / 2 + .4; guides.push(wax === 0 ? { x1: best.t, x2: best.t, y1: Math.min(b.y1, g.y - ext), y2: Math.max(b.y2, g.y + ext) } : { y1: best.t, y2: best.t, x1: Math.min(b.x1, g.x - ext), x2: Math.max(b.x2, g.x + ext) });
    return (best.t - base) / uc;
  }
  function handleMove(p, e) {
    const d = drag, o = findAny(d.id); if (!o) return; const g = d.orig, s = (e.altKey || FREE()) ? 0 : step();
    if (o.poly && /^[pq]\d+$/.test(d.h)) polyDrag(o, d, p, s, e);
    else if (d.h === 'rot') { let a = Math.atan2(p[1] - o.y, p[0] - o.x) * 180 / Math.PI + 90; const q = e.shiftKey || (data.settings.snap && !FREE()) ? (e.shiftKey ? 45 : 5) : 0; if (q) a = Math.round(a / q) * q; o.r = ((Math.round(a * 10) / 10) % 360 + 360) % 360; if (o.r > 180) o.r -= 360; if (MAP[o.lib] && MAP[o.lib].tw) syncChildren(o); }
    else if (/^w[01]$/.test(d.h) && isWallObj(o)) {
      const k = +d.h[1], other = wEnds(g)[1 - k], skip = new Set([o.id, ...(d.conn || []).map(c => c.id)]);
      const q = wallPointSnap(p, e, false, skip);
      if (!setWallEnds(o, k === 0 ? q : other, k === 0 ? other : q)) return;
      (d.conn || []).forEach(c => { const cw = findAny(c.id); if (!cw) return; const E = wEnds(cw); E[c.end] = q; setWallEnds(cw, E[0], E[1]); });
      resnapWi();
    }
    else if (/^d[lr]$/.test(d.h) && wallItem(MAP[o.lib]) && !MAP[o.lib].port) {
      const sg = d.h === 'dr' ? 1 : -1, lp = rot(p[0] - g.x, p[1] - g.y, -(g.r || 0)), fixed = -sg * g.w / 2;
      let mv = lp[0]; guides = [];
      { let bm = null, bd = 0.2; // Ende rastet an Wandenden (außen/innen) ein, damit ein Fensterband eine Wand ganz ersetzen kann
        data.objects.forEach(q => { if (!isWallObj(q) || !onFl(q) || q.id === o.id) return; [q.w / 2, q.w / 2 - q.h / 2, -q.w / 2, -q.w / 2 + q.h / 2].forEach(k => { const [ex, ey] = rot(k, 0, q.r || 0), le = rot(q.x + ex - g.x, q.y + ey - g.y, -(g.r || 0)); if (Math.abs(le[1]) < 0.6 && Math.abs(le[0] - mv) < bd) { bd = Math.abs(le[0] - mv); bm = le[0]; } }); });
        if (bm !== null && !(e.altKey || FREE())) mv = bm; }
      let nw = Math.max(0.3, (mv - fixed) * sg); if (s && mv === lp[0]) nw = Math.max(0.3, Math.round(nw / 0.05) * 0.05);
      const [dx, dy] = rot(fixed + sg * nw / 2, 0, g.r || 0); o.w = r2(nw); o.x = r2(g.x + dx); o.y = r2(g.y + dy);
    }
    else if (/^[nesw]$/.test(d.h) && MAP[o.lib].area) { // Kante: nur in eine Richtung ziehen
      const hz = d.h === 'e' || d.h === 'w', sg = d.h === 'e' || d.h === 's' ? 1 : -1, min = (MAP[o.lib].min || 0.2), pl = rot(p[0] - g.x, p[1] - g.y, -(g.r || 0));
      let v = hz ? pl[0] : pl[1]; if (s) v = Math.round((v + (hz ? g.x : g.y)) / s) * s - (hz ? g.x : g.y);
      guides = []; v = objSnapLocal(v, hz ? 0 : 1, g, e, o.id);
      const len = hz ? g.w : g.h, fixed = -sg * len / 2, nl = Math.max(min, (v - fixed) * sg), c = fixed + sg * nl / 2, [dx, dy] = rot(hz ? c : 0, hz ? 0 : c, g.r || 0);
      if (hz) o.w = r2(nl); else o.h = r2(nl); o.x = r2(g.x + dx); o.y = r2(g.y + dy);
    }
    else if (/^(nw|ne|se|sw)$/.test(d.h)) {
      const sx = d.h[1] === 'e' ? 1 : -1, sy = d.h[0] === 's' ? 1 : -1, min = (MAP[o.lib].min || 0.2);
      const f = [-sx * g.w / 2, -sy * g.h / 2], pl = rot(p[0] - g.x, p[1] - g.y, -(g.r || 0));
      let px = pl[0], py = pl[1]; if (s) { const [wx, wy] = rot(px, py, g.r || 0); const sn = [snapV(g.x + wx, s), snapV(g.y + wy, s)]; const b = rot(sn[0] - g.x, sn[1] - g.y, -(g.r || 0)); px = b[0]; py = b[1]; }
      if (!MAP[o.lib].text) { guides = []; px = objSnapLocal(px, 0, g, e, o.id); py = objSnapLocal(py, 1, g, e, o.id); }
      if (MAP[o.lib].text) { o.h = r2(Math.max(0.15, Math.abs(py - f[1]))); o.w = o.h * 4; return raf(() => { render(); }); }
      const nw = Math.max(min, Math.abs(px - f[0])), nh = Math.max(min, Math.abs(py - f[1]));
      const cl = [f[0] + sx * nw / 2, f[1] + sy * nh / 2], cw = rot(cl[0], cl[1], g.r || 0);
      o.w = r2(nw); o.h = r2(nh); o.x = r2(g.x + cw[0]); o.y = r2(g.y + cw[1]);
    } else if (d.h[0] === 'v') { const i = +d.h.slice(1), sp = snapPoint(p, e); o.pts[i] = sp.p; if (i === 0) o.a = sp.obj || null; if (i === o.pts.length - 1) o.b = sp.obj || null; if (e.shiftKey && i > 0) { const q = o.pts[i - 1], dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); o.pts[i] = dx > dy ? [sp.p[0], q[1]] : [q[0], sp.p[1]]; } }
    else if (d.h[0] === 'm') { const i = +d.h.slice(1); if (!d.inserted) { o.pts.splice(i, 0, snapPoint(p, e).p); d.inserted = true; d.h = 'v' + i; if (o.a != null && i === 0) { } } }
    else if (d.h === 'do') { const g = dimGeo({ a: o.a, b: o.b }); const v = (p[0] - o.a[0]) * g.nx + (p[1] - o.a[1]) * g.ny; o.off = e.altKey ? r2(v) : snapV(v, 0.05); if (Math.abs(o.off) < 0.03) o.off = 0; } else if (d.h === 'da') o.a = snapPoint(p, e).p; else if (d.h === 'db') o.b = snapPoint(p, e).p;
    raf(() => { render(); renderLists(); });
  }

  // Kabel & Maßlinien
  // Umschalt: Winkel in 45°-Schritten (0/45/90 …) vom letzten Punkt aus
  function angSnap(last, p) {
    const dx = p[0] - last[0], dy = p[1] - last[1], L = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), st = cstep() || 0.01;
    const d = Math.round(L / st) * st, c = Math.cos(a), sn = Math.sin(a), diag = Math.abs(c) > 0.1 && Math.abs(sn) > 0.1;
    return [last[0] + (Math.abs(c) < 1e-6 ? 0 : (diag ? d * c : snapV(last[0] + dx, st) - last[0])), last[1] + (Math.abs(sn) < 1e-6 ? 0 : (diag ? d * sn : snapV(last[1] + dy, st) - last[1]))];
  }
  // Kabel an einem Ende weiterführen
  function resumeCable(c, atStart) {
    data.cables = data.cables.filter(x => x !== c); const pts = c.pts.map(q => q.slice());
    drag = { mode: 'cable', pts: atStart ? pts.reverse() : pts, a: atStart ? c.b : c.a, resume: c, flip: !!atStart, vs: (c.vs || []).map(v => Object.assign({}, v)) }; sel = new Set(); temp = null; buildTools(); refresh();
  }
  function endNear(p) {
    if (tool !== 'cable' && tool !== 'select') return null; const r = 14 / data.view.z; let best = null, bd = r;
    data.cables.forEach(c => { if (!onFl(c) || !visible(cLayer(c)) || locked(cLayer(c))) return; const pts = cablePts(c); [[0, pts[0]], [1, pts[pts.length - 1]]].forEach(([k, q]) => { if (tool === 'cable' && (k === 0 ? c.a : c.b)) return; /* an ein Gerät gebundenes Ende wird nicht fortgesetzt: neues Kabel startet am Gerät */ const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = { c, start: k === 0 }; } }); });
    return best;
  }
  function cableClick(p, e) {
    if (!drag || drag.mode !== 'cable') { const en = endNear(p); if (en && !(e.altKey || FREE())) { resumeCable(en.c, en.start); return; } }
    const sp = snapPoint(p, e);
    if (!drag || drag.mode !== 'cable') { drag = { mode: 'cable', pts: [sp.obj ? sp.p : guideSnap(sp.p, e)], a: sp.obj || null, vs: [] }; }
    else {
      let q = sp.p; const last = drag.pts[drag.pts.length - 1];
      if (e.shiftKey) { q = angSnap(last, p); sp.obj = null; } else if (!sp.obj) q = ortho(last, guideSnap(q, e), e);
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) < 0.05) { if (e.detail >= 2) finishCable(); return; }
      drag.pts.push(q); drag.b = sp.obj || null;
      if (sp.obj && sp.obj !== drag.a) { finishCable(); return; }
    }
    previewTemp(p, e);
  }
  // Kabel automatisch verlegen: rechtwinklig um Geräte herum, vorhandene Kabelwege mitbenutzen (PL.cab.plan)
  // Zwei gewählte Geräte (Reihenfolge der Auswahl): Kabel automatisch dazwischen verlegen
  function connPair() { const ids = [...sel]; if (ids.length !== 2) return null; const A = objById(ids[0]), B = objById(ids[1]); const ok = o => o && MAP[o.lib] && !MAP[o.lib].area && !MAP[o.lib].text && !isWallObj(o) && o.w > 0 && o.h > 0; return ok(A) && ok(B) ? [A, B] : null; }
  // Kabel in 3D: zwei Geräte nacheinander anklicken, Varianten wie in 2D
  function cabStepHtml() { return data.settings.cableAuto === false ? `<span class="pl-sep"></span><label class="pl-chk" title="Raster für Kabelpunkte (Alt = frei)">Kabelraster<select class="form-input pl-wt" id="pl-cstep">${[[0.02, '2 cm'], [0.05, '5 cm'], [0.1, '10 cm'], [0.25, '25 cm'], [0.5, '50 cm']].map(([v, n]) => `<option value="${v}" ${Math.abs((data.settings.cableStep != null ? +data.settings.cableStep : 0.05) - v) < 1e-9 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''; }
  // Gemeinsame Kabel-Leiste für 2D und 3D: Typ, Stecker, Auto/Manuell, Wegart
  const ROUTE_OPTS = [['rec', 'Empfohlen'], ['short', 'Kürzester'], ['bridge', 'Brücken'], ['way', 'Kanal']];
  function cabBarHtml() {
    const st = data.settings, auto = st.cableAuto !== false, rm = st.cableRoute || 'rec', cur = st.cable, subs = CB().subs(cur), sub = (st.cableSub || {})[cur] || subs[0].k;
    return Object.entries(CABLES).map(([k, c], i) => `<button type="button" class="pl-ct ${cur === k ? 'on' : ''}" data-cable="${k}" title="Taste ${i + 1}"><i style="background:${c.c}"></i>${c.n}</button>`).join('') +
      `<select class="form-input pl-wt" id="pl-csub" title="Steckertyp für neue Kabel">${subs.map(x => `<option value="${x.k}" ${sub === x.k ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select><span class="pl-sep"></span>` +
      `<span class="pl-views" title="Auto: Gerät anklicken, dann Ziel, der Weg wird berechnet. Manuell: Punkte selbst setzen."><button type="button" class="pl-vw ${auto ? 'on' : ''}" data-cmode="auto">Auto</button><button type="button" class="pl-vw ${auto ? '' : 'on'}" data-cmode="man">Manuell</button></span>` +
      (auto ? `<select class="form-input pl-wt" id="pl-croute" title="Bevorzugter Weg bei Auto">${ROUTE_OPTS.map(([k, n]) => `<option value="${k}" ${rm === k ? 'selected' : ''}>${n}</option>`).join('')}</select>` : '');
  }
  function cabBarRefresh() { buildTools(); if (cab3) { cab3.innerHTML = cabBarHtml(); } }
  function cabBarClick(c) {
    if (c.dataset.cable) data.settings.cable = c.dataset.cable;
    else if (c.dataset.cmode) { if (c.dataset.cmode === 'auto') delete data.settings.cableAuto; else data.settings.cableAuto = false; }
    markDirty(); cabBarRefresh();
  }
  function cabBarChange(e) {
    const id = e.target.id; if (id === 'pl-csub') { data.settings.cableSub = Object.assign({}, data.settings.cableSub, { [data.settings.cable]: e.target.value }); markDirty(); return true; }
    if (id === 'pl-croute') { data.settings.cableRoute = e.target.value; markDirty(); return true; } return false;
  }
  let cab3 = null;
  function cabBar3D(on) {
    if (!on || !v3) { if (cab3) { cab3.remove(); cab3 = null; } return; }
    if (!cab3) { cab3 = document.createElement('div'); cab3.className = 'pl-cabbar'; stage.appendChild(cab3); cab3.addEventListener('click', e => { const c = e.target.closest('[data-cable],[data-cmode]'); if (c) cabBarClick(c); }); cab3.addEventListener('change', cabBarChange); }
    cab3.innerHTML = cabBarHtml();
  }
  window.PL_CABBAR = (S, t) => cabBar3D(t === 'cable');
  const devOk = o => o && MAP[o.lib] && !MAP[o.lib].area && !MAP[o.lib].text && !isWallObj(o) && o.w > 0 && o.h > 0;
  // Eine Verlegefunktion für alles (2D-Klick, 3D-Klick, Auswahl von zwei Geräten): Kabel anlegen, Weg berechnen, Varianten anbieten
  function autoConnect(aId, bId) {
    const A = objById(aId), B = objById(bId); if (!devOk(A) || !devOk(B) || A === B) return false;
    const c = { id: uid(), type: data.settings.cable, sub: (data.settings.cableSub || {})[data.settings.cable] || undefined, pts: [[A.x, A.y], [B.x, B.y]], a: A.id, b: B.id, label: '', fl: data.floor };
    data.cables.push(c); sel = new Set([c.id]); const auto = data.settings.cableAuto !== false, vars = auto ? routeVariants(c) : [];
    if (vars.length) showVariants(c, vars, data.settings.cableRoute || 'rec'); commit(); refresh(); if (v3 && window.PL3D) PL3D.rebuild();
    showToast('Kabel verlegt (' + (CABLES[c.type] || CABLES.dmx).n + ').' + (vars.length > 1 ? ' Weg rechts wählen.' : !auto ? ' Manuell: gerade Verbindung, Punkte in 2D anpassen.' : ''), 'success'); return true;
  }
  function connect3D(aId, bId) { return autoConnect(aId, bId); }
  function connectPair() { const pr = connPair(); if (pr) autoConnect(pr[0].id, pr[1].id); }
  // Wegearten: Kabelbrücke / Defender / Gummimatte (bridge) und Kabelkanal / Kabeltrasse (way). Modus: short, bridge, way, rec
  const MODE_LBL = { short: 'Kürzester Weg', bridge: 'Über Kabelbrücken und Matten', way: 'Über Kabelkanal / Trasse', rec: 'Empfohlen: über vorhandene Kabelwege' };
  function cabObst(mode, softWalls) {
    const obst = []; data.objects.forEach(o => { const l = MAP[o.lib]; if (o.on && l && !l.text && !l.hang && onFl(o) && visible(layerOf(o)) && o.w > 0 && o.h > 0) { const h0 = objById(o.on); if (h0 && TABLE_H[h0.lib]) obst.push({ o, hard: true }); } /* Notebooks, Geräte auf Tischen: Kabel laufen nicht darüber */
      if (!l || !onFl(o) || !visible(layerOf(o)) || l.text || o.on || l.tw || l.cls === 'hoist' || l.cls === 'truss' || l.hang) return;
      if (l.bridge) { const mat = /mat/i.test(o.lib); /* Defender / Kabelbrücke ohne Gummimatte bevorzugt: deutlich billiger als Matten */ obst.push({ o, soft: mode === 'short' ? 0.3 : 0, mul: mode === 'short' ? null : mode === 'bridge' ? (mat ? .5 : .22) : mode === 'way' ? (mat ? .85 : .6) : (mat ? .18 : .07) }); return; } /* Kabelbrücke / Defender / Gummimatte: Kabel dürfen darüber */
      if (l.way) { obst.push({ o, soft: mode === 'short' ? 0.3 : 0, mul: mode === 'short' ? null : mode === 'way' ? .12 : mode === 'bridge' ? .8 : .3 }); return; } /* Kabelkanal / Kabeltrasse */
      if (/^(door|doorA|doorD|doorS|doorG|gate)$/.test(o.lib)) { obst.push({ o, free: true }); return; } /* Tür / Tor: Kabel dürfen hindurch */
      if (isWallObj(o)) { if (mode !== 'short') obst.push({ o, edge: true, mul: .25 }); if (!o.inv) obst.push(softWalls ? { o, soft: 60 } : { o, hard: true, wall: true }); } else if (l.area) { if (l.z === 0 && Math.max(o.w, o.h) > 20) return; obst.push({ o, soft: o.sb ? 6 : 1.2 }); } else if (TABLE_H[o.lib]) obst.push({ o, soft: .3 }); /* Tisch: Kabel laufen darunter durch oder liegen auf der Platte */ else if (o.w > 0 && o.h > 0) obst.push({ o, hard: true }); });
    return obst;
  }
  // Globale Hitbox-Regel für Kabel: Ein von Hand gezeichneter Weg darf nicht durch feste Geräte (Kühlschrank, Schrank, Case …) laufen.
  // Jede Strecke, die eine feste Standfläche schneidet, wird mit der automatischen Verlegung um das Hindernis geführt. Böden, Tische, Matten und Türen bleiben passierbar.
  function segHitsRect(a, b, o, pad) {
    const ang = (o.r || 0) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), loc = p => [(p[0] - o.x) * ca + (p[1] - o.y) * sa, -(p[0] - o.x) * sa + (p[1] - o.y) * ca];
    const p = loc(a), q = loc(b), hw = o.w / 2 + pad, hh = o.h / 2 + pad, dx = q[0] - p[0], dy = q[1] - p[1]; let t0 = 0, t1 = 1;
    for (const [pp, qq] of [[-dx, p[0] + hw], [dx, hw - p[0]], [-dy, p[1] + hh], [dy, hh - p[1]]]) { if (pp === 0) { if (qq < 0) return false; } else { const r = qq / pp; if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } }
    return t0 <= t1;
  }
  function fixCableHits(c) {
    try {
      const own = new Set([c.a, c.b].filter(Boolean)), ob = cabObst('rec').filter(x => !own.has(x.o.id)), hard = ob.filter(x => x.hard && !x.wall);
      if (!hard.length) return false;
      const pts = cablePts(c), out = [pts[0]]; let changed = false;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        if (!hard.some(x => segHitsRect(a, b, x.o, .03))) { out.push(b); continue; }
        const res = CB().plan([{ id: 'fx', A: { x: a[0], y: a[1], w: .02, h: .02, r: 0 }, B: { x: b[0], y: b[1], w: .02, h: .02, r: 0 } }], ob, { cell: 0.2, mode: 'rec' }), r = res.get('fx');
        if (r && r.length >= 2 && !r.slice(1).some((p, k) => hard.some(x => segHitsRect(r[k], p, x.o, .0)))) { r.slice(1, -1).forEach(p => out.push(p)); out.push(b); changed = true; } else out.push(b);
      }
      if (changed) { c.pts = out.filter((p, k) => !k || Math.hypot(p[0] - out[k - 1][0], p[1] - out[k - 1][1]) > .005); if (CB().tidy) c.pts = CB().tidy(c.pts) || c.pts; }
      return changed;
    } catch (e) { return false; }
  }
  function planItems(list) { const items = []; list.forEach(c => { const A = c.a && objById(c.a), B = c.b && objById(c.b); if (A && B && A !== B && A.w > 0 && A.h > 0 && B.w > 0 && B.h > 0 && onFl(A) && onFl(B)) { const wx = o => { const ex = exitSide(o); return ex ? Object.assign({}, o, { ex }) : o; }; items.push({ id: c.id, A: wx(A), B: wx(B) }); } }); return items; }
  function planCables(list, mode) {
    const items = planItems(list); planCables.thru = 0; planCables.fail = 0; if (!items.length) return 0;
    let res = CB().plan(items, cabObst(mode || 'rec'), { cell: 0.2, mode: mode || 'rec' }); planCables.fail = items.filter(it => !res.has(it.id)).length; /* Kabel gehen nie durch Wände: ohne Tür/Öffnung bleibt das Kabel unverlegt */
    res.forEach((pts, id) => { const c = data.cables.find(x => x.id === id); if (c && pts.length >= 2) c.pts = pts; });
    return res.size;
  }
  // Streckenanteil auf Kabelwegen
  function wayStats(pts) {
    const br = [], wy = []; data.objects.forEach(o => { const l = MAP[o.lib]; if (!l || !onFl(o) || !(l.bridge || l.way)) return; (l.bridge ? br : wy).push(o); });
    const inO = (o, x, y) => { const a = (o.r || 0) * Math.PI / 180, dx = x - o.x, dy = y - o.y; return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= o.w / 2 + .05 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= o.h / 2 + .05; };
    let onB = 0, onW = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / .1)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (wy.some(o => inO(o, x, y))) onW += L / n; else if (br.some(o => inO(o, x, y))) onB += L / n; } }
    const ws = data.objects.filter(o => onFl(o) && isWallObj(o)); let onWall = 0;
    if (ws.length) for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / .2)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (ws.some(o => inO(Object.assign({}, o, { w: o.w, h: o.h + 1.2 }), x, y))) onWall += L / n; } }
    return { onB, onW, onWall, bends: Math.max(0, pts.length - 2) };
  }
  // Varianten zwischen zwei Geräten berechnen (wie Routenvorschläge): Länge, Knicke, Anteil auf Kabelwegen, Empfehlung
  function routeVariants(c) {
    const items = planItems([c]); if (!items.length) return [];
    const hasB = data.objects.some(o => onFl(o) && MAP[o.lib] && MAP[o.lib].bridge), hasW = data.objects.some(o => onFl(o) && MAP[o.lib] && MAP[o.lib].way);
    const modes = ['short', 'rec']; if (hasB) modes.push('bridge'); if (hasW) modes.push('way');
    const out = []; modes.forEach(m => { let r = CB().plan(items, cabObst(m), { cell: 0.2, mode: m }).get(c.id); if (!r || r.length < 2) return; const key = JSON.stringify(r), ex = out.find(v => v.key === key); if (ex) { ex.modes.push(m); return; } const st = wayStats(r), len = polyLen(r); out.push(Object.assign({ key, modes: [m], pts: r, len }, st, { score: len + .5 * st.bends - .4 * st.onB - .6 * st.onW - .75 * st.onWall })); });
    if (!out.length) return out; out.sort((a, b) => a.score - b.score); out[0].rec = true;
    out.forEach(v => { const wy = v.onW > .3, br = v.onB > .3; v.label = wy && br ? 'Über Kabelkanal und Kabelbrücken' : wy ? 'Über Kabelkanal / Trasse' : br ? 'Über Kabelbrücken und Matten' : v.modes.includes('short') ? 'Kürzester Weg' : 'Alternativer Weg'; if (!(wy || br) && v.onWall > .45 * v.len) v.label = 'Entlang der Wände'; else if (v.rec && !(wy || br) && v.modes.includes('short')) v.label = 'Kürzester Weg'; });
    { const sh = out.find(v => v.modes.includes('short')); out.forEach(v => { if (v.label === 'Alternativer Weg' && sh && v.bends < sh.bends) v.label = 'Weniger Knicke'; }); const seen = []; for (let i = 0; i < out.length; i++) { const v = out[i]; if (seen.some(w => w.label === v.label && Math.abs(w.len - v.len) < .5)) { out.splice(i--, 1); continue; } seen.push(v); } }
    return out;
  }
  // Panel „Kabelweg wählen“: Wirkt auf 2D und 3D gleich, Auswahl legt den Weg sofort fest
  let varPanel = null;
  function closeVariants() { if (varPanel) { varPanel.remove(); varPanel = null; } }
  function showVariants(c, vars, mode) {
    closeVariants(); if (vars.length < 2) { if (vars.length) { c.pts = vars[0].pts; } return; }
    const COL = ['#2563eb', '#16a34a', '#f59e0b', '#a855f7'], el = document.createElement('div'); el.className = 'pl-varp'; varPanel = el;
    const apply = v => { c.pts = v.pts.map(q => q.slice()); delete c.vs; if (v3 && window.PL3D) PL3D.rebuild(); else render(); };
    el.innerHTML = `<div class="pl-varp-h">Kabelweg wählen<button type="button" class="btn btn-ghost btn-sm" data-x>✓ Fertig</button></div>` + vars.map((v, i) => `<button type="button" class="pl-var" data-i="${i}"><i style="background:${COL[i % 4]}"></i><span><b>${esc(v.label)}${v.rec ? ' · empfohlen' : ''}</b><small>${fmtM(v.len)} · ${v.bends} Knicke${v.onB + v.onW > .2 ? ' · ' + Math.round((v.onB + v.onW) / v.len * 100) + ' % auf Kabelwegen' : ''}</small></span></button>`).join('');
    stage.appendChild(el); const mark = k => el.querySelectorAll('.pl-var').forEach((b, i) => b.classList.toggle('on', i === k));
    let cur = mode && mode !== 'rec' ? vars.findIndex(v => v.modes.includes(mode)) : -1; if (cur < 0) cur = vars.findIndex(v => v.rec); if (cur < 0) cur = 0; mark(cur); apply(vars[cur]);
    el.querySelectorAll('.pl-var').forEach((b, i) => { b.onclick = () => { cur = i; mark(i); apply(vars[i]); }; b.onmouseenter = () => apply(vars[i]); b.onmouseleave = () => apply(vars[cur]); });
    el.querySelector('[data-x]').onclick = () => { closeVariants(); commit(); refresh(); };
  }
  // Mehrere Kabel auf einmal verlegen: Wegart wählen, Gesamtlänge und Wanddurchgänge vorab sehen
  function showRoutePanel(list) {
    closeVariants(); const items = planItems(list); if (!items.length) { showToast('Nichts verlegt. Kabel müssen an beiden Enden an Geräten hängen.', 'info'); return; }
    const hasB = data.objects.some(o => onFl(o) && MAP[o.lib] && MAP[o.lib].bridge), hasW = data.objects.some(o => onFl(o) && MAP[o.lib] && MAP[o.lib].way), modes = ['rec', 'short'].concat(hasB ? ['bridge'] : [], hasW ? ['way'] : []);
    const snap = list.map(c => ({ c, pts: c.pts.map(q => q.slice()), vs: c.vs })), restore = () => snap.forEach(x => { x.c.pts = x.pts.map(q => q.slice()); if (x.vs) x.c.vs = x.vs; else delete x.c.vs; });
    const run = m => { const n = planCables(list, m), thru = planCables.fail || 0; list.forEach(c => { if (items.some(i => i.id === c.id)) delete c.vs; }); return { n, thru, len: items.reduce((t, i) => { const c = data.cables.find(x => x.id === i.id); return t + (c ? polyLen(c.pts) : 0); }, 0) }; };
    const stat = {}; modes.forEach(m => { stat[m] = run(m); restore(); });
    const el = document.createElement('div'); el.className = 'pl-varp'; varPanel = el; let cur = data.settings.cableRoute && modes.includes(data.settings.cableRoute) ? data.settings.cableRoute : 'rec';
    el.innerHTML = `<div class="pl-varp-h">${items.length} Kabel verlegen<span><button type="button" class="btn btn-ghost btn-sm" data-c>Abbrechen</button><button type="button" class="btn btn-ghost btn-sm" data-x>✓ Fertig</button></span></div>` + modes.map(m => `<button type="button" class="pl-var" data-m="${m}"><i style="background:#2563eb"></i><span><b>${MODE_LBL[m]}</b><small>Σ ${fmtM(stat[m].len)}${stat[m].thru ? ' · ' + stat[m].thru + ' durch Wand' : ''}</small></span></button>`).join('');
    stage.appendChild(el); const redraw = () => { if (v3 && window.PL3D) PL3D.rebuild(); else render(); };
    const go = m => { cur = m; restore(); run(m); el.querySelectorAll('.pl-var').forEach(b => b.classList.toggle('on', b.dataset.m === m)); redraw(); };
    el.querySelectorAll('.pl-var').forEach(b => { b.onclick = () => go(b.dataset.m); b.onmouseenter = () => { restore(); run(b.dataset.m); redraw(); }; b.onmouseleave = () => go(cur); });
    el.querySelector('[data-c]').onclick = () => { restore(); closeVariants(); redraw(); refresh(); };
    el.querySelector('[data-x]').onclick = () => { const t = stat[cur]; closeVariants(); commit(); refresh(); showToast(t.n + ' Kabel verlegt' + (t.thru ? '. ' + t.thru + ' Kabel konnten nicht verlegt werden, weil keine Tür oder Öffnung erreichbar ist (Kabel gehen nie durch Wände).' : ''), t.thru ? 'info' : 'success', t.thru ? 6000 : 2200); };
    go(cur);
  }
  function finishCable() {
    if (!drag || drag.mode !== 'cable') return;
    if (drag.pts.length >= 2) { const rs = drag.resume, c = rs ? Object.assign(rs, { pts: drag.pts, a: drag.a, b: drag.b || null }) : { id: uid(), type: data.settings.cable, sub: (data.settings.cableSub || {})[data.settings.cable] || undefined, pts: drag.pts, a: drag.a, b: drag.b || null, label: '' }; if (drag.vs && drag.vs.length) c.vs = drag.vs; else delete c.vs; if (!rs && c.pts.length > 2) fixCableHits(c); data.cables.push(c); let vr = null; if (!rs && data.settings.cableAuto !== false && c.a && c.b && c.pts.length === 2) { vr = routeVariants(c); if (vr.length) showVariants(c, vr, data.settings.cableRoute || 'rec'); } sel = new Set([c.id]); commit(); if (!rs) setTimeout(async () => { if (data.cables.includes(c)) { await askCaseDev(c); editLabel('cable', c, true); } }, 40); }
    if (drag.resume && drag.pts.length < 2) data.cables.push(drag.resume);
    drag = null; temp = null; guides = []; buildTools(); refresh();
  }
  function previewTemp(p, e) {
    if (tool === 'dim' && !drag) { hoverMark(p, e); temp = null; raf(render); return; }
    if (tool !== 'dim' && !pasting) { snapMark = null; snapKind = ''; }
    if (tool === 'cable' && drag && drag.mode === 'cable') {
      const sp = snapPoint(p, e); let q = sp.p, last = drag.pts[drag.pts.length - 1];
      if (e.shiftKey) { q = angSnap(last, p); guides = []; } else if (!sp.obj) q = ortho(last, guideSnap(q, e), e); else guides = [];
      const hl = sp.obj && objById(sp.obj), hlS = hl ? `<g transform="translate(${hl.x} ${hl.y}) rotate(${hl.r || 0})"><rect class="peersel" x="${-hl.w / 2}" y="${-hl.h / 2}" width="${hl.w}" height="${hl.h}" stroke="#e11d9a" fill="rgba(225,29,154,.12)"/></g>` : '';
      const pts = drag.pts.concat([q]), t = CABLES[data.settings.cable], vv = drag.vs || [], len = (polyLen(pts) + vv.reduce((a, v) => a + Math.abs(v.m), 0)) * (1 + data.settings.reserve / 100);
      temp = `<polyline class="cable temp" points="${pts.map(a => a.join(',')).join(' ')}" stroke="${t.c}"/>${vsSvg(vv, t, null, false)}<text class="clabel" x="${q[0] + 0.15}" y="${q[1] - 0.15}" font-size="0.2" fill="${t.c}">${fmtM(len)}${vv.length ? ' (inkl. hoch/runter)' : ''}</text>`; raf(render);
    } else if (tool === 'wall' && drag && drag.mode === 'wall') {
      const last = drag.pts[drag.pts.length - 1]; let q = wallPointSnap(p, e, false);
      if (!(drag.pts.length > 0 && !drag.rect && (e.shiftKey || wallMod(e)))) { const kp = wallEndsAt(q, new Set()).length > 0; q = guideSnap(q, e); if (!drag.rect) q = ortho(last, q, e, kp); } else guides = [];
      let pts;
      if (drag.rect) { const a0 = drag.pts[0]; pts = [a0, [q[0], a0[1]], q, [a0[0], q[1]], a0]; }
      else { if (e.shiftKey || wallMod(e)) q = angSnap(last, p); pts = drag.pts.concat([q]); }
      const t = data.settings.wallT || 0.24;
      temp = `<polyline points="${pts.map(a => a.join(',')).join(' ')}" fill="none" stroke="#374151" stroke-width="${t}" stroke-linejoin="miter" opacity=".55"/><text class="clabel" x="${q[0] + 0.15}" y="${q[1] - 0.15}" font-size="0.2" fill="#111">${fmtM(Math.hypot(q[0] - last[0], q[1] - last[1]))}</text>`; raf(render);
    } else if (tool === 'dim' && drag && (drag.mode === 'dim' || drag.mode === 'dimoff')) {
      const df = dimDef(); let d;
      if (drag.mode === 'dim') d = Object.assign({ id: 't', a: drag.a, b: dimPt(p, e), off: 0 }, df); else d = Object.assign({ id: 't', a: drag.a, b: drag.b, off: dimOffAt(p, e) }, df);
      if (drag.mode === 'dimoff') { snapMark = null; snapKind = ''; }
      temp = `<g pointer-events="none" opacity=".8">${dimSvg(d)}</g>`; raf(render);
    }
  }
  function dimPt(p, e) {
    const hit = snapPts(p, e); snapMark = hit ? hit.p : null; snapKind = hit ? hit.kind : '';
    const sp = hit ? hit.p : snapPoint(p, e).p; if (drag && drag.mode === 'dim' && e.shiftKey) { const a = drag.a; return Math.abs(sp[0] - a[0]) > Math.abs(sp[1] - a[1]) ? [sp[0], a[1]] : [a[0], sp[1]]; } return sp;
  }
  function dimOffAt(p, e) { const g = dimGeo({ a: drag.a, b: drag.b }); const v = (p[0] - drag.a[0]) * g.nx + (p[1] - drag.a[1]) * g.ny, o = e && e.altKey ? r2(v) : snapV(v, 0.05); return Math.abs(o) < 0.03 ? 0 : o; }
  function dimClick(p, e) {
    if (drag && drag.mode === 'dimoff') {
      const d = Object.assign({ id: uid(), a: drag.a, b: drag.b, off: dimOffAt(p, e) }, dimDef()); data.dims.push(d); drag = null; temp = null; sel = new Set([d.id]); commit(); buildTools(); refresh(); return;
    }
    const q = dimPt(p, e);
    if (!drag || drag.mode !== 'dim') { drag = { mode: 'dim', a: q }; return; }
    if (Math.hypot(q[0] - drag.a[0], q[1] - drag.a[1]) < 0.05) return;
    drag = { mode: 'dimoff', a: drag.a, b: q }; previewTemp(p, e);
  }

  // Truss-Plan verknüpfen: Objekt merkt sich tp (Truss-Plan-ID), der Truss-Plan merkt sich sp (Site-Plan-ID)
  async function openTrussPlan(o) {
    if (o.tp) { WorkNav.go('/planner.html?id=' + encodeURIComponent(o.tp)); return; }
    try {
      if (dirty) await save();
      const r = await api.post('/api/projects/' + plan.project_id + '/plans', { name: (o.label || 'Truss') + ' (Truss-Plan)', kind: 'truss' });
      const tp = await api.get('/api/plans/' + r.id);
      await api.put('/api/plans/' + r.id, { rev: tp.rev, data: { objects: [], cables: [], dims: [], sp: PLAN_ID, settings: { snap: true, grid: true, reserve: 10, cable: 'dmx', wallT: 0.24, roofH: 8, trussH: 5 } } });
      o.tp = r.id; markDirty(); await save();
      WorkNav.go('/planner.html?id=' + encodeURIComponent(r.id));
    } catch (e) { showToast(e.message || 'Truss-Plan konnte nicht geöffnet werden', 'error'); }
  }

  // ───────── Bearbeiten ─────────
  function deleteSel() { if (!sel.size) return; data.bg = (data.bg || []).filter(b => !sel.has(b.id)); data.objects = data.objects.filter(o => !sel.has(o.id)); data.objects.forEach(o => { if (o.on && sel.has(o.on)) { delete o.on; delete o.t; delete o.s; delete o.dr; } }); data.cables = data.cables.filter(c => !sel.has(c.id)); data.dims = data.dims.filter(d => !sel.has(d.id)); sel.clear(); commit(); refresh(); }
  // Zwischenablage: Kopien mit Art (obj, cable, dim, bg); Einfügen legt neue Ids an und verschiebt
  function copySel() {
    const items = [];
    sel.forEach(id => {
      const kind = data.objects.find(o => o.id === id) ? 'obj' : data.cables.find(c => c.id === id) ? 'cable' : data.dims.find(d => d.id === id) ? 'dim' : (data.bg || []).find(b => b.id === id) ? 'bg' : null;
      if (kind) items.push({ kind, data: JSON.parse(JSON.stringify(findAny(id))) });
    });
    if (items.length) clip = items;
  }
  function pasteClip(dx = 1, dy = 1) {
    if (!clip || !clip.length) return;
    const nsel = new Set(), pg = {};
    clip.forEach(it => {
      const n = JSON.parse(JSON.stringify(it.data)); n.id = uid(); if (n.grp && !n.sb) n.grp = pg[n.grp] = pg[n.grp] || uid();
      if (it.kind === 'cable') { n.pts = n.pts.map(p => [p[0] + dx, p[1] + dy]); n.a = null; n.b = null; data.cables.push(n); }
      else if (it.kind === 'dim') { n.a = [n.a[0] + dx, n.a[1] + dy]; n.b = [n.b[0] + dx, n.b[1] + dy]; data.dims.push(n); }
      else { n.x += dx; n.y += dy; n.fl = data.floor; if (it.kind === 'bg') { data.bg = data.bg || []; data.bg.push(n); } else data.objects.push(n); }
      nsel.add(n.id);
    });
    // Mehrfaches Einfügen staffelt die Kopien, weil die Zwischenablage mitwandert
    clip.forEach(it => { if (it.kind === 'cable' || it.kind === 'dim') { if (it.kind === 'cable') it.data.pts = it.data.pts.map(p => [p[0] + dx, p[1] + dy]); else { it.data.a = [it.data.a[0] + dx, it.data.a[1] + dy]; it.data.b = [it.data.b[0] + dx, it.data.b[1] + dy]; } } else { it.data.x += dx; it.data.y += dy; } });
    sel = nsel; commit(); refresh();
  }
  // Türen und Fenster spiegeln: fx = Angelseite tauschen, fy = Aufschlag auf die andere Wandseite
  // Reihenfolge in 2D: ganz nach vorn / hinten oder einen Schritt (wirkt innerhalb derselben Ebene: Flächen < Wände < Objekte < Wandteile)
  function orderSel(dir) {
    const A = data.objects, rk = o => { const l = MAP[o.lib] || {}; return l.z === 0 ? 0 : isWallObj(o) ? 1 : l.wi === true ? 3 : 2; }, S = A.filter(o => sel.has(o.id)); if (!S.length) return;
    if (dir === 'front' || dir === 'back') { const rest = A.filter(o => !sel.has(o.id)); data.objects = dir === 'front' ? rest.concat(S) : S.concat(rest); }
    else { const ids = dir === 'fwd' ? A.map((o, i) => i).reverse() : A.map((o, i) => i); ids.forEach(i => { const o = A[i]; if (!sel.has(o.id)) return; const st = dir === 'fwd' ? 1 : -1; let j = i + st; while (j >= 0 && j < A.length && (rk(A[j]) !== rk(o) || !onFl(A[j]) || sel.has(A[j].id))) { if (sel.has(A[j].id)) break; j += st; } if (j < 0 || j >= A.length || sel.has(A[j].id) || rk(A[j]) !== rk(o)) return; const t = A[i]; A[i] = A[j]; A[j] = t; }); }
    commit(); refresh();
  }
  // Dose auf die andere Wandseite setzen
  function flipPort(o) { let bw = null, bd = 1e9; data.objects.forEach(q => { if (!isWallObj(q) || !onFl(q)) return; const [lx, ly] = toLocal(q, [o.x, o.y]); const d = Math.abs(ly); if (Math.abs(lx) <= q.w / 2 + 0.3 && d < bd) { bd = d; bw = { q, ly }; } }); return bw ? wallSnap(o, true, bw.ly >= 0 ? -1 : 1) : false; }
  function flipSel(key) { let n = 0; sel.forEach(id => { const o = objById(id); if (o && MAP[o.lib] && MAP[o.lib].port) { if (key === 'fy' && flipPort(o)) n++; return; } if (o && wallItem(MAP[o.lib])) { o[key] = !o[key]; if (!o[key]) delete o[key]; n++; } }); if (n) { commit(); refresh(); } }
  function duplicateSel(dx = 1, dy = 1, silent) {
    const map = {}, nsel = new Set(), gmap = {};
    [...sel].forEach(id => {
      const o = objById(id); if (o) { const n = Object.assign(JSON.parse(JSON.stringify(o)), { id: uid(), x: o.x + dx, y: o.y + dy }); if (n.grp && !n.sb) n.grp = gmap[n.grp] = gmap[n.grp] || uid(); map[id] = n.id; data.objects.push(n); nsel.add(n.id); return; }
      const c = data.cables.find(c => c.id === id); if (c) { const n = Object.assign(JSON.parse(JSON.stringify(c)), { id: uid(), a: null, b: null, pts: c.pts.map(p => [p[0] + dx, p[1] + dy]) }); data.cables.push(n); nsel.add(n.id); return; }
      const d = data.dims.find(d => d.id === id); if (d) { const n = { id: uid(), a: [d.a[0] + dx, d.a[1] + dy], b: [d.b[0] + dx, d.b[1] + dy] }; data.dims.push(n); nsel.add(n.id); }
    });
    sel = nsel; if (!silent) { commit(); refresh(); }
  }
  function rotateSel(deg) {
    const its = [...sel].map(id => findAny(id)).filter(Boolean);
    if (its.length > 1) { // mehrere Objekte: als Block um die Mitte der Auswahl drehen, nicht jedes um die eigene Achse
      const P = [];
      its.forEach(o => { if (o.pts) o.pts.forEach(q => P.push(q)); else if (Array.isArray(o.a) && Array.isArray(o.b)) { P.push(o.a, o.b); } else { const a = rad(o.r || 0), hw = (o.w || 0) / 2, hh = (o.h || 0) / 2; [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([x, y]) => P.push([o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a)])); } });
      const cx = (Math.min(...P.map(q => q[0])) + Math.max(...P.map(q => q[0]))) / 2, cy = (Math.min(...P.map(q => q[1])) + Math.max(...P.map(q => q[1]))) / 2, mv = q => { const t = rot(q[0] - cx, q[1] - cy, deg); return [r2(cx + t[0]), r2(cy + t[1])]; };
      its.forEach(o => { if (o.pts) o.pts = o.pts.map(mv); else if (Array.isArray(o.a) && Array.isArray(o.b)) { o.a = mv(o.a); o.b = mv(o.b); } else { const t = mv([o.x, o.y]); o.x = t[0]; o.y = t[1]; o.r = (((o.r || 0) + deg) % 360 + 540) % 360 - 180; } });
      commit(); refresh(); return;
    }
    sel.forEach(id => { const o = objById(id); if (o) o.r = (((o.r || 0) + deg) % 360 + 540) % 360 - 180; }); commit(); refresh();
  }
  function nudge(dx, dy) { sel.forEach(id => { const o = findAny(id); if (!o) return; if (o.pts) o.pts = o.pts.map(p => [p[0] + dx, p[1] + dy]); else if (o.lib) { o.x = r2(o.x + dx); o.y = r2(o.y + dy); } else { o.a = [o.a[0] + dx, o.a[1] + dy]; o.b = [o.b[0] + dx, o.b[1] + dy]; } }); commit(); refresh({ props: true }); }
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) { if (e.key === 'Escape') e.target.blur(); return; }
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (v3) { if (k === 'escape') { /* in 3D: Esc beendet die Ansicht nicht mehr versehentlich */ } else if (!(mod && (k === 'p' || k === 'c'))) e.stopImmediatePropagation(); return; }
    if (k === ' ') { spaceDown = true; stage.classList.add('space'); e.preventDefault(); return; }
    if (k === 'w' && !mod) { setTool('wall'); return; }
    if (k === 'b' && !mod && !isTruss()) { openAcoustic(); return; }
    if (k === 'p' && !mod && tool === 'select') { startParallel(); return; }
    if (k === 'enter' && tool === 'wall') { finishWall(); return; }
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(); return; }
    if (mod && k === 'p') { e.preventDefault(); $('#pl-plot').click(); return; }
    if (mod && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if (mod && k === 'c') { e.preventDefault(); copySel(); return; }
    if (mod && k === 'x') { e.preventDefault(); copySel(); deleteSel(); return; }
    if (mod && k === 'v') { e.preventDefault(); if (e.shiftKey) pasteClip(0, 0); else startPaste(); return; }
    if (mod && k === 'a') { e.preventDefault(); sel = new Set([...data.objects.filter(o => visible(layerOf(o)) && !locked(layerOf(o))), ...data.cables.filter(c => onFl(c)), ...data.dims.filter(d => onFl(d)), ...(data.bg || []).filter(b => onFl(b) && visible('hintergrund') && !b.lk)].map(o => o.id)); refresh(); return; }
    if ((k === 'backspace' || k === 'delete') && spkDev() && !sel.size && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) { e.preventDefault(); delSpk(); return; }
    if ((k === 'backspace' || k === 'delete') && tool === 'cable' && drag && drag.mode === 'cable') { e.preventDefault(); drag.pts.pop(); if (drag.pts.length < 1 || (drag.pts.length === 1 && !drag.resume && false)) cancelTemp(); else { drag.b = null; previewTemp(cursor ? [cursor.x, cursor.y] : drag.pts[drag.pts.length - 1], { shiftKey: false }); } refresh(); return; }
    if (k === 'u' && !mod && areaSel().length > 1) { e.preventDefault(); mergeAreas(); return; }
    if (k === 'e' && !mod && sel.size === 1) { const c = data.cables.find(x => x.id === [...sel][0]); if (c) { e.preventDefault(); setTool('cable'); resumeCable(c, e.shiftKey); return; } }
    if ((k === 'shift' || k === 'control' || k === 'meta') && tool === 'wall' && drag && drag.mode === 'wall' && !drag.rect && cursor) { previewTemp([cursor.x, cursor.y], { shiftKey: true }); return; }
    if ((k === 'backspace' || k === 'delete') && tool === 'wall' && drag && drag.mode === 'wall') { e.preventDefault(); drag.pts.pop(); if (drag.pts.length < 1 || drag.rect) cancelTemp(); else previewTemp(cursor ? [cursor.x, cursor.y] : drag.pts[drag.pts.length - 1], { shiftKey: false }); refresh(); return; }
    if (k === 'shift' && tool === 'cable' && drag && drag.mode === 'cable' && cursor) { previewTemp([cursor.x, cursor.y], { shiftKey: true }); return; }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(); return; }
    if (k === 'enter' && drag && drag.mode === 'dimoff') { e.preventDefault(); const d = Object.assign({ id: uid(), a: drag.a, b: drag.b, off: 0 }, dimDef()); data.dims.push(d); drag = null; temp = null; sel = new Set([d.id]); commit(); buildTools(); refresh(); return; }
    if (k === 'escape' && pasting) { pasting = null; snapMark = null; snapKind = ''; render(); return; }
    if (k === 'escape' && (vsPick || selVs != null)) { vsPick = null; selVs = null; render(); renderPanel(); }
    if (k === 'escape') { if (drag && (drag.mode === 'cable' || drag.mode === 'dim' || drag.mode === 'dimoff' || drag.mode === 'parallel')) { cancelTemp(); render(); } else if (tool !== 'select') setTool('select'); else { sel.clear(); refresh(); } return; }
    if (k === 'enter' && drag && drag.mode === 'cable') { finishCable(); return; }
    if (tool === 'cable' && /^[1-5]$/.test(k) && !mod) { data.settings.cable = Object.keys(CABLES)[+k - 1]; markDirty(); buildTools(); return; }
    if (k === 'r' && !mod) { rotateSel(e.shiftKey ? -90 : 90); return; }
    if ((k === 'x' || k === 'y') && !mod) { flipSel(k === 'x' ? 'fx' : 'fy'); return; }
    if (k === 'f' && !mod) { fit(); return; }
    const s = e.shiftKey ? 1 : (data.settings.snap ? step() || 0.1 : 0.1);
    if (k === 'arrowleft') { e.preventDefault(); nudge(-s, 0); } else if (k === 'arrowright') { e.preventDefault(); nudge(s, 0); } else if (k === 'arrowup') { e.preventDefault(); nudge(0, -s); } else if (k === 'arrowdown') { e.preventDefault(); nudge(0, s); }
    if (!mod && ['+', '=', '-', '_'].includes(k)) { const dm = k === '+' || k === '=' ? 1 : -1;
      if (tool === 'cable' && drag && drag.mode === 'cable') { e.preventDefault(); const last = drag.pts[drag.pts.length - 1]; drag.vs = drag.vs || []; const ex = drag.vs.find(v => Math.hypot(v.x - last[0], v.y - last[1]) < 0.05); if (ex) { ex.m += dm; if (!ex.m) drag.vs = drag.vs.filter(v => v !== ex); } else drag.vs.push({ x: last[0], y: last[1], m: dm }); if (cursor) previewTemp([cursor.x, cursor.y], {}); return; }
      const c = [...sel].map(id => data.cables.find(x => x.id === id)).find(Boolean); if (c) { e.preventDefault(); if (selVs != null && c.vs && c.vs[selVs]) { const v = c.vs[selVs]; v.m += dm; if (!v.m) { c.vs.splice(selVs, 1); selVs = null; if (!c.vs.length) delete c.vs; } commit(); refresh(); } else addVert(c, dm); return; } }
    const t = { v: 'select', h: 'hand', k: 'cable', m: 'dim', t: 'text' }[k]; if (t && !mod) setTool(t);
  });
  document.addEventListener('keyup', e => { if ((e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') && tool === 'wall' && drag && drag.mode === 'wall' && !drag.rect && cursor) previewTemp([cursor.x, cursor.y], { shiftKey: false }); if (e.key === 'Shift' && tool === 'cable' && drag && drag.mode === 'cable' && cursor) previewTemp([cursor.x, cursor.y], { shiftKey: false }); if (e.key === ' ') { spaceDown = false; stage.classList.remove('space'); } });

  // Ansicht
  function bounds(forPlot) {
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; const add = p => { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); };
    data.objects.filter(o => onFl(o) && visible(layerOf(o))).forEach(o => corners(o).forEach(add));
    data.cables.filter(c => onFl(c) && visible(cLayer(c))).forEach(c => cablePts(c).forEach(add));
    if (visible('notiz')) data.dims.filter(onFl).forEach(d => { add(d.a); add(d.b); });
    if (x1 > x2) return { x1: -5, y1: -5, x2: 5, y2: 5, empty: true };
    return { x1, y1, x2, y2 };
  }
  function fit() { const b = vw === 'top' ? bounds() : (bb => ({ x1: bb.x1, y1: bb.y1, x2: bb.x2, y2: bb.y2 }))(sideBounds(vw)), r = svg.getBoundingClientRect(), pad = window.PLVIEW ? 18 : 60, w = Math.max(b.x2 - b.x1, 2), h = Math.max(b.y2 - b.y1, 2), z = Math.min(500, Math.max(2, Math.min((r.width - 2 * pad) / w, (r.height - 2 * pad) / h))); data.view = { z, x: r.width / 2 - (b.x1 + b.x2) / 2 * z, y: r.height / 2 - (b.y1 + b.y2) / 2 * z }; render(); markDirty(); }
  $('#pl-fit').onclick = fit; $('#pl-undo').onclick = undo; $('#pl-redo').onclick = redo;
  $('#pl-name').addEventListener('change', () => { document.title = $('#pl-name').value + ' – TechWaWi'; markDirty(); });
  $('#pl-tog-l').onclick = () => document.body.classList.toggle('pl-show-l'); $('#pl-tog-r').onclick = () => document.body.classList.toggle('pl-show-r');
  window.addEventListener('resize', render);

  // ───────── Rechte Seite ─────────
  $('#pl-tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; renderPanel(); });
  function renderPanel() {
    if (data && ctrlSig !== ctrlSigNow()) buildTools();
    document.querySelectorAll('#pl-tabs [data-t]').forEach(b => b.classList.toggle('active', b.dataset.t === tab));
    const p = $('#pl-panel');
    if (tab === 'obj') { p.innerHTML = propsHtml(); structurePanel(p); }
    else if (tab === 'layers') p.innerHTML = layersHtml();
    else p.innerHTML = '<div id="pl-lists"></div>';
    if (tab === 'lists') renderLists();
  }
  // Eigenschaften in feste Abschnitte ordnen (Allgemein, Maße, Position, Darstellung, Zubehör, Aktionen), gleich für alle Objekte.
  // Arbeitet auf dem fertigen HTML: Felder behalten IDs und data-Attribute, die Eingaben laufen weiter über die Listener am Panel.
  const PSEC = { gen: 'Allgemein', size: 'Maße', pos: 'Position und Lage', look: 'Darstellung', dmx: 'Licht (DMX)', acc: 'Zubehör (Packliste)', act: 'Aktionen' };
  const POrder = ['gen', 'size', 'pos', 'look', 'dmx', 'acc'];
  let psecClosed; try { psecClosed = new Set(JSON.parse(localStorage.getItem('pl_secs') || '[]')); } catch (e) { psecClosed = new Set(); }
  const psecOf = (t) => {
    t = String(t || '').toLowerCase().trim(); if (!t) return null;
    if (/zubehör|packliste/.test(t)) return 'acc';
    if (/dmx|kanäle|universum|licht-modul/.test(t)) return 'dmx';
    if (/^(x|y|z)\s*\(|drehung|neig|kipp|höhe mitte|anheben|unterkante|^uk\b|hängehöhe|aufhäng/.test(t)) return 'pos';
    if (/3d ausgeblendet|farbe|transparenz|deckkraft|schriftgr|schriftart|markierung|einheit|nachkomma|linie|füllung|anzeigen|darstellung/.test(t)) return 'look';
    if (/breite|tiefe|länge|durchmesser|radius|freiform|dicke|^höhe|stufen|größe|maße/.test(t)) return 'size';
    if (/beschriftung|beschreibung|ebene|modell|anzahl|bauart|aufstellung|typ|bezeichnung|name|text|notiz|form|art\b/.test(t)) return 'gen';
    return null;
  };
  const plabel = (el) => { const l = el.matches('label') ? el : el.querySelector('label'); if (!l) return el.matches('.pl-ptitle, .pl-lxhint') ? el.textContent : ''; let s = ''; l.childNodes.forEach(n => { if (n.nodeType === 3) s += n.textContent; else if (n.nodeType === 1 && !n.matches('input, select, textarea')) s += n.textContent; }); return s; };
  function structurePanel(p) {
    const kids = [...p.children]; if (kids.length < 4 || !kids[0].classList.contains('pl-ptitle') || p.querySelector('.pls, .pl-guide')) return;
    const head = kids.shift(), bk = new Map(), titles = {}; let cur = 'gen', last = 'gen';
    const put = (k, el) => { if (!bk.has(k)) bk.set(k, []); bk.get(k).push(el); last = k; };
    kids.forEach((el, i) => {
      if (el.classList.contains('pl-ptitle')) { const k = psecOf(el.textContent) || ('c' + i); if (!PSEC[k]) titles[k] = el.textContent.trim(); cur = k; return; }
      if (el.classList.contains('pl-hint') || el.classList.contains('form-hint')) return put(last, el);
      if (el.classList.contains('pl-2')) { [...el.children].forEach(c => put(psecOf(plabel(c)) || cur, c)); return; }
      if (el.matches('.pl-row, .pl-swap, button') && /duplizier|löschen|ersetzen|entfernen/i.test(el.textContent) && !/zubehör/i.test(el.textContent)) return put('act', el);
      const k = psecOf(plabel(el)); put(k || (el.matches('.pl-row, .pl-lxhint, button') ? cur : 'gen'), el);
    });
    // „Höhe“ ohne Breite/Tiefe ist die Höhe über dem Boden (Truss, Scheinwerfer, Geräte) und gehört zur Position
    if (bk.has('size') && !bk.get('size').some(el => /breite|tiefe|länge|durchmesser|radius|dicke/i.test(plabel(el)))) { bk.set('pos', [...(bk.get('pos') || []), ...bk.get('size')]); bk.delete('size'); }
    const keys = [...POrder.filter(k => bk.has(k)), ...[...bk.keys()].filter(k => !POrder.includes(k) && k !== 'act')];
    const frag = document.createDocumentFragment(); frag.appendChild(head);
    const many = keys.length > 1;
    keys.forEach(k => {
      const d = document.createElement(many ? 'details' : 'div'); d.className = 'pls'; d.dataset.k = k;
      if (many) { d.open = !psecClosed.has(k); const s = document.createElement('summary'); s.textContent = PSEC[k] || titles[k] || 'Weitere'; d.appendChild(s); }
      const b = document.createElement('div'); b.className = 'pls-b';
      if (k === 'pos') { const rk = el => { const t = plabel(el).toLowerCase(); return /^x\s*\(/.test(t) ? 0 : /^y\s*\(/.test(t) ? 1 : /höhe|anheben|unterkante/.test(t) ? 2 : /drehung/.test(t) ? 3 : /neig/.test(t) ? 4 : /kipp/.test(t) ? 5 : 6; }; bk.set(k, bk.get(k).map((el, i) => [el, i]).sort((a, c) => rk(a[0]) - rk(c[0]) || a[1] - c[1]).map(x => x[0])); }
      bk.get(k).forEach(el => { if (!(el.matches('label') && el.querySelector('input[type="number"]') && !el.matches('.pl-chk'))) el.classList.add('pls-full'); b.appendChild(el); });
      d.appendChild(b); frag.appendChild(d);
    });
    if (bk.has('act')) { const a = document.createElement('div'); a.className = 'pls pls-act'; bk.get('act').forEach(el => a.appendChild(el)); frag.appendChild(a); }
    p.innerHTML = ''; p.appendChild(frag);
  }
  $('#pl-panel').addEventListener('toggle', e => { const d = e.target; if (!d.matches || !d.matches('details.pls')) return; if (d.open) psecClosed.delete(d.dataset.k); else psecClosed.add(d.dataset.k); try { localStorage.setItem('pl_secs', JSON.stringify([...psecClosed])); } catch (er) { } }, true);
  function renderLists() { if (tab !== 'lists') return; const el = $('#pl-lists'); if (el) el.innerHTML = listsHtml(); }
  function bgPropsHtml(b) {
    bgBase.w = bgBase.r = null;
    const nTr = data.objects.filter(o => o.tr === b.id).length, op = Math.round((b.op == null ? 0.5 : b.op) * 100);
    return `<div class="pl-ptitle">Plan-Grundlage</div>
      <div class="pl-hint">Breite = echte Länge in Metern, die Höhe passt sich an. ${nTr ? `Die ${nTr} erkannten Elemente skalieren und drehen mit.` : ''} Ausblenden oder Sperren geht bei den Ebenen.</div>
      ${b.how ? `<div class="pl-hint">Maßstab: ${esc(b.how)}</div>` : ''}
      <div class="pl-2"><label>Breite (m)<input class="form-input" data-bg="w" type="number" step="0.01" min="0.05" value="${r2(b.w)}"></label><label>Höhe (m)<input class="form-input" data-bg="h" type="number" step="0.01" min="0.05" value="${r2(b.h)}"></label></div>
      <div class="pl-2"><label>Drehung (°)<input class="form-input" data-bg="r" type="number" step="1" value="${r2(b.r || 0)}"></label><label>Transparenz <span id="bg-op-v">${op} %</span><input type="range" min="0" max="100" value="${op}" data-bg="op" style="width:100%"></label></div>
      <label class="pl-chk"><input type="checkbox" data-bg="lk" ${b.lk ? 'checked' : ''}> Fixiert (nicht verschiebbar)</label>
      <div class="pl-row">${nTr ? `<button type="button" class="btn btn-ghost btn-sm" data-bg-act="deltr">Erkannte Elemente löschen</button>` : ''}<button type="button" class="btn btn-ghost btn-sm" data-bg-act="del" style="color:var(--danger)">Grundlage entfernen</button></div>`;
  }
  // Eingaben der Grundlage übernehmen
  function bgField(e) {
    const k = e.target.dataset.bg, b = (data.bg || []).find(x => x.id === [...sel][0]); if (!b) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : parseFloat(e.target.value);
    if (k === 'lk') b.lk = v;
    else if (k === 'op') { const t = document.getElementById('bg-op-v'); b.op = (v || 0) / 100; if (t) t.textContent = v + ' %'; }
    else if (k === 'r') { if (bgBase.r == null) bgBase.r = b.r || 0; b.r = isFinite(v) ? v : 0; if (e.type === 'change') { rotateTraced(b, b.r - bgBase.r); bgBase.r = null; } }
    else if (k === 'w' && v > 0) { if (bgBase.w == null) bgBase.w = b.w; b.w = r2(v); if (b.pw) b.h = r2(v * b.ph / b.pw); if (e.type === 'change') { scaleTraced(b, b.w / bgBase.w); bgBase.w = null; } }
    else if (k === 'h' && v > 0) b.h = r2(v);
    render();
    if (e.type === 'change') { commit(); renderPanel(); }
  }
  const bgBase = { w: null, r: null };
  // Erkannte Elemente folgen der Grundlage beim Skalieren und Drehen
  function scaleTraced(b, f) {
    if (!isFinite(f) || f <= 0 || Math.abs(f - 1) < 1e-6) return;
    data.objects.forEach(o => {
      if (o.tr !== b.id) return;
      if (isWallObj(o)) { const E = wEnds(o).map(q => [b.x + (q[0] - b.x) * f, b.y + (q[1] - b.y) * f]); setWallEnds(o, E[0], E[1]); }
      else { o.x = r2(b.x + (o.x - b.x) * f); o.y = r2(b.y + (o.y - b.y) * f); if (wallItem(MAP[o.lib]) && !MAP[o.lib].port) o.w = r2(o.w * f); }
    });
    resnapWi();
  }
  function rotateTraced(b, d) {
    if (!d || !isFinite(d)) return;
    const c = Math.cos(d * Math.PI / 180), sn = Math.sin(d * Math.PI / 180), rp = q => [b.x + (q[0] - b.x) * c - (q[1] - b.y) * sn, b.y + (q[0] - b.x) * sn + (q[1] - b.y) * c];
    data.objects.forEach(o => {
      if (o.tr !== b.id) return;
      if (isWallObj(o)) { const E = wEnds(o).map(rp); setWallEnds(o, E[0], E[1]); } else { const p = rp([o.x, o.y]); o.x = r2(p[0]); o.y = r2(p[1]); o.r = r2((o.r || 0) + d); }
    });
    resnapWi();
  }
  // Maßstab aus Maßangaben (Median, Ausreißer raus), sonst Maßstabsbalken, sonst "1:N" mit Papiergröße
  function deriveScale(d, pw, pageMm) {
    const S = d.scale || {}, vals = [];
    [...(S.measures || []), ...(S.bar ? [S.bar] : [])].forEach(m => { const px = Math.hypot(m.p2[0] - m.p1[0], m.p2[1] - m.p1[1]); if (px > 30 && m.meters > 0) vals.push(m.meters / px); });
    let mpp = null, how = '';
    if (vals.length) {
      const sorted = vals.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1], ok = vals.filter(v => Math.abs(v / med - 1) < 0.12);
      mpp = ok.reduce((a, b) => a + b, 0) / ok.length; how = `aus ${ok.length} von ${vals.length} Maßangaben${ok.length < vals.length ? ' (Ausreißer ignoriert)' : ''}`;
    }
    const byRatio = S.ratio > 0 && pageMm ? (pageMm[0] / 1000) * S.ratio / pw : null;
    if (byRatio) { if (!mpp) { mpp = byRatio; how = `aus Maßstab 1:${S.ratio} und Papiergröße`; } else if (Math.abs(byRatio / mpp - 1) > 0.15) how += `; Achtung: Maßstab 1:${S.ratio} weicht ab`; }
    return { mpp, how };
  }
  // KI-Ergebnis in Planobjekte umsetzen
  function buildTrace(d, up, pageMm) {
    const pw = up.w, ph = up.h, sc = deriveScale(d, pw, pageMm), mpp = sc.mpp || 0.01, v = data.view;
    const bx = Math.round((stage.clientWidth / 2 - v.x) / v.z * 2) / 2, by = Math.round((stage.clientHeight / 2 - v.y) / v.z * 2) / 2;
    const bgo = { id: uid(), src: up.src, x: bx, y: by, w: r2(pw * mpp), h: r2(ph * mpp), r: 0, op: 0.35, fl: data.floor, lk: true, pw, ph, how: sc.mpp ? sc.how : 'nicht erkannt, 1 Pixel = 1 cm angenommen' };
    const W = p => [bx + (p[0] - pw / 2) * mpp, by + (p[1] - ph / 2) * mpp], out = [];
    // Wände: gerade ausrichten, gleiche Linien und Ecken zusammenführen
    const ws = (d.walls || []).map(w => ({ a: W(w.a), b: W(w.b), t: w.t ? w.t * mpp : 0, kind: w.kind })).filter(w => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) >= 0.15);
    ws.forEach(w => { const ang = Math.abs(Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180 / Math.PI); if (ang < 4 || ang > 176) { w.ax = 'h'; w.a[1] = w.b[1] = (w.a[1] + w.b[1]) / 2; } else if (Math.abs(ang - 90) < 4) { w.ax = 'v'; w.a[0] = w.b[0] = (w.a[0] + w.b[0]) / 2; } });
    const snapAxis = (ax, i) => { const arr = ws.filter(w => w.ax === ax).map(w => ({ w, c: w.a[i] })).sort((p, q) => p.c - q.c); let g = []; const flush = () => { if (!g.length) return; const m = g.reduce((t, x) => t + x.c, 0) / g.length; g.forEach(x => { x.w.a[i] = x.w.b[i] = m; }); g = []; }; arr.forEach(x => { if (g.length && x.c - g[g.length - 1].c > 0.2) flush(); g.push(x); }); flush(); };
    snapAxis('h', 1); snapAxis('v', 0);
    const ends = []; ws.forEach(w => { ends.push({ w, k: 'a' }); ends.push({ w, k: 'b' }); });
    const par = ends.map((_, i) => i), find = i => (par[i] === i ? i : (par[i] = find(par[i])));
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) if (near2(ends[i].w[ends[i].k], ends[j].w[ends[j].k], 0.35)) par[find(i)] = find(j);
    const grp = {}; ends.forEach((e, i) => (grp[find(i)] = grp[find(i)] || []).push(e));
    Object.values(grp).forEach(g => {
      const mean = a => a.reduce((t, x) => t + x, 0) / a.length, xs = g.filter(e => e.w.ax === 'v').map(e => e.w[e.k][0]), ys = g.filter(e => e.w.ax === 'h').map(e => e.w[e.k][1]);
      const x = xs.length ? mean(xs) : mean(g.map(e => e.w[e.k][0])), y = ys.length ? mean(ys) : mean(g.map(e => e.w[e.k][1]));
      g.forEach(e => { e.w[e.k] = [x, y]; });
    });
    const base = { fl: data.floor, tr: bgo.id }; let nW = 0;
    ws.forEach(w => { const t = w.t >= 0.12 ? Math.min(0.6, Math.max(0.1, Math.round(w.t / 0.05) * 0.05)) : (data.settings.wallT || 0.24), o = Object.assign({ id: uid(), lib: w.kind === 'glass' ? 'glasswall' : 'wall', x: 0, y: 0, r: 0, w: 1, h: t, label: '' }, base); if (setWallEnds(o, w.a, w.b)) { out.push(o); nW++; } });
    const item = (lib, p, wm) => { const l = MAP[lib]; if (!l) return null; const o = Object.assign({ id: uid(), lib, x: r2(p[0]), y: r2(p[1]), r: 0, w: l.w, h: l.h }, base); if (wm) o.w = Math.abs(wm - l.w) < 0.25 ? l.w : r2(wm); out.push(o); return o; };
    const DL = { single: 'doorA', double: 'doorD', sliding: 'doorS', gate: 'doorG' }; let nD = 0, nF = 0, nS = 0, nR = 0;
    (d.doors || []).forEach(o => { if (item(DL[o.kind] || 'doorA', W(o.at), o.w ? Math.min(5, Math.max(0.6, o.w * mpp)) : 0)) nD++; });
    (d.windows || []).forEach(o => { const wm = o.w ? Math.min(6, Math.max(0.4, o.w * mpp)) : 1.2; if (item(wm > 1.8 ? 'win2' : 'win1', W(o.at), wm)) nF++; });
    const SY = { exit: 'exit', extinguisher: 'extinguisher', firstaid: 'aid', assembly: 'assembly', aed: 'aed', alarm: 'alarm', hydrant: 'hydrant' };
    (d.symbols || []).forEach(o => { if (SY[o.type] && item(SY[o.type], W(o.at), 0)) nS++; });
    (d.rooms || []).forEach(o => { const p = W(o.at); out.push(Object.assign({ id: uid(), lib: 'text', x: r2(p[0]), y: r2(p[1]), r: 0, w: 1.4, h: 0.35, label: o.name }, base)); nR++; });
    data.bg = data.bg || []; data.bg.push(bgo); data.objects.push(...out);
    out.forEach(o => { if (wallItem(MAP[o.lib])) wallSnap(o); });
    sel = new Set(); commit(); refresh();
    return { bg: bgo, nW, nD, nF, nS, nR, how: bgo.how, known: !!sc.mpp, notes: d.notes };
  }
  let tracing = false;
  // Plan per KI lesen: Bild/PDF hochladen, Claude liefert Wände, Türen, Fenster, Symbole und Maße, daraus entstehen Planobjekte
  function traceImport() {
    if (tracing) return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,application/pdf';
    inp.onchange = async () => {
      let f = inp.files && inp.files[0]; if (!f) return;
      tracing = true; const btn = document.querySelector('[data-act="bgtrace"]'); if (btn) { btn.disabled = true; btn.textContent = 'KI liest den Plan …'; }
      try {
        showToast('Plan wird geladen …', 'info'); f = await readPicked(f);
        const isPdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name), pic = isPdf ? await pdfToPng(f) : f, fd = new FormData(); fd.append('file', pic);
        const r = await fetch('/api/plans/' + encodeURIComponent(PLAN_ID) + '/image', { method: 'POST', body: fd, credentials: 'same-origin', headers: getAuthHeader() });
        const up = await r.json().catch(() => ({})); if (!r.ok) throw new Error(up.error || 'Import fehlgeschlagen');
        showToast('Die KI liest den Plan. Das kann bis zu zwei Minuten dauern.', 'info', 7000);
        const r2_ = await fetch('/api/plans/' + encodeURIComponent(PLAN_ID) + '/trace', { method: 'POST', credentials: 'same-origin', headers: Object.assign({ 'Content-Type': 'application/json' }, getAuthHeader()), body: JSON.stringify({ src: up.src }) });
        const d = await r2_.json().catch(() => ({})); if (!r2_.ok) throw new Error(d.error || 'Erkennung fehlgeschlagen');
        const res = buildTrace(d, up, pic.pageMm || null);
        const sum = `Erkannt: ${res.nW} Wände, ${res.nD} Türen, ${res.nF} Fenster, ${res.nS} Symbole, ${res.nR} Raumnamen. Maßstab ${res.how}.`;
        showToast(sum + (res.known ? ' Bitte mit der Grundlage vergleichen und korrigieren.' : ' Breite der Grundlage rechts eintragen, die erkannten Elemente skalieren mit.') + (res.notes ? ' Hinweis der KI: ' + res.notes : ''), res.known ? 'success' : 'warning', 14000);
      } catch (err) { showToast(err.message, 'error', 8000); } finally { tracing = false; buildTools(); }
    };
    inp.click();
  }
  // Datei sicher in den Speicher lesen. Der Browser verweigert den Zugriff ("Berechtigungsproblem"), wenn die Datei in iCloud/OneDrive
  // noch nicht heruntergeladen ist, gerade synchronisiert wird oder der Ordner gesperrt ist. Der erste Zugriff stößt oft nur den Download an,
  // deshalb mehrfach versuchen (jeweils mit anderer Lesemethode) und sonst verständlich sagen, was zu tun ist.
  async function readPicked(f) {
    const tries = [() => f.arrayBuffer(), () => new Response(f).arrayBuffer(), () => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(f); })];
    let last;
    for (let i = 0; i < 5; i++) {
      try { const buf = await tries[i % tries.length](); const out = new File([buf], f.name, { type: f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : '') }); return out; }
      catch (e) { last = e; if (i === 0) showToast('Datei wird geladen … (liegt sie in iCloud, dauert das einen Moment)', 'info', 5000); await new Promise(r => setTimeout(r, 1200)); }
    }
    throw new Error('Die Datei „' + f.name + '“ kann der Browser nicht lesen (' + ((last && last.name) || 'Zugriff verweigert') + '). Meist liegt sie in iCloud/OneDrive und ist nicht heruntergeladen, oder der Ordner ist gesperrt. Bitte die Datei lokal speichern (z. B. auf den Schreibtisch kopieren) und erneut wählen.');
  }
  // PDF im Browser auf Seite 1 als PNG rendern (pdf.js liegt im Projekt, kein Poppler nötig)
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/js/vendor/pdf.min.js'; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/vendor/pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = () => rej(new Error('PDF-Import konnte nicht geladen werden.')); document.head.appendChild(s); });
  }
  async function pdfToPng(file) {
    const lib = await loadPdfJs();
    const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await doc.getPage(1), base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 3000 / base.width });
    const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    return new Promise((res, rej) => cv.toBlob(b => { if (!b) return rej(new Error('PDF konnte nicht gerendert werden.')); const fl = new File([b], 'plan.png', { type: 'image/png' }); fl.pageMm = [base.width * 25.4 / 72, base.height * 25.4 / 72]; res(fl); }, 'image/png'));
  }
  // Plan importieren: Bild oder PDF, Startmaß 1 px = 1 cm, danach Breite in Metern eintragen
  function importBg() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,application/pdf';
    inp.onchange = async () => {
      let f = inp.files && inp.files[0]; if (!f) return;
      const fd = new FormData();
      try {
        showToast('Plan wird importiert …', 'info'); f = await readPicked(f);
        fd.append('file', /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? await pdfToPng(f) : f);
        const r = await fetch('/api/plans/' + encodeURIComponent(PLAN_ID) + '/image', { method: 'POST', body: fd, credentials: 'same-origin', headers: getAuthHeader() });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Import fehlgeschlagen');
        const v = data.view, cx = (stage.clientWidth / 2 - v.x) / v.z, cy = (stage.clientHeight / 2 - v.y) / v.z;
        const w = r2(j.w / 100), b = { id: uid(), src: j.src, x: r2(cx), y: r2(cy), w, h: r2(w * j.h / j.w), r: 0, op: 0.5, fl: data.floor, lk: false, pw: j.w, ph: j.h };
        data.bg = data.bg || []; data.bg.push(b); sel = new Set([b.id]); tab = 'obj'; commit(); refresh();
        showToast('Plan importiert. Breite in Metern eintragen.', 'success');
      } catch (err) { showToast(err.message, 'error'); }
    };
    inp.click();
  }
  // Gerät der Funkplanung (Beschallung) im Plan gewählt: Modell aus der Funkplanung wählbar
  let rfSel = null, rfT = 0;
  const spkDev = () => spkSel && acx && acx.spk && acx.spk.find(q => String(q.id) === String(spkSel));
  const acxSave = () => { clearTimeout(rfT); rfT = setTimeout(() => api.put('/api/plans/' + PLAN_ID + '/acoustics', { data: acx }).catch(() => showToast('Nicht gespeichert', 'error')), 500); };
  function spkPanel(sp) {
    const m = window.AC && AC.byId(sp.m), all = (window.AC && AC.SPK) || [];
    return `<div class="pl-ptitle">${esc(m ? m.name : 'Lautsprecher')}</div>
      <label>Modell<select class="form-input" id="pr-spm">${all.map(q => `<option value="${q.id}" ${q.id === sp.m ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>
      <div class="pl-2"><label>Anzahl<input class="form-input" id="pr-spn" type="number" min="1" max="16" value="${sp.n || 1}"></label><label>Drehung (°)<input class="form-input" id="pr-spr" type="number" step="5" value="${r2(sp.r || 0)}"></label></div>
      <div class="pl-2"><label>Neigung (°)<input class="form-input" id="pr-spt" type="number" step="1" value="${sp.tilt != null ? sp.tilt : (m && m.tilt) || 0}"></label><label>Höhe Mitte (m)<input class="form-input" id="pr-spz" type="number" step="0.1" min="0" value="${sp.on ? '' : (sp.z != null ? r2(sp.z) : (m ? m.z : 0))}" ${sp.on ? 'disabled placeholder="auf Box"' : ''}></label></div>
      <div class="pl-2"><label title="Höhe der Standfläche, z. B. Podest oder Tisch. Gilt für Boden-Boxen und was darauf gestapelt ist.">Standfläche / Podest (m)<input class="form-input" id="pr-spb" type="number" step="0.05" min="0" value="${sp.base != null ? r2(sp.base) : ''}" placeholder="0"></label></div>
      <label title="Wo die Box in 3D steht, wenn über ihr ein Podest oder ein angehobener Raum liegt.">Standort<select class="form-input" id="pr-spgs"><option value="pod" ${sp.gs !== false ? 'selected' : ''}>Auf Podest / Raumboden</option><option value="floor" ${sp.gs === false ? 'selected' : ''}>Auf dem Boden, unter dem Podest</option></select></label>
      <div class="pl-2"><label>X (m)<input class="form-input" id="pr-spx" type="number" step="0.1" value="${r2(sp.x)}"></label><label>Y (m)<input class="form-input" id="pr-spy" type="number" step="0.1" value="${r2(sp.y)}"></label></div>
      <label>Aufstellung<select class="form-input" id="pr-spst">${[['tripod', 'Stativ (Dreibein)'], ['crank', 'Kurbelstativ'], ['plate', 'Tellerstativ']].map(([v, n]) => `<option value="${v}" ${(sp.stand || 'tripod') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label title="Weist dem Stativ ein echtes Gerät aus dem Inventar zu">Stativ aus Inventar<select class="form-input" id="pr-spinv"><option value="">— nicht zugewiesen —</option>${(() => { const st = groups.filter(g => /stativ|ständer|staender|stand\b|galgen/i.test(g.name + ' ' + (g.cat || ''))), rest = groups.filter(g => !st.includes(g)), opt = g => `<option value="${esc(g.key)}" ${sp.stInv === g.key ? 'selected' : ''}>${esc(g.name)}</option>`; return (st.length ? `<optgroup label="Stative">${st.map(opt).join('')}</optgroup>` : '') + `<optgroup label="Alle Inventar-Geräte">${rest.sort((x, y) => x.name.localeCompare(y.name)).map(opt).join('')}</optgroup>`; })()}</select></label>
      <div class="pl-hint">Gilt auch in der Beschallung. Position: ziehen, rastet an Ständern ein. Die Aufstellung gilt für erhöht stehende Boxen auf Stativ.</div>
      <div class="pl-row"><button type="button" class="btn btn-secondary btn-sm" id="pr-rfopen">In der Beschallung öffnen</button><button type="button" class="btn btn-ghost btn-sm" id="pr-spdel" style="color:#d93025">Entfernen</button></div>`;
  }
  const rfDev = () => rfSel && acx && acx.rf && acx.rf.dev.find(q => q.id === rfSel);
  function rfPanel(d) {
    const ms = (acx.rf.models || []), m = ms.find(q => q.id === d.m) || {}, same = ms.filter(q => q.k === m.k), kn = { mic: 'Funkstrecke', rx: 'Empfangsantenne', ap: 'Access Point' }[m.k] || 'Funkgerät';
    return `<div class="pl-ptitle">${kn}</div><label>Bezeichnung<input class="form-input" id="pr-rfn" value="${esc(d.name || '')}" maxlength="40"></label>
      <label>Modell<select class="form-input" id="pr-rfm">${same.map(q => `<option value="${q.id}" ${q.id === d.m ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>
      <div class="pl-hint">Gilt auch in der Beschallung. Zur Auswahl stehen die Modelle der Funkplanung. Position: ziehen.</div>
      <button type="button" class="btn btn-secondary btn-sm" id="pr-rfopen">In der Beschallung öffnen</button>`;
  }
  // Mehrfachauswahl gleicher Objekte: Eigenschaftenfeld gilt für alle
  function multiSame() { if (sel.size < 2) return false; const os = [...sel].map(objById); if (os.some(o => !o || !MAP[o.lib] || isWallObj(o) || o.poly)) return false; return os.every(o => o.lib === os[0].lib && (o.inv || '') === (os[0].inv || '')); }
  const MS_SKIP = new Set(['id', 'x', 'y', 'label', 'desc', 'poly', 'on', 'grp', 'fl', 'patch', 'uni', 'addr', 'sb', 'lib', 'inv']);
  ['input', 'change'].forEach(ev => $('#pl-panel').addEventListener(ev, e => {
    if (!multiSame() || !e.target.id || !/^pr-/.test(e.target.id) || /^pr-(x|y|label|desc)$/.test(e.target.id)) return;
    const ids = [...sel], o = objById(ids[0]), before = JSON.parse(JSON.stringify(o));
    setTimeout(() => {
      if (!multiSame()) return; let ch = false;
      const keys = new Set([...Object.keys(before), ...Object.keys(o)]);
      ids.slice(1).forEach(i => { const q = objById(i); if (!q) return; keys.forEach(k => { if (MS_SKIP.has(k)) return; const a = JSON.stringify(before[k]), b = JSON.stringify(o[k]); if (a === b) return; if (o[k] === undefined) delete q[k]; else q[k] = JSON.parse(b); ch = true; }); });
      if (ch) { commit(); refresh(); }
    }, 0);
  }, true));
  function propsHtml() {
    if (!sel.size && rfDev()) return rfPanel(rfDev());
    if (!sel.size && spkDev()) return spkPanel(spkDev());
    if (!sel.size) return `<div class="pl-ptitle">Nichts ausgewählt</div><p class="pl-hint" style="margin-top:0">Klicke ein Objekt im Plan an, dann stehen hier seine Eigenschaften.</p>
      <div class="pl-guide">
        <div class="pl-gh">Objekte hinzufügen</div><p>Aus der <b>Bibliothek</b> links ins Plan-Feld ziehen oder anklicken.</p>
        <div class="pl-gh">Bearbeiten</div><p><b>Rechtsklick</b> auf ein Objekt zeigt alle Befehle. Die wichtigsten stehen nach dem Auswählen auch oben in der Leiste.</p>
        <div class="pl-gh">Tastenkürzel</div>
        <dl class="pl-keys"><dt>V</dt><dd>Auswählen</dd><dt>K</dt><dd>Kabel zeichnen</dd><dt>W</dt><dd>Wand zeichnen</dd><dt>M</dt><dd>Messen</dd><dt>R</dt><dd>Drehen 90°</dd><dt>Strg+D</dt><dd>Duplizieren</dd><dt>Entf</dt><dd>Löschen</dd><dt>F</dt><dd>Alles zeigen</dd><dt>Leertaste</dt><dd>gedrückt halten und ziehen verschiebt den Plan</dd></dl>
        <div class="pl-gh">Truss</div><p>Doppelklick öffnet ihren Truss-Plan.</p>
      </div><button type="button" class="btn btn-secondary btn-sm" id="pl-openlists" style="margin-top:12px">Stückliste &amp; Geräte verknüpfen</button>`;
    if (sel.size > 1 && [...sel].every(i => isWallObj(objById(i)))) return `<div class="pl-hint">${sel.size} Wände ausgewählt.</div><label>Wandstärke für alle (cm)<input class="form-input" id="pr-wtall" type="number" step="1" min="2" max="150" value="${Math.round(objById([...sel][0]).h * 100)}"></label><div class="pl-hint">Die Wandenden bleiben an ihrem Platz, Türen und Fenster passen sich an.</div>`;
    if (sel.size > 1 && multiSame()) { // mehrere gleiche Objekte: gemeinsame Eigenschaften für alle
      const ids = [...sel], keep = sel; let one = ''; try { sel = new Set([ids[0]]); one = propsHtml(); } finally { sel = keep; }
      one = one.replace(/<div class="pl-ptitle">[^]*?<\/div>/, '').replace(/<label>Beschriftung<input[^>]*id="pr-label"[^>]*><\/label>/, '').replace(/<div class="pl-2"><label>X \(m\)[^]*?<\/label><label>Y \(m\)[^]*?<\/label><\/div>/, '').replace(/<label>Beschreibung \(nur in Listen\)<textarea[^]*?<\/textarea><\/label>/, '').replace(/<div class="pl-row"><button[^>]*id="pr-dup"[^]*?<\/div>\s*$/, '');
      return `<div class="pl-ptitle">${ids.length} × ${esc((MAP[objById(ids[0]).lib] || {}).name || 'Objekt')}</div><div class="pl-hint">Änderungen gelten für alle ${ids.length} gleichen Objekte (Position, Name und DMX-Adresse bleiben je Objekt).</div>${one}<div class="pl-row"><button class="btn btn-secondary btn-sm" id="pr-dup">Duplizieren</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="pr-del">Löschen</button></div>`;
    }
    if (sel.size > 1) return `<div class="pl-hint">${sel.size} Elemente ausgewählt.</div>${[...sel].filter(id => data.cables.some(c => c.id === id)).length > 1 ? '<div class="pl-row"><button type="button" class="btn btn-primary btn-sm" id="pl-plan" title="Wegart für alle gewählten Kabel wählen">Gewählte Kabel verlegen …</button></div>' : ''}${stkList() ? `<div class="pl-row"><button type="button" class="btn btn-primary btn-sm" id="pr-stack" title="Stellt die gewählten Teile übereinander: Subwoofer oder Boxenständer unten, dann Distanzstange, dann Lautsprecher. Höhen über Boden werden automatisch gesetzt (3D).">Kombinieren (übereinander stellen)</button></div>` : ''}${connPair() ? `<div class="pl-row"><button type="button" class="btn btn-primary btn-sm" id="pr-conn" title="Legt ein Kabel vom ersten zum zweiten gewählten Gerät, automatisch um Hindernisse herum. Kabeltyp wie in der Kabel-Leiste gewählt.">Kabel zwischen beiden verlegen</button></div><div class="pl-hint">Kabeltyp: ${(CABLES[data.settings.cable] || CABLES.dmx).n}. Typ ändern: Kabel-Werkzeug (K).</div>` : ''}${alignOn() > 1 ? `<div class="pl-ptitle" style="margin-top:10px">Ausrichten und verteilen</div><div class="pl-row">${alignStrip()}</div>` : ''}${(() => { const gs = new Set([...sel].map(objById).filter(o => o && o.grp).map(o => o.grp)); return [...gs].map(grpInfo).join(''); })()}${areaSel().length > 1 ? '<div class="pl-row"><button type="button" class="btn btn-primary btn-sm" data-act="merge">Flächen vereinen (U)</button></div>' : ''}${swappable().length ? '<div class="pl-row"><button type="button" class="btn btn-secondary btn-sm" data-act="replace">Ersetzen …</button></div>' : ''}${[...sel].filter(id => { const o = objById(id); return o && o.sb; }).length > 1 ? '<div class="pl-row"><button class="btn btn-secondary btn-sm" id="pr-grp">Zu einer Gruppe zusammenfügen</button></div>' : ''}${[...sel].some(id => { const o = objById(id); return o && o.grp; }) ? '<div class="pl-row"><button class="btn btn-ghost btn-sm" id="pr-ungrp">Gruppe auflösen</button></div>' : ''}${data.settings.umbau ? `<div class="pl-row">${Object.entries(UMB).map(([k, u]) => `<button class="btn btn-secondary btn-sm" data-st="${k}"><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${u.c};margin-right:5px"></i>${u.n}</button>`).join('')}</div>` : ''}<div class="pl-row"><button class="btn btn-secondary btn-sm" id="pr-dup">Duplizieren</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="pr-del">Löschen</button></div>`;
    const id = [...sel][0], o = objById(id);
    if (!o) { const b = (data.bg || []).find(x => x.id === id); if (b) return bgPropsHtml(b); }
    if (o) {
      const l = MAP[o.lib], ly = layerOf(o);
      const dmx = l.dmx ? `<div class="pl-lxhint"><span>DMX ${o.uni && o.addr ? `<b>${o.uni}.${String(o.addr).padStart(3, '0')}</b> · ` : ''}${o.ch || l.ch || 1} Kanäle</span><button type="button" class="btn btn-ghost btn-sm" data-act="openlight">Im Licht-Modul bearbeiten</button></div><label class="pl-chk" title="Für Leuchten ohne DMX (Akku, Effekte, Standgeräte). Keine automatische Adresse, nicht in der Patch-Liste."><input type="checkbox" id="pr-noaddr" ${o.noaddr ? 'checked' : ''}> Keine DMX-Adresse</label>` : '';
      return `<div class="pl-ptitle">${esc(l.name)}</div>${l.isCase && /^c:/.test(l.inv || '') ? `<div class="pl-row" style="gap:6px;flex-wrap:wrap"><a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="/case-detail.html?id=${encodeURIComponent(l.inv.slice(2))}">Im Case-Editor öffnen</a>${l.rack ? `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="/case-rack.html?id=${encodeURIComponent(l.inv.slice(2))}">Rack bearbeiten</a>` : ''}</div>` : ''}${DK(o) ? '<button type="button" class="btn btn-primary btn-sm pl-swap" data-act="patch">Patch &amp; Rückseite …</button>' : ''}
        ${l.area && !l.text ? `<label class="pl-chk"><input type="checkbox" id="pr-poly" ${o.poly ? 'checked' : ''}> Freiform (Ecken und Kanten ziehen)</label>` : ''}
        ${o.grp && l.seat ? grpInfo(o.grp) : ''}
        ${l.seat ? PL.seat.panel(o) : l.text ? textPanel(o) : l.port && PL.ports ? PL.ports.panel(o) : `<label>Beschriftung<input class="form-input" id="pr-label" value="${esc(o.label || '')}" maxlength="80" placeholder="z. B. Spot 1, FOH"></label>`}
        ${o.rfk === 'mic' ? `<label>Funkkanäle (Funkplanung)<input class="form-input" id="pr-rfn" type="number" min="1" max="64" value="${+o.rfn || 1}"></label><div class="pl-hint">Wird automatisch in die Funkplanung der Beschallung übernommen.</div>` : o.rfk === 'rx' ? '<div class="pl-hint">Antenne: wird automatisch in die Funkplanung übernommen.</div>' : ''}
        ${l.text || l.seat || l.area ? '' : `<label class="pl-chk" title="Zeigt den Namen in einer Blase neben dem Gerät, mit Linie zum Gerät. Blase im Plan ziehen. Auch in 3D."><input type="checkbox" id="pr-co" ${o.co ? 'checked' : ''}> Beschriftung als Bubble</label>`}
        ${canSwap(l) && groups.length ? invSelectHtml(o, l) : ''}
        ${PL.net ? PL.net.sel(o) : ''}
        ${l.text ? '' : `<label class="pl-chk" title="Blendet das Objekt in der 3D-Ansicht dauerhaft aus. Hier wieder einblenden."><input type="checkbox" id="pr-h3" ${o.h3 ? 'checked' : ''}> In 3D ausgeblendet</label>`}
        ${l.text || l.seat || l.area ? '' : accHtml(o)}
        ${l.text || l.seat || l.area ? '' : `<label class="pl-chk"><input type="checkbox" id="pr-bst" ${o.bst ? 'checked' : ''}> Bestand (nicht auf die Packliste)</label>`}
        ${l.seat || l.text ? '' : `<label>Beschreibung (nur in Listen)<textarea class="form-input" id="pr-desc" rows="2" maxlength="300" placeholder="z. B. Y-Kabel auf FOH-Rack, Akku laden">${esc(o.desc || '')}</textarea></label>`}
        ${isWallObj(o) ? `<div class="pl-2"><label>Länge (m)<input class="form-input" id="pr-wl" type="number" step="0.05" min="0.05" value="${r2(o.w - o.h)}"></label><label>Wandstärke (cm)<input class="form-input" id="pr-wt" type="number" step="1" min="2" max="150" value="${Math.round(o.h * 100)}"></label></div><div class="pl-hint">Die Stärke ändert sich nachträglich, die Wandenden bleiben an ihrem Platz. Türen und Fenster in dieser Wand passen sich an.</div>` : l.area || l.text ? `<div class="pl-2">${l.text ? '' : `<label>Breite (m)<input class="form-input" id="pr-w" type="number" step="0.1" min="${l.min || 0.1}" value="${o.w}"></label><label>Tiefe (m)<input class="form-input" id="pr-h" type="number" step="0.1" min="${l.min || 0.1}" value="${o.h}"></label>`}</div>` : ''}
        ${l.bridge ? `<label>Länge<select class="form-input" id="pr-tl">${[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map(v => `<option value="${v}" ${Math.abs(o.w - v) < 0.01 ? 'selected' : ''}>${v} m</option>`).join('')}</select></label><div class="pl-hint">Module sind 1 m lang und rasten an den Enden aneinander ein. Länge hier ändern oder mehrfach platzieren.</div>` : ''}
        ${l.tw && l.trussLen && !o.poly ? `<label>Länge<select class="form-input" id="pr-tl">${[0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12].map(v => `<option value="${v}" ${Math.abs(o.w - v) < 0.01 ? 'selected' : ''}>${String(v).replace('.', ',')} m</option>`).join('')}</select></label>` : ''}
        ${wallItem(l) && !l.port ? `<div class="pl-2"><label>Breite (m)<input class="form-input" id="pr-w" type="number" step="0.05" min="0.3" value="${o.w}"></label></div><div class="pl-row"><button type="button" class="btn btn-secondary btn-sm" id="pr-flipx" title="Taste X">Spiegeln ⇄</button><button type="button" class="btn btn-secondary btn-sm" id="pr-flipy" title="Taste Y">Aufschlag ⇅</button></div>` : ''}
        <div class="pl-2"><label>Drehung (°)<input class="form-input" id="pr-r" type="number" step="5" value="${r2(o.r || 0)}"></label>
        <label>Ebene<select class="form-input" id="pr-layer">${LAYERS.map(x => `<option value="${x.id}" ${x.id === ly ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label></div>
        <div class="pl-2"><label>X (m)<input class="form-input" id="pr-x" type="number" step="0.1" value="${r2(o.x)}"></label><label>Y (m)<input class="form-input" id="pr-y" type="number" step="0.1" value="${r2(o.y)}"></label></div>
        ${isLift(o) ? `<div class="pl-2"><label title="Höhe des Lifts. Traversen auf dem Lift und alles, was daran hängt, fahren mit. Schritte: 0,5 m">Lift-Höhe (m)<div class="pl-row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="btn btn-secondary btn-sm" data-lift="-0.5" aria-label="0,5 m tiefer">−</button><input class="form-input" id="pr-lift" type="number" step="0.5" min="0.5" max="30" value="${r2(liftH(o))}"><button type="button" class="btn btn-secondary btn-sm" data-lift="0.5" aria-label="0,5 m höher">+</button></div></label></div><div class="pl-hint" style="margin:0 0 8px">${liftTrusses(o).length ? liftTrusses(o).length + ' Traverse(n) liegen auf diesem Lift und fahren mit.' : 'Keine Traverse auf diesem Lift. Traverse mit dem Ende an den Lift schieben, dann fährt sie mit.'}</div>` : l.text ? '' : `<div class="pl-2">${o.lib === 'floor20' ? '<div class="pl-hint">Dicke immer 10 cm.</div>' : `<label title="Eigene Höhe in 3D und in der Seitenansicht. Leer = Standard">Höhe (m)<input class="form-input" id="pr-hz" type="number" step="0.05" min="0" placeholder="Standard" value="${o.hz != null ? r2(o.hz) : ''}"></label>`}${wallItem(l) || isWallObj(o) || l.area || l.tw ? '' : `<label title="Neigen nach vorn/hinten in 3D">Neigen (°)<input class="form-input" id="pr-tilt" type="number" step="5" min="-180" max="180" value="${r2(o.tilt || 0)}"></label>`}</div>${wallItem(l) || isWallObj(o) || l.area || l.tw ? '' : `<div class="pl-2"><label title="Seitlich kippen in 3D">Kippen (°)<input class="form-input" id="pr-roll" type="number" step="5" min="-90" max="90" value="${r2(o.roll || 0)}"></label></div>`}`}
        ${window.PL && PL.camsim && PL.camsim.isCam(o, l) ? (() => { const cs = PL.camsim, sp = cs.spec(o); return `<div class="pl-ptitle" style="margin-top:10px">Kamera-Simulation</div><div class="pl-2"><label>Sensorformat<select class="form-input" id="pr-cf">${Object.keys(cs.FMT).map(k => `<option value="${k}" ${k === (o.cf || 'ff') ? 'selected' : ''}>${esc(cs.FMT[k].n)}</option>`).join('')}</select></label><label title="Brennweite des Objektivs, beim iPhone in Kleinbild-äquivalenten mm (13 / 24 / 48 / 120)">Brennweite (mm)<input class="form-input" id="pr-cmm" type="number" min="2" max="800" step="1" value="${Math.round(sp.f)}"></label></div>
        <div class="pl-2"><label>Bildformat<select class="form-input" id="pr-cas">${Object.keys(cs.ASP).map(k => `<option ${k === (o.cas || '16:9') ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label title="Schwenk nach links und rechts (Gesamt ± Grad), 0 = fest">Schwenk ± (°)<input class="form-input" id="pr-cpa" type="number" min="0" max="170" step="5" value="${+o.cpa || 0}"></label></div>
        <div class="pl-2"><label title="Dauer eines kompletten Schwenks hin und zurück">Schwenkdauer (s)<input class="form-input" id="pr-cpt" type="number" min="2" max="60" step="1" value="${+o.cpt || 8}"></label></div>
        <label class="pl-chk"><input type="checkbox" id="pr-cfv" ${o.cfv === false ? '' : 'checked'}> Sichtkegel im Plan anzeigen</label>
        <div class="pl-hint">Bildwinkel ${Math.round(sp.h)}° × ${Math.round(sp.v)}°${sp.fm.w !== 36 ? ' · entspricht ' + Math.round(sp.eq) + ' mm Kleinbild' : ''}. Der Sichtkegel erscheint im Plan.</div><button type="button" class="btn btn-secondary btn-sm" id="pr-camview" style="margin-top:6px">Kamerabild in 3D ansehen</button>`; })() : ''}
        ${/^(proj|epsonL570)$/.test(o.lib) || (l.inv && !l.isCase && /^(proj|epsonL570)$/.test((l.base && l.base !== 'gBox' && MAP[l.base]) ? l.base : ((window.PL && PL.classify ? (PL.classify(l.name, '') || {}).base : '') || ''))) ? `<div class="pl-ptitle" style="margin-top:10px">Beamer (3D-Bild)</div><div><label class="pl-chk" title="Projiziert in 3D ein Bild auf die Wand oder Leinwand vor dem Objektiv."><input type="checkbox" id="pr-pj" ${o.pj === false ? '' : 'checked'}> Bild projizieren</label></div>
        <div class="pl-2"><label title="Bildgröße. 1 = Standard-Wurfverhältnis 1,5.">Zoom<input class="form-input" id="pr-pz" type="number" step="0.05" min="0.3" max="3" value="${r2(o.pz || 1)}"></label><label>Format<select class="form-input" id="pr-pa">${['16:9', '16:10', '4:3'].map(f => `<option ${((o.pa || '16:9') === f) ? 'selected' : ''}>${f}</option>`).join('')}</select></label></div>
        <div class="pl-2"><label title="Trapezkorrektur senkrecht (%): positiv = oben schmaler">Trapez senkrecht (%)<input class="form-input" id="pr-pkv" type="number" step="1" min="-40" max="40" value="${o.pkv || 0}"></label><label title="Trapezkorrektur waagerecht (%): positiv = links niedriger">Trapez waagerecht (%)<input class="form-input" id="pr-pkh" type="number" step="1" min="-40" max="40" value="${o.pkh || 0}"></label></div>
        <div class="pl-2"><label title="Verschiebt das Bild nach rechts (+) oder links (−), in % der Bildbreite.">Lens-Shift waagrecht (%)<input class="form-input" id="pr-plh" type="number" step="5" min="-100" max="100" value="${o.plh || 0}"></label><label title="Verschiebt das Bild nach oben (+) oder unten (−), in % der Bildhöhe.">Lens-Shift senkrecht (%)<input class="form-input" id="pr-pls" type="number" step="5" min="-100" max="100" value="${o.pls || 0}"></label></div>` : ''}
        ${l.stair ? `<label title="Form der Treppe: gerade, L (mit Podest, Biegung um die Ecke) oder U (mit Wendepodest). Gilt in 2D und 3D. Die Größe der Treppe ist der Umriss der ganzen Form.">Treppenform<select class="form-input" id="pr-sf"><option value="" ${o.sf ? '' : 'selected'}>Gerade</option><option value="l" ${o.sf === 'l' ? 'selected' : ''}>L-förmig (Viertelpodest)</option><option value="u" ${o.sf === 'u' ? 'selected' : ''}>U-förmig (Wendepodest)</option></select></label>${o.sf && !(window.PLSTAIR && window.PLSTAIR.geo(o)) ? '<div class="pl-hint">Zu klein für diese Form, es wird gerade gezeichnet. Treppe größer ziehen oder Laufbreite verkleinern.</div>' : ''}${o.sf ? `<div class="pl-2"><label title="Breite eines Treppenlaufs (und Tiefe des Podests).">Laufbreite (m)<input class="form-input" id="pr-sw" type="number" step="0.05" min="0.5" max="4" placeholder="auto" value="${o.sw ? r2(o.sw) : ''}"></label><label class="pl-chk" title="Spiegelt die Form (Biegung nach links statt rechts)."><input type="checkbox" id="pr-sm" ${o.sm ? 'checked' : ''}> Gespiegelt</label></div>` : ''}` : ''}
        ${o.lib === 'curtain' ? `<label class="pl-chk" title="3D: Der Vorhang ist oben aufgerollt, man sieht nur die Oberkante. Zum Simulieren temporärer Vorgänge, z. B. in der Sporthalle."><input type="checkbox" id="pr-rolled" ${o.rolled ? 'checked' : ''}> Aufgerollt (3D)</label>` : ''}
        ${l.area && l.layer === 'buehne' && /^(stage|deck|riser|catwalk)/.test(o.lib) ? `<label title="Mobil: Bühnenteile mit Fugen und Beinen. Fest verbaut: massiver Körper, ohne Fugen und Beine (3D).">Bauart<select class="form-input" id="pr-sk"><option value="" ${o.sk ? '' : 'selected'}>Mobil (Bühnenteile)</option><option value="fest" ${o.sk === 'fest' ? 'selected' : ''}>Fest verbaut</option></select></label>` : ''}
        ${o.lib === 'room' && PL.FLOORS ? `<label title="Bodenbelag dieses Raums (2D und 3D)">Bodenbelag<select class="form-input" id="pr-tex"><option value="">— keiner (Standard) —</option>${PL.FLOORS.map(f => `<option value="${f.id}" ${o.tex === f.id ? 'selected' : ''}>${f.name}</option>`).join('')}</select></label>` : ''}
        ${l.area && !l.text && !l.seat && !isWallObj(o) && !isTruss() ? `<label title="Hebt den Boden dieses Raums in 3D an (z. B. eingebaute Bühne). Wände im Raum heben mit.">Raum anheben (m)<input class="form-input" id="pr-zr" type="number" step="0.1" min="0" max="10" placeholder="0" value="${o.z ? r2(o.z) : ''}"></label>` : ''}
        ${!isTruss() && (l.tw || o.lib === 'pipe') && !o.on ? `<label title="Höhe der Traverse bzw. des Rohrs im Raum (3D). Daran hängende Lampen folgen.">Höhe im Raum (m)<input class="form-input" id="pr-z" type="number" step="0.25" min="0" max="60" value="${r2(o.z != null ? o.z : (+data.settings.trussH || 5))}"></label>` : ''}
        ${!isTruss() && l.area && !o.on && !isWallObj(o) ? `<label title="Höhe der Unterkante über dem Boden in 3D (z. B. Boden auf 1 m Höhe)">Höhe Unterkante (m)<input class="form-input" id="pr-z" type="number" step="0.05" min="0" max="60" value="${r2(o.z || 0)}"></label>` : ''}
        ${isTruss() && sideRelevant(o) && !o.on ? `<label>Höhe Unterkante (m)<input class="form-input" id="pr-z" type="number" step="0.25" min="0" value="${r2(zOf(o))}"></label>` : (o.on ? `<div class="pl-hint">Hängt an einer Traverse (Höhe folgt der Traverse).</div>` : '')}
        ${(o.sb || o.lib === 'chair') ? `<label class="pl-chk" title="In 3D sitzt auf jedem Platz eine Person"><input type="checkbox" id="pr-occ" ${o.occ ? 'checked' : ''}> Besetzt (Person auf jedem Platz, 3D)</label>` : ''}
        ${l.cat === 'Personen & Marker' && !l.area && !l.text ? `<label title="Name oder Beschreibung, schwebt in 3D über der Person">Text über der Person (3D)<input class="form-input" id="pr-pn" maxlength="60" value="${esc(o.pn || '')}" placeholder="z. B. Name, Rolle"></label><label class="pl-chk"><input type="checkbox" id="pr-pnv" ${o.pn && o.pnv !== false ? 'checked' : ''} ${o.pn ? '' : 'disabled'}> Text in 3D anzeigen</label>` : ''}
        ${data.settings.umbau ? `<label>Umbau-Zustand<select class="form-input" id="pr-st">${Object.entries(UMB).map(([k, u]) => `<option value="${k}" ${stOf(o) === k ? 'selected' : ''}>${u.n}</option>`).join('')}</select></label>` : ''}
        ${dmx}
        ${audPanel(o)}
        <div class="pl-row"><button class="btn btn-secondary btn-sm" id="pr-dup">Duplizieren</button>${canSwap(l) ? '<button type="button" class="btn btn-secondary btn-sm" data-act="replace">Ersetzen …</button>' : ''}<button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="pr-del">Löschen</button></div>`;
    }
    const c = data.cables.find(c => c.id === id);
    if (c && feedOf(c)) return `<div class="pl-ptitle">Zuleitung Steckdosenleiste</div><div class="pl-hint" style="margin:0 0 8px">Festes schwarzes Kabel der Leiste. Es zählt nicht zum Lager und steht weder in der Kabelliste noch auf der Packliste.</div><label>Bezeichnung<input class="form-input" id="pc-label" value="${esc(c.label || '')}" maxlength="40" placeholder="z. B. Zuleitung FOH"></label><div class="pl-row"><button class="btn btn-secondary btn-sm" id="pc-par" title="Taste P">Parallel anlegen</button></div><div class="pl-row"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="pr-del">Löschen</button></div>`;
    if (c) { const pk = cabPick(c), sb = CB().subOf(c), need = cableLen(c);
      return `<div class="pl-ptitle">Kabel · ${esc(CB().fmtL(pk.parts))}</div>
      <div class="pl-hint" style="margin:0 0 8px">Strecke ${fmtM(polyLen(cablePts(c)))}${vertSum(c) ? ' + ' + fmtM(vertSum(c)) + ' hoch/runter' : ''} + ${c.reserve != null ? c.reserve : data.settings.reserve} % Reserve = ${fmtM(need)}. Empfohlen aus dem Lager: <b>${esc(CB().fmtL(pk.rec))}</b>${pk.short ? ' <span style="color:var(--red-text)">(gewähltes Kabel zu kurz)</span>' : ''}</div>
      <label>Bezeichnung<input class="form-input" id="pc-label" value="${esc(c.label || '')}" maxlength="40" placeholder="z. B. Kick, DMX Linie 1, Strom FOH"></label>
      <label>Typ<select class="form-input" id="pc-type">${Object.entries(CABLES).map(([k, t]) => `<option value="${k}" ${k === c.type ? 'selected' : ''}>${t.n}</option>`).join('')}</select></label>
      <label>Steckertyp<select class="form-input" id="pc-sub">${CB().subs(c.type).map(x => `<option value="${x.k}" ${x.k === sb.k ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>
      <label>Kabel aus dem Lager<select class="form-input" id="pc-len"><option value="">Empfehlung (${esc(CB().fmtL(pk.rec))})</option>${pk.stock.map(v => `<option value="${v}" ${c.len == v ? 'selected' : ''}>${String(v).replace('.', ',')} m</option>`).join('')}</select></label>
      <label>Reserve (%)<input class="form-input" id="pc-res" type="number" min="0" max="100" value="${c.reserve != null ? c.reserve : data.settings.reserve}"></label>
      <label class="pl-chk"><input type="checkbox" id="pc-bst" ${c.bst ? 'checked' : ''}> Bestand (nicht auf die Packliste)</label>
      <div class="pl-ptitle" style="margin-top:10px">Hoch / runter</div>
      <div class="pl-hint" style="margin:0 0 6px">Stellen, an denen das Kabel steigt oder fällt (Meter werden zur Länge addiert). Beim Verlegen: Taste + / − am zuletzt gesetzten Punkt. Hier: Stelle anklicken (im Plan ziehbar), Meter ändern, Tasten + / −.</div>
      ${(c.vs || []).map((v, i) => `<div class="pl-cl ${selVs === i ? 'on' : ''}" data-vsrow="${i}"><span style="min-width:62px">${v.m > 0 ? '↑ hoch' : '↓ runter'}</span><input class="form-input" style="width:78px" type="number" step="0.5" data-vi="${i}" value="${v.m}" aria-label="Meter, positiv hoch, negativ runter"><span class="muted">m</span><span style="flex:1"></span><button class="btn btn-ghost btn-sm" data-vs="${i}" aria-label="Entfernen">×</button></div>`).join('')}
      <div class="pl-row"><button class="btn btn-secondary btn-sm" id="pc-vadd">Stelle im Plan setzen</button></div>
      <label>Ebene<select class="form-input" id="pc-layer">${LAYERS.map(x => `<option value="${x.id}" ${x.id === cLayer(c) ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>
      <label>Beschreibung (nur in Listen)<textarea class="form-input" id="pc-desc" rows="2" maxlength="300" placeholder="z. B. Y-Kabel auf FOH-Rack, Kabelbrücke nötig">${esc(c.desc || '')}</textarea></label>
      <div class="pl-hint">Punkte ziehen = Verlauf ändern, kleine Punkte dazwischen = neuen Knick einfügen. Nah beieinander liegende Kabel werden im Plan automatisch auseinandergezogen.</div>
      <div class="pl-row"><button class="btn btn-secondary btn-sm" id="pc-par" title="Taste P">Parallel anlegen</button></div>
      <div class="pl-row"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="pr-del">Löschen</button></div>`; }
    const d = data.dims.find(d => d.id === id);
    if (d) return dimPanel(d) + `<div class="pl-row"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="pr-del">Löschen</button></div>`;
    return '';
  }
  function textPanel(o) {
    const tg = (k, t, st) => `<button type="button" class="btn btn-sm ${o[k] ? 'btn-primary' : 'btn-secondary'}" data-tf="${k}" style="${st}">${t}</button>`, al = o.al || 'c';
    return `<label>Text<textarea class="form-input" id="pr-label" rows="3" maxlength="400">${esc(o.label || '')}</textarea></label>
      <div class="pl-2"><label>Schrift<select class="form-input" id="pt-ff">${[['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono'], ['cond', 'Schmal']].map(([k, n]) => `<option value="${k}" ${(o.ff || 'sans') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Größe (m)<input class="form-input" id="pr-h" type="number" step="0.05" min="0.05" value="${o.h}"></label></div>
      <div class="pl-row" style="margin-bottom:8px">${tg('b', 'B', 'font-weight:800')}${tg('i', 'I', 'font-style:italic')}${tg('u', 'U', 'text-decoration:underline')}<span class="pl-sep"></span>${[['l', '⇤'], ['c', '↔'], ['r', '⇥']].map(([k, n]) => `<button type="button" class="btn btn-sm ${al === k ? 'btn-primary' : 'btn-secondary'}" data-tal="${k}" title="Ausrichtung">${n}</button>`).join('')}</div>
      <div class="pl-2"><label>Zeilenabstand<input class="form-input" id="pt-lh" type="number" step="0.1" min="0.8" max="3" value="${o.lh || 1.2}"></label><label>Laufweite<input class="form-input" id="pt-ls" type="number" step="1" min="-20" max="100" value="${o.ls || 0}"></label></div>
      <label>Farbe<input class="form-input" id="pt-col" type="color" value="${o.col || '#1b1d22'}" style="height:30px;padding:2px"></label>`;
  }
  function dimPanel(d) {
    const df = Object.assign({}, dimDef(), d), us = d.us != null ? d.us : df.unit === 'm', g = dimGeo(d);
    const sl = (id, arr, v) => `<select class="form-input" id="${id}">${arr.map(([k, n]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    return `<div class="pl-ptitle">Maß · ${esc(d.txt || dimFmt(d, g.len))}</div>
      <label>Abstand der Maßlinie (m)<input class="form-input" id="pd-off" type="number" step="0.1" value="${r2(d.off || 0)}"></label>
      <div class="pl-2"><label>Einheit${sl('pd-unit', [['m', 'm'], ['cm', 'cm'], ['mm', 'mm']], df.unit)}</label><label>Nachkommastellen<span class="pl-segb" style="display:flex;gap:4px;margin-top:2px">${[0, 1, 2].map(k => `<button type="button" class="btn btn-sm ${(d.dec != null ? d.dec : 1) === k ? 'btn-primary' : 'btn-secondary'}" data-ddec="${k}" style="flex:1" title="Maß auf ${k} Nachkommastelle${k === 1 ? '' : 'n'} gerundet anzeigen (gilt für alle gewählten Maße)">${k}</button>`).join('')}</span></label></div>
      <div class="pl-2"><label>Markierung${sl('pd-tick', [['slash', 'Schräg'], ['arrow', 'Pfeil'], ['dot', 'Punkt']], df.tick)}</label><label class="pl-chk" style="align-self:end"><input type="checkbox" id="pd-us" ${us ? 'checked' : ''}> Einheit</label></div>
      <label>Text überschreiben<input class="form-input" id="pd-txt" value="${esc(d.txt || '')}" placeholder="automatisch"></label>
      <div class="pl-hint">Doppelklick auf das Maß = Text ändern. Mittlerer Punkt ziehen = Maßlinie verschieben.</div>`;
  }
  // Zubehör je Objekt (z. B. Omega-Bügel, Klammern, Netzkabel): erscheint aggregiert in der Packliste
  function accHtml(o) {
    const a = o.acc || [];
    return `<div class="pl-ptitle" style="margin-top:10px">Zubehör (Packliste)</div>` + a.map((x, i) => `<div class="pl-acc"><input class="form-input" data-acc-n="${i}" value="${esc(x.n || '')}" maxlength="60" placeholder="z. B. Omega-Bügel"><input class="form-input" data-acc-q="${i}" type="number" min="1" max="99" value="${x.q || 1}" title="Anzahl pro Objekt"><button type="button" class="btn btn-ghost btn-sm" data-acc-del="${i}" title="Entfernen">×</button></div>`).join('') +
      `<div class="pl-row"><button type="button" class="btn btn-secondary btn-sm" id="pr-accadd">+ Zubehör</button></div>`;
  }
  const accSum = () => { const m = new Map(); data.objects.forEach(o => { if (o.bst || !MAP[o.lib] || MAP[o.lib].pack === false) return; (o.acc || []).forEach(x => { const n = String(x.n || '').trim(); if (!n) return; const k = n.toLowerCase(); const e = m.get(k) || { n, q: 0 }; e.q += Math.max(1, +x.q || 1); m.set(k, e); }); }); return [...m.values()].sort((a, b) => a.n.localeCompare(b.n)); };
  function dmxConflicts(o) {
    if (!o.uni || !o.addr) return [];
    const a1 = +o.addr, a2 = a1 + (+o.ch || 1) - 1;
    return data.objects.filter(x => x !== o && MAP[x.lib] && MAP[x.lib].dmx && x.uni == o.uni && x.addr && +x.addr <= a2 && +x.addr + (+x.ch || 1) - 1 >= a1);
  }
  function dmxWarn(o) {
    const c = dmxConflicts(o); const end = (+o.addr || 0) + (+o.ch || 1) - 1;
    if (o.addr && end > 512) return '<div class="pl-warn">Geht über Kanal 512 hinaus.</div>';
    return c.length ? `<div class="pl-warn">Überschneidet sich mit ${c.map(x => esc(x.label || MAP[x.lib].name)).join(', ')}.</div>` : '';
  }
  // Anschlüsse: Bezeichnung, Ziel, Buchsenart und Höhe
  $('#pl-panel').addEventListener('input', e => { const t = e.target; if (!t.dataset || t.dataset.pt == null || !PL.ports) return; e.stopImmediatePropagation(); const o = objById([...sel][0]); if (!o) return; PL.ports.edit(o, t.dataset.pt, +t.dataset.i, t.value); render(); });
  $('#pl-panel').addEventListener('change', e => { const t = e.target; if (!t.dataset || t.dataset.pt == null || !PL.ports) return; e.stopImmediatePropagation(); const o = objById([...sel][0]); if (!o) return; PL.ports.edit(o, t.dataset.pt, +t.dataset.i, t.value); commit(); if (t.dataset.pt === 'k' || t.dataset.pt === 'h') { refresh(); } else render(); }, true);
  $('#pl-panel').addEventListener('click', e => { if (e.target.id !== 'pt-flip') return; const o = objById([...sel][0]); if (o && flipPort(o)) { commit(); refresh(); } else showToast('Keine Wand in der Nähe.', 'info'); });
  $('#pl-panel').addEventListener('change', e => { if (e.target.dataset && e.target.dataset.vi != null) { commit(); renderPanel(); } });
  $('#pl-panel').addEventListener('click', e => { const b = e.target.closest('[data-ddec]'); if (!b) return; const k = +b.dataset.ddec, ds = data.dims.filter(x => sel.has(x.id)); if (!ds.length) return; ds.forEach(x => { x.dec = k; }); data.settings.dimDef = Object.assign({}, dimDef(), { dec: k }); render(); commit(); refresh(); }); // Maße: Nachkommastellen per Klick
  $('#pl-panel').addEventListener('click', e => { const b = e.target.closest('[data-lift]'); if (!b) return; const o = objById([...sel][0]); if (isLift(o)) liftSet(o, liftH(o) + parseFloat(b.dataset.lift)); });
  $('#pl-panel').addEventListener('change', e => { if (e.target.id !== 'pr-lift') return; const o = objById([...sel][0]); if (isLift(o)) liftSet(o, parseFloat(String(e.target.value).replace(',', '.')) || liftH(o)); });
  $('#pl-panel').addEventListener('click', e => { if (e.target.id === 'pr-rfopen') WorkNav.go(WorkNav.url.acoustics(PLAN_ID)); if (e.target.id === 'pr-spdel') delSpk(); });
  function delSpk() { const sd = spkDev(); if (!sd) return; acx.spk = acx.spk.filter(q => q !== sd); acx.spk.forEach(q => { if (q.on === sd.id) delete q.on; }); spkSel = null; render(); renderPanel(); acxSave(); showToast('Lautsprecher entfernt (auch in der Beschallung).', 'info'); }
  $('#pl-panel').addEventListener('input', e => {
    if (e.target.id === 'pr-wtall') { const v = parseFloat(e.target.value) / 100; if (v >= 0.02) { [...sel].forEach(i => { const w = objById(i); if (isWallObj(w)) setWallT(w, v); }); render(); } return; }
    if (e.target.dataset && e.target.dataset.vi != null) { const c = data.cables.find(x => x.id === [...sel][0]), v = c && c.vs && c.vs[+e.target.dataset.vi], n = parseFloat(e.target.value); if (v && !isNaN(n) && n !== 0) { v.m = n; selVs = +e.target.dataset.vi; render(); } return; }
    const sd = spkDev(); if (sd && !sel.size) { const t = e.target.id, v = parseFloat(e.target.value);
      if (t === 'pr-spm') sd.m = e.target.value; else if (t === 'pr-spinv') { if (e.target.value) { const g = groups.find(x => x.key === e.target.value); sd.stInv = e.target.value; sd.stName = g ? g.name : ''; } else { delete sd.stInv; delete sd.stName; } } else if (t === 'pr-spst') { sd.stand = e.target.value === 'tripod' ? undefined : e.target.value; if (sd.stand === undefined) delete sd.stand; } else if (t === 'pr-spn') sd.n = Math.max(1, Math.min(16, parseInt(e.target.value) || 1)); else if (t === 'pr-spr') sd.r = isNaN(v) ? 0 : v; else if (t === 'pr-spt') sd.tilt = isNaN(v) ? 0 : v; else if (t === 'pr-spgs') { if (e.target.value === 'pod') delete sd.gs; else sd.gs = false; } else if (t === 'pr-spb') { if (isNaN(v) || v <= 0) delete sd.base; else sd.base = Math.min(5, v); } else if (t === 'pr-spz') { if (isNaN(v)) delete sd.z; else sd.z = Math.max(0, v); } else if (t === 'pr-spx') { if (!isNaN(v)) sd.x = v; } else if (t === 'pr-spy') { if (!isNaN(v)) sd.y = v; } else return;
      render(); acxSave(); return; }
    const dv = rfDev(); if (dv && !sel.size) { const t = e.target.id; if (t === 'pr-rfn') dv.name = e.target.value; else if (t === 'pr-rfm') dv.m = e.target.value; else return; render(); clearTimeout(rfT); rfT = setTimeout(() => api.put('/api/plans/' + PLAN_ID + '/acoustics', { data: acx }).catch(() => showToast('Nicht gespeichert', 'error')), 500); return; }
    if (e.target.dataset && e.target.dataset.bg) return bgField(e);
    const id = [...sel][0], o = objById(id), c = data.cables.find(c => c.id === id), t = e.target.id; if (!o && !c) return;
    if (o && e.target.dataset && (e.target.dataset.accN != null || e.target.dataset.accQ != null)) { const i = +(e.target.dataset.accN != null ? e.target.dataset.accN : e.target.dataset.accQ), x = o.acc && o.acc[i]; if (x) { if (e.target.dataset.accN != null) x.n = e.target.value; else x.q = Math.max(1, parseInt(e.target.value) || 1); renderLists(); } return; }
    const num = () => parseFloat(e.target.value);
    if (o) {
      if (t === 'pr-rfn') { o.rfn = Math.max(1, Math.min(64, +e.target.value || 1)); commit(); refresh(); } else if (t === 'pr-cfv') { if (e.target.checked) delete o.cfv; else o.cfv = false; refresh(); } else if (/^pr-c(f|mm|as|pa|pt)$/.test(t)) { const k = t.slice(3), v = e.target.type === 'number' ? (+e.target.value || 0) : e.target.value; if (k === 'cf') delete o.cmm; if (k === 'cf' || k === 'cas') o[k] = v; else if (v) o[k] = v; else delete o[k]; refresh(); } else if (/^pr-p(j|z|a|kv|kh|ls|lh)$/.test(t)) { const k = t.slice(3), v = t === 'pr-pj' ? e.target.checked : t === 'pr-pa' ? e.target.value : (+e.target.value || 0); if (t === 'pr-pj') { if (v) delete o.pj; else o.pj = false; } else if ((t === 'pr-pz' && v === 1) || (t === 'pr-pa' && v === '16:9') || (t !== 'pr-pz' && t !== 'pr-pa' && !v)) delete o[k]; else o[k] = t === 'pr-pz' ? Math.max(.3, Math.min(3, v)) : v; refresh(); } else if (t === 'pr-rolled') { if (e.target.checked) o.rolled = true; else delete o.rolled; refresh(); } else if (t === 'pr-tl') { o.w = +e.target.value; refresh(); } else if (t === 'pr-mdl') { o.mdl = e.target.value; refresh(); } else if (t === 'pr-co') { if (e.target.checked) o.co = true; else delete o.co; if (v3 && window.PL3D && PL3D.isOpen && PL3D.isOpen()) PL3D.rebuild && PL3D.rebuild(); } else if (t === 'pr-desc') o.desc = e.target.value; else if (t === 'pr-label') o.label = e.target.value; else if (t === 'pr-wt' && num() >= 2) { setWallT(o, num() / 100); } else if (t === 'pr-wl' && num() > 0) o.w = r2(num() + o.h); else if (t === 'pr-w' && num() > 0) o.w = num(); else if (t === 'pr-h' && num() > 0) { o.h = num(); if (MAP[o.lib].text) o.w = o.h * 4; } else if (t === 'pr-r') o.r = num() || 0; else if (t === 'pr-h3') { if (e.target.checked) o.h3 = 1; else delete o.h3; } else if (t === 'pr-sf') { if (e.target.value) o.sf = e.target.value; else { delete o.sf; delete o.sw; delete o.sm; } } else if (t === 'pr-sw') { const v = +e.target.value; if (v >= .5) o.sw = Math.min(4, v); else delete o.sw; } else if (t === 'pr-sm') { if (e.target.checked) o.sm = 1; else delete o.sm; } else if (t === 'pr-sk') { if (e.target.value === 'fest') o.sk = 'fest'; else delete o.sk; } else if (t === 'pr-tex') { if (e.target.value) o.tex = e.target.value; else delete o.tex; } else if (t === 'pr-zr') { const v = Math.max(0, Math.min(10, num() || 0)); if (v) o.z = v; else delete o.z; } else if (t === 'pr-z') { o.z = Math.max(0, num() || 0); if (MAP[o.lib].tw || o.lib === 'pipe') syncChildren(o); } else if (t === 'pr-hz') { const v = num(); if (v > 0) o.hz = Math.min(30, v); else delete o.hz; } else if (t === 'pr-tilt') { const v = Math.max(-180, Math.min(180, num() || 0)); if (v) o.tilt = v; else delete o.tilt; } else if (t === 'pr-roll') { const v = Math.max(-90, Math.min(90, num() || 0)); if (v) o.roll = v; else delete o.roll; } else if (t === 'pr-x') o.x = num() || 0; else if (t === 'pr-y') o.y = num() || 0;
      else if (t === 'pr-poly') { if (e.target.checked) toPoly(o); else delete o.poly; }
      else if (t === 'pr-uni') o.uni = parseInt(e.target.value) || ''; else if (t === 'pr-addr') o.addr = Math.min(512, parseInt(e.target.value) || '') || ''; else if (t === 'pr-ch') o.ch = parseInt(e.target.value) || 1; else if (t === 'pr-bst') { if (e.target.checked) { o.bst = 1; if (o.uni && o.addr) o.afix = 1; } else delete o.bst; } else if (t === 'pr-noaddr') { if (e.target.checked) { o.noaddr = 1; delete o.uni; delete o.addr; delete o.afix; } else delete o.noaddr; refresh(o); } else if (t === 'pr-afix') { if (e.target.checked) o.afix = 1; else delete o.afix; } else return;
      render(); renderLists(); if (/^pr-(uni|addr|ch)$/.test(t)) { const w = e.target.closest('#pl-panel'); const old = w.querySelector('.pl-warn'); if (old) old.remove(); const html = dmxWarn(o); if (html) w.querySelector('.pl-row').insertAdjacentHTML('beforebegin', html); }
    } else {
      if (t === 'pc-label') c.label = e.target.value; else if (t === 'pc-desc') c.desc = e.target.value; else if (t === 'pc-res') c.reserve = Math.max(0, num() || 0); else if (t === 'pc-bst') { if (e.target.checked) c.bst = 1; else delete c.bst; } else return; render(); renderLists();
    }
    clearTimeout(window._plc); window._plc = setTimeout(commit, 500);
  });
  $('#pl-panel').addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.sb, o0 = objById([...sel][0]);
    if (k && o0 && o0.sb) { const el = e.target, v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseFloat(el.value) : el.value; if (el.type === 'number' && isNaN(v)) return; o0.sb[k] = el.type === 'number' && ['rows', 'cols', 'ag', 'rg', 'tr', 'tc', 'seats', 'tn', 'nt', 'nb', 'nl', 'nr', 'ng'].includes(k) ? Math.max(['ag', 'rg', 'nt', 'nb', 'nl', 'nr', 'ng'].includes(k) ? 0 : 1, Math.round(v)) : v; PL.seat.fit(o0); render(); clearTimeout(window._plc); window._plc = setTimeout(() => { commit(); refresh(); }, 600); return; }
    const t = e.target.id || '', id = [...sel][0], o = objById(id), d = data.dims.find(x => x.id === id), v = e.target.value;
    if (o && MAP[o.lib] && MAP[o.lib].text && /^pt-/.test(t)) { if (t === 'pt-ff') o.ff = v; else if (t === 'pt-lh') o.lh = Math.max(0.8, parseFloat(v) || 1.2); else if (t === 'pt-ls') o.ls = parseFloat(v) || 0; else if (t === 'pt-col') o.col = v; render(); clearTimeout(window._plc); window._plc = setTimeout(commit, 500); }
    if (d && /^pd-/.test(t)) {
      const df = data.settings.dimDef = Object.assign({}, dimDef());
      if (t === 'pd-off') d.off = parseFloat(v) || 0; else if (t === 'pd-unit') { d.unit = v; df.unit = v; d.dec = v === 'm' ? 2 : 0; df.dec = d.dec; d.us = v === 'm'; } else if (t === 'pd-dec') { d.dec = +v; df.dec = +v; } else if (t === 'pd-tick') { d.tick = v; df.tick = v; } else if (t === 'pd-us') d.us = e.target.checked; else if (t === 'pd-txt') d.txt = v || undefined;
      render(); clearTimeout(window._plc); window._plc = setTimeout(() => { commit(); if (t === 'pd-unit') refresh(); }, 400);
    }
  });
  $('#pl-panel').addEventListener('click', e => {
    const sf = e.target.closest('#sb-fill'), os = objById([...sel][0]); if (sf && os && os.sb) { PL.seat.fill(os, parseFloat($('#sb-fw').value) || 5, parseFloat($('#sb-fd').value) || 5); commit(); refresh(); return; }
    const o = objById([...sel][0]); if (!o || !MAP[o.lib] || !MAP[o.lib].text) return;
    const tf = e.target.closest('[data-tf]'), ta = e.target.closest('[data-tal]');
    if (tf) { o[tf.dataset.tf] = !o[tf.dataset.tf]; commit(); refresh(); } else if (ta) { o.al = ta.dataset.tal; commit(); refresh(); }
  });
  $('#pl-panel').addEventListener('change', e => { if (e.target.id === 'pr-wtall' || e.target.id === 'pr-wt') { commit(); refresh(); } });
  $('#pl-panel').addEventListener('change', e => {
    if (e.target.dataset && e.target.dataset.bg) return bgField(e);
    const id = [...sel][0], o = objById(id), c = data.cables.find(c => c.id === id), t = e.target.id;
    if (e.target.dataset && e.target.dataset.gnDir) { setGrpNum(e.target.dataset.gnDir, { dir: e.target.value, rot: 0 }); return; }
    if (t === 'pr-invset' && o) { const g = groups.find(x => x.key === e.target.value); if (g) { const cur = MAP[o.lib], rs = resolveSym(g), keep = !symOv[g.key] && rs.matched === false && !(cur && cur.inv); const l2 = regInv(g, keep ? { base: o.lib, w: o.w, h: o.h, svg: null, manual: false, matched: true } : undefined); doReplace([o], l2.id); } return; }
    if (t === 'pr-st' && o) { if (e.target.value === 'b') delete o.st; else o.st = e.target.value; commit(); refresh(); return; }
    if (t === 'pr-layer' && o) { o.layer = e.target.value; commit(); refresh(); } else if (t === 'pc-type' && c) { c.type = e.target.value; c.sub = (data.settings.cableSub || {})[c.type] || undefined; delete c.len; delete c.layer; commit(); refresh(); } else if (t === 'pc-sub' && c) { c.sub = e.target.value; data.settings.cableSub = Object.assign({}, data.settings.cableSub, { [c.type]: c.sub }); delete c.len; commit(); refresh(); } else if (t === 'pc-len' && c) { if (e.target.value) c.len = +e.target.value; else delete c.len; commit(); refresh(); } else if (t === 'pc-layer' && c) { c.layer = e.target.value; commit(); refresh(); } else if (/^p[rc]-/.test(t)) { commit(); refresh(); }
    const lk = e.target.closest('[data-link]'); if (lk) { data.links[lk.dataset.link] = e.target.value || null; markDirty(); renderLists(); }
    const ly = e.target.closest('[data-lv]'); if (ly) { (data.layers[ly.dataset.lv] = data.layers[ly.dataset.lv] || {}).v = e.target.checked; markDirty(); render(); if (window.PL3D && PL3D.isOpen()) PL3D.rebuild(); }
    const ll = e.target.closest('[data-ll]'); if (ll) { (data.layers[ll.dataset.ll] = data.layers[ll.dataset.ll] || {}).l = e.target.checked; if (e.target.checked) { sel = new Set([...sel].filter(i => !objById(i) || layerOf(objById(i)) !== ll.dataset.ll)); } markDirty(); render(); }
    if (e.target.id === 'pl-showall') { showAll = e.target.checked; renderLists(); return; }
    if (e.target.id === 'pl-acxlab') { if (e.target.checked) delete data.settings.acxLabels; else data.settings.acxLabels = false; markDirty(); refresh(); return; }
    if (e.target.id === 'pl-cauto') { if (e.target.checked) delete data.settings.cableAuto; else data.settings.cableAuto = false; markDirty(); return; }
    if (e.target.id === 'pl-route') { if (e.target.checked) delete data.settings.cableRoute; else data.settings.cableRoute = false; markDirty(); render(); return; }
    const rs = e.target.closest('#pl-reserve'); if (rs) { data.settings.reserve = Math.max(0, parseFloat(e.target.value) || 0); markDirty(); render(); renderLists(); }
  });
  $('#pl-panel').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'pl-openlists') { tab = 'lists'; renderPanel(); return; }
    if (b.id === 'pl-listsback') { tab = 'obj'; renderPanel(); return; }
    if (b.id === 'pl-stock') { stockDialog(); return; }
    if (b.id === 'pl-plan') { const ids = [...sel].filter(id => data.cables.some(c => c.id === id)), list = ids.length ? data.cables.filter(c => ids.includes(c.id)) : data.cables.filter(c => { const A = c.a && objById(c.a); return A && onFl(A); }); showRoutePanel(list); return; }
    if (b.dataset.cabsel) { sel = new Set([b.dataset.cabsel]); tab = 'obj'; refresh(); return; }
    if (b.dataset.bgPick) { sel = new Set([b.dataset.bgPick]); tab = 'obj'; refresh(); return; }
    if (b.dataset.bgAct === 'deltr') { const bid = [...sel][0]; data.objects = data.objects.filter(o => o.tr !== bid); commit(); refresh(); return; }
    if (b.dataset.bgAct === 'del') { data.bg = (data.bg || []).filter(x => !sel.has(x.id)); sel.clear(); commit(); refresh(); return; }
    if (b.id === 'pr-camview') { const id = [...sel][0]; if (!v3) set3D(true); (async () => { for (let i = 0; i < 40 && !(window.PL3D && PL3D.S() && PL3D.S().items && PL3D.S().items.has(id)); i++) await new Promise(r => setTimeout(r, 150)); if (PL3D.camsim) PL3D.camsim.open(PL3D.S(), id); })(); return; }
    if (b.id === 'pr-flipx' || b.id === 'pr-flipy') { flipSel(b.id === 'pr-flipx' ? 'fx' : 'fy'); return; }
    if (b.id === 'pc-par') { startParallel(); return; }
    if (b.id === 'pc-vadd') { vsPick = [...sel][0]; showToast('Auf das Kabel klicken, um die Stelle zu setzen (Esc bricht ab)', 'info', 4000); return; }
    if (b.dataset && b.dataset.vs != null) { const c = data.cables.find(x => x.id === [...sel][0]); if (c && c.vs) { c.vs.splice(+b.dataset.vs, 1); selVs = null; if (!c.vs.length) delete c.vs; commit(); refresh(); } return; }
    if (b.id === 'pr-grp') { groupSel(); return; } if (b.id === 'pr-ungrp') { ungroupSel(); return; }
    if (b.dataset && b.dataset.gnRot) { const gid = b.dataset.gnRot; setGrpNum(gid, { rot: (grpNum(gid).rot || 0) + (+b.dataset.d || 0) }); return; }
    if (b.dataset && b.dataset.gnReset) { data.grpNum = data.grpNum || {}; delete data.grpNum[b.dataset.gnReset]; commit(); refresh(); return; }
    if (b.id === 'pr-del') deleteSel(); else if (b.id === 'pr-dup') duplicateSel(); else if (b.id === 'pr-conn') connectPair(); else if (b.id === 'pr-stack') stkCombine();
    else if (b.id === 'pr-accadd') { const o = objById([...sel][0]); if (o) { (o.acc = o.acc || []).push({ n: '', q: 1 }); commit(); refresh(o); setTimeout(() => { const f = document.querySelectorAll('[data-acc-n]'); if (f.length) f[f.length - 1].focus(); }, 30); } }
    else if (b.dataset && b.dataset.accDel != null) { const o = objById([...sel][0]); if (o && o.acc) { o.acc.splice(+b.dataset.accDel, 1); if (!o.acc.length) delete o.acc; commit(); refresh(o); } }
    else if (b.id === 'pl-addpack') addToProject();
    else if (b.dataset.st) { sel.forEach(i => { const o = objById(i); if (o) { if (b.dataset.st === 'b') delete o.st; else o.st = b.dataset.st; } }); commit(); refresh(); }
  });

  // ───────── Stockwerke ─────────
  function renderFloors() {
    const el = $('#pl-floors'); if (!el) return; if (isTruss()) { el.hidden = true; return; }
    const fi = data.floors.findIndex(f => f.id === data.floor);
    el.innerHTML = data.floors.map(f => `<button type="button" class="pl-fl ${f.id === data.floor ? 'on' : ''}" data-fl="${f.id}" title="Doppelklick: umbenennen">${esc(f.name)}</button>`).join('') +
      `<button type="button" class="pl-fl add" id="pl-fl-add" title="Stockwerk hinzufügen">+</button>` +
      (data.floors.length > 1 ? `<button type="button" class="pl-fl add" id="pl-fl-del" title="Dieses Stockwerk löschen">−</button>` : '') +
      (fi > 0 ? `<label class="pl-chk pl-fl-ghost" title="Stockwerk darunter blass anzeigen"><input type="checkbox" id="pl-ghost" ${data.settings.ghost === false ? '' : 'checked'}> Darunter zeigen</label>` : '');
  }
  function setFloor(id) { data.floor = id; sel.clear(); renderFloors(); refresh(); markDirty(); acxHint(); }
  $('#pl-floors').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (b && b.dataset.fl) { if (b.dataset.fl !== data.floor) setFloor(b.dataset.fl); return; }
    if (e.target.id === 'pl-fl-add') {
      const n = data.floors.length, name = n === 0 ? 'Erdgeschoss' : n === 1 ? '1. OG' : n + '. OG', f = { id: 'f' + uid().slice(0, 5), name };
      data.floors.push(f); setFloor(f.id);
    } else if (e.target.id === 'pl-fl-del') {
      const f = data.floors.find(f => f.id === data.floor), n = data.objects.filter(o => (o.fl || data.floors[0].id) === f.id).length;
      if (!await askConfirm(`„${f.name}“ mit ${n} Objekt${n === 1 ? '' : 'en'} löschen?`)) return;
      const idx = data.floors.indexOf(f), keep = data.floors[idx === 0 ? 1 : 0].id;
      data.objects = data.objects.filter(o => (o.fl || data.floors[0].id) !== f.id); data.cables = data.cables.filter(o => (o.fl || data.floors[0].id) !== f.id); data.dims = data.dims.filter(o => (o.fl || data.floors[0].id) !== f.id);
      data.floors.splice(idx, 1); data.objects.forEach(o => { if (!o.fl) o.fl = keep; }); commit(); setFloor(keep);
    }
  });
  $('#pl-panel').addEventListener('input', e => {
    const id = e.target.id || ''; if (!/^pl-sty-/.test(id)) return; const st = data.settings.sty = data.settings.sty || {};
    if (id === 'pl-sty-wall') st.wall = e.target.value; else { const k = id.slice(10), v = +e.target.value / 100; st.br = st.br || {}; if (v === 1) delete st.br[k]; else st.br[k] = v; const b = e.target.parentNode.querySelector('b'); if (b) b.textContent = Math.round(v * 100) + ' %'; }
    applySty(); markDirty(); render();
  });
  $('#pl-panel').addEventListener('click', e => { const b = e.target.closest('[data-sty="reset"]'); if (!b) return; delete data.settings.sty; applySty(); markDirty(); render(); renderPanel(); });
  $('#pl-floors').addEventListener('change', e => { if (e.target.id === 'pl-ghost') { data.settings.ghost = e.target.checked; markDirty(); render(); } });
  $('#pl-floors').addEventListener('dblclick', e => {
    const b = e.target.closest('[data-fl]'); if (!b) return; const f = data.floors.find(x => x.id === b.dataset.fl); askPrompt('Name des Stockwerks', f.name, { label: 'Umbenennen' }).then(n => { if (n && n.trim()) { f.name = n.trim().slice(0, 24); renderFloors(); markDirty(); } });
  });
  function layersHtml() {
    const cnt = id => data.objects.filter(o => layerOf(o) === id).length + data.cables.filter(c => cLayer(c) === id).length;
    const EYE = '<svg class="on" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><svg class="off" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A9.6 9.6 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4M6.2 6.7C3.6 8.5 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 004.2 4.2"/></svg>', LOCK = '<svg class="on" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg><svg class="off" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.5-2"/></svg>';
    return `<div class="pl-ptitle">Ebenen</div><div class="pl-lall"><button type="button" class="btn btn-secondary btn-sm" data-la="show">Alle zeigen</button><button type="button" class="btn btn-secondary btn-sm" data-la="hide">Alle ausblenden</button><button type="button" class="btn btn-secondary btn-sm" data-la="unlock">Alle entsperren</button><button type="button" class="btn btn-secondary btn-sm" data-la="lock">Alle sperren</button></div>` + LAYERS.map(l => { const st = data.layers[l.id] || {}; return `<div class="pl-layer"><label class="pl-eye" title="Ebene ein-/ausblenden"><input type="checkbox" data-lv="${l.id}" ${st.v === false ? '' : 'checked'}>${EYE}</label><i class="pl-ldot" style="background:${l.color}"></i><span class="pl-lname">${l.name}</span><span class="muted">${cnt(l.id)}</span><label class="pl-eye pl-lock" title="Ebene sperren"><input type="checkbox" data-ll="${l.id}" ${st.l ? 'checked' : ''}>${LOCK}</label></div>`; }).join('') +
      ((data.bg || []).length ? `<div class="pl-ptitle" style="margin-top:14px">Plan-Grundlagen</div>` + data.bg.map((b, i) => `<div class="pl-layer"><span>Grundlage ${i + 1}${b.lk ? ' (fixiert)' : ''}</span><button type="button" class="btn btn-ghost btn-sm" data-bg-pick="${b.id}">Auswählen</button></div>`).join('') : '') +
      `<div class="pl-ptitle" style="margin-top:14px">Darstellung</div><label class="pl-chk" title="Blendet die Namen der Lautsprecher und Funkgeräte aus der Beschallung im Plan aus. Die Symbole bleiben."><input type="checkbox" id="pl-acxlab" ${data.settings.acxLabels === false ? '' : 'checked'}> Beschriftungen aus der Beschallung zeigen</label><label class="pl-sty"><span>Wandfarbe</span><input type="color" id="pl-sty-wall" value="${PL.wallCol || '#9097a2'}"><button type="button" class="btn btn-ghost btn-sm" data-sty="reset">Zurücksetzen</button></label>` +
      STY_BR.map(([k, n]) => `<label class="pl-sty"><span>${n}</span><input type="range" min="50" max="160" step="5" id="pl-sty-br-${k}" value="${Math.round(((styOf().br || {})[k] || 1) * 100)}"><b>${Math.round(((styOf().br || {})[k] || 1) * 100)} %</b></label>`).join('') + `<div class="pl-hint">Heller machen, damit Schrift besser durchkommt. Gilt auch im Export.</div>` +
      `<div class="pl-hint">Ausgeblendete Ebenen erscheinen auch nicht im Plot. So bekommst du getrennte Pläne für Ton, Licht, Video oder Strom aus einer Datei.</div>`;
  }

  // Listen: Packliste, Kabel, Patch
  function counts() { const m = {}; data.objects.forEach(o => { const l = MAP[o.lib]; if (!l || l.pack === false || o.bst) return; m[o.lib] = (m[o.lib] || 0) + 1; }); return m; }
  const isEquip = l => !!l.ic || !!data.links[l.id];
  // Rack-Belegung (eingebaute Geräte) der platzierten Rack-Cases aus dem Case-Editor holen, damit 3D dieselben Geräte zeigt
  // Frontplatten des Case-Editors (versteckter Frame) holen, damit der 3D-Plan exakt dasselbe Rack zeigt
  function rackPlates(id) {
    return new Promise(res => { const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:600px;border:0;visibility:hidden'; fr.src = '/case-rack.html?export=1&id=' + encodeURIComponent(id); let n = 0;
      const iv = setInterval(() => { let X = null; try { X = fr.contentWindow.RACKX; } catch (e) { } if (X || ++n > 150) { clearInterval(iv); fr.remove(); res(X && !X.err ? X : null); } }, 100); document.body.appendChild(fr); });
  }
  const rackImg = u => new Promise(res => { if (!u) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
  async function loadRackModel(g) {
    const X = await rackPlates(g.key.slice(2)); if (!X) { console.warn('Rack-Modell nicht geladen', g.name); return false; }
    for (const q of X.slots) { q.fi = await rackImg(q.front); q.ri = await rackImg(q.rear); delete q.front; delete q.rear; }
    g.cd.rx = X; regInv(g); return true;
  }
  async function loadCaseSlots(only) {
    let ch = false;
    for (const g of groups.filter(x => x.isCase && x.cd && +x.cd.ru > 0 && (!only || x.key === only) && data.objects.some(o => o.lib === 'inv:' + x.key))) {
      try { const r = await api.get('/api/cases/' + g.key.slice(2) + '/slots'), nm = id => { const it = (itemsAll || []).find(i => i.id === id); return it ? it.name : ''; };
        g.cd.slots = (r.slots || []).map(q => ({ pos: +q.pos, u: +q.u || 1, side: q.side, type: q.type, name: q.label || nm(q.item_id) || '', color: q.color || '' })); regInv(g); ch = true; if (await loadRackModel(g)) ch = true; } catch (e) { console.warn('Case-Belegung', g.name, e); showToast('Case-Belegung von „' + g.name + '“ nicht geladen: ' + e.message, 'error'); }
    }
    if (ch && window.PL3D && PL3D.isOpen && PL3D.isOpen()) PL3D.rebuild();
  }
  async function loadItems() {
    try {
      const [items, pr, cases] = await Promise.all([api.get('/api/items'), api.get('/api/projects/' + plan.project_id), api.get('/api/cases').catch(() => [])]);
      itemsAll = items; projectItemIds = new Set((pr.items || []).map(i => i.item_id).filter(Boolean)); plan.project = pr;
      const g = {}; items.forEach(i => { const k = i.product_id ? 'p:' + i.product_id : 'i:' + i.id; (g[k] = g[k] || { key: k, name: i.name, cat: (i.category_name || '').toLowerCase(), items: [] }).items.push(i); });
      (Array.isArray(cases) ? cases : []).forEach(c => { const k = 'c:' + c.id; g[k] = { key: k, name: c.name, cat: 'cases', items: [], isCase: true, cd: { l: c.dim_l, b: c.dim_b, h: c.dim_h, ru: c.rack_u, rd: c.rack_depth, wh: c.rack_wheels, img: c.image_path || '', color: c.color || '', contents: items.filter(i => i.case_id === c.id).map(i => i.name) } }; });
      groups = Object.values(g).sort((a, b) => a.name.localeCompare(b.name, 'de'));
      await loadSymbols(); groups.forEach(x => { if (data.objects.some(o => o.lib === 'inv:' + x.key)) regInv(x); });
      loadCaseSlots();
      { let ch = 0; // Case im Inventar geändert (Name, Maße, Inhalt) → platzierte Cases im Plan nachziehen
        groups.forEach(x => { if (!x.isCase) return; const id = 'inv:' + x.key, pl = data.objects.filter(o => o.lib === id); if (!pl.length) return; const df = (data.invDefs || {})[id] || {}, ow = df.w, oh = df.h, e = MAP[id];
          pl.forEach(o => { if (e && ow != null && Math.abs(o.w - ow) < .005 && Math.abs(o.h - oh) < .005 && (Math.abs(o.w - e.w) > .004 || Math.abs(o.h - e.h) > .004)) { o.w = e.w; o.h = e.h; ch++; } });
          if (e && df.key && (df.w !== e.w || df.h !== e.h || df.name !== x.name)) { data.invDefs[id] = Object.assign({}, df, { w: e.w, h: e.h, name: x.name }); ch++; } });
        if (ch) { try { commit(); } catch (_) { } } }
      try { if (rfTag()) markDirty(); } catch (_) { } // Funk-Kennzeichnung nachtragen, damit bereits gesetzte Cases/Access Points in der Funkplanung erscheinen
      if (libMode === 'inv') buildLib(); refresh({ props: false });
    } catch (e) { }
    renderLists();
  }
  const groupBy = k => groups.find(g => g.key === k);
  function optHtml(l) {
    const kw = (l.kw || []).map(k => k.trim().toLowerCase()), cur = data.links[l.id];
    const ic = (l.ic || []).map(k => k.toLowerCase()), inCat = g => !ic.length || ic.some(k => g.cat.includes(k));
    let pool = showAll ? groups : groups.filter(g => inCat(g) || g.key === cur);
    let fb = false; if (!pool.length) { pool = groups; fb = true; }
    const sug = pool.filter(g => kw.some(k => new RegExp('(^|[^a-zäöü])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(g.name.toLowerCase()))).slice(0, 6);
    const o = g => `<option value="${esc(g.key)}" ${g.key === cur ? 'selected' : ''}>${esc(g.name)} (${g.items.length})</option>`;
    return (sug.length ? `<optgroup label="Vorschläge">${sug.map(o).join('')}</optgroup>` : '') + `<optgroup label="${showAll || !ic.length ? 'Alle Geräte' : fb ? 'Alle Geräte (nichts in passender Kategorie)' : 'Passende Kategorie'}">${pool.map(o).join('')}</optgroup>`;
  }
  // ───────── Kabelliste (Plan, Liste, Bericht) ─────────
  function cabRows() {
    const kind = Object.keys(CABLES);
    return data.cables.filter(c => !feedOf(c)).map(c => { const pk = cabPick(c), sb = CB().subOf(c); return { c, pk, sb, t: CABLES[c.type] || CABLES.dmx, need: cableLen(c), len: polyLen(cablePts(c)) }; })
      .sort((a, b) => kind.indexOf(a.c.type) - kind.indexOf(b.c.type) || a.sb.k.localeCompare(b.sb.k) || String(a.c.label || '~').localeCompare(String(b.c.label || '~'), 'de', { numeric: true }));
  }
  // Zu packen: je Steckertyp Anzahl je Lagerlänge
  function cabPack(rows) {
    const by = {}; (rows || cabRows()).filter(r => !r.c.bst).forEach(r => { const g = by[r.c.type + '/' + r.sb.k] = by[r.c.type + '/' + r.sb.k] || { t: r.t, sb: r.sb, type: r.c.type, counts: {}, n: 0, m: 0 }; r.pk.parts.forEach(p => { g.counts[p] = (g.counts[p] || 0) + 1; g.m += p; }); g.n++; });
    return Object.values(by);
  }
  const cabCounts = g => Object.keys(g.counts).map(Number).sort((a, b) => b - a).map(p => `${g.counts[p]}× ${String(p).replace('.', ',')} m`).join(', ');
  function cabListHtml() {
    const rows = cabRows(); let h = `<div class="pl-ptitle" style="margin-top:20px">Kabel</div>`;
    if (!rows.length) return h + '<div class="pl-hint">Noch keine Kabel. Werkzeug „Kabel“ (K).</div>';
    h += `<div class="pl-hint" style="margin:0 0 6px">Zu packen aus dem Lager</div>` + cabPack(rows).map(g => `<div class="pl-cl"><i style="background:${g.t.c}"></i><span style="flex:1"><b>${esc(g.sb.n)}</b><br><span class="muted">${esc(cabCounts(g))}</span></span><b>${g.n}</b></div>`).join('');
    h += `<div class="pl-hint" style="margin:12px 0 4px">Alle Kabel</div><div class="pl-cabs">` + rows.map(r => `<button type="button" class="pl-cab ${sel.has(r.c.id) ? 'on' : ''}" data-cabsel="${r.c.id}"><i style="background:${r.t.c}"></i><span class="pl-cab-n">${esc(r.c.label || 'ohne Bezeichnung')}</span><span class="pl-cab-s">${esc(r.sb.n)}</span><b>${esc(CB().fmtL(r.pk.parts))}</b><small>${fmtM(r.need)} nötig${r.c.desc ? ' · ' + esc(r.c.desc) : ''}</small></button>`).join('') + '</div>';
    h += `<div class="pl-row" style="margin:10px 0 4px"><button type="button" class="btn btn-primary btn-sm" id="pl-plan" title="Legt die gewählten Kabel, sonst alle Kabel dieser Etage, rechtwinklig um die Geräte herum und bündelt sie in gemeinsamen Gassen. Überschreibt die Wegpunkte, Rückgängig stellt sie wieder her.">${[...sel].some(id => data.cables.some(c => c.id === id)) ? 'Gewählte Kabel verlegen' : 'Alle Kabel verlegen'}</button></div><label class="pl-chk" title="Zwei Klicks zwischen zwei Geräten genügen, der Weg wird automatisch geplant. Wer eigene Punkte setzt, behält seinen Weg."><input type="checkbox" id="pl-cauto" ${data.settings.cableAuto === false ? '' : 'checked'}> Neue Kabel zwischen zwei Geräten automatisch verlegen</label>
    <label class="pl-chk" title="Anschluss am Geräterand, mehrere Kabel gleichmäßig verteilt, rechtwinklig, parallele Strecken mit festem Abstand. Nur Darstellung, deine Punkte bleiben erhalten."><input type="checkbox" id="pl-route" ${data.settings.cableRoute === false ? '' : 'checked'}> Kabel sauber führen (rechtwinklig, Abstand ${String(+(data.settings.cablePitch || .15) * 100)} cm)</label>`;
    h += `<label class="pl-res">Reserve je Kabel (%)<input class="form-input" id="pl-reserve" type="number" min="0" max="100" value="${data.settings.reserve}"></label><button type="button" class="btn btn-secondary btn-sm" id="pl-stock" style="margin-top:6px">Lagerlängen bearbeiten …</button>`;
    return h;
  }


  // ───────── Patch & Pult-Rückseite ─────────
  const DK = o => o && PL.desk && PL.desk.byLib[o.lib];
  const tgtName = o2 => o2 ? (o2.label || (MAP[o2.lib] || {}).name || '') : '';
  const deskCables = o => data.cables.filter(c => c.a === o.id || c.b === o.id).map(c => { const oid = c.a === o.id ? c.b : c.a, o2 = oid && objById(oid); return { c, o2, name: tgtName(o2) }; });
  const IN_LIB = /^(mic|micStandB|micSet|di|wlrack|keys|epiano|guitar|bass|dj|drums|perc|piano|upright|ant|multi|stagebox)$/, OUT_LIB = /^(pa|pa2|sub|sub2|array|wedge|floorM|side|column|delay|topS|topL|subCard|ampRack|rack|iem|headAmp)$/;
  const natCmp = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });
  function deskAutoPatch(o, only) {
    const key = DK(o); if (!key) return 0; o.patch = o.patch || {};
    const ports = PL.desk.portsOf(key, o), used = new Set(Object.values(o.patch).map(v => v && v.cable).filter(Boolean));
    const isFree = p => { const v = o.patch[p.id]; return !v || !(v.label || v.cable || v.to); };
    let done = 0, skipped = 0;
    deskCables(o).filter(x => !used.has(x.c.id) && (!only || x.c.id === only)).sort((a, b) => natCmp(a.name, b.name) || ((a.o2 && a.o2.x) || 0) - ((b.o2 && b.o2.x) || 0)).forEach(x => {
      let pool;
      if (x.c.type === 'strom') pool = ports.filter(p => p.k === 'iec');
      else if (x.c.type === 'netz') pool = ports.filter(p => p.k === 'rj45' && !p.x);
      else if (x.c.type === 'audio') { const lib = x.o2 && x.o2.lib; if (lib && OUT_LIB.test(lib)) pool = ports.filter(p => p.d === 'out' && !p.x && ['xlr', 'trs', 'combo'].includes(p.k)); else if (lib && IN_LIB.test(lib)) pool = ports.filter(p => p.d === 'in' && !p.x && ['xlr', 'trs', 'combo'].includes(p.k)); }
      const p = pool && pool.find(isFree); if (!p) { skipped++; return; }
      o.patch[p.id] = { label: x.name || x.c.label || '', cable: x.c.id, to: x.name, note: '' }; done++;
    });
    return { done, skipped };
  }
  // Richtung eines angeschlossenen Kabels: Lautsprecher -> Ausgang des Pults, Mikrofon/Quelle -> Eingang
  const portCols = o => { const r = {}; Object.entries(o.patch || {}).forEach(([k, v]) => { const c = v && v.cable && data.cables.find(c => c.id === v.cable); if (c && CABLES[c.type]) r[k] = CABLES[c.type].c; }); return r; };
  const cabDir = x => { const lib = x.o2 && x.o2.lib; return x.c.type !== 'audio' || !lib ? '' : OUT_LIB.test(lib) ? 'Ausgang' : IN_LIB.test(lib) ? 'Eingang' : ''; };
  function patchDialog(o) {
    const key = DK(o); if (!key) return; const D = PL.desk.defOf(key, o);
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Patch: ${esc(o.label || D.name)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="modal-body pd-body"></div>`);
    m.firstElementChild.style.cssText = 'max-width:1120px;width:96vw';
    const body = m.querySelector('.pd-body'); let cur = null, msg = '';
    const draw = () => {
      o.patch = o.patch || {}; const ports = PL.desk.portsOf(key, o), cabs = deskCables(o);
      const rows = ports.filter(p => { const v = o.patch[p.id]; return v && (v.label || v.cable || v.to || v.note); });
      const cp = cur && ports.find(p => p.id === cur), v = (cp && o.patch[cp.id]) || {};
      body.innerHTML = `<div class="pd-bar"><button class="btn btn-primary btn-sm" id="pd-auto">Aus dem Plan befüllen</button><button class="btn btn-secondary btn-sm" id="pd-add">Anschluss hinzufügen</button><button class="btn btn-ghost btn-sm" id="pd-clear">Patch leeren</button><button class="btn btn-secondary btn-sm" id="pd-exp" style="margin-left:auto">Export: nur dieses Pult (PDF)</button><span class="pl-hint" id="pd-msg">${esc(msg || (cabs.length ? cabs.length + ' Kabel am Pult im Plan.' : 'Verbinde im Plan Kabel mit dem Pult, dann kann der Patch automatisch befüllt werden.'))}</span></div>
        ${cabs.length ? `<div class="pd-cabs">${cabs.map(x => { const pp = ports.find(p => o.patch[p.id] && o.patch[p.id].cable === x.c.id), dr = cabDir(x); return `<span class="pd-cab ${pp ? 'ok' : ''}" data-dc="${x.c.id}" title="Auf einen Anschluss ziehen"><span class="pd-grip" aria-hidden="true">⠿</span>${esc((x.c.label || 'Kabel') + (x.name ? ' ← ' + x.name : ''))}${dr ? ' · ' + dr : ''} ${pp ? '→ ' + esc(pp.l) : `<button type="button" class="btn btn-ghost btn-sm" data-assign="${x.c.id}">zuordnen</button>`}</span>`; }).join('')}</div>` : ''}
        <div class="pd-wrap">${PL.desk.panelSvg(key, o, portCols(o))}</div><div class="pl-hint">Rückseite nach Datenblatt, Anschlüsse bitte kurz prüfen. Kabel oben auf einen Anschluss ziehen (passende leuchten grün), belegte Anschlüsse lassen sich verschieben oder tauschen, Anklicken öffnet die Details. Grün mit Ring = belegt (Punkt in Kabelfarbe), blau = Eingang, orange = Ausgang.</div>
        ${cp ? `<div class="pd-ed"><b>${esc(D.name)} · ${esc(cp.l)} <span class="muted">(${esc(PL.desk.KL[cp.k] || cp.k)}${cp.d === 'in' ? ', Eingang' : cp.d === 'out' ? ', Ausgang' : ''})</span></b>
          <div class="pl-2"><label>Bezeichnung<input class="form-input" id="pd-l" value="${esc(v.label || '')}" maxlength="40" placeholder="z. B. Kick, Main L"></label><label>Kabel aus dem Plan<select class="form-input" id="pd-c"><option value="">– keins –</option>${cabs.map(x => `<option value="${x.c.id}" ${v.cable === x.c.id ? 'selected' : ''}>${esc((x.c.label || 'Kabel') + (x.name ? ' → ' + x.name : ''))}</option>`).join('')}</select></label></div>
          <div class="pl-2"><label>Ziel / Quelle<input class="form-input" id="pd-t" value="${esc(v.to || '')}" maxlength="60" placeholder="z. B. Stagebox, FOH-Rack"></label><label>Notiz<input class="form-input" id="pd-n" value="${esc(v.note || '')}" maxlength="80"></label></div>
          <div class="pd-act"><button class="btn btn-primary btn-sm" id="pd-save">Übernehmen</button><button class="btn btn-secondary btn-sm" id="pd-free">Leeren</button><button class="btn btn-ghost btn-sm" id="pd-del">Anschluss entfernen</button></div></div>` : ''}
        ${rows.length ? `<table class="pl-patch pd-tab"><thead><tr><th>Anschluss</th><th>Bezeichnung</th><th>Kabel</th><th>Ziel</th><th>Notiz</th></tr></thead><tbody>${rows.map(p => { const x = o.patch[p.id], c = x.cable && data.cables.find(c => c.id === x.cable); return `<tr data-pr="${esc(p.id)}"><td>${esc((p.s ? p.s + ' ' : '') + p.l)}</td><td>${esc(x.label || '')}</td><td>${esc(c ? (c.label || 'Kabel') + ' · ' + CB().subOf(c).n : '')}</td><td>${esc(x.to || '')}</td><td>${esc(x.note || '')}</td></tr>`; }).join('')}</tbody></table>` : ''}`;
      msg = '';
    };
    const val = id => (body.querySelector(id) || {}).value || '';
    body.addEventListener('click', e => {
      const as = e.target.closest('[data-assign]'); if (as) { const r = deskAutoPatch(o, as.dataset.assign); commit(); msg = r.done ? 'Zugeordnet.' : 'Kein passender freier Anschluss.'; draw(); return; }
      const pt = e.target.closest('[data-port]'); if (pt) { cur = pt.dataset.port; draw(); return; }
      const tr = e.target.closest('[data-pr]'); if (tr) { cur = tr.dataset.pr; draw(); return; }
      const id = e.target.id; if (!id) return;
      if (id === 'pd-auto') { const r = deskAutoPatch(o); commit(); msg = r.done ? r.done + ' Anschlüsse befüllt' + (r.skipped ? ', ' + r.skipped + ' Kabel ohne passenden freien Anschluss.' : '.') : 'Nichts befüllt. Kabel müssen am Pult und am Gerät angeschlossen sein.'; draw(); }
      else if (id === 'pd-exp') exportDesk(o, e.target);
      else if (id === 'pd-clear') { o.patch = {}; commit(); cur = null; draw(); }
      else if (id === 'pd-save') { o.patch[cur] = { label: val('#pd-l').trim(), cable: val('#pd-c'), to: val('#pd-t').trim(), note: val('#pd-n').trim() }; commit(); cur = null; draw(); }
      else if (id === 'pd-free') { delete o.patch[cur]; commit(); cur = null; draw(); }
      else if (id === 'pd-del') { o.phide = (o.phide || []).concat(cur); o.pextra = (o.pextra || []).filter(p => p.id !== cur); delete o.patch[cur]; commit(); cur = null; draw(); }
      else if (id === 'pd-add') (async () => {
        const nm = await askPrompt('Bezeichnung des neuen Anschlusses', 'Zusatz'); if (!nm) return; const kd = ((await askPrompt('Typ: xlr, trs, rca, rj45, usb', 'xlr')) || 'xlr').toLowerCase(), dir = ((await askPrompt('Richtung: in, out, io', 'in')) || 'in').toLowerCase();
        o.pextra = (o.pextra || []).concat({ id: 'x' + uid(), l: nm.slice(0, 20), k: ['xlr', 'trs', 'rca', 'rj45', 'usb'].includes(kd) ? kd : 'xlr', d: ['in', 'out', 'io'].includes(dir) ? dir : 'in', x: 0 }); commit(); draw();
      })();
    });
    // Drag-and-drop: Kabel-Chip oder belegten Anschluss auf einen Anschluss ziehen
    const fitsPort = (x, p) => { const t = x.c.type, ok = ['xlr', 'trs', 'combo'].includes(p.k); if (t === 'strom') return p.k === 'iec'; if (t === 'netz') return p.k === 'rj45'; if (t === 'audio') { const lib = x.o2 && x.o2.lib; return ok && (!lib || (OUT_LIB.test(lib) ? p.d === 'out' || p.d === 'io' : IN_LIB.test(lib) ? p.d === 'in' || p.d === 'io' : true)); } return true; };
    const hasData = v => v && (v.label || v.cable || v.to || v.note);
    let dd = null, swallow = false;
    const cabOf = id => deskCables(o).find(y => y.c.id === id);
    const endDrag = () => { if (!dd) return; dd.ghost && dd.ghost.remove(); body.querySelectorAll('.pd-port.fit,.pd-port.hot,.pd-port.nofit').forEach(g => g.classList.remove('fit', 'hot', 'nofit')); document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('pointercancel', onCancel); dd = null; };
    const portAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('[data-port]') : null; };
    const onMove = e => {
      if (!dd) return;
      if (!dd.on) { if (Math.hypot(e.clientX - dd.x0, e.clientY - dd.y0) < 5) return; dd.on = true; const x = dd.cable && cabOf(dd.cable), ports = PL.desk.portsOf(key, o);
        dd.ghost = document.createElement('div'); dd.ghost.className = 'pd-ghost'; dd.ghost.textContent = dd.label; document.body.appendChild(dd.ghost);
        body.querySelectorAll('[data-port]').forEach(g => { const p = ports.find(q => q.id === g.dataset.port); g.classList.toggle('fit', !!p && (x ? fitsPort(x, p) : true) && g.dataset.port !== dd.from); g.classList.toggle('nofit', !p || (x ? !fitsPort(x, p) : false)); }); }
      dd.ghost.style.left = e.clientX + 12 + 'px'; dd.ghost.style.top = e.clientY + 12 + 'px';
      const g = portAt(e.clientX, e.clientY); body.querySelectorAll('.pd-port.hot').forEach(h => h !== g && h.classList.remove('hot')); if (g) g.classList.add('hot');
    };
    const onCancel = () => endDrag();
    const onUp = e => {
      if (!dd) return; const d = dd, g = d.on && portAt(e.clientX, e.clientY); const moved = d.on; endDrag(); if (moved) swallow = true; setTimeout(() => { swallow = false; }, 0); if (!g) return;
      const pid = g.dataset.port; o.patch = o.patch || {};
      if (d.from) { if (d.from === pid) return; const a = o.patch[d.from], t = o.patch[pid]; o.patch[pid] = a; if (hasData(t)) o.patch[d.from] = t; else delete o.patch[d.from]; msg = hasData(t) ? 'Anschlüsse getauscht.' : 'Verschoben.'; }
      else { const x = cabOf(d.cable); if (!x) return; const ports = PL.desk.portsOf(key, o), p = ports.find(q => q.id === pid);
        Object.keys(o.patch).forEach(k => { const v = o.patch[k]; if (v && v.cable === x.c.id) { v.cable = ''; if (!hasData(v)) delete o.patch[k]; } });
        const prev = o.patch[pid] || {}, repl = prev.cable && prev.cable !== x.c.id ? cabOf(prev.cable) : null;
        o.patch[pid] = { label: prev.label || x.name || x.c.label || '', cable: x.c.id, to: prev.to || x.name, note: prev.note || '' };
        msg = (repl ? 'Zugeordnet, vorheriges Kabel „' + (repl.c.label || 'Kabel') + '“ ist wieder frei.' : 'Zugeordnet.') + (p && !fitsPort(x, p) ? ' Achtung: Typ oder Richtung passt nicht zum Anschluss.' : ''); }
      commit(); cur = null; draw();
    };
    body.addEventListener('pointerdown', e => {
      if (e.button !== 0) return; const ch = e.target.closest('[data-dc]'), pt = e.target.closest('[data-port]');
      if (ch && !e.target.closest('button')) dd = { cable: ch.dataset.dc, label: ch.textContent.replace('⠿', '').trim(), x0: e.clientX, y0: e.clientY };
      else if (pt && hasData((o.patch || {})[pt.dataset.port])) { const v = o.patch[pt.dataset.port]; dd = { from: pt.dataset.port, cable: v.cable || '', label: v.label || v.to || pt.dataset.port, x0: e.clientX, y0: e.clientY }; }
      else return;
      document.addEventListener('pointermove', onMove); document.addEventListener('pointerup', onUp); document.addEventListener('pointercancel', onCancel);
    });
    body.addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
    body.addEventListener('change', e => { if (e.target.id !== 'pd-c') return; const x = deskCables(o).find(y => y.c.id === e.target.value); if (x) { if (!body.querySelector('#pd-l').value) body.querySelector('#pd-l').value = x.name || x.c.label || ''; if (!body.querySelector('#pd-t').value) body.querySelector('#pd-t').value = x.name; } });
    draw();
  }

  // ───────── Bereiche vereinen (Flächen gleicher Art zu einer Fläche) ─────────
  const areaSel = () => [...sel].map(objById).filter(o => o && MAP[o.lib] && MAP[o.lib].area && !MAP[o.lib].text);
  function mergeAreas() {
    const os = areaSel(); if (os.length < 2) return showToast('Mindestens zwei Flächen auswählen.', 'info');
    if (new Set(os.map(o => o.lib)).size > 1) return showToast('Nur Flächen der gleichen Art lassen sich vereinen (z. B. zwei Sperrbereiche).', 'info');
    if (!window.polygonClipping) return showToast('Bibliothek zum Vereinen fehlt.', 'error');
    const ring = o => { const loc = o.poly || [[-o.w / 2, -o.h / 2], [o.w / 2, -o.h / 2], [o.w / 2, o.h / 2], [-o.w / 2, o.h / 2]], a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a); return loc.map(q => [o.x + q[0] * c - q[1] * sn, o.y + q[0] * sn + q[1] * c]); };
    let res; try { res = polygonClipping.union(...os.map(o => [ring(o)])); } catch (e) { return showToast('Vereinen fehlgeschlagen.', 'error'); }
    const base = os[0], keep = os.map(o => o.id), news = [];
    // Fluchtweg-Pfeile der Ausgangsflächen bleiben unverändert (Weltkoordinaten)
    const arrows = []; if (base.lib === 'escape') os.forEach(o => { const a = rad(o.r || 0), c = Math.cos(a), sn = Math.sin(a), tw = (x, y) => [o.x + x * c - y * sn, o.y + x * sn + y * c];
      if (o.arr) o.arr.forEach(([x, y, g, k]) => { const w = tw(x, y); arrows.push([w[0], w[1], g + (o.r || 0), k]); });
      else if (!o.poly) { const v = o.w >= o.h, len = v ? o.w : o.h, n = Math.max(1, Math.floor(len / 1.1)), k = Math.min(.25, (v ? o.h : o.w) * .28); for (let i = 0; i < n; i++) { const cc = -len / 2 + (i + .5) * len / n, w = tw(v ? cc : 0, v ? 0 : cc); arrows.push([w[0], w[1], (o.r || 0) + (v ? 0 : 90), k]); } } });
    const pip = (pt, ring) => { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const A = ring[i], B = ring[j]; if ((A[1] > pt[1]) !== (B[1] > pt[1]) && pt[0] < (B[0] - A[0]) * (pt[1] - A[1]) / (B[1] - A[1]) + A[0]) ins = !ins; } return ins; };
    res.forEach(poly => { const r0 = poly[0].slice(0, -1); if (r0.length < 3) return; const xs = r0.map(q => q[0]), ys = r0.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const n = Object.assign(JSON.parse(JSON.stringify(base)), { id: uid(), x: cx, y: cy, r: 0, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), poly: r0.map(q => [q[0] - cx, q[1] - cy]) }); delete n.grp; delete n.arr; if (arrows.length) n.arr = arrows.filter(q => pip(q, r0)).map(q => [r2(q[0] - cx), r2(q[1] - cy), q[2], q[3]]); news.push(n); });
    if (!news.length) return;
    data.objects = data.objects.filter(o => !keep.includes(o.id)).concat(news); sel = new Set(news.map(o => o.id)); commit(); refresh();
    showToast(os.length + ' Flächen zu ' + (news.length > 1 ? news.length + ' getrennten Flächen' : 'einer Fläche') + ' vereint.', 'success');
  }

  // ───────── Objekt ersetzen: Typ tauschen, Position/Drehung/Beschriftung/Beschreibung/Kabel/Patch bleiben (gleiche ID) ─────────
  const canSwap = l => !!l && !(l.port || l.tw || l.cp || l.seat || l.text || l.wi === true || l.area || l.gen);
  // Dropdown „Inventar-Gerät“: ein aus der Bibliothek gesetztes Symbol lässt sich später einem echten Gerät aus dem Inventar zuweisen (oder ein anderes wählen).
  function invSelectHtml(o, l) {
    const by = {}; groups.forEach(g => { (by[g.cat || 'Sonstiges'] = by[g.cat || 'Sonstiges'] || []).push(g); });
    const cats = Object.keys(by).sort((a, b) => a.localeCompare(b));
    return `<label title="Weist dem Symbol ein echtes Gerät aus dem Inventar zu. Position, Drehung, Beschriftung und Kabel bleiben.">Inventar-Gerät<select class="form-input" id="pr-invset"><option value="">${l.inv ? '— anderes Gerät wählen —' : '— aus dem Inventar zuweisen —'}</option>${cats.map(c => `<optgroup label="${esc(c)}">${by[c].sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${esc(g.key)}" ${l.inv === g.key ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  }
  const swappable = () => [...sel].map(objById).filter(o => o && canSwap(MAP[o.lib]));
  function replaceDialog() {
    const os = swappable(); if (!os.length) return showToast('Dieses Objekt lässt sich nicht ersetzen (Truss, Wand, Bestuhlung, Fläche).', 'info');
    const cur = MAP[os[0].lib], same = os.every(o => o.lib === os[0].lib);
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${os.length > 1 ? os.length + ' Objekte ersetzen' : 'Ersetzen: ' + esc(cur.name)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-body"><div class="pl-hint" style="margin-bottom:8px">Position, Drehung, Beschriftung, Beschreibung, Kabel und Patch bleiben erhalten. Nur das Gerät wird getauscht.</div><input class="form-input" id="rp-q" placeholder="Suchen …" autocomplete="off"><div class="pl-rp" id="rp-l"></div></div>`);
    const list = m.querySelector('#rp-l'), q = m.querySelector('#rp-q');
    const draw = () => {
      const t = q.value.trim().toLowerCase(), items = LIB.filter(l => canSwap(l) && !l.siteHid && (!t || (l.name + ' ' + l.cat + ' ' + (l.kw || []).join(' ')).toLowerCase().includes(t)));
      items.sort((a, b) => (a.cat === cur.cat ? 0 : 1) - (b.cat === cur.cat ? 0 : 1) || a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
      let last = null; list.innerHTML = items.slice(0, 200).map(l => (l.cat !== last ? (last = l.cat, `<div class="pl-rp-h">${esc(l.cat)}</div>`) : '') + `<button type="button" class="pl-rp-i ${same && l.id === cur.id ? 'cur' : ''}" data-rp="${esc(l.id)}">${thumb(l)}<span>${esc(l.name)}</span></button>`).join('') || '<div class="pl-hint">Nichts gefunden.</div>';
    };
    q.oninput = draw; draw(); setTimeout(() => q.focus(), 30);
    list.onclick = e => { const b = e.target.closest('[data-rp]'); if (!b) return; close(); doReplace(os, b.dataset.rp); };
  }
  function doReplace(os, libId) {
    const l = MAP[libId]; if (!canSwap(l)) return;
    if (l.inv) { if (!data.links[libId] && !l.isCase) data.links[libId] = l.inv; const g = groups.find(x => x.key === l.inv); data.invDefs = data.invDefs || {}; data.invDefs[libId] = { key: l.inv, name: l.name, cat: g ? g.cat : '', base: l.base, w: l.w, h: l.h, svg: l.svgObj || undefined }; }
    let n = 0;
    os.forEach(o => { if (o.lib === libId) return; o.lib = libId; o.w = l.w; o.h = l.h; if (l.dmx) o.ch = o.ch || l.ch || 1; else { delete o.ch; delete o.uni; delete o.addr; } n++; });
    if (!n) return; commit(); refresh(); showToast(n + (n > 1 ? ' Objekte' : ' Objekt') + ' ersetzt. Kabel und Beschriftung sind erhalten.', 'success');
  }
  $('#pl-panel').addEventListener('click', e => { const a = e.target.closest('.pl-swap[data-act], .pl-alb[data-act], [data-act="replace"], [data-act="merge"]'); if (a) runAct(a.dataset.act); // .pl-alb: Ausrichten-Knöpfe im Eigenschaften-Panel (fehlten, deshalb passierte dort nichts)
    const la = e.target.closest('[data-la]'); if (la) { const k = la.dataset.la; LAYERS.forEach(l => { const st = data.layers[l.id] = data.layers[l.id] || {}; if (k === 'show') st.v = true; else if (k === 'hide') st.v = false; else if (k === 'lock') st.l = true; else st.l = false; }); if (k === 'hide' || k === 'lock') sel.clear(); markDirty(); render(); renderPanel(); if (window.PL3D && PL3D.isOpen()) PL3D.rebuild(); return; }
  });
  function stockDialog() {
    const subs = Object.entries(CB().KINDS).flatMap(([t, l]) => l.map(([k, n]) => ({ t, k, n })));
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Lagerlängen der Kabel</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-body"><div class="pl-hint" style="margin-bottom:8px">Längen in Meter, durch Komma getrennt. Aus diesen Längen wird je Kabel die kürzeste passende empfohlen.</div>${subs.map(x => `<label style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><i style="width:10px;height:10px;border-radius:50%;background:${CABLES[x.t].c};flex:none"></i><span style="flex:0 0 190px;font-size:13px">${esc(x.n)}</span><input class="form-input" data-sk="${x.k}" value="${CB().stockOf(x.k, data.settings).join(', ')}"></label>`).join('')}</div>
      <div class="modal-footer"><button class="btn btn-ghost" id="sk-reset">Standard</button><button class="btn btn-primary" id="sk-ok">Speichern</button></div>`);
    m.querySelector('#sk-ok').onclick = () => { const st = {}; m.querySelectorAll('[data-sk]').forEach(i => { const v = i.value.split(/[;,\s]+/).map(x => parseFloat(x.replace(',', '.'))).filter(x => x > 0); if (v.length) st[i.dataset.sk] = [...new Set(v)].sort((a, b) => a - b); }); data.settings.stock = st; markDirty(); close(); render(); refresh(); };
    m.querySelector('#sk-reset').onclick = () => { delete data.settings.stock; markDirty(); close(); render(); refresh(); };
  }
  // Last je Aufhängung: nur wo sie sich statisch bestimmen lässt, sonst ausdrücklich keine Zahl (planner-load.js)
  function loadHtml() {
    const R = PLLOAD.analyse(data.objects, MAP, zOf, o => o.fl || data.floors[0].id), kg = n => Math.round(n) + ' kg', warn = t => `<div class="notice notice-warning" style="margin:6px 0;font-size:13px">${t}</div>`;
    let h = '<div class="pl-ptitle" style="margin-top:14px">Last je Aufhängung</div>';
    R.groups.forEach((g, k) => {
      h += `<div class="pl-cl"><b style="flex:1">Strecke ${k + 1}${g.length ? ', ' + fmtM(g.length) : ''}</b><span>${kg(g.total)}</span></div>`;
      if (g.status === 'none') h += '<div class="pl-hint">Keine Kettenzüge an dieser Strecke.</div>';
      else if (g.status === 'shape') h += warn(`${g.hoists.length} Aufhängungen an einer Strecke mit Ecken oder Bögen. Die Verteilung lässt sich hier nicht berechnen, einzelne Punkte können deutlich mehr als den Durchschnitt tragen. Bitte statisch prüfen lassen.`);
      else if (g.status === 'many') h += warn(`${g.hoists.length} Aufhängungen: Die Verteilung hängt von Steifigkeit und Höhe der Punkte ab und lässt sich hier nicht berechnen. Einzelne Punkte können deutlich mehr als den Durchschnitt tragen. Bitte statisch prüfen lassen.`);
      g.points.forEach((p, n) => { h += `<div class="pl-cl"><span style="flex:1">${esc(p.name)} bei ${fmtM(p.at)}</span><b ${p.over ? 'style="color:var(--red-text)"' : p.tight ? 'style="color:var(--orange-text, #b86e00)"' : ''}>${kg(p.kg)}${p.cap ? ' von ' + p.cap + ' kg' : ''}</b></div>`; });
      if (g.points.some(p => p.over)) h += warn('Überlastet: Mindestens eine Aufhängung trägt mehr als zugelassen.');
      if (g.status === 'lift') h += warn('Eine Seite hebt ab: Der Schwerpunkt liegt außerhalb der beiden Aufhängungen.');
      if (g.status === 'tilt') h += warn('Kippt: Eine einzelne Aufhängung sitzt nicht im Schwerpunkt.');
      if (g.noKg || g.noTrussKg) h += warn(`${[g.noKg ? (g.noKg === 1 ? '1 Gerät hat' : g.noKg + ' Geräte haben') + ' kein Gewicht' : '', g.noTrussKg ? 'eine Traverse hat kein Gewicht' : ''].filter(Boolean).join(', ')}. Die echte Last ist höher.`);
    });
    if (R.loose) h += warn(`${R.loose === 1 ? '1 Lampe liegt' : R.loose + ' Lampen liegen'} auf einer Traverse, ist aber nicht daran befestigt und deshalb nicht mitgerechnet.`);
    if (R.looseHoists) h += warn(`${R.looseHoists === 1 ? '1 Aufhängung hängt' : R.looseHoists + ' Aufhängungen hängen'} an keiner Traverse und ist nicht berücksichtigt.`);
    return h + '<div class="pl-hint">Grobe Abschätzung für ruhende Last, gerade Strecke und höchstens zwei Aufhängungen. Ohne Kabel, Klemmen, Eigengewicht der Kettenzüge, Bewegung und Wind. Tragfähigkeit der Traverse wird nicht geprüft. Ersetzt keine Statik.</div>';
  }
  function listsHtml() {
    const c = counts(); const all = Object.keys(c).map(id => MAP[id]), rows = all.filter(isEquip).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
    let h = '<button type="button" class="btn btn-ghost btn-sm" id="pl-listsback" style="margin-bottom:8px">← Zurück</button>';
    const tp = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].tw);
    if (tp.length) {
      const by = {}; let len = 0, kg = 0, fx = 0;
      tp.forEach(o => { const l = MAP[o.lib]; by[l.name] = (by[l.name] || 0) + 1; kg += l.kg || 0; if (l.cp && l.cp.length === 2) len += l.w; });
      data.objects.forEach(o => { const l = MAP[o.lib]; if (l && !l.tw && l.kg && l.layer === 'licht') fx += l.kg; });
      h += `<div class="pl-ptitle">Traversen-Stückliste</div>` + Object.entries(by).sort().map(([n, k]) => `<div class="pl-cl"><b style="min-width:34px">${k}×</b><span style="flex:1">${esc(n)}</span></div>`).join('') +
        `<div class="pl-cl"><span style="flex:1">Gerade Länge gesamt</span><b>${fmtM(len)}</b></div><div class="pl-cl"><span style="flex:1">Gewicht Traversen (ca.)</span><b>${Math.round(kg)} kg</b></div><div class="pl-cl"><span style="flex:1">Gewicht Geräte (ca.)</span><b>${Math.round(fx)} kg</b></div>` +
loadHtml();
    }
    h += `<div class="pl-ptitle" ${tp.length ? 'style="margin-top:20px"' : ''}>Packliste aus dem Plan</div>`;
    if (rows.length) h += `<label class="pl-chk pl-all"><input type="checkbox" id="pl-showall" ${showAll ? 'checked' : ''}> Bei der Geräte-Auswahl alle Kategorien zeigen</label>`;
    if (!rows.length) h += '<div class="pl-hint">Noch keine Geräte im Plan. Alles, was du platzierst, erscheint hier automatisch.</div>';
    else {
      h += rows.map(l => {
        const n = c[l.id], g = groupBy(data.links[l.id]);
        let st = '';
        if (g) { const have = g.items.filter(i => projectItemIds.has(i.id)).length, free = g.items.filter(i => !projectItemIds.has(i.id) && !i.checked_out_by).length, need = Math.max(0, n - have); st = need === 0 ? `<span class="pl-ok">${have} im Projekt</span>` : free >= need ? `<span class="pl-ok">${need} hinzufügen · ${free} frei</span>` : `<span class="pl-bad">${need} nötig · nur ${free} frei</span>`; }
        return `<div class="pl-pk"><div class="pl-pk-h"><span class="pl-n">${n}×</span><span class="pl-pk-name">${esc(l.name)}</span></div><select class="form-input" data-link="${l.id}"><option value="">– kein Gerät verknüpft –</option>${optHtml(l)}</select>${st ? `<div class="pl-pk-s">${st}</div>` : ''}</div>`;
      }).join('');
      const tr = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].trussLen).reduce((s, o) => s + MAP[o.lib].trussLen, 0);
      if (tr) h += `<div class="pl-hint" style="margin-top:8px">Traversen gesamt: <b>${fmtM(tr)}</b> (gerade Stücke)</div>`;
      h += `<button class="btn btn-primary btn-sm" id="pl-addpack" style="margin-top:10px;width:100%">Verknüpfte Geräte ins Projekt übernehmen</button>`;
    }
    const ac = accSum(); if (ac.length) h += `<div class="pl-ptitle" style="margin-top:20px">Zubehör</div>` + ac.map(x => `<div class="pl-cl"><b style="min-width:34px">${x.q}×</b><span style="flex:1">${esc(x.n)}</span></div>`).join('');
    const dn = data.objects.filter(o => o.desc && MAP[o.lib]);
    if (dn.length) h += `<div class="pl-ptitle" style="margin-top:20px">Hinweise zu Objekten</div>` + dn.map(o => `<div class="pl-cl"><b style="min-width:0">${esc(o.label || MAP[o.lib].name)}</b><span style="flex:1" class="muted">${esc(o.desc)}</span></div>`).join('');
    const misc = all.filter(l => !isEquip(l)).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
    if (misc.length) h += `<div class="pl-ptitle" style="margin-top:20px">Sonstiges zum Bestellen</div>` + misc.map(l => `<div class="pl-cl"><b style="min-width:34px">${c[l.id]}×</b><span style="flex:1">${esc(l.name)}</span><span class="muted">${esc(l.cat)}</span></div>`).join('');
    // Kabel
    h += cabListHtml();
    { const fx = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].dmx && !o.noaddr); if (fx.length) h += `<div class="pl-ptitle" style="margin-top:20px">Licht</div><div class="pl-hint" style="margin:0 0 8px">${fx.length} Leuchten, ${fx.filter(o => o.uni && o.addr).length} mit Adresse. Patch, Adressen und Export im Licht-Modul.</div><div class="pl-row"><button class="btn btn-primary btn-sm" data-act="openlight">Licht-Modul öffnen</button></div>`; }
    h += sheetsBlock();
    return h;
  }
  async function addToProject() {
    const c = counts(), add = [], short = [];
    Object.keys(c).forEach(libId => {
      const g = groupBy(data.links[libId]); if (!g) return;
      const have = g.items.filter(i => projectItemIds.has(i.id)).length, need = Math.max(0, c[libId] - have);
      const free = g.items.filter(i => !projectItemIds.has(i.id)).sort((a, b) => (a.checked_out_by ? 1 : 0) - (b.checked_out_by ? 1 : 0)).slice(0, need);
      free.forEach(i => add.push({ item_id: i.id })); if (free.length < need) short.push(`${g.name} (${need - free.length} fehlen)`);
    });
    if (!add.length) return showToast(short.length ? 'Nichts hinzugefügt – ' + short.join(', ') : 'Alles Verknüpfte ist schon im Projekt.', short.length ? 'warning' : 'info', 5000);
    const pr = plan.project || {}, more = await pickCompanions(plan.project_id, add); if (!more) return; add.push(...more);
    if (!await confirmBooking(add, pr.start_date, pr.end_date, { project_id: plan.project_id })) return;
    try {
      const r = await api.post(`/api/projects/${plan.project_id}/items/bulk`, { items: add });
      add.forEach(a => projectItemIds.add(a.item_id));
      showToast(`${r.added} ins Projekt übernommen${short.length ? ' · fehlt: ' + short.join(', ') : ''}${r.skipped.length ? ' · übersprungen: ' + r.skipped.join(', ') : ''}`, short.length || r.skipped.length ? 'warning' : 'success', 6000);
      renderLists();
    } catch (e) { showToast(e.message, 'error'); }
  }

  // ───────── Plot ─────────
  const PAPER = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841] };
  const SCALES = [20, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 5000];
  const VNAME = { top: 'Draufsicht', front: 'Vorderansicht', side: 'Seitenansicht' };
  // Export mit frei wählbaren Ebenen: Sichtbarkeit nur für die Dauer der Ausgabe umstellen
  function withLayers(ids, fn) {
    if (!ids) return fn(); const lay = data.layers;
    data.layers = Object.fromEntries(LAYERS.map(L => [L.id, Object.assign({}, lay[L.id] || {}, { v: ids.includes(L.id) })]));
    try { return fn(); } finally { data.layers = lay; }
  }
  // Kleine Legende mit Stückliste für den Plan (Symbol, Name, Anzahl). Passt sich der Höhe an, nutzt bei Bedarf mehrere Spalten.
  function legendColumn(totalW, availH, size) {
    const c = {}; data.objects.forEach(ob => { if (onFl(ob) && MAP[ob.lib] && visible(layerOf(ob))) c[ob.lib] = (c[ob.lib] || 0) + 1; });
    const rows = Object.keys(c).map(id => MAP[id]).filter(l => l && !l.text).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
    if (!rows.length) return null;
    const rh = 7, colW = 52, head = 9, kg = rows.reduce((t, l) => t + (l.kg || 0) * c[l.id], 0), foot = kg ? 8 : 0, maxW = totalW * (size === 'm' ? .15 : size === 'xs' ? .07 : .10), cap = size === 'm' ? .55 : size === 'xs' ? .30 : .42;
    // Spaltenzahl mit der größten Schrift, die in Breite (Anteil am Blatt) und Höhe (Zeichenfläche) passt
    let best = null; for (let cols = 1; cols <= 4; cols++) { const h = head + Math.ceil(rows.length / cols) * rh + foot, fit = Math.min(cap, maxW / (cols * colW), availH / h); if (!best || fit > best.fit + .005) best = { cols, fit, h }; }
    const { cols, fit, h } = best, w = cols * colW * fit;
    const cell = (l, i) => {
      const cx = (i % cols) * colW, cy = head + Math.floor(i / cols) * rh, k = Math.min(5.5 / l.w, 5.5 / l.h);
      return `<g transform="translate(${cx + 3.2} ${cy + 3.2})"><g transform="scale(${k})">${l.draw(l.w, l.h)}</g></g><text x="${cx + 8} " y="${cy + 3.6}" font-size="2.7" fill="#111" font-weight="600">${esc(l.name.length > 24 ? l.name.slice(0, 23) + '…' : l.name)}</text><text x="${cx + 8}" y="${cy + 6.2}" font-size="2.2" fill="#666">${c[l.id]}×${l.kg ? ' · ca. ' + l.kg + ' kg' : ''}</text>`;
    };
    const frame = `<rect x="0" y="0" width="${cols * colW}" height="${h}" fill="#fff" stroke="#111" stroke-width=".3"/>`;
    const wt = kg ? `<text x="3" y="${head + Math.ceil(rows.length / cols) * rh + 5}" font-size="2.2" fill="#666">Richtwerte, gesamt ca. ${Math.round(kg)} kg</text>` : '';
    return { w, h: h * fit, svg: `<g transform="scale(${fit})">${frame}<text x="3" y="6" font-size="3.6" font-weight="700" fill="#111">Legende &amp; Stückliste</text>${rows.map(cell).join('')}${wt}</g>` };
  }
  function plotSvg(o) {
    const fl = data.floor; if (!isTruss() && o.floor && data.floors.some(f => f.id === o.floor)) data.floor = o.floor;
    const oo = Object.assign({}, o); oo.sub = [isTruss() ? VNAME[o.view || 'top'] : (data.floors.length > 1 ? (data.floors.find(f => f.id === data.floor) || {}).name : ''), o.sub2].filter(Boolean).join(' · ');
    window._plot = true; window._cabOnly = o.cabOnly || (o.cabOff ? '\u0000' : null); try { return withLayers(o.layers, () => plotSvgInner(oo)); } finally { window._plot = false; window._cabOnly = null; data.floor = fl; }
  }
  // ── CAD-Blatt: Rahmen mit Planfeldern, Schriftfeld nach DIN EN ISO 7200 (vereinfacht) ──
  const fmtD = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
  const userName = () => { const u = getCurrentUser() || {}; return u.display_name || u.name || u.username || ''; };
  function sheetFrame(pw, ph) {
    const fr = 5, m = 10, nx = Math.max(2, Math.round((pw - 2 * fr) / 50)), ny = Math.max(2, Math.round((ph - 2 * fr) / 50)), dx = (pw - 2 * fr) / nx, dy = (ph - 2 * fr) / ny;
    let s = `<rect x="${fr}" y="${fr}" width="${pw - 2 * fr}" height="${ph - 2 * fr}" fill="none" stroke="#111" stroke-width=".18"/><rect x="${m}" y="${m}" width="${pw - 2 * m}" height="${ph - 2 * m}" fill="none" stroke="#111" stroke-width=".5"/>`;
    for (let i = 0; i < nx; i++) { const x = fr + i * dx; if (i) s += `<line x1="${x}" y1="${fr}" x2="${x}" y2="${m}" stroke="#111" stroke-width=".18"/><line x1="${x}" y1="${ph - m}" x2="${x}" y2="${ph - fr}" stroke="#111" stroke-width=".18"/>`; s += `<text x="${x + dx / 2}" y="${fr + 3.6}" font-size="2.6" text-anchor="middle">${i + 1}</text><text x="${x + dx / 2}" y="${ph - fr - 1.4}" font-size="2.6" text-anchor="middle">${i + 1}</text>`; }
    for (let j = 0; j < ny; j++) { const y = fr + j * dy, L = String.fromCharCode(65 + j); if (j) s += `<line x1="${fr}" y1="${y}" x2="${m}" y2="${y}" stroke="#111" stroke-width=".18"/><line x1="${pw - m}" y1="${y}" x2="${pw - fr}" y2="${y}" stroke="#111" stroke-width=".18"/>`; s += `<text x="${fr + 2.5}" y="${y + dy / 2 + 1}" font-size="2.6" text-anchor="middle">${L}</text><text x="${pw - fr - 2.5}" y="${y + dy / 2 + 1}" font-size="2.6" text-anchor="middle">${L}</text>`; }
    return `<g font-family="Helvetica,Arial,sans-serif" fill="#111">${s}</g>`;
  }
  let LOGO = null, logoTried = false;
  async function loadLogo() {
    if (logoTried) return LOGO; logoTried = true;
    try {
      const r = await fetch('/api/company-logo', { headers: { Authorization: 'Bearer ' + localStorage.getItem('wawi_token') } }); if (!r.ok) return null;
      const url = await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); r.blob().then(b => f.readAsDataURL(b)); });
      const dim = await new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth || 1, i.naturalHeight || 1]); i.onerror = () => res(null); i.src = url; });
      if (dim) LOGO = { url, w: dim[0], h: dim[1] };
    } catch (e) { }
    return LOGO;
  }
  function logoImg(x, y, w, h, al) { if (!LOGO) return ''; const k = Math.min(w / LOGO.w, h / LOGO.h), iw = LOGO.w * k, ih = LOGO.h * k; return `<image href="${LOGO.url}" x="${(al === 'r' ? x + w - iw : x).toFixed(2)}" y="${(y + (h - ih) / 2).toFixed(2)}" width="${iw.toFixed(2)}" height="${ih.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`; }
  function titleBlock(pw, ph, info) {
    const m = 10, TW = Math.min(180, pw - 2 * m), H = 32, x0 = pw - m - TW, y0 = ph - m - H, cA = TW - 95, cB = 50, rh = 8, lab = (x, y, t) => `<text x="${x + 1.5}" y="${y + 2.6}" font-size="1.9" fill="#666">${esc(t)}</text>`;
    const val = (x, y, t, fs = 3.2, w) => { t = String(t == null ? '' : t); const n = w ? Math.floor(w / (fs * 0.52)) : 999; return `<text x="${x + 1.5}" y="${y + rh - 1.6}" font-size="${fs}" font-weight="600">${esc(t.length > n ? t.slice(0, n - 1) + '…' : t)}</text>`; };
    let s = `<rect x="${x0}" y="${y0}" width="${TW}" height="${H}" fill="#fff" stroke="#111" stroke-width=".5"/>`;
    s += `<line x1="${x0 + cA}" y1="${y0}" x2="${x0 + cA}" y2="${y0 + H}" stroke="#111" stroke-width=".35"/><line x1="${x0 + cA + cB}" y1="${y0}" x2="${x0 + cA + cB}" y2="${y0 + H}" stroke="#111" stroke-width=".35"/>`;
    for (let r = 1; r < 4; r++) { const y = y0 + r * rh; s += `<line x1="${x0 + cA}" y1="${y}" x2="${x0 + TW}" y2="${y}" stroke="#111" stroke-width=".18"/>`; }
    s += `<line x1="${x0}" y1="${y0 + 2 * rh}" x2="${x0 + cA}" y2="${y0 + 2 * rh}" stroke="#111" stroke-width=".18"/><line x1="${x0}" y1="${y0 + 3 * rh}" x2="${x0 + cA}" y2="${y0 + 3 * rh}" stroke="#111" stroke-width=".18"/>`;
    const lg = LOGO && info.logo !== false; s += lab(x0, y0, 'Projekt') + `<text x="${x0 + 1.5}" y="${y0 + 11}" font-size="4.4" font-weight="700">${esc(String(info.project || '').slice(0, Math.floor((cA - (lg ? 34 : 0)) / 2.4)))}</text>` + (lg ? logoImg(x0 + cA - 32, y0 + 1.5, 30, 2 * rh - 3, 'r') : '');
    s += lab(x0, y0 + 2 * rh, 'Planinhalt') + val(x0, y0 + 2 * rh, info.title, 3.4, cA - 3);
    { const lt = String(info.layers || ''), w = cA - 3; let fs = 2.4, ln = [lt]; for (; fs >= 1.2; fs -= 0.1) { ln = wrapText(lt, Math.floor(w / (fs * 0.5))); if (ln.length * fs * 1.18 <= 5) break; }
      s += lab(x0, y0 + 3 * rh, 'Ebenen') + ln.map((l, i) => `<text x="${x0 + 1.5}" y="${y0 + 3 * rh + 3.1 + fs * 0.85 + i * fs * 1.18}" font-size="${fs.toFixed(2)}" font-weight="600">${esc(l)}</text>`).join(''); }
    const B = x0 + cA, C = B + cB;
    s += lab(B, y0, 'Maßstab') + val(B, y0, info.scale, 3.6) + lab(B, y0 + rh, 'Format') + val(B, y0 + rh, info.format) + lab(B, y0 + 2 * rh, 'Datum') + val(B, y0 + 2 * rh, info.date) + lab(B, y0 + 3 * rh, 'Gezeichnet') + val(B, y0 + 3 * rh, info.user, 3, cB - 3);
    s += lab(C, y0, 'Blatt') + val(C, y0, info.sheet || '1') + lab(C, y0 + rh, 'Maßeinheit') + val(C, y0 + rh, info.unit || 'm') + lab(C, y0 + 2 * rh, 'Stand') + val(C, y0 + 2 * rh, info.index || 'Planung', 3, 42) + (window.TWBrand ? TWBrand.svg(C + 2, y0 + 3 * rh + (rh - 3.2) / 2, 3.2, { opacity: .6 }) : `<text x="${C + 1.5}" y="${y0 + 4 * rh - 2}" font-size="2.2" fill="#666">TechWaWi</text>`);
    return `<g font-family="Helvetica,Arial,sans-serif" fill="#111">${s}</g>`;
  }
  // ── Bemaßung mit Logik: nur Maße, die man auf der Baustelle braucht ──
  function aabb(list) { let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; list.forEach(o => corners(o).forEach(([x, y]) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); })); return { x1, y1, x2, y2 }; }
  function clusters(list, tol) {
    const bx = list.map(o => Object.assign(aabb([o]), { o: [o] })); let merged = true;
    while (merged) { merged = false; for (let i = 0; i < bx.length && !merged; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i], b = bx[j]; if (a.x1 <= b.x2 + tol && b.x1 <= a.x2 + tol && a.y1 <= b.y2 + tol && b.y1 <= a.y2 + tol) { bx[i] = { x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2), o: a.o.concat(b.o) }; bx.splice(j, 1); merged = true; break; } } }
    return bx;
  }
  function smartDims(k) {
    const fz = 2.5 / k, tk = 1.4 / k, gap = 1 / k, ext = 1.6 / k, lw = 0.18 / k, OFF = 8 / k;
    const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#111" stroke-width="${lw}"/>`;
    const tick = (x, y) => ln(x - tk / 2, y + tk / 2, x + tk / 2, y - tk / 2);
    const txt = (x, y, t, rotv) => `<text ${rotv ? `transform="translate(${x} ${y}) rotate(-90)"` : `x="${x}" y="${y}"`} font-size="${fz}" text-anchor="middle" class="dimt">${esc(t)}</text>`;
    const dH = (xa, xb, yRef, yl, t, noExt) => { if (Math.abs(xb - xa) < 0.05) return ''; t = t || fmtD(Math.abs(xb - xa)); const s = Math.sign(yl - yRef) || 1, tw = t.length * fz * 0.55, inside = tw + 2 * tk < Math.abs(xb - xa);
      return (noExt ? '' : ln(xa, yRef + s * gap, xa, yl + s * ext) + ln(xb, yRef + s * gap, xb, yl + s * ext)) + ln(xa, yl, xb, yl) + tick(xa, yl) + tick(xb, yl) + txt(inside ? (xa + xb) / 2 : Math.max(xa, xb) + tk + tw / 2, yl - fz * 0.35, t); };
    const dV = (ya, yb, xRef, xl, t, noExt) => { if (Math.abs(yb - ya) < 0.05) return ''; t = t || fmtD(Math.abs(yb - ya)); const s = Math.sign(xl - xRef) || 1, tw = t.length * fz * 0.55, inside = tw + 2 * tk < Math.abs(yb - ya);
      return (noExt ? '' : ln(xRef + s * gap, ya, xl + s * ext, ya) + ln(xRef + s * gap, yb, xl + s * ext, yb)) + ln(xl, ya, xl, yb) + tick(xl, ya) + tick(xl, yb) + txt(xl - fz * 0.35, inside ? (ya + yb) / 2 : Math.min(ya, yb) - tk - tw / 2, t, true); };
    const vis = o => onFl(o) && MAP[o.lib] && visible(layerOf(o));
    let s = '';
    // 1) Raum: Außenmaße der Wände (sonst große Geländeflächen), jeweils unten und rechts
    const walls = data.objects.filter(o => vis(o) && isWallObj(o)), grounds = data.objects.filter(o => vis(o) && layerOf(o) === 'gelaende' && MAP[o.lib].area && !isWallObj(o) && Math.min(o.w, o.h) >= 5);
    const room = walls.length ? aabb(walls) : grounds.length ? aabb(grounds) : null;
    if (room) s += dH(room.x1, room.x2, room.y2, room.y2 + OFF) + dV(room.y1, room.y2, room.x2, room.x2 + OFF);
    // 2) Bühne: zusammenhängende Podeste/Bühnenteile als eine Fläche (Breite oben, Tiefe links)
    const stg = data.objects.filter(o => vis(o) && layerOf(o) === 'buehne' && !MAP[o.lib].text && Math.max(o.w, o.h) >= 0.9 && (MAP[o.lib].area || /podest|stage|bühne|riser|deck/i.test(o.lib + ' ' + MAP[o.lib].name)));
    const sc = clusters(stg, 0.05).filter(c => c.x2 - c.x1 >= 2 || c.y2 - c.y1 >= 2);
    sc.forEach(c => { s += dH(c.x1, c.x2, c.y1, c.y1 - OFF * 0.75) + dV(c.y1, c.y2, c.x1, c.x1 - OFF * 0.75); });
    // 3) Abstand Bühne → erste Reihe (nur wenn Bestuhlung sichtbar)
    const blocks = data.objects.filter(o => vis(o) && o.sb).map(o => aabb([o]));
    sc.forEach(c => { let best = null;
      blocks.forEach(bk => { const ox = Math.min(c.x2, bk.x2) - Math.max(c.x1, bk.x1), oy = Math.min(c.y2, bk.y2) - Math.max(c.y1, bk.y1);
        if (ox > 0.5) { const d = bk.y1 >= c.y2 ? bk.y1 - c.y2 : c.y1 >= bk.y2 ? c.y1 - bk.y2 : -1; if (d > 0 && (!best || d < best.d)) best = { d, v: true, a: bk.y1 >= c.y2 ? c.y2 : bk.y2, b: bk.y1 >= c.y2 ? bk.y1 : c.y1, at: Math.max(c.x1, bk.x1) + ox / 2 }; }
        if (oy > 0.5) { const d = bk.x1 >= c.x2 ? bk.x1 - c.x2 : c.x1 >= bk.x2 ? c.x1 - bk.x2 : -1; if (d > 0 && (!best || d < best.d)) best = { d, v: false, a: bk.x1 >= c.x2 ? c.x2 : bk.x2, b: bk.x1 >= c.x2 ? bk.x1 : c.x1, at: Math.max(c.y1, bk.y1) + oy / 2 }; } });
      if (best && best.d <= 25) s += best.v ? dV(best.a, best.b, best.at, best.at, fmtD(best.d), true) : dH(best.a, best.b, best.at, best.at, fmtD(best.d), true); });
    // 4) Fluchtwege: lichte Breite als Beschriftung entlang des Wegs
    data.objects.filter(o => vis(o) && o.lib === 'escape').forEach(o => { const long = o.w >= o.h, wdt = long ? o.h : o.w, r = (o.r || 0) + (long ? 0 : 90), rr = upright(r);
      s += `<text transform="translate(${o.x} ${o.y}) rotate(${rr})" font-size="${fz}" text-anchor="middle" dominant-baseline="central" class="dimt" fill="#0b5a2f">Fluchtweg b = ${fmtD(wdt)}</text>`; });
    // 5) Große freie Flächen (Zelte, Bereiche) mit Breite × Tiefe, gleiche Größen nur einmal
    const seen = [];
    data.objects.filter(o => vis(o) && MAP[o.lib].area && !MAP[o.lib].text && !isWallObj(o) && !o.sb && !['escape', 'seatcut'].includes(o.lib) && layerOf(o) !== 'buehne' && Math.min(o.w, o.h) >= 2 && !(room && Math.min(o.w, o.h) >= 5 && layerOf(o) === 'gelaende')).forEach(o => {
      const key = fmtD(o.w) + 'x' + fmtD(o.h); if (seen.some(q => q.key === key && Math.hypot(q.x - o.x, q.y - o.y) < Math.max(o.w, o.h) * 2.5)) return; seen.push({ key, x: o.x, y: o.y });
      const r = upright(o.r || 0);
      s += `<text transform="translate(${o.x} ${o.y}) rotate(${r})" font-size="${fz * 0.9}" text-anchor="middle" dominant-baseline="hanging" y="${o.h / 2 + 0.6 / k}" class="dimt" fill="#444">${fmtD(o.w)} × ${fmtD(o.h)}</text>`; });
    return s;
  }
  // Öffentlicher Bestuhlungsplan: Kopf mit Titel und Logo, unten Platzzahlen
  function pubFrame(o, pw, ph, m, hdr, ftr) {
    const bl = data.objects.filter(q => q.sb && onFl(q) && visible(layerOf(q))), isTb = q => q.sb.kind === 'tables' || q.sb.kind === 'ftables';
    const seats = bl.reduce((a, q) => a + PL.seat.vis(q).length, 0), tabs = bl.filter(isTb).reduce((a, q) => a + PL.seat.visTables(q).length, 0), x = m + 4, W = pw - 2 * m - 8;
    const title = o.pubTitle || plan.name || '', sub = o.pubSub || '', date = new Date().toLocaleDateString('de-DE');
    let s = `<g font-family="Helvetica,Arial,sans-serif" fill="#111">${logoImg(pw - m - 4 - 46, m + 3, 46, 17, 'r')}`;
    const tf = Math.min(9, Math.max(4.5, (W - (LOGO ? 52 : 0)) / (Math.max(1, title.length) * 0.56)));
    s += `<text x="${x}" y="${m + 12}" font-size="${tf.toFixed(1)}" font-weight="700">${esc(title)}</text>`;
    if (sub) s += `<text x="${x}" y="${m + 19}" font-size="4.2" fill="#555">${esc(sub)}</text>`;
    s += `<line x1="${x}" y1="${m + hdr - 3}" x2="${x + W}" y2="${m + hdr - 3}" stroke="#111" stroke-width=".4"/>`;
    const fy = ph - m - ftr + 6, parts = []; if (seats) parts.push('Sitzplätze: ' + seats); if (tabs) parts.push('Tische: ' + tabs);
    s += `<text x="${x}" y="${fy}" font-size="4" font-weight="700">${esc(parts.join('   ·   '))}</text>`;
    const nm = bl.filter(q => q.sb.name).map(q => q.sb.name + ' ' + PL.seat.vis(q).length).join('   '); if (nm) { const fs = Math.min(3, W / (nm.length * 0.52)); s += `<text x="${x}" y="${fy + 5}" font-size="${fs.toFixed(2)}" fill="#555">${esc(nm)}</text>`; }
    s += `<text x="${x + W}" y="${fy}" font-size="3" fill="#777" text-anchor="end">Stand ${date}</text><text x="${x + W}" y="${fy + 5}" font-size="2.6" fill="#999" text-anchor="end">Änderungen vorbehalten</text></g>`;
    return s;
  }
  function plotSvgInner(o) {
    let [pw, ph] = PAPER[o.paper]; if (o.land) [pw, ph] = [ph, pw];
    const m = 10, TWd = Math.min(180, pw - 2 * m), narrow = !!o.title && pw - 2 * m - TWd - 8 < 120, tb = o.title ? 32 + (narrow ? 18 : 0) : 0, hdr = o.pub ? 26 : 0, ftr = o.pub ? 16 : 0, ah = ph - 2 * m - tb - hdr - ftr, isSide = o.view && o.view !== 'top', pad = 0.5;
    // Legende und Stückliste klein im Plan: eigene Spalte rechts neben der Zeichnung, damit alles auf ein Blatt kommt
    const lg = o.legend && !o.pub ? legendColumn(pw - 2 * m, ah, o.lsize) : null, LW = lg ? lg.w + 4 : 0, aw = pw - 2 * m - LW;
    // Bestuhlungsplan: nur auf Bühne und Bestuhlung zoomen, Nebenräume bleiben außerhalb des Ausschnitts
    const pubB = (() => { if (!o.pub || isSide) return null; let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; data.objects.filter(q => onFl(q) && visible(layerOf(q)) && MAP[q.lib] && !MAP[q.lib].text && (q.sb || layerOf(q) === 'buehne' || ['seatcut', 'escape'].includes(q.lib))).forEach(q => corners(q).forEach(([x, y]) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); })); return x1 > x2 ? null : { x1: x1 - 1.5, y1: y1 - 1.5, x2: x2 + 1.5, y2: y2 + 1.5 }; })();
    const b = isSide ? sideBounds(o.view) : (pubB || bounds());
    const pad2 = o.dims && !isSide ? 3.5 : pad, bw = b.x2 - b.x1 + 2 * pad2, bh = b.y2 - b.y1 + 2 * pad2;
    let scale = o.scale || (() => { const raw = Math.max(bw * 1000 / aw, bh * 1000 / ah), st = raw < 100 ? 1 : raw < 500 ? 5 : 10; return Math.max(5, Math.ceil(raw / st - 1e-9) * st); })();
    const k = 1000 / scale, fits = bw * k <= aw + 0.01 && bh * k <= ah + 0.01;
    const tx = m + (aw - bw * k) / 2 - (b.x1 - pad2) * k, ty = m + hdr + (ah - bh * k) / 2 - (b.y1 - pad2) * k;
    const date = new Date().toLocaleDateString('de-DE'), bar = scale <= 100 ? 5 : scale <= 250 ? 10 : scale <= 750 ? 20 : 50;
    const grid = o.grid ? `<defs><pattern id="pPlotGrid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#d5d9df" stroke-width="${0.12 / k}"/></pattern></defs><rect x="${b.x1 - pad2}" y="${b.y1 - pad2}" width="${bw}" height="${bh}" fill="url(#pPlotGrid)"/>` : '';
    const dimsSvg = o.dims && !isSide ? smartDims(k) : '';
    const lnames = LAYERS.filter(L => visible(L.id)).map(L => L.name).join(', ');
    // Unterer Streifen links vom Schriftfeld: Maßstabsleiste, Kabel-Legende, Hinweis
    let band = '';
    if (o.title) {
      const by = ph - m - tb, seg = bar * k / 4, bx = m + 4;
      band += `<line x1="${m}" y1="${by}" x2="${pw - m}" y2="${by}" stroke="#111" stroke-width=".35"/>`;
      band += [0, 1, 2, 3].map(i => `<rect x="${bx + i * seg}" y="${by + 7}" width="${seg}" height="1.6" fill="${i % 2 ? '#fff' : '#111'}" stroke="#111" stroke-width=".18"/>`).join('') + `<text x="${bx}" y="${by + 12.5}" font-size="2.4" text-anchor="middle">0</text><text x="${bx + bar * k}" y="${by + 12.5}" font-size="2.4" text-anchor="middle">${bar} m</text><text x="${bx}" y="${by + 4.5}" font-size="2.4" fill="#555">Maßstab 1 : ${scale}</text>`;
      const cab = Object.entries(CABLES).filter(([kk]) => !(o.cabOff && !o.cabOnly) && data.cables.some(c => c.type === kk && onFl(c) && visible(CABLES[kk].layer)));
      // Kabel-Legende fließt in Zeilen und schrumpft, bis sie in das Feld passt (links vom Schriftfeld bzw. im Streifen darüber)
      const zx = narrow ? bx + bar * k + 14 : bx, zr = narrow ? pw - m - 4 : pw - m - TWd - 4, zw = Math.max(20, zr - zx), maxRows = narrow ? 2 : 3, rowH = narrow ? 4.6 : 4, zy = narrow ? by + 5 : by + 18;
      let fs = 2.4, rows = [];
      const flow = f => { const r = [[]]; let x = 0; cab.forEach(([kk, t]) => { const w = 9 * f / 2.4 + 2 + String(t.n).length * f * 0.56 + 5; if (x + w > zw && r[r.length - 1].length) { r.push([]); x = 0; } r[r.length - 1].push({ kk, t, x, w }); x += w; }); return r; };
      for (; fs >= 1.1; fs -= 0.1) { rows = flow(fs); if (rows.length <= maxRows) break; }
      rows = flow(fs);
      band += rows.map((r, ri) => r.map(it => `<line x1="${zx + it.x}" y1="${zy + ri * rowH}" x2="${zx + it.x + 9 * fs / 2.4}" y2="${zy + ri * rowH}" stroke="${it.t.c}" stroke-width="${1.1 * fs / 2.4}"/><text x="${zx + it.x + 9 * fs / 2.4 + 2}" y="${zy + ri * rowH + fs * 0.36}" font-size="${fs}">${esc(it.t.n)}</text>`).join('')).join('');
      const note = 'Maße in m · Höhen ü. Fußboden · Richtwerte, vor Ort prüfen', nfs = Math.min(2.2, (narrow ? pw - 2 * m - 8 : zr - bx) / (note.length * 0.52));
      band += `<text x="${bx}" y="${narrow ? by + 16.6 : ph - m - 3}" font-size="${nfs}" fill="#555">${note}</text>`;
    }
    const tbHtml = o.title ? titleBlock(pw, ph, { project: plan.project_name, title: (plan.name || '') + (o.sub ? ' · ' + o.sub : ''), layers: lnames, scale: '1 : ' + scale, format: o.paper + (o.land ? ' quer' : ' hoch'), date, user: userName(), sheet: o.sheet, index: o.index }) : '';
    return { scale, fits, html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}mm" height="${ph}mm" class="plot-svg"><style>.ol{vector-effect:non-scaling-stroke;stroke:#1a1a1a;stroke-width:.3}.cable{fill:none;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.chit{display:none}.cable-halo{fill:none;stroke:#fff;stroke-width:3;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.plabel{font-family:Helvetica,Arial,sans-serif;fill:#111;paint-order:stroke;stroke:rgba(255,255,255,.8);stroke-width:.16em;stroke-linejoin:round}.ptext{font-family:Helvetica,Arial,sans-serif;font-weight:600;fill:#111;paint-order:stroke;stroke:rgba(255,255,255,.75);stroke-width:.14em;stroke-linejoin:round}.clabel{font-family:Helvetica,Arial,sans-serif;font-weight:600;paint-order:stroke;stroke:#fff;stroke-width:.05}.dline{stroke:#111;stroke-width:.25;vector-effect:non-scaling-stroke}.dtext{font-family:Helvetica,Arial,sans-serif;fill:#111;paint-order:stroke;stroke:#fff;stroke-width:.05}.dimt{font-family:Helvetica,Arial,sans-serif;fill:#111;paint-order:stroke;stroke:#fff;stroke-width:${0.5 / k}px}</style><rect width="${pw}" height="${ph}" fill="#fff"/>
      <svg x="${m}" y="${m + hdr}" width="${aw}" height="${ah}" viewBox="${m} ${m + hdr} ${aw} ${ah}" overflow="hidden"><g transform="translate(${tx} ${ty}) scale(${k})">${grid}${fixText(isSide ? sideContent(o.view, true) : content(true))}${dimsSvg}</g></svg>${lg ? `<g transform="translate(${pw - m - lg.w} ${m + hdr})" font-family="Helvetica,Arial,sans-serif">${lg.svg}</g>` : ''}${o.title ? sheetFrame(pw, ph) + `<g font-family="Helvetica,Arial,sans-serif" fill="#111">${band}</g>` + tbHtml : o.pub ? pubFrame(o, pw, ph, m, hdr, ftr) : `<rect x="${m}" y="${m}" width="${aw}" height="${ph - 2 * m}" fill="none" stroke="#111" stroke-width=".35"/>`}</svg>` };
  }

  // ───────── PDF-Export (ohne Zusatzpakete: Blatt als Bild in ein PDF) ─────────
  function legendSvg(o) {
    let [pw, ph] = PAPER[o.paper]; if (o.land) [pw, ph] = [ph, pw];
    const m = 10, c = {}; data.objects.forEach(ob => { if (MAP[ob.lib] && visible(layerOf(ob))) c[ob.lib] = (c[ob.lib] || 0) + 1; }); const rows = Object.keys(c).map(id => MAP[id]).filter(l => l && !l.text).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
    const colW = 88, rh = 15, top = m + 22, avail = ph - m - 24 - top - 4, byT = {};
    data.cables.forEach(cb => { if (!visible(cLayer(cb))) return; const t = byT[cb.type] || (byT[cb.type] = { n: 0, len: 0 }); t.n++; t.len += cableLen(cb); });
    const nc = Object.keys(byT).length, wTot = pw - 2 * m - 8; let sc = 1, cols = 1, ly = 0;
    for (; sc >= 0.3; sc -= 0.025) { cols = Math.max(1, Math.floor(wTot / sc / colW)); ly = Math.ceil(rows.length / cols) * rh + 6; if ((ly + (nc ? 8 + nc * 6 : 0)) * sc <= avail) break; }
    const cell = (l, i) => {
      const cx = (i % cols) * colW, cy = Math.floor(i / cols) * rh, k = Math.min(11 / l.w, 11 / l.h);
      return `<g transform="translate(${cx + 6} ${cy + 5.5})"><g transform="scale(${k})">${l.draw(l.w, l.h)}</g></g><text x="${cx + 14}" y="${cy + 4}" font-size="3.2" fill="#111" font-weight="600">${esc(l.name)}</text><text x="${cx + 14}" y="${cy + 8}" font-size="2.7" fill="#666">${c[l.id]}× · ${esc(l.cat)}${l.kg ? ' · ca. ' + l.kg + ' kg' : ''}</text>`;
    };
    const cabs = Object.entries(byT).map(([k, t], i) => `<line x1="0" y1="${ly + 8 + i * 6}" x2="12" y2="${ly + 8 + i * 6}" stroke="${CABLES[k].c}" stroke-width="1.2"/><text x="16" y="${ly + 9.2 + i * 6}" font-size="3.2" fill="#111">${CABLES[k].n}: ${t.n} Strecke${t.n > 1 ? 'n' : ''}, ${fmtM(t.len)} (inkl. Reserve)</text>`).join('');
    const g = `<g transform="translate(${m + 4} ${top}) scale(${sc})">${rows.map(cell).join('')}${cabs ? `<text x="0" y="${ly + 2}" font-size="3.6" font-weight="700" fill="#111">Kabel</text>${cabs}` : ''}</g>`;
    const umb = data.settings.umbau ? Object.entries(UMB).map(([k, u], i) => `<rect x="${m + 4 + i * 38}" y="${ph - m - 16}" width="8" height="5" fill="${k === 'a' ? 'url(#pAbbr)' : k === 'n' ? 'rgba(220,38,38,.2)' : '#eee'}" stroke="${u.c}" stroke-width=".5"/><text x="${m + 14 + i * 38}" y="${ph - m - 12.2}" font-size="3.2" fill="#111">${u.n}</text>`).join('') : '';
    const tp = data.objects.filter(ob => MAP[ob.lib] && MAP[ob.lib].tw), kg = data.objects.reduce((s, ob) => s + ((MAP[ob.lib] || {}).kg || 0), 0);
    const wt = kg ? `<text x="${m}" y="${ph - m - 4}" font-size="3" fill="#666">Gewichte sind Richtwerte${tp.length ? ' (Traversen, Geräte)' : ''}: gesamt ca. ${Math.round(kg)} kg – ersetzt keine statische Berechnung.</text>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}mm" height="${ph}mm"><style>.ol{vector-effect:non-scaling-stroke;stroke:#1d2026;stroke-width:.5}text{font-family:Helvetica,Arial,sans-serif}</style><rect width="${pw}" height="${ph}" fill="#fff"/><rect x="${m}" y="${m}" width="${pw - 2 * m}" height="${ph - 2 * m}" fill="none" stroke="#111" stroke-width=".35"/>
      <text x="${m + 4}" y="${m + 10}" font-size="6" font-weight="700" fill="#111">Legende &amp; Stückliste</text><text x="${m + 4}" y="${m + 16}" font-size="3.4" fill="#555">${esc(plan.name)} · ${esc(plan.project_name)}</text>
      ${g}${logoImg(pw - m - 44, m + 4, 40, 14, 'r')}${umb}${wt}</svg>`;
  }
  function svgToJpeg(svgStr, pwmm, phmm, dpi) {
    
    return new Promise((res, rej) => {
      let w = Math.round(pwmm / 25.4 * dpi), h = Math.round(phmm / 25.4 * dpi); const mx = 16e6; if (w * h > mx) { const f = Math.sqrt(mx / (w * h)); w = Math.floor(w * f); h = Math.floor(h * f); }
      const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
        cv.toBlob(b => b ? b.arrayBuffer().then(buf => res({ jpg: new Uint8Array(buf), w, h })) : rej(new Error('Bild konnte nicht erzeugt werden')), 'image/jpeg', 0.93); };
      img.onerror = () => rej(new Error('Plan konnte nicht gezeichnet werden')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    });
  }
  function buildPdf(pages, title) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); push(body); push('\nendobj\n'); };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const np = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${np} >>`);
    pages.forEach((pg, i) => {
      const pn = 3 + i * 3, cn = pn + 1, im = pn + 2, W = (pg.wmm * 72 / 25.4).toFixed(2), H = (pg.hmm * 72 / 25.4).toFixed(2), cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
      obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${cn} 0 R >>`);
      obj(cn, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
      offs[im] = len; push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpg.length} >>\nstream\n`); push(pg.jpg); push('\nendstream\nendobj\n');
    });
    const total = 3 + np * 3, info = total, safe = String(title || 'Plan').replace(/[^\x20-\x7e]/g, '?').replace(/[()\\]/g, '');
    obj(info, `<< /Title (${safe}) /Producer (TechWaWi) >>`);
    const xr = len; push(`xref\n0 ${info + 1}\n0000000000 65535 f \n`); for (let n = 1; n <= info; n++) push(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  // ───────── Export: Plot (maßstäblich) oder Bericht (mehrseitig mit Text, Listen, Ebenenblättern) ─────────
  const fileBase = () => (plan.name || 'plan').replace(/[^\w\-äöüÄÖÜß ]+/g, '');
  async function deliverPdf(blob, suffix) {
    const art = suffix === 'Patch' ? 'Patchliste' : (suffix || 'Plot'), name = await exportName({ plan: PLAN_ID, art, ext: 'pdf' }, fileBase() + ' – ' + art);
    saveBlobAs(blob, name);
    fetch('/api/plans/' + encodeURIComponent(PLAN_ID) + '/archive-pdf?folder=' + encodeURIComponent('Pläne') + '&name=' + encodeURIComponent(name), { method: 'POST', headers: { 'Content-Type': 'application/pdf', Authorization: 'Bearer ' + localStorage.getItem('wawi_token') }, body: blob }).then(r => r.ok && showToast('Auch im Projektordner „Pläne“ abgelegt.', 'success')).catch(() => {});
  }
  const withDefs = h => h.replace(/(<style>[\s\S]*?<\/style>)/, '$1' + `<defs>${DEFS}${gridDefs}</defs>`);
  window.PLEXP = { get buildPdf() { return buildPdf; }, get deliverPdf() { return deliverPdf; } };
  async function pagesToPdf(list, title) { const pages = []; for (const p of list) { const a = await svgToJpeg(withDefs(p.svg), p.w, p.h, 200); pages.push(Object.assign(a, { wmm: p.w, hmm: p.h })); } return buildPdf(pages, title); }
  async function exportPdf(o, btn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = 'Erzeuge PDF …';
    try {
      await loadLogo();
      let [pw, ph] = PAPER[o.paper]; if (o.land) [pw, ph] = [ph, pw];
      const specs = o.all ? (isTruss() ? ['top', 'front', 'side'].map(v => ({ view: v })) : data.floors.map(f => ({ floor: f.id }))) : [{}];
      const n = specs.length, list = specs.map((sp, i) => ({ svg: plotSvg(Object.assign({}, o, sp, { sheet: (i + 1) + ' / ' + n })).html, w: pw, h: ph }));
      deliverPdf(await pagesToPdf(list, plan.name), o.pub ? 'Bestuhlungsplan' : 'Plot');
    } catch (e) { showToast(e.message || 'PDF fehlgeschlagen', 'error'); } finally { btn.disabled = false; btn.textContent = old; }
  }
  // Textblatt im gewählten Format (Deckblatt, Inhalt) mit gleichem Rahmen und Schriftfeld wie die Pläne
  function wrapText(t, n) { const out = []; String(t || '').split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { if ((line + ' ' + w).trim().length > n) { if (line) out.push(line); line = w; } else line = (line + ' ' + w).trim(); }); out.push(line); }); return out; }
  function coverSvg(o, rep, toc, sheet) {
    let [pw, ph] = PAPER[o.paper]; if (o.land) [pw, ph] = [ph, pw];
    const m = 10, x = m + 12, colW = Math.min(pw - 2 * m - 24, 260), date = new Date().toLocaleDateString('de-DE');
    let y = m + 26, s = `<text x="${x}" y="${y}" font-size="11" font-weight="700">${esc(rep.title)}</text>`; y += 9;
    if (rep.sub) { s += `<text x="${x}" y="${y}" font-size="5" fill="#444">${esc(rep.sub)}</text>`; y += 8; }
    s += `<text x="${x}" y="${y}" font-size="3.4" fill="#666">Stand ${date}${userName() ? ' · ' + esc(userName()) : ''}</text>`; y += 6;
    s += `<line x1="${x}" y1="${y}" x2="${x + colW}" y2="${y}" stroke="#111" stroke-width=".35"/>`; y += 10;
    // Kennzahlen
    const kz = reportFigures(o); if (kz.length) { const bw = Math.min(46, colW / kz.length); kz.forEach((f, i) => { s += `<rect x="${x + i * bw}" y="${y}" width="${bw - 3}" height="15" fill="#f3f4f6" stroke="#d6d9de" stroke-width=".2"/><text x="${x + i * bw + 3}" y="${y + 5}" font-size="2.7" fill="#666">${esc(f[0])}</text><text x="${x + i * bw + 3}" y="${y + 11.5}" font-size="5" font-weight="700">${esc(String(f[1]))}</text>`; }); y += 24; }
    if (rep.text && rep.text.trim()) { s += `<text x="${x}" y="${y}" font-size="4.2" font-weight="700">Beschreibung und Hinweise</text>`; y += 7; wrapText(rep.text, Math.floor(colW / 1.85)).forEach(l => { if (y > ph - m - 60) return; s += `<text x="${x}" y="${y}" font-size="3.6">${esc(l)}</text>`; y += 5.4; }); y += 6; }
    if (toc.length) { s += `<text x="${x}" y="${y}" font-size="4.2" font-weight="700">Inhalt</text>`; y += 7; toc.forEach((t, i) => { if (y > ph - m - 44) return; s += `<text x="${x}" y="${y}" font-size="3.4">${i + 1}. ${esc(t)}</text>`; y += 5.2; }); }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}mm" height="${ph}mm"><style>text{font-family:Helvetica,Arial,sans-serif;fill:#111}</style><rect width="${pw}" height="${ph}" fill="#fff"/>${sheetFrame(pw, ph)}<g>${s}</g>${logoImg(pw - m - 12 - 56, m + 8, 56, 22, 'r')}${titleBlock(pw, ph, { project: plan.project_name, title: rep.title || plan.name, layers: LAYERS.filter(L => o.layers.includes(L.id)).map(L => L.name).join(', '), scale: '–', format: o.paper + (o.land ? ' quer' : ' hoch'), date, user: userName(), sheet, index: 'Bericht' })}</svg>`;
  }
  // Podeste: Anzahl je Typ und Höhe sowie benötigte Füße (Beine) je Höhe, gleiche Zählung wie in der 3D-Ansicht
  const DECKH = { deck2h20: .2, deck2h40: .4, deck2h60: .6, deck2h80: .8, deck2h100: 1, deck: .4, deck1: .4, deck05: .4, deckR: .4, deckT: .4, riser: .4 };
  function deckStats(filter) {
    const dk = {}, legs = {};
    data.objects.forEach(o => { if (DECKH[o.lib] == null || !MAP[o.lib] || (filter && !filter(o))) return; const h = +o.hz > 0 ? +o.hz : DECKH[o.lib], cm = Math.round(h * 100); let n;
      if (o.poly && o.poly.length > 2) { n = 0; o.poly.forEach((q, i) => { const b = o.poly[(i + 1) % o.poly.length]; n += Math.max(1, Math.round(Math.hypot(b[0] - q[0], b[1] - q[1]) / 2)); }); }
      else if (o.lib === 'deckR') n = 7; else if (o.lib === 'deckT') n = 4; else n = (Math.max(1, Math.round(o.w / 2)) + 1) * (Math.max(1, Math.round(o.h)) + 1);
      const k = o.lib + '|' + cm + '|' + r2(o.w) + 'x' + r2(o.h), e = dk[k] || (dk[k] = { name: MAP[o.lib].name.replace(/ · \d+ cm$/, ''), cm, size: r2(o.w) + ' × ' + r2(o.h) + ' m', n: 0 }); e.n++; legs[cm] = (legs[cm] || 0) + n; });
    return { decks: Object.values(dk).sort((a, b) => a.cm - b.cm || a.name.localeCompare(b.name)), legs: Object.entries(legs).map(([cm, n]) => ({ cm: +cm, n })).sort((a, b) => a.cm - b.cm) };
  }
  function reportFigures(o) {
    const on = id => o.layers.includes(id), f = [];
    const objs = data.objects.filter(q => MAP[q.lib] && on(layerOf(q)) && !MAP[q.lib].text);
    f.push(['Objekte', objs.length]);
    const blocks = data.objects.filter(q => q.sb && on('bestuhlung'));
    if (blocks.length) { f.push(['Stühle', blocks.reduce((a, q) => a + PL.seat.vis(q).length, 0)]); const t = blocks.filter(q => q.sb.kind === 'tables' || q.sb.kind === 'ftables').reduce((a, q) => a + PL.seat.visTables(q).length, 0); if (t) f.push(['Tische', t]); }
    const cab = data.cables.filter(c => on(cLayer(c))); if (cab.length) f.push(['Kabel', Math.round(cab.reduce((a, c) => a + cableLen(c), 0)) + ' m']);
    { const ds = deckStats(q => on(layerOf(q))); if (ds.decks.length) { f.push(['Podeste', ds.decks.reduce((a, x) => a + x.n, 0)]); f.push(['Füße', ds.legs.reduce((a, x) => a + x.n, 0)]); } }
    if (acx && acx.spk && acx.spk.length && on('ton')) f.push(['Lautsprecher', acx.spk.reduce((a, s) => a + (s.n || 1), 0)]);
    return f;
  }
  // Einzelkarte je Pult: Rückseite als Zeichnung
  function deskCardSvg(q, pw, ph, sheet) {
    const key = DK(q), D = PL.desk.defOf(key, q), m = 10, x = m + 4, svg = PL.desk.panelSvg(key, q, portCols(q)), vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = pw - 2 * m - 8, h = w * vb[2] / vb[1], hh = Math.min(h, ph - 80), ww = hh / vb[2] * vb[1];
    const inner = svg.replace('width="100%"', `x="${x}" y="${m + 40}" width="${ww}" height="${hh}"`);
    const ps = PL.desk.portsOf(key, q), used = ps.filter(p => q.patch && q.patch[p.id] && (q.patch[p.id].label || q.patch[p.id].cable || q.patch[p.id].to)).length;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}mm" height="${ph}mm"><style>text{font-family:Helvetica,Arial,sans-serif}</style><rect width="${pw}" height="${ph}" fill="#fff"/><rect x="${m}" y="${m}" width="${pw - 2 * m}" height="${ph - 2 * m}" fill="none" stroke="#111" stroke-width=".35"/>` +
      `<text x="${x}" y="${m + 11}" font-size="7" font-weight="700" fill="#111">${esc(q.label || D.name)}</text><text x="${x}" y="${m + 18}" font-size="3.6" fill="#555">${esc(D.name)} · Rückseite · ${used} von ${ps.length} Anschlüssen belegt</text>` +
      (q.desc ? `<text x="${x}" y="${m + 25}" font-size="3.4" fill="#333">${esc(q.desc)}</text>` : '') + `<text x="${x}" y="${m + 33}" font-size="3" fill="#777">Grün = belegt, blau = Eingang, orange = Ausgang. ${esc(plan.project_name || '')} · ${esc(plan.name || '')}</text>${inner}<text x="${pw - m - 4}" y="${ph - m - 3}" font-size="2.8" fill="#777" text-anchor="end">${esc(sheet)}</text></svg>`;
  }
  function deskTable(q, sub) {
    sub = sub || `${plan.project_name || ''} · ${plan.name || ''}`;
    const key = DK(q), ps = PL.desk.portsOf(key, q).filter(p => q.patch && q.patch[p.id] && (q.patch[p.id].label || q.patch[p.id].cable || q.patch[p.id].to || q.patch[p.id].note)); if (!ps.length) return null;
    return { title: 'Patch ' + (q.label || PL.desk.nameOf(key, q)), sub: sub + ' · ' + PL.desk.nameOf(key, q), summary: [['Belegt', ps.length], ['Eingänge', ps.filter(p => p.d === 'in').length], ['Ausgänge', ps.filter(p => p.d === 'out').length]],
      sections: [{ title: 'Belegte Anschlüsse', cols: [{ h: 'Anschluss', w: 18 }, { h: 'Bezeichnung', w: 18, nb: 1 }, { h: 'Kabel', w: 18, nb: 1 }, { h: 'Ziel / Quelle', w: 18, nb: 1 }, { h: 'Notiz', w: 18, nb: 1 }], rows: ps.map(p => { const x = q.patch[p.id], c = x.cable && data.cables.find(c => c.id === x.cable); return { cells: [(p.s ? p.s + ' ' : '') + p.l, x.label || '', c ? (c.label || 'Kabel') + ' · ' + CB().subOf(c).n : '', x.to || '', x.note || ''] }; }) }] };
  }
  // Nur dieses Pult: Rückseite als Zeichnung plus Patchliste als PDF (A4 quer)
  async function exportDesk(q, btn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = 'Erzeuge PDF …';
    try {
      const t = deskTable(q), pw = 297, ph = 210, tp = t ? sheetPages(t, pw, ph) : [], n = 1 + tp.length;
      const list = [{ svg: deskCardSvg(q, pw, ph, '1 / ' + n), w: pw, h: ph }].concat(tp.map(svg => ({ svg, w: pw, h: ph })));
      deliverPdf(await pagesToPdf(list, 'Patch ' + (q.label || PL.desk.nameOf(DK(q), q))), 'Patch');
    } catch (e) { showToast(e.message || 'Export fehlgeschlagen', 'error'); } finally { btn.disabled = false; btn.textContent = old; }
  }
  // ───────── Aufbau-Diagramm (hierarchisch, nicht räumlich): Quellen links, Pult in der Mitte, Ziele rechts, aus den Kabeln des Plans ─────────
  const AINX = new Set(['mic', 'micHand', 'micSet', 'di', 'guitar', 'bass', 'keys', 'epiano', 'upright', 'piano', 'drums', 'perc', 'dj', 'wlrack']), SNKX = new Set(['pa', 'sub', 'array', 'wedge']);
  const DIAG = {
    ton: { t: 'Aufbau Ton', lay: ['ton', 'netzwerk'], cab: ['audio', 'netz'], root: q => !!DK(q), src: q => AINX.has(q.lib), snk: q => /^spk_/.test(q.lib) || SNKX.has(q.lib) },
    licht: { t: 'Aufbau Licht', lay: ['licht', 'netzwerk'], cab: ['dmx', 'netz'], root: q => /^(lcon|lconW|lconC|lightDesk|lightWing)$/.test(q.lib), src: () => false, snk: q => !!(MAP[q.lib] && MAP[q.lib].dmx) }
  };
  function diagModel(dom) {
    const D = DIAG[dom], inD = q => q && MAP[q.lib] && !MAP[q.lib].area && !MAP[q.lib].text && !isWallObj(q) && D.lay.includes(layerOf(q)), es = [];
    data.cables.forEach(c => { if (!D.cab.includes(c.type)) return; const a = c.a && objById(c.a), b = c.b && objById(c.b); if (inD(a) && inD(b) && a !== b) es.push({ a: a.id, b: b.id, t: c.type }); });
    if (!es.length) return null;
    const N = new Map(), adj = new Map(); es.forEach(e => { [e.a, e.b].forEach(id => { if (!N.has(id)) { N.set(id, objById(id)); adj.set(id, new Set()); } }); adj.get(e.a).add(e.b); adj.get(e.b).add(e.a); });
    const ids = [...N.keys()], deg = id => adj.get(id).size, objs = ids.map(id => N.get(id)), root = objs.filter(D.root).sort((p, q) => deg(q.id) - deg(p.id))[0] || objs.slice().sort((p, q) => deg(q.id) - deg(p.id))[0];
    const dist = new Map([[root.id, 0]]), par = new Map(), qu = [root.id]; for (let k = 0; k < qu.length; k++) adj.get(qu[k]).forEach(n => { if (!dist.has(n)) { dist.set(n, dist.get(qu[k]) + 1); par.set(n, qu[k]); qu.push(n); } });
    const reached = ids.filter(id => dist.has(id)), unreached = ids.length - reached.length;
    const cls = id => { const q = N.get(id); return D.root(q) ? null : D.src(q) ? 'L' : D.snk(q) ? 'R' : null; };
    // Blätter (Quellen, Ziele, Leuchten): Kabel-Stränge und gleiche Geräte am selben Ziel werden zu einer Gruppe
    const leaves = reached.filter(id => cls(id)), uf = new Map(leaves.map(id => [id, id])), fnd = x => { while (uf.get(x) !== x) x = uf.get(x); return x; };
    es.forEach(e => { if (uf.has(e.a) && uf.has(e.b) && cls(e.a) === cls(e.b)) uf.set(fnd(e.a), fnd(e.b)); });
    const comps = {}; leaves.forEach(id => (comps[fnd(id)] = comps[fnd(id)] || []).push(id));
    const nodes = [], of = new Map(); let gi = 0;
    reached.filter(id => !cls(id)).forEach(id => { nodes.push({ id, items: [N.get(id)], dist: dist.get(id), par: par.get(id) || null }); of.set(id, id); });
    const bySig = {}; Object.values(comps).forEach(m => { const nb = []; m.forEach(id => adj.get(id).forEach(n => { if (reached.includes(n) && !cls(n)) nb.push(n); })); const p = nb.sort((a, b) => dist.get(a) - dist.get(b))[0] || root.id, k = p + '|' + cls(m[0]) + '|' + (m.length > 1 ? 'chain' + m[0] : N.get(m[0]).lib); (bySig[k] = bySig[k] || { p, c: cls(m[0]), m: [] }).m.push(...m); });
    Object.values(bySig).forEach(g => { const id = 'g' + (++gi); nodes.push({ id, items: g.m.map(i => N.get(i)), dist: dist.get(g.p) + 1, par: g.p, leaf: g.c }); g.m.forEach(i => of.set(i, id)); });
    const NB = new Map(nodes.map(n => [n.id, n])), vote = new Map(); nodes.filter(n => n.leaf).forEach(g => { let p = g.par; while (p) { const v = vote.get(p) || { L: 0, R: 0 }; v[g.leaf] += g.items.length; vote.set(p, v); p = NB.get(p) && NB.get(p).par; } });
    nodes.forEach(n => { n.side = n.id === root.id ? 0 : n.leaf ? (n.leaf === 'L' ? -1 : 1) : ((vote.get(n.id) || { L: 0, R: 0 }).L > (vote.get(n.id) || { L: 0, R: 0 }).R ? -1 : 1); n.col = n.side * n.dist; });
    const ek = {}; es.forEach(e => { const a = of.get(e.a), b = of.get(e.b); if (!a || !b || a === b) return; const k = [a, b].sort().join('|') + '|' + e.t; (ek[k] = ek[k] || { a, b, t: e.t, n: 0 }).n++; });
    return { nodes, edges: Object.values(ek), root: root.id, unreached };
  }
  function diagSvg(dom, M, pw, ph, sheet) {
    const D = DIAG[dom], W = 54, GX = 24, GY = 5, LH = 3.9, cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }, fa = q => (q.uni && q.addr ? `${q.uni}.${String(q.addr).padStart(3, '0')}` : '');
    const lines = n => {
      const it = n.items, nm = q => MAP[q.lib].name;
      if (it.length === 1) { const q = it[0], t = [cut(q.label || nm(q), 34)]; if (q.label) t.push(cut(nm(q), 36)); if (MAP[q.lib].dmx && fa(q)) t.push(`DMX ${fa(q)} · ${q.ch || MAP[q.lib].ch || 1} Kanäle`); return { t, b: 1 }; }
      const c = {}; it.forEach(q => c[nm(q)] = (c[nm(q)] || 0) + 1); const ks = Object.keys(c), t = [it.length + '× ' + (ks.length === 1 ? cut(ks[0], 30) : 'Geräte')];
      if (ks.length > 1) ks.slice(0, 3).forEach(k => t.push(cut(c[k] + '× ' + k, 36))); if (ks.length > 4) t.push('…');
      const ad = it.filter(q => MAP[q.lib].dmx && q.uni && q.addr), us = [...new Set(ad.map(q => q.uni))].sort((a, b) => a - b); us.slice(0, 2).forEach(u => { const a = ad.filter(q => q.uni == u).map(q => +q.addr), e = ad.filter(q => q.uni == u).map(q => +q.addr + (+q.ch || MAP[q.lib].ch || 1) - 1); t.push(`DMX ${u}: ${String(Math.min(...a)).padStart(3, '0')}–${String(Math.max(...e)).padStart(3, '0')}`); });
      return { t, b: 0 };
    };
    const ns = M.nodes; ns.forEach(n => { n.L = lines(n); n.w = W; n.h = 7 + n.L.t.length * LH; });
    const cols = [...new Set(ns.map(n => n.col))].sort((a, b) => Math.abs(a) - Math.abs(b) || a - b), byC = {}; cols.forEach(c => byC[c] = ns.filter(n => n.col === c));
    const colH = c => byC[c].reduce((t, n) => t + n.h, 0) + GY * (byC[c].length - 1), HM = Math.max(...cols.map(colH), 20), NB = new Map(ns.map(n => [n.id, n]));
    cols.forEach(c => { const L = byC[c]; L.forEach(n => { const p = n.par && NB.get(n.par); n.want = p && p.cy != null ? p.cy : HM / 2; }); L.sort((a, b) => a.want - b.want || String(a.L.t[0]).localeCompare(String(b.L.t[0])));
      let y = 0; L.forEach(n => { n.y = Math.max(n.want - n.h / 2, y); y = n.y + n.h + GY; }); const over = y - GY - Math.max(HM, 0); if (over > 0) L.forEach(n => n.y -= over); const top = Math.min(...L.map(n => n.y)); if (top < 0) L.forEach(n => n.y -= top); L.forEach(n => n.cy = n.y + n.h / 2); });
    const mn = Math.min(...cols), cmax = Math.max(...cols), WL = (cmax - mn + 1) * W + (cmax - mn) * GX, HL = Math.max(...ns.map(n => n.y + n.h)), m = 10, aw = pw - 2 * m - 8, ah = ph - 2 * m - 52, k = Math.min(aw / WL, ah / HL, 1.5), ox = m + 4 + (aw - WL * k) / 2, oy = m + 34 + (ah - HL * k) / 2;
    ns.forEach(n => n.x = (n.col - mn) * (W + GX));
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}mm" height="${ph}mm"><style>text{font-family:Helvetica,Arial,sans-serif}</style><rect width="${pw}" height="${ph}" fill="#fff"/><rect x="${m}" y="${m}" width="${pw - 2 * m}" height="${ph - 2 * m}" fill="none" stroke="#111" stroke-width=".35"/>`;
    s += `<text x="${m + 4}" y="${m + 11}" font-size="7" font-weight="700" fill="#111">${esc(D.t)}</text><text x="${m + 4}" y="${m + 18}" font-size="3.6" fill="#555">${esc(plan.project_name || '')} · ${esc(plan.name || '')} · Signalfluss nach den Kabeln im Plan, nicht räumlich</text><text x="${m + 4}" y="${m + 25}" font-size="3" fill="#777">${dom === 'ton' ? 'Links Quellen, Mitte Pult, rechts Beschallung.' : 'Links Pult, rechts Leuchten.'} Gleiche Geräte am selben Anschluss sind zusammengefasst.</text>`;
    s += `<g transform="translate(${ox} ${oy}) scale(${k})">`;
    M.edges.forEach(e => { const a = NB.get(e.a), b = NB.get(e.b), cc = (CABLES[e.t] || {}).c || '#555'; let d, mx, my; if (a.col === b.col) { const u = a.cy < b.cy ? a : b, v = u === a ? b : a, x = u.x + W / 2; d = `M${x} ${u.y + u.h} L${x} ${v.y}`; mx = x; my = (u.y + u.h + v.y) / 2; } else { const l = a.col < b.col ? a : b, r = l === a ? b : a, x1 = l.x + W, x2 = r.x, xm = (x1 + x2) / 2; d = `M${x1} ${l.cy} C${xm} ${l.cy} ${xm} ${r.cy} ${x2} ${r.cy}`; mx = xm; my = (l.cy + r.cy) / 2; }
      s += `<path d="${d}" fill="none" stroke="${cc}" stroke-width=".7" opacity=".9"/>`; if (e.n > 1) s += `<rect x="${mx - 4}" y="${my - 2.2}" width="8" height="4.4" rx="1" fill="#fff" stroke="${cc}" stroke-width=".3"/><text x="${mx}" y="${my + 1.1}" font-size="2.8" text-anchor="middle" fill="#222">${e.n}×</text>`; });
    ns.forEach(n => { const root = n.id === M.root; s += `<rect x="${n.x}" y="${n.y}" width="${W}" height="${n.h}" rx="1.5" fill="${root ? '#1f2937' : n.leaf ? '#f1f5f9' : '#fff'}" stroke="#1f2937" stroke-width=".4"/>` + n.L.t.map((t, i) => `<text x="${n.x + 3}" y="${n.y + 5.3 + i * LH}" font-size="${i === 0 ? 3.5 : 3}" ${i === 0 ? 'font-weight="700"' : ''} fill="${root ? '#fff' : i === 0 ? '#111' : '#555'}">${esc(t)}</text>`).join(''); });
    s += '</g>';
    const used = [...new Set(M.edges.map(e => e.t))]; let lx = m + 4; used.forEach(t => { const c = CABLES[t]; if (!c) return; s += `<line x1="${lx}" y1="${ph - m - 6}" x2="${lx + 8}" y2="${ph - m - 6}" stroke="${c.c}" stroke-width=".9"/><text x="${lx + 10}" y="${ph - m - 4.9}" font-size="3" fill="#333">${esc(c.n)}</text>`; lx += 24; });
    if (M.unreached) s += `<text x="${lx + 4}" y="${ph - m - 4.9}" font-size="3" fill="#b45309">${M.unreached} Gerät${M.unreached > 1 ? 'e' : ''} ohne Kabelweg zum Aufbau, nicht dargestellt</text>`;
    return s + `<text x="${pw - m - 4}" y="${ph - m - 3}" font-size="2.8" fill="#777" text-anchor="end">${esc(sheet)}</text></svg>`;
  }
  PL.diagSvg = dom => { const M = diagModel(dom); return M ? diagSvg(dom, M, 297, 210, '1 / 1') : null; };
  function reportTables(o, rep) {
    const on = id => o.layers.includes(id), sub = `${plan.project_name || ''} · ${plan.name || ''}`, out = [];
    if (rep.seats && on('bestuhlung')) { const bl = data.objects.filter(q => q.sb); if (bl.length) {
      const isTb = q => q.sb.kind === 'tables' || q.sb.kind === 'ftables', gname = {}; let gi = 0; bl.forEach(q => { if (q.grp && !gname[q.grp]) gname[q.grp] = 'Gruppe ' + (++gi); });
      const rows = bl.map(q => ({ cells: [q.sb.name || (isTb(q) ? 'Tische' : 'Block'), isTb(q) ? 'Tischbestuhlung' : 'Reihenbestuhlung', q.grp ? gname[q.grp] : '–', isTb(q) ? PL.seat.visTables(q).length : '–', PL.seat.vis(q).length, (data.floors.find(f => f.id === (q.fl || data.floors[0].id)) || {}).name || ''] }));
      const tS = bl.reduce((a, q) => a + PL.seat.vis(q).length, 0), tT = bl.filter(isTb).reduce((a, q) => a + PL.seat.visTables(q).length, 0);
      out.push({ title: 'Bestuhlung', sub, summary: [['Blöcke', bl.length], ['Tische', tT || '–'], ['Stühle', tS], ['Gruppen', gi || '–']], sections: [{ title: 'Blöcke', cols: [{ h: 'Block', w: 18 }, { h: 'Art', w: 16, nb: 1 }, { h: 'Gruppe', w: 10, nb: 1 }, { h: 'Tische', w: 8, a: 'r', nb: 1 }, { h: 'Stühle', w: 8, a: 'r', nb: 1 }, { h: 'Etage', w: 12, nb: 1 }], rows, note: 'Gezählt werden nur Plätze und Tische außerhalb von Sperrzonen und Fluchtwegen.' }] }); } }
    if (rep.cables) { const rows = cabRows().filter(r => on(cLayer(r.c))); if (rows.length) {
      const byT = {}; rows.forEach(r => { const t = byT[r.c.type] || (byT[r.c.type] = { n: 0, len: 0 }); t.n++; t.len += r.need; });
      const ends = c => [c.a, c.b].map(id => { const q = id && objById(id); return q ? tgtName(q) : '–'; }).join(' → ');
      const secs = [{ title: 'Alle Kabel', cols: [{ h: 'Bezeichnung', w: 14 }, { h: 'Steckertyp', w: 14, nb: 1 }, { h: 'Von → Nach', w: 24, nb: 1 }, { h: 'Länge nötig', w: 9, a: 'r', nb: 1 }, { h: 'Lagerlänge', w: 12, a: 'r', nb: 1 }, { h: 'Beschreibung', w: 20, nb: 1 }],
        rows: rows.map(r => ({ cells: [r.c.label || '–', r.sb.n, ends(r.c), fmtM(r.need), CB().fmtL(r.pk.parts), r.c.desc || ''] })) }];
      const pk = cabPack(rows); if (pk.length) secs.push({ title: 'Zu packen aus dem Lager', cols: [{ h: 'Steckertyp', w: 22 }, { h: 'Kabel', w: 8, a: 'r', nb: 1 }, { h: 'Lagerlängen', w: 40, nb: 1 }], rows: pk.map(g => ({ cells: [g.sb.n, g.n, cabCounts(g)] })) });
      out.push({ title: 'Kabelliste', sub, summary: Object.entries(byT).map(([k, t]) => [CABLES[k].n, t.n + ' · ' + Math.round(t.len) + ' m']), sections: secs }); } }
    if (rep.pack) { const c = counts(), ids = Object.keys(c).filter(id => MAP[id]); if (ids.length) {
      const notes = id => [...new Set(data.objects.filter(q => q.lib === id && q.desc).map(q => (q.label ? q.label + ': ' : '') + q.desc))].join(' · ');
      const rows = ids.map(id => MAP[id]).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name)).map(l => ({ cells: [c[l.id], l.name, l.cat, notes(l.id)] }));
      out.push({ title: 'Packliste Geräte', sub, summary: [['Positionen', rows.length], ['Stück', rows.reduce((a, r) => a + r.cells[0], 0)]], sections: [{ title: 'Aus dem Plan', cols: [{ h: 'Anzahl', w: 6, a: 'r' }, { h: 'Gerät', w: 26, nb: 1 }, { h: 'Kategorie', w: 14, nb: 1 }, { h: 'Hinweise', w: 30, nb: 1 }], rows }].concat(accSum().length ? [{ title: 'Zubehör', cols: [{ h: 'Anzahl', w: 6, a: 'r' }, { h: 'Zubehör', w: 40, nb: 1 }], rows: accSum().map(x => ({ cells: [x.q, x.n] })) }] : []) }); } }
    if (rep.patch) data.objects.filter(q => DK(q) && q.patch && (!rep.desks || rep.desks.includes(q.id))).forEach(q => { const t = deskTable(q, sub); if (t) out.push(t); });
    if (rep.dmx) { const all = data.objects.filter(q => MAP[q.lib] && MAP[q.lib].dmx && !q.noaddr), fx = all.filter(q => q.uni && q.addr).sort((a, b) => a.uni - b.uni || a.addr - b.addr); if (all.length) {
      const rows = fx.map(q => { const cf = dmxConflicts(q); return { cells: [q.uni, String(q.addr).padStart(3, '0'), +q.ch || MAP[q.lib].ch || 1, q.label || MAP[q.lib].name, MAP[q.lib].name, cf.length ? 'Überschneidung mit ' + cf.map(tgtName).join(', ') : ''] }; });
      out.push({ title: 'DMX-Patch', sub, summary: [['Geräte', all.length], ['Gepatcht', fx.length], ['Universen', new Set(fx.map(q => q.uni)).size], ['Überschneidungen', rows.filter(r => r.cells[5]).length]], sections: [{ title: 'Adressliste', cols: [{ h: 'Univ.', w: 6 }, { h: 'Adresse', w: 8, nb: 1 }, { h: 'Kanäle', w: 8, a: 'r', nb: 1 }, { h: 'Bezeichnung', w: 22, nb: 1 }, { h: 'Gerät', w: 22, nb: 1 }, { h: 'Hinweis', w: 24, nb: 1 }], rows, note: all.length > fx.length ? (all.length - fx.length) + ' Gerät(e) ohne Universum oder Adresse sind nicht aufgeführt.' : undefined }] }); } }
    if (rep.spk && on('ton') && acx && acx.spk && acx.spk.length && window.AC) {
      out.push({ title: 'Lautsprecher (Beschallung)', sub, summary: [['Positionen', acx.spk.length], ['Boxen', acx.spk.reduce((a, s) => a + (s.n || 1), 0)]], sections: [{ title: 'Positionen', cols: [{ h: 'Modell', w: 20 }, { h: 'Anzahl', w: 6, a: 'r', nb: 1 }, { h: 'Position x / y', w: 14, nb: 1 }, { h: 'Höhe', w: 7, a: 'r', nb: 1 }, { h: 'Ausrichtung', w: 9, a: 'r', nb: 1 }, { h: 'Neigung', w: 8, a: 'r', nb: 1 }],
        rows: acx.spk.map(sp => { const md = AC.byId(sp.m) || { name: sp.m }, p = AC.stackPos(sp, acx.spk); return { cells: [md.name, sp.n || 1, `${fmtD(p[0])} / ${fmtD(p[1])} m`, fmtD(p[2]) + ' m', Math.round(sp.r || 0) + '°', (sp.tilt || 0) + '°'] }; }) }] }); }
    if (rep.pack) { const ds = deckStats(q => on(layerOf(q))); if (ds.decks.length) out.push({ title: 'Podeste und Füße', sub, summary: [['Podeste', ds.decks.reduce((a, x) => a + x.n, 0)], ['Füße gesamt', ds.legs.reduce((a, x) => a + x.n, 0)]], sections: [{ title: 'Podeste', cols: [{ h: 'Anzahl', w: 6, a: 'r' }, { h: 'Podest', w: 24, nb: 1 }, { h: 'Maße', w: 12, nb: 1 }, { h: 'Höhe', w: 8, a: 'r', nb: 1 }], rows: ds.decks.map(x => ({ cells: [x.n, x.name, x.size, x.cm + ' cm'] })) }, { title: 'Füße (Beine) nach Podesthöhe', cols: [{ h: 'Anzahl', w: 6, a: 'r' }, { h: 'Fuß für Podesthöhe', w: 30, nb: 1 }], rows: ds.legs.map(x => ({ cells: [x.n, x.cm + ' cm'] })), note: 'Beine je Modulecke (2 × 1 m); Freiformen: etwa ein Bein je 2 m Kante.' }] }); }
    if (rep.texts) { const tx = data.objects.filter(q => MAP[q.lib] && MAP[q.lib].text && (q.label || q.text) && on(layerOf(q))); if (tx.length) out.push({ title: 'Texte und Hinweise im Plan', sub, summary: [], sections: [{ title: 'Texte', cols: [{ h: 'Text', w: 40 }, { h: 'Ebene', w: 10, nb: 1 }, { h: 'Position', w: 12, nb: 1 }], rows: tx.map(q => ({ cells: [q.label || q.text, LAYER_BY[layerOf(q)].name, `x ${r2(q.x)} / y ${r2(q.y)} m`] })) }] }); }
    return out;
  }
  const camObjs = () => data.objects.filter(q => MAP[q.lib] && window.PL && PL.camsim && PL.camsim.isCam(q, MAP[q.lib]));
  // Kameraperspektiven: Bild je Kamera aus der 3D-Szene, 3 Bilder pro Seite
  let camShotKey = '', camShots = [], camBusy = null;
  async function camShoot(cams) { // Kamerabilder aus der 3D-Szene; gemerkt, solange sich der Plan nicht ändert; nie zwei Läufe gleichzeitig
    const key = JSON.stringify([data.objects, data.settings]);
    if (key === camShotKey && camShots.length) return camShots;
    if (camBusy) { try { await camBusy; } catch (e) { /* weiter */ } if (key === camShotKey) return camShots; }
    camBusy = (async () => {
      const was = v3, out = [];
      try {
        if (!was) set3D(true);
        for (let i = 0; i < 60 && !(window.PL3D && PL3D.S() && PL3D.S().items && PL3D.S().items.size); i++) await new Promise(r => setTimeout(r, 150));
        const S = PL3D.S(); if (S && S.items && PL3D.camsim && PL3D.camsim.shotUrl) cams.forEach(q => { try { if (!S.items.has(q.id)) return; const r = PL3D.camsim.shotUrl(S, q.id, 1280); if (r) out.push({ q, r }); } catch (e) { /* diese Kamera auslassen */ } });
      } catch (e) { /* ohne Kamerabilder weiter */ } finally { try { if (!was) set3D(false); } catch (e) { /* egal */ } }
      camShotKey = out.length ? key : ''; camShots = out; return out;
    })();
    try { return await camBusy; } finally { camBusy = null; }
  }
  async function camPages(pw, ph, toc, plans) {
    const cams = camObjs(); if (!cams.length || !window.PL3D) return [];
    const shots = await camShoot(cams);
    if (!shots.length) return [];
    const pages = [], m = 10, x0 = m + 4, hd = 22, slot = (ph - 2 * m - hd - 8) / 3, tx = 9, nPg = Math.ceil(shots.length / 3); toc.splice(plans, 0, 'Kameraperspektiven');
    for (let k = 0; k < shots.length; k += 3) {
      const grp = shots.slice(k, k + 3);
      pages.push(sheet => {
        let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${pw} ${ph}" width="${pw}mm" height="${ph}mm"><style>text{font-family:Helvetica,Arial,sans-serif}</style><rect width="${pw}" height="${ph}" fill="#fff"/><rect x="${m}" y="${m}" width="${pw - 2 * m}" height="${ph - 2 * m}" fill="none" stroke="#111" stroke-width=".35"/>`;
        s += `<text x="${x0}" y="${m + 9}" font-size="6" font-weight="700" fill="#111">Kameraperspektiven</text><text x="${x0}" y="${m + 15}" font-size="3.2" fill="#555">${esc(plan.project_name || '')} · ${esc(plan.name || '')} · Seite ${k / 3 + 1} von ${nPg}</text>`;
        grp.forEach((g, j) => {
          const sp = g.r.sp, top = m + hd + j * slot, ih = slot - tx - 3, iw = Math.min(pw - 2 * m - 8, ih * g.r.asp), xi = x0 + (pw - 2 * m - 8 - iw) / 2, nm = g.q.label || (MAP[g.q.lib] || {}).name || 'Kamera';
          s += `<image x="${xi}" y="${top}" width="${iw}" height="${iw / g.r.asp}" href="${g.r.url}" xlink:href="${g.r.url}"/><rect x="${xi}" y="${top}" width="${iw}" height="${iw / g.r.asp}" fill="none" stroke="#999" stroke-width=".2"/>`;
          s += `<text x="${xi}" y="${top + iw / g.r.asp + 5}" font-size="3.6" font-weight="700" fill="#111">${esc(nm)}</text><text x="${xi + iw}" y="${top + iw / g.r.asp + 5}" font-size="3" fill="#555" text-anchor="end">${esc(sp.fm.n.replace(/ \(.*/, ''))} · ${Math.round(sp.f)} mm · ${Math.round(sp.h)}° × ${Math.round(sp.v)}° · Schwenk ${Math.round(+g.q.r || 0)}°, Neigung ${Math.round(+g.q.tilt || 0)}°</text>`;
        });
        return s + `<text x="${pw - m - 4}" y="${ph - m - 3}" font-size="2.8" fill="#777" text-anchor="end">${esc(sheet)}</text></svg>`;
      });
    }
    return pages;
  }
  async function buildReportPages(o, rep) {
      await loadLogo();
      let [pw, ph] = PAPER[o.paper]; if (o.land) [pw, ph] = [ph, pw];
      const plans = [], toc = [];
      if (rep.plan) { const specs = o.all ? (isTruss() ? ['top', 'front', 'side'].map(v => ({ view: v })) : data.floors.map(f => ({ floor: f.id }))) : [{}]; specs.forEach(sp => { plans.push(Object.assign({}, o, { legend: false }, sp)); toc.push('Gesamtplan' + (sp.view ? ' – ' + VNAME[sp.view] : sp.floor && data.floors.length > 1 ? ' – ' + (data.floors.find(f => f.id === sp.floor) || {}).name : '')); }); }
      if (rep.perLayer) { const base = ['hintergrund', 'gelaende'].filter(id => o.layers.includes(id)); o.layers.filter(id => !['hintergrund', 'gelaende', 'notiz', 'beschr'].includes(id)).forEach(id => {
        const has = data.objects.some(q => MAP[q.lib] && layerOf(q) === id) || data.cables.some(c => cLayer(c) === id) || (id === 'ton' && acx && acx.spk && acx.spk.length); if (!has) return;
        plans.push(Object.assign({}, o, { legend: false }, { layers: base.concat([id, 'notiz', 'beschr'].filter(x => o.layers.includes(x) || x === id)), sub2: 'Ebene ' + LAYER_BY[id].name, dims: o.dims && id === 'buehne' })); toc.push('Ebene ' + LAYER_BY[id].name); }); }
      if (rep.perCab) { const base = ['hintergrund', 'gelaende'].filter(id => o.layers.includes(id)); Object.keys(CABLES).forEach(kk => {
        const cs = data.cables.filter(c => c.type === kk && o.layers.includes(cLayer(c))); if (!cs.length) return;
        const ls = [...new Set(cs.map(cLayer))];
        if (rep.perLayer && ls.length === 1 && data.cables.filter(c => cLayer(c) === ls[0]).every(c => c.type === kk)) return;
        plans.push(Object.assign({}, o, { legend: false }, { layers: base.concat(ls, ['notiz', 'beschr'].filter(x => o.layers.includes(x))), sub2: 'Kabel ' + CABLES[kk].n, cabOnly: kk, cabOff: false, dims: false })); toc.push('Kabel – ' + CABLES[kk].n); }); }
      const dg = rep.diag ? ['ton', 'licht'].map(d => ({ d, M: diagModel(d) })).filter(x => x.M) : []; dg.forEach(x => toc.push(DIAG[x.d].t));
      if (rep.legend) toc.push('Legende und Stückliste');
      const cards = rep.patch ? data.objects.filter(q => DK(q) && q.patch && (!rep.desks || rep.desks.includes(q.id)) && Object.values(q.patch).some(v => v && (v.label || v.cable || v.to))) : []; cards.forEach(q => toc.push('Pult-Rückseite ' + (q.label || PL.desk.DESKS[DK(q)].name)));
      const tables = reportTables(o, rep), tpages = tables.map(t => sheetPages(t, pw, ph)); tables.forEach(t => toc.push(t.title));
      const camPg = rep.camv ? await camPages(pw, ph, toc, plans.length) : [];
      const n = (rep.cover ? 1 : 0) + camPg.length + plans.length + dg.length + (rep.legend ? 1 : 0) + cards.length + tpages.reduce((a, p) => a + p.length, 0); let i = 0; const list = [];
      if (rep.cover) list.push({ svg: coverSvg(o, rep, toc, (++i) + ' / ' + n), w: pw, h: ph });
      plans.forEach(pl => list.push({ svg: plotSvg(Object.assign(pl, { sheet: (++i) + ' / ' + n, index: 'Bericht' })).html, w: pw, h: ph }));
      camPg.forEach(f => list.push({ svg: f(++i + ' / ' + n), w: pw, h: ph }));
      dg.forEach(x => list.push({ svg: diagSvg(x.d, x.M, pw, ph, (++i) + ' / ' + n), w: pw, h: ph }));
      if (rep.legend) { list.push({ svg: withLayers(o.layers, () => legendSvg(o)), w: pw, h: ph }); i++; }
      cards.forEach(q => list.push({ svg: deskCardSvg(q, pw, ph, (++i) + ' / ' + n), w: pw, h: ph }));
      tpages.forEach(ps => ps.forEach(svg => list.push({ svg, w: pw, h: ph })));
      return list;
  }
  async function exportReport(o, rep, btn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = 'Erzeuge Bericht …';
    try {
      const list = await buildReportPages(o, rep);
      if (!list.length) return showToast('Bitte mindestens einen Inhalt wählen.', 'info');
      deliverPdf(await pagesToPdf(list, rep.title || plan.name), 'Bericht');
    } catch (e) { showToast(e.message || 'Bericht fehlgeschlagen', 'error'); } finally { btn.disabled = false; btn.textContent = old; }
  }
  $('#pl-plot').onclick = () => {
    const camOk = camObjs().length > 0, visL = LAYERS.filter(L => visible(L.id)).map(L => L.id), seats = data.objects.some(q => q.sb), cabs = data.cables.length > 0, spk = !!(acx && acx.spk && acx.spk.length), texts = data.objects.some(q => MAP[q.lib] && MAP[q.lib].text), desks = data.objects.some(q => DK(q) && q.patch), diagOk = !!(diagModel('ton') || diagModel('licht')), dmxOk = data.objects.some(q => MAP[q.lib] && MAP[q.lib].dmx);
    const ck = (id, n, on, dis) => `<label class="pl-chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}> ${n}</label>`;
    const { m } = overlayModal(`<div class="modal-header"><div class="modal-title">Exportieren</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form cb-modal ex-form">
        <div class="segmented" id="ex-mode" style="margin-bottom:12px"><button type="button" class="segmented-item active" data-x="plot">Plot (maßstäblich)</button><button type="button" class="segmented-item" data-x="report">Bericht (mit Text und Listen)</button><button type="button" class="segmented-item" data-x="seat">Bestuhlungsplan</button><button type="button" class="segmented-item" data-x="v3d">3D-Bilder</button></div>
        <div class="ex-grid"><div class="ex-side"><section class="ex-sec"><div class="ex-st">Format</div>
        <div class="pl-pl-grid">
          <div class="form-group"><label class="form-label">Papier</label><select class="form-input" id="pp-paper">${Object.keys(PAPER).map(p => `<option ${p === 'A3' ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Ausrichtung</label><select class="form-input" id="pp-land"><option value="1">Quer</option><option value="0">Hoch</option></select></div>
          ${isTruss() ? `<div class="form-group"><label class="form-label">Ansicht</label><select class="form-input" id="pp-view">${VIEWS.map(([k, n]) => `<option value="${k}">${n === 'Oben' ? 'Draufsicht' : n === 'Vorne' ? 'Vorderansicht' : 'Seitenansicht'}</option>`).join('')}</select></div>` : data.floors.length > 1 ? `<div class="form-group"><label class="form-label">Etage</label><select class="form-input" id="pp-floor">${data.floors.map(f => `<option value="${f.id}" ${f.id === data.floor ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></div>` : ''}
          <div class="form-group"><label class="form-label">Maßstab</label><select class="form-input" id="pp-scale"><option value="0">Automatisch</option>${SCALES.map(s => `<option value="${s}">1 : ${s}</option>`).join('')}</select></div>
        </div>
        </section><section class="ex-sec"><div class="ex-st">Auf dem Blatt</div>
        <div class="ex-opts">${ck('pp-title', 'Rahmen und Schriftfeld', true)}${ck('pp-dims', 'Bemaßung (Raum, Bühne, Abstände, Fluchtwege)', true)}${ck('pp-grid', '1-m-Raster', false)}${ck('pp-cab', 'Kabel', true, !cabs)}${ck('pp-all', 'Alle ' + (isTruss() ? 'Ansichten' : 'Etagen'), true, !isTruss() && data.floors.length < 2)}</div><div class="ex-leg">${ck('pp-legend', 'Legende und Stückliste', true)}<select class="form-input" id="pp-lsize" title="Größe der Legende"><option value="xs">Sehr klein</option><option value="s" selected>Klein</option><option value="m">Mittel</option></select></div>
</section><section class="ex-sec"><div class="ex-st">Ebenen<span class="ex-act"><button type="button" class="btn btn-ghost btn-sm" data-ex="all">Alle</button><button type="button" class="btn btn-ghost btn-sm" data-ex="vis">Wie im Plan</button></span></div>
        <div class="ex-layers">${LAYERS.map(L => `<label class="pl-chk ex-l"><input type="checkbox" value="${L.id}" ${visL.includes(L.id) ? 'checked' : ''}><i style="background:${L.color}"></i>${esc(L.name)}</label>`).join('')}</div>
                </section><section class="ex-sec" id="ex-rep" hidden>
          <div class="ex-st">Bericht</div>
          <div class="pl-pl-grid"><div class="form-group"><label class="form-label">Titel</label><input class="form-input" id="rp-title" value="${esc(plan.name || '')}"></div><div class="form-group"><label class="form-label">Untertitel</label><input class="form-input" id="rp-sub" value="${esc(plan.project_name || '')}"></div></div>
          <div class="form-group" id="ex-rep-txt"><label class="form-label">Beschreibung und Hinweise (erscheint auf dem Deckblatt)</label><textarea class="form-input" id="rp-text" rows="4" placeholder="z. B. Aufbauzeiten, Ansprechpartner, Besonderheiten der Location"></textarea></div>
          <div class="ex-opts" id="ex-rep-opts">${ck('rp-cover', 'Deckblatt mit Kennzahlen und Inhalt', true)}${ck('rp-plan', 'Gesamtplan', true)}${ck('rp-perlayer', 'Jede Ebene als eigenes Blatt', true)}${ck('rp-percab', 'Jeder Kabeltyp als eigenes Blatt', cabs, !cabs)}${ck('rp-seats', 'Bestuhlung (Blöcke, Tische, Stühle)', seats, !seats)}${ck('rp-cables', 'Kabelliste und Kabel-Packliste', cabs, !cabs)}${ck('rp-pack', 'Packliste Geräte mit Hinweisen', true)}${ck('rp-diag', 'Aufbau-Diagramme Ton und Licht (Signalfluss)', true, !diagOk)}${ck('rp-camv', 'Kameraperspektiven (3 pro Seite)', camOk, !camOk)}${ck('rp-patch', 'Patch und Pult-Rückseiten', desks, !desks)}${ck('rp-dmx', 'DMX-Patch (Adressliste)', dmxOk, !dmxOk)}${data.objects.filter(q => DK(q) && q.patch).map(q => `<label class="pl-chk" style="margin-left:22px"><input type="checkbox" class="rp-desk" value="${q.id}" checked> eigene Seite: ${esc(q.label || PL.desk.nameOf(DK(q), q))}</label>`).join('')}${ck('rp-spk', 'Lautsprecher aus der Beschallung', spk, !spk)}${ck('rp-texts', 'Texte im Plan', false, !texts)}</div>
        </section></div>
        <div class="ex-main"><div id="pp-warn" class="pl-warn" hidden></div>
        <div class="pl-prev" id="pp-prev"></div>
        <div class="form-hint" id="ex-hint"></div></div></div>
        <div id="ex-3d" class="ex-3d" hidden></div>
      </div>
      <div class="modal-footer ex-foot"><button type="button" class="btn btn-ghost" data-close>Schließen</button><span class="ex-sp"></span><button type="button" class="btn btn-secondary" id="pp-svg">SVG</button><button type="button" class="btn btn-secondary" id="pp-dxf" title="Wände, Türen, Fenster, Flächen und Objekte als DXF (mm) für CAD-Programme">DXF</button><button type="button" class="btn btn-secondary" id="pp-iso" title="Ganzer Plan als Isometrie-Bild (3D, Parallelperspektive)">Isometrie</button><button type="button" class="btn btn-secondary" id="pp-print">Drucken …</button><button type="button" class="btn btn-primary" id="pp-pdf">PDF speichern</button></div>`);
    m.querySelector('.modal').style.maxWidth = 'min(1220px, 96vw)';
    let mode = 'plot', cur, repTok = 0, repT = 0;
    const q = s => m.querySelector(s), val = s => (q(s) || {}).value, on = s => !!(q(s) && q(s).checked && !q(s).disabled);
    const layers = () => [...m.querySelectorAll('.ex-l input:checked')].map(i => i.value);
    const opts = () => ({ paper: val('#pp-paper'), land: val('#pp-land') === '1', scale: +val('#pp-scale'), title: on('#pp-title') && mode !== 'seat', grid: on('#pp-grid'), cabOff: !!q('#pp-cab') && !q('#pp-cab').checked, dims: on('#pp-dims'), legend: on('#pp-legend') && mode !== 'seat', lsize: val('#pp-lsize') || 's', pub: mode === 'seat', pubTitle: val('#rp-title'), pubSub: val('#rp-sub'), all: on('#pp-all'), view: val('#pp-view') || 'top', floor: val('#pp-floor') || data.floor, layers: layers() });
    const rep = () => ({ title: val('#rp-title'), sub: val('#rp-sub'), text: val('#rp-text'), desks: [...m.querySelectorAll('.rp-desk')].length ? [...m.querySelectorAll('.rp-desk:checked')].map(x => x.value) : undefined, cover: on('#rp-cover'), plan: on('#rp-plan'), perLayer: on('#rp-perlayer'), perCab: on('#rp-percab'), legend: on('#pp-legend'), seats: on('#rp-seats'), cables: on('#rp-cables'), spk: on('#rp-spk'), texts: on('#rp-texts'), pack: on('#rp-pack'), patch: on('#rp-patch'), diag: on('#rp-diag'), camv: on('#rp-camv'), dmx: on('#rp-dmx') });
    let x3 = null, was3 = null;
    const ensure3d = async () => {
      if (x3) return; x3 = 1; if (!window.PL3D) { q('#ex-3d').innerHTML = '<div class="form-hint">3D ist nicht verfügbar.</div>'; return; }
      q('#ex-3d').innerHTML = '<div class="form-hint">3D-Ansicht wird vorbereitet …</div>'; was3 = v3; if (!v3) set3D(true);
      for (let i = 0; i < 60 && !(PL3D.S && PL3D.S() && PL3D.S().box && PL3D.S().items && PL3D.S().items.size); i++) await new Promise(r => setTimeout(r, 150));
      await new Promise(r => setTimeout(r, 400));
      const mo = new MutationObserver(() => { if (!document.body.contains(m)) { mo.disconnect(); if (PL3D.exp.panelStop) PL3D.exp.panelStop(); if (!was3 && v3) set3D(false); } }); mo.observe(document.body, { childList: true });
      try { PL3D.exp.panel(q('#ex-3d'), { info: () => ({ name: plan.name || 'Plan', project: plan.project_name || '' }), toast: showToast }); } catch (e) { q('#ex-3d').innerHTML = '<div class="form-hint">3D-Bilder ließen sich nicht vorbereiten: ' + esc(e.message) + '</div>'; }
    };
    const draw = () => {
      if (mode === 'v3d') { q('.ex-grid').hidden = true; q('#ex-3d').hidden = false; ['#pp-svg', '#pp-dxf', '#pp-iso', '#pp-print', '#pp-pdf'].forEach(x => { q(x).hidden = true; }); ensure3d(); return; }
      q('.ex-grid').hidden = false; q('#ex-3d').hidden = true; q('#pp-pdf').hidden = false;
      const o = opts(); cur = plotSvg(o); if (mode === 'report') { const tk = ++repTok; q('#pp-prev').classList.add('multi'); clearTimeout(repT); repT = setTimeout(async () => { try { const L = await buildReportPages(Object.assign({}, o), rep()); if (tk !== repTok) return; q('#pp-prev').innerHTML = L.length ? L.map((p, i) => `<div class="pg"><span>Seite ${i + 1} / ${L.length}</span>${withDefs(p.svg)}</div>`).join('') : '<div class="form-hint">Nichts gewählt.</div>'; } catch (e) { q('#pp-prev').innerHTML = '<div class="form-hint">Vorschau ging nicht: ' + esc(e.message || '') + '</div>'; } }, 250); q('#pp-prev').innerHTML = '<div class="form-hint">Bericht wird aufgebaut …</div>'; } else { q('#pp-prev').classList.remove('multi'); q('#pp-prev').innerHTML = cur.html; } const w = q('#pp-warn'); w.hidden = cur.fits; w.textContent = cur.fits ? '' : 'Bei diesem Maßstab passt der Plan nicht aufs Blatt – wähle einen kleineren Maßstab oder ein größeres Papier.';
      q('#ex-rep').hidden = mode === 'plot'; q('#ex-rep-txt').hidden = q('#ex-rep-opts').hidden = mode !== 'report'; q('#pp-svg').hidden = q('#pp-print').hidden = q('#pp-dxf').hidden = q('#pp-iso').hidden = mode === 'report';
      if (mode === 'report') { const r = rep(), parts = [r.cover && 'Deckblatt', r.plan && 'Gesamtplan', r.perLayer && 'Ebenenblätter', r.legend && 'Legende', r.seats && 'Bestuhlung', r.cables && 'Kabelliste', r.spk && 'Lautsprecher', r.texts && 'Texte'].filter(Boolean); q('#ex-hint').textContent = 'Bericht als PDF: ' + (parts.join(', ') || 'nichts gewählt') + '. Die Vorschau zeigt alle Seiten. Listen kommen im gewählten Papierformat dazu.'; }
      else if (mode === 'seat') q('#ex-hint').textContent = 'Bestuhlungsplan für Gäste und Veranstalter: nur Raum, Bühne, Bestuhlung und Fluchtwege, mit Titel, Logo und Platzzahlen. Ebenen oben anpassbar.';
      else q('#ex-hint').textContent = '„PDF speichern“ erzeugt den Plan inklusive kleiner Legende auf einem Blatt. Zum Plotter: „Drucken“, Seitenränder „Keine“, Skalierung 100 %. Ausgegeben werden die oben gewählten Ebenen.';
    };
    m.addEventListener('change', draw);
    m.querySelector('#ex-mode').addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; mode = b.dataset.x; if (mode === 'report') { const pa = m.querySelector('#pp-paper'), pl = m.querySelector('#pp-land'); if (pa) pa.value = 'A4'; if (pl) pl.value = '0'; } const ck2 = (id, v) => { const c = m.querySelector(id); if (c) c.checked = v; }; if (mode === 'seat') { const pub = ['hintergrund', 'gelaende', 'buehne', 'bestuhlung', 'fluchtweg']; m.querySelectorAll('.ex-l input').forEach(i => { i.checked = pub.includes(i.value); }); ck2('#pp-dims', false); ck2('#pp-legend', false); m.querySelector('#pp-land').value = '1'; } else { ck2('#pp-legend', true); if (mode === 'plot') { ck2('#pp-dims', true); m.querySelectorAll('.ex-l input').forEach(i => { i.checked = visL.includes(i.value); }); } } m.querySelectorAll('#ex-mode [data-x]').forEach(x => x.classList.toggle('active', x === b)); draw(); });
    m.addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (!b) return; m.querySelectorAll('.ex-l input').forEach(i => { i.checked = b.dataset.ex === 'all' || visL.includes(i.value); }); draw(); });
    draw(); loadLogo().then(l => { if (l) draw(); });
    q('#pp-print').onclick = () => {
      const o = opts(); let [pw, ph] = PAPER[o.paper]; if (o.land) [pw, ph] = [ph, pw];
      const root = document.createElement('div'); root.id = 'plot-root'; root.innerHTML = cur.html;
      const st = document.createElement('style'); st.id = 'plot-style'; st.textContent = `@page{size:${pw}mm ${ph}mm;margin:0}@media print{html,body{background:#fff!important;height:auto!important;overflow:visible!important}body>*:not(#plot-root):not(svg){display:none!important}#plot-root{display:block!important;position:static}#plot-root svg{width:${pw}mm;height:${ph}mm;display:block}}`;
      document.head.appendChild(st); document.body.appendChild(root);
      const done = () => { root.remove(); st.remove(); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); setTimeout(() => window.print(), 80);
    };
    q('#pp-pdf').onclick = e => mode === 'report' ? exportReport(opts(), rep(), e.currentTarget) : exportPdf(opts(), e.currentTarget);
    q('#pp-iso').onclick = async () => { // Isometrie: 3D bei Bedarf öffnen, Bild erzeugen
      if (!window.PL3D) { showToast('3D ist nicht verfügbar.', 'error'); return; } const was = v3; if (!was) set3D(true);
      for (let i = 0; i < 40 && !(window.PL3D.S && window.PL3D.S() && window.PL3D.S().box && window.PL3D.S().items && window.PL3D.S().items.size); i++) await new Promise(r => setTimeout(r, 150));
      await new Promise(r => setTimeout(r, 400)); try { await PL3D.exp.exportIso(PL3D.S(), 2); } catch (e) { showToast('Isometrie ging nicht: ' + e.message, 'error'); } if (!was) set3D(false);
    };
    q('#pp-dxf').onclick = async () => {
      const lay = new Set(layers()), U = 1000, out = [], names = new Set(), OPENS = /^(door|doorA|doorD|doorS|doorG|gate|win1|win2|window)$/, f = n => (+n).toFixed(1);
      const pl = (ly, pts, closed) => { names.add(ly); out.push('0', 'POLYLINE', '8', ly, '66', '1', '70', closed ? '1' : '0'); pts.forEach(p => out.push('0', 'VERTEX', '8', ly, '10', f(p[0] * U), '20', f(-p[1] * U), '30', '0')); out.push('0', 'SEQEND', '8', ly); };
      const txt = (ly, x, y, h, t) => { names.add(ly); out.push('0', 'TEXT', '8', ly, '10', f(x * U), '20', f(-y * U), '40', f(h * U), '1', String(t).replace(/[\r\n]+/g, ' ')); };
      const rect = o => { const c = Math.cos((o.r || 0) * Math.PI / 180), sn = Math.sin((o.r || 0) * Math.PI / 180), hw = o.w / 2, hh = o.h / 2; return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [o.x + x * c - y * sn, o.y + x * sn + y * c]); };
      let n = 0;
      data.objects.forEach(o => {
        if (!onFl(o) || !MAP[o.lib] || !lay.has(layerOf(o))) return; const l = MAP[o.lib];
        if (isWallObj(o)) { pl(o.inv ? 'RAUMGRENZE' : 'WAENDE', rect(o), true); n++; return; }
        if (l.text) { if (o.text || o.t) txt('BESCHRIFTUNG', o.x, o.y, .25, o.text || o.t); return; }
        if (o.poly && o.poly.length > 2) { pl(OPENS.test(o.lib) ? 'TUEREN' : 'FLAECHEN', o.poly, true); n++; return; }
        pl(/^(door|doorA|doorD|doorS|doorG|gate)$/.test(o.lib) ? 'TUEREN' : /^(win1|win2|window)$/.test(o.lib) ? 'FENSTER' : l.area ? 'FLAECHEN' : 'OBJEKTE', rect(o), true); n++;
        if (!l.area && !OPENS.test(o.lib) && o.name) txt('BESCHRIFTUNG', o.x, o.y, .12, o.name);
      });
      if (!n) { showToast('Nichts zu exportieren (Ebenen prüfen)', 'error'); return; }
      const colors = { WAENDE: 7, RAUMGRENZE: 8, TUEREN: 3, FENSTER: 5, FLAECHEN: 4, OBJEKTE: 1, BESCHRIFTUNG: 2 };
      const head = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(names.size)];
      names.forEach(nm => head.push('0', 'LAYER', '2', nm, '70', '0', '62', String(colors[nm] || 7), '6', 'CONTINUOUS'));
      head.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
      const dxf = head.concat(out, ['0', 'ENDSEC', '0', 'EOF']).join('\r\n') + '\r\n';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dxf], { type: 'application/dxf' })); a.download = await exportName({ plan: PLAN_ID, art: 'Plan DXF', ext: 'dxf' }, fileBase()); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    q('#pp-svg').onclick = async () => { const s = withDefs(cur.html); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); a.download = await exportName({ plan: PLAN_ID, art: 'Plan SVG', ext: 'svg' }, fileBase()); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  };


  // ───────── Leuchtendatenbank, Auto-Patch, Belegungspläne (Licht & Ton) ─────────
  let fixtures = [];
  const fxName = f => (f.manufacturer ? f.manufacturer + ' ' : '') + f.model;
  async function loadFixtures() { try { fixtures = await api.get('/api/light-fixtures'); } catch (e) { fixtures = []; } if (tab === 'obj') renderPanel(); }
  loadFixtures();
  const AIN = new Set(['mic', 'micHand', 'micSet', 'di', 'guitar', 'bass', 'keys', 'epiano', 'upright', 'piano', 'drums', 'perc', 'dj', 'wlrack']);
  const AOUT = new Set(['wedge', 'floorM', 'iem', 'pa', 'pa2', 'sub', 'sub2', 'array', 'side', 'column', 'delay', 'topS', 'topL', 'subCard', 'intercom']);
  const AOUT_T = { wedge: 'Monitor', floorM: 'Monitor', iem: 'In-Ear', pa: 'PA', pa2: 'PA', sub: 'Sub', sub2: 'Sub', array: 'PA', side: 'Side-Fill', column: 'PA', delay: 'Delay', topS: 'PA', topL: 'PA', subCard: 'Sub', intercom: 'Intercom' };
  function fxPanel(o, l) {
    if (!l.dmx) return '';
    const f = fixtures.find(x => x.id === o.fx);
    return `<div class="pl-ptitle" style="margin-top:12px">Leuchte</div><label>Aus Datenbank<input class="form-input" id="pr-fx" list="pl-fxl" autocomplete="off" value="${esc(f ? fxName(f) : '')}" placeholder="${fixtures.length ? 'Suchen …' : 'Datenbank leer'}"></label><datalist id="pl-fxl">${fixtures.map(x => `<option value="${esc(fxName(x))}"></option>`).join('')}</datalist>` +
      (f ? `<label>DMX-Mode<select class="form-input" id="pr-fm">${f.modes.map(m => `<option value="${esc(m.name)}" ${m.name === o.fm ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label><div class="pl-hint">${[f.watts && f.watts + ' W', f.kg && f.kg + ' kg'].filter(Boolean).join(' · ')}</div>` : '') +
      `<div class="pl-row"><button class="btn btn-ghost btn-sm" id="pr-fxdb">Leuchtendatenbank …</button></div>`;
  }
  function audPanel(o) {
    const inn = AIN.has(o.lib), out = AOUT.has(o.lib); if (!inn && !out) return '';
    return `<div class="pl-ptitle" style="margin-top:12px">Ton-Belegung</div>` + (inn ? `<div class="pl-2"><label>Kanal<input class="form-input" id="pr-ach" type="number" min="1" value="${o.ach || ''}"></label><label>Stagebox / Port<input class="form-input" id="pr-abox" value="${esc(o.abox || '')}" maxlength="30" placeholder="z. B. SB1-3"></label></div>
      <label>Quelle<input class="form-input" id="pr-asrc" value="${esc(o.asrc || '')}" maxlength="40" placeholder="z. B. Gesang Lead"></label><label>Mikrofon / DI<input class="form-input" id="pr-amic" value="${esc(o.amic || '')}" maxlength="40" placeholder="z. B. SM58"></label><label class="pl-chk"><input type="checkbox" id="pr-aph" ${o.aph ? 'checked' : ''}> 48 V Phantom</label>`
      : `<div class="pl-2"><label>Weg / Out<input class="form-input" id="pr-aout" value="${esc(o.aout || '')}" maxlength="20" placeholder="z. B. Mix 3"></label><label>Bemerkung<input class="form-input" id="pr-anote" value="${esc(o.anote || '')}" maxlength="40"></label></div>`);
  }
  $('#pl-panel').addEventListener('change', e => {
    const o = objById([...sel][0]), t = e.target.id; if (!o) return;
    if (t === 'pr-fx') {
      const f = fixtures.find(x => fxName(x) === e.target.value.trim());
      if (f) { o.fx = f.id; const m = f.modes[0]; o.fm = m.name; o.ch = m.ch; o.pw = f.watts || undefined; o.kgo = f.kg || undefined; } else if (!e.target.value.trim()) { delete o.fx; delete o.fm; delete o.pw; delete o.kgo; } else return;
      commit(); refresh(o);
    } else if (t === 'pr-fm') { const f = fixtures.find(x => x.id === o.fx), m = f && f.modes.find(x => x.name === e.target.value); if (m) { o.fm = m.name; o.ch = m.ch; commit(); refresh(o); } }
    else if (t === 'pr-aph') { o.aph = e.target.checked || undefined; commit(); markDirty(); } else if (t === 'pr-occ') { if (e.target.checked) o.occ = true; else delete o.occ; commit(); markDirty(); if (window.PL3D && PL3D.rebuild) PL3D.rebuild(); } else if (t === 'pr-pnv') { if (e.target.checked) delete o.pnv; else o.pnv = false; commit(); markDirty(); if (window.PL3D && PL3D.rebuild) PL3D.rebuild(); }
  });
  $('#pl-panel').addEventListener('input', e => {
    const o = objById([...sel][0]), t = e.target.id; if (!o) return;
    if (t === 'pr-pn') { const v = e.target.value.trim(); if (v) o.pn = v; else { delete o.pn; delete o.pnv; } const cb = $('#pr-pnv'); if (cb) { cb.disabled = !v; if (v) cb.checked = o.pnv !== false; } clearTimeout(window._plc); window._plc = setTimeout(() => { commit(); markDirty(); if (window.PL3D && PL3D.rebuild) PL3D.rebuild(); }, 400); return; }
    const m = { 'pr-ach': 'ach', 'pr-abox': 'abox', 'pr-asrc': 'asrc', 'pr-amic': 'amic', 'pr-aout': 'aout', 'pr-anote': 'anote' }[t]; if (!m) return;
    o[m] = t === 'pr-ach' ? (parseInt(e.target.value) || '') : e.target.value; clearTimeout(window._plc); window._plc = setTimeout(() => { commit(); renderLists(); }, 500);
  });
  $('#pl-panel').addEventListener('click', e => {
    if (e.target.closest('#pr-fxdb, #pl-fxdb')) openFxDb();
    else if (e.target.closest('[data-act="openlight"]')) openLight();
    else if (e.target.closest('#pl-autopatch')) autoPatch();
    else if (e.target.closest('#pl-autoch')) autoChannels();
    else if (e.target.closest('#pl-sheet-l')) exportSheet('licht', e.target.closest('button'));
    else if (e.target.closest('#pl-sheet-t')) exportSheet('ton', e.target.closest('button'));
  });
  // Licht-Patch: alle Leuchten in einer Tabelle, feste Adressen bleiben, der Rest wird neu verteilt
  function lightPatchDialog() {
    const fxs = () => data.objects.filter(o => MAP[o.lib] && MAP[o.lib].dmx && !o.noaddr), chOf = o => +o.ch || MAP[o.lib].ch || 1, isFix = o => o.afix && o.uni && o.addr;
    const { m } = overlayModal(`<div class="modal-header"><div class="modal-title">Licht-Patch</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form cb-modal"><div class="pd-bar"><button class="btn btn-primary btn-sm" id="lp-dist">Neu verteilen</button><button class="btn btn-secondary btn-sm" id="lp-open">Nur offene ergänzen</button><button class="btn btn-ghost btn-sm" id="lp-clear">Adressen lösen</button></div>
      <div class="pd-bar"><label class="pl-chk">Reihenfolge<select class="form-input pl-wt" id="lp-ord"><option value="x">Plan: links → rechts</option><option value="y">Plan: oben → unten</option><option value="n">Name</option></select></label><label class="pl-chk">Start-Universum<input class="form-input pl-wt" id="lp-u0" type="number" min="1" max="63" value="1" style="width:64px"></label><label class="pl-chk">Lücke<input class="form-input pl-wt" id="lp-gap" type="number" min="0" max="64" value="0" style="width:64px"> Kanäle</label></div>
      <div id="lp-sum" class="pl-hint"></div><div id="lp-body"></div><div class="pl-hint">Feste Adressen (Schloss) bleiben beim Verteilen unverändert, alle anderen werden um sie herum neu vergeben. Wer eine Adresse von Hand einträgt, bekommt sie automatisch fest.</div></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Schließen</button></div>`);
    m.querySelector('.modal').style.maxWidth = '860px';
    const q = s => m.querySelector(s), nm = o => o.label || MAP[o.lib].name;
    const draw = () => {
      const fx = fxs().slice().sort((a, b) => (a.uni && a.addr ? 0 : 1) - (b.uni && b.addr ? 0 : 1) || a.uni - b.uni || a.addr - b.addr || (a.x - b.x));
      const use = {}; fx.forEach(o => { if (o.uni && o.addr) use[o.uni] = (use[o.uni] || 0) + chOf(o); }); const open = fx.filter(o => !(o.uni && o.addr)).length, bad = fx.filter(o => o.addr && (dmxConflicts(o).length || +o.addr + chOf(o) - 1 > 512)).length;
      q('#lp-sum').innerHTML = (Object.keys(use).length ? Object.keys(use).map(u => `Universum ${u}: ${use[u]} von 512 Kanälen`).join(' · ') : 'Noch nichts gepatcht.') + (open ? ` · <b>${open} ohne Adresse</b>` : '') + (bad ? ` · <b style="color:var(--red-text)">${bad} mit Konflikt</b>` : '');
      q('#lp-body').innerHTML = `<table class="pl-patch lp-tab"><thead><tr><th>Gerät</th><th>Ch</th><th>Uni</th><th>Adr</th><th>Ende</th><th title="Adresse fest">Fest</th><th title="Bestand, nicht auf der Packliste">Bestand</th></tr></thead><tbody>${fx.map(o => { const c = o.addr && (dmxConflicts(o).length || +o.addr + chOf(o) - 1 > 512); return `<tr data-id="${o.id}" class="${c ? 'bad' : ''}"><td>${esc(nm(o))}${o.label ? ` <span class="muted">${esc(MAP[o.lib].name)}</span>` : ''}</td><td><input class="form-input" data-f="ch" type="number" min="1" max="512" value="${chOf(o)}"></td><td><input class="form-input" data-f="uni" type="number" min="1" value="${o.uni || ''}"></td><td><input class="form-input" data-f="addr" type="number" min="1" max="512" value="${o.addr || ''}"></td><td>${o.addr ? String(+o.addr + chOf(o) - 1).padStart(3, '0') : ''}</td><td><input type="checkbox" data-f="afix" ${o.afix ? 'checked' : ''}></td><td><input type="checkbox" data-f="bst" ${o.bst ? 'checked' : ''}></td></tr>`; }).join('')}</tbody></table>`;
    };
    const done = msg => { commit(); refresh(); draw(); if (msg) showToast(msg, 'success'); };
    q('#lp-body').addEventListener('change', e => {
      const f = e.target.dataset.f, tr = e.target.closest('tr'), o = tr && objById(tr.dataset.id); if (!f || !o) return; const v = e.target.type === 'checkbox' ? e.target.checked : parseInt(e.target.value) || '';
      if (f === 'ch') o.ch = v || 1; else if (f === 'uni') { o.uni = v; if (o.uni && o.addr) o.afix = 1; } else if (f === 'addr') { o.addr = v ? Math.min(512, v) : ''; if (o.uni || o.addr) { if (!o.uni) o.uni = 1; if (o.addr) o.afix = 1; } } else if (f === 'afix') { if (v) o.afix = 1; else delete o.afix; } else if (f === 'bst') { if (v) { o.bst = 1; if (o.uni && o.addr) o.afix = 1; } else delete o.bst; }
      commit(); refresh(); setTimeout(draw, 0);
    });
    const sorter = () => { const k = q('#lp-ord').value; return k === 'y' ? (a, b) => (a.y - b.y) || (a.x - b.x) : k === 'n' ? (a, b) => nm(a).localeCompare(nm(b), 'de', { numeric: true }) : (a, b) => (a.x - b.x) || (a.y - b.y); };
    q('#lp-dist').onclick = () => {
      const all = fxs(), fixed = all.filter(isFix), free = all.filter(o => !isFix(o)).sort(sorter()); if (!free.length) return showToast('Alles hat schon eine feste Adresse.', 'info');
      const gap = Math.max(0, parseInt(q('#lp-gap').value) || 0); let u = Math.max(1, parseInt(q('#lp-u0').value) || 1), a = 1, n = 0;
      free.forEach(o => { delete o.uni; delete o.addr; });
      free.forEach(o => { const c = chOf(o); for (let g = 0; g < 400; g++) { if (a + c - 1 > 512) { u++; a = 1; } const hit = fixed.find(f => f.uni == u && +f.addr <= a + c - 1 && +f.addr + chOf(f) - 1 >= a); if (hit) { a = +hit.addr + chOf(hit); continue; } o.uni = u; o.addr = a; a += c + gap; n++; break; } });
      done(n + ' Leuchten verteilt, ' + fixed.length + ' feste bleiben.');
    };
    q('#lp-open').onclick = () => { m.querySelectorAll('input').forEach(i => i.blur()); const t = fxs().filter(o => !(o.uni && o.addr)); if (!t.length) return showToast('Alle haben schon eine Adresse.', 'info'); autoPatchList(t.sort(sorter())); done(t.length + ' ergänzt.'); };
    q('#lp-clear').onclick = () => { fxs().filter(o => !isFix(o)).forEach(o => { delete o.uni; delete o.addr; }); done('Adressen gelöst, feste bleiben.'); };
    draw();
  }
  function autoPatchList(todo) {
    const fx = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].dmx && !o.noaddr), used = {};
    fx.filter(o => o.uni && o.addr).forEach(o => { (used[o.uni] = used[o.uni] || []).push([+o.addr, +o.addr + (+o.ch || MAP[o.lib].ch || 1) - 1]); });
    todo.forEach(o => {
      const n = +o.ch || MAP[o.lib].ch || 1;
      for (let u = 1; u < 64; u++) { const iv = (used[u] = used[u] || []).sort((a, b) => a[0] - b[0]); let a = 1; for (const [s, e] of iv) { if (a + n - 1 < s) break; a = Math.max(a, e + 1); } if (a + n - 1 <= 512) { o.uni = u; o.addr = a; iv.push([a, a + n - 1]); break; } }
    });
  }
  function autoPatch() {
    const fx = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].dmx && !o.noaddr).sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const todo = fx.filter(o => !(o.uni && o.addr)); if (!todo.length) return showToast('Alle Leuchten haben schon eine Adresse.', 'info');
    const used = {}; fx.filter(o => o.uni && o.addr).forEach(o => { (used[o.uni] = used[o.uni] || []).push([+o.addr, +o.addr + (+o.ch || 1) - 1]); });
    todo.forEach(o => {
      const n = +o.ch || MAP[o.lib].ch || 1;
      for (let u = 1; u < 64; u++) { const iv = (used[u] = used[u] || []).sort((a, b) => a[0] - b[0]); let a = 1; for (const [s, e] of iv) { if (a + n - 1 < s) break; a = Math.max(a, e + 1); } if (a + n - 1 <= 512) { o.uni = u; o.addr = a; iv.push([a, a + n - 1]); break; } }
    });
    commit(); refresh(); showToast(todo.length + ' Leuchten gepatcht (links→rechts, oben→unten).', 'success');
  }
  function autoChannels() {
    const s = (a, b) => (a.x - b.x) || (a.y - b.y), ins = data.objects.filter(o => AIN.has(o.lib)).sort(s), outs = data.objects.filter(o => AOUT.has(o.lib) && !o.aout).sort(s);
    let n = Math.max(0, ...ins.map(o => +o.ach || 0)); let c = 0; ins.filter(o => !o.ach).forEach(o => { o.ach = ++n; c++; });
    let k = 0; outs.forEach(o => { o.aout = (AOUT_T[o.lib] === 'Monitor' || AOUT_T[o.lib] === 'In-Ear' ? 'Mix ' : 'Out ') + (++k); });
    if (!c && !k) return showToast('Alles ist schon nummeriert.', 'info'); commit(); refresh(); showToast(`${c} Eingangskanäle, ${k} Ausgänge nummeriert (Bühne links → rechts).`, 'success');
  }
  function sheetsBlock() {
    const fx = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].dmx), ai = data.objects.filter(o => AIN.has(o.lib)), ao = data.objects.filter(o => AOUT.has(o.lib));
    let h = `<div class="pl-ptitle" style="margin-top:20px">Ton-Belegung</div>`;
    h += `<div class="pl-hint" style="margin:0 0 8px">${ai.length} Eingänge · ${ao.length} Ausgänge im Plan</div>`;
    h += `<div class="pl-row">${ai.length || ao.length ? '<button class="btn btn-secondary btn-sm" id="pl-autoch">Ton nummerieren</button>' : ''}<button class="btn btn-primary btn-sm" id="pl-sheet-t" ${ai.length || ao.length ? '' : 'disabled'}>Ton (PDF)</button></div>`;
    return h;
  }
  // Datenbank-Dialog
  function openFxDb() {
    const { m } = overlayModal(`<div class="modal-header"><div class="modal-title">Leuchtendatenbank</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form cb-modal"><div class="form-hint" style="margin:0 0 8px">Modelle mit DMX-Modes (Kanäle), Leistung und Gewicht. Im Plan wählst du die Leuchte am Objekt; Kanäle, Watt und kg werden übernommen. „Im Netz suchen“ lässt Claude die Daten aus dem Datenblatt holen – bitte kurz prüfen.</div>
        <div class="pl-pl-grid"><input class="form-input" id="fx-q" placeholder="Suchen …"><input class="form-input" id="fx-web" placeholder="Modell, z. B. Robe Spiider"><button type="button" class="btn btn-secondary btn-sm" id="fx-lookup">Im Netz suchen</button></div>
        <div id="fx-form" hidden></div><div id="fx-list" class="pl-smlist"></div></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" id="fx-new">Neue Leuchte</button><button type="button" class="btn btn-primary" data-close>Fertig</button></div>`);
    m.querySelector('.modal').style.maxWidth = '860px';
    const TYPES = ['par', 'bar', 'spot', 'wash', 'beam', 'hybrid', 'strobe', 'blinder', 'haze', 'dimmer', 'pixel', 'other'];
    const list = () => { const q = m.querySelector('#fx-q').value.toLowerCase().trim(); const rows = fixtures.filter(f => !q || fxName(f).toLowerCase().includes(q) || (f.type || '').includes(q));
      m.querySelector('#fx-list').innerHTML = rows.map(f => `<div class="fx-row" data-id="${f.id}"><div class="pl-smname"><b>${esc(fxName(f))}</b><span>${esc(f.type || '')}${f.watts ? ' · ' + f.watts + ' W' : ''}${f.kg ? ' · ' + f.kg + ' kg' : ''} · ${f.modes.map(x => esc(x.name) + (/\d\s*(kanal|ch)/i.test(x.name) ? '' : ' (' + x.ch + ' Ch)')).join(' · ')}</span></div><button class="btn btn-ghost btn-sm fx-edit">Bearbeiten</button><button class="btn btn-ghost btn-sm fx-del" style="color:var(--danger)">Löschen</button></div>`).join('') || '<div class="muted" style="padding:12px">Nichts gefunden.</div>'; };
    const form = (f) => { f = f || { modes: [{ name: '', ch: '' }] }; const fm = m.querySelector('#fx-form'); fm.hidden = false; fm.dataset.id = f.id || '';
      fm.innerHTML = `<div class="pl-2"><label>Hersteller<input class="form-input" id="ff-man" value="${esc(f.manufacturer || '')}"></label><label>Modell<input class="form-input" id="ff-model" value="${esc(f.model || '')}"></label></div>
        <div class="pl-2"><label>Typ<select class="form-input" id="ff-type">${TYPES.map(t => `<option ${t === (f.type || 'other') ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Leistung (W)<input class="form-input" id="ff-w" type="number" value="${f.watts || ''}"></label></div>
        <div class="pl-2"><label>Gewicht (kg)<input class="form-input" id="ff-kg" type="number" step="0.1" value="${f.kg || ''}"></label><label>Hinweis<input class="form-input" id="ff-notes" value="${esc(f.notes || '')}"></label></div>
        <label>DMX-Modes (je Zeile: Name = Kanäle)<textarea class="form-input" id="ff-modes" rows="4">${f.modes.map(x => x.name ? x.name + ' = ' + x.ch : '').filter(Boolean).join('\n')}</textarea></label>
        <div class="pl-row"><button class="btn btn-primary btn-sm" id="ff-save">Speichern</button><button class="btn btn-ghost btn-sm" id="ff-cancel">Abbrechen</button></div>`; fm.dataset.src = f.source || ''; };
    list(); m.querySelector('#fx-q').addEventListener('input', list); m.querySelector('#fx-new').onclick = () => form();
    m.addEventListener('click', async e => {
      const row = e.target.closest('[data-id]'); const id = row && row.dataset.id;
      if (e.target.closest('.fx-edit')) form(fixtures.find(f => f.id === id));
      else if (e.target.closest('.fx-del')) { if (!await askConfirm('Leuchte aus der Datenbank löschen?')) return; await api.del('/api/light-fixtures/' + id); await loadFixtures(); list(); }
      else if (e.target.closest('#ff-cancel')) m.querySelector('#fx-form').hidden = true;
      else if (e.target.closest('#ff-save')) {
        const fm = m.querySelector('#fx-form'), v = s => fm.querySelector(s).value;
        const modes = v('#ff-modes').split('\n').map(l => { const mm = l.match(/^(.*?)\s*[=:]\s*(\d+)\s*(?:ch|k)?\s*$/i); return mm ? { name: mm[1].trim(), ch: +mm[2] } : null; }).filter(Boolean);
        const body = { manufacturer: v('#ff-man'), model: v('#ff-model'), type: v('#ff-type'), watts: v('#ff-w'), kg: v('#ff-kg'), notes: v('#ff-notes'), source: fm.dataset.src || 'manuell', modes };
        try { if (fm.dataset.id) await api.put('/api/light-fixtures/' + fm.dataset.id, body); else await api.post('/api/light-fixtures', body); await loadFixtures(); fm.hidden = true; list(); showToast('Gespeichert', 'success'); } catch (er) { showToast(er.message || 'Speichern fehlgeschlagen', 'error'); }
      }
      else if (e.target.closest('#fx-lookup')) {
        const q = m.querySelector('#fx-web').value.trim(); if (!q) return showToast('Modell eingeben.', 'info'); const b = e.target.closest('button'); b.disabled = true; b.textContent = 'Suche …';
        try { const r = await api.post('/api/light-fixtures/lookup', { query: q }); if (!r.found) showToast('Nichts Verlässliches gefunden – bitte manuell eintragen.', 'warning', 5000); else { form(Object.assign({}, r, { source: 'ki' })); showToast('Gefunden – bitte kurz prüfen und speichern.', 'success'); } }
        catch (er) { showToast(er.message || 'Suche fehlgeschlagen', 'error'); } finally { b.disabled = false; b.textContent = 'Im Netz suchen'; }
      }
    });
  }
  // Belegungsplan als PDF (Tabellen werden wie der Plan als Bild eingebettet)
  function sheetPages(spec, W = 297, H = 210) {
    const M = 10, X0 = M + 4, TW = W - 2 * M - 8, RH = 6.4, date = new Date().toLocaleDateString('de-DE');
    const pages = []; let svg = '', y = 0;
    const head = first => { svg = `<rect width="${W}" height="${H}" fill="#fff"/><rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}" fill="none" stroke="#111" stroke-width=".35"/>`;
      if (first) { svg += `<text x="${X0}" y="${M + 10}" font-size="6.5" font-weight="700" fill="#111">${esc(spec.title)}</text><text x="${X0}" y="${M + 16}" font-size="3.4" fill="#555">${esc(spec.sub)}</text>`; y = M + 22; }
      else { svg += `<text x="${X0}" y="${M + 7}" font-size="3.6" font-weight="700" fill="#111">${esc(spec.title)}</text><text x="${W - M - 4}" y="${M + 7}" font-size="3.2" fill="#666" text-anchor="end">${esc(spec.sub)}</text>`; y = M + 12; } };
    const flush = () => { pages.push(svg); };
    const need = h => { if (y + h > H - M - 9) { flush(); head(false); return true; } return false; };
    const trunc = (t, w) => { t = String(t == null ? '' : t); const n = Math.max(2, Math.floor(w / 1.75)); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    head(true);
    if (spec.summary && spec.summary.length) { const bw = TW / spec.summary.length; svg += spec.summary.map((s, i) => `<rect x="${X0 + i * bw}" y="${y}" width="${bw - 3}" height="13" fill="#f3f4f6" stroke="#d6d9de" stroke-width=".2"/><text x="${X0 + i * bw + 3}" y="${y + 5}" font-size="2.9" fill="#666">${esc(s[0])}</text><text x="${X0 + i * bw + 3}" y="${y + 10.8}" font-size="4.6" font-weight="700" fill="#111">${esc(s[1])}</text>`).join(''); y += 18; }
    (spec.sections || []).forEach(sec => {
      need(8 + 7 + RH); svg += `<text x="${X0}" y="${y + 4.5}" font-size="4" font-weight="700" fill="#111">${esc(sec.title)}</text>`; y += 7;
      if (sec.bars) { sec.bars.forEach(b => { need(RH); svg += `<text x="${X0}" y="${y + 4.4}" font-size="3.1" fill="#222">${esc(b.label)}</text><rect x="${X0 + 34}" y="${y + 1.2}" width="120" height="3.6" fill="#eceef1"/><rect x="${X0 + 34}" y="${y + 1.2}" width="${Math.min(1, b.v / b.max) * 120}" height="3.6" fill="${b.v > b.max ? '#dc2626' : '#3b82f6'}"/><text x="${X0 + 158}" y="${y + 4.4}" font-size="3.1" fill="#555">${esc(b.text)}</text>`; y += RH; }); y += 3; return; }
      const tot = sec.cols.reduce((s, c) => s + c.w, 0); let cx = X0; const xs = sec.cols.map(c => { const x = cx; cx += TW * c.w / tot; return x; }); const cw = sec.cols.map(c => TW * c.w / tot);
      const hdr = () => { svg += `<rect x="${X0 - 1}" y="${y}" width="${TW + 2}" height="${RH}" fill="#1f2937"/>` + sec.cols.map((c, i) => `<text x="${c.a === 'r' ? xs[i] + cw[i] - 2 : xs[i] + 1}" y="${y + 4.4}" font-size="3" font-weight="700" fill="#fff" ${c.a === 'r' ? 'text-anchor="end"' : ''}>${esc(c.h)}</text>`).join(''); y += RH; };
      hdr();
      sec.rows.forEach((r, ri) => { if (need(RH)) hdr(); const bad = r.bad; svg += `<rect x="${X0 - 1}" y="${y}" width="${TW + 2}" height="${RH}" fill="${bad ? '#fee2e2' : ri % 2 ? '#f6f7f9' : '#fff'}"/>` + r.cells.map((t, i) => { const c = sec.cols[i]; return `<text x="${c.a === 'r' ? xs[i] + cw[i] - 2 : xs[i] + 1}" y="${y + 4.4}" font-size="3.1" fill="${bad ? '#991b1b' : '#111'}" ${i === 0 && !c.nb ? 'font-weight="700"' : ''} ${c.a === 'r' ? 'text-anchor="end"' : ''}>${esc(trunc(t, cw[i] - 2))}</text>`; }).join(''); y += RH; });
      svg += `<line x1="${X0 - 1}" y1="${y}" x2="${X0 + TW + 1}" y2="${y}" stroke="#1f2937" stroke-width=".3"/>`; y += 3;
      if (sec.note) { need(6); svg += `<text x="${X0}" y="${y + 3.5}" font-size="3" fill="#92400e">${esc(sec.note)}</text>`; y += 7; }
      y += 3;
    });
    flush();
    return pages.map((p, i) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm"><style>text{font-family:Helvetica,Arial,sans-serif}</style>${p}<text x="${X0}" y="${H - M - 3}" font-size="2.8" fill="#777">Stand ${date}</text><text x="${W - M - 4}" y="${H - M - 3}" font-size="2.8" fill="#777" text-anchor="end">Seite ${i + 1} / ${pages.length}</text></svg>`);
  }
  const posOf = o => { const p = o.on && objById(o.on); return p ? (p.label || MAP[p.lib].name) : (o.label ? '' : '') || (MAP[o.lib].cat === 'Truss & Rigging' ? '' : `x ${r2(o.x)} / y ${r2(o.y)} m`); };
  function sheetSpec(kind) {
    const sub = `${plan.project_name || ''} · ${plan.name || ''}`;
    if (kind === 'licht') {
      const fx = data.objects.filter(o => MAP[o.lib] && MAP[o.lib].dmx), f = o => fixtures.find(x => x.id === o.fx);
      const nm = o => o.label || MAP[o.lib].name, watts = o => +o.pw || (f(o) && f(o).watts) || 0, kg = o => +o.kgo || (f(o) && f(o).kg) || +MAP[o.lib].kg || 0;
      const pat = fx.filter(o => o.uni && o.addr).sort((a, b) => a.uni - b.uni || a.addr - b.addr), open = fx.filter(o => !(o.uni && o.addr));
      const unis = [...new Set(pat.map(o => +o.uni))].sort((a, b) => a - b);
      const row = o => ({ bad: dmxConflicts(o).length > 0 || (+o.addr + (+o.ch || 1) - 1) > 512, cells: [`${o.uni}.${String(o.addr).padStart(3, '0')}`, String(+o.addr + (+o.ch || 1) - 1).padStart(3, '0'), o.ch || 1, nm(o), f(o) ? fxName(f(o)) : MAP[o.lib].name, o.fm || '', posOf(o), watts(o) || '', kg(o) ? r2(kg(o)) : ''] });
      const cols = [{ h: 'Uni.Adr', w: 9 }, { h: 'Ende', w: 7 }, { h: 'Ch', w: 5, a: 'r' }, { h: 'Bezeichnung', w: 18, nb: 1 }, { h: 'Gerät / Modell', w: 24, nb: 1 }, { h: 'Mode', w: 14 }, { h: 'Position', w: 16 }, { h: 'W', w: 6, a: 'r' }, { h: 'kg', w: 6, a: 'r' }];
      cols.forEach((c, i) => { if (i > 0) c.nb = 1; });
      const sections = [];
      if (unis.length) sections.push({ title: 'DMX-Auslastung', bars: unis.map(u => { const used = pat.filter(o => +o.uni === u).reduce((s, o) => s + (+o.ch || 1), 0); return { label: 'Universum ' + u, v: used, max: 512, text: `${used} / 512 Kanäle · ${pat.filter(o => +o.uni === u).length} Geräte` }; }) });
      unis.forEach(u => sections.push({ title: 'Universum ' + u, cols, rows: pat.filter(o => +o.uni === u).map(row), note: pat.filter(o => +o.uni === u).some(o => dmxConflicts(o).length) ? 'Rot markierte Zeilen überschneiden sich oder gehen über Kanal 512 hinaus.' : '' }));
      if (open.length) sections.push({ title: 'Ohne Adresse', cols, rows: open.map(o => ({ cells: ['–', '', o.ch || MAP[o.lib].ch || 1, nm(o), f(o) ? fxName(f(o)) : MAP[o.lib].name, o.fm || '', posOf(o), watts(o) || '', kg(o) ? r2(kg(o)) : ''] })), note: 'Diese Geräte sind noch nicht gepatcht (Plan → Listen → Auto-Patch).' });
      return { title: 'Belegungsplan Licht (DMX)', sub, summary: [['Leuchten', fx.length], ['Universen', unis.length || '–'], ['Kanäle gesamt', fx.reduce((s, o) => s + (+o.ch || MAP[o.lib].ch || 1), 0)], ['Leistung', watts_total(fx, watts)], ['Gewicht', r2(fx.reduce((s, o) => s + kg(o), 0)) + ' kg']], sections };
    }
    const ins = data.objects.filter(o => AIN.has(o.lib)).sort((a, b) => (+a.ach || 9999) - (+b.ach || 9999) || a.x - b.x), outs = data.objects.filter(o => AOUT.has(o.lib)).sort((a, b) => String(a.aout || 'zz').localeCompare(String(b.aout || 'zz'), 'de', { numeric: true }) || a.x - b.x);
    const sections = [];
    if (ins.length) sections.push({ title: 'Eingangsliste', cols: [{ h: 'Kanal', w: 6 }, { h: 'Quelle', w: 22, nb: 1 }, { h: 'Mikrofon / DI', w: 18, nb: 1 }, { h: '48 V', w: 5, nb: 1 }, { h: 'Stagebox / Port', w: 14, nb: 1 }, { h: 'Element im Plan', w: 18, nb: 1 }, { h: 'Position', w: 16, nb: 1 }], rows: ins.map(o => ({ cells: [o.ach || '–', o.asrc || o.label || '', o.amic || '', o.aph ? 'ja' : '', o.abox || '', MAP[o.lib].name, `x ${r2(o.x)} / y ${r2(o.y)} m`] })), note: ins.some(o => !o.ach) ? 'Einige Eingänge haben noch keine Kanalnummer (Plan → Listen → Ton nummerieren).' : '' });
    if (outs.length) sections.push({ title: 'Ausgänge / Wege', cols: [{ h: 'Weg', w: 8 }, { h: 'Ziel', w: 24, nb: 1 }, { h: 'Typ', w: 10, nb: 1 }, { h: 'Element im Plan', w: 20, nb: 1 }, { h: 'Bemerkung', w: 24, nb: 1 }, { h: 'Position', w: 16, nb: 1 }], rows: outs.map(o => ({ cells: [o.aout || '–', o.label || MAP[o.lib].name, AOUT_T[o.lib] || '', MAP[o.lib].name, o.anote || '', `x ${r2(o.x)} / y ${r2(o.y)} m`] })) });
    const boxes = data.objects.filter(o => o.lib === 'stagebox' || o.lib === 'multi');
    return { title: 'Belegungsplan Ton', sub, summary: [['Eingangskanäle', ins.length], ['Ausgänge / Wege', outs.length], ['Phantom (48 V)', ins.filter(o => o.aph).length], ['Stageboxen', boxes.length]], sections };
  }
  const watts_total = (fx, w) => { const t = fx.reduce((s, o) => s + w(o), 0); return t ? (t >= 1000 ? r2(t / 1000) + ' kW' : t + ' W') : '–'; };
  async function exportSheet(kind, btn) {
    const spec = sheetSpec(kind); if (!spec.sections.length) return showToast('Noch nichts zu drucken.', 'info');
    const old = btn.textContent; btn.disabled = true; btn.textContent = 'Erzeuge …';
    try {
      const pages = []; for (const s of sheetPages(spec)) { const a = await svgToJpeg(s, 297, 210, 200); pages.push(Object.assign(a, { wmm: 297, hmm: 210 })); }
      const blob = buildPdf(pages, spec.title), url = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = url; el.download = await exportName({ plan: PLAN_ID, art: kind === 'licht' ? 'Belegung Licht' : 'Belegung Ton', ext: 'pdf' }, fileBase() + ' – Belegung'); el.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) { showToast(e.message || 'PDF fehlgeschlagen', 'error'); } finally { btn.disabled = false; btn.textContent = old; }
  }

  // ───────── Location-Presets ─────────
  async function openPresets() {
    let list = []; try { list = await api.get('/api/plan-presets'); } catch (e) { return showToast(e.message, 'error'); }
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Location-Presets</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form cb-modal">
        <div class="form-group"><label class="form-label">Aktuellen Plan als Preset speichern</label>
          <input class="form-input" id="ps-name" maxlength="80" placeholder="z. B. Stadthalle Musterstadt" value="">
          <div class="form-hint">Hallen, Gelände und Standardaufbauten, die du immer wieder brauchst.</div></div>
        <div class="form-group"><label class="pl-chk"><input type="radio" name="ps-scope" value="all" checked> Ganzer Plan</label> &nbsp; <label class="pl-chk"><input type="radio" name="ps-scope" value="sel" ${sel.size ? '' : 'disabled'}> Nur Auswahl (${sel.size})</label>
          <button type="button" class="btn btn-primary btn-sm" id="ps-save" style="margin-left:12px">Speichern</button></div>
        <div class="pl-ptitle" style="margin-top:18px">Gespeicherte Presets</div>
        <div id="ps-list">${presetRows(list)}</div>
      </div>`);
    m.querySelector('.modal').style.maxWidth = '560px';
    const reload = async () => { try { list = await api.get('/api/plan-presets'); m.querySelector('#ps-list').innerHTML = presetRows(list); } catch (e) { } };
    m.querySelector('#ps-save').onclick = async () => {
      const name = m.querySelector('#ps-name').value.trim(); if (!name) return showToast('Bitte einen Namen eingeben.', 'warning');
      const only = m.querySelector('input[name=ps-scope]:checked').value === 'sel';
      const pick = a => only ? a.filter(x => sel.has(x.id)) : a;
      const body = { name, kind: plan.kind, data: JSON.parse(JSON.stringify({ objects: pick(data.objects), cables: pick(data.cables), dims: pick(data.dims) })) };
      if (!body.data.objects.length && !body.data.cables.length) return showToast('Der Plan ist noch leer.', 'warning');
      try { await api.post('/api/plan-presets', body); showToast('Preset gespeichert', 'success'); m.querySelector('#ps-name').value = ''; reload(); }
      catch (e) { if (e.message && /schon/.test(e.message) && await askConfirm('„' + name + '“ gibt es schon. Überschreiben?')) { try { await api.post('/api/plan-presets', Object.assign(body, { overwrite: true })); showToast('Preset aktualisiert', 'success'); reload(); } catch (e2) { showToast(e2.message, 'error'); } } else if (!/schon/.test(e.message || '')) showToast(e.message, 'error'); }
    };
    m.querySelector('#ps-list').addEventListener('click', async e => {
      const b = e.target.closest('button[data-act]'); if (!b) return; const id = b.dataset.id;
      if (b.dataset.act === 'del') { if (!await askConfirm('Preset löschen?')) return; try { await api.del('/api/plan-presets/' + id); reload(); } catch (er) { showToast(er.message, 'error'); } return; }
      try { const pr = await api.get('/api/plan-presets/' + id); insertPreset(pr.data); close(); showToast(`„${pr.name}“ eingefügt – Tipp: Ebene „Gelände & Halle“ sperren, dann stört sie beim Arbeiten nicht.`, 'success', 6000); } catch (er) { showToast(er.message, 'error'); }
    });
  }
  const presetRows = list => list.length ? list.map(p => `<div class="pl-pk" style="display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13.5px">${esc(p.name)}</div><div class="muted" style="font-size:12px">${p.kind === 'truss' ? 'Truss' : 'Site'} · ${p.objects} Objekte${p.cables ? ', ' + p.cables + ' Kabel' : ''}</div></div><button class="btn btn-secondary btn-sm" data-act="ins" data-id="${p.id}">Einfügen</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="del" data-id="${p.id}">Löschen</button></div>`).join('') : '<div class="pl-hint">Noch keine Presets.</div>';
  function insertPreset(d) {
    const map = {}, nsel = new Set();
    (d.objects || []).forEach(o => { const n = JSON.parse(JSON.stringify(o)); n.id = map[o.id] = uid(); if (MAP[n.lib]) { data.objects.push(n); nsel.add(n.id); } });
    (d.cables || []).forEach(c => { const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.a = c.a && map[c.a] || null; n.b = c.b && map[c.b] || null; data.cables.push(n); nsel.add(n.id); });
    (d.dims || []).forEach(x => { const n = JSON.parse(JSON.stringify(x)); n.id = uid(); data.dims.push(n); nsel.add(n.id); });
    sel = nsel; commit(); fit(); refresh();
  }
  $('#pl-presets').onclick = openPresets;

  // Gitter-Muster (in Weltkoordinaten)
  const gridDefs = `<pattern id="pAbbr" width=".3" height=".3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".3" height=".3" fill="rgba(250,204,21,.18)"/><path d="M0 0H.3" stroke="#d4a900" stroke-width=".05"/></pattern><pattern id="pGridFine" width=".1" height=".1" patternUnits="userSpaceOnUse"><path d="M.1 0H0V.1" fill="none" stroke="#e3e6eb" stroke-width=".006"/></pattern><pattern id="pGridMinor" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#cfd4dc" stroke-width=".02"/></pattern><pattern id="pGridMajor" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#b3bac5" stroke-width=".04"/></pattern>`;
  // Handy: reine Ansicht (js/plan-view.js). Gelesen wird aus denselben Daten, geschrieben wird nichts.
  function mountView() {
    const spk = id => acx && (acx.spk || []).find(s => 'spk:' + s.id === id), rfd = id => acx && acx.rf && (acx.rf.dev || []).find(d => 'rfd:' + d.id === id), nm = o => o.label || (MAP[o.lib] || {}).name || 'Objekt', sName = s => s.name || ((window.AC && AC.byId(s.m)) || {}).name || 'Lautsprecher';
    const at = id => { const o = id && objById(id); return o ? nm(o) : 'offen'; }, cOf = id => data.cables.find(c => c.id === id), m2 = v => (Math.round(v * 100) / 100).toLocaleString('de-DE') + ' m', shown = o => MAP[o.lib] && onFl(o) && visible(layerOf(o));
    const VN = { top: 'Draufsicht' };
    PLVIEW.mount({
      svg, listName: 'Inhalt', view: () => data.view, move: v => { Object.assign(data.view, v); world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.z})`); }, redraw: () => render(), fit: () => { if (v3) PL3D.fit(); else fit(); },
      hit: el => { const s = el.closest('[data-spk]'), r = el.closest('[data-rfd]'), g = el.closest('[data-id]'); if (s) return 'spk:' + s.dataset.spk; if (r) return 'rfd:' + r.dataset.rfd; if (!g) return null; const i = g.dataset.id; return objById(i) || cOf(i) ? i : null; },
      select: id => { sel = new Set(id && (objById(id) || cOf(id)) ? [id] : []); spkSel = id && spk(id) ? id.slice(4) : null; rfSel = id && rfd(id) ? id.slice(4) : null; if (!v3) render(); },
      pos: id => { const o = objById(id) || spk(id) || rfd(id); if (v3) return null; if (o) return vw === 'top' ? [o.x, o.y] : null; const c = cOf(id); if (!c) return null; const p = cablePts(c); return p[Math.floor(p.length / 2)]; },
      info: id => {
        const s = spk(id), r = rfd(id), c = cOf(id), o = !s && !r && objById(id);
        if (s) { const m = (window.AC && AC.byId(s.m)) || {}; return { t: sName(s), s: 'Lautsprecher', rows: [['Modell', m.name], ['Anzahl', s.n > 1 ? s.n : ''], ['Höhe', m2(s.z != null ? s.z : m.z || 0)], ['Drehung', Math.round(s.r || 0) + '°'], ['Neigung', s.tilt != null ? s.tilt + '°' : ''], ['Delay', s.d ? s.d + ' ms' : '']] }; }
        if (r) return { t: r.name || 'Funk', s: 'Funkplanung', rows: [['Modell', ((acx.rf.models || []).find(q => q.id === r.m) || {}).name], ['Kanäle', r.n]] };
        if (c) { let L = '', st = ''; try { L = fmtM(cableLen(c)); st = CB().fmtL(cabPick(c).parts); } catch (e) { /* ohne Lagerdaten */ } return { t: c.label || 'Kabel ' + (CABLES[c.type] || CABLES.dmx).n, s: 'Kabel', rows: [['Typ', (CABLES[c.type] || CABLES.dmx).n], ['Von', at(c.a)], ['Nach', at(c.b)], ['Länge mit Reserve', L], ['Aus dem Lager', st]] }; }
        if (!o) return null; const l = MAP[o.lib] || {}, n = data.cables.filter(x => x.a === o.id || x.b === o.id).length, f = data.floors.find(x => x.id === o.fl);
        return { t: nm(o), s: (LAYER_BY[layerOf(o)] || {}).name || '', rows: [['Gerät', o.label ? l.name : ''], ['Größe', l.text ? '' : m2(o.w || 0) + ' × ' + m2(o.h || 0)], ['Höhe über Boden', zOf(o) ? m2(zOf(o)) : ''], ['Drehung', o.r ? Math.round(o.r) + '°' : ''], ['DMX', o.uni && o.addr ? 'Universum ' + o.uni + ', Adresse ' + o.addr : ''], ['Kabel', n || ''], ['Inhalt', Array.isArray(l.contents) ? l.contents.join(', ') : ''], ['Hängt an', o.on ? at(o.on) : ''], ['Stockwerk', data.floors.length > 1 && f ? f.name : ''], ['Notiz', o.note || o.lnote || '']] };
      },
      list: () => { const L = data.objects.filter(shown).map(o => ({ id: o.id, t: nm(o), s: o.label ? MAP[o.lib].name : m2(o.w || 0) + ' × ' + m2(o.h || 0), g: (LAYER_BY[layerOf(o)] || {}).name })); if (acx && acxOn() && visible('ton')) (acx.spk || []).forEach(s => L.push({ id: 'spk:' + s.id, t: sName(s), s: 'Lautsprecher', g: LAYER_BY.ton.name })); data.cables.filter(c => onFl(c) && visible(cLayer(c))).forEach(c => { let s = ''; try { s = fmtM(cableLen(c)); } catch (e) { /* egal */ } L.push({ id: c.id, t: c.label || at(c.a) + ' → ' + at(c.b), s: (CABLES[c.type] || CABLES.dmx).n + ' ' + s, g: 'Kabel' }); }); const ord = LAYERS.map(l => l.name).concat('Kabel'); return L.sort((a, b) => ord.indexOf(a.g) - ord.indexOf(b.g) || a.t.localeCompare(b.t, 'de', { numeric: true })); },
      layers: () => { const u = new Set(data.objects.filter(o => MAP[o.lib]).map(layerOf).concat(data.cables.map(cLayer), data.dims.length ? ['notiz'] : [], (data.bg || []).length ? ['hintergrund'] : [], acx && acx.spk && acx.spk.length ? ['ton'] : [])); return LAYERS.filter(l => u.has(l.id)).map(l => ({ id: l.id, name: l.name, color: l.color, on: visible(l.id) })); },
      setLayer: (id, on) => { (data.layers[id] = data.layers[id] || {}).v = on; render(); if (window.PL3D && PL3D.isOpen()) PL3D.rebuild(); },
      chips: () => v3 ? [] : [{ n: 'Stockwerk', v: data.floor, opts: isTruss() ? [] : data.floors.map(f => [f.id, f.name]), set: id => { setFloor(id); fit(); render(); } }, { n: 'Ansicht', v: vw, opts: isTruss() ? VIEWS.map(([k, n]) => [k, VN[k] || n]) : [], set: k => { setView(k); fit(); render(); } }],
      buttons: () => [{ k: 'cube', n: v3 ? '2D' : '3D', on: v3, run: () => set3D(!v3) }, { k: 'pdf', n: 'PDF', run: () => $('#pl-plot').click() }]
    });
  }
  load().then(() => { if (plan && window.PLVIEW) mountView(); if (/[?&]export=1/.test(location.search)) setTimeout(() => { const b = $('#pl-plot'); b && b.click(); }, 500); });
})();
