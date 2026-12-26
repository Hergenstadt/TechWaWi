// ═══════════════════════════════════════════════════════════════════════════════
// Verfügbarkeit im Zeitraum (seit 3.411.12): Was fehlt, was ist doppelt verplant, was ist defekt?
// Eine Stelle für die Warnung beim Buchen (/api/check-booking) und die Problemliste im Projekt (/api/projects/:id/shortages).
// Mengenartikel werden gerechnet: Bestand − defekt − unterwegs ohne Termin − höchste gleichzeitige Planung im Zeitraum.
// ═══════════════════════════════════════════════════════════════════════════════
const bulk = require('./bulk');
const holds = require('./holds');   // Vormerkungen aus Belegen: nie doppelt zählen
const OWN = holds.FOREIGN.replace('?', '@p') + " AND COALESCE(r.document_id, '') NOT IN (SELECT value FROM json_each(@d))";
const day = d => String(d || '').slice(0, 10);
const fmt = d => d ? day(d).split('-').reverse().join('.') : '';
const span = (a, b) => `${fmt(a)}${b && day(b) !== day(a) ? ' – ' + fmt(b) : ''}`;
const today = () => new Date().toLocaleDateString('sv-SE');

// Wie viele Stück eines Mengenartikels sind von s bis e durchgehend frei? pid/rid = eigenes Projekt bzw. eigene Vormerkung zählen nicht mit.
function bulkFree(db, itemId, s, e, pid, rid, docs) {
  const it = db.prepare('SELECT id, name, qty_total, qty_defect FROM items WHERE id = ?').get(itemId), use = [];
  // geplant in anderen Projekten: direkt oder als Inhalt eines Cases
  db.prepare(`SELECT p.id, p.name, p.start_date s, COALESCE(NULLIF(p.end_date, ''), p.start_date) e, SUM(x.q) q FROM (
        SELECT project_id, COALESCE(qty, 1) q FROM project_items WHERE item_id = @i AND return_status = 'pending'
        UNION ALL SELECT pi.project_id, cb.qty FROM project_items pi JOIN case_bulk cb ON cb.case_id = pi.case_id WHERE pi.item_id IS NULL AND cb.item_id = @i AND pi.return_status = 'pending') x
      JOIN projects p ON p.id = x.project_id WHERE p.status = 'active' AND p.deleted_at IS NULL AND COALESCE(p.start_date, '') != '' AND p.id != @p
        AND substr(p.start_date, 1, 10) <= @e AND substr(COALESCE(NULLIF(p.end_date, ''), p.start_date), 1, 10) >= @s GROUP BY p.id`).all({ i: itemId, p: pid || '', s, e })
    .forEach(p => use.push({ pid: p.id, label: `Projekt „${p.name}“`, s: day(p.s), e: day(p.e), q: p.q }));
  db.prepare(`SELECT r.title, r.start_date s, r.end_date e, COALESCE(r.qty, 1) q FROM reservations r WHERE r.item_id = @i AND r.start_date != '' AND r.id != @r AND r.start_date <= @e AND r.end_date >= @s AND ${OWN}
      UNION ALL SELECT r.title, r.start_date, r.end_date, cb.qty FROM reservations r JOIN case_bulk cb ON cb.case_id = r.case_id WHERE cb.item_id = @i AND r.start_date != '' AND r.id != @r AND r.start_date <= @e AND r.end_date >= @s AND ${OWN}`).all({ i: itemId, r: rid || '', s, e, p: pid || '-', d: JSON.stringify(docs || []) })
    .forEach(r => use.push({ label: `Vormerkung „${r.title}“`, s: day(r.s), e: day(r.e), q: r.q }));
  // schon unterwegs, ohne dass es oben als Planung zählt: hat kein Rückgabedatum, fehlt also für alles, was jetzt beginnt
  if (s <= today()) bulk.holders(db, itemId).forEach(h => {
    if (h.project_id && (h.project_id === pid || use.some(u => u.pid === h.project_id))) return;
    use.push({ label: `unterwegs${h.project ? ' in „' + h.project + '“' : h.case_name ? ' mit „' + h.case_name + '“' : h.who ? ' bei ' + h.who : ''}`, s, e, q: h.qty });
  });
  let peak = 0;
  [s, ...use.map(u => u.s).filter(d => d > s && d <= e)].forEach(d => { peak = Math.max(peak, use.reduce((n, u) => n + (u.s <= d && u.e >= d ? u.q : 0), 0)); });
  const total = it.qty_total || 0, defect = it.qty_defect || 0;
  return { total, defect, free: Math.max(0, total - defect - peak), use };
}
function bulkProblem(db, itemId, want, s, e, pid, rid) {
  const f = bulkFree(db, itemId, s, e, pid, rid); if (want <= f.free) return null;
  const why = f.use.sort((a, b) => b.q - a.q).slice(0, 3).map(u => `${u.q}× ${u.label}`); if (f.defect) why.push(`${f.defect}× defekt`);
  return { kind: 'short', short: want - f.free, free: f.free, label: `${want - f.free} ${want - f.free === 1 ? 'fehlt' : 'fehlen'} (gebraucht ${want}, frei ${f.free} von ${f.total}${why.length ? '; ' + why.join(', ') : ''})` };
}

const late = (db, ids, e) => { try { return require('./checks').late(db, ids, e); } catch (x) { return []; } }; // abgelaufene Prüfungen bis zum Ende des Zeitraums
// targets: [{ item_id, qty } | { case_id }]
function check(db, { targets, start, end, project_id, reservation_id }) {
  const s = day(start) || today(), e0 = day(end) || s, e = e0 < s ? s : e0, pid = project_id || null, rid = reservation_id || null, out = [];
  // Derselbe Mengenartikel kann direkt und in Cases vorkommen: erst zusammenzählen, dann einmal prüfen
  const want = new Map(), addWant = (id, q, t) => { const w = want.get(id) || { q: 0, t }; w.q += q; want.set(id, w); };
  (Array.isArray(targets) ? targets : []).slice(0, 500).forEach(t => {
    const iid = t && t.item_id || null, cid = t && t.case_id || null;
    let name, caseId = null, ids = [], who = null;
    if (iid) {
      const it = db.prepare('SELECT id, name, case_id, bulk, condition, checked_out_by, checked_out_project_id FROM items WHERE id = ? AND deleted_at IS NULL').get(iid);
      if (!it) return;
      if (it.bulk) return addWant(it.id, Math.max(1, parseInt(t.qty, 10) || 1), t);
      name = it.name; caseId = it.case_id; ids = [it.id]; who = it;
      if (it.condition === 'defekt') out.push({ target: t, name, kind: 'defect', label: 'ist als defekt gemeldet' });
      late(db, [it.id], e).forEach(x => out.push({ target: t, name, kind: 'check', label: x.label }));
    } else if (cid) {
      const c = db.prepare('SELECT id, name, checked_out_by, checked_out_project_id FROM cases WHERE id = ?').get(cid);
      if (!c) return; name = c.name; caseId = c.id; who = c;
      const inside = db.prepare('SELECT id, name, condition FROM items WHERE case_id = ? AND deleted_at IS NULL').all(c.id); ids = inside.map(x => x.id);
      const bad = inside.filter(x => x.condition === 'defekt');
      if (bad.length) out.push({ target: t, name, kind: 'defect', label: 'enthält Defektes: ' + bad.map(x => x.name).join(', ') });
      late(db, ids, e).forEach(x => out.push({ target: t, name, kind: 'check', label: `${x.name}: ${x.label}` }));
      db.prepare('SELECT cb.item_id, cb.qty FROM case_bulk cb JOIN items i ON i.id = cb.item_id WHERE cb.case_id = ? AND i.deleted_at IS NULL').all(c.id).forEach(b => addWant(b.item_id, b.qty, t));
    } else return;
    if (who.checked_out_by && (!pid || who.checked_out_project_id !== pid)) {
      const u = db.prepare('SELECT name FROM users WHERE id = ?').get(who.checked_out_by);
      out.push({ target: t, name, kind: 'out', label: 'aktuell ausgeliehen' + (u ? ' von ' + u.name : '') });
    }
    const ph = ids.length ? ids.map(() => '?').join(',') : "''";
    db.prepare(`SELECT DISTINCT p.id, p.name, p.start_date, p.end_date FROM project_items pi JOIN projects p ON p.id = pi.project_id
        WHERE (pi.item_id IN (${ph}) OR (pi.item_id IS NULL AND pi.case_id = ?)) AND p.status = 'active' AND p.deleted_at IS NULL
          AND pi.return_status != 'returned' AND p.start_date IS NOT NULL AND p.start_date != '' AND p.id != ?
          AND p.start_date <= ? AND COALESCE(NULLIF(p.end_date, ''), p.start_date) >= ?`).all(...ids, caseId, pid || '', e, s)
      .forEach(p => out.push({ target: t, name, kind: 'project', label: `Projekt „${p.name}“ (${span(p.start_date, p.end_date)})` }));
    db.prepare(`SELECT r.title, r.start_date, r.end_date, u.name as user_name FROM reservations r LEFT JOIN users u ON u.id = r.user_id
        WHERE (r.item_id IN (${ph}) OR r.case_id = ?) AND r.start_date != '' AND r.id != ? AND r.start_date <= ? AND r.end_date >= ? AND ${holds.FOREIGN}`).all(...ids, caseId || '', rid || '', e, s, pid || '-')
      .forEach(r => out.push({ target: t, name, kind: 'reservation', label: `Vormerkung „${r.title}“ (${span(r.start_date, r.end_date)}${r.user_name ? ', ' + r.user_name : ''})` }));
  });
  want.forEach((w, id) => { const p = bulkProblem(db, id, w.q, s, e, pid, rid); if (p) out.push({ target: w.t, item_id: id, name: db.prepare('SELECT name FROM items WHERE id = ?').get(id).name, ...p }); late(db, [id], e).forEach(x => out.push({ target: w.t, item_id: id, name: x.name, kind: 'check', label: x.label })); });
  return out;
}

// Problemliste eines Projekts: nur was noch offen ist
function project(db, id) {
  const p = db.prepare('SELECT id, status, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!p || p.status !== 'active') return [];
  const targets = db.prepare("SELECT item_id, case_id, qty FROM project_items WHERE project_id = ? AND return_status = 'pending'").all(id).map(r => r.item_id ? { item_id: r.item_id, qty: r.qty || 1 } : { case_id: r.case_id });
  const dated = !!day(p.start_date), later = dated && day(p.start_date) > today();
  return check(db, { targets, start: p.start_date, end: p.end_date, project_id: id })
    .filter(x => x.kind === 'defect' || x.kind === 'check' || x.kind === 'short' || dated).filter(x => !(x.kind === 'out' && later))
    .map(x => ({ item_id: x.item_id || (x.target && x.target.item_id) || null, case_id: x.item_id ? null : (x.target && x.target.case_id) || null, name: x.name, kind: x.kind, label: x.label, short: x.short }));
}
module.exports = { check, project, bulkFree };
