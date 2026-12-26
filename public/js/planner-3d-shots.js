// Export „3D-Bilder“: aktueller Blickwinkel plus automatisch erstellte Ansichten (Übersichten, Bühne, Pult, Technik-Gruppen …),
// Auswahl per Haken, wahlweise mit Wasserzeichen, als Einzelbilder (PNG/ZIP) oder als A4-Seiten (hoch/quer, 1–6 Bilder) zum Abheften.
(function () {
  if (!window.PL3D || !PL3D.exp) return;
  const X = PL3D.exp, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const today = () => new Date().toLocaleDateString('de-DE');
  const tick = () => new Promise(r => setTimeout(r, 0));
  let CSS = false, live = null;

  // ───────── Kameras ─────────
  // Bereich (Boden-Rechteck + Höhe) von vorn/hinten/seitlich einrahmen; az 0° = Kamera auf der +z-Seite, pitch = Blickwinkel von oben
  function frame(S, b, az, pitch, a, fov) {
    const T = S.THREE, cx = (b.x1 + b.x2) / 2, cz = (b.z1 + b.z2) / 2, cy = Math.max(.3, b.y2 * .42), r = Math.max(.9, Math.hypot(b.x2 - b.x1, b.z2 - b.z1, b.y2) / 2);
    const cam = new T.PerspectiveCamera(fov || 40, a, .05, 4000), A = az * Math.PI / 180, P = pitch * Math.PI / 180, dir = new T.Vector3(Math.sin(A) * Math.cos(P), Math.sin(P), Math.cos(A) * Math.cos(P));
    const pts = []; [b.x1, b.x2].forEach(x => [b.z1, b.z2].forEach(z => [0, b.y2].forEach(y => pts.push(new T.Vector3(x, y, z)))));
    const at = d => { cam.position.set(cx + dir.x * d, Math.max(.35, cy + dir.y * d), cz + dir.z * d); cam.lookAt(cx, cy, cz); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); return pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) <= .93 && Math.abs(v.y) <= .93 && v.z < 1; }); };
    let lo = r * .15, hi = r * 6; for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (at(mid)) hi = mid; else lo = mid; } at(hi); return cam;
  }
  const bounds = list => { let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9, y2 = 0; list.forEach(it => { const r = Math.hypot(it.w || .3, it.dp || .3) / 2; x1 = Math.min(x1, it.o.x - r); x2 = Math.max(x2, it.o.x + r); z1 = Math.min(z1, it.o.y - r); z2 = Math.max(z2, it.o.y + r); y2 = Math.max(y2, (it.d.z || 0) + (it.d.h || 0)); }); return { x1, x2, z1, z2, y2: Math.max(y2, .6) }; };
  const ctrOf = b => [(b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2];

  // Ansichten aus dem Plan ableiten: feste Übersichten, danach „interessante Punkte“ (Bühne, Pulte, Technikgruppen, Eingang, Bar …)
  function buildViews(S) {
    const V = [], add = (id, title, note, mk) => V.push({ id, title, note, mk });
    const b = S.box, whole = { x1: b.x1, x2: b.x2, z1: b.y1, z2: b.y2, y2: Math.max(b.top, 3) }, [pcx, pcz] = ctrOf(whole);
    const cam0 = S.camera.clone(); cam0.position.copy(S.camera.position); cam0.quaternion.copy(S.camera.quaternion); cam0.zoom = S.camera.zoom;
    add('cur', 'Aktueller Blickwinkel', 'so, wie du ihn gerade in 3D siehst', a => {
      const c = cam0.clone(); c.position.copy(cam0.position); c.quaternion.copy(cam0.quaternion);
      if (c.isPerspectiveCamera) c.aspect = a; else { const hh = (c.top - c.bottom) / 2; c.left = -hh * a; c.right = hh * a; } c.updateProjectionMatrix(); return c;
    });
    add('ov-f', 'Übersicht von vorne', 'ganzer Plan', a => frame(S, whole, -22, 30, a, 38));
    add('ov-r', 'Übersicht von rechts', 'ganzer Plan', a => frame(S, whole, 58, 30, a, 38));
    add('ov-l', 'Übersicht von links', 'ganzer Plan', a => frame(S, whole, -62, 30, a, 38));
    add('ov-b', 'Übersicht von hinten', 'ganzer Plan', a => frame(S, whole, 158, 30, a, 38));
    add('top', 'Draufsicht', 'Parallelperspektive von oben', a => X.viewCam(S, 'top', a * 1000, 1000));
    if (PL3D.camsim && PL3D.camsim.camList) PL3D.camsim.camList(S).forEach(c => add('cam:' + c.id, c.title, c.note, a => PL3D.camsim.camView(S, c.id, a)));
    const all = [...S.items.values()], real = all.filter(it => !['wall', 'open', 'area'].includes(it.d.kind));
    // Bühne: größte erhöhte Bühnenfläche, Blick aus Richtung Publikum (= Richtung zur Planmitte)
    let stage = null; all.forEach(it => { if (it.d.kind === 'area' && it.l.layer === 'buehne' && it.d.h >= .2 && (!stage || it.w * it.dp > stage.w * stage.dp)) stage = it; });
    const toward = (cx, cz) => { const dx = pcx - cx, dz = pcz - cz; return Math.hypot(dx, dz) < 1 ? 0 : Math.atan2(dx, dz) * 180 / Math.PI; };
    if (stage) {
      const sb = { x1: stage.o.x - stage.w / 2, x2: stage.o.x + stage.w / 2, z1: stage.o.y - stage.dp / 2, z2: stage.o.y + stage.dp / 2, y2: (stage.d.h || 0) + 2.6 }, az = toward(stage.o.x, stage.o.y);
      add('stage', 'Bühne', 'Blick aus dem Publikum', a => frame(S, sb, az - 12, 16, a, 42));
      add('aud', 'Publikumssicht', 'wie aus der Mitte des Saals', a => X.viewCam(S, 'aud', a * 1000, 1000));
    }
    const cluster = (id, title, note, list, opt) => {
      if (!list.length) return; const bb = bounds(list), [cx, cz] = ctrOf(bb), az = (opt && opt.az != null) ? opt.az : toward(cx, cz) + 18;
      if (bb.x2 - bb.x1 < 1.4) { const m = (bb.x1 + bb.x2) / 2; bb.x1 = m - .7; bb.x2 = m + .7; } if (bb.z2 - bb.z1 < 1.4) { const m = (bb.z1 + bb.z2) / 2; bb.z1 = m - .7; bb.z2 = m + .7; }
      add(id, title, note, a => frame(S, bb, az, (opt && opt.pitch) || 24, a, (opt && opt.fov) || 40));
    };
    const consoles = real.filter(it => /pult|mischer|console|mixer|desk|switcher/i.test(it.l.name || '') && !it.d.hung);
    if (consoles.length) { const c0 = consoles[0], bb = bounds(consoles.slice(0, 3)); const [cx, cz] = ctrOf(bb); const st = stage ? { x: stage.o.x, z: stage.o.y } : { x: pcx, z: b.y1 }; const az = Math.atan2(cx - st.x, cz - st.z) * 180 / Math.PI;
      add('foh', 'Pult / FOH', (c0.l.name || 'Pult') + (consoles.length > 1 ? ' und weitere' : ''), a => { const bb2 = Object.assign({}, bb); bb2.x1 -= 1.1; bb2.x2 += 1.1; bb2.z1 -= 1.1; bb2.z2 += 1.1; bb2.y2 = Math.max(bb.y2, 1.2); return frame(S, bb2, az + 20, 22, a, 42); }); }
    const lay = l => real.filter(it => it.l.layer === l && !(it.l.isCase) && !(it.l.rack));
    cluster('ton', 'Tontechnik', 'Lautsprecher, Monitore, Pulte', lay('ton').filter(it => !/^(person|marker)/i.test(it.o.lib)));
    cluster('licht', 'Lichttechnik', 'Scheinwerfer, Pulte, Effekte', lay('licht'), { pitch: 14 });
    cluster('video', 'Video und LED', 'Screens, Projektion, Kameras', lay('video'));
    cluster('strom', 'Stromverteilung', 'Verteiler, Zuleitungen', lay('strom'));
    cluster('netz', 'Netzwerk', 'Switches, Access Points', lay('netzwerk'));
    cluster('truss', 'Traversen und Rigging', 'Truss, Türme, Hängepunkte', real.filter(it => it.d.kind === 'truss' || it.d.kind === 'tower'), { pitch: 12 });
    cluster('case', 'Cases und Racks', 'Transport- und Rack-Cases', real.filter(it => it.l.isCase || it.l.rack));
    cluster('seat', 'Bestuhlung', 'Reihen, Tische, Stühle', real.filter(it => it.l.layer === 'bestuhlung'), { pitch: 34, fov: 44 });
    cluster('bar', 'Bar und Catering', 'Ausschank, Tische, Küche', real.filter(it => /^(bar|beerset|catering|food|kitchen|fridge|cooler|buffet)/i.test(it.o.lib)), { pitch: 26 });
    const door = all.find(it => it.d.kind === 'open' && /door|gate|tor/i.test(it.o.lib));
    if (door) { const bb = { x1: door.o.x - 3, x2: door.o.x + 3, z1: door.o.y - 3, z2: door.o.y + 3, y2: 2.6 }; add('door', 'Eingang', 'Zugang und Umfeld', a => frame(S, bb, toward(door.o.x, door.o.y) + 8, 20, a, 44)); }
    return V.slice(0, 16);
  }

  // ───────── Bildaufbereitung ─────────
  const brandCache = {};
  function brandImg(col) {
    if (!window.TWBrand) return Promise.resolve(null); if (brandCache[col]) return brandCache[col];
    return (brandCache[col] = new Promise(res => { const r = { svg: TWBrand.svg(0, 0, 10, { color: col, opacity: .9 }), w: TWBrand.width(10) }, img = new Image(); img.onload = () => res({ img, ratio: (r.w + 1) / 11 }); img.onerror = () => res(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.5 -0.5 ${r.w + 1} 11" width="${(r.w + 1) * 20}" height="220">${r.svg}</svg>`); }));
  }
  // Wasserzeichen als halbtransparente Karte in einer Ecke: Ansichtstitel, Event · Plan · Datum, Marke
  async function mark(c, o) {
    const lines = [o.title, o.text].filter(Boolean); if (!lines.length && !o.brand) return c;
    const g = c.getContext('2d'), u = Math.max(.8, Math.min(c.width, c.height * 1.5) / 1000), fs = 12.5 * u, pad = 14 * u, br = o.brand ? await brandImg('#1d1d1f') : null, bh = 20 * u, bw = br ? bh * br.ratio : 0;
    g.save(); g.textBaseline = 'top';
    const f1 = `700 ${fs}px Inter, system-ui, sans-serif`, f2 = `500 ${fs * .92}px Inter, system-ui, sans-serif`; let tw = 0;
    lines.forEach((t, i) => { g.font = i === 0 && o.title ? f1 : f2; tw = Math.max(tw, g.measureText(t).width); });
    const th = lines.length ? lines.length * fs * 1.32 : 0, w = tw + (bw ? bw + (tw ? 16 * u : 0) : 0) + pad * 2, h = Math.max(th, bw ? bh : 0) + pad * 1.5, m = 16 * u;
    const x = /l$/.test(o.pos) ? m : c.width - w - m, y = /^t/.test(o.pos) ? m : c.height - h - m;
    g.fillStyle = 'rgba(255,255,255,.84)'; g.beginPath(); (g.roundRect ? g.roundRect(x, y, w, h, 8 * u) : g.rect(x, y, w, h)); g.fill(); g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = u; g.stroke();
    lines.forEach((t, i) => { const first = i === 0 && o.title; g.font = first ? f1 : f2; g.fillStyle = first ? '#1d1d1f' : '#55585f'; g.fillText(t, x + pad, y + pad * .75 + i * fs * 1.32); });
    if (br) g.drawImage(br.img, x + w - pad - bw, y + (h - bh) / 2, bw, bh);
    g.restore(); return c;
  }
  const lowWalls = S => { const st = S.walls.map(w => [w, w.g.scale.y, w.g.visible]); S.walls.forEach(w => { if (!w.open) w.g.scale.y = Math.min(1, .3 / w.h); else w.g.visible = false; }); return () => st.forEach(([w, y, v]) => { w.g.scale.y = y; w.g.visible = v; w.cur = null; }); };
  async function withScene(S, low, fn) { const r1 = X.hideHelpers(S, true), r2 = low ? lowWalls(S) : () => {}; try { return await fn(); } finally { r2(); r1(); S.need = 3; } }
  const toBlob = (c, t, q) => new Promise(r => c.toBlob(r, t, q));
  async function jpegBytes(c, q) { return new Uint8Array(await (await toBlob(c, 'image/jpeg', q || .92)).arrayBuffer()); }

  // ───────── Oberfläche ─────────
  function css() {
    if (CSS) return; CSS = true; const st = document.createElement('style'); st.textContent = `
    .ex-grid[hidden],.ex-3d[hidden]{display:none}.ex-3d{display:grid;grid-template-columns:1fr minmax(260px,320px);gap:16px;align-items:start}
    .x3-main{min-width:0;display:flex;flex-direction:column;gap:10px}.x3-big{position:relative;background:#e5e7eb;border-radius:10px;height:min(36vh,400px);aspect-ratio:3/2;max-width:100%;margin:0 auto;overflow:hidden;display:flex;align-items:center;justify-content:center}
    .x3-big img{width:100%;height:100%;object-fit:contain;display:block}.x3-big .x3-ld{position:absolute;inset:auto 10px 10px auto;background:rgba(0,0,0,.6);color:#fff;font-size:11px;padding:3px 8px;border-radius:99px}
    .x3-nav{display:flex;align-items:center;gap:8px}.x3-nav .x3-t{flex:1;min-width:0}.x3-nav b{display:block;font-size:14px}.x3-nav small{color:var(--text-secondary,#6e6e73);font-size:12px}
    .x3-th{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px;max-height:24vh;overflow:auto;padding:2px}.ex-foot [hidden]{display:none!important}
    .x3-c{position:relative;border:2px solid transparent;border-radius:8px;overflow:hidden;cursor:pointer;background:#e5e7eb;padding:0;text-align:left;font:inherit}.x3-c.on{border-color:var(--primary,#0071e3)}.x3-c.foc{box-shadow:0 0 0 2px rgba(0,113,227,.35)}
    .x3-c img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;background:#d1d5db}.x3-c span{display:block;padding:4px 7px 5px;font-size:11px;line-height:1.25;background:var(--surface,#fff);color:var(--text,#1d1d1f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .x3-c i{position:absolute;top:6px;left:6px;width:20px;height:20px;border-radius:6px;background:rgba(255,255,255,.92);border:1.5px solid #9ca3af;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:13px;line-height:1;color:#fff}.x3-c.on i{background:var(--primary,#0071e3);border-color:var(--primary,#0071e3)}
    .x3-side{display:flex;flex-direction:column;gap:10px}.x3-side .form-group{margin:0}.x3-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    @media (max-width:860px){.ex-3d{grid-template-columns:1fr}}`; document.head.appendChild(st);
  }

  PL3D.exp.panelStop = () => { if (live) live.dead = true; live = null; };
  PL3D.exp.panel = function (host, ctx) {
    css(); const S = PL3D.S(); if (!S || !S.box) { host.innerHTML = '<div class="form-hint">Die 3D-Ansicht ist noch nicht bereit.</div>'; return; }
    const st = { dead: false }; live = st; const info = ctx.info(), views = buildViews(S), sel = new Set(views.filter(v => v.id !== 'top' && !/^ov-(l|b)$/.test(v.id)).map(v => v.id)); let foc = 0;
    const thumbs = {}, ck = (id, n, on) => `<label class="pl-chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${n}</label>`, q = s => host.querySelector(s), val = s => (q(s) || {}).value, on = s => !!(q(s) && q(s).checked);
    host.innerHTML = `<div class="x3-main">
        <div class="x3-big"><img id="x3-img" alt=""><span class="x3-ld" id="x3-ld">Vorschau wird gerechnet …</span></div>
        <div class="x3-nav"><button type="button" class="btn btn-secondary btn-sm" id="x3-prev" aria-label="Vorherige Ansicht">‹</button><div class="x3-t"><input class="form-input" id="x3-title" maxlength="80" aria-label="Ansichtstitel (steht im Bild und als Bildunterschrift)" title="Ansichtstitel bearbeiten – gilt für dieses Bild im Export" style="font-weight:600;padding:4px 8px;height:auto"><small id="x3-note"></small></div><label class="pl-chk" style="white-space:nowrap"><input type="checkbox" id="x3-pick"> Exportieren</label><button type="button" class="btn btn-secondary btn-sm" id="x3-next" aria-label="Nächste Ansicht">›</button></div>
        <div class="x3-th" id="x3-th">${views.map((v, i) => `<button type="button" class="x3-c" data-i="${i}"><i data-pick="${i}">✓</i><img alt=""><span>${esc(v.title)}</span></button>`).join('')}</div>
        <div class="form-hint"><button type="button" class="btn btn-ghost btn-sm" data-a="rec">Empfohlene</button> <button type="button" class="btn btn-ghost btn-sm" data-a="all">Alle</button> <button type="button" class="btn btn-ghost btn-sm" data-a="cur">Nur aktueller Blick</button> <button type="button" class="btn btn-ghost btn-sm" data-a="none">Keine</button> · ${views.length} Ansichten aus dem Plan abgeleitet. Für einen anderen Blickwinkel Fenster schließen, in 3D drehen, wieder öffnen.</div>
      </div>
      <div class="x3-side">
        <section class="ex-sec"><div class="ex-st">Ausgabe</div>
          <div class="form-group"><label class="form-label">Format</label><select class="form-input" id="x3-fmt"><option value="img">Einzelbilder (PNG oder ZIP)</option><option value="p">A4 hoch (PDF, zum Abheften)</option><option value="l">A4 quer (PDF, zum Abheften)</option></select></div>
          <div class="x3-row" id="x3-pg"><div class="form-group" id="x3-perg"><label class="form-label">Bilder je Seite</label><select class="form-input" id="x3-per"><option>1</option><option selected>2</option><option>4</option><option>6</option></select></div><div class="form-group"><label class="form-label">Qualität</label><select class="form-input" id="x3-q"><option value="1">Normal</option><option value="1.5">Hoch</option></select></div></div>
          <div class="ex-opts" id="x3-pgo">${ck('x3-punch', 'Heftrand links (Lochung)', true)}</div>
        </section>
        <section class="ex-sec"><div class="ex-st">Wasserzeichen und Beschriftung</div>
          <div class="form-group"><label class="form-label">Wasserzeichen</label><select class="form-input" id="x3-wm"><option value="none">Ohne</option><option value="text">Beschriftung (Event · Plan · Datum)</option><option value="brand" selected>Beschriftung mit TechWaWi-Marke</option></select></div>
          <div class="form-group"><label class="form-label">Position</label><select class="form-input" id="x3-pos"><option value="br">Unten rechts</option><option value="bl">Unten links</option><option value="tr">Oben rechts</option><option value="tl">Oben links</option></select></div>
          <div class="ex-opts">${ck('x3-ttl', 'Ansichtstitel ins Bild schreiben', true)}${ck('x3-low', 'Wände absenken (freier Einblick)', true)}</div>
        </section>
        <button type="button" class="btn btn-primary" id="x3-go">Exportieren</button><div class="form-hint" id="x3-st"></div><div class="form-hint" style="margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" id="x3-diag" title="Speichert Maße, Höhen und 3D-Kabelwege als JSON-Datei, damit Kabelprobleme nachvollzogen werden können">Kabel-Diagnose (JSON)</button></div>
      </div>`;
    host.querySelector('#x3-diag').onclick = () => { try { const r = n => Math.round(n * 1000) / 1000, items = [...S.items.values()].map(i => ({ id: i.o.id, lib: i.o.lib, kind: i.d.kind, x: r(i.o.x), y: r(i.o.y), r: i.o.r || 0, w: r(i.o.w), h: r(i.o.h), z: r(i.d.z || 0), hh: r(i.d.h || 0), hung: !!i.d.hung, on: i.o.on || null, oz: i.o.z == null ? null : i.o.z, poly: i.o.poly ? i.o.poly.length : 0, layer: i.l && i.l.layer, isCase: !!(i.l && i.l.isCase) })), cables = []; (S.cabG ? S.cabG.children : []).forEach(m => { const cb = m.userData && m.userData.cable, pa = m.geometry && m.geometry.parameters && m.geometry.parameters.path; if (cb && pa) cables.push({ id: cb, path: pa.getPoints(80).map(v => [r(v.x), r(v.y), r(v.z)]) }); }); const plan = (S.C && S.C.data && S.C.data.cables || []).map(c => ({ id: c.id, type: c.type, sub: c.sub, a: c.a, b: c.b, pts: c.pts })), ac = S.ac && S.ac.spk ? S.ac.spk.map(q => ({ id: q.id, m: q.m, x: q.x, y: q.y, z: q.z, on: q.on || null, base: q.base || 0, gs: q.gs })) : []; PL3D.exp.download(new Blob([JSON.stringify({ v: 1, items, plan, cables3d: cables, ac }, null, 1)], { type: 'application/json' }), 'Kabel-Diagnose', 'json'); } catch (e) { PL3D.toast('Diagnose ging nicht: ' + e.message, 'error'); } };
    const opt = () => ({ fmt: val('#x3-fmt'), per: +val('#x3-per'), hq: +val('#x3-q'), punch: on('#x3-punch'), wm: val('#x3-wm'), pos: val('#x3-pos'), ttl: on('#x3-ttl'), low: on('#x3-low') });
    const wmOf = (v, o) => ({ title: o.ttl ? v.title : '', text: o.wm === 'none' ? '' : [info.project, info.name, today()].filter(Boolean).join(' · '), brand: o.wm === 'brand', pos: o.pos });
    const draw = (v, c, o) => (o.wm === 'none' && !o.ttl ? Promise.resolve(c) : mark(c, wmOf(v, o)));
    const sync = () => {
      const v = views[foc]; q('#x3-title').value = v.title; q('#x3-note').textContent = v.note || ''; q('#x3-pick').checked = sel.has(v.id);
      host.querySelectorAll('.x3-c').forEach((c, i) => { c.classList.toggle('on', sel.has(views[i].id)); c.classList.toggle('foc', i === foc); });
      const n = sel.size, o = opt(), pages = o.fmt === 'img' ? 0 : Math.ceil(n / o.per); q('#x3-go').disabled = !n; q('#x3-go').textContent = n ? (o.fmt === 'img' ? (n === 1 ? 'Bild exportieren' : n + ' Bilder exportieren') : (pages + (pages === 1 ? ' Seite' : ' Seiten') + ' als PDF')) : 'Keine Ansicht gewählt';
      q('#x3-perg').hidden = q('#x3-pgo').hidden = o.fmt === 'img';
    };
    let bigTok = 0;
    const big = async () => {
      const tk = ++bigTok, v = views[foc], o = opt(); q('#x3-ld').hidden = false; await tick(); if (st.dead || tk !== bigTok) return;
      try { const c = await withScene(S, o.low, async () => await draw(v, X.renderTo(S, v.mk(1.5), 960, 640), o)); if (st.dead || tk !== bigTok) return; q('#x3-img').src = c.toDataURL('image/jpeg', .85); q('#x3-ld').hidden = true; } catch (e) { q('#x3-ld').textContent = 'Vorschau ging nicht: ' + e.message; }
    };
    const focus = i => { foc = (i + views.length) % views.length; sync(); big(); const c = host.querySelectorAll('.x3-c')[foc]; if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    let ttTok = 0; q('#x3-title').addEventListener('input', e => { const v = views[foc]; v.title = e.target.value; const sp = host.querySelectorAll('.x3-c span')[foc]; if (sp) sp.textContent = v.title || 'Ohne Titel'; clearTimeout(ttTok); ttTok = setTimeout(big, 350); });
    q('#x3-prev').onclick = () => focus(foc - 1); q('#x3-next').onclick = () => focus(foc + 1);
    q('#x3-pick').onchange = e => { const v = views[foc]; e.target.checked ? sel.add(v.id) : sel.delete(v.id); sync(); };
    q('#x3-th').onclick = e => { const p = e.target.closest('[data-pick]'), c = e.target.closest('.x3-c'); if (!c) return; const i = +c.dataset.i; if (p) { const v = views[i]; sel.has(v.id) ? sel.delete(v.id) : sel.add(v.id); sync(); } else focus(i); };
    host.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; sel.clear(); if (a === 'all') views.forEach(v => sel.add(v.id)); else if (a === 'cur') sel.add('cur'); else if (a === 'rec') views.filter(v => v.id !== 'top' && !/^ov-(l|b)$/.test(v.id)).forEach(v => sel.add(v.id)); sync(); });
    host.addEventListener('change', e => { if (e.target.id === 'x3-pick') return; sync(); if (/x3-(wm|pos|ttl|low)/.test(e.target.id)) { big(); thumbsRun(); } });
    // Miniaturen nacheinander rechnen (blockiert die Oberfläche nur kurz je Bild)
    let thTok = 0;
    async function thumbsRun() {
      const tk = ++thTok, o = opt(), imgs = host.querySelectorAll('.x3-c img');
      await withScene(S, o.low, async () => { for (let i = 0; i < views.length; i++) { if (st.dead || tk !== thTok) return; await tick(); try { const c = X.renderTo(S, views[i].mk(1.5), 300, 200); imgs[i].src = c.toDataURL('image/jpeg', .8); } catch (e) { /* Ansicht überspringen */ } } });
    }
    sync(); big().then(() => thumbsRun());

    // ───────── Export ─────────
    const status = t => { q('#x3-st').textContent = t || ''; };
    const slug = t => t.replace(/[^\wäöüÄÖÜß\- ]+/g, '').trim().replace(/\s+/g, ' ').slice(0, 40) || 'Ansicht';
    q('#x3-go').onclick = async () => {
      const o = opt(), chosen = views.filter(v => sel.has(v.id)); if (!chosen.length) return; const btn = q('#x3-go'); btn.disabled = true; const old = btn.textContent;
      try {
        await withScene(S, o.low, async () => {
          if (o.fmt === 'img') {
            const r = S.wrap.getBoundingClientRect(), long = Math.round(Math.min(S.renderer.capabilities.maxTextureSize || 4096, 8192, 2400 * o.hq)), a = 1.5, w = long, h = Math.round(long / a), files = [];
            for (let i = 0; i < chosen.length; i++) { status(`Bild ${i + 1} von ${chosen.length} …`); await tick(); const v = chosen[i], c = await draw(v, X.renderTo(S, v.mk(a), w, h), o); files.push([`${String(i + 1).padStart(2, '0')} ${slug(v.title)}.png`, await toBlob(c, 'image/png')]); }
            if (files.length === 1) await X.download(files[0][1], slug(chosen[0].title), 'png');
            else { await X.loadJs('/js/vendor/fflate.min.js'); const z = {}; for (const [n, b] of files) z[n] = new Uint8Array(await b.arrayBuffer()); X.download(new Blob([fflate.zipSync(z, { level: 0 })], { type: 'application/zip' }), '3D-Ansichten', 'zip'); }
          } else {
            const land = o.fmt === 'l', [pw, ph] = land ? [297, 210] : [210, 297], dpi = 200 * o.hq, px = mm => Math.round(mm / 25.4 * dpi);
            const cols = land ? { 1: 1, 2: 2, 4: 2, 6: 3 }[o.per] : { 1: 1, 2: 1, 4: 2, 6: 2 }[o.per], rows = o.per / cols, mL = o.punch ? 22 : 10, mR = 10, mT = 10, hdr = 15, ftr = 9, gap = 5, capH = 9;
            const cw = (pw - mL - mR - gap * (cols - 1)) / cols, availH = ph - mT - hdr - ftr - gap * (rows - 1), cellH = availH / rows, ih = cellH - capH, br = await brandImg('#1d1d1f'), pages = [], np = Math.ceil(chosen.length / o.per);
            for (let p = 0; p < np; p++) {
              const cv = document.createElement('canvas'); cv.width = px(pw); cv.height = px(ph); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
              g.fillStyle = '#1d1d1f'; g.textBaseline = 'alphabetic'; g.font = `700 ${px(5.2)}px Inter, system-ui, sans-serif`; g.fillText(info.name, px(mL), px(mT + 6)); g.fillStyle = '#6e6e73'; g.font = `500 ${px(3.3)}px Inter, system-ui, sans-serif`; g.fillText([info.project, '3D-Ansichten', 'Stand ' + today()].filter(Boolean).join(' · '), px(mL), px(mT + 11.2));
              if (br) { const bh = px(6), bw = bh * br.ratio; g.drawImage(br.img, px(pw - mR) - bw, px(mT + 1), bw, bh); } g.strokeStyle = '#d2d2d7'; g.lineWidth = Math.max(1, px(.25)); g.beginPath(); g.moveTo(px(mL), px(mT + hdr - 1)); g.lineTo(px(pw - mR), px(mT + hdr - 1)); g.stroke();
              for (let k = 0; k < o.per; k++) {
                const v = chosen[p * o.per + k]; if (!v) break; status(`Seite ${p + 1} von ${np}, Bild ${p * o.per + k + 1} von ${chosen.length} …`); await tick();
                const x = mL + (k % cols) * (cw + gap), y = mT + hdr + Math.floor(k / cols) * (cellH + gap), a = cw / ih, w = Math.min(4200, px(cw)), h = Math.round(w / a), c = await draw(v, X.renderTo(S, v.mk(a), w, h), o);
                g.drawImage(c, px(x), px(y), px(cw), px(ih)); g.strokeStyle = '#d2d2d7'; g.lineWidth = Math.max(1, px(.2)); g.strokeRect(px(x), px(y), px(cw), px(ih));
                g.fillStyle = '#1d1d1f'; g.font = `600 ${px(3.4)}px Inter, system-ui, sans-serif`; g.fillText(v.title, px(x), px(y + ih + 4.6)); g.fillStyle = '#6e6e73'; g.font = `400 ${px(2.8)}px Inter, system-ui, sans-serif`; const nt = v.note || ''; g.fillText(nt, px(x), px(y + ih + 8));
              }
              g.fillStyle = '#8e8e93'; g.font = `400 ${px(2.8)}px Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(`Seite ${p + 1} / ${np}`, px(mL + (pw - mL - mR) / 2), px(ph - 6)); g.textAlign = 'left'; g.fillText(info.name, px(mL), px(ph - 6));
              pages.push({ jpg: await jpegBytes(cv, .9), w: cv.width, h: cv.height, wmm: pw, hmm: ph });
            }
            if (!window.PLEXP) throw new Error('PDF-Erzeugung nicht verfügbar'); PLEXP.deliverPdf(PLEXP.buildPdf(pages, info.name + ' – 3D-Ansichten'), '3D-Ansichten');
          }
        });
        status('Fertig.'); ctx.toast && ctx.toast(o.fmt === 'img' ? 'Bilder exportiert.' : 'PDF erzeugt.', 'success');
      } catch (e) { console.error(e); status(''); ctx.toast && ctx.toast('Export ging nicht: ' + e.message, 'error'); } finally { btn.disabled = false; sync(); }
    };
  };
})();
