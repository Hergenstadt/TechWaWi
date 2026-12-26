// ═══════════════════════════════════════════════════════════════════════════════
// Ausgabe an Helfer (seit 3.411.15): Funkgerät, Schlüssel, Weste. Pass scannen, dann Gerät scannen. Noch einmal scannen = zurück.
// Bewusst getrennt vom Ausbuchen: Das Gerät ist schon aufs Projekt gepackt, hier steht nur, wer es vor Ort hat.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'); const err = (m, status = 400) => Object.assign(new Error(m), { status }), now = () => new Date().toISOString();
const SEL = `SELECT l.*, p.phone, p.photo, g.name AS group_name FROM event_loans l LEFT JOIN event_persons p ON p.id = l.person_id LEFT JOIN event_groups g ON g.id = p.group_id`;
const openOf = (db, personId) => db.prepare('SELECT label, qty, out_at FROM event_loans WHERE person_id = ? AND back_at IS NULL ORDER BY out_at').all(personId);
function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS event_loans (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, person_id TEXT, person_name TEXT NOT NULL, item_id TEXT, case_id TEXT, label TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, out_at TEXT NOT NULL, out_by TEXT, back_at TEXT, back_by TEXT);
    CREATE INDEX IF NOT EXISTS idx_event_loans_p ON event_loans(project_id, back_at); CREATE INDEX IF NOT EXISTS idx_event_loans_i ON event_loans(item_id, back_at);`);
  const wrap = fn => (req, res) => { try { const db = getDb(), pr = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.pid); if (!pr) throw err('Projekt nicht gefunden', 404); fn(req, res, db, pr, req.user.userId || req.user.id); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Ausgabe] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const person = (db, pid, id) => { const p = db.prepare('SELECT id, name FROM event_persons WHERE id = ? AND project_id = ?').get(String(id || ''), pid); if (!p) throw err('Bitte zuerst eine Person wählen.'); return p; };
  const give = (db, pr, p, x, uid) => { const id = crypto.randomUUID(); db.prepare('INSERT INTO event_loans (id, project_id, person_id, person_name, item_id, case_id, label, qty, out_at, out_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, pr.id, p.id, p.name, x.item_id || null, x.case_id || null, x.label, x.qty || 1, now(), uid); return id; };
  app.get('/api/ev/:pid/loans', wrap((req, res, db, pr) => res.json({ open: db.prepare(SEL + ' WHERE l.project_id = ? AND l.back_at IS NULL ORDER BY l.person_name COLLATE NOCASE, l.out_at').all(pr.id), back: db.prepare(SEL + ' WHERE l.project_id = ? AND l.back_at IS NOT NULL ORDER BY l.back_at DESC LIMIT 100').all(pr.id),
    labels: db.prepare('SELECT DISTINCT label FROM event_loans WHERE item_id IS NULL AND case_id IS NULL ORDER BY out_at DESC LIMIT 30').all().map(r => r.label) })));
  app.post('/api/ev/:pid/loans/scan', wrap((req, res, db, pr, uid) => {
    const b = req.body || {}, code = String(b.code || '').trim().slice(0, 200); if (!code) throw err('Kein Code');
    const pass = db.prepare('SELECT * FROM event_passes WHERE token = ?').get(code.replace(/^EVP:/i, ''));
    if (pass) { if (pass.project_id !== pr.id) throw err('Dieser Pass gehört zu einem anderen Projekt.'); if (pass.revoked) throw err('Dieser Pass ist gesperrt oder wurde ersetzt.'); const p = person(db, pr.id, pass.person_id); return res.json({ type: 'person', person: { ...p, open: openOf(db, p.id) } }); }
    let i = db.prepare('SELECT id, name, unit_label, bulk FROM items WHERE qr_code = ? AND deleted_at IS NULL').get(code), c = i ? null : db.prepare('SELECT id, name FROM cases WHERE qr_code = ?').get(code);
    if (!i && !c) { const m = db.prepare("SELECT id, name, unit_label, bulk FROM items WHERE deleted_at IS NULL AND serial_number != '' AND lower(serial_number) = lower(?)").all(code); if (m.length === 1) i = m[0]; else throw err('Code nicht erkannt.', 404); }
    const label = i ? i.name + (i.unit_label ? ' · ' + i.unit_label : '') : c.name, col = i ? 'item_id' : 'case_id', id = (i || c).id;
    if (!(i && i.bulk)) { // Einzelstück: schon ausgegeben = Rückgabe
      const o = db.prepare(`SELECT l.*, pj.name AS pname FROM event_loans l LEFT JOIN projects pj ON pj.id = l.project_id WHERE l.${col} = ? AND l.back_at IS NULL`).get(id);
      if (o && o.project_id !== pr.id) throw err(`${label} ist noch bei ${o.person_name} im Projekt „${o.pname || 'gelöscht'}“.`, 409);
      if (o) { db.prepare('UPDATE event_loans SET back_at = ?, back_by = ? WHERE id = ?').run(now(), uid, o.id); return res.json({ type: 'back', id: o.id, label, person_name: o.person_name }); }
    }
    if (!b.person_id) return res.json({ type: 'need', label });
    const p = person(db, pr.id, b.person_id); res.json({ type: 'out', id: give(db, pr, p, { [col]: id, label }, uid), label, person_name: p.name });
  }));
  app.post('/api/ev/:pid/loans', wrap((req, res, db, pr, uid) => {
    const b = req.body || {}, p = person(db, pr.id, b.person_id), label = String(b.label || '').trim().slice(0, 120); if (!label) throw err('Bitte eintragen, was ausgegeben wird.');
    res.json({ success: true, id: give(db, pr, p, { label, qty: Math.max(1, Math.min(999, parseInt(b.qty, 10) || 1)) }, uid) });
  }));
  app.post('/api/ev/:pid/loans/:id/:what', wrap((req, res, db, pr, uid) => {
    const l = db.prepare('SELECT * FROM event_loans WHERE id = ? AND project_id = ?').get(req.params.id, pr.id); if (!l) throw err('Eintrag nicht gefunden', 404);
    if (req.params.what === 'back') db.prepare('UPDATE event_loans SET back_at = COALESCE(back_at, ?), back_by = ? WHERE id = ?').run(now(), uid, l.id);
    else if (req.params.what === 'reopen') { if (l.item_id && !((db.prepare('SELECT bulk FROM items WHERE id = ?').get(l.item_id) || {}).bulk) && db.prepare('SELECT 1 FROM event_loans WHERE item_id = ? AND back_at IS NULL').get(l.item_id)) throw err('Das Gerät ist inzwischen wieder ausgegeben.', 409); db.prepare('UPDATE event_loans SET back_at = NULL, back_by = NULL WHERE id = ?').run(l.id); }
    else throw err('Unbekannte Aktion'); res.json({ success: true });
  }));
}
module.exports = { register, openOf };
