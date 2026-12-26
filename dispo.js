// ═══════════════════════════════════════════════════════════════════════════════
// Zeitleiste (seit 3.411.28): Projekte und Geräte auf einer Zeitachse, dazu Projekte samt allem, was an Tagen hängt, verschieben.
// Ob etwas frei ist, rechnet weiter nur shortage.js. Hier wird gelesen, gezählt und verschoben.
// ═══════════════════════════════════════════════════════════════════════════════
const shortage = require('./shortage');
const err = (m, status = 400) => Object.assign(new Error(m), { status });
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d)) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const day = d => String(d || '').slice(0, 10), addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), diff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const today = () => new Date().toLocaleDateString('sv-SE'), keyOf = i => i.product_id || i.id;
const T = (db, sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } };
const ends = p => { const s = day(p.start_date), e = day(p.end_date) || s; return { s, e: e < s ? s : e }; };

function board(db, from, n) {
  const to = addDays(from, n - 1), t0 = today(), inWin = x => x.s <= to && x.e >= from;
  const all = db.prepare("SELECT id, name, start_date, end_date, status FROM projects WHERE deleted_at IS NULL AND status IN ('active', 'completed')").all(), dated = all.filter(p => isDay(day(p.start_date))).map(p => ({ id: p.id, name: p.name, done: p.status !== 'active', ...ends(p) }));
  const count = db.prepare('SELECT COUNT(*) n FROM project_items WHERE project_id = ?'), projects = dated.filter(inWin).sort((a, b) => a.s.localeCompare(b.s) || a.e.localeCompare(b.e) || a.name.localeCompare(b.name, 'de')).map(p => ({ ...p, items: count.get(p.id).n, problems: p.done || p.e < t0 ? 0 : shortage.project(db, p.id).length }));
  // Geräte
  const I = db.prepare('SELECT i.id, i.name, i.product_id, i.bulk, i.qty_total, i.qty_defect, i.condition, i.case_id, i.is_fixed_installed, i.checked_out_by, i.checked_out_at, i.checked_out_project_id, c.name AS cat, p.name AS top FROM items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN categories p ON p.id = c.parent_id WHERE i.deleted_at IS NULL').all(), by = new Map(I.map(i => [i.id, i])), R = new Map();
  const inCase = new Map(); I.forEach(i => { if (i.case_id && !i.bulk) inCase.set(i.case_id, [...(inCase.get(i.case_id) || []), i]); }); const bulkIn = new Map(); T(db, 'SELECT case_id, item_id, qty FROM case_bulk').forEach(r => bulkIn.set(r.case_id, [...(bulkIn.get(r.case_id) || []), r]));
  I.forEach(i => { if (i.is_fixed_installed) return; const k = keyOf(i), h = R.get(k) || { key: k, id: i.id, name: i.name, cat: i.top ? `${i.top} › ${i.cat}` : i.cat || 'Ohne Kategorie', total: 0, uses: new Map() }; h.total += i.bulk ? Math.max(0, (i.qty_total || 0) - (i.qty_defect || 0)) : i.condition === 'defekt' ? 0 : 1; R.set(k, h); });
  const use = (i, u, q) => { const r = i && R.get(keyOf(i)); if (!r) return; const h = r.uses.get(u.k) || { ...u, q: 0, units: new Set() }; if (!i.bulk) { if (h.units.has(i.id)) return; h.units.add(i.id); } h.q += q; r.uses.set(u.k, h); }, caseUse = (id, u) => { (inCase.get(id) || []).forEach(i => use(i, u, 1)); (bulkIn.get(id) || []).forEach(b => use(by.get(b.item_id), u, b.qty)); };
  const act = new Map(dated.filter(p => !p.done && inWin(p)).map(p => [p.id, { k: 'p' + p.id, type: 'project', pid: p.id, label: p.name, s: p.s, e: p.e }]));
  db.prepare("SELECT project_id, item_id, case_id, qty FROM project_items WHERE COALESCE(return_status, 'pending') != 'returned'").all().forEach(r => { const u = act.get(r.project_id); if (!u) return; if (r.item_id) { const i = by.get(r.item_id); use(i, u, i && i.bulk ? r.qty || 1 : 1); } else if (r.case_id) caseUse(r.case_id, u); });
  T(db, "SELECT r.id, r.title, r.item_id, r.case_id, r.start_date, r.end_date, r.qty FROM reservations r WHERE r.start_date != '' AND " + require('./holds').COUNTS).forEach(r => { const x = ends(r); if (!isDay(x.s) || !inWin(x)) return; const u = { k: 'r' + r.id, type: 'reservation', label: r.title || 'Vormerkung', ...x }; if (r.item_id) { const i = by.get(r.item_id); use(i, u, i && i.bulk ? r.qty || 1 : 1); } else if (r.case_id) caseUse(r.case_id, u); });
  I.filter(i => !i.bulk && i.checked_out_by && !i.checked_out_project_id).forEach(i => { const s = day(i.checked_out_at) || t0, x = { s: s > t0 ? t0 : s, e: t0 }; if (inWin(x)) use(i, { k: 'o' + i.id, type: 'out', label: 'Unterwegs', ...x }, 1); });
  const rows = [...R.values()].map(r => {
    const bars = [...r.uses.values()].sort((a, b) => a.s.localeCompare(b.s) || a.label.localeCompare(b.label, 'de')), over = [];
    if (bars.length > 1 || (bars[0] && bars[0].q > r.total)) for (let d = from > t0 ? from : t0; d <= to; d = addDays(d, 1)) if (bars.reduce((a, b) => a + (b.s <= d && b.e >= d ? b.q : 0), 0) > r.total) over.push(d);
    bars.forEach(a => { a.dup = a.type !== 'out' && a.e >= t0 && bars.some(b => b !== a && b.type !== 'out' && b.s <= a.e && b.e >= a.s && [...a.units].some(u => b.units.has(u))); });
    return { key: r.key, id: r.id, name: r.name, cat: r.cat, total: r.total, over, bars: bars.map(({ k, units, ...b }) => b) };
  }).sort((a, b) => a.cat.localeCompare(b.cat, 'de') || a.name.localeCompare(b.name, 'de'));
  return { from, to, days: n, today: t0, projects, rows, undated: all.filter(p => p.status === 'active' && !isDay(day(p.start_date))).map(p => ({ id: p.id, name: p.name })) };
}

// ── Projektblatt: was ist offen, und gibt es für ein doppelt verplantes Stück ein freies gleiches? ──
const targets = (db, id) => db.prepare("SELECT item_id, case_id, qty FROM project_items WHERE project_id = ? AND return_status = 'pending'").all(id).map(r => r.item_id ? { item_id: r.item_id, qty: r.qty || 1 } : { case_id: r.case_id });
const clash = (db, p, item) => shortage.check(db, { targets: [{ item_id: item }], start: p.start_date, end: p.end_date, project_id: p.id });
function freeTwin(db, p, itemId) {
  const it = db.prepare('SELECT id, product_id, bulk FROM items WHERE id = ?').get(itemId); if (!it || it.bulk || !it.product_id) return null;
  if (db.prepare("SELECT 1 FROM project_items WHERE project_id = ? AND item_id = ? AND (packed_at IS NOT NULL OR return_status != 'pending')").get(p.id, itemId)) return null;
  const L = db.prepare("SELECT id, name, unit_label, case_id FROM items WHERE product_id = ? AND id != ? AND deleted_at IS NULL AND COALESCE(is_fixed_installed, 0) = 0 AND condition != 'defekt' AND id NOT IN (SELECT item_id FROM project_items WHERE project_id = ? AND item_id IS NOT NULL) AND COALESCE(case_id, '') NOT IN (SELECT case_id FROM project_items WHERE project_id = ? AND item_id IS NULL AND case_id IS NOT NULL) ORDER BY case_id IS NOT NULL, unit_label").all(it.product_id, it.id, p.id, p.id);
  return L.find(x => !clash(db, p, x.id).length) || null;
}
function sheet(db, p) {
  const L = p.status === 'active' ? shortage.project(db, p.id) : [], seen = new Map();
  return { id: p.id, name: p.name, ...(p.start_date ? ends(p) : { s: null, e: null }), done: p.status !== 'active', problems: L.map(x => { let twin = null; if (x.item_id && ['project', 'reservation'].includes(x.kind)) { if (!seen.has(x.item_id)) seen.set(x.item_id, freeTwin(db, p, x.item_id)); twin = seen.get(x.item_id); } return { ...x, twin: twin ? { id: twin.id, name: twin.name + (twin.unit_label ? ' ' + twin.unit_label : '') } : null }; }) };
}

// ── Verschieben: alles, was an einem Tag hängt, wandert um dieselbe Zahl Tage mit ──
const MOVES = [   // Tabelle, Spalte, Name, Zusatzbedingung
  ['events', 'date', 'Termin|Termine', ''], ['schedule_items', 'day', 'Programmpunkt|Programmpunkte', ''], ['event_shifts', 'day', 'Schicht|Schichten', ''], ['project_tasks', 'due', 'offene Aufgabe|offene Aufgaben', 'AND done_at IS NULL'],
  ['adv_acts', 'day', 'Auftritt im Advancing|Auftritte im Advancing', ''], ['handovers', 'planned_date', 'geplante Übergabe|geplante Übergaben', 'AND signed_at IS NULL'], ['event_shifts', 'reply_by', null, ''], ['event_groups', 'reg_until', null, '']];
const LISTS = [['event_zones', 'days'], ['event_groups', 'days'], ['event_persons', 'days']];   // Tage als Liste „2026-05-01,2026-05-02“
function preview(db, p, start) {
  if (p.status !== 'active') throw err('Das Projekt ist abgeschlossen und lässt sich nicht verschieben.'); if (!isDay(start)) throw err('Bitte einen gültigen Tag angeben.'); if (!isDay(day(p.start_date))) throw err('Das Projekt hat noch keinen Zeitraum.');
  const o = ends(p), delta = diff(o.s, start), s = start, e = addDays(o.e, delta), t0 = today(), txt = L => [...new Set(L.map(x => `${x.name}: ${x.label}`))];
  if (Math.abs(delta) > 1100) throw err('So weit lässt sich ein Projekt nicht verschieben.');
  const tg = targets(db, p.id), ck = (a, b) => txt(shortage.check(db, { targets: tg, start: a, end: b, project_id: p.id }).filter(x => !(x.kind === 'out' && a > t0))), before = ck(o.s, o.e), after = ck(s, e);
  const moves = MOVES.filter(m => m[2]).map(([t, c, label, w]) => ({ label, n: T(db, `SELECT COUNT(*) n FROM ${t} WHERE project_id = ? AND COALESCE(${c}, '') != '' ${w}`, p.id).reduce((a, r) => a + r.n, 0) })).filter(m => m.n).map(m => ({ ...m, label: m.label.split('|')[m.n === 1 ? 0 : 1] }));
  const again = T(db, "SELECT COUNT(*) n FROM event_shift_persons x JOIN event_shifts s ON s.id = x.shift_id WHERE s.project_id = ? AND x.state = 'yes' AND COALESCE(s.day, '') != ''", p.id).reduce((a, r) => a + r.n, 0), warn = [];
  if (o.s <= t0) warn.push('Das Projekt hat schon begonnen.'); if (s < t0) warn.push('Der neue Beginn liegt in der Vergangenheit.');
  if (db.prepare('SELECT 1 FROM project_items WHERE project_id = ? AND packed_at IS NOT NULL AND returned_at IS NULL').get(p.id)) warn.push('Es ist schon Equipment gepackt.');
  const late = T(db, "SELECT COUNT(*) n FROM project_tasks WHERE project_id = ? AND done_at IS NULL AND due IS NOT NULL AND date(due, ?) < ?", p.id, `${delta} days`, t0).reduce((a, r) => a + r.n, 0); if (delta < 0 && late) warn.push(late === 1 ? 'Eine Aufgabe wäre danach überfällig.' : `${late} Aufgaben wären danach überfällig.`);
  const docs = T(db, "SELECT COUNT(*) n FROM documents WHERE project_id = ? AND status != 'cancelled'", p.id).reduce((a, r) => a + r.n, 0); if (docs) warn.push('Belege behalten ihr altes Datum. Bitte prüfen.');
  const same = db.prepare("SELECT name FROM projects WHERE id != ? AND deleted_at IS NULL AND status = 'active' AND COALESCE(start_date, '') != '' AND substr(start_date, 1, 10) <= ? AND substr(COALESCE(NULLIF(end_date, ''), start_date), 1, 10) >= ? ORDER BY start_date").all(p.id, e, s).map(x => x.name);
  const away = T(db, 'SELECT DISTINCT name FROM absences WHERE d_from <= ? AND d_to >= ? ORDER BY name', e, s).map(x => x.name);
  return { id: p.id, name: p.name, old: o, s, e, delta, neu: after.filter(x => !before.includes(x)), stay: after.filter(x => before.includes(x)).length, solved: before.filter(x => !after.includes(x)).length, moves, again, warn, same, away };
}
function move(db, p, start) {
  const v = preview(db, p, start); if (!v.delta) return v; const d = `${v.delta > 0 ? '+' : ''}${v.delta} days`, now = new Date().toISOString();
  db.transaction(() => {
    db.prepare('UPDATE projects SET start_date = ?, end_date = ? WHERE id = ?').run(v.s, day(p.end_date) ? v.e : p.end_date, p.id);
    const have = t => db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
    MOVES.forEach(([t, c, , w]) => { if (have(t)) db.prepare(`UPDATE ${t} SET ${c} = date(substr(${c}, 1, 10), ?) || substr(${c}, 11) WHERE project_id = ? AND date(substr(${c}, 1, 10)) IS NOT NULL ${w}`).run(d, p.id); });
    LISTS.forEach(([t, c]) => { if (have(t)) db.prepare(`SELECT id, ${c} AS v FROM ${t} WHERE project_id = ? AND COALESCE(${c}, '') != ''`).all(p.id).forEach(r => { db.prepare(`UPDATE ${t} SET ${c} = ? WHERE id = ?`).run(String(r.v).split(',').map(x => isDay(x.trim()) ? addDays(x.trim(), v.delta) : x).join(','), r.id); }); });
    if (have('event_shift_persons')) db.prepare("UPDATE event_shift_persons SET state = 'ask', at = ? WHERE state = 'yes' AND shift_id IN (SELECT id FROM event_shifts WHERE project_id = ? AND COALESCE(day, '') != '')").run(now, p.id); // Zusagen galten für den alten Tag
  })();
  return v;
}

function register(app, { getDb, logger }) {
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Zeitleiste] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const proj = (db, id) => { const p = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(id); if (!p) throw err('Projekt nicht gefunden', 404); return p; };
  app.get('/api/dispo', wrap((req, res, db) => res.json(board(db, isDay(req.query.from) ? req.query.from : today(), Math.max(7, Math.min(120, parseInt(req.query.days, 10) || 42))))));
  app.get('/api/projects/:id/dispo', wrap((req, res, db) => res.json(sheet(db, proj(db, req.params.id)))));
  app.get('/api/projects/:id/move', wrap((req, res, db) => res.json(preview(db, proj(db, req.params.id), String(req.query.start || '')))));
  app.post('/api/projects/:id/move', wrap((req, res, db) => { const p = proj(db, req.params.id), b = req.body || {}; if (b.from && b.from !== day(p.start_date)) throw err('Das Projekt wurde inzwischen verschoben. Bitte neu laden.', 409); const v = move(db, p, String(b.start || '')); logger.info(`[Zeitleiste] Projekt "${p.name}" um ${v.delta} Tage verschoben.`); res.json(v); }));
  app.post('/api/projects/:id/swap', wrap((req, res, db) => {
    const p = proj(db, req.params.id), id = String((req.body || {}).item_id || ''), pi = db.prepare('SELECT id FROM project_items WHERE project_id = ? AND item_id = ?').get(p.id, id); if (!pi) throw err('Der Artikel ist nicht im Projekt.', 404);
    const t = freeTwin(db, p, id); if (!t) throw err('Es ist kein gleiches Stück mehr frei.', 409); db.prepare('UPDATE project_items SET item_id = ? WHERE id = ?').run(t.id, pi.id); res.json(sheet(db, p));
  }));
}
module.exports = { register, board, preview, move };
