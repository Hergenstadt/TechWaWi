/* Bestuhlung (Beta): Reihen- und Tischbestuhlung per Parameter, Fluchtweg. Eigene Ebene „Bestuhlung“. */
(function () {
  const PL = window.PL, { add } = PL, r2 = n => Math.round(n * 100) / 100, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEF = {
    rows: { kind: 'rows', rows: 8, cols: 12, sw: 0.5, sd: 0.45, pitch: 0.9, ag: 0, aw: 1.2, rg: 0, rw: 1.2, num: 'rowseat', dir: 'lr', rs: 'A', rrev: false, name: '' },
    free: { kind: 'free', sw: 0.5, sd: 0.45, pitch: 0.9, ag: 0, aw: 1.2, rg: 0, rw: 1.2, num: 'rowseat', dir: 'lr', rs: 'A', rrev: false, name: '' },
    tables: { kind: 'tables', tr: 2, tc: 3, shape: 'rect', td: 1.8, tw: 0.8, seats: 8, nt: 3, nb: 3, nl: 0, nr: 0, share: false, gx: 0.8, gy: 1.2, sd: 0.45, cd: 0.08, tn: 1, num: 'seat', name: '' },
    ftables: { kind: 'ftables', tr: 1, tc: 1, shape: 'rect', td: 1.8, tw: 0.8, seats: 8, nt: 3, nb: 3, nl: 0, nr: 0, share: false, gx: 0.8, gy: 1.2, sd: 0.45, cd: 0.08, tn: 1, num: 'seat', name: '' }
  };
  const isT = sb => sb.kind === 'tables' || sb.kind === 'ftables', isF = sb => sb.kind === 'free' || sb.kind === 'ftables';
  // Reihenfolge für die fortlaufende Nummerierung über n Zeilen × m Spalten
  const ORD = [['rows', 'Zeilenweise links nach rechts'], ['rowsrl', 'Zeilenweise rechts nach links'], ['snake', 'Zeilenweise als Schlange'], ['cols', 'Spaltenweise'], ['colsnake', 'Spaltenweise als Schlange'], ['rrows', 'Von der letzten Zeile an']];
  const seq = (n, m, ord) => { const out = [], rr = [...Array(n).keys()], cc = [...Array(m).keys()]; if (ord === 'cols' || ord === 'colsnake') cc.forEach(c => (ord === 'colsnake' && c % 2 ? rr.slice().reverse() : rr).forEach(r => out.push([r, c]))); else (ord === 'rrows' ? rr.slice().reverse() : rr).forEach((r, k) => (ord === 'snake' && k % 2 || ord === 'rowsrl' ? cc.slice().reverse() : cc).forEach(c => out.push([r, c]))); return out; };
  PL.DEFS += `<g id="sChair"><rect x="-.5" y="-.5" width="1" height="1" rx=".22" fill="#fff" stroke="#6b7280" stroke-width="1" vector-effect="non-scaling-stroke"/><rect x="-.34" y=".3" width=".68" height=".12" rx=".06" fill="#6b7280"/></g>`;
  const rowName = (i, style) => { if (style === '1') return String(i + 1); let n = i, s = ''; do { s = String.fromCharCode(65 + n % 26) + s; n = Math.floor(n / 26) - 1; } while (n >= 0); return s; };
  const cache = new Map();

  // Hindernisse (Aussparung, Fluchtweg, Wände) in Weltkoordinaten – setzt der Editor vor dem Zeichnen
  // Freiform: Punkt-im-Polygon (Koordinaten im Rahmen des Objekts, Mitte 0,0)
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const polyPath = (P, fill, stroke, dash) => `<path d="M${P.map(q => r2(q[0]) + ' ' + r2(q[1])).join(' L')} Z" fill="${fill}" stroke="${stroke}" stroke-width="1.2" vector-effect="non-scaling-stroke"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const rotp = (x, y, a) => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
  function hit(o, x, y, w, d, cuts) { const [a, b] = rotp(x, y, o.r || 0), wx = o.x + a, wy = o.y + b; return cuts.some(c => { const [u, v] = rotp(wx - c.x, wy - c.y, -(c.r || 0)); if (c.poly) return inPoly(u, v, c.poly); return Math.abs(u) <= c.w / 2 + w / 2 * .5 && Math.abs(v) <= c.h / 2 + d / 2 * .5; }); }
  function vis(o) {
    const L = layout(o.sb, o.w, o.h), cuts = PL.seat.cuts || []; if (!cuts.length && !o.poly) return L.seats;
    const keep = isT(o.sb) ? new Set(visTables(o).map(t => t.no)) : null;
    return L.seats.filter(q => (!keep || keep.has(q.tab)) && !(o.poly && !inPoly(q.x, q.y, o.poly)) && !hit(o, q.x, q.y, q.w, q.d, cuts));
  }
  // Tische, deren Fläche eine Sperrzone oder einen Fluchtweg berührt, entfallen mit allen Stühlen
  function visTables(o) {
    const L = layout(o.sb, o.w, o.h), cuts = PL.seat.cuts || []; if ((!cuts.length && !o.poly) || !L.tables) return (L.tables || []).filter(t => !o.poly || inPoly(t.x, t.y, o.poly));
    return L.tables.filter(t => !(o.poly && !inPoly(t.x, t.y, o.poly)) && !hit(o, t.x, t.y, o.sb.td, o.sb.tw, cuts));
  }
  function layout(sb, W, H) {
    if (sb.kind === 'free') { // Fläche füllen: so viele Reihen und Plätze, wie in die Fläche passen
      const ax = c => (sb.ag ? Math.floor((c - 1) / sb.ag) * sb.aw : 0), ay = r => (sb.rg ? Math.floor((r - 1) / sb.rg) * sb.rw : 0);
      let cols = 1, rows = 1; while (cols + 1 <= 300 && (cols + 1) * sb.sw + ax(cols + 1) <= W + 1e-6) cols++; while (rows + 1 <= 300 && (rows + 1) * sb.pitch + ay(rows + 1) <= H + 1e-6) rows++;
      const L = layout(Object.assign({}, sb, { kind: 'rows', cols, rows }));
      return Object.assign({}, L, { free: true });
    }
    if (sb.kind === 'ftables') { // Tische frei in die Fläche: so viele, wie passen
      const mk = (a, b) => layout(Object.assign({}, sb, { kind: 'tables', tc: a, tr: b })); let a = 1, b = 1; while (a < 200 && mk(a + 1, 1).w <= W + 1e-6) a++; while (b < 200 && mk(1, b + 1).h <= H + 1e-6) b++;
      return Object.assign({}, mk(a, b), { free: true });
    }
    const key = JSON.stringify(sb); if (cache.has(key)) return cache.get(key); if (cache.size > 40) cache.clear();
    const L = { seats: [], tables: [], rowsY: [], w: 1, h: 1, cap: 0 };
    if (sb.kind === 'tables') {
      const rd = sb.shape === 'round', z = sb.cd + sb.sd, n0 = Math.max(0, Math.round(sb.seats || 0));
      const nt = rd ? 0 : (sb.nt != null ? sb.nt : Math.ceil(n0 / 2)), nb = rd ? 0 : (sb.nb != null ? sb.nb : Math.floor(n0 / 2)), nl = rd ? 0 : (sb.nl || 0), nr = rd ? 0 : (sb.nr || 0), share = !rd && !!sb.share;
      const tW = rd ? sb.td : sb.td, tH = rd ? sb.td : sb.tw, zl = rd ? z : (nl && !share ? z : (nl ? z : 0)), zr = rd ? z : (nr ? z : 0), zt = rd ? z : (nt ? z : 0), zb = rd ? z : (nb ? z : 0);
      let pitchX, pitchY = tH + zt + zb + sb.gy, offX;
      if (rd) { pitchX = tW + 2 * z + sb.gx; offX = z; L.w = sb.tc * (tW + 2 * z) + (sb.tc - 1) * sb.gx; }
      else if (share) { pitchX = tW + sb.gx; offX = nl ? z : 0; L.w = zl + sb.tc * tW + (sb.tc - 1) * sb.gx + zr; }
      else { pitchX = tW + zl + zr + sb.gx; offX = zl; L.w = sb.tc * (tW + zl + zr) + (sb.tc - 1) * sb.gx; }
      L.h = sb.tr * (tH + zt + zb) + (sb.tr - 1) * sb.gy; const tno = {}; seq(sb.tr, sb.tc, sb.ord).forEach(([r, c], i) => tno[r + ',' + c] = (+sb.tn || 1) + i);
      const put = (x, y, rot, tab, n) => L.seats.push({ x, y, rot, tab, n, w: sb.sd, d: sb.sd });
      for (let r = 0; r < sb.tr; r++) {
        const ty = -L.h / 2 + r * (tH + zt + zb + sb.gy) + zt + tH / 2;
        for (let c = 0; c < sb.tc; c++) {
          const tx = -L.w / 2 + offX + c * pitchX + tW / 2, t = { x: tx, y: ty, no: tno[r + ',' + c], rd }; L.tables.push(t); let k = 0;
          if (rd) { const n = Math.max(1, n0); for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, R = sb.td / 2 + sb.cd + sb.sd / 2; put(tx + Math.sin(a) * R, ty - Math.cos(a) * R, a * 180 / Math.PI + 180, t.no, ++k); } continue; }
          const side = (cnt, sy) => { for (let i = 0; i < cnt; i++) put(tx - tW / 2 + (i + .5) * tW / cnt, ty + sy * (tH / 2 + sb.cd + sb.sd / 2), sy < 0 ? 180 : 0, t.no, ++k); };
          side(nt, -1); side(nb, 1);
          const end = (cnt, sx, off) => { for (let i = 0; i < cnt; i++) put(tx + sx * (tW / 2 + off), ty - tH / 2 + (i + .5) * tH / cnt, sx < 0 ? 90 : 270, t.no, ++k); };
          if (nl && (c === 0 || !share)) end(nl, -1, sb.cd + sb.sd / 2);
          if (share && c < sb.tc - 1) end(sb.ng != null ? sb.ng : 1, 1, sb.gx / 2); // geteilter Stuhl mittig in der Lücke
          else if (nr) end(nr, 1, sb.cd + sb.sd / 2);
        }
      }
      { let run = (sb.st != null ? sb.st : 1) - 1; L.tables.slice().sort((a, b) => a.no - b.no).forEach(t => L.seats.filter(q => q.tab === t.no).forEach(q => { q.run = ++run; })); }
      L.cap = L.seats.length; return cache.set(key, L).get(key);
    }
    const aisX = c => (sb.ag ? Math.floor(c / sb.ag) * sb.aw : 0), aisY = r => (sb.rg ? Math.floor(r / sb.rg) * sb.rw : 0);
    L.w = sb.cols * sb.sw + (sb.ag ? Math.floor((sb.cols - 1) / sb.ag) * sb.aw : 0); L.h = sb.rows * sb.pitch + (sb.rg ? Math.floor((sb.rows - 1) / sb.rg) * sb.rw : 0);
    const half = Math.floor(sb.cols / 2); const byKey = {};
    for (let r = 0; r < sb.rows; r++) {
      const y = -L.h / 2 + r * sb.pitch + aisY(r) + sb.pitch / 2, ri = sb.rrev ? sb.rows - 1 - r : r; L.rowsY.push({ y, lbl: rowName(ri, sb.rs) });
      for (let c = 0; c < sb.cols; c++) {
        const x = -L.w / 2 + c * sb.sw + aisX(c) + sb.sw / 2; let n = c + 1;
        if (sb.dir === 'rl') n = sb.cols - c; else if (sb.dir === 'oddeven') n = c < half ? 2 * (half - c) - 1 : 2 * (c - half + 1);
        const sq = { x, y, rot: 0, row: L.rowsY[r].lbl, n, run: 0, w: sb.sw - 0.05, d: sb.sd }; byKey[r + ',' + c] = sq; L.seats.push(sq);
      }
    }
    seq(sb.rows, sb.cols, sb.ord).forEach(([r, c], i) => { byKey[r + ',' + c].run = (sb.st != null ? sb.st : 1) + i; });
    L.cap = L.seats.length; return cache.set(key, L).get(key);
  }
  const fit = o => { const L = layout(o.sb, o.w, o.h); if (isF(o.sb)) return L; o.w = r2(L.w); o.h = r2(L.h); return L; };
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString('de-DE');
  const FL = { row: true, seat: true, tab: true, name: true, dim: false };

  // Sichtbare Tische fortlaufend nummeriert (entfallene Tische zählen nicht mit)
  function tabMap(o) { return new Map(visTables(o).map((t, i) => [t.no, i + 1])); }
  function gen(o, flags) {
    const sb = o.sb, gm = (PL.seat.grpMap || {})[o.id], tmap = gm || tabMap(o), off = (PL.seat.grpOff || {})[o.id] || 0, toff = gm ? 0 : ((PL.seat.grpTab || {})[o.id] || 0), L0 = layout(sb, o.w, o.h), S = vis(o), L = Object.assign({}, L0, { seats: S }), f = Object.assign({}, FL, flags || PL.seat.flags || {}), fs = Math.max(0.12, Math.min(0.3, (!isT(sb) ? sb.sw : sb.sd) * 0.45)); let h = '';
    if (isF(sb)) h += o.poly ? polyPath(o.poly, 'rgba(107,114,128,.06)', '#9ca3af', '5 4') : `<rect x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}" fill="rgba(107,114,128,.06)" stroke="#9ca3af" stroke-width="1" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`;
    if (isT(sb)) visTables(o).forEach(t => {
      h += t.rd ? `<circle cx="${t.x}" cy="${t.y}" r="${sb.td / 2}" fill="#f3f4f6" stroke="#9ca3af" stroke-width="1" vector-effect="non-scaling-stroke"/>` : `<rect x="${t.x - sb.td / 2}" y="${t.y - sb.tw / 2}" width="${sb.td}" height="${sb.tw}" fill="#f3f4f6" stroke="#9ca3af" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
    });
    L.seats.forEach(s => { h += `<use href="#sChair" transform="translate(${r2(s.x)} ${r2(s.y)}) rotate(${r2(s.rot)}) scale(${r2(s.w)} ${r2(s.d)})"/>`; });
    if (f.seat) L.seats.forEach(s => {
      const t = (sb.pf || '') + (sb.num === 'seat' ? s.n : sb.num === 'run' ? s.run + off : isT(sb) ? ((tmap.get(s.tab) || s.tab) + toff) + '.' + s.n : sb.num === 'rowdash' ? s.row + '-' + s.n : (s.row + s.n));
      h += `<text x="${r2(s.x)}" y="${r2(s.y - s.d * 0.08)}" font-size="${r2(fs * (String(t).length > 3 ? 0.62 : 0.8))}" text-anchor="middle" dominant-baseline="central" fill="#374151" font-family="Helvetica,Arial,sans-serif" font-weight="600" pointer-events="none">${esc(t)}</text>`;
    });
    if (f.tab && isT(sb)) visTables(o).forEach((t, i) => { h += `<text x="${r2(t.x)}" y="${r2(t.y)}" font-size="0.42" text-anchor="middle" dominant-baseline="central" fill="#6b7280" font-family="Helvetica,Arial,sans-serif" font-weight="600" pointer-events="none">${(tmap.get(t.no) || i + 1) + toff}</text>`; });
    if (f.row && !isT(sb)) L.rowsY.forEach(r => [-1, 1].forEach(sg => { h += `<text x="${r2(sg * (L.w / 2 + 0.32))}" y="${r2(r.y)}" font-size="0.3" text-anchor="middle" dominant-baseline="central" fill="#111" font-family="Helvetica,Arial,sans-serif" font-weight="700" pointer-events="none">${esc(r.lbl)}</text>`; }));
    if (f.name) h += `<text x="0" y="${r2(-L.h / 2 - 0.45)}" font-size="0.38" text-anchor="middle" dominant-baseline="central" fill="#111" font-family="Helvetica,Arial,sans-serif" font-weight="800" pointer-events="none">${[sb.name || (!isT(sb) ? 'Block' : ''), isT(sb) ? visTables(o).length + ' Tische' : '', S.length + ' Plätze'].filter(Boolean).map(esc).join(' · ')}</text>`;
    if (f.dim) {
      const k = (x1, y1, x2, y2) => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="#222" stroke-width="1.2" vector-effect="non-scaling-stroke" pointer-events="none"/>`, yb = L.h / 2 + 0.7, xr = L.w / 2 + 0.9;
      h += k(-L.w / 2, yb, L.w / 2, yb) + k(-L.w / 2, yb - 0.12, -L.w / 2, yb + 0.12) + k(L.w / 2, yb - 0.12, L.w / 2, yb + 0.12) + `<text x="0" y="${r2(yb + 0.3)}" font-size="0.3" text-anchor="middle" fill="#111" pointer-events="none">${fmt(L.w)} m</text>`;
      h += k(xr, -L.h / 2, xr, L.h / 2) + k(xr - 0.12, -L.h / 2, xr + 0.12, -L.h / 2) + k(xr - 0.12, L.h / 2, xr + 0.12, L.h / 2) + `<text transform="translate(${r2(xr + 0.35)} 0) rotate(90)" x="0" y="0" font-size="0.3" text-anchor="middle" fill="#111" pointer-events="none">${fmt(L.h)} m</text>`;
      if (sb.kind === 'rows' && L.rowsY.length > 1) h += `<text x="${r2(-L.w / 2 - 0.35)}" y="${r2((L.rowsY[0].y + L.rowsY[1].y) / 2)}" font-size="0.22" text-anchor="end" dominant-baseline="central" fill="#555" pointer-events="none">${fmt(sb.pitch)} m</text>`;
    }
    return h;
  }

  // Wie viele Reihen / Plätze passen in eine Fläche (m)?
  function fill(o, W, D) {
    const sb = o.sb, mk = (a, b) => layout(Object.assign({}, sb, sb.kind === 'rows' ? { cols: a, rows: b } : { tc: a, tr: b }));
    let a = 1, b = 1; const k = sb.kind === 'rows' ? ['cols', 'rows'] : ['tc', 'tr'];
    while (mk(a + 1, 1).w <= W && a < 200) a++; while (mk(1, b + 1).h <= D && b < 200) b++;
    sb[k[0]] = a; sb[k[1]] = b; fit(o);
  }
  // Richtwerte (Versammlungsstättenverordnung), nur als Hinweis
  function hints(o) {
    const sb = o.sb, L = layout(sb, o.w, o.h), out = [];
    if (!isT(sb)) {
      if (sb.sw < 0.5) out.push('Sitzbreite unter 0,50 m.');
      if (sb.pitch - sb.sd < 0.4) out.push('Durchgang zwischen den Reihen unter 0,40 m (Reihenabstand minus Sitztiefe).');
      if (sb.ag && sb.aw < 1.2) out.push('Gang unter 1,20 m.');
      if (!sb.ag && sb.cols > 20) out.push('Mehr als 20 Plätze je Reihe ohne Gang. Zugang und Fluchtweg prüfen.');
    } else if (sb.share && sb.gx < sb.sd + 0.1) out.push('Lücke zwischen den Tischen ist zu klein für den geteilten Stuhl.');
    else if (!sb.share && sb.gx < 1 || sb.gy < 1) out.push('Abstand zwischen den Tischen unter 1,0 m. Durchgang prüfen.');
    if (L.cap > 200) out.push(`${L.cap} Plätze: Fluchtwegbreite 1,20 m je 200 Personen beachten.`);
    return out;
  }
  const field = (k, l, v, st, mn) => `<label>${l}<input class="form-input" data-sb="${k}" type="number" step="${st}" min="${mn}" value="${v}"></label>`;
  const sel = (k, l, v, arr) => `<label>${l}<select class="form-input" data-sb="${k}">${arr.map(([a, b]) => `<option value="${a}" ${String(v) === String(a) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
  function panel(o) {
    const sb = o.sb, L = layout(sb, o.w, o.h), rows = !isT(sb), free = isF(sb), cap = vis(o).length, tabs = isT(sb) ? visTables(o).length : null;
    return `<label>Name<input class="form-input" data-sb="name" value="${esc(sb.name || '')}" maxlength="40" placeholder="z. B. Parkett links"></label>
      <div class="pl-hint" style="margin:0 0 6px">${tabs != null ? `<b>${tabs} Tische</b> · ` : ''}<b>${cap} Plätze</b> · ${free ? fmt(o.w) + ' × ' + fmt(o.h) + ' m Fläche' : fmt(L.w) + ' × ' + fmt(L.h) + ' m'}</div>${free ? '<div class="pl-hint" style="margin:0 0 6px">Fläche an Ecken und Kanten ziehen. Für unförmige Bestuhlung „Aussparung“ darüberlegen: Plätze darunter entfallen.</div>' : ''}
      ${rows ? `${free ? '' : `<div class="pl-2">${field('rows', 'Reihen', sb.rows, 1, 1)}${field('cols', 'Plätze je Reihe', sb.cols, 1, 1)}</div>`}
        <div class="pl-2">${field('sw', 'Sitzbreite (m)', sb.sw, .05, .3)}${field('sd', 'Sitztiefe (m)', sb.sd, .05, .3)}</div>
        <div class="pl-2">${field('pitch', 'Reihenabstand (m)', sb.pitch, .05, .5)}<span></span></div>
        <div class="pl-2">${field('ag', 'Gang nach je … Plätzen', sb.ag, 1, 0)}${field('aw', 'Gangbreite (m)', sb.aw, .1, .4)}</div>
        <div class="pl-2">${field('rg', 'Quergang nach je … Reihen', sb.rg, 1, 0)}${field('rw', 'Quergang (m)', sb.rw, .1, .4)}</div>`
        : `${free ? '' : `<div class="pl-2">${field('tr', 'Tischreihen', sb.tr, 1, 1)}${field('tc', 'Tische je Reihe', sb.tc, 1, 1)}</div>`}
        ${sel('shape', 'Tischform', sb.shape, [['rect', 'Eckig'], ['round', 'Rund']])}
        ${sb.shape === 'round' ? `<div class="pl-2">${field('td', 'Durchmesser (m)', sb.td, .1, .6)}${field('seats', 'Stühle je Tisch', sb.seats, 1, 1)}</div>`
          : `<div class="pl-2">${field('td', 'Länge (m)', sb.td, .1, .6)}${field('tw', 'Breite (m)', sb.tw, .1, .4)}</div>
        <div class="pl-2">${field('nt', 'Stühle oben', sb.nt != null ? sb.nt : Math.ceil((sb.seats || 0) / 2), 1, 0)}${field('nb', 'Stühle unten', sb.nb != null ? sb.nb : Math.floor((sb.seats || 0) / 2), 1, 0)}</div>
        <div class="pl-2">${field('nl', 'Stühle links außen', sb.nl || 0, 1, 0)}${field('nr', 'Stühle rechts außen', sb.nr || 0, 1, 0)}</div>
        <label class="pl-chk"><input type="checkbox" data-sb="share" ${sb.share ? 'checked' : ''}> Stühle zwischen zwei Tischen teilen</label>${sb.share ? `<div class="pl-2">${field('ng', 'Stühle in der Lücke', sb.ng != null ? sb.ng : 1, 1, 0)}<span></span></div>` : ''}`}
        <div class="pl-2">${field('gx', sb.share ? 'Lücke zwischen Tischen (m)' : 'Abstand seitlich (m)', sb.gx, .1, 0)}${field('gy', 'Abstand Reihen (m)', sb.gy, .1, 0)}</div>
        <div class="pl-2">${field('sd', 'Stuhlgröße (m)', sb.sd, .05, .3)}${field('tn', 'Erste Tischnummer', sb.tn, 1, 1)}</div>`}
      <div class="pl-2">${sel('num', 'Platzbeschriftung', sb.num, rows ? [['rowseat', 'Reihe + Platz (A12)'], ['rowdash', 'Reihe-Platz (A-12)'], ['seat', 'Nur Platz (12)'], ['run', 'Fortlaufend (1…n)']] : [['seat', 'Platz am Tisch (1…n)'], ['rowseat', 'Tisch.Platz (3.5)'], ['run', 'Fortlaufend über alle Tische']])}${rows ? sel('dir', 'Zählrichtung', sb.dir, [['lr', 'Links nach rechts'], ['rl', 'Rechts nach links'], ['oddeven', 'Ungerade links, gerade rechts']]) : '<span></span>'}</div>
      <div class="pl-2">${sel('ord', rows ? 'Reihenfolge fortlaufend' : 'Reihenfolge Tische und Plätze', sb.ord || 'rows', ORD)}<span></span></div>
      <div class="pl-2">${field('st', 'Startnummer', sb.st != null ? sb.st : 1, 1, 0)}<label>Vorsatz<input class="form-input" data-sb="pf" value="${esc(sb.pf || '')}" maxlength="4" placeholder="z. B. P"></label></div>
      ${rows ? `<div class="pl-2">${sel('rs', 'Reihen', sb.rs, [['A', 'A, B, C …'], ['1', '1, 2, 3 …']])}<label class="pl-chk" style="align-self:end"><input type="checkbox" data-sb="rrev" ${sb.rrev ? 'checked' : ''}> Hinten = erste Reihe</label></div>` : ''}
      ${free ? '' : `<div class="pl-2"><label>Fläche Breite (m)<input class="form-input" id="sb-fw" type="number" step="0.5" value="${Math.round(L.w)}"></label><label>Tiefe (m)<input class="form-input" id="sb-fd" type="number" step="0.5" value="${Math.round(L.h)}"></label></div>
      <div class="pl-row"><button type="button" class="btn btn-secondary btn-sm" id="sb-fill" title="Reihen und Plätze so wählen, dass der Block in die Fläche passt">In Fläche füllen</button></div>`}
      ${hints(o).map(t => `<div class="pl-warn">${esc(t)}</div>`).join('')}<div class="pl-hint">Blickrichtung: nach oben (Bühne oben). Beschriftungen lassen sich oben in der Werkzeugleiste ein- und ausblenden.</div>`;
  }

  const escDraw = (w, h) => {
    const v = w >= h, len = v ? w : h, n = Math.max(1, Math.floor(len / 1.1)), g = `<g stroke="#117a3d" stroke-width=".06" fill="none" stroke-linecap="round" stroke-linejoin="round">` + Array.from({ length: n }, (_, i) => { const c = -len / 2 + (i + .5) * len / n, a = Math.min(.25, (v ? h : w) * .28); return v ? `<path d="M${c - a * .6} ${-a} L${c + a * .6} 0 L${c - a * .6} ${a}"/>` : `<path d="M${-a} ${c - a * .6} L0 ${c + a * .6} L${a} ${c - a * .6}"/>`; }).join('') + '</g>';
    return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="rgba(31,157,85,.18)" stroke="#1f9d55" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>` + g;
  };
  const sample = k => { const o = { sb: JSON.parse(JSON.stringify(DEF[k])) }; if (k === 'rows') { o.sb.rows = 4; o.sb.cols = 6; } else { o.sb.tr = 1; o.sb.tc = 2; } const L = fit(o); return { o, L }; };
  [['seatrows', 'Reihenbestuhlung', 'rows'], ['seattables', 'Tischbestuhlung', 'tables']].forEach(([id, name, k]) => {
    const { o, L } = sample(k);
    add(id, name, 'Bestuhlung', 'bestuhlung', r2(L.w), r2(L.h), () => gen(o, { row: false, seat: false, tab: false, name: false, dim: false }), { seat: JSON.parse(JSON.stringify(DEF[k])), gen, pack: false, kw: ['bestuhlung', 'stuhl', 'reihe', 'tisch'] });
  });
  { const o = { sb: JSON.parse(JSON.stringify(DEF.free)), w: 6, h: 4 };
    add('seatfree', 'Bestuhlungsfläche', 'Bestuhlung', 'bestuhlung', 6, 4, () => gen(o, { row: false, seat: false, tab: false, name: false, dim: false }), { seat: JSON.parse(JSON.stringify(DEF.free)), gen, area: true, z: 1, min: 1, pack: false, kw: ['bestuhlung', 'fläche', 'unförmig', 'bereich'] }); }
  { const o = { sb: JSON.parse(JSON.stringify(DEF.ftables)), w: 8, h: 5 };
    add('seatftables', 'Tischfläche (frei)', 'Bestuhlung', 'bestuhlung', 8, 5, () => gen(o, { row: false, seat: false, tab: false, name: false, dim: false }), { seat: JSON.parse(JSON.stringify(DEF.ftables)), gen, area: true, z: 1, min: 1, pack: false, kw: ['tischfläche', 'freie tische', 'bankett', 'tische'] }); }
  add('seatcut', 'Sperrzone (ohne Stühle und Tische)', 'Bestuhlung', 'fluchtweg', 2, 2, (w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="rgba(239,68,68,.12)" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/><path d="M${-w / 2} ${-h / 2}L${w / 2} ${h / 2}M${w / 2} ${-h / 2}L${-w / 2} ${h / 2}" stroke="#ef4444" stroke-width=".8" opacity=".5" vector-effect="non-scaling-stroke"/>`, { area: true, z: 1, min: 0.3, pack: false, kw: ['aussparung', 'loch', 'säule', 'ausschnitt'] });
  add('seatTotal', 'Gesamt (Tische und Stühle, rechnet mit)', 'Bestuhlung', 'bestuhlung', 3, 0.5, () => '', { text: true, live: 'seat', pack: false, kw: ['gesamt', 'summe', 'anzahl', 'stühle', 'tische'] });
  add('escape', 'Fluchtweg', 'Bestuhlung', 'fluchtweg', 4, 1.2, escDraw, { area: true, z: 1, min: 0.6, pack: false, kw: ['fluchtweg', 'rettungsweg'] });
  PL.reindex();
  const oi = PL.ORDER_SITE && PL.ORDER_SITE.indexOf('Möbel & Gastro'); if (oi >= 0) PL.ORDER_SITE.splice(oi + 1, 0, 'Bestuhlung');
  PL.seat = { layout, vis, visTables, cuts: [], inPoly, polyPath, fit, gen, fill, panel, hints, flags: Object.assign({}, FL), FL };
})();
