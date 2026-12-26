// ═══════════════════════════════════════════════════════════════════════════════
// Ladeplan (seit 3.411.25), Teil von „Laden“: rechnet aus Außenmaßen einen Vorschlag, wo was im Fahrzeug steht.
// Feste Regeln: nichts wird gekippt, nichts schwebt, Schweres nie auf Leichtes, auf Empfindliches nichts. Jedes Teil muss sich von der Tür aus
// noch einschieben lassen, wenn es an der Reihe ist. Darum ist die Nummerierung zugleich eine Ladereihenfolge, die wirklich geht.
// Maße in cm. x läuft von der Stirnwand zur Tür, z nach oben. y = 0 ist die RECHTE Wand, wenn man von der Tür nach vorne schaut
// (gleich der Fahrtrichtung), y wächst nach links. So passen Draufsicht, Schrägbild und Anweisung zusammen.
// ═══════════════════════════════════════════════════════════════════════════════
const E = 0.01, cm = (v, max = 2000) => { if (v === '' || v == null) return null; const n = Math.round(Number(String(v).replace(',', '.'))); if (!(n >= 1 && n <= max)) throw Object.assign(new Error('Bitte die Maße in ganzen Zentimetern eintragen.'), { status: 400 }); return n; };
const over = (a, al, b, bl) => Math.min(a + al, b + bl) - Math.max(a, b);

function place(S, boxes) {
  const P = [], left = []; let pts = [[0, 0, 0]];
  for (const b of boxes) {
    let best = null; const O = b.l === b.w ? [[b.l, b.w]] : [[b.l, b.w], [b.w, b.l]];
    for (const [l, w] of O) for (const [x, y, z] of pts) {
      if (x + l > S.l + E || y + w > S.w + E || z + b.h > S.h + E) continue; let ok = true, sup = 0;
      for (const p of P) {
        const oy = over(y, w, p.y, p.w), oz = over(z, b.h, p.z, p.h), ox = over(x, l, p.x, p.l);
        if (oy > E && oz > E && (ox > E || p.x >= x + l - E)) { ok = false; break; } // belegt oder der Weg von der Tür ist versperrt
        if (z > 0 && Math.abs(p.z + p.h - z) < E && ox > E && oy > E) { if (!p.top || (b.kg != null && p.kg != null ? b.kg > p.kg : b.l * b.w * b.h > p.l * p.w * p.h)) { ok = false; break; } sup += ox * oy; }
      }
      if (!ok || (z > 0 && sup < l * w * 0.95)) continue;
      const s = [x + l, z, y]; if (!best || s[0] < best.s[0] - E || (Math.abs(s[0] - best.s[0]) < E && (s[1] < best.s[1] - E || (Math.abs(s[1] - best.s[1]) < E && s[2] < best.s[2] - E)))) best = { s, x, y, z, l, w };
    }
    if (!best) { left.push(b); continue; }
    const q = { ...b, x: best.x, y: best.y, z: best.z, l: best.l, w: best.w }; P.push(q);
    // Neue Ecken, zusätzlich an die Nachbarn und die Stirnwand herangeschoben, damit keine Lücken bleiben
    const N = [[q.x + q.l, q.y, q.z], [q.x, q.y + q.w, q.z], [q.x + q.l, 0, 0], [0, q.y + q.w, 0]]; if (q.top) N.push([q.x, q.y, q.z + q.h]);
    P.forEach(p => { N.push([p.x + p.l, q.y + q.w, 0], [q.x + q.l, p.y + p.w, 0]); }); const seen = new Set(pts.map(p => p.join())); N.forEach(n => { const k = n.join(); if (!seen.has(k) && n[0] < S.l && n[1] < S.w && n[2] < S.h) { seen.add(k); pts.push(n); } });
    pts = pts.filter(([x, y, z]) => !P.some(p => x >= p.x - E && x < p.x + p.l - E && y >= p.y - E && y < p.y + p.w - E && z >= p.z - E && z < p.z + p.h - E));
  }
  return { P, left };
}
// Mehrere Sortierungen probieren, die beste gewinnt: erst möglichst alles drin, dann möglichst kurz
function pack(S, boxes) {
  const vol = b => b.l * b.w * b.h, orders = [(a, b) => b.l * b.w - a.l * a.w || b.h - a.h, (a, b) => vol(b) - vol(a), (a, b) => (b.kg || 0) - (a.kg || 0) || vol(b) - vol(a), (a, b) => b.h - a.h || b.l * b.w - a.l * a.w, (a, b) => Math.max(b.l, b.w) - Math.max(a.l, a.w) || b.h - a.h];
  let best = null; (boxes.length > 160 ? orders.slice(0, 2) : orders).forEach(o => { const r = place(S, [...boxes].sort((a, b) => a.grp - b.grp || o(a, b))), len = r.P.reduce((m, p) => Math.max(m, p.x + p.l), 0), lv = r.left.reduce((s, b) => s + vol(b), 0); if (!best || lv < best.lv || (lv === best.lv && len < best.len)) best = { ...r, len, lv }; });
  const P = best ? best.P : [], K = P.filter(p => p.kg > 0), kg = K.reduce((s, p) => s + p.kg, 0), warn = [];
  const cx = kg ? K.reduce((s, p) => s + p.kg * (p.x + p.l / 2), 0) / kg / S.l : null, cy = kg ? K.reduce((s, p) => s + p.kg * (p.y + p.w / 2), 0) / kg / S.w : null;
  if (kg && K.length >= P.length * 0.8) { if (Math.abs(cy - 0.5) > 0.08) warn.push(`Das Gewicht liegt eher ${cy < 0.5 ? 'rechts' : 'links'}. Tausch ein paar schwere Teile auf die andere Seite.`); if (cx > 0.6) warn.push('Das Gewicht liegt weit hinten. Schweres gehört nach vorne, sonst wird das Fahrzeug unruhig.'); }
  return { boxes: P.map((p, i) => ({ n: i + 1, ref: p.ref, name: p.name, grp: p.grp, kg: p.kg, x: p.x, y: p.y, z: p.z, l: p.l, w: p.w, h: p.h })), left: best ? best.left.map(b => ({ ref: b.ref, name: b.name, l: b.l, w: b.w, h: b.h })) : [], len: best ? best.len : 0, fill: Math.round(P.reduce((s, p) => s + vol(p), 0) / (S.l * S.w * S.h) * 100), cx, cy, warn };
}
// „30 × 20 × 10 cm“ aus dem Datenblatt, nur als Hinweis: Welche Zahl die Höhe ist, steht dort selten eindeutig
function specDim(json) { let j; try { j = JSON.parse(json || 'null'); } catch (e) { return null; } let hit = null; const walk = x => { if (hit || !x || typeof x !== 'object') return; const l = Array.isArray(x) ? (typeof x[0] === 'string' && x.length === 2 ? x[0] : '') : x.label || x.name || x.key, v = Array.isArray(x) ? x[1] : x.value; if (typeof l === 'string' && /abmess|maße|größe/i.test(l) && typeof v === 'string' && /\d.*[x×].*\d/i.test(v)) { hit = v.slice(0, 80); return; } Object.entries(x).forEach(([k, w]) => { if (typeof w === 'object') walk(w); else if (!hit && /abmess|^maße/i.test(k) && /\d.*[x×].*\d/i.test(String(w))) hit = String(w).slice(0, 80); }); }; walk(j); return hit; }

function ensure(db) {
  db.exec('CREATE TABLE IF NOT EXISTS load_props (tkey TEXT PRIMARY KEY, top INTEGER, dim_l INTEGER, dim_b INTEGER, dim_h INTEGER)');
  ['dim_l', 'dim_b', 'dim_h'].forEach(c => { try { db.exec(`ALTER TABLE items ADD COLUMN ${c} INTEGER`); } catch (e) { /* schon da */ } }); ['len_cm', 'wid_cm', 'hei_cm'].forEach(c => { try { db.exec(`ALTER TABLE load_vehicles ADD COLUMN ${c} INTEGER`); } catch (e) { /* schon da */ } });
}
function view(db, p, rows, vehicles) {
  const one = vehicles.length === 1 ? vehicles[0].id : null, props = new Map(db.prepare('SELECT * FROM load_props').all().map(r => [r.tkey, r]));
  const R = rows.map(r => {
    const q = props.get(r.tkey) || {}, s = r.kind === 'free' ? q : r.kind === 'case' ? db.prepare('SELECT dim_l, dim_b, dim_h FROM cases WHERE id = ?').get(r.id) || {} : db.prepare('SELECT dim_l, dim_b, dim_h, specs_json FROM items WHERE id = ?').get(r.id) || {};
    const dim = s.dim_l && s.dim_b && s.dim_h ? { l: s.dim_l, w: s.dim_b, h: s.dim_h } : null; return { ref: r.ref, kind: r.kind, name: r.name, qty: r.qty, grp: r.grp, kg: r.unit_kg != null ? r.unit_kg : r.kind === 'case' ? r.kg : null, dim, part: { l: s.dim_l, w: s.dim_b, h: s.dim_h }, spec: dim ? null : specDim(s.specs_json), top: q.top == null ? r.kind === 'case' : !!q.top, vehicle_id: r.vehicle_id || one, out: !!r.out };
  });
  const V = vehicles.map(v => {
    const L = R.filter(r => r.vehicle_id === v.id), S = v.len_cm && v.wid_cm && v.hei_cm ? { l: v.len_cm, w: v.wid_cm, h: v.hei_cm } : null, B = []; let cutN = 0; if (S) L.filter(r => r.dim).forEach(r => { for (let i = 0; i < r.qty; i++) { if (B.length >= 300) { cutN++; continue; } B.push({ ref: r.ref, name: r.name, grp: r.grp, kg: r.kg, top: r.top, l: r.dim.l, w: r.dim.w, h: r.dim.h }); } });
    return { id: v.id, name: v.name, space: S, part: { l: v.len_cm, w: v.wid_cm, h: v.hei_cm }, payload_kg: v.payload_kg, count: L.length, missing: L.filter(r => !r.dim).length, cut: cutN, plan: S ? pack(S, B) : null };
  });
  return { project: p, vehicles: V, rows: R };
}
function saveDims(db, r, b) {
  const d = [cm(b.l), cm(b.w), cm(b.h)]; if (d.some(x => x == null) && d.some(x => x != null)) throw Object.assign(new Error('Bitte Länge, Breite und Höhe eintragen.'), { status: 400 });
  db.transaction(() => {
    db.prepare('INSERT INTO load_props (tkey, top) VALUES (?, ?) ON CONFLICT(tkey) DO UPDATE SET top = excluded.top').run(r.tkey, b.top ? 1 : 0);
    if (r.kind === 'case') db.prepare('UPDATE cases SET dim_l = ?, dim_b = ?, dim_h = ? WHERE id = ?').run(...d, r.id); else if (r.kind === 'free') db.prepare('UPDATE load_props SET dim_l = ?, dim_b = ?, dim_h = ? WHERE tkey = ?').run(...d, r.tkey);
    else { const i = db.prepare('SELECT product_id FROM items WHERE id = ?').get(r.id); if (i.product_id) db.prepare('UPDATE items SET dim_l = ?, dim_b = ?, dim_h = ? WHERE product_id = ?').run(...d, i.product_id); else db.prepare('UPDATE items SET dim_l = ?, dim_b = ?, dim_h = ? WHERE id = ?').run(...d, r.id); }
  })();
}
module.exports = { ensure, view, saveDims, pack, place, specDim, cm };
