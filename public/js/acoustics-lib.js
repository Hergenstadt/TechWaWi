/* Beschallung: Lautsprecher-Bibliothek (Herstellerdaten dBTechnologies, Stand 11/2026) und Rechenkern.
   Planungsnäherung für das Direktfeld (Freifeld, ohne Raumakustik, ohne Reflexionen). Kein Ersatz für ArrayCalc, EASE oder Soundvision. */
(function (root) {
  // t: top | sub | mon. spl = Max-SPL (AES75, 1 m). f10/f6 = Untergrenze bei -10 / -6 dB.
  // h = horizontaler Öffnungswinkel (-6 dB), vu/vd = vertikal nach oben/unten relativ zur Gehäuseachse, xo = Trennfrequenz.
  const SPK = [
    { id: 'ig5tr', name: 'Ingenia IG5TR', t: 'top', spl: 135.5, f10: 54, f6: 57, h: 90, vu: 20, vd: 55, xo: 930, w: 35, dim: '280 × 1100 × 380', drv: '3 × 10" + 1,4"', pw: '1600 W RMS', z: 2.0, note: 'Herstellerseite nennt 138 dB und 135,5 dB. Hier 135,5 dB (vorsichtig).' },
    { id: 'ig4tr', name: 'Ingenia IG4TR', t: 'top', spl: 132, f10: 67, f6: 72, h: 110, vu: 20, vd: 70, xo: 1000, w: 18.2, dim: '195 × 956 × 271', drv: '4 × 6,5" + 1,4"', pw: '900 W RMS', z: 2.0 },
    { id: 'ig3tr', name: 'Ingenia IG3TR', t: 'top', spl: 132, f10: 51, f6: 55, h: 110, vu: 20, vd: 70, xo: 960, w: 20.8, dim: '280 × 806 × 393', drv: '2 × 10" + 1,4"', pw: '900 W RMS', z: 2.0 },
    { id: 'ig2tr', name: 'Ingenia IG2TR', t: 'top', spl: 128, f10: 60, f6: 65, h: 100, vu: 15, vd: 65, xo: 1750, w: 12.8, dim: '228 × 646 × 315', drv: '2 × 8" + 1"', pw: '400 W RMS', z: 2.0 },
    { id: 'sub918', name: 'SUB 918', t: 'sub', spl: 134, f10: 42, f6: 48, h: 360, vu: 180, vd: 180, xo: 90, w: 45.5, dim: '720 × 530 × 690', drv: '18"', pw: '900 W RMS', z: 0.4, note: 'Tiefpass 70 bis 110 Hz einstellbar. Gewicht laut Seite 41,8 oder 45,5 kg.', dv: { dMax: 4.5, dStep: .5, dNet: 21, xoList: [70, 80, 90, 100, 110], pol: true, net: 'Aurora Net / RDNet' } },
    { id: 'sub615', name: 'SUB 615', t: 'sub', spl: 131, f10: 42, f6: 47, h: 360, vu: 180, vd: 180, xo: 100, w: 25.5, dim: '430 × 580 × 600', drv: '15"', pw: '600 W RMS', z: 0.4, note: 'Bereich 42 bis 124 Hz (-10 dB). Kein Delay, keine einstellbare Trennfrequenz, Polaritätsschalter. Maße auf der Herstellerseite uneinheitlich. -6-dB-Grenze und Trennung geschätzt.', dv: { dMax: 0, dNet: 0, xoList: null, pol: true, net: '' } },
    { id: 'hype12', name: 'B·Hype 12', t: 'top', spl: 126, f10: 55, f6: 61, h: 120, vu: 25, vd: 60, xo: 2100, w: 13.9, dim: '350 × 645 × 330', drv: '12" + 1"', pw: '400 W Spitze', z: 1.8, note: 'Horizontalwinkel 120° nach Herstellerseite (dort uneinheitlich beschriftet).' },
    { id: 'hype10', name: 'B·Hype 10', t: 'top', spl: 121, f10: 55, f6: 62, h: 120, vu: 25, vd: 60, xo: 2300, w: 9, dim: '295 × 544 × 283', drv: '10" + 1"', pw: '260 W Spitze', z: 1.8, note: 'Horizontalwinkel 120° nach Herstellerseite (dort uneinheitlich beschriftet).' },
    { id: 'pas210', name: 'Omnitronic PAS-210 MK4', t: 'top', spl: 119, f10: 70, f6: 75, h: 90, vu: 30, vd: 30, xo: 2800, w: 18.8, dim: '310 × 520 × 280', drv: '10" + 1"', pw: '200 W RMS (passiv, 8 Ω)', z: 1.8, note: 'Passiv, braucht eine Endstufe. Daten nach Händlerseite (75 Hz bis 20 kHz, 90° × 60°). Vertikal 60° nur als Gesamtwert angegeben, hier symmetrisch. Ältere MK2/MK3 weichen ab.' },
    { id: 'fmx12', name: 'dB Flexsys FMX 12 (Monitor)', t: 'mon', spl: 128, f10: 52, f6: 58, h: 90, vu: 30, vd: 30, xo: 1800, w: 13.9, dim: '465 × 297 × 444', drv: '12" + 1" koaxial', pw: '600 W RMS (aktiv)', z: 0.3, tilt: 40, note: 'Koaxial, Horn 90° × 60° drehbar. Trennfrequenz und Neigung geschätzt.' },
    { id: 'dm12', name: 'DVX DM12 (Wedge)', t: 'mon', spl: 131, f10: 55, f6: 68, h: 90, vu: 20, vd: 20, xo: 1320, w: 17.5, dim: '660 × 305 × 378', drv: '12" + 1,4"', pw: '750 W RMS', z: 0.3, tilt: 40, note: 'Horn 40° × 90° drehbar. Hier 90° horizontal, 40° vertikal, Neigung 40° nach oben.' },
    { id: 'wedge12', name: 'Wedge 12" (B·Hype 12 quer)', t: 'mon', spl: 126, f10: 55, f6: 61, h: 120, vu: 25, vd: 60, xo: 2100, w: 13.9, dim: '350 × 645 × 330', drv: '12" + 1"', pw: '400 W Spitze', z: 0.4, tilt: 45, note: 'B·Hype 12 auf dem 45°-Doppelkeil als Monitor.' }
  ];
  const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const AIR = { 63: 0.0001, 125: 0.0004, 250: 0.0013, 500: 0.0027, 1000: 0.0047, 2000: 0.0099, 4000: 0.0297, 8000: 0.105, 16000: 0.38 }; // dB/m bei 20 °C, 50 %
  // A-Bewertung je Oktavband (dB): Breitband wird als dB(A) berechnet, damit 63 und 125 Hz die Karte nicht dominieren
  const AW = { 63: -26.2, 125: -16.1, 250: -8.6, 500: -3.2, 1000: 0, 2000: 1.2, 4000: 1, 8000: -1.1, 16000: -6.6 }, AWL = {}; Object.keys(AW).forEach(f => AWL[f] = Math.pow(10, AW[f] / 10));
  const C = 343, rad = d => d * Math.PI / 180, lg = Math.log10, wrap = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return a; };
  const byId = id => SPK.find(m => m.id === id);

  // Anteil der Leistung des Lautsprechers (rosa Rauschen) im Oktavband fc, inkl. Flanken außerhalb des Durchlassbereichs
  function share(m, s, fc) {
    const fl = Math.max(m.f10, s.hp || 0), fu = m.t === 'sub' ? Math.max(40, s.lp || m.xo) : 20000, tot = Math.log2(fu / fl);
    const lo = fc / Math.SQRT2, hi = fc * Math.SQRT2, ov = Math.max(0, Math.log2(Math.min(hi, fu) / Math.max(lo, fl)));
    if (ov > 0) return ov / tot;
    const tail = fc < fl ? Math.pow(10, -(m.t === 'sub' ? 18 : (s.hp ? 18 : 12)) * Math.log2(fl / hi) / 10) : Math.pow(10, -24 * Math.log2(lo / fu) / 10);
    return Math.max(1e-6, tail / tot * 0.5);
  }
  // Bündelung wird zu tiefen Frequenzen hin kugelförmig
  function ctl(m, f) { if (m.t === 'sub') return 0.15; const fc = m.xo * 0.8; return Math.min(1, Math.max(0, Math.log2(f / (fc / 4)) / 2)); }

  // Achsen: Drehung r (Gier), Neigung tilt (Nick), Rollen ro. Nur bei ro != 0 wird das volle 3D-Gehäusesystem benötigt.
  function frame(e) {
    if (!e.ro) { e.fv = null; return e; }
    const r = rad(e.r || 0), t = rad(e.tilt || 0), o = rad(e.ro), f = [Math.sin(r) * Math.cos(t), -Math.cos(r) * Math.cos(t), Math.sin(t)], rv = [Math.cos(r), Math.sin(r), 0],
      u = [f[1] * 0 - f[2] * rv[1], f[2] * rv[0] - f[0] * 0, f[0] * rv[1] - f[1] * rv[0]], co = Math.cos(o), si = Math.sin(o);
    e.fv = f; e.rv = [rv[0] * co + u[0] * si, rv[1] * co + u[1] * si, rv[2] * co + u[2] * si]; e.uv = [u[0] * co - rv[0] * si, u[1] * co - rv[1] * si, u[2] * co - rv[2] * si]; return e;
  }
  // Position eines Lautsprechers: auf einem Sub montiert (Distanzstange) folgt er dem Sub
  // Mittelhöhe einer Box inkl. Standfläche (Podest): s.base hebt nur Boden-Boxen an
  function zBase(s, m) { const z = s.z != null ? s.z : (m ? m.z : 0), h = m ? (parseFloat(m.dim.split('×')[1]) || 500) / 1000 : .5, fl = ((m && (m.t === 'mon' || m.t === 'sub')) || z - h / 2 < .45); // Untergrund (Podest / angehobener Raum) aus der 3D-Ansicht: gilt für Boden- und Stativ-Boxen, nicht für Hängendes; s.gs === false schaltet ihn ab
    return z + (fl ? (+s.base || 0) : 0) + (s.gs !== false && z - h / 2 <= 2.6 && api.ground ? (api.ground(s.x, s.y) || 0) : 0); }
  function stackPos(s, list) {
    const m = byId(s.m), par = s.on && list && list.find(q => q.id === s.on && !q.on);
    if (par && byId(par.m) && m) { const pm = byId(par.m), hs = (parseFloat(pm.dim.split('×')[1]) || 500) / 1000, ht = (parseFloat(m.dim.split('×')[1]) || 800) / 1000; return [par.x, par.y, zBase(par, pm) + hs / 2 + (s.pole != null ? s.pole : 1) + ht / 2]; }
    return [s.x, s.y, zBase(s, m)];
  }
  function dirAtt(m, s, f, dx, dy, dz) {
    const dh = Math.hypot(dx, dy), azTo = Math.atan2(dx, -dy) * 180 / Math.PI, elev = Math.atan2(dz, dh) * 180 / Math.PI;
    const relH = wrap(azTo - (s.r || 0)), tilt = s.tilt != null ? s.tilt : (m.tilt || 0), relV = elev - tilt - (m.vu - m.vd) / 2, hv = Math.max(10, (m.vu + m.vd) / 2), hh = Math.max(10, m.h / 2);
    let att = 6 * Math.pow(Math.abs(relH) / hh, 2) + 6 * Math.pow(relV / hv, 2);
    return Math.min(att, 34) * ctl(m, f);
  }


  // Symbol eines Lautsprechers (Gehäuse + Front), gleich in Beschallung und Hallenplan. pos = [x, y] in m.
  function symbolSvg(s, m, pos) {
    if (!m) return ''; const d3 = m.dim.split('×').map(parseFloat), w = Math.max(.25, d3[0] / 1000), d = Math.max(.2, d3[2] / 1000), col = m.t === 'sub' ? '#7c3aed' : m.t === 'mon' ? '#d97706' : '#1f2937';
    return `<g transform="translate(${pos[0]} ${pos[1]}) rotate(${s.r || 0})" opacity="${s.mute ? .35 : 1}"><rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" rx=".04" fill="${col}" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="M${-w / 2} ${-d / 2} L0 ${-d / 2 - Math.max(.18, w * .4)} L${w / 2} ${-d / 2}Z" fill="${col}" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/></g>`;
  }
  // ---------- Halle / Nachhall ----------
  // Nachhallzeit-Verlauf relativ zu RT60 bei 1 kHz (leere Halle) und Absorption des stehenden Publikums je Band
  const RTF = { 63: 1.25, 125: 1.2, 250: 1.1, 500: 1.02, 1000: 1, 2000: .95, 4000: .85, 8000: .7, 16000: .5 };
  const AUDA = { 63: .15, 125: .25, 250: .45, 500: .6, 1000: .75, 2000: .85, 4000: .9, 8000: .9, 16000: .85 }; // m² Sabine je m² belegter Fläche
  const FILL = { empty: 0, half: .5, full: 1 };
  // Hall: { st: 'free'|'empty'|'half'|'full', rt (s, leer, 1 kHz), h (m), area (m²), aud (m² Publikumsfläche) }
  function hallA(hall, f) {
    if (!hall || hall.st === 'free') return 0;
    const V = Math.max(50, (hall.area || 400) * (hall.h || 8)), Ae = 0.161 * V / ((hall.rt || 2) * RTF[f]);
    return Ae + (FILL[hall.st] || 0) * (hall.aud || 0) * AUDA[f];
  }
  const hallRT = (hall, f) => { const A = hallA(hall, f); return A ? 0.161 * Math.max(50, (hall.area || 400) * (hall.h || 8)) / A : 0; };

  // ---------- Vorbereitung ----------
  // Pro Lautsprecher und Band feste Größen vorab berechnen. cfg: { g (Master dB), crest, coh, hall }
  // Parametrische EQ-Bänder (Einmessen): Betrag in dB bei f
  function eqDb(eq, f) { let t = 0; (eq || []).forEach(b => { const A = Math.pow(10, b.g / 40), w0 = 2 * Math.PI * b.f / 48000, al = Math.sin(w0) / (2 * (b.q || 1)), c = Math.cos(w0), w = 2 * Math.PI * f / 48000, ev = a => { const re = a[0] + a[1] * Math.cos(w) + a[2] * Math.cos(2 * w), im = a[1] * Math.sin(w) + a[2] * Math.sin(2 * w); return re * re + im * im; }; t += 10 * lg(ev([1 + al * A, -2 * c, 1 - al * A]) / ev([1 + al / A, -2 * c, 1 - al / A])); }); return t; }
  // Bündelungsmaß Q aus derselben Richtcharakteristik wie der Direktschall (dirAtt/geo), damit Direkt- und Hallfeld zusammenpassen:
  // Q = 4π / ∫ 10^(-att/10) dΩ, Dämpfung quadratisch zum Öffnungswinkel, auf 34 dB begrenzt und mit der Bündelung ct je Band skaliert.
  const QC = {};
  function qModel(hh, hv, c, ct) {
    const cc = Math.round(c / 5) * 5, key = hh + '|' + hv + '|' + cc + '|' + ct.toFixed(2); if (QC[key] != null) return QC[key];
    const st = 4, d2r = Math.PI / 180; let sum = 0;
    for (let el = -90 + st / 2; el < 90; el += st) { const b = 6 * Math.pow((el - cc) / hv, 2), w = Math.cos(el * d2r); for (let az = -180 + st / 2; az < 180; az += st) sum += Math.pow(10, -Math.min(34, 6 * Math.pow(az / hh, 2) + b) * ct / 10) * w; }
    return QC[key] = Math.max(1, 4 * Math.PI / (sum * st * st * d2r * d2r));
  }
  function prep(spks, cfg) {
    cfg = cfg || {}; const crest = cfg.crest != null ? cfg.crest : 12, list = [];
    spks.forEach(s => {
      const m = byId(s.m); if (!m || s.mute) return;
      const sp = stackPos(s, spks), e = { m, x: sp[0], y: sp[1], z: sp[2], ro: s.ro || 0, r: s.r || 0, tilt: s.tilt != null ? s.tilt : (m.tilt || 0), n: Math.max(1, s.n || 1), pol: s.pol ? -1 : 1, d: s.d || 0, hp: s.hp || 0, lp: s.lp || 0, L: {}, ct: {}, Q: {} };
      e.hh = Math.max(10, m.h / 2); e.hv = Math.max(10, (m.vu + m.vd) / 2); e.vc = (m.vu - m.vd) / 2;
      BANDS.forEach(f => { e.ct[f] = ctl(m, f); e.L[f] = m.spl - crest + 10 * lg(share(m, e, f)) + (s.g || 0) + (cfg.g || 0) + (s.eq && s.eq.length ? eqDb(s.eq, f) : 0) + ((cfg.cal || {})[f] || 0) + (m.t === 'sub' ? (s.bd || 0) * 3 * (f <= 125 ? 1 : f === 250 ? .5 : 0) : 0); e.Q[f] = qModel(e.hh, e.hv, e.tilt + e.vc, e.ct[f]); });
      frame(e);
      list.push(e);
    });
    _W = cfg.walls || [];
    const P = { list, rev: {}, cfg, coh: {} };
    BANDS.forEach(f => {
      P.coh[f] = cfg.coh === 'phase' || (cfg.coh !== 'energy' && f <= 125);
      const A = hallA(cfg.hall, f); let E = 0;
      if (A) list.forEach(e => { const Lw = e.L[f] + 10.99 - 10 * lg(e.Q[f]); E += e.n * Math.pow(10, (Lw + 10 * lg(4 / A)) / 10); });
      P.rev[f] = E;
    });
    return P;
  }
  // Wände: Schall hinter einer Wand wird um deren Dämmung (dB) geschwächt. _W wird von prep() gesetzt.
  let _W = [];
  function segX(ax, ay, bx, by, cx, cy, dx, dy) {
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-9) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t > 0.002 && t < 0.998 && u >= 0 && u <= 1;
  }
  // Geometrie eines Lautsprechers zu einem Punkt (einmal je Punkt, dann je Band wiederverwenden)
  function geo(e, x, y, ze) {
    const dx = x - e.x, dy = y - e.y, dz = ze - e.z, dh = Math.hypot(dx, dy), r3 = Math.hypot(dh, dz), r = Math.max(1, r3);
    let relH, relV; if (e.fv) { const af = dx * e.fv[0] + dy * e.fv[1] + dz * e.fv[2], ar = dx * e.rv[0] + dy * e.rv[1] + dz * e.rv[2], au = dz * e.uv[2] + dx * e.uv[0] + dy * e.uv[1]; relH = Math.atan2(ar, af) * 180 / Math.PI; relV = Math.asin(Math.max(-1, Math.min(1, au / (r3 || 1e-9)))) * 180 / Math.PI - e.vc; } else { relH = wrap(Math.atan2(dx, -dy) * 180 / Math.PI - e.r); relV = Math.atan2(dz, dh) * 180 / Math.PI - e.tilt - e.vc; }
    let o = 0; for (let i = 0; i < _W.length; i++) { const w = _W[i]; if (segX(e.x, e.y, x, y, w.ax, w.ay, w.bx, w.by)) o += w.tl; }
    return { r, t: r3 / C, a: Math.min(34, 6 * (relH / e.hh) * (relH / e.hh) + 6 * (relV / e.hv) * (relV / e.hv)), o: Math.min(o, 50) };
  }
  // Raum aus Wänden und Türen: Raster (mask 1 = innen)
  const inRoom = (R, x, y) => { const i = Math.floor((x - R.x) / R.cell), j = Math.floor((y - R.y) / R.cell); return i >= 0 && j >= 0 && i < R.cols && j < R.rows && R.mask[j * R.cols + i] === 1; };
  const ins = (P, x, y) => { if (P.cfg && P.cfg.room) return inRoom(P.cfg.room, x, y); const R = P.cfg && P.cfg.hallRect; return !R || (x >= R.x1 && x <= R.x2 && y >= R.y1 && y <= R.y2); }; // Nachhall nur innerhalb der Halle
  // Direktschall-Energie (p²) eines Bandes im Punkt; Nachhallanteil steht in P.rev[f]
  // Phasenrichtige Summe im Bass: vier Frequenzen je Oktavband, Leistung gemittelt (wie eine Messung mit Bandmittelung).
  // Eine einzige Frequenz je Oktave legt Auslöschungen an feste, unrealistische Stellen.
  const SUBF = {}; BANDS.forEach(f => SUBF[f] = [-.375, -.125, .125, .375].map(k => f * Math.pow(2, k)));
  const _amp = [], _tt = [];
  function direct(P, x, y, ze, f, gs) {
    let en = 0; const coh = P.coh[f], L = P.list;
    for (let i = 0; i < L.length; i++) {
      const e = L[i], g = gs ? gs[i] : geo(e, x, y, ze);
      const p = e.n * Math.pow(10, (e.L[f] - 20 * lg(g.r) - g.a * e.ct[f] - AIR[f] * g.r - g.o) / 20);
      if (coh) { _amp[i] = e.pol * p; _tt[i] = g.t + e.d / 1000; } else en += p * p;
    }
    if (!coh) return en;
    const fs = SUBF[f]; let pw = 0;
    for (let j = 0; j < fs.length; j++) { const w = -2 * Math.PI * fs[j]; let re = 0, im = 0; for (let i = 0; i < L.length; i++) { const ph = w * _tt[i]; re += _amp[i] * Math.cos(ph); im += _amp[i] * Math.sin(ph); } pw += re * re + im * im; }
    return pw / fs.length;
  }
  // Komplexe Summe einer Teilmenge bei genau einer Frequenz (für die Phasenausrichtung Sub zu Top am Referenzpunkt)
  function sumAt(P, idx, x, y, ze, f) {
    const b = BANDS.reduce((a, q) => Math.abs(Math.log2(q / f)) < Math.abs(Math.log2(a / f)) ? q : a, BANDS[0]); let re = 0, im = 0;
    idx.forEach(i => { const e = P.list[i], g = geo(e, x, y, ze), p = e.n * Math.pow(10, (e.L[b] - 20 * lg(g.r) - g.a * e.ct[b] - g.o) / 20), ph = -2 * Math.PI * f * (g.t + e.d / 1000); re += e.pol * p * Math.cos(ph); im += e.pol * p * Math.sin(ph); });
    return [re, im];
  }
  // Pegel (dB) in einem Band (f = 0: Breitband). Gibt auch D/R (dB) im Feld .dr zurück.
  function levelP(P, x, y, ze, f) {
    const gs = P.list.map(e => geo(e, x, y, ze)), bands = f ? [f] : BANDS; let E = 0, D = 0, R = 0;
    const inH = ins(P, x, y); bands.forEach(b => { const w = f ? 1 : AWL[b], d = direct(P, x, y, ze, b, gs) * w; D += d; if (inH) R += P.rev[b] * w; });
    E = D + R; levelP.dr = R > 0 && D > 0 ? 10 * lg(D / R) : 99; return E > 0 ? 10 * lg(E) : -99;
  }
  // Kompatibilität: spl(spks, x, y, ze, band, opt)
  function spl(spks, x, y, ze, band, opt) { opt = opt || {}; return levelP(prep(spks, { g: opt.g, coh: opt.coh, crest: opt.crest, hall: opt.hall }), x, y, ze, band); }

  // ---------- Raster für die Karte: alle Bänder auf einmal ----------
  function grid(P, g) {
    const J0 = g.j0 || 0, J1 = g.j1 != null ? g.j1 : g.rows, n = g.cols * (J1 - J0), out = { 0: new Float32Array(n) }, dout = { 0: new Float32Array(n) }, dr = new Float32Array(n); BANDS.forEach(f => { out[f] = new Float32Array(n); dout[f] = new Float32Array(n); }); const L = P.list;
    for (let j = J0; j < J1; j++) for (let i = 0; i < g.cols; i++) {
      const k = (j - J0) * g.cols + i, x = g.x + (i + .5) * g.cell, y = g.y + (j + .5) * g.cell, gs = L.map(e => geo(e, x, y, g.ze)), inH = ins(P, x, y); let ET = 0, DT = 0, RT = 0;
      BANDS.forEach(f => { const rv = inH ? P.rev[f] : 0, d = direct(P, x, y, g.ze, f, gs), t = d + rv; out[f][k] = t > 0 ? 10 * lg(t) : -99; dout[f][k] = d > 0 ? 10 * lg(d) : -99; ET += t * AWL[f]; DT += d * AWL[f]; RT += rv; if (f === 1000) dr[k] = rv > 0 && d > 0 ? 10 * lg(d / rv) : 40; });
      out[0][k] = ET > 0 ? 10 * lg(ET) : -99; dout[0][k] = DT > 0 ? 10 * lg(DT) : -99;
    }
    return { fields: out, dfields: dout, dr };
  }
  function stats(v) {
    if (!v.length) return null; let mn = 1e9, mx = -1e9, s = 0; v.forEach(q => { if (q < mn) mn = q; if (q > mx) mx = q; s += q; }); const me = s / v.length; let sd = 0, a3 = 0, a6 = 0;
    v.forEach(q => { sd += (q - me) * (q - me); if (Math.abs(q - me) <= 3) a3++; if (Math.abs(q - me) <= 6) a6++; });
    return { mn, mx, me, d: mx - mn, sd: Math.sqrt(sd / v.length), p3: a3 / v.length * 100, p6: a6 / v.length * 100, n: v.length };
  }

  // ---------- Optimierer ----------
  const OB = [125, 250, 500, 1000, 2000, 4000, 8000], MID = [500, 1000, 2000];
  // Zonen sind Rechtecke (x,y,w,h) oder Vielecke (pts)
  function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  const inZone = (z, x, y) => z.pts && z.pts.length > 2 ? inPoly(z.pts, x, y) : (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
  const polyArea = pts => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const zoneArea = z => z.pts && z.pts.length > 2 ? polyArea(z.pts) : z.w * z.h;
  const inRect = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
  function samplePts(zones, max) {
    const tot = zones.reduce((a, z) => a + zoneArea(z), 0); if (!tot) return []; const cell = Math.max(.5, Math.sqrt(tot / max)), pts = [];
    zones.forEach(z => { for (let y = z.y + cell / 2; y < z.y + z.h; y += cell) for (let x = z.x + cell / 2; x < z.x + z.w; x += cell) if (inZone(z, x, y)) pts.push([x, y]); }); return pts;
  }
  const roleOf = s => s.role && s.role !== 'auto' ? s.role : (byId(s.m) || {}).t === 'sub' ? 'sub' : (byId(s.m) || {}).t === 'mon' ? 'mon' : 'main';
  function mid(P, pts, ze) { // mittlerer Pegel je Punkt im Mittenband (dB)
    return pts.map(p => { const gs = P.list.map(e => geo(e, p[0], p[1], ze)); let E = 0; MID.forEach(f => E += direct(P, p[0], p[1], ze, f, gs) + P.rev[f]); return 10 * lg(E / 3); });
  }
  // Punkte, auf die möglichst wenig Schall fallen soll: Wände und Flächen in der Halle ohne Publikum
  function spillPts(cfg, zones) {
    const R = cfg && cfg.hallRect; if (!R) return null; const w = R.x2 - R.x1, h = R.y2 - R.y1; if (w < 3 || h < 3) return null; const step = Math.max(1.5, Math.sqrt(w * h / 200)), ins = .6, wall = [], floor = [];
    for (let x = R.x1 + ins; x <= R.x2 - ins; x += step) { wall.push([x, R.y1 + ins], [x, R.y2 - ins]); } for (let y = R.y1 + ins + step; y < R.y2 - ins; y += step) { wall.push([R.x1 + ins, y], [R.x2 - ins, y]); }
    for (let y = R.y1 + ins + step; y < R.y2 - ins - step / 2; y += step * 1.3) for (let x = R.x1 + ins + step; x < R.x2 - ins - step / 2; x += step * 1.3) if (!zones.some(z => inRect({ x: z.x - .5, y: z.y - .5, w: z.w + 1, h: z.h + 1 }, x, y))) floor.push([x, y]);
    if (cfg.room) { const k = q => inRoom(cfg.room, q[0], q[1]); return { wall: wall.filter(k), floor: floor.filter(k) }; }
    return { wall, floor };
  }
  // Zielfunktion über alle Messpunkte
  // Verwendung: Sprache (Verständlichkeit, wenig Bass, Direkt/Hall), Musik (Bass und Breite zählen), gemischt
  const UW = { speech: { 125: .2, 250: .6, 500: 1, 1000: 1.4, 2000: 1.6, 4000: 1.4, 8000: .7 }, music: { 125: 1, 8000: .8 }, mixed: { 125: .6, 8000: .5 } };
  function cost(P, pts, ze, T, lfT, spill, use) {
    const N = pts.length, Lb = {}; OB.concat([63]).forEach(f => Lb[f] = new Float32Array(N));
    pts.forEach((p, k) => { const gs = P.list.map(e => geo(e, p[0], p[1], ze)); for (const f in Lb) Lb[f][k] = 10 * lg(direct(P, p[0], p[1], ze, +f, gs) + P.rev[+f] + 1e-12); });
    const var_ = a => { let m = 0; a.forEach(q => m += q); m /= N; let v = 0; a.forEach(q => v += (q - m) * (q - m)); return [v / N, m]; };
    let vs = 0, ws = 0, M = 0;
    OB.forEach(f => { const uw = UW[use] || UW.mixed, w = uw[f] != null ? uw[f] : 1, r = var_(Lb[f]); vs += w * r[0]; ws += w; if (MID.includes(f)) M += r[1] / 3; });
    const lo = (var_(Lb[63])[1] + var_(Lb[125])[1]) / 2, vlf = var_(Lb[63])[0] * (use === 'music' ? .9 : use === 'speech' ? .1 : .5);
    let dp = 0; if (use === 'speech' && P.rev[2000] > 0) { let a = 0; pts.forEach(p => { const gs = P.list.map(e => geo(e, p[0], p[1], ze)), d = 10 * lg(direct(P, p[0], p[1], ze, 2000, gs) / P.rev[2000] + 1e-12), v = Math.max(0, 3 - d); a += v * v; }); dp = .25 * a / N; }
    let sp = 0;
    if (spill) { const dm = q => { const gs = P.list.map(e => geo(e, q[0], q[1], ze)); let E = 0; MID.forEach(f => E += direct(P, q[0], q[1], ze, f, gs)); return 10 * lg(E / 3 + 1e-12); };
      const ex = (arr, off) => arr.length ? arr.reduce((a, q) => { const v = Math.max(0, dm(q) - (M - off)); return a + v * v; }, 0) / arr.length : 0; sp = .4 * ex(spill.wall, 8) + .2 * ex(spill.floor, 10); }
    return dp + vs / ws + vlf / ws + 2 * (M - T) * (M - T) + (lfT != null ? .3 * (lo - M - lfT) * (lo - M - lfT) : 0) + sp;
  }
  // Zielfunktion am Direktfeld (wie ArrayCalc/Soundvision): gewollter Pegelabfall je Entfernungsverdopplung ab dem
  // Referenzpunkt (Mitte Publikum), gleicher Frequenzgang überall, Grenzen vorne, Verständlichkeit, Spill.
  // Das Hallfeld ist überall gleich und verdeckt sonst, ob eine Box richtig zeigt. Es zählt nur für Gesamtpegel und Direkt/Hall.
  // X: { T, lfT, spill, use, src [x,y], r0, slope (dB je Verdopplung, negativ), front (dB über Ziel erlaubt) }
  function shapeOf(P, pts, ze, X) {
    const N = pts.length, d = new Float32Array(N), tp = new Float32Array(N), rr = new Float32Array(N), tot = new Float32Array(N), Lb = {}; [63].concat(OB).forEach(f => Lb[f] = new Float32Array(N));
    pts.forEach((p, k) => { const gs = P.list.map(e => geo(e, p[0], p[1], ze)); let Ed = 0, Et = 0;
      for (const f in Lb) { const v = direct(P, p[0], p[1], ze, +f, gs); Lb[f][k] = 10 * lg(v + 1e-12); if (MID.includes(+f)) { Ed += v; Et += v + P.rev[+f]; } }
      d[k] = 10 * lg(Ed / 3 + 1e-12); tot[k] = 10 * lg(Et / 3 + 1e-12); const r = Math.max(.5, Math.hypot(p[0] - X.src[0], p[1] - X.src[1])); rr[k] = r / X.r0; tp[k] = X.slope * Math.log2(Math.max(.25, rr[k])); });
    let m = 0; for (let k = 0; k < N; k++) m += d[k] - tp[k]; m /= N;
    let sh = 0, ws = 0; for (let k = 0; k < N; k++) { const e = d[k] - tp[k] - m, w = rr[k] > 1 && e < 0 ? 1.6 : 1; sh += w * e * e; ws += w; } // hinten zu leise zählt stärker: möglichst wenig Abfall nach ganz hinten
    return { N, d, tp, tot, Lb, sd: Math.sqrt(sh / ws), off: m };
  }
  function costD(P, pts, ze, X) {
    const S = shapeOf(P, pts, ze, X), N = S.N, uw = UW[X.use] || UW.mixed;
    let spec = 0, ws = 0; OB.forEach(f => { const w = uw[f] != null ? uw[f] : 1; let m = 0; for (let k = 0; k < N; k++) m += S.Lb[f][k] - S.d[k]; m /= N; let v = 0; for (let k = 0; k < N; k++) { const e = S.Lb[f][k] - S.d[k] - m; v += e * e; } spec += w * v / N; ws += w; });
    spec = ws ? spec / ws : 0;
    let M = 0; for (let k = 0; k < N; k++) M += S.tot[k]; M /= N;
    let fr = 0; for (let k = 0; k < N; k++) { const ex = S.tot[k] - (X.T + X.front); if (ex > 0) fr += ex * ex; } fr /= N;
    let lo = 0, vlf = 0; { let a = 0; for (let k = 0; k < N; k++) a += 10 * lg(Math.pow(10, S.Lb[63][k] / 10) + P.rev[63] + 1e-12); a /= N; let b = 0; for (let k = 0; k < N; k++) b += 10 * lg(Math.pow(10, S.Lb[125][k] / 10) + P.rev[125] + 1e-12); b /= N; lo = (a + b) / 2;
      let v = 0; for (let k = 0; k < N; k++) { const e = S.Lb[63][k] - a; v += e * e; } vlf = v / N * (X.use === 'music' ? .5 : X.use === 'speech' ? .05 : .25); }
    let dp = 0; if (X.use === 'speech' && P.rev[2000] > 0) { for (let k = 0; k < N; k++) { const dr = S.Lb[2000][k] - 10 * lg(P.rev[2000]), v = Math.max(0, 3 - dr); dp += v * v; } dp = .25 * dp / N; }
    let sp = 0; if (X.spill) { const dm = q => { const gs = P.list.map(e => geo(e, q[0], q[1], ze)); let E = 0; MID.forEach(f => E += direct(P, q[0], q[1], ze, f, gs)); return 10 * lg(E / 3 + 1e-12); }, Md = S.off;
      const ex = (arr, off) => arr.length ? arr.reduce((a, q) => { const v = Math.max(0, dm(q) - (Md - off)); return a + v * v; }, 0) / arr.length : 0; sp = .4 * ex(X.spill.wall, 8) + .2 * ex(X.spill.floor, 10); }
    return 1.5 * S.sd * S.sd + .7 * spec + vlf + 2 * (M - X.T) * (M - X.T) + .5 * fr + (X.lfT != null ? .3 * (lo - M - X.lfT) * (lo - M - X.lfT) : 0) + dp + sp;
  }
  // Zielfunktion nur für Bässe (Delay/Polarität der Subs)
  function costLF(P, pts, ze) {
    let v = 0; [63, 125].forEach(f => { const a = pts.map(p => 10 * lg(direct(P, p[0], p[1], ze, f) + P.rev[f] + 1e-12)), m = a.reduce((x, y) => x + y, 0) / a.length; v += a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length - .15 * m; }); return v;
  }
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (v, st) => Math.round(v / st) * st;

  // in: { spk[], aud[] (t:'aud'|'stage'), cfg, ze, T (Zielpegel), lfT, perm{...}, haas } – Rückgabe: { spk (neu), items, before, after, notes }
  function optimize(inp, progress) {
    const perm = inp.perm || {}, notes = [], ze = inp.ze || 1.7, T = inp.T != null ? inp.T : 100, lfT = inp.lfT;
    const spk = inp.spk.map(s => Object.assign({}, s)), orig = inp.spk.map(s => Object.assign({}, s));
    const zonesA = inp.aud.filter(a => a.t !== 'stage'), zonesS = inp.aud.filter(a => a.t === 'stage');
    const ptsA = samplePts(zonesA, 450), ptsS = samplePts(zonesS, 200);
    if (!ptsA.length) throw new Error('Keine Publikumsfläche. Bitte zuerst eine Publikumsfläche aufziehen.');
    const grpA = spk.filter(s => roleOf(s) !== 'mon' && !s.mute), grpM = spk.filter(s => roleOf(s) === 'mon' && !s.mute);
    const mk = (list, extra) => prep(list, Object.assign({}, inp.cfg));
    const free = s => !s.lock, fr = (s, k) => !s.lock && !(s.lk && s.lk[k]);
    const syncStack = () => spk.forEach(s => { if (s.on) { const q = stackPos(s, spk); s.x = q[0]; s.y = q[1]; s.z = q[2]; } });
    syncStack();
    let evals = 0, MAX = 6000; const tick = (msg) => { if (progress && evals % 40 === 0) progress(Math.min(.97, evals / MAX), msg); };
    const spill = spillPts(inp.cfg, inp.aud);
    // Zielverlauf: Referenz = Mitte des Publikums, Abfall je Entfernungsverdopplung (Sprache −2, Musik −3 dB), Reserve je Box
    const use = inp.use || 'mixed', res = perm.reserve != null && !isNaN(+perm.reserve) ? Math.max(0, +perm.reserve) : 6;
    const slope = inp.slope != null && !isNaN(+inp.slope) ? Math.min(0, +inp.slope) : ({ speech: -2, music: -3, mixed: -2.5 })[use] || -2.5;
    const Cc = [ptsA.reduce((a, p) => a + p[0], 0) / ptsA.length, ptsA.reduce((a, p) => a + p[1], 0) / ptsA.length];
    const srcL = grpA.filter(s => roleOf(s) === 'main'), srcU = srcL.length ? srcL : grpA.filter(s => roleOf(s) !== 'sub').length ? grpA.filter(s => roleOf(s) !== 'sub') : grpA;
    const src = srcU.length ? [srcU.reduce((a, q) => a + q.x, 0) / srcU.length, srcU.reduce((a, q) => a + q.y, 0) / srcU.length] : Cc, r0 = Math.max(1, Math.hypot(Cc[0] - src[0], Cc[1] - src[1]));
    const X = { T, lfT, spill, use, src, r0, slope, front: 6 };
    const JA = () => { evals++; return costD(mk(grpA), ptsA, ze, X); };
    const JM = () => { evals++; return cost(mk(grpM), ptsS, ze, T, null, null, inp.use); };
    const stat = (list, pts) => { const P = mk(list), v = mid(P, pts, ze), b = pts.map(p => levelP(P, p[0], p[1], ze, 0)); return { mid: stats(v), broad: stats(b), shape: shapeOf(P, pts, ze, X).sd }; };
    const before = { aud: stat(grpA, ptsA), stage: ptsS.length && grpM.length ? stat(grpM, ptsS) : null };
    // Lmax: alle Lautsprecher auf 0 dB
    const LmaxOf = () => stats(mid(prep(grpA.map(s => Object.assign({}, s, { g: -res })), Object.assign({}, inp.cfg, { g: 0 })), ptsA, ze)).me; let Lmax = LmaxOf();

    // --- Schritt 1: Anfangsausrichtung auf den eigenen Bereich (Voronoi über Abstand) ---
    const main = grpA.filter(s => roleOf(s) !== 'sub');
    const cen = pts => { const c = pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]); return [c[0] / pts.length, c[1] / pts.length]; };
    const C = cen(ptsA), zone = {};
    main.forEach(s => zone[s.id] = []);
    if (main.length) ptsA.forEach(p => { let b = null, bd = 1e9; main.forEach(s => { const d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < bd) { bd = d; b = s; } }); zone[b.id].push(p); });
    const aimAt = (s, c, o) => {
      const m = byId(s.m), z = s.z != null ? s.z : m.z, dh = Math.hypot(c[0] - s.x, c[1] - s.y);
      if (perm.pan && fr(s, 'r') && dh > .5) s.r = rnd(cl(Math.atan2(c[0] - s.x, -(c[1] - s.y)) * 180 / Math.PI, o.r - perm.panR, o.r + perm.panR), .5);
      if (perm.tilt && fr(s, 't')) { const el = Math.atan2(ze - z, dh) * 180 / Math.PI, base = m.tilt || 0; s.tilt = rnd(cl(el + (m.t === 'mon' ? 0 : -(m.vu - m.vd) / 2), (o.tilt != null ? o.tilt : base) - perm.tiltR, (o.tilt != null ? o.tilt : base) + perm.tiltR), .5); }
    };
    const oTilt = s => s.tilt != null ? s.tilt : (byId(s.m).tilt || 0);
    grpA.forEach(s => { if (roleOf(s) === 'sub') return; const pts = zone[s.id]; if (pts && pts.length) { const o = orig.find(q => q.id === s.id); o.tilt0 = oTilt(o); aimAt(s, cen(pts.length > 4 ? pts : ptsA), { r: o.r || 0, tilt: o.tilt0 }); } });
    if (ptsS.length) { const Cs = cen(ptsS); grpM.forEach(s => { const o = orig.find(q => q.id === s.id); aimAt(s, Cs, { r: o.r || 0, tilt: oTilt(o) }); }); }

    // --- Schritt 2: Koordinatensuche über erlaubte Parameter ---
    const params = (s, o, grp) => {
      const m = byId(s.m), l = []; if (!free(s)) return l; const sub = roleOf(s) === 'sub';
      if (perm.pan && !sub && fr(s, 'r')) l.push({ k: 'r', st: [10, 5, 2.5], lo: (o.r || 0) - perm.panR, hi: (o.r || 0) + perm.panR, wrap: 1 });
      if (perm.roll && !sub && fr(s, 'ro')) l.push({ k: 'ro', st: [20, 10, 5], lo: (o.ro || 0) - (perm.rollR != null ? perm.rollR : 90), hi: (o.ro || 0) + (perm.rollR != null ? perm.rollR : 90) });
      if (perm.tilt && !sub && fr(s, 't')) { const t0 = oTilt(o); l.push({ k: 'tilt', st: [8, 4, 2], lo: t0 - perm.tiltR, hi: t0 + perm.tiltR }); }
      if (perm.gain && fr(s, 'g')) l.push({ k: 'g', st: [4, 2, .5], lo: Math.min(-res, -(perm.gainMin || 15)), hi: -res });
      if (perm.pos && fr(s, 'p') && !s.on && !s.arr) { l.push({ k: 'x', st: [1, .5, .25], lo: o.x - perm.posR, hi: o.x + perm.posR }); l.push({ k: 'y', st: [1, .5, .25], lo: o.y - perm.posR, hi: o.y + perm.posR }); }
      if (perm.pos && perm.zR > 0 && fr(s, 'z') && !s.on && !s.arr) l.push({ k: 'z', st: [.5, .25], lo: (o.z != null ? o.z : m.z) - perm.zR, hi: (o.z != null ? o.z : m.z) + perm.zR });
      return l;
    };
    const descend = (grp, J, label, lv0 = 0, lv1 = 3, cap = MAX) => {
      const ps = []; grp.forEach(s => { const o = orig.find(q => q.id === s.id); params(s, o, grp).forEach(p => ps.push(Object.assign({ s }, p))); });
      if (!ps.length) return;
      for (let lvl = lv0; lvl < lv1; lvl++) for (let pass = 0; pass < 3; pass++) {
        let imp = false;
        ps.forEach(p => {
          if (p.st[lvl] == null) return; const s = p.s, cur = s[p.k] != null ? s[p.k] : (p.k === 'z' ? byId(s.m).z : p.k === 'tilt' ? oTilt(s) : 0); let best = J(), bv = cur;
          [-1, 1].forEach(dir => { const nv = cl(rnd(cur + dir * p.st[lvl], p.k === 'r' || p.k === 'tilt' || p.k === 'ro' ? .5 : .05), p.lo, p.hi); if (nv === cur) return; s[p.k] = nv; const j = J(); if (j < best - 1e-4) { best = j; bv = nv; } s[p.k] = cur; });
          if (bv !== cur) { s[p.k] = bv; imp = true; } tick(label); if (evals > cap) return;
        });
        if (!imp || evals > cap) break;
      }
    };
    if (progress) progress(.05, 'Ausrichtung und Pegel');
    // Gain-Startwert: alle auf 0 dB, damit der Zielpegel-Term die Pegel von oben herunterregelt
    if (perm.gain) grpA.concat(grpM).forEach(s => { if (fr(s, 'g')) s.g = -res; });
    // Grobsuche von mehreren Startpunkten (geometrische Ausrichtung, Ausgangslage, vier Varianten) mit weniger Punkten,
    // danach Feinsuche vom besten Start mit allen Punkten. Eine einzige Startlage bleibt sonst oft in mittelmäßigen Lösungen hängen.
    const KEYS = ['r', 'tilt', 'g', 'ro', 'x', 'y', 'z'], snap = () => grpA.map(s => { const o = {}; KEYS.forEach(k => o[k] = s[k]); return o; });
    const restore = st => st.forEach((o, i) => KEYS.forEach(k => { if (o[k] === undefined) delete grpA[i][k]; else grpA[i][k] = o[k]; }));
    const ptsC = ptsA.length > 160 ? ptsA.filter((_, i) => i % Math.ceil(ptsA.length / 160) === 0) : ptsA;
    const JAc = () => { evals++; return costD(mk(grpA), ptsC, ze, X); };
    let seed = 1234567; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const base = snap(), starts = [base, grpA.map(s => { const o = orig.find(q => q.id === s.id), r = {}; KEYS.forEach(k => r[k] = o[k]); if (perm.gain && fr(s, 'g')) r.g = -res; return r; })];
    for (let i = 0; i < 4; i++) starts.push(base.map((o, j) => { const s = grpA[j], q = Object.assign({}, o), or = orig.find(z => z.id === s.id); if (!free(s) || roleOf(s) === 'sub') return q;
      if (perm.pan && fr(s, 'r')) q.r = cl(rnd((o.r || 0) + (rand() - .5) * perm.panR, .5), (or.r || 0) - perm.panR, (or.r || 0) + perm.panR);
      if (perm.tilt && fr(s, 't')) { const t0 = oTilt(or); q.tilt = cl(rnd((o.tilt != null ? o.tilt : t0) + (rand() - .5) * perm.tiltR, .5), t0 - perm.tiltR, t0 + perm.tiltR); }
      if (perm.gain && fr(s, 'g')) q.g = cl(rnd(-res - rand() * 6, .5), Math.min(-res, -(perm.gainMin || 15)), -res); return q; }));
    let best = null; const capC = Math.round(MAX * .5 / starts.length);
    starts.forEach((st, i) => { restore(st); const lab = `Grobsuche ${i + 1} von ${starts.length}`; if (progress) progress(.05 + .4 * i / starts.length, lab); descend(grpA, JAc, lab, 0, 2, evals + capC); const j = JAc(); if (!best || j < best.j) best = { j, st: snap(), i }; });
    restore(best.st);
    descend(grpA, JA, 'Feinsuche'); if (ptsS.length && grpM.length) descend(grpM, JM, 'Monitore');
    // Pegel noch einmal fein auf den Zielpegel ziehen (gemeinsamer Offset der Mains)
    if (perm.gain) {
      const fixG = (grp, pts) => { const frees = grp.filter(s => fr(s, 'g') && roleOf(s) !== 'sub'); if (!frees.length) return; for (let i = 0; i < 6; i++) { const M = stats(mid(mk(grp), pts, ze)).me, dG = T - M; if (Math.abs(dG) < .3) break; frees.forEach(s => s.g = cl(rnd((s.g || 0) + dG, .5), Math.min(-res, -(perm.gainMin || 15)), -res)); evals++; } };
      fixG(grpA, ptsA); if (ptsS.length && grpM.length) fixG(grpM, ptsS);
      const subs = grpA.filter(s => roleOf(s) === 'sub' && fr(s, 'g')); // Sub-Pegel relativ zu den Tops (Bassanteil)
      if (subs.length && main.length && lfT != null) { let best = 1e9, bg = 0; for (let g = -12; g <= 6; g += 1) { subs.forEach(s => s.g = cl(g, Math.min(-res, -(perm.gainMin || 15)), -res)); const P = mk(grpA), lo = [63, 125].map(f => ptsA.reduce((a, p) => a + 10 * lg(direct(P, p[0], p[1], ze, f) + P.rev[f] + 1e-12), 0) / ptsA.length), mm = stats(mid(P, ptsA, ze)).me, d = Math.abs((lo[0] + lo[1]) / 2 - mm - lfT); evals++; if (d < best) { best = d; bg = g; } } subs.forEach(s => s.g = cl(bg, -(perm.gainMin || 15), 0)); }
    }

    syncStack();
    // --- Schritt 3: Delay (Laufzeit-Ausrichtung), Polarität, Filter ---
    if (progress) progress(.7, 'Delay und Frequenzweiche');
    const subs = grpA.filter(s => roleOf(s) === 'sub'), fills = main.filter(s => roleOf(s) === 'fill'), mains = main.filter(s => roleOf(s) === 'main');
    const dist = (s, c) => Math.hypot(s.x - c[0], s.y - c[1], (s.z != null ? s.z : byId(s.m).z) - ze);
    if (perm.filt && subs.length && main.length && (byId(subs[0].m).dv || {}).xoList !== null) { // Trennfrequenz: Tops-Hochpass = Sub-Tiefpass
      const lst = (byId(subs[0].m).dv || {}).xoList || [70, 80, 90, 100, 110]; let best = 1e9, bl = lst[0];
      lst.forEach(lp => { subs.forEach(s => { if (free(s)) s.lp = lp; }); mains.concat(fills).forEach(s => { if (free(s)) s.hp = lp; }); const j = costLF(mk(grpA), ptsA, ze); evals++; if (j < best) { best = j; bl = lp; } });
      subs.forEach(s => { if (free(s)) s.lp = bl; }); mains.concat(fills).forEach(s => { if (free(s)) s.hp = bl; });
    }
    if (perm.delay) {
      let Dm = 0; const mAvg = mains.length ? mains.reduce((a, s) => a + dist(s, C), 0) / mains.length : 0;
      const gArr = subs.filter(q => q.drel != null), gD = gArr.length ? gArr.reduce((a, q) => a + dist(q, C), 0) / gArr.length : 0;
      subs.forEach(s => { if (!fr(s, 'd')) return; if (s.drel != null) { const rw = (mAvg - gD) / C_; s.d = Math.max(0, rw) + s.drel / 1000; if (rw < 0) Dm = Math.max(Dm, -rw); return; } const raw = (mAvg - dist(s, C)) / C_; s.d = Math.max(0, raw); if (raw < 0) Dm = Math.max(Dm, -raw); });
      mains.forEach(s => { if (fr(s, 'd')) s.d = Dm; });
      fills.forEach(s => { if (!fr(s, 'd')) return; const pts = zone[s.id] && zone[s.id].length ? zone[s.id] : ptsA, A = cen(pts); let tm = 1e9; mains.forEach(q => { tm = Math.min(tm, dist(q, A) / C_ + (q.d || 0) / 1000); }); if (tm === 1e9) tm = dist(s, A) / C_; s.d = Math.max(0, (tm - dist(s, A) / C_) * 1000 + (inp.haas != null ? inp.haas : 8)); });
      subs.forEach(s => { if (fr(s, 'd')) s.d = Math.round(s.d * 1000 * 4) / 4; }); mains.forEach(s => { if (fr(s, 'd')) s.d = Math.round(s.d * 1000 * 4) / 4; });
      // Übergang Sub zu Top: Phase an der Trennfrequenz am Referenzpunkt (Mitte Publikum) gleichziehen, kürzester Weg
      { const fx = subs[0].lp || byId(subs[0].m).xo || 90, P0 = mk(grpA), iS = [], iT = []; grpA.forEach((s, i) => { const ro = roleOf(s); if (ro === 'sub') iS.push(i); else if (ro === 'main') iT.push(i); });
        if (P0.list.length === grpA.length && iS.length && iT.length && subs.every(s => fr(s, 'd') && s.drel == null)) {
          const a = sumAt(P0, iT, Cc[0], Cc[1], ze, fx), b = sumAt(P0, iS, Cc[0], Cc[1], ze, fx), per = 1000 / fx;
          let dt = (Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) / (2 * Math.PI * fx) * 1000; dt = ((dt % per) + per * 1.5) % per - per / 2;
          const nd = subs.map(s => (s.d || 0) + dt), mn = Math.min(...nd), sh = mn < 0 ? -mn : 0;
          subs.forEach((s, i) => { s.d = nd[i] + sh; }); if (sh) main.forEach(s => { if (fr(s, 'd')) s.d = (s.d || 0) + sh; }); } }
      subs.forEach(s => { if (!fr(s, 'd') || s.drel != null) return; let best = costLF(mk(grpA), ptsA, ze), bd = s.d; for (let dd = -2; dd <= 2; dd += .25) { const nv = Math.max(0, bd + dd); if (nv === s.d) continue; const old = s.d; s.d = nv; const j = costLF(mk(grpA), ptsA, ze); evals++; if (j < best - 1e-4) { best = j; bd = nv; } s.d = old; } s.d = bd; });
    }
    if (perm.pol && subs.length && main.length) subs.forEach(s => { if (!fr(s, 'd') || s.drel != null) return; const a = costLF(mk(grpA), ptsA, ze); s.pol = !s.pol; const b = costLF(mk(grpA), ptsA, ze); evals++; if (b >= a - 1e-4) s.pol = !s.pol; });
    // Geräte-Raster (z. B. SUB 918: Delay in 0,5-ms-Schritten am Gerät)
    spk.forEach(s => { const m = byId(s.m); if (s.d != null) { const dv = m.dv; s.d = dv && dv.dStep ? Math.round(s.d / dv.dStep) * dv.dStep : Math.round(s.d * 10) / 10; } });
    // Verzögerung normieren: kleinster Delay der Gesamtanlage auf 0
    const mnD = Math.min(...grpA.map(s => s.d || 0)); if (perm.delay && mnD > 0) grpA.forEach(s => { if (free(s)) s.d = Math.round((s.d - mnD) * 100) / 100; });
    const after = { aud: stat(grpA, ptsA), stage: ptsS.length && grpM.length ? stat(grpM, ptsS) : null };

    if (!zonesS.length && grpM.length) notes.push('Monitore nicht optimiert: keine Bühnenfläche (Typ „Bühne“) vorhanden.');
    Lmax = LmaxOf(); // mit der fertigen Ausrichtung
    if (Lmax < T) notes.push(`Zielpegel ${T} dB wird mit ${res} dB Reserve je Box nicht erreicht. Maximal möglich im Mittel: ${(Math.round(Lmax * 10) / 10)} dB.`);
    { const hot = grpA.concat(grpM).filter(s => (s.g || 0) > -res + 1e-6); if (hot.length) notes.push(`${hot.length} Lautsprecher mit weniger als ${res} dB Reserve (Pegel über −${res} dB). Mehr oder größere Boxen einplanen oder den Zielpegel senken.`); }
    if (perm.gain && Math.abs(after.aud.mid.me - T) > 1 && Lmax >= T) notes.push('Zielpegel konnte durch die gesperrten Parameter nicht genau getroffen werden.');
    if (after.aud.mid.sd > 3.5) notes.push('Gleichmäßigkeit bleibt über 3,5 dB Standardabweichung. Mehr Lautsprecher, Fills oder größere Verstellbereiche helfen.');
    return { spk, orig, before, after, notes, Lmax, T, evals, nPts: ptsA.length, X: { slope, r0, src, res, start: best ? best.i : 0 } };
  }
  // Kennzahlen einer Konfiguration (für den Variantenvergleich)
  function evaluate(spk, aud, cfg, ze) {
    const pts = samplePts(aud.filter(a => a.t !== 'stage'), 450), list = spk.filter(s => roleOf(s) !== 'mon' && !s.mute); if (!pts.length || !list.length) return null;
    const P = prep(list, cfg), band = f => stats(pts.map(p => levelP(P, p[0], p[1], ze, f))), drv = pts.map(p => { levelP(P, p[0], p[1], ze, 1000); return levelP.dr; });
    const Pf = prep(list.map(s => Object.assign({}, s, { g: 0 })), Object.assign({}, cfg, { g: 0 }));
    return { mid: stats(mid(P, pts, ze)), bass: band(125).me, hf: band(4000).me, dr: drv.reduce((a, b) => a + b, 0) / drv.length, Lmax: stats(mid(Pf, pts, ze)).me };
  }

  // ---------- Sub-Anordnungen ----------
  const ARR = { contact: 'Auf Kontakt (Reihe)', gap: 'Zahnlücke', free: 'Freistehend gespreizt', cardio: 'Gedreht (Cardioid)' };
  const SPN = { contact: 'auf Kontakt', gap: 'Zahnlücke', free: 'gespreizt', span: 'wie aufgestellt' }, PATN = { front: 'alle nach vorn', alt: 'abwechselnd 180° gedreht', block: 'hintere Reihe gedreht' }, STN = { 0: '', zig: ', versetzt vor und zurück', arc: ', Bogen nach außen' };
  const arrName = c => SPN[c.sp] + ', ' + PATN[c.pat] + (STN[c.st || 0] || '');
  function subRow(o) {
    const m = byId(o.m), n = Math.max(1, Math.min(32, o.n | 0 || 1)), d3 = m.dim.split('×').map(parseFloat), w = d3[0] / 1000, dp = d3[2] / 1000, r = o.r || 0, rr = rad(r),
      fv = [Math.sin(rr), -Math.cos(rr)], lv = [Math.cos(rr), Math.sin(rr)], out = [], ms = Math.round(dp / C * 1000 * 100) / 100,
      t = o.type, sp0 = o.sp || (t === 'gap' ? 'gap' : t === 'free' ? 'free' : 'contact'), pat = o.pat || (t === 'cardio' ? 'block' : 'front'), st = o.st || 0,
      sp = sp0 === 'gap' ? 2 * w : sp0 === 'free' ? Math.max(2, 3 * w) : sp0 === 'span' && n > 1 ? Math.max(w, (o.span || w * n) / (n - 1)) : w;
    const put = (i, cnt, spc, back, extra) => { const l = (i - (cnt - 1) / 2) * spc; out.push(Object.assign({ m: m.id, x: Math.round((o.cx + lv[0] * l + fv[0] * back) * 100) / 100, y: Math.round((o.cy + lv[1] * l + fv[1] * back) * 100) / 100, r, arr: sp0 + '/' + pat + '/' + st, bd: o.bd || 0 }, extra || {})); };
    if (pat === 'block' && n > 1) {
      const nr = Math.floor(n / 2), nf = n - nr;
      for (let i = 0; i < nf; i++) put(i, nf, sp, dp / 2, { drel: 0 });
      for (let i = 0; i < nr; i++) put(i + (nf - nr) / 2, nf, sp, -dp / 2, { r: (r + 180) % 360, pol: true, drel: ms, d: ms });
    } else if (pat === 'alt' && n > 1) {
      for (let i = 0; i < n; i++) i % 2 ? put(i, n, sp, -dp / 2, { r: (r + 180) % 360, pol: true, drel: ms, d: ms }) : put(i, n, sp, dp / 2, { drel: 0 });
    } else for (let i = 0; i < n; i++) {
      if (st === 'zig' && n > 1) i % 2 ? put(i, n, sp, -dp / 2, {}) : put(i, n, sp, dp / 2, { d: ms }); // der vordere Sub wird um die Tiefe verzögert, damit alle zusammen beim Publikum ankommen
      else if (st === 'arc' && n > 1) put(i, n, sp, 0, { r: ((r + (i - (n - 1) / 2) * 10) % 360 + 360) % 360 });
      else put(i, n, sp, 0);
    }
    return out;
  }
  // Vergleicht die Anordnungen nur für den Bassbereich (63 und 125 Hz) im Publikum und hinter der Reihe.
  function subCompare(inp) {
    const zones = inp.aud.filter(a => a.t !== 'stage'), pts = samplePts(zones, 450), ze = inp.ze || 1.7, o = inp.row; if (!pts.length) throw new Error('Keine Publikumsfläche vorhanden.');
    const rr = rad(o.r || 0), fv = [Math.sin(rr), -Math.cos(rr)], lv = [Math.cos(rr), Math.sin(rr)], rear = []; const front = []; for (let d = 4; d <= 12; d += 2) for (let l = -6; l <= 6; l += 3) { rear.push([o.cx - fv[0] * d + lv[0] * l, o.cy - fv[1] * d + lv[1] * l]); front.push([o.cx + fv[0] * d + lv[0] * l, o.cy + fv[1] * d + lv[1] * l]); }
    const combos = []; (o.span ? ['contact', 'gap', 'free', 'span'] : ['contact', 'gap', 'free']).forEach(sp => (o.n > 1 ? ['front', 'alt', 'block'] : ['front']).forEach(pat => (o.n > 1 && pat === 'front' ? [0, 'zig', 'arc'] : [0]).forEach(st => combos.push({ sp, pat, st })))); if (o.n === 1) combos.length = 1;
    const rows = combos.map(cb => {
      const type = cb.sp + '/' + cb.pat + '/' + cb.st, list = subRow(Object.assign({}, o, cb)), P = prep(list.map((q, i) => Object.assign({ id: 'q' + i }, q)), Object.assign({}, inp.cfg, { g: 0, coh: 'auto', hall: { st: 'free' }, walls: [] }));
      const lv_ = (arr, f) => arr.map(q => levelP(P, q[0], q[1], ze, f)), sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return [Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length), m]; };
      const r63 = sd(lv_(pts, 63)), r125 = sd(lv_(pts, 125)), q63 = sd(lv_(rear, 63))[1], q125 = sd(lv_(rear, 125))[1], f63 = sd(lv_(front, 63))[1], f125 = sd(lv_(front, 125))[1], s = (r63[0] + r125[0]) / 2, mean = (r63[1] + r125[1]) / 2, back = (q63 + q125) / 2 - (f63 + f125) / 2;
      return { type, name: arrName(cb), cb, sd: s, mean, rear: back, spk: list };
    }), mx = Math.max(...rows.map(r => r.mean)); rows.forEach(r => r.score = r.sd + .35 * Math.max(0, 6 + r.rear) + .2 * (mx - r.mean));
    rows.sort((a, b) => a.score - b.score); const best = rows[0], m = byId(o.m), notes = [], cb = best.cb; if (rows.length > 8) rows.length = 8;
    if (cb.pat === 'alt' || cb.pat === 'block') notes.push('Gedrehte Subs mit Polarität invertiert und Delay ' + (best.spk.find(q => q.drel) || { drel: 0 }).drel + ' ms (Tiefe geteilt durch Schallgeschwindigkeit). ' + (m.dv && !m.dv.dMax && !m.dv.dNet ? m.name + ' hat keinen Delay, dafür wird ein externer Controller gebraucht.' : ''));
    if (cb.st === 'zig') notes.push('Der vordere Sub bekommt ' + (best.spk.find(q => q.d) || { d: 0 }).d + ' ms Delay, damit alle Subs beim Publikum zusammen ankommen.');
    notes.push((cb.pat !== 'front' ? 'Spart Bass auf der Bühne und hinter der Reihe, braucht aber Delay und Polarität. ' : '') + (cb.sp === 'contact' ? 'Auf Kontakt koppeln die Subs am besten und liefern den meisten Pegel, die Ränder werden dünner.' : cb.sp === 'gap' ? 'Mit Lücken wird die Abdeckung über die Breite gleichmäßiger, der Kopplungsgewinn sinkt etwas.' : cb.sp === 'span' ? 'Die Subs bleiben über die bisherige Breite verteilt.' : 'Weit gespreizte Subs decken die Breite gleichmäßig ab, koppeln aber kaum.'));
    return { rows, best: best.type, notes };
  }

  // ---------- Sub-Linie: verfügbare Breite + Ziel → beste Reihe ----------
  // Lagen: block (Mitte, Abstand variabel), even (gleichmäßig über die ganze Breite), edges (zwei Gruppen an den Rändern)
  // Bewertung: Mittel über 50/63/80/100 Hz im Publikum, Streuung (Gleichmäßigkeit), Pegel hinter der Reihe (Bühne).
  function subPlan(o) {
    const m = byId(o.m), n = Math.max(1, Math.min(32, o.n | 0 || 1)), width = Math.max(0, +o.width || 0), d3 = m.dim.split('×').map(parseFloat), w = d3[0] / 1000, dp = d3[2] / 1000, r = o.r || 0;
    const rr = rad(r), fv = [Math.sin(rr), -Math.cos(rr)], lv = [Math.cos(rr), Math.sin(rr)], ms = Math.round(dp / C * 1000 * 100) / 100, F = [63, 125], lam = C / (2 * 100);
    const zones = o.aud.filter(a => a.t !== 'stage'), pts = samplePts(zones, 220), ze = o.ze || 1.7;
    if (!pts.length) throw new Error('Keine Publikumsfläche vorhanden.');
    const rear = [], front = []; for (let d = 4; d <= 12; d += 2) for (let l = -6; l <= 6; l += 3) { rear.push([o.cx - fv[0] * d + lv[0] * l, o.cy - fv[1] * d + lv[1] * l]); front.push([o.cx + fv[0] * d + lv[0] * l, o.cy + fv[1] * d + lv[1] * l]); }
    const mk = (xs, ys) => xs.map((l, i) => ({ l, arr: ys[i] }));
    const place = (lay, ls) => ls.map((l, i) => ({ m: m.id, x: Math.round((o.cx + lv[0] * l) * 100) / 100, y: Math.round((o.cy + lv[1] * l) * 100) / 100, r, arr: lay + '/' + i, bd: o.bd || 0, d: 0 }));
    const cands = [];
    const half = n / 2;
    const add = (lay, s, ls) => cands.push({ lay, s, ls });
    if (n === 1) add('single', 0, [0]);
    else {
      const maxS = width / (n - 1);
      for (let s = w; s <= Math.max(w, maxS) + 1e-6; s += Math.max(0.05, w * 0.25)) {
        const ls = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * s);
        if (Math.abs(ls[0]) * 2 <= width + 1e-6) add('block', s, ls);
      }
      add('even', maxS, Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * maxS));
      const nl = Math.ceil(n / 2), nr = n - nl;
      if (n >= 4) for (let s = w; s <= Math.max(w, width / Math.max(nl, nr, 2)) + 1e-6; s += Math.max(0.05, w * 0.25)) {
        const ls = []; for (let i = 0; i < nl; i++) ls.push(-width / 2 + i * s); for (let i = 0; i < nr; i++) ls.push(width / 2 - i * s);
        add('edges', s, ls);
      }
    }
    const names = { single: 'Einzeln', block: 'Block Mitte', even: 'Gleichmäßig verteilt', edges: 'Gruppen an den Rändern' };
    const rows = cands.map(cd => {
      const spk = place(cd.lay, cd.ls), list = spk.map((q, i) => Object.assign({ id: 'q' + i }, q));
      const P = prep(list, Object.assign({}, o.cfg, { g: 0, coh: 'auto', hall: { st: 'free' }, walls: [] }));
      const avg = (arr, f) => arr.map(q => F.reduce((a, fr) => a + levelP(P, q[0], q[1], ze, fr), 0) / F.length);
      const sdv = a => { const mu = a.reduce((x, y) => x + y, 0) / a.length; return [Math.sqrt(a.reduce((x, y) => x + (y - mu) * (y - mu), 0) / a.length), mu]; };
      const [sd, mean] = sdv(avg(pts)), rb = sdv(avg(rear))[1], rf = sdv(avg(front))[1], back = rb - rf, srt = cd.ls.slice().sort((a, b) => a - b), gapMax = srt.reduce((a, v, i) => i ? Math.max(a, v - srt[i - 1]) : a, 0), alias = n > 1 && gapMax > lam + 1e-6;
      return { type: cd.lay + '/' + cd.s.toFixed(2), layout: cd.lay, s: cd.s, ls: cd.ls, gap: gapMax, name: names[cd.lay] + (cd.lay === 'even' || cd.lay === 'single' ? '' : ', Abstand ' + cd.s.toFixed(1) + ' m'), sd, mean, rear: back, alias, spk };
    });
    const mx = Math.max(...rows.map(r => r.mean)), mn = Math.min(...rows.map(r => r.sd)), goal = o.goal || 'even';
    rows.forEach(r => {
      const pen = r.alias ? 3 : 0;
      r.score = goal === 'max' ? (mx - r.mean) * 1.0 + 0.4 * r.sd + pen : goal === 'stage' ? r.sd + 0.5 * Math.max(0, 6 + r.rear) + 0.3 * (mx - r.mean) + pen : 1.5 * r.sd + 0.3 * (mx - r.mean) + pen;
    });
    rows.sort((a, b) => a.score - b.score);
    // beste je Lage für die Karten (Empfehlung plus zwei Alternativen mit anderer Lage)
    const pick = [], seen = new Set(); for (const r of rows) { if (pick.length >= 3) break; if (seen.has(r.layout)) continue; seen.add(r.layout); pick.push(r); }
    const best = pick[0] || rows[0];
    const notes = [];
    if (best && best.alias) notes.push('Achtung: Abstand über λ/2 bei 100 Hz (' + lam.toFixed(2) + ' m). Zwischen den Subs entstehen Auslöschungen, die Abdeckung wird ungleichmäßig.');
    if (best && best.layout === 'edges') notes.push('Zwei Gruppen an den Rändern erzeugen eine Lücke in der Mitte. Gut bei breiten Räumen, im Zweifel Messung.');
    if (best && best.layout === 'even') notes.push('Gleichmäßige Verteilung über die volle Breite: gute Streuung, aber weniger Pegel durch Kopplung.');
    if (n > 1 && width && width < w * (n - 1) * 0.5) notes.push('Die Breite ist für ' + n + ' Subs sehr knapp. Subs stehen auf Kontakt und ragen über die Breite.');
    return { rows: pick, all: rows.length, best: best ? best.type : null, notes, curve: rows.filter(r => r.layout === 'block' || r.layout === 'edges').map(r => ({ s: r.s, sd: r.sd, mean: r.mean, layout: r.layout, alias: r.alias })), lam: lam, width, w };
  }
  const C_ = C;
  const api = { eqDb, SPK, BANDS, byId, spl, share, dirAtt: function (m, s, f, dx, dy, dz) { const g = geo(frame({ m, x: 0, y: 0, z: 0, r: s.r || 0, ro: s.ro || 0, tilt: s.tilt != null ? s.tilt : (m.tilt || 0), hh: Math.max(10, m.h / 2), hv: Math.max(10, (m.vu + m.vd) / 2), vc: (m.vu - m.vd) / 2 }), dx, dy, dz); return g.a * ctl(m, f); }, stackPos, subRow, subCompare, subPlan,
    symbolSvg, prep, levelP, grid, stats, optimize, evaluate, inZone, zoneArea, hallA, hallRT, AUDA, roleOf, samplePts, FILL, ARR, inRoom };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AC = api;
})(typeof window !== 'undefined' ? window : globalThis);
