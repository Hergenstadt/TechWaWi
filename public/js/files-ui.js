// TechWaWi – Dateien (seit 3.100): Ordner, Hochladen per Klick oder Ziehen, Ansichten, Vorschau, Fortschritt
(() => {
  initSidebar('files');
  const $ = (s, r) => (r || document).querySelector(s);
  const W = () => getPerm('files') >= 2;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('wawi_fl_' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('wawi_fl_' + k, v); } catch (e) {} }
  };
  const VIEWS = ['big', 'grid', 'list', 'table'];  // Große Symbole, Kacheln, Liste, Details (3.377 auf zwei reduziert, seit 3.389.1 wieder alle vier)
  const SORTS = ['name', 'modified', 'by', 'size', 'type'];
  const hashOf = () => { const h = (location.hash || '').slice(1); return h === '@me' ? { space: 'me', folder: '' } : { space: h ? null : store.get('space', 'team') === 'me' ? 'me' : 'team', folder: h }; };
  // Ansicht je Ebene: jeder Ordner (und jede Hauptebene) merkt sich seine eigene Ansicht; neue Ordner starten mit der zuletzt gewählten
  const viewKey = () => S.folder || (S.space === 'me' ? '@me' : '');
  const viewMap = () => { try { return JSON.parse(store.get('views', '{}')) || {}; } catch (e) { return {}; } };
  const viewFor = () => { const v = viewMap()[viewKey()], w = store.get('view', 'grid'); const r = VIEWS.includes(v) ? v : VIEWS.includes(w) ? w : 'grid'; return r; };
  const rememberView = () => { const m = viewMap(); m[viewKey()] = S.view; const ks = Object.keys(m); if (ks.length > 300) delete m[ks[0]]; store.set('views', JSON.stringify(m)); store.set('view', S.view); };
  const S = { sel: new Set(), space: hashOf().space || 'team', sort: SORTS.includes(store.get('sort', 'name')) ? store.get('sort', 'name') : 'name', dir: store.get('dir', 'asc') === 'desc' ? 'desc' : 'asc', folder: hashOf().folder, data: null, q: '', view: VIEWS.includes(store.get('view', 'grid')) ? store.get('view', 'grid') : 'grid' };
  const sz = (b) => b >= 1073741824 ? (b / 1073741824).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' GB' : b >= 1048576 ? (b / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
  const dur = (s) => { s = Math.max(1, Math.round(s)); if (s < 60) return s + ' s'; if (s < 3600) return Math.floor(s / 60) + ' Min ' + (s % 60) + ' s'; return Math.floor(s / 3600) + ' Std ' + Math.round((s % 3600) / 60) + ' Min'; };
  const ext = (n) => { const e = (n.split('.').pop() || '').toLowerCase(); return e && e !== n.toLowerCase() && e.length <= 5 ? e : ''; };
  const kind = (f) => /^image\//.test(f.mime) ? 'image' : f.mime === 'application/pdf' ? 'pdf' : /^text\//.test(f.mime) ? 'text' : /^audio\//.test(f.mime) ? 'audio' : /^video\//.test(f.mime) ? 'video' : 'other';
  const tint = (e) => { let h = 0; for (const c of e) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 60% 45%)`; };
  const curName = () => S.data && S.data.path.length ? S.data.path[S.data.path.length - 1].name : 'Dateien';

  // ── Fortschritt (Upload und Download): Menge, Tempo, Restzeit ──
  function transfer(title, total, cancel) {
    const el = document.createElement('div'); el.className = 'fl-prog';
    el.innerHTML = `<div class="fl-prog-h"><strong class="fl-prog-t"></strong>${cancel ? '<button type="button" class="btn btn-ghost btn-sm" data-x>Abbrechen</button>' : ''}</div><div class="fl-prog-b"><i></i></div><div class="fl-prog-m"></div><div class="fl-prog-m2"></div>`;
    $('.fl-prog-t', el).textContent = title;
    if (cancel) $('[data-x]', el).addEventListener('click', cancel);
    const timer = setTimeout(() => $('#fl-tr').appendChild(el), 350);
    const samples = [[Date.now(), 0]];
    return {
      update(loaded, extra, note) {
        loaded = Math.min(loaded, total); const now = Date.now(); samples.push([now, loaded]);
        while (samples.length > 2 && now - samples[0][0] > 4000) samples.shift();
        const [t0, l0] = samples[0], sp = now > t0 ? (loaded - l0) / ((now - t0) / 1000) : 0, pct = total ? Math.round(loaded / total * 100) : 0;
        $('.fl-prog-b i', el).style.width = pct + '%';
        $('.fl-prog-m', el).textContent = `${pct} % · ${sz(loaded)} von ${sz(total)}`;
        $('.fl-prog-m2', el).textContent = note || [extra, sp > 0 && loaded < total ? `${sz(sp)}/s · noch ${dur((total - loaded) / sp)}` : ''].filter(Boolean).join(' · ');
      },
      done() { clearTimeout(timer); el.remove(); }
    };
  }
  async function fetchBlob(id, inline, name, size) {
    const ac = new AbortController(), tr = transfer(name, size || 1, () => ac.abort());
    try {
      const r = await fetch(`/api/files/${encodeURIComponent(id)}/download${inline ? '?inline=1' : ''}`, { headers: { ...getAuthHeader() }, signal: ac.signal });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `Fehler ${r.status}`); }
      const total = +r.headers.get('Content-Length') || size || 0, rd = r.body && r.body.getReader ? r.body.getReader() : null;
      if (!rd) return await r.blob();
      const parts = []; let got = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; tr.update(got * (size || total) / (total || got || 1)); }
      return new Blob(parts, { type: r.headers.get('Content-Type') || '' });
    } catch (e) { throw e.name === 'AbortError' ? Object.assign(new Error('Abgebrochen'), { cancelled: true }) : e; }
    finally { tr.done(); }
  }

  // ── Vorschaubilder (Bilder vom Server verkleinert, PDF: erste Seite) ──
  const thumbCache = new Map(), tq = []; let running = 0, pdfLib = null;
  function loadPdf() {
    if (pdfLib) return pdfLib;
    return pdfLib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/js/vendor/pdf.min.js'; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/vendor/pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = () => { pdfLib = null; rej(new Error('PDF-Anzeige konnte nicht geladen werden.')); }; document.head.appendChild(s); });
  }
  async function makeThumb(id, k, w) {
    if (k === 'image') {
      const r = await fetch(`/api/files/${encodeURIComponent(id)}/thumb?w=${w}`, { headers: { ...getAuthHeader() } });
      if (!r.ok) throw new Error('keine Vorschau');
      return URL.createObjectURL(await r.blob());
    }
    if (k === 'text') {
      const r = await fetch(`/api/files/${encodeURIComponent(id)}/download?inline=1`, { headers: { ...getAuthHeader(), Range: 'bytes=0-1499' } });
      if (!r.ok) throw new Error('keine Vorschau');
      return { text: (await r.text()).replace(/\r/g, '').split('\n').slice(0, 12).join('\n').slice(0, 600) };
    }
    const f = S.data.files.find(x => x.id === id); if (!f || f.size > 30 * 1048576) throw new Error('zu groß');
    const lib = await loadPdf(), r = await fetch(`/api/files/${encodeURIComponent(id)}/download?inline=1`, { headers: { ...getAuthHeader() } });
    if (!r.ok) throw new Error('keine Vorschau');
    const doc = await lib.getDocument({ data: new Uint8Array(await r.arrayBuffer()) }).promise, pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: w / v0.width });
    const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, background: '#ffffff' }).promise; doc.destroy();
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(URL.createObjectURL(b)) : rej(new Error('x')), 'image/jpeg', 0.8));
  }
  function pump() {
    while (running < 3 && tq.length) {
      const el = tq.shift(); if (!el.isConnected) continue;
      const id = el.dataset.th, k = el.dataset.k, w = +el.dataset.w || 320, key = id + ':' + w; running++;
      (thumbCache.get(key) || (thumbCache.set(key, makeThumb(id, k, w).catch(() => null)), thumbCache.get(key))).then(url => { if (url && url.text !== undefined && el.isConnected) { el.classList.add('has', 'txt'); el.innerHTML = `<pre>${esc(url.text)}</pre>`; } else if (url && el.isConnected) { el.style.backgroundImage = `url("${url}")`; el.classList.add('has'); } }).finally(() => { running--; pump(); });
    }
  }
  const io = new IntersectionObserver((es) => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); tq.push(en.target); pump(); } }), { rootMargin: '300px' });

  // ── Anzeige ──
  async function load() {
    try { S.data = await api.get('/api/files?' + (S.q ? 'q=' + encodeURIComponent(S.q) : 'folder=' + encodeURIComponent(S.folder)) + '&space=' + S.space); S.space = S.data.space; store.set('space', S.space); if (!S.q) S.view = viewFor(); }
    catch (e) { if (S.folder && !S.q) { S.folder = ''; history.replaceState(null, '', S.space === 'me' ? '#@me' : '#'); return load(); } $('#fl-body').innerHTML = `<div class="empty-state">${esc(e.message)}</div>`; return; }
    render();
  }
  function applyView() {
    document.querySelectorAll('#fl-view [data-view]').forEach(b => { const on = b.dataset.view === S.view; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    const so = $('#fl-sort'); if (so) so.value = S.sort; const sd = $('#fl-dir'); if (sd) { sd.textContent = S.dir === 'asc' ? '▲' : '▼'; sd.title = S.dir === 'asc' ? 'Aufsteigend (A–Z, alt → neu)' : 'Absteigend (Z–A, neu → alt)'; }
    const zc = $('#fl-zoom'); if (zc) zc.style.display = S.view === 'big' || S.view === 'grid' ? '' : 'none';
    const z = +store.get('zoom_' + S.view, 100) || 100;
    $('#fl-body').style.zoom = z !== 100 ? z / 100 : ''; $('#fl-zoom-in').value = z; $('#fl-zoom-val').textContent = z + ' %';
  }
  const meta = (f) => `${sz(f.size)} · ${esc(formatDate(f.modified_at || f.created_at))}${f.modified_name ? ' · ' + esc(f.modified_name) : ''}`;
  const cmp = new Intl.Collator('de', { numeric: true, sensitivity: 'base' }).compare;
  const sortFiles = (arr) => { const k = S.sort, m = S.dir === 'desc' ? -1 : 1; return arr.slice().sort((a, b) => { let r = k === 'modified' ? String(a.modified_at || a.created_at).localeCompare(String(b.modified_at || b.created_at)) : k === 'by' ? cmp(a.modified_name || '', b.modified_name || '') : k === 'size' ? a.size - b.size : k === 'type' ? cmp(ext(a.name), ext(b.name)) : 0; return (r || cmp(a.name, b.name) * (k === 'name' ? 1 : 1)) * m; }); };
  const sortFolders = (arr) => { const k = S.sort, m = S.dir === 'desc' ? -1 : 1; return arr.slice().sort((a, b) => { let r = k === 'modified' ? String(a.created_at).localeCompare(String(b.created_at)) : k === 'by' ? cmp(a.created_name || '', b.created_name || '') : 0; return (r || cmp(a.name, b.name)) * m; }); };
  const selBox = (k, id) => `<label class="fl-sel" title="Auswählen"><input type="checkbox" data-sel="${k}:${esc(id)}"${S.sel.has(k + ':' + id) ? ' checked' : ''} aria-label="Auswählen" /></label>`;
  const foDl = (f) => `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-fdl="${esc(f.id)}" title="Ordner als ZIP herunterladen" aria-label="Ordner als ZIP herunterladen">${icon('download')}</button>`;
  const shareBadge = (f) => f.shared ? `<span class="fl-shared" title="Öffentlicher Link aktiv">${icon('link')}</span>` : '';
  const fcs = (f) => f.color ? ` style="--fc:${esc(f.color)}"` : '';
  const FCOL = ['#F59E0B', '#0EA5E9', '#14B8A6', '#22C55E', '#EF4444', '#F43F5E', '#8B5CF6', '#64748B', '#1E3A5F'];  // Markenfarben (Amber, Himmelblau) zuerst, dazu abgestimmte Töne
  const folderMeta = (f) => f.files + f.folders === 0 ? 'leer' : [f.folders ? f.folders + ' Ordner' : '', f.files ? f.files + ' Datei' + (f.files === 1 ? '' : 'en') : ''].filter(Boolean).join(' · ');
  const th = (f, cls, w) => { const k = kind(f), e = ext(f.name); return `<span class="fl-th ${cls}"${k === 'image' || k === 'pdf' || (k === 'text' && w >= 320) ? ` data-th="${esc(f.id)}" data-k="${k}" data-w="${w}"` : ''}><span class="fl-ext" style="--c:${tint(e || 'x')}">${esc((e || 'datei').slice(0, 4))}</span></span>`; };
  const dlBtn = (f) => `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-dl="${esc(f.id)}" title="Herunterladen" aria-label="Herunterladen">${icon('download')}</button>`;
  const printable = (f) => ['image', 'pdf', 'text'].includes(kind(f)) && !(kind(f) === 'text' && f.size > 1048576);
  const shBtn = (k, f) => W() ? `<button type="button" class="btn btn-ghost btn-sm cb-ib${f.shared ? ' fl-on' : ''}" data-share="${k}:${esc(f.id)}" title="${f.shared ? 'Freigabe-Link verwalten' : 'Per Link freigeben'}" aria-label="Freigeben">${icon('external')}</button>` : '';
  const prBtn = (f) => printable(f) ? `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-print="${esc(f.id)}" title="Drucken" aria-label="Drucken">${icon('printer')}</button>` : '';
  const edBtn = (f) => W() ? `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-fileedit="${esc(f.id)}" title="Ändern, verschieben, löschen" aria-label="Datei bearbeiten">${icon('edit')}</button>` : '';
  const foEd = (f) => W() ? `<button type="button" class="btn btn-ghost btn-sm cb-ib" data-fedit="${esc(f.id)}" title="Umbenennen oder löschen" aria-label="Ordner bearbeiten">${icon('edit')}</button>` : '';
  const moBtn = (k, f) => `<button type="button" class="btn btn-ghost btn-sm cb-ib fl-more" data-more="${k}:${esc(f.id)}" aria-haspopup="menu" aria-label="Weitere Aktionen für ${esc(f.name)}" title="Weitere Aktionen"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>`;
  function render() {
    const d = Object.assign({}, S.data, { files: sortFiles(S.data.files), folders: sortFolders(S.data.folders) }), u = d.usage, v = S.view;
    $('#fl-sub').textContent = `${u.files} Datei${u.files === 1 ? '' : 'en'} · ${sz(u.bytes)} belegt${u.free != null ? ' · ' + sz(u.free) + ' frei' : ''}`;
    $('#fl-newbtn').style.display = $('#fl-upload').style.display = W() ? '' : 'none';
    document.querySelectorAll('#fl-space [data-space]').forEach(b => { const on = b.dataset.space === S.space; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    const mq = d.mine; $('#fl-space-hint').innerHTML = S.space === 'me' ? 'Nur für dich sichtbar' + (mq ? ` · <span class="fl-quota${mq.bytes >= mq.limit * 0.9 ? ' warn' : ''}"><span class="fl-quota-bar"><span style="width:${Math.min(100, Math.round(mq.bytes / (mq.limit || 1) * 100))}%"></span></span>${sz(mq.bytes)} von ${sz(mq.limit)} belegt</span>` : '') : 'Für alle mit Zugriff auf Dateien';
    const up = S.q ? '' : S.folder ? (d.path.length > 1 ? d.path[d.path.length - 2].id : '') : null;
    $('#fl-crumbs').innerHTML = (up === null ? '' : `<a href="#${esc(up)}" class="fl-back" data-go="${esc(up)}" title="Eine Ebene nach oben">${icon('back')}<span>Zurück</span></a>`) + (S.q ? `<span class="fl-crumb-cur">Suche: „${esc(S.q)}“ · ${d.files.length} Treffer</span>` : `<a href="#${S.space === 'me' ? '@me' : ''}" data-go="">${spaceName()}</a>${d.path.map(c => ` <span aria-hidden="true">›</span> <a href="#${esc(c.id)}" data-go="${esc(c.id)}">${esc(c.name)}</a>`).join('')}`);
    let html = '';
    if (v === 'big' || v === 'grid') {
      const fw = v === 'big' ? 480 : 320;
      html += d.folders.length ? `<div class="fl-grid ${v === 'big' ? 'big' : 'fl-gf'}">${d.folders.map(f => `<div class="fl-card fl-folder${f.color ? ' fl-colored' : ''}${S.sel.has('d:' + f.id) ? ' fl-picked' : ''}"${fcs(f)} data-open="${esc(f.id)}" data-did="${esc(f.id)}" draggable="${W()}" tabindex="0" role="button">${selBox('d', f.id)}<span class="fl-card-th fl-folder-th">${icon('project')}</span><span class="fl-card-b"><strong>${esc(f.name)}</strong><small>${folderMeta(f)}</small></span><span class="fl-card-a">${moBtn('d', f)}</span></div>`).join('')}</div>` : '';
      html += d.files.length ? `<div class="fl-grid ${v}">${d.files.map(f => `<div class="fl-card${S.sel.has('f:' + f.id) ? ' fl-picked' : ''}" data-fid="${esc(f.id)}" draggable="${W()}">${selBox('f', f.id)}<button type="button" class="fl-card-thb" data-prev="${esc(f.id)}" aria-label="${esc(f.name)} ansehen">${th(f, 'fl-card-th', fw)}</button><span class="fl-card-b"><strong>${esc(f.name)}</strong><small>${meta(f)}${S.q && f.folder_path ? ' · ' + esc(f.folder_path) : ''}</small>${f.note ? `<small class="fl-note">${esc(f.note)}</small>` : ''}</span><span class="fl-card-a">${moBtn('f', f)}</span></div>`).join('')}</div>` : '';
    } else if (v === 'list') {
      const fr = d.folders.map(f => `<div class="fl-file fl-frow${S.sel.has('d:' + f.id) ? ' fl-picked' : ''}" data-open="${esc(f.id)}" data-did="${esc(f.id)}" draggable="${W()}" tabindex="0" role="button">${selBox('d', f.id)}<span class="fl-file-main"><span class="fl-folder-ic${f.color ? ' fl-colored' : ''}"${fcs(f)}>${icon('project')}</span><span class="fl-file-t"><strong>${esc(f.name)}${shareBadge(f)}</strong><small>${folderMeta(f)}</small></span></span><div class="fl-file-a">${moBtn('d', f)}</div></div>`).join('');
      const fi = d.files.map(f => `<div class="fl-file${S.sel.has('f:' + f.id) ? ' fl-picked' : ''}" data-fid="${esc(f.id)}" draggable="${W()}">${selBox('f', f.id)}<button type="button" class="fl-file-main" data-prev="${esc(f.id)}">${th(f, 'fl-th-s fl-th-l', 320)}<span class="fl-file-t"><strong>${esc(f.name)}${shareBadge(f)}</strong><small>${meta(f)}${S.q && f.folder_path ? ' · ' + esc(f.folder_path) : ''}</small>${f.note ? `<small class="fl-note">${esc(f.note)}</small>` : ''}</span></button><div class="fl-file-a">${moBtn('f', f)}</div></div>`).join('');
      html += fr || fi ? `<div class="fl-files">${fr}${fi}</div>` : '';
    } else {
      const rows = d.folders.map(f => `<tr class="fl-trf${S.sel.has('d:' + f.id) ? ' fl-picked' : ''}" data-open="${esc(f.id)}" data-did="${esc(f.id)}" draggable="${W()}" tabindex="0"><td class="fl-tc">${selBox('d', f.id)}</td><td><span class="fl-tn"><span class="fl-folder-ic sm${f.color ? ' fl-colored' : ''}"${fcs(f)}>${icon('project')}</span><span><strong>${esc(f.name)}${shareBadge(f)}</strong></span></span></td><td>${folderMeta(f)}</td><td>${esc(formatDate(f.created_at))}</td><td>${esc(f.created_name || '')}</td><td class="fl-ta">${moBtn('d', f)}</td></tr>`).join('') +
        d.files.map(f => `<tr class="${S.sel.has('f:' + f.id) ? 'fl-picked' : ''}" data-fid="${esc(f.id)}" draggable="${W()}"><td class="fl-tc">${selBox('f', f.id)}</td><td><button type="button" class="fl-tn" data-prev="${esc(f.id)}">${th(f, 'fl-th-s', 96)}<span><strong>${esc(f.name)}${shareBadge(f)}</strong>${f.note ? `<small class="fl-note">${esc(f.note)}</small>` : ''}${S.q && f.folder_path ? `<small>${esc(f.folder_path)}</small>` : ''}</span></button></td><td>${sz(f.size)}</td><td>${esc(formatDate(f.modified_at || f.created_at))}</td><td>${esc(f.modified_name || '')}</td><td class="fl-ta">${moBtn('f', f)}</td></tr>`).join('');
      const h = (k, t) => `<th><button type="button" class="fl-sh${S.sort === k ? ' on' : ''}" data-sort="${k}">${t}${S.sort === k ? `<span aria-hidden="true">${S.dir === 'asc' ? '▲' : '▼'}</span>` : ''}</button></th>`;
      html = rows ? `<div class="fl-tablewrap"><table class="fl-table"><thead><tr><th class="fl-tc"><label class="fl-sel" title="Alle auswählen"><input type="checkbox" data-selall aria-label="Alle auswählen" /></label></th>${h('name', 'Name')}${h('size', 'Größe')}${h('modified', 'Geändert')}${h('by', 'Geändert von')}<th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '';
    }
    const empty = !d.folders.length && !d.files.length;
    $('#fl-body').innerHTML = html + (empty ? `<div class="empty-state"><div class="empty-icon">${icon('navfiles')}</div><div class="empty-title">${S.q ? 'Keine Treffer' : 'Hier ist noch nichts'}</div><div class="empty-text">${S.q ? 'Versuche einen anderen Suchbegriff.' : W() ? 'Ziehe Dateien hierher oder tippe oben auf „Hochladen“.' : 'In diesem Ordner liegen keine Dateien.'}</div></div>` : '');
    const have = new Set(d.folders.map(f => 'd:' + f.id).concat(d.files.map(f => 'f:' + f.id))); S.sel.forEach(k => { if (!have.has(k)) S.sel.delete(k); }); updBar();
    applyView();
    document.querySelectorAll('#fl-body [data-th]').forEach(el => io.observe(el));
    if (d.files.some(f => kind(f) === 'pdf')) (window.requestIdleCallback || setTimeout)(() => loadPdf().catch(() => {}));
    if (window.applyIcons) applyIcons();
  }
  const hashFor = () => S.folder || (S.space === 'me' ? '@me' : '');
  const go = (id, space) => { S.sel.clear(); S.q = ''; $('#fl-search').value = ''; S.folder = id || ''; if (space) S.space = space; history.pushState(null, '', '#' + hashFor()); load(); };
  const spaceName = () => S.space === 'me' ? 'Privat' : 'Gemeinsam';
  window.addEventListener('popstate', () => { const h = hashOf(); S.folder = h.folder; if (h.space) S.space = h.space; S.q = ''; load(); });
  $('#fl-space').addEventListener('click', (e) => { const b = e.target.closest('[data-space]'); if (b) go('', b.dataset.space); });

  // Drucken: Datei laden, in einem unsichtbaren Rahmen öffnen und den Druckdialog des Browsers starten
  async function printFile(id) {
    const f = S.data.files.find(x => x.id === id); if (!f) return;
    const k = kind(f); let url = null, fr = null;
    const cleanup = () => setTimeout(() => { if (fr) fr.remove(); if (url) URL.revokeObjectURL(url); }, 120000);
    try {
      const blob = await fetchBlob(f.id, true, f.name, f.size);
      fr = document.createElement('iframe'); fr.className = 'fl-printfr'; fr.setAttribute('aria-hidden', 'true'); fr.title = f.name;
      const css = '@page{margin:12mm}html,body{margin:0;background:#fff;color:#000}';
      if (k === 'pdf') { url = URL.createObjectURL(blob); fr.src = url; }
      else if (k === 'image') { url = URL.createObjectURL(blob); fr.srcdoc = `<!doctype html><meta charset="utf-8"><title>${esc(f.name)}</title><style>${css}img{display:block;max-width:100%;max-height:96vh;margin:0 auto}</style><img src="${url}">`; }
      else fr.srcdoc = `<!doctype html><meta charset="utf-8"><title>${esc(f.name)}</title><style>${css}pre{white-space:pre-wrap;word-break:break-word;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace}</style><pre>${esc(await blob.text())}</pre>`;
      fr.onload = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { if (url) window.open(url, '_blank'); else showToast('Drucken wird von diesem Browser nicht unterstützt.', 'error'); } cleanup(); };
      document.body.appendChild(fr);
    } catch (e) { if (fr) fr.remove(); if (!e.cancelled) showToast(e.message, 'error'); }
  }
  async function download(id) {
    const f = S.data.files.find(x => x.id === id);
    try { const href = URL.createObjectURL(await fetchBlob(id, false, f ? f.name : 'Datei', f ? f.size : 0)); const a = document.createElement('a'); a.href = href; a.download = f ? f.name : 'Datei'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 60000); }
    catch (e) { if (!e.cancelled) showToast(e.message, 'error'); }
  }

  // ── Vorschau: Bilder, PDF (alle Seiten), Text, Audio, Video; mit Blättern ──
  // Kurzlebige Vorschau-Adresse je Datei (wird zwischengespeichert, 20 Minuten gültig)
  const tix = new Map();
  async function viewUrl(id) { const c = tix.get(id); if (c && c.exp > Date.now()) return c.url; const r = await api.post('/api/files/' + encodeURIComponent(id) + '/ticket', {}); tix.set(id, { url: r.url, exp: Date.now() + 15 * 60000 }); return r.url; }
  function preview(id) {
    const list = S.data.files.filter(f => { const k = kind(f); return k !== 'other' && !(k === 'text' && f.size > 1048576); });
    let idx = list.findIndex(f => f.id === id); if (idx < 0) return download(id);
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title" id="pv-t" style="overflow-wrap:anywhere"></div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="fl-prev" id="fl-prev"></div>
      <div class="modal-footer fl-pv-foot"><button class="btn btn-secondary" id="pv-prev" aria-label="Vorherige Datei">‹</button><span class="fl-pv-n" id="pv-n"></span><button class="btn btn-secondary" id="pv-next" aria-label="Nächste Datei">›</button><span style="flex:1"></span><button class="btn btn-secondary" id="pv-pr"><i data-icon="printer"></i> Drucken</button><button class="btn btn-secondary" id="pv-dl">Herunterladen</button><button class="btn btn-primary" data-close>Schließen</button></div>`);
    m.querySelector('.modal').style.maxWidth = '920px';
    let href = null, token = 0, pdfDoc = null, pdfObs = null; const pdfReady = loadPdf(); pdfReady.catch(() => {});
    const box = $('#fl-prev', m), stop = () => { if (href) { URL.revokeObjectURL(href); href = null; } if (pdfObs) { pdfObs.disconnect(); pdfObs = null; } if (pdfDoc) { try { pdfDoc.destroy(); } catch (e) {} pdfDoc = null; } };
    new MutationObserver((_, o) => { if (!document.body.contains(m)) { token++; stop(); document.removeEventListener('keydown', key); o.disconnect(); } }).observe(document.body, { childList: true });
    const show = async (i) => {
      idx = (i + list.length) % list.length; const f = list[idx], k = kind(f), my = ++token; stop();
      $('#pv-t', m).textContent = f.name; $('#pv-n', m).textContent = `${idx + 1} von ${list.length}`;
      $('#pv-prev', m).disabled = $('#pv-next', m).disabled = list.length < 2; $('#pv-pr', m).hidden = !printable(f);
      box.innerHTML = '<div class="empty-inline">Lade …</div>'; box.classList.remove('zoomed');
      try {
        const url = await viewUrl(f.id); if (my !== token) return;
        if (k === 'text') { const r = await fetch(url); if (!r.ok) throw new Error('Fehler ' + r.status); const t = await r.text(); if (my !== token) return; box.innerHTML = `<pre class="fl-pre">${esc(t)}</pre>`; return; }
        if (k === 'image') {
          box.innerHTML = `<img alt="${esc(f.name)}" title="Klicken zum Vergrößern" />`; const img = $('img', box); img.onclick = () => box.classList.toggle('zoomed');
          if (f.size > 1500000) { // Große Bilder: erst die kleine Vorschau, dann im Hintergrund das Original
            try { const r = await fetch(`/api/files/${encodeURIComponent(f.id)}/thumb?w=1400`, { headers: { ...getAuthHeader() } }); if (r.ok && my === token) { href = URL.createObjectURL(await r.blob()); img.src = href; } } catch (e) {}
            const full = new Image(); full.onload = () => { if (my === token) img.src = url; }; full.src = url;
          } else img.src = url;
        }
        else if (k === 'audio') box.innerHTML = `<audio controls preload="metadata" src="${url}"></audio>`;
        else if (k === 'video') box.innerHTML = `<video controls playsinline preload="metadata" src="${url}"></video>`;
        else {
          try {
            // Sofort die schon vorhandene Mini-Vorschau der ersten Seite zeigen, während die Bibliothek und die Datei nachladen
            for (const w of [480, 320, 96]) { const c = thumbCache.get(f.id + ':' + w); const u = c ? await c.catch(() => null) : null; if (typeof u === 'string' && my === token) { box.innerHTML = `<div class="fl-pages"><img class="fl-pdfph" src="${u}" alt="" /></div>`; break; } }
            const lib = await pdfReady, doc = await lib.getDocument({ url: new URL(url, location.href).href, rangeChunkSize: 131072, disableAutoFetch: true }).promise; if (my !== token) { doc.destroy(); return; }
            pdfDoc = doc;
            const n = Math.min(doc.numPages, 200), cw = Math.max(280, box.clientWidth - 24), dpr = Math.min(1.5, window.devicePixelRatio || 1);
            const first = await doc.getPage(1); if (my !== token) return; const v1 = first.getViewport({ scale: 1 }), hh = Math.round(cw * v1.height / v1.width);
            box.innerHTML = '<div class="fl-pages"></div>'; const pages = $('.fl-pages', box);
            $('#pv-n', m).textContent = `${idx + 1} von ${list.length} · ${doc.numPages} Seite${doc.numPages === 1 ? '' : 'n'}`;
            const draw = async (cv, p) => {
              if (cv.dataset.done || my !== token) return; cv.dataset.done = '1';
              try {
                const pg = p === 1 ? first : await doc.getPage(p); if (my !== token) return;
                const v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: cw / v0.width * dpr });
                cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); cv.style.width = cw + 'px'; cv.style.height = Math.round(vp.height / dpr) + 'px';
                await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, background: '#ffffff' }).promise;
              } catch (e) {}
            };
            const ob = new IntersectionObserver((es) => es.forEach(en => { if (en.isIntersecting) { ob.unobserve(en.target); draw(en.target, +en.target.dataset.p); } }), { rootMargin: '700px 0px' });
            pdfObs = ob;
            for (let p = 1; p <= n; p++) { const cv = document.createElement('canvas'); cv.dataset.p = p; cv.width = 2; cv.height = 2; cv.style.width = cw + 'px'; cv.style.height = hh + 'px'; cv.style.background = '#fff'; pages.appendChild(cv); if (p === 1) draw(cv, 1); else ob.observe(cv); }
            if (doc.numPages > n) pages.insertAdjacentHTML('beforeend', `<div class="empty-inline">Es werden die ersten ${n} Seiten gezeigt. Den Rest siehst du nach dem Herunterladen.</div>`);
          } catch (e) { if (my !== token) return; box.innerHTML = `<iframe src="${url}" title="${esc(f.name)}"></iframe>`; }
        }
        // Nachbardateien schon vorbereiten, damit Blättern schnell geht
        [list[(idx + 1) % list.length], list[(idx - 1 + list.length) % list.length]].forEach(x => { if (x && x.id !== f.id) viewUrl(x.id).catch(() => {}); });
      } catch (e) { if (my === token) box.innerHTML = `<div class="empty-inline">${esc(e.cancelled ? 'Laden abgebrochen.' : e.message)}</div>`; }
    };
    const key = (e) => { if (!document.body.contains(m)) return; if (e.key === 'ArrowLeft') show(idx - 1); else if (e.key === 'ArrowRight') show(idx + 1); };
    document.addEventListener('keydown', key);
    $('#pv-prev', m).addEventListener('click', () => show(idx - 1)); $('#pv-next', m).addEventListener('click', () => show(idx + 1));
    $('#pv-dl', m).addEventListener('click', () => download(list[idx].id));
    $('#pv-pr', m).addEventListener('click', () => printFile(list[idx].id));
    if (window.applyIcons) applyIcons();
    show(idx);
  }

  // ── Hochladen ──
  function uploadFiles(arr, folderId, silent) {
    arr = [...arr]; if (!W() || !arr.length) return Promise.resolve(false);
    return new Promise((resolve) => {
    const big = arr.find(f => f.size > 500 * 1024 * 1024); if (big) { showToast(`„${big.name}“ ist größer als 500 MB.`, 'error'); return resolve(false); }
    const target = folderId === undefined ? (S.q ? '' : S.folder) : folderId, total = arr.reduce((n, f) => n + f.size, 0) || 1;
    const fd = new FormData(); fd.append('folder_id', target); fd.append('space', S.space); arr.forEach(f => fd.append('files', f, f.name));
    const xhr = new XMLHttpRequest(); xhr.open('POST', '/api/files/upload');
    Object.entries(getAuthHeader()).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    const tr = transfer(arr.length === 1 ? arr[0].name : arr.length + ' Dateien hochladen', total, () => xhr.abort());
    const which = (loaded) => { let acc = 0; for (let i = 0; i < arr.length; i++) { acc += arr[i].size; if (loaded < acc) return i + 1; } return arr.length; };
    tr.update(0, arr.length > 1 ? `Datei 1 von ${arr.length}` : '');
    xhr.upload.onprogress = (e) => { if (!e.lengthComputable) return; const l = e.loaded * total / e.total; tr.update(l, arr.length > 1 ? `Datei ${which(l)} von ${arr.length}` : '', e.loaded >= e.total ? 'Wird gespeichert …' : ''); };
    xhr.onload = () => { tr.done(); let j = {}; try { j = JSON.parse(xhr.responseText); } catch (e) {} if (xhr.status >= 200 && xhr.status < 300) { if (!silent) { showToast(arr.length === 1 ? 'Hochgeladen' : arr.length + ' Dateien hochgeladen', 'success'); load(); } resolve(true); } else { showToast(j.error || `Upload fehlgeschlagen (${xhr.status})`, 'error'); resolve(false); } };
    xhr.onerror = () => { tr.done(); showToast('Keine Verbindung zum Server.', 'error'); resolve(false); };
    xhr.onabort = () => { tr.done(); showToast('Upload abgebrochen', 'info'); resolve(false); };
    xhr.send(fd);
    });
  }

  // Ordner hochladen: Struktur anlegen (vorhandene Ordner werden wiederverwendet), dann je Ordner die Dateien senden
  async function uploadTree(items, baseFolder) {
    if (!W() || !items.length) return;
    const base = baseFolder === undefined ? (S.q ? '' : S.folder) : baseFolder, ids = new Map([['', base]]);
    const ensure = async (parts) => {
      let key = '', parent = base;
      for (const nm of parts) {
        key += '/' + nm;
        if (!ids.has(key)) {
          let id = null;
          try { id = (await api.post('/api/files/folders', { name: nm, parent_id: parent || undefined, space: S.space })).id; }
          catch (e) { const d = await api.get('/api/files?folder=' + encodeURIComponent(parent || '') + '&space=' + S.space); const f = (d.folders || []).find(x => x.name.toLowerCase() === nm.toLowerCase()); if (!f) throw e; id = f.id; }
          ids.set(key, id);
        }
        parent = ids.get(key);
      }
      return parent;
    };
    const groups = new Map();
    items.forEach(it => { const k = it.path.join('/'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it.file); });
    let n = 0, ok = true;
    try {
      for (const [k, files] of groups) {
        const fid = await ensure(k ? k.split('/') : []);
        for (let i = 0; i < files.length && ok; i += 20) { ok = await uploadFiles(files.slice(i, i + 20), fid, true); if (ok) n += Math.min(20, files.length - i); }
        if (!ok) break;
      }
    } catch (e) { showToast(e.message, 'error'); ok = false; }
    if (n) showToast(n === 1 ? 'Hochgeladen' : n + ' Dateien hochgeladen', ok ? 'success' : 'info');
    load();
  }
  // Ordner aus einem Drop lesen (Einträge müssen sofort erfasst werden)
  function readEntries(dt) {
    const roots = [...(dt.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if (!roots.some(r => r.isDirectory)) return null;
    const out = [];
    const walk = (en, path) => new Promise((res) => {
      if (en.isFile) return en.file(f => { out.push({ file: f, path }); res(); }, () => res());
      const rd = en.createReader(), all = [];
      const more = () => rd.readEntries(async (b) => { if (!b.length) { for (const c of all) await walk(c, [...path, en.name]); return res(); } all.push(...b); more(); }, () => res());
      more();
    });
    return Promise.all(roots.map(r => walk(r, []))).then(() => out.filter(o => !/^\.(DS_Store)$|^Thumbs\.db$/i.test(o.file.name)));
  }

  // ── Fenster ──
  async function shareBox(host, kind, id) {
    host.innerHTML = '<div class="form-label">Öffentlicher Link</div><div class="fl-share-b"><small>Lade …</small></div>';
    const box = host.querySelector('.fl-share-b');
    const draw = async () => {
      let list = []; try { list = await api.get('/api/files/shares?id=' + encodeURIComponent(id)); } catch (e) {}
      const url = (t) => location.origin + '/s/' + t;
      const l = list[0], sel = (v) => `<option value="${v}">${v ? v + ' Tage' : 'Unbegrenzt'}</option>`;
      box.innerHTML = l ? `<div class="fl-share-r"><input class="form-input" readonly value="${esc(url(l.token))}" aria-label="Link" /><button type="button" class="btn btn-secondary btn-sm" data-sc="${esc(l.token)}">Kopieren</button><button type="button" class="btn btn-ghost btn-sm" data-sx="${esc(l.token)}">Beenden</button></div>
        <div class="fl-share-n"><small class="fl-share-i" style="flex:1">${l.expires_at ? 'Gültig bis ' + esc(formatDate(l.expires_at)) + ' – danach wird er automatisch entfernt' : 'Läuft nicht ab'} · ${l.downloads} Download${l.downloads === 1 ? '' : 's'}</small><select class="form-select" data-sd aria-label="Gültigkeit ändern" style="flex:none;width:auto"><option value="">Gültigkeit ändern …</option>${sel(7)}${sel(30)}${sel(0)}</select></div>`
        : `<div class="fl-share-n"><select class="form-select" data-sd aria-label="Gültigkeit">${sel(7)}${sel(30)}${sel(0)}</select><button type="button" class="btn btn-secondary btn-sm" data-sn>Link erstellen</button></div><small class="fl-share-i">Jeder mit dem Link kann ${kind === 'folder' ? 'alle Dateien in diesem Ordner' : 'die Datei'} ohne Anmeldung herunterladen.</small>`;
    };
    box.addEventListener('click', async (e) => {
      const c = e.target.closest('[data-sc]'), x = e.target.closest('[data-sx]'), n = e.target.closest('[data-sn]');
      try {
        if (c) { const v = location.origin + '/s/' + c.dataset.sc; try { await navigator.clipboard.writeText(v); showToast('Link kopiert', 'success'); } catch (er) { const i = c.parentNode.querySelector('input'); i.select(); document.execCommand('copy'); showToast('Link kopiert', 'success'); } }
        else if (x) { await api.del('/api/files/shares/' + x.dataset.sx); showToast('Link beendet', 'success'); draw(); load(); }
        else if (n) { await api.post('/api/files/shares', { kind, id, days: +box.querySelector('[data-sd]').value }); draw(); load(); }
      } catch (er) { showToast(er.message, 'error'); }
    });
    box.addEventListener('change', async (e) => { const d = e.target.closest('[data-sd]'); if (!d || d.value === '' || !box.querySelector('[data-sc]')) return; try { await api.post('/api/files/shares', { kind, id, days: +d.value }); showToast('Gültigkeit geändert', 'success'); draw(); } catch (er) { showToast(er.message, 'error'); } });
    draw();
  }
  function shareModal(kind, id) {
    const f = (kind === 'folder' ? S.data.folders : S.data.files).find(x => x.id === id); if (!f) return;
    const { m } = overlayModal(`<div class="modal-header"><div class="modal-title" style="overflow-wrap:anywhere">„${esc(f.name)}“ freigeben</div><button class="modal-close" data-close aria-label="Schließen">×</button></div><div id="sh-box"></div><div class="modal-footer"><button class="btn btn-secondary" data-close>Fertig</button></div>`);
    m.querySelector('.modal').classList.add('cb-modal'); m.querySelector('.modal').style.maxWidth = '480px'; shareBox($('#sh-box', m), kind, id);
    new MutationObserver((_, o) => { if (!document.body.contains(m)) { o.disconnect(); load(); } }).observe(document.body, { childList: true });
  }
  function folderModal(f) {
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${f ? 'Ordner ändern' : 'Neuer Ordner'}</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="form-group"><label class="form-label" for="fo-n">Name</label><input class="form-input" id="fo-n" value="${esc(f ? f.name : '')}" maxlength="60" autocomplete="off" placeholder="z. B. Presets Mischpult" /></div>
      <div class="form-group"><label class="form-label">Farbe</label><div class="fl-colors" id="fo-c" role="radiogroup" aria-label="Ordnerfarbe"><button type="button" class="fl-sw fl-sw-none" data-c="" role="radio" aria-label="Standard (Systemfarbe)" title="Standard"></button>${FCOL.map(c => `<button type="button" class="fl-sw" data-c="${c}" role="radio" aria-label="${c}" style="--c:${c}"></button>`).join('')}<label class="fl-sw fl-sw-own" title="Eigene Farbe"><input type="color" id="fo-cc" value="${f && f.color ? f.color : '#0090ff'}" aria-label="Eigene Farbe" /></label></div></div>
      <div class="modal-footer">${f ? '<button class="btn btn-ghost" id="fo-del" style="margin-right:auto">Löschen</button>' : ''}<button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="fo-ok">Speichern</button></div>`);
    m.querySelector('.modal').classList.add('cb-modal'); m.querySelector('.modal').style.maxWidth = '420px'; setTimeout(() => $('#fo-n', m).focus(), 60);
    let color = f && f.color ? f.color : '';
    const paintSw = () => m.querySelectorAll('#fo-c .fl-sw[data-c]').forEach(b => { const on = b.dataset.c.toLowerCase() === color.toLowerCase(); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }), ownOn = () => { const o = $('#fo-c .fl-sw-own', m); o.classList.toggle('on', !!color && !FCOL.map(c => c.toLowerCase()).includes(color.toLowerCase())); };
    $('#fo-c', m).addEventListener('click', e => { const b = e.target.closest('.fl-sw[data-c]'); if (b) { color = b.dataset.c; paintSw(); ownOn(); } });
    $('#fo-cc', m).addEventListener('input', e => { color = e.target.value; paintSw(); ownOn(); }); paintSw(); ownOn();
    const save = async () => { try { const name = $('#fo-n', m).value; if (f) await api.put('/api/files/folders/' + f.id, { name, color }); else await api.post('/api/files/folders', { name, color, parent_id: S.folder || null, space: S.space }); close(); load(); } catch (e) { showToast(e.message, 'error'); } };
    $('#fo-ok', m).addEventListener('click', save); $('#fo-n', m).addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
    const del = $('#fo-del', m); if (del) del.addEventListener('click', async () => { try { await api.del('/api/files/folders/' + f.id); close(); showToast('Ordner gelöscht', 'success'); load(); } catch (e) { showToast(e.message, 'error'); } });
  }
  function fileModal(f) {
    const sp = (x) => x === 'me' ? 'Privat' : 'Gemeinsam', rootSel = f.folder_id ? '' : S.space;
    const opts = [`<option value=""${rootSel === 'team' ? ' selected' : ''}>Gemeinsam (Hauptebene)</option>`, `<option value="@me"${rootSel === 'me' ? ' selected' : ''}>Privat (Hauptebene)</option>`].concat(S.data.all_folders.map(x => `<option value="${esc(x.id)}"${x.id === f.folder_id ? ' selected' : ''}>${sp(x.space)} › ${esc(x.path)}</option>`)).join('');
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Datei ändern</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="form-group"><label class="form-label" for="fi-n">Name</label><input class="form-input" id="fi-n" value="${esc(f.name)}" maxlength="160" autocomplete="off" /></div>
      <div class="form-group"><label class="form-label" for="fi-f">Ordner</label><select class="form-select" id="fi-f">${opts}</select></div>
      <div class="form-group"><label class="form-label" for="fi-t">Notiz (optional)</label><input class="form-input" id="fi-t" value="${esc(f.note || '')}" maxlength="300" autocomplete="off" placeholder="z. B. Stand Herbst, Mischpult Studio" /></div>
      <div class="modal-footer"><button class="btn btn-ghost" id="fi-del" style="margin-right:auto">Löschen</button><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="fi-ok">Speichern</button></div>`);
    m.querySelector('.modal').classList.add('cb-modal'); m.querySelector('.modal').style.maxWidth = '460px';
    $('#fi-ok', m).addEventListener('click', async () => { try { await api.put('/api/files/' + f.id, { name: $('#fi-n', m).value, folder_id: $('#fi-f', m).value, note: $('#fi-t', m).value }); close(); load(); } catch (e) { showToast(e.message, 'error'); } });
    $('#fi-del', m).addEventListener('click', async () => {
      if (!await confirmDialog(`„${f.name}“ in den Papierkorb legen? Dort bleibt sie 30 Tage und lässt sich wiederherstellen.`, 'In den Papierkorb')) return;
      try { await api.del('/api/files/' + f.id); close(); showToast('In den Papierkorb gelegt', 'success'); load(); } catch (e) { showToast(e.message, 'error'); }
    });
  }
  const confirmDialog = (text, yes) => new Promise(res => {
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Sicher?</div></div><p>${esc(text)}</p><div class="modal-footer"><button class="btn btn-secondary" data-no>Abbrechen</button><button class="btn btn-danger" data-yes>${esc(yes || 'Löschen')}</button></div>`);
    m.querySelector('.modal').style.maxWidth = '400px'; m.style.zIndex = 1300;
    m.querySelector('[data-no]').addEventListener('click', () => { close(); res(false); }); m.querySelector('[data-yes]').addEventListener('click', () => { close(); res(true); });
  });

  // ── Auswahl: mehrere Dateien/Ordner herunterladen oder freigeben ──
  const selIds = () => { const a = [...S.sel]; return { files: a.filter(k => k[0] === 'f').map(k => k.slice(2)), folders: a.filter(k => k[0] === 'd').map(k => k.slice(2)) }; };
  function updBar() {
    const n = S.sel.size, bar = $('#fl-selbar'); bar.hidden = !n;
    if (n) $('#fl-selcount').textContent = n === 1 ? '1 ausgewählt' : n + ' ausgewählt';
    $('#fl-selshare').style.display = $('#fl-selmove').style.display = $('#fl-selcopy').style.display = W() ? '' : 'none';
    const pb = $('#fl-clip'); if (pb) paintClip();
    const all = S.data ? S.data.folders.length + S.data.files.length : 0, ca = $('[data-selall]');
    if (ca) { ca.checked = !!all && n >= all; ca.indeterminate = n > 0 && n < all; }
  }
  async function zipDownload(files, folders) {
    try { const r = await api.post('/api/files/zip', { files, folders }); const a = document.createElement('a'); a.href = '/dl/' + r.ticket; a.download = r.name; document.body.appendChild(a); a.click(); a.remove(); showToast(`Download startet: ${r.name} (${sz(r.size)})`, 'success'); }
    catch (e) { showToast(e.message, 'error'); }
  }
  function shareMany() {
    const { files, folders } = selIds(), nameOf = (k, id) => ((k === 'f' ? S.data.files : S.data.folders).find(x => x.id === id) || {}).name || '?';
    const items = folders.map(id => ['folder', id, nameOf('d', id)]).concat(files.map(id => ['file', id, nameOf('f', id)]));
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${items.length} Links erstellen</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <p class="fl-share-i" style="margin:0 0 10px">Jeder Eintrag bekommt einen eigenen Link. Wer einen Link hat, kann ohne Anmeldung herunterladen. Bereits geteilte Einträge behalten ihren Link, nur die Gültigkeit wird angepasst.</p>
      <div class="fl-share-n"><select class="form-select" id="sm-d" aria-label="Gültigkeit"><option value="7">7 Tage</option><option value="30">30 Tage</option><option value="0">Unbegrenzt</option></select><button type="button" class="btn btn-primary" id="sm-go">Links erstellen</button></div>
      <div id="sm-out" class="fl-share-b" style="margin-top:12px"></div><div class="modal-footer"><button class="btn btn-secondary" data-close>Schließen</button></div>`);
    m.querySelector('.modal').classList.add('cb-modal'); m.querySelector('.modal').style.maxWidth = '560px';
    $('#sm-go', m).addEventListener('click', async () => {
      const days = +$('#sm-d', m).value, out = []; $('#sm-go', m).disabled = true;
      try { for (const [kind, id, name] of items) { const r = await api.post('/api/files/shares', { kind, id, days }); out.push([name, location.origin + '/s/' + r.token]); } }
      catch (e) { showToast(e.message, 'error'); }
      $('#sm-go', m).disabled = false; if (!out.length) return;
      $('#sm-out', m).innerHTML = out.map(([n, u]) => `<div><small class="fl-share-i">${esc(n)}</small><div class="fl-share-r"><input class="form-input" readonly value="${esc(u)}" aria-label="Link" /><button type="button" class="btn btn-secondary btn-sm" data-cp="${esc(u)}">Kopieren</button></div></div>`).join('') + `<button type="button" class="btn btn-secondary btn-sm" id="sm-all" style="align-self:flex-start">Alle Links kopieren</button>`;
      load(); showToast(out.length + ' Link' + (out.length === 1 ? '' : 's') + ' bereit', 'success');
      $('#sm-out', m).onclick = async (e) => { const c = e.target.closest('[data-cp]'), al = e.target.closest('#sm-all'); const txt = c ? c.dataset.cp : al ? out.map(([n, u]) => n + ': ' + u).join('\n') : null; if (txt === null) return; try { await navigator.clipboard.writeText(txt); showToast('Kopiert', 'success'); } catch (er) { showToast('Kopieren nicht möglich – bitte den Link markieren.', 'error'); } };
    });
  }
  document.addEventListener('change', (e) => {
    const c = e.target.closest('[data-sel]'), a = e.target.closest('[data-selall]');
    if (c) { const on = c.checked; on ? S.sel.add(c.dataset.sel) : S.sel.delete(c.dataset.sel); const row = c.closest('.fl-card, .fl-file, tr'); if (row) row.classList.toggle('fl-picked', on); updBar(); }
    else if (a) { document.querySelectorAll('#fl-body [data-sel]').forEach(x => { x.checked = a.checked; a.checked ? S.sel.add(x.dataset.sel) : S.sel.delete(x.dataset.sel); const row = x.closest('.fl-card, .fl-file, tr'); if (row) row.classList.toggle('fl-picked', a.checked); }); updBar(); }
  });
  $('#fl-selbar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const { files, folders } = selIds();
    if (b.id === 'fl-seldl') { if (files.length === 1 && !folders.length) download(files[0]); else zipDownload(files, folders); }
    else if (b.id === 'fl-selshare') shareMany();
    else if (b.id === 'fl-selmove' || b.id === 'fl-selcopy') pickTarget(b.id === 'fl-selcopy' ? 'copy' : 'move');
    else if (b.id === 'fl-selclear') { S.sel.clear(); render(); }
    else if (b.id === 'fl-selall') { S.data.folders.forEach(f => S.sel.add('d:' + f.id)); S.data.files.forEach(f => S.sel.add('f:' + f.id)); render(); }
  });

  // ── Kopieren und Verschieben (Zielordner wählen oder per Ziehen) ──
  async function transfer(mode, files, folders, target) {
    try {
      const r = await api.post('/api/files/transfer', { mode, files, folders, target });
      const n = r.files + r.folders; S.sel.clear();
      showToast(n ? (mode === 'copy' ? 'Kopiert' : 'Verschoben') + ': ' + [r.folders ? r.folders + ' Ordner' : '', r.files ? r.files + ' Datei' + (r.files === 1 ? '' : 'en') : ''].filter(Boolean).join(' und ') : 'Liegt schon dort', n ? 'success' : 'info');
      load();
    } catch (e) { showToast(e.message, 'error'); load(); }
  }
  // Ordner-Browser zum Verschieben/Kopieren: durch die Ordnerstruktur klicken, „Hierher“ bestätigen, bei Bedarf neuen Ordner anlegen
  function pickTarget(mode, items) {
    const { files, folders } = items || selIds(), verb = mode === 'copy' ? 'kopieren' : 'verschieben', n = files.length + folders.length;
    const AF = () => S.data.all_folders, bad = new Set();
    folders.forEach(id => { const f = AF().find(x => x.id === id); if (!f) return; bad.add(id); AF().forEach(x => { if (x.space === f.space && x.path.startsWith(f.path + ' › ')) bad.add(x.id); }); });
    const start = S.q ? { space: S.space, id: '' } : { space: S.space, id: S.folder || '' };
    const st = { space: start.space, id: start.id };
    const kids = (space, id) => AF().filter(x => x.space === space && (x.parent_id || '') === id).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const trail = () => { const t = []; let x = AF().find(f => f.id === st.id); while (x) { t.unshift(x); x = AF().find(f => f.id === x.parent_id); } return t; };
    const val = () => st.id || (st.space === 'me' ? '@me' : '');
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${n === 1 ? 'Eintrag' : n + ' Einträge'} ${verb} nach …</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="segmented fl-pk-sp" role="group" aria-label="Bereich"><button type="button" class="segmented-item" data-sp="team">Gemeinsam</button><button type="button" class="segmented-item" data-sp="me">Privat</button></div>
      <nav class="fl-pk-cr" id="pk-cr" aria-label="Pfad"></nav>
      <div class="fl-pk-list" id="pk-list" role="list"></div>
      <div class="modal-footer fl-pk-ft"><button type="button" class="btn btn-ghost" id="pk-new" style="margin-right:auto">Neuer Ordner</button><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="pk-ok"></button></div>`);
    const modal = m.querySelector('.modal'); modal.classList.add('cb-modal'); modal.style.maxWidth = '480px';
    const here = () => { const t = trail(); return t.length ? t[t.length - 1].name : st.space === 'me' ? 'Privat' : 'Gemeinsam'; };
    function paint() {
      m.querySelectorAll('[data-sp]').forEach(b => { const on = b.dataset.sp === st.space; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
      const t = trail();
      $('#pk-cr', m).innerHTML = [`<button type="button" data-cd="" class="${t.length ? '' : 'cur'}">${st.space === 'me' ? 'Privat' : 'Gemeinsam'}</button>`].concat(t.map((c, i) => `<span aria-hidden="true">›</span><button type="button" data-cd="${esc(c.id)}" class="${i === t.length - 1 ? 'cur' : ''}">${esc(c.name)}</button>`)).join('');
      const k = kids(st.space, st.id);
      $('#pk-list', m).innerHTML = k.length ? k.map(f => { const off = bad.has(f.id), sub = kids(st.space, f.id).length; return `<button type="button" role="listitem" class="fl-pk-row${off ? ' off' : ''}" data-cd="${esc(f.id)}"${off ? ' disabled title="Dieser Ordner wird gerade selbst bewegt"' : ''}><span class="fl-pk-ic">${icon('project')}</span><span class="fl-pk-n">${esc(f.name)}</span>${sub ? `<small>${sub} Ordner</small>` : ''}<span class="fl-pk-go" aria-hidden="true">${icon('chevron')}</span></button>`; }).join('') : `<div class="fl-pk-empty">Keine Unterordner hier.<br>Mit „Neuer Ordner“ legst du einen an.</div>`;
      const ok = $('#pk-ok', m); ok.textContent = `Hierher ${verb}`; ok.title = `${n === 1 ? 'Eintrag' : n + ' Einträge'} nach „${here()}“ ${verb}`;
      const el = $('#pk-list', m); if (el.scrollTop) el.scrollTop = 0;
    }
    m.addEventListener('click', (e) => {
      const sp = e.target.closest('[data-sp]'); if (sp) { st.space = sp.dataset.sp; st.id = ''; paint(); return; }
      const cd = e.target.closest('[data-cd]'); if (cd && !cd.disabled) { st.id = cd.dataset.cd; paint(); }
    });
    $('#pk-new', m).addEventListener('click', () => {
      if (m.querySelector('.fl-pk-newrow')) return;
      const row = document.createElement('div'); row.className = 'fl-pk-newrow';
      row.innerHTML = `<span class="fl-pk-ic">${icon('project')}</span><input class="form-input" maxlength="60" placeholder="Name des neuen Ordners" aria-label="Name des neuen Ordners" autocomplete="off" /><button type="button" class="btn btn-primary btn-sm">Anlegen</button>`;
      const list = $('#pk-list', m); list.prepend(row); const inp = row.querySelector('input'); inp.focus();
      if (window.applyIcons) applyIcons();
      const make = async () => {
        const name = inp.value.trim(); if (!name) { inp.focus(); return; }
        try {
          const r = await api.post('/api/files/folders', { name, parent_id: st.id || null, space: st.space });
          const par = AF().find(x => x.id === st.id);
          AF().push({ id: r.id, parent_id: st.id || null, name, space: st.space, path: (par ? par.path + ' › ' : '') + name });
          st.id = r.id; paint(); showToast('Ordner angelegt', 'success', 1800);
        } catch (er) { showToast(er.message, 'error'); }
      };
      row.querySelector('button').addEventListener('click', make); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); make(); } else if (e.key === 'Escape') { e.stopPropagation(); row.remove(); } });
    });
    $('#pk-ok', m).addEventListener('click', () => { close(); transfer(mode, files, folders, val()); });
    paint(); if (window.applyIcons) applyIcons();
  }

  // ── Zwischenablage: Strg+X / Strg+C merken die Auswahl, Strg+V fügt im geöffneten Ordner ein ──
  function paintClip() {
    const el = $('#fl-clip'); if (!el) return; const c = S.clip;
    if (!c) { el.hidden = true; return; }
    const n = c.files.length + c.folders.length;
    el.hidden = false;
    el.innerHTML = `<span><strong>${n === 1 ? '1 Eintrag' : n + ' Einträge'}</strong> zum ${c.mode === 'cut' ? 'Verschieben' : 'Kopieren'} bereit. Öffne den Zielordner und füge ein.</span><button type="button" class="btn btn-primary btn-sm" data-clip="paste">Hier einfügen</button><button type="button" class="btn btn-ghost btn-sm" data-clip="drop" aria-label="Zwischenablage leeren">Verwerfen</button>`;
  }
  function clipSet(mode) {
    const x = selIds(); if (!W() || !(x.files.length + x.folders.length)) return false;
    S.clip = { mode, files: x.files, folders: x.folders }; paintClip();
    showToast(`${x.files.length + x.folders.length} ${mode === 'cut' ? 'ausgeschnitten' : 'kopiert'}. Zielordner öffnen und Strg+V drücken.`, 'info', 2600); return true;
  }
  async function clipPaste() {
    const c = S.clip; if (!c || !W()) return;
    const tgt = S.folder || (S.space === 'me' ? '@me' : '');
    S.clip = c.mode === 'cut' ? null : c; paintClip();
    await transfer(c.mode === 'cut' ? 'move' : 'copy', c.files, c.folders, tgt);
  }
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector('.modal-overlay')) return;
    const tag = (e.target.tagName || '').toLowerCase(); if ((tag === 'input' && !/^(checkbox|radio|button)$/.test(e.target.type)) || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    const k = e.key.toLowerCase();
    if (k === 'a' && S.data) { e.preventDefault(); S.data.folders.forEach(f => S.sel.add('d:' + f.id)); S.data.files.forEach(f => S.sel.add('f:' + f.id)); render(); }
    else if ((k === 'x' || k === 'c') && S.sel.size) { if (window.getSelection && String(window.getSelection())) return; if (clipSet(k === 'x' ? 'cut' : 'copy')) e.preventDefault(); }
    else if (k === 'v' && S.clip) { e.preventDefault(); clipPaste(); }
  });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-clip]'); if (!b) return; if (b.dataset.clip === 'paste') clipPaste(); else { S.clip = null; paintClip(); } });

  // ── Aktionsmenü je Zeile (Drei-Punkte-Knopf oder Rechtsklick) ──
  let menuEl = null;
  const menuOff = () => { if (menuEl) { menuEl.remove(); menuEl = null; } };
  function openMenu(key, x, y, anchor) {
    menuOff(); const k = key[0], id = key.slice(2), isF = k === 'f';
    const item = isF ? S.data.files.find(f => f.id === id) : S.data.folders.find(f => f.id === id); if (!item) return;
    const many = S.sel.has(key) && S.sel.size > 1, items = () => many ? selIds() : (isF ? { files: [id], folders: [] } : { files: [], folders: [id] });
    const w = W(), ent = [];
    if (many) { ent.push(['title', `${S.sel.size} ausgewählt`]); }
    else if (isF) ent.push(['Ansehen', () => preview(id)]); else ent.push(['Öffnen', () => go(id)]);
    ent.push([many ? 'Herunterladen (ZIP)' : isF ? 'Herunterladen' : 'Als ZIP herunterladen', () => many ? (() => { const s = selIds(); zipDownload(s.files, s.folders); })() : isF ? download(id) : zipDownload([], [id])]);
    if (w) { ent.push(['sep']); ent.push(['Verschieben nach …', () => pickTarget('move', items())]); ent.push(['Kopieren nach …', () => pickTarget('copy', items())]); }
    if (w && !many) { ent.push(['sep']); ent.push([isF ? 'Umbenennen und Details' : 'Umbenennen und Details', () => isF ? fileModal(item) : folderModal(item)]); ent.push([item.shared ? 'Freigabe-Link verwalten' : 'Per Link freigeben', () => shareModal(isF ? 'file' : 'folder', id)]); }
    if (w && many) { ent.push(['sep']); ent.push(['Per Link freigeben', () => shareMany()]); }
    if (!many && isF && printable(item)) ent.push(['Drucken', () => printFile(id)]);
    if (w && !many) { ent.push(['sep']); ent.push([isF ? 'In den Papierkorb' : 'Löschen', () => isF ? delFile(item) : delFolder(item), 'danger']); }
    menuEl = document.createElement('div'); menuEl.className = 'fl-menu'; menuEl.setAttribute('role', 'menu');
    menuEl.innerHTML = ent.map((e, i) => e[0] === 'sep' ? '<hr>' : e[0] === 'title' ? `<div class="fl-menu-t">${esc(e[1])}</div>` : `<button type="button" role="menuitem" data-mi="${i}" class="${e[2] || ''}">${esc(e[0])}</button>`).join('');
    document.body.appendChild(menuEl);
    const r = menuEl.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    let left = anchor ? anchor.right - r.width : x, top = anchor ? anchor.bottom + 4 : y;
    if (left + r.width > vw - 8) left = vw - r.width - 8; if (left < 8) left = 8; if (top + r.height > vh - 8) top = Math.max(8, (anchor ? anchor.top - r.height - 4 : vh - r.height - 8));
    menuEl.style.left = left + 'px'; menuEl.style.top = top + 'px';
    menuEl.addEventListener('click', (e) => { const b = e.target.closest('[data-mi]'); if (!b) return; const act = ent[+b.dataset.mi][1]; menuOff(); act(); });
    const f = menuEl.querySelector('button'); if (f) f.focus();
  }
  async function delFile(f) { if (!await confirmDialog(`„${f.name}“ in den Papierkorb legen? Dort bleibt sie 30 Tage und lässt sich wiederherstellen.`, 'In den Papierkorb')) return; try { await api.del('/api/files/' + f.id); showToast('In den Papierkorb gelegt', 'success'); load(); } catch (e) { showToast(e.message, 'error'); } }
  async function delFolder(f) { if (!await confirmDialog(`Ordner „${f.name}“ löschen? Das geht nur, wenn er leer ist.`, 'Löschen')) return; try { await api.del('/api/files/folders/' + f.id); showToast('Ordner gelöscht', 'success'); load(); } catch (e) { showToast(e.message, 'error'); } }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-more]'); if (b) { e.preventDefault(); e.stopPropagation(); const was = menuEl && menuEl.dataset.for === b.dataset.more; menuOff(); if (!was) { openMenu(b.dataset.more, 0, 0, b.getBoundingClientRect()); if (menuEl) menuEl.dataset.for = b.dataset.more; } return; } if (menuEl && !e.target.closest('.fl-menu')) menuOff(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menuOff(); else if (menuEl && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const b = [...menuEl.querySelectorAll('button')], i = b.indexOf(document.activeElement); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); } });
  window.addEventListener('scroll', menuOff, true); window.addEventListener('resize', menuOff);
  document.addEventListener('contextmenu', (e) => {
    const r = e.target.closest && e.target.closest('[data-fid],[data-did]'); if (!r || !S.data || e.target.closest('input,textarea')) return;
    e.preventDefault(); const key = r.dataset.fid ? 'f:' + r.dataset.fid : 'd:' + r.dataset.did;
    if (!S.sel.has(key)) { S.sel.clear(); S.sel.add(key); r.closest('#fl-body').querySelectorAll('.fl-picked').forEach(x => x.classList.remove('fl-picked')); r.classList.add('fl-picked'); const cb = r.querySelector('[data-sel]'); if (cb) cb.checked = true; updBar(); }
    openMenu(key, e.clientX, e.clientY);
  });


  const st0 = document.createElement('style'); st0.textContent = `
  .fl-more { flex: none; color: var(--text-muted); } .fl-more:hover, .fl-more[aria-expanded=true] { color: inherit; background: var(--surface2); }
  .fl-grid .fl-card .fl-card-a { position: absolute !important; top: 6px; right: 6px; padding: 0 !important; margin: 0 !important; flex-basis: auto !important; background: color-mix(in srgb, var(--surface) 85%, transparent); border-radius: 10px; } .fl-grid .fl-folder .fl-card-b { padding-right: 34px; }
  .fl-newwrap { position: relative; } .fl-newmenu { position: absolute; right: 0; top: calc(100% + 4px); z-index: 60; min-width: 190px; padding: 6px; background: var(--surface); border: 1px solid var(--border-hover); border-radius: 12px; box-shadow: 0 8px 28px rgba(0,0,0,.28); }
  .fl-newmenu button, .fl-menu button { display: block; width: 100%; text-align: left; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; padding: 9px 12px; min-height: 40px; border-radius: 8px; cursor: pointer; }
  .fl-newmenu button:hover, .fl-menu button:hover, .fl-menu button:focus-visible, .fl-newmenu button:focus-visible { background: var(--surface2); outline: none; }
  .fl-menu { position: fixed; z-index: 2500; min-width: 220px; max-width: calc(100vw - 16px); padding: 6px; background: var(--surface); border: 1px solid var(--border-hover); border-radius: 12px; box-shadow: 0 10px 32px rgba(0,0,0,.32); }
  .fl-menu hr { border: 0; border-top: 1px solid var(--border); margin: 5px 4px; } .fl-menu .danger { color: var(--red-text, #b91c1c); } .fl-menu-t { font-size: 12px; color: var(--text-muted); padding: 6px 12px 4px; }
  .fl-clip { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 8px 12px; margin-bottom: 10px; border-radius: 12px; background: var(--accent-soft); font-size: 13.5px; } .fl-clip[hidden] { display: none; } .fl-clip span { flex: 1; min-width: 180px; }
  .fl-pk-sp { display: flex; margin-bottom: 10px; } .fl-pk-sp .segmented-item { flex: 1; min-height: 40px; }
  .fl-pk-cr { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; font-size: 14px; margin-bottom: 8px; color: var(--text-muted); } .fl-pk-cr button { border: 0; background: none; color: var(--accent-text, var(--accent)); font: inherit; padding: 6px 8px; min-height: 36px; border-radius: 8px; cursor: pointer; } .fl-pk-cr button:hover { background: var(--surface2); } .fl-pk-cr button.cur { color: inherit; font-weight: 600; cursor: default; }
  .fl-pk-list { border: 1px solid var(--border); border-radius: 12px; height: min(46vh, 340px); overflow: auto; background: var(--surface2); padding: 4px; }
  .fl-pk-row { display: flex; align-items: center; gap: 10px; width: 100%; border: 0; background: none; color: inherit; font: inherit; font-size: 15px; text-align: left; padding: 10px 10px; min-height: 48px; border-radius: 8px; cursor: pointer; } .fl-pk-row:hover, .fl-pk-row:focus-visible { background: var(--surface); outline: none; } .fl-pk-row.off { opacity: .4; cursor: not-allowed; }
  .fl-pk-ic { flex: none; display: inline-flex; color: var(--accent); } .fl-pk-n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fl-pk-row small { color: var(--text-muted); font-size: 12px; } .fl-pk-go { color: var(--text-muted); display: inline-flex; }
  .fl-pk-empty { padding: 36px 16px; text-align: center; color: var(--text-muted); font-size: 14px; line-height: 1.5; }
  .fl-pk-newrow { display: flex; gap: 8px; align-items: center; padding: 6px; } .fl-pk-newrow input { flex: 1; min-width: 0; }
  @media (max-width: 600px) { .fl-pk-list { height: 52vh; } }`;
  document.head.appendChild(st0);
  const nb = $('#fl-newbtn'), nm = $('#fl-newmenu');
  nb.addEventListener('click', (e) => { e.stopPropagation(); nm.hidden = !nm.hidden; nb.setAttribute('aria-expanded', !nm.hidden); });
  document.addEventListener('click', (e) => { if (!nm.hidden && !e.target.closest('.fl-newwrap') || e.target.closest('#fl-newmenu button')) { nm.hidden = true; nb.setAttribute('aria-expanded', 'false'); } });

  // ── Ereignisse ──
  document.addEventListener('click', (e) => {
    if (e.target.closest('.fl-sel')) return;
    const t = e.target.closest('[data-go],[data-open],[data-fedit],[data-fdl],[data-share],[data-print],[data-prev],[data-dl],[data-fileedit],[data-sort]'); if (!t) return;
    const D = t.dataset;
    if (D.sort) { if (S.sort === D.sort) S.dir = S.dir === 'asc' ? 'desc' : 'asc'; else { S.sort = D.sort; S.dir = D.sort === 'modified' ? 'desc' : 'asc'; } store.set('sort', S.sort); store.set('dir', S.dir); render(); return; }
    if (D.go !== undefined) { e.preventDefault(); go(D.go); }
    else if (D.share) { e.stopPropagation(); const [k, i] = D.share.split(':'); shareModal(k, i); }
    else if (D.print) printFile(D.print);
    else if (D.fdl) { e.stopPropagation(); zipDownload([], [D.fdl]); }
    else if (D.fedit) { e.stopPropagation(); folderModal(S.data.folders.find(f => f.id === D.fedit)); }
    else if (D.open) go(D.open);
    else if (D.prev) preview(D.prev);
    else if (D.dl) download(D.dl);
    else if (D.fileedit) fileModal(S.data.files.find(f => f.id === D.fileedit));
  });
  document.addEventListener('keydown', (e) => { const f = e.target.closest && e.target.closest('[data-open]'); if (f && (e.key === 'Enter' || e.key === ' ') && e.target === f) { e.preventDefault(); go(f.dataset.open); } });
  $('#fl-sort').addEventListener('change', (e) => { S.sort = e.target.value; S.dir = S.sort === 'modified' ? 'desc' : 'asc'; store.set('sort', S.sort); store.set('dir', S.dir); if (S.data) render(); });
  $('#fl-dir').addEventListener('click', () => { S.dir = S.dir === 'asc' ? 'desc' : 'asc'; store.set('dir', S.dir); if (S.data) render(); });
  $('#fl-view').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (!b) return; S.view = b.dataset.view; rememberView(); if (S.data) render(); });
  $('#fl-zoom-in').addEventListener('input', (e) => { store.set('zoom_' + S.view, e.target.value); applyView(); });
  $('#fl-zoom-in').addEventListener('dblclick', () => { $('#fl-zoom-in').value = 100; $('#fl-zoom-in').dispatchEvent(new Event('input')); });
  $('#fl-newfolder').addEventListener('click', () => folderModal(null));
  $('#fl-upload').addEventListener('click', () => $('#fl-input').click());
  $('#fl-updir').addEventListener('click', () => $('#fl-dirinput').click());
  $('#fl-input').addEventListener('change', (e) => { uploadFiles(e.target.files); e.target.value = ''; });
  $('#fl-dirinput').addEventListener('change', (e) => { const fs = [...e.target.files].filter(f => !/^\.DS_Store$|^Thumbs\.db$/i.test(f.name)); e.target.value = ''; uploadTree(fs.map(f => { const p = (f.webkitRelativePath || f.name).split('/'); p.pop(); return { file: f, path: p }; })); });
  let st = null; $('#fl-search').addEventListener('input', (e) => { clearTimeout(st); st = setTimeout(() => { S.q = e.target.value.trim(); load(); }, 250); });

  // ── Ziehen und Ablegen: Dateien von außen hochladen (auch direkt auf einen Ordner), eigene Dateien in Ordner verschieben ──
  const drop = $('#fl-drop'); let hideT = null;
  const dtHas = (e, t) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes(t);
  const targetOf = (e) => { const el = e.target.closest && e.target.closest('[data-open],[data-go]'); return el ? (el.dataset.open !== undefined ? el.dataset.open : el.dataset.go) : null; };
  const clearHi = () => document.querySelectorAll('.fl-dropt').forEach(x => x.classList.remove('fl-dropt'));
  let dragSet = null; // was gerade gezogen wird; gehört das Element zur Auswahl, wird die ganze Auswahl gezogen (Alt/Option = kopieren)
  window.addEventListener('dragstart', (e) => {
    const r = e.target.closest && e.target.closest('[data-fid],[data-did]'); if (!r || !W() || dtHas(e, 'Files')) return;
    const key = r.dataset.fid ? 'f:' + r.dataset.fid : 'd:' + r.dataset.did;
    if (!S.sel.has(key)) { S.sel.clear(); S.sel.add(key); }
    dragSet = selIds(); e.dataTransfer.setData('text/x-wawi-file', JSON.stringify(dragSet)); e.dataTransfer.effectAllowed = 'copyMove';
    r.classList.add('fl-dragging'); document.querySelectorAll('#fl-body .fl-picked').forEach(x => x.classList.add('fl-dragging'));
  });
  // Hinweis am Mauszeiger: zeigt, ob gerade verschoben oder kopiert wird (Alt/Wahltaste umschalten); sichtbar auch auf dem Mac, wo der Cursor kaum ändert
  let hint = null;
  const hintOff = () => { if (hint) { hint.remove(); hint = null; } };
  const hintAt = (e, t) => {
    if (!dragSet) return hintOff(); if (!hint) { hint = document.createElement('div'); hint.style.cssText = 'position:fixed;z-index:3000;pointer-events:none;padding:6px 10px;border-radius:8px;font-size:13px;font-weight:600;background:var(--surface,#fff);color:var(--text,#111);border:1px solid var(--accent,#0090ff);box-shadow:0 4px 14px rgba(0,0,0,.25);white-space:nowrap'; document.body.appendChild(hint); }
    const n = dragSet.files.length + dragSet.folders.length, nm = t === '' ? spaceName() : ((S.data.folders.find(f => f.id === t) || S.data.path.find(c => c.id === t) || {}).name || '');
    hint.textContent = `${e.altKey ? 'Kopieren' : 'Verschieben'}: ${n} Eintrag${n === 1 ? '' : 'e'} → ${nm}${e.altKey ? '' : ' · Alt = kopieren'}`;
    hint.style.left = Math.min(innerWidth - hint.offsetWidth - 8, e.clientX + 16) + 'px'; hint.style.top = Math.min(innerHeight - 40, e.clientY + 18) + 'px';
  };
  window.addEventListener('dragend', () => { hintOff(); dragSet = null; document.querySelectorAll('.fl-dragging').forEach(x => x.classList.remove('fl-dragging')); clearHi(); });
  window.addEventListener('dragover', (e) => {
    const ext = dtHas(e, 'Files'), own = dtHas(e, 'text/x-wawi-file'); if (!ext && !own) return;
    const t = targetOf(e);
    if (own) { if (t === null || (dragSet && dragSet.folders.includes(t))) { clearHi(); hintOff(); return; } e.dataTransfer.dropEffect = e.altKey ? 'copy' : 'move'; hintAt(e, t); }
    e.preventDefault(); clearHi(); if (t !== null) e.target.closest('[data-open],[data-go]').classList.add('fl-dropt');
    if (ext && W()) { const n = t !== null && t !== '' ? ((S.data.folders.find(f => f.id === t) || (S.data.path.find(c => c.id === t)) || {}).name) : t === '' ? spaceName() : curName(); $('#fl-drop-t').textContent = `In „${n || curName()}“ ablegen`; drop.hidden = false; clearTimeout(hideT); hideT = setTimeout(() => { drop.hidden = true; }, 220); }
  });
  window.addEventListener('drop', async (e) => {
    const ext = dtHas(e, 'Files'), own = dtHas(e, 'text/x-wawi-file'); if (!ext && !own) return;
    e.preventDefault(); drop.hidden = true; clearHi(); hintOff(); if (!W()) return;
    const t = targetOf(e);
    if (own) {
      let set = null; try { set = JSON.parse(e.dataTransfer.getData('text/x-wawi-file')); } catch (er) {}
      if (t === null || !set || (set.folders || []).includes(t)) return;
      transfer(e.altKey || e.dataTransfer.dropEffect === 'copy' ? 'copy' : 'move', set.files || [], set.folders || [], t || (S.space === 'me' ? '@me' : ''));
    } else {
      const tf = t === null ? undefined : t, rd = readEntries(e.dataTransfer);
      if (rd) rd.then(items => uploadTree(items, tf)); else uploadFiles(e.dataTransfer.files, tf);
    }
  });
  applyView();
  load();
})();
