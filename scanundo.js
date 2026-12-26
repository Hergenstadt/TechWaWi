// ═══════════════════════════════════════════════════════════════════════════════
// Fehlscan zurücknehmen (seit 3.411.14): Vor jeder Buchung der Lager-Station wird der Stand der betroffenen Zeilen gemerkt.
// Zurückgenommen wird nur, wenn sich seitdem nichts daran geändert hat. Liegt im Speicher, nach einem Neustart also weg.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto');
const store = new Map(), TTL = 12 * 3600e3, MAX = 1000;
const IT = ['checked_out_by', 'checked_out_at', 'checked_out_project_id', 'location_id', 'qty_total', 'qty_out', 'qty_defect'], CS = ['checked_out_by', 'checked_out_at', 'checked_out_project_id', 'location_id'];
const ph = a => a.map(() => '?').join(',') || "''";
function snap(db, ids, caseId) {
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  return { items: all(`SELECT id, ${IT.join(', ')} FROM items WHERE id IN (${ph(ids)}) ORDER BY id`, ...ids), cases: caseId ? all(`SELECT id, ${CS.join(', ')} FROM cases WHERE id = ?`, caseId) : [],
    pi: all(`SELECT * FROM project_items WHERE item_id IN (${ph(ids)}) OR (case_id IS NOT NULL AND case_id = ?) ORDER BY id`, ...ids, caseId || ''), stock: all(`SELECT * FROM item_stock WHERE item_id IN (${ph(ids)}) ORDER BY item_id, location_id`, ...ids),
    moves: all(`SELECT id FROM item_moves WHERE item_id IN (${ph(ids)}) ORDER BY id`, ...ids).map(r => r.id), co: all(`SELECT id FROM checkouts WHERE item_id IN (${ph(ids)}) OR (case_id IS NOT NULL AND case_id = ?) ORDER BY id`, ...ids, caseId || '').map(r => r.id) };
}
function begin(db, item, cs) {
  const ids = item ? [item.id] : [...new Set(db.prepare('SELECT id FROM items WHERE case_id = ? UNION SELECT item_id FROM case_bulk WHERE case_id = ?').all(cs.id, cs.id).map(r => r.id))];
  return { ids, caseId: cs ? cs.id : null, before: snap(db, ids, cs ? cs.id : null) };
}
function commit(db, b, userId, label) {
  b.after = JSON.stringify(snap(db, b.ids, b.caseId)); if (b.after === JSON.stringify(b.before)) return undefined;
  const id = crypto.randomUUID(); store.set(id, { ...b, userId, label, at: Date.now() });
  for (const [k, v] of store) { if (store.size <= MAX && Date.now() - v.at < TTL) break; store.delete(k); }
  return id;
}
function undo(db, id, userId) {
  const u = store.get(id), err = (m, s) => Object.assign(new Error(m), { status: s });
  if (!u || u.userId !== userId || Date.now() - u.at > TTL) throw err('Dieser Scan lässt sich nicht mehr zurücknehmen. Bitte normal zurückbuchen.', 410);
  db.transaction(() => {
    if (JSON.stringify(snap(db, u.ids, u.caseId)) !== u.after) throw err('Seit dem Scan hat sich hier etwas geändert. Bitte normal zurückbuchen.', 409);
    const now = JSON.parse(u.after), B = u.before, gone = (a, b) => a.filter(x => !b.includes(x));
    gone(now.moves, B.moves).forEach(i => db.prepare('DELETE FROM item_moves WHERE id = ?').run(i)); gone(now.co, B.co).forEach(i => db.prepare('DELETE FROM checkouts WHERE id = ?').run(i));
    B.items.forEach(r => db.prepare(`UPDATE items SET ${IT.map(c => c + ' = ?').join(', ')} WHERE id = ?`).run(...IT.map(c => r[c]), r.id)); B.cases.forEach(r => db.prepare(`UPDATE cases SET ${CS.map(c => c + ' = ?').join(', ')} WHERE id = ?`).run(...CS.map(c => r[c]), r.id));
    const keep = new Set(B.pi.map(r => r.id)); now.pi.filter(r => !keep.has(r.id)).forEach(r => db.prepare('DELETE FROM project_items WHERE id = ?').run(r.id));
    B.pi.forEach(r => { const c = Object.keys(r).filter(k => k !== 'id'); db.prepare(`UPDATE project_items SET ${c.map(k => k + ' = ?').join(', ')} WHERE id = ?`).run(...c.map(k => r[k]), r.id); });
    u.ids.forEach(i => db.prepare('DELETE FROM item_stock WHERE item_id = ?').run(i)); B.stock.forEach(r => { const c = Object.keys(r); db.prepare(`INSERT INTO item_stock (${c.join(', ')}) VALUES (${ph(c)})`).run(...c.map(k => r[k])); });
  })();
  store.delete(id); return u;
}
module.exports = { begin, commit, undo };
