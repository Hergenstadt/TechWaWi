// Kabel & Material: Bedienung (seit 3.71)
(function () {
  initSidebar('cables');
  const $ = (s, r = document) => r.querySelector(s);
  const q = new URLSearchParams(location.search);
  const S = { data: null, tab: 'items', cls: '', boxFilter: q.get('box') || '', locFilter: '', search: '', project: q.get('project') || '', projects: null, locations: null, viewBox: null, out: [], log: [], loss: [], cats: null, pend: new Map(), pendP: new Map(), timer: null, flushing: null };
  const ro = () => getPerm('cables') < 2 && getPerm('scan') < 2;
  const act = { out: 'Entnehmen', return: 'Zurück', in: 'Hinzufügen', loss: 'Schwund', count: 'Zählen' };
  const MIC = { Tape: 'tape', Befestigung: 'wrench', Verbrauch: 'box', Beschriftung: 'tag', Sonstiges: 'box' };
  const num = (v) => parseInt(v, 10) || 0;
  const LEN_SPLIT = /\s*;\s*|,(?!\d)\s*|\s+/; // „7,5“ = eine Länge, „7, 5“ oder „7 5“ = zwei
  // Ein Anschluss mit Stecker/Buchse-Markierung und optionaler Zahl (Y-Kabel)
  const connIcon = (key) => { const x = ((S.data && S.data.connectors) || []).find(k => k.key === key); const ic = x && x.icon; return catIcon(ic && ICONS[ic] ? ic : key); };
  const endIco = (conn, gender, count) => `<span class="cb-end" title="${esc(conn)}">${connIcon(conn)}${gender ? `<i class="cb-g ${gender === 'M' ? 'm' : 'f'}"></i>` : ''}${Number(count) > 1 ? `<b class="cb-n">${Number(count)}×</b>` : ''}</span>`;
  const adaptIco = (i) => `<span class="cb-adapt">${endIco(i.a_conn, i.a_gender, i.a_count)}<span class="cb-arr">→</span>${endIco(i.b_conn, i.b_gender, i.b_count)}</span>`;
  const iconFor = (i) => i.class === 'adapter' ? adaptIco(i) : catIcon(i.icon || (i.class === 'material' ? (MIC[i.kind] || 'box') : 'cable'));
  const CONN = () => Object.fromEntries((S.data && S.data.connectors || []).map(c => [c.key, c.label]));
  const endTxt = (e) => (Number(e.count) > 1 ? e.count + '× ' : '') + (CONN()[e.conn] || e.conn) + (e.gender === 'M' ? ' Stecker' : e.gender === 'F' ? ' Buchse' : '');

  // ── Grundbausteine ──
  function cbModal(html, w) {
    const r = overlayModal(html); const md = r.m.querySelector('.modal'); md.classList.add('cb-modal'); md.style.maxWidth = (w || 520) + 'px';
    r.m.addEventListener('click', e => { if (e.target === r.m) e.stopImmediatePropagation(); }, true); // Klick daneben schließt nicht
    return r;
  }
  function pk(root) { (root || document).querySelectorAll('select').forEach(s => { if (!s._pk && s.id !== 'cx-loc') { s.dataset.pkTitle = s.dataset.pkTitle || s.getAttribute('aria-label') || 'Auswählen'; enhancePicker(s, 'generic'); } }); }
  const itemById = (id) => S.data.items.find(i => i.id === id);
  const boxById = (id) => S.data.boxes.find(b => b.id === id);
  const boxName = (b) => b.loose ? (b.location_name || 'Lager') + ' · ohne Kiste' : b.name + (b.location_name ? ' · ' + b.location_name : '');
  const sub = (i) => i.class === 'material' ? (i.variant || i.kind) : ([i.variant, i.length_m != null ? String(i.length_m).replace('.', ',') + ' m' : ''].filter(Boolean).join(' · ') || i.kind);
  // Adapter: beide Enden untereinander statt eines langen Satzes; die Länge steht daneben
  const adTitle = (i) => {
    const x = endTxt({ conn: i.a_conn, gender: i.a_gender, count: i.a_count }), y = endTxt({ conn: i.b_conn, gender: i.b_gender, count: i.b_count });
    const len = i.length_m != null ? String(i.length_m).replace('.', ',') + ' m' : '';
    return `<span class="cb-ad2" title="${esc(x + ' → ' + y + (len ? ' · ' + len : ''))}"><span class="cb-ad2-e">${esc(x)}</span><span class="cb-ad2-e cb-ad2-b"><i>→</i><span>${esc(y)}</span></span>${len ? `<small class="cb-ad2-l">${esc(len)}</small>` : ''}</span>`;
  };
  const ttl = (i) => i.class === 'adapter' ? adTitle(i) : esc(sub(i));
  const icoKey = (i) => i.icon || (i.class === 'material' ? (MIC[i.kind] || 'box') : 'cable');
  const ico = (i, sz) => `<span class="cb-ico${sz ? ' ' + sz : ''}" style="--c:${esc(i.color || 'var(--accent)')}">${iconFor(i)}</span>`;
  const UNITS = ['Stück', 'Rolle', 'Packung', 'Set', 'Karton', 'Flasche', 'Paar'];
  const UPL = { Rolle: 'Rollen', Packung: 'Packungen', Set: 'Sets', Karton: 'Kartons', Flasche: 'Flaschen' };
  const unitPl = (u, n) => n === 1 ? u : (UPL[u] || u);
  const hasUnit = (i) => i && i.class === 'material' && i.unit && i.unit !== 'Stück';
  const qtyN = (i, n) => hasUnit(i) ? `${n} ${unitPl(i.unit, n)}` : String(n);
  async function projects() { if (!S.projects) { try { S.projects = await api.get('/api/projects'); } catch (e) { S.projects = []; } } return S.projects; }
  async function locations() { if (!S.locations) { try { S.locations = await api.get('/api/locations'); } catch (e) { S.locations = []; } } return S.locations; }

  async function fetchTab(t) {
    if (t === 'out') S.out = await api.get('/api/cables/outstanding' + (S.project ? '?project_id=' + encodeURIComponent(S.project) : ''));
    else if (t === 'loss') S.loss = await api.get('/api/cables/losses');
    else if (t === 'defect') S.defect = await api.get('/api/cables/defects');
    else if (t === 'packs') S.packs = await api.get('/api/cables/packs');
  }
  async function load() {
    const [d, lc] = await Promise.all([api.get('/api/cables'), api.get('/api/locations').catch(() => [])]);
    S.data = d; S.locations = lc; await projects();
    await fetchTab(S.tab).catch(() => {});
    render();
  }

  // Die Kiste hat meist eine Hauptart (Name „HDMI“ oder überwiegender Inhalt) – die wird bevorzugt
  function primaryKind(boxId) {
    const b = boxById(boxId); if (!b || b.loose) return null;
    const kinds = [...new Set(S.data.items.map(i => i.kind))], nm = (b.name || '').toLowerCase();
    const byName = kinds.filter(k => nm.includes(k.toLowerCase())).sort((a, c) => c.length - a.length)[0];
    if (byName) return byName;
    const tot = {}; S.data.items.forEach(i => { const r = i.boxes.find(x => x.box_id === boxId); if (r && r.qty > 0) tot[i.kind] = (tot[i.kind] || 0) + r.qty; });
    const top = Object.entries(tot).sort((a, c) => c[1] - a[1])[0]; return top ? top[0] : null;
  }
  const lenSort = (a, c) => (a.kind || '').localeCompare(c.kind || '', 'de') || (a.length_m || 0) - (c.length_m || 0) || a.label.localeCompare(c.label, 'de');

  // Auswahl „wohin/woher“: Kisten (passende zuerst) und – ohne Kiste – direkt ein Lagerort
  // Platzhalter „Wo? …“ bleibt als Anzeige, taucht aber nicht als Eintrag in der Liste auf
  const hidePh = (html) => html.replace('<option value="">Wo? Kiste oder Lagerort …</option>', '<option value="" hidden>Wo? Kiste oder Lagerort …</option>');
  function placeOpts(sel, itemId, withHave) {
    const it = itemId ? itemById(itemId) : null;
    const bx = S.data.boxes, real = bx.filter(b => !b.loose), loose = bx.filter(b => b.loose);
    const have = (b) => { if (!withHave || !it) return ''; const r = it.boxes.find(y => y.box_id === b); return ' (' + (r ? r.qty : 0) + ' da)'; };
    const opt = (b) => `<option value="${esc(b.id)}" ${b.id === sel ? 'selected' : ''}>${esc(boxName(b))}${have(b.id)}</option>`;
    const fit = it ? real.filter(b => primaryKind(b.id) === it.kind) : [], rest = real.filter(b => !fit.includes(b));
    const looseLoc = new Set(loose.map(b => b.location_id));
    const o2 = loose.map(opt).join('') + (S.locations || []).filter(l => !looseLoc.has(l.id)).map(l => `<option value="loc:${esc(l.id)}" ${('loc:' + l.id) === sel ? 'selected' : ''}>${esc(l.name)} · ohne Kiste</option>`).join('');
    return `<option value="">Wo? Kiste oder Lagerort …</option>${fit.length ? `<optgroup label="Passende Kisten (${esc(it.kind)})">${fit.map(opt).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="${fit.length ? 'Weitere Kisten' : 'Kisten'}">${rest.map(opt).join('')}</optgroup>` : ''}<optgroup label="Direkt im Lager (ohne Kiste)">${o2}</optgroup>`;
  }
  const whereTxt = (b) => b.loose ? `<a href="#" data-box="${esc(b.box_id)}">Ohne Kiste</a><span class="cb-mut"> · ${esc(b.location_name || '')}</span>` : `<a href="#" data-box="${esc(b.box_id)}">${esc(b.name)}</a>${b.location_name ? `<span class="cb-mut"> · ${esc(b.location_name)}</span>` : ''}`;

  // ── Ansicht & Größe wie bei Artikel/Cases: pro Ansicht eigene Größe ──
  const CB_VIEWS = ['big', 'grid', 'list', 'table'];
  const cbStore = {
    get(k, d) { try { const v = localStorage.getItem('wawi_cb_' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('wawi_cb_' + k, v); } catch (e) {} }
  };
  S.view = CB_VIEWS.includes(cbStore.get('view', 'grid')) ? cbStore.get('view', 'grid') : 'grid';
  const zKey = () => (S.tab === 'items' || S.tab === 'boxes') ? S.view : 'table';
  function applyZoom() {
    const z = +cbStore.get('zoom_' + zKey(), 100) || 100;
    $('#cb-body').style.zoom = z === 100 ? '' : z / 100;
    $('#cb-zoom-in').value = z; $('#cb-zoom-val').textContent = z + ' %';
  }

  // ── Sofort buchen, im Hintergrund speichern ──
  function bump(itemId, boxId, d, proj) {
    const it = itemById(itemId); if (!it) return;
    let r = it.boxes.find(x => x.box_id === boxId);
    if (!r) { const b = boxById(boxId) || {}; r = { box_id: boxId, qty: 0, name: b.name, loose: b.loose, location_id: b.location_id, location_name: b.location_name }; it.boxes.push(r); }
    r.qty = Math.max(0, r.qty + d); it.total = it.boxes.reduce((a, x) => a + x.qty, 0); it.own = Math.max(0, it.total - (it.foreign || 0));
    // Ausbuchen = unterwegs, Einbuchen = zurück: die Anzeige stimmt sofort, nicht erst nach dem Neuladen
    it.out = Math.max(0, (it.out || 0) - d); it.out_mine = Math.max(0, (it.out_mine || 0) - d);
    const b = boxById(boxId); if (b) b.total = S.data.items.reduce((a, i) => a + ((i.boxes.find(x => x.box_id === boxId) || {}).qty || 0), 0);
    const k = itemId + '|' + boxId; S.pend.set(k, (S.pend.get(k) || 0) + d); if (!S.pend.get(k)) S.pend.delete(k);
    if (d < 0) S.pendP.set(k, proj !== undefined ? proj : (S.project || '')); // Entnahme gehört zum gewählten Projekt (leer = frei)
    clearTimeout(S.timer); S.timer = setTimeout(() => flush().catch(() => {}), 500);
    saveState('wait');
  }
  // Kleine Anzeige oben: „Speichert …“ / „Gespeichert“ – so sieht man, ob Buchungen schon auf dem Server sind
  function saveState(st) {
    const el = $('#cb-save'); if (!el) return; clearTimeout(saveState.t);
    el.className = 'cb-save cb-save-' + st;
    el.textContent = st === 'wait' ? 'Speichert …' : st === 'ok' ? 'Gespeichert ✓' : st === 'err' ? 'Nicht gespeichert' : '';
    if (st === 'ok') saveState.t = setTimeout(() => { el.textContent = ''; el.className = 'cb-save'; }, 2500);
  }
  // Einbuchungen gehen gesammelt, Entnahmen je Projekt getrennt
  function pendLines() {
    const inL = [], outs = {};
    S.pend.forEach((d, k) => { const [item_id, box_id] = k.split('|'); if (d > 0) inL.push({ item_id, box_id, qty: d }); else { const p = S.pendP.get(k) || ''; (outs[p] = outs[p] || []).push({ item_id, box_id, qty: -d }); } });
    return { inL, outs };
  }
  function pendReset() { S.pend = new Map(); S.pendP = new Map(); }
  async function flush() {
    clearTimeout(S.timer);
    if (S.flushing) await S.flushing.catch(() => {});
    if (!S.pend.size) return;
    const { inL, outs } = pendLines(); pendReset();
    S.flushing = (async () => {
      try {
        if (inL.length) await api.post('/api/cables/move', { action: 'in', lines: inL });
        for (const p of Object.keys(outs)) await api.post('/api/cables/move', { action: 'out', lines: outs[p], project_id: p || null });
        saveState(S.pend.size ? 'wait' : 'ok');
      } catch (e) { saveState('err'); showToast(e.message, 'error'); await load().catch(() => {}); }
    })();
    try { await S.flushing; } finally { S.flushing = null; }
    if (!S.pend.size) load().then(() => { if (S.onSynced) S.onSynced(); }).catch(() => {}); // Stand vom Server übernehmen, sobald nichts mehr wartet
  }
  window.addEventListener('pagehide', () => {
    if (!S.pend.size) return; const { inL, outs } = pendLines(); pendReset();
    const send = (action, lines, project_id) => { try { fetch('/api/cables/move', { method: 'POST', keepalive: true, headers: { ...getAuthHeader(), 'Content-Type': 'application/json' }, body: JSON.stringify({ action, lines, project_id: project_id || null }) }); } catch (e) { } };
    if (inL.length) send('in', inL); Object.keys(outs).forEach(p => send('out', outs[p], p));
  });

  // ── Anzeige ──
  function render() {
    const d = S.data;
    const locs = [...new Map(d.boxes.filter(b => b.location_id).map(b => [b.location_id, b.location_name])).entries()];
    $('#cb-loc-filter').innerHTML = '<option value="">Alle Lagerorte</option>' + locs.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('');
    $('#cb-loc-filter').value = S.locFilter;
    $('#cb-box-filter').innerHTML = '<option value="">Alle Kisten</option>' + d.boxes.filter(b => !b.loose && (!S.locFilter || b.location_id === S.locFilter)).map(b => `<option value="${esc(b.id)}">${esc(boxName(b))}</option>`).join('');
    $('#cb-box-filter').value = S.boxFilter;
    const projs = (S.projects || []).filter(p => p.status !== 'archived' && !p.deleted_at);
    if (S.project && !projs.some(p => p.id === S.project)) S.project = '';
    $('#cb-proj').innerHTML = '<option value="">Entnahme ohne Projekt</option>' + projs.map(p => `<option value="${esc(p.id)}">Für Projekt: ${esc(p.name)}</option>`).join('');
    $('#cb-proj').value = S.project;
    const itemsTab = S.tab === 'items', lst = itemsTab || S.tab === 'boxes';
    $('#cb-bar').classList.toggle('cb-dim', !lst);
    document.querySelectorAll('#cb-box-filter, #cb-box-filter + .pk-trigger').forEach(e => { e.style.visibility = itemsTab ? '' : 'hidden'; });
    document.querySelectorAll('#cb-proj, #cb-proj + .pk-trigger').forEach(e => { e.style.visibility = lst ? '' : 'hidden'; });
    $('#cb-cls').style.visibility = itemsTab ? '' : 'hidden';
    const showV = itemsTab || S.tab === 'boxes';
    $('#cb-view').style.display = showV ? '' : 'none'; $('#cb-zoom').style.display = showV ? '' : 'none';
    document.querySelectorAll('#cb-view [data-view]').forEach(b => { const on = b.dataset.view === S.view; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    applyZoom();
    const tq = (l) => l.reduce((x, i) => x + i.total, 0), cab = d.items.filter(i => i.class !== 'material'), mat = d.items.filter(i => i.class === 'material');
    const kinds = [...new Set(cab.map(i => i.kind))].sort((x, y) => x.localeCompare(y, 'de'));
    const chips = [['', 'Alles', tq(d.items), null], ...kinds.map(k => { const l = cab.filter(i => i.kind === k); return [k, k, tq(l), l[0]]; }), ...(mat.length ? [['@material', 'Material', tq(mat), { icon: 'tape', color: null }]] : []), ...(d.items.some(i => i.foreign > 0) ? [['@fremd', 'Fremd', d.items.reduce((x, i) => x + (i.foreign || 0), 0), { icon: 'user', color: null }]] : [])];
    if (S.cls && !chips.some(c => c[0] === S.cls)) S.cls = '';
    $('#cb-cls').innerHTML = chips.map(([k, t, n, it]) => `<button type="button" class="chip${S.cls === k ? ' active' : ''}" data-cls="${esc(k)}">${it ? `<span class="cb-chip-ic" style="color:${S.cls === k ? '#fff' : esc(it.color || 'var(--accent)')}">${catIcon(it.icon || 'cable')}</span>` : ''}${esc(t)} <span class="chip-count">${n}</span></button>`).join('');
    $('#cb-sub').textContent = `${cab.length} Kabelarten · ${mat.length} Material · ${d.boxes.filter(b => !b.loose).length} Kisten`;
    document.querySelectorAll('#cb-tabs .segmented-item').forEach(b => b.classList.toggle('active', b.dataset.tab === S.tab));
    const bar = $('#cb-bar'); if (bar) bar.style.display = S.tab === 'packs' ? 'none' : '';
    $('#cb-new-box').style.display = S.tab === 'boxes' && !ro() ? '' : 'none'; $('#cb-new-item').style.display = S.tab !== 'boxes' && S.tab !== 'packs' && !ro() ? '' : 'none'; $('#cb-pm').style.display = $('#cb-label').style.display = $('#cb-sheet').style.display = S.tab === 'items' || S.tab === 'boxes' ? '' : 'none';
    ({ items: renderItems, boxes: renderBoxes, out: renderOut, packs: renderPacks, defect: renderDefect, loss: renderLoss })[S.tab]();
    if (window.applyIcons) applyIcons();
  }

  // ── Bestand ──
  const icoTile = (i) => `<div class="item-card-img placeholder cb-tile" style="--c:${esc(i.color || 'var(--accent)')}">${iconFor(i)}</div>`;
  const stBadge = (n, out, i) => `${n > 0 ? `<span class="status-badge status-available">${qtyN(i, n)} auf Lager</span>` : `<span class="status-badge status-checkedout">Leer</span>`}${out ? ` <span class="status-badge status-checkedout">${out} unterwegs</span>` : ''}`;
  const fremdTag = (i) => i && i.foreign > 0 ? `<span class="status-badge cb-foreign" title="Gehört nicht dir">davon ${i.foreign} fremd${i.owner ? ' · ' + esc(i.owner) : ''}</span>` : '';
  const emptyState = (ic, h, p, btn) => `<div class="empty-state"><div class="empty-icon">${icon(ic)}</div><div class="empty-title">${h}</div><div class="empty-text">${p}</div>${btn || ''}</div>`;
  // Suche: jedes Wort muss vorkommen; Adapter finden sich in beiden Richtungen (A→B und B→A)
  function searchOk(i, term) {
    let hay = (i.label + ' ' + i.kind + ' ' + i.boxes.map(b => b.name + ' ' + (b.location_name || '')).join(' ')).toLowerCase();
    if (i.class === 'adapter') { const x = endTxt({ conn: i.a_conn, gender: i.a_gender, count: i.a_count }), y = endTxt({ conn: i.b_conn, gender: i.b_gender, count: i.b_count }); hay += ' ' + x + ' ' + y + ' ' + y + ' ' + x; }
    return term.split(/\s+/).filter(Boolean).every(t => hay.includes(t));
  }
  function renderItems() {
    const d = S.data, term = S.search.toLowerCase(), V = S.view;
    const pick = (i) => (S.boxFilter ? i.boxes.filter(b => b.box_id === S.boxFilter) : S.locFilter ? i.boxes.filter(b => b.location_id === S.locFilter) : i.boxes);
    let items = d.items.filter(i => (!S.cls || (S.cls === '@material' ? i.class === 'material' : S.cls === '@fremd' ? i.foreign > 0 : (i.class !== 'material' && i.kind === S.cls))) && (!term || searchOk(i, term)));
    if (S.boxFilter || S.locFilter) items = items.filter(i => pick(i).length);
    if (!d.items.length) { $('#cb-body').innerHTML = emptyState('cable', 'Noch nichts angelegt', 'Lege Kabelarten mit Längen und Material (z. B. Gaffer-Tape) an, dann Kisten mit Lagerort. Danach buchst du die Mengen ein.', ro() ? '' : '<button class="btn btn-primary" data-new="item">+ Kabel / Material</button>'); return; }
    if (!items.length) { $('#cb-body').innerHTML = emptyState('search', 'Keine Treffer', 'Passe Suche oder Filter an.'); return; }
    const key = (i) => (i.class === 'material' ? 'Material · ' : '') + i.kind;
    const kinds = [...new Set(items.map(key))];
    const step = (i, b) => ro() ? `<strong>${b.qty}×</strong>` : `<span class="cb-step"><button type="button" class="cb-sb" data-q="-1" data-id="${esc(i.id)}" data-bx="${esc(b.box_id)}" aria-label="Eins ausbuchen" ${b.qty < 1 ? 'disabled' : ''}>−</button><strong>${b.qty}</strong><button type="button" class="cb-sb${i.out_mine > 0 ? '' : ' cb-sb-off'}" data-q="1" data-id="${esc(i.id)}" data-bx="${esc(b.box_id)}" aria-label="Eins zurückbuchen" title="${i.out_mine > 0 ? 'Eins zurückbuchen (' + i.out_mine + ' unterwegs)' : 'Nichts von dir unterwegs. Neue Kabel über den Einkaufswagen hinzufügen.'}">+</button></span>`;
    const zeroStep = (i) => ro() ? '' : `<span class="cb-step"><button type="button" class="cb-sb" disabled aria-label="Ausbuchen">−</button><strong>0</strong><button type="button" class="cb-sb" data-qin="${esc(i.id)}" aria-label="Bestand hinzufügen" title="Bestand hinzufügen">+</button></span>`;
    const whereRows = (i, bx) => bx.map(b => `<div class="cb-where"><span class="cb-where-t cb-wt">${icon('pin')}${whereTxt(b)}</span>${step(i, b)}</div>`).join('') || `<div class="cb-where"><span class="cb-where-t cb-wt cb-mut">${icon('pin')}noch nirgends gelagert</span>${zeroStep(i)}</div>`;
    const plainWhere = (bx) => bx.map(b => b.loose ? (b.location_name || 'Lager') + ' · ohne Kiste' : b.name + (b.location_name ? ' · ' + b.location_name : '')).join(', ') || 'noch nirgends gelagert';
    const printBtn = (i) => i.class !== 'material' && i.length_m != null ? `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-print="${esc(i.id)}" title="Etikett drucken" aria-label="Etikett drucken">${icon('printer')}</button>` : '';
    const shopBtn = (i) => ro() ? '' : `<button type="button" class="btn btn-ghost btn-sm cb-ib cb-shop" data-add="${esc(i.id)}" title="Bestand hinzufügen (neu gekauft)" aria-label="Bestand hinzufügen">${icon('cart')}</button>`;
    const editBtn = (i) => ro() ? '' : `${shopBtn(i)}<button type="button" class="btn btn-ghost btn-sm cb-ib" data-edit="${esc(i.id)}" title="Ändern" aria-label="Ändern">${icon('edit')}</button>`;
    $('#cb-body').innerHTML = kinds.map(k => {
      const list = items.filter(i => key(i) === k).sort(lenSort);
      const tot = list.reduce((a, i) => a + pick(i).reduce((x, b) => x + b.qty, 0), 0);
      const head = `<h2 class="location-title cb-gt">${esc(k)} <span class="cb-mut" style="font-weight:400">· ${tot} Stück</span></h2>`;
      let body;
      if (V === 'table') {
        body = `<div class="table-wrapper"><table class="cb-dt"><thead><tr><th>Bezeichnung</th><th>Bestand</th><th>Wo liegt es</th><th>Unterwegs</th><th></th></tr></thead><tbody>${list.map(i => { const bx = pick(i), n = bx.reduce((a, b) => a + b.qty, 0);
          return `<tr><td><strong>${ttl(i)}</strong>${i.note ? `<div class="cb-mut" style="font-size:12px">${esc(i.note)}</div>` : ''}</td><td><strong>${esc(qtyN(i, n))}</strong>${i.foreign > 0 ? `<div class="cb-mut" style="font-size:12px">davon ${i.foreign} fremd${i.owner ? ' · ' + esc(i.owner) : ''}</div>` : ''}</td><td>${whereRows(i, bx)}</td><td>${i.out ? i.out + '×' : ''}</td><td><div class="cb-acts">${printBtn(i)}${editBtn(i)}</div></td></tr>`; }).join('')}</tbody></table></div>`;
      } else if (V === 'list') {
        body = `<div class="case-list">${list.map(i => { const bx = pick(i), n = bx.reduce((a, b) => a + b.qty, 0);
          return `<div class="case-card"><div class="case-icon-wrap" style="background:var(--surface2)">${iconFor(i)}</div>
          <div class="case-info"><div class="case-name">${ttl(i)}</div><div class="case-desc">${esc(plainWhere(bx))}${i.out ? ' · ' + i.out + '× unterwegs' : ''}</div>
          <div class="case-meta">${stBadge(n, 0, i)}${fremdTag(i)}</div><div class="cb-wl cb-wl-list">${whereRows(i, bx)}</div></div>
          <div class="case-actions">${printBtn(i)}${editBtn(i)}</div></div>`; }).join('')}</div>`;
      } else if (V === 'big') {
        body = `<div class="item-grid item-grid-big">${list.map(i => { const n = pick(i).reduce((a, b) => a + b.qty, 0);
          return `<div class="item-big" ${ro() ? '' : `data-edit="${esc(i.id)}" role="button" tabindex="0"`}><div class="item-big-img">${iconFor(i)}${n ? `<span class="count-badge">${n}</span>` : ''}${shopBtn(i).replace('cb-ib cb-shop', 'cb-ib cb-shop item-big-shop')}</div><div class="item-big-name">${ttl(i)}</div><div class="item-big-sub">${n ? n + ' auf Lager' : 'Leer'}${i.out ? ' · ' + i.out + ' unterwegs' : ''}</div>${ro() ? '' : `<div class="cb-wl cb-wl-big">${whereRows(i, pick(i))}</div>`}</div>`; }).join('')}</div>`;
      } else {
        body = `<div class="item-grid">${list.map(i => { const bx = pick(i), n = bx.reduce((a, b) => a + b.qty, 0);
          return `<div class="item-card cb-card${i.class === 'adapter' ? ' cb-ad' : ''}">
          <div class="item-card-top">${icoTile(i)}
            <div class="cb-main"><div class="item-name">${ttl(i)}</div>${i.note ? `<div class="item-sub">${esc(i.note)}</div>` : ''}<div class="cb-badges">${stBadge(n, i.out)}${fremdTag(i)}</div></div>
            <div class="cb-acts">${printBtn(i)}${editBtn(i)}</div>
          </div>
          <div class="cb-wl">${whereRows(i, bx)}</div>
          ${bx.length > 1 ? `<div class="item-footer"><span class="item-meta">Gesamt ${n}</span></div>` : ''}
        </div>`; }).join('')}</div>`;
      }
      return `<div class="location-group">${head}${body}</div>`;
    }).join('');
  }

  // ── Kisten ──
  function renderBoxes() {
    const d = S.data, term = S.search.toLowerCase(), V = S.view;
    const list = d.boxes.filter(b => (!b.loose || b.total > 0) && (!S.locFilter || b.location_id === S.locFilter) && (!term || (b.name + ' ' + (b.location_name || '')).toLowerCase().includes(term)));
    if (!d.boxes.length) { $('#cb-body').innerHTML = emptyState('box', 'Noch keine Kisten', 'Jede Kiste bekommt einen Lagerort und einen eigenen QR-Code. Scannen öffnet den Inhalt zum Ein- und Auschecken.', ro() ? '' : '<button class="btn btn-primary" data-new="box">+ Kiste</button>'); return; }
    if (!list.length) { $('#cb-body').innerHTML = emptyState('search', 'Keine Treffer', 'Passe Suche oder Filter an.'); return; }
    const groups = {}; list.forEach(b => (groups[b.location_name || 'Ohne Lagerort'] = groups[b.location_name || 'Ohne Lagerort'] || []).push(b));
    const qrImg = (b) => b.loose ? `<div class="item-card-img placeholder">${icon('box')}</div>` : `<div class="item-card-img"><img src="/api/qr/${encodeURIComponent(b.qr_code)}" alt="QR" /></div>`;
    const btns = (b) => `${b.loose ? '' : `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-boxlabel="${esc(b.id)}" title="QR-Etikett drucken" aria-label="QR-Etikett drucken">${icon('printer')}</button>`}${ro() || b.loose ? '' : `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-boxedit="${esc(b.id)}" title="Ändern" aria-label="Ändern">${icon('edit')}</button>`}`;
    $('#cb-body').innerHTML = Object.entries(groups).map(([loc, bs]) => {
      let body;
      if (V === 'table') {
        body = `<div class="table-wrapper"><table><thead><tr><th>Name</th><th>Positionen</th><th>Art</th><th>Stück</th><th></th></tr></thead><tbody>${bs.map(b => { const pkd = primaryKind(b.id); return `<tr data-open="${esc(b.id)}" style="cursor:pointer"><td><strong>${b.loose ? 'Ohne Kiste (lose)' : esc(b.name)}</strong></td><td>${b.n_items}</td><td>${esc(pkd || '–')}</td><td>${b.total}</td><td><div class="cb-acts">${btns(b)}</div></td></tr>`; }).join('')}</tbody></table></div>`;
      } else if (V === 'list') {
        body = `<div class="case-list">${bs.map(b => { const pkd = primaryKind(b.id); return `<div class="case-card" data-open="${esc(b.id)}" style="cursor:pointer">${b.loose ? `<div class="case-icon-wrap" style="background:var(--surface2)">${icon('box')}</div>` : `<div class="case-icon-wrap" style="background:#fff"><img class="case-img" src="/api/qr/${encodeURIComponent(b.qr_code)}" alt="QR" style="object-fit:contain" /></div>`}
          <div class="case-info"><div class="case-name">${b.loose ? 'Ohne Kiste (lose)' : esc(b.name)}</div><div class="case-desc">${b.n_items} Positionen${pkd ? ' · ' + esc(pkd) : ''}</div>
          <div class="case-meta">${b.total > 0 ? `<span class="status-badge status-available">${b.total} Stück</span>` : '<span class="status-badge status-fixed">Leer</span>'}</div></div>
          <div class="case-actions">${btns(b)}</div></div>`; }).join('')}</div>`;
      } else if (V === 'big') {
        body = `<div class="item-grid item-grid-big">${bs.map(b => `<div class="item-big" data-open="${esc(b.id)}" role="button" tabindex="0"><div class="item-big-img">${b.loose ? icon('box') : `<img src="/api/qr/${encodeURIComponent(b.qr_code)}" alt="QR" />`}${b.total ? `<span class="count-badge">${b.total}</span>` : ''}</div><div class="item-big-name">${b.loose ? 'Ohne Kiste' : esc(b.name)}</div><div class="item-big-sub">${b.n_items} Positionen</div></div>`).join('')}</div>`;
      } else {
        body = `<div class="item-grid">` + bs.map(b => { const pkd = primaryKind(b.id); return `
      <div class="item-card" data-open="${esc(b.id)}">
        <div class="item-card-top">${qrImg(b)}
          <div style="flex:1;min-width:0"><div class="item-name">${b.loose ? 'Ohne Kiste (lose)' : esc(b.name)}</div><div class="item-sub">${b.n_items} Positionen${pkd ? ' · ' + esc(pkd) : ''}</div>
          <div class="cb-badges">${b.total > 0 ? `<span class="status-badge status-available">${b.total} Stück</span>` : '<span class="status-badge status-fixed">Leer</span>'}</div></div>
        </div>
        ${b.note ? `<div class="item-desc">${esc(b.note)}</div>` : ''}
        ${b.loose ? '' : `<div class="item-footer"><span class="item-meta">${b.location_name ? icon('pin') + esc(b.location_name) : ''}</span><div class="cb-acts">${btns(b)}</div></div>`}
      </div>`; }).join('') + '</div>';
      }
      return `<div class="location-group"><h2 class="location-title cb-gt">${esc(loc)}</h2>${body}</div>`;
    }).join('');
  }

  // ── Packlisten: Vorlagen für typische Projekt-Entnahmen ──
  function renderPacks() {
    const list = S.packs || [];
    const add = ro() ? '' : '<button class="btn btn-primary" data-new="pack">+ Packliste</button>';
    if (!list.length) { $('#cb-body').innerHTML = emptyState('list', 'Noch keine Packlisten', 'Lege typische Zusammenstellungen an (z. B. „Standard-Aufbau“: 2 Rollen Gaffer, 4 Netzwerkkabel). Mit einem Klick bucht man sie dann für ein Projekt aus.', add); return; }
    $('#cb-body').innerHTML = `<div class="cb-packs">${list.map(p => {
      const rows = p.lines.map(l => ({ it: itemById(l.item_id), qty: l.qty })).filter(x => x.it);
      return `<div class="cb-pack"><div class="cb-pack-h"><div><strong>${esc(p.name)}</strong>${p.note ? `<div class="cb-mut" style="font-size:12.5px">${esc(p.note)}</div>` : ''}</div>${ro() ? '' : `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-pack-edit="${esc(p.id)}" title="Ändern" aria-label="Ändern">${icon('edit')}</button>`}</div>
        <ul class="cb-pack-l">${rows.map(x => `<li>${ico(x.it, 'sm')}<span>${esc(x.it.label)}</span><b>${esc(hasUnit(x.it) ? x.qty + ' ' + unitPl(x.it.unit, x.qty) : x.qty + '×')}</b></li>`).join('')}</ul>
        ${ro() ? '' : `<button type="button" class="btn btn-primary btn-sm" data-pack-book="${esc(p.id)}">Für Projekt ausbuchen</button>`}</div>`; }).join('')}</div>${ro() ? '' : `<div style="margin-top:14px">${add}</div>`}`;
    if (window.applyIcons) applyIcons();
  }
  function packModal(p) {
    const items = [...S.data.items].sort((a, b) => a.kind.localeCompare(b.kind, 'de') || lenSort(a, b));
    const rows = p ? p.lines.map(l => ({ id: l.item_id, qty: l.qty })) : [{ id: '', qty: 1 }];
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">${p ? 'Packliste ändern' : 'Neue Packliste'}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="form-group"><label class="form-label" for="pk-name">Name</label><input class="form-input" id="pk-name" value="${esc(p ? p.name : '')}" placeholder="z. B. Standard-Aufbau" autocomplete="off" /></div>
      <div id="pk-rows"></div>
      <button type="button" class="btn btn-secondary btn-sm" id="pk-add">+ Zeile</button>
      <div class="modal-footer">${p ? '<button class="btn btn-ghost" id="pk-del" style="margin-right:auto">Entfernen</button>' : ''}<button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="pk-ok">Speichern</button></div>`, 520);
    const opts = (sel) => '<option value="" hidden>Kabel oder Material wählen …</option>' + items.map(i => `<option value="${esc(i.id)}"${i.id === sel ? ' selected' : ''}>${esc((i.class === 'material' ? 'Material · ' : '') + i.label)}</option>`).join('');
    function paint() {
      $('#pk-rows', m).innerHTML = rows.map((r, k) => `<div class="cb-pk-row"><select class="form-select" data-k="${k}" aria-label="Kabel oder Material">${opts(r.id)}</select><input class="form-input" type="number" min="1" max="999" value="${r.qty}" data-kq="${k}" aria-label="Menge" /><button type="button" class="btn btn-ghost btn-sm cb-ib" data-krm="${k}" aria-label="Zeile entfernen">×</button></div>`).join('');
    }
    paint();
    m.addEventListener('change', e => { const t = e.target; if (t.dataset.k !== undefined) rows[+t.dataset.k].id = t.value; else if (t.dataset.kq !== undefined) rows[+t.dataset.kq].qty = Math.max(1, num(t.value, 1)); });
    m.addEventListener('click', e => { const rm = e.target.closest('[data-krm]'); if (rm) { rows.splice(+rm.dataset.krm, 1); if (!rows.length) rows.push({ id: '', qty: 1 }); paint(); } });
    $('#pk-add', m).addEventListener('click', () => { rows.push({ id: '', qty: 1 }); paint(); });
    $('#pk-ok', m).addEventListener('click', async () => {
      const lines = rows.filter(r => r.id).map(r => ({ item_id: r.id, qty: r.qty }));
      try {
        const body = { name: $('#pk-name', m).value, lines };
        if (p) await api.put('/api/cables/packs/' + p.id, body); else await api.post('/api/cables/packs', body);
        close(); S.packs = await api.get('/api/cables/packs'); render(); showToast('Gespeichert', 'success');
      } catch (e) { showToast(e.message, 'error'); }
    });
    const del = $('#pk-del', m);
    if (del) del.addEventListener('click', async () => {
      if (!await ask('Packliste entfernen?', `<strong>${esc(p.name)}</strong> wird gelöscht. Der Bestand bleibt unberührt.`, 'Entfernen')) return;
      try { await api.del('/api/cables/packs/' + p.id); close(); S.packs = await api.get('/api/cables/packs'); render(); showToast('Entfernt', 'success'); } catch (e) { showToast(e.message, 'error'); }
    });
  }
  async function packBook(p) {
    if (!p) return;
    await flush(); await projects();
    const pjs = (S.projects || []).filter(x => x.status !== 'archived' && !x.deleted_at);
    // Entnahme automatisch aus den Kisten mit dem größten Bestand
    const plan = p.lines.map(l => {
      const it = itemById(l.item_id); if (!it) return null;
      let need = l.qty; const take = [];
      [...it.boxes].filter(b => b.qty > 0).sort((a, b) => b.qty - a.qty).forEach(b => { if (need <= 0) return; const q = Math.min(need, b.qty); take.push({ box_id: b.box_id, qty: q, name: b.loose ? (b.location_name || 'Lager') : b.name }); need -= q; });
      return { it, want: l.qty, got: l.qty - need, take };
    }).filter(Boolean);
    const total = plan.reduce((a, x) => a + x.got, 0), short = plan.some(x => x.got < x.want);
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">${esc(p.name)} ausbuchen</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="form-group"><label class="form-label" for="pb-proj">Für welches Projekt?</label><select class="form-select" id="pb-proj" data-pk-title="Projekt"><option value="">Frei entnehmen (ohne Projekt)</option>${pjs.map(x => `<option value="${esc(x.id)}"${S.project === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <ul class="cb-pack-l">${plan.map(x => `<li class="${x.got < x.want ? 'cb-short' : ''}">${ico(x.it, 'sm')}<span>${esc(x.it.label)}<small class="cb-mut"> ${x.take.length ? '· ' + esc(x.take.map(t => t.name).join(', ')) : '· nichts auf Lager'}</small></span><b>${x.got < x.want ? `nur ${x.got} von ${x.want}` : x.want + '×'}</b></li>`).join('')}</ul>
      ${short ? '<p class="cb-mut" style="font-size:13px">Was fehlt, wird nicht ausgebucht.</p>' : ''}
      <div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="pb-ok"${total ? '' : ' disabled'}>Ausbuchen</button></div>`, 520);
    pk(m);
    $('#pb-ok', m).addEventListener('click', async () => {
      const lines = plan.flatMap(x => x.take.map(t => ({ item_id: x.it.id, box_id: t.box_id, qty: t.qty })));
      try { await api.post('/api/cables/move', { action: 'out', lines, project_id: $('#pb-proj', m).value || null }); close(); await load(); showToast('Ausgebucht', 'success'); }
      catch (e) { showToast(e.message, 'error'); }
    });
  }

  // ── Unterwegs: wer hat was (Nutzer = wer ausgebucht hat) ──
  function who(u) { return renderAvatar({ name: u.who, color: u.who_color, profile_picture: u.who_pic }, 26); }
  const OUT_G = [['person', 'Person'], ['project', 'Projekt'], ['kind', 'Kabel'], ['loc', 'Lager']];
  const OUT_S = [['name', 'Name'], ['qty', 'Menge'], ['last', 'Zuletzt']];
  const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  function renderOut() {
    const term = S.search.toLowerCase();
    S.outGroup = S.outGroup || lsGet('cb_out_group', 'person'); S.outSort = S.outSort || lsGet('cb_out_sort', 'name');
    const rows = S.out.filter(r => !term || (r.label + ' ' + r.who + ' ' + (r.project_name || '') + ' ' + (r.from_loc || '') + ' ' + (r.from_box || '')).toLowerCase().includes(term));
    const bar = `<div class="cb-outbar"><label>Gruppieren<select class="form-select" id="cb-og" aria-label="Gruppieren nach">${OUT_G.map(([k, l]) => `<option value="${k}"${S.outGroup === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Sortieren<select class="form-select" id="cb-os" aria-label="Sortieren nach">${OUT_S.map(([k, l]) => `<option value="${k}"${S.outSort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
    if (!rows.length) { $('#cb-body').innerHTML = term ? emptyState('search', 'Keine Treffer', 'Passe Suche oder Filter an.') : emptyState('check', 'Nichts unterwegs', 'Alles, was entnommen wurde, ist zurück.'); return; }
    const cmpName = (a, b) => a.localeCompare(b, 'de', { numeric: true, sensitivity: 'base' });
    const sorters = { name: (a, b) => cmpName(a.label, b.label), qty: (a, b) => b.n - a.n || cmpName(a.label, b.label), last: (a, b) => String(b.last || '').localeCompare(String(a.last || '')) };
    const gk = { person: r => [r.holder_id, r.who], project: r => [r.project_id || '', r.project_name || 'Ohne Projekt'], kind: r => [r.item_id, r.label], loc: r => [r.from_loc || r.from_box || '', r.from_loc || r.from_box || 'Lager unbekannt'] }[S.outGroup];
    const groups = new Map(); rows.forEach(r => { const [k, name] = gk(r); if (!groups.has(k)) groups.set(k, { r, name, list: [] }); groups.get(k).list.push(r); });
    const arr = [...groups.values()]; arr.forEach(g => g.list.sort(sorters[S.outSort]));
    arr.sort((a, b) => cmpName(a.name, b.name));
    $('#cb-body').innerHTML = bar + arr.map(g => `<div class="location-group"><h2 class="location-title cb-gt">${S.outGroup === 'person' ? who(g.r) : ''}${esc(g.name)} <span class="cb-mut" style="font-weight:400">· ${g.list.reduce((a, r) => a + r.n, 0)} Stück</span></h2>
      <div class="table-wrapper"><table><thead><tr><th>Bezeichnung</th><th>Menge</th><th>Projekt</th><th>Person</th><th>Lager</th><th>Seit</th><th></th></tr></thead><tbody>${g.list.map(r => {
        const key = [r.item_id, r.holder_id, r.project_id || ''].join('|'); const edit = S.lossKey === key;
        const acts = ro() ? '' : edit
          ? `<div class="cb-acts"><span class="cb-step"><button type="button" class="cb-sb" data-lq="-1" aria-label="Weniger" ${S.lossQty <= 1 ? 'disabled' : ''}>−</button><strong>${S.lossQty}</strong><button type="button" class="cb-sb" data-lq="1" data-max="${r.n}" aria-label="Mehr" ${S.lossQty >= r.n ? 'disabled' : ''}>+</button></span><button class="btn btn-primary btn-sm" data-lconfirm="${esc(key)}">Schwund buchen</button><button class="btn btn-ghost btn-sm" data-lcancel>Abbrechen</button></div>`
          : `<div class="cb-acts"><button class="btn btn-secondary btn-sm" data-qin="${esc(r.item_id)}" data-n="${r.n}" data-holder="${esc(r.holder_id)}" data-proj="${esc(r.project_id || '')}">Einbuchen</button><button class="btn btn-ghost btn-sm" data-lossopen="${esc(key)}" data-n="${r.n}">Schwund</button><button class="btn btn-ghost btn-sm cb-del" data-outdel="${esc(key)}" title="Eintrag aus „Unterwegs“ löschen" aria-label="Löschen">${icon('trash')}<span>Löschen</span></button></div>`;
        return `<tr><td><strong>${esc(r.label)}</strong></td><td>${esc(r.unit && r.unit !== 'Stück' ? r.n + ' ' + unitPl(r.unit, r.n) : r.n + '×')}</td><td>${esc(r.project_name || '')}</td><td>${esc(r.who)}</td><td>${esc(r.from_loc || r.from_box || '')}</td><td class="cb-mut" style="font-size:12px">${esc(formatDate(r.last))}</td><td>${acts}</td></tr>`; }).join('')}</tbody></table></div></div>`).join('');
  }
  // Eintrag aus „Unterwegs“ löschen (Bestand bleibt, kein Schwund)
  async function outRemove(key) {
    const [item_id, holder_id, project_id] = key.split('|');
    const r = S.out.find(x => x.item_id === item_id && x.holder_id === holder_id && (x.project_id || '') === (project_id || '')); if (!r) return;
    const ok = await ask('Aus „Unterwegs“ löschen?', `<strong>${r.n}× ${esc(r.label)}</strong> bei ${esc(r.who)}${r.project_name ? ' · ' + esc(r.project_name) : ''}.<br><span class="cb-mut">Der Bestand ändert sich nicht und es wird kein Schwund gebucht. Die Buchung bleibt im Verlauf.</span>`, 'Löschen');
    if (!ok) return;
    try { await api.post('/api/cables/outstanding/remove', { item_id, holder_id, project_id: project_id || null }); showToast('Aus „Unterwegs“ gelöscht', 'success'); }
    catch (err) { showToast(err.message, 'error'); }
    await load();
  }
  // ── Schwund: wer hatte es, wann, wofür ──
  function renderLoss() {
    const term = S.search.toLowerCase();
    const rows = S.loss.filter(r => r.open > 0 && (!term || (r.label + ' ' + (r.holder_name || '') + ' ' + (r.project_name || '') + ' ' + (r.note || '')).toLowerCase().includes(term)));
    if (!S.loss.length || !rows.length) {
      $('#cb-body').innerHTML = term && S.loss.length ? emptyState('search', 'Keine Treffer', 'Passe Suche oder Filter an.') : emptyState('check', 'Kein Schwund', 'Unter „Unterwegs“ lässt sich Schwund buchen. Er bleibt hier nachvollziehbar und kann wieder eingebucht werden.');
      return;
    }
    const per = {}; S.loss.forEach(r => { if (r.open > 0) per[r.holder_name || 'Unbekannt'] = (per[r.holder_name || 'Unbekannt'] || 0) + r.open; });
    $('#cb-body').innerHTML = `<div class="chip-row" style="margin-bottom:12px">${Object.entries(per).sort((a, c) => c[1] - a[1]).map(([n, v]) => `<span class="chip" style="cursor:default">${esc(n)} <span class="chip-count">${v}</span></span>`).join('') || '<span class="cb-mut" style="font-size:13px">Nichts mehr offen</span>'}</div>
      <div class="table-wrapper"><table><thead><tr><th>Wann</th><th>Wer hatte es</th><th>Bezeichnung</th><th>Menge</th><th>Projekt</th><th>Notiz</th><th></th></tr></thead><tbody>${rows.map(r => `<tr>
        <td class="cb-mut" style="font-size:12px">${esc(formatDate(r.created_at))}</td>
        <td><strong>${esc(r.holder_name || 'Unbekannt')}</strong>${r.user_id && r.user_id !== r.holder ? `<div class="cb-mut" style="font-size:12px">gebucht von ${esc(r.user_name || '')}</div>` : ''}</td>
        <td>${esc(r.label)}${r.box_name ? `<div class="cb-mut" style="font-size:12px">aus ${esc(r.box_name)}</div>` : ''}</td>
        <td>${r.open}×${r.restored ? `<div class="cb-mut" style="font-size:12px">von ${r.qty}</div>` : ''}</td>
        <td>${esc(r.project_name || '')}</td><td>${esc(r.note || '')}</td>
        <td>${ro() ? '' : `<div class="cb-acts"><button class="btn btn-secondary btn-sm" data-ledit="${esc(r.id)}">Bearbeiten</button><button class="btn btn-primary btn-sm" data-lrestore="${esc(r.id)}" data-n="${r.open}">Wieder einbuchen</button></div>`}</td></tr>`).join('') || '<tr><td colspan="7" class="cb-mut">Kein offener Schwund.</td></tr>'}</tbody></table></div>`;
  }

  async function lossEdit(id) {
    const r = S.loss.find(x => x.id === id); if (!r) return;
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">Schwund bearbeiten</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <p class="cb-mut" style="margin-top:-6px">${esc(r.label)}</p>
      <div class="form-group"><label class="form-label" for="ls-q">Menge</label><input class="form-input" id="ls-q" type="number" min="${Math.max(1, r.restored || 0)}" value="${r.qty}" /></div>
      <div class="form-group"><label class="form-label" for="ls-n">Notiz</label><input class="form-input" id="ls-n" autocomplete="off" value="${esc(r.note || '')}" /></div>
      <div class="modal-footer"><button class="btn btn-ghost" id="ls-del" style="margin-right:auto">Löschen</button><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="ls-ok">Speichern</button></div>`, 440);
    $('#ls-del', m).addEventListener('click', async () => {
      if (!await askConfirm('Entsorgen? Der Eintrag verschwindet aus dem Schwund und bleibt nur im Verlauf.')) return;
      try { await api.del('/api/cables/losses/' + encodeURIComponent(id)); close(); await load(); showToast('Entsorgt', 'success'); }
      catch (e) { showToast(e.message, 'error'); }
    });
    $('#ls-ok', m).addEventListener('click', async () => {
      try { await api.put('/api/cables/losses/' + encodeURIComponent(id), { qty: +$('#ls-q', m).value, note: $('#ls-n', m).value }); close(); await load(); showToast('Schwund gespeichert', 'success'); }
      catch (e) { showToast(e.message, 'error'); }
    });
  }
  async function lossRestore(id) {
    const r = S.loss.find(x => x.id === id); if (!r) return;
    const max = r.open;
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">Wieder einbuchen</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <p class="cb-mut" style="margin-top:-6px">${esc(r.label)} · noch ${max} offen</p>
      <div class="form-group"><label class="form-label" for="lr-b">Wohin?</label><select class="form-select" id="lr-b" data-pk-title="Wohin?">${hidePh(placeOpts(r.box_id || '', r.item_id, true))}</select></div>
      <div class="form-group"><label class="form-label" for="lr-q">Menge</label><input class="form-input" id="lr-q" type="number" min="1" max="${max}" value="${max}" /></div>
      <div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="lr-ok">Einbuchen</button></div>`, 440);
    pk(m);
    $('#lr-ok', m).addEventListener('click', async () => {
      try { await api.post('/api/cables/losses/' + encodeURIComponent(id) + '/restore', { box_id: $('#lr-b', m).value, qty: +$('#lr-q', m).value }); close(); await load(); showToast('Wieder eingebucht', 'success'); }
      catch (e) { showToast(e.message, 'error'); }
    });
  }
  // ── Defekt: Stücke, die nicht buchbar sind, bis sie repariert oder ausgeschieden werden ──
  function qtyModal(title, sub, max, okLabel) {
    return new Promise(resolve => {
      const { m, close } = cbModal(`
        <div class="modal-header"><div class="modal-title">${esc(title)}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
        <p class="cb-mut" style="margin-top:-6px">${esc(sub)}</p>
        <div class="form-group"><label class="form-label" for="qm-q">Menge</label><input class="form-input" id="qm-q" type="number" min="1" max="${max}" value="${max}" /></div>
        <div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="qm-ok">${esc(okLabel)}</button></div>`, 440);
      $('#qm-ok', m).addEventListener('click', () => {
        const v = Math.floor(+$('#qm-q', m).value);
        if (!(v >= 1 && v <= max)) { showToast(`Bitte 1 bis ${max} eingeben`, 'error'); return; }
        close(); resolve(v);
      });
    });
  }
  async function defectFlow(itemId, boxId, max) {
    const it = itemById(itemId); if (!it || max < 1) return;
    const q = await qtyModal('Als defekt melden', `${it.label} · in dieser Kiste: ${max}`, max, 'Defekt melden');
    if (!q) return;
    try { await flush(); await api.post('/api/cables/move', { action: 'defect', lines: [{ item_id: itemId, box_id: boxId, qty: q }] }); await load(); showToast('Als defekt gemeldet', 'success'); }
    catch (e) { showToast(e.message, 'error'); }
  }
  async function defectAct(i, action) {
    const r = (S.defect || [])[i]; if (!r) return;
    const place = r.box_name || r.location_name || '';
    if (action === 'repair') {
      const q = await qtyModal('Repariert', `${r.label}${place ? ' · ' + place : ''} · defekt: ${r.qty}`, r.qty, 'Einbuchen');
      if (!q) return;
      try { await api.post('/api/cables/move', { action: 'repair', lines: [{ item_id: r.item_id, box_id: r.box_id, qty: q }] }); await load(); showToast('Wieder einsatzbereit', 'success'); }
      catch (e) { showToast(e.message, 'error'); }
    } else {
      const q = await qtyModal('Ausgeschieden', `${r.label}${place ? ' · ' + place : ''} · defekt: ${r.qty}. Wird zu Schwund.`, r.qty, 'Ausscheiden');
      if (!q) return;
      if (!await askConfirm('Ausscheiden? Die Stücke wandern in den Schwund und können dort wieder eingebucht werden.')) return;
      try { await api.post('/api/cables/move', { action: 'scrap', lines: [{ item_id: r.item_id, box_id: r.box_id, qty: q }] }); await load(); showToast('Ausgeschieden – im Schwund', 'success'); }
      catch (e) { showToast(e.message, 'error'); }
    }
  }
  function renderDefect() {
    const term = S.search.toLowerCase();
    const all = S.defect || [];
    const rows = all.map((r, i) => ({ ...r, i })).filter(r => !term || (r.label + ' ' + (r.box_name || '') + ' ' + (r.location_name || '')).toLowerCase().includes(term));
    if (!all.length) { $('#cb-body').innerHTML = emptyState('check', 'Keine defekten Kabel', 'Kabel, die nicht buchbar sind, meldest du in der Kiste über „Defekt“. Sie bleiben hier, bis sie repariert oder ausgeschieden werden.'); return; }
    if (!rows.length) { $('#cb-body').innerHTML = emptyState('search', 'Keine Treffer', 'Passe Suche oder Filter an.'); return; }
    $('#cb-body').innerHTML = `<div class="table-wrapper"><table><thead><tr><th>Bezeichnung</th><th>Wo</th><th>Menge</th><th>Seit</th><th></th></tr></thead><tbody>${rows.map(r => `<tr>
        <td>${esc(r.label)}</td><td>${esc(r.box_name || r.location_name || '')}</td><td>${r.qty}×</td>
        <td class="cb-mut" style="font-size:12px">${esc(formatDate(r.last))}</td>
        <td>${ro() ? '' : `<div class="cb-acts"><button class="btn btn-secondary btn-sm" data-dact="repair" data-di="${r.i}">Repariert</button><button class="btn btn-ghost btn-sm" data-dact="scrap" data-di="${r.i}">Ausgeschieden</button></div>`}</td></tr>`).join('') || '<tr><td colspan="5" class="cb-mut">Nichts gefunden.</td></tr>'}</tbody></table></div>`;
    $('#cb-body').querySelectorAll('[data-dact]').forEach(b => b.addEventListener('click', () => defectAct(+b.dataset.di, b.dataset.dact)));
  }

  // Verlauf der Kabel steht im Gesamtverlauf (history.html), nicht mehr hier

  // ── Bestand hinzufügen (Einkaufswagen) / Einbuchen aus „Unterwegs“ ──
  // opts: box = vorgewählter Standort (Kiste/Lagerort), onDone = nach dem Speichern; aus der Unterwegs-Zeile: max, holder, project
  function defaultPlace(it, opts) {
    if (opts && opts.box) return opts.box;
    if (S.boxFilter && boxById(S.boxFilter)) return S.boxFilter;
    const withStock = it.boxes.filter(b => b.qty > 0).sort((a, c) => c.qty - a.qty)[0];
    if (withStock) return withStock.box_id;
    const last = cbStore.get('wz_box', ''); return last && last !== '-' && boxById(last) ? last : '';
  }
  async function quickIn(itemId, opts) {
    const it = itemById(itemId); if (!it) return; opts = opts || {};
    const max = opts.max ? +opts.max : null; let qty = max || 1;
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">${opts.holder ? 'Einbuchen' : 'Bestand hinzufügen'}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="qi-it">${ico(it, 'sm')}<div><b>${esc(it.label)}</b><div class="cb-mut">${opts.holder ? esc(sub(it)) : (it.total ? it.total + ' vorhanden' : 'noch kein Bestand') + ' · neu gekauft oder gefunden'}</div></div></div>
      <div class="form-group"><label class="form-label" for="qi-b">${opts.holder ? 'Wohin?' : 'Wohin kommt der neue Bestand?'}</label><select class="form-select" id="qi-b" data-pk-title="Wohin?">${hidePh(placeOpts(opts.holder ? '' : defaultPlace(it, opts), itemId, true))}</select></div>
      <div class="form-group"><label class="form-label">Menge${max ? ` (max. ${max})` : ''}</label><div class="qi-step"><button type="button" class="cb-sb" id="qi-m" aria-label="Eine weniger">−</button><input class="form-input" id="qi-q" type="number" inputmode="numeric" min="1"${max ? ` max="${max}"` : ''} value="${qty}" /><button type="button" class="cb-sb" id="qi-p" aria-label="Eine mehr">+</button></div></div>
      <div class="cb-mut" id="qi-sum" style="margin:-2px 0 4px"></div>
      <div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="qi-ok"></button></div>`, 440);
    pk(m);
    const q = $('#qi-q', m), b = $('#qi-b', m), ok = $('#qi-ok', m);
    const clamp = () => { qty = Math.max(1, Math.min(max || 9999, Math.round(num(q.value) || 1))); };
    const upd = () => {
      clamp(); const bn = b.value ? (b.selectedOptions[0] || {}).text.replace(/ \(\d+ da\)$/, '') : '';
      $('#qi-sum', m).textContent = b.value ? (opts.holder ? '' : `Danach ${(((it.boxes.find(x => x.box_id === b.value) || {}).qty) || 0) + qty} in ${bn}.`) : 'Wähle, wohin es kommt.';
      ok.textContent = opts.holder ? `${qty} einbuchen` : `${qty} hinzufügen`; ok.disabled = !b.value;
    };
    $('#qi-m', m).addEventListener('click', () => { q.value = Math.max(1, num(q.value) - 1); upd(); });
    $('#qi-p', m).addEventListener('click', () => { q.value = Math.min(max || 9999, num(q.value) + 1); upd(); });
    q.addEventListener('input', upd); q.addEventListener('change', () => { clamp(); q.value = qty; upd(); }); b.addEventListener('change', upd); upd();
    ok.addEventListener('click', async () => {
      clamp(); const box_id = b.value; if (!box_id) return;
      ok.disabled = true;
      try {
        await flush();
        const body = opts.holder ? { action: 'return', lines: [{ item_id: itemId, box_id, qty }], holder_id: opts.holder, project_id: opts.project || null } : { action: 'in', fresh: true, lines: [{ item_id: itemId, box_id, qty }] };
        await api.post('/api/cables/move', body); cbStore.set('wz_box', box_id); const where = (b.selectedOptions[0] || {}).text.replace(/ \(\d+ da\)$/, ''); close(); await load(); if (opts.onDone) opts.onDone();
        showToast(opts.holder ? 'Eingebucht' : `${qty}× nach ${where} hinzugefügt`, 'success');
      }
      catch (e) { showToast(e.message, 'error'); ok.disabled = false; }
    });
  }
  async function openBox(id) {
    await flush();
    let b = await api.get('/api/cables/boxes/' + encodeURIComponent(id)).catch(e => { showToast(e.message, 'error'); return null; });
    if (!b) return;
    S.viewBox = id; await projects();
    const pjs = (S.projects || []).filter(p => p.status !== 'archived' && !p.deleted_at);
    document.querySelectorAll('.cb-box-modal').forEach(x => x.remove());
    const title = b.loose ? (b.location_name || 'Lager') + ' · ohne Kiste' : b.name;
    const { m, close } = cbModal(`
      <div class="modal-header"><div><div class="modal-title">${esc(title)}</div><div class="cb-mut" style="font-size:13px" id="bx-sub"></div></div><button class="modal-close" data-fin aria-label="Fertig">×</button></div>
      ${ro() ? '' : `<div class="form-group" style="margin:0 0 12px"><label class="form-label" for="bx-proj">Ausbuchen als</label><select class="form-select" id="bx-proj" data-pk-title="Ausbuchen als"><option value="">Frei entnehmen (ohne Projekt)</option>${pjs.map(p => `<option value="${esc(p.id)}">Für Projekt: ${esc(p.name)}</option>`).join('')}</select></div>`}
      <div id="bx-body"></div>
      ${ro() ? '' : `<div class="form-group" style="margin:14px 0 0"><select class="form-select" id="bx-add" aria-label="Weiteres Kabel oder Material" data-pk-title="Hinzufügen"></select></div>`}
      ${b.note ? `<p class="cb-mut" style="font-size:13px">${esc(b.note)}</p>` : ''}
`, 520);
    m.classList.add('cb-box-modal');
    const pkd = primaryKind(id);
    const seen = new Set(S.data.items.filter(i => (pkd && i.kind === pkd) || ((i.boxes.find(x => x.box_id === id) || {}).qty > 0)).map(i => i.id));
    const qtyOf = (iid) => ((itemById(iid).boxes.find(x => x.box_id === id)) || {}).qty || 0;
    function paint() {
      const rows = [...seen].map(iid => itemById(iid)).filter(Boolean).sort((a, c) => ((pkd && a.kind === pkd) ? 0 : 1) - ((pkd && c.kind === pkd) ? 0 : 1) || lenSort(a, c));
      $('#bx-sub', m).textContent = `${b.location_name || 'Ohne Lagerort'} · ${boxById(id) ? boxById(id).total : b.total} Stück${pkd ? ' · ' + pkd : ''}`;
      $('#bx-body', m).innerHTML = rows.length ? `<div class="cb-list">${rows.map(i => { const n = qtyOf(i.id); return `<div class="cb-row${n ? '' : ' cb-zero'}"><div class="cb-row-t">${ico(i, 'sm')}<span>${esc(i.label)}</span></div>${ro() ? `<strong>${n}×</strong>` : `<span class="cb-step cb-step-l"><button type="button" class="cb-sb" data-bq="-1" data-id="${esc(i.id)}" ${n < 1 ? 'disabled' : ''} aria-label="Eins ausbuchen">−</button><strong>${n}</strong><button type="button" class="cb-sb${i.out_mine > 0 ? '' : ' cb-sb-off'}" data-bq="1" data-id="${esc(i.id)}" aria-label="Eins zurückbuchen" title="${i.out_mine > 0 ? 'Eins zurückbuchen (' + i.out_mine + ' unterwegs)' : 'Nichts von dir unterwegs. Neue Kabel über den Einkaufswagen hinzufügen.'}">+</button></span>${i.out_mine > 0 ? `<span class="cb-mut cb-out-n">${i.out_mine} unterwegs</span>` : ''}<button type="button" class="btn btn-ghost btn-sm cb-ib cb-shop" data-bcart="${esc(i.id)}" title="Bestand hinzufügen (neu gekauft)" aria-label="Bestand hinzufügen">${icon('cart')}</button>${n > 0 ? `<button type="button" class="btn btn-ghost btn-sm" data-dfx="${esc(i.id)}">Defekt</button>` : ''}`}</div>`; }).join('')}</div>` : '<p class="cb-mut">Noch leer. Unten ein Kabel oder Material auswählen.</p>';
      const add = $('#bx-add', m);
      if (add) {
        const free = S.data.items.filter(i => !seen.has(i.id)), og = (t, l) => l.length ? `<optgroup label="${esc(t)}">${l.sort(lenSort).map(i => `<option value="${esc(i.id)}">${esc(i.label)}</option>`).join('')}</optgroup>` : '';
        add.innerHTML = '<option value="" hidden>+ Weiteres Kabel oder Material …</option><option value="__new">+ Neues Kabel oder Material anlegen …</option>' + og('Kabel', free.filter(i => i.class !== 'material')) + og('Material', free.filter(i => i.class === 'material'));
      }
    }
    // Schließen = fertig: sofort zu, Änderungen werden im Hintergrund gespeichert
    function fin(then) { S.viewBox = null; S.onSynced = null; close(); if (then) then(); flush().catch(() => {}).then(() => load()).catch(() => {}); }
    m.addEventListener('click', e => {
      const dfx = e.target.closest('[data-dfx]');
      if (dfx) { const iid = dfx.dataset.dfx; defectFlow(iid, id, qtyOf(iid)).then(paint); return; }
      const bc = e.target.closest('[data-bcart]');
      if (bc) { quickIn(bc.dataset.bcart, { box: id, onDone: () => { seen.add(bc.dataset.bcart); paint(); } }); return; }
      const bq = e.target.closest('[data-bq]');
      if (bq) {
        const d = +bq.dataset.bq, iid = bq.dataset.id, it = itemById(iid); if (d < 0 && qtyOf(iid) < 1) return;
        if (d > 0 && !(it.out_mine > 0)) return showToast(it.out > 0 ? `${it.out}× unterwegs bei anderen: unter „Unterwegs“ einbuchen. Neue Kabel über den Einkaufswagen hinzufügen.` : 'Nichts unterwegs. Neue Kabel fügst du über den Einkaufswagen hinzu.', 'info');
        bump(iid, id, d, ($('#bx-proj', m) || {}).value || ''); paint(); render(); if (window.navigator.vibrate) navigator.vibrate(12); return;
      }
      if (e.target.closest('[data-fin]')) return fin();
      const t = e.target.closest('[data-b]'); if (!t) return; const a = t.dataset.b;
      if (a === 'label') return boxLabel(id);
    });
    m.addEventListener('change', e => {
      if (e.target.id === 'bx-add' && e.target.value === '__new') { e.target.value = ''; wizard(id); paint(); pk(m); return; }
      if (e.target.id === 'bx-add' && e.target.value) { const v = e.target.value; e.target.value = ''; quickIn(v, { box: id, onDone: () => { seen.add(v); paint(); pk(m); } }); } });
    S.onSynced = () => { if (S.viewBox === id) paint(); };
    pk(m); paint();
  }
  function boxLabel(id) {
    const b = boxById(id); if (!b) return;
    LabelPrinter.open([{ code: b.qr_code, title: b.name, nr: '', sub: b.location_name || 'Kabelkiste' }], { sticky: true });
  }
  // Kabel-Etiketten: gleicher Druckdialog und Drucker wie bei den QR-Etiketten, nur anderes Etikettenformat (42 × 30 mm)
  function printCable(lens) {
    LabelPrinter.open([{ code: 'cable', title: 'Kabel', lines: ['', ''] }], { sticky: true, cable: { prefix: S.data.label.prefix, lengths: lens || '' } });
  }

  // ── Rückfragen ──
  function ask(title, body, okLabel) {
    return new Promise(res => {
      const { m, close } = cbModal(`<div class="modal-header"><div class="modal-title">${esc(title)}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div><div style="margin:0 0 4px;line-height:1.5">${body}</div><div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="ask-ok">${esc(okLabel)}</button></div>`, 440);
      let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
      m.addEventListener('click', e => { if (e.target.closest('[data-close]')) fin(false); }, true);
      $('#ask-ok', m).addEventListener('click', () => { fin(true); close(); });
    });
  }
  // Doppelte oder sehr ähnliche Artikel erkennen
  const norm = (t) => String(t || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');
  function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
  function dupCheck(self, cls, kind, variant, lenTxt) {
    const mat = cls === 'material', lens = mat ? [null] : (String(lenTxt || '').split(LEN_SPLIT).filter(Boolean).map(x => parseFloat(x.replace(',', '.'))).filter(x => !isNaN(x)));
    const a = norm(variant), exact = [], exactItems = [], similar = []; let fresh = 0;
    (lens.length ? lens : [null]).forEach(len => {
      let hit = false;
      S.data.items.forEach(i => {
        if ((self && i.id === self.id) || (i.class === 'material') !== mat || (!mat && (i.kind !== kind || (i.length_m == null ? null : +i.length_m) !== len))) return;
        const b = norm(i.variant);
        if (a === b) { exact.push(i.label); exactItems.push(i); hit = true; }
        else if (a && b && ((a.includes(b) && b.length >= 3) || (b.includes(a) && a.length >= 3) || lev(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.25)))) { similar.push(i.label); }
      });
      if (!hit) fresh++;
    });
    return { exact: [...new Set(exact)], exactItems: [...new Set(exactItems)], similar: [...new Set(similar)], fresh };
  }

  // ── Neu / Ändern ──
  // Kabel mit Stecker auf der einen und Buchse auf der anderen Seite (Verlängerungs-Typ); alles andere hat an beiden Enden Stecker
  const FEM_B = new Set(['xlr', 'xlr5', 'minixlr', 'dmx', 'powercon', 'true1', 'cee', 'cee32', 'cee63', 'kaltgeraet', 'c19', 'speakon']); // Kabel hat hier Stecker und Buchse
  // ─── Neu einbuchen: Assistent in drei Schritten (3.410.54) ───
  // 1 Was (Kabel, Adapter, Material) · 2 Anschluss bzw. Von/Auf bzw. Material · 3 Länge, Menge, Ort. Bearbeiten bleibt in itemModal.
  const WZ_ART = {
    cable: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="1.5" width="3" height="6.5" rx="1.5"/><rect x="14" y="1.5" width="3" height="6.5" rx="1.5"/><path d="M5 9h14v3a7 7 0 0 1-3.5 6.06V22h-7v-3.94A7 7 0 0 1 5 12z"/></svg>',
    adapter: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="6.5" width="7.5" height="11" rx="2.2"/><rect x="15" y="6.5" width="7.5" height="11" rx="2.2"/><path d="M10 8.2l4 3.8-4 3.8z"/></svg>',
    material: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M11 2.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zm0 5.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/><rect x="13" y="18" width="9" height="3.5" rx="1.75"/></svg>'
  };
  const WZ_TXT = { cable: ['Kabel', 'Zwei Enden und eine Länge, z. B. XLR 10 m'], adapter: ['Adapter', 'Von einem Anschluss auf einen anderen, auch Y'], material: ['Material', 'Verbrauch ohne Stecker, z. B. Gaffer-Tape, Batterien'] };
  const WZ_LEN = ['1', '2', '3', '5', '10', '15', '20', '25', '50'];
  const WZ_MF = new Set(['xlr', 'xlr5', 'minixlr', 'dmx', 'powercon', 'true1', 'cee', 'cee32', 'cee63', 'c19', 'speakon', 'schuko', 'eurostecker', 'c5', 'c7']);
  const wzStd = (k) => k === 'kaltgeraet' ? [{ conn: 'kaltgeraet', gender: 'F', count: 1 }, { conn: 'schuko', gender: 'M', count: 1 }] : WZ_MF.has(k) ? [{ conn: k, gender: 'M', count: 1 }, { conn: k, gender: 'F', count: 1 }] : [{ conn: k, gender: 'M', count: 1 }, { conn: k, gender: 'M', count: 1 }];
  const wzRecent = () => { try { return JSON.parse(cbStore.get('recent', '[]')).filter(id => itemById(id)).slice(0, 4); } catch (e) { return []; } };
  const wzRemember = (ids) => { const l = [...new Set([...ids, ...wzRecent()])].slice(0, 8); cbStore.set('recent', JSON.stringify(l)); };
  const lenFmt = (l) => String(l).replace('.', ',') + ' m';

  function wizard(presetBox) {
    const { m, close } = cbModal(`<div class="wz-head"><button type="button" class="wz-back" data-wz-back aria-label="Zurück">${icon('chevron')}</button><div class="wz-tt"><div class="wz-sub" id="wz-sub"></div><div class="modal-title" id="wz-title"></div></div><div class="wz-dots" aria-hidden="true"><i></i><i></i><i></i></div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="wz-body" id="wz-body"></div>
      <div class="wz-foot"><div class="wz-sum" id="wz-sum"></div><button class="btn btn-primary" id="wz-ok" disabled>Weiter</button></div>`, 780);
    const md = m.querySelector('.modal'); md.classList.add('wz');
    const conns = () => (S.data.connectors || []).filter(c => !c.hidden);
    const cLab = (k) => ((S.data.connectors || []).find(x => x.key === k) || {}).label || k;
    const GRP = ['Audio', 'Video', 'Daten', 'Netzwerk', 'Strom', 'Licht', 'Glasfaser', 'Sonstige', 'Eigene'];
    const groups = () => { const g = [...new Set(conns().map(c => c.group || 'Sonstige'))]; return g.sort((a, b) => (GRP.indexOf(a) + 1 || 99) - (GRP.indexOf(b) + 1 || 99)); };
    const st = { step: 1, cls: '', q: '', grp: cbStore.get('wz_grp', ''), kind: '', ends: null, a: { conn: '', gender: 'M', count: 1 }, b: { conn: '', gender: 'F', count: 1 }, side: 'a', mkind: '', mitem: '', mname: '', unit: 'Stück', lens: {}, other: '', qty: 1, box: presetBox || cbStore.get('wz_box', '') , busy: false };
    const set = (sel, h) => { m.querySelector(sel).innerHTML = h; };
    const tile = (on, attrs, ic, lab, sub) => `<button type="button" class="wz-t${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}"><span class="wz-ti">${ic}</span><span class="wz-tl">${esc(lab)}</span>${sub ? `<span class="wz-ts">${esc(sub)}</span>` : ''}</button>`;
    const seg = (name, val, opts) => `<div class="segmented wz-seg" role="group">${opts.map(([v, l]) => `<button type="button" class="segmented-item${val === v ? ' active' : ''}" data-${name}="${v}" aria-pressed="${val === v}">${l}</button>`).join('')}</div>`;
    const gTxt = (g) => g === 'M' ? 'Stecker' : 'Buchse';
    const endTxt = (e) => (e.count > 1 ? '2× ' : '') + cLab(e.conn) + ' ' + gTxt(e.gender);

    // Anschluss-Raster mit Suche und Gruppen
    function connGrid(cur) {
      const t = st.q.trim().toLowerCase(), gs = groups();
      if (!gs.includes(st.grp)) st.grp = gs[0] || '';
      const list = conns().filter(c => t ? (c.label + ' ' + (c.group || '')).toLowerCase().includes(t) : (c.group || 'Sonstige') === st.grp);
      return `<label class="wz-search">${icon('search')}<input type="search" id="wz-q" placeholder="Suchen in ${conns().length} Anschlüssen, z. B. HDMI, Powercon, LC" value="${esc(st.q)}" autocomplete="off" aria-label="Anschluss suchen" /></label>
        ${t ? '' : `<div class="wz-chips" role="tablist">${gs.map(g => `<button type="button" role="tab" class="wz-chip${g === st.grp ? ' on' : ''}" aria-selected="${g === st.grp}" data-grp="${esc(g)}">${esc(g)}<i>${conns().filter(c => (c.group || 'Sonstige') === g).length}</i></button>`).join('')}</div>`}
        <div class="wz-grid">${list.map(c => tile(c.key === cur, `data-conn="${esc(c.key)}"`, connIcon(c.key), c.label)).join('') || '<p class="wz-none">Nichts gefunden. Neue Anschlüsse legst du unter Einstellungen → Stammdaten an.</p>'}</div>`;
    }
    function endCard(sd, e, on, cap) {
      return `<div class="wz-end${on ? ' on' : ''}"><button type="button" class="wz-end-h" data-side="${sd}"><span class="wz-ei">${e.conn ? connIcon(e.conn) : icon('plus')}</span><span><small>${cap}${on && cls() === 'adapter' ? ' · wählst du gerade' : ''}</small><b>${e.conn ? esc(cLab(e.conn)) : 'Anschluss wählen'}</b></span></button>
        <div class="wz-end-c">${seg('g' + sd, e.gender, [['M', 'Stecker'], ['F', 'Buchse']])}${cls() === 'adapter' ? seg('n' + sd, e.count > 1 ? '2' : '1', [['1', '1×'], ['2', '2× Y']]) : ''}</div></div>`;
    }
    const cls = () => st.cls;
    const kindLab = () => cLab(st.kind);
    const exItem = (l) => S.data.items.find(i => i.class === 'cable' && kKeyOfLab(i.kind) === st.kind && Number(i.length_m) === Number(l) && st.ends && (!i.a_conn || (i.a_conn === st.ends[0].conn && i.a_gender === st.ends[0].gender && i.b_conn === st.ends[1].conn && i.b_gender === st.ends[1].gender) || (i.a_conn === st.ends[1].conn && i.a_gender === st.ends[1].gender && i.b_conn === st.ends[0].conn && i.b_gender === st.ends[0].gender)));
    const kKeyOfLab = (lab) => { const c = (S.data.connectors || []).find(x => x.label.toLowerCase() === String(lab || '').toLowerCase()); return c ? c.key : ''; };
    const places = () => { const s = document.createElement('select'); s.innerHTML = placeOpts(st.box, null, false); return [...s.options].filter(o => o.value).map(o => ({ v: o.value, t: o.textContent })); };
    const total = () => cls() === 'cable' ? Object.values(st.lens).reduce((a, b) => a + b, 0) : st.qty;
    const step = (n) => num(n);

    function draw() {
      const s = st.step, c = cls();
      md.dataset.step = s;
      m.querySelectorAll('.wz-dots i').forEach((d, k) => d.classList.toggle('on', k < s));
      m.querySelector('[data-wz-back]').hidden = s === 1;
      const ok = $('#wz-ok', m); let sum = '', can = false, okTxt = 'Weiter';
      if (s === 1) {
        set('#wz-sub', 'Schritt 1 von 3'); set('#wz-title', 'Was buchst du ein?');
        const rec = wzRecent().map(itemById);
        set('#wz-body', `<div class="wz-kinds">${['cable', 'adapter', 'material'].map(k => `<button type="button" class="wz-kind" data-cls="${k}"><span class="wz-art wz-art-${k}">${WZ_ART[k]}</span><b>${WZ_TXT[k][0]}</b><span>${WZ_TXT[k][1]}</span></button>`).join('')}</div>
          ${rec.length ? `<div class="wz-lab">Noch einmal dasselbe wie zuletzt</div><div class="wz-recent">${rec.map(i => `<button type="button" class="wz-rc" data-again="${esc(i.id)}"><span class="wz-rci">${i.class === 'adapter' ? connIcon(i.a_conn) : iconFor(i)}</span>${esc(i.class === 'cable' ? i.kind + (i.variant ? ' ' + i.variant : '') + (i.length_m != null ? ' ' + lenFmt(i.length_m) : '') : i.variant || i.kind)}</button>`).join('')}</div>` : ''}`);
        sum = 'Ein Tipp auf eine Karte führt zum nächsten Schritt.'; ok.hidden = true;
      } else if (s === 2) {
        ok.hidden = false;
        if (c === 'cable') {
          set('#wz-sub', 'Kabel · Schritt 2 von 3'); set('#wz-title', 'Welcher Anschluss?');
          set('#wz-body', connGrid(st.kind));
          can = !!st.kind; sum = st.kind ? `Gewählt: <b>${esc(kindLab())}</b>` : 'Tippe einen Anschluss an.';
        } else if (c === 'adapter') {
          set('#wz-sub', 'Adapter · Schritt 2 von 3'); set('#wz-title', 'Von welchem Anschluss auf welchen?');
          set('#wz-body', `<div class="wz-pair">${endCard('a', st.a, st.side === 'a', 'Von')}<span class="wz-arr" aria-hidden="true">→</span>${endCard('b', st.b, st.side === 'b', 'Auf')}</div>${connGrid(st[st.side].conn)}`);
          can = !!(st.a.conn && st.b.conn); sum = can ? `Ergibt: <b>${esc(endTxt(st.a) + ' → ' + endTxt(st.b))}</b>` : `Wähle den Anschluss für „${st.side === 'a' ? 'Von' : 'Auf'}“.`;
        } else {
          set('#wz-sub', 'Material · Schritt 2 von 3'); set('#wz-title', 'Was genau?');
          const mk = (S.data.matkinds || []).filter(x => !x.hidden);
          if (!st.mkind && mk.length) st.mkind = mk[0].label;
          const have = S.data.items.filter(i => i.class === 'material' && i.kind === st.mkind);
          set('#wz-body', `<div class="wz-grid">${mk.map(k => tile(k.label === st.mkind, `data-mkind="${esc(k.label)}"`, catIcon(k.icon || 'box'), k.label)).join('')}</div>
            ${have.length ? `<div class="wz-lab">${esc(st.mkind)}, das es bei dir schon gibt</div><div class="wz-pills">${have.map(i => { const n = i.boxes.reduce((a, b) => a + b.qty, 0); return `<button type="button" class="wz-pill${st.mitem === i.id ? ' on' : ''}" data-mitem="${esc(i.id)}">${esc(i.variant || i.kind)}<small>${n} ${esc(i.unit || 'Stück')}</small></button>`; }).join('')}</div>` : ''}
            <div class="wz-lab">${have.length ? 'Oder neu anlegen' : 'Bezeichnung'}</div><div class="wz-new"><input class="form-input" id="wz-mname" placeholder="z. B. Gaffer schwarz 50 mm" value="${esc(st.mname)}" autocomplete="off" aria-label="Neues Material" /><select class="form-select" id="wz-unit" aria-label="Einheit">${UNITS.map(u => `<option ${u === st.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></div>`);
          can = !!(st.mitem || st.mname.trim()); const it = st.mitem && itemById(st.mitem);
          sum = it ? `Gewählt: <b>${esc(it.variant || it.kind)}</b>` : st.mname.trim() ? `Neu: <b>${esc(st.mname.trim())}</b>, gezählt in ${esc(st.unit)}` : 'Wähle vorhandenes Material oder gib einen Namen ein.';
        }
      } else {
        ok.hidden = false;
        const it = c === 'material' && st.mitem ? itemById(st.mitem) : null;
        const name = c === 'cable' ? kindLab() + '-Kabel' : c === 'adapter' ? 'Adapter' : (it ? it.variant || it.kind : st.mname.trim());
        set('#wz-sub', esc(name) + ' · Schritt 3 von 3'); set('#wz-title', c === 'cable' ? 'Wie lang, wie viele, wohin?' : 'Wie viele, wohin?');
        const pl = places(), plShow = pl.slice(0, 3);
        if (st.box && !plShow.some(p => p.v === st.box)) { const p = pl.find(x => x.v === st.box); if (p) plShow[2] = p; }
        const unit = c === 'material' ? (it ? it.unit : st.unit) || 'Stück' : 'Stück';
        const stepper = (k, n) => `<div class="wz-st"><button type="button" data-sk="${k}" data-d="-1" aria-label="Eins weniger"${n < 1 ? ' disabled' : ''}>−</button><b>${n}</b><button type="button" data-sk="${k}" data-d="1" aria-label="Eins mehr">+</button></div>`;
        let top = '';
        if (c === 'cable') {
          const ls = Object.keys(st.lens).sort((a, b) => a - b);
          const e = st.ends;
          top = `<div class="wz-ends">${['a', 'b'].map((sd, k) => `<div class="wz-endr"><span class="wz-ei sm">${connIcon(e[k].conn)}</span><b>${esc(cLab(e[k].conn))}</b>${seg('eg' + k, e[k].gender, [['M', 'Stecker'], ['F', 'Buchse']])}</div>`).join('<span class="wz-arr" aria-hidden="true">↔</span>')}</div>
            <div class="wz-lab">Längen, mehrere möglich</div><div class="wz-lens">${WZ_LEN.map(l => `<button type="button" class="wz-chip${st.lens[l] !== undefined ? ' on' : ''}" data-len="${l}">${lenFmt(l)}</button>`).join('')}<input class="form-input wz-other" id="wz-other" placeholder="andere, z. B. 7,5" value="${esc(st.other)}" inputmode="decimal" autocomplete="off" aria-label="Andere Länge" /></div>
            ${ls.length ? `<div class="wz-rows">${ls.map(l => { const ex = exItem(l); return `<div class="wz-row"><b>${esc(kindLab())} ${lenFmt(l)}</b><span class="${ex ? 'wz-ex' : 'wz-nw'}">${ex ? 'gibt es schon, ' + ex.boxes.reduce((a, b) => a + b.qty, 0) + ' da' : 'neu'}</span>${stepper(l, st.lens[l])}</div>`; }).join('')}</div>` : ''}`;
        } else {
          top = `<div class="wz-row wz-row-1"><b>Wie viele?</b><span class="wz-nw">${esc(unit)}</span>${stepper('qty', st.qty)}</div>`;
        }
        set('#wz-body', `${top}<div class="wz-lab">Wohin?</div><div class="wz-places">${plShow.map(p => `<button type="button" class="wz-pl${st.box === p.v ? ' on' : ''}" data-box="${esc(p.v)}"><b>${esc(p.t.split(' · ')[0])}</b><span>${esc(p.t.split(' · ').slice(1).join(' · ') || ' ')}</span></button>`).join('')}${pl.length > 3 ? `<select class="form-select wz-more" id="wz-more" aria-label="Anderer Ort"><option value="">Andere …</option>${pl.filter(p => !plShow.includes(p)).map(p => `<option value="${esc(p.v)}" ${p.v === st.box ? 'selected' : ''}>${esc(p.t)}</option>`).join('')}</select>` : ''}<button type="button" class="wz-pl${st.box === '-' ? ' on' : ''}" data-box="-"><b>Nur anlegen</b><span>nichts einbuchen</span></button></div>`);
        const n = total(), boxOk = st.box === '-' || pl.some(p => p.v === st.box);
        can = boxOk && (st.box === '-' ? (c !== 'cable' || Object.keys(st.lens).length > 0) : n > 0) && (c !== 'cable' || Object.keys(st.lens).length > 0);
        const bt = (pl.find(p => p.v === st.box) || {}).t;
        sum = !boxOk ? 'Wähle, wohin es kommt.' : st.box === '-' ? 'Wird nur angelegt, ohne Bestand.' : `${n} ${c === 'cable' ? (n === 1 ? 'Kabel' : 'Kabel') : esc(unit)} nach <b>${esc(bt || '')}</b>`;
        okTxt = st.box === '-' ? 'Anlegen' : n ? n + ' einbuchen' : 'Einbuchen';
      }
      ok.disabled = !can || st.busy; ok.textContent = st.busy ? 'Moment …' : okTxt; set('#wz-sum', sum);
    }

    function go(n) { st.step = n; st.q = ''; draw(); const b = $('#wz-body', m); b.scrollTop = 0; const q = $('#wz-q', m); if (q && matchMedia('(pointer: fine)').matches) q.focus({ preventScroll: true }); }

    async function submit() {
      const c = cls(), box = st.box === '-' ? '' : st.box; st.busy = true; draw();
      try {
        let lines = [], made = 0, had = 0;
        if (c === 'cable') {
          for (const l of Object.keys(st.lens)) {
            const r = await api.post('/api/cables/items', { class: 'cable', kind: kindLab(), variant: '', lengths: l, a: st.ends[0], b: st.ends[1] });
            const id = (r.ids || [])[0] || (r.existing || [])[0]; made += r.created || 0; if (!r.created) had++;
            if (id && st.lens[l] > 0) lines.push({ item_id: id, box_id: box, qty: st.lens[l] });
          }
        } else if (c === 'adapter') {
          const r = await api.post('/api/cables/items', { class: 'adapter', a: st.a, b: st.b, lengths: '' });
          const id = (r.ids || [])[0] || (r.existing || [])[0]; made += r.created || 0; if (!r.created) had++;
          if (id) lines.push({ item_id: id, box_id: box, qty: st.qty });
        } else {
          let id = st.mitem;
          if (!id) { const r = await api.post('/api/cables/items', { class: 'material', kind: st.mkind || 'Sonstiges', variant: st.mname.trim(), unit: st.unit }); id = (r.ids || [])[0]; made += r.created || 0; if (!id) { const ex = S.data.items.find(i => i.class === 'material' && i.kind === st.mkind && (i.variant || '').toLowerCase() === st.mname.trim().toLowerCase()); id = ex && ex.id; had++; } }
          else had++;
          if (id) lines.push({ item_id: id, box_id: box, qty: st.qty });
        }
        const ids = lines.map(x => x.item_id);
        if (box) { lines = lines.filter(x => x.qty > 0); if (lines.length) await api.post('/api/cables/move', { action: 'in', fresh: true, lines }); cbStore.set('wz_box', st.box); }
        wzRemember(ids);
        close(); await load(); if (presetBox) openBox(presetBox);
        const n = lines.reduce((a, x) => a + x.qty, 0);
        showToast(box && n ? `${n} eingebucht${made ? ', ' + made + ' neu angelegt' : ''}` : made ? made + ' angelegt' : 'Gab es schon', 'success');
      } catch (e) { st.busy = false; draw(); showToast(e.message, 'error'); }
    }

    m.addEventListener('click', e => {
      const t = e.target.closest('button,[data-box]'); if (!t || t.disabled) return; const d = t.dataset;
      if (d.cls) { st.cls = d.cls; return go(2); }
      if (d.again) { close(); return quickIn(d.again, {}); }
      if (t.matches('[data-wz-back]')) return go(st.step - 1);
      if (d.grp !== undefined) { st.grp = d.grp; cbStore.set('wz_grp', d.grp); return draw(); }
      if (d.conn) {
        if (cls() === 'cable') { if (st.kind !== d.conn) { st.kind = d.conn; st.ends = wzStd(d.conn); st.lens = {}; } return draw(); }
        const sd = st.side; st[sd].conn = d.conn; const o = sd === 'a' ? 'b' : 'a'; if (!st[o].conn) st.side = o; st.q = ''; return draw();
      }
      if (d.side) { st.side = d.side; return draw(); }
      for (const sd of ['a', 'b']) { if (d['g' + sd] !== undefined) { st[sd].gender = d['g' + sd]; return draw(); } if (d['n' + sd] !== undefined) { st[sd].count = +d['n' + sd]; return draw(); } }
      for (const k of [0, 1]) if (d['eg' + k] !== undefined) { st.ends[k].gender = d['eg' + k]; return draw(); }
      if (d.mkind) { st.mkind = d.mkind; st.mitem = ''; return draw(); }
      if (d.mitem) { st.mitem = st.mitem === d.mitem ? '' : d.mitem; if (st.mitem) st.mname = ''; return draw(); }
      if (d.len) { if (st.lens[d.len] !== undefined) delete st.lens[d.len]; else st.lens[d.len] = 1; return draw(); }
      if (d.sk !== undefined) { if (d.sk === 'qty') st.qty = Math.max(0, st.qty + Number(d.d)); else st.lens[d.sk] = Math.max(0, (st.lens[d.sk] || 0) + Number(d.d)); return draw(); }
      if (d.box !== undefined) { st.box = d.box; return draw(); }
      if (t.id === 'wz-ok') return st.step < 3 ? go(st.step + 1) : submit();
    });
    m.addEventListener('dblclick', e => { const t = e.target.closest('[data-conn],[data-mitem]'); if (t && st.step === 2 && !$('#wz-ok', m).disabled && cls() !== 'adapter') go(3); });
    m.addEventListener('input', e => {
      if (e.target.id === 'wz-q') { st.q = e.target.value; const pos = e.target.selectionStart; draw(); const q = $('#wz-q', m); q.focus(); q.setSelectionRange(pos, pos); }
      if (e.target.id === 'wz-mname') { st.mname = e.target.value; if (st.mname) st.mitem = ''; m.querySelectorAll('.wz-pill.on').forEach(p => p.classList.remove('on')); const ok = $('#wz-ok', m); ok.disabled = !(st.mitem || st.mname.trim()); set('#wz-sum', st.mname.trim() ? `Neu: <b>${esc(st.mname.trim())}</b>, gezählt in ${esc(st.unit)}` : 'Wähle vorhandenes Material oder gib einen Namen ein.'); }
    });
    m.addEventListener('change', e => {
      if (e.target.id === 'wz-unit') { st.unit = e.target.value; draw(); }
      if (e.target.id === 'wz-more' && e.target.value) { st.box = e.target.value; draw(); }
      if (e.target.id === 'wz-other') { const l = String(e.target.value).replace(',', '.').trim(); st.other = ''; if (l && Number(l) > 0) st.lens[String(Number(l))] = 1; draw(); }
    });
    m.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      if (e.target.id === 'wz-q') { const first = m.querySelector('[data-conn]'); if (first) { e.preventDefault(); first.click(); if (cls() === 'cable') go(3); } }
      else if (e.target.id === 'wz-other') { e.preventDefault(); e.target.blur(); }
      else if (e.target.id === 'wz-mname' && !$('#wz-ok', m).disabled) { e.preventDefault(); go(3); }
    });
    draw();
  }
  function itemModal(it, presetBox) {
    let cls = it ? it.class : 'cable';
    const LENQ = ['0.3', '0.5', '1', '2', '3', '5', '10', '15', '20', '25', '50'];
    const GRP = ['Eigene', 'Audio', 'Video', 'Daten', 'Strom', 'Glasfaser', 'Sonstige'];
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">${it ? 'Ändern' : 'Neu anlegen'}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      ${it ? '' : `<div class="segmented nm-cls" id="nm-cls"><button type="button" class="segmented-item" data-c="cable">Kabel</button><button type="button" class="segmented-item" data-c="adapter">Adapter</button><button type="button" class="segmented-item" data-c="material">Material</button></div>`}
      <div class="nm-body">
        <div class="nm-art" id="nm-art"></div>
        <div class="nm-sec" id="nm-kind"><div class="nm-lab" id="nm-kind-l"></div><div id="nm-kind-h"></div></div>
        <div class="nm-sec" id="nm-ad" hidden></div>
        <div class="nm-sec" id="nm-ends" hidden><div class="nm-lab">Enden</div><div id="nm-ends-h"></div></div>
        <div class="nm-sec" id="nm-unit" hidden><div class="nm-lab">Einheit</div><div class="chip-row" id="nm-units" style="margin:0"></div></div>
        <button type="button" class="nm-link" id="nm-len-tg" hidden>${icon('plus')}Mit Kabelstück: Länge angeben</button>
        <div class="nm-sec" id="nm-len"><div class="nm-lab" id="nm-len-l"></div><div class="chip-row" id="nm-lenq" style="margin:0 0 8px"></div><input class="form-input" id="nm-len-i" autocomplete="off" placeholder="oder eigene Längen, z. B. 7,5 12" /></div>
        <div class="nm-sec" id="nm-var"><div class="nm-lab" id="nm-var-l"></div><input class="form-input" id="nm-var-i" autocomplete="off" /></div>
        <details class="nm-more" id="nm-more"><summary>Weitere Angaben <span class="nm-more-h">${it ? 'Fremdbestand, Notiz' : 'Gleich einbuchen, Fremdbestand, Notiz'}</span></summary>
          ${it ? '' : `<div class="nm-sec"><div class="nm-lab">Gleich einbuchen</div><div style="display:flex;gap:8px"><div style="flex:1;min-width:0"><select class="form-select" id="ci-box" aria-label="Ort" data-pk-title="Ort">${placeOpts(presetBox || '', null, false).replace('Wo? Kiste oder Lagerort …', 'Noch nicht einbuchen')}</select></div><input class="form-input" type="number" min="0" id="ci-qty" value="${presetBox ? 1 : 0}" style="width:90px" inputmode="numeric" aria-label="Menge" /></div></div>`}
          <div class="nm-sec" id="nm-fr"><div class="nm-lab">Davon Fremdbestand (gehört dir nicht)</div><div style="display:flex;gap:8px"><input class="form-input" id="nm-fq" type="number" min="0" inputmode="numeric" placeholder="0" style="flex:0 0 96px" aria-label="Anzahl Fremdbestand" /><input class="form-input" id="nm-fo" maxlength="60" placeholder="Eigentümer, z. B. Firma X" autocomplete="off" style="flex:1;min-width:0" aria-label="Eigentümer" /></div></div>
          <div class="nm-sec"><div class="nm-lab">Notiz</div><input class="form-input" id="nm-note" autocomplete="off" aria-label="Notiz" /></div>
        </details>
      </div>
      <div id="nm-dup"></div><div class="nm-sum" id="nm-sum"></div>
      <div class="modal-footer">${it ? '<button class="btn btn-ghost" id="ci-del" style="margin-right:auto">Entfernen</button>' : ''}<button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="ci-ok">Speichern</button></div>`, 780);
    m.querySelector('.modal').classList.add('nm');
    const v = (s) => $(s, m).value, lenTxt = (x) => x === null || x === undefined ? 'ohne Länge' : String(x).replace('.', ',') + ' m';
    const st = { kind: it && it.class !== 'adapter' ? it.kind : '', unit: (it && it.unit) || '', a: { conn: '', gender: 'M', count: 1 }, b: { conn: '', gender: 'F', count: 1 }, act: it ? null : 'a', actE: null, len: !!(it && it.length_m != null) };
    if (it && it.class === 'adapter') { st.a = { conn: it.a_conn, gender: it.a_gender || '', count: it.a_count || 1 }; st.b = { conn: it.b_conn, gender: it.b_gender || '', count: it.b_count || 1 }; }
    const qState = { kind: '', a: '', b: '', ea: '', eb: '' }, gState = {};
    // Kabel-Enden: üblich je Art (Netzkabel = Kaltgerät ↔ Schuko, XLR = Stecker ↔ Buchse …); abweichend frei wählbar
    const MF = new Set(['xlr', 'xlr5', 'minixlr', 'dmx', 'powercon', 'true1', 'cee', 'cee32', 'cee63', 'c19', 'speakon', 'schuko', 'eurostecker', 'c5', 'c7']);
    const kKey = () => { const c = (S.data.connectors || []).find(x => x.label.toLowerCase() === String(st.kind).toLowerCase()); return c ? c.key : ''; };
    const stdE = (k) => k === 'kaltgeraet' ? [{ conn: 'kaltgeraet', gender: 'F' }, { conn: 'schuko', gender: 'M' }] : MF.has(k) ? [{ conn: k, gender: 'M' }, { conn: k, gender: 'F' }] : [{ conn: k, gender: 'M' }, { conn: k, gender: 'M' }];
    const eqE = (x, y) => x.conn === y.conn && x.gender === y.gender;
    const cE = { a: null, b: null, k: '' }; // aktuelle Enden; k = Art, für die sie gelten
    function syncEnds() {
      const k = kKey();
      if (k !== cE.k) { cE.k = k; if (it && it.class === 'cable' && it.a_conn && k === kKeyOf(it.kind)) { cE.a = { conn: it.a_conn, gender: it.a_gender || 'M' }; cE.b = { conn: it.b_conn, gender: it.b_gender || 'M' }; } else if (k) { const d = stdE(k); cE.a = { ...d[0] }; cE.b = { ...d[1] }; } else { cE.a = cE.b = null; } }
    }
    const kKeyOf = (lab) => { const c = (S.data.connectors || []).find(x => x.label.toLowerCase() === String(lab).toLowerCase()); return c ? c.key : ''; };
    const cLab = (k) => ((S.data.connectors || []).find(x => x.key === k) || {}).label || k;
    // Kabel-Enden: zwei Felder wie beim Adapter. Voreinstellung je Kabelart; ein Tipp auf das Feld wählt einen anderen Anschluss (z. B. Kaltgerät → Schuko)
    const ECAP = { a: 'Links', b: 'Rechts' };
    function endSlot(sd) {
      const e = cE[sd], on = st.actE === sd;
      return `<div class="ad-slot${on ? ' on' : ''}"><button type="button" class="ad-hit" data-eslot="${sd}" aria-pressed="${on}" aria-label="${ECAP[sd]}: ${esc(cLab(e.conn))}, anderen Anschluss wählen"><span class="ad-cap">${ECAP[sd]}</span><span class="ad-ic">${connIcon(e.conn)}${e.gender ? `<i class="cb-g ${e.gender === 'M' ? 'm' : 'f'}" aria-hidden="true"></i>` : ''}</span><b class="ad-nm" data-cap="${ECAP[sd]}">${esc(cLab(e.conn))}</b></button>
        <div class="ad-ctl"><div class="segmented ad-g" role="group" aria-label="${ECAP[sd]}: Stecker oder Buchse">${['M', 'F'].map(g => `<button type="button" class="segmented-item${e.gender === g ? ' active' : ''}" data-ecs="${sd}" data-g="${g}" aria-pressed="${e.gender === g}"><i class="ad-gd ${g === 'M' ? 'm' : 'f'}" aria-hidden="true"></i>${gTxt(g)}</button>`).join('')}</div></div></div>`;
    }
    function drawEnds() {
      syncEnds(); const box = $('#nm-ends', m), k = cE.k;
      box.hidden = !(cls === 'cable' && k); if (box.hidden) return;
      const sd = st.actE, keep = document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-pk-q="ea"],[data-pk-q="eb"]');
      const pick = sd ? `<div class="ad-pick"><div class="ad-pick-h"><span class="nm-lab" style="margin:0">Anderer Anschluss für „${ECAP[sd]}“</span><button type="button" class="btn btn-ghost btn-sm" data-eslot-close>Fertig</button></div>${pickerHtml('e' + sd, adOptions(), '', qState['e' + sd], false)}</div>` : '';
      $('#nm-ends-h', m).innerHTML = `<div class="ad-pair">${endSlot('a')}<button type="button" class="ad-swap" data-eswap title="Enden tauschen" aria-label="Enden tauschen">⇄</button>${endSlot('b')}</div>${sd ? '' : `<p class="ad-help">${cE.a.conn === cE.b.conn && cE.a.gender !== cE.b.gender ? 'Üblich: ein Stecker, eine Buchse.' : 'Stecker oder Buchse stellst du je Ende ein. Tippe ein Ende, wenn dort ein anderer Anschluss sitzt.'}</p>`}${pick}`;
      if (sd && keep) { const q = box.querySelector('.nm-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    }

    // Auswahlliste (Suche + schlichte Zeilen, nach Gruppen); nach der Wahl bleibt nur eine Zeile mit „Ändern“
    const kindOptions = (mat) => {
      const d = S.data;
      let base = mat ? (d.matkinds || []).filter(c => !c.hidden).map(c => ({ key: c.label, label: c.label, icon: c.icon || 'box', group: '' }))
        : (d.connectors || []).filter(c => !c.hidden).map(c => ({ key: c.label, label: c.label, icon: c.icon || c.key, group: c.group || 'Sonstige' }));
      if (!base.length && mat) base = (d.mkinds || []).map(k => ({ key: k, label: k, icon: MIC[k] || 'box', group: '' }));
      const cur = it && it.class !== 'adapter' && (it.class === 'material') === !!mat ? it.kind : '';
      if (cur && !base.some(o => o.label.toLowerCase() === cur.toLowerCase())) base.unshift({ key: cur, label: cur, icon: mat ? 'box' : 'plug', group: mat ? '' : 'Eigene' });
      return base;
    };
    const adOptions = () => (S.data.connectors || []).filter(c => !c.hidden).map(c => ({ key: c.key, label: c.label, icon: c.icon && ICONS[c.icon] ? c.icon : c.key, group: c.group || 'Sonstige' }));
    function pickerHtml(id, opts, cur, q, ro, ph) {
      const o = opts.find(x => String(x.key).toLowerCase() === String(cur).toLowerCase());
      if (o) return `<div class="nm-chosen"><span class="nm-ic">${catIcon(o.icon)}</span><b>${esc(o.label)}</b>${ro ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-pk-clear="${id}">Ändern</button>`}</div>`;
      const t = q.trim().toLowerCase(), list = opts.filter(x => !t || (x.label + ' ' + x.group).toLowerCase().includes(t));
      const names = GRP.concat([...new Set(list.map(x => x.group))].filter(g => g && !GRP.includes(g)));
      let groups = list.some(x => x.group) ? names.map(g => [g, list.filter(x => x.group === g)]).filter(x => x[1].length) : [['', list]];
      let tabs = '';
      if (!t && groups.length > 1) { const gcur = groups.some(x => x[0] === gState[id]) ? gState[id] : groups[0][0]; tabs = `<div class="segmented nm-gs" role="tablist" aria-label="Gruppe">${groups.map(([g]) => `<button type="button" role="tab" class="segmented-item${g === gcur ? ' active' : ''}" aria-selected="${g === gcur}" data-grp="${esc(g)}" data-gid="${id}">${esc(g)}</button>`).join('')}</div>`; groups = groups.filter(x => x[0] === gcur).map(([, l]) => ['', l]); }
      return `<input type="search" class="form-input nm-q" data-pk-q="${id}" placeholder="${esc(ph || 'Suchen, z. B. XLR, HDMI, USB …')}" autocomplete="off" value="${esc(q)}" />${tabs}
        <div class="nm-list" role="listbox">${groups.map(([g, l]) => `<div class="nm-col">${g ? `<div class="nm-g">${esc(g)}</div>` : ''}${l.map(x => `<button type="button" class="nm-row" role="option" data-pk="${id}" data-key="${esc(x.key)}"><span class="nm-ic">${catIcon(x.icon)}</span><span>${esc(x.label)}</span></button>`).join('')}</div>`).join('') || '<div class="nm-none">Nichts gefunden. Neue legst du unter Einstellungen → Stammdaten an.</div>'}</div>`;
    }
    const gTxt = (g) => g === 'M' ? 'Stecker' : g === 'F' ? 'Buchse' : 'egal';
    function drawKind() {
      const mat = cls === 'material', h = $('#nm-kind-h', m), keep = h.querySelector('.nm-q') === document.activeElement;
      const opts = kindOptions(mat), chosen = opts.some(x => String(x.key).toLowerCase() === String(st.kind).toLowerCase());
      h.innerHTML = pickerHtml('kind', opts, st.kind, qState.kind, false, mat ? 'Suchen, z. B. Tape, Batterien …' : '');
      if (cls !== 'adapter') m.querySelector('.modal').classList.toggle('nm-picking', !chosen);
      if (keep) { const q = h.querySelector('.nm-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
      drawEnds();
    }
    // Adapter: zwei Felder „Von“ und „Auf“ nebeneinander, darunter EINE Auswahlliste für das gerade aktive Feld
    const gShort = (g) => g === 'M' ? 'Stecker' : g === 'F' ? 'Buchse' : '';
    const CAP = { a: 'Von', b: 'Auf' };
    function adSlot(sd) {
      const e = st[sd], ro = !!it, on = !ro && st.act === sd, y = e.count > 1;
      const ic = e.conn ? `<span class="ad-ic${y ? ' y2' : ''}">${connIcon(e.conn)}${y ? connIcon(e.conn) + `<i class="nm-ec-n">${e.count}×</i>` : ''}${e.gender ? `<i class="cb-g ${e.gender === 'M' ? 'm' : 'f'}" aria-hidden="true"></i>` : ''}</span>` : `<span class="ad-ic ad-ic0">${icon('plus')}</span>`;
      const ctl = !e.conn ? '' : ro ? `<small class="ad-sub">${esc((y ? e.count + '× ' : '') + gShort(e.gender))}</small>`
        : `<div class="ad-ctl"><div class="segmented ad-g" role="group" aria-label="${CAP[sd]}: Stecker oder Buchse">${['M', 'F'].map(g => `<button type="button" class="segmented-item${e.gender === g ? ' active' : ''}" data-cs="${sd}" data-g="${g}" aria-pressed="${e.gender === g}"><i class="ad-gd ${g === 'M' ? 'm' : 'f'}" aria-hidden="true"></i>${gTxt(g)}</button>`).join('')}</div>
          <div class="segmented ad-n" role="group" aria-label="${CAP[sd]}: Anzahl Anschlüsse">${[1, 2].map(n => `<button type="button" class="segmented-item${(e.count || 1) === n ? ' active' : ''}" data-yn="${sd}" data-n="${n}" aria-pressed="${(e.count || 1) === n}" title="${n === 2 ? 'Zwei gleiche Anschlüsse auf dieser Seite (Y-Adapter)' : 'Ein Anschluss'}">${n === 2 ? '2× (Y)' : '1×'}</button>`).join('')}</div></div>`;
      return `<div class="ad-slot${on ? ' on' : ''}${e.conn ? '' : ' empty'}${ro ? ' ro' : ''}"><button type="button" class="ad-hit" data-slot="${sd}"${ro ? ' disabled' : ''} aria-pressed="${on}" aria-label="${CAP[sd]}: ${e.conn ? esc(cLab(e.conn)) + ', ändern' : 'Anschluss wählen'}"><span class="ad-cap">${CAP[sd]}</span>${ic}<b class="ad-nm" data-cap="${CAP[sd]}">${e.conn ? esc(cLab(e.conn)) : 'Anschluss wählen'}</b></button>${ctl}</div>`;
    }
    function drawAd() {
      const h = $('#nm-ad', m), sd = st.act, ro = !!it, fq = document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-pk-q]');
      let pick = '';
      if (!ro && sd) {
        pick = `<div class="ad-pick"><div class="ad-pick-h"><span class="nm-lab" style="margin:0">Anschluss für „${CAP[sd]}“</span>${st[sd].conn ? `<button type="button" class="btn btn-ghost btn-sm" data-slot-close>Fertig</button>` : ''}</div>
          ${pickerHtml(sd, adOptions(), '', qState[sd], false)}</div>`;
      }
      m.querySelector('.modal').classList.toggle('nm-picking', !ro && !!sd);
      h.innerHTML = `<div class="ad-pair">${adSlot('a')}${ro ? '<span class="ad-arr">→</span>' : `<button type="button" class="ad-swap" data-swap${st.a.conn || st.b.conn ? '' : ' disabled'} title="Seiten tauschen" aria-label="Seiten tauschen">⇄</button>`}${adSlot('b')}</div><div id="ad-meta"></div>${pick}`;
      if (sd && st[sd].conn) { const r = h.querySelector(`.nm-row[data-key="${CSS.escape(st[sd].conn)}"]`); if (r) { r.classList.add('active'); const L = r.closest('.nm-list'); if (L) L.scrollTop += r.getBoundingClientRect().top - L.getBoundingClientRect().top - (L.clientHeight - r.offsetHeight) / 2; } }
      // Ist die Liste zu, müssen „Von“ und „Auf“ (mit „doppelt (Y)“) sichtbar bleiben; der Dialog sprang sonst nach unten und versteckte sie
      { const nb = m.querySelector('.nm-body'); if (nb && !fq) nb.scrollTop = 0; }
      if (fq) { const q = h.querySelector('.nm-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
      drawAdMeta();
    }
    const sameEnds = (i, A, B) => i.a_conn === A.conn && (i.a_gender || '') === (A.gender || '') && (i.a_count || 1) === (A.count || 1) && i.b_conn === B.conn && (i.b_gender || '') === (B.gender || '') && (i.b_count || 1) === (B.count || 1);
    function drawAdMeta() {
      const el = $('#ad-meta', m); if (!el) return;
      if (!(st.a.conn && st.b.conn)) { const pre = !it && !st.a.conn && !st.b.conn ? adPresets() : []; el.innerHTML = it ? '' : (pre.length ? `<div class="ad-pre" role="group" aria-label="Häufige Adapter"><span>Häufige Adapter, ein Tipp füllt beide Seiten</span>${pre.map((x, k) => `<button type="button" class="chip" data-preset="${k}">${esc(endTxt(x.a) + ' → ' + endTxt(x.b))}</button>`).join('')}</div>` : '') + `<p class="ad-help">${!st.a.conn && !st.b.conn ? 'Wähle für jede Seite des Adapters den Anschluss. Stecker oder Buchse stellst du danach direkt darunter ein.' : `Jetzt noch die Seite „${CAP[st.a.conn ? 'b' : 'a']}“.`}</p>`; return; }
      const lens = lenList().map(x => Number(x.replace(',', '.'))).filter(Number.isFinite);
      const dup = it ? [] : S.data.items.filter(i => i.class === 'adapter' && (sameEnds(i, st.a, st.b) || sameEnds(i, st.b, st.a)));
      el.innerHTML = (it ? '<p class="ad-help">Die Anschlüsse eines Adapters sind fest. Für andere Anschlüsse legst du einen neuen Adapter an.</p>' : '') + `<div class="ad-name"><span>${it ? 'Bezeichnung' : lens.length > 1 ? `Wird angelegt (${lens.length} Adapter)` : 'Wird angelegt'}</span><b>${esc(adName())}${lens.length ? ' · ' + esc(lens.map(lenTxt).join(', ')) : ''}</b></div>`
        + (dup.length ? `<div class="ad-dup" role="status">${icon('info')}<div><b>Diesen Adapter hast du schon</b>${dup.map(i => `<div class="ad-dup-r"><span>${i.length_m != null ? esc(lenTxt(i.length_m)) : 'ohne Länge'} · ${i.total} auf Lager</span><button type="button" class="btn btn-ghost btn-sm" data-dupin="${esc(i.id)}">Bestand einbuchen</button></div>`).join('')}<small>Gleiche Längen legt „Adapter anlegen“ nicht doppelt an.</small></div></div>` : '');
    }
    const adName = () => endTxt(st.a) + ' → ' + endTxt(st.b);
    // Vorlagen für typische Adapter; nur Anschlüsse, die es bei dir gibt
    const AD_PRE = [
      [['xlr', 'F', 1], ['xlr', 'M', 2]], [['xlr', 'M', 1], ['xlr', 'F', 2]],
      [['klinke635', 'M', 1], ['xlr', 'F', 1]], [['xlr', 'M', 1], ['klinke635', 'F', 1]],
      [['klinke35', 'M', 1], ['cinch', 'M', 2]], [['cinch', 'M', 1], ['klinke635', 'F', 1]],
      [['klinke35', 'M', 1], ['klinke635', 'F', 1]]];
    function adPresets() {
      const ok = new Set((S.data.connectors || []).filter(c => !c.hidden).map(c => c.key));
      const mk = ([conn, gender, count]) => ({ conn, gender, count });
      return AD_PRE.filter(([a, b]) => ok.has(a[0]) && ok.has(b[0])).map(([a, b]) => ({ a: mk(a), b: mk(b) }))
        .filter(x => !S.data.items.some(i => i.class === 'adapter' && sameEnds(i, x.a, x.b))).slice(0, 6);
    }
    const lenList = () => v('#nm-len-i').trim().split(LEN_SPLIT).filter(Boolean);
    function drawLenQ() {
      $('#nm-lenq', m).innerHTML = it ? '' : LENQ.map(x => `<button type="button" class="chip${lenList().some(y => Number(y.replace(',', '.')) === Number(x)) ? ' active' : ''}" data-lenq="${x}">${x.replace('.', ',')} m</button>`).join('');
    }
    function drawUnits() { $('#nm-units', m).innerHTML = UNITS.map(u => `<button type="button" class="chip${(st.unit || 'Stück') === u ? ' active' : ''}" data-unit="${u}">${u}</button>`).join(''); }
    function sfxNow() { if (cls !== 'cable' || !cE.a || !cE.b) return ''; const sg = e => e.conn + ':' + e.gender, d = stdE(cE.k); if ([cE.a, cE.b].map(sg).sort().join('|') === d.map(sg).sort().join('|')) return ''; const t = g => g === 'M' ? 'Stecker' : 'Buchse'; if (cE.a.conn === cE.b.conn) return cE.a.gender === 'M' && cE.b.gender === 'F' ? 'Verlängerung (Stecker → Buchse)' : cE.a.gender === 'F' && cE.b.gender === 'M' ? 'Verlängerung (Buchse → Stecker)' : cE.a.gender === 'M' ? 'Stecker → Stecker' : 'Buchse → Buchse'; return cLab(cE.a.conn) + ' ' + t(cE.a.gender) + ' → ' + cLab(cE.b.conn) + ' ' + t(cE.b.gender); }
    function drawSum() {
      const lens = lenList().map(x => Number(x.replace(',', '.'))).filter(Number.isFinite), vr = v('#nm-var-i').trim();
      let t = '';
      if (cls === 'adapter') { $('#nm-art', m).hidden = true; $('#nm-sum', m).style.display = 'none'; return drawAdMeta(); }
      else if (cls === 'material') t = vr || st.kind;
      else t = st.kind ? [(sfxNow() || '').toLowerCase().startsWith(String(st.kind).toLowerCase() + ' ') ? '' : st.kind, vr, sfxNow()].filter(Boolean).join(' ') + ' · ' + (lens.length ? lens.map(lenTxt).join(', ') : 'ohne Länge') : '';
      const art = $('#nm-art', m), keyOf = (lab) => { const c = (S.data.connectors || []).find(x => x.label.toLowerCase() === String(lab).toLowerCase()); return c ? c.key : ''; };
      const lab = (k) => ((S.data.connectors || []).find(x => x.key === k) || {}).label || '';
      const endCard = (k, g, n) => k ? `<div class="nm-ec"><span class="nm-ec-i${n > 1 ? ' y2' : ''}">${connIcon(k)}${n > 1 ? connIcon(k) : ''}${n > 1 ? `<i class="nm-ec-n">${n}×</i>` : ''}</span><b>${esc(lab(k))}</b><small>${n > 1 ? n + '× ' : ''}${g === 'M' ? 'Stecker' : g === 'F' ? 'Buchse' : 'egal'}</small></div>` : '<div class="nm-ec nm-ec-0">–</div>';
      if (cls !== 'adapter') art.hidden = true;
      else {
        let A, B;
        if (cls === 'adapter') { A = [st.a.conn, st.a.gender, st.a.count]; B = [st.b.conn, st.b.gender, st.b.count]; }
        else { syncEnds(); const k0 = keyOf(st.kind); A = cE.a ? [cE.a.conn, cE.a.gender] : [k0, 'M']; B = cE.b ? [cE.b.conn, cE.b.gender] : [k0, FEM_B.has(k0) ? 'F' : 'M']; }
        art.hidden = !(A[0] || B[0]);
        art.innerHTML = endCard(...A) + `<span class="nm-ec-l">${cls === 'adapter' ? '→' : '↔'}</span>` + endCard(...B);
      }
      const e = $('#nm-sum', m); e.textContent = t ? (it ? '' : 'Wird angelegt: ') + t : ''; e.style.display = t ? '' : 'none';
      const dh = $('#nm-dup', m);
      if (cls === 'adapter' || !st.kind || (cls === 'material' && !vr)) dh.innerHTML = '';
      else {
        const dc = dupCheck(it, cls, st.kind, [vr, sfxNow()].filter(Boolean).join(' '), v('#nm-len-i'));
        dh.innerHTML = (dc.exactItems.length ? `<div class="ad-dup" role="status">${icon('info')}<div><b>${cls === 'material' ? 'Dieses Material hast du schon' : 'Dieses Kabel hast du schon'}</b>${dc.exactItems.slice(0, 5).map(i => `<div class="ad-dup-r"><span>${esc(i.label)} · ${qtyN(i, i.total)} auf Lager</span><button type="button" class="btn btn-ghost btn-sm" data-dupin="${esc(i.id)}">Bestand einbuchen</button></div>`).join('')}<small>Gleiche Einträge legt „Anlegen“ nicht doppelt an.</small></div></div>` : '')
          + (!dc.exactItems.length && dc.similar.length ? `<div class="ad-dup ad-sim" role="status">${icon('info')}<div><b>Klingt ähnlich wie</b><span>${dc.similar.slice(0, 4).map(esc).join('<br>')}</span></div></div>` : '');
      }
    }
    function setCls(c) {
      cls = c; const mat = c === 'material', ad = c === 'adapter';
      m.querySelectorAll('#nm-cls .segmented-item').forEach(b => b.classList.toggle('active', b.dataset.c === c));
      st.actE = null; if (!it) { st.kind = ''; qState.kind = ''; }
      if (c !== 'cable') $('#nm-ends', m).hidden = true;
      $('#nm-kind', m).hidden = ad; $('#nm-ad', m).hidden = !ad; $('#nm-unit', m).hidden = !mat; $('#nm-len', m).hidden = mat || (ad && !st.len);
      $('#nm-len-tg', m).hidden = !(ad && !st.len);
      const ok = $('#ci-ok', m); if (ok) ok.textContent = it ? 'Speichern' : { cable: 'Kabel anlegen', adapter: 'Adapter anlegen', material: 'Material anlegen' }[c];
      $('#nm-kind-l', m).textContent = mat ? 'Kategorie' : 'Kabelart (Anschluss)';
      $('#nm-var-l', m).textContent = mat ? 'Bezeichnung' : 'Zusatz (optional)'; $('#nm-var', m).hidden = ad;
      $('#nm-var-i', m).placeholder = mat ? 'z. B. Gaffer-Tape schwarz 50 mm' : 'z. B. 5-polig, schwarz';
      $('#nm-len-l', m).textContent = it ? 'Länge in m' : 'Längen (mehrere möglich)';
      if (ad) drawAd(); else drawKind();
      drawUnits(); drawLenQ(); drawSum();
      if (!it && matchMedia('(pointer: fine)').matches) { const q = m.querySelector(ad ? '#nm-ad .nm-q' : '#nm-kind .nm-q'); if (q) q.focus({ preventScroll: true }); }
    }
    if (it) { $('#nm-var-i', m).value = (it.class === 'cable' ? it.variant_user : it.variant) || ''; $('#nm-len-i', m).value = it.length_m != null ? String(it.length_m) : ''; $('#nm-note', m).value = it.note || ''; $('#nm-fq', m).value = it.foreign_qty ? String(it.foreign_qty) : ''; $('#nm-fo', m).value = it.owner || ''; }
    setCls(cls); pk(m);
    $('#nm-more', m).open = it ? !!(it.foreign_qty || it.note) : !!presetBox;
    // Stammdaten frisch holen (neu angelegte Anschlüsse stehen sofort bereit, auch bei lange offener Seite)
    Promise.all([api.get('/api/cables/connectors'), api.get('/api/cables/matkinds')]).then(([cn, mk]) => {
      if (!Array.isArray(cn) || !Array.isArray(mk) || !document.body.contains(m)) return;
      S.data.connectors = cn; S.data.matkinds = mk; if (cls === 'adapter') drawAd(); else drawKind(); drawSum();
    }).catch(() => {});

    m.addEventListener('click', e => {
      const c = e.target.closest('#nm-cls [data-c]'); if (c) return setCls(c.dataset.c);
      const p = e.target.closest('[data-pk]');
      if (p) {
        const id = p.dataset.pk; if (id === 'kind') { st.kind = p.dataset.key; qState.kind = ''; drawKind(); return drawSum(); }
        if (id === 'ea' || id === 'eb') { const sd = id[1]; cE[sd].conn = p.dataset.key; qState[id] = ''; st.actE = null; drawEnds(); return drawSum(); }
        st[id].conn = p.dataset.key; qState[id] = ''; const o = id === 'a' ? 'b' : 'a'; st.act = st[o].conn ? null : o; return drawAd();
      }
      const sl = e.target.closest('[data-slot]'); if (sl) { const sd = sl.dataset.slot; st.act = st.act === sd && st[sd].conn ? null : sd; return drawAd(); }
      if (e.target.closest('[data-slot-close]')) { st.act = null; return drawAd(); }
      if (e.target.closest('[data-swap]')) { [st.a, st.b] = [st.b, st.a]; if (st.act) st.act = st.act === 'a' ? 'b' : 'a'; return drawAd(); }
      const di = e.target.closest('[data-dupin]'); if (di) { close(); return quickIn(di.dataset.dupin); }
      if (e.target.closest('#nm-len-tg')) { st.len = true; $('#nm-len-tg', m).hidden = true; $('#nm-len', m).hidden = false; $('#nm-len-i', m).focus(); return; }
      const gb = e.target.closest('[data-grp]'); if (gb) { gState[gb.dataset.gid] = gb.dataset.grp; return cls === 'adapter' ? drawAd() : drawKind(); }
      const cl = e.target.closest('[data-pk-clear]');
      if (cl) { const id = cl.dataset.pkClear; if (id === 'kind') { st.kind = ''; drawKind(); } else { st[id].conn = ''; st.act = id; drawAd(); } drawSum(); const q = m.querySelector(`[data-pk-q="${id}"]`); if (q) q.focus(); return; }
      const es = e.target.closest('[data-eslot]'); if (es) { const sd = es.dataset.eslot; st.actE = st.actE === sd ? null : sd; drawEnds(); const q = st.actE && m.querySelector('[data-pk-q^="e"]'); if (q && matchMedia('(pointer: fine)').matches) q.focus(); return; }
      if (e.target.closest('[data-eslot-close]')) { st.actE = null; return drawEnds(); }
      if (e.target.closest('[data-eswap]')) { [cE.a, cE.b] = [cE.b, cE.a]; if (st.actE) st.actE = st.actE === 'a' ? 'b' : 'a'; drawEnds(); return drawSum(); }
      const ecs = e.target.closest('[data-ecs]'); if (ecs) { cE[ecs.dataset.ecs].gender = ecs.dataset.g; drawEnds(); return drawSum(); }
      const cg = e.target.closest('[data-cs]'); if (cg) { st[cg.dataset.cs].gender = cg.dataset.g; return drawAd(); }
      const pr = e.target.closest('[data-preset]'); if (pr) { const x = adPresets()[+pr.dataset.preset]; if (x) { Object.assign(st.a, x.a); Object.assign(st.b, x.b); st.act = null; drawAd(); } return; }
      const cy = e.target.closest('[data-yn]'); if (cy) { st[cy.dataset.yn].count = +cy.dataset.n === 2 ? 2 : 1; return drawAd(); }
      const u = e.target.closest('[data-unit]'); if (u) { st.unit = u.dataset.unit === 'Stück' ? '' : u.dataset.unit; return drawUnits(); }
      const lq = e.target.closest('[data-lenq]');
      if (lq) { const n = Number(lq.dataset.lenq), cur = lenList().filter(x => Number(x.replace(',', '.')) !== n); if (cur.length === lenList().length) cur.push(lq.dataset.lenq); $('#nm-len-i', m).value = cur.sort((x, y) => Number(x.replace(',', '.')) - Number(y.replace(',', '.'))).join(', '); drawLenQ(); drawSum(); }
    });
    m.addEventListener('keydown', e => {
      const q = e.key === 'Enter' && e.target.closest('[data-pk-q]'); if (!q) return;
      e.preventDefault(); const r = q.parentElement.querySelector('.nm-row'); if (r) r.click();
    });
    m.addEventListener('input', e => {
      const q = e.target.closest('[data-pk-q]'); if (q) { const id = q.dataset.pkQ; qState[id] = q.value; id === 'kind' ? drawKind() : (id === 'ea' || id === 'eb') ? drawEnds() : drawAd(); return; }
      if (e.target.id === 'nm-len-i') drawLenQ(); if (e.target.id === 'nm-len-i' || e.target.id === 'nm-var-i') drawSum();
    });

    $('#ci-ok', m).addEventListener('click', async () => {
      const fr = { foreign_qty: parseInt(v('#nm-fq'), 10) || 0, owner: v('#nm-fo').trim() }, note = v('#nm-note'), variant = v('#nm-var-i'), lenv = v('#nm-len-i');
      if (cls === 'adapter') {
        if (it) { try { await api.put('/api/cables/items/' + it.id, { kind: it.kind, variant: it.variant, category_id: null, length_m: lenv, note, ...fr }); close(); await load(); showToast('Gespeichert', 'success'); } catch (e) { showToast(e.message, 'error'); } return; }
        if (!st.a.conn || !st.b.conn) { const sd = st.a.conn ? 'b' : 'a'; st.act = sd; drawAd(); return showToast(`Es fehlt noch der Anschluss für „${CAP[sd]}“. Tippe ihn in der Liste an.`, 'error'); }
        try {
          const r = await api.post('/api/cables/items', { class: 'adapter', a: st.a, b: st.b, lengths: lenv, note, ...fr });
          const qty = num(v('#ci-qty'));
          const book = [...(r.ids || []), ...(r.existing || [])];
          if (book.length && qty > 0 && v('#ci-box')) await api.post('/api/cables/move', { action: 'in', fresh: true, lines: book.map(id => ({ item_id: id, box_id: v('#ci-box'), qty })) });
          close(); await load(); if (presetBox) openBox(presetBox);
          showToast(r.created ? r.created + ' angelegt' : (r.existing || []).length && qty > 0 && v('#ci-box') ? 'Gab es schon: ' + qty + '× eingebucht' : 'Gibt es schon', r.created || ((r.existing || []).length && qty > 0) ? 'success' : 'info');
        } catch (e) { showToast(e.message, 'error'); }
        return;
      }
      if (!st.kind) return showToast(cls === 'cable' ? 'Bitte die Kabelart wählen (z. B. XLR).' : 'Bitte eine Kategorie wählen.', 'error');
      const dc = dupCheck(it, cls, st.kind, [variant.trim(), sfxNow()].filter(Boolean).join(' '), lenv);
      if (!dc.fresh) {
        // Gibt es schon: Ist ein Standort mit Menge gewählt, wird die Menge dort zum vorhandenen Kabel eingebucht (statt Fehler)
        const q0 = num(v('#ci-qty')), bx0 = it ? '' : v('#ci-box');
        if (!it && q0 > 0 && bx0 && dc.exactItems.length) {
          try { await api.post('/api/cables/move', { action: 'in', fresh: true, lines: dc.exactItems.map(x => ({ item_id: x.id, box_id: bx0, qty: q0 })) }); close(); await load(); return showToast('Gab es schon: ' + q0 + '× zum vorhandenen Bestand eingebucht', 'success'); }
          catch (e) { return showToast(e.message, 'error'); }
        }
        return showToast('Gibt es schon: ' + dc.exact.join(', ') + '. Mehr davon fügst du über den Einkaufswagen an der Karte hinzu, oder wähle unter „Weitere Angaben“ Standort und Menge.', 'error');
      }
      if (dc.exact.length || dc.similar.length) {
        const list = (t, l) => l.length ? `<div style="margin-top:8px"><strong>${t}</strong><br>${l.map(esc).join('<br>')}</div>` : '';
        if (!await ask('Gibt es das schon?', 'Bevor du es anlegst:' + list('Gibt es schon', dc.exact) + list('Klingt sehr ähnlich', dc.similar), 'Trotzdem anlegen')) return;
      }
      try {
        const ends = cls === 'cable' && cE.a && cE.b ? { a: cE.a, b: cE.b } : {};
        if (it) await api.put('/api/cables/items/' + it.id, { category_id: null, kind: st.kind, variant, length_m: cls === 'material' ? null : lenv, note, unit: cls === 'material' ? st.unit : '', ...ends, ...fr });
        else {
          const r = await api.post('/api/cables/items', { class: cls, category_id: null, kind: st.kind, variant, lengths: lenv, note, unit: cls === 'material' ? st.unit : '', ...ends, ...fr });
          const qty = num(v('#ci-qty'));
          if (r.created && qty > 0 && v('#ci-box')) await api.post('/api/cables/move', { action: 'in', lines: r.ids.map(id => ({ item_id: id, box_id: v('#ci-box'), qty })) });
          showToast(r.created ? r.created + ' angelegt' : 'Gab es schon', r.created ? 'success' : 'info');
        }
        close(); await load(); if (!it && presetBox) openBox(presetBox);
      } catch (e) { showToast(e.message, 'error'); }
    });
    const del = $('#ci-del', m); if (del) del.addEventListener('click', async () => { if (!await askConfirm('Wirklich entfernen?')) return; try { await api.del('/api/cables/items/' + it.id); close(); load(); } catch (e) { showToast(e.message, 'error'); } });
  }
  async function boxModal(b) {
    const locs = await locations();
    const { m, close } = cbModal(`
      <div class="modal-header"><div class="modal-title">${b ? 'Kiste ändern' : 'Neue Kiste'}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="form-group"><label class="form-label">Name (z. B. HDMI – dann steht HDMI beim Buchen oben)</label><input class="form-input" id="cx-name" value="${esc(b ? b.name : '')}" placeholder="leer lassen für automatische Nummer" autocomplete="off" /></div>
      <div class="form-group"><label class="form-label">Lagerort</label><select class="form-select" id="cx-loc"><option value="">Lagerort wählen …</option>${locs.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></div>
      <div class="form-group"><label class="form-label">Notiz</label><input class="form-input" id="cx-note" value="${esc(b && b.note || '')}" autocomplete="off" /></div>
      <div class="modal-footer">${b ? '<button class="btn btn-ghost" id="cx-del" style="margin-right:auto">Entfernen</button>' : ''}<button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="cx-ok">Speichern</button></div>`, 460);
    if (b && b.location_id) $('#cx-loc', m).value = b.location_id;
    $('#cx-ok', m).addEventListener('click', async () => {
      const body = { name: $('#cx-name', m).value, location_id: $('#cx-loc', m).value || null, note: $('#cx-note', m).value };
      if (!body.location_id && locs.length) return showToast('Bitte einen Lagerort wählen.', 'error');
      try {
        if (b) await api.put('/api/cables/boxes/' + b.id, body);
        else { const r = await api.post('/api/cables/boxes', body); close(); await load(); showToast('Kiste angelegt', 'success'); S.tab = 'boxes'; render(); boxLabel(r.id); return; }
        close(); load();
      } catch (e) { showToast(e.message, 'error'); }
    });
    const del = $('#cx-del', m); if (del) del.addEventListener('click', async () => { if (!await askConfirm('Kiste entfernen?')) return; try { await api.del('/api/cables/boxes/' + b.id); close(); load(); } catch (e) { showToast(e.message, 'error'); } });
  }

  // ── Events ──
  document.addEventListener('click', e => {
    const t = e.target.closest('#cb-tabs [data-tab],a[data-box],[data-q],[data-print],[data-qin],[data-edit],[data-open],[data-boxlabel],[data-boxedit],[data-new],[data-pack-edit],[data-pack-book],[data-add]'); if (!t) return;
    const D = t.dataset;
    if (D.tab) { fetchTab(D.tab).catch(() => {}).then(() => { S.tab = D.tab; render(); }); }
    else if (D.new) { D.new === 'box' ? boxModal(null) : D.new === 'pack' ? packModal(null) : wizard(); }
    else if (D.add) quickIn(D.add, {});
    else if (D.packEdit) packModal((S.packs || []).find(p => p.id === D.packEdit));
    else if (D.packBook) packBook((S.packs || []).find(p => p.id === D.packBook));
    else if (D.q) { const dl = +D.q, it = itemById(D.id), r = (it.boxes.find(x => x.box_id === D.bx) || {}); if (dl < 0 && !(r.qty > 0)) return;
      if (dl > 0 && !(it.out_mine > 0)) return showToast(it.out > 0 ? `${it.out}× unterwegs bei anderen: unter „Unterwegs“ einbuchen. Neue Kabel über den Einkaufswagen hinzufügen.` : 'Nichts unterwegs. Neue Kabel fügst du über den Einkaufswagen hinzu.', 'info');
      bump(D.id, D.bx, dl); render(); }
    else if (D.print) { const it = itemById(D.print); printCable(String(it.length_m)); }
    else if (D.box) { e.preventDefault(); openBox(D.box); }
    else if (D.qin) quickIn(D.qin, { max: D.n, holder: D.holder, project: D.proj });
    else if (D.edit) itemModal(itemById(D.edit));
    else if (D.open) openBox(D.open);
    else if (D.boxlabel) boxLabel(D.boxlabel);
    else if (D.boxedit) boxModal(boxById(D.boxedit));
  });
  $('#cb-body').addEventListener('change', e => {
    const t = e.target; if (!t || (t.id !== 'cb-og' && t.id !== 'cb-os')) return;
    if (t.id === 'cb-og') { S.outGroup = t.value; lsSet('cb_out_group', t.value); } else { S.outSort = t.value; lsSet('cb_out_sort', t.value); }
    renderOut();
  });
  $('#cb-body').addEventListener('click', e => {
    const t = e.target.closest('[data-lossopen],[data-lq],[data-lcancel],[data-lconfirm],[data-ledit],[data-lrestore],[data-outdel]'); if (!t) return;
    const D = t.dataset;
    if (D.outdel) return outRemove(D.outdel);
    if (D.lossopen) { S.lossKey = D.lossopen; S.lossQty = 1; render(); }
    else if (D.lq) { S.lossQty = Math.min(+(t.dataset.max || 999), Math.max(1, S.lossQty + +D.lq)); render(); }
    else if (D.lcancel !== undefined) { S.lossKey = null; render(); }
    else if (D.lconfirm) {
      const [item_id, holder_id, project_id] = D.lconfirm.split('|'); const qty = S.lossQty; S.lossKey = null;
      api.post('/api/cables/move', { action: 'loss', lines: [{ item_id, qty }], holder_id, project_id: project_id || null })
        .then(() => { showToast(qty + '× auf Schwund gebucht', 'success'); return load(); })
        .catch(err => { showToast(err.message, 'error'); return load(); });
    }
    else if (D.ledit) lossEdit(D.ledit);
    else if (D.lrestore) lossRestore(D.lrestore);
  });
  $('#cb-search').addEventListener('input', e => { S.search = e.target.value; render(); });
  $('#cb-box-filter').addEventListener('change', e => { S.boxFilter = e.target.value; render(); });
  $('#cb-loc-filter').addEventListener('change', e => { S.locFilter = e.target.value; S.boxFilter = ''; render(); });
  $('#cb-proj').addEventListener('change', e => { S.project = e.target.value; if (S.tab === 'out') { fetchTab('out').catch(() => {}).then(render); } else render(); });
  $('#cb-view').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) { S.view = b.dataset.view; cbStore.set('view', S.view); render(); } });
  $('#cb-zoom-in').addEventListener('input', e => { cbStore.set('zoom_' + zKey(), e.target.value); applyZoom(); });
  $('#cb-zoom-in').addEventListener('dblclick', () => { $('#cb-zoom-in').value = 100; $('#cb-zoom-in').dispatchEvent(new Event('input')); });
  $('#cb-cls').addEventListener('click', e => { const t = e.target.closest('[data-cls]'); if (t) { S.cls = t.dataset.cls; render(); } });
  $('#cb-new-item').addEventListener('click', () => wizard());
  $('#cb-new-box').addEventListener('click', () => boxModal(null));
  $('#cb-label').addEventListener('click', () => { pmClose(); printCable(''); });
  function pmClose() { $('#cb-pm-list').hidden = true; $('#cb-print').setAttribute('aria-expanded', 'false'); }
  $('#cb-print').addEventListener('click', e => { e.stopPropagation(); const l = $('#cb-pm-list'); l.hidden = !l.hidden; $('#cb-print').setAttribute('aria-expanded', String(!l.hidden)); });
  document.addEventListener('click', e => { if (!e.target.closest('#cb-pm')) pmClose(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') pmClose(); });
  $('#cb-sheet').addEventListener('click', () => { pmClose(); CableSheet.open(); });
    pk(document.getElementById('cb-bar'));
  load().then(() => { if (q.get('box') && boxById(q.get('box'))) openBox(q.get('box')); });
})();
