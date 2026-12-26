// ═══════════════════════════════════════════════════════════════════════════════
// Auslagen und Fahrten am Projekt (seit 3.411.18). Jeder trägt seine eigenen ein und sieht nur diese; wer Geld-Rechte hat, sieht alle.
// Belegfotos liegen außerhalb des öffentlichen Ordners und werden nur nach Rechteprüfung ausgeliefert.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), fs = require('fs'), path = require('path'); const { addDays, today } = require('./checks');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), now = () => new Date().toISOString();
const DIR = path.join(__dirname, 'data', 'documents', 'receipts'), CATS = ['Material', 'Verpflegung', 'Tanken', 'Parken', 'Miete', 'Übernachtung', 'Sonstiges'];
const cents = v => { let s = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); if (!/^\d+(\.\d+)?$/.test(s)) return null; return Math.round(parseFloat(s) * 100); };
const sumOf = (db, pid) => { try { return db.prepare("SELECT COALESCE(SUM(amount_cents), 0) s, COUNT(*) n FROM project_expenses WHERE project_id = ? AND status != 'declined'").get(pid); } catch (e) { return { s: 0, n: 0 }; } };
const waiting = db => db.prepare(`SELECT COUNT(*) n, SUM(e.amount_cents) s, MIN(e.created_at) a, e.user_name, e.user_id, p.id AS pid, p.name AS pn FROM project_expenses e JOIN projects p ON p.id = e.project_id AND p.deleted_at IS NULL WHERE e.status = 'open' AND NOT EXISTS (SELECT 1 FROM project_modules pm WHERE pm.project_id = p.id AND pm.module = 'expenses' AND pm.removed = 1) GROUP BY e.user_id, p.id HAVING a < ?`).all(addDays(today(), -6));
const unlink = f => { if (f) try { fs.unlinkSync(path.join(DIR, path.basename(f))); } catch (e) { /* schon weg */ } };
function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS project_expenses (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, user_id TEXT NOT NULL, user_name TEXT, kind TEXT NOT NULL, text TEXT NOT NULL, cat TEXT, day TEXT NOT NULL, amount_cents INTEGER NOT NULL, km REAL, rate_cents REAL, file TEXT, file_name TEXT, status TEXT NOT NULL DEFAULT 'open', reason TEXT, paid_at TEXT, paid_name TEXT, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_pexp ON project_expenses(project_id, status);`);
  const multer = require('multer'), images = require('./images'), up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1 } }).single('file');
  const wrap = fn => async (req, res) => { try { const lv = t => req.user.role === 'admin' ? 2 : req.permLevel ? req.permLevel(t) : 0; if (lv(['dashboard', 'items', 'cases', 'projects', 'calendar', 'scan', 'finances', 'documents']) < 1) throw err('Dafür fehlt das Recht.', 403); await fn(req, res, getDb(), { id: String(req.user.userId || req.user.id), name: req.user.name || '', money: lv(['finances', 'documents']) }); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Auslagen] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const file = (req, res, next) => up(req, res, e => e ? res.status(400).json({ error: e.code === 'LIMIT_FILE_SIZE' ? 'Datei ist größer als 25 MB.' : e.message }) : next());
  const proj = (db, id) => { const p = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(id); if (!p) throw err('Projekt nicht gefunden', 404); return p; };
  const one = (db, u, id) => { const r = db.prepare('SELECT * FROM project_expenses WHERE id = ?').get(id); if (!r || (r.user_id !== u.id && !u.money)) throw err('Eintrag nicht gefunden', 404); return r; };
  const list = (db, u, pid) => { const L = db.prepare(`SELECT * FROM project_expenses WHERE project_id = ? ${u.money ? '' : 'AND user_id = ?'} ORDER BY status = 'open' DESC, day DESC, created_at DESC`).all(...(u.money ? [pid] : [pid, u.id])), last = db.prepare("SELECT rate_cents r FROM project_expenses WHERE kind = 'trip' ORDER BY created_at DESC, rowid DESC LIMIT 1").get();
    return { rows: L.map(r => ({ ...r, file: !!r.file, mine: r.user_id === u.id })), cats: CATS, rate_cents: last ? last.r : 30, all: u.money >= 1, pay: u.money >= 2 }; };
  function input(b, r) {
    const trip = b.kind === 'trip', o = { kind: trip ? 'trip' : 'cost', text: cut(b.text, 160), cat: trip ? 'Fahrt' : CATS.includes(b.cat) ? b.cat : 'Sonstiges', day: String(b.day || ''), km: null, rate: null };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.day) || addDays(o.day, 0) !== o.day) throw err('Bitte ein gültiges Datum angeben.'); if (o.day > addDays(today(), 1)) throw err('Das Datum liegt in der Zukunft.'); if (!o.text) throw err(trip ? 'Bitte die Strecke eintragen.' : 'Bitte eintragen, wofür das war.');
    if (trip) { o.km = parseFloat(String(b.km || '').replace(',', '.')); if (!(o.km > 0 && o.km <= 5000)) throw err('Bitte die gefahrenen Kilometer eintragen.'); const rc = cents(b.rate); if (rc == null || rc > 500) throw err('Bitte den Satz je Kilometer eintragen.'); o.rate = rc; o.amount = Math.round(o.km * rc); }
    else { o.amount = cents(b.amount); if (!(o.amount > 0) || o.amount > 1e8) throw err('Bitte einen Betrag eintragen.'); } return o;
  }
  async function store(f) {
    if (!f) return null; const pdf = f.buffer.slice(0, 5).toString('latin1') === '%PDF-', kind = pdf ? '.pdf' : images.sniffExt(f.buffer); if (!pdf && !['.jpg', '.png', '.webp'].includes(kind)) throw err('Bitte ein Foto (JPG, PNG, WebP) oder ein PDF wählen.');
    const out = pdf ? { ext: '.pdf', buf: f.buffer } : await images.compress(f.buffer, kind), n = crypto.randomUUID() + out.ext; fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, n), out.buf); return n;
  }
  app.get('/api/expenses/project/:pid', wrap((req, res, db, u) => res.json(list(db, u, proj(db, req.params.pid).id))));
  app.post('/api/expenses/project/:pid', file, wrap(async (req, res, db, u) => {
    const p = proj(db, req.params.pid), o = input(req.body || {}), f = await store(req.file);
    db.prepare('INSERT INTO project_expenses (id, project_id, user_id, user_name, kind, text, cat, day, amount_cents, km, rate_cents, file, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), p.id, u.id, u.name, o.kind, o.text, o.cat, o.day, o.amount, o.km, o.rate, f, now()); res.json(list(db, u, p.id));
  }));
  app.post('/api/expenses/:id/edit', file, wrap(async (req, res, db, u) => {
    const r = one(db, u, req.params.id); if (r.user_id !== u.id) throw err('Ändern kann nur, wer es eingetragen hat.', 403); if (r.status === 'paid') throw err('Schon erstattet, Änderungen sind nicht mehr möglich.', 409); const o = input({ ...(req.body || {}), kind: r.kind }), f = await store(req.file);
    db.prepare("UPDATE project_expenses SET text = ?, cat = ?, day = ?, amount_cents = ?, km = ?, rate_cents = ?, file = COALESCE(?, file), status = 'open', reason = NULL WHERE id = ?").run(o.text, o.cat, o.day, o.amount, o.km, o.rate, f, r.id); if (f) unlink(r.file); res.json(list(db, u, r.project_id));
  }));
  app.post('/api/expenses/:id/status', wrap((req, res, db, u) => {
    const r = one(db, u, req.params.id), b = req.body || {}; if (u.money < 2) throw err('Dafür fehlt das Recht auf Finanzen oder Belege.', 403); if (!['open', 'paid', 'declined'].includes(b.status)) throw err('Ungültiger Status'); const why = cut(b.reason, 200); if (b.status === 'declined' && !why) throw err('Bitte kurz den Grund angeben.');
    db.prepare('UPDATE project_expenses SET status = ?, reason = ?, paid_at = ?, paid_name = ? WHERE id = ?').run(b.status, b.status === 'declined' ? why : null, b.status === 'paid' ? now() : null, b.status === 'paid' ? u.name : null, r.id); res.json(list(db, u, r.project_id));
  }));
  app.delete('/api/expenses/:id', wrap((req, res, db, u) => { const r = one(db, u, req.params.id); if (r.user_id !== u.id && u.money < 2) throw err('Dafür fehlt das Recht.', 403); if (r.status === 'paid') throw err('Schon erstattet. Erst den Status zurücksetzen.', 409); db.prepare('DELETE FROM project_expenses WHERE id = ?').run(r.id); unlink(r.file); res.json(list(db, u, r.project_id)); }));
  app.get('/api/expenses/:id/receipt', wrap((req, res, db, u) => { const r = one(db, u, req.params.id), f = r.file && path.join(DIR, path.basename(r.file)); if (!f || !fs.existsSync(f)) throw err('Kein Beleg vorhanden', 404); res.setHeader('Cache-Control', 'private, no-store'); res.sendFile(f); }));
}
module.exports = { register, sumOf, waiting, unlink };
