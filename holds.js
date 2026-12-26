// ═══════════════════════════════════════════════════════════════════════════════
// Vormerkungen aus Belegen (seit 3.411.32)
// Eine Vormerkung, die aus einem Angebot oder Auftrag stammt, gehört zu genau diesem Vorgang. Steht dasselbe Equipment
// schon im Projekt des Belegs, zählt sie nirgends ein zweites Mal, und der eigene Vorgang meldet sich nie selbst als Problem.
// ═══════════════════════════════════════════════════════════════════════════════
const tryExec = (db, sql) => { try { db.exec(sql); } catch (e) { /* gibt es schon */ } };

// SQL-Bedingung: Vormerkung „r“ ist durch das Projekt ihres Belegs abgedeckt
const COVERED = `EXISTS (SELECT 1 FROM documents hd JOIN projects hp ON hp.id = hd.project_id AND hp.deleted_at IS NULL JOIN project_items hi ON hi.project_id = hp.id
  WHERE hd.id = r.document_id AND COALESCE(hp.start_date, '') != '' AND ((r.item_id IS NOT NULL AND hi.item_id = r.item_id) OR (hi.item_id IS NULL AND hi.case_id = COALESCE(r.case_id, (SELECT hx.case_id FROM items hx WHERE hx.id = r.item_id)))))`;
const COUNTS = `NOT ${COVERED}`;
// dasselbe, und Vormerkungen aus Belegen des genannten Projekts zählen für dieses Projekt nicht (ein Parameter)
const FOREIGN = `${COUNTS} AND COALESCE((SELECT hd2.project_id FROM documents hd2 WHERE hd2.id = r.document_id), '') != ?`;

function init(db) {
  tryExec(db, 'ALTER TABLE reservations ADD COLUMN document_id TEXT');
  tryExec(db, 'CREATE INDEX IF NOT EXISTS idx_res_doc ON reservations(document_id)');
  // Ältere automatische Vormerkungen über Belegnummer und Titel zuordnen
  try {
    db.prepare("SELECT id, title FROM reservations WHERE document_id IS NULL AND notes LIKE 'Automatisch aus %'").all().forEach(r => {
      const d = db.prepare("SELECT id FROM documents WHERE number IS NOT NULL AND number = ? AND type IN ('offer', 'order')").get(String(r.title).split(' · ')[0]);
      if (d) db.prepare('UPDATE reservations SET document_id = ? WHERE id = ?').run(d.id, r.id);
    });
  } catch (e) { /* Belege noch nie genutzt */ }
}

// Alle Belege desselben Vorgangs: Angebot → Auftrag → Rechnung, in beide Richtungen
function chain(db, id) {
  const out = new Set(); let todo = [id];
  while (todo.length && out.size < 200) {
    const x = todo.pop(); if (!x || out.has(x)) continue; out.add(x);
    const d = db.prepare('SELECT source_document_id FROM documents WHERE id = ?').get(x); if (d && d.source_document_id) todo.push(d.source_document_id);
    db.prepare('SELECT id FROM documents WHERE source_document_id = ?').all(x).forEach(c => todo.push(c.id));
  }
  return [...out];
}

// Exemplare desselben Produkts, das genannte zuerst; fest Verbautes und Defektes hilft nicht aus
function pool(db, itemId) {
  const it = db.prepare('SELECT id, product_id, condition, is_fixed_installed FROM items WHERE id = ? AND deleted_at IS NULL').get(itemId); if (!it) return [];
  const twins = it.product_id ? db.prepare("SELECT id, condition, is_fixed_installed FROM items WHERE product_id = ? AND id != ? AND deleted_at IS NULL AND COALESCE(is_external, 0) = 0 ORDER BY created_at, rowid").all(it.product_id, it.id) : [];
  return [it, ...twins].filter(x => x.condition !== 'defekt' && !x.is_fixed_installed).map(x => x.id);
}
// Was belegt dieses Stück im Zeitraum? Eigenes Projekt und eigener Vorgang zählen nicht.
function busy(db, col, id, from, to, projectId, docs) {
  const own = JSON.stringify(docs || []), caseOf = col === 'item_id' ? (db.prepare('SELECT case_id FROM items WHERE id = ?').get(id) || {}).case_id : null;
  const res = db.prepare(`SELECT r.title, r.start_date, r.end_date, u.name AS user_name FROM reservations r LEFT JOIN users u ON u.id = r.user_id
    WHERE (r.${col} = ? OR (? IS NOT NULL AND r.case_id = ?)) AND r.start_date != '' AND r.start_date <= ? AND r.end_date >= ? AND COALESCE(r.document_id, '') NOT IN (SELECT value FROM json_each(?)) AND ${FOREIGN}`).all(id, caseOf || null, caseOf || null, to, from, own, projectId || '-');
  const pro = db.prepare(`SELECT DISTINCT p.id, p.name, p.start_date, p.end_date FROM project_items pi JOIN projects p ON p.id = pi.project_id
    WHERE (pi.${col} = ? OR (? IS NOT NULL AND pi.item_id IS NULL AND pi.case_id = ?)) AND p.deleted_at IS NULL AND p.status = 'active' AND COALESCE(pi.return_status, 'pending') != 'returned' AND COALESCE(p.start_date, '') != '' AND p.start_date <= ? AND COALESCE(NULLIF(p.end_date, ''), p.start_date) >= ? AND p.id != ?`).all(id, caseOf || null, caseOf || null, to, from, projectId || '-');
  return { res, pro };
}

// Angebot abgesagt: seine Vormerkungen fallen weg
function release(db, docId) { try { return db.prepare('DELETE FROM reservations WHERE document_id = ?').run(docId).changes; } catch (e) { return 0; } }

module.exports = { init, COUNTS, FOREIGN, chain, pool, busy, release };
