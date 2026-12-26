const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const auth = require('./auth');

const DB_PATH = path.join(__dirname, 'data', 'wawi.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    // Arbeitsspeicher nutzen: Seitencache und Memory-Mapping je 25 % des RAM (max. 2 GB), Zwischentabellen im RAM
    try {
      const mb = Math.floor(require('os').totalmem() / 1048576), cacheMb = Math.max(64, Math.min(2048, Math.floor(mb * 0.25)));
      db.pragma('cache_size = -' + (cacheMb * 1024)); db.pragma('mmap_size = ' + (cacheMb * 1048576));
      db.pragma('temp_store = MEMORY'); db.pragma('synchronous = NORMAL');
    } catch (e) {}
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#6366f1',
      avatar TEXT NOT NULL DEFAULT '👤',
      role TEXT NOT NULL DEFAULT 'user',
      password_hash TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '📦',
      color TEXT NOT NULL DEFAULT '#6366f1'
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      owner_user_id TEXT REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      color TEXT NOT NULL DEFAULT '#6366f1',
      icon TEXT NOT NULL DEFAULT '🎒',
      qr_code TEXT UNIQUE,
      checked_out_by TEXT REFERENCES users(id),
      checked_out_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id),
      case_id TEXT REFERENCES cases(id),
      location_id TEXT REFERENCES locations(id),
      description TEXT,
      serial_number TEXT,
      condition TEXT DEFAULT 'gut',
      qr_code TEXT UNIQUE,
      checked_out_by TEXT REFERENCES users(id),
      checked_out_at DATETIME,
      is_fixed_installed INTEGER DEFAULT 0,
      installed_location TEXT,
      deleted_at DATETIME DEFAULT NULL,
      delete_reason TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS checkouts (
      id TEXT PRIMARY KEY,
      item_id TEXT REFERENCES items(id),
      case_id TEXT REFERENCES cases(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      action TEXT NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      start_date DATE,
      end_date DATE,
      status TEXT NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      item_id TEXT REFERENCES items(id),
      case_id TEXT REFERENCES cases(id),
      return_status TEXT NOT NULL DEFAULT 'pending',
      return_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      item_id TEXT REFERENCES items(id),
      case_id TEXT REFERENCES cases(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // seit 3.13: Termine (mit Uhrzeit, Personen, Bemerkung) – gehören optional zu genau einem Projekt
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      date DATE NOT NULL,
      start_time TEXT,
      end_time TEXT,
      people TEXT,
      notes TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_events_project ON events(project_id);
    CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
  `);

  // seit 3.15: Projekt-Einträge – Notizen, Links, Dateien/Bilder und Material ohne QR-Code
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_entries (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,            -- note | link | file | material
      title TEXT,
      body TEXT,
      url TEXT,
      file_path TEXT,
      file_name TEXT,
      file_size INTEGER,
      is_image INTEGER NOT NULL DEFAULT 0,
      qty INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_project_entries ON project_entries(project_id);
    CREATE TABLE IF NOT EXISTS light_fixtures (
      id TEXT PRIMARY KEY,
      manufacturer TEXT,
      model TEXT NOT NULL,
      type TEXT,
      watts REAL,
      kg REAL,
      w REAL,
      h REAL,
      modes_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT,
      source TEXT,
      created_by TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS project_plans (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'site',   -- site | truss
      name TEXT NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      rev INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      updated_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_project_plans ON project_plans(project_id);
    CREATE TABLE IF NOT EXISTS plan_acoustics (
      plan_id TEXT PRIMARY KEY REFERENCES project_plans(id) ON DELETE CASCADE,
      data TEXT NOT NULL DEFAULT '{}',
      updated_by TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS plan_tuning (
      plan_id TEXT PRIMARY KEY REFERENCES project_plans(id) ON DELETE CASCADE,
      data TEXT NOT NULL DEFAULT '{}',
      updated_by TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS plan_presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'site',
      data TEXT NOT NULL DEFAULT '{}',
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS plan_symbols (
      key TEXT PRIMARY KEY,
      base TEXT NOT NULL,
      w REAL,
      h REAL,
      svg TEXT,
      updated_by TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // seit 3.10: Zubehör ohne eigenen QR-Code – gehört zu einem Artikel ODER zu einem Case und wandert immer mit
  const firstParts = !db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='parts'").get();
  db.exec(`
    CREATE TABLE IF NOT EXISTS parts (
      id TEXT PRIMARY KEY,
      item_id TEXT REFERENCES items(id) ON DELETE CASCADE,
      case_id TEXT REFERENCES cases(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      missing INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_parts_item ON parts(item_id);
    CREATE INDEX IF NOT EXISTS idx_parts_case ON parts(case_id);
  `);
  // Das Icon ist jetzt optional: das frühere Standard-Icon (Rucksack) wird einmalig entfernt
  if (firstParts) db.exec("UPDATE cases SET icon = '' WHERE icon = '🎒'");

  // Migrations for existing tables
  try { db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'"); } catch (e) {}
  try { db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE users ADD COLUMN profile_picture TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE users ADD COLUMN can_invoice INTEGER DEFAULT 0"); } catch (e) {} // seit 3.0 (Rechnungsmodul)
  try { db.exec("ALTER TABLE users ADD COLUMN oidc_sub TEXT"); } catch (e) {} // seit 3.2 (Anmeldung mit Pocket ID)
  try { db.exec("ALTER TABLE users ADD COLUMN email TEXT"); } catch (e) {} // seit 3.3.1 (Pocket-ID-Zuordnung über E-Mail)
  try { db.exec("ALTER TABLE items ADD COLUMN location_id TEXT REFERENCES locations(id)"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN is_fixed_installed INTEGER DEFAULT 0"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN installed_location TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN installed_contact_id TEXT REFERENCES users(id)"); } catch (e) {} // seit 3.11: Ansprechpartner für fest verbaute Artikel
  try { db.exec("ALTER TABLE items ADD COLUMN deleted_at DATETIME DEFAULT NULL"); } catch (e) {}
  // Unterkategorien (2 Ebenen): parent_id zeigt auf die Oberkategorie
  try { db.exec("ALTER TABLE categories ADD COLUMN parent_id TEXT REFERENCES categories(id)"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN delete_reason TEXT DEFAULT NULL"); } catch (e) {}
  try { db.exec("ALTER TABLE projects ADD COLUMN deleted_at DATETIME DEFAULT NULL"); } catch (e) {}
  try { db.exec("ALTER TABLE projects ADD COLUMN lead TEXT DEFAULT NULL"); } catch (e) {} // seit 3.150: Projektleitung
  try { db.exec("ALTER TABLE parts ADD COLUMN image_path TEXT"); } catch (e) {} // seit 3.151: Foto am Zubehör
  try { db.exec("ALTER TABLE projects ADD COLUMN delete_reason TEXT DEFAULT NULL"); } catch (e) {}
  try { db.exec("ALTER TABLE projects ADD COLUMN customer_id TEXT DEFAULT NULL"); } catch (e) {} // seit 3.18: Kunde am Projekt → Belege werden vorbefüllt
  try { db.exec("ALTER TABLE project_entries ADD COLUMN assigned_user_id TEXT"); } catch (e) {} // seit 3.29: verantwortliche Person für Material
  // seit 3.411.9: freie Positionen lassen sich packen und zurückbuchen (state: leer = zu packen, out, returned, missing, damaged, used)
  ['state TEXT', 'state_note TEXT', 'packed_at TEXT', 'packed_by TEXT', 'returned_at TEXT', 'is_extra INTEGER NOT NULL DEFAULT 0'].forEach(c => { try { db.exec('ALTER TABLE project_entries ADD COLUMN ' + c); } catch (e) {} });
  // seit 3.40: Nachträge – Artikel, die zusätzlich zur Packliste/zum Angebot mitgenommen wurden
  // Projekt-Workflow (3.42): Packen / Zurückbuchen direkt auf das Projekt
  try { db.exec("ALTER TABLE items ADD COLUMN checked_out_project_id TEXT"); } catch (e) {}
  try { db.exec('ALTER TABLE users ADD COLUMN dashboard_layout TEXT'); } catch (e) {}
  try { db.exec('ALTER TABLE users ADD COLUMN accent_color TEXT'); } catch (e) {}
  try { db.exec('ALTER TABLE users ADD COLUMN prefs TEXT'); } catch (e) {} // persönliche Darstellung: Modus, Dichte, Ecken, Bewegung, Sprache
  try { db.exec('ALTER TABLE users ADD COLUMN last_name TEXT'); } catch (e) {} // Nachname (Anmeldung bleibt beim Vornamen)
  // Einführung / Onboarding (seit 3.59): Status je Nutzer, Admin kann sie verpflichtend machen
  ['onboarding_state TEXT', 'onboarding_done_at TEXT', 'onboarding_required INTEGER DEFAULT 0'].forEach(c => { try { db.exec('ALTER TABLE users ADD COLUMN ' + c); } catch (e) {} }); // persönliches Dashboard (seit 3.57)
  try { db.exec("ALTER TABLE items ADD COLUMN is_external INTEGER DEFAULT 0"); } catch (e) {}  // Fremdbestand: gehört nicht uns
  try { db.exec("ALTER TABLE items ADD COLUMN external_owner TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE cases ADD COLUMN checked_out_project_id TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE checkouts ADD COLUMN project_id TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE project_items ADD COLUMN packed_at DATETIME"); } catch (e) {}
  try { db.exec("ALTER TABLE project_items ADD COLUMN returned_at DATETIME"); } catch (e) {}
  try { db.exec("ALTER TABLE project_items ADD COLUMN is_extra INTEGER DEFAULT 0"); } catch (e) {}
  try { db.exec("ALTER TABLE project_items ADD COLUMN extra_by TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE project_items ADD COLUMN extra_at DATETIME"); } catch (e) {}
  try { db.exec("ALTER TABLE project_items ADD COLUMN extra_note TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN product_id TEXT"); } catch (e) {} // seit 3.32: Exemplare eines Produkts teilen sich eine product_id
  try { db.exec("ALTER TABLE items ADD COLUMN unit_label TEXT"); } catch (e) {} // seit 3.32: optionale Kennzeichnung eines Exemplars (z. B. „Nr. 3“)
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_items_product ON items(product_id)"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN info_updated_at DATETIME"); } catch (e) {} // seit 3.26: letzte Änderung an Infos/Specs/Dokumenten/Zubehör
  try { db.exec(`CREATE TABLE IF NOT EXISTS item_docs (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT,
    file_path TEXT,
    file_name TEXT,
    file_size INTEGER,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  ); CREATE INDEX IF NOT EXISTS idx_item_docs_item ON item_docs(item_id);`); } catch (e) {}
  try { db.exec('ALTER TABLE item_docs ADD COLUMN body TEXT'); } catch (e) {} // seit 3.37: Bemerkungen (kind = note)
  try { db.exec('ALTER TABLE cases ADD COLUMN rack_wheels INTEGER DEFAULT 0'); } catch (e) {} // seit 3.233: Rollen am Case (nur Darstellung)
  try { db.exec('ALTER TABLE cases ADD COLUMN rack_u INTEGER'); } catch (e) {} // seit 3.227: Höheneinheiten bei 19-Zoll-Rack-Cases (leer = kein Rack)
  try { db.exec('ALTER TABLE cases ADD COLUMN rack_depth INTEGER'); } catch (e) {} // Nutztiefe in cm
  try { db.exec('ALTER TABLE cases ADD COLUMN dim_l INTEGER'); db.exec('ALTER TABLE cases ADD COLUMN dim_b INTEGER'); db.exec('ALTER TABLE cases ADD COLUMN dim_h INTEGER'); } catch (e) {} // seit 3.302: Außenmaße in cm (Länge, Breite, Höhe) für die 3D-Darstellung im Planer
  try { db.exec(`CREATE TABLE IF NOT EXISTS case_slots (
    id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    side TEXT NOT NULL DEFAULT 'both', pos REAL NOT NULL, u REAL NOT NULL DEFAULT 1,
    type TEXT NOT NULL DEFAULT 'device', item_id TEXT, label TEXT, color TEXT, note TEXT, sort INTEGER DEFAULT 0
  ); CREATE INDEX IF NOT EXISTS idx_case_slots_case ON case_slots(case_id);`); } catch (e) {}
  try { db.exec('ALTER TABLE case_slots ADD COLUMN cfg TEXT'); } catch (e) {} // seit 3.240: Anschlussblende (Anzahl Steckplätze + Buchsen je Loch)
  try { db.exec('CREATE TABLE IF NOT EXISTS case_labels (case_id TEXT PRIMARY KEY REFERENCES cases(id) ON DELETE CASCADE, cfg TEXT NOT NULL, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)'); } catch (e) {} // Tour-Label pro Case (seit 3.222)
  try { db.exec(`CREATE TABLE IF NOT EXISTS case_docs (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, title TEXT NOT NULL, url TEXT, file_path TEXT, file_name TEXT, file_size INTEGER,
    created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  ); CREATE INDEX IF NOT EXISTS idx_case_docs_case ON case_docs(case_id);
  CREATE TABLE IF NOT EXISTS change_log (
    id TEXT PRIMARY KEY,
    item_id TEXT, case_id TEXT, user_id TEXT,
    text TEXT NOT NULL, shared INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  ); CREATE INDEX IF NOT EXISTS idx_change_log_item ON change_log(item_id); CREATE INDEX IF NOT EXISTS idx_change_log_case ON change_log(case_id);`); } catch (e) {}
  try { db.exec('ALTER TABLE case_docs ADD COLUMN body TEXT'); } catch (e) {} // seit 3.27
  try { db.exec("CREATE TABLE IF NOT EXISTS system_flags (key TEXT PRIMARY KEY, value TEXT)"); } catch (e) {}

  // Produktdaten aus dem Netz (seit v2.2.0)
  try { db.exec("ALTER TABLE items ADD COLUMN manufacturer TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN model TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN ean TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN specs_json TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE items ADD COLUMN image_path TEXT"); } catch (e) {}
  try { db.exec("ALTER TABLE cases ADD COLUMN location_id TEXT"); } catch (e) {} // seit 3.34: Lagerort des Cases, Artikel darin übernehmen ihn
  try { db.exec("ALTER TABLE cases ADD COLUMN product_name TEXT"); } catch (e) {} // seit 3.33: was das Case selbst ist (Bauart/Produkt)
  try { db.exec("ALTER TABLE cases ADD COLUMN image_path TEXT"); } catch (e) {} // seit 3.12: eigenes Foto statt Symbol
  try { db.exec("ALTER TABLE items ADD COLUMN spec_ref_url TEXT"); } catch (e) {} // seit 3.9: Referenz-Link für die KI-Recherche
  try { db.exec("ALTER TABLE items ADD COLUMN images_json TEXT"); } catch (e) {} // seit 3.5: mehrere Produktbilder (erstes = Hauptbild)
  try { db.exec("ALTER TABLE items ADD COLUMN specs_source TEXT"); } catch (e) {}
  db.exec(`
    CREATE TABLE IF NOT EXISTS spec_suggestions (
      item_id TEXT PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'queued',
      source TEXT,
      data_json TEXT,
      images_json TEXT,
      error TEXT,
      cost_cents REAL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_spec_status ON spec_suggestions(status);
  `);

  // Persistente Login-Sitzungen (seit v2.1.0)
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_activity_at DATETIME
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_items_case ON items(case_id);
    CREATE INDEX IF NOT EXISTS idx_items_location ON items(location_id);
    CREATE INDEX IF NOT EXISTS idx_items_checked_out ON items(checked_out_by);
    CREATE INDEX IF NOT EXISTS idx_items_deleted ON items(deleted_at);
    CREATE INDEX IF NOT EXISTS idx_checkouts_item ON checkouts(item_id);
    CREATE INDEX IF NOT EXISTS idx_checkouts_case ON checkouts(case_id);
    CREATE INDEX IF NOT EXISTS idx_checkouts_created ON checkouts(created_at);
    CREATE INDEX IF NOT EXISTS idx_project_items_project ON project_items(project_id);
  `);
  // seit 3.374: Indizes für häufige Abfragen (Kalender, Belegung, Artikelseite)
  ['CREATE INDEX IF NOT EXISTS idx_res_item ON reservations(item_id)', 'CREATE INDEX IF NOT EXISTS idx_res_case ON reservations(case_id)', 'CREATE INDEX IF NOT EXISTS idx_res_end ON reservations(end_date)',
    'CREATE INDEX IF NOT EXISTS idx_pitems_item ON project_items(item_id)', 'CREATE INDEX IF NOT EXISTS idx_pitems_case ON project_items(case_id)', 'CREATE INDEX IF NOT EXISTS idx_checkouts_project ON checkouts(project_id)',
    'CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status, deleted_at)',
    // seit 3.388: Verlauf nach Datum
    'CREATE INDEX IF NOT EXISTS idx_change_log_created ON change_log(created_at)'].forEach(q => { try { db.exec(q); } catch (e) {} });
  // seit 3.1: letzte echte Nutzeraktivität (für die Abmeldung bei Inaktivität)
  try { db.exec("ALTER TABLE sessions ADD COLUMN last_activity_at DATETIME"); } catch (e) {}

  // Startkonten anlegen: Admin und Nutzer
  syncDefaultUsers();

  // seit 3.4: Rollen & Rechte pro Tab (inkl. Sicherung vor der Migration)
  require('./perms').ensureSchema(db, DB_PATH);

  // Seed / Sync Default Locations
  syncDefaultLocations();

  // Seed default categories if empty
  seedCategories();
  seedSubcategories();

  // Run automatic cleanups
  cleanupExpiredTrash();
  archiveExpiredProjects();
}

function syncDefaultUsers() {
  // Legt das Startkonten nur an, wenn es noch nicht existiert. Rollen, die in den
  // Einstellungen geändert wurden, bleiben erhalten (vor v2.1.0 wurden sie bei
  // jedem Neustart zurückgesetzt).
  const team = [
    { name: 'Admin', role: 'admin', avatar: '🧔', color: '#6366f1' },
    { name: 'Nutzer', role: 'user', avatar: '🧑', color: '#10b981' }
  ];

  let defaultHash = null;
  const getDefaultHash = () => defaultHash || (defaultHash = auth.hashPassword('1234'));

  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    team.forEach(member => {
      db.prepare('INSERT INTO users (id, name, role, password_hash, avatar, color) VALUES (?, ?, ?, ?, ?, ?)').run(
        uuidv4(), member.name, member.role, getDefaultHash(), member.avatar, member.color
      );
    });
  }

  // Nutzer ohne Passwort bekommen das Standardpasswort
  db.prepare("SELECT id FROM users WHERE password_hash IS NULL OR password_hash = ''").all().forEach(u => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(getDefaultHash(), u.id);
  });

  // Sicherheitsnetz: Es muss immer mindestens einen Admin geben
  const adminCount = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get().c;
  if (adminCount === 0) {
    const fallback = db.prepare("SELECT id FROM users WHERE LOWER(name) = 'admin'").get()
      || db.prepare('SELECT id FROM users ORDER BY created_at ASC LIMIT 1').get();
    if (fallback) db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(fallback.id);
  }
}

function syncDefaultLocations() {
  const locCount = db.prepare('SELECT COUNT(*) as c FROM locations').get().c;
  if (locCount === 0) {
    const insertLoc = db.prepare('INSERT INTO locations (id, name, description, owner_user_id) VALUES (?, ?, ?, ?)');
    insertLoc.run(uuidv4(), 'Hauptlager', 'Zentrales Lager', null);
  }
}

// Einmalig: sinnvolle Unterkategorien für Veranstaltungstechnik unter die vorhandenen Oberkategorien legen
const DEFAULT_SUBCATEGORIES = {
  'Adapter': ['HDMI / DisplayPort', 'USB', 'Audio', 'Strom'],
  'Kamera': ['Kamera', 'Objektiv', 'Speicherkarte', 'Zubehör'],
  'Audio': ['Mikrofon', 'Funkstrecke', 'Mischpult', 'Lautsprecher', 'Kopfhörer', 'Audio-Interface'],
  'Beleuchtung': ['Scheinwerfer', 'LED-Panel', 'Zubehör'],
  'Stativ': ['Kamerastativ', 'Lichtstativ', 'Mikrofonstativ', 'Gimbal'],
  'Akku / Ladegerät': ['Akku', 'Ladegerät', 'Powerbank']
};
function seedSubcategories() {
  try {
    db.exec('CREATE TABLE IF NOT EXISTS system_flags (key TEXT PRIMARY KEY, value TEXT)');
    db.exec(`CREATE TABLE IF NOT EXISTS feedback_items (
      id TEXT PRIMARY KEY, text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
      created_by TEXT, created_by_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      done_by_name TEXT, done_at DATETIME)`);
    db.exec(`CREATE TABLE IF NOT EXISTS feedback_notes (id TEXT PRIMARY KEY, feedback_id TEXT NOT NULL, text TEXT NOT NULL, author_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    db.exec('CREATE TABLE IF NOT EXISTS feedback_votes (feedback_id TEXT NOT NULL, user_id TEXT NOT NULL, PRIMARY KEY (feedback_id, user_id))');
    // seit 3.410.48: Bilder und Screenshots an Tickets (Dateien liegen in data/feedback)
    db.exec('CREATE TABLE IF NOT EXISTS feedback_files (id TEXT PRIMARY KEY, feedback_id TEXT NOT NULL, name TEXT, ext TEXT NOT NULL, size INTEGER, created_by TEXT, created_by_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
    db.exec('CREATE INDEX IF NOT EXISTS idx_feedback_files_fb ON feedback_files(feedback_id)');
    ['number INTEGER', "status TEXT DEFAULT 'open'", 'details TEXT'].forEach(c => { try { db.exec('ALTER TABLE feedback_items ADD COLUMN ' + c); } catch (e) {} });
    try { // Ticket-Nummern + Status für bestehende Einträge
      db.prepare("SELECT rowid AS r FROM feedback_items WHERE number IS NULL AND COALESCE(status, 'open') != 'idea' ORDER BY created_at, rowid").all().forEach(x => db.prepare('UPDATE feedback_items SET number = (SELECT COALESCE(MAX(number), 0) + 1 FROM feedback_items) WHERE rowid = ?').run(x.r));
      db.exec("UPDATE feedback_items SET status = 'done' WHERE done = 1 AND (status IS NULL OR status = 'open')");
    } catch (e) {}
    try { db.exec('ALTER TABLE feedback_items ADD COLUMN assigned_to TEXT'); } catch (e) {} // Nutzer, dem der Punkt als Aufgabe zugewiesen ist
    try { db.exec('ALTER TABLE feedback_items ADD COLUMN priority INTEGER DEFAULT 1'); } catch (e) {} // 0 niedrig · 1 mittel · 2 hoch
    try { // Ideenwand: einmalig ein paar Startideen
      if (!db.prepare("SELECT 1 FROM system_flags WHERE key = 'ideas_seeded_1'").get()) {
        const ins = db.prepare("INSERT INTO feedback_items (id, text, details, status, priority, created_by_name) VALUES (?, ?, ?, 'idea', 1, 'TechWaWi')");
        [
          ['Dynamische Dashboard-Widgets', 'Widgets frei auf der Übersicht platzieren und in der Größe ziehen, eigene Widgets mit Filter bauen (z. B. „Kamera-Equipment unterwegs“), mehrere Dashboards pro Nutzer.'],
          ['Prüffristen & Wartung (DGUV V3)', 'Prüfintervall pro Artikel, Prüfprotokoll, Erinnerung vor Ablauf, abgelaufene Geräte nicht ausbuchbar.'],
          ['Inventur', 'Alles scannen, danach Soll/Ist-Abgleich: Was fehlt, was steht am falschen Lagerort?'],
          ['Benachrichtigungen per E-Mail / Push', 'Überfällige Rückgaben, Projekt startet morgen und ist nicht gepackt, zugewiesenes Ticket, fällige Prüfung.'],
          ['Übergabe mit Unterschrift am iPad', 'Übergabe- und Rücknahmebestätigung mit Zustand und Kundenunterschrift als PDF.'],
          ['Verbrauchsmaterial mit Bestand', 'Gaffer, Batterien & Co. mit Menge und Mindestbestand statt nur als Material im Projekt.'],
          ['Belegungsplan pro Gerät', 'Zeitleiste: wann ist welches Gerät in welchem Projekt gebucht?']
        ].forEach(([t, d]) => ins.run(uuidv4(), t, d));
        db.prepare("INSERT INTO system_flags (key, value) VALUES ('ideas_seeded_1', '1')").run();
      }
    } catch (e) {}
    if (db.prepare("SELECT 1 FROM system_flags WHERE key = 'subcategories_seeded'").get()) return;
    const ins = db.prepare('INSERT INTO categories (id, name, icon, color, parent_id) VALUES (?, ?, ?, ?, ?)');
    for (const [parentName, subs] of Object.entries(DEFAULT_SUBCATEGORIES)) {
      const p = db.prepare('SELECT * FROM categories WHERE name = ? AND parent_id IS NULL').get(parentName);
      if (!p) continue;
      for (const n of subs) {
        if (db.prepare('SELECT 1 FROM categories WHERE name = ? AND parent_id = ?').get(n, p.id)) continue;
        ins.run(uuidv4(), n, p.icon, p.color, p.id);
      }
    }
    db.prepare("INSERT INTO system_flags (key, value) VALUES ('subcategories_seeded', '1')").run();
  } catch (e) { console.error('[Kategorien] Unterkategorien konnten nicht angelegt werden:', e.message); }
}

function seedCategories() {
  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  if (catCount === 0) {
    const insertCat = db.prepare('INSERT INTO categories (id, name, icon, color) VALUES (?, ?, ?, ?)');
    insertCat.run(uuidv4(), 'Kamera', 'camera', '#ec4899');
    insertCat.run(uuidv4(), 'Adapter', 'refresh', '#10b981');
    insertCat.run(uuidv4(), 'Audio', 'mic', '#f59e0b');
    insertCat.run(uuidv4(), 'Beleuchtung', 'bulb', '#eab308');
    insertCat.run(uuidv4(), 'Stativ', 'tripod', '#14b8a6');
    insertCat.run(uuidv4(), 'Akku / Ladegerät', 'battery', '#ef4444');
    insertCat.run(uuidv4(), 'Sonstiges', 'box', '#8b5cf6');
  }
}

// Löscht Artikel endgültig und räumt vorher alle Verweise auf (sonst blockiert
// die Fremdschlüssel-Prüfung das Löschen).
// ─── PRODUKTE (Exemplare mit gemeinsamen Stammdaten) ──────────────────────────
// Alle Exemplare eines Produkts (items.product_id) teilen diese Felder; sie bleiben als Kopie an jedem Artikel,
// damit alle bestehenden Abfragen (Listen, Belege, Suche) unverändert funktionieren. Pro Exemplar bleiben:
// Seriennummer, QR-Code, Zustand, Lagerort, Case, Ausleihe, Beschreibung/Notiz, Zubehör, Kennzeichnung.
const PRODUCT_SHARED = ['name', 'category_id', 'manufacturer', 'model', 'ean', 'specs_json', 'specs_source', 'image_path', 'images_json', 'spec_ref_url',
  'price_day_cents', 'price_weekend_cents', 'price_week_cents', 'replacement_cents', 'deposit_cents', 'purchase_cents', 'life_years', 'weight_kg', 'watts']; // „rentable“ gilt seit 3.49 je Exemplar
function sharedCols() { const have = new Set(db.prepare('PRAGMA table_info(items)').all().map(c => c.name)); return PRODUCT_SHARED.filter(c => have.has(c)); }
// Übernimmt die gemeinsamen Felder dieses Artikels auf alle anderen Exemplare seines Produkts
function syncProduct(itemId) {
  getDb();
  const it = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId);
  if (!it || !it.product_id) return 0;
  const cols = sharedCols();
  return db.prepare(`UPDATE items SET ${cols.map(c => c + ' = ?').join(', ')} WHERE product_id = ? AND id != ?`).run(...cols.map(c => it[c]), it.product_id, it.id).changes;
}
const productKey = i => { const m = String(i.model || '').trim(); const base = String(i.name || '').trim().replace(/\s+(#|Nr\.?\s*)?\d+$/i, '').trim() || String(i.name || '').trim(); return (m ? `m:${String(i.manufacturer || '').trim()}|${m}` : `n:${base}`).toLowerCase(); };
// Einmalige Übernahme bestehender Artikel: bisher gruppierte Exemplare („Mic 1“, „Mic 2“) werden ein Produkt „Mic“,
// die Nummer wird zur Kennzeichnung („Nr. 2“). Artikel ohne product_id bekommen jeweils ein eigenes Produkt.
function migrateProducts() {
  getDb();
  const flag = db.prepare("SELECT 1 FROM system_flags WHERE key = 'products_v1'").get();
  const rows = db.prepare('SELECT * FROM items WHERE product_id IS NULL OR product_id = \'\'').all();
  if (flag && !rows.length) return 0;
  const { v4: uuid } = require('uuid');
  const cols = sharedCols();
  const baseOf = n => String(n || '').trim().replace(/\s+(#|Nr\.?\s*)?\d+$/i, '').trim() || String(n || '').trim();
  const upd = db.transaction(() => {
    const groups = new Map();
    rows.forEach(i => { const k = productKey(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
    groups.forEach(list => {
      list.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      const pid = uuid();
      const donor = list.find(i => i.specs_json) || list.find(i => i.images_json || i.image_path) || list[0];
      const filled = v => v !== null && v !== undefined && v !== '';
      const val = c => filled(donor[c]) ? donor[c] : (list.find(i => filled(i[c])) || {})[c] ?? null;
      const bundle = ['specs_json', 'specs_source', 'image_path', 'images_json', 'spec_ref_url'];
      const sameNames = new Set(list.map(i => String(i.name).trim().toLowerCase())).size === 1;
      const name = list.length > 1 && !sameNames ? baseOf(donor.name) : donor.name;
      list.forEach(i => {
        const vals = cols.map(c => c === 'name' ? name : bundle.includes(c) ? donor[c] : val(c));
        const label = list.length > 1 && !i.unit_label && String(i.name).trim() !== name ? (String(i.name).trim().slice(name.length).trim().replace(/^#\s*/, '').replace(/^Nr\.?\s*/i, '')) : null;
        db.prepare(`UPDATE items SET product_id = ?, ${cols.map(c => c + ' = ?').join(', ')}, unit_label = COALESCE(unit_label, ?) WHERE id = ?`)
          .run(pid, ...vals, label ? 'Nr. ' + label : null, i.id);
      });
    });
    db.prepare("INSERT OR REPLACE INTO system_flags (key, value) VALUES ('products_v1', '1')").run();
  });
  upd();
  return rows.length;
}

// Artikel im Case haben immer den Lagerort des Cases (nur wenn das Case einen hat)
function applyCaseLocation(caseId) {
  getDb();
  if (!caseId) return 0;
  const c = db.prepare('SELECT location_id FROM cases WHERE id = ?').get(caseId);
  if (!c || !c.location_id) return 0;
  return db.prepare('UPDATE items SET location_id = ? WHERE case_id = ? AND (location_id IS NULL OR location_id != ?)').run(c.location_id, caseId, c.location_id).changes;
}
// Einmalig: Cases ohne Lagerort bekommen den häufigsten Lagerort ihrer Artikel
function migrateCaseLocations() {
  getDb();
  if (db.prepare("SELECT 1 FROM system_flags WHERE key = 'case_location_v1'").get()) return 0;
  let n = 0;
  db.prepare('SELECT id FROM cases WHERE location_id IS NULL').all().forEach(c => {
    const r = db.prepare('SELECT location_id, COUNT(*) n FROM items WHERE case_id = ? AND deleted_at IS NULL AND location_id IS NOT NULL GROUP BY location_id ORDER BY n DESC LIMIT 1').get(c.id);
    if (r) { db.prepare('UPDATE cases SET location_id = ? WHERE id = ?').run(r.location_id, c.id); n++; }
  });
  db.prepare("INSERT OR REPLACE INTO system_flags (key, value) VALUES ('case_location_v1', '1')").run();
  return n;
}

function purgeItems(ids) {
  if (!ids || ids.length === 0) return 0;
  const ph = ids.map(() => '?').join(',');
  const run = db.transaction(() => {
    db.prepare(`UPDATE checkouts SET item_id = NULL WHERE item_id IN (${ph})`).run(...ids);
    db.prepare(`DELETE FROM project_items WHERE item_id IN (${ph})`).run(...ids);
    db.prepare(`DELETE FROM reservations WHERE item_id IN (${ph})`).run(...ids);
    db.prepare(`DELETE FROM spec_suggestions WHERE item_id IN (${ph})`).run(...ids);
    try {
      // Dokumente gelten für alle Exemplare eines Produkts: beim endgültigen Löschen wandern sie zu einem verbleibenden Exemplar
      const gk = i => { const m = String(i.model || '').trim(); const base = String(i.name || '').trim().replace(/\s+(#|Nr\.?\s*)?\d+$/i, '').trim() || String(i.name || '').trim(); return (m ? `m:${String(i.manufacturer || '').trim()}|${m}` : `n:${base}`).toLowerCase(); };
      const all = db.prepare('SELECT id, name, manufacturer, model FROM items').all();
      const gone = new Set(ids);
      db.prepare(`SELECT id, item_id FROM item_docs WHERE item_id IN (${ph})`).all(...ids).forEach(doc => {
        const me = all.find(x => x.id === doc.item_id); if (!me) return;
        const sib = all.find(x => !gone.has(x.id) && gk(x) === gk(me));
        if (sib) db.prepare('UPDATE item_docs SET item_id = ? WHERE id = ?').run(sib.id, doc.id);
      });
      db.prepare(`SELECT file_path FROM item_docs WHERE item_id IN (${ph}) AND file_path IS NOT NULL`).all(...ids).forEach(r => {
        try { require('fs').unlinkSync(require('path').join(__dirname, 'public', r.file_path)); } catch (e) {}
      });
      db.prepare(`DELETE FROM item_docs WHERE item_id IN (${ph})`).run(...ids);
      db.prepare(`DELETE FROM change_log WHERE item_id IN (${ph})`).run(...ids);
    } catch (e) {}
    return db.prepare(`DELETE FROM items WHERE id IN (${ph})`).run(...ids).changes;
  });
  return run();
}

// Alles, was nur zu diesem Projekt gehört, samt Personen, Badges und Freigabelinks (seit 3.411.23). Bewusst nicht dabei: Belege, Verträge, Übergaben,
// Arbeitszeiten, Kosten, Werkstatt und der Verlauf der Geräte. Offene Ausgaben bleiben, solange das Gerät nicht zurück ist.
function wipeProjectData(db, where, args = []) {
  const run = sql => { try { return db.prepare(sql).run(...args).changes; } catch (e) { return 0; /* Tabelle fehlt */ } }; let n = 0;
  [['event_group_zones', 'group_id', 'event_groups'], ['event_group_files', 'group_id', 'event_groups'], ['event_meal_groups', 'meal_id', 'event_meals'], ['event_shift_persons', 'shift_id', 'event_shifts']].forEach(([t, c, p]) => { n += run(`DELETE FROM ${t} WHERE ${c} IN (SELECT id FROM ${p} WHERE ${where})`); });
  ['event_scans', 'event_passes', 'event_persons', 'event_shifts', 'event_meals', 'event_groups', 'event_zones', 'event_settings', 'adv_acts', 'cater_items', 'cater_cfg', 'project_cable_plan', 'project_shares', 'project_modules', 'project_tasks', 'schedule_items', 'project_weather', 'wind_log', 'project_power', 'project_safety', 'live_log', 'live_count', 'live_counter', 'patch_channels', 'patch_links', 'signal_links', 'stage_timer', 'load_plan', 'load_vehicles', 'load_done', 'plaus_ok'].forEach(t => { n += run(`DELETE FROM ${t} WHERE ${where}`); });
  n += run(`DELETE FROM event_loans WHERE back_at IS NOT NULL AND ${where}`); return n;
}
// Reste von Projekten, die früher endgültig gelöscht wurden. Läuft beim Start, wenn alle Tabellen da sind.
function cleanOrphans() { const db = getDb(); return db.transaction(() => wipeProjectData(db, 'project_id IS NOT NULL AND project_id NOT IN (SELECT id FROM projects)'))(); }

function purgeProjects(ids) {
  if (!ids || ids.length === 0) return 0;
  const ph = ids.map(() => '?').join(',');
  const run = db.transaction(() => {
    db.prepare(`DELETE FROM project_items WHERE project_id IN (${ph})`).run(...ids);
    try {
      db.prepare(`SELECT file_path FROM project_entries WHERE project_id IN (${ph}) AND file_path IS NOT NULL`).all(...ids).forEach(r => {
        try { require('fs').unlinkSync(require('path').join(__dirname, 'public', r.file_path)); } catch (e) {}
      });
    } catch (e) {}
    db.prepare(`DELETE FROM project_entries WHERE project_id IN (${ph})`).run(...ids);
    db.prepare(`DELETE FROM project_plans WHERE project_id IN (${ph})`).run(...ids);
    try { db.prepare(`SELECT file FROM project_expenses WHERE file IS NOT NULL AND project_id IN (${ph})`).all(...ids).forEach(r => require('./expenses').unlink(r.file)); db.prepare(`DELETE FROM project_expenses WHERE project_id IN (${ph})`).run(...ids); } catch (e) { /* Tabelle fehlt noch */ }
    wipeProjectData(db, `project_id IN (${ph})`, ids);
    db.prepare(`UPDATE events SET project_id = NULL WHERE project_id IN (${ph})`).run(...ids);
    return db.prepare(`DELETE FROM projects WHERE id IN (${ph})`).run(...ids).changes;
  });
  return run();
}

function cleanupExpiredTrash() {
  try {
    const expiredItems = db.prepare(`
      SELECT id FROM items
      WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')
    `).all().map(i => i.id);
    const removedItems = purgeItems(expiredItems);

    const expiredProjects = db.prepare(`
      SELECT id FROM projects
      WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')
    `).all().map(p => p.id);
    const removedProjects = purgeProjects(expiredProjects);

    try { db.prepare("DELETE FROM billing_trash WHERE deleted_at < datetime('now', '-30 days')").run(); } catch (e) {}

    if (removedItems + removedProjects > 0) {
      console.log(`[Papierkorb] ${removedItems} Artikel und ${removedProjects} Projekte (älter als 30 Tage) automatisch gelöscht.`);
    }
  } catch (err) {
    console.error('[Papierkorb] Fehler bei der automatischen Bereinigung:', err);
  }
}

function archiveExpiredProjects() {
  try {
    const updated = db.prepare(`
      UPDATE projects 
      SET status = 'archived' 
      WHERE status != 'archived' AND deleted_at IS NULL AND end_date < date('now', '-30 days')
    `).run();

    if (updated.changes > 0) {
      console.log(`[Projekte] ${updated.changes} beendete Projekte (> 30 Tage nach Enddatum) wurden ins Archiv verschoben.`);
    }
  } catch (err) {
    console.error('[Projekte Archive Fehler]', err);
  }
}

function closeDb() {
  if (db) {
    try {
      db.close();
    } catch (e) {
      console.error('Fehler beim Schließen der Datenbank:', e);
    }
    db = null;
  }
}

function runMaintenance() {
  getDb();
  cleanupExpiredTrash();
  archiveExpiredProjects();
}

module.exports = {
  getDb,
  closeDb,
  archiveExpiredProjects,
  cleanupExpiredTrash,
  runMaintenance,
  applyCaseLocation, migrateCaseLocations, syncProduct, migrateProducts, productKey, sharedCols: () => { getDb(); return sharedCols(); },
  purgeItems: (ids) => { getDb(); return purgeItems(ids); },
  cleanOrphans,
  purgeProjects: (ids) => { getDb(); return purgeProjects(ids); }
};
