// Zubehör für Schubladen-Einlagen: Typen mit Maßen (mm), Draufsicht (Canvas) und grobes 3D-Modell (three.js).
// Maße: l = Länge (liegt entlang der langen Seite der Aussparung), b = Breite, h = Höhe.
(function () {
  const K = {
    hm: { n: 'Handmikro (Funk)', l: 270, b: 52, h: 52, c: '#3b4452', rx: /hand|ew ?1|ew ?3|ew ?5|skm|funkmik|\bmikro|mic\b|sm ?58|e ?835|e ?935|beta ?58/i },
    bp: { n: 'Taschensender', l: 82, b: 64, h: 24, c: '#1b1c1f', rx: /taschen|bodypack|\bsk ?\d|beltpack/i },
    lav: { n: 'Lavalier/Headset', l: 60, b: 40, h: 15, c: '#202124', rx: /lavalier|ansteck|headset|me ?2|me ?3|me ?4/i },
    cl: { n: 'Mikroklemme', l: 60, b: 32, h: 34, c: '#1a1a1d', rx: /klemme|clip|halter|mzq/i },
    ws: { n: 'Windschutz', l: 70, b: 60, h: 60, c: '#222226', rx: /windschutz|popschutz|wind ?screen/i },
    rt: { n: 'Router/Access Point', l: 180, b: 120, h: 32, c: '#1f2023', rx: /router|wlan|wifi|access ?point|\bap\b/i },
    sw: { n: 'Switch/Box (Alu)', l: 140, b: 60, h: 28, c: '#b9bcc2', rx: /switch|hub|interface|box|di-?box/i },
    rx: { n: 'Empfänger', l: 200, b: 160, h: 43, c: '#26282c', rx: /empfänger|receiver|\bem ?\d/i },
    coil: { n: 'Kabel aufgerollt', l: 130, b: 130, h: 22, c: '#e5e7eb', rx: /kabel|cable|patch|lan|xlr|usb/i },
    bag: { n: 'Beutel/Kleinteile', l: 160, b: 90, h: 35, c: '#e9edf2', rx: /beutel|tüte|kleinteil|anleitung|zubehör/i },
    bat: { n: 'Batterien/Akkus', l: 60, b: 30, h: 15, c: '#b8860b', rx: /batter|akku|aa\b|aaa\b|mignon/i },
    ant: { n: 'Antenne', l: 190, b: 20, h: 12, c: '#18181b', rx: /antenne|antenna/i },
    psu: { n: 'Netzteil', l: 90, b: 55, h: 40, c: '#222', rx: /netzteil|psu|power ?supply|ladegerät|charger/i },
    box: { n: 'Quader (frei)', l: 100, b: 60, h: 40, c: '#6b7280', rx: null }
  };
  const guess = name => { const s = String(name || ''); for (const k of Object.keys(K)) if (K[k].rx && K[k].rx.test(s)) return k; return 'box'; };

  // ---------- Draufsicht (Canvas), lange Achse = längere Seite der Aussparung, r = 180° gedreht ----------
  function rr(g, x, y, w, h, q, fill, st) { g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, q) : g.rect(x, y, w, h); g.fill(); if (st) { g.strokeStyle = st; g.lineWidth = 1; g.stroke(); } }
  function shade(hex, f) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, c = v => Math.max(0, Math.min(255, Math.round(v * f))); return `rgb(${c(r)},${c(g)},${c(b)})`; }
  function top(g, k, X, Y, W, H, rot, col) {
    const d = K[k] || K.box, c = col || d.c; g.save(); g.translate(X + W / 2, Y + H / 2); if (H > W) { g.rotate(Math.PI / 2); [W, H] = [H, W]; } if (rot) g.rotate(Math.PI);
    const w = W, h = H;
    if (k === 'hm') { rr(g, -w * .47, -h * .3, w * .68, h * .6, h * .22, c, shade(c, .6)); rr(g, -w * .06, -h * .32, w * .07, h * .64, 2, '#ff2d95'); g.fillStyle = '#17191e'; g.beginPath(); g.ellipse(w * .33, 0, w * .14, h * .46, 0, 0, 7); g.fill(); g.strokeStyle = '#555c66'; g.lineWidth = .8; for (let a = -3; a <= 3; a++) { g.beginPath(); g.moveTo(w * .22, a * h * .12); g.lineTo(w * .44, a * h * .12); g.stroke(); } }
    else if (k === 'bp') { rr(g, -w * .42, -h * .38, w * .8, h * .76, 4, c, '#33353a'); rr(g, -w * .3, -h * .3, w * .46, h * .6, 2, shade(c, 1.4)); rr(g, w * .38, -h * .12, w * .09, h * .24, 1.5, '#8a8f98'); }
    else if (k === 'cl') { g.fillStyle = c; g.beginPath(); g.arc(-w * .22, 0, Math.min(h * .42, w * .2), 0, 7); g.fill(); rr(g, -w * .06, -h * .38, w * .42, h * .24, 3, c); rr(g, -w * .06, h * .14, w * .42, h * .24, 3, c); }
    else if (k === 'ws') { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, w * .45, h * .42, 0, 0, 7); g.fill(); g.fillStyle = shade(c, 1.5); for (let i = 0; i < 30; i++) { const a = i * 2.4, rr2 = (i % 7) / 7; g.fillRect(Math.cos(a) * w * .35 * rr2, Math.sin(a) * h * .32 * rr2, 1.2, 1.2); } }
    else if (k === 'rt') { rr(g, -w * .4, -h * .38, w * .8, h * .76, 4, c, '#444'); g.fillStyle = '#111'; [-.3, -.1, .1, .3].forEach(t => g.fillRect(w * .4, h * t - 2, w * .08, 4)); g.fillStyle = '#2e3238'; for (let i = 0; i < 8; i++) g.fillRect(-w * .3 + i * w * .07, -h * .2, w * .04, h * .4); }
    else if (k === 'coil') { g.strokeStyle = c; g.lineWidth = Math.max(1.5, Math.min(w, h) * .06); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(i * w * .02, i * h * .015, w * (.4 - i * .03), h * (.4 - i * .03), 0, 0, 7); g.stroke(); } }
    else if (k === 'bag') { g.fillStyle = c; g.globalAlpha = .85; g.beginPath(); g.ellipse(0, 0, w * .46, h * .42, .2, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#9aa3ad'; g.lineWidth = .8; g.beginPath(); g.moveTo(-w * .3, -h * .1); g.lineTo(w * .2, h * .15); g.stroke(); }
    else if (k === 'bat') { for (let i = 0; i < 4; i++) { rr(g, -w * .45, -h * .45 + i * h * .23, w * .9, h * .2, h * .1, c); g.fillStyle = '#222'; g.fillRect(-w * .45, -h * .45 + i * h * .23, w * .3, h * .2); } }
    else if (k === 'ant') { rr(g, -w * .48, -h * .3, w * .96, h * .6, h * .3, c); rr(g, w * .38, -h * .4, w * .1, h * .8, 2, '#c9a227'); }
    else rr(g, -w * .45, -h * .4, w * .9, h * .8, 4, c, shade(c, .6));
    g.restore();
  }

  // ---------- 3D (three.js): Gruppe liegt auf y = 0, lx entlang x, lz entlang z ----------
  function mesh(THREE, k, lx, lz, hgt, col, rot) {
    const d = K[k] || K.box, c = new THREE.Color(col || d.c), g = new THREE.Group(), M = (cc, o) => new THREE.MeshStandardMaterial(Object.assign({ color: cc, roughness: .55, metalness: .15 }, o || {}));
    const long = Math.max(lx, lz), wide = Math.min(lx, lz), H = hgt || d.h, inner = new THREE.Group();
    const add = (geo, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); inner.add(o); return o; };
    const L = long, B = wide;
    if (k === 'hm') { const r = Math.min(B * .42, H / 2), cyl = new THREE.CylinderGeometry(r * .7, r * .55, L * .7, 20); add(cyl, M(c), -L * .12, r, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(r * .75, r * .75, L * .03, 20), M(0xff2d95), 0, r, 0, 0, 0, Math.PI / 2); add(new THREE.SphereGeometry(r * 1.05, 20, 14), M(0x1c1f24, { roughness: .9 }), L * .33, r, 0); add(new THREE.CylinderGeometry(r * .9, r * .9, L * .04, 20), M(0x8a8f98, { metalness: .6 }), L * .2, r, 0, 0, 0, Math.PI / 2); }
    else if (k === 'bp') { add(new THREE.BoxGeometry(L * .85, H, B * .85), M(c), 0, H / 2, 0); add(new THREE.BoxGeometry(L * .5, 1.5, B * .6), M(c.clone().multiplyScalar(1.6)), -L * .05, H + .5, 0); add(new THREE.CylinderGeometry(1.5, 1.5, L * .5, 8), M(0x111111), L * .45, H * .8, B * .3, 0, 0, Math.PI / 2); }
    else if (k === 'cl') { const r = Math.min(B, H) * .45; add(new THREE.TorusGeometry(r * .7, r * .3, 10, 20), M(c), -L * .2, r, 0); add(new THREE.BoxGeometry(L * .45, H * .3, B * .22), M(c), L * .12, H * .25, -B * .2); add(new THREE.BoxGeometry(L * .45, H * .3, B * .22), M(c), L * .12, H * .25, B * .2); }
    else if (k === 'ws') { const s = add(new THREE.SphereGeometry(1, 18, 14), M(c, { roughness: 1 }), 0, H / 2, 0); s.scale.set(L * .45, H * .5, B * .45); }
    else if (k === 'rt') { add(new THREE.BoxGeometry(L * .78, H * .7, B * .8), M(c), -L * .05, H * .35, 0); [-.3, -.1, .1, .3].forEach(t => add(new THREE.CylinderGeometry(3, 3.5, L * .45, 10), M(0x111111), L * .2, H * .78, B * t, 0, 0, Math.PI / 2)); }
    else if (k === 'coil') { const r = Math.min(L, B) * .38; for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(r - i * 3, Math.max(2, H * .12), 8, 30), M(c, { roughness: .4 }), i * 2, H * .2 + i * 2.5, i * 1.5, Math.PI / 2, 0, 0); }
    else if (k === 'bag') { const s = add(new THREE.SphereGeometry(1, 16, 12), M(c, { roughness: .2, transparent: true, opacity: .85 }), 0, H / 2, 0); s.scale.set(L * .48, H * .5, B * .44); }
    else if (k === 'bat') { for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(B * .11, B * .11, L * .9, 12), M(c, { metalness: .5 }), 0, B * .11, -B * .36 + i * B * .24, 0, 0, Math.PI / 2); }
    else if (k === 'ant') { add(new THREE.CylinderGeometry(B * .3, B * .4, L * .92, 10), M(c), 0, B * .4, 0, 0, 0, Math.PI / 2); }
    else add(new THREE.BoxGeometry(L * .9, H, B * .85), M(c), 0, H / 2, 0);
    if (lz > lx) inner.rotation.y = Math.PI / 2; if (rot) inner.rotation.y += Math.PI;
    g.add(inner); return g;
  }
  window.CaseAcc = { K, guess, top, mesh };
})();
