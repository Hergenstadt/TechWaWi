// Nachfassen bei Angeboten (seit 3.411.18): festgeschriebene Angebote ohne Antwort und ohne Auftrag oder Rechnung daraus. Verschickt wird nichts von selbst.
const { addDays, today, de } = require('./checks'); const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const REASONS = ['Zu teuer', 'Anderer Anbieter', 'Termin passt nicht', 'Veranstaltung abgesagt', 'Keine Antwort', 'Sonstiges'], WAIT = 7;
function open(db) {
  const t = today();
  return db.prepare(`SELECT d.id, d.number, d.title, d.doc_date, d.valid_until, d.gross_cents, d.service_from, d.project_id, d.customer_snapshot_json AS snap, f.next, f.n, f.last, f.note, l.token, c.company, c.first_name, c.last_name, c.contact_person, c.email, c.phone FROM documents d LEFT JOIN customers c ON c.id = d.customer_id LEFT JOIN offer_follow f ON f.document_id = d.id LEFT JOIN offer_links l ON l.document_id = d.id
    WHERE d.type = 'offer' AND d.status = 'final' AND NOT EXISTS (SELECT 1 FROM documents x WHERE x.source_document_id = d.id AND x.type IN ('order', 'invoice') AND x.status NOT IN ('cancelled')) ORDER BY d.doc_date`).all().map(r => {
    const start = r.doc_date || t, due = r.next || addDays(start, WAIT), name = r.company || [r.first_name, r.last_name].filter(Boolean).join(' ') || 'Ohne Kunde';
    return { id: r.id, number: r.number, title: r.title, doc_date: r.doc_date, valid_until: r.valid_until, gross_cents: r.gross_cents, service_from: r.service_from, name, person: r.contact_person || [r.first_name, r.last_name].filter(Boolean).join(' '), email: r.email, phone: r.phone, n: r.n || 0, last: r.last, note: r.note, token: r.token, due, is_due: due <= t, expired: !!(r.valid_until && r.valid_until < t), past: !!(r.service_from && r.service_from < t) || start < addDays(t, -120) };
  });
}
const due = db => open(db).filter(o => o.is_due);
function lose(db, id, reason) { require('./holds').release(db, id); if (!REASONS.includes(reason)) return; db.prepare('INSERT INTO offer_follow (document_id, reason, last) VALUES (?, ?, ?) ON CONFLICT(document_id) DO UPDATE SET reason = excluded.reason, last = excluded.last').run(id, reason, today()); }
function register(app, { getDb, logger }) {
  getDb().exec('CREATE TABLE IF NOT EXISTS offer_follow (document_id TEXT PRIMARY KEY, next TEXT, n INTEGER NOT NULL DEFAULT 0, last TEXT, note TEXT, reason TEXT)');
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Nachfassen] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const view = db => ({ open: open(db), reasons: REASONS, lost: db.prepare("SELECT f.reason, COUNT(*) n, SUM(d.gross_cents) s FROM offer_follow f JOIN documents d ON d.id = f.document_id AND d.status = 'declined' WHERE f.reason IS NOT NULL AND d.doc_date >= ? GROUP BY f.reason ORDER BY n DESC").all(addDays(today(), -365)) });
  app.get('/api/billing/followups', wrap((req, res, db) => res.json(view(db))));
  app.post('/api/billing/followups/:id', wrap((req, res, db) => {
    const o = open(db).find(x => x.id === req.params.id), b = req.body || {}; if (!o) throw err('Dieses Angebot ist nicht mehr offen.', 404);
    if (b.action === 'lost') { if (!REASONS.includes(b.reason)) throw err('Bitte einen Grund wählen.'); db.transaction(() => { db.prepare("UPDATE documents SET status = 'declined' WHERE id = ?").run(o.id); lose(db, o.id, b.reason); require('./billing/core').audit(db, req.user, 'Als abgelehnt markiert', 'document', o.id, { reason: b.reason }); })(); }
    else if (b.action === 'done' || b.action === 'later') { const n = parseInt(b.days, 10); if (!(n >= 1 && n <= 180)) throw err('Bitte 1 bis 180 Tage angeben.'); db.prepare('INSERT INTO offer_follow (document_id, next, n, last, note) VALUES (?, ?, ?, ?, ?) ON CONFLICT(document_id) DO UPDATE SET next = excluded.next, n = offer_follow.n + excluded.n, last = COALESCE(excluded.last, offer_follow.last), note = COALESCE(excluded.note, offer_follow.note)').run(o.id, addDays(today(), n), b.action === 'done' ? 1 : 0, b.action === 'done' ? today() : null, cut(b.note, 300) || null); }
    else throw err('Unbekannte Aktion'); res.json(view(db));
  }));
}
module.exports = { register, due, lose, REASONS, de };
