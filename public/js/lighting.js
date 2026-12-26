/* Licht (Modul): Leuchten aus dem Hallenplan patchen – Kanäle, Universen, Adressen, Bestand, Leuchtendatenbank, Export.
   Ändert nur Licht-Felder an den Objekten des Plans (PUT /api/plans/:id/light), der Rest des Plans bleibt unberührt. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), PL = window.PL, MAP = PL.MAP;
  const PID = new URLSearchParams(location.search).get('id');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r2 = n => Math.round(n * 100) / 100, p3 = n => String(n).padStart(3, '0');
  const svg = $('#lx-svg'), world = $('#lx-world'), band = $('#lx-band');
  const LK = ['label', 'ch', 'uni', 'addr', 'afix', 'bst', 'fxd', 'fm', 'lnote', 'pw', 'kgo'];
  const UC = ['#2563eb', '#d97706', '#059669', '#db2777', '#7c3aed', '#0891b2', '#65a30d', '#b45309'];
  const uCol = u => UC[((+u || 1) - 1) % UC.length];
  let plan = null, pdata = { objects: [], floors: [{ id: 'f0', name: 'EG' }], bg: [] }, fixtures = [], LOGO = null;
  let view = { x: 300, y: 200, z: 20 }, sel = new Set(), drag = null, spaceDown = false, hist = [], saveT = 0, dirty = new Set(), lightDirty = false, filter = 'all', q = '', bad = new Set(), lastClick = null;
  const L = () => pdata.light;
  const DEFL = () => ({ lab: { adr: true, name: true, ch: true, type: false }, ord: 'x', u0: 1, gap: 0, grp: true, floor: null });
  const floorId = () => (L().floor && pdata.floors.some(f => f.id === L().floor)) ? L().floor : pdata.floors[0].id;
  const onFl = o => (o.fl || pdata.floors[0].id) === floorId();
  const isFx = o => { const l = MAP[o.lib]; return !!(l && l.dmx); };
  const fxs = () => pdata.objects.filter(isFx);
  const byId = id => pdata.objects.find(o => o.id === id);
  const chOf = o => +o.ch || MAP[o.lib].ch || 1;
  const fxName = f => (f.manufacturer ? f.manufacturer + ' ' : '') + f.model;
  const dbOf = o => o.fxd ? fixtures.find(f => f.id === o.fxd) : null;
  const typeName = o => { const f = dbOf(o); return f ? fxName(f) : MAP[o.lib].name; };
  const nm = o => o.label || typeName(o);
  const has = o => !!(o.uni && o.addr);
  const adr = o => has(o) ? `${o.uni}.${p3(o.addr)}` : '–';
  const endA = o => +o.addr + chOf(o) - 1;
  const typeKey = o => o.lib + '|' + (o.fxd || '') + '|' + (o.fm || '') + '|' + chOf(o);

  // ---------- Laden / Speichern ----------
  function regInvDefs(defs) {
    Object.entries(defs || {}).forEach(([id, d]) => {
      if (MAP[id]) return; const b = MAP[d.base] || MAP.gBox || Object.values(MAP)[0], w = d.w || b.w, h = d.h || b.h, sv = d.svg;
      const e = { id, name: d.name, cat: 'Inventar', layer: b.layer === 'notiz' ? 'licht' : b.layer, w, h, dmx: b.dmx, ch: b.ch, z: b.z, inv: d.key, base: d.base,
        draw: sv ? (ww, hh) => `<svg x="${-ww / 2}" y="${-hh / 2}" width="${ww}" height="${hh}" viewBox="${sv.vb.join(' ')}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${sv.inner}</svg>` : (ww, hh) => b.draw(ww, hh, '') };
      PL.LIB.push(e); MAP[id] = e;
    });
  }
  async function load() {
    plan = await api.get('/api/plans/' + PID); pdata = Object.assign(pdata, plan.data || {}); pdata.objects = pdata.objects || [];
    pdata.floors = (pdata.floors && pdata.floors.length) ? pdata.floors : [{ id: 'f0', name: 'EG' }];
    regInvDefs(pdata.invDefs); pdata.light = Object.assign(DEFL(), pdata.light || {}); L().lab = Object.assign(DEFL().lab, L().lab || {});
    fxs().forEach(o => { if (typeof o.fx === 'string') { o.fxd = o.fxd || o.fx; delete o.fx; dirty.add(o.id); } });
    try { fixtures = await api.get('/api/light-fixtures'); } catch (e) { fixtures = []; }
    $('#lx-name').value = plan.name || 'Plan'; document.title = 'Licht – ' + (plan.name || 'Plan');
    WorkNav.mount($('#wn'), { pid: PID, projectId: plan.project_id, projectName: plan.project_name, name: plan.name, here: 'light', beforeLeave: flush });
    if (pdata.floors.length > 1) { const f = $('#lx-floor'); f.hidden = false; f.innerHTML = pdata.floors.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join(''); f.value = floorId(); f.onchange = () => { L().floor = f.value; lightDirty = true; save(); buildBase(); fit(); renderAll(); }; }
    if (!window.PLVIEW) api.post('/api/projects/' + plan.project_id + '/modules', { module: 'light' }).catch(() => { });
    $('#lx-defs').innerHTML = PL.DEFS; buildBase(); hist = [snap()]; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); fit(); renderAll(); if (dirty.size) save();
    loadLogo();
    if (/[?&]export=1/.test(location.search)) setTimeout(exportDialog, 300);
  }
  const markSaved = t => { $('#lx-save').textContent = t; };
  async function putNow() {
    if (window.PLVIEW || (!dirty.size && !lightDirty)) return; const objects = {};
    dirty.forEach(id => { const o = byId(id); if (!o) return; const c = {}; LK.forEach(k => { c[k] = o[k] === undefined ? null : o[k]; }); objects[id] = c; });
    const body = { objects }; if (lightDirty) body.light = pdata.light; dirty = new Set(); lightDirty = false;
    await api.put('/api/plans/' + PID + '/light', body);
  }
  function save() { if (window.PLVIEW) return; clearTimeout(saveT); markSaved('Ungespeichert …'); saveT = setTimeout(async () => { try { await putNow(); markSaved('Gespeichert'); } catch (e) { markSaved('Fehler beim Speichern'); } }, 600); }
  const flush = () => new Promise(r => { clearTimeout(saveT); putNow().catch(() => 0).then(r); });
  const snap = () => JSON.stringify({ o: fxs().map(o => [o.id, LK.map(k => o[k])]), l: pdata.light });
  function commit(ids, light) {
    (ids || []).forEach(id => dirty.add(id)); if (light) lightDirty = true;
    const s = snap(); if (hist[hist.length - 1] !== s) { hist.push(s); if (hist.length > 80) hist.shift(); }
    save(); renderAll();
  }
  function undo() {
    if (hist.length < 2) return; hist.pop(); const s = JSON.parse(hist[hist.length - 1]);
    s.o.forEach(([id, vals]) => { const o = byId(id); if (!o) return; LK.forEach((k, i) => { if (vals[i] === undefined || vals[i] === null) delete o[k]; else o[k] = vals[i]; }); dirty.add(id); });
    pdata.light = s.l; lightDirty = true; save(); renderAll();
  }
  const set = (o, k, v) => { if (v === undefined || v === null || v === '' || v === false) delete o[k]; else o[k] = v; };

  // ---------- Plan zeichnen ----------
  const layerOfO = o => (MAP[o.lib] && (o.layer || MAP[o.lib].layer)) || 'notiz';
  const BL = [['hintergrund', 'Plan-Grundlage (Import)'], ['gelaende', 'Gelände & Halle'], ['buehne', 'Bühne'], ['bestuhlung', 'Bestuhlung'], ['licht', 'Licht (Traversen, Zubehör)'], ['ton', 'Ton'], ['netzwerk', 'Netzwerk'], ['video', 'Video'], ['strom', 'Strom'], ['fluchtweg', 'Fluchtwege & Sperrzonen'], ['notiz', 'Maße & Text']];
  const bl = () => { if (!Array.isArray(L().bl)) L().bl = L().base ? BL.map(x => x[0]) : ['gelaende']; return L().bl; };
  let baseSvg = '', blOpen = false;
  document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('lx-bl')) blOpen = e.target.open; }, true);
  function buildBase() {
    PL.seat.flags = { row: false, seat: false, tab: false, name: false, dim: false };
    PL.seat.cuts = pdata.objects.filter(q => onFl(q) && ['seatcut', 'escape', 'wall', 'glasswall'].includes(q.lib)).map(q => ({ x: q.x, y: q.y, w: q.w, h: q.h, r: q.r || 0, poly: q.poly || null }));
    const on = new Set(bl());
    let h = (!on.has('hintergrund') ? [] : (pdata.bg || []).filter(onFl)).map(b => `<g transform="translate(${b.x} ${b.y}) rotate(${b.r || 0})" opacity="${b.op != null ? b.op : .4}"><image href="${esc(bgData[b.src] || b.src)}" x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}" preserveAspectRatio="none"/></g>`).join('');
    const rank = o => { const l = MAP[o.lib] || {}; return l.z === 0 ? 0 : (o.lib === 'wall' || o.lib === 'glasswall') ? 1 : 2; };
    pdata.objects.filter(o => onFl(o) && !isFx(o) && on.has(layerOfO(o)) && (layerOfO(o) !== 'notiz' || (MAP[o.lib] && MAP[o.lib].text))).sort((a, b) => rank(a) - rank(b)).forEach(o => {
      const l = MAP[o.lib]; if (!l) return; const fl = (o.fx === true ? ' scale(-1 1)' : '') + (o.fy ? ' scale(1 -1)' : '');
      let body = ''; try { body = l.text ? `<text font-size="${o.h || .5}" text-anchor="middle" dominant-baseline="central" fill="#333">${esc(o.label || '')}</text>` : l.gen ? l.gen(o) : o.poly && PL.seat.polyPath ? PL.seat.polyPath(o.poly, 'rgba(107,114,128,.06)', '#9ca3af', '5 4') : l.draw(o.w, o.h); } catch (e) { body = ''; }
      const lit = layerOfO(o) === 'licht' || (MAP[o.lib].tw);
      h += `<g opacity="${lit ? .8 : .42}" transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})${fl}">${body}</g>`;
    });
    baseSvg = h; $('#lx-base') && ($('#lx-base').innerHTML = h);
  }
  function bounds() {
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; const add = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
    pdata.objects.filter(o => onFl(o) && MAP[o.lib] && !MAP[o.lib].text).forEach(o => { const r = Math.max(o.w || 0, o.h || 0) / 2; add(o.x - r, o.y - r); add(o.x + r, o.y + r); });
    (pdata.bg || []).filter(onFl).forEach(b => { add(b.x - b.w / 2, b.y - b.h / 2); add(b.x + b.w / 2, b.y + b.h / 2); });
    if (x1 > x2) { x1 = 0; y1 = 0; x2 = 30; y2 = 20; } return { x1, y1, x2, y2 };
  }
  function fit() { const b = bounds(), r = svg.getBoundingClientRect(), mob = r.width < 500, w = Math.max(5, b.x2 - b.x1) + (mob ? 1 : 3), h = Math.max(5, b.y2 - b.y1) + (mob ? 1 : 2.5); view.z = Math.min(r.width / w, r.height / h, 60); view.x = r.width / 2 - (b.x1 + b.x2) / 2 * view.z; view.y = r.height / 2 - (b.y1 + b.y2) / 2 * view.z; }
  function calcBad() {
    bad = new Set(); const by = {}; fxs().filter(has).forEach(o => { (by[o.uni] = by[o.uni] || []).push(o); if (endA(o) > 512) bad.add(o.id); });
    Object.values(by).forEach(l => { l.sort((a, b) => a.addr - b.addr); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && +l[j].addr <= endA(l[i]); j++) { bad.add(l[i].id); bad.add(l[j].id); } });
  }
  // Leuchten mit Beschriftung daneben; fs = Schriftgröße in Metern
  function topSvg(fs, forExp) {
    const lab = L().lab, boxes = [], list = fxs().filter(onFl);
    let g = '', t = '';
    list.forEach(o => {
      const l = MAP[o.lib], r = Math.max(.18, Math.hypot(o.w || .3, o.h || .3) / 2), c = bad.has(o.id) ? '#dc2626' : has(o) ? uCol(o.uni) : '#9ca3af', on = sel.has(o.id) && !forExp;
      g += `<g data-id="${o.id}" class="lx-fx"><circle cx="${o.x}" cy="${o.y}" r="${r + .08}" fill="${c}" fill-opacity="${on ? .28 : .14}" stroke="${on ? '#111' : c}" stroke-width="${on ? 2.2 : 1.2}" ${has(o) ? '' : 'stroke-dasharray="3 2"'} vector-effect="non-scaling-stroke"/>` +
        `<g transform="translate(${o.x} ${o.y}) rotate(${o.r || 0})${o.fx === true ? ' scale(-1 1)' : ''}">${l.draw(o.w, o.h)}</g></g>`;
    });
    // Beschriftung: gleiche Geräte nahe beieinander kommen in einen gemeinsamen Block (eine Zeile je Gerät)
    const key = o => (o.fxd || o.lib) + '|' + chOf(o), used = new Set(), cls = [];
    list.forEach(o => { if (used.has(o.id)) return; const cl = [o]; used.add(o.id); for (let i = 0; i < cl.length; i++) list.forEach(p => { if (!used.has(p.id) && key(p) === key(cl[i]) && Math.hypot(p.x - cl[i].x, p.y - cl[i].y) <= 3.2) { used.add(p.id); cl.push(p); } }); cls.push(cl); });
    const colOf = o => bad.has(o.id) ? '#dc2626' : has(o) ? uCol(o.uni) : '#9ca3af';
    cls.forEach(cl => {
      cl.sort((a, b) => (+a.addr || 1e9) - (+b.addr || 1e9) || a.x - b.x);
      const o0 = cl[0], one = cl.length === 1, rows = []; let title = '';
      if (one) { const o = o0; if (lab.adr) rows.push({ a: adr(o) + (o.afix ? ' 🔒' : ''), c: colOf(o) }); if (lab.name) rows.push({ n: nm(o), nb: 1 });
        const m = [lab.ch ? chOf(o) + ' ch' : '', lab.type && o.label ? typeName(o) : '', o.bst ? 'Bestand' : ''].filter(Boolean).join(' · '); if (m) rows.push({ n: m, mu: 1 }); }
      else { title = [lab.name || lab.type ? typeName(o0) : '', lab.ch ? chOf(o0) + ' ch' : ''].filter(Boolean).join(' · ') + (cl.every(o => o.bst) ? ' · Bestand' : '');
        cl.forEach(o => rows.push({ a: lab.adr ? adr(o) + (o.afix ? ' 🔒' : '') : '', n: lab.name && o.label ? o.label : '', c: colOf(o), o })); }
      if (!rows.length && !title) return;
      const per = one ? 9 : 10, ncol = Math.ceil(rows.length / per), RH = fs * 1.22, aw = Math.max(0, ...rows.map(x => (x.a || '').length)) * fs * .6, nw = Math.max(0, ...rows.map(x => (x.n || '').length)) * fs * (one ? .56 : .5);
      const cw = one && rows.some(x => x.a && x.n) ? Math.max(aw, nw) : aw + nw + (aw && nw ? fs * .5 : 0), tw = title.length * fs * .54;
      const w = Math.max(tw, ncol * cw + (ncol - 1) * fs * .8) + fs * .9, h = (title ? RH : 0) + Math.min(rows.length, per) * RH + fs * .5, gap = fs * .5;
      let bx1 = 1e9, by1 = 1e9, bx2 = -1e9, by2 = -1e9; cl.forEach(o => { const r = Math.max(.18, Math.hypot(o.w || .3, o.h || .3) / 2); bx1 = Math.min(bx1, o.x - r); by1 = Math.min(by1, o.y - r); bx2 = Math.max(bx2, o.x + r); by2 = Math.max(by2, o.y + r); });
      const mx = (bx1 + bx2) / 2, my = (by1 + by2) / 2, cands = [];
      [0, 1.4, 3, 5, 8].forEach(d => { const e = d * h; cands.push([bx2 + gap + e * .5, my - h / 2], [bx1 - gap - w - e * .5, my - h / 2], [mx - w / 2, by2 + gap + e], [mx - w / 2, by1 - gap - h - e], [bx2 + gap + e * .4, by2 + gap * .2 + e * .6], [bx1 - gap - w - e * .4, by2 + gap * .2 + e * .6], [bx2 + gap + e * .4, by1 - gap - h - e * .6], [bx1 - gap - w - e * .4, by1 - gap - h - e * .6]); });
      const hit = (x, y) => boxes.some(b => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) || list.some(p => Math.hypot(Math.max(x - p.x, 0, p.x - (x + w)), Math.max(y - p.y, 0, p.y - (y + h))) < .15);
      const [x, y] = cands.find(([x, y]) => !hit(x, y)) || cands[0]; boxes.push([x, y, w, h]);
      const on = cl.some(o => sel.has(o.id)) && !forExp, c0 = colOf(o0);
      const clamp = (o) => [Math.max(x, Math.min(o.x, x + w)), Math.max(y, Math.min(o.y, y + h))];
      const leads = cl.map(o => { const [cx, cy] = clamp(o), r = Math.max(.18, Math.hypot(o.w || .3, o.h || .3) / 2); return (!one || Math.hypot(cx - o.x, cy - o.y) > r + gap * 2.5) ? `<line x1="${o.x}" y1="${o.y}" x2="${cx}" y2="${cy}" stroke="${colOf(o)}" stroke-width=".8" ${one ? '' : 'opacity=".55"'} vector-effect="non-scaling-stroke"/>` : ''; }).join('');
      const ty = y + (title ? RH : 0), ff = 'font-family="Inter,Helvetica,Arial,sans-serif"';
      t += `<g data-id="${o0.id}" data-ids="${cl.map(o => o.id).join(',')}" class="lx-lab">${leads}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${fs * .25}" fill="#fff" fill-opacity=".92" stroke="${on ? '#111' : c0}" stroke-width="${on ? 1.4 : .8}" vector-effect="non-scaling-stroke"/><rect x="${x}" y="${y}" width="${fs * .22}" height="${h}" fill="${c0}"/>` +
        (title ? `<text x="${x + fs * .5}" y="${y + fs * 1.05}" font-size="${fs * .9}" font-weight="700" fill="#111" ${ff}>${esc(title)}</text>` : '') +
        rows.map((r, i) => { const col = Math.floor(i / per), ri = i % per, tx = x + fs * .5 + col * (cw + fs * .8), tyy = ty + fs * (1.05 + ri * 1.22), same = one && r.a && !r.n;
          return `${r.a ? `<text x="${tx}" y="${tyy}" font-size="${fs}" font-weight="700" fill="${r.c || '#111'}" ${ff}>${esc(r.a)}</text>` : ''}${r.n ? `<text x="${one ? tx : tx + aw + (aw ? fs * .5 : 0)}" y="${tyy}" font-size="${r.mu ? fs * .85 : fs}" fill="${r.mu ? '#555' : '#111'}" ${ff}>${esc(r.n)}</text>` : ''}`; }).join('') + '</g>';
    });
    return g + t;
  }
  const _sa = world.setAttribute.bind(world);
  world.setAttribute = function (k, v) { _sa(k, v); if (k === 'transform') { const g = view.z >= 14 ? view.z : view.z * 5; svg.style.backgroundSize = g + 'px ' + g + 'px'; svg.style.backgroundPosition = view.x + 'px ' + view.y + 'px'; } };
  function zoomBy(k) { const r = svg.getBoundingClientRect(), mx = r.width / 2, my = r.height / 2, nz = Math.max(2, Math.min(500, view.z * k)); view.x = mx - (mx - view.x) * nz / view.z; view.y = my - (my - view.y) * nz / view.z; view.z = nz; renderPlan(); }
  function renderPlan() {
    world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`);
    if (!$('#lx-base')) world.innerHTML = `<g id="lx-base">${baseSvg}</g><g id="lx-top"></g>`;
    $('#lx-top').innerHTML = topSvg((svg.clientWidth < 500 ? 7.5 : 9) / view.z);
    const nice = [.5, 1, 2, 5, 10, 20, 50].find(m => m * view.z >= 70) || 100; $('#pl-scale').innerHTML = `<i style="width:${nice * view.z}px"></i>${nice} m`;
  }
  function renderAll() { calcBad(); renderPlan(); renderList(); renderPanel(); }

  // ---------- Liste links ----------
  function sorted() { return fxs().slice().sort((a, b) => (has(a) ? 0 : 1) - (has(b) ? 0 : 1) || (a.uni - b.uni) || (a.addr - b.addr) || (a.x - b.x)); }
  function renderList() {
    const all = fxs(), qq = q.toLowerCase(), fl = pdata.floors.length > 1, flN = o => (pdata.floors.find(f => f.id === (o.fl || pdata.floors[0].id)) || {}).name || '';
    const keep = o => (filter === 'all' || (filter === 'open' && !has(o)) || (filter === 'bad' && bad.has(o.id)) || (filter === 'bst' && o.bst) || (filter === 'fix' && o.afix)) && (!qq || (nm(o) + ' ' + typeName(o) + ' ' + adr(o)).toLowerCase().includes(qq));
    const rows = sorted().filter(keep), cnt = { open: all.filter(o => !has(o)).length, bad: all.filter(o => bad.has(o.id)).length, bst: all.filter(o => o.bst).length, fix: all.filter(o => o.afix).length };
    const chip = (k, n, c) => `<button type="button" class="lx-chip ${filter === k ? 'on' : ''}" data-flt="${k}">${n}${c != null ? ` <b>${c}</b>` : ''}</button>`;
    let h = `<div class="lx-lhead"><input class="form-input" id="lx-q" placeholder="Leuchten suchen …" value="${esc(q)}"><div class="lx-chips">${chip('all', 'Alle', all.length)}${chip('open', 'Ohne Adresse', cnt.open)}${chip('bad', 'Konflikte', cnt.bad)}${chip('fix', 'Fest', cnt.fix)}${chip('bst', 'Bestand', cnt.bst)}</div></div>`;
    if (!all.length) h += `<div class="lx-empty">Im Hallenplan sind noch keine Leuchten. Leuchten in der Bibliothek unter „Licht“ setzen, dann erscheinen sie hier.</div>`;
    let lastU = null;
    h += `<table class="lx-tab"><thead><tr><th>Adresse</th><th>Ch</th><th>Leuchte</th></tr></thead><tbody>` + rows.map(o => {
      const u = has(o) ? o.uni : 0, head = u !== lastU ? `<tr class="lx-uh"><td colspan="3"><i style="background:${u ? uCol(u) : '#9ca3af'}"></i>${u ? 'Universum ' + u : 'Ohne Adresse'}</td></tr>` : ''; lastU = u;
      return head + `<tr data-id="${o.id}" class="${sel.has(o.id) ? 'on' : ''} ${bad.has(o.id) ? 'bad' : ''}"><td class="lx-a">${adr(o)}${has(o) ? `<span>–${p3(endA(o))}</span>` : ''}</td><td>${chOf(o)}</td><td><b>${esc(nm(o))}</b>${o.afix ? ' <span class="lx-ic" title="Adresse fest">🔒</span>' : ''}${o.bst ? ' <span class="lx-tag">Bestand</span>' : ''}<small>${esc(o.label ? typeName(o) : (o.fm ? 'Mode ' + o.fm : MAP[o.lib].cat))}${fl ? ' · ' + esc(flN(o)) : ''}</small></td></tr>`;
    }).join('') + '</tbody></table>';
    const el = $('#lx-list'), had = document.activeElement && document.activeElement.id === 'lx-q', st = el.scrollTop; el.innerHTML = h; el.scrollTop = st;
    if (had) { const i = $('#lx-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }
  $('#lx-list').addEventListener('input', e => { if (e.target.id === 'lx-q') { q = e.target.value; renderList(); } });
  $('#lx-list').addEventListener('click', e => {
    const f = e.target.closest('[data-flt]'); if (f) { filter = f.dataset.flt; renderList(); return; }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return; const id = tr.dataset.id;
    if (e.shiftKey && lastClick) { const ids = [...$('#lx-list').querySelectorAll('tr[data-id]')].map(r => r.dataset.id), a = ids.indexOf(lastClick), b = ids.indexOf(id); if (a >= 0 && b >= 0) ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(i => sel.add(i)); }
    else if (e.metaKey || e.ctrlKey) { if (sel.has(id)) sel.delete(id); else sel.add(id); } else sel = new Set([id]);
    lastClick = id; const o = byId(id); if (o && !onFl(o)) { L().floor = o.fl; $('#lx-floor').value = o.fl; buildBase(); fit(); }
    renderAll();
  });
  $('#lx-list').addEventListener('dblclick', e => { const tr = e.target.closest('tr[data-id]'); if (tr) focusOn(byId(tr.dataset.id)); });
  function focusOn(o) { if (!o) return; const r = svg.getBoundingClientRect(); view.z = Math.max(view.z, 40); view.x = r.width / 2 - o.x * view.z; view.y = r.height / 2 - o.y * view.z; renderPlan(); }

  // ---------- Panel rechts ----------
  const selO = () => [...sel].map(byId).filter(Boolean);
  function modeSel(o) { const f = dbOf(o); return f ? `<label>DMX-Mode<select class="form-input" data-k="fm">${f.modes.map(m => `<option value="${esc(m.name)}" ${m.name === o.fm ? 'selected' : ''}>${esc(m.name)} (${m.ch} ch)</option>`).join('')}</select></label>` : ''; }
  function dbInput(val) { return `<label>Gerät aus der Leuchtendatenbank<input class="form-input" data-k="fxd" list="lx-fxl" autocomplete="off" value="${esc(val)}" placeholder="${fixtures.length ? 'Suchen … (leer = allgemein)' : 'Datenbank leer'}"></label><datalist id="lx-fxl">${fixtures.map(x => `<option value="${esc(fxName(x))}">${esc(x.modes.map(m => m.ch + ' ch').join(', '))}</option>`).join('')}</datalist>`; }
  function uniBars() {
    const use = {}; fxs().filter(has).forEach(o => { use[o.uni] = (use[o.uni] || 0) + chOf(o); });
    const us = Object.keys(use).map(Number).sort((a, b) => a - b); if (!us.length) return '<div class="pl-hint">Noch keine Adressen vergeben.</div>';
    return us.map(u => `<div class="lx-ub"><div class="lx-ubt"><span><i style="background:${uCol(u)}"></i>Universum ${u}</span><b>${use[u]} / 512</b></div><div class="lx-ubb"><i style="width:${Math.min(100, use[u] / 5.12)}%;background:${uCol(u)}"></i></div></div>`).join('');
  }
  function renderPanel() {
    const os = selO(), all = fxs(), el = $('#lx-panel'); let h = '';
    if (!os.length) {
      const chs = all.reduce((a, o) => a + chOf(o), 0), open = all.filter(o => !has(o)).length, lab = L().lab;
      h += `<div class="pl-ptitle">Übersicht</div><table class="lx-stat"><tr><td>Leuchten</td><td>${all.length}</td></tr><tr><td>DMX-Kanäle gesamt</td><td>${chs}</td></tr><tr><td>Ohne Adresse</td><td>${open}</td></tr><tr><td>Konflikte</td><td class="${bad.size ? 'lx-red' : ''}">${bad.size}</td></tr><tr><td>Bestand (nicht packen)</td><td>${all.filter(o => o.bst).length}</td></tr></table>
        <div class="pl-ptitle">Universen</div>${uniBars()}
        <div class="pl-ptitle">Adressen vergeben</div><button class="btn btn-primary btn-sm lx-wide" data-act="auto">Adressen automatisch vergeben …</button>
        <div class="pl-ptitle">Beschriftung im Plan</div><div class="lx-labs">${[['adr', 'Adresse'], ['name', 'Name'], ['ch', 'Kanäle'], ['type', 'Gerätetyp']].map(([k, n]) => `<label class="pl-chk"><input type="checkbox" data-lab="${k}" ${lab[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div>
        <details class="lx-bl" style="margin:-6px 0 14px" ${blOpen ? 'open' : ''}><summary>Grundlage im Plan (${bl().length} von ${BL.length} Ebenen)</summary>${BL.map(([k, n]) => `<label class="pl-chk"><input type="checkbox" data-pbl="${k}" ${bl().includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</details>
        <div class="pl-ptitle">Export</div><div class="lx-btns"><button class="btn btn-secondary btn-sm" data-act="pdf">Patchliste (PDF)</button><button class="btn btn-secondary btn-sm" data-act="planpdf">Plan mit Adressen (PDF)</button><button class="btn btn-secondary btn-sm" data-act="csv">CSV für Lichtpult</button></div>
        <div class="pl-hint" style="margin-top:12px">Leuchten in der Liste oder im Plan anklicken. Mit Umschalt mehrere wählen oder im Plan einen Rahmen ziehen.</div>`;
    } else if (os.length === 1) {
      const o = os[0], f = dbOf(o);
      h += `<div class="pl-ptitle">${esc(nm(o))}</div><div class="pl-hint" style="margin:-4px 0 10px">${esc(MAP[o.lib].name)}${bad.has(o.id) ? ' · <b class="lx-red">Adresskonflikt</b>' : ''}</div>
        ${(() => { const k = pdata.links && pdata.links[o.lib]; return k ? `<a class="btn btn-secondary btn-sm lx-wide" style="display:block;text-align:center;margin-bottom:10px" href="/product.html?key=${encodeURIComponent(k)}" target="_blank" rel="noopener">Artikel öffnen</a>` : ''; })()}
        <label>Bezeichnung<input class="form-input" data-k="label" value="${esc(o.label || '')}" placeholder="z. B. Front links 1"></label>
        ${dbInput(f ? fxName(f) : '')}${modeSel(o)}
        <div class="pl-2"><label>Kanäle<input class="form-input" data-k="ch" type="number" min="1" max="512" value="${chOf(o)}" ${f ? 'title="Aus dem DMX-Mode"' : ''}></label><label>Ende<input class="form-input" value="${has(o) ? p3(endA(o)) : ''}" disabled></label></div>
        <div class="pl-2"><label>Universum<input class="form-input" data-k="uni" type="number" min="1" max="999" value="${o.uni || ''}"></label><label>Startadresse<input class="form-input" data-k="addr" type="number" min="1" max="512" value="${o.addr || ''}"></label></div>
        <label class="pl-chk"><input type="checkbox" data-k="afix" ${o.afix ? 'checked' : ''}> Adresse fest (bleibt beim Neuverteilen)</label>
        <label class="pl-chk"><input type="checkbox" data-k="bst" ${o.bst ? 'checked' : ''}> Bestand vor Ort (nicht auf die Packliste)</label>
        <label>Notiz<input class="form-input" data-k="lnote" value="${esc(o.lnote || '')}" maxlength="80" placeholder="z. B. Gobo 3, Farbfilter L201"></label>
        <div class="lx-btns"><button class="btn btn-ghost btn-sm" data-act="show">Im Plan zeigen</button><button class="btn btn-ghost btn-sm" data-act="clear">Adresse löschen</button></div>`;
    } else {
      const same = k => os.every(o => (o[k] || '') === (os[0][k] || '')) ? (os[0][k] || '') : '', chs = os.reduce((a, o) => a + chOf(o), 0);
      h += `<div class="pl-ptitle">${os.length} Leuchten ausgewählt</div><div class="pl-hint" style="margin:-4px 0 10px">${chs} Kanäle zusammen</div>
        ${dbInput(os.every(o => o.fxd && o.fxd === os[0].fxd) ? fxName(dbOf(os[0])) : '')}
        <div class="pl-2"><label>Kanäle (alle)<input class="form-input" data-m="ch" type="number" min="1" max="512" value="${os.every(o => chOf(o) === chOf(os[0])) ? chOf(os[0]) : ''}" placeholder="gemischt"></label><label>Universum (alle)<input class="form-input" data-m="uni" type="number" min="1" value="${same('uni')}" placeholder="gemischt"></label></div>
        <div class="pl-ptitle">Durchnummerieren</div><div class="pl-2"><label>Universum<input class="form-input" id="lx-nu" type="number" min="1" value="${os[0].uni || L().u0 || 1}"></label><label>ab Adresse<input class="form-input" id="lx-na" type="number" min="1" max="512" value="${os.filter(has).length ? Math.min(...os.filter(has).map(o => +o.addr)) : 1}"></label></div>
        <label>Reihenfolge<select class="form-input" id="lx-no"><option value="x">Plan: links → rechts</option><option value="y">Plan: oben → unten</option><option value="n">Name</option><option value="l">Wie in der Liste</option></select></label>
        <button class="btn btn-primary btn-sm lx-wide" data-act="number">Auswahl durchnummerieren</button>
        <div class="pl-ptitle">Markieren</div><div class="lx-btns"><button class="btn btn-secondary btn-sm" data-act="fix1">Adressen fest</button><button class="btn btn-ghost btn-sm" data-act="fix0">nicht fest</button><button class="btn btn-secondary btn-sm" data-act="bst1">Bestand</button><button class="btn btn-ghost btn-sm" data-act="bst0">kein Bestand</button><button class="btn btn-ghost btn-sm" data-act="clear">Adressen löschen</button></div>`;
    }
    const ae = document.activeElement, key = ae && el.contains(ae) ? (ae.dataset.k || ae.dataset.m || ae.id) : null;
    el.innerHTML = h;
    if (key) { const n = el.querySelector(`[data-k="${key}"],[data-m="${key}"],#${CSS.escape(key)}`); if (n && n.type !== 'checkbox') { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (x) { } } }
  }
  function applyFx(o, f) { if (!f) { delete o.fxd; delete o.fm; delete o.pw; delete o.kgo; return; } o.fxd = f.id; const m = f.modes.find(x => x.name === o.fm) || f.modes[0]; if (m) { o.fm = m.name; o.ch = m.ch; } set(o, 'pw', f.watts || null); set(o, 'kgo', f.kg || null); }
  $('#lx-panel').addEventListener('change', e => {
    const t = e.target, os = selO();
    if (t.dataset.pbl) { const a = new Set(bl()); if (t.checked) a.add(t.dataset.pbl); else a.delete(t.dataset.pbl); L().bl = [...a]; buildBase(); commit([], true); return; }
    if (t.dataset.lab) { L().lab[t.dataset.lab] = t.checked; commit([], true); return; }
    if (!os.length) return; const k = t.dataset.k, mk = t.dataset.m, ids = os.map(o => o.id);
    if (k === 'fxd') { const v = t.value.trim(), f = fixtures.find(x => fxName(x) === v); if (v && !f) return showToast('Gerät nicht in der Datenbank – bitte aus der Liste wählen.', 'info'); os.forEach(o => applyFx(o, f)); commit(ids); return; }
    if (os.length === 1 && k) {
      const o = os[0], num = parseInt(t.value);
      if (k === 'label' || k === 'lnote') set(o, k, t.value.trim());
      else if (k === 'fm') { const f = dbOf(o), m = f && f.modes.find(x => x.name === t.value); if (m) { o.fm = m.name; o.ch = m.ch; } }
      else if (k === 'ch') set(o, 'ch', Math.max(1, Math.min(512, num || 1)));
      else if (k === 'uni') { set(o, 'uni', num > 0 ? num : null); if (has(o)) o.afix = 1; }
      else if (k === 'addr') { set(o, 'addr', num > 0 ? Math.min(512, num) : null); if (o.addr && !o.uni) o.uni = L().u0 || 1; if (has(o)) o.afix = 1; }
      else if (k === 'afix') set(o, 'afix', t.checked ? 1 : null);
      else if (k === 'bst') { set(o, 'bst', t.checked ? 1 : null); if (o.bst && has(o)) o.afix = 1; }
      commit(ids); return;
    }
    if (mk === 'ch') { const n = parseInt(t.value); if (n > 0) os.forEach(o => { o.ch = Math.min(512, n); }); commit(ids); }
    else if (mk === 'uni') { const n = parseInt(t.value); if (n > 0) os.forEach(o => { o.uni = n; }); commit(ids); }
  });
  $('#lx-panel').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, os = selO(), ids = os.map(o => o.id);
    if (a === 'auto') autoDialog(); else if (a === 'pdf') exportPatch(b); else if (a === 'planpdf') exportPlan(b); else if (a === 'csv') exportCsv();
    else if (a === 'show') focusOn(os[0]);
    else if (a === 'clear') { os.forEach(o => { delete o.uni; delete o.addr; delete o.afix; }); commit(ids); }
    else if (a === 'fix1' || a === 'fix0') { os.forEach(o => set(o, 'afix', a === 'fix1' && has(o) ? 1 : null)); commit(ids); }
    else if (a === 'bst1' || a === 'bst0') { os.forEach(o => { set(o, 'bst', a === 'bst1' ? 1 : null); if (o.bst && has(o)) o.afix = 1; }); commit(ids); }
    else if (a === 'number') {
      const u = Math.max(1, parseInt($('#lx-nu').value) || 1), a0 = Math.max(1, parseInt($('#lx-na').value) || 1), ord = $('#lx-no').value;
      const listIds = sorted().map(o => o.id), list = os.slice().sort(ord === 'l' ? (p, r) => listIds.indexOf(p.id) - listIds.indexOf(r.id) : sorter(ord));
      let uu = u, ad = a0; list.forEach(o => { const c = chOf(o); if (ad + c - 1 > 512) { uu++; ad = 1; } o.uni = uu; o.addr = ad; o.afix = 1; ad += c + (+L().gap || 0); });
      commit(ids); showToast(list.length + ' Leuchten ab ' + u + '.' + p3(a0) + ' nummeriert (fest).', 'success');
    }
  });
  const sorter = k => k === 'y' ? (a, b) => (a.y - b.y) || (a.x - b.x) : k === 'n' ? (a, b) => nm(a).localeCompare(nm(b), 'de', { numeric: true }) : (a, b) => (a.x - b.x) || (a.y - b.y);

  // ---------- Automatische Vergabe ----------
  function distribute(mode) {
    const s = L(), all = fxs(), fixed = all.filter(o => o.afix && has(o)), gap = Math.max(0, +s.gap || 0);
    let todo = mode === 'open' ? all.filter(o => !has(o)) : all.filter(o => !(o.afix && has(o)));
    if (!todo.length) return 0;
    const flIdx = o => pdata.floors.findIndex(f => f.id === (o.fl || pdata.floors[0].id)), srt = sorter(s.ord);
    const firstPos = {}; if (s.grp) todo.slice().sort(srt).forEach((o, i) => { const k = typeKey(o); if (!(k in firstPos)) firstPos[k] = i; });
    todo.sort((a, b) => flIdx(a) - flIdx(b) || (s.grp ? firstPos[typeKey(a)] - firstPos[typeKey(b)] : 0) || srt(a, b));
    const occ = all.filter(o => has(o) && !todo.includes(o)); if (mode !== 'open') todo.forEach(o => { delete o.uni; delete o.addr; });
    let u = Math.max(1, +s.u0 || 1), a = 1;
    if (mode === 'open') { // offene hinter die belegten setzen, Lücken nutzen
      todo.forEach(o => { const c = chOf(o); for (let uu = u; uu < 1000; uu++) { const iv = occ.filter(p => p.uni == uu).map(p => [+p.addr, endA(p)]).sort((x, y) => x[0] - y[0]); let st = 1; for (const [x, y] of iv) { if (st + c - 1 < x) break; st = Math.max(st, y + 1 + gap); } if (st + c - 1 <= 512) { o.uni = uu; o.addr = st; occ.push(o); break; } } });
      return todo.length;
    }
    todo.forEach(o => { const c = chOf(o); for (let g = 0; g < 2000; g++) { if (a + c - 1 > 512) { u++; a = 1; } const hit = fixed.find(f => f.uni == u && +f.addr <= a + c - 1 && endA(f) >= a); if (hit) { a = endA(hit) + 1; continue; } o.uni = u; o.addr = a; a += c + gap; break; } });
    return todo.length;
  }
  function autoDialog() {
    const s = L(), all = fxs(), fixed = all.filter(o => o.afix && has(o)).length;
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Adressen automatisch vergeben</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form"><p class="form-hint" style="margin-top:0">${all.length} Leuchten, davon ${fixed} mit fester Adresse. Feste Adressen bleiben, alle anderen werden lückenlos um sie herum vergeben. Eine Leuchte wird nie über Kanal 512 geteilt.</p>
        <div class="pl-pl-grid"><div class="form-group"><label class="form-label">Reihenfolge</label><select class="form-input" id="ad-ord"><option value="x">Plan: links → rechts</option><option value="y">Plan: oben → unten</option><option value="n">Name</option></select></div>
        <div class="form-group"><label class="form-label">Start-Universum</label><input class="form-input" id="ad-u0" type="number" min="1" value="${s.u0 || 1}"></div>
        <div class="form-group"><label class="form-label">Lücke zwischen Geräten (Kanäle)</label><input class="form-input" id="ad-gap" type="number" min="0" max="64" value="${s.gap || 0}"></div></div>
        <label class="pl-chk"><input type="checkbox" id="ad-grp" ${s.grp ? 'checked' : ''}> Gleiche Gerätetypen zusammenhängend adressieren</label></div>
      <div class="modal-footer"><button type="button" class="btn btn-ghost" id="ad-clear">Alle nicht festen löschen</button><button type="button" class="btn btn-secondary" id="ad-open">Nur fehlende ergänzen</button><button type="button" class="btn btn-primary" id="ad-all">Neu verteilen</button></div>`);
    m.querySelector('#ad-ord').value = s.ord || 'x';
    const take = () => { s.ord = m.querySelector('#ad-ord').value; s.u0 = Math.max(1, parseInt(m.querySelector('#ad-u0').value) || 1); s.gap = Math.max(0, parseInt(m.querySelector('#ad-gap').value) || 0); s.grp = m.querySelector('#ad-grp').checked; };
    const run = mode => { take(); const ids = fxs().map(o => o.id), n = distribute(mode); commit(ids, true); close(); showToast(n ? n + ' Leuchten adressiert' + (fixed ? ', ' + fixed + ' feste unverändert.' : '.') : 'Nichts zu tun – alle haben eine Adresse.', n ? 'success' : 'info'); };
    m.querySelector('#ad-all').onclick = () => run('all'); m.querySelector('#ad-open').onclick = () => run('open');
    m.querySelector('#ad-clear').onclick = () => { take(); const ids = fxs().map(o => o.id); fxs().filter(o => !(o.afix && has(o))).forEach(o => { delete o.uni; delete o.addr; }); commit(ids, true); close(); };
  }

  // ---------- Plan: Auswahl, Rahmen, Verschieben, Zoom ----------
  const scr = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  svg.addEventListener('pointerdown', e => {
    const [sx, sy] = scr(e);
    if (e.button === 1 || spaceDown) { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; svg.setPointerCapture(e.pointerId); return; }
    if (e.button) return; const g = e.target.closest('[data-id]');
    if (g) { const id = g.dataset.id; if (e.shiftKey || e.metaKey || e.ctrlKey) { if (sel.has(id)) sel.delete(id); else sel.add(id); } else sel = new Set(g.dataset.ids && g.classList.contains('lx-lab') ? g.dataset.ids.split(',') : [id]); lastClick = id; renderAll(); const tr = $(`#lx-list tr[data-id="${id}"]`); if (tr) tr.scrollIntoView({ block: 'nearest' });
      if (e.pointerType === 'touch' && innerWidth <= 700) setTimeout(() => { document.body.classList.remove('pl-show-l'); document.body.classList.add('pl-show-r'); }, 0); // Handy: Details direkt zeigen
      return; }
    if (e.pointerType === 'touch') { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, tap: true }; svg.setPointerCapture(e.pointerId); return; } // Finger verschiebt, Rahmen nur mit Maus
    drag = { mode: 'band', x0: sx, y0: sy, add: e.shiftKey || e.metaKey || e.ctrlKey }; svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.mode === 'pan') { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) { drag.tap = false; moved = true; } view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`); return; }
    const [sx, sy] = scr(e), x = Math.min(sx, drag.x0), y = Math.min(sy, drag.y0), w = Math.abs(sx - drag.x0), h = Math.abs(sy - drag.y0);
    drag.box = [x, y, w, h]; band.hidden = w < 3 && h < 3; Object.entries({ x, y, width: w, height: h }).forEach(([k, v]) => band.setAttribute(k, v));
  });
  svg.addEventListener('pointerup', () => {
    if (!drag) return; const d = drag; drag = null; band.hidden = true;
    if (d.mode === 'pan') { if (d.tap && sel.size) { sel = new Set(); renderAll(); } else renderPlan(); return; }
    if (!d.box || (d.box[2] < 3 && d.box[3] < 3)) { if (!d.add && sel.size) { sel = new Set(); renderAll(); } return; }
    const [x, y, w, h] = d.box, wx = (x - view.x) / view.z, wy = (y - view.y) / view.z, ww = w / view.z, wh = h / view.z;
    const hit = fxs().filter(o => onFl(o) && o.x >= wx && o.x <= wx + ww && o.y >= wy && o.y <= wy + wh).map(o => o.id);
    sel = d.add ? new Set([...sel, ...hit]) : new Set(hit); renderAll();
  });
  if (window.TouchNav) TouchNav(svg, () => view, v => { Object.assign(view, v); moved = true; world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`); }, { start: () => { drag = null; band.hidden = true; }, end: () => renderPlan() });
  svg.addEventListener('wheel', e => {
    e.preventDefault(); const r = svg.getBoundingClientRect(), zoomy = e.ctrlKey || e.metaKey || e.deltaMode === 1 || (Math.abs(e.deltaY) >= 100 && e.deltaX === 0);
    if (!zoomy) { view.x -= e.deltaX; view.y -= e.deltaY; world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`); return; }
    const mx = e.clientX - r.left, my = e.clientY - r.top, k = Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), nz = Math.max(2, Math.min(500, view.z * k));
    view.x = mx - (mx - view.x) * nz / view.z; view.y = my - (my - view.y) * nz / view.z; view.z = nz; clearTimeout(window._lxz); world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`); window._lxz = setTimeout(renderPlan, 60);
  }, { passive: false });
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) { if (e.key === 'Escape') e.target.blur(); return; }
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (e.key === ' ') { spaceDown = true; svg.style.cursor = 'grab'; e.preventDefault(); }
    else if (mod && k === 'z') { e.preventDefault(); undo(); }
    else if (mod && k === 'a') { e.preventDefault(); sel = new Set(fxs().filter(onFl).map(o => o.id)); renderAll(); }
    else if (k === 'escape') { sel = new Set(); renderAll(); }
    else if (k === 'f' && !mod) { fit(); renderPlan(); }
  });
  document.addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; svg.style.cursor = ''; } });
  let moved = false; ['wheel', 'pointerdown'].forEach(ev => svg.addEventListener(ev, () => { moved = true; }, { passive: true }));
  new ResizeObserver(() => { if (!plan) return; if (!moved) fit(); renderPlan(); }).observe(svg);
  window.addEventListener('beforeunload', () => { if (dirty.size || lightDirty) { try { const objects = {}; dirty.forEach(id => { const o = byId(id); if (!o) return; const c = {}; LK.forEach(k => { c[k] = o[k] === undefined ? null : o[k]; }); objects[id] = c; }); fetch('/api/plans/' + PID + '/light', { method: 'PUT', keepalive: true, headers: Object.assign({ 'Content-Type': 'application/json' }, getAuthHeader()), body: JSON.stringify({ objects, light: pdata.light }) }); } catch (x) { } } });

  // ---------- Leuchtendatenbank ----------
  function openDb() {
    const { m } = overlayModal(`<div class="modal-header"><div class="modal-title">Leuchtendatenbank</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form cb-modal"><div class="form-hint" style="margin:0 0 8px">Modelle mit DMX-Modes (Kanäle), Leistung und Gewicht. An der Leuchte gewählt, werden Kanäle, Watt und kg übernommen. „Im Netz suchen“ füllt einen Vorschlag aus – bitte prüfen.</div>
        <div class="pl-pl-grid"><input class="form-input" id="fx-q" placeholder="Suchen …"><input class="form-input" id="fx-web" placeholder="Modell, z. B. Robe Spiider"><button type="button" class="btn btn-secondary btn-sm" id="fx-lookup">Im Netz suchen</button></div>
        <div id="fx-form" hidden></div><div id="fx-list" class="pl-smlist"></div></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" id="fx-new">Neue Leuchte</button><button type="button" class="btn btn-primary" data-close>Fertig</button></div>`);
    m.querySelector('.modal').style.maxWidth = '860px';
    const TYPES = ['par', 'bar', 'spot', 'wash', 'beam', 'hybrid', 'strobe', 'blinder', 'haze', 'dimmer', 'pixel', 'other'];
    const reload = async () => { try { fixtures = await api.get('/api/light-fixtures'); } catch (e) { } renderAll(); };
    const list = () => { const qq = m.querySelector('#fx-q').value.toLowerCase().trim(); const rows = fixtures.filter(f => !qq || fxName(f).toLowerCase().includes(qq) || (f.type || '').includes(qq));
      m.querySelector('#fx-list').innerHTML = rows.map(f => `<div class="fx-row" data-id="${f.id}"><div class="pl-smname"><b>${esc(fxName(f))}</b><span>${esc(f.type || '')}${f.watts ? ' · ' + f.watts + ' W' : ''}${f.kg ? ' · ' + f.kg + ' kg' : ''} · ${f.modes.map(x => esc(x.name) + ' ' + x.ch + ' ch').join(', ')}</span></div><button class="btn btn-ghost btn-sm fx-edit">Bearbeiten</button><button class="btn btn-ghost btn-sm fx-del">Löschen</button></div>`).join('') || '<div class="pl-hint">Keine Leuchten gefunden.</div>'; };
    const form = f => { f = f || { modes: [{ name: '', ch: '' }] }; const fm = m.querySelector('#fx-form'); fm.hidden = false; fm.dataset.id = f.id || ''; fm.dataset.src = f.source || '';
      fm.innerHTML = `<div class="pl-2"><label>Hersteller<input class="form-input" id="ff-man" value="${esc(f.manufacturer || '')}"></label><label>Modell<input class="form-input" id="ff-model" value="${esc(f.model || '')}"></label></div>
        <div class="pl-2"><label>Typ<select class="form-input" id="ff-type">${TYPES.map(t => `<option ${t === (f.type || 'other') ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Leistung (W)<input class="form-input" id="ff-w" type="number" value="${f.watts || ''}"></label></div>
        <div class="pl-2"><label>Gewicht (kg)<input class="form-input" id="ff-kg" type="number" step="0.1" value="${f.kg || ''}"></label><label>Hinweis<input class="form-input" id="ff-notes" value="${esc(f.notes || '')}"></label></div>
        <label>DMX-Modes (je Zeile: Name = Kanäle)<textarea class="form-input" id="ff-modes" rows="4">${f.modes.map(x => x.name ? x.name + ' = ' + x.ch : '').filter(Boolean).join('\n')}</textarea></label>
        <div class="pl-row"><button class="btn btn-primary btn-sm" id="ff-save">Speichern</button><button class="btn btn-ghost btn-sm" id="ff-cancel">Abbrechen</button></div>`; };
    list(); m.querySelector('#fx-q').addEventListener('input', list); m.querySelector('#fx-new').onclick = () => form();
    m.addEventListener('click', async e => {
      const row = e.target.closest('[data-id]'), id = row && row.dataset.id;
      if (e.target.closest('.fx-edit')) form(fixtures.find(f => f.id === id));
      else if (e.target.closest('.fx-del')) { if (!await askConfirm('Leuchte aus der Datenbank löschen?')) return; await api.del('/api/light-fixtures/' + id); await reload(); list(); }
      else if (e.target.closest('#ff-cancel')) m.querySelector('#fx-form').hidden = true;
      else if (e.target.closest('#ff-save')) {
        const fm = m.querySelector('#fx-form'), v = s => fm.querySelector(s).value;
        const modes = v('#ff-modes').split('\n').map(l => { const mm = l.match(/^(.*?)\s*[=:]\s*(\d+)\s*(?:ch|k)?\s*$/i); return mm ? { name: mm[1].trim(), ch: +mm[2] } : null; }).filter(Boolean);
        const body = { manufacturer: v('#ff-man'), model: v('#ff-model'), type: v('#ff-type'), watts: v('#ff-w'), kg: v('#ff-kg'), notes: v('#ff-notes'), source: fm.dataset.src || 'manuell', modes };
        try { if (fm.dataset.id) await api.put('/api/light-fixtures/' + fm.dataset.id, body); else await api.post('/api/light-fixtures', body); await reload(); fm.hidden = true; list(); showToast('Gespeichert', 'success'); } catch (er) { showToast(er.message || 'Fehler', 'error'); }
      } else if (e.target.closest('#fx-lookup')) {
        const qq = m.querySelector('#fx-web').value.trim(); if (!qq) return showToast('Modell eingeben.', 'info'); const b = e.target.closest('button'); b.disabled = true; b.textContent = 'Suche …';
        try { const r = await api.post('/api/light-fixtures/lookup', { query: qq }); if (!r.found) showToast('Nichts Verlässliches gefunden – bitte von Hand eintragen.', 'warning', 5000); else { form(Object.assign({}, r, { source: 'ki' })); showToast('Vorschlag übernommen – bitte prüfen und speichern.', 'success'); } } catch (er) { showToast(er.message || 'Suche fehlgeschlagen', 'error'); }
        b.disabled = false; b.textContent = 'Im Netz suchen';
      }
    });
  }

  // ---------- Export ----------
  const bgData = {};
  async function inlineBg() { for (const b of (pdata.bg || [])) { if (!b.src || /^data:/.test(b.src) || bgData[b.src]) continue; try { const r = await fetch(b.src, { headers: getAuthHeader() }); const bl = await r.blob(); bgData[b.src] = await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(bl); }); } catch (e) { } } }
  async function loadLogo() {
    try { const r = await fetch('/api/company-logo', { headers: getAuthHeader() }); if (!r.ok) return; const bl = await r.blob(); const url = await new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(bl); });
      const dim = await new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth || 1, i.naturalHeight || 1]); i.onerror = () => res(null); i.src = url; }); if (dim) LOGO = { url, w: dim[0], h: dim[1] }; } catch (e) { }
  }
  const logoImg = (x, y, w, h) => { if (!LOGO) return ''; const k = Math.min(w / LOGO.w, h / LOGO.h), iw = LOGO.w * k, ih = LOGO.h * k; return `<image href="${LOGO.url}" x="${x + w - iw}" y="${y + (h - ih) / 2}" width="${iw}" height="${ih}"/>`; };
  function svgToJpeg(s, wmm, hmm, dpi) {
    s = window.TWBrand ? TWBrand.stamp(s) : s;
    return new Promise((res, rej) => {
      let w = Math.round(wmm / 25.4 * dpi), h = Math.round(hmm / 25.4 * dpi); const mx = 16e6; if (w * h > mx) { const f = Math.sqrt(mx / (w * h)); w = Math.floor(w * f); h = Math.floor(h * f); }
      const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h); cv.toBlob(b => b ? b.arrayBuffer().then(buf => res({ jpg: new Uint8Array(buf), w, h, wmm, hmm })) : rej(new Error('Bild fehlgeschlagen')), 'image/jpeg', .93); };
      img.onerror = () => rej(new Error('Seite konnte nicht gezeichnet werden')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    });
  }
  function buildPdf(pages, title) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0; const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); push(body); push('\nendobj\n'); };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'); const np = pages.length; obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${np} >>`);
    pages.forEach((pg, i) => { const pn = 3 + i * 3, cn = pn + 1, im = pn + 2, W = (pg.wmm * 72 / 25.4).toFixed(2), H = (pg.hmm * 72 / 25.4).toFixed(2), cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
      obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${cn} 0 R >>`); obj(cn, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
      offs[im] = len; push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpg.length} >>\nstream\n`); push(pg.jpg); push('\nendstream\nendobj\n'); });
    const info = 3 + np * 3; obj(info, `<< /Title (${String(title || 'Licht').replace(/[^\x20-\x7e]/g, '?').replace(/[()\\]/g, '')}) /Producer (TechWaWi) >>`);
    const xr = len; push(`xref\n0 ${info + 1}\n0000000000 65535 f \n`); for (let n = 1; n <= info; n++) push(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
  }
  const ART = { 'Patchliste Licht': 'Patchliste', 'Lichtplan Adressen': 'Lichtplan', 'Licht Plan und Patch': 'Lichtplan und Patchliste', 'Lichtpult': 'Lichtpult-Export', 'Patch Licht': 'Patchliste CSV' };
  async function deliver(blob, suffix, ext) {
    const name = await exportName({ plan: PID, art: ART[suffix] || suffix, ext: ext || 'pdf' }, (plan.name || 'Plan') + ' – ' + suffix); saveBlobAs(blob, name);
    if ((ext || 'pdf') === 'pdf') fetch('/api/plans/' + encodeURIComponent(PID) + '/archive-pdf?folder=' + encodeURIComponent('Licht') + '&name=' + encodeURIComponent(name), { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/pdf' }, getAuthHeader()), body: blob }).then(r => r.ok && showToast('Auch im Projektordner „Licht“ abgelegt.', 'success')).catch(() => 0);
  }
  const shell = (W, H, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm"><style>text{font-family:Helvetica,Arial,sans-serif}</style><defs>${PL.DEFS}</defs><rect width="${W}" height="${H}" fill="#fff"/>${inner}</svg>`;
  const head = (W, title, sub) => `<text x="14" y="20" font-size="7" font-weight="700" fill="#111">${esc(title)}</text><text x="14" y="26.5" font-size="3.4" fill="#555">${esc(sub)}</text>${logoImg(W - 14 - 44, 10, 44, 16)}<line x1="14" y1="30" x2="${W - 14}" y2="30" stroke="#111" stroke-width=".35"/>`;
  function patchPages() {
    const W = 210, H = 297, cols = [['Adresse', 14, 16], ['Ende', 30, 10], ['Ch', 41, 8], ['Bezeichnung', 50, 44], ['Gerät', 95, 46], ['Mode', 142, 20], ['Hinweis', 163, 33]];
    const sub = [plan.project_name, plan.name, 'Stand ' + new Date().toLocaleDateString('de-DE')].filter(Boolean).join(' · ');
    const all = sorted(), pages = []; let s = '', y = 0, n = 0;
    const cut = (t, w, fs) => { t = String(t || ''); const k = Math.floor(w / (fs * .5)); return t.length > k ? t.slice(0, k - 1) + '…' : t; };
    const start = () => { s = n ? `<text x="14" y="16" font-size="3.6" font-weight="700">Patchliste Licht</text><text x="${W - 14}" y="16" font-size="3" fill="#666" text-anchor="end">${esc(sub)}</text>` : head(W, 'Patchliste Licht', sub); y = n ? 22 : 36;
      if (!n) { const use = {}; all.filter(has).forEach(o => { use[o.uni] = (use[o.uni] || 0) + chOf(o); }); s += `<text x="14" y="${y + 2}" font-size="3.2" fill="#333">${all.length} Leuchten · ${all.reduce((a, o) => a + chOf(o), 0)} Kanäle · ${Object.keys(use).map(u => 'U' + u + ': ' + use[u] + '/512').join('  ') || 'keine Adressen'}${all.filter(o => o.bst).length ? ' · ' + all.filter(o => o.bst).length + ' Bestand' : ''}</text>`; y += 8; }
      s += `<rect x="14" y="${y}" width="${W - 28}" height="6" fill="#111"/>` + cols.map(([t, x]) => `<text x="${x + 1}" y="${y + 4.2}" font-size="2.8" font-weight="700" fill="#fff">${t}</text>`).join(''); y += 6; };
    const end = () => { n++; pages.push(s + `<text x="${W - 14}" y="${H - 8}" font-size="2.6" fill="#888" text-anchor="end">Seite ${n}</text><text x="14" y="${H - 8}" font-size="2.6" fill="#888">Licht</text>`); };
    start(); let lastU = null, zebra = 0;
    all.forEach(o => {
      const u = has(o) ? o.uni : 0; if (y > H - 20) { end(); start(); lastU = null; }
      if (u !== lastU) { s += `<rect x="14" y="${y}" width="${W - 28}" height="6" fill="${u ? uCol(u) : '#9ca3af'}" fill-opacity=".14"/><rect x="14" y="${y}" width="1.2" height="6" fill="${u ? uCol(u) : '#9ca3af'}"/><text x="17" y="${y + 4.2}" font-size="3" font-weight="700" fill="#111">${u ? 'Universum ' + u : 'Ohne Adresse'}</text>`; y += 6; lastU = u; zebra = 0; }
      const cells = [adr(o), has(o) ? p3(endA(o)) : '', chOf(o), nm(o), typeName(o), o.fm || '', [o.afix ? 'fest' : '', o.bst ? 'Bestand' : '', o.lnote || ''].filter(Boolean).join(', ')];
      if (zebra++ % 2) s += `<rect x="14" y="${y}" width="${W - 28}" height="5.6" fill="#f4f5f7"/>`;
      s += cols.map(([, x, w], i) => `<text x="${x + 1}" y="${y + 3.9}" font-size="2.9" ${i === 0 ? 'font-weight="700"' : ''} fill="${bad.has(o.id) && i < 2 ? '#dc2626' : '#111'}">${esc(cut(cells[i], w, 2.9))}</text>`).join(''); y += 5.6;
    });
    end(); return pages.map(p => ({ svg: shell(W, H, p), w: W, h: H }));
  }
  function planPage() {
    const W = 420, H = 297, m = 14, top = 34, b = bounds(), bw = b.x2 - b.x1 + 2, bh = b.y2 - b.y1 + 2, aw = W - 2 * m, ah = H - top - m - 8, k = Math.min(aw / bw, ah / bh);
    const tx = m + (aw - bw * k) / 2 - (b.x1 - 1) * k, ty = top + (ah - bh * k) / 2 - (b.y1 - 1) * k, fl = pdata.floors.length > 1 ? ' · ' + (pdata.floors.find(f => f.id === floorId()) || {}).name : '';
    const s0 = sel; sel = new Set(); const top_ = topSvg(2.3 / k, true); sel = s0;
    const us = [...new Set(fxs().filter(has).map(o => +o.uni))].sort((a, c) => a - c);
    const leg = us.map((u, i) => `<rect x="${m + i * 34}" y="${H - m - 2}" width="5" height="3" fill="${uCol(u)}"/><text x="${m + 7 + i * 34}" y="${H - m + .6}" font-size="3">Universum ${u}</text>`).join('');
    const inner = head(W, 'Lichtplan mit DMX-Adressen' + fl, [plan.project_name, plan.name, 'Stand ' + new Date().toLocaleDateString('de-DE')].filter(Boolean).join(' · ')) +
      `<svg x="${m}" y="${top}" width="${aw}" height="${ah}" viewBox="${m} ${top} ${aw} ${ah}" overflow="hidden"><g transform="translate(${tx} ${ty}) scale(${k})">${baseSvg}${top_}</g></svg>${leg}`;
    return { svg: shell(W, H, inner), w: W, h: H };
  }
  async function toPdf(list, title) { const pages = []; for (const p of list) pages.push(await svgToJpeg(p.svg, p.w, p.h, 200)); return buildPdf(pages, title); }
  async function busy(btn, fn) { const t = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Erzeuge …'; } try { await fn(); } catch (e) { showToast(e.message || 'Export fehlgeschlagen', 'error'); } finally { if (btn) { btn.disabled = false; btn.textContent = t; } } }
  const exportPatch = btn => busy(btn, async () => { if (!fxs().length) return showToast('Keine Leuchten im Plan.', 'info'); calcBad(); deliver(await toPdf(patchPages(), 'Patchliste'), 'Patchliste Licht'); });
  const exportPlan = btn => busy(btn, async () => { await inlineBg(); buildBase(); calcBad(); deliver(await toPdf([planPage()], 'Lichtplan'), 'Lichtplan Adressen'); buildBase(); renderPlan(); });
  const exportAll = btn => busy(btn, async () => { await inlineBg(); buildBase(); calcBad(); deliver(await toPdf([planPage(), ...patchPages()], 'Licht'), 'Licht Plan und Patch'); buildBase(); renderPlan(); });
  // ---------- Austausch mit dem Lichtpult-Programm (Lumio): Grundriss, Bühne, Aufbauten, Leuchten mit Adresse und Position ----------
  // Format „lumio-venue“ v1. Koordinaten in Metern wie im Lichtpult: x nach rechts, y nach hinten (zur Bühne), z nach oben,
  // Bühnenmitte bei (0, 0,5). Der Plan wird so gedreht, dass die Bühne hinten liegt.
  function lumioVenue() {
    const fl = o => onFl(o) && MAP[o.lib], objs = pdata.objects.filter(fl), walls = objs.filter(o => o.lib === 'wall' || o.lib === 'glasswall'), hall = objs.find(o => o.lib === 'hall');
    const stages = objs.filter(o => o.lib === 'stage').sort((a, b) => b.w * b.h - a.w * a.h), st = stages[0];
    const corners = o => { const a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), s2 = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [o.x + i * o.w / 2 * c - j * o.h / 2 * s2, o.y + i * o.w / 2 * s2 + j * o.h / 2 * c]); };
    const pts = (walls.length ? walls : hall ? [hall] : objs).flatMap(corners); if (!pts.length) throw new Error('Im Plan ist nichts gezeichnet.');
    const bx = [Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0]))], by = [Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[1]))], hc = [(bx[0] + bx[1]) / 2, (by[0] + by[1]) / 2];
    // Richtung zur Bühne (auf 90° gerundet)
    const sc = st ? [st.x, st.y] : [hc[0], by[0]], dx = sc[0] - hc[0], dy = sc[1] - hc[1], u = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || -1], v = [-u[1], u[0]];
    const ref = st ? [st.x, st.y] : [hc[0], hc[1] + u[1] * (by[1] - by[0]) / 2 + u[0] * 0], y0 = st ? .5 : 0;
    const T = (x, y) => [Math.round(((x - ref[0]) * v[0] + (y - ref[1]) * v[1]) * 100) / 100, Math.round((y0 + (x - ref[0]) * u[0] + (y - ref[1]) * u[1]) * 100) / 100];
    const ang = r => { const a = (r || 0) * Math.PI / 180, d = [Math.cos(a), Math.sin(a)]; return Math.round(Math.atan2(d[0] * u[0] + d[1] * u[1], d[0] * v[0] + d[1] * v[1]) * 1800 / Math.PI) / 10; };
    const along = o => { const a = Math.abs(((ang(o.r) % 180) + 180) % 180); return a > 45 && a < 135; }; // Objekt liegt quer → Breite/Tiefe tauschen
    const roofH = +(pdata.settings && pdata.settings.roofH) || 7, hgt = o => +(o.hz || MAP[o.lib].hz || 0);
    const W = Math.abs(v[0]) ? bx[1] - bx[0] : by[1] - by[0], D = Math.abs(v[0]) ? by[1] - by[0] : bx[1] - bx[0];
    const el = [], add = (art, o, size, z, name) => { const p = T(o.x, o.y); el.push({ art, pos: [p[0], p[1], Math.round(z * 100) / 100], groesse: size.map(x => Math.round(x * 100) / 100), dreh: ang(o.r), name: (name || o.label || MAP[o.lib].name || '').slice(0, 40) }); };
    walls.forEach((o, i) => add('wand', o, [o.w, Math.max(.05, o.h), roofH], 0, 'Wand ' + (i + 1)));
    objs.forEach(o => { const l = MAP[o.lib]; if ((l.cls === 'truss' || l.trussLen) && o.w > .4) add('traverse', o, [o.w, Math.max(.2, o.h), hgt(o) || .3], +o.z || 4.5);
      else if (/^deck|^riser$|^catwalk$|^ramp$/.test(o.lib)) add('podest', o, [o.w, o.h, hgt(o) || .4], 0);
      else if (o.lib === 'screen' || o.lib === 'led') add('leinwand', o, [o.w, Math.max(.05, o.h), Math.max(1, o.w * 9 / 16)], +o.z || 1);
      else if (o.lib === 'curtain') add('vorhang', o, [o.w, Math.max(.05, o.h), Math.min(roofH, 4)], 0); });
    const trusses = objs.filter(o => MAP[o.lib].cls === 'truss' || MAP[o.lib].trussLen), onTruss = f => trusses.find(t => { const a = -(t.r || 0) * Math.PI / 180, ddx = f.x - t.x, ddy = f.y - t.y, lx = ddx * Math.cos(a) - ddy * Math.sin(a), ly = ddx * Math.sin(a) + ddy * Math.cos(a); return Math.abs(lx) <= t.w / 2 + .1 && Math.abs(ly) <= t.h / 2 + .3; });
    const fx = fxs().filter(onFl).map(o => { const f = dbOf(o), p = T(o.x, o.y), tr = onTruss(o), z = +o.z || (tr ? (+tr.z || 4.5) : 0);
      return { name: nm(o).slice(0, 60), hersteller: f ? f.manufacturer || '' : '', modell: f ? f.model : MAP[o.lib].name, modus: o.fm || '', kanaele: chOf(o), universum: +o.uni || null, adresse: +o.addr || null, pos: [p[0], p[1], Math.round(z * 100) / 100], haengt: !!tr, notiz: o.lnote || '' }; });
    return { format: 'lumio-venue', version: 1, quelle: 'TechWaWi', plan: plan.name || '', projekt: plan.project_name || '', erstellt: new Date().toISOString(),
      raum: { halle: [Math.round(W * 10) / 10, Math.round(D * 10) / 10, roofH], buehne: st ? [Math.round((along(st) ? st.h : st.w) * 10) / 10, Math.round((along(st) ? st.w : st.h) * 10) / 10, Math.round((hgt(st) || 1) * 100) / 100] : [0, 0, 0], elemente: el.slice(0, 200) }, fixtures: fx };
  }
  function exportLumio() { let d; try { d = lumioVenue(); } catch (e) { return showToast(e.message, 'error'); } deliver(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), 'Lichtpult', 'lumio.json'); showToast(d.fixtures.length + ' Leuchten, ' + d.raum.elemente.length + ' Aufbauten exportiert. Im Lichtpult unter System → „Show laden …“ öffnen.', 'success', 5000); }
  function exportCsv() {
    const rows = [['Universum', 'Adresse', 'Ende', 'Kanäle', 'Bezeichnung', 'Gerät', 'Mode', 'Fest', 'Bestand', 'Notiz', 'X (m)', 'Y (m)']].concat(sorted().map(o => [o.uni || '', o.addr || '', has(o) ? endA(o) : '', chOf(o), nm(o), typeName(o), o.fm || '', o.afix ? 'ja' : '', o.bst ? 'ja' : '', o.lnote || '', r2(o.x), r2(o.y)]));
    deliver(new Blob(['﻿' + rows.map(r => r.map(v => { v = String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n')], { type: 'text/csv' }), 'Patch Licht', 'csv');
  }
  function exportDialog() {
    const OPT = [['all', 'Plan und Patchliste', 'PDF · Lichtplan A3 mit Adressen, danach Patchliste je Universum'], ['plan', 'Plan mit Adressen', 'PDF · A3, aktuelle Etage, Beschriftung wie im Plan'], ['patch', 'Patchliste', 'PDF · A4, Adresse, Ende, Kanäle, Bezeichnung, Gerät, Mode'], ['lumio', 'Für das Lichtpult (Lumio)', 'Datei · Grundriss, Traversen, Podeste und alle Leuchten mit Adresse'], ['csv', 'CSV für Lichtpult / Excel', 'Datei · alle Leuchten mit Universum, Adresse, Kanälen, Position']];
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Export Licht</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form lx-exp ex-form"><div class="ex-grid"><div class="ex-side"><section class="ex-sec"><div class="ex-st">Was soll exportiert werden?</div><div class="lx-opts">${OPT.map(([k, t, d], i) => `<button type="button" class="lx-eb ${i ? '' : 'on'}" data-e="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div></section></div>
      <div class="ex-main"><div class="pl-prev" id="lx-prev"><div class="form-hint">Vorschau wird erstellt …</div></div><div class="form-hint" id="lx-sum"></div></div></div></div>
      <div class="modal-footer ex-foot"><button type="button" class="btn btn-ghost" data-close>Schließen</button><span class="ex-sp"></span><button type="button" class="btn btn-primary" id="lx-go">Exportieren</button></div>`);
    m.querySelector('.modal').style.maxWidth = 'min(1100px, 96vw)';
    let cur = 'all', cache = {}; const box = m.querySelector('#lx-prev'), sum = m.querySelector('#lx-sum');
    const show = async () => { const k = cur; sum.textContent = ''; if (k === 'lumio' || k === 'csv') { const n = fxs().length; box.innerHTML = `<div class="form-hint" style="padding:30px;text-align:center">${k === 'csv' ? 'Tabelle' : 'Datei'} mit ${n} Leuchte${n === 1 ? '' : 'n'}. Keine Seitenvorschau.</div>`; return; }
      try { if (!cache.plan && k !== 'patch') { await inlineBg(); buildBase(); calcBad(); cache.plan = planPage(); buildBase(); renderPlan(); } if (!cache.patch && k !== 'plan') { calcBad(); cache.patch = patchPages(); }
        if (cur !== k) return; const pg = k === 'patch' ? cache.patch[0] : cache.plan; box.innerHTML = pg ? pg.svg : '<div class="form-hint">Keine Daten.</div>'; sum.textContent = k === 'plan' ? '1 Seite A3' : k === 'patch' ? (cache.patch.length) + ' Seite' + (cache.patch.length === 1 ? '' : 'n') + ' A4 (Vorschau: Seite 1)' : '1 Planseite A3 und ' + (cache.patch ? cache.patch.length : '?') + ' Seite(n) Patchliste'; if (k === 'all' && !cache.patch) { calcBad(); cache.patch = patchPages(); sum.textContent = '1 Planseite A3 und ' + cache.patch.length + ' Seite(n) Patchliste'; }
      } catch (er) { box.innerHTML = '<div class="form-hint">Vorschau nicht verfügbar.</div>'; } };
    m.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (!b) return; cur = b.dataset.e; m.querySelectorAll('[data-e]').forEach(x => x.classList.toggle('on', x === b)); show(); });
    m.querySelector('#lx-go').onclick = () => { const k = cur; close(); if (k === 'all') exportAll(); else if (k === 'plan') exportPlan(); else if (k === 'patch') exportPatch(); else if (k === 'lumio') exportLumio(); else exportCsv(); };
    show();
  }

  $('#lx-fit').onclick = () => { fit(); renderPlan(); }; $('#lx-zi').onclick = () => zoomBy(1.5); $('#lx-zo').onclick = () => zoomBy(1 / 1.5);
  svg.addEventListener('dblclick', e => { if (!e.target.closest('.lx-fx,.lx-lab')) { fit(); renderPlan(); } }); $('#lx-undo').onclick = undo; $('#lx-auto').onclick = autoDialog; $('#lx-db').onclick = openDb; $('#lx-exp').onclick = exportDialog;
  $('#lx-plan').onclick = async () => { await flush(); WorkNav.go('/planner.html?id=' + encodeURIComponent(PID)); };
  const tg = (k, id) => { if (innerWidth > 1000 && window.PLPanels) PLPanels.toggle(k); else { const o = id === '#pl-left' ? 'pl-show-r' : 'pl-show-l'; document.body.classList.remove(o); document.body.classList.toggle(id === '#pl-left' ? 'pl-show-l' : 'pl-show-r'); } }; $('#lx-tog-l').onclick = () => tg('l', '#pl-left'); $('#lx-tog-r').onclick = () => tg('r', '#pl-right');
  // Handy: reine Ansicht (js/plan-view.js)
  function mountView() {
    PLVIEW.mount({
      svg, listName: 'Patchliste', view: () => view, move: v => { Object.assign(view, v); moved = true; world.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.z})`); }, redraw: renderPlan, fit,
      hit: el => { const g = el.closest('[data-id]'); return g && byId(g.dataset.id) && isFx(byId(g.dataset.id)) ? g.dataset.id : null; },
      select: id => { sel = new Set(id ? [id] : []); renderPlan(); }, pos: id => { const o = byId(id); return o && [o.x, o.y]; },
      info: id => { const o = byId(id); if (!o) return null; return { t: nm(o), s: o.label ? typeName(o) : 'Leuchte', rows: [['Universum', o.uni || 'nicht gepatcht'], ['Startadresse', o.addr ? p3(o.addr) : ''], ['Belegt', has(o) ? p3(o.addr) + ' bis ' + p3(endA(o)) : ''], ['Kanäle', chOf(o)], ['Modus', o.fm || ''], ['Achtung', bad.has(o.id) ? 'Adresse überschneidet sich oder geht über 512' : ''], ['Höhe', o.z ? o.z + ' m' : ''], ['Bestand', o.bst ? 'ja' : ''], ['Notiz', o.lnote || '']] }; },
      list: () => fxs().filter(onFl).sort((a, b) => (+a.uni || 999) - (+b.uni || 999) || (+a.addr || 999) - (+b.addr || 999)).map(o => ({ id: o.id, t: nm(o), s: has(o) ? adr(o) + ' · ' + chOf(o) + ' ch' : chOf(o) + ' ch', g: o.uni ? 'Universum ' + o.uni : 'Nicht gepatcht' })),
      chips: () => [{ n: 'Stockwerk', v: floorId(), opts: pdata.floors.map(f => [f.id, f.name]), set: v => { L().floor = v; buildBase(); fit(); world.innerHTML = ''; renderAll(); } }],
      buttons: () => [{ k: 'pdf', n: 'Export', run: () => exportDialog() }]
    });
  }
  load().then(() => { if (window.PLVIEW) mountView(); }).catch(e => { $('#lx-panel').innerHTML = `<div class="pl-warn">${esc(e.message || 'Plan konnte nicht geladen werden.')}</div>`; });
})();
