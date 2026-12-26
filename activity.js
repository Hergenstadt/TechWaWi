// Dauerhaftes Protokoll aller Änderungen an Artikeln, Cases, Kabeln und Kisten (seit 3.83).
// Wird als Middleware über die Schreib-Routen gelegt: vorher/nachher wird verglichen, nur echte Änderungen landen im Verlauf.
const { v4: uuidv4 } = require('uuid');
const logger = require('./logger');

const TRACK = [
  { re: /^\/api\/items(?:\/([^/]+))?$/, table: 'items', type: 'Artikel' },
  { re: /^\/api\/cases(?:\/([^/]+))?$/, table: 'cases', type: 'Case' },
  { re: /^\/api\/cables\/items(?:\/([^/]+))?$/, table: 'cable_items', type: 'Kabel' },
  { re: /^\/api\/cables\/boxes(?:\/([^/]+))?$/, table: 'cable_boxes', type: 'Kiste' },
];
const IGNORE = new Set(['updated_at', 'checked_out_at', 'last_seen_at', 'specs_json', 'image_path']);
const FIELD_LABEL = { name: 'Name', kind: 'Art', variant: 'Zusatz', length_m: 'Länge', note: 'Notiz', description: 'Beschreibung', serial_number: 'Seriennummer', condition: 'Zustand', category_id: 'Kategorie', location_id: 'Lagerort', case_id: 'Case', manufacturer: 'Hersteller', model: 'Modell', ean: 'EAN', rentable: 'Vermietbar', is_fixed_installed: 'Fest verbaut', installed_location: 'Einbauort', unit_label: 'Einheit', class: 'Klasse', icon: 'Symbol', color: 'Farbe', location_name: 'Lagerort' };

let ready = false;
function ensure(db) {
  if (ready) return;
  db.exec(`CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, user_id TEXT,
    kind TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT, entity_id TEXT, entity_name TEXT, detail TEXT
  ); CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at);`);
  ready = true;
}

const rowName = (r) => r ? (r.name || [r.kind, r.variant].filter(Boolean).join(' ') + (r.length_m != null ? ' · ' + String(r.length_m).replace('.', ',') + ' m' : '') || 'Eintrag') : '';
const snap = (db, table, id) => { try { return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) || null; } catch (e) { return null; } };

function diff(before, after) {
  const out = {};
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  keys.forEach(k => {
    if (IGNORE.has(k) || /_at$/.test(k) || k === 'id' || k === 'qr_code' || k === 'product_id' || k === 'created_at') return;
    const a = before ? before[k] : undefined, b = after ? after[k] : undefined;
    if (String(a ?? '') !== String(b ?? '')) out[FIELD_LABEL[k] || k] = [a ?? '', b ?? ''];
  });
  return out;
}

function middleware(getDb) {
  return (req, res, next) => {
    if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return next();
    const full = req.originalUrl.split('?')[0]; // im app.use('/api') ist req.path ohne /api
    const hit = TRACK.map(t => ({ t, m: t.re.exec(full) })).find(x => x.m);
    if (!hit) return next();
    const { t, m } = hit;
    const id = m[1] ? decodeURIComponent(m[1]) : null;
    if (!id && req.method !== 'POST') return next();
    let db;
    try { db = getDb(); ensure(db); } catch (e) { return next(); }
    const before = id ? snap(db, t.table, id) : null;
    const userId = req.user ? req.user.userId : null;
    const oldJson = res.json.bind(res);
    let body = null;
    res.json = (b) => { body = b; return oldJson(b); };
    res.on('finish', () => {
      try {
        if (res.statusCode >= 300) return;
        // Anlegen kann mehrere Kabel auf einmal liefern (body.ids), sonst eine ID
        const ids = (body && Array.isArray(body.ids) ? body.ids : [id || (body && body.id)]).filter(Boolean);
        ids.forEach(newId => {
          let action, detail = '', after = null;
          if (req.method === 'DELETE') { action = 'Gelöscht'; }
          else if (req.method === 'POST') { action = 'Angelegt'; after = snap(db, t.table, newId); }
          else {
            after = snap(db, t.table, newId);
            const d = diff(before, after);
            if (!Object.keys(d).length) return;
            action = 'Geändert';
            detail = JSON.stringify(d).slice(0, 2000);
          }
          const name = rowName(after || before || body);
          db.prepare('INSERT INTO activity_log (id, user_id, kind, action, entity_type, entity_id, entity_name, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(uuidv4(), userId, 'aenderung', action, t.type, newId, name, detail);
        });
      } catch (e) { logger.warn('[Verlauf] Eintrag nicht gespeichert: ' + e.message); }
    });
    next();
  };
}

module.exports = { middleware, ensure, FIELD_LABEL };
