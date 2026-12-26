// ═══════════════════════════════════════════════════════════════════════════════
// Schäden und Reparaturen (seit 3.411.12). Ein Eintrag je Schaden: gemeldet → in Reparatur → repariert oder ausgemustert.
// „Defekt“ bleibt am Artikel gespeichert (items.condition bzw. qty_defect beim Mengenartikel). Dieses Modul hält die Liste dazu passend:
// sync() legt fehlende Einträge an und schließt welche, wenn der Zustand an anderer Stelle geändert wurde (Bearbeiten, Projektrückgabe, Inventur).
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const uuid = () => crypto.randomUUID(), now = () => new Date().toISOString(), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const IMG = path.join(__dirname, 'public', 'uploads', 'repairs');
const OPEN = "status IN ('open','repair')";
const err = (m, status = 400) => Object.assign(new Error(m), { status });

function ensureSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS repairs (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, item_name TEXT, qty INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'open', text TEXT, photos_json TEXT, place TEXT, due TEXT, cost_cents INTEGER,
      reported_by TEXT, project_id TEXT, created_at TEXT NOT NULL, closed_at TEXT, closed_by TEXT, result_note TEXT);
    CREATE INDEX IF NOT EXISTS idx_repairs_item ON repairs(item_id, status);`);
}
function insert(db, it, qty, o = {}) {
  const id = uuid();
  db.prepare('INSERT INTO repairs (id, item_id, item_name, qty, status, text, reported_by, project_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(id, it.id, it.name, qty, 'open', cut(o.note, 1000) || null, o.user_id || null, o.project_id || null, now());
  return id;
}
const finish = (db, id, status, o = {}) => db.prepare('UPDATE repairs SET status = ?, closed_at = ?, closed_by = ?, result_note = COALESCE(?, result_note) WHERE id = ?').run(status, now(), o.user_id || null, cut(o.result_note, 500) || null, id);

function sync(db, itemId, o = {}) {
  const it = db.prepare('SELECT id, name, bulk, condition, qty_defect, deleted_at FROM items WHERE id = ?').get(itemId); if (!it) return null;
  const rows = db.prepare(`SELECT * FROM repairs WHERE item_id = ? AND ${OPEN} ORDER BY created_at, rowid`).all(itemId);
  if (!it.bulk) {
    if (it.condition === 'defekt' && !it.deleted_at) return rows.length ? rows[0].id : insert(db, it, 1, o);
    rows.forEach(r => finish(db, r.id, it.deleted_at ? 'scrapped' : 'done', o)); return null;
  }
  const have = rows.reduce((n, r) => n + r.qty, 0), need = it.deleted_at ? 0 : it.qty_defect || 0;
  if (need > have) return insert(db, it, need - have, o);
  let less = have - need; // weniger defekt als gelistet: gewünschten Eintrag zuerst, dann die ältesten
  for (const r of rows.sort((a, b) => (b.id === o.repair_id) - (a.id === o.repair_id))) {
    if (less <= 0) break; const n = Math.min(less, r.qty); less -= n; const st = o.scrap ? 'scrapped' : 'done';
    if (n === r.qty) { finish(db, r.id, st, o); continue; }
    const id = insert(db, it, n, { note: r.text, user_id: r.reported_by, project_id: r.project_id });
    db.prepare('UPDATE repairs SET created_at = ?, photos_json = ?, place = ? WHERE id = ?').run(r.created_at, r.photos_json, r.place, id); finish(db, id, st, o);
    db.prepare('UPDATE repairs SET qty = qty - ? WHERE id = ?').run(n, r.id);
  }
  return null;
}
// Alles abgleichen: beim Start (Altbestand „defekt“) und beim Öffnen der Liste
function syncAll(db) {
  db.prepare(`SELECT id FROM items WHERE deleted_at IS NULL AND ((COALESCE(bulk,0) = 0 AND condition = 'defekt') OR (bulk = 1 AND qty_defect > 0)) UNION SELECT item_id FROM repairs WHERE ${OPEN}`).all().forEach(r => sync(db, r.id));
}

// Schaden melden: setzt den Artikel auf defekt und legt den Eintrag an (oder ergänzt einen offenen)
function report(db, itemId, o = {}) {
  const it = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(itemId); if (!it) throw err('Artikel nicht gefunden', 404);
  if (it.bulk) {
    const q = Math.max(1, parseInt(o.qty, 10) || 1);
    require('./bulk').move(db, it.id, 'defect', { qty: q, note: o.note, user_id: o.user_id, project_id: o.project_id });
    return db.prepare(`SELECT id FROM repairs WHERE item_id = ? AND ${OPEN} ORDER BY created_at DESC, rowid DESC LIMIT 1`).get(it.id).id;
  }
  const had = db.prepare(`SELECT * FROM repairs WHERE item_id = ? AND ${OPEN}`).get(it.id);
  db.prepare("UPDATE items SET condition = 'defekt' WHERE id = ?").run(it.id);
  const id = sync(db, it.id, o), t = cut(o.note, 1000);
  if (had && t) db.prepare('UPDATE repairs SET text = ? WHERE id = ?').run([had.text, t].filter(Boolean).join('\n').slice(0, 1000), id);
  return id;
}

function register(app, { getDb, logger }) {
  { const db = getDb(); ensureSchema(db); try { syncAll(db); } catch (e) { logger.error('[Reparatur] Abgleich', e); } }
  const multer = require('multer'), images = require('./images');
  const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } }).single('file');
  const wrap = fn => async (req, res) => { try { await fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Reparatur] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const uid = req => (req.user && (req.user.userId || req.user.id)) || null;
  const one = (db, id) => { const r = db.prepare('SELECT * FROM repairs WHERE id = ?').get(id); if (!r) throw err('Eintrag nicht gefunden', 404); return r; };
  const photos = r => { try { return JSON.parse(r.photos_json || '[]'); } catch (e) { return []; } };
  const isOpen = r => r.status === 'open' || r.status === 'repair';
  const SEL = `SELECT r.*, i.name AS live_name, i.serial_number, i.unit_label, i.image_path, i.bulk, i.is_external, i.external_owner, i.checked_out_by, i.deleted_at AS item_deleted, l.name AS location_name, c.name AS case_name,
      ur.name AS reported_name, uc.name AS closed_name, p.name AS project_name FROM repairs r LEFT JOIN items i ON i.id = r.item_id LEFT JOIN locations l ON l.id = i.location_id LEFT JOIN cases c ON c.id = i.case_id
      LEFT JOIN users ur ON ur.id = r.reported_by LEFT JOIN users uc ON uc.id = r.closed_by LEFT JOIN projects p ON p.id = r.project_id`;
  const view = r => { const o = { ...r, name: r.live_name || r.item_name, photos: photos(r) }; delete o.photos_json; delete o.live_name; delete o.item_name; return o; };

  app.get('/api/repairs', wrap((req, res, db) => {
    db.transaction(() => syncAll(db))();
    const item = req.query.item_id ? String(req.query.item_id) : null, w = item ? 'WHERE r.item_id = ?' : '', a = item ? [item] : [];
    const rows = db.prepare(`${SEL} ${w} ORDER BY CASE WHEN r.status IN ('open','repair') THEN 0 ELSE 1 END, COALESCE(r.closed_at, r.created_at) DESC LIMIT 600`).all(...a).map(view);
    res.json({ open: rows.filter(isOpen).sort((x, y) => x.created_at.localeCompare(y.created_at)), closed: rows.filter(r => !isOpen(r)).slice(0, 200) });
  }));
  app.post('/api/repairs', wrap((req, res, db) => {
    const b = req.body || {}; let id;
    db.transaction(() => { id = report(db, String(b.item_id || ''), { note: b.text, qty: b.qty, user_id: uid(req), project_id: b.project_id || null }); })();
    logger.info(`[Reparatur] Defekt gemeldet: ${one(db, id).item_name}`); res.json({ success: true, id });
  }));
  app.post('/api/repairs/:id/photo', (req, res, next) => up(req, res, e => e ? res.status(400).json({ error: e.code === 'LIMIT_FILE_SIZE' ? 'Bild ist größer als 25 MB.' : e.message }) : next()), wrap(async (req, res, db) => {
    const r = one(db, req.params.id), list = photos(r); if (!req.file) throw err('Keine Datei empfangen.'); if (list.length >= 6) throw err('Maximal 6 Fotos je Schaden.');
    const kind = images.sniffExt(req.file.buffer); if (!['.jpg', '.png', '.webp'].includes(kind)) throw err('Nur JPG-, PNG- oder WebP-Bilder sind erlaubt.');
    const out = await images.compress(req.file.buffer, kind), name = uuid() + out.ext; fs.mkdirSync(IMG, { recursive: true }); fs.writeFileSync(path.join(IMG, name), out.buf);
    const cur = photos(one(db, r.id)); cur.push('/uploads/repairs/' + name); db.prepare('UPDATE repairs SET photos_json = ? WHERE id = ?').run(JSON.stringify(cur), r.id); res.json({ success: true, photos: cur });
  }));
  app.put('/api/repairs/:id', wrap((req, res, db) => {
    const r = one(db, req.params.id), b = req.body || {}, has = k => Object.prototype.hasOwnProperty.call(b, k);
    if (has('status')) { if (!isOpen(r)) throw err('Dieser Eintrag ist schon abgeschlossen.'); if (!['open', 'repair'].includes(b.status)) throw err('Ungültiger Status'); }
    if (has('due') && b.due && !/^\d{4}-\d{2}-\d{2}$/.test(b.due)) throw err('Bitte ein gültiges Datum angeben.');
    let c = r.cost_cents; if (has('cost')) c = cents(b.cost);
    db.prepare('UPDATE repairs SET status = ?, text = ?, place = ?, due = ?, cost_cents = ? WHERE id = ?').run(has('status') ? b.status : r.status, has('text') ? cut(b.text, 1000) || null : r.text, has('place') ? cut(b.place, 120) || null : r.place, has('due') ? b.due || null : r.due, c, r.id);
    res.json({ success: true });
  }));
  // Abschluss: fixed = wieder einsatzbereit, scrap = ausgemustert (Einzelgerät in den Papierkorb, Menge aus dem Bestand)
  app.post('/api/repairs/:id/close', wrap((req, res, db) => {
    const r = one(db, req.params.id), b = req.body || {}, scrap = b.result === 'scrap'; if (!isOpen(r)) throw err('Dieser Eintrag ist schon abgeschlossen.');
    if (!scrap && b.result !== 'fixed') throw err('Ungültiges Ergebnis');
    const it = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(r.item_id); if (!it) throw err('Der Artikel ist im Papierkorb.');
    const o = { user_id: uid(req), result_note: b.note, repair_id: r.id, scrap }; const c = Object.prototype.hasOwnProperty.call(b, 'cost') ? cents(b.cost) : r.cost_cents;
    db.transaction(() => {
      db.prepare('UPDATE repairs SET cost_cents = ? WHERE id = ?').run(c, r.id);
      if (it.bulk) { const q = Math.min(r.qty, Math.max(1, parseInt(b.qty, 10) || r.qty)); require('./bulk').move(db, it.id, scrap ? 'scrap' : 'repair', { qty: q, note: b.note, user_id: o.user_id, repair_id: r.id, result_note: b.note }); }
      else if (scrap) {
        if (it.checked_out_by) throw err('Der Artikel ist noch ausgeliehen. Erst zurückbuchen, dann ausmustern.');
        db.prepare('UPDATE items SET deleted_at = CURRENT_TIMESTAMP, delete_reason = ? WHERE id = ?').run(('Ausgemustert: ' + (cut(b.note, 200) || r.text || 'defekt')).slice(0, 250), it.id); sync(db, it.id, o);
      } else { db.prepare('UPDATE items SET condition = ? WHERE id = ?').run(['neu', 'gut', 'okay'].includes(b.condition) ? b.condition : 'gut', it.id); sync(db, it.id, o); }
    })();
    logger.info(`[Reparatur] ${scrap ? 'Ausgemustert' : 'Repariert'}: ${it.name}`); res.json({ success: true });
  }));
}
function cents(v) {
  let s = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 1e6) throw err('Bitte die Kosten als Betrag eingeben, z. B. 45,90.'); return Math.round(n * 100);
}
module.exports = { register, ensureSchema, report, sync, syncAll };
