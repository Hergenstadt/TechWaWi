// ═══════════════════════════════════════════════════════════════════════════════
// Bildkomprimierung (seit 3.9): Produktbilder werden nie in voller Größe gespeichert.
//   • längste Kante höchstens 1600 px (reicht für große Ansicht und Retina-Karten), nie hochskaliert
//   • WebP, Qualität 82, EXIF-Drehung angewendet, Metadaten (GPS usw.) entfernt
//   • wird das Ergebnis nicht kleiner, bleibt das Original
// Fehlt das Paket „sharp“ (z. B. npm install fehlgeschlagen), werden Bilder unverändert gespeichert.
// ═══════════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

let sharp = null;
try { sharp = require('sharp'); sharp.cache(false); } catch (e) { sharp = null; }

const MAX_EDGE = 1600;
const QUALITY = 82;

const available = () => !!sharp;

function sniffExt(buf) {
  if (buf.slice(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return '.jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return '.webp';
  if (buf.slice(0, 3).toString() === 'GIF') return '.gif';
  if (buf.slice(4, 12).toString() === 'ftypavif') return '.avif';
  return null;
}

// Neues Bild: gibt { buf, ext } zurück (komprimiert, sonst Original)
async function compress(buf, origExt) {
  const ext = origExt || sniffExt(buf) || '.jpg';
  if (!sharp) return { buf, ext, compressed: false };
  try {
    const img = sharp(buf, { failOn: 'none', limitInputPixels: 120e6 });
    const meta = await img.metadata();
    const out = await img.rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 4 })
      .toBuffer();
    const small = Math.max(meta.width || 0, meta.height || 0) <= MAX_EDGE;
    if (out.length >= buf.length && small && !meta.orientation && ext !== '.gif' && ext !== '.avif') return { buf, ext, compressed: false };
    return { buf: out, ext: '.webp', compressed: true };
  } catch (e) {
    return { buf, ext, compressed: false };
  }
}

// Vorhandene Datei im Format belassen, aber verkleinern (Pfad im Artikel ändert sich dadurch nicht)
async function recompressInPlace(file) {
  if (!sharp) return 0;
  const ext = path.extname(file).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) return 0;
  const before = fs.statSync(file).size;
  try {
    const buf = fs.readFileSync(file);
    const img = sharp(buf, { failOn: 'none', limitInputPixels: 120e6 });
    const meta = await img.metadata();
    const small = Math.max(meta.width || 0, meta.height || 0) <= MAX_EDGE;
    if (small && (ext === '.webp' || before < 1.5 * 1024 * 1024)) return 0; // schon klein genug – nicht mehrfach neu codieren
    let pipe = img.rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });
    pipe = ext === '.png' ? pipe.png({ compressionLevel: 9, palette: true, quality: 90 })
      : ext === '.webp' ? pipe.webp({ quality: QUALITY, effort: 4 })
      : pipe.jpeg({ quality: QUALITY, mozjpeg: true });
    const out = await pipe.toBuffer();
    if (out.length >= before) return 0;
    fs.writeFileSync(file, out);
    return before - out.length;
  } catch (e) {
    return 0;
  }
}

function dirStats(dir) {
  let files = 0, bytes = 0;
  try {
    for (const f of fs.readdirSync(dir)) {
      const s = fs.statSync(path.join(dir, f));
      if (s.isFile()) { files++; bytes += s.size; }
    }
  } catch (e) {}
  return { files, bytes };
}

// Originale (3.398.24): Die Datei in uploads/ ist die komprimierte Fassung für die Seiten. Das Original liegt
// unverändert in data/originals/<Ordner>/<Name>.<Endung> und wird nur beim Vergrößern geladen.
const ORIG_ROOT = path.join(__dirname, 'data', 'originals');
function saveOriginal(dir, name, buf, ext) {
  try { const d = path.join(ORIG_ROOT, dir); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, name.replace(/\.[^.]+$/, '') + (ext || sniffExt(buf) || '.jpg')), buf); } catch (e) {}
}
function findOriginal(dir, name) {
  try { const base = name.replace(/\.[^.]+$/, ''), d = path.join(ORIG_ROOT, dir), f = fs.readdirSync(d).find(x => x.replace(/\.[^.]+$/, '') === base); return f ? path.join(d, f) : null; } catch (e) { return null; }
}
function removeOriginal(dir, name) { const f = findOriginal(dir, name); if (f) { try { fs.unlinkSync(f); } catch (e) {} } }

module.exports = { saveOriginal, findOriginal, removeOriginal, available, compress, recompressInPlace, sniffExt, dirStats, MAX_EDGE, QUALITY };
