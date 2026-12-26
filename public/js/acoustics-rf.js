/* Funkplanung im Beschallungsplan: Modelle, Geräte im Plan, Frequenzsuche, Bericht. Rechenkern: rf-lib.js */
(function () {
  'use strict';
  const X = () => window.__acx, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const de = (v, d = 1) => v == null || isNaN(v) ? '–' : (+v).toLocaleString('de-DE', { maximumFractionDigits: d });
  const uid = () => Math.random().toString(36).slice(2, 8), num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  const KIND = { mic: 'Funkstrecke (Sender)', rx: 'Empfangsantenne', ap: 'Access Point' };
  // Herstellerwerte (UniFi, max. Sendeleistung dBm / Antennengewinn dBi); geprüft = Datenblatt gelesen
  const UNIFI = [
    ['UniFi AC Lite', 20, 3, 20, 3, null, null, 1], ['UniFi U6 Lite', 23, 2.8, 23, 3, null, null, 1], ['UniFi U6+', 23, 4, 23, 5, null, null, 0], ['UniFi U6 LR', 23, 4, 23, 5, null, null, 0], ['UniFi U6 Pro', 23, 4, 23, 5, null, null, 0],
    ['UniFi U6 Enterprise', 23, 4, 23, 5, 23, 5.4, 0], ['UniFi U7 Lite', 23, 4, 24, 5, null, null, 1], ['UniFi U7 Pro', 22, 4, 26, 6, 23, 5.8, 1]
  ];
  const CAP = { '2.4': 20, '5': 23, '6': 23 }; // EIRP-Grenzen Innenraum EU als Vorgabe, im Modell änderbar
  // Vorhandene Funksysteme (Frequenzbereich laut Hersteller, Leistung 10 mW als Vorgabe, 25-kHz-Raster)
  const MICS = [['Sennheiser ew 100 G4 (1G8)', 1785, 1800], ['Shure SLXD+ (G65)', 470, 606], ['Shure QLXD (H51)', 534, 598]];
  const seed = () => ({ id: uid(), k: 'rx', name: 'Antenne (Standard)', g: 0 });
  const DEF = () => ({ models: MICS.map(m => ({ id: uid(), k: 'mic', name: m[0], f1: m[1], f2: m[2], step: 25, bw: 200, pw: 10 })).concat([seed()]).concat(UNIFI.map(u => ({ id: uid(), k: 'ap', name: u[0], p24: u[1], g24: u[2], p5: u[3], g5: u[4], p6: u[5], g6: u[6], chk: u[7] }))),
    dev: [], blocked: [], imd: 3, guard: 100, show: true, env: { n: 2.5, body: 3, margin: 10, sens: -95 } });
  const addAcLite = r => { if (!r.models.some(q => q.name === 'UniFi AC Lite')) r.models.push({ id: uid(), k: 'ap', name: 'UniFi AC Lite', p24: 20, g24: 3, p5: 20, g5: 3, p6: null, g6: null, chk: 1 }); };
  const rf = () => { const a = X().ac; if (!a.rf || !a.rf.models) { const old = a.rf; a.rf = DEF(); if (old && old.blocked) a.rf.blocked = old.blocked; } const r = a.rf; if (!r.seed2) { r.seed2 = 1; MICS.forEach(m => { if (!r.models.some(q => q.name === m[0])) r.models.unshift({ id: uid(), k: 'mic', name: m[0], f1: m[1], f2: m[2], step: 25, bw: 200, pw: 10 }); }); } addAcLite(r); r.env = Object.assign({ n: 2.5, body: 3, margin: 10, sens: -95 }, r.env); ['models', 'dev', 'blocked'].forEach(k => r[k] = r[k] || []); syncPl(r); return r; };
  // Access Points aus dem Planer (Symbol „Access Point“ mit Modell) sind Geräte der Funkplanung; Lage und Name folgen dem Planer
  const GEN = 'WLAN Access Point (Standard)';
  function syncPl(r) {
    const x = X(); if (!x || !x.plannerRf) return; const all = x.plannerRf(), keep = new Set(), cnt = { ap: 0, mic: 0, rx: 0 };
    let gm = r.models.find(m => m.k === 'ap' && m.name === GEN); if (!gm && all.some(o => o.rfk === 'ap')) { gm = { id: uid(), k: 'ap', name: GEN, p24: 20, g24: 2, p5: 23, g5: 3, p6: null, g6: null, chk: 0 }; r.models.push(gm); }
    all.forEach(o => {
      const k = o.rfk, i = cnt[k]++; keep.add(o.id); let d = r.dev.find(q => q.pl === o.id);
      if (k === 'ap') {
        const m = r.models.find(q => q.k === 'ap' && q.name === o.mdl) || gm; if (!d) { d = { id: uid(), pl: o.id, m: m.id }; r.dev.push(d); }
        d.m = m.id; const bs = bandsOf(m);
        if (!d.band || !bs.some(b => b.b === d.band)) { d.band = bs[0] ? bs[0].b : '2.4'; const c = RF.wifi[d.band][0]; d.ch = d.band === '2.4' ? 1 : c.ch; d.f = (RF.wifi[d.band].find(q => q.ch === d.ch) || c).f; d.bw = d.bw || 20; }
        d.name = o.label || ((o.mdl && o.mdl !== 'std' ? o.mdl.replace(/^UniFi /, '') : 'AP') + ' ' + (i + 1));
      } else {
        // Funkstrecken (Rack, Case mit Funkmikros) und Antennen: Modell frei wählbar in der Funkplanung, sonst das erste passende Modell
        const hm = k === 'mic' && o.rfm ? (/slxd/i.test(o.rfm) ? /slxd/i : /qlxd/i.test(o.rfm) ? /qlxd/i : /sennheiser|\bew\b/i.test(o.rfm) ? /sennheiser/i : null) : null;
        const cur = d && r.models.find(q => q.id === d.m && q.k === k), m = cur || (hm && r.models.find(q => q.k === k && hm.test(q.name))) || r.models.find(q => q.k === k); if (!m) return; if (!d) { d = { id: uid(), pl: o.id, m: m.id }; r.dev.push(d); } d.m = m.id;
        d.name = o.label || ((k === 'mic' ? 'Funk ' : 'Antenne ') + (i + 1)); if (k === 'mic') d.n = Math.max(1, +o.rfn || 1);
      }
      d.x = Math.round(o.x * 10) / 10; d.y = Math.round(o.y * 10) / 10;
    });
    if (r.dev.some(d => d.pl && !keep.has(d.pl))) r.dev = r.dev.filter(d => !d.pl || keep.has(d.pl));
  }
  const mod = (r, id) => r.models.find(m => m.id === id);
  const walls = () => X().wallList().map(w => Object.assign({}, w, { rl: w.tl >= 30 ? 12 : 4 }));
  const has = () => { const a = X() && X().ac.rf; return !!(a && a.models && a.dev && a.dev.length); };
  const sig = () => JSON.stringify([build(), walls().length]);
  const bandsOf = m => ['2.4', '5', '6'].filter(b => m['p' + b.replace('.', '')] != null && m['p' + b.replace('.', '')] !== '').map(b => ({ b, p: +m['p' + b.replace('.', '')], g: +m['g' + b.replace('.', '')] || 0 }));
  const bandKey = b => b.replace('.', '');
  const eirp = (m, b) => { const x = bandsOf(m).find(q => q.b === b); return x ? Math.min(x.p + x.g, CAP[b]) : 20; };
  const bandName = b => b === '2.4' ? '2,4 GHz' : b + ' GHz';

  // Rechnen: Geräte -> Gruppen, Sender, Antennen, APs
  function build() {
    const r = rf(), groups = [], tx = [], rx = [], ap = [], dn = {};
    r.dev.forEach(d => { const m = mod(r, d.m); if (!m) return; const k = m.k;
      if (k === 'mic') { let g = groups.find(q => q.id === m.id); if (!g) groups.push(g = { id: m.id, name: m.name, n: 0, f1: m.f1, f2: m.f2, step: m.step, bw: m.bw, pw: m.pw }); g.n += Math.max(1, +d.n || 1); tx.push({ name: d.name, x: d.x, y: d.y, m: m.id }); }
      else if (k === 'rx') rx.push({ name: d.name, x: d.x, y: d.y, g: +m.g || 0 });
      else if (k === 'ap') { const bs = bandsOf(m), b = bs.find(q => q.b === d.band) ? d.band : (bs[0] && bs[0].b) || '2.4'; ap.push({ name: d.name, x: d.x, y: d.y, band: b, ch: d.ch, f: +d.f || 0, bw: +d.bw || 20, p: eirp(m, b), id: d.id }); }
    });
    return { groups, tx, rx, ap, blocked: r.blocked, imd: r.imd, guard: r.guard, env: r.env, seed: 7, ms: 1500 };
  }
  function calc() {
    const r = rf(), c = build(), res = RF.plan(c), W = walls(), lk = RF.links(Object.assign({}, c, { tx: [] }), res, W), links = [];
    c.tx.forEach(t => { const g = c.groups.find(q => q.id === t.m), pg = res.groups.find(q => q.id === t.m); if (!g || !pg || !pg.f.length) return; const fM = pg.f[Math.floor(pg.f.length / 2)] / 1000;
      c.rx.forEach(q => { const p = RF.rxPower(+g.pw || 17, 0, q.g, t, q, fM, r.env, W); links.push({ tx: t.name, rx: q.name, group: g.name, d: p.d, walls: p.walls, p: p.p, margin: p.p - r.env.sens - r.env.margin, f: fM }); }); });
    r.sig = sig();
    r.res = { groups: res.groups, placed: res.placed, total: res.total, ok: res.ok, minGap: res.minGap, tol: res.tol, imd: res.imd, hits: res.hits.length, links, intf: lk.intf, advice: RF.apAdvice(c, res), at: Date.now() };
    return r.res;
  }

  // Diagramme: eine Grafik je zusammenhängendem Frequenzbereich
  function charts(r, res, c) {
    const iv = []; c.groups.forEach(g => iv.push([+g.f1, +g.f2])); (res.groups || []).forEach(g => g.f.forEach(f => iv.push([f / 1000 - .3, f / 1000 + .3])));
    c.ap.forEach(a => { if (+a.f) iv.push([a.f - (a.bw || 20) / 2, +a.f + (a.bw || 20) / 2]); });
    iv.sort((a, b) => a[0] - b[0]); const cl = [];
    iv.forEach(i => { const l = cl[cl.length - 1]; if (l && i[0] <= l[1] + Math.max(20, (l[1] - l[0]) * .1)) l[1] = Math.max(l[1], i[1]); else cl.push(i.slice()); });
    const out = [];
    cl.slice(0, 4).forEach(([a, b]) => {
      const pad = (b - a) * .02 + .5, lo = a - pad, hi = b + pad, W = 1200, H = 360, L = 60, R = 20, T = 20, B = 50, px = f => L + (f - lo) / (hi - lo) * (W - L - R);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.font = '14px sans-serif'; g.textBaseline = 'middle';
      g.strokeStyle = '#999'; g.beginPath(); g.moveTo(L, H - B); g.lineTo(W - R, H - B); g.stroke();
      const rawStep = (hi - lo) / 10, mag = Math.pow(10, Math.floor(Math.log10(rawStep))), st = [1, 2, 5, 10].map(m => m * mag).find(s => s >= rawStep) || mag * 10;
      g.textAlign = 'center'; for (let f = Math.ceil(lo / st) * st; f <= hi; f += st) { g.strokeStyle = '#e3e3e8'; g.beginPath(); g.moveTo(px(f), T); g.lineTo(px(f), H - B); g.stroke(); g.fillStyle = '#555'; g.fillText(de(f, 1), px(f), H - B + 16); }
      g.fillStyle = '#555'; g.fillText('MHz', W - R - 18, H - 12);
      const band = (f1, f2, col, y0, y1, lab) => { const x1 = Math.max(L, px(f1)), x2 = Math.min(W - R, px(f2)); if (x2 < L || x1 > W - R) return; g.fillStyle = col; g.fillRect(x1, y0, Math.max(1.5, x2 - x1), y1 - y0); if (lab && x2 - x1 > 30) { g.fillStyle = '#333'; g.textAlign = 'left'; g.fillText(lab, x1 + 3, (y0 + y1) / 2); } };
      c.groups.forEach(gr => band(+gr.f1, +gr.f2, '#eef5ee', H - B - 22, H - B, ''));
      c.blocked.forEach(bl => band(+bl.f1, +bl.f2, 'rgba(120,120,130,.45)', T, H - B - 24, bl.label || 'Sperre'));
      c.ap.forEach((ap, i) => { if (+ap.f) band(ap.f - (ap.bw || 20) / 2, +ap.f + (ap.bw || 20) / 2, 'rgba(240,150,40,.45)', T + 40 + (i % 4) * 22, T + 58 + (i % 4) * 22, ap.name + (ap.ch ? ' · Kanal ' + ap.ch : '')); });
      const pal = ['#2a6fd6', '#d6492a', '#2a9d5c', '#8b4bd6', '#d6a62a', '#2aa7a7'];
      (res.groups || []).forEach((gr, i) => gr.f.forEach(f => { const x = px(f / 1000), w = Math.max(2, (gr.bw / 1000) / (hi - lo) * (W - L - R)); g.fillStyle = pal[i % pal.length]; g.fillRect(x - w / 2, T + 130, w, H - B - T - 154); }));
      g.textAlign = 'left'; let lx = L; (res.groups || []).forEach((gr, i) => { g.fillStyle = pal[i % pal.length]; g.fillRect(lx, 3, 12, 12); g.fillStyle = '#333'; g.fillText(gr.name + ' (' + gr.f.length + ')', lx + 16, 9); lx += 40 + g.measureText(gr.name).width + 30; });
      out.push({ title: `Frequenzbelegung ${de(a, 1)} bis ${de(b, 1)} MHz`, data: cv.toDataURL('image/png') });
    });
    return out;
  }

  function report() {
    const r = rf(); if (!r.dev.length) return null; const c = build(), res = (r.res && r.sig === sig()) ? r.res : calc(), f3 = v => de(v / 1000, 3);
    const grp = res.groups.map(g => [g.name, String(g.f.length) + (g.f.length < g.want ? ' von ' + g.want : ''), g.f.map(f3).join('  ')]);
    const lk = (res.links || []).map(l => [l.tx, l.rx, l.group, de(l.d, 0) + ' m' + (l.walls ? ', ' + l.walls + ' Wand' : ''), de(l.p, 0) + ' dBm', (l.margin >= 15 ? 'ok ' : l.margin >= 0 ? 'knapp ' : 'zu schwach ') + '(' + de(l.margin, 0) + ' dB)']);
    const it = (res.intf || []).map(i => [i.ap, i.rx, de(i.f, 0) + ' MHz', de(i.d, 0) + ' m', de(i.p, 0) + ' dBm', i.hit ? 'liegt auf Funkkanal' : i.noise ? 'erhöht Rauschen' : 'unkritisch']);
    const ad = (res.advice || []).map(a => [a.ap, a.cur ? 'Kanal ' + a.cur : '–', a.curClash ? 'überdeckt Funkkanal' : 'frei', 'Kanal ' + a.rec + ' (' + a.f + ' MHz)']);
    const bl = r.blocked.map(b => [b.label || 'Sperrbereich', de(b.f1, 3) + ' bis ' + de(b.f2, 3) + ' MHz']);
    const dv = r.dev.map(d => { const m = mod(r, d.m) || {}; return [d.name, m.name || '–', m.k === 'mic' ? (d.n || 1) + ' Strecken' : m.k === 'ap' ? bandName(d.band || '2.4') + ' Kanal ' + (d.ch || '–') : 'Gewinn ' + de(m.g, 1) + ' dBi', de(d.x) + ' / ' + de(d.y)]; });
    const notes = [`Frequenzen sind so gewählt, dass Intermodulationsprodukte ${res.imd}. Ordnung (2·fa−fb, fa+fb−fc${res.imd >= 5 ? ', 3·fa−2·fb' : ''}) mindestens ${de(res.tol, 0)} kHz neben jedem genutzten Kanal liegen. Mindestabstand benachbarter Kanäle ${de(res.minGap, 0)} kHz.`,
      res.ok ? 'Alle geforderten Kanäle konnten gleichzeitig vergeben werden.' : `Es konnten nur ${res.placed} von ${res.total} Kanälen störungsfrei vergeben werden. Bereich vergrößern, Sperrbereiche prüfen oder Anzahl verringern.`,
      'Sperrbereiche und Störer (Fernsehkanäle, WLAN, Mobilfunk, Veranstaltungsanmeldung) sind vom Anwender vorgegeben und vor Ort mit der zuständigen Behörde bzw. einem Frequenzscan zu prüfen. Zulassung und Anmeldepflicht der Frequenzen liegen in der Verantwortung des Betreibers.',
      `Access-Point-Leistung: Sendeleistung plus Antennengewinn, begrenzt auf ${CAP['2.4']} dBm (2,4 GHz) bzw. ${CAP['5']} dBm (5 und 6 GHz) EIRP im Innenraum. Herstellerwerte ohne Gewähr.`,
      `Streckenrechnung: Freiraumdämpfung mit Exponent ${de(r.env.n)} (Innenraum), ${de(r.env.body, 0)} dB Körper, Wandverluste aus dem Plan (Wand 12 dB, Glas 4 dB), ${de(r.env.margin, 0)} dB Schwundreserve, Empfängerempfindlichkeit ${de(r.env.sens, 0)} dBm. Planungswerte, ein Scan vor Ort ersetzt sie nicht.`];
    return { groups: grp, links: lk, intf: it, advice: ad, blocked: bl, devices: dv, charts: charts(r, res, c), notes, ok: res.ok };
  }

  // Marker im Plan (Meter)
  // Funkabdeckung der Access Points als Pegelbild (dBm), mit Wandverlusten aus dem Plan; bester AP je Zelle
  const COVS = [[-45, [47, 191, 90]], [-60, [143, 209, 79]], [-67, [230, 217, 58]], [-75, [240, 160, 48]], [-82, [224, 80, 58]]];
  const covCol = v => { if (v >= COVS[0][0]) return COVS[0][1]; for (let i = 1; i < COVS.length; i++) if (v >= COVS[i][0]) { const t = (v - COVS[i][0]) / (COVS[i - 1][0] - COVS[i][0]), A = COVS[i][1], B = COVS[i - 1][1]; return A.map((c, k) => c + (B[k] - c) * t); } return COVS[COVS.length - 1][1]; };
  let covCache = { key: '', svg: '' };
  const cov = a => { a.cov = Object.assign({ on: false, band: '2.4' }, a.cov); return a.cov; };
  function covSvg(a) {
    const c = cov(a); if (!c.on) return '';
    const aps = a.dev.map(d => ({ d, m: mod(a, d.m) })).filter(q => q.m && q.m.k === 'ap' && bandsOf(q.m).some(b => b.b === c.band)); if (!aps.length) return '';
    const W = walls(); let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    W.forEach(w => { x1 = Math.min(x1, w.ax, w.bx); x2 = Math.max(x2, w.ax, w.bx); y1 = Math.min(y1, w.ay, w.by); y2 = Math.max(y2, w.ay, w.by); });
    aps.forEach(q => { x1 = Math.min(x1, q.d.x - 8); x2 = Math.max(x2, q.d.x + 8); y1 = Math.min(y1, q.d.y - 8); y2 = Math.max(y2, q.d.y + 8); });
    x1 -= 2; y1 -= 2; x2 += 2; y2 += 2; const w = x2 - x1, h = y2 - y1, cell = Math.max(.35, Math.sqrt(w * h / 40000));
    const key = JSON.stringify([aps.map(q => [q.d.x, q.d.y, q.d.m, q.d.band]), W.map(q => [q.ax, q.ay, q.bx, q.by, q.rl]), c.band, a.env.n, x1, y1, x2, y2]); if (covCache.key === key) return covCache.svg;
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), cv = document.createElement('canvas'); cv.width = cols; cv.height = rows; const g = cv.getContext('2d'), im = g.createImageData(cols, rows), f = { '2.4': 2437, '5': 5500, '6': 6200 }[c.band];
    const src = aps.map(q => ({ x: q.d.x, y: q.d.y, e: eirp(q.m, c.band) })), env = { n: a.env.n, body: 0 };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const pt = { x: x1 + (i + .5) * cell, y: y1 + (j + .5) * cell }; let best = -200;
      for (const q of src) { const p = RF.rxPower(q.e, 0, 0, q, pt, f, env, W).p; if (p > best) best = p; }
      if (best < -88) continue; const col = covCol(best), o = (j * cols + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = best > -80 ? 120 : Math.round(120 * (best + 88) / 8);
    }
    g.putImageData(im, 0, 0); const svg = `<image pointer-events="none" href="${cv.toDataURL('image/png')}" x="${x1}" y="${y1}" width="${cols * cell}" height="${rows * cell}" preserveAspectRatio="none"/>`;
    covCache = { key, svg }; return svg;
  }
  // Strecken Sender zu Empfangsantenne, Farbe nach Reserve
  function linkSvg(a, exp) {
    if (!a.res || a.sig !== sig() || !(a.res.links || []).length) return '';
    let h = ''; a.res.links.forEach(l => { const t = a.dev.find(d => d.name === l.tx), r = a.dev.find(d => d.name === l.rx); if (!t || !r) return; const col = l.margin >= 15 ? '#1a9a50' : l.margin >= 0 ? '#e08a1a' : '#d6342a';
      h += `<g pointer-events="none"><line x1="${t.x}" y1="${t.y}" x2="${r.x}" y2="${r.y}" stroke="${col}" stroke-width=".07" stroke-dasharray=".35 .25" opacity=".75"/><text x="${(t.x + r.x) / 2}" y="${(t.y + r.y) / 2 - .15}" font-size=".42" fill="${col}" stroke="#fff" stroke-width=".09" paint-order="stroke" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-weight="700">${de(l.p, 0)} dBm</text></g>`; });
    return h;
  }
  function marks(exp, noCov) {
    const a = X() && X().ac.rf; if (!a || !a.models || a.show === false) return '';
    let h = (noCov ? '' : covSvg(a)) + linkSvg(a, exp); // WLAN-Heatmap nie gleichzeitig mit der Pegelkarte
    a.dev.forEach(d => { if (d.pl) return; const m = mod(a, d.m); if (!m) return; const k = m.k, col = k === 'mic' ? '#2a6fd6' : k === 'rx' ? '#1a9a50' : '#e08a1a';
      const rng = '';
      const lab = k === 'mic' ? (d.name + ' ×' + (d.n || 1)) : d.name;
      const sym = k === 'ap' ? `<rect x="${d.x - .3}" y="${d.y - .3}" width=".6" height=".6" rx=".15" fill="${col}" stroke="#fff" stroke-width=".07"/><path d="M${d.x - .15} ${d.y + .05} a.2 .2 0 0 1 .3 0 M${d.x - .25} ${d.y - .1} a.35 .35 0 0 1 .5 0" stroke="#fff" stroke-width=".06" fill="none"/>`
        : k === 'mic' ? `<rect x="${d.x - .28}" y="${d.y - .28}" width=".56" height=".56" fill="${col}" stroke="#fff" stroke-width=".07"/><circle cx="${d.x}" cy="${d.y}" r=".1" fill="#fff"/>`
          : `<path d="M${d.x} ${d.y + .3} V${d.y - .2} M${d.x - .25} ${d.y - .35} L${d.x} ${d.y - .1} L${d.x + .25} ${d.y - .35}" stroke="${col}" stroke-width=".11" fill="none" stroke-linecap="round"/><circle cx="${d.x}" cy="${d.y}" r=".38" fill="${col}" fill-opacity=".15"/>`;
      h += `<g ${exp ? '' : `data-rf="${d.id}" style="cursor:grab"`}>${rng}${sym}<text x="${d.x + .45}" y="${d.y + .18}" font-size=".5" fill="${col}" stroke="#fff" stroke-width=".1" paint-order="stroke" font-family="Helvetica,Arial,sans-serif" font-weight="700">${esc(lab)}</text></g>`;
    });
    return h;
  }

  // Bibliothek links
  function lib() {
    const x = X(); if (!x || !x.ac) return ''; const r = rf();
    const grp = (k) => r.models.filter(m => m.k === k).map(m => `<button type="button" class="ac-m rfm" data-rfm="${m.id}"><b>${esc(m.name)}</b><span>${k === 'mic' ? de(m.f1, 0) + '–' + de(m.f2, 0) + ' MHz' : k === 'rx' ? de(m.g, 1) + ' dBi' : bandsOf(m).map(b => bandName(b.b)).join(' · ')}</span></button>`).join('');
    return `<div class="ac-h" style="display:flex;justify-content:space-between">Funk <label class="pl-chk" title="Funk-Ebene im Plan zeigen"><input type="checkbox" id="rf-show" ${r.show !== false ? 'checked' : ''}> Ebene</label></div>
      ${apCov(r)}<div class="pl-hint" style="margin:0 0 6px">Modell wählen, dann in den Plan klicken. Modelle verwaltest du unter „Funk“ oben.</div>
      <div class="ac-h" style="font-size:11px;opacity:.7">Funkstrecken</div>${grp('mic') || '<div class="pl-hint">Noch kein Modell.</div>'}<div class="ac-h" style="font-size:11px;opacity:.7">Empfangsantennen</div>${grp('rx')}<div class="ac-h" style="font-size:11px;opacity:.7">Access Points</div>${grp('ap')}`;
  }
  function apCov(r) {
    const c = cov(r), stops = COVS.map(q => 'rgb(' + q[1].map(Math.round).join(',') + ')').reverse().join(',');
    return `<div class="pl-hint" style="margin:0 0 6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap"><label class="pl-chk"><input type="checkbox" id="rf-cov" ${c.on ? 'checked' : ''}> WLAN-Abdeckung</label><select class="form-input" id="rf-covb" style="width:auto;height:28px;padding:2px 6px"><option value="2.4" ${c.band === '2.4' ? 'selected' : ''}>2,4 GHz</option><option value="5" ${c.band === '5' ? 'selected' : ''}>5 GHz</option><option value="6" ${c.band === '6' ? 'selected' : ''}>6 GHz</option></select></div>
      <div style="height:8px;border-radius:4px;background:linear-gradient(90deg,${stops});margin:0 0 2px"></div><div class="pl-hint" style="display:flex;justify-content:space-between;margin:0 0 8px"><span>−85 dBm</span><span>−65</span><span>−45 dBm</span></div>`;
  }
  function addDev(mid, p) {
    const r = rf(), m = mod(r, mid); if (!m) return; const n = r.dev.filter(d => d.m === mid).length + 1, d = { id: uid(), m: mid, name: (m.name.replace(/^UniFi /, '')) + ' ' + n, x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10 };
    if (m.k === 'mic') d.n = 4; if (m.k === 'ap') { const b = bandsOf(m)[0]; d.band = b ? b.b : '2.4'; const c = RF.wifi[d.band][0]; d.ch = d.band === '2.4' ? 1 : c.ch; d.f = (RF.wifi[d.band].find(q => q.ch === d.ch) || c).f; d.bw = 20; }
    r.dev.push(d); X().commit(false); X().renderAll();
  }
  function startPlace(mid) { X().pick(p => { addDev(mid, p); startPlace(mid); }, 'Im Plan klicken zum Platzieren, Esc beendet', () => { X().buildLib(); }); }

  // Dialog
  const inp = (a, id, f, v, t = 'number', st = 'any', w = '') => `<td><input class="form-input" ${w ? `style="min-width:${w}"` : ''} data-a="${a}" data-i="${id}" data-k="${f}" type="${t}" ${t === 'number' ? `step="${st}"` : ''} value="${esc(v == null ? '' : v)}"></td>`;
  const del = (a, id) => `<td><button class="btn btn-ghost btn-sm" data-del="${a}:${id}" aria-label="Entfernen">×</button></td>`;
  const tbl = (head, rows) => `<div class="ac-tblw"><table class="ac-tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}<th></th></tr></thead><tbody>${rows || `<tr><td colspan="${head.length + 1}" class="form-hint">Noch nichts eingetragen.</td></tr>`}</tbody></table></div>`;
  const tbl_ro = (head, rows) => `<div class="ac-tblw" style="margin-bottom:8px"><table class="ac-tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td style="white-space:normal">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function resHtml(r) {
    const res = r.res; if (!res) return '<p class="form-hint">Noch nicht berechnet.</p>';
    const f3 = v => de(v / 1000, 3);
    let gr = ''; try { gr = charts(r, res, build()).map(c => `<img src="${c.data}" alt="${esc(c.title)}" style="width:100%;border:1px solid var(--border,#ddd);border-radius:6px;margin:4px 0">`).join(''); } catch (e) {}
    return `${gr}<div class="ac-chip ${res.ok ? '' : 'warn'}" style="display:inline-block;margin-bottom:8px">${res.ok ? 'Alle ' + res.total + ' Kanäle störungsfrei vergeben' : res.placed + ' von ' + res.total + ' Kanälen möglich'}</div>
      ${tbl_ro(['Gruppe', 'Kanäle', 'Frequenzen (MHz)'], res.groups.map(g => [g.name, g.f.length + (g.f.length < g.want ? ' / ' + g.want : ''), g.f.map(f3).join('  ')]))}
      ${(res.links || []).length ? tbl_ro(['Von', 'Zu', 'Gruppe', 'Weg', 'Pegel', 'Reserve'], res.links.map(l => [l.tx, l.rx, l.group, de(l.d, 0) + ' m' + (l.walls ? ' · ' + l.walls + ' Wand' : ''), de(l.p, 0) + ' dBm', de(l.margin, 0) + ' dB' + (l.margin < 15 ? ' ⚠' : '')])) : ''}
      ${(res.advice || []).length ? tbl_ro(['Access Point', 'Aktuell', 'Empfehlung'], res.advice.map(a => [a.ap, a.cur ? 'Kanal ' + a.cur + (a.curClash ? ' (stört Funk)' : '') : '–', 'Kanal ' + a.rec + ' (' + a.f + ' MHz)'])) + '<button class="btn btn-secondary btn-sm" id="rf-adopt">AP-Kanäle übernehmen</button>' : ''}`;
  }
  function body() {
    const r = rf(), E = r.env, M = k => r.models.filter(m => m.k === k);
    const mic = M('mic').map(m => `<tr>${inp('models', m.id, 'name', m.name, 'text', '', '130px')}${inp('models', m.id, 'f1', m.f1, 'number', .1, '80px')}${inp('models', m.id, 'f2', m.f2, 'number', .1, '80px')}${inp('models', m.id, 'step', m.step, 'number', 1, '60px')}${inp('models', m.id, 'bw', m.bw, 'number', 1, '66px')}${inp('models', m.id, 'pw', m.pw, 'number', 1, '60px')}${del('models', m.id)}</tr>`).join('');
    const rxm = M('rx').map(m => `<tr>${inp('models', m.id, 'name', m.name, 'text', '', '160px')}${inp('models', m.id, 'g', m.g, 'number', .5, '70px')}${del('models', m.id)}</tr>`).join('');
    const apm = M('ap').map(m => `<tr>${inp('models', m.id, 'name', m.name, 'text', '', '130px')}${['24', '5', '6'].map(b => inp('models', m.id, 'p' + b, m['p' + b], 'number', 1, '56px') + inp('models', m.id, 'g' + b, m['g' + b], 'number', .1, '56px')).join('')}<td class="form-hint" style="white-space:normal">${m.chk ? 'laut Datenblatt' : 'Werte prüfen'}</td>${del('models', m.id)}</tr>`).join('');
    const devs = r.dev.map(d => { const m = mod(r, d.m); if (!m) return ''; const same = M(m.k);
      const sel = `<td><select class="form-input" style="min-width:130px" data-a="dev" data-i="${d.id}" data-k="m">${same.map(q => `<option value="${q.id}" ${q.id === d.m ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></td>`;
      let mid = '<td></td><td></td><td></td>';
      if (m.k === 'mic') mid = inp('dev', d.id, 'n', d.n || 1, 'number', 1, '56px') + '<td></td><td></td>';
      if (m.k === 'ap') { const bs = bandsOf(m); mid = `<td><select class="form-input" style="min-width:86px" data-a="dev" data-i="${d.id}" data-k="band">${bs.map(b => `<option value="${b.b}" ${b.b === d.band ? 'selected' : ''}>${bandName(b.b)}</option>`).join('')}</select></td>${inp('dev', d.id, 'ch', d.ch, 'number', 1, '56px')}<td><select class="form-input" style="min-width:70px" data-a="dev" data-i="${d.id}" data-k="bw">${[20, 40, 80, 160].map(w => `<option value="${w}" ${+d.bw === w ? 'selected' : ''}>${w} MHz</option>`).join('')}</select></td>`; }
      if (d.pl) return `<tr>${m.k === 'ap' ? sel.replace('<select', '<select disabled') : sel}${inp('dev', d.id, 'name', d.name, 'text', '', '110px').replace('<input', '<input disabled')}${m.k === 'mic' ? mid.replace('<input', '<input disabled') : mid}${inp('dev', d.id, 'x', d.x, 'number', .1, '64px').replace('<input', '<input disabled')}${inp('dev', d.id, 'y', d.y, 'number', .1, '64px').replace('<input', '<input disabled')}<td class="form-hint" colspan="2">aus dem Planer</td></tr>`;
      return `<tr>${sel}${inp('dev', d.id, 'name', d.name, 'text', '', '110px')}${mid}${inp('dev', d.id, 'x', d.x, 'number', .1, '64px')}${inp('dev', d.id, 'y', d.y, 'number', .1, '64px')}<td><button class="btn btn-ghost btn-sm" data-pick="${d.id}">im Plan</button></td>${del('dev', d.id)}</tr>`; }).join('');
    return `<div class="modal-header"><div class="modal-title">Funkplanung</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="modal-form ac-res" id="rf-body">
      <p class="form-hint" style="margin:0 0 8px">So gehts: Modelle hinterlegen, Geräte links in den Plan setzen (verschieben per Maus), unten berechnen. Access Points zählen nur bei 2,4/5/6 GHz-Funk und als Störquelle am Empfänger, UHF-Funk ist vom WLAN nicht betroffen. Frequenzen immer vor Ort prüfen.</p>
      <div class="ac-h">Geräte im Plan</div>
      <div class="ac-perm" style="margin-bottom:6px;align-items:end;gap:8px"><label>Gerät hinzufügen<select class="form-input" id="rf-addsel">${r.models.map(m => `<option value="${m.id}">${esc(m.name)} (${KIND[m.k]})</option>`).join('')}</select></label><button class="btn btn-secondary btn-sm" id="rf-add">Im Plan platzieren</button></div>
      ${tbl(['Modell', 'Name', 'Anzahl / Band', 'Kanal', 'Breite', 'x (m)', 'y (m)', ''], devs)}
      <details style="margin:10px 0"><summary class="ac-h" style="cursor:pointer">Meine Modelle</summary>
        <div class="form-hint">Funkstrecken (Sender mit Abstimmbereich)</div>${tbl(['Name', 'von (MHz)', 'bis (MHz)', 'Raster (kHz)', 'Bandbr. (kHz)', 'Leistung (dBm)'], mic)}<button class="btn btn-secondary btn-sm" data-addm="mic" style="margin:4px 0 10px">+ Funkstrecke</button>
        <div class="form-hint">Empfangsantennen</div>${tbl(['Name', 'Gewinn (dBi)'], rxm)}<button class="btn btn-secondary btn-sm" data-addm="rx" style="margin:4px 0 10px">+ Antenne</button>
        <div class="form-hint">Access Points: Sendeleistung (dBm) und Antennengewinn (dBi) je Band, leer = Band nicht vorhanden</div>${tbl(['Name', '2,4 P', 'G', '5 P', 'G', '6 P', 'G', 'Quelle'], apm)}<button class="btn btn-secondary btn-sm" data-addm="ap" style="margin:4px 0 10px">+ Access Point</button></details>
      <details style="margin:10px 0"><summary class="ac-h" style="cursor:pointer">Sperrbereiche (MHz) und Einstellungen</summary>
        ${tbl(['Bezeichnung', 'von', 'bis'], r.blocked.map((b, i) => `<tr>${inp('blocked', i, 'label', b.label, 'text', '', '160px')}${inp('blocked', i, 'f1', b.f1, 'number', .1, '90px')}${inp('blocked', i, 'f2', b.f2, 'number', .1, '90px')}${del('blocked', i)}</tr>`).join(''))}<button class="btn btn-secondary btn-sm" data-addb="1" style="margin:4px 0 10px">+ Sperrbereich (z. B. Fernsehkanal)</button>
        <div class="ac-perm" style="gap:12px;margin-bottom:10px"><label>Intermodulation<select class="form-input" data-s="imd"><option value="3" ${r.imd == 3 ? 'selected' : ''}>3. Ordnung</option><option value="5" ${r.imd == 5 ? 'selected' : ''}>3. und 5. Ordnung</option></select></label><label>Schutzabstand (kHz)<input class="form-input" data-s="guard" type="number" step="10" value="${r.guard}"></label><label>Dämpfungsexponent<input class="form-input" data-e="n" type="number" step="0.1" value="${E.n}"></label><label>Körper (dB)<input class="form-input" data-e="body" type="number" step="1" value="${E.body}"></label><label>Schwundreserve (dB)<input class="form-input" data-e="margin" type="number" step="1" value="${E.margin}"></label><label>Empfindlichkeit (dBm)<input class="form-input" data-e="sens" type="number" step="1" value="${E.sens}"></label></div></details>
      <div style="display:flex;gap:8px;margin:6px 0 12px"><button class="btn btn-primary" id="rf-go">Frequenzen berechnen</button></div>
      <div id="rf-res">${resHtml(r)}</div></div>`;
  }

  function open() {
    const x = X(); rf(); const { m, close } = x.overlayModal(body()); m.classList.add('rf-modal');
    const refresh = full => { if (full) { const f = m.querySelector('.modal-form'), s = f.scrollTop, op = [...f.querySelectorAll('details')].map(d => d.open); f.outerHTML = body().replace(/^.*?<div class="modal-form/s, '<div class="modal-form'); const nf = m.querySelector('.modal-form'); nf.scrollTop = s; nf.querySelectorAll('details').forEach((d, i) => d.open = !!op[i]); } x.renderAll(); x.buildLib(); };
    const find = (a, id) => a === 'blocked' ? rf().blocked[+id] : rf()[a === 'models' ? 'models' : 'dev'].find(q => q.id === id);
    m.addEventListener('change', e => {
      const t = e.target, r = rf();
      if (t.dataset.a) {
        const p = find(t.dataset.a, t.dataset.i), k = t.dataset.k; if (!p) return;
        p[k] = t.type === 'number' ? num(t.value) : t.value; if (k === 'bw' && t.tagName === 'SELECT') p[k] = +t.value;
        if (t.dataset.a === 'dev') {
          const mm = mod(r, p.m);
          if (k === 'm') { const nm = mod(r, p.m); if (nm.k === 'ap') { const bs = bandsOf(nm); if (!bs.find(b => b.b === p.band)) { p.band = bs[0] ? bs[0].b : '2.4'; p.ch = RF.wifi[p.band][0].ch; } } refresh(true); }
          else if (k === 'band' && mm.k === 'ap') { const c = RF.wifi[p.band][0]; p.ch = c.ch; p.f = c.f; refresh(true); }
          else if (k === 'ch' && mm.k === 'ap') { const c = (RF.wifi[p.band] || []).find(w => w.ch === p.ch); if (c) p.f = c.f; }
        }
        if (t.dataset.a === 'models') refresh(false), x.buildLib();
        x.commit(false); x.renderAll();
      } else if (t.dataset.s) { r[t.dataset.s] = +t.value; x.commit(false); } else if (t.dataset.e) { r.env[t.dataset.e] = +t.value; x.commit(false); }
    });
    m.addEventListener('click', e => {
      const r = rf(), t = e.target.closest('button'); if (!t) return;
      if (t.id === 'rf-add') { const mid = m.querySelector('#rf-addsel').value; close(); startPlace(mid); }
      else if (t.dataset.addm) { const k = t.dataset.addm; r.models.push(k === 'mic' ? { id: uid(), k, name: 'Neues Funkmodell', f1: 518, f2: 608, step: 25, bw: 200, pw: 17 } : k === 'rx' ? { id: uid(), k, name: 'Neue Antenne', g: 0 } : { id: uid(), k, name: 'Neuer Access Point', p24: 20, g24: 3, p5: 23, g5: 4, p6: null, g6: null, chk: 0 }); x.commit(false); refresh(true); m.querySelector('details').open = true; }
      else if (t.dataset.addb) { r.blocked.push({ label: 'Sperrbereich', f1: 470, f2: 480 }); x.commit(false); refresh(true); }
      else if (t.dataset.del) { const [a, id] = t.dataset.del.split(':'); if (a === 'blocked') r.blocked.splice(+id, 1); else if (a === 'models') { r.models = r.models.filter(q => q.id !== id); r.dev = r.dev.filter(d => d.m !== id); } else r.dev = r.dev.filter(q => q.id !== id); x.commit(false); refresh(true); }
      else if (t.dataset.pick) { const id = t.dataset.pick; close(); x.pick(p => { const q = r.dev.find(d => d.id === id); if (q) { q.x = Math.round(p[0] * 10) / 10; q.y = Math.round(p[1] * 10) / 10; } x.commit(false); x.renderAll(); open(); }, 'Neue Position im Plan anklicken (Esc bricht ab)', () => open()); }
      else if (t.id === 'rf-adopt') { (r.res.advice || []).forEach(a => { const d = r.dev.find(q => q.name === a.ap); if (d) { d.ch = a.rec; d.f = a.f; } }); x.commit(false); refresh(true); }
      else if (t.id === 'rf-go') { t.disabled = true; t.textContent = 'Suche …'; setTimeout(() => { calc(); x.commit(false); t.disabled = false; t.textContent = 'Frequenzen berechnen'; m.querySelector('#rf-res').innerHTML = resHtml(rf()); }, 30); }
    });
  }

  // Ereignisse außerhalb des Dialogs: Bibliothek, Ebene, Ziehen im Plan
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-rfm]'); if (b) { startPlace(b.dataset.rfm); return; }
    if (e.target && e.target.id === 'rf-cov') { const r = rf(); cov(r).on = e.target.checked; X().commit(false); X().renderAll(); return; }
    if (e.target && e.target.id === 'rf-show') { const r = rf(); r.show = e.target.checked; X().commit(false); X().renderAll(); }
  });
  document.addEventListener('change', e => { if (e.target && e.target.id === 'rf-covb') { const r = rf(); cov(r).band = e.target.value; X().commit(false); X().renderAll(); } });
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('[data-rf]'); if (!g || e.button !== 0 || !X()) return; const r = rf(), d = r.dev.find(q => q.id === g.dataset.rf); if (!d) return;
    e.stopPropagation(); e.preventDefault(); const p0 = X().scr2w(e), o = [d.x, d.y]; let moved = false;
    const mv = ev => { const p = X().scr2w(ev); d.x = Math.round((o[0] + p[0] - p0[0]) * 10) / 10; d.y = Math.round((o[1] + p[1] - p0[1]) * 10) / 10; moved = true; X().renderAll(); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (moved) X().commit(false); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  }, true);
  document.addEventListener('dblclick', e => { if (e.target.closest && e.target.closest('[data-rf]')) { open(); } });
  window.RFUI = { open, marks, report, has, calc, lib };
})();
