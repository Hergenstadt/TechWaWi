'use strict';
// Bankabruf per FinTS (seit 3.129): holt Zahlungseingänge vom Geschäftskonto und verbucht sie auf offene Rechnungen.
// Die Bibliothek lib-fints ist optional (wird erst beim Abruf geladen).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SESSION_TTL = 10 * 60 * 1000;
const AUTO_EVERY = 12 * 60 * 60 * 1000;
let libOverride = null;
const sessions = new Map();     // ref → Abruf, der auf Freigabe wartet
let running = false;

const norm = (s) => String(s || '').toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS').replace(/[^A-Z0-9]/g, '');
const iso = (d) => {
  if (!d) return null;
  if (typeof d === 'string') return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null;
  const x = new Date(d);
  return isNaN(x) ? null : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bank_connection (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      bank_url TEXT, bank_id TEXT, user_id TEXT, pin_enc TEXT, product_id TEXT,
      tan_method TEXT, tan_media TEXT, banking_info TEXT,
      account_number TEXT, iban TEXT, label TEXT,
      auto_sync INTEGER NOT NULL DEFAULT 1,
      last_sync_at DATETIME, last_ok_at DATETIME, last_status TEXT, last_error TEXT
    );
    CREATE TABLE IF NOT EXISTS bank_transactions (
      id TEXT PRIMARY KEY,
      uid TEXT UNIQUE NOT NULL,
      booking_date DATE, amount_cents INTEGER NOT NULL,
      name TEXT, iban TEXT, purpose TEXT,
      state TEXT NOT NULL DEFAULT 'new',      -- new | suggested | matched | ignored
      document_id TEXT, payment_id TEXT, note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_bank_tx_state ON bank_transactions(state);
  `);
}

// ─── PIN-Verschlüsselung (Schlüssel liegt neben der Datenbank, nicht darin) ──
function keyFor(dataDir) {
  const f = path.join(dataDir, '.bank-key');
  try { return Buffer.from(fs.readFileSync(f, 'utf8').trim(), 'hex'); } catch (e) {}
  const k = crypto.randomBytes(32);
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(f, k.toString('hex'), { mode: 0o600 });
  return k;
}
function encrypt(dataDir, text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyFor(dataDir), iv);
  const ct = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}
function decrypt(dataDir, b64) {
  const buf = Buffer.from(b64, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', keyFor(dataDir), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
}

// ─── Zuordnung Zahlung → Rechnung ──────────────────────────────────────────
function openInvoices(db, core) {
  const rows = db.prepare(`SELECT id, number, gross_cents, customer_snapshot_json, doc_date, due_date FROM documents
    WHERE type = 'invoice' AND status != 'draft' AND cancelled_by_document_id IS NULL AND number IS NOT NULL`).all();
  const out = [];
  for (const r of rows) {
    const open = r.gross_cents - core.paidCents(db, r.id);
    if (open <= 0) continue;
    let c = {};
    try { c = JSON.parse(r.customer_snapshot_json || '{}'); } catch (e) {}
    const customer = c.company || [c.first_name, c.last_name].filter(Boolean).join(' ') || '';
    out.push({ id: r.id, number: r.number, open_cents: open, gross_cents: r.gross_cents, customer, last: c.last_name || '', company: c.company || '', doc_date: r.doc_date, due_date: r.due_date });
  }
  return out;
}

function numberHits(text, inv) {
  const t = norm(text);
  return inv.filter(i => {
    const n = norm(i.number);
    if (n.length < 4) return false;
    let from = 0, idx;
    while ((idx = t.indexOf(n, from)) !== -1) {
      if (!/[0-9]/.test(t[idx + n.length] || '')) return true;
      from = idx + 1;
    }
    return false;
  });
}

// Ergebnis: { state: 'matched'|'suggested'|'new', docs: [{doc, amount}] }
function matchTx(tx, inv) {
  const hits = numberHits(tx.purpose, inv);
  if (hits.length === 1) {
    const h = hits[0];
    return { state: h.open_cents === tx.amount_cents ? 'matched' : 'suggested', docs: [{ doc: h, amount: Math.min(tx.amount_cents, h.open_cents) }], reason: 'Rechnungsnummer im Verwendungszweck' };
  }
  if (hits.length > 1) {
    const sum = hits.reduce((s, h) => s + h.open_cents, 0);
    if (sum === tx.amount_cents) return { state: 'matched', docs: hits.map(h => ({ doc: h, amount: h.open_cents })), reason: 'Mehrere Rechnungsnummern, Summe passt' };
    return { state: 'new', docs: [] };
  }
  const nm = norm(tx.name);
  const same = inv.filter(i => i.open_cents === tx.amount_cents && ((i.company && norm(i.company).length >= 3 && nm.includes(norm(i.company))) || (i.last && norm(i.last).length >= 3 && nm.includes(norm(i.last)))));
  if (same.length === 1) return { state: 'suggested', docs: [{ doc: same[0], amount: tx.amount_cents }], reason: 'Betrag und Name passen' };
  return { state: 'new', docs: [] };
}

function register(app, ctx) {
  const { getDb, logger, dataDir, core, wrap, canInvoice } = ctx;
  const db0 = getDb();
  initSchema(db0);

  const isAdmin = (req) => req.user && req.user.role === 'admin';
  const needInvoice = (req) => { if (!canInvoice(req)) throw new core.BillingError('Dafür fehlt das Recht auf Rechnungen.', 403); };
  const needAdmin = (req) => { if (!isAdmin(req)) throw new core.BillingError('Die Bankverbindung darf nur ein Admin ändern.', 403); };
  const conn = (db) => db.prepare('SELECT * FROM bank_connection WHERE id = 1').get();
  const loadLib = async () => libOverride || await import('lib-fints');

  function recordPayment(db, user, docId, amountCents, date, note) {
    const id = core.uuid();
    db.prepare('INSERT INTO payments (id, document_id, paid_on, amount_cents, method, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, docId, date || core.todayStr(), amountCents, 'Überweisung', note || 'Bank-Abgleich', (user && user.name) || 'Bankabgleich');
    core.audit(db, user || { id: null, name: 'Bankabgleich' }, 'Zahlung erfasst (Bank)', 'document', docId, { amount_cents: amountCents, paid_on: date });
    try { require('../finance').syncPayment(db, id); } catch (e) { logger.warn('[Finanzen] Zahlung nicht übernommen', e.message); }
    return id;
  }

  // Neue Umsätze zuordnen; sichere Treffer werden sofort verbucht
  function matchPending(db) {
    const inv = openInvoices(db, core);
    let booked = 0, suggested = 0;
    const rows = db.prepare("SELECT * FROM bank_transactions WHERE state IN ('new','suggested') ORDER BY booking_date, created_at").all();
    for (const tx of rows) {
      // Rechnungen, die in diesem Durchlauf schon bezahlt wurden, nicht doppelt verwenden
      const live = inv.filter(i => i.open_cents > 0);
      const m = matchTx(tx, live);
      if (m.state === 'matched') {
        let first = null;
        for (const d of m.docs) {
          const pid = recordPayment(db, null, d.doc.id, d.amount, tx.booking_date, `Bank-Abgleich: ${tx.name || ''}`.trim());
          d.doc.open_cents -= d.amount;
          first = first || { doc: d.doc.id, pid };
        }
        db.prepare("UPDATE bank_transactions SET state='matched', document_id=?, payment_id=?, note=? WHERE id=?").run(first.doc, first.pid, m.reason, tx.id);
        booked++;
      } else if (m.state === 'suggested') {
        db.prepare("UPDATE bank_transactions SET state='suggested', document_id=?, note=? WHERE id=?").run(m.docs[0].doc.id, m.reason, tx.id);
        if (tx.state !== 'suggested') suggested++;
      } else if (tx.state === 'suggested') {
        db.prepare("UPDATE bank_transactions SET state='new', document_id=NULL, note=NULL WHERE id=?").run(tx.id);
      }
    }
    return { booked, suggested };
  }

  function importTransactions(db, list) {
    const seen = new Map();
    const ins = db.prepare('INSERT OR IGNORE INTO bank_transactions (id, uid, booking_date, amount_cents, name, iban, purpose) VALUES (?, ?, ?, ?, ?, ?, ?)');
    let added = 0;
    for (const t of list) {
      const cents = Math.round(Number(t.amount) * 100);
      if (!(cents > 0)) continue;                         // nur Zahlungseingänge
      const date = iso(t.valueDate) || iso(t.entryDate);
      const purpose = String(t.purpose || '').replace(/\s+/g, ' ').trim();
      const base = crypto.createHash('sha1').update([date, cents, t.remoteAccountNumber || '', t.remoteName || '', purpose, t.customerReference || ''].join('|')).digest('hex');
      const n = (seen.get(base) || 0) + 1; seen.set(base, n);
      const r = ins.run(core.uuid(), `${base}:${n}`, date, cents, String(t.remoteName || '').slice(0, 200), t.remoteAccountNumber || null, purpose.slice(0, 600));
      added += r.changes;
    }
    return added;
  }

  // ─── Abruf ───────────────────────────────────────────────────────────────
  const msgs = (resp) => (resp && resp.bankAnswers || []).filter(a => a.code >= 3000).map(a => a.text).filter(Boolean).join(' · ') || 'Die Bank hat den Abruf abgelehnt.';

  function persist(db, S) {
    try { db.prepare('UPDATE bank_connection SET banking_info = ? WHERE id = 1').run(JSON.stringify(S.client.config.bankingInformation)); } catch (e) { logger.warn('[Bank] Bankdaten nicht gespeichert: ' + e.message); }
  }

  async function handle(db, S, resp) {
    for (let guard = 0; guard < 6; guard++) {
      persist(db, S);
      if (resp.requiresTan) {
        S.tanRef = resp.tanReference;
        const ref = S.ref || (S.ref = core.uuid());
        S.expires = Date.now() + SESSION_TTL;
        sessions.set(ref, S);
        return { status: 'tan', ref, decoupled: !!(S.client.config.selectedTanMethod && S.client.config.selectedTanMethod.isDecoupled), challenge: resp.tanChallenge || 'Bitte die Freigabe in der Postbank-App bestätigen.' };
      }
      if (!resp.success) throw new Error(msgs(resp));
      const client = S.client, cfg = client.config;
      if (S.phase === 'sync') {
        if (!cfg.tanMethodId) {
          const list = cfg.availableTanMethods || [];
          if (!list.length) throw new Error('Die Bank meldet keine TAN-Verfahren für diesen Zugang. Bitte Postbank-ID und PIN prüfen.');
          const pick = list.find(m => m.isDecoupled) || list[0];
          client.selectTanMethod(pick.id);
          db.prepare('UPDATE bank_connection SET tan_method = ? WHERE id = 1').run(pick.id);
        }
        const accounts = (cfg.bankingInformation.upd && cfg.bankingInformation.upd.bankAccounts) || [];
        if (!accounts.length) {
          if (S.syncs++ >= 2) throw new Error('Die Bank hat keine Konten geliefert.');
          resp = await client.synchronize();
          continue;
        }
        const c = conn(db);
        let acc = accounts.find(a => a.accountNumber === c.account_number) ||
          accounts.find(a => a.iban && client.canGetAccountStatements(a)) || accounts[0];
        if (!client.canGetAccountStatements(acc)) throw new Error('Für dieses Konto sind keine Umsätze per FinTS abrufbar.');
        db.prepare('UPDATE bank_connection SET account_number = ?, iban = ?, label = ? WHERE id = 1')
          .run(acc.accountNumber, acc.iban || null, [acc.accountName || acc.productName, acc.iban].filter(Boolean).join(' · ') || acc.accountNumber);
        S.account = acc;
        S.phase = 'stmt';
        const from = c.last_ok_at ? new Date(new Date(c.last_ok_at).getTime() - 7 * 864e5) : new Date(Date.now() - 90 * 864e5);
        resp = await client.getAccountStatements(acc, from, new Date());
        continue;
      }
      // Umsätze liegen vor
      const list = [];
      for (const st of (resp.statements || [])) for (const t of (st.transactions || [])) list.push(t);
      const added = importTransactions(db, list);
      const r = matchPending(db);
      db.prepare("UPDATE bank_connection SET last_sync_at = CURRENT_TIMESTAMP, last_ok_at = CURRENT_TIMESTAMP, last_status = 'ok', last_error = NULL WHERE id = 1").run();
      if (S.ref) sessions.delete(S.ref);
      return { status: 'ok', fetched: list.length, added, booked: r.booked, suggested: r.suggested };
    }
    throw new Error('Abruf bei der Bank nicht abgeschlossen.');
  }

  async function startSync(db) {
    const c = conn(db);
    if (!c || !c.pin_enc) throw new core.BillingError('Bankverbindung ist noch nicht eingerichtet.');
    if (!c.product_id) throw new core.BillingError('Die FinTS-Produktregistrierung (Produkt-ID) fehlt.');
    const lib = await loadLib().catch(() => { throw new core.BillingError('Die FinTS-Bibliothek ist nicht installiert (npm install lib-fints).'); });
    const version = (() => { try { return String(require('../package.json').version).split('.').slice(0, 2).join('.'); } catch (e) { return '1.0'; } })();
    const pin = decrypt(dataDir, c.pin_enc);
    let info = null;
    try { info = c.banking_info ? JSON.parse(c.banking_info) : null; } catch (e) {}
    const cfg = info
      ? lib.FinTSConfig.fromBankingInformation(c.product_id, version, info, c.user_id, pin, c.tan_method || undefined, c.tan_media || undefined)
      : lib.FinTSConfig.forFirstTimeUse(c.product_id, version, c.bank_url, c.bank_id, c.user_id, pin);
    const S = { client: new lib.FinTSClient(cfg), phase: 'sync', syncs: 0 };
    return handle(db, S, await S.client.synchronize());
  }

  async function guarded(db, fn) {
    if (running) throw new core.BillingError('Es läuft bereits ein Abruf.');
    running = true;
    try {
      return await fn();
    } catch (e) {
      if (e instanceof core.BillingError) throw e;
      const text = /fetch failed|ENOTFOUND|ECONN|ETIMEDOUT/i.test(e.message) ? 'Die Bank ist nicht erreichbar – bitte FinTS-Adresse und Internetverbindung prüfen.' : e.message;
      db.prepare("UPDATE bank_connection SET last_sync_at = CURRENT_TIMESTAMP, last_status = 'error', last_error = ? WHERE id = 1").run(String(text).slice(0, 400));
      logger.warn('[Bank] Abruf fehlgeschlagen: ' + e.message);
      throw new core.BillingError('Abruf fehlgeschlagen: ' + text);
    } finally { running = false; }
  }

  // ─── Routen ──────────────────────────────────────────────────────────────
  app.get('/api/billing/bank', wrap((req, res) => {
    needInvoice(req);
    const db = getDb();
    const c = conn(db);
    const counts = Object.fromEntries(db.prepare('SELECT state, COUNT(*) n FROM bank_transactions GROUP BY state').all().map(r => [r.state, r.n]));
    res.json({
      configured: !!(c && c.pin_enc), admin: isAdmin(req),
      bank_url: c && c.bank_url || 'https://hbci.postbank.de/banking/hbci.do', bank_id: c && c.bank_id || '10010010',
      user_id: c && c.user_id || '', product_id: c && c.product_id || '', has_pin: !!(c && c.pin_enc),
      tan_method: c && c.tan_method || null, label: c && c.label || null, auto_sync: c ? !!c.auto_sync : true,
      last_sync_at: c && c.last_sync_at, last_ok_at: c && c.last_ok_at, last_status: c && c.last_status, last_error: c && c.last_error,
      counts, running,
    });
  }));

  app.put('/api/billing/bank', wrap((req, res) => {
    needAdmin(req);
    const db = getDb();
    const b = req.body || {};
    const url = String(b.bank_url || '').trim(), blz = String(b.bank_id || '').replace(/\s/g, ''), user = String(b.user_id || '').trim(), pid = String(b.product_id || '').trim();
    if (!/^https:\/\//i.test(url)) throw new core.BillingError('Die FinTS-Adresse muss mit https:// beginnen.');
    if (!/^\d{8}$/.test(blz)) throw new core.BillingError('Die Bankleitzahl hat 8 Ziffern.');
    if (!user) throw new core.BillingError('Bitte die Postbank-ID (Anmeldename) angeben.');
    if (!pid) throw new core.BillingError('Bitte die FinTS-Produkt-ID eintragen (kostenlose Registrierung bei fints.org).');
    const c = conn(db);
    if (!c && !b.pin) throw new core.BillingError('Bitte die Online-Banking-PIN eingeben.');
    const changed = c && (c.bank_url !== url || c.bank_id !== blz || c.user_id !== user);
    const pinEnc = b.pin ? encrypt(dataDir, b.pin) : c.pin_enc;
    if (!c) {
      db.prepare('INSERT INTO bank_connection (id, bank_url, bank_id, user_id, pin_enc, product_id, auto_sync) VALUES (1, ?, ?, ?, ?, ?, ?)').run(url, blz, user, pinEnc, pid, b.auto_sync === false ? 0 : 1);
    } else {
      db.prepare('UPDATE bank_connection SET bank_url=?, bank_id=?, user_id=?, pin_enc=?, product_id=?, auto_sync=? WHERE id = 1').run(url, blz, user, pinEnc, pid, b.auto_sync === false ? 0 : 1);
      if (changed || b.pin) db.prepare("UPDATE bank_connection SET banking_info=NULL, tan_method=NULL, account_number=NULL, last_status=NULL, last_error=NULL WHERE id = 1").run();
    }
    core.audit(db, req.user, 'Bankverbindung gespeichert', 'bank', '1', {});
    res.json({ ok: true });
  }));

  app.delete('/api/billing/bank', wrap((req, res) => {
    needAdmin(req);
    const db = getDb();
    db.prepare('DELETE FROM bank_connection').run();
    sessions.clear();
    core.audit(db, req.user, 'Bankverbindung entfernt', 'bank', '1', {});
    res.json({ ok: true });
  }));

  app.post('/api/billing/bank/sync', wrap(async (req, res) => {
    needInvoice(req);
    const db = getDb();
    res.json(await guarded(db, () => startSync(db)));
  }));

  app.post('/api/billing/bank/sync/continue', wrap(async (req, res) => {
    needInvoice(req);
    const db = getDb();
    const S = sessions.get(String(req.body && req.body.ref || ''));
    if (!S || S.expires < Date.now()) { sessions.delete(req.body && req.body.ref); throw new core.BillingError('Die Freigabe ist abgelaufen. Bitte den Abruf neu starten.'); }
    const tan = req.body && req.body.tan ? String(req.body.tan).trim() : undefined;
    res.json(await guarded(db, async () => {
      const resp = S.phase === 'sync' ? await S.client.synchronizeWithTan(S.tanRef, tan) : await S.client.getAccountStatementsWithTan(S.tanRef, tan);
      return handle(db, S, resp);
    }));
  }));

  app.get('/api/billing/bank/transactions', wrap((req, res) => {
    needInvoice(req);
    const db = getDb();
    const state = String(req.query.state || '');
    const rows = db.prepare(`SELECT t.*, d.number AS doc_number FROM bank_transactions t LEFT JOIN documents d ON d.id = t.document_id
      ${['new', 'suggested', 'matched', 'ignored'].includes(state) ? 'WHERE t.state = ?' : 'WHERE ? = ?'} ORDER BY t.booking_date DESC, t.created_at DESC LIMIT 300`)
      .all(...(['new', 'suggested', 'matched', 'ignored'].includes(state) ? [state] : [1, 1]));
    res.json(rows);
  }));

  app.get('/api/billing/bank/open-invoices', wrap((req, res) => {
    needInvoice(req);
    res.json(openInvoices(getDb(), core).sort((a, b) => String(a.number).localeCompare(String(b.number))));
  }));

  app.post('/api/billing/bank/transactions/:id/book', wrap((req, res) => {
    needInvoice(req);
    const db = getDb();
    const tx = db.prepare('SELECT * FROM bank_transactions WHERE id = ?').get(req.params.id);
    if (!tx || tx.state === 'matched') throw new core.BillingError('Umsatz nicht gefunden oder schon verbucht.', 404);
    const docId = String(req.body && req.body.document_id || tx.document_id || '');
    const inv = openInvoices(db, core).find(i => i.id === docId);
    if (!inv) throw new core.BillingError('Die Rechnung ist nicht (mehr) offen.');
    const amount = Math.min(tx.amount_cents, inv.open_cents);
    const pid = recordPayment(db, req.user, docId, amount, tx.booking_date, `Bank-Abgleich: ${tx.name || ''}`.trim());
    db.prepare("UPDATE bank_transactions SET state='matched', document_id=?, payment_id=?, note=? WHERE id=?")
      .run(docId, pid, amount < tx.amount_cents ? 'Übersteigt den offenen Betrag – Rest bitte prüfen' : 'Manuell bestätigt', tx.id);
    res.json({ ok: true, number: inv.number, amount_cents: amount });
  }));

  app.post('/api/billing/bank/transactions/:id/ignore', wrap((req, res) => {
    needInvoice(req);
    const db = getDb();
    const r = db.prepare("UPDATE bank_transactions SET state = ?, document_id = NULL WHERE id = ? AND state != 'matched'").run(req.body && req.body.undo ? 'new' : 'ignored', req.params.id);
    if (!r.changes) throw new core.BillingError('Umsatz nicht gefunden oder schon verbucht.', 404);
    res.json({ ok: true });
  }));

  // ─── Automatischer Abruf (zweimal täglich, ohne Freigabe-Abfrage) ───────────
  setInterval(async () => {
    for (const [k, S] of sessions) if (S.expires < Date.now()) sessions.delete(k);
    try {
      const db = getDb();
      const c = conn(db);
      if (!c || !c.auto_sync || !c.last_ok_at || running) return;
      if (c.last_sync_at && Date.now() - new Date(c.last_sync_at.replace(' ', 'T') + 'Z').getTime() < AUTO_EVERY) return;
      running = true;
      try {
        const r = await startSync(db);
        if (r.status === 'tan') {
          sessions.delete(r.ref);
          db.prepare("UPDATE bank_connection SET last_sync_at = CURRENT_TIMESTAMP, last_status = 'tan', last_error = 'Die Bank verlangt eine Freigabe – bitte „Jetzt abrufen“ öffnen und in der Postbank-App bestätigen.' WHERE id = 1").run();
        } else if (r.booked) logger.info(`[Bank] ${r.booked} Zahlung(en) automatisch verbucht`);
      } finally { running = false; }
    } catch (e) {
      running = false;
      try { getDb().prepare("UPDATE bank_connection SET last_sync_at = CURRENT_TIMESTAMP, last_status = 'error', last_error = ? WHERE id = 1").run(String(e.message).slice(0, 400)); } catch (x) {}
      logger.warn('[Bank] Automatischer Abruf fehlgeschlagen: ' + e.message);
    }
  }, 15 * 60 * 1000).unref();
}

module.exports = { register, matchTx, numberHits, norm, _setLib: (l) => { libOverride = l; } };
