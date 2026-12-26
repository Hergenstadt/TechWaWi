// ═══════════════════════════════════════════════════════════════════════════════
// Sets (seit 3.411.26): feste Zusammenstellungen wie „Anlage klein“. Ein Set ist eine Vorlage: Beim Einplanen werden daraus echte Exemplare,
// spätere Änderungen am Set ändern kein Projekt. Dazu „Oft dabei“: was in früheren Projekten meist zusammen mitgenommen wurde.
// Positionen: { kind: 'item' | 'case' | 'free', ref, name, qty }; ref ist product_id, bei Einzelartikeln die Artikel-id.
// ═══════════════════════════════════════════════════════════════════════════════
const { v4: uuidv4 } = require('uuid');
const shortage = require('./shortage');
const err = (m, status = 400) => Object.assign(new Error(m), { status });
const keyOf = i => i.product_id || i.id, int = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || lo)), txt = (v, n) => String(v || '').trim().slice(0, n);
const members = (db, key) => { const own = db.prepare('SELECT product_id FROM items WHERE id = ?').get(key), k = (own && own.product_id) || key; return db.prepare('SELECT * FROM items WHERE deleted_at IS NULL AND (product_id = ? OR id = ?) ORDER BY unit_label, created_at').all(k, key); };
const projectOf = (db, id) => { const p = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(id); if (!p) throw err('Projekt nicht gefunden', 404); return p; };
const setOf = (db, id) => { const s = db.prepare('SELECT * FROM item_sets WHERE id = ?').get(id); if (!s) throw err('Set nicht gefunden', 404); return { ...s, rows: JSON.parse(s.rows) }; };

// Lage im Projekt: was schon drin ist (Exemplare, Cases, Mengen) und was im Zeitraum frei ist
function ctx(db, projectId) {
  const P = projectId ? projectOf(db, projectId) : null, inUse = new Set(), cases = new Set(), bulkIn = new Map(), memo = new Map();
  const get = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL');
  const addBulk = (id, n) => bulkIn.set(id, (bulkIn.get(id) || 0) + n);
  const addCase = id => { cases.add(id); db.prepare('SELECT id FROM items WHERE case_id = ? AND deleted_at IS NULL').all(id).forEach(i => inUse.add(i.id)); db.prepare('SELECT item_id, qty FROM case_bulk WHERE case_id = ?').all(id).forEach(r => addBulk(r.item_id, r.qty)); };
  const add = x => { if (!x) return; if (x.item_id) { const i = get.get(String(x.item_id)); if (i) i.bulk ? addBulk(i.id, int(x.qty, 1, 99999)) : inUse.add(i.id); } else if (x.case_id) addCase(String(x.case_id)); };
  if (P) db.prepare('SELECT item_id, case_id, qty FROM project_items WHERE project_id = ?').all(P.id).forEach(add);
  const busy = t => { const k = t.item_id || t.case_id; if (memo.has(k)) return memo.get(k); let b = false; if (P) try { b = shortage.check(db, { targets: [t], start: P.start_date, end: P.end_date, project_id: P.id }).length > 0; } catch (e) { /* ohne Zeitraum */ } memo.set(k, b); return b; };
  const bulkFree = i => { if (!P) return Math.max(0, (i.qty_total || 0) - (i.qty_defect || 0)); const k = 'b' + i.id; if (!memo.has(k)) { const d = String(P.start_date || new Date().toLocaleDateString('sv-SE')).slice(0, 10), e = String(P.end_date || d).slice(0, 10); memo.set(k, shortage.bulkFree(db, i.id, d, e < d ? d : e, P.id).free); } return Math.max(0, memo.get(k) - (bulkIn.get(i.id) || 0)); };
  // Freie Exemplare zuerst, solche in Cases danach, im Zeitraum belegte zuletzt
  const units = m => m.filter(i => !i.bulk && !inUse.has(i.id) && !i.is_fixed_installed && i.condition !== 'defekt').map(i => ({ id: i.id, bad: (busy({ item_id: i.id }) ? 4 : 0) + (P && i.checked_out_by ? 2 : 0) + (i.case_id ? 1 : 0) })).sort((a, b) => a.bad - b.bad);
  return { P, inUse, cases, bulkIn, add, busy, bulkFree, units };
}

// Zeile mit aktuellem Namen und Bestand; gone = Artikel oder Case gibt es nicht mehr
function rowView(db, r, c) {
  if (r.kind === 'free') return { ...r, free: null };
  if (r.kind === 'case') { const k = db.prepare('SELECT id, name, image_path FROM cases WHERE id = ?').get(r.ref); return k ? { ...r, qty: 1, name: k.name, image_path: k.image_path, stock: 1, free: c.cases.has(k.id) || c.busy({ case_id: k.id }) ? 0 : 1 } : { ...r, gone: true, stock: 0, free: 0 }; }
  const m = members(db, r.ref); if (!m.length) return { ...r, gone: true, stock: 0, free: 0 };
  const t = m[0]; return { ...r, name: t.name, bulk: !!t.bulk, item_id: t.id, image_path: t.image_path, stock: t.bulk ? t.qty_total || 0 : m.length, free: t.bulk ? c.bulkFree(t) : c.units(m).filter(u => u.bad < 2).length };
}
// Wie oft ist das Set komplett? Gleiche Artikel in mehreren Zeilen kommen durch clean() nicht vor
const times = rows => { const L = rows.filter(r => r.kind !== 'free'); return L.length ? Math.min(...L.map(r => Math.floor(r.free / r.qty))) : null; };
function view(db, s, c) { const rows = s.rows.map(r => rowView(db, r, c)); return { id: s.id, name: s.name, note: s.note || '', rows, times: times(rows) }; }
const list = (db, projectId) => { const c = ctx(db, projectId); return db.prepare('SELECT * FROM item_sets ORDER BY name COLLATE NOCASE').all().map(s => view(db, { ...s, rows: JSON.parse(s.rows) }, c)); };

function clean(db, b) {
  const name = txt(b.name, 80); if (!name) throw err('Bitte einen Namen für das Set eingeben.');
  const map = new Map();
  (Array.isArray(b.rows) ? b.rows.slice(0, 200) : []).forEach(r => {
    const kind = r && r.kind, qty = int(r && r.qty, 1, 9999); let row;
    if (kind === 'free') { const n = txt(r.name, 150); if (!n) return; row = { kind, ref: n.toLowerCase(), name: n, qty }; }
    else if (kind === 'case') { const k = db.prepare('SELECT id, name FROM cases WHERE id = ?').get(String(r.ref || '')); row = { kind, ref: k ? k.id : txt(r.ref, 60), name: k ? k.name : txt(r.name, 150), qty: 1 }; }
    else if (kind === 'item') { const m = members(db, String(r.ref || '')); row = { kind, ref: m.length ? keyOf(m[0]) : txt(r.ref, 60), name: m.length ? m[0].name : txt(r.name, 150), qty }; }
    if (!row || !row.ref) return; const k = row.kind + ':' + row.ref, h = map.get(k); if (h) { if (kind !== 'case') h.qty = Math.min(9999, h.qty + qty); } else map.set(k, row);
  });
  if (!map.size) throw err('Das Set ist noch leer.');
  return { name, note: txt(b.note, 300), rows: [...map.values()] };
}
function fromProject(db, id) {
  projectOf(db, id); const rows = [];
  db.prepare('SELECT item_id, case_id, qty FROM project_items WHERE project_id = ?').all(id).forEach(r => { if (r.item_id) { const i = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(r.item_id); if (i) rows.push({ kind: 'item', ref: keyOf(i), qty: i.bulk ? r.qty || 1 : 1 }); } else if (r.case_id) rows.push({ kind: 'case', ref: r.case_id }); });
  db.prepare("SELECT title, qty FROM project_entries WHERE project_id = ? AND kind = 'material' ORDER BY created_at").all(id).forEach(e => rows.push({ kind: 'free', name: e.title, qty: e.qty || 1 }));
  return rows;
}

// Sets in echte Einträge auflösen. picked = im Dialog schon einzeln Gewähltes, das nicht noch einmal vergeben wird
// units = [{ key, n }]: gewählte Stückzahl eines Artikels mit mehreren Exemplaren, im Zeitraum freie zuerst
function resolve(db, projectId, sets, picked, units) {
  const c = ctx(db, projectId), items = [], free = new Map(), missing = new Map(), need = new Map(), note = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
  picked.slice(0, 300).forEach(c.add);
  units.slice(0, 200).forEach(x => { const m = members(db, String((x && x.key) || '')).filter(i => !i.bulk), good = c.units(m).map(u => u.id); [...good, ...m.filter(i => !c.inUse.has(i.id) && !good.includes(i.id)).map(i => i.id)].slice(0, int(x && x.n, 1, 200)).forEach(id => { c.add({ item_id: id }); items.push({ item_id: id }); }); });
  sets.slice(0, 50).forEach(x => { const n = int(x && x.n, 1, 50); setOf(db, String((x && x.id) || '')).rows.forEach(r => { const k = r.kind + ':' + r.ref, h = need.get(k) || { ...r, qty: 0, sum: 0 }; h.sum += r.kind === 'case' ? 1 : r.qty * n; need.set(k, h); }); });
  [...need.values()].sort((a, b) => (a.kind === 'case' ? 0 : 1) - (b.kind === 'case' ? 0 : 1)).forEach(r => {   // Cases zuerst: ihr Inhalt wird nicht zusätzlich einzeln vergeben
    if (r.kind === 'free') return note(free, r.name, r.sum);
    if (r.kind === 'case') { const k = db.prepare('SELECT id, name FROM cases WHERE id = ?').get(r.ref); if (!k) return note(missing, r.name, 1); if (c.cases.has(k.id)) return; c.add({ case_id: k.id }); return items.push({ case_id: k.id }); }
    const m = members(db, r.ref); if (!m.length) return note(missing, r.name, r.sum);
    if (m[0].bulk) { const have = Math.max(0, (m[0].qty_total || 0) - (m[0].qty_defect || 0) - (c.bulkIn.get(m[0].id) || 0)), q = Math.min(r.sum, have); if (q) items.push({ item_id: m[0].id, qty: q, more: true }); if (q < r.sum) note(missing, m[0].name, r.sum - q); return; }
    const u = c.units(m).slice(0, r.sum); u.forEach(x => { c.add({ item_id: x.id }); items.push({ item_id: x.id }); }); if (u.length < r.sum) note(missing, m[0].name, r.sum - u.length);
  });
  const L = m => [...m].map(([name, qty]) => ({ name, qty }));
  return { items, free: L(free), missing: L(missing) };
}

// Oft dabei: in mindestens 3 früheren Projekten und in mindestens 60 % der Projekte mit einem der neu gewählten Stücke
function often(db, projectId, picked, skip) {
  const c = ctx(db, projectId), has = new Map(), item = new Map(), neu = new Set();
  const it = db.prepare('SELECT * FROM items WHERE deleted_at IS NULL').all(); it.forEach(i => item.set(i.id, i));
  const inCase = new Map(); it.forEach(i => { if (i.case_id) inCase.set(i.case_id, [...(inCase.get(i.case_id) || []), 'i:' + keyOf(i)]); });
  db.prepare('SELECT case_id, item_id FROM case_bulk').all().forEach(r => inCase.set(r.case_id, [...(inCase.get(r.case_id) || []), 'i:' + r.item_id]));
  const kOf = r => r.item_id ? (item.has(r.item_id) ? 'i:' + keyOf(item.get(r.item_id)) : null) : r.case_id ? 'c:' + r.case_id : null;
  picked.slice(0, 300).forEach(x => { const k = x && kOf(x); if (k) neu.add(k); }); if (!neu.size) return [];
  const present = new Set(neu), put = (S, k) => { S.add(k); if (k[0] === 'c') (inCase.get(k.slice(2)) || []).forEach(x => S.add(x)); }; [...neu].forEach(k => put(present, k));
  const by = new Map();
  db.prepare('SELECT pi.project_id, pi.item_id, pi.case_id, pi.qty FROM project_items pi JOIN projects p ON p.id = pi.project_id AND p.deleted_at IS NULL').all().forEach(r => { const k = kOf(r); if (!k) return; if (r.project_id === projectId) return put(present, k); const p = by.get(r.project_id) || new Map(); p.set(k, (p.get(k) || 0) + (r.item_id && item.get(r.item_id).bulk ? r.qty || 1 : 1)); by.set(r.project_id, p); });
  neu.forEach(a => { let n = 0; const co = new Map(); by.forEach(p => { if (!p.has(a)) return; n++; p.forEach((q, k) => { const h = co.get(k) || []; h.push(q); co.set(k, h); }); }); if (n >= 3) co.forEach((q, k) => { if (q.length < 3 || q.length / n < 0.6 || present.has(k) || skip.has(k)) return; const h = has.get(k); if (!h || q.length / n > h.hit / h.of) has.set(k, { hit: q.length, of: n, usual: q.sort((x, y) => x - y)[q.length >> 1] }); }); });
  picked.slice(0, 300).forEach(c.add); const out = [];
  [...has].sort((a, b) => b[1].hit / b[1].of - a[1].hit / a[1].of || b[1].hit - a[1].hit).some(([k, h]) => {
    const base = { mode: 'often', key: k, hit: h.hit, of: h.of, usual: h.usual };
    if (k[0] === 'c') { const x = db.prepare('SELECT id, name, image_path FROM cases WHERE id = ?').get(k.slice(2)); if (x && !c.busy({ case_id: x.id })) out.push({ ...base, name: x.name, image_path: x.image_path, case_id: x.id }); }
    else { const m = members(db, k.slice(2)); if (m.length && m[0].bulk) { if (c.bulkFree(m[0]) > 0) out.push({ ...base, name: m[0].name, image_path: m[0].image_path, item_id: m[0].id, bulk: true }); } else if (m.length) { const u = c.units(m).filter(x => x.bad < 2); if (u.length) out.push({ ...base, name: m[0].name, image_path: m[0].image_path, units: u.map(x => x.id) }); } }
    return out.length >= 5;
  });
  return out;
}

function register(app, { getDb, logger }) {
  getDb().exec('CREATE TABLE IF NOT EXISTS item_sets (id TEXT PRIMARY KEY, name TEXT NOT NULL, note TEXT, rows TEXT NOT NULL, created_by TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)');
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Sets] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const arr = v => Array.isArray(v) ? v : [], now = () => new Date().toISOString();
  const unique = (db, name, id) => { if (db.prepare('SELECT 1 FROM item_sets WHERE lower(name) = lower(?) AND id != ?').get(name, id || '')) throw err(`Ein Set mit dem Namen „${name}“ gibt es schon.`, 409); };
  app.get('/api/sets', wrap((req, res, db) => res.json({ sets: list(db, null) })));
  app.post('/api/sets', wrap((req, res, db) => {
    const b = req.body || {}, s = clean(db, b.project_id ? { name: b.name, rows: fromProject(db, String(b.project_id)) } : b), id = uuidv4(); unique(db, s.name);
    db.prepare('INSERT INTO item_sets (id, name, note, rows, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, s.name, s.note, JSON.stringify(s.rows), req.user.userId, now(), now());
    res.json({ id, count: s.rows.length });
  }));
  app.put('/api/sets/:id', wrap((req, res, db) => { setOf(db, req.params.id); const s = clean(db, req.body || {}); unique(db, s.name, req.params.id); db.prepare('UPDATE item_sets SET name = ?, note = ?, rows = ?, updated_at = ? WHERE id = ?').run(s.name, s.note, JSON.stringify(s.rows), now(), req.params.id); res.json({ sets: list(db, null) }); }));
  app.delete('/api/sets/:id', wrap((req, res, db) => { setOf(db, req.params.id); db.prepare('DELETE FROM item_sets WHERE id = ?').run(req.params.id); res.json({ sets: list(db, null) }); }));
  app.get('/api/projects/:id/sets', wrap((req, res, db) => res.json({ sets: list(db, req.params.id) })));
  app.post('/api/projects/:id/sets/resolve', wrap((req, res, db) => res.json(resolve(db, req.params.id, arr((req.body || {}).sets), arr((req.body || {}).items), arr((req.body || {}).units)))));
}
module.exports = { register, often, resolve };
