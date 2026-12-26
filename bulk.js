// ═══════════════════════════════════════════════════════════════════════════════
// Mengenartikel (seit 3.378): gleiche Artikel ohne Einzel-QR, z. B. Mikrofonstative.
// Ein Datensatz in items (bulk = 1) mit einem QR-Code und einem Bestand. Alles Weitere ergibt sich aus Bewegungen:
//   in (Zugang) · out (Ausgabe) · return (Rückgabe) · defect · repair · scrap (Ausschuss) · loss (Verlust unterwegs) · count (Zählung)
// Zähler am Artikel: qty_total (Bestand ohne Ausschuss), qty_out (unterwegs), qty_defect (defekt); verfügbar = total − out − defect.
// Cases halten Mengenartikel über case_bulk (Case, Artikel, Soll-Menge), weil ein Stück-Artikel nur in einem Case liegen kann.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto');
const uuid = () => crypto.randomUUID();
class BulkError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
const LABEL = { in: 'Zugang', out: 'Ausgabe', return: 'Rückgabe', defect: 'Defekt gemeldet', repair: 'Repariert', scrap: 'Ausschuss', loss: 'Verlust', count: 'Zählung', transfer: 'Umbuchung' };

function ensureSchema(db) {
  for (const sql of ["ALTER TABLE items ADD COLUMN bulk INTEGER DEFAULT 0", "ALTER TABLE items ADD COLUMN qty_total INTEGER DEFAULT 0", "ALTER TABLE items ADD COLUMN qty_out INTEGER DEFAULT 0", "ALTER TABLE items ADD COLUMN qty_defect INTEGER DEFAULT 0",
    "ALTER TABLE project_items ADD COLUMN qty INTEGER DEFAULT 1", "ALTER TABLE reservations ADD COLUMN qty INTEGER DEFAULT 1", "ALTER TABLE reservations ADD COLUMN location_id TEXT"]) { try { db.exec(sql); } catch (e) { /* Spalte gibt es schon */ } }
  for (const sql of ["ALTER TABLE item_moves ADD COLUMN location_id TEXT", "ALTER TABLE item_moves ADD COLUMN to_location_id TEXT"]) { try { db.exec(sql); } catch (e) { /* vorhanden */ } }
  db.exec(`CREATE TABLE IF NOT EXISTS item_stock (item_id TEXT NOT NULL, location_id TEXT NOT NULL DEFAULT '', qty INTEGER NOT NULL DEFAULT 0, out INTEGER NOT NULL DEFAULT 0, defect INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (item_id, location_id));`);
  db.exec(`CREATE TABLE IF NOT EXISTS item_moves (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, action TEXT NOT NULL, qty INTEGER NOT NULL, ref TEXT, project_id TEXT, case_id TEXT, user_id TEXT, holder_id TEXT, note TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_item_moves_item ON item_moves(item_id, created_at);
    CREATE TABLE IF NOT EXISTS case_bulk (case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, qty INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (case_id, item_id));`);
}

const avail = (i) => Math.max(0, (i.qty_total || 0) - (i.qty_out || 0) - (i.qty_defect || 0));
const num = (v, max = 99999) => { const n = parseInt(v, 10); if (!(n >= 1)) throw new BulkError('Bitte eine Menge ab 1 angeben.'); return Math.min(max, n); };


// ── Lagerorte: ein Mengenartikel kann in mehreren Lagern liegen. item_stock führt je Lager Bestand, unterwegs und defekt.
const locKey = (v) => (v == null ? '' : String(v));
function ensureStock(db, it) {
  if (db.prepare('SELECT 1 FROM item_stock WHERE item_id = ? LIMIT 1').get(it.id)) return;
  db.prepare('INSERT INTO item_stock (item_id, location_id, qty, out, defect) VALUES (?, ?, ?, ?, ?)').run(it.id, locKey(it.location_id), it.qty_total || 0, it.qty_out || 0, it.qty_defect || 0);
}
const stockRows = (db, id) => db.prepare('SELECT * FROM item_stock WHERE item_id = ? ORDER BY location_id').all(id);
const av = (r) => Math.max(0, r.qty - r.out - r.defect);
const locName = (db, id) => id ? ((db.prepare('SELECT name FROM locations WHERE id = ?').get(id) || {}).name || 'Lager') : 'ohne Lager';
function setStock(db, id, loc, d) {
  db.prepare('INSERT INTO item_stock (item_id, location_id, qty, out, defect) VALUES (?, ?, 0, 0, 0) ON CONFLICT(item_id, location_id) DO NOTHING').run(id, loc);
  db.prepare('UPDATE item_stock SET qty = qty + ?, out = out + ?, defect = defect + ? WHERE item_id = ? AND location_id = ?').run(d.qty || 0, d.out || 0, d.defect || 0, id, loc);
}
// Verteilt q gierig auf Lager nach Schlüssel (größter zuerst). Gibt [{loc, q}] zurück oder wirft.
function spread(rows, q, keyFn, what, only) {
  let list = rows.map(r => ({ loc: r.location_id, n: keyFn(r) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  if (only != null) list = list.filter(x => x.loc === locKey(only));
  const sum = list.reduce((n, x) => n + x.n, 0);
  if (sum < q) throw new BulkError(only != null ? `Im gewählten Lager sind nur ${sum} ${what}.` : `Es sind nur ${sum} ${what}.`);
  const out = []; let left = q;
  for (const x of list) { if (left <= 0) break; const t = Math.min(left, x.n); out.push({ loc: x.loc, q: t }); left -= t; }
  return out;
}
// Unterwegs je Lager für eine Ausgabe (Projekt, Person oder Case)
function outByLoc(db, itemId, ref) {
  return db.prepare(`SELECT COALESCE(location_id, '') AS location_id, SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN -qty ELSE 0 END) n
    FROM item_moves WHERE item_id = ? AND ref IS ? AND action IN ('out','return','loss') GROUP BY COALESCE(location_id, '') HAVING n > 0`).all(itemId, ref || null);
}
function locPlan(db, it, action, q, o, countLoc) {
  ensureStock(db, it);
  const rows = stockRows(db, it.id), only = o.location_id != null && o.location_id !== undefined && o.location_id !== '__any' ? o.location_id : null;
  const one = (loc, n) => [{ loc, q: n }];
  let plan;
  switch (action) {
    case 'in': { const loc = only != null ? locKey(only) : locKey(it.location_id); setStock(db, it.id, loc, { qty: q }); return one(loc, q); }
    case 'out': plan = spread(rows, q, av, 'frei', only); plan.forEach(p => setStock(db, it.id, p.loc, { out: p.q })); return plan;
    case 'return': case 'loss': {
      const ledger = o.ref ? outByLoc(db, it.id, o.ref).map(r => ({ location_id: r.location_id, n: r.n })) : rows.map(r => ({ location_id: r.location_id, n: r.out }));
      const have = ledger.reduce((n, x) => n + x.n, 0);
      plan = have >= q || only != null ? spread(ledger.map(x => ({ location_id: x.location_id, n: x.n })), q, r => r.n, 'unterwegs', only) : spread(rows, q, r => r.out, 'unterwegs');
      const toLoc = action === 'return' && o.to_location_id != null ? locKey(o.to_location_id) : null;
      plan.forEach(p => { setStock(db, it.id, p.loc, { out: -p.q, qty: action === 'loss' ? -p.q : 0 }); if (toLoc != null && toLoc !== p.loc) { setStock(db, it.id, p.loc, { qty: -p.q }); setStock(db, it.id, toLoc, { qty: p.q }); p.to = toLoc; } });
      return plan;
    }
    case 'defect': plan = spread(rows, q, av, 'frei', only); plan.forEach(p => setStock(db, it.id, p.loc, { defect: p.q })); return plan;
    case 'repair': plan = spread(rows, q, r => r.defect, 'defekt', only); plan.forEach(p => setStock(db, it.id, p.loc, { defect: -p.q })); return plan;
    case 'scrap': {
      const fromDefect = o.from_defect === false ? [] : spread(rows, Math.min(q, rows.filter(r => only == null || r.location_id === locKey(only)).reduce((n, r) => n + r.defect, 0)), r => r.defect, 'defekt', only).filter(p => p.q > 0);
      const taken = fromDefect.reduce((n, p) => n + p.q, 0); plan = [];
      fromDefect.forEach(p => { setStock(db, it.id, p.loc, { defect: -p.q, qty: -p.q }); plan.push(p); });
      if (q - taken > 0) spread(rows, q - taken, av, 'frei', only).forEach(p => { setStock(db, it.id, p.loc, { qty: -p.q }); plan.push(p); });
      return plan;
    }
    case 'count': { const r = rows.find(x => x.location_id === countLoc) || { qty: 0 }; setStock(db, it.id, countLoc, { qty: q - r.qty }); return one(countLoc, q - r.qty); }
    case 'transfer': {
      const to = locKey(o.to_location_id), from = only != null ? locKey(only) : null;
      if (from == null) throw new BulkError('Bitte das Lager wählen, aus dem umgebucht wird.');
      if (from === to) throw new BulkError('Quelle und Ziel sind dasselbe Lager.');
      spread(rows, q, av, 'frei', from); setStock(db, it.id, from, { qty: -q }); setStock(db, it.id, to, { qty: q });
      return [{ loc: from, q, to }];
    }
  }
  return one('', q);
}

// Eine einzige Stelle, die Zähler ändert. Prüft Grenzen und schreibt die Bewegung mit.
function move(db, itemId, action, o = {}) {
  const it = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(itemId);
  if (!it) throw new BulkError('Artikel nicht gefunden', 404);
  if (!it.bulk) throw new BulkError('Dieser Artikel wird einzeln geführt, nicht als Menge.');
  let q = action === 'count' ? Math.max(0, parseInt(o.qty, 10)) : num(o.qty);
  if (action === 'count' && !Number.isFinite(q)) throw new BulkError('Bitte die gezählte Menge angeben.');
  let countLoc = null;
  if (action === 'count') {   // Zählung gilt für ein Lager; daraus ergibt sich der neue Gesamtbestand
    ensureStock(db, it); const rs = stockRows(db, it.id);
    countLoc = o.location_id != null ? locKey(o.location_id) : (rs.length === 1 ? rs[0].location_id : null);
    if (countLoc == null) throw new BulkError('Bitte das Lager wählen, in dem gezählt wurde.');
    const r0 = rs.find(x => x.location_id === countLoc) || { qty: 0, out: 0, defect: 0 };
    if (q < r0.out + r0.defect) throw new BulkError(`Gezählt ${q}, aber ${r0.out} sind von hier unterwegs und ${r0.defect} defekt. Erst die Rückgabe buchen.`);
    var lq = q; q = (it.qty_total || 0) - r0.qty + lq;
  }
  let t = it.qty_total || 0, out = it.qty_out || 0, d = it.qty_defect || 0, store = q;
  const a = avail(it);
  switch (action) {
    case 'in': t += q; break;
    case 'out': if (q > a) throw new BulkError(a ? `Es sind nur ${a} verfügbar.` : 'Es ist nichts verfügbar.'); out += q; break;
    case 'return': if (q > out) throw new BulkError(`Es sind nur ${out} unterwegs.`); out -= q; break;
    case 'defect': if (q > a) throw new BulkError(`Es sind nur ${a} verfügbar, die als defekt gemeldet werden können.`); d += q; break;
    case 'repair': if (q > d) throw new BulkError(`Es sind nur ${d} als defekt vermerkt.`); d -= q; break;
    case 'scrap': { const fromDefect = Math.min(d, o.from_defect === false ? 0 : q); const fromFree = q - fromDefect; if (fromFree > a) throw new BulkError(`So viele gibt es nicht (frei ${a}, defekt ${d}).`); d -= fromDefect; t -= q; break; }
    case 'loss': if (q > out) throw new BulkError(`Es sind nur ${out} unterwegs.`); out -= q; t -= q; break;
    case 'count': { if (q < out + d) throw new BulkError(`Gezählt ${q}, aber ${out} sind unterwegs und ${d} defekt. Erst die Rückgabe buchen.`); store = q - t; t = q; if (!store) return { ...it, moved: 0 }; break; }
    case 'transfer': break;
    default: throw new BulkError('Unbekannte Aktion.');
  }
  const plan = locPlan(db, it, action, action === 'count' ? lq : (action === 'transfer' ? q : q), o, countLoc);
  db.prepare('UPDATE items SET qty_total = ?, qty_out = ?, qty_defect = ? WHERE id = ?').run(t, out, d, itemId);
  for (const p of plan) {
    db.prepare('INSERT INTO item_moves (id, item_id, action, qty, ref, project_id, case_id, user_id, holder_id, note, location_id, to_location_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uuid(), itemId, action, action === 'count' ? p.q : p.q, o.ref || null, o.project_id || null, o.case_id || null, o.user_id || null, o.holder_id || null, String(o.note || '').slice(0, 300) || null, p.loc || null, p.to != null ? (p.to || null) : null);
  }
  if (d !== (it.qty_defect || 0)) require('./repairs').sync(db, itemId, { note: action === 'defect' ? o.note : null, user_id: o.user_id, project_id: o.project_id, repair_id: o.repair_id, result_note: o.result_note, scrap: action === 'scrap' });
  return { ...it, qty_total: t, qty_out: out, qty_defect: d };
}

// Wer hat noch wie viel? Gruppiert nach Herkunft der Ausgabe (Projekt, Person oder Case).
function holders(db, itemId) {
  const rows = db.prepare(`SELECT ref, MAX(project_id) project_id, MAX(case_id) case_id, MAX(holder_id) holder_id, MIN(created_at) since,
      SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN -qty ELSE 0 END) n
    FROM item_moves WHERE item_id = ? AND action IN ('out','return','loss') GROUP BY COALESCE(ref, '') HAVING n > 0 ORDER BY since`).all(itemId);
  return rows.map(r => ({
    ref: r.ref, qty: r.n, since: r.since, locs: outByLoc(db, itemId, r.ref).map(l => ({ location_id: l.location_id, name: locName(db, l.location_id), qty: l.n })),
    project: r.project_id ? (db.prepare('SELECT name FROM projects WHERE id = ?').get(r.project_id) || {}).name || null : null, project_id: r.project_id || null,
    case_name: r.case_id ? (db.prepare('SELECT name FROM cases WHERE id = ?').get(r.case_id) || {}).name || null : null,
    who: r.holder_id ? (db.prepare('SELECT name FROM users WHERE id = ?').get(r.holder_id) || {}).name || null : null, holder_id: r.holder_id || null
  }));
}

function summary(db, itemId) {
  const it = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId); if (!it) throw new BulkError('Artikel nicht gefunden', 404);
  const cases = db.prepare('SELECT cb.case_id, cb.qty, c.name, c.icon FROM case_bulk cb JOIN cases c ON c.id = cb.case_id WHERE cb.item_id = ? ORDER BY c.name COLLATE NOCASE').all(itemId);
  const moves = db.prepare(`SELECT m.id, m.action, m.qty, m.note, m.created_at, (SELECT name FROM locations WHERE id = m.location_id) AS location_name, (SELECT name FROM locations WHERE id = m.to_location_id) AS to_location_name, u.name AS user_name, h.name AS holder_name, p.name AS project_name, c.name AS case_name
    FROM item_moves m LEFT JOIN users u ON u.id = m.user_id LEFT JOIN users h ON h.id = m.holder_id LEFT JOIN projects p ON p.id = m.project_id LEFT JOIN cases c ON c.id = m.case_id
    WHERE m.item_id = ? ORDER BY m.created_at DESC, m.rowid DESC LIMIT 40`).all(itemId).map(m => ({ ...m, label: LABEL[m.action] || m.action }));
  const inCases = cases.reduce((s, c) => s + c.qty, 0);
  ensureStock(db, it);
  const locations = stockRows(db, itemId).map(r => ({ location_id: r.location_id, name: locName(db, r.location_id), qty: r.qty, out: r.out, defect: r.defect, available: av(r) })).filter(l => l.qty || l.out || l.defect);
  return { id: it.id, name: it.name, bulk: !!it.bulk, total: it.qty_total || 0, out: it.qty_out || 0, defect: it.qty_defect || 0, available: avail(it), in_cases: inCases, loose: Math.max(0, (it.qty_total || 0) - inCases), cases, locations, holders: holders(db, itemId), moves };
}

// Cases: Soll-Inhalt mit Menge
function setCaseQty(db, itemId, caseId, qty) {
  const it = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(itemId);
  if (!it || !it.bulk) throw new BulkError('Nur Mengenartikel lassen sich mit Menge in einen Case legen.');
  if (!db.prepare('SELECT 1 FROM cases WHERE id = ?').get(caseId)) throw new BulkError('Case nicht gefunden', 404);
  const q = Math.max(0, Math.min(99999, parseInt(qty, 10) || 0));
  if (!q) { db.prepare('DELETE FROM case_bulk WHERE case_id = ? AND item_id = ?').run(caseId, itemId); return; }
  const others = db.prepare('SELECT COALESCE(SUM(qty), 0) s FROM case_bulk WHERE item_id = ? AND case_id != ?').get(itemId, caseId).s;
  if (others + q > (it.qty_total || 0)) throw new BulkError(`Im Bestand sind nur ${it.qty_total || 0} Stück${others ? `, davon ${others} in anderen Cases` : ''}.`);
  db.prepare('INSERT INTO case_bulk (case_id, item_id, qty) VALUES (?, ?, ?) ON CONFLICT(case_id, item_id) DO UPDATE SET qty = excluded.qty').run(caseId, itemId, q);
}
function caseRows(db, caseId) {
  return db.prepare(`SELECT cb.item_id, cb.qty, i.name, i.manufacturer, i.model, i.category_id, i.qty_total, i.qty_out, i.qty_defect, i.image_path, i.images_json
    FROM case_bulk cb JOIN items i ON i.id = cb.item_id WHERE cb.case_id = ? AND i.deleted_at IS NULL ORDER BY i.name COLLATE NOCASE`).all(caseId)
    .map(r => ({ ...r, available: avail(r), out_for_case: outForRef(db, r.item_id, 'case:' + caseId) }));
}
const outForRef = (db, itemId, ref) => (db.prepare(`SELECT COALESCE(SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN -qty ELSE 0 END), 0) n FROM item_moves WHERE item_id = ? AND ref = ?`).get(itemId, ref).n);

// Case ausleihen: der Mengen-Inhalt geht mit (so viel verfügbar ist). Gibt Meldungen für fehlende Stücke zurück.
function caseOut(db, caseId, userId, projectId) {
  const short = [];
  for (const r of db.prepare('SELECT cb.item_id, cb.qty, i.name FROM case_bulk cb JOIN items i ON i.id = cb.item_id WHERE cb.case_id = ? AND i.deleted_at IS NULL').all(caseId)) {
    const it = db.prepare('SELECT * FROM items WHERE id = ?').get(r.item_id), take = Math.min(r.qty, avail(it));
    if (take < r.qty) short.push(`${r.name}: ${take} von ${r.qty}`);
    if (take > 0) move(db, r.item_id, 'out', { qty: take, ref: 'case:' + caseId, case_id: caseId, project_id: projectId, holder_id: userId, user_id: userId });
  }
  return short;
}
// Case zurück: alles, was für diesen Case unterwegs ist, kommt zurück, außer den als fehlend gemeldeten Stücken.
function caseReturn(db, caseId, userId, missing = {}) {
  const lost = [];
  for (const r of db.prepare('SELECT cb.item_id, i.name FROM case_bulk cb JOIN items i ON i.id = cb.item_id WHERE cb.case_id = ?').all(caseId)) {
    const n = outForRef(db, r.item_id, 'case:' + caseId); if (n <= 0) continue;
    const miss = Math.min(n, Math.max(0, parseInt(missing[r.item_id], 10) || 0)), back = n - miss;
    if (back > 0) move(db, r.item_id, 'return', { qty: back, ref: 'case:' + caseId, case_id: caseId, user_id: userId });
    if (miss > 0) { move(db, r.item_id, 'loss', { qty: miss, ref: 'case:' + caseId, case_id: caseId, user_id: userId, note: 'Beim Case-Rückgabe als fehlend gemeldet' }); lost.push(`${r.name} ×${miss}`); }
  }
  return lost;
}


// Projekt-Packliste: gepackt = was für dieses Projekt unterwegs ist. Eintrag in project_items wird mitgeführt.
function syncProject(db, itemId, projectId) {
  if (!projectId) return;
  const n = outForRef(db, itemId, projectId), now = new Date().toISOString();
  let e = db.prepare('SELECT * FROM project_items WHERE project_id = ? AND item_id = ?').get(projectId, itemId);
  if (!e) {
    if (n <= 0) return;
    db.prepare("INSERT INTO project_items (id, project_id, item_id, return_status, is_extra, extra_at, qty) VALUES (?, ?, ?, 'pending', 1, ?, ?)").run(uuid(), projectId, itemId, now, n);
    e = db.prepare('SELECT * FROM project_items WHERE project_id = ? AND item_id = ?').get(projectId, itemId);
  }
  if (n > 0) db.prepare("UPDATE project_items SET packed_at = COALESCE(packed_at, ?), returned_at = NULL, return_status = 'pending', qty = MAX(COALESCE(qty,1), ?) WHERE id = ?").run(now, n, e.id);
  else if (e.packed_at) db.prepare("UPDATE project_items SET return_status = 'returned', returned_at = ? WHERE id = ?").run(now, e.id);
}
// Projektabschluss: Rest eines Mengenartikels je nach Status zurück, defekt oder verloren buchen
function projectClose(db, entryId, status, userId, note) {
  const e = db.prepare('SELECT pi.project_id, pi.item_id FROM project_items pi JOIN items i ON i.id = pi.item_id AND i.bulk = 1 WHERE pi.id = ?').get(entryId);
  if (!e) return false;
  const n = outForRef(db, e.item_id, e.project_id);
  if (n > 0) {
    if (status === 'missing') move(db, e.item_id, 'loss', { qty: n, ref: e.project_id, project_id: e.project_id, user_id: userId });
    else { move(db, e.item_id, 'return', { qty: n, ref: e.project_id, project_id: e.project_id, user_id: userId }); if (status === 'damaged') move(db, e.item_id, 'defect', { qty: n, user_id: userId, note: note || 'Projektrückgabe', project_id: e.project_id }); }
  }
  return true;
}

function register(app, { getDb, logger }) {
  const db = getDb(); ensureSchema(db);
  const wrap = (fn) => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Menge] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const uid = (req) => (req.user && (req.user.userId || req.user.id)) || null;

  app.get('/api/items/:id/bulk', wrap((req, res) => res.json(summary(getDb(), req.params.id))));
  app.post('/api/items/:id/bulk/move', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, action = String(b.action || '');
    if (!['in', 'out', 'return', 'defect', 'repair', 'scrap', 'loss', 'count', 'transfer'].includes(action)) throw new BulkError('Unbekannte Aktion.');
    const project = b.project_id ? db.prepare('SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL').get(b.project_id) : null;
    const holder = action === 'out' ? (b.holder_id || uid(req)) : (b.holder_id || null);
    let ref = b.ref || null;
    if (action === 'out') ref = project ? project.id : 'u:' + holder;
    if ((action === 'return' || action === 'loss') && !ref) {                    // ohne Angabe: dort zurückbuchen, wo am meisten fehlt
      const h = holders(db, req.params.id).sort((x, y) => y.qty - x.qty)[0]; ref = h ? h.ref : null;
    }
    const totalQ = Array.isArray(b.parts) && b.parts.length ? b.parts.reduce((n, p) => n + (parseInt(p.qty, 10) || 0), 0) : b.qty;
    if ((action === 'return' || action === 'loss') && ref) {
      const n = outForRef(db, req.params.id, ref); if (num(totalQ) > n) throw new BulkError(`Von dieser Ausgabe sind nur ${n} unterwegs.`);
    }
    let result;
    const pid = project ? project.id : (ref && !String(ref).includes(':') ? ref : null);
    const base = { ref, project_id: pid, case_id: String(ref || '').startsWith('case:') ? String(ref).slice(5) : null, user_id: uid(req), holder_id: holder, note: b.note, to_location_id: b.to_location_id };
    const parts = Array.isArray(b.parts) ? b.parts.filter(p => parseInt(p.qty, 10) > 0) : [];   // Menge je Lager, z. B. 5 aus Halle, 3 aus Büro
    db.transaction(() => {
      if (parts.length && !['count'].includes(action)) { for (const p of parts) result = move(db, req.params.id, action, { ...base, qty: p.qty, location_id: p.location_id == null ? '' : p.location_id }); }
      else result = move(db, req.params.id, action, { ...base, qty: b.qty, location_id: b.location_id });
      if (action === 'out' || action === 'return' || action === 'loss') syncProject(db, req.params.id, pid);
      if (action === 'return' && b.defect_qty > 0) move(db, req.params.id, 'defect', { qty: Math.min(num(b.defect_qty), num(totalQ)), user_id: uid(req), note: b.note });
    })();
    logger.info(`[Menge] ${LABEL[action]} ${parts.length ? parts.reduce((n, p) => n + (parseInt(p.qty, 10) || 0), 0) : b.qty}× „${result.name}“`);
    res.json({ success: true, ...summary(db, req.params.id) });
  }));
  app.put('/api/items/:id/bulk/case', wrap((req, res) => { const db = getDb(); setCaseQty(db, req.params.id, String((req.body || {}).case_id || ''), (req.body || {}).qty); res.json({ success: true, ...summary(db, req.params.id) }); }));
  app.get('/api/cases/:id/bulk', wrap((req, res) => res.json(caseRows(getDb(), req.params.id))));
  // Bestehende Stück-Artikel eines Produkts zu einem Mengenartikel zusammenführen (nur wenn keines unterwegs ist)
  app.post('/api/items/:id/bulk/convert', wrap((req, res) => {
    const db = getDb(), it = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!it) throw new BulkError('Artikel nicht gefunden', 404);
    if (it.bulk) throw new BulkError('Ist schon ein Mengenartikel.');
    const units = it.product_id ? db.prepare('SELECT * FROM items WHERE product_id = ? AND deleted_at IS NULL ORDER BY created_at').all(it.product_id) : [it];
    const busy = units.filter(u => u.checked_out_by || u.is_fixed_installed || u.checked_out_project_id);
    if (busy.length) throw new BulkError(`${busy.length} Exemplar${busy.length === 1 ? ' ist' : 'e sind'} gerade ausgeliehen oder fest verbaut. Erst zurückbuchen.`);
    const keep = units.find(u => u.id === it.id) || units[0], good = units.filter(u => u.condition !== 'defekt').length, bad = units.length - good;
    db.transaction(() => {
      db.prepare("UPDATE items SET bulk = 1, qty_total = ?, qty_out = 0, qty_defect = ?, serial_number = '', unit_label = NULL, case_id = NULL, condition = 'gut' WHERE id = ?").run(units.length, bad, keep.id);
      db.prepare('INSERT INTO item_moves (id, item_id, action, qty, user_id, note) VALUES (?, ?, ?, ?, ?, ?)').run(uuid(), keep.id, 'in', units.length, uid(req), 'Aus ' + units.length + ' Einzelartikeln zusammengeführt');
      for (const u of units) {
        if (u.id === keep.id) { if (u.case_id) db.prepare('INSERT INTO case_bulk (case_id, item_id, qty) VALUES (?, ?, 1) ON CONFLICT(case_id, item_id) DO UPDATE SET qty = qty + 1').run(u.case_id, keep.id); continue; }
        if (u.case_id) db.prepare('INSERT INTO case_bulk (case_id, item_id, qty) VALUES (?, ?, 1) ON CONFLICT(case_id, item_id) DO UPDATE SET qty = qty + 1').run(u.case_id, keep.id);
        db.prepare("UPDATE items SET deleted_at = datetime('now'), delete_reason = 'Zu Mengenartikel zusammengeführt', case_id = NULL WHERE id = ?").run(u.id);
      }
    })();
    res.json({ success: true, id: keep.id });
  }));
}

module.exports = { holders, outForRef, projectClose, syncProject, register, ensureSchema, move, summary, avail, caseOut, caseReturn, caseRows, setCaseQty, BulkError };
