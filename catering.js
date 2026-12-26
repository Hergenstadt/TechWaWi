'use strict';
// Crew-Verpflegung: Wünsche sammeln, Einkauf verteilen, Ausstattung vor Ort festhalten, Auslagen abrechnen.
const crypto = require('crypto');

const CATS = ['Frühstück', 'Mittag/Abend', 'Snacks', 'Getränke', 'Haushalt', 'Sonstiges'];
const STATUS = ['wunsch', 'einkauf', 'gekauft'];

function register(app, { getDb, logger }) {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS cater_items (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, qty TEXT, cat TEXT NOT NULL DEFAULT 'Sonstiges',
      status TEXT NOT NULL DEFAULT 'wunsch', votes TEXT NOT NULL DEFAULT '[]',
      buyer_id TEXT, buyer_name TEXT, price_cents INTEGER, note TEXT,
      created_by TEXT, created_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, bought_at DATETIME
    );
    CREATE INDEX IF NOT EXISTS idx_cater_project ON cater_items(project_id, status);
    CREATE TABLE IF NOT EXISTS cater_cfg (project_id TEXT PRIMARY KEY, persons INTEGER NOT NULL DEFAULT 0, gear TEXT NOT NULL DEFAULT '{}');
  `);
  const bad = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error(`[Catering] ${req.method} ${req.originalUrl}`, e); res.status(500).json({ error: 'Interner Fehler: ' + e.message }); } };
  const me = req => ({ id: String(req.user.userId || req.user.id), name: req.user.name });
  const txt = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
  const cents = v => { if (v === '' || v == null) return null; const x = Math.round(parseFloat(String(v).replace(',', '.')) * 100); return isNaN(x) || x < 0 ? null : Math.min(x, 10000000); };
  const dto = r => ({ ...r, votes: JSON.parse(r.votes || '[]') });

  function need(pid) {
    const db = getDb();
    if (!db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) bad('Projekt nicht gefunden', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'catering'").get(pid);
    if (!m || m.removed) bad('Die Crew-Verpflegung ist in diesem Projekt nicht aktiviert.');
  }
  const cfgOf = pid => { const r = getDb().prepare('SELECT * FROM cater_cfg WHERE project_id = ?').get(pid); return { persons: r ? r.persons : 0, gear: r ? JSON.parse(r.gear || '{}') : {} }; };

  app.get('/api/catering/:pid', wrap((req, res) => {
    need(req.params.pid);
    const items = getDb().prepare('SELECT * FROM cater_items WHERE project_id = ? ORDER BY created_at').all(req.params.pid).map(dto);
    res.json({ items, cfg: cfgOf(req.params.pid), cats: CATS, me: me(req) });
  }));

  app.post('/api/catering/:pid/items', wrap((req, res) => {
    need(req.params.pid); const b = req.body || {}, u = me(req), name = txt(b.name, 120);
    if (!name) bad('Bitte einen Namen eintragen.');
    const status = STATUS.includes(b.status) ? b.status : 'wunsch', id = crypto.randomUUID();
    getDb().prepare('INSERT INTO cater_items (id, project_id, name, qty, cat, status, votes, buyer_id, buyer_name, price_cents, note, created_by, created_name, bought_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, req.params.pid, name, txt(b.qty, 40) || null, CATS.includes(b.cat) ? b.cat : 'Sonstiges', status, JSON.stringify(status === 'wunsch' ? [u.id] : []),
        status === 'gekauft' ? u.id : null, status === 'gekauft' ? u.name : null, cents(b.price), txt(b.note, 300) || null, u.id, u.name, status === 'gekauft' ? new Date().toISOString() : null);
    res.json({ item: dto(getDb().prepare('SELECT * FROM cater_items WHERE id = ?').get(id)) });
  }));

  const itemOf = id => { const r = getDb().prepare('SELECT * FROM cater_items WHERE id = ?').get(id); if (!r) bad('Eintrag nicht gefunden', 404); return r; };

  app.put('/api/catering/items/:id', wrap((req, res) => {
    const db = getDb(), r = itemOf(req.params.id); need(r.project_id); const b = req.body || {}, u = me(req);
    const name = b.name !== undefined ? txt(b.name, 120) : r.name; if (!name) bad('Bitte einen Namen eintragen.');
    const status = b.status !== undefined ? (STATUS.includes(b.status) ? b.status : r.status) : r.status;
    let buyer_id = r.buyer_id, buyer_name = r.buyer_name, bought_at = r.bought_at;
    if (b.buyer !== undefined) { // 'me' übernimmt den Einkauf, '' gibt ihn frei
      if (b.buyer === 'me') { buyer_id = u.id; buyer_name = u.name; } else if (!b.buyer) { buyer_id = null; buyer_name = null; }
      else { const t = db.prepare('SELECT id, name FROM users WHERE id = ?').get(String(b.buyer)); if (t) { buyer_id = String(t.id); buyer_name = t.name; } }
    }
    if (status === 'gekauft' && !buyer_id) { buyer_id = u.id; buyer_name = u.name; }
    if (status === 'gekauft' && r.status !== 'gekauft') bought_at = new Date().toISOString();
    if (status !== 'gekauft') bought_at = null;
    db.prepare('UPDATE cater_items SET name=?, qty=?, cat=?, status=?, buyer_id=?, buyer_name=?, price_cents=?, note=?, bought_at=? WHERE id=?')
      .run(name, b.qty !== undefined ? (txt(b.qty, 40) || null) : r.qty, b.cat !== undefined && CATS.includes(b.cat) ? b.cat : r.cat, status, buyer_id, buyer_name,
        b.price !== undefined ? cents(b.price) : r.price_cents, b.note !== undefined ? (txt(b.note, 300) || null) : r.note, bought_at, r.id);
    res.json({ item: dto(db.prepare('SELECT * FROM cater_items WHERE id = ?').get(r.id)) });
  }));

  app.post('/api/catering/items/:id/vote', wrap((req, res) => {
    const db = getDb(), r = itemOf(req.params.id); need(r.project_id); const u = me(req), v = JSON.parse(r.votes || '[]'), i = v.indexOf(u.id);
    if (i >= 0) v.splice(i, 1); else v.push(u.id);
    db.prepare('UPDATE cater_items SET votes = ? WHERE id = ?').run(JSON.stringify(v), r.id);
    res.json({ item: dto(db.prepare('SELECT * FROM cater_items WHERE id = ?').get(r.id)) });
  }));

  app.delete('/api/catering/items/:id', wrap((req, res) => {
    const r = itemOf(req.params.id); need(r.project_id);
    getDb().prepare('DELETE FROM cater_items WHERE id = ?').run(r.id); res.json({ ok: true });
  }));

  // Personenzahl und Ausstattung (gear: { schluessel: 'ort' | 'mit' })
  app.put('/api/catering/:pid/cfg', wrap((req, res) => {
    need(req.params.pid); const b = req.body || {}, cur = cfgOf(req.params.pid);
    const persons = b.persons !== undefined ? Math.max(0, Math.min(999, parseInt(b.persons, 10) || 0)) : cur.persons;
    let gear = cur.gear; if (b.gear && typeof b.gear === 'object') { gear = {}; Object.keys(b.gear).slice(0, 40).forEach(k => { const v = b.gear[k]; if (v === 'ort' || v === 'mit') gear[txt(k, 40)] = v; }); }
    getDb().prepare('INSERT INTO cater_cfg (project_id, persons, gear) VALUES (?,?,?) ON CONFLICT(project_id) DO UPDATE SET persons=excluded.persons, gear=excluded.gear').run(req.params.pid, persons, JSON.stringify(gear));
    res.json({ cfg: cfgOf(req.params.pid) });
  }));
}
module.exports = { register };
