/* Handy-Ansicht der Planer (seit 3.411.11): nur ansehen, nichts ändern. Site-Plan, Truss, Licht und Beschallung zeichnen wie am Rechner,
   dieses Modul übernimmt Finger, Leiste und Infos. Am Handy ist window.PLVIEW gesetzt, sonst fehlt es und die Planer sind wie gewohnt bedienbar.
   Die Seiten melden sich mit PLVIEW.mount({ svg, view, move, redraw, fit, hit, info, select, list, layers, setLayer, chips, buttons }). */
(function () {
  if (!matchMedia('(pointer: coarse) and (max-width: 700px), (pointer: coarse) and (max-height: 500px)').matches) return;
  document.documentElement.classList.add('plv');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Zweite Sicherung: was einen Plan ändern würde, verlässt das Handy nicht (Lesen, Berechnen und PDF bleiben erlaubt)
  const WRITE = /^\/api\/(plans\/[^/]+(\/(light|acoustics|image|trace|duplicate|cursor))?|projects\/[^/]+\/(modules|plans|items(\/.*)?)|plan-symbols(\/.*)?|plan-presets(\/.*)?|light-fixtures(\/.*)?)$/;
  const real = window.fetch.bind(window);
  window.fetch = function (u, o) {
    const m = String((o && o.method) || (u && u.method) || 'GET').toUpperCase(); let p = ''; try { p = new URL(typeof u === 'string' ? u : u.url || String(u), location.href).pathname; } catch (e) { }
    if (m !== 'GET' && m !== 'HEAD' && WRITE.test(p)) return Promise.resolve(new Response('{"success":true}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
    return real(u, o);
  };
  const isField = t => t && t.closest && t.closest('input, select, textarea');
  window.addEventListener('keydown', e => { if (e.key === 'Escape') return close(); if (!isField(e.target)) e.stopImmediatePropagation(); }, true); // Tastenkürzel der Planer ändern Dinge

  let A = null, mode = '', cur = null, q = '', bar, top, sheet;
  const ic = { list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5', pdf: 'M12 4v11M7 11l5 5 5-5M5 20h14', calc: 'M4 12h3l2-6 4 12 2-6h5' };
  const btn = (k, n, on) => `<button type="button" data-b="${k}" class="${on ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic[k] || ic.list}"/></svg><span>${esc(n)}</span></button>`;

  function drawBar() {
    bar.innerHTML = btn('list', A.listName || 'Liste', mode === 'list') + (A.layers ? btn('layers', 'Ebenen', mode === 'layers') : '') + btn('fit', 'Alles zeigen') + (A.buttons ? A.buttons() : []).map(b => btn(b.k, b.n, b.on)).join('');
  }
  function drawTop() {
    const c = (A.chips ? A.chips() : []).filter(x => x.opts.length > 1);
    top.innerHTML = '<span class="plv-tag">Nur Ansicht</span>' + c.map((x, i) => `<label class="plv-sel"><select data-c="${i}" aria-label="${esc(x.n)}">${x.opts.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(x.v) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`).join('');
    top.onchange = e => { const x = c[+e.target.dataset.c]; if (x) { deselect(); x.set(e.target.value); update(); } };
  }
  function update() { drawBar(); drawTop(); }
  function deselect() { cur = null; A.select(null); if (mode === 'info') { mode = ''; sheet.hidden = true; } }
  function close() { if (!A || !mode) return; const i = mode === 'info'; mode = ''; sheet.hidden = true; if (i) { cur = null; A.select(null); } drawBar(); }
  function head(t, s) { return `<div class="plv-h"><div><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div><button type="button" data-x aria-label="Schließen">×</button></div>`; }
  function rows() {
    const f = q.trim().toLowerCase(), l = A.list().filter(x => !f || (x.t + ' ' + (x.s || '') + ' ' + (x.g || '')).toLowerCase().includes(f)); let g = null;
    return l.slice(0, 400).map(x => (x.g !== g ? (g = x.g, x.g ? `<div class="plv-g">${esc(x.g)}</div>` : '') : '') + `<button type="button" class="plv-r" data-id="${esc(x.id)}"><span>${esc(x.t)}</span>${x.s ? `<small>${esc(x.s)}</small>` : ''}</button>`).join('') + (l.length > 400 ? '<div class="plv-g">Weitere über die Suche</div>' : '') || '<div class="plv-e">Nichts gefunden.</div>';
  }
  function show(m) {
    if (mode === 'info' && m !== 'info') { cur = null; A.select(null); }
    mode = m; sheet.hidden = false; sheet.className = 'plv-sheet is-' + m;
    if (m === 'list') sheet.innerHTML = head(A.listName || 'Liste') + `<input type="search" class="form-input" placeholder="Suchen …" aria-label="Suchen" value="${esc(q)}"><div class="plv-l">${rows()}</div>`;
    else if (m === 'layers') sheet.innerHTML = head('Ebenen', 'Gilt nur hier auf dem Handy') + `<div class="plv-l">${A.layers().map(l => `<label class="plv-ly"><i style="background:${esc(l.color)}"></i><span>${esc(l.name)}</span><input type="checkbox" data-l="${esc(l.id)}" ${l.on ? 'checked' : ''}></label>`).join('') || '<div class="plv-e">Der Plan ist leer.</div>'}</div>`;
    else { const d = A.info(cur); if (!d) return close(); sheet.innerHTML = head(d.t, d.s) + `<dl class="plv-l">${d.rows.filter(r => r && r[1] !== '' && r[1] != null).map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>`; }
    drawBar();
  }
  function pick(id, center) {
    if (!id || !A.info(id)) return deselect(), drawBar();
    cur = id; A.select(id); show('info');
    if (center) { const p = A.pos(id); if (p) { const r = A.svg.getBoundingClientRect(), v = A.view(), z = Math.max(v.z, Math.min(60, A.zoomTo || 45)), h = Math.max(120, r.height - sheet.offsetHeight); A.move({ x: r.width / 2 - p[0] * z, y: h / 2 + 20 - p[1] * z, z }); A.redraw(); } }
  }

  // Finger: ein Finger verschiebt, zwei zoomen, kurz tippen zeigt Infos, Doppeltipp zoomt hinein
  function gestures(svg) {
    const host = svg.parentNode, P = new Map(); let g = null, tap = null, last = 0, raf = 0;
    const loc = p => { const r = svg.getBoundingClientRect(); return [p[0] - r.left, p[1] - r.top]; };
    const start = () => { const a = [...P.values()].slice(0, 2).map(loc), v = A.view(), c = a.length > 1 ? [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2] : a[0]; g = a.length ? { n: a.length, c, d: a.length > 1 ? Math.max(1, Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1])) : 1, x: v.x, y: v.y, z: v.z } : null; };
    const stop = e => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
    const mine = e => svg.contains(e.target);
    host.addEventListener('pointerdown', e => { if (!mine(e)) return; stop(e); if (e.isPrimary) P.clear(); try { svg.setPointerCapture(e.pointerId); } catch (x) { } P.set(e.pointerId, [e.clientX, e.clientY]); tap = P.size === 1 ? { x: e.clientX, y: e.clientY, t: Date.now() } : null; start(); }, true);
    host.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) { if (mine(e)) stop(e); return; } stop(e); P.set(e.pointerId, [e.clientX, e.clientY]);
      if (tap) { if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) return; tap = null; }
      if (!g || raf) return; raf = requestAnimationFrame(() => { raf = 0; if (!g || !P.size) return; const a = [...P.values()].slice(0, 2).map(loc); if (a.length !== g.n) return;
        const c = g.n > 1 ? [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2] : a[0], z = g.n > 1 ? Math.max(2, Math.min(500, g.z * Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) / g.d)) : g.z, wx = (g.c[0] - g.x) / g.z, wy = (g.c[1] - g.y) / g.z;
        A.move({ x: c[0] - wx * z, y: c[1] - wy * z, z }); });
    }, true);
    const up = e => {
      if (!P.delete(e.pointerId)) return; stop(e);
      if (P.size) return start(); const t = tap, z0 = g && g.z; g = null; tap = null;
      if (!t || e.type === 'pointercancel') { if (z0 !== undefined) A.redraw(); return; }
      const now = Date.now(); if (now - t.t > 500) return;
      if (now - last < 320) { last = 0; const [x, y] = loc([t.x, t.y]), v = A.view(), z = Math.min(500, v.z * 2); A.move({ x: x - (x - v.x) * z / v.z, y: y - (y - v.y) * z / v.z, z }); A.redraw(); return; }
      last = now; pick(hit(t.x, t.y));
    };
    host.addEventListener('pointerup', up, true); host.addEventListener('pointercancel', up, true);
    ['click', 'dblclick', 'contextmenu', 'mousedown', 'mousemove', 'mouseup', 'pointerover', 'pointerenter', 'dragover', 'drop'].forEach(ev => host.addEventListener(ev, e => { if (mine(e)) stop(e); }, true));
  }
  // Finger treffen ungenau: erst genau unter dem Finger, dann im Umkreis suchen
  function hit(x, y) { for (const r of [0, 9, 18]) for (let i = 0; i < (r ? 8 : 1); i++) { const a = i * Math.PI / 4; for (const el of document.elementsFromPoint(x + r * Math.cos(a), y + r * Math.sin(a))) { if (!A.svg.contains(el)) continue; const id = A.hit(el); if (id) return id; } } return null; }

  function mount(a) {
    A = a; const mk = (t, c) => { const e = document.createElement(t); e.className = c; document.body.appendChild(e); return e; };
    bar = mk('nav', 'plv-bar'); bar.setAttribute('aria-label', 'Aktionen'); top = mk('div', 'plv-top'); sheet = mk('section', 'plv-sheet'); sheet.hidden = true;
    bar.onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; const k = b.dataset.b; if (k === 'list' || k === 'layers') return mode === k ? close() : show(k); if (k === 'fit') { A.fit(); A.redraw(); return; } const x = A.buttons().find(z => z.k === k); if (x) { close(); Promise.resolve(x.run()).then(update, update); update(); } };
    sheet.addEventListener('click', e => { if (e.target.closest('[data-x]')) return close(); const r = e.target.closest('.plv-r'); if (r) pick(r.dataset.id, true); });
    sheet.addEventListener('input', e => { if (e.target.type === 'search') { q = e.target.value; sheet.querySelector('.plv-l').innerHTML = rows(); } });
    sheet.addEventListener('change', e => { if (e.target.dataset.l) A.setLayer(e.target.dataset.l, e.target.checked); });
    gestures(A.svg); update(); const f = () => setTimeout(() => { A.fit(); A.redraw(); }, 150); f();
    window.addEventListener('orientationchange', f);
  }
  window.PLVIEW = { mount, update: () => A && update(), pick: id => A && pick(id), refresh: () => { if (A && mode === 'info') { if (A.info(cur)) A.select(cur); else close(); } } };
})();
