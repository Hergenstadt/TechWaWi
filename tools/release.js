// Baut das Update-Paket: standardmäßig ein Delta gegen die vorige Version, sonst ein Voll-Paket.
//   node tools/release.js            Delta gegen die letzte andere Version (Voll, falls es keine gibt)
//   node tools/release.js --full     immer Voll-Paket
//   node tools/release.js --since 3.381.0   Delta gegen genau diese Version (für übersprungene Updates)
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const U = require('../updater');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const args = process.argv.slice(2), full = args.includes('--full'), sinceIdx = args.indexOf('--since'), since = sinceIdx >= 0 ? args[sinceIdx + 1] : null;
const dir = path.join(root, 'release', 'manifests');
fs.mkdirSync(dir, { recursive: true });

const vkey = v => String(v).split('.').map(n => String(parseInt(n, 10) || 0).padStart(6, '0')).join('.');
const available = () => fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).filter(v => v !== pkg.version).sort((a, b) => vkey(a).localeCompare(vkey(b)));

const m = U.buildManifest(root, pkg);
let base = null, why = '';
if (!full) {
  const v = since || available().pop();
  if (v && fs.existsSync(path.join(dir, v + '.json'))) base = JSON.parse(fs.readFileSync(path.join(dir, v + '.json'), 'utf8'));
  else why = since ? `Manifest zu ${since} nicht gefunden, es wird ein Voll-Paket gebaut.` : 'Keine frühere Version bekannt, es wird ein Voll-Paket gebaut.';
}
const names = Object.keys(m.files);
const include = base ? names.filter(r => r === 'package.json' || !base.files[r] || base.files[r].h !== m.files[r].h) : names;
const del = base ? Object.keys(base.files).filter(r => !m.files[r]) : [];

// Dateiname zeigt die Art: ...-delta-ab-<Basis>.zip (nur Änderungen) oder ...-voll.zip
const fname = base ? `wawi-update-${pkg.version}-delta-ab-${base.version}.zip` : `wawi-update-${pkg.version}-voll.zip`;
const out = path.join(root, '..', fname);
for (const f of fs.readdirSync(path.join(root, '..'))) if (f.startsWith(`wawi-update-${pkg.version}`) && f.endsWith('.zip')) { try { fs.unlinkSync(path.join(root, '..', f)); } catch (e) { /* egal */ } }
try { fs.unlinkSync(out); } catch (e) { /* neu */ }
const zip = new AdmZip();
for (const rel of include) { const d = path.posix.dirname(rel); zip.addLocalFile(path.join(root, rel), d === '.' ? '' : d); }
zip.addFile(U.MANIFEST, Buffer.from(JSON.stringify({ ...m, kind: base ? 'delta' : 'full', base: base ? base.version : null, delete: del, built: new Date().toISOString() })));
zip.writeZip(out);
fs.writeFileSync(path.join(dir, pkg.version + '.json'), JSON.stringify(m));

const mb = n => (n / 1048576).toFixed(2) + ' MB';
const size = fs.statSync(out).size, bytes = include.reduce((n, r) => n + m.files[r].s, 0);
console.log(`${base ? `Delta gegen ${base.version}` : 'Voll-Paket'} für ${pkg.version}: ${include.length} von ${names.length} Dateien, ${del.length} zu löschen, ${mb(size)} (entpackt ${mb(bytes)})`);
if (why) console.log('Hinweis: ' + why);
if (base && include.length <= 12) console.log('Enthalten: ' + include.join(', '));
console.log('Datei: ' + out);
