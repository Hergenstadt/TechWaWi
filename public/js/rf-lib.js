/* Funkplanung: Frequenzsuche ohne Intermodulation, Störer, Funkstrecken. Modellunabhängig, alle Frequenzen in kHz. */
(function (root, fac) { if (typeof module === 'object' && module.exports) module.exports = fac(); else root.RF = fac(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const EPS = 1e-6;
  // Zufall mit Startwert, damit Ergebnisse reproduzierbar sind
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  // Sperrbereiche (MHz) -> kHz-Intervalle, dazu Störer (Mittenfrequenz und Breite in MHz)
  function blockedList(c) {
    const out = [];
    (c.blocked || []).forEach(b => { if (+b.f2 > +b.f1) out.push([+b.f1 * 1000, +b.f2 * 1000, b.label || 'Sperrbereich']); });
    (c.ap || []).forEach(a => { const f = +a.f, w = +a.bw || 20; if (f > 0) out.push([(f - w / 2) * 1000, (f + w / 2) * 1000, a.name || 'Störer']); });
    return out;
  }
  const hitsBlock = (f, bw, g, bl) => bl.some(b => f + bw / 2 > b[0] - g / 2 && f - bw / 2 < b[1] + g / 2);

  // verbotene Mitten für eine weitere Frequenz g, wenn die Menge S schon steht (Produkte treffen sich nicht)
  function forbidden(S, ord) {
    const out = [], n = S.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = S[i], b = S[j];
      if (i !== j) { out.push((a + b) / 2); }       // 2g - a = b
      out.push(2 * a - b);                           // 2a - g = b / g = 2a - b
      for (let k = 0; k < n; k++) { const c = S[k]; if (k !== i && k !== j) out.push(a + b - c); } // Dreiton
      if (ord >= 5) { out.push(3 * a - 2 * b); out.push((2 * a + b) / 3); out.push((3 * a - b) / 2); }
    }
    return out;
  }
  const sortedUnique = a => { a.sort((x, y) => x - y); return a; };
  function nearAny(sorted, f, tol) {
    let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < f - tol) lo = m + 1; else hi = m; }
    return lo < sorted.length && sorted[lo] <= f + tol;
  }

  // alle Intermodulationsprodukte einer Menge, die auf eine Frequenz der Menge fallen
  function imdHits(freqs, tol, ord) {
    const hits = [], n = freqs.length, F = freqs.map(x => x.f);
    const test = (p, desc, ids) => { for (let t = 0; t < n; t++) { if (ids.includes(t)) continue; if (Math.abs(p - F[t]) < tol - EPS) hits.push({ victim: t, prod: p, desc, ids }); } };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
      test(2 * F[i] - F[j], `2·f${i + 1} − f${j + 1}`, [i, j]);
      if (ord >= 5) test(3 * F[i] - 2 * F[j], `3·f${i + 1} − 2·f${j + 1}`, [i, j]);
      if (i < j) for (let k = 0; k < n; k++) if (k !== i && k !== j) test(F[i] + F[j] - F[k], `f${i + 1} + f${j + 1} − f${k + 1}`, [i, j, k]);
    }
    return hits;
  }

  /* Plan: c = { groups:[{id,name,n,f1,f2,step,bw}], blocked, ap, imd:3|5, guard(kHz), seed, ms }
     Gruppen gleichzeitig, eine gemeinsame Menge ohne Intermodulation und Mindestabstand. Beste Näherung, wenn nicht alles passt. */
  function plan(c) {
    const t0 = Date.now(), ms = c.ms || 1200, ord = +c.imd === 5 ? 5 : 3, guard = c.guard == null ? 100 : +c.guard;
    const gs = (c.groups || []).filter(g => +g.n > 0 && +g.f2 > +g.f1);
    const bwMax = Math.max(200, ...gs.map(g => +g.bw || 200)), tol = bwMax + guard;
    const bl = blockedList(c);
    const cand = gs.map(g => { const bw = +g.bw || 200, st = Math.max(1, +g.step || 25), a = Math.ceil(+g.f1 * 1000 / st) * st, o = []; for (let f = a; f <= +g.f2 * 1000 + EPS; f += st) if (!hitsBlock(f, bw, guard, bl)) o.push(f); return o; });
    const need = gs.map(g => Math.round(+g.n)), total = need.reduce((a, b) => a + b, 0);
    const R = rng(c.seed || 7);
    let best = null;
    const attempt = (mode) => {
      const S = [], owner = [], left = need.slice();
      let fb = [], dirty = false;
      const pool = cand.map(a => mode === 0 ? a.slice() : shuffled(a, R));
      const ptr = pool.map(() => 0);
      for (let guardIter = 0; guardIter < total * 4 + 50; guardIter++) {
        const gi = pickGroup(left, mode, R); if (gi < 0) break;
        if (dirty) { fb = sortedUnique(forbidden(S, ord)); dirty = false; }
        let found = -1; const P = pool[gi];
        while (ptr[gi] < P.length) {
          const f = P[ptr[gi]++];
          if (S.some((s, k) => Math.abs(s - f) < ((+gs[owner[k]].bw || 200) + (+gs[gi].bw || 200)) / 2 + guard - EPS)) continue;
          if (nearAny(fb, f, tol - EPS)) continue;
          found = f; break;
        }
        if (found < 0) { left[gi] = 0; continue; }
        S.push(found); owner.push(gi); left[gi]--; dirty = true;
      }
      return { S, owner };
    };
    function shuffled(a, R) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
    function pickGroup(left, mode, R) { const ok = left.map((v, i) => v > 0 ? i : -1).filter(i => i >= 0); if (!ok.length) return -1; return mode === 0 ? ok[0] : ok[Math.floor(R() * ok.length)]; }
    // Lauf 0: aufsteigend je Gruppe; danach Zufallsläufe bis zur Zeitgrenze
    let tries = 0;
    while (true) {
      const r = attempt(tries === 0 ? 0 : 1); tries++;
      if (!best || r.S.length > best.S.length) best = r;
      if (best.S.length >= total || Date.now() - t0 > ms || tries > 400) break;
    }
    // Ergebnis je Gruppe sortiert
    const out = gs.map((g, i) => ({ id: g.id, name: g.name, want: need[i], bw: +g.bw || 200, f: best.S.filter((_, k) => best.owner[k] === i).sort((a, b) => a - b) }));
    const all = best.S.map((f, k) => ({ f, g: best.owner[k] })).sort((a, b) => a.f - b.f);
    const hits = imdHits(all, tol, ord);
    let minGap = Infinity; for (let i = 1; i < all.length; i++) minGap = Math.min(minGap, all[i].f - all[i - 1].f);
    return { groups: out, all, placed: best.S.length, total, ok: best.S.length >= total && !hits.length, imd: ord, tol, guard, minGap: isFinite(minGap) ? minGap : 0, hits, tries, ms: Date.now() - t0,
      cands: cand.map(a => a.length) };
  }

  // Prüft eine vorhandene Frequenzliste (Handeingabe)
  function check(freqs, c) {
    const ord = +c.imd === 5 ? 5 : 3, guard = c.guard == null ? 100 : +c.guard, bw = +c.bw || 200, tol = bw + guard, bl = blockedList(c);
    const list = freqs.map(f => ({ f })).sort((a, b) => a.f - b.f);
    const hits = imdHits(list, tol, ord), close = [], blocked = [];
    for (let i = 1; i < list.length; i++) if (list[i].f - list[i - 1].f < bw + guard - EPS) close.push([list[i - 1].f, list[i].f]);
    list.forEach(x => { const b = bl.find(b => x.f + bw / 2 > b[0] && x.f - bw / 2 < b[1]); if (b) blocked.push([x.f, b[2]]); });
    return { hits, close, blocked, ok: !hits.length && !close.length && !blocked.length };
  }

  // Funkausbreitung
  const fspl1m = fMHz => 32.44 + 20 * Math.log10(fMHz) - 60;          // dB bei 1 m
  const pathLoss = (d, fMHz, n) => fspl1m(fMHz) + 10 * (n || 2.5) * Math.log10(Math.max(1, d));
  function crossings(ax, ay, bx, by, walls) {
    let loss = 0, n = 0;
    (walls || []).forEach(w => {
      const d1x = bx - ax, d1y = by - ay, d2x = w.bx - w.ax, d2y = w.by - w.ay, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-9) return;
      const t = ((w.ax - ax) * d2y - (w.ay - ay) * d2x) / den, u = ((w.ax - ax) * d1y - (w.ay - ay) * d1x) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) { loss += w.rl == null ? 10 : w.rl; n++; }
    });
    return { loss, n };
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Leistung am Empfänger in dBm
  function rxPower(txp, txg, rxg, a, b, fMHz, env, walls) {
    const d = Math.max(.5, Math.hypot(a.x - b.x, a.y - b.y)), w = crossings(a.x, a.y, b.x, b.y, walls);
    return { p: txp + (txg || 0) + (rxg || 0) - pathLoss(d, fMHz, env.n) - w.loss - (env.body || 0), d, walls: w.n, wl: w.loss };
  }

  /* Strecken: je Sendebereich (tx) und Empfangsantenne (rx) und Gruppe: Reserve = Empfangspegel - Empfindlichkeit - Schwundreserve.
     Störer: Pegel der Störer am Empfänger, wenn ihr Band eine genutzte Frequenz überdeckt. */
  function links(c, res, walls) {
    const env = Object.assign({ n: 2.5, body: 3, margin: 10, sens: -95 }, c.env || {}), out = [], intf = [];
    const gs = (res && res.groups) || [];
    (c.rx || []).forEach(r => {
      (c.tx || []).forEach(t => {
        gs.forEach(g => {
          if (!g.f.length) return;
          const grp = (c.groups || []).find(x => x.id === g.id) || {}, fM = g.f[Math.floor(g.f.length / 2)] / 1000;
          const p = rxPower(+grp.pw || 17, 0, +r.g || 0, t, r, fM, env, walls);
          out.push({ rx: r.name, tx: t.name, group: g.name, d: p.d, walls: p.walls, p: p.p, margin: p.p - env.sens - env.margin, f: fM });
        });
      });
      (c.ap || []).forEach(a => {
        const fa = +a.f, w = +a.bw || 20; if (!fa) return;
        const used = []; gs.forEach(g => g.f.forEach(f => { if (Math.abs(f / 1000 - fa) < w / 2 + (g.bw / 1000) / 2) used.push(f); }));
        const p = rxPower(+a.p || 20, 0, +r.g || 0, a, r, fa, env, walls);
        intf.push({ rx: r.name, ap: a.name, f: fa, p: p.p, d: p.d, walls: p.walls, hit: used.length, noise: p.p > env.sens - 6 });
      });
    });
    return { env, links: out, intf };
  }

  // WLAN: Kanalmitten in MHz
  const wifi = { '2.4': Array.from({ length: 13 }, (_, i) => ({ ch: i + 1, f: 2412 + 5 * i, bw: 20 })),
    '6': Array.from({ length: 24 }, (_, i) => ({ ch: 1 + 4 * i, f: 5955 + 20 * i, bw: 20 })),
    '5': [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 149, 153, 157, 161, 165].map(ch => ({ ch, f: 5000 + 5 * ch, bw: 20 })) };
  // Kanalempfehlung: erst Überdeckung mit genutzten Funkfrequenzen vermeiden, dann gleiche Kanäle der APs verteilen
  function apAdvice(c, res) {
    const used = []; ((res && res.groups) || []).forEach(g => g.f.forEach(f => used.push([f / 1000, g.bw / 1000])));
    const aps = (c.ap || []).filter(a => a.band === '2.4' || a.band === '5');
    const taken = [], out = [];
    aps.forEach(a => {
      const list = wifi[a.band].map(x => {
        const clash = used.some(u => Math.abs(u[0] - x.f) < (x.bw + u[1]) / 2 + 2);
        const adj = taken.filter(t => t.band === a.band).reduce((s, t) => s + (t.ch === x.ch ? 3 : Math.abs(t.f - x.f) < 20 ? 1 : 0), 0);
        const pref = a.band === '2.4' ? ([1, 6, 11].includes(x.ch) ? 0 : 2) : 0;
        return { ch: x.ch, f: x.f, clash, score: (clash ? 100 : 0) + adj * 5 + pref };
      }).sort((p, q) => p.score - q.score);
      const pick = list[0]; taken.push({ band: a.band, ch: pick.ch, f: pick.f });
      out.push({ ap: a.name, cur: a.ch, curClash: used.some(u => Math.abs(u[0] - (+a.f || 0)) < (20 + u[1]) / 2 + 2), rec: pick.ch, f: pick.f, clash: pick.clash });
    });
    return out;
  }

  return { plan, check, imdHits, pathLoss, fspl1m, crossings, rxPower, links, wifi, apAdvice, blockedList };
});
