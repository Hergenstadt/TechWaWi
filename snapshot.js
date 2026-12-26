// Code-Sicherungen und Neustart (seit 3.88)
// • Vor jedem Update wird der aktuelle Programmcode (ohne Daten, Uploads, node_modules) als ZIP in ./versions gelegt.
// • Mit "bash wawi.sh rollback" lässt sich die letzte Version per Kommandozeile wiederherstellen.
// • Ohne PM2/systemd startet der Server nach einem Update selbst neu.

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const AdmZip = require('adm-zip');

const ROOT = __dirname;
const DIR = path.join(ROOT, 'versions');
const KEEP = 6;
// Nie sichern oder überschreiben: Daten, Uploads, Pakete, Sicherungen, Zugangsdaten
const SKIP = [/^data\//, /^node_modules\//, /^versions\//, /^public\/uploads\//, /^\.git\//, /^\.env$/, /\.db(-journal|-wal|-shm)?$/, /\.DS_Store$/, /^wawi-update.*\.zip$/];
const skip = (rel) => SKIP.some(re => re.test(rel));

function version() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || 'unbekannt'; } catch (e) { return 'unbekannt'; }
}

function walk(dir, rel, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    const r = rel ? rel + '/' + d.name : d.name;
    if (skip(r) || skip(r + '/')) return;
    if (d.isDirectory()) walk(path.join(dir, d.name), r, out);
    else if (d.isFile()) out.push(r);
  });
  return out;
}

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

// Sichert den laufenden Programmcode. Liefert den Pfad der ZIP.
function createSnapshot() {
  fs.mkdirSync(DIR, { recursive: true });
  const zip = new AdmZip();
  walk(ROOT, '', []).forEach(rel => {
    const dir = path.posix.dirname(rel);
    zip.addLocalFile(path.join(ROOT, rel), dir === '.' ? '' : dir);
  });
  const file = path.join(DIR, `wawi-${version()}-${stamp()}.zip`);
  zip.writeZip(file);
  prune();
  return file;
}

function listSnapshots() {
  try {
    return fs.readdirSync(DIR).filter(n => /^wawi-.*\.zip$/.test(n)).sort().reverse().map(n => ({ name: n, file: path.join(DIR, n) }));
  } catch (e) { return []; }
}

function prune() {
  listSnapshots().slice(KEEP).forEach(s => { try { fs.unlinkSync(s.file); } catch (e) {} });
}

// Läuft der Server unter PM2 oder systemd? Dann übernimmt dieser den Neustart.
const supervised = () => !!(process.env.pm_id || process.env.INVOCATION_ID);

// Beendet den Server. Ohne Aufpasser (PM2/systemd) wird vorher ein neuer Start eingeplant.
// Der Start läuft über wawi.sh guard: scheitert er, wird automatisch die vorige Version hergestellt.
function restartSelf(logger) {
  if (supervised()) {
    logger.info('[Update] Server wird für den automatischen Neustart beendet (PM2 / systemd).');
    return setTimeout(() => process.exit(0), 300);
  }
  try {
    const sh = path.join(ROOT, 'wawi.sh');
    const log = path.join(ROOT, 'data', 'server.log');
    fs.mkdirSync(path.dirname(log), { recursive: true });
    const out = fs.openSync(log, 'a');
    const child = fs.existsSync(sh)
      ? spawn('bash', ['-c', 'sleep 1; exec bash "$0" guard', sh], { cwd: ROOT, detached: true, stdio: ['ignore', out, out], env: process.env })
      : spawn('bash', ['-c', 'sleep 1; exec node server.js'], { cwd: ROOT, detached: true, stdio: ['ignore', out, out], env: process.env });
    child.unref();
    logger.info('[Update] Neustart eingeplant, Server wird beendet.');
  } catch (e) {
    logger.error('[Update] Selbstneustart nicht möglich – bitte "bash wawi.sh restart" ausführen.', e.message);
  }
  setTimeout(() => process.exit(0), 300);
}

module.exports = { createSnapshot, listSnapshots, restartSelf, skip, version };
