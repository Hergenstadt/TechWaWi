'use strict';
// Zeiterfassung (seit 3.131): Stempeluhr und Nachträge pro Projekt, Auswertung pro Person.
// Zeiten liegen als UTC-Zeitpunkte in der Datenbank; Tage, Wochen und Monate bildet die Oberfläche in der Ortszeit.
const crypto = require('crypto');

const KINDS = ['Aufbau', 'Abbau', 'Show', 'Fahrt', 'Planung', 'Sonstiges'];
const MAX_MIN = 24 * 60;

function register(app, { getDb, logger }) {
  const db0 = getDb();
  db0.exec(`
    CREATE TABLE IF NOT EXISTS time_entries (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL, user_name TEXT,
      kind TEXT NOT NULL DEFAULT 'Sonstiges',
      start_at TEXT NOT NULL,           -- ISO, UTC
      end_at TEXT,                      -- NULL = läuft
      break_min INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME
    );
    CREATE INDEX IF NOT EXISTS idx_time_project ON time_entries(project_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_time_user ON time_entries(user_id, start_at);
    CREATE TABLE IF NOT EXISTS time_rates (user_id TEXT PRIMARY KEY, rate_cents INTEGER NOT NULL);
  `);

  const bad = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
  const wrap = (fn) => (req, res) => {
    try { fn(req, res); } catch (e) {
      if (e.status) return res.status(e.status).json({ error: e.message });
      logger.error(`[Zeit] ${req.method} ${req.originalUrl}`, e);
      res.status(500).json({ error: 'Interner Fehler: ' + e.message });
    }
  };
  const isAdmin = (req) => req.user && req.user.role === 'admin';
  const me = (req) => ({ id: req.user.userId || req.user.id, name: req.user.name });
  const nowIso = () => new Date().toISOString();
  const parse = (s) => { const t = Date.parse(s); return isNaN(t) ? null : t; };
  const iso = (s) => { const t = parse(s); return t === null ? null : new Date(t).toISOString(); };

  function needModule(db, pid) {
    const p = db.prepare('SELECT id FROM projects WHERE id = ?').get(pid);
    if (!p) bad('Projekt nicht gefunden', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'time'").get(pid);
    if (!m || m.removed) bad('Die Zeiterfassung ist in diesem Projekt nicht aktiviert.');
  }
  const minutes = (e) => e.end_at ? Math.max(0, Math.round((Date.parse(e.end_at) - Date.parse(e.start_at)) / 60000) - (e.break_min || 0)) : null;
  const dto = (e) => ({ ...e, minutes: minutes(e), running: !e.end_at });
  const kindOf = (k) => (KINDS.includes(k) ? k : 'Sonstiges');

  function stopRunning(db, userId, at) {
    const r = db.prepare('SELECT * FROM time_entries WHERE user_id = ? AND end_at IS NULL').all(userId);
    r.forEach(e => {
      let end = at || nowIso();
      if (Date.parse(end) <= Date.parse(e.start_at)) end = new Date(Date.parse(e.start_at) + 60000).toISOString();
      db.prepare('UPDATE time_entries SET end_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(end, e.id);
    });
    return r.length;
  }

  function checkTimes(start, end, brk) {
    const s = parse(start), e = parse(end);
    if (s === null || e === null) bad('Bitte Beginn und Ende angeben.');
    if (e <= s) bad('Das Ende muss nach dem Beginn liegen.');
    const span = Math.round((e - s) / 60000);
    if (span > MAX_MIN) bad('Ein Eintrag darf höchstens 24 Stunden lang sein.');
    const b = Math.max(0, parseInt(brk, 10) || 0);
    if (b >= span) bad('Die Pause ist länger als der Eintrag.');
    if (e > Date.now() + 3600000) bad('Das Ende liegt in der Zukunft.');
    return b;
  }

  // Wer andere Personen sieht: Admins alles, sonst nur eigene Zeiten (und im Projekt die der Kollegen)
  app.get('/api/time/entries', wrap((req, res) => {
    const db = getDb();
    const q = req.query;
    const where = [], args = [];
    if (q.project_id) { where.push('t.project_id = ?'); args.push(String(q.project_id)); }
    if (q.user_id) { where.push('t.user_id = ?'); args.push(String(q.user_id)); }
    if (!isAdmin(req) && !q.project_id) { where.push('t.user_id = ?'); args.push(me(req).id); }
    if (q.from && iso(q.from)) { where.push('t.start_at >= ?'); args.push(iso(q.from)); }
    if (q.to && iso(q.to)) { where.push('t.start_at < ?'); args.push(iso(q.to)); }
    const rows = db.prepare(`SELECT t.*, p.name AS project_name FROM time_entries t LEFT JOIN projects p ON p.id = t.project_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.start_at DESC LIMIT 5000`).all(...args);
    const out = { entries: rows.map(dto), kinds: KINDS, me: me(req) };
    if (isAdmin(req)) out.rates = Object.fromEntries(db.prepare('SELECT user_id, rate_cents FROM time_rates').all().map(r => [r.user_id, r.rate_cents]));
    res.json(out);
  }));

  app.get('/api/time/running', wrap((req, res) => {
    const db = getDb();
    const e = db.prepare('SELECT t.*, p.name AS project_name FROM time_entries t LEFT JOIN projects p ON p.id = t.project_id WHERE t.user_id = ? AND t.end_at IS NULL').get(me(req).id);
    res.json({ running: e ? dto(e) : null });
  }));

  // Projekte, in denen die Zeiterfassung aktiv ist (für die Auswahl auf der Zeiten-Seite)
  app.get('/api/time/projects', wrap((req, res) => {
    const db = getDb();
    res.json(db.prepare(`SELECT p.id, p.name, p.status FROM projects p JOIN project_modules m ON m.project_id = p.id AND m.module = 'time' AND m.removed = 0
      ORDER BY p.name COLLATE NOCASE`).all());
  }));

  app.post('/api/time/start', wrap((req, res) => {
    const db = getDb();
    const b = req.body || {};
    needModule(db, b.project_id);
    const u = me(req);
    const stopped = stopRunning(db, u.id);
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO time_entries (id, project_id, user_id, user_name, kind, start_at, note) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, b.project_id, u.id, u.name, kindOf(b.kind), nowIso(), b.note ? String(b.note).slice(0, 300) : null);
    res.json({ entry: dto(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id)), stopped });
  }));

  app.post('/api/time/stop', wrap((req, res) => {
    const db = getDb();
    const u = me(req);
    const e = db.prepare('SELECT * FROM time_entries WHERE user_id = ? AND end_at IS NULL').get(u.id);
    if (!e) bad('Es läuft keine Zeit.', 404);
    const brk = req.body && req.body.break_min != null ? Math.max(0, parseInt(req.body.break_min, 10) || 0) : 0;
    stopRunning(db, u.id);
    if (brk) db.prepare('UPDATE time_entries SET break_min = ? WHERE id = ?').run(brk, e.id);
    res.json({ entry: dto(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(e.id)) });
  }));

  app.post('/api/time/entries', wrap((req, res) => {
    const db = getDb();
    const b = req.body || {};
    needModule(db, b.project_id);
    const brk = checkTimes(b.start, b.end, b.break_min);
    let u = me(req);
    if (b.user_id && b.user_id !== u.id) {
      if (!isAdmin(req)) bad('Nur Admins tragen Zeiten für andere ein.', 403);
      const t = db.prepare('SELECT id, name FROM users WHERE id = ?').get(b.user_id);
      if (!t) bad('Person nicht gefunden', 404);
      u = t;
    }
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO time_entries (id, project_id, user_id, user_name, kind, start_at, end_at, break_min, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, b.project_id, u.id, u.name, kindOf(b.kind), iso(b.start), iso(b.end), brk, b.note ? String(b.note).slice(0, 300) : null);
    res.json({ entry: dto(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id)) });
  }));

  const own = (req, id) => {
    const e = getDb().prepare('SELECT * FROM time_entries WHERE id = ?').get(id);
    if (!e) bad('Eintrag nicht gefunden', 404);
    if (!isAdmin(req) && e.user_id !== me(req).id) bad('Du kannst nur deine eigenen Zeiten ändern.', 403);
    return e;
  };

  app.put('/api/time/entries/:id', wrap((req, res) => {
    const db = getDb();
    const e = own(req, req.params.id);
    const b = req.body || {};
    const start = b.start || e.start_at, end = b.end || e.end_at;
    const brk = checkTimes(start, end, b.break_min != null ? b.break_min : e.break_min);
    db.prepare('UPDATE time_entries SET kind = ?, start_at = ?, end_at = ?, break_min = ?, note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(kindOf(b.kind || e.kind), iso(start), iso(end), brk, b.note !== undefined ? (b.note ? String(b.note).slice(0, 300) : null) : e.note, e.id);
    res.json({ entry: dto(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(e.id)) });
  }));

  app.delete('/api/time/entries/:id', wrap((req, res) => {
    const e = own(req, req.params.id);
    getDb().prepare('DELETE FROM time_entries WHERE id = ?').run(e.id);
    res.json({ ok: true });
  }));

  // Stundensätze (Kosten): nur Admin
  app.get('/api/time/people', wrap((req, res) => {
    if (!isAdmin(req)) bad('Nur für Admins.', 403);
    const db = getDb();
    const rates = Object.fromEntries(db.prepare('SELECT user_id, rate_cents FROM time_rates').all().map(r => [r.user_id, r.rate_cents]));
    res.json(db.prepare('SELECT id, name FROM users ORDER BY name COLLATE NOCASE').all().map(u => ({ ...u, rate_cents: rates[u.id] || 0 })));
  }));
  app.put('/api/time/rates', wrap((req, res) => {
    if (!isAdmin(req)) bad('Nur für Admins.', 403);
    const db = getDb();
    const r = (req.body && req.body.rates) || {};
    Object.keys(r).forEach(uid => {
      const c = Math.round(Number(r[uid]) || 0);
      if (c < 0 || c > 100000000) bad('Ungültiger Stundensatz.');
      if (c) db.prepare('INSERT INTO time_rates (user_id, rate_cents) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET rate_cents = excluded.rate_cents').run(uid, c);
      else db.prepare('DELETE FROM time_rates WHERE user_id = ?').run(uid);
    });
    res.json({ ok: true });
  }));
}

module.exports = { register, KINDS };
