/* Beschallung (Modul): Pegelkarte, Optimierer und Bericht für Lautsprecher im Hallenplan. Rechnet nur auf Knopfdruck (im Hintergrund). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), AC = window.AC, PL = window.PL;
  const PID = new URLSearchParams(location.search).get('id');
  const uid = () => Math.random().toString(36).slice(2, 10), r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, rad = d => d * Math.PI / 180;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const de = (v, d = 1) => v == null || isNaN(v) ? '–' : (+v).toLocaleString('de-DE', { maximumFractionDigits: d });
  const svg = $('#ac-svg'), world = $('#ac-world'), stage = $('#pl-stage');
  let plan = null, pdata = { objects: [], floors: [{ id: 'f0', name: 'EG' }], bg: [] };
  const DEF = () => ({ spk: [], aud: [], set: { band: 0, view: 'dir', cell: 0.5, ear: 1.7, coh: 'auto', cone: true, heat: true, only: false, inside: true },
    vars: [], prices: {}, budget: 0, hall: { st: 'empty', rt: 2, h: 8, area: 0 }, tgt: { use: 'mixed', T: 100, crest: 12, lf: 3, haas: 8, slope: -2.5 },
    perm: { pan: true, tilt: true, gain: true, delay: true, pol: false, filt: true, pos: false, roll: false, rollR: 90, panR: 30, tiltR: 20, gainMin: 15, posR: 2, zR: 0, reserve: 6 } });
  let ac = DEF();
  let pickCb = null, pickCancel = null, sels = new Set(), tool = 'select', place = null, drag = null, temp = null, view = { x: 300, y: 200, z: 20 }, hist = [], saveT = 0, spaceDown = false, baseSvg = '', baseOver = '', mouse = null;
  let calc = null, heat = null, busy = null, worker = null, bgCache = {};
  const S = () => ac.set, mdl = id => AC.byId(id), one = () => sels.size === 1 ? [...sels][0] : null;
  const floorId = () => S().floor || pdata.floors[0].id;
  const scr2w = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - view.x) / view.z, (e.clientY - r.top - view.y) / view.z]; };
  const syncBox = a => { const xs = a.pts.map(p => p[0]), ys = a.pts.map(p => p[1]); a.x = Math.min(...xs); a.y = Math.min(...ys); a.w = Math.max(...xs) - a.x; a.h = Math.max(...ys) - a.y; };
  const ensurePts = a => { if (!a.pts || a.pts.length < 3) a.pts = [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]]; syncBox(a); return a; };
  const fixAud = () => ac.aud.forEach(ensurePts);
  const audZ = () => ac.aud.filter(a => a.t !== 'stage'), stgZ = () => ac.aud.filter(a => a.t === 'stage');
  const roleName = { main: 'Main', fill: 'Fill / Delay', sub: 'Sub', mon: 'Monitor' }, roleOf = s => AC.roleOf(s);
  const short = m => m.name.replace('Ingenia ', '').replace('DVX ', '').replace(' (Wedge)', '').replace(' (B·Hype 12 quer)', '');
  function names() { const cnt = {}, out = {}; ac.spk.forEach(s => { const m = mdl(s.m); cnt[s.m] = (cnt[s.m] || 0) + 1; out[s.id] = s.name || (m ? short(m) : '?') + ' ' + cnt[s.m]; }); return out; }

  // ---------- Laden / Speichern ----------
  async function load() {
    plan = await api.get('/api/plans/' + PID); pdata = Object.assign(pdata, plan.data || {}); pdata.floors = (pdata.floors && pdata.floors.length) ? pdata.floors : [{ id: 'f0', name: 'EG' }];
    if (!window.PLVIEW) try { const mods = await api.get('/api/projects/' + plan.project_id + '/modules'); if (!(mods.booked || []).includes('acoustics')) { try { await api.post('/api/projects/' + plan.project_id + '/modules', { module: 'acoustics' }); showToast('Modul „Beschallung“ wurde dem Projekt hinzugefügt', 'success'); } catch (e) { return notBooked(); } } } catch (e) { /* ohne Prüfung weiter */ }
    const r = await api.get('/api/plans/' + PID + '/acoustics');
    if (r.data && r.data.spk) { const d = DEF(); ac = Object.assign(d, r.data, { prices: r.data.prices || {}, vars: r.data.vars || [] }, { set: Object.assign(d.set, r.data.set || {}), hall: Object.assign(d.hall, r.data.hall || {}), tgt: Object.assign(d.tgt, r.data.tgt || {}), perm: Object.assign(d.perm, r.data.perm || {}) }); delete ac.set.g; fixAud(); }
    $('#ac-name').value = plan.name || 'Plan'; $('#ac-back').href = '/planner.html?id=' + encodeURIComponent(PID);
    WorkNav.mount($('#wn'), { pid: PID, projectId: plan.project_id, projectName: plan.project_name, name: plan.name, here: 'acoustics', beforeLeave: () => new Promise(r => { clearTimeout(saveT); putNow().catch(() => 0).then(r); }) });
    $('#ac-back').textContent = '‹ Hallenplan'; document.title = 'Beschallung – ' + (plan.name || 'Plan');
    $('#ac-defs').innerHTML = PL.DEFS; buildBase(); fit(); hist = [JSON.stringify(ac)]; buildLib(); buildTools(); renderAll();
  }
  function notBooked() {
    stage.innerHTML = `<div class="empty-state" style="padding:60px;text-align:center"><h3>Das Modul „Beschallung“ ist für dieses Projekt nicht gebucht.</h3><p>Es lässt sich in der Modul-Galerie des Projekts hinzufügen.</p><p><button class="btn btn-primary" id="ac-book">Modul jetzt buchen</button> <a class="btn btn-ghost" href="/planner.html?id=${encodeURIComponent(PID)}">Zurück zum Plan</a></p></div>`;
    $('#ac-book').onclick = async () => { try { await api.post('/api/projects/' + plan.project_id + '/modules', { module: 'acoustics' }); location.reload(); } catch (e) { showToast(e.message || 'Fehler', 'error'); } };
  }
  const markSaved = t => { $('#ac-save').textContent = t; };
  const putNow = () => window.PLVIEW ? Promise.resolve() : api.put('/api/plans/' + PID + '/acoustics', { data: ac });
  // model = true: Änderung am Modell, die Karte wird "veraltet"
  function syncStacks() { ac.spk.forEach(s => { if (!s.on) return; if (!ac.spk.some(q => q.id === s.on && !q.on)) { delete s.on; return; } const q = AC.stackPos(s, ac.spk); s.x = r2(q[0]); s.y = r2(q[1]); s.z = r2(q[2]); }); }
  function commit(model = true) {
    syncStacks();
    const s = JSON.stringify(ac); if (hist[hist.length - 1] !== s) { hist.push(s); if (hist.length > 80) hist.shift(); }
    if (model && calc) calc.stale = true; staleUI();
    clearTimeout(saveT); markSaved('Ungespeichert …'); saveT = setTimeout(async () => { try { await putNow(); markSaved('Gespeichert'); } catch (e) { markSaved('Fehler beim Speichern'); } }, 700);
  }
  function undo() { if (hist.length < 2) return; hist.pop(); ac = JSON.parse(hist[hist.length - 1]); fixAud(); sels = new Set([...sels].filter(i => ac.spk.some(s => s.id === i) || ac.aud.some(a => a.id === i))); if (calc) calc.stale = true; buildTools(); renderAll(); clearTimeout(saveT); saveT = setTimeout(() => putNow().then(() => markSaved('Gespeichert')), 700); }
  async function toPlan() { await new Promise(r => { clearTimeout(saveT); putNow().catch(() => 0).then(r); }); WorkNav.go('/planner.html?id=' + encodeURIComponent(PID)); }

  // ---------- Plan (nur lesen) ----------
  const REP_LAYERS = [['hintergrund', 'Plan-Grundlage (Import)'], ['gelaende', 'Gelände und Halle'], ['buehne', 'Bühne'], ['ton', 'Ton'], ['licht', 'Licht'], ['netzwerk', 'Netzwerk'], ['video', 'Video'], ['strom', 'Strom'], ['bestuhlung', 'Bestuhlung'], ['beschr', 'Beschriftungen und Text'], ['notiz', 'Maße und Marker']];
  const layerOfO = o => (PL.MAP[o.lib] && (o.layer || PL.MAP[o.lib].layer)) || 'notiz';
  function buildBase(exp, hide) {
    hide = hide || new Set();
    PL.seat.flags = { row: false, seat: false, tab: false, name: false, dim: false };
    const fl = floorId(), on = o => (o.fl || pdata.floors[0].id) === fl;
    PL.seat.cuts = (pdata.objects || []).filter(q => on(q) && ['seatcut', 'escape', 'wall', 'glasswall'].includes(q.lib)).map(q => ({ x: q.x, y: q.y, w: q.w, h: q.h, r: q.r || 0 }));
    let h = (hide.has('hintergrund') ? [] : (pdata.bg || []).filter(on)).map(b => `<g transform="translate(${b.x} ${b.y}) rotate(${b.r || 0})" opacity="${b.op != null ? b.op : .5}"><image href="${esc(exp && bgCache[b.src] || b.src)}" x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}" preserveAspectRatio="none"/></g>`).join('');
    const objs = (pdata.objects || []).filter(o => on(o) && !hide.has(layerOfO(o))), rank = o => { const l = PL.MAP[o.lib] || {}; return l.z === 0 ? 0 : (o.lib === 'wall' || o.lib === 'glasswall') ? 1 : 2; };
    let ov = ''; objs.sort((a, b) => rank(a) - rank(b)).forEach(o => {
      const l = PL.MAP[o.lib]; if (!l) return; const fx = o.fx === true ? ' scale(-1 1)' : '', fy = o.fy ? ' scale(1 -1)' : '';
      const body = l.text ? `<text font-size="${o.h || .5}" text-anchor="middle" dominant-baseline="central" fill="#333">${esc(o.label || '')}</text>` : l.gen ? l.gen(o) : l.draw(o.w, o.h);
      const t = `<g opacity="${l.text ? 1 : .85}" transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})${fx}${fy}" pointer-events="none">${body}</g>`;
      if (rank(o) === 0) h += t; else ov += t;
    });
    if (exp) return [h, ov]; baseSvg = h; baseOver = ov;
  }
  function hallBounds() {
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; const fl = floorId();
    (pdata.objects || []).filter(o => (o.fl || pdata.floors[0].id) === fl && PL.MAP[o.lib] && !PL.MAP[o.lib].text && ['wall', 'glasswall'].includes(o.lib)).forEach(o => { const r = Math.max(o.w || 0, o.h || 0) / 2; x1 = Math.min(x1, o.x - r); y1 = Math.min(y1, o.y - r); x2 = Math.max(x2, o.x + r); y2 = Math.max(y2, o.y + r); });
    return x1 > x2 ? null : { x1, y1, x2, y2 };
  }
  function bounds(hide) {
    hide = hide || new Set();
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; const add = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
    const fl = floorId(); (pdata.objects || []).filter(o => (o.fl || pdata.floors[0].id) === fl && PL.MAP[o.lib] && !PL.MAP[o.lib].text && !hide.has(layerOfO(o))).forEach(o => { const r = Math.max(o.w || 0, o.h || 0) / 2; add(o.x - r, o.y - r); add(o.x + r, o.y + r); });
    (hide.has('hintergrund') ? [] : pdata.bg || []).forEach(b => { add(b.x - b.w / 2, b.y - b.h / 2); add(b.x + b.w / 2, b.y + b.h / 2); });
    ac.aud.forEach(a => { add(a.x, a.y); add(a.x + a.w, a.y + a.h); }); ac.spk.forEach(s => add(s.x, s.y));
    if (x1 > x2) { x1 = 0; y1 = 0; x2 = 30; y2 = 20; } return { x1, y1, x2, y2 };
  }
  function fit() { const b = bounds(), r = svg.getBoundingClientRect(), w = Math.max(5, b.x2 - b.x1) + 4, h = Math.max(5, b.y2 - b.y1) + 4; view.z = Math.min(r.width / w, r.height / h, 80); view.x = r.width / 2 - (b.x1 + b.x2) / 2 * view.z; view.y = r.height / 2 - (b.y1 + b.y2) / 2 * view.z; }

  // ---------- Rechnen (nur auf Knopfdruck, im Hintergrund) ----------
  const hallArea = () => { if (+ac.hall.area > 0) return +ac.hall.area; if (roomOk()) return roomOk().area; const b = hallBounds(); return b ? Math.round((b.x2 - b.x1) * (b.y2 - b.y1) * .85) : 400; };
  const audArea = () => audZ().reduce((a, z) => a + AC.zoneArea(z), 0);
  const hallCfg = () => ({ st: ac.hall.st, rt: +ac.hall.rt || 2, h: +ac.hall.h || 8, area: hallArea(), aud: audArea() });
  // Wände aus dem Plan als Strecken (Mittellinie) mit Dämmung in dB
  function wallList() {
    const fl = floorId(), out = []; (pdata.objects || []).filter(o => (o.fl || pdata.floors[0].id) === fl && (o.lib === 'wall' || o.lib === 'glasswall')).forEach(o => {
      const lenAlongW = o.w >= o.h, L = lenAlongW ? o.w : o.h, a = rad((o.r || 0) + (lenAlongW ? 0 : 90)), c = Math.cos(a) * L / 2, sn = Math.sin(a) * L / 2;
      out.push({ ax: o.x - c, ay: o.y - sn, bx: o.x + c, by: o.y + sn, tl: o.lib === 'glasswall' ? 22 : 30 });
    }); return out;
  }
  // Raum aus Wänden, Türen, Toren und Fenstern: Raster, Flutung von den Lautsprechern aus. Geschlossen = erreicht den Rand nicht.
  const BARRIER = ['wall', 'glasswall', 'door', 'doorA', 'doorD', 'doorS', 'doorG', 'win1', 'win2'];
  let roomKey = '', roomRes = null;
  function roomInfo() {
    const fl = floorId(), bs = (pdata.objects || []).filter(o => (o.fl || pdata.floors[0].id) === fl && BARRIER.includes(o.lib));
    if (!bs.some(o => o.lib === 'wall' || o.lib === 'glasswall')) return roomRes = null;
    const seeds = ac.spk.map(q => [q.x, q.y]).concat(audZ().map(a => [a.x + a.w / 2, a.y + a.h / 2])); if (!seeds.length) return roomRes = null;
    const key = JSON.stringify([bs.map(o => [o.lib, o.x, o.y, o.w, o.h, o.r]), seeds.map(q => [Math.round(q[0]), Math.round(q[1])])]); if (key === roomKey) return roomRes; roomKey = key;
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; bs.forEach(o => { const r = Math.hypot(o.w || 0, o.h || 0) / 2; x1 = Math.min(x1, o.x - r); y1 = Math.min(y1, o.y - r); x2 = Math.max(x2, o.x + r); y2 = Math.max(y2, o.y + r); }); seeds.forEach(q => { x1 = Math.min(x1, q[0]); y1 = Math.min(y1, q[1]); x2 = Math.max(x2, q[0]); y2 = Math.max(y2, q[1]); });
    x1 -= 2; y1 -= 2; x2 += 2; y2 += 2; const cell = Math.max(.2, Math.sqrt((x2 - x1) * (y2 - y1) / 250000)), cols = Math.ceil((x2 - x1) / cell), rows = Math.ceil((y2 - y1) / cell), blk = new Uint8Array(cols * rows);
    bs.forEach(o => { const al = o.w >= o.h, L = Math.max(o.w, o.h), T = Math.max(Math.min(o.w, o.h), .25) / 2 + cell * .6, a = rad((o.r || 0) + (al ? 0 : 90)), ca = Math.cos(a), sa = Math.sin(a), R = L / 2 + T, i0 = Math.max(0, Math.floor((o.x - R - x1) / cell)), i1 = Math.min(cols - 1, Math.floor((o.x + R - x1) / cell)), j0 = Math.max(0, Math.floor((o.y - R - y1) / cell)), j1 = Math.min(rows - 1, Math.floor((o.y + R - y1) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x1 + (i + .5) * cell - o.x, dy = y1 + (j + .5) * cell - o.y, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca; if (Math.abs(lx) <= L / 2 + cell * .3 && Math.abs(ly) <= T) blk[j * cols + i] = 1; } });
    const mask = new Uint8Array(cols * rows), q = new Int32Array(cols * rows); let h = 0, t = 0, leak = false;
    const push = k => { if (!blk[k] && !mask[k]) { mask[k] = 1; q[t++] = k; } };
    seeds.forEach(sd => { let i = Math.floor((sd[0] - x1) / cell), j = Math.floor((sd[1] - y1) / cell); if (i < 0 || j < 0 || i >= cols || j >= rows) return; if (blk[j * cols + i]) { let f = false; for (let r = 1; r <= 4 && !f; r++) for (let dj = -r; dj <= r && !f; dj++) for (let di = -r; di <= r && !f; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < cols && jj < rows && !blk[jj * cols + ii]) { i = ii; j = jj; f = true; } } } push(j * cols + i); });
    while (h < t) { const k = q[h++], i = k % cols, j = (k - i) / cols; if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) { leak = true; } if (i > 0) push(k - 1); if (i < cols - 1) push(k + 1); if (j > 0) push(k - cols); if (j < rows - 1) push(k + cols); }
    const bn = $('#pl-banner'); if (bn) { bn.hidden = !leak; bn.textContent = leak ? 'Der Raum ist nicht geschlossen (Lücke in Wänden oder Türen). Die Karte rechnet vorläufig mit der Hallenbox. Im Hallenplan Wände schließen, Türen setzen.' : ''; }
    if (leak) return roomRes = { closed: false };
    let n = 0, bx1 = 1e9, by1 = 1e9, bx2 = -1e9, by2 = -1e9; for (let k = 0; k < mask.length; k++) if (mask[k]) { n++; const i = k % cols, j = (k - i) / cols; bx1 = Math.min(bx1, i); bx2 = Math.max(bx2, i); by1 = Math.min(by1, j); by2 = Math.max(by2, j); }
    return roomRes = { closed: true, x: x1, y: y1, cell, cols, rows, mask, area: Math.round(n * cell * cell), rect: { x1: x1 + bx1 * cell, y1: y1 + by1 * cell, x2: x1 + (bx2 + 1) * cell, y2: y1 + (by2 + 1) * cell } };
  }
  const roomOk = () => { const r = roomInfo(); return r && r.closed ? r : null; };
  const cfg = () => ({ cal: ac.cal, walls: wallList(), room: roomOk(), hallRect: roomOk() ? roomOk().rect : hallBounds(), g: 0, crest: +ac.tgt.crest, coh: S().coh === 'auto' ? undefined : S().coh, hall: hallCfg() });
  // Raster auf mehrere Worker (je ein Kern) verteilen und zusammensetzen
  let pool = [];
  function gridPar(msg) {
    const g = msg.g, N = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1, Math.floor(g.rows / 24)));
    if (N < 2 || typeof Worker === 'undefined') return null;
    return new Promise((resolve, reject) => {
      const n = g.cols * g.rows, res = { fields: {}, dfields: {}, dr: new Float32Array(n) }; let left = N, dead = false; pool = [];
      const fail = e => { if (dead) return; dead = true; pool.forEach(w => w.terminate()); pool = []; reject(e); };
      for (let q = 0; q < N; q++) {
        const j0 = Math.round(q * g.rows / N), j1 = Math.round((q + 1) * g.rows / N); let w; try { w = new Worker('/js/acoustics-worker.js'); } catch (e) { return fail(e); } pool.push(w);
        w.onmessage = ev => { const d = ev.data; if (d.type === 'err') return fail(new Error(d.msg)); const off = j0 * g.cols;
          for (const f in d.fields) { (res.fields[f] = res.fields[f] || new Float32Array(n)).set(d.fields[f], off); (res.dfields[f] = res.dfields[f] || new Float32Array(n)).set(d.dfields[f], off); }
          res.dr.set(d.dr, off); w.terminate(); if (!dead && --left === 0) { pool = []; resolve(res); } };
        w.onerror = () => fail(new Error('Worker-Fehler')); w.postMessage(Object.assign({}, msg, { g: Object.assign({}, g, { j0, j1 }) }));
      }
    });
  }
  // Zuerst auf dem Server rechnen lassen (alle Server-Kerne), sonst im Browser
  async function gridServer(msg) {
    const room = msg.cfg.room, cfgS = Object.assign({}, msg.cfg);
    if (room && room.closed) { let bin = ''; const m = room.mask; for (let i = 0; i < m.length; i += 8192) bin += String.fromCharCode.apply(null, m.subarray(i, i + 8192)); cfgS.room = Object.assign({}, room, { mask: undefined, maskB64: btoa(bin) }); }
    const r = await fetch('/api/acoustics/grid', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('wawi_token') }, body: JSON.stringify({ spk: msg.spk, cfg: cfgS, g: msg.g }) });
    if (!r.ok) throw new Error('Server-Berechnung nicht verfügbar');
    const all = new Float32Array(await r.arrayBuffer()), n = msg.g.cols * msg.g.rows, keys = [0].concat(AC.BANDS), fields = {}, dfields = {};
    keys.forEach((k, i) => { fields[k] = all.slice(i * n, (i + 1) * n); dfields[k] = all.slice((keys.length + i) * n, (keys.length + i + 1) * n); });
    return { fields, dfields, dr: all.slice(keys.length * 2 * n, (keys.length * 2 + 1) * n) };
  }
  function job(msg, onProg) {
    if (msg.type === 'grid') return gridServer(msg).catch(() => { const p = gridPar(msg); return p ? p.catch(() => job1(msg, onProg)) : job1(msg, onProg); });
    return job1(msg, onProg);
  }
  function job1(msg, onProg) {
    return new Promise((resolve, reject) => {
      const inline = () => { try { if (msg.type === 'grid') { const r = AC.grid(AC.prep(msg.spk, msg.cfg), msg.g); resolve({ fields: r.fields, dfields: r.dfields, dr: r.dr }); } else resolve(AC.optimize(msg.inp, onProg)); } catch (e) { reject(e); } };
      try { worker = new Worker('/js/acoustics-worker.js'); } catch (e) { return setTimeout(inline, 20); }
      const w = worker; w.onmessage = ev => { const d = ev.data; if (d.type === 'prog') onProg && onProg(d.p, d.m); else { w.terminate(); if (worker === w) worker = null; if (d.type === 'err') reject(new Error(d.msg)); else resolve(d.type === 'opt' ? d.r : d); } };
      w.onerror = () => { w.terminate(); if (worker === w) worker = null; setTimeout(inline, 20); }; w.postMessage(msg);
    });
  }
  function setBusy(t) { busy = t; $('#ac-busy').hidden = !t; $('#ac-busy-t').textContent = t || ''; staleUI(); }
  function staleUI() {
    const b = $('#t-calc'), chip = $('#t-stale'); if (!b) return; const need = !calc || calc.stale;
    b.className = 'btn btn-sm ' + (need ? 'btn-primary' : 'btn-secondary'); b.disabled = !!busy;
    chip.textContent = !ac.spk.length ? 'Lautsprecher platzieren' : !calc ? 'Noch nicht berechnet' : calc.stale ? 'Karte veraltet – neu berechnen' : 'Berechnet ' + new Date(calc.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    chip.className = 'ac-chip' + (need && ac.spk.length ? ' warn' : '');
  }
  async function calcNow() {
    if (busy || !ac.spk.length) return; setBusy('Berechne Karte …');
    try {
      const b = roomOk() ? roomOk().rect : bounds(), m = 4, x1 = b.x1 - m, y1 = b.y1 - m, W = b.x2 + m - x1, H = b.y2 + m - y1, cell = Math.max(+S().cell || .5, Math.sqrt(W * H / 30000)), cols = Math.max(2, Math.ceil(W / cell)), rows = Math.max(2, Math.ceil(H / cell));
      const g = { x: x1, y: y1, cell, cols, rows, ze: +S().ear || 1.7 }, r = await job({ type: 'grid', spk: ac.spk, cfg: cfg(), g });
      calc = { g, fields: r.fields, dfields: r.dfields, dr: r.dr, at: Date.now(), stale: false, hall: hallCfg(), cfg: cfg(), spk: JSON.parse(JSON.stringify(ac.spk)), aud: JSON.parse(JSON.stringify(ac.aud)) };
    } catch (e) { showToast(e.message || 'Berechnung fehlgeschlagen', 'error'); }
    setBusy(null); renderAll();
  }
  // Statistik über die Publikumsflächen aus einem Raster
  function audStats(band, dr, dir) {
    if (!calc) return null; const f = dr ? calc.dr : (dir ? calc.dfields : calc.fields)[band], g = calc.g, v = [], Z = calc.aud.filter(a => a.t !== 'stage');
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) { const x = g.x + (i + .5) * g.cell, y = g.y + (j + .5) * g.cell; if (Z.some(a => AC.inZone(a, x, y))) v.push(f[j * g.cols + i]); }
    return AC.stats(v);
  }
  function buildHeat(band, vw, only, smooth) {
    if (!calc) return null; const g = calc.g, f = vw === 'dr' ? calc.dr : (vw === 'dir' ? calc.dfields : calc.fields)[band], inAud = (x, y) => calc.aud.some(a => a.t !== 'stage' && AC.inZone(a, x, y));
    const st = audStats(band, vw === 'dr', vw === 'dir'); let pool = []; if (!st) { const t = Array.from(f).sort((a, b) => a - b); pool = t.slice(0, Math.floor(t.length * .98)); }
    const mean = st ? st.me : pool.reduce((a, c) => a + c, 0) / (pool.length || 1), hi = st ? Math.ceil(Math.max(st.mx, mean + 6) / 3) * 3 : Math.ceil(Math.max(...pool) / 3) * 3, lo = hi - 30;
    const cv = document.createElement('canvas'); cv.width = g.cols; cv.height = g.rows; const cx = cv.getContext('2d'), im = cx.createImageData(g.cols, g.rows);
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
      const k = j * g.cols + i; let a = 175; if (S().inside && calc.cfg && calc.cfg.room) { if (!AC.inRoom(calc.cfg.room, g.x + (i + .5) * g.cell, g.y + (j + .5) * g.cell)) a = 0; } else if (S().inside && calc.cfg && calc.cfg.hallRect) { const R = calc.cfg.hallRect, cx0 = g.x + (i + .5) * g.cell, cy0 = g.y + (j + .5) * g.cell; if (cx0 < R.x1 || cx0 > R.x2 || cy0 < R.y1 || cy0 > R.y2) a = 0; } if (only && calc.aud.length && !inAud(g.x + (i + .5) * g.cell, g.y + (j + .5) * g.cell)) a = 0;
      const c = vw === 'dev' ? devColor(f[k] - mean) : vw === 'dr' ? jet((f[k] + 15) / 25) : jet((f[k] - lo) / 30); im.data[k * 4] = c[0]; im.data[k * 4 + 1] = c[1]; im.data[k * 4 + 2] = c[2]; im.data[k * 4 + 3] = a;
    }
    cx.putImageData(im, 0, 0); let out = cv; if (smooth) { const sc = Math.max(1, Math.min(Math.round(g.cell / .08), Math.floor(2400 / Math.max(g.cols, g.rows)))); if (sc > 1) { out = document.createElement('canvas'); out.width = g.cols * sc; out.height = g.rows * sc; const o = out.getContext('2d'); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(cv, 0, 0, out.width, out.height); } } return { url: out.toDataURL(), x: g.x, y: g.y, w: g.cols * g.cell, h: g.rows * g.cell, hi, lo, vw, mean, st, band };
  }
  function jet(t) { t = Math.max(0, Math.min(1, t)); const st = [[0, [38, 70, 160]], [.25, [40, 160, 220]], [.5, [60, 190, 90]], [.72, [245, 220, 50]], [.88, [245, 130, 40]], [1, [215, 40, 40]]]; for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const [a, ca] = st[i - 1], [b, cb] = st[i], k = (t - a) / (b - a); return ca.map((c, n) => c + (cb[n] - c) * k); } return st[5][1]; }
  function devColor(d) { const a = Math.abs(d); if (a <= 3) return [70, 190, 100]; const t = Math.min(1, (a - 3) / 6); return d > 0 ? [70 + 175 * t, 190 - 130 * t, 100 - 60 * t] : [70 - 30 * t, 190 - 60 * t, 100 + 130 * t]; }
  const bandName = b => +b ? (b >= 1000 ? b / 1000 + ' kHz' : b + ' Hz') : 'Breitband dB(A)';
  const gradOf = vw => vw === 'dev' ? 'linear-gradient(90deg,#2d78d6,#46be64 40%,#46be64 60%,#f55a2a)' : 'linear-gradient(90deg,#2646a0,#28a0dc,#3cbe5a,#f5dc32,#f58228,#d72828)';
  const legendInfo = h => h.vw === 'dr' ? { t: 'Direkt zu Hall, 1 kHz', a: ['-15 dB', '0 dB', '+10 dB'] } : h.vw === 'dev' ? { t: bandName(h.band) + ' · Abweichung vom Mittel', a: ['-9 dB', '±3 grün', '+9 dB'] } : { t: bandName(h.band) + (h.vw === 'dir' ? ' · nur Direktschall, ohne Hallfeld' : ' · Dauerpegel'), a: [h.lo + ' dB', (h.lo + 15) + '', h.hi + ' dB'] };

  // ---------- Zeichnen ----------
  const fs = (b, px) => Math.max(b, px / view.z);
  function spkSvg(s, ex) {
    const m = mdl(s.m); if (!m) return ''; const d3 = m.dim.split('×').map(parseFloat), w = Math.max(.25, d3[0] / 1000), d = Math.max(.2, d3[2] / 1000), on = !ex && sels.has(s.id), col = m.t === 'sub' ? '#7c3aed' : m.t === 'mon' ? '#d97706' : '#1f2937', nm = names()[s.id];
    let h = '';
    if (S().cone && m.t !== 'sub' && !ex) { const R = 18, h0 = m.h / 2, pts = [[s.x, s.y]]; for (let k = 0; k <= 12; k++) { const a = rad((s.r || 0) - h0 + 2 * h0 * k / 12); pts.push([s.x + Math.sin(a) * R, s.y - Math.cos(a) * R]); } h += `<polygon class="ac-cone" points="${pts.map(p => p.map(r2).join(',')).join(' ')}"/>`; }
    h += `<g class="ac-spk" data-id="${s.id}" transform="translate(${s.x} ${s.y}) rotate(${s.r || 0})" opacity="${s.mute ? .35 : 1}"><rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" rx=".04" fill="${col}" stroke="${on ? '#2563eb' : '#fff'}" stroke-width="${on ? 3 : 1.5}" vector-effect="non-scaling-stroke"/><path d="M${-w / 2} ${-d / 2} L0 ${-d / 2 - Math.max(.18, w * .4)} L${w / 2} ${-d / 2}Z" fill="${col}" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/></g>`;
    h += `<text class="ac-lbl" x="${s.x}" y="${s.y + Math.max(d, w) / 2 + fs(.3, 12)}" font-size="${fs(.28, 11)}" text-anchor="middle">${esc(nm)}${(s.n || 1) > 1 ? ' ×' + s.n : ''}${s.lock ? ' 🔒' : ''}</text>`;
    if (on && one()) { const hr = 22 / view.z, L = Math.max(d, w) / 2 + .2 + hr, a = rad(s.r || 0); h += `<line x1="${s.x}" y1="${s.y}" x2="${s.x + Math.sin(a) * L}" y2="${s.y - Math.cos(a) * L}" stroke="#2563eb" stroke-width="1" vector-effect="non-scaling-stroke"/><circle data-rot="${s.id}" cx="${s.x + Math.sin(a) * L}" cy="${s.y - Math.cos(a) * L}" r="${6 / view.z}" fill="#fff" stroke="#2563eb" stroke-width="2" vector-effect="non-scaling-stroke" style="cursor:grab"/>`; }
    return h;
  }
  const audSvg = (a, ex) => {
    ensurePts(a); const on = !ex && sels.has(a.id); let h = `<polygon class="ac-aud ${a.t === 'stage' ? 'stage' : ''}" data-aud="${a.id}" points="${a.pts.map(p => p.join(',')).join(' ')}" ${on ? 'style="stroke:#2563eb;stroke-width:2.5px"' : ''}/>`;
    if (on && one()) { const r = 6 / view.z; a.pts.forEach((p, i) => { const q = a.pts[(i + 1) % a.pts.length]; h += `<circle class="ac-mid" data-mid="${a.id}:${i}" cx="${r2((p[0] + q[0]) / 2)}" cy="${r2((p[1] + q[1]) / 2)}" r="${r * .75}"/>`; }); a.pts.forEach((p, i) => { h += `<circle class="ac-vert" data-v="${a.id}:${i}" cx="${p[0]}" cy="${p[1]}" r="${r}"/>`; }); }
    return h;
  };
  function renderAll() {
    syncStacks();
    heat = calc && S().heat ? buildHeat(+S().band || 0, S().view, S().only) : null;
    world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`);
    let h = baseSvg; if (heat) h += `<image href="${heat.url}" opacity="${calc.stale ? .4 : 1}" x="${heat.x}" y="${heat.y}" width="${heat.w}" height="${heat.h}" preserveAspectRatio="none" pointer-events="none"/>`;
    h += baseOver + ac.aud.map(a => audSvg(a)).join('') + ac.spk.map(s => spkSvg(s)).join('') + (window.RFUI ? RFUI.marks(false, !!heat) : ''); if (temp) h += temp; world.innerHTML = h; legend(); renderPanel(); scaleBar(); staleUI();
  }
  function legend() { const el = $('#ac-legend'); if (!heat) { el.hidden = true; return; } el.hidden = false; const li = legendInfo(heat); el.innerHTML = `<b>${li.t}</b><div class="bar" style="background:${gradOf(heat.vw)}"></div><div class="row"><span>${li.a[0]}</span><span>${li.a[1]}</span><span>${li.a[2]}</span></div>`; }
  function scaleBar() { const nice = [.5, 1, 2, 5, 10, 20, 50].find(m => m * view.z >= 70) || 100; $('#pl-scale').innerHTML = `<i style="width:${nice * view.z}px"></i>${nice} m`; }

  // ---------- Bedienung links / oben ----------
  function buildLib() {
    const grp = [['top', 'Tops'], ['sub', 'Subwoofer'], ['mon', 'Monitore (Wedges)']];
    $('#ac-lib').innerHTML = grp.map(([t, n]) => `<div class="ac-h">${n}</div>` + AC.SPK.filter(m => m.t === t).map(m => `<button type="button" class="ac-m ${place === m.id ? 'on' : ''}" data-m="${m.id}"><b>${esc(m.name)}</b><span>${m.spl} dB max · ${m.t === 'sub' ? 'ab ' + m.f10 + ' Hz' : m.h + '° × ' + (m.vu + m.vd) + '°'} · ${m.drv}</span></button>`).join('')).join('') + `<div class="pl-hint">Modell wählen, dann in den Plan klicken. Umschalt hält das Werkzeug für mehrere Lautsprecher.</div>` + (window.RFUI ? RFUI.lib() : '');
  }
  const opt = (arr, v) => arr.map(([k, n]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${n}</option>`).join('');
  function buildTools() {
    const fl = pdata.floors.length > 1 ? `<label class="pl-chk">Etage<select class="form-input pl-wt" id="t-floor">${opt(pdata.floors.map(f => [f.id, f.name]), floorId())}</select></label>` : '';
    // Werkzeuge stehen links in der Leiste (wie im Hallenplan), oben nur Berechnen, Optimieren und die Ansicht
    const RI = { select: '<path d="M6 3l12 9-5.5 1.2L10 19z"/>', hand: '<path d="M8 12V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7a7 7 0 01-7 7h-.5a6 6 0 01-5-2.7L3 14a1.5 1.5 0 012.6-1.5L8 15"/>',
      aud: '<circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><path d="M3.5 18a4.5 4.5 0 019 0M11.5 18a4.5 4.5 0 019 0"/>', stage: '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M6 16v3M18 16v3"/>', subline: '<path d="M4 18L20 6"/><circle cx="4" cy="18" r="1.8"/><circle cx="20" cy="6" r="1.8"/>',
      fit: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><rect x="9" y="9" width="6" height="6"/>', lib: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>', panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>' };
    const rb = (id, n, h, isTool) => `<button type="button" class="pl-rt ${isTool && tool === id ? 'on' : ''}" ${isTool ? `data-tool="${id}"` : `data-ra="${id}"`} title="${n}${h ? ' (' + h + ')' : ''}" aria-label="${n}"><svg viewBox="0 0 24 24">${RI[id]}</svg>${h && h.length === 1 ? `<b>${h}</b>` : ''}</button>`;
    const rail = $('#pl-rail');
    if (rail) rail.innerHTML = rb('select', 'Auswählen', 'V', 1) + rb('hand', 'Verschieben', 'Leertaste', 1) + rb('aud', 'Publikumsfläche aufziehen', 'A', 1) + rb('stage', 'Bühnenbereich für Monitore', 'S', 1) + rb('subline', 'Sub-Linie: wo die Subs stehen dürfen', 'L', 1) + '<span class="pl-rsep"></span>' + rb('fit', 'Alles zeigen', 'F') + '<span class="pl-rbot"></span>' + rb('lib', 'Lautsprecher ein/aus') + rb('panel', 'Bedienfelder ein/aus');
    const tb = () => '';
    $('#ac-tools').innerHTML = `<button type="button" class="btn btn-sm btn-primary" id="t-calc" title="Pegelkarte berechnen (Enter)">Berechnen</button><button type="button" class="btn btn-sm btn-secondary" id="t-opt" title="Optimierer starten">Optimieren</button><span class="ac-chip" id="t-stale"></span><span class="pl-tsep"></span>

      <label class="pl-chk">Frequenz<select class="form-input pl-wt" id="t-band">${opt([[0, bandName(0)]].concat(AC.BANDS.map(b => [b, bandName(b)])), S().band)}</select></label>
      <details class="ac-vm" id="t-vm" ${window._acVm ? 'open' : ''}><summary>Ansicht</summary><div class="ac-vmp"><label class="pl-chk">Darstellung<select class="form-input pl-wt" id="t-view">${opt([['spl', 'Pegel (mit Hallfeld)'], ['dir', 'Nur Direktschall'], ['dev', 'Abweichung'], ['dr', 'Direkt/Hall']], S().view)}</select></label>
      <label class="pl-chk">Raster<select class="form-input pl-wt" id="t-cell">${opt([[.25, '25 cm'], [.5, '50 cm'], [1, '1 m']], S().cell)}</select></label>
      <label class="pl-chk" title="Ohrhöhe über Boden">Ohr<select class="form-input pl-wt" id="t-ear">${opt([[1.2, '1,2 m sitzend'], [1.7, '1,7 m stehend']], S().ear)}</select></label>
      <label class="pl-chk" title="Auto: Phasen bis 125 Hz, sonst Energie">Summe<select class="form-input pl-wt" id="t-coh">${opt([['auto', 'Auto'], ['energy', 'Energie'], ['phase', 'Phase']], S().coh)}</select></label>
      <label class="pl-chk"><input type="checkbox" id="t-heat" ${S().heat ? 'checked' : ''}> Karte</label><label class="pl-chk"><input type="checkbox" id="t-cone" ${S().cone ? 'checked' : ''}> Kegel</label><label class="pl-chk" title="Karte außerhalb der Wände ausblenden"><input type="checkbox" id="t-inside" ${S().inside !== false ? 'checked' : ''}> in Halle</label><label class="pl-chk" title="Karte nur in der Publikumsfläche"><input type="checkbox" id="t-only" ${S().only ? 'checked' : ''}> nur Publikum</label>${fl}</div></details>`;
    const vm = $('#t-vm'); if (vm) vm.ontoggle = () => { window._acVm = vm.open; };
    staleUI();
  }
  { const rail = $('#pl-rail'); if (rail) rail.addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) return setTool(b.dataset.tool); const a = e.target.closest('[data-ra]'); if (!a) return; const k = a.dataset.ra;
    if (k === 'fit') { fit(); renderAll(); } else { const wide = innerWidth > 1000, side = k === 'lib' ? 'l' : 'r'; document.body.classList.toggle(wide ? 'pl-hide-' + side : 'pl-show-' + side); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); } }); }
  $('#ac-tools').addEventListener('click', e => { const b = e.target.closest('button[data-tool]'); if (b) return setTool(b.dataset.tool); if (e.target.id === 't-calc') calcNow(); else if (e.target.id === 't-opt') runOpt(); });
  $('#ac-tools').addEventListener('change', e => {
    const t = e.target.id, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; let model = false;
    if (t === 't-band') S().band = +v; else if (t === 't-view') S().view = v; else if (t === 't-cell') { S().cell = +v; model = true; } else if (t === 't-ear') { S().ear = +v; model = true; } else if (t === 't-coh') { S().coh = v; model = true; }
    else if (t === 't-heat') S().heat = v; else if (t === 't-cone') S().cone = v; else if (t === 't-only') S().only = v; else if (t === 't-inside') S().inside = v; else if (t === 't-floor') { S().floor = v; buildBase(); calc = null; fit(); model = true; } else return;
    commit(model); renderAll();
  });
  $('#ac-lib').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; place = place === b.dataset.m ? null : b.dataset.m; setTool(place ? 'place' : 'select', true); buildLib(); });
  function setTool(t, keep) { tool = t; stage.dataset.tool = t; if (t !== 'place' && !keep) place = null; if (t !== 'place') buildLib(); drag = null; temp = null; buildTools(); renderAll(); }

  // ---------- Panel rechts ----------
  const boxH = m => (parseFloat(m.dim.split('×')[1]) || 500) / 1000;
  const num = (id, label, v, st, mn, mx, k) => `<label>${label}<input class="form-input" id="${id}" type="number" step="${st}" ${mn != null ? `min="${mn}"` : ''} ${mx != null ? `max="${mx}"` : ''} value="${v}" ${k ? `data-k="${k}"` : ''}></label>`;
  const chk = (label, k, v, title) => `<label class="pl-chk" ${title ? `title="${esc(title)}"` : ''}><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}> ${label}</label>`;
  let secOpen = {}; try { secOpen = JSON.parse(localStorage.getItem('wawi_ac_sec') || '{}'); } catch (e) {}
  const sec = (k, title, body, def) => `<details class="ac-sec" data-sec="${k}" ${(secOpen[k] != null ? secOpen[k] : def) ? 'open' : ''}><summary>${title}</summary><div class="ac-secb">${body}</div></details>`;
  const noH = h => h.replace(/^<div class="ac-h">[^<]*<\/div>/, '');
  // Ablauf: zeigt, was als Nächstes zu tun ist
  function stepsHtml() {
    const st = [[ac.spk.length > 0, 'Lautsprecher setzen', ac.spk.length ? ac.spk.length + ' gesetzt' : 'links Modell wählen, in den Plan klicken', ''],
      [audZ().length > 0, 'Publikum aufziehen', audZ().length ? de(audArea(), 0) + ' m²' : '', '<button class="btn btn-secondary btn-sm" data-go="aud">Publikum</button>'],
      [ac.spk.some(s => roleOf(s) === 'sub') ? true : null, 'Subs anordnen (optional)', '', '<button class="btn btn-secondary btn-sm" data-go="subline">Sub-Linie ziehen</button>'],
      [!!(calc && !calc.stale), 'Berechnen', calc && calc.stale ? 'veraltet' : '', '<button class="btn btn-secondary btn-sm" data-go="calc">Berechnen</button>'],
      [!!ac.res, 'Optimieren', '', '<button class="btn btn-secondary btn-sm" data-go="opt">Optimieren</button>'],
      [null, 'Vor Ort einmessen', 'mit Messmikrofon', '<button class="btn btn-secondary btn-sm" data-go="tune">Einmessen</button>']];
    const nx = st.findIndex(x => x[0] === false);
    return `<ol class="ac-steps">${st.map((x, i) => `<li class="${x[0] ? 'done' : i === nx ? 'next' : ''}"><span class="ac-sn">${x[0] ? '✓' : i + 1}</span><span class="ac-st"><b>${x[1]}</b>${x[2] ? `<small>${esc(x[2])}</small>` : ''}</span>${x[0] && i !== 3 ? '' : x[3]}</li>`).join('')}</ol>`;
  }
  function statHtml() {
    if (!calc) return `<div class="pl-hint">${ac.spk.length ? 'Auf „Berechnen“ drücken. Die Karte wird nur auf Knopfdruck gerechnet.' : 'Lautsprecher aus der Liste links in den Plan setzen.'}${ac.aud.length ? '' : ' Mit „Publikum“ ein Rechteck aufziehen, dann gibt es Auswertung und Optimierung.'}</div>`;
    const dirV = S().view === 'dir', st = audStats(+S().band || 0, false, dirV), dr = audStats(1000, true); if (!st) return `<div class="pl-hint">Mit „Publikum“ ein Rechteck aufziehen, dann gibt es Min, Max, Mittel und Gleichmäßigkeit.</div>`;
    return `<div class="ac-h">Publikum (${bandName(S().band)}${dirV ? ', nur Direktschall' : ''})</div><table class="ac-stat"><tr><td>Mittel</td><td>${de(st.me)} dB</td></tr><tr><td>Minimum / Maximum</td><td>${de(st.mn)} / ${de(st.mx)} dB</td></tr><tr><td>Unterschied</td><td>${de(st.d)} dB</td></tr><tr><td>Fläche innerhalb ±3 dB</td><td>${Math.round(st.p3)} %</td></tr><tr><td>Fläche innerhalb ±6 dB</td><td>${Math.round(st.p6)} %</td></tr>${dr && ac.hall.st !== 'free' ? `<tr><td>Direkt/Hall bei 1 kHz (Mittel)</td><td>${de(dr.me)} dB</td></tr>` : ''}</table>`;
  }
  function hallPanel() {
    const hc = hallCfg(), rt = AC.hallRT(hc, 1000);
    return `<div class="ac-h">Halle</div><label>Zustand<select class="form-input" data-k="hall.st" data-r="1">${opt([['free', 'Freifeld (Open Air)'], ['empty', 'Halle leer'], ['half', 'Halle halb voll'], ['full', 'Halle voll']], ac.hall.st)}</select></label>
      ${ac.hall.st === 'free' ? '' : `<div class="pl-2">${num('h-h', 'Höhe (m)', ac.hall.h, .5, 2, 60, 'hall.h')}${num('h-a', 'Fläche (m²)', ac.hall.area || '', 10, 0, null, 'hall.area').replace('<input', `<input placeholder="auto ${hallArea()}"`)}</div><div class="pl-2">${num('h-rt', 'Nachhall leer (s)', ac.hall.rt, .1, .2, 12, 'hall.rt')}<span class="ac-rt">${ac.hall.st === 'empty' ? '' : 'mit Publikum ≈ ' + de(rt) + ' s'}</span></div>
      <div class="pl-hint">Nachhallzeit bei 1 kHz im leeren Raum. Das Publikum dämpft nach Zustand. Fläche leer lassen = aus den Wänden im Plan geschätzt.</div>`}`;
  }
  // Tabelle: Was darf der Optimierer je Box ändern? Haken = darf ändern, kein Haken = bleibt, wie eingestellt (Achsensperre je Box)
  const MX = [['r', 'Pan', 'pan'], ['t', 'Tilt', 'tilt'], ['ro', 'Roll', 'roll'], ['z', 'Höhe', 'pos'], ['p', 'Position', 'pos'], ['g', 'Pegel', 'gain'], ['d', 'Delay', 'delay']];
  const mxOn = k => { const p = ac.perm; return k === 'z' ? !!(p.pos && p.zR > 0) : !!p[MX.find(x => x[0] === k)[2]]; };
  const mxFree = (s, k) => !s.lock && !(s.lk && s.lk[k]);
  function permMatrix() {
    if (!ac.spk.length) return '';
    const nm = names(), cols = MX.filter(c => mxOn(c[0])), allk = cols.map(c => c[0]);
    const tri = (n, tot) => n === tot ? 'checked' : '';
    const head = cols.map(([k, n]) => { const c = ac.spk.filter(s => mxFree(s, k)).length; return `<th><label class="pl-chk" title="${esc(n)} für alle Boxen erlauben oder sperren"><input type="checkbox" data-mx="col:${k}" data-ind="${c > 0 && c < ac.spk.length ? 1 : 0}" ${tri(c, ac.spk.length)}> ${n}</label></th>`; }).join('');
    const rows = ac.spk.map(s => { const c = allk.filter(k => mxFree(s, k)).length; return `<tr><td class="mx-n"><label class="pl-chk" title="Alle Achsen dieser Box erlauben oder sperren"><input type="checkbox" data-mx="row:${s.id}" data-ind="${c > 0 && c < allk.length ? 1 : 0}" ${tri(c, allk.length)}> <span>${esc(nm[s.id])}${s.n > 1 ? ' ×' + s.n : ''}</span></label></td>${cols.map(([k]) => `<td><input type="checkbox" data-mx="${s.id}|${k}" ${mxFree(s, k) ? 'checked' : ''} aria-label="${esc(nm[s.id])}: ${k}"></td>`).join('')}</tr>`; }).join('');
    return `<div class="ac-h" style="margin-top:12px">Was darf geändert werden?</div><div class="pl-hint" style="margin-top:0">Haken = der Optimierer darf das ändern. Ohne Haken bleibt der Wert so, wie du ihn eingestellt hast. Spalten oben und Zeilen links schalten alles auf einmal. Fehlende Spalten sind oben ausgeschaltet.</div>
      <div class="ac-mxw"><table class="ac-mx"><thead><tr><th>Box</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function optPanel() {
    const p = ac.perm, nl = ac.spk.filter(s => s.lock).length;
    return `<div class="ac-h">Optimierer</div><div class="pl-hint" style="margin-top:0">Setze die Lautsprecher und zieh Publikumsflächen auf. Der Optimierer darf nur ändern, was hier erlaubt ist${nl ? ` (${nl} gesperrt)` : ''}.</div>
      <div class="ac-perm">${chk('Drehung (Pan)', 'perm.pan', p.pan)}${chk('Neigung (Tilt)', 'perm.tilt', p.tilt)}${chk('Pegel', 'perm.gain', p.gain)}${chk('Delay', 'perm.delay', p.delay)}${chk('Polarität (Sub)', 'perm.pol', p.pol)}${chk('Frequenzweiche', 'perm.filt', p.filt, 'Sub-Tiefpass und Hochpass der Tops')}${chk('Position (Shift)', 'perm.pos', p.pos)}${chk('Rollen (Roll)', 'perm.roll', p.roll, 'Gehäuse um die Längsachse drehen, z. B. Horn hochkant oder quer')}</div>
      ${permMatrix()}
      <label>Verwendung<select class="form-input" data-k="tgt.use" data-r="1">${opt([['speech', 'Sprache (Verständlichkeit)'], ['music', 'Musik'], ['mixed', 'Gemischt (Sprache und Musik)']], ac.tgt.use || 'mixed')}</select></label>
      <div class="pl-2">${num('o-pan', 'Pan ± (°)', p.panR, 5, 0, 180, 'perm.panR')}${num('o-tilt', 'Tilt ± (°)', p.tiltR, 5, 0, 90, 'perm.tiltR')}</div>
      <div class="pl-2">${num('o-roll', 'Roll ± (°)', p.rollR != null ? p.rollR : 90, 5, 0, 180, 'perm.rollR')}<div></div></div>
      <div class="pl-2">${num('o-pos', 'Shift ± (m)', p.posR, .5, 0, 20, 'perm.posR')}${num('o-z', 'Höhe ± (m)', p.zR, .5, 0, 10, 'perm.zR')}</div>
      <div class="pl-2">${num('o-gm', 'Pegel bis (dB)', -p.gainMin, 1, -40, 0, 'perm.gainMinNeg')}${num('o-T', 'Zielpegel (dB)', ac.tgt.T, 1, 60, 130, 'tgt.T')}</div>
      <div class="pl-2">${num('o-lf', 'Bass-Anhebung (dB)', ac.tgt.lf, 1, -6, 12, 'tgt.lf')}${num('o-cr', 'Crest (dB)', ac.tgt.crest, 1, 0, 24, 'tgt.crest')}</div>
      <div class="pl-2">${num('o-sl', 'Abfall je Verdopplung (dB)', ac.tgt.slope != null ? ac.tgt.slope : -2.5, .5, -6, 0, 'tgt.slope')}${num('o-res', 'Reserve je Box (dB)', p.reserve != null ? p.reserve : 6, 1, 0, 15, 'perm.reserve')}</div>
      <div class="pl-hint">Ziel ist ein gleichmäßiger Abfall nach hinten, gemessen ab der Mitte des Publikums (Direktschall). Hinten zu leise wird stärker bestraft als vorne zu laut. Pegel bleibt je Box mindestens um die Reserve unter Vollaussteuerung.</div>
      <div class="pl-row"><button class="btn btn-primary btn-sm" id="o-run" ${busy ? 'disabled' : ''}>Optimieren</button><button class="btn btn-secondary btn-sm" id="o-rep">Bericht / Export</button></div>
      <div class="pl-row"><button class="btn btn-secondary btn-sm" data-go="subline">Sub-Linie ziehen</button><button class="btn btn-ghost btn-sm" id="o-arr">Sub-Anordnung ohne Linie</button></div>
      ${ac.res ? `<div class="pl-row"><button class="btn btn-ghost btn-sm" id="o-last">Letztes Ergebnis ansehen</button></div>` : ''}`;
  }
  // ---------- Varianten und Budget ----------
  const price = id => +ac.prices[id] || 0;
  const costOf = list => list.reduce((a, s) => a + price(s.m) * (s.n || 1), 0), eur = v => v ? de(v, 0) + ' €' : '–';
  const usedModels = () => { const o = new Set(ac.spk.map(s => s.m)); ac.vars.forEach(v => v.spk.forEach(s => o.add(s.m))); return [...o].map(mdl).filter(Boolean); };
  function varPanel() {
    return `<div class="ac-h">Varianten und Budget</div><div class="pl-hint" style="margin-top:0">Speichere den Plan als Variante, ändere ihn (z. B. kleinere Anlage) und vergleiche. Preise trägst du selbst ein.</div>
      <div class="pl-row"><input class="form-input" id="v-name" placeholder="Name, z. B. Klein ohne Fills" maxlength="40"><button class="btn btn-secondary btn-sm" id="v-save">Speichern</button></div>
      ${ac.vars.map(v => `<div class="ac-var"><b>${esc(v.name)}</b><span>${v.spk.reduce((a, s) => a + (s.n || 1), 0)} Stk · ${eur(costOf(v.spk))}</span><button class="btn btn-ghost btn-sm" data-vload="${v.id}">Laden</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-vdel="${v.id}">×</button></div>`).join('')}
      ${num('b-budget', 'Budget (€)', ac.budget || '', 100, 0, null, 'budget')}
      ${usedModels().map(m => num('pr-' + m.id, m.name + ' (€ je Stück)', ac.prices[m.id] || '', 50, 0, null, 'prices.' + m.id)).join('')}
      <div class="pl-row"><button class="btn btn-primary btn-sm" id="v-cmp">Varianten vergleichen</button></div>`;
  }
  function saveVar() { const n = ($('#v-name').value || '').trim() || 'Variante ' + (ac.vars.length + 1); ac.vars.push({ id: uid(), name: n, spk: JSON.parse(JSON.stringify(ac.spk)) }); commit(false); renderPanel(); }
  function loadVar(id) { const v = ac.vars.find(x => x.id === id); if (!v) return; ac.spk = JSON.parse(JSON.stringify(v.spk)); sels.clear(); commit(); renderAll(); showToast('Variante „' + v.name + '“ geladen', 'success'); }
  async function compare(optimizeAll, m0) {
    if (!audZ().length) return showToast('Erst eine Publikumsfläche aufziehen', 'info');
    const rows = [{ id: '', name: 'Aktuell im Plan', spk: ac.spk }].concat(ac.vars).filter(r => r.spk.length), c = cfg(), ze = +S().ear || 1.7, T = +ac.tgt.T; const out = [];
    if (m0) m0.querySelector('.ac-res').insertAdjacentHTML('afterbegin', '<div class="pl-hint" id="cmp-wait">Optimiere Varianten …</div>');
    for (const r of rows) {
      let spk = r.spk; if (optimizeAll) { try { const o = await job({ type: 'opt', inp: { spk: JSON.parse(JSON.stringify(spk)), aud: JSON.parse(JSON.stringify(ac.aud)), cfg: c, ze, T, lfT: +ac.tgt.lf, haas: +ac.tgt.haas, use: ac.tgt.use || 'mixed', slope: ac.tgt.slope != null ? +ac.tgt.slope : undefined, perm: Object.assign({}, ac.perm) } }); spk = o.spk; } catch (e) { /* ohne Optimierung bewerten */ } }
      out.push({ r, spk, ev: AC.evaluate(spk, ac.aud, c, ze), cost: costOf(spk), n: spk.reduce((a, s) => a + (s.n || 1), 0), w: spk.reduce((a, s) => a + mdl(s.m).w * (s.n || 1), 0), p: spk.reduce((a, s) => a + (parseInt(mdl(s.m).pw) || 0) * (s.n || 1), 0), miss: [...new Set(spk.filter(s => !price(s.m)).map(s => mdl(s.m).name))] });
    }
    showCompare(out, optimizeAll);
  }
  function showCompare(out, opt) {
    const ok = out.filter(o => o.ev), best = (k, f) => { const v = ok.map(f); return k === 'min' ? Math.min(...v) : Math.max(...v); }, B = +ac.budget || 0, T = +ac.tgt.T;
    const cols = [['Kosten', o => o.cost, o => o.cost ? eur(o.cost) : 'Preise fehlen', 'min'], ['Stück', o => o.n, o => o.n, null], ['Gewicht', o => o.w, o => de(o.w) + ' kg', null], ['Leistung', o => o.p, o => de(o.p, 0) + ' W', null],
      ['Mittelpegel max.', o => o.ev.Lmax, o => de(o.ev.Lmax) + ' dB', 'max'], ['Reserve zum Ziel', o => o.ev.Lmax - T, o => (o.ev.Lmax - T >= 0 ? '+' : '') + de(o.ev.Lmax - T) + ' dB', 'max'], ['Streuung', o => o.ev.mid.sd, o => de(o.ev.mid.sd) + ' dB', 'min'], ['Fläche ±3 dB', o => o.ev.mid.p3, o => Math.round(o.ev.mid.p3) + ' %', 'max'], ['Fläche ±6 dB', o => o.ev.mid.p6, o => Math.round(o.ev.mid.p6) + ' %', 'max'], ['Bass 125 Hz', o => o.ev.bass, o => de(o.ev.bass) + ' dB', null], ['Direkt/Hall', o => o.ev.dr, o => ac.hall.st === 'free' ? '–' : de(o.ev.dr) + ' dB', 'max']];
    const bst = cols.map(c => c[3] && ok.length > 1 && !(c[0] === 'Kosten' && !ok.every(o => o.cost)) ? best(c[3], c[1]) : null);
    const html = `<div class="modal-header"><div class="modal-title">Varianten vergleichen${opt ? ' (jeweils optimiert)' : ''}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="modal-form ac-res">
      <p class="form-hint" style="margin:0 0 8px">Zielpegel ${de(T, 0)} dB, Halle: ${{ free: 'Freifeld', empty: 'leer', half: 'halb voll', full: 'voll' }[ac.hall.st]}${B ? ', Budget ' + eur(B) : ''}. „Mittelpegel max.“ ist der Dauerpegel im Publikum bei Vollaussteuerung. Grün = beste Variante je Spalte.</p>
      <div class="ac-tblw"><table class="ac-tbl"><thead><tr><th>Variante</th>${cols.map(c => `<th class="r">${c[0]}</th>`).join('')}<th></th></tr></thead><tbody>${out.map(o => `<tr><td><b>${esc(o.r.name)}</b></td>${o.ev ? cols.map((c, i) => `<td class="r ${bst[i] != null && Math.abs(c[1](o) - bst[i]) < 1e-9 ? 'best' : ''} ${c[0] === 'Kosten' && B && o.cost > B ? 'bad' : ''}">${c[2](o)}</td>`).join('') : `<td colspan="${cols.length}">keine Auswertung (Publikumsfläche oder Lautsprecher fehlen)</td>`}<td>${o.r.id ? `<button class="btn btn-ghost btn-sm" data-vload="${o.r.id}">Laden</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${out.some(o => o.miss.length) ? `<div class="pl-warn">Preis fehlt für: ${esc([...new Set(out.flatMap(o => o.miss))].join(', '))}. Preise stehen im Panel unter „Varianten und Budget“.</div>` : ''}
      ${verdict(out, B, T)}
      <div class="ac-btns"><button class="btn btn-primary" id="c-opt">Alle optimieren und vergleichen</button><button class="btn btn-secondary" id="c-csv">CSV</button></div></div>`;
    document.querySelectorAll('.ac-res-modal').forEach(x => x.remove()); const { m, close } = overlayModal(html); m.classList.add('ac-res-modal');
    m.querySelector('#c-opt').onclick = () => { close(); compare(true); }; m.querySelector('#c-csv').onclick = () => save(new Blob(['\ufeff' + [['Variante'].concat(cols.map(c => c[0]))].concat(out.map(o => [o.r.name].concat(o.ev ? cols.map(c => c[2](o)) : []))).map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'Varianten', 'csv');
    m.addEventListener('click', e => { const b = e.target.closest('[data-vload]'); if (b) { loadVar(b.dataset.vload); close(); } });
  }
  function verdict(out, B, T) {
    const ok = out.filter(o => o.ev); if (ok.length < 2) return ''; const fits = ok.filter(o => o.ev.Lmax >= T && (!B || !o.cost || o.cost <= B)), pri = ok.every(o => o.cost);
    if (!fits.length) return `<div class="pl-warn">Keine Variante erreicht den Zielpegel von ${de(T, 0)} dB${B && pri ? ' innerhalb des Budgets' : ''}.</div>`;
    const pick = pri ? fits.reduce((a, b) => (b.cost < a.cost ? b : a)) : fits.reduce((a, b) => (b.ev.mid.sd < a.ev.mid.sd ? b : a));
    return `<div class="pl-hint" style="color:#047857"><b>${esc(pick.r.name)}</b> erreicht den Zielpegel${pri ? ' und ist die günstigste' : ''}${B && pri ? ' (innerhalb des Budgets)' : ''}. Ob sie genügt, hängt von Streuung und Reserve ab.</div>`;
  }
  function renderPanel() {
    const el = $('#ac-panel'), id = one(), s = id && ac.spk.find(x => x.id === id), a = id && ac.aud.find(x => x.id === id);
    if (sels.size > 1) {
      const ns = ac.spk.filter(x => sels.has(x.id)).length, na = ac.aud.filter(x => sels.has(x.id)).length;
      el.innerHTML = `<div class="pl-ptitle">${sels.size} Objekte</div><div class="pl-hint" style="margin-top:0">${ns} Lautsprecher, ${na} Flächen</div>${ns ? `<div class="pl-2">${num('m-g', 'Pegel setzen (dB)', '', 1, -40, 0)}${num('m-z', 'Höhe setzen (m)', '', .1, 0)}</div><div class="pl-2">${num('m-t', 'Neigung setzen (°)', '', 1, -90, 90)}${num('m-r', 'Drehung setzen (°)', '', 5)}</div>` : ''}
        <div class="pl-row"><button class="btn btn-secondary btn-sm" id="p-copy">Kopieren</button><button class="btn btn-secondary btn-sm" id="p-dup">Duplizieren</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="p-del">Löschen</button></div><div class="pl-hint">Strg+C, Strg+X, Strg+V funktionieren auch zwischen Plänen. Pfeiltasten verschieben.</div>`;
    } else if (s) {
      const m = mdl(s.m), tilt = s.tilt != null ? s.tilt : (m.tilt || 0), z = s.z != null ? s.z : m.z;
      el.innerHTML = `<div class="pl-ptitle">${esc(names()[s.id])}</div><label>Bezeichnung<input class="form-input" id="p-name" value="${esc(s.name || '')}" maxlength="30" placeholder="${esc(short(m))}"></label>
        <label>Modell<select class="form-input" id="p-m">${opt(AC.SPK.map(x => [x.id, x.name]), s.m)}</select></label>
        <div class="pl-2"><label>Rolle<select class="form-input" id="p-role">${opt([['auto', 'Automatisch (' + roleName[roleOf(Object.assign({}, s, { role: 'auto' }))] + ')'], ['main', 'Main'], ['fill', 'Fill / Delay'], ['sub', 'Sub'], ['mon', 'Monitor']], s.role || 'auto')}</select></label>${roleOf(s) === 'mon' ? `<label title="Monitore mit gleichem Namen sind ein Weg (eine Mischung). Der Bericht gibt das Delay zwischen den Wegen aus.">Monitorweg<input class="form-input" id="p-ln" value="${esc(s.ln || '')}" placeholder="z. B. Mon 1"></label>` : ''}<label>Montage<select class="form-input" id="p-mt">${opt([['', 'Individuell'], ['floor', 'Boden'], ['pole', 'Stativ 2 m'], ['fly', 'Hängend 6 m']], Math.abs(z - m.z) < .01 ? 'floor' : Math.abs(z - 2) < .01 ? 'pole' : Math.abs(z - 6) < .01 ? 'fly' : '')}</select></label></div>
        <div class="pl-2">${num('p-n', 'Anzahl (gestapelt)', s.n || 1, 1, 1, 16)}${num('p-g', 'Pegel (dB)', s.g || 0, 1, -60, 0)}</div>
        ${sec('s-dir', 'Ausrichtung', `<div class="pl-2">${num('p-r', 'Drehung (°)', r1(s.r || 0), 5)}${num('p-z', 'Höhe Mitte (m)', r2(z), .1, 0)}</div>${!s.on && !(Math.abs(z - m.z) < .01 || Math.abs(z - 2) < .01 || Math.abs(z - 6) < .01) ? `<div class="pl-2">${num('p-ub', 'Unterkante ab 0-Ebene (m)', r2(AC.stackPos(s, ac.spk)[2] - boxH(m) / 2), .05)}<div class="pl-hint" style="margin:0;align-self:end">Unterseite der Box, inkl. Podest und Raumhöhe</div></div>` : ''}
        ${m.t === 'sub' ? '' : `<div class="pl-2">${num('p-t', 'Neigung (°, + nach oben)', tilt, 1, -90, 90)}${num('p-hp', 'Hochpass (Hz, 0 = aus)', s.hp || 0, 10, 0, 300)}</div><div class="pl-2">${num('p-ro', 'Rollen (°)', r1(s.ro || 0), 5, -180, 180)}<div class="pl-hint" style="margin:0;align-self:end">90° = Horn quer</div></div>
        <div class="pl-2"><label>Montage auf Sub<select class="form-input" id="p-on">${opt([['', 'Frei']].concat(ac.spk.filter(q => q.id !== s.id && mdl(q.m).t === 'sub').map(q => [q.id, names()[q.id]])), s.on || '')}</select></label>${s.on ? num('p-pl', 'Distanzstange (m)', s.pole != null ? s.pole : 1, .1, 0, 3) : '<div></div>'}</div>`}
        `, true)}${sec('s-sig', 'Signal (Delay, Polarität, Filter)', `${m.t === 'sub' && !(m.dv && m.dv.xoList === null) ? `<label>Tiefpass<select class="form-input" id="p-lp">${opt(((m.dv || {}).xoList || [70, 80, 90, 100, 110]).map(v => [v, v + ' Hz']), s.lp || m.xo)}</select></label>` : ''}
        <div class="pl-2">${num('p-d', 'Delay (ms)', s.d || 0, .5, 0, 300)}<label class="pl-chk" style="align-self:end"><input type="checkbox" id="p-pol" ${s.pol ? 'checked' : ''}> Polarität gedreht</label></div>
        <label class="pl-chk"><input type="checkbox" id="p-mute" ${s.mute ? 'checked' : ''}> Stumm</label>`, true)}
        ${sec('s-pos', 'Genaue Position und Sperren für den Optimierer', `<div class="pl-2">${num('p-x', 'X (m)', r2(s.x), .1)}${num('p-y', 'Y (m)', r2(s.y), .1)}</div><label class="pl-chk" title="Der Optimierer ändert diesen Lautsprecher nicht"><input type="checkbox" id="p-lock" ${s.lock ? 'checked' : ''}> Alles für Optimierer sperren</label>
        <div class="pl-hint" style="margin:6px 0 2px">Einzelne Achsen sperren, z. B. Stativ: nur Drehung frei.</div><div class="ac-perm">${[['r', 'Drehung'], ['t', 'Neigung'], ['ro', 'Rollen'], ['z', 'Höhe'], ['p', 'Position'], ['g', 'Pegel'], ['d', 'Delay']].map(([k, n]) => `<label class="pl-chk"><input type="checkbox" id="lk-${k}" ${s.lk && s.lk[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div>`, false)}
        ${s.eq && s.eq.length ? `<div class="pl-row"><span class="pl-hint">EQ aus Einmessen: ${s.eq.length} Bänder</span><button class="btn btn-ghost btn-sm" id="p-eqx">Entfernen</button></div>` : ''}<div class="pl-row"><button class="btn btn-secondary btn-sm" id="p-copy">Kopieren</button><button class="btn btn-secondary btn-sm" id="p-dup">Duplizieren</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="p-del">Löschen</button></div>${m.t === 'sub' ? '<div class="pl-row"><button class="btn btn-secondary btn-sm" id="p-arr">Sub-Anordnung planen</button><button class="btn btn-ghost btn-sm" data-go="subline">Sub-Linie neu ziehen</button></div>' : ''}
        ${sec('s-ds', 'Datenblatt', `<div class="ac-spec"><span class="ac-pill">${m.spl} dB max</span><span class="ac-pill">${m.f10} Hz (-10 dB)</span><span class="ac-pill">${m.t === 'sub' ? 'Kugel' : m.h + '° × ' + (m.vu + m.vd) + '°'}</span><br>${esc(m.drv)} · ${esc(m.pw)} · ${m.w} kg<br>${esc(m.dim)} mm<br>Trennung ${m.xo} Hz${m.dv ? '<br>' + (m.dv.dMax ? 'Delay am Gerät bis ' + m.dv.dMax + ' ms, per ' + m.dv.net + ' bis ' + m.dv.dNet + ' ms, ' : 'Kein Delay am Gerät, ') + 'Polaritätsschalter' : ''}${m.note ? '<br><i>' + esc(m.note) + '</i>' : ''}</div>`, false)}`;
    } else if (a) {
      el.innerHTML = `<div class="pl-ptitle">${a.t === 'stage' ? 'Bühne (Monitorbereich)' : 'Publikumsfläche'}</div><label>Typ<select class="form-input" id="a-t">${opt([['aud', 'Publikum'], ['stage', 'Bühne (für Monitore)']], a.t || 'aud')}</select></label><div class="pl-hint" style="margin-top:0"><b>${de(AC.zoneArea(a), 0)} m²</b> · ${a.pts.length} Ecken</div><div class="pl-hint">Ecken ziehen. Der kleine Punkt in der Kantenmitte fügt eine neue Ecke ein. Doppelklick auf eine Ecke löscht sie.</div><div class="pl-row"><button class="btn btn-secondary btn-sm" id="p-copy">Kopieren</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" id="p-del">Löschen</button></div>${statHtml()}`;
    } else {
      el.innerHTML = `<div class="pl-ptitle">Beschallung</div>${sec('steps', 'Ablauf', stepsHtml(), true)}${sec('stat', 'Auswertung', statHtml(), true)}${sec('hall', 'Halle', noH(hallPanel()), true)}${sec('opt', 'Optimierer-Einstellungen', noH(optPanel()), false)}${sec('var', 'Varianten und Budget', noH(varPanel()), false)}<div class="pl-hint">Rechnung: Direktfeld (Max-SPL, Bündelung, Abstand, Luftdämpfung) plus diffuser Nachhall nach Hallenzustand. Planungsnäherung ohne Reflexionen im Detail, ersetzt keine Messung.</div>`;
    }
    if (s && s.on && sels.size === 1) ['p-x', 'p-y', 'p-z'].forEach(i => { const q = document.getElementById(i); if (q) q.readOnly = true; });
    el.querySelectorAll('[data-ind="1"]').forEach(i => { i.indeterminate = true; });
  }
  const setPath = (k, v) => { const p = k.split('.'); let o = ac; for (let i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = v; };
  $('#ac-panel').addEventListener('toggle', e => { const d = e.target.closest && e.target.closest('details[data-sec]'); if (!d) return; secOpen[d.dataset.sec] = d.open; try { localStorage.setItem('wawi_ac_sec', JSON.stringify(secOpen)); } catch (x) {} }, true);
  function go(k) { if (k === 'aud') setTool('aud'); else if (k === 'subline') { setTool('subline'); showToast('Linie ziehen: vom einen zum anderen Ende des Bereichs, in dem die Subs stehen dürfen.', 'info', 4000); } else if (k === 'calc') calcNow(); else if (k === 'opt') runOpt(); else if (k === 'tune') { const b = $('#ac-tune'); if (b) b.click(); } }
  $('#ac-panel').addEventListener('click', e => { const gb = e.target.closest('[data-go]'); if (gb) { go(gb.dataset.go); return; } }, true);
  $('#ac-panel').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'p-eqx') { const q = ac.spk.find(z => z.id === one()); if (q) { delete q.eq; commit(); renderPanel(); } } else if (b.id === 'p-del') delSel(); else if (b.id === 'p-dup') dup(); else if (b.id === 'p-copy') copy(); else if (b.id === 'o-run') runOpt(); else if (b.id === 'o-rep') reportMenu(null); else if (b.id === 'o-arr' || b.id === 'p-arr') subDialog(); else if (b.id === 'o-last') showResult(ac.res); else if (b.id === 'v-save') saveVar(); else if (b.id === 'v-cmp') compare(false); else if (b.dataset.vload) loadVar(b.dataset.vload); else if (b.dataset.vdel) { ac.vars = ac.vars.filter(v => v.id !== b.dataset.vdel); commit(false); renderPanel(); }
  });
  const USE_PRESET = { speech: { T: 85, crest: 12, lf: -3, haas: 12, slope: -2 }, music: { T: 100, crest: 12, lf: 4, haas: 8, slope: -3 }, mixed: { T: 95, crest: 12, lf: 2, haas: 10, slope: -2.5 } }, USE_NAME = { speech: 'Sprache', music: 'Musik', mixed: 'Gemischt (Sprache und Musik)' };
  function panelChanged(e, final) {
    const t = e.target.id, k = e.target.dataset.k, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value, f = parseFloat(v);
    if (e.target.dataset.mx) { const [a, b] = e.target.dataset.mx.split(/[:|]/), on = e.target.checked, set = (sp, k, free) => { if (free) { if (sp.lock) { delete sp.lock; MX.forEach(([kk]) => { if (kk !== k) { sp.lk = sp.lk || {}; sp.lk[kk] = true; } }); } if (sp.lk) { delete sp.lk[k]; if (!Object.keys(sp.lk).length) delete sp.lk; } } else { sp.lk = sp.lk || {}; sp.lk[k] = true; } }, ks = MX.filter(x => mxOn(x[0])).map(x => x[0]);
      if (a === 'col') ac.spk.forEach(sp => set(sp, b, on)); else if (a === 'row') { const sp = ac.spk.find(x => x.id === b); if (sp) ks.forEach(k => set(sp, k, on)); } else { const sp = ac.spk.find(x => x.id === a); if (sp) set(sp, b, on); }
      commit(false); renderPanel(); return; }
    if (k === 'tgt.use') { ac.tgt.use = v; Object.assign(ac.tgt, USE_PRESET[v] || {}); commit(false); renderPanel(); return; }
    if (k) { if (k === 'perm.gainMinNeg') ac.perm.gainMin = Math.abs(f || 15); else setPath(k, e.target.type === 'checkbox' ? v : e.target.tagName === 'SELECT' ? v : (isNaN(f) ? 0 : f)); commit(!/^(perm|tgt|prices|budget)/.test(k)); if (e.target.dataset.r && final) renderPanel(); return; }
    const picked = ac.spk.filter(x => sels.has(x.id)), s = one() && ac.spk.find(x => x.id === one()), a = one() && ac.aud.find(x => x.id === one());
    if (sels.size > 1) { if (isNaN(f)) return; picked.forEach(x => { if (t === 'm-g') x.g = Math.min(0, f); else if (t === 'm-z') x.z = Math.max(0, f); else if (t === 'm-t') x.tilt = f; else if (t === 'm-r') x.r = f; }); commit(); if (final) renderAll(); return; }
    if (s) {
      if (t === 'p-m') { s.m = v; delete s.z; delete s.tilt; delete s.hp; delete s.lp; } else if (t === 'p-name') s.name = v.trim() || undefined; else if (t === 'p-role') s.role = v; else if (t === 'p-ln') s.ln = v.trim() || undefined; else if (t === 'p-mt') { if (!v) return; s.z = v === 'floor' ? mdl(s.m).z : v === 'pole' ? 2 : 6; if (v === 'fly' && s.tilt == null) s.tilt = -10; }
      else if (t === 'p-n') s.n = Math.max(1, Math.min(16, parseInt(v) || 1)); else if (t === 'p-g') s.g = Math.min(0, f || 0); else if (t === 'p-r') s.r = f || 0; else if (t === 'p-z') s.z = isNaN(f) ? undefined : Math.max(0, f); else if (t === 'p-ub') { if (isNaN(f)) return; const mm = mdl(s.m), cur = s.z != null ? s.z : mm.z, off = AC.stackPos(s, ac.spk)[2] - cur; s.z = Math.max(0, f + boxH(mm) / 2 - off); } else if (t === 'p-t') s.tilt = f || 0; else if (t === 'p-hp') s.hp = f || 0; else if (t === 'p-lp') s.lp = f; else if (t === 'p-d') s.d = Math.max(0, f || 0);
      else if (t === 'p-ro') s.ro = f || 0; else if (t === 'p-on') { s.on = v || undefined; if (v) { s.pole = s.pole != null ? s.pole : 1; s.lk = Object.assign({ t: true, ro: true }, s.lk); } else delete s.on; } else if (t === 'p-pl') s.pole = Math.max(0, f || 0); else if (/^lk-/.test(t)) { const kk = t.slice(3); s.lk = s.lk || {}; if (v) s.lk[kk] = true; else delete s.lk[kk]; if (!Object.keys(s.lk).length) delete s.lk; } else if (t === 'p-pol') s.pol = v; else if (t === 'p-mute') s.mute = v; else if (t === 'p-lock') s.lock = v; else if (t === 'p-x') s.x = f || 0; else if (t === 'p-y') s.y = f || 0; else return;
    } else if (a) { if (t === 'a-t') a.t = v; else if (t === 'a-x') a.x = f || 0; else if (t === 'a-y') a.y = f || 0; else if (t === 'a-w') a.w = Math.max(1, f || 1); else if (t === 'a-h') a.h = Math.max(1, f || 1); else return; } else return;
    commit(); if (final || e.target.type === 'checkbox' || e.target.tagName === 'SELECT') { buildBaseLite(); renderAll(); } else { clearTimeout(window._acr); window._acr = setTimeout(renderAllKeep, 250); }
  }
  const buildBaseLite = () => {};
  function renderAllKeep() { const k = document.activeElement && document.activeElement.id; renderAll(); if (k) { const n = document.getElementById(k); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (x) {} } } }
  $('#ac-panel').addEventListener('input', e => { if (e.target.type === 'number' || e.target.type === 'text') panelChanged(e, false); });
  $('#ac-panel').addEventListener('change', e => panelChanged(e, true));

  // ---------- Auswahl, Kopieren, Einfügen ----------
  const picked = () => ({ spk: ac.spk.filter(s => sels.has(s.id)), aud: ac.aud.filter(a => sels.has(a.id)) });
  function delSel() { ac.spk = ac.spk.filter(s => !sels.has(s.id)); ac.aud = ac.aud.filter(a => !sels.has(a.id)); sels.clear(); commit(); renderAll(); }
  function pasteItems(items, at) {
    const all = items.spk.map(s => [s.x, s.y]).concat(items.aud.map(a => [a.x, a.y])); if (!all.length) return;
    const mx = Math.min(...all.map(p => p[0])), my = Math.min(...all.map(p => p[1])), dx = at ? at[0] - mx : 1, dy = at ? at[1] - my : 1; sels = new Set();
    const idm = {}; items.spk.forEach(s => { const n = Object.assign(JSON.parse(JSON.stringify(s)), { id: uid(), x: r2(s.x + dx), y: r2(s.y + dy) }); delete n.name; idm[s.id] = n.id; ac.spk.push(n); sels.add(n.id); }); const nw = new Set(Object.values(idm)); ac.spk.forEach(n => { if (nw.has(n.id) && n.on && idm[n.on]) n.on = idm[n.on]; });
    items.aud.forEach(a => { ensurePts(a); const n = Object.assign({}, a, { id: uid(), pts: a.pts.map(q => [r2(q[0] + dx), r2(q[1] + dy)]) }); syncBox(n); ac.aud.push(n); sels.add(n.id); }); commit(); renderAll();
  }
  function dup() { const p = picked(); if (p.spk.length || p.aud.length) pasteItems(JSON.parse(JSON.stringify(p)), null); }
  function copy() { const p = picked(); if (!p.spk.length && !p.aud.length) return; try { localStorage.setItem('wawi_ac_clip', JSON.stringify({ v: 1, spk: p.spk, aud: p.aud })); showToast((p.spk.length + p.aud.length) + ' Objekte kopiert', 'success'); } catch (e) { showToast('Kopieren nicht möglich', 'error'); } }
  function paste() { try { const c = JSON.parse(localStorage.getItem('wawi_ac_clip') || 'null'); if (!c || !(c.spk || c.aud)) return showToast('Nichts zum Einfügen', 'info'); pasteItems({ spk: c.spk || [], aud: c.aud || [] }, mouse); } catch (e) { showToast('Einfügen nicht möglich', 'error'); } }

  // ---------- Maus ----------
  function aim(x, y) { const a = audZ()[0], b = bounds(), cx = a ? a.x + a.w / 2 : (b.x1 + b.x2) / 2, cy = a ? a.y + a.h / 2 : (b.y1 + b.y2) / 2; return Math.hypot(cx - x, cy - y) < 1 ? 0 : Math.round(Math.atan2(cx - x, -(cy - y)) * 180 / Math.PI / 5) * 5; }
  svg.addEventListener('pointerdown', e => {
    if (pickCb && e.button === 0) { const cb = pickCb; pickCb = null; stage.style.cursor = ''; $('#pl-banner').hidden = true; cb(scr2w(e)); return; }
    if (e.button === 2) return; svg.setPointerCapture(e.pointerId); const p = scr2w(e);
    if (e.button === 1 || tool === 'hand' || spaceDown) { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; stage.classList.add('panning'); return; }
    const vh = e.target.closest('[data-v]'), mh = e.target.closest('[data-mid]');
    if (vh) { const [id, i] = vh.dataset.v.split(':'), a = ac.aud.find(x => x.id === id), now = Date.now(); if (window._lv && window._lv[0] === vh.dataset.v && now - window._lv[1] < 400 && a.pts.length > 3) { a.pts.splice(+i, 1); syncBox(a); window._lv = null; commit(); renderAll(); return; } window._lv = [vh.dataset.v, now]; drag = { mode: 'vert', id, i: +i, moved: false }; return; }
    if (mh) { const [id, i] = mh.dataset.mid.split(':'), a = ac.aud.find(x => x.id === id), k = +i, q = a.pts[(k + 1) % a.pts.length]; a.pts.splice(k + 1, 0, [r2((a.pts[k][0] + q[0]) / 2), r2((a.pts[k][1] + q[1]) / 2)]); drag = { mode: 'vert', id, i: k + 1, moved: true }; syncBox(a); renderAll(); return; }
    const rot = e.target.closest('[data-rot]'), sp = e.target.closest('.ac-spk'), au = e.target.closest('[data-aud]');
    if (tool === 'place' && place) { const s = { id: uid(), m: place, x: r2(p[0]), y: r2(p[1]), r: aim(p[0], p[1]) }; ac.spk.push(s); sels = new Set([s.id]); commit(); if (!e.shiftKey) { place = null; setTool('select'); } else renderAll(); return; }
    if (tool === 'aud' || tool === 'stage') { drag = { mode: 'aud', a: p, t: tool === 'stage' ? 'stage' : 'aud' }; return; }
    if (tool === 'subline') { drag = { mode: 'subline', a: p }; return; }
    if (rot) { drag = { mode: 'rot', id: rot.dataset.rot }; return; }
    const hit = sp ? sp.dataset.id : au ? au.dataset.aud : null;
    if (hit) {
      if (e.shiftKey) { sels.has(hit) ? sels.delete(hit) : sels.add(hit); } else if (!sels.has(hit)) sels = new Set([hit]);
      if (e.altKey && sels.size) { const pk = JSON.parse(JSON.stringify(picked())), al = pk.spk.map(q => [q.x, q.y]).concat(pk.aud.map(q => [q.x, q.y])); if (al.length) pasteItems(pk, [Math.min(...al.map(q => q[0])), Math.min(...al.map(q => q[1]))]); }
      const orig = {}; ac.spk.concat(ac.aud).forEach(o => { if (sels.has(o.id)) orig[o.id] = o.pts ? o.pts.map(q => q.slice()) : [o.x, o.y]; }); drag = { mode: 'move', start: p, orig, moved: false }; renderAll(); return;
    }
    if (e.pointerType === 'touch') { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; return; } // Finger auf freier Fläche verschiebt
    if (!e.shiftKey) sels = new Set(); drag = { mode: 'marq', a: p, base: new Set(sels) }; renderAll();
  });
  TouchNav(stage, () => view, v => { Object.assign(view, v); cancelAnimationFrame(window._acraf); window._acraf = requestAnimationFrame(renderAll); }, { start: () => { drag = null; temp = null; stage.classList.remove('panning'); } });
  const rectHtml = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  svg.addEventListener('pointermove', e => {
    const p = scr2w(e); mouse = p; let lv = ''; if (calc) { const g = calc.g, i = Math.floor((p[0] - g.x) / g.cell), j = Math.floor((p[1] - g.y) / g.cell); if (i >= 0 && j >= 0 && i < g.cols && j < g.rows) lv = ` · ${r1((S().view === 'dir' && calc.dfields ? calc.dfields : calc.fields)[+S().band || 0][j * g.cols + i])} ${+S().band ? 'dB' : 'dB(A)'}${S().view === 'dir' ? ' direkt' : ''}${calc.stale ? ' (veraltet)' : ''}`; }
    $('#ac-coord').textContent = `x ${r1(p[0])} m · y ${r1(p[1])} m` + lv; if (!drag) return;
    if (drag.mode === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`); return; }
    const sn = v => e.altKey ? r2(v) : Math.round(v / .1) * .1;
    if (drag.mode === 'move') { const dx = p[0] - drag.start[0], dy = p[1] - drag.start[1]; ac.spk.concat(ac.aud).forEach(o => { const g = drag.orig[o.id]; if (!g) return; if (o.pts) { const sx = sn(dx), sy = sn(dy); o.pts = g.map(q => [r2(q[0] + sx), r2(q[1] + sy)]); syncBox(o); } else { o.x = r2(sn(g[0] + dx)); o.y = r2(sn(g[1] + dy)); } }); drag.moved = true; }
    else if (drag.mode === 'vert') { const a = ac.aud.find(x => x.id === drag.id); if (a) { a.pts[drag.i] = [r2(sn(p[0])), r2(sn(p[1]))]; syncBox(a); } drag.moved = true; }
    else if (drag.mode === 'rot') { const s = ac.spk.find(x => x.id === drag.id); let ang = Math.atan2(p[0] - s.x, -(p[1] - s.y)) * 180 / Math.PI; ang = e.altKey ? ang : Math.round(ang / (e.shiftKey ? 45 : 5)) * (e.shiftKey ? 45 : 5); s.r = r1(ang); drag.moved = true; }
    else if (drag.mode === 'subline') { const q = e.shiftKey ? p : (Math.abs(p[0] - drag.a[0]) > Math.abs(p[1] - drag.a[1]) * 3 ? [p[0], drag.a[1]] : Math.abs(p[1] - drag.a[1]) > Math.abs(p[0] - drag.a[0]) * 3 ? [drag.a[0], p[1]] : p); drag.b = q; const L = Math.hypot(q[0] - drag.a[0], q[1] - drag.a[1]), t = world.querySelector('.ac-sl'); if (t) t.remove();
      world.insertAdjacentHTML('beforeend', `<g class="ac-sl"><line x1="${drag.a[0]}" y1="${drag.a[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#7c3aed" stroke-width="${3 / view.z}" stroke-dasharray="${8 / view.z} ${5 / view.z}"/><circle cx="${drag.a[0]}" cy="${drag.a[1]}" r="${5 / view.z}" fill="#7c3aed"/><circle cx="${q[0]}" cy="${q[1]}" r="${5 / view.z}" fill="#7c3aed"/><text x="${(drag.a[0] + q[0]) / 2}" y="${(drag.a[1] + q[1]) / 2 - 8 / view.z}" font-size="${13 / view.z}" text-anchor="middle" fill="#7c3aed" font-weight="700">${de(L, 1)} m verfügbar</text></g>`); return; }
    else if (drag.mode === 'aud' || drag.mode === 'marq') { temp = rectHtml(drag.mode === 'aud' ? 'ac-aud ac-tmp' : 'ac-marq', Math.min(drag.a[0], p[0]), Math.min(drag.a[1], p[1]), Math.abs(p[0] - drag.a[0]), Math.abs(p[1] - drag.a[1])); const t = world.querySelector('.ac-tmp,.ac-marq'); if (t) t.remove(); world.insertAdjacentHTML('beforeend', temp); return; }
    cancelAnimationFrame(window._acraf); window._acraf = requestAnimationFrame(renderAll);
  });
  svg.addEventListener('pointerup', e => {
    if (!drag) return; const d = drag, p = scr2w(e); drag = null; temp = null; stage.classList.remove('panning');
    if (d.mode === 'subline') { const t = world.querySelector('.ac-sl'); if (t) t.remove(); const b2 = d.b || p, L = Math.hypot(b2[0] - d.a[0], b2[1] - d.a[1]); setTool('select'); if (L < .5) { showToast('Linie ist zu kurz. Vom einen zum anderen Ende ziehen.', 'info'); return; }
      const ux = (b2[0] - d.a[0]) / L, uy = (b2[1] - d.a[1]) / L, cx = (d.a[0] + b2[0]) / 2, cy = (d.a[1] + b2[1]) / 2, az = audZ(), tg = az.length ? [az.reduce((a, z) => a + z.x + z.w / 2, 0) / az.length, az.reduce((a, z) => a + z.y + z.h / 2, 0) / az.length] : [cx, cy + 10];
      let nx = -uy, ny = ux; if ((tg[0] - cx) * nx + (tg[1] - cy) * ny < 0) { nx = -nx; ny = -ny; } // Blick zum Publikum
      subDialog({ cx: r2(cx), cy: r2(cy), width: r1(L), r: r1(((Math.atan2(nx, -ny) * 180 / Math.PI) + 360) % 360) }); return; }
    if (d.mode === 'aud') { const w = Math.abs(p[0] - d.a[0]), h = Math.abs(p[1] - d.a[1]); if (w > 1 && h > 1) { const q = ensurePts({ id: uid(), t: d.t, x: Math.round(Math.min(d.a[0], p[0]) / .5) * .5, y: Math.round(Math.min(d.a[1], p[1]) / .5) * .5, w: Math.round(w / .5) * .5, h: Math.round(h / .5) * .5 }); ac.aud.push(q); sels = new Set([q.id]); commit(); setTool('select'); return; } renderAll(); return; }
    if (d.mode === 'marq') { const x1 = Math.min(d.a[0], p[0]), x2 = Math.max(d.a[0], p[0]), y1 = Math.min(d.a[1], p[1]), y2 = Math.max(d.a[1], p[1]); if (x2 - x1 > .2 || y2 - y1 > .2) { sels = new Set(d.base); ac.spk.forEach(s => { if (s.x >= x1 && s.x <= x2 && s.y >= y1 && s.y <= y2) sels.add(s.id); }); ac.aud.forEach(a => { if (a.x < x2 && a.x + a.w > x1 && a.y < y2 && a.y + a.h > y1) sels.add(a.id); }); } renderAll(); return; }
    if (d.moved) commit(); renderAll();
  });
  svg.addEventListener('wheel', e => { // wie im Site-Plan: Trackpad-Wischen verschiebt, Mausrad, Strg und Pinch zoomen
    e.preventDefault(); const r = svg.getBoundingClientRect(), zoomy = e.ctrlKey || e.metaKey || e.deltaMode === 1 || (Math.abs(e.deltaY) >= 100 && e.deltaX === 0);
    if (!zoomy) { view.x -= e.deltaX; view.y -= e.deltaY; renderAll(); return; }
    const mx = e.clientX - r.left, my = e.clientY - r.top, k = Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), nz = Math.max(2, Math.min(500, view.z * k)); view.x = mx - (mx - view.x) * nz / view.z; view.y = my - (my - view.y) * nz / view.z; view.z = nz; renderAll(); }, { passive: false });
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) { if (e.key === 'Escape') e.target.blur(); return; }
    if (pickCb && e.key === 'Escape') { pickCb = null; stage.style.cursor = ''; $('#pl-banner').hidden = true; const c = pickCancel; pickCancel = null; if (c) c(); return; }
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (k === ' ') { spaceDown = true; stage.classList.add('space'); e.preventDefault(); return; }
    if (mod && k === 'z') { e.preventDefault(); undo(); return; }
    if (mod && k === 'd') { e.preventDefault(); dup(); return; }
    if (mod && k === 'c') { e.preventDefault(); copy(); return; }
    if (mod && k === 'x') { e.preventDefault(); copy(); delSel(); return; }
    if (mod && k === 'v') { e.preventDefault(); paste(); return; }
    if (mod && k === 'a') { e.preventDefault(); sels = new Set(ac.spk.map(s => s.id).concat(ac.aud.map(a => a.id))); renderAll(); return; }
    if (k === 'enter') { calcNow(); return; }
    if (k === 'p' && !mod) { toPlan(); return; }
    if (k === 'f' && !mod) { fit(); renderAll(); return; }
    if (k === 'a' && !mod) { setTool('aud'); return; }
    if (k === 'l' && !mod) { go('subline'); return; }
    if (k === 's' && !mod) { setTool('stage'); return; }
    if (k === 'v' && !mod) { setTool('select'); return; }
    if (k.startsWith('arrow') && sels.size) { e.preventDefault(); const st = e.shiftKey ? 1 : .1, dx = k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, dy = k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0; ac.spk.concat(ac.aud).forEach(o => { if (!sels.has(o.id)) return; if (o.pts) { o.pts = o.pts.map(q => [r2(q[0] + dx), r2(q[1] + dy)]); syncBox(o); } else { o.x = r2(o.x + dx); o.y = r2(o.y + dy); } }); commit(); renderAll(); return; }
    if (k === 'escape') { if (tool !== 'select') setTool('select'); else { sels.clear(); renderAll(); } return; }
    if ((k === 'delete' || k === 'backspace') && sels.size) { e.preventDefault(); delSel(); }
  });
  document.addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; stage.classList.remove('space'); } });

  // ---------- Sub-Anordnung ----------
  function subDialog(line) {
    const subs = ac.spk.filter(s => mdl(s.m).t === 'sub'), sel = subs.filter(s => sels.has(s.id)), src = sel.length ? sel : subs, mains = ac.spk.filter(s => !['sub', 'mon'].includes(mdl(s.m).t));
    const cen = src.length ? [src.reduce((a, s) => a + s.x, 0) / src.length, src.reduce((a, s) => a + s.y, 0) / src.length] : mains.length ? [mains[0].x, mains[0].y] : [0, 0];
    // Achse der vorhandenen Sub-Reihe bestimmen: Blickrichtung steht senkrecht dazu, die Breite wird für „wie aufgestellt“ gemerkt
    let r0 = src.length ? ((src.find(s => !s.pol) || src[0]).r || 0) : (mains[0] ? mains[0].r || 0 : 0), span = 0;
    if (src.length > 1) { let sxx = 0, syy = 0, sxy = 0; src.forEach(s => { const dx = s.x - cen[0], dy = s.y - cen[1]; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }); const th = .5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th), ts = src.map(s => (s.x - cen[0]) * ux + (s.y - cen[1]) * uy), long = Math.max(...ts) - Math.min(...ts), perp = Math.max(...src.map(s => Math.abs(-(s.x - cen[0]) * uy + (s.y - cen[1]) * ux)));
      if (long > 0.8 && perp < long * .35) { span = long; const cand = [Math.atan2(uy, ux) * 180 / Math.PI, Math.atan2(uy, ux) * 180 / Math.PI + 180].map(a => ((a % 360) + 360) % 360), dd = (a, b) => Math.abs(((a - b + 540) % 360) - 180); r0 = r1(cand.sort((a, b) => dd(a, r0) - dd(b, r0))[0]); } }
    const v0 = { m: src.length ? src[0].m : AC.SPK.find(x => x.t === 'sub').id, n: src.length ? src.reduce((a, s) => a + (s.n || 1), 0) : 4, x: r2(cen[0]), y: r2(cen[1]), r: r0, bd: src.length ? src[0].bd || 0 : 0, span };
    if (line) { v0.x = line.cx; v0.y = line.cy; v0.r = line.r; v0.span = line.width; span = line.width; }
    const html = `<div class="modal-header"><div class="modal-title">Sub-Anordnung planen</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form ac-res">
        <div class="pl-2"><label>Modell<select class="form-input" id="d-m">${opt(AC.SPK.filter(x => x.t === 'sub').map(x => [x.id, x.name]), v0.m)}</select></label>${num('d-n', 'Anzahl Subs', v0.n, 1, 1, 32)}</div>
        <div class="pl-hint" style="margin-top:0">${line ? `<b>Sub-Linie: ${de(line.width, 1)} m</b>, Blick zum Publikum.` : 'Tipp: Mit dem Werkzeug <b>Sub-Linie</b> (Taste L) ziehst du einfach im Plan, wo die Subs stehen dürfen.'} <button type="button" class="btn btn-ghost btn-sm" id="d-line">Linie ${line ? 'neu ' : ''}ziehen</button></div>
        <div class="pl-2">${num('d-w', 'Verfügbare Breite (m)', line ? line.width : span ? Math.round(span * 10 + 10) / 10 : 6, .5, .5, 40)}<label>Ziel<select class="form-input" id="d-goal">${opt([['even', 'Gleichmäßig im Publikum'], ['max', 'Maximaler Pegel'], ['stage', 'Bühne/hinten leise']], 'even')}</select></label></div>
        <details class="ac-sec" ${line ? '' : 'open'}><summary>Position genau</summary><div class="ac-secb"><div class="pl-2">${num('d-x', 'Mitte X (m)', v0.x, .5)}${num('d-y', 'Mitte Y (m)', v0.y, .5)}</div><div class="pl-2">${num('d-r', 'Blickrichtung (°)', v0.r, 5)}<div></div></div></div></details>
        <div class="pl-2"><div></div><label>Aufstellung<select class="form-input" id="d-bd">${opt([[0, 'Freistehend'], [1, 'An der Wand (+3 dB)'], [2, 'In der Ecke (+6 dB)']], v0.bd)}</select></label></div>
        <label class="pl-chk"><input type="checkbox" id="d-rep" ${src.length ? 'checked' : ''} ${src.length ? '' : 'disabled'}> ${src.length ? (sel.length ? 'Die ' + sel.length + ' ausgewählten Subs ersetzen' : 'Alle ' + subs.length + ' vorhandenen Subs ersetzen') : 'Keine Subs vorhanden, neue werden gesetzt'}</label>
        <div class="ac-btns"><button class="btn btn-primary" id="d-cmp">Empfehlung berechnen</button></div>
        <div id="d-res"><div class="pl-hint">Die Reihe bleibt eine Gerade. Verglichen werden Abstand (Kontakt, Zahnlücke, gespreizt, wie aufgestellt), Drehung (alle vorn, abwechselnd 180° gedreht, hintere Reihe gedreht) und Versatz (vor und zurück, Bogen) nur im Bassbereich (63 und 125 Hz): Gleichmäßigkeit im Publikum, Pegel und Abstrahlung nach hinten. Danach die passende Anordnung übernehmen.</div></div>
      </div>`;
    const { m, close } = overlayModal(html); m.classList.add('ac-res-modal'); const g = id => m.querySelector('#' + id);
    const rowIn = () => ({ m: g('d-m').value, n: Math.max(1, parseInt(g('d-n').value) || 1), cx: parseFloat(g('d-x').value) || 0, cy: parseFloat(g('d-y').value) || 0, r: parseFloat(g('d-r').value) || 0, bd: +g('d-bd').value, span: v0.span || 0, width: parseFloat(g('d-w').value) || 0, goal: g('d-goal').value });
    let last = null;
    g('d-line').onclick = () => { close(); go('subline'); };
    g('d-cmp').onclick = () => {
      if (!audZ().length) return showToast('Erst eine Publikumsfläche aufziehen', 'info');
      try { last = AC.subPlan({ aud: JSON.parse(JSON.stringify(ac.aud)), cfg: cfg(), ze: +S().ear || 1.7, ...rowIn() }); } catch (e) { return showToast(e.message, 'error'); }
      const r = last, dd = x => de(x, 1), cw = 200, ch = 90;
      const top = x => { const W = r.width || 1, sc = (cw - 20) / Math.max(W, (Math.max(...x.ls) - Math.min(...x.ls)) + r.w), bw = Math.max(5, r.w * sc), X = l => cw / 2 + l * sc;
        return `<svg viewBox="0 0 ${cw} 64" width="100%" style="background:var(--surface-2,#f3f4f6);border-radius:8px"><line x1="${X(-W / 2)}" y1="34" x2="${X(W / 2)}" y2="34" stroke="#c4b5fd" stroke-width="6" stroke-linecap="round"/>` + x.ls.map(l => `<rect x="${X(l) - bw / 2}" y="26" width="${bw}" height="16" rx="2" fill="#2563eb"/>`).join('') + `<path d="M${cw / 2} 50 l0 9 m-4 -4 l4 4 l4 -4" stroke="#6b7280" fill="none" stroke-width="1.4"/><text x="${cw / 2 + 8}" y="60" font-size="8" fill="#6b7280">Publikum</text><text x="${X(-W / 2)}" y="16" font-size="8" fill="#6b7280">${dd(W)} m verfügbar</text></svg>`; };
      const cardHtml = x => `<div class="ac-card ${x.type === r.best ? 'chg' : ''}" style="border:1px solid ${x.type === r.best ? '#2563eb' : '#d1d5db'};border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px">
          <div><b>${esc(x.name)}</b>${x.type === r.best ? ' <span style="color:#2563eb">· Empfehlung</span>' : ''}</div>${top(x)}
          <div class="pl-hint" style="margin:0">Streuung im Publikum <b>${dd(x.sd)} dB</b> (kleiner = gleichmäßiger) · Pegel ${dd(x.mean)} dB · Richtung Bühne ${dd(x.rear)} dB${x.alias ? `<br><b style="color:#b45309">⚠ Lücke ${dd(x.gap)} m: Auslöschungen zwischen den Subs</b>` : ''}</div>
          <button class="btn btn-secondary btn-sm" data-ap="${x.type}">Wählen</button></div>`;
      const cv = r.curve, sdMax = Math.max(...cv.map(c => c.sd), 1), mnMax = Math.max(...cv.map(c => c.mean)), mnMin = Math.min(...cv.map(c => c.mean)), smax = Math.max(...cv.map(c => c.s), 1), sx = v => 10 + v / smax * 260, sy = (v, a, b) => 110 - (v - a) / Math.max(1e-6, b - a) * 90;
      const line = (key, a, b, col) => `<polyline fill="none" stroke="${col}" stroke-width="2" points="${cv.filter(c => c.layout === 'block').sort((p, q) => p.s - q.s).map(c => sx(c.s) + ',' + sy(c[key], a, b)).join(' ')}"/>`;
      const chart = cv.length ? `<svg viewBox="0 0 290 130" width="100%"><line x1="10" y1="110" x2="280" y2="110" stroke="#9ca3af"/>${line('mean', mnMin, mnMax, '#2563eb')}${line('sd', 0, sdMax, '#dc2626')}<text x="10" y="124" font-size="10" fill="#6b7280">Abstand 0 → ${smax.toFixed(1)} m · blau Pegel · rot Streuung (kleiner ist besser)</text></svg>` : '';
      const g3 = r.rows.map(cardHtml).join('');
      g('d-res').innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">${g3}</div>${chart}
        ${r.notes.map(n => `<div class="pl-hint">${esc(n)}</div>`).join('')}<div class="pl-hint">${r.all} Varianten gerechnet. Bewertet im Bassbereich (63- und 125-Hz-Band), idealisiert ohne Raum. Ersetzt keine Messung. Nach dem Wählen passt der Optimierer Delay und Pegel an.</div>`;
    };
    if (line && audZ().length) setTimeout(() => g('d-cmp').click(), 30); // aus der Linie: Empfehlung sofort zeigen
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-ap]'); if (!b || !last) return; const row = last.rows.find(x => x.type === b.dataset.ap), repl = g('d-rep').checked ? src : [], g0 = repl.length ? repl[0].g : undefined;
      const nw = row.spk.map(q => Object.assign({ id: uid() }, q, g0 != null ? { g: g0 } : {})), rid = repl.map(q => q.id);
      ac.spk.forEach(t => { const i = rid.indexOf(t.on); if (t.on && i >= 0) t.on = nw[Math.min(i, nw.length - 1)].id; });
      ac.spk = ac.spk.filter(q => !rid.includes(q.id)).concat(nw); sels = new Set(nw.map(q => q.id)); commit(); renderAll(); close(); showToast('Sub-Anordnung „' + row.name + '“ übernommen', 'success', 2500);
    });
  }
  // ---------- Optimierer ----------
  function runOpt() {
    if (busy) return; if (!ac.spk.length) return showToast('Erst Lautsprecher platzieren', 'info'); if (!audZ().length) return showToast('Erst eine Publikumsfläche aufziehen', 'info');
    const bar = document.createElement('div'); bar.id = 'ac-prog'; bar.innerHTML = '<b>Optimiere …</b><div class="pb"><i></i></div><span></span><button class="btn btn-ghost btn-sm" id="ac-cancel">Abbrechen</button>'; document.body.appendChild(bar);
    let cancelled = false; bar.querySelector('#ac-cancel').onclick = () => { cancelled = true; if (worker) { worker.terminate(); worker = null; } bar.remove(); setBusy(null); };
    setBusy('Optimiere …'); const pm = ac.perm, inp = { spk: JSON.parse(JSON.stringify(ac.spk)), aud: JSON.parse(JSON.stringify(ac.aud)), cfg: cfg(), ze: +S().ear || 1.7, T: +ac.tgt.T, lfT: +ac.tgt.lf, haas: +ac.tgt.haas, use: ac.tgt.use || 'mixed', slope: ac.tgt.slope != null ? +ac.tgt.slope : undefined, perm: Object.assign({}, pm) };
    job({ type: 'opt', inp }, (p, m) => { bar.querySelector('i').style.width = Math.round(p * 100) + '%'; bar.querySelector('span').textContent = m || ''; }).then(r => {
      if (cancelled) return; bar.remove(); setBusy(null); ac.res = { at: Date.now(), r }; commit(false); showResult(ac.res);
    }).catch(err => { if (cancelled) return; bar.remove(); setBusy(null); showToast(err.message || 'Optimierung fehlgeschlagen', 'error'); });
  }
  // Tabelle aus einer Lautsprecherliste
  function devNotes(s) {
    const m = mdl(s.m), o = []; if (m.dv) {
      if (s.d > 0) o.push(!m.dv.dMax && !m.dv.dNet ? 'Delay extern im Controller (Gerät hat keinen Delay)' : s.d <= m.dv.dMax ? 'Delay am Gerät (' + de(m.dv.dStep) + '-ms-Schritte)' : s.d <= m.dv.dNet ? 'Delay über ' + m.dv.net + ' (bis ' + m.dv.dNet + ' ms)' : 'Delay extern (Controller)');
      if (s.lp && m.dv.xoList !== null) o.push('Tiefpass ' + s.lp + ' Hz am Gerät'); if (s.pol) o.push('Polarität am Gerät umschalten');
    } else { if (s.d > 0) o.push('Delay im Controller / Prozessor'); if (s.hp) o.push('Hochpass ' + s.hp + ' Hz im Controller'); if (s.pol) o.push('Polarität im Controller'); }
    if (s.ro) o.push('Rollen ' + de(s.ro) + '°'); if (s.on) o.push('Auf Sub mit Distanzstange ' + de(s.pole != null ? s.pole : 1) + ' m'); if (s.arr) o.push('Sub-Anordnung: ' + (AC.ARR[s.arr] || s.arr)); if (s.bd) o.push(s.bd === 2 ? 'In der Ecke' : 'An der Wand');
    if ((s.g || 0) < -0.01) o.push('Reserve ' + de(-(s.g || 0)) + ' dB'); return o.join('; ');
  }
  const COLS = [{ t: 'Nr', w: 4 }, { t: 'Gerät', w: 8 }, { t: 'Rolle', w: 5 }, { t: 'x / y (m)', w: 6 }, { t: 'Höhe (m)', w: 3.5, a: 'right' }, { t: 'Drehung (°)', w: 4, a: 'right' }, { t: 'Neigung (°)', w: 4, a: 'right' }, { t: 'Pegel (dB)', w: 3.5, a: 'right' }, { t: 'Delay (ms)', w: 3.5, a: 'right' }, { t: 'Pol.', w: 3.6 }, { t: 'HP / LP (Hz)', w: 4 }, { t: 'Hinweise zum Gerät', w: 14 }];
  // Tiefe jeder Box senkrecht zur Bühne (Blickrichtung der ersten Reihe, bevorzugt Subs), ab der vordersten Reihe
  function depthRows(list, nm) {
    const subs = list.filter(s => mdl(s.m).t === 'sub'), base = subs.length ? subs : list;
    const a = Math.atan2(base.reduce((t, s) => t + Math.sin(rad(s.r || 0)), 0), base.reduce((t, s) => t + Math.cos(rad(s.r || 0)), 0)), dx = Math.sin(a), dy = -Math.cos(a);
    const dep = s => s.x * dx + s.y * dy, lat = s => s.x * Math.cos(a) + s.y * Math.sin(a), d0 = Math.min(...list.map(dep));
    const front = list.filter(s => dep(s) - d0 < .3), l0 = front.reduce((t, s) => t + lat(s), 0) / front.length;
    const rows = list.slice().sort((p, q) => dep(p) - dep(q)).map(s => { const d = dep(s) - d0; return [nm[s.id], mdl(s.m).name + ((s.n || 1) > 1 ? ' ×' + s.n : ''), roleName[roleOf(s)], de(d, 2), de(lat(s) - l0, 2), de(d / 343 * 1000, 2)]; });
    return { axis: Math.round(((a * 180 / Math.PI) % 360 + 360) % 360), ref: subs.length ? 'Subwoofer' : 'vorderste Boxen', rows };
  }
  // Monitorwege: Monitore mit gleichem Namen (Feld „Monitorweg“) bilden einen Weg, ohne Namen ist jeder Monitor ein eigener Weg.
  // Wirkort = nächste Bühnenzone (ohne Zone: Mitte aller Monitore). Wege mit gleichem Wirkort werden zeitlich auf den entferntesten Weg gebracht.
  function monReport(list, nm) {
    const mons = list.filter(s => roleOf(s) === 'mon'); if (!mons.length) return null;
    const zc = stgZ().map((a, i) => { ensurePts(a); const n = a.pts.length || 1; return { n: a.name || 'Bühne ' + (i + 1), x: a.pts.reduce((t, p) => t + p[0], 0) / n, y: a.pts.reduce((t, p) => t + p[1], 0) / n }; });
    if (!zc.length) zc.push({ n: 'Mitte der Monitore', x: mons.reduce((t, s) => t + s.x, 0) / mons.length, y: mons.reduce((t, s) => t + s.y, 0) / mons.length });
    const lines = {}; mons.forEach(s => { const k = s.ln || 'Weg ' + nm[s.id]; (lines[k] = lines[k] || []).push(s); });
    const HEAD = 1.6, L = Object.keys(lines).map(k => { const g = lines[k], cx = g.reduce((t, s) => t + s.x, 0) / g.length, cy = g.reduce((t, s) => t + s.y, 0) / g.length, zo = zc.reduce((b, z) => (Math.hypot(z.x - cx, z.y - cy) < Math.hypot(b.x - cx, b.y - cy) ? z : b), zc[0]);
      const d = g.reduce((t, s) => t + Math.hypot(s.x - zo.x, s.y - zo.y, (s.z != null ? s.z : mdl(s.m).z) - HEAD), 0) / g.length; return { k, g, zo, d, t: d / 343 * 1000 }; });
    const mx = {}; L.forEach(l => { mx[l.zo.n] = Math.max(mx[l.zo.n] || 0, l.t); });
    const rows = L.sort((p, q) => p.zo.n.localeCompare(q.zo.n) || p.k.localeCompare(q.k)).map(l => [l.k, l.g.map(s => mdl(s.m).name + ((s.n || 1) > 1 ? ' ×' + s.n : '')).join(', '), l.zo.n, de(l.d, 2), de(l.t, 2), de(mx[l.zo.n] - l.t, 2)]);
    const multi = L.some(l => L.some(o => o !== l && o.zo === l.zo)); return { rows, multi };
  }
  function rowOf(s, nm) {
    const m = mdl(s.m), t = s.tilt != null ? s.tilt : (m.tilt || 0), z = s.z != null ? s.z : m.z;
    return [nm[s.id], m.name + ((s.n || 1) > 1 ? ' ×' + s.n : ''), roleName[roleOf(s)], de(s.x) + ' / ' + de(s.y), de(z), m.t === 'sub' ? 'Kugel' : de(((s.r || 0) % 360 + 360) % 360), m.t === 'sub' ? '–' : de(t), de(s.g || 0), de(s.d || 0, 2), s.pol ? 'gedreht' : 'normal', m.t === 'sub' ? (m.dv && m.dv.xoList === null ? '–' : (s.lp || m.xo) + ' LP') : (s.hp ? s.hp + ' HP' : '–'), devNotes(s)];
  }
  const rowsHtml = (list, orig, nm) => list.map(s => { const cells = rowOf(s, nm), o = orig && orig.find(q => q.id === s.id), oc = o ? rowOf(o, nm) : null; return '<tr>' + cells.map((c, i) => `<td class="${COLS[i].a === 'right' ? 'r' : ''} ${oc && oc[i] !== c && i >= 3 && i <= 10 ? 'chg' : ''}">${esc(c)}${oc && oc[i] !== c && i >= 3 && i <= 10 ? `<small>vorher ${esc(oc[i])}</small>` : ''}</td>`).join('') + '</tr>'; }).join('');
  function showResult(res) {
    if (!res) return; const r = res.r, nm = names(), b = r.before.aud, a = r.after.aud, f = x => x ? de(x) : '–';
    const kp = (l, x, y, u) => `<div class="kp"><b>${y}${u}</b><span>${l}</span><small>vorher ${x}${u}</small></div>`;
    const html = `<div class="modal-header"><div class="modal-title">Optimierung – Ergebnis</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form ac-res">
        <div class="kps">${kp('Mittelpegel (500 Hz–2 kHz)', f(b.mid.me), f(a.mid.me), ' dB')}${b.shape != null ? kp('Abweichung vom Zielverlauf', f(b.shape), f(a.shape), ' dB') : ''}${kp('Streuung (Std.-Abw.)', f(b.mid.sd), f(a.mid.sd), ' dB')}${kp('Fläche ±3 dB', Math.round(b.mid.p3), Math.round(a.mid.p3), ' %')}${kp('Spanne min–max', f(b.mid.d), f(a.mid.d), ' dB')}</div>
        ${r.notes.map(n => `<div class="pl-warn">${esc(n)}</div>`).join('')}
        <div class="ac-tblw"><table class="ac-tbl"><thead><tr>${COLS.map(c => `<th class="${c.a === 'right' ? 'r' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody>${rowsHtml(r.spk, r.orig, nm)}</tbody></table></div>
        <div class="pl-hint">Gelb markiert = geändert. Drehung 0° zeigt zur Planoberkante, im Uhrzeigersinn positiv. Pegel 0 dB = Vollaussteuerung. Delay ist relativ, der kleinste Wert ist 0. Maximal erreichbarer Mittelpegel: ${f(r.Lmax)} dB bei Ziel ${f(r.T)} dB${r.X ? ` und ${r.X.res} dB Reserve je Box. Zielverlauf ${de(r.X.slope)} dB je Entfernungsverdopplung ab der Mitte des Publikums (${de(Math.round(r.X.r0 * 10) / 10)} m von den Hauptlautsprechern)` : ''}.</div>
        <div class="ac-btns"><button class="btn btn-primary" id="r-apply">Übernehmen und berechnen</button><button class="btn btn-secondary" id="r-pdf">PDF-Bericht</button><button class="btn btn-secondary" id="r-csv">CSV</button><button class="btn btn-secondary" id="r-json">JSON</button><button class="btn btn-ghost" id="r-drop">Verwerfen</button></div>
      </div>`;
    const { m, close } = overlayModal(html); m.classList.add('ac-res-modal');
    m.querySelector('#r-apply').onclick = () => { applyRes(r); close(); }; m.querySelector('#r-drop').onclick = () => { ac.res = null; commit(false); close(); renderAll(); };
    m.querySelector('#r-pdf').onclick = () => reportMenu(r.spk); m.querySelector('#r-csv').onclick = () => exportCsv(r.spk); m.querySelector('#r-json').onclick = () => exportJson(r.spk);
  }
  function applyRes(r) {
    r.spk.forEach(n => { const s = ac.spk.find(x => x.id === n.id); if (!s || s.lock) return; ['r', 'tilt', 'ro', 'g', 'd', 'pol', 'hp', 'lp', 'x', 'y', 'z'].forEach(k => { if (n[k] === undefined) delete s[k]; else s[k] = n[k]; }); });
    ac.res = null; commit(); renderAll(); calcNow();
  }
  const REP_VIEWS = [['b0', 0, 'spl', 'Pegelverteilung Breitband dB(A)'], ['b0d', 0, 'dir', 'Pegelverteilung Direktschall dB(A), ohne Hallfeld'], ['b125', 125, 'spl', 'Pegelverteilung 125 Hz (Bassbereich)'], ['b1k', 1000, 'spl', 'Pegelverteilung 1 kHz'], ['b4k', 4000, 'spl', 'Pegelverteilung 4 kHz'], ['dev', 1000, 'dev', 'Gleichmäßigkeit 1 kHz (Abweichung vom Mittel)'], ['dr', 1000, 'dr', 'Verhältnis Direktschall zu Hall bei 1 kHz']];
  let repState = null;
  function repDefaults() {
    if (!repState) { const hid = REP_LAYERS.map(l => l[0]).filter(id => pdata.layers && pdata.layers[id] && pdata.layers[id].v === false); repState = { views: Object.fromEntries(REP_VIEWS.map(v => [v[0], true])), hide: hid, onlyAud: !roomOk(), spk: true, aud: true, table: true, bom: true, method: true, dist: true, rfp: true, rf: false }; }
    return repState;
  }
  function reportMenu(list) {
    list = Array.isArray(list) ? list : ac.spk; const o = repDefaults();
    const cb = (id, label, on, title) => `<label class="pl-chk" ${title ? `title="${esc(title)}"` : ''}><input type="checkbox" data-rp="${id}" ${on ? 'checked' : ''}> ${label}</label>`;
    const present = new Set((pdata.objects || []).map(layerOfO)); if ((pdata.bg || []).length) present.add('hintergrund');
    const sec = (t, body) => `<section class="ex-sec"><div class="ex-st">${t}</div><div class="ac-perm">${body}</div></section>`;
    const html = `<div class="modal-header"><div class="modal-title">Bericht und Export</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="modal-form ac-res ex-form">
      <div class="ex-grid"><div class="ex-side">
      ${sec('Karten', REP_VIEWS.map(v => cb('v:' + v[0], v[3].replace('Pegelverteilung ', '').replace('Gleichmäßigkeit 1 kHz (Abweichung vom Mittel)', 'Gleichmäßigkeit 1 kHz').replace('Verhältnis Direktschall zu Hall bei 1 kHz', 'Direkt zu Hall'), o.views[v[0]])).join(''))}
      ${sec('Ebenen im Plan', REP_LAYERS.filter(l => present.has(l[0])).map(l => cb('l:' + l[0], l[1], !o.hide.includes(l[0]))).join(''))}
      ${sec('Darstellung', cb('onlyAud', 'Pegelfarben nur auf Publikum', o.onlyAud, 'Aus: Farben im ganzen Raum (bei geschlossenen Wänden) bzw. Rechenbereich') + cb('spk', 'Lautsprecher', o.spk) + cb('aud', 'Publikumsflächen', o.aud))}
      ${sec('Seiten', cb('table', 'Einstelltabelle', o.table) + cb('bom', 'Geräteliste', o.bom) + cb('method', 'Methodik und Grenzen', o.method) + (list.length > 1 ? cb('dist', 'Abstände zur 1. Reihe', o.dist, 'Tiefe jeder Box senkrecht zur Bühne, gemessen von der vordersten Reihe, mit Laufzeit') : '') + (window.RFUI && RFUI.has() ? cb('rfp', 'Funkplanung', o.rfp) + cb('rf', 'Funk-Geräte in Karten', o.rf, 'Sender, Antennen und Access Points in den Pegelkarten einzeichnen') : ''))}
      </div><div class="ex-main"><div class="ac-prevbox" id="r-prev"><div class="form-hint">Vorschau wird erstellt …</div></div><div class="form-hint" id="r-sum"></div>
      <details class="ac-tblw" open><summary class="ex-st" style="cursor:pointer">Einstelltabelle (Vorschau)</summary><table class="ac-tbl"><thead><tr>${COLS.map(c => `<th class="${c.a === 'right' ? 'r' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody>${rowsHtml(list, null, names())}</tbody></table></details></div></div>
      <p class="form-hint" style="margin:10px 0 0">Das PDF erhält das Firmenlogo und wird im Projekt unter Dateien abgelegt (Ordner Beschallung, mit Version). Bei Bedarf wird die Karte vorher neu berechnet.</p></div>
      <div class="modal-footer ex-foot"><button class="btn btn-ghost" data-close>Schließen</button><span class="ex-sp"></span><button class="btn btn-secondary" id="r-csv">CSV</button><button class="btn btn-secondary" id="r-json">JSON</button><button class="btn btn-primary" id="r-pdf">PDF-Bericht</button></div>`;
    if (!list.length) return showToast('Noch keine Lautsprecher', 'info');
    const { m } = overlayModal(html); m.classList.add('ac-res-modal'); { const mm = m.querySelector('.modal'); if (mm) { mm.style.maxWidth = 'min(1180px, 96vw)'; mm.style.width = 'min(1180px, 96vw)'; } }
    const read = () => { m.querySelectorAll('[data-rp]').forEach(x => { const k = x.dataset.rp, on = x.checked; if (k.startsWith('v:')) o.views[k.slice(2)] = on; else if (k.startsWith('l:')) { const id = k.slice(2); o.hide = o.hide.filter(q => q !== id); if (!on) o.hide.push(id); } else o[k] = on; }); };
    let pt = 0, seq = 0; const prev = () => { clearTimeout(pt); pt = setTimeout(async () => { read(); const vs = REP_VIEWS.filter(v => o.views[v[0]]), n = vs.length + (o.table ? 1 : 0) + (o.bom ? 1 : 0) + (o.method ? 1 : 0) + (o.dist && list.length > 1 ? 1 : 0) + 1, box = m.querySelector('#r-prev'), my = ++seq; m.querySelector('#r-sum').textContent = 'Das PDF enthält ' + vs.length + ' Karte' + (vs.length === 1 ? '' : 'n') + ' und etwa ' + n + ' Seiten.'; if (!box) return;
        if (!vs.length) { box.innerHTML = '<div class="form-hint">Keine Karte gewählt.</div>'; return; } if (!calc || calc.stale) { box.innerHTML = '<div class="form-hint">Die Kartenvorschau erscheint, sobald berechnet wurde. Beim Erstellen des PDFs wird automatisch neu berechnet.</div>'; return; }
        try { const img = await snapshot(vs[0][1], vs[0][2], o); if (my === seq && box.isConnected) box.innerHTML = `<img src="${img}" alt="Vorschau"><div class="form-hint">${esc(vs[0][3])}</div>`; } catch (er) { if (box.isConnected) box.innerHTML = '<div class="form-hint">Vorschau nicht verfügbar.</div>'; } }, 350); };
    m.addEventListener('change', prev); prev();
    m.querySelector('#r-pdf').onclick = e => { read(); if (!Object.values(o.views).some(Boolean) && !o.table && !o.bom && !o.method) return showToast('Bitte mindestens eine Karte oder Seite wählen', 'info'); exportPdf(e.target, list, o); };
    m.querySelector('#r-csv').onclick = () => exportCsv(list); m.querySelector('#r-json').onclick = () => exportJson(list);
  }
  async function save(blob, art, ext, ready) { saveBlobAs(blob, ready || await exportName({ plan: PID, art, ext }, ((plan && plan.name) || 'Beschallung') + ' – ' + art)); }
  function exportCsv(list) { const nm = names(), rows = [COLS.map(c => c.t)].concat(list.map(s => rowOf(s, nm))); save(new Blob(['﻿' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'Lautsprecherliste', 'csv'); }
  function exportJson(list) {
    const nm = names(); save(new Blob([JSON.stringify({ plan: plan.name, date: new Date().toISOString(), hall: hallCfg(), target: ac.tgt, speakers: list.map(s => Object.assign({ name: nm[s.id], model: mdl(s.m).name, role: roleOf(s) }, { x: s.x, y: s.y, z: s.z != null ? s.z : mdl(s.m).z, pan_deg: s.r || 0, tilt_deg: s.tilt != null ? s.tilt : (mdl(s.m).tilt || 0), roll_deg: s.ro || 0, mounted_on_sub: s.on ? nm[s.on] : undefined, pole_m: s.on ? (s.pole != null ? s.pole : 1) : undefined, arrangement: s.arr ? AC.ARR[s.arr] : undefined, boundary: s.bd ? (s.bd === 2 ? 'corner' : 'wall') : 'free-standing', gain_db: s.g || 0, delay_ms: s.d || 0, polarity_inverted: !!s.pol, highpass_hz: s.hp || 0, lowpass_hz: s.lp || 0, count: s.n || 1 })), audience: ac.aud }, null, 2)], { type: 'application/json' }), 'Daten', 'json');
  }
  // Pegelkarte als PNG für den Bericht
  async function inlineBg() { for (const b of (pdata.bg || [])) { if (bgCache[b.src] !== undefined || /^data:/.test(b.src)) continue; try { const bl = await (await fetch(b.src)).blob(); bgCache[b.src] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(bl); }); } catch (e) { bgCache[b.src] = null; } } }
  function snapshot(band, vw, o) {
    o = o || {}; const hide = new Set(o.hide || []);
    return new Promise((resolve, reject) => {
      const rfb = o.rf && ac.rf && ac.rf.dev && ac.rf.dev.length ? ac.rf.dev : [], h = o.noheat ? null : buildHeat(band, vw, o.onlyAud !== false, true), b = (() => { const r = roomOk(); return r ? { x1: r.rect.x1, y1: r.rect.y1, x2: r.rect.x2, y2: r.rect.y2 } : bounds(hide); })(), pad = 1.5, w = (rfb.forEach(d => { b.x1 = Math.min(b.x1, d.x - 3); b.x2 = Math.max(b.x2, d.x + 6); b.y1 = Math.min(b.y1, d.y - 2); b.y2 = Math.max(b.y2, d.y + 2); }), b.x2 - b.x1) + 2 * pad, hh = b.y2 - b.y1 + 2 * pad, k = 1800 / w, Wp = 1800, Hp = Math.round(hh * k) + 70, z0 = view.z, s0 = sels; view.z = k; sels = new Set();
      const [bs, bo] = buildBase(true, hide); buildBase(); let body = bs; if (h) body += `<image href="${h.url}" x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}" preserveAspectRatio="none"/>`; body += bo + (o.aud === false ? '' : ac.aud.map(a => audSvg(a, true)).join('')) + (o.spk === false ? '' : ac.spk.map(s => spkSvg(s, true)).join('')) + (o.rf && window.RFUI ? RFUI.marks(true) : ''); view.z = z0; sels = s0;
      const li = h ? legendInfo(h) : { t: '', a: ['', '', ''] }, gid = vw === 'dev' ? 'linear-gradient(90deg,#2d78d6,#46be64,#46be64,#f55a2a)' : '';
      const grad = vw === 'dev' ? '<stop offset="0" stop-color="#2d78d6"/><stop offset=".4" stop-color="#46be64"/><stop offset=".6" stop-color="#46be64"/><stop offset="1" stop-color="#f55a2a"/>' : '<stop offset="0" stop-color="#2646a0"/><stop offset=".25" stop-color="#28a0dc"/><stop offset=".5" stop-color="#3cbe5a"/><stop offset=".72" stop-color="#f5dc32"/><stop offset=".88" stop-color="#f58228"/><stop offset="1" stop-color="#d72828"/>';
      const str = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wp}" height="${Hp}" viewBox="0 0 ${Wp} ${Hp}"><style>.ac-lbl{font-family:Helvetica,Arial,sans-serif;font-weight:700;fill:#111;paint-order:stroke;stroke:#fff;stroke-width:.12px}.ac-aud{fill:rgba(16,185,129,.08);stroke:#059669;stroke-width:1.5px;stroke-dasharray:6 4;vector-effect:non-scaling-stroke}.ac-aud.stage{fill:rgba(217,119,6,.1);stroke:#d97706}.ac-cone{display:none}text{font-family:Helvetica,Arial,sans-serif}</style><defs>${PL.DEFS}<linearGradient id="lg">${grad}</linearGradient></defs><rect width="${Wp}" height="${Hp}" fill="#fff"/><g transform="translate(${-(b.x1 - pad) * k} ${-(b.y1 - pad) * k}) scale(${k})">${body}</g>${h ? `<text x="20" y="${Hp - 50}" font-size="24" font-weight="700" fill="#111">${esc(li.t)}</text><rect x="20" y="${Hp - 40}" width="420" height="14" rx="4" fill="url(#lg)"/><text x="20" y="${Hp - 12}" font-size="20" fill="#333">${esc(li.a[0])}</text><text x="230" y="${Hp - 12}" font-size="20" text-anchor="middle" fill="#333">${esc(li.a[1])}</text><text x="440" y="${Hp - 12}" font-size="20" text-anchor="end" fill="#333">${esc(li.a[2])}</text>` : ''}</svg>`;
      const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'); cv.width = Wp; cv.height = Hp; cv.getContext('2d').drawImage(img, 0, 0); resolve(cv.toDataURL('image/png')); }; img.onerror = () => reject(new Error('Karte konnte nicht gezeichnet werden')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
    });
  }
  async function exportPdf(btn, list, o) {
    o = o || repDefaults();
    const old = btn.textContent; btn.disabled = true; btn.textContent = 'Erzeuge PDF …';
    try {
      if (!calc || calc.stale) await calcNow(); if (!calc) throw new Error('Keine Berechnung vorhanden');
      await inlineBg(); const nm = names(), imgs = [], hc = hallCfg();
      const views = REP_VIEWS.filter(v => o.views[v[0]] && (v[2] !== 'dr' || hc.st !== 'free')).map(v => [v[1], v[2], v[3]]);
      for (const [bnd, vw, title] of views) imgs.push({ title, data: await snapshot(bnd, vw, o), cap: vw === 'dr' ? 'Positive Werte: Direktschall überwiegt, Sprache gut verständlich. Unter -6 dB wird es zunehmend undeutlich.' : vw === 'dir' ? 'Nur der direkte Schall der Lautsprecher mit Abstrahlwinkel und Entfernung, ohne Hallfeld des Raums. Hinter den Lautsprechern fällt der Pegel ab. Berechnungshöhe ' + de(+S().ear || 1.7) + ' m.' : 'Dauerpegel bei rosa Rauschen. Berechnungshöhe ' + de(+S().ear || 1.7) + ' m.' });
      const st = audStats(1000), stB = audStats(0), dr = audStats(1000, true), wt = list.reduce((a, s) => a + (mdl(s.m).w * (s.n || 1)), 0), pw = list.reduce((a, s) => a + (parseInt(mdl(s.m).pw) || 0) * (s.n || 1), 0);
      const kpi = [{ v: st ? de(st.me) + ' dB' : '–', l: 'Mittelpegel im Publikum (1 kHz)' }, { v: st ? de(st.d) + ' dB' : '–', l: 'Unterschied min–max' }, { v: st ? Math.round(st.p3) + ' %' : '–', l: 'Fläche innerhalb ±3 dB' }, { v: st ? Math.round(st.p6) + ' %' : '–', l: 'Fläche innerhalb ±6 dB' }, { v: String(list.reduce((a, s) => a + (s.n || 1), 0)), l: 'Lautsprecher' }, { v: de(wt) + ' kg', l: 'Gewicht gesamt' }, { v: de(pw) + ' W', l: 'Nennleistung gesamt (RMS/Spitze lt. Datenblatt)' }, { v: dr && hc.st !== 'free' ? de(dr.me) + ' dB' : '–', l: 'Direkt zu Hall, Mittel (1 kHz)' }];
      const stT = { free: 'Freifeld (kein Raum)', empty: 'Halle leer', half: 'Halle halb besetzt', full: 'Halle voll besetzt' }[hc.st];
      const assume = [`Verwendung: ${USE_NAME[ac.tgt.use || 'mixed']}${ac.tgt.use === 'speech' ? ' (Gewichtung auf Verständlichkeit: Mitten und Höhen, Direkt zu Hall, wenig Bass)' : ac.tgt.use === 'music' ? ' (Gewichtung auf Bass und Breitband)' : ''}`, `Raum: ${stT}${hc.st !== 'free' ? `, Höhe ${de(hc.h)} m, Fläche ${de(hc.area, 0)} m², Nachhallzeit leer ${de(hc.rt)} s (1 kHz), mit Publikum ca. ${de(AC.hallRT(hc, 1000))} s` : ''}`, `Zielpegel ${de(ac.tgt.T, 0)} dB Dauerpegel, Crest-Faktor ${de(ac.tgt.crest, 0)} dB, Bass-Anhebung ${de(ac.tgt.lf, 0)} dB`, `Messhöhe ${de(+S().ear || 1.7)} m, Raster ${de(calc.g.cell)} m, Publikumsfläche ${de(hc.aud, 0)} m²`, 'Pegel: Max-SPL laut Hersteller (AES75, 1 m) abzüglich Crest-Faktor, 0 dB Pegel = Vollaussteuerung'];
      const body = { project: plan.project_name, plan: plan.name, date: new Date().toLocaleDateString('de-DE'), kpi, assume, images: imgs, cols: COLS, rows: list.map(s => rowOf(s, nm)), skip: { table: !o.table, bom: !o.bom, method: !o.method }, dist: o.dist && list.length > 1 ? depthRows(list, nm) : null, mon: monReport(list, nm), rf: o.rfp && window.RFUI && RFUI.has() ? (RFUI.report() || null) : null, tableTitle: 'Einstellungen je Lautsprecher',
        rowNotes: ['Drehung: 0° zeigt zur Planoberkante, im Uhrzeigersinn positiv. Neigung positiv = nach oben. Höhe über Boden bis Gehäusemitte.', 'Delay ist relativ zueinander. Der kleinste Wert ist 0 ms. Pegel 0 dB = Vollaussteuerung, negative Werte sind Reserve.'].concat(list.some(s => mdl(s.m).dv) ? ['SUB 918: Delay am Gerät bis 4,5 ms in 0,5-ms-Schritten, darüber per Aurora Net / RDNet bis 21 ms. Tiefpass 70–110 Hz in 10-Hz-Schritten, Polaritätsschalter am Gerät.'] : []),
        notes: (ac.res && ac.res.r ? ac.res.r.notes : []).concat(['Berechnung nur im Direktfeld plus diffusem Nachhall, keine einzelnen Reflexionen, keine Beugung, keine Wetter- oder Windeinflüsse.', 'Subwoofer und Tops summieren bis 125 Hz phasenrichtig, darüber energetisch.', 'Pegelwerte sind Planungswerte. Die Anlage ist vor Ort einzumessen.']), bom: [], method: ['Modell: Pegel jedes Lautsprechers = Max-SPL - Crest + Bandanteil + Pegel - 20 log(Abstand) - Richtwirkung - Luftdämpfung. Die Richtwirkung wird aus den Öffnungswinkeln (-6 dB) angenähert und zu tiefen Frequenzen hin kugelförmig.', 'Nachhallfeld: aus Raumvolumen, Nachhallzeit (frequenzabhängig) und Publikumsabsorption nach Sabine, Anteil jedes Lautsprechers über seinen Bündelungsfaktor.', 'Die Herstellerdaten stammen aus den Datenblättern von dBTechnologies (Stand 11/2026). Der Bericht ersetzt weder ArrayCalc, EASE oder Soundvision noch eine Messung vor Ort.'] };
      if (body.rf) body.rf.plan = await snapshot(0, 'spl', Object.assign({}, o, { rf: true, noheat: true }));
      const g = {}; list.forEach(s => { const m = mdl(s.m), e = g[m.id] || (g[m.id] = { n: 0, w: 0, p: 0, m }); e.n += s.n || 1; e.w += m.w * (s.n || 1); e.p += (parseInt(m.pw) || 0) * (s.n || 1); });
      body.bom = Object.values(g).map(e => [e.m.name, String(e.n), de(e.w) + ' kg', de(e.p) + ' W']); body.bomTotal = ['Summe', String(list.reduce((a, s) => a + (s.n || 1), 0)), de(wt) + ' kg', de(pw) + ' W'];
      const res = await fetch('/api/plans/' + encodeURIComponent(PID) + '/acoustics/report', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('wawi_token') }, body: JSON.stringify(body) });
      if (!res.ok) { let msg = 'PDF fehlgeschlagen'; try { msg = (await res.json()).error || msg; } catch (e) {} throw new Error(msg); }
      const sv = res.headers.get('X-Saved-As'); save(await res.blob(), 'Bericht', 'pdf', decodeURIComponent(res.headers.get('X-File-Name') || '') || null); if (sv) showToast('Im Projekt gespeichert: ' + decodeURIComponent(sv), 'success', 4000);
    } catch (e) { showToast(e.message || 'PDF fehlgeschlagen', 'error'); } finally { btn.disabled = false; btn.textContent = old; }
  }

  $('#ac-undo').addEventListener('click', undo); $('#ac-fit').addEventListener('click', () => { fit(); renderAll(); }); $('#ac-plan').addEventListener('click', toPlan); $('#ac-tune').addEventListener('click', async () => { await new Promise(r => { clearTimeout(saveT); putNow().catch(() => 0).then(r); }); WorkNav.go('/tuning.html?id=' + encodeURIComponent(PID)); }); $('#ac-rep').addEventListener('click', () => reportMenu(null));
  $('#ac-back').addEventListener('click', e => { e.preventDefault(); toPlan(); });
  $('#ac-tog-l').addEventListener('click', () => { document.body.classList.remove('pl-show-r'); document.body.classList.toggle('pl-show-l'); }); $('#ac-tog-r').addEventListener('click', () => { document.body.classList.remove('pl-show-l'); document.body.classList.toggle('pl-show-r'); });
  window.addEventListener('resize', () => renderAll());
  window.__acx = { get ac() { return ac; }, plannerRf: () => (pdata.objects || []).filter(o => (o.fl || pdata.floors[0].id) === pdata.floors[0].id).map(o => { const k = o.rfk || (o.lib === 'ap' || o.lib === 'apDesk' ? 'ap' : o.lib === 'ant' ? 'rx' : o.lib === 'wlrack' ? 'mic' : null); return k ? Object.assign({}, o, { rfk: k }) : null; }).filter(Boolean), commit, wallList, overlayModal, renderAll, buildLib, scr2w, svg, get tool() { return tool; }, hall: () => hallCfg(), center: () => { const r = svg.getBoundingClientRect(); return [r1((r.width / 2 - view.x) / view.z), r1((r.height / 2 - view.y) / view.z)]; },
    pick: (cb, msg, cancel) => { pickCb = cb; pickCancel = cancel || null; stage.style.cursor = 'crosshair'; const b = $('#pl-banner'); b.textContent = msg; b.hidden = false; } };
  if ($('#ac-rf')) $('#ac-rf').addEventListener('click', () => RFUI.open());
  window.__ac = { get ac() { return ac; }, get calc() { return calc; }, calcNow, runOpt, snapshot, renderAll, sel: i => { sels = new Set([i]); renderAll(); } };
  // Handy: reine Ansicht (js/plan-view.js)
  function mountView() {
    const sp = id => ac.spk.find(s => s.id === id), au = id => ac.aud.find(a => a.id === id), m2 = v => (Math.round(v * 100) / 100).toLocaleString('de-DE') + ' m';
    PLVIEW.mount({
      svg, listName: 'Lautsprecher', view: () => view, move: v => { Object.assign(view, v); world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.z})`); }, redraw: renderAll, fit,
      hit: el => { const s = el.closest('.ac-spk'), a = el.closest('[data-aud]'); return s ? s.dataset.id : a ? a.dataset.aud : null; },
      select: id => { sels = new Set(id ? [id] : []); renderAll(); }, pos: id => { const s = sp(id); if (s) return [s.x, s.y]; const a = au(id); return a && [a.x + a.w / 2, a.y + a.h / 2]; },
      info: id => { const s = sp(id), a = au(id);
        if (s) { const m = mdl(s.m) || {}, tilt = s.tilt != null ? s.tilt : m.tilt || 0; return { t: names()[s.id], s: roleName[roleOf(s)], rows: [['Modell', m.name], ['Anzahl', s.n > 1 ? s.n : ''], ['Höhe Mitte', m2(s.z != null ? s.z : m.z || 0)], ['Drehung', r1(s.r || 0) + '°'], ['Neigung', m.t === 'sub' ? '' : tilt + '°'], ['Pegel', (s.g || 0) + ' dB'], ['Delay', (s.d || 0) + ' ms'], ['Polarität', s.pol ? 'gedreht' : ''], ['Hochpass', s.hp ? s.hp + ' Hz' : ''], ['Tiefpass', m.t === 'sub' ? (s.lp || m.xo) + ' Hz' : ''], ['Stumm', s.mute ? 'ja' : '']] }; }
        if (!a) return null; const st = calc && a.t !== 'stage' ? audStats(+S().band || 0, false, S().view === 'dir') : null;
        return { t: a.t === 'stage' ? 'Bühne (Monitorbereich)' : 'Publikumsfläche', s: '', rows: [['Größe', m2(a.w) + ' × ' + m2(a.h)], ['Mittel', st ? de(st.me) + ' dB' : a.t === 'stage' ? '' : 'erst „Berechnen“ antippen'], ['Minimum / Maximum', st ? de(st.mn) + ' / ' + de(st.mx) + ' dB' : '']] }; },
      list: () => { const n = names(); return ac.spk.map(s => ({ id: s.id, t: n[s.id], s: (s.g || 0) + ' dB · ' + (s.d || 0) + ' ms', g: roleName[roleOf(s)] })).sort((a, b) => a.g.localeCompare(b.g) || a.t.localeCompare(b.t, 'de', { numeric: true })); },
      chips: () => [{ n: 'Stockwerk', v: floorId(), opts: pdata.floors.map(f => [f.id, f.name]), set: v => { S().floor = v; buildBase(); calc = null; fit(); renderAll(); } }].concat(calc ? [{ n: 'Frequenz', v: S().band, opts: [[0, bandName(0)]].concat(AC.BANDS.map(b => [b, bandName(b)])), set: v => { S().band = +v; renderAll(); } }] : []),
      buttons: () => [{ k: 'calc', n: 'Berechnen', run: () => { if (!ac.spk.length) return showToast('In diesem Plan sind keine Lautsprecher.', 'info'); S().heat = true; return calcNow(); } }, { k: 'pdf', n: 'Bericht', run: () => $('#ac-rep').click() }]
    });
  }
  load().then(() => { if (window.PLVIEW && !$('#ac-book')) mountView(); if (/[?&]export=1/.test(location.search)) setTimeout(() => $('#ac-rep') && $('#ac-rep').click(), 400); }).catch(e => { const b = $('#pl-banner'); b.hidden = false; b.textContent = 'Plan konnte nicht geladen werden: ' + (e.message || e); });
})();
