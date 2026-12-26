// ═══════════════════════════════════════════════════════════════════════════════
// Prüfungen mit Frist (seit 3.411.13), z. B. DGUV V3 oder Anschlagmittel. Ein Prüfplan hat Name und Abstand in Monaten und
// gilt für einzelne Artikel und/oder ganze Kategorien (neue Artikel der Kategorie kommen von selbst dazu).
// Das Protokoll bleibt erhalten, auch wenn Plan oder Artikel gelöscht werden. Fachlich prüft und entscheidet immer ein Mensch.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto');
const uuid = () => crypto.randomUUID(), now = () => new Date().toISOString(), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const today = () => new Date().toLocaleDateString('sv-SE'), de = d => d.split('-').reverse().join('.');
const err = (m, status = 400) => Object.assign(new Error(m), { status });
const SOON = 30;
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
// 31.08. + 6 Monate = 28.02. (nicht 03.03.)
function addMonths(d, n) {
  const [y, m, t] = d.split('-').map(Number), k = y * 12 + m - 1 + n, yy = Math.floor(k / 12), mm = k % 12, last = new Date(yy, mm + 1, 0).getDate();
  return `${yy}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(t, last)).padStart(2, '0')}`;
}
const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && addDays(d, 0) === d;

function ensureSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS check_plans (id TEXT PRIMARY KEY, name TEXT NOT NULL, months INTEGER NOT NULL, categories_json TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS check_items (plan_id TEXT NOT NULL, item_id TEXT NOT NULL, last_at TEXT, next_at TEXT, removed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (plan_id, item_id));
    CREATE INDEX IF NOT EXISTS idx_check_items_item ON check_items(item_id);
    CREATE TABLE IF NOT EXISTS check_log (id TEXT PRIMARY KEY, plan_id TEXT, plan_name TEXT, item_id TEXT, item_name TEXT, at TEXT NOT NULL, result TEXT NOT NULL, note TEXT, user_id TEXT, user_name TEXT, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_check_log_item ON check_log(item_id, at);`);
}
const cats = p => { try { return JSON.parse(p.categories_json || '[]'); } catch (e) { return []; } };
// Artikel aus den gewählten Kategorien (samt Unterkategorien) ergänzen; wer herausgenommen wurde, bleibt draußen
function syncCategories(db) {
  const ins = db.prepare(`INSERT OR IGNORE INTO check_items (plan_id, item_id) SELECT ?, i.id FROM items i LEFT JOIN categories c ON c.id = i.category_id
    WHERE i.deleted_at IS NULL AND COALESCE(i.is_external, 0) = 0 AND (c.id = ? OR c.parent_id = ?)`);
  db.prepare('SELECT id, categories_json FROM check_plans').all().forEach(p => cats(p).forEach(c => ins.run(p.id, c, c)));
}
const SEL = `SELECT ci.plan_id, p.name AS plan, p.months, ci.item_id, ci.last_at, ci.next_at, i.name, i.serial_number, i.unit_label, i.image_path, i.bulk, i.qty_total, i.condition, i.checked_out_by, l.name AS location_name, c.name AS case_name
  FROM check_items ci JOIN check_plans p ON p.id = ci.plan_id JOIN items i ON i.id = ci.item_id LEFT JOIN locations l ON l.id = i.location_id LEFT JOIN cases c ON c.id = i.case_id
  WHERE ci.removed = 0 AND i.deleted_at IS NULL`;
function list(db, itemId) {
  const t = today(), s = addDays(t, SOON);
  return db.prepare(`${SEL} ${itemId ? 'AND ci.item_id = ?' : ''} ORDER BY ci.next_at IS NULL, ci.next_at, i.name COLLATE NOCASE`).all(...(itemId ? [itemId] : []))
    .map(r => ({ ...r, state: !r.next_at ? 'never' : r.next_at < t ? 'late' : r.next_at <= s ? 'soon' : 'ok' }));
}
// Abgelaufene Prüfungen an einem Stichtag (Standard heute). Nie geprüfte zählen hier nicht, sonst blockiert ein frisch angelegter Plan das ganze Lager.
function late(db, ids, onDay) {
  const t = onDay && onDay > today() ? onDay : today(), q = db.prepare(`SELECT p.name AS plan, ci.next_at, i.name, ci.item_id FROM check_items ci JOIN check_plans p ON p.id = ci.plan_id JOIN items i ON i.id = ci.item_id WHERE ci.item_id = ? AND ci.removed = 0 AND ci.next_at < ? ORDER BY ci.next_at`);
  return ids.flatMap(id => q.all(id, t)).map(r => ({ ...r, label: `Prüfung „${r.plan}“ ${r.next_at < today() ? 'überfällig seit' : 'läuft ab am'} ${de(r.next_at)}` }));
}

function register(app, { getDb, logger }) {
  ensureSchema(getDb());
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Prüfung] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const plan = (db, id) => { const p = db.prepare('SELECT * FROM check_plans WHERE id = ?').get(id); if (!p) throw err('Prüfplan nicht gefunden', 404); return p; };
  const uid = req => (req.user && (req.user.userId || req.user.id)) || null;
  const day = v => { const d = String(v || ''); if (!validDay(d)) throw err('Bitte ein gültiges Datum angeben.'); if (d > today()) throw err('Das Prüfdatum liegt in der Zukunft.'); return d; };
  function body(b) {
    const name = cut(b.name, 80), months = parseInt(b.months, 10);
    if (!name) throw err('Bitte einen Namen angeben.'); if (!(months >= 1 && months <= 120)) throw err('Der Abstand muss zwischen 1 und 120 Monaten liegen.');
    return { name, months, categories: JSON.stringify((Array.isArray(b.categories) ? b.categories : []).map(String).slice(0, 200)) };
  }
  const add = (db, id, ids) => { const q = db.prepare('INSERT INTO check_items (plan_id, item_id) SELECT ?, id FROM items WHERE id = ? AND deleted_at IS NULL ON CONFLICT(plan_id, item_id) DO UPDATE SET removed = 0'); (Array.isArray(ids) ? ids : []).slice(0, 5000).forEach(i => q.run(id, String(i))); };

  app.get('/api/checks', wrap((req, res, db) => {
    db.transaction(() => syncCategories(db))();
    const item = req.query.item_id ? String(req.query.item_id) : null, rows = list(db, item);
    if (item) return res.json({ rows, log: db.prepare('SELECT * FROM check_log WHERE item_id = ? ORDER BY at DESC, created_at DESC LIMIT 50').all(item) });
    res.json({ rows, plans: db.prepare('SELECT * FROM check_plans ORDER BY name COLLATE NOCASE').all().map(p => ({ id: p.id, name: p.name, months: p.months, categories: cats(p), count: rows.filter(r => r.plan_id === p.id).length })) });
  }));
  app.get('/api/checks/log', wrap((req, res, db) => res.json({ log: db.prepare('SELECT * FROM check_log ORDER BY at DESC, created_at DESC LIMIT 2000').all() })));
  app.post('/api/checks/plans', wrap((req, res, db) => {
    const b = req.body || {}, v = body(b), id = uuid(), last = b.last_at ? day(b.last_at) : null;
    db.transaction(() => {
      db.prepare('INSERT INTO check_plans (id, name, months, categories_json, created_at) VALUES (?,?,?,?,?)').run(id, v.name, v.months, v.categories, now());
      add(db, id, b.item_ids); syncCategories(db);
      if (last) db.prepare('UPDATE check_items SET last_at = ?, next_at = ? WHERE plan_id = ?').run(last, addMonths(last, v.months), id);
    })();
    logger.info(`[Prüfung] Plan angelegt: ${v.name}`); res.json({ success: true, id });
  }));
  app.put('/api/checks/plans/:id', wrap((req, res, db) => {
    const p = plan(db, req.params.id), v = body(req.body || {});
    db.transaction(() => {
      db.prepare('UPDATE check_plans SET name = ?, months = ?, categories_json = ? WHERE id = ?').run(v.name, v.months, v.categories, p.id);
      if (v.months !== p.months) db.prepare('SELECT item_id, last_at FROM check_items WHERE plan_id = ? AND last_at IS NOT NULL').all(p.id).forEach(r => db.prepare('UPDATE check_items SET next_at = ? WHERE plan_id = ? AND item_id = ?').run(addMonths(r.last_at, v.months), p.id, r.item_id));
      add(db, p.id, (req.body || {}).item_ids); syncCategories(db);
    })();
    res.json({ success: true });
  }));
  app.delete('/api/checks/plans/:id', wrap((req, res, db) => {
    const p = plan(db, req.params.id);
    db.transaction(() => { db.prepare('DELETE FROM check_items WHERE plan_id = ?').run(p.id); db.prepare('DELETE FROM check_plans WHERE id = ?').run(p.id); })();
    logger.info(`[Prüfung] Plan gelöscht: ${p.name}`); res.json({ success: true });
  }));
  app.post('/api/checks/remove', wrap((req, res, db) => {
    const q = db.prepare('UPDATE check_items SET removed = 1 WHERE plan_id = ? AND item_id = ?');
    db.transaction(() => ((req.body || {}).entries || []).slice(0, 5000).forEach(e => q.run(String(e.plan_id), String(e.item_id))))(); res.json({ success: true });
  }));
  // Prüfung eintragen: bestanden setzt die nächste Frist, nicht bestanden meldet den Artikel als defekt (Frist bleibt offen)
  app.post('/api/checks/done', wrap((req, res, db) => {
    const b = req.body || {}, at = day(b.at || today()), ok = b.result === 'ok', note = cut(b.note, 500), entries = Array.isArray(b.entries) ? b.entries.slice(0, 5000) : [];
    if (!ok && b.result !== 'fail') throw err('Ungültiges Ergebnis'); if (!entries.length) throw err('Bitte mindestens einen Artikel wählen.');
    const who = uid(req), nm = (db.prepare('SELECT name FROM users WHERE id = ?').get(who) || {}).name || null, reported = new Set();
    db.transaction(() => entries.forEach(e => {
      const p = plan(db, String(e.plan_id)), r = db.prepare(`SELECT ci.last_at, i.name, i.bulk, i.unit_label, i.serial_number FROM check_items ci JOIN items i ON i.id = ci.item_id WHERE ci.plan_id = ? AND ci.item_id = ? AND ci.removed = 0 AND i.deleted_at IS NULL`).get(p.id, String(e.item_id));
      if (!r) throw err('Artikel gehört nicht zu diesem Prüfplan', 404);
      db.prepare('INSERT INTO check_log (id, plan_id, plan_name, item_id, item_name, at, result, note, user_id, user_name, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(uuid(), p.id, p.name, String(e.item_id), [r.name, r.unit_label, r.serial_number && 'SN ' + r.serial_number].filter(Boolean).join(' · '), at, ok ? 'ok' : 'fail', note || null, who, nm, now());
      if (ok) { if (!r.last_at || at >= r.last_at) db.prepare('UPDATE check_items SET last_at = ?, next_at = ? WHERE plan_id = ? AND item_id = ?').run(at, addMonths(at, p.months), p.id, String(e.item_id)); }
      else if (!reported.has(e.item_id)) { reported.add(e.item_id); require('./repairs').report(db, String(e.item_id), { note: `Prüfung „${p.name}“ nicht bestanden${note ? ': ' + note : ''}`, qty: b.qty, user_id: who }); }
    }))();
    logger.info(`[Prüfung] ${entries.length} × ${ok ? 'bestanden' : 'nicht bestanden'} (${nm || '?'})`); res.json({ success: true, count: entries.length });
  }));
}
module.exports = { register, ensureSchema, syncCategories, list, late, addMonths, addDays, today, de };
