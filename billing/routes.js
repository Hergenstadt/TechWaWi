// ═══════════════════════════════════════════════════════════════════════════════
// Rechnungsmodul – HTTP-Schnittstelle (/api/billing/*)
// Wird in server.js mit register(app, ctx) eingebunden.
// ═══════════════════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');
const multer = require('multer');
const AdmZip = require('adm-zip');
const core = require('./core');
const pdf = require('./pdf');
const er = require('./erechnung');
const { parseEuroToCents, centsToDecimal } = require('./money');
const { initBillingSchema } = require('./schema');

function register(app, ctx) {
  const { getDb, logger, dataDir } = ctx;
  const billingDir = path.join(dataDir, 'billing');
  const docsDir = path.join(dataDir, 'documents');
  fs.mkdirSync(billingDir, { recursive: true });
  fs.mkdirSync(docsDir, { recursive: true });

  initBillingSchema(getDb());
  require('../holds').init(getDb());
  core.ensureDefaultProfile(getDb());

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024 } });

  // ─── Hilfen ─────────────────────────────────────────────────────────────
  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof core.BillingError || err.status) {
        return res.status(err.status || 400).json({ error: err.message, details: err.details && { errors: err.details.errors, warnings: err.details.warnings } });
      }
      logger.error(`[Rechnungen] ${req.method} ${req.originalUrl}`, err);
      res.status(500).json({ error: 'Interner Fehler: ' + err.message });
    }
  };

  // Zugriff auf Vermietung: die Stufen pro Tab prüft die zentrale Rechteprüfung (perms.js, seit 3.4)
  function canInvoice(req) {
    return !!(req.user && req.perms && ['documents', 'customers', 'prices', 'billing-stats'].some(t => req.perms[t] >= 1));
  }

  app.use('/api/billing', (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet. Bitte melde dich an.' });
    next();
  });

  app.get('/api/billing/me', (req, res) => {
    res.json({ can_invoice: canInvoice(req), pdf_available: pdf.pdfAvailable() });
  });

  const centsOrNull = (v) => (v === null || v === undefined || v === '' ? null : (Number.isInteger(v) ? v : parseEuroToCents(v)));

  // ─── PDF ────────────────────────────────────────────────────────────────
  async function ensureArchivedPdf(db, docId) {
    const doc = core.loadDocument(db, docId);
    if (!doc) throw new core.BillingError('Beleg nicht gefunden', 404);
    if (doc.status === 'draft') throw new core.BillingError('Entwürfe werden nicht archiviert.');
    if (doc.pdf_path) {
      const full = path.join(dataDir, doc.pdf_path);
      if (fs.existsSync(full)) return { doc, file: full };
      logger.warn(`[Rechnungen] Archiv-PDF fehlt, wird aus den festgeschriebenen Daten neu erzeugt: ${doc.number}`);
    }
    // Rechnungen und Stornos werden – wenn möglich – als ZUGFeRD-PDF (PDF/A-3 + factur-x.xml) archiviert
    let einvoice = null;
    if ((doc.type === 'invoice' || doc.type === 'cancellation') && ((doc.company || {}).einvoice || 'zugferd') !== 'off' && pdf.fontsAvailable()) {
      const check = er.checkEInvoice(doc, 'zugferd');
      if (!check.errors.length) einvoice = { xml: er.buildCii(doc, 'zugferd'), xmp: er.facturxXmp() };
      else logger.warn(`[Rechnungen] ${doc.number} ohne E-Rechnung archiviert: ${check.errors.join(', ')}`);
    }
    const buf = await pdf.renderDocumentPdf(doc, { dataDir, smallBusinessNotice: core.SMALL_BUSINESS_NOTICE, einvoice });
    const out = pdf.archivePdf(dataDir, doc, buf);
    db.prepare('UPDATE documents SET pdf_path = ?, pdf_sha256 = COALESCE(pdf_sha256, ?), einvoice = COALESCE(einvoice, ?) WHERE id = ?').run(out.relPath, out.sha256, einvoice ? 'zugferd' : null, docId);
    try { if (doc.project_id) app.saveProjectFile(doc.project_id, { folder: 'Rechnungen und Angebote', base: String(doc.number || doc.title || 'Beleg').replace(/[\\/]/g, '-'), buf, key: 'billing:' + doc.id }); } catch (e) { logger.warn('[Rechnungen] PDF nicht im Projekt abgelegt: ' + e.message); }
    return { doc, file: path.join(dataDir, out.relPath) };
  }

  app.archivedBillingPdf = id => ensureArchivedPdf(getDb(), id); // für das Angebot online (seit 3.411.20)

  function pdfFilename(doc, suffix = '') {
    // Nummerierte Belege heißen immer gleich (Nummer = Identität); Entwürfe bekommen die Beleg-ID, damit keine zwei "Entwurf" kollidieren
    const nm = doc.number ? doc.number : 'Entwurf ' + String(doc.id || '').slice(0, 8);
    return app.exportName({ stable: true, art: `${doc.label} ${nm}${suffix}`, after: doc.customer_name, ext: 'pdf' }).name;
  }

  function sendPdf(res, buffer, filename, inline) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(buffer);
  }

  // ─── EINSTELLUNGEN & FIRMENPROFILE ──────────────────────────────────────
  function profileOut(db, p) {
    const out = { ...p, iban_formatted: p.iban ? core.formatIban(p.iban) : '', warnings: core.profileWarnings(p) };
    out.sequences = ['invoice', 'offer', 'order'].map(s => core.sequenceInfo(db, p, s));
    out.document_count = db.prepare('SELECT COUNT(*) c FROM documents WHERE profile_id = ?').get(p.id).c;
    out.logo_url = p.logo_path ? `/api/billing/logo/${encodeURIComponent(path.basename(p.logo_path))}` : null;
    return out;
  }

  app.get('/api/billing/settings', wrap((req, res) => {
    const db = getDb();
    core.ensureDefaultProfile(db);
    const profiles = db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at').all().map(p => profileOut(db, p));
    res.json({ settings: core.allSettings(db), customer_sequence: core.customerSequenceInfo(db), profiles, pdf_available: pdf.pdfAvailable(), today: core.todayStr() });
  }));

  app.put('/api/billing/settings', wrap((req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (b.pricing) {
      const factors = {};
      Object.entries(b.pricing.factors || {}).forEach(([d, f]) => {
        const day = parseInt(d, 10), val = Number(String(f).replace(',', '.'));
        if (day >= 1 && day <= 60 && val > 0 && val <= 100) factors[day] = Math.round(val * 1000) / 1000;
      });
      if (!factors[1]) throw new core.BillingError('Die Staffel braucht mindestens einen Wert für 1 Tag.');
      const extra = Number(String(b.pricing.extraPerDay).replace(',', '.'));
      core.setSetting(db, 'pricing', { factors, extraPerDay: extra >= 0 && extra <= 10 ? extra : 0.5, weekendEnabled: b.pricing.weekendEnabled !== false });
    }
    if (b.base_interest_rate !== undefined) {
      const r = Number(String(b.base_interest_rate).replace(',', '.'));
      if (!Number.isFinite(r) || r < -5 || r > 20) throw new core.BillingError('Ungültiger Basiszinssatz.');
      core.setSetting(db, 'base_interest_rate', r);
      if (b.base_interest_valid_from) core.setSetting(db, 'base_interest_valid_from', String(b.base_interest_valid_from).slice(0, 10));
    }
    ['reminder_days', 'offer_valid_days'].forEach(k => {
      if (b[k] !== undefined) {
        const n = parseInt(b[k], 10);
        if (!(n >= 1 && n <= 365)) throw new core.BillingError('Ungültige Anzahl Tage.');
        core.setSetting(db, k, n);
      }
    });
    if (b.auto_reserve_on_order !== undefined) core.setSetting(db, 'auto_reserve_on_order', !!b.auto_reserve_on_order);
    core.audit(db, req.user, 'Einstellungen geändert', 'settings', null, Object.keys(b));
    res.json({ success: true, settings: core.allSettings(db) });
  }));

  function cleanProfileInput(b, existing) {
    const out = {};
    core.PROFILE_FIELDS.forEach(k => { if (b[k] !== undefined) out[k] = typeof b[k] === 'string' ? b[k].trim() : b[k]; });
    if (out.tax_mode !== undefined && !['kleinunternehmer', 'regel'].includes(out.tax_mode)) throw new core.BillingError('Unbekannte Besteuerungsart.');
    if (out.default_tax_rate !== undefined) {
      out.default_tax_rate = Number(String(out.default_tax_rate).replace(',', '.'));
      if (![0, 7, 19].includes(out.default_tax_rate)) throw new core.BillingError('Standard-Steuersatz muss 0, 7 oder 19 % sein.');
    }
    if (out.payment_terms_days !== undefined) {
      out.payment_terms_days = parseInt(out.payment_terms_days, 10);
      if (!(out.payment_terms_days >= 0 && out.payment_terms_days <= 365)) throw new core.BillingError('Ungültiges Zahlungsziel.');
    }
    if (out.iban !== undefined) {
      out.iban = core.normalizeIban(out.iban) || null;
      if (out.iban && !core.isValidIban(out.iban)) throw new core.BillingError('Die IBAN ist ungültig – bitte prüfen.');
    }
    if (out.bic !== undefined) out.bic = String(out.bic || '').replace(/\s+/g, '').toUpperCase() || null;
    if (out.vat_id !== undefined) {
      out.vat_id = String(out.vat_id || '').replace(/\s+/g, '').toUpperCase() || null;
      if (out.vat_id && !core.isValidVatId(out.vat_id)) throw new core.BillingError('Die USt-IdNr. hat ein ungültiges Format (z. B. DE123456789).');
    }
    ['pattern_invoice', 'pattern_offer', 'pattern_order'].forEach(k => {
      if (out[k] !== undefined) {
        const err = core.validatePattern(out[k]);
        if (err) throw new core.BillingError(err);
      }
    });
    if (out.b2c_default_notice !== undefined) out.b2c_default_notice = out.b2c_default_notice ? 1 : 0;
    if (out.einvoice !== undefined && !['zugferd', 'off'].includes(out.einvoice)) out.einvoice = 'zugferd';
    if (out.logo_pos !== undefined && !['left', 'right'].includes(out.logo_pos)) out.logo_pos = 'right';
    if (out.title_number !== undefined && !['inline', 'small'].includes(out.title_number)) out.title_number = 'inline';
    ['show_salutation', 'show_qr'].forEach(k => { if (out[k] !== undefined) out[k] = Number(out[k]) ? 1 : 0; });
    [['logo_width_mm', 20, 100, 60], ['qr_size_mm', 15, 50, 26]].forEach(([k, lo, hi, def]) => { if (out[k] !== undefined) { const n = parseInt(out[k], 10); out[k] = Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; } });
    if (out.accent_color !== undefined && !/^#[0-9a-f]{6}$/i.test(out.accent_color)) out.accent_color = '#1d1d1f';
    if (out.label !== undefined && !out.label) throw new core.BillingError('Bitte einen Namen für das Profil angeben.');
    return out;
  }

  app.post('/api/billing/profiles', wrap((req, res) => {
    const db = getDb();
    const base = core.getProfile(db);
    const id = core.uuid();
    const data = cleanProfileInput({ ...req.body, label: (req.body && req.body.label) || 'Neues Profil' });
    db.prepare(`INSERT INTO company_profiles (id, label, is_default, text_offer_intro, text_offer_outro, text_order_intro, text_order_outro, text_invoice_intro, text_invoice_outro)
      VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?)`).run(id, data.label, base.text_offer_intro, base.text_offer_outro, base.text_order_intro, base.text_order_outro, base.text_invoice_intro, base.text_invoice_outro);
    const keys = Object.keys(data).filter(k => k !== 'label');
    if (keys.length) db.prepare(`UPDATE company_profiles SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map(k => data[k]), id);
    core.audit(db, req.user, 'Firmenprofil angelegt', 'profile', id);
    res.json(profileOut(db, db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(id)));
  }));

  app.put('/api/billing/profiles/:id', wrap((req, res) => {
    const db = getDb();
    const p = db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(req.params.id);
    if (!p) throw new core.BillingError('Profil nicht gefunden', 404);
    const data = cleanProfileInput(req.body || {}, p);
    // Nummernformat nur ändern, solange noch nichts festgeschrieben ist (sonst bricht die fortlaufende Reihe)
    ['invoice', 'offer', 'order'].forEach(series => {
      const k = `pattern_${series}`;
      if (data[k] !== undefined && data[k] !== p[k]) {
        const types = series === 'invoice' ? ['invoice', 'cancellation'] : [series];
        const used = db.prepare(`SELECT COUNT(*) c FROM documents WHERE profile_id = ? AND number IS NOT NULL AND type IN (${types.map(() => '?').join(',')})`).get(p.id, ...types).c;
        if (used && !(req.body || {}).force) throw new core.BillingError('Das Nummernformat: Es gibt bereits Belege mit dem bisherigen Format.', 409);
      }
    });
    const keys = Object.keys(data);
    if (keys.length) db.prepare(`UPDATE company_profiles SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...keys.map(k => data[k]), p.id);
    core.audit(db, req.user, 'Firmenprofil geändert', 'profile', p.id, keys);
    res.json(profileOut(db, db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(p.id)));
  }));

  app.post('/api/billing/profiles/:id/default', wrap((req, res) => {
    const db = getDb();
    if (!db.prepare('SELECT 1 FROM company_profiles WHERE id = ?').get(req.params.id)) throw new core.BillingError('Profil nicht gefunden', 404);
    db.transaction(() => {
      db.prepare('UPDATE company_profiles SET is_default = 0').run();
      db.prepare('UPDATE company_profiles SET is_default = 1 WHERE id = ?').run(req.params.id);
    })();
    res.json({ success: true });
  }));

  const TYPE_NAMES = { offer: 'Angebot', order: 'Auftragsbestätigung', invoice: 'Rechnung', cancellation: 'Storno' };
  function trashPut(db, user, kind, id, title, subtitle, data) {
    db.prepare('INSERT OR REPLACE INTO billing_trash (id, kind, title, subtitle, data_json, deleted_by) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, kind, title, subtitle, JSON.stringify(data), user && user.username || null);
  }

  app.delete('/api/billing/profiles/:id', wrap((req, res) => {
    const db = getDb();
    const p = db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(req.params.id);
    if (!p) throw new core.BillingError('Profil nicht gefunden', 404);
    if (db.prepare('SELECT COUNT(*) c FROM documents WHERE profile_id = ?').get(p.id).c) throw new core.BillingError('Zu diesem Profil gibt es Belege – es kann nicht gelöscht werden.', 409);
    if (db.prepare('SELECT COUNT(*) c FROM company_profiles').get().c <= 1) throw new core.BillingError('Das letzte Profil kann nicht gelöscht werden.', 409);
    db.prepare('DELETE FROM company_profiles WHERE id = ?').run(p.id);
    if (p.is_default) db.prepare('UPDATE company_profiles SET is_default = 1 WHERE id = (SELECT id FROM company_profiles ORDER BY created_at LIMIT 1)').run();
    res.json({ success: true });
  }));

  app.post('/api/billing/profiles/:id/logo', (req, res, next) => upload.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Das Logo darf höchstens 3 MB groß sein.' : err.message });
    next();
  }), wrap((req, res) => {
    const db = getDb();
    const p = db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(req.params.id);
    if (!p) throw new core.BillingError('Profil nicht gefunden', 404);
    if (!req.file) throw new core.BillingError('Keine Datei hochgeladen.');
    const b = req.file.buffer;
    const isPng = b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isJpg = b[0] === 0xff && b[1] === 0xd8;
    if (!isPng && !isJpg) throw new core.BillingError('Bitte das Logo als PNG oder JPG hochladen (SVG kann im PDF nicht verwendet werden).');
    const name = `logo-${p.id.slice(0, 8)}-${Date.now()}.${isPng ? 'png' : 'jpg'}`;
    fs.writeFileSync(path.join(billingDir, name), b);
    db.prepare('UPDATE company_profiles SET logo_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, p.id);
    // Altes Logo nur löschen, wenn kein festgeschriebener Beleg es verwendet
    if (p.logo_path && !db.prepare('SELECT 1 FROM documents WHERE company_snapshot_json LIKE ? LIMIT 1').get(`%${p.logo_path}%`)) {
      try { fs.unlinkSync(path.join(billingDir, path.basename(p.logo_path))); } catch (e) {}
    }
    core.audit(db, req.user, 'Logo hochgeladen', 'profile', p.id);
    res.json(profileOut(db, db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(p.id)));
  }));

  app.delete('/api/billing/profiles/:id/logo', wrap((req, res) => {
    const db = getDb();
    db.prepare('UPDATE company_profiles SET logo_path = NULL WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  }));

  app.get('/api/billing/logo/:file', (req, res) => {
    const f = path.join(billingDir, path.basename(req.params.file));
    if (!/^logo-[\w-]+\.(png|jpg)$/.test(path.basename(f)) || !fs.existsSync(f)) return res.status(404).end();
    res.setHeader('Content-Type', f.endsWith('.png') ? 'image/png' : 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.end(fs.readFileSync(f));
  });

  app.post('/api/billing/profiles/:id/sequences/:series', wrap((req, res) => {
    const db = getDb();
    const p = db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(req.params.id);
    if (!p) throw new core.BillingError('Profil nicht gefunden', 404);
    if (!['invoice', 'offer', 'order'].includes(req.params.series)) throw new core.BillingError('Unbekannter Nummernkreis.');
    const force = !!(req.body || {}).force;
    core.setStartNumber(db, p, req.params.series, (req.body || {}).next, force);
    core.audit(db, req.user, force ? 'Startnummer trotz vergebener Nummern gesetzt' : 'Startnummer gesetzt', 'profile', p.id, { series: req.params.series, next: (req.body || {}).next });
    res.json(profileOut(db, p));
  }));

  app.post('/api/billing/customer-sequence', wrap((req, res) => {
    const db = getDb(); const b = req.body || {};
    core.setCustomerSequence(db, b.pattern, b.next);
    core.audit(db, req.user, 'Kundennummern-Kreis geändert', 'settings', 'customer_pattern', { pattern: b.pattern, next: b.next });
    res.json(core.customerSequenceInfo(db));
  }));

  // ─── KUNDEN ─────────────────────────────────────────────────────────────
  function cleanNumber(v, db, selfId) {
    const n = String(v === undefined || v === null ? '' : v).trim();
    if (!n) return null;
    if (n.length > 30) throw new core.BillingError('Die Kundennummer ist zu lang (max. 30 Zeichen).');
    const dup = db.prepare('SELECT id FROM customers WHERE number = ?').get(n);
    if (dup && dup.id !== selfId) throw new core.BillingError(`Die Kundennummer ${n} ist schon vergeben.`, 409);
    return n;
  }
  function cleanCustomer(b) {
    const out = {};
    core.CUSTOMER_FIELDS.forEach(k => { if (b[k] !== undefined) out[k] = typeof b[k] === 'string' ? b[k].trim() : b[k]; });
    if (out.kind !== undefined && !['firma', 'privat'].includes(out.kind)) out.kind = 'firma';
    if (out.vat_id !== undefined) {
      out.vat_id = String(out.vat_id || '').replace(/\s+/g, '').toUpperCase() || null;
      if (out.vat_id && !core.isValidVatId(out.vat_id)) throw new core.BillingError('Die USt-IdNr. hat ein ungültiges Format (z. B. DE123456789).');
    }
    if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) throw new core.BillingError('Die E-Mail-Adresse sieht ungültig aus.');
    if (out.payment_terms_days !== undefined) out.payment_terms_days = out.payment_terms_days === '' || out.payment_terms_days === null ? null : parseInt(out.payment_terms_days, 10);
    if (out.discount_pct !== undefined) out.discount_pct = Math.min(100, Math.max(0, Number(String(out.discount_pct || 0).replace(',', '.')) || 0));
    return out;
  }

  function customerStats(db, id) {
    const r = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type IN ('invoice','cancellation') AND status != 'draft' THEN net_cents END), 0) AS revenue_net,
        COUNT(CASE WHEN status != 'draft' THEN 1 END) AS document_count,
        MAX(doc_date) AS last_date
      FROM documents WHERE customer_id = ?`).get(id);
    const open = db.prepare(`
      SELECT COALESCE(SUM(d.gross_cents - COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.document_id = d.id), 0)), 0) AS c
      FROM documents d WHERE d.customer_id = ? AND d.type = 'invoice' AND d.status = 'final' AND d.cancelled_by_document_id IS NULL`).get(id).c;
    return { ...r, open_cents: Math.max(0, open) };
  }

  app.get('/api/billing/customers', wrap((req, res) => {
    const db = getDb();
    const { search, archived } = req.query;
    let sql = 'SELECT * FROM customers WHERE 1=1';
    const params = [];
    if (archived !== '1') sql += ' AND archived_at IS NULL';
    if (search) {
      sql += ' AND (company LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR number LIKE ? OR email LIKE ? OR city LIKE ?)';
      params.push(...Array(6).fill(`%${search}%`));
    }
    sql += ' ORDER BY COALESCE(NULLIF(company, \'\'), last_name, first_name) COLLATE NOCASE';
    const rows = db.prepare(sql).all(...params).map(c => ({ ...c, display_name: core.customerDisplayName(c), ...customerStats(db, c.id) }));
    res.json(rows);
  }));

  app.get('/api/billing/customers/:id', wrap((req, res) => {
    const db = getDb();
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    if (!c) throw new core.BillingError('Kunde nicht gefunden', 404);
    const docs = db.prepare('SELECT id FROM documents WHERE customer_id = ? ORDER BY COALESCE(doc_date, created_at) DESC').all(c.id)
      .map(d => listRow(db, d.id));
    res.json({ ...c, display_name: core.customerDisplayName(c), address_lines: core.customerAddressLines(c), stats: customerStats(db, c.id), documents: docs });
  }));

  function createCustomer(db, user, data) {
    if (!data.company && !data.last_name && !data.first_name) throw new core.BillingError('Bitte einen Firmen- oder Personennamen angeben.');
    const id = core.uuid();
    const run = db.transaction(() => {
      const number = data.number || core.nextCustomerNumber(db);
      db.prepare('INSERT INTO customers (id, number, kind) VALUES (?, ?, ?)').run(id, number, data.kind || 'firma');
      const keys = Object.keys(data).filter(k => k !== 'kind' && k !== 'number');
      if (keys.length) db.prepare(`UPDATE customers SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map(k => data[k]), id);
      core.audit(db, user, 'Kunde angelegt', 'customer', id, { number });
    });
    run();
    return id;
  }

  app.post('/api/billing/customers', wrap((req, res) => {
    const db = getDb();
    const cd = cleanCustomer(req.body || {});
    cd.number = cleanNumber((req.body || {}).number, db, null);
    const id = createCustomer(db, req.user, cd);
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
    res.json({ ...c, display_name: core.customerDisplayName(c) });
  }));

  app.put('/api/billing/customers/:id', wrap((req, res) => {
    const db = getDb();
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    if (!c) throw new core.BillingError('Kunde nicht gefunden', 404);
    const data = cleanCustomer(req.body || {});
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'number')) { const nn = cleanNumber(req.body.number, db, c.id); if (nn) data.number = nn; }
    const merged = { ...c, ...data };
    if (!merged.company && !merged.last_name && !merged.first_name) throw new core.BillingError('Bitte einen Firmen- oder Personennamen angeben.');
    const keys = Object.keys(data);
    if (keys.length) db.prepare(`UPDATE customers SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...keys.map(k => data[k]), c.id);
    core.audit(db, req.user, 'Kunde geändert', 'customer', c.id, keys);
    const out = db.prepare('SELECT * FROM customers WHERE id = ?').get(c.id);
    res.json({ ...out, display_name: core.customerDisplayName(out) });
  }));

  app.post('/api/billing/customers/:id/archive', wrap((req, res) => {
    const db = getDb();
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    if (!c) throw new core.BillingError('Kunde nicht gefunden', 404);
    const archive = (req.body || {}).archived !== false;
    db.prepare('UPDATE customers SET archived_at = ? WHERE id = ?').run(archive ? new Date().toISOString() : null, c.id);
    core.audit(db, req.user, archive ? 'Kunde archiviert' : 'Kunde reaktiviert', 'customer', c.id);
    res.json({ success: true });
  }));

  app.delete('/api/billing/customers/:id', wrap((req, res) => {
    const db = getDb();
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    if (!c) throw new core.BillingError('Kunde nicht gefunden', 404);
    if (db.prepare('SELECT COUNT(*) c FROM documents WHERE customer_id = ?').get(c.id).c) {
      throw new core.BillingError('Zu diesem Kunden gibt es Belege. Er kann nur archiviert, nicht gelöscht werden.', 409);
    }
    trashPut(db, req.user, 'customer', c.id, core.customerDisplayName(c), `Kunde ${c.number || ''}`.trim(), { customer: c });
    db.prepare('DELETE FROM customers WHERE id = ?').run(c.id);
    core.audit(db, req.user, 'Kunde in den Papierkorb gelegt', 'customer', c.id, { number: c.number });
    res.json({ success: true });
  }));

  // ── Papierkorb (Vermietung) ──
  app.get('/api/billing/trash', wrap((req, res) => {
    const rows = getDb().prepare(`SELECT id, kind, title, subtitle, deleted_at,
      CAST(ROUND(30 - (julianday('now') - julianday(deleted_at))) AS INTEGER) AS days_left
      FROM billing_trash ORDER BY deleted_at DESC`).all();
    res.json(rows);
  }));

  app.post('/api/billing/trash/:id/restore', wrap((req, res) => {
    const db = getDb();
    const t = db.prepare('SELECT * FROM billing_trash WHERE id = ?').get(req.params.id);
    if (!t) throw new core.BillingError('Eintrag nicht gefunden', 404);
    const data = JSON.parse(t.data_json);
    const ins = (table, row) => {
      const keys = Object.keys(row);
      db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map(k => row[k]));
    };
    db.transaction(() => {
      if (t.kind === 'document') {
        const d = data.doc;
        if (d.customer_id && !db.prepare('SELECT 1 FROM customers WHERE id = ?').get(d.customer_id)) d.customer_id = null;
        if (d.project_id && !db.prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL').get(d.project_id)) d.project_id = null;
        if (d.source_document_id && !db.prepare('SELECT 1 FROM documents WHERE id = ?').get(d.source_document_id)) d.source_document_id = null;
        ins('documents', d);
        (data.lines || []).forEach(l => ins('document_lines', l));
      } else if (t.kind === 'customer') {
        const c = data.customer;
        if (c.number && db.prepare('SELECT 1 FROM customers WHERE number = ?').get(c.number)) c.number = null;
        ins('customers', c);
      }
      db.prepare('DELETE FROM billing_trash WHERE id = ?').run(t.id);
    })();
    core.audit(db, req.user, 'Aus Papierkorb wiederhergestellt', t.kind, t.id, { title: t.title });
    res.json({ success: true, message: `„${t.title}“ wurde wiederhergestellt.` });
  }));

  app.delete('/api/billing/trash/:id', wrap((req, res) => {
    if (req.user.role !== 'admin') throw new core.BillingError('Endgültig löschen dürfen nur Admins.', 403);
    getDb().prepare('DELETE FROM billing_trash WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  }));

  // CSV-Import (Semikolon oder Komma, erste Zeile = Überschriften)
  app.post('/api/billing/customers/import', (req, res, next) => upload.single('file')(req, res, err => err ? res.status(400).json({ error: err.message }) : next()), wrap((req, res) => {
    const db = getDb();
    if (!req.file) throw new core.BillingError('Keine Datei hochgeladen.');
    let text = req.file.buffer.toString('utf8').replace(/^﻿/, '');
    if (/�/.test(text)) text = req.file.buffer.toString('latin1');
    const rows = parseCsv(text);
    if (rows.length < 2) throw new core.BillingError('Die Datei enthält keine Datenzeilen.');
    const header = rows[0].map(h => h.toLowerCase().trim());
    const map = {
      company: ['firma', 'firmenname', 'company', 'unternehmen'], first_name: ['vorname', 'first_name', 'firstname'],
      last_name: ['nachname', 'name', 'last_name', 'lastname'], contact_person: ['ansprechpartner', 'kontakt'],
      street: ['straße', 'strasse', 'street', 'adresse', 'anschrift'], zip: ['plz', 'postleitzahl', 'zip'], city: ['ort', 'stadt', 'city'],
      country: ['land', 'country'], email: ['e-mail', 'email', 'mail'], phone: ['telefon', 'tel', 'phone', 'mobil'],
      vat_id: ['ust-idnr', 'ust-id', 'ustid', 'vat_id', 'umsatzsteuer-id'], notes: ['notiz', 'notizen', 'bemerkung', 'notes']
    };
    const idx = {};
    Object.entries(map).forEach(([field, names]) => { const i = header.findIndex(h => names.includes(h)); if (i >= 0) idx[field] = i; });
    if (idx.company === undefined && idx.last_name === undefined) throw new core.BillingError('Spalte „Firma“ oder „Nachname“ nicht gefunden.');
    let created = 0, skipped = 0;
    const errors = [];
    rows.slice(1).forEach((r, n) => {
      if (!r.some(v => v && v.trim())) return;
      const data = {};
      Object.entries(idx).forEach(([f, i]) => { if (r[i] !== undefined && String(r[i]).trim()) data[f] = String(r[i]).trim(); });
      data.kind = data.company ? 'firma' : 'privat';
      try {
        const dup = data.company
          ? db.prepare('SELECT 1 FROM customers WHERE LOWER(company) = LOWER(?) AND COALESCE(zip, \'\') = ?').get(data.company, data.zip || '')
          : db.prepare('SELECT 1 FROM customers WHERE LOWER(last_name) = LOWER(?) AND LOWER(COALESCE(first_name, \'\')) = LOWER(?) AND COALESCE(zip, \'\') = ?').get(data.last_name || '', data.first_name || '', data.zip || '');
        if (dup) { skipped++; return; }
        createCustomer(db, req.user, cleanCustomer(data));
        created++;
      } catch (e) { errors.push(`Zeile ${n + 2}: ${e.message}`); }
    });
    res.json({ success: true, created, skipped, errors: errors.slice(0, 20) });
  }));

  // ─── PREISE ─────────────────────────────────────────────────────────────
  app.get('/api/billing/prices', wrap((req, res) => {
    const db = getDb();
    const allItems = db.prepare(`
      SELECT i.id, i.product_id, i.name, i.manufacturer, i.model, i.image_path, i.price_day_cents, i.price_weekend_cents, i.price_week_cents,
        i.replacement_cents, i.deposit_cents, COALESCE(i.rentable, 1) AS rentable, i.condition, COALESCE(i.is_external, 0) AS is_external, i.is_fixed_installed,
        (CASE WHEN cat.parent_id IS NULL THEN cat.name ELSE (SELECT pc.name FROM categories pc WHERE pc.id = cat.parent_id) || ' › ' || cat.name END) AS category_name, cat.icon AS category_icon, i.case_id
      FROM items i LEFT JOIN categories cat ON cat.id = i.category_id
      WHERE i.deleted_at IS NULL ORDER BY cat.name COLLATE NOCASE, i.name COLLATE NOCASE, i.created_at`).all();
    // Seit 3.32: Exemplare eines Produkts teilen sich die Preise – eine Zeile je Produkt mit Anzahl
    const seenProd = new Map();
    const items = [];
    // Vermietbarkeit gilt je Exemplar (Haken am Exemplar, „defekt“ pausiert automatisch). Die Produktzeile fasst zusammen:
    // rentable = Haken bei mindestens einem Exemplar, rentable_mixed = nicht bei allen gleich, rentable_eff = mindestens ein Exemplar tatsächlich vermietbar
    const eff = r => r.rentable !== 0 && !r.is_fixed_installed && !r.is_external && r.condition !== 'defekt';
    allItems.forEach(r => {
      r._flag = r.rentable !== 0 ? 1 : 0; r._eff = eff(r) ? 1 : 0;
      if (!r.product_id) { r.unit_count = 1; r.rentable_eff = r._eff; items.push(r); return; }
      const f = seenProd.get(r.product_id);
      if (f) { f.unit_count++; f._flags += r._flag; f.rentable_eff = f.rentable_eff || r._eff; return; }
      r.unit_count = 1; r._flags = r._flag; r.rentable_eff = r._eff; seenProd.set(r.product_id, r); items.push(r);
    });
    items.forEach(r => {
      if (r.product_id) { r.rentable_mixed = r._flags > 0 && r._flags < r.unit_count; r.rentable = r._flags > 0 ? 1 : 0; }
      delete r._flag; delete r._eff; delete r._flags;
    });
    const cases = db.prepare(`
      SELECT c.id, c.name, c.icon, c.color, c.price_day_cents, c.price_weekend_cents, c.price_week_cents,
        (SELECT COALESCE(SUM(price_day_cents), 0) FROM items WHERE case_id = c.id AND deleted_at IS NULL) AS content_day_cents,
        (SELECT COUNT(*) FROM items WHERE case_id = c.id AND deleted_at IS NULL) AS item_count
      FROM cases c ORDER BY c.name COLLATE NOCASE`).all();
    res.json({ items, cases, pricing: core.getSetting(db, 'pricing') });
  }));

  app.put('/api/billing/prices', wrap((req, res) => {
    const db = getDb();
    const updates = Array.isArray((req.body || {}).updates) ? req.body.updates : [];
    const itemFields = ['price_day_cents', 'price_weekend_cents', 'price_week_cents', 'replacement_cents', 'deposit_cents'];
    const caseFields = ['price_day_cents', 'price_weekend_cents', 'price_week_cents'];
    let n = 0;
    db.transaction(() => {
      updates.forEach(u => {
        const table = u.kind === 'case' ? 'cases' : 'items';
        const fields = u.kind === 'case' ? caseFields : itemFields;
        const sets = [], vals = [];
        fields.forEach(f => {
          if (u[f] === undefined) return;
          const v = centsOrNull(u[f]);
          if (v !== null && (v < 0 || v > 1e9)) throw new core.BillingError('Ungültiger Preis.');
          sets.push(`${f} = ?`); vals.push(v);
        });
        if (u.kind !== 'case' && u.rentable !== undefined) { sets.push('rentable = ?'); vals.push(u.rentable ? 1 : 0); }
        if (!sets.length) return;
        const r = db.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`).run(...vals, u.id);
        n += r.changes;
        // Alle Exemplare desselben Produkts bekommen dieselben Preise
        if (table === 'items' && r.changes) db.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id != ? AND product_id IS NOT NULL AND product_id = (SELECT product_id FROM items WHERE id = ?)`).run(...vals, u.id, u.id);
      });
    })();
    if (n) core.audit(db, req.user, 'Preise geändert', 'prices', null, { count: n });
    res.json({ success: true, updated: n });
  }));

  // Preise + Mietkennzahlen eines einzelnen Artikels/Cases (Karte „Vermietung“ auf der Detailseite)
  app.get('/api/billing/prices/:kind/:id', wrap((req, res) => {
    const db = getDb();
    const isCase = req.params.kind === 'case';
    const row = isCase
      ? db.prepare(`SELECT id, name, price_day_cents, price_weekend_cents, price_week_cents,
          (SELECT COALESCE(SUM(price_day_cents), 0) FROM items WHERE case_id = cases.id AND deleted_at IS NULL) AS content_day_cents FROM cases WHERE id = ?`).get(req.params.id)
      : db.prepare(`SELECT id, product_id, name, price_day_cents, price_weekend_cents, price_week_cents, replacement_cents, deposit_cents,
          COALESCE(rentable, 1) AS rentable, condition, is_fixed_installed FROM items WHERE id = ?`).get(req.params.id);
    if (!row) throw new core.BillingError('Nicht gefunden', 404);
    // Kennzahlen gelten für das ganze Produkt (alle Exemplare)
    const unitIds = !isCase && row.product_id ? db.prepare('SELECT id FROM items WHERE product_id = ?').all(row.product_id).map(x => x.id) : [row.id];
    const st = db.prepare(`SELECT COUNT(DISTINCT CASE WHEN d.type = 'invoice' AND d.cancelled_by_document_id IS NULL THEN d.id END) AS rentals, COALESCE(SUM(l.total_cents * (1 - COALESCE(d.discount_pct, 0) / 100.0)), 0) AS net,
        MAX(d.doc_date) AS last_date
      FROM document_lines l JOIN documents d ON d.id = l.document_id
      WHERE l.ref_id IN (${unitIds.map(() => '?').join(',')}) AND l.kind = ? AND d.type IN ('invoice','cancellation') AND d.status != 'draft'`).get(...unitIds, isCase ? 'case' : 'item');
    const unit_count = !isCase && row.product_id ? unitIds.length : 1;
    // Wie viele Exemplare sind gerade tatsächlich vermietbar (Haken gesetzt, nicht defekt, nicht fest verbaut)?
    const units_rentable = isCase ? null : db.prepare(`SELECT COUNT(*) c FROM items WHERE id IN (${unitIds.map(() => '?').join(',')}) AND deleted_at IS NULL AND COALESCE(rentable, 1) = 1 AND condition != 'defekt' AND is_fixed_installed = 0 AND COALESCE(is_external, 0) = 0`).get(...unitIds).c;
    res.json({ ...row, unit_count, units_rentable, stats: { rentals: st.rentals, net_cents: Math.round(st.net), last_date: st.last_date },
      amortization: !isCase && row.replacement_cents ? Math.round(st.net) / row.replacement_cents : null });
  }));

  app.get('/api/billing/quote', wrap((req, res) => {
    const db = getDb();
    const { kind, id, from, to, days, profile_id } = req.query;
    const p = core.getProfile(db, profile_id);
    res.json(core.suggestLine(db, kind === 'case' ? 'case' : 'item', id, days ? { days } : { from, to }, p.tax_mode, p.default_tax_rate));
  }));

  // ─── BELEGE ─────────────────────────────────────────────────────────────
  function listRow(db, id) {
    const d = db.prepare(`SELECT d.id, d.type, d.number, d.status, d.title, d.doc_date, d.due_date, d.valid_until, d.service_from, d.service_to,
        d.net_cents, d.tax_cents, d.gross_cents, d.customer_id, d.project_id, d.cancelled_by_document_id, d.cancels_document_id, d.source_document_id,
        d.customer_snapshot_json, d.created_at, d.updated_at,
        c.company, c.first_name, c.last_name, c.kind, c.number AS customer_number,
        (SELECT COALESCE(SUM(amount_cents), 0) FROM payments WHERE document_id = d.id) AS paid_cents
      FROM documents d LEFT JOIN customers c ON c.id = d.customer_id WHERE d.id = ?`).get(id);
    if (!d) return null;
    const snap = d.customer_snapshot_json ? JSON.parse(d.customer_snapshot_json) : d;
    const out = { ...d, customer_name: core.customerDisplayName(snap), label: core.TYPE_LABEL[d.type] };
    delete out.customer_snapshot_json;
    out.state = core.derivedStatus(db, d, d.paid_cents);
    out.open_cents = d.type === 'invoice' && d.status === 'final' && !d.cancelled_by_document_id ? Math.max(0, d.gross_cents - d.paid_cents) : 0;
    return out;
  }

  app.get('/api/billing/documents', wrap((req, res) => {
    const db = getDb();
    const { type, state, customer_id, q, from, to, project_id } = req.query;
    let sql = 'SELECT d.id FROM documents d LEFT JOIN customers c ON c.id = d.customer_id WHERE 1=1';
    const params = [];
    if (type === 'invoice') sql += " AND d.type IN ('invoice','cancellation')";
    else if (type) { sql += ' AND d.type = ?'; params.push(type); }
    if (customer_id) { sql += ' AND d.customer_id = ?'; params.push(customer_id); }
    if (project_id) { sql += ' AND d.project_id = ?'; params.push(project_id); }
    if (from) { sql += ' AND COALESCE(d.doc_date, date(d.created_at)) >= ?'; params.push(from); }
    if (to) { sql += ' AND COALESCE(d.doc_date, date(d.created_at)) <= ?'; params.push(to); }
    if (q) {
      sql += ' AND (d.number LIKE ? OR d.title LIKE ? OR c.company LIKE ? OR c.last_name LIKE ? OR c.first_name LIKE ? OR d.customer_snapshot_json LIKE ?)';
      params.push(...Array(6).fill(`%${q}%`));
    }
    sql += ' ORDER BY CASE WHEN d.status = \'draft\' THEN 0 ELSE 1 END, COALESCE(d.doc_date, date(d.created_at)) DESC, d.number DESC LIMIT 1000';
    let rows = db.prepare(sql).all(...params).map(r => listRow(db, r.id));
    if (state) {
      const want = state.split(',');
      rows = rows.filter(r => want.includes(r.state) || (want.includes('overdue') && r.state === 'partial_overdue') || (want.includes('unpaid') && ['open', 'partial', 'overdue', 'partial_overdue'].includes(r.state)));
    }
    res.json(rows);
  }));

  app.post('/api/billing/documents', wrap((req, res) => {
    const db = getDb();
    const id = core.writeDraft(db, req.user, req.body || {});
    res.json(core.loadDocument(db, id));
  }));

  app.get('/api/billing/documents/:id', wrap((req, res) => {
    const db = getDb();
    const doc = core.loadDocument(db, req.params.id);
    if (!doc) throw new core.BillingError('Beleg nicht gefunden', 404);
    doc.logo_url = doc.company && doc.company.logo_path ? `/api/billing/logo/${encodeURIComponent(path.basename(doc.company.logo_path))}` : null;
    if (doc.project_id) doc.project = db.prepare('SELECT id, name FROM projects WHERE id = ?').get(doc.project_id) || null;
    if (doc.status === 'draft') doc.unpriced = core.unpriced(db, doc);
    res.json(doc);
  }));

  app.put('/api/billing/documents/:id', wrap((req, res) => {
    const db = getDb();
    core.writeDraft(db, req.user, req.body || {}, req.params.id);
    const doc = core.loadDocument(db, req.params.id);
    if (doc.project_id) doc.project = db.prepare('SELECT id, name FROM projects WHERE id = ?').get(doc.project_id) || null;
    doc.unpriced = core.unpriced(db, doc);
    res.json(doc);
  }));

  app.delete('/api/billing/documents/:id', wrap((req, res) => {
    const db = getDb();
    const d = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
    if (!d) throw new core.BillingError('Beleg nicht gefunden', 404);
    if (d.status !== 'draft') throw new core.BillingError('Festgeschriebene Belege können nicht gelöscht werden (Aufbewahrungspflicht). Rechnungen bitte stornieren.', 409);
    trashPut(db, req.user, 'document', d.id,
      `${TYPE_NAMES[d.type] || 'Beleg'}-Entwurf${d.title ? ' · ' + d.title : ''}`,
      (d.customer_id && (db.prepare('SELECT * FROM customers WHERE id = ?').get(d.customer_id) ? core.customerDisplayName(db.prepare('SELECT * FROM customers WHERE id = ?').get(d.customer_id)) : '')) || 'ohne Kunde',
      { doc: d, lines: db.prepare('SELECT * FROM document_lines WHERE document_id = ?').all(d.id) });
    db.prepare('DELETE FROM documents WHERE id = ?').run(d.id);
    core.audit(db, req.user, 'Entwurf in den Papierkorb gelegt', 'document', d.id, { type: d.type, title: d.title });
    res.json({ success: true });
  }));

  app.post('/api/billing/documents/:id/check', wrap((req, res) => {
    const db = getDb();
    core.recalcDocument(db, req.params.id);
    const r = core.checkDocument(db, req.params.id);
    const avail = core.availabilityWarnings(db, r.doc.lines, r.doc.service_from, r.doc.service_to, r.doc.project_id, req.params.id);
    res.json({ ok: r.ok, errors: r.errors, warnings: r.warnings, availability: avail, in_project: core.projectCovers(db, r.doc), gross_cents: r.doc.gross_cents });
  }));

  app.post('/api/billing/documents/:id/finalize', wrap(async (req, res) => {
    const db = getDb();
    if (!pdf.pdfAvailable()) throw new core.BillingError('Die PDF-Komponente fehlt auf dem Server. Bitte zuerst „npm install“ im Programmordner ausführen.', 503);
    const result = core.finalizeDocument(db, req.user, req.params.id);
    let reserved = 0;
    const doc = core.loadDocument(db, req.params.id);
    const wantReserve = (req.body || {}).reserve !== undefined ? !!req.body.reserve : (doc.type === 'order' && core.getSetting(db, 'auto_reserve_on_order'));
    if (wantReserve) reserved = core.reserveForDocument(db, req.user, doc);
    let pdfError = null;
    try { await ensureArchivedPdf(db, req.params.id); } catch (e) {
      pdfError = e.message;
      logger.error('[Rechnungen] PDF konnte nach dem Festschreiben nicht erzeugt werden', e);
    }
    logger.info(`[Rechnungen] ${doc.label} ${result.number} festgeschrieben von ${req.user.name}`);
    res.json({ success: true, number: result.number, warnings: result.warnings, reserved, pdf_error: pdfError, document: core.loadDocument(db, req.params.id) });
  }));

  app.post('/api/billing/documents/:id/derive', wrap((req, res) => {
    const db = getDb();
    const target = (req.body || {}).type, pk = (req.body || {}).pick;
    const src = core.loadDocument(db, req.params.id), packs = src ? core.packsOf(src.lines) : [];
    if (pk && packs.length && !packs.includes(pk.pack)) throw new core.BillingError('Bitte ein Paket wählen.');
    const id = core.deriveDocument(db, req.user, req.params.id, target, { keepSource: true, pick: pk ? { pack: pk.pack || null, opts: Array.isArray(pk.opts) ? pk.opts.map(String) : [] } : null });
    core.audit(db, req.user, `In ${core.TYPE_LABEL[target]} übernommen`, 'document', req.params.id, { new_id: id });
    res.json(core.loadDocument(db, id));
  }));

  app.post('/api/billing/documents/:id/duplicate', wrap((req, res) => {
    const db = getDb();
    const src = db.prepare('SELECT type FROM documents WHERE id = ?').get(req.params.id);
    if (!src) throw new core.BillingError('Beleg nicht gefunden', 404);
    const id = core.deriveDocument(db, req.user, req.params.id, src.type === 'cancellation' ? 'invoice' : src.type, { keepSource: false });
    res.json(core.loadDocument(db, id));
  }));

  app.post('/api/billing/from-project', wrap((req, res) => {
    const db = getDb();
    const { project_id, type, only_extras } = req.body || {};
    const id = core.draftFromProject(db, req.user, project_id, ['offer', 'order', 'invoice'].includes(type) ? type : 'offer', { onlyExtras: !!only_extras });
    res.json(core.loadDocument(db, id));
  }));

  app.post('/api/billing/documents/:id/cancel', wrap(async (req, res) => {
    const db = getDb();
    const r = core.cancelInvoice(db, req.user, req.params.id, (req.body || {}).reason);
    let pdfError = null;
    try { await ensureArchivedPdf(db, r.id); } catch (e) { pdfError = e.message; }
    logger.info(`[Rechnungen] Rechnung storniert durch ${req.user.name}: Storno ${r.number}`);
    res.json({ success: true, ...r, pdf_error: pdfError });
  }));

  app.post('/api/billing/documents/:id/offer-status', wrap((req, res) => {
    const db = getDb();
    const d = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
    if (!d || d.type !== 'offer') throw new core.BillingError('Angebot nicht gefunden', 404);
    if (d.status === 'draft') throw new core.BillingError('Das Angebot ist noch ein Entwurf.');
    const s = (req.body || {}).status;
    if (!['accepted', 'declined', 'final'].includes(s)) throw new core.BillingError('Ungültiger Status.');
    db.prepare('UPDATE documents SET status = ? WHERE id = ?').run(s, d.id);
    if (s === 'declined') { try { require('../followup').lose(db, d.id, (req.body || {}).reason); } catch (e) { logger.error('[Nachfassen] Grund', e); } }
    core.audit(db, req.user, { accepted: 'Als angenommen markiert', declined: 'Als abgelehnt markiert', final: 'Status zurückgesetzt' }[s], 'document', d.id);
    res.json({ success: true });
  }));

  app.post('/api/billing/documents/:id/reserve', wrap((req, res) => {
    const db = getDb();
    const doc = core.loadDocument(db, req.params.id);
    if (!doc) throw new core.BillingError('Beleg nicht gefunden', 404);
    if (!doc.service_from) throw new core.BillingError('Für Vormerkungen braucht der Beleg einen Zeitraum.');
    const n = core.reserveForDocument(db, req.user, doc);
    core.audit(db, req.user, 'Vormerkungen angelegt', 'document', doc.id, { count: n });
    res.json({ success: true, reserved: n });
  }));

  app.get('/api/billing/documents/:id/pdf', wrap(async (req, res) => {
    const db = getDb();
    const doc = core.loadDocument(db, req.params.id);
    if (!doc) throw new core.BillingError('Beleg nicht gefunden', 404);
    const inline = req.query.download !== '1';
    if (doc.status === 'draft') {
      const buf = await pdf.renderDocumentPdf(doc, { dataDir, draft: true, smallBusinessNotice: core.SMALL_BUSINESS_NOTICE });
      return sendPdf(res, buf, pdfFilename(doc, ' (Entwurf)'), inline);
    }
    const { file } = await ensureArchivedPdf(db, doc.id);
    core.audit(db, req.user, inline ? 'PDF angesehen' : 'PDF heruntergeladen', 'document', doc.id);
    sendPdf(res, fs.readFileSync(file), pdfFilename(doc), inline);
  }));

  // ─── E-RECHNUNG ─────────────────────────────────────────────────────────
  // Prüft die Pflichtangaben für beide Formate (für die Anzeige im Beleg)
  app.get('/api/billing/documents/:id/einvoice', wrap((req, res) => {
    const db = getDb();
    const doc = core.loadDocument(db, req.params.id);
    if (!doc) throw new core.BillingError('Beleg nicht gefunden', 404);
    res.json({ archived: doc.einvoice || null, zugferd: er.checkEInvoice(doc, 'zugferd'), xrechnung: er.checkEInvoice(doc, 'xrechnung') });
  }));

  // XRechnung (CII-XML) bzw. ZUGFeRD-XML einzeln herunterladen
  app.get('/api/billing/documents/:id/xml', wrap((req, res) => {
    const db = getDb();
    const doc = core.loadDocument(db, req.params.id);
    if (!doc) throw new core.BillingError('Beleg nicht gefunden', 404);
    if (!['invoice', 'cancellation'].includes(doc.type) || doc.status === 'draft') throw new core.BillingError('E-Rechnungen gibt es nur für festgeschriebene Rechnungen und Stornos.');
    const profile = req.query.format === 'zugferd' ? 'zugferd' : 'xrechnung';
    const check = er.checkEInvoice(doc, profile);
    if (check.errors.length) throw new core.BillingError(`Für die ${profile === 'xrechnung' ? 'XRechnung' : 'E-Rechnung'} fehlt noch: ${check.errors.join(', ')}.`, 422);
    const xml = er.buildCii(doc, profile);
    core.audit(db, req.user, profile === 'xrechnung' ? 'XRechnung heruntergeladen' : 'E-Rechnungs-XML heruntergeladen', 'document', doc.id);
    const name = app.exportName({ stable: true, art: `${profile === 'xrechnung' ? 'XRechnung' : 'ZUGFeRD'} ${doc.number}`, after: doc.customer_name, ext: 'xml' }).name;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);
    res.end(xml);
  }));

  // ─── ZAHLUNGEN & ERINNERUNGEN ───────────────────────────────────────────
  app.post('/api/billing/documents/:id/payments', wrap((req, res) => {
    const db = getDb();
    const d = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
    if (!d || d.type !== 'invoice') throw new core.BillingError('Rechnung nicht gefunden', 404);
    if (d.status === 'draft') throw new core.BillingError('Zahlungen können erst für festgeschriebene Rechnungen erfasst werden.');
    if (d.cancelled_by_document_id) throw new core.BillingError('Die Rechnung ist storniert.');
    const b = req.body || {};
    const amount = centsOrNull(b.amount);
    if (!amount || amount <= 0) throw new core.BillingError('Bitte einen Betrag größer 0 angeben.');
    const paid = core.paidCents(db, d.id);
    if (paid + amount > d.gross_cents * 1.5) throw new core.BillingError('Der Betrag ist deutlich höher als der offene Rechnungsbetrag – bitte prüfen.');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.paid_on || '') ? b.paid_on : core.todayStr();
    const id = core.uuid();
    db.prepare('INSERT INTO payments (id, document_id, paid_on, amount_cents, method, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, d.id, date, amount, String(b.method || 'Überweisung').slice(0, 40), b.note ? String(b.note).slice(0, 300) : null, req.user.name);
    core.audit(db, req.user, 'Zahlung erfasst', 'document', d.id, { amount_cents: amount, paid_on: date });
    try { require('../finance').syncPayment(db, id); } catch (e) { logger.warn('[Finanzen] Zahlung nicht übernommen', e.message); }
    res.json(core.loadDocument(db, d.id));
  }));

  app.delete('/api/billing/documents/:id/payments/:pid', wrap((req, res) => {
    const db = getDb();
    const p = db.prepare('SELECT * FROM payments WHERE id = ? AND document_id = ?').get(req.params.pid, req.params.id);
    if (!p) throw new core.BillingError('Zahlung nicht gefunden', 404);
    try { require('../finance').removePayment(db, p.id); } catch (e) {}
    db.prepare('DELETE FROM payments WHERE id = ?').run(p.id);
    core.audit(db, req.user, 'Zahlung entfernt', 'document', req.params.id, { amount_cents: p.amount_cents, paid_on: p.paid_on });
    res.json(core.loadDocument(db, req.params.id));
  }));

  // Bankabruf per FinTS + automatischer Zahlungsabgleich (seit 3.129)
  try { require('./bank').register(app, { getDb, logger, dataDir, core, wrap, canInvoice }); } catch (e) { logger.error('[Bank] Modul nicht geladen: ' + e.message); }

  app.post('/api/billing/documents/:id/reminders', wrap(async (req, res) => {
    const db = getDb();
    const doc = core.loadDocument(db, req.params.id);
    if (!doc || doc.type !== 'invoice') throw new core.BillingError('Rechnung nicht gefunden', 404);
    if (doc.status === 'draft' || doc.cancelled_by_document_id) throw new core.BillingError('Für diese Rechnung ist keine Zahlungserinnerung möglich.');
    if (doc.open_cents <= 0) throw new core.BillingError('Die Rechnung ist bereits bezahlt.');
    const level = doc.reminders.length + 1;
    const sentOn = core.todayStr();
    const newDue = core.addDays(sentOn, core.getSetting(db, 'reminder_days'));
    const buf = await pdf.renderDocumentPdf(doc, { dataDir, reminder: { level, sent_on: sentOn, new_due_date: newDue, open_cents: doc.open_cents } });
    const dir = path.join(docsDir, 'erinnerungen');
    fs.mkdirSync(dir, { recursive: true });
    const name = `${String(doc.number).replace(/[^A-Za-z0-9._-]/g, '_')}_Erinnerung-${level}_${sentOn}.pdf`;
    fs.writeFileSync(path.join(dir, name), buf);
    const id = core.uuid();
    db.prepare('INSERT INTO payment_reminders (id, document_id, level, sent_on, new_due_date, pdf_path, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, doc.id, level, sentOn, newDue, path.relative(dataDir, path.join(dir, name)), req.user.name);
    core.audit(db, req.user, `${level}. Zahlungserinnerung erstellt`, 'document', doc.id, { new_due_date: newDue });
    res.json({ success: true, id, level, new_due_date: newDue });
  }));

  app.get('/api/billing/reminders/:rid/pdf', wrap((req, res) => {
    const db = getDb();
    const r = db.prepare('SELECT r.*, d.number FROM payment_reminders r JOIN documents d ON d.id = r.document_id WHERE r.id = ?').get(req.params.rid);
    if (!r || !r.pdf_path || !fs.existsSync(path.join(dataDir, r.pdf_path))) throw new core.BillingError('Datei nicht gefunden', 404);
    sendPdf(res, fs.readFileSync(path.join(dataDir, r.pdf_path)), app.exportName({ stable: true, art: `Zahlungserinnerung ${r.level} ${r.number}`, ext: 'pdf' }).name, req.query.download !== '1');
  }));

  // ─── VERFÜGBARKEIT ──────────────────────────────────────────────────────
  app.post('/api/billing/availability', wrap((req, res) => {
    const db = getDb();
    const { lines, from, to, project_id, document_id } = req.body || {};
    res.json(core.availabilityWarnings(db, Array.isArray(lines) ? lines : [], from, to, project_id, document_id ? String(document_id) : null));
  }));

  // ─── STATISTIK ──────────────────────────────────────────────────────────
  app.get('/api/billing/stats', wrap((req, res) => {
    const db = getDb();
    const today = core.todayStr();
    const year = /^\d{4}$/.test(req.query.year || '') ? req.query.year : today.slice(0, 4);
    const prev = String(Number(year) - 1);
    const finalInv = "d.type IN ('invoice','cancellation') AND d.status != 'draft'";

    const monthly = [];
    for (let m = 1; m <= 12; m++) monthly.push({ month: `${year}-${String(m).padStart(2, '0')}`, net_cents: 0, gross_cents: 0, prev_net_cents: 0, count: 0 });
    db.prepare(`SELECT substr(d.doc_date, 1, 7) AS ym, SUM(d.net_cents) net, SUM(d.gross_cents) gross, SUM(CASE WHEN d.type = 'invoice' THEN 1 ELSE 0 END) cnt
      FROM documents d WHERE ${finalInv} AND substr(d.doc_date, 1, 4) IN (?, ?) GROUP BY ym`).all(year, prev).forEach(r => {
      const m = Number(r.ym.slice(5, 7)) - 1;
      if (r.ym.startsWith(year)) { monthly[m].net_cents = r.net; monthly[m].gross_cents = r.gross; monthly[m].count = r.cnt; }
      else monthly[m].prev_net_cents = r.net;
    });

    const sumYear = (y) => db.prepare(`SELECT COALESCE(SUM(d.net_cents), 0) net, COALESCE(SUM(d.gross_cents), 0) gross FROM documents d WHERE ${finalInv} AND substr(d.doc_date, 1, 4) = ?`).get(y);
    const cur = sumYear(year), last = sumYear(prev);
    // Vergleich bis zum gleichen Tag im Vorjahr (fairer als ganzes Vorjahr)
    const ytdPrev = db.prepare(`SELECT COALESCE(SUM(d.net_cents), 0) net FROM documents d WHERE ${finalInv} AND d.doc_date >= ? AND d.doc_date <= ?`)
      .get(`${prev}-01-01`, `${prev}${(year === today.slice(0, 4) ? today : `${year}-12-31`).slice(4)}`).net;

    const openList = db.prepare(`
      SELECT d.id, d.number, d.doc_date, d.due_date, d.gross_cents, d.customer_snapshot_json,
        d.gross_cents - COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.document_id = d.id), 0) AS open_cents
      FROM documents d WHERE d.type = 'invoice' AND d.status = 'final' AND d.cancelled_by_document_id IS NULL`).all()
      .filter(r => r.open_cents > 0)
      .map(r => {
        const overdueDays = r.due_date && r.due_date < today ? Math.round((new Date(today) - new Date(r.due_date)) / 86400000) : 0;
        return { id: r.id, number: r.number, doc_date: r.doc_date, due_date: r.due_date, open_cents: r.open_cents, overdue_days: overdueDays, customer_name: core.customerDisplayName(JSON.parse(r.customer_snapshot_json || '{}')) };
      })
      .sort((a, b) => b.overdue_days - a.overdue_days);
    const aging = { current: 0, d1_30: 0, d31_60: 0, d60plus: 0 };
    openList.forEach(o => {
      if (!o.overdue_days) aging.current += o.open_cents;
      else if (o.overdue_days <= 30) aging.d1_30 += o.open_cents;
      else if (o.overdue_days <= 60) aging.d31_60 += o.open_cents;
      else aging.d60plus += o.open_cents;
    });

    const topCustomers = db.prepare(`
      SELECT d.customer_id, MAX(d.customer_snapshot_json) snap, SUM(d.net_cents) net, COUNT(CASE WHEN d.type = 'invoice' THEN 1 END) cnt
      FROM documents d WHERE ${finalInv} AND substr(d.doc_date, 1, 4) = ? AND d.customer_id IS NOT NULL
      GROUP BY d.customer_id ORDER BY net DESC LIMIT 10`).all(year)
      .map(r => ({ customer_id: r.customer_id, name: core.customerDisplayName(JSON.parse(r.snap || '{}')), net_cents: r.net, count: r.cnt }));

    // Artikel: Umsatz (Positionen anteilig um Belegrabatt gekürzt) und Miettage
    const lineRows = db.prepare(`
      SELECT l.kind, l.ref_id, l.title, l.total_cents, l.quantity, l.days, d.discount_pct, substr(d.doc_date, 1, 4) AS y
      FROM document_lines l JOIN documents d ON d.id = l.document_id
      WHERE ${finalInv} AND l.kind IN ('item', 'case') AND l.ref_id IS NOT NULL`).all();
    const byRef = new Map();
    lineRows.forEach(l => {
      const key = `${l.kind}:${l.ref_id}`;
      const e = byRef.get(key) || { kind: l.kind, ref_id: l.ref_id, title: l.title, net_cents_year: 0, days_year: 0, rentals_year: 0, net_cents_total: 0 };
      const net = Math.round(l.total_cents * (1 - (l.discount_pct || 0) / 100));
      e.net_cents_total += net;
      if (l.y === year) {
        e.net_cents_year += net;
        e.days_year += (l.days || 1) * Math.sign(l.quantity || 1);
        e.rentals_year += Math.sign(l.quantity || 1);
      }
      byRef.set(key, e);
    });
    const yearDays = year === today.slice(0, 4)
      ? Math.max(1, Math.round((new Date(today) - new Date(`${year}-01-01`)) / 86400000) + 1)
      : (Number(year) % 4 === 0 ? 366 : 365);
    const enrich = (e) => {
      if (e.kind === 'item') {
        const it = db.prepare('SELECT name, replacement_cents, image_path, deleted_at FROM items WHERE id = ?').get(e.ref_id);
        if (it) { e.title = it.name; e.replacement_cents = it.replacement_cents; e.image_path = it.image_path; e.deleted = !!it.deleted_at; }
      } else {
        const c = db.prepare('SELECT name FROM cases WHERE id = ?').get(e.ref_id);
        if (c) e.title = c.name;
      }
      e.utilization = Math.min(1, Math.max(0, e.days_year / yearDays));
      e.amortization = e.replacement_cents ? e.net_cents_total / e.replacement_cents : null;
      return e;
    };
    const items = [...byRef.values()].map(enrich);
    const topItems = items.filter(e => e.net_cents_year > 0).sort((a, b) => b.net_cents_year - a.net_cents_year).slice(0, 10);
    const topUtilization = items.filter(e => e.days_year > 0).sort((a, b) => b.utilization - a.utilization).slice(0, 10);
    const amortization = items.filter(e => e.amortization !== null).sort((a, b) => b.amortization - a.amortization).slice(0, 10);
    const neverRented = db.prepare(`SELECT COUNT(*) c FROM items i WHERE i.deleted_at IS NULL AND COALESCE(i.rentable, 1) = 1 AND i.condition != 'defekt' AND COALESCE(i.is_external, 0) = 0 AND i.price_day_cents > 0
      AND NOT EXISTS (SELECT 1 FROM document_lines l JOIN documents d ON d.id = l.document_id WHERE l.ref_id = i.id AND ${finalInv} AND substr(d.doc_date, 1, 4) = ?)`).get(year).c;

    const offers = db.prepare(`SELECT id, status, valid_until FROM documents WHERE type = 'offer' AND status != 'draft' AND substr(doc_date, 1, 4) = ?`).all(year)
      .map(o => core.derivedStatus(db, o));
    const offerStats = { total: offers.length, accepted: offers.filter(s => s === 'accepted').length, declined: offers.filter(s => s === 'declined').length, open: offers.filter(s => s === 'open').length, expired: offers.filter(s => s === 'expired').length };

    const profile = core.getProfile(db);
    const thisYear = today.slice(0, 4);
    const kuYear = sumYear(thisYear), kuPrev = sumYear(String(Number(thisYear) - 1));

    const years = db.prepare(`SELECT DISTINCT substr(doc_date, 1, 4) y FROM documents WHERE status != 'draft' AND doc_date IS NOT NULL ORDER BY y DESC`).all().map(r => r.y);
    if (!years.includes(thisYear)) years.unshift(thisYear);

    res.json({
      year, years, today,
      totals: { net_cents: cur.net, gross_cents: cur.gross, prev_net_cents: last.net, ytd_prev_net_cents: ytdPrev,
        invoice_count: monthly.reduce((s, m) => s + m.count, 0), open_cents: openList.reduce((s, o) => s + o.open_cents, 0),
        overdue_cents: openList.filter(o => o.overdue_days).reduce((s, o) => s + o.open_cents, 0) },
      monthly, aging, open: openList.slice(0, 20), topCustomers, topItems, topUtilization, amortization, neverRented, offers: offerStats,
      small_business: profile.tax_mode === 'kleinunternehmer' ? {
        year: thisYear, current_cents: kuYear.gross, previous_cents: kuPrev.gross, limit_current_cents: 10000000, limit_previous_cents: 2500000
      } : null
    });
  }));

  // ─── EXPORT ─────────────────────────────────────────────────────────────
  app.get('/api/billing/export', wrap(async (req, res) => {
    const db = getDb();
    const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : `${core.todayStr().slice(0, 4)}-01-01`;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : core.todayStr();
    const docs = db.prepare(`SELECT id FROM documents WHERE status != 'draft' AND doc_date >= ? AND doc_date <= ? ORDER BY type, doc_date, number`).all(from, to);
    const zip = new AdmZip();
    const csvRows = [['Belegart', 'Nummer', 'Datum', 'Leistung von', 'Leistung bis', 'Fällig', 'Kundennr.', 'Kunde', 'USt-IdNr. Kunde', 'Netto', 'USt', 'Brutto', 'Bezahlt', 'Offen', 'Status', 'Bezug', 'E-Rechnung', 'SHA-256 PDF']];
    const stateLabel = { open: 'offen', partial: 'teilbezahlt', overdue: 'überfällig', partial_overdue: 'teilbezahlt, überfällig', paid: 'bezahlt', cancelled: 'storniert', final: 'festgeschrieben', accepted: 'angenommen', declined: 'abgelehnt', expired: 'abgelaufen', invoiced: 'berechnet' };
    for (const { id } of docs) {
      let { doc, file } = await ensureArchivedPdf(db, id);
      doc = core.loadDocument(db, id);
      const folder = { invoice: 'Rechnungen', cancellation: 'Rechnungen', offer: 'Angebote', order: 'Auftragsbestaetigungen' }[doc.type];
      zip.addLocalFile(file, folder);
      const ref = doc.type === 'cancellation' ? (doc.related.find(r => r.id === doc.cancels_document_id) || {}).number
        : doc.cancelled_by_document_id ? (doc.related.find(r => r.id === doc.cancelled_by_document_id) || {}).number : '';
      csvRows.push([doc.label, doc.number, doc.doc_date, doc.service_from || '', doc.service_to || '', doc.due_date || '', (doc.customer || {}).number || '',
        doc.customer_name, (doc.customer || {}).vat_id || '', centsToDecimal(doc.net_cents), centsToDecimal(doc.tax_cents), centsToDecimal(doc.gross_cents),
        centsToDecimal(doc.paid_cents), centsToDecimal(doc.open_cents), stateLabel[doc.state] || doc.state, ref || '', doc.einvoice === 'zugferd' ? 'ZUGFeRD' : '', doc.pdf_sha256 || '']);
    }
    const reminders = db.prepare(`SELECT r.pdf_path FROM payment_reminders r WHERE r.sent_on >= ? AND r.sent_on <= ?`).all(from, to);
    reminders.forEach(r => { const f = path.join(dataDir, r.pdf_path || ''); if (r.pdf_path && fs.existsSync(f)) zip.addLocalFile(f, 'Zahlungserinnerungen'); });
    const payments = db.prepare(`SELECT p.paid_on, p.amount_cents, p.method, p.note, d.number FROM payments p JOIN documents d ON d.id = p.document_id WHERE p.paid_on >= ? AND p.paid_on <= ? ORDER BY p.paid_on`).all(from, to);
    // Zellen, die Excel als Formel deuten würde (=, +, @, -Text), werden entschärft
    const cell = (v) => { let t = String(v === null || v === undefined ? '' : v); if (/^[=+@\t\r]/.test(t) || /^-[^\d]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    const toCsv = (rows) => '﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n');
    zip.addFile('Belegliste.csv', Buffer.from(toCsv(csvRows), 'utf8'));
    zip.addFile('Zahlungseingaenge.csv', Buffer.from(toCsv([['Datum', 'Rechnung', 'Betrag', 'Zahlungsart', 'Notiz'], ...payments.map(p => [p.paid_on, p.number, centsToDecimal(p.amount_cents), p.method || '', p.note || ''])]), 'utf8'));
    zip.addFile('LIESMICH.txt', Buffer.from(`Export aus TechWaWi vom ${core.formatDateDE(core.todayStr())}\r\nZeitraum: ${core.formatDateDE(from)} bis ${core.formatDateDE(to)}\r\nBelege: ${docs.length}\r\n\r\nDie PDFs sind die archivierten Originale. Die SHA-256-Prüfsummen in Belegliste.csv belegen ihre Unverändertheit.\r\nBeträge in Euro, Dezimaltrennzeichen Komma.\r\n`, 'utf8'));
    core.audit(db, req.user, 'Export erstellt', 'export', null, { from, to, documents: docs.length });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ scope: 'billing-export', art: `Belege ${from} bis ${to}`, ext: 'zip' }).name)}`);
    res.end(zip.toBuffer());
  }));

  // ─── INTEGRITÄT & PROTOKOLL ─────────────────────────────────────────────
  app.get('/api/billing/integrity', wrap((req, res) => {
    const db = getDb();
    const docs = db.prepare("SELECT id, type, number, pdf_path, pdf_sha256 FROM documents WHERE status != 'draft' ORDER BY doc_date, number").all();
    const result = { checked: 0, ok: 0, missing: [], changed: [], without_pdf: [] };
    docs.forEach(d => {
      if (!d.pdf_path) { result.without_pdf.push(d.number); return; }
      const f = path.join(dataDir, d.pdf_path);
      result.checked++;
      if (!fs.existsSync(f)) { result.missing.push(d.number); return; }
      if (pdf.sha256(fs.readFileSync(f)) !== d.pdf_sha256) result.changed.push(d.number);
      else result.ok++;
    });
    // Lücken in den Nummernkreisen erkennen (nur rein numerische Endungen)
    const gaps = [];
    db.prepare("SELECT DISTINCT profile_id FROM documents WHERE number IS NOT NULL").all().forEach(({ profile_id }) => {
      [['invoice', "('invoice','cancellation')"], ['offer', "('offer')"], ['order', "('order')"]].forEach(([series, types]) => {
        const nums = db.prepare(`SELECT number FROM documents WHERE profile_id = ? AND number IS NOT NULL AND type IN ${types}`).all(profile_id).map(r => r.number);
        const groups = new Map();
        nums.forEach(n => { const m = /^(.*?)(\d+)$/.exec(n); if (m) { const g = groups.get(m[1]) || []; g.push(Number(m[2])); groups.set(m[1], g); } });
        groups.forEach((list, prefix) => {
          list.sort((a, b) => a - b);
          for (let i = 1; i < list.length; i++) if (list[i] !== list[i - 1] + 1) gaps.push(`${prefix}${list[i - 1]} → ${prefix}${list[i]}`);
        });
      });
    });
    result.gaps = gaps;
    core.audit(db, req.user, 'Integritätsprüfung', 'archive', null, { checked: result.checked, ok: result.ok });
    res.json(result);
  }));

  app.get('/api/billing/audit', wrap((req, res) => {
    const db = getDb();
    const limit = Math.min(500, parseInt(req.query.limit, 10) || 100);
    res.json(db.prepare('SELECT * FROM billing_audit ORDER BY id DESC LIMIT ?').all(limit));
  }));

  // ─── PROJEKTE (Auswahl im Editor) ───────────────────────────────────────
  app.get('/api/billing/projects', wrap((req, res) => {
    const db = getDb();
    res.json(db.prepare(`SELECT p.id, p.name, p.start_date, p.end_date, p.status,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) + (SELECT COUNT(*) FROM project_entries WHERE project_id = p.id AND kind = 'material') AS item_count,
      (SELECT COUNT(*) FROM documents WHERE project_id = p.id) AS document_count,
      (SELECT COALESCE(NULLIF(c.company, ''), TRIM(COALESCE(c.first_name, '') || ' ' || COALESCE(c.last_name, ''))) FROM customers c WHERE c.id = p.customer_id) AS customer_name
      FROM projects p WHERE p.deleted_at IS NULL ORDER BY (p.status = 'active') DESC, p.start_date DESC LIMIT 200`).all());
  }));

  logger.info('[Rechnungen] Modul geladen');
}

// Einfacher CSV-Parser (Anführungszeichen, ; oder , als Trenner)
function parseCsv(text) {
  const firstLine = text.split(/\r?\n/)[0] || '';
  const sep = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

module.exports = { register, parseCsv };
