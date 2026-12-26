// ═══════════════════════════════════════════════════════════════════════════════
// Mengenartikel: Bestandskarte (seit 3.378). Ein QR-Code für die ganze Artikelart,
// Menge statt Einzelstücke: Bestand, verfügbar, unterwegs, defekt, Cases, Verlauf.
// Gemeinsam genutzt von item-detail.html und scan.html. Benötigt app.js.
// ═══════════════════════════════════════════════════════════════════════════════
const BulkCard = (() => {
  const canWrite = () => (typeof getPerm !== 'function') || getPerm('items') >= 1;
  const canEdit = () => (typeof getPerm !== 'function') || getPerm('items') >= 2;
  const tile = (n, label, cls) => `<div class="bk-tile ${cls || ''}"><div class="bk-n">${n}</div><div class="bk-l">${label}</div></div>`;
  const fmt = (s) => { try { return new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z')).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return s || ''; } };

  function css() {
    if (document.getElementById('bk-css')) return;
    const c = document.createElement('style'); c.id = 'bk-css';
    c.textContent = `.bk-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
      .bk-tile{background:var(--surface2);border-radius:12px;padding:10px 6px;text-align:center;min-width:0}
      .bk-n{font-size:24px;font-weight:700;line-height:1.1}.bk-l{font-size:11.5px;color:var(--text-muted);margin-top:2px}
      .bk-tile.ok .bk-n{color:var(--green-text,#15803d)}.bk-tile.warn .bk-n{color:var(--orange-text,#b45309)}.bk-tile.bad .bk-n{color:var(--red,#dc2626)}
      .bk-actions{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px}.bk-actions .btn{flex:1 1 auto}
      .bk-sec{font-size:12px;font-weight:600;color:var(--text-muted);margin:14px 0 6px}
      .bk-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--border,rgba(128,128,128,.2));font-size:13.5px}
      .bk-row:first-of-type{border-top:0}.bk-row .bk-q{font-weight:600;white-space:nowrap}.bk-row .bk-w{min-width:0;overflow-wrap:anywhere}
      .bk-step{display:flex;align-items:center;justify-content:center;gap:10px;margin:8px 0}
      .bk-step input{width:90px;text-align:center;font-size:22px;font-weight:700}.bk-step .btn{width:44px;height:44px;font-size:22px;padding:0}
      .bk-more{position:relative}.bk-menu{position:absolute;right:0;bottom:100%;margin-bottom:4px;background:var(--surface);border:1px solid var(--border,rgba(128,128,128,.25));border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25);padding:4px;z-index:20;min-width:170px}
      .bk-menu button{display:block;width:100%;text-align:left;background:none;border:0;color:inherit;padding:9px 12px;border-radius:8px;font:inherit;cursor:pointer}.bk-menu button:hover{background:var(--surface2)}
      @media(max-width:420px){.bk-tiles{grid-template-columns:repeat(2,1fr)}}`;
    document.head.appendChild(c);
  }

  // Mengen-Dialog: Stepper + optionale Zusatzfelder
  function qtyDialog({ title, hint, max, def, confirm, extra, onOk, parts }) {
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${esc(title)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <form class="modal-form" id="bk-f">
        ${hint ? `<div class="form-hint" style="text-align:center">${hint}</div>` : ''}
        ${parts ? `<div class="bk-sec" style="margin-top:4px">Aus welchem Lager?</div>${parts.map((p, i) => `<div class="bk-row"><div class="bk-w">${esc(p.name)} <span class="muted">· ${p.max} möglich</span></div><input class="form-input bk-pl" data-i="${i}" type="number" inputmode="numeric" min="0" max="${p.max}" value="${p.def || 0}" style="width:80px;text-align:center"></div>`).join('')}<input type="hidden" id="bk-q" value="1">`
          : `<div class="bk-step"><button type="button" class="btn btn-secondary" data-d="-1" aria-label="Weniger">−</button><input class="form-input" id="bk-q" type="number" inputmode="numeric" min="1" ${max != null ? `max="${max}"` : ''} value="${def || 1}"><button type="button" class="btn btn-secondary" data-d="1" aria-label="Mehr">+</button></div>`}
        ${extra || ''}
        <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" type="submit">${esc(confirm || 'Buchen')}</button></div>
      </form>`);
    const inp = m.querySelector('#bk-q');
    m.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => { let v = (parseInt(inp.value, 10) || 0) + Number(b.dataset.d); if (v < 1) v = 1; if (max != null && v > max) v = max; inp.value = v; }));
    m.querySelector('#bk-f').addEventListener('submit', async (e) => {
      e.preventDefault();
      let q = parseInt(inp.value, 10), pp = null;
      if (parts) {
        pp = [...m.querySelectorAll('.bk-pl')].map(x => ({ location_id: parts[+x.dataset.i].loc, qty: Math.max(0, Math.min(parts[+x.dataset.i].max, parseInt(x.value, 10) || 0)) })).filter(x => x.qty > 0);
        q = pp.reduce((n, x) => n + x.qty, 0);
      }
      if (!(q >= 1)) return showToast('Bitte eine Menge ab 1 eingeben.', 'error');
      if (!parts && max != null && q > max) return showToast(`Maximal ${max}.`, 'error');
      try { await onOk(q, m, pp); close(); } catch (err) { showToast(err.message, 'error'); }
    });
    setTimeout(() => { if (matchMedia('(pointer:fine)').matches && inp.type !== 'hidden') { inp.focus(); inp.select(); } }, 60);
  }
  const multi = () => st.d && st.d.locations.length > 1;
  const mkParts = (key) => st.d.locations.map(l => ({ loc: l.location_id, name: l.name, max: key(l) })).filter(p => p.max > 0);
  const locOpts = (sel, withNone) => `${withNone ? '<option value="">Wie bisher</option>' : ''}${(st.all || []).map(l => `<option value="${esc(l.id)}" ${l.id === sel ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}`;
  async function loadLocs() { if (st.all) return; try { const r = await api.get('/api/locations'); st.all = Array.isArray(r) ? r : (r.locations || []); } catch (e) { st.all = []; } }

  async function post(id, body) { return api.post(`/api/items/${encodeURIComponent(id)}/bulk/move`, body); }

  const st = {};
  async function mount(elId, itemId, opts = {}) {
    css();
    const el = document.getElementById(elId); if (!el) return;
    Object.assign(st, { el: elId, id: itemId, opts, d: null });
    try { st.d = await api.get(`/api/items/${encodeURIComponent(itemId)}/bulk`); } catch (e) { el.innerHTML = ''; return; }
    render();
  }
  const refresh = () => mount(st.el, st.id, st.opts);
  const afterChange = (d) => { st.d = d; render(); showRepairNote(document.getElementById('repair-note'), st.id); if (st.opts.onChange) st.opts.onChange(d); };

  function render() {
    const el = document.getElementById(st.el); if (!el || !st.d) return;
    const d = st.d, w = canWrite(), compact = !!st.opts.compact;
    el.innerHTML = `<div class="card" style="margin-bottom:20px">
      ${compact ? '' : '<div class="section-title" style="margin-bottom:14px">Bestand</div>'}
      <div class="bk-tiles">${tile(d.total, 'Bestand')}${tile(d.available, 'Verfügbar', d.available ? 'ok' : 'bad')}${tile(d.out, 'Unterwegs', d.out ? 'warn' : '')}${tile(d.defect, 'Defekt', d.defect ? 'bad' : '')}</div>
      ${d.locations.length > 1 || (d.locations.length === 1 && d.locations[0].location_id) ? `<div class="bk-sec">Lager</div>${d.locations.map(l => `<div class="bk-row"><div class="bk-w">${esc(l.name)}</div><div class="muted" style="font-size:12.5px;white-space:nowrap">${l.available} frei${l.out ? ' · ' + l.out + ' unterwegs' : ''}${l.defect ? ' · ' + l.defect + ' defekt' : ''}</div><span class="bk-q">${l.qty}×</span></div>`).join('')}` : ''}
      ${w ? `<div class="bk-actions" style="margin-top:10px">
        <button class="btn btn-primary" onclick="BulkCard.out()" ${d.available ? '' : 'disabled'}>Ausgeben</button>
        <button class="btn btn-success" onclick="BulkCard.back()" ${d.out ? '' : 'disabled'}>Zurück</button>
        <button class="btn btn-secondary" onclick="BulkCard.defect()" ${d.available ? '' : 'disabled'}>Defekt</button>
        <span class="bk-more"><button class="btn btn-secondary" onclick="BulkCard.menu(event)" aria-label="Mehr">Mehr ▾</button></span>
      </div>` : ''}
      ${d.holders.length ? `<div class="bk-sec">Unterwegs bei</div>${d.holders.map(h => `<div class="bk-row"><div class="bk-w">${esc(h.project || h.case_name || h.who || 'Unbekannt')}${h.project && h.who ? ` <span class="muted">· ${esc(h.who)}</span>` : ''}${h.locs && h.locs.length && (h.locs.length > 1 || h.locs[0].location_id) ? ` <span class="muted">· aus ${esc(h.locs.map(l => l.name + ' ' + l.qty + '×').join(', '))}</span>` : ''}${h.case_name && h.project ? ` <span class="muted">· ${esc(h.case_name)}</span>` : ''}</div><div style="display:flex;gap:8px;align-items:center"><span class="bk-q">${h.qty}×</span>${w && !String(h.ref || '').startsWith('case:') ? `<button class="btn btn-ghost btn-sm" onclick="BulkCard.back(${jsStr(h.ref)}, ${h.qty})">Zurück</button>` : ''}</div></div>`).join('')}` : ''}
      <div class="bk-sec">In ${esc(window.CL ? CL().p : 'Cases')}</div>
      ${d.cases.length ? d.cases.map(c => `<div class="bk-row"><div class="bk-w"><a class="link" href="/case-detail.html?id=${esc(c.case_id)}">${esc(c.name)}</a></div><div style="display:flex;gap:8px;align-items:center"><span class="bk-q">${c.qty}×</span>${canEdit() ? `<button class="btn btn-ghost btn-sm" onclick="BulkCard.caseQty(${jsStr(c.case_id)}, ${jsStr(c.name)}, ${c.qty})">Ändern</button>` : ''}</div></div>`).join('') : '<div class="muted" style="font-size:13px">In keinem Case.</div>'}
      ${d.cases.length ? `<div class="form-hint" style="margin-top:6px">${d.in_cases} in Cases, ${d.loose} lose.</div>` : ''}
      ${canEdit() ? `<button class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="BulkCard.toCase()">In Case legen</button>` : ''}
      ${compact ? '' : `<details style="margin-top:14px"><summary class="bk-sec" style="cursor:pointer;margin:0">Verlauf (${d.moves.length})</summary>
        ${d.moves.length ? d.moves.map(m => `<div class="bk-row"><div class="bk-w"><b>${esc(m.label)}</b> ${m.qty > 0 ? '' : ''}${esc([m.project_name, m.case_name, m.holder_name || m.user_name, m.note].filter(Boolean).join(' · '))}<div class="muted" style="font-size:11.5px">${esc(fmt(m.created_at))}</div></div><span class="bk-q">${m.action === 'count' ? (m.qty > 0 ? '+' : '') : ''}${m.qty}×</span></div>`).join('') : '<div class="muted" style="font-size:13px;padding:6px 0">Noch keine Bewegungen.</div>'}</details>`}
    </div>`;
    if (typeof hydrateIcons === 'function') hydrateIcons(el);
  }

  function menu(ev) {
    ev.stopPropagation();
    const host = ev.currentTarget.parentElement; if (host.querySelector('.bk-menu')) { host.querySelector('.bk-menu').remove(); return; }
    const d = st.d, it = [['Zugang buchen', 'add'], d.available ? ['Umbuchen (Lager)', 'transfer'] : null, d.defect ? ['Repariert', 'repair'] : null, ['Zählung', 'count'], (d.defect || d.available) ? ['Ausschuss', 'scrap'] : null, d.out ? ['Verlust melden', 'loss'] : null].filter(Boolean);
    const m = document.createElement('div'); m.className = 'bk-menu';
    m.innerHTML = it.map(([l, a]) => `<button type="button" data-a="${a}">${l}</button>`).join('');
    host.appendChild(m);
    m.addEventListener('click', (e) => { const a = e.target.dataset.a; if (a) { m.remove(); BulkCard[a](); } });
    setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }), 0);
  }

  async function out() {
    const d = st.d; let projects = [];
    try { projects = (await api.get('/api/projects')) || []; if (!Array.isArray(projects)) projects = projects.projects || []; } catch (e) { }
    projects = projects.filter(p => !p.deleted_at && p.status !== 'done' && p.status !== 'archived');
    const extra = `<div class="form-group"><label class="form-label" for="bk-p">Wohin?</label><select class="form-input" id="bk-p"><option value="">An mich (ohne Projekt)</option>${projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>`;
    qtyDialog({ title: 'Ausgeben', hint: `${d.available} verfügbar`, max: d.available, def: 1, confirm: 'Ausgeben', extra, parts: multi() ? mkParts(l => l.available) : null,
      onOk: async (q, m, pp) => { const pid = m.querySelector('#bk-p').value; afterChange(await post(st.id, { action: 'out', qty: q, parts: pp || undefined, project_id: pid || undefined })); showToast(`${q}× ausgegeben`, 'success'); } });
  }
  async function back(ref, n) {
    await loadLocs();
    const d = st.d, max = n || d.out;
    const hs = ref ? d.holders.filter(h => h.ref === ref) : d.holders, agg = new Map();
    if (hs.length === 1) { ref = hs[0].ref; (hs[0].locs || []).forEach(l => { const x = agg.get(l.location_id) || { name: l.name, max: 0 }; x.max += l.qty; agg.set(l.location_id, x); }); }
    const parts = agg.size > 1 ? [...agg].map(([loc, x]) => ({ loc, name: x.name, max: x.max, def: x.max })) : null;
    qtyDialog({ title: 'Zurückgeben', hint: parts ? `${max} unterwegs. Trag ein, wie viele je Lager zurückkommen.` : `${max} unterwegs`, max, def: max, confirm: 'Zurück buchen', parts,
      extra: `${(st.all && st.all.length > 1) || multi() ? `<div class="form-group"><label class="form-label" for="bk-rl">Zurück in</label><select class="form-input" id="bk-rl">${locOpts('', true)}</select></div>` : ''}<div class="form-group"><label class="form-label" for="bk-df">Davon defekt</label><input class="form-input" id="bk-df" type="number" inputmode="numeric" min="0" value="0"></div>`,
      onOk: async (q, m, pp) => { const df = Math.min(q, Math.max(0, parseInt(m.querySelector('#bk-df').value, 10) || 0)); afterChange(await post(st.id, { action: 'return', qty: q, parts: pp || undefined, ref: ref || undefined, defect_qty: df || undefined, to_location_id: m.querySelector('#bk-rl') && m.querySelector('#bk-rl').value ? m.querySelector('#bk-rl').value : undefined })); showToast(`${q}× zurück`, 'success'); } });
  }
  function simple(action, title, hintFn, maxFn, ok, extra, partsKey) {
    return () => { const d = st.d; qtyDialog({ title, hint: hintFn(d), max: maxFn(d), def: 1, confirm: title, extra, parts: partsKey && multi() ? mkParts(partsKey) : null,
      onOk: async (q, m, pp) => { afterChange(await post(st.id, { action, qty: q, parts: pp || undefined, note: m.querySelector('#bk-note') ? m.querySelector('#bk-note').value.trim() || undefined : undefined })); showToast(ok(q), 'success'); } }); };
  }
  const note = `<div class="form-group"><label class="form-label" for="bk-note">Notiz (optional)</label><input class="form-input" id="bk-note" maxlength="200"></div>`;
  const defectQty = simple('defect', 'Defekt melden', d => `${d.available} verfügbar`, d => d.available, q => `${q}× als defekt vermerkt`, note, l => l.available);
  // Mit Foto über den gemeinsamen Dialog; bei mehreren Lagern weiter mit Menge je Lager
  const defect = () => multi() ? defectQty() : openDefectDialog({ id: st.id, name: st.d.name, bulk: true }, async () => afterChange(await api.get(`/api/items/${encodeURIComponent(st.id)}/bulk`)), { max: st.d.available });
  const repair = simple('repair', 'Repariert', d => `${d.defect} defekt`, d => d.defect, q => `${q}× repariert`, undefined, l => l.defect);
  const loss = simple('loss', 'Verlust melden', d => `${d.out} unterwegs`, d => d.out, q => `${q}× als Verlust gebucht`, note);
  async function add() {
    await loadLocs(); const d = st.d, all = st.all || [];
    const have = new Map(d.locations.map(l => [l.location_id, l]));
    const rows = all.length ? all.map(l => ({ loc: l.id, name: l.name + (have.has(l.id) ? ` (jetzt ${have.get(l.id).qty})` : ''), max: 99999 })) : [{ loc: '', name: 'Bestand', max: 99999 }];
    qtyDialog({ title: 'Zugang buchen', hint: `Aktuell ${d.total}. Trag je Lager ein, wie viele dazukommen.`, confirm: 'Zubuchen', extra: note, parts: rows,
      onOk: async (q, m, pp) => { afterChange(await post(st.id, { action: 'in', qty: q, parts: pp, note: m.querySelector('#bk-note').value.trim() || undefined })); showToast(`${q}× zugebucht`, 'success'); } });
  }
  async function transfer() {
    await loadLocs(); const d = st.d, all = st.all || [];
    const src = d.locations.filter(l => l.available > 0);
    const extra = `<div class="form-group"><label class="form-label" for="bk-from">Von</label><select class="form-input" id="bk-from">${src.map(l => `<option value="${esc(l.location_id)}">${esc(l.name)} (${l.available} frei)</option>`).join('')}</select></div>
      <div class="form-group"><label class="form-label" for="bk-to">Nach</label><select class="form-input" id="bk-to">${all.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></div>`;
    qtyDialog({ title: 'Umbuchen', hint: 'Bucht Stück von einem Lager in ein anderes. Der Gesamtbestand bleibt gleich.', max: d.available, def: 1, confirm: 'Umbuchen', extra,
      onOk: async (q, m) => { afterChange(await post(st.id, { action: 'transfer', qty: q, location_id: m.querySelector('#bk-from').value, to_location_id: m.querySelector('#bk-to').value })); showToast(`${q}× umgebucht`, 'success'); } });
  }
  function scrap() {
    const d = st.d, max = d.defect + d.available;
    qtyDialog({ title: 'Ausschuss', hint: `Defekte werden zuerst ausgebucht (${d.defect} defekt, ${d.available} frei)`, max, def: Math.min(max, d.defect || 1), confirm: 'Ausbuchen', extra: note, parts: multi() ? mkParts(l => l.defect + l.available) : null,
      onOk: async (q, m, pp) => { afterChange(await post(st.id, { action: 'scrap', qty: q, parts: pp || undefined, note: m.querySelector('#bk-note').value.trim() || undefined })); showToast(`${q}× ausgebucht`, 'success'); } });
  }
  function count() {
    const d = st.d, min = d.out + d.defect;
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Zählung</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <form class="modal-form" id="bk-cf"><div class="form-hint" style="text-align:center">${multi() ? 'Wähle das Lager und trag ein, wie viele dort wirklich liegen (inklusive der von dort ausgegebenen).' : `Gebucht sind ${d.total}. Wie viele sind es wirklich im Lager und unterwegs zusammen?`}</div>
      ${multi() ? `<div class="form-group"><label class="form-label" for="bk-cl">Lager</label><select class="form-input" id="bk-cl">${d.locations.map(l => `<option value="${esc(l.location_id)}" data-q="${l.qty}">${esc(l.name)} (gebucht ${l.qty})</option>`).join('')}</select></div>` : ''}
      <div class="bk-step"><input class="form-input" id="bk-q" type="number" inputmode="numeric" min="0" value="${multi() ? d.locations[0].qty : d.total}"></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" type="submit">Bestand setzen</button></div></form>`);
    m.querySelector('#bk-cf').addEventListener('submit', async (e) => { e.preventDefault(); const q = parseInt(m.querySelector('#bk-q').value, 10); if (!(q >= 0)) return; try { afterChange(await post(st.id, { action: 'count', qty: q, location_id: m.querySelector('#bk-cl') ? m.querySelector('#bk-cl').value : undefined })); close(); showToast('Bestand gesetzt', 'success'); } catch (err) { showToast(err.message, 'error'); } });
  }

  async function caseQty(caseId, name, cur) {
    const d = st.d, others = d.in_cases - (cur || 0), max = Math.max(0, d.total - others);
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${esc(name)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <form class="modal-form" id="bk-cq"><div class="form-hint" style="text-align:center">Wie viele davon gehören in diesen Case? 0 nimmt sie heraus. Maximal ${max}.</div>
      <div class="bk-step"><input class="form-input" id="bk-q" type="number" inputmode="numeric" min="0" max="${max}" value="${cur || 1}"></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" type="submit">Speichern</button></div></form>`);
    m.querySelector('#bk-cq').addEventListener('submit', async (e) => { e.preventDefault(); try { await api.put(`/api/items/${encodeURIComponent(st.id)}/bulk/case`, { case_id: caseId, qty: parseInt(m.querySelector('#bk-q').value, 10) || 0 }); close(); refresh(); } catch (err) { showToast(err.message, 'error'); } });
  }
  async function toCase() {
    let cases = []; try { cases = await api.get('/api/cases'); if (!Array.isArray(cases)) cases = cases.cases || []; } catch (e) { }
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">In Case legen</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form"><input class="form-input" id="bk-cs" placeholder="Case suchen" autocomplete="off"><div id="bk-cl" style="max-height:50vh;overflow:auto;margin-top:8px"></div></div>`);
    const list = m.querySelector('#bk-cl'), inp = m.querySelector('#bk-cs');
    const draw = () => { const q = inp.value.trim().toLowerCase(); const r = cases.filter(c => !c.deleted_at && (!q || String(c.name).toLowerCase().includes(q))).slice(0, 60); list.innerHTML = r.length ? r.map(c => `<div class="bk-row" style="cursor:pointer" data-c="${esc(c.id)}" data-n="${esc(c.name)}"><div class="bk-w">${esc(c.name)}</div></div>`).join('') : '<div class="muted" style="padding:10px">Kein Case gefunden.</div>'; };
    inp.addEventListener('input', draw); draw();
    list.addEventListener('click', (e) => { const r = e.target.closest('[data-c]'); if (!r) return; close(); const ex = st.d.cases.find(c => c.case_id === r.dataset.c); caseQty(r.dataset.c, r.dataset.n, ex ? ex.qty : 0); });
  }

  document.addEventListener('change', e => { const sel = e.target.closest && e.target.closest('#bk-cl'); if (sel) { const q = document.getElementById('bk-q'); if (q) q.value = sel.selectedOptions[0].dataset.q; } });
  async function convert(id, n) {
    if (!await askConfirm(`${n > 1 ? n + ' Exemplare werden' : 'Der Artikel wird'} zu einem Mengenartikel mit einem QR-Code zusammengeführt. Seriennummern und Einzelverlauf gehen dabei verloren, die anderen QR-Etiketten werden ungültig. Weiter?`)) return;
    try { const r = await api.post(`/api/items/${encodeURIComponent(id)}/bulk/convert`, {}); location.href = '/item-detail.html?id=' + encodeURIComponent(r.id); } catch (e) { showToast(e.message, 'error'); }
  }
  return { convert, mount, refresh, menu, out, back, defect, repair, loss, add, transfer, scrap, count, caseQty, toCase };
})();
