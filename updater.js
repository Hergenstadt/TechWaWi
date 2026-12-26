// ═══════════════════════════════════════════════════════════════════════════════
// Update per Manifest (seit 3.382)
// Ein Paket mit release-manifest.json nennt alle Programmdateien der neuen Version mit SHA-256.
// Es darf ein Delta sein (nur geänderte Dateien + Liste gelöschter). Der Server vergleicht das Manifest mit seiner
// echten Festplatte, nicht mit Versionsnummern: was fehlt, wird vor jeder Änderung gemeldet. Eingespielt wird über
// einen Zwischenordner, mit Prüfsummen und automatischem Zurückrollen. Pakete ohne Manifest laufen wie bisher.
// Wird auch von tools/release.js (Paket bauen) benutzt.
// ═══════════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MANIFEST = 'release-manifest.json';
// Nie anfassen: Daten, Uploads, Pakete, Sicherungen, Zugangsdaten, Entwicklungsordner
const PROTECTED = [/^data\//, /^node_modules\//, /^versions\//, /^release\//, /^public\/uploads\//, /^\.git\//, /^\.env$/, /\.db(-journal|-wal|-shm)?$/, /\.DS_Store$/, /^__MACOSX\//, /(^|\/)\._/, /^wawi-update-.*\.zip$/, /^release-manifest\.json$/];
const isProtected = (rel) => PROTECTED.some(re => re.test(rel));
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const shaFile = (f) => { try { const st = fs.statSync(f); return st.isFile() ? sha(fs.readFileSync(f)) : null; } catch (e) { return null; } };

function walk(root, rel = '', out = []) {
  for (const d of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + d.name : d.name;
    if (isProtected(r) || isProtected(r + '/')) continue;
    if (d.isDirectory()) walk(root, r, out); else if (d.isFile()) out.push(r);
  }
  return out;
}
// Manifest des Programmordners (Entwicklungsseite)
function buildManifest(root, pkg) {
  const files = {};
  for (const rel of walk(root).sort()) { const b = fs.readFileSync(path.join(root, rel)); files[rel] = { h: sha(b), s: b.length }; }
  return { format: 1, name: pkg.name, version: pkg.version, files };
}

// Prüft Manifest gegen die Festplatte. entries: Map Pfad → Buffer-Lieferant aus dem Paket.
// Gibt { need, same, remove, missing, bad } zurück. need = Dateien, die geschrieben werden müssen.
function plan(root, m, getData) {
  const need = [], same = [], missing = [], bad = [];
  for (const [rel, info] of Object.entries(m.files || {})) {
    if (isProtected(rel) || rel.includes('..') || path.isAbsolute(rel)) continue;
    if (shaFile(path.join(root, rel)) === info.h) { same.push(rel); continue; }
    const data = getData(rel);
    if (!data) { missing.push(rel); continue; }
    if (sha(data) !== info.h) { bad.push(rel); continue; }
    need.push(rel);
  }
  const remove = (Array.isArray(m.delete) ? m.delete : []).filter(rel => !isProtected(rel) && !rel.includes('..') && !path.isAbsolute(rel) && !(m.files || {})[rel] && fs.existsSync(path.join(root, rel)));
  return { need, same, remove, missing, bad };
}

// Spielt den Plan ein: erst Zwischenordner, dann Kopie mit Rücksicherung. Bei Fehler wird zurückgerollt.
function apply(root, p, getData, stageRoot, m) {
  const stamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
  const stage = path.join(stageRoot, 'update-' + stamp), oldDir = path.join(stage, 'old');
  const done = [], removed = [];
  try {
    for (const rel of p.need) { const f = path.join(stage, 'new', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, getData(rel)); }
    for (const rel of [...p.need, ...p.remove]) {
      const cur = path.join(root, rel);
      if (fs.existsSync(cur)) { const o = path.join(oldDir, rel); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.copyFileSync(cur, o); }
    }
    for (const rel of p.need) {
      const dst = path.join(root, rel), existed = fs.existsSync(dst);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      const tmp = dst + '.wawi-new'; fs.copyFileSync(path.join(stage, 'new', rel), tmp); fs.renameSync(tmp, dst);
      done.push({ rel, existed });
      if (/\.sh$/.test(rel)) { try { fs.chmodSync(dst, 0o755); } catch (e) { /* egal */ } }
    }
    for (const rel of p.remove) { fs.unlinkSync(path.join(root, rel)); removed.push(rel); }
    const bad = m ? verify(root, m, p.need) : [];
    if (bad.length) throw new Error('Prüfsumme nach dem Kopieren stimmt nicht: ' + bad[0]);
    return { stage, cleanup: () => { try { fs.rmSync(stage, { recursive: true, force: true }); } catch (e) { /* egal */ } } };
  } catch (err) {
    for (const d of done) { try { const o = path.join(oldDir, d.rel); if (d.existed && fs.existsSync(o)) fs.copyFileSync(o, path.join(root, d.rel)); else fs.unlinkSync(path.join(root, d.rel)); } catch (e) { /* weiter */ } }
    for (const rel of removed) { try { fs.copyFileSync(path.join(oldDir, rel), path.join(root, rel)); } catch (e) { /* weiter */ } }
    try { fs.rmSync(stage, { recursive: true, force: true }); } catch (e) { /* egal */ }
    throw err;
  }
}
// Nachkontrolle: stimmen alle geänderten Dateien mit dem Manifest?
function verify(root, m, rels) { return rels.filter(rel => shaFile(path.join(root, rel)) !== m.files[rel].h); }

module.exports = { MANIFEST, isProtected, sha, shaFile, walk, buildManifest, plan, apply, verify };
