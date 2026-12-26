// ═══════════════════════════════════════════════════════════════════════════════
// Rechte pro Tab (seit 3.4): Rollen × Tabs mit den Stufen keine (0) < lesen (1) < bearbeiten (2).
// Nutzer haben eine oder mehrere Rollen, je Tab gilt die höchste Stufe. Admins haben immer alles.
// Geprüft wird serverseitig bei jedem Request (Änderungen wirken sofort, ohne neue Anmeldung).
// ═══════════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const TABS = [
  ['dashboard', 'Übersicht'], ['items', 'Artikel'], ['cases', 'Cases'], ['cables', 'Kabel & Material'], ['projects', 'Projekte'], ['calendar', 'Kalender'], ['files', 'Dateien'],
  ['documents', 'Belege'], ['customers', 'Kunden'], ['prices', 'Preisliste'], ['billing-stats', 'Statistik'], ['finances', 'Finanzen'],
  ['scan', 'Scanner'], ['history', 'Verlauf'], ['trash', 'Papierkorb']
].map(([id, label]) => ({ id, label }));
const TAB_IDS = TABS.map(t => t.id);
const BILLING_TABS = ['documents', 'customers', 'prices', 'billing-stats', 'finances'];

// ─── Schema + Migration ──────────────────────────────────────────────────────
// Bestehende Nutzer behalten ihren Zugriff: Rolle „Standard“ (alle Tabs außer Vermietung/Finanzen auf
// bearbeiten) für alle, Rolle „Rechnungen“ (Vermietung/Finanzen auf bearbeiten) für Nutzer mit altem Rechnungsrecht.
function ensureSchema(db, dbPath) {
  const existed = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='roles'").get();
  if (existed) return;
  const hasUsers = db.prepare('SELECT COUNT(*) c FROM users').get().c > 0;
  if (hasUsers && dbPath) { // Datenbank vorher sichern
    try {
      const dir = path.join(path.dirname(dbPath), 'backups');
      fs.mkdirSync(dir, { recursive: true });
      const ts = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
      db.exec(`VACUUM INTO '${path.join(dir, `wawi-backup-${ts}-pre-rechte.db`).replace(/'/g, "''")}'`);
    } catch (e) { console.error('Sicherung vor Rechte-Migration fehlgeschlagen:', e.message); }
  }
  db.transaction(() => {
    db.exec(`
      CREATE TABLE roles (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE role_perms (role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE, tab TEXT NOT NULL, level INTEGER NOT NULL, PRIMARY KEY (role_id, tab));
      CREATE TABLE user_roles (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE, PRIMARY KEY (user_id, role_id));
    `);
    const std = uuidv4(), inv = uuidv4();
    db.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run(std, 'Standard');
    db.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run(inv, 'Rechnungen');
    const ins = db.prepare('INSERT INTO role_perms (role_id, tab, level) VALUES (?, ?, 2)');
    TAB_IDS.forEach(t => ins.run(BILLING_TABS.includes(t) ? inv : std, t));
    db.prepare('SELECT id, can_invoice FROM users').all().forEach(u => {
      db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').run(u.id, std);
      if (u.can_invoice) db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').run(u.id, inv);
    });
  })();
}

// ─── Effektive Rechte ────────────────────────────────────────────────────────
function effective(db, user) {
  const p = {};
  if (user && user.role === 'admin') { TAB_IDS.forEach(t => { p[t] = 2; }); return p; }
  TAB_IDS.forEach(t => { p[t] = 0; });
  const id = user && (user.userId || user.id);
  if (!id) return p;
  db.prepare(`SELECT rp.tab, MAX(rp.level) level FROM role_perms rp JOIN user_roles ur ON ur.role_id = rp.role_id WHERE ur.user_id = ? GROUP BY rp.tab`)
    .all(id).forEach(r => { if (r.tab in p) p[r.tab] = r.level; });
  return p;
}
const anyBilling = (perms) => BILLING_TABS.some(t => perms[t] >= 1);

// ─── Zuordnung API-Pfad → Tabs (erste passende Regel gilt) ───────────────────
// read/write: Liste von Tabs – es genügt die höchste Stufe aus der Liste.
const SHARED = ['dashboard', 'items', 'cases', 'projects', 'calendar', 'scan'];
const RULES = [
  { re: /^\/billing\/me$/, open: true },
  { re: /^\/time\//, open: true }, // Zeiterfassung: jeder trägt seine eigene Zeit ein, Rechte prüft timetrack.js (seit 3.131)
  { re: /^\/me\//, open: true }, // eigenes Dashboard-Layout (seit 3.57)
  { re: /^\/feedback/, open: true }, // Wünsche & Feedback: jeder angemeldete Nutzer (Löschen nur Admin)
  { re: /^\/billing\/(documents|from-project|projects|availability|quote|reminders)/, read: ['documents', 'customers', 'projects', 'dashboard'], write: ['documents'], readPost: /^\/billing\/(availability|documents\/[^/]+\/check)$/ },
  { re: /^\/billing\/customers/, read: ['customers', 'documents'], write: ['customers', 'documents'] },
  { re: /^\/billing\/prices/, read: ['prices', 'documents', 'items', 'cases'], write: ['prices'] },
  { re: /^\/billing\/stats/, read: ['billing-stats'], write: ['billing-stats'] },
  { re: /^\/billing\/(settings|profiles|logo)/, read: ['documents', 'customers', 'prices', 'billing-stats'], write: ['documents', 'prices'] },
  { re: /^\/billing\//, read: ['documents'], write: ['documents'] },
  { re: /^\/finance\//, read: ['finances'], write: ['finances'] },
  { re: /^\/project-cables\//, read: ['projects', 'cables'], write: ['projects'] },
  { re: /^\/contracts\//, read: ['projects', 'documents'], write: ['projects', 'documents'] },
  { re: /^\/studio\//, read: ['projects'], write: ['projects'] },
  { re: /^\/files/, read: ['files'], write: ['files'], readPost: /^\/files\/(zip|[^/]+\/ticket)$/ },
  { re: /^\/cables/, read: ['cables', 'items', 'projects', 'scan', 'dashboard'], write: ['cables', 'scan'] },
  { re: /^\/repairs(\/[^/]+\/photo)?$/, read: SHARED, write: ['items', 'scan', 'projects'] }, // Schaden melden darf, wer bucht (seit 3.411.12)
  { re: /^\/repairs/, read: SHARED, write: ['items'] },
  { re: /^\/items\/[^/]+\/file/, read: SHARED, write: ['items'] }, // Geräteakte (seit 3.411.29)
  { re: /^\/items\/[^/]+\/links$/, read: SHARED, write: ['items'] }, // Gehört dazu (seit 3.411.14)
  { re: /^\/assistant/, read: ['projects'], write: ['projects'] }, // Projekt-Assistent (seit 3.411.34)
  { re: /^\/plaus/, read: SHARED, write: ['items', 'projects'] }, // Regeln für „Passt das zusammen?“ (seit 3.411.27)
  { re: /^\/sets/, read: SHARED, write: ['items', 'projects'] }, // Sets (seit 3.411.26)
  { re: /^\/checks/, read: SHARED, write: ['items'] }, // Prüffristen (seit 3.411.13)
  { re: /^\/check-booking$/, read: SHARED, write: ['items'], readPost: /^\/check-booking$/ },
  { re: /^\/items\/[^/]+\/(checkout|return)$/, read: SHARED, write: ['items', 'scan'] },
  { re: /^\/cases\/[^/]+\/(checkout|return)$/, read: SHARED, write: ['cases', 'scan'] },
  { re: /^\/projects\/[^/]+\/return$/, read: SHARED, write: ['projects', 'scan'] },
  { re: /^\/projects\/[^/]+\/entries\/[^/]+\/state$/, read: SHARED, write: ['projects', 'scan'] }, // freie Position packen/zurück (seit 3.411.9)
  { re: /^\/items/, read: SHARED, write: ['items', 'cases'] },
  { re: /^\/products/, read: SHARED, write: ['items'] },
  { re: /^\/cases/, read: SHARED, write: ['cases'] },
  { re: /^\/parts/, read: SHARED, write: ['items', 'cases'] },
  { re: /^\/team(\/|$)/, open: true }, // Team-Kasse: Rechte prüft team.js (seit 3.411.30)
  { re: /^\/expenses\//, open: true }, // eigene Auslagen, Rechte prüft expenses.js (seit 3.411.18)
  { re: /^\/insurance/, read: ['items'], write: ['items'] },
  { re: /^\/guides/, read: SHARED, write: ['items', 'cases'] }, // Kurzanleitungen (seit 3.411.19)
  { re: /^\/tasks/, read: SHARED, write: ['projects'], readPost: /^\/tasks\/[^/]+\/done$/ }, // Eigene Aufgaben abhaken (seit 3.411.16)
  { re: /^\/projects\/[^/]+\/load\/tick$/, read: SHARED, write: ['projects', 'scan'] }, // Laden abhaken (seit 3.411.15)
  { re: /^\/projects\/[^/]+\/patch/, read: ['projects'], write: ['projects'], readPost: /^\/projects\/[^/]+\/patch\/[^/]+\/check$/ }, // Linecheck abhaken (seit 3.411.22)
  { re: /^\/projects\/[^/]+\/signal/, read: ['projects'], write: ['projects'], readPost: /^\/projects\/[^/]+\/signal\/[^/]+\/check$/ }, // gesteckt abhaken (seit 3.411.33)
  { re: /^\/projects\/[^/]+\/timer/, read: ['projects'], write: ['projects'] },
  { re: /^\/projects\/[^/]+\/counter/, read: ['projects'], write: ['projects'] },
  { re: /^\/projects\/[^/]+\/live/, read: ['projects'], write: ['projects'], readPost: /^\/projects\/[^/]+\/live(\/[^/]+\/(done|void))?$/ }, // Tagebuch: schreiben darf, wer das Projekt sieht (seit 3.411.21)
  { re: /^\/projects/, read: SHARED, write: ['projects'] },
  { re: /^\/light-fixtures/, read: SHARED, write: ['projects'] },
  { re: /^\/plan-symbols/, read: SHARED, write: ['projects'] },
  { re: /^\/plans/, read: SHARED, write: ['projects'], readPost: /^\/plans\/[^/]+\/sync$/ },
  { re: /^\/plan-presets/, read: SHARED, write: ['projects'] },
  { re: /^\/assets\/cable-/, read: ['documents', 'billing-stats', 'prices'], write: ['documents', 'billing-stats', 'prices'] },
  { re: /^\/assets\/(cfg|report)/, read: ['billing-stats', 'items', 'prices'], write: ['billing-stats', 'prices'] }, // Bestandswert & Reports (seit 3.330)
  { re: /^\/assets\/item\//, read: ['items', 'prices', 'billing-stats'], write: ['items', 'prices'] },
  { re: /^\/controlling\//, read: ['finances', 'documents', 'billing-stats'], write: ['finances', 'documents'] }, // Projekt-Controlling: nur mit Geld-Rechten (seit 3.288)
  { re: /^\/absences/, read: SHARED, write: ['projects', 'calendar'] }, // Abwesenheiten (seit 3.288)
  { re: /^\/adv\//, read: ['projects'], write: ['projects'] }, // Advancing (seit 3.287)
  { re: /^\/ev\//, read: ['projects'], write: ['projects'], readPost: /^\/ev\/[^/]+\/scan$/ },
  { re: /^\/calendar\//, read: SHARED, write: ['calendar'] },
  { re: /^\/dispo/, read: SHARED, write: ['projects'] }, // Zeitleiste (seit 3.411.28)
  { re: /^\/timeline/, read: SHARED, write: ['calendar'] },
  { re: /^\/reservations/, read: SHARED, write: ['calendar'] },
  { re: /^\/events/, read: SHARED, write: ['calendar', 'projects'] },
  { re: /^\/inventory/, read: ['items', 'scan'], write: ['items', 'scan'], readPost: /^\/inventory\/[^/]+\/scan$/ }, // Inventur (seit 3.411.2)
  { re: /^\/(categories|locations)/, read: TAB_IDS, write: ['items'] },
  { re: /^\/(resolve|specs)/, read: SHARED, write: ['items'] },
  { re: /^\/history/, read: ['history', 'dashboard'], write: ['history'] },
  { re: /^\/(stats|dashboard)/, read: ['dashboard', 'items'], write: ['dashboard'] },
  { re: /^\/trash/, read: ['trash'], write: ['trash'] }
];

function middleware(getDb) {
  return (req, res, next) => {
    if (!req.user) return next(); // Anmeldung prüft eine andere Stelle
    const perms = effective(getDb(), req.user);
    req.perms = perms;
    req.permLevel = (tabs) => Math.max(0, ...tabs.map(t => perms[t] || 0));
    if (req.user.role === 'admin') return next();
    const rule = RULES.find(r => r.re.test(req.path));
    if (!rule || rule.open) return next();
    const readLike = req.method === 'GET' || req.method === 'HEAD' || (req.method === 'POST' && rule.readPost && rule.readPost.test(req.path));
    const need = readLike ? 1 : 2;
    if (req.permLevel(readLike ? rule.read : rule.write) >= need) return next();
    return res.status(403).json({ error: readLike ? 'Für diesen Bereich fehlt dir die Berechtigung.' : 'Dir fehlt die Berechtigung zum Bearbeiten (nur Lesen erlaubt).' });
  };
}

// ─── Rollen-Verwaltung (nur Admin) ───────────────────────────────────────────
function register(app, { getDb, logger, requireAdmin }) {
  const load = (db) => db.prepare('SELECT id, name FROM roles ORDER BY name COLLATE NOCASE').all().map(r => {
    const perms = {};
    TAB_IDS.forEach(t => { perms[t] = 0; });
    db.prepare('SELECT tab, level FROM role_perms WHERE role_id = ?').all(r.id).forEach(p => { if (p.tab in perms) perms[p.tab] = p.level; });
    return { ...r, perms };
  });

  app.get('/api/roles', requireAdmin, (req, res) => res.json({ tabs: TABS, roles: load(getDb()) }));

  // Speichert die komplette Matrix; nicht mehr enthaltene Rollen werden gelöscht. Neue Rollen/Tabs: keine Rechte.
  app.put('/api/roles', requireAdmin, (req, res) => {
    const db = getDb();
    const list = (req.body || {}).roles;
    if (!Array.isArray(list)) return res.status(400).json({ error: 'Ungültige Daten.' });
    const names = new Set();
    for (const r of list) {
      const n = String(r.name || '').trim();
      if (!n) return res.status(400).json({ error: 'Jede Rolle braucht einen Namen.' });
      if (names.has(n.toLowerCase())) return res.status(400).json({ error: `Die Rolle „${n}“ gibt es doppelt.` });
      names.add(n.toLowerCase());
    }
    db.transaction(() => {
      const keep = [];
      for (const r of list) {
        let id = r.id && db.prepare('SELECT id FROM roles WHERE id = ?').get(r.id) ? r.id : null;
        const name = String(r.name).trim();
        if (id) db.prepare('UPDATE roles SET name = ? WHERE id = ?').run(name, id);
        else { id = uuidv4(); db.prepare('INSERT INTO roles (id, name) VALUES (?, ?)').run(id, name); }
        keep.push(id);
        db.prepare('DELETE FROM role_perms WHERE role_id = ?').run(id);
        TAB_IDS.forEach(t => {
          const lv = Math.max(0, Math.min(2, parseInt((r.perms || {})[t], 10) || 0));
          if (lv > 0) db.prepare('INSERT INTO role_perms (role_id, tab, level) VALUES (?, ?, ?)').run(id, t, lv);
        });
      }
      db.prepare('SELECT id FROM roles').all().filter(x => !keep.includes(x.id)).forEach(x => db.prepare('DELETE FROM roles WHERE id = ?').run(x.id));
    })();
    logger.info(`Rollen & Rechte gespeichert durch ${req.user.name}`);
    res.json({ tabs: TABS, roles: load(db) });
  });
}

// Rollen eines Nutzers setzen / lesen (für Nutzerverwaltung)
function setUserRoles(db, userId, roleIds) {
  const valid = (Array.isArray(roleIds) ? roleIds : []).filter(id => db.prepare('SELECT 1 FROM roles WHERE id = ?').get(id));
  db.transaction(() => {
    db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(userId);
    [...new Set(valid)].forEach(id => db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)').run(userId, id));
  })();
}
function userRoleIds(db, userId) {
  return db.prepare('SELECT role_id FROM user_roles WHERE user_id = ?').all(userId).map(r => r.role_id);
}

module.exports = { TABS, TAB_IDS, BILLING_TABS, ensureSchema, effective, anyBilling, middleware, register, setUserRoles, userRoleIds };
