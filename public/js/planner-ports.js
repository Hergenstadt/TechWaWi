/* Anschlüsse (Site-Planner): Steckdosen, CEE, Powerlock, XLR, DMX, Netzwerk (RJ45, auch Duplex) und Bodentanks.
   Wanddosen rasten an der Wand ein (Draufsicht und 3D), jede Buchse hat eine Bezeichnung und ein Ziel (z. B. Patchpanel).
   Die Anschlüsse erscheinen nur im Site-Planner, nicht in Packliste, Kalender oder Stückliste. */
(function () {
  const PLb = window.PL; if (!PLb || !PLb.add) return;
  const { R, C, L, OL } = PLb.h;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Buchsenarten: Name, Farbe (CEE-Farbcode bei Strom, Medienfarbe sonst), Größenfaktor
  const KIND = {
    schuko: { n: 'Schuko 230 V', c: '#e5352b', f: 1 },
    cee16b: { n: 'CEE 16 A blau (230 V)', c: '#2a5fd1', f: 1 },
    cee16: { n: 'CEE 16 A rot (400 V)', c: '#d92e24', f: 1 },
    cee32: { n: 'CEE 32 A rot (400 V)', c: '#d92e24', f: 1.15 },
    cee63: { n: 'CEE 63 A rot (400 V)', c: '#d92e24', f: 1.3 },
    plock: { n: 'Powerlock', c: '#222831', f: 1.2 },
    xlr: { n: 'XLR', c: '#2f7bf5', f: 1 },
    dmx: { n: 'DMX 5-polig', c: '#a855f7', f: 1 },
    rj45: { n: 'Netzwerk RJ45', c: '#16a34a', f: 1 }
  };
  const KEYS = Object.keys(KIND);
  const r2 = v => Math.round(v * 1000) / 1000;

  // ── Glyphen: ein Buchsenbild, Mitte cx/cy, Radius r (in Metern) ──
  const dot = (x, y, r, fill) => C(x, y, r, `fill="${fill}"`);
  function glyph(k, cx, cy, r) {
    const K = KIND[k] || KIND.schuko, R0 = r * K.f, ST = 'stroke="#1f232a" stroke-width=".006"';
    if (k === 'rj45') { const w = r * 1.55, h = r * 1.25; return R(cx - w / 2, cy - h / 2, w, h, `fill="#fff" stroke="${K.c}" stroke-width=".012" rx=".006"`) + R(cx - w * 0.18, cy + h * 0.12, w * 0.36, h * 0.3, 'fill="#cfd4da"') + [-3, -2, -1, 0, 1, 2, 3].map(i => L(cx + i * w * 0.1, cy - h * 0.38, cx + i * w * 0.1, cy - h * 0.08, 'stroke="#b8860b" stroke-width=".006"')).join(''); }
    if (k === 'schuko') return C(cx, cy, R0, `fill="#fff" ${ST}`) + dot(cx - R0 * 0.36, cy, R0 * 0.14, '#222') + dot(cx + R0 * 0.36, cy, R0 * 0.14, '#222') + R(cx - R0 * 0.1, cy - R0 - R0 * 0.1, R0 * 0.2, R0 * 0.26, 'fill="#888"') + R(cx - R0 * 0.1, cy + R0 - R0 * 0.16, R0 * 0.2, R0 * 0.26, 'fill="#888"');
    if (k === 'xlr') return C(cx, cy, R0, `fill="#2b2f37" stroke="${K.c}" stroke-width=".012"`) + dot(cx - R0 * 0.34, cy + R0 * 0.2, R0 * 0.13, '#fff') + dot(cx + R0 * 0.34, cy + R0 * 0.2, R0 * 0.13, '#fff') + dot(cx, cy - R0 * 0.38, R0 * 0.13, '#fff');
    if (k === 'dmx') return C(cx, cy, R0, `fill="#2b2f37" stroke="${K.c}" stroke-width=".014"`) + [0, 1, 2, 3, 4].map(i => { const a = (-90 + i * 72) * Math.PI / 180; return dot(cx + Math.cos(a) * R0 * 0.5, cy + Math.sin(a) * R0 * 0.5, R0 * 0.11, '#fff'); }).join('');
    if (k === 'plock') return C(cx, cy, R0, `fill="#222831" stroke="#111" stroke-width=".008"`) + ['#e5352b', '#2a5fd1', '#2b9a45', '#f7c600', '#bbb'].map((c, i) => { const a = (-90 + i * 72) * Math.PI / 180; return dot(cx + Math.cos(a) * R0 * 0.58, cy + Math.sin(a) * R0 * 0.58, R0 * 0.16, c); }).join('');
    // CEE: farbiger Ring, helle Mitte, Kontakte, Nase
    const n = k === 'cee16b' ? 3 : 5;
    return C(cx, cy, R0, `fill="${K.c}" ${ST}`) + C(cx, cy, R0 * 0.68, `fill="#f4f5f7" ${ST}`) + R(cx - R0 * 0.1, cy - R0 * 0.8, R0 * 0.2, R0 * 0.22, 'fill="#1f232a"') +
      [...Array(n).keys()].map(i => { const a = (-90 + 36 + i * (n === 3 ? 90 : 72)) * Math.PI / 180, rr = n === 3 ? R0 * 0.36 : R0 * 0.38; return dot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + (n === 3 ? R0 * 0.1 : 0), R0 * 0.1, '#222'); }).join('');
  }

  // Bauformen: Platte (w × h), Buchsenanordnung
  const SHAPES = { one: [0.14, 0.12], oneL: [0.17, 0.13], two: [0.26, 0.12], tank: [0.26, 0.26] };
  const slotPos = (n, w, h) => n === 1 ? [[0, 0]] : n === 2 ? [[-w / 4, 0], [w / 4, 0]] : [[-w / 4, -h / 4], [w / 4, -h / 4], [-w / 4, h / 4], [w / 4, h / 4]];

  const kindsOf = o => { const l = PLb.MAP[o.lib]; if (o && Array.isArray(o.pp) && o.pp.length) return o.pp.map((p, i) => (KIND[p.k] ? p.k : (l.port.sock[i] || 'schuko'))); return l.port.sock.slice(); };
  function plate(w, h, tank) {
    return (tank ? R(-w / 2, -h / 2, w, h, 'fill="#cfd4da" stroke="#2b2f37" stroke-width=".014" rx=".03"') + R(-w / 2 + 0.02, -h / 2 + 0.02, w - 0.04, h - 0.04, 'fill="#e9ecef" stroke="#7b838f" stroke-width=".006" rx=".02"')
      : R(-w / 2, -h / 2, w, h, 'fill="#e9ecef" stroke="#2b2f37" stroke-width=".012" rx=".012"') + R(-w / 2 - 0.008, h / 2 - 0.014, w + 0.016, 0.028, 'fill="#2b2f37"'));
  }
  // ── Normsymbole (Elektro-Installationsplan, DIN EN 60617 / DIN 40717): Halbkreis = Steckdose, Querstrich = Schutzkontakt, mehrere Striche = Mehrfach/Drehstrom, Dreieck = Daten-/IT-Dose.
  // Die Wand liegt unten (y0), das Symbol wächst in den Raum (−y). XLR/DMX bleiben als Steckerbild, weil es dafür kein Installationssymbol gibt.
  const SYM = 'stroke="#1f232a" stroke-width=".007" stroke-linecap="round"';
  const semi = (cx, y0, r, fill) => `<path d="M${r2(cx - r)} ${r2(y0)} A${r2(r)} ${r2(r)} 0 0 1 ${r2(cx + r)} ${r2(y0)} Z" fill="${fill}" ${SYM}/>`;
  const strk = (x1, y1, x2, y2, c) => L(r2(x1), r2(y1), r2(x2), r2(y2), `stroke="${c || '#1f232a'}" stroke-width=".007" stroke-linecap="round"`);
  const AMP = { cee16b: '16', cee16: '16', cee32: '32', cee63: '63' };
  function normGlyph(k, cx, y0, r) {
    const K = KIND[k] || KIND.schuko;
    if (k === 'schuko') return semi(cx, y0, r, '#fff') + strk(cx, y0, cx, y0 - r * 1.32) + strk(cx - r * 0.4, y0 - r * 0.3, cx + r * 0.4, y0 - r * 0.3);
    if (AMP[k] || k === 'plock') {
      const dark = k === 'plock', fan = [-42, 0, 42].map(a => { const t = (a - 90) * Math.PI / 180; return strk(cx, y0, cx + Math.cos(t) * r * 1.32, y0 + Math.sin(t) * r * 1.32, dark ? '#fff' : '#1f232a'); }).join('');
      const fill = dark ? '#3b3f47' : k === 'cee16b' ? '#cfe0ff' : '#ffd3cf';
      return semi(cx, y0, r, fill) + fan + `<text x="${r2(cx)}" y="${r2(y0 - r * 0.1)}" font-size="${r2(r * 0.42)}" font-weight="700" text-anchor="middle" fill="${dark ? '#fff' : '#1f232a'}" font-family="Inter,Helvetica,Arial,sans-serif">${dark ? 'PL' : AMP[k]}</text>`;
    }
    if (k === 'rj45') return `<path d="M${r2(cx - r * 0.85)} ${r2(y0)} L${r2(cx + r * 0.85)} ${r2(y0)} L${r2(cx)} ${r2(y0 - r * 1.25)} Z" fill="#1f232a" stroke="${K.c}" stroke-width=".009" stroke-linejoin="round"/>`;
    return glyph(k, cx, y0 - r * 0.78, r * 0.78); // XLR, DMX: Steckerbild
  }
  function drawKinds(kinds, w, h, tank) {
    if (tank) { const pos = slotPos(kinds.length, w, h), rr = Math.min(w, h) * 0.2; return plate(w, h, true) + kinds.map((k, i) => glyph(k, pos[i][0], pos[i][1], rr / (KIND[k] ? KIND[k].f : 1))).join(''); }
    const y0 = h / 2 - 0.004, n = kinds.length, wall = R(-w / 2 - 0.008, h / 2 - 0.012, w + 0.016, 0.024, 'fill="#2b2f37"');
    if (n === 2 && kinds[0] === 'schuko' && kinds[1] === 'schuko') { // Duplex-Schuko: ein Halbkreis mit zwei Schutzkontakt-Strichen
      const r = Math.min(w * 0.46, h * 0.72 / 1.0), hgt = dx => Math.sqrt(Math.max(0, r * r - dx * dx)) + r * 0.3;
      return wall + semi(0, y0, r, '#fff') + [-0.45, 0.45].map(f => { const x = f * r; return strk(x, y0, x, y0 - hgt(x)) + strk(x - r * 0.18, y0 - r * 0.3, x + r * 0.18, y0 - r * 0.3); }).join('');
    }
    const rr = Math.min(h * 0.72 / 1.32, (w / n) / 2 * 0.92), pos = slotPos(n, w, h);
    return wall + kinds.map((k, i) => normGlyph(k, pos[i][0], y0, rr * (KIND[k] && /cee63|plock/.test(k) ? 1.08 : 1))).join('');
  }

  // ── Bibliothek ──
  const CAT = 'Anschlüsse & Dosen';
  const reg = (id, name, layer, shape, sock, o = {}) => {
    const [w, h] = SHAPES[shape], tank = shape === 'tank';
    PLb.add(id, name, CAT, layer, w, h, (ww, hh) => drawKinds(sock, ww, hh, tank), Object.assign({ pack: false, wi: !tank, port: { sock, z: tank ? 0 : 0.3, tank }, kw: ['dose', 'anschluss', 'steckdose', 'wand'] }, o));
  };
  reg('pSchuko', 'Steckdose Schuko', 'strom', 'one', ['schuko'], { kw: ['steckdose', 'schuko', '230', 'strom', 'dose'] });
  reg('pSchukoD', 'Duplex-Steckdose Schuko', 'strom', 'two', ['schuko', 'schuko'], { kw: ['duplex', 'doppel', 'steckdose', 'schuko', 'strom'] });
  reg('pCee16b', 'CEE 16 A blau (230 V)', 'strom', 'oneL', ['cee16b'], { kw: ['cee', '16', 'blau', 'strom', '230'] });
  reg('pCee16', 'CEE 16 A rot (400 V)', 'strom', 'oneL', ['cee16'], { kw: ['cee', '16', 'rot', 'starkstrom', 'drehstrom', '400'] });
  reg('pCee32', 'CEE 32 A rot (400 V)', 'strom', 'oneL', ['cee32'], { kw: ['cee', '32', 'rot', 'starkstrom', 'drehstrom', '400'] });
  reg('pCee63', 'CEE 63 A rot (400 V)', 'strom', 'oneL', ['cee63'], { kw: ['cee', '63', 'rot', 'starkstrom', 'drehstrom', '400'] });
  reg('pPlock', 'Powerlock-Dose', 'strom', 'oneL', ['plock'], { kw: ['powerlock', 'einspeisung', 'strom'] });
  reg('pXlr', 'XLR-Dose', 'ton', 'one', ['xlr'], { kw: ['xlr', 'ton', 'audio', 'mikrofon'] });
  reg('pXlr2', 'XLR-Dose doppelt', 'ton', 'two', ['xlr', 'xlr'], { kw: ['xlr', 'ton', 'audio', 'doppel', 'duplex'] });
  reg('pDmx', 'DMX-Dose 5-polig', 'licht', 'one', ['dmx'], { kw: ['dmx', 'licht'] });
  reg('pRj', 'Netzwerkdose RJ45', 'netzwerk', 'one', ['rj45'], { kw: ['rj45', 'netzwerk', 'lan', 'cat', 'ethernet'] });
  reg('pRjD', 'Netzwerkdose RJ45 Duplex', 'netzwerk', 'two', ['rj45', 'rj45'], { kw: ['rj45', 'duplex', 'doppel', 'netzwerk', 'lan', 'cat', 'ethernet'] });
  reg('pFloor', 'Bodentank (4 Buchsen)', 'strom', 'tank', ['schuko', 'schuko', 'rj45', 'xlr'], { kw: ['bodentank', 'bodendose', 'boden', 'tank', 'anschluss'] });
  PLb.reindex();
  { const i = PLb.ORDER_SITE.indexOf('Strom & Netz'); PLb.ORDER_SITE.splice(i >= 0 ? i + 1 : PLb.ORDER_SITE.length, 0, CAT); }

  // ── Anbindung an den Planner ──
  const init = l => l.port.sock.map(k => ({ k, n: '', t: '' }));
  const fix = o => { const l = PLb.MAP[o.lib]; if (!l || !l.port) return null; if (!Array.isArray(o.pp) || o.pp.length !== l.port.sock.length) { const old = Array.isArray(o.pp) ? o.pp : []; o.pp = init(l).map((p, i) => Object.assign(p, old[i] || {})); } return o.pp; };
  const defZ = o => { const l = PLb.MAP[o.lib]; return l && l.port ? l.port.z : 0; };

  window.PL.ports = {
    KIND, kindsOf, init, fix, defZ,
    // Bildschirmgröße: kleine Symbole werden beim Herauszoomen vergrößert (Verankerung an der Wand)
    k(o, z, plot) { const w = o.w || 0.15; return plot ? 2.2 : Math.max(1, Math.min(6, 26 / (z * w))); },
    draw(o) { return drawKinds(kindsOf(o), o.w, o.h, !!PLb.MAP[o.lib].port.tank); },
    // Vergrößerung um die Wandseite (Dosen) bzw. die Mitte (Bodentank); Trefferfläche passend dazu
    tf(o, k) { return PLb.MAP[o.lib].port.tank ? `scale(${r2(k)})` : `translate(0 ${o.h / 2}) scale(${r2(k)}) translate(0 ${-o.h / 2})`; },
    hit(o, k) { const w = o.w * k, h = o.h * k, y = PLb.MAP[o.lib].port.tank ? -h / 2 : o.h / 2 - h; return `<rect x="${-w / 2}" y="${r2(y)}" width="${w}" height="${h}" fill="transparent"/>`; },
    // Beschriftung vor der Dose (Raumseite): Bezeichnungen, darunter das Ziel
    label(o, z, plot, fsz) {
      const pp = Array.isArray(o.pp) ? o.pp : []; const names = pp.map(p => (p.n || '').trim()).filter(Boolean), tgts = pp.map(p => (p.t || '').trim()).filter(Boolean);
      if (!names.length && !tgts.length) return '';
      const a = (o.r || 0) * Math.PI / 180, fx = Math.sin(a), fy = -Math.cos(a), k = this.k(o, z, plot), tank = !!PLb.MAP[o.lib].port.tank;
      const bx = o.x - fx * o.h / 2, by = o.y - fy * o.h / 2, ex = tank ? o.x + fx * o.h / 2 : bx + fx * o.h * k, ey = tank ? o.y + fy * o.h / 2 : by + fy * o.h * k;
      const f = fsz, gap = f * 0.35, px = ex + fx * gap, py = ey + fy * gap, anc = Math.abs(fx) > 0.7 ? (fx > 0 ? 'start' : 'end') : 'middle', bl = fy > 0.3 ? 'hanging' : fy < -0.3 ? 'auto' : 'central';
      let s = '';
      const line1 = names.join(' / '), line2 = tgts.length && (plot || z >= 14) ? '→ ' + [...new Set(tgts)].join(' | ') : '';
      if (fy < -0.3 && line2) { s += `<text class="plabel" x="${r2(px)}" y="${r2(py - f * 1.1)}" font-size="${r2(f * 0.85)}" text-anchor="${anc}" dominant-baseline="${bl}" fill="#5b6270">${esc(line2)}</text>`; }
      if (line1) s += `<text class="plabel" x="${r2(px)}" y="${r2(py)}" font-size="${r2(f)}" font-weight="700" text-anchor="${anc}" dominant-baseline="${bl}">${esc(line1)}</text>`;
      if (fy >= -0.3 && line2) s += `<text class="plabel" x="${r2(px)}" y="${r2(py + (bl === 'hanging' ? f * 1.15 : f * 0.9))}" font-size="${r2(f * 0.85)}" text-anchor="${anc}" dominant-baseline="${bl}" fill="#5b6270">${esc(line2)}</text>`;
      return s;
    },
    panel(o) {
      const l = PLb.MAP[o.lib], pp = fix(o); if (!pp) return '';
      const tank = !!l.port.tank, kindOpts = cur => KEYS.map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(KIND[k].n)}</option>`).join('');
      const rows = pp.map((p, i) => {
        const K = KIND[p.k] || KIND.schuko;
        return `<div class="pt-sock"><div class="pt-sh"><i style="background:${K.c}"></i>${pp.length > 1 ? 'Buchse ' + (i + 1) + ' · ' : ''}${tank ? '' : esc(K.n)}${tank ? `<select class="form-input" data-pt="k" data-i="${i}" aria-label="Buchsenart ${i + 1}">${kindOpts(p.k)}</select>` : ''}</div>
          <label>Bezeichnung<input class="form-input" data-pt="n" data-i="${i}" value="${esc(p.n)}" maxlength="40" placeholder="z. B. N3"></label>
          <label>Ziel / Patchpanel<input class="form-input" data-pt="t" data-i="${i}" value="${esc(p.t)}" maxlength="80" placeholder="z. B. Rack 1 · Patch A · 14"></label></div>`;
      }).join('');
      const z = o.z != null ? o.z : l.port.z;
      return `<div class="pl-ptitle" style="margin-top:10px">${tank ? 'Bodentank' : 'Anschluss'}</div>${rows}
        ${tank ? '' : `<div class="pl-2"><label>Höhe über Boden (m)<input class="form-input" data-pt="h" type="number" step="0.05" min="0" max="12" value="${r2(z)}"></label></div>
        <div class="pl-row"><button type="button" class="btn btn-secondary btn-sm" id="pt-flip" title="Dose auf die andere Wandseite setzen">Wandseite wechseln ⇅</button></div>`}
        <div class="pl-hint">Nur im Site-Planner, nicht in Packliste oder Kalender.</div>`;
    },
    edit(o, key, i, v) {
      const pp = fix(o); if (!pp) return;
      if (key === 'h') { const n = parseFloat(String(v).replace(',', '.')); if (isFinite(n) && n >= 0) o.z = r2(Math.min(12, n)); return; }
      const p = pp[i]; if (!p) return;
      if (key === 'k') { if (KIND[v]) p.k = v; } else if (key === 'n') p.n = String(v).slice(0, 40); else if (key === 't') p.t = String(v).slice(0, 80);
    }
  };
})();
