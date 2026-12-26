'use strict';
// Inventur (seit 3.270): Sitzung mit Momentaufnahme des Bestands, Zählen per Scan oder Antippen, Abschlussbericht.
// Der Bestand wird beim Start eingefroren. Beim Abschluss ändert sich nur der Zustand „defekt“ (auf Wunsch); gebuchte Ausleihen bleiben unberührt.
const { v4: uuidv4 } = require('uuid');

const s = (v, n) => String(v == null ? '' : v).slice(0, n);
const SCOPES = ['all', 'location', 'case', 'category'];
const MODES = ['full', 'tour'], METHODS = ['live', 'print'];
const STATUS = ['open', 'found', 'missing', 'defect'];

function register(app, { getDb, logger }) {
  const db0 = getDb();
  db0.exec(`
    CREATE TABLE IF NOT EXISTS inventory_sessions (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, scope_type TEXT NOT NULL DEFAULT 'all', scope_id TEXT, scope_label TEXT,
      status TEXT NOT NULL DEFAULT 'open', note TEXT, created_by TEXT, created_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, closed_at DATETIME
    );
    CREATE TABLE IF NOT EXISTS inventory_lines (
      id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES inventory_sessions(id) ON DELETE CASCADE,
      item_id TEXT, name TEXT NOT NULL, qr_code TEXT, serial TEXT, category TEXT, location_name TEXT, case_name TEXT,
      expected TEXT NOT NULL DEFAULT 'here', status TEXT NOT NULL DEFAULT 'open', extra INTEGER NOT NULL DEFAULT 0,
      note TEXT, counted_by_name TEXT, counted_at DATETIME
    );
    CREATE INDEX IF NOT EXISTS idx_invl_session ON inventory_lines(session_id);
  `);
  for (const q of ['ALTER TABLE inventory_sessions ADD COLUMN mode TEXT', 'ALTER TABLE inventory_sessions ADD COLUMN method TEXT', 'ALTER TABLE inventory_lines ADD COLUMN found_loc_id TEXT', 'ALTER TABLE inventory_lines ADD COLUMN exp_qty INTEGER', 'ALTER TABLE inventory_lines ADD COLUMN cnt_qty INTEGER', 'ALTER TABLE inventory_lines ADD COLUMN loc_id TEXT']) { try { db0.exec(q); } catch (e) { /* vorhanden */ } }
  try { db0.exec("DROP INDEX IF EXISTS idx_invl_item; CREATE UNIQUE INDEX IF NOT EXISTS idx_invl_item2 ON inventory_lines(session_id, item_id, COALESCE(loc_id, ''))"); } catch (e) { logger.error('[Inventur] Index: ' + e.message); }

  // Starten, Abschließen und Löschen: Admins oder Nutzer mit Bearbeitungsrecht auf Artikel (seit 3.411.2)
  const isAdmin = (req, res, next) => (req.user && (req.user.role === 'admin' || (req.permLevel && req.permLevel(['items']) >= 2))) ? next() : res.status(403).json({ error: 'Dafür brauchst du das Recht „Artikel bearbeiten“.' });
  const unit = i => i.unit_label ? `${i.name} · ${i.unit_label}` : i.name;
  const counts = (db, id) => {
    const r = { total: 0, open: 0, found: 0, missing: 0, defect: 0, extra: 0 };
    db.prepare('SELECT status, extra, COUNT(*) c FROM inventory_lines WHERE session_id = ? GROUP BY status, extra').all(id).forEach(x => {
      if (x.extra) r.extra += x.c; else { r.total += x.c; r[x.status] += x.c; }
    });
    return r;
  };
  const lineOfItem = (db, i) => {
    const l = db.prepare('SELECT name FROM locations WHERE id = ?').get(i.location_id), c = db.prepare('SELECT name FROM cases WHERE id = ?').get(i.case_id), k = db.prepare('SELECT name FROM categories WHERE id = ?').get(i.category_id);
    return { name: unit(i), qr_code: i.qr_code, serial: i.serial_number || '', category: k ? k.name : '', location_name: l ? l.name : '', case_name: c ? c.name : '', exp_qty: i.bulk ? Math.max(0, (i.qty_total || 0) - (i.qty_out || 0)) : null, expected: i.checked_out_by ? 'out' : (i.is_fixed_installed ? 'fixed' : 'here') };
  };
  const insOne = (db, sid, i, L, extra, status, who, locId, locLabel, exp) => {
    const id = uuidv4();
    db.prepare(`INSERT INTO inventory_lines (id, session_id, item_id, name, qr_code, serial, category, location_name, case_name, expected, status, extra, counted_by_name, counted_at, exp_qty, loc_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, sid, i.id, L.name, L.qr_code, L.serial, L.category, locLabel != null ? locLabel : L.location_name, L.case_name, L.expected, i.bulk ? 'open' : status, extra ? 1 : 0, (i.bulk || status === 'open') ? null : who, (i.bulk || status === 'open') ? null : new Date().toISOString(), exp, locId);
    return id;
  };
  const insLine = (db, sid, i, extra, status, who) => {
    const L = lineOfItem(db, i);
    if (i.bulk) {   // Mengenartikel in mehreren Lagern: eine Zeile je Lager
      const locs = require('./bulk').summary(db, i.id).locations.filter(l => l.qty > 0);
      if (locs.length > 1) { let first = null; locs.forEach(l => { const id = insOne(db, sid, i, L, extra, status, who, l.location_id, l.name, Math.max(0, l.qty - l.out)); first = first || id; }); return first; }
    }
    return insOne(db, sid, i, L, extra, status, who, null, null, L.exp_qty);
  };

  app.get('/api/inventory', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM inventory_sessions ORDER BY created_at DESC LIMIT 60').all().map(x => ({ ...x, counts: counts(db, x.id) })));
  });

  app.post('/api/inventory', isAdmin, (req, res) => {
    const db = getDb(), b = req.body || {}, mode = MODES.includes(b.mode) ? b.mode : 'full', method = METHODS.includes(b.method) ? b.method : 'live', type = mode === 'tour' ? 'all' : (SCOPES.includes(b.scope_type) ? b.scope_type : 'all'), sid = s(b.scope_id, 80);
    if (db.prepare("SELECT 1 FROM inventory_sessions WHERE status = 'open'").get()) return res.status(409).json({ error: 'Es läuft bereits eine Inventur. Schließe sie zuerst ab.' });
    let where = 'deleted_at IS NULL', params = [], label = mode === 'tour' ? 'Lagerort-Rundgang' : 'Gesamter Bestand';
    if (type !== 'all') {
      if (!sid) return res.status(400).json({ error: 'Bitte wähle aus, was gezählt werden soll.' });
      const tbl = { location: 'locations', case: 'cases', category: 'categories' }[type], col = { location: 'location_id', case: 'case_id', category: 'category_id' }[type];
      const row = db.prepare(`SELECT name FROM ${tbl} WHERE id = ?`).get(sid);
      if (!row) return res.status(404).json({ error: 'Auswahl nicht gefunden.' });
      where += ` AND ${col} = ?`; params.push(sid); label = { location: 'Lagerort', case: 'Case', category: 'Kategorie' }[type] + ' ' + row.name;
    }
    const items = db.prepare(`SELECT * FROM items WHERE ${where} ORDER BY name COLLATE NOCASE`).all(...params);
    if (!items.length) return res.status(400).json({ error: 'In dieser Auswahl liegt kein Artikel.' });
    const id = uuidv4(), d = new Date(), name = s(b.name, 80).trim() || `Inventur ${d.toLocaleDateString('de-DE')}`;
    db.transaction(() => {
      db.prepare('INSERT INTO inventory_sessions (id, name, scope_type, scope_id, scope_label, mode, method, created_by, created_by_name) VALUES (?,?,?,?,?,?,?,?,?)').run(id, name, type, type === 'all' ? null : sid, label, mode, method, req.user.userId, req.user.name);
      items.forEach(i => insLine(db, id, i, false, 'open', null));
    })();
    logger.info(`[Inventur] „${name}“ gestartet (${items.length} Artikel) durch ${req.user.name}`);
    res.json({ id });
  });

  app.get('/api/inventory/:id', (req, res) => {
    const db = getDb(), x = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(req.params.id);
    if (!x) return res.status(404).json({ error: 'Inventur nicht gefunden.' });
    const lines = db.prepare('SELECT * FROM inventory_lines WHERE session_id = ? ORDER BY location_name COLLATE NOCASE, case_name COLLATE NOCASE, name COLLATE NOCASE').all(x.id);
    res.json({ ...x, counts: counts(db, x.id), lines });
  });

  // Zählen per Scan: Artikel-QR (oder eindeutige Seriennummer) → gefunden. Case-QR → alle Artikel des Cases aus der Liste gefunden.
  app.post('/api/inventory/:id/scan', (req, res) => {
    const db = getDb(), x = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(req.params.id);
    if (!x) return res.status(404).json({ error: 'Inventur nicht gefunden.' });
    if (x.status !== 'open') return res.status(409).json({ error: 'Diese Inventur ist abgeschlossen.' });
    const code = s((req.body || {}).code, 300).trim(); if (!code) return res.status(400).json({ error: 'Kein Code.' });
    const m = /\/(?:item|i|qr)\/([^/?#\s]+)/.exec(code), key = m ? decodeURIComponent(m[1]) : code, who = req.user.name, now = new Date().toISOString();
    let item = db.prepare('SELECT * FROM items WHERE qr_code = ? AND deleted_at IS NULL').get(key);
    if (!item) { const sm = db.prepare("SELECT * FROM items WHERE deleted_at IS NULL AND serial_number != '' AND lower(serial_number) = lower(?)").all(key); if (sm.length === 1) item = sm[0]; }
    if (item) {
      let ln = db.prepare("SELECT * FROM inventory_lines WHERE session_id = ? AND item_id = ? ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, location_name").get(x.id, item.id), extra = false, again = false;
      if (item.bulk) {   // Mengenartikel: Zahl wird in der Zeile eingetragen
        if (!ln) { const id2 = insLine(db, x.id, item, true, 'open', who); ln = db.prepare('SELECT * FROM inventory_lines WHERE id = ?').get(id2); }
        return res.json({ level: 'warn', bulk: true, line_id: ln.id, expected: ln.exp_qty, title: unit(item), message: `Mengenartikel, bitte die gezählte Menge eintragen (Soll ${ln.exp_qty}).`, counts: counts(db, x.id), item_id: item.id });
      }
      if (!ln) { insLine(db, x.id, item, true, 'found', who); extra = true; }
      else { again = ln.status === 'found'; db.prepare("UPDATE inventory_lines SET status = 'found', counted_by_name = ?, counted_at = ? WHERE id = ?").run(who, now, ln.id); }
      // Rundgang: Der aktuelle Lagerort kommt vom Gerät. Liegt der Artikel woanders als im System, wird die Umbuchung vorgemerkt (erst beim Abschluss ausgeführt).
      let moveMsg = '';
      const curLoc = s((req.body || {}).loc, 80);
      if (curLoc && !extra && ln) {
        const here = db.prepare('SELECT name FROM locations WHERE id = ?').get(curLoc);
        if (here && item.location_id !== curLoc && ln.expected !== 'out') {
          db.prepare('UPDATE inventory_lines SET found_loc_id = ? WHERE id = ?').run(curLoc, ln.id);
          moveMsg = `Liegt hier (${here.name}), steht aber woanders im System. Wird beim Abschluss umgebucht.`;
        } else if (ln.found_loc_id) db.prepare('UPDATE inventory_lines SET found_loc_id = NULL WHERE id = ?').run(ln.id);
      }
      const warn = moveMsg || (extra ? 'Gehört nicht zu dieser Auswahl, wurde als Zusatzfund notiert.' : (ln && ln.expected === 'out' ? 'Steht als ausgeliehen im System, liegt aber hier.' : (again ? 'Schon gezählt.' : '')));
      return res.json({ level: warn ? 'warn' : 'ok', title: unit(item), message: warn || 'Gezählt.', counts: counts(db, x.id), item_id: item.id });
    }
    const cs = db.prepare('SELECT * FROM cases WHERE qr_code = ?').get(key);
    if (cs) {
      const r = db.prepare("UPDATE inventory_lines SET status = 'found', counted_by_name = ?, counted_at = ? WHERE session_id = ? AND status = 'open' AND item_id IN (SELECT id FROM items WHERE case_id = ? AND deleted_at IS NULL)").run(who, now, x.id, cs.id);
      return res.json({ level: 'ok', title: cs.name, message: r.changes ? `${r.changes} Artikel aus dem Case gezählt.` : 'Keine offenen Artikel aus diesem Case in der Liste.', counts: counts(db, x.id) });
    }
    res.json({ level: 'error', title: code.slice(0, 60), message: 'Code nicht erkannt.', counts: counts(db, x.id) });
  });

  app.put('/api/inventory/:id/lines/:lid', (req, res) => {
    const db = getDb(), x = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(req.params.id);
    if (!x) return res.status(404).json({ error: 'Inventur nicht gefunden.' });
    if (x.status !== 'open') return res.status(409).json({ error: 'Diese Inventur ist abgeschlossen.' });
    const ln = db.prepare('SELECT * FROM inventory_lines WHERE id = ? AND session_id = ?').get(req.params.lid, x.id);
    if (!ln) return res.status(404).json({ error: 'Zeile nicht gefunden.' });
    const b = req.body || {};
    if (b.cnt_qty !== undefined && ln.exp_qty != null) {   // Menge gezählt: gleich oder mehr = da, weniger = fehlt
      const n = Math.max(0, parseInt(b.cnt_qty, 10) || 0), st2 = n >= ln.exp_qty ? 'found' : 'missing';
      db.prepare('UPDATE inventory_lines SET cnt_qty = ?, status = ?, counted_by_name = ?, counted_at = ? WHERE id = ?').run(n, st2, req.user.name, new Date().toISOString(), ln.id);
      return res.json({ counts: counts(db, x.id), status: st2 });
    }
    if (b.found_loc_id !== undefined) {   // manuell umbuchen: tatsächlicher Lagerort ('' = Lagerort stimmt)
      const fl = s(b.found_loc_id, 80);
      if (fl && !db.prepare('SELECT 1 FROM locations WHERE id = ?').get(fl)) return res.status(404).json({ error: 'Lagerort nicht gefunden.' });
      db.prepare('UPDATE inventory_lines SET found_loc_id = ? WHERE id = ?').run(fl || null, ln.id);
      if (b.status === undefined && b.note === undefined) return res.json({ counts: counts(db, x.id) });
    }
    const st = STATUS.includes(b.status) ? b.status : ln.status, note = b.note === undefined ? ln.note : s(b.note, 300);
    db.prepare('UPDATE inventory_lines SET status = ?, note = ?, counted_by_name = ?, counted_at = ? WHERE id = ?').run(st, note, st === 'open' ? null : req.user.name, st === 'open' ? null : new Date().toISOString(), ln.id);
    res.json({ counts: counts(db, x.id) });
  });

  // Abschluss: offene Zeilen werden auf Wunsch zu „fehlt“, Defekte werden als Zustand am Artikel übernommen.
  app.post('/api/inventory/:id/close', isAdmin, (req, res) => {
    const db = getDb(), x = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(req.params.id);
    if (!x) return res.status(404).json({ error: 'Inventur nicht gefunden.' });
    if (x.status !== 'open') return res.status(409).json({ error: 'Diese Inventur ist schon abgeschlossen.' });
    const b = req.body || {}, openAs = b.open_as === 'keep' ? 'open' : 'missing', applyDefect = b.apply_defect !== false;
    let applied = 0, moved = 0; const skipped = [];
    db.transaction(() => {
      if (openAs === 'missing') db.prepare("UPDATE inventory_lines SET status = 'missing', counted_by_name = ?, counted_at = ? WHERE session_id = ? AND status = 'open' AND extra = 0").run(req.user.name, new Date().toISOString(), x.id);
      if (b.apply_moves !== false) for (const l of db.prepare("SELECT l.id, l.name, l.item_id, l.found_loc_id, i.case_id FROM inventory_lines l JOIN items i ON i.id = l.item_id WHERE l.session_id = ? AND l.status = 'found' AND l.found_loc_id IS NOT NULL AND l.exp_qty IS NULL").all(x.id)) {
        if (l.case_id) { skipped.push(`${l.name}: liegt in einem Case, bitte dort umbuchen`); continue; }
        db.prepare('UPDATE items SET location_id = ? WHERE id = ?').run(l.found_loc_id, l.item_id); moved++;
      }
      if (applyDefect) db.prepare("UPDATE items SET condition = 'defekt' WHERE id IN (SELECT item_id FROM inventory_lines WHERE session_id = ? AND status = 'defect' AND item_id IS NOT NULL)").run(x.id);
      if (applyDefect) db.prepare("SELECT item_id, note FROM inventory_lines WHERE session_id = ? AND status = 'defect' AND item_id IS NOT NULL").all(x.id).forEach(l => require('./repairs').sync(db, l.item_id, { note: l.note || 'Bei der Inventur als defekt erfasst', user_id: req.user.userId || req.user.id }));
      if (b.apply_counts !== false) for (const l of db.prepare('SELECT l.*, i.qty_out FROM inventory_lines l JOIN items i ON i.id = l.item_id WHERE l.session_id = ? AND l.exp_qty IS NOT NULL AND l.cnt_qty IS NOT NULL AND l.cnt_qty != l.exp_qty').all(x.id)) {
        try { const sr = l.loc_id != null ? db.prepare('SELECT out FROM item_stock WHERE item_id = ? AND location_id = ?').get(l.item_id, l.loc_id) : null; require('./bulk').move(db, l.item_id, 'count', { qty: l.cnt_qty + (sr ? sr.out : (l.qty_out || 0)), location_id: l.loc_id != null ? l.loc_id : undefined, user_id: req.user.userId, note: 'Inventur ' + x.name }); applied++; } catch (e) { skipped.push(l.name + ': ' + e.message); }
      }
      db.prepare("UPDATE inventory_sessions SET status = 'closed', closed_at = CURRENT_TIMESTAMP, note = ? WHERE id = ?").run(s(b.note, 500), x.id);
    })();
    logger.info(`[Inventur] „${x.name}“ abgeschlossen durch ${req.user.name}`);
    res.json({ counts: counts(db, x.id), applied, moved, skipped });
  });

  app.delete('/api/inventory/:id', isAdmin, (req, res) => {
    const db = getDb(), x = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(req.params.id);
    if (!x) return res.status(404).json({ error: 'Inventur nicht gefunden.' });
    db.prepare('DELETE FROM inventory_sessions WHERE id = ?').run(x.id);
    logger.info(`[Inventur] „${x.name}“ gelöscht durch ${req.user.name}`);
    res.json({ ok: true });
  });
}

module.exports = { register };
