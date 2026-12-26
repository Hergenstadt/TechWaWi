// Dokument-Studio, Editor (seit 3.410.42): Das Dokument ist das Formular.
// Mitte: das Dokument so, wie es im PDF aussieht, direkt beschreibbar. Offene Angaben [in Klammern] sind markiert,
// Klick markiert die ganze Klammer, Tippen ersetzt sie, Tab springt zur nächsten.
// Rechts: Ausfüllhilfe zum Kapitel, Vorschläge, Einstellungen des gewählten Blocks. Links: Gliederung.
// Nutzt die Globals aus studio.html (doc, save, flush, chapters, fields, blank, openAdd, …).
const SE = (() => {
  const PT = (() => { try { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only'; } catch (e) { return false; } })();
  const CE = PT ? 'plaintext-only' : 'true';
  const RE = /\[[^\]\n]{1,80}\]/g;
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let sel = -1, mode = 'ctx', help = ls('sd_help2', '0') === '1';
  let ph = null, pend = null; // ph: gerade markierte Angabe {el, start, text, len}; pend: eingetippter Wert {ph, val}
  const undo = []; const resolved = {};
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const paper = () => $('#se-paper');
  const hidden = (b) => b && b.type === 'note' && (b.tone === 'help' || b.tone === 'intern');
  const isNum = (s) => /^\d+$/.test(s);
  const pathOf = (p) => String(p).split('.').map(x => (isNum(x) ? +x : x));
  const getP = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
  const setP = (o, p, v) => { const par = getP(o, p.slice(0, -1)); if (par) par[p[p.length - 1]] = v; };
  const valOf = (el) => { let t = (PT ? el.innerText : el.innerText) || ''; t = t.replace(/ /g, ' '); if (t === '\n') t = ''; if (el.classList.contains('one')) t = t.replace(/\n+/g, ' '); return t; };
  const ed = (p, v, cls = '', hint = '', extra = '') => `<div class="se-e ${cls}" contenteditable="${CE}" spellcheck="true" data-p="${p}" data-hint="${esc(hint)}"${extra}>${esc(v == null ? '' : String(v))}</div>`;
  const icn = (paths, sz = 16) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const I = { grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>', plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="m6 14 6-6 6 6"/>', down: '<path d="m6 10 6 6 6-6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', next: '<path d="m9 6 6 6-6 6"/>' };

  // ── Nummerierung wie im PDF (nur wenn ein Inhaltsverzeichnis da ist) ──
  function numbers() {
    const on = doc.blocks.some(b => b.type === 'toc'), out = {}; let a = 0, c = 0;
    doc.blocks.forEach((b, i) => { if (b.type !== 'heading' || !String(b.text).trim()) return; if (b.level === 2) { c++; out[i] = on ? a + '.' + c : ''; } else { a++; c = 0; out[i] = on ? String(a) : ''; } });
    return out;
  }

  // ── Ein Block als Dokumentausschnitt ──
  function blockHtml(b, i, nums) {
    const t = b.type; let inner = '', cls = '';
    if (t === 'heading' && b.level !== 2) {
      const d = b.dom ? StudioUI.dom(b.dom) : null, dc = d && d.key !== 'own' ? d.color : 'var(--se-acc)';
      inner = `<div class="sb-band" style="--dc:${dc}"><span class="sb-ic">${d && d.key !== 'own' ? StudioUI.domTile(b.dom, 'xs') : ''}</span>${nums[i] ? `<span class="sb-num">${nums[i]}</span>` : ''}${ed('text', b.text, 'one sb-h1t', 'Kapitelüberschrift')}${d && d.key !== 'own' ? `<span class="sb-dom">${esc(d.name)}</span>` : ''}</div>`;
    } else if (t === 'heading') inner = `<div class="sb-h2">${nums[i] ? `<span class="sb-num">${nums[i]}</span>` : ''}${ed('text', b.text, 'one', 'Zwischenüberschrift')}</div>`;
    else if (t === 'text') inner = ed('text', b.text, 'sb-p', 'Text schreiben … (mit „- “ am Anfang wird eine Liste daraus)');
    else if (t === 'list' || t === 'check') {
      const it = (b.items && b.items.length ? b.items : ['']);
      inner = `<ul class="sb-ul${t === 'check' ? ' ck' : b.ordered ? ' ol' : ''}">${it.map((x, r) => `<li><span class="sb-bul" aria-hidden="true">${t === 'list' && b.ordered ? (r + 1) + '.' : ''}</span>${ed('items.' + r, x, 'sb-li', 'Eintrag')}</li>`).join('')}</ul>`;
    } else if (t === 'note' && hidden(b)) {
      cls = help || b.tone === 'intern' ? '' : ' sb-off';
      inner = `<div class="sb-help ${b.tone}"><div class="sb-hl">${icn(b.tone === 'help' ? I.bulb : I.lock, 14)}<b>${b.tone === 'help' ? 'Ausfüllhilfe' : 'Interne Notiz'}</b><span>nicht im PDF</span><button type="button" class="sb-more2" data-hmore>mehr</button></div>${ed('text', b.text, 'sb-hx no-ph', 'Hilfe zum Ausfüllen')}</div>`;
    } else if (t === 'note') {
      const L = { info: 'Hinweis', warn: 'Wichtig', must: 'Pflicht' }[b.tone] || 'Hinweis';
      inner = `<div class="sb-note t-${b.tone || 'info'}"><div class="sb-nl">${L}</div>${ed('text', b.text, '', 'Hinweis für den Bericht')}</div>`;
    } else if (t === 'kpi') inner = `<div class="sb-kpi">${(b.items || []).map((x, r) => `<div class="kc t-${x.tone || ''}">${ed(`items.${r}.value`, x.value, 'one kcv', '0')}${ed(`items.${r}.label`, x.label, 'kcl', 'Beschriftung')}</div>`).join('')}</div>`;
    else if (t === 'kv') inner = `<div class="sb-kv">${(b.rows || []).map((r, ri) => `<div class="kr">${ed(`rows.${ri}.0`, r[0], 'k0', 'Bezeichnung')}${ed(`rows.${ri}.1`, r[1], 'k1', 'Wert')}<button type="button" class="sb-x" data-delrow="${ri}" title="Zeile löschen" aria-label="Zeile löschen">×</button></div>`).join('')}</div><button type="button" class="sb-more" data-addrow>+ Zeile</button>`;
    else if (t === 'table' || t === 'matrix') {
      const mx = t === 'matrix', fl = b.fills || {}, mk = b.marks || [], cols = b.cols && b.cols.length ? b.cols : [''], paint = mx && sel === i && typeof mxTool !== 'undefined' && mxTool !== 'text';
      inner = `<div class="sb-tw"><table class="sb-t${mx ? ' mx' : ''}${paint ? ' paint' : ''}"><thead><tr>${cols.map((c, ci) => `<th>${ed('cols.' + ci, c, 'one', mx && !ci ? '' : 'Spalte')}</th>`).join('')}<th class="sb-tx"></th></tr></thead><tbody>${(b.rows || []).map((r, ri) => `<tr>${cols.map((_, ci) => { const k = ri + '.' + ci; return `<td data-mxc="${k}"${mk.includes(k) ? ' class="mk"' : ''}${fl[k] && MXC[fl[k]] ? ` style="background:${MXC[fl[k]]}"` : ''}>${paint ? `<div class="se-ro">${esc(r[ci] || '')}</div>` : ed('rows.' + k, r[ci] || '', mx && !ci ? 'b' : '', '')}</td>`; }).join('')}<td class="sb-tx"><button type="button" class="sb-x" data-delrow="${ri}" title="Zeile löschen" aria-label="Zeile löschen">×</button></td></tr>`).join('')}</tbody></table></div><button type="button" class="sb-more" data-addrow>+ Zeile</button>`;
    } else if (t === 'image') inner = `<figure class="sb-img${b.size === 'half' ? ' half' : ''}">${b.file ? `<img data-img="${esc(b.file)}" alt="">` : `<button type="button" class="sb-pick" data-sel>Bild hochladen oder Karte wählen</button>`}${ed('caption', b.caption, 'sb-cap', 'Bildunterschrift')}</figure>`;
    else if (t === 'toc') { const ol = doc.blocks.map((x, k) => [x, k]).filter(([x]) => x.type === 'heading' && String(x.text).trim()); inner = `<div class="sb-toc">${ed('title', b.title, 'one sb-tt', 'Inhaltsverzeichnis')}<ol>${ol.map(([x, k]) => `<li class="${x.level === 2 ? 'l2' : ''}"><span>${esc(nums[k] || '')}</span>${esc(x.text)}</li>`).join('')}</ol><div class="sb-hint">Seitenzahlen stehen im PDF.</div></div>`; }
    else if (t === 'data') {
      const key = b.source + ':' + (b.mapId || ''), r = resolved[key], nm = { schedule: 'Termine des Projekts', equipment: 'Equipment des Projekts', map_strecken: 'Strecken aus der Karte', map_material: 'Material aus der Karte' }[b.source] || 'Projektdaten';
      if (!r) setTimeout(() => loadData(b, i), 0);
      inner = `<div class="sb-data"><div class="sb-dh">${b.title ? `<b>${esc(b.title)}</b> · ` : ''}${esc(nm)} <span>live aus dem Projekt</span></div>${r ? (r.err ? `<div class="sb-hint">${esc(r.err)}</div>` : roTable(r.block)) : '<div class="sb-hint">Wird geladen …</div>'}</div>`;
    } else if (t === 'pagebreak') inner = '<div class="sb-pb"><span>Neue Seite</span></div>';
    return `<div class="sb bt-${t}${t === 'note' ? ' bt-' + (b.tone || 'info') : ''}${t === 'heading' && b.level !== 2 ? ' bt-ch' : ''}${sel === i ? ' on' : ''}${cls}" data-i="${i}">
      <div class="sb-g"><button type="button" class="sb-hd" draggable="true" data-sel title="Auswählen, zum Verschieben ziehen" aria-label="Block auswählen">${icn(I.grip, 15)}</button><button type="button" class="sb-ad" data-add title="Darunter einfügen" aria-label="Darunter einfügen">${icn(I.plus, 15)}</button></div>${inner}</div>`;
  }
  const roTable = (blk) => { if (!blk) return ''; if (blk.type === 'kv') return `<div class="sb-kv ro">${(blk.rows || []).map(r => `<div class="kr"><div class="k0">${esc(r[0])}</div><div class="k1">${esc(r[1])}</div></div>`).join('')}</div>`;
    return `<div class="sb-tw"><table class="sb-t ro"><thead><tr>${(blk.cols || []).map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${(blk.rows || []).slice(0, 60).map(r => `<tr>${(blk.cols || []).map((_, ci) => `<td>${esc(r[ci] == null ? '' : r[ci])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${(blk.rows || []).length > 60 ? `<div class="sb-hint">… und ${(blk.rows || []).length - 60} weitere Zeilen im PDF</div>` : ''}`; };
  async function loadData(b, i) {
    const key = b.source + ':' + (b.mapId || ''); if (resolved[key]) return; resolved[key] = { loading: 1 };
    try { const r = await api.post('/api/studio/resolve', { project_id: doc.project.id, source: b.source, mapId: b.mapId }); resolved[key] = { block: r.block }; }
    catch (e) { resolved[key] = { err: e.message }; }
    if (doc.blocks[i] === b) renderBlock(i);
  }

  // ── Deckblatt / Kopf ──
  function coverHtml() {
    const ov = doc.brand_over || {}, cl = ov.nologo ? null : ov.logo ? '/api/studio/files/' + encodeURIComponent(ov.logo) : null;
    const kind = doc.template_name && doc.template_name !== 'Freies Dokument' ? doc.template_name.replace(/^Eigene Vorlage: /, '') : '';
    const st = doc.status || 'Entwurf', dt = doc.project && doc.project.date && !String(doc.project.date).startsWith('[') ? doc.project.date : '';
    const meta = [['Projekt', doc.project.name], ['Veranstaltung', dt], ['Version', doc.version], ['Status', st]].filter(r => r[1]);
    const mh = `<div class="cv-meta">${meta.map(([k, v]) => `<div><span>${k}</span><b${k === 'Status' ? ` class="cv-st s-${st === 'Freigegeben' ? 'f' : st === 'In Abstimmung' ? 'a' : 'e'}"` : ''}>${esc(v)}</b></div>`).join('')}<button type="button" class="btn btn-ghost btn-sm" data-settings>Dokument-Einstellungen</button></div>`;
    if (!doc.cover) return `<header class="se-cv plain"><div class="cv-pl">${kind ? `<div class="cv-k">${esc(kind)}</div>` : ''}<div class="se-e one cv-t" contenteditable="${CE}" data-doc="title" data-hint="Titel">${esc(doc.title)}</div><div class="se-e one cv-s" contenteditable="${CE}" data-doc="subtitle" data-hint="Untertitel (optional)">${esc(doc.subtitle || '')}</div></div>${mh}</header>`;
    return `<header class="se-cv"><div class="cv-band"><img class="cv-img" data-cover alt="" hidden>${cl ? `<img class="cv-logo" data-logo="${esc(cl)}" alt="">` : ''}<div class="cv-in">${doc.tile ? `<span class="cv-tile">${StudioUI.tile(doc.tile.icon, doc.tile.color, 'sm')}</span>` : ''}${kind ? `<div class="cv-k">${esc(kind)}</div>` : ''}<div class="se-e one cv-t" contenteditable="${CE}" data-doc="title" data-hint="Titel">${esc(doc.title)}</div><div class="se-e one cv-s" contenteditable="${CE}" data-doc="subtitle" data-hint="Untertitel (optional)">${esc(doc.subtitle || '')}</div></div></div>${mh}</header>`;
  }

  // ── Gesamtaufbau ──
  // ── Seitenumbrüche im Editor: Seitenlage der Blöcke kommt aus der PDF-Erzeugung (im Hintergrund, kurz nach dem Speichern) ──
  let pmap = null, pmVer = 0, pmT = null, pmBusy = false;
  const pmSoon = (ms = 2500) => { clearTimeout(pmT); pmT = setTimeout(loadPm, ms); };
  async function loadPm() {
    if (pmBusy) return pmSoon(800); if (document.hidden) return pmSoon(5000); if (typeof dirty !== 'undefined' && dirty) return pmSoon(1500);
    pmBusy = true; const v = pmVer;
    try { const r = await api.post('/api/studio/docs/' + encodeURIComponent(docId) + '/preview?map=1', {}); if (v !== pmVer) { pmBusy = false; return pmSoon(800); } pmap = r; marks(); nav(); }
    catch (e) { /* Seitenlage ist nur ein Hinweis, Fehler bleiben still */ }
    pmBusy = false;
  }
  // Seite im Sinne der Fußzeile („Seite x von y“): ohne Deckblatt gezählt
  const pgNo = (p) => p + 1 - (pmap && pmap.cover ? 1 : 0);
  function firstPage(i) { if (!pmap) return null; const x = pmap.m.find(q => q.i === i); return x ? x : null; }
  function marks() {
    const p = paper(); if (!p) return; $$('.pg-mk', p).forEach(x => x.remove()); if (!pmap || !pmap.m.length) return;
    const byI = new Map(); pmap.m.forEach(x => { if (!byI.has(x.i)) byI.set(x.i, x); else { const o = byI.get(x.i); o.p1 = Math.max(o.p1, x.p1); } });
    let last = -1;
    doc.blocks.forEach((b, i) => { const x = byI.get(i); if (!x || hidden(b) || b.type === 'pagebreak') return; const sb = $(`.sb[data-i="${i}"]`, p); if (!sb) return;
      if (last >= 0 && x.p0 > last) { const m = document.createElement('div'); m.className = 'pg-mk'; m.setAttribute('aria-hidden', 'true'); m.innerHTML = `<span>Seite ${pgNo(x.p0)}</span>`; sb.prepend(m); }
      if (x.p1 > x.p0) { const m = document.createElement('div'); m.className = 'pg-mk pg-in'; m.setAttribute('aria-hidden', 'true'); m.title = 'Dieser Block geht im PDF auf der nächsten Seite weiter'; m.innerHTML = `<span>geht auf Seite ${pgNo(x.p1)} weiter</span>`; sb.append(m); }
      last = x.p1; });
    const st = $('#se-pgs'); if (st) st.textContent = pmap.pages ? `${pmap.pages - (pmap.cover ? 1 : 0)} Seiten${pmap.cover ? ' + Deckblatt' : ''}` : '';
  }

  // ── Zweiter Bildschirm: Seitenansicht im eigenen Fenster, verbunden über BroadcastChannel ──
  let bc = null, popWin = null;
  function channel() {
    if (bc || !('BroadcastChannel' in window)) return; bc = new BroadcastChannel('wawi-studio-' + docId);
    bc.onmessage = (e) => { const m = e.data || {}; if (m.t === 'jump' && doc.blocks[m.i]) { jump(m.i); try { window.focus(); } catch (er) {} } else if (m.t === 'hello') { bc.postMessage({ t: 'title', title: doc.title }); if (sel >= 0) bc.postMessage({ t: 'focus', i: sel }); popOn(true); } };
  }
  const post = (m) => { if (bc) try { bc.postMessage(m); } catch (e) {} };
  function saved() { post({ t: 'saved' }); post({ t: 'title', title: doc.title }); pmVer++; pmSoon(); }
  function popOn(v) { const b = $('#se-popb'); if (b) b.classList.toggle('on', !!v); }
  async function popout() {
    const url = '/studio-pages.html?id=' + encodeURIComponent(docId), name = 'wawi-pages-' + docId;
    if (popWin && !popWin.closed) { popWin.focus(); return; }
    let f = 'popup,width=900,height=' + Math.min(1200, screen.availHeight);
    // Mit mehreren Bildschirmen (Chrome, Edge): Fenster direkt auf dem anderen Bildschirm öffnen, wenn der Browser es erlaubt
    try { if ('getScreenDetails' in window) { const sd = await window.getScreenDetails(); const o = sd.screens.find(x => x !== sd.currentScreen); if (o) f = `popup,left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight}`; } } catch (e) {}
    popWin = window.open(url, name, f);
    if (!popWin) { showToast('Das Fenster wurde vom Browser blockiert. Bitte Pop-ups für TechWaWi erlauben.', 'error', 4000); return; }
    popOn(true); const iv = setInterval(() => { if (!popWin || popWin.closed) { clearInterval(iv); popOn(false); } }, 1500);
  }
  // Platz: Seitenleiste der App ausblenden, Gliederung und Seitenfeld einklappen, Schriftgröße im Dokument
  const pref = { focus: ls('sd_focus', '0') === '1', nav: ls('sd_navc', '0') === '1', side: ls('sd_sidec', '0') === '1', z: +ls('sd_zoom', '1') || 1 };
  function applyPrefs() {
    document.body.classList.toggle('no-sidebar', pref.focus); document.body.classList.toggle('se-focus', pref.focus);
    const se = $('#se'); if (!se) return; se.classList.toggle('nav-c', pref.nav); se.classList.toggle('side-c', pref.side); se.style.setProperty('--z', pref.z);
    const zl = $('#se-zv'); if (zl) zl.textContent = Math.round(pref.z * 100) + ' %';
    [['#se-fb', pref.focus], ['#se-nb', !pref.nav], ['#se-sb', !pref.side]].forEach(([q, v]) => { const b = $(q); if (b) { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } });
  }
  function setPref(k, v) { pref[k] = v; lsSet({ focus: 'sd_focus', nav: 'sd_navc', side: 'sd_sidec', z: 'sd_zoom' }[k], typeof v === 'boolean' ? (v ? '1' : '0') : String(v)); applyPrefs(); }

  function mount(app) {
    channel();
    app.innerHTML = `<div class="se" id="se">
      <nav class="se-nav" id="sd-nav" aria-label="Gliederung"></nav>
      <div class="se-mid"><div class="se-tools" role="toolbar" aria-label="Ansicht">
          <button type="button" class="se-tb" id="se-nb" title="Gliederung ein- oder ausblenden">Gliederung</button>
          <button type="button" class="se-tb" id="se-fb" title="Seitenleiste der App ausblenden: mehr Platz für das Dokument">Vollbreite</button>
          <span class="se-zoom"><button type="button" class="se-tb" data-z="-1" aria-label="Kleiner">A−</button><span id="se-zv">100 %</span><button type="button" class="se-tb" data-z="1" aria-label="Größer">A+</button></span>
          <span style="flex:1"></span>
          <span class="se-pgs" id="se-pgs" title="Seitenzahl des fertigen PDFs. Wo im PDF eine neue Seite beginnt, steht im Dokument eine Markierung „Seite …“."></span>
          <button type="button" class="se-tb" id="se-pg" title="Exaktes PDF mit Seitenumbrüchen ansehen">Seitenansicht</button>
          <button type="button" class="se-tb" id="se-popb" title="Seitenansicht in einem eigenen Fenster, z. B. auf dem zweiten Bildschirm. Aktualisiert sich beim Speichern, Klick auf eine Stelle springt hier dorthin.">2. Bildschirm</button>
          <button type="button" class="se-tb" id="se-sb" title="Seitenfeld mit Ausfüllhilfe und Einstellungen ein- oder ausblenden">Seitenfeld</button></div>
        <div id="sd-ch"></div><div class="se-paper" id="se-paper" style="--se-acc:${esc((doc.brand && doc.brand.accent) || '#2590A0')}"></div>
        <div class="se-end"><button class="btn btn-secondary" data-lib>+ Abschnitte aus der Bibliothek</button><button class="btn btn-ghost" data-blk>+ Einzelner Block</button></div></div>
      <aside class="se-side" id="se-side" aria-label="Bearbeiten"></aside>
      <div class="sd-rs sd-rs-n" id="rs-n" role="separator" aria-orientation="vertical" tabindex="0" title="Breite ziehen (Doppelklick: zurücksetzen)"></div><div class="sd-rs sd-rs-p" id="rs-p" role="separator" aria-orientation="vertical" tabindex="0" title="Breite ziehen (Doppelklick: zurücksetzen)"></div>
      <button type="button" class="btn btn-primary se-fab" id="se-fab">Bearbeiten</button></div>`;
    $('[data-lib]', app).addEventListener('click', () => openAdd(doc.blocks.length, 'lib'));
    $('[data-blk]', app).addEventListener('click', () => openAdd(doc.blocks.length, 'blk'));
    $('#se-fab').addEventListener('click', () => $('#se').classList.toggle('side-open'));
    $('#se-nb').addEventListener('click', () => setPref('nav', !pref.nav));
    $('#se-sb').addEventListener('click', () => setPref('side', !pref.side));
    $('#se-fb').addEventListener('click', () => setPref('focus', !pref.focus));
    $$('[data-z]', app).forEach(b => b.addEventListener('click', () => setPref('z', Math.max(0.8, Math.min(1.6, Math.round((pref.z + 0.1 * +b.dataset.z) * 10) / 10)))));
    $('#se-pg').addEventListener('click', pages);
    $('#se-popb').addEventListener('click', popout);
    applyPrefs(); pmSoon(1200);
    bindPaper(paper());
    render();
    window.addEventListener('scroll', spy, { passive: true });
    document.addEventListener('keydown', globalKeys);
  }
  function render() {
    const p = paper(); if (!p) return; const nums = numbers();
    p.innerHTML = coverHtml() + (doc.blocks.length ? doc.blocks.map((b, i) => blockHtml(b, i, nums)).join('') : `<div class="se-empty"><b>Das Dokument ist noch leer.</b><p>Füge fertige Abschnitte mit Ausfüllhilfen aus der Bibliothek ein oder schreib einfach los.</p><div><button class="btn btn-primary" data-lib2>Abschnitte auswählen</button><button class="btn btn-secondary" data-txt>Mit Text beginnen</button></div></div>`);
    const l2 = $('[data-lib2]', p); if (l2) l2.addEventListener('click', () => openAdd(0, 'lib'));
    const tx = $('[data-txt]', p); if (tx) tx.addEventListener('click', () => { doc.blocks.push(blank('text')); save(); render(); focusBlock(0); });
    images(p); nav(); panel(); hl(); marks();
  }
  function renderBlock(i) {
    const old = $(`.sb[data-i="${i}"]`, paper()); if (!old) return render();
    const tmp = document.createElement('div'); tmp.innerHTML = blockHtml(doc.blocks[i], i, numbers()); const nw = tmp.firstElementChild; old.replaceWith(nw); images(nw); hl(); marks();
  }
  function images(root) {
    $$('img[data-img]', root).forEach(img => Billing.loadImage(img, '/api/studio/files/' + encodeURIComponent(img.dataset.img)));
    const lg = $('img[data-logo]', root); if (lg) Billing.loadImage(lg, lg.dataset.logo);
    const cv = $('img[data-cover]', root); if (cv) { const ov = doc.brand_over || {}; if (ov.nocoverimg) cv.hidden = true; else { cv.onload = () => { cv.hidden = false; }; Billing.loadImage(cv, '/api/studio/docs/' + encodeURIComponent(docId) + '/cover?v=' + encodeURIComponent((ov.cover || '') + (doc.template || ''))); } }
  }

  // ── Bearbeiten im Dokument ──
  function bindPaper(p) {
    p.addEventListener('input', (e) => {
      const el = e.target.closest('.se-e'); if (!el) return;
      if (el.dataset.doc) { doc[el.dataset.doc] = valOf(el); save(); return; }
      const sb = el.closest('.sb'), i = +sb.dataset.i, b = doc.blocks[i]; if (!b) return;
      const v = valOf(el), pp = pathOf(el.dataset.p);
      setP(b, pp, v);
      // Kurzbefehle am Anfang eines leeren Textes: „- “ Liste, „1. “ nummeriert, „[] “ Checkliste
      if (b.type === 'text' && /^(- |\* |• |1\. |\[\] )$/.test(v)) { const t = v.startsWith('[') ? 'check' : 'list'; doc.blocks[i] = Object.assign(blank(t), t === 'list' ? { ordered: v === '1. ' } : {}); save(); renderBlock(i); focusEl(i, 'items.0'); return; }
      if (ph && ph.el === el) { const nl = el.textContent.length - ph.len + ph.text.length; const val = el.textContent.slice(ph.start, ph.start + nl); if (!el.textContent.startsWith(ph.text, ph.start)) { pend = { ph: ph.text, val }; } }
      save(); hlSoon();
      if (b.type === 'heading') navSoon();
    });
    p.addEventListener('focusin', (e) => { const sb = e.target.closest('.sb'); if (sb) select(+sb.dataset.i, true); else if (e.target.closest('.se-cv')) select(-1, true); });
    p.addEventListener('focusout', () => setTimeout(() => { if (pend && pend.val.trim()) { remember(pend.ph, pend.val); if (others(pend.ph) > 0) panel(); } }, 30));
    p.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('[data-settings]')) return setMode('doc');
      if (t.closest('[data-hmore]')) { t.closest('.sb-help').classList.toggle('open'); return; }
      const sb = t.closest('.sb'); const i = sb ? +sb.dataset.i : -1;
      if (t.closest('[data-add]')) return insertMenu(t.closest('[data-add]'), i + 1);
      if (t.closest('[data-sel]')) { select(i); return; }
      if (t.closest('[data-delrow]')) { pushUndo(); const b = doc.blocks[i], r = +t.closest('[data-delrow]').dataset.delrow; mxShift(b, 0, r); b.rows.splice(r, 1); if (!b.rows.length) b.rows.push(b.type === 'kv' ? ['', ''] : b.cols.map(() => '')); save(); renderBlock(i); undoBar('Zeile gelöscht'); return; }
      if (t.closest('[data-addrow]')) { const b = doc.blocks[i]; b.rows.push(b.type === 'kv' ? ['', ''] : b.cols.map(() => '')); save(); renderBlock(i); focusEl(i, 'rows.' + (b.rows.length - 1) + '.' + (b.type === 'kv' ? 0 : 0)); return; }
      const td = t.closest('td[data-mxc]'); if (td && sb && doc.blocks[i].type === 'matrix' && mxTool !== 'text' && sel === i) { paintCell(i, td.dataset.mxc); return; }
      if (sb && !t.closest('.se-e') && !t.closest('button')) select(i);
      const el = t.closest('.se-e'); if (el) setTimeout(() => grabPh(el), 0);
    });
    p.addEventListener('keydown', keys);
    p.addEventListener('paste', paste);
    // Ziehen zum Verschieben
    let drag = -1;
    p.addEventListener('dragstart', (e) => { const h = e.target.closest('.sb-hd'); if (!h) return; drag = +h.closest('.sb').dataset.i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'block'); e.dataTransfer.setDragImage(h.closest('.sb'), 20, 20); } catch (er) {} h.closest('.sb').classList.add('dragging'); });
    p.addEventListener('dragover', (e) => { if (drag < 0) return; const sb = e.target.closest('.sb'); if (!sb) return; e.preventDefault(); const r = sb.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2; $$('.drop-b,.drop-a', p).forEach(x => x.classList.remove('drop-b', 'drop-a')); sb.classList.add(after ? 'drop-a' : 'drop-b'); });
    p.addEventListener('drop', (e) => { if (drag < 0) return; e.preventDefault(); const sb = e.target.closest('.sb'); $$('.drop-b,.drop-a', p).forEach(x => x.classList.remove('drop-b', 'drop-a')); if (!sb) return; const r = sb.getBoundingClientRect(); let to = +sb.dataset.i + (e.clientY > r.top + r.height / 2 ? 1 : 0); moveBlock(drag, to); drag = -1; });
    p.addEventListener('dragend', () => { drag = -1; $$('.dragging,.drop-b,.drop-a', p).forEach(x => x.classList.remove('dragging', 'drop-b', 'drop-a')); });
  }
  function moveBlock(from, to) { if (to === from || to === from + 1) return; pushUndo(); const [b] = doc.blocks.splice(from, 1); if (to > from) to--; doc.blocks.splice(to, 0, b); sel = to; save(); render(); scrollToBlock(to); }

  // ── Tastatur ──
  function keys(e) {
    const el = e.target.closest && e.target.closest('.se-e'); if (!el) return;
    if (e.key === 'Tab') { e.preventDefault(); nextPh(e.shiftKey ? -1 : 1); return; }
    if (e.key === 'Escape') { el.blur(); return; }
    if (el.dataset.doc) { if (e.key === 'Enter') { e.preventDefault(); const n = $$('.se-e', paper()); const k = n.indexOf(el); if (n[k + 1]) n[k + 1].focus(); } return; }
    const sb = el.closest('.sb'), i = +sb.dataset.i, b = doc.blocks[i], pp = pathOf(el.dataset.p);
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const to = e.key === 'ArrowUp' ? i - 1 : i + 2; if (to >= 0 && to <= doc.blocks.length) { moveBlock(i, to); focusEl(e.key === 'ArrowUp' ? i - 1 : i + 1, el.dataset.p); } return; }
    if ((b.type === 'list' || b.type === 'check') && pp[0] === 'items') {
      const r = pp[1];
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault(); const v = valOf(el), off = caret(el);
        if (!v.trim() && r === b.items.length - 1 && b.items.length > 1) { b.items.pop(); doc.blocks.splice(i + 1, 0, blank('text')); save(); render(); focusEl(i + 1, 'text'); return; }
        b.items[r] = v.slice(0, off); b.items.splice(r + 1, 0, v.slice(off)); save(); renderBlock(i); focusEl(i, 'items.' + (r + 1), 0); return;
      }
      if (e.key === 'Backspace' && caret(el) === 0 && window.getSelection().isCollapsed && r > 0) { e.preventDefault(); const prev = b.items[r - 1], v = valOf(el); b.items[r - 1] = prev + v; b.items.splice(r, 1); save(); renderBlock(i); focusEl(i, 'items.' + (r - 1), prev.length); return; }
      if (e.key === 'Backspace' && !valOf(el) && b.items.length === 1) { e.preventDefault(); doc.blocks[i] = blank('text'); save(); renderBlock(i); focusEl(i, 'text'); return; }
    }
    if ((b.type === 'table' || b.type === 'matrix' || b.type === 'kv') && pp[0] === 'rows' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); const r = pp[1] + 1, c = pp[2];
      if (r >= b.rows.length) { b.rows.push(b.type === 'kv' ? ['', ''] : b.cols.map(() => '')); save(); renderBlock(i); }
      focusEl(i, `rows.${r}.${c}`); return;
    }
    if (el.classList.contains('one') && e.key === 'Enter') { e.preventDefault(); const n = $$('.se-e', paper()); const k = n.indexOf(el); if (n[k + 1]) { n[k + 1].focus(); placeCaret(n[k + 1], 0); } return; }
    if (b.type === 'text' && e.key === 'Backspace' && !valOf(el) && doc.blocks.length > 1) { e.preventDefault(); pushUndo(); doc.blocks.splice(i, 1); save(); render(); const pv = Math.max(0, i - 1); focusEnd(pv); return; }
  }
  function globalKeys(e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flush(); return; }
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(document.activeElement && (document.activeElement.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))) { if (undo.length) { e.preventDefault(); doUndo(); } }
    if (e.key === 'Tab' && !e.target.closest('.se-e') && !e.target.closest('input,textarea,select,button,a,.modal') && document.getElementById('se')) { e.preventDefault(); nextPh(e.shiftKey ? -1 : 1); }
  }

  // ── Einfügen: Listen und Tabellen erkennen ──
  function paste(e) {
    const el = e.target.closest('.se-e'); if (!el) return;
    const txt = (e.clipboardData || window.clipboardData).getData('text/plain'); if (txt == null) return;
    const sb = el.closest('.sb'), i = sb ? +sb.dataset.i : -1, b = i >= 0 ? doc.blocks[i] : null, pp = el.dataset.p ? pathOf(el.dataset.p) : [];
    const lines = txt.replace(/\r/g, '').split('\n'), clean = lines.map(x => x.replace(/\s+$/, '')).filter((x, k, a) => x || (k > 0 && k < a.length - 1));
    const nonEmpty = clean.filter(x => x.trim()), bul = /^\s*(?:[-*•–·▪◦]|\d{1,2}[.)]|[a-z][.)])\s+/;
    const tabular = nonEmpty.length >= 2 && nonEmpty.every(x => x.includes('\t')) && new Set(nonEmpty.map(x => x.split('\t').length)).size <= 2;
    const insertPlain = (s) => { e.preventDefault(); document.execCommand('insertText', false, s); };
    if (!b) { insertPlain(txt.replace(/\n+/g, ' ')); return; }
    // Tabelle in eine Zelle: auf die Zellen verteilen
    if ((b.type === 'table' || b.type === 'matrix') && pp[0] === 'rows' && (txt.includes('\t') || nonEmpty.length > 1)) {
      e.preventDefault(); pushUndo(); const r0 = pp[1], c0 = pp[2];
      nonEmpty.forEach((ln, k) => { const r = r0 + k; while (b.rows.length <= r) b.rows.push(b.cols.map(() => '')); ln.split('\t').forEach((v, ci) => { if (c0 + ci < b.cols.length) b.rows[r][c0 + ci] = v.trim(); }); });
      save(); renderBlock(i); showToast(`${nonEmpty.length} Zeile${nonEmpty.length === 1 ? '' : 'n'} eingefügt`, 'success', 1500); return;
    }
    if (b.type === 'kv' && pp[0] === 'rows' && nonEmpty.length > 1) {
      e.preventDefault(); pushUndo(); const r0 = pp[1];
      nonEmpty.forEach((ln, k) => { const m = ln.includes('\t') ? ln.split('\t') : ln.split(/:\s+/); const r = r0 + k; while (b.rows.length <= r) b.rows.push(['', '']); b.rows[r] = [String(m[0] || '').trim(), String(m.slice(1).join(': ') || '').trim()]; });
      save(); renderBlock(i); return;
    }
    if ((b.type === 'list' || b.type === 'check') && pp[0] === 'items' && nonEmpty.length > 1) {
      e.preventDefault(); pushUndo(); const r = pp[1], items = nonEmpty.map(x => x.replace(bul, '').trim()); const cur = valOf(el);
      if (!cur.trim()) b.items.splice(r, 1, ...items); else b.items.splice(r + 1, 0, ...items);
      save(); renderBlock(i); focusEl(i, 'items.' + Math.min(b.items.length - 1, r + items.length - (cur.trim() ? 0 : 1))); return;
    }
    if (b.type === 'text' && tabular) {
      e.preventDefault(); pushUndo(); const rows = nonEmpty.map(x => x.split('\t').map(v => v.trim())); const n = Math.min(6, Math.max(...rows.map(r => r.length)));
      const tb = { type: 'table', cols: rows[0].slice(0, n).concat(Array(Math.max(0, n - rows[0].length)).fill('')), rows: rows.slice(1).map(r => r.slice(0, n).concat(Array(Math.max(0, n - r.length)).fill(''))) };
      if (!tb.rows.length) tb.rows.push(tb.cols.map(() => ''));
      if (!valOf(el).trim()) doc.blocks.splice(i, 1, tb); else doc.blocks.splice(i + 1, 0, tb);
      save(); render(); scrollToBlock(valOf(el).trim() ? i + 1 : i); undoBar('Als Tabelle eingefügt'); return;
    }
    if (b.type === 'text' && nonEmpty.length >= 2 && nonEmpty.filter(x => bul.test(x)).length >= Math.max(2, nonEmpty.length * 0.6)) {
      e.preventDefault(); pushUndo(); const ord = nonEmpty.every(x => /^\s*\d{1,2}[.)]\s/.test(x) || !bul.test(x)); const li = { type: 'list', ordered: ord, items: nonEmpty.map(x => x.replace(bul, '').trim()) };
      if (!valOf(el).trim()) doc.blocks.splice(i, 1, li); else doc.blocks.splice(i + 1, 0, li);
      save(); render(); scrollToBlock(i); undoBar('Als Liste eingefügt'); return;
    }
    if (el.classList.contains('one')) { insertPlain(txt.replace(/\s*\n\s*/g, ' ').trim()); return; }
    if (!PT) insertPlain(txt);
  }

  // ── Offene Angaben: Markierung, Sprung, Auswahl ──
  function holesIn(el) { const out = [], t = el.textContent; let m; RE.lastIndex = 0; while ((m = RE.exec(t))) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] }); return out; }
  function rangeAt(el, a, z) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, pos = 0, r = document.createRange(), sa = false;
    while ((n = w.nextNode())) { const l = n.length; if (!sa && a <= pos + l) { r.setStart(n, a - pos); sa = true; } if (sa && z <= pos + l) { r.setEnd(n, z - pos); return r; } pos += l; }
    return null;
  }
  const phEls = () => $$('.se-e', paper()).filter(el => !el.classList.contains('no-ph') && !el.closest('.sb-off'));
  let hlT = null; const hlSoon = () => { clearTimeout(hlT); hlT = setTimeout(hl, 120); };
  function hl() {
    if (!(window.CSS && CSS.highlights && window.Highlight)) return;
    const rs = []; phEls().forEach(el => holesIn(el).forEach(h => { const r = rangeAt(el, h.start, h.end); if (r) rs.push(r); }));
    CSS.highlights.set('se-ph', new Highlight(...rs));
  }
  function caret(el) { const s = window.getSelection(); if (!s.rangeCount) return 0; const r = s.getRangeAt(0); if (!el.contains(r.startContainer)) return 0; const pre = document.createRange(); pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset); return pre.toString().length; }
  function selectRange(el, a, z) { const r = rangeAt(el, a, z) || (() => { const x = document.createRange(); x.selectNodeContents(el); x.collapse(false); return x; })(); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
  function placeCaret(el, off) { if (off == null) off = el.textContent.length; selectRange(el, off, off); }
  function grabPh(el) {
    const s = window.getSelection(); if (!s.isCollapsed || el.classList.contains('no-ph')) return;
    const off = caret(el), h = holesIn(el).find(x => off > x.start && off < x.end); if (!h) { if (ph) { ph = null; panelPh(); } return; }
    markPh(el, h);
  }
  function markPh(el, h) { selectRange(el, h.start, h.end); ph = { el, start: h.start, text: h.text, len: el.textContent.length }; pend = null; panelPh(); }
  function nextPh(dir) {
    const els = phEls(); if (!els.length) return;
    const a = document.activeElement, ci = els.indexOf(a && a.closest ? a.closest('.se-e') : null), off = ci >= 0 ? caret(els[ci]) : (dir > 0 ? -1 : Infinity);
    const all = []; els.forEach((el, k) => holesIn(el).forEach(h => all.push({ el, k, h })));
    if (!all.length) { showToast('Alle Angaben sind ausgefüllt.', 'success', 1800); return; }
    let t;
    const curSel = window.getSelection(), selLen = curSel.rangeCount ? curSel.toString().length : 0;
    if (dir > 0) t = all.find(x => x.k > ci || (x.k === ci && x.h.start >= off + (selLen ? 1 : 0))) || all[0];
    else t = [...all].reverse().find(x => x.k < ci || (x.k === ci && x.h.end <= off)) || all[all.length - 1];
    const sb = t.el.closest('.sb'); if (sb && sb.classList.contains('sb-off')) return;
    t.el.focus({ preventScroll: true }); markPh(t.el, t.h);
    const r = t.el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 40) t.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  // Wie oft kommt eine Angabe sonst noch vor (ohne Ausfüllhilfen)?
  function others(t) { let n = 0; const w = (v) => { if (typeof v === 'string') { let k = v.indexOf(t); while (k >= 0) { n++; k = v.indexOf(t, k + t.length); } } else if (Array.isArray(v)) v.forEach(w); else if (v && typeof v === 'object') Object.values(v).forEach(w); }; doc.blocks.filter(b => !hidden(b)).forEach(w); return n; }
  function fillAll(t, val) { pushUndo(); const w = (v) => (typeof v === 'string' ? v.split(t).join(val) : Array.isArray(v) ? v.map(w) : (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, w(x)])) : v)); doc.blocks = doc.blocks.map(b => (hidden(b) ? b : w(b))); save(); render(); undoBar(`${t} überall durch „${val.slice(0, 30)}“ ersetzt`); }
  // Zuletzt eingetragene Werte je Angabe (im Browser gemerkt, höchstens 4 je Angabe)
  const recent = () => { try { return JSON.parse(localStorage.getItem('sd_recent') || '{}') || {}; } catch (e) { return {}; } };
  function remember(t, v) { v = String(v || '').trim(); if (!t || !v || v === '–' || v.length > 80) return; const r = recent(); r[t] = [v, ...(r[t] || []).filter(x => x !== v)].slice(0, 4); const ks = Object.keys(r); if (ks.length > 300) delete r[ks[0]]; lsSet('sd_recent', JSON.stringify(r)); }
  // Vorschläge aus Projekt und Firmenprofil
  function suggest(t) {
    const k = (doc.tokens || {}), s = t.slice(1, -1).toLowerCase(), out = [], ok = (v) => v && !String(v).startsWith('[');
    if (/telefon|handy|mobil/.test(s) && ok(k.telefon)) out.push([k.telefon, 'Firmenprofil']);
    if (/e-?mail/.test(s) && ok(k.email)) out.push([k.email, 'Firmenprofil']);
    if (/firma|verfasser|dienstleister/.test(s) && ok(k.firma)) out.push([k.firma, 'Firmenprofil']);
    if (/veranstalter|auftraggeber|kunde/.test(s) && ok(k.kunde)) out.push([k.kunde, 'Projekt']);
    if (/datum|zeitraum|termin/.test(s) && !/uhr/.test(s) && ok(k.datum)) out.push([k.datum, 'Projekt']);
    if (/projekt|veranstaltung$|name der veranstaltung/.test(s) && ok(k.projekt)) out.push([k.projekt, 'Projekt']);
    if (/^name$|ansprechpartner|verantwortlich|technische leitung/.test(s) && ok(k.ansprechpartner)) out.push([k.ansprechpartner, 'Du']);
    if (/ja \/ nein/.test(s)) out.push(['ja', ''], ['nein', '']);
    if (/innen \/ open air/.test(s)) out.push(['Innen', ''], ['Open Air', '']);
    if (/^keine \/ angabe$/.test(s)) out.push(['keine', '']);
    (recent()[t] || []).forEach(v => { if (!out.some(o => o[0] === v)) out.push([v, 'zuletzt eingetragen']); });
    return out.slice(0, 8);
  }
  function putHere(val) {
    if (!ph || !document.body.contains(ph.el)) return; const el = ph.el, h = holesIn(el).find(x => x.start === ph.start && x.text === ph.text); if (!h) return;
    el.focus(); selectRange(el, h.start, h.end); document.execCommand('insertText', false, val);
    pend = { ph: ph.text, val }; remember(ph.text, val); ph = null; panelPh(); setTimeout(() => { if (others(pend.ph) > 0) panel(); }, 0);
  }

  // ── Auswahl, Fokus, Scrollen ──
  function select(i, quiet) { if (sel === i && mode === 'ctx') return; sel = i; mode = 'ctx'; if (i >= 0) post({ t: 'focus', i }); $$('.sb.on', paper()).forEach(x => x.classList.remove('on')); const sb = $(`.sb[data-i="${i}"]`, paper()); if (sb) sb.classList.add('on'); if (doc.blocks[i] && doc.blocks[i].type === 'matrix') renderBlock(i); panel(); }
  function focusEl(i, p, off) { const el = $(`.sb[data-i="${i}"] .se-e[data-p="${p}"]`, paper()); if (!el) return; el.focus({ preventScroll: true }); placeCaret(el, off == null ? el.textContent.length : off); const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 30) el.scrollIntoView({ block: 'center' }); }
  function focusBlock(i) { const el = $(`.sb[data-i="${i}"] .se-e`, paper()); if (el) { el.focus(); placeCaret(el, 0); } }
  function focusEnd(i) { const els = $$(`.sb[data-i="${i}"] .se-e`, paper()); const el = els[els.length - 1]; if (el) { el.focus(); placeCaret(el); } }
  function scrollToBlock(i, flash) { const sb = $(`.sb[data-i="${i}"]`, paper()); if (!sb) return; sb.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (flash) { sb.classList.add('flash'); setTimeout(() => sb.classList.remove('flash'), 1400); } }
  function jump(i) { sel = i; mode = 'ctx'; render(); scrollToBlock(i, true); }

  // ── Struktur: einfügen, verschieben, löschen, rückgängig ──
  function pushUndo() { undo.push(JSON.stringify(doc.blocks)); if (undo.length > 40) undo.shift(); }
  function doUndo() { const s = undo.pop(); if (!s) return; doc.blocks = JSON.parse(s); sel = -1; save(); render(); showToast('Rückgängig gemacht', 'info', 1400); }
  function undoBar(msg) {
    let u = $('#se-undo'); if (!u) { u = document.createElement('div'); u.id = 'se-undo'; u.className = 'se-undo'; u.setAttribute('role', 'status'); document.body.appendChild(u); }
    u.innerHTML = `<span>${esc(msg)}</span><button type="button">Rückgängig</button>`; u.classList.add('show'); clearTimeout(u._t); u._t = setTimeout(() => u.classList.remove('show'), 6000);
    u.querySelector('button').onclick = () => { u.classList.remove('show'); doUndo(); };
  }
  function insert(at, blocks, focus = true) { pushUndo(); doc.blocks.splice(at, 0, ...JSON.parse(JSON.stringify(blocks))); sel = at; save(); render(); if (focus) { const sb = $(`.sb[data-i="${at}"] .se-e`, paper()); if (sb) { sb.focus(); placeCaret(sb, 0); } else scrollToBlock(at); } }
  function insertMenu(btn, at) {
    const old = $('#se-im'); if (old) old.remove();
    const items = [['text', 'Text'], ['heading', 'Überschrift'], ['list', 'Liste'], ['check', 'Checkliste'], ['kv', 'Eckdaten'], ['table', 'Tabelle'], ['note', 'Hinweiskasten'], ['image', 'Bild oder Karte'], ['kpi', 'Kennzahlen'], ['pagebreak', 'Seitenumbruch']];
    const m = document.createElement('div'); m.id = 'se-im'; m.className = 'se-im'; m.setAttribute('role', 'menu');
    m.innerHTML = items.map(([k, l]) => `<button type="button" role="menuitem" data-t="${k}">${StudioUI.blockTile(k, 'xs')}<span>${l}</span></button>`).join('') + `<hr><button type="button" role="menuitem" data-libm><span>Abschnitt aus der Bibliothek …</span></button><button type="button" role="menuitem" data-more><span>Alle Blockarten …</span></button>`;
    document.body.appendChild(m); const r = btn.getBoundingClientRect(); m.style.top = Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 4) + 'px'; m.style.left = Math.max(8, r.left) + 'px';
    const close = () => { m.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc1); };
    const out = (e) => { if (!m.contains(e.target)) close(); }, esc1 = (e) => { if (e.key === 'Escape') close(); };
    setTimeout(() => { document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc1); }, 0);
    m.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; close(); if (b.dataset.t) { const nb = blank(b.dataset.t); if (b.dataset.t === 'heading') nb.level = 2; insert(at, [nb]); if (/image|kpi/.test(b.dataset.t)) panel(); } else if ('libm' in b.dataset) openAdd(at, 'lib'); else openAdd(at, 'blk'); });
    const f = m.querySelector('button'); if (f) f.focus();
  }
  function paintCell(i, k) {
    const b = doc.blocks[i]; b.fills = b.fills || {}; b.marks = b.marks || [];
    if (mxTool === 'mark') b.marks = b.marks.includes(k) ? b.marks.filter(m => m !== k) : [...b.marks, k];
    else if (mxTool === 'clear') { delete b.fills[k]; b.marks = b.marks.filter(m => m !== k); }
    else if (b.fills[k] === mxTool) delete b.fills[k]; else b.fills[k] = mxTool;
    save(); renderBlock(i);
  }
  function convert(i, to) {
    const b = doc.blocks[i], txt = b.type === 'text' || b.type === 'note' ? String(b.text || '') : (b.items || []).join('\n'), lines = txt.split('\n').map(x => x.trim()).filter(Boolean);
    pushUndo(); let n;
    if (to === 'text') n = { type: 'text', text: lines.join('\n') };
    else if (to === 'list' || to === 'olist') n = { type: 'list', ordered: to === 'olist', items: lines.length ? lines : [''] };
    else if (to === 'check') n = { type: 'check', items: lines.length ? lines : [''] };
    else if (to === 'note') n = { type: 'note', tone: 'info', text: lines.join('\n') };
    else if (to === 'heading') n = { type: 'heading', level: 2, text: lines.join(' ') };
    doc.blocks[i] = n; save(); renderBlock(i); panel();
  }
  async function delBlock(i) {
    const b = doc.blocks[i]; pushUndo();
    // Kapitel: auf Wunsch mit Inhalt löschen
    if (b.type === 'heading' && b.level !== 2) { const ch = chapters().find(c => c.start === i); const n = ch ? ch.end - ch.start : 1;
      if (n > 1) { const c = await askChoice(`Kapitel „${b.text || 'ohne Titel'}“ löschen?`, [`Ganzes Kapitel mit ${n - 1} Blöcken`, 'Nur die Überschrift']); if (c == null) { undo.pop(); return; } if (c === 0) { doc.blocks.splice(i, n); sel = -1; save(); render(); undoBar('Kapitel gelöscht'); return; } } }
    doc.blocks.splice(i, 1); sel = -1; save(); render(); undoBar('Block gelöscht');
  }

  // ── Linke Spalte: Gliederung mit offenen Angaben ──
  let navT = null; const navSoon = () => { clearTimeout(navT); navT = setTimeout(nav, 250); };
  function nav() {
    const el = $('#sd-nav'); if (!el) return;
    const ch = chapters(), tot = holes(), nums = numbers();
    const done = ch.filter(c => !holesInBlocks(doc.blocks.slice(c.start, c.end))).length;
    el.innerHTML = `<div class="sn-top">${tot ? `<div class="sn-c"><b>${tot}</b> offene Angabe${tot === 1 ? '' : 'n'}</div><button type="button" class="btn btn-primary btn-sm sn-next" data-next title="Springt zur nächsten offenen Angabe (Tab)">Nächste ausfüllen ${icn(I.next, 14)}</button><button type="button" class="btn btn-secondary btn-sm sn-next sn-af" data-afill title="Mail oder Notizen hineinkopieren: TechWaWi schlägt Werte für die offenen Angaben vor">Infos einfügen …</button>` : '<div class="sn-c ok">Alles ausgefüllt</div>'}
      <div class="sn-bar" title="${done} von ${ch.length} Kapiteln ohne offene Angaben"><i style="width:${ch.length ? Math.round(done / ch.length * 100) : 0}%"></i></div><div class="sn-sub">${done} von ${ch.length} Kapiteln fertig</div></div>
      <div class="sn-h">Gliederung</div>` +
      ch.map((c, k) => { const n = holesInBlocks(doc.blocks.slice(c.start, c.end)), d = c.dom ? StudioUI.dom(c.dom) : null; return `<button type="button" class="sd-ni" data-go="${c.start}">${d && d.key !== 'own' ? `<i class="sd-dot" style="background:${esc(d.color)}"></i>` : '<i class="sd-dot" style="background:var(--border)"></i>'}<span class="sd-nt">${c.pre ? esc(c.title) : `${nums[c.start] ? nums[c.start] + '  ' : ''}${esc(c.title)}`}</span>${(() => { const x = firstPage(c.start); return x ? `<span class="sd-pg" title="Beginnt im PDF auf Seite ${pgNo(x.p0)}">S. ${pgNo(x.p0)}</span>` : ''; })()}${n ? `<span class="sd-nb" title="offene Angaben">${n}</span>` : '<span class="sd-ok" aria-label="fertig">✓</span>'}</button>`; }).join('') +
      `<div class="sd-nf"><label><input type="checkbox" id="sd-hlp" ${help ? 'checked' : ''}> Ausfüllhilfen im Text</label>${tot ? '<button type="button" class="btn btn-ghost btn-sm" data-list>Angaben als Liste</button>' : ''}</div>`;
    el.querySelectorAll('[data-go]').forEach(x => x.addEventListener('click', () => { const i = +x.dataset.go; const sb = $(`.sb[data-i="${i}"]`, paper()); if (sb) { const y = sb.getBoundingClientRect().top + scrollY - 70; scrollTo({ top: y, behavior: 'smooth' }); } }));
    const nx = el.querySelector('[data-next]'); if (nx) nx.addEventListener('click', () => nextPh(1));
    const af = el.querySelector("[data-afill]"); if (af) af.addEventListener('click', autofill);
    const ls2 = el.querySelector('[data-list]'); if (ls2) ls2.addEventListener('click', () => openFill());
    el.querySelector('#sd-hlp').addEventListener('change', (e) => { help = e.target.checked; lsSet('sd_help2', help ? '1' : '0'); render(); });
    // Mobil: Kapitelauswahl über dem Dokument
    const s = $('#sd-ch'); if (s) { s.innerHTML = `<div class="se-mob"><select class="form-select" aria-label="Kapitel">${ch.map(c => `<option value="${c.start}">${esc(c.title)}</option>`).join('')}</select>${tot ? `<button class="btn btn-primary btn-sm" data-next2>${tot} offen · Nächste</button>` : ''}</div>`; s.querySelector('select').addEventListener('change', (e) => scrollToBlock(+e.target.value)); const n2 = s.querySelector('[data-next2]'); if (n2) n2.addEventListener('click', () => nextPh(1)); }
    spy();
  }
  const holesInBlocks = (bl) => { let n = 0; const w = (v) => { if (typeof v === 'string') n += (v.match(RE) || []).length; else if (Array.isArray(v)) v.forEach(w); else if (v && typeof v === 'object') Object.values(v).forEach(w); }; bl.filter(b => !hidden(b)).forEach(w); return n; };
  let spyR = 0; function spy() { if (spyR) return; spyR = requestAnimationFrame(() => { spyR = 0; const el = $('#sd-nav'); if (!el) return; const bs = $$('[data-go]', el); let on = null; bs.forEach(b => { const sb = $(`.sb[data-i="${b.dataset.go}"]`, paper()); if (sb && sb.getBoundingClientRect().top < 160) on = b; }); if (!on) on = bs[0]; bs.forEach(b => b.classList.toggle('on', b === on)); }); }

  // ── Rechte Spalte: Hilfe zum Kapitel, Angabe, Block ──
  function chapterOf(i) { const ch = chapters(); return ch.find(c => i >= c.start && i < c.end) || null; }
  function panelPh() { const s = $('#sp-ph'); if (s) s.outerHTML = phCard(); bindPh(); }
  function phCard() {
    if (ph && document.body.contains(ph.el)) {
      const t = ph.text, sg = suggest(t), n = others(t) - 1, ctx = ctxOf(ph.el);
      return `<section class="sp-c sp-ph" id="sp-ph"><div class="sp-t">Offene Angabe</div><div class="sp-q">${esc(t.slice(1, -1))}</div>${ctx ? `<div class="sp-ctx">${esc(ctx)}</div>` : ''}
        ${sg.length ? `<div class="sp-sg">${sg.map(([v, src], k) => `<button type="button" class="sp-chip" data-sg="${k}" title="${esc(src ? 'aus ' + src : '')}">${esc(v)}</button>`).join('')}</div>` : ''}
        <div class="sp-row"><button type="button" class="btn btn-ghost btn-sm" data-na title="Trifft nicht zu: Strich eintragen">Entfällt</button><span class="sp-k">Tippen ersetzt die Angabe · Tab: nächste</span></div>${n > 0 ? `<div class="sp-k">Kommt noch ${n}× im Dokument vor.</div>` : ''}</section>`;
    }
    if (pend && pend.val.trim()) { const n = others(pend.ph); if (n > 0) return `<section class="sp-c sp-ph" id="sp-ph"><div class="sp-t">Überall gleich?</div><div class="sp-ctx">${esc(pend.ph)} kommt noch ${n}× vor.</div><div class="sp-row"><button type="button" class="btn btn-secondary btn-sm" data-all>Überall „${esc(pend.val.slice(0, 40))}“ eintragen</button><button type="button" class="btn btn-ghost btn-sm" data-noall>Nein</button></div></section>`; }
    return '<div id="sp-ph"></div>';
  }
  function bindPh() {
    const s = $('#sp-ph'); if (!s) return;
    s.querySelectorAll('[data-sg]').forEach(b => b.addEventListener('mousedown', (e) => { e.preventDefault(); putHere(suggest(ph.text)[+b.dataset.sg][0]); }));
    const na = s.querySelector('[data-na]'); if (na) na.addEventListener('mousedown', (e) => { e.preventDefault(); putHere('–'); });
    const al = s.querySelector('[data-all]'); if (al) al.addEventListener('click', () => { const p2 = pend; pend = null; fillAll(p2.ph, p2.val); });
    const no = s.querySelector('[data-noall]'); if (no) no.addEventListener('click', () => { pend = null; panelPh(); });
  }
  function ctxOf(el) {
    const sb = el.closest('.sb'); if (!sb) return ''; const i = +sb.dataset.i, b = doc.blocks[i], pp = pathOf(el.dataset.p || ''); const ch = chapterOf(i); const parts = [ch && !ch.pre ? ch.title : ''];
    if ((b.type === 'table' || b.type === 'matrix') && pp[0] === 'rows') parts.push([pp[2] ? b.rows[pp[1]][0] : '', b.cols[pp[2]]].filter(Boolean).join(' · '));
    if (b.type === 'kv' && pp[0] === 'rows' && pp[2] === 1) parts.push(b.rows[pp[1]][0]);
    return parts.filter(Boolean).join(' › ');
  }
  function setMode(m) { mode = m; panel(); if (m === 'doc') { $('#se').classList.add('side-open'); const s = $('#se-side'); if (s) s.scrollTop = 0; } }
  function panel() {
    const s = $('#se-side'); if (!s) return;
    if (mode === 'doc') { s.innerHTML = `<div class="sp-head"><b>Dokument</b><button type="button" class="btn btn-ghost btn-sm" data-back>Fertig</button></div><div id="sp-doc"></div>`; s.querySelector('[data-back]').addEventListener('click', () => { mode = 'ctx'; panel(); }); if (window.settingsInto) settingsInto(s.querySelector('#sp-doc')); return; }
    const b = doc.blocks[sel], ch = sel >= 0 ? chapterOf(sel) : null;
    const helps = ch ? doc.blocks.slice(ch.start, ch.end).filter(x => x.type === 'note' && x.tone === 'help' && String(x.text).trim()) : [];
    let h = phCard();
    if (ch && !ch.pre) h += `<section class="sp-c"><div class="sp-t">Kapitel</div><div class="sp-ch">${esc(ch.title)}</div>${helps.length ? `<div class="sp-help">${helps.map(x => `<p>${esc(x.text).replace(/\n/g, '<br>')}</p>`).join('')}</div>` : '<div class="sp-k">Keine Ausfüllhilfe zu diesem Kapitel.</div>'}</section>`;
    if (b) h += blockCard(b, sel);
    else h += `<section class="sp-c"><div class="sp-t">So geht’s</div><ul class="sp-how"><li><b>Klick in den Text</b> und schreib los. Gespeichert wird automatisch.</li><li><mark>Gelb</mark> = offene Angabe. Klick markiert sie, Tippen ersetzt sie, <kbd>Tab</kbd> springt zur nächsten.</li><li>Links neben jedem Absatz: <b>+</b> fügt darunter etwas ein, <b>⋮⋮</b> wählt aus und verschiebt per Ziehen.</li><li>Listen und Tabellen aus Word oder Excel einfach einfügen, sie werden automatisch umgewandelt.</li><li>Gestrichelte Linie mit „Seite …“: Dort beginnt im PDF eine neue Seite.</li></ul><div class="sp-keys"><span><kbd>Tab</kbd> nächste Angabe</span><span><kbd>⇧</kbd><kbd>Tab</kbd> vorige</span><span><kbd>Alt</kbd><kbd>↑</kbd><kbd>↓</kbd> Block verschieben</span><span><kbd>⌘/Strg</kbd><kbd>S</kbd> speichern</span><span><kbd>⌘/Strg</kbd><kbd>Z</kbd> rückgängig</span></div><button type="button" class="btn btn-secondary btn-sm" data-settings2>Dokument-Einstellungen</button></section>`;
    s.innerHTML = h; bindPh();
    const st = s.querySelector('[data-settings2]'); if (st) st.addEventListener('click', () => setMode('doc'));
    if (b) bindBlockCard(s, b, sel);
  }
  function blockCard(b, i) {
    const t = b.type, lab = t === 'heading' ? (b.level === 2 ? 'Zwischenüberschrift' : 'Kapitel') : t === 'note' ? ({ help: 'Ausfüllhilfe', intern: 'Interne Notiz', info: 'Hinweiskasten', warn: 'Kasten „Wichtig“', must: 'Kasten „Pflicht“' }[b.tone] || 'Kasten') : (LABEL[t] || t);
    let body = '';
    if (t === 'heading') body = `<div class="nt-seg"><button type="button" data-lv="1" class="${b.level !== 2 ? 'on' : ''}">Kapitel</button><button type="button" data-lv="2" class="${b.level === 2 ? 'on' : ''}">Zwischenüberschrift</button></div>`;
    if (['text', 'list', 'check', 'note'].includes(t) && !hidden(b)) body += `<label class="sp-l">Darstellen als</label><div class="nt-seg wrap">${[['text', 'Text'], ['list', 'Liste'], ['olist', 'Nummeriert'], ['check', 'Checkliste'], ['note', 'Kasten']].map(([k, l]) => `<button type="button" data-cv="${k}" class="${(k === 'olist' ? t === 'list' && b.ordered : k === 'list' ? t === 'list' && !b.ordered : k === t) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (t === 'note') body += `<label class="sp-l">Art</label><div class="nt-seg wrap">${TONES.map(([k, l, r]) => `<button type="button" data-tone="${k}" class="${k === (b.tone || 'info') ? 'on' : ''}" title="${r ? 'erscheint im PDF' : 'erscheint nicht im PDF'}">${l}</button>`).join('')}</div>`;
    if (t === 'table' || t === 'matrix') body += `<div class="sp-row wrap"><button type="button" class="btn btn-ghost btn-sm" data-addcol ${(b.cols || []).length >= (t === 'matrix' ? 8 : 6) ? 'disabled' : ''}>+ Spalte</button><button type="button" class="btn btn-ghost btn-sm" data-addrow2>+ Zeile</button><button type="button" class="btn btn-ghost btn-sm" data-${t === 'table' ? 'tab2mx' : 'mx2tab'}>${t === 'table' ? 'Felder einfärben (Matrix)' : 'Ohne Farben (Tabelle)'}</button></div>${(b.cols || []).length > 1 ? `<label class="sp-l">Spalte löschen</label><div class="sp-row wrap">${b.cols.map((c, ci) => `<button type="button" class="sp-chip" data-delcol="${ci}">${esc(c || 'Spalte ' + (ci + 1))} ×</button>`).join('')}</div>` : ''}`;
    if (t === 'matrix') body += `<label class="sp-l">Felder einfärben</label><div class="mx-bar">${[['text', 'Schreiben'], ...Object.keys(MXC).map(k => [k, '']), ['mark', 'Rahmen'], ['clear', 'Leeren']].map(([k, l]) => l ? `<button type="button" class="btn btn-ghost btn-sm mx-t${mxTool === k ? ' on' : ''}" data-mxtool="${k}">${l}</button>` : `<button type="button" class="mx-sw${mxTool === k ? ' on' : ''}" data-mxtool="${k}" style="--sw:${MXC[k]}" title="${MXN[k]}" aria-label="${MXN[k]}"></button>`).join('')}</div><div class="sp-k">${mxTool === 'text' ? 'Farbe wählen, dann Felder im Dokument anklicken.' : 'Felder im Dokument anklicken. „Schreiben“ beendet das Einfärben.'}</div>`;
    if (t === 'list') body += '';
    if (['kpi', 'image', 'data', 'toc'].includes(t)) body += `<section class="st-blk sp-raw" data-i="${i}">${blockBody(b, i)}</section>`;
    return `<section class="sp-c sp-b"><div class="sp-bh">${t === 'heading' && b.level !== 2 && b.dom ? StudioUI.domTile(b.dom, 'xs') : StudioUI.blockTile(t, 'xs')}<b>${esc(lab)}</b></div>${body}
      <div class="sp-acts"><button type="button" class="st-ib" data-mv="-1" ${i === 0 ? 'disabled' : ''} title="Nach oben (Alt+↑)" aria-label="Nach oben">${icn(I.up)}</button><button type="button" class="st-ib" data-mv="1" ${i >= doc.blocks.length - 1 ? 'disabled' : ''} title="Nach unten (Alt+↓)" aria-label="Nach unten">${icn(I.down)}</button><button type="button" class="st-ib" data-dup title="Duplizieren" aria-label="Duplizieren">${icn(I.copy)}</button><button type="button" class="st-ib" data-snip title="${t === 'heading' ? 'Abschnitt' : 'Block'} als eigenen Baustein speichern" aria-label="Als Baustein speichern">${icn(I.star)}</button><span style="flex:1"></span><button type="button" class="st-ib st-del" data-del title="Löschen" aria-label="Löschen">${icn(I.trash)}</button></div></section>`;
  }
  function bindBlockCard(s, b, i) {
    const on = (sel2, fn, ev = 'click') => s.querySelectorAll(sel2).forEach(x => x.addEventListener(ev, () => fn(x)));
    on('[data-lv]', x => { b.level = +x.dataset.lv; save(); render(); });
    on('[data-cv]', x => convert(i, x.dataset.cv));
    on('[data-tone]', x => { b.tone = x.dataset.tone; save(); renderBlock(i); panel(); nav(); hl(); });
    on('[data-addcol]', () => { if (b.cols.length >= (b.type === 'matrix' ? 8 : 6)) return; b.cols.push('Spalte ' + (b.cols.length + 1)); b.rows.forEach(r => r.push('')); save(); renderBlock(i); panel(); });
    on('[data-addrow2]', () => { b.rows.push(b.cols.map(() => '')); save(); renderBlock(i); });
    on('[data-delcol]', x => { if (b.cols.length < 2) return; pushUndo(); const c = +x.dataset.delcol; mxShift(b, 1, c); b.cols.splice(c, 1); b.rows.forEach(r => r.splice(c, 1)); save(); renderBlock(i); panel(); undoBar('Spalte gelöscht'); });
    on('[data-tab2mx]', () => { b.type = 'matrix'; b.fills = {}; b.marks = []; save(); renderBlock(i); panel(); });
    on('[data-mx2tab]', async () => { if ((b.cols || []).length > 6) return showToast('Tabellen haben höchstens 6 Spalten. Bitte vorher Spalten löschen.', 'error'); pushUndo(); b.type = 'table'; delete b.fills; delete b.marks; save(); renderBlock(i); panel(); undoBar('Farben entfernt'); });
    on('[data-mxtool]', x => { mxTool = x.dataset.mxtool; renderBlock(i); panel(); });
    on('[data-mv]', x => { const d = +x.dataset.mv; moveBlock(i, d < 0 ? i - 1 : i + 2); });
    on('[data-dup]', () => insert(i + 1, [b], false));
    on('[data-snip]', () => saveSnippet(i));
    on('[data-del]', () => delBlock(i));
    const raw = s.querySelector('.sp-raw'); if (raw) { bindBlock(raw, i); const re = () => setTimeout(() => { if (doc.blocks[i] === b || doc.blocks[i]) renderBlock(i); }, 0); raw.addEventListener('input', re); raw.addEventListener('change', re); }
  }

  // ── Infos einfügen: Mail oder Notizen hineinkopieren, die KI schlägt Werte für offene Angaben vor, du bestätigst ──
  async function autofill() {
    const fs = fields(); if (!fs.length) { showToast('Es gibt keine offenen Angaben.', 'info'); return; }
    const chs = chapters(), chOf = (i) => { const c = chs.find(x => i >= x.start && i < x.end); return c ? c.title : ''; };
    const { m, close } = overlayModal(`<div class="modal-header"><div><div class="modal-title">Infos einfügen</div><div class="form-hint" style="margin:2px 0 0">Kopiere hinein, was du hast: Mail vom Veranstalter, Notizen, Ablauf, Kontaktliste. TechWaWi schlägt vor, welche der ${fs.length} offenen Angaben damit gefüllt werden. Du siehst jeden Vorschlag, bevor er übernommen wird.</div></div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div id="af-b" style="display:flex;flex-direction:column;flex:1;min-height:0;gap:10px"><textarea class="form-textarea" id="af-t" rows="12" placeholder="z. B. „Einlass 18:30, Beginn 19:30, Ende ca. 23 Uhr. Veranstaltungsleitung Anna Beispiel 0151 1234567, Location Stadthalle Musterstadt, Musterstr. 1 …“" style="width:100%;font-size:14px"></textarea>
      <div class="sp-foot"><span class="sp-info">Der Text wird zur Auswertung an Claude (Anthropic) geschickt, mit dem API-Schlüssel aus den Einstellungen.</span><button class="btn btn-primary" id="af-go">Vorschläge holen</button></div></div>`);
    m.querySelector('.modal').classList.add('sp-modal'); m.querySelector('.modal').style.width = 'min(860px, 96vw)';
    const ta = m.querySelector('#af-t'); setTimeout(() => ta.focus(), 50);
    m.querySelector('#af-go').addEventListener('click', async () => {
      const t = ta.value.trim(); if (t.length < 10) { ta.focus(); return; }
      const go = m.querySelector('#af-go'); go.disabled = true; go.textContent = 'Wird ausgewertet …';
      let r; try { r = await api.post('/api/studio/docs/' + encodeURIComponent(docId) + '/autofill', { text: t, fields: fs.map(f => ({ ph: f.ph, ctx: f.ctx.slice(Math.max(0, f.ctx.indexOf(f.ph) - 70), f.ctx.indexOf(f.ph) + f.ph.length + 50), ch: chOf(f.i) })) }); }
      catch (e) { go.disabled = false; go.textContent = 'Vorschläge holen'; showToast(e.message, 'error', 6000); return; }
      const sg = (r.suggestions || []).filter(x => fs[x.k]);
      if (!sg.length) { go.disabled = false; go.textContent = 'Vorschläge holen'; showToast('Im Text stand nichts, das zu den offenen Angaben passt.', 'info', 4000); return; }
      const ctxH = (f) => { const c = f.ctx, a = c.indexOf(f.ph), pre = c.slice(Math.max(0, a - 60), a), post = c.slice(a + f.ph.length, a + f.ph.length + 40); return (a > 60 ? '… ' : '') + esc(pre) + `<mark>${esc(f.ph)}</mark>` + esc(post); };
      m.querySelector('#af-b').innerHTML = `<div class="fl-list">${sg.map((x, n) => { const f = fs[x.k]; return `<label class="af-r"><input type="checkbox" checked data-af="${n}"><span class="af-c"><span class="af-ch">${esc(chOf(f.i))}</span><span class="af-x">${ctxH(f)}</span></span><input class="form-input af-v" data-afv="${n}" value="${esc(x.v)}"></label>`; }).join('')}</div>
        <div class="sp-foot"><span class="sp-info">${sg.length} Vorschläge. Prüfe sie kurz, Werte lassen sich ändern.</span><button class="btn btn-secondary" id="af-back">Zurück</button><button class="btn btn-primary" id="af-ok">Übernehmen</button></div>`;
      const upd = () => { const n = m.querySelectorAll('[data-af]:checked').length; const b = m.querySelector('#af-ok'); b.textContent = `${n} übernehmen`; b.disabled = !n; }; upd();
      m.querySelectorAll('[data-af]').forEach(c => c.addEventListener('change', upd));
      m.querySelector('#af-back').addEventListener('click', () => { close(); autofill(); });
      m.querySelector('#af-ok').addEventListener('click', () => {
        const pick = sg.map((x, n) => ({ f: fs[x.k], v: m.querySelector(`[data-afv="${n}"]`).value.trim(), on: m.querySelector(`[data-af="${n}"]`).checked })).filter(x => x.on && x.v);
        pushUndo();
        // Pro Feld von hinten ersetzen, damit die Zählung der Klammern stimmt
        pick.sort((a, b) => a.f.i - b.f.i || String(a.f.path).localeCompare(String(b.f.path)) || b.f.n - a.f.n).forEach(({ f, v }) => { const blk = doc.blocks[f.i]; if (!blk) return; let c = 0; setP(blk, f.path, String(getP(blk, f.path)).replace(RE, (mm) => (c++ === f.n ? v : mm))); remember(f.ph, v); });
        save(); render(); close(); undoBar(`${pick.length} Angabe${pick.length === 1 ? '' : 'n'} eingetragen`);
      });
    });
  }

  // ── Seitenansicht: exaktes PDF, Klick auf eine Stelle springt in den Editor ──
  let pvLib = null;
  async function pages() {
    if (!(await flush())) return;
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Seitenansicht</div><span class="text-muted" id="pv-st" style="font-size:13px;margin-left:10px">wird erzeugt …</span><span style="flex:1"></span><button class="btn btn-primary btn-sm" id="pv-pdf">PDF öffnen</button><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="pv-scroll" id="pv-sc"></div>`);
    m.querySelector('.modal').classList.add('pv-modal');
    m.querySelector('#pv-pdf').addEventListener('click', () => { close(); openPdf(); });
    const st = m.querySelector('#pv-st'), sc = m.querySelector('#pv-sc'), t0 = performance.now();
    try {
      if (!pvLib) { pvLib = await import('/vendor/pdfjs/pdf.min.mjs'); pvLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs'; }
      const r = await fetch('/api/studio/docs/' + encodeURIComponent(docId) + '/preview', { method: 'POST', headers: { ...getAuthHeader(), 'Content-Type': 'application/json' }, body: '{}' });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || ('Server meldet ' + r.status)); }
      const ab = await r.arrayBuffer(), ml = new DataView(ab).getUint32(0); let map = []; try { map = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, ml))).m || []; } catch (e) {}
      const pdf = await pvLib.getDocument({ data: new Uint8Array(ab, 4 + ml) }).promise;
      st.textContent = `${pdf.numPages} Seite${pdf.numPages === 1 ? '' : 'n'} · ${Math.round(performance.now() - t0)} ms · Klick auf eine Stelle springt dorthin`;
      const w = Math.min(820, sc.clientWidth - 32), scale = w / 595.28, dpr = Math.min(2, devicePixelRatio || 1);
      const io = new IntersectionObserver(async (en) => { for (const x of en) { if (!x.isIntersecting || x.target.dataset.done) continue; x.target.dataset.done = 1; const pg = await pdf.getPage(+x.target.dataset.p + 1), vp = pg.getViewport({ scale: scale * dpr }), c = x.target.firstChild; c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } }, { root: sc, rootMargin: '600px' });
      for (let k = 0; k < pdf.numPages; k++) { const d = document.createElement('div'); d.className = 'pvp'; d.dataset.p = k; d.style.width = w + 'px'; d.style.height = Math.round(w * 841.89 / 595.28) + 'px'; d.innerHTML = '<canvas></canvas>'; sc.appendChild(d); io.observe(d); }
      sc.addEventListener('click', (e) => { const d = e.target.closest('.pvp'); if (!d) return; const p = +d.dataset.p, yy = (e.clientY - d.getBoundingClientRect().top) / scale; let best = null; map.forEach(x => { const a = x.p0 < p || (x.p0 === p && x.y0 <= yy), z = x.p1 > p || (x.p1 === p && x.y1 >= yy); if (a && z) best = x; }); if (best) { close(); jump(best.i); } });
      new MutationObserver((_, o) => { if (!document.body.contains(m)) { o.disconnect(); io.disconnect(); try { pdf.destroy(); } catch (e) {} } }).observe(document.body, { childList: true });
    } catch (e) { st.textContent = 'Seitenansicht fehlgeschlagen: ' + (e.message || 'Fehler'); }
  }

  return { mount, saved, popout, autofill, render, renderBlock, nav, panel, jump, pages, setMode, nextPh, get sel() { return sel; }, select };
})();
