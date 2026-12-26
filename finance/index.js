// ═══════════════════════════════════════════════════════════════════════════════
// Finanzen: Einnahmen-Überschuss-Rechnung (seit 3.3) – ersetzt die Excel-Tabelle
// Buchungen (Einnahme, Ausgabe, Privatentnahme, Privateinlage) mit Kategorie und Beleg,
// Excel-Import (ein Blatt pro Monat), Auswertung, CSV-Export, Jahresabschluss (Sperre).
// Zahlungen aus dem Rechnungsmodul werden automatisch als Einnahme übernommen.
// Recht: wie Rechnungen („Darf Rechnungen & Finanzen“).
// ═══════════════════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { readXlsx, serialToDate } = require('./xlsx');
const { parseEuroToCents, centsToDecimal } = require('../billing/money');

const TYPES = ['einnahme', 'ausgabe', 'privatentnahme', 'privateinlage'];
const TYPE_LABEL = { einnahme: 'Einnahme', ausgabe: 'Ausgabe', privatentnahme: 'Privatentnahme', privateinlage: 'Privateinlage' };
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];

const DEFAULT_CATEGORIES = [
  ['einnahme', 'Vermietung & Dienstleistungen', 'rechnung|miete|vermietung|technik-service|veranstaltung'],
  ['einnahme', 'Sonstige Einnahmen', ''],
  ['ausgabe', 'Waren & Technik', 'technik|thomann|musicstore|gerät|kabel|ware'],
  ['ausgabe', 'Hosting & Webseite', 'hetzner|hostinger|domain|server|ionos|strato|webspace'],
  ['ausgabe', 'Kontoführung & Zinsen', 'zinsen|entgelt|entgeld|kontoführung|kontogebühr'],
  ['ausgabe', 'Rundfunkbeitrag', 'rundfunk|beitragsservice'],
  ['ausgabe', 'Fahrtkosten', 'tank|aral|shell|esso|bp-|star tank|jet |db fern|bahn'],
  ['ausgabe', 'Werbung', 'werbung|flyer|druckerei|anzeige'],
  ['ausgabe', 'Software & Abos', 'adobe|lizenz|abo|subscription|microsoft|google'],
  ['ausgabe', 'Versicherungen', 'versicherung'],
  ['ausgabe', 'Sonstige Ausgaben', ''],
  ['privatentnahme', 'Privatentnahme', ''],
  ['privateinlage', 'Privateinlage', '']
];

const uuid = () => crypto.randomUUID();
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(new Date(s));

class FinanceError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS finance_categories (
      id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, keywords TEXT, sort INTEGER DEFAULT 0, archived INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS finance_entries (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      description TEXT, counterparty TEXT, note TEXT,
      category_id TEXT REFERENCES finance_categories(id),
      receipt_path TEXT, receipt_name TEXT,
      source TEXT DEFAULT 'manual',           -- manual | import | payment
      payment_id TEXT UNIQUE,
      import_batch TEXT,
      created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_fin_date ON finance_entries(date);
    CREATE TABLE IF NOT EXISTS finance_settings (key TEXT PRIMARY KEY, value TEXT);
  `);
  if (!db.prepare('SELECT 1 FROM finance_categories LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO finance_categories (id, type, name, keywords, sort) VALUES (?, ?, ?, ?, ?)');
    DEFAULT_CATEGORIES.forEach(([t, n, k], i) => ins.run(uuid(), t, n, k, i));
  }
}

const getSetting = (db, k, def) => { const r = db.prepare('SELECT value FROM finance_settings WHERE key = ?').get(k); return r ? JSON.parse(r.value) : def; };
const setSetting = (db, k, v) => db.prepare('INSERT INTO finance_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, JSON.stringify(v));
const lockedYears = (db) => getSetting(db, 'locked_years', []);
function assertOpen(db, date) {
  if (lockedYears(db).includes(String(date).slice(0, 4))) throw new FinanceError(`Das Jahr ${String(date).slice(0, 4)} ist abgeschlossen. Zum Ändern zuerst unter „Auswertung“ wieder öffnen.`, 409);
}

// Kategorie vorschlagen: zuletzt für denselben Shop/Kunden benutzt, sonst Stichwörter, sonst „Sonstige …“
function suggestCategory(db, type, counterparty, text) {
  if (counterparty) {
    const last = db.prepare(`SELECT e.category_id FROM finance_entries e JOIN finance_categories c ON c.id = e.category_id
      WHERE LOWER(e.counterparty) = LOWER(?) AND e.type = ? AND c.archived = 0 ORDER BY e.date DESC LIMIT 1`).get(counterparty, type);
    if (last) return last.category_id;
  }
  const cats = db.prepare('SELECT * FROM finance_categories WHERE type = ? AND archived = 0 ORDER BY sort').all(type);
  const hay = ` ${[counterparty, text].filter(Boolean).join(' ').toLowerCase()} `;
  for (const c of cats) {
    const kws = String(c.keywords || '').split('|').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (kws.some(k => hay.includes(k))) return c.id;
  }
  const fallback = cats.find(c => /^sonstige/i.test(c.name)) || cats[0];
  return fallback ? fallback.id : null;
}

function cleanEntry(db, b, existing) {
  const out = {};
  if (b.date !== undefined) { if (!isDate(b.date)) throw new FinanceError('Bitte ein gültiges Datum angeben.'); out.date = b.date; }
  if (b.type !== undefined) { if (!TYPES.includes(b.type)) throw new FinanceError('Unbekannte Buchungsart.'); out.type = b.type; }
  if (b.amount !== undefined || b.amount_cents !== undefined) {
    const c = b.amount_cents !== undefined ? Math.round(Number(b.amount_cents)) : parseEuroToCents(b.amount);
    if (!c || !Number.isFinite(c)) throw new FinanceError('Bitte einen Betrag angeben.');
    if (Math.abs(c) > 1e10) throw new FinanceError('Der Betrag ist zu groß.');
    out.amount_cents = Math.abs(c);
  }
  ['description', 'counterparty', 'note'].forEach(k => { if (b[k] !== undefined) out[k] = String(b[k] || '').trim().slice(0, 500) || null; });
  if (b.category_id !== undefined) {
    const t = out.type || (existing && existing.type);
    const c = b.category_id ? db.prepare('SELECT * FROM finance_categories WHERE id = ?').get(b.category_id) : null;
    if (b.category_id && (!c || c.type !== t)) throw new FinanceError('Die Kategorie passt nicht zur Buchungsart.');
    out.category_id = c ? c.id : null;
  }
  return out;
}

function entryRow(r) {
  return { ...r, has_receipt: !!r.receipt_path, receipt_path: undefined };
}

// ─── Zahlungen aus dem Rechnungsmodul ─────────────────────────────────────────
function syncPayment(db, paymentId) {
  if (!getSetting(db, 'auto_payments', true)) return;
  const p = db.prepare(`SELECT p.*, d.number, d.customer_snapshot_json FROM payments p JOIN documents d ON d.id = p.document_id WHERE p.id = ?`).get(paymentId);
  if (!p || db.prepare('SELECT 1 FROM finance_entries WHERE payment_id = ?').get(p.id)) return;
  if (lockedYears(db).includes(String(p.paid_on).slice(0, 4))) return;
  let cust = {};
  try { cust = JSON.parse(p.customer_snapshot_json || '{}'); } catch (e) {}
  const name = cust.kind === 'privat' ? [cust.first_name, cust.last_name].filter(Boolean).join(' ') : (cust.company || [cust.first_name, cust.last_name].filter(Boolean).join(' '));
  const desc = `Rechnung ${p.number}`;
  db.prepare(`INSERT INTO finance_entries (id, date, type, amount_cents, description, counterparty, note, category_id, source, payment_id, created_by)
    VALUES (?, ?, 'einnahme', ?, ?, ?, ?, ?, 'payment', ?, ?)`).run(uuid(), p.paid_on, p.amount_cents, desc, name || null, p.method || null,
    suggestCategory(db, 'einnahme', name, 'rechnung'), p.id, p.created_by || 'System');
}
function removePayment(db, paymentId) {
  const e = db.prepare('SELECT * FROM finance_entries WHERE payment_id = ?').get(paymentId);
  if (e && !lockedYears(db).includes(e.date.slice(0, 4))) db.prepare('DELETE FROM finance_entries WHERE id = ?').run(e.id);
}

// ─── Excel-Import (ein Blatt pro Monat: Datum | Beschreibung | Shop/Kdnr. | Anmerkung | Preis + | Preis - | Privatentnahme) ──
function parseImport(db, buffer, filename) {
  let sheets;
  if (/\.csv$/i.test(filename || '')) {
    const textData = buffer.toString('utf8').replace(/^﻿/, '');
    const sep = (textData.split('\n')[0].match(/;/g) || []).length >= 1 ? ';' : ',';
    sheets = [{ name: 'CSV', rows: textData.split(/\r?\n/).map(l => l.split(sep).map(v => v.replace(/^"|"$/g, '').replace(/""/g, '"'))) }];
  } else sheets = readXlsx(buffer);
  const fileYear = (/(20\d{2})/.exec(filename || '') || [])[1];
  const toDate = (v, fallbackYear) => {
    if (typeof v === 'number') return serialToDate(v);
    const s = String(v || '').trim();
    let m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(s);
    if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    return m ? m[0].slice(0, 10) : null;
  };
  const num = (v) => (v === null || v === undefined || v === '' ? 0 : typeof v === 'number' ? Math.round(v * 100) : (parseEuroToCents(v) || 0));
  const rows = [], skipped = [];
  for (const sh of sheets) {
    const monthIdx = MONTHS.indexOf(sh.name.trim().toLowerCase());
    if (sh.name !== 'CSV' && monthIdx === -1) continue; // z. B. „Übersicht“
    const hi = sh.rows.findIndex(r => r && r.some(v => typeof v === 'string' && /^datum$/i.test(v.trim())));
    if (hi === -1) continue;
    const h = sh.rows[hi].map(v => String(v || '').trim().toLowerCase());
    const col = (re) => h.findIndex(x => re.test(x));
    const C = { date: col(/^datum/), desc: col(/beschreibung|verwendung|text/), cp: col(/shop|kd|kunde|empfänger|zahlungspartner/), note: col(/anmerkung|notiz|bemerkung/),
      plus: col(/preis\s*\+|einnahme|haben/), minus: col(/preis\s*-|ausgabe|soll/), priv: col(/privatentnahme/), amount: col(/^betrag/) };
    const sheetYear = sh.rows.slice(0, hi).flat().find(v => typeof v === 'number' && v >= 2000 && v <= 2100) || fileYear;
    for (let i = hi + 1; i < sh.rows.length; i++) {
      const r = sh.rows[i];
      if (!r || !r.some(v => v !== null && v !== undefined && v !== '')) continue;
      const date = toDate(r[C.date], sheetYear);
      const plus = num(r[C.plus]), minus = num(r[C.minus]), priv = num(r[C.priv]), amt = C.amount >= 0 ? num(r[C.amount]) : 0;
      const base = { date, description: r[C.desc] ? String(r[C.desc]).trim() : null, counterparty: C.cp >= 0 && r[C.cp] ? String(r[C.cp]).trim() : null, note: C.note >= 0 && r[C.note] ? String(r[C.note]).trim() : null, sheet: sh.name, line: i + 1 };
      const parts = [];
      if (plus) parts.push({ type: plus > 0 ? 'einnahme' : 'ausgabe', amount_cents: Math.abs(plus) });
      if (minus) parts.push({ type: 'ausgabe', amount_cents: Math.abs(minus) });
      if (priv) parts.push({ type: 'privatentnahme', amount_cents: Math.abs(priv) });
      if (amt) parts.push({ type: amt > 0 ? 'einnahme' : 'ausgabe', amount_cents: Math.abs(amt) });
      if (!date || !parts.length) { skipped.push({ sheet: sh.name, line: i + 1, reason: !date ? 'kein gültiges Datum' : 'kein Betrag' }); continue; }
      for (const p of parts) {
        const row = { ...base, ...p };
        row.category_id = suggestCategory(db, row.type, row.counterparty, [row.description, row.note].join(' '));
        row.duplicate = !!db.prepare('SELECT 1 FROM finance_entries WHERE date = ? AND type = ? AND amount_cents = ? AND COALESCE(LOWER(counterparty), \'\') = COALESCE(LOWER(?), \'\')')
          .get(row.date, row.type, row.amount_cents, row.counterparty);
        rows.push(row);
      }
    }
  }
  if (!rows.length) throw new FinanceError('In der Datei wurden keine Buchungen gefunden. Erwartet: Blätter mit Monatsnamen und einer Kopfzeile „Datum | Beschreibung | … | Preis + | Preis -“.');
  return { rows, skipped };
}

// ─── Auswertung ───────────────────────────────────────────────────────────────
function summary(db, year) {
  const ys = String(year), prev = String(Number(year) - 1);
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, einnahme: 0, ausgabe: 0, privatentnahme: 0, privateinlage: 0, count: 0 }));
  db.prepare(`SELECT CAST(substr(date, 6, 2) AS INTEGER) m, type, SUM(amount_cents) s, COUNT(*) n FROM finance_entries WHERE substr(date, 1, 4) = ? GROUP BY m, type`).all(ys)
    .forEach(r => { months[r.m - 1][r.type] += r.s; months[r.m - 1].count += r.n; });
  months.forEach(m => { m.gewinn = m.einnahme - m.ausgabe; m.saldo = m.gewinn - m.privatentnahme + m.privateinlage; });
  const sum = (k) => months.reduce((a, m) => a + m[k], 0);
  const totals = { einnahme: sum('einnahme'), ausgabe: sum('ausgabe'), privatentnahme: sum('privatentnahme'), privateinlage: sum('privateinlage'), count: sum('count') };
  totals.gewinn = totals.einnahme - totals.ausgabe; totals.saldo = totals.gewinn - totals.privatentnahme + totals.privateinlage;
  const prevRow = db.prepare(`SELECT SUM(CASE WHEN type = 'einnahme' THEN amount_cents ELSE 0 END) e, SUM(CASE WHEN type = 'ausgabe' THEN amount_cents ELSE 0 END) a FROM finance_entries WHERE substr(date, 1, 4) = ?`).get(prev);
  const byCategory = db.prepare(`SELECT c.id, c.name, e.type, SUM(e.amount_cents) s, COUNT(*) n FROM finance_entries e LEFT JOIN finance_categories c ON c.id = e.category_id
    WHERE substr(e.date, 1, 4) = ? GROUP BY e.type, c.id ORDER BY e.type, s DESC`).all(ys).map(r => ({ ...r, name: r.name || 'Ohne Kategorie' }));
  const topCounterparties = db.prepare(`SELECT counterparty, type, SUM(amount_cents) s, COUNT(*) n FROM finance_entries WHERE substr(date, 1, 4) = ? AND counterparty IS NOT NULL AND type IN ('einnahme','ausgabe')
    GROUP BY LOWER(counterparty), type ORDER BY s DESC LIMIT 12`).all(ys);
  const biggest = db.prepare(`SELECT id, date, description, counterparty, amount_cents FROM finance_entries WHERE substr(date, 1, 4) = ? AND type = 'ausgabe' ORDER BY amount_cents DESC LIMIT 5`).all(ys);
  const missingReceipts = db.prepare(`SELECT COUNT(*) c FROM finance_entries WHERE substr(date, 1, 4) = ? AND type = 'ausgabe' AND receipt_path IS NULL AND source != 'payment'`).get(ys).c;
  return { year: ys, months, totals, prev: { einnahme: prevRow.e || 0, ausgabe: prevRow.a || 0 }, byCategory, topCounterparties, biggest, missingReceipts, locked: lockedYears(db).includes(ys) };
}

function register(app, ctx) {
  const { getDb, logger, dataDir } = ctx;
  const db0 = getDb();
  initSchema(db0);
  const receiptDir = path.join(dataDir, 'finance', 'belege');
  fs.mkdirSync(receiptDir, { recursive: true });
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });
  const audit = (db, user, action, id, details) => { try { require('../billing/core').audit(db, user, action, 'finance', id, details); } catch (e) {} };

  // Einmalig: vorhandene Rechnungszahlungen übernehmen (ohne doppelte Handbuchungen)
  if (!getSetting(db0, 'payments_backfilled', false)) {
    try {
      db0.prepare('SELECT id, paid_on, amount_cents FROM payments').all().forEach(p => {
        const dup = db0.prepare(`SELECT 1 FROM finance_entries WHERE date = ? AND type = 'einnahme' AND amount_cents = ?`).get(p.paid_on, p.amount_cents);
        if (!dup) syncPayment(db0, p.id);
      });
    } catch (e) { /* Rechnungsmodul noch nicht da */ }
    setSetting(db0, 'payments_backfilled', true);
  }

  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      if (e instanceof FinanceError || e.status) return res.status(e.status || 400).json({ error: e.message });
      logger.error(`[Finanzen] ${req.method} ${req.originalUrl}`, e);
      res.status(500).json({ error: 'Interner Fehler: ' + e.message });
    }
  };
  app.use('/api/finance', (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet.' });
    next();
  });

  app.get('/api/finance/meta', wrap((req, res) => {
    const db = getDb();
    const years = db.prepare(`SELECT DISTINCT substr(date, 1, 4) y FROM finance_entries ORDER BY y DESC`).all().map(r => r.y);
    const now = String(new Date().getFullYear());
    if (!years.includes(now)) years.unshift(now);
    res.json({
      categories: db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM finance_entries e WHERE e.category_id = c.id) AS used FROM finance_categories c ORDER BY c.archived, c.type, c.sort, c.name`).all(),
      years, locked_years: lockedYears(db), auto_payments: getSetting(db, 'auto_payments', true), type_label: TYPE_LABEL,
      counterparties: db.prepare(`SELECT counterparty FROM finance_entries WHERE counterparty IS NOT NULL GROUP BY LOWER(counterparty) ORDER BY MAX(date) DESC LIMIT 300`).all().map(r => r.counterparty)
    });
  }));

  app.get('/api/finance/entries', wrap((req, res) => {
    const db = getDb();
    const { year, month, type, category_id, q } = req.query;
    let sql = 'SELECT e.*, c.name AS category_name FROM finance_entries e LEFT JOIN finance_categories c ON c.id = e.category_id WHERE 1=1';
    const p = [];
    if (/^\d{4}$/.test(year || '')) { sql += ' AND substr(e.date, 1, 4) = ?'; p.push(year); }
    if (/^\d{1,2}$/.test(month || '')) { sql += ' AND CAST(substr(e.date, 6, 2) AS INTEGER) = ?'; p.push(Number(month)); }
    if (TYPES.includes(type)) { sql += ' AND e.type = ?'; p.push(type); }
    if (category_id) { sql += ' AND e.category_id = ?'; p.push(category_id); }
    if (q) { sql += ' AND (e.description LIKE ? OR e.counterparty LIKE ? OR e.note LIKE ?)'; p.push(...Array(3).fill(`%${q}%`)); }
    sql += ' ORDER BY e.date DESC, e.created_at DESC LIMIT 5000';
    res.json(db.prepare(sql).all(...p).map(entryRow));
  }));

  app.get('/api/finance/suggest', wrap((req, res) => {
    const { type, counterparty, text } = req.query;
    res.json({ category_id: TYPES.includes(type) ? suggestCategory(getDb(), type, counterparty, text) : null });
  }));

  app.post('/api/finance/entries', wrap((req, res) => {
    const db = getDb();
    const d = cleanEntry(db, { type: 'ausgabe', ...req.body });
    if (!d.date || !d.amount_cents) throw new FinanceError('Datum und Betrag sind Pflicht.');
    assertOpen(db, d.date);
    if (d.category_id === undefined) d.category_id = suggestCategory(db, d.type, d.counterparty, [d.description, d.note].join(' '));
    const id = uuid();
    db.prepare(`INSERT INTO finance_entries (id, date, type, amount_cents, description, counterparty, note, category_id, source, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?)`)
      .run(id, d.date, d.type, d.amount_cents, d.description || null, d.counterparty || null, d.note || null, d.category_id || null, req.user.name);
    audit(db, req.user, 'Buchung angelegt', id, { date: d.date, type: d.type, amount_cents: d.amount_cents });
    res.json(entryRow(db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(id)));
  }));

  app.put('/api/finance/entries/:id', wrap((req, res) => {
    const db = getDb();
    const e = db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(req.params.id);
    if (!e) throw new FinanceError('Buchung nicht gefunden', 404);
    assertOpen(db, e.date);
    let b = req.body || {};
    if (e.source === 'payment') b = { category_id: b.category_id, note: b.note }; // Betrag/Datum kommen aus der Zahlung
    const d = cleanEntry(db, b, e);
    if (d.type && d.type !== e.type && d.category_id === undefined) d.category_id = suggestCategory(db, d.type, d.counterparty || e.counterparty, e.description);
    if (d.date) assertOpen(db, d.date);
    const keys = Object.keys(d);
    if (keys.length) db.prepare(`UPDATE finance_entries SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...keys.map(k => d[k]), e.id);
    audit(db, req.user, 'Buchung geändert', e.id, { before: { date: e.date, type: e.type, amount_cents: e.amount_cents }, fields: keys });
    res.json(entryRow(db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(e.id)));
  }));

  app.post('/api/finance/entries/bulk', wrap((req, res) => {
    const db = getDb();
    const { ids, category_id, type } = req.body || {};
    if (!Array.isArray(ids) || !ids.length) throw new FinanceError('Keine Buchungen ausgewählt.');
    let n = 0;
    db.transaction(() => {
      for (const id of ids.slice(0, 2000)) {
        const e = db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(id);
        if (!e || e.source === 'payment' && type) continue;
        assertOpen(db, e.date);
        const d = cleanEntry(db, { ...(type ? { type } : {}), ...(category_id !== undefined ? { category_id } : {}) }, e);
        if (type && category_id === undefined) d.category_id = suggestCategory(db, type, e.counterparty, e.description);
        const keys = Object.keys(d);
        if (keys.length) { db.prepare(`UPDATE finance_entries SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...keys.map(k => d[k]), e.id); n++; }
      }
    })();
    audit(db, req.user, 'Buchungen gesammelt geändert', null, { count: n, category_id, type });
    res.json({ success: true, updated: n });
  }));

  app.delete('/api/finance/entries/:id', wrap((req, res) => {
    const db = getDb();
    const e = db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(req.params.id);
    if (!e) throw new FinanceError('Buchung nicht gefunden', 404);
    if (e.source === 'payment') throw new FinanceError('Diese Einnahme stammt aus einer Rechnungszahlung – bitte die Zahlung in der Rechnung entfernen.', 409);
    assertOpen(db, e.date);
    db.prepare('DELETE FROM finance_entries WHERE id = ?').run(e.id);
    if (e.receipt_path) { try { fs.unlinkSync(path.join(dataDir, e.receipt_path)); } catch (x) {} }
    audit(db, req.user, 'Buchung gelöscht', e.id, { date: e.date, type: e.type, amount_cents: e.amount_cents, description: e.description });
    res.json({ success: true });
  }));

  // Belege (PDF/Bild) – liegen in data/finance/belege/<Jahr>/
  app.post('/api/finance/entries/:id/receipt', (req, res, next) => upload.single('file')(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Der Beleg darf höchstens 15 MB groß sein.' : err.message }) : next()), wrap((req, res) => {
    const db = getDb();
    const e = db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(req.params.id);
    if (!e) throw new FinanceError('Buchung nicht gefunden', 404);
    assertOpen(db, e.date);
    if (!req.file) throw new FinanceError('Keine Datei hochgeladen.');
    const b = req.file.buffer;
    const kind = b.slice(0, 4).toString() === '%PDF' ? 'pdf' : (b[0] === 0xff && b[1] === 0xd8) ? 'jpg' : b.slice(1, 4).toString() === 'PNG' ? 'png' : b.slice(8, 12).toString() === 'WEBP' ? 'webp' : /ftyp(heic|heix|mif1)/.test(b.slice(4, 12).toString()) ? 'heic' : null;
    if (!kind) throw new FinanceError('Bitte den Beleg als PDF oder Bild (JPG, PNG, WEBP, HEIC) hochladen.');
    const dir = path.join(receiptDir, e.date.slice(0, 4));
    fs.mkdirSync(dir, { recursive: true });
    const name = `${e.date}_${String(e.counterparty || e.description || 'Beleg').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}_${e.id.slice(0, 6)}.${kind}`;
    fs.writeFileSync(path.join(dir, name), b);
    if (e.receipt_path && e.receipt_path !== path.relative(dataDir, path.join(dir, name))) { try { fs.unlinkSync(path.join(dataDir, e.receipt_path)); } catch (x) {} }
    db.prepare('UPDATE finance_entries SET receipt_path = ?, receipt_name = ? WHERE id = ?').run(path.relative(dataDir, path.join(dir, name)), String(req.file.originalname || name).slice(0, 200), e.id);
    audit(db, req.user, 'Beleg hochgeladen', e.id);
    res.json({ success: true });
  }));
  app.get('/api/finance/entries/:id/receipt', wrap((req, res) => {
    const e = getDb().prepare('SELECT * FROM finance_entries WHERE id = ?').get(req.params.id);
    if (!e || !e.receipt_path) throw new FinanceError('Kein Beleg vorhanden', 404);
    const f = path.join(dataDir, e.receipt_path);
    if (!f.startsWith(receiptDir) || !fs.existsSync(f)) throw new FinanceError('Beleg-Datei fehlt', 404);
    const ext = path.extname(f).slice(1);
    res.setHeader('Content-Type', { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' }[ext] || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(e.receipt_name || path.basename(f))}`);
    res.end(fs.readFileSync(f));
  }));
  app.delete('/api/finance/entries/:id/receipt', wrap((req, res) => {
    const db = getDb();
    const e = db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(req.params.id);
    if (!e) throw new FinanceError('Buchung nicht gefunden', 404);
    assertOpen(db, e.date);
    if (e.receipt_path) { try { fs.unlinkSync(path.join(dataDir, e.receipt_path)); } catch (x) {} }
    db.prepare('UPDATE finance_entries SET receipt_path = NULL, receipt_name = NULL WHERE id = ?').run(e.id);
    res.json({ success: true });
  }));

  // Kategorien
  app.post('/api/finance/categories', wrap((req, res) => {
    const db = getDb();
    const { type, name, keywords } = req.body || {};
    if (!TYPES.includes(type) || !String(name || '').trim()) throw new FinanceError('Bitte Art und Namen angeben.');
    const id = uuid();
    db.prepare('INSERT INTO finance_categories (id, type, name, keywords, sort) VALUES (?, ?, ?, ?, 100)').run(id, type, String(name).trim().slice(0, 80), String(keywords || '').trim().slice(0, 500));
    res.json({ id });
  }));
  app.put('/api/finance/categories/:id', wrap((req, res) => {
    const db = getDb();
    const { name, keywords, archived } = req.body || {};
    const c = db.prepare('SELECT * FROM finance_categories WHERE id = ?').get(req.params.id);
    if (!c) throw new FinanceError('Kategorie nicht gefunden', 404);
    db.prepare('UPDATE finance_categories SET name = ?, keywords = ?, archived = ? WHERE id = ?')
      .run(name !== undefined ? String(name).trim().slice(0, 80) || c.name : c.name, keywords !== undefined ? String(keywords).trim().slice(0, 500) : c.keywords, archived !== undefined ? (archived ? 1 : 0) : c.archived, c.id);
    res.json({ success: true });
  }));
  app.delete('/api/finance/categories/:id', wrap((req, res) => {
    const db = getDb();
    if (db.prepare('SELECT COUNT(*) c FROM finance_entries WHERE category_id = ?').get(req.params.id).c) throw new FinanceError('Die Kategorie wird noch verwendet – stattdessen ausblenden.', 409);
    db.prepare('DELETE FROM finance_categories WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  }));

  // Import
  app.post('/api/finance/import/preview', (req, res, next) => upload.single('file')(req, res, err => err ? res.status(400).json({ error: err.message }) : next()), wrap((req, res) => {
    if (!req.file) throw new FinanceError('Keine Datei hochgeladen.');
    const r = parseImport(getDb(), req.file.buffer, req.file.originalname);
    res.json({ ...r, file: req.file.originalname });
  }));
  app.post('/api/finance/import/commit', wrap((req, res) => {
    const db = getDb();
    const rows = Array.isArray((req.body || {}).rows) ? req.body.rows : [];
    if (!rows.length) throw new FinanceError('Keine Buchungen zum Importieren.');
    const batch = uuid();
    let n = 0;
    db.transaction(() => {
      for (const r of rows.slice(0, 10000)) {
        const d = cleanEntry(db, r);
        if (!d.date || !d.amount_cents || !d.type) continue;
        assertOpen(db, d.date);
        db.prepare(`INSERT INTO finance_entries (id, date, type, amount_cents, description, counterparty, note, category_id, source, import_batch, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'import', ?, ?)`)
          .run(uuid(), d.date, d.type, d.amount_cents, d.description || null, d.counterparty || null, d.note || null, d.category_id || suggestCategory(db, d.type, d.counterparty, d.description), batch, req.user.name);
        n++;
      }
    })();
    audit(db, req.user, 'Excel-Import', batch, { count: n, file: (req.body || {}).file });
    logger.info(`[Finanzen] ${n} Buchungen importiert von ${req.user.name}`);
    res.json({ success: true, imported: n, batch });
  }));
  app.delete('/api/finance/import/:batch', wrap((req, res) => {
    const db = getDb();
    const r = db.prepare("DELETE FROM finance_entries WHERE import_batch = ? AND source = 'import' AND substr(date, 1, 4) NOT IN (SELECT value FROM json_each(?))").run(req.params.batch, JSON.stringify(lockedYears(db)));
    res.json({ success: true, removed: r.changes });
  }));

  app.get('/api/finance/summary', wrap((req, res) => {
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : String(new Date().getFullYear());
    res.json(summary(getDb(), year));
  }));

  app.put('/api/finance/settings', wrap((req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (b.auto_payments !== undefined) setSetting(db, 'auto_payments', !!b.auto_payments);
    if (b.lock_year !== undefined) {
      const y = String(b.lock_year);
      if (!/^\d{4}$/.test(y)) throw new FinanceError('Ungültiges Jahr.');
      const set = new Set(lockedYears(db));
      if (b.locked) set.add(y); else set.delete(y);
      setSetting(db, 'locked_years', [...set].sort());
      audit(db, req.user, b.locked ? `Jahr ${y} abgeschlossen` : `Jahr ${y} wieder geöffnet`, null);
    }
    res.json({ success: true, locked_years: lockedYears(db), auto_payments: getSetting(db, 'auto_payments', true) });
  }));

  app.get('/api/finance/export', wrap((req, res) => {
    const db = getDb();
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : String(new Date().getFullYear());
    const rows = db.prepare(`SELECT e.*, c.name AS category_name FROM finance_entries e LEFT JOIN finance_categories c ON c.id = e.category_id WHERE substr(e.date, 1, 4) = ? ORDER BY e.date, e.created_at`).all(year);
    const cell = (v) => { let t = String(v === null || v === undefined ? '' : v); if (/^[=+@\t\r]/.test(t) || /^-[^\d]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    const lines = [['Datum', 'Art', 'Kategorie', 'Beschreibung', 'Shop / Kunde', 'Anmerkung', 'Einnahme', 'Ausgabe', 'Privat', 'Beleg', 'Quelle']]
      .concat(rows.map(e => [e.date.split('-').reverse().join('.'), TYPE_LABEL[e.type], e.category_name || '', e.description || '', e.counterparty || '', e.note || '',
        e.type === 'einnahme' ? centsToDecimal(e.amount_cents) : '', e.type === 'ausgabe' ? centsToDecimal(e.amount_cents) : '',
        e.type.startsWith('privat') ? centsToDecimal(e.type === 'privatentnahme' ? -e.amount_cents : e.amount_cents) : '', e.receipt_name || '', { manual: 'manuell', import: 'Import', payment: 'Rechnung' }[e.source] || e.source]));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ scope: 'finance', art: 'Finanzen ' + year, ext: 'csv' }).name)}`);
    res.end('﻿' + lines.map(l => l.map(cell).join(';')).join('\r\n'));
  }));

  logger.info('[Finanzen] Modul geladen');
}

module.exports = { register, syncPayment, removePayment, _internal: { parseImport, summary, suggestCategory } };
