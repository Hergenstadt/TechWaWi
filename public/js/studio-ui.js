// Dokument-Studio: gemeinsame Bausteine der Oberfläche (seit 3.371)
// – Icons und Farben kommen vom Server (/api/studio/meta): dieselben wie im Editor und im PDF (icons.json, Fachbereiche)
// – Auswahl von Bausteinen (Bibliothek) für „Neues Dokument“ und „Einfügen“ im Editor, ein Aussehen überall
const StudioUI = (() => {
  let META = null, wait = null;
  const OWN = { key: 'own', name: 'Eigene Bausteine', icon: 'star', color: '#6B7280', desc: 'Selbst gespeicherte Abschnitte' };
  const ready = () => META ? Promise.resolve(META) : (wait = wait || api.get('/api/studio/meta').then(m => { META = m; return m; }).catch(e => { wait = null; throw e; }));
  const setMeta = (m) => { if (m && m.icons) META = Object.assign({}, META || {}, m); };
  const svg = (name) => (META && META.icons && (META.icons[name] || META.icons.document)) || '';
  const dom = (k) => (k === 'own' ? OWN : (META && META.domains || []).find(d => d.key === k)) || OWN;
  // Kachel: weißes Linien-Icon auf Verlauf in der Fachbereichsfarbe
  const tileRaw = (paths, color, cls = 'sm') => `<span class="mk-ic ${cls}" style="--c:${color}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg></span>`;
  const tile = (icon, color, cls) => tileRaw(svg(icon), color, cls);
  const domTile = (k, cls) => { const d = dom(k); return tile(d.icon, d.color, cls); };
  const snipTile = (x, cls) => { const d = dom(x.own ? 'own' : x.dom); return tile(x.icon || d.icon, d.color, cls); };
  const tplTile = (key, cls = 'sm') => { const t = String(key || '').startsWith('own') ? { icon: 'star', color: '#6B7280' } : ((META && META.tpl && META.tpl[key]) || { icon: 'document', color: '#3E3E3C' }); return tile(t.icon, t.color, cls); };

  // Blockarten mit eigenem Symbol und kurzer Erklärung (für „Block einfügen“ und die Kopfzeile jedes Blocks)
  const BI = {
    heading: '<path d="M6 4v16M18 4v16M6 12h12"/>',
    text: '<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    check: '<rect x="3.5" y="4" width="6" height="6" rx="1.2"/><path d="m5 7 1.3 1.3L8.5 6M13 7h8M3.5 14h6v6h-6zM13 17h8"/>',
    note: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M12 9v4M12 16v.5"/>',
    kpi: '<rect x="3" y="5" width="7.5" height="14" rx="2"/><rect x="13.5" y="5" width="7.5" height="14" rx="2"/><path d="M6.7 10v4M17.2 9v6"/>',
    kv: '<path d="M4 6h6M4 12h6M4 18h6M13 6h7M13 12h7M13 18h7"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
    matrix: '<rect x="3.5" y="3.5" width="5" height="5" rx="1"/><rect x="9.5" y="3.5" width="5" height="5" rx="1"/><rect x="15.5" y="3.5" width="5" height="5" rx="1"/><rect x="3.5" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="currentColor"/><rect x="15.5" y="9.5" width="5" height="5" rx="1"/><rect x="3.5" y="15.5" width="5" height="5" rx="1"/><rect x="9.5" y="15.5" width="5" height="5" rx="1"/><rect x="15.5" y="15.5" width="5" height="5" rx="1"/>',
    image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
    toc: '<path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10"/>',
    data: '<ellipse cx="12" cy="6" rx="7.5" ry="2.6"/><path d="M4.5 6v12c0 1.4 3.4 2.6 7.5 2.6s7.5-1.2 7.5-2.6V6M4.5 12c0 1.4 3.4 2.6 7.5 2.6s7.5-1.2 7.5-2.6"/>',
    pagebreak: '<path d="M6 3v5h12V3M6 21v-5h12v5M3 12h3M9 12h2M13 12h2M18 12h3"/>'
  };
  const BC = { heading: '#3E3E3C', text: '#3E3E3C', list: '#3E3E3C', check: '#2E8B57', note: '#2590A0', kpi: '#0E7490', kv: '#4F46E5', table: '#4F46E5', matrix: '#C2410C', image: '#0369A1', toc: '#6B7280', data: '#7C5A12', pagebreak: '#6B7280' };
  const blockTile = (type, cls = 'xs') => tileRaw(BI[type] || BI.text, BC[type] || '#6B7280', cls);

  // ── Bausteinauswahl ──
  // opts: items (Bibliothek), picked (Set), order (Schlüssel der Vorlage in Dokumentreihenfolge, optional),
  //       view ('doc' = Gliederung der Vorlage, 'all' = Bibliothek nach Fachbereichen), onChange(picked)
  function picker(el, opts) {
    const items = opts.items || [], picked = opts.picked || new Set(), order = opts.order || null;
    const byKey = new Map(items.map(x => [x.key, x]));
    let view = order && order.length ? (opts.view || 'doc') : 'all', cat = opts.cat || '', q = '';
    const domOf = (x) => (x.own ? 'own' : x.dom) || 'grundlagen';
    const doms = () => [...((META && META.domains) || []), OWN].filter(d => items.some(x => domOf(x) === d.key));
    if (cat && !doms().some(d => d.key === cat)) cat = '';
    const hay = (x) => (x.title + ' ' + (x.desc || '') + ' ' + dom(domOf(x)).name).toLowerCase();
    const match = (x) => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return w.every(t => hay(x).includes(t)); };
    const card = (x) => { const on = picked.has(x.key), b = `<button type="button" class="sp-card${on ? ' on' : ''}" data-k="${esc(x.key)}" aria-pressed="${on}" style="--c:${dom(domOf(x)).color}">${snipTile(x, 'sm')}<span class="sp-t"><b>${esc(x.title)}</b>${x.desc ? `<span>${esc(x.desc)}</span>` : ''}</span><i class="sp-ck" aria-hidden="true">${on ? '✓' : '+'}</i></button>`;
      return x.own && opts.onDelete ? `<div class="sp-cw">${b}<button type="button" class="btn btn-ghost btn-sm" data-del="${esc(x.key)}" aria-label="Eigenen Baustein löschen" title="Eigenen Baustein löschen">×</button></div>` : b; };
    const row = (x, n) => { const on = picked.has(x.key); return `<label class="sp-row${on ? ' on' : ''}"><input type="checkbox" data-k="${esc(x.key)}" ${on ? 'checked' : ''}><span class="sp-n">${n}</span>${snipTile(x, 'xs')}<span class="sp-rt"><b>${esc(x.title)}</b>${x.desc ? `<span>${esc(x.desc)}</span>` : ''}</span><span class="sp-rd">${esc(dom(domOf(x)).name)}</span></label>`; };
    function draw() {
      const extra = order ? [...picked].filter(k => !order.includes(k) && byKey.has(k)) : [];
      const tabs = order && order.length ? `<div class="segmented sp-tabs"><button type="button" class="segmented-item${view === 'doc' ? ' active' : ''}" data-v="doc">Aus der Vorlage (${order.filter(k => byKey.has(k)).length}${extra.length ? ' + ' + extra.length : ''})</button><button type="button" class="segmented-item${view === 'all' ? ' active' : ''}" data-v="all">Alle Bausteine (${items.length})</button></div>` : '';
      if (view === 'doc') {
        const keys = order.filter(k => byKey.has(k)).concat(extra);
        el.innerHTML = `${tabs}<div class="sp-doc"><div class="sp-dh"><span>${picked.size} von ${keys.length} ausgewählt</span><button type="button" class="btn btn-ghost btn-sm" data-allon>Alle</button><button type="button" class="btn btn-ghost btn-sm" data-alloff>Keine</button></div>${keys.map((k, i) => row(byKey.get(k), i + 1)).join('')}<button type="button" class="btn btn-secondary btn-sm sp-more" data-v="all">+ Weitere Bausteine aus der Bibliothek</button></div>`;
      } else {
        const all = items.filter(match), ds = doms(), fc = q.trim() ? '' : cat, cnt = (k) => all.filter(x => domOf(x) === k).length, sel = (k) => items.filter(x => domOf(x) === k && picked.has(x.key)).length;
        el.innerHTML = `${tabs}<div class="sp"><nav class="sp-side" aria-label="Fachbereiche"><button type="button" class="sp-cat${fc === '' ? ' on' : ''}" data-cat=""><span class="sp-cn">Alle Fachbereiche</span><i>${all.length}</i></button>${ds.map(d => `<button type="button" class="sp-cat${fc === d.key ? ' on' : ''}" data-cat="${esc(d.key)}" title="${esc(d.desc || '')}" ${cnt(d.key) ? '' : 'data-empty'}>${domTile(d.key, 'xs')}<span class="sp-cn">${esc(d.name)}</span>${sel(d.key) ? `<em>${sel(d.key)}</em>` : ''}<i>${cnt(d.key)}</i></button>`).join('')}</nav>
          <div class="sp-main"><input class="form-input sp-q" type="search" placeholder="Suchen, z. B. Brandschutz, Drohne, Awareness, Strom …" value="${esc(q)}" autocomplete="off"><div class="sp-list">${ds.filter(d => !fc || d.key === fc).map(d => { const its = all.filter(x => domOf(x) === d.key); if (!its.length) return ''; return `<section class="sp-grp"><h3 class="sp-h">${domTile(d.key, 'xs')}<b>${esc(d.name)}</b><span>${esc(d.desc || '')}</span><button type="button" class="btn btn-ghost btn-sm" data-grp="${esc(d.key)}">${its.every(x => picked.has(x.key)) ? 'Keine' : 'Alle'}</button></h3><div class="sp-grid">${its.map(card).join('')}</div></section>`; }).join('') || '<p class="text-muted" style="padding:24px 4px">Nichts gefunden. Anderen Begriff versuchen oder „Alle Fachbereiche“ wählen.</p>'}</div></div></div>`;
        const qi = el.querySelector('.sp-q'); qi.addEventListener('input', () => { q = qi.value; const sc = el.querySelector('.sp-list').scrollTop; draw(); const n = el.querySelector('.sp-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); el.querySelector('.sp-list').scrollTop = sc; });
      }
      el.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => { view = b.dataset.v; draw(); }));
      el.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { cat = b.dataset.cat; q = ''; draw(); const l = el.querySelector('.sp-list'); if (l) l.scrollTop = 0; }));
      el.querySelectorAll('[data-k]').forEach(b => b.addEventListener(b.tagName === 'INPUT' ? 'change' : 'click', () => { const k = b.dataset.k; picked.has(k) ? picked.delete(k) : picked.add(k); const l = el.querySelector('.sp-list,.sp-doc'), sc = l ? l.scrollTop : 0; draw(); const l2 = el.querySelector('.sp-list,.sp-doc'); if (l2) l2.scrollTop = sc; if (opts.onChange) opts.onChange(picked); }));
      el.querySelectorAll('[data-grp]').forEach(b => b.addEventListener('click', () => { const its = items.filter(x => domOf(x) === b.dataset.grp && match(x)), allOn = its.every(x => picked.has(x.key)); its.forEach(x => allOn ? picked.delete(x.key) : picked.add(x.key)); const sc = el.querySelector('.sp-list').scrollTop; draw(); el.querySelector('.sp-list').scrollTop = sc; if (opts.onChange) opts.onChange(picked); }));
      el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => { if (await opts.onDelete(b.dataset.del)) { const i = items.findIndex(x => x.key === b.dataset.del); if (i >= 0) items.splice(i, 1); picked.delete(b.dataset.del); draw(); if (opts.onChange) opts.onChange(picked); } }));
      const on = el.querySelector('[data-allon]'), off = el.querySelector('[data-alloff]');
      if (on) on.addEventListener('click', () => { order.forEach(k => byKey.has(k) && picked.add(k)); draw(); if (opts.onChange) opts.onChange(picked); });
      if (off) off.addEventListener('click', () => { picked.clear(); draw(); if (opts.onChange) opts.onChange(picked); });
    }
    draw();
    return { redraw: draw, picked, setView: (v) => { view = v; draw(); } };
  }
  // Reihenfolge beim Anlegen: Vorlage zuerst (in ihrer Reihenfolge), danach Ergänzungen in der Reihenfolge der Bibliothek
  const orderedKeys = (picked, order, items) => (order || []).filter(k => picked.has(k)).concat((items || []).map(x => x.key).filter(k => picked.has(k) && !(order || []).includes(k)));

  // Gemeinsame Stile (Auswahl, Kacheln, große Fenster)
  const css = `
  .mk-ic.xs { width: 24px; height: 24px; border-radius: 7px; box-shadow: none; } .mk-ic.xs svg { width: 14px; height: 14px; }
  .modal.sp-modal { width: min(1160px, 96vw); max-width: none !important; height: min(820px, 92vh); display: flex; flex-direction: column; }
  .modal.sp-modal .sp-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .sp-tabs { align-self: flex-start; margin-bottom: 12px; }
  .sp { flex: 1; min-height: 0; display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 16px; }
  .sp-side { overflow: auto; display: flex; flex-direction: column; gap: 2px; padding-right: 4px; }
  .sp-cat { display: flex; align-items: center; gap: 10px; width: 100%; border: 0; background: none; padding: 7px 8px; border-radius: 10px; cursor: pointer; text-align: left; font: inherit; font-size: 13px; color: var(--text); }
  .sp-cat:hover { background: var(--surface2); } .sp-cat.on { background: var(--surface2); font-weight: 600; box-shadow: inset 3px 0 0 var(--accent); }
  .sp-cat .sp-cn { flex: 1; line-height: 1.25; } .sp-cat i { font-style: normal; font-size: 11px; color: var(--text-muted); }
  .sp-cat em { font-style: normal; font-size: 11px; font-weight: 700; color: #fff; background: var(--accent); border-radius: 99px; padding: 0 6px; }
  .sp-cat[data-empty] { opacity: .4; }
  .sp-main { display: flex; flex-direction: column; min-height: 0; gap: 10px; }
  .sp-list { flex: 1; min-height: 0; overflow: auto; padding-right: 4px; }
  .sp-grp { margin-bottom: 18px; }
  .sp-h { display: flex; align-items: center; gap: 10px; margin: 0 0 8px; font-size: 14px; position: sticky; top: 0; background: var(--surface); padding: 6px 0; z-index: 1; }
  .sp-h > span { flex: 1; font-size: 12px; font-weight: 400; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 8px; }
  .sp-card { display: flex; align-items: center; gap: 12px; width: 100%; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); padding: 10px 12px; cursor: pointer; text-align: left; font: inherit; color: var(--text); min-width: 0; }
  .sp-card:hover { border-color: color-mix(in srgb, var(--c) 55%, var(--border)); }
  .sp-card.on { border-color: var(--c); background: color-mix(in srgb, var(--c) 8%, var(--surface)); box-shadow: 0 0 0 1px var(--c); }
  .sp-card:focus-visible, .sp-cat:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .sp-t, .sp-rt { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
  .sp-t b, .sp-rt b { font-size: 14px; line-height: 1.25; }
  .sp-t span, .sp-rt span { font-size: 12px; color: var(--text-muted); line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .sp-cw { display: flex; gap: 2px; align-items: center; } .sp-cw .sp-card { flex: 1; }
  .sp-ck { font-style: normal; font-weight: 700; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; flex: none; font-size: 13px; background: var(--surface2); color: var(--text-muted); }
  .sp-card.on .sp-ck { background: var(--c); color: #fff; }
  .sp-doc { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 2px; }
  .sp-dh { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-muted); padding: 0 2px 6px; } .sp-dh span { flex: 1; }
  .sp-row { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 10px; cursor: pointer; }
  .sp-row:hover { background: var(--surface2); } .sp-row:not(.on) { opacity: .55; }
  .sp-row input { width: 18px; height: 18px; flex: none; accent-color: var(--accent); }
  .sp-n { width: 22px; text-align: right; font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; flex: none; }
  .sp-rd { font-size: 12px; color: var(--text-muted); white-space: nowrap; flex: none; }
  .sp-more { align-self: flex-start; margin: 10px 0 4px 40px; }
  .sp-foot { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding-top: 12px; border-top: 1px solid var(--border); margin-top: 12px; }
  .sp-foot .sp-info { margin-right: auto; font-size: 13px; color: var(--text-muted); }
  @media (max-width: 760px) {
    .modal.sp-modal { height: 94vh; }
    .sp { grid-template-columns: 1fr; grid-template-rows: auto 1fr; } .sp-side { flex-direction: row; overflow-x: auto; padding: 0 0 6px; }
    .sp-cat { width: auto; white-space: nowrap; } .sp-cat .sp-cn { flex: none; } .sp-grid { grid-template-columns: 1fr; } .sp-rd { display: none; }
  }`;
  if (!document.getElementById('sp-css')) { const st = document.createElement('style'); st.id = 'sp-css'; st.textContent = css; document.head.appendChild(st); }

  return { ready, setMeta, meta: () => META, svg, dom, tile, domTile, snipTile, tplTile, blockTile, picker, orderedKeys, OWN };
})();
