// Kabel in der Projektbuchung (seit 3.334): geplante Kabel je Projekt wie Equipment, mit Soll-Menge, Bestandshinweis und Abgleich
// gegen die tatsächlich entnommenen Kabel. Kabelpakete lassen sich auf einen Schlag übernehmen.
const { _internal } = require('./cables');
function register(app, { getDb, logger }) {
  const db = getDb();
  db.exec('CREATE TABLE IF NOT EXISTS project_cable_plan (project_id TEXT NOT NULL, item_id TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (project_id, item_id))');
  const bad = (m, s = 400) => { throw Object.assign(new Error(m), { status: s }); };
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Projekt-Kabel] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler: ' + e.message }); } };
  const need = pid => { if (!db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) bad('Projekt nicht gefunden', 404); };
  const label = i => _internal.itemLabel(i);
  const stockOf = id => db.prepare('SELECT COALESCE(SUM(qty), 0) n FROM cable_stock WHERE item_id = ?').get(id).n;
  const takenOf = (pid, id) => Math.max(0, db.prepare("SELECT COALESCE(SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN CASE WHEN box_id IS NULL THEN -qty ELSE 0 END ELSE 0 END), 0) n FROM cable_moves WHERE item_id = ? AND project_id = ? AND action IN ('out','return','loss')").get(id, pid).n);
  // Was in anderen Projekten fest verplant ist, zählt gegen den Bestand (grobe Überbuchungswarnung, ohne Zeiträume).
  const plannedElsewhere = (pid, id) => db.prepare("SELECT COALESCE(SUM(c.qty), 0) n FROM project_cable_plan c JOIN projects p ON p.id = c.project_id WHERE c.item_id = ? AND c.project_id != ? AND p.deleted_at IS NULL AND COALESCE(p.status, '') NOT IN ('done', 'abgeschlossen', 'archived')").get(id, pid).n;
  const list = pid => {
    const rows = db.prepare('SELECT c.item_id, c.qty, i.* FROM project_cable_plan c JOIN cable_items i ON i.id = c.item_id WHERE c.project_id = ? ORDER BY i.kind COLLATE NOCASE, COALESCE(i.length_m, 0)').all(pid);
    return rows.map(r => { const stock = stockOf(r.item_id), taken = takenOf(pid, r.item_id), other = plannedElsewhere(pid, r.item_id);
      return { item_id: r.item_id, label: label(r), qty: r.qty, taken, stock, other, short: Math.max(0, r.qty + other - (stock + taken)) }; });
  };
  app.get('/api/project-cables/:pid', wrap((req, res) => { need(req.params.pid);
    const items = db.prepare('SELECT * FROM cable_items WHERE archived = 0 ORDER BY kind COLLATE NOCASE, variant COLLATE NOCASE, COALESCE(length_m, 0)').all().map(i => ({ id: i.id, label: label(i), kind: i.kind, cls: i.class, stock: stockOf(i.id) }));
    const packs = db.prepare('SELECT * FROM cable_packs ORDER BY name COLLATE NOCASE').all().map(p => ({ id: p.id, name: p.name, n: db.prepare('SELECT COALESCE(SUM(qty),0) n FROM cable_pack_lines WHERE pack_id = ?').get(p.id).n }));
    res.json({ plan: list(req.params.pid), items, packs }); }));
  app.put('/api/project-cables/:pid/item/:iid', wrap((req, res) => { need(req.params.pid);
    if (!db.prepare('SELECT 1 FROM cable_items WHERE id = ?').get(req.params.iid)) bad('Kabel nicht gefunden', 404);
    const q = Math.max(0, Math.min(9999, parseInt((req.body || {}).qty, 10) || 0));
    if (q) db.prepare('INSERT INTO project_cable_plan (project_id, item_id, qty) VALUES (?,?,?) ON CONFLICT(project_id, item_id) DO UPDATE SET qty = excluded.qty').run(req.params.pid, req.params.iid, q);
    else db.prepare('DELETE FROM project_cable_plan WHERE project_id = ? AND item_id = ?').run(req.params.pid, req.params.iid);
    res.json({ plan: list(req.params.pid) }); }));
  app.post('/api/project-cables/:pid/pack/:packId', wrap((req, res) => { need(req.params.pid);
    db.prepare('SELECT item_id, qty FROM cable_pack_lines WHERE pack_id = ?').all(req.params.packId).forEach(l =>
      db.prepare('INSERT INTO project_cable_plan (project_id, item_id, qty) VALUES (?,?,?) ON CONFLICT(project_id, item_id) DO UPDATE SET qty = qty + excluded.qty').run(req.params.pid, l.item_id, l.qty));
    res.json({ plan: list(req.params.pid) }); }));
}
module.exports = { register };
