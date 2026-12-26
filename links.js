// ═══════════════════════════════════════════════════════════════════════════════
// Gehört dazu (seit 3.411.14): Regeln je Produkt, z. B. „je Lampe 1 Klemme und 1 Sicherungsseil“. Beim Einplanen werden die fehlenden
// Stücke vorgeschlagen (must = vorausgewählt, ask = nur angeboten). Schlüssel ist product_id, bei Einzelartikeln die Artikel-id.
// ═══════════════════════════════════════════════════════════════════════════════
const err = (m, status = 400) => Object.assign(new Error(m), { status });
const keyOf = i => i.product_id || i.id;
const members = (db, key) => { const own = db.prepare('SELECT product_id FROM items WHERE id = ?').get(key), k = (own && own.product_id) || key; return db.prepare('SELECT * FROM items WHERE deleted_at IS NULL AND (product_id = ? OR id = ?) ORDER BY unit_label, created_at').all(k, key); };
const rulesOf = (db, item) => db.prepare('SELECT * FROM item_links WHERE owner_key IN (?, ?) ORDER BY created_at').all(item.product_id || item.id, item.id);
const view = (db, item) => rulesOf(db, item).map(r => { const m = members(db, r.target_key); return m.length ? { target: m[0].id, name: m[0].name, qty: r.qty, mode: r.mode, bulk: !!m[0].bulk, stock: m[0].bulk ? m[0].qty_total || 0 : m.length, image_path: m[0].image_path } : null; }).filter(Boolean);

function companions(db, projectId, picked) {
  const P = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(projectId); if (!P) throw err('Projekt nicht gefunden', 404);
  const get = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL');
  const have = new Map(), inUse = new Set(), add = (i, n) => { have.set(keyOf(i), (have.get(keyOf(i)) || 0) + n); if (!i.bulk) inUse.add(i.id); };
  const addCase = id => { db.prepare('SELECT * FROM items WHERE case_id = ? AND deleted_at IS NULL').all(id).forEach(i => add(i, 1)); db.prepare('SELECT item_id, qty FROM case_bulk WHERE case_id = ?').all(id).forEach(r => { const i = get.get(r.item_id); if (i) add(i, r.qty); }); };
  const owners = new Map(), own = (i, n, neu) => { const k = keyOf(i), o = owners.get(k) || { i, all: 0, neu: 0 }; o.all += n; if (neu) o.neu += n; owners.set(k, o); };
  db.prepare("SELECT item_id, case_id, qty FROM project_items WHERE project_id = ?").all(projectId).forEach(r => { if (r.item_id) { const i = get.get(r.item_id); if (i) { const n = i.bulk ? r.qty || 1 : 1; add(i, n); own(i, n, false); } } else if (r.case_id) addCase(r.case_id); });
  picked.slice(0, 300).forEach(x => { if (x && x.case_id) return addCase(String(x.case_id)); const i = x && x.item_id && get.get(String(x.item_id)); if (!i || inUse.has(i.id)) return; const n = i.bulk ? Math.max(1, parseInt(x.qty, 10) || 1) : 1; add(i, n); own(i, n, true); });
  const need = new Map();
  owners.forEach(o => rulesOf(db, o.i).forEach(r => { const m = members(db, r.target_key); if (!m.length) return; const k = keyOf(m[0]), w = need.get(k) || { m, all: 0, neu: 0, mode: 'ask', by: new Set() }; w.all += o.all * r.qty; w.neu += o.neu * r.qty; if (o.neu && r.mode === 'must') w.mode = 'must'; if (o.neu) w.by.add(o.i.name); need.set(k, w); }));
  const shortage = require('./shortage'), out = [];
  need.forEach((w, k) => {
    const miss = Math.min(w.neu, w.all - (have.get(k) || 0)); if (miss <= 0) return;
    const t = w.m[0], base = { key: k, name: t.name, mode: w.mode, need: miss, for: [...w.by].join(', '), image_path: t.image_path };
    if (t.bulk) return out.push({ ...base, item_id: t.id, bulk: true });
    const clash = i => { try { return shortage.check(db, { targets: [{ item_id: i.id }], start: P.start_date, end: P.end_date, project_id: projectId }).length > 0; } catch (e) { return false; } };
    const units = w.m.filter(i => !inUse.has(i.id) && !i.is_fixed_installed && i.condition !== 'defekt').slice(0, 200).map(i => ({ id: i.id, bad: (i.checked_out_by ? 1 : 0) + (clash(i) ? 2 : 0) })).sort((a, b) => a.bad - b.bad);
    out.push({ ...base, units: units.map(u => u.id), free: units.filter(u => !u.bad).length });
  });
  return out.sort((a, b) => (a.mode === 'must' ? 0 : 1) - (b.mode === 'must' ? 0 : 1) || a.name.localeCompare(b.name, 'de'));
}

function register(app, { getDb, logger }) {
  getDb().exec("CREATE TABLE IF NOT EXISTS item_links (owner_key TEXT NOT NULL, target_key TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, mode TEXT NOT NULL DEFAULT 'must', created_at TEXT NOT NULL, PRIMARY KEY (owner_key, target_key))");
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Gehört dazu] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const item = (db, id) => { const i = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(id); if (!i) throw err('Artikel nicht gefunden', 404); return i; };
  app.get('/api/items/:id/links', wrap((req, res, db) => res.json({ links: view(db, item(db, req.params.id)) })));
  app.put('/api/items/:id/links', wrap((req, res, db) => {
    const i = item(db, req.params.id), L = Array.isArray((req.body || {}).links) ? req.body.links.slice(0, 40) : [], seen = new Set();
    const rows = L.map(l => { const t = item(db, String(l.target || '')); if (keyOf(t) === keyOf(i)) throw err('Ein Artikel kann nicht zu sich selbst gehören.'); return { k: keyOf(t), qty: Math.max(1, Math.min(999, parseInt(l.qty, 10) || 1)), mode: l.mode === 'ask' ? 'ask' : 'must' }; }).filter(r => !seen.has(r.k) && seen.add(r.k));
    db.transaction(() => { db.prepare('DELETE FROM item_links WHERE owner_key IN (?, ?)').run(keyOf(i), i.id); rows.forEach((r, n) => db.prepare('INSERT INTO item_links (owner_key, target_key, qty, mode, created_at) VALUES (?, ?, ?, ?, ?)').run(keyOf(i), r.k, r.qty, r.mode, new Date(Date.now() + n).toISOString())); })();
    res.json({ links: view(db, i) });
  }));
  app.post('/api/projects/:id/companions', wrap((req, res, db) => {
    const b = req.body || {}, L = Array.isArray(b.items) ? b.items : [], rows = companions(db, req.params.id, L); let often = [];
    try { often = require('./sets').often(db, req.params.id, L, new Set([...(Array.isArray(b.skip) ? b.skip.map(String) : []), ...rows.map(r => 'i:' + r.key)])); } catch (e) { logger.error('[Oft dabei]', e); }
    res.json({ rows, often });
  }));
}
module.exports = { register, companions };
