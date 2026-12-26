// ═══════════════════════════════════════════════════════════════════════════════
// Laden (seit 3.411.15): Abhakliste in Ladereihenfolge, Fahrzeuge mit Nutzlast und Gewichtssumme, getrennt für Hin- und Rückfahrt.
// Gepackt (gescannt, Artikel ist ausgebucht) und geladen (steht im Fahrzeug) sind zwei Dinge und bleiben getrennt.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'); const bulk = require('./bulk'), space = require('./loadspace');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), now = () => new Date().toISOString();
const kgOf = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); if (!Number.isFinite(n) || n <= 0 || n > 50000) throw err('Bitte ein gültiges Gewicht in kg angeben.'); return Math.round(n * 1000) / 1000; };
// „12,5 kg“, „850 g“, „ca. 1.200 g“ aus den technischen Daten
function parseWeight(s) {
  const m = /(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i.exec(String(s || '')); if (!m) return null;
  const g = m[2].toLowerCase() === 'g', n = g && /^\d{1,3}\.\d{3}$/.test(m[1]) ? parseFloat(m[1].replace('.', '')) : parseFloat(m[1].replace(',', '.'));
  const kg = g ? n / 1000 : n; return kg > 0 && kg < 5000 ? Math.round(kg * 1000) / 1000 : null;
}
function specWeight(json) {
  let j; try { j = JSON.parse(json || 'null'); } catch (e) { return null; } let hit = null;
  const walk = x => { if (hit != null || !x || typeof x !== 'object') return; if (Array.isArray(x)) { if (typeof x[0] === 'string' && /^(netto)?gewicht/i.test(x[0]) && x.length === 2) hit = parseWeight(x[1]); return x.forEach(walk); }
    const l = x.label || x.name || x.key; if (typeof l === 'string' && /^(netto)?gewicht/i.test(l)) hit = parseWeight(x.value); for (const [k, v] of Object.entries(x)) { if (typeof v === 'object') walk(v); else if (/^(netto)?gewicht/i.test(k) && hit == null) hit = parseWeight(v); } };
  walk(j); return hit;
}
const itemKg = i => i.weight_kg > 0 ? { kg: i.weight_kg, src: 'own' } : (k => k ? { kg: k, src: 'spec' } : null)(specWeight(i.specs_json));
// Vorschlag: Strom, Traversen und Stative werden zuerst gebraucht, kommen also zuletzt rein
const guess = s => /strom|verteiler|cee|schuko|rigging|travers|truss|kettenzug|stativ|bühne|podest|kabel/i.test(s) ? 3 : /deko|catering|verbrauch|merch|kamera|objektiv|laptop|computer/i.test(s) ? 1 : 2;

function rows(db, pid) {
  const plan = new Map(db.prepare('SELECT * FROM load_plan WHERE project_id = ?').all(pid).map(r => [r.ref, r])), last = db.prepare('SELECT grp FROM load_plan WHERE tkey = ? AND grp IS NOT NULL ORDER BY updated_at DESC LIMIT 1');
  const done = db.prepare('SELECT d.*, u.name AS who FROM load_done d LEFT JOIN users u ON u.id = d.user_id WHERE d.project_id = ?').all(pid);
  const fin = (r, tkey, hint) => { const p = plan.get(r.ref) || {}, l = p.grp ? null : last.get(tkey), D = t => { const d = done.find(x => x.ref === r.ref && x.trip === t); return d ? { at: d.at, who: d.who } : null; }; return { ...r, tkey, vehicle_id: p.vehicle_id || null, grp: p.grp || (l && l.grp) || guess(hint), out: D('out'), back: D('back') }; };
  const L = db.prepare(`SELECT pi.id, pi.item_id, pi.case_id, pi.qty, pi.packed_at, pi.return_status, i.name AS iname, i.unit_label, i.product_id, i.bulk, i.weight_kg, i.specs_json, i.image_path AS iimg, i.checked_out_project_id AS iproj, cat.name AS cat, c.name AS cname, c.image_path AS cimg, c.weight_kg AS cw, c.checked_out_project_id AS cproj
    FROM project_items pi LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id LEFT JOIN categories cat ON cat.id = i.category_id WHERE pi.project_id = ? AND (i.id IS NOT NULL OR (pi.item_id IS NULL AND c.id IS NOT NULL))`).all(pid).map(r => {
    const ref = 'pi:' + r.id;
    if (r.item_id) {
      const n = r.bulk ? r.qty || 1 : 1, w = itemKg(r), packed = r.bulk ? bulk.outForRef(db, r.item_id, pid) >= n : r.iproj === pid;
      return fin({ ref, kind: 'item', id: r.item_id, name: r.iname + (r.unit_label ? ' · ' + r.unit_label : ''), qty: n, image: r.iimg, packed, unit_kg: w && w.kg, kg: w ? Math.round(w.kg * n * 10) / 10 : null, src: w && w.src }, r.product_id || r.item_id, `${r.cat || ''} ${r.iname}`);
    }
    if (r.cw > 0) return fin({ ref, kind: 'case', id: r.case_id, name: r.cname, qty: 1, image: r.cimg, packed: r.cproj === pid, unit_kg: r.cw, kg: r.cw, src: 'own' }, 'c:' + r.case_id, r.cname);
    const inner = db.prepare('SELECT weight_kg, specs_json, 1 AS n FROM items WHERE case_id = ? AND deleted_at IS NULL UNION ALL SELECT i.weight_kg, i.specs_json, cb.qty FROM case_bulk cb JOIN items i ON i.id = cb.item_id WHERE cb.case_id = ? AND i.deleted_at IS NULL').all(r.case_id, r.case_id);
    const sum = inner.reduce((a, x) => { const w = itemKg(x); return a + (w ? w.kg * x.n : 0); }, 0);
    return fin({ ref, kind: 'case', id: r.case_id, name: r.cname, qty: 1, image: r.cimg, packed: r.cproj === pid, unit_kg: null, kg: sum ? Math.round(sum * 10) / 10 : null, src: sum ? 'partial' : null }, 'c:' + r.case_id, r.cname);
  });
  db.prepare("SELECT id, title, qty, state FROM project_entries WHERE project_id = ? AND kind = 'material'").all(pid).forEach(e => L.push(fin({ ref: 'e:' + e.id, kind: 'free', id: null, name: e.title, qty: e.qty || 1, packed: !!e.state, unit_kg: null, kg: null, src: null }, 't:' + e.title.toLowerCase(), e.title)));
  return L.sort((a, b) => a.grp - b.grp || a.name.localeCompare(b.name, 'de', { numeric: true }));
}
// Aufkleber der Packliste, damit das Gerät auch ohne Netz zuordnen kann: Code → [Zeile, Name des Teils im Case]
function codes(db, pid) {
  const C = {}, L = db.prepare('SELECT pi.id, pi.item_id, pi.case_id, i.qr_code AS iq, c.qr_code AS cq FROM project_items pi LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id WHERE pi.project_id = ?').all(pid);
  L.filter(r => !r.item_id && r.case_id).forEach(r => { db.prepare('SELECT qr_code q, name FROM items WHERE case_id = ? AND deleted_at IS NULL').all(r.case_id).forEach(i => { if (i.q) C[i.q] = ['pi:' + r.id, i.name]; }); if (r.cq) C[r.cq] = ['pi:' + r.id]; }); L.filter(r => r.item_id && r.iq).forEach(r => { C[r.iq] = ['pi:' + r.id]; }); return C;
}
const vehicles = (db, pid) => db.prepare('SELECT id, name, payload_kg, len_cm, wid_cm, hei_cm FROM load_vehicles WHERE project_id = ? ORDER BY sort, name').all(pid);

function register(app, { getDb, logger }) {
  const d0 = getDb();
  d0.exec(`CREATE TABLE IF NOT EXISTS load_vehicles (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, payload_kg REAL, sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS load_plan (project_id TEXT NOT NULL, ref TEXT NOT NULL, tkey TEXT, vehicle_id TEXT, grp INTEGER, updated_at TEXT NOT NULL, PRIMARY KEY (project_id, ref));
    CREATE INDEX IF NOT EXISTS idx_load_plan_t ON load_plan(tkey);
    CREATE TABLE IF NOT EXISTS load_done (project_id TEXT NOT NULL, ref TEXT NOT NULL, trip TEXT NOT NULL, user_id TEXT, at TEXT NOT NULL, PRIMARY KEY (project_id, ref, trip));`);
  [['items', 'weight_kg REAL'], ['cases', 'weight_kg REAL']].forEach(([t, c]) => { try { d0.exec(`ALTER TABLE ${t} ADD COLUMN ${c}`); } catch (e) { /* schon da */ } });
  space.ensure(d0);
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Laden] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const send = (res, db, p) => res.json({ project: p, vehicles: vehicles(db, p.id), rows: rows(db, p.id) });
  const known = (db, pid, refs) => { const m = new Map(rows(db, pid).map(r => [r.ref, r])); return [...new Set((Array.isArray(refs) ? refs : []).map(String))].map(x => m.get(x)).filter(Boolean); };

  app.get('/api/projects/:id/load', wrap((req, res, db, p) => res.json({ project: p, vehicles: vehicles(db, p.id), rows: rows(db, p.id), codes: codes(db, p.id), known: db.prepare('SELECT name, MAX(payload_kg) AS payload_kg, MAX(len_cm) AS len_cm, MAX(wid_cm) AS wid_cm, MAX(hei_cm) AS hei_cm FROM load_vehicles GROUP BY name ORDER BY name').all() })));
  app.post('/api/projects/:id/load/tick', wrap((req, res, db, p) => {
    const b = req.body || {}, trip = b.trip === 'back' ? 'back' : 'out', L = known(db, p.id, b.refs); if (!L.length) throw err('Diese Position gibt es nicht mehr.', 404);
    const t = b.at ? new Date(b.at) : null, when = t && !isNaN(t) && t <= new Date() && Date.now() - t < 7 * 864e5 ? t.toISOString() : now(); // ohne Netz abgehakt: Uhrzeit vom Gerät
    db.transaction(() => L.forEach(r => b.on ? db.prepare('INSERT OR IGNORE INTO load_done (project_id, ref, trip, user_id, at) VALUES (?, ?, ?, ?, ?)').run(p.id, r.ref, trip, req.user.userId || req.user.id, when) : db.prepare('DELETE FROM load_done WHERE project_id = ? AND ref = ? AND trip = ?').run(p.id, r.ref, trip)))();
    send(res, db, p);
  }));
  app.put('/api/projects/:id/load/plan', wrap((req, res, db, p) => {
    const b = req.body || {}, L = known(db, p.id, b.refs), g = b.grp === undefined ? undefined : parseInt(b.grp, 10); if (g !== undefined && ![1, 2, 3].includes(g)) throw err('Ungültige Reihenfolge');
    if (b.vehicle_id && !vehicles(db, p.id).some(v => v.id === b.vehicle_id)) throw err('Fahrzeug nicht gefunden', 404);
    db.transaction(() => L.forEach(r => { const o = db.prepare('SELECT * FROM load_plan WHERE project_id = ? AND ref = ?').get(p.id, r.ref) || {}; db.prepare('INSERT OR REPLACE INTO load_plan (project_id, ref, tkey, vehicle_id, grp, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(p.id, r.ref, r.tkey, b.vehicle_id !== undefined ? b.vehicle_id || null : o.vehicle_id || null, g !== undefined ? g : o.grp || null, now()); }))();
    send(res, db, p);
  }));
  app.put('/api/projects/:id/load/vehicles', wrap((req, res, db, p) => {
    const L = (Array.isArray((req.body || {}).vehicles) ? req.body.vehicles : []).slice(0, 20).map(v => ({ id: String(v.id || ''), name: String(v.name || '').trim().slice(0, 60), payload: kgOf(v.payload_kg), d: 'len_cm' in v ? [space.cm(v.len_cm), space.cm(v.wid_cm), space.cm(v.hei_cm)] : null })).filter(v => v.name), have = new Set(vehicles(db, p.id).map(v => v.id));
    L.forEach(v => { if (v.d && v.d.some(x => x) && v.d.some(x => !x)) throw err(`${v.name}: Bitte Länge, Breite und Höhe der Ladefläche eintragen.`); });
    db.transaction(() => {
      const keep = new Set();
      L.forEach((v, i) => { if (have.has(v.id)) { keep.add(v.id); db.prepare('UPDATE load_vehicles SET name = ?, payload_kg = ?, sort = ? WHERE id = ?').run(v.name, v.payload, i, v.id); } else { const id = crypto.randomUUID(); keep.add(id); db.prepare('INSERT INTO load_vehicles (id, project_id, name, payload_kg, sort) VALUES (?, ?, ?, ?, ?)').run(id, p.id, v.name, v.payload, i); v.id = id; } if (v.d) db.prepare('UPDATE load_vehicles SET len_cm = ?, wid_cm = ?, hei_cm = ? WHERE id = ?').run(...v.d, v.id); });
      have.forEach(id => { if (!keep.has(id)) { db.prepare('DELETE FROM load_vehicles WHERE id = ?').run(id); db.prepare('UPDATE load_plan SET vehicle_id = NULL WHERE project_id = ? AND vehicle_id = ?').run(p.id, id); } });
    })();
    send(res, db, p);
  }));
  // Ladeplan (seit 3.411.25)
  const plan = (res, db, p) => res.json(space.view(db, p, rows(db, p.id), vehicles(db, p.id)));
  app.get('/api/projects/:id/load/space', wrap((req, res, db, p) => plan(res, db, p)));
  app.put('/api/projects/:id/load/dims', wrap((req, res, db, p) => { const b = req.body || {}, r = known(db, p.id, [b.ref])[0]; if (!r) throw err('Diese Position gibt es nicht mehr.', 404); space.saveDims(db, r, b); plan(res, db, p); }));
  // Gewicht je Stück (gilt für alle Exemplare) bzw. gepacktes Gesamtgewicht eines Cases
  app.put('/api/projects/:id/load/weight', wrap((req, res, db, p) => {
    const b = req.body || {}, r = known(db, p.id, [b.ref])[0], kg = kgOf(b.kg); if (!r || r.kind === 'free') throw err('Hier lässt sich kein Gewicht speichern.');
    if (r.kind === 'case') db.prepare('UPDATE cases SET weight_kg = ? WHERE id = ?').run(kg, r.id);
    else { const i = db.prepare('SELECT product_id FROM items WHERE id = ?').get(r.id); if (i.product_id) db.prepare('UPDATE items SET weight_kg = ? WHERE product_id = ?').run(kg, i.product_id); else db.prepare('UPDATE items SET weight_kg = ? WHERE id = ?').run(kg, r.id); }
    send(res, db, p);
  }));
}
module.exports = { register, rows, parseWeight, specWeight };
