'use strict';
// Abwesenheiten: Urlaub oder „nicht verfügbar“ je Person, projektübergreifend.
// Zuordnung zu Personen im Schichtplan über Personenstamm (people) oder gleichen Namen.
const crypto = require('crypto');

const KINDS = ['Urlaub', 'Nicht verfügbar', 'Sonstiges'];
const nkey = n => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');

function register(app, { getDb, logger }) {
  const db = getDb();
  db.exec(`CREATE TABLE IF NOT EXISTS absences (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, people_id TEXT, d_from TEXT NOT NULL, d_to TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'Urlaub', note TEXT, created_by TEXT, created_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_abs_key ON absences(name_key, d_from);`);
  const bad = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error(`[Abwesenheit] ${req.method} ${req.path}: ${e.message}`); res.status(500).json({ error: 'Serverfehler' }); } };
  const txt = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
  const has = t => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
  const input = b => {
    const name = txt(b.name, 80); if (!name) bad('Bitte einen Namen eintragen.');
    if (!isDay(b.d_from)) bad('Bitte ein Startdatum wählen.');
    const to = isDay(b.d_to) ? b.d_to : b.d_from; if (to < b.d_from) bad('Das Ende liegt vor dem Anfang.');
    const pid = b.people_id && has('people') && db.prepare('SELECT 1 FROM people WHERE id = ?').get(String(b.people_id)) ? String(b.people_id) : null;
    return { name, name_key: nkey(name), people_id: pid, d_from: b.d_from, d_to: to, kind: KINDS.includes(b.kind) ? b.kind : 'Urlaub', note: txt(b.note, 300) || null };
  };

  app.get('/api/absences', wrap((req, res) => {
    const from = isDay(req.query.from) ? req.query.from : new Date(Date.now() - 864e5 * 31).toISOString().slice(0, 10);
    const to = isDay(req.query.to) ? req.query.to : '9999-12-31';
    const names = new Set(db.prepare('SELECT name FROM users').all().map(u => u.name).filter(Boolean));
    if (has('people')) db.prepare('SELECT name FROM people ORDER BY updated_at DESC LIMIT 300').all().forEach(p => names.add(p.name));
    res.json({ absences: db.prepare('SELECT * FROM absences WHERE d_to >= ? AND d_from <= ? ORDER BY d_from, name COLLATE NOCASE').all(from, to), kinds: KINDS, names: [...names].sort((a, b) => a.localeCompare(b, 'de')) });
  }));
  app.post('/api/absences', wrap((req, res) => {
    const f = input(req.body || {}), id = crypto.randomUUID();
    db.prepare('INSERT INTO absences (id, name, name_key, people_id, d_from, d_to, kind, note, created_by, created_name) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(id, f.name, f.name_key, f.people_id, f.d_from, f.d_to, f.kind, f.note, String(req.user.userId || req.user.id || ''), req.user.name || '');
    res.json({ id });
  }));
  app.put('/api/absences/:id', wrap((req, res) => {
    if (!db.prepare('SELECT 1 FROM absences WHERE id = ?').get(req.params.id)) bad('Eintrag nicht gefunden', 404);
    const f = input(req.body || {});
    db.prepare('UPDATE absences SET name=?, name_key=?, people_id=?, d_from=?, d_to=?, kind=?, note=? WHERE id=?').run(f.name, f.name_key, f.people_id, f.d_from, f.d_to, f.kind, f.note, req.params.id);
    res.json({ ok: true });
  }));
  app.delete('/api/absences/:id', wrap((req, res) => { db.prepare('DELETE FROM absences WHERE id = ?').run(req.params.id); res.json({ ok: true }); }));

  // Für den Schichtplan: Abwesenheiten der Projektpersonen, Schlüssel = event_persons.id
  app.get('/api/absences/project/:pid', wrap((req, res) => {
    const out = {};
    if (!has('event_persons')) return res.json({ byPerson: out });
    const persons = db.prepare('SELECT id, name, global_id FROM event_persons WHERE project_id = ?').all(req.params.pid);
    const all = db.prepare("SELECT name_key, people_id, d_from, d_to, kind FROM absences WHERE d_to >= date('now', '-60 day')").all();
    persons.forEach(p => {
      const k = nkey(p.name), hit = all.filter(a => (p.global_id && a.people_id === p.global_id) || a.name_key === k).map(a => ({ from: a.d_from, to: a.d_to, kind: a.kind }));
      if (hit.length) out[p.id] = hit;
    });
    res.json({ byPerson: out });
  }));
}
module.exports = { register, KINDS };
