// Kabel in 3D: liegen auf dem Boden, über Kabelbrücken/Matten, steigen an Hoch/Runter-Stellen und hängen dazwischen durch.
// Die Wege kommen aus 2D (C.cables()), Auswahl und Änderungen laufen über denselben Plan.
(function () {
  'use strict';
  function clear(S) { if (S.cabG) { S.cabG.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.dispose) m.material.dispose(); }); if (S.cabG.parent) S.cabG.parent.remove(S.cabG); S.cabG = null; } }
  const inRect = (o, x, y, pad) => { const a = (o.r || 0) * Math.PI / 180, dx = x - o.x, dy = y - o.y; return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= o.w / 2 + pad && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= o.h / 2 + pad; };
  const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  // Durchhang: Freie Spanne zwischen zwei Auflagepunkten (z. B. von einer Traverse zur anderen) hat 1 % Überlänge und hängt als Parabel durch:
  // Pfeil f = sqrt(3 · Sehne · Überlänge / 8), höchstens 50 cm; nie unter den Boden. Fest berechnet, keine Zufallswerte.
  function sagRuns(dp, free, floorY) {
    const n = dp.length; if (n < 6 || !free) return false;
    const near = p => { let bi = 0, bd = 1e9; dp.forEach((q, i) => { const d = q.distanceTo(p); if (d < bd) { bd = d; bi = i; } }); return bi; };
    let ia = near(free.a), ib = near(free.b); if (ia > ib) [ia, ib] = [ib, ia];
    if (ib - ia < 4) return false;
    const ch = Math.hypot(dp[ib].x - dp[ia].x, dp[ib].z - dp[ia].z); if (ch < .5) return false;
    const f = Math.min(.5, Math.sqrt(3 * ch * ch * .01 / 8)), y0 = dp[ia].y, y1 = dp[ib].y;
    for (let k = ia + 1; k < ib; k++) { const q = dp[k], t = Math.max(0, Math.min(1, Math.hypot(q.x - dp[ia].x, q.z - dp[ia].z) / ch)); q.y = Math.max(floorY(q), y0 + (y1 - y0) * t - 4 * f * t * (1 - t)); }
    return true;
  }
  function build(S) {
    clear(S); const T = S.THREE, C = S.C; if (!T || !S.scene || !C || !C.cables || S.opt && S.opt.cables === false) return;
    const list = C.cables(); if (!list.length) return;
    // Eigene Cases: Die Hitbox folgt den hinterlegten Maßen (Länge × Breite × Höhe aus dem Inventar), auch wenn die Platzierung im Plan kleiner gezogen wurde
    const items = [...S.items.values()].map(it => { const l = it.l; if (!(l && l.isCase) || !it.o || !(+l.w > 0) || !(+l.h > 0)) return it; const o = Object.assign({}, it.o), q = Math.abs(((o.r || 0) % 180 + 180) % 180 - 90) < 1; return (o.w >= l.w - .005 && o.h >= l.h - .005) ? it : Object.assign({}, it, { o: Object.assign(o, { w: Math.max(+o.w || 0, +l.w), h: Math.max(+o.h || 0, +l.h) }) }); }), decks = items.filter(it => it.d.kind === 'area' && !it.d.hung && (it.l.layer === 'buehne' || it.o.lib === 'room' || it.l.layer === 'raeume' || it.d.z > .02 || (it.d.z || 0) + (it.d.h || 0) > .06)), covers = items.filter(it => it.l && (it.l.bridge || it.l.way));
    const level = (x, y, ds) => { let lv = 0; (ds || decks).forEach(it => { const o = it.o, ok = o.poly && o.poly.length > 2 ? inPoly(o.poly, x, y) : inRect(o, x, y, .03); if (ok) lv = Math.max(lv, (it.d.z || 0) + (it.d.h || 0)); }); return lv; };
    const cover = (x, y) => { for (const it of covers) if (inRect(it.o, x, y, .0)) return it.l.way ? .012 : (it.d.h || .05) < .03 ? -.005 : 0; return 0; }; // Matte: Kabel liegt darunter, Defender: darin, Kabelkanal: auf dem Boden der Wanne
    const G = new T.Group(); G.name = 'cables'; const placed = new Map();
    const sockUse = new Map(), sk = (n, f) => ({ n, at: f }); // Dosenpositionen im Objektsystem [x, z, Oberkante] passend zu den 3D-Modellen
    const top3 = (c, w, d, h, n) => { const cw = w * .88 * .86 / n; return (o, dd, i) => [-w * .88 * .43 + (i + .5) * cw, 0, dd.h]; };
    const SOCK = { mss3: sk(() => 3, (o, d, i) => top3(0, o.w, o.h, d.h, 3)(o, d, i)), mss4: sk(() => 4, (o, d, i) => top3(0, o.w, o.h, d.h, 4)(o, d, i)), mss6: sk(() => 6, (o, d, i) => top3(0, o.w, o.h, d.h, 6)(o, d, i)),
      hulk8s: sk(() => 8, (o, d, i) => [-o.w / 2 + .06 + (i + .5) * (o.w - .12) / 8, 0, d.h]), pdu: sk(o => Math.max(3, Math.round(o.w * 10)), (o, d, i) => { const n = Math.max(3, Math.round(o.w * 10)), ww = o.w * .85, c = ww * .86 / n; return [-ww * .43 + (i + .5) * c, 0, d.h]; }),
      mss10: sk(() => 10, (o, d, i) => [-o.w / 2 + .05 + (i + .5) * (o.w - .1) / 10, -o.h / 2 - .02, d.h / 2]) };
    list.forEach(cb => {
      const P = window.PL && PL.cab && PL.cab.round ? PL.cab.round(cb.pts, .12, 6) : cb.pts; if (!P || P.length < 2) return;
      // Strecke und Abtastpunkte
      const seg = []; let tot = 0; for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(L); tot += L; }
      if (tot < .01) return;
      const step = Math.max(.08, Math.min(.18, tot / 60)), n = Math.max(2, Math.ceil(tot / step)), S0 = [];
      const at = d => { let k = 0, acc = 0; while (k < seg.length - 1 && acc + seg[k] < d) { acc += seg[k]; k++; } const t = seg[k] ? Math.max(0, Math.min(1, (d - acc) / seg[k])) : 0; return [P[k][0] + (P[k + 1][0] - P[k][0]) * t, P[k][1] + (P[k + 1][1] - P[k][1]) * t]; };
      for (let i = 0; i <= n; i++) S0.push({ d: tot * i / n, p: at(tot * i / n) });
      // Hoch/Runter-Stellen: Position entlang des Kabels, danach Höhenverlauf mit sanftem Übergang
      const along = p => { let best = 0, bd = 1e9; S0.forEach(s => { const q = Math.hypot(s.p[0] - p.x, s.p[1] - p.y); if (q < bd) { bd = q; best = s.d; } }); return best; };
      const vs = (cb.vs || []).map(v => ({ d: along(v), m: +v.m || 0 })).sort((a, b) => a.d - b.d);
      S0.forEach(s => { let e = 0; vs.forEach(v => { const t = Math.max(0, Math.min(1, (s.d - v.d) / .5 + .5)); e += v.m * (t * t * (3 - 2 * t)); }); s.e = Math.max(0, Math.min(9, e)); });
      // Durchhang zwischen zwei Anhebungen
      for (let i = 0; i < S0.length;) { if (S0[i].e < .4) { i++; continue; } let j = i; while (j < S0.length && S0[j].e >= .4) j++; const len = S0[j - 1].d - S0[i].d; if (len > 1.2) { const sag = Math.min(.5, len * .03); for (let k = i; k < j; k++) { const u = (S0[k].d - S0[i].d) / len; S0[k].e -= 4 * sag * u * (1 - u); } } i = j; }
      // Podeste: Nur wenn Start oder Ziel auf der Fläche stehen, läuft das Kabel hinauf; sonst geht es unter dem Podest durch.
      const ends = [cb.a, cb.b].map((id, k) => { const it = id && S.items.get(id); return it ? [it.o.x, it.o.y] : (k ? P[P.length - 1] : P[0]); });
      const inD = (it, q) => it.o.poly && it.o.poly.length > 2 ? inPoly(it.o.poly, q[0], q[1]) : inRect(it.o, q[0], q[1], 0);
      const rel = decks.filter(it => (it.d.z || 0) + (it.d.h || 0) < .06 || ends.some(q => inD(it, q)) || it.o.lib === 'room' || (it.l && it.l.layer === 'raeume') || ((it.d.z || 0) < .3 && !(it.l && it.l.layer === 'buehne'))); // Bühnen und Podeste: Nur wenn Start oder Ziel des Kabels darauf stehen, läuft es hinauf; sonst verläuft es darunter. Räume und Gelände sind der Boden und bleiben fest.
      // Physik: niedrige feste Dinge am Boden (Cases, Boxen, Geräte) liegen im Weg; das Kabel legt sich darüber (Rampe davor, wie bei Podesten). Tische, Stative, Hängendes und die eigenen Endgeräte zählen nicht.
      const ownIds = new Set([cb.a, cb.b]), solids = items.filter(it => !ownIds.has(it.o.id) && /^(box|dev|spk|xm)$/.test(it.d.kind) && !it.d.hung && !it.d.flat && !it.o.on && (it.d.z || 0) < (it.l && it.l.isCase ? .3 : .05) && it.d.h > .06 && it.d.h <= 1 && !(it.l && (it.l.bridge || it.l.way || (it.l.area && !it.l.isCase) || it.l.tw)) && !ends.some(q => inD(it, q)));
      const tabs = items.filter(it => !ownIds.has(it.o.id) && it.d.kind === 'furn' && !/^(chair|sofa|officeChair|barStool)$/.test(it.o.lib) && !it.d.hung && !it.o.on && (it.d.z || 0) < .05 && it.d.h >= .2 && it.d.h <= 1.2 && !ends.some(q => inD(it, q))); // Tische/Möbel: Kabel liegt darauf statt hindurchzulaufen, fällt an der Kante herunter
      // Notebooks, Geräte und Gegenstände auf Tischen: Das Kabel läuft darum herum (3D-Weg weicht der Standfläche aus), nie darüber oder hindurch
      const onTab = items.filter(it => !ownIds.has(it.o.id) && it.on3 && (it.d.z || 0) > .05 && !it.d.hung && !it.d.flat && (it.d.h || 0) > .005 && !(it.l && (it.l.bridge || it.l.way || (it.l.area && !it.l.isCase))) && it.o.w * it.o.h < 2 && !ends.some(q => inD(it, q)));
      // Globale Hitbox-Regel: Feste, hohe Dinge am Boden (Kühlschrank, Schrank, hohe Cases, Racks …) kann kein Kabel überqueren. Der Weg wird um die Standfläche geführt, nie hindurch.
      const isTbl = it => /^(table|tableR|tableS|beerset|bar)/.test(it.o.lib) || (it.l && (it.l.tw || it.l.bridge || it.l.way || (it.l.area && !it.l.isCase))) || it.d.kind === 'area' || it.d.kind === 'wall' || it.d.kind === 'open' || it.d.kind === 'truss' || it.d.kind === 'tower';
      const hardS = items.filter(it => !ownIds.has(it.o.id) && !isTbl(it) && !it.d.hung && !it.d.flat && !it.o.on && !it.on3 && (it.d.z || 0) < .3 && (it.d.h || 0) > (it.d.kind === 'furn' ? .45 : .6) && !/^(chair|sofa|officeChair|barStool|person|spkStand|lstand|pole|micStand|micStandB)/i.test(it.o.lib) && it.o.w * it.o.h >= .04 && it.o.w * it.o.h < (it.l && it.l.isCase ? 60 : 25) && !ends.some(q => inD(it, q)));
      const detour = onTab.concat(hardS.filter(it => !onTab.includes(it)));
      if (detour.length) { const M = .06; for (const it of detour) { const o = it.o, ar = (o.r || 0) * Math.PI / 180, c = Math.cos(ar), sn = Math.sin(ar), hw = o.w / 2 + M, hh = o.h / 2 + M;
        const loc = q => { const dx = q[0] - o.x, dy = q[1] - o.y; return [dx * c + dy * sn, -dx * sn + dy * c]; }, inside = q => { const l = loc(q); return Math.abs(l[0]) < hw && Math.abs(l[1]) < hh; };
        for (let i = 1; i < S0.length - 1;) { if (!inside(S0[i].p)) { i++; continue; } let j = i; while (j < S0.length - 1 && inside(S0[j].p)) j++;
          // Ein Umweg für die ganze Strecke durch die Standfläche: die Seite wählen, die insgesamt am wenigsten verschiebt
          const run = S0.slice(i, j).map(s2 => loc(s2.p)), cand = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([ax, sg]) => ({ ax, sg, cost: run.reduce((t, l) => t + Math.abs((ax ? hh : hw) * sg - l[ax ? 1 : 0]), 0) })).sort((p1, p2) => p1.cost - p2.cost)[0];
          for (let k = i; k < j; k++) { const l = loc(S0[k].p); if (cand.ax) l[1] = cand.sg * hh; else l[0] = cand.sg * hw; S0[k].p[0] = o.x + l[0] * c - l[1] * sn; S0[k].p[1] = o.y + l[0] * sn + l[1] * c; } i = j; } } }
      // Wände: Das geglättete Kabel schneidet an Wandenden und Türpfosten nie in die Wand. Punkte in der Wand (bzw. im Sicherheitsabstand) rücken auf die Seite heraus, von der das Kabel kommt. Türen und Öffnungen bleiben frei, echte Durchquerungen ohne Öffnung bleiben unangetastet.
      { const walls = items.filter(it => it.d.kind === 'wall' && !it.d.hung), opens = items.filter(it => it.d.kind === 'open'); if (walls.length) { const M = .07, loc = (o, q) => { const a = (o.r || 0) * Math.PI / 180, dx = q[0] - o.x, dy = q[1] - o.y; return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)]; };
        const inOpen = q => opens.some(O => { const l = loc(O.o, q); return Math.abs(l[0]) <= O.o.w / 2 + .03 && Math.abs(l[1]) <= Math.max(O.o.h || .2, .3) / 2 + .05; });
        for (const W of walls) { const o = W.o, hw = o.w / 2 + M, hh = (o.h || .2) / 2 + M, ar = (o.r || 0) * Math.PI / 180, c = Math.cos(ar), sn = Math.sin(ar), inside = q => { const l = loc(o, q); return Math.abs(l[0]) < hw && Math.abs(l[1]) < hh; };
          for (let i = 1; i < S0.length - 1;) { if (!inside(S0[i].p) || inOpen(S0[i].p)) { i++; continue; } let j = i; while (j < S0.length - 1 && inside(S0[j].p) && !inOpen(S0[j].p)) j++;
            const l0 = loc(o, S0[i - 1].p), l1 = loc(o, S0[j].p), sA = l0[1] >= 0 ? 1 : -1, sB = l1[1] >= 0 ? 1 : -1;
            if (sA === sB || Math.abs(l0[0]) > hw || Math.abs(l1[0]) > hw) { for (let k = i; k < j; k++) { const l = loc(o, S0[k].p); let nx = l[0], ny = l[1]; const px = hw - Math.abs(l[0]), py = hh - Math.abs(l[1]); if (Math.abs(l0[0]) > hw && px < py + .5) nx = (l[0] < 0 ? -1 : 1) * hw; else ny = sA * hh; S0[k].p[0] = o.x + nx * c - ny * sn; S0[k].p[1] = o.y + nx * sn + ny * c; } }
            i = j; } } } }
      // Kurze Ausreißer nach unten zwischen zwei gleich hohen Abschnitten (Gerät am Rand des Podests, Fuge zwischen Podesten) bleiben oben: Das Kabel taucht dort nicht auf den Boden ab
      const fillGaps = r => { for (let i = 1; i < r.length; i++) { if (r[i] < r[i - 1] - .05 && r[i - 1] > .05) { const H = r[i - 1]; let m = -1; for (let k = i + 1; k < r.length && S0[k].d - S0[i].d < .7; k++) if (r[k] >= H - .001) { m = k; break; } if (m > 0) for (let k = i; k < m; k++) r[k] = H; } } return r; };
      const relAll = rel.concat(solids, tabs), raw = fillGaps(S0.map(s => level(s.p[0], s.p[1], relAll))), lvl = raw.map((v, i) => { let m = v; for (let j = 0; j < raw.length; j++) if (raw[j] > m) m = Math.max(m, raw[j] - Math.abs(S0[i].d - S0[j].d) * 1000); return m; }); // Rampe vor der Kante
      // Untergrund der Endgeräte (Tisch, Pult, Bar …): Solange der Weg über dieser Platte verläuft, liegt das Kabel oben drauf; an der Kante fällt es herunter.
      // Stehen beide Enden auf derselben Platte, bleibt das Kabel komplett oben (kein Umweg über den Boden). Dieselbe Regel nutzt die Längenberechnung in 2D.
      const supOf = it => it && it.on3 && (it.d.z || 0) > .05 ? items.find(h => h !== it && h.d.kind === 'furn' && !/^(chair|sofa|officeChair|barStool)$/.test(h.o.lib) && inRect(h.o, it.o.x, it.o.y, 0) && Math.abs((h.d.z || 0) + (h.d.h || 0) - it.d.z) < .06) : null;
      const sups = [supOf(cb.a && S.items.get(cb.a)), supOf(cb.b && S.items.get(cb.b))].filter(Boolean);
      if (sups.length) { const rawT = S0.map(s => { let v = 0; sups.forEach(h => { if (inRect(h.o, s.p[0], s.p[1], .02)) v = Math.max(v, (h.d.z || 0) + h.d.h); }); return v; });
        S0.forEach((s, i) => { let m = rawT[i]; for (let j = 0; j < rawT.length; j++) if (rawT[j] > m) m = Math.max(m, rawT[j] - Math.abs(s.d - S0[j].d) * 8); if (m > lvl[i]) lvl[i] = m; }); }
      const pts = S0.map((s, i) => new T.Vector3(s.p[0], lvl[i] + .016 + cover(s.p[0], s.p[1]) + s.e, s.p[1]));
      // Stufen: Der Höhenwechsel an Podest-/Boden-/Case-Kanten ist exakt senkrecht an der Außenseite (nie schräg und nie im Körper)
      for (let i = pts.length - 2; i >= 0; i--) { const a = pts[i], b = pts[i + 1]; if (Math.abs(a.y - b.y) < .12) continue; const hi = a.y > b.y ? a : b, lo = a.y > b.y ? b : a, lh = level(hi.x, hi.z, relAll), ll = level(lo.x, lo.z, relAll); if (lh - ll < .1) continue;
        let p0 = [hi.x, hi.z], p1 = [lo.x, lo.z]; for (let k = 0; k < 12; k++) { const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; if (level(m[0], m[1], relAll) >= lh - .02) p0 = m; else p1 = m; }
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1], dl = Math.hypot(dx, dz) || 1, ex = p0[0] + dx / dl * .016, ez = p0[1] + dz / dl * .016, A = new T.Vector3(ex, hi.y, ez), B = new T.Vector3(ex, lo.y, ez);
        pts.splice(i + 1, 0, ...(a === hi ? [A, B] : [B, A])); }
      // Anschluss: Das Kabel kommt am Geräterand (Anschlussseite aus 2D) an und steigt dort senkrecht bis zur Steckerhöhe (Mitte des Geräts, höchstens 30 cm über Unterkante)
      const endUp = (id, first) => {
        let it = id && S.items.get(id);
        // Boxen aus der Beschallung (ac:…): Das Kabel steigt bis zur Box, auch wenn sie auf einem Ständer oder Stapel steht
        if (!it && /^ac:/.test(String(id)) && S.ac && S.ac.spk && window.AC) { try { const sp = S.ac.spk.find(q => 'ac:' + q.id === id), m = sp && AC.byId(sp.m); if (m) { const spl = S.ac.spk, sPos = AC.stackPos(sp, spl), bh = Math.max(.15, (parseFloat(m.dim.split('×')[1]) || 500) / 1000), gOf = (u, um, uh) => (u.gs !== false && (u.z != null ? u.z : um.z) - uh / 2 <= 2.6 ? (AC.ground(u.x, u.y) || 0) : 0), g0 = gOf(sp, m, bh), par = sp.on && spl.find(u => u.id === sp.on && !u.on), floor = !par && (m.t === 'mon' || m.t === 'sub' || (sPos[2] || 0) - g0 - bh / 2 < .45); let rt = sp; for (let g = 0; rt.on && g < 12; g++) { const nx = spl.find(u => u.id === rt.on); if (!nx) break; rt = nx; } const pz = floor ? bh / 2 + Math.max(0, +sp.base || 0) + g0 : (sPos[2] || 0), q = first ? pts[0] : pts[pts.length - 1]; /* wie im 3D-Modell: Boden-Boxen (Monitor, Sub, tiefe Tops ohne Ständer) stehen unten, egal was als Höhe Mitte steht */
          // Steht die Box auf dem Boden (Monitor, Wedge, Top ohne Stativ), läuft das Kabel unten in die Box hinein. Nur bei Stativ, Stange oder Stapel steigt es bis zur Box.
          if (floor || (pz - bh / 2 < .08 && !sp.on)) { const ux = sPos[0] - q.x, uz = sPos[1] - q.z, ln = Math.hypot(ux, uz) || 1, k = Math.min(.09, ln * .9), top = new T.Vector3(q.x + ux / ln * k, Math.max(pz - bh / 2 + Math.min(.1, bh / 3), q.y), q.z + uz / ln * k), mid = new T.Vector3(q.x, q.y + .03, q.z); if (first) pts.unshift(top, mid); else pts.push(mid, top); }
          else { const dz = pz; if (dz - q.y >= .08) { const top = new T.Vector3(q.x, dz, q.z), mid = new T.Vector3(q.x, q.y + .03, q.z); if (first) pts.unshift(top, mid); else pts.push(mid, top); } } } } catch (er) { } return; }
        if (!it) return;
        // TV auf Rollwagen: Das Bild sitzt ca. 1 m über dem Boden am Mast. Das Kabel steigt am Mast hinter dem Gerät bis zum Anschluss.
        if (it.o.lib === 'tvS') { const o = it.o, a = (o.r || 0) * Math.PI / 180, W = (lx, lz) => [o.x + lx * Math.cos(a) - lz * Math.sin(a), o.y + lx * Math.sin(a) + lz * Math.cos(a)], q = first ? pts[0] : pts[pts.length - 1], [mx, mz] = W(0, -.1), up = new T.Vector3(mx, (it.d.z || 0) + 1.08, mz), low = new T.Vector3(mx, (it.d.z || 0) + .07, mz), mid = new T.Vector3(q.x, q.y + .03, q.z); if (first) pts.unshift(up, low, mid); else pts.push(mid, low, up); return; }
        // Boxen auf Ständer / Stange / Sub: Das Kabel läuft bis in die oberste Box des Stapels, nicht nur bis zum Fuß
        if (/^(spkStand|pole|sub)/i.test(it.o.lib)) { let top = null; items.forEach(q => { if (q === it || q.o.on || Math.hypot(q.o.x - it.o.x, q.o.y - it.o.y) > .2 || (q.d.z || 0) < (it.d.z || 0) - .01 || !(/^(top|sat|pa|side|column|spk_|sub)/i.test(q.o.lib) || q.d.kind === 'spk')) return; if (!top || (q.d.z || 0) > (top.d.z || 0)) top = q; }); if (top) it = top; }
        const q = first ? pts[0] : pts[pts.length - 1], inw = it.d.kind === 'spk' && !it.d.hung && !it.o.on && (it.d.z || 0) < .08, dz = (it.d.z || 0) + (it.d.hung || it.o.on ? .03 : inw ? Math.min(.1, (it.d.h || .3) / 3) : Math.min(.3, (it.d.h || .3) / 2)); if (!inw && dz - q.y < .08) return;
        // Boxen/Monitore: Das Kabel läuft an der Gehäusekante in die Box hinein (niedrige Buchse), es steigt nicht außen an der Wand hoch
        let tx = q.x, tz = q.z; if (inw) { const ux = it.o.x - q.x, uz = it.o.y - q.z, ln = Math.hypot(ux, uz) || 1, k = Math.min(.09, ln * .9); tx += ux / ln * k; tz += uz / ln * k; }
        const top = new T.Vector3(tx, Math.max(dz, q.y), tz), mid = new T.Vector3(q.x, q.y + .03, q.z); if (first) pts.unshift(top, mid); else pts.push(mid, top);
      };
      // Traversen und Pipes: Hängende Geräte werden in der Traverse (untere Gurtlinie) bzw. auf der Pipe verkabelt, das Kabel läuft an der Achse entlang und am Traversenende wieder zum Boden
      const hosts = items.filter(it => it.d.kind === 'truss' || it.o.lib === 'pipe'), RAD = Math.PI / 180;
      const hostOf = it => { if (!it) return null; if (it.o.on) { const h = S.items.get(it.o.on); if (h && (h.d.kind === 'truss' || h.o.lib === 'pipe')) return h; } if (!it.d.hung) return null; let best = null, bd = 1e9;
        hosts.forEach(h => { const a = (h.o.r || 0) * RAD, dx = it.o.x - h.o.x, dy = it.o.y - h.o.y, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(lx) <= h.w / 2 + .3 && Math.abs(ly) <= (h.dp || .3) / 2 + .6 && Math.abs(ly) < bd) { bd = Math.abs(ly); best = h; } }); return best; };
      const axis = h => { const a = (h.o.r || 0) * RAD; return { c: Math.cos(a), s: Math.sin(a), hw: Math.max(.2, h.w / 2 - .08), z: h.d.kind === 'truss' ? (h.d.z || 0) - (h.d.h || .3) / 2 + .04 : (h.d.z || 0) - .014 }; /* Pipe: Kabel hängt sichtbar unter dem Rohr (Ø 48 mm), nicht im Rohr */ };
      const tOf = (h, A, x, y) => (x - h.o.x) * A.c + (y - h.o.y) * A.s;
      const onAxis = (h, A, t, y) => new T.Vector3(h.o.x + A.c * t, y, h.o.y + A.s * t);
      const alongPts = (h, A, t0, t1, z) => { const n = Math.max(1, Math.ceil(Math.abs(t1 - t0) / .4)), out = []; for (let i = 0; i <= n; i++) out.push(onAxis(h, A, t0 + (t1 - t0) * i / n, z === undefined ? A.z : z)); return out; };
      const itA = cb.a && S.items.get(cb.a), itB = cb.b && S.items.get(cb.b), hA = hostOf(itA), hB = hostOf(itB);
      let truss = false, freeSpan = null;
      try {
        const top = it => (it.d.z || 0) + (it.d.h || .3);
        // Verkabelung an Traversen/Pipes: Das Kabel läuft vom Gerät seitlich nach außen, über die Oberseite der Traverse/Pipe und auf der anderen Seite wieder hinunter – nie durch das Rohr oder die Traverse.
        // Hängt nur ein Ende (das andere steht am Boden), fällt das Kabel direkt vom Gerät zum Boden (siehe endUp).
        const bothAir = itA && itB && (itA.d.hung || hA) && (itB.d.hung || hB);
        if (bothAir && (hA || hB)) {
          const overTop = (it, h, tOther) => { // Wegpunkte vom Gerät bis oben auf die Host-Achse
            const dev = new T.Vector3(it.o.x, top(it), it.o.y); if (!h) return [dev];
            const A = axis(h), t = Math.max(-A.hw, Math.min(A.hw, tOf(h, A, it.o.x, it.o.y))), ly = -(it.o.x - h.o.x) * A.s + (it.o.y - h.o.y) * A.c, sg = ly >= 0 ? 1 : -1;
            const off = Math.max(.05, (h.dp || .3) / 2) + .05, zc = h.d.z || 0, zt = h.d.kind === 'truss' ? zc + (h.d.h || .3) / 2 + (cb.r || .011) + .006 : zc + .024 + (cb.r || .011) + .006;
            const out = onAxis(h, A, t, Math.max(dev.y, zc - .02)); out.x += -A.s * off * sg; out.z += A.c * off * sg;
            const topP = onAxis(h, A, t, zt); return [dev, new T.Vector3(out.x, dev.y + .02, out.z), new T.Vector3(out.x, zc + (h.d.kind === 'truss' ? (h.d.h || .3) / 2 : .03), out.z), topP];
          };
          const a = overTop(itA, hA), b = overTop(itB, hB);
          let mid = [];
          if (hA && hA === hB) { const A = axis(hA), pa = a[a.length - 1], pb = b[b.length - 1], tA = tOf(hA, A, pa.x, pa.z), tB = tOf(hA, A, pb.x, pb.z); mid = alongPts(hA, A, tA, tB, pa.y).slice(1, -1); }
          else { const pa = a[a.length - 1], pb = b[b.length - 1], n = Math.max(1, Math.ceil(pa.distanceTo(pb) / .5)); for (let k = 1; k < n; k++) mid.push(pa.clone().lerp(pb, k / n)); if (hA && hB) freeSpan = { a: pa.clone(), b: pb.clone() }; }
          pts.splice(0, pts.length, ...a, ...mid, ...b.slice().reverse()); truss = true;
        }
      } catch (er) { truss = false; }
      // Steckleisten: Das Kabel endet in einer bestimmten Dose (nächste freie, in Reihenfolge der Kabel) mit sichtbarem Stecker
      const sockEnd = (id, first) => {
        const it = id && S.items.get(id), sp = it && SOCK[it.o.lib]; if (!sp) return false;
        const n = sp.n(it.o), k = sockUse.get(id) || 0; sockUse.set(id, k + 1);
        const [lx, lz, up] = sp.at(it.o, it.d, k % n), a = (it.o.r || 0) * Math.PI / 180, x = it.o.x + lx * Math.cos(a) - lz * Math.sin(a), z = it.o.y + lx * Math.sin(a) + lz * Math.cos(a), y = (it.d.z || 0) + up + .042;
        const q = first ? pts[0] : pts[pts.length - 1]; q.set(x, y, z);
        const nb = first ? pts[1] : pts[pts.length - 2]; if (nb) { const m = new T.Vector3(x, y + .05, z); if (first) pts.splice(1, 0, m); else pts.splice(pts.length - 1, 0, m); }
        const pm = new T.Mesh(new T.BoxGeometry(.034, .04, .05), new T.MeshStandardMaterial({ color: new T.Color('#1b1d22'), roughness: .6 })); pm.position.set(x, y - .02, z); pm.rotation.y = -a; G.add(pm); return true;
      };
      // Bildschirme: Das Kabel endet im passenden Anschluss auf der Rückseite (Strom, HDMI, DisplayPort) und geht erst gerade nach hinten
      const monEnd = (id, first) => {
        const it = id && S.items.get(id), PM = window.PL3DM && window.PL3DM._monPorts; if (!it || !PM || !/^(monitor(24|27|32|42)|tv55Roll|monitor42Cart)$/.test(it.o.lib)) return false;
        const want = cb.type === 'strom' ? 'pow' : cb.sub === 'dp' ? 'dp' : cb.type === 'video' ? 'hdmi' : null; if (!want) return false;
        const L = PM(it.o).filter(p => p.k === want); if (!L.length) return false; const key = id + want, k = sockUse.get(key) || 0; sockUse.set(key, k + 1); const p = L[Math.min(k, L.length - 1)];
        const a = (it.o.r || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), x = it.o.x + p.x * ca - p.z * sa, z = it.o.y + p.x * sa + p.z * ca, y = (it.d.z || 0) + p.y, bx = sa, bz = -ca;
        const q = first ? pts[0] : pts[pts.length - 1]; q.set(x + bx * .04, y, z + bz * .04);
        const m1 = new T.Vector3(x + bx * .13, y - .02, z + bz * .13); if (first) pts.splice(1, 0, m1); else pts.splice(pts.length - 1, 0, m1);
        const pm = new T.Mesh(new T.BoxGeometry(want === 'pow' ? .03 : .022, want === 'pow' ? .02 : .011, .05), new T.MeshStandardMaterial({ color: new T.Color('#1b1d22'), roughness: .6 })); pm.position.set(x + bx * .012, y, z + bz * .012); pm.rotation.y = Math.PI - a; G.add(pm); return true;
      };
      // Zuleitung einer Leiste: Das Kabel kommt fest aus dem Leistenende (schwarz) und steckt in einer Wanddose, einem Bodentank oder einer Dose einer anderen Leiste
      const BLK = () => new T.MeshStandardMaterial({ color: new T.Color('#16181c'), roughness: .6 }), loc2w = (o, lx, lz) => { const a = (o.r || 0) * Math.PI / 180; return [o.x + lx * Math.cos(a) - lz * Math.sin(a), o.y + lx * Math.sin(a) + lz * Math.cos(a)]; };
      const holdEnd = (id, first) => {
        const it = id && S.items.get(id); if (!it) return false; const o = it.o, nb = first ? pts[1] : pts[pts.length - 2], a = (o.r || 0) * Math.PI / 180;
        const lxo = nb ? (nb.x - o.x) * Math.cos(a) + (nb.z - o.y) * Math.sin(a) : 1, sg = lxo >= 0 ? 1 : -1, y = (it.d.z || 0) + Math.max(.02, (it.d.h || .045) / 2), [x, z] = loc2w(o, sg * (o.w / 2), 0), dx = sg * Math.cos(a), dz = sg * Math.sin(a);
        const q = first ? pts[0] : pts[pts.length - 1]; q.set(x + dx * .01, y, z + dz * .01); const m = new T.Vector3(x + dx * .12, y, z + dz * .12); if (first) pts.splice(1, 0, m); else pts.splice(pts.length - 1, 0, m);
        const gm = new T.Mesh(new T.BoxGeometry(.03, .026, .026), BLK()); gm.position.set(x, y, z); gm.rotation.y = -a; G.add(gm); return true; };
      const doseEnd = (id, first) => {
        const it = id && S.items.get(id), l = it && window.PL && PL.MAP[it.o.lib]; if (!l || !l.port || !PL.ports) return false;
        const o = it.o, kinds = PL.ports.kindsOf(o), n = Math.max(1, kinds.length), k = sockUse.get(id) || 0; sockUse.set(id, k + 1); const i = k % n, kd = kinds[i] || 'schuko', big = /cee|plock/.test(kd), a = (o.r || 0) * Math.PI / 180;
        const q = first ? pts[0] : pts[pts.length - 1], nb = first ? pts[1] : pts[pts.length - 2];
        const pm = new T.Mesh(new T.BoxGeometry(big ? .07 : .05, big ? .07 : .05, big ? .08 : .055), BLK());
        if (l.port.tank) { const xs = [[-o.w / 4, -o.h / 4], [o.w / 4, -o.h / 4], [-o.w / 4, o.h / 4], [o.w / 4, o.h / 4]][i % 4], [x, z] = loc2w(o, xs[0], xs[1]), y0 = (it.d.z || 0) + .0125; q.set(x, y0 + .09, z); const m = new T.Vector3(x, y0 + .13, z); if (first) pts.splice(1, 0, m); else pts.splice(pts.length - 1, 0, m); pm.position.set(x, y0 + .03, z); pm.rotation.y = -a; G.add(pm); return true; }
        const lx = n === 1 ? 0 : (i === 0 ? -o.w / 4 : o.w / 4), z0 = o.h / 2 - .008, y = (it.d.z != null ? it.d.z : .3) + (it.d.h || .14) / 2, [x, z] = loc2w(o, lx, z0 - .06), bx = Math.sin(a), bz = -Math.cos(a);
        q.set(x, y, z); const m = new T.Vector3(x + bx * .1, y - .02, z + bz * .1); if (first) pts.splice(1, 0, m); else pts.splice(pts.length - 1, 0, m);
        { const [px, pz] = loc2w(o, lx, z0 - .03); pm.position.set(px, y, pz); } pm.rotation.y = -a; G.add(pm); return true; };
      const plugEnd = (id, first) => sockEnd(id, first) || doseEnd(id, first);
      // Mikrofonstativ: Das Kabel läuft am Fuß zur Stativmitte und eng am Rohr hoch bis zum Mikrofon
      const stEnd = (id, first) => {
        const it = id && S.items.get(id); if (!it || !/^(mic|micHand|micStandB)$/.test(it.o.lib)) return false;
        const q = first ? pts[0] : pts[pts.length - 1], nb = first ? pts[1] : pts[pts.length - 2]; if (!nb) return false;
        let dx = nb.x - it.o.x, dz = nb.z - it.o.y; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const bx = it.o.x + dx * .024, bz = it.o.y + dz * .024, H = it.o.lib === 'mic' ? 1.12 : Math.max(.5, (it.d.h || 1.6) - .22), y0 = (it.d.z || 0) + .014;
        q.set(bx, y0, bz); const up = new T.Vector3(bx, y0 + H - .06, bz), tip = new T.Vector3(it.o.x + dx * .012, y0 + H, it.o.y + dz * .012); if (first) pts.unshift(tip, up); else pts.push(up, tip); return true;
      };
      let sA = false, sB = false; if (!truss) { if (cb.feed) { const ha = cb.feed === 'a'; sA = ha ? holdEnd(cb.a, true) : plugEnd(cb.a, true); sB = ha ? plugEnd(cb.b, false) : holdEnd(cb.b, false); } else { sA = sockEnd(cb.a, true) || monEnd(cb.a, true) || stEnd(cb.a, true); sB = sockEnd(cb.b, false) || monEnd(cb.b, false) || stEnd(cb.b, false); } }
      if (!truss) { if (!sA) endUp(cb.a, true); if (!sB) endUp(cb.b, false); } /* sonst schon in der Luft */
      pts.forEach(p => { p.y = Math.max(p.y, (cb.r || .011) + .002); }); // nie unter den Boden
      let curve = new T.CatmullRomCurve3(pts, false, 'centripetal'); const r = (cb.r || .011);
      // Kabel liegen nie ineinander: Wo ein Kabel ein bereits verlegtes kreuzt oder darauf liegt, hebt es sich sanft darüber (Rampe), danach wieder zurück
      { const dn = Math.min(500, Math.max(8, Math.ceil(curve.getLength() / .05))), dp = curve.getSpacedPoints(dn), CL = .06, lift = new Array(dp.length).fill(0); let any = false;
        dp.forEach((q, i) => { const cx = Math.floor(q.x / CL), cz = Math.floor(q.z / CL); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const L = placed.get((cx + a) + ',' + (cz + b)); if (!L) continue; for (const o of L) { const rs = r + o.r, dh = Math.hypot(q.x - o.x, q.z - o.z); if (dh < rs * 1.9 && Math.abs(o.y - (q.y + lift[i])) < rs * 1.9) { const need = o.y + Math.sqrt(Math.max(0, (rs * 2.05) ** 2 - dh * dh)) - q.y; if (need > lift[i]) { lift[i] = need; any = true; } } } } });
        if (any) { const sm = lift.slice(); for (let i = 0; i < lift.length; i++) for (let j = Math.max(0, i - 25); j < Math.min(lift.length, i + 26); j++) { const v = lift[j] - Math.abs(i - j) * .05 * .9; if (v > sm[i]) sm[i] = v; } dp.forEach((q, i) => { q.y += Math.min(.16, sm[i]); }); curve = new T.CatmullRomCurve3(dp, false, 'centripetal'); }
        // Statisches Durchhängen: freie Strecken (weit über dem Boden) zwischen Auflagepunkten (Enden, Boden, Hoch/Runter-Stellen) hängen mit etwas Überlänge durch
        if (freeSpan && !(S.opt && S.opt.sag === false) && sagRuns(dp, freeSpan, q => level(q.x, q.z) + cover(q.x, q.z) + r + .002)) curve = new T.CatmullRomCurve3(dp, false, 'centripetal');
        dp.forEach(q => { const k = Math.floor(q.x / CL) + ',' + Math.floor(q.z / CL); (placed.get(k) || placed.set(k, []).get(k)).push({ x: q.x, y: q.y, z: q.z, r }); });
        var tubN = Math.min(900, dp.length * 2); }
      const mesh = new T.Mesh(new T.TubeGeometry(curve, tubN, r, 8, false), new T.MeshStandardMaterial({ color: new T.Color(cb.col || '#e5352b'), roughness: .55, metalness: .05 }));
      mesh.renderOrder = 2; mesh.userData.cable = cb.id; mesh.castShadow = false; G.add(mesh);
      // Unsichtbare, dickere Hülle als Klickfläche (Kabel sind nur ~2 cm dick und kaum zu treffen)
      const hit = new T.Mesh(new T.TubeGeometry(curve, Math.min(300, tubN), Math.max(r, .03), 5, false), new T.MeshBasicMaterial({ visible: false })); hit.userData.cable = cb.id; hit.userData.hitOnly = true; G.add(hit);
    });
    S.cabG = G; S.scene.add(G); S.need = 2; S.cabSelKey = null;
  }
  // Gewählte Kabel leuchten auf (Auswahl kommt wie in 2D aus S.C.sel)
  function paintSel(S) { if (!S.cabG) return; S.cabG.children.forEach(m => { const on = S.C.sel.has(m.userData.cable); if (m.material && m.material.emissive) { m.material.emissive.setHex(on ? 0x38bdf8 : 0); m.material.emissiveIntensity = on ? .9 : 0; } m.scale.set(1, 1, 1); }); S.need = Math.max(S.need || 0, 2); }
  PL3D.cabBuild = S => { build(S); paintSel(S); };
  PL3D.use({ build, after(S) { if (S.cabSelKey !== [...S.C.sel].join('|')) { S.cabSelKey = [...S.C.sel].join('|'); paintSel(S); } }, open(S) { build(S); paintSel(S); }, sel(S) { paintSel(S); }, close(S) { clear(S); } });
})();
