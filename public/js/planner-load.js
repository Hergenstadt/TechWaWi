// Lastabschätzung je Traversenstrecke (seit 3.411.14). Reine Rechnung ohne Oberfläche, damit sie prüfbar bleibt.
// Gerechnet wird NUR, was statisch bestimmt ist: gerade Strecke mit einem oder zwei Aufhängungen (starrer Balken, Lasten nach Lage).
// Ab drei Aufhängungen, bei Ecken, Bögen und Kreisen hängt die Verteilung von Steifigkeit und Höhenjustierung ab: dort keine Zahl.
(function (root) {
  const rot = (x, y, d) => { const r = d * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
  // objs: Planobjekte, MAP: Bibliothek, zOf(o): Höhe, flOf(o): Stockwerk
  function analyse(objs, MAP, zOf, flOf) {
    const T = objs.filter(o => MAP[o.lib] && MAP[o.lib].tw), H = objs.filter(o => MAP[o.lib] && MAP[o.lib].cls === 'hoist');
    const ends = o => { const l = MAP[o.lib], L = l.cp && l.cp.length ? l.cp : []; return L.map(p => { const [x, y] = rot(p[0], p[1], o.r || 0); return [o.x + x, o.y + y]; }); };
    const E = new Map(T.map(o => [o.id, ends(o)])), grp = new Map(T.map(o => [o.id, o.id]));
    const find = i => { while (grp.get(i) !== i) i = grp.get(i); return i; };
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      const a = T[i], b = T[j]; if (flOf(a) !== flOf(b) || Math.abs(zOf(a) - zOf(b)) > .25) continue;
      if (E.get(a.id).some(p => E.get(b.id).some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .12))) grp.set(find(a.id), find(b.id));
    }
    const near = (o, tol) => { let best = null, bd = tol; T.forEach(t => { if (flOf(t) !== flOf(o)) return; const l = MAP[t.lib], [x, y] = rot(o.x - t.x, o.y - t.y, -(t.r || 0)), dx = Math.max(0, Math.abs(x) - (l.w || 0) / 2), dy = Math.max(0, Math.abs(y) - (l.h || 0) / 2), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = t; } }); return best; };
    const host = o => (o.on && E.has(o.on)) ? o.on : null;
    const G = new Map(); T.forEach(t => { const k = find(t.id); if (!G.has(k)) G.set(k, { trusses: [], hoists: [], loads: [], noKg: 0 }); G.get(k).trusses.push(t); });
    let looseHoists = 0; const loose = [];
    H.forEach(h => { const t = host(h) || (near(h, .15) || {}).id; if (t) G.get(find(t)).hoists.push(h); else looseHoists++; });
    objs.forEach(o => { const l = MAP[o.lib]; if (!l || l.tw || l.cls === 'hoist') return; const t = host(o); if (t) { const g = G.get(find(t)); g.loads.push(o); if (!(l.kg > 0)) g.noKg++; } else if (l.cls === 'fix' && near(o, .05)) loose.push(o); });
    const groups = [...G.values()].map(g => {
      const kgT = g.trusses.reduce((n, t) => n + (MAP[t.lib].kg || 0), 0), kgL = g.loads.reduce((n, o) => n + (MAP[o.lib].kg || 0), 0), pts = g.trusses.flatMap(t => E.get(t.id));
      const out = { trusses: g.trusses, hoists: g.hoists, kgTruss: kgT, kgLoad: kgL, total: kgT + kgL, noKg: g.noKg, noTrussKg: g.trusses.some(t => !(MAP[t.lib].kg > 0)), status: 'ok', points: [] };
      // Längste Ausdehnung als Achse; alles andere muss darauf liegen, sonst ist die Strecke nicht gerade
      let A = null, B = null, m = 0; pts.forEach((p, i) => pts.slice(i + 1).forEach(q => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > m) { m = d; A = p; B = q; } }));
      if (!g.hoists.length) { out.status = 'none'; return out; }
      if (!A || g.trusses.some(t => !(MAP[t.lib].cp && MAP[t.lib].cp.length === 2))) { out.status = 'shape'; return out; }
      const ux = (B[0] - A[0]) / m, uy = (B[1] - A[1]) / m, s = o => (o.x - A[0]) * ux + (o.y - A[1]) * uy, off = p => Math.abs((p[0] - A[0]) * -uy + (p[1] - A[1]) * ux);
      if (pts.some(p => off(p) > .15)) { out.status = 'shape'; return out; }
      const hs = g.hoists.map(h => ({ h, s: s(h), cap: MAP[h.lib].cap || 0, own: MAP[h.lib].kg || 0 })).sort((a, b) => a.s - b.s); out.length = m;
      if (hs.length > 2) { out.status = 'many'; return out; }
      const mass = [...g.trusses.map(t => [s(t), MAP[t.lib].kg || 0]), ...g.loads.map(o => [s(o), MAP[o.lib].kg || 0])], tot = mass.reduce((n, [, k]) => n + k, 0), cg = tot ? mass.reduce((n, [x, k]) => n + x * k, 0) / tot : m / 2;
      if (hs.length === 1) { hs[0].kg = tot; if (Math.abs(cg - hs[0].s) > .1) out.status = 'tilt'; }
      else { const span = hs[1].s - hs[0].s; if (span < .3) { out.status = 'many'; return out; } hs[1].kg = tot * (cg - hs[0].s) / span; hs[0].kg = tot - hs[1].kg; if (hs.some(x => x.kg < 0)) out.status = 'lift'; }
      out.points = hs.map(x => ({ id: x.h.id, name: MAP[x.h.lib].name, at: x.s, kg: x.kg, own: x.own, cap: x.cap, over: x.cap > 0 && x.kg > x.cap, tight: x.cap > 0 && x.kg > x.cap * .8 }));
      return out;
    });
    return { groups, looseHoists, loose: loose.length };
  }
  const api = { analyse }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PLLOAD = api;
})(typeof window !== 'undefined' ? window : globalThis);
