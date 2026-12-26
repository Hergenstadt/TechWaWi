// ═══════════════════════════════════════════════════════════════════════════════
// Geräteakte (seit 3.411.29): der Lebenslauf eines Geräts an einer Stelle. Einsätze, Reparaturen, Prüfungen, Diebstahl und Änderungen werden
// nur zusammengelesen. Neu gespeichert werden eigene Einträge (item_log), „Garantie bis“ und welche Geräte in einem Case mit draußen waren (item_uses).
// ═══════════════════════════════════════════════════════════════════════════════
const { v4: uuidv4 } = require('uuid');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d)) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const cents = v => { let s = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); if (!/^\d+(\.\d+)?$/.test(s) || +s > 1e7) throw err('Bitte einen gültigen Betrag eintragen.'); return Math.round(parseFloat(s) * 100); };
const T = (db, sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } };
// Zeitstempel liegen teils als UTC ohne Kennung, teils als ISO, teils als reiner Tag vor: immer den Tag vor Ort zeigen
const local = s => { s = String(s || ''); if (!s || isDay(s)) return s; const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z'); return isNaN(d) ? s.slice(0, 10) : d.toLocaleDateString('sv-SE'); };
const today = () => new Date().toLocaleDateString('sv-SE'), KINDS = { service: 'Wartung', part: 'Ersatzteil', note: 'Notiz' };

function ensure(db) {
  try { db.exec('ALTER TABLE items ADD COLUMN warranty_until TEXT'); } catch (e) { /* schon da */ }
  db.exec(`CREATE TABLE IF NOT EXISTS item_log (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, cost_cents INTEGER, user_id TEXT, user_name TEXT, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_item_log ON item_log(item_id);
    CREATE TABLE IF NOT EXISTS item_uses (checkout_id TEXT NOT NULL, item_id TEXT NOT NULL, PRIMARY KEY (checkout_id, item_id)); CREATE INDEX IF NOT EXISTS idx_item_uses ON item_uses(item_id);
    CREATE TABLE IF NOT EXISTS system_flags (key TEXT PRIMARY KEY, value TEXT);
    CREATE TRIGGER IF NOT EXISTS trg_case_uses AFTER INSERT ON checkouts WHEN NEW.case_id IS NOT NULL AND NEW.item_id IS NULL AND NEW.action = 'checkout' BEGIN
      INSERT OR IGNORE INTO item_uses (checkout_id, item_id) SELECT NEW.id, id FROM items WHERE case_id = NEW.case_id AND deleted_at IS NULL AND COALESCE(bulk, 0) = 0; END;
    CREATE TRIGGER IF NOT EXISTS trg_item_gone AFTER DELETE ON items BEGIN DELETE FROM item_log WHERE item_id = OLD.id; DELETE FROM item_uses WHERE item_id = OLD.id; END;`);
  db.prepare("INSERT OR IGNORE INTO system_flags (key, value) VALUES ('item_uses_since', datetime('now'))").run();
}

const UNITS = "SELECT i.*, c.name AS case_name, l.name AS location_name FROM items i LEFT JOIN cases c ON c.id = i.case_id LEFT JOIN locations l ON l.id = i.location_id";
function usesOf(db, i, since) {
  if (i.bulk) { const M = new Map(); T(db, "SELECT m.created_at, m.qty, m.project_id, p.name AS pname, c.name AS cname, m.note FROM item_moves m LEFT JOIN projects p ON p.id = m.project_id LEFT JOIN cases c ON c.id = m.case_id WHERE m.item_id = ? AND m.action = 'out' ORDER BY m.created_at", i.id).forEach(m => { const d = local(m.created_at), k = m.project_id || d + '|' + (m.cname || ''), h = M.get(k) || { s: d, e: null, pid: m.project_id, title: m.pname || 'Ausgegeben', via: m.cname, qty: 0 }; h.qty += m.qty; M.set(k, h); }); return [...M.values()]; }
  const L = T(db, 'SELECT ch.id, ch.case_id, ch.action, ch.created_at, ch.project_id, ch.notes, p.name AS pname, u.name AS uname, NULL AS cname FROM checkouts ch LEFT JOIN projects p ON p.id = ch.project_id LEFT JOIN users u ON u.id = ch.user_id WHERE ch.item_id = ? ORDER BY ch.created_at, ch.rowid', i.id);
  // Im Case mit draußen: seit 3.411.29 genau festgehalten, davor zählt das heutige Case
  const C = [...T(db, "SELECT ch.*, p.name AS pname, u.name AS uname, c.name AS cname FROM item_uses x JOIN checkouts ch ON ch.id = x.checkout_id LEFT JOIN projects p ON p.id = ch.project_id LEFT JOIN users u ON u.id = ch.user_id LEFT JOIN cases c ON c.id = ch.case_id WHERE x.item_id = ?", i.id),
    ...(i.case_id ? T(db, "SELECT ch.*, p.name AS pname, u.name AS uname, c.name AS cname, 1 AS guess FROM checkouts ch LEFT JOIN projects p ON p.id = ch.project_id LEFT JOIN users u ON u.id = ch.user_id LEFT JOIN cases c ON c.id = ch.case_id WHERE ch.case_id = ? AND ch.item_id IS NULL AND ch.action = 'checkout' AND ch.created_at < ? AND ch.created_at >= ?", i.case_id, since, String(i.created_at || '')) : [])];
  const back = db.prepare("SELECT created_at FROM checkouts WHERE case_id = ? AND item_id IS NULL AND action = 'return' AND (created_at > ? OR (created_at = ? AND rowid > (SELECT rowid FROM checkouts WHERE id = ?))) ORDER BY created_at, rowid LIMIT 1"), out = [];
  C.forEach(c => { const b = back.get(c.case_id, c.created_at, c.created_at, c.id); out.push({ s: local(c.created_at), e: b ? local(b.created_at) : null, pid: c.pname ? c.project_id : null, title: c.pname || 'Ausgeliehen', by: c.uname, via: c.cname || 'Case', guess: !!c.guess, note: c.pname ? '' : c.notes || '' }); });
  let open = null; L.forEach(c => { if (c.action === 'checkout') { open = { s: local(c.created_at), e: null, pid: c.pname ? c.project_id : null, title: c.pname || 'Ausgeliehen', by: c.uname, note: c.pname ? '' : c.notes || '' }; out.push(open); } else if (open) { open.e = local(c.created_at); open = null; } });
  return out;
}

function file(db, id, all, money) {
  const it = db.prepare(UNITS + ' WHERE i.id = ? AND i.deleted_at IS NULL').get(id); if (!it) throw err('Artikel nicht gefunden', 404);
  const group = it.product_id ? db.prepare(UNITS + ' WHERE i.product_id = ? AND i.deleted_at IS NULL ORDER BY i.unit_label, i.created_at').all(it.product_id) : [it], U = all ? group : [it], since = (db.prepare("SELECT value FROM system_flags WHERE key = 'item_uses_since'").get() || {}).value || '9999', E = [], t0 = today();
  let uses = 0, days = 0, last = null, guess = false; const projects = new Set(); const S = { repairs: 0, open: 0, year: 0, rep: 0, own: 0 };
  const label = i => group.length > 1 ? i.unit_label || i.serial_number || (i.qr_code || '').slice(-6) : '';
  U.forEach(i => {
    const u = all ? label(i) : '', add = e => E.push({ ...e, unit: u, item_id: i.id });
    usesOf(db, i, since).forEach(x => { uses++; if (x.pid) projects.add(x.pid); if (x.guess) guess = true; if (!last || x.s > last) last = x.s; const e = x.e || (i.bulk ? x.s : t0); days += Math.max(0, Math.round((Date.parse(e) - Date.parse(x.s)) / 864e5)) + 1; add({ type: 'use', day: x.s, end: x.e, open: !x.e && !i.bulk, title: x.title, sub: [x.qty ? x.qty + ' Stück' : '', x.via ? `mit Case „${x.via}“` : '', x.note].filter(Boolean).join(', '), by: x.by || '', href: x.pid ? '/project-detail.html?id=' + x.pid : '' }); });
    T(db, 'SELECT r.*, ur.name AS rname, uc.name AS cname FROM repairs r LEFT JOIN users ur ON ur.id = r.reported_by LEFT JOIN users uc ON uc.id = r.closed_by WHERE r.item_id = ?', i.id).forEach(r => {
      const open = r.status === 'open' || r.status === 'repair', d = local(r.created_at); S.repairs++; if (open) S.open++; if (Date.parse(t0) - Date.parse(d) < 366 * 864e5) S.year++; S.rep += r.cost_cents || 0;
      add({ type: 'repair', day: d, end: r.closed_at ? local(r.closed_at) : null, open, title: (r.qty > 1 ? r.qty + '× ' : '') + (r.status === 'scrapped' ? 'Ausgemustert' : r.status === 'repair' ? 'In Reparatur' : open ? 'Defekt gemeldet' : 'Repariert'), sub: [r.text, r.result_note, r.place ? 'bei ' + r.place : ''].filter(Boolean).join('\n'), by: r.cname || r.rname || '', cost: r.cost_cents, href: '/repairs.html?item=' + i.id });
    });
    T(db, 'SELECT * FROM check_log WHERE item_id = ?', i.id).forEach(c => add({ type: 'check', day: c.at, title: `${c.plan_name}: ${c.result === 'ok' ? 'bestanden' : 'nicht bestanden'}`, bad: c.result !== 'ok', sub: c.note || '', by: c.user_name || '' }));
    T(db, 'SELECT x.back_at, t.day, t.place, t.ref FROM theft_items x JOIN thefts t ON t.id = x.theft_id WHERE x.item_id = ?', i.id).forEach(x => add({ type: 'repair', day: x.day, end: x.back_at ? local(x.back_at) : null, open: !x.back_at, bad: true, title: x.back_at ? 'Gestohlen, wieder da' : 'Gestohlen gemeldet', sub: [x.place, x.ref ? 'Aktenzeichen ' + x.ref : ''].filter(Boolean).join(', ') }));
    T(db, 'SELECT * FROM item_log WHERE item_id = ?', i.id).forEach(l => { S.own += l.cost_cents || 0; add({ type: 'log', id: l.id, kind: l.kind, day: l.day, title: KINDS[l.kind] || 'Notiz', sub: l.text, text: l.text, by: l.user_name || '', cost: l.cost_cents }); });
    T(db, 'SELECT cl.text, cl.created_at, u.name AS uname FROM change_log cl LEFT JOIN users u ON u.id = cl.user_id WHERE cl.item_id = ? ORDER BY cl.created_at DESC LIMIT 300', i.id).forEach(c => add({ type: 'change', day: local(c.created_at), title: c.text, sub: '', by: c.uname || '' }));
    if (isDay(i.purchase_date)) add({ type: 'buy', day: i.purchase_date, title: 'Gekauft', sub: '', cost: money ? i.purchase_cents : null }); add({ type: 'buy', day: local(i.created_at), title: 'In TechWaWi angelegt', sub: '' });
  });
  const rank = { buy: 0, change: 1 }; E.sort((a, b) => b.day.localeCompare(a.day) || (rank[b.type] ?? 2) - (rank[a.type] ?? 2));
  const next = T(db, `SELECT p.name, ci.next_at FROM check_items ci JOIN check_plans p ON p.id = ci.plan_id WHERE ci.item_id IN (${U.map(() => '?').join(',')}) AND ci.removed = 0 ORDER BY ci.next_at IS NULL, ci.next_at LIMIT 1`, ...U.map(i => i.id))[0] || null;
  const price = it.purchase_cents || it.replacement_cents || 0, n = it.bulk ? it.qty_total || 1 : U.length, cost = S.rep + S.own;
  const revenue = money ? T(db, `SELECT COALESCE(SUM(ROUND(l.total_cents * (1 - COALESCE(l.discount_pct, 0) / 100.0))), 0) s FROM document_lines l JOIN documents d ON d.id = l.document_id WHERE l.kind = 'item' AND l.ref_id IN (${U.map(() => '?').join(',')}) AND d.type IN ('invoice','cancellation') AND d.status != 'draft'`, ...U.map(i => i.id)).reduce((a, r) => a + r.s, 0) : null;
  const ow = T(db, 'SELECT shares FROM item_owners WHERE item_id = ?', it.id)[0]; let owner = ''; if (ow && (!all || group.length === 1)) { let s = {}; try { s = JSON.parse(ow.shares) || {}; } catch (e) { /* leer */ } const L = Object.entries(s), sum = L.reduce((a, [, p]) => a + p, 0), nm = u => (db.prepare('SELECT name FROM users WHERE id = ?').get(u) || {}).name || '?'; owner = L.length === 1 && sum > 99.9 ? nm(L[0][0]) : [...L.map(([u, p]) => `${nm(u)} ${String(p).replace('.', ',')} %`), ...(sum < 99.9 ? ['Gemeinschaft'] : [])].join(', '); }
  return { id: it.id, owner, name: it.name, unit: label(it), count: group.length, all: !!all, bulk: !!it.bulk, maker: it.manufacturer || '', model: it.model || '', serial: all && group.length > 1 ? '' : it.serial_number || '', image: it.image_path || '', place: [it.case_name ? 'Case ' + it.case_name : '', it.location_name].filter(Boolean).join(', '), condition: it.condition || '',
    buy: { date: isDay(it.purchase_date) ? it.purchase_date : '', price: money ? it.purchase_cents : null, warranty: it.warranty_until || '' }, stats: { uses, projects: projects.size, days, last, ...S, cost, revenue, share: price && !all ? Math.round(cost * 100 / (price * n)) : null }, next, guess, money, today: t0, events: E };
}

function register(app, { getDb, logger }) {
  ensure(getDb());
  const moneyOk = req => !!(req.permLevel && req.permLevel(['documents', 'billing-stats', 'finances', 'prices']) >= 1) || (req.user && req.user.role === 'admin');
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Geräteakte] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const item = (db, id) => { const i = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(id); if (!i) throw err('Artikel nicht gefunden', 404); return i; }, send = (req, res, db, id) => res.json(file(db, id, req.query.all === '1', moneyOk(req)));
  const clean = b => { const o = { day: String(b.day || ''), kind: KINDS[b.kind] ? b.kind : 'note', text: cut(b.text, 2000), cost: cents(b.cost) }; if (!isDay(o.day)) throw err('Bitte einen gültigen Tag angeben.'); if (!o.text) throw err('Bitte eintragen, was gemacht wurde.'); return o; };
  app.get('/api/items/:id/file', wrap((req, res, db) => send(req, res, db, req.params.id)));
  app.post('/api/items/:id/file', wrap((req, res, db) => { const i = item(db, req.params.id), o = clean(req.body || {}); db.prepare('INSERT INTO item_log (id, item_id, day, kind, text, cost_cents, user_id, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(uuidv4(), i.id, o.day, o.kind, o.text, o.cost, req.user.userId, req.user.name || '', new Date().toISOString()); send(req, res, db, i.id); }));
  const own = (db, i, lid) => { const l = db.prepare('SELECT x.* FROM item_log x JOIN items y ON y.id = x.item_id WHERE x.id = ? AND (x.item_id = ? OR (y.product_id IS NOT NULL AND y.product_id = ?))').get(lid, i.id, i.product_id); if (!l) throw err('Eintrag nicht gefunden', 404); return l; };
  app.put('/api/items/:id/file/log/:lid', wrap((req, res, db) => { const i = item(db, req.params.id), l = own(db, i, req.params.lid), o = clean(req.body || {}); db.prepare('UPDATE item_log SET day = ?, kind = ?, text = ?, cost_cents = ? WHERE id = ?').run(o.day, o.kind, o.text, o.cost, l.id); send(req, res, db, i.id); }));
  app.delete('/api/items/:id/file/log/:lid', wrap((req, res, db) => { const i = item(db, req.params.id); db.prepare('DELETE FROM item_log WHERE id = ?').run(own(db, i, req.params.lid).id); send(req, res, db, i.id); }));
  app.put('/api/items/:id/file/buy', wrap((req, res, db) => {
    const i = item(db, req.params.id), b = req.body || {}, d = b.date || null, w = b.warranty || null; if ((d && !isDay(d)) || (w && !isDay(w))) throw err('Bitte ein gültiges Datum angeben.'); if (d && w && w < d) throw err('Die Garantie endet vor dem Kauf.'); const pc = b.price === undefined || !moneyOk(req) ? undefined : cents(b.price);
    const who = b.all && i.product_id ? ['product_id = ?', i.product_id] : ['id = ?', i.id];
    db.transaction(() => { db.prepare(`UPDATE items SET purchase_date = ?, warranty_until = ? WHERE ${who[0]}`).run(d, w, who[1]); if (pc !== undefined) db.prepare(`UPDATE items SET purchase_cents = ? WHERE ${i.product_id ? 'product_id = ?' : 'id = ?'}`).run(pc, i.product_id || i.id); })();   // Preis gilt wie bisher für alle Exemplare
    send(req, res, db, i.id);
  }));
}
// Für die Tagesmail: Garantie läuft in den nächsten 30 Tagen ab
const ending = (db, a, b) => db.prepare('SELECT id, name, unit_label, warranty_until FROM items WHERE deleted_at IS NULL AND warranty_until BETWEEN ? AND ? ORDER BY warranty_until, name').all(a, b);
module.exports = { register, file, ending };
