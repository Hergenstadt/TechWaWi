// ═══════════════════════════════════════════════════════════════════════════════
// Aufgaben je Projekt (seit 3.411.16): genau eine verantwortliche Person, ein Datum. Aus wenigen Eckdaten entstehen Fristen rückwärts
// vom Veranstaltungstag. Gesetzliche Fristen und Richtwerte sind getrennt gekennzeichnet, jede Gemeinde kann abweichen.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'); const { addDays, today } = require('./checks');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), now = () => new Date().toISOString();
const STAND = 'Stand Dezember 2026';
// d = Tage vor (+) oder nach (−) der Veranstaltung; law = feste Frist mit Quelle, sonst Richtwert
const RULES = [
  { k: 'anmelden', on: 'public', d: 84, d1: 168, t: 'Veranstaltung bei der Gemeinde anmelden', n: 'Städte nennen meist drei Monate, bei der ersten Veranstaltung sechs. Frag früh nach dem Merkblatt deiner Gemeinde.' },
  { k: 'versicherung', on: 'public', d: 56, t: 'Veranstalterhaftpflicht klären', n: 'Wer ist Veranstalter, und deckt dessen Versicherung Aufbau, Technik und Gäste ab?' },
  { k: 'strasse', on: 'street', d: 56, t: 'Straßensperrung beantragen (verkehrsrechtliche Anordnung)', n: 'Mit Sperr- und Umleitungsplan. Die Vorlaufzeit legt die Verkehrsbehörde fest, von zwei Wochen bis zu mehreren Monaten.' },
  { k: 'bauhof', on: 'street', d: 56, t: 'Absperrmaterial beim Bauhof anfragen', n: '' },
  { k: 'zelt1', on: 'tent', d: 42, t: 'Prüfbuch für Zelt oder Bühne anfordern', n: 'Zelt, Bühne und Tribüne können Fliegende Bauten sein (§ 69 LBO Baden-Württemberg).' },
  { k: 'zelt2', on: 'tent', d: 28, t: 'Aufstellung bei der Baurechtsbehörde anzeigen, Abnahme abstimmen', n: 'Ob eine Gebrauchsabnahme nötig ist, entscheidet die Behörde. Sie muss vor der ersten Nutzung erledigt sein.' },
  { k: 'ausschank', on: 'alcohol', d: 14, law: '§ 2 Abs. 2 LGastG', t: 'Ausschank bei der Gemeinde anzeigen', n: 'Baden-Württemberg: spätestens zwei Wochen vorher, für Vereine nur bei Alkohol. In anderen Ländern kann eine Gestattung nötig sein.' },
  { k: 'essen', on: 'food', d: 28, t: 'Lebensmittelüberwachung informieren', n: 'Mit Standliste und Speisen. Hygieneregeln und Allergene mit den Ständen klären.' },
  { k: 'gema', on: 'music', d: 14, t: 'Musik bei der GEMA anmelden', n: 'Muss vor der Veranstaltung passieren, zuständig ist der Veranstalter.' },
  { k: 'setlist', on: 'live', d: -42, law: 'GEMA', t: 'Setliste bei der GEMA einreichen', n: 'Bei Livemusik spätestens sechs Wochen nach der Veranstaltung.' },
  { k: 'feuerwerk', on: 'fire', d: 14, law: '§ 23 Abs. 3 1. SprengV', t: 'Feuerwerk anzeigen', n: 'Zwei Wochen vorher durch den Inhaber der Erlaubnis. In unmittelbarer Nähe von Bahnanlagen, Flughäfen oder Seeschifffahrtsstraßen vier Wochen vorher.' },
  { k: 'sani', on: 'big', d: 56, t: 'Sanitätsdienst anfragen', n: '' },
  { k: 'konzept', on: 'big', d: 56, t: 'Sicherheitskonzept mit Gemeinde und Feuerwehr abstimmen', n: 'Ob und in welchem Umfang, legt die Behörde fest. Entwurf früh schicken.' }
];
const suggest = (day, on) => { const S = new Set(on); return RULES.filter(r => S.has(r.on)).map(r => ({ key: r.k, title: r.t, due: addDays(day, -(S.has('first') && r.d1 ? r.d1 : r.d)), law: r.law || null, note: r.n })).sort((a, b) => a.due.localeCompare(b.due)); };
const SEL = `SELECT t.*, TRIM(u.name || ' ' || COALESCE(u.last_name, '')) AS user_name, d.name AS done_name FROM project_tasks t LEFT JOIN users u ON u.id = t.user_id LEFT JOIN users d ON d.id = t.done_by`;
const list = (db, pid) => db.prepare(SEL + " WHERE t.project_id = ? ORDER BY t.done_at IS NOT NULL, t.due IS NULL, t.due, t.created_at").all(pid);
const mine = (db, uid) => db.prepare(`${SEL.replace('SELECT t.*', 'SELECT t.*, p.name AS project_name')} JOIN projects p ON p.id = t.project_id WHERE t.user_id = ? AND t.done_at IS NULL AND p.deleted_at IS NULL AND p.status = 'active' AND NOT EXISTS (SELECT 1 FROM project_modules pm WHERE pm.project_id = p.id AND pm.module = 'tasks' AND pm.removed = 1) ORDER BY t.due IS NULL, t.due`).all(uid);

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS project_tasks (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, note TEXT, due TEXT, user_id TEXT, ext_name TEXT, rule TEXT, law TEXT, done_at TEXT, done_by TEXT, created_by TEXT, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_ptasks_p ON project_tasks(project_id); CREATE INDEX IF NOT EXISTS idx_ptasks_u ON project_tasks(user_id, done_at);`);
  const safe = fn => (req, res) => { try { fn(req, res, getDb(), req.user.userId || req.user.id); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Aufgaben] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const wrap = fn => safe((req, res, db, uid) => { const p = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p, uid); });
  const own = (db, p, id) => { const t = db.prepare('SELECT * FROM project_tasks WHERE id = ? AND project_id = ?').get(id, p.id); if (!t) throw err('Aufgabe nicht gefunden', 404); return t; };
  const day = v => { if (!v) return null; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v)) || addDays(v, 0) !== v) throw err('Bitte ein gültiges Datum angeben.'); return v; };
  const who = (db, b) => { if (b.user_id) { if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(b.user_id)) throw err('Nutzer nicht gefunden'); return { user_id: b.user_id, ext: null }; } return { user_id: null, ext: cut(b.ext_name, 60) || null }; };
  const send = (res, db, p) => res.json({ tasks: list(db, p.id) });
  app.get('/api/projects/:id/tasks', wrap((req, res, db, p) => send(res, db, p)));
  app.post('/api/projects/:id/tasks', wrap((req, res, db, p, uid) => { const b = req.body || {}, t = cut(b.title, 200), w = who(db, b); if (!t) throw err('Bitte die Aufgabe eintragen.'); db.prepare('INSERT INTO project_tasks (id, project_id, title, note, due, user_id, ext_name, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), p.id, t, cut(b.note, 2000) || null, day(b.due), w.user_id, w.ext, uid, now()); send(res, db, p); }));
  app.post('/api/projects/:id/tasks/suggest', wrap((req, res, db, p) => { const b = req.body || {}, d = day(b.day); if (!d) throw err('Bitte den Tag der Veranstaltung angeben.'); const have = new Set(db.prepare('SELECT rule FROM project_tasks WHERE project_id = ? AND rule IS NOT NULL').all(p.id).map(r => r.rule)); res.json({ stand: STAND, rows: suggest(d, Array.isArray(b.on) ? b.on : []).map(r => ({ ...r, exists: have.has(r.key) })) }); }));
  app.post('/api/projects/:id/tasks/adopt', wrap((req, res, db, p, uid) => {
    const b = req.body || {}, d = day(b.day), K = new Set(Array.isArray(b.keys) ? b.keys : []); if (!d) throw err('Bitte den Tag der Veranstaltung angeben.'); const L = suggest(d, Array.isArray(b.on) ? b.on : []).filter(r => K.has(r.key));
    db.transaction(() => L.forEach(r => { const ex = db.prepare('SELECT id FROM project_tasks WHERE project_id = ? AND rule = ?').get(p.id, r.key); if (ex) db.prepare('UPDATE project_tasks SET due = ? WHERE id = ? AND done_at IS NULL').run(r.due, ex.id); else db.prepare('INSERT INTO project_tasks (id, project_id, title, note, due, rule, law, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), p.id, r.title, r.note || null, r.due, r.key, r.law, uid, now()); }))(); send(res, db, p);
  }));
  app.put('/api/projects/:id/tasks/:tid', wrap((req, res, db, p) => { const t = own(db, p, req.params.tid), b = req.body || {}, title = cut(b.title, 200), w = who(db, b); if (!title) throw err('Bitte die Aufgabe eintragen.'); db.prepare('UPDATE project_tasks SET title = ?, note = ?, due = ?, user_id = ?, ext_name = ? WHERE id = ?').run(title, cut(b.note, 2000) || null, day(b.due), w.user_id, w.ext, t.id); send(res, db, p); }));
  app.delete('/api/projects/:id/tasks/:tid', wrap((req, res, db, p) => { db.prepare('DELETE FROM project_tasks WHERE id = ?').run(own(db, p, req.params.tid).id); send(res, db, p); }));
  app.get('/api/tasks/mine', safe((req, res, db, uid) => res.json({ tasks: mine(db, uid) })));
  // Abhaken darf, wer Projekte bearbeiten kann oder wem die Aufgabe gehört
  app.post('/api/tasks/:tid/done', safe((req, res, db, uid) => {
    const t = db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(req.params.tid); if (!t) throw err('Aufgabe nicht gefunden', 404); if (t.user_id !== uid && !(req.permLevel && req.permLevel(['projects']) >= 2) && req.user.role !== 'admin') throw err('Diese Aufgabe gehört jemand anderem.', 403);
    const on = !!(req.body || {}).on; db.prepare('UPDATE project_tasks SET done_at = ?, done_by = ? WHERE id = ?').run(on ? now() : null, on ? uid : null, t.id); res.json({ success: true, tasks: list(db, t.project_id) });
  }));
}
module.exports = { register, mine, suggest, RULES, today };
