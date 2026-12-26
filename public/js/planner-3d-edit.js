// 3D-Ansicht: Bearbeiten. Hover, Auswählen, Verschieben per Ziehen mit Einrasten (Raster, Kante an Kante, Fluchtlinien,
// Türen/Fenster in Wände, Lampen an Traversen), Drehen, Höhe, Tastatur, Maßband, Plan-Check und das „Spielgefühl“ (Töne, Nachfedern).
(function () {
  if (!window.PL3D) return;
  const TH = 0.18; // Fangabstand in m

  // ───────── Töne: kurz und leise, per WebAudio erzeugt (keine Dateien) ─────────
  let AC = null;
  PL3D.sfx = name => {
    const S = PL3D.S(); if (!S || !S.opt.sound) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
      const P = { tick: [1800, 1500, .025, .04], drop: [220, 120, .06, .12], err: [160, 110, .05, .16], ok: [660, 990, .05, .22] }[name] || [800, 800, .03, .05];
      o.type = name === 'tick' ? 'triangle' : 'sine'; o.frequency.setValueAtTime(P[0], t); o.frequency.exponentialRampToValueAtTime(P[1], t + P[3]); g.gain.setValueAtTime(P[2], t); g.gain.exponentialRampToValueAtTime(.0001, t + P[3]); o.start(t); o.stop(t + P[3] + .02);
    } catch (e) { /* ohne Ton */ }
  };
  PL3D.toast = (msg, type) => { if (typeof showToast === 'function') showToast(msg, type || 'info'); };

  // ───────── Geometrie-Helfer (Plan-Koordinaten x/y, Drehung r in Grad) ─────────
  const rad = d => (d * Math.PI) / 180;
  const corners = (x, y, w, h, r) => { const c = Math.cos(rad(r)), s = Math.sin(rad(r)); return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]); };
  function overlap(A, B) { // zwei gedrehte Rechtecke (SAT), mit 1 cm Toleranz
    const ax = (P) => [[P[1][0] - P[0][0], P[1][1] - P[0][1]], [P[3][0] - P[0][0], P[3][1] - P[0][1]]];
    for (const ax2 of [...ax(A), ...ax(B)]) { const L = Math.hypot(ax2[0], ax2[1]) || 1, n = [ax2[0] / L, ax2[1] / L], pa = A.map(p => p[0] * n[0] + p[1] * n[1]), pb = B.map(p => p[0] * n[0] + p[1] * n[1]); if (Math.max(...pa) - .01 <= Math.min(...pb) || Math.max(...pb) - .01 <= Math.min(...pa)) return false; }
    return true;
  }
  const isGround = it => it.d.kind === 'area' || it.d.kind === 'seats' && false || it.d.kind === 'wall' || it.d.kind === 'open' || it.d.kind === 'truss' || it.d.kind === 'tower' || it.d.hung || it.o.on;
  const movable = (S, it) => it && it.d.kind !== 'wall' && !(it.d.kind === 'area' && it.l.layer === 'gelaende' && it.w * it.dp > 40) && !S.C.locked(S.C.layerOf(it.o));
  const fixtureLike = it => it.l.layer === 'licht' && (it.l.cls === 'fix' || it.l.cls === 'hoist' || it.d.fx) || it.d.dev === 'proj' || it.d.dev === 'camdome';

  // Trussabschnitte in Plankoordinaten
  function trussSegs(S, skip) {
    const out = []; S.items.forEach(t => { if (t.d.kind !== 'truss' || (skip && skip.has(t.o.id))) return; const sp = PL3D.lib.trussSpec(t.o, t.l, t.w, t.dp), c = Math.cos(rad(t.o.r || 0)), s = Math.sin(rad(t.o.r || 0)), W = p => [t.o.x + p[0] * c - p[2] * s, t.o.y + p[0] * s + p[2] * c]; sp.paths.forEach(path => { for (let i = 0; i < path.length - 1; i++) out.push({ a: W(path[i]), b: W(path[i + 1]), t }); }); });
    S.items.forEach(t => { if (t.o.lib !== 'pipe' || (skip && skip.has(t.o.id))) return; const c = Math.cos(rad(t.o.r || 0)), s = Math.sin(rad(t.o.r || 0)), hw = t.w / 2; out.push({ a: [t.o.x - hw * c, t.o.y - hw * s], b: [t.o.x + hw * c, t.o.y + hw * s], t }); }); // Rohre (Pipes)
    return out;
  }
  const proj = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return [a[0] + u * dx, a[1] + u * dy]; };

  // ───────── Einrasten: liefert Position, Drehung, Hinweislinien und den Grund ─────────
  function snap(S, it, x, y, r, free, skip) {
    const guides = []; let why = ''; if (!S.C.snapOn()) free = true;
    if (free) return { x, y, r, guides, why: 'frei' };
    // Türen, Fenster, Tore: in die nächste Wand, Richtung der Wand übernehmen
    if (PL3D.lib.OPEN[it.o.lib]) {
      let best = null, bd = .9; S.items.forEach(w => { if (w.d.kind !== 'wall') return; const c = corners(w.o.x, w.o.y, w.w, .001, w.o.r || 0), a = [(c[0][0] + c[3][0]) / 2, (c[0][1] + c[3][1]) / 2], b = [(c[1][0] + c[2][0]) / 2, (c[1][1] + c[2][1]) / 2], q = proj([x, y], a, b), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = { w, q, a, b }; } });
      if (best) { const w = best.w, ux = Math.cos(rad(w.o.r || 0)), uy = Math.sin(rad(w.o.r || 0)), half = w.w / 2 - it.w / 2, along = Math.max(-half, Math.min(half, (best.q[0] - w.o.x) * ux + (best.q[1] - w.o.y) * uy)); return { x: w.o.x + ux * along, y: w.o.y + uy * along, r: w.o.r || 0, guides: [[best.a, best.b, 0xf59e0b]], why: 'in der Wand' }; }
    }
    // Lampen, Projektoren, Kettenzüge: an die nächste Traverse
    if (fixtureLike(it)) {
      let best = null, bd = .6; trussSegs(S, skip).forEach(g => { const q = proj([x, y], g.a, g.b), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = { q, g }; } });
      if (best) { const st = S.C.step(), g = best.g, L = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]); let q = best.q; if (st > 0 && L > .01) { const u = Math.round(Math.hypot(q[0] - g.a[0], q[1] - g.a[1]) / st) * st, k = Math.min(1, u / L); q = [g.a[0] + (g.b[0] - g.a[0]) * k, g.a[1] + (g.b[1] - g.a[1]) * k]; } return { x: q[0], y: q[1], r, guides: [[g.a, g.b, 0xf59e0b]], why: g.t.o.lib === 'pipe' ? 'am Rohr' : 'an der Traverse', truss: g.t }; }
    }
    // Kante an Kante und Fluchtlinien zu anderen Objekten (nur bei gleicher Ausrichtung, wie bei Tischreihen und Podesten)
    let sx = null, sy = null, ex = TH, ey = TH;
    const pw = (r % 180 === 0) ? it.w : it.dp, ph = (r % 180 === 0) ? it.dp : it.w, aligned = ((r % 90) + 90) % 90 === 0;
    S.items.forEach(o => {
      if (skip.has(o.o.id) || o === it || o.d.hung || o.o.on || o.d.kind === 'wall' || o.d.kind === 'open' || o.d.kind === 'truss' || (o.d.kind === 'area' && o.l.layer === 'gelaende' && o.w * o.dp > 40)) return;
      if (Math.hypot(o.o.x - x, o.o.y - y) > 8) return;
      const orr = ((o.o.r || 0) % 180 + 180) % 180; if (!aligned || (orr % 90) !== 0) return;
      const ow = orr === 0 ? o.w : o.dp, oh = orr === 0 ? o.dp : o.w, ox1 = o.o.x - ow / 2, ox2 = o.o.x + ow / 2, oy1 = o.o.y - oh / 2, oy2 = o.o.y + oh / 2;
      const nearY = y + ph / 2 > oy1 - .6 && y - ph / 2 < oy2 + .6, nearX = x + pw / 2 > ox1 - .6 && x - pw / 2 < ox2 + .6;
      // x-Richtung: Kanten berühren (nur wenn in y benachbart; bevorzugt) oder Kanten/Mitten fluchten. g = Lage der Hinweislinie
      const cx = []; if (nearY) cx.push([ox2 + pw / 2, 'Kante', ox2], [ox1 - pw / 2, 'Kante', ox1]); cx.push([ox1 + pw / 2, 'Flucht', ox1], [ox2 - pw / 2, 'Flucht', ox2], [o.o.x, 'Mitte', o.o.x]);
      cx.forEach(([v, k, g]) => { const d = Math.abs(v - x) - (k === 'Kante' ? .08 : 0); if (d < ex) { ex = d; sx = { v, k, g, y1: Math.min(oy1, y - ph / 2), y2: Math.max(oy2, y + ph / 2) }; } });
      const cy = []; if (nearX) cy.push([oy2 + ph / 2, 'Kante', oy2], [oy1 - ph / 2, 'Kante', oy1]); cy.push([oy1 + ph / 2, 'Flucht', oy1], [oy2 - ph / 2, 'Flucht', oy2], [o.o.y, 'Mitte', o.o.y]);
      cy.forEach(([v, k, g]) => { const d = Math.abs(v - y) - (k === 'Kante' ? .08 : 0); if (d < ey) { ey = d; sy = { v, k, g, x1: Math.min(ox1, x - pw / 2), x2: Math.max(ox2, x + pw / 2) }; } });
    });
    const st = S.C.step();
    if (sx) { x = sx.v; guides.push([[sx.g, sx.y1 - .4], [sx.g, sx.y2 + .4], 0xef4444]); why = sx.k === 'Kante' ? 'Kante an Kante' : 'fluchtet'; }
    else if (st > 0) x = Math.round(x / st) * st;
    if (sy) { y = sy.v; guides.push([[sy.x1 - .4, sy.g], [sy.x2 + .4, sy.g], 0x22c55e]); why = why === 'Kante an Kante' || sy.k !== 'Kante' ? (why || 'fluchtet') : 'Kante an Kante'; }
    else if (st > 0) y = Math.round(y / st) * st;
    if (!why && st > 0) why = 'Raster ' + String(Math.round(st * 100)) + ' cm';
    return { x, y, r, guides, why };
  }
  // Überschneidungen mit anderen Objekten (Flächen, auf denen man steht, zählen nicht)
  function collisions(S, it, x, y, r, skip) {
    if (isGround(it) && !PL3D.lib.OPEN[it.o.lib]) return [];
    const A = corners(x, y, it.w - .01, it.dp - .01, r), out = [];
    S.items.forEach(o => { if (skip.has(o.o.id) || o === it) return; const k = o.d.kind; if (k === 'area' || k === 'truss' || k === 'open' || o.d.hung || o.o.on || k === 'seats') return; if (PL3D.lib.OPEN[it.o.lib] && k === 'wall') return; const z1 = Math.max(it.d.z, o.d.z), z2 = Math.min(it.d.z + it.d.h, o.d.z + o.d.h); if (z2 - z1 < .02) return; if (overlap(A, corners(o.o.x, o.o.y, o.w, o.dp, o.o.r || 0))) out.push(o); });
    return out;
  }

  // ───────── Hinweislinien und Fußabdruck ─────────
  function clearAids(S) { (S.aids || []).forEach(m => { S.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); S.aids = []; }
  function drawAids(S, it, x, y, r, z, guides, bad) {
    clearAids(S); const T = S.THREE;
    const fp = new T.Mesh(new T.PlaneGeometry(it.w, it.dp), new T.MeshBasicMaterial({ color: bad ? 0xef4444 : 0x22c55e, transparent: true, opacity: .32, depthWrite: false })); fp.rotation.order = 'YXZ'; fp.rotation.y = -rad(r); fp.rotation.x = -Math.PI / 2; fp.position.set(x, Math.max(.008, z + .008), y); S.scene.add(fp); S.aids.push(fp);
    const ol = new T.LineLoop(new T.BufferGeometry().setFromPoints(corners(x, y, it.w, it.dp, r).map(p => new T.Vector3(p[0], Math.max(.01, z + .01), p[1]))), new T.LineBasicMaterial({ color: bad ? 0xdc2626 : 0x16a34a })); S.scene.add(ol); S.aids.push(ol);
    guides.forEach(([a, b, c]) => { const ln = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(a[0], .02, a[1]), new T.Vector3(b[0], .02, b[1])]), new T.LineDashedMaterial({ color: c, dashSize: .25, gapSize: .12 })); ln.computeLineDistances(); S.scene.add(ln); S.aids.push(ln); });
  }

  // ───────── Zeiger: Hover, Klick, Ziehen ─────────
  function ray(S, e) { const T = S.THREE, cv = S.renderer.domElement, r = cv.getBoundingClientRect(), v = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), rc = new T.Raycaster(); rc.params.Line.threshold = .01; rc.setFromCamera(v, S.camera); return rc; }
  function pickAt(S, e) { const rc = ray(S, e), hits = rc.intersectObjects(S.paGroup ? [...S.groups.values(), S.paGroup] : [...S.groups.values()], true); for (const h of hits) { let o = h.object, vis = true; while (o) { if (!o.visible) vis = false; o = o.parent; } if (vis && h.object.userData.id && !h.object.userData.beam) return { id: h.object.userData.id, point: h.point }; } return null; }
  // Kabel anklicken (Tubes aus planner-3d-cab.js): liefert Kabel-ID und Abstand zur Kamera
  function pickCable(S, e) { if (!S.cabG) return null; const hits = ray(S, e).intersectObjects(S.cabG.children, false); for (const h of hits) if (h.object.visible && h.object.userData.cable) return { id: h.object.userData.cable, dist: h.point.distanceTo(S.camera.position) }; return null; }
  function floorAt(S, e, y) { const T = S.THREE, rc = ray(S, e), p = new T.Vector3(); return rc.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -(y || 0)), p) ? p : null; }
  function setHover(S, id) {
    if (S.hover === id) return; const paint = (gid, on) => { const g = S.groups.get(gid); if (!g || S.C.sel.has(gid)) return; g.traverse(m => { if (m.isMesh && m.material && m.material.emissive && !m.userData.beam) { const ud = m.material.userData || {}; m.material.emissive.setHex(on ? 0x38bdf8 : (ud.eh || 0)); m.material.emissiveIntensity = on ? .18 : (ud.ei || 0); } }); };
    if (S.hover) paint(S.hover, false); S.hover = id; if (id) paint(id, true); S.need = 2;
    S.renderer.domElement.style.cursor = id ? (S.tool === 'measure' ? 'crosshair' : 'grab') : (S.tool === 'measure' ? 'crosshair' : '');
  }

  function startDrag(S, e, hit) {
    const ids = [...S.C.sel].filter(id => { const it = S.items.get(id); return movable(S, it); }); if (!ids.length) return false;
    const prim = S.items.get(hit.id) && ids.includes(hit.id) ? hit.id : ids[0], it = S.items.get(prim), base = it.d.z;
    const p = floorAt(S, e, base); if (!p) return false;
    S.drag = { ids, prim, it, off: [it.o.x - p.x, it.o.y - p.z], base, start: [e.clientX, e.clientY], moved: false, r0: it.o.r || 0, pid: e.pointerId, orig: new Map(ids.map(id => { const g = S.groups.get(id); return [id, { x: g.position.x, y: g.position.y, z: g.position.z, ox: S.items.get(id).o.x, oy: S.items.get(id).o.y }]; })), r: it.o.r || 0 };
    // Kinder (an Traversen gehängte Lampen) wandern beim Ziehen mit
    S.drag.kids = []; S.items.forEach(c => { if (c.o.on && ids.includes(c.o.on) && !ids.includes(c.o.id)) { const g = S.groups.get(c.o.id); if (g) S.drag.kids.push({ g, par: c.o.on, x: g.position.x, z: g.position.z }); } });
    S.controls.enabled = false; return true;
  }
  function moveDrag(S, e) {
    const D = S.drag; if (!D.moved && Math.hypot(e.clientX - D.start[0], e.clientY - D.start[1]) < 4) return; if (!D.moved) { D.moved = true; S.renderer.domElement.style.cursor = 'grabbing'; (S.selBoxes || []).forEach(h => { h.visible = false; }); }
    const p = floorAt(S, e, D.base); if (!p) return; const skip = new Set(D.ids);
    const sn = snap(S, D.it, p.x + D.off[0], p.z + D.off[1], D.r, e.altKey && !D.copy, skip), dx = sn.x - D.it.o.x, dy = sn.y - D.it.o.y;
    if (D.why !== sn.why || Math.abs(sn.x - (D.lx || 0)) + Math.abs(sn.y - (D.ly || 0)) > .001) { if (sn.why && sn.why !== D.why && sn.why !== 'frei' && !/^Raster/.test(sn.why)) PL3D.sfx('tick'); }
    D.lx = sn.x; D.ly = sn.y; D.why = sn.why; D.sn = sn; D.dx = dx; D.dy = dy;
    D.ids.forEach(id => { const g = S.groups.get(id), o = D.orig.get(id); g.position.x = o.x + dx; g.position.z = o.z + dy; { const it2 = S.items.get(id), lv = it2 ? PL3D.levelAt(S, it2, o.ox + dx, o.oy + dy) : null; g.position.y = (lv != null ? lv : o.y) + .05; } if (id === D.prim) g.rotation.y = -rad(sn.r); }); S.need = 2;
    D.kids.forEach(k => { const o = D.orig.get(k.par); if (o) { k.g.position.x = k.x + dx; k.g.position.z = k.z + dy; } });
    const col = collisions(S, D.it, sn.x, sn.y, sn.r, skip); D.col = col;
    drawAids(S, D.it, sn.x, sn.y, sn.r, D.it.d.hung ? 0 : D.base, sn.guides, col.length > 0);
    const nm = col[0] ? (col[0].o.label || col[0].l.name) : '';
    PL3D.hint((sn.why ? sn.why.charAt(0).toUpperCase() + sn.why.slice(1) : 'Verschieben') + (col.length ? ` · überschneidet ${nm}${col.length > 1 ? ' und ' + (col.length - 1) + ' weitere' : ''}` : '') + ' · Alt: frei · Q/E dreht');
  }
  function endDrag(S) {
    const D = S.drag; S.drag = null; S.controls.enabled = true; clearAids(S); PL3D.hint(''); S.renderer.domElement.style.cursor = '';
    if (!D || !D.moved) return false;
    const sn = D.sn; if (!sn) return true;
    if (D.col && D.col.length) PL3D.sfx('err'); else PL3D.sfx('drop');
    S.plop = { ids: D.ids.slice(), t: 0 }; PL3D.quest('move');
    S.C.edit(() => { const r2 = v => Math.round(v * 1000) / 1000; D.ids.forEach(id => { const o = S.C.objById(id); if (!o) return; o.x = r2(D.orig.get(id).ox + D.dx); o.y = r2(D.orig.get(id).oy + D.dy); if (id === D.prim && sn.r !== D.r0) o.r = sn.r; }); D.ids.forEach(id => { const o = S.C.objById(id); if (o) S.C.after(o); }); });
    return true;
  }
  function cancelDrag(S) { const D = S.drag; if (!D) return; D.moved = false; D.ids.forEach(id => { const g = S.groups.get(id), o = D.orig.get(id); if (g) g.position.set(o.x, o.y, o.z); }); D.kids.forEach(c => { c.g.position.x = c.x; c.g.position.z = c.z; }); endDrag(S); S.need = 3; }
  // Q/E während des Ziehens oder mit Auswahl: 15° drehen
  function rotSel(S, deg) { if (S.drag && S.drag.moved) { S.drag.r = ((S.drag.r + deg) % 360 + 540) % 360 - 180; if (S.drag.sn) S.drag.sn.r = S.drag.r; S.need = 2; const g = S.groups.get(S.drag.prim); if (g) g.rotation.y = -rad(S.drag.r); PL3D.sfx('tick'); return; } if (S.C.sel.size) { S.plop = { ids: [...S.C.sel], t: 0 }; S.C.rotate(deg); PL3D.sfx('tick'); } }
  function nudge(S, dx, dz) {
    // Pfeile relativ zur Kamera: hoch = vom Betrachter weg
    const T = S.THREE, f = S.controls.target.clone().sub(S.camera.position); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize(); const rr = new T.Vector3(-f.z, 0, f.x);
    const ax = Math.abs(f.x) > Math.abs(f.z) ? new T.Vector3(Math.sign(f.x), 0, 0) : new T.Vector3(0, 0, Math.sign(f.z)), ar = Math.abs(rr.x) > Math.abs(rr.z) ? new T.Vector3(Math.sign(rr.x), 0, 0) : new T.Vector3(0, 0, Math.sign(rr.z));
    const v = ar.multiplyScalar(dx).add(ax.multiplyScalar(dz));
    pending(S, 'xy', P => { P.dx += v.x; P.dy += v.z; });
  }
  // Höhe und Schieben: erst live an den 3D-Gruppen zeigen, nach der letzten Eingabe einmal in den Plan schreiben (ein Schritt in der Historie)
  function pending(S, kind, fn) {
    const P = S.pend || (S.pend = { dz: 0, dx: 0, dy: 0 }); fn(P);
    S.C.sel.forEach(id => { const g = S.groups.get(id), it = S.items.get(id); if (!g || !it) return; if (P.base == null) P.base = new Map(); if (!P.base.has(id)) P.base.set(id, [g.position.x, g.position.y, g.position.z]); const b = P.base.get(id); g.position.set(b[0] + P.dx, Math.max(0, b[1] + P.dz), b[2] + P.dy); });
    S.need = 2; clearTimeout(S.pendT); S.pendT = setTimeout(() => flush(S), 350);
  }
  function flush(S) {
    const P = S.pend; if (!P) return; S.pend = null; clearTimeout(S.pendT); if (!P.dz && !P.dx && !P.dy) return; const r3 = v => Math.round(v * 1000) / 1000;
    S.C.edit(() => S.C.sel.forEach(id => { const o = S.C.objById(id), it = S.items.get(id); if (!o || !it || !movable(S, it)) return;
      if (P.dx || P.dy) { o.x = r3(o.x + P.dx); o.y = r3(o.y + P.dy); }
      if (P.dz && !o.on && it.d.kind !== 'open') { const keep0 = it.d.kind === 'truss' || (it.d.kind === 'dev' && PL3D.lib.dims && it.d.z > 0); o.z = Math.max(0, r3((o.z != null ? o.z : it.d.z || 0) + P.dz)); if (!o.z && !keep0) delete o.z; }
      S.C.after(o); }));
  }
  function lift(S, dz) {
    const ids = [...S.C.sel].filter(id => { const it = S.items.get(id); return it && movable(S, it) && !it.o.on && it.d.kind !== 'open'; }); if (!ids.length) return;
    pending(S, 'z', P => { P.dz += dz; }); const it = S.items.get(ids[0]); PL3D.hint('Höhe ' + Math.max(0, (it.o.z != null ? it.o.z : it.d.z || 0) + S.pend.dz).toFixed(2).replace('.', ',') + ' m'); clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1500);
  }
  function frameSel(S) {
    const T = S.THREE, b = new T.Box3(); S.C.sel.forEach(id => { const g = S.groups.get(id); if (g) b.expandByObject(g); }); if (b.isEmpty()) return false;
    const c = b.getCenter(new T.Vector3()), r = Math.max(2, b.getSize(new T.Vector3()).length()), dir = S.camera.position.clone().sub(S.controls.target).normalize(); PL3D.nav.flyTo(S, c.clone().addScaledVector(dir, r * 1.6), c); return true;
  }

  // ───────── Maßband ─────────
  function measureClick(S, e) {
    const T = S.THREE, h = pickAt(S, e), p = h ? h.point.clone() : floorAt(S, e, 0); if (!p) return;
    const M = S.meas || (S.meas = { list: [], cur: null }); S.need = 3;
    const dot = new T.Mesh(new T.SphereGeometry(.04, 12, 8), new T.MeshBasicMaterial({ color: 0xf59e0b, depthTest: false })); dot.position.copy(p); dot.renderOrder = 5; S.scene.add(dot);
    if (!M.cur) { M.cur = { a: p, objs: [dot] }; PL3D.sfx('tick'); PL3D.hint('Maßband · zweiten Punkt anklicken'); return; }
    const a = M.cur.a, ln = new T.Line(new T.BufferGeometry().setFromPoints([a, p]), new T.LineBasicMaterial({ color: 0xf59e0b, depthTest: false })); ln.renderOrder = 5; S.scene.add(ln);
    const el = document.createElement('span'); el.className = 'pl3-meas'; const d = a.distanceTo(p), dh = Math.abs(p.y - a.y), f = v => v.toFixed(2).replace('.', ',');
    el.innerHTML = `<b>${f(d)} m</b>${dh > .05 ? `<small>Höhe ${f(dh)} · Boden ${f(Math.hypot(p.x - a.x, p.z - a.z))}</small>` : ''}`; S.labelEl.appendChild(el);
    M.list.push({ objs: M.cur.objs.concat([dot, ln]), el, mid: a.clone().lerp(p, .5) }); M.cur = null; PL3D.sfx('ok'); PL3D.hint('Maßband · nächster Punkt oder Esc');
  }
  function clearMeasure(S) { const M = S.meas; if (!M) return; M.list.concat(M.cur ? [M.cur] : []).forEach(m => { m.objs.forEach(o => { S.scene.remove(o); o.geometry.dispose(); o.material.dispose(); }); m.el && m.el.remove(); }); S.meas = null; }
  function stepMeasure(S) { const M = S.meas; if (!M) return; const r = S.wrap.getBoundingClientRect(); M.list.forEach(m => { const v = m.mid.clone().project(S.camera); m.el.style.display = v.z < 1 ? '' : 'none'; m.el.style.transform = `translate(${((v.x + 1) / 2) * r.width}px, ${((1 - v.y) / 2) * r.height}px) translate(-50%, -50%)`; }); }

  // ───────── Plan-Check: Checkliste statt Punkte ─────────
  function runCheck(S) {
    const res = [], all = [...S.items.values()], fx = all.filter(it => it.d.fx);
    res.push({ k: 'h', t: 'Objekte ohne Höhe', d: 'Höhe in der Bibliothek fehlt, gezeigt werden 30 cm', ids: S.guess.slice() });
    res.push({ k: 'f', t: 'Lampen ohne Befestigung', d: 'stehen am Boden, nicht an Traverse oder Stativ', ids: fx.filter(it => !it.d.hung && !it.d.onStand && !it.on3 && (it.d.z || 0) < .3 && it.d.kind === 'box' && !/^(par|blinder|bar|strobe|panel)$/.test(it.d.fx)).map(it => it.o.id) });
    const solid = all.filter(it => !isGround(it) && it.d.kind !== 'seats'), ov = new Set();
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) { const a = solid[i], b = solid[j]; if (a.d.kind === 'furn' && b.d.kind === 'furn' && (a.o.lib === 'chair' || b.o.lib === 'chair')) continue; if (Math.hypot(a.o.x - b.o.x, a.o.y - b.o.y) > (Math.max(a.w, a.dp) + Math.max(b.w, b.dp)) / 2) continue; const z1 = Math.max(a.d.z, b.d.z), z2 = Math.min(a.d.z + a.d.h, b.d.z + b.d.h); if (z2 - z1 < .02) continue; if (overlap(corners(a.o.x, a.o.y, a.w - .01, a.dp - .01, a.o.r || 0), corners(b.o.x, b.o.y, b.w - .01, b.dp - .01, b.o.r || 0))) { ov.add(a.o.id); ov.add(b.o.id); } }
    res.push({ k: 'o', t: 'Überschneidungen', d: 'Objekte stehen ineinander', ids: [...ov] });
    const blocked = new Set(); all.filter(it => it.d.kind === 'open' && /door/.test(PL3D.lib.OPEN[it.o.lib].k + (PL3D.lib.OPEN[it.o.lib].k === 'double' ? 'door' : ''))).forEach(dr => {
      const sz = dr.o.fy ? 1 : -1, lw = PL3D.lib.OPEN[dr.o.lib].k === 'double' ? dr.w / 2 : dr.w, c = Math.cos(rad(dr.o.r || 0)), s = Math.sin(rad(dr.o.r || 0)), cx = dr.o.x - s * sz * (lw / 2 + .12), cy = dr.o.y + c * sz * (lw / 2 + .12), Z = corners(cx, cy, dr.w - .05, lw, dr.o.r || 0);
      solid.forEach(o => { if (o.d.z > 2) return; if (overlap(Z, corners(o.o.x, o.o.y, o.w, o.dp, o.o.r || 0))) { blocked.add(dr.o.id); blocked.add(o.o.id); } });
    });
    res.push({ k: 'd', t: 'Türaufschlag zugestellt', d: 'im Schwenkbereich einer Tür steht etwas', ids: [...blocked] });
    S.check = res; renderCheck(S);
  }
  function renderCheck(S) {
    const slot = S.bar && S.bar.querySelector('[data-slot="check"]'); if (!slot || !S.check) return;
    const bad = S.check.filter(c => c.ids.length), n = S.check.length, ok = n - bad.length, pct = ok / n, R = 7, L = 2 * Math.PI * R;
    slot.innerHTML = `<button type="button" data-b="check" class="${bad.length ? '' : 'ok'}" title="Plan-Check"><svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="${R}" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="2.6"/><circle cx="10" cy="10" r="${R}" fill="none" stroke="${bad.length ? '#f59e0b' : '#22c55e'}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${(L * pct).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 10 10)"/></svg><span>${bad.length ? bad.length + ' Hinweis' + (bad.length > 1 ? 'e' : '') : 'Plan ok'}</span></button>`;
    if (S.checkPrev != null && S.checkPrev > 0 && !bad.length) PL3D.sfx('ok'); S.checkPrev = bad.length;
  }
  function checkMenu(S, btn) {
    const q = qGet(), qn = QUESTS.filter(x => q[x[0]]).length, qs = !q.off && qn < QUESTS.length ? `<div class="pl3-mh">Erste Schritte ${qn}/${QUESTS.length}</div>` + QUESTS.map(x => `<button type="button" class="pl3-chk ${q[x[0]] ? 'good' : 'bad'}" data-v="q:${x[0]}"><i>${q[x[0]] ? '✓' : '·'}</i><span><b>${x[1]}</b><small>${x[2]}</small></span></button>`).join('') + '<button type="button" data-v="q:off"><small>Erste Schritte ausblenden</small></button>' : '';
    PL3D.nav.menu(S, btn, qs + `<div class="pl3-mh">Plan-Check</div>` + S.check.map(c => `<button type="button" data-v="${c.k}" class="pl3-chk ${c.ids.length ? 'bad' : 'good'}"><i>${c.ids.length ? c.ids.length : '✓'}</i><span><b>${c.t}</b><small>${c.ids.length ? c.d + ' · Klick wählt aus' : 'alles in Ordnung'}</small></span></button>`).join(''),
      v => { if (v === 'q:off') { const q2 = qGet(); q2.off = 1; try { localStorage.setItem('pl3d_q', JSON.stringify(q2)); } catch (e) {} return; } if (v.startsWith('q:')) return; const c = S.check.find(x => x.k === v); if (!c || !c.ids.length) return; S.C.onPick(c.ids, false); frameSel(S); });
  }


  // ───────── Höhe des Objekts (eigene Höhe o.hz) und Neigen/Kippen (o.tilt, o.roll) ─────────
  const HZ_OK = it => it && !it.o.on && !it.d.hung && (!PL3D.lib.OPEN[it.o.lib] || PL3D.lib.OPEN[it.o.lib].k === 'win') && ['wall', 'open', 'area', 'box', 'dev', 'xm', 'stand', 'tower'].includes(it.d.kind) && !(it.d.kind === 'area' && it.l.layer === 'gelaende');
  const fmtM = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',') + ' m';
  function setHz(S, val, delta) {
    const ids = [...S.C.sel].filter(id => HZ_OK(S.items.get(id))); if (!ids.length) return;
    let shown = null;
    S.C.edit(() => ids.forEach(id => { const o = S.C.objById(id), it = S.items.get(id); if (!o || !it) return; if (val === null) { delete o.hz; return; } const nv = Math.max(.01, Math.min(30, Math.round(((val != null ? val : it.d.h + delta)) * 100) / 100)); o.hz = nv; if (shown == null) shown = nv; }));
    PL3D.sfx && PL3D.sfx('tick'); PL3D.hint(val === null ? 'Höhe: Standard' : 'Höhe ' + fmtM(shown)); clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1400);
  }
  const TILT_OK = it => it && !['wall', 'open', 'area', 'truss', 'seats', 'stairs', 'tent'].includes(it.d.kind);
  function tiltSel(S, axis, deg, abs) {
    const ids = [...S.C.sel].filter(id => TILT_OK(S.items.get(id))); if (!ids.length) { PL3D.toast && PL3D.toast('Neigen geht bei Geräten, Lampen und Möbeln'); return; }
    const norm = v => { v = ((v % 360) + 540) % 360 - 180; return Math.round(v * 10) / 10; };
    S.C.edit(() => ids.forEach(id => { const o = S.C.objById(id); if (!o) return; const k = axis === 'x' ? 'tilt' : 'roll', nv = norm(abs ? deg : (+o[k] || 0) + deg); if (nv) o[k] = nv; else delete o[k]; }));
    PL3D.sfx && PL3D.sfx('tick'); const o = S.C.objById(ids[0]); PL3D.hint(`Neigen ${(+o.tilt || 0)}° · Kippen ${(+o.roll || 0)}°`); clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1400);
  }
  function tiltMenu(S, btn) {
    const o = S.C.objById([...S.C.sel][0]) || {}, row = (k, t, v) => `<div class="pl3-range"><b>${t}</b><small id="pl3-${k}v">${v}°</small><input type="range" name="${k}" min="-90" max="90" step="5" value="${v}"></div>`;
    PL3D.nav.menu(S, btn, row('tilt', 'Neigen (vor/zurück)', +o.tilt || 0) + row('roll', 'Kippen (seitlich)', +o.roll || 0) +
      `<div class="pl3-seg" style="margin:6px 10px 8px">${[-45, -30, -15, 0, 15, 30, 45].map(v => `<button type="button" data-v="t:${v}" data-keep="1">${v > 0 ? '+' : ''}${v}°</button>`).join('')}</div><button type="button" data-v="reset"><b>Gerade stellen</b><small>Neigen und Kippen auf 0°</small></button>`,
      (k, el, ev) => {
        if (k === 'reset') { S.C.edit(() => S.C.sel.forEach(id => { const q = S.C.objById(id); if (q) { delete q.tilt; delete q.roll; } })); return; }
        if (k && k.startsWith && k.startsWith('t:')) { tiltSel(S, 'x', +k.slice(2), true); const r = S.menu && S.menu.querySelector('[name="tilt"]'); if (r) { r.value = k.slice(2); S.menu.querySelector('#pl3-tiltv').textContent = k.slice(2) + '°'; } return; }
        if (k === 'tilt' || k === 'roll') { const v = +el.value, lab = S.menu.querySelector('#pl3-' + k + 'v'); if (lab) lab.textContent = v + '°';
          // beim Ziehen nur die Ansicht drehen, beim Loslassen speichern
          if (ev.type === 'input') { S.C.sel.forEach(id => { const g = S.groups.get(id), it = S.items.get(id); if (!g || !TILT_OK(it)) return; let pv = g.children.find(c => c.isGroup && c.userData.tiltPv); if (!pv) { pv = new S.THREE.Group(); const y0 = (it.d.hung || (it.d.kind === 'box' && it.d.fx && it.d.z >= 2.5)) ? it.d.h : 0; pv.position.y = y0; [...g.children].forEach(c => { c.position.y -= y0; pv.add(c); }); pv.userData.tiltPv = 1; g.add(pv); } if (pv) { pv.rotation[k === 'tilt' ? 'x' : 'z'] = (k === 'tilt' ? 1 : -1) * v * Math.PI / 180; S.need = 2; } }); }
          else tiltSel(S, k === 'tilt' ? 'x' : 'z', v, true); }
      });
    if (S.menu) { const br = btn.getBoundingClientRect(), wr = S.wrap.getBoundingClientRect(); S.menu.style.top = Math.max(8, br.top - wr.top - S.menu.offsetHeight - 8) + 'px'; }
  }

  // ───────── Auswahl-Leiste (wie bei Planner 5D): die häufigsten Aktionen direkt in der 3D-Fläche, auch wenn die Bedienfelder aus sind ─────────
  function selBar(S) {
    let el = S.selEl; const ids = [...S.C.sel].filter(id => S.items.has(id));
    if (!ids.length || S.walk) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('div'); el.className = 'pl3-selbar'; S.wrap.appendChild(el); S.selEl = el;
      ['pointerdown', 'wheel', 'dblclick', 'keydown'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
      el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
        if (a === 'rl') rotSel(S, -15); else if (a === 'rr') rotSel(S, 15); else if (a === 'r90') rotSel(S, 90); else if (a === 'fx') S.C.flip('fx'); else if (a === 'fy') S.C.flip('fy'); else if (a === 'dup') { S.C.dup(); PL3D.sfx('drop'); } else if (a === 'del') { S.C.del(); PL3D.sfx('drop'); } else if (a === 'up') lift(S, .1); else if (a === 'dn') lift(S, -.1); else if (a === 'look') frameSel(S); else if (a === 'hide') hideSel(S); else if (a === 'hu') setHz(S, undefined, .1); else if (a === 'hd') setHz(S, undefined, -.1); else if (a.startsWith('h:')) setHz(S, a === 'h:' ? null : +a.slice(2)); else if (a === 'tilt') tiltMenu(S, b); });
      // Mausrad über den Feldern: 10 cm je Raste, mit Umschalt 1 cm
      el.addEventListener('wheel', e => { const t = e.target.closest('input'); if (!t) return; e.preventDefault(); const st = (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? .01 : .1); if (t.dataset.z != null) lift(S, st); else if (t.dataset.hz != null) setHz(S, undefined, st); }, { passive: false });
      el.addEventListener('change', e => { if (e.target.dataset.hz != null) { const v = parseFloat(String(e.target.value).replace(',', '.')); if (!isNaN(v) && v > 0) setHz(S, v); return; } });
      el.addEventListener('change', e => { if (e.target.dataset.z == null) return; const v = parseFloat(String(e.target.value).replace(',', '.')); if (isNaN(v)) return; S.C.edit(() => S.C.sel.forEach(id => { const o = S.C.objById(id), it = S.items.get(id); if (!o || !it || o.on || it.d.kind === 'wall' || it.d.kind === 'open') return; o.z = Math.max(0, v); if (!o.z) delete o.z; if (it.l.tw) S.C.after(o); })); });
    }
    const it = S.items.get(ids[0]), one = ids.length === 1, wallItem = one && PL3D.lib.OPEN[it.o.lib], fixed = one && (it.o.on || it.d.hung), z = it.o.z || 0;
    const name = one ? (it.o.label || it.l.name || it.o.lib) : ids.length + ' Objekte';
    el.innerHTML = `<b title="${name.replace(/"/g, '&quot;')}">${name}</b>` +
      (one && !wallItem && !fixed && it.d.kind !== 'wall' ? `<span class="pl3-z"><button type="button" data-a="dn" title="10 cm tiefer (Bild ↓)">−</button><input data-z inputmode="decimal" value="${z.toFixed(2).replace('.', ',')}" title="Höhe über Boden in m"><button type="button" data-a="up" title="10 cm höher (Bild ↑)">+</button></span>` : fixed ? '<small>hängt an der Traverse</small>' : '') +
      (one && HZ_OK(it) ? `<span class="pl3-z" title="Höhe des Objekts (Taste + / −, Mausrad über dem Feld, oder Griff ⇕ am Objekt ziehen)"><small>H</small><button type="button" data-a="hd" title="10 cm niedriger (−)">−</button><input data-hz inputmode="decimal" value="${(Math.round(it.d.h * 100) / 100).toFixed(2).replace('.', ',')}"><button type="button" data-a="hu" title="10 cm höher (+)">+</button></span>` +
        (it.d.kind === 'wall' ? `<span class="pl3-chips">${[['2.5', '2,5'], ['3', '3'], ['4', '4'], ['6', '6'], ['', 'Halle']].map(([v, t]) => `<button type="button" data-a="h:${v}" title="Wandhöhe ${t}${v ? ' m' : ''}">${t}</button>`).join('')}</span>` : it.d.kind === 'area' && it.l.layer === 'buehne' ? `<span class="pl3-chips">${[.2, .4, .6, .8, 1].map(v => `<button type="button" data-a="h:${v}" title="Podesthöhe ${v * 100} cm">${v * 100}</button>`).join('')}</span>` : '') : '') +
      (TILT_OK(it) ? `<button type="button" data-a="tilt" title="Neigen und Kippen (Umschalt+Q / Umschalt+E)">${(+it.o.tilt || +it.o.roll) ? '∠ ' + (+it.o.tilt || 0) + '°' : '∠'}</button>` : '') +
      `<button type="button" data-a="rl" title="15° links (Q)">⟲</button><button type="button" data-a="rr" title="15° rechts (E)">⟳</button><button type="button" data-a="r90" title="90° drehen (R)">90°</button>` +
      (wallItem ? '<button type="button" data-a="fx" title="Anschlag links/rechts (X)">⇆</button><button type="button" data-a="fy" title="Aufschlag innen/außen (Y)">⇅</button>' : '') +
      `<button type="button" data-a="look" title="Heranfahren (F)">◎</button><button type="button" data-a="hide" title="Ausblenden (O)">Ausblenden</button><button type="button" data-a="dup" title="Duplizieren (Strg+D)">Duplizieren</button><button type="button" data-a="del" class="del" title="Löschen (Entf)">Löschen</button>`;
    el.hidden = false;
  }

  // ───────── Erste Schritte: fünf kleine Aufgaben, die die 3D-Ansicht spielerisch erklären (pro Gerät gemerkt) ─────────
  const QUESTS = [['view', 'Ansicht drehen', 'Würfel oben rechts anklicken oder mit der Maus ziehen'], ['move', 'Objekt verschieben', 'Objekt anklicken und ziehen, es rastet ein'], ['walls', 'Wände umschalten', 'Taste U oder Menü „Wände“'], ['walk', 'Rundgang machen', 'Taste G, dann W A S D'], ['export', 'Bild oder Modell exportieren', 'Menü „Export“']];
  const qGet = () => { try { return JSON.parse(localStorage.getItem('pl3d_q') || '{}'); } catch (e) { return {}; } };
  PL3D.quest = k => { const q = qGet(); if (q[k] || q.off) return; q[k] = 1; try { localStorage.setItem('pl3d_q', JSON.stringify(q)); } catch (e) {} const n = QUESTS.filter(x => q[x[0]]).length; PL3D.sfx('ok'); PL3D.toast(n === QUESTS.length ? 'Erste Schritte geschafft – du kennst jetzt alles Wichtige in 3D' : `Erste Schritte ${n}/${QUESTS.length}: ${QUESTS.find(x => x[0] === k)[1]} ✓`, 'success'); const S = PL3D.S(); if (S) renderCheck(S); };
  // ───────── Einzelne Objekte in 3D ausblenden: dauerhaft im Plan gespeichert (o.h3), im 2D-Eigenschaften-Feld wieder einblendbar ─────────
  const hidGet = () => { try { return new Set(JSON.parse(localStorage.getItem('pl3d_hide') || '[]')); } catch (e) { return new Set(); } };
  function hidApply(S) {
    S.hidden = new Set(S.C.data.objects.filter(o => o.h3).map(o => o.id));
    let n = 0; S.groups.forEach((g, id) => { const off = S.hidden.has(id); g.visible = !off; if (off) n++; });
    S.hiddenN = n;
    if (!S.hideEl && n) { const el = document.createElement('div'); el.className = 'pl3-hidchip'; el.innerHTML = '<span></span><button type="button">Alle einblenden</button>'; el.querySelector('button').addEventListener('click', () => showAll(S)); ['pointerdown', 'wheel', 'dblclick'].forEach(ev => el.addEventListener(ev, e2 => e2.stopPropagation())); S.wrap.appendChild(el); S.hideEl = el; }
    if (S.hideEl) { S.hideEl.hidden = !n; S.hideEl.firstChild.textContent = n + (n === 1 ? ' Objekt ausgeblendet' : ' Objekte ausgeblendet'); }
    S.need = true;
  }
  function hidSave(S) { try { const live = new Set(S.C.data.objects.map(o => o.id)); localStorage.setItem('pl3d_hide', JSON.stringify([...S.hidden].filter(id => live.has(id)).slice(0, 2000))); } catch (e) {} }
  function hideSel(S) {
    const ids = [...S.C.sel].filter(id => S.items.has(id)); if (!ids.length) { PL3D.toast && PL3D.toast('Erst ein Objekt wählen'); return; }
    S.C.edit(() => ids.forEach(id => { const o = S.C.objById(id); if (o) o.h3 = 1; })); S.C.onPick([], false); hidApply(S); PL3D.sfx && PL3D.sfx('drop');
    PL3D.toast && PL3D.toast(ids.length + (ids.length === 1 ? ' Objekt' : ' Objekte') + ' ausgeblendet (Umschalt+O: alle wieder an, oder im 2D-Plan im Eigenschaften-Feld)');
  }
  function showAll(S) { if (!S.hidden || !S.hidden.size) return; S.C.edit(() => S.C.data.objects.forEach(o => { delete o.h3; })); hidApply(S); PL3D.sfx && PL3D.sfx('ok'); }
  PL3D.hide = { sel: hideSel, all: showAll };
  PL3D.use({
    build(S) { hidApply(S); },
    key(S, e) { if (S.walk || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'o') return false; e.shiftKey ? showAll(S) : hideSel(S); return true; },
    close(S) { if (S.hideEl) { S.hideEl.remove(); S.hideEl = null; } }
  });
  // ───────── Höhen-Griff ⇕: am gewählten Objekt nach oben/unten ziehen. Wände und Podeste: Höhe, andere Objekte: Höhe über Boden. Umschalt wechselt, Alt = 1 cm statt 5 cm ─────────
  function gripTop(S, id) { const g = S.groups.get(id); if (!g) return null; const T = S.THREE, b = new T.Box3(); g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh || m.userData.beam || !m.geometry) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }); if (b.isEmpty()) return null; return new T.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2); }
  // Breiten-Griffe (◀ ▶) für Türen, Fenster und Tore: am Objekt links/rechts ziehen
  function wgPlace(S, it) {
    const G = S.wgEls || []; const ok = it && it.d.kind === 'open' && !S.walk && S.tool !== 'measure' && !(S.drag && S.drag.moved) && S.groups.get(it.o.id);
    if (!ok) { if (!S.wg) G.forEach(e => { e.hidden = true; }); return; }
    const g = S.groups.get(it.o.id), th = g.rotation.y, ax = [Math.cos(th), -Math.sin(th)], O = PL3D.lib.OPEN[it.o.lib] || { sill: 0, top: 2.1 }, w = S.wg && S.wg.id === it.o.id ? S.wg.w : it.w;
    const y = g.position.y + (S.wg ? 0 : 0) + O.sill + Math.min((O.top - O.sill) / 2, 1), r = S.renderer.domElement.getBoundingClientRect(), wr = S.wrap.getBoundingClientRect(), T = S.THREE;
    G.forEach(el => { const sd = +el.dataset.side, v = new T.Vector3(g.position.x + ax[0] * sd * w / 2, y, g.position.z + ax[1] * sd * w / 2); v.project(S.camera); if (v.z > 1 || v.z < -1) { el.hidden = true; return; } el.style.left = (r.left - wr.left + (v.x * .5 + .5) * r.width) + 'px'; el.style.top = (r.top - wr.top + (-v.y * .5 + .5) * r.height) + 'px'; el.hidden = false; });
  }
  function wgStart(S, el, e) {
    e.preventDefault(); e.stopPropagation(); const id = [...S.C.sel][0], it = S.items.get(id), g = S.groups.get(id); if (!it || !g) return;
    const o0 = S.C.objById(id); S.wg = { id, it, g, sd: +el.dataset.side, w0: it.w, w: it.w, p0: g.position.clone(), th: g.rotation.y, live: it.d.kind === 'open' && o0 ? { w: o0.w, x: o0.x, y: o0.y } : null }; el.setPointerCapture(e.pointerId); S.controls.enabled = false;
    PL3D.hint('Breite ' + fmtM(it.w));
  }
  function wgMove(S, e) {
    const D = S.wg; if (!D) return; const T = S.THREE, rc = ray(S, e), th = D.th, ax = new T.Vector3(Math.cos(th), 0, -Math.sin(th)), n = new T.Vector3(Math.sin(th), 0, Math.cos(th)), hit = new T.Vector3();
    if (!rc.ray.intersectPlane(new T.Plane(n, -n.dot(D.p0)), hit)) return;
    const t = hit.clone().sub(D.p0).dot(ax), st = e.altKey || !S.C.snapOn() ? .01 : .05; let nw = D.sd > 0 ? t + D.w0 / 2 : D.w0 / 2 - t; nw = Math.max(.3, Math.min(12, Math.round(nw / st) * st)); if (nw === D.w) return; D.w = nw;
    const sh = D.sd * (nw - D.w0) / 2; D.sh = sh;
    if (D.live) { // Öffnung (Fenster/Tür): Wand-Aussparung wächst live mit, dafür wird die Szene gedrosselt neu aufgebaut
      const o = S.C.objById(D.id); if (o) { o.w = nw; o.x = D.live.x + Math.cos(th) * sh; o.y = D.live.y - Math.sin(th) * sh; const now = performance.now(); if (now - (S.wgT || 0) > 70) { S.wgT = now; S.wgKeep = D; PL3D.rebuild(); } else { clearTimeout(S.wgTT); S.wgTT = setTimeout(() => { if (S.wg === D) { S.wgT = performance.now(); S.wgKeep = D; PL3D.rebuild(); } }, 80); } }
    } else { D.g.scale.x = nw / D.w0; D.g.position.set(D.p0.x + ax.x * sh, D.p0.y, D.p0.z + ax.z * sh); } S.need = 2; PL3D.hint('Breite ' + fmtM(nw));
  }
  function wgEnd(S, e, el) {
    const D = S.wg; if (!D) return; S.wg = null; S.controls.enabled = true; try { el.releasePointerCapture(e.pointerId); } catch (er) { }
    clearTimeout(S.wgTT); S.wgKeep = null;
    if (D.live) { const o = S.C.objById(D.id); if (o) { o.w = D.live.w; o.x = D.live.x; o.y = D.live.y; } }
    if (D.w === D.w0) { if (D.live) PL3D.rebuild(); else D.g.scale.x = 1; PL3D.hint(''); return; }
    const th = D.th, r2 = v => Math.round(v * 1000) / 1000;
    S.C.edit(() => { const o = S.C.objById(D.id); if (!o) return; o.w = r2(D.w); o.x = r2((+o.x || 0) + Math.cos(th) * D.sh); o.y = r2((+o.y || 0) - Math.sin(th) * D.sh); });
    S.gripDirty = true; clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1200);
  }
  function gripPlace(S) {
    const el = S.gripEl; if (!el) return; const ids = [...S.C.sel], allW = ids.length > 1 && ids.every(i => { const x = S.items.get(i); return x && x.d.kind === 'wall' && HZ_OK(x); }), id = ids.length === 1 || allW ? ids[0] : null, it = id && S.items.get(id);
    wgPlace(S, it);
    const ok = it && !S.walk && !(S.drag && S.drag.moved) && S.tool !== 'measure' && (HZ_OK(it) || (movable(S, it) && !it.o.on && it.d.kind !== 'open'));
    if (!ok) { el.hidden = true; return; }
    if (!S.grip && (S.gripId !== id || S.gripDirty)) { S.gripId = id; S.gripDirty = false; S.gripPt = gripTop(S, id); }
    const p = S.gripPt; if (!p) { el.hidden = true; return; }
    const v = p.clone(); if (S.grip) v.y += S.grip.dy || 0; v.project(S.camera); if (v.z > 1 || v.z < -1) { el.hidden = true; return; }
    const r = S.renderer.domElement.getBoundingClientRect(), wr = S.wrap.getBoundingClientRect(); el.style.left = (r.left - wr.left + (v.x * .5 + .5) * r.width) + 'px'; el.style.top = (r.top - wr.top + (-v.y * .5 + .5) * r.height - 18) + 'px'; el.hidden = false;
  }
  PL3D.use({
    open(S) {
      const el = document.createElement('div'); el.className = 'pl3-hgrip'; el.textContent = '⇕'; el.hidden = true; el.title = 'Ziehen: Höhe ändern (Fenster: Oberkante; Umschalt: Höhe über Boden ↔ Objekthöhe, Alt: in 1-cm-Schritten)'; S.wrap.appendChild(el); S.gripEl = el;
      S.wgEls = [-1, 1].map(sd => { const w = document.createElement('div'); w.className = 'pl3-hgrip pl3-wgrip'; w.textContent = sd < 0 ? '◀' : '▶'; w.hidden = true; w.dataset.side = sd; w.title = 'Ziehen: Breite ändern (Alt: in 1-cm-Schritten)'; S.wrap.appendChild(w); w.addEventListener('pointerdown', ev => wgStart(S, w, ev)); w.addEventListener('pointermove', ev => wgMove(S, ev)); w.addEventListener('pointerup', ev => wgEnd(S, ev, w)); w.addEventListener('pointercancel', ev => wgEnd(S, ev, w)); ['wheel', 'dblclick', 'click'].forEach(k => w.addEventListener(k, e2 => e2.stopPropagation())); return w; });
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); const id = S.gripId, it = S.items.get(id), g = S.groups.get(id); if (!it || !g) return;
        let mode = HZ_OK(it) && (it.d.kind === 'wall' || it.d.kind === 'area' || it.d.kind === 'open') ? 'hz' : 'z'; if (e.shiftKey && it.d.kind !== 'open') mode = mode === 'hz' ? (movable(S, it) && it.d.kind !== 'wall' && !it.o.on ? 'z' : 'hz') : (HZ_OK(it) ? 'hz' : 'z');
        const T = S.THREE, cam = S.camera, p = S.gripPt || g.position, h = S.renderer.domElement.clientHeight || 600;
        const mpp = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom / h : 2 * cam.position.distanceTo(p) * Math.tan(cam.fov * Math.PI / 360) / h;
        const base = mode === 'hz' ? it.d.h : (it.o.z != null ? +it.o.z : it.d.z || 0), wall = S.walls.find(w => w.it === it);
        const others = mode === 'hz' && it.d.kind === 'wall' ? [...S.C.sel].filter(i => i !== id).map(i => { const x = S.items.get(i); return x && { wall: S.walls.find(w => w.it === x), h: x.d.h }; }).filter(x => x && x.wall) : []; S.grip = { id, it, g, mode, y0: e.clientY, mpp, base, val: base, gy: g.position.y, wall, dy: 0, others }; el.classList.toggle('alt', mode === 'z'); el.setPointerCapture(e.pointerId); S.controls.enabled = false;
        PL3D.hint((mode === 'hz' ? 'Höhe ' : 'über Boden ') + fmtM(base));
      });
      el.addEventListener('pointermove', e => {
        const G = S.grip; if (!G) return; const st = e.altKey || !S.C.snapOn() ? .01 : .05; let v = G.base + (G.y0 - e.clientY) * G.mpp; v = Math.round(v / st) * st; v = G.mode === 'hz' ? Math.max(.02, Math.min(30, v)) : Math.max(0, Math.min(30, v)); if (v === G.val) return; G.val = v;
        if (G.mode === 'hz') { const s = v / Math.max(.001, G.base); if (G.wall) G.wall.pre = s; else G.g.scale.y = s; (G.others || []).forEach(x => { x.wall.pre = v / Math.max(.001, x.h); }); G.dy = (G.gripTopY != null ? 0 : 0) + (s - 1) * ((S.gripPt ? S.gripPt.y : G.base) - G.gy); }
        else { G.g.position.y = G.gy + (v - G.base); G.dy = v - G.base; }
        S.need = 2; PL3D.hint((G.mode === 'hz' ? 'Höhe ' : 'über Boden ') + fmtM(v)); PL3D.sfx && PL3D.sfx('tick');
      });
      const end = e => {
        const G = S.grip; if (!G) return; S.grip = null; S.controls.enabled = true; el.classList.remove('alt'); try { el.releasePointerCapture(e.pointerId); } catch (er) {}
        S.gripDirty = true; if (G.val === G.base) { PL3D.hint(''); return; }
        if (G.mode === 'hz') setHz(S, G.val);
        else S.C.edit(() => { const o = S.C.objById(G.id); if (!o) return; o.z = Math.round(G.val * 100) / 100; if (!o.z) delete o.z; if (G.it.l.tw) S.C.after(o); });
        clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1200);
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      ['wheel', 'dblclick', 'click'].forEach(ev => el.addEventListener(ev, e2 => e2.stopPropagation()));
    },
    sel(S) { S.gripDirty = true; },
    build(S) { S.gripDirty = true; S.grip = null; if (S.wgKeep && S.wg === S.wgKeep) { const D = S.wg; D.g = S.groups.get(D.id) || D.g; D.it = S.items.get(D.id) || D.it; S.wgKeep = null; } else S.wg = null; if (S.controls) S.controls.enabled = !S.walk; },
    after(S) { gripPlace(S); },
    close(S) { if (S.gripEl) S.gripEl.remove(); (S.wgEls || []).forEach(e => e.remove()); }
  });

  PL3D.edit = { snap, collisions, runCheck };
  PL3D.use({
    open(S) {
      S.pickOwn = true; S.aids = []; const cv = S.renderer.domElement; let down = null, raf = 0;
      cv.addEventListener('pointerdown', e => {
        if (S.walk || e.button !== 0) return; down = { x: e.clientX, y: e.clientY, shift: e.shiftKey || e.ctrlKey || e.metaKey };
        if (S.tool === 'measure' || S.tool === 'person') return; const h = pickAt(S, e); down.hit = h; if (S.tool === 'cable') return;
        if (S.drag) { cancelDrag(S); return; } // zweiter Finger: Ziehen abbrechen, Kamera übernimmt
        // Ziehen nur, wenn das Objekt schon gewählt war; sonst wählt der Klick nur aus und die Kamera dreht wie gewohnt
        // Alt gedrückt halten: Kopie ziehen (Original bleibt liegen), wie in 2D
        if (h && e.altKey && !down.shift && S.C.sel.has(h.id) && S.C.dupHere) { const it0 = S.items.get(h.id); if (movable(S, it0)) { const ix = [...S.C.sel].indexOf(h.id); S.C.dupHere(); const h2 = { id: [...S.C.sel][ix] || h.id }; if (startDrag(S, e, h2)) { S.drag.copy = true; cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); } return; } }
        if (h && !down.shift && !S.C.sel.has(h.id) && !e.altKey && S.C.onPick) { const it0 = S.items.get(h.id); if (it0 && movable(S, it0)) S.C.onPick([h.id], false); } // ungewähltes Objekt: wählen und sofort ziehen, statt den Raum zu drehen
        if (h && !down.shift && S.C.sel.has(h.id)) { const it = S.items.get(h.id); if (movable(S, it) && startDrag(S, e, h)) { cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); } }
      }, true);
      cv.addEventListener('pointermove', e => {
        if (S.drag) { if (e.pointerId === S.drag.pid) moveDrag(S, e); return; }
        if (S.walk || e.buttons) return; if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const h = pickAt(S, e); setHover(S, h ? h.id : null); });
      });
      cv.addEventListener('pointerup', e => {
        if (S.walk) { if (S.drag) cancelDrag(S); return; } const D = S.drag; if (D) { const moved = endDrag(S); down = null; if (moved) return; }
        if (!down || e.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down = null; return; }
        if (S.tool === 'cable') { const ch = down.hit || pickAt(S, e); down = null; if (!ch || !(S.items.get(ch.id) || /^ac:/.test(ch.id))) return; if (!S.cabA) { S.cabA = ch.id; PL3D.hint('Startgerät gewählt · jetzt das Zielgerät anklicken'); return; } if (ch.id === S.cabA) return; const aId = S.cabA; S.cabA = null; PL3D.nav.setTool(S, 'select'); S.C.connect(aId, ch.id); return; }
        if (S.tool === 'person') { const fp = floorAt(S, e, 0); if (fp) { S.C.place('person', fp.x, fp.z); PL3D.sfx('drop'); } PL3D.nav.setTool(S, 'select'); down = null; return; }
        if (S.tool === 'measure') { measureClick(S, e); down = null; return; }
        const h = down.hit || pickAt(S, e);
        // Stempeln (wie in inZOI/Sims): ein Objekt gewählt, Umschalt+Klick auf freie Fläche setzt eine Kopie dorthin
        if (down.shift && !h && S.C.sel.size === 1) { const src = S.C.objById([...S.C.sel][0]), it = src && S.items.get(src.id), p = floorAt(S, e, 0); if (src && it && movable(S, it) && p) { const sn = snap(S, it, p.x, p.z, src.r || 0, e.altKey, new Set([src.id])), n = JSON.parse(JSON.stringify(src)); n.id = S.C.uid(); n.x = Math.round(sn.x * 1000) / 1000; n.y = Math.round(sn.y * 1000) / 1000; n.r = sn.r; delete n.grp; delete n.on; S.C.edit(() => { S.C.data.objects.push(n); S.C.after(n); }); S.C.onPick([n.id], false); S.plop = { ids: [n.id], t: 0 }; PL3D.sfx('drop'); PL3D.hint('Gestempelt · Umschalt+Klick setzt weitere Kopien'); clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1800); } down = null; return; }
        const ch = pickCable(S, e), useC = ch && (!h || ch.dist < h.point.distanceTo(S.camera.position) - .02), pid = useC ? ch.id : h ? h.id : null;
        if (down.shift) S.C.onPick(pid ? [pid] : [], true); else S.C.onPick(pid ? [pid] : [], false); down = null;
      });
      cv.addEventListener('pointerleave', () => setHover(S, null));
      ['pointercancel', 'lostpointercapture'].forEach(ev => cv.addEventListener(ev, e => { if (S.drag && e.pointerId === S.drag.pid) cancelDrag(S); }));
      cv.addEventListener('dblclick', e => { if (S.walk || S.tool === 'measure') return; const h = pickAt(S, e); if (h) { S.C.onPick([h.id], false); frameSel(S); } });
      // Alt + Mausrad: Höhe
      cv.addEventListener('wheel', e => { if (!e.altKey || !S.C.sel.size) return; e.preventDefault(); e.stopImmediatePropagation(); lift(S, e.deltaY < 0 ? .1 : -.1); }, { capture: true, passive: false });
      S.bar && S.bar.addEventListener('click', e => { const b = e.target.closest('[data-b="check"]'); if (b) { if (S.menuBtn === b) return PL3D.nav.closeMenu(S); checkMenu(S, b); } });
      PL3D.onTool = (S2, t) => { S2.cabA = null; if (t !== 'measure') clearMeasure(S2); };
      // Aus der Bibliothek direkt in die 3D-Fläche ziehen: landet dort, wo man loslässt
      S.wrap.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('text/plain')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
      S.wrap.addEventListener('drop', e => { const t = e.dataTransfer.getData('text/plain'); if (!t.startsWith('lib:')) return; e.preventDefault(); e.stopPropagation(); const p = floorAt(S, e, 0); if (!p) return; S.plop = null; S.C.place(t.slice(4), p.x, p.z); PL3D.sfx('drop'); const id = [...S.C.sel][0]; if (id) S.plop = { ids: [id], t: 0 }; });
      // Klick in der Bibliothek: neues Objekt in der Bildmitte auf dem Boden (nicht am fernen Blickziel)
      PL3D.dropPoint = () => { const r = S.wrap.getBoundingClientRect(), p = floorAt(S, { clientX: r.left + r.width / 2, clientY: r.top + r.height * .55 }, 0); return p && p.distanceTo(S.camera.position) < 80 ? p : S.controls.target; };
      runCheck(S);
    },
    sel(S) { selBar(S); },
    build(S) { S.hover = null; if (S.plop) S.plop.t = 0; clearTimeout(S.chkT); S.chkT = setTimeout(() => PL3D.S() === S && runCheck(S), 250); },
    tick(S, dt) {
      const P = S.plop; if (!P) return; P.t += dt; const k = Math.min(1, P.t / .22), sc = 1 + Math.sin(k * Math.PI) * .045 * (1 - k);
      P.ids.forEach(id => { const g = S.groups.get(id); if (g) { g.scale.set(sc, 1 + (Math.sin(k * Math.PI * 2) * -.03 * (1 - k)), sc); } }); if (k >= 1) { P.ids.forEach(id => { const g = S.groups.get(id); if (g) g.scale.set(1, 1, 1); }); S.plop = null; }
    },
    after(S) { stepMeasure(S); },
    key(S, e) {
      if (S.walk) return false; const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (k === 'escape') { if (S.drag) { cancelDrag(S); return true; } if (S.tool === 'person' || S.tool === 'cable') { PL3D.nav.setTool(S, 'select'); return true; } if (S.tool === 'measure') { if (S.meas && (S.meas.cur || S.meas.list.length)) clearMeasure(S); else PL3D.nav.setTool(S, 'select'); return true; } if (S.C.sel.size) { S.C.onPick([], false); return true; } return true; }
      if (mod && k === 'z') { e.shiftKey ? S.C.redo() : S.C.undo(); return true; }
      if (mod && k === 'y') { S.C.redo(); return true; }
      if (mod && k === 'd') { S.C.dup(); PL3D.sfx('drop'); return true; }
      if (mod && (k === 'c' || k === 'x') && S.C.sel.size) { if (S.C.copy && S.C.copy()) { if (k === 'x') S.C.cut ? (S.C.del(), PL3D.sfx('drop')) : 0; PL3D.hint(k === 'x' ? 'Ausgeschnitten' : 'Kopiert'); clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1100); } return true; }
      if (mod && k === 'v') { if (S.C.paste && S.C.paste()) PL3D.sfx('drop'); else { PL3D.hint('Nichts kopiert'); clearTimeout(S.hintT); S.hintT = setTimeout(() => PL3D.hint(''), 1100); } return true; }
      if (mod || e.altKey && !k.startsWith('arrow')) return false;
      if ((k === 'delete' || k === 'backspace') && S.C.sel.size) { S.C.del(); PL3D.sfx('drop'); return true; }
      if (k === 'r') { rotSel(S, e.shiftKey ? -90 : 90); return true; }
      if ((k === 'q' || k === 'e') && e.shiftKey && S.C.sel.size) { tiltSel(S, 'x', k === 'q' ? -15 : 15); return true; }
      if ((k === '+' || k === '-') && S.C.sel.size) { setHz(S, undefined, k === '+' ? .1 : -.1); return true; }
      if (k === 'q' || k === 'e') { rotSel(S, k === 'q' ? -15 : 15); return true; }
      if (k === 'x' || k === 'y') { S.C.flip(k === 'x' ? 'fx' : 'fy'); return true; }
      if (k === 'f' && S.C.sel.size) return frameSel(S);
      if ((k === 'pageup' || k === 'pagedown') && S.C.sel.size) { lift(S, (k === 'pageup' ? 1 : -1) * (e.shiftKey ? .01 : .1)); return true; }
      if (k.startsWith('arrow') && S.C.sel.size) { const st = e.altKey ? .01 : (S.C.step() || .1) * (e.shiftKey ? 10 : 1); nudge(S, k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, k === 'arrowup' ? st : k === 'arrowdown' ? -st : 0); return true; }
      return false;
    },
    close(S) { clearMeasure(S); clearAids(S); }
  });
})();
