// ════════════════════════════════════════════════════════════════════════════
// Kabel & Material (seit 3.71): Mengenartikel statt Einzelgeräte
// • Kabelarten (z. B. „XLR 5 m“) mit Bestand je Kabelkiste und Mindestbestand
// • Kabelkisten mit eigenem QR-Code und Lagerort (mehrere Lager möglich)
// • Bewegungen: Zugang, Entnahme (optional für ein Projekt), Rückgabe mit Zählen, Schwund, Inventur
// Recht: wie Artikel (Tab „Artikel“ / „Scanner“ / „Projekte“ zum Ändern).
// ════════════════════════════════════════════════════════════════════════════

const crypto = require('crypto');
const uuid = () => crypto.randomUUID();

class CableError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
const MKINDS = ['Tape', 'Befestigung', 'Verbrauch', 'Beschriftung', 'Sonstiges'];
const KINDS = ['XLR', 'Klinke', 'DMX', 'HDMI', 'DisplayPort', 'LAN', 'Strom', 'Powercon', 'Speakon', 'SDI', 'USB', 'Sonstiges'];
const ACTIONS = ['in', 'out', 'return', 'loss', 'count', 'defect', 'repair', 'scrap'];
// Anschlüsse für Adapter – key ist zugleich das Icon
const CONNECTORS = [
  ['xlr', 'XLR'], ['klinke635', 'Großklinke 6,3'], ['klinke35', 'Kleinklinke 3,5'], ['cinch', 'Cinch'], ['bnc', 'BNC'], ['speakon', 'Speakon'], 
  ['dmx', 'DMX'], 
  ['hdmi', 'HDMI'], ['minihdmi', 'Mini-HDMI'], ['microhdmi', 'Micro-HDMI'], ['displayport', 'DisplayPort'], ['dvi', 'DVI'], ['vga', 'VGA'],
  ['usba', 'USB-A'], ['usbb', 'USB-B'], ['usbc', 'USB-C'], ['microusb', 'Micro-USB'], ['lightning', 'Lightning'],
  ['rj45', 'RJ45 (LAN)'], ['rj11', 'RJ11 (Telefon)'], ['sata', 'SATA (Daten)'], ['toslink', 'Toslink'],
  ['xlr5', 'XLR 5-pol'], ['minixlr', 'Mini-XLR'], ['midi', 'MIDI (DIN 5-pol)'], ['banana', 'Bananenstecker'], ['klinke25', 'Klinke 2,5'],
  ['minidp', 'Mini-DisplayPort'], ['scart', 'SCART'], ['svideo', 'S-Video'],
  ['ethercon', 'etherCON'], ['usbmini', 'Mini-USB'], ['firewire', 'FireWire'], ['esata', 'eSATA'], ['rs232', 'RS-232 (DB9)'],
  
  ['fiber_fc', 'FC Glasfaser'], ['fiber_e2000', 'E2000 Glasfaser'],
  // Strom: nach Verbreitung sortiert, jeder Eintrag ist ein eigener Steckertyp
  ['schuko', 'Schuko (Typ F)'], ['eurostecker', 'Euro-Flachstecker'], ['kaltgeraet', 'Kaltgerät (C13/C14)'], ['c19', 'C19/C20 (16 A)'], ['c7', 'C7 (Euro 8)'], ['c5', 'C5 (Kleeblatt)'],
  ['cee', 'CEE 16 A'], ['cee32', 'CEE 32 A'], ['cee63', 'CEE 63 A'], ['powercon', 'Powercon (blau/grau)'], ['true1', 'Powercon True1'], ['barrel', 'DC-Hohlstecker'],
  ['fiber_lc', 'LC Glasfaser'], ['fiber_sc', 'SC Glasfaser'], ['fiber_st', 'ST Glasfaser'], ['fiber_mpo', 'MPO/MTP Glasfaser'],
].map(([key, label]) => ({ key, label }));
const CONN_GROUP = {
  xlr: 'Audio', klinke635: 'Audio', klinke35: 'Audio', cinch: 'Audio', speakon: 'Audio', toslink: 'Audio',
  hdmi: 'Video', minihdmi: 'Video', microhdmi: 'Video', displayport: 'Video', dvi: 'Video', vga: 'Video', bnc: 'Video',
  usba: 'Daten', usbb: 'Daten', usbc: 'Daten', microusb: 'Daten', lightning: 'Daten', rj45: 'Daten', rj11: 'Daten', sata: 'Daten', dmx: 'Daten',
  powercon: 'Strom', schuko: 'Strom', cee: 'Strom', kaltgeraet: 'Strom', c19: 'Strom', barrel: 'Strom',
  xlr5: 'Audio', minixlr: 'Audio', midi: 'Audio', banana: 'Audio', klinke25: 'Audio',
  minidp: 'Video', scart: 'Video', svideo: 'Video',
  ethercon: 'Daten', usbmini: 'Daten', firewire: 'Daten', esata: 'Daten', rs232: 'Daten',
  c5: 'Strom', c7: 'Strom', eurostecker: 'Strom', cee32: 'Strom', cee63: 'Strom', true1: 'Strom',
  fiber_fc: 'Glasfaser', fiber_e2000: 'Glasfaser',
  fiber_lc: 'Glasfaser', fiber_sc: 'Glasfaser', fiber_st: 'Glasfaser', fiber_mpo: 'Glasfaser',
};
const CONN_LABEL = Object.fromEntries(CONNECTORS.map(c => [c.key, c.label]));
// labels: Schlüssel → Anzeigename (feste Anschlüsse plus eigene aus den Einstellungen)
const endText = (conn, gender, count, labels = CONN_LABEL) => {
  const n = Number(count) > 1 ? Number(count) + '× ' : '';
  const g = gender === 'M' ? ' Stecker' : gender === 'F' ? ' Buchse' : '';
  return n + (labels[conn] || conn) + g;
};
// Adapter-Bezeichnung: die Enden stehen in der Reihenfolge, in der sie gewählt wurden (A → B)
const adapterName = (a, b, labels = CONN_LABEL) => { const x = endText(a.conn, a.gender, a.count, labels), y = endText(b.conn, b.gender, b.count, labels); return x + ' → ' + y; };
// Kabel mit Anschlüssen an den Enden: Was ist „üblich“ für eine Kabelart? Nur Abweichungen landen in der Bezeichnung (z. B. XLR-Verlängerung).
const MF_STD = new Set(['xlr', 'xlr5', 'minixlr', 'dmx', 'powercon', 'true1', 'cee', 'cee32', 'cee63', 'c19', 'speakon', 'schuko', 'eurostecker', 'c5', 'c7']); // üblich: Stecker an einem Ende, Buchse am anderen
const stdEnds = (key) => key === 'kaltgeraet' ? [{ conn: 'kaltgeraet', gender: 'F' }, { conn: 'schuko', gender: 'M' }] // Netzkabel: Kaltgerätebuchse (C13) → Schuko-Stecker
  : MF_STD.has(key) ? [{ conn: key, gender: 'M' }, { conn: key, gender: 'F' }] : [{ conn: key, gender: 'M' }, { conn: key, gender: 'M' }];
const endsSuffix = (key, a, b, labels = CONN_LABEL) => {
  if (!key || !a || !b) return '';
  const sig = (e) => e.conn + ':' + (e.gender || ''), std = stdEnds(key).map(sig).sort().join('|');
  if ([a, b].map(sig).sort().join('|') === std) return '';
  const gt = (g) => g === 'M' ? 'Stecker' : g === 'F' ? 'Buchse' : '';
  if (a.conn === b.conn) { const g = [a.gender, b.gender].join(''); return g === 'MF' ? 'Verlängerung (Stecker → Buchse)' : g === 'FM' ? 'Verlängerung (Buchse → Stecker)' : g === 'MM' ? 'Stecker → Stecker' : g === 'FF' ? 'Buchse → Buchse' : ''; }
  return endText(a.conn, a.gender, 1, labels) + ' → ' + endText(b.conn, b.gender, 1, labels);
};
const keyOfKind = (kind, labels = CONN_LABEL) => { const k = String(kind || '').trim().toLowerCase(); return Object.keys(labels).find(x => String(labels[x]).toLowerCase() === k) || ''; };
const parseEnd = (e, label, labels = CONN_LABEL, hidden = new Set()) => {
  const conn = String((e && e.conn) || ''); if (!labels[conn]) throw new CableError(`Bitte den Anschluss für ${label} wählen.`);
  if (hidden.has(conn)) throw new CableError(`„${labels[conn]}“ ist ausgeblendet. In den Einstellungen wieder einblenden.`);
  const gender = ['M', 'F', ''].includes(e.gender) ? e.gender : '';
  const count = Math.min(4, Math.max(1, num(e.count, 1)));
  return { conn, gender, count };
};
// Defekt-Pool je Kiste: defect (aus Bestand raus) · repair (zurück in die Kiste) · scrap (ausgeschieden → Schwund)
const defectSum = (db, where, id) => db.prepare(`SELECT COALESCE(SUM(CASE action WHEN 'defect' THEN qty WHEN 'repair' THEN -qty WHEN 'scrap' THEN -qty ELSE 0 END), 0) AS n FROM cable_moves WHERE ${where} = ? AND action IN ('defect','repair','scrap')`).get(id).n;

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cable_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      variant TEXT NOT NULL DEFAULT '',
      length_m REAL,
      min_qty INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_cable_items_u ON cable_items(kind, variant, COALESCE(length_m, -1)) WHERE archived = 0;
    CREATE TABLE IF NOT EXISTS cable_boxes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      qr_code TEXT UNIQUE NOT NULL,
      location_id TEXT REFERENCES locations(id),
      note TEXT,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS cable_stock (
      item_id TEXT NOT NULL REFERENCES cable_items(id) ON DELETE CASCADE,
      box_id TEXT NOT NULL REFERENCES cable_boxes(id) ON DELETE CASCADE,
      qty INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (item_id, box_id)
    );
    CREATE TABLE IF NOT EXISTS cable_moves (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      box_id TEXT,
      action TEXT NOT NULL,           -- in | out | return | loss | count
      qty INTEGER NOT NULL,           -- bei count: Differenz (kann negativ sein)
      ref TEXT,                       -- Projekt-ID oder u:<Nutzer-ID> (wer hat es mitgenommen)
      project_id TEXT,
      user_id TEXT,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_cable_moves_item ON cable_moves(item_id);
    CREATE INDEX IF NOT EXISTS idx_cable_moves_ref ON cable_moves(ref);
    CREATE INDEX IF NOT EXISTS idx_cable_moves_created ON cable_moves(created_at);
    CREATE TABLE IF NOT EXISTS cable_settings (key TEXT PRIMARY KEY, value TEXT);
  `);
  try { db.exec("ALTER TABLE cable_items ADD COLUMN category_id TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_moves ADD COLUMN holder_id TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_moves ADD COLUMN restored INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_moves ADD COLUMN disposed INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_boxes ADD COLUMN loose INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_items ADD COLUMN class TEXT NOT NULL DEFAULT 'cable'"); } catch (e) {}
  // Adapter: zwei Enden (Anschluss, Stecker/Buchse, Anzahl bei Y-Kabeln) – die Art heißt immer „Adapter“, die Bezeichnung ist der sortierte Name
  db.exec(`CREATE TABLE IF NOT EXISTS shopping_list (
    id TEXT PRIMARY KEY, text TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, url TEXT, prio TEXT NOT NULL DEFAULT 'need',
    done INTEGER NOT NULL DEFAULT 0, created_by TEXT, done_by TEXT, done_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  try { db.exec("ALTER TABLE cable_items ADD COLUMN unit TEXT NOT NULL DEFAULT ''"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_items ADD COLUMN foreign_qty INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
  try { db.exec("ALTER TABLE cable_items ADD COLUMN owner TEXT"); } catch (e) {}
  db.exec(`
    CREATE TABLE IF NOT EXISTS cable_packs (id TEXT PRIMARY KEY, name TEXT NOT NULL, note TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS cable_pack_lines (pack_id TEXT NOT NULL REFERENCES cable_packs(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES cable_items(id), qty INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (pack_id, item_id));
  `);
  try { db.exec("ALTER TABLE cable_items ADD COLUMN ends_sfx TEXT"); } catch (e) {}
  for (const c of ["a_conn TEXT", "a_gender TEXT", "a_count INTEGER NOT NULL DEFAULT 1", "b_conn TEXT", "b_gender TEXT", "b_count INTEGER NOT NULL DEFAULT 1"]) { try { db.exec("ALTER TABLE cable_items ADD COLUMN " + c); } catch (e) {} }
  // Eigener Tab „Kabel“: bestehende Rollen bekommen dasselbe Recht wie „Artikel“ (einmalig)
  try {
    if (!db.prepare("SELECT 1 FROM cable_settings WHERE key = 'perm_migrated'").get()) {
      db.exec("INSERT OR IGNORE INTO role_perms (role_id, tab, level) SELECT role_id, 'cables', level FROM role_perms WHERE tab = 'items'");
      db.prepare("INSERT INTO cable_settings (key, value) VALUES ('perm_migrated', '1')").run();
    }
  } catch (e) {}
}

const lenLabel = (m) => (m === null || m === undefined || m === '' ? '' : `${String(Number(m)).replace('.', ',')} m`);
const itemLabel = (i) => i.class === 'material' ? (i.variant || i.kind) : i.class === 'adapter' ? [i.variant, lenLabel(i.length_m)].filter(Boolean).join(' · ') : [i.variant && String(i.variant).toLowerCase().startsWith(String(i.kind).toLowerCase() + ' ') ? '' : i.kind, i.variant, lenLabel(i.length_m)].filter(Boolean).join(' ');
const num = (v, d = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
// Längen trennen: Leerzeichen, Semikolon oder Komma mit Leerzeichen danach. „7,5“ bleibt eine Länge (deutsches Komma).
const LEN_SPLIT = /\s*;\s*|,(?!\d)\s*|\s+/;
const parseLen = (v) => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(',', '.').replace(/m$/i, '').trim()); if (!Number.isFinite(n) || n < 0 || n > 1000) throw new CableError('Ungültige Länge: ' + v); return Math.round(n * 100) / 100; };

function register(app, { getDb, logger }) {
  initSchema(getDb());
  // ── Anschlüsse: feste Liste + eigene + ausgeblendete + geänderte Symbole (Einstellungen → Kabel-Anschlüsse) ──
  const readJson = (db, key, d) => { try { const r = db.prepare('SELECT value FROM cable_settings WHERE key = ?').get(key); const v = r ? JSON.parse(r.value) : d; return v === null || v === undefined ? d : v; } catch (e) { return d; } };
  const writeJson = (db, key, v) => db.prepare('INSERT INTO cable_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(v));
  const connIcons = (db) => { const o = readJson(db, 'conn_icons', {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const customConns = (db) => { const a = readJson(db, 'conn_custom', []); return Array.isArray(a) ? a.filter(c => c && /^[a-z0-9_]{1,40}$/.test(c.key) && c.label) : []; };
  const removedConns = (db) => { const a = readJson(db, 'conn_removed', []); return new Set(Array.isArray(a) ? a : []); };
  const hiddenConns = (db) => { const a = readJson(db, 'conn_hidden', []); return new Set(Array.isArray(a) ? a : []); };
  const labelMap = (db) => ({ ...CONN_LABEL, ...Object.fromEntries(customConns(db).map(c => [c.key, c.label])) });
  function connList(db) {
    const ov = connIcons(db), hid = hiddenConns(db), rem = removedConns(db), used = {}, usedLabel = {};
    db.prepare("SELECT a_conn, b_conn FROM cable_items WHERE class = 'adapter' AND archived = 0").all().forEach(r => { new Set([r.a_conn, r.b_conn]).forEach(k => { if (k) used[k] = (used[k] || 0) + 1; }); });
    db.prepare("SELECT kind, COUNT(*) n FROM cable_items WHERE class NOT IN ('adapter', 'material') AND archived = 0 GROUP BY kind").all().forEach(r => { usedLabel[String(r.kind).toLowerCase()] = r.n; });
    const u = (key, label) => (used[key] || 0) + (usedLabel[label.toLowerCase()] || 0);
    return [
      ...CONNECTORS.filter(c => !rem.has(c.key)).map(c => ({ key: c.key, label: c.label, group: CONN_GROUP[c.key] || 'Sonstige', custom: false, hidden: hid.has(c.key), default_icon: c.key, icon: ov[c.key] || c.key, used: u(c.key, c.label) })),
      ...customConns(db).map(c => ({ key: c.key, label: c.label, group: 'Eigene', custom: true, hidden: hid.has(c.key), default_icon: 'plug', icon: c.icon || 'plug', used: u(c.key, c.label) })),
    ];
  }
  // Adapter-Bezeichnungen aus den gespeicherten Enden neu berechnen (Enden stehen in fester Reihenfolge).
  // Gibt es die neue Bezeichnung schon, bleibt der Adapter unverändert.
  function recomputeAdapters(db) {
    const labels = labelMap(db);
    const rows = db.prepare("SELECT id, variant, a_conn, a_gender, a_count, b_conn, b_gender, b_count FROM cable_items WHERE class = 'adapter'").all();
    const upd = db.prepare('UPDATE cable_items SET variant = ?, a_conn = ?, a_gender = ?, a_count = ?, b_conn = ?, b_gender = ?, b_count = ? WHERE id = ?');
    let n = 0;
    rows.forEach(r => {
      try {
        if (!labels[r.a_conn] || !labels[r.b_conn]) return;
        const ends = [{ conn: r.a_conn, gender: r.a_gender || '', count: r.a_count || 1 }, { conn: r.b_conn, gender: r.b_gender || '', count: r.b_count || 1 }];
        const name = adapterName(ends[0], ends[1], labels);
        if (name !== r.variant) { upd.run(name, ends[0].conn, ends[0].gender, ends[0].count, ends[1].conn, ends[1].gender, ends[1].count, r.id); n++; }
      } catch (e) { logger.warn('[Kabel] Adapter konnte nicht umbenannt werden: ' + (r.id || '') + ' ' + e.message); }
    });
    return n;
  }
  // Einmalig: Adapter auf die Namen Großklinke / Kleinklinke umstellen
  try {
    const dbm = getDb();
    if (!dbm.prepare("SELECT 1 FROM cable_settings WHERE key = 'conn_names_v4'").get()) {
      dbm.prepare("UPDATE cable_items SET a_conn = 'eurostecker' WHERE a_conn = 'euro'").run();
      dbm.prepare("UPDATE cable_items SET b_conn = 'eurostecker' WHERE b_conn = 'euro'").run();
      recomputeAdapters(dbm);
      dbm.prepare("INSERT OR REPLACE INTO cable_settings (key, value) VALUES ('conn_names_v4', '1')").run();
    }
  } catch (e) { logger.warn('[Kabel] Umbenennung der Anschlüsse übersprungen: ' + e.message); }
  // Material-Arten: eine verwaltbare Liste wie die Anschlüsse (Einstellungen), keine Kategorien (seit 3.102)
  const MAT_DEFAULT = [['Tape', 'tape'], ['Befestigung', 'wrench'], ['Batterien & Akkus', 'battery'], ['Beschriftung', 'tag'], ['Reinigung & Pflege', 'sparkles'], ['Leuchtmittel', 'bulb'], ['Speichermedien', 'sdkarte'], ['Rigging & Gurte', 'truss'], ['Verbrauch', 'box'], ['Sonstiges', 'box']];
  const iconOk = (v) => /^[A-Za-z0-9_]{1,40}$/.test(v);
  const slugOf = (t) => String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 18) || 'art';
  const matKinds = (db) => {
    let a = readJson(db, 'mat_kinds', null);
    if (!Array.isArray(a)) { a = MAT_DEFAULT.map(([label, icon]) => ({ key: 'm_' + slugOf(label), label, icon })); writeJson(db, 'mat_kinds', a); }
    return a.filter(c => c && c.key && c.label);
  };
  function matList(db) {
    const used = {};
    db.prepare("SELECT kind, COUNT(*) n FROM cable_items WHERE class = 'material' AND archived = 0 GROUP BY kind").all().forEach(r => { used[String(r.kind).toLowerCase()] = r.n; });
    return matKinds(db).map(c => ({ key: c.key, label: c.label, icon: c.icon || 'box', hidden: !!c.hidden, used: used[c.label.toLowerCase()] || 0 }));
  }
  // Einmalig: Kabelarten und Material-Arten aus den Kategorien lösen, Kategorien „Kabel“ und „Material“ auflösen
  try {
    const dbm = getDb();
    if (!dbm.prepare("SELECT 1 FROM cable_settings WHERE key = 'kind_lists_v1'").get()) {
      const cats = dbm.prepare('SELECT id, name, parent_id, icon FROM categories').all();
      const tops = cats.filter(c => !c.parent_id && /^(kabel|material)/i.test(c.name)), kidsOf = (id) => cats.filter(c => c.parent_id === id);
      const iconOfKind = {}; tops.forEach(t => kidsOf(t.id).forEach(k => { iconOfKind[k.name.toLowerCase()] = k.icon; }));
      const have = new Set(connList(dbm).map(c => c.label.toLowerCase())), cus = customConns(dbm);
      dbm.prepare("SELECT DISTINCT kind FROM cable_items WHERE class NOT IN ('adapter', 'material')").all().forEach(r => {
        const k = String(r.kind || '').trim();
        if (!k || have.has(k.toLowerCase()) || k.length > 30 || /[→<>]/.test(k)) return;
        const ic = iconOfKind[k.toLowerCase()]; cus.push({ key: 'x_' + slugOf(k) + '_' + crypto.randomBytes(2).toString('hex'), label: k, icon: ic && iconOk(ic) ? ic : 'plug' }); have.add(k.toLowerCase());
      });
      writeJson(dbm, 'conn_custom', cus);
      const mk = matKinds(dbm), mhave = new Set(mk.map(c => c.label.toLowerCase()));
      dbm.prepare("SELECT DISTINCT kind FROM cable_items WHERE class = 'material'").all().forEach(r => {
        const k = String(r.kind || '').trim(); if (!k || mhave.has(k.toLowerCase())) return;
        mk.push({ key: 'm_' + slugOf(k) + '_' + crypto.randomBytes(2).toString('hex'), label: k.slice(0, 30), icon: iconOfKind[k.toLowerCase()] && iconOk(iconOfKind[k.toLowerCase()]) ? iconOfKind[k.toLowerCase()] : 'box' }); mhave.add(k.toLowerCase());
      });
      writeJson(dbm, 'mat_kinds', mk);
      dbm.prepare('UPDATE cable_items SET category_id = NULL WHERE category_id IS NOT NULL').run();
      const inUse = (id) => dbm.prepare('SELECT COUNT(*) n FROM items WHERE category_id = ?').get(id).n > 0;
      tops.forEach(t => {
        kidsOf(t.id).forEach(k => { if (!inUse(k.id)) dbm.prepare('DELETE FROM categories WHERE id = ?').run(k.id); });
        if (!inUse(t.id) && !dbm.prepare('SELECT 1 FROM categories WHERE parent_id = ?').get(t.id)) dbm.prepare('DELETE FROM categories WHERE id = ?').run(t.id);
      });
      dbm.prepare("INSERT OR REPLACE INTO cable_settings (key, value) VALUES ('kind_lists_v1', '1')").run();
    }
  } catch (e) { logger.warn('[Kabel] Umstellung der Kabel- und Material-Arten übersprungen: ' + e.message); }
  const adminOnly = (req) => { if (!req.user || req.user.role !== 'admin') throw new CableError('Nur Admins dürfen Anschlüsse ändern.', 403); };
  const wrap = (fn) => (req, res) => {
    const fail = (e) => {
      if (e instanceof CableError || e.status) return res.status(e.status || 400).json({ error: e.message });
      if (/UNIQUE/.test(e.message || '')) return res.status(409).json({ error: 'Diese Kabelart gibt es schon.' });
      logger.error(`[Kabel] ${req.method} ${req.originalUrl}`, e);
      res.status(500).json({ error: 'Interner Fehler: ' + e.message });
    };
    try { const r = fn(req, res); if (r && typeof r.catch === 'function') r.catch(fail); } catch (e) { fail(e); }
  };
  const getSetting = (db, k, d) => { const r = db.prepare('SELECT value FROM cable_settings WHERE key = ?').get(k); return r ? r.value : d; };

  // ── Übersicht: alles auf einmal (Kabelarten, Kisten, unterwegs) ─────────
  function overview(db, uid) {
    const items = db.prepare('SELECT * FROM cable_items WHERE archived = 0 ORDER BY kind COLLATE NOCASE, variant COLLATE NOCASE, COALESCE(length_m, 0)').all();
    const boxes = db.prepare(`SELECT b.*, l.name AS location_name, u.name AS owner_name, u.color AS owner_color
      FROM cable_boxes b LEFT JOIN locations l ON l.id = b.location_id LEFT JOIN users u ON u.id = l.owner_user_id
      WHERE b.archived = 0 ORDER BY b.name COLLATE NOCASE`).all();
    const stock = db.prepare('SELECT item_id, box_id, qty FROM cable_stock').all();
    const out = db.prepare(`SELECT item_id, SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN CASE WHEN box_id IS NULL THEN -qty ELSE 0 END ELSE 0 END) AS n FROM cable_moves WHERE action IN ('out','return','loss') GROUP BY item_id`).all();
    const outMap = Object.fromEntries(out.map(r => [r.item_id, Math.max(0, r.n || 0)]));
    // Was hat der angemeldete Nutzer selbst unterwegs? Nur das kann er mit „+“ zurückbuchen.
    const outMine = uid ? Object.fromEntries(db.prepare(`SELECT item_id, SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN CASE WHEN box_id IS NULL THEN -qty ELSE 0 END ELSE 0 END) AS n FROM cable_moves WHERE action IN ('out','return','loss') AND COALESCE(holder_id, user_id) = ? GROUP BY item_id`).all(uid).map(r => [r.item_id, Math.max(0, r.n || 0)])) : {};
    const outFrom = new Set(db.prepare("SELECT DISTINCT item_id, box_id FROM cable_moves WHERE action = 'out' AND box_id IS NOT NULL").all().map(r => r.item_id + '|' + r.box_id));
    const byItem = {}, byBox = {};
    stock.forEach(s => { (byItem[s.item_id] = byItem[s.item_id] || []).push({ box_id: s.box_id, qty: s.qty }); byBox[s.box_id] = (byBox[s.box_id] || 0) + s.qty; });
    const boxMap = Object.fromEntries(boxes.map(b => [b.id, b]));
    const connBy = {}; connList(db).forEach(c => { connBy[c.label.toLowerCase()] = c; });
    const matBy = {}; matList(db).forEach(c => { matBy[c.label.toLowerCase()] = c; });
    items.forEach(i => {
      const k = String(i.kind || '').toLowerCase();
      const hit = i.class === 'material' ? matBy[k] : i.class === 'adapter' ? null : connBy[k];
      i.icon = hit ? (hit.icon || hit.key) : null; i.color = null;
      i.label = itemLabel(i);
      // Standorte mit 0 Stück verschwinden, sobald nichts mehr unterwegs ist; solange noch Kabel unterwegs sind, bleibt die Kiste stehen, aus der ausgebucht wurde
      i.boxes = (byItem[i.id] || []).filter(x => boxMap[x.box_id] && (x.qty > 0 || (outMap[i.id] > 0 && outFrom.has(i.id + '|' + x.box_id)))).map(x => ({ ...x, loose: boxMap[x.box_id].loose, name: boxMap[x.box_id].name, location_id: boxMap[x.box_id].location_id, location_name: boxMap[x.box_id].location_name })).sort((a, b) => b.qty - a.qty);
      i.total = i.boxes.reduce((a, x) => a + x.qty, 0);
      i.foreign = Math.max(0, i.foreign_qty || 0); i.own = Math.max(0, i.total - i.foreign);
      i.out = outMap[i.id] || 0; i.out_mine = Math.min(i.out, outMine[i.id] || 0);
      i.boxes.sort((a, b) => b.qty - a.qty);
      i.low = false;
    });
    const lastRows = db.prepare('SELECT item_id, box_id FROM cable_moves WHERE box_id IS NOT NULL ORDER BY created_at DESC, rowid DESC').all(); const lastBox = {}; lastRows.forEach(r => { if (!lastBox[r.item_id]) lastBox[r.item_id] = r.box_id; });
    items.forEach(i => { i.last_box_id = lastBox[i.id] && boxMap[lastBox[i.id]] ? lastBox[i.id] : null; if (!i.boxes.length && i.last_box_id) i.boxes = [{ box_id: i.last_box_id, qty: 0, name: boxMap[i.last_box_id].name, location_id: boxMap[i.last_box_id].location_id, location_name: boxMap[i.last_box_id].location_name, loose: boxMap[i.last_box_id].loose }]; });
    boxes.forEach(b => { b.total = byBox[b.id] || 0; const here = items.filter(i => (byItem[i.id] || []).some(x => x.box_id === b.id && x.qty > 0)); b.kinds = [...new Set(here.map(i => i.kind))]; b.n_items = here.length; });
    items.forEach(i => { if (i.class === 'adapter') { i.connectors = [i.a_conn, i.b_conn]; } if (i.class === 'cable') i.variant_user = userVariant(i); });
    return { items, boxes, kinds: KINDS, mkinds: MKINDS, matkinds: matList(db), connectors: connList(db), label: { prefix: getSetting(db, 'label_prefix', 'TechWaWi'), white_mm: Number(getSetting(db, 'label_white_mm', '21')) } };
  }
  app.get('/api/cables', wrap((req, res) => res.json(overview(getDb(), req.user && req.user.userId))));

  // Anschlüsse verwalten (Einstellungen → Kabel-Anschlüsse, nur Admin)
  app.get('/api/cables/connectors', wrap((req, res) => res.json(connList(getDb()))));
  const nameOk = (db, label, exceptKey) => {
    const t = String(label || '').trim().replace(/\s+/g, ' ');
    if (!t) throw new CableError('Bitte einen Namen eingeben.');
    if (t.length > 30) throw new CableError('Der Name ist zu lang (höchstens 30 Zeichen).');
    if (/[→<>]/.test(t)) throw new CableError('Der Name darf kein „→“, „<“ oder „>“ enthalten.');
    const low = t.toLowerCase(), L = labelMap(db);
    const rm = removedConns(db); if (Object.keys(L).some(k => k !== exceptKey && !rm.has(k) && L[k].toLowerCase() === low)) throw new CableError('Diesen Anschluss gibt es schon.');
    return t;
  };
  app.post('/api/cables/connectors', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), b = req.body || {}, cus = customConns(db);
    if (cus.length >= 60) throw new CableError('Es sind höchstens 60 eigene Anschlüsse möglich.');
    const label = nameOk(db, b.label);
    const icon = String(b.icon || '').trim() || 'plug'; if (!iconOk(icon)) throw new CableError('Ungültiges Symbol.');
    const slug = label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 18) || 'anschluss';
    const key = 'x_' + slug + '_' + crypto.randomBytes(2).toString('hex');
    cus.push({ key, label, icon });
    writeJson(db, 'conn_custom', cus);
    logger.info(`[Kabel] ${req.user.name}: Anschluss „${label}“ angelegt`);
    res.json({ success: true, key, connectors: connList(db) });
  }));
  app.put('/api/cables/connectors/:key', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), key = req.params.key, b = req.body || {}, cus = customConns(db), cu = cus.find(c => c.key === key);
    if (!CONN_LABEL[key] && !cu) throw new CableError('Anschluss nicht gefunden.', 404);
    if (b.hidden !== undefined) { const h = hiddenConns(db); if (b.hidden) h.add(key); else h.delete(key); writeJson(db, 'conn_hidden', [...h]); }
    if (b.icon !== undefined) {
      const v = String(b.icon || '').trim();
      if (v && !iconOk(v)) throw new CableError('Ungültiges Symbol.');
      if (cu) { cu.icon = v || 'plug'; writeJson(db, 'conn_custom', cus); }
      else { const ov = connIcons(db); if (!v || v === key) delete ov[key]; else ov[key] = v; writeJson(db, 'conn_icons', ov); }
    }
    if (b.label !== undefined) {
      if (!cu) throw new CableError('Nur eigene Anschlüsse lassen sich umbenennen.');
      cu.label = nameOk(db, b.label, key); writeJson(db, 'conn_custom', cus); recomputeAdapters(db);
    }
    res.json({ success: true, connectors: connList(db) });
  }));
  app.delete('/api/cables/connectors/:key', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), key = req.params.key, cus = customConns(db), cu = cus.find(c => c.key === key), std = CONNECTORS.find(c => c.key === key);
    if (!cu && !std) throw new CableError('Anschluss nicht gefunden.', 404);
    const label = cu ? cu.label : std.label;
    const n = db.prepare("SELECT COUNT(*) AS n FROM cable_items WHERE archived = 0 AND ((class = 'adapter' AND (a_conn = ? OR b_conn = ?)) OR (class NOT IN ('adapter', 'material') AND lower(kind) = lower(?)))").get(key, key, label).n;
    if (n) throw new CableError(`„${label}“ wird noch von ${n} Kabel${n === 1 ? '' : 'n bzw. Adaptern'} verwendet. Entferne diese zuerst oder blende den Anschluss lieber aus.`);
    if (cu) writeJson(db, 'conn_custom', cus.filter(c => c.key !== key));
    else { const r = removedConns(db); r.add(key); writeJson(db, 'conn_removed', [...r]); }
    const h = hiddenConns(db); if (h.delete(key)) writeJson(db, 'conn_hidden', [...h]);
    logger.info(`[Kabel] ${req.user.name}: Anschluss „${label}“ gelöscht`);
    res.json({ success: true, connectors: connList(db) });
  }));
  // (3.88) bleibt für ältere Seiten erhalten
  app.put('/api/cables/connector-icons', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), b = (req.body && req.body.icons) || {}, ov = connIcons(db);
    Object.keys(b).forEach(k => {
      if (!CONN_LABEL[k]) return;
      const v = String(b[k] || '').trim();
      if (!v || v === k) { delete ov[k]; return; }
      if (!iconOk(v)) throw new CableError('Ungültiges Symbol.');
      ov[k] = v;
    });
    writeJson(db, 'conn_icons', ov);
    res.json({ success: true, connectors: connList(db) });
  }));

  // ── Material-Arten (wie Anschlüsse verwaltbar) ──────────────────────────
  const matName = (db, label, exceptKey) => {
    const t = String(label || '').trim().replace(/\s+/g, ' ');
    if (!t) throw new CableError('Bitte einen Namen eingeben.');
    if (t.length > 30) throw new CableError('Der Name ist zu lang (höchstens 30 Zeichen).');
    if (matKinds(db).some(c => c.key !== exceptKey && c.label.toLowerCase() === t.toLowerCase())) throw new CableError('Diese Material-Art gibt es schon.');
    return t;
  };
  app.get('/api/cables/matkinds', wrap((req, res) => res.json(matList(getDb()))));
  app.post('/api/cables/matkinds', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), b = req.body || {}, a = matKinds(db); if (a.length >= 60) throw new CableError('Es sind höchstens 60 Material-Arten möglich.');
    const label = matName(db, b.label), icon = String(b.icon || '').trim() || 'box'; if (!iconOk(icon)) throw new CableError('Ungültiges Symbol.');
    a.push({ key: 'm_' + slugOf(label) + '_' + crypto.randomBytes(2).toString('hex'), label, icon }); writeJson(db, 'mat_kinds', a);
    res.json({ success: true, matkinds: matList(db) });
  }));
  app.put('/api/cables/matkinds/:key', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), b = req.body || {}, a = matKinds(db), c = a.find(x => x.key === req.params.key); if (!c) throw new CableError('Material-Art nicht gefunden.', 404);
    if (b.icon !== undefined) { const v = String(b.icon || '').trim() || 'box'; if (!iconOk(v)) throw new CableError('Ungültiges Symbol.'); c.icon = v; }
    if (b.hidden !== undefined) c.hidden = !!b.hidden;
    if (b.label !== undefined) { const old = c.label; c.label = matName(db, b.label, c.key); if (old !== c.label) db.prepare("UPDATE cable_items SET kind = ? WHERE class = 'material' AND kind = ?").run(c.label, old); }
    writeJson(db, 'mat_kinds', a); res.json({ success: true, matkinds: matList(db) });
  }));
  app.delete('/api/cables/matkinds/:key', wrap((req, res) => {
    adminOnly(req);
    const db = getDb(), a = matKinds(db), c = a.find(x => x.key === req.params.key); if (!c) throw new CableError('Material-Art nicht gefunden.', 404);
    const n = db.prepare("SELECT COUNT(*) n FROM cable_items WHERE class = 'material' AND archived = 0 AND kind = ?").get(c.label).n;
    if (n) throw new CableError(`„${c.label}“ wird noch von ${n} Material${n === 1 ? '' : 'einträgen'} verwendet. Blende sie lieber aus.`);
    writeJson(db, 'mat_kinds', a.filter(x => x.key !== c.key)); res.json({ success: true, matkinds: matList(db) });
  }));

  // ── Kabelarten ──────────────────────────────────────────────────────────
  // Schnellanlage: eine Art mit mehreren Längen auf einmal („1, 2, 5, 10“)
  const fq = (b) => Math.min(100000, Math.max(0, parseInt(b.foreign_qty, 10) || 0)), ow = (b) => String(b.owner || '').trim().slice(0, 60) || null;
  // Bezeichnung des Kabels ohne den automatischen Zusatz aus den Enden
  const userVariant = (i) => { const v = String(i.variant || ''), sf = i.ends_sfx || ''; return sf && v.endsWith(sf) ? v.slice(0, v.length - sf.length).trim() : v; };
  // Enden eines Kabels (nur wenn die Art ein bekannter Anschluss ist): Spalten + Bezeichnung mit Zusatz bei Abweichung vom Üblichen
  function cableEnds(db, cls, kind, variant, b) {
    const none = { variant, cols: [null, null, 1, null, null, 1, null] };
    if (cls !== 'cable' || !b.a || !b.b) return none;
    const labels = labelMap(db), key = keyOfKind(kind, labels); if (!key) return none;
    const mk = (e) => ({ conn: String(e.conn || ''), gender: ['M', 'F', ''].includes(e.gender) ? e.gender : '', count: 1 });
    const A = mk(b.a), B = mk(b.b); if (!labels[A.conn] || !labels[B.conn]) throw new CableError('Bitte für beide Enden einen Anschluss wählen.');
    const sfx = endsSuffix(key, A, B, labels);
    return { variant: [variant, sfx].filter(Boolean).join(' '), cols: [A.conn, A.gender, 1, B.conn, B.gender, 1, sfx || null] };
  }
  app.post('/api/cables/items', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const cls = b.class === 'material' ? 'material' : b.class === 'adapter' ? 'adapter' : 'cable';
    if (cls === 'adapter') {
      const labels = labelMap(db), hid = hiddenConns(db);
      const [ea, eb] = [parseEnd(b.a, 'Seite A', labels, hid), parseEnd(b.b, 'Seite B', labels, hid)];
      const [a, bb] = [ea, eb]; // Reihenfolge wie gewählt
      const name = adapterName(a, bb, labels), nameRev = adapterName(bb, a, labels); // gleicher Adapter in umgekehrter Richtung zählt als „gibt es schon“
      const lens = Array.isArray(b.lengths) ? b.lengths : String(b.lengths !== undefined ? b.lengths : (b.length_m ?? '')).split(LEN_SPLIT).filter(s => s !== '');
      const lengths = lens.length ? lens.map(parseLen) : [null];
      const created = [], existing = [];
      db.transaction(() => lengths.forEach(l => {
        const ex = db.prepare('SELECT id FROM cable_items WHERE kind = ? AND variant IN (?, ?) AND COALESCE(length_m, -1) = ? AND archived = 0').get('Adapter', name, nameRev, l === null ? -1 : l);
        if (ex) { existing.push(ex.id); return; }
        const id = uuid(); db.prepare("INSERT INTO cable_items (id, kind, variant, length_m, min_qty, note, class, a_conn, a_gender, a_count, b_conn, b_gender, b_count, foreign_qty, owner) VALUES (?, 'Adapter', ?, ?, 0, ?, 'adapter', ?, ?, ?, ?, ?, ?, ?, ?)")
          .run(id, name, l, String(b.note || '').slice(0, 300) || null, a.conn, a.gender, a.count, bb.conn, bb.gender, bb.count, fq(b), ow(b));
        created.push(id);
      }))();
      return res.json({ success: true, created: created.length, ids: created, existing });
    }
    const cat = b.category_id ? db.prepare('SELECT id, name FROM categories WHERE id = ?').get(b.category_id) : null;
    const kind = cat ? cat.name : (String(b.kind || '').trim().slice(0, 40) || (cls === 'material' ? 'Sonstiges' : '')); if (!kind) throw new CableError('Bitte die Art angeben (z. B. XLR).');
    const variant = String(b.variant || '').trim().slice(0, 60);
    if (cls === 'material' && !variant) throw new CableError('Bitte eine Bezeichnung angeben (z. B. Gaffer-Tape schwarz).');
    const ends = cableEnds(db, cls, kind, variant, b);
    if (ends.variant.length > 90) throw new CableError('Die Bezeichnung ist zu lang.');
    const lens = cls === 'material' ? [] : Array.isArray(b.lengths) ? b.lengths : String(b.lengths !== undefined ? b.lengths : (b.length_m ?? '')).split(LEN_SPLIT).filter(s => s !== '');
    const lengths = lens.length ? lens.map(parseLen) : [null];
    const min = Math.max(0, num(b.min_qty));
    const created = [], existing = [];
    db.transaction(() => lengths.forEach(l => {
      const ex = db.prepare('SELECT id FROM cable_items WHERE kind = ? AND variant = ? AND COALESCE(length_m, -1) = ? AND archived = 0').get(kind, ends.variant, l === null ? -1 : l);
      if (ex) { existing.push(ex.id); return; }
      const id = uuid(); db.prepare('INSERT INTO cable_items (id, kind, variant, length_m, min_qty, note, class, category_id, unit, foreign_qty, owner, a_conn, a_gender, a_count, b_conn, b_gender, b_count, ends_sfx) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, kind, ends.variant, l, min, String(b.note || '').slice(0, 300) || null, cls, cat ? cat.id : null, cls === 'material' ? String(b.unit || '').trim().slice(0, 20) : '', fq(b), ow(b), ...ends.cols);
      created.push(id);
    }))();
    res.json({ success: true, created: created.length, ids: created, existing });
  }));
  app.put('/api/cables/items/:id', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const it = db.prepare('SELECT * FROM cable_items WHERE id = ?').get(req.params.id); if (!it) throw new CableError('Nicht gefunden', 404);
    const cat = b.category_id ? db.prepare('SELECT id, name FROM categories WHERE id = ?').get(b.category_id) : null;
    if (it.class === 'cable' && b.a && b.b) { // Enden geändert: Anschlüsse, Zusatztext und Bezeichnung neu berechnen
      const kindNew = cat ? cat.name : (b.kind !== undefined ? String(b.kind).trim().slice(0, 40) || it.kind : it.kind), e = cableEnds(db, 'cable', kindNew, b.variant !== undefined ? String(b.variant).trim().slice(0, 60) : userVariant(it), b);
      db.prepare('UPDATE cable_items SET variant = ?, a_conn = ?, a_gender = ?, a_count = ?, b_conn = ?, b_gender = ?, b_count = ?, ends_sfx = ? WHERE id = ?').run(e.variant, ...e.cols, it.id);
      b.variant = e.variant;
    } else if (it.class === 'cable' && b.variant !== undefined && it.ends_sfx) b.variant = [String(b.variant).trim().slice(0, 60), it.ends_sfx].filter(Boolean).join(' ');
    db.prepare('UPDATE cable_items SET kind = ?, variant = ?, length_m = ?, min_qty = ?, note = ?, category_id = ?, unit = ?, foreign_qty = ?, owner = ? WHERE id = ?').run(
      cat ? cat.name : (b.kind !== undefined ? String(b.kind).trim().slice(0, 40) || it.kind : it.kind),
      b.variant !== undefined ? String(b.variant).trim().slice(0, 60) : it.variant,
      b.length_m !== undefined ? parseLen(b.length_m) : it.length_m,
      b.min_qty !== undefined ? Math.max(0, num(b.min_qty)) : it.min_qty,
      b.note !== undefined ? String(b.note || '').slice(0, 300) || null : it.note,
      b.category_id !== undefined ? (cat ? cat.id : null) : it.category_id,
      b.unit !== undefined ? (it.class === 'material' ? String(b.unit || '').trim().slice(0, 20) : '') : (it.unit || ''),
      b.foreign_qty !== undefined ? fq(b) : it.foreign_qty || 0, b.owner !== undefined ? ow(b) : it.owner || null, it.id);
    res.json({ success: true });
  }));
  app.delete('/api/cables/items/:id', wrap((req, res) => {
    const db = getDb();
    const tot = db.prepare('SELECT COALESCE(SUM(qty), 0) n FROM cable_stock WHERE item_id = ?').get(req.params.id).n;
    if (tot > 0) throw new CableError(`Es liegen noch ${tot} Stück im Bestand. Zuerst ausbuchen (Schwund oder Entnahme).`, 409);
    if (defectSum(db, 'item_id', req.params.id) > 0) throw new CableError('Es gibt noch defekte Stücke. Zuerst reparieren oder ausscheiden.', 409);
    db.prepare('UPDATE cable_items SET archived = 1 WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  }));

  // ── Kabelkisten ─────────────────────────────────────────────────────────
  const nextBoxName = (db) => { const n = db.prepare('SELECT COUNT(*) c FROM cable_boxes WHERE loose = 0').get().c; return 'K-' + String(n + 1).padStart(2, '0'); };
  app.post('/api/cables/boxes', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const id = uuid(), name = String(b.name || '').trim().slice(0, 60) || nextBoxName(db);
    if (b.location_id && !db.prepare('SELECT 1 FROM locations WHERE id = ?').get(b.location_id)) throw new CableError('Lagerort nicht gefunden.');
    db.prepare('INSERT INTO cable_boxes (id, name, qr_code, location_id, note) VALUES (?, ?, ?, ?, ?)').run(id, name, 'KBOX-' + id, b.location_id || null, String(b.note || '').slice(0, 300) || null);
    res.json({ success: true, id, qr_code: 'KBOX-' + id, name });
  }));
  app.put('/api/cables/boxes/:id', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const bx = db.prepare('SELECT * FROM cable_boxes WHERE id = ?').get(req.params.id); if (!bx) throw new CableError('Nicht gefunden', 404);
    if (b.location_id && !db.prepare('SELECT 1 FROM locations WHERE id = ?').get(b.location_id)) throw new CableError('Lagerort nicht gefunden.');
    db.prepare('UPDATE cable_boxes SET name = ?, location_id = ?, note = ? WHERE id = ?').run(
      b.name !== undefined ? String(b.name).trim().slice(0, 60) || bx.name : bx.name,
      b.location_id !== undefined ? b.location_id || null : bx.location_id,
      b.note !== undefined ? String(b.note || '').slice(0, 300) || null : bx.note, bx.id);
    res.json({ success: true });
  }));
  app.delete('/api/cables/boxes/:id', wrap((req, res) => {
    const db = getDb();
    const tot = db.prepare('SELECT COALESCE(SUM(qty), 0) n FROM cable_stock WHERE box_id = ?').get(req.params.id).n;
    if (tot > 0) throw new CableError(`In der Kiste liegen noch ${tot} Kabel. Zuerst umlagern oder ausbuchen.`, 409);
    if (defectSum(db, 'box_id', req.params.id) > 0) throw new CableError('In der Kiste liegen noch defekte Kabel. Zuerst reparieren oder ausscheiden.', 409);
    db.prepare('UPDATE cable_boxes SET archived = 1 WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  }));
  // Inhalt einer Kiste (auch per QR-Code: /api/cables/box-by-qr/KBOX-…)
  const boxDetail = (db, id) => {
    const b = db.prepare(`SELECT b.*, l.name AS location_name FROM cable_boxes b LEFT JOIN locations l ON l.id = b.location_id WHERE b.id = ? AND b.archived = 0`).get(id);
    if (!b) return null;
    b.contents = db.prepare(`SELECT i.id AS item_id, i.kind, i.variant, i.length_m, s.qty FROM cable_stock s JOIN cable_items i ON i.id = s.item_id WHERE s.box_id = ? AND s.qty > 0 AND i.archived = 0 ORDER BY i.kind COLLATE NOCASE, COALESCE(i.length_m, 0)`).all(id).map(r => ({ ...r, label: itemLabel(r) }));
    b.total = b.contents.reduce((a, c) => a + c.qty, 0);
    return b;
  };
  app.get('/api/cables/boxes/:id', wrap((req, res) => { const b = boxDetail(getDb(), req.params.id); if (!b) throw new CableError('Kiste nicht gefunden', 404); res.json(b); }));
  app.get('/api/cables/box-by-qr/:qr', wrap((req, res) => {
    const r = getDb().prepare('SELECT id FROM cable_boxes WHERE qr_code = ? AND archived = 0').get(req.params.qr);
    if (!r) throw new CableError('Kiste nicht gefunden', 404); res.json(boxDetail(getDb(), r.id));
  }));

  // Lose Ware direkt an einem Lagerort (ohne Kiste) = unsichtbare „Lose“-Kiste je Lagerort
  const looseBox = (db, locId) => {
    if (!db.prepare('SELECT 1 FROM locations WHERE id = ?').get(locId)) throw new CableError('Lagerort nicht gefunden.');
    const ex = db.prepare('SELECT id FROM cable_boxes WHERE loose = 1 AND location_id = ? AND archived = 0').get(locId);
    if (ex) return ex.id;
    const id = uuid(); db.prepare("INSERT INTO cable_boxes (id, name, qr_code, location_id, loose) VALUES (?, 'Lose', ?, ?, 1)").run(id, 'KLOOSE-' + id, locId); return id;
  };

  // ── Bewegungen ──────────────────────────────────────────────────────────
  // Zeilen: [{ item_id, box_id, qty }] · action: in | out | return | loss | count
  // out: nimmt aus der Kiste (box_id Pflicht) · return: legt in Kiste zurück (box_id Pflicht)
  // in: Zugang/Neukauf in Kiste · loss: Schwund (aus „unterwegs“ oder aus Kiste, wenn box_id gesetzt) · count: Inventur – qty ist der gezählte Sollwert der Kiste
  app.post('/api/cables/move', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, user = req.user || {};
    const action = String(b.action || ''); if (!ACTIONS.includes(action)) throw new CableError('Unbekannte Aktion.');
    const lines = (Array.isArray(b.lines) ? b.lines : []).map(l => ({ item_id: l.item_id, box_id: String(l.box_id || '').startsWith('loc:') ? looseBox(db, String(l.box_id).slice(4)) : (l.box_id || null), qty: num(l.qty, -1) })).filter(l => l.item_id && (action === 'count' ? l.qty >= 0 : l.qty > 0));
    if (!lines.length) throw new CableError('Keine Menge angegeben.');
    let project = null;
    if (b.project_id) { project = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(b.project_id); if (!project) throw new CableError('Projekt nicht gefunden.'); }
    const ref = project ? project.id : (/^u:[\w-]+$/.test(String(b.ref || '')) && ['return', 'loss'].includes(action) ? b.ref : 'u:' + (user.userId || ''));
    const note = String(b.note || '').slice(0, 300) || null;
    // Wer hat es? Standard: der angemeldete Nutzer; beim Zurückgeben/Schwund kann der bisherige Halter angegeben werden
    const holder = (['return', 'loss'].includes(action) && b.holder_id && db.prepare('SELECT 1 FROM users WHERE id = ?').get(b.holder_id)) ? b.holder_id : (user.userId || null);
    const getQty = (it, bx) => { const r = db.prepare('SELECT qty FROM cable_stock WHERE item_id = ? AND box_id = ?').get(it, bx); return r ? r.qty : 0; };
    const setQty = (it, bx, q) => db.prepare('INSERT INTO cable_stock (item_id, box_id, qty) VALUES (?, ?, ?) ON CONFLICT(item_id, box_id) DO UPDATE SET qty = excluded.qty').run(it, bx, q);
    const mv = db.prepare('INSERT INTO cable_moves (id, item_id, box_id, action, qty, ref, project_id, user_id, note, holder_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    db.transaction(() => lines.forEach(l => {
      const it = db.prepare('SELECT * FROM cable_items WHERE id = ? AND archived = 0').get(l.item_id); if (!it) throw new CableError('Kabelart nicht gefunden.');
      if (l.box_id && !db.prepare('SELECT 1 FROM cable_boxes WHERE id = ? AND archived = 0').get(l.box_id)) throw new CableError('Kiste nicht gefunden.');
      const needBox = ['out', 'return', 'in', 'count', 'defect', 'repair', 'scrap'].includes(action);
      if (needBox && !l.box_id) throw new CableError(`Bitte eine Kiste wählen (${itemLabel(it)}).`);
      if (action === 'out') { const have = getQty(l.item_id, l.box_id); if (l.qty > have) throw new CableError(`${itemLabel(it)}: in der Kiste sind nur ${have}.`, 409); setQty(l.item_id, l.box_id, have - l.qty); }
      else if (action === 'defect') { const have = getQty(l.item_id, l.box_id); if (l.qty > have) throw new CableError(`${itemLabel(it)}: in der Kiste sind nur ${have}.`, 409); setQty(l.item_id, l.box_id, have - l.qty); }
      else if (action === 'repair' || action === 'scrap') { const pool = defectSum(db, 'box_id', l.box_id); const poolItem = db.prepare("SELECT COALESCE(SUM(CASE action WHEN 'defect' THEN qty WHEN 'repair' THEN -qty WHEN 'scrap' THEN -qty ELSE 0 END), 0) AS n FROM cable_moves WHERE item_id = ? AND box_id = ? AND action IN ('defect','repair','scrap')").get(l.item_id, l.box_id).n; if (l.qty > poolItem) throw new CableError(`${itemLabel(it)}: nur ${poolItem} als defekt gemeldet.`, 409); if (action === 'repair') setQty(l.item_id, l.box_id, getQty(l.item_id, l.box_id) + l.qty); else mv.run(uuid(), l.item_id, null, 'loss', l.qty, 'u:' + (user.userId || ''), null, user.userId || null, note || 'Defekt ausgeschieden', user.userId || null); }
      else if (action === 'return' || action === 'in') {
        // Eingebucht wird zuerst das, was der angemeldete Nutzer selbst unterwegs hat: das ist eine Rückgabe (Unterwegs sinkt, Kiste steigt)
        if (action === 'in' && user.userId && !b.fresh) { // fresh = neuer Bestand (gekauft), keine Rückgabe
          const outs = db.prepare(`SELECT COALESCE(m.project_id, '') AS proj, SUM(CASE m.action WHEN 'out' THEN m.qty WHEN 'return' THEN -m.qty WHEN 'loss' THEN CASE WHEN m.box_id IS NULL THEN -m.qty ELSE 0 END ELSE 0 END) AS n
            FROM cable_moves m WHERE m.item_id = ? AND COALESCE(m.holder_id, m.user_id) = ? AND m.action IN ('out','return','loss')
            GROUP BY proj HAVING n > 0 ORDER BY MIN(m.created_at)`).all(l.item_id, user.userId);
          for (const o of outs) {
            if (l.qty <= 0) break;
            const k = Math.min(l.qty, o.n); if (k <= 0) continue;
            setQty(l.item_id, l.box_id, getQty(l.item_id, l.box_id) + k);
            mv.run(uuid(), l.item_id, l.box_id, 'return', k, o.proj || ('u:' + user.userId), o.proj || null, user.userId, note, user.userId);
            l.qty -= k;
          }
          if (l.qty <= 0) return;
        }
        setQty(l.item_id, l.box_id, getQty(l.item_id, l.box_id) + l.qty);
      }
      else if (action === 'loss' && l.box_id) { const have = getQty(l.item_id, l.box_id); if (l.qty > have) throw new CableError(`${itemLabel(it)}: in der Kiste sind nur ${have}.`, 409); setQty(l.item_id, l.box_id, have - l.qty); }
      let q = l.qty;
      if (action === 'count') { const have = getQty(l.item_id, l.box_id); q = l.qty - have; setQty(l.item_id, l.box_id, l.qty); if (!q) return; }
      mv.run(uuid(), l.item_id, l.box_id, action, q, (action === 'in' || action === 'count') ? null : ref, project ? project.id : null, user.userId || null, note, (action === 'in' || action === 'count') ? null : holder);
    }))();
    logger.info(`[Kabel] ${user.name || '?'}: ${action} ${lines.map(l => l.qty).join('/')}${project ? ' · ' + project.name : ''}`);
    res.json({ success: true });
  }));

  // Wer hat gerade welche Kabel? (Nutzer = wer ausgebucht hat; optional nur ein Projekt)
  app.get('/api/cables/outstanding', wrap((req, res) => {
    const db = getDb(), pid = req.query.project_id || null;
    const rows = db.prepare(`SELECT COALESCE(m.holder_id, m.user_id) AS holder, COALESCE(m.project_id, '') AS proj, m.item_id, i.unit, i.kind, i.variant, i.length_m, i.class,
        SUM(CASE m.action WHEN 'out' THEN m.qty WHEN 'return' THEN -m.qty WHEN 'loss' THEN CASE WHEN m.box_id IS NULL THEN -m.qty ELSE 0 END ELSE 0 END) AS n, MAX(m.created_at) AS last
      FROM cable_moves m JOIN cable_items i ON i.id = m.item_id
      WHERE m.action IN ('out','return','loss') ${pid ? 'AND m.project_id = ?' : ''}
      GROUP BY holder, proj, m.item_id HAVING n > 0 ORDER BY i.kind COLLATE NOCASE, COALESCE(i.length_m, 0)`).all(...(pid ? [pid] : []));
    const users = Object.fromEntries(db.prepare('SELECT id, name, color, profile_picture FROM users').all().map(u => [u.id, u]));
    const projs = Object.fromEntries(db.prepare('SELECT id, name FROM projects').all().map(p => [p.id, p.name]));
    const fromQ = db.prepare(`SELECT b.name AS box, l.name AS loc FROM cable_moves mo JOIN cable_boxes b ON b.id = mo.box_id LEFT JOIN locations l ON l.id = b.location_id
      WHERE mo.item_id = ? AND COALESCE(mo.holder_id, mo.user_id) = ? AND COALESCE(mo.project_id, '') = ? AND mo.action = 'out' ORDER BY mo.created_at DESC LIMIT 1`);
    const from = (r) => { try { return fromQ.get(r.item_id, r.holder, r.proj) || {}; } catch (e) { return {}; } };
    res.json(rows.map(r => { const u = users[r.holder] || {}; const f = from(r); return { from_box: f.box || null, from_loc: f.loc || null, holder_id: r.holder, who: u.name || 'Unbekannt', who_color: u.color || null, who_pic: u.profile_picture || null, project_id: r.proj || null, project_name: r.proj ? (projs[r.proj] || 'Projekt') : null, item_id: r.item_id, label: itemLabel(r), unit: r.unit || '', n: r.n, last: r.last }; }));
  }));

  // Eintrag aus „Unterwegs“ löschen: Bestand bleibt unverändert, es entsteht kein Schwund. Die Buchung bleibt im Verlauf.
  app.post('/api/cables/outstanding/remove', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, user = req.user || {};
    const item = db.prepare('SELECT * FROM cable_items WHERE id = ?').get(String(b.item_id || ''));
    if (!item) throw new CableError('Kabelart nicht gefunden.', 404);
    const holder = String(b.holder_id || ''), proj = b.project_id ? String(b.project_id) : '';
    const row = db.prepare(`SELECT COALESCE(SUM(CASE action WHEN 'out' THEN qty WHEN 'return' THEN -qty WHEN 'loss' THEN CASE WHEN box_id IS NULL THEN -qty ELSE 0 END ELSE 0 END), 0) AS n
      FROM cable_moves WHERE item_id = ? AND COALESCE(holder_id, user_id) = ? AND COALESCE(project_id, '') = ? AND action IN ('out', 'return', 'loss')`).get(item.id, holder, proj);
    if (!row || row.n <= 0) throw new CableError('Dazu ist nichts mehr unterwegs.', 404);
    db.prepare("INSERT INTO cable_moves (id, item_id, box_id, action, qty, ref, project_id, user_id, note, holder_id, disposed) VALUES (?, ?, NULL, 'loss', ?, ?, ?, ?, ?, ?, 1)")
      .run(uuid(), item.id, row.n, proj || 'u:' + holder, proj || null, user.userId || null, 'Aus „Unterwegs“ gelöscht', holder || null);
    logger.info(`[Kabel] ${user.name || '?'}: ${row.n}× ${itemLabel(item)} aus Unterwegs gelöscht`);
    res.json({ success: true, removed: row.n });
  }));

  // ── Merkliste (Einkauf & Wünsche) ──
  const shopRows = (db) => {
    db.prepare("DELETE FROM shopping_list WHERE done = 1 AND done_at < datetime('now', '-14 days')").run();
    const users = Object.fromEntries(db.prepare('SELECT id, name FROM users').all().map(u => [u.id, u.name]));
    return db.prepare('SELECT * FROM shopping_list ORDER BY done, CASE prio WHEN \'need\' THEN 0 ELSE 1 END, created_at DESC').all().map(r => ({ ...r, created_name: users[r.created_by] || '', done_name: users[r.done_by] || '' }));
  };
  const cleanUrl = (u) => { u = String(u || '').trim(); if (!u) return null; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { return new URL(u).href.slice(0, 500); } catch (e) { throw new CableError('Der Link ist ungültig.'); } };
  app.get('/api/cables/shopping', wrap((req, res) => res.json(shopRows(getDb()))));
  app.post('/api/cables/shopping', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, text = String(b.text || '').trim().slice(0, 120); if (!text) throw new CableError('Bitte einen Text eingeben.');
    const id = uuid();
    db.prepare('INSERT INTO shopping_list (id, text, qty, url, prio, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(id, text, Math.min(999, Math.max(1, num(b.qty, 1))), cleanUrl(b.url), b.prio === 'nice' ? 'nice' : 'need', (req.user || {}).userId || null);
    res.json({ success: true, id });
  }));
  app.put('/api/cables/shopping/:id', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, r = db.prepare('SELECT * FROM shopping_list WHERE id = ?').get(req.params.id); if (!r) throw new CableError('Eintrag nicht gefunden.', 404);
    const uid = (req.user || {}).userId || null;
    const done = b.done === undefined ? r.done : (b.done ? 1 : 0);
    db.prepare('UPDATE shopping_list SET text = ?, qty = ?, url = ?, prio = ?, done = ?, done_by = ?, done_at = ? WHERE id = ?').run(
      b.text !== undefined ? (String(b.text).trim().slice(0, 120) || r.text) : r.text,
      b.qty !== undefined ? Math.min(999, Math.max(1, num(b.qty, 1))) : r.qty,
      b.url !== undefined ? cleanUrl(b.url) : r.url,
      b.prio !== undefined ? (b.prio === 'nice' ? 'nice' : 'need') : r.prio,
      done, done ? (r.done ? r.done_by : uid) : null, done ? (r.done ? r.done_at : new Date().toISOString().replace('T', ' ').slice(0, 19)) : null, r.id);
    res.json({ success: true });
  }));
  app.delete('/api/cables/shopping/:id', wrap((req, res) => { getDb().prepare('DELETE FROM shopping_list WHERE id = ?').run(req.params.id); res.json({ success: true }); }));
  register.shopRows = shopRows;

  // ── Packlisten (Vorlagen): mehrere Kabel/Material in einem Rutsch für ein Projekt ausbuchen ──
  const packList = (db) => db.prepare('SELECT * FROM cable_packs ORDER BY name COLLATE NOCASE').all().map(p => ({ ...p, lines: db.prepare('SELECT l.item_id, l.qty FROM cable_pack_lines l JOIN cable_items i ON i.id = l.item_id WHERE l.pack_id = ? AND i.archived = 0').all(p.id) }));
  const packSave = (db, id, b) => {
    const name = String(b.name || '').trim().slice(0, 60); if (!name) throw new CableError('Bitte einen Namen angeben.');
    const lines = (Array.isArray(b.lines) ? b.lines : []).map(l => ({ item_id: String(l.item_id || ''), qty: Math.min(999, Math.max(1, num(l.qty, 1))) })).filter(l => db.prepare('SELECT 1 FROM cable_items WHERE id = ? AND archived = 0').get(l.item_id));
    if (!lines.length) throw new CableError('Bitte mindestens eine Zeile hinzufügen.');
    db.transaction(() => {
      if (db.prepare('SELECT 1 FROM cable_packs WHERE id = ?').get(id)) db.prepare('UPDATE cable_packs SET name = ?, note = ? WHERE id = ?').run(name, String(b.note || '').slice(0, 300) || null, id);
      else db.prepare('INSERT INTO cable_packs (id, name, note) VALUES (?, ?, ?)').run(id, name, String(b.note || '').slice(0, 300) || null);
      db.prepare('DELETE FROM cable_pack_lines WHERE pack_id = ?').run(id);
      const seen = new Set(); lines.forEach(l => { if (seen.has(l.item_id)) return; seen.add(l.item_id); db.prepare('INSERT INTO cable_pack_lines (pack_id, item_id, qty) VALUES (?, ?, ?)').run(id, l.item_id, l.qty); });
    })();
  };
  app.get('/api/cables/packs', wrap((req, res) => res.json(packList(getDb()))));
  app.post('/api/cables/packs', wrap((req, res) => { const id = uuid(); packSave(getDb(), id, req.body || {}); res.json({ success: true, id }); }));
  app.put('/api/cables/packs/:id', wrap((req, res) => { const db = getDb(); if (!db.prepare('SELECT 1 FROM cable_packs WHERE id = ?').get(req.params.id)) throw new CableError('Packliste nicht gefunden.', 404); packSave(db, req.params.id, req.body || {}); res.json({ success: true }); }));
  app.delete('/api/cables/packs/:id', wrap((req, res) => { getDb().prepare('DELETE FROM cable_packs WHERE id = ?').run(req.params.id); res.json({ success: true }); }));

  // Defekte Stücke je Kiste (noch nicht repariert oder ausgeschieden)
  app.get('/api/cables/defects', wrap((req, res) => {
    const db = getDb();
    const rows = db.prepare(`SELECT m.item_id, m.box_id, SUM(CASE m.action WHEN 'defect' THEN m.qty WHEN 'repair' THEN -m.qty WHEN 'scrap' THEN -m.qty ELSE 0 END) AS defq, MAX(m.created_at) AS last,
        i.kind, i.variant, i.length_m, i.class, b.name AS box_name, l.name AS location_name
      FROM cable_moves m JOIN cable_items i ON i.id = m.item_id LEFT JOIN cable_boxes b ON b.id = m.box_id LEFT JOIN locations l ON l.id = b.location_id
      WHERE m.action IN ('defect','repair','scrap') AND m.box_id IS NOT NULL
      GROUP BY m.item_id, m.box_id HAVING defq > 0 ORDER BY i.kind COLLATE NOCASE, COALESCE(i.length_m, 0)`).all();
    res.json(rows.map(r => ({ ...r, qty: r.defq, label: itemLabel(r) })));
  }));

  // Schwund nachverfolgen: wer hatte das Kabel, wer hat gebucht, wann, wofür
  app.get('/api/cables/losses', wrap((req, res) => {
    const db = getDb();
    const rows = db.prepare(`SELECT m.id, m.item_id, m.qty, m.restored, m.disposed, m.note, m.created_at, m.project_id, m.box_id, COALESCE(m.holder_id, m.user_id) AS holder, m.user_id,
        i.kind, i.variant, i.length_m, i.class, h.name AS holder_name, h.color AS holder_color, u.name AS user_name, p.name AS project_name, b.name AS box_name
      FROM cable_moves m JOIN cable_items i ON i.id = m.item_id LEFT JOIN users h ON h.id = COALESCE(m.holder_id, m.user_id) LEFT JOIN users u ON u.id = m.user_id
      LEFT JOIN projects p ON p.id = m.project_id LEFT JOIN cable_boxes b ON b.id = m.box_id
      WHERE m.action = 'loss' AND m.disposed = 0 ORDER BY m.created_at DESC, m.rowid DESC LIMIT 500`).all();
    res.json(rows.map(r => ({ ...r, label: itemLabel(r), open: r.qty - (r.restored || 0) })));
  }));

  // Schwund bearbeiten: Menge und Notiz. Lag der Verlust in einer Kiste, wird die Differenz dort ausgeglichen.
  app.put('/api/cables/losses/:id', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const row = db.prepare("SELECT * FROM cable_moves WHERE id = ? AND action = 'loss' AND disposed = 0").get(req.params.id);
    if (!row) throw new CableError('Schwund nicht gefunden.', 404);
    const q = num(b.qty, -1);
    if (q < 1) throw new CableError('Menge muss mindestens 1 sein.');
    if (q < (row.restored || 0)) throw new CableError(`Es sind schon ${row.restored} wieder eingebucht.`);
    const note = String(b.note || '').slice(0, 300) || null;
    db.transaction(() => {
      const delta = q - row.qty;
      if (row.box_id && delta) {
        const r = db.prepare('SELECT qty FROM cable_stock WHERE item_id = ? AND box_id = ?').get(row.item_id, row.box_id);
        const have = r ? r.qty : 0;
        if (have - delta < 0) throw new CableError(`In der Kiste sind dann zu wenig Stück (${have} da).`, 409);
        db.prepare('INSERT INTO cable_stock (item_id, box_id, qty) VALUES (?, ?, ?) ON CONFLICT(item_id, box_id) DO UPDATE SET qty = excluded.qty').run(row.item_id, row.box_id, have - delta);
      }
      db.prepare('UPDATE cable_moves SET qty = ?, note = ? WHERE id = ?').run(q, note, row.id);
    })();
    logger.info(`[Kabel] ${(req.user || {}).name || '?'}: Schwund bearbeitet auf ${q}`);
    res.json({ success: true });
  }));

  // Entsorgen: der Schwund ist endgültig weg. Bestand bleibt wie er ist, der Eintrag verschwindet aus dem Schwund und bleibt im Verlauf.
  app.delete('/api/cables/losses/:id', wrap((req, res) => {
    const db = getDb(), user = req.user || {};
    const row = db.prepare("SELECT * FROM cable_moves WHERE id = ? AND action = 'loss' AND disposed = 0").get(req.params.id);
    if (!row) throw new CableError('Schwund nicht gefunden.', 404);
    db.prepare('UPDATE cable_moves SET disposed = 1 WHERE id = ?').run(row.id);
    logger.info(`[Kabel] ${user.name || '?'}: Schwund entsorgt (${row.qty - (row.restored || 0)}×)`);
    res.json({ success: true });
  }));

  // Wieder einbuchen: der gefundene Schwund kommt zurück in eine Kiste oder einen Lagerort
  app.post('/api/cables/losses/:id/restore', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, user = req.user || {};
    const row = db.prepare("SELECT * FROM cable_moves WHERE id = ? AND action = 'loss' AND disposed = 0").get(req.params.id);
    if (!row) throw new CableError('Schwund nicht gefunden.', 404);
    const open = row.qty - (row.restored || 0);
    const k = num(b.qty, -1);
    if (k < 1 || k > open) throw new CableError(`Bitte 1 bis ${open} wählen.`);
    const boxId = String(b.box_id || '').startsWith('loc:') ? looseBox(db, String(b.box_id).slice(4)) : (b.box_id || null);
    if (!boxId || !db.prepare('SELECT 1 FROM cable_boxes WHERE id = ? AND archived = 0').get(boxId)) throw new CableError('Bitte eine Kiste oder einen Lagerort wählen.');
    db.transaction(() => {
      const r = db.prepare('SELECT qty FROM cable_stock WHERE item_id = ? AND box_id = ?').get(row.item_id, boxId);
      db.prepare('INSERT INTO cable_stock (item_id, box_id, qty) VALUES (?, ?, ?) ON CONFLICT(item_id, box_id) DO UPDATE SET qty = excluded.qty').run(row.item_id, boxId, (r ? r.qty : 0) + k);
      db.prepare("INSERT INTO cable_moves (id, item_id, box_id, action, qty, ref, project_id, user_id, note, holder_id) VALUES (?, ?, ?, 'in', ?, NULL, NULL, ?, 'Wieder gefunden', NULL)").run(uuid(), row.item_id, boxId, k, user.userId || null);
      db.prepare('UPDATE cable_moves SET restored = COALESCE(restored, 0) + ? WHERE id = ?').run(k, row.id);
    })();
    logger.info(`[Kabel] ${user.name || '?'}: Schwund wieder eingebucht ${k}`);
    res.json({ success: true });
  }));

  app.get('/api/cables/moves', wrap((req, res) => {
    const db = getDb(), lim = Math.min(200, num(req.query.limit, 40));
    const rows = db.prepare(`SELECT m.*, i.kind, i.variant, i.length_m, b.name AS box_name, u.name AS user_name, p.name AS project_name
      FROM cable_moves m JOIN cable_items i ON i.id = m.item_id LEFT JOIN cable_boxes b ON b.id = m.box_id LEFT JOIN users u ON u.id = m.user_id LEFT JOIN projects p ON p.id = m.project_id
      ${req.query.item_id ? 'WHERE m.item_id = ?' : ''} ORDER BY m.created_at DESC, m.rowid DESC LIMIT ${lim}`).all(...(req.query.item_id ? [req.query.item_id] : []));
    res.json(rows.map(r => ({ ...r, label: itemLabel(r) })));
  }));

  // ── Etikett-Einstellungen (Kabelbeschriftung) ───────────────────────────
  app.put('/api/cables/settings', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const set = (k, v) => db.prepare('INSERT INTO cable_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v));
    if (b.label_prefix !== undefined) set('label_prefix', String(b.label_prefix).trim().slice(0, 30) || 'TechWaWi');
    if (b.label_white_mm !== undefined) { const w = Number(b.label_white_mm); if (Number.isFinite(w) && w >= 8 && w <= 42) set('label_white_mm', w); }
    res.json({ success: true });
  }));

  // Logo für die Kabel-Etiketten (ein Logo für alle). Gespeichert als Bild-Datenadresse, Drehung in Schritten von 90°.
  // Logo-Lage auf dem Etikett: s = Größe (Faktor 0,3–2), x/y = Verschiebung von -1 bis 1 (Mitte = 0)
  function logoPos(db) {
    let p = {}; try { p = JSON.parse(getSetting(db, 'logo_pos', '{}') || '{}'); } catch (e) {}
    const c = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    return { s: c(p.s, 0.3, 2, 1), x: c(p.x, -1, 1, 0), y: c(p.y, -1, 1, 0) };
  }
  app.get('/api/cables/logo', wrap((req, res) => {
    const db = getDb();
    res.json({ data: getSetting(db, 'logo', null), rot: num(getSetting(db, 'logo_rot', '0'), 0), pos: logoPos(db) });
  }));
  app.put('/api/cables/logo', wrap((req, res) => {
    const db = getDb(), b = req.body || {};
    const set = (k, v) => db.prepare('INSERT INTO cable_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, String(v));
    if (b.data !== undefined) {
      const d = String(b.data || '');
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 700000) throw new CableError('Bitte ein Bild (PNG oder JPEG, klein) hochladen.');
      set('logo', d);
      set('logo_rot', 0);
      set('logo_pos', JSON.stringify({ s: 1, x: 0, y: 0 }));
    }
    if (b.pos !== undefined) {
      if (!getSetting(db, 'logo', null)) throw new CableError('Erst ein Logo hochladen.');
      const p = b.pos || {}, c = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
      set('logo_pos', JSON.stringify({ s: c(p.s, 0.3, 2, 1), x: c(p.x, -1, 1, 0), y: c(p.y, -1, 1, 0) }));
    }
    if (b.rot !== undefined) { if (!getSetting(db, 'logo', null)) throw new CableError('Erst ein Logo hochladen.'); set('logo_rot', ((num(b.rot, 0) % 360) + 360) % 360); }
    res.json({ success: true });
  }));
  app.delete('/api/cables/logo', wrap((req, res) => {
    const db = getDb();
    db.prepare("DELETE FROM cable_settings WHERE key IN ('logo', 'logo_rot', 'logo_pos')").run();
    res.json({ success: true });
  }));

  logger.info('[Kabel] Modul geladen');
}

module.exports = { register, shopRows: (db) => register.shopRows(db), _internal: { itemLabel } };
