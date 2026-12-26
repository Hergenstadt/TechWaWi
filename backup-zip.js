// Baut das Sicherungs-ZIP. Läuft in einem eigenen Thread (worker_threads), damit der Server dabei nicht stillsteht.
// Wird von backup.js gestartet; ohne Thread-Unterstützung ruft backup.js build() direkt auf.
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
let wt = null; try { wt = require('worker_threads'); } catch (e) {}

function dirSize(dir, skip) {
  let n = 0;
  try { fs.readdirSync(dir, { withFileTypes: true }).forEach(e => { const f = path.join(dir, e.name); if (skip.test(f)) return; n += e.isDirectory() ? dirSize(f, skip) : fs.statSync(f).size; }); } catch (err) {}
  return n;
}

// w: { root, snap, destPath, dirs, skipSrc, maxBytes, withFiles, settingsPath, version }
function build(w) {
  const skip = new RegExp(w.skipSrc), warn = [];
  const zip = new AdmZip();
  zip.addLocalFile(w.snap, '', 'wawi.db');
  try { fs.unlinkSync(w.snap); } catch (e) {}
  let files = 0;
  if (w.withFiles) {
    w.dirs.forEach(d => {
      const abs = path.join(w.root, d);
      if (!fs.existsSync(abs)) return;
      if (d === 'data/files' || d === 'data/studio') {
        const size = dirSize(abs, skip);
        if (size > w.maxBytes) { warn.push(`Dateiablage (${(size / 1073741824).toFixed(1)} GB) ist zu groß für die Sicherung im Archiv und wurde übersprungen. Bitte den Ordner data/files separat sichern.`); return; }
        zip.addLocalFolder(abs, 'files/' + d, (name) => !skip.test(name));
      } else zip.addLocalFolder(abs, 'files/' + d);
      files++;
    });
    if (fs.existsSync(w.settingsPath)) zip.addLocalFile(w.settingsPath, 'files/data');
  }
  try { zip.addFile('backup-info.json', Buffer.from(JSON.stringify({ app: 'TechWaWi', version: w.version, created: new Date().toISOString(), folders: w.withFiles ? w.dirs.filter(d => fs.existsSync(path.join(w.root, d))) : [], dbOnly: !w.withFiles, hint: 'Anleitung: Neue Instanz installieren, als Admin anmelden, Einstellungen > System > Sicherung wiederherstellen.' }, null, 2))); } catch (e) {}
  zip.writeZip(w.destPath);
  // Prüfen: Archiv wieder öffnen, Datenbank und Dateizahl kontrollieren
  let n = 0;
  try { const chk = new AdmZip(w.destPath); n = chk.getEntries().filter(e => e.entryName.startsWith('files/') && !e.isDirectory).length; if (!chk.getEntry('wawi.db')) throw new Error('wawi.db fehlt im Archiv'); }
  catch (e) { try { fs.unlinkSync(w.destPath); } catch (x) {} throw new Error('Die Sicherung ist unvollständig und wurde verworfen: ' + e.message); }
  return { files, n, warn };
}

if (wt && wt.parentPort && wt.workerData && wt.workerData.destPath) {
  try { wt.parentPort.postMessage({ ok: true, res: build(wt.workerData) }); } catch (e) { wt.parentPort.postMessage({ ok: false, error: e.message }); }
}
module.exports = { build };
