// 3D-Ansicht: Navigation. ViewCube (Fusion-Stil), Schnellansichten, Perspektive/Parallel, Rundgang (Spielsteuerung),
// Wand-Modi wie in den Sims (oben, Schnitt, unten, durchsichtig), Schnitthöhe, Beschriftungen und die schwebende Leiste.
(function () {
  if (!window.PL3D) return;
  const $ = (r, q) => r.querySelector(q);
  const ICON = {
    select: '<path d="M5 3l13 8-6 1.5L9 19z"/>',
    measure: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    cable: '<path d="M4 18c3 0 3-6 6-6s3 6 6 6 3-8 4-8"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="10" r="1.6"/>',
    person: '<circle cx="12" cy="5" r="2.2"/><path d="M8 21v-7a4 4 0 018 0v7M12 11v10"/>',
    walk: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6l-3 7M12 13l3 7M8 10l4-2 4 2"/>',
    views: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    persp: '<path d="M4 6l16-2v16L4 18z"/><path d="M9 5.4v13.2M14 4.8v14.4"/>',
    ortho: '<rect x="4" y="4" width="16" height="16"/><path d="M9.3 4v16M14.7 4v16"/>',
    walls: '<path d="M3 20V9l9-5 9 5v11"/><path d="M3 20h18M8 20v-6h8v6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    export: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v6h14v-6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    rotl: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/>',
    rotr: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>',
    focus: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
    full: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>'
  };
  const ic = (k, s) => `<svg viewBox="0 0 24 24" width="${s || 17}" height="${s || 17}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  const WALLS = [['up', 'Wände oben', 'Alle Wände in voller Höhe'], ['cut', 'Wände Schnitt', 'Wände zwischen Kamera und Raum senken sich ab'], ['down', 'Wände unten', 'Alle Wände als niedrige Stummel'], ['glass', 'Wände durchsichtig', 'Wände halb durchsichtig']];
  const STUB = 0.3;

  // ───────── Kamerafahrten: Ziel gerade, Blickrichtung über Kugelkoordinaten (die Kamera schneidet nicht durchs Modell) ─────────
  function flyTo(S, pos, tgt, dur) {
    const T = S.THREE, c = S.camera, t0 = S.controls.target.clone(), o0 = c.position.clone().sub(t0), o1 = pos.clone().sub(tgt);
    S.fly = { t: 0, dur: dur == null ? .6 : dur, t0, t1: tgt.clone(), r0: o0.length(), r1: o1.length(), q: new T.Quaternion().setFromUnitVectors(o0.clone().normalize(), o1.clone().normalize()), d0: o0.clone().normalize() };
  }
  function stepFly(S, dt) {
    const F = S.fly; if (!F) return; const T = S.THREE; F.t = Math.min(1, F.t + dt / Math.max(.01, F.dur)); const k = F.t < .5 ? 4 * F.t ** 3 : 1 - (-2 * F.t + 2) ** 3 / 2;
    const q = new T.Quaternion().slerp(F.q, k), dir = F.d0.clone().applyQuaternion(q), tgt = F.t0.clone().lerp(F.t1, k), r = F.r0 + (F.r1 - F.r0) * k;
    S.controls.target.copy(tgt); S.camera.position.copy(tgt).addScaledVector(dir, r); S.camera.lookAt(tgt); S.need = 2; if (S.camera.isOrthographicCamera) syncOrtho(S);
    if (F.t >= 1) S.fly = null;
  }
  const center = S => { const b = S.box; return new S.THREE.Vector3((b.x1 + b.x2) / 2, Math.min(b.top, 3) * .3, (b.y1 + b.y2) / 2); };
  const radius = S => { const b = S.box; return Math.max(b.x2 - b.x1, b.y2 - b.y1, b.top, 4); };
  // Richtung (x,y,z) vom Ziel zur Kamera; Abstand passend zum Plan
  function viewDir(S, d) {
    const T = S.THREE, c = center(S), v = new T.Vector3(d[0], d[1], d[2]); if (v.lengthSq() < 1e-6) return; v.normalize();
    if (Math.abs(v.y) > .999) v.set(0, 1, .0015).normalize(); if (v.y < -.05) v.y = .05;
    if (S.walk) stopWalk(S);
    flyTo(S, c.clone().addScaledVector(v, radius(S) * 1.3), c); PL3D.quest && PL3D.quest('view');
  }
  // Bühne finden: größte Fläche der Ebene Bühne. Publikum schaut von der Raummitte darauf, Bühne schaut vom Bühnenrand in den Saal.
  function stageInfo(S) {
    let best = null; S.items.forEach(it => { if (it.d.kind === 'area' && it.l.layer === 'buehne' && it.d.h >= .2 && (!best || it.w * it.dp > best.w * best.dp)) best = it; });
    const T = S.THREE, c = center(S); if (!best) return null;
    const sc = new T.Vector3(best.o.x, best.d.z + best.d.h, best.o.y), dir = new T.Vector3(c.x - sc.x, 0, c.z - sc.z); if (dir.lengthSq() < .01) dir.set(0, 0, 1); dir.normalize();
    return { sc, dir, it: best };
  }
  function viewAudience(S) {
    if (S.walk) stopWalk(S); const st = stageInfo(S), T = S.THREE; if (!st) return viewDir(S, [0, .25, 1]);
    const dist = Math.max(6, Math.max(st.it.w, st.it.dp) * 1.6), pos = st.sc.clone().addScaledVector(st.dir, dist); pos.y = 1.7;
    flyTo(S, pos, new T.Vector3(st.sc.x, st.sc.y + 1.4, st.sc.z));
  }
  function viewStage(S) {
    if (S.walk) stopWalk(S); const st = stageInfo(S), T = S.THREE; if (!st) return viewDir(S, [0, .25, -1]);
    const pos = st.sc.clone().addScaledVector(st.dir, -Math.min(st.it.w, st.it.dp) * .3); pos.y = st.sc.y + 1.7;
    flyTo(S, pos, pos.clone().addScaledVector(st.dir, 10).setY(1.2));
  }
  const PRESETS = [['top', 'Draufsicht', 'T', S => viewDir(S, [0, 1, 0])], ['front', 'Vorne', '1', S => viewDir(S, [0, .08, 1])], ['back', 'Hinten', '2', S => viewDir(S, [0, .08, -1])], ['left', 'Links', '3', S => viewDir(S, [-1, .08, 0])], ['right', 'Rechts', '4', S => viewDir(S, [1, .08, 0])], ['iso', 'Iso', '5', S => viewDir(S, [1, .9, 1])], ['aud', 'Publikum (Augenhöhe)', '6', viewAudience], ['stage', 'Von der Bühne', '7', viewStage]];

  // ───────── Perspektive / Parallel ─────────
  function syncOrtho(S) {
    const c = S.camera, d = c.position.distanceTo(S.controls.target), r = S.wrap.getBoundingClientRect(), a = r.width / Math.max(1, r.height), h = d * Math.tan((40 * Math.PI) / 360);
    c.left = -h * a; c.right = h * a; c.top = h; c.bottom = -h; c.updateProjectionMatrix();
  }
  function setOrtho(S, on) {
    const T = S.THREE, old = S.camera; if (!!old.isOrthographicCamera === !!on) return;
    let cam; if (on) { cam = new T.OrthographicCamera(-1, 1, 1, -1, -1000, 4000); S.persp = old; } else { cam = S.persp || new T.PerspectiveCamera(40, 1, .1, 4000); cam.zoom = 1; }
    cam.position.copy(old.position); cam.quaternion.copy(old.quaternion); cam.up.copy(old.up); S.camera = cam; S.controls.object = cam;
    if (on) { cam.zoom = 1; syncOrtho(S); } else { const r = S.wrap.getBoundingClientRect(); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); }
    S.controls.update(); S.opt.ortho = !!on; S.need = 3; refreshBar(S);
  }

  // ───────── Rundgang (Ego-Sicht) ─────────
  function startWalk(S) {
    if (S.walk) return; const T = S.THREE; if (S.camera.isOrthographicCamera) setOrtho(S, false);
    const c = S.camera, tg = S.controls.target, dir = tg.clone().sub(c.position); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
    let pos = c.position.clone(); const b = S.box; if (pos.y > 3 || pos.x < b.x1 - 2 || pos.x > b.x2 + 2 || pos.z < b.y1 - 2 || pos.z > b.y2 + 2) { pos = new T.Vector3((b.x1 + b.x2) / 2, 0, (b.y1 + b.y2) / 2).addScaledVector(dir, -Math.min(b.x2 - b.x1, b.y2 - b.y1) * .3); }
    pos.y = 1.7; S.walk = { pos, yaw: Math.atan2(-dir.x, -dir.z), pitch: -.05, keys: {}, vy: 0, sprint: (() => { try { return localStorage.getItem('wawi_walk_sprint') !== '0'; } catch (e) { return true; } })() }; S.controls.enabled = false; S.fly = null; S.opt.wallsWalk = S.opt.walls;
    S.wrap.classList.add('pl3-walking'); PL3D.quest && PL3D.quest('walk'); mmOpen(S); walkHint(S); refreshBar(S);
  }
  const walkHint = S => PL3D.hint('Rundgang · W A S D oder Pfeile laufen · Maus ziehen schaut · Sprinten mit Umschalt ' + (S.walk && S.walk.sprint ? 'an' : 'aus') + ' (R schaltet um) · M Minimap · Doppelklick auf den Boden springt hin · Esc beendet');
  // ───────── Minimap im Rundgang (Taste M): Grundriss um den Standort, Blickrichtung als Kegel ─────────
  const mmOn = () => { try { return localStorage.getItem('wawi_walk_map') !== '0'; } catch (e) { return true; } };
  function mmOpen(S) { const W = S.walk; if (!W || W.mm) return; const cv = document.createElement('canvas'); cv.className = 'pl3-minimap'; cv.width = cv.height = 440; cv.title = 'Minimap · M blendet aus · + und − zoomen'; S.wrap.appendChild(cv); W.mm = cv; W.mmR = 16; cv.style.display = mmOn() ? '' : 'none'; }
  function mmClose(S, W) { if (W && W.mm && W.mm.parentNode) W.mm.parentNode.removeChild(W.mm); }
  // Kreis-Minimap wie im Spiel: Standort in der Mitte, die Karte dreht sich so, dass deine Blickrichtung immer nach oben zeigt; N am Rand zeigt Norden
  function mmDraw(S) {
    const W = S.walk, cv = W && W.mm; if (!cv || cv.style.display === 'none') return; const g = cv.getContext('2d'), N = cv.width, R = W.mmR || 16, sc = N / (2 * R), cx = W.pos.x, cy = W.pos.z, a = Math.atan2(-Math.cos(W.yaw), -Math.sin(W.yaw)), rot = -Math.PI / 2 - a;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); g.save(); g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 4, 0, 7); g.clip(); g.fillStyle = 'rgba(15,23,42,.86)'; g.fillRect(0, 0, N, N);
    g.save(); g.translate(N / 2, N / 2); g.rotate(rot); g.translate(-cx * sc, -cy * sc); // Welt → Karte (Meter × sc), um den Standort gedreht
    const rect = (it, fill, stroke, minH) => { const o = it.o; g.save(); g.translate(o.x * sc, o.y * sc); g.rotate((o.r || 0) * Math.PI / 180); const w = (o.w || .3) * sc, h = Math.max((o.h || .2) * sc, minH || 1.5); if (fill) { g.fillStyle = fill; g.fillRect(-w / 2, -h / 2, w, h); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.5; g.strokeRect(-w / 2, -h / 2, w, h); } g.restore(); };
    const lay = { area: [], furn: [], stairs: [], wall: [], open: [] }; S.items.forEach(it => { const k = it.d.kind; if (it.d.hung) return; if (k === 'area') { if (it.d.z + it.d.h > .05 || it.l.layer === 'buehne') lay.area.push(it); } else if (k === 'furn' || k === 'xm' || k === 'dev') { if ((it.o.w || 0) > .4 || (it.o.h || 0) > .4) lay.furn.push(it); } else if (k === 'stairs' || k === 'ramp') lay.stairs.push(it); else if (k === 'wall') lay.wall.push(it); else if (k === 'open') lay.open.push(it); });
    lay.area.forEach(it => { const P = it.o.poly; if (P && P.length > 2) { const o = it.o, ar = (o.r || 0) * Math.PI / 180, c = Math.cos(ar), sn = Math.sin(ar); g.beginPath(); P.forEach((q, i) => { const x = o.x + q[0] * c - q[1] * sn, y = o.y + q[0] * sn + q[1] * c; i ? g.lineTo(x * sc, y * sc) : g.moveTo(x * sc, y * sc); }); g.closePath(); g.fillStyle = 'rgba(148,163,184,.25)'; g.fill(); g.strokeStyle = 'rgba(148,163,184,.55)'; g.lineWidth = 1.5; g.stroke(); } else rect(it, 'rgba(148,163,184,.25)', 'rgba(148,163,184,.55)'); });
    lay.furn.forEach(it => rect(it, 'rgba(100,116,139,.75)')); lay.stairs.forEach(it => rect(it, 'rgba(251,191,36,.55)', '#fbbf24')); lay.wall.forEach(it => rect(it, '#e2e8f0', null, 3)); lay.open.forEach(it => rect(it, '#38bdf8', null, 4));
    g.restore();
    // Sichtkegel und Pfeil: Blick zeigt immer nach oben
    g.save(); g.translate(N / 2, N / 2); g.fillStyle = 'rgba(56,189,248,.28)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, N * .34, -Math.PI / 2 - .55, -Math.PI / 2 + .55); g.closePath(); g.fill();
    g.rotate(-Math.PI / 2); g.fillStyle = '#f97316'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(17, 0); g.lineTo(-11, -11); g.lineTo(-5, 0); g.lineTo(-11, 11); g.closePath(); g.fill(); g.stroke(); g.restore(); g.restore();
    // Rand und Nordmarke (dreht mit der Karte)
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 4, 0, 7); g.stroke();
    const dx = Math.cos(rot + Math.atan2(-1, 0)), dy = Math.sin(rot + Math.atan2(-1, 0)), mx = N / 2 + dx * (N / 2 - 24), my = N / 2 + dy * (N / 2 - 24);
    g.fillStyle = '#ef4444'; g.beginPath(); g.arc(mx, my, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', mx, my + 1);
  }
  function stopWalk(S) {
    if (!S.walk) return; const W = S.walk, T = S.THREE, f = new T.Vector3(-Math.sin(W.yaw), 0, -Math.cos(W.yaw)); mmClose(S, W); S.walk = null; S.controls.enabled = true;
    S.controls.target.copy(W.pos).addScaledVector(f, 4).setY(1.2); S.camera.position.copy(W.pos); S.controls.update(); S.wrap.classList.remove('pl3-walking'); PL3D.hint(''); refreshBar(S);
  }
  function stepWalk(S, dt) {
    const W = S.walk; if (!W) return; const T = S.THREE, k = W.keys, sp = (k.shift && W.sprint ? 5 : 2) * dt, f = new T.Vector3(-Math.sin(W.yaw), 0, -Math.cos(W.yaw)), r = new T.Vector3(-f.z, 0, f.x);
    if (k.w) W.pos.addScaledVector(f, sp); if (k.s) W.pos.addScaledVector(f, -sp); if (k.d) W.pos.addScaledVector(r, sp); if (k.a) W.pos.addScaledVector(r, -sp);
    if (k.q) W.yaw += 1.6 * dt; if (k.e) W.yaw -= 1.6 * dt;
    // Augenhöhe: auf Bühne oder Podest steigt man mit
    let top = 0; S.items.forEach(it => { const kd = it.d.kind; if (kd !== 'area' && kd !== 'stairs' && kd !== 'ramp') return; if (it.d.hung) return;
      const r = ((it.o.r || 0) * Math.PI) / 180, dx = W.pos.x - it.o.x, dz = W.pos.z - it.o.y, lx = dx * Math.cos(r) + dz * Math.sin(r), lz = -dx * Math.sin(r) + dz * Math.cos(r), dp = it.dp || it.o.h || 1;
      if (kd === 'area') { const stage = it.l.layer === 'buehne'; if (stage ? it.d.h > 1.6 : !(it.d.z > .02)) return; // Bühnen, Podeste und angehobene Räume (Polygon-Räume exakt)
        const P = it.o.poly; let inside; if (P && P.length > 2) { inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > lz) !== (yj > lz) && lx < (xj - xi) * (lz - yi) / (yj - yi) + xi) inside = !inside; } } else inside = Math.abs(lx) <= it.w / 2 && Math.abs(lz) <= dp / 2;
        if (inside) top = Math.max(top, it.d.z + (stage ? it.d.h : Math.min(it.d.h, .1))); return; }
      // Treppen und Rampen: Höhe steigt stufenlos entlang der Lauflänge (oben bei lokal −z), man läuft langsam hoch oder runter
      if (kd === 'stairs' && it.o.sf && window.PLSTAIR) { const f = window.PLSTAIR.zAt({ w: it.w, h: dp, sf: it.o.sf, sm: it.o.sm, sw: it.o.sw }, lx, lz); if (f != null) { top = Math.max(top, (it.d.z || 0) + it.d.h * f); return; } if (window.PLSTAIR.geo({ w: it.w, h: dp, sf: it.o.sf, sm: it.o.sm, sw: it.o.sw })) return; }
      if (Math.abs(lx) <= it.w / 2 && Math.abs(lz) <= dp / 2) { const u = Math.max(0, Math.min(1, (dp / 2 - lz) / dp)); top = Math.max(top, (it.d.z || 0) + it.d.h * u); } });
    // Hitbox: Wände (und geschlossene Tore) sperren, Türen und offene Tore nicht
    if (W.last) { const rad = .25, blockers = []; S.items.forEach(it => { if (it.d.kind === 'wall') blockers.push({ it, full: 1 }); else if (it.d.kind === 'open' && it.host && PL3D.lib.OPEN[it.o.lib] && /garage|gate/.test(PL3D.lib.OPEN[it.o.lib].k)) blockers.push({ it, gate: 1 }); });
      const hit = (b, x, z) => { const o = b.it.o, r = ((o.r || 0) * Math.PI) / 180, dx = x - o.x, dz = z - o.y, lx = dx * Math.cos(r) + dz * Math.sin(r), lz = -dx * Math.sin(r) + dz * Math.cos(r); const th = Math.max(.1, b.it.dp || o.h || .2); return Math.abs(lx) <= (b.it.w || o.w) / 2 + rad && Math.abs(lz) <= th / 2 + rad; };
      const open = b => { if (!b.gate) return false; const pv = (S.doorPv || []).find(p => p.userData.door && p.userData.door.vert && p.parent && S.walls.some(w => w.g === p.parent && w.it === b.it)); return pv ? pv.userData.door.t > .85 : false; };
      const pass = []; S.items.forEach(it => { const O = it.d.kind === 'open' && PL3D.lib.OPEN[it.o.lib]; if (O && !O.sill && O.k !== 'garage' && O.k !== 'gate') pass.push({ it }); });
      const bad = (x, z) => { if (pass.some(b => hit(b, x, z))) return blockers.some(b => b.gate && !open(b) && hit(b, x, z)); return blockers.some(b => !open(b) && hit(b, x, z)); };
      if (bad(W.pos.x, W.pos.z)) { if (!bad(W.last.x, W.pos.z)) W.pos.x = W.last.x; else if (!bad(W.pos.x, W.last.z)) W.pos.z = W.last.z; else { W.pos.x = W.last.x; W.pos.z = W.last.z; } } }
    W.last = { x: W.pos.x, z: W.pos.z };
    { const dy = top + 1.7 - W.pos.y, st = Math.max(.6, Math.min(2.2, Math.abs(dy) * 5)) * dt; W.pos.y += Math.abs(dy) <= st ? dy : Math.sign(dy) * st; } // Höhe gleitet mit begrenzter Geschwindigkeit
    const c = S.camera; c.position.copy(W.pos); c.rotation.set(0, 0, 0); c.rotation.order = 'YXZ'; c.rotation.y = W.yaw; c.rotation.x = W.pitch; S.controls.target.copy(W.pos).addScaledVector(f, 4); mmDraw(S);
  }

  // Türen öffnen sich animiert, wenn man im Rundgang näher als 2 m herankommt (oder wenn „Türen offen“ aktiv ist)
  function stepDoors(S, dt) {
    if (!S.doorPv || !S.doorPv.length) return; const T = S.THREE, v = new T.Vector3(), k = Math.min(1, dt * 4);
    S.doorPv = S.doorPv.filter(p => { let n = p; while (n.parent) n = n.parent; return n === S.scene; });
    S.doorPv.forEach(p => {
      const d = p.userData.door; let tg = S.opt.doors ? 1 : 0;
      if (S.walk) { p.parent.getWorldPosition(v); if (Math.hypot(v.x - S.walk.pos.x, v.z - S.walk.pos.z) < 2 && Math.abs(S.walk.pos.y - 1.7) < 1.6) tg = 1; }
      if (Math.abs(d.t - tg) < .002) return; d.t += (tg - d.t) * k; if (Math.abs(d.t - tg) < .004) d.t = tg;
      if (d.vert) p.position.y = d.o * d.t; else if (d.rot) p.rotation.y = d.o * d.t; else p.position.x = d.c + (d.o - d.c) * d.t; S.need = Math.max(S.need || 0, 1);
    });
  }

  // ───────── Wände: Sims-Modi ─────────
  function stepWalls(S, dt) {
    // Weich und ohne Flackern: Entscheidung mit Hysterese und kurzer Bestätigungszeit, Bewegung gedämpft, jede Wand endet auf eigener Stummelhöhe (keine gleich hohen Deckflächen → kein Z-Fighting)
    const mode = S.walk ? 'up' : S.opt.walls, cam = S.camera.position, tgt = S.controls.target, k = 1 - Math.exp(-dt * 7), state = new Map(), now = performance.now();
    S.walls.filter(w => !w.open).forEach((w, i) => {
      const stub = Math.min(1, (STUB + (i % 9) * .004) / w.h);
      let low = false;
      if (mode === 'down') low = true;
      else if (mode === 'cut') {
        const a = (w.r * Math.PI) / 180, nx = -Math.sin(a), nz = Math.cos(a), sc = nx * (cam.x - w.x) + nz * (cam.z - w.y), st = nx * (tgt.x - w.x) + nz * (tgt.z - w.y);
        const ux = Math.cos(a), uz = Math.sin(a), along = Math.abs(ux * (cam.x - w.x) + uz * (cam.z - w.y)), was = w.low != null ? !!w.low : !!(S.wallMem && S.wallMem.get(w.it.o.id) < .99);
        // Wand liegt zwischen Kamera und Blickziel: absenken. Zum Absenken klare Lage nötig, zum Wiederaufstellen erst deutlich außerhalb (Hysterese)
        const reach = along < w.len / 2 + Math.max(4, Math.abs(sc) * 1.2) + (was ? 2 : 0), between = sc * st < 0 && Math.abs(sc) > (was ? .05 : .35) && Math.abs(st) > (was ? 0 : .1);
        low = between && reach;
        if (low !== was) { if (w.flipAt == null) w.flipAt = now; if (now - w.flipAt < (low ? 90 : 220)) low = was; else w.flipAt = null; } else w.flipAt = null;
      }
      w.low = low; const goal = low ? stub : 1, mem = S.wallMem || (S.wallMem = new Map()), key = w.it.o.id;
      if (w.cur == null && mem.has(key)) { w.cur = mem.get(key); w.g.scale.y = w.cur; } // nach Neuaufbau (z. B. nach jeder Änderung) dort weitermachen, wo die Wand war
      if (w.cur == null) w.cur = goal; else { const d = goal - w.cur; if (Math.abs(d) < .0015) w.cur = goal; else { w.cur += d * k; S.need = Math.max(S.need || 0, 2); } }
      const sy = w.cur * (w.pre || 1); if (w.g.scale.y !== sy) { w.g.scale.y = sy; S.need = Math.max(S.need || 0, 1); }
      mem.set(key, w.cur); state.set(w.it, w.cur * (w.pre || 1) * w.h);
      const glass = mode === 'glass'; if (w.glass !== glass) { w.glass = glass; S.need = 3; w.g.traverse(m => { if (m.isMesh && m.material) { if (glass) { m.material.userData.op = m.material.userData.op == null ? m.material.opacity : m.material.userData.op; m.material.transparent = true; m.material.opacity = .22; m.material.depthWrite = false; m.renderOrder = 2; } else if (m.material.userData.op != null) { m.material.opacity = m.material.userData.op; m.material.transparent = m.material.opacity < 1; m.material.depthWrite = true; m.renderOrder = 0; } m.material.needsUpdate = true; } }); }
    });
    // Türen und Fenster folgen ihrer Wand; ganz flache Reste werden ausgeblendet statt als Streifen zu flimmern
    S.walls.filter(w => w.open).forEach(w => { const hh = state.get(w.it.host); const f = hh == null ? 1 : Math.min(1, hh / w.h); const ok = (PL3D.lib.OPEN[w.it.o.lib] || {}).k, door = ok && ok !== 'win' && ok !== 'garage' && ok !== 'gate', low = f < .85;
      // Tür bei abgesenkter Wand: nicht mit der Wand zusammenschrumpfen (Flügel und Rahmen lägen im Mauerrest), nur Aufschlagbogen am Boden zeigen = Richtung der Tür
      if (door && low) { if (w.g.scale.y !== 1) { w.g.scale.y = 1; S.need = Math.max(S.need || 0, 1); } w.g.visible = true; w.g.children.forEach(c => { const v = !!c.userData.arc; if (c.visible !== v) { c.visible = v; S.need = Math.max(S.need || 0, 1); } }); w.dlow = true; return; }
      if (w.dlow) { w.dlow = false; w.g.children.forEach(c => { c.visible = true; }); S.need = Math.max(S.need || 0, 1); }
      if (w.g.scale.y !== f) { w.g.scale.y = Math.max(f, .001); S.need = Math.max(S.need || 0, 1); } w.g.visible = f > .12; });
  }

  // ───────── ViewCube oben rechts: Flächen, Kanten, Ecken anklickbar ─────────
  const FACES = [['RECHTS', [1, 0, 0]], ['LINKS', [-1, 0, 0]], ['OBEN', [0, 1, 0]], ['UNTEN', [0, -1, 0]], ['VORNE', [0, 0, 1]], ['HINTEN', [0, 0, -1]]];
  function buildCube(S) {
    const T = S.THREE, sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 20), dark = S.dark;
    const tex = txt => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = dark ? '#2a2e37' : '#f4f6f9'; g.fillRect(0, 0, 128, 128); g.strokeStyle = dark ? '#4b5260' : '#c9ced6'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122); g.fillStyle = dark ? '#e5e7eb' : '#334155'; g.font = '600 21px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 66); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
    const mats = FACES.map(f => { const t = tex(f[0]);  return new T.MeshBasicMaterial({ map: t }); }), cube = new T.Mesh(new T.BoxGeometry(1, 1, 1), mats); sc.add(cube);
    const picks = [], hm = () => new T.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0, depthTest: false });
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const n = Math.abs(x) + Math.abs(y) + Math.abs(z); if (!n) continue;
      const sz = [x ? .16 : (n === 1 ? .7 : .7), y ? .16 : (n === 1 ? .7 : .7), z ? .16 : (n === 1 ? .7 : .7)];
      if (n === 1) { sz[0] = x ? .02 : .68; sz[1] = y ? .02 : .68; sz[2] = z ? .02 : .68; }
      const m = new T.Mesh(new T.BoxGeometry(...sz), hm()); m.position.set(x * (n === 1 ? .51 : .46), y * (n === 1 ? .51 : .46), z * (n === 1 ? .51 : .46)); m.userData.dir = [x, y, z]; m.renderOrder = 2; sc.add(m); picks.push(m);
    }
    const ed = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.001, 1.001, 1.001)), new T.LineBasicMaterial({ color: dark ? 0x6b7280 : 0x94a3b8 })); sc.add(ed);
    S.cube = { sc, cam, picks, size: 110 };
    const hit = document.createElement('div'); hit.className = 'pl3-cube'; hit.innerHTML = `<button type="button" class="pl3-cb pl3-home" title="Startansicht (Pos1)">${ic('home', 15)}</button><button type="button" class="pl3-cb pl3-rl" title="90° nach links drehen">${ic('rotl', 15)}</button><button type="button" class="pl3-cb pl3-rr" title="90° nach rechts drehen">${ic('rotr', 15)}</button>`;
    S.wrap.appendChild(hit); S.cubeEl = hit;
    const pick = e => { const r = hit.getBoundingClientRect(), v = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(v, cam); const h = rc.intersectObjects(picks, false)[0]; return h ? h.object : null; };
    let hov = null; hit.addEventListener('pointermove', e => { if (e.target.closest('button')) return; const p = pick(e); if (hov && hov !== p) hov.material.opacity = 0; hov = p; if (p) p.material.opacity = .55; hit.style.cursor = p ? 'pointer' : 'default'; });
    hit.addEventListener('pointerleave', () => { if (hov) hov.material.opacity = 0; hov = null; });
    hit.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) { if (b.classList.contains('pl3-home')) viewDir(S, [1, .9, 1]); else rotate90(S, b.classList.contains('pl3-rl') ? 1 : -1); return; }
      const p = pick(e); if (p) { PL3D.sfx && PL3D.sfx('tick'); viewDir(S, p.userData.dir); }
    });
    ['pointerdown', 'wheel', 'dblclick'].forEach(ev => hit.addEventListener(ev, e => e.stopPropagation()));
  }
  function rotate90(S, s) { const T = S.THREE, t = S.controls.target, o = S.camera.position.clone().sub(t); o.applyAxisAngle(new T.Vector3(0, 1, 0), s * Math.PI / 2); if (S.walk) stopWalk(S); flyTo(S, t.clone().add(o), t.clone(), .5); }
  function renderCube(S) {
    const C = S.cube; if (!C || S.recording) return; const R = S.renderer, el = S.cubeEl, cv = R.domElement, rr = cv.getBoundingClientRect(), r = el.getBoundingClientRect(); if (!rr.width) return;
    const dir = S.camera.position.clone().sub(S.controls.target).normalize(); if (S.walk) dir.set(Math.sin(S.walk.yaw), -Math.sin(S.walk.pitch), Math.cos(S.walk.yaw)).normalize();
    C.cam.position.copy(dir.multiplyScalar(3.6)); C.cam.up.copy(S.camera.up); C.cam.lookAt(0, 0, 0);
    const px = R.getPixelRatio(), x = (r.left - rr.left), y = rr.height - (r.top - rr.top) - r.height, s = r.width;
    const cp = R.clippingPlanes; R.clippingPlanes = []; R.autoClear = false; R.clearDepth(); R.setScissorTest(true); R.setScissor(x, y, s, s); R.setViewport(x, y, s, s); R.render(C.sc, C.cam);
    R.setScissorTest(false); R.setViewport(0, 0, rr.width, rr.height); R.autoClear = true; R.clippingPlanes = cp; void px;
  }

  // ───────── Beschriftungen (HTML über der Szene) ─────────
  function stepLabels(S) {
    const box = S.labelEl; if (!box) return; const key = S.camera.matrixWorld.elements.join(',') + '|' + S.C.sel.size + '|' + S.hover + '|' + S.opt.labels + '|' + (S.items && S.items.size); if (key === S.lblKey && !S.drag) return; S.lblKey = key; const on = S.opt.labels, ids = new Set(S.C.sel); if (S.hover) ids.add(S.hover);
    const show = []; if (on) S.items.forEach((it, id) => { if (it.d.kind !== 'wall' && !(it.d.kind === 'area' && it.l.layer === 'gelaende')) show.push(id); }); else ids.forEach(id => show.push(id));
    S.items.forEach((it, id) => { if (it.o.pn && it.o.pnv !== false && !show.includes(id)) show.push(id); });
    if (S.C.data.settings.callouts !== false && !(S.C.data.layers && S.C.data.layers.bubbles && S.C.data.layers.bubbles.v === false)) S.items.forEach((it, id) => { if (it.o.co && !show.includes(id)) show.push(id); }); // Bubble-Beschriftung (mit Strich zum Gerät) // Text über Personen: immer schwebend, auch ohne Beschriftungen
    const T = S.THREE, r = S.wrap.getBoundingClientRect(), v = new T.Vector3(), seen = new Set(), cp = S.camera.position;
    show.slice(0, 220).forEach(id => {
      const it = S.items.get(id), g = S.groups.get(id); if (!it || !g || !g.visible) return; seen.add(id);
      let el = S.labels.get(id); if (!el) { el = document.createElement('span'); el.className = 'pl3-lbl'; el.textContent = it.o.pn || it.o.label || it.o.name || it.l.name || it.o.lib; if (it.o.pn) el.classList.add('pn'); if (it.o.co) el.classList.add('co'); box.appendChild(el); S.labels.set(id, el); }
      v.set(g.position.x, it.d.z + it.d.h + .15, g.position.z); const dist = v.distanceTo(cp); v.project(S.camera);
      const vis = v.z < 1 && v.z > -1 && (on ? dist < 40 : true); el.style.display = vis ? '' : 'none'; if (!vis) return;
      el.style.transform = `translate(${((v.x + 1) / 2) * r.width}px, ${((1 - v.y) / 2) * r.height}px) translate(-50%, -100%)${it.o.co ? ' translateY(-30px)' : ''}`; el.classList.toggle('sel', S.C.sel.has(id));
    });
    S.labels.forEach((el, id) => { if (!seen.has(id)) { el.remove(); S.labels.delete(id); } });
  }

  // ───────── Schwebende Leiste ─────────
  function menu(S, btn, html, onClick) {
    closeMenu(S); const m = document.createElement('div'); m.className = 'pl3-menu'; m.innerHTML = html; S.wrap.appendChild(m);
    const br = btn.getBoundingClientRect(), wr = S.wrap.getBoundingClientRect(); m.style.left = Math.min(br.left - wr.left, wr.width - m.offsetWidth - 8) + 'px'; m.style.top = (br.bottom - wr.top + 6) + 'px';
    m.addEventListener('click', e => { const it = e.target.closest('[data-v]'); if (it) { onClick(it.dataset.v, it, e); if (!it.dataset.keep) closeMenu(S); } });
    m.addEventListener('change', e => onClick(e.target.dataset.v || e.target.name, e.target, e));
    m.addEventListener('input', e => { if (e.target.type === 'range') onClick(e.target.name, e.target, e); });
    ['pointerdown', 'wheel', 'keydown'].forEach(ev => m.addEventListener(ev, e => e.stopPropagation()));
    S.menu = m; S.menuBtn = btn;
  }
  function closeMenu(S) { if (S.menu) { S.menu.remove(); S.menu = null; S.menuBtn = null; } }
  function setSection(S, h) {
    const T = S.THREE; S.need = 3; S.opt.cutH = h; S.renderer.clippingPlanes = h ? [new T.Plane(new T.Vector3(0, -1, 0), h)] : [];
  }
  function refreshBar(S) {
    const b = S.bar; if (!b) return; const tool = S.tool || 'select';
    b.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('on', S.walk ? x.dataset.tool === 'walk' : x.dataset.tool === tool));
    const pb = $(b, '[data-b="proj"]'); if (pb) { pb.innerHTML = ic(S.camera.isOrthographicCamera ? 'ortho' : 'persp'); pb.title = S.camera.isOrthographicCamera ? 'Parallelprojektion (P wechselt zu Perspektive)' : 'Perspektive (P wechselt zu Parallel)'; }
    if (S.wallPad) S.wallPad.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.w === S.opt.walls));
    if (S.wallPad) S.wallPad.querySelectorAll('button[data-w]').forEach(x => x.classList.toggle('on', x.dataset.w === S.opt.walls));
  }
  function buildBar(S) {
    const b = document.createElement('div'); b.className = 'pl3-bar';
    b.innerHTML = `<div class="pl3-grp"><button type="button" data-tool="select" title="Auswählen und Verschieben (V)">${ic('select')}</button><button type="button" data-tool="measure" title="Maßband (M)">${ic('measure')}</button><button type="button" data-tool="cable" title="Kabel verlegen: erst das Start-, dann das Zielgerät anklicken (Varianten zur Wahl)">${ic('cable')}</button><button type="button" data-tool="person" title="Person als Größenvergleich setzen (1,75 m)">${ic('person')}</button><button type="button" data-tool="walk" title="Rundgang (G)">${ic('walk')}</button></div>
      <div class="pl3-grp"><button type="button" data-b="views" title="Ansichten">${ic('views')}<span>Ansicht</span></button><button type="button" data-b="proj"></button></div>
      <div class="pl3-grp"><button type="button" data-b="show" title="Anzeigen: Wände, Licht, Beschriftungen … (Wände: Taste U)">${ic('eye')}<span>Anzeigen</span></button></div>
      <div class="pl3-grp" data-slot="check"></div>
      <div class="pl3-grp"><button type="button" data-b="export" title="Export aus 3D">${ic('export')}<span>Export</span></button><button type="button" data-b="help" title="Tastenkürzel (?)">${ic('help')}</button></div>
      <div class="pl3-grp"><button type="button" data-b="focus" title="Arbeitsfläche maximieren: Seitenleisten aus (H)">${ic('focus')}</button><button type="button" data-b="full" title="Vollbild">${ic('full')}</button></div>`;
    S.wrap.appendChild(b); S.bar = b;
    // Wand-Regler wie bei den Sims: großes Symbol-Panel in der Ecke
    if (S.wallPad && S.wallPad.parentNode) S.wallPad.remove();
    { const W = [['up', 'Wände oben', '<path d="M3 21V8l9-5 9 5v13z" fill="currentColor" fill-opacity=".25"/><path d="M3 21h18M9 21v-6h6v6"/>'], ['cut', 'Wände Schnitt', '<path d="M3 21V12h4l5-4 9 4v9z" fill="currentColor" fill-opacity=".25"/><path d="M3 21h18M3 8l4-2M9 21v-5h6v5" stroke-dasharray="2 2"/>'], ['down', 'Wände unten', '<path d="M3 21v-4h18v4z" fill="currentColor" fill-opacity=".35"/><path d="M3 17h18M7 17v-3M12 17v-3M17 17v-3"/>'], ['glass', 'Wände durchsichtig', '<path d="M3 21V8l9-5 9 5v13z" fill="none" stroke-dasharray="3 2"/><path d="M3 21h18M8 12l3-3M8 16l7-7" opacity=".6"/>']];
      const pad = document.createElement('div'); pad.className = 'pl3-wallpad'; pad.innerHTML = '<div class="pl3-wp-t">Wände</div><div class="pl3-wp-b">' + W.map(w => `<button type="button" data-w="${w[0]}" title="${w[1]}"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${w[2]}</svg></button>`).join('') + '</div>';
      S.wrap.appendChild(pad); S.wallPad = pad; ['pointerdown', 'wheel', 'dblclick'].forEach(ev => pad.addEventListener(ev, e => e.stopPropagation()));
      pad.addEventListener('click', e => { const bt = e.target.closest('button[data-w]'); if (!bt) return; PL3D.setOpt('walls', bt.dataset.w); refreshBar(S); }); }
    ['pointerdown', 'wheel', 'dblclick'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation()));
    b.addEventListener('click', e => {
      const t = e.target.closest('[data-tool]'); if (t) { PL3D.sfx && PL3D.sfx('tick'); return setTool(S, t.dataset.tool); }
      const x = e.target.closest('[data-b]'); if (!x || x.dataset.b === 'check') return; if (S.menuBtn === x) return closeMenu(S);
      const k = x.dataset.b;
      if (k === 'proj') return setOrtho(S, !S.camera.isOrthographicCamera);
      if (k === 'help') return toggleHelp(S);
      if (k === 'focus') return focusMode(S);
      if (k === 'full') return fullScreen();
      if (k === 'views') return viewsMenu(S, x);
      if (false) return menu(S, x, WALLS.map(w => `<button type="button" data-v="${w[0]}" class="${S.opt.walls === w[0] ? 'on' : ''}"><b>${w[1]}</b><small>${w[2]}</small></button>`).join(''), v => { PL3D.setOpt('walls', v); refreshBar(S); });
      if (k === 'show') return showMenu(S, x);
      if (k === 'export') return PL3D.exportMenu ? PL3D.exportMenu(S, x, menu) : null;
    });
    refreshBar(S);
  }
  function viewsMenu(S, x) {
    const saved = (S.C.data.settings.views3d || []);
    menu(S, x, PRESETS.map(p => `<button type="button" data-v="p:${p[0]}"><b>${p[1]}</b><kbd>${p[2]}</kbd></button>`).join('') + '<hr>' +
      saved.map((v, i) => `<button type="button" data-v="s:${i}"><b>${esc(v.name)}</b><kbd data-v="d:${i}" title="Ansicht löschen">×</kbd></button>`).join('') + `<button type="button" data-v="save"><b>Aktuelle Ansicht speichern …</b></button>`,
    (v, el, e) => {
      if (v.startsWith('p:')) return PRESETS.find(p => p[0] === v.slice(2))[3](S);
      if (v.startsWith('d:')) { e.stopPropagation(); const a = saved.slice(); a.splice(+v.slice(2), 1); S.C.setSetting('views3d', a); return; }
      if (v.startsWith('s:')) { const q = saved[+v.slice(2)], T = S.THREE; if (S.walk) stopWalk(S); if (!!q.o !== !!S.camera.isOrthographicCamera) setOrtho(S, !!q.o); return flyTo(S, new T.Vector3(...q.p), new T.Vector3(...q.t)); }
      if (v === 'save') {
        const ask = window.askPrompt ? window.askPrompt('Name der Ansicht:', 'Ansicht ' + (saved.length + 1)) : Promise.resolve(prompt('Name der Ansicht:', 'Ansicht ' + (saved.length + 1)));
        ask.then(n => { if (!n) return; const c = S.camera.position, t = S.controls.target, r3 = a => Math.round(a * 100) / 100; S.C.setSetting('views3d', saved.concat([{ name: String(n).slice(0, 40), p: [r3(c.x), r3(c.y), r3(c.z)], t: [r3(t.x), r3(t.y), r3(t.z)], o: S.camera.isOrthographicCamera ? 1 : 0 }])); PL3D.toast && PL3D.toast('Ansicht gespeichert'); });
      }
    });
  }
  function showMenu(S, x) {
    const o = S.opt, roof = +S.C.data.settings.roofH || 8, ck = (k, t, s) => `<label class="pl3-ck"><input type="checkbox" data-v="${k}" ${o[k] ? 'checked' : ''}><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`;
    menu(S, x, `<div class="pl3-range"><b>Wände</b><small>Taste U schaltet durch</small><div class="pl3-seg">${WALLS.map(w => `<button type="button" data-v="wm:${w[0]}" data-keep="1" title="${w[2]}" class="${o.walls === w[0] ? 'on' : ''}">${w[1].replace('Wände ', '')}</button>`).join('')}</div></div>` + ck('beams', 'Lichtkegel', 'Abstrahlwinkel je Lampenart') + ck('show', 'Show-Modus', 'Halle dunkel, Licht wirkt') + ck('labels', 'Beschriftungen', 'Namen über allen Objekten') + ck('doors', 'Türen offen') + ck('shadows', 'Schatten', 'braucht mehr Leistung') + ck('grid', 'Raster am Boden') + ck('sound', 'Töne', 'leises Klicken beim Einrasten') +
      `<div class="pl3-range"><b>Ausgeblendet</b><small>${S.hiddenN ? S.hiddenN + ' Objekt' + (S.hiddenN === 1 ? '' : 'e') + ' nur in 3D versteckt' : 'Objekt wählen, dann Taste O oder „Ausblenden“'}</small><div class="pl3-seg"><button type="button" data-v="hidesel" data-keep="1">Auswahl ausblenden</button><button type="button" data-v="hideall" data-keep="1" ${S.hiddenN ? '' : 'disabled'}>Alle einblenden</button></div></div>` + `<div class="pl3-range"><b>Wandhöhe</b><small>wie in inZOI: niedrige Wände für den Überblick, gilt für diesen Plan</small><div class="pl3-seg">${[['', 'Halle'], ['3', '3 m'], ['4.8', '4,8 m'], ['5.7', '5,7 m']].map(([v, t]) => `<button type="button" data-v="wh:${v}" data-keep="1" class="${String(S.C.data.settings.wallH || '') === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>` +
      `<div class="pl3-range"><b>Schnitthöhe</b><small id="pl3-cutv">${o.cutH ? o.cutH.toFixed(1).replace('.', ',') + ' m' : 'aus'}</small><input type="range" name="cutH" min="0" max="${roof + 1}" step="0.1" value="${o.cutH || roof + 1}"></div>`,
    (k, el) => { if (k && k.startsWith && k.startsWith('wm:')) { PL3D.setOpt('walls', k.slice(3)); S.menu && S.menu.querySelectorAll('[data-v^="wm:"]').forEach(b => b.classList.toggle('on', b.dataset.v === k)); return; } if (k === 'hidesel') { PL3D.hide.sel(S); closeMenu(S); return; } if (k === 'hideall') { PL3D.hide.all(S); closeMenu(S); return; } if (k && k.startsWith && k.startsWith('wh:')) { const v = k.slice(3); S.C.setSetting('wallH', v ? +v : null); if (!v) delete S.C.data.settings.wallH; PL3D.rebuild(); S.menu && S.menu.querySelectorAll('[data-v^="wh:"]').forEach(b => b.classList.toggle('on', b.dataset.v === k)); return; } if (k === 'cutH') { const v = +el.value, h = v > roof ? 0 : v; setSection(S, h); const t = $(S.menu, '#pl3-cutv'); if (t) t.textContent = h ? h.toFixed(1).replace('.', ',') + ' m' : 'aus'; return; } if (el.type === 'checkbox') { PL3D.setOpt(k, el.checked); } });
    S.menu.querySelectorAll('label').forEach(l => l.dataset.keep = 1);
  }
  function toggleHelp(S) {
    if (S.help) { S.help.remove(); S.help = null; return; }
    const h = document.createElement('div'); h.className = 'pl3-help';
    const rows = [['Maus links ziehen', 'auf einem Objekt: verschieben (wählt es dabei); auf freier Fläche: Ansicht drehen'], ['Mausrad gedrückt halten und ziehen', 'Ansicht drehen'], ['Umschalt+Klick auf freie Fläche', 'gewähltes Objekt dorthin stempeln (Kopie)'], ['Mausrad drehen', 'zur Mausposition zoomen'], ['Maus rechts / Umschalt ziehen', 'Ansicht verschieben'], ['Klick / Umschalt+Klick', 'auswählen / dazu wählen'], ['R · Q / E', '90° drehen · 15° drehen'], ['Bild ↑ / ↓', 'Höhe ändern (10 cm, mit Umschalt 1 cm)'], ['Pfeiltasten', 'um einen Rasterschritt schieben'], ['Alt beim Ziehen', 'Einrasten aus'], ['Strg+D · Entf', 'duplizieren · löschen'], ['O · Umschalt+O', 'Auswahl ausblenden · alle wieder einblenden'], ['+ / − · Griff ⇕ ziehen', 'Objekthöhe ±10 cm · Höhe ziehen (Umschalt: über Boden ↔ Höhe)'], ['Umschalt+Q / Umschalt+E', 'neigen (15°); Kippen im Menü ∠'], ['Strg+Z · Strg+Y', 'rückgängig · wiederholen'], ['M · G · V', 'Maßband · Rundgang · Auswählen'], ['H', 'Arbeitsfläche maximieren (Seitenleisten aus)'], ['U', 'Wand-Modus durchschalten'], ['P', 'Perspektive / Parallel'], ['T · 1–7 · Pos1', 'Draufsicht · Schnellansichten · Startansicht'], ['F', 'alles zeigen (mit Auswahl: Auswahl zeigen)'], ['L · B · N', 'Beschriftungen · Lichtkegel · Show-Modus'], ['Esc', 'abbrechen, Rundgang beenden']];
    h.innerHTML = `<div class="pl3-help-h"><b>Tastenkürzel 3D</b><button type="button" aria-label="Schließen">×</button></div><table>${rows.map(r => `<tr><td><kbd>${r[0]}</kbd></td><td>${r[1]}</td></tr>`).join('')}</table>`;
    S.wrap.appendChild(h); S.help = h; h.querySelector('button').onclick = () => toggleHelp(S); ['pointerdown', 'wheel'].forEach(ev => h.addEventListener(ev, e => e.stopPropagation()));
  }
  function setTool(S, t) {
    closeMenu(S);
    if (t === 'walk') { if (S.walk) stopWalk(S); else startWalk(S); S.tool = 'select'; refreshBar(S); return; }
    if (S.walk) stopWalk(S); S.tool = t; PL3D.hint(t === 'measure' ? 'Maßband · zwei Punkte anklicken · Esc beendet' : t === 'cable' ? 'Kabel · Startgerät anklicken, dann Zielgerät · Esc bricht ab' : t === 'person' ? 'Person setzen · auf den Boden klicken · Esc bricht ab' : ''); refreshBar(S); PL3D.onTool && PL3D.onTool(S, t); window.PL_CABBAR && window.PL_CABBAR(S, t);
  }

  // Arbeitsfläche maximieren: nutzt die vorhandenen Schalter für Bibliothek und Bedienfelder (Aussehen bleibt gleich), merkt den vorherigen Zustand
  function focusMode(S, force) {
    const b = document.body, on = force != null ? force : !S.focus;
    if (on && !S.focus) { S.focus = { l: b.classList.contains('pl-hide-l'), r: b.classList.contains('pl-hide-r') }; b.classList.add('pl-hide-l', 'pl-hide-r'); }
    else if (!on && S.focus) { b.classList.toggle('pl-hide-l', S.focus.l); b.classList.toggle('pl-hide-r', S.focus.r); S.focus = null; }
    const x = S.bar && S.bar.querySelector('[data-b="focus"]'); if (x) x.classList.toggle('on', !!S.focus);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
  }
  function fullScreen() { const d = document; try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const e = d.documentElement; (e.requestFullscreen || e.webkitRequestFullscreen).call(e); } } catch (e) { /* nicht verfügbar */ } }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);


  // ───────── Durchblick (Röntgen-Kreis): Wandteile zwischen Kamera und gewähltem Objekt werden in einem weichen Kreis ausgespart ─────────
  const XR = { uniforms: null };
  function xrApply(S, material) {
    const T = S.THREE; if (!XR.uniforms) XR.uniforms = { uXrTarget: { value: new T.Vector2(-9999, -9999) }, uXrRadius: { value: 0 }, uXrSoft: { value: 14 }, uXrDepth: { value: 0 }, uXrDepthBias: { value: .3 } };
    const U = XR.uniforms; if (material.userData.xr) return; material.userData.xr = 1;
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, U);
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform vec2 uXrTarget;\nuniform float uXrRadius, uXrSoft, uXrDepth, uXrDepthBias;\nfloat xrB(vec2 p){ int x=int(mod(p.x,4.0)); int y=int(mod(p.y,4.0)); int i=x+y*4; float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; for(int k=0;k<16;k++){ if(k==i) return (m[k]+0.5)/16.; } return 0.; }\nvoid main() {')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (uXrRadius > 0.5 && vViewPosition.z < uXrDepth - uXrDepthBias) { float d = distance(gl_FragCoord.xy, uXrTarget); float keep = smoothstep(uXrRadius - uXrSoft, uXrRadius, d); if (keep < xrB(gl_FragCoord.xy)) discard; }');
    };
    material.customProgramCacheKey = () => 'xray1'; material.needsUpdate = true;
  }
  function stepXray(S) {
    const U = XR.uniforms; if (!U) return; const T = S.THREE, R = S.renderer;
    let tgt = null; if (!S.walk && !S.recording && S.opt.walls !== 'down' && S.opt.xray !== false) { const id = S.drag ? S.drag.prim : (S.C.sel.size ? [...S.C.sel][0] : null), g = id && S.groups.get(id), it = id && S.items.get(id); if (g && it && it.d.kind !== 'wall' && it.d.kind !== 'open') tgt = new T.Vector3(g.position.x, g.position.y + Math.min(1.2, (it.d.h || 1) / 2), g.position.z); }
    // Nur aussparen, wenn eine Wand das Objekt wirklich verdeckt (sonst entstehen unnötige Punktmuster auf freien Wänden)
    if (tgt) { const now = performance.now(); if (!S.xrChk || now - S.xrChk.t > 120 || S.xrChk.id !== (S.C.sel.size ? [...S.C.sel][0] : null)) { const rc = new T.Raycaster(), cp = S.camera.position, dir = tgt.clone().sub(cp), dist = dir.length(); rc.set(cp, dir.normalize()); rc.far = Math.max(.1, dist - .25); const ws = S.walls.filter(w => !w.open && w.g.visible && w.g.scale.y > .3).map(w => w.g); S.xrChk = { t: now, id: S.C.sel.size ? [...S.C.sel][0] : null, hit: ws.length ? rc.intersectObjects(ws, true).some(h => h.object.isMesh) : false }; } if (!S.xrChk.hit) tgt = null; }
    const goal = tgt ? 150 * R.getPixelRatio() : 0; if (tgt) { const v = tgt.clone().applyMatrix4(S.camera.matrixWorldInverse); U.uXrDepth.value = -v.z; const sz = R.getDrawingBufferSize(new T.Vector2()); tgt.project(S.camera); U.uXrTarget.value.set((tgt.x * .5 + .5) * sz.x, (tgt.y * .5 + .5) * sz.y); }
    const nv = U.uXrRadius.value + (goal - U.uXrRadius.value) * .2; if (Math.abs(nv - U.uXrRadius.value) > .3) S.need = 2; U.uXrRadius.value = Math.abs(nv - goal) < .3 ? goal : nv;
  }
  PL3D.xrOff = () => { if (XR.uniforms) XR.uniforms.uXrRadius.value = 0; };

  // ───────── Zoomen zur Mausposition (r147 kann das noch nicht): Kamera und Ziel gleiten weich zum Punkt unter dem Zeiger ─────────
  function installZoom(S) {
    const T = S.THREE, dom = S.renderer.domElement, anchor = new T.Vector3(), rc = new T.Raycaster(); rc.params.Line.threshold = .01; let pending = 0;
    dom.addEventListener('wheel', e => {
      if (S.walk || e.altKey) return; e.stopImmediatePropagation(); if (S.camera.isOrthographicCamera) { e.preventDefault(); S.camera.zoom = Math.max(.05, Math.min(40, S.camera.zoom * Math.exp(-(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) * .0015))); S.camera.updateProjectionMatrix(); S.need = 2; return; }
      e.preventDefault(); const r = dom.getBoundingClientRect(); rc.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), S.camera);
      const h = rc.intersectObjects([...S.groups.values()], true).find(x => x.object.visible && !x.object.userData.beam); const p = new T.Vector3();
      if (h) anchor.copy(h.point); else if (rc.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p) && p.distanceTo(S.camera.position) < 400) anchor.copy(p); else anchor.copy(S.controls.target);
      pending += (e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) * .0015; S.fly = null;
    }, { passive: false, capture: true });
    S.zoomStep = dt => {
      if (Math.abs(pending) < 1e-4) { pending = 0; return; } const step = pending * (1 - Math.exp(-14 * dt)); pending -= step; let f = Math.exp(step);
      const c = S.camera, t = S.controls.target, dist = c.position.distanceTo(t), nd = Math.min(S.controls.maxDistance || 4000, Math.max(Math.max(.5, S.controls.minDistance || 0), dist * f)); f = nd / dist; if (f === 1) { pending = 0; return; }
      c.position.sub(anchor).multiplyScalar(f).add(anchor); t.sub(anchor).multiplyScalar(f).add(anchor); if (t.y < 0) t.y = 0; S.need = 2;
    };
  }
  PL3D.nav = { flyTo, viewDir, setOrtho, startWalk, stopWalk, refreshBar, setTool, closeMenu, menu, PRESETS };
  PL3D.use({
    open(S) {
      S.tool = 'select'; S.labels = new Map(); const lb = document.createElement('div'); lb.className = 'pl3-labels'; S.wrap.appendChild(lb); S.labelEl = lb;
      buildBar(S); buildCube(S); installZoom(S); S.walls.forEach(w => { w.g.traverse(m => { if (m.isMesh && m.material && !m.material.userData.xr) xrApply(S, m.material); }); }); if (S.opt.ortho) setOrtho(S, true);
      // Einflug beim Öffnen
      const c = center(S), r = radius(S), T = S.THREE; S.camera.position.copy(c.clone().add(new T.Vector3(r * .9, r * 2.2, r * 2.4))); flyTo(S, c.clone().add(new T.Vector3(r * .45, r * .9, r * 1.3)), c, 1.1);
      const cv = S.renderer.domElement; let look = null;
      cv.addEventListener('pointerdown', e => { if (!S.walk || e.button !== 0) return; look = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (!S.walk || !look) return; S.walk.yaw -= (e.clientX - look[0]) * .004; S.walk.pitch = Math.max(-1.3, Math.min(1.3, S.walk.pitch - (e.clientY - look[1]) * .004)); look = [e.clientX, e.clientY]; });
      cv.addEventListener('pointerup', () => { look = null; });
      cv.addEventListener('dblclick', e => {
        if (!S.walk) return; const r2 = cv.getBoundingClientRect(), v = new T.Vector2(((e.clientX - r2.left) / r2.width) * 2 - 1, -((e.clientY - r2.top) / r2.height) * 2 + 1), rc = new T.Raycaster(); rc.setFromCamera(v, S.camera);
        const h = rc.intersectObject(S.floor, false)[0]; if (h) { S.walk.pos.set(h.point.x, 1.7, h.point.z); PL3D.sfx && PL3D.sfx('drop'); }
      });
      S.wrap.addEventListener('pointerdown', e => { if (S.menu && !e.target.closest('.pl3-menu, .pl3-bar')) closeMenu(S); });
      if (S.opt.cutH) setSection(S, S.opt.cutH);
      S.onBlurWalk = () => { if (S.walk) S.walk.keys = {}; }; window.addEventListener('blur', S.onBlurWalk);
    },
    build(S) { S.walls.forEach(w => { w.cur = null; w.glass = false; w.g.traverse(m => { if (m.isMesh && m.material && !m.material.userData.xr) xrApply(S, m.material); }); }); if (S.labels) { S.labels.forEach(el => el.remove()); S.labels.clear(); } },
    opt(S, k) { S.need = 3; if (k === 'labels' || k === 'walls') refreshBar(S); },
    tick(S, dt) { S.zoomStep && S.zoomStep(dt); stepFly(S, dt); stepWalk(S, dt); stepDoors(S, dt); stepWalls(S, dt); stepXray(S); if (S.camera.isOrthographicCamera && !S.fly) syncOrtho(S); },
    after(S) { renderCube(S); stepLabels(S); },
    key(S, e) {
      const k = e.key, mod = e.ctrlKey || e.metaKey; if (S.drag && k !== 'Escape') return false;
      if (S.walk) { if (k === 'Shift') { S.walk.keys.shift = true; return true; } if ((k === 'm' || k === 'M') && !mod) { const cv = S.walk.mm; if (cv) { const on = cv.style.display === 'none'; cv.style.display = on ? '' : 'none'; try { localStorage.setItem('wawi_walk_map', on ? '1' : '0'); } catch (er) { } } return true; } if ((k === '+' || k === '=' || k === '-') && !mod && S.walk.mm) { S.walk.mmR = Math.max(6, Math.min(80, (S.walk.mmR || 16) * (k === '-' ? 1.25 : .8))); return true; } if ((k === 'r' || k === 'R') && !mod) { S.walk.sprint = !S.walk.sprint; try { localStorage.setItem('wawi_walk_sprint', S.walk.sprint ? '1' : '0'); } catch (er) { } walkHint(S); return true; } const m = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', arrowleft: 'a', d: 'd', arrowright: 'd', q: 'q', e: 'e' }[k.toLowerCase()]; if (m && !mod) { S.walk.keys[m] = true; S.walk.keys.shift = e.shiftKey; return true; } if (k === 'Escape' || k === 'g' || k === 'G') { stopWalk(S); return true; } return false; }
      if (mod || e.altKey) return false;
      if (k === 'Escape' && (S.menu || S.help)) { closeMenu(S); if (S.help) toggleHelp(S); return true; }
      if (k === '?') { toggleHelp(S); return true; }
      if (k === 'h' || k === 'H') { focusMode(S); return true; }
      if (k === 'g' || k === 'G') { startWalk(S); return true; }
      if (k === 'm' || k === 'M') { setTool(S, S.tool === 'measure' ? 'select' : 'measure'); return true; }
      if (k === 'v' || k === 'V') { setTool(S, 'select'); return true; }
      if (k === 'p' || k === 'P') { setOrtho(S, !S.camera.isOrthographicCamera); return true; }
      if (k === 'u' || k === 'U') { const i = WALLS.findIndex(w => w[0] === S.opt.walls); PL3D.setOpt('walls', WALLS[(i + 1) % WALLS.length][0]); PL3D.toast && PL3D.toast(WALLS[(i + 1) % WALLS.length][1]); refreshBar(S); return true; }
      if (k === 'l' || k === 'L') { PL3D.setOpt('labels', !S.opt.labels); return true; }
      if (k === 'b' || k === 'B') { PL3D.setOpt('beams', !S.opt.beams); return true; }
      if (k === 'n' || k === 'N') { if (!S.opt.show && !S.opt.beams) S.opt.beams = true; PL3D.setOpt('show', !S.opt.show); return true; }
      if (k === 'Home') { viewDir(S, [1, .9, 1]); return true; }
      if (k === 't' || k === 'T') { viewDir(S, [0, 1, 0]); return true; }
      const pi = PRESETS.findIndex(p => p[2] === k); if (pi > 0) { PRESETS[pi][3](S); return true; }
      return false;
    },
    keyup(S, e) { if (!S.walk) return;  if (e.key === 'Shift') { S.walk.keys.shift = false; return; } const m = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', arrowleft: 'a', d: 'd', arrowright: 'd', q: 'q', e: 'e' }[e.key.toLowerCase()]; if (m) S.walk.keys[m] = false; S.walk.keys.shift = e.shiftKey; },
    close(S) { if (S.cubeEl) S.cubeEl.remove(); if (S.focus) focusMode(S, false); window.removeEventListener('blur', S.onBlurWalk); if (S.cube) S.cube.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }
  });
})();
