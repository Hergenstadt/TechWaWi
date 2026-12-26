// ═══════════════════════════════════════════════════════════════════════════════
// Rechnungsmodul – Geschäftslogik (ohne HTTP)
// Belege berechnen, prüfen, festschreiben, umwandeln, stornieren.
// ═══════════════════════════════════════════════════════════════════════════════

const crypto = require('crypto');
const holds = require('../holds');
const { roundHalfUp, formatCents } = require('./money');
const pricing = require('./pricing');

const uuid = () => crypto.randomUUID();
const todayStr = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

const TYPE_LABEL = { offer: 'Angebot', order: 'Auftragsbestätigung', invoice: 'Rechnung', cancellation: 'Stornorechnung' };
const SERIES_FOR_TYPE = { offer: 'offer', order: 'order', invoice: 'invoice', cancellation: 'invoice' };
const KLEINBETRAG_GRENZE_CENTS = 25000; // § 33 UStDV: 250 € brutto
const SMALL_BUSINESS_NOTICE = 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.';

class BillingError extends Error {
  constructor(message, status = 400, details) { super(message); this.status = status; this.details = details; }
}

function addDays(dateStr, days) {
  const d = pricing.parseDateOnly(dateStr) || pricing.parseDateOnly(todayStr());
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

function monthsBetween(a, b) {
  const da = pricing.parseDateOnly(a), dbb = pricing.parseDateOnly(b);
  if (!da || !dbb) return 0;
  return (dbb.getUTCFullYear() - da.getUTCFullYear()) * 12 + (dbb.getUTCMonth() - da.getUTCMonth()) + (dbb.getUTCDate() < da.getUTCDate() ? -1 : 0);
}

// ─── EINSTELLUNGEN ────────────────────────────────────────────────────────────

const SETTING_DEFAULTS = {
  pricing: { factors: pricing.DEFAULT_FACTORS, extraPerDay: pricing.DEFAULT_EXTRA_PER_DAY, weekendEnabled: true },
  base_interest_rate: 1.52,                 // Basiszinssatz % (Stand 01.07.2026)
  base_interest_valid_from: '2026-07-01',
  reminder_days: 7,                          // neue Frist in Zahlungserinnerung
  offer_valid_days: 14,
  customer_pattern: 'K-{NR:4}',              // Format der Kundennummern
  auto_reserve_on_order: true,
  units: ['Stk.', 'Tag', 'Std.', 'km', 'Pausch.', 'Set']
};

function getSetting(db, key) {
  const row = db.prepare('SELECT value FROM billing_settings WHERE key = ?').get(key);
  if (!row) return SETTING_DEFAULTS[key];
  try { return JSON.parse(row.value); } catch (e) { return SETTING_DEFAULTS[key]; }
}

function setSetting(db, key, value) {
  db.prepare('INSERT INTO billing_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}

function allSettings(db) {
  const out = {};
  Object.keys(SETTING_DEFAULTS).forEach(k => { out[k] = getSetting(db, k); });
  return out;
}

// ─── PROTOKOLL ────────────────────────────────────────────────────────────────

function audit(db, user, action, entity, entityId, details) {
  db.prepare('INSERT INTO billing_audit (user_id, user_name, action, entity, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user ? user.userId : null, user ? user.name : 'System', action, entity, entityId || null, details ? JSON.stringify(details) : null);
}

// ─── FIRMENPROFILE ────────────────────────────────────────────────────────────

const PROFILE_FIELDS = ['label', 'company_name', 'owner_name', 'street', 'zip', 'city', 'country', 'email', 'phone', 'website',
  'tax_number', 'vat_id', 'tax_mode', 'default_tax_rate', 'bank_name', 'iban', 'bic', 'account_holder', 'payment_terms_days',
  'accent_color', 'pattern_invoice', 'pattern_offer', 'pattern_order',
  'text_offer_intro', 'text_offer_outro', 'text_order_intro', 'text_order_outro', 'text_invoice_intro', 'text_invoice_outro',
  'text_footer', 'b2c_default_notice', 'einvoice', 'logo_pos', 'logo_width_mm', 'show_salutation', 'title_number', 'show_qr', 'qr_size_mm'];

function ensureDefaultProfile(db) {
  const count = db.prepare('SELECT COUNT(*) c FROM company_profiles').get().c;
  if (count === 0) {
    db.prepare(`INSERT INTO company_profiles (id, label, is_default, text_offer_intro, text_offer_outro, text_order_intro, text_order_outro, text_invoice_intro, text_invoice_outro)
      VALUES (?, 'Standard', 1, ?, ?, ?, ?, ?, ?)`).run(
      uuid(),
      'vielen Dank für Ihre Anfrage. Gerne bieten wir Ihnen folgende Leistungen an:',
      'Wir freuen uns auf Ihren Auftrag. Dieses Angebot ist bis zum angegebenen Datum gültig.',
      'vielen Dank für Ihren Auftrag. Hiermit bestätigen wir folgende Leistungen:',
      'Bitte prüfen Sie die Angaben und melden Sie sich bei Änderungen.',
      'vielen Dank für Ihren Auftrag. Wir berechnen Ihnen folgende Leistungen:',
      'Vielen Dank für die gute Zusammenarbeit.'
    );
  }
}

function getProfile(db, id) {
  ensureDefaultProfile(db);
  const p = id ? db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(id) : null;
  return p || db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at ASC LIMIT 1').get();
}

function normalizeIban(iban) { return String(iban || '').replace(/\s+/g, '').toUpperCase(); }

function isValidIban(iban) {
  const s = normalizeIban(iban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  if (s.startsWith('DE') && s.length !== 22) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of rearranged) {
    const v = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const digit of v) rem = (rem * 10 + Number(digit)) % 97;
  }
  return rem === 1;
}

function formatIban(iban) { return normalizeIban(iban).replace(/(.{4})/g, '$1 ').trim(); }

function isValidVatId(v) {
  const s = String(v || '').replace(/\s+/g, '').toUpperCase();
  if (!s) return true;
  if (s.startsWith('DE')) return /^DE\d{9}$/.test(s);
  return /^[A-Z]{2}[A-Z0-9+*]{2,12}$/.test(s);
}

function profileWarnings(p) {
  const w = [];
  if (!(p.company_name || p.owner_name)) w.push('Firmenname oder Inhaber fehlt');
  if (!(p.street && p.zip && p.city)) w.push('Anschrift unvollständig');
  if (!(p.tax_number || p.vat_id)) w.push('Steuernummer oder USt-IdNr. fehlt (Pflichtangabe)');
  if (p.iban && !isValidIban(p.iban)) w.push('IBAN ist ungültig');
  if (!p.iban) w.push('Bankverbindung fehlt');
  if (p.vat_id && !isValidVatId(p.vat_id)) w.push('USt-IdNr. hat ein ungültiges Format');
  return w;
}

// ─── NUMMERN ──────────────────────────────────────────────────────────────────

function periodForPattern(pattern, dateStr) {
  const d = String(dateStr || todayStr());
  if (/\{MONAT\}/.test(pattern)) return d.slice(0, 7);
  if (/\{JAHR\}|\{JJ\}/.test(pattern)) return d.slice(0, 4);
  return '';
}

function renderNumber(pattern, n, dateStr) {
  const d = String(dateStr || todayStr());
  return String(pattern)
    .replace(/\{JAHR\}/g, d.slice(0, 4))
    .replace(/\{JJ\}/g, d.slice(2, 4))
    .replace(/\{MONAT\}/g, d.slice(5, 7))
    .replace(/\{NR(?::(\d))?\}/g, (_, w) => String(n).padStart(Number(w || 1), '0'));
}

function validatePattern(pattern) {
  if (!pattern || !/\{NR(?::\d)?\}/.test(pattern)) return 'Das Nummernformat braucht den Platzhalter {NR} oder z. B. {NR:4}.';
  if (pattern.length > 40) return 'Das Nummernformat ist zu lang.';
  if (/[\\/:*?"<>|]/.test(pattern.replace(/\{[^}]*\}/g, ''))) return 'Das Nummernformat darf keine Zeichen wie / \\ : * ? enthalten.';
  return null;
}

// Muss innerhalb einer Transaktion aufgerufen werden
function nextNumber(db, profileId, series, pattern, dateStr) {
  const period = periodForPattern(pattern, dateStr);
  db.prepare('INSERT OR IGNORE INTO number_sequences (profile_id, series, period, last_number) VALUES (?, ?, ?, 0)').run(profileId, series, period);
  db.prepare('UPDATE number_sequences SET last_number = last_number + 1 WHERE profile_id = ? AND series = ? AND period = ?').run(profileId, series, period);
  const n = db.prepare('SELECT last_number FROM number_sequences WHERE profile_id = ? AND series = ? AND period = ?').get(profileId, series, period).last_number;
  return renderNumber(pattern, n, dateStr);
}

function sequenceInfo(db, profile, series) {
  const pattern = profile[`pattern_${series}`];
  const period = periodForPattern(pattern, todayStr());
  const row = db.prepare('SELECT last_number FROM number_sequences WHERE profile_id = ? AND series = ? AND period = ?').get(profile.id, series, period);
  const last = row ? row.last_number : 0;
  return { series, pattern, period, last, next: renderNumber(pattern, last + 1, todayStr()) };
}

// Nächste Nummer setzen – nur erlaubt, solange in diesem Zeitraum noch nichts vergeben wurde
// (sonst entstünden Lücken oder Doppelungen)
function setStartNumber(db, profile, series, nextValue, force) {
  const n = parseInt(nextValue, 10);
  if (!(n >= 1 && n < 1e9)) throw new BillingError('Bitte eine gültige Startnummer angeben.');
  const pattern = profile[`pattern_${series}`];
  const period = periodForPattern(pattern, todayStr());
  const row = db.prepare('SELECT last_number FROM number_sequences WHERE profile_id = ? AND series = ? AND period = ?').get(profile.id, series, period);
  if (row && row.last_number > 0 && !force) throw new BillingError('In diesem Nummernkreis wurden bereits Nummern vergeben.', 409);
  db.prepare('INSERT INTO number_sequences (profile_id, series, period, last_number) VALUES (?, ?, ?, ?) ON CONFLICT(profile_id, series, period) DO UPDATE SET last_number = excluded.last_number')
    .run(profile.id, series, period, n - 1);
}

// Kundennummern: eigener Kreis (ohne Firmenprofil). Handvergebene Nummern sind erlaubt –
// die automatische Vergabe überspringt deshalb belegte Nummern.
function customerSequenceInfo(db) {
  const pattern = getSetting(db, 'customer_pattern') || 'K-{NR:4}';
  const period = periodForPattern(pattern, todayStr());
  const row = db.prepare("SELECT last_number FROM number_sequences WHERE profile_id = '' AND series = 'customer' AND period = ?").get(period);
  const last = row ? row.last_number : 0;
  return { pattern, last, next: renderNumber(pattern, last + 1, todayStr()) };
}
function setCustomerSequence(db, pattern, nextValue) {
  pattern = String(pattern || '').trim();
  const err = validatePattern(pattern);
  if (err) throw new BillingError(err);
  const n = parseInt(nextValue, 10);
  if (!(n >= 1 && n < 1e9)) throw new BillingError('Bitte eine gültige Startnummer angeben.');
  const period = periodForPattern(pattern, todayStr());
  setSetting(db, 'customer_pattern', pattern);
  db.prepare("INSERT INTO number_sequences (profile_id, series, period, last_number) VALUES ('', 'customer', ?, ?) ON CONFLICT(profile_id, series, period) DO UPDATE SET last_number = excluded.last_number").run(period, n - 1);
}
function nextCustomerNumber(db) {
  const pattern = getSetting(db, 'customer_pattern') || 'K-{NR:4}';
  for (let i = 0; i < 10000; i++) {
    const num = nextNumber(db, '', 'customer', pattern, todayStr());
    if (!db.prepare('SELECT 1 FROM customers WHERE number = ?').get(num)) return num;
  }
  throw new BillingError('Keine freie Kundennummer gefunden.');
}

// ─── KUNDEN ───────────────────────────────────────────────────────────────────

const CUSTOMER_FIELDS = ['kind', 'company', 'salutation', 'first_name', 'last_name', 'contact_person', 'street', 'zip', 'city', 'country',
  'delivery_address', 'email', 'phone', 'vat_id', 'buyer_reference', 'payment_terms_days', 'discount_pct', 'notes'];

function customerDisplayName(c) {
  if (!c) return '';
  const person = [c.first_name, c.last_name].filter(Boolean).join(' ');
  return c.kind === 'privat' ? (person || c.company || '') : (c.company || person || '');
}

function customerAddressLines(c) {
  if (!c) return [];
  const lines = [];
  const person = [c.salutation, c.first_name, c.last_name].filter(Boolean).join(' ');
  if (c.kind === 'firma') {
    if (c.company) lines.push(c.company);
    if (c.contact_person) lines.push(c.contact_person);
    else if (person && c.company) lines.push(person);
  } else {
    if (person) lines.push(person);
    if (c.company) lines.push(c.company);
  }
  if (c.street) lines.push(c.street);
  if (c.zip || c.city) lines.push([c.zip, c.city].filter(Boolean).join(' '));
  if (c.country && !/^(deutschland|germany|de)$/i.test(c.country)) lines.push(c.country);
  return lines;
}

// ─── BERECHNUNG ───────────────────────────────────────────────────────────────

function computeLine(line, taxMode) {
  if (line.kind === 'text') return { ...line, total_cents: 0, tax_rate: 0 };
  const qty = Number(line.quantity) || 0;
  const factor = Number(line.factor) || 1;
  const disc = Math.min(100, Math.max(0, Number(line.discount_pct) || 0));
  const total = roundHalfUp(qty * factor * (Number(line.unit_price_cents) || 0) * (1 - disc / 100));
  return { ...line, discount_pct: disc, total_cents: total, tax_rate: taxMode === 'kleinunternehmer' ? 0 : (Number(line.tax_rate) || 0) };
}

function computeTotals(lines, taxMode, discountPct) {
  const disc = Math.min(100, Math.max(0, Number(discountPct) || 0));
  const groups = new Map();
  lines.forEach(l => {
    if (l.kind === 'text') return;
    const rate = taxMode === 'kleinunternehmer' ? 0 : Number(l.tax_rate) || 0;
    groups.set(rate, (groups.get(rate) || 0) + l.total_cents);
  });
  const breakdown = [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([rate, sum]) => {
    const discount = roundHalfUp(sum * disc / 100);
    const net = sum - discount;
    const tax = taxMode === 'kleinunternehmer' ? 0 : roundHalfUp(net * rate / 100);
    return { rate, lines_cents: sum, discount_cents: discount, net_cents: net, tax_cents: tax };
  });
  const net = breakdown.reduce((s, g) => s + g.net_cents, 0);
  const tax = breakdown.reduce((s, g) => s + g.tax_cents, 0);
  const linesSum = breakdown.reduce((s, g) => s + g.lines_cents, 0);
  return { lines_cents: linesSum, discount_cents: linesSum - net, net_cents: net, tax_cents: tax, gross_cents: net + tax, breakdown };
}

// Wahl im Angebot (seit 3.411.20): Pakete schließen sich aus, Zusätze zählen nur auf Wunsch. Ohne Auswahl gilt das erste Paket ohne Zusätze.
const packsOf = lines => [...new Set((lines || []).filter(l => String(l.choice || '').startsWith('pack:')).map(l => l.choice.slice(5)))];
function pickLines(lines, pick) {
  const pack = pick ? pick.pack : packsOf(lines)[0], opts = new Set((pick && pick.opts) || []);
  return (lines || []).filter(l => !l.choice || (l.choice === 'opt' ? opts.has(l.id) : l.choice === 'pack:' + pack));
}

function recalcDocument(db, docId) {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  const lines = db.prepare('SELECT * FROM document_lines WHERE document_id = ? ORDER BY position').all(docId);
  const computed = lines.map(l => computeLine(l, doc.tax_mode));
  const upd = db.prepare('UPDATE document_lines SET total_cents = ?, tax_rate = ?, discount_pct = ? WHERE id = ?');
  computed.forEach(l => upd.run(l.total_cents, l.tax_rate, l.discount_pct, l.id));
  const t = computeTotals(pickLines(computed), doc.tax_mode, doc.discount_pct);
  db.prepare('UPDATE documents SET net_cents = ?, tax_cents = ?, gross_cents = ?, tax_breakdown_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(t.net_cents, t.tax_cents, t.gross_cents, JSON.stringify(t), docId);
  return t;
}

// ─── BELEGE LESEN ─────────────────────────────────────────────────────────────

function paidCents(db, docId) {
  return db.prepare('SELECT COALESCE(SUM(amount_cents), 0) s FROM payments WHERE document_id = ?').get(docId).s;
}

function derivedStatus(db, doc, paid) {
  const today = todayStr();
  if (doc.status === 'draft') return 'draft';
  if (doc.type === 'cancellation') return 'final';
  if (doc.type === 'invoice') {
    if (doc.cancelled_by_document_id) return 'cancelled';
    if (paid === undefined) paid = paidCents(db, doc.id);
    if (doc.gross_cents <= 0 || paid >= doc.gross_cents) return 'paid';
    if (doc.due_date && doc.due_date < today) return paid > 0 ? 'partial_overdue' : 'overdue';
    return paid > 0 ? 'partial' : 'open';
  }
  if (doc.type === 'offer') {
    if (doc.status === 'accepted' || doc.status === 'declined') return doc.status;
    if (db.prepare("SELECT 1 FROM documents WHERE source_document_id = ? AND status != 'draft' LIMIT 1").get(doc.id)) return 'accepted';
    if (doc.valid_until && doc.valid_until < today) return 'expired';
    return 'open';
  }
  if (doc.type === 'order') {
    if (db.prepare("SELECT 1 FROM documents WHERE source_document_id = ? AND type = 'invoice' LIMIT 1").get(doc.id)) return 'invoiced';
    return 'open';
  }
  return doc.status;
}

function loadDocument(db, id) {
  const doc = db.prepare(`
    SELECT d.*, c.number AS customer_number
    FROM documents d LEFT JOIN customers c ON c.id = d.customer_id
    WHERE d.id = ?`).get(id);
  if (!doc) return null;
  doc.lines = db.prepare('SELECT * FROM document_lines WHERE document_id = ? ORDER BY position').all(id);
  doc.payments = db.prepare('SELECT * FROM payments WHERE document_id = ? ORDER BY paid_on, created_at').all(id);
  doc.reminders = db.prepare('SELECT * FROM payment_reminders WHERE document_id = ? ORDER BY sent_on').all(id);
  doc.paid_cents = doc.payments.reduce((s, p) => s + p.amount_cents, 0);
  doc.open_cents = doc.type === 'invoice' && !doc.cancelled_by_document_id ? Math.max(0, doc.gross_cents - doc.paid_cents) : 0;
  doc.state = derivedStatus(db, doc, doc.paid_cents);
  try { doc.totals = JSON.parse(doc.tax_breakdown_json || 'null') || computeTotals(pickLines(doc.lines), doc.tax_mode, doc.discount_pct); } catch (e) { doc.totals = null; }
  doc.customer = doc.customer_snapshot_json ? JSON.parse(doc.customer_snapshot_json)
    : (doc.customer_id ? db.prepare('SELECT * FROM customers WHERE id = ?').get(doc.customer_id) : null);
  doc.company = doc.company_snapshot_json ? JSON.parse(doc.company_snapshot_json) : getProfile(db, doc.profile_id);
  doc.customer_name = customerDisplayName(doc.customer);
  doc.related = db.prepare(`
    SELECT id, type, number, status, doc_date FROM documents
    WHERE id IN (?, ?, ?) OR source_document_id = ? OR cancels_document_id = ?
  `).all(doc.source_document_id || '', doc.cancels_document_id || '', doc.cancelled_by_document_id || '', doc.id, doc.id).filter(r => r.id !== doc.id);
  doc.audit = db.prepare("SELECT at, user_name, action, details_json FROM billing_audit WHERE entity = 'document' AND entity_id = ? ORDER BY id DESC LIMIT 50").all(id);
  doc.label = TYPE_LABEL[doc.type] || doc.type;
  return doc;
}

// ─── BELEGE SCHREIBEN ─────────────────────────────────────────────────────────

const LINE_FIELDS = ['kind', 'ref_id', 'title', 'description', 'quantity', 'unit', 'days', 'factor', 'unit_price_cents', 'discount_pct', 'tax_rate', 'choice'];

function sanitizeLine(l, i) {
  const kind = ['item', 'case', 'free', 'text'].includes(l.kind) ? l.kind : 'free';
  const title = String(l.title || '').trim().slice(0, 300);
  if (!title) throw new BillingError(`Position ${i + 1}: Bezeichnung fehlt.`);
  const num = (v, def) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? def : Number(v));
  return {
    kind,
    ref_id: kind === 'item' || kind === 'case' ? (l.ref_id || null) : null,
    title,
    description: l.description ? String(l.description).slice(0, 2000) : null,
    quantity: kind === 'text' ? 0 : num(l.quantity, 1),
    unit: String(l.unit || 'Stk.').slice(0, 20),
    days: l.days === null || l.days === '' || l.days === undefined ? null : num(l.days, null),
    factor: num(l.factor, 1),
    unit_price_cents: Math.trunc(num(l.unit_price_cents, 0)),
    discount_pct: num(l.discount_pct, 0),
    tax_rate: num(l.tax_rate, 0),
    choice: l.choice === 'opt' && kind !== 'text' ? 'opt' : /^pack:\s*\S/.test(l.choice || '') ? 'pack:' + String(l.choice).slice(5).trim().slice(0, 60) : null
  };
}

function assertEditable(doc) {
  if (!doc) throw new BillingError('Beleg nicht gefunden', 404);
  if (doc.status !== 'draft') throw new BillingError('Dieser Beleg ist festgeschrieben und kann nicht mehr geändert werden. Für Korrekturen bitte stornieren und neu erstellen.', 409);
}

function writeDraft(db, user, input, existingId) {
  const types = ['offer', 'order', 'invoice'];
  let doc = existingId ? db.prepare('SELECT * FROM documents WHERE id = ?').get(existingId) : null;
  if (existingId) assertEditable(doc);
  const type = doc ? doc.type : input.type;
  if (!types.includes(type)) throw new BillingError('Unbekannter Belegtyp.');

  const profile = getProfile(db, input.profile_id || (doc && doc.profile_id));
  const customer = input.customer_id ? db.prepare('SELECT * FROM customers WHERE id = ?').get(input.customer_id) : null;
  if (input.customer_id && !customer) throw new BillingError('Kunde nicht gefunden.');

  const from = input.service_from || null, to = input.service_to || input.service_from || null;
  if (from && to && to < from) throw new BillingError('Das Ende des Leistungszeitraums liegt vor dem Beginn.');

  const docDate = input.doc_date || (doc && doc.doc_date) || todayStr();
  const terms = customer && customer.payment_terms_days !== null && customer.payment_terms_days !== undefined && customer.payment_terms_days !== ''
    ? customer.payment_terms_days : profile.payment_terms_days;
  const lines = (Array.isArray(input.lines) ? input.lines : []).map(sanitizeLine).map(l => type === 'offer' ? l : { ...l, choice: null });
  if (lines.length > 500) throw new BillingError('Zu viele Positionen.');

  const row = {
    profile_id: profile.id,
    customer_id: customer ? customer.id : null,
    project_id: input.project_id || null,
    title: input.title ? String(input.title).slice(0, 200) : null,
    doc_date: docDate,
    service_from: from,
    service_to: to,
    due_date: type === 'invoice' ? (input.due_date || addDays(docDate, terms)) : null,
    valid_until: type === 'offer' ? (input.valid_until || offerValid(docDate, from, getSetting(db, 'offer_valid_days'))) : null,
    tax_mode: profile.tax_mode,
    discount_pct: Math.min(100, Math.max(0, Number(input.discount_pct) || 0)),
    intro_text: input.intro_text !== undefined ? input.intro_text : (doc ? doc.intro_text : profile[`text_${type}_intro`]),
    outro_text: input.outro_text !== undefined ? input.outro_text : (doc ? doc.outro_text : profile[`text_${type}_outro`]),
    internal_note: input.internal_note || null,
    b2c_notice: input.b2c_notice !== undefined ? (input.b2c_notice ? 1 : 0)
      : (customer && customer.kind === 'privat' && profile.b2c_default_notice ? 1 : 0)
  };

  const id = doc ? doc.id : uuid();
  db.transaction(() => {
    if (doc) {
      db.prepare(`UPDATE documents SET profile_id=@profile_id, customer_id=@customer_id, project_id=@project_id, title=@title, doc_date=@doc_date,
        service_from=@service_from, service_to=@service_to, due_date=@due_date, valid_until=@valid_until, tax_mode=@tax_mode,
        discount_pct=@discount_pct, intro_text=@intro_text, outro_text=@outro_text, internal_note=@internal_note, b2c_notice=@b2c_notice,
        updated_at=CURRENT_TIMESTAMP WHERE id=@id`).run({ ...row, id });
      db.prepare('DELETE FROM document_lines WHERE document_id = ?').run(id);
    } else {
      db.prepare(`INSERT INTO documents (id, type, status, profile_id, customer_id, project_id, source_document_id, title, doc_date, service_from, service_to,
        due_date, valid_until, tax_mode, discount_pct, intro_text, outro_text, internal_note, b2c_notice, created_by)
        VALUES (@id, @type, 'draft', @profile_id, @customer_id, @project_id, @source_document_id, @title, @doc_date, @service_from, @service_to,
        @due_date, @valid_until, @tax_mode, @discount_pct, @intro_text, @outro_text, @internal_note, @b2c_notice, @created_by)`)
        .run({ ...row, id, type, source_document_id: input.source_document_id || null, created_by: user ? user.name : null });
    }
    const ins = db.prepare(`INSERT INTO document_lines (id, document_id, position, ${LINE_FIELDS.join(', ')})
      VALUES (?, ?, ?, ${LINE_FIELDS.map(() => '?').join(', ')})`);
    lines.forEach((l, i) => ins.run(uuid(), id, i + 1, ...LINE_FIELDS.map(f => l[f])));
    recalcDocument(db, id);
    audit(db, user, doc ? 'Entwurf geändert' : 'Entwurf angelegt', 'document', id, { type, lines: lines.length });
  })();
  return id;
}

// Positionsvorschlag für Artikel/Case inkl. Preis laut Staffel
// Ein Angebot gilt längstens bis zum Tag vor dem Mietbeginn (seit 3.411.32)
function offerValid(docDate, from, days) { const v = addDays(docDate, days); if (!from || from > v) return v; const d = addDays(from, -1); return d < docDate ? docDate : d; }

function suggestLine(db, kind, refId, period, taxMode, defaultRate) {
  const cfg = getSetting(db, 'pricing');
  let src;
  if (kind === 'case') {
    src = db.prepare('SELECT id, name, description, price_day_cents, price_weekend_cents, price_week_cents FROM cases WHERE id = ?').get(refId);
    if (!src) throw new BillingError('Case nicht gefunden.', 404);
    if (!src.price_day_cents) {
      // Ohne Pauschale: Summe der Tagespreise der enthaltenen Artikel
      const sum = db.prepare('SELECT COALESCE(SUM(price_day_cents), 0) s FROM items WHERE case_id = ? AND deleted_at IS NULL').get(refId).s;
      src.price_day_cents = sum;
    }
    const items = db.prepare('SELECT name FROM items WHERE case_id = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE').all(refId).map(i => i.name);
    src.description = items.length ? `Inhalt: ${items.join(', ')}` : (src.description || null);
  } else {
    src = db.prepare('SELECT id, name, manufacturer, model, serial_number, price_day_cents, price_weekend_cents, price_week_cents FROM items WHERE id = ? AND deleted_at IS NULL').get(refId);
    if (!src) throw new BillingError('Artikel nicht gefunden.', 404);
    src.description = [src.manufacturer && src.model ? `${src.manufacturer} ${src.model}` : null, src.serial_number ? `SN ${src.serial_number}` : null].filter(Boolean).join(' · ') || null;
  }
  const price = pricing.priceRental({ day_cents: src.price_day_cents || 0, weekend_cents: src.price_weekend_cents, week_cents: src.price_week_cents }, period, cfg);
  return {
    kind, ref_id: src.id, title: src.name, description: src.description,
    quantity: 1, unit: 'Stk.', days: price.days, factor: price.factor,
    unit_price_cents: src.price_day_cents || 0, discount_pct: 0,
    tax_rate: taxMode === 'kleinunternehmer' ? 0 : defaultRate,
    price_note: price.note, has_price: !!src.price_day_cents
  };
}

// ─── PRÜFEN & FESTSCHREIBEN ───────────────────────────────────────────────────

function checkDocument(db, docId) {
  const doc = loadDocument(db, docId);
  if (!doc) throw new BillingError('Beleg nicht gefunden', 404);
  const errors = [], warnings = [];
  const p = getProfile(db, doc.profile_id);
  const isInvoice = doc.type === 'invoice';
  const small = Math.abs(doc.gross_cents) <= KLEINBETRAG_GRENZE_CENTS;

  if (!(p.company_name || p.owner_name)) errors.push('Firmenprofil: Name fehlt.');
  if (!(p.street && p.zip && p.city)) errors.push('Firmenprofil: Anschrift unvollständig.');
  if (isInvoice && !(p.tax_number || p.vat_id)) errors.push('Firmenprofil: Steuernummer oder USt-IdNr. fehlt (Pflichtangabe).');
  if (p.iban && !isValidIban(p.iban)) errors.push('Firmenprofil: IBAN ist ungültig.');
  if (isInvoice && !p.iban) warnings.push('Im Firmenprofil ist keine Bankverbindung hinterlegt.');

  const c = doc.customer;
  if (!c) errors.push('Kein Kunde ausgewählt.');
  else {
    if (!customerDisplayName(c)) errors.push('Kunde: Name fehlt.');
    if (!(c.street && c.zip && c.city) && !(isInvoice && small)) errors.push('Kunde: Anschrift unvollständig.');
    if (c.vat_id && !isValidVatId(c.vat_id)) warnings.push('Kunde: USt-IdNr. hat ein ungültiges Format.');
  }

  const priced = doc.lines.filter(l => l.kind !== 'text');
  if (!priced.length) errors.push('Der Beleg hat keine Positionen mit Betrag.');
  if (packsOf(doc.lines).length === 1) warnings.push('Es gibt nur ein Paket. Zur Wahl stehen sollten mindestens zwei, sonst nimm die Positionen fest auf.');
  if (doc.lines.length && doc.lines.every(l => l.choice === 'opt')) warnings.push('Alle Positionen sind auf Wunsch, der Gesamtbetrag ist 0.');
  if (doc.type === 'offer' && doc.service_from && doc.valid_until && doc.valid_until >= doc.service_from && doc.doc_date < doc.service_from) warnings.push('Das Angebot gilt noch, wenn die Miete schon begonnen hat. Prüf das Datum bei „Gültig bis“.');
  if (priced.some(l => !l.unit_price_cents)) warnings.push('Mindestens eine Position hat den Preis 0,00 €.');
  if (isInvoice && doc.gross_cents <= 0) errors.push('Der Rechnungsbetrag muss größer als 0 sein.');
  if (doc.tax_mode === 'regel' && priced.some(l => ![0, 7, 19].includes(Number(l.tax_rate)))) warnings.push('Ungewöhnlicher Steuersatz in einer Position.');

  if (isInvoice) {
    const leistung = doc.service_to || doc.service_from || doc.doc_date;
    if (!doc.service_from) warnings.push('Kein Leistungszeitraum angegeben – auf der Rechnung steht dann „Leistungsdatum entspricht Rechnungsdatum“.');
    if (monthsBetween(leistung, doc.doc_date) >= 6) warnings.push('Die Leistung liegt mehr als 6 Monate zurück (§ 14 Abs. 2 UStG: Rechnung innerhalb von 6 Monaten).');
    if (doc.doc_date > todayStr()) warnings.push('Das Rechnungsdatum liegt in der Zukunft.');
    if (c && c.kind === 'privat' && !doc.b2c_notice) warnings.push('Privatkunde ohne Verzugshinweis: Verzug tritt dann erst nach einer Mahnung ein.');
    if ((p.einvoice || 'zugferd') !== 'off' && c) {
      const e = require('./erechnung').checkEInvoice({ ...doc, company: p }, 'zugferd');
      if (e.errors.length) warnings.push(`E-Rechnung nicht möglich (${e.errors.join(', ')}) – die Rechnung wird als normales PDF erstellt.`);
    }
  }
  return { ok: errors.length === 0, errors, warnings, doc };
}

function snapshotCompany(p) {
  const s = {};
  ['label', 'company_name', 'owner_name', 'street', 'zip', 'city', 'country', 'email', 'phone', 'website', 'tax_number', 'vat_id',
    'tax_mode', 'bank_name', 'iban', 'bic', 'account_holder', 'logo_path', 'accent_color', 'text_footer', 'einvoice', 'logo_pos', 'logo_width_mm', 'show_salutation', 'title_number', 'show_qr', 'qr_size_mm'].forEach(k => { s[k] = p[k]; });
  return s;
}

function snapshotCustomer(c) {
  if (!c) return null;
  const s = { id: c.id, number: c.number };
  CUSTOMER_FIELDS.forEach(k => { s[k] = c[k]; });
  return s;
}

/**
 * Schreibt einen Beleg fest: Nummer vergeben, Kunden- und Firmendaten einfrieren.
 * Das PDF wird danach (asynchron) aus diesen eingefrorenen Daten erzeugt und archiviert.
 */
function finalizeDocument(db, user, docId) {
  const pre = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  assertEditable(pre);
  recalcDocument(db, docId);
  const check = checkDocument(db, docId);
  if (!check.ok) throw new BillingError('Der Beleg kann noch nicht festgeschrieben werden.', 422, check);

  const run = db.transaction(() => {
    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
    if (doc.status !== 'draft') throw new BillingError('Der Beleg wurde inzwischen festgeschrieben.', 409);
    const profile = getProfile(db, doc.profile_id);
    const customer = doc.customer_id ? db.prepare('SELECT * FROM customers WHERE id = ?').get(doc.customer_id) : null;
    const series = SERIES_FOR_TYPE[doc.type];
    const number = nextNumber(db, profile.id, series, profile[`pattern_${series}`], doc.doc_date);
    db.prepare(`UPDATE documents SET number = ?, status = 'final', tax_mode = ?, company_snapshot_json = ?, customer_snapshot_json = ?,
      finalized_at = CURRENT_TIMESTAMP, finalized_by = ? WHERE id = ?`)
      .run(number, profile.tax_mode, JSON.stringify(snapshotCompany(profile)), JSON.stringify(snapshotCustomer(customer)), user ? user.name : null, docId);
    if (doc.source_document_id) {
      const src = db.prepare('SELECT type FROM documents WHERE id = ?').get(doc.source_document_id);
      if (src && src.type === 'offer') db.prepare("UPDATE documents SET status = 'accepted' WHERE id = ? AND status = 'final'").run(doc.source_document_id);
    }
    audit(db, user, 'Festgeschrieben', 'document', docId, { number, gross_cents: doc.gross_cents });
    return number;
  });
  return { number: run(), warnings: check.warnings };
}

// Neuer Entwurf aus bestehendem Beleg (Duplikat oder Umwandlung)
function deriveDocument(db, user, sourceId, targetType, { keepSource = true, pick = null } = {}) {
  const src = loadDocument(db, sourceId);
  if (!src) throw new BillingError('Beleg nicht gefunden', 404);
  if (!['offer', 'order', 'invoice'].includes(targetType)) throw new BillingError('Unbekannter Zieltyp.');
  if (src.type === 'cancellation') throw new BillingError('Stornorechnungen können nicht kopiert werden.');
  const lines = (src.type === 'offer' && targetType !== 'offer' ? pickLines(src.lines, pick) : src.lines).map(l => { const o = {}; LINE_FIELDS.forEach(f => { o[f] = l[f]; }); return o; });
  const profile = getProfile(db, src.profile_id);
  return writeDraft(db, user, {
    type: targetType,
    profile_id: src.profile_id,
    customer_id: src.customer_id,
    project_id: src.project_id,
    title: src.title,
    service_from: src.service_from,
    service_to: src.service_to,
    discount_pct: src.discount_pct,
    internal_note: src.internal_note,
    intro_text: profile[`text_${targetType}_intro`],
    outro_text: profile[`text_${targetType}_outro`],
    source_document_id: keepSource && src.status !== 'draft' ? src.id : null,
    lines
  });
}

function draftFromProject(db, user, projectId, type, opts = {}) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(projectId);
  if (!project) throw new BillingError('Projekt nicht gefunden', 404);
  const profile = getProfile(db);
  const period = { from: project.start_date, to: project.end_date || project.start_date };
  const onlyExtras = !!opts.onlyExtras; // Beleg nur aus Nachträgen
  const entries = db.prepare(`SELECT item_id, case_id, qty FROM project_items WHERE project_id = ? ${onlyExtras ? 'AND is_extra = 1' : ''}`).all(projectId);
  const freeRows = db.prepare(`SELECT title, body, qty FROM project_entries WHERE project_id = ? AND kind = 'material' ${onlyExtras ? 'AND is_extra = 1' : ''} ORDER BY created_at, rowid`).all(projectId);
  if (onlyExtras && !entries.length && !freeRows.length) throw new BillingError('Das Projekt hat keine Nachträge.');
  const lines = [];
  const customerId = project.customer_id && db.prepare('SELECT 1 FROM customers WHERE id = ?').get(project.customer_id) ? project.customer_id
    : (db.prepare('SELECT d.customer_id id FROM documents d JOIN customers c ON c.id = d.customer_id WHERE d.project_id = ? ORDER BY d.created_at DESC LIMIT 1').get(projectId) || {}).id || null;   // sonst der Kunde des letzten Belegs zu diesem Projekt
  const seenCases = new Set();
  const seenProducts = new Map();
  const groupOf = new Map(); // Position → Hauptkategorie (Belege nach Produktgruppen sortiert)
  entries.forEach(e => {
    try {
      if (e.item_id) {
        // Fremdbestand (gehört nicht uns) wird nie berechnet – steht nur auf der internen Packliste
        if ((db.prepare('SELECT is_external FROM items WHERE id = ?').get(e.item_id) || {}).is_external) return;
        // Mehrere Exemplare desselben Produkts → eine Position mit Menge
        const pid = (db.prepare('SELECT product_id FROM items WHERE id = ?').get(e.item_id) || {}).product_id;
        if (pid && seenProducts.has(pid)) { const l = seenProducts.get(pid); l.quantity = (l.quantity || 1) + 1; return; }
        const l = suggestLine(db, 'item', e.item_id, period, profile.tax_mode, profile.default_tax_rate);
        if ((db.prepare('SELECT bulk FROM items WHERE id = ?').get(e.item_id) || {}).bulk) l.quantity = Math.max(1, e.qty || 1);   // Mengenartikel: Menge × Preis pro Stück und Tag
        lines.push(l); if (pid) seenProducts.set(pid, l);
        try {
          const c = db.prepare('SELECT c.name, p.name AS pname FROM items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN categories p ON p.id = c.parent_id WHERE i.id = ?').get(e.item_id) || {};
          groupOf.set(l, c.pname || c.name || '\uffff');
        } catch (er) { /* ohne Gruppe */ }
      }
      else if (e.case_id && !seenCases.has(e.case_id)) { seenCases.add(e.case_id); lines.push(suggestLine(db, 'case', e.case_id, period, profile.tax_mode, profile.default_tax_rate)); }
    } catch (err) { /* gelöschte Artikel überspringen */ }
  });
  // Cases zuerst, dann Artikel nach Hauptkategorie (stabil: innerhalb der Gruppe bleibt die Reihenfolge)
  const gk = (l) => l.kind === 'case' ? '' : (groupOf.get(l) || '\uffff');
  lines.sort((a, b) => gk(a).localeCompare(gk(b), 'de', { sensitivity: 'base' }));
  // Freie Positionen (nicht im System, seit 3.18) – Preis trägt man im Beleg ein
  try {
    freeRows.forEach(m => {
      lines.push({ kind: 'free', ref_id: null, title: m.title, description: m.body || null, quantity: m.qty || 1, unit: 'Stk.', days: 1, factor: 1,
        unit_price_cents: 0, discount_pct: 0, tax_rate: profile.tax_mode === 'kleinunternehmer' ? 0 : profile.default_tax_rate });
    });
  } catch (e) { /* Tabelle fehlt in alten Datenbanken */ }
  return writeDraft(db, user, {
    type: type || 'offer',
    customer_id: customerId,
    project_id: projectId,
    title: onlyExtras ? project.name + ' – Nachtrag' : project.name,
    service_from: project.start_date || null,
    service_to: project.end_date || project.start_date || null,
    lines
  });
}

function cancelInvoice(db, user, invoiceId, reason) {
  const inv = db.prepare('SELECT * FROM documents WHERE id = ?').get(invoiceId);
  if (!inv || inv.type !== 'invoice') throw new BillingError('Rechnung nicht gefunden', 404);
  if (inv.status === 'draft') throw new BillingError('Entwürfe werden gelöscht, nicht storniert.');
  if (inv.cancelled_by_document_id) throw new BillingError('Diese Rechnung ist bereits storniert.', 409);
  const paid = paidCents(db, invoiceId);

  const run = db.transaction(() => {
    const id = uuid();
    const profile = getProfile(db, inv.profile_id);
    const today = todayStr();
    db.prepare(`INSERT INTO documents (id, type, status, profile_id, customer_id, project_id, cancels_document_id, title, doc_date, service_from, service_to,
      tax_mode, discount_pct, intro_text, outro_text, customer_snapshot_json, company_snapshot_json, created_by)
      VALUES (?, 'cancellation', 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      id, inv.profile_id, inv.customer_id, inv.project_id, inv.id, inv.title, today, inv.service_from, inv.service_to,
      inv.tax_mode, inv.discount_pct,
      `Hiermit stornieren wir die Rechnung ${inv.number} vom ${formatDateDE(inv.doc_date)} vollständig.`,
      reason ? `Grund: ${String(reason).slice(0, 500)}` : null,
      inv.customer_snapshot_json, inv.company_snapshot_json, user ? user.name : null);
    const lines = db.prepare('SELECT * FROM document_lines WHERE document_id = ? ORDER BY position').all(inv.id);
    const ins = db.prepare(`INSERT INTO document_lines (id, document_id, position, ${LINE_FIELDS.join(', ')}) VALUES (?, ?, ?, ${LINE_FIELDS.map(() => '?').join(', ')})`);
    lines.forEach(l => ins.run(uuid(), id, l.position, ...LINE_FIELDS.map(f => (f === 'quantity' && l.kind !== 'text' ? -l.quantity : l[f]))));
    recalcDocument(db, id);
    const number = nextNumber(db, profile.id, 'invoice', profile.pattern_invoice, today);
    db.prepare("UPDATE documents SET number = ?, status = 'final', finalized_at = CURRENT_TIMESTAMP, finalized_by = ? WHERE id = ?").run(number, user ? user.name : null, id);
    db.prepare("UPDATE documents SET cancelled_by_document_id = ?, status = 'cancelled' WHERE id = ?").run(id, inv.id);
    audit(db, user, 'Storniert', 'document', inv.id, { cancellation: number, reason: reason || null });
    audit(db, user, 'Stornorechnung erstellt', 'document', id, { cancels: inv.number });
    return { id, number };
  });
  const result = run();
  result.paid_cents = paid;
  return result;
}

function formatDateDE(s) {
  const d = pricing.parseDateOnly(s);
  return d ? `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}` : '';
}

// ─── VERFÜGBARKEIT ────────────────────────────────────────────────────────────

// Positionen desselben Produkts zusammen betrachten: gebraucht n, frei m von allen Exemplaren (seit 3.411.32, siehe holds.js)
function availabilityWarnings(db, lines, from, to, ignoreProjectId, docId) {
  if (!from) return [];
  to = to || from;
  const docs = docId ? holds.chain(db, docId) : [], pid = ignoreProjectId || null, out = [], groups = new Map();
  const soon = from <= addDays(todayStr(), 3);
  for (const l of lines) {
    if (!l.ref_id || (l.kind !== 'item' && l.kind !== 'case')) continue;
    const it = l.kind === 'item' ? db.prepare('SELECT id, product_id, bulk FROM items WHERE id = ?').get(l.ref_id) : null;
    const key = it && it.product_id && !it.bulk ? 'p' + it.product_id : l.kind + l.ref_id, g = groups.get(key) || { l, it, n: 0 };
    g.n += Math.max(1, Math.ceil(Math.abs(Number(l.quantity)) || 1)); groups.set(key, g);
  }
  const say = (l, text) => out.push({ ref_id: l.ref_id, title: l.title, text });
  const why = (col, id) => {
    const b = holds.busy(db, col, id, from, to, pid, docs), t = [];
    b.res.forEach(r => t.push(`vorgemerkt: „${r.title}“ (${formatDateDE(r.start_date)}–${formatDateDE(r.end_date)}${r.user_name ? ', ' + r.user_name : ''})`));
    b.pro.forEach(p => t.push(`im Projekt „${p.name}“ (${formatDateDE(p.start_date)}–${formatDateDE(p.end_date || p.start_date)})`));
    if (soon) {
      const cur = db.prepare(`SELECT t.checked_out_by, t.checked_out_project_id, u.name FROM ${col === 'case_id' ? 'cases' : 'items'} t LEFT JOIN users u ON u.id = t.checked_out_by WHERE t.id = ?`).get(id);
      if (cur && cur.checked_out_by && !(pid && cur.checked_out_project_id === pid)) t.push(`gerade ausgeliehen von ${cur.name || 'jemandem'}`);
    }
    return t;
  };
  for (const { l, it, n } of groups.values()) {
    if (l.kind === 'case') { why('case_id', l.ref_id).forEach(t => say(l, t)); continue; }
    if (!it) continue;
    if (it.bulk) {   // Mengenartikel: gerechnet wird mit dem Bestand
      const f = require('../shortage').bulkFree(db, it.id, from, to, pid, null, docs);
      if (n > f.free) say(l, `${n - f.free === 1 ? '1 Stück fehlt' : `${n - f.free} Stück fehlen`} (gebraucht ${n}, frei ${f.free} von ${f.total})`);
      continue;
    }
    const own = db.prepare('SELECT is_fixed_installed, installed_location, condition FROM items WHERE id = ?').get(it.id), all = holds.pool(db, it.id);
    const blocked = all.map(id => why('item_id', id)), free = blocked.filter(t => !t.length).length;
    if (free >= n) continue;
    if (own.is_fixed_installed && all.length < n) say(l, `fest verbaut (${own.installed_location || 'ohne Ort'})`);
    if (own.condition === 'defekt' && all.length < n) say(l, 'als defekt markiert');
    if (n > 1 || all.length > 1) say(l, `nur ${free} von ${n} frei${all.length < n ? ` (ihr habt ${all.length})` : ''}`);
    [...new Set(blocked.flat())].slice(0, 3).forEach(t => say(l, t));
  }
  return out;
}

// Vormerkungen zum Beleg. Was schon im Projekt des Belegs steht, ist dort geplant und wird nicht doppelt belegt.
function reserveForDocument(db, user, doc) {
  if (!doc.service_from) return 0;
  const from = doc.service_from, to = doc.service_to || from, pid = doc.project_id || null;
  const live = pid && db.prepare("SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL AND COALESCE(start_date, '') != ''").get(pid);
  const title = `${doc.number || doc.label}${doc.customer_name ? ' · ' + doc.customer_name : ''}`.slice(0, 120), notes = `Automatisch aus ${doc.label} ${doc.number || ''}`.trim();
  const ins = db.prepare('INSERT INTO reservations (id, title, item_id, case_id, user_id, start_date, end_date, notes, qty, document_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const planned = db.prepare('SELECT item_id, case_id, qty FROM project_items WHERE project_id = ?').all(live ? pid : '-');
  const prod = id => (db.prepare('SELECT product_id, bulk, case_id FROM items WHERE id = ?').get(id) || {});
  return db.transaction(() => {
    const docs = holds.chain(db, doc.id);
    // Der Auftrag übernimmt die Vormerkungen seines Angebots, statt ein zweites Mal vorzumerken
    db.prepare('DELETE FROM reservations WHERE document_id IN (SELECT value FROM json_each(?))').run(JSON.stringify(docs));
    const want = new Map();
    pickLines(doc.lines).forEach(l => {
      if (!l.ref_id || (l.kind !== 'item' && l.kind !== 'case')) return;
      const p = l.kind === 'item' ? prod(l.ref_id) : {}, key = p.product_id && !p.bulk ? 'p' + p.product_id : l.kind + l.ref_id, w = want.get(key) || { kind: l.kind, id: l.ref_id, p, n: 0 };
      w.n += Math.max(1, Math.ceil(Number(l.quantity) || 1)); want.set(key, w);
    });
    let n = 0;
    want.forEach(w => {
      if (w.kind === 'case') { if (!planned.some(x => !x.item_id && x.case_id === w.id)) { ins.run(uuid(), title, null, w.id, user.userId, from, to, notes, 1, doc.id); n++; } return; }
      if (w.p.bulk) { const q = w.n - planned.filter(x => x.item_id === w.id).reduce((a, x) => a + (x.qty || 1), 0); if (q > 0) { ins.run(uuid(), title, w.id, null, user.userId, from, to, notes, q, doc.id); n++; } return; }
      const all = holds.pool(db, w.id); if (!all.length) all.push(w.id);
      const inProject = id => planned.some(x => x.item_id === id || (!x.item_id && x.case_id && x.case_id === prod(id).case_id));
      const left = all.filter(id => !inProject(id)), need = w.n - (all.length - left.length); if (need <= 0) return;
      const isFree = new Map(left.map(id => { const b = holds.busy(db, 'item_id', id, from, to, pid, docs); return [id, !b.res.length && !b.pro.length]; }));
      left.sort((a, b) => isFree.get(b) - isFree.get(a)).slice(0, need).forEach(id => { ins.run(uuid(), title, id, null, user.userId, from, to, notes, 1, doc.id); n++; });
    });
    return n;
  })();
}

// Steht alles Equipment des Belegs schon in seinem Projekt? Dann braucht es keine Vormerkung.
function projectCovers(db, doc) {
  const refs = (doc.lines || []).filter(l => l.ref_id && (l.kind === 'item' || l.kind === 'case'));
  if (!doc.project_id || !refs.length || !db.prepare("SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL AND COALESCE(start_date, '') != ''").get(doc.project_id)) return false;
  const one = db.prepare(`SELECT COALESCE(SUM(COALESCE(pi.qty, 1)), 0) n FROM project_items pi LEFT JOIN items i ON i.id = pi.item_id WHERE pi.project_id = ?
    AND (pi.item_id = ? OR (i.product_id IS NOT NULL AND i.product_id = (SELECT product_id FROM items WHERE id = ?)) OR (pi.item_id IS NULL AND pi.case_id IN (?, (SELECT case_id FROM items WHERE id = ?))))`);
  return refs.every(l => { const n = one.get(doc.project_id, l.ref_id, l.ref_id, l.ref_id, l.ref_id).n; return n && (l.kind === 'case' || n >= l.quantity); });
}

// Positionen mit Preis, deren Artikel oder Case noch keinen Preis in der Preisliste hat
function unpriced(db, doc) {
  const out = new Map();
  (doc.lines || []).forEach(l => {
    if (!l.ref_id || !(l.unit_price_cents > 0) || out.has(l.kind + l.ref_id)) return;
    const r = l.kind === 'item' ? db.prepare('SELECT price_day_cents p FROM items WHERE id = ? AND deleted_at IS NULL').get(l.ref_id) : l.kind === 'case' ? db.prepare('SELECT COALESCE(NULLIF(price_day_cents, 0), (SELECT SUM(price_day_cents) FROM items WHERE case_id = cases.id AND deleted_at IS NULL)) p FROM cases WHERE id = ?').get(l.ref_id) : null;
    if (r && !r.p) out.set(l.kind + l.ref_id, { kind: l.kind, id: l.ref_id, title: l.title, price_day_cents: l.unit_price_cents });
  });
  return [...out.values()];
}

module.exports = {
  BillingError, TYPE_LABEL, SMALL_BUSINESS_NOTICE, KLEINBETRAG_GRENZE_CENTS, SETTING_DEFAULTS, PROFILE_FIELDS, CUSTOMER_FIELDS,
  uuid, todayStr, addDays, formatDateDE,
  getSetting, setSetting, allSettings, audit, customerSequenceInfo, setCustomerSequence, nextCustomerNumber,
  ensureDefaultProfile, getProfile, profileWarnings, isValidIban, formatIban, normalizeIban, isValidVatId,
  periodForPattern, renderNumber, validatePattern, nextNumber, sequenceInfo, setStartNumber,
  customerDisplayName, customerAddressLines,
  computeLine, computeTotals, packsOf, pickLines, recalcDocument, paidCents, derivedStatus, loadDocument,
  writeDraft, suggestLine, checkDocument, finalizeDocument, deriveDocument, draftFromProject, cancelInvoice,
  availabilityWarnings, reserveForDocument, projectCovers, unpriced, formatCents
};
