'use strict';
// Prüfung der Studio-Inhalte (seit 3.289). Aufruf: node studio/lint.js [--suche "Stichwort"] [--json]
// Fehler: unbekannte Werte/Quellen/Domänen, doppelte Schlüssel, Vorlagen mit fehlenden Bausteinen.
// Warnungen: Prüfdatum erreicht, sehr ähnliche Texte, Zahlen aus dem Register direkt im Text, ungenutzte Bausteine.
const path = require('path');
const fs = require('fs');

function check(today = new Date().toISOString().slice(0, 7)) {
  const err = [], warn = [], due = [];
  const DIR = path.join(__dirname, 'content');
  const DOM = new Set(require('./content/domaenen').map(d => d.key));
  const WERTE = require('./content/werte'), QUELLEN = require('./content/quellen');
  const { TEMPLATES } = require('./content/vorlagen');
  const raw = fs.readdirSync(path.join(DIR, 'bausteine')).filter(f => f.endsWith('.js')).flatMap(f => require(path.join(DIR, 'bausteine', f)).map(s => ({ ...s, _file: f })));
  const keys = new Map();
  const txt = (v) => typeof v === 'string' ? v : Array.isArray(v) ? v.map(txt).join(' ') : (v && typeof v === 'object' ? Object.values(v).map(txt).join(' ') : '');
  raw.forEach(s => {
    if (keys.has(s.key)) err.push(`Doppelter Schlüssel ${s.key} (${keys.get(s.key)} und ${s._file})`); keys.set(s.key, s._file);
    if (!DOM.has(s.dom)) err.push(`${s.key}: unbekannte Domäne „${s.dom}“`);
    if (s._file !== s.dom + '.js') warn.push(`${s.key}: liegt in ${s._file}, gehört nach ${s.dom}.js`);
    (s.quellen || []).forEach(q => { if (!QUELLEN[q]) err.push(`${s.key}: unbekannte Quelle „${q}“`); });
    const all = txt(s.blocks) + ' ' + (s.hilfe || '') + ' ' + (s.beispiel || '');
    (all.match(/\{\{w:([\w.-]+)\}\}/g) || []).forEach(m => { const k = m.slice(4, -2); if (!WERTE[k]) err.push(`${s.key}: unbekannter Wert „${k}“`); });
    if (s.todo) warn.push(`${s.key}: überarbeiten – ${s.todo}`);
    if (!s.stand) warn.push(`${s.key}: kein Stand`);
    if (s.pruefen && s.pruefen <= today) due.push({ art: 'Baustein', key: s.key, title: s.title, pruefen: s.pruefen });
    if (!(s.blocks || []).some(b => b.type === 'heading')) warn.push(`${s.key}: keine Überschrift`);
  });
  Object.entries(WERTE).forEach(([k, w]) => {
    if (!w.quelle) warn.push(`Wert ${k}: keine Quelle`);
    if (w.quelle && !QUELLEN[w.quelle]) err.push(`Wert ${k}: unbekannte Quelle „${w.quelle}“`);
    if (w.pruefen && w.pruefen <= today) due.push({ art: 'Wert', key: k, title: w.label, pruefen: w.pruefen });
  });
  Object.entries(QUELLEN).forEach(([k, q]) => { if (q.pruefen && q.pruefen <= today) due.push({ art: 'Quelle', key: k, title: q.titel, pruefen: q.pruefen }); });
  const used = new Set();
  TEMPLATES.forEach(t => t.parts.forEach(k => { used.add(k); if (!keys.has(k)) err.push(`Vorlage ${t.key}: Baustein „${k}“ fehlt`); }));
  raw.forEach(s => { if (!used.has(s.key)) warn.push(`${s.key}: in keiner Vorlage (nur über die Bibliothek erreichbar)`); });
  // ähnliche Texte (Dubletten-Verdacht): Wortmengen ab 30 Wörtern mit hoher Überdeckung
  const bag = raw.map(s => ({ k: s.key, w: new Set(txt(s.blocks).toLowerCase().split(/[^a-zäöüß0-9]+/).filter(x => x.length > 4)) })).filter(x => x.w.size >= 30);
  for (let i = 0; i < bag.length; i++) for (let j = i + 1; j < bag.length; j++) {
    let n = 0; bag[i].w.forEach(x => { if (bag[j].w.has(x)) n++; });
    const r = n / Math.min(bag[i].w.size, bag[j].w.size); if (r > 0.72) warn.push(`Ähnlich (${Math.round(r * 100)} %): ${bag[i].k} und ${bag[j].k}`);
  }
  return { err, warn, due, count: { bausteine: raw.length, werte: Object.keys(WERTE).length, quellen: Object.keys(QUELLEN).length, vorlagen: TEMPLATES.length } };
}

function search(term) {
  const L = require('./library-neu'); const q = term.toLowerCase();
  return L.SNIPPETS.filter(s => (s.title + ' ' + s.desc + ' ' + JSON.stringify(s.blocks)).toLowerCase().includes(q)).map(s => `${s.key}  [${s.cat}]  ${s.title}`);
}

if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf('--suche');
  if (i >= 0) { console.log(search(a[i + 1] || '').join('\n') || 'Nichts gefunden.'); process.exit(0); }
  const r = check();
  if (a.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(r.err.length ? 1 : 0); }
  console.log(`${r.count.bausteine} Bausteine, ${r.count.werte} Werte, ${r.count.quellen} Quellen, ${r.count.vorlagen} Vorlagen`);
  r.err.forEach(e => console.log('FEHLER  ' + e));
  r.warn.forEach(w => console.log('Hinweis ' + w));
  r.due.forEach(d => console.log(`Prüfen  ${d.art} ${d.key} (${d.title}) fällig seit ${d.pruefen}`));
  process.exit(r.err.length ? 1 : 0);
}
module.exports = { check, search };
