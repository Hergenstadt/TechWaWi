// Zusätzliche 3D-Modelle für Bibliotheksobjekte, die vorher nur als Kasten oder Platte erschienen.
// Jedes Modell: h (Höhe in m, Zahl oder Funktion), optional z (Unterkante), hang (darf an Traversen hängen), flat (Bodenmarkierung, keine Kollision),
// build(K, w, dp, h, o, d): baut mit Grundkörpern. Front = −z (wie in 2D „oben“), y nach oben, Maße in Metern.
(function () {
  const M = {};
  const def = (ids, spec) => ids.split(' ').forEach(id => { M[id] = spec; });
  const C = { steel: '#9aa1ab', dark: '#23262c', black: '#15171b', alu: '#c3c7cf', yellow: '#f2c230', red: '#d93a2b', green: '#2f9e5b', white: '#eef0f3', wood: '#b88a57', skin: '#d9b08c' };

  // ───────── Absperrungen und Linienelemente ─────────
  def('barrierF', { h: 1.2, build(K, w, dp) { // Frontbarriere: Stahlgitter mit Fußplatte zum Publikum (+z)
    const st = K.m(C.steel, { metalness: .7, roughness: .35 }), n = Math.max(1, Math.round(w / 1.25));
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n, bw = w / n - .03; K.box(st, bw, .05, .06, x, 1.15, 0); K.box(st, bw, .04, .05, x, .25, 0); [-1, 1].forEach(s => K.box(st, .05, 1.15, .05, x + s * bw / 2, .6, 0)); for (let k = 1; k < 8; k++) K.box(st, .015, .88, .015, x - bw / 2 + k * bw / 8, .7, 0); K.box(st, bw, .02, Math.min(.9, dp * 2), x, .01, Math.min(.45, dp)); [-1, 1].forEach(s => { const sp = K.box(st, .04, .04, .95, x + s * bw * .35, .55, .45); sp.rotation.x = -.86; }); }
  } });
  def('fence', { h: 2, build(K, w) { // Bauzaun: Gitterfelder 3,5 m auf Betonfüßen
    const st = K.m(C.alu, { metalness: .6 }), ft = K.m('#9b9b95', { roughness: .95 }), n = Math.max(1, Math.round(w / 3.5));
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n, bw = w / n - .04; [-1, 1].forEach(s => { K.cyl(st, .02, .02, 2, x + s * bw / 2, 1.08, 0); K.box(ft, .62, .14, .2, x + s * bw / 2, .07, 0); }); K.cyl(st, .02, .02, bw, x, 2.06, 0, 'x'); K.cyl(st, .02, .02, bw, x, .18, 0, 'x'); for (let k = 1; k < 18; k++) K.box(st, .006, 1.86, .006, x - bw / 2 + k * bw / 18, 1.12, 0); for (let k = 1; k < 7; k++) K.box(st, bw, .006, .006, x, .18 + k * .27, 0); }
  } });
  def('rope', { h: .95, build(K, w) { // Kordelabsperrung: Pfosten alle ≤ 2 m, durchhängende Kordel
    const st = K.m(C.alu, { metalness: .8, roughness: .25 }), rp = K.m('#8b1e2b'), n = Math.max(1, Math.ceil(w / 2)), xs = [...Array(n + 1).keys()].map(i => -w / 2 + i * w / n);
    xs.forEach(x => { K.cyl(st, .16, .16, .025, x, .012, 0); K.cyl(st, .022, .022, .92, x, .47, 0); K.ball(st, .035, x, .94, 0); });
    for (let i = 0; i < n; i++) { const a = xs[i], b = xs[i + 1], pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([a + (b - a) * t, .88 - Math.sin(t * Math.PI) * .12, 0]); } K.tube(rp, pts, .012); }
  } });
  def('cbridge cbr1', { h: .07, flat: true, build(K, w, dp) { // Kabelbrücke: Trapezprofil, gelber Deckel
    const g = K.m('#2b2d31', { roughness: .9 }), y = K.m(C.yellow, { roughness: .6 }); K.prism(g, w, dp, .07, .55); K.box(y, w - .02, .006, dp * .3, 0, .073, 0);
  } });
  def('cableTray', { h: .1, build(K, w, dp, h) { const s = K.m(C.alu, { metalness: .7 }); K.box(s, w, .01, dp, 0, .005, 0); [-1, 1].forEach(k => K.box(s, w, h, .01, 0, h / 2, k * dp / 2)); } });
  def('pipe', { h: .05, hang: true, z: (o, C) => (o.z != null ? o.z : (C && +C.data.settings.trussH) || 5), build(K, w) { K.cyl(K.m(C.alu, { metalness: .8, roughness: .3 }), .024, .024, w, 0, .025, 0, 'x'); } });

  // ───────── Personen für den Maßstab (1,75 m) und Markierungen ─────────
  // Menschenfigur: Schuhe, Unter-/Oberschenkel mit Knie, Becken, Rumpf, Schultern, Hals, Kopf mit Haaren, Nase und Ohren, Arme mit Ellbogen und Händen.
  // sit = sitzend (Becken auf Sitzhöhe), hands = [[x,y,z],[x,y,z]] Zielpunkte der Hände, Rückgabe = Schulterhöhe
  const limb = (K, m, r, a, b, r2) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || .01, me = K.cyl(m, r, r2 || r, L, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), V = me.position.constructor; me.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(dx / L, dy / L, dz / L)); return me; };
  const human = (K, o) => { // Figur mit mehr Details: Schuhe mit Sohle, Hose mit Gürtel, Jackett/Hemd mit Kragen, Hals, Gesicht, Haare, Ohren, Hände mit Daumen
    const sit = !!o.sit, dz = o.dz || 0, sk = K.m(o.skin || C.skin, { roughness: .8 }), cl = K.m(o.top || '#4b5563', { roughness: .85 }), pa = K.m(o.pants || '#2d3340', { roughness: .9 }), sh = K.m('#1b1d22', { roughness: .5 }), so = K.m('#0b0c0e', { roughness: .9 }), hr = K.m(o.hair || '#3b2a1e', { roughness: .9 }), bt = K.m('#15171b', { roughness: .5 }), wh = K.m(o.cuff || '#f3f4f6', { roughness: .7 }), ey = K.m('#111', { roughness: .4 });
    const dy = sit ? 0 : (o.dy || 0), ty = sit ? -.34 : dy, tz = sit ? dz + .04 : dz, sc = (me, x, y, z) => { me.scale.set(x, y, z); return me; };
    [-1, 1].forEach(s => { const x = s * .095;
      if (sit) { limb(K, pa, .072, [x, .56, dz], [x, .52, dz - .38], .056); K.ball(pa, .058, x, .52, dz - .38); limb(K, pa, .052, [x, .5, dz - .4], [x, .08, dz - .42], .042); sc(K.ball(sh, .062, x, .052, dz - .48), .95, .62, 1.95); K.box(so, .1, .014, .2, x, .012, dz - .5); }
      else { sc(K.ball(sh, .062, x, dy + .05, dz - .045), .95, .62, 1.95); K.box(so, .1, .014, .22, x, dy + .008, dz - .05); K.cyl(pa, .052, .042, .4, x, dy + .24, dz); K.ball(pa, .052, x, dy + .46, dz); K.cyl(pa, .075, .055, .4, x, dy + .67, dz); K.cyl(pa, .047, .044, .03, x, dy + .1, dz); } });
    sc(K.ball(pa, .145, 0, sit ? .56 : dy + .9, sit ? dz + .02 : dz), 1.15, .75, .85);
    K.cyl(bt, .15, .15, .035, 0, ty + 1.0, tz); K.box(K.m('#c9a24a', { metalness: .8, roughness: .3 }), .035, .025, .006, 0, ty + 1.0, tz - .15); // Gürtel + Schnalle
    K.cyl(cl, .145, .135, .24, 0, ty + 1.02, tz); K.cyl(cl, .185, .15, .3, 0, ty + 1.29, tz); sc(K.ball(cl, .17, 0, ty + 1.42, tz), 1.1, .35, .65);
    K.cyl(cl, .152, .152, .02, 0, ty + .9, tz); sc(K.ball(wh, .06, 0, ty + 1.37, tz - .1), .6, 1.3, .3); // Hemdausschnitt
    K.cyl(sk, .045, .05, .1, 0, ty + 1.5, tz); [-1, 1].forEach(s => { const c = K.box(cl, .05, .012, .05, s * .03, ty + 1.46, tz - .035); c.rotation.z = s * -.5; });
    sc(K.ball(sk, .1, 0, ty + 1.62, tz), .92, 1.12, 1); sc(K.ball(hr, .106, 0, ty + 1.66, tz + .016), .97, .93, 1.03); sc(K.ball(hr, .06, 0, ty + 1.7, tz - .05), 1.2, .5, 1);
    K.ball(sk, .019, 0, ty + 1.6, tz - .1); [-1, 1].forEach(s => { sc(K.ball(sk, .024, s * .094, ty + 1.62, tz), .5, 1, .8); sc(K.ball(ey, .01, s * .035, ty + 1.64, tz - .085), 1, 1, .6); K.box(hr, .04, .006, .01, s * .035, ty + 1.665, tz - .092); });
    K.box(K.m('#8f4a4a', { roughness: .7 }), .03, .006, .008, 0, ty + 1.57, tz - .091);
    const shy = ty + 1.4; [-1, 1].forEach((s, i) => { const S = [s * .21, shy, tz], H = (o.hands && o.hands[i]) || (sit ? [s * .15, shy - .42, dz - .2] : [s * .25, shy - .62, tz + .02]), E = [(S[0] + H[0]) / 2 + s * .04, (S[1] + H[1]) / 2 - .08, (S[2] + H[2]) / 2 + .03];
      K.ball(cl, .064, S[0], S[1], S[2]); limb(K, cl, .05, S, E, .043); K.ball(cl, .046, E[0], E[1], E[2]); limb(K, cl, .043, E, H, .036); K.ball(wh, .034, H[0], H[1], H[2]); const hd = sc(K.ball(sk, .042, H[0], H[1], H[2]), .85, 1, 1.2); [-1, 0, 1].forEach(f => sc(K.ball(sk, .014, H[0] + f * .018, H[1] - .028, H[2] - .03), 1, 1, 1.4)); K.ball(sk, .013, H[0] + s * -.036, H[1] + .005, H[2] - .015); });
    return shy; };
  const person = vest => ({ h: 1.75, build(K, w, dp, h, o) {
    human(K, { top: vest || '#4b5563' }); if (o && o.lib === 'security') K.box(K.m('#f2f2f2'), .22, .06, .01, 0, 1.25, -.2);
  } });
  const BLK = { top: '#101215', pants: '#14161a', cuff: '#1c1f24' }; // Crew in Schwarz
  M.person = person('#4b5563'); M.performer = person('#7c3aed'); M.security = person('#f59e0b');
  M.tech = { h: 1.75, build(K) { human(K, Object.assign({}, BLK)); } };
  M.camOp = { h: 1.75, build(K) { // Kameramann: schwarz gekleidet, großes Intercom-Headset (Muscheln, Bügel, Schwanenhals-Mikro)
    human(K, Object.assign({}, BLK, { hands: [[-.2, .98, -.22], [.2, .98, -.22]] }));
    const hs = K.m('#16181c', { roughness: .55, metalness: .2 }), pad = K.m('#0a0b0d', { roughness: .9 }), hi = K.m('#2a2d33', { roughness: .5 }), y = 1.63;
    [-1, 1].forEach(s => { K.cyl(hs, .062, .062, .05, s * .118, y, 0, 'x'); K.cyl(pad, .056, .056, .022, s * .097, y, 0, 'x'); K.cyl(hi, .035, .035, .012, s * .146, y, 0, 'x'); });
    K.tube(hs, [[-.118, y + .04, 0], [-.112, 1.76, .0], [-.06, 1.81, .0], [0, 1.82, .0], [.06, 1.81, .0], [.112, 1.76, .0], [.118, y + .04, 0]], .009);
    K.tube(hs, [[-.14, y - .02, -.01], [-.13, 1.56, -.07], [-.09, 1.545, -.115], [-.04, 1.55, -.125]], .005); K.ball(K.m('#0a0b0d', { roughness: .6 }), .014, -.036, 1.55, -.128);
    K.box(K.m('#c43a2f', { roughness: .6 }), .02, .008, .004, -.146, y + .012, 0.0); } };
  // ───────── Stadtkapelle: Musiker mit Instrument (Front = −z). Arme laufen von der Schulter über den Ellbogen zu den Händen am Instrument ─────────
  const musBody = (K, col, sit, dy, dz, hands) => { dz = dz || 0; const ch = K.m('#3a3f48', { roughness: .7 });
    if (sit) { K.box(ch, .44, .045, .42, 0, .45, dz); K.box(ch, .4, .3, .03, 0, .7, dz + .2); [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]].forEach(([x, z]) => K.box(ch, .03, .44, .03, x, .22, dz + z)); }
    return human(K, { top: col, sit, dy: dy || 0, dz, hands }); };
  const gold = (K) => K.m('#d9a520', { roughness: .25, metalness: .85 });
  def('muDrum', { h: 1.4, ownH: true, build(K, w, dp) { musBody(K, '#334155', true, 0, .25, [[-.12, .74, -.12], [.12, .74, -.12]]); const dr = K.m('#1f2937', { roughness: .4 }), sk = K.m('#f1f5f9', { roughness: .5 }), mt = K.m('#9aa1ab', { metalness: .8, roughness: .3 }), cy = gold(K);
    K.cyl(dr, .24, .24, .4, 0, .3, -.5, 'z'); K.cyl(sk, .235, .235, .01, 0, .3, -.71, 'z'); [-1, 1].forEach(s2 => { const t = K.cyl(dr, .12, .12, .14, s2 * .15, .66, -.55); t.rotation.x = -.25; K.cyl(sk, .115, .115, .006, s2 * .15, .735, -.58); });
    K.cyl(dr, .16, .16, .17, 0, .64, -.1); K.cyl(sk, .155, .155, .006, 0, .73, -.1); K.cyl(dr, .2, .2, .42, .6, .42, -.25); K.cyl(sk, .195, .195, .006, .6, .63, -.25);
    K.cyl(mt, .012, .012, .8, -.55, .4, -.3); K.cyl(cy, .15, .15, .008, -.55, .82, -.3); K.cyl(cy, .15, .15, .008, -.55, .84, -.3);
    [[-.45, -.8], [.5, -.7]].forEach(([x, z]) => { K.cyl(mt, .01, .01, 1.0, x, .6, z); K.cyl(cy, .23, .23, .008, x, 1.12, z).rotation.z = .12; }); limb(K, K.m('#e8d7b0'), .008, [-.12, .74, -.12], [-.1, .74, -.42]); limb(K, K.m('#e8d7b0'), .008, [.12, .74, -.12], [.1, .74, -.42]); } });
  def('muGuitar', { h: 1.75, ownH: true, build(K) { musBody(K, '#7c2d12', false, 0, 0, [[-.4, 1.27, -.18], [.1, 1.02, -.2]]); const bd = K.m('#b91c1c', { roughness: .3, metalness: .2 }), nk = K.m('#3b2314'), st = K.m('#111');
    const b = K.box(bd, .34, .4, .05, .04, 1.0, -.16); b.rotation.z = .25; limb(K, nk, .022, [-.08, 1.06, -.17], [-.55, 1.3, -.17]); const hs = K.box(st, .05, .09, .025, -.6, 1.33, -.17); hs.rotation.z = 1.1; K.box(st, .04, .06, .04, .04, 1.0, -.2); limb(K, st, .01, [.13, 1.14, -.13], [.15, 1.4, -.02]); } });
  def('muTrumpet', { h: 1.3, ownH: true, build(K) { musBody(K, '#1e3a8a', true, 0, 0, [[-.05, 1.2, -.44], [.04, 1.26, -.27]]); const g = gold(K); K.cyl(g, .012, .012, .5, 0, 1.22, -.3, 'z'); K.cyl(g, .07, .014, .16, 0, 1.22, -.62, 'z'); [-1, 0, 1].forEach(i => K.cyl(g, .008, .008, .07, i * .025, 1.27, -.28)); K.cyl(g, .012, .012, .12, 0, 1.2, -.12, 'z'); } });
  def('muConductor', { h: 1.95, ownH: true, build(K) { const dk = K.m('#9aa1ab', { roughness: .7 }); K.box(dk, .8, .2, .8, 0, .1, 0); musBody(K, '#111827', false, .2, 0, [[-.3, 1.55, -.28], [.3, 1.95, -.24]]); limb(K, K.m('#fff'), .005, [.3, 1.95, -.24], [.5, 2.2, -.38]);
    const pc = K.m('#4b5563', { metalness: .6 }); K.cyl(pc, .012, .012, .9, 0, .65, -.62); K.box(pc, .5, .02, .3, 0, 1.12, -.62).rotation.x = .5; K.box(K.m('#f8fafc'), .46, .005, .26, 0, 1.13, -.625).rotation.x = .5; } });
  def('muSax', { h: 1.3, ownH: true, build(K) { musBody(K, '#065f46', true, 0, 0, [[-.05, .98, -.22], [.06, .78, -.27]]); const g = gold(K); const t = K.cyl(g, .028, .05, .78, 0, .78, -.2); t.rotation.x = .18; K.cyl(g, .095, .045, .2, 0, .42, -.31).rotation.x = -.45; K.cyl(g, .012, .012, .14, 0, 1.18, -.12).rotation.x = -.9; [0, 1, 2, 3].forEach(i => K.cyl(K.m('#e5e7eb', { metalness: .8 }), .012, .012, .012, 0, .62 + i * .1, -.26 - i * .015, 'z')); } });
  def('muTrombone', { h: 1.3, ownH: true, build(K) { musBody(K, '#7f1d1d', true, 0, 0, [[-.06, 1.2, -.28], [.05, 1.2, -.72]]); const g = gold(K); [-1, 1].forEach(s2 => K.cyl(g, .01, .01, .85, s2 * .045, 1.2, -.52, 'z')); K.cyl(g, .01, .01, .09, 0, 1.2, -.95).rotation.z = 1.57; K.cyl(g, .01, .01, .4, -.12, 1.3, -.28, 'z'); K.cyl(g, .01, .01, .12, -.06, 1.26, -.1).rotation.z = 1.2; K.cyl(g, .13, .02, .26, -.12, 1.3, -.58, 'z'); K.cyl(g, .012, .012, .1, 0, 1.22, -.08, 'z'); } });
  def('muClarinet', { h: 1.3, ownH: true, build(K) { musBody(K, '#4c1d95', true, 0, 0, [[-.02, .98, -.27], [.02, .8, -.36]]); const bk = K.m('#111317', { roughness: .4 }); limb(K, bk, .017, [0, 1.16, -.14], [0, .62, -.5]); K.cyl(bk, .038, .02, .08, 0, .6, -.52).rotation.x = .75; [0, 1, 2, 3, 4].forEach(i => K.ball(K.m('#cbd5e1', { metalness: .9 }), .011, 0, 1.06 - i * .09, -.2 - i * .06)); } });
  def('muFlute', { h: 1.3, ownH: true, build(K) { musBody(K, '#9d174d', true, 0, 0, [[.1, 1.16, -.16], [.32, 1.16, -.16]]); const sv = K.m('#e2e8f0', { metalness: .9, roughness: .2 }); K.cyl(sv, .01, .01, .66, .12, 1.18, -.12, 'x'); [0, 1, 2, 3].forEach(i => K.ball(sv, .011, .02 + i * .14 + .1, 1.2, -.12)); } });
  def('muTuba', { h: 1.3, ownH: true, build(K) { musBody(K, '#78350f', true, 0, 0, [[-.2, 1.0, -.38], [.2, .92, -.38]]); const g = gold(K); K.cyl(g, .2, .2, .4, 0, .8, -.34); K.cyl(g, .13, .13, .42, 0, .8, -.34).position.y += .01; K.cyl(g, .34, .12, .5, 0, 1.38, -.34); limb(K, g, .02, [0, 1.12, -.1], [0, 1.0, -.3]); [-1, 0, 1].forEach(i => K.cyl(g, .012, .012, .08, i * .04, 1.05, -.45)); } });
  def('muTimp', { h: 1.2, ownH: true, build(K, w) { musBody(K, '#0f172a', false, 0, .45, [[-.2, 1.02, .1], [.2, 1.02, .1]]); const cu = K.m('#c2793c', { roughness: .3, metalness: .7 }), hd = K.m('#f1e4cf', { roughness: .8 }), mt = K.m('#9aa1ab', { metalness: .8 });
    [-.55, -.18, .2, .55].forEach((x, i) => { const r = .3 - i * .02, xx = x * (w / 1.6); K.cyl(cu, r, r * .55, .42, xx, .62, -.2); K.cyl(hd, r, r, .012, xx, .84, -.2); K.cyl(mt, .012, .012, .45, xx, .2, -.2); }); } });
  def('crowd', { h: 1.75, flat: true, build(K, w, dp) { // Publikum: Figuren in lockerer Dichte (ca. 1 pro m², höchstens 600)
    const n = Math.min(600, Math.max(1, Math.round(w * dp * 1))), cols = Math.max(1, Math.round(Math.sqrt(n * w / dp))), rows = Math.max(1, Math.ceil(n / cols)), pts = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols && pts.length < n; c++) { const j = Math.sin((r * 31 + c * 17) * 12.9898) * 43758.5453, f = j - Math.floor(j); pts.push([-w / 2 + (c + .5 + (f - .5) * .5) * w / cols, -dp / 2 + (r + .5 + (Math.cos(j) * .25)) * dp / rows, .9 + f * .2]); }
    K.instances(K.m('#556070', { roughness: .9 }), 'capsule', pts.map(p => [p[0], 0, p[1], p[2]]));
  } });
  const decal = (col, shape) => ({ h: .01, flat: true, build(K, w, dp) { const m = K.m(col, { roughness: .9, transparent: true, opacity: .9 }); if (shape === 'arrow') { K.shape(m, [[-w / 2, -dp * .2], [w / 2 - dp * .5, -dp * .2], [w / 2 - dp * .5, -dp / 2], [w / 2, 0], [w / 2 - dp * .5, dp / 2], [w / 2 - dp * .5, dp * .2], [-w / 2, dp * .2]], .006); } else if (shape === 'round') K.cyl(m, w / 2, w / 2, .006, 0, .003, 0); else K.box(m, w, .006, dp, 0, .003, 0); } });
  M.arrow = decal('#22c55e', 'arrow'); M.front = decal('#0ea5e9', 'arrow'); M.north = decal('#ef4444', 'arrow'); M.numMarker = decal('#f59e0b', 'round'); M.assembly = decal('#16a34a', 'box');
  const wallItem = (h, z, col, kind) => ({ h, z: o => (o.z != null ? o.z : z), build(K, w, dp, hh) { const m = K.m(col, { roughness: .5 }); if (kind === 'cyl') { K.cyl(m, .08, .08, hh * .8, 0, hh * .4, 0); K.cyl(K.m(C.black), .03, .03, hh * .2, 0, hh * .9, 0); } else if (kind === 'sign') { K.box(K.m(col, { emissive: col, emissiveIntensity: .35 }), Math.min(w, .4), hh, .03, 0, hh / 2, 0); K.box(K.m('#ffffff', { emissive: '#ffffff', emissiveIntensity: .3 }), Math.min(w, .4) * .3, hh * .5, .032, -Math.min(w, .4) * .2, hh / 2, 0); } else K.box(m, Math.min(w, .45), hh, Math.min(dp, .16), 0, hh / 2, 0); } });
  M.extinguisher = wallItem(.6, 0, C.red, 'cyl'); M.aed = wallItem(.45, 1.1, C.green); M.hydrant = wallItem(.7, .5, C.red); M.alarm = wallItem(.12, 1.4, C.red); M.exit = wallItem(.2, 2.1, C.green, 'sign'); M.aid = wallItem(.2, 2.1, C.green, 'sign');

  // ───────── Anschlüsse: Wanddosen und Bodentanks (Platte an der Wand, Buchsen ragen in den Raum, Front = −z) ─────────
  const PK = { schuko: '#e9e4d6', cee16b: '#2a5fd1', cee16: '#d93a2b', cee32: '#d93a2b', cee63: '#d93a2b', plock: '#23262c', xlr: '#2b2f37', dmx: '#2b2f37', rj45: '#e9ecef' };
  const pkInfo = o => { const P = window.PL && window.PL.ports, l = P && window.PL.MAP[o && o.lib]; return { kinds: P && o ? P.kindsOf(o) : ['schuko'], tank: !!(l && l.port && l.port.tank), l }; };
  // Unterputz-Buchse: nur der Zierring und die Buchse selbst stehen wenige Millimeter vor der Fläche, der Körper sitzt in der Wand bzw. im Boden.
  // (x,y,z) = Mittelpunkt der Buchse auf der Blendenfläche; up = Bodentank (Normale nach oben), sonst Wand (Normale −z)
  const portSock = (K, k, x, y, z, up) => {
    const ax = up ? 'y' : 'z', at = (dx, dy, d) => up ? [x + dx, y + d, z + dy] : [x + dx, y + dy, z - d]; // dy = Querrichtung (Wand: oben, Boden: hinten/vorn)
    const cyl = (m, r, d0, d1, dx, dy) => { const q = at(dx || 0, dy || 0, (d0 + d1) / 2); return K.cyl(m, r, r, Math.abs(d1 - d0), q[0], q[1], q[2], ax); };
    const box = (m, w, hh, d0, d1, dx, dy) => { const q = at(dx || 0, dy || 0, (d0 + d1) / 2), dd = Math.abs(d1 - d0); return up ? K.box(m, w, dd, hh, q[0], q[1], q[2]) : K.box(m, w, hh, dd, q[0], q[1], q[2]); };
    const col = K.m(PK[k] || '#ddd', { roughness: .45, metalness: .1 }), dk = K.m('#0b0c0e', { roughness: .9 }), mt = K.m('#c9ced6', { metalness: .85, roughness: .25 }), br = K.m('#d9b44a', { metalness: .9, roughness: .3 });
    const r = ({ cee16b: .036, cee16: .036, cee32: .044, cee63: .056, plock: .042, schuko: .033, xlr: .024, dmx: .024 })[k];
    if (k === 'rj45') { box(K.m('#f3f4f6', { roughness: .5 }), .03, .03, -.001, .005); box(dk, .0215, .0155, 0, .0052); box(K.m('#4b5563'), .0235, .0015, 0, .0054, 0, .0085); for (let i = 0; i < 8; i++) box(br, .0013, .0035, .0004, .0056, -.0095 + i * .0027, -.002); return; }
    if (k === 'schuko') { // runde Dose mit Schutzkontakt-Klammern und zwei Kontaktlöchern
      cyl(K.m('#eceae3', { roughness: .5 }), r * 1.12, -.001, .004); cyl(dk, r * .86, 0, .0042); cyl(K.m('#f4f2ea', { roughness: .5 }), r * .55, .0042, .0046);
      [-1, 1].forEach(sd => { cyl(dk, .0043, 0, .0049, sd * .0095, 0); cyl(mt, .0042, .0047, .0049, sd * .0095, 0); box(mt, .012, .005, 0, .005, 0, sd * r * .86); }); return; }
    if (k === 'plock') { cyl(K.m('#1b1d22', { roughness: .5 }), r * 1.1, -.001, .008); cyl(mt, r * .86, .008, .0092); cyl(dk, r * .66, 0, .0094); cyl(K.m('#d93a2b'), r * .24, .0045, .0098); return; }
    if (k === 'xlr' || k === 'dmx') { // Neutrik-Einbaubuchse D-Format
      box(mt, .026, .03, -.001, .004); cyl(k === 'dmx' ? K.m('#a855f7', { roughness: .4 }) : K.m('#1b1d22', { roughness: .5 }), r * .76, .004, .007); cyl(dk, r * .6, .004, .0075);
      const pins = k === 'dmx' ? 5 : 3; for (let i = 0; i < pins; i++) { const a = (-Math.PI / 2) + (i - (pins - 1) / 2) * .78; cyl(br, .0022, .004, .0075, Math.cos(a) * r * .34, Math.sin(a) * r * .34); }
      box(mt, .005, .003, .004, .006, 0, -r * .66); return; }
    cyl(col, r * 1.1, -.001, .006); cyl(dk, r * .8, 0, .0065); cyl(K.m('#e5e7eb', { roughness: .5 }), r * .26, .0065, .0072); // CEE: farbiger Ring, Einsatz mit Kontaktstiften
    const np = k === 'cee16b' ? 3 : 5; for (let i = 0; i < np; i++) { const a = Math.PI / 2 + i * Math.PI * 2 / np; cyl(br, .0032, .0065, .0072, Math.cos(a) * r * .52, Math.sin(a) * r * .52); }
    box(col, .012, .008, .006, .0095, 0, r * .98);
  };
  def('pSchuko pSchukoD pCee16b pCee16 pCee32 pCee63 pPlock pXlr pXlr2 pDmx pRj pRjD', { h: .14, z: o => (o && o.z != null ? o.z : .3), build(K, w, dp, hh, o) {
    // Unterputz: Dose liegt in der Wand (Rückseite = +z, dort verschwindet der Körper in der Wand), vorn nur dünne Blende (8 mm) mit Buchsen
    const { kinds } = pkInfo(o), n = kinds.length, xs = n === 1 ? [0] : [-w / 4, w / 4], back = dp / 2, pl = K.m('#eceae4', { roughness: .45 }), ed = K.m('#cfd2d6', { roughness: .5 });
    const pw = n === 1 ? Math.max(.085, w * .62) : Math.max(.16, w * .98), ph = Math.min(hh, .085 + (kinds.some(k => /cee63/.test(k)) ? .045 : kinds.some(k => /cee/.test(k) || k === 'plock') ? .02 : 0));
    K.edges ? K.edges(K.box(pl, pw, ph, .008, 0, hh / 2, back - .004), 0xb8bcc2) : K.box(pl, pw, ph, .008, 0, hh / 2, back - .004);
    K.box(ed, pw + .004, ph + .004, .002, 0, hh / 2, back - .0005); // Putzrand an der Wand
    K.box(K.m('#2e3138', { roughness: .8 }), pw * .94, ph * .94, .02, 0, hh / 2, back + .012); // Einbaukasten (steckt in der Wand)
    kinds.forEach((k, i) => portSock(K, k, xs[i], hh / 2, back - .008, false));
  } });
  def('pFloor', { h: .012, flat: true, z: o => (o && o.z != null ? o.z : 0), build(K, w, dp, hh, o) {
    // Bodentank: Rahmen bündig im Boden, Deckel als Metallplatte (leicht erhöht) mit Buchsen
    const { kinds } = pkInfo(o); K.box(K.m('#6b7079', { metalness: .7, roughness: .35 }), w, .008, dp, 0, .004, 0); K.box(K.m('#c9ced6', { metalness: .55, roughness: .4 }), w - .035, .004, dp - .035, 0, .01, 0);
    K.box(K.m('#0b0c0e'), w - .06, .0015, dp - .06, 0, .0122, 0);
    const pos = [[-w / 4, -dp / 4], [w / 4, -dp / 4], [-w / 4, dp / 4], [w / 4, dp / 4]]; kinds.forEach((k, i) => portSock(K, k, pos[i][0], .0125, pos[i][1], true));
  } });
  def('truck', { h: 4, build(K, w, dp) { const L = w; cab(K, -L / 2 + 1.2, 2.3, dp, 3.1, '#e8e8ea'); K.box(K.m('#dfe2e7', { roughness: .6 }), L - 2.6, 2.75, dp, 1.3, 1.25 + 1.375, 0); K.box(K.m('#555a62'), L - 1.2, .25, dp * .9, .6, 1.05, 0); wheels(K, w, dp, [-L / 2 + 1.1, -L / 2 + 3.2, L / 2 - 3.5, L / 2 - 2.2, L / 2 - .9], .5); } });
  def('van', { h: 2.6, build(K, w, dp) { const m = K.m('#f1f2f4', { roughness: .4, metalness: .2 }); K.box(m, w - 1.1, 2.1, dp, .55, .4 + 1.05, 0); K.box(m, 1.1, 1.2, dp, -w / 2 + .55, .4 + .6, 0); const sh = [[-w / 2 + 1.1, 2.5], [-w / 2 + 1.1, 1.6], [-w / 2 + .2, 1.55]]; void sh; K.box(K.glass(), .02, .55, dp * .85, -w / 2 + .9, 1.75, 0).rotation.z = .55; wheels(K, w, dp, [-w / 2 + 1, w / 2 - 1.1], .36); } });
  def('car', { h: 1.5, build(K, w, dp) { const m = K.m('#3b82f6', { roughness: .35, metalness: .4 }); K.box(m, w, .65, dp * .96, 0, .3 + .33, 0); K.box(m, w * .5, .5, dp * .88, -w * .02, 1.2, 0); K.box(K.glass(), w * .48, .44, dp * .9, -w * .02, 1.2, 0); wheels(K, w, dp * .96, [-w / 2 + .8, w / 2 - .8], .32); } });
  def('forklift', { h: 2.2, build(K, w, dp) { const y = K.m('#f2a516', { roughness: .5 }), d = K.m(C.dark); K.box(y, w * .55, 1.1, dp, w * .1, .65, 0); K.box(d, w * .3, .05, dp, w * .05, 2.15, 0); [-1, 1].forEach(s => K.box(d, .06, 2.1, .06, w * .05 + s * w * .13, 1.1, s * dp * .4)); K.box(d, .12, 2.1, dp * .8, -w * .2, 1.1, 0); [-1, 1].forEach(s => K.box(K.m(C.steel), w * .4, .05, .1, -w * .4, .1, s * .3)); wheels(K, w * .6, dp, [-w * .05, w * .3], .3); } });
  const boxBody = (col, rib) => ({ h: o => (o.lib === 'wcCabin' ? 2.3 : o.lib === 'container' ? 2.6 : o.lib === 'foodtruck' ? 3 : 2.8), build(K, w, dp, h, o) {
    const m = K.m(col, { roughness: .6, metalness: .25 }), raised = o.lib !== 'container' && o.lib !== 'wcCabin', y0 = raised ? .45 : 0, bh = h - y0;
    K.box(m, w, bh, dp, 0, y0 + bh / 2, 0); if (rib) for (let i = 1; i < Math.round(w / .3); i++) K.box(m, .04, bh * .9, dp + .03, -w / 2 + i * .3, y0 + bh / 2, 0);
    if (raised) { wheels(K, w, dp, o.lib === 'foodtruck' ? [-w / 2 + 1, w / 2 - 1.2] : [0], .35); K.box(K.m(C.dark), w * .9, .15, dp * .5, 0, .4, 0); }
    if (o.lib === 'foodtruck') { K.box(K.m('#1f2937'), w * .5, 1, .02, w * .05, y0 + 1.5, -dp / 2 - .01); K.box(m, w * .5, .03, .6, w * .05, y0 + 2.05, -dp / 2 - .3).rotation.x = -.25; cab(K, -w / 2 + .7, 1.4, dp, 2.6, col); }
    if (o.lib === 'wcWagon' || o.lib === 'wcCabin' || o.lib === 'trailer') { const dw = o.lib === 'wcCabin' ? .7 : .8, n = o.lib === 'wcWagon' ? 3 : 1; for (let i = 0; i < n; i++) { const x = n > 1 ? -w / 2 + (i + .5) * w / n : 0; K.box(K.m(o.lib === 'wcCabin' ? '#1d4ed8' : '#9aa1ab'), dw, 1.95, .02, x, y0 + 1, -dp / 2 - .01); } if (o.lib === 'wcCabin') K.box(K.m(C.white), w + .04, .08, dp + .04, 0, h - .04, 0); }
  } });
  M.container = boxBody('#2f6f9e', true); M.trailer = boxBody('#e5e7eb'); M.foodtruck = boxBody('#f97316'); M.wcWagon = boxBody('#e5e7eb'); M.wcCabin = boxBody('#2563eb');

  // ───────── Strom und Netzwerk: Gehäuse mit Griffen, Buchsenfeld und Rollen ─────────
  const caseBox = (h, col, opt) => ({ h, build(K, w, dp, hh, o) {
    opt = opt || {}; const m = K.m(col || '#2a2d33', { roughness: .65, metalness: .25 }), y0 = opt.castors ? .1 : 0, bh = hh - y0;
    const b = K.box(m, w, bh, dp, 0, y0 + bh / 2, 0); K.edges(b, 0x0b0c0e);
    if (opt.castors) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.cyl(K.m('#111'), .045, .045, .04, a * (w / 2 - .08), .05, c * (dp / 2 - .08), 'x'));
    if (opt.handles) [-1, 1].forEach(s => K.box(K.m(C.alu, { metalness: .7 }), .02, .04, .14, s * (w / 2 + .01), y0 + bh * .7, 0));
    if (opt.sockets) { const n = Math.max(2, Math.min(8, Math.round(w / .1))); for (let i = 0; i < n; i++) K.cyl(K.m(i % 3 === 0 ? '#2563eb' : C.red), .022, .022, .02, -w / 2 + (i + .5) * w / n, y0 + bh * .45, -dp / 2 - .008, 'z'); }
    if (opt.led) K.cyl(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .7 }), .008, .008, .006, w * .35, y0 + bh * .8, -dp / 2 - .004, 'z');
    if (opt.vent) for (let i = 0; i < 6; i++) K.box(K.m('#111'), w * .5, .012, .01, -w * .15, y0 + bh * (.25 + i * .1), -dp / 2 - .004);
    if (opt.antenna) [-1, 1].forEach(s => K.cyl(K.m(C.black), .006, .006, .16, s * w * .3, hh + .08, dp * .3));
    void o;
  } });
  M.gen = caseBox(1.05, '#d6c12a', { vent: true, sockets: true }); M.dist = caseBox(.45, '#e9eaec', { sockets: true, handles: true }); M.bigdist = caseBox(1, '#2a2d33', { castors: true, sockets: true, handles: true, led: true });
  M.powerlock = caseBox(.5, '#2a2d33', { sockets: true }); M.trafo = caseBox(.7, '#a7adb5', { vent: true, handles: true }); M.usv = caseBox(.4, '#2a2d33', { led: true, handles: true }); M.cee = caseBox(.35, '#e9eaec', { sockets: true });
  M.vt16 = caseBox(.18, '#e9eaec', { sockets: true, handles: true }); M.vt32 = caseBox(.22, '#2a2d33', { sockets: true, handles: true });
  M.switch = caseBox(.05, '#30343b', { led: true }); M.router = caseBox(.05, '#e9eaec', { led: true, antenna: true }); M.fiber = caseBox(.1, '#e9eaec', { led: true }); M.printer = caseBox(.3, '#e9eaec');
  M.caseStack = caseBox(1, '#202226', { castors: true, handles: true }); M.gCase = caseBox(.3, '#202226', { handles: true });
  // UniFi: Access Points und Gateways je nach gewähltem Modell (o.mdl), sonst Standardform
  const apLook = n => { n = String(n || ''); const L = x => x.test(n);
    if (L(/in-?wall/i)) return { k: 'wall' }; if (L(/mesh/i)) return { k: 'mesh' }; if (L(/nano ?hd/i)) return { k: 'sq', s: .16, t: .034 }; if (L(/flex ?hd/i)) return { k: 'sq', s: .19, t: .042 };
    if (L(/extender/i)) return { k: 'plug' }; if (L(/enterprise|u7 ?pro|u6 ?pro|ac ?pro/i)) return { k: 'disc', d: .21, t: .035 }; if (L(/lr/i)) return { k: 'disc', d: .2, t: .036 };
    if (L(/u7|u6/i)) return { k: 'disc', d: .17, t: .033 }; if (L(/ac ?lite/i)) return { k: 'disc', d: .17, t: .032 }; return { k: 'disc', d: .2, t: .04 }; };
  const apDef = M.ap = { h: .05, z: o => (o.z != null ? o.z : 2.6), hang: true, build(K, w, dp, h, o) {
    const wh = K.m('#f2f3f5', { roughness: .35 }), led = K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .7 }), L = apLook(o && o.mdl);
    if (L.k === 'disc') { K.cyl(wh, L.d / 2, L.d / 2 * .94, L.t, 0, L.t / 2, 0); K.cyl(led, L.d * .2, L.d * .2, .004, 0, -.001, 0); }
    else if (L.k === 'sq') { K.box(wh, L.s, L.t, L.s, 0, L.t / 2, 0); K.cyl(led, L.s * .16, L.s * .16, .004, 0, -.001, 0); }
    else if (L.k === 'mesh') { K.box(wh, .075, .2, .042, 0, .1, 0); K.box(led, .014, .014, .004, 0, .02, -.022); }
    else if (L.k === 'wall') { K.box(wh, .12, .12, .03, 0, .06, 0); K.box(K.m('#c9ced6'), .1, .006, .004, 0, .1, -.016); K.box(led, .01, .01, .004, .04, .03, -.016); }
    else { K.box(wh, .09, .12, .05, 0, .06, 0); K.box(led, .012, .012, .004, 0, .02, -.026); } } };
  def('ap', apDef);
  const rtLook = n => { n = String(n || ''); if (/^(udmp|udmse|udmpm|uxgp)$/.test(n)) return { k: 'rack', lcd: n !== 'uxgp' && n !== 'udmp' }; if (/^udmp/.test(n)) return { k: 'rack' };
    if (n === 'udm') return { k: 'tower', w: .11, h: .1, d: .11 }; if (n === 'udr' || n === 'udr7') return { k: 'tower', w: .1, h: .16, d: .09 };
    if (/^ucg|^uxgl|^usg/.test(n)) return { k: 'mini', w: n === 'ucgm' ? .16 : .12, h: n === 'ucgm' ? .035 : .03, d: .12 }; return null; };
  const rtOrig = M.router; def('router', { h: .05, build(K, w, dp, h, o) { const L = rtLook(o && o.mdl); if (!L) return rtOrig.build(K, w, dp, h, o);
    const wh = K.m('#eceef1', { roughness: .4 }), sv = K.m('#b8bdc6', { metalness: .6, roughness: .35 }), bk = K.m('#15171b'), led = K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .8 });
    if (L.k === 'rack') { K.box(sv, .44, .044, .28, 0, .022, 0); [-1, 1].forEach(s => K.box(bk, .02, .03, .005, s * .2, .022, -.142)); K.box(bk, .3, .02, .004, -.04, .022, -.142); if (L.lcd) K.box(K.m('#0b1220', { emissive: '#1d4ed8', emissiveIntensity: .5 }), .045, .028, .004, .15, .022, -.143); K.box(led, .008, .008, .004, -.18, .035, -.143); }
    else if (L.k === 'tower') { K.box(wh, L.w, L.h, L.d, 0, L.h / 2, 0); K.cyl(led, L.w * .3, L.w * .3, .004, 0, L.h + .002, 0); K.box(bk, L.w * .8, .003, .003, 0, L.h * .35, -L.d / 2 - .001); }
    else { K.box(wh, L.w, L.h, L.d, 0, L.h / 2, 0); K.box(led, .012, .006, .004, 0, L.h * .6, -L.d / 2 - .001); } } });
  def('reel', { h: .45, build(K, w, dp, h) { const r = K.m(C.red, { roughness: .5 }), c = K.m('#111'); [-1, 1].forEach(s => K.cyl(r, h / 2, h / 2, .02, 0, h / 2, s * dp * .4, 'z')); K.cyl(c, h * .36, h * .36, dp * .78, 0, h / 2, 0, 'z'); K.box(r, .04, .2, .04, 0, h + .07, 0); } });

  // ───────── Backline und Bühne ─────────
  const stand = (K, x, z, hh) => { const s = K.m(C.black, { metalness: .4 }); K.cyl(s, .012, .012, hh, x, hh / 2, z); for (let i = 0; i < 3; i++) { const a = i * 2.094, l = K.cyl(s, .009, .009, .34, x + Math.cos(a) * .13, .1, z + Math.sin(a) * .13); l.rotation.z = Math.cos(a) * 1.0; l.rotation.x = -Math.sin(a) * 1.0; } };
  // ───────── Mikrofonständer (3.399): Dreibein mit Gummifüßen, Teleskoprohr mit Klemmschrauben, Galgen mit Gegengewicht, Mikrofonklemme ─────────
  const micMats = K => ({ bl: K.m('#17191d', { metalness: .55, roughness: .38 }), cr: K.m('#aeb3bb', { metalness: .85, roughness: .25 }), rb: K.m('#0c0d0f', { roughness: .9 }), kn: K.m('#2a2d33', { roughness: .5 }), gr: K.m('#8e949d', { metalness: .6, roughness: .45 }), mb: K.m('#1d1f24', { roughness: .45 }) });
  // Dreibein: Nabe, drei Beine mit Streben und Gummifüßen, Teleskoprohr (zwei Stufen) mit Klemme; liefert die Rohrspitze
  const micTripod = (K, x, z, h, M2, spread, rot) => {
    spread = spread || .3; rot = rot || .5; const hub = .3, lo = hub + (h - hub) * .62;
    K.cyl(M2.bl, .03, .026, .05, x, hub, z); K.cyl(M2.cr, .034, .034, .006, x, hub + .028, z); // Nabe mit Zierring
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + rot, fx = x + Math.cos(a) * spread, fz = z + Math.sin(a) * spread, mx = x + Math.cos(a) * spread * .5, mz = z + Math.sin(a) * spread * .5;
      K.tube(M2.bl, [[x + Math.cos(a) * .03, hub + .02, z + Math.sin(a) * .03], [mx, hub * .55, mz], [fx, .03, fz]], .0095); // geschwungenes Bein
      K.tube(M2.bl, [[x, hub - .12, z], [mx, hub * .55 + .02, mz]], .005); // Strebe
      K.ball(M2.rb, .02, fx, .02, fz); K.cyl(M2.rb, .016, .02, .022, fx, .013, fz); }
    K.cyl(M2.bl, .0125, .0125, lo - hub, x, (lo + hub) / 2, z); K.cyl(M2.cr, .0135, .0135, .012, x, lo, z); K.cyl(M2.kn, .016, .016, .03, x, lo - .02, z); // Rohr unten, Klemmring, Drehknopf
    K.cyl(M2.cr, .0095, .0095, h - lo + .05, x, (h + lo) / 2 + .01, z); K.ball(M2.kn, .017, x + .022, lo + .012, z); // Rohr oben (verchromt), Klemmschraube
    return [x, h + .035, z]; };
  // Mikrofon mit Klemme: ax = Neigung nach vorn, Länge, Korb
  const micClip = (K, x, y, z, M2, tilt, big, lying) => { const g = K.group(x, y, z, 0), k = g.k; g.g.rotation.x = tilt || 0; const r = big ? .0255 : .0215, L = big ? .2 : .17, zf = -L * .85, zr = L * .15, bd = K.m('#26292f', { metalness: .55, roughness: .4 });
    // Handmikrofon (Dynamisch, nach SM58): Korbgitter mit Ringen, Chrom-Kragen, abgesetzter Korpus, Verjüngung zum XLR-Ende mit Stecker
    k.ball(M2.gr, r * 1.12, 0, 0, zf + r * 1.05); for (let i = -2; i <= 2; i++) k.cyl(M2.cr, r * (1.12 - Math.abs(i) * .12), r * (1.12 - Math.abs(i) * .12), .0016, 0, 0, zf + r * 1.05 + i * r * .42, 'z'); // Korb + Gitterringe
    k.cyl(M2.cr, r * .98, r * .98, .012, 0, 0, zf + r * 2.1, 'z'); k.cyl(M2.cr, r * 1.04, r * 1.04, .004, 0, 0, zf + r * 2.25, 'z'); // Chrom-Kragen
    const z1 = zf + r * 2.3, zEnd = zr; const seg = [[.92, .0], [.88, .25], [.8, .55], [.7, .8], [.62, 1]]; // Korpus verjüngt
    for (let i = 0; i < seg.length - 1; i++) { const za = z1 + (zEnd - z1) * seg[i][1], zb = z1 + (zEnd - z1) * seg[i + 1][1]; k.cyl(i < 2 ? M2.mb : bd, r * seg[i][0], r * seg[i + 1][0], Math.abs(zb - za) + .0005, 0, 0, (za + zb) / 2, 'z'); }
    k.cyl(M2.cr, r * .66, r * .66, .004, 0, 0, z1 + (zEnd - z1) * .5, 'z'); // Zierring
    k.cyl(K.m('#1a1c20', { roughness: .6 }), r * .5, r * .5, .02, 0, 0, zEnd + .008, 'z'); k.cyl(M2.cr, r * .42, r * .42, .012, 0, 0, zEnd + .024, 'z'); // XLR-Hülse
    k.tube(K.m('#0d0e10', { roughness: .8 }), lying ? [[0, 0, zEnd + .03], [.03, 0, zEnd + .1], [.02, 0, zEnd + .2]] : [[0, 0, zEnd + .03], [0, -.03, zEnd + .09], [0, -.12, zEnd + .13]], .0042); // Kabel
    if (!lying) { k.cyl(M2.bl, .014, .014, .025, 0, -r - .004, -.01); k.box(M2.bl, .036, .012, .03, 0, -r - .024, -.01); } }; // Mikrofonklemme
  def('mic', { h: 1.6, build(K) { const M2 = micMats(K), top = micTripod(K, 0, .12, 1.12, M2, .32, .5), th = Math.PI * .27;
    // Kupplung und Galgen mit Gegengewicht
    K.box(M2.bl, .05, .05, .05, top[0], top[1] + .0, top[2]); K.ball(M2.kn, .022, top[0] + .035, top[1], top[2]);
    const b0 = [top[0], top[1] + .02, top[2]], b1 = [0, b0[1] + Math.sin(th) * .72, b0[2] - Math.cos(th) * .72];
    K.tube(M2.bl, [b0, b1], .0095); K.tube(M2.cr, [[0, b0[1] - Math.sin(th) * .22, b0[2] + Math.cos(th) * .22], b0], .0085); K.cyl(M2.bl, .028, .028, .075, 0, b0[1] - Math.sin(th) * .25, b0[2] + Math.cos(th) * .25).rotation.x = th - Math.PI / 2; // Gegengewicht
    K.ball(M2.kn, .015, 0, b1[1], b1[2] + .01); micClip(K, 0, b1[1] - .004, b1[2] - .03, M2, -.3, false); } });
  def('micHand', { h: 1.55, ownH: true, build(K, w, dp, h) { const M2 = micMats(K), top = micTripod(K, 0, 0, h - .22, M2, .3, .5);
    K.cyl(M2.bl, .02, .016, .06, top[0], top[1] + .02, top[2]); K.ball(M2.kn, .012, top[0] + .024, top[1] + .02, top[2]);
    micClip(K, 0, top[1] + .1, top[2] - .01, M2, -.55, true); // Klemme mit Handmikrofon
    K.cyl(K.m('#aeb3bb', { metalness: .7, roughness: .3 }), .004, .004, .006, 0, h - .1, -.02, 'z'); } });
  def('micSet', { h: 1.6, build(K, w) { const M2 = micMats(K), n = 4; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n, hh = .95 + (i % 2) * .22 + i * .04, t = micTripod(K, x, 0, hh, M2, .24, .5 + i); K.cyl(M2.bl, .017, .014, .05, t[0], t[1] + .015, t[2]); micClip(K, x, t[1] + .075, t[2] - .01, M2, -.45, i % 2 === 0); } } });
  def('drums', { h: 1.7, build(K, w, dp) {
    const rs = K.m('#1f2329'), sh = K.m('#c0392b', { roughness: .4, metalness: .2 }), hd = K.m('#f3f3f0', { roughness: .7 }), cy = K.m('#caa34a', { metalness: .9, roughness: .25 }), y = .4;
    K.box(rs, w, y, dp, 0, y / 2, 0); K.cyl(sh, .28, .28, .45, 0, y + .28, -.1, 'z'); K.cyl(hd, .27, .27, .46, 0, y + .28, -.1, 'z');
    [[-.42, .62, -.25, .18, .2], [.42, .62, -.25, .18, .2], [-.15, .75, -.45, .13, .13], [.17, .75, -.45, .13, .13], [.55, .48, .25, .22, .4]].forEach(([x, yy, z, r, hh]) => { K.cyl(sh, r, r, hh, x, y + yy, z); K.cyl(hd, r * .97, r * .97, .005, x, y + yy + hh / 2, z); });
    [[-.75, 1.05, -.4], [.7, 1.15, -.5], [-.55, 1.0, .1]].forEach(([x, yy, z]) => { stand(K, x, z, yy); const c = K.cyl(cy, .23, .2, .01, x, y + yy, z); c.position.y = y + yy; });
    K.cyl(K.m('#333'), .17, .17, .05, 0, y + .5, .35); K.cyl(K.m('#555'), .025, .025, .5, 0, y + .25, .35);
  } });
  def('guitar', { h: .55, build(K, w, dp, h) { const m = K.m('#1d1e22', { roughness: .8 }); K.box(m, w, h, dp, 0, h / 2, 0); K.box(K.m('#3a3530', { roughness: 1 }), w * .9, h * .62, .01, 0, h * .38, -dp / 2 - .004); K.box(K.m('#c8a86b', { metalness: .6 }), w * .9, h * .14, .012, 0, h * .85, -dp / 2 - .005); } });
  def('bass', { h: 1.25, build(K, w, dp, h) { const m = K.m('#1d1e22', { roughness: .8 }); K.box(m, w, h * .82, dp, 0, h * .41, 0); K.box(m, w * .95, h * .16, dp * .9, 0, h * .9, 0); K.box(K.m('#2b2b2b', { roughness: 1 }), w * .9, h * .76, .01, 0, h * .41, -dp / 2 - .004); } });
  def('keys', { h: 1, build(K, w, dp) { const s = K.m(C.black, { metalness: .4 }); [-1, 1].forEach(sx => { const a = K.box(s, .03, .95, .03, sx * .18, .45, 0); a.rotation.z = sx * .55; }); K.box(K.m('#202226'), w, .08, dp * .8, 0, .95, 0); K.box(K.m('#f5f5f2'), w * .9, .015, dp * .3, 0, .995, -dp * .2); } });
  def('epiano', { h: .85, build(K, w, dp) { const m = K.m('#1a1b1e', { roughness: .4 }); K.box(m, w, .12, dp, 0, .78, 0); [-1, 1].forEach(s => K.box(m, .04, .72, dp * .9, s * (w / 2 - .04), .36, 0)); K.box(K.m('#f5f5f2'), w * .92, .015, dp * .35, 0, .845, -dp * .25); } });
  def('upright', { h: 1.25, build(K, w, dp, h) { const m = K.m('#2a1a12', { roughness: .3, metalness: .1 }); K.box(m, w, h, dp * .55, 0, h / 2, dp * .2); K.box(m, w, .12, dp * .45, 0, .72, -dp * .2); K.box(K.m('#f5f5f2'), w * .9, .015, dp * .18, 0, .785, -dp * .27); [-1, 1].forEach(s => K.box(m, .06, .7, .06, s * (w / 2 - .05), .35, -dp / 2 + .04)); } });
  def('piano', { h: 1.0, build(K, w, dp) { // Flügel, Deckel offen. Tastatur zur Front (−z)
    const m = K.m('#121214', { roughness: .2, metalness: .2 }), pts = [[-w / 2, -dp / 2], [w / 2, -dp / 2], [w / 2, -dp * .1], [w * .1, dp / 2], [-w / 2, dp / 2]];
    K.shape(m, pts, .3, .7); [[-w / 2 + .1, -dp / 2 + .1], [w / 2 - .1, -dp / 2 + .1], [-w / 2 + .15, dp / 2 - .15]].forEach(([x, z]) => K.box(m, .08, .7, .08, x, .35, z));
    K.box(K.m('#f5f5f2'), w * .9, .02, .16, 0, .73, -dp / 2 - .05); const lid = K.shape(m, pts, .02, 0); lid.position.y = 1.02; lid.rotation.z = .42; lid.position.x = -.05;
  } });
  def('perc', { h: .8, build(K, w) { const m = K.m('#8b5a2b', { roughness: .4 }), hd = K.m('#efe7d6'); [-.25, .05, .33].slice(0, w > 1 ? 3 : 2).forEach((x, i) => { K.cyl(m, .14, .11, .75 - i * .03, x, (.75 - i * .03) / 2, 0); K.cyl(hd, .14, .14, .006, x, .75 - i * .03, 0); }); } });
  def('dj', { h: 1.05, build(K, w, dp) { const m = K.m('#1c1d21'); K.box(m, w, 1, dp, 0, .5, 0); K.box(K.m('#2b2d33'), w * .9, .02, dp * .7, 0, 1.01, 0); [-1, 0, 1].forEach(s => K.box(K.m(s ? '#3a3d45' : '#202226'), s ? .32 : .3, .05, .38, s * w * .28, 1.045, 0)); [-1, 1].forEach(s => K.cyl(K.m('#555', { metalness: .6 }), .11, .11, .01, s * w * .28, 1.075, -.02)); K.box(K.m('#0ea5e9', { emissive: '#0ea5e9', emissiveIntensity: .5 }), w * .96, .03, .01, 0, .9, -dp / 2 - .005); } });
  def('ant', { h: 2, build(K) { stand(K, 0, 0, 1.75); K.box(K.m(C.black), .26, .3, .02, 0, 1.9, 0); } });
  def('di', { h: .06, build(K, w, dp, h) { K.box(K.m('#2563eb', { metalness: .4 }), w, h, dp, 0, h / 2, 0); } });
  def('lectern', { h: 1.2, build(K, w, dp) { const m = K.m('#5b3b26', { roughness: .45 }); K.box(m, w * .9, 1.0, dp * .7, 0, .5, .03); const t = K.box(m, w, .04, dp, 0, 1.12, 0); t.rotation.x = -.18; K.box(m, w, .03, dp, 0, .015, 0); K.cyl(K.m(C.black), .006, .006, .3, w * .3, 1.28, -dp * .35).rotation.x = .5; } });
  def('cloak', { h: 1.7, build(K, w, dp) { const s = K.m(C.alu, { metalness: .7 }); [-1, 1].forEach(x => { K.cyl(s, .015, .015, 1.65, x * (w / 2 - .05), .83, 0); K.box(s, .04, .03, dp, x * (w / 2 - .05), .02, 0); }); K.cyl(s, .015, .015, w, 0, 1.65, 0, 'x'); const n = Math.round(w / .12); for (let i = 0; i < n; i++) if (i % 2) K.box(K.m(['#334155', '#78350f', '#1f2937', '#475569'][i % 4]), .05, .95, .45, -w / 2 + (i + .5) * w / n, 1.15, 0); } });
  def('grill', { h: 1.8, build(K, w, dp) { const s = K.m(C.alu, { metalness: .7, roughness: .3 }); K.box(s, w, .9, dp, 0, .45, 0); K.box(K.m('#222'), w * .9, .02, dp * .8, 0, .91, 0); K.box(s, w, .35, dp * .8, 0, 1.6, .05); [-1, 1].forEach(k => K.cyl(s, .02, .02, .7, k * (w / 2 - .05), 1.25, dp / 2 - .05)); } });
  def('vconW', { h: 1.25, build(K, w, dp) { const m = K.m('#d0d3d8'), d = K.m(C.dark), gl = K.glass(); K.box(m, w, .04, dp, 0, .73, 0); [-1, 1].forEach(s => K.box(d, .05, .71, dp * .9, s * (w / 2 - .05), .355, 0)); [-1, 0, 1].forEach(s => { const g = K.group(s * w * .3, .75, dp * .2, s * .3); g.k.box(d, .62, .38, .03, 0, .32, 0); g.k.box(gl, .58, .34, .006, 0, .32, -.02); g.k.box(d, .04, .14, .03, 0, .07, .02); }); K.box(d, w * .6, .03, .25, 0, .76, -dp * .2); } });
  def('goal', { h: o => 5.3, build(K, w, dp, h) { // Goalpost: zwei Stative und eine Traverse
    const s = K.m(C.alu, { metalness: .7, roughness: .35 }), y = h - .3; [-1, 1].forEach(k => { K.lattice(s, [k * (w / 2 - .15), 0, 0], [k * (w / 2 - .15), y, 0], .29); K.box(K.m('#334155'), .7, .03, .7, k * (w / 2 - .15), .015, 0); }); K.lattice(s, [-w / 2, y + .15, 0], [w / 2, y + .15, 0], .29);
  } });

  // ───────── Rigging: Kettenzüge und Hängepunkte mit Kette zum Dach ─────────
  const hoist = h => ({ h, hang: true, z: (o, C, par) => (par ? null : (+C.data.settings.trussH || 5) + .3), build(K, w, dp, hh, o, d) {
    const m = K.m('#20242b', { metalness: .3 }), roof = d.roof || 8, top = roof - (d.z + hh);
    K.box(m, w * .8, hh * .75, dp * .8, 0, hh * .45, 0); K.cyl(K.m('#f2c230'), .02, .02, .08, 0, .04, 0);
    if (top > .05) K.cyl(K.m('#7d838c', { metalness: .8 }), .012, .012, top, 0, hh + top / 2, 0);
  } });
  M.motor = hoist(.45); M.hoist05 = hoist(.45); M.hoist1 = hoist(.55); M.hoistH = hoist(.4);
  const point = { h: .05, z: (o, C) => (+C.data.settings.roofH || 8) - .05, build(K) { K.cyl(K.m('#f2c230'), .05, .05, .05, 0, .025, 0); K.cyl(K.m(C.steel, { metalness: .8 }), .03, .03, .01, 0, -.01, 0).rotation.x = Math.PI / 2; } };
  M.hang = point; M.rigPt = point;

  // ───────── Licht- und Videozubehör ─────────
  def('gwz', { h: 1, build(K, w, dp, h) { // GWZ: drei weiße Blockbuchstaben, stehend, ca. 3 m × 1 m × 0,3 m
    const m = K.m('#f6f7f9', { roughness: .55 }), gap = w * .05, lw = (w - 2 * gap) / 3, t = Math.min(lw * .24, h * .22);
    const bar = (x0, y0, x1, y1, ox) => { const me = K.box(m, x1 - x0, y1 - y0, dp, ox + (x0 + x1) / 2, (y0 + y1) / 2, 0); K.edges(me, 0xc9ced6); };
    const dia = (ax, ay, bx, by, ox) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) + t * .6, me = K.box(m, L, t, dp, ox + (ax + bx) / 2, (ay + by) / 2, 0); me.rotation.z = Math.atan2(dy, dx); K.edges(me, 0xc9ced6); };
    const o0 = -w / 2, o1 = o0 + lw + gap, o2 = o1 + lw + gap;
    // G
    bar(0, 0, t, h, o0); bar(t, h - t, lw, h, o0); bar(t, 0, lw, t, o0); bar(lw - t, t, lw, h * .55, o0); bar(lw * .5, h * .55 - t, lw - t, h * .55, o0);
    // W
    dia(t * .4, h - t * .3, lw * .25, t * .5, o1); dia(lw * .25, t * .5, lw * .5, h * .62, o1); dia(lw * .5, h * .62, lw * .75, t * .5, o1); dia(lw * .75, t * .5, lw - t * .4, h - t * .3, o1);
    // Z
    bar(0, h - t, lw, h, o2); bar(0, 0, lw, t, o2); dia(lw - t * .6, h - t, t * .6, t, o2);
  } });
  // Grundton eines Case aus dessen Foto (Mittelteil, helle Hintergrundpixel ignoriert); wird einmal geladen, danach neu gezeichnet
  const _caseTone = {};
  function caseTone(url) { if (!url) return null; if (url in _caseTone) return _caseTone[url]; _caseTone[url] = null;
    try { const im = new Image(); im.onload = () => { try { const n = 32, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'); g.drawImage(im, im.width * .25, im.height * .25, im.width * .5, im.height * .5, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data; let r = 0, gg = 0, b = 0, c = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) continue; r += d[i]; gg += d[i + 1]; b += d[i + 2]; c++; } if (c > n * n * .1) { const k = v => Math.round(Math.min(255, Math.max(0, v / c * .9))).toString(16).padStart(2, '0'); _caseTone[url] = '#' + k(r) + k(gg) + k(b); if (window.PL3D && PL3D.isOpen && PL3D.isOpen()) PL3D.rebuild(); } } catch (e) { /* ohne Foto-Ton */ } }; im.src = url; } catch (e) { /* ohne Foto-Ton */ }
    return null; }
  // Rack-Case wie im 3D-Case-Editor: halbtransparentes Gehäuse, Rackschienen, Frontplatten aus dem Editor, Geräte, Rollen (Maße in mm)
  function rackModel(K, fc) {
    const X = fc.rx, U = 44.45, W = 482.6, H = X.ru * U, D = X.depth * 10, t = 12, S = .001, wh = !!X.wheels, off = wh ? H / 2 + 106 : H / 2 + 18;
    const bx = (m, w, h, dd, x, y, z) => K.box(m, w * S, h * S, dd * S, x * S, (y + off) * S, -z * S);
    const sm = K.m('#4a4a52', { transparent: true, opacity: .28, side: 2, roughness: .6, metalness: .25 }), dark = K.m('#2b2b2f', { roughness: .6, metalness: .25 }), rm = K.m('#8e8e96', { metalness: .7, roughness: .4 }), edge = K.m('#1d1d20');
    bx(sm, t, H + 2 * t, D + 20, -W / 2 - t / 2 - 8, 0, 0); bx(sm, t, H + 2 * t, D + 20, W / 2 + t / 2 + 8, 0, 0); bx(sm, W + 2 * t + 16, t, D + 20, 0, H / 2 + t / 2 + 6, 0); bx(sm, W + 2 * t + 16, t, D + 20, 0, -H / 2 - t / 2 - 6, 0);
    K.edges(bx(sm, W + 2 * t + 16, H + 2 * t + 12, D + 20, 0, 0, 0), 0x222226);
    if (wh) { const wm = K.m('#1a1a1c', { roughness: .8 }), pm = K.m('#6a6a72', { metalness: .7 }), by = -H / 2 - 18;
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => { const px = sx * (W / 2 - 10), pz = sz * (D / 2 - 40); bx(pm, 60, 6, 60, px, by - 3, pz); K.cyl(wm, 38 * S, 38 * S, 26 * S, px * S, (by - 50 + off) * S, -pz * S, 'x'); bx(pm, 36, 50, 6, px - 17, by - 32, pz); bx(pm, 36, 50, 6, px + 17, by - 32, pz); }); }
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => bx(rm, 15, H, 3, sx * (W / 2 - 8), 0, sz * (D / 2 - 2)));
    const tex = (im, hh, base) => K.tex(512, Math.max(16, Math.round(512 * hh / W)), (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (im) g.drawImage(im, 0, 0, w, h); }, { roughness: .55, metalness: .2 });
    X.slots.forEach(z => { const h = z.u * U - 1, yc = H / 2 - ((z.pos - 1) + z.u / 2) * U, isDr = z.type === 'drawer' && z.side !== 'rear';
      if (z.bd > 0 && !isDr) bx(dark, W - 40, h - 2, z.bd, 0, yc, z.zc);
      if (isDr) { const tm = K.m('#6b645a', { roughness: .7 }), iw = W - 40, ih = Math.max(10, h - 12), wl = 3, y1 = yc - h / 2 + 7; bx(tm, iw, wl, z.bd, 0, y1, z.zc); bx(tm, wl, ih, z.bd, -iw / 2 + wl / 2, y1 + ih / 2, z.zc); bx(tm, wl, ih, z.bd, iw / 2 - wl / 2, y1 + ih / 2, z.zc); bx(tm, iw, ih, wl, 0, y1 + ih / 2, z.zc + z.bd / 2 - wl / 2); bx(K.m('#26262a', { roughness: 1, metalness: 0 }), iw - 2 * wl, Math.max(12, Math.min(ih * .62, ih - 10)), z.bd - wl, 0, y1 + wl / 2 + Math.max(12, Math.min(ih * .62, ih - 10)) / 2, z.zc); }
      if (z.fi) bx(tex(z.fi, h, '#222'), W, h, 3, 0, yc, D / 2 + 1.5);
      if (z.ri) bx(tex(z.ri, h, '#222'), W, h, 3, 0, yc, z.bd > 0 && z.side !== 'rear' && !isDr ? z.zc - z.bd / 2 - 1.5 : -D / 2 - 1.5); }); // Rückseite immer direkt am Gerät
  }
  def('flightcase', { h: .6, build(K, w, dp, h, o, d) { // Flightcase: schwarzes Sperrholz, Alu-Profile, Eckbeschläge, Verschlüsse, Griffe, optional Rollen. Bestückt: Deckel ab, Inhalt sichtbar
    if (d && d.fc && d.fc.rack && d.fc.rx && d.fc.rx.slots) return rackModel(K, d.fc);
    const fc = (d && d.fc) || {}, wh = fc.wheels, y0 = wh ? Math.min(.12, h * .3) : 0, H = Math.max(.05, h - y0), t = .026, cont = fc.contents || [], open = cont.length > 0 || !!(fc.slots && fc.slots.length);
    const ply = K.m(caseTone(fc.photo) || '#1f2227', { roughness: .75 }), alu = K.m('#b9bfc8', { metalness: .8, roughness: .3 }), blk = K.m('#0b0c0e', { roughness: .8 }), stl = K.m('#8a9099', { metalness: .85, roughness: .35 });
    const rk = !!(fc.rack && fc.slots && fc.slots.length), Hb = open && !rk ? H * .7 : H, sm = y0 + H * .7; // Rack mit Belegung: Front offen, Deckel oben drauf, Geräte sichtbar
    { // Etikett mit Case-Name und Farbband (Farbe aus dem Case), auf der Vorder- und Rückseite
      const lw = Math.min(.34, w * .6), lh = Math.min(.1, H * .3), nm = String(fc.name || '').slice(0, 26), col = /^#[0-9a-f]{6}$/i.test(fc.color || '') ? fc.color : '#6366f1';
      const lab = K.tex(256, Math.round(256 * lh / lw), (g, W, Hh) => { g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, W, Hh); g.fillStyle = col; g.fillRect(0, 0, W * .09, Hh); g.fillStyle = '#111'; let f = Hh * .5; g.font = '700 ' + f + 'px sans-serif'; while (g.measureText(nm).width > W * .84 && f > 8) { f -= 2; g.font = '700 ' + f + 'px sans-serif'; } g.textBaseline = 'middle'; g.fillText(nm, W * .13, Hh / 2); }, { roughness: .6 });
      [open ? [1] : [-1, 1]][0].forEach(sz => K.box(lab, lw, lh, .004, 0, y0 + H * (open ? .35 : .45), sz * (dp / 2 + .002))); }
    if (!open) K.edges(K.box(ply, w - .004, H - .004, dp - .004, 0, y0 + H / 2, 0), 0x3a3f47);
    else { const wt = .022; K.box(ply, w - .004, wt, dp - .004, 0, y0 + wt / 2, 0);
      [-1, 1].forEach(s => { K.box(ply, wt, Hb, dp - .004, s * (w / 2 - wt / 2), y0 + Hb / 2, 0); if (!(rk && s < 0)) K.box(ply, w - .004, Hb, wt, 0, y0 + Hb / 2, s * (dp / 2 - wt / 2)); }); if (rk) K.edges(K.box(ply, w - .004, wt, dp - .004, 0, y0 + H - wt / 2, 0), 0x3a3f47); }
    const yc = open ? y0 + Hb / 2 : y0 + H / 2, hh = open ? Hb : H, top = y0 + hh;
    [-1, 1].forEach(sy => { if (open && sy > 0) return; [-1, 1].forEach(sz => K.box(alu, w, t, t, 0, yc + sy * (hh / 2 - t / 2), sz * (dp / 2 - t / 2))); });
    if (open) [-1, 1].forEach(sz => K.box(alu, w, t, t, 0, top - t / 2, sz * (dp / 2 - t / 2)));
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => K.box(alu, t, hh, t, sx * (w / 2 - t / 2), yc, sz * (dp / 2 - t / 2))));
    [-1, 1].forEach(sx => [-1, 1].forEach(sy => K.box(alu, t, t, dp, sx * (w / 2 - t / 2), yc + sy * (hh / 2 - t / 2), 0)));
    [-1, 1].forEach(sx => [-1, 1].forEach(sy => [-1, 1].forEach(sz => K.box(stl, t * 1.9, t * 1.9, t * 1.9, sx * (w / 2 - t * .9), yc + sy * (hh / 2 - t * .9), sz * (dp / 2 - t * .9)))));
    if (!open) K.box(blk, w + .002, .008, dp + .002, 0, sm, 0);
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => { if (!(rk && sz < 0)) K.box(stl, .06, .09, .012, sx * w * .28, open ? y0 + hh * .85 : sm, sz * (dp / 2 + .004)); }));
    [-1, 1].forEach(sx => K.box(blk, .024, .05, Math.min(.2, dp * .5), sx * (w / 2 + .008), y0 + hh * .55, 0));
    if (wh) [-1, 1].forEach(sx => [-1, 1].forEach(sz => { K.cyl(blk, .04, .04, .05, sx * (w / 2 - .07), .05, sz * (dp / 2 - .07)); K.box(stl, .05, .06, .05, sx * (w / 2 - .07), y0 - .01, sz * (dp / 2 - .07)); }));
    if (!open) return;
    // Deckel angelehnt an der Rückseite
    if (!rk) { const al = 1.2, L = dp, lid = K.box(ply, w - .004, .03, L, 0, top + L / 2 * Math.sin(al), -dp / 2 - L / 2 * Math.cos(al) - .02); lid.rotation.x = al; K.edges(lid, 0x3a3f47); }
    // Inhalt
    const iw = w - .07, id = dp - .07, ih = Hb - .03, cols = ['#2b2f36', '#1b3a5c', '#3d2b2b', '#2c4a3a', '#4a4030', '#33263f', '#44484f'], hs = s => { let x = 7; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
    if (fc.rack && fc.slots && fc.slots.length) { // Belegung aus dem Case-Editor: jede Einheit mit Frontplatte und Beschriftung
      const U = .0445, top = y0 + .02 + Math.min(ih, Math.max(1, fc.ru || 1) * U), pw = iw - .03;
      [-1, 1].forEach(s2 => K.box(stl, .016, Math.min(ih, Math.max(1, fc.ru || 1) * U), .02, s2 * (iw / 2 - .01), top - Math.min(ih, Math.max(1, fc.ru || 1) * U) / 2, -id / 2 + .02));
      fc.slots.forEach(sl => { if (sl.side === 'rear') return; const hh = Math.max(.01, sl.u * U - .003), yy = top - U * (sl.pos - 1 + sl.u / 2), ty = sl.type || 'device', nm = String(sl.name || '').slice(0, 40);
        const base = /^#[0-9a-f]{6}$/i.test(sl.color || '') ? sl.color : ty === 'blank' || ty === 'brush' ? '#141518' : ty === 'power' ? '#2a2c31' : ty === 'drawer' ? '#1c1c1e' : '#26292f';
        const pm = K.tex(512, Math.max(24, Math.round(512 * hh / pw)), (g, W, Hh) => { g.fillStyle = base; g.fillRect(0, 0, W, Hh); g.fillStyle = '#9aa0a8'; [W * .012, W * .988].forEach(x => { for (let k = 0; k < sl.u; k++) { g.beginPath(); g.arc(x, Hh * (k + .5) / sl.u, Hh / sl.u * .1, 0, 6.3); g.fill(); } });
          if (ty === 'fan') { g.strokeStyle = '#555a63'; g.lineWidth = 2; [.3, .7].forEach(c => { g.beginPath(); g.arc(W * c, Hh / 2, Hh * .38, 0, 6.3); g.stroke(); }); }
          else if (ty === 'brush') { g.strokeStyle = '#3a3c42'; g.lineWidth = 1; for (let x = W * .06; x < W * .94; x += 4) { g.beginPath(); g.moveTo(x, Hh * .2); g.lineTo(x, Hh * .8); g.stroke(); } }
          else if (ty === 'drawer') { g.fillStyle = '#8b929c'; g.fillRect(W * .3, Hh * .42, W * .4, Hh * .16); }
          if (nm && ty !== 'blank' && ty !== 'brush' && ty !== 'fan') { g.fillStyle = '#e6e8ec'; let f = Hh * .42; g.font = '600 ' + f + 'px sans-serif'; while (g.measureText(nm).width > W * .84 && f > 9) { f -= 2; g.font = '600 ' + f + 'px sans-serif'; } g.textBaseline = 'middle'; g.fillText(nm, W * .08, Hh / 2); } }, { roughness: .5, metalness: .3 });
        K.box(pm, pw, hh, .012, 0, yy, -id / 2 + .018); if (ty !== 'blank' && ty !== 'brush') K.box(K.m('#16171a', { roughness: .6 }), pw - .02, hh - .006, id * (ty === 'device' || ty === 'drawer' ? .72 : .3), 0, yy, -id / 2 + .03 + id * (ty === 'device' || ty === 'drawer' ? .36 : .15)); });
      return; }
    if (fc.rack) { const U = .0445, n = 0; // Rack ohne Belegung aus dem Case-Editor: leer lassen (nur Rack-Schienen und Höheneinheiten), damit eigene Technik eingebaut werden kann
      [-1, 1].forEach(s => K.box(stl, .016, ih, .02, s * (iw / 2 - .01), y0 + .02 + ih / 2, -id / 2 + .02));
      for (let u = 0; u < Math.floor(ih / U); u++) [-1, 1].forEach(s => K.box(K.m('#2b2e34'), .004, .003, .004, s * (iw / 2 - .01), y0 + .02 + U * (u + .5), -id / 2 + .031));
      for (let i = 0; i < n; i++) { const yy = y0 + .02 + U * (i + .5), c = K.m(cols[hs(cont[i]) % cols.length], { roughness: .5, metalness: .3 });
        K.box(c, iw - .05, U - .003, id * .8, 0, yy, 0); K.box(K.m('#c9ced6', { metalness: .8, roughness: .3 }), iw - .03, U - .004, .006, 0, yy, -id / 2 + .02);
        K.box(K.m('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: .8 }), .01, .006, .004, -iw / 2 + .05, yy, -id / 2 + .014); }
      return; }
    const n = cont.length, nc = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * iw / id)))), nr = Math.ceil(n / nc), cw = iw / nc, cd = id / nr;
    cont.forEach((nm, i) => { const r = Math.floor(i / nc), c = i % nc, hv = hs(nm), bh = Math.min(ih * .92, .08 + (hv % 100) / 100 * Math.min(.3, ih * .7));
      K.box(K.m(cols[hv % cols.length], { roughness: .6 }), cw * .86, bh, cd * .86, -iw / 2 + (c + .5) * cw, y0 + .022 + bh / 2, -id / 2 + (r + .5) * cd); });
  } });
  def('lstand', { h: 2.5, stand: true, build(K, w, dp, h) { const s = K.m(C.black, { metalness: .4 }); K.cyl(s, .022, .028, h - .25, 0, (h - .25) / 2 + .25, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094, l = K.cyl(s, .014, .014, .75, Math.cos(a) * .25, .25, Math.sin(a) * .25); l.rotation.z = Math.cos(a) * .95; l.rotation.x = -Math.sin(a) * .95; } K.cyl(s, .02, .02, Math.max(.6, w), 0, h, 0, 'x'); } });
  def('spkStand', { h: 1.85, stand: true, build(K, w, dp, h) { const s = K.m(C.black, { metalness: .4 }); K.cyl(s, .017, .02, h - .2, 0, (h - .2) / 2 + .2, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094, l = K.cyl(s, .013, .013, .7, Math.cos(a) * .24, .24, Math.sin(a) * .24); l.rotation.z = Math.cos(a) * .95; l.rotation.x = -Math.sin(a) * .95; } K.cyl(s, .032, .032, .05, 0, h, 0); } });
  def('pole', { h: 1, build(K, w, dp, h) { const m = K.m(C.alu, { metalness: .75, roughness: .3 }); K.cyl(m, .0175, .0175, h, 0, h / 2, 0); K.cyl(K.m(C.black, { metalness: .4 }), .024, .024, .035, 0, .0175, 0); K.cyl(K.m(C.black, { metalness: .4 }), .024, .024, .035, 0, h - .0175, 0); } });
  def('ledP', { h: .5, build(K, w, dp, h) { const d = K.m(C.dark); K.box(d, w, h, .08, 0, h / 2, 0); K.box(K.glass('#1e3a8a'), w - .01, h - .01, .006, 0, h / 2, -.044); } });
  def('tube', { h: .06, hang: true, fixture: 'bar', build(K, w) { K.cyl(K.m('#f5f5f5', { emissive: '#bfdbfe', emissiveIntensity: .5, roughness: .3 }), .025, .025, w, 0, .03, 0, 'x'); [-1, 1].forEach(s => K.cyl(K.m(C.dark), .028, .028, .04, s * w / 2, .03, 0, 'x')); } });
  def('curtain', { h: o => 4, z: (o, C) => 0, build(K, w, dp, h, o, d) { // Backdrop: Molton in Falten von Traversenhöhe bis zum Boden
    const top = Math.min(d.roof || 8, (+d.trussH || 5)); const n = Math.max(6, Math.round(w / .12)), pts = []; for (let i = 0; i <= n; i++) pts.push([-w / 2 + i * w / n, Math.sin(i * 1.7) * .05]);
    if (o && o.rolled) { const cm = K.m(o.col || '#16171b', { roughness: 1 }); K.cyl(cm, .13, .13, w - .02, 0, top - .12, 0, 'x'); [-1, 1].forEach(sx => K.cyl(K.m('#2b2f36'), .03, .03, .02, sx * (w / 2 - .02), top - .12, 0, 'x')); [.2, .5, .8].forEach(f => K.box(K.m('#e5e7eb'), .05, .3, .02, -w / 2 + w * f, top - .26, .13)); } else K.drape(K.m(o.col || '#16171b', { roughness: 1, side: 'double' }), pts, top);
    K.cyl(K.m(C.alu, { metalness: .7 }), .024, .024, w, 0, top + .03, 0, 'x');
  } });

  // ───────── Strom & Netz (seit 3.284: echte Formen statt Kisten) ─────────
  const socketsTop = (K, n, w, dp, y, round) => { const body = K.m(round ? '#2a2d33' : '#111317', { roughness: .7 }), c = w * .86 / n; for (let i = 0; i < n; i++) { const x = -w * .43 + (i + .5) * c; K.cyl(body, Math.min(c, dp) * .36, Math.min(c, dp) * .36, .006, x, y + .003, 0); K.cyl(K.m('#050506'), .004, .004, .008, x - .009, y + .005, 0); K.cyl(K.m('#050506'), .004, .004, .008, x + .009, y + .005, 0); } };
  def('mss3 mss4 mss6', { h: .045, build(K, w, dp, h, o) {
    const n = o.lib === 'mss3' ? 3 : o.lib === 'mss4' ? 4 : 6, wh = K.m('#15171b', { roughness: .5, metalness: .15 }), b = K.box(wh, w, h, dp, 0, h / 2, 0); K.edges(b, 0x3a3e46);
    socketsTop(K, n, w * .88, dp, h, true); K.box(K.m('#e11d2e', { emissive: '#ff2d3d', emissiveIntensity: .4 }), .025, .012, dp * .5, w / 2 - .03, h + .004, 0);
    K.tube(K.m('#22252b', { roughness: .8 }), [[-w / 2, h / 2, 0], [-w / 2 - .12, .02, 0], [-w / 2 - .3, .015, .05]], .007);
  } });
  def('mss10', { h: .045, build(K, w, dp, h) { // 19"-Steckdosenleiste 1 HE
    const b = K.m('#1a1c20', { metalness: .4, roughness: .5 }); K.box(b, w, h, dp, 0, h / 2, 0); [-1, 1].forEach(s => K.box(b, .03, h, .004, s * (w / 2 + .012), h / 2, -dp / 2));
    const n = 10, c = (w - .1) / n; for (let i = 0; i < n; i++) K.cyl(K.m('#0a0b0d'), Math.min(c * .38, h * .42), Math.min(c * .38, h * .42), .006, -w / 2 + .05 + (i + .5) * c, h / 2, -dp / 2 - .003, 'z');
    K.box(K.m('#e11d2e', { emissive: '#ff2d3d', emissiveIntensity: .45 }), .03, h * .5, .006, -w / 2 + .03, h / 2, -dp / 2 - .003);
  } });
  def('hulk8s', { h: .073, build(K, w, dp, h, o) { // Botex HULK 8S: Metallprofil, 8 Schuko-Dosen mit Klappdeckel, blaue PowerTwist an beiden Enden, 2 Klauen. An der Traverse: Dosen zeigen nach unten, Klauen oben.
    const hung = !!(o && o.on), bl = K.m('#16181c', { metalness: .45, roughness: .5 }), blue = K.m('#2563eb', { roughness: .5 }), b = K.box(bl, w - .06, h, dp, 0, h / 2, 0); K.edges(b, 0x2a2e35);
    [-1, 1].forEach(sd => K.cyl(blue, h * .3, h * .3, .045, sd * (w / 2 - .02), h / 2, 0, 'x'));
    const fy = hung ? 0 : h, dir = hung ? -1 : 1, c = (w - .12) / 8;
    for (let i = 0; i < 8; i++) { const x = -w / 2 + .06 + (i + .5) * c; K.cyl(K.m('#0a0b0d'), Math.min(c, dp) * .36, Math.min(c, dp) * .36, .006, x, fy + dir * .003, 0); K.box(K.m('#2b2f36'), c * .6, .004, dp * .25, x, fy + dir * .007, -dp * .28); }
    K.box(K.m('#e11d2e', { emissive: '#ff2d3d', emissiveIntensity: .4 }), .02, .008, .012, w / 2 - .09, fy + dir * .004, dp * .3);
    [-1, 1].forEach(sd => { const x = sd * (w / 2 - .12); K.box(K.m('#9aa1ab', { metalness: .6, roughness: .35 }), .035, .05, .02, x, hung ? h + .02 : -.02, 0); });
  } });
  def('pdu', { h: .09, build(K, w, dp, h) { // Verteiler: Alu-Profil, Schuko-Dosen oben, CEE-Stecker
    const a = K.m('#c4c9d0', { metalness: .35, roughness: .4 }); K.box(a, w, h, dp, 0, h / 2, 0); [-1, 1].forEach(s => K.box(K.m('#1f2329'), .02, h * 1.05, dp * 1.05, s * (w / 2 - .01), h / 2, 0));
    socketsTop(K, Math.max(3, Math.round(w * 10)), w * .85, dp, h); K.cyl(K.m('#2563eb', { roughness: .5 }), .028, .028, .09, -w / 2 - .045, h / 2, 0, 'x');
  } });
  const adapter = (c1, c2) => ({ h: .035, build(K, w, dp, h) { // kurzes Kabel mit zwei Steckverbindern
    const r = Math.min(h, dp) * .45; K.cyl(K.m(c1, { roughness: .5, metalness: .2 }), r, r, w * .3, -w * .32, r, 0, 'x'); K.cyl(K.m(c2, { roughness: .5, metalness: .2 }), r, r, w * .3, w * .32, r, 0, 'x'); K.cyl(K.m('#1d1f24', { roughness: .8 }), r * .45, r * .45, w * .36, 0, r, 0, 'x');
  } });
  M.adCee = adapter('#2563eb', '#1f2329'); M.adDmx = adapter('#2b2e34', '#9aa1ab'); M.adXlr = adapter('#2b2e34', '#c3c7cf'); M.adGen = adapter('#3a3e46', '#6b7280'); M.conn = adapter('#ffffff', '#c0762b');
  def('powerSt', { h: .32, build(K, w, dp, h) { // Powerstation: Gehäuse mit Griffbügel, Display, Dosen
    const g = K.m('#2b2f36', { roughness: .55 }), b = K.box(g, w, h * .82, dp, 0, h * .41, 0); K.edges(b, 0x15171b);
    [-1, 1].forEach(s => K.box(K.m('#f59e0b'), .03, h * .2, .03, s * (w / 2 - .06), h * .9, 0)); K.box(K.m('#f59e0b'), w - .09, .03, .03, 0, h - .015, 0);
    K.box(K.glass('#0ea5e9'), w * .25, h * .18, .004, -w * .25, h * .58, -dp / 2 - .002); [0, 1].forEach(i => K.cyl(K.m('#0b0c0e'), .022, .022, .006, w * (.1 + i * .16), h * .35, -dp / 2 - .003, 'z'));
  } });
  def('pbank usbHub', { h: o => (o.lib === 'usbHub' ? .03 : .12), build(K, w, dp, h) { const g = K.m('#30343c', { roughness: .5 }); K.edges(K.box(g, w, h, dp, 0, h / 2, 0), 0x15171b); const n = Math.max(3, Math.round(w * 14)); for (let i = 0; i < n; i++) K.box(K.m('#0b0c0e'), .014, h * .25, .004, -w * .4 + i * w * .8 / Math.max(1, n - 1), h * .5, -dp / 2 - .002); K.box(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .6 }), .01, .004, .01, w / 2 - .03, h + .002, -dp / 2 + .03); } });
  def('charger', { h: .14, build(K, w, dp, h) { // Ladestation mit eingesteckten Akkus
    const g = K.m('#26292f', { roughness: .6 }); K.box(g, w, .05, dp, 0, .025, 0); const n = Math.max(2, Math.round(w / .12)), c = w * .9 / n;
    for (let i = 0; i < n; i++) { const x = -w * .45 + (i + .5) * c; K.box(K.m('#3b3f47', { roughness: .4 }), c * .78, h - .05, dp * .55, x, .05 + (h - .05) / 2, 0); K.box(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .6 }), c * .3, .006, .006, x, .03, -dp / 2 - .003); }
  } });
  def('battCart', { h: 1, build(K, w, dp, h) { // Akku-Wagen: Rollwagen mit V-Mount-Akkus und Griff
    const st = K.m('#2a2d33', { metalness: .3, roughness: .45 }); K.box(st, w, .03, dp, 0, .12, 0); K.box(st, w, .03, dp, 0, .55, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { K.cyl(st, .012, .012, .95, a * (w / 2 - .02), .6, b * (dp / 2 - .02)); K.cyl(K.m('#111'), .05, .05, .03, a * (w / 2 - .06), .05, b * (dp / 2 - .06), 'x'); });
    K.cyl(st, .014, .014, w, 0, h - .02, dp / 2 - .02, 'x'); const n = Math.max(2, Math.round(w / .1));
    [.15, .58].forEach(y => { for (let i = 0; i < n; i++) K.box(K.m('#3f4650', { roughness: .4 }), w / n * .7, .14, dp * .35, -w / 2 + (i + .5) * w / n, y + .085, 0); });
  } });
  // ───────── Rigging ─────────
  def('base baseP', { h: .1, build(K, w, dp, h, o) { // Truss-Bodenplatte: Stahlplatte mit Konusaufnahmen
    const st = K.m('#7d838c', { metalness: .4, roughness: .45 }); K.edges(K.box(st, w, .012, dp, 0, .006, 0), 0x4b5058);
    const s = .145; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { K.cyl(K.m(C.alu, { metalness: .35, roughness: .4 }), .024, .024, .09, a * s, .057, b * s); K.cyl(st, .03, .03, .012, a * s, .018, b * s); });
    if (o.lib === 'baseP') [-1, 1].forEach(a => K.box(st, .012, .05, dp * .5, a * (w / 2 - .02), .03, 0));
  } });
  def('ballast', { h: .2, build(K, w, dp, h) { // Ballastgewicht: Stahlscheiben mit Bohrung und Augbolzen
    const st = K.m('#3a3d45', { metalness: .3, roughness: .5 }), n = 3, t = (h - .05) / n; for (let i = 0; i < n; i++) K.edges(K.cyl(st, w / 2 - .005, w / 2 - .005, t - .004, 0, t / 2 + i * t, 0), 0x1f2125);
    K.cyl(K.m(C.yellow, { metalness: .4 }), .02, .02, .05, 0, h - .03, 0);
  } });
  def('canister10 canister15', { h: o0 => (/15/.test((o0 && o0.lib) || '') ? .38 : .33), ownH: true, build(K, w, dp, h, o) { // Wasserkanister (Ballast): blauer Kunststoffkanister mit Griff und Schraubdeckel
    const bl = K.m('#2f7fd0', { roughness: .45 }), dk = K.m('#1f2937', { roughness: .6 }), hh = h || .33;
    K.edges(K.box(bl, w, hh * .9, dp, 0, hh * .45, 0), 0x1d5a9a); K.box(bl, w * .55, hh * .1, dp * .9, -w * .1, hh * .94, 0); K.cyl(dk, .03, .03, .035, w * .3, hh + .015, 0);
    K.box(dk, w * .3, .012, dp * .5, -w * .2, hh + .012, 0); K.box(K.m('#ffffff', { roughness: .8 }), w * .5, hh * .18, .004, 0, hh * .5, -dp / 2 - .002);
  } });
  def('spanngurt', { h: .1, build(K, w, dp, h) { // Spanngurt: aufgerollter Gurt mit Ratsche und Haken
    const ye = K.m('#f59e0b', { roughness: .8 }); K.cyl(ye, h * .45, h * .45, Math.min(dp, .1) * .9, -w * .2, h * .45, 0, 'z'); K.box(K.m('#9aa1ab', { metalness: .6, roughness: .4 }), w * .3, h * .7, Math.min(dp, .1), w * .2, h * .4, 0);
    K.box(ye, w * .25, .008, Math.min(dp, .1) * .7, w * .42, .006, 0); K.cyl(K.m('#6b7280', { metalness: .6 }), .012, .012, .05, w * .5, .025, 0, 'x');
  } });
  def('hubLift', { h: 4, build(K, w, dp, h) { // Hub-Lift: Fußrahmen mit vier Stützen, teleskopierender Alu-Mast, Handwinde, Lastaufnahme oben
    const al = K.m(C.alu, { metalness: .65, roughness: .3 }), dk = K.m('#2a2d33', { metalness: .4, roughness: .5 }), og = K.m('#f59e0b', { roughness: .6 }), s = Math.min(w, dp);
    K.box(dk, .5, .08, .5, 0, .06, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => { const L = s / 2 - .06, a = Math.atan2(z, x), len = Math.hypot(L, L) - .2, leg = K.box(dk, len, .06, .07, x * (L + .2) / 2, .05, z * (L + .2) / 2); leg.rotation.y = -Math.atan2(z, x); K.cyl(K.m('#6b7280', { metalness: .4 }), .06, .07, .03, x * L, .015, z * L); K.cyl(dk, .018, .018, .12, x * L, .09, z * L); });
    const secs = h > 3 ? 3 : 2, step = (h - .1) / secs; for (let i = 0; i < secs; i++) { const sz = .24 - i * .04, y0 = .1 + i * step * .97; K.edges(K.box(al, sz, step, sz, 0, y0 + step / 2, 0), 0x6b7280); K.box(dk, sz + .02, .04, sz + .02, 0, y0 + step - .02, 0); }
    K.box(og, .26, .3, .2, s * .12 + .2, .3, 0); K.cyl(dk, .02, .02, .22, s * .12 + .2, .3, .21, 'z'); K.box(dk, .16, .03, .03, s * .12 + .2, .3, .32);
    K.box(dk, .34, .035, .34, 0, h - .02, 0); K.cyl(K.m('#c0c5cc', { metalness: .6 }), .025, .025, .08, 0, h + .03, 0);
  } });
  def('clamp', { h: .09, build(K, w, dp, h) { // Halbkupplung: Bügel um das Rohr, Schraube, Platte
    const a = K.m(C.alu, { metalness: .4, roughness: .35 }); K.box(a, .08, .012, .05, 0, .006, 0); K.cyl(a, .03, .03, .05, 0, .05, 0, 'z'); K.cyl(K.m('#0f1012'), .02, .02, .052, 0, .05, 0, 'z'); K.cyl(a, .007, .007, .06, .035, .05, 0); K.ball(a, .012, .035, .085, 0);
  } });
  def('shackle', { h: .08, build(K, w, dp, h) { // Schäkel mit Bolzen, daneben Rundschlinge
    const st = K.m('#c9ced6', { metalness: .4, roughness: .35 }), pts = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; pts.push([Math.cos(a) * .025 - w * .2, .012 + Math.sin(a) * .05, 0]); } K.tube(st, pts, .006); K.cyl(st, .006, .006, .07, -w * .2, .012, 0, 'x');
    const sl = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * 2 * i / 16; sl.push([w * .2 + Math.cos(a) * .06, .01, Math.sin(a) * .03]); } K.tube(K.m('#7c3aed', { roughness: .9 }), sl, .01);
  } });
  def('hoistCtl', { h: .38, build(K, w, dp, h) { // Motorsteuerung im Case: Bedienfeld, Taster, Griffe
    const c = K.m('#1c1e22', { roughness: .7 }), al = K.m(C.alu, { metalness: .35, roughness: .4 }); K.box(c, w, h, dp, 0, h / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => K.box(al, .04, h + .004, .04, a * (w / 2 - .018), h / 2, b * (dp / 2 - .018)));
    K.box(K.m('#2b2f36'), w * .8, .006, dp * .7, 0, h + .003, 0); for (let i = 0; i < 4; i++) { K.cyl(K.m('#16a34a'), .014, .014, .012, -w * .3 + i * w * .2, h + .009, -dp * .1); K.cyl(K.m('#dc2626'), .014, .014, .012, -w * .3 + i * w * .2, h + .009, dp * .12); }
    K.cyl(K.m('#dc2626', { emissive: '#ef4444', emissiveIntensity: .3 }), .03, .03, .03, w * .32, h + .015, 0); [-1, 1].forEach(s => K.box(al, .02, .03, .12, s * (w / 2 + .01), h * .7, 0));
  } });
  // ───────── Mikrofon auf Stativ, Flightcase, Lounge, Bierzeltgarnitur, Theke, WC ─────────
  def('rubberMat gmat1', { h: .026, flat: true, build(K, w, dp) { const m = K.m('#2a2d33', { roughness: .95 }); K.box(m, w, .02, dp, 0, .01, 0); K.box(m, w - .04, .006, dp - .04, 0, .023, 0); /* Wulst: Kabel läuft darunter */ const r = K.m('#3d4148', { roughness: .95 }); for (let i = 0; i < Math.min(40, Math.round(w / .1)); i++) K.box(r, .012, .003, dp - .08, -w / 2 + .06 + i * .1, .0265, 0); } });
  def('fridge', { h: 1.85, ownH: true, build(K, w, dp, h) { // Kühl-Gefrier-Kombination: Sockel, zwei Türen mit Fuge, senkrechte Griffe, Display, Rückwand-Gitter (Front −z)
    const b = K.m('#e8eaee', { roughness: .35, metalness: .25 }), g = K.m('#9aa1ab', { metalness: .7, roughness: .3 }), d = K.m('#14171c'), pl = K.m('#3a3f48'), fz = -dp / 2;
    K.box(pl, w * .96, .06, dp * .94, 0, .03, 0); K.box(b, w, h - .06, dp, 0, .06 + (h - .06) / 2, 0);
    const split = .06 + (h - .06) * .36; K.box(d, w * .98, .008, .004, 0, split, fz - .001); K.box(d, .006, split - .06 - .02, .004, 0, .06 + (split - .06) / 2, fz - .001);
    K.box(g, .022, (h - split) * .35, .028, w * .36, split + (h - split) * .55, fz - .016); K.box(g, .022, split * .5, .028, w * .36, split * .6, fz - .016);
    K.box(d, w * .22, .05, .004, -w * .22, h * .83, fz - .002); K.box(K.m('#38bdf8', { emissive: '#38bdf8', emissiveIntensity: .8 }), .03, .012, .002, -w * .22, h * .83, fz - .005);
    for (let i = 0; i < 6; i++) K.box(g, w * .7, .008, .006, 0, h * .5 + i * .04, dp / 2 + .002); } });
  def('fridgeHalf', { h: .85, ownH: true, build(K, w, dp, h) { // halbhoher Kühlschrank (unter Arbeitsplatte/Tisch): Gefrierfach oben, eine große Tür, Arbeitsplatte-tauglich flache Oberseite
    const b = K.m('#e8eaee', { roughness: .35, metalness: .25 }), g = K.m('#9aa1ab', { metalness: .7, roughness: .3 }), d = K.m('#14171c'), pl = K.m('#3a3f48'), fz = -dp / 2, split = h * .8;
    K.box(pl, w * .96, .05, dp * .94, 0, .025, 0); K.box(b, w, h - .05, dp, 0, .05 + (h - .05) / 2, 0); K.box(K.m('#f4f5f7', { roughness: .4 }), w * 1.01, .012, dp * 1.01, 0, h - .006, 0);
    K.box(d, w * .98, .008, .004, 0, split, fz - .001); K.box(g, .022, (split - .1) * .35, .028, w * .36, split * .5, fz - .016); K.box(g, .022, (h - split) * .5, .028, w * .36, split + (h - split) * .5, fz - .016);
    K.box(d, w * .2, .035, .004, -w * .22, split * .55, fz - .002);
    for (let i = 0; i < 4; i++) K.box(g, w * .7, .008, .006, 0, h * .4 + i * .04, dp / 2 + .002); } });
  def('spkStandPlate', { h: 1.4, stand: true, build(K, w, dp, h) { const s = K.m(C.black, { metalness: .4 }), pl = K.m('#2a2d33', { metalness: .5, roughness: .45 }); K.cyl(pl, w / 2, w / 2, .025, 0, .0125, 0); K.cyl(s, .03, .03, .06, 0, .055, 0); K.cyl(s, .018, .018, h - .06, 0, .06 + (h - .06) / 2, 0); K.cyl(K.m('#9aa1ab', { metalness: .7 }), .024, .024, .05, 0, h * .45, 0); K.cyl(s, .032, .032, .05, 0, h, 0); } });
  def('spkStandCrank', { h: 2.4, stand: true, build(K, w, dp, h) { const s = K.m(C.black, { metalness: .4 }), al = K.m('#9aa1ab', { metalness: .7, roughness: .35 }); K.cyl(s, .028, .032, h * .5, 0, h * .25 + .1, 0); K.cyl(al, .022, .022, h * .5, 0, h * .65 + .1, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094, l = K.cyl(s, .016, .016, .95, Math.cos(a) * .3, .3, Math.sin(a) * .3); l.rotation.z = Math.cos(a) * 1.0; l.rotation.x = -Math.sin(a) * 1.0; } K.box(K.m('#e2a100'), .06, .06, .06, .06, h * .3, 0); K.cyl(K.m('#e2a100'), .008, .008, .12, .12, h * .3, 0, 'x'); K.cyl(s, .036, .036, .05, 0, h, 0); } });
  def('vivePro2', { h: .17, ownH: true, build(K, w, dp, h) { // HTC Vive Pro 2: Visier mit Frontplatte und Tracking-Kameras, Gesichtspolster, Kopfband mit Rad und Kopfhörer-Bügeln (Front −z)
    const bk = K.m('#1b1e24', { roughness: .45, metalness: .15 }), dk = K.m('#2a2d33', { roughness: .5 }), gr = K.m('#5b6270', { roughness: .3, metalness: .5 }), fm = K.m('#0f1013', { roughness: .95 }), bl = K.m('#2563eb', { emissive: '#2563eb', emissiveIntensity: .7 });
    K.box(bk, .2, .1, .12, 0, .1, -.02); K.box(dk, .19, .08, .02, 0, .1, -.085); [-1, 1].forEach(s2 => { K.cyl(gr, .014, .014, .01, s2 * .055, .1, -.097, 'z'); K.cyl(gr, .01, .01, .01, s2 * .085, .125, -.097, 'z'); }); K.box(bl, .008, .008, .004, 0, .145, -.097);
    K.box(fm, .17, .07, .03, 0, .1, .06); K.box(fm, .05, .03, .03, 0, .06, .075);
    [-1, 1].forEach(s2 => { K.box(bk, .015, .025, .17, s2 * .095, .115, .1); K.cyl(bk, .045, .045, .05, s2 * .105, .06, .13, 'x'); K.cyl(gr, .028, .028, .012, s2 * .132, .06, .13, 'x'); });
    K.box(bk, .19, .075, .03, 0, .115, .205); K.cyl(gr, .014, .014, .02, 0, .115, .225, 'z'); K.box(dk, .04, .02, .12, 0, .165, .1); K.box(K.m('#111'), .008, .008, .12, 0, .11, -.14); } });
  def('serverRack', { h: 2.0, ownH: true, build(K, w, dp, h) { // Serverschrank 42 HE: Rahmen, Seitenwände, Glastür vorn (−z), 19"-Einschübe mit LEDs, Rollen
    const fr = K.m('#1c1f24', { roughness: .5, metalness: .4 }), sv = K.m('#2b3038', { metalness: .5, roughness: .4 }), gl = K.m('#9fb4c8', { roughness: .1, metalness: .1, transparent: true, opacity: .22 }), led = K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .8 }), am = K.m('#f59e0b', { emissive: '#f59e0b', emissiveIntensity: .6 });
    K.box(fr, w, .08, dp, 0, .1, 0); K.box(fr, w, .04, dp, 0, h - .02, 0); [-1, 1].forEach(s => { K.box(fr, .03, h - .14, dp, s * (w / 2 - .015), .08 + (h - .14) / 2 + .0, 0); [-1, 1].forEach(t => K.cyl(K.m('#0e0f12'), .03, .03, .04, s * (w / 2 - .06), .02, t * (dp / 2 - .06))); });
    K.box(fr, w - .06, h - .14, .02, 0, .08 + (h - .14) / 2, dp / 2 - .01);
    const u = .0445, n = 38; for (let i = 0; i < n; i++) { const y = .16 + i * u; if (i % 6 === 5) { K.box(K.m('#101216'), w - .12, u * .9, .02, 0, y, -dp / 2 + .1); continue; } K.box(sv, w - .12, u * .88, dp * .7, 0, y, -dp * .12); K.box(K.m('#14161a'), w - .14, u * .7, .004, 0, y, -dp * .47); if (i % 2 === 0) K.box(led, .008, .008, .004, -w * .38, y, -dp * .475); K.box(i % 5 === 0 ? am : led, .008, .008, .004, -w * .34, y, -dp * .475); }
    K.box(gl, w - .08, h - .18, .008, 0, .08 + (h - .14) / 2, -dp / 2 + .004); K.box(K.m('#9aa1ab', { metalness: .7 }), .02, .3, .02, w / 2 - .06, h * .5, -dp / 2 - .01); } });
  def('unifiBullet', { h: .09, z: o => (o.z != null ? o.z : 2.6), hang: true, build(K, w, dp, h) { const wh = K.m('#f2f3f5', { roughness: .35 }), bk = K.m('#14171c', { roughness: .2 }); K.cyl(wh, .03, .03, dp * .85, 0, h / 2, 0, 'z'); K.cyl(bk, .027, .027, .01, 0, h / 2, -dp * .43, 'z'); K.cyl(K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .7 }), .006, .006, .004, 0, h * .8, -dp * .42, 'z'); K.box(wh, .02, h * .45, .05, 0, h * .78, dp * .3); K.box(wh, dp * .5, .012, .04, 0, h * 1.0, dp * .3); K.cyl(wh, .035, .035, .012, 0, h * .66, dp * .1); } });
  def('unifiDome', { h: .1, z: o => (o.z != null ? o.z : 2.6), hang: true, build(K, w, dp, h) { const wh = K.m('#f2f3f5', { roughness: .35 }); K.cyl(wh, w / 2, w / 2, .03, 0, h * .85, 0); K.ball(K.m('#14171c', { roughness: .1, metalness: .3, transparent: true, opacity: .9 }), w * .38, 0, h * .5, 0); K.cyl(K.m('#0b0d10'), w * .09, w * .09, .01, 0, h * .38, -w * .22, 'z'); K.cyl(K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .8 }), w * .43, w * .43, .004, 0, h * .7, 0); } });
  def('microwave', { h: .28, ownH: true, build(K, w, dp, h) { const b = K.m('#d9dce1', { roughness: .35, metalness: .4 }), gl = K.m('#0f1722', { roughness: .1, metalness: .3 }), g = K.m('#8a919b', { metalness: .7 }), fz = -dp / 2;
    K.box(b, w, h, dp, 0, h / 2, 0); K.box(gl, w * .66, h * .78, .006, -w * .14, h / 2, fz - .003); K.box(g, w * .2, h * .84, .004, w * .36, h / 2, fz - .002); K.box(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .5 }), w * .1, .02, .002, w * .36, h * .78, fz - .005); K.cyl(K.m('#333'), .02, .02, .012, w * .36, h * .5, fz - .01, 'z'); K.box(g, .014, h * .6, .02, w * .17, h / 2, fz - .014); [-1, 1].forEach(s => K.box(K.m('#222'), .03, .008, .03, s * w * .4, .004, dp * .35)); } });
  def('kettle', { h: .24, ownH: true, build(K, w, dp, h) { const st = K.m('#e8eaee', { roughness: .3, metalness: .3 }), bk = K.m('#1c1f24', { roughness: .6 }), r = Math.min(w, dp) / 2 * .78;
    K.cyl(bk, r * 1.1, r * 1.1, .03, 0, .015, 0); K.cyl(st, r, r * .9, h * .78, 0, .03 + h * .39, 0); K.cyl(bk, r * .8, r * .85, .03, 0, h * .9, 0); K.cyl(bk, .018, .018, .02, 0, h * .96, 0);
    K.box(bk, .03, h * .55, .05, w * .42, h * .55, 0); K.box(st, .04, .03, .05, -w * .42, h * .62, 0); K.box(K.m('#38bdf8', { emissive: '#38bdf8', emissiveIntensity: .6 }), .006, h * .4, .004, 0, h * .5, -r - .003); } });
  def('micSolo', { h: .05, build(K) { micClip(K, 0, .0255, .0, micMats(K), 0, true, true); } }); // Mikrofon liegend, ohne Stativ
  def('gCase', { h: .45, build(K, w, dp, h) { // Flightcase: schwarze Wände, Alu-Kanten, Ecken, Griffe, Verschlüsse
    const c = K.m('#202227', { roughness: .8 }), al = K.m(C.alu, { metalness: .35, roughness: .4 }); K.box(c, w, h, dp, 0, h / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { K.box(al, .025, h + .002, .025, a * (w / 2 - .01), h / 2, b * (dp / 2 - .01)); [.012, h - .012].forEach(y => K.box(al, .05, .03, .05, a * (w / 2 - .022), y, b * (dp / 2 - .022))); });
    [.012, h - .012, h * .72].forEach(y => { K.box(al, w, .018, .012, 0, y, -dp / 2 + .004); K.box(al, w, .018, .012, 0, y, dp / 2 - .004); K.box(al, .012, .018, dp, -w / 2 + .004, y, 0); K.box(al, .012, .018, dp, w / 2 - .004, y, 0); });
    [-1, 1].forEach(s => { K.box(al, .12, .03, .012, s * w * .25, h * .72, -dp / 2 - .006); K.box(K.m('#0e0f12'), .14, .05, .02, 0, h * .45, s * (dp / 2 + .01)); });
  } });
  def('barStool', { h: .76, ownH: true, build(K, w, dp, h) { // Barhocker: runder gepolsterter Sitz, Chromsäule, Fußring, runder Fuß
    const sea = K.m('#2f3640', { roughness: .9 }), cr = K.m('#cfd4dc', { metalness: .9, roughness: .2 }), bs = K.m('#1c1c1c', { roughness: .5, metalness: .4 }), r = Math.min(w, dp) / 2;
    K.cyl(bs, r * .78, r * .8, .02, 0, .01, 0); K.cyl(cr, .022, .022, h - .12, 0, (h - .12) / 2 + .02, 0);
    K.torus(cr, r * .62, .011, 0, .27, 0); [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + Math.PI / 4, b = K.box(cr, r * .62, .012, .012, Math.cos(a) * r * .31, .27, Math.sin(a) * r * .31); b.rotation.y = -a; });
    K.cyl(bs, r * .95, r * .95, .035, 0, h - .075, 0); K.cyl(sea, r, r * .96, .06, 0, h - .03, 0); } });
  def('officeChair', { h: .98, ownH: true, build(K, w, dp, h) { // Drehstuhl: Fünfstern mit Rollen, Gasfeder, Sitz, Rückenlehne (hinten = +z), Armlehnen
    const bk = K.m('#2b2f36', { roughness: .8 }), sea = K.m('#2f3640', { roughness: .9 }), mt = K.m('#1c1c1c', { roughness: .5, metalness: .4 });
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5, x = Math.sin(a) * .27, z = -Math.cos(a) * .27; const arm = K.box(mt, .04, .03, .27, x / 2, .06, z / 2); arm.rotation.y = -a; K.cyl(bk, .025, .025, .04, x, .03, z); }
    K.cyl(mt, .03, .03, .3, 0, .22, 0); K.cyl(bk, .05, .05, .06, 0, .4, 0);
    K.box(sea, .5, .08, .48, 0, .45, 0); K.box(sea, .46, .06, .44, 0, .5, -.01);
    K.box(sea, .46, .5, .06, 0, .78, dp * .38); K.box(sea, .1, .2, .05, 0, .5, dp * .33);
    [-1, 1].forEach(s => { K.box(mt, .04, .04, .3, s * .27, .68, -.02); K.box(mt, .035, .2, .035, s * .27, .58, -.02); }); } });
  def('narwal', { h: .107, ownH: true, build(K, w, dp, h) { // Runder Saug-/Wischroboter, schwarze Glasoberseite, Laserturm
    const wh = K.m('#eef0f3', { roughness: .45 }), bk = K.m('#14181f', { roughness: .2, metalness: .3 }), gr = K.m('#9ca3af', { metalness: .5, roughness: .4 }), r = Math.min(w, dp) / 2;
    K.cyl(wh, r, r, h - .02, 0, (h - .02) / 2, 0); K.cyl(bk, r - .02, r - .02, .006, 0, h - .017, 0); K.cyl(K.m('#374151', { metalness: .4 }), .04, .04, .02, 0, h - .004, .012); K.cyl(gr, .018, .018, .006, 0, h + .008, .012);
    [-1, 1].forEach(s => K.cyl(K.m('#1f2937'), .045, .045, .004, s * r * .75, .002, dp * .08)); K.box(K.m('#2b323c'), r * 1.1, .012, .012, 0, .045, -r + .004); } });
  def('narwalDock', { h: .137, ownH: true, build(K, w, dp, h) { K.box(K.m('#eef0f3', { roughness: .5 }), w, h, dp, 0, h / 2, 0); K.box(K.m('#9ca3af'), w - .03, .012, dp * .5, 0, h * .55, -dp * .27); K.box(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .6 }), .012, .012, .004, w * .3, h * .8, -dp / 2 - .002); } });
  def('sofa', { h: .78, ownH: true, build(K, w, dp, h) { // Lounge-Sofa: Sockel, Kissen, Rückenlehne, schlanke Füße
    const f = K.m('#5b6472', { roughness: .95 }), f2 = K.m('#6b7482', { roughness: .95 }), lg = K.m('#c9a06a', { roughness: .5 });
    K.box(f, w, .2, dp, 0, .22, 0); const n = Math.max(1, Math.round((w - .3) / .75)), cw = (w - .3) / n; for (let i = 0; i < n; i++) { K.box(f2, cw - .02, .14, dp - .3, -w / 2 + .15 + (i + .5) * cw, .39, -.06); K.box(f2, cw - .02, .36, .18, -w / 2 + .15 + (i + .5) * cw, .58, dp / 2 - .17); }
    K.box(f, w, .45, .14, 0, .5, dp / 2 - .07); [-1, 1].forEach(s => K.box(f, .15, .32, dp, s * (w / 2 - .075), .44, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => K.cyl(lg, .02, .015, .12, a * (w / 2 - .08), .06, b * (dp / 2 - .08)));
  } });
  def('beerset', { h: .78, ownH: true, host: true, build(K, w, dp) { // Bierzeltgarnitur: Tisch 50 cm, zwei Bänke 25 cm, Klappbeine aus Stahlrohr
    const wd = K.m('#c69c63', { roughness: .7 }), st = K.m('#3a3f47', { metalness: .3, roughness: .45 });
    const piece = (tw, td, th, z) => { K.edges(K.box(wd, tw, .025, td, 0, th - .0125, z), 0x8a6a45); [-1, 1].forEach(s => { const x = s * (tw / 2 - .25); [-1, 1].forEach(q => { const lg = K.cyl(st, .011, .011, th - .03, x, (th - .03) / 2, z + q * td * .3); lg.rotation.x = q * .12; }); K.cyl(st, .009, .009, td * .7, x, .03, z, 'z'); }); };
    piece(w, Math.min(.5, dp * .27), .78, 0); [-1, 1].forEach(s => piece(w, Math.min(.25, dp * .13), .48, s * dp * .33));
  } });
  def('bar', { h: 1.1, ownH: true, host: true, build(K, w, dp, h) { // Theke: Front mit Lamellen, Arbeitsplatte, Fußleiste, Rückbord
    const fr = K.m('#2f3238', { roughness: .7 }), tp = K.m('#d7c3a3', { roughness: .5 }), al = K.m(C.alu, { metalness: .35, roughness: .4 });
    K.box(fr, w, h - .04, dp * .55, 0, (h - .04) / 2, -dp * .2); K.edges(K.box(tp, w + .04, .04, dp * .7, 0, h - .02, -dp * .15), 0x8a7a60);
    const n = Math.max(4, Math.round(w / .12)); for (let i = 0; i < n; i++) K.box(K.m('#3b3f47', { roughness: .6 }), w / n * .5, h * .82, .012, -w / 2 + (i + .5) * w / n, h * .45, -dp * .2 - dp * .275 - .006);
    K.cyl(al, .02, .02, w, 0, .18, -dp / 2 - .02, 'x'); K.box(fr, w, .03, dp * .3, 0, .85, dp * .3); K.box(fr, w, .03, dp * .3, 0, .45, dp * .3);
  } });
  def('wcCabin', { h: 2.3, build(K, w, dp, h) { // Toilettenkabine: Kunststoff blau, weißes Dach, Tür mit Griff und Lüftung
    const bl = K.m('#2f6fb5', { roughness: .6 }), wh = K.m('#eef0f3', { roughness: .5 }); K.box(bl, w, h - .12, dp, 0, (h - .12) / 2, 0); K.box(wh, w + .04, .12, dp + .04, 0, h - .06, 0);
    K.box(K.m('#285f9c', { roughness: .6 }), w * .8, h * .82, .02, 0, h * .43, -dp / 2 - .01); K.box(K.m('#d1d5db'), .03, .14, .03, w * .3, h * .45, -dp / 2 - .03); K.box(K.m('#16a34a'), .1, .04, .006, w * .3, h * .55, -dp / 2 - .022);
    K.cyl(K.m('#cbd5e1'), .05, .05, .25, w * .3, h + .1, dp * .2); for (let i = 0; i < 4; i++) K.box(wh, w * .5, .015, .006, 0, h * .78 + i * .03, -dp / 2 - .022);
  } });

  def('di', { h: .055, ownH: true, build(K, w, dp, h) { const b = K.m('#1f3b73', { roughness: .5 }); K.edges(K.box(b, w, h, dp, 0, h / 2, 0), 0x0f1d3a); [-1, 1].forEach(s => { K.cyl(K.m('#c3c7cf', { metalness: .4 }), .012, .012, .01, s * w * .25, h / 2, -dp / 2 - .005, 'z'); K.cyl(K.m('#0b0c0e'), .007, .007, .012, s * w * .25, h / 2, -dp / 2 - .006, 'z'); }); K.box(K.m('#c3c7cf'), .012, .006, .02, 0, h + .003, 0); } });

  // Abgerundete Grundfläche (Draufsicht) als Körper: Breite w, Tiefe d, Eckenradius r, Höhe h ab y0, Mitte (x, z)
  const rrBox = (K, m, w, d, r, h, y0, x, z) => { const pts = [], n = 6, rx = Math.min(r, w / 2 - .001, d / 2 - .001); [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([sx, sz, a0]) => { const cx = x + sx * (w / 2 - rx), cz = z + sz * (d / 2 - rx); for (let i = 0; i <= n; i++) { const a = (a0 + i * 90 / n) * Math.PI / 180; pts.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rx]); } }); return K.shape(m, pts, h, y0); };
  def('printer', { h: .26, ownH: true, build(K, w, dp, h) { // Multifunktions-Tintenstrahl-/Laserdrucker: Gehäuse, Scannerdeckel, Papierfach, Ausgabefach, Bedienfeld mit Display
    const body = K.m('#e6e8ec', { roughness: .45 }), lid = K.m('#f3f4f6', { roughness: .4 }), dk = K.m('#23262c', { roughness: .55 }), gr = K.m('#9aa1ab', { roughness: .5, metalness: .3 }), pap = K.m('#ffffff', { roughness: .9 }), scr = K.m('#0d1b2e', { emissive: '#2563eb', emissiveIntensity: .55, roughness: .2 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => K.cyl(K.m('#15171b', { roughness: .9 }), .014, .016, .012, sx * (w / 2 - .035), .006, sz * (dp / 2 - .035)));
    const y1 = .012, hb = h * .56, hs = h * .2, y2 = y1 + hb;
    rrBox(K, body, w, dp, .03, hb, y1, 0, 0); rrBox(K, lid, w * .985, dp * .96, .03, hs, y2, 0, 0.006); // Gehäuse, Scannerdeckel
    K.box(dk, w * .985, .004, .004, 0, y2 + .002, -dp / 2 + .006); // Fuge Deckel
    K.box(K.m('#1b2330', { roughness: .15, metalness: .5 }), w * .78, .003, dp * .5, -w * .04, y2 + hs + .0015, .03); // Scannerglas / Deckelfeld
    K.box(dk, w * .86, hb * .46, .008, 0, y1 + hb * .3, -dp / 2 - .002); // Papierfach-Front dunkel abgesetzt
    K.box(gr, w * .3, .012, .014, 0, y1 + hb * .42, -dp / 2 - .012); // Griffmulde
    K.box(dk, w * .78, hb * .18, .01, 0, y1 + hb * .8, -dp / 2 - .003); // Ausgabeschlitz
    // ausgefahrene Ausgabeablage mit Papier
    const out = K.group(0, y1 + hb * .74, -dp / 2, 0); out.g.rotation.x = .12; out.k.box(lid, w * .8, .006, dp * .36, 0, 0, -dp * .17); out.k.box(pap, w * .72, .004, dp * .3, 0, .005, -dp * .16); out.k.box(gr, w * .8, .014, .008, 0, .004, -dp * .35);
    // Bedienfeld: schräg, rechts vorn auf dem Deckel
    const cp = K.group(w * .27, y2 + hs, -dp * .3, 0); cp.g.rotation.x = -.32; cp.k.box(dk, w * .34, .006, dp * .22, 0, .003, 0); cp.k.box(scr, w * .15, .004, dp * .12, -w * .07, .008, -.005);
    [0, 1, 2].forEach(i => cp.k.cyl(K.m(i === 2 ? '#2563eb' : '#aeb3bb', { roughness: .5 }), .008, .008, .005, w * .03 + i * .024, .009, -.012)); cp.k.cyl(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .8 }), .004, .004, .004, w * .13, .009, .04);
    // Papierstütze hinten
    const sp = K.group(0, y2 + hs, dp / 2 - .04, 0); sp.g.rotation.x = .38; sp.k.box(pap, w * .72, .004, dp * .38, 0, .0, dp * .16); sp.k.box(gr, w * .72, .008, .008, 0, 0, dp * .35);
    K.box(K.m('#8a9099'), .05, .002, .01, -w * .4, y1 + hb * .55, -dp / 2 - .0015); // Typenschild
  } });
  def('cricut', { h: .2, ownH: true, build(K, w, dp, h) { // Cricut Maker 3: flaches, langes Gehäuse, Deckel mit Werkzeugfach, Mattenschlitz vorn mit grüner Schneidematte, Smart-Dial und Powertaste
    const body = K.m('#eceff3', { roughness: .4 }), lid = K.m('#f8f9fb', { roughness: .35 }), dk = K.m('#2a2d33', { roughness: .5 }), gr = K.m('#a3a9b3', { roughness: .45, metalness: .35 }), mat = K.m('#4ade80', { roughness: .6 }), grid = K.m('#166534', { roughness: .7 }), led = K.m('#38bdf8', { emissive: '#38bdf8', emissiveIntensity: .9 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => K.box(K.m('#15171b', { roughness: .9 }), .03, .008, .03, sx * (w / 2 - .035), .004, sz * (dp / 2 - .03)));
    const y1 = .008, hb = h * .62;
    rrBox(K, body, w, dp, .03, hb, y1, 0, 0); rrBox(K, lid, w * .97, dp * .62, .025, h * .26, y1 + hb, 0, dp * .17); // Gehäuse, Deckel hinten (Werkzeugfach)
    K.box(dk, w * .94, .004, .004, 0, y1 + hb + .002, -dp * .13); // Fuge Deckel
    K.box(gr, w * .22, .006, dp * .3, w * .3, y1 + hb + h * .26 + .003, dp * .17); // Fachgriff / Clamp-Fach
    K.box(dk, w * .78, hb * .5, .008, 0, y1 + hb * .5, -dp / 2 - .002); // Mattenschlitz dunkel
    // herausgefahrene Schneidematte (30 × ~30 cm) mit Raster
    const mt = K.group(0, y1 + hb * .5, -dp / 2, 0); mt.g.rotation.x = .04; mt.k.box(mat, w * .52, .004, .3, 0, 0, -.15); for (let i = 1; i < 6; i++) { mt.k.box(grid, w * .52, .0006, .001, 0, .0025, -i * .05); mt.k.box(grid, .001, .0006, .3, -w * .26 + i * w * .52 / 6, .0025, -.15); }
    K.cyl(K.m('#b7bdc7', { roughness: .4, metalness: .5 }), .022, .022, .016, -w * .43, y1 + hb * .55, -dp / 2 - .004, 'z'); // Smart-Dial
    K.cyl(dk, .011, .011, .006, w * .4, y1 + hb * .6, -dp / 2 - .003, 'z'); K.cyl(led, .004, .004, .002, w * .4, y1 + hb * .6, -dp / 2 - .007, 'z'); // Powertaste mit LED
    K.box(K.m('#8a9099'), .06, .002, .014, -w * .15, y1 + hb * .88, -dp / 2 - .0015); // Logo
  } });
  def('copier', { h: 1.05, ownH: true, build(K, w, dp, h) { // Kopierer / Multifunktionsgerät (Standgerät): Unterschrank mit Papierkassetten, Hauptgehäuse, Seitenablage, Einzugsdeckel und Touch-Bedienfeld
    const body = K.m('#dfe2e7', { roughness: .45 }), mid = K.m('#c3c8d0', { roughness: .5 }), dk = K.m('#23262c', { roughness: .55 }), gr = K.m('#8e959f', { roughness: .45, metalness: .4 }), pap = K.m('#ffffff', { roughness: .9 }), scr = K.m('#0d1b2e', { emissive: '#2563eb', emissiveIntensity: .6, roughness: .2 }), acc = K.m('#c0392b', { roughness: .5 });
    const cas = .07, hCab = .4, yCab = cas, yMain = yCab + hCab, hMain = .36, yTop = yMain + hMain, hTop = .13, wM = w * .96;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { K.cyl(K.m('#15171b', { roughness: .8 }), .03, .03, .03, sx * (w / 2 - .06), .045, sz * (dp / 2 - .06), 'x'); K.box(dk, .035, .035, .06, sx * (w / 2 - .06), .06, sz * (dp / 2 - .06)); });
    rrBox(K, body, w, dp, .02, hCab, yCab, 0, 0); // Unterschrank
    [0, 1, 2].forEach(i => { const y = yCab + .035 + i * .12; K.box(mid, wM * .9, .1, .012, 0, y + .05, -dp / 2 - .004); K.box(gr, wM * .3, .016, .016, 0, y + .085, -dp / 2 - .014); K.box(dk, wM * .12, .012, .004, wM * .34, y + .03, -dp / 2 - .011); K.box(pap, .014, .02, .004, -wM * .38, y + .06, -dp / 2 - .011); }); // Papierkassetten mit Griff, Füllstandsanzeige
    rrBox(K, body, w, dp * .94, .02, hMain, yMain, 0, 0); K.box(dk, w * .98, .006, dp * .9, 0, yMain + .003, 0); // Hauptgehäuse, Schattenfuge
    K.box(mid, wM * .55, hMain * .55, .008, -wM * .15, yMain + hMain * .45, -dp * .47 - .004); K.box(dk, .004, hMain * .55, .004, -wM * .15 + wM * .275, yMain + hMain * .45, -dp * .47 - .01); // Frontklappe Tonerzugang
    K.box(gr, .02, hMain * .22, .014, -wM * .1, yMain + hMain * .45, -dp * .47 - .012);
    K.box(acc, .05, .012, .004, wM * .36, yMain + hMain * .82, -dp * .47 - .003); // Logo-Fläche
    // Seitenablage links (ausgefahren) mit Papier
    const sb = K.group(-w / 2, yMain + hMain * .55, -dp * .12, 0); sb.g.rotation.z = .1; sb.k.box(mid, .22, .012, dp * .5, -.11, 0, 0); sb.k.box(pap, .18, .004, dp * .42, -.1, .008, 0); sb.k.box(gr, .008, .03, dp * .5, -.22, .012, 0);
    // Scannerteil
    rrBox(K, body, w, dp * .9, .02, hTop * .5, yTop, 0, .02); K.box(K.m('#1b2330', { roughness: .12, metalness: .5 }), w * .8, .003, dp * .6, 0, yTop + hTop * .5 + .002, .04); // Scannerglas
    const adf = K.group(0, yTop + hTop * .5, dp * .4, 0); adf.g.rotation.x = 0; adf.k.box(body, w * .98, hTop * .5, dp * .88, 0, hTop * .25, -dp * .4); adf.k.box(pap, w * .6, .02, dp * .3, 0, hTop * .5 + .008, -dp * .55); adf.k.box(dk, w * .98, .006, .006, 0, hTop * .25, -dp * .85); // Vorlageneinzug
    // Bedienfeld: schräg, vorn rechts oben
    const cp = K.group(w * .22, yTop + hTop * .5 + .002, -dp * .42, 0); cp.g.rotation.x = -.5; cp.k.box(dk, w * .42, .01, dp * .26, 0, .005, 0); cp.k.box(scr, w * .22, .004, dp * .17, -w * .06, .011, -.002);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) cp.k.cyl(K.m(c === 3 && r === 2 ? '#22c55e' : '#aeb3bb', { roughness: .5 }), .008, .008, .005, w * .11 + c * .022 - .01, .012, -dp * .08 + r * .022);
  } });



  // ───────── 3.392: Netzwerk, Peripherie, Mobilgeräte, Pult, Rack ─────────
  const portsRow = (K, n, w, y, z, rows) => { const wh = K.m('#c9ced6', { metalness: .5 }), g = K.m('#0a0b0d'), cols = Math.ceil(n / rows), pw = w * .72 / cols; for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols; K.box(g, Math.min(.011, pw * .8), .008, .004, -w * .36 + (c + .5) * pw + w * .02, y + (rows > 1 ? (r ? -.009 : .009) : 0), z); } K.box(wh, .001, .001, .001, 0, y, z); };
  const swBox = (rack, n, poe, rows, col) => ({ h: .044, build(K, w, dp, h) {
    const b = K.m(col || '#c9ced6', { metalness: .35, roughness: .45 }); K.edges(K.box(b, w, h, dp, 0, h / 2, 0), 0x6b7280);
    portsRow(K, n, w, h / 2, -dp / 2 - .002, rows || 1); K.box(K.m('#22c55e', { emissive: '#22c55e', emissiveIntensity: .8 }), .006, .006, .004, w * .4, h * .62, -dp / 2 - .003);
    if (poe) K.box(K.m('#f59e0b', { emissive: '#f59e0b', emissiveIntensity: .6 }), .006, .006, .004, w * .4, h * .35, -dp / 2 - .003);
    if (rack) [-1, 1].forEach(sd => K.box(K.m('#2b2f36', { metalness: .5 }), .02, h, .004, sd * (w / 2 + .01), h / 2, -dp / 2));
  } });
  def('sw16', swBox(true, 16, false, 1)); def('sw24', swBox(true, 24, false, 1)); def('sw48', swBox(true, 48, false, 2)); def('swPoe8', swBox(true, 8, true, 1)); def('unifiSw24', swBox(false, 24, false, 1, '#e9ebee'));
  def('miniSw5', { h: .026, build(K, w, dp, h) { K.edges(K.box(K.m('#6b7280', { metalness: .5 }), w, h, dp, 0, h / 2, 0), 0x374151); portsRow(K, 5, w * 1.2, h / 2, -dp / 2 - .002, 1); } });
  def('miniSw8', { h: .026, build(K, w, dp, h) { K.edges(K.box(K.m('#6b7280', { metalness: .5 }), w, h, dp, 0, h / 2, 0), 0x374151); portsRow(K, 8, w * 1.2, h / 2, -dp / 2 - .002, 1); } });
  def('unifiGwMax', { h: .032, build(K, w, dp, h) { const wh = K.m('#f2f3f5', { roughness: .35 }); K.edges(K.box(wh, w, h, dp, 0, h / 2, 0), 0xb6bcc6); K.cyl(K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .7 }), .014, .014, .003, 0, h + .0015, 0); portsRow(K, 4, w * 1.1, h / 2, -dp / 2 - .002, 1); } });
  def('apDesk', { h: .04, build(K, w, dp, h, o) { apDef.build(K, Math.min(w, dp), Math.min(w, dp), h, Object.assign({}, o || {}, { mdl: o && o.mdl })); } });
  def('dockLenovo', { h: .03, build(K, w, dp, h) { const b = K.m('#1b1d22', { roughness: .5 }); K.edges(K.box(b, w, h, dp, 0, h / 2, 0), 0x3a3e46); portsRow(K, 6, w * 1.3, h / 2, -dp / 2 - .002, 1); K.box(K.m('#e11d2e', { emissive: '#e11d2e', emissiveIntensity: .5 }), .006, .006, .003, -w * .42, h * .75, -dp / 2 - .003); K.cyl(K.m('#0a0b0d'), .006, .006, .004, w * .4, h / 2, dp / 2 + .002, 'z'); } });
  // Notebook: Basis + geneigter Deckel (Gelenk hinten bei +z, Bildschirm zeigt zur Front −z)
  const lapOpen = (col) => ({ h: .22, ownH: true, build(K, w, dp, h) { // Gelenk hinten (−z, oben in 2D), Bedienseite +z
    const sil = K.m(col || '#c3c7cf', { metalness: .6, roughness: .35 }), key = K.m('#20232a'), scr = K.m('#0d1b2e', { emissive: '#1d4ed8', emissiveIntensity: .35, roughness: .2 }), t = .02, th = -.32, L = dp * .93;
    K.edges(K.box(sil, w, t, dp, 0, t / 2, 0), 0x6b7280); K.box(key, w * .86, .003, dp * .4, 0, t + .0015, -dp * .08); K.box(K.m('#8b929c'), w * .26, .002, dp * .2, 0, t + .001, dp * .3);
    const hz = -dp / 2 + .004, cy = t + L / 2 * Math.cos(th), cz = hz + L / 2 * Math.sin(th);
    const lid = K.box(sil, w, L, .008, 0, cy, cz); lid.rotation.x = th;
    const sc = K.box(K.screen(), w * .93, L * .91, .003, 0, cy - .0045 * Math.sin(th), cz + .0045 * Math.cos(th)); sc.rotation.x = th; } });
  def('notebook14', lapOpen()); def('notebook16', lapOpen());
  def('laptopClosed', { h: .018, build(K, w, dp, h) { const sil = K.m('#c3c7cf', { metalness: .6, roughness: .35 }); K.edges(K.box(sil, w, h, dp, 0, h / 2, 0), 0x6b7280); K.cyl(K.m('#e5e7eb', { metalness: .8 }), .018, .018, .002, 0, h + .001, 0); } });
  def('mouse', { h: .035, build(K, w, dp, h) { const b = K.m('#1b1d22', { roughness: .4 }); K.box(b, w, h * .55, dp, 0, h * .275, 0); K.box(b, w * .86, h * .45, dp * .8, 0, h * .7, dp * .06); K.box(K.m('#555b66'), .003, .004, dp * .32, 0, h * .96, -dp * .26); K.cyl(K.m('#777'), .006, .006, .006, 0, h * .9, -dp * .1, 'x'); } });
  def('keyboard', { h: .02, build(K, w, dp, h) { const b = K.m('#1b1d22', { roughness: .5 }); K.edges(K.box(b, w, h * .7, dp, 0, h * .35, 0), 0x3a3e46); K.box(K.m('#3a3f48'), w * .94, .006, dp * .78, 0, h * .7 + .003, 0); } });
  def('mousepad', { h: .004, build(K, w, dp, h) { const a = w / 2, b = dp / 2, r = Math.max(.003, Math.min(.025, Math.min(w, dp) * .14)), pts = [], N = 6; [[a - r, b - r, 0], [-a + r, b - r, 1], [-a + r, -b + r, 2], [a - r, -b + r, 3]].forEach(([cx, cz, q]) => { for (let k = 0; k <= N; k++) { const t = (q + k / N) * Math.PI / 2; pts.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } }); K.shape(K.m('#23262c', { roughness: .95 }), pts, h, 0); } });
  def('iphone', { h: .008, build(K, w, dp, h) { const m = K.m('#2b2f36', { metalness: .6, roughness: .3 }); K.edges(K.box(m, w, h, dp, 0, h / 2, 0), 0x111111); K.box(K.screen(), w * .94, .001, dp * .96, 0, h + .0005, 0); K.box(m, w * .42, .004, w * .42, -w * .22, -.0, dp / 2 - w * .3); } });
  const tabl = () => ({ h: .007, build(K, w, dp, h) { const m = K.m('#9aa1ab', { metalness: .6, roughness: .35 }); K.edges(K.box(m, w, h, dp, 0, h / 2, 0), 0x6b7280); const sc = K.box(K.screen(), w * .93, .001, dp * .92, 0, h + .0005, 0); } });
  def('ipadMini', tabl()); def('ipad11', tabl()); def('ipad13', tabl());
  def('vrHeadset', { h: .1, build(K, w, dp, h) { const b = K.m('#1b1d22', { roughness: .5 }), g = K.m('#e5e7eb', { roughness: .4 }); K.edges(K.box(b, w, h * .7, dp * .7, 0, h * .55, -dp * .1), 0x111111); K.box(g, w * .92, h * .55, .02, 0, h * .55, -dp * .46); [-1, 1].forEach(sd => { K.cyl(K.m('#111'), .03, .03, .01, sd * w * .2, h * .55, -dp * .5, 'z'); }); K.tube(b, [[-w / 2, h * .6, .0], [-w * .55, h * .5, dp * .6], [0, h * .9, dp * .9], [w * .55, h * .5, dp * .6], [w / 2, h * .6, .0]], .008); } });
  def('headphones', { h: .2, ownH: true, build(K, w, dp, h) { const b = K.m('#15171b', { roughness: .6 }), pad = K.m('#2b2f36', { roughness: .9 }); [-1, 1].forEach(sd => { K.cyl(b, .052, .052, .04, sd * (w / 2 - .03), h * .42, 0, 'x'); K.cyl(pad, .056, .056, .018, sd * (w / 2 - .055), h * .42, 0, 'x'); }); const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([-Math.cos(a) * (w / 2 - .03), h * .42 + Math.sin(a) * (h * .52), 0]); } K.tube(K.m('#1b1d22', { metalness: .5 }), pts, .009); } });
  // Stream Deck: Keil-Gehäuse, Tastenfläche 45° nach vorn geneigt (wie auf den Produktbildern), Tasten leuchten leicht
  const sdeck = (cols, rows) => ({ h: .07, build(K, w, dp, h) {
    const T = window.PL3D && PL3D.S() && PL3D.S().THREE; if (!T) return;
    const th = Math.PI / 4, c = Math.cos(th), sn = Math.sin(th), fd = dp * c, hb = dp * sn + .012, bm = K.m('#16181c', { roughness: .45, metalness: .15 }), kg = K.m('#0e1014', { roughness: .35 });
    // Seitenprofil (z, y): vorne niedrig, hinten hoch; entlang x ausgezogen
    const sh = new T.Shape(); sh.moveTo(fd / 2, 0); sh.lineTo(-fd / 2, 0); sh.lineTo(-fd / 2, hb); sh.lineTo(fd / 2, .012); sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0);
    // rotateY(-90°) bildet x→-z, z→x: Profil-x (Tiefe) liegt danach auf z mit umgekehrtem Vorzeichen
    const wedge = K.mesh(g, bm, 0, 0, 0); K.edges(wedge, 0x3a3e46);
    const pw = w * .94, pd = dp * .9, cw = pw / cols, cd = pd / rows, ic = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#06b6d4'], yc = .012 + dp / 2 * sn - 0;
    const put = (m, sx, sy, sz, x, yl, zl) => { const me = K.box(m, sx, sy, sz, x, yc + yl * c - zl * sn - dp / 2 * sn + dp / 2 * sn, zl * c + yl * sn); me.rotation.x = th; return me; };
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const x = -pw / 2 + (q + .5) * cw, zl = -pd / 2 + (r + .5) * cd, e = ic[(r * cols + q) % ic.length];
      put(kg, cw * .8, .006, cd * .8, x, .003, zl); put(K.m('#1a2230', { emissive: e, emissiveIntensity: .28, roughness: .4 }), cw * .56, .002, cd * .56, x, .0065, zl); }
  } });
  def('streamdeck', sdeck(5, 3)); def('streamdeckxl', sdeck(8, 4)); def('streamdeck6', sdeck(3, 2));
  def('lconK', { h: .5, ownH: true, build(K, w, dp, h) { // Kompakt-Lichtpult mit aufgestelltem 22"-Monitor (ca. 49 × 29 cm)
    const m = K.m('#1b1d22', { roughness: .45 }), sil = K.m('#c3c7cf', { metalness: .6 }), wh = K.m('#e9ebee'), gl = K.m('#0d1b2e', { emissive: '#1d4ed8', emissiveIntensity: .4, roughness: .2 });
    K.edges(K.box(m, w, .06, dp * .62, 0, .03, dp * .19), 0x0b0c0e); const n = 12; for (let i = 0; i < n; i++) { const x = -w * .45 + (i + .5) * w * .9 / n; K.box(sil, w * .9 / n * .5, .008, dp * .22, x, .064, dp * .3); K.cyl(i % 2 ? m : wh, .008, .008, .01, x, .065, dp * .06); }
    K.box(m, .06, .22, .03, 0, .06 + .11, -dp * .2); K.box(m, .22, .012, .16, 0, .066, -dp * .2); K.edges(K.box(m, .5, .3, .025, 0, .06 + .22 + .15, -dp * .22), 0x0b0c0e); K.box(gl, .47, .27, .004, 0, .06 + .22 + .15, -dp * .22 - .0145); } });
  def('micShock', { h: .1, build(K, w, dp, h) { const b = K.m('#15171b', { roughness: .6 }), el = K.m('#d4a017', { roughness: .5 }), r = Math.min(w, dp) / 2 - .005; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; K.box(b, .012, .006, .012, Math.cos(a) * r, h * .5, Math.sin(a) * r); } for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; K.tube(el, [[Math.cos(a) * r, h * .5, Math.sin(a) * r], [Math.cos(a) * r * .5, h * .5, Math.sin(a) * r * .5], [0, h * .5, 0]], .0012); } K.cyl(K.m('#9aa1ab', { metalness: .6 }), .014, .014, .05, 0, h * .5, 0); K.box(b, .014, .05, .014, 0, h * .15, r + .01); } });
  def('rackBuilding', { h: 2.0, ownH: true, build(K, w, dp, h) { // Bestandsschrank: nur Rahmen und Seitenglas, damit nachträglich eingesetzte Geräte sichtbar sind
    const fr = K.m('#2b3038', { metalness: .5, roughness: .45 }), gl = K.m('#9fb4c8', { roughness: .1, transparent: true, opacity: .14 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.box(fr, .03, h, .03, a * (w / 2 - .015), h / 2, c * (dp / 2 - .015))); K.box(fr, w, .04, dp, 0, .02, 0); K.box(fr, w, .04, dp, 0, h - .02, 0);
    [-1, 1].forEach(a => K.box(gl, .004, h - .06, dp - .06, a * (w / 2 - .002), h / 2, 0)); K.box(gl, w - .06, h - .06, .004, 0, h / 2, dp / 2 - .002);
    const u = .0445; for (let i = 0; i < 42; i += 3) { [-1, 1].forEach(a => K.box(K.m('#4b5563'), .02, .004, .004, a * (w / 2 - .06), .1 + i * u, -dp / 2 + .03)); } } });

  // Allen & Heath AB168 AudioRack (16 Mic-Eingänge, 8 Line-Ausgänge): 411 × 189 × 182 mm (B × T × H), 4,8 kg; Frontplatte maßstäblich wie im Desk-Plan, Tragegriff oben, Gummifüße, Lüftungsschlitze seitlich, Netzbuchse hinten
  def('ab168', { h: .182, ownH: true, build(K, w, dp, h) {
    const body = K.m('#202227', { roughness: .6, metalness: .35 }), rub = K.m('#0c0d0f', { roughness: .95 }), alu = K.m('#aeb4bd', { metalness: .8, roughness: .3 }), dk = K.m('#07080a');
    K.box(body, w, h - .008, dp - .006, 0, .004 + (h - .008) / 2, -.003);
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => K.box(rub, .03, .012, .03, sx * (w / 2 - .02), .006, sz * (dp / 2 - .02))));
    const px = 1100, py = 472, tex = K.tex(1100, 472, g => { g.fillStyle = '#2a2c32'; g.fillRect(0, 0, px, py); g.strokeStyle = '#c9ccd2'; g.lineWidth = 1.5; g.fillStyle = '#e6e8ec';
      [[44, 69, 648, 47], [734, 69, 316, 46], [45, 358, 647, 47], [734, 357, 316, 46]].forEach(r => g.strokeRect(...r));
      g.font = '800 27px Helvetica,Arial,sans-serif'; g.textBaseline = 'alphabetic'; g.fillText('ALLEN&HEATH', 69, 48); g.textAlign = 'right'; g.font = '800 25px Helvetica,Arial,sans-serif'; g.fillText('AB168', 1031, 48); g.textAlign = 'left';
      g.font = '700 13px Helvetica,Arial,sans-serif'; g.textAlign = 'center'; g.fillText('Inputs', 368, 241); g.fillText('Outputs', 897, 240); g.font = '700 9px Helvetica,Arial,sans-serif'; g.fillText('Power', 714, 122); g.fillText('Ready', 714, 244); g.textAlign = 'left';
      g.beginPath(); g.moveTo(45, 236); g.lineTo(340, 236); g.moveTo(395, 236); g.lineTo(692, 236); g.moveTo(734, 235); g.lineTo(870, 235); g.moveTo(925, 235); g.lineTo(1050, 235); g.stroke();
      g.fillStyle = '#3b82f6'; g.beginPath(); g.arc(714, 136, 5, 0, 6.3); g.fill(); g.fillStyle = '#6b7280'; g.beginPath(); g.arc(714, 258, 3.5, 0, 6.3); g.fill();
      const xlr = (cx, cy) => { g.fillStyle = '#c9ccd2'; g.beginPath(); g.arc(cx, cy, 30, 0, 6.3); g.fill(); g.fillStyle = '#0b0c0e'; g.beginPath(); g.arc(cx, cy, 24, 0, 6.3); g.fill(); g.fillStyle = '#6b6f76'; [[-9, -7], [9, -7], [0, 10]].forEach(q => { g.beginPath(); g.arc(cx + q[0], cy + q[1], 3.2, 0, 6.3); g.fill(); }); g.fillStyle = '#d4d8de'; g.fillRect(cx - 4, cy - 29, 8, 4); };
      for (let i = 0; i < 16; i++) xlr(79 + (i % 8) * 82.8, 174 + Math.floor(i / 8) * 124 + 0);
      for (let i = 0; i < 8; i++) xlr(772 + (i % 4) * 82.8, 174 + Math.floor(i / 4) * 124);
      g.fillStyle = '#e6e8ec'; g.font = '700 12px Helvetica,Arial,sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 16; i++) g.fillText(String(i + 1), 79 + (i % 8) * 82.8, 144 + Math.floor(i / 8) * 124 - 3 + 8); for (let i = 0; i < 8; i++) g.fillText(String(i + 1), 772 + (i % 4) * 82.8, 144 + Math.floor(i / 4) * 124 + 5);
      g.textAlign = 'left'; }, { roughness: .5, metalness: .3 });
    K.box(tex, w - .008, (h - .008) * .94, .004, 0, .004 + (h - .008) / 2, dp / 2 - .001);
    // Tragegriff oben
    [-1, 1].forEach(sx => K.box(alu, .012, .03, .014, sx * .09, h + .008, 0)); K.box(rub, .2, .014, .024, 0, h + .026, 0);
    // Lüftungsschlitze an den Seiten
    [-1, 1].forEach(sx => { for (let i = 0; i < 9; i++) K.box(dk, .002, .09, .004, sx * (w / 2 + .0005), h * .5, -dp / 2 + .03 + i * .014); });
    // Rückseite: Netzbuchse mit Sicherung
    K.box(dk, .05, .035, .008, -w * .3, h * .35, -dp / 2 - .002); K.box(K.m('#c9ced6', { metalness: .6 }), .02, .012, .006, -w * .3 + .045, h * .35, -dp / 2 - .002);
  } });
  def('sq5', { h: .198, ownH: true, build(K, w, dp, h) { // Allen & Heath SQ-5 (nach Foto): 440 × 515 × 198 mm, Rückleiste mit LED-Band, Screen mittig, Kanalzüge in 4er-Gruppen, Master rechts, Layer-Tasten links, Mix-Select rechts, Armauflage vorn
    const body = K.m('#16171a', { roughness: .55, metalness: .3 }), top = K.m('#1c1d21', { roughness: .45, metalness: .25 }), sil = K.m('#d4d8de', { metalness: .55, roughness: .3 }), dk = K.m('#07080a'), kn = K.m('#c9ced6', { metalness: .6, roughness: .3 }), kb = K.m('#3a3d44', { metalness: .5 });
    const scr = K.m('#1c4a6e', { emissive: '#2a7fb8', emissiveIntensity: .55, roughness: .2 }), grn = K.m('#2bd464', { emissive: '#2bd464', emissiveIntensity: .5 }), tl = K.m('#2e9e8a', { roughness: .5 }), wh = K.m('#eceff3'), pk = K.m('#f2b9be'), bl = K.m('#2d6cdf', { emissive: '#2d6cdf', emissiveIntensity: .25 }), lb = K.m('#9fc8f0'), rd = K.m('#e5352b'), gy = K.m('#aab0b9');
    const hb = h - .03, hf = .09, ang = Math.atan((hb - hf) / dp), ca = Math.cos(ang), sa = Math.sin(ang), yc = (hb + hf) / 2 - .01, n = 14;
    for (let i = 0; i < n; i++) { const z0 = -dp / 2 + (i + .5) * dp / n, hh = Math.max(.012, hb + (hf - hb) * (z0 + dp / 2) / dp - .02); K.box(body, w, hh, dp / n + .001, 0, hh / 2, z0); }
    const P = (u, v, up) => [(u - .5) * w, yc - (v - .5) * dp * sa + up * ca, (v - .5) * dp * ca + up * sa], put = me => { me.rotation.x = ang; return me; }; // u: 0 links … 1 rechts, v: 0 hinten … 1 vorn
    put(K.box(top, w * .985, .01, dp * .99, ...P(.5, .5, 0)));
    // Rückleiste (erhöht) mit LED-Band, Armauflage vorn
    const rail = K.box(body, w * .97, .05, .03, 0, h - .025, -dp / 2 + .015); K.box(K.m('#8b5cf6', { emissive: '#8b5cf6', emissiveIntensity: .8 }), w * .93, .004, .004, 0, h - .03, -dp / 2 + .031);
    const arm = K.box(body, w, .045, .05, 0, .0225 + .01, dp / 2 - .025); void rail; void arm;
    // Screen mit Rahmen, Prozessing-Regler links (Preamp, HPF, Gate, Comp, Pan), EQ-Regler rechts, Soft-Keys
    put(K.box(dk, w * .34, .004, dp * .19, ...P(.5, .19, .004))); put(K.box(scr, w * .3, .003, dp * .155, ...P(.5, .19, .007)));
    for (let i = 0; i < 5; i++) put(K.cyl(kn, .008, .008, .014, ...P(.2 + (i < 4 ? i * .018 : .038), .1 + (i < 4 ? i : 4.2) * .045, .01)));
    for (let i = 0; i < 4; i++) put(K.cyl(kn, .008, .008, .014, ...P(.76 - (i % 2) * .02, .1 + i * .05, .01)));
    for (let i = 0; i < 8; i++) put(K.box(i < 2 ? pk : wh, .013, .004, .009, ...P(i < 3 ? .1 : i < 6 ? .1 : .87, .12 + (i % 3) * .035 + (i >= 6 ? .02 : 0), .007)));
    for (let i = 0; i < 8; i++) put(K.box(gy, .013, .004, .009, ...P(.4 + i * .028, .31, .007))); // Screen-Tasten (Processing, Routing …)
    // Scribble-Strips und Kanalzüge: 16 Fader in vier 4er-Gruppen, darüber Mute / Sel / PAFL, Master rechts
    const cx = i => .15 + Math.floor(i / 4) * .17 + (i % 4) * .04;
    for (let i = 0; i < 16; i++) { const u = cx(i), g = Math.floor(i / 4);
      put(K.box(g === 3 ? (i % 4 < 2 ? K.m('#2d4fd1') : K.m('#c4313b')) : grn, .017, .003, .014, ...P(u, .41, .006)));
      put(K.box(i % 6 === 0 ? pk : wh, .015, .005, .01, ...P(u, .46, .007))); put(K.box(tl, .015, .005, .01, ...P(u, .5, .007))); put(K.cyl(kn, .006, .006, .006, ...P(u, .54, .008)));
      put(K.box(dk, .003, .003, dp * .24, ...P(u, .77, .006))); put(K.box(sil, .014, .014, .024, ...P(u, .72 + (i * 7 % 5) * .02, .013))); }
    put(K.box(dk, .003, .003, dp * .24, ...P(.85, .77, .006))); put(K.box(sil, .014, .014, .024, ...P(.85, .7, .013))); put(K.box(wh, .015, .005, .01, ...P(.85, .46, .007))); put(K.box(tl, .015, .005, .01, ...P(.85, .5, .007)));
    for (let r = 0; r < 12; r++) put(K.cyl(r < 4 ? bl : lb, .008, .008, .006, ...P(.915, .22 + r * .055, .008)));
    for (let r = 0; r < 6; r++) put(K.cyl(wh, .008, .008, .006, ...P(.07, .62 + r * .05, .008))); // Layer A–F
    [rd, rd, gy].forEach((m, r) => put(K.box(m, .016, .005, .01, ...P(.07, .43 + r * .045, .007))));
    [-1, 1].forEach(sd => K.box(K.m('#111'), .02, .008, .03, sd * (w / 2 - .03), .004, dp / 2 - .04)); } });

  // ───────── Soundcraft Si Compact 16 / 24 (3.399): Kanalzüge mit LCD, Vier-Segment-Meter, Gain-/Pan-Drehgebern, Select/Mute/PFL und Fader mit FaderGlow; rechts 5"-Touchscreen, Processing-Regler, Master-Fader, Meterreihe ─────────
  const siBuild = nCh => (K, w, dp, h) => {
    const body = K.m('#17181b', { roughness: .55, metalness: .3 }), top = K.m('#202226', { roughness: .45, metalness: .25 }), dk = K.m('#07080a'), kn = K.m('#2b2e34', { roughness: .45, metalness: .4 }), cap = K.m('#c9ced6', { metalness: .6, roughness: .3 });
    const scr = K.m('#143a5c', { emissive: '#2a7fb8', emissiveIntensity: .6, roughness: .2 }), lcd = K.m('#0e2a20', { emissive: '#30e08a', emissiveIntensity: .45 }), wh = K.m('#eceff3'), rd = K.m('#e5352b', { emissive: '#e5352b', emissiveIntensity: .25 }), gn = K.m('#2bd464', { emissive: '#2bd464', emissiveIntensity: .5 }), yl = K.m('#f2c230', { emissive: '#f2c230', emissiveIntensity: .4 }), bl = K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .6 });
    const hb = h - .03, hf = .085, ang = Math.atan((hb - hf) / dp), ca = Math.cos(ang), sa = Math.sin(ang), yc = (hb + hf) / 2 - .01, nn = 14;
    for (let i = 0; i < nn; i++) { const z0 = -dp / 2 + (i + .5) * dp / nn, hh = Math.max(.012, hb + (hf - hb) * (z0 + dp / 2) / dp - .02); K.box(body, w, hh, dp / nn + .001, 0, hh / 2, z0); }
    const P = (x, v, up) => [x - w / 2, yc - (v - .5) * dp * sa + up * ca, (v - .5) * dp * ca + up * sa], put = me => { me.rotation.x = ang; return me; }; // x in m von links, v: 0 hinten … 1 vorn
    put(K.box(top, w * .99, .01, dp * .99, ...P(w / 2, .5, 0)));
    K.box(body, w * .97, .045, .03, 0, h - .022, -dp / 2 + .015); K.box(K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .7 }), w * .9, .004, .004, 0, h - .03, -dp / 2 + .031); // Rückleiste mit Lichtband
    K.box(body, w, .04, .045, 0, .02 + .01, dp / 2 - .022); // Armauflage
    const mw = .22, x0 = .022, pitch = (w - mw - x0 - .01) / nCh; // Kanalzüge links, Mastersektion rechts
    for (let i = 0; i < nCh; i++) { const x = x0 + (i + .5) * pitch, grp = Math.floor(i / 8) % 2;
      put(K.box(lcd, pitch * .8, .003, .016, ...P(x, .085, .006))); // Kanal-LCD
      for (let sg = 0; sg < 4; sg++) put(K.box(sg < 2 ? gn : sg < 3 ? yl : rd, pitch * .12, .003, .006, ...P(x - pitch * .27 + sg * pitch * .18, .13, .006))); // Vier-Segment-Meter
      put(K.cyl(kn, .0085, .0085, .016, ...P(x, .205, .01))); put(K.cyl(cap, .0075, .0007, .003, ...P(x, .205, .019))); // Gain
      put(K.cyl(kn, .0075, .0075, .014, ...P(x, .285, .01))); put(K.cyl(cap, .0065, .0007, .003, ...P(x, .285, .017))); // Pan/HPF
      put(K.box(wh, pitch * .55, .005, .011, ...P(x, .365, .007))); put(K.box(rd, pitch * .55, .005, .011, ...P(x, .415, .007))); put(K.box(yl, pitch * .55, .005, .011, ...P(x, .465, .007))); // Sel, Mute, PFL
      put(K.box(grp ? bl : gn, .0035, .002, dp * .24, ...P(x, .76, .0055))); put(K.box(dk, .006, .003, dp * .2, ...P(x, .76, .006))); // FaderGlow + Schlitz
      put(K.box(cap, pitch * .45, .014, .022, ...P(x, .7 + (i * 5 % 4) * .035, .012))); put(K.box(dk, pitch * .45, .002, .004, ...P(x, .7 + (i * 5 % 4) * .035, .02))); }
    const rx = w - mw + .012; // Mastersektion
    put(K.box(K.m('#0b0c0e'), .125, .004, dp * .17, ...P(rx + .068, .13, .004))); put(K.box(scr, .115, .003, dp * .145, ...P(rx + .068, .13, .007))); // 5"-Touchscreen
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { put(K.cyl(kn, .0085, .0085, .016, ...P(rx + .015 + c * .035, .29 + r * .075, .01))); put(K.cyl(cap, .0075, .0007, .003, ...P(rx + .015 + c * .035, .29 + r * .075, .019))); } // Processing: Gain, Freq, Gain, Q …
    for (let i = 0; i < 7; i++) for (let sg = 0; sg < 8; sg++) put(K.box(sg < 5 ? gn : sg < 7 ? yl : rd, .0045, .003, .0045, ...P(rx + .01 + i * .0205, .42 - sg * .0125 + .03, .005))); // Meterreihe (7 × 8 Segmente)
    for (let i = 0; i < 6; i++) put(K.box(i % 2 ? gy2(K) : wh, .02, .005, .012, ...P(rx + .014 + i * .0295, .46, .007))); // Layer-/Funktionstasten
    [0, 1].forEach(m => { const x = rx + .045 + m * .07; put(K.box(K.m('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: .6 }), .0035, .002, dp * .24, ...P(x, .79, .0055))); put(K.box(dk, .006, .003, dp * .2, ...P(x, .79, .006))); put(K.box(cap, .024, .014, .024, ...P(x, .74 + m * .03, .012))); put(K.box(rd, .02, .005, .011, ...P(x, .55, .007))); });
    [-1, 1].forEach(sd => K.box(K.m('#111'), .02, .008, .03, sd * (w / 2 - .03), .004, dp / 2 - .04));
  };
  const gy2 = K => K.m('#aab0b9');
  def('si16', { h: .2, ownH: true, build: siBuild(16) }); def('si24', { h: .2, ownH: true, build: siBuild(24) });

  // ───────── Kamerastative mit angepassten Halterungen (iPhone, Systemkamera, Cine, Schulterkamera) ─────────
  // Front (Objektiv) = −z. Dreibein mit zweiteiligen Beinen, Spinne, Mittelspreizer, Fluidkopf mit Schwenkgriff und Schnellwechselplatte.
  const tripodBuild = (K, w, dp, h, head, oo) => {
    const alu = K.m('#2a2d33', { metalness: .55, roughness: .4 }), blk = K.m('#15171b', { roughness: .55 }), sil = K.m('#aeb3bb', { metalness: .7, roughness: .35 }), rub = K.m('#0c0d0f', { roughness: .9 }), red = K.m('#c0392b', { roughness: .5 });
    const camH = { phone: .2, mirror: .26, cine: .34, eng: .3 }[head], yH = h - camH - .12, Rr = Math.min(w, dp) * .46, V3 = (x, y, z) => [x, y, z];
    const feet = [], mids = [];
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * 2.0944, cx = Math.cos(a), sz = Math.sin(a), top = V3(cx * .05, yH - .03, sz * .05), foot = V3(cx * Rr, .03, sz * Rr), mid = V3(top[0] + (foot[0] - top[0]) * .5, yH * .5, top[2] + (foot[2] - top[2]) * .5), lo = V3(top[0] + (foot[0] - top[0]) * .78, yH * .22, top[2] + (foot[2] - top[2]) * .78);
      K.tube(alu, [top, mid], .017); K.tube(sil, [mid, foot], .0125); K.ball(blk, .021, ...mid); K.ball(rub, .02, foot[0], .02, foot[2]);
      K.box(blk, .035, .045, .035, cx * .05, yH - .03, sz * .05);
      const sp = V3(top[0] + (foot[0] - top[0]) * .6, yH * .38, top[2] + (foot[2] - top[2]) * .6); mids.push(sp); feet.push(foot);
    }
    for (let i = 0; i < 3; i++) K.tube(blk, [mids[i], mids[(i + 1) % 3]], .0045); // Mittelspreizer
    K.cyl(alu, .052, .062, .06, 0, yH - .03, 0); K.cyl(blk, .026, .026, .08, 0, yH + .03, 0); // Spinne, Mittelsäule
    K.cyl(alu, .042, .034, .045, 0, yH + .085, 0); K.cyl(blk, .046, .046, .05, 0, yH + .13, 0); // Kopfschale, Fluidkopf
    K.tube(blk, [V3(.04, yH + .13, .02), V3(.09, yH + .1, .16), V3(.1, yH + .03, .26)], .0065); K.cyl(rub, .014, .014, .11, .1, yH + .03, .3, 'z'); // Schwenkgriff nach hinten
    K.box(red, .05, .012, .012, -.05, yH + .13, .0); // Fluid-Markierung
    const yP = yH + .165, root = K.root, n0 = root ? root.children.length : 0; K.box(alu, .075, .012, .13, 0, yP, 0); K.box(blk, .05, .006, .11, 0, yP + .009, 0); // Schnellwechselplatte
    const lens = K.m('#0b1220', { metalness: .9, roughness: .08 }), scr = K.m('#0d1b2e', { emissive: '#1d4ed8', emissiveIntensity: .4, roughness: .15 });
    if (head === 'phone') { // iPhone im Federklemm-Halter (Hochformat) mit Kugelgelenk
      const y0 = yP + .012; K.ball(blk, .02, 0, y0 + .018, 0); K.cyl(blk, .008, .008, .04, 0, y0 + .035, 0);
      const cy = y0 + .115, pw = .0715, ph = .147, pd = .0078; K.box(blk, .085, .012, .03, 0, y0 + .06, 0);
      K.box(blk, .014, .06, .022, -(pw / 2 + .005), cy + .02, 0); K.box(blk, .014, .06, .022, pw / 2 + .005, cy + .02, 0); K.box(blk, pw + .02, .012, .022, 0, cy - ph / 2 - .004, 0); // Backen + Auflage
      K.box(sil, .006, .008, .03, 0, cy + ph / 2 + .018, 0); // Federbügel oben
      K.edges(K.box(K.m('#6b7078', { metalness: .7, roughness: .3 }), pw, ph, pd, 0, cy, 0), 0x111111); K.box(scr, pw * .95, ph * .96, .001, 0, cy, pd / 2 + .0006);
      K.box(K.m('#3a3d44', { metalness: .6, roughness: .3 }), .036, .036, .004, -pw * .17, cy + ph * .3, -pd / 2 - .002); [[-.008, .008], [.008, .008], [0, -.007]].forEach(([dx, dy]) => K.cyl(lens, .0065, .0065, .003, -pw * .17 + dx, cy + ph * .3 + dy, -pd / 2 - .0045, 'z')); // Kameramodul
      K.cyl(blk, .0045, .0045, .02, pw * .18, cy + ph / 2 + .026, 0); // Kaltschuh-Mikrofon
    } else if (head === 'mirror') { // Systemkamera: Arca-Platte, Gehäuse mit Prisma, Griff, Objektiv mit Streulichtblende, Rückdisplay
      const y0 = yP + .012; K.box(alu, .05, .014, .11, 0, y0 + .007, 0); const cy = y0 + .014 + .05; K.edges(K.box(K.m('#1d1f24', { roughness: .5 }), .138, .098, .07, 0, cy, .0), 0x0a0a0a);
      K.box(K.m('#1d1f24'), .052, .03, .05, 0, cy + .064, .006); K.box(K.m('#2a2d33', { roughness: .8 }), .034, .1, .05, .07, cy, -.004); // Prisma, Griff
      K.box(sil, .03, .004, .02, -.03, cy + .051, 0); K.cyl(K.m('#3a3d44'), .011, .011, .008, -.045, cy + .052, .005); K.cyl(K.m('#3a3d44'), .008, .008, .006, .05, cy + .052, .005); // Moduswahl, Auslöser
      K.cyl(blk, .038, .038, .02, 0, cy, -.045, 'z'); K.cyl(K.m('#26282e', { roughness: .6 }), .036, .033, .09, 0, cy, -.1, 'z'); K.cyl(rub, .036, .036, .035, 0, cy, -.09, 'z'); K.cyl(blk, .046, .038, .03, 0, cy, -.16, 'z'); K.cyl(lens, .031, .031, .004, 0, cy, -.172, 'z');
      K.box(scr, .085, .055, .002, -.01, cy, .036); K.box(blk, .02, .015, .02, 0, cy + .047, .035); // Display, Sucher
    } else if (head === 'cine') { // Cine-Kamera auf Rig: Basisplatte, 15-mm-Stangen, Follow-Focus, Mattebox mit Flags, Monitor, Akkuplatte
      const y0 = yP + .012; K.box(blk, .1, .02, .24, 0, y0 + .01, -.02); [-1, 1].forEach(sd => K.cyl(sil, .0075, .0075, .34, sd * .032, y0 + .046, -.1, 'z'));
      const cy = y0 + .02 + .08; K.edges(K.box(K.m('#1d1f24', { roughness: .5 }), .12, .16, .15, 0, cy, .07), 0x0a0a0a); K.box(K.m('#2a2d33'), .1, .02, .12, 0, cy + .09, .07);
      K.cyl(K.m('#26282e', { roughness: .6 }), .056, .056, .05, 0, cy, -.045, 'z'); K.cyl(K.m('#26282e'), .052, .048, .17, 0, cy, -.16, 'z'); for (let i = 0; i < 6; i++) K.cyl(rub, .054, .054, .006, 0, cy, -.1 - i * .02, 'z'); K.cyl(lens, .044, .044, .004, 0, cy, -.246, 'z');
      K.box(blk, .2, .17, .05, 0, cy, -.29); K.box(K.m('#050608'), .15, .12, .004, 0, cy, -.318); K.box(blk, .2, .004, .13, 0, cy + .09, -.33); [-1, 1].forEach(sd => K.box(blk, .004, .17, .06, sd * .1, cy, -.35)); // Mattebox + Flags
      K.cyl(blk, .026, .026, .02, -.07, cy - .01, -.15, 'x'); K.box(blk, .02, .02, .03, -.057, cy - .01, -.15); // Follow-Focus
      K.box(blk, .03, .005, .1, .0, cy + .1, .07); K.box(blk, .008, .05, .008, .05, cy + .125, .1); K.box(blk, .16, .09, .01, .05, cy + .17, .1); K.box(scr, .15, .08, .002, .05, cy + .17, .1 + .0055); // Handgriff, Monitor
      K.box(K.m('#2a2d33'), .09, .1, .04, 0, cy, .165); K.box(red, .02, .008, .002, 0, cy + .03, .186); // Akkuplatte
    } else { // Schulterkamera (Camcorder/ENG): Gehäuse längs, Objektiv mit Blende, Sucher, Tragegriff, Mikro, Akku
      const y0 = yP + .012; K.box(blk, .06, .014, .22, 0, y0 + .007, 0); const cy = y0 + .014 + .075; K.edges(K.box(K.m('#1d1f24', { roughness: .5 }), .13, .14, .3, 0, cy, .0), 0x0a0a0a);
      K.cyl(K.m('#26282e'), .052, .05, .12, 0, cy + .005, -.21, 'z'); K.cyl(blk, .062, .052, .08, 0, cy + .005, -.3, 'z'); K.cyl(lens, .045, .045, .004, 0, cy + .005, -.342, 'z'); K.cyl(rub, .054, .054, .02, 0, cy + .005, -.18, 'z');
      K.box(blk, .02, .02, .2, 0, cy + .095, -.03); K.box(blk, .02, .04, .02, 0, cy + .075, -.12); K.box(blk, .02, .04, .02, 0, cy + .075, .06); // Tragegriff
      K.cyl(blk, .011, .011, .17, 0, cy + .116, -.2, 'z'); K.cyl(K.m('#3a3d44'), .013, .013, .04, 0, cy + .116, -.3, 'z'); // Richtmikrofon
      K.box(blk, .055, .05, .12, -.09, cy + .04, .06); K.box(scr, .04, .035, .002, -.09, cy + .04, .12); // Sucher
      K.box(blk, .018, .1, .09, .078, cy, -.02); K.box(scr, .001, .08, .07, .0875, cy, -.02); K.box(K.m('#2a2d33'), .07, .1, .05, 0, cy - .01, .175); K.box(red, .02, .008, .002, 0, cy + .02, .2); // LCD, Akku
    }
    if (root) { const hd = new root.constructor(); hd.position.set(0, yP, 0); hd.rotation.order = 'YXZ'; hd.rotation.x = (+(oo && oo.tilt) || 0) * Math.PI / 180; hd.userData.camHead = 1; // Stativkopf: Kamera samt Halterung neigt für sich (Neigen), Schwenken dreht das ganze Stativ
      [...root.children].slice(n0).forEach(c => { c.position.y -= yP; hd.add(c); }); root.add(hd); }
  };
  // Das gewählte Sensorformat der Kamera (o.cf) bestimmt weiter das Modell: iPhone → Klemmhalter, Super 35 → Cine-Rig, Vollformat/APS-C → Systemkamera; ohne Auswahl der Typ des Bibliothekseintrags
  const camHead = (o, dflt) => (o && o.cf === 'iph' ? 'phone' : o && o.cf === 's35' ? 'cine' : o && o.cf ? 'mirror' : dflt);
  def('tripodCam cam', { h: 1.6, ownH: true, build(K, w, dp, h, o) { tripodBuild(K, w, dp, h, camHead(o, 'eng'), o); } });
  def('phoneCam', { h: .15, ownH: true, build(K, w, dp, h) { // Smartphone als Kamera ohne Stativ: aufrecht, Display nach hinten (+z), Kameras nach vorn (−z)
    const fr = K.m('#2b2f36', { metalness: .65, roughness: .3 }), bk = K.m('#1b1e24', { roughness: .35, metalness: .3 }), glass = K.m('#0a0c10', { roughness: .08, metalness: .6 }), lens = K.m('#0b1220', { metalness: .9, roughness: .08 }), tw = .072, th = Math.min(h, .15), td = .0085, y = th / 2;
    K.edges(K.box(fr, tw, th, td, 0, y, 0), 0x0a0a0a); K.box(bk, tw - .004, th - .004, .001, 0, y, -td / 2 - .0005); K.box(glass, tw - .006, th - .008, .001, 0, y, td / 2 + .0005); // Rahmen, Rückseite, Display
    K.box(K.m('#2a2d33', { metalness: .5, roughness: .4 }), .036, .036, .004, -tw * .2, th - .03, -td / 2 - .002); [[0, 0], [0, 1], [1, 0]].forEach(([cx, cy]) => { K.cyl(K.m('#101216', { metalness: .6 }), .0085, .0085, .004, -tw * .2 - .009 + cx * .018, th - .039 + cy * .018, -td / 2 - .005, 'z'); K.cyl(lens, .0055, .0055, .001, -tw * .2 - .009 + cx * .018, th - .039 + cy * .018, -td / 2 - .0075, 'z'); }); // Kameramodul mit drei Linsen
    K.cyl(K.m('#6b7280'), .004, .004, .0008, tw * .2, th - .02, -td / 2 - .0012, 'z'); K.box(K.m('#8a919c', { metalness: .6 }), .0025, .02, .0012, tw / 2 + .0008, th * .7, 0); // Blitz, Seitentaste
  } });
  def('micDesk', { h: .3, ownH: true, build(K, w, dp, h) { // Tischstativ: schwerer Rundfuß mit Gummiring, Rohr, Mikrofonhalter, Mikrofon mit Windschutz, Kabel
    const bk = K.m('#14161a', { metalness: .5, roughness: .4 }), ch = K.m('#b9bec6', { metalness: .35, roughness: .4 }), r = Math.min(w, dp) * .44;
    K.lathe(bk, [[0, 0], [r, 0], [r, .006], [r * .96, .016], [r * .6, .024], [r * .2, .03], [0, .03]], 0, 0, 0, 36); K.torus(K.m('#08090a', { roughness: .95 }), r, .004, 0, .005, 0, 'y');
    K.cyl(ch, .011, .011, .05, 0, .055, 0); K.cyl(bk, .016, .016, .02, 0, .035, 0); K.cyl(ch, .007, .007, .18, 0, .17, 0); K.cyl(ch, .012, .012, .012, 0, .25, 0);
    const g = K.group(0, .26, 0, 0); g.g.rotation.x = -.5; const k = g.k; // Mikrofon, leicht nach vorn geneigt
    k.cyl(bk, .012, .012, .04, 0, .01, 0); k.box(bk, .03, .014, .03, 0, .035, 0);
    k.cyl(K.m('#2a2d33', { metalness: .7, roughness: .35 }), .0175, .0155, .09, 0, .1, 0); k.cyl(ch, .0175, .0175, .004, 0, .066, 0);
    k.ball(K.m('#1d1f24', { roughness: .95 }), .0235, 0, .17, 0).scale.y = 1.15; k.torus(ch, .019, .002, 0, .15, 0, 'y');
    K.tube(K.m('#08090a', { roughness: .9 }), [[0, .05, r * .6], [0, .03, r * .9], [0, .006, r * 1.4]], .0035); } });
  def('tripodPhone', { h: 1.45, ownH: true, build(K, w, dp, h, o) { tripodBuild(K, w, dp, h, camHead(o, 'phone'), o); } });
  def('tripodMirror', { h: 1.5, ownH: true, build(K, w, dp, h, o) { tripodBuild(K, w, dp, h, camHead(o, 'mirror'), o); } });
  def('tripodCine', { h: 1.7, ownH: true, build(K, w, dp, h, o) { tripodBuild(K, w, dp, h, camHead(o, 'cine'), o); } });

  // ───────── Monitore auf Wagen / Rollgestell, Intel NUC ─────────
  const caster = (K, x, z, y0) => { const f = K.m('#1b1d22', { roughness: .5 }), tr = K.m('#0c0d0f', { roughness: .9 }), sil = K.m('#aeb3bb', { metalness: .7, roughness: .35 }); K.cyl(sil, .016, .016, .012, x, y0 + .098, z); K.box(f, .05, .05, .014, x, y0 + .07, z - .014); K.box(f, .05, .05, .014, x, y0 + .07, z + .014); K.cyl(tr, .05, .05, .028, x, y0 + .05, z, 'x'); K.cyl(sil, .016, .016, .034, x, y0 + .05, z, 'x'); };
  // 42"-Confidence-Monitor, bodennah: flacher Rollrahmen, Bildschirm 45° nach hinten geneigt (Bild zeigt nach +z), Unterkante knapp über dem Boden
  def('monitor42Cart', { h: .58, ownH: true, build(K, w, dp, h) {
    const fr = K.m('#2b3038', { metalness: .6, roughness: .4 }), blk = K.m('#15171b', { roughness: .5 }), sil = K.m('#aeb3bb', { metalness: .7, roughness: .35 }), bz = K.m('#0d0e11', { roughness: .4 });
    const xs = w / 2 - .09, W = .93, H = .523, zc = -.02, yc = .33;
    [-1, 1].forEach(sd => { K.box(fr, .04, .04, dp - .1, sd * xs, .1, 0); caster(K, sd * xs, -dp / 2 + .07, 0); caster(K, sd * xs, dp / 2 - .07, 0); });
    K.box(fr, w - .14, .04, .04, 0, .1, -dp / 2 + .07); K.box(fr, w - .14, .04, .04, 0, .1, dp / 2 - .07); K.box(fr, w - .14, .03, .04, 0, .1, 0);
    [-1, 1].forEach(sd => { const x = sd * .3; K.box(fr, .04, .3, .04, x, .27, zc - .17); K.box(sil, .05, .035, .07, x, .14, zc + .17); K.box(blk, .05, .02, .05, x, .12, zc + .17); }); // hintere Stützen, vordere Auflage
    const pv = K.group(0, yc, zc, 0), k = pv.k; pv.g.rotation.x = -Math.PI / 4;
    k.edges(k.box(bz, W, H, .04, 0, 0, .02), 0x000000); k.box(k.screen(), W - .03, H - .03, .004, 0, 0, .0425); k.box(blk, .3, .2, .03, 0, 0, -.015); k.box(sil, .04, .3, .02, -.3, -.02, -.03); k.box(sil, .04, .3, .02, .3, -.02, -.03); // Rückseite mit VESA-Schienen
    k.cyl(k.m('#3a3d44'), .005, .005, .003, 0, -H / 2 + .006, .042, 'z'); } });
  // 55"-TV auf Rollgestell, Bildmitte auf Augenhöhe (ca. 1,55 m); Mast hinten (−z), Bild nach +z
  def('tv55Roll', { h: 1.95, ownH: true, build(K, w, dp, h) {
    const fr = K.m('#2b3038', { metalness: .6, roughness: .4 }), blk = K.m('#15171b', { roughness: .5 }), sil = K.m('#aeb3bb', { metalness: .7, roughness: .35 }), bz = K.m('#0d0e11', { roughness: .4 });
    const xs = w / 2 - .12, zb = -dp / 2 + .14, W = 1.215, H = .685, cy = 1.55;
    [-1, 1].forEach(sd => { K.box(fr, .06, .06, dp - .06, sd * xs, .14, 0); caster(K, sd * xs, -dp / 2 + .07, .0); caster(K, sd * xs, dp / 2 - .07, .0); K.box(fr, .07, 1.75, .045, sd * .32, .15 + .875, zb); K.box(blk, .08, .05, .08, sd * .32, .17, zb); });
    K.box(fr, w - .2, .06, .06, 0, .14, zb); K.box(fr, w - .2, .06, .06, 0, .14, dp / 2 - .07); [-1, 1].forEach(sd => K.box(fr, .05, .05, .2, sd * xs * .6, .14, dp / 2 - .17));
    K.edges(K.box(blk, .85, .02, .45, 0, .62, zb + .22), 0x0a0a0a); K.box(K.m('#23262c'), .42, .08, .28, -.15, .67, zb + .22); // Ablage mit Gerät
    [cy - .2, cy + .2].forEach(y => { K.box(sil, .74, .04, .02, 0, y, zb + .033); [-.3, .3].forEach(x => K.box(sil, .05, .08, .06, x, y, zb + .06)); }); // VESA-Schienen
    K.edges(K.box(bz, W, H, .05, 0, cy, zb + .12), 0x000000); K.box(K.screen(), W - .025, H - .025, .004, 0, cy, zb + .12 + .027); K.box(K.m('#050608'), .12, .014, .004, 0, cy - H / 2 + .006, zb + .12 + .028); } });
  def('nuc', { h: .037, build(K, w, dp, h) { // Intel NUC (117 × 112 × 37 mm): schwarzes Gehäuse, glänzende Deckplatte, Powertaste mit LED vorn, Anschlüsse vorn und hinten
    const b = K.m('#1c1e23', { roughness: .45, metalness: .25 }), tp = K.m('#0e0f12', { roughness: .18, metalness: .6 }), sl = K.m('#050506'), sil = K.m('#9aa1ab', { metalness: .7, roughness: .35 });
    K.edges(K.box(b, w, h, dp, 0, h / 2, 0), 0x000000); K.box(tp, w * .92, .0012, dp * .92, 0, h + .0006, 0); for (let i = 0; i < 6; i++) K.box(sl, w * .5, .0006, .002, 0, h + .0014, -dp * .14 + i * .008);
    K.cyl(K.m('#1d4ed8', { emissive: '#3b82f6', emissiveIntensity: 1.1 }), .0085, .0085, .002, -w * .33, h * .5, -dp / 2 - .0006, 'z'); K.cyl(sil, .0055, .0055, .003, -w * .33, h * .5, -dp / 2 - .0012, 'z');
    [.01, .033].forEach(x => K.box(sl, .013, .0055, .003, x, h * .6, -dp / 2 - .0006)); K.cyl(sl, .0028, .0028, .003, .05, h * .45, -dp / 2 - .0006, 'z'); // USB-A ×2, 3,5 mm
    [-.04, -.02, .0].forEach(x => K.box(sl, .015, .0065, .003, x, h * .5, dp / 2 + .0006)); K.box(sl, .016, .013, .003, .028, h * .5, dp / 2 + .0006); K.cyl(sl, .0035, .0035, .003, .048, h * .5, dp / 2 + .0006, 'z'); // HDMI ×2, DP, LAN, DC
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.cyl(K.m('#0c0d0f', { roughness: .9 }), .006, .006, .002, a * (w / 2 - .012), .001, c * (dp / 2 - .012))); } });

  // ───────── Bildschirme 24" bis 42": dünnes Panel mit schmalem Rahmen, Rückgehäuse, Hals mit Kabelführung, Fuß; Anschlussfeld hinten (−z), Bild nach +z ─────────
  const monY0 = w => .1 + (w > .85 ? .1 : 0), monH = w => w * .57;
  // Anschlusspunkte im Objektsystem (x, y über Standfläche, z), k: pow = Kaltgeräte, hdmi, dp, usbc; Stecker zeigen nach hinten (−z)
  const monPorts = (o) => { const w = o.w, y = monY0(w) + .06, z = -.026, P = (k, x) => ({ k, x, y, z }); return o.lib === 'monitor42Cart' ? [{ k: 'pow', x: .08, y: .29, z: -.05 }, { k: 'hdmi', x: -.08, y: .29, z: -.05 }, { k: 'hdmi', x: -.03, y: .29, z: -.05 }, { k: 'dp', x: .03, y: .29, z: -.05 }] : o.lib === 'tv55Roll' ? [{ k: 'pow', x: .26, y: 1.34, z: -.2 }, { k: 'hdmi', x: -.14, y: 1.34, z: -.2 }, { k: 'hdmi', x: -.06, y: 1.34, z: -.2 }, { k: 'dp', x: .06, y: 1.34, z: -.2 }] : [P('hdmi', -.075), P('hdmi', -.04), P('dp', -.002), P('usbc', .03), P('pow', .095)]; };
  M._monPorts = monPorts;
  def('monitor24 monitor27 monitor32 monitor42', { h: o => monY0(o.w) + monH(o.w), build(K, w, dp, h, o) {
    const H = monH(w), y0 = monY0(w), cy = y0 + H / 2, bz = K.m('#0d0e11', { roughness: .4 }), bd = K.m('#1a1c21', { roughness: .55, metalness: .2 }), sil = K.m('#aeb3bb', { metalness: .7, roughness: .35 }), dk = K.m('#050506'), rb = K.m('#0c0d0f', { roughness: .9 });
    K.edges(K.box(bz, w, H, .014, 0, cy, .003), 0x000000); K.box(K.screen(), w - .018, H - .02, .002, 0, cy + .002, .0105); // Frontplatte, Bild
    K.box(bd, w * .86, H * .86, .01, 0, cy, -.007); K.edges(K.box(bd, w * .6, H * .78, .016, 0, cy - H * .02, -.018), 0x000000); // Rückgehäuse in zwei Stufen
    K.box(sil, .03, .004, .003, 0, y0 + .008, .0105); K.box(K.m('#16a34a', { emissive: '#22c55e', emissiveIntensity: .9 }), .003, .002, .002, w * .42, y0 + .004, .0115); // Logo, Betriebs-LED
    K.box(dk, .012, .003, .01, w * .46, y0 + .003, -.01); // Joystick unten
    // Hals mit Kabelführung und Fuß
    K.box(sil, .07, y0 + .05, .016, 0, (y0 + .05) / 2 + .01, -.04); K.box(bd, .04, y0 * .8, .006, 0, y0 * .5 + .02, -.052); K.box(sil, .052, .03, .03, 0, y0 + .035, -.028); // Hals, Kabelkanal, Gelenk
    if (w > .85) { [-1, 1].forEach(sd => { const b = K.box(sil, .05, .014, .3, sd * w * .3, .007, .0); K.box(rb, .04, .004, .04, sd * w * .3, .002, .12); K.box(rb, .04, .004, .04, sd * w * .3, .002, -.12); b.rotation.y = sd * .3; K.box(sil, w * .6, .014, .05, 0, .007, -.1); }); }
    else { K.cyl(sil, Math.min(.12, w * .24), Math.min(.12, w * .24), .012, 0, .006, -.03); K.cyl(rb, Math.min(.1, w * .2), Math.min(.1, w * .2), .004, 0, .002, -.03); }
    // Anschlussfeld mit Buchsen und Rahmen
    K.box(dk, .27, .05, .003, 0, y0 + .06, -.0265); monPorts(o).forEach(pt => { const dims = pt.k === 'pow' ? [.026, .018] : pt.k === 'usbc' ? [.011, .005] : [.018, .008]; K.box(sil, dims[0] + .003, dims[1] + .003, .002, pt.x, pt.y, -.0275); K.box(dk, dims[0], dims[1], .003, pt.x, pt.y, -.028); }); } });

  // ───────── Instrumente, detailliert (3.395): Schlagzeug, Verstärker, Keyboards, Klavier, Flügel, Congas. Front = −z ─────────
  const chromeM = K => K.m('#cfd4dc', { metalness: .95, roughness: .16 });
  const rubberM = K => K.m('#0c0d0f', { roughness: .92 });
  const tripodBase = (K, x, z, y0, spread, mat, hgt) => { const rb = rubberM(K); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, fx = x + Math.cos(a) * spread, fz = z + Math.sin(a) * spread; K.tube(mat, [[x, y0 + (hgt || .1), z], [fx, y0 + .014, fz]], .008); K.ball(rb, .014, fx, y0 + .012, fz); } };
  const cymbal = (K, x, y, z, r, tiltX, tiltZ) => { const gm = K.m('#d6a93a', { metalness: .95, roughness: .22, side: 'double' }), g = K.group(x, y, z, 0); g.g.rotation.x = tiltX || 0; g.g.rotation.z = tiltZ || 0;
    g.k.lathe(gm, [[0, .034], [.02, .034], [.045, .02], [.052, .004], [r * .55, -.002], [r * .8, -.012], [r, -.018]], 0, 0, 0, 36); g.k.cyl(chromeM(K), .006, .006, .05, 0, .02, 0); g.k.torus(K.m('#8a6a1c', { metalness: .9, roughness: .3 }), r * .62, .0016, 0, -.006, 0, 'y'); g.k.torus(K.m('#8a6a1c', { metalness: .9, roughness: .3 }), r * .86, .0016, 0, -.013, 0, 'y'); return g; };
  // Trommelkörper stehend (Achse y): Kessel mit Wrap, Spannreifen, Fell, Spannböckchen
  const drumUp = (k, r, len, wrap, o) => { o = o || {}; const ch = chromeM(k), hd = k.m(o.head || '#f1efe8', { roughness: .55 }), n = o.lugs || 8;
    k.cyl(k.m(wrap, { roughness: .22, metalness: .2 }), r, r, len, 0, 0, 0); k.cyl(k.m('#caa66a', { roughness: .6 }), r * .97, r * .97, len + .004, 0, 0, 0);
    [-1, 1].forEach(sd => { k.torus(ch, r + .004, .0065, 0, sd * len / 2, 0, 'y'); k.torus(ch, r + .004, .0035, 0, sd * (len / 2 - .012), 0, 'y'); });
    k.cyl(hd, r, r, .004, 0, len / 2 + .002, 0); k.cyl(o.reso || k.m('#e8e6de', { roughness: .6 }), r, r, .004, 0, -len / 2 - .002, 0);
    k.torus(k.m('#bdbab0', { roughness: .8 }), r * .5, .0015, 0, len / 2 + .005, 0, 'y');
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; [-1, 1].forEach(sd => k.box(ch, .014, len * .3, .014, Math.cos(a) * (r + .012), sd * len * .3, Math.sin(a) * (r + .012)).rotation.y = -a); } };
  def('drums', { h: 1.7, ownH: true, build(K, w, dp) {
    const rs = K.m('#1f2329', { roughness: .85 }), rm = K.m('#3a3f48', { roughness: .9 }), ch = chromeM(K), rb = rubberM(K), y = .4, red = '#a3241a';
    K.edges(K.box(rs, w, y, dp, 0, y / 2, 0), 0x0b0c0e); K.box(rm, w - .02, .012, dp - .02, 0, y + .006, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.box(K.m('#0e0f12'), .08, .06, .08, a * (w / 2 - .05), .03, c * (dp / 2 - .05)));
    K.cyl(K.m('#2b1d1a', { roughness: 1 }), Math.min(.95, w * .4), Math.min(.95, w * .4), .008, 0, y + .016, .12); // Teppich
    const Y = y + .02;
    // Bassdrum 22" (Front = −z): Resonanzfell mit Port und Logoring, Beine, Pedal
    { const g = K.group(0, Y + .29, -.3, 0); g.g.rotation.x = Math.PI / 2; drumUp(g.k, .29, .46, red, { lugs: 10, reso: g.k.m('#17181b', { roughness: .5 }) }); g.k.torus(ch, .075, .006, 0, -.236, 0, 'y'); g.k.cyl(K.m('#050506'), .07, .07, .006, 0, -.238, 0); g.k.torus(K.m('#e8e6de'), .2, .008, 0, -.238, 0, 'y');
      [-1, 1].forEach(sd => { K.tube(ch, [[sd * .27, Y + .43, -.36], [sd * .32, Y + .12, -.56]], .008); K.ball(rb, .018, sd * .32, Y + .012, -.57); }); }
    K.box(K.m('#2a2d33', { metalness: .6, roughness: .4 }), .1, .012, .24, 0, Y + .007, .16); const ft = K.box(ch, .08, .008, .2, 0, Y + .05, .17); ft.rotation.x = -.35; K.tube(ch, [[0, Y + .14, .05], [0, Y + .3, -.12]], .006); K.ball(K.m('#e8e6de'), .026, 0, Y + .3, -.12 - .0); K.tube(ch, [[0, Y + .1, .12], [0, Y + .14, .05]], .006);
    // Rack-Toms 12" und 13" auf Halter an der Bassdrum
    K.cyl(ch, .013, .013, .34, 0, Y + .6, -.33); K.box(ch, .5, .02, .02, 0, Y + .76, -.36);
    [[-.18, .15, .2], [.18, .165, .22]].forEach(([x, r, l]) => { const g = K.group(x, Y + .86, -.38, 0); g.g.rotation.x = -.38; drumUp(g.k, r, l, red, { lugs: 6 }); K.cyl(ch, .01, .01, .12, x, Y + .8, -.36); });
    // Standtom 16" auf drei Beinen
    { const g = K.group(.66, Y + .48, -.1, 0); drumUp(g.k, .205, .4, red, { lugs: 8 }); [0, 1, 2].forEach(i => { const a = i * 2.094 + .3, lx = .66 + Math.cos(a) * .2, lz = -.1 + Math.sin(a) * .2; K.tube(ch, [[lx, Y + .6, lz], [lx, Y + .03, lz]], .01); K.ball(rb, .02, lx, Y + .02, lz); K.box(ch, .03, .05, .03, lx, Y + .6, lz); }); }
    // Snare 14 × 5,5" auf Korbständer mit Abhebung
    { const g = K.group(-.3, Y + .64, .02, 0); g.g.rotation.x = .05; drumUp(g.k, .178, .14, '#cfd4dc', { lugs: 10, reso: g.k.m('#dedcd2') }); g.k.box(K.m('#2a2d33', { metalness: .7 }), .05, .05, .03, .19, -.07, 0);
      K.tube(ch, [[-.3, Y + .1, .02], [-.3, Y + .56, .02]], .012); tripodBase(K, -.3, .02, Y, .3, ch, .12); [0, 1, 2].forEach(i => { const a = i * 2.094 + 1.2; K.tube(ch, [[-.3, Y + .56, .02], [-.3 + Math.cos(a) * .15, Y + .575, .02 + Math.sin(a) * .15]], .007); }); }
    // Hi-Hat mit Pedal
    K.tube(ch, [[-.62, Y + .06, .1], [-.62, Y + .93, .1]], .01); tripodBase(K, -.62, .1, Y, .27, ch, .1); cymbal(K, -.62, Y + .96, .1, .18, 0, 0); cymbal(K, -.62, Y + .93, .1, .18, 0, 0).g.rotation.x = Math.PI;
    K.box(K.m('#2a2d33', { metalness: .6, roughness: .4 }), .09, .012, .26, -.55, Y + .006, .36); K.tube(ch, [[-.55, Y + .03, .3], [-.62, Y + .1, .12]], .006);
    // Crash links, Crash rechts, Ride mit Galgenständern
    [[-.95, -.5, -.82, 1.28, -.7, .16, .1], [.55, -.88, .46, 1.3, -.98, .18, -.08], [1.0, -.2, .9, 1.2, -.38, .21, -.1]].forEach(([sx, sz, cx, cy, cz, r, tz]) => { K.tube(ch, [[sx, Y + .02, sz], [sx, Y + cy - .2, sz]], .012); tripodBase(K, sx, sz, Y, .36, ch, .12); K.tube(ch, [[sx, Y + cy - .2, sz], [cx, Y + cy - .02, cz]], .01); K.ball(rb, .018, sx, Y + cy - .2, sz); cymbal(K, cx, Y + cy, cz, r, .12, tz); });
    // Hocker
    K.cyl(K.m('#14161a', { roughness: .8 }), .17, .17, .07, 0, Y + .52, .8); K.torus(K.m('#14161a'), .17, .02, 0, Y + .52, .8, 'y'); K.tube(ch, [[0, Y + .14, .8], [0, Y + .5, .8]], .02); tripodBase(K, 0, .8, Y, .28, ch, .18);
  } });

  // Verstärker-Bausteine
  const clothMat = (K, a, b) => K.tex(128, 128, (g, W, H) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.strokeStyle = b; g.lineWidth = 1; for (let i = 0; i < W; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); } }, { roughness: .95, metalness: 0 });
  const perfMat = K => K.tex(256, 256, (g, W, H) => { g.fillStyle = '#1b1d21'; g.fillRect(0, 0, W, H); g.fillStyle = '#5b6068'; for (let y = 4; y < H; y += 8) for (let x = ((y / 8) % 2) * 4 + 2; x < W; x += 8) { g.beginPath(); g.arc(x, y, 1.6, 0, 6.3); g.fill(); } }, { roughness: .6, metalness: .55 });
  const knob = (K, x, y, z, r, mat) => { K.cyl(mat, r, r * .92, .02, x, y + .01, z); K.cyl(K.m('#e8e6de'), .0015, .0015, .004, x, y + .022, z); K.box(K.m('#e8e6de'), .002, .0012, r * .8, x, y + .0205, z - r * .4); };
  def('guitar', { h: .55, ownH: true, build(K, w, dp, h) { // Röhren-Combo: Tolex, Gewebe-Frontbespannung mit Biesen, Lederhenkel, Bedienleiste mit Potis, Gummifüße
    const tol = K.m('#16171a', { roughness: .96 }), cloth = clothMat(K, '#b79b58', '#8e7640'), ch = chromeM(K), pipe = K.m('#ddd6c2', { roughness: .6 }), y0 = .02, hh = h - y0;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.cyl(rubberM(K), .02, .024, .025, a * (w / 2 - .05), .0125, c * (dp / 2 - .05)));
    K.edges(K.box(tol, w, hh, dp, 0, y0 + hh / 2, 0), 0x050506); const gw = w * .9, gh = hh * .74, gy = y0 + hh * .43, gz = -dp / 2 - .003;
    K.box(cloth, gw, gh, .006, 0, gy, gz); [[0, gh / 2 + .004, gw + .01, .008], [0, -gh / 2 - .004, gw + .01, .008]].forEach(([x, yy, ww, t]) => K.box(pipe, ww, t, .008, x, gy + yy, gz - .001)); [-1, 1].forEach(sd => K.box(pipe, .008, gh + .016, .008, sd * (gw / 2 + .004), gy, gz - .001));
    const n = w > .62 ? 2 : 1; for (let i = 0; i < n; i++) { const sx = n === 2 ? (i ? .5 : -.5) * w * .42 : 0; K.torus(K.m('#10100f', { roughness: .9 }), Math.min(gh * .42, w * .21), .004, sx, gy, gz - .004, 'z'); }
    K.box(K.m('#c8a85b', { metalness: .8, roughness: .3 }), w * .14, .018, .004, w * .3, y0 + hh * .09, gz - .002);
    const py = y0 + hh + .001; K.box(K.m('#c9ced6', { metalness: .85, roughness: .3 }), w * .92, .006, .07, 0, py + .002, -dp / 2 + .06); const kb = K.m('#101114', { roughness: .5 });
    for (let i = 0; i < 7; i++) knob(K, -w * .38 + i * w * .76 / 6, py + .003, -dp / 2 + .065, .016, kb); [.2, .27].forEach(f => K.cyl(K.m('#9aa1ab', { metalness: .9 }), .008, .008, .012, -w * .44 + f * w * .3, py + .004, -dp / 2 + .03)); K.cyl(K.m('#d02a1a', { emissive: '#ff3b2a', emissiveIntensity: .9 }), .01, .01, .01, w * .43, py + .006, -dp / 2 + .065);
    K.tube(K.m('#2a1c14', { roughness: .7 }), [[-.1, py, 0], [-.1, py + .045, 0], [.1, py + .045, 0], [.1, py, 0]], .011); [-1, 1].forEach(sd => K.box(ch, .02, .012, .03, sd * .1, py + .004, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.box(ch, .028, .028, .028, a * (w / 2 - .005), y0 + hh - .008, c * (dp / 2 - .005))); } });
  def('bass', { h: 1.25, ownH: true, build(K, w, dp, h) { // Bass-Fridge 8 × 10" mit Topteil: Streckmetall-Front, Ports, Handgriffe, Ecken, Rollen
    const tol = K.m('#15161a', { roughness: .9 }), ch = chromeM(K), per = perfMat(K), hd = .2, ch0 = h - hd - .02, y0 = .06;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { K.cyl(rubberM(K), .03, .03, .03, a * (w / 2 - .06), .03, c * (dp / 2 - .06)); K.box(ch, .05, .014, .05, a * (w / 2 - .06), .06, c * (dp / 2 - .06)); });
    K.edges(K.box(tol, w, ch0, dp, 0, y0 + ch0 / 2, 0), 0x050506); K.box(per, w * .94, ch0 * .94, .008, 0, y0 + ch0 / 2, -dp / 2 - .004);
    const cols = 2, rows = 4, rr = Math.min(w * .21, ch0 * .105); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = (i - .5) * w * .46, yy = y0 + ch0 * (.1 + j * .22 + .08); K.torus(K.m('#0b0b0c'), rr, .005, x, yy, -dp / 2 - .01, 'z'); K.cyl(K.m('#0e0f12', { roughness: .5 }), rr * .2, rr * .2, .01, x, yy, -dp / 2 - .01, 'z'); }
    [-1, 1].forEach(sd => { K.box(K.m('#0a0a0b'), .014, ch0 * .3, .05, sd * (w / 2 - .0), y0 + ch0 * .62, 0); K.tube(ch, [[sd * (w / 2 + .014), y0 + ch0 * .53, -.07], [sd * (w / 2 + .04), y0 + ch0 * .62, 0], [sd * (w / 2 + .014), y0 + ch0 * .71, .07]], .008); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { [0, 1].forEach(t => K.box(ch, .03, .03, .03, a * (w / 2 - .005), y0 + (t ? ch0 - .012 : .012), c * (dp / 2 - .005))); });
    K.torus(K.m('#07070a'), .05, .012, w * .34, y0 + ch0 * .12, -dp / 2 - .012, 'z'); K.torus(K.m('#07070a'), .05, .012, -w * .34, y0 + ch0 * .12, -dp / 2 - .012, 'z');
    // Topteil
    const ty = y0 + ch0 + .01 + hd / 2, hw = w * .86; K.edges(K.box(K.m('#1a1b1f', { roughness: .45, metalness: .35 }), hw, hd, dp * .72, 0, ty, 0), 0x050506); [-1, 1].forEach(sd => K.box(ch, .015, hd * 1.05, .02, sd * (hw / 2 + .004), ty, -dp * .36 + .01));
    K.box(K.m('#2c2f36', { metalness: .6, roughness: .35 }), hw * .96, hd * .62, .004, 0, ty - hd * .05, -dp * .36 - .002); const kb2 = K.m('#0e0f11'); for (let i = 0; i < 9; i++) knob(K, -hw * .4 + i * hw * .8 / 8, ty + hd * .27 - .03, -dp * .36 - .006, .017, kb2); // Potireihe (oben)
    K.box(K.m('#f2a43c', { emissive: '#f2a43c', emissiveIntensity: .7 }), hw * .16, hd * .2, .004, hw * .36, ty - hd * .22, -dp * .36 - .004); K.tube(ch, [[-.12, ty + hd / 2, -.02], [-.12, ty + hd / 2 + .05, -.02], [.12, ty + hd / 2 + .05, -.02], [.12, ty + hd / 2, -.02]], .01); } });

  // Tastaturen: Weißtasten als Textur, Schwarztasten als Körper. Aufstellung x0/y/z0: Mitte der Tastatur
  const keybed = (K, x0, y, z0, w, d, nw, startC) => { const u = w / nw, mk = 'wk' + nw, wm = K.tex(Math.max(64, nw * 20), 64, (g, W, H) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, W, H); g.fillStyle = '#d6d3c9'; g.fillRect(0, H - 6, W, 6); g.strokeStyle = '#8f8b80'; g.lineWidth = 1.2; for (let i = 1; i < nw; i++) { g.beginPath(); g.moveTo(i * W / nw, 0); g.lineTo(i * W / nw, H); g.stroke(); } }, { roughness: .35 }), bm = K.m('#0d0e10', { roughness: .3 });
    K.box(wm, w, .018, d, x0, y, z0); const pat = startC ? [0, 1, 3, 4, 5] : [0, 2, 3, 5, 6]; for (let i = 0; i < nw - 1; i++) if (pat.includes(i % 7)) K.box(bm, u * .58, .016, d * .6, x0 - w / 2 + (i + 1) * u, y + .017, z0 + d / 2 - d * .3); };
  const synthTop = (K, x0, y, z0, w, d, o) => { o = o || {}; const body = K.m(o.body || '#1b1c20', { roughness: .45, metalness: .25 }); K.edges(K.box(body, w, .06, d, x0, y, z0), 0x050506); K.box(K.m('#2b2d33', { roughness: .5 }), w - .02, .012, d * .86, x0, y + .034, z0); };
  def('keys', { h: 1, ownH: true, build(K, w, dp) { // Synthesizer 88 auf X-Ständer, Panel mit Potis, Pitch/Mod-Rädern, Display, Haltepedal
    const body = K.m('#17181c', { roughness: .4, metalness: .3 }), ch = K.m('#14161a', { metalness: .5, roughness: .4 }), ky = .93, kw = Math.min(w * .94, 1.3), pd = Math.min(dp * .88, .38), nw = 52;
    // X-Ständer
    [-1, 1].forEach(sd => { const x = sd * kw * .32; K.tube(ch, [[x - .19, .02, 0], [x + .19, ky - .06, 0]], .014); K.tube(ch, [[x + .19, .02, 0], [x - .19, ky - .06, 0]], .014); K.box(ch, .12, .02, .06, x, ky - .06, 0); K.box(K.m('#0e0f12'), .1, .012, .05, x - .19, .01, 0); K.box(K.m('#0e0f12'), .1, .012, .05, x + .19, .01, 0); });
    K.edges(K.box(body, kw, .075, pd, 0, ky - .02, 0), 0x050506); K.box(K.m('#25272d', { roughness: .5 }), kw, .02, pd * .42, 0, ky + .022, pd * .3 - .0); // Bedienfeld (hinten erhöht)
    keybed(K, 0, ky + .0, -pd * .2, kw * .985, pd * .56, nw, false);
    const kb = K.m('#0d0e11'); for (let i = 0; i < 16; i++) knob(K, -kw * .28 + (i % 8) * kw * .6 / 7, ky + .031, pd * .32 + Math.floor(i / 8) * .045, .011, kb); K.box(K.m('#9fd0ff', { emissive: '#3b82f6', emissiveIntensity: .8 }), kw * .14, .003, .06, kw * .35, ky + .033, pd * .36); [[-.43, -.07], [-.43, .02]].forEach(([dx, dz], i) => K.box(K.m('#1a1b1f'), .03, .02, .06, dx * kw * .98, ky + .02, pd * .22 + dz * 0).rotation.x = .2);
    K.box(K.m('#c8ccd4', { metalness: .8, roughness: .3 }), .1, .003, .018, -kw * .4, ky + .033, pd * .36);
    K.box(K.m('#0a0a0c'), .1, .014, .15, kw * .35, .008, .55); K.tube(K.m('#050506'), [[kw * .35, .02, .5], [kw * .3, .015, .2], [0, ky - .06, 0]], .004); } });
  def('epiano', { h: .85, ownH: true, build(K, w, dp) { // Stage-Piano auf A-Gestell: Holzwangen, Klaviatur, Bedienfeld mit Display, Haltepedal
    const ch = K.m('#14161a', { metalness: .5, roughness: .4 }), wd = K.m('#6b3f22', { roughness: .45 }), red = K.m('#b3261e', { roughness: .4 }), ky = .8, kw = Math.min(w * .96, 1.3), pd = Math.min(dp * .95, .36), nw = 52;
    [-1, 1].forEach(sd => { const x = sd * kw * .34; K.tube(ch, [[x - .22, .02, -.1], [x, ky - .05, -.05]], .016); K.tube(ch, [[x + .22, .02, -.1], [x, ky - .05, -.05]], .016); K.tube(ch, [[x - .22, .02, .12], [x, ky - .05, .05]], .016); K.tube(ch, [[x + .22, .02, .12], [x, ky - .05, .05]], .016); K.box(ch, .1, .018, .3, x, ky - .05, 0); });
    K.edges(K.box(red, kw, .075, pd, 0, ky - .015, 0), 0x050506); [-1, 1].forEach(sd => K.edges(K.box(wd, .035, .085, pd * 1.01, sd * (kw / 2 + .0175), ky - .012, 0), 0x1a0f08)); K.box(K.m('#1d1e22', { roughness: .5 }), kw, .02, pd * .42, 0, ky + .02, pd * .29);
    keybed(K, 0, ky + .0, -pd * .2, kw * .98, pd * .56, nw, false); const kb = K.m('#0d0e11'); for (let i = 0; i < 12; i++) knob(K, -kw * .3 + (i % 6) * kw * .5 / 5, ky + .03, pd * .27 + Math.floor(i / 6) * .05, .01, kb); K.box(K.m('#9fd0ff', { emissive: '#3b82f6', emissiveIntensity: .8 }), kw * .12, .003, .05, kw * .32, ky + .031, pd * .33);
    K.box(K.m('#0a0a0c'), .1, .014, .15, kw * .3, .008, .5); K.tube(K.m('#050506'), [[kw * .3, .02, .45], [kw * .25, .015, .2], [0, ky - .05, 0]], .004); } });
  def('upright', { h: 1.25, ownH: true, build(K, w, dp, h) { // Klavier: Korpus mit Füllungen, Deckel, Notenpult, Klappe mit Tastatur, Pedale, Rollen
    const m = K.m('#24150f', { roughness: .28, metalness: .15 }), ch = K.m('#c9a24a', { metalness: .9, roughness: .3 }), bd = dp * .6, bz = dp * .2 - .0;
    K.edges(K.box(m, w, h - .08, bd, 0, .08 + (h - .08) / 2, dp * .2), 0x0d0705); [-1, 1].forEach(sd => K.box(m, .06, .74, dp * .78, sd * (w / 2 - .03), .46, -dp * .0)); K.box(m, w, .06, dp * .5, 0, .7, -dp * .26); // Klaviaturbacken
    K.box(m, w - .02, .05, dp * .62, 0, h - .015, dp * .19).rotation.x = 0; K.box(K.m('#1c110c'), w * .86, .26, .018, 0, h - .26, dp * .2 - bd / 2 - .01); // Deckel, Notenpult-Füllung
    K.box(m, w * .84, .012, .12, 0, h - .37, dp * .2 - bd / 2 - .07).rotation.x = -.28; K.box(K.m('#f1ece0'), w * .8, .004, .09, 0, h - .365, dp * .2 - bd / 2 - .07).rotation.x = -.28;
    keybed(K, 0, .73, -dp * .22, w * .84, .15, 52, false); K.box(m, w * .86, .02, .18, 0, .76, -dp * .22 - .0).rotation.x = 0; K.box(K.m('#16100c'), w * .82, .05, .01, 0, .79, -dp * .22 + .09);
    K.box(m, w * .98, .02, dp * .6, 0, .08, dp * .18); [-1, 1].forEach(sd => { K.cyl(rubberM(K), .03, .03, .04, sd * (w / 2 - .06), .03, dp * .35); K.cyl(rubberM(K), .03, .03, .04, sd * (w / 2 - .06), .03, -dp * .1); });
    [-.05, 0, .05].forEach(x => { K.box(ch, .026, .004, .07, x, .13, -dp * .22 + .03); K.tube(ch, [[x, .13, -dp * .22 + .06], [x, .3, dp * .1]], .004); }); K.box(ch, .015, .012, .005, 0, .73, -dp * .22 + .1); } });
  def('piano', { h: 1.0, ownH: true, build(K, w, dp) { // Flügel: Schwungform, Rastzarge, Deckel an Stütze, Klaviatur mit Klappe, drei Beine mit Rollen, Pedallyra, Bank
    const m = K.m('#101012', { roughness: .16, metalness: .25 }), ch = K.m('#c9a24a', { metalness: .9, roughness: .3 }), ky = .74;
    const pts = [[-w / 2, -dp / 2]]; pts.push([w / 2, -dp / 2]); pts.push([w / 2, -dp * .08]); for (let i = 1; i <= 8; i++) { const t = i / 8; pts.push([w / 2 - w * .42 * (1 - Math.cos(t * Math.PI / 2)) * 1.0 - 0, -dp * .08 + (dp * .58) * Math.sin(t * Math.PI / 2)]); } pts.push([-w / 2 + .0, dp / 2 - dp * .24]); for (let i = 1; i <= 4; i++) { const t = i / 4; pts.push([-w / 2, dp / 2 - dp * .24 - dp * .0 * t]); }
    const pp = pts.map(p => [p[0], p[1]]);
    K.edges(K.shape(m, pp, .2, ky - .1), 0x050505); K.shape(K.m('#08080a', { roughness: .3 }), pp.map(p => [p[0] * .94, p[1] * .94]), .01, ky + .1); // Zarge + Resonanzboden
    K.box(m, w, .12, .22, 0, ky - .04, -dp / 2 - .1); K.box(m, w * .94, .012, .1, 0, ky + .02, -dp / 2 - .13); keybed(K, 0, ky + .005, -dp / 2 - .11, w * .88, .15, 52, false); K.box(K.m('#16100c'), w * .86, .05, .01, 0, ky + .03, -dp / 2 - .04);
    const lid = K.group(-w * .02, ky + .11, 0, 0); lid.g.rotation.z = .46; lid.k.shape(m, pp.map(p => [p[0] + w * .02, p[1]]), .016, 0); K.tube(K.m('#25272d', { metalness: .7 }), [[-w * .35, ky + .11, dp * .05], [-w * .24, ky + .8, dp * .05]], .01);
    [[-w / 2 + .12, -dp / 2 + .12], [w / 2 - .12, -dp / 2 + .12], [-w * .12, dp / 2 - .45]].forEach(([x, z]) => { const l = K.cyl(m, .045, .026, ky - .08, x, (ky - .08) / 2 + .05, z); K.cyl(ch, .05, .05, .03, x, .09, z); K.ball(ch, .03, x, .04, z); K.cyl(rubberM(K), .025, .025, .02, x, .02, z); });
    [-.06, 0, .06].forEach(x => { K.box(ch, .03, .006, .085, x, .09 + .03, -dp / 2 - .05); }); K.box(m, .24, .03, .02, 0, .38, -dp / 2 - .22 + .1); K.tube(m, [[-.1, .02, -dp / 2 - .2], [-.1, ky - .1, -dp / 2 - .15]], .014); K.tube(m, [[.1, .02, -dp / 2 - .2], [.1, ky - .1, -dp / 2 - .15]], .014);
    K.box(K.m('#14100c', { roughness: .4 }), .7, .06, .32, 0, .5, -dp / 2 - .75); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => K.cyl(m, .02, .02, .47, a * .3, .235, -dp / 2 - .75 + c * .13)); } });
  def('perc', { h: .8, ownH: true, build(K, w) { // Congas: Dauben-Fässer mit Spannreifen, Böckchen, Fell, Ständer; Bongo obenauf
    const wd = K.m('#7a3f1c', { roughness: .3, metalness: .1 }), ch = chromeM(K), hd = K.m('#e9dfc6', { roughness: .8 }), n = Math.max(2, Math.min(3, Math.round(w / .4)));
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .36, hh = .75 - i * .04, r = .15 - i * .012, g = K.group(x, hh / 2 + .02, i === 1 ? .04 : 0, 0), k = g.k; k.lathe(wd, [[r * .62, -hh / 2], [r * .82, -hh * .25], [r, hh * .15], [r * 1.0, hh / 2]], 0, 0, 0, 32); k.cyl(hd, r, r, .006, 0, hh / 2, 0); k.torus(ch, r + .006, .01, 0, hh / 2, 0, 'y'); k.torus(ch, r + .004, .004, 0, hh / 2 - .03, 0, 'y'); for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; k.box(ch, .014, .09, .01, Math.cos(a) * (r + .012), hh / 2 - .05, Math.sin(a) * (r + .012)).rotation.y = -a; }
      K.tube(ch, [[x - .08, .02, -.08], [x, .02 + hh * .3, -.0]], .008); K.tube(ch, [[x + .08, .02, -.08], [x, .02 + hh * .3, 0]], .008); K.tube(ch, [[x, .02, .1], [x, .02 + hh * .3, 0]], .008); }
    K.cyl(K.m('#5a2d14', { roughness: .4 }), .06, .06, .11, 0, .84, .0); K.cyl(hd, .06, .06, .005, 0, .897, 0); K.cyl(K.m('#5a2d14', { roughness: .4 }), .05, .05, .09, .1, .835, 0); K.cyl(hd, .05, .05, .005, .1, .882, 0); } });

  // ───────── Musiker mit detaillierten Instrumenten (3.397). Front = −z ─────────
  const brass = K => K.m('#d9a520', { roughness: .22, metalness: .55 }), silverM = K => K.m('#dfe3ea', { roughness: .2, metalness: .6 }), blackM = K => K.m('#0f1013', { roughness: .35, metalness: .3 });
  const dblm = (K, c, o) => K.m(c, Object.assign({ side: 'double' }, o || {}));
  const bell = (K, g, x, y, z, r, len, ax) => { // Schallstück als Drehkörper entlang z (Öffnung nach −z)
    const q = K.group(x, y, z, 0); q.g.rotation.x = -Math.PI / 2; q.k.lathe(dblm(K, '#d9a520', { roughness: .2, metalness: .55 }), [[.011, 0], [.014, len * .3], [r * .35, len * .7], [r * .65, len * .88], [r, len]], 0, -len / 2, 0, 28); q.k.torus(g, r, .004, 0, len / 2, 0, 'y'); return q; };
  const valve = (K, g, x, y, z) => { K.cyl(g, .011, .011, .07, x, y, z); K.cyl(K.m('#e8ecf2', { metalness: .8, roughness: .3 }), .008, .008, .012, x, y + .045, z); K.cyl(g, .004, .004, .04, x, y + .02, z); };
  def('muDrum', { h: 1.4, ownH: true, build(K, w, dp) { // Schlagzeuger am Kit (kompakt)
    const ch = chromeM(K), rb = rubberM(K), red = '#7a1f1a', Y = 0;
    musBody(K, '#334155', true, 0, .25, [[-.12, .76, -.14], [.12, .76, -.14]]);
    { const g = K.group(0, .3, -.58, 0); g.g.rotation.x = Math.PI / 2; drumUp(g.k, .24, .4, red, { lugs: 8, reso: g.k.m('#17181b') }); g.k.cyl(K.m('#050506'), .06, .06, .006, 0, -.202, 0); }
    [[-.14, .13], [.14, .14]].forEach(([x, r]) => { const g = K.group(x, .72, -.6, 0); g.g.rotation.x = -.35; drumUp(g.k, r, .18, red, { lugs: 6 }); });
    { const g = K.group(.58, .45, -.2, 0); drumUp(g.k, .18, .36, red, { lugs: 8 }); [0, 1, 2].forEach(i => { const a = i * 2.094 + .3; K.tube(ch, [[.58 + Math.cos(a) * .17, .6, -.2 + Math.sin(a) * .17], [.58 + Math.cos(a) * .2, .02, -.2 + Math.sin(a) * .2]], .008); }); }
    { const g = K.group(-.22, .64, -.3, 0); g.g.rotation.x = .08; drumUp(g.k, .15, .13, '#cfd4dc', { lugs: 8, reso: g.k.m('#dedcd2') }); K.tube(ch, [[-.22, .56, -.3], [-.22, .05, -.3]], .01); tripodBase(K, -.22, -.3, 0, .24, ch, .1); }
    K.tube(ch, [[-.62, .04, -.12], [-.62, .9, -.12]], .009); tripodBase(K, -.62, -.12, 0, .22, ch, .1); cymbal(K, -.62, .93, -.12, .15, 0, 0); cymbal(K, -.62, .905, -.12, .15, 0, 0).g.rotation.x = Math.PI;
    [[-.78, -.62, 1.15, .15], [.45, -.75, 1.22, .16], [.9, -.4, 1.1, .2]].forEach(([x, z, y, r]) => { K.tube(ch, [[x, .02, z], [x, y - .05, z]], .01); tripodBase(K, x, z, 0, .3, ch, .1); cymbal(K, x, y, z, r, .12, .08); });
    const st = K.m('#e8d7b0', { roughness: .6 }); limb(K, st, .008, [-.12, .76, -.14], [-.14, .78, -.46]); limb(K, st, .008, [.12, .76, -.14], [.14, .78, -.46]); } });
  def('muGuitar', { h: 1.75, ownH: true, build(K) { // E-Gitarrist: Korpus, Hals mit Bünden, Kopfplatte mit Mechaniken, Tonabnehmer, Gurt
    musBody(K, '#7c2d12', false, 0, 0, [[-.42, 1.28, -.2], [.06, 1.02, -.22]]); const bd = K.m('#b91c1c', { roughness: .22, metalness: .25 }), nk = K.m('#6b4423', { roughness: .45 }), fb = K.m('#1b1109', { roughness: .5 }), bk = blackM(K), ch = chromeM(K);
    const g = K.group(.03, 1.0, -.22, 0); g.g.rotation.z = .25; const k = g.k;
    k.ball(bd, .12, .06, -.07, 0).scale.set(1.0, 1.0, .22); k.ball(bd, .15, .08, .1, 0).scale.set(1, 1.0, .22); k.ball(bd, .08, -.06, .05, 0).scale.set(1.2, 1.5, .22); k.ball(bd, .05, .08, .24, 0).scale.set(1.2, .8, .22);
    k.box(K.m('#f4efe2', { roughness: .4 }), .22, .14, .006, .04, .0, -.025); [-.05, .08].forEach(y => k.box(bk, .12, .022, .012, .02, y, -.03)); k.box(ch, .12, .016, .014, .02, .21, -.03); [0, 1, 2].forEach(i => k.cyl(ch, .007, .007, .014, .12 + i * .03, .19 - i * .03, -.03, 'z'));
    limb(k, nk, .021, [-.12, .05, 0], [-.58, .27, 0]); limb(k, fb, .016, [-.12, .05, -.02], [-.58, .27, -.02]); for (let i = 0; i < 10; i++) { const t = .08 + i * .085; k.box(ch, .004, .035, .006, -.12 - (.46) * t, .05 + .22 * t, -.04).rotation.z = .43; }
    const hs = k.box(bd, .09, .06, .02, -.66, .31, 0); hs.rotation.z = .43; [0, 1, 2].forEach(i => { k.cyl(ch, .007, .007, .02, -.64 - i * .025, .3 + i * .012 + .02, .02, 'z'); k.cyl(ch, .007, .007, .02, -.64 - i * .025, .3 + i * .012 + .02, -.02, 'z'); });
    limb(K, K.m('#1d1d1f'), .012, [.14, 1.14, -.15], [.12, 1.42, -.06]); K.box(K.m('#111'), .05, .12, .02, .08, 1.45, .05); } });
  def('muTrumpet', { h: 1.3, ownH: true, build(K) { // Trompete vereinfacht: Mundstück, gerades Rohr, eine Schleife, drei Ventile, Schallstück
    musBody(K, '#1e3a8a', true, 0, 0, [[-.05, 1.2, -.44], [.04, 1.26, -.3]]); const g = brass(K);
    K.cyl(g, .013, .007, .05, 0, 1.22, -.12, 'z'); K.tube(g, [[0, 1.22, -.14], [0, 1.22, -.66]], .0105); K.tube(g, [[0, 1.22, -.3], [0, 1.15, -.3], [0, 1.15, -.64], [0, 1.22, -.66]], .0095);
    bell(K, g, 0, 1.22, -.84, .075, .26); [-1, 0, 1].forEach(i => valve(K, g, 0, 1.27, -.38 + i * .03)); } });
  def('muSax', { h: 1.3, ownH: true, build(K) { // Saxofon: Hals, Korpus, Schallbecher, Klappen
    musBody(K, '#065f46', true, 0, 0, [[-.05, .98, -.22], [.06, .8, -.26]]); const g = brass(K), ky = K.m('#e5e7eb', { metalness: .8, roughness: .3 });
    K.tube(g, [[0, 1.2, -.14], [0, 1.16, -.19], [0, 1.1, -.22]], .012); K.tube(g, [[0, 1.1, -.22], [0, .78, -.26], [0, .48, -.28]], .027); K.tube(g, [[0, .48, -.28], [0, .38, -.28], [0, .34, -.36], [0, .4, -.44]], .03);
    const q = K.group(0, .42, -.44, 0); q.g.rotation.x = .3; q.k.lathe(dblm(K, '#d9a520', { roughness: .2, metalness: .55 }), [[.03, -.04], [.045, .02], [.08, .09], [.11, .16]], 0, 0, 0, 28); q.k.torus(g, .11, .004, 0, .16, 0, 'y');
    for (let i = 0; i < 8; i++) { K.ball(ky, .013, 0, 1.0 - i * .075, -.255 - i * .004); if (i % 2) K.cyl(ky, .005, .005, .05, .035, 1.0 - i * .075, -.25, 'z'); } K.cyl(g, .008, .006, .04, 0, 1.22, -.12, 'z'); } });
  def('muTrombone', { h: 1.3, ownH: true, build(K) { // Posaune vereinfacht: Zug aus zwei Rohren, ein Schallstückrohr, Stürze
    musBody(K, '#7f1d1d', true, 0, 0, [[-.06, 1.2, -.3], [.05, 1.2, -.78]]); const g = brass(K);
    K.cyl(g, .013, .007, .05, .035, 1.2, -.12, 'z'); [-1, 1].forEach(s2 => K.tube(g, [[s2 * .035, 1.2, -.14], [s2 * .035, 1.2, -.9]], .009)); K.tube(g, [[-.035, 1.2, -.9], [-.02, 1.2, -.94], [.02, 1.2, -.94], [.035, 1.2, -.9]], .009);
    K.tube(g, [[-.035, 1.2, -.16], [-.12, 1.2, -.16], [-.12, 1.2, -.66]], .0095); bell(K, g, -.12, 1.2, -.82, .12, .3); } });
  def('muClarinet', { h: 1.3, ownH: true, build(K) { // Klarinette: Mundstück, Birne, Ober-/Unterstück mit Klappenringen, Becher
    musBody(K, '#4c1d95', true, 0, 0, [[-.02, 1.0, -.27], [.02, .8, -.38]]); const bk = blackM(K), sv = silverM(K), q = K.group(0, 1.16, -.14, 0); q.g.rotation.x = Math.PI + .8; const k = q.k; // Achse y entlang des Instruments, Öffnung nach unten vorn
    k.cyl(K.m('#050505'), .011, .008, .06, 0, -.03, 0); k.lathe(bk, [[.011, 0], [.016, .02], [.017, .1], [.016, .14], [.0155, .24], [.0185, .5], [.0185, .6], [.03, .67], [.042, .73]], 0, 0, 0, 20); k.cyl(sv, .013, .013, .012, 0, .0, 0); [.12, .2, .36, .5, .6].forEach(t => k.torus(sv, .0195, .0025, 0, t, 0, 'y'));
    for (let i = 0; i < 7; i++) k.ball(sv, .009, .02, .2 + i * .065, 0); [.3, .44].forEach(t => k.box(sv, .05, .004, .008, .03, t, 0)); } });
  def('muFlute', { h: 1.3, ownH: true, build(K) { // Querflöte: Kopfstück, Körper mit Klappen, Fuß; quer vor dem Mund
    musBody(K, '#9d174d', true, 0, 0, [[.1, 1.19, -.14], [.4, 1.19, -.16]]); const sv = silverM(K), g = K.group(-.03, 1.2, -.13, 0); g.g.rotation.z = -Math.PI / 2; g.g.rotation.x = .0; const k = g.k;
    k.cyl(sv, .009, .009, .66, 0, .33, 0); k.cyl(K.m('#c8ccd4', { metalness: .8 }), .0105, .0105, .02, 0, .0, 0); k.cyl(sv, .005, .005, .03, 0, .06, .012); [.06, .5, .6].forEach(t => k.torus(sv, .0105, .0025, 0, t, 0, 'y'));
    for (let i = 0; i < 9; i++) { k.cyl(sv, .0075, .0075, .006, 0, .17 + i * .05, .011, 'z'); } for (let i = 0; i < 3; i++) k.box(sv, .004, .03, .006, 0, .56 + i * .03 - .03, .012); } });
  def('muTuba', { h: 1.3, ownH: true, build(K) { // Tuba vereinfacht: ein großer Ring, Schallstück nach oben, drei Ventile
    musBody(K, '#78350f', true, 0, 0, [[-.2, 1.0, -.4], [.2, .93, -.4]]); const g = brass(K);
    K.torus(g, .2, .028, 0, .82, -.36, 'z'); K.torus(g, .12, .022, 0, .82, -.36, 'z'); K.tube(g, [[0, 1.22, -.12], [0, 1.1, -.2], [0, 1.02, -.36]], .013);
    const q = K.group(.24, .9, -.4, 0); q.k.lathe(dblm(K, '#d9a520', { roughness: .2, metalness: .55 }), [[.035, 0], [.05, .08], [.08, .2], [.13, .32], [.19, .4]], 0, 0, 0, 32); q.k.torus(g, .19, .005, 0, .4, 0, 'y');
    [-1, 0, 1].forEach(i => valve(K, g, i * .04 - .04, 1.04, -.5)); } });
  def('muTimp', { h: 1.2, ownH: true, build(K, w) { // Pauken: Kupferkessel (Drehkörper), Fell, Spannreifen, Spannschrauben, Pedal, Schlägel
    musBody(K, '#0f172a', false, 0, .45, [[-.18, 1.04, .12], [.18, 1.04, .12]]); const cu = K.m('#c2793c', { roughness: .25, metalness: .75, side: 'double' }), hd = K.m('#f1e4cf', { roughness: .8 }), mt = chromeM(K), rb = rubberM(K), n = Math.max(2, Math.min(4, Math.round(w / .5))), ws = w / (n * .62);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .6 * Math.min(1.3, ws), r = .3 - i * .02, g = K.group(x, .66, -.18, 0), k = g.k;
      k.lathe(cu, [[0, -.32], [r * .35, -.3], [r * .72, -.2], [r * .93, -.06], [r, .08], [r * 1.02, .18]], 0, 0, 0, 36); k.cyl(hd, r * 1.02, r * 1.02, .012, 0, .18, 0); k.torus(mt, r * 1.04, .01, 0, .185, 0, 'y');
      for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; k.box(mt, .012, .014, .02, Math.cos(a) * (r * 1.05), .17, Math.sin(a) * (r * 1.05)); limb(K, mt, .004, [x + Math.cos(a) * r * 1.05, .84, -.18 + Math.sin(a) * r * 1.05], [x + Math.cos(a) * r * .7, .5, -.18 + Math.sin(a) * r * .7]); }
      [0, 1, 2].forEach(j => { const a = j * 2.094 + .5; K.tube(mt, [[x + Math.cos(a) * .1, .44, -.18 + Math.sin(a) * .1], [x + Math.cos(a) * .24, .02, -.18 + Math.sin(a) * .24]], .01); K.ball(rb, .016, x + Math.cos(a) * .24, .016, -.18 + Math.sin(a) * .24); });
      K.box(mt, .05, .012, .14, x, .035, -.18 - r * .8); }
    [[-.18, 1.04, .12], [.18, 1.04, .12]].forEach(([x, y, z]) => { limb(K, K.m('#d8c49a'), .006, [x, y, z], [x * 1.1, y - .02, z - .32]); K.ball(K.m('#e8e2d4', { roughness: .9 }), .018, x * 1.1, y - .02, z - .33); }); } });
  def('muConductor', { h: 1.95, ownH: true, build(K) { // Dirigent: nur Figur mit Taktstock auf niedrigem Podest, kein Pult
    const dk = K.m('#4b4f58', { roughness: .8 }); K.box(dk, .8, .12, .8, 0, .06, 0);
    musBody(K, '#111827', false, .12, 0, [[-.3, 1.5, -.3], [.28, 1.88, -.26]]); K.cyl(K.m('#fff'), .003, .008, .32, .36, 2.02, -.36).rotation.z = -.55; K.ball(K.m('#e8e2d4'), .012, .26, 1.89, -.28); } });
  M.fence35 = M.fence; M.fence7 = M.fence; M.bar2 = M.bar; M.bar4 = M.bar;
  window.PL3DM = M;
})();
