// Kabel: Typen, Steckertypen, Lagerlängen mit Empfehlung und Entzerrung dicht beieinander liegender Strecken.
(function () {
  const KINDS = {
    strom: [['schuko', 'Schuko 230 V', [5, 10, 25, 50]], ['cee16', 'CEE 16 A', [5, 10, 25, 50]], ['cee32', 'CEE 32 A', [5, 10, 25, 50]], ['cee63', 'CEE 63 A', [10, 25, 50]], ['powercon', 'PowerCon', [5, 10, 25, 50]], ['true1', 'PowerCon True1', [5, 10, 25, 50]], ['netzteil', 'Netzteil', [1, 2, 3, 5]]],
    audio: [['xlr', 'XLR', [1, 5, 10, 15, 20, 50]], ['klinke', 'Klinke', [1, 3, 5, 10]], ['speakon', 'Speakon', [5, 10, 15, 25]], ['snake', 'Multicore / Snake', [20, 30, 50]]],
    dmx: [['dmx3', 'DMX 3-polig', [1, 5, 10]], ['dmx5', 'DMX 5-polig', [1, 5, 10]]],
    netz: [['cat', 'Cat 6 (RJ45)', [1, 3, 5, 10, 20, 50]], ['ethercon', 'etherCON', [5, 10, 20, 50]], ['lwl', 'Glasfaser (LWL)', [10, 20, 50, 100]]],
    video: [['hdmi', 'HDMI', [1, 3, 5, 10, 15, 20, 30, 40, 50]], ['dp', 'DisplayPort', [1, 3, 5]]]
  };
  const subs = type => (KINDS[type] || KINDS.dmx).map(([k, n, st]) => ({ k, n, stock: st }));
  const subKey = c => { const l = subs(c.type); return (l.find(x => x.k === c.sub) || l[0]).k; };
  const subOf = c => { const l = subs(c.type); return l.find(x => x.k === c.sub) || l[0]; };
  const stockOf = (sub, st) => {
    const custom = st && st.stock && st.stock[sub]; if (Array.isArray(custom) && custom.length) return custom.slice().sort((a, b) => a - b);
    for (const t in KINDS) { const f = KINDS[t].find(x => x[0] === sub); if (f) return f[2].slice(); } return [5, 10];
  };
  // Empfehlung: kleinste Lagerlänge, die reicht; reicht keine, werden die größten kombiniert
  function recommend(need, stock) {
    const s = stock.slice().sort((a, b) => a - b), max = s[s.length - 1], parts = []; let rest = Math.max(0, need);
    while (rest > max + 1e-9) { parts.push(max); rest -= max; }
    parts.push(s.find(v => v >= rest - 1e-9) || max);
    return parts.sort((a, b) => b - a);
  }
  const sum = a => a.reduce((x, y) => x + y, 0);
  // Gewählte Teile: manuell (c.len) oder Empfehlung
  function pick(c, need, st) {
    const stock = stockOf(subKey(c), st), rec = recommend(need, stock);
    const parts = c.len ? [+c.len] : rec; return { parts, rec, stock, total: sum(parts), short: sum(parts) + 1e-9 < need, manual: !!c.len };
  }
  const fmtL = parts => { const m = {}; parts.forEach(p => { m[p] = (m[p] || 0) + 1; }); return Object.keys(m).map(Number).sort((a, b) => b - a).map(p => (m[p] > 1 ? m[p] + '× ' : '') + String(p).replace('.', ',')).join(' + ') + ' m'; };

  // ── Entzerrung: Strecken, die fast deckungsgleich nebeneinander laufen, werden seitlich versetzt ──
  function lanes(items, gap, R) {
    const segs = [];
    items.forEach(it => { for (let i = 1; i < it.pts.length; i++) { if ((i === 1 && it.fixA) || (i === it.pts.length - 1 && it.fixB)) continue; /* Anschluss-Stücke sind schon verteilt */ const a = it.pts[i - 1], b = it.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.05) continue; segs.push({ id: it.id, i, a, b, L, ux: dx / L, uy: dy / L, nx: -dy / L, ny: dx / L, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), g: -1 }); } });
    const par = segs.map((_, i) => i), find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    R = R || 0.25; const linked = new Set();
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const A = segs[i], B = segs[j]; if (A.id === B.id) continue;
      if (A.x1 + R < B.x0 || B.x1 + R < A.x0 || A.y1 + R < B.y0 || B.y1 + R < A.y0) continue;
      if (Math.abs(A.ux * B.uy - A.uy * B.ux) > 0.12) continue;
      const d1 = (B.a[0] - A.a[0]) * A.nx + (B.a[1] - A.a[1]) * A.ny, d2 = (B.b[0] - A.a[0]) * A.nx + (B.b[1] - A.a[1]) * A.ny;
      if (Math.abs(d1) > R || Math.abs(d2) > R) continue;
      const t1 = (B.a[0] - A.a[0]) * A.ux + (B.a[1] - A.a[1]) * A.uy, t2 = (B.b[0] - A.a[0]) * A.ux + (B.b[1] - A.a[1]) * A.uy;
      if (Math.min(A.L, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2)) < 0.3) continue;
      par[find(i)] = find(j); linked.add(i); linked.add(j);
    }
    const groups = {}; linked.forEach(i => { (groups[find(i)] = groups[find(i)] || []).push(i); });
    const shift = {}; // id -> { segIndex: [vx, vy] }
    Object.values(groups).forEach(g => {
      const ref = segs[g[0]], pos = {}; g.forEach(i => { const sg = segs[i], it = items.find(x => x.id === sg.id), pr = it.pts[sg.i - 2] || sg.a, nx = it.pts[sg.i + 1] || sg.b, v = ((pr[0] + nx[0]) / 2 - ref.a[0]) * ref.nx + ((pr[1] + nx[1]) / 2 - ref.a[1]) * ref.ny; if (pos[sg.id] == null) pos[sg.id] = v; });
      const ids = Object.keys(pos).sort((a, b) => pos[a] - pos[b] || (a < b ? -1 : 1)); if (ids.length < 2) return;
      g.forEach(i => { const s = segs[i], lane = ids.indexOf(s.id), o = (lane - (ids.length - 1) / 2) * gap; const sg = (s.nx * ref.nx + s.ny * ref.ny) < 0 ? -1 : 1; (shift[s.id] = shift[s.id] || {})[s.i] = [s.nx * sg * o, s.ny * sg * o]; });
    });
    const out = new Map();
    items.forEach(it => {
      const sh = shift[it.id]; if (!sh) return; const n = it.pts.length, np = it.pts.map(p => p.slice());
      // je Segment: Normalenverschiebung d (Betrag entlang der Normalen)
      const nrm = i => { const a = it.pts[i - 1], b = it.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
      const dOf = i => { const s = sh[i]; if (!s) return 0; const nn = nrm(i); return s[0] * nn[0] + s[1] * nn[1]; };
      for (let j = 0; j < n; j++) {
        if (j === 0) { if (!it.fixA) { const d = dOf(1), nn = nrm(1); np[0] = [it.pts[0][0] + nn[0] * d, it.pts[0][1] + nn[1] * d]; } continue; }
        if (j === n - 1) { if (!it.fixB) { const d = dOf(n - 1), nn = nrm(n - 1); np[j] = [it.pts[j][0] + nn[0] * d, it.pts[j][1] + nn[1] * d]; } continue; }
        const n1 = nrm(j), n2 = nrm(j + 1), d1 = dOf(j), d2 = dOf(j + 1), det = n1[0] * n2[1] - n1[1] * n2[0];
        if (Math.abs(det) < 0.2) { const a = (d1 + d2) / 2, nn = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2]; np[j] = [it.pts[j][0] + nn[0] * a, it.pts[j][1] + nn[1] * a]; }
        else { const sx = (d1 * n2[1] - d2 * n1[1]) / det, sy = (n1[0] * d2 - n2[0] * d1) / det; np[j] = [it.pts[j][0] + sx, it.pts[j][1] + sy]; }
      }
      out.set(it.id, np);
    });
    return out;
  }


  // ── Anschlussseite (eine Regel für Planung, 2D-Anzeige und 3D) ──
  // ex: 'b' = Rückseite lokal +y, 't' = lokal −y, 'lr' = links/rechts (zur Gegenseite hin), sonst die Seite, die zum Ziel zeigt.
  const RAD = a => a * Math.PI / 180;
  const toLoc = (o, q) => { const a = RAD(o.r || 0), dx = q[0] - o.x, dy = q[1] - o.y; return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)]; };
  const toWld = (o, l) => { const a = RAD(o.r || 0); return [o.x + l[0] * Math.cos(a) - l[1] * Math.sin(a), o.y + l[0] * Math.sin(a) + l[1] * Math.cos(a)]; };
  const SV = { r: [1, 0], b: [0, 1], l: [-1, 0], t: [0, -1] };
  function sideFor(o, q) { const l = toLoc(o, q); if (o.ex === 'b' || o.ex === 't') return o.ex; if (o.ex === 'lr') return l[0] >= 0 ? 'r' : 'l'; const w = Math.max(.01, o.w / 2), h = Math.max(.01, o.h / 2); return Math.abs(l[0]) / w >= Math.abs(l[1]) / h ? (l[0] >= 0 ? 'r' : 'l') : (l[1] >= 0 ? 'b' : 't'); }
  const allowedSides = o => o.ex === 'b' || o.ex === 't' ? [o.ex] : o.ex === 'lr' ? ['l', 'r'] : ['r', 'b', 'l', 't'];
  // Anschlusspunkt auf der Kante (off = seitlicher Versatz entlang der Kante) und Normale in Weltkoordinaten
  function portAt(o, s, off) { const v = SV[s], l = s === 'r' || s === 'l' ? [v[0] * o.w / 2, off || 0] : [off || 0, v[1] * o.h / 2], a = RAD(o.r || 0); return { p: toWld(o, l), n: [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)], s }; }
  const isOrtho = o => { const m = (((o.r || 0) % 90) + 90) % 90; return m < 1 || m > 89; };
  const aabb = (o, pad) => { const a = RAD(o.r || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = (o.w * c + o.h * s) / 2 + (pad || 0), hh = (o.w * s + o.h * c) / 2 + (pad || 0); return [o.x - hw, o.y - hh, o.x + hw, o.y + hh]; };

  // ── Exakter rechtwinkliger Router für kurze Strecken (Hanan-Raster aus Hinderniskanten) ──
  // a, b: Startpunkte vor den Anschlüssen; nA, nB: Normalen nach außen; rects: [x0,y0,x1,y1] harte Hindernisse. Kosten: Länge + Knick.
  function ortho(a, nA, b, nB, rects, bendC) {
    bendC = bendC == null ? .2 : bendC; const M = .07, E = 1e-6;
    const bx0 = Math.min(a[0], b[0]) - 1.6, by0 = Math.min(a[1], b[1]) - 1.6, bx1 = Math.max(a[0], b[0]) + 1.6, by1 = Math.max(a[1], b[1]) + 1.6;
    const rs = rects.filter(r => r[2] > bx0 && r[0] < bx1 && r[3] > by0 && r[1] < by1);
    const inside = (x, y) => rs.some(r => x > r[0] + E && x < r[2] - E && y > r[1] + E && y < r[3] - E);
    if (inside(a[0], a[1]) || inside(b[0], b[1])) return null;
    const xs = new Set([a[0], b[0]]), ys = new Set([a[1], b[1]]); rs.forEach(r => { xs.add(r[0] - M); xs.add(r[2] + M); ys.add(r[1] - M); ys.add(r[3] + M); });
    const X = [...xs].filter(x => x >= bx0 - 2 && x <= bx1 + 2).sort((p, q) => p - q), Y = [...ys].filter(y => y >= by0 - 2 && y <= by1 + 2).sort((p, q) => p - q), W = X.length, H = Y.length;
    const hBlk = (y, x0, x1) => rs.some(r => y > r[1] + E && y < r[3] - E && Math.min(x1, r[2]) - Math.max(x0, r[0]) > E);
    const vBlk = (x, y0, y1) => rs.some(r => x > r[0] + E && x < r[2] - E && Math.min(y1, r[3]) - Math.max(y0, r[1]) > E);
    const si = X.indexOf(a[0]) + W * Y.indexOf(a[1]), gi = X.indexOf(b[0]) + W * Y.indexOf(b[1]);
    const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], dOf = n => Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? 0 : 2) : (n[1] > 0 ? 1 : 3), d0 = dOf(nA), dIn = (dOf(nB) + 2) & 3;
    const N = W * H * 4, g = new Float64Array(N).fill(Infinity), par = new Int32Array(N).fill(-1), done = new Uint8Array(N), hf = [], hs = [];
    const hpush = (f, v) => { let i = hf.length; hf.push(f); hs.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hs[i] = hs[p]; i = p; } hf[i] = f; hs[i] = v; };
    const hpop = () => { const f0 = hf[0], v0 = hs[0], f = hf.pop(), v = hs.pop(), n = hf.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; hf[i] = hf[c]; hs[i] = hs[c]; i = c; } hf[i] = f; hs[i] = v; } return [f0, v0]; };
    const open = { push: e => hpush(e[0], e[1]), get length() { return hf.length; } };
    g[si * 4 + d0] = 0; hpush(0, si * 4 + d0); let best = -1, bestC = Infinity, guard = 0;
    while (hf.length && guard++ < 200000) {
      const [c, st] = hpop();
      if (done[st] || c > g[st]) continue; done[st] = 1; if (c >= bestC) break;
      const node = st >> 2, d = st & 3, i = node % W, j = (node / W) | 0;
      if (node === gi) { const t = c + (d === dIn ? 0 : bendC * 2); if (t < bestC) { bestC = t; best = st; } continue; }
      for (let nd = 0; nd < 4; nd++) { if (nd === ((d + 2) & 3)) continue; const ni = i + DIR[nd][0], nj = j + DIR[nd][1]; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        if (nd === 0 || nd === 2) { if (hBlk(Y[j], Math.min(X[i], X[ni]), Math.max(X[i], X[ni]))) continue; } else if (vBlk(X[i], Math.min(Y[j], Y[nj]), Math.max(Y[j], Y[nj]))) continue;
        const L = Math.abs(X[ni] - X[i]) + Math.abs(Y[nj] - Y[j]); const ns = (nj * W + ni) * 4 + nd, nc = c + L + (nd !== d ? bendC : 0); if (nc < g[ns]) { g[ns] = nc; par[ns] = st; open.push([nc, ns]); } }
    }
    if (best < 0) return null;
    const pts = []; let st = best; while (st >= 0) { const node = st >> 2; pts.push([X[node % W], Y[(node / W) | 0]]); st = par[st]; } pts.reverse();
    const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const q = pts[i], l = out[out.length - 1], z = out[out.length - 2]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 1e-6) continue; if (z && Math.abs((l[0] - z[0]) * (q[1] - l[1]) - (l[1] - z[1]) * (q[0] - l[0])) < 1e-9) out[out.length - 1] = q; else out.push(q); }
    return { pts: out, cost: bestC };
  }
  const plen = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);

  // ── Regelwerk Kabelführung (nur Darstellung, gespeicherte Punkte bleiben unverändert) ──
  // 1. Ein angeschlossenes Ende sitzt am Rand des Geräts (Anschlussseite), nicht in der Mitte.
  //    Die Seite ergibt sich aus der Richtung, aus der das Kabel kommt.
  // 2. Mehrere Kabel auf derselben Seite werden gleichmäßig verteilt (fester Abstand, sortiert nach
  //    ihrer Herkunft, damit sie sich nicht kreuzen).
  // 3. Das letzte Stück läuft senkrecht in den Anschluss; fehlt ein Knick, wird einer eingefügt.
  //    Direkte Verbindungen Gerät–Gerät werden als Z- bzw. L-Form geführt.
  // 4. Parallel laufende Strecken bekommen danach einen festen Abstand (lanes, siehe oben).
  // items: [{ id, pts (Endpunkte = Gerätemitten), A: obj|null, B: obj|null }], obj = { id, x, y, w, h, r }
  function route(items, pitch) {
    pitch = pitch || 0.15; const rd = a => a * Math.PI / 180;
    const loc = (o, q) => { const a = rd(o.r || 0), dx = q[0] - o.x, dy = q[1] - o.y; return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)]; };
    const wld = (o, l) => { const a = rd(o.r || 0); return [o.x + l[0] * Math.cos(a) - l[1] * Math.sin(a), o.y + l[0] * Math.sin(a) + l[1] * Math.cos(a)]; };
    const sideOf = sideFor;
    const ends = {}; // obj|side -> [{ it, end, key }]
    items.forEach(it => {
      const n = it.pts.length; if (n < 2) return;
      [['A', 0, 1], ['B', n - 1, n - 2]].forEach(([k, i, j]) => { const o = it[k]; if (!o || !(o.w > 0) || !(o.h > 0)) return; const q = it.pts[j], s = sideOf(o, q), l = loc(o, q); (ends[o.id + '|' + s] = ends[o.id + '|' + s] || { o, s, list: [] }).list.push({ it, k, key: s === 'r' || s === 'l' ? l[1] : l[0] }); });
    });
    const port = {}; // it.id+k -> { p, nrm }
    Object.values(ends).forEach(({ o, s, list }) => {
      list.sort((a, b) => a.key - b.key); const edge = s === 'r' || s === 'l' ? o.h : o.w, m = list.length, pt = m > 1 ? Math.min(pitch, edge * .8 / (m - 1)) : 0;
      list.forEach((e, i) => { const off = (i - (m - 1) / 2) * pt, l = s === 'r' ? [o.w / 2, off] : s === 'l' ? [-o.w / 2, off] : s === 'b' ? [off, o.h / 2] : [off, -o.h / 2], nl = s === 'r' ? [1, 0] : s === 'l' ? [-1, 0] : s === 'b' ? [0, 1] : [0, -1], a = rd(o.r || 0);
        port[e.it.id + e.k] = { p: wld(o, l), n: [nl[0] * Math.cos(a) - nl[1] * Math.sin(a), nl[0] * Math.sin(a) + nl[1] * Math.cos(a)], ortho: Math.abs(((o.r || 0) % 90 + 90) % 90) < 1 || Math.abs(((o.r || 0) % 90 + 90) % 90) > 89 }; });
    });
    const r3 = v => Math.round(v * 1000) / 1000, out = new Map();
    items.forEach(it => {
      const n = it.pts.length; if (n < 2) return; const PA = port[it.id + 'A'], PB = port[it.id + 'B']; if (!PA && !PB) return;
      let pts = it.pts.map(p => p.slice());
      // Fast gerade Strecken (bis 10°, max. 60 cm Versatz) werden gerade gezogen, damit von Hand geklickte Punkte sauber fluchten
      for (let i = 1; i < n - (PB ? 1 : 0); i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1]; if (Math.abs(dy) <= Math.abs(dx) * .18 && Math.abs(dy) <= .6) b[1] = a[1]; else if (Math.abs(dx) <= Math.abs(dy) * .18 && Math.abs(dx) <= .6) b[0] = a[0]; }
      if (PA) pts[0] = PA.p; if (PB) pts[n - 1] = PB.p;
      const hz = P => Math.abs(P.n[0]) > .5;
      if (n === 2 && PA && PB && PA.ortho && PB.ortho) { // Gerät direkt an Gerät
        const a = pts[0], b = pts[1];
        if (hz(PA) && hz(PB)) { const mx = (a[0] + b[0]) / 2; pts = Math.abs(a[1] - b[1]) < .01 ? [a, b] : [a, [mx, a[1]], [mx, b[1]], b]; }
        else if (!hz(PA) && !hz(PB)) { const my = (a[1] + b[1]) / 2; pts = Math.abs(a[0] - b[0]) < .01 ? [a, b] : [a, [a[0], my], [b[0], my], b]; }
        else pts = hz(PA) ? [a, [b[0], a[1]], b] : [a, [a[0], b[1]], b];
      } else {
        // Geplante Wege beginnen mittig vor der Anschlussseite. Ist der Anschluss wegen mehrerer Kabel seitlich versetzt, wandert das erste Wegstück mit (kein Mini-Knick)
        const align = (P, k, k2) => { if (!P.ortho || n < 3) return; const ax = hz(P) ? 1 : 0, q = pts[k], q2 = pts[k2], o = k === 1 ? it.A : it.B; if (!o) return; const c = ax ? o.y : o.x, old = q[ax];
          if (Math.abs(old - c) > .03 || Math.abs(P.p[ax] - old) < 1e-4) return; const nx = (hz(P) ? Math.abs(q[1] - P.p[1]) : Math.abs(q[0] - P.p[0])); if (nx > .6) return; q[ax] = P.p[ax]; if (q2 && Math.abs(q2[ax] - old) < 1e-6 && k2 !== 0 && k2 !== n - 1) q2[ax] = P.p[ax]; };
        if (PA) align(PA, 1, 2); if (PB) align(PB, n - 2, n - 3);
        const elbow = (P, Q) => { if (!P.ortho) return null; const p = P.p; if (hz(P)) return Math.abs(Q[1] - p[1]) < .01 ? null : [Q[0], p[1]]; return Math.abs(Q[0] - p[0]) < .01 ? null : [p[0], Q[1]]; };
        if (PB) { const e = elbow(PB, pts[pts.length - 2]); if (e) pts.splice(pts.length - 1, 0, e); }
        if (PA) { const e = elbow(PA, pts[1]); if (e) pts.splice(1, 0, e); }
      }
      // doppelte und gerade durchlaufende Punkte entfernen
      const cl = [pts[0]]; for (let i = 1; i < pts.length; i++) { const q = pts[i], l = cl[cl.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < .005) continue; if (cl.length > 1 && i < pts.length) { const z = cl[cl.length - 2], cr = (l[0] - z[0]) * (q[1] - l[1]) - (l[1] - z[1]) * (q[0] - l[0]); if (Math.abs(cr) < 1e-6 && ((l[0] - z[0]) * (q[0] - l[0]) + (l[1] - z[1]) * (q[1] - l[1])) > 0) cl.pop(); } cl.push(q); }
      out.set(it.id, cl.map(p => [r3(p[0]), r3(p[1])]));
    });
    return out;
  }

  // ── Wegplanung: rechtwinklige Kabelwege um Geräte herum ──
  // A* auf einem Raster (Schritt 0,2 m). Kosten: Länge, Knick (1 m), Wände und Flächen teuer, Geräte gesperrt.
  // Strecken, die ein früheres Kabel schon belegt, sind billiger (Bündel in gemeinsamen Gassen); Kreuzen kostet extra.
  // items: [{ id, A, B }] (Geräte mit x, y, w, h, r), obst: [{ o, hard } | { o, soft }]. Rückgabe: Map id -> Punkte (Mitte A ... Mitte B)
  function plan(items, obst, cfg) {
    cfg = cfg || {}; const R = a => a * Math.PI / 180;
    const ext = o => { const a = R(o.r || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = (o.w * c + o.h * s) / 2, hh = (o.w * s + o.h * c) / 2; return [o.x - hw, o.y - hh, o.x + hw, o.y + hh]; };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    items.forEach(it => [it.A, it.B].forEach(o => { const e = ext(o); x0 = Math.min(x0, e[0]); y0 = Math.min(y0, e[1]); x1 = Math.max(x1, e[2]); y1 = Math.max(y1, e[3]); }));
    if (x0 > x1) return new Map();
    obst.forEach(b => { if (!b.free) return; const e = ext(b.o); x0 = Math.min(x0, e[0]); y0 = Math.min(y0, e[1]); x1 = Math.max(x1, e[2]); y1 = Math.max(y1, e[3]); }); // Türen im Raster, damit Umwege durch Türen möglich sind
    const mg = Math.max(3, Math.max(x1 - x0, y1 - y0) * .15); x0 -= mg; y0 -= mg; x1 += mg; y1 += mg;
    const cell = Math.max(cfg.cell || .2, Math.max(x1 - x0, y1 - y0) / 600), ox = Math.floor(x0 / cell) * cell, oy = Math.floor(y0 / cell) * cell, W = Math.ceil((x1 - ox) / cell) + 1, H = Math.ceil((y1 - oy) / cell) + 1, N = W * H;
    const blk = new Uint8Array(N), soft = new Float32Array(N), hU = new Uint8Array(N), vU = new Uint8Array(N), mul = new Float32Array(N).fill(1); let minMul = 1;
    const inRect = (o, pad, px, py) => { const a = R(o.r || 0), ca = Math.cos(a), sa = Math.sin(a), dx = px - o.x, dy = py - o.y; return Math.abs(dx * ca + dy * sa) <= o.w / 2 + pad && Math.abs(-dx * sa + dy * ca) <= o.h / 2 + pad; };
    const stamp = (o, pad, fn) => { const e = ext(o), i0 = Math.max(0, Math.floor((e[0] - pad - ox) / cell)), i1 = Math.min(W - 1, Math.floor((e[2] + pad - ox) / cell)), j0 = Math.max(0, Math.floor((e[1] - pad - oy) / cell)), j1 = Math.min(H - 1, Math.floor((e[3] + pad - oy) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inRect(o, pad, ox + (i + .5) * cell, oy + (j + .5) * cell)) fn(j * W + i); };
    const wp = new Uint8Array(N), wc = new Uint8Array(N), wo = new Uint8Array(N);
    obst.forEach(b => { if (b.free || b.edge) return; if (b.hard) { stamp(b.o, .08, k => { blk[k] = 1; if (b.wall) wp[k] = 1; else wo[k] = 1; }); if (b.wall) stamp(b.o, .02, k => { wc[k] = 1; }); } else stamp(b.o, 0, k => { soft[k] += b.soft; if (b.mul != null && b.mul < mul[k]) { mul[k] = b.mul; if (b.mul < minMul) minMul = b.mul; } }); });
    obst.forEach(b => { if (b.edge) stamp(b.o, .6, k => { if (!blk[k] && mul[k] > b.mul) { mul[k] = b.mul; if (b.mul < minMul) minMul = b.mul; } }); }); // Wände: entlang laufen ist günstiger als quer durch den Raum
    obst.forEach(b => { if (b.free) stamp(b.o, .15, k => { blk[k] = 0; }); });
    items.forEach(it => [it.A, it.B].forEach(o => stamp(o, .2, k => { if (wp[k] && !wc[k] && !wo[k]) blk[k] = 0; }))); // Gerät direkt an der Wand: Randzone der Wand freigeben, die Wand selbst bleibt gesperrt // Türen und Tore: Kabel dürfen durch die Öffnung
    const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], bend = cfg.bend || 1, disc = .5, cross = 2.5;
    const cx = x => Math.floor((x - ox) / cell), cy = y => Math.floor((y - oy) / cell), px = i => ox + (i + .5) * cell, py = j => oy + (j + .5) * cell;
    const sides = (o, q, ign) => { const a = R(o.r || 0), ca = Math.cos(a), sa = Math.sin(a), dx = q.x - o.x, dy = q.y - o.y, l = [dx * ca + dy * sa, -dx * sa + dy * ca], w = Math.max(.01, o.w / 2), h = Math.max(.01, o.h / 2), ok = ign ? ['r', 'b', 'l', 't'] : allowedSides(o);
      const c = ok.map(k => ({ v: SV[k], s: SV[k][0] * l[0] / w + SV[k][1] * l[1] / h })).sort((p, q2) => q2.s - p.s).slice(0, ign || ok.length > 2 ? 2 : ok.length);
      return c.map(e => { const wx = e.v[0] * ca - e.v[1] * sa, wy = e.v[0] * sa + e.v[1] * ca; return Math.abs(wx) >= Math.abs(wy) ? (wx > 0 ? 0 : 2) : (wy > 0 ? 1 : 3); }); };
    const edgeCell = (o, d, other) => { // erste Zelle außerhalb des Geräts in Richtung d, auf Höhe der Geräte-Mitte (Ausrichtung zum Ziel bei Querversatz)
      let x = o.x, y = o.y; const st = cell * .5; for (let k = 0; k < 400 && inRect(o, .08, x, y); k++) { x += DX[d] * st; y += DY[d] * st; }
      for (let k = 0; k < 5; k++) { const i = cx(x), j = cy(y); if (i < 0 || j < 0 || i >= W || j >= H) return -1; const n = j * W + i; if (!inRect(o, .08, px(i), py(j))) return blk[n] ? -1 : n; x += DX[d] * cell; y += DY[d] * cell; } return -1; };
    const hardR = obst.filter(b => b.hard && !b.free).map(b => aabb(b.o, 0)), wallR = obst.filter(b => b.hard && b.wall).map(b => aabb(b.o, 0));
    const heap = { f: [], s: [] };
    const push = (f, s) => { let i = heap.f.length; heap.f.push(f); heap.s.push(s); while (i > 0) { const p = (i - 1) >> 1; if (heap.f[p] <= f) break; heap.f[i] = heap.f[p]; heap.s[i] = heap.s[p]; i = p; } heap.f[i] = f; heap.s[i] = s; };
    const pop = () => { const f0 = heap.f[0], s0 = heap.s[0], f = heap.f.pop(), s = heap.s.pop(), n = heap.f.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heap.f[c + 1] < heap.f[c]) c++; if (heap.f[c] >= f) break; heap.f[i] = heap.f[c]; heap.s[i] = heap.s[c]; i = c; } heap.f[i] = f; heap.s[i] = s; } return [f0, s0]; };
    const g = new Float32Array(N * 4 + 1), par = new Int32Array(N * 4 + 1);
    const out = new Map();
    const find = (sc, d0, gc, dIn) => {
      g.fill(Infinity); par.fill(-1); heap.f.length = 0; heap.s.length = 0; const END = N * 4; let gi = gc % W, gj = (gc / W) | 0;
      g[sc * 4 + d0] = 0; push(0, sc * 4 + d0); let guard = 0;
      while (heap.f.length && guard++ < 4e6) {
        const [f, st] = pop(); if (st === END) break; const c = st >> 2, d = st & 3, gv = g[st]; if (f - gv > 1e8) continue;
        if (c === gc) { const t = gv + (d !== dIn ? bend : 0); if (t < g[END]) { g[END] = t; par[END] = st; push(t, END); } }
        const ci = c % W, cj = (c / W) | 0;
        for (let nd = 0; nd < 4; nd++) { if (nd === ((d + 2) & 3)) continue; const ni = ci + DX[nd], nj = cj + DY[nd]; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const n = nj * W + ni; if (blk[n]) continue;
          const along = nd & 1 ? vU[n] : hU[n], across = nd & 1 ? hU[n] : vU[n];
          const cost = cell * (along ? disc : 1) * mul[n] + (nd !== d ? bend : 0) + soft[n] * cell + (across ? cross : 0), ns = n * 4 + nd, ng = gv + cost;
          if (ng < g[ns]) { g[ns] = ng; par[ns] = st; push(ng + (Math.abs(ni - gi) + Math.abs(nj - gj)) * cell * disc * minMul, ns); } }
      }
      if (!isFinite(g[END])) return null;
      const cells = []; let st = par[END]; while (st >= 0) { cells.push(st); st = par[st]; } return cells.reverse();
    };
    // lange Kabel zuerst: sie legen die Gassen an, kurze hängen sich daran
    const order = items.slice().sort((a, b) => Math.hypot(b.A.x - b.B.x, b.A.y - b.B.y) - Math.hypot(a.A.x - a.B.x, a.A.y - a.B.y));
    order.forEach(it => {
      const A = it.A, B = it.B; if (A === B) return;
      const tryS = ign => { let bt = null; for (const da of sides(A, B, ign)) for (const db of sides(B, A, ign)) {
        const sc = edgeCell(A, da, B), gc = edgeCell(B, db, A); if (sc < 0 || gc < 0 || blk[sc] || blk[gc]) continue;
        const cells = find(sc, da, gc, (db + 2) & 3); if (cells && (!bt || cells.length < bt.length - 3)) bt = cells; } return bt; };
      // Kurze Strecken: exakter Router mit den erlaubten Anschlussseiten (kein grobes Raster, keine Umwege)
      let hz = null; const dAB = Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
      if (dAB < 7 && isOrtho(A) && isOrtho(B)) {
        allowedSides(A).forEach(sa => allowedSides(B).forEach(sb => { const pa = portAt(A, sa), pb = portAt(B, sb), st = .1, a = [pa.p[0] + pa.n[0] * st, pa.p[1] + pa.n[1] * st], b = [pb.p[0] + pb.n[0] * st, pb.p[1] + pb.n[1] * st];
          const r = ortho(a, pa.n, b, pb.n, hardR); if (r && (!hz || r.cost < hz.cost)) hz = Object.assign(r, { a: pa, b: pb }); }));
      }
      const useHz = () => { const mid = hz.pts.map(p => p.slice()); out.set(it.id, [[A.x, A.y]].concat(mid, [[B.x, B.y]]).map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000])); };
      const pref = cfg.mode === 'bridge' || cfg.mode === 'way' ? 'astar' : 'hz';
      const wallNear = () => { const x0 = Math.min(A.x, B.x) - 1, y0 = Math.min(A.y, B.y) - 1, x1 = Math.max(A.x, B.x) + 1, y1 = Math.max(A.y, B.y) + 1; return wallR.some(r => r[2] > x0 && r[0] < x1 && r[3] > y0 && r[1] < y1); };
      const segX = (p1, p2, p3, p4) => { const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); if (Math.abs(d) < 1e-9) return false; const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d, u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d; return t > .02 && t < .98 && u > .02 && u < .98; };
      const xc = pl => { let n = 0; out.forEach(o => { for (let i = 1; i < pl.length; i++) for (let j = 1; j < o.length; j++) if (segX(pl[i - 1], pl[i], o[j - 1], o[j])) n++; }); return n; };
      const hzPts = () => [[A.x, A.y]].concat(hz.pts, [[B.x, B.y]]), hzX = hz ? xc(hzPts()) : 0;
      if (hz && pref === 'hz' && !wallNear() && !hzX) return useHz();
      let best = tryS(false);
      if (!best && !hz) best = tryS(true); // erlaubte Seiten zugestellt: notfalls eine andere Seite
      if (!best) { if (hz) useHz(); return; }
      if (hz && !hzX) { let L = 0, px0 = A.x, py0 = A.y; best.forEach(stt => { const c = stt >> 2, x = px(c % W), y = py((c / W) | 0); L += Math.abs(x - px0) + Math.abs(y - py0); px0 = x; py0 = y; }); if (plen(hz.pts) + .3 < L * .8) return useHz(); }
      if (!best) return;
      const pts = [[A.x, A.y]]; let pd = -1;
      best.forEach((st, k) => { const c = st >> 2, d = st & 3, i = c % W, j = (c / W) | 0; const nxt = best[k + 1], nd = nxt != null ? nxt & 3 : d;
        if (k === 0 || nxt == null || nd !== d) pts.push([px(i), py(j)]);
        if (k > 0) { if (d & 1) vU[c] = Math.min(250, vU[c] + 1); else hU[c] = Math.min(250, hU[c] + 1); } });
      pts.push([B.x, B.y]);
      const cl = [pts[0]]; pts.forEach((p, k) => { if (k && Math.hypot(p[0] - cl[cl.length - 1][0], p[1] - cl[cl.length - 1][1]) > .005) cl.push(p); });
      // Punkte, die genau auf einer Geraden liegen, entfallen
      const fin = [cl[0]]; for (let k = 1; k < cl.length; k++) { const q = cl[k], l = fin[fin.length - 1], z = fin[fin.length - 2]; if (z && k < cl.length - 1 && Math.abs((l[0] - z[0]) * (q[1] - z[1]) - (l[1] - z[1]) * (q[0] - z[0])) < 1e-6) fin[fin.length - 1] = q; else fin.push(q); }
      let mid = fin.slice(1, -1).map(p => p.slice()); const k = mid.length;
      if (k) { // Enden auf Höhe der Geräte-Mitte ausrichten (Raster ist 0,2 m grob), damit keine kleinen Knicke am Anschluss bleiben
        const hzA = Math.abs(mid[0][0] - A.x) >= Math.abs(mid[0][1] - A.y), hzB = Math.abs(mid[k - 1][0] - B.x) >= Math.abs(mid[k - 1][1] - B.y), va = hzA ? A.y : A.x, vb = hzB ? B.y : B.x;
        if (k === 2 && hzA === hzB && Math.abs(mid[0][hzA ? 1 : 0] - mid[1][hzA ? 1 : 0]) < 1e-6) {
          if (Math.abs(va - vb) < .01) { mid[0][hzA ? 1 : 0] = va; mid[1][hzA ? 1 : 0] = va; }
          else { const ax = hzA ? 0 : 1, m = (mid[0][ax] + mid[1][ax]) / 2; mid = hzA ? [[mid[0][0], va], [m, va], [m, vb], [mid[1][0], vb]] : [[va, mid[0][1]], [va, m], [vb, m], [vb, mid[1][1]]]; }
        } else if (k > 1) {
          const shift = (i, nb, hz, v) => { const ia = hz ? 1 : 0, old = mid[i][ia]; mid[i][ia] = v; if (Math.abs(mid[nb][ia] - old) < 1e-6) mid[nb][ia] = v; };
          shift(0, 1, hzA, va); shift(mid.length - 1, mid.length - 2, hzB, vb);
        } else { mid[0][hzA ? 1 : 0] = va; }
      }
      const all = [fin[0]].concat(mid, [fin[fin.length - 1]]).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .005), res = [all[0]];
      for (let i = 1; i < all.length; i++) { const q = all[i], l = res[res.length - 1], z = res[res.length - 2]; if (z && i < all.length - 1 && Math.abs((l[0] - z[0]) * (q[1] - z[1]) - (l[1] - z[1]) * (q[0] - z[0])) < 1e-6) res[res.length - 1] = q; else res.push(q); }
      if (hz && hzX && xc(res) > hzX) return useHz();
      out.set(it.id, res.map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]));
    });
    return out;
  }
  // Knicke abrunden (Biegeradius eines Kabels): Ecken werden als Kurve mit R (m) gezogen, nie enger als die Strecken zulassen
  function round(P, R, n) {
    R = R || .12; n = n || 6; if (!P || P.length < 3) return P; const out = [P[0].slice()];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], v = P[i], b = P[i + 1], l1 = Math.hypot(v[0] - a[0], v[1] - a[1]), l2 = Math.hypot(b[0] - v[0], b[1] - v[1]); if (l1 < 1e-6 || l2 < 1e-6) { out.push(v.slice()); continue; }
      const u1 = [(v[0] - a[0]) / l1, (v[1] - a[1]) / l1], u2 = [(b[0] - v[0]) / l2, (b[1] - v[1]) / l2], dot = u1[0] * u2[0] + u1[1] * u2[1]; if (dot > .996) { out.push(v.slice()); continue; }
      const t = Math.min(R, .45 * l1, .45 * l2), p0 = [v[0] - u1[0] * t, v[1] - u1[1] * t], p1 = [v[0] + u2[0] * t, v[1] + u2[1] * t];
      for (let k = 0; k <= n; k++) { const s = k / n, w0 = (1 - s) * (1 - s), w1 = 2 * s * (1 - s), w2 = s * s; out.push([w0 * p0[0] + w1 * v[0] + w2 * p1[0], w0 * p0[1] + w1 * v[1] + w2 * p1[1]]); }
    }
    out.push(P[P.length - 1].slice()); return out;
  }
  window.PL = window.PL || {};
  window.PL.cab = { round, KINDS, subs, subKey, subOf, stockOf, recommend, pick, fmtL, lanes, route, plan };
})();
