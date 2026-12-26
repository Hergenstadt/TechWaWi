// 3D-Ansicht des Plans: Kern mit Modellen. Navigation, Bearbeiten und Export hängen sich über PL3D.use() ein (planner-3d-*.js).
// Auswahl, Ebene und Ebenen-Sichtbarkeit sind dieselben wie in 2D. Höhen kommen aus der Bibliothek (hz) und dem Feld z der Objekte.
(function () {
  const LAYER_COL = { ton: '#3b82f6', licht: '#f59e0b', video: '#a855f7', strom: '#ef4444', netzwerk: '#10b981', gelaende: '#94a3b8', buehne: '#64748b' };
  const DEF_H = 0.3;
  let S = null;

  const JS = {}; const loadJs = src => JS[src] || (JS[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.dataset.j = src; s.onload = res; s.onerror = () => { delete JS[src]; rej(new Error('Konnte ' + src + ' nicht laden')); }; document.head.appendChild(s); }));
  const isDark = host => { try { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(host).backgroundColor); return m ? (+m[1] * 299 + +m[2] * 587 + +m[3] * 114) / 1000 < 110 : false; } catch (e) { return false; } };

  // Möbel: Bauart und Höhe je Bibliotheks-Objekt. Bestuhlung (o.sb) wird separat aus dem Sitzplan gebaut.
  const FURN = { chair: { k: 'chair', h: .9 }, table: { k: 'table', h: .75 }, tableR: { k: 'round', h: .75 }, tableS: { k: 'round', h: 1.1, ped: 1 }, beerset: { k: 'beer', h: .78 }, sofa: { k: 'sofa', h: .8 }, bar: { k: 'bar', h: 1.05 } };
  const NOSHOW = new Set(['seatTotal', 'seatcut', 'escape', 'kTrasse']);

  // ───────── Standard-Modelle: je Leuchtenart ein Modell, Lautsprecher nach Maßen und Treiberbestückung ─────────
  // Sitzende Person (Front −z): Liste [Geometrie, Material, x, y, z] mit Becken, Ober-/Unterschenkeln, Knien, Schuhen, Rumpf, Hals, Kopf, Haaren, Armen und Händen
  function sitterParts(col, hairCol) {
    const T = THREE, M = c => new T.MeshStandardMaterial({ color: c, roughness: .85 }), pa = M('#2d3340'), cl = M(col), sk = M('#e0b48f'), sh = M('#1b1d22'), hr = M(hairCol || '#3b2a1e'), sc = (g, x, y, z) => g.scale(x, y, z) || g, list = [];
    const rz = g => { g.rotateX(Math.PI / 2); return g; };
    [-1, 1].forEach(s => { const x = s * .095;
      list.push([rz(new T.CylinderGeometry(.072, .056, .38, 12)), pa, x, .545, -.19], [new T.SphereGeometry(.056, 12, 9), pa, x, .52, -.38], [new T.CylinderGeometry(.052, .042, .44, 12), pa, x, .29, -.4], [sc(new T.SphereGeometry(.06, 12, 8), .9, .6, 1.9), sh, x, .045, -.47],
        [new T.SphereGeometry(.062, 12, 9), cl, s * .21, 1.06, .04], [new T.CylinderGeometry(.046, .042, .3, 10), cl, s * .21, .92, .04], [new T.SphereGeometry(.04, 10, 8), sk, s * .21, .76, .04], [rz(new T.CylinderGeometry(.04, .034, .3, 10)), sk, s * .17, .68, -.11], [sc(new T.SphereGeometry(.042, 10, 8), .8, 1, 1.15), sk, s * .15, .65, -.27]); });
    list.push([sc(new T.SphereGeometry(.14, 14, 10), 1.15, .75, .85), pa, 0, .56, .02], [new T.CylinderGeometry(.17, .14, .5, 16), cl, 0, .86, .06], [sc(new T.SphereGeometry(.17, 14, 10), 1.1, .35, .65), cl, 0, 1.08, .06], [new T.CylinderGeometry(.045, .05, .1, 10), sk, 0, 1.16, .06], [sc(new T.SphereGeometry(.1, 20, 14), .92, 1.12, 1), sk, 0, 1.28, .06], [sc(new T.SphereGeometry(.104, 16, 12), .96, .92, 1), hr, 0, 1.315, .078], [new T.SphereGeometry(.02, 8, 6), sk, 0, 1.26, -.04]);
    return list;
  }
  const FXH = { moving: .55, par: .3, blinder: .25, bar: .12, panel: .08, profile: .3, strobe: .2, ball: .5, follow: 1.4, laser: .25 };
  function fxKind(o, l) {
    const id = o.lib.toLowerCase(), nm = String(l.name || '').toLowerCase(), bs = String(l.base || '').toLowerCase(), t = id + ' ' + nm + ' ' + bs;
    if (l.layer !== 'licht' || l.tw || l.area || l.cls === 'tower' || l.cls === 'hoist' || l.cls === 'stand') return null;
    if (/pult|controller|wing|dimmer|node|splitter|rack|lcon|lstand|motor|hoistctl|nebel|fog|haze|co2|bubble|snow|confetti|fan\b/.test(t)) return null;
    if (/^mh/.test(id) || /^mh/.test(bs) || /scanner|moving|mover|pico|\bmh\b|bsw/.test(t)) return 'moving';
    if (/blinder|mole|duoblind/.test(id)) return 'blinder';
    if (/^par|^cob|^co6|^flat|^effect/.test(id) || /par ?64/.test(nm)) return 'par';
    if (/ledbar|tube|strip|pixel|^uv$|batten|cyc|pmb8/.test(id)) return 'bar';
    if (/panel/.test(id)) return 'panel';
    if (/profile|fresnel|^fres/.test(id)) return 'profile';
    if (/follow/.test(id)) return 'follow';
    if (/strobe|softbox/.test(id)) return 'strobe';
    if (/mirror|disco|lantern/.test(id)) return 'ball';
    if (/laser/.test(id)) return 'laser';
    return null;
  }
  const MATS = T => ({
    bk: new T.MeshStandardMaterial({ color: '#1b1d22', roughness: .6, metalness: .3 }), grille: new T.MeshStandardMaterial({ color: '#0c0d10', roughness: .8, metalness: .1 }),
    ring: new T.MeshStandardMaterial({ color: '#363a42', roughness: .5, metalness: .4 }), cone: new T.MeshStandardMaterial({ color: '#23262c', roughness: .7 }),
    lens: Object.assign(new T.MeshStandardMaterial({ color: '#e8f1ff', roughness: .2, emissive: new T.Color('#9ec5ff'), emissiveIntensity: .55 }), { userData: { eh: 0x9ec5ff, ei: .55 } }),
    warm: Object.assign(new T.MeshStandardMaterial({ color: '#fff1c2', roughness: .3, emissive: new T.Color('#fbbf24'), emissiveIntensity: .5 }), { userData: { eh: 0xfbbf24, ei: .5 } }),
    red: Object.assign(new T.MeshStandardMaterial({ color: '#ff5a4d', emissive: new T.Color('#ff3b30'), emissiveIntensity: .8 }), { userData: { eh: 0xff3b30, ei: .8 } }),
    steel: new T.MeshStandardMaterial({ color: '#9aa1ab', roughness: .35, metalness: .8 }), mirror: new T.MeshStandardMaterial({ color: '#d9dde3', roughness: .12, metalness: .95 })
  });
  // Baukasten: Meshes in eine Gruppe setzen, jedes trägt die Objekt-ID zum Anklicken
  function kit(T, P, id) {
    const put = (geo, m, x, y, z) => { const me = new T.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); me.userData.id = id; P.add(me); return me; };
    return { box: (m, sx, sy, sz, x, y, z) => put(new T.BoxGeometry(sx, sy, sz), m, x, y, z), cyl: (m, rt, rb, h, x, y, z, ax) => { const me = put(new T.CylinderGeometry(rt, rb, h, 24), m, x, y, z); if (ax === 'z') me.rotation.x = Math.PI / 2; if (ax === 'x') me.rotation.z = Math.PI / 2; return me; }, ball: (m, r, x, y, z) => put(new T.SphereGeometry(r, 20, 14), m, x, y, z), put };
  }
  // Bühnenpodeste wie im Verleih: Alu-Rahmen, schwarze Siebdruckplatte (Riser mit Teppich), runde Steckbeine Ø 48 mm, ab 60 cm Höhe Diagonalstreben.
  // Große Bühnen zeigen das 2 × 1-m-Raster als feine Fugen und haben Beine an jeder Modulecke.
  // Desktop-Hintergrund mit WaWi-Logo für alle Bildschirme (einmal erzeugt, geteilt)
  function wawiScreenMat(T) {
    if (!wawiScreenMat.m) {
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const cx = cv.getContext('2d');
      const draw = img => { const g = cx.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, '#0b1220'); g.addColorStop(.6, '#0e1726'); g.addColorStop(1, '#123049'); cx.fillStyle = g; cx.fillRect(0, 0, 640, 360);
        const r = cx.createRadialGradient(320, 170, 10, 320, 170, 260); r.addColorStop(0, 'rgba(34,211,238,.22)'); r.addColorStop(1, 'rgba(34,211,238,0)'); cx.fillStyle = r; cx.fillRect(0, 0, 640, 360);
        if (img) cx.drawImage(img, 255, 70, 130, 130); cx.fillStyle = '#e6edf5'; cx.font = '700 34px Inter,system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillText('TechWaWi', 320, 250);
        cx.fillStyle = 'rgba(15,23,38,.85)'; cx.fillRect(0, 330, 640, 30); cx.fillStyle = '#22d3ee'; cx.fillRect(8, 337, 16, 16); };
      draw(null); const tex = new T.CanvasTexture(cv); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      const im = new Image(); im.onload = () => { draw(im); tex.needsUpdate = true; if (window.PL3D && PL3D.redraw) PL3D.redraw(); }; im.src = '/icons/logo.svg?v=4';
      wawiScreenMat.m = new T.MeshBasicMaterial({ map: tex });
    }
    return wawiScreenMat.m;
  }
  // Schwarze Molton-Verkleidung rund um die Außenkante (nicht an Seiten, die nur Treppe/Rampe sind – das wird nicht unterschieden)
  function stageDeck(K, lib, w, dp, h, built, poly) {
    stageDeck0(K, lib, w, dp, h, built, poly);
    if (built || h < .12) return;
    const tp = Math.min(.022, h * .1), hs = h - tp - .002, mol = K.m('#050506', { roughness: 1, metalness: 0 }), o = .014;
    if (lib === 'deckR' && !(poly && poly.length > 2)) { const r = w / 2 + o; K.cyl(mol, r, r, hs, 0, hs / 2, 0); return; }
    const P = poly && poly.length > 2 ? poly.map(q => [q[0], q[1]]) : lib === 'deckT' ? [[-w / 2, dp / 2], [w / 2, dp / 2], [0, -dp / 2]] : [[-w / 2, -dp / 2], [w / 2, -dp / 2], [w / 2, dp / 2], [-w / 2, dp / 2]];
    const cx = P.reduce((s, q) => s + q[0], 0) / P.length, cz = P.reduce((s, q) => s + q[1], 0) / P.length;
    P.forEach((q, i) => { const e = P[(i + 1) % P.length], dx = e[0] - q[0], dz = e[1] - q[1], L = Math.hypot(dx, dz); if (L < .05) return; let nx = -dz / L, nz = dx / L; const mx = (q[0] + e[0]) / 2, mz = (q[1] + e[1]) / 2; if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
      const me = K.box(mol, L + .02, hs, .012, mx + nx * o, hs / 2, mz + nz * o); me.rotation.y = -Math.atan2(dz, dx); });
  }
  function stageDeck0(K, lib, w, dp, h, built, poly) {
    const alu = K.m('#b8bec7', { metalness: .75, roughness: .32 }), top = K.m(lib === 'riser' ? '#3b3f47' : '#26231f', { roughness: .85 }), leg = K.m('#2a2d33', { metalness: .55, roughness: .4 }), seam = K.m('#0f1012', { roughness: .9 });
    const fr = Math.min(.08, h * .35), tp = Math.min(.022, h * .1), lh = Math.max(.01, h - fr), R = .024;
    const legAt = (x, z) => K.cyl(leg, R, R, lh, x, lh / 2, z);
    const brace = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if (L < .05) return; const me = K.cyl(leg, .011, .011, L, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); me.quaternion.setFromUnitVectors(new me.up.constructor(0, 1, 0), new me.up.constructor(dx / L, dy / L, dz / L)); };
    if (poly && poly.length > 2) { // freie Form (Polygon): Rahmen + Platte; verbaut = massiver Körper, mobil = Beine entlang der Kante
      const ins = poly.map(q => [q[0], q[1]]);
      if (built) { const body = K.m('#9aa0a8', { roughness: .8 }), fas = K.m('#3b3f47', { roughness: .7 }); K.shape(body, ins, Math.max(.01, h - tp - .03), 0); K.shape(fas, ins, .03, h - tp - .03); K.edges(K.shape(top, ins, tp, h - tp), 0x55585e); return; }
      K.shape(alu, ins, fr, h - fr - tp); K.edges(K.shape(top, ins, tp, h - tp), 0x55585e);
      const n = ins.length, cx = ins.reduce((a, q) => a + q[0], 0) / n, cz = ins.reduce((a, q) => a + q[1], 0) / n, put = (x, z) => { const L = Math.hypot(cx - x, cz - z) || 1, k = Math.min(.1, L * .3) / L; legAt(x + (cx - x) * k, z + (cz - z) * k); };
      ins.forEach((q, i) => { const b = ins[(i + 1) % n], L = Math.hypot(b[0] - q[0], b[1] - q[1]), m = Math.max(1, Math.round(L / 2)); for (let j = 0; j < m; j++) put(q[0] + (b[0] - q[0]) * j / m, q[1] + (b[1] - q[1]) * j / m); }); return; }
    if (built && lib !== 'deckR' && lib !== 'deckT') { // fest verbaute Bühne: massiver Körper mit Blende, keine Fugen und Beine
      const body = K.m('#9aa0a8', { roughness: .8 }), fas = K.m('#3b3f47', { roughness: .7 }); K.box(body, w - .006, Math.max(.01, h - tp - .03), dp - .006, 0, (h - tp - .03) / 2, 0); K.box(fas, w - .002, .03, dp - .002, 0, h - tp - .015, 0); K.edges(K.box(top, w - .006, tp, dp - .006, 0, h - tp / 2, 0), 0x55585e); return; }
    if (lib === 'deckR') {
      const r = w / 2; K.cyl(alu, r, r, fr, 0, h - fr / 2 - tp / 2, 0); K.edges(K.cyl(top, r - .004, r - .004, tp, 0, h - tp / 2, 0), 0x55585e);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; legAt(Math.cos(a) * (r - .12), Math.sin(a) * (r - .12)); } legAt(0, 0); return;
    }
    if (lib === 'deckT') {
      const pts = [[-w / 2, dp / 2], [w / 2, dp / 2], [0, -dp / 2]]; K.shape(alu, pts.map(p => [p[0] * .995, p[1] * .995]), fr, h - fr - tp); K.edges(K.shape(top, pts, tp, h - tp), 0x55585e);
      [[-w / 2 + .14, dp / 2 - .07], [w / 2 - .14, dp / 2 - .07], [0, -dp / 2 + .16], [0, dp / 2 - .07]].forEach(p => legAt(p[0], p[1])); return;
    }
    // rechteckig: Rahmen, Platte, Fugen im 2 × 1-m-Raster, Beine an den Modulecken
    K.box(alu, w - .006, fr, dp - .006, 0, h - tp - fr / 2, 0); K.edges(K.box(top, w - .006, tp, dp - .006, 0, h - tp / 2, 0), 0x55585e);
    const nx = Math.max(1, Math.round(w / 2)), nz = Math.max(1, Math.round(dp / 1)), big = w > 2.2 || dp > 1.2;
    if (big) { for (let i = 1; i < nx; i++) K.box(seam, .008, .002, dp - .01, -w / 2 + i * w / nx, h + .001, 0); for (let j = 1; j < nz; j++) K.box(seam, w - .01, .002, .008, 0, h + .001, -dp / 2 + j * dp / nz); }
    const xs = [...Array(nx + 1).keys()].map(i => -w / 2 + i * w / nx), zs = [...Array(nz + 1).keys()].map(j => -dp / 2 + j * dp / nz), ins = (v, a) => Math.max(-a / 2 + .07, Math.min(a / 2 - .07, v));
    const many = (nx + 1) * (nz + 1) > 220; // sehr große Flächen: nur Randbeine, damit es flüssig bleibt
    xs.forEach((x, i) => zs.forEach((z, j) => { if (many && i && j && i < nx && j < nz) return; legAt(ins(x, w), ins(z, dp)); }));
    if (h >= .6) { // Diagonalstreben an den Außenseiten
      const yb = .12, yt = lh - .08;
      for (let i = 0; i < nx; i++) [-1, 1].forEach(s => { const z = s * (dp / 2 - .07); brace([ins(xs[i], w), yb, z], [ins(xs[i + 1], w), yt, z]); });
      for (let j = 0; j < nz; j++) [-1, 1].forEach(s => { const x = s * (w / 2 - .07); brace([x, yb, ins(zs[j], dp)], [x, yt, ins(zs[j + 1], dp)]); });
    }
  }
  // Lampen in Bodenlage (y nach oben, Front = −z). Hängende Geräte spiegelt der Aufrufer.
  function modelFixture(T, P, id, k, w, dp, h, lib) {
    const M = MATS(T), K = kit(T, P, id), r = Math.min(w, dp) / 2;
    const X = xmKit(T, P, id), dbl = (c, o) => X.m(c, Object.assign({ side: 'double' }, o || {}));
    if (k === 'moving') { // Moving Head: Sockel mit Griffen, Display, Anschlüssen; geschwungene Bügelarme mit Motorkappen; Kopf geneigt (Linse nach vorn oben) mit Rippenkühlkörper, Rückengriff, Frontring, Linsenkuppel, Reflektor und LED-Kranz
      const hr = r * .6, yh = h * .6, sk = X.m('#24272e', { roughness: .5, metalness: .35 }), gr = X.m('#101216', { roughness: .85 }), mc = X.m('#16181d', { roughness: .45, metalness: .5 });
      X.lathe(M.bk, [[0, 0], [r * .9, 0], [r * .96, h * .012], [r * .97, h * .07], [r * .86, h * .125], [r * .6, h * .15], [r * .3, h * .16], [0, h * .16]], 0, 0, 0, 48);
      X.torus(M.ring, r * .93, .003, 0, h * .04, 0, 'y'); X.torus(M.ring, r * .9, .003, 0, h * .1, 0, 'y');
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => X.cyl(gr, .014, .016, .012, sx * r * .66, .006, sz * r * .66)); // Gummifüße
      [-1, 1].forEach(sd => { X.box(M.bk, r * .42, h * .04, .026, 0, h * .09, sd * r * .93).rotation.y = 0; X.box(gr, r * .34, h * .014, .02, 0, h * .09, sd * r * .955); }); // Tragegriffe vorn/hinten
      X.box(M.lens, r * .3, .005, r * .16, r * .12, h * .163, r * .6); X.box(gr, r * .34, .002, r * .2, r * .12, h * .1615, r * .6); [0, 1, 2].forEach(i => X.cyl(M.steel, .007, .007, .008, -r * .28 + i * r * .13, h * .165, r * .6)); // Display und Taster
      X.cyl(mc, .022, .022, .016, -r * .3, h * .1, -r * .96, 'z'); X.cyl(mc, .022, .022, .016, -r * .5, h * .1, -r * .96, 'z'); X.box(gr, r * .16, h * .05, .012, r * .15, h * .09, -r * .97); // Anschlüsse hinten (Strom ein/aus, DMX)
      [-1, 1].forEach(sd => { const ax = sd * (hr + .035); // Bügelarm: Fuß, schlanker Arm mit Verjüngung, Motorgehäuse
        X.box(M.bk, .034, h * .22, Math.max(.09, hr * .85), ax, h * .2, 0); X.box(M.bk, .03, h * .42, Math.max(.07, hr * .6), ax, h * .43, 0); X.box(M.bk, .026, h * .16, Math.max(.06, hr * .5), ax, yh - h * .02, 0);
        X.cyl(sk, h * .095, h * .095, .04, sd * (hr + .06), yh, 0, 'x'); X.cyl(mc, h * .06, h * .06, .016, sd * (hr + .09), yh, 0, 'x'); X.cyl(M.steel, h * .026, h * .026, .006, sd * (hr + .1), yh, 0, 'x'); X.torus(M.ring, h * .095, .003, sd * (hr + .045), yh, 0, 'x'); });
      X.box(M.bk, hr * 2.1 + .1, h * .05, Math.max(.06, hr * .5), 0, h * .3, -hr * .3); // Querverbindung der Arme am Fuß
      const hd = X.group(0, yh, 0, 0), q = hd.k; hd.g.rotation.x = -.62; // Kopf: Achse = y (Linse oben), nach vorn geneigt
      q.lathe(X.m('#1d2026', { roughness: .5, metalness: .4, side: 'double' }), [[0, -h * .33], [hr * .45, -h * .325], [hr * .78, -h * .29], [hr * .95, -h * .22], [hr, -h * .14], [hr, h * .12], [hr * .96, h * .2], [hr * .93, h * .245], [hr * .9, h * .26]], 0, 0, 0, 48);
      for (let i = 0; i < 9; i++) q.torus(M.ring, hr * (1 + (i % 2) * .012), .0048, 0, -h * .22 + i * h * .034, 0, 'y'); // Kühlrippen
      q.torus(M.steel, hr * .93, .008, 0, h * .262, 0, 'y'); q.cyl(M.lens, hr * .86, hr * .86, .008, 0, h * .262, 0);
      q.lathe(X.m('#0f1115', { roughness: .35, metalness: .7, side: 'double' }), [[hr * .86, h * .26], [hr * .75, h * .22], [hr * .55, h * .18], [hr * .34, h * .16], [hr * .15, h * .152]], 0, 0, 0, 40); // Reflektor
      const dm = q.ball(M.lens, hr * .34, 0, h * .155, 0); dm.scale.y = .55; q.ball(M.warm, hr * .1, 0, h * .17, 0);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.cyl(M.warm, hr * .075, hr * .075, .005, Math.cos(a) * hr * .66, h * .243, Math.sin(a) * hr * .66); }
      [-1, 1].forEach(sd => { q.cyl(sk, h * .07, h * .07, .02, sd * (hr + .005), 0, 0, 'x'); q.cyl(M.steel, h * .035, h * .035, .006, sd * (hr + .018), 0, 0, 'x'); }); // Anbindung an die Arme
      q.tube ? q.tube(mc, [[0, -h * .3, hr * .55], [0, -h * .34, hr * .75], [0, -h * .2, hr * 1.02]], .007) : q.box(mc, .02, .04, .02, 0, -h * .25, hr * .85); // Rückengriff
      q.cyl(sk, hr * .3, hr * .3, .02, 0, -h * .335, 0); q.box(M.bk, hr * .25, .03, hr * .35, 0, -h * .345, 0);
    } else if (k === 'par') {
      // PAR: Gehäuse im U-Bügel mit Feststellknöpfen; flache LED-PARs mit sichtbaren LEDs, klassische PAR 64 als Kanne
      const flat = /^(flat|co6|par12|cob|effect|par2)/.test(lib || ''), R = r * .92, hh2 = flat ? h * .5 : h * .82, yc = h - hh2 / 2;
      K.cyl(M.bk, R * (flat ? 1 : .82), R, hh2, 0, yc, 0); K.cyl(M.ring, R * .96, R * .96, .008, 0, h + .001, 0);
      if (!flat) { for (let i = 0; i < 4; i++) X.torus(M.ring, R * (.86 - i * .015), .005, 0, yc - hh2 * .32 + i * hh2 * .2, 0, 'y'); X.lathe(dbl('#101216', { roughness: .5, metalness: .5 }), [[R * .82, h * .0], [R * .5, h * .1], [R * .3, h * .16]], 0, yc - hh2 / 2 - .0, 0, 28); X.torus(M.steel, R * .98, .006, 0, h + .003, 0, 'y'); }
      else { X.torus(M.ring, R * .98, .008, 0, h - .004, 0, 'y'); X.torus(M.steel, R * .9, .003, 0, h + .002, 0, 'y'); X.box(M.steel, .03, .012, .02, 0, .004, R * .9); X.cyl(M.steel, .008, .008, .02, R * .5, .008, R * .78); X.cyl(M.steel, .008, .008, .02, -R * .5, .008, R * .78); }
      if (flat) { const n = /par12|co6/.test(lib) ? 6 : 7; K.cyl(M.lens, R * .22, R * .22, .006, 0, h + .006, 0); for (let i = 0; i < n - 1; i++) { const a = i * Math.PI * 2 / (n - 1); K.cyl(M.lens, R * .2, R * .2, .006, Math.cos(a) * R * .55, h + .006, Math.sin(a) * R * .55); } }
      else K.cyl(M.lens, R * .78, R * .78, .01, 0, h + .004, 0);
      [-1, 1].forEach(s2 => { K.box(M.bk, .012, h * .62, Math.min(.05, R), s2 * (R + .012), h * .31 + .01, 0); K.cyl(M.ring, .018, .018, .02, s2 * (R + .026), yc, 0, 'x'); }); K.box(M.bk, R * 2.2, .012, Math.min(.06, R * 1.2), 0, .006, 0);
    } else if (k === 'blinder') {
      const bsw = /bsw/.test(lib || ''), duo = /duoblind/.test(lib || '');
      if (bsw || duo) { // Stairville BSW-350 (drei Lampen) und Duoblind 200 WW (zwei Lampen): Gehäuse, Reflektorringe, Frontgitter, Bügel
        const n = bsw ? 3 : 2, rr = Math.min(h * .4, w / n * .42); K.box(M.bk, w, h * .92, dp, 0, h * .5, 0);
        for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; K.cyl(M.ring, rr * 1.08, rr * 1.08, .014, x, h * .5, -dp / 2 - .006, 'z'); K.cyl(M.warm, rr * .9, rr * .9, .012, x, h * .5, -dp / 2 - .01, 'z'); K.box(M.bk, rr * 1.8, .006, .006, x, h * .5, -dp / 2 - .018); K.box(M.bk, .006, rr * 1.8, .006, x, h * .5, -dp / 2 - .018); }
        [-1, 1].forEach(s2 => K.box(M.bk, .012, h * 1.05, dp * .5, s2 * (w / 2 + .012), h * .5, 0)); for (let i = 0; i < 5; i++) K.box(M.ring, w * .7, .006, .006, 0, h * (.2 + i * .15), dp / 2 + .003);
      } else {
      K.box(M.bk, w, h, dp, 0, h / 2, 0);
      const n = w > .55 ? 4 : 2, rr = Math.min(h * .36, w / n * .4); for (let i = 0; i < n; i++) K.cyl(M.warm, rr, rr, .01, -w / 2 + (i + .5) * w / n, h / 2, -dp / 2 - .004, 'z'); }
    } else if (k === 'strobe' && lib === 'softbox') { // Softbox: Pyramidenstumpf mit weißem Diffusor
      const sb = new T.Mesh(new T.CylinderGeometry(Math.min(w, dp) * .7, Math.min(w, dp) * .2, h * .85, 4, 1, false), new T.MeshStandardMaterial({ color: '#1d1f24', roughness: .9 })); sb.rotation.y = Math.PI / 4; sb.position.y = h * .45; sb.userData.id = id; P.add(sb);
      K.box(M.lens, w * .96, .01, dp * .96, 0, h * .88, 0); K.box(M.bk, .12, .06, .12, 0, .03, 0);
    } else if (k === 'strobe') { // Strobe: Gehäuse, lange Blitzröhre hinter Glas, Kühlrippen, Bügel
      const hb = h * .8; K.box(M.bk, w * .92, hb, dp, 0, h - hb / 2, 0); K.box(M.lens, w * .82, .01, dp * .55, 0, h + .004, -dp * .05);
      for (let i = 0; i < 7; i++) K.box(M.ring, .008, hb * .7, .02, -w * .38 + i * w * .76 / 6, h - hb / 2, dp / 2 + .01);
      [-1, 1].forEach(s2 => K.box(M.bk, .012, h * .75, Math.min(.06, dp * .4), s2 * (w * .46 + .008), h * .4, 0)); K.box(M.bk, w * .95, .012, .05, 0, .006, 0);
    } else if (k === 'bar') { // LED-Bar: Gehäuse auf U-Bügel, sichtbare Einzel-LEDs je nach Typ
      const hb = h * .68, y1 = h - hb / 2, lensUv = new T.MeshStandardMaterial({ color: '#6d28d9', roughness: .25, emissive: new T.Color('#8b5cf6'), emissiveIntensity: .9 }); lensUv.userData = { eh: 0x7c3aed, ei: .7 };
      K.box(M.bk, w, hb, dp, 0, y1, 0); [-1, 1].forEach(s2 => K.box(M.ring, .012, hb * 1.02, dp * 1.02, s2 * (w / 2 + .006), y1, 0));
      [-1, 1].forEach(s2 => { K.box(M.bk, .01, h * .72, Math.min(.05, dp * .5), s2 * (w / 2 + .018), h * .36, 0); K.cyl(M.ring, .016, .016, .02, s2 * (w / 2 + .03), y1, 0, 'x'); });
      K.box(M.bk, w + .04, .012, Math.min(.05, dp * .5), 0, .006, 0);
      const top = h + .004;
      if (lib === 'uv') K.box(lensUv, w * .94, .008, dp * .5, 0, top, 0);
      else if (lib === 'pixel') { const n = Math.max(8, Math.round(w * 20)), c = w / n; for (let i = 0; i < n; i++) K.box(M.lens, c * .7, .006, dp * .6, -w / 2 + (i + .5) * c, top, 0); }
      else if (lib === 'batten' || lib === 'cyc') { const n = Math.max(2, Math.round(w * 4)), c = w / n; for (let i = 0; i < n; i++) { K.box(M.ring, c * .86, .01, dp * .8, -w / 2 + (i + .5) * c, top - .002, 0); K.box(M.lens, c * .7, .008, dp * .62, -w / 2 + (i + .5) * c, top + .002, lib === 'cyc' ? -dp * .08 : 0); } }
      else { const n = lib === 'pmb8' ? 8 : lib === 'strip' ? Math.max(4, Math.round(w * 10)) : Math.max(4, Math.round(w * 8)), c = w / n, rr = Math.min(dp * (lib === 'pmb8' ? .4 : .32), c * (lib === 'pmb8' ? .44 : .38)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * c; K.cyl(M.ring, rr * 1.15, rr * 1.15, .008, x, top - .003, 0); K.cyl(lib === 'strip' || lib === 'pmb8' ? M.warm : M.lens, rr, rr, .01, x, top + .002, 0); } }
    }
    else if (k === 'panel') { // Flächenleuchte: flaches Gehäuse, LED-Raster, Bügel
      const hb = h * .6, y1 = h - hb / 2; K.box(M.bk, w, hb, dp, 0, y1, 0); K.box(M.ring, w * .96, .004, dp * .96, 0, h + .001, 0);
      const n = Math.max(3, Math.min(8, Math.round(w * 12))), cx = w * .9 / n, cz = dp * .9 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K.box(M.lens, cx * .62, .005, cz * .62, -w * .45 + (i + .5) * cx, h + .004, -dp * .45 + (j + .5) * cz);
      [-1, 1].forEach(s2 => K.box(M.bk, .012, h * .7, .05, s2 * (w / 2 + .01), h * .35, 0)); K.box(M.bk, w + .03, .012, .05, 0, .006, 0);
    }
    else if (k === 'profile') { // Profilscheinwerfer: Gehäuse, Linsentubus mit Zoomring, Kühlrippen, Bügel, Schieberschlitz
      const br = Math.min(w * .4, Math.max(.04, (h - .06) / 2)), y0 = br + .05, g2 = X.group(0, y0, 0, 0); g2.g.rotation.x = -Math.PI / 2; const q = g2.k, L = dp * .9, sk = dbl('#1d2026', { roughness: .5, metalness: .4 }); // Achse y → −z (Front)
      q.lathe(sk, [[br * .5, -L / 2], [br * .96, -L / 2 + .02], [br * 1.06, -L * .3], [br * 1.06, L * .05], [br * .9, L * .12], [br * .75, L * .2], [br * .75, L * .5]], 0, 0, 0, 36);
      for (let i = 0; i < 6; i++) q.torus(M.ring, br * 1.07, .004, 0, -L * .42 + i * L * .05, 0, 'y');
      q.torus(M.steel, br * .78, .007, 0, L * .3, 0, 'y'); q.torus(M.steel, br * .78, .007, 0, L * .42, 0, 'y'); q.torus(M.ring, br * .78, .01, 0, L * .5, 0, 'y');
      q.cyl(M.lens, br * .7, br * .7, .008, 0, L * .5 - .004, 0); q.box(M.bk, br * 1.3, .008, .008, 0, L * .12, 0);
      q.box(M.bk, br * 1.7, L * .06, .008, 0, L * .0, br * 1.0 - .0); X.box(M.steel, .02, .01, .06, 0, y0 + br * 1.06, dp * .05);
      [-1, 1].forEach(sg => { X.box(M.bk, .016, y0 + br, .05, sg * (br + .016), (y0 + br) / 2, 0); X.cyl(M.steel, .016, .016, .02, sg * (br + .034), y0, 0, 'x'); }); X.box(M.bk, w * .5, .03, dp * .25, 0, .015, 0); X.box(M.ring, w * .4, .01, .03, 0, .035, dp * .1);
    } else if (k === 'follow') {
      const br = Math.min(dp * .3, .14), y0 = h - .25; K.cyl(M.bk, br, br * 1.1, w, 0, y0, 0, 'x'); K.cyl(M.lens, br * .85, br * .85, .01, -w / 2 - .003, y0, 0, 'x'); K.cyl(M.steel, .025, .025, y0 - br, 0, (y0 - br) / 2, 0);
      for (let i = 0; i < 3; i++) { const a = i * 2.094, lg = K.cyl(M.steel, .012, .012, .7, Math.cos(a) * .2, .17, Math.sin(a) * .2); lg.rotation.z = Math.cos(a) * .6; lg.rotation.x = -Math.sin(a) * .6; }
    } else if (k === 'ball') { K.ball(M.mirror, w / 2, 0, h / 2, 0); K.cyl(M.steel, .01, .01, .1, 0, h + .05, 0); }
    else if (k === 'laser') { K.box(M.bk, w, h, dp, 0, h / 2, 0); K.cyl(M.red, .02, .02, .012, 0, h * .6, -dp / 2 - .005, 'z'); }
  }
  // Lautsprecher nach Maßen und Treibern (Front = −z): Säule, Top, Subwoofer, Monitor-Keil
  function modelSpeaker(T, P, id, m, w, dp, h) {
    const M = MATS(T), K = kit(T, P, id), drv = String(m.drv || ''), mm = /(\d+)\s*×\s*(\d+(?:,\d+)?)"/.exec(drv) || /^(\d+(?:,\d+)?)"/.exec(drv), n = mm ? (mm.length > 2 ? +mm[1] : 1) : 1, dia = mm ? parseFloat(String(mm.length > 2 ? mm[2] : mm[1]).replace(',', '.')) * .0254 : .25, hf = /\+/.test(drv), col = h > 1.6 * w, sub = m.t === 'sub', mon = m.t === 'mon';
    const bodyM = new T.MeshStandardMaterial({ color: '#16171b', roughness: .75, metalness: .1 }), X = xmKit(T, P, id), dbl = (c, o) => X.m(c, Object.assign({ side: 'double' }, o || {}));
    const perf = X.tex(256, 256, (g, W, H) => { g.fillStyle = '#121317'; g.fillRect(0, 0, W, H); g.fillStyle = '#41454d'; for (let y = 4; y < H; y += 8) for (let x = ((y / 8) % 2) * 4 + 2; x < W; x += 8) { g.beginPath(); g.arc(x, y, 1.7, 0, 6.3); g.fill(); } }, { roughness: .55, metalness: .5 });
    const rub = X.m('#08090a', { roughness: .95 }), crn = X.m('#2d3037', { roughness: .5, metalness: .6 });
    // Treiber: Korb-Ring, Sicke (Torus), Konus als Drehkörper mit Staubkappe
    const woofer = (K2, x, y, z, wd, ax) => { const q = K2.group(x, y, z, 0); q.g.rotation.x = -Math.PI / 2; const k2 = q.k, R = wd / 2;
      k2.torus(M.ring, R, wd * .035, 0, 0, 0, 'y'); k2.torus(X.m('#0b0c0e', { roughness: .9 }), R * .86, wd * .03, 0, .004, 0, 'y');
      k2.lathe(dbl('#2b2e35', { roughness: .8 }), [[R * .82, .004], [R * .5, -wd * .05], [R * .18, -wd * .13]], 0, 0, 0, 36);
      k2.ball(X.m('#3b3f48', { roughness: .6, metalness: .4 }), R * .17, 0, -wd * .09, 0).scale.y = .55; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k2.cyl(M.steel, .004, .004, .012, Math.cos(a) * R * .98, .002, Math.sin(a) * R * .98); } return q; };
    if (mon) { // Bühnenmonitor: Keilgehäuse, Schlitz-Gitter, Treiber, Hochtonhorn, Griffmulde, Kantenschutz, Gummifüße
      const sh = new T.Shape(); sh.moveTo(-dp / 2, 0); sh.lineTo(dp / 2, 0); sh.lineTo(dp / 2, h); sh.lineTo(-dp / 2, h * .4); sh.closePath();
      const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0); const me = new T.Mesh(g, bodyM); me.userData.id = id; P.add(me);
      X.edges(me, 0x050506); const ang = Math.atan((h * .6) / dp), d = Math.min(dia, w * .8);
      const sl = X.group(0, h * .7, 0, 0); sl.g.rotation.x = -ang; const sk = sl.k;
      sk.box(perf, w * .94, .006, dp * .93 / Math.cos(ang) , 0, .002, 0); 
      
      [-1, 1].forEach(sd => { K.box(crn, .03, .03, .03, sd * (w / 2 - .005), .015, dp / 2 - .02); K.box(rub, .05, .012, .08, sd * (w / 2 - .06), .006, -dp / 2 + .08); K.box(rub, .05, .012, .08, sd * (w / 2 - .06), .006, dp / 2 - .08); K.box(rub, .01, h * .18, .1, sd * (w / 2 + .002), h * .45, dp * .08); });
      return;
    }
    const rw = sub ? w : w * .72, sh = new T.Shape(); sh.moveTo(-w / 2, -dp / 2); sh.lineTo(w / 2, -dp / 2); sh.lineTo(rw / 2, dp / 2); sh.lineTo(-rw / 2, dp / 2); sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, h, 0); const me = new T.Mesh(g, bodyM); me.userData.id = id; P.add(me); X.edges(me, 0x050506);
    K.box(perf, w * .94, h * .94, .008, 0, h / 2, -dp / 2 - .004); K.box(X.m('#0b0c0e'), w * .96, .008, .012, 0, h * .975, -dp / 2 - .006); K.box(X.m('#0b0c0e'), w * .96, .008, .012, 0, h * .025, -dp / 2 - .006);
    const wd = Math.min(dia, w * .88, sub ? h * .9 : 9), driver = () => { /* Membranen liegen hinter dem Gitter und sind nicht sichtbar */ };
    // Kanten, Füße, Seitengriffe, Rigging-Schienen, Anschlussfeld
    const cw = Math.max(.03, Math.min(.06, w * .06)); [-1, 1].forEach(sd => [0, 1].forEach(t => { K.box(crn, cw, cw, cw, sd * (w / 2 - cw / 2 + .002), t ? h - cw / 2 : cw / 2, -dp / 2 + cw / 2); K.box(crn, cw, cw, cw, sd * (rw / 2 - cw / 2 + .002), t ? h - cw / 2 : cw / 2, dp / 2 - cw / 2); }));
    [-1, 1].forEach(sd => { K.box(rub, .05, .014, .06, sd * (w / 2 - .06), -.006, -dp / 2 + .08); K.box(rub, .05, .014, .06, sd * (rw / 2 - .06), -.006, dp / 2 - .08); });
    const hz = sub ? .24 : .14, hy = h * (sub ? .55 : .62); [-1, 1].forEach(sd => { const hx = sd * ((w + rw) / 4); K.box(X.m('#08090a'), .012, .05, hz, hx + sd * .003, hy, 0); X.tube(M.steel, [[hx + sd * .01, hy - .02, -hz / 2 + .02], [hx + sd * .032, hy, -hz / 2 + .04], [hx + sd * .032, hy, hz / 2 - .04], [hx + sd * .01, hy - .02, hz / 2 - .02]], .006); });
    if (!sub && !col) [-1, 1].forEach(sd => { const rx = sd * (w / 2 + rw / 2) / 2; K.box(M.steel, .004, h * .7, .014, rx + sd * .004, h * .5, -dp * .15); K.cyl(M.steel, .006, .006, .016, rx + sd * .004, h * .88, -dp * .15, 'z'); K.cyl(M.steel, .006, .006, .016, rx + sd * .004, h * .12, -dp * .15, 'z'); });
    K.box(X.m('#1f2228'), Math.min(.16, rw * .5), Math.min(.1, h * .3), .006, 0, h * .5, dp / 2 + .003); X.cyl(M.steel, .012, .012, .01, -rw * .12, h * .5, dp / 2 + .008, 'z'); X.cyl(M.steel, .012, .012, .01, rw * .12, h * .5, dp / 2 + .008, 'z');
    if (sub) { for (let i = 0; i < n; i++) driver(n > 1 ? -w / 2 + (i + .5) * w / n : 0, h / 2); [-1, 1].forEach(s => K.cyl(M.steel, .02, .02, .03, s * w * .2, h + .015, 0)); X.box(X.m('#cbd0d8', { metalness: .8 }), .06, .012, .004, w * .3, h * .1, -dp / 2 - .012); }
    else {
      const slots = n + (hf ? 1 : 0), hi = hf ? (col ? Math.floor(slots / 2) : slots - 1) : -1;
      for (let i = 0; i < slots; i++) { const y = h * (i + .5) / slots; if (i === hi) { /* Hochtonhorn hinter dem Gitter */ } else driver(0, y); }
      if (col) { K.box(M.ring, w * .4, .02, .1, 0, h + .005, 0); K.box(M.ring, w * .4, .02, .1, 0, -.005 + .02, 0); }
      X.box(X.m('#cbd0d8', { metalness: .8 }), w * .16, .012, .004, w * .3, h * .06, -dp / 2 - .012);
    }
  }

  // ───────── Geräte: Pulte, Racks, Laptops, Bildschirme, Beamer, Kameras, Effektgeräte, PA-Kisten ─────────
  const DEV = {
    foh: ['console', .25], mixD: ['console', .22], mixC: ['console', .2], mixR: ['console', .2], sq5: ['console', .2], si16: ['console', .2], si24: ['console', .2], x32: ['console', .2], xen1202: ['console', .12], lcon: ['console', .2], lconW: ['console', .2], lconC: ['console', .12], lightDesk: ['console', .2], lightWing: ['console', .1], vcon: ['console', .2], vmix: ['console', .12], midictl: ['console', .05], streamdeck: ['console', .03], streamdeckxl: ['console', .03],
    rack: ['rack', .9], ampRack: ['rack', .9], wlrack: ['rack', .3], iem: ['rack', .3], stagebox: ['rack', .3], ab168: ['rack', .2], x32rack: ['rack', .15], headAmp: ['rack', .05], intercom: ['rack', .1], multi: ['rack', .25], node: ['rack', .08], dmxSplit: ['rack', .05], dimmer: ['rack', .5], dim1: ['rack', .05], dim2: ['rack', .05], dim4: ['rack', .05], hdmiMat: ['rack', .05], hdmiExt: ['rack', .03], capture: ['rack', .03], ingest: ['rack', .3], server: ['rack', .3], itwo: ['rack', .06], saffire6: ['rack', .05],
    notebook: ['laptop', .03], macbook: ['laptop', .02], tablet: ['tablet', .01], pcTower: ['tower', .45], mserver: ['tower', .45], kbm: ['kbm', .02],
    monitor24: ['monitor', .45], monitor27: ['monitor', .45], monitor32: ['monitor', .45], monitor42: ['monitor', .6], fieldMon: ['monitor', .13], prompter: ['monitor', .5], tv: ['tvwall', .75, .9], tvS: ['tvcart', .75], led: ['ledwall', 2.25], ledWall3: ['ledwall', 3], ledFloor: ['ledfloor', .1], screen: ['projscreen', 1.7, 1.2],
    proj: ['proj', .17], epsonL570: ['proj', .17],
    camS: ['camstudio', 1.6], cam: ['camtripod', 1.5], tripodCam: ['camtripod', 1.6], camP: ['camptz', .25], ptzCeil: ['camdome', .22], camE: ['cameng', .3], gopro: ['camsmall', .06], osmo: ['camsmall', .06], webcam: ['camsmall', .05], goproM: ['camsmall', .1], cam360: ['cam360', .1], mirrorless: ['cammirror', .12], cine: ['camcine', .3], gimbalCam: ['camgimbal', .4], slider: ['camslider', .3], dolly: ['camdolly', 1], jib: ['camjib', 2.2], vtx: ['vtx', .12],
    fog: ['machine', .3], haze: ['machine', .32], hazer: ['machine', .35], hazerCase: ['machine', .5], fogger: ['machine', .28], fogLow: ['machine', .5], fogJet: ['machine', .35], bubble: ['machine', .3], snow: ['machine', .3], co2: ['cannon', .25], confetti: ['cannon', .5], fan: ['fan', .45],
    pa: ['spk', .8], sub: ['spk', .6], array: ['spk', .35], wedge: ['spk', .35], side: ['spk', .9], column: ['spk', 1.2], pa2: ['spk', .4], sub2: ['spk', .6], delay: ['spk', .5], topS: ['spk', .4], topL: ['spk', .7], floorM: ['spk', .35], subCard: ['spk', .55]
  };
  const PSPK = { pa: { t: 'top', drv: '1 × 15" + 1,4"' }, sub: { t: 'sub', drv: '1 × 18"' }, array: { t: 'top', drv: '2 × 8" + 1"' }, wedge: { t: 'mon', drv: '1 × 12" + 1"' }, side: { t: 'top', drv: '1 × 15" + 1,4"' }, column: { t: 'top', drv: '4 × 4"' }, pa2: { t: 'top', drv: '1 × 8" + 1"' }, sub2: { t: 'sub', drv: '2 × 18"' }, delay: { t: 'top', drv: '1 × 12" + 1"' }, topS: { t: 'top', drv: '1 × 8" + 1"' }, topL: { t: 'top', drv: '1 × 15" + 1,4"' }, floorM: { t: 'mon', drv: '1 × 12" + 1"' }, subCard: { t: 'sub', drv: '2 × 18"' } };
  function modelDevice(T, P, id, k, w, dp, h, lib, roof, oo) {
    const M = MATS(T), K = kit(T, P, id), mt = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .25 }, o || {})), sil = mt('#c3c7cf', { metalness: .6 }), wh = mt('#e9ebee'), glass = Object.assign(mt('#0d1b2e', { emissive: new T.Color('#1d4ed8'), emissiveIntensity: .35, roughness: .2 }), { userData: { eh: 0x1d4ed8, ei: .35 } }), cb = mt('#2a2d34');
    const wedgeTop = (hb, hf, flip) => { const sh = new T.Shape(); sh.moveTo(-dp / 2, 0); sh.lineTo(dp / 2, 0); sh.lineTo(dp / 2, flip ? hf : hb); sh.lineTo(-dp / 2, flip ? hb : hf); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0); const me = new T.Mesh(g, cb); me.userData.id = id; P.add(me); };
    if (k === 'console') {
      const hf = h * .5, ang = Math.atan((h - hf) / dp); wedgeTop(h, hf, true); // Bedienseite (niedrig) liegt bei +z, wie in der 2D-Ansicht unten
      const sg = new T.Group(); sg.position.set(0, (h + hf) / 2, 0); sg.rotation.x = ang; P.add(sg); const Ks = kit(T, sg, id), n = Math.max(3, Math.min(32, Math.round(w / .05)));
      for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; Ks.box(sil, w / n * .5, .012, dp * .22, x, .006, dp * .3); Ks.cyl(i % 2 ? cb : wh, .009, .009, .012, x, .006, 0); Ks.cyl(mt('#8b929c'), .009, .009, .012, x, .006, -dp * .2); }
      if (w > .5 && dp > .3) Ks.box(glass, w * .28, .004, dp * .26, -w * .3, .004, -dp * .3);
    } else if (k === 'rack') {
      K.box(cb, w, h, dp, 0, h / 2, 0); const n = Math.max(1, Math.round(h / .045)); for (let i = 1; i < n && i < 24; i++) K.box(mt('#444a54'), w * .9, .004, .004, 0, i * h / n, -dp / 2 - .002);
      [-1, 1].forEach(s => K.box(mt('#1b1d22'), .02, h, .006, s * (w / 2 - .012), h / 2, -dp / 2 - .003)); K.cyl(M.lens, .006, .006, .004, w * .3, h * .85, -dp / 2 - .004, 'z');
    } else if (k === 'laptop') {
      K.box(sil, w, .018, dp * .95, 0, .009, 0); K.box(mt('#20232a'), w * .86, .004, dp * .4, 0, .02, dp * .12);
      const sg = new T.Group(); sg.position.set(0, .018, -dp / 2 + .01); sg.rotation.x = -.26; P.add(sg); const Ks = kit(T, sg, id), L = dp * .9; Ks.box(sil, w * .98, L, .01, 0, L / 2, 0); Ks.box(wawiScreenMat(T), w * .92, L * .9, .004, 0, L / 2, .006);
    } else if (k === 'tablet') { K.box(sil, w, .008, dp, 0, .004, 0); K.box(wawiScreenMat(T), w * .94, .003, dp * .92, 0, .0095, 0); }
    else if (k === 'tower') { K.box(cb, w, h, dp, 0, h / 2, 0); K.box(mt('#15171b'), w * .9, h * .85, .006, 0, h / 2, -dp / 2 - .003); K.cyl(M.lens, .01, .01, .004, 0, h * .85, -dp / 2 - .007, 'z'); }
    else if (k === 'kbm') { K.box(cb, w * .75, .014, dp * .9, -w * .1, .007, 0); K.box(mt('#555b66'), w * .7, .004, dp * .7, -w * .1, .016, 0); K.box(cb, .06, .03, .1, w * .38, .015, 0); }
    else if (k === 'monitor' || k === 'tvwall' || k === 'tvcart' || k === 'ledwall' || k === 'projscreen') {
      const fz = k === 'monitor' || k === 'tvcart' ? -1 : 1, H = k === 'monitor' ? w * .57 : k === 'tvwall' || k === 'tvcart' ? Math.min(h, w * .5625) : h, th = k === 'ledwall' ? .12 : k === 'monitor' ? .03 : .05, y0 = k === 'monitor' ? .1 + (w > .85 ? .1 : 0) : k === 'tvcart' ? 1 : 0, scr = k === 'projscreen' ? wh : wawiScreenMat(T);
      K.box(cb, w, H, th, 0, y0 + H / 2, 0); K.box(scr, w - (k === 'ledwall' ? .02 : .04), H - (k === 'ledwall' ? .02 : .04), .006, 0, y0 + H / 2, -fz * (th / 2 + .003));
      if (k === 'ledwall') { const n = Math.max(0, Math.min(14, Math.round(w / .5) - 1)); for (let i = 1; i <= n; i++) K.box(cb, .006, H, .008, -w / 2 + i * w / (n + 1), H / 2, -th / 2 - .005); }
      if (k === 'monitor') { K.box(cb, .05, y0, .03, 0, y0 / 2, fz * th); K.box(cb, Math.min(.22, w * .5), .012, Math.min(.18, dp), 0, .006, fz * th); }
      if (k === 'tvcart') { K.cyl(sil, .03, .03, 1, 0, .5, fz * th); K.box(cb, w * .6, .05, dp * .8, 0, .025, 0); }
    } else if (k === 'ledfloor') { K.box(cb, w, h, dp, 0, h / 2, 0); K.box(glass, w - .04, .004, dp - .04, 0, h + .002, 0); }
    else if (k === 'proj') {
      K.box(wh, w, h, dp, 0, h / 2, 0); K.cyl(cb, Math.min(h * .32, .07), Math.min(h * .32, .07), .06, w * .12, h * .5, -dp / 2 - .02, 'z'); K.cyl(M.lens, Math.min(h * .22, .05), Math.min(h * .22, .05), .01, w * .12, h * .5, -dp / 2 - .05, 'z'); K.box(mt('#c3c7cf'), w * .3, .004, dp * .3, -w * .25, h + .002, dp * .1);
    } else if (/^cam|^vtx/.test(k)) {
      // Kameramodell je nach gewähltem Sensorformat in der Kamerasicht: iPhone, Videokamera (Super 35) oder spiegellose Vollformat/APS-C-Kamera
      const camStyle = oo && oo.cf === 'iph' ? 'phone' : oo && oo.cf === 's35' ? 'video' : 'mirror';
      const body = (x, y, z, s, KK) => { KK = KK || K; const q = s / .8;
        if (camStyle === 'phone') { const fr = mt('#2b2f36', { metalness: .6, roughness: .35 }); KK.box(fr, .15 * q, .074 * q, .008 * q, x, y, z); KK.box(glass, .142 * q, .066 * q, .002, x, y, z + .005 * q); KK.box(mt('#1b1f25', { metalness: .5 }), .036 * q, .036 * q, .004 * q, x - .05 * q, y + .016 * q, z - .006 * q); [[-.006, .006], [.006, .006], [0, -.008]].forEach(([dx, dy]) => KK.cyl(M.lens, .009 * q, .009 * q, .003 * q, x - .05 * q + dx * q, y + .016 * q + dy * q, z - .009 * q, 'z')); KK.box(cb, .03 * q, .02 * q, .03 * q, x, y - .05 * q, z + .02 * q); return; }
        if (camStyle === 'mirror') { KK.box(cb, .14 * q, .09 * q, .065 * q, x, y, z); KK.box(cb, .035 * q, .09 * q, .04 * q, x + .05 * q, y, z - .03 * q); KK.box(cb, .05 * q, .035 * q, .05 * q, x, y + .06 * q, z + .005 * q); KK.cyl(mt('#2a2d33', { metalness: .5 }), .034 * q, .034 * q, .012 * q, x, y, z - .038 * q, 'z'); KK.cyl(cb, .031 * q, .031 * q, .08 * q, x, y, z - .08 * q, 'z'); KK.cyl(M.lens, .027 * q, .027 * q, .006, x, y, z - .122 * q, 'z'); KK.box(glass, .07 * q, .006, .045 * q, x, y + .047 * q, z + .02 * q); return; }
        KK.box(cb, .13 * s, .15 * s, .3 * s, x, y, z); KK.cyl(cb, .06 * s, .07 * s, .2 * s, x, y, z - .25 * s, 'z'); KK.cyl(M.lens, .05 * s, .05 * s, .01, x, y, z - .36 * s, 'z'); KK.box(glass, .1 * s, .005, .13 * s, x, y + .08 * s, z + .05 * s); KK.box(cb, .03 * s, .06 * s, .16 * s, x, y + .1 * s, z - .02 * s); };
      if (k === 'camstudio') { K.cyl(cb, Math.min(w, dp) * .42, Math.min(w, dp) * .42, .08, 0, .04, 0); K.cyl(sil, .05, .05, h * .55, 0, h * .35, 0); const hd = new T.Group(); hd.position.set(0, h * .72, 0); hd.rotation.order = 'YXZ'; hd.rotation.x = (+(oo && oo.tilt) || 0) * Math.PI / 180; hd.userData.camHead = 1; P.add(hd); body(0, 0, 0, h / 1.6 * .8, kit(T, hd, id)); }
      else if (k === 'camtripod') { for (let i = 0; i < 3; i++) { const a = i * 2.094, lg = K.cyl(cb, .012, .012, h * .7, Math.cos(a) * .22, h * .33, Math.sin(a) * .22); lg.rotation.z = Math.cos(a) * .3; lg.rotation.x = -Math.sin(a) * .3; } K.cyl(sil, .04, .04, .06, 0, h * .7, 0); const hd = new T.Group(); hd.position.set(0, h * .82, 0); hd.rotation.order = 'YXZ'; hd.rotation.x = (+(oo && oo.tilt) || 0) * Math.PI / 180; hd.userData.camHead = 1; P.add(hd); body(0, 0, 0, h / 1.9, kit(T, hd, id)); }
      else if (k === 'camptz') { K.box(wh, w, h * .65, dp, 0, h * .33, 0); K.cyl(cb, h * .28, h * .28, .02, 0, h * .4, -dp / 2 - .005, 'z'); K.cyl(M.lens, h * .16, h * .16, .01, 0, h * .4, -dp / 2 - .02, 'z'); }
      else if (k === 'camdome') { K.ball(cb, Math.min(w, dp) * .45, 0, h * .5, 0); K.cyl(M.lens, h * .16, h * .16, .01, 0, h * .4, -Math.min(w, dp) * .42, 'z'); K.cyl(cb, .06, .06, .03, 0, h - .015, 0); }
      else if (k === 'cameng') { K.box(cb, w * .35, h * .8, dp * .75, 0, h * .45, dp * .1); K.cyl(cb, h * .38, h * .42, dp * .3, 0, h * .5, -dp * .35, 'z'); K.cyl(M.lens, h * .3, h * .3, .01, 0, h * .5, -dp * .5, 'z'); K.box(cb, .05, .05, dp * .25, w * .1, h * .9, -dp * .05); K.box(mt('#e5e7eb'), w * .35, .015, dp * .2, 0, h * .88, dp * .35); }
      else if (k === 'camsmall' || k === 'vtx') { K.box(cb, w, h, dp, 0, h / 2, 0); if (k === 'vtx') { K.cyl(sil, .006, .006, .12, -w * .25, h + .06, 0); K.cyl(sil, .006, .006, .12, w * .25, h + .06, 0); } else K.cyl(M.lens, Math.min(h * .32, w * .3), Math.min(h * .32, w * .3), .008, 0, h * .5, -dp / 2 - .004, 'z'); }
      else if (k === 'cam360') { K.cyl(cb, w * .4, w * .4, h * .9, 0, h / 2, 0); [-1, 1].forEach(s => K.ball(M.lens, w * .2, 0, h * .55, s * w * .34)); }
      else if (k === 'cammirror') { K.box(cb, w, h, dp * .5, 0, h / 2, dp * .2); K.cyl(cb, h * .38, h * .4, dp * .5, 0, h * .46, -dp * .15, 'z'); K.cyl(M.lens, h * .3, h * .3, .006, 0, h * .46, -dp * .41, 'z'); K.box(cb, w * .3, h * .25, dp * .22, 0, h + .02, dp * .22); }
      else if (k === 'camcine') { K.box(cb, w * .3, h * .5, dp * .5, 0, h * .3, dp * .2); K.cyl(cb, h * .25, h * .25, dp * .6, 0, h * .35, -dp * .3, 'z'); K.box(cb, w * .35, h * .45, .05, 0, h * .35, -dp * .62); K.cyl(M.lens, h * .22, h * .22, .01, 0, h * .35, -dp * .66, 'z'); K.box(cb, .03, .12, dp * .3, 0, h * .6, dp * .15); }
      else if (k === 'camgimbal') { K.cyl(cb, .02, .02, h * .55, 0, h * .28, dp * .4); K.box(cb, w * .6, .02, dp * .5, 0, h * .6, 0); body(0, h * .75, 0, h / 3.2); }
      else if (k === 'camslider') { K.box(sil, w, .03, dp, 0, h * .5, 0); [-1, 1].forEach(s => K.cyl(sil, .015, .015, h * .5, s * w * .4, h * .25, 0)); K.box(cb, .1, .04, dp * .8, 0, h * .55, 0); body(0, h * .8, 0, h / 2.4); }
      else if (k === 'camdolly') { [-1, 1].forEach(s => K.box(sil, w, .04, .05, 0, .02, s * dp * .35)); K.box(cb, 1, .06, .8, 0, .09, 0); K.cyl(sil, .05, .05, h * .5, 0, h * .35, 0); body(0, h * .72, 0, .9); }
      else if (k === 'camjib') { K.cyl(cb, .35, .4, .1, 0, .05, 0); K.cyl(sil, .05, .05, h * .6, 0, h * .3, 0); K.box(sil, w, .06, .06, 0, h * .62, 0).rotation.z = .12; K.box(cb, .25, .25, .25, w * .45, h * .55, 0); body(-w * .48, h * .73, 0, .8); }
    } else if (k === 'machine') { // Nebel-/Haze-/Effektgeräte: Gehäuse mit Lüftungsschlitzen, Düse, Tragegriff, Statusanzeige
      const body = mt(/Low/.test(lib) ? '#1f2937' : '#2d323a', { roughness: .55 }), case_ = /Case/.test(lib);
      K.box(body, w, h * .88, dp, 0, h * .44, 0); [-1, 1].forEach(s => { for (let i = 0; i < 5; i++) K.box(cb, .004, h * .4, dp * .06, s * (w / 2 + .002), h * .45, -dp * .3 + i * dp * .15); });
      if (!case_) { K.box(sil, .02, h * .14, .02, -w * .3, h * .93, 0); K.box(sil, .02, h * .14, .02, w * .3, h * .93, 0); K.cyl(sil, .012, .012, w * .62, 0, h, 0, 'x'); }
      else [-1, 1].forEach(s => K.box(sil, .03, h * .9, .03, s * (w / 2 - .015), h * .44, -dp / 2 + .015));
      if (/Jet/.test(lib)) { K.cyl(cb, h * .2, h * .26, dp * .35, 0, h * .5, -dp / 2 - dp * .17, 'z'); K.cyl(M.ring, h * .16, h * .16, .01, 0, h * .5, -dp / 2 - dp * .35, 'z'); }
      else if (/Low/.test(lib)) { K.box(cb, w * .7, h * .22, .04, 0, h * .18, -dp / 2 - .02); K.box(mt('#94a3b8'), w * .12, h * .25, dp * .25, w * .3, h * .9 + h * .12, dp * .1); }
      else if (/bubble/.test(lib)) { K.cyl(cb, h * .3, h * .3, .04, 0, h * .5, -dp / 2 - .02, 'z'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; K.cyl(M.ring, .006, .006, .05, Math.cos(a) * h * .22, h * .5 + Math.sin(a) * h * .22, -dp / 2 - .045, 'z'); } }
      else if (/snow/.test(lib)) { K.cyl(cb, h * .28, h * .28, .03, 0, h * .5, -dp / 2 - .015, 'z'); K.box(M.ring, h * .5, .01, .006, 0, h * .5, -dp / 2 - .032); K.box(M.ring, .01, h * .5, .006, 0, h * .5, -dp / 2 - .032); }
      else { K.cyl(cb, h * .12, h * .16, .07, 0, h * .5, -dp / 2 - .035, 'z'); K.cyl(M.ring, h * .09, h * .09, .006, 0, h * .5, -dp / 2 - .072, 'z'); }
      K.box(M.lens, w * .1, .012, .004, w * .32, h * .78, -dp / 2 - .002); K.box(mt('#15171b'), w * .22, h * .12, .004, -w * .28, h * .76, -dp / 2 - .002);
    }
    else if (k === 'cannon') { // CO₂-Jet / Konfetti-Shooter: Fußplatte, Rohr, Düse, Schlauch
      const r = Math.min(w, dp) / 2; K.box(mt('#2d323a'), r * 2.4, .02, r * 2.4, 0, .01, 0);
      if (/co2/i.test(lib)) { K.cyl(mt('#3a3f48', { metalness: .4 }), r * .4, r * .45, h * .7, 0, h * .37, 0); K.cyl(M.ring, r * .55, r * .3, h * .25, 0, h * .85, 0); K.cyl(sil, r * .2, r * .2, .02, 0, h, 0); K.box(mt('#1d4ed8'), .015, .015, r * 2.2, r * .5, .04, 0); }
      else { K.cyl(mt('#3a3f48', { metalness: .4 }), r * .75, r * .75, h * .88, 0, h * .46, 0); K.cyl(mt('#f59e0b'), r * .78, r * .78, .02, 0, h * .9, 0); K.cyl(cb, r * .6, r * .6, .012, 0, h * .91, 0); }
    }
    else if (k === 'fan') { K.cyl(sil, .02, .02, h * .55, 0, h * .28, 0); K.cyl(mt('#3a3f48'), w / 2, w / 2, dp, 0, h * .7, 0, 'z'); K.cyl(mt('#222', { transparent: true, opacity: .5 }), w * .45, w * .45, dp + .01, 0, h * .7, 0, 'z'); K.box(cb, w * .6, .03, w * .5, 0, .015, 0); }
  }
  // PA aus der Beschallung (Positionen, Höhe, Neigung, Stapel)
  function addPA() {
    if (!S || !S.ac || !window.AC) return; const T = THREE, sc = S.scene; if (S.paGroup) { sc.remove(S.paGroup); S.paGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); S.paGroup = null; }
    if (S.C.visible && !S.C.visible('ton')) return;
    const spk = (S.ac.spk || []), PG = new T.Group(); S.paGroup = PG; sc.add(PG); const D = S.C.data, ids = new Set(); 
    { const PROBE = { d: { kind: 'spk' }, w: .4, dp: .4, o: { lib: '' } }; AC.ground = (x, y) => topAt(hostList([...S.items.values()]).filter(q => q.d.kind === 'area' || q.d.kind === 'furn'), PROBE, x, y); } // Untergrund unter Boxen: Podest, angehobener Raum, Tisch

    const near = (x, y, mid) => D.objects.some(o => o.lib === 'spk_' + mid && Math.hypot(o.x - x, o.y - y) < .4);
    spk.forEach(s => {
      const m = AC.SPK.find(q => q.id === s.m); if (!m) return; const d3 = m.dim.split('×').map(parseFloat), w = Math.max(.15, d3[0] / 1000), h = Math.max(.15, (d3[1] || 500) / 1000), dp = Math.max(.15, (d3[2] || 400) / 1000);
      const p = AC.stackPos(s, spk), x = p[0], y = p[1], zc = p[2]; if (near(x, y, m.id)) return;
      const n = Math.max(1, s.n || 1), tilt = m.t === 'mon' ? 0 : (s.tilt != null ? s.tilt : (m.tilt || 0)), par = s.on && spk.find(q => q.id === s.on && !q.on);
      // Bodenboxen (Monitore, Subs, tiefe Tops) stehen auf dem Boden, nur Stapel, Stative und Hängung bekommen Zubehör
      const gOf = (q, qm, qh) => (q.gs !== false && (q.z != null ? q.z : qm.z) - qh / 2 <= 2.6 ? (AC.ground(q.x, q.y) || 0) : 0), g0 = gOf(s, m, h); let zz = zc; const floor = !par && (m.t === 'mon' || m.t === 'sub' || zc - g0 - h / 2 < .45);
      // Standfläche (Podest, Tisch …): Boden-Boxen und alles, was darauf gestapelt ist, wird um s.base angehoben
      let rt = s; for (let g = 0; rt.on && g < 12; g++) { const nx = spk.find(q => q.id === rt.on); if (!nx) break; rt = nx; }
      const rm = AC.SPK.find(q => q.id === rt.m), rh = rm ? Math.max(.15, (parseFloat(rm.dim.split('×')[1]) || 500) / 1000) : h, rootFloor = rt === s ? floor : !!rm && (rm.t === 'mon' || rm.t === 'sub' || AC.stackPos(rt, spk)[2] - gOf(rt, rm, rh) - rh / 2 < .45), B = rootFloor ? Math.max(0, +rt.base || 0) + (rm ? gOf(rt, rm, rh) : 0) : 0;
      if (floor) zz = h / 2 + B;
      const g = new T.Group(); g.position.set(x, zz, y); g.rotation.y = -((s.r || 0) * Math.PI) / 180; PG.add(g);
      const pg = new T.Group(); pg.rotation.x = (tilt * Math.PI) / 180; g.add(pg);
      for (let u = 0; u < n; u++) { const sg = new T.Group(); sg.position.set((u - (n - 1) / 2) * w, -h / 2, 0); pg.add(sg); modelSpeaker(T, sg, 'ac:' + s.id, m, w, dp, h); }
      const bot = zz - h / 2, mat = new T.MeshStandardMaterial({ color: '#9aa1ab', roughness: .35, metalness: .8 }), up = new T.Vector3(0, 1, 0);
      const rod = (a, b2, r) => { const v = new T.Vector3(b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]), L = v.length(); if (L < .02) return; const me = new T.Mesh(new T.CylinderGeometry(r, r, L, 8), mat); me.position.set((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2); me.quaternion.setFromUnitVectors(up, v.normalize()); me.userData.id = 'ac:' + s.id; PG.add(me); };
      if (par) { const pm = AC.SPK.find(q => q.id === par.m), ph = pm ? (parseFloat(pm.dim.split('×')[1]) || 500) / 1000 : .5, pz = AC.stackPos(par, spk)[2]; rod([x, pz + ph / 2, y], [x, bot, y], .018); }
      else if (!floor && bot - g0 > 2.6) { [-1, 1].forEach(sd => { const px = x + Math.cos(((s.r || 0) * Math.PI) / 180) * sd * w * .3, py = y + Math.sin(((s.r || 0) * Math.PI) / 180) * sd * w * .3; rod([px, zz + h / 2 - .02, py], [px, zz + h / 2 + .5, py], .006); }); } /* hängend: kurze Gurte nach oben */
      else if (!floor && bot - g0 > .3) { const st = s.stand || 'tripod';
        if (st === 'plate') { const dsk = new T.Mesh(new T.CylinderGeometry(.2, .2, .025, 24), new T.MeshStandardMaterial({ color: '#2a2d33', roughness: .45, metalness: .5 })); dsk.position.set(x, g0 + .0125, y); dsk.userData.id = 'ac:' + s.id; PG.add(dsk); rod([x, g0, y], [x, bot, y], .018); } /* Tellerstativ: runde Bodenplatte */
        else if (st === 'crank') { const H0 = Math.min(1.4, (bot - g0) * .6), R = Math.min(.6, .3 + bot * .12); rod([x, g0, y], [x, bot, y], .026); [0, 1, 2].forEach(i => { const a = i * 2.094 + .5; rod([x + Math.cos(a) * R, g0, y + Math.sin(a) * R], [x, g0 + H0, y], .016); }); const k = new T.Mesh(new T.BoxGeometry(.06, .06, .06), new T.MeshStandardMaterial({ color: '#e2a100' })); k.position.set(x + .06, g0 + H0 * .9, y); k.userData.id = 'ac:' + s.id; PG.add(k); } /* Kurbelstativ: kräftiger Mast, breite Beine, Kurbel */
        else { const H0 = Math.min(1.2, (bot - g0) * .5), R = Math.min(.45, .2 + bot * .1); rod([x, g0, y], [x, bot, y], .02); [0, 1, 2].forEach(i => { const a = i * 2.094 + .5; rod([x + Math.cos(a) * R, g0, y + Math.sin(a) * R], [x, g0 + H0, y], .012); }); } } /* Stativ: Rohr mit drei Beinen */
    });
  }

  // ───────── Traversen als Gitterträger: Gurte und Streben, Ecken, Bögen, Kreise, Ladder, Tower ─────────
  // Bodenbelag eines Raums: Textur auf das Material (Polygon: Weltmaßstab, Rechteck: pro Raumgröße wiederholt)
  function floorTex(m, o, w, dp, poly) {
    const f = o && o.tex && o.lib === 'room' && window.PL && PL.FLOORS && PL.FLOORS.find(q => q.id === o.tex), cv = f && PL.floorCanvas(f.id); if (!cv) return;
    const T = window.THREE || null; if (!T || !T.CanvasTexture) return; const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(poly ? 1 / f.tile : w / f.tile, poly ? 1 / f.tile : dp / f.tile); if (T.SRGBColorSpace) tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    m.map = tx; m.color = new T.Color('#9c9c9c'); m.roughness = .9; m.needsUpdate = true;
  }
  const OLDTR = /^(tr[0-9](_5)?|trC|trT|trX|trRing|trArc|ladder)$/;
  function trussSpec(o, l, w, dp) {
    const id = o.lib, prof = l.prof || (/^ladder$/.test(id) ? 'LAD' : 'F33'), sec = prof === 'F33' ? 'tri' : prof === 'LAD' ? 'lad' : 'sq';
    let s = l.hz || (id === 'ladder' ? Math.min(.5, dp) : .3); if (id === 'ladder') s = Math.min(.5, dp);
    const y0 = sec === 'lad' ? s / 2 : s / 2, P = (x, z) => [x, y0, z], arcPts = (C, R, A, B) => { let a0 = Math.atan2(A[1] - C[1], A[0] - C[0]), a1 = Math.atan2(B[1] - C[1], B[0] - C[0]), d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const n = Math.max(8, Math.round(Math.abs(d) * R / .25)); return [...Array(n + 1).keys()].map(i => P(C[0] + Math.cos(a0 + d * i / n) * R, C[1] + Math.sin(a0 + d * i / n) * R)); };
    const arcFrom = (A, B, W, H) => { let best = null; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => { const C = [sx * W / 2, sy * H / 2], dA = Math.hypot(A[0] - C[0], A[1] - C[1]), dB = Math.hypot(B[0] - C[0], B[1] - C[1]), e = Math.abs(dA - dB) + Math.abs(dA - Math.min(W, H)) * .3; if (!best || e < best.e) best = { e, C, R: (dA + dB) / 2 }; }); return arcPts(best.C, best.R, A, B); };
    let paths = [], cp = l.cp ? l.cp.map(c => c.slice()) : [];
    if (/^ring_|^trRing$/.test(id)) { const R = w / 2 - s / 2; paths.push([...Array(37).keys()].map(i => P(Math.cos(i * Math.PI / 18) * R, Math.sin(i * Math.PI / 18) * R))); }
    else if (/^arc_/.test(id) && cp.length === 2) paths.push(arcFrom(cp[0], cp[1], w, dp));
    else if (id === 'trArc') { const C = [w / 2, -dp / 2], R = w - .15; paths.push(arcFrom([C[0] - .145, C[1] + R], [C[0] - R, C[1] + .145], w, dp)); }
    else {
      if (id === 'trC') cp = [[.25, 0, 0], [0, .25, 90]]; else if (id === 'trT') cp = [[.5, 0, 0], [-.5, 0, 180], [0, .25, 90]]; else if (id === 'trX') cp = [[.5, 0, 0], [0, .5, 90], [-.5, 0, 180], [0, -.5, 270]];
      if (!cp.length) cp = [[-w / 2, 0, 180], [w / 2, 0, 0]];
      const dirs = cp.map(c => [Math.cos(c[2] * Math.PI / 180), Math.sin(c[2] * Math.PI / 180)]);
      if (cp.length === 2 && Math.abs(dirs[0][0] * dirs[1][0] + dirs[0][1] * dirs[1][1] + 1) < .02) paths.push([P(cp[0][0], cp[0][1]), P(cp[1][0], cp[1][1])]);
      else { let a = [0, 0, 0, 0], b = [0, 0]; cp.forEach((c, i) => { const d = dirs[i], m = [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[1], 1 - d[1] * d[1]]; for (let k = 0; k < 4; k++) a[k] += m[k]; b[0] += m[0] * c[0] + m[1] * c[1]; b[1] += m[2] * c[0] + m[3] * c[1]; }); const det = a[0] * a[3] - a[1] * a[2], hub = Math.abs(det) < 1e-6 ? [0, 0] : [(a[3] * b[0] - a[1] * b[1]) / det, (-a[2] * b[0] + a[0] * b[1]) / det]; cp.forEach(c => paths.push([P(hub[0], hub[1]), P(c[0], c[1])])); }
    }
    return { paths, s, sec };
  }
  function trussModel(T, P, id, spec, col, up) {
    const segs = [], s = spec.s, sec = spec.sec, r = Math.max(.011, s * .075), rd = r * .55, V = (x, y, z) => new T.Vector3(x, y, z);
    const sect = sec === 'tri' ? [[-s / 2, -s / 2], [s / 2, -s / 2], [0, s / 2]] : sec === 'lad' ? [[-s / 2, 0], [s / 2, 0]] : [[-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]], nn = sect.length;
    let flip = 0, mn = V(1e9, 1e9, 1e9), mx = V(-1e9, -1e9, -1e9);
    spec.paths.forEach(path => {
      for (let i = 0; i < path.length - 1; i++) {
        const a = V(...path[i]), b = V(...path[i + 1]), d = b.clone().sub(a), L = d.length(); if (L < 1e-3) continue; d.normalize();
        const upv = Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), u = V().crossVectors(upv, d).normalize(), v = V().crossVectors(d, u).normalize(), pt = (k, t) => a.clone().addScaledVector(d, t).addScaledVector(u, sect[k][0]).addScaledVector(v, sect[k][1]);
        sect.forEach((_, k) => { const p0 = pt(k, 0), p1 = pt(k, L); segs.push([p0, p1, r]); [p0, p1].forEach(q => { mn.min(q); mx.max(q); }); });
        const cnt = Math.max(1, Math.round(L / Math.max(s * .9, .1))), st = L / cnt;
        for (let k = 0; k < (sec === 'lad' ? 1 : nn); k++) { const k2 = (k + 1) % nn; for (let j = 0; j < cnt; j++) { if ((j + flip) % 2 === 0) segs.push([pt(k, j * st), pt(k2, (j + 1) * st), rd]); else segs.push([pt(k2, j * st), pt(k, (j + 1) * st), rd]); } }
        flip += cnt;
      }
    });
    if (!segs.length) return;
    const m = new T.MeshStandardMaterial({ color: col || '#aeb4bd', roughness: .4, metalness: .7 }), im = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6, 1), m, segs.length), mt4 = new T.Matrix4(), q = new T.Quaternion(), Y = V(0, 1, 0);
    segs.forEach(([p0, p1, rr], i) => { const dv = p1.clone().sub(p0), L = dv.length(); q.setFromUnitVectors(Y, dv.normalize()); mt4.compose(p0.clone().add(p1).multiplyScalar(.5), q, V(rr, L, rr)); im.setMatrixAt(i, mt4); });
    im.instanceMatrix.needsUpdate = true; im.userData.id = id; P.add(im);
    const hm = new T.MeshBasicMaterial({ visible: false }); spec.paths.forEach(path => { for (let i = 0; i < path.length - 1; i++) { const a = V(...path[i]), b = V(...path[i + 1]), L = a.distanceTo(b); if (L < 1e-3) continue; const hb = new T.Mesh(new T.BoxGeometry(s * 1.3, s * 1.3, L), hm); hb.position.copy(a).add(b).multiplyScalar(.5); hb.lookAt(b.x + (hb.position.x - a.x) * 0, b.y, b.z); hb.position.copy(a).add(b).multiplyScalar(.5); hb.lookAt(b); hb.userData.id = id; P.add(hb); } }); void mn; void mx;
  }

  // Baukasten für die Zusatzmodelle (planner-3d-models.js)
  function xmKit(T, P, id) {
    const put = (geo, m, x, y, z) => { const me = new T.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); me.userData.id = id; P.add(me); return me; };
    const K = {
      m: (c, o) => { o = Object.assign({ roughness: .6, metalness: .15 }, o || {}); const em = o.emissive, side = o.side; delete o.emissive; delete o.side; const mm = new T.MeshStandardMaterial(Object.assign({ color: c }, o)); if (em) { mm.emissive = new T.Color(em); mm.userData = { eh: mm.emissive.getHex(), ei: o.emissiveIntensity || .5 }; } if (side === 'double') mm.side = T.DoubleSide; return mm; },
      screen: () => wawiScreenMat(T),
      mesh: (geo, m, x, y, z) => put(geo, m, x, y, z),
      lathe: (m, pts, x, y, z, seg) => put(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), seg || 28), m, x, y, z), // Drehkörper: Profil aus (Radius, Höhe)
      torus: (m, R, r, x, y, z, ax) => { const me = put(new T.TorusGeometry(R, r, 8, 32), m, x, y, z); if (ax !== 'z') me.rotation.x = Math.PI / 2; if (ax === 'x') { me.rotation.x = 0; me.rotation.y = Math.PI / 2; } return me; }, // Ring; ax = Achse der Ringfläche (y: liegt flach)
      tex: (w, h, draw, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial(Object.assign({ map: t, roughness: .7, metalness: .05 }, o || {})); },
      glass: c => Object.assign(new T.MeshStandardMaterial({ color: c || '#9cc3e6', roughness: .1, metalness: .3, transparent: true, opacity: .55 }), {}),
      box: (m, sx, sy, sz, x, y, z) => put(new T.BoxGeometry(sx, sy, sz), m, x, y, z),
      cyl: (m, rt, rb, h, x, y, z, ax) => { const me = put(new T.CylinderGeometry(rt, rb, h, 24), m, x, y, z); if (ax === 'z') me.rotation.x = Math.PI / 2; if (ax === 'x') me.rotation.z = Math.PI / 2; return me; },
      ball: (m, r, x, y, z) => put(new T.SphereGeometry(r, 28, 18), m, x, y, z),
      tube: (m, pts, r) => put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), Math.max(8, pts.length * 3), r, 6), m),
      shape: (m, pts, depth, y0) => { const sh = new T.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], -p[1]) : sh.moveTo(p[0], -p[1]))); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0 || 0, 0); return put(g, m); },
      prism: (m, w, dp, h, top) => { const sh = new T.Shape(); sh.moveTo(-dp / 2, 0); sh.lineTo(dp / 2, 0); sh.lineTo(dp * top / 2, h); sh.lineTo(-dp * top / 2, h); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0); return put(g, m); },
      edges: (me, c) => { const e = new T.LineSegments(new T.EdgesGeometry(me.geometry, 30), new T.LineBasicMaterial({ color: c || 0x111111 })); e.position.copy(me.position); e.rotation.copy(me.rotation); P.add(e); return e; },
      root: P,
      group: (x, y, z, ry) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; P.add(g); return { g, k: xmKit(T, g, id) }; },
      lattice: (m, a, b, sz) => { const g = new T.Group(); P.add(g); trussModel(T, g, id, { paths: [[a, b]], s: sz, sec: 'sq' }, '#aeb4bd'); return g; },
      drape: (m, pts, top) => { const pos = [], idx = []; pts.forEach((p, i) => { pos.push(p[0], 0, p[1], p[0], top, p[1]); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return put(g, m); },
      instances: (m, kind, pts) => { // Figuren als Instanzen: Beine, Rumpf, Arme, Hals, Kopf (je Teil eine Instanz-Gruppe)
        const n = pts.length, mt = new T.Matrix4(), q = new T.Quaternion(), V = (x, y, z) => new T.Vector3(x, y, z), pa = new T.MeshStandardMaterial({ color: '#2d3340', roughness: .9 }), sk = new T.MeshStandardMaterial({ color: '#d9b08c', roughness: .8 });
        const parts = [[new T.CylinderGeometry(.07, .052, .84, 12), pa, -.095, .42, 1], [new T.CylinderGeometry(.07, .052, .84, 12), pa, .095, .42, 1], [new T.CylinderGeometry(.17, .14, .62, 16), m, 0, 1.13, 1], [new T.CylinderGeometry(.045, .038, .6, 10), m, -.22, 1.1, 1], [new T.CylinderGeometry(.045, .038, .6, 10), m, .22, 1.1, 1], [new T.CylinderGeometry(.045, .05, .1, 10), sk, 0, 1.5, 1], [new T.SphereGeometry(.105, 20, 14), sk, 0, 1.6, 1]];
        parts.forEach(([geo, mat, ox, oy]) => { const im = new T.InstancedMesh(geo, mat, n); pts.forEach((p, i) => { const sc = p[3] || 1; mt.compose(V(p[0] + ox * sc, oy * sc, p[2]), q, V(sc, sc, sc)); im.setMatrixAt(i, mt); }); im.instanceMatrix.needsUpdate = true; im.userData.id = id; P.add(im); });
      }
    };
    return K;
  }

  // Gebäude und Gelände: Höhen (m) für Bibliotheksobjekte, die in der Bibliothek keine Höhe haben
  const HT = { room: .001, stage: .8, floor20: .1, glassrail: 1.1, deck2h20: .2, deck2h40: .4, deck2h60: .6, deck2h80: .8, deck2h100: 1, deck: .4, deck1: .4, deck05: .4, deckR: .4, deckT: .4, riser: .4, catwalk: .8, curtain: 4, ramp: .4, container: 2.6, trailer: 2.8, truck: 4, van: 2.5, car: 1.5, forklift: 2.2, wcCabin: 2.3, wcWagon: 2.8, foodtruck: 3, grill: .9, lectern: 1.1, cloak: 1.7, fence: 2, barrierF: 1.1, rope: .9, columnS: 0, lift: 0, ballast: .4, base: .03, baseP: .03 };
  const GC = { floor20: '#b9bdc4', glassrail: '#93c5fd', water: '#4a90c8', asphalt: '#4b5563', gravel: '#b8b2a3', field: '#7aa56a', parking: '#6b7280', fireLane: '#c25b5b', hall: '#e5e7eb' };
  const TENT = { tent: { side: 2.5, roof: 1.5, n: 4 }, tentP: { side: 2.5, roof: 1.5, n: 4 }, tentR: { side: 2.5, roof: 2, n: 28 }, stretch: { side: 0, roof: 3, n: 28 }, pavilion: { side: 0, roof: .8, n: 4, post: 2.4 } };
  const openTop = o => { const O = OPEN[o.lib]; return O && O.k === 'win' && o.hz != null && +o.hz > 0 ? Math.min(30, Math.max(O.sill + .3, +o.hz)) : O.top; }; // Fenster und Fensterbänder: eigene Höhe wie bei Wänden
  const OPEN = { door: { top: 2.1, sill: 0, k: 'door' }, doorA: { top: 2.1, sill: 0, k: 'door' }, doorD: { top: 2.1, sill: 0, k: 'double' }, doorS: { top: 2.1, sill: 0, k: 'slide' }, doorG: { top: 3, sill: 0, k: 'garage' }, gate: { top: 2.2, sill: 0, k: 'gate' }, win1: { top: 2.1, sill: .9, k: 'win' }, win2: { top: 3, sill: 0, k: 'win' }, window: { top: 2.1, sill: .9, k: 'win' } };
  const STAIRS = { stairs: 1, stairB: 1 };

  // Höhe und Unterkante eines Objekts. Gibt auch zurück, ob die Höhe nur geschätzt ist (Standardwert).
  function dims(o, l, C) {
    const trussH = +C.data.settings.trussH || 5, roof = +C.data.settings.roofH || 8, par = o.on && C.data.objects.find(q => q.id === o.on);
    const hz = o.hz != null && +o.hz > 0 ? +o.hz : (l.hz != null ? +l.hz : null); // o.hz: eigene Höhe je Objekt (3D-Leiste, Griff)
    let h = hz != null ? hz : DEF_H, z = o.z || 0, guess = hz == null;
    const fk = fxKind(o, l); if (fk && hz == null) { h = fk === 'moving' && /pico|mini/.test(String(l.name || '').toLowerCase() + ' ' + String(l.base || '').toLowerCase() + ' ' + o.lib.toLowerCase()) ? .22 : FXH[fk]; guess = false; }
    if (C.isWall(o) || o.lib === 'wall115') return { h: o.hz != null && +o.hz > 0 ? Math.min(30, +o.hz) : Math.min(roof, +C.data.settings.wallH || roof), z: 0, guess: false, kind: 'wall' };
    if (OPEN[o.lib]) return { h: openTop(o), z: 0, guess: false, kind: 'open' };
    const XM = window.PL3DM && window.PL3DM[l.isCase ? 'flightcase' : o.lib];
    if (XM) {
      const xh = typeof XM.h === 'function' ? XM.h(o, l, C) : XM.h, hh = o.hz != null && +o.hz > 0 ? Math.max(+o.hz, .01) : hz != null && !XM.ownH && !/^(curtain|goal|truck|van|car|container|trailer|foodtruck|wcWagon|wcCabin)$/.test(o.lib) ? Math.max(hz, .01) : xh;
      let zz = o.z || 0, hung = false; const zf = XM.z ? XM.z(o, C, par) : null;
      if (par) { const pz = par.z != null ? par.z : trussH, ph = (C.MAP[par.lib] && C.MAP[par.lib].hz) || .3; zz = l.cls === 'hoist' ? pz + ph : Math.max(0, pz - ph / 2 - .04 - hh); hung = l.cls !== 'hoist'; }
      else if (o.z == null && zf != null) zz = zf;
      return { h: hh, z: zz, guess: false, kind: 'xm', xm: XM, hung, flat: !!XM.flat, roof, trussH, fc: l.isCase ? { wheels: !!l.wheels, contents: l.contents || [], rack: !!l.rack, photo: l.photo || '', color: l.ccolor || '', slots: l.slots || null, rx: l.rx || null, ru: l.ru || 0, name: o.label || l.name || '' } : null };
    }
    if (l.cls === 'tower' || o.lib === 'tower') return { h: o.hz != null && +o.hz > 0 ? +o.hz : (hz && l.cls === 'tower' ? hz : trussH + 0.3), z: 0, guess: false, kind: 'tower' };
    if (l.tw || OLDTR.test(o.lib)) return { h: hz || 0.3, z: o.z != null ? o.z : trussH, guess: false, kind: 'truss' };
    if (o.sb) return { h: .9, z, guess: false, kind: 'seats' };
    if (/^spk_/.test(o.lib) && window.AC && AC.SPK && AC.SPK.find(s => s.id === o.lib.slice(4))) return { h: hz || .5, z, guess: false, kind: 'spk' };
    const dv = DEV[o.lib];
    if (dv) {
      const hh = hz != null ? hz : dv[1]; let zz = o.z || 0, hung = false;
      if (par) { const pl = C.MAP[par.lib], pz = par.z != null ? par.z : trussH, ph = (pl && pl.hz) || .3; zz = Math.max(0, pz - ph / 2 - .04 - hh); hung = true; } else if (!o.z && dv[2] != null) zz = dv[2];
      else if (!o.z && o.lib === 'array') { zz = Math.max(1.5, trussH - Math.max(hh, 2)); hung = true; } else if (!o.z && o.lib === 'delay') zz = 2.4;
      return { h: hh, z: zz, guess: false, kind: 'dev', dev: dv[0], hung };
    }
    if (FURN[o.lib]) return { h: FURN[o.lib].h, z, guess: false, kind: 'furn' };
    if (STAIRS[o.lib]) return { h: o.lib === 'stairB' ? (+C.data.settings.storeyH || 3) : .8, z: 0, guess: false, kind: 'stairs' };
    if (TENT[o.lib]) return { h: TENT[o.lib].side + TENT[o.lib].roof, z: 0, guess: false, kind: 'tent' };
    if (o.lib === 'tree' || o.lib === 'bush') return { h: o.lib === 'tree' ? 6 : 1, z: 0, guess: false, kind: o.lib };
    if (o.lib === 'curtain') return { h: roof, z: 0, guess: false, kind: 'curtain' };
    if (o.lib === 'roof') return { h: 6, z: 0, guess: false, kind: 'roofframe' };
    if (o.lib === 'ramp') return { h: HT.ramp, z, guess: false, kind: 'ramp' };
    if (o.lib === 'lift' || o.lib === 'columnS' || o.lib === 'columnR') return { h: roof, z: 0, guess: false, kind: o.lib === 'lift' ? 'lift' : 'column' };
    if (l.cls === 'stand') return { h: hz || 1.8, z: z, guess: false, kind: 'stand' };
    if (o.lib === 'floor20') return { h: .1, z: z, guess: false, kind: 'area' };
    if (l.area) return { h: hz || HT[o.lib] || (l.layer === 'gelaende' ? 0.04 : 0.3), z: z, guess: false, kind: 'area' };
    if (par) { // am Träger befestigt: Höhe immer vom Träger ableiten (die gespeicherte Höhe kann veraltet sein)
      const pl = C.MAP[par.lib], pz = par.z != null ? par.z : trussH, ph = pl && pl.hz || 0.3;
      z = l.cls === 'hoist' ? pz + ph : Math.max(0, pz - ph / 2 - .04 - h); return { h, z, guess, kind: 'box', hung: true, fx: fk };
    }
    if (hz == null && HT[o.lib] != null) return { h: HT[o.lib], z, guess: false, kind: 'box' };
    return { h, z, guess, kind: 'box', fx: fk };
  }

  // Treppen: Höhe der Bühne daneben, sonst Standard. Türen, Fenster und Tore: der Wand zuordnen, in der sie sitzen.
  function links(items, C) {
    const st = items.filter(i => i.d.kind === 'area' && ((i.d.h >= .2 && i.l.layer === 'buehne') || (i.d.z > .02 && !i.d.hung && i.l.layer !== 'buehne')));
    items.forEach(it => {
      if (it.o.lib === 'stairs' || it.o.lib === 'stairB') { let best = 0, bd = 1.2; st.forEach(hs => { const r = ((hs.o.r || 0) * Math.PI) / 180, dx = it.o.x - hs.o.x, dy = it.o.y - hs.o.y, lx = dx * Math.cos(r) + dy * Math.sin(r), ly = -dx * Math.sin(r) + dy * Math.cos(r); let dist; if (hs.o.poly && hs.o.poly.length > 2) { const P = hs.o.poly; dist = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j], ex = xj - xi, ey = yj - yi, L2 = ex * ex + ey * ey || 1e-9, u = Math.max(0, Math.min(1, ((lx - xi) * ex + (ly - yi) * ey) / L2)); dist = Math.min(dist, Math.hypot(lx - xi - u * ex, ly - yi - u * ey)); } } else { const ex = Math.max(0, Math.abs(lx) - hs.w / 2), ey = Math.max(0, Math.abs(ly) - hs.dp / 2); dist = Math.hypot(ex, ey); } if (dist < bd) { bd = dist; best = hs.d.z + hs.d.h; } }); if (best) it.d = Object.assign({}, it.d, { h: best }); }
    });
    // Lampen ohne gültige Befestigung, die im Plan auf einer Traverse liegen: an die Traverse hängen (alle Traversenarten, auch Ecken, Kreise, Bögen).
    // Unterkante der Traverse = z; die Lampe hängt mit der Klemme darunter. Steht eine Lampe auf einem Stativ, sitzt sie oben drauf.
    const segs = []; items.filter(i => i.d.kind === 'truss').forEach(t => {
      const sp = trussSpec(t.o, t.l, t.w, t.dp), r = ((t.o.r || 0) * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r), W = p => [t.o.x + p[0] * c - p[2] * sn, t.o.y + p[0] * sn + p[2] * c];
      sp.paths.forEach(path => { for (let i = 0; i < path.length - 1; i++) segs.push({ a: W(path[i]), b: W(path[i + 1]), z: t.d.z, s: sp.s, t }); });
    });
    // Rohre (Pipes) wie eine Traverse: Lampen hängen mit Klemme darunter
    items.filter(i => i.o.lib === 'pipe').forEach(t => { const r = ((t.o.r || 0) * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r), hw = t.w / 2; segs.push({ a: [t.o.x - hw * c, t.o.y - hw * sn], b: [t.o.x + hw * c, t.o.y + hw * sn], z: t.d.z, s: .05, t }); });
    const segDist = (p, g) => { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], L2 = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((p[0] - g.a[0]) * dx + (p[1] - g.a[1]) * dy) / L2)); return Math.hypot(p[0] - g.a[0] - u * dx, p[1] - g.a[1] - u * dy); };
    const stands = items.filter(i => i.d.kind === 'stand' || i.d.kind === 'tower' || (i.d.kind === 'xm' && i.d.xm.stand)), ids = new Set(items.map(i => i.o.id));
    items.forEach(it => {
      const l = it.l, o = it.o, fixture = it.d.kind === 'box' && l.layer === 'licht' && (l.cls === 'fix' || it.d.fx), hdev = (it.d.kind === 'dev' && /^(proj|camdome|camptz)$/.test(it.d.dev)) || (it.d.kind === 'xm' && it.d.xm.hang && !it.d.hung && it.l.cls !== 'hoist');
      const spkr = l.layer === 'ton' && /^(box|spk|xm|dev)$/.test(it.d.kind) && !it.d.hung && it.d.h > .15 && it.d.h < .8 && !/stand|wl|ant|rack|mic/i.test(o.lib) && !(it.d.z > .05);
      if (spkr && !o.z && !(o.on && ids.has(o.on))) { const st0 = stands.find(s => s !== it && s.l.layer === 'ton' && Math.hypot(s.o.x - o.x, s.o.y - o.y) < Math.max(.3, Math.min(s.w, s.dp) / 2)); if (st0 && st0.d.h > .5) { it.d = Object.assign({}, it.d, { z: st0.d.h, onStand: true, standRef: st0, standOff: st0.d.h }); return; } } // Box auf Boxenständer: sitzt oben auf der Stange (Ständer-Höhe kommt in surfaces() dazu, wenn er auf Podest/Raumboden steht)
      if (it.l.layer === 'video' && it.d.kind === 'dev' && it.d.dev === 'monitor' && !o.z && !(o.on && ids.has(o.on))) { const st1 = stands.find(s => s !== it && s.d.kind === 'stand' && s.o.lib === 'tvStand' && Math.hypot(s.o.x - o.x, s.o.y - o.y) < Math.max(.3, Math.min(s.w, s.dp) / 2)); if (st1) { const off = Math.max(0, st1.d.h + .1 - it.d.h); it.d = Object.assign({}, it.d, { z: off, onStand: true, standRef: st1, standOff: off }); return; } } // Monitor auf Monitor-/TV-Stativ: sitzt am Mast
      if (!(fixture || hdev) || it.d.hung || (o.on && ids.has(o.on)) || o.z) return;
      let best = null, bd = .45; segs.forEach(g => { const d = segDist([o.x, o.y], g); if (d < bd) { bd = d; best = g; } });
      if (best) { it.d = Object.assign({}, it.d, { z: Math.max(0, best.z - ((best.s || .3) + .05) / 2 - it.d.h - .06), hung: true, clamp: .06 }); return; }
      if (!fixture) return;
      const st = stands.find(s => Math.hypot(s.o.x - o.x, s.o.y - o.y) < Math.max(.35, s.w / 2));
      if (st) { const off = st.d.kind === 'stand' ? st.d.h + .2 : st.d.h; it.d = Object.assign({}, it.d, { z: off, onStand: true, standRef: st, standOff: off }); }
    });
    // An Traverse/Rohr befestigte Lampen: Höhe aus der echten Traversengröße (nicht aus dem Standardwert), damit nichts in der Traverse steckt
    { const byId = new Map(items.map(i => [i.o.id, i]));
      items.forEach(it => { const o = it.o; if (!it.d.hung || !o.on || it.l.cls === 'hoist') return; const p = byId.get(o.on); if (!p) return;
        const sz = p.d.kind === 'truss' ? (trussSpec(p.o, p.l, p.w, p.dp).s || .3) : p.o.lib === 'pipe' ? .05 : null; if (sz == null) return;
        it.d = Object.assign({}, it.d, { z: Math.max(0, p.d.z - (sz + .05) / 2 - it.d.h - .06), hung: true, clamp: .06 }); }); }
    const walls = items.filter(i => i.d.kind === 'wall'); walls.forEach(w => { w.ops = []; });
    items.filter(i => i.d.kind === 'open').forEach(op => {
      const cs = [];
      walls.forEach(w => {
        const r = ((w.o.r || 0) * Math.PI) / 180, dx = op.o.x - w.o.x, dy = op.o.y - w.o.y, lx = dx * Math.cos(r) + dy * Math.sin(r), ly = -dx * Math.sin(r) + dy * Math.cos(r), rel = ((((op.o.r || 0) - (w.o.r || 0)) % 180) + 180) % 180;
        if ((rel > 25 && rel < 155) || Math.abs(ly) > Math.max(w.dp / 2, .15) + .35) return;
        if (Math.min(lx + op.w / 2, w.w / 2) - Math.max(lx - op.w / 2, -w.w / 2) < .03) return; // Öffnung liegt nicht an dieser Wand
        cs.push({ w, lx, ly: Math.abs(ly) });
      });
      if (!cs.length) return;
      const m = Math.min(...cs.map(c => c.ly)), use = cs.filter(c => c.ly <= m + .08); // auch durchgehende Wände nebeneinander bekommen die Aussparung
      use.forEach((c, i) => { const q = Object.create(op); q.lx = c.lx; c.w.ops.push(q); if (!i) { op.host = c.w; op.lx = c.lx; } });
    });
  }

  // Kleine Dinge stehen auf Flächen darunter (Bühne, Podest, Tisch): Unterkante = Oberkante der höchsten Fläche, die den Mittelpunkt trägt.
  // Höhe der Fläche unter einem Objekt (Bühne, angehobener Raum, Tisch …): wird beim Ziehen live und beim Aufbau verwendet
  // Tragfähige Unterlage: Flächen, Möbel, Geräte und Kästen. Jedes größere Teil kann ein kleineres tragen (Mikrowelle auf Kühlschrank, Laptop auf Rack),
  // abschaltbar im Menü Ansicht (Aufeinander stapeln). Ausgenommen: Hängendes, Bodenmarkierungen, Fahrzeuge, Sitze, Stühle.
  const NOCARRY = /^(chair|sofa|officeChair|barStool|person|performer|tech|camOp|security|tree|bush)$|^(truck|van|car|forklift|trailer|foodtruck|container|wcWagon|wcCabin)$/;
  const carrier = it => { const k = it.d.kind; if (it.o.on || it.d.hung || it.o.z || it.d.h < .08 || NOCARRY.test(it.o.lib)) return false; if (k === 'xm') return !it.d.flat && !(it.d.xm && it.d.xm.stand) && (it.d.z <= 0 || it.on3); return k === 'box' || k === 'dev' || k === 'furn'; };
  const hostList = items => items.filter(it => (it.d.kind === 'area' && it.d.z + it.d.h >= 0.1 && (it.l.layer !== 'gelaende' || it.d.z > .02)) || (it.d.kind === 'furn' && it.d.h < 1.2 && it.o.lib !== 'chair' && it.o.lib !== 'sofa') || (it.d.kind === 'xm' && it.d.xm.host) || (STACK_ON && carrier(it)));
  let STACK_ON = true;
  const surfEligible = it => { const k = it.d.kind; return !(it.o.on || it.d.hung || it.o.z || (k === 'xm' && (it.d.flat || (it.d.z > 0 && !it.on3) || /^(truck|van|car|forklift|trailer|foodtruck|container|wcWagon|wcCabin)$/.test(it.o.lib))) || !(k === 'box' || k === 'stand' || k === 'furn' || k === 'seats' || k === 'dev' || k === 'spk' || k === 'xm')); };
  function topAt(hosts, it, x, y) {
    const k = it.d.kind, a = it.w * it.dp; let top = 0;
    hosts.forEach(hs => { if (hs === it || (hs.w * hs.dp <= a && !(hs.d.kind === 'area' && hs.l.layer === 'buehne' && k !== 'area'))) return; /* Podeste tragen auch größere Aufbauten (Schlagzeug), wenn deren Mitte darauf liegt */ if (hs.d.kind === 'furn' && !(k === 'box' || k === 'dev' || k === 'spk' || k === 'xm' || k === 'stand' || k === 'seats' && it.d.h < .6 || k === 'furn' && it.d.h < .7 && !/^(chair|sofa|officeChair|barStool)$/.test(it.o.lib))) return;
      const r = ((hs.o.r || 0) * Math.PI) / 180, dx = x - hs.o.x, dy = y - hs.o.y, lx = dx * Math.cos(r) + dy * Math.sin(r), ly = -dx * Math.sin(r) + dy * Math.cos(r); let ins;
      if (hs.o.poly && hs.o.poly.length > 2) { ins = false; const P = hs.o.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > ly) !== (yj > ly) && lx < (xj - xi) * (ly - yi) / (yj - yi) + xi) ins = !ins; } } else ins = Math.abs(lx) <= hs.w / 2 && Math.abs(ly) <= hs.dp / 2;
      if (ins) top = Math.max(top, hs.d.z + hs.d.h); });
    return top;
  }
  function surfaces(items) {
    // Podeste und Bühnen auf einem angehobenen Raum stehen auf dessen Oberfläche, nicht darin (zuerst, damit Tische darauf die richtige Höhe bekommen)
    { const rooms = items.filter(r => r.d.kind === 'area' && r.l.layer !== 'buehne' && r.d.z > .02 && !r.o.on && !r.d.hung);
      if (rooms.length) items.forEach(it => { if (it.d.kind !== 'area' || it.l.layer !== 'buehne' || it.o.on || it.o.z || it.d.hung) return; const top = topAt(rooms, it, it.o.x, it.o.y); if (top > 0) it.d = Object.assign({}, it.d, { z: top }); }); }
    // Türen, Tore und Fenster liegen auf dem Boden des angehobenen Raums, in dem sie stehen (Wände bleiben am Boden und werden entsprechend höher)
    { const rooms = items.filter(r => r.d.kind === 'area' && r.l.layer !== 'buehne' && r.d.z > .02 && !r.o.on && !r.d.hung);
      if (rooms.length) items.forEach(it => { if (it.d.kind !== 'open') return; const rr = ((it.o.r || 0) * Math.PI) / 180, nx = -Math.sin(rr), ny = Math.cos(rr), off = Math.max(.15, (it.dp || .24) / 2 + .1); let top = 0; [0, off, -off].forEach(k => { top = Math.max(top, topAt(rooms, it, it.o.x + nx * k, it.o.y + ny * k)); }); /* Türen liegen oft in der Wand am Rand des Raums: auch beidseitig der Wand prüfen */ if (top > 0) it.d = Object.assign({}, it.d, { z: top }); }); }
    const hosts = hostList(items);
    for (let pass = 0; pass < 3; pass++) items.forEach(it => { if (!surfEligible(it)) return; const top = topAt(hosts, it, it.o.x, it.o.y); if (top > 0 && Math.abs((it.d.z || 0) - top) > 1e-6) { it.d = Object.assign({}, it.d, { z: top }); it.on3 = true; } });
    // Auf einem Ständer/Stativ montierte Teile (Boxen, Lampen, Monitore): Höhe des Ständers (steht er auf Podest oder angehobenem Raum) kommt dazu
    items.forEach(it => { const sr = it.d.standRef; if (sr && !it.o.z && sr.d.z > 1e-6) it.d = Object.assign({}, it.d, { z: sr.d.z + it.d.standOff, onStand: true }); });
  }
  // Live beim Ziehen: Höhe an der neuen Position (null = Höhe nicht ändern)
  const levelAt = (S, it, x, y) => { if (!surfEligible(it)) return null; const t = topAt(hostList([...S.items.values()]), it, x, y); return t > 0 ? t : (it.on3 ? 0 : it.d.z); };

  function build(C, THREE) {
    const D = C.data, scene = S.scene, PLs = window.PL && window.PL.seat;
    if (PLs) PLs.cuts = D.objects.filter(q => C.onFl(q) && ['seatcut', 'escape', 'wall', 'glasswall'].includes(q.lib)).map(q => ({ x: q.x, y: q.y, w: q.w, h: q.h, r: q.r || 0, poly: q.poly || null }));
    const objs = D.objects.filter(o => C.MAP[o.lib] && !C.MAP[o.lib].text && !NOSHOW.has(o.lib) && !o.inv && C.onFl(o) && C.visible(C.layerOf(o)));
    S.groups = new Map(); S.items = new Map(); S.walls = []; S.guess = [];
    const items = objs.map(o0 => { const l = C.MAP[o0.lib]; // Inventar-Objekte (z. B. Displays) wie das passende Bibliotheks-Symbol in 3D darstellen
      const bs = /^inv:/.test(o0.lib) && !l.isCase ? ((l.base && l.base !== 'gBox' && C.MAP[l.base]) ? l.base : ((window.PL && window.PL.classify ? (window.PL.classify(l.name, '') || {}).base : null))) : null, o = bs && bs !== 'gBox' && C.MAP[bs] ? Object.assign({}, o0, { lib: bs }) : o0; return { o, l, d: dims(o, l, C), w: Math.max(0.02, +o.w || +l.w || 0.5), dp: Math.max(0.02, +o.h || +l.h || 0.5) }; });
    let zi = 0; items.forEach(it => { if (it.d.kind === 'area' || it.d.kind === 'wall') { zi++; it.d = Object.assign({}, it.d, { h: it.d.h + (zi % 40) * (it.d.h < .01 ? 5e-5 : 6e-4) }); } }); // Z-Fighting vermeiden: vor surfaces(), damit Dinge auf Flächen nicht darin versinken
    STACK_ON = D.settings.sxSt !== false; links(items, C); surfaces(items);
    // Angehobene Räume: Wände und Türen bleiben unverändert am Boden (Höhe stellt man an der Wand selbst ein)
    let x1 = 1e9, x2 = -1e9, y1 = 1e9, y2 = -1e9, top = D.settings.roofH ? +D.settings.roofH : 6;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), IDQ = new THREE.Quaternion();
    items.forEach(it => {
      const { o, l, d, w, dp } = it;
      const col = new THREE.Color(GC[o.lib] || (l.layer && LAYER_COL[l.layer]) || '#64748b'), mat = (c, op) => new THREE.MeshStandardMaterial({ color: c || col, roughness: .65, metalness: .1, transparent: op != null, opacity: op == null ? 1 : op, depthWrite: op == null || op >= 1 });
      const g = new THREE.Group(), add = (geo, m, x, y, z, rx, rz) => { const me = new THREE.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); if (rx) me.rotation.x = rx; if (rz) me.rotation.z = rz; me.userData.id = o.id; g.add(me); return me; };
      const box = (m, sx, sy, sz, x, y, z) => add(new THREE.BoxGeometry(sx, sy, sz), m, x, y, z), cyl = (m, rt, rb, h, x, y, z) => add(new THREE.CylinderGeometry(rt, rb, h, 20), m, x, y, z);
      const rbox = (m, sx, sy, sz, r, x, y, z) => { const a = sx / 2, b = sz / 2; r = Math.min(r, a - .001, b - .001); const sh = new THREE.Shape(); sh.moveTo(-a + r, -b); sh.lineTo(a - r, -b); sh.quadraticCurveTo(a, -b, a, -b + r); sh.lineTo(a, b - r); sh.quadraticCurveTo(a, b, a - r, b); sh.lineTo(-a + r, b); sh.quadraticCurveTo(-a, b, -a, b - r); sh.lineTo(-a, -b + r); sh.quadraticCurveTo(-a, -b, -a + r, -b); const geo = new THREE.ExtrudeGeometry(sh, { depth: sy, bevelEnabled: false, curveSegments: 5 }); geo.rotateX(-Math.PI / 2); geo.translate(0, -sy / 2, 0); return add(geo, m, x, y, z); };
      const wood = () => mat(new THREE.Color('#d6b98c')), dark = () => mat(new THREE.Color('#3f3a35')), steel = () => mat(new THREE.Color('#8b929c'));
      // Tisch: rund oder eckig, Platte oben, Beine bzw. Fuß
      // Kantenlinien, damit man sieht, wo ein Tisch, ein Podest oder eine Platte aufhört
      const edges = (me, c) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(me.geometry, 30), new THREE.LineBasicMaterial({ color: c || 0x5b4630 })); e.position.copy(me.position); e.rotation.copy(me.rotation); e.userData.edge = 1; g.add(e); return me; };
      // Tisch: rund oder eckig, Platte mit Kante und 6 mm Fuge zum Nachbartisch, Beine bzw. Fuß
      const table = (m, tw, td, h, round, ped, x, z, mb) => {
        const bl = mat(new THREE.Color('#23272e'), null); bl.roughness = .45; bl.metalness = .35;
        if (round) {
          edges(cyl(m, tw / 2 - .003, tw / 2 - .003, .03, x, h - .015, z), 0x7a6548);
          const br = ped ? .2 : .26; add(new THREE.CylinderGeometry(.045, .09, h - .05, 24), bl, x, (h - .05) / 2 + .02, z); cyl(bl, br, br, .02, x, .01, z); add(new THREE.CylinderGeometry(.11, .05, .05, 24), bl, x, h - .055, z);
        } else {
          edges(rbox(m, tw - .006, .03, td - .006, Math.min(.03, td / 4), x, h - .015, z), 0x7a6548);
          const lx = tw / 2 - .07, lz = td / 2 - .07; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const lg = add(new THREE.CylinderGeometry(.018, .012, h - .03, 12), bl, x + a * lx, (h - .03) / 2, z + b * lz); });
          if (tw > 1.1) box(bl, tw - .16, .02, .02, x, h - .045, z - (td / 2 - .07)), box(bl, tw - .16, .02, .02, x, h - .045, z + (td / 2 - .07));
        }
      };
      const chair = (m, mb, x, z, ry) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c); const sub = (mesh, px, py, pz, rx, rz) => { mesh.position.set(px, py, pz); if (rx) mesh.rotation.x = rx; if (rz) mesh.rotation.z = rz; mesh.userData.id = o.id; c.add(mesh); return mesh; };
        const rr = (w2, h2, d2, r) => { const a = w2 / 2, b = d2 / 2, sh = new THREE.Shape(); r = Math.min(r, a - .001, b - .001); sh.moveTo(-a + r, -b); sh.lineTo(a - r, -b); sh.quadraticCurveTo(a, -b, a, -b + r); sh.lineTo(a, b - r); sh.quadraticCurveTo(a, b, a - r, b); sh.lineTo(-a + r, b); sh.quadraticCurveTo(-a, b, -a, b - r); sh.lineTo(-a, -b + r); sh.quadraticCurveTo(-a, -b, -a + r, -b); const geo = new THREE.ExtrudeGeometry(sh, { depth: h2, bevelEnabled: false, curveSegments: 4 }); geo.rotateX(-Math.PI / 2); geo.translate(0, -h2 / 2, 0); return geo; };
        sub(new THREE.Mesh(rr(.44, .045, .42, .08), m), 0, .45, 0);
        sub(new THREE.Mesh(rr(.4, .03, .3, .09).rotateX(Math.PI / 2), m), 0, .69, .2, .1);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(.014, .01, .44, 10), mb); sub(lg, a * .19, .22, b * .17); });
        return c; };
      if (d.kind === 'wall') {
        const glass = o.lib === 'glasswall', wm = mat(glass ? new THREE.Color('#93c5fd') : new THREE.Color(o.lib === 'wall115' ? '#b4bac4' : '#9097a2'), glass ? .3 : null), H = d.h;
        const iv = (it.ops || []).map(op => { const O = OPEN[op.o.lib]; return [Math.max(-w / 2, op.lx - op.w / 2), Math.min(w / 2, op.lx + op.w / 2), O.sill + (op.d.z || 0), Math.min(openTop(op.o) + (op.d.z || 0), H)]; }).filter(v => v[1] - v[0] > .01).sort((a, b) => a[0] - b[0]), mg = [];
        iv.forEach(v => { const q = mg[mg.length - 1]; if (q && v[0] < q[1]) { q[1] = Math.max(q[1], v[1]); q[2] = Math.min(q[2], v[2]); q[3] = Math.max(q[3], v[3]); } else mg.push(v.slice()); });
        let u = -w / 2; const seg = (a, b, y0, y1) => { if (b - a > .005 && y1 - y0 > .005) box(wm, b - a, y1 - y0, dp, (a + b) / 2, (y0 + y1) / 2, 0); };
        mg.forEach(v => { seg(u, v[0], 0, H); seg(v[0], v[1], v[3], H); seg(v[0], v[1], 0, v[2]); u = v[1]; }); seg(u, w / 2, 0, H);
      }
      else if (d.kind === 'open') {
        // Türen wie in 2D: Anschlag (Bänder) links, Aufschlag nach −y. „Spiegeln X“ (o.fx === true) tauscht den Anschlag, „Spiegeln Y“ (o.fy) den Aufschlag.
        const O = OPEN[o.lib], T = Math.min(.14, it.host ? it.host.dp : .12), fm = mat(new THREE.Color('#2b2f36')), gl = mat(new THREE.Color('#9ccbe8'), .3), lf = mat(new THREE.Color('#eef0f2')), ow = w, y0 = O.sill, hh = openTop(o) - O.sill;
        const hx = o.fx === true ? 1 : -1, sz = o.fy ? 1 : -1, ang = (S.opt.doors ? 78 : 0) * Math.PI / 180, metal = mat(new THREE.Color('#15181d')), lineM = new THREE.LineBasicMaterial({ color: 0x64748b });
        const frame = () => { box(fm, .04, hh, T + .01, -ow / 2 + .02, y0 + hh / 2, 0); box(fm, .04, hh, T + .01, ow / 2 - .02, y0 + hh / 2, 0); box(fm, ow, .04, T + .01, 0, y0 + hh - .02, 0); if (y0 > 0) box(fm, ow, .04, T + .03, 0, y0 + .02, 0); };
        // Ein Türflügel: Drehpunkt an der Bandseite (hs = −1 links, +1 rechts), Klinke beidseitig an der freien Kante, drei Bänder, Aufschlagbogen am Boden
        const leaf = (hs, lw, xh) => {
          const pv = new THREE.Group(); pv.position.set(xh, 0, sz * (T / 2 - .03)); pv.rotation.y = sz * hs * ang; g.add(pv); pv.userData.door = { rot: 1, o: sz * hs * 78 * Math.PI / 180, t: S.opt.doors ? 1 : 0 }; (S.doorPv = S.doorPv || []).push(pv);
          const lb = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.userData.id = o.id; pv.add(me); return me; };
          lb(new THREE.BoxGeometry(lw, hh - .05, .04), lf, -hs * lw / 2, y0 + (hh - .07) / 2, 0);
          const ex = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(lw, hh - .05, .04)), new THREE.LineBasicMaterial({ color: 0x9aa1ab })); ex.position.set(-hs * lw / 2, y0 + (hh - .07) / 2, 0); pv.add(ex);
          /* Bänder verdeckt */
          const xk = -hs * (lw - .075), yk = Math.min(1.05, hh * .5);
          [-1, 1].forEach(f => { lb(new THREE.BoxGeometry(.035, .17, .008), metal, xk, yk, f * .024); lb(new THREE.BoxGeometry(.14, .014, .014), metal, xk + hs * .055, yk + .01, f * .038); lb(new THREE.BoxGeometry(.014, .014, .02), metal, xk, yk + .01, f * .03); });
          // Aufschlagbogen und offene Flügellage am Boden
          const a0 = Math.atan2(0, -hs), a1 = Math.atan2(sz, 0); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
          const pts = []; for (let i = 0; i <= 24; i++) { const t = a0 + da * i / 24; pts.push(new THREE.Vector3(xh + Math.cos(t) * lw, .006, sz * (T / 2) + Math.sin(t) * lw)); }
          pts.push(new THREE.Vector3(xh, .006, sz * (T / 2)));
          const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineM); ln.userData.arc = 1; g.add(ln);
        };
        if (O.k === 'door') { frame(); leaf(hx, ow - .12, hx * (ow / 2 - .06)); }
        else if (O.k === 'double') { frame(); const lw = (ow - .12) / 2; leaf(-1, lw, -(ow / 2 - .06)); leaf(1, lw, ow / 2 - .06); }
        else if (O.k === 'slide') { frame(); const sx = S.opt.doors ? hx * (ow - .1) * .45 : 0; { const sgm = box(gl, ow - .1, hh - .08, .03, sx, y0 + hh / 2, sz * .05); if (sgm) { sgm.userData.door = { rot: 0, c: 0, o: hx * (ow - .1) * .45, t: S.opt.doors ? 1 : 0 }; (S.doorPv = S.doorPv || []).push(sgm); } } box(metal, ow * 1.9, .04, .05, hx * ow * .45, y0 + hh + .02, sz * .05); box(metal, .02, .35, .03, sx - hx * (ow / 2 - .12), y0 + 1.05, sz * .08); }
        else if (O.k === 'win') { frame(); box(gl, ow - .1, hh - .1, .02, 0, y0 + hh / 2, 0); if (y0 > 0) { box(mat(new THREE.Color('#cbd5e1')), ow, .025, .22, 0, y0 - .012, -.07); box(mat(new THREE.Color('#9ca3af')), ow + .04, .02, .16, 0, y0 - .03, .1); } }
        else if (O.k === 'garage') { const gm = mat(new THREE.Color('#9ca3af')), gv = new THREE.Group(); gv.userData.door = { rot: 0, vert: 1, c: 0, o: hh - .1, t: S.opt.doors ? 1 : 0 }; gv.position.y = S.opt.doors ? hh - .1 : 0; g.add(gv); (S.doorPv = S.doorPv || []).push(gv); const gb = (...a) => { const m = box(...a); if (m) gv.add(m); return m; }; gb(gm, ow, hh, .07, 0, y0 + hh / 2, 0); for (let i = 1; i < 9; i++) gb(mat(new THREE.Color('#6b7280')), ow, .02, .09, 0, i * hh / 9, 0); box(fm, .1, hh + .1, T + .02, -ow / 2 - .05, hh / 2, 0); box(fm, .1, hh + .1, T + .02, ow / 2 + .05, hh / 2, 0); }
        else { [-1, 1].forEach(s2 => box(fm, .08, O.top, .08, s2 * ow / 2, O.top / 2, 0)); box(gl, ow - .1, 1.6, .03, 0, .9, 0); }
      }
      else if (d.kind === 'stairs') {
        const n = Math.max(2, Math.round(d.h / .18)), rise = d.h / n, run = dp / n, sm = mat(new THREE.Color(o.lib === 'stairB' ? '#cbd5e1' : '#7c828d'));
        const SG = o.sf && window.PLSTAIR ? window.PLSTAIR.geo({ w, h: dp, sf: o.sf, sm: o.sm, sw: o.sw }) : null;
        if (SG) {
          SG.lands.forEach(q => box(sm, q.x1 - q.x0, d.h * q.z, q.y1 - q.y0, (q.x0 + q.x1) / 2, d.h * q.z / 2, (q.y0 + q.y1) / 2));
          SG.flights.forEach(q => {
            const len = q.dy ? q.y1 - q.y0 : q.x1 - q.x0, nf = Math.max(2, Math.round(n * (q.zb - q.za))), rn = len / nf;
            for (let i = 0; i < nf; i++) { const top = d.h * (q.za + (q.zb - q.za) * (i + 1) / nf), c = (i + .5) * rn;
              if (q.dy) box(sm, q.x1 - q.x0, top, rn, (q.x0 + q.x1) / 2, top / 2, q.dy < 0 ? q.y1 - c : q.y0 + c);
              else box(sm, rn, top, q.y1 - q.y0, q.dx > 0 ? q.x0 + c : q.x1 - c, top / 2, (q.y0 + q.y1) / 2); }
          });
        } else
        for (let i = 0; i < n; i++) box(sm, w, rise * (i + 1), run, 0, rise * (i + 1) / 2, dp / 2 - (i + .5) * run);
      }
      else if (d.kind === 'ramp') {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(dp, 0); sh.lineTo(dp, d.h); sh.closePath();
        const me = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }), mat(new THREE.Color('#5b616c'))); me.rotation.y = Math.PI / 2; me.position.set(-w / 2, 0, dp / 2); me.userData.id = o.id; g.add(me);
      }
      else if (d.kind === 'tent') {
        const T = TENT[o.lib], rd = o.lib === 'tentR', wm = mat(new THREE.Color('#f8fafc'), .3), rm = mat(new THREE.Color('#f1f5f9'));
        if (T.post) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cyl(mat(new THREE.Color('#64748b')), .04, .04, T.post, a * (w / 2 - .1), T.post / 2, b * (dp / 2 - .1)));
        else if (T.side) { if (rd) add(new THREE.CylinderGeometry(w / 2, w / 2, T.side, 28, 1, true), wm, 0, T.side / 2, 0).material.side = THREE.DoubleSide; else box(wm, w, T.side, dp, 0, T.side / 2, 0); }
        const base = T.post || T.side, cg = new THREE.ConeGeometry(T.n > 4 ? .5 : .7071, T.roof, T.n); if (T.n === 4) cg.rotateY(Math.PI / 4); const cone = add(cg, rm, 0, base + T.roof / 2, 0); cone.scale.set(w, 1, dp); cone.material.side = THREE.DoubleSide;
      }
      else if (d.kind === 'tree') { cyl(mat(new THREE.Color('#6b4f2a')), .12, .18, 2.6, 0, 1.3, 0); const cr = add(new THREE.SphereGeometry(Math.max(.5, w / 2), 16, 12), mat(new THREE.Color('#3f8f4a')), 0, 2.6 + w * .3, 0); cr.scale.y = .9; }
      else if (d.kind === 'bush') { const cr = add(new THREE.SphereGeometry(Math.max(.3, w / 2), 14, 10), mat(new THREE.Color('#4f9d58')), 0, .35, 0); cr.scale.y = .7; }
      else if (d.kind === 'roofframe') {
        const pm = mat(new THREE.Color('#475569')); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cyl(pm, .12, .12, d.h, a * (w / 2 - .2), d.h / 2, b * (dp / 2 - .2)));
        box(pm, w, .3, .3, 0, d.h - .15, dp / 2 - .2); box(pm, w, .3, .3, 0, d.h - .15, -dp / 2 + .2); box(pm, .3, .3, dp, -w / 2 + .2, d.h - .15, 0); box(pm, .3, .3, dp, w / 2 - .2, d.h - .15, 0); box(mat(new THREE.Color('#e2e8f0'), .45), w, .05, dp, 0, d.h + .02, 0);
      }
      else if (d.kind === 'curtain') { // Hallen-Trennvorhang: hochgefahren, als gefaltetes Paket unter der Decke (nicht geschlossen)
        const ph = Math.min(.7, d.h * .12), pw = Math.max(.15, Math.min(dp, .4)); box(mat(new THREE.Color('#2f3a4a')), w, ph, pw, 0, d.h - ph / 2 - .05, 0);
        for (let i = 1; i < 6; i++) box(mat(new THREE.Color('#202936')), w * .995, .012, pw + .02, 0, d.h - .05 - i * ph / 6, 0);
        box(mat(new THREE.Color('#9ca3af')), w, .04, .08, 0, d.h - .02, 0);
      }
      else if (d.kind === 'lift') { box(mat(new THREE.Color('#cbd5e1'), .35), w, d.h, dp, 0, d.h / 2, 0); }
      else if (d.kind === 'column') { if (o.lib === 'columnR') cyl(mat(new THREE.Color('#a8aeb8')), w / 2, w / 2, d.h, 0, d.h / 2, 0); else box(mat(new THREE.Color('#a8aeb8')), w, d.h, dp, 0, d.h / 2, 0); }
      else if (d.kind === 'dev') { const sg = new THREE.Group(); g.add(sg); if (o.lib === 'delay' && d.z > .3) { cyl(steel(), .025, .025, d.z, 0, -d.z / 2, 0); [0, 1, 2].forEach(i => { const a = i * 2.094, lg = cyl(steel(), .015, .015, .9, Math.cos(a) * .3, -d.z + .25, Math.sin(a) * .3); lg.rotation.z = Math.cos(a) * .9; lg.rotation.x = -Math.sin(a) * .9; }); } if (d.dev === 'spk') modelSpeaker(THREE, sg, o.id, Object.assign({ id: o.lib }, PSPK[o.lib]), w, dp, d.h); else modelDevice(THREE, sg, o.id, d.dev, w, dp, d.h, o.lib, undefined, o); if (d.dev === 'projscreen' && d.z > .2) [-1, 1].forEach(sx => { cyl(steel(), .02, .02, d.z + d.h * .6, sx * (w / 2 - .04), -(d.z - d.h * .6) / 2, .04); box(steel(), .06, .02, .7, sx * (w / 2 - .04), -d.z + .01, .04); }); if (d.hung && (d.dev === 'proj' || d.dev === 'camdome')) { sg.scale.y = -1; sg.position.y = d.h; } }
      else if (d.kind === 'spk') { const sg = new THREE.Group(); g.add(sg); modelSpeaker(THREE, sg, o.id, AC.SPK.find(s => s.id === o.lib.slice(4)), w, dp, d.h); }
      else if (d.kind === 'box' && d.fx) {
        const sg = new THREE.Group(); g.add(sg); modelFixture(THREE, sg, o.id, d.fx, w, dp, d.h, o.lib); const down = d.hung || d.z >= 2.5; if (down) { sg.scale.y = -1; sg.position.y = d.h; }
        // Klemme (Haken) und Safety zur Traverse
        if (d.hung) { const cm = mat(new THREE.Color('#2b2f36')), ck = d.clamp || .06; box(cm, .05, ck + .02, .04, 0, d.h + ck / 2, 0); cyl(mat(new THREE.Color('#c0c5cc')), .006, .006, ck + .05, .06, d.h + ck / 2, 0); }
        if (d.onStand) cyl(mat(new THREE.Color('#1f2937')), .02, .02, .06, 0, -.03, 0);
        // Lichtkegel: Abstrahlwinkel je Lampenart, hängend nach unten, stehend nach oben
        const BEAM = { moving: 16, par: 30, blinder: 55, bar: 40, panel: 60, profile: 24, follow: 9, strobe: 70 };
        if (S.opt.beams && BEAM[d.fx]) {
          let floorTop = 0; if (down) items.forEach(hs => { if (hs.d.kind !== 'area' || hs.l.layer === 'gelaende' || hs.d.z + hs.d.h >= d.z) return; const r2 = ((hs.o.r || 0) * Math.PI) / 180, dx = o.x - hs.o.x, dy = o.y - hs.o.y, lx = dx * Math.cos(r2) + dy * Math.sin(r2), ly = -dx * Math.sin(r2) + dy * Math.cos(r2); if (Math.abs(lx) <= hs.w / 2 && Math.abs(ly) <= hs.dp / 2) floorTop = Math.max(floorTop, hs.d.z + hs.d.h); });
          const show = S.opt.show, Hb = down ? Math.max(.3, d.z - floorTop) : 4, rad = Math.tan(BEAM[d.fx] * Math.PI / 360) * Hb, bc = new THREE.Color(o.col || (show ? '#ffe9b0' : '#fff3cf'));
          const bm = new THREE.MeshBasicMaterial({ color: bc, transparent: true, opacity: show ? .16 : .09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
          const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, Hb, 32, 1, true), bm); cone.userData.beam = 1;
          if (down) cone.position.y = -Hb / 2; else { cone.rotation.x = Math.PI; cone.position.y = d.h + Hb / 2; } g.add(cone);
          if (down) { const pool = new THREE.Mesh(new THREE.CircleGeometry(rad, 40), new THREE.MeshBasicMaterial({ color: bc, transparent: true, opacity: show ? .35 : .18, blending: THREE.AdditiveBlending, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = floorTop - d.z + .006; pool.userData.beam = 1; g.add(pool); }
        }
      }
      else if (d.kind === 'xm') { const sg = new THREE.Group(); g.add(sg); d.xm.build(xmKit(THREE, sg, o.id), w, dp, d.h, o, d); if (o.lib === 'delay') cyl(steel(), .025, .025, d.z, 0, -d.z / 2, 0); }
      else if (d.kind === 'tower') { const s = o.lib === 'sTower' ? Math.min(w, dp) * .9 : .29, tg = new THREE.Group(); g.add(tg); trussModel(THREE, tg, o.id, { paths: [[[0, 0, 0], [0, d.h, 0]]], s, sec: 'sq' }); box(mat(new THREE.Color('#334155')), Math.max(w, .6), .03, Math.max(dp, .6), 0, .015, 0); }
      else if (d.kind === 'stand') {
        add(new THREE.CylinderGeometry(.018, .022, d.h, 10), mat(new THREE.Color('#1f2937')), 0, d.h / 2 + .2, 0);
        for (let i = 0; i < 3; i++) { const a = i * 2.094, len = .62, lg = add(new THREE.CylinderGeometry(.012, .012, len, 6), mat(new THREE.Color('#111827')), Math.cos(a) * len * .35, .22, Math.sin(a) * len * .35); lg.rotation.z = Math.cos(a) * .9; lg.rotation.x = -Math.sin(a) * .9; }
      } else if (d.kind === 'truss') { const sp = trussSpec(o, l, w, dp), tg = new THREE.Group(); g.add(tg); trussModel(THREE, tg, o.id, sp); }
      else if (d.kind === 'seats') {
        const sb = o.sb, L = PLs.layout(sb, o.w, o.h), seats = PLs.vis(o), tm = mat(new THREE.Color('#d6b88a')), cm = mat(new THREE.Color('#6b7280')), cb = mat(new THREE.Color('#2b2f36'));
        if (sb.kind === 'tables' || sb.kind === 'ftables') PLs.visTables(o).forEach(t => table(tm, sb.td, t.rd ? sb.td : sb.tw, .75, t.rd, 0, t.x, t.y, steel()));
        const n = seats.length;
        if (n) {
          const parts = [[1, .045, .92, 0, .45, 0, cm], [.94, .32, .05, 0, .72, .44, cm], [.05, .44, .05, -.4, .22, -.4, cb], [.05, .44, .05, .4, .22, -.4, cb], [.05, .44, .05, -.4, .22, .4, cb], [.05, .44, .05, .4, .22, .4, cb]], m4 = new THREE.Matrix4(), mp = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = V(0, 1, 0);
          parts.forEach(([sx, sy, sz, px, py, pz, mm]) => {
            const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mm, n); im.userData.id = o.id;
            seats.forEach((s, i) => { q.setFromAxisAngle(ax, -(s.rot * Math.PI) / 180); m4.compose(V(s.x, 0, s.y), q, V(s.w, 1, s.d)); mp.compose(V(px, py, pz), IDQ, V(sx, sy, sz)); im.setMatrixAt(i, m4.clone().multiply(mp)); });
            im.instanceMatrix.needsUpdate = true; g.add(im);
          });
          if (o.occ) { // Besetzt: auf jedem Platz sitzt eine Person (Instanzen: Oberschenkel, Rumpf, Kopf)
            const pm = sitterParts(['#556070', '#6b7280', '#4b5563'][0]);
            pm.forEach(([geo, mm, px, py, pz]) => { const im = new THREE.InstancedMesh(geo, mm, n); im.userData.id = o.id; seats.forEach((s, i) => { q.setFromAxisAngle(ax, -(s.rot * Math.PI) / 180); m4.compose(V(s.x, 0, s.y), q, V(1, 1, 1)); mp.compose(V(px, py, pz), IDQ, V(1, 1, 1)); im.setMatrixAt(i, m4.clone().multiply(mp)); }); im.instanceMatrix.needsUpdate = true; g.add(im); });
          }
        }
        if (!n && !(sb.kind === 'tables' || sb.kind === 'ftables')) box(mat(null, .25), w, .05, dp, 0, .025, 0);
      } else if (d.kind === 'furn') {
        const F = FURN[o.lib], k = F.k;
        if (k === 'chair') { chair(mat(new THREE.Color('#6b7280')), mat(new THREE.Color('#c9a06a')), 0, 0, 0); if (o.occ) { const hs = Math.abs(Math.sin(o.x * 12.9 + o.y * 78.2)), col = ['#4b5563', '#7c3aed', '#0ea5e9', '#16a34a', '#d97706', '#be123c'][Math.floor(hs * 6) % 6], sk = mat(new THREE.Color('#e0b48f')), cl = mat(new THREE.Color(col)), pa = mat(new THREE.Color('#2d3340')), sg = new THREE.Group(); sg.userData.sitter = 1; g.add(sg);
          const add = (geo, m, x, y, z, rx) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); if (rx) me.rotation.x = rx; me.userData.id = o.id; sg.add(me); };
          sitterParts(col).forEach(([geo, m, x, y, z]) => add(geo, m, x, y, z));
          } }
        else if (k === 'table') table(wood(), w, dp, F.h, false, 0, 0, 0, steel());
        else if (k === 'round') table(wood(), w, w, F.h, true, F.ped, 0, 0, steel());
        else if (k === 'beer') { table(wood(), w, dp * .27, F.h, false, 0, 0, 0, steel()); [-1, 1].forEach(s => table(wood(), w, dp * .13, .48, false, 0, 0, s * dp * .3, steel())); }
        else if (k === 'sofa') { const m = mat(new THREE.Color('#64748b')); box(m, w, .42, dp, 0, .21, 0); box(m, w, .4, .2, 0, .62, dp / 2 - .1); [-1, 1].forEach(s => box(m, .2, .28, dp - .2, s * (w / 2 - .1), .56, -.08)); }
        else if (k === 'bar') { box(wood(), w, F.h, dp, 0, F.h / 2, 0); box(mat(new THREE.Color('#e5e7eb')), w + .06, .04, dp + .06, 0, F.h, 0); }
      } else if (d.kind === 'area' && l.layer === 'buehne' && d.h > .05 && /^(deck|stage|riser|catwalk)/.test(o.lib)) { const sg = new THREE.Group(); g.add(sg); stageDeck(xmKit(THREE, sg, o.id), o.lib, w, dp, d.h, o.sk === 'fest', o.poly || null);
      } else if (d.kind === 'area' && o.poly && o.poly.length > 2 && !NOSHOW.has(o.lib)) { // freie Form (Polygon) statt Rechteck
        const sg = new THREE.Group(); g.add(sg); const KK = xmKit(THREE, sg, o.id), m = mat(null, l.layer === 'gelaende' ? .85 : null), pts = o.poly.map(q => [q[0], q[1]]); floorTex(m, o, 1, 1, true); const sh = KK.shape(m, pts, d.h, 0); if (l.layer === 'buehne') KK.edges(sh, 0x334155);
        if (d.z > .02 && !d.hung && l.layer !== 'buehne') { const dk = mat(new THREE.Color(col).multiplyScalar(.6)); if (d.z <= 1.2) KK.shape(dk, pts, d.z, -d.z); else { KK.shape(dk, pts, .25, -.25); pts.forEach(q => KK.box(dk, .14, d.z - .25, .14, q[0] * .96, -(d.z - .25) / 2 - .25, q[1] * .96)); } }
      } else { const m = mat(null, ['fence', 'barrierF', 'rope'].includes(o.lib) ? .5 : o.lib === 'glassrail' ? .3 : (l.layer === 'gelaende' && d.kind === 'area' ? .85 : null)), bx = (floorTex(m, o, w, dp, false), box)(m, w - (d.kind === 'area' && l.layer === 'buehne' ? .008 : 0), d.h, dp - (d.kind === 'area' && l.layer === 'buehne' ? .008 : 0), 0, d.h / 2, 0); if (d.kind === 'area' && d.z > .02 && !d.hung && l.layer !== 'buehne') { const dk = mat(new THREE.Color(col).multiplyScalar(.6));
          if (d.z <= 1.2) box(dk, w * .998, d.z, dp * .998, 0, -d.z / 2, 0); /* niedrig: massiver Sockel (Podest) */
          else { box(dk, w * .998, .25, dp * .998, 0, -.125, 0); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => box(dk, .14, d.z - .25, .14, sx * (w / 2 - .12), -(d.z - .25) / 2 - .25, sy * (dp / 2 - .12))); } } /* hoch (Empore): Platte auf Stützen, darunter offen */ if (d.kind === 'area' && l.layer === 'buehne' && d.h > .05) edges(bx, 0x334155); if (d.kind === 'box') box(mat(new THREE.Color(col).multiplyScalar(.45)), w * .96, d.h * .9, .012, 0, d.h / 2, -dp / 2 - .004); }
      // Neigen (um die Querachse) und Kippen (um die Längsachse): hängende Geräte drehen um die Klemme, stehende um den Fuß
      const tl = +o.tilt || 0, rl = +o.roll || 0;
      if ((tl || rl) && !(o && /^(cam|camS|tripodCam|tripodPhone|tripodMirror|tripodCine)$/.test(o.lib) && !rl) && d.kind !== 'wall' && d.kind !== 'open' && d.kind !== 'area') { const pv = new THREE.Group(), y0 = (d.hung || (d.kind === 'box' && d.fx && d.z >= 2.5)) ? d.h : 0; pv.position.y = y0; [...g.children].forEach(c => { if (c.userData.beam && c.geometry && c.geometry.type === 'CircleGeometry') { g.remove(c); return; } c.position.y -= y0; pv.add(c); }); pv.rotation.set(tl * Math.PI / 180, 0, -rl * Math.PI / 180); pv.userData.tiltPv = 1; g.add(pv); }
      let px = +o.x || 0, py = +o.y || 0, pr = +o.r || 0; if (it.host) { const h = it.host.o, a = ((h.r || 0) * Math.PI) / 180, flip = Math.abs(((((o.r || 0) - (h.r || 0)) % 360) + 540) % 360 - 180) > 90; px = h.x + it.lx * Math.cos(a); py = h.y + it.lx * Math.sin(a); pr = (h.r || 0) + (flip ? 180 : 0); }
      g.position.set(px, Math.max(0, d.z || 0), py); /* nichts darf unter den Boden */ g.rotation.y = -(pr * Math.PI) / 180; g.userData.id = o.id; g.userData.kind = d.kind; scene.add(g); S.groups.set(o.id, g); S.items.set(o.id, it);
      if (d.kind === 'wall' || (d.kind === 'open' && it.host)) S.walls.push({ g, it, x: px, y: py, r: pr, len: w, h: d.kind === 'wall' ? d.h : openTop(o) + (d.z || 0), open: d.kind === 'open' });
      if (d.guess && !l.area && !o.on) S.guess.push(o.id);
      x1 = Math.min(x1, o.x - w / 2); x2 = Math.max(x2, o.x + w / 2); y1 = Math.min(y1, o.y - dp / 2); y2 = Math.max(y2, o.y + dp / 2); top = Math.max(top, d.z + d.h);
    });
    if (!objs.length) { x1 = -5; x2 = 5; y1 = -5; y2 = 5; }
    S.box = { x1, x2, y1, y2, top };
    const gw = Math.max(x2 - x1, y2 - y1) + 20, cx = (x1 + x2) / 2, cz = (y1 + y2) / 2, gr = new THREE.GridHelper(Math.ceil(gw / 2) * 2, Math.ceil(gw / 2) * 2, 0x94a3b8, 0xcbd5e1); gr.position.set(cx, 0.001, cz); gr.material.opacity = .45; gr.material.transparent = true; gr.visible = S.opt.grid !== false; scene.add(gr); S.grid = gr;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(gw * 3, gw * 3), new THREE.MeshStandardMaterial({ color: S.dark ? 0x23262d : 0xe6e8ec, roughness: .95 })); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, -0.003, cz); fl.receiveShadow = true; fl.userData.floor = 1; scene.add(fl); S.floor = fl;
  }

  function fit() {
    if (!S) return; S.fly = null; if (S.walk && PL3D.nav) PL3D.nav.stopWalk(S); if (S.camera.zoom !== 1) S.camera.zoom = 1; S.need = 3; const b = S.box, cx = (b.x1 + b.x2) / 2, cz = (b.y1 + b.y2) / 2, r = Math.max(b.x2 - b.x1, b.y2 - b.y1, b.top, 4);
    S.controls.target.set(cx, Math.min(b.top, 3) * .3, cz); S.camera.position.set(cx + r * .5, r * 1.15, cz + r * 1.7); S.camera.near = Math.max(.05, r / 400); S.camera.far = r * 40; S.camera.updateProjectionMatrix(); S.controls.update();
  }

  // Auswahl: Einfärben (auch verschachtelte Teile) plus Umrissbox in Akzentfarbe
  function syncSel() {
    if (!S) return; const T = THREE, sel = S.C.sel;
    S.groups.forEach((g, id) => g.traverse(m => { if (m.isMesh && m.material && m.material.emissive) { const ud = m.material.userData || {}, on = sel.has(id); m.material.emissive.setHex(on ? 0x2563eb : (ud.eh || 0)); m.material.emissiveIntensity = on ? .35 : (ud.ei || 0); } }));
    (S.selBoxes || []).forEach(h => { S.scene.remove(h); h.geometry.dispose(); }); S.selBoxes = [];
    S.scene.updateMatrixWorld(true); const m4 = new T.Matrix4();
    sel.forEach(id => { const g = S.groups.get(id); if (!g) return; const b = new T.Box3(); g.traverse(m => { if (!m.isMesh || m.userData.beam || !m.geometry || (m.material && m.material.visible === false)) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); if (m.isInstancedMesh) { for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); b.union(m.geometry.boundingBox.clone().applyMatrix4(m4.premultiply(m.matrixWorld))); } } else b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }); if (b.isEmpty()) return; b.expandByScalar(.02); let lc = 0x0ea5e9; try { const c0 = S.C.selColor && S.C.selColor(id); if (c0) lc = new T.Color(c0).getHex(); } catch (e) { } const h = new T.Box3Helper(b, lc); h.userData.selbox = 1; S.scene.add(h); S.selBoxes.push(h); });
    S.need = 3; hook('sel');
  }
  // Ansichts-Optionen (pro Gerät gemerkt)
  const OPT_DEF = { walls: 'cut', beams: false, show: false, shadows: false, labels: false, grid: true, doors: false, sound: true };
  const loadOpt = () => { try { return Object.assign({}, OPT_DEF, JSON.parse(localStorage.getItem('pl3d_opt') || '{}')); } catch (e) { return Object.assign({}, OPT_DEF); } };
  function setOpt(k, v) { if (!S) return; S.opt[k] = v; if (k === 'walls' && PL3D.quest) PL3D.quest('walls'); try { localStorage.setItem('pl3d_opt', JSON.stringify(S.opt)); } catch (e) {} if (['beams', 'show', 'doors'].includes(k)) rebuild(); else applyOpt(); hook('opt', k); }
  function applyOpt() {
    if (!S) return; const o = S.opt, dark = o.show || S.dark;
    S.renderer.setClearColor(o.show ? 0x0b0d12 : (S.dark ? 0x1b1d22 : 0xeef0f4));
    S.hemi.intensity = o.show ? .34 : .95; S.sun.intensity = o.show ? .12 : .7;
    if (S.floor) S.floor.material.color.setHex(o.show ? 0x24272e : (S.dark ? 0x23262d : 0xe6e8ec));
    if (S.grid) S.grid.visible = o.grid !== false && !o.show;
    S.renderer.shadowMap.enabled = !!o.shadows; S.sun.castShadow = !!o.shadows;
    if (o.shadows && S.box) { const b = S.box, r = Math.max(b.x2 - b.x1, b.y2 - b.y1) / 2 + 4, cx = (b.x1 + b.x2) / 2, cz = (b.y1 + b.y2) / 2, c = S.sun.shadow.camera; S.sun.position.set(cx + r * .6, r * 1.6 + 8, cz + r * .8); S.sun.target.position.set(cx, 0, cz); S.scene.add(S.sun.target); c.left = -r * 1.4; c.right = r * 1.4; c.top = r * 1.4; c.bottom = -r * 1.4; c.near = .5; c.far = r * 6 + 30; c.updateProjectionMatrix(); S.sun.shadow.mapSize.set(2048, 2048); S.sun.shadow.bias = -.0005; }
    S.groups.forEach(g => g.traverse(m => { if (m.isMesh && !m.userData.beam) { m.castShadow = !!o.shadows; m.receiveShadow = !!o.shadows; } }));
    S.scene.traverse(m => { if (m.material && m.material.needsUpdate !== undefined && m.isMesh) m.material.needsUpdate = true; });
    void dark;
  }
  // Erweiterungen (Navigation, Bearbeiten, Export) hängen sich hier ein
  const MODS = [];
  function hook(name, a, b) { MODS.forEach(m => { try { m[name] && m[name](S, a, b); } catch (e) { console.error('PL3D', name, e); } }); }
  async function loadPA(mine) {
    try { const ap = typeof api !== 'undefined' ? api : null; if (!ap || !S.C.planId) return; const r = await ap.get('/api/plans/' + encodeURIComponent(S.C.planId) + '/acoustics'); if (S === mine && r && r.data) { S.ac = r.data; addPA(); syncSel(); if (PL3D.cabBuild && (S.C.cables() || []).some(c => /^ac:/.test(String(c.a)) || /^ac:/.test(String(c.b)))) PL3D.cabBuild(S); } } catch (e) { /* ohne Beschallung weiter */ }
  }
  function rebuild() {
    if (!S || !S.scene) return; const sc = S.scene;
    S.groups.forEach(g => { sc.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); });
    (S.selBoxes || []).forEach(h => sc.remove(h)); S.selBoxes = [];
    if (S.grid) { sc.remove(S.grid); S.grid.geometry.dispose(); S.grid.material.dispose(); }
    if (S.floor) { sc.remove(S.floor); S.floor.geometry.dispose(); S.floor.material.dispose(); }
    build(S.C, S.THREE); addPA(); applyOpt(); syncSel(); hook('build'); S.need = 3;
  }
  function size() { if (!S) return; S.need = 3; const r = S.wrap.getBoundingClientRect(); S.renderer.setSize(r.width, r.height, false); S.camera.aspect = r.width / Math.max(1, r.height); S.camera.updateProjectionMatrix(); }

  async function open(C) {
    if (S) return; const host = C.host; S = { C, wrap: document.createElement('div'), opt: loadOpt() };
    S.wrap.className = 'pl-3d'; S.wrap.innerHTML = '<div class="pl-3d-msg">3D wird geladen …</div>'; host.appendChild(S.wrap);
    const mine = S;
    try { await loadJs('/js/vendor/three.min.js'); await loadJs('/js/vendor/three-orbit.js'); } catch (e) { if (S === mine) S.wrap.innerHTML = `<div class="pl-3d-msg">${e.message}</div>`; return; }
    if (S !== mine) return;
    const THREE = window.THREE, w = S.wrap; w.innerHTML = '';
    const dark = isDark(host), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); S.dark = dark; renderer.localClippingEnabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setClearColor(dark ? 0x1b1d22 : 0xeef0f4); renderer.domElement.className = 'pl-3d-cv'; w.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 4000), controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE; controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE; /* links dreht auf leerer Fläche; gewählte Objekte werden direkt gezogen, Mausrad dreht auch */ const altRot = on => { controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE; }; window.addEventListener('keydown', e => { if (e.key === 'Alt') altRot(true); }); window.addEventListener('keyup', e => { if (e.key === 'Alt') altRot(false); }); window.addEventListener('blur', () => altRot(false)); controls.maxPolarAngle = Math.PI / 2 - .02;
    const hemi = new THREE.HemisphereLight(0xffffff, dark ? 0x2a2d35 : 0x9aa3b2, .95); scene.add(hemi); const sun = new THREE.DirectionalLight(0xffffff, .7); sun.position.set(8, 14, 10); scene.add(sun);
    Object.assign(S, { renderer, scene, camera, controls, THREE, hemi, sun });
    build(C, THREE); size(); fit(); applyOpt(); syncSel(); loadPA(mine); hook('open');
    const ui = document.createElement('div'); ui.className = 'pl-3d-ui'; S.ui = ui;
    ui.innerHTML = '<span class="pl-3d-hint" id="pl3-hint"></span>' + (S.guess.length ? `<button type="button" class="pl-3d-warn" title="Diese Objekte haben noch keine Höhe in der Bibliothek, gezeigt wird ${DEF_H * 100} cm. Klick wählt sie aus.">${S.guess.length} Objekt${S.guess.length > 1 ? 'e' : ''} ohne Höhe</button>` : '');
    w.appendChild(ui); ui.querySelector('.pl-3d-warn') && ui.querySelector('.pl-3d-warn').addEventListener('click', () => { C.onPick(S.guess, false); });
    hint('');
    ['pointerdown', 'touchstart', 'wheel', 'mousedown', 'dblclick', 'contextmenu'].forEach(ev => w.addEventListener(ev, e => e.stopPropagation()));
    let dn = null; const cv = renderer.domElement;
    cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', e => {
      if (S.pickOwn) { dn = null; return; }
      if (!dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 5 || e.button === 2) { dn = null; return; } dn = null;
      const r = cv.getBoundingClientRect(), v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(v, camera);
      rc.setFromCamera(v, S.camera); const hit = rc.intersectObjects([...S.groups.values()], true).find(h => h.object.userData.id && h.object.visible); C.onPick(hit ? [hit.object.userData.id] : [], e.shiftKey || e.ctrlKey || e.metaKey);
    });
    S.onKey = e => { if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || (e.target && e.target.isContentEditable)) return; let used = false; MODS.forEach(m => { if (!used && m.key && m.key(S, e)) used = true; }); if (used) { e.preventDefault(); e.stopImmediatePropagation(); return; } if (e.key === 'f' || e.key === 'F') { fit(); e.stopImmediatePropagation(); } };
    S.onKeyUp = e => MODS.forEach(m => m.keyup && m.keyup(S, e)); document.addEventListener('keyup', S.onKeyUp, true);
    document.addEventListener('keydown', S.onKey, true); S.onRes = () => size(); window.addEventListener('resize', S.onRes);
    S.ro = window.ResizeObserver ? new ResizeObserver(size) : null; S.ro && S.ro.observe(w);
    // Gerendert wird nur, wenn sich etwas bewegt oder geändert hat (schont Akku und Lüfter); im Leerlauf zweimal pro Sekunde
    let last = performance.now(), lastR = 0; S.need = 3; controls.addEventListener('change', () => { S.need = 2; });
    const tick = () => { if (S !== mine) return; S.raf = requestAnimationFrame(tick); if (S.xr) return; const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; hook('tick', dt); if (!S.walk) S.controls.update();
      if (!(S.need > 0 || S.fly || S.walk || S.plop || S.drag || now - lastR > 500)) return; S.need = Math.max(0, (S.need || 0) - 1); lastR = now; renderer.render(scene, S.camera); hook('after', dt); }; tick();
  }

  function close() {
    if (!S) return; hook('close'); const s = S; S = null; if (window.AC) AC.ground = null; /* sonst rechnet der 2D-Plan mit der geschlossenen 3D-Ansicht weiter und meldet Fehler */ cancelAnimationFrame(s.raf); document.removeEventListener('keydown', s.onKey, true); document.removeEventListener('keyup', s.onKeyUp, true); window.removeEventListener('resize', s.onRes); s.ro && s.ro.disconnect();
    try { s.scene && s.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); s.renderer && (s.renderer.dispose(), s.renderer.forceContextLoss()); } catch (e) { /* egal */ }
    s.wrap.remove();
  }

  function hint(t) { if (!S || !S.ui) return; const e = S.ui.querySelector('#pl3-hint'); if (e) { e.textContent = t || S.hintDef || 'Ziehen dreht · Rechtsklick verschiebt · Rad zoomt · F zeigt alles · ? Tastenkürzel'; } }
  window.PL3D = { levelAt, open, close, syncSel, fit, rebuild, setOpt, applyOpt, hint, redraw: () => { if (S) S.need = 3; }, use: m => MODS.push(m), S: () => S, lib: { dims, wawiScreen: wawiScreenMat, OPEN, FXH, fxKind, trussSpec, DEF_H },
    cam: () => S && S.camera, tgt: () => S && S.controls.target, isOpen: () => !!S, guess: () => (S ? S.guess : []) };
})();
