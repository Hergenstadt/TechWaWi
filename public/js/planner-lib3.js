/* Plan-Bibliothek Teil 3 (Beta): CAD-Plan-Stil (flach, linienbetont) + weitere Objekte */
(function () {
  const PLb = window.PL;
  // ───── Plan-Stil: Verläufe/Muster durch flache, technische Füllungen ersetzen ─────
  const flat = c => `<linearGradient x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  const pat = (w, h, inner, rot) => `<pattern width="${w}" height="${h}" patternUnits="userSpaceOnUse"${rot ? ` patternTransform="rotate(${rot})"` : ''}>${inner}</pattern>`;
  const hatch = (bg, ln, gap = 0.2, sw = 0.012, rot = 45) => pat(gap, gap, `<rect width="${gap}" height="${gap}" fill="${bg}"/><path d="M0 0H${gap}" stroke="${ln}" stroke-width="${sw}"/>`, rot);
  const dots = (bg, c, gap = 0.3, r = 0.02) => pat(gap, gap, `<rect width="${gap}" height="${gap}" fill="${bg}"/><circle cx="${gap * .3}" cy="${gap * .3}" r="${r}" fill="${c}"/><circle cx="${gap * .8}" cy="${gap * .75}" r="${r}" fill="${c}"/>`);
  const STYLE = {
    gBlack: flat('#dfe3e8'), gMetal: flat('#ffffff'), gGrey: flat('#c4cad2'), gWhite: flat('#ffffff'), gRed: flat('#ffffff'), gBlue: flat('#e8eef8'), gWood: flat('#f1f1f1'),
    gLens: '<radialGradient><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff"/></radialGradient>',
    gCone: '<radialGradient><stop offset="0" stop-color="#f3f4f6"/><stop offset="1" stop-color="#d3d7dd"/></radialGradient>',
    pPlank: hatch('#ffffff', '#b9bec6', .25, .01, 45), pGrass: dots('#ffffff', '#9fb59a', .5, .018), pHall: pat(1, 1, '<rect width="1" height="1" fill="#ffffff"/>'),
    pTruss: pat(.14, .14, '<path d="M0 0H.14" stroke="#555b66" stroke-width=".014"/>', 45), pTent: hatch('#ffffff', '#d3d6db', .4, .01, 45),
    pLed: pat(.1, .1, '<rect width=".1" height=".1" fill="#2b2f36"/><circle cx=".05" cy=".05" r=".02" fill="#aeb6c4"/>'), pFence: hatch('#ffffff', '#8a909a', .22, .012, 45),
    pAsph: dots('#e7e8ea', '#b5b8bd', .35, .018), pGravel: dots('#f1f1f0', '#c2c0b8', .3, .02), pWater: hatch('#e9f1f7', '#b7cfe0', .3, .012, 0),
    pCrowd: dots('#f4f5f7', '#9aa3b2', .45, .06), pChairs: hatch('#ffffff', '#c7ccd3', .3, .012, 0), pStripe: hatch('#ffffff', '#6b717b', .25, .02, 45), pHaz: hatch('#ffffff', '#222', .22, .035, 45),
    pCurtain: pat(.25, 1, '<rect width=".25" height="1" fill="#ffffff"/><path d="M.06 0V1M.19 0V1" stroke="#8a909a" stroke-width=".012"/>'), pCorr: pat(.12, 1, '<rect width=".12" height="1" fill="#eef0f3"/><path d="M0 0V1" stroke="#9aa1ac" stroke-width=".012"/>'),
    pPark: pat(2.6, 5, '<rect width="2.6" height="5" fill="#f2f2f3"/><path d="M0 0V5M2.6 0V5" stroke="#a8acb3" stroke-width=".05"/>')
  };
  let d = PLb.DEFS;
  Object.keys(STYLE).forEach(id => {
    const re = new RegExp(`<(linearGradient|radialGradient|pattern) id="${id}"[\\s\\S]*?</\\1>`);
    const body = STYLE[id].replace('>', ` id="${id}">`);
    d = re.test(d) ? d.replace(re, body) : d + body;
  });
  PLb.DEFS = d;
  window.PL.DEFS = d;


  const { LIB, MAP, add } = PLb, { R, C, L, P, OL, box, truss } = PLb.h;
  const E = (cx, cy, rx, ry, a = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${a}/>`;
  const T = (x, y, sz, t, a = '') => `<text x="${x}" y="${y}" font-size="${sz}" text-anchor="middle" dominant-baseline="central" font-family="Helvetica,Arial,sans-serif" ${a}>${t}</text>`;
  const ST = (c = '#444', w = 0.012) => `fill="none" stroke="${c}" stroke-width="${w}"`;
  const body = (w, h, f = 'url(#gBlack)') => R(-w / 2, -h / 2, w, h, `fill="${f}" ${OL} rx="${Math.min(w, h) * 0.12}"`);
  const lens = (x, y, r) => C(x, y, r, `fill="#fff" stroke="#333" stroke-width="${Math.max(0.004, r * 0.12)}"`) + C(x, y, r * 0.55, `fill="#cfd3d9" stroke="#333" stroke-width="${Math.max(0.003, r * 0.08)}"`);
  const lbl = (t, sz, a = 'fill="#222"') => T(0, 0, sz, t, a);

  // ───────── Video / Kamera ─────────
  const V = (id, name, w, h, draw, o = {}) => add(id, name, 'Video', 'video', w, h, draw, Object.assign({ cls: 'fix', kw: ['kamera'] }, o));
  V('gopro', 'Action-Cam (GoPro)', 0.12, 0.09, (w, h) => body(w, h) + lens(-w * 0.1, 0, h * 0.3) + R(w * 0.18, -h * 0.28, w * 0.22, h * 0.34, 'fill="#fff" stroke="#333" stroke-width=".004"'), { ic: ['kamera', 'sonstiges', 'zubehör'], hz: 0.06, kg: 0.15, kw: ['gopro', 'action', 'actioncam'] });
  V('goproM', 'Action-Cam mit Halterung', 0.3, 0.12, (w, h) => R(-w / 2, -0.02, w, 0.04, 'fill="url(#gGrey)" ' + OL) + body(0.12, 0.09) + lens(-0.01, 0, 0.026) + L(-w / 2, 0, -0.06, 0, 'stroke="#444" stroke-width=".02"'), { ic: ['kamera', 'sonstiges', 'zubehör'], hz: 0.1, kg: 0.3, kw: ['gopro', 'halterung', 'action'] });
  V('osmo', 'Action-Cam quadratisch (Osmo/Insta)', 0.08, 0.08, (w, h) => body(w, h) + lens(0, 0, w * 0.28) + C(w * 0.3, -h * 0.3, 0.008, 'fill="#333"'), { ic: ['kamera'], hz: 0.06, kg: 0.15, kw: ['osmo', 'dji', 'action'] });
  V('cam360', '360°-Kamera', 0.1, 0.1, (w) => C(0, 0, w / 2, 'fill="url(#gBlack)" ' + OL) + lens(0, -w * 0.18, w * 0.2) + lens(0, w * 0.18, w * 0.2) + L(-w / 2, 0, w / 2, 0, 'stroke="#555" stroke-width=".004" stroke-dasharray=".01 .01"'), { ic: ['kamera'], hz: 0.1, kg: 0.2, kw: ['360', 'insta360'] });
  V('mirrorless', 'Systemkamera (spiegellos)', 0.2, 0.14, (w, h) => body(w, h * 0.7) + R(-w * 0.1, -h * 0.5, w * 0.2, h * 0.15, 'fill="#fff" stroke="#333" stroke-width=".005"') + C(0, h * 0.0, h * 0.32, 'fill="#e1e4e9" stroke="#222" stroke-width=".007"') + C(0, 0, h * 0.2, 'fill="#fff" stroke="#222" stroke-width=".005"'), { ic: ['kamera', 'objektiv'], hz: 0.12, kg: 1, kw: ['systemkamera', 'dslr', 'spiegellos', 'foto'] });
  V('cine', 'Cine-Kamera mit Objektiv', 0.7, 0.3, (w, h) => R(-w / 2, -h / 2, w * 0.45, h, `fill="url(#gBlack)" ${OL} rx=".02"`) + R(-w / 2 + w * 0.45, -h * 0.34, w * 0.5, h * 0.68, `fill="#fff" ${OL} rx=".02"`) + [0.55, 0.68, 0.8].map(k => L(-w / 2 + w * k, -h * 0.34, -w / 2 + w * k, h * 0.34, 'stroke="#555" stroke-width=".006"')).join('') + R(-w * 0.35, -h / 2 - 0.05, w * 0.2, 0.05, 'fill="#ddd" stroke="#333" stroke-width=".005"'), { ic: ['kamera', 'objektiv'], hz: 0.3, kg: 6, kw: ['cine', 'film', 'arri', 'red'] });
  V('tripodCam', 'Kamera auf Stativ', 0.9, 0.9, (w) => [0, 120, 240].map(a => L(0, 0, Math.cos((a - 90) * Math.PI / 180) * w / 2, Math.sin((a - 90) * Math.PI / 180) * w / 2, 'stroke="#222" stroke-width=".025" stroke-linecap="round"')).join('') + C(0, 0, 0.07, 'fill="#fff" stroke="#222" stroke-width=".012"') + body(0.14, 0.28) + C(0, -0.17, 0.045, 'fill="#fff" stroke="#222" stroke-width=".008"'), { ic: ['kamerastativ', 'kamera', 'stativ'], cls: 'stand', hz: 1.6, kg: 8, kw: ['stativ', 'kamera', 'tripod'] });
  V('gimbalCam', 'Kamera auf Gimbal', 0.35, 0.3, (w, h) => R(-0.025, h * 0.1, 0.05, h * 0.4, `fill="url(#gBlack)" ${OL} rx=".02"`) + `<path d="M${-w * 0.4},${h * 0.1} A${w * 0.4},${w * 0.4} 0 0 1 ${w * 0.4},${h * 0.1}" ${ST('#222', 0.025)}/>` + body(0.16, 0.12) + C(0, -0.02, 0.04, 'fill="#fff" stroke="#222" stroke-width=".006"'), { ic: ['gimbal', 'kamera'], hz: 0.4, kg: 4, kw: ['gimbal', 'ronin', 'steadicam'] });
  V('slider', 'Kamera-Slider 1 m', 1.1, 0.25, (w, h) => R(-w / 2, -0.04, w, 0.08, `fill="url(#gGrey)" ${OL}`) + R(-w / 2, 0.04 + 0.02, w, 0.015, 'fill="#444"') + body(0.2, 0.2) + C(0, 0, 0.05, 'fill="#fff" stroke="#222" stroke-width=".006"'), { ic: ['kamera', 'sonstiges', 'zubehör'], hz: 0.3, kg: 5, kw: ['slider', 'schiene'] });
  V('dolly', 'Dolly auf Schiene 4 m', 4, 0.9, (w, h) => [-1, 1].map(s => R(-w / 2, s * 0.3 - 0.02, w, 0.04, 'fill="url(#gGrey)" ' + OL)).join('') + [...Array(Math.round(w / 0.5)).keys()].map(i => L(-w / 2 + 0.25 + i * 0.5, -0.3, -w / 2 + 0.25 + i * 0.5, 0.3, 'stroke="#555" stroke-width=".02"')).join('') + R(-0.4, -0.38, 0.8, 0.76, `fill="#fff" ${OL} rx=".03"`) + C(0, 0, 0.12, 'fill="#e1e4e9" stroke="#222" stroke-width=".012"'), { ic: ['kamera', 'sonstiges', 'zubehör'], area: true, min: 1, hz: 1, kg: 80, kw: ['dolly', 'kamerafahrt', 'schiene'] });
  V('ptzCeil', 'PTZ-Kamera (Decke/Truss)', 0.22, 0.22, (w) => C(0, 0, w / 2, 'fill="#fff" ' + OL) + C(0, 0, w * 0.34, ST('#444', 0.008)) + lens(0, 0, w * 0.18), { ic: ['kamera'], hz: 0.22, kg: 2.5, kw: ['ptz', 'fernsteuerbar'] });
  V('webcam', 'Webcam / Konferenzkamera', 0.15, 0.05, (w, h) => body(w, h) + lens(0, 0, h * 0.28), { ic: ['kamera', 'usb'], hz: 0.05, kg: 0.2, kw: ['webcam', 'konferenz'] });
  V('fieldMon', 'Regie-Monitor 7"', 0.2, 0.13, (w, h) => body(w, h) + R(-w * 0.43, -h * 0.38, w * 0.86, h * 0.76, 'fill="#fff" stroke="#555" stroke-width=".005"') + L(-w * 0.43, -h * 0.38, w * 0.43, h * 0.38, 'stroke="#aaa" stroke-width=".004"'), { ic: ['video', 'hdmi / displayport', 'zubehör', 'sonstiges'], cls: 'fix', hz: 0.13, kg: 0.7, kw: ['monitor', 'regiemonitor', 'sucher'] });
  V('prompter', 'Teleprompter', 0.6, 0.5, (w, h) => R(-w / 2, -h / 2, w, h, `fill="#fff" ${OL} rx=".02"`) + R(-w * 0.4, -h * 0.4, w * 0.8, h * 0.8, 'fill="url(#gBlack)" stroke="#444" stroke-width=".006"') + lens(0, -h * 0.48, 0.04), { ic: ['video', 'sonstiges', 'zubehör'], cls: 'fix', hz: 0.5, kg: 6, kw: ['prompter'] });
  V('vtx', 'Video-Funkstrecke (Sender/Empfänger)', 0.2, 0.12, (w, h) => body(w, h) + L(-w * 0.35, -h * 0.5, -w * 0.35, -h * 0.5 - 0.08, 'stroke="#333" stroke-width=".01"') + L(w * 0.35, -h * 0.5, w * 0.35, -h * 0.5 - 0.08, 'stroke="#333" stroke-width=".01"') + [0, 1, 2].map(i => C(-w * 0.2 + i * w * 0.2, h * 0.15, 0.008, 'fill="#333"')).join(''), { ic: ['funkstrecke', 'video', 'kamera'], cls: 'fix', hz: 0.12, kg: 0.6, kw: ['funk', 'teradek', 'wireless'] });
  V('vmix', 'Bildmischer 8-Kanal', 0.5, 0.35, (w, h) => body(w, h) + R(-w * 0.45, -h * 0.4, w * 0.9, h * 0.28, 'fill="#fff" stroke="#444" stroke-width=".005"') + [...Array(8).keys()].map(i => R(-w * 0.42 + i * w * 0.11, h * 0.02, w * 0.085, h * 0.12, 'fill="#cfd3d9" stroke="#444" stroke-width=".004"')).join('') + R(w * 0.28, h * 0.2, w * 0.14, h * 0.18, 'fill="#cfd3d9" stroke="#444" stroke-width=".004"'), { ic: ['video', 'hdmi / displayport', 'sonstiges', 'zubehör'], cls: 'box', hz: 0.12, kg: 4, kw: ['mischer', 'atem', 'switcher', 'regie'] });
  V('hdmiMat', 'HDMI-Matrix / Verteiler', 0.44, 0.2, (w, h) => body(w, h) + [...Array(8).keys()].map(i => R(-w * 0.4 + i * w * 0.1, -h * 0.3, w * 0.07, h * 0.12, 'fill="#fff" stroke="#444" stroke-width=".004"') + R(-w * 0.4 + i * w * 0.1, h * 0.1, w * 0.07, h * 0.12, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ic: ['hdmi / displayport', 'adapter', 'video', 'zubehör'], cls: 'box', hz: 0.05, kg: 2, kw: ['hdmi', 'matrix', 'splitter', 'verteiler', 'displayport'] });
  V('hdmiExt', 'HDMI-Extender / Konverter', 0.14, 0.09, (w, h) => body(w, h) + R(-w * 0.38, -h * 0.2, w * 0.12, h * 0.4, 'fill="#fff" stroke="#444" stroke-width=".004"') + R(w * 0.26, -h * 0.2, w * 0.12, h * 0.4, 'fill="#fff" stroke="#444" stroke-width=".004"'), { ic: ['hdmi / displayport', 'adapter', 'usb', 'kabel'], cls: 'box', hz: 0.03, kg: 0.3, kw: ['extender', 'konverter', 'adapter', 'hdmi', 'sdi'] });
  V('capture', 'Capture-Box / USB-Hub', 0.12, 0.08, (w, h) => body(w, h) + [0, 1, 2, 3].map(i => R(-w * 0.35 + i * w * 0.19, -h * 0.15, w * 0.14, h * 0.3, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ic: ['usb', 'adapter', 'hdmi / displayport', 'zubehör'], cls: 'box', hz: 0.03, kg: 0.2, kw: ['capture', 'usb', 'hub', 'interface'] });
  V('ingest', 'Ingest-Station (Speicherkarten)', 0.5, 0.35, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gWhite)" ${OL} rx=".02"`) + body(0.28, 0.2) + [0, 1, 2].map(i => R(-0.1 + i * 0.07, -0.05, 0.04, 0.08, 'fill="#fff" stroke="#444" stroke-width=".004"')).join('') + R(w * 0.28, -h * 0.3, 0.1, 0.18, 'fill="#cfd3d9" stroke="#444" stroke-width=".005"'), { ic: ['speicherkarte', 'usb', 'sonstiges', 'zubehör'], cls: 'box', hz: 0.3, kg: 3, kw: ['ingest', 'dit', 'datenwagen', 'speicherkarten', 'backup'] });
  V('ledWall3', 'LED-Wand 6 × 3 m', 6, 0.12, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#pLed)" ${OL}`) + [...Array(Math.round(w / 0.5) - 1).keys()].map(i => L(-w / 2 + (i + 1) * 0.5, -h / 2, -w / 2 + (i + 1) * 0.5, h / 2, 'stroke="#fff" stroke-width=".008"')).join(''), { area: true, z: 1, min: 0.5, ic: ['led-panel', 'video'], cls: 'screen', hz: 3, kg: 450, kw: ['led', 'wand', 'videowand'] });
  V('ledFloor', 'LED-Boden', 3, 3, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#pLed)" ${OL}`) + [...Array(Math.round(w / 0.5) - 1).keys()].map(i => L(-w / 2 + (i + 1) * 0.5, -h / 2, -w / 2 + (i + 1) * 0.5, h / 2, 'stroke="#fff" stroke-width=".008"') + L(-w / 2, -h / 2 + (i + 1) * 0.5, w / 2, -h / 2 + (i + 1) * 0.5, 'stroke="#fff" stroke-width=".008"')).join(''), { area: true, z: 1, min: 0.5, ic: ['led-panel', 'video'], cls: 'screen', hz: 0.1, kg: 150, kw: ['led', 'boden', 'floor', 'tanzfläche'] });
  V('monitor27', 'Bildschirm 27"', 0.62, 0.2, (w, h) => R(-w / 2, -0.015, w, 0.03, `fill="url(#gBlack)" ${OL}`) + R(-0.08, -0.015 - h * 0.7, 0.16, h * 0.7, 'fill="url(#gGrey)" ' + OL), { ic: ['video', 'hdmi / displayport', 'sonstiges'], cls: 'screen', hz: 0.45, kg: 5, kw: ['monitor', 'bildschirm', 'display'] });

  // ───────── Licht ─────────
  const Li = (id, name, w, h, draw, o = {}) => add(id, name, 'Licht', 'licht', w, h, draw, Object.assign({ dmx: true, ch: 16, cls: 'fix', ic: ['scheinwerfer', 'beleuchtung', 'led-panel'] }, o));
  const mhBody = (w, big) => R(-w / 2, -w / 2, w, w, `fill="url(#gBlack)" ${OL} rx=".03"`) + R(-w * 0.5, -w * 0.12, w * 0.16, w * 0.24, 'fill="#fff" stroke="#333" stroke-width=".008"') + R(w * 0.34, -w * 0.12, w * 0.16, w * 0.24, 'fill="#fff" stroke="#333" stroke-width=".008"');
  Li('mhSpot', 'Moving Head Spot 700 W', 0.4, 0.4, (w) => mhBody(w) + lens(0, 0, w * 0.26) + [0, 60, 120].map(a => L(-w * 0.2, 0, w * 0.2, 0, `stroke="#444" stroke-width=".005" transform="rotate(${a})"`)).join(''), { ch: 24, hz: 0.55, kg: 18, kw: ['moving', 'spot', 'mh'] });
  Li('mhBeam', 'Moving Head Beam 230 W', 0.34, 0.34, (w) => mhBody(w) + C(0, 0, w * 0.2, 'fill="#fff" stroke="#222" stroke-width=".008"') + C(0, 0, w * 0.1, 'fill="#222"'), { ch: 20, hz: 0.5, kg: 15, kw: ['moving', 'beam', 'mh'] });
  Li('mhProf', 'Moving Head Profile (CMY)', 0.5, 0.5, (w) => mhBody(w) + lens(0, 0, w * 0.3) + L(-w * 0.3, -w * 0.3, w * 0.3, w * 0.3, 'stroke="#aaa" stroke-width=".004"'), { ch: 32, hz: 0.7, kg: 32, kw: ['moving', 'profile', 'mh', 'cmy'] });
  Li('mhHyb', 'Moving Head Hybrid', 0.42, 0.42, (w) => mhBody(w) + lens(0, 0, w * 0.26) + C(0, 0, w * 0.4, ST('#555', 0.006)), { ch: 28, hz: 0.6, kg: 20, kw: ['moving', 'hybrid', 'mh'] });
  Li('mhWashZ', 'Moving Head Wash (Zoom)', 0.45, 0.45, (w) => mhBody(w) + C(0, 0, w * 0.34, 'fill="#fff" stroke="#222" stroke-width=".008"') + [...Array(7).keys()].map(i => i === 0 ? C(0, 0, w * 0.05, 'fill="#333"') : C(Math.cos(i * Math.PI / 3) * w * 0.18, Math.sin(i * Math.PI / 3) * w * 0.18, w * 0.05, 'fill="#333"')).join(''), { ch: 24, hz: 0.55, kg: 16, kw: ['moving', 'wash', 'mh'] });
  Li('cob', 'COB-Par / Warmweiß', 0.28, 0.28, (w) => C(0, 0, w / 2, 'fill="url(#gBlack)" ' + OL) + C(0, 0, w * 0.34, 'fill="#fff" stroke="#333" stroke-width=".008"') + C(0, 0, w * 0.2, 'fill="#e1e4e9" stroke="#333" stroke-width=".006"'), { ch: 4, hz: 0.3, kg: 4, kw: ['cob', 'par', 'warmweiß'] });
  Li('par2', 'LED-PAR Outdoor IP65', 0.3, 0.3, (w) => C(0, 0, w / 2, 'fill="url(#gBlack)" ' + OL) + C(0, 0, w * 0.4, 'fill="#fff" stroke="#333" stroke-width=".008"') + [...Array(6).keys()].map(i => C(Math.cos(i * Math.PI / 3) * w * 0.22, Math.sin(i * Math.PI / 3) * w * 0.22, w * 0.05, 'fill="#333"')).join('') + T(0, w * 0.52, 0.06, 'IP65', 'fill="#333"'), { ch: 8, hz: 0.3, kg: 5, kw: ['par', 'outdoor', 'ip65'] });
  Li('panelL', 'LED-Flächenleuchte 60 × 60', 0.62, 0.62, (w) => R(-w / 2, -w / 2, w, w, `fill="url(#gBlack)" ${OL} rx=".02"`) + R(-w * 0.42, -w * 0.42, w * 0.84, w * 0.84, 'fill="#fff" stroke="#555" stroke-width=".006"') + L(-w * 0.42, -w * 0.42, w * 0.42, w * 0.42, 'stroke="#ccc" stroke-width=".004"') + L(w * 0.42, -w * 0.42, -w * 0.42, w * 0.42, 'stroke="#ccc" stroke-width=".004"'), { ch: 2, ic: ['led-panel', 'beleuchtung', 'scheinwerfer'], hz: 0.08, kg: 3, kw: ['led', 'panel', 'flächenleuchte', 'videolicht'] });
  Li('panelS', 'LED-Panel Bi-Color 30 × 30', 0.32, 0.32, (w) => R(-w / 2, -w / 2, w, w, `fill="url(#gBlack)" ${OL} rx=".02"`) + R(-w * 0.4, -w * 0.4, w * 0.8, w * 0.8, 'fill="#fff" stroke="#555" stroke-width=".005"') + C(0, 0, w * 0.2, ST('#999', 0.005)), { ch: 2, ic: ['led-panel', 'beleuchtung'], hz: 0.05, kg: 1.2, kw: ['led', 'panel', 'bicolor', 'videolicht'] });
  Li('softbox', 'Softbox / Studiolicht', 0.7, 0.7, (w) => P([-w * 0.2, -w * 0.5, w * 0.2, -w * 0.5, w / 2, w / 2, -w / 2, w / 2], `fill="#fff" ${OL}`) + L(-w * 0.35, 0, w * 0.35, 0, 'stroke="#bbb" stroke-width=".006"') + R(-w * 0.1, -w * 0.62, w * 0.2, w * 0.12, 'fill="url(#gBlack)" stroke="#333" stroke-width=".006"'), { ch: 2, ic: ['beleuchtung', 'led-panel', 'scheinwerfer'], hz: 0.7, kg: 4, kw: ['softbox', 'studio', 'dauerlicht'] });
  Li('tube', 'Pixel-Tube 1 m', 1, 0.08, (w, h) => R(-w / 2, -h / 2, w, h, `fill="#fff" ${OL} rx=".04"`) + [...Array(10).keys()].map(i => C(-w / 2 + (i + 0.5) * w / 10, 0, h * 0.28, 'fill="#cfd3d9" stroke="#444" stroke-width=".004"')).join(''), { ch: 30, area: true, min: 0.3, hz: 0.08, kg: 2, kw: ['tube', 'pixel', 'led-röhre'] });
  Li('strip', 'LED-Bar / Sunstrip 1 m', 1, 0.14, (w, h) => body(w, h) + [...Array(10).keys()].map(i => R(-w / 2 + 0.04 + i * (w - 0.08) / 10, -h * 0.28, (w - 0.08) / 10 - 0.02, h * 0.56, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ch: 12, hz: 0.14, kg: 3.5, kw: ['bar', 'sunstrip', 'led-leiste'] });
  Li('mole4', 'Blinder 4-Lite', 0.6, 0.25, (w, h) => body(w, h) + [0, 1, 2, 3].map(i => C(-w * 0.375 + i * w * 0.25, 0, h * 0.34, 'fill="#fff" stroke="#333" stroke-width=".006"') + C(-w * 0.375 + i * w * 0.25, 0, h * 0.14, 'fill="#cfd3d9"')).join(''), { ch: 4, hz: 0.25, kg: 7, kw: ['blinder', 'molefay', '4-lite'] });
  Li('cyc', 'Cyc-Flood / Asym-Flutlicht', 0.38, 0.3, (w, h) => body(w, h) + P([-w * 0.35, h * 0.3, w * 0.35, h * 0.3, w * 0.2, -h * 0.3, -w * 0.2, -h * 0.3], 'fill="#fff" stroke="#333" stroke-width=".006"'), { ch: 6, hz: 0.3, kg: 6, kw: ['cyc', 'flood', 'asym', 'horizont'] });
  Li('uv', 'UV-Bar / Schwarzlicht', 1, 0.1, (w, h) => body(w, h) + [...Array(8).keys()].map(i => C(-w / 2 + (i + 0.5) * w / 8, 0, h * 0.28, 'fill="#cfd3d9" stroke="#444" stroke-width=".004"')).join('') + T(0, 0, 0.05, 'UV', 'fill="#222"'), { ch: 3, hz: 0.1, kg: 2.5, kw: ['uv', 'schwarzlicht'] });
  Li('scanner', 'Scanner / Spiegelscanner', 0.3, 0.25, (w, h) => body(w, h) + R(-w * 0.3, -h * 0.5 - 0.03, w * 0.6, 0.04, 'fill="#fff" stroke="#333" stroke-width=".006"') + C(0, 0, h * 0.28, 'fill="#fff" stroke="#333" stroke-width=".006"'), { ch: 10, hz: 0.3, kg: 5, kw: ['scanner'] });
  Li('disco', 'Discokugel Ø 50 cm', 0.5, 0.5, (w) => C(0, 0, w / 2, 'fill="#e1e4e9" ' + OL) + [...Array(5).keys()].map(i => `<ellipse cx="0" cy="0" rx="${w / 2}" ry="${w / 2 * (i + 1) / 6}" ${ST('#777', 0.004)}/>`).join('') + [...Array(4).keys()].map(i => `<ellipse cx="0" cy="0" rx="${w / 2 * (i + 1) / 5}" ry="${w / 2}" ${ST('#777', 0.004)}/>`).join(''), { dmx: false, hz: 0.5, kg: 4, kw: ['disco', 'spiegelkugel', 'kugel'] });
  Li('effect', 'Effekt-Scheinwerfer (Derby)', 0.3, 0.3, (w) => C(0, 0, w / 2, 'fill="url(#gBlack)" ' + OL) + [...Array(8).keys()].map(i => L(0, 0, Math.cos(i * Math.PI / 4) * w * 0.42, Math.sin(i * Math.PI / 4) * w * 0.42, 'stroke="#555" stroke-width=".008"')).join('') + C(0, 0, w * 0.1, 'fill="#fff" stroke="#333" stroke-width=".005"'), { ch: 8, hz: 0.3, kg: 3, kw: ['effekt', 'derby'] });
  Li('lantern', 'Papierlaterne / Chinaball Ø 60', 0.6, 0.6, (w) => C(0, 0, w / 2, 'fill="#fff" ' + OL) + `<ellipse cx="0" cy="0" rx="${w / 2}" ry="${w * 0.2}" ${ST('#888', 0.005)}/><ellipse cx="0" cy="0" rx="${w * 0.2}" ry="${w / 2}" ${ST('#888', 0.005)}/>`, { dmx: false, ic: ['beleuchtung', 'sonstiges'], hz: 0.6, kg: 0.5, kw: ['laterne', 'chinaball'] });
  Li('lightDesk', 'Lichtpult (Konsole)', 1.2, 0.7, (w, h) => body(w, h) + R(-w * 0.46, -h * 0.4, w * 0.92, h * 0.34, 'fill="#fff" stroke="#444" stroke-width=".005"') + [...Array(16).keys()].map(i => R(-w * 0.43 + i * w * 0.0555, h * 0.02, w * 0.035, h * 0.3, 'fill="#cfd3d9" stroke="#444" stroke-width=".003"')).join('') + [...Array(8).keys()].map(i => C(-w * 0.4 + i * w * 0.115, h * 0.4, 0.018, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { dmx: false, cls: 'box', hz: 0.2, kg: 25, ic: ['beleuchtung', 'sonstiges', 'zubehör'], kw: ['lichtpult', 'grandma', 'konsole', 'chamsys', 'avolites'] });
  Li('lightWing', 'Lichtpult klein (Fader-Wing)', 0.5, 0.3, (w, h) => body(w, h) + [...Array(10).keys()].map(i => L(-w * 0.42 + i * w * 0.093, -h * 0.35, -w * 0.42 + i * w * 0.093, h * 0.35, 'stroke="#555" stroke-width=".008"') + R(-w * 0.44 + i * w * 0.093, -h * 0.05 + (i % 3) * 0.02, w * 0.045, h * 0.1, 'fill="#fff" stroke="#444" stroke-width=".003"')).join(''), { dmx: false, cls: 'box', hz: 0.1, kg: 5, ic: ['beleuchtung', 'sonstiges', 'zubehör'], kw: ['wing', 'fader', 'lichtpult'] });
  Li('dmxSplit', 'DMX-Splitter / Opto', 0.22, 0.12, (w, h) => body(w, h) + [...Array(6).keys()].map(i => C(-w * 0.36 + i * w * 0.145, 0, 0.013, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { dmx: false, cls: 'box', hz: 0.05, kg: 1, ic: ['kabel', 'adapter', 'zubehör', 'beleuchtung'], kw: ['dmx', 'splitter', 'opto'] });

  // Nebel & Effekte
  const F = (id, name, w, h, draw, o = {}) => add(id, name, 'Nebel & Effekte', 'licht', w, h, draw, Object.assign({ dmx: true, ch: 2, cls: 'fix', ic: ['beleuchtung', 'sonstiges', 'zubehör'] }, o));
  const nozzle = (x, y, r = 0.04) => C(x, y, r, 'fill="#fff" stroke="#333" stroke-width=".008"') + C(x, y, r * 0.45, 'fill="#333"');
  F('hazer', 'Hazer (Dauerhaze)', 0.5, 0.35, (w, h) => body(w, h) + nozzle(-w * 0.25, 0, 0.07) + R(w * 0.02, -h * 0.28, w * 0.34, h * 0.56, 'fill="#fff" stroke="#444" stroke-width=".005"') + [0, 1, 2, 3].map(i => L(w * 0.06 + i * w * 0.08, -h * 0.2, w * 0.06 + i * w * 0.08, h * 0.2, 'stroke="#888" stroke-width=".006"')).join(''), { hz: 0.35, kg: 11, kw: ['hazer', 'haze', 'dunst'] });
  F('hazerCase', 'Hazer im Flightcase', 0.7, 0.5, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gGrey)" ${OL} rx=".02"`) + body(w * 0.7, h * 0.6) + nozzle(-w * 0.22, 0, 0.08) + T(w * 0.18, 0, 0.08, 'HAZE', 'fill="#333"'), { hz: 0.5, kg: 25, cls: 'box', kw: ['hazer', 'haze', 'case'] });
  F('fogger', 'Nebelmaschine 1500 W', 0.45, 0.28, (w, h) => body(w, h) + nozzle(-w * 0.32, 0, 0.05) + [...Array(5).keys()].map(i => L(w * 0.0 + i * 0.05, -h * 0.28, i * 0.05, h * 0.28, 'stroke="#888" stroke-width=".006"')).join(''), { hz: 0.28, kg: 9, kw: ['nebel', 'fog', 'nebelmaschine'] });
  F('fogLow', 'Low-Fog / Bodennebler', 0.8, 0.5, (w, h) => body(w, h) + nozzle(-w * 0.34, 0, 0.07) + [...Array(3).keys()].map(i => `<path d="M${w * 0.0 + i * 0.08},-0.1q0.04,-0.06 0.08,0t0.08,0" ${ST('#666', 0.008)}/>`).join('') + [...Array(3).keys()].map(i => `<path d="M${w * 0.0 + i * 0.08},0.08q0.04,-0.06 0.08,0t0.08,0" ${ST('#666', 0.008)}/>`).join(''), { hz: 0.5, kg: 30, kw: ['low fog', 'bodennebel', 'bodennebler'] });
  F('fogJet', 'Fog-Jet / Nebelkanone', 0.8, 0.35, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gBlack)" ${OL} rx=".04"`) + C(-w * 0.38, 0, h * 0.34, 'fill="#fff" stroke="#333" stroke-width=".008"') + C(-w * 0.38, 0, h * 0.18, 'fill="#cfd3d9" stroke="#333" stroke-width=".006"'), { hz: 0.35, kg: 20, kw: ['jet', 'nebelkanone', 'fog'] });
  F('co2', 'CO₂-Jet', 0.14, 0.14, (w) => C(0, 0, w / 2, 'fill="url(#gBlack)" ' + OL) + C(0, 0, w * 0.28, 'fill="#fff" stroke="#333" stroke-width=".006"') + T(0, 0, 0.04, 'CO₂', 'fill="#333"'), { ch: 1, hz: 0.25, kg: 3, kw: ['co2', 'jet'] });
  F('bubble', 'Seifenblasenmaschine', 0.35, 0.25, (w, h) => body(w, h) + C(-w * 0.1, 0, h * 0.34, 'fill="#fff" stroke="#333" stroke-width=".006"') + [-1, 0, 1].map(i => C(w * 0.2, i * 0.05, 0.02, 'fill="none" stroke="#666" stroke-width=".005"')).join(''), { ch: 1, hz: 0.3, kg: 4, kw: ['bubble', 'seifenblasen'] });
  F('snow', 'Schneemaschine', 0.4, 0.3, (w, h) => body(w, h) + [...Array(6).keys()].map(i => `<path d="M${-w * 0.2 + i * w * 0.08},${-h * 0.15}l0.02,0.04m-0.02,0l0.02,-0.04" ${ST('#666', 0.005)}/>`).join('') + C(-w * 0.28, 0, h * 0.2, 'fill="#fff" stroke="#333" stroke-width=".006"'), { ch: 1, hz: 0.3, kg: 8, kw: ['schnee', 'snow'] });
  F('confetti', 'Konfetti-Shooter', 0.12, 0.12, (w) => C(0, 0, w / 2, 'fill="#fff" ' + OL) + C(0, 0, w * 0.28, 'fill="#cfd3d9" stroke="#333" stroke-width=".005"'), { ch: 1, hz: 0.5, kg: 2, kw: ['konfetti', 'streamer'] });
  F('fan', 'Ventilator / Windmaschine', 0.5, 0.2, (w, h) => body(w, h) + C(-w * 0.1, 0, h * 0.4, 'fill="#fff" stroke="#333" stroke-width=".006"') + [0, 60, 120].map(a => `<ellipse cx="${-w * 0.1}" cy="0" rx="${h * 0.36}" ry="${h * 0.07}" fill="#cfd3d9" stroke="#444" stroke-width=".004" transform="rotate(${a} ${-w * 0.1} 0)"/>`).join(''), { ch: 1, hz: 0.45, kg: 12, kw: ['ventilator', 'wind', 'fan'] });

  // ───────── Ton (Ergänzungen) ─────────
  const A = (id, name, w, h, draw, o = {}) => add(id, name, 'Ton', 'ton', w, h, draw, Object.assign({ cls: 'box', ic: ['lautsprecher', 'audio'] }, o));
  A('topS', 'Kompakt-Top 8"', 0.3, 0.25, (w, h) => P([-w / 2, h / 2, w / 2, h / 2, w * 0.36, -h / 2, -w * 0.36, -h / 2], `fill="url(#gBlack)" ${OL}`) + C(0, h * 0.1, w * 0.2, 'fill="#fff" stroke="#333" stroke-width=".008"') + C(0, -h * 0.28, 0.02, 'fill="#fff" stroke="#333" stroke-width=".005"'), { hz: 0.4, kg: 10, kw: ['top', '8', 'kompakt'] });
  A('topL', 'Top 15" / 2-Wege', 0.45, 0.38, (w, h) => P([-w / 2, h / 2, w / 2, h / 2, w * 0.36, -h / 2, -w * 0.36, -h / 2], `fill="url(#gBlack)" ${OL}`) + C(0, h * 0.12, w * 0.27, 'fill="#fff" stroke="#333" stroke-width=".008"') + C(0, -h * 0.28, 0.03, 'fill="#fff" stroke="#333" stroke-width=".005"'), { hz: 0.7, kg: 28, kw: ['top', '15', 'topteil'] });
  A('floorM', 'Bodenmonitor 12"', 0.55, 0.35, (w, h) => P([-w / 2, h / 2, w / 2, h / 2, w * 0.4, -h / 2, -w * 0.4, -h / 2], `fill="url(#gBlack)" ${OL}`) + C(0, h * 0.05, h * 0.3, 'fill="#fff" stroke="#333" stroke-width=".008"'), { hz: 0.35, kg: 15, kw: ['monitor', 'wedge', 'bodenmonitor'] });
  A('subCard', 'Cardioid-Sub 2 × 18"', 0.6, 1.2, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gBlack)" ${OL} rx=".02"`) + C(0, -h * 0.22, w * 0.36, 'fill="#fff" stroke="#333" stroke-width=".008"') + C(0, h * 0.22, w * 0.36, 'fill="#fff" stroke="#333" stroke-width=".008"'), { hz: 0.55, kg: 90, kw: ['sub', 'cardioid', '18'] });
  A('headAmp', 'Kopfhörer-Verteiler', 0.22, 0.12, (w, h) => body(w, h) + [...Array(4).keys()].map(i => C(-w * 0.3 + i * w * 0.2, 0, 0.018, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ic: ['kopfhörer', 'audio'], hz: 0.05, kg: 1, kw: ['kopfhörer', 'headphone', 'verstärker'] });
  A('intercom', 'Intercom-Station + Beltpacks', 0.45, 0.3, (w, h) => body(w, h) + R(-w * 0.4, -h * 0.35, w * 0.45, h * 0.7, 'fill="#fff" stroke="#444" stroke-width=".004"') + [0, 1].map(i => R(w * 0.12 + i * 0.1, -h * 0.25, 0.08, h * 0.5, 'fill="#cfd3d9" stroke="#444" stroke-width=".004"')).join(''), { ic: ['funkstrecke', 'kopfhörer', 'audio'], hz: 0.1, kg: 3, kw: ['intercom', 'headset', 'beltpack', 'kommunikation'] });
  A('ampRack', 'Endstufen-Rack 12 HE', 0.6, 0.9, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gBlack)" ${OL} rx=".02"`) + [...Array(6).keys()].map(i => R(-w * 0.4, -h * 0.4 + i * h * 0.13, w * 0.8, h * 0.1, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ic: ['audio', 'sonstiges', 'zubehör'], hz: 0.9, kg: 70, kw: ['endstufe', 'amp', 'rack'] });
  A('micSet', 'Mikrofon-Set Drums', 0.6, 0.6, (w) => [[-0.2, -0.15], [0.1, -0.2], [0.22, 0.05], [-0.1, 0.2], [0, 0]].map(([x, y]) => C(x, y, 0.035, 'fill="#fff" stroke="#333" stroke-width=".008"') + L(x, y, x * 1.5, y * 1.5, 'stroke="#333" stroke-width=".008"')).join(''), { cls: 'fix', ic: ['mikrofon', 'mikrofonstativ', 'audio'], hz: 1, kg: 5, kw: ['mikrofon', 'drum', 'set'] });

  // ───────── Strom (Ergänzungen) ─────────
  const S = (id, name, w, h, draw, o = {}) => add(id, name, 'Strom & Netz', 'strom', w, h, draw, Object.assign({ cls: 'box', ic: ['strom', 'kabel', 'adapter', 'akku'] }, o));
  S('reel', 'Kabeltrommel', 0.45, 0.45, (w) => C(0, 0, w / 2, 'fill="#fff" ' + OL) + C(0, 0, w * 0.34, ST('#555', 0.008)) + C(0, 0, w * 0.1, 'fill="#cfd3d9" stroke="#333" stroke-width=".006"') + [0, 60, 120].map(a => L(-w * 0.34, 0, w * 0.34, 0, `stroke="#777" stroke-width=".006" transform="rotate(${a})"`)).join(''), { hz: 0.45, kg: 12, kw: ['kabeltrommel', 'trommel'] });
  S('pdu', 'Verteilerleiste / PDU', 0.5, 0.08, (w, h) => body(w, h) + [...Array(6).keys()].map(i => C(-w * 0.4 + i * w * 0.16, 0, h * 0.28, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { hz: 0.05, kg: 1.5, kw: ['verteiler', 'leiste', 'steckdosen'] });
  S('powerSt', 'Powerstation / Akku-Generator', 0.45, 0.28, (w, h) => body(w, h) + R(-w * 0.4, -h * 0.35, w * 0.35, h * 0.35, 'fill="#fff" stroke="#444" stroke-width=".004"') + [0, 1, 2].map(i => C(w * 0.1 + i * 0.07, h * 0.1, 0.02, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ic: ['akku', 'powerbank', 'strom'], hz: 0.3, kg: 18, kw: ['powerstation', 'ecoflow', 'akku', 'batterie'] });
  S('charger', 'Ladestation (Akkus/Ladegeräte)', 0.8, 0.5, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gWhite)" ${OL} rx=".02"`) + [...Array(6).keys()].map(i => R(-w * 0.42 + i * w * 0.14, -h * 0.3, w * 0.1, h * 0.35, 'fill="#cfd3d9" stroke="#444" stroke-width=".005"') + C(-w * 0.37 + i * w * 0.14, h * 0.28, 0.012, 'fill="#333"')).join(''), { ic: ['ladegerät', 'akku / ladegerät', 'akku', 'powerbank'], hz: 0.2, kg: 5, kw: ['ladestation', 'ladegerät', 'akku', 'laden'] });
  S('pbank', 'Powerbank-Station', 0.4, 0.25, (w, h) => body(w, h) + [0, 1, 2].map(i => R(-w * 0.38 + i * w * 0.26, -h * 0.28, w * 0.2, h * 0.56, 'fill="#fff" stroke="#444" stroke-width=".005"') + L(-w * 0.34 + i * w * 0.26, 0, -w * 0.24 + i * w * 0.26, 0, 'stroke="#888" stroke-width=".006"')).join(''), { ic: ['powerbank', 'akku', 'usb'], hz: 0.1, kg: 3, kw: ['powerbank', 'usb', 'akku'] });
  S('battCart', 'Akku-Wagen (V-Mount)', 0.6, 0.45, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gGrey)" ${OL} rx=".02"`) + [...Array(4).keys()].map(i => R(-w * 0.4 + i * w * 0.2, -h * 0.25, w * 0.16, h * 0.5, 'fill="#fff" stroke="#444" stroke-width=".005"')).join('') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => C(x * w * 0.44, y * h * 0.44, 0.02, 'fill="#333"')).join(''), { ic: ['akku', 'akku / ladegerät', 'ladegerät'], hz: 0.8, kg: 40, kw: ['akku', 'wagen', 'v-mount', 'anton'] });
  S('usbHub', 'USB-Ladehub', 0.2, 0.1, (w, h) => body(w, h) + [...Array(6).keys()].map(i => R(-w * 0.4 + i * w * 0.14, -h * 0.15, w * 0.1, h * 0.3, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { ic: ['usb', 'ladegerät', 'powerbank', 'adapter'], hz: 0.04, kg: 0.5, kw: ['usb', 'hub', 'lade'] });

  // ───────── Stative & Zubehör ─────────
  const Z = (id, name, w, h, draw, o = {}) => add(id, name, 'Stative & Zubehör', 'licht', w, h, draw, Object.assign({ cls: 'stand' }, o));
  const tri = (w, c = '#222') => [0, 120, 240].map(a => L(0, 0, Math.cos((a - 90) * Math.PI / 180) * w / 2, Math.sin((a - 90) * Math.PI / 180) * w / 2, `stroke="${c}" stroke-width=".022" stroke-linecap="round"`)).join('');
  Z('lstand2', 'Lichtstativ', 1, 1, (w) => tri(w) + C(0, 0, 0.05, 'fill="#fff" stroke="#222" stroke-width=".01"'), { ic: ['lichtstativ', 'stativ'], hz: 3, kg: 6, kw: ['lichtstativ', 'stativ'] });
  Z('lstandT', 'Lichtstativ mit T-Bar', 1.6, 1.2, (w) => tri(1.1) + L(-w / 2 + 0.1, 0, w / 2 - 0.1, 0, 'stroke="#222" stroke-width=".05"') + C(0, 0, 0.05, 'fill="#fff" stroke="#222" stroke-width=".01"'), { ic: ['lichtstativ', 'stativ'], hz: 3.5, kg: 12, kw: ['t-bar', 'lichtstativ', 'galgen'] });
  Z('boomS', 'Galgenstativ / Boom', 1.4, 1, (w) => tri(1) + L(0, 0, w * 0.5, 0, 'stroke="#222" stroke-width=".035"') + C(w * 0.5, 0, 0.05, 'fill="#fff" stroke="#222" stroke-width=".01"') + C(-w * 0.1, 0, 0.06, 'fill="#cfd3d9" stroke="#222" stroke-width=".01"'), { ic: ['lichtstativ', 'mikrofonstativ', 'stativ'], hz: 3, kg: 9, kw: ['boom', 'galgen', 'ausleger'] });
  Z('tvStand', 'Monitor-/TV-Stativ', 1, 0.8, (w) => R(-w / 2, -0.05, w, 0.1, `fill="url(#gGrey)" ${OL}`) + L(0, 0, 0, -0.35, 'stroke="#222" stroke-width=".05"') + R(-0.45, -0.38, 0.9, 0.06, `fill="url(#gBlack)" ${OL}`), { ic: ['stativ', 'sonstiges', 'video'], hz: 1.6, kg: 20, kw: ['tv', 'monitor', 'stativ', 'rollständer'] });
  Z('cstand', 'C-Stand / Flag-Stativ', 1, 1, (w) => tri(w, '#333') + C(0, 0, 0.04, 'fill="#fff" stroke="#222" stroke-width=".01"') + L(0, 0, 0.5, 0, 'stroke="#333" stroke-width=".03"') + C(0.5, 0, 0.04, 'fill="#fff" stroke="#222" stroke-width=".01"'), { ic: ['stativ', 'lichtstativ', 'sonstiges'], hz: 2.5, kg: 8, kw: ['c-stand', 'cstand', 'flag'] });
  Z('micStandB', 'Mikrofonstativ mit Galgen', 0.8, 0.8, (w) => tri(w * 0.9, '#333') + L(0, 0, 0.35, -0.12, 'stroke="#333" stroke-width=".02"') + C(0.35, -0.12, 0.03, 'fill="#fff" stroke="#222" stroke-width=".008"'), { ic: ['mikrofonstativ', 'stativ'], hz: 1.8, kg: 3, kw: ['mikrofonstativ', 'galgen'] });
  Z('caseStack', 'Case-Stapel / Flightcases', 1.2, 0.8, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gGrey)" ${OL} rx=".02"`) + R(-w / 2 + 0.06, -h / 2 + 0.06, w - 0.12, h - 0.12, 'fill="none" stroke="#fff" stroke-width=".015"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => C(x * (w / 2 - 0.1), y * (h / 2 - 0.1), 0.025, 'fill="#fff" stroke="#222" stroke-width=".006"')).join(''), { area: true, z: 1, min: 0.4, pack: false, cls: 'box', hz: 1, kg: 0, kw: ['case', 'flightcase', 'lager'] });
  Z('cableTray', 'Kabelkanal / Kabelwanne 3 m', 3, 0.3, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gGrey)" ${OL} rx=".02"`) + [...Array(Math.round(w / 0.5)).keys()].map(i => L(-w / 2 + 0.25 + i * 0.5, -h / 2, -w / 2 + 0.25 + i * 0.5, h / 2, 'stroke="#fff" stroke-width=".01"')).join(''), { area: true, z: 1, min: 0.5, ic: ['kabel', 'zubehör', 'sonstiges'], cls: 'box', hz: 0.1, kg: 6, way: 1, kw: ['kabelkanal', 'kabelbrücke', 'wanne'] });


  // ───────── Traversen (generiert, mit Anschlusspunkten für Einrasten) ─────────
  // Maße/Gewichte sind Richtwerte (Hersteller unterschiedlich).
  const PROF = {
    F24: { n: 'F24 (leicht)', a: 0.2, kgm: 2.0, lens: [0.5, 1, 2, 3] },
    F33: { n: 'F33 Trio', a: 0.29, kgm: 3.6, lens: [0.5, 1, 2, 3] },
    F34: { n: 'F34', a: 0.29, kgm: 5.5, lens: [0.25, 0.5, 0.71, 1, 1.5, 2, 2.5, 3, 4] },
    F44: { n: 'F44', a: 0.4, kgm: 8, lens: [0.5, 1, 1.5, 2, 2.5, 3, 4] },
    F54: { n: 'F54', a: 0.52, kgm: 13, lens: [0.5, 1, 2, 3, 4] },
    LAD: { n: 'Ladder', a: 0.29, kgm: 2.8, lens: [1, 2, 3], ladder: true }
  };
  const fmt = n => String(n).replace('.', ',');
  const rotP = (x, y, d) => { const r = d * Math.PI / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };
  const tcat = k => 'Traverse ' + PROF[k].n;
  // Strecken-Teil aus Rechtecken (Block + Arme): Umriss ohne Innenlinien
  const armsDraw = (a, e, arms) => w => '';
  Object.keys(PROF).forEach(k => {
    const pf = PROF[k], a = pf.a, cat = tcat(k);
    pf.lens.forEach(len => add(`t_${k}_${len}`, `${pf.n} ${fmt(len)} m`, cat, 'licht', len, a,
      (w, h) => pf.ladder ? R(-w / 2, -h / 2, w, 0.05, `fill="url(#gMetal)" ${OL}`) + R(-w / 2, h / 2 - 0.05, w, 0.05, `fill="url(#gMetal)" ${OL}`) + [...Array(Math.max(2, Math.round(w / 0.3)) + 1).keys()].map(i => L(-w / 2 + i * w / Math.max(2, Math.round(w / 0.3)), -h / 2, -w / 2 + i * w / Math.max(2, Math.round(w / 0.3)), h / 2, 'stroke="#555" stroke-width=".02"')).join('') : truss(w, h),
      { tw: 1, cls: 'truss', prof: k, hz: a, kgm: pf.kgm, kg: Math.round(pf.kgm * len * 10) / 10, cp: [[-len / 2, 0, 180], [len / 2, 0, 0]], kw: ['traverse', 'truss', k.toLowerCase(), fmt(len)], ic: ['traverse', 'truss', 'rigging'] }));
    if (pf.ladder) return;
    const e = a * 0.75, bk = (arms) => {
      // Bounding-Box aus Block (a×a) und Armen (0=+x, 90=+y, 180=-x, 270=-y)
      let x0 = -a / 2, x1 = a / 2, y0 = -a / 2, y1 = a / 2;
      arms.forEach(d => { if (d === 0) x1 = a / 2 + e; if (d === 180) x0 = -a / 2 - e; if (d === 90) y1 = a / 2 + e; if (d === 270) y0 = -a / 2 - e; });
      return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    };
    const piece = (id, name, arms, kgf) => {
      const b = bk(arms);
      const rects = [[-a / 2, -a / 2, a, a]].concat(arms.map(d => d === 0 ? [a / 2, -a / 2, e, a] : d === 180 ? [-a / 2 - e, -a / 2, e, a] : d === 90 ? [-a / 2, a / 2, a, e] : [-a / 2, -a / 2 - e, a, e]));
      const cp = arms.map(d => { const [px, py] = rotP(a / 2 + e, 0, d); return [px - b.cx, py - b.cy, d]; });
      add(id, name, cat, 'licht', b.w, b.h, () => {
        const g = `transform="translate(${-b.cx} ${-b.cy})"`;
        return `<g ${g}>` + rects.map(r => R(r[0], r[1], r[2], r[3], `fill="url(#gMetal)" ${OL}`)).join('') + rects.map(r => R(r[0] + 0.006, r[1] + 0.006, r[2] - 0.012, r[3] - 0.012, 'fill="url(#gMetal)"')).join('') +
          rects.map(r => R(r[0], r[1], r[2], r[3], 'fill="url(#pTruss)" opacity=".7"')).join('') + L(-a / 2, -a / 2, a / 2, a / 2, 'stroke="#555" stroke-width=".012"') + L(a / 2, -a / 2, -a / 2, a / 2, 'stroke="#555" stroke-width=".012"') + '</g>';
      }, { tw: 1, cls: 'truss', prof: k, hz: a, kg: Math.round(pf.kgm * (a + e * arms.length) * 1.4 * 10) / 10, cp, kw: ['traverse', 'truss', k.toLowerCase(), name.toLowerCase()], ic: ['traverse', 'truss', 'rigging'] });
    };
    piece(`c21_${k}`, `${pf.n} Ecke 90° (C21)`, [0, 90]);
    piece(`c31_${k}`, `${pf.n} T-Stück (C31)`, [0, 90, 180]);
    piece(`c41_${k}`, `${pf.n} Kreuz (C41)`, [0, 90, 180, 270]);
    [[1.5, 'R 1,5 m'], [2, 'R 2 m'], [3, 'R 3 m']].forEach(([R0, nm]) => {
      if (k !== 'F34' && k !== 'F44' && R0 === 3) return;
      add(`arc_${k}_${R0}`, `${pf.n} Bogen 90° ${nm}`, cat, 'licht', R0, R0, (w, h) => {
        const Ro = w, Ri = w - a, cx = -w / 2, cy = h / 2;
        return `<path d="M${cx + Ro},${cy} A${Ro},${Ro} 0 0 0 ${cx},${cy - Ro} L${cx},${cy - Ri} A${Ri},${Ri} 0 0 1 ${cx + Ri},${cy} Z" fill="url(#gMetal)" ${OL}/>` +
          `<path d="M${cx + Ro},${cy} A${Ro},${Ro} 0 0 0 ${cx},${cy - Ro} L${cx},${cy - Ri} A${Ri},${Ri} 0 0 1 ${cx + Ri},${cy} Z" fill="url(#pTruss)" opacity=".7"/>` +
          `<path d="M${cx + Ro - a / 2},${cy} A${Ro - a / 2},${Ro - a / 2} 0 0 0 ${cx},${cy - Ro + a / 2}" ${ST('#555', 0.01)}/>`;
      }, { tw: 1, cls: 'truss', prof: k, hz: a, kg: Math.round(pf.kgm * R0 * 1.57 * 10) / 10, cp: [[-R0 / 2 + (R0 - a / 2), R0 / 2, 90], [-R0 / 2, R0 / 2 - (R0 - a / 2), 180]], kw: ['traverse', 'bogen', 'arc', k.toLowerCase()], ic: ['traverse', 'truss', 'rigging'] });
    });
    [[3], [4], [6]].forEach(([D]) => {
      if (D === 6 && k !== 'F34' && k !== 'F44') return; if (D === 4 && k === 'F24') return;
      add(`ring_${k}_${D}`, `${pf.n} Kreis Ø ${D} m`, cat, 'licht', D, D, (w) => C(0, 0, w / 2 - a / 2, `fill="none" stroke="#c3c8d0" stroke-width="${a}"`) + C(0, 0, w / 2, ST('#1d2026', 0.012)) + C(0, 0, w / 2 - a, ST('#1d2026', 0.012)) + C(0, 0, w / 2 - a / 2, `fill="none" stroke="url(#pTruss)" stroke-width="${a}"`), { tw: 1, cls: 'truss', prof: k, hz: a, kg: Math.round(pf.kgm * Math.PI * (D - a) * 10) / 10, cp: [], kw: ['traverse', 'kreis', 'ring', k.toLowerCase()], ic: ['traverse', 'truss', 'rigging'] });
    });
  });
  // 3-Punkt-Traverse 3 m (Trio): im Site-Plan die einzige Traverse in der Bibliothek
  add('tr3p', 'Traverse 3-Punkt 3 m', 'Truss & Rigging', 'licht', 3, 0.29, truss, { tw: 1, cls: 'truss', prof: 'F33', trussLen: 3, hz: 0.29, kgm: 3.6, kg: 10.8, cp: [[-1.5, 0, 180], [1.5, 0, 0]], kw: ['traverse', 'truss', '3-punkt', 'trio', 'dreipunkt', 'f33'], ic: ['traverse', 'truss', 'rigging'] });
  add('tr4p', 'Traverse 4-Punkt 3 m', 'Truss & Rigging', 'licht', 3, 0.29, truss, { tw: 1, cls: 'truss', prof: 'F34', trussLen: 3, hz: 0.29, kgm: 4.6, kg: 13.8, cp: [[-1.5, 0, 180], [1.5, 0, 0]], kw: ['traverse', 'truss', '4-punkt', 'vierpunkt', 'f34'], ic: ['traverse', 'truss', 'rigging'] });
  // Rigging-Zubehör
  const RG = (id, name, w, h, draw, o = {}) => add(id, name, 'Rigging & Hängepunkte', 'licht', w, h, draw, Object.assign({ cls: 'box' }, o));
  RG('hoist05', 'Kettenzug 500 kg', 0.34, 0.34, (w) => R(-w / 2, -w / 2, w, w, `fill="#fff" ${OL} rx=".02"`) + C(0, 0, w * 0.28, 'fill="#e1e4e9" stroke="#222" stroke-width=".008"') + C(0, 0, w * 0.08, 'fill="#222"'), { cls: 'hoist', hz: 0.45, kg: 28, cap: 500, ic: ['rigging', 'traverse', 'sonstiges'], kw: ['kettenzug', 'motor', 'hoist', '500'] });
  RG('hoist1', 'Kettenzug 1000 kg', 0.4, 0.4, (w) => R(-w / 2, -w / 2, w, w, `fill="#fff" ${OL} rx=".02"`) + C(0, 0, w * 0.28, 'fill="#e1e4e9" stroke="#222" stroke-width=".008"') + C(0, 0, w * 0.08, 'fill="#222"'), { cls: 'hoist', hz: 0.55, kg: 45, cap: 1000, ic: ['rigging', 'traverse', 'sonstiges'], kw: ['kettenzug', 'motor', 'hoist', '1000'] });
  RG('hoistH', 'Handkettenzug', 0.28, 0.28, (w) => C(0, 0, w / 2, 'fill="#fff" ' + OL) + C(0, 0, w * 0.3, ST('#333', 0.01)) + L(0, w * 0.3, 0, w * 0.6, 'stroke="#333" stroke-width=".01" stroke-dasharray=".02 .02"'), { cls: 'hoist', hz: 0.4, kg: 15, cap: 500, ic: ['rigging', 'sonstiges'], kw: ['handkettenzug', 'hand'] });
  RG('hoistCtl', 'Motorsteuerung', 0.5, 0.35, (w, h) => body(w, h) + [...Array(8).keys()].map(i => C(-w * 0.38 + (i % 4) * w * 0.25, -h * 0.15 + Math.floor(i / 4) * h * 0.3, 0.018, 'fill="#fff" stroke="#444" stroke-width=".004"')).join(''), { hz: 0.3, kg: 15, ic: ['rigging', 'strom', 'sonstiges'], kw: ['motorsteuerung', 'steuerung', 'kettenzugsteuerung'] });
  RG('rigPt', 'Hängepunkt Decke/Dach', 0.26, 0.26, (w) => C(0, 0, w / 2, 'fill="#fff" stroke="#b01e1e" stroke-width=".018"') + L(-w / 2, 0, w / 2, 0, 'stroke="#b01e1e" stroke-width=".014"') + L(0, -w / 2, 0, w / 2, 'stroke="#b01e1e" stroke-width=".014"'), { pack: false, cls: 'hoist', hz: 0.05, kw: ['hängepunkt', 'rigpoint', 'anschlagpunkt'] });
  RG('shackle', 'Schäkel / Rundschlinge (Satz)', 0.2, 0.2, (w) => C(0, 0, w / 2, ST('#222', 0.02)) + C(0, w * 0.3, w * 0.12, 'fill="#cfd3d9" stroke="#222" stroke-width=".008"'), { cls: 'box', hz: 0.2, kg: 1, ic: ['rigging', 'zubehör', 'sonstiges'], kw: ['schäkel', 'rundschlinge', 'anschlag'] });
  RG('clamp', 'Halbkupplung / Clamp (Satz)', 0.14, 0.14, (w) => C(0, 0, w / 2, 'fill="#fff" ' + OL) + C(0, 0, w * 0.25, ST('#222', 0.012)) + L(-w / 2, 0, w / 2, 0, 'stroke="#222" stroke-width=".01"'), { cls: 'box', hz: 0.1, kg: 0.5, ic: ['rigging', 'zubehör', 'sonstiges'], kw: ['halbkupplung', 'clamp', 'koppler'] });
  RG('sTower', 'Stahl-Tower / Lift-Tower', 1.2, 1.2, (w) => R(-w / 2, -w / 2, w, w, `fill="none" stroke="#333" stroke-width=".03"`) + R(-0.2, -0.2, 0.4, 0.4, `fill="url(#gMetal)" ${OL}`) + L(-0.2, -0.2, 0.2, 0.2, 'stroke="#555" stroke-width=".012"') + L(0.2, -0.2, -0.2, 0.2, 'stroke="#555" stroke-width=".012"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => L(x * 0.2, y * 0.2, x * w / 2, y * w / 2, 'stroke="#333" stroke-width=".02"') + C(x * w / 2, y * w / 2, 0.06, 'fill="#fff" stroke="#222" stroke-width=".012"')).join(''), { cls: 'tower', hz: 6, kg: 250, tw: 1, cp: [], ic: ['rigging', 'traverse', 'stativ'], kw: ['tower', 'lift', 'stahl'] });
  RG('baseP', 'Bodenplatte Truss', 0.6, 0.6, (w) => R(-w / 2, -w / 2, w, w, `fill="url(#gMetal)" ${OL} rx=".02"`) + R(-0.145, -0.145, 0.29, 0.29, 'fill="none" stroke="#444" stroke-width=".012"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => C(x * 0.23, y * 0.23, 0.03, 'fill="#444"')).join(''), { cls: 'base', hz: 0.02, kg: 12, ic: ['rigging', 'traverse', 'zubehör'], kw: ['bodenplatte', 'baseplate'] });

  // ───── Farben der Symbole in dezente Grautöne überführen (Sicherheitszeichen behalten Farbe) ─────
  const KEEP = new Set(['escape', 'aid', 'extinguisher', 'north', 'hang', 'front']);
  const grey = (hex, fillMode) => {
    let h = hex.slice(1); if (h.length === 3) h = h.replace(/./g, m => m + m);
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    let l = (0.299 * r + 0.587 * g + 0.114 * b) / 255; l = fillMode ? 0.3 + 0.7 * l : Math.min(0.45, l);
    const v = Math.round(l * 255).toString(16).padStart(2, '0'); return '#' + v + v + v;
  };
  PLb.LIB.forEach(l => {
    if (KEEP.has(l.id) || l.text) return;
    const orig = l.draw;
    l.draw = (w, h) => orig(w, h).replace(/(fill|stroke)="(#[0-9a-fA-F]{3,6})"/g, (m, a, c) => `${a}="${grey(c, a === 'fill')}"`);
  });


  // ───────── Gebäude: Türen, Fenster, Treppe (rasten in Wänden ein) ─────────
  const BG = (id, name, w, h, draw, o = {}) => add(id, name, 'Gebäude (Wände, Türen)', 'gelaende', w, h, draw, Object.assign({ pack: false, wi: true, min: 0.2 }, o));
  const gap = (w, h) => R(-w / 2, -h / 2, w, h, 'fill="#fff" stroke="none"');
  const jambs = (w, h) => L(-w / 2, -h / 2, -w / 2, h / 2, 'stroke="#111" stroke-width=".03"') + L(w / 2, -h / 2, w / 2, h / 2, 'stroke="#111" stroke-width=".03"');
  BG('doorA', 'Tür einflügelig 0,9 m', 0.9, 0.24, (w, h) => gap(w, h) + jambs(w, h) + L(-w / 2, 0, -w / 2, -w, 'stroke="#111" stroke-width=".035"') + `<path d="M${-w / 2},${-w} A${w},${w} 0 0 1 ${w / 2},0" ${ST('#555', 0.015)}/>`, { kw: ['tür', 'door'] });
  BG('doorD', 'Doppeltür 1,8 m', 1.8, 0.24, (w, h) => gap(w, h) + jambs(w, h) + [-1, 1].map(sg => L(sg * w / 2, 0, sg * w / 2, -w / 2, 'stroke="#111" stroke-width=".035"') + `<path d="M${sg * w / 2},${-w / 2} A${w / 2},${w / 2} 0 0 ${sg > 0 ? 0 : 1} 0,0" ${ST('#555', 0.015)}/>`).join(''), { kw: ['tür', 'doppeltür', 'flügeltür'] });
  BG('doorS', 'Schiebetür 1,2 m', 1.2, 0.24, (w, h) => gap(w, h) + jambs(w, h) + R(-w / 2, -h * 0.5, w * 0.55, h * 0.35, 'fill="#fff" stroke="#111" stroke-width=".02"') + L(-w / 2, 0, w / 2, 0, 'stroke="#888" stroke-width=".01" stroke-dasharray=".05 .04"'), { kw: ['schiebetür'] });
  BG('doorG', 'Tor / Rolltor 3 m', 3, 0.3, (w, h) => gap(w, h) + jambs(w, h) + L(-w / 2, 0, w / 2, 0, 'stroke="#111" stroke-width=".02" stroke-dasharray=".12 .06"'), { kw: ['tor', 'rolltor', 'garage'] });
  BG('win1', 'Fenster 1,2 m', 1.2, 0.24, (w, h) => gap(w, h) + jambs(w, h) + [-0.3, 0, 0.3].map(k => L(-w / 2, h * k, w / 2, h * k, 'stroke="#111" stroke-width=".015"')).join(''), { kw: ['fenster', 'window'] });
  BG('win2', 'Fensterband 2,4 m', 2.4, 0.24, (w, h) => gap(w, h) + jambs(w, h) + [-0.3, 0, 0.3].map(k => L(-w / 2, h * k, w / 2, h * k, 'stroke="#111" stroke-width=".015"')).join('') + [1, 2, 3].map(i => L(-w / 2 + i * w / 4, -h / 2, -w / 2 + i * w / 4, h / 2, 'stroke="#111" stroke-width=".02"')).join(''), { kw: ['fenster', 'fensterband'] });
  BG('stairB', 'Treppe 1,2 × 3 m', 1.2, 3, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="#fff" ' + OL) + [...Array(Math.round(h / 0.28) - 1).keys()].map(i => L(-w / 2, -h / 2 + (i + 1) * h / Math.round(h / 0.28), w / 2, -h / 2 + (i + 1) * h / Math.round(h / 0.28), 'stroke="#333" stroke-width=".012"')).join('') + L(0, h / 2 - 0.2, 0, -h / 2 + 0.3, 'stroke="#111" stroke-width=".02"') + P([-0.1, -h / 2 + 0.45, 0, -h / 2 + 0.25, 0.1, -h / 2 + 0.45], 'fill="#111"'), { wi: false, area: true, z: 1, min: 0.6, stair: true, kw: ['treppe', 'stairs'] });
  // Treppenformen: gerade, L (Viertelpodest) und U (Wendepodest). Eigenschaften am Objekt: sf ('l' | 'u'), sm (gespiegelt), sw (Laufbreite in m).
  // Geometrie in lokalen Plan-Koordinaten (x rechts, y unten, oben = −y); z ist der Anteil der Gesamthöhe (0 = unten, 1 = oben).
  const STAIR = {
    geo(o) {
      const w = +o.w || 1, h = +o.h || 1, sf = o.sf; if (sf !== 'l' && sf !== 'u') return null;
      const m = o.sm ? -1 : 1; let rw = +o.sw > 0 ? +o.sw : Math.min(1.2, (sf === 'u' ? w / 2 - .05 : Math.min(w, h) / 2));
      rw = Math.max(.5, Math.min(rw, sf === 'u' ? w / 2 : w - .3, h - .3)); if (!(rw >= .5) || h - rw < .3 || (sf === 'l' && w - rw < .3) || (sf === 'u' && w < 2 * rw)) return null;
      const X = (a, b) => m > 0 ? [a, b] : [-b, -a], F = [], Lm = [];
      if (sf === 'l') {
        const l1 = h - rw, l2 = w - rw, zl = l1 / (l1 + l2), [a, b] = X(-w / 2, -w / 2 + rw), [c, d] = X(-w / 2 + rw, w / 2);
        F.push({ x0: a, x1: b, y0: -h / 2 + rw, y1: h / 2, dx: 0, dy: -1, za: 0, zb: zl }); Lm.push({ x0: a, x1: b, y0: -h / 2, y1: -h / 2 + rw, z: zl });
        F.push({ x0: c, x1: d, y0: -h / 2, y1: -h / 2 + rw, dx: m, dy: 0, za: zl, zb: 1 });
      } else {
        const [a, b] = X(-w / 2, -w / 2 + rw), [c, d] = X(w / 2 - rw, w / 2), [e, f] = X(-w / 2, w / 2);
        F.push({ x0: a, x1: b, y0: -h / 2 + rw, y1: h / 2, dx: 0, dy: -1, za: 0, zb: .5 }); Lm.push({ x0: e, x1: f, y0: -h / 2, y1: -h / 2 + rw, z: .5 });
        F.push({ x0: c, x1: d, y0: -h / 2 + rw, y1: h / 2, dx: 0, dy: 1, za: .5, zb: 1 });
      }
      return { flights: F, lands: Lm, rw };
    },
    // Höhe (Anteil 0..1) an lokaler Stelle, null = nicht auf der Treppe
    zAt(o, lx, ly) {
      const g = STAIR.geo(o); if (!g) return null; let best = null;
      g.lands.forEach(q => { if (lx >= q.x0 && lx <= q.x1 && ly >= q.y0 && ly <= q.y1) best = Math.max(best == null ? 0 : best, q.z); });
      g.flights.forEach(q => { if (lx < q.x0 || lx > q.x1 || ly < q.y0 || ly > q.y1) return; const u = q.dy ? (q.dy < 0 ? (q.y1 - ly) / (q.y1 - q.y0) : (ly - q.y0) / (q.y1 - q.y0)) : (q.dx > 0 ? (lx - q.x0) / (q.x1 - q.x0) : (q.x1 - lx) / (q.x1 - q.x0)); best = Math.max(best == null ? 0 : best, q.za + (q.zb - q.za) * Math.max(0, Math.min(1, u))); });
      return best;
    },
    svg(o) {
      const g = STAIR.geo(o); if (!g) return null; let s = '';
      g.lands.forEach(q => { s += R(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 'fill="#fff" ' + OL); });
      g.flights.forEach(q => {
        const len = q.dy ? q.y1 - q.y0 : q.x1 - q.x0, n = Math.max(2, Math.round(len / .28)); s += R(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 'fill="#fff" ' + OL);
        for (let i = 1; i < n; i++) { const t = i / n; s += q.dy ? L(q.x0, q.y0 + t * (q.y1 - q.y0), q.x1, q.y0 + t * (q.y1 - q.y0), 'stroke="#333" stroke-width=".012"') : L(q.x0 + t * (q.x1 - q.x0), q.y0, q.x0 + t * (q.x1 - q.x0), q.y1, 'stroke="#333" stroke-width=".012"'); }
        const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, hl = len / 2 - .15;
        if (q.dy) { const a = cy - q.dy * hl, b = cy + q.dy * hl; s += L(cx, a, cx, b, 'stroke="#111" stroke-width=".02"') + P([cx - .1, b - q.dy * .2, cx, b, cx + .1, b - q.dy * .2], 'fill="#111"'); }
        else { const a = cx - q.dx * hl, b = cx + q.dx * hl; s += L(a, cy, b, cy, 'stroke="#111" stroke-width=".02"') + P([b - q.dx * .2, cy - .1, b, cy, b - q.dx * .2, cy + .1], 'fill="#111"'); }
      });
      return s;
    }
  };
  window.PLSTAIR = STAIR;
  BG('lift', 'Aufzug 1,6 × 1,6 m', 1.6, 1.6, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="#fff" ' + OL) + L(-w / 2, -h / 2, w / 2, h / 2, 'stroke="#333" stroke-width=".015"') + L(w / 2, -h / 2, -w / 2, h / 2, 'stroke="#333" stroke-width=".015"'), { wi: false, area: true, z: 1, min: 0.8, kw: ['aufzug', 'lift'] });
  BG('shaft', 'Schacht / Durchbruch', 1, 1, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="#fff" ' + OL) + L(-w / 2, -h / 2, w / 2, h / 2, 'stroke="#111" stroke-width=".02"') + L(w / 2, -h / 2, -w / 2, h / 2, 'stroke="#111" stroke-width=".02"'), { wi: false, area: true, z: 1, min: 0.3, kw: ['schacht', 'durchbruch'] });
  BG('room', 'Raum (Boden, anhebbar)', 4, 4, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="rgba(59,130,246,.07)" stroke="#3b82f6" stroke-width=".02" stroke-dasharray=".12 .08"'), { wi: false, area: true, z: 1, min: 0.5, kw: ['raum'] });
  BG('wall115', 'Leichtbauwand 0,12 m', 4, 0.12, (w, h) => R(-w / 2, -h / 2, w, h, 'fill="#cfd3d9" ' + OL), { wi: false, area: true, z: 1, min: 0.1, kw: ['wand', 'leichtbau', 'trockenbau'] });


  // ───────── Allgemeine Vorlagen (für Inventar-Artikel ohne passendes Symbol) ─────────
  const GV = (id, name, w, h, draw, o = {}) => add(id, name, 'Vorlagen (allgemein)', 'notiz', w, h, draw, Object.assign({ gen: true, area: true, min: 0.05, cls: 'box', hz: 0.3 }, o));
  const code = t => t ? T(0, 0, 0.3, esc2(t), 'fill="#222" font-weight="700"') : '';
  const esc2 = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const fitT = (w, h, t) => { const n = Math.max(1, String(t).length), sz = Math.min(h * 0.5, w * 0.8 / n * 1.6); return T(0, 0, sz, esc2(t), 'fill="#222" font-weight="700"'); };
  GV('gBox', 'Gerät (Rechteck)', 0.5, 0.35, (w, h, t) => R(-w / 2, -h / 2, w, h, `fill="url(#gBlack)" ${OL} rx="${Math.min(w, h) * 0.08}"`) + R(-w / 2 + Math.min(w, h) * 0.1, -h / 2 + Math.min(w, h) * 0.1, w - Math.min(w, h) * 0.2, h - Math.min(w, h) * 0.2, 'fill="#fff" stroke="#555" stroke-width=".006"') + (t ? fitT(w * 0.8, h * 0.8, t) : ''));
  GV('gSmall', 'Kleinteil / Zubehör', 0.2, 0.15, (w, h, t) => R(-w / 2, -h / 2, w, h, `fill="#fff" ${OL} rx="${Math.min(w, h) * 0.12}"`) + (t ? fitT(w, h, t) : L(-w * 0.3, 0, w * 0.3, 0, 'stroke="#777" stroke-width=".006"')));
  GV('gRound', 'Gerät (rund)', 0.4, 0.4, (w, h, t) => E(0, 0, w / 2, h / 2, `fill="url(#gBlack)" ${OL}`) + E(0, 0, w * 0.36, h * 0.36, 'fill="#fff" stroke="#555" stroke-width=".006"') + (t ? fitT(w * 0.6, h * 0.6, t) : ''));
  // Adapter / Kupplungen (klein, Draufsicht)
  const pin = (x, y, r) => C(x, y, r, 'fill="#fff" stroke="#222" stroke-width=".004"') + C(x, y, r * 0.4, 'fill="#333"');
  S('adXlr', 'XLR-Adapter / Kupplung', 0.14, 0.045, (w, h) => R(-w * 0.3, -h * 0.34, w * 0.6, h * 0.68, 'fill="url(#gGrey)" ' + OL + ' rx=".004"') + C(-w * 0.34, 0, h * 0.5, 'fill="#fff" ' + OL) + C(w * 0.34, 0, h * 0.5, 'fill="#fff" ' + OL) + pin(-w * 0.34, 0, h * 0.3) + pin(w * 0.34, 0, h * 0.3), { min: 0.03, hz: 0.02, kg: 0.05, kw: ['xlr', 'kupplung', 'gender', 'klinke', 'speakon'] });
  S('adDmx', 'DMX-Adapter 3↔5-pol', 0.12, 0.05, (w, h) => R(-w * 0.28, -h * 0.34, w * 0.56, h * 0.68, 'fill="url(#gGrey)" ' + OL + ' rx=".004"') + C(-w * 0.34, 0, h * 0.4, 'fill="#fff" ' + OL) + C(w * 0.34, 0, h * 0.55, 'fill="#fff" ' + OL) + pin(-w * 0.34, 0, h * 0.24) + pin(w * 0.34, 0, h * 0.36), { min: 0.03, hz: 0.02, kg: 0.05, kw: ['dmx', 'adapter', '5-pol', '3-pol'] });
  S('adCee', 'Strom-Adapter (CEE / Schuko)', 0.16, 0.09, (w, h) => body(w, h, 'url(#gGrey)') + C(-w * 0.28, 0, h * 0.3, 'fill="#fff" stroke="#333" stroke-width=".005"') + pin(-w * 0.28, 0, h * 0.14) + R(w * 0.08, -h * 0.3, w * 0.3, h * 0.6, 'fill="#fff" stroke="#333" stroke-width=".005" rx=".004"'), { min: 0.03, hz: 0.04, kg: 0.3, kw: ['cee', 'schuko', 'powercon', 'adapter', 'stromadapter'] });
  S('adGen', 'Adapter allgemein', 0.1, 0.04, (w, h) => R(-w * 0.3, -h * 0.28, w * 0.6, h * 0.56, 'fill="url(#gGrey)" ' + OL + ' rx=".003"') + C(-w * 0.34, 0, h * 0.42, 'fill="#fff" ' + OL) + C(w * 0.34, 0, h * 0.42, 'fill="#fff" ' + OL), { min: 0.03, hz: 0.02, kg: 0.05, kw: ['adapter', 'übergang', 'reduzierung'] });
  GV('gLong', 'Länglich (Leiste/Kabel/Stativ)', 1, 0.12, (w, h, t) => R(-w / 2, -h / 2, w, h, `fill="url(#gGrey)" ${OL} rx="${h * 0.3}"`) + (t ? fitT(w * 0.8, h, t) : ''));
  GV('gCase', 'Case / Koffer', 0.8, 0.5, (w, h, t) => R(-w / 2, -h / 2, w, h, `fill="url(#gGrey)" ${OL} rx=".02"`) + R(-w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, 'fill="none" stroke="#fff" stroke-width=".012"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => C(x * (w / 2 - 0.08), y * (h / 2 - 0.08), 0.02, 'fill="#fff" stroke="#222" stroke-width=".005"')).join('') + (t ? fitT(w * 0.6, h * 0.5, t) : ''));
  GV('gFlat', 'Flachgerät (Display/Panel)', 0.7, 0.1, (w, h, t) => R(-w / 2, -h / 2, w, h, `fill="url(#gBlack)" ${OL}`) + (t ? fitT(w * 0.8, h * 3, t) : ''));


  // ───────── Pipeline: Inventar-Artikel -> Plan-Symbol (Regeln, Reihenfolge = Priorität) ─────────
  const NOAD = /hdmi|displayport|usb|sdi|thunderbolt/, AG = re => ({ test: t => !NOAD.test(t) && re.test(t) });
  const RULES = [
    [AG(/dmx.{0,12}adapter|adapter.{0,12}dmx|5.?pol.{0,15}3.?pol|3.?pol.{0,15}5.?pol/), 'adDmx'],
    [AG(/(xlr|klinke|speakon|jack|cinch|bnc).{0,20}(adapter|kupplung|gender|changer|übergang)|(adapter|kupplung|gender|changer|übergang).{0,20}(xlr|klinke|speakon|jack|cinch|bnc)/), 'adXlr'],
    [AG(/(cee|schuko|powercon|stromadapter|steckdosenadapter|kaltger).{0,20}(adapter|kupplung)|(adapter|kupplung).{0,20}(cee|schuko|powercon|strom|kaltger)/), 'adCee'],
    [AG(/adapter|kupplung|gender ?changer|übergangs?stück|reduzier/), 'adGen'],
    [/gopro|hero ?\d|action.?cam|osmo action|insta360 (x|one|go)/, 'gopro'], [/360.?(grad|°)?.?kamera|insta360|theta/, 'cam360'],
    [/gimbal|ronin|\brs ?[234]\b|crane|steadicam/, 'gimbalCam'], [/slider/, 'slider'], [/dolly|kamerawagen/, 'dolly'], [/prompter/, 'prompter'], [/ptz/, 'ptzCeil'], [/webcam|brio|konferenzkamera/, 'webcam'],
    [/kamerastativ|fluid ?kopf|tripod|stativ.*(kamera|video)|(kamera|video).*stativ/, 'tripodCam'],
    [/cine|alexa|komodo|c[35]00|fx[69]\b|burano|ursa|venice|epic|raptor/, 'cine'], [/camcorder|schulterkamera|pxw|hxr|nx5|\beng\b/, 'camE'],
    [/\ba7|\ba6\d|\br[3-8]\b|\bz[5-9]\b|\beos\b|lumix|\bgh\d|\bfx3|systemkamera|dslr|spiegellos|mirrorless/, 'mirrorless'],
    [/objektiv|lens|\d+ ?mm ?f ?\d/, 'gRound'], [/fieldmonitor|field monitor|sucher|atomos|regiemonitor/, 'fieldMon'],
    [/atem|bildmischer|videomischer|switcher|roland v-\d|vmix/, 'vmix'], [/matrix|splitter|verteiler.*hdmi|hdmi.*verteiler/, 'hdmiMat'], [/extender|konverter|converter|\bsdi\b|adapter.*hdmi|hdmi.*adapter/, 'hdmiExt'],
    [/capture|cam ?link|usb.?hub|\bhub\b/, 'capture'], [/speicherkarte|sd.?karte|cfexpress|cfast|ssd|card reader|kartenleser/, 'gSmall'],
    [/beamer|projektor|projector/, 'proj'], [/led.?(wand|wall|modul)|videowall/, 'ledP'], [/\btv\b|fernseher|monitor|bildschirm|display/, 'monitor27'],
    [/moving.*(beam)|beam.*moving|sharpy|\bbeam\b/, 'mhBeam'], [/moving.*(wash)|wash.*moving|zoom wash/, 'mhWashZ'], [/moving.*(profile|profil)|profile.*moving|cmy/, 'mhProf'], [/moving|\bmh\b|spot.*(\d{3}) ?w|robe|martin mac|clay paky/, 'mhSpot'],
    [/\bcob\b/, 'cob'], [/par.*(ip ?6\d|outdoor)|outdoor.*par/, 'par2'], [/\bpar\b|par ?\d|led.?par|wash(?!er)/, 'par'], [/led.?panel|flächenleuchte|videolicht|panel|aputure|nanlite|godox/, 'panelL'],
    [/softbox/, 'softbox'], [/pixel.?(tube|röhre)|tube/, 'tube'], [/led.?bar|leiste|sunstrip|\bbar\b/, 'strip'], [/blinder|molefay/, 'mole4'], [/strobe|blitz/, 'strobe'], [/fresnel|stufenlinse/, 'fresnel'],
    [/profil|ellipsoidal|source ?four|etc /, 'profile'], [/cyc|flood|flutlicht/, 'cyc'], [/\buv\b|schwarzlicht/, 'uv'], [/scanner/, 'scanner'], [/discokugel|spiegelkugel/, 'disco'],
    [/haze|hazer|dunst/, 'hazer'], [/low.?fog|bodennebel/, 'fogLow'], [/nebel|fog/, 'fogger'], [/co2/, 'co2'], [/seifenblasen|bubble/, 'bubble'], [/schnee/, 'snow'], [/konfetti/, 'confetti'], [/ventilator|windmaschine/, 'fan'], [/laser/, 'laser'],
    [/lichtpult|grandma|chamsys|avolites|onyx|light ?desk/, 'lightDesk'], [/dmx.*(splitter|node|art)|art-?net|opto/, 'dmxSplit'], [/dimmer/, 'dimmer'],
    [/subwoofer|\bsub\b|sub ?\d{2}|18.?(sub|zoll)/, 'sub'], [/line.?array/, 'array'], [/säulen|column|\bpowerstick|evac/, 'column'], [/bodenmonitor|wedge|monitor.*(12|15)|floor monitor/, 'floorM'],
    [/lautsprecher|speaker|\btop\b|\brcf\b|\bjbl\b|nexo|d ?& ?b|l-acoustics|yamaha dxr|\bbox\b|\beon\b|\bsrx\b|\bart ?\d/, 'topS'],
    [/mischpult|mixer|x32|m32|sq-?\d|cl5|ql\d|qu-?\d|dlive|avantis|\bwing\b|\bxr ?18|ui ?\d{2}/, 'mixD'], [/stagebox|s16|dl16|dl32|\bdante\b/, 'stagebox'],
    [/in.?ear|iem|\bew ?g|funk(strecke|mikro)|wireless|axient|ulx|qlx|sennheiser ew|shure sl/, 'wlrack'], [/kopfhörer|headphone|headset/, 'headAmp'], [/di.?box/, 'di'], [/endstufe|poweramp|verstärker|\bamp\b/, 'ampRack'], [/audio.?interface|focusrite|scarlett|motu|rme/, 'capture'],
    [/mikrofonstativ|mic.?stand|galgenstativ.*mikro/, 'micStandB'], [/mikrofon|\bmic\b|sm ?5[78]|beta ?\d|e ?8\d\d|akg|neumann|rode|condenser|kondensator/, 'mic'],
    [/kettenzug|hoist|chain ?hoist|lodestar|\bcm\b.*kette/, 'hoist05'], [/motorsteuerung|hoist.?control/, 'hoistCtl'], [/traverse|truss|\bf[23456][34]\b|\bf24\b/, '__truss'], [/bodenplatte|base ?plate/, 'baseP'],
    [/tv.?stativ|rollwagen|monitorständer/, 'tvStand'], [/galgen|boom/, 'boomS'], [/c.?stand/, 'cstand'], [/lichtstativ|stativ|stand\b|ständer/, 'lstand2'],
    [/schäkel|rundschlinge|anschlagmittel|spanngurt/, 'shackle'], [/halbkupplung|clamp|koppler|haken/, 'clamp'],
    [/powerstation|ecoflow|bluetti|jackery/, 'powerSt'], [/powerbank/, 'pbank'], [/ladegerät|ladestation|charger|ladegeraet/, 'charger'], [/akku|battery|v-?mount|gold ?mount|anton|\bnp-?f/, 'gSmall'],
    [/kabeltrommel|trommel/, 'reel'], [/steckdosenleiste|verteilerleiste|mehrfachsteckdose/, 'pdu'], [/generator|aggregat|stromerzeuger/, 'gen'], [/\busv\b|\bups\b/, 'usv'], [/stromverteiler|verteiler|powerlock|cee|schuko/, 'dist'], [/switch|router|access ?point|wlan|netzwerk/, 'switch'],
    [/flightcase|case|koffer|box.*transport|\brack\b/, 'gCase'],
    [/kabel|cable|adapter|usb|hdmi|displayport|xlr|klinke|speakon/, 'gLong']
  ];
  const CATFB = [[/^cases?$/, 'gCase'], [/^adapter/, 'adGen'], [/kamera/, 'mirrorless'], [/objektiv/, 'gRound'], [/lautsprecher/, 'topS'], [/scheinwerfer|beleuchtung/, 'par'], [/led-panel/, 'panelL'], [/mischpult/, 'mixD'], [/mikrofon/, 'mic'], [/funk/, 'wlrack'], [/audio/, 'topS'], [/stativ/, 'lstand2'], [/gimbal/, 'gimbalCam'], [/kopfh/, 'headAmp'], [/lade|akku|powerbank/, 'charger'], [/speicher/, 'gSmall'], [/strom/, 'dist'], [/kabel|adapter|usb|hdmi/, 'gLong']];
  const TRL = [0.25, 0.5, 0.71, 1, 1.5, 2, 2.5, 3, 4];
  PLb.classify = (name, cat) => {
    const t = String(name || '').toLowerCase(), c = String(cat || '').toLowerCase(); let id = null, hit = RULES.find(r => r[0].test(t));
    if (hit) id = hit[1]; else { const f = CATFB.find(r => r[0].test(c)); id = f ? f[1] : 'gBox'; hit = null; }
    let w, h;
    if (id === '__truss') {
      const pf = (t.match(/f(24|33|34|44|54)\b/) || [])[1], prof = pf ? 'F' + pf : 'F34', mm = t.match(/(\d+[,.]?\d*)\s*m\b/), len = mm ? parseFloat(mm[1].replace(',', '.')) : 3;
      const near = TRL.concat([5]).reduce((b, v) => Math.abs(v - len) < Math.abs(b - len) ? v : b, 3);
      id = /ecke|corner|c21/.test(t) ? 'c21_' + prof : /\bt-?st|c31/.test(t) ? 'c31_' + prof : /kreuz|c41/.test(t) ? 'c41_' + prof : /bogen|arc/.test(t) ? 'arc_' + prof + '_2' : /kreis|ring/.test(t) ? 'ring_' + prof + '_3' : 't_' + prof + '_' + near;
      if (!MAP[id]) id = 't_F34_3';
    }
    // Maße aus dem Namen (z. B. "60x60 cm", "1,2 x 0,8 m")
    const dm = t.match(/(\d+[,.]?\d*)\s*[x×]\s*(\d+[,.]?\d*)\s*(cm|m)\b/);
    if (dm && MAP[id] && MAP[id].gen) { const k = dm[3] === 'cm' ? 0.01 : 1; w = parseFloat(dm[1].replace(',', '.')) * k; h = parseFloat(dm[2].replace(',', '.')) * k; }
    return { base: id, w, h, auto: true, matched: !!hit };
  };

  // Reihenfolge der Kategorien
  const TC = Object.keys(PROF).map(tcat);
  PLb.ORDER_SITE = ['Bühne', 'Gelände & Gebäude', 'Gebäude (Wände, Türen)', 'Möbel & Gastro', 'Ton', 'Licht', 'Nebel & Effekte', 'Video', 'Strom & Netz', 'Stative & Zubehör', 'Truss & Rigging'].concat(TC, ['Rigging & Hängepunkte', 'Vorlagen (allgemein)', 'Personen & Marker', 'Maße & Text']);
  PLb.ORDER_TRUSS = ['Truss & Rigging'].concat(TC, ['Rigging & Hängepunkte', 'Licht', 'Nebel & Effekte', 'Video', 'Ton', 'Strom & Netz', 'Stative & Zubehör', 'Bühne', 'Gebäude (Wände, Türen)', 'Personen & Marker', 'Maße & Text']);
  // Alte Traversen bleiben für bestehende Pläne und Truss-Pläne erhalten, erscheinen aber nicht mehr in der Site-Plan-Bibliothek
  LIB.forEach(l => { if (l.id !== 'tr3p' && l.id !== 'tr4p' && (l.cls === 'truss' || l.trussLen || /^tr[0-9A-Z_]/.test(l.id) || ['ladder', 'goal', 'trRing'].includes(l.id))) l.siteHid = true; });
  PLb.reindex();
  window.PL.DEFS = PLb.DEFS;
})();
