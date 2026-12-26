'use strict';
// Dokument-Studio (seit 3.132): Dokumente aus Blöcken und Bausteinen im Firmen-Branding, PDF-Export.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { SNIPPETS, TEMPLATES, QUESTIONS, plan, DOMAINS } = require('./library-neu');
const ICONS = require('./content/icons.json');
const pdfr = require('./pdf');

const BLOCKS = ['heading', 'text', 'list', 'check', 'note', 'table', 'matrix', 'kv', 'kpi', 'image', 'pagebreak', 'toc', 'data'];
// Kastenarten: help und intern bleiben im Editor, info, warn und must gehen ins PDF
const TONES = ['info', 'warn', 'must', 'help', 'intern'];
const STATUS = ['Entwurf', 'In Abstimmung', 'Freigegeben'];
const SOURCES = ['schedule', 'equipment', 'map_strecken', 'map_material'];
const s = (v, n) => String(v == null ? '' : v).slice(0, n);

function register(app, { getDb, logger, dataDir }) {
  // PDF-Erzeugung im Worker-Pool (seit 3.410.42): blockiert den Server nicht mehr. Fällt der Pool aus, wird im Hauptprozess erzeugt.
  const PDF_MOD = path.join(__dirname, 'pdf.js');
  let wp = null; try { wp = require('../workpool'); } catch (e) {}
  const renderPdf = async (d, co, opts) => {
    if (wp) { try { const r = await wp.call(PDF_MOD, 'renderMap', [d, co, opts]); return { buf: Buffer.from(r.pdf.buffer, r.pdf.byteOffset, r.pdf.byteLength), map: r.map || [], hash: r.hash || [] }; } catch (e) { logger.warn('[Studio] Worker-PDF fehlgeschlagen, erzeuge im Hauptprozess: ' + e.message); } }
    const map = [], hash = []; const buf = await pdfr.render(d, co, Object.assign({}, opts, { mapOut: map, hashOut: hash })); return { buf, map, hash };
  };
  if (wp) setTimeout(() => { wp.call(PDF_MOD, 'warm', [dataDir]).catch(() => {}); }, 2500).unref();
  const dir = path.join(dataDir, 'studio');
  fs.mkdirSync(dir, { recursive: true });
  const db0 = getDb();
  db0.exec(`
    CREATE TABLE IF NOT EXISTS studio_docs (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, template TEXT, title TEXT NOT NULL, subtitle TEXT,
      version TEXT DEFAULT '1.0', cover INTEGER NOT NULL DEFAULT 1, profile_id TEXT,
      blocks_json TEXT NOT NULL DEFAULT '[]', created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_studio_project ON studio_docs(project_id);
    CREATE TABLE IF NOT EXISTS studio_snippets (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, cat TEXT DEFAULT 'Eigene', blocks_json TEXT NOT NULL, created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } });

  const bad = (m, st = 400) => { throw Object.assign(new Error(m), { status: st }); };
  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      if (e.status) return res.status(e.status).json({ error: e.message });
      logger.error(`[Studio] ${req.method} ${req.originalUrl}`, e);
      res.status(500).json({ error: 'Interner Fehler: ' + e.message });
    }
  };
  const uid = (req) => req.user.userId || req.user.id;
  const dateDE = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };

  // Blöcke bereinigen: nur bekannte Typen und Felder
  function cleanBlocks(list) {
    if (!Array.isArray(list)) bad('Ungültige Blöcke.');
    if (list.length > 400) bad('Das Dokument hat zu viele Blöcke.');
    return list.map(b => {
      if (!b || !BLOCKS.includes(b.type)) return null;
      const o = { type: b.type };
      if (b.type === 'heading') { o.text = s(b.text, 200); o.level = b.level === 2 ? 2 : 1; }
      if (b.type === 'text') o.text = s(b.text, 8000);
      if (b.type === 'list') { o.items = (b.items || []).slice(0, 100).map(i => s(i, 600)); o.ordered = !!b.ordered; }
      if (b.type === 'check') o.items = (b.items || []).slice(0, 100).map(i => s(i, 300));
      if (b.type === 'note') { o.text = s(b.text, 3000); o.tone = TONES.includes(b.tone) ? b.tone : 'info'; }
      if (b.type === 'kpi') o.items = (b.items || []).slice(0, 6).map(x => ({ value: s((x || {}).value, 24), label: s((x || {}).label, 80), tone: ['', 'ok', 'warn', 'bad'].includes((x || {}).tone) ? x.tone : '' }));
      if (b.type === 'heading' && /^[a-z_]{2,20}$/.test(b.dom || '')) o.dom = b.dom;
      if (b.type === 'table') { o.cols = (b.cols || []).slice(0, 6).map(c => s(c, 60)); o.rows = (b.rows || []).slice(0, 200).map(r => o.cols.map((_, i) => s((r || [])[i], 400))); }
      if (b.type === 'matrix') {
        o.cols = (b.cols || []).slice(0, 8).map(c => s(c, 60)); o.rows = (b.rows || []).slice(0, 40).map(r => o.cols.map((_, i) => s((r || [])[i], 400)));
        const ok = (k) => { const m = /^(\d+)\.(\d+)$/.exec(k); return m && +m[1] < o.rows.length && +m[2] < o.cols.length; };
        o.fills = {}; Object.entries(b.fills || {}).forEach(([k, v]) => { if (ok(k) && 'glyobvxr'.includes(String(v)) && String(v).length === 1) o.fills[k] = String(v); });
        o.marks = (Array.isArray(b.marks) ? b.marks : []).filter(k => typeof k === 'string' && ok(k)).slice(0, 300);
      }
      if (b.type === 'kv') o.rows = (b.rows || []).slice(0, 60).map(r => [s((r || [])[0], 120), s((r || [])[1], 500)]);
      if (b.type === 'image') { o.file = /^[\w-]+\.(png|jpg)$/.test(b.file || '') ? b.file : ''; o.caption = s(b.caption, 200); o.size = b.size === 'half' ? 'half' : 'full'; if (/^[0-9a-f]{16}$/.test(b.mapId || '')) { o.mapId = b.mapId; o.mapAt = s(b.mapAt, 30); }
        const m = b.map; const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
        if (m && typeof m === 'object') o.map = { lat: num(m.lat, -85, 85), lon: num(m.lon, -180, 180), z: Math.round(num(m.z, 1, 19)),
          pins: (m.pins || []).slice(0, 30).map(x => ({ lat: num(x.lat, -85, 85), lon: num(x.lon, -180, 180), label: s(x.label, 80) })),
          circles: (m.circles || []).slice(0, 10).map(x => ({ lat: num(x.lat, -85, 85), lon: num(x.lon, -180, 180), r: num(x.r, 1, 50000), label: s(x.label, 80) })) }; }
      if (b.type === 'toc') o.title = s(b.title, 80) || 'Inhaltsverzeichnis';
      if (b.type === 'data') { o.source = SOURCES.includes(b.source) ? b.source : 'schedule'; o.title = s(b.title, 120); if (/^[0-9a-f]{16}$/.test(b.mapId || '')) o.mapId = b.mapId; }
      return o;
    }).filter(Boolean);
  }

  const profile = (db, id) => (id && db.prepare('SELECT * FROM company_profiles WHERE id = ?').get(id)) || db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at LIMIT 1').get() || {};
  function projectInfo(db, pid) {
    const p = db.prepare('SELECT * FROM projects WHERE id = ?').get(pid);
    if (!p) bad('Projekt nicht gefunden', 404);
    let customer = '';
    try {
      const d = db.prepare('SELECT c.company, c.first_name, c.last_name FROM documents d JOIN customers c ON c.id = d.customer_id WHERE d.project_id = ? ORDER BY d.created_at DESC LIMIT 1').get(pid);
      if (d) customer = d.company || [d.first_name, d.last_name].filter(Boolean).join(' ');
    } catch (e) {}
    const date = p.start_date ? (p.end_date && p.end_date !== p.start_date ? `${dateDE(p.start_date)} – ${dateDE(p.end_date)}` : dateDE(p.start_date)) : '[Datum]';
    return { p, customer, date };
  }
  function tokens(db, pid, user, prof) {
    const { p, customer, date } = projectInfo(db, pid);
    return { projekt: p.name, datum: date, kunde: customer || '[Veranstalter]', firma: prof.company_name || prof.owner_name || '[Firma]',
      ansprechpartner: (user && user.name) || prof.owner_name || '[Name]', telefon: prof.phone || '[Telefon]', email: prof.email || '[E-Mail]' };
  }
  const fill = (v, t) => (typeof v === 'string' ? v.replace(/\{\{(\w+)\}\}/g, (m, k) => (t[k] != null ? t[k] : m))
    : Array.isArray(v) ? v.map(x => fill(x, t)) : (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, t)])) : v));
  const needModule = (db, pid) => {
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'studio'").get(pid);
    if (!m || m.removed) bad('Das Dokument-Studio ist in diesem Projekt nicht aktiviert.');
  };
  // Offene Angaben in [Klammern] zählen; Ausfüllhilfen und interne Notizen zählen nicht mit (wie im Editor)
  const holes = (blocks) => { let n = 0; const re = /\[[^\]\n]{1,80}\]/g; const walk = (v) => { if (typeof v === 'string') n += (v.match(re) || []).length; else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk((blocks || []).filter(b => !(b && b.type === 'note' && (b.tone === 'help' || b.tone === 'intern'))).map(b => { const o = { ...b }; delete o.type; delete o.tone; delete o.level; delete o.dom; delete o.size; delete o.source; delete o.fills; delete o.marks; delete o.map; delete o.file; delete o.mapId; delete o.ordered; return o; })); return n; };
  try { if (!db0.prepare("PRAGMA table_info(studio_docs)").all().some(c => c.name === 'brand_json')) db0.exec("ALTER TABLE studio_docs ADD COLUMN brand_json TEXT"); } catch (e) {}
  // seit 3.289: Status, Freigabe, Verteiler, Änderungsverzeichnis; eigene Vorlagen
  try { const cols = db0.prepare("PRAGMA table_info(studio_docs)").all().map(c => c.name);
    if (!cols.includes('status')) db0.exec("ALTER TABLE studio_docs ADD COLUMN status TEXT DEFAULT 'Entwurf'");
    if (!cols.includes('meta_json')) db0.exec("ALTER TABLE studio_docs ADD COLUMN meta_json TEXT"); } catch (e) {}
  db0.exec(`CREATE TABLE IF NOT EXISTS studio_templates (id TEXT PRIMARY KEY, name TEXT NOT NULL, descr TEXT, subtitle TEXT, cover INTEGER NOT NULL DEFAULT 1,
    blocks_json TEXT NOT NULL, created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  const metaOf = (r) => { try { const o = JSON.parse(r.meta_json || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  const cleanMeta = (m, old) => { m = m || {}; const o = { historie: Array.isArray(old.historie) ? old.historie.slice(-30) : [] };
    if (m.freigabe_name) o.freigabe_name = s(m.freigabe_name, 80); if (isDay(m.freigabe_datum)) o.freigabe_datum = m.freigabe_datum;
    if (Array.isArray(m.verteiler)) o.verteiler = m.verteiler.slice(0, 20).map(x => s(x, 120)).filter(Boolean);
    if (m.aenderung) o.aenderung = s(m.aenderung, 300); return o; };
  const tplName = (key) => { if (!key) return 'Freies Dokument'; if (key.startsWith('own:')) { const t = getDb().prepare('SELECT name FROM studio_templates WHERE id = ?').get(key.slice(4)); return t ? 'Eigene Vorlage: ' + t.name : 'Eigene Vorlage'; } const t = TEMPLATES.find(x => x.key === key); return t && t.key !== 'blank' ? t.name : 'Freies Dokument'; };
  const brandOf = (r) => { try { const o = JSON.parse(r.brand_json || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const cleanBrand = (b) => { b = b || {}; const o = {};
    if (/^#[0-9a-fA-F]{6}$/.test(b.accent || '')) o.accent = b.accent;
    if (typeof b.name === 'string' && b.name.trim()) o.name = b.name.trim().slice(0, 80);
    if (b.nologo) o.nologo = true; else if (/^img-[\w-]+\.(png|jpg)$/.test(b.logo || '')) o.logo = b.logo;
    if (/^img-[\w-]+\.(png|jpg)$/.test(b.client_logo || '')) o.client_logo = b.client_logo; // Logo des Auftraggebers (Deckblatt)
    if (/^img-[\w-]+\.(png|jpg)$/.test(b.cover || '')) o.cover = b.cover; else if (b.nocoverimg) o.nocoverimg = true; // eigenes Deckblattbild oder ohne Bild
    return o; };
  // Firmenprofil (Rechnung) mit den Abweichungen dieses Dokuments
  const withBrand = (prof, r) => { const o = brandOf(r); const c = { ...prof };
    if (o.accent) { c.accent_color = o.accent; c.studio_accent = o.accent; } if (o.name) c.company_name = o.name;
    if (o.nologo) { c.logo_path = null; c.studio_nologo = true; } if (o.logo) c.studio_logo = o.logo;
    if (o.client_logo) c.studio_client_logo = o.client_logo; if (o.cover) c.studio_cover = o.cover; if (o.nocoverimg) c.studio_nocoverimg = true; return c; };
  const dto = (r) => ({ id: r.id, project_id: r.project_id, template: r.template, title: r.title, subtitle: r.subtitle, version: r.version, cover: !!r.cover, profile_id: r.profile_id, updated_at: r.updated_at, created_at: r.created_at , status: r.status || 'Entwurf', meta: metaOf(r), template_name: tplName(r.template) });
  const load = (id) => { const r = getDb().prepare('SELECT * FROM studio_docs WHERE id = ?').get(id); if (!r) bad('Dokument nicht gefunden', 404); return r; };

  // Projektdaten als Tabelle: Termine und Equipment
  function dataTable(db, pid, source, mapId) {
    if (source.startsWith('map_')) { const m = db.prepare('SELECT * FROM studio_maps WHERE id = ? AND project_id = ?').get(String(mapId || ''), pid); if (!m) return { type: 'note', tone: 'warn', text: 'Es ist keine Karte ausgewählt.' }; return require('./maps').mapTable(require('./maps').cleanState(JSON.parse(m.state_json || '{}')), source); }
    if (source === 'equipment') {
      const rows = db.prepare(`SELECT COALESCE(i.name, c.name) AS name, COALESCE(cat.name, CASE WHEN c.id IS NOT NULL THEN 'Case' END) AS cat FROM project_items pi
        LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id LEFT JOIN categories cat ON cat.id = i.category_id WHERE pi.project_id = ?`).all(pid);
      const agg = new Map();
      rows.forEach(r => { const k = (r.name || '?') + '|' + (r.cat || ''); const e = agg.get(k) || { n: r.name || '?', c: r.cat || '', q: 0 }; e.q++; agg.set(k, e); });
      const out = [...agg.values()].sort((a, b) => (a.c + a.n).localeCompare(b.c + b.n, 'de')).map(e => [String(e.q), e.n, e.c]);
      return out.length ? { type: 'table', cols: ['Menge', 'Bezeichnung', 'Kategorie'], rows: out } : { type: 'note', tone: 'info', text: 'Im Projekt ist noch kein Equipment hinterlegt.' };
    }
    const ev = db.prepare('SELECT * FROM events WHERE project_id = ? ORDER BY date, start_time').all(pid);
    const out = ev.map(e => [dateDE(e.date), [e.start_time, e.end_time].filter(Boolean).join(' – '), e.title, [e.people, e.notes].filter(Boolean).join(' · ')]);
    return out.length ? { type: 'table', cols: ['Datum', 'Zeit', 'Termin', 'Personen / Hinweis'], rows: out } : { type: 'note', tone: 'info', text: 'Im Projekt sind noch keine Termine eingetragen.' };
  }
  const resolveData = (db, pid, blocks) => blocks.flatMap((b, bi) => (b2 => b2.map(x => ({ ...x, _src: bi })))((() => {
    if (b.type === 'image' && b.mapId) { try { const src = path.join(dir, 'maps', b.mapId + '.png'), f = 'img-map-' + b.mapId + '.png'; if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, f)); return [{ ...b, file: f }]; } } catch (e) {} return [b]; }
    if (b.type !== 'data') return [b];
    const t = dataTable(db, pid, b.source, b.mapId);
    return b.title ? [{ type: 'heading', text: b.title, level: 2 }, t] : [t];
  })()));

  app.post('/api/studio/resolve', wrap((req, res) => {
    const b = req.body || {};
    if (!SOURCES.includes(b.source)) bad('Unbekannte Quelle.');
    if (!getDb().prepare('SELECT 1 FROM projects WHERE id = ?').get(b.project_id)) bad('Projekt nicht gefunden', 404);
    res.json({ block: dataTable(getDb(), b.project_id, b.source, b.mapId) });
  }));

  // Bausteinpflege: fällige Prüfungen und Hinweise (nur Admin)
  app.get('/api/studio/pflege', wrap((req, res) => { if (!req.user || req.user.role !== 'admin') bad('Nur für Admins', 403); res.json(require('./lint').check()); }));
  // Kachel (Icon + Farbe) je Vorlage und Baustein: dieselben Icons und Fachbereichsfarben wie im Editor und im PDF
  const DOMC = Object.fromEntries(DOMAINS.map(d => [d.key, d]));
  const tplTile = (t) => { const d = DOMC[t.dom] || DOMC.grundlagen; return { icon: t.icon || d.icon, color: d.color, dom: d.key }; };
  const tileFor = (k) => { if (String(k || '').startsWith('own:')) return { icon: 'star', color: '#6B7280' }; const t = TEMPLATES.find(x => x.key === k); return t ? tplTile(t) : tplTile({ dom: 'grundlagen', icon: 'document' }); };
  const libLite = () => SNIPPETS.map(x => ({ key: x.key, dom: x.dom, icon: x.icon, title: x.title, desc: x.desc || '' }));
  app.get('/api/studio/meta', wrap((req, res) => res.json({
    icons: ICONS, domains: DOMAINS.map(d => ({ key: d.key, name: d.name, icon: d.icon, color: d.color, desc: d.desc })),
    tpl: Object.fromEntries(TEMPLATES.map(t => [t.key, tplTile(t)])), library: libLite() })));
  app.get('/api/studio/templates', wrap((req, res) => res.json({
    templates: TEMPLATES.map((t) => ({ key: t.key, name: t.name, desc: t.desc, ask: t.ask, group: t.group || 'Weitere', parts: t.parts.length, ...tplTile(t) })),
    own: getDb().prepare('SELECT id, name, descr, created_at FROM studio_templates ORDER BY name COLLATE NOCASE').all().map(t => ({ key: 'own:' + t.id, name: t.name, desc: t.descr || '', group: 'Eigene Vorlagen', own: true })),
    questions: QUESTIONS })));
  // Eigene Vorlage aus einem Dokument (Projektangaben werden wieder zu Platzhaltern, interne Notizen bleiben draußen)
  app.post('/api/studio/own-templates', wrap((req, res) => {
    const b = req.body || {}, r = load(String(b.doc_id || '')), db = getDb();
    const name = s(b.name, 80).trim(); if (!name) bad('Bitte einen Namen für die Vorlage eintragen.');
    const prof = profile(db, r.profile_id), tk = tokens(db, r.project_id, req.user, prof);
    const back = (v) => typeof v === 'string' ? Object.entries(tk).reduce((a, [k, x]) => (x && String(x).length > 2 && !String(x).startsWith('[') ? a.split(String(x)).join('{{' + k + '}}') : a), v)
      : Array.isArray(v) ? v.map(back) : (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)])) : v);
    const blocks = back(JSON.parse(r.blocks_json).filter(x => !(x.type === 'note' && x.tone === 'intern')));
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO studio_templates (id, name, descr, subtitle, cover, blocks_json, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name, s(b.desc, 200) || null, r.subtitle, r.cover, JSON.stringify(blocks), uid(req));
    res.json({ key: 'own:' + id });
  }));
  app.delete('/api/studio/own-templates/:id', wrap((req, res) => { getDb().prepare('DELETE FROM studio_templates WHERE id = ?').run(req.params.id); res.json({ ok: true }); }));

  // Vorschau: welche Bausteine ergeben sich aus den Antworten
  app.post('/api/studio/plan', wrap((req, res) => {
    const t = TEMPLATES.find(x => x.key === (req.body || {}).template);
    if (!t) bad('Vorlage nicht gefunden', 404);
    res.json(plan(t, (req.body || {}).answers).map(x => ({ key: x.key, cat: x.cat, dom: x.dom, icon: x.icon, title: x.title, desc: x.desc || '' })));
  }));

  app.get('/api/studio/docs', wrap((req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM studio_docs WHERE project_id = ? ORDER BY updated_at DESC').all(String(req.query.project_id || ''));
    res.json(rows.map(r => { let bl = []; try { bl = JSON.parse(r.blocks_json); } catch (e) {} return { ...dto(r), tile: tileFor(r.template), open_fields: holes(bl) }; }));
  }));

  app.post('/api/studio/docs', wrap((req, res) => {
    const db = getDb();
    const b = req.body || {};
    needModule(db, b.project_id);
    const prof = profile(db);
    const tk = tokens(db, b.project_id, req.user, prof);
    if (String(b.template || '').startsWith('own:')) {
      const o = db.prepare('SELECT * FROM studio_templates WHERE id = ?').get(String(b.template).slice(4)); if (!o) bad('Vorlage nicht gefunden', 404);
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO studio_docs (id, project_id, template, title, subtitle, cover, profile_id, blocks_json, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(id, b.project_id, b.template, s(b.title, 120) || `${o.name} – ${tk.projekt}`, o.subtitle, o.cover, prof.id || null, JSON.stringify(fill(JSON.parse(o.blocks_json), tk)), uid(req));
      return res.json({ id });
    }
    const t = TEMPLATES.find(x => x.key === b.template) || TEMPLATES.find(x => x.key === 'blank');
    // Bausteine: Auswahl aus dem Dialog (Vorlage abgewählt/ergänzt oder leeres Dokument mit eigener Auswahl), sonst aus den Antworten
    const known = new Set(SNIPPETS.map(x => x.key));
    const keys = Array.isArray(b.parts) ? [...new Set(b.parts.map(String))].filter(k => known.has(k)).slice(0, 150) : plan(t, b.answers).map(x => x.key);
    // Einzelne leere Blöcke (freies Dokument): kommen hinter die Bausteine, in der gewählten Reihenfolge
    const BLANK = { heading: () => ({ type: 'heading', text: '', level: 1 }), text: () => ({ type: 'text', text: '' }), list: () => ({ type: 'list', items: [''], ordered: false }), check: () => ({ type: 'check', items: [''] }),
      note: () => ({ type: 'note', text: '', tone: 'info' }), kpi: () => ({ type: 'kpi', items: [{ value: '', label: '' }, { value: '', label: '' }, { value: '', label: '' }] }), kv: () => ({ type: 'kv', rows: [['', '']] }),
      table: () => ({ type: 'table', cols: ['Spalte 1', 'Spalte 2'], rows: [['', '']] }), matrix: () => ({ type: 'matrix', cols: ['', 'A', 'B', 'C'], rows: [['1', '', '', ''], ['2', '', '', ''], ['3', '', '', '']], fills: {}, marks: [] }),
      image: () => ({ type: 'image', file: '', caption: '', size: 'full' }), pagebreak: () => ({ type: 'pagebreak' }), toc: () => ({ type: 'toc', title: 'Inhaltsverzeichnis' }), data: () => ({ type: 'data', source: 'schedule', title: '' }) };
    const single = Array.isArray(b.blocks) ? b.blocks.map(String).filter(k => BLANK[k]).slice(0, 60).map(k => BLANK[k]()) : [];
    const blocks = fill(keys.flatMap(k => SNIPPETS.find(x => x.key === k).blocks), tk).concat(single);
    const id = crypto.randomUUID();
    const title = s(b.title, 120).trim() || (t.key === 'blank' ? `Dokument – ${tk.projekt}` : `${t.name} – ${tk.projekt}`);
    db.prepare('INSERT INTO studio_docs (id, project_id, template, title, subtitle, cover, profile_id, blocks_json, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, b.project_id, t.key, title, t.subtitle || null, t.cover ? 1 : 0, prof.id || null, JSON.stringify(blocks), uid(req));
    res.json({ id });
  }));

  // Bausteinbibliothek (rund 450 KB): wird im Editor erst beim Einfügen nachgeladen
  const library = (db, tk) => {
    const own = db.prepare('SELECT id, title, cat, blocks_json FROM studio_snippets ORDER BY title COLLATE NOCASE').all().map(x => { let bl = null; try { bl = JSON.parse(x.blocks_json); } catch (e) {} return Array.isArray(bl) ? { key: x.id, cat: 'Eigene', dom: 'own', icon: 'star', title: x.title, desc: bl.length > 1 ? bl.length + ' Blöcke' : '', own: true, blocks: bl } : null; }).filter(Boolean);
    return SNIPPETS.map(x => ({ key: x.key, cat: x.cat, dom: x.dom, icon: x.icon, title: x.title, desc: x.desc, blocks: fill(x.blocks, tk) })).concat(own);
  };
  app.get('/api/studio/docs/:id/library', wrap((req, res) => {
    const db = getDb(), r = load(req.params.id), prof = profile(db, r.profile_id);
    res.json(library(db, tokens(db, r.project_id, req.user, prof)));
  }));
  app.get('/api/studio/docs/:id', wrap((req, res) => {
    const db = getDb();
    const r = load(req.params.id);
    const prof = profile(db, r.profile_id);
    const { p, date } = projectInfo(db, r.project_id);
    const tk = tokens(db, r.project_id, req.user, prof);
    let blocks = []; try { blocks = JSON.parse(r.blocks_json); if (!Array.isArray(blocks)) blocks = []; } catch (e) { logger.warn('[Studio] Dokument ' + r.id + ': Inhalt nicht lesbar'); }
    res.json({ ...dto(r), blocks, project: { id: p.id, name: p.name, date },
      profiles: db.prepare('SELECT id, label, company_name, accent_color, logo_path FROM company_profiles ORDER BY is_default DESC, label').all().map(x => ({ id: x.id, label: x.label || x.company_name, accent: x.accent_color, logo: x.logo_path ? `/api/billing/logo/${encodeURIComponent(path.basename(x.logo_path))}` : null })),
      brand: (() => { const c = withBrand(prof, r); return { name: c.company_name || c.owner_name || '', accent: c.studio_accent || '#2590A0', logo: c.studio_logo ? `/api/studio/files/${c.studio_logo}` : null }; })(),
      brand_over: brandOf(r), brand_base: { name: prof.company_name || prof.owner_name || '', accent: '#2590A0' },
      domains: DOMAINS.map(d => ({ key: d.key, name: d.name, icon: d.icon, color: d.color, desc: d.desc })), icons: ICONS,
      tile: tileFor(r.template), tokens: tk,
      ...(req.query.lib === '0' ? { library_n: SNIPPETS.length + db.prepare('SELECT COUNT(*) n FROM studio_snippets').get().n } : { library: library(db, tk) }) });
  }));

  // Infos einfügen (seit 3.410.43): Freitext (Mail, Notizen) -> Vorschläge für offene Angaben. Nutzt den Claude-API-Schlüssel aus den Einstellungen.
  // Es wird nichts automatisch übernommen: Der Editor zeigt die Vorschläge zum Bestätigen.
  app.post('/api/studio/docs/:id/autofill', wrap(async (req, res) => {
    load(req.params.id);
    const specs = require('../specs'), cfg = specs.getConfig(), b = req.body || {};
    if (!cfg.apiKey) bad('Für „Infos einfügen“ wird der Claude-API-Schlüssel gebraucht (Einstellungen → Produktdaten aus dem Netz).', 400);
    const text = String(b.text || '').slice(0, 20000).trim(); if (text.length < 10) bad('Bitte etwas Text einfügen.');
    const fields = (Array.isArray(b.fields) ? b.fields : []).slice(0, 400).map((f, k) => ({ k, ph: String(f.ph || '').slice(0, 90), ctx: String(f.ctx || '').slice(0, 160), ch: String(f.ch || '').slice(0, 80) }));
    if (!fields.length) bad('Es gibt keine offenen Angaben.');
    const list = fields.map(f => `${f.k}\t${f.ch}\t${f.ctx.replace(/\s+/g, ' ')}\t${f.ph}`).join('\n');
    const sys = 'Du füllst offene Angaben in einem deutschen Veranstaltungsdokument (Technical Rider, Sicherheitskonzept o. ä.). Du bekommst eine Liste offener Angaben (Nummer, Kapitel, Zusammenhang, Platzhalter in eckigen Klammern) und einen Text des Nutzers. '
      + 'Trage nur Werte ein, die eindeutig aus dem Text hervorgehen. Erfinde nichts, rate nicht, rechne nichts hoch. Übernimm Namen, Telefonnummern, Uhrzeiten und Zahlen genau so, wie sie im Text stehen. Uhrzeiten als hh:mm. '
      + 'Ein Wert ersetzt nur den Platzhalter, nicht den ganzen Satz: Schreib ihn so, dass er grammatisch an die Stelle passt, kurz, ohne eckige Klammern. '
      + 'Antworte ausschließlich mit einem JSON-Objekt {"Nummer": "Wert", …}. Angaben ohne passende Information lässt du weg.';
    const base = (process.env.WAWI_ANTHROPIC_URL || 'https://api.anthropic.com').replace(/\/$/, '');
    let r, j;
    try {
      r = await fetch(base + '/v1/messages', { method: 'POST', headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: cfg.model, max_tokens: 4000, system: sys, messages: [{ role: 'user', content: `OFFENE ANGABEN (Nummer, Kapitel, Zusammenhang, Platzhalter):\n${list}\n\nTEXT DES NUTZERS:\n${text}` }] }), signal: AbortSignal.timeout(90000) });
      j = await r.json().catch(() => ({}));
    } catch (e) { bad('Die KI ist nicht erreichbar: ' + (e.name === 'TimeoutError' ? 'Zeitüberschreitung' : e.message), 502); }
    if (!r.ok) bad('Die KI meldet einen Fehler: ' + ((j && j.error && j.error.message) || ('HTTP ' + r.status)), 502);
    const out = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
    const st = out.indexOf('{'), en = out.lastIndexOf('}'); let map = {};
    try { map = st >= 0 && en > st ? JSON.parse(out.slice(st, en + 1)) : {}; } catch (e) { map = {}; }
    const sug = Object.entries(map).map(([k, v]) => ({ k: +k, v: String(v == null ? '' : v).replace(/[\[\]]/g, '').trim().slice(0, 300) })).filter(x => Number.isInteger(x.k) && x.k >= 0 && x.k < fields.length && x.v);
    res.json({ suggestions: sug, model: cfg.model });
  }));

  // Deckblattbild für den Editor (dasselbe Motiv wie im PDF)
  app.get('/api/studio/docs/:id/cover', wrap(async (req, res) => {
    const db = getDb(), r = load(req.params.id), co = withBrand(profile(db, r.profile_id), r), cdir = path.join(dir, 'covers'), cv = require('./covers');
    let f = null;
    const own = co.studio_cover ? path.join(dir, path.basename(co.studio_cover)) : null;
    if (own && fs.existsSync(own)) f = await cv.customCover(own, cdir);
    else if (!co.studio_nocoverimg) f = await cv.coverImage(String(r.template || '').startsWith('own:') ? 'own' : (TEMPLATES.some(x => x.key === r.template) ? r.template : 'blank'), tileFor(r.template) || { icon: 'document', color: '#3E3E3C' }, require('./design').ICONS, cdir);
    if (!f || !fs.existsSync(f)) return res.status(404).end();
    res.setHeader('Content-Type', /\.png$/i.test(f) ? 'image/png' : 'image/jpeg'); res.setHeader('Cache-Control', 'private, max-age=600');
    res.end(fs.readFileSync(f));
  }));

  app.put('/api/studio/docs/:id', wrap((req, res) => {
    const db = getDb();
    const r = load(req.params.id);
    const b = req.body || {};
    const blocks = b.blocks !== undefined ? cleanBlocks(b.blocks) : JSON.parse(r.blocks_json);
    if (b.status !== undefined || b.meta !== undefined) db.prepare('UPDATE studio_docs SET status = ?, meta_json = ? WHERE id = ?')
      .run(STATUS.includes(b.status) ? b.status : (r.status || 'Entwurf'), b.meta !== undefined ? JSON.stringify(cleanMeta(b.meta, metaOf(r))) : r.meta_json, r.id);
    db.prepare('UPDATE studio_docs SET title = ?, subtitle = ?, version = ?, cover = ?, profile_id = ?, blocks_json = ?, brand_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(s(b.title, 120) || r.title, b.subtitle !== undefined ? s(b.subtitle, 160) : r.subtitle, b.version !== undefined ? s(b.version, 20) : r.version,
        b.cover !== undefined ? (b.cover ? 1 : 0) : r.cover, b.profile_id !== undefined ? (b.profile_id || null) : r.profile_id, JSON.stringify(blocks), b.brand !== undefined ? JSON.stringify(cleanBrand(b.brand)) : r.brand_json, r.id);
    res.json({ ok: true, open_fields: holes(blocks), updated_at: db.prepare('SELECT updated_at FROM studio_docs WHERE id = ?').get(r.id).updated_at });
  }));

  app.delete('/api/studio/docs/:id', wrap((req, res) => { const r = load(req.params.id); getDb().prepare('DELETE FROM studio_docs WHERE id = ?').run(r.id); res.json({ ok: true }); }));

  // Kopie als nächste Version (Bearbeitungsstand bleibt erhalten)
  app.post('/api/studio/docs/:id/duplicate', wrap((req, res) => {
    const db = getDb();
    const r = load(req.params.id);
    const id = crypto.randomUUID();
    const m = /^(\d+)\.(\d+)$/.exec(r.version || '');
    const next = m ? `${m[1]}.${parseInt(m[2], 10) + 1}` : (r.version || '1.0');
    const mo = metaOf(r), hist = [...(mo.historie || []), { version: r.version || '', datum: String(r.updated_at || '').slice(0, 10), status: r.status || 'Entwurf', aenderung: mo.aenderung || '' }].slice(-30);
    const meta = { historie: hist }; if (mo.verteiler) meta.verteiler = mo.verteiler;
    db.prepare('INSERT INTO studio_docs (id, project_id, template, title, subtitle, version, cover, profile_id, blocks_json, brand_json, created_by, status, meta_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, r.project_id, r.template, r.title, r.subtitle, next, r.cover, r.profile_id, r.blocks_json, r.brand_json, uid(req), 'Entwurf', JSON.stringify(meta));
    res.json({ id });
  }));

  app.get('/api/studio/docs/:id/pdf', wrap(async (req, res) => {
    const db = getDb();
    const r = load(req.params.id);
    const prof = profile(db, r.profile_id);
    const { p, date } = projectInfo(db, r.project_id);
    let buf;
    try {
      buf = (await renderPdf({ title: r.title, subtitle: r.subtitle, version: r.version, cover: !!r.cover, blocks: resolveData(db, r.project_id, JSON.parse(r.blocks_json)), updated_at: r.updated_at, project_name: p.name, event_date: date.startsWith('[') ? '' : date, status: r.status || 'Entwurf', meta: metaOf(r), template_name: tplName(r.template), tile: tileFor(r.template), tile_key: String(r.template || '').startsWith('own:') ? 'own' : (TEMPLATES.some(x => x.key === r.template) ? r.template : 'blank'), customer: tokens(db, r.project_id, null, prof).kunde },
        withBrand(prof, r), { dataDir, studioDir: dir })).buf;
    } catch (e) {
      if (e.code === 'MODULE_NOT_FOUND') bad('Die PDF-Komponente ist auf dem Server nicht installiert (npm install).', 503);
      throw e;
    }
    try { if (r.project_id && !req.query.preview) app.saveProjectFile(r.project_id, { folder: 'Dokumente', base: r.title, buf, userId: req.user && req.user.userId, key: 'studio:' + r.id + ':' + r.updated_at + ':' + (r.version || '') }); } catch (e) { logger.warn('[Studio] PDF nicht im Projekt abgelegt: ' + e.message); }
    const name = app.exportName({ project: r.project_id, scope: 'doc:' + r.id, title: r.title + (r.version ? ' ' + r.version : ''), art: 'Dokument', ext: 'pdf', bump: !!req.query.download }).name;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(name)}`);
    res.end(buf);
  }));

  app.post('/api/studio/docs/:id/preview', wrap(async (req, res) => {
    const db = getDb();
    const r0 = load(req.params.id), b = req.body || {};
    const r = { ...r0, title: String(b.title == null ? r0.title : b.title).slice(0, 200), subtitle: b.subtitle == null ? r0.subtitle : String(b.subtitle).slice(0, 300), version: b.version == null ? r0.version : String(b.version).slice(0, 30), cover: b.cover == null ? r0.cover : (b.cover ? 1 : 0), status: b.status == null ? r0.status : String(b.status).slice(0, 30), meta_json: b.meta && typeof b.meta === 'object' ? JSON.stringify(b.meta) : r0.meta_json, blocks_json: Array.isArray(b.blocks) ? JSON.stringify(b.blocks) : r0.blocks_json, brand_json: b.brand && typeof b.brand === 'object' ? JSON.stringify(b.brand) : r0.brand_json, profile_id: b.profile_id === undefined ? r0.profile_id : b.profile_id };
    const prof = profile(db, r.profile_id);
    const { p, date } = projectInfo(db, r.project_id);
    let buf, map = [], hs = [];
    try {
      const o = await renderPdf({ title: r.title, subtitle: r.subtitle, version: r.version, cover: !!r.cover, blocks: resolveData(db, r.project_id, JSON.parse(r.blocks_json)), updated_at: r.updated_at, project_name: p.name, event_date: date.startsWith('[') ? '' : date, status: r.status || 'Entwurf', meta: metaOf(r), template_name: tplName(r.template), tile: tileFor(r.template), tile_key: String(r.template || '').startsWith('own:') ? 'own' : (TEMPLATES.some(x => x.key === r.template) ? r.template : 'blank'), customer: tokens(db, r.project_id, null, prof).kunde },
        withBrand(prof, r), { dataDir, studioDir: dir }); buf = o.buf; map = o.map; hs = o.hash;
    } catch (e) {
      if (e.code === 'MODULE_NOT_FOUND') bad('Die PDF-Komponente ist auf dem Server nicht installiert (npm install).', 503);
      throw e;
    }
    // Nur Seitenlage der Blöcke (Seitenumbrüche im Editor anzeigen), ohne das PDF zu übertragen
    if (req.query.map) { const pages = map.reduce((m, x) => Math.max(m, x.p1 + 1), 0); return res.json({ m: map, pages, cover: !!r.cover }); }
    // Block-Karte im Body statt im Header: große Header lassen Reverse-Proxys (nginx, Tunnel) mit 502 abbrechen.
    // Aufbau: 4 Byte Länge der Karte (Big Endian), Karte als JSON, danach das PDF.
    const mj = Buffer.from(JSON.stringify({ m: map, h: hs })), len = Buffer.alloc(4); len.writeUInt32BE(mj.length, 0);
    res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store');
    res.end(Buffer.concat([len, mj, buf]));
  }));

  app.post('/api/studio/image', (req, res, next) => upload.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Das Bild darf höchstens 12 MB groß sein.' : err.message });
    next();
  }), wrap((req, res) => {
    if (!req.file) bad('Keine Datei hochgeladen.');
    const b = req.file.buffer;
    const png = b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), jpg = b[0] === 0xff && b[1] === 0xd8;
    if (!png && !jpg) bad('Bitte ein PNG oder JPG hochladen.');
    const name = `img-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${png ? 'png' : 'jpg'}`;
    fs.writeFileSync(path.join(dir, name), b);
    res.json({ file: name });
  }));

  // Kartenkacheln und Adresssuche (OpenStreetMap), über den Server, damit die Seite nur den eigenen Server anfragt
  const UA = 'TechWaWi/1.0 (Dokument-Studio)';
  const tileDir = path.join(dir, 'tiles'); fs.mkdirSync(tileDir, { recursive: true });
  app.get('/api/studio/tile/:z/:x/:y', async (req, res) => {
    const z = +req.params.z, x = +req.params.x, y = +req.params.y;
    if (![z, x, y].every(Number.isInteger) || z < 1 || z > 19 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) return res.status(400).end();
    const f = path.join(tileDir, `${z}-${x}-${y}.png`);
    try {
      if (!fs.existsSync(f) || Date.now() - fs.statSync(f).mtimeMs > 14 * 864e5) {
        const r = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, { headers: { 'User-Agent': UA } });
        if (!r.ok) return res.status(502).json({ error: 'Kartenserver nicht erreichbar' });
        fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
      }
      res.setHeader('Content-Type', 'image/png'); res.setHeader('Cache-Control', 'private, max-age=86400'); res.sendFile(f);
    } catch (e) { res.status(502).json({ error: 'Kartenserver nicht erreichbar (Internetverbindung des Servers prüfen)' }); }
  });
  app.get('/api/studio/geocode', wrap(async (req, res) => {
    const q = s(req.query.q, 200); if (q.length < 3) return res.json([]);
    let r; try { r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=de&q=' + encodeURIComponent(q), { headers: { 'User-Agent': UA } }); } catch (e) { bad('Adresssuche nicht erreichbar (Internetverbindung des Servers prüfen)', 502); }
    if (!r.ok) bad('Adresssuche nicht erreichbar', 502);
    res.json((await r.json()).map(x => ({ name: x.display_name, lat: +x.lat, lon: +x.lon })));
  }));

  app.get('/api/studio/brand/:name', (req, res) => { const f = path.join(__dirname, 'brand', path.basename(req.params.name)); if (!/^[\w-]+\.png$/.test(req.params.name) || !fs.existsSync(f)) return res.status(404).end(); res.sendFile(f); });
  app.get('/api/studio/files/:name', (req, res) => {
    const n = path.basename(req.params.name);
    const f = path.join(dir, n);
    if (!/^img-[\w-]+\.(png|jpg)$/.test(n) || !fs.existsSync(f)) return res.status(404).end();
    res.setHeader('Content-Type', n.endsWith('.png') ? 'image/png' : 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.end(fs.readFileSync(f));
  });

  app.post('/api/studio/snippets', wrap((req, res) => {
    const b = req.body || {};
    const blocks = cleanBlocks(b.blocks);
    if (!blocks.length) bad('Kein Inhalt zum Speichern.');
    const title = s(b.title, 80).trim();
    if (!title) bad('Bitte einen Namen für den Baustein angeben.');
    const id = crypto.randomUUID();
    getDb().prepare('INSERT INTO studio_snippets (id, title, blocks_json, created_by) VALUES (?, ?, ?, ?)').run(id, title, JSON.stringify(blocks), uid(req));
    res.json({ id });
  }));
  app.delete('/api/studio/snippets/:id', wrap((req, res) => { getDb().prepare('DELETE FROM studio_snippets WHERE id = ?').run(req.params.id); res.json({ ok: true }); }));
  require('./maps').register(app, { getDb, dir, wrap, bad, uid, logger, pdfFonts: pdfr.fonts });
}

module.exports = { register };
