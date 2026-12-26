// ═══════════════════════════════════════════════════════════════════════════════
// Rechnungsmodul – Datenbankschema (wird bei jedem Start idempotent angewendet)
// Beträge: *_cents = ganze Cent. Mengen/Faktoren: REAL.
// ═══════════════════════════════════════════════════════════════════════════════

function tryExec(db, sql) { try { db.exec(sql); } catch (e) { /* Spalte existiert bereits */ } }

function initBillingSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS billing_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS company_profiles (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      company_name TEXT,
      owner_name TEXT,
      street TEXT, zip TEXT, city TEXT, country TEXT DEFAULT 'Deutschland',
      email TEXT, phone TEXT, website TEXT,
      tax_number TEXT, vat_id TEXT,
      tax_mode TEXT NOT NULL DEFAULT 'kleinunternehmer',   -- 'kleinunternehmer' | 'regel'
      default_tax_rate REAL NOT NULL DEFAULT 19,
      bank_name TEXT, iban TEXT, bic TEXT, account_holder TEXT,
      payment_terms_days INTEGER NOT NULL DEFAULT 14,
      logo_path TEXT,
      accent_color TEXT DEFAULT '#1d1d1f',
      pattern_invoice TEXT NOT NULL DEFAULT 'RE-{JAHR}-{NR:4}',
      pattern_offer TEXT NOT NULL DEFAULT 'AN-{JAHR}-{NR:4}',
      pattern_order TEXT NOT NULL DEFAULT 'AB-{JAHR}-{NR:4}',
      text_offer_intro TEXT, text_offer_outro TEXT,
      text_order_intro TEXT, text_order_outro TEXT,
      text_invoice_intro TEXT, text_invoice_outro TEXT,
      text_footer TEXT,
      b2c_default_notice INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      number TEXT UNIQUE,
      kind TEXT NOT NULL DEFAULT 'firma',        -- 'firma' | 'privat'
      company TEXT,
      salutation TEXT,
      first_name TEXT, last_name TEXT,
      contact_person TEXT,
      street TEXT, zip TEXT, city TEXT, country TEXT DEFAULT 'Deutschland',
      delivery_address TEXT,
      email TEXT, phone TEXT,
      vat_id TEXT,
      buyer_reference TEXT,
      payment_terms_days INTEGER,
      discount_pct REAL DEFAULT 0,
      notes TEXT,
      archived_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Fortlaufende Nummern: pro Firmenprofil, Nummernkreis und (falls im Muster) Jahr
    CREATE TABLE IF NOT EXISTS number_sequences (
      profile_id TEXT NOT NULL,
      series TEXT NOT NULL,       -- 'invoice' | 'offer' | 'order' | 'customer'
      period TEXT NOT NULL,       -- '2026' oder '' (ohne Jahresbezug)
      last_number INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (profile_id, series, period)
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,         -- 'offer' | 'order' | 'invoice' | 'cancellation'
      number TEXT,
      status TEXT NOT NULL DEFAULT 'draft',   -- draft | final | accepted | declined | cancelled
      profile_id TEXT REFERENCES company_profiles(id),
      customer_id TEXT REFERENCES customers(id),
      project_id TEXT,
      source_document_id TEXT,    -- Angebot → Auftrag → Rechnung
      cancels_document_id TEXT,   -- Storno verweist auf die Rechnung
      cancelled_by_document_id TEXT,
      title TEXT,
      doc_date DATE,
      service_from DATE, service_to DATE,
      due_date DATE,
      valid_until DATE,
      tax_mode TEXT NOT NULL DEFAULT 'kleinunternehmer',
      discount_pct REAL NOT NULL DEFAULT 0,
      intro_text TEXT, outro_text TEXT,
      internal_note TEXT,
      b2c_notice INTEGER NOT NULL DEFAULT 0,
      net_cents INTEGER NOT NULL DEFAULT 0,
      tax_cents INTEGER NOT NULL DEFAULT 0,
      gross_cents INTEGER NOT NULL DEFAULT 0,
      tax_breakdown_json TEXT,
      customer_snapshot_json TEXT,
      company_snapshot_json TEXT,
      pdf_path TEXT, pdf_sha256 TEXT,
      finalized_at DATETIME, finalized_by TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_documents_number ON documents(profile_id, number) WHERE number IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_documents_customer ON documents(customer_id);
    CREATE INDEX IF NOT EXISTS idx_documents_type_status ON documents(type, status);
    CREATE INDEX IF NOT EXISTS idx_documents_date ON documents(doc_date);

    CREATE TABLE IF NOT EXISTS document_lines (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'free',   -- 'item' | 'case' | 'free' | 'text'
      ref_id TEXT,                         -- Artikel-/Case-ID (darf später NULL werden)
      title TEXT NOT NULL,
      description TEXT,
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'Stk.',
      days REAL,                           -- Miettage (nur bei Mietpositionen)
      factor REAL NOT NULL DEFAULT 1,      -- Mietfaktor laut Staffel
      unit_price_cents INTEGER NOT NULL DEFAULT 0,
      discount_pct REAL NOT NULL DEFAULT 0,
      tax_rate REAL NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_lines_document ON document_lines(document_id);
    CREATE INDEX IF NOT EXISTS idx_lines_ref ON document_lines(ref_id);

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES documents(id),
      paid_on DATE NOT NULL,
      amount_cents INTEGER NOT NULL,
      method TEXT,
      note TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_payments_document ON payments(document_id);

    CREATE TABLE IF NOT EXISTS payment_reminders (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES documents(id),
      level INTEGER NOT NULL DEFAULT 1,
      sent_on DATE NOT NULL,
      new_due_date DATE,
      pdf_path TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS billing_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at DATETIME DEFAULT CURRENT_TIMESTAMP,
      user_id TEXT, user_name TEXT,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON billing_audit(entity, entity_id);
  `);

  // Mietpreise an Artikeln und Cases
  tryExec(db, 'ALTER TABLE document_lines ADD COLUMN choice TEXT'); // seit 3.411.20: 'opt' = auf Wunsch, 'pack:Name' = Teil eines Pakets, leer = fest enthalten
  tryExec(db, 'ALTER TABLE items ADD COLUMN price_day_cents INTEGER');
  tryExec(db, 'ALTER TABLE items ADD COLUMN price_weekend_cents INTEGER');
  tryExec(db, 'ALTER TABLE items ADD COLUMN price_week_cents INTEGER');
  tryExec(db, 'ALTER TABLE items ADD COLUMN replacement_cents INTEGER');
  tryExec(db, 'ALTER TABLE items ADD COLUMN deposit_cents INTEGER');
  tryExec(db, 'ALTER TABLE items ADD COLUMN rentable INTEGER DEFAULT 1');
  tryExec(db, 'ALTER TABLE cases ADD COLUMN price_day_cents INTEGER');
  tryExec(db, 'ALTER TABLE cases ADD COLUMN price_weekend_cents INTEGER');
  tryExec(db, 'ALTER TABLE cases ADD COLUMN price_week_cents INTEGER');

  // Recht "Darf Rechnungen schreiben" – Admins bekommen es einmalig bei der Einführung
  tryExec(db, 'ALTER TABLE users ADD COLUMN can_invoice INTEGER DEFAULT 0');
  // E-Rechnung: 'zugferd' = Rechnungen als ZUGFeRD-PDF archivieren, 'off' = normales PDF
  tryExec(db, "ALTER TABLE company_profiles ADD COLUMN einvoice TEXT DEFAULT 'zugferd'");
  tryExec(db, 'ALTER TABLE documents ADD COLUMN einvoice TEXT');
  // Layout der Belege (PDF): Logo-Position/-Breite, Anrede, Belegnummer bei der Überschrift, GiroCode
  tryExec(db, "ALTER TABLE company_profiles ADD COLUMN logo_pos TEXT DEFAULT 'right'");
  tryExec(db, 'ALTER TABLE company_profiles ADD COLUMN logo_width_mm INTEGER DEFAULT 60');
  tryExec(db, 'ALTER TABLE company_profiles ADD COLUMN show_salutation INTEGER DEFAULT 1');
  tryExec(db, "ALTER TABLE company_profiles ADD COLUMN title_number TEXT DEFAULT 'inline'");
  tryExec(db, 'ALTER TABLE company_profiles ADD COLUMN show_qr INTEGER DEFAULT 1');
  tryExec(db, 'ALTER TABLE company_profiles ADD COLUMN qr_size_mm INTEGER DEFAULT 26');

  // Papierkorb für Vermietung: Entwürfe und Kunden werden hier als Momentaufnahme abgelegt (30 Tage)
  tryExec(db, 'CREATE TABLE IF NOT EXISTS billing_trash (id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT, subtitle TEXT, data_json TEXT NOT NULL, deleted_by TEXT, deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
  tryExec(db, 'CREATE TABLE IF NOT EXISTS system_flags (key TEXT PRIMARY KEY, value TEXT)');
  const flag = db.prepare("SELECT value FROM system_flags WHERE key = 'billing_rights_seeded'").get();
  if (!flag) {
    db.prepare("UPDATE users SET can_invoice = 1 WHERE role = 'admin'").run();
    db.prepare("INSERT INTO system_flags (key, value) VALUES ('billing_rights_seeded', '1')").run();
  }
}

module.exports = { initBillingSchema };
