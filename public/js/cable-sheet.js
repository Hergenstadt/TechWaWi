/* Kabel-Etikettenbogen: Mr-Label „Selbstlaminierende Wrap-Around-Kabeletiketten“ (Laserdrucker, 32 Etiketten je Bogen).
   Etikett 57,2 × 25,4 mm, Druckfeld 25,4 × 19,1 mm, Bogen US-Letter 215,9 × 279,4 mm (8 Spalten × 4 Reihen, Etikett quer zur Spalte).
   Die genaue Lage der Etiketten auf dem Bogen gibt der Hersteller nicht an: Standard ist mittig, per Versatz und Testdruck anpassbar. */
(function () {
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} };
  const G = { cols: 8, rows: 4, sw: 25.4, sh: 57.2, lw: 57.2, lh: 25.4, pw: 25.4, ph: 19.1, letter: [215.9, 279.4], a4: [210, 297] };
  const N = G.cols * G.rows;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const defCfg = { fs: 0, ah: 'center', av: 'middle', tdir: 'v', logo: 'off', logoW: 7, paper: 'a4', dx: 0, dy: 0, rot: 90, white: 'left', bold: true, outline: false, font: 'Arial, Helvetica, sans-serif' };
  let cfg, slots, sel, last, logoURL = '';

  function load() {
    try { cfg = Object.assign({}, defCfg, JSON.parse(LS('wawi_sheet_cfg') || '{}')); } catch (e) { cfg = Object.assign({}, defCfg); }
    try { slots = JSON.parse(LS('wawi_sheet_slots') || 'null'); } catch (e) { slots = null; }
    if (!Array.isArray(slots) || slots.length !== N) slots = Array.from({ length: N }, () => ({ t: ['', '', ''], used: false }));
    sel = new Set([0]); last = 0; logoURL = LS('wawi_sheet_logo') || '';
  }
  const save = () => { LS('wawi_sheet_cfg', JSON.stringify(cfg)); LS('wawi_sheet_slots', JSON.stringify(slots)); };

  const cv = document.createElement('canvas').getContext('2d');
  const FX = { left: 'flex-start', top: 'flex-start', center: 'center', middle: 'center', right: 'flex-end', bottom: 'flex-end' };
  const logoOn = () => cfg.logo !== 'off' && !!logoURL;
  const lw = () => logoOn() ? Math.max(3, Math.min(16, +cfg.logoW || 7)) : 0;
  function fit(lines) { // Schriftgröße in mm: füllt das Textfeld, ohne zu überlaufen
    const L = lines.filter(Boolean); if (!L.length) return 3;
    cv.font = `${cfg.bold ? 700 : 400} 100px ${cfg.font}`;
    const wMax = Math.max(...L.map(t => cv.measureText(t).width)) / 100; // Breite bei 1 mm Schrift
    const v = cfg.tdir !== 'h', along = v ? G.ph - 1.8 : G.pw - 1.2 - lw(), across = v ? G.pw - 1.2 - lw() : G.ph - 1.8;
    return Math.max(1.6, Math.min(along / Math.max(0.1, wMax), across / (L.length * 1.12), 9));
  }
  function geom() {
    const [pw, ph] = cfg.paper === 'letter' ? G.letter : G.a4;
    return { pw, ph, x0: (pw - G.cols * G.sw) / 2 + (+cfg.dx || 0), y0: (ph - G.rows * G.sh) / 2 + (+cfg.dy || 0) };
  }
  // Ein Bogen als HTML (Maße in mm); k = Pixel je mm für die Vorschau, sonst Druck
  function sheetHTML(o) {
    const g = geom(), k = o.k;
    const U = (v) => k ? (v * k).toFixed(2) + 'px' : v.toFixed(3) + 'mm';
    let h = `<div class="cs-sheet" style="width:${U(g.pw)};height:${U(g.ph)}">`;
    if (o.letterFrame) h += `<div class="cs-lt" style="left:${U((g.pw - G.letter[0]) / 2)};top:${U((g.ph - G.letter[1]) / 2)};width:${U(G.letter[0])};height:${U(G.letter[1])}"></div>`;
    slots.forEach((s, i) => {
      const c = i % G.cols, r = Math.floor(i / G.cols);
      const x = g.x0 + c * G.sw, y = g.y0 + r * G.sh;
      const L = s.t.map(t => t.trim());
      const fs = +cfg.fs > 0 ? +cfg.fs * 0.3528 : fit(L), has = L.some(Boolean) && !s.used;
      const tr = +cfg.rot === -90 ? `translateY(${U(G.sh)}) rotate(-90deg)` : `translateX(${U(G.sw)}) rotate(90deg)`;
      const px = cfg.white === 'right' ? U(G.lw - G.pw) : '0px';
      const cls = 'cs-slot' + (o.k && sel.has(i) ? ' sel' : '') + (s.used ? ' used' : '') + (o.outline ? ' ol' : '');
      h += `<div class="${cls}" data-i="${i}" style="left:${U(x)};top:${U(y)};width:${U(G.sw)};height:${U(G.sh)}">`
        + `<div class="cs-lab" style="width:${U(G.lw)};height:${U(G.lh)};transform:${tr}">`
        + `<div class="cs-pa" style="left:${px};top:${U((G.lh - G.ph) / 2)};width:${U(G.pw)};height:${U(G.ph)};justify-content:${FX[cfg.ah]};align-items:${FX[cfg.av]}">`
        + (logoOn() && !s.used ? `<img class="cs-lg" src="${logoURL}" alt="" style="${cfg.logo === 'right' ? 'right' : 'left'}:${U(0.6)};top:${U(0.9)};width:${U(lw())};height:${U(G.ph - 1.8)}">` : '')
        + (has ? `<div class="cs-tx${cfg.tdir === 'h' ? '' : ' v'}${cfg.tdir === 'vl' ? ' vl' : ''}" style="text-align:${cfg.tdir === 'h' ? cfg.ah : ({ top: cfg.tdir === 'vl' ? 'right' : 'left', middle: 'center', bottom: cfg.tdir === 'vl' ? 'left' : 'right' }[cfg.av])};font:${cfg.bold ? 700 : 400} ${U(fs)}/1.12 ${cfg.font};${logoOn() ? (cfg.logo === 'right' ? 'margin-right:' : 'margin-left:') + U(lw()) : ''}">${L.filter(Boolean).map(esc).join('<br>')}</div>` : '')
        + `</div></div>${o.k && s.used ? '<span class="cs-x">belegt</span>' : ''}</div>`;
    });
    return h + '</div>';
  }
  const CSS = `.cs-sheet{position:relative;background:#fff;color:#000;box-sizing:border-box}
.cs-slot{position:absolute;overflow:visible}.cs-lab{position:absolute;left:0;top:0;transform-origin:0 0}
.cs-pa{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;overflow:hidden}
.cs-tx{white-space:nowrap}.cs-tx.v{writing-mode:vertical-rl}.cs-tx.vl{transform:rotate(180deg)}.cs-lg{position:absolute;object-fit:contain}.cs-slot.ol{outline:.2mm solid #000}.cs-slot.ol .cs-pa{outline:.15mm dashed #000}`;
  const UI_CSS = `.cs-wrap{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start}
@media(max-width:860px){.cs-wrap{grid-template-columns:1fr}}
.cs-prev{background:var(--surface-2,#222);border-radius:12px;padding:12px;overflow:auto;display:flex;justify-content:center}
.cs-prev .cs-sheet{box-shadow:0 2px 14px rgba(0,0,0,.35);flex:none}
.cs-prev .cs-slot{cursor:pointer;outline:1px solid #bbb;background:#fff}.cs-prev .cs-slot:hover{background:#eef5ff}
.cs-prev .cs-slot.sel{outline:2px solid var(--accent);background:#e3f0ff;z-index:2}
.cs-prev .cs-slot.used{background:repeating-linear-gradient(45deg,#eee,#eee 4px,#ddd 4px,#ddd 8px)}
.cs-prev .cs-pa{background:#fff;outline:1px dashed #9ab}.cs-prev .cs-slot.sel .cs-pa{background:#fff}
.cs-prev .cs-lab{pointer-events:none}.cs-x{position:absolute;left:0;right:0;top:50%;text-align:center;font:600 10px system-ui;color:#777;pointer-events:none}
.cs-lt{position:absolute;outline:1px dashed #c33;pointer-events:none}
.cs-side{display:flex;flex-direction:column;gap:12px}.cs-side h4{margin:0 0 6px;font-size:13px}
.cs-side .form-group{margin:0}.cs-row{display:flex;gap:8px}.cs-row>*{flex:1;min-width:0}
.cs-al{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:108px}.cs-al button{height:32px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2,transparent);cursor:pointer;position:relative}.cs-al button i{position:absolute;width:8px;height:8px;border-radius:50%;background:var(--text-muted,#888)}.cs-al button.on{border-color:var(--accent);background:var(--accent-soft)}.cs-al button.on i{background:var(--accent)}.cs-al button[data-h=left] i{left:5px}.cs-al button[data-h=center] i{left:calc(50% - 4px)}.cs-al button[data-h=right] i{right:5px}.cs-al button[data-v=top] i{top:5px}.cs-al button[data-v=middle] i{top:calc(50% - 4px)}.cs-al button[data-v=bottom] i{bottom:5px}
.cs-hint{font-size:12px;color:var(--text-secondary);line-height:1.45}
.cs-box{border:1px solid var(--border);border-radius:10px;padding:10px}`;

  function open() {
    load();
    if (!document.getElementById('cs-css')) { const st = document.createElement('style'); st.id = 'cs-css'; st.textContent = CSS + UI_CSS; document.head.appendChild(st); }
    const { m, close } = overlayModal(`
      <div class="modal-header"><div class="modal-title">Etikettenbogen (Mr-Label, 32 Stück)</div><button class="modal-close" data-close aria-label="Schließen">×</button></div>
      <div class="cs-wrap">
        <div class="cs-prev" id="cs-prev"></div>
        <div class="cs-side">
          <div class="cs-box"><h4>Ausgewählte Etiketten</h4>
            <div class="form-group"><input class="form-input" id="cs-l0" placeholder="Zeile 1" autocomplete="off" maxlength="14"></div>
            <div class="form-group" style="margin-top:6px"><input class="form-input" id="cs-l1" placeholder="Zeile 2" autocomplete="off" maxlength="14"></div>
            <div class="form-group" style="margin-top:6px"><input class="form-input" id="cs-l2" placeholder="Zeile 3 (optional)" autocomplete="off" maxlength="14"></div>
            <div class="cs-row" style="margin-top:8px"><button class="btn btn-secondary btn-sm" id="cs-all">Alle</button><button class="btn btn-secondary btn-sm" id="cs-used">Belegt ⇄</button><button class="btn btn-secondary btn-sm" id="cs-clr">Leeren</button></div>
            <div class="cs-hint" style="margin-top:6px">Klick wählt, Umschalt-Klick eine Reihe, Strg/⌘-Klick mehrere. „Belegt“ überspringt Plätze, die du schon benutzt hast.</div></div>
          <div class="cs-box"><h4>Serie einfügen</h4>
            <div class="cs-hint" style="margin:0 0 6px">In den Zeilen oben <b>{n}</b> als Zähler schreiben, z. B. „K{n}“. Beginnt beim gewählten Platz, überspringt belegte.</div>
            <div class="cs-row"><label class="form-group"><span class="form-label">Start</span><input class="form-input" type="number" id="cs-s" value="1" min="0" inputmode="numeric"></label><label class="form-group"><span class="form-label">Stück je Nr.</span><input class="form-input" type="number" id="cs-c" value="2" min="1" max="8" inputmode="numeric"></label><label class="form-group"><span class="form-label">Anzahl Nr.</span><input class="form-input" type="number" id="cs-a" value="16" min="1" max="${N}" inputmode="numeric"></label></div>
            <button class="btn btn-secondary btn-sm" id="cs-ser" style="margin-top:8px;width:100%">Serie einfügen</button></div>
          <details class="cs-box"><summary style="cursor:pointer;font-weight:600">Drucken &amp; Ausrichtung</summary>
            <div class="cs-row" style="margin-top:8px"><label class="form-group"><span class="form-label">Papier im Drucker</span><select class="form-select" id="cs-paper"><option value="a4">A4</option><option value="letter">US-Letter</option></select></label><label class="form-group"><span class="form-label">Weiß liegt</span><select class="form-select" id="cs-white"><option value="left">Links am Etikett</option><option value="right">Rechts am Etikett</option></select></label></div>
            <div class="cs-row" style="margin-top:8px"><label class="form-group"><span class="form-label">Versatz → (mm)</span><input class="form-input" type="number" step="0.1" id="cs-dx" inputmode="decimal"></label><label class="form-group"><span class="form-label">Versatz ↓ (mm)</span><input class="form-input" type="number" step="0.1" id="cs-dy" inputmode="decimal"></label></div>
            <div class="cs-row" style="margin-top:8px"><label class="form-group"><span class="form-label">Text gedreht</span><select class="form-select" id="cs-rot"><option value="90">90° rechts</option><option value="-90">90° links</option></select></label><label class="form-group"><span class="form-label">Schrift</span><select class="form-select" id="cs-bold"><option value="1">Fett</option><option value="0">Normal</option></select></label></div>
            <div class="form-group" style="margin-top:8px"><span class="form-label">Schriftgröße (pt)</span><div class="cs-row"><input class="form-input" type="number" id="cs-fs" min="3" max="40" step="0.5" placeholder="Automatisch" inputmode="decimal"><button class="btn btn-ghost btn-sm" type="button" id="cs-fsa">Automatisch</button></div><div class="cs-hint" style="margin-top:4px">Leer = die Schrift füllt das Feld. Eine feste Größe gilt für alle Etiketten; was nicht ins Feld passt, wird abgeschnitten.</div></div>
            <div class="cs-row" style="margin-top:8px"><label class="form-group"><span class="form-label">Text im Druckfeld</span><select class="form-select" id="cs-tdir"><option value="v">Auf der kurzen Seite, gedreht</option><option value="vl">Kurze Seite, andere Richtung</option><option value="h">Waagerecht</option></select></label><label class="form-group"><span class="form-label">Logo</span><select class="form-select" id="cs-logo"><option value="off">Kein Logo</option><option value="left">Links</option><option value="right">Rechts</option></select></label></div>
            <div class="form-group" style="margin-top:8px"><span class="form-label">Lage des Textes im Feld</span><div class="cs-al" id="cs-al">${['top', 'middle', 'bottom'].map(v => ['left', 'center', 'right'].map(h => `<button type="button" data-h="${h}" data-v="${v}" aria-label="${v} ${h}"><i></i></button>`).join('')).join('')}</div></div>
            <div class="form-group" style="margin-top:8px"><span class="form-label">Standard-Logo übernehmen</span><div class="cs-row"><button class="btn btn-secondary btn-sm" type="button" data-sl="cable">Kabel-Etikett</button><button class="btn btn-secondary btn-sm" type="button" data-sl="company">Firma</button><button class="btn btn-secondary btn-sm" type="button" data-sl="app">TechWaWi</button></div></div>
            <div class="cs-row" style="margin-top:8px"><label class="form-group"><span class="form-label">Logobreite (mm)</span><input class="form-input" type="number" id="cs-lw" min="3" max="16" step="0.5" inputmode="decimal"></label><div class="form-group"><span class="form-label">Logo-Datei</span><div class="cs-row"><button class="btn btn-secondary btn-sm" type="button" id="cs-lup">Wählen</button><button class="btn btn-ghost btn-sm" type="button" id="cs-ldel">Entfernen</button></div><input type="file" id="cs-lf" accept="image/*" hidden></div></div>
            <label class="check-row" style="margin-top:8px"><input type="checkbox" id="cs-ol"> <span>Konturen mitdrucken (Testdruck auf Normalpapier)</span></label>
            <div class="cs-hint" style="margin-top:6px">Der Hersteller nennt keine Randmaße. Erst auf Normalpapier drucken, gegen das Licht an den Bogen halten und den Versatz anpassen. Im Druckdialog „Tatsächliche Größe“ / 100 % wählen, nicht „Anpassen“.</div></details>
          <button class="btn btn-primary" id="cs-print">Bogen drucken</button>
        </div>
      </div>`);
    const md = m.querySelector('.modal'); md.style.maxWidth = '1000px'; md.classList.add('cb-modal');
    const $ = (s) => m.querySelector(s);
    const mark = () => m.querySelectorAll('#cs-al button').forEach(b => b.classList.toggle('on', b.dataset.h === cfg.ah && b.dataset.v === cfg.av));
    const bind = () => { $('#cs-paper').value = cfg.paper; $('#cs-white').value = cfg.white; $('#cs-dx').value = cfg.dx; $('#cs-dy').value = cfg.dy; $('#cs-rot').value = String(cfg.rot); $('#cs-bold').value = cfg.bold ? '1' : '0'; $('#cs-ol').checked = !!cfg.outline; $('#cs-fs').value = +cfg.fs > 0 ? cfg.fs : ''; $('#cs-tdir').value = cfg.tdir; $('#cs-logo').value = cfg.logo; $('#cs-lw').value = cfg.logoW; mark(); };
    const paintEd = () => {
      const f = [...sel][0], s = slots[f] || { t: ['', '', ''] };
      const same = [...sel].every(i => slots[i].t.join('\n') === s.t.join('\n'));
      [0, 1, 2].forEach(j => { const el = $('#cs-l' + j); el.value = same ? s.t[j] : ''; el.placeholder = same ? ['Zeile 1', 'Zeile 2', 'Zeile 3 (optional)'][j] : 'Verschieden'; });
    };
    const paint = () => {
      const gg = geom(), k = Math.min(3.2, Math.max(1.2, Math.min(($('#cs-prev').clientWidth - 24) / gg.pw, (window.innerHeight - 190) / gg.ph))) || 2;
      $('#cs-prev').innerHTML = sheetHTML({ k, letterFrame: cfg.paper === 'a4' });
      save();
    };
    bind(); paint(); paintEd();
    window.addEventListener('resize', paint);
    new MutationObserver(() => { if (!document.body.contains(m)) window.removeEventListener('resize', paint); }).observe(document.body, { childList: true });

    $('#cs-prev').addEventListener('click', e => {
      const d = e.target.closest('.cs-slot'); if (!d) return; const i = +d.dataset.i;
      if (e.shiftKey) { const a = Math.min(last, i), b = Math.max(last, i); sel = new Set(); for (let j = a; j <= b; j++) sel.add(j); }
      else if (e.ctrlKey || e.metaKey) { sel.has(i) ? sel.delete(i) : sel.add(i); if (!sel.size) sel.add(i); last = i; }
      else { sel = new Set([i]); last = i; }
      paint(); paintEd();
    });
    [0, 1, 2].forEach(j => $('#cs-l' + j).addEventListener('input', e => { sel.forEach(i => { slots[i].t[j] = e.target.value; }); paint(); }));
    $('#cs-all').addEventListener('click', () => { sel = new Set(slots.map((_, i) => i)); paint(); paintEd(); });
    $('#cs-used').addEventListener('click', () => { const v = ![...sel].every(i => slots[i].used); sel.forEach(i => { slots[i].used = v; }); paint(); });
    $('#cs-clr').addEventListener('click', () => { sel.forEach(i => { slots[i].t = ['', '', '']; }); paint(); paintEd(); });
    $('#cs-ser').addEventListener('click', () => {
      const pat = [0, 1, 2].map(j => $('#cs-l' + j).value);
      if (!pat.some(p => p.includes('{n}'))) { showToast('In einer Zeile {n} als Zähler einfügen, z. B. K{n}', 'info'); return; }
      let n = parseInt($('#cs-s').value, 10) || 0, per = Math.max(1, parseInt($('#cs-c').value, 10) || 1), cnt = Math.max(1, parseInt($('#cs-a').value, 10) || 1);
      let i = Math.min(...sel), left = cnt * per, put = 0, c = 0;
      for (; i < N && left > 0; i++) {
        if (slots[i].used) continue;
        slots[i].t = pat.map(p => p.replace(/\{n\}/g, n)); left--; put++;
        if (++c >= per) { c = 0; n++; }
      }
      paint(); showToast(`${put} Etiketten gefüllt${left > 0 ? ' (Bogen ist voll, ' + left + ' passen nicht mehr)' : ''}`, left > 0 ? 'info' : 'success');
    });
    const cfgIn = () => { cfg.paper = $('#cs-paper').value; cfg.white = $('#cs-white').value; cfg.dx = parseFloat($('#cs-dx').value) || 0; cfg.dy = parseFloat($('#cs-dy').value) || 0; cfg.rot = +$('#cs-rot').value; cfg.bold = $('#cs-bold').value === '1'; cfg.outline = $('#cs-ol').checked; cfg.fs = parseFloat($('#cs-fs').value) || 0; cfg.tdir = $('#cs-tdir').value; cfg.logo = $('#cs-logo').value; cfg.logoW = parseFloat($('#cs-lw').value) || 7; paint(); };
    ['#cs-paper', '#cs-white', '#cs-dx', '#cs-dy', '#cs-rot', '#cs-bold', '#cs-ol', '#cs-tdir', '#cs-logo', '#cs-lw', '#cs-fs'].forEach(s => $(s).addEventListener('input', cfgIn));
    $('#cs-al').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cfg.ah = b.dataset.h; cfg.av = b.dataset.v; mark(); paint(); });
    const toURL = (img, rot) => { const sc = Math.min(1, 400 / Math.max(img.naturalWidth || 400, img.naturalHeight || 400)), w = Math.max(1, Math.round((img.naturalWidth || 400) * sc)), h = Math.max(1, Math.round((img.naturalHeight || 400) * sc)), q = rot % 180 !== 0, c = document.createElement('canvas'); c.width = q ? h : w; c.height = q ? w : h; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 180); x.drawImage(img, -w / 2, -h / 2, w, h); return c.toDataURL('image/png'); };
    const imgOf = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    m.querySelectorAll('[data-sl]').forEach(b => b.addEventListener('click', async () => {
      try {
        let u, rot = 0; const k = b.dataset.sl;
        if (k === 'cable') { const r = await api.get('/api/cables/logo'); if (!r || !r.data) throw new Error('none'); u = r.data; rot = r.rot || 0; }
        else if (k === 'company') { const r = await fetch('/api/company-logo', { headers: { 'x-auth-token': getToken() || '' } }); if (!r.ok) throw new Error('none'); u = URL.createObjectURL(await r.blob()); }
        else u = '/icons/logo.svg?v=4';
        const img = await imgOf(u); if (k === 'company') URL.revokeObjectURL(u);
        if (!img.naturalWidth) { img.width = img.width || 400; img.height = img.height || 400; }
        logoURL = toURL(img, rot); LS('wawi_sheet_logo', logoURL); if (cfg.logo === 'off') { cfg.logo = 'left'; $('#cs-logo').value = 'left'; } paint();
      } catch (e) { showToast(b.dataset.sl === 'cable' ? 'Für Kabel-Etiketten ist noch kein Logo hinterlegt.' : b.dataset.sl === 'company' ? 'In den Firmendaten ist kein Logo hinterlegt.' : 'Logo konnte nicht geladen werden', 'info'); }
    }));
    $('#cs-fsa').addEventListener('click', () => { $('#cs-fs').value = ''; cfgIn(); });
    $('#cs-lup').addEventListener('click', () => $('#cs-lf').click());
    $('#cs-ldel').addEventListener('click', () => { logoURL = ''; LS('wawi_sheet_logo', ''); paint(); });
    $('#cs-lf').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return; const im = new Image(), u = URL.createObjectURL(f);
      im.onload = () => { // verkleinern, damit es im Browser-Speicher bleibt; Transparenz bleibt erhalten
        const sc = Math.min(1, 400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * sc)); c.height = Math.max(1, Math.round(im.naturalHeight * sc));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        logoURL = c.toDataURL('image/png'); LS('wawi_sheet_logo', logoURL); if (cfg.logo === 'off') { cfg.logo = 'left'; $('#cs-logo').value = 'left'; } paint();
      };
      im.onerror = () => showToast('Bild konnte nicht gelesen werden', 'error'); im.src = u; e.target.value = '';
    });
    $('#cs-print').addEventListener('click', () => {
      const g = geom();
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
      document.body.appendChild(f);
      const d = f.contentDocument; d.open();
      d.write(`<!doctype html><html><head><meta charset="utf-8"><title>Etikettenbogen</title><style>@page{size:${g.pw}mm ${g.ph}mm;margin:0}html,body{margin:0;padding:0;background:#fff}${CSS}</style></head><body>${sheetHTML({ k: 0, outline: !!cfg.outline })}</body></html>`);
      d.close();
      setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { showToast('Drucken nicht möglich', 'error'); } setTimeout(() => f.remove(), 60000); }, 250);
    });
  }
  window.CableSheet = { open };
})();
