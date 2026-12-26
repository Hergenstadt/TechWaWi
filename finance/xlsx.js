// Minimaler XLSX-Leser (ohne Zusatzpaket): liest Blattnamen und Zellwerte
// (Zahlen, Texte, Datumswerte als Excel-Seriennummer, zwischengespeicherte Formelergebnisse).
const AdmZip = require('adm-zip');

const unxml = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
const text = (xml) => unxml([...String(xml).matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));

function colIndex(ref) {
  const letters = /^[A-Z]+/.exec(ref)[0];
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** @returns [{ name, rows: [[v, v, …], …] }] – rows/cols 0-basiert */
function readXlsx(buffer) {
  const zip = new AdmZip(buffer);
  const read = (p) => { const e = zip.getEntry(p); return e ? zip.readAsText(e) : null; };
  const wb = read('xl/workbook.xml');
  if (!wb) throw new Error('Keine gültige Excel-Datei (.xlsx).');
  const rels = read('xl/_rels/workbook.xml.rels') || '';
  const relMap = {};
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /Id="([^"]+)"/.exec(m[0]), t = /Target="([^"]+)"/.exec(m[0]);
    if (id && t) relMap[id[1]] = t[1].replace(/^\/?xl\//, '').replace(/^\//, '');
  }
  const shared = [];
  const ss = read('xl/sharedStrings.xml');
  if (ss) for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(text(m[1]));

  const sheets = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const name = unxml((/name="([^"]*)"/.exec(m[0]) || [])[1] || '');
    const rid = (/r:id="([^"]+)"/.exec(m[0]) || [])[1];
    const xml = rid && relMap[rid] ? read('xl/' + relMap[rid]) : null;
    const rows = [];
    if (xml) {
      for (const rm of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
        const rn = parseInt((/\br="(\d+)"/.exec(rm[0]) || [])[1], 10) - 1;
        const row = [];
        for (const cm of String(rm[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          const attrs = cm[1], inner = cm[2] || '';
          const ref = (/\br="([A-Z]+\d+)"/.exec(attrs) || [])[1];
          if (!ref) continue;
          const t = (/\bt="([^"]+)"/.exec(attrs) || [])[1];
          const v = (/<v>([\s\S]*?)<\/v>/.exec(inner) || [])[1];
          let val = null;
          if (t === 's') val = v !== undefined ? shared[+v] : null;
          else if (t === 'inlineStr') val = text(inner);
          else if (t === 'str') val = v !== undefined ? unxml(v) : null;
          else if (t === 'b') val = v === '1';
          else if (v !== undefined && v !== '') val = Number(v);
          row[colIndex(ref)] = val;
        }
        if (rn >= 0) rows[rn] = row;
      }
    }
    sheets.push({ name, rows });
  }
  return sheets;
}

// Excel-Seriennummer (1900-System) → YYYY-MM-DD
function serialToDate(n) {
  const ms = Math.round((Number(n) - 25569) * 86400000);
  const d = new Date(ms);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

module.exports = { readXlsx, serialToDate };
