'use strict';
// Dokument-Studio: lädt Bausteine, Werte, Quellen und Vorlagen aus studio/content (seit 3.289).
// Pflegeregeln: studio/content/README.md. Prüfung: node studio/lint.js
// Platzhalter: {{projekt}} usw. füllt das Projekt, {{w:schluessel}} das Werte-Register, [eckige Klammern] ergänzt der Nutzer.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'content');
const DOMAINS = require('./content/domaenen');
const WERTE = require('./content/werte');
const QUELLEN = require('./content/quellen');
const { TEMPLATES, QUESTIONS } = require('./content/vorlagen');
const DOM = Object.fromEntries(DOMAINS.map(d => [d.key, d]));
const iconFor = require('./content/baustein-icons');

const LEGAL = 'Rechtliche Hinweise sind Bausteine und keine Rechtsberatung. Maßgeblich sind das Landesrecht (Versammlungsstättenverordnung des Bundeslandes), die Auflagen der Genehmigungsbehörde und der aktuelle Wortlaut der Regelwerke.';

// Wert aus dem Register als Text: „2 Personen/m²“; unbekannte Schlüssel bleiben sichtbar, damit die Prüfung sie findet
const wert = (k) => { const w = WERTE[k]; return w ? (w.text || [w.wert, w.einheit].filter(Boolean).join(' ')) : `{{w:${k}}}`; };
const resolve = (v) => typeof v === 'string' ? v.replace(/\{\{w:([\w.-]+)\}\}/g, (m, k) => wert(k))
  : Array.isArray(v) ? v.map(resolve) : (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)])) : v);

// Bausteine aller Domänen in der Reihenfolge der Domänenliste
const files = fs.readdirSync(path.join(DIR, 'bausteine')).filter(f => f.endsWith('.js'));
const RAW = DOMAINS.flatMap(d => files.includes(d.key + '.js') ? require(path.join(DIR, 'bausteine', d.key + '.js')) : [])
  .concat(files.filter(f => !DOM[f.replace(/\.js$/, '')]).flatMap(f => require(path.join(DIR, 'bausteine', f))));

const SNIPPETS = RAW.map(sn => {
  const d = DOM[sn.dom] || DOM.grundlagen;
  let blocks = resolve(sn.blocks).map(b => (b.type === 'heading' && b.level !== 2 ? { ...b, dom: d.key } : b));
  // Ausfüllhilfe und Beispiel direkt nach der ersten Überschrift, nur im Editor
  const extra = [];
  if (sn.hilfe) extra.push({ type: 'note', tone: 'help', text: resolve(sn.hilfe) });
  if (sn.beispiel) extra.push({ type: 'note', tone: 'help', text: 'Beispiel: ' + resolve(sn.beispiel) });
  if (extra.length) { const i = blocks.findIndex(b => b.type === 'heading'); blocks = [...blocks.slice(0, i + 1), ...extra, ...blocks.slice(i + 1)]; }
  return { key: sn.key, cat: d.name, dom: d.key, icon: iconFor(sn, d.icon), title: sn.title, desc: sn.desc, when: sn.when, stand: sn.stand, pruefen: sn.pruefen, quellen: sn.quellen || [], blocks };
});

TEMPLATES.forEach(t => { t.group = t.group || 'Weitere'; });

// Welche Bausteine ergeben sich aus den Antworten?
const plan = (tpl, answers) => {
  const a = Object.fromEntries(QUESTIONS.map(q => [q.key, q.def !== undefined ? q.def : false]));
  Object.assign(a, answers || {});
  return tpl.parts.map(k => SNIPPETS.find(x => x.key === k)).filter(x => x && (!x.when || x.when(a)));
};

// Quellenverzeichnis aus den Quellen der verwendeten Bausteine
const sourcesFor = (keys) => { const set = new Set(); keys.forEach(k => { const s = SNIPPETS.find(x => x.key === k); (s && s.quellen || []).forEach(q => set.add(q)); });
  return [...set].map(k => QUELLEN[k]).filter(Boolean); };
const quelleText = (q) => [q.titel, q.ausgabe ? `Ausgabe ${q.ausgabe}` : '', q.herausgeber].filter(Boolean).join(', ');

module.exports = { SNIPPETS, TEMPLATES, QUESTIONS, plan, LEGAL, DOMAINS, WERTE, QUELLEN, sourcesFor, quelleText, resolve };
