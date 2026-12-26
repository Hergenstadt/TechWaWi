/* Plan-Bibliothek (Beta): Draufsicht-Symbole in Metern, Mittelpunkt = 0/0, "vorne" = oben (-y) */
(function () {
  const R = (x, y, w, h, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`;
  const C = (x, y, r, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
  const L = (x1, y1, x2, y2, a = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${a}/>`;
  const P = (pts, a = '') => `<polygon points="${pts.join(' ')}" ${a}/>`;
  const OL = 'class="ol"';

  // gemeinsame Verläufe & Muster
  const DEFS = `
    <linearGradient id="gBlack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3d45"/><stop offset="1" stop-color="#14151a"/></linearGradient>
    <linearGradient id="gMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f3f6"/><stop offset=".5" stop-color="#c3c8d0"/><stop offset="1" stop-color="#9aa1ac"/></linearGradient>
    <linearGradient id="gRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0483f"/><stop offset="1" stop-color="#8d1c18"/></linearGradient>
    <linearGradient id="gGrey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b616c"/><stop offset="1" stop-color="#2f343c"/></linearGradient>
    <linearGradient id="gWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe3e8"/></linearGradient>
    <radialGradient id="gLens"><stop offset="0" stop-color="#fff6c8"/><stop offset=".55" stop-color="#ffc83d"/><stop offset="1" stop-color="#7a5200"/></radialGradient>
    <radialGradient id="gCone"><stop offset="0" stop-color="#6b6f78"/><stop offset=".45" stop-color="#2a2c32"/><stop offset="1" stop-color="#101114"/></radialGradient>
    <pattern id="pPlank" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#4a4f5b"/><rect width="1" height=".5" fill="#525866"/><path d="M0 .5H1M0 0H1" stroke="#2b2f37" stroke-width=".018"/><path d="M.12 .08v.34M.4 .58v.34M.7 .1v.3M.85 .6v.3" stroke="#3d424d" stroke-width=".012"/></pattern>
    <pattern id="pGrass" width=".6" height=".6" patternUnits="userSpaceOnUse"><rect width=".6" height=".6" fill="#b7d9a0"/><path d="M.1 .15l.03-.08M.3 .4l.03-.09M.5 .12l.02-.08M.12 .5l.03-.08M.45 .52l.03-.09" stroke="#86b56e" stroke-width=".022" stroke-linecap="round"/></pattern>
    <pattern id="pHall" width=".5" height=".5" patternUnits="userSpaceOnUse"><rect width=".5" height=".5" fill="#f3f1ec"/><path d="M0 .5L.5 0" stroke="#e1ddd3" stroke-width=".03"/></pattern>
    <pattern id="pTruss" width=".14" height=".14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H.14" stroke="#4d535d" stroke-width=".016"/></pattern>
    <pattern id="pTent" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#fbfbfa"/><rect width=".5" height="1" fill="#eceae4"/></pattern>
    <pattern id="pLed" width=".1" height=".1" patternUnits="userSpaceOnUse"><rect width=".1" height=".1" fill="#14151a"/><circle cx=".05" cy=".05" r=".022" fill="#6d7dff"/></pattern>
    <pattern id="pFence" width=".25" height=".25" patternUnits="userSpaceOnUse"><rect width=".25" height=".25" fill="#d4d7dc"/><path d="M0 0L.25 .25M.25 0L0 .25" stroke="#7d838e" stroke-width=".02"/></pattern>`;

  // Hilfen
  const box = (w, h, fill = 'url(#gBlack)', extra = '') => R(-w / 2, -h / 2, w, h, `fill="${fill}" ${OL} rx="${Math.min(w, h) * 0.06}"` + extra);
  const sockets = (w, h) => { let s = ''; const n = Math.max(2, Math.round(w / 0.1)); for (let i = 0; i < n; i++) s += C(-w / 2 + (i + 0.5) * w / n, h * 0.22, Math.min(0.035, w / n / 3), 'fill="#e8e8e8" stroke="#222" stroke-width=".008"'); return s; };

  function truss(w, h) {
    // gerade Traverse (Draufsicht): zwei Gurte, Streben, Endplatten
    let z = ''; const p = Math.min(0.25, Math.max(0.05, w / 4)), a = h * 0.34; let x = -w / 2, up = true;
    z += `M${x},${a}`;
    while (x + p <= w / 2 + 1e-6) { x += p; z += `L${x},${up ? -a : a}`; up = !up; }
    return R(-w / 2, -h / 2, w, h, `fill="url(#gMetal)" ${OL}`) + L(-w / 2, -a, w / 2, -a, 'stroke="#59606b" stroke-width=".03"') + L(-w / 2, a, w / 2, a, 'stroke="#59606b" stroke-width=".03"') +
      `<path d="${z}" fill="none" stroke="#6a7280" stroke-width=".018"/>` + R(-w / 2, -h / 2, 0.025, h, 'fill="#7b838f"') + R(w / 2 - 0.025, -h / 2, 0.025, h, 'fill="#7b838f"');
  }
  const trussShape = pts => P(pts, `fill="url(#gMetal)" ${OL}`) + P(pts, 'fill="url(#pTruss)" opacity=".65"');

  const LIB = [];
  const add = (id, name, cat, layer, w, h, draw, o = {}) => LIB.push(Object.assign({ id, name, cat, layer, w, h, draw }, o));

  // ── Bühne & Gelände ──
  const deck = (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pPlank)" ' + OL) + R(-w / 2 + 0.03, -h / 2 + 0.03, w - 0.06, h - 0.06, 'fill="none" stroke="#1d2027" stroke-width=".05"') +
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => R(sx * (w / 2 - 0.06) - 0.06, sy * (h / 2 - 0.06) - 0.06, 0.12, 0.12, 'fill="#9aa1ac" stroke="#333" stroke-width=".01"')).join('');
  add('deck', 'Podest 2 × 1 m', 'Bühne & Gelände', 'buehne', 2, 1, deck, { area: true, z: 1, min: 0.5, kw: ['podest', 'bühne', 'buehne', 'deck'] });
  add('stage', 'Bühne (frei skalierbar)', 'Bühne & Gelände', 'buehne', 8, 6, deck, { area: true, z: 1, min: 1, pack: false });
  add('stairs', 'Bühnentreppe', 'Bühne & Gelände', 'buehne', 1, 0.8, (w, h) => R(-w / 2, -h / 2, w, h, `fill="#7c828d" ${OL}`) + [1, 2, 3, 4].map(i => L(-w / 2, -h / 2 + i * h / 5, w / 2, -h / 2 + i * h / 5, 'stroke="#2f343c" stroke-width=".03"')).join('') + L(-w / 2, -h / 2, -w / 2, h / 2, 'stroke="#222" stroke-width=".05"') + L(w / 2, -h / 2, w / 2, h / 2, 'stroke="#222" stroke-width=".05"'), { kw: ['treppe'], stair: true });
  add('tent', 'Zelt / Pagode', 'Bühne & Gelände', 'gelaende', 6, 6, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pTent)" ' + OL) + L(-w / 2, -h / 2, w / 2, h / 2, 'stroke="#aaa" stroke-width=".03"') + L(w / 2, -h / 2, -w / 2, h / 2, 'stroke="#aaa" stroke-width=".03"') + C(0, 0, 0.12, 'fill="#c9ccd2" stroke="#666" stroke-width=".02"'), { area: true, z: 1, min: 2, kw: ['zelt', 'pagode'] });
  add('hall', 'Halle / Raum', 'Bühne & Gelände', 'gelaende', 20, 12, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pHall)" stroke="#3b3f47" stroke-width=".3"') + R(-w / 2 + 0.15, -h / 2 + 0.15, w - 0.3, h - 0.3, 'fill="none" stroke="#9a9fa8" stroke-width=".03"'), { area: true, z: 0, min: 2, pack: false });
  add('field', 'Gelände-Fläche', 'Bühne & Gelände', 'gelaende', 30, 20, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pGrass)" stroke="#6d9a58" stroke-width=".05"'), { area: true, z: 0, min: 2, pack: false });
  add('fence', 'Absperrung / Bauzaun', 'Bühne & Gelände', 'gelaende', 3.5, 0.2, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pFence)" ' + OL), { area: true, z: 1, min: 0.1, kw: ['bauzaun', 'absperr', 'barrikade', 'frontbarrier'] });
  add('table', 'Tisch 1,8 × 0,8 m', 'Bühne & Gelände', 'gelaende', 1.8, 0.8, (w, h) => R(-w / 2, -h / 2, w, h, `fill="#c79a63" ${OL} rx=".02"`) + R(-w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, 'fill="none" stroke="#a67a45" stroke-width=".02"'), { kw: ['tisch', 'bierzelt'] });
  add('tableR', 'Rundtisch Ø 1,8 m', 'Bühne & Gelände', 'gelaende', 1.8, 1.8, (w) => C(0, 0, w / 2, `fill="#c79a63" ${OL}`) + C(0, 0, w / 2 - 0.08, 'fill="none" stroke="#a67a45" stroke-width=".02"'), { kw: ['stehtisch', 'rundtisch'] });

  // ── Ton ──
  add('pa', 'PA-Top', 'Ton', 'ton', 0.6, 0.45, (w, h) => P([-w / 2, h / 2, w / 2, h / 2, w * 0.33, -h / 2, -w * 0.33, -h / 2], `fill="url(#gBlack)" ${OL}`) + C(0, h * 0.14, w * 0.2, 'fill="url(#gCone)" stroke="#555" stroke-width=".015"') + C(0, h * 0.14, w * 0.06, 'fill="#777"') + R(-w * 0.2, -h * 0.4, w * 0.4, h * 0.14, 'fill="#1d1e23" stroke="#555" stroke-width=".01"'), { kw: ['pa ', 'top', 'lautsprecher', 'speaker', 'cl-', 'rcf', 'qsc k'] });
  add('sub', 'Subwoofer', 'Ton', 'ton', 0.6, 0.6, (w, h) => box(w, h) + C(0, 0, w * 0.39, 'fill="url(#gCone)" stroke="#666" stroke-width=".015"') + C(0, 0, w * 0.2, 'fill="none" stroke="#444" stroke-width=".02"') + C(0, 0, w * 0.07, 'fill="#777"'), { kw: ['sub'] });
  add('array', 'Line-Array-Hang', 'Ton', 'ton', 0.6, 0.55, (w, h) => P([-w / 2, h / 2, w / 2, h / 2, w * 0.3, -h / 2, -w * 0.3, -h / 2], `fill="url(#gBlack)" ${OL}`) + [0.25, 0.1, -0.05, -0.2].map(k => L(-w * (0.4 - k * 0.3), h * k, w * (0.4 - k * 0.3), h * k, 'stroke="#555" stroke-width=".02"')).join(''), { kw: ['array', 'line array', 'k2', 'kiva', 'vera'] });
  add('wedge', 'Monitor / Wedge', 'Ton', 'ton', 0.6, 0.4, (w, h) => P([-w / 2, h / 2, w / 2, h / 2, w * 0.38, -h / 2, -w * 0.38, -h / 2], `fill="url(#gBlack)" ${OL}`) + C(0, 0, h * 0.28, 'fill="url(#gCone)" stroke="#555" stroke-width=".012"'), { kw: ['wedge', 'monitor'] });
  add('foh', 'Mischpult analog (groß)', 'Ton', 'ton', 1.2, 0.8, (w, h) => { let s = box(w, h, 'url(#gGrey)'); for (let i = 0; i < 12; i++) { const x = -w / 2 + 0.07 + i * (w - 0.14) / 11; s += L(x, -h * 0.08, x, h * 0.4, 'stroke="#15171b" stroke-width=".022"') + R(x - 0.02, h * 0.1 + (i % 3) * 0.04, 0.04, 0.06, 'fill="#e8eaee"') + C(x, -h * 0.28, 0.026, 'fill="#e8eaee" stroke="#111" stroke-width=".006"'); } return s; }, { kw: ['pult', 'mixer', 'x32', 'sq-', 'dlive', 'cl5', 'qu-'] });
  add('stagebox', 'Stagebox', 'Ton', 'ton', 0.5, 0.4, (w, h) => box(w, h, 'url(#gGrey)') + sockets(w * 0.85, h * 1.5) + sockets(w * 0.85, h * 0.2), { kw: ['stagebox', 'stage box', 'dante', 'rio'] });
  add('mic', 'Mikrofonstativ', 'Ton', 'ton', 0.5, 0.5, (w) => [0, 120, 240].map(a => L(0, 0, Math.cos((a - 90) * Math.PI / 180) * w / 2, Math.sin((a - 90) * Math.PI / 180) * w / 2, 'stroke="#222" stroke-width=".035" stroke-linecap="round"')).join('') + C(0, 0, 0.05, 'fill="#555"') + L(0, 0, 0, -w * 0.5, 'stroke="#555" stroke-width=".02"') + C(0, -w * 0.52, 0.045, 'fill="#111"'), { kw: ['mikro', 'sm58', 'sm57', 'stativ'] });
  add('rack', 'Rack / Endstufe', 'Ton', 'ton', 0.6, 0.8, (w, h) => box(w, h, 'url(#gGrey)') + R(-w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, 'fill="#1d2027" rx=".02"') + [0.2, 0.4, 0.6, 0.8].map(k => L(-w / 2 + 0.07, -h / 2 + k * h, w / 2 - 0.07, -h / 2 + k * h, 'stroke="#555" stroke-width=".015"')).join(''), { kw: ['rack', 'endstufe', 'amp'] });
  add('drums', 'Schlagzeug mit Riser', 'Ton', 'ton', 2.4, 2, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pPlank)" ' + OL) + C(0, -0.1, 0.36, 'fill="#c2402f" stroke="#222" stroke-width=".02"') + C(-0.6, -0.5, 0.2, 'fill="#e7e7e9" stroke="#444" stroke-width=".02"') + C(0.1, -0.7, 0.18, 'fill="#e7e7e9" stroke="#444" stroke-width=".02"') + C(0.6, -0.35, 0.22, 'fill="#e7e7e9" stroke="#444" stroke-width=".02"') + C(-0.9, -0.1, 0.28, 'fill="#d9b44a" stroke="#555" stroke-width=".02" opacity=".9"') + C(0.95, -0.2, 0.28, 'fill="#d9b44a" stroke="#555" stroke-width=".02" opacity=".9"') + C(0, 0.55, 0.2, 'fill="#333"'), { pack: false });

  // ── Licht ──
  add('mh', 'Moving Head Spot', 'Licht', 'licht', 0.4, 0.4, (w) => R(-w / 2, -w / 2, w, w, `fill="url(#gBlack)" ${OL} rx=".04"`) + R(-w * 0.45, -w * 0.12, w * 0.2, w * 0.24, 'fill="#23252b" stroke="#555" stroke-width=".01"') + R(w * 0.25, -w * 0.12, w * 0.2, w * 0.24, 'fill="#23252b" stroke="#555" stroke-width=".01"') + C(0, 0, w * 0.27, 'fill="url(#gLens)" stroke="#111" stroke-width=".02"'), { dmx: true, ch: 24, kw: ['moving', 'spot', 'beam', 'wash', 'robe', 'mac ', 'sharpy'] });
  add('par', 'LED-PAR / Wash', 'Licht', 'licht', 0.3, 0.3, (w) => C(0, 0, w / 2, `fill="url(#gBlack)" ${OL}`) + C(0, 0, w * 0.38, 'fill="url(#gLens)" stroke="#111" stroke-width=".015"') + C(0, 0, w * 0.18, 'fill="#fff6c8" opacity=".85"'), { dmx: true, ch: 8, kw: ['par', 'led', 'wash'] });
  add('blinder', 'Blinder', 'Licht', 'licht', 0.45, 0.25, (w, h) => box(w, h) + C(-w * 0.22, 0, h * 0.34, 'fill="url(#gLens)" stroke="#111" stroke-width=".012"') + C(w * 0.22, 0, h * 0.34, 'fill="url(#gLens)" stroke="#111" stroke-width=".012"'), { dmx: true, ch: 2, kw: ['blinder'] });
  add('follow', 'Verfolger', 'Licht', 'licht', 0.7, 0.45, (w, h) => P([-w / 2, -h * 0.2, w * 0.12, -h / 2, w * 0.12, h / 2, -w / 2, h * 0.2], `fill="url(#gBlack)" ${OL}`) + C(w * 0.36, 0, h * 0.4, 'fill="url(#gLens)" stroke="#111" stroke-width=".015"'), { kw: ['verfolger', 'followspot'] });
  add('lstand', 'Lichtstativ / T-Bar', 'Licht', 'licht', 0.7, 0.7, (w) => [0, 120, 240].map(a => L(0, 0, Math.cos((a - 90) * Math.PI / 180) * w / 2, Math.sin((a - 90) * Math.PI / 180) * w / 2, 'stroke="#333" stroke-width=".045" stroke-linecap="round"')).join('') + C(0, 0, 0.07, 'fill="#999" stroke="#333" stroke-width=".015"'), { kw: ['stativ', 't-bar', 'tbar', 'lichtstativ'] });
  add('spkStand', 'Boxenständer', 'Ton', 'ton', 0.7, 0.7, (w) => [0, 120, 240].map(a => L(0, 0, Math.cos((a - 90) * Math.PI / 180) * w / 2, Math.sin((a - 90) * Math.PI / 180) * w / 2, 'stroke="#1d4ed8" stroke-width=".045" stroke-linecap="round"')).join('') + C(0, 0, 0.07, 'fill="#999" stroke="#333" stroke-width=".015"'), { kw: ['boxenständer', 'boxenstativ', 'lautsprecherstativ', 'lautsprecher stativ', 'stativ', 'box', 'speaker stand'] });
  add('pole', 'Distanzstange', 'Ton', 'ton', 0.2, 0.2, (w) => C(0, 0, w * 0.42, 'fill="#d9dde3" stroke="#333" stroke-width=".02"') + C(0, 0, w * 0.2, 'fill="#6b7280"'), { hz: 1, kw: ['distanzstange', 'distanzrohr', 'spacer pole', 'pole', 'tele pole'] });
  add('lcon', 'Lichtpult mit Fadern', 'Licht', 'licht', 1.0, 0.6, (w, h) => box(w, h, 'url(#gGrey)') + [...Array(8).keys()].map(i => R(-w / 2 + 0.08 + i * (w - 0.16) / 8, h * 0.05, 0.05, h * 0.3, 'fill="#e8eaee"')).join('') + [...Array(8).keys()].map(i => C(-w / 2 + 0.105 + i * (w - 0.16) / 8, -h * 0.22, 0.03, 'fill="#4aa3ff"')).join(''), { kw: ['lichtpult', 'grandma', 'chamsys', 'onyx', 'avolites', 'hog'] });
  add('node', 'DMX-Node / Splitter', 'Licht', 'licht', 0.32, 0.22, (w, h) => box(w, h, 'url(#gGrey)') + sockets(w * 0.9, h * 1.1), { kw: ['node', 'splitter', 'artnet', 'art-net', 'dmx'] });

  // ── Video ──
  add('led', 'LED-Wand', 'Video', 'video', 4, 0.15, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="url(#pLed)" ' + OL), { area: true, z: 1, min: 0.05, kw: ['led-wand', 'led wand', 'ledwall', 'led-panel', 'panel'] });
  add('screen', 'Leinwand', 'Video', 'video', 3, 0.1, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="#fff" stroke="#222" stroke-width=".02"') + R(-w / 2, -h / 2, w, h * 0.35, 'fill="#222"'), { area: true, z: 1, min: 0.05, kw: ['leinwand', 'screen'] });
  add('proj', 'Beamer', 'Video', 'video', 0.5, 0.4, (w, h) => box(w, h, 'url(#gWhite)') + C(0, -h * 0.1, h * 0.22, 'fill="url(#gCone)" stroke="#444" stroke-width=".012"') + R(-w * 0.36, h * 0.18, w * 0.72, h * 0.1, 'fill="#c8ccd2"'), { kw: ['beamer', 'projektor'] });
  add('cam', 'Kamera', 'Video', 'video', 0.55, 0.55, (w) => [0, 120, 240].map(a => L(0, 0, Math.cos((a - 90) * Math.PI / 180) * w / 2, Math.sin((a - 90) * Math.PI / 180) * w / 2, 'stroke="#333" stroke-width=".03" stroke-linecap="round"')).join('') + R(-0.1, -0.2, 0.2, 0.4, `fill="url(#gBlack)" ${OL} rx=".03"`) + C(0, -0.24, 0.07, 'fill="#1b2a44" stroke="#666" stroke-width=".012"'), { kw: ['kamera', 'camera', 'ptz', 'cam'] });
  add('vcon', 'Bildmischer / Switcher', 'Video', 'video', 0.8, 0.5, (w, h) => box(w, h, 'url(#gGrey)') + R(-w / 2 + 0.06, -h / 2 + 0.06, w * 0.55, h * 0.4, 'fill="#12151b" rx=".01"') + [...Array(6).keys()].map(i => R(-w / 2 + 0.07 + i * 0.1, h * 0.2, 0.07, 0.07, 'fill="#4aa3ff"')).join(''), { kw: ['atem', 'switcher', 'bildmischer', 'videopult'] });

  // ── Strom ──
  add('dist', 'Stromverteiler', 'Strom', 'strom', 0.5, 0.35, (w, h) => box(w, h, 'url(#gRed)') + sockets(w * 0.9, h * 1.2) + sockets(w * 0.9, h * 0.1), { kw: ['verteiler', 'powerdistribution', 'stromverteiler', 'unterverteiler'] });
  add('gen', 'Generator / Aggregat', 'Strom', 'strom', 1.2, 0.7, (w, h) => box(w, h, 'url(#gRed)') + R(-w / 2 + 0.08, -h / 2 + 0.08, w * 0.45, h - 0.16, 'fill="#2f343c" rx=".03"') + L(w * 0.1, -h * 0.25, w * 0.4, -h * 0.25, 'stroke="#eee" stroke-width=".03"') + L(w * 0.1, 0, w * 0.4, 0, 'stroke="#eee" stroke-width=".03"'), { kw: ['generator', 'aggregat'] });
  add('cee', 'Einspeisung (CEE)', 'Strom', 'strom', 0.3, 0.3, (w) => C(0, 0, w / 2, 'fill="url(#gRed)" ' + OL) + P(['-0.04,-0.1', '0.06,-0.02', '0.0,0.0', '0.05,0.1', '-0.07,0.01', '0,-0.01'], 'fill="#ffe14a" stroke="#222" stroke-width=".008"'), { kw: ['cee', 'einspeisung', 'wandler'] });

  // ── Truss & Rigging ──
  [[0.5, 'Truss 0,5 m'], [1, 'Truss 1 m'], [1.5, 'Truss 1,5 m'], [2, 'Truss 2 m'], [2.5, 'Truss 2,5 m'], [3, 'Truss 3 m'], [4, 'Truss 4 m']].forEach(([l, n]) => add('tr' + String(l).replace('.', '_'), n, 'Truss & Rigging', 'licht', l, 0.3, truss, { trussLen: l, kw: ['traverse', 'truss'] }));
  add('trC', 'Truss-Ecke 2-Weg', 'Truss & Rigging', 'licht', 0.5, 0.5, () => trussShape(['-.25,-.25', '.25,-.25', '.25,.25', '-.04,.25', '-.04,.04', '-.25,.04']), { kw: ['ecke', 'corner', 'c21'] });
  add('trT', 'Truss-T 3-Weg', 'Truss & Rigging', 'licht', 1, 0.5, () => trussShape(['-.5,-.25', '.5,-.25', '.5,.04', '.145,.04', '.145,.25', '-.145,.25', '-.145,.04', '-.5,.04']), { kw: ['t-stück', '3-weg', 'c31'] });
  add('trX', 'Truss-Kreuz 4-Weg', 'Truss & Rigging', 'licht', 1, 1, () => trussShape(['-.145,-.5', '.145,-.5', '.145,-.145', '.5,-.145', '.5,.145', '.145,.145', '.145,.5', '-.145,.5', '-.145,.145', '-.5,.145', '-.5,-.145', '-.145,-.145']), { kw: ['4-weg', 'kreuz', 'c41'] });
  add('base', 'Bodenplatte', 'Truss & Rigging', 'licht', 0.6, 0.6, (w) => R(-w / 2, -w / 2, w, w, `fill="url(#gMetal)" ${OL} rx=".02"`) + C(0, 0, 0.14, 'fill="none" stroke="#59606b" stroke-width=".03"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => C(x * 0.23, y * 0.23, 0.03, 'fill="#59606b"')).join(''), { kw: ['bodenplatte', 'baseplate'] });
  add('motor', 'Kettenzug', 'Truss & Rigging', 'licht', 0.32, 0.32, (w) => R(-w / 2, -w / 2, w, w, `fill="url(#gRed)" ${OL} rx=".03"`) + C(0, 0, w * 0.26, 'fill="#2f343c" stroke="#111" stroke-width=".012"') + C(0, 0, w * 0.09, 'fill="#c3c8d0"'), { kw: ['kettenzug', 'motor', 'hoist'] });
  add('tower', 'Truss-Tower / Stativ', 'Truss & Rigging', 'licht', 0.8, 0.8, (w) => R(-w / 2, -w / 2, w, w, `fill="none" stroke="#59606b" stroke-width=".04"`) + R(-0.145, -0.145, 0.29, 0.29, `fill="url(#gMetal)" ${OL}`) + L(-0.145, -0.145, 0.145, 0.145, 'stroke="#59606b" stroke-width=".02"') + L(0.145, -0.145, -0.145, 0.145, 'stroke="#59606b" stroke-width=".02"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => L(x * 0.145, y * 0.145, x * w / 2, y * w / 2, 'stroke="#333" stroke-width=".04"')).join(''), { kw: ['tower', 'lift', 'stativ'] });
  add('hang', 'Hängepunkt', 'Truss & Rigging', 'licht', 0.25, 0.25, (w) => C(0, 0, w / 2, 'fill="#fff" stroke="#c22" stroke-width=".04"') + L(-w / 2, 0, w / 2, 0, 'stroke="#c22" stroke-width=".03"') + L(0, -w / 2, 0, w / 2, 'stroke="#c22" stroke-width=".03"'), { pack: false });

  // ── Text ──
  add('text', 'Beschriftung', 'Maße & Text', 'beschr', 1, 0.5, () => '', { text: true, pack: false });

  const MAP = {}; const reindex = () => LIB.forEach(l => { MAP[l.id] = l; }); reindex();
  window.PL = { LIB, MAP, DEFS, add, reindex, h: { R, C, L, P, OL, box, sockets, truss, trussShape } };
})();
