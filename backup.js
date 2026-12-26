const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { getDb, closeDb } = require('./database');
const logger = require('./logger');

const BACKUP_DIR = path.join(__dirname, 'data', 'backups');
const DB_PATH = path.join(__dirname, 'data', 'wawi.db');
const SETTINGS_PATH = path.join(__dirname, 'data', 'settings.json');
// Alle Dateien, die Nutzer hochladen oder ablegen: Belege, Projektdateien, Bilder, Dokumente
const FILE_DIRS = ['data/finance', 'data/billing', 'data/documents', 'data/files', 'data/studio', 'data/originals', 'data/feedback', 'public/uploads'];
// In der Dateiablage sind nur die Originale wichtig (Vorschaubilder entstehen von selbst neu, .tmp sind abgebrochene Uploads)
const SKIP_IN_BACKUP = /(^|[\\/])(\.thumbs|\.tmp|tiles)([\\/]|$)/; // tiles = Karten-Cache des Studios, lädt sich selbst nach
const MAX_FILES_IN_ZIP = 1.5 * 1024 * 1024 * 1024; // das Archiv wird im Speicher aufgebaut

// Automatisch erzeugte Sicherungen werden pro Typ auf diese Anzahl begrenzt,
// damit die Festplatte nicht vollläuft. Manuelle Sicherungen bleiben immer erhalten.
const AUTO_BACKUP_LABELS = ['auto-pre-update', 'autonet', 'nightly', 'safety-before-restore'];
const KEEP_AUTO_BACKUPS = 14;

try {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
} catch (e) {
  console.error('Fehler beim Erstellen des Backup-Verzeichnisses:', e);
}

function dirSize(dir) {
  let n = 0;
  try { fs.readdirSync(dir, { withFileTypes: true }).forEach(e => { const f = path.join(dir, e.name); if (SKIP_IN_BACKUP.test(f)) return; n += e.isDirectory() ? dirSize(f) : fs.statSync(f).size; }); } catch (err) {}
  return n;
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
}

/**
 * Erstellt eine konsistente Sicherung über die SQLite-Online-Backup-API.
 */
async function createBackup(label = 'manual', opts = {}) {
  try {
    const base = `wawi-backup-${timestamp()}-${label}`;
    const filename = `${base}.zip`;
    const destPath = path.join(BACKUP_DIR, filename);
    const snap = path.join(BACKUP_DIR, `${base}.snapshot.tmp`);

    // Datenbank konsistent sichern (Online-Backup-API), dann zusammen mit allen Dateien in ein Zip
    const db = getDb();
    if (db && typeof db.backup === 'function') {
      await db.backup(snap);
    } else {
      fs.copyFileSync(DB_PATH, snap);
    }
    // Das ZIP entsteht in einem eigenen Thread, der Server bleibt währenddessen ansprechbar.
    // opts.files === false: nur die Datenbank (für Updates, die Nutzerdateien nie anfassen)
    const job = { root: __dirname, snap, destPath, dirs: FILE_DIRS, skipSrc: SKIP_IN_BACKUP.source, maxBytes: MAX_FILES_IN_ZIP, withFiles: opts.files !== false, settingsPath: SETTINGS_PATH, version: require('./package.json').version };
    const r = await new Promise((resolve, reject) => {
      let w = null;
      try { w = new (require('worker_threads').Worker)(path.join(__dirname, 'backup-zip.js'), { workerData: job }); } catch (e) { w = null; }
      if (!w) { try { return resolve(require('./backup-zip').build(job)); } catch (e) { return reject(e); } }
      w.once('message', m => (m.ok ? resolve(m.res) : reject(new Error(m.error))));
      w.once('error', reject);
      w.once('exit', c => { if (c) reject(new Error('Sicherungs-Thread beendet (' + c + ')')); });
    });
    r.warn.forEach(m => logger.warn(m));
    const files = r.files;
    logger.info(`Sicherung geprüft: Datenbank${opts.files === false ? '' : ' und ' + r.n + ' Dateien'} im Archiv`);

    const stats = fs.statSync(destPath);
    logger.info(`${opts.files === false ? 'Datenbank-Sicherung' : 'Vollsicherung'} erstellt: ${filename} (${(stats.size / 1048576).toFixed(1)} MB${opts.files === false ? '' : ', ' + files + ' Ordner mit Dateien'})`);
    pruneAutoBackups();

    return {
      filename,
      path: destPath,
      size: stats.size,
      createdAt: new Date().toISOString()
    };
  } catch (err) {
    logger.error('Fehler bei der Erstellung der Sicherung', err);
    throw err;
  }
}

// Aufbewahrung (seit 3.7), getrennt für lokal und Netzwerk: days = so lange behalten (0 = unbegrenzt),
// max = höchstens so viele (die ältesten werden überschrieben, 0 = unbegrenzt). Die neueste Sicherung bleibt immer.
let policyProvider = () => ({ local: { days: 0, max: KEEP_AUTO_BACKUPS }, network: { days: 0, max: 0 } });
function setPolicyProvider(fn) { policyProvider = fn; }

// files: [{ filename, mtime }] ; liefert die zu löschenden Einträge
function expired(files, { days, max }, now = Date.now()) {
  const sorted = [...files].sort((a, b) => b.mtime - a.mtime);
  return sorted.filter((f, i) => i > 0 && ((max > 0 && i >= max) || (days > 0 && now - f.mtime.getTime() > days * 86400000)));
}

const isAuto = (name) => AUTO_BACKUP_LABELS.some(label => new RegExp(`-${label}\\.(db|zip)$`).test(name) || name.includes(`wawi-${label}-`));

/**
 * Entfernt alte automatische Sicherungen auf dem Server (manuelle Sicherungen bleiben immer erhalten).
 */
function pruneAutoBackups() {
  let removed = 0;
  try {
    expired(listBackups().filter(f => isAuto(f.filename)), policyProvider().local).forEach(f => {
      try {
        fs.unlinkSync(path.join(BACKUP_DIR, f.filename));
        removed++;
        logger.info(`Alte automatische Sicherung entfernt: ${f.filename}`);
      } catch (e) { /* ignorieren */ }
    });
  } catch (e) {
    logger.warn('Aufräumen alter Sicherungen fehlgeschlagen', e.message);
  }
  return removed;
}

// Netzwerkpfad: nur eigene automatische Sicherungen (…-autonet.db) werden angefasst, nie fremde Dateien
function pruneNetworkBackups(networkPath) {
  let removed = 0;
  try {
    if (!networkPath || !fs.existsSync(networkPath)) return 0;
    const files = fs.readdirSync(networkPath).filter(f => /^wawi-backup-.*-autonet\.(db|zip)$/.test(f))
      .map(f => ({ filename: f, mtime: fs.statSync(path.join(networkPath, f)).mtime }));
    expired(files, policyProvider().network).forEach(f => {
      try { fs.unlinkSync(path.join(networkPath, f.filename)); removed++; logger.info(`Alte Netzwerk-Sicherung entfernt: ${f.filename}`); } catch (e) { /* ignorieren */ }
    });
  } catch (e) {
    logger.warn('Aufräumen der Netzwerk-Sicherungen fehlgeschlagen', e.message);
  }
  return removed;
}

function networkBackupCount(networkPath) {
  try { return networkPath && fs.existsSync(networkPath) ? fs.readdirSync(networkPath).filter(f => /^wawi-backup-.*-autonet\.(db|zip)$/.test(f)).length : 0; } catch (e) { return 0; }
}

/**
 * Listet alle Sicherungen in data/backups/ (neueste zuerst).
 */
function listBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    return fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.db') || f.endsWith('.sqlite') || f.endsWith('.zip'))
      .map(f => {
        const stats = fs.statSync(path.join(BACKUP_DIR, f));
        return { filename: f, size: stats.size, mtime: stats.mtime };
      })
      .sort((a, b) => b.mtime - a.mtime);
  } catch (err) {
    logger.error('Fehler beim Auflisten der Backups', err);
    return [];
  }
}

/**
 * Prüft, ob eine Datei wirklich eine SQLite-Datenbank ist.
 */
function isSqliteFile(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    return buf.toString('utf8', 0, 15) === 'SQLite format 3';
  } catch (e) {
    return false;
  }
}

/**
 * Stellt die Datenbank aus einer Sicherung wieder her.
 * Vorher wird automatisch eine Sicherheitskopie des aktuellen Stands angelegt.
 */
async function restoreBackup(backupFilePath) {
  if (!fs.existsSync(backupFilePath)) {
    throw new Error('Backup-Datei nicht gefunden');
  }
  if (isZipFile(backupFilePath)) return restoreFull(backupFilePath);
  if (!isSqliteFile(backupFilePath)) {
    throw new Error('Die Datei ist keine gültige SQLite-Datenbank.');
  }

  try {
    // 1. Sicherheitskopie des aktuellen Stands (konsistent über die Backup-API)
    const safety = await createBackup('safety-before-restore');
    logger.info(`Sicherheitskopie vor Wiederherstellung erstellt: ${safety.filename}`);

    // 2. Aktuelle Verbindung schließen
    closeDb();

    // 3. Reste des Write-Ahead-Logs entfernen, damit sie die neue Datei nicht überlagern
    ['-wal', '-shm'].forEach(suffix => {
      try { fs.unlinkSync(DB_PATH + suffix); } catch (e) { /* nicht vorhanden */ }
    });

    // 4. Sicherung einspielen und neu öffnen (Schema-Migrationen laufen automatisch)
    fs.copyFileSync(backupFilePath, DB_PATH);
    getDb();
    logger.info(`Datenbank erfolgreich wiederhergestellt aus ${path.basename(backupFilePath)}`);
    return true;
  } catch (err) {
    logger.error('Fehler beim Wiederherstellen des Backups', err);
    // Sicherstellen, dass die Anwendung wieder eine Verbindung hat
    try { getDb(); } catch (e) { /* ignorieren */ }
    throw err;
  }
}

// Am Inhalt erkennen (Uploads haben oft keine Endung)
function isZipFile(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r'); const buf = Buffer.alloc(4); fs.readSync(fd, buf, 0, 4, 0); fs.closeSync(fd);
    return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  } catch (e) { return false; }
}

// Vollsicherung einspielen: Datenbank, dann alle Dateien (gleichnamige werden überschrieben, nichts gelöscht)
async function restoreFull(zipPath) {
  let zip;
  try { zip = new AdmZip(zipPath); } catch (e) { throw new Error('Die Datei ist kein gültiges Backup-Archiv.'); }
  const dbEntry = zip.getEntry('wawi.db');
  if (!dbEntry) throw new Error('Im Backup fehlt die Datenbank (wawi.db).');
  const tmpDb = path.join(BACKUP_DIR, '.restore-tmp.db');
  fs.writeFileSync(tmpDb, dbEntry.getData());
  if (!isSqliteFile(tmpDb)) { try { fs.unlinkSync(tmpDb); } catch (e) {} throw new Error('Die Datenbank im Backup ist ungültig.'); }

  try {
    const safety = await createBackup('safety-before-restore');
    logger.info(`Sicherheitskopie vor Wiederherstellung erstellt: ${safety.filename}`);
    closeDb();
    ['-wal', '-shm'].forEach(suffix => { try { fs.unlinkSync(DB_PATH + suffix); } catch (e) { /* nicht vorhanden */ } });
    fs.copyFileSync(tmpDb, DB_PATH);
    fs.unlinkSync(tmpDb);

    // Dateien zurückspielen – nur in die bekannten Ordner, Pfade außerhalb werden abgelehnt
    const root = path.resolve(__dirname);
    let restored = 0;
    zip.getEntries().filter(e => !e.isDirectory && e.entryName.startsWith('files/')).forEach(e => {
      const rel = e.entryName.slice('files/'.length);
      const allowed = rel === 'data/settings.json' || FILE_DIRS.some(d => rel.startsWith(d + '/'));
      if (!allowed) return;
      const dest = path.resolve(root, rel);
      if (!dest.startsWith(root + path.sep)) return;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, e.getData());
      restored++;
    });
    getDb();
    logger.info(`Vollständig wiederhergestellt aus ${path.basename(zipPath)} (${restored} Dateien)`);
    return true;
  } catch (err) {
    logger.error('Fehler beim Wiederherstellen des Backups', err);
    try { getDb(); } catch (e) { /* ignorieren */ }
    throw err;
  }
}

/**
 * Erstellt einen CSV-Export aller Artikel (Excel-kompatibel, Semikolon, UTF-8 mit BOM).
 */
function generateCsvExport() {
  const db = getDb();

  const items = db.prepare(`
    SELECT
      i.id, i.name, i.qr_code, i.serial_number, i.description, i.condition,
      i.is_fixed_installed, i.installed_location,
      i.created_at, i.checked_out_at,
      cat.name AS category_name, cat.icon AS category_icon,
      c.name AS case_name,
      loc.name AS location_name,
      u.name AS user_name
    FROM items i
    LEFT JOIN categories cat ON i.category_id = cat.id
    LEFT JOIN cases c ON i.case_id = c.id
    LEFT JOIN locations loc ON i.location_id = loc.id
    LEFT JOIN users u ON i.checked_out_by = u.id
    WHERE i.deleted_at IS NULL
    ORDER BY i.name COLLATE NOCASE ASC
  `).all();

  const escapeCsv = (str) => {
    if (str === null || str === undefined) return '""';
    // Schutz gegen Formel-Injektion in Excel (=, +, @, - am Zellanfang)
    let v = String(str);
    if (/^[=+@\t\r]/.test(v) || /^-[^\d]/.test(v)) v = "'" + v;
    return `"${v.replace(/"/g, '""')}"`;
  };

  const headers = [
    'ID', 'Name', 'Kategorie', 'QR-Code', 'Seriennummer', 'Zustand', 'Status',
    'Ausgeliehen an', 'Ausgeliehen am', 'Case', 'Lagerort', 'Einbauort', 'Beschreibung', 'Erstellt am'
  ];

  const rows = items.map(item => {
    const category = item.category_name ? `${item.category_icon || ''} ${item.category_name}`.trim() : 'Ohne Kategorie';
    let status = 'Verfügbar';
    if (item.is_fixed_installed) status = 'Fest verbaut';
    else if (item.user_name) status = 'Ausgeliehen';

    return [
      item.id, item.name, category, item.qr_code, item.serial_number, item.condition, status,
      item.user_name || '', item.checked_out_at || '', item.case_name || '', item.location_name || '',
      item.is_fixed_installed ? (item.installed_location || '') : '', item.description || '', item.created_at || ''
    ].map(escapeCsv).join(';');
  });

  return '﻿' + headers.join(';') + '\n' + rows.join('\n');
}

/**
 * Erstellt eine Sicherung und kopiert sie auf einen Netzwerkpfad.
 */
async function createNetworkBackup(networkPath) {
  if (!networkPath) throw new Error('Kein Netzwerkpfad konfiguriert');

  if (!fs.existsSync(networkPath)) {
    fs.mkdirSync(networkPath, { recursive: true });
  }

  const backupInfo = await createBackup('autonet');
  const destFile = path.join(networkPath, backupInfo.filename);
  fs.copyFileSync(backupInfo.path, destFile);
  logger.info(`[AutoBackup] Netzwerk-Backup erstellt: ${destFile}`);
  pruneNetworkBackups(networkPath);

  return { ...backupInfo, networkDestination: destFile };
}

module.exports = {
  createBackup,
  createNetworkBackup,
  pruneAutoBackups,
  pruneNetworkBackups,
  networkBackupCount,
  setPolicyProvider,
  expired,
  listBackups,
  restoreBackup,
  isSqliteFile,
  generateCsvExport,
  BACKUP_DIR
};
