'use strict';
// Karten (Stufe 1): gespeicherte Lage- und Streckenpläne pro Projekt auf OpenStreetMap-Basis.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const SYMS = require('../public/js/map-symbols.js');
const brand = require('../brand');
const symName = (k) => (SYMS.find(x => x.k === k) || {}).n || k;
const s = (v, n) => String(v == null ? '' : v).slice(0, n);
const num = (v, lo, hi, d = 0) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const COLOR = (c, d) => /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d;
const R = 6371008.8;
const rad = (d) => d * Math.PI / 180;
function lengthM(pts) { let t = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dl = rad(b.lat - a.lat), dn = rad(b.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dn / 2) ** 2; t += 2 * R * Math.asin(Math.sqrt(h)); } return t; }
function areaM2(pts) { if (pts.length < 3) return 0; const lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length, k = Math.cos(rad(lat0)); const xy = pts.map(p => [rad(p.lon) * R * k, rad(p.lat) * R]); let a = 0; for (let i = 0; i < xy.length; i++) { const [x1, y1] = xy[i], [x2, y2] = xy[(i + 1) % xy.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; }
const fmtM = (m) => m >= 1000 ? (m / 1000).toFixed(2).replace('.', ',') + ' km' : Math.round(m) + ' m';
const fmtA = (a) => a >= 10000 ? (a / 10000).toFixed(2).replace('.', ',') + ' ha' : Math.round(a) + ' m²';

const gehzeit = (m) => { const min = Math.max(1, Math.round(m / 50)); return min >= 60 ? Math.floor(min / 60) + ' h ' + (min % 60 ? (min % 60) + ' min' : '') : min + ' min'; };
function mapTable(state, kind) {
  const lay = new Map(state.layers.map(l => [l.id, l]));
  const vis = state.items.filter(i => (lay.get(i.layer) || {}).visible !== false);
  if (kind === 'map_strecken') {
    const ls = vis.filter(i => i.t === 'line');
    if (!ls.length) return { type: 'note', tone: 'info', text: 'In der Karte sind noch keine Strecken gezeichnet.' };
    const rows = ls.map((i, n) => [i.label || 'Strecke ' + (n + 1), fmtM(lengthM(i.pts)), gehzeit(lengthM(i.pts))]);
    const tot = ls.reduce((a, i) => a + lengthM(i.pts), 0);
    rows.push(['Gesamt', fmtM(tot), gehzeit(tot)]);
    return { type: 'table', cols: ['Abschnitt', 'Länge', 'Dauer bei 3 km/h'], rows };
  }
  const agg = new Map();
  vis.filter(i => i.t === 'sym').forEach(i => { const e = agg.get(i.sym) || { n: symName(i.sym), q: 0, l: [] }; e.q++; if (i.label) e.l.push(i.label); agg.set(i.sym, e); });
  if (!agg.size) return { type: 'note', tone: 'info', text: 'In der Karte sind noch keine Symbole gesetzt.' };
  return { type: 'table', cols: ['Anzahl', 'Symbol', 'Bezeichnungen'], rows: [...agg.values()].sort((a, b) => a.n.localeCompare(b.n, 'de')).map(e => [String(e.q), e.n, e.l.slice(0, 8).join(', ') + (e.l.length > 8 ? ' …' : '')]) };
}

function cleanState(st) {
  st = st && typeof st === 'object' ? st : {};
  const v = st.view || {};
  const layers = (Array.isArray(st.layers) ? st.layers : []).slice(0, 12).map((l, i) => ({ id: s(l.id || 'l' + i, 20), name: s(l.name, 60) || 'Ebene ' + (i + 1), visible: l.visible !== false }));
  if (!layers.length) layers.push({ id: 'l0', name: 'Strecke', visible: true });
  const ids = new Set(layers.map(l => l.id));
  const items = (Array.isArray(st.items) ? st.items : []).slice(0, 600).map(it => {
    const t = ['line', 'area', 'text', 'pin', 'circle', 'sym'].includes(it.t) ? it.t : null; if (!t) return null;
    const pts = (Array.isArray(it.pts) ? it.pts : []).slice(0, 500).map(p => ({ lat: num(p.lat, -85, 85), lon: num(p.lon, -180, 180) }));
    const min = t === 'line' ? 2 : t === 'area' ? 3 : 1; if (pts.length < min) return null;
    return { id: s(it.id || crypto.randomBytes(4).toString('hex'), 20), t, layer: ids.has(it.layer) ? it.layer : layers[0].id, pts: t === 'text' || t === 'pin' || t === 'circle' || t === 'sym' ? pts.slice(0, 1) : pts,
      label: s(it.label, 120), color: COLOR(it.color, '#d33a2c'), dash: !!it.dash, w: num(it.w, 1, 14, 4), r: t === 'circle' ? num(it.r, 1, 50000, 100) : undefined, arrow: t === 'line' ? !!it.arrow : undefined,
      sym: t === 'sym' ? (/^[a-z0-9]{2,16}$/.test(it.sym || '') ? it.sym : 'info') : undefined, rot: t === 'sym' ? num(it.rot, -360, 360, 0) : undefined, scale: t === 'sym' ? num(it.scale, 0.5, 3, 1) : undefined };
  }).filter(Boolean);
  const lg = st.legend && typeof st.legend === 'object' ? st.legend : {}; const KEY = /^[\w#.-]{1,40}$/;
  const legend = { on: lg.on !== false, hide: (Array.isArray(lg.hide) ? lg.hide : []).filter(k => KEY.test(String(k))).slice(0, 200).map(String),
    names: Object.fromEntries(Object.entries(lg.names && typeof lg.names === 'object' ? lg.names : {}).filter(([k]) => KEY.test(k)).slice(0, 200).map(([k, val]) => [k, s(val, 120)])),
    extra: (Array.isArray(lg.extra) ? lg.extra : []).slice(0, 20).map(x => ({ id: s(x.id || crypto.randomBytes(3).toString('hex'), 20).replace(/[^\w-]/g, ''), label: s(x.label, 120), color: COLOR(x.color, '#888888') })) };
  const sh = st.sheet && typeof st.sheet === 'object' ? st.sheet : {};
  return { view: { lat: num(v.lat, -85, 85, 51), lon: num(v.lon, -180, 180, 10.2), z: Math.round(num(v.z, 1, 19, 6)) }, layers, items, legend, sheet: { sub: s(sh.sub, 160), by: s(sh.by, 160), disc: s(sh.disc, 1500) } };
}

function register(app, { getDb, dir, wrap, bad, uid, logger, pdfFonts }) {
  const db0 = getDb();
  db0.exec(`CREATE TABLE IF NOT EXISTS studio_maps (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, state_json TEXT NOT NULL DEFAULT '{}', has_preview INTEGER NOT NULL DEFAULT 0,
    created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_studio_maps_project ON studio_maps(project_id);`);
  const mdir = path.join(dir, 'maps'); fs.mkdirSync(mdir, { recursive: true });
  const prev = (id) => path.join(mdir, id + '.png');
  const load = (id) => { const r = getDb().prepare('SELECT * FROM studio_maps WHERE id = ?').get(String(id)); if (!r) bad('Karte nicht gefunden', 404); return r; };
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } });
  const view = (r) => ({ id: r.id, project_id: r.project_id, title: r.title, state: cleanState(JSON.parse(r.state_json || '{}')), has_preview: !!r.has_preview, updated_at: r.updated_at });

  app.get('/api/studio/maps', wrap((req, res) => {
    const rows = getDb().prepare('SELECT id, title, has_preview, updated_at FROM studio_maps WHERE project_id = ? ORDER BY updated_at DESC').all(String(req.query.project_id || ''));
    res.json(rows);
  }));
  app.post('/api/studio/maps', wrap((req, res) => {
    const db = getDb(); const b = req.body || {}; const id = crypto.randomBytes(8).toString('hex');
    let state = {}, title = s(b.title, 120).trim() || 'Neue Karte', has = 0;
    if (b.copy_from) { const src = load(b.copy_from); state = JSON.parse(src.state_json || '{}'); title = s(b.title, 120).trim() || src.title + ' (Kopie)'; if (src.has_preview && fs.existsSync(prev(src.id))) { fs.copyFileSync(prev(src.id), prev(id)); has = 1; } }
    if (!b.project_id) bad('Projekt fehlt');
    db.prepare('INSERT INTO studio_maps (id, project_id, title, state_json, has_preview, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(id, String(b.project_id), title, JSON.stringify(cleanState(state)), has, uid(req));
    res.json({ id });
  }));
  app.get('/api/studio/maps/brand', wrap((req, res) => {
    const db = getDb(); const prof = db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at LIMIT 1').get() || {};
    const u = db.prepare("SELECT TRIM(name || ' ' || COALESCE(last_name, '')) AS name FROM users WHERE id = ?").get(String(uid(req) || '')) || {};
    const firm = prof.company_name || prof.owner_name || '';
    res.json({ name: firm, user: u.name || '', by: [u.name, firm].filter(Boolean).join(', '), logo: prof.logo_path ? `/api/billing/logo/${encodeURIComponent(path.basename(prof.logo_path))}` : null });
  }));
  app.get('/api/studio/maps/:id', wrap((req, res) => res.json(view(load(req.params.id)))));
  app.put('/api/studio/maps/:id', wrap((req, res) => {
    const r = load(req.params.id); const b = req.body || {};
    getDb().prepare('UPDATE studio_maps SET title = ?, state_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(s(b.title, 120).trim() || r.title, JSON.stringify(cleanState(b.state)), r.id);
    res.json({ ok: true, updated_at: getDb().prepare('SELECT updated_at FROM studio_maps WHERE id = ?').get(r.id).updated_at });
  }));
  app.delete('/api/studio/maps/:id', wrap((req, res) => { const r = load(req.params.id); getDb().prepare('DELETE FROM studio_maps WHERE id = ?').run(r.id); try { fs.unlinkSync(prev(r.id)); } catch (e) {} try { fs.unlinkSync(sheetF(r.id)); sheetsOf(r.id).forEach(f => fs.unlinkSync(f)); } catch (e) {} res.json({ ok: true }); }));

  app.post('/api/studio/maps/:id/preview', (req, res, next) => upload.single('file')(req, res, err => { if (err) return res.status(400).json({ error: err.message }); next(); }), wrap((req, res) => {
    const r = load(req.params.id); if (!req.file) bad('Keine Datei');
    const b = req.file.buffer; if (!b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) bad('Nur PNG');
    fs.writeFileSync(prev(r.id), b); getDb().prepare('UPDATE studio_maps SET has_preview = 1 WHERE id = ?').run(r.id); res.json({ ok: true });
  }));
  const sheetF = (id, n = 0) => path.join(mdir, id + (n ? '-sheet' + n : '-sheet') + '.jpg');
  const sheetsOf = (id) => { const o = []; for (let n = 1; n < 40 && fs.existsSync(sheetF(id, n)); n++) o.push(sheetF(id, n)); return o; };
  app.post('/api/studio/maps/:id/sheet', (req, res, next) => upload.single('file')(req, res, err => { if (err) return res.status(400).json({ error: err.message }); next(); }), wrap((req, res) => {
    const r = load(req.params.id); if (!req.file) bad('Keine Datei'); const b = req.file.buffer;
    if (!(b[0] === 0xff && b[1] === 0xd8)) bad('Nur JPEG');
    const n = Math.max(0, Math.min(39, parseInt(req.query.i, 10) || 0)); if (n === 0) sheetsOf(r.id).forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
    fs.writeFileSync(sheetF(r.id, n), b); res.json({ ok: true });
  }));
  app.get('/api/studio/maps/:id/preview.png', wrap((req, res) => { const r = load(req.params.id); if (!r.has_preview || !fs.existsSync(prev(r.id))) bad('Noch kein Bild gespeichert', 404); res.setHeader('Content-Type', 'image/png'); res.setHeader('Cache-Control', 'no-cache'); res.end(fs.readFileSync(prev(r.id))); }));

  // Bild für Dokumente: aktuelles Kartenbild als Studio-Bild bereitstellen
  const syncImg = (id) => { const f = 'img-map-' + id + '.png'; if (!fs.existsSync(prev(id))) return ''; fs.copyFileSync(prev(id), path.join(dir, f)); return f; };
  app.post('/api/studio/maps/:id/sync', wrap((req, res) => { const r = load(req.params.id); const f = syncImg(r.id); if (!f) bad('Die Karte hat noch kein Bild. Karte im Editor öffnen und kurz warten.', 409); res.json({ file: f, title: r.title, updated_at: r.updated_at }); }));
  app.get('/api/studio/maps/:id/meta', wrap((req, res) => { const r = load(req.params.id); res.json({ id: r.id, title: r.title, updated_at: r.updated_at, has_preview: !!r.has_preview }); }));
  app.get('/api/studio/maps/:id/material.csv', wrap((req, res) => {
    const r = load(req.params.id); const v = view(r); const lay = new Map(v.state.layers.map(l => [l.id, l]));
    const rows = [['Anzahl', 'Symbol', 'Bezeichnungen', 'Ebene']]; const agg = new Map();
    v.state.items.filter(i => i.t === 'sym').forEach(i => { const k = i.sym + '|' + i.layer; const e = agg.get(k) || { n: symName(i.sym), q: 0, l: [], y: (lay.get(i.layer) || {}).name || '' }; e.q++; if (i.label) e.l.push(i.label); agg.set(k, e); });
    [...agg.values()].forEach(e => rows.push([e.q, e.n, e.l.join(', '), e.y]));
    const csv = '\ufeff' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ project: r.project_id, scope: 'map:' + r.id, title: r.title, art: 'Materialliste', ext: 'csv' }).name)}`); res.end(csv);
  }));

  // PDF: Karte im Querformat mit Legende und Messwerten
  app.get('/api/studio/maps/:id/pdf', wrap(async (req, res) => {
    const r = load(req.params.id); const v = view(r);
    let PDFDocument; try { PDFDocument = require('pdfkit'); } catch (e) { bad('Die PDF-Komponente ist auf dem Server nicht installiert (npm install).', 503); }
    const pdf = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: r.title } });
    const chunks = []; pdf.on('data', c => chunks.push(c));
    const done = new Promise(ok => pdf.on('end', ok));
    const F = pdfFonts(pdf); const MM = 2.834645669, Wd = 297 * MM, Ht = 210 * MM, M = 14 * MM;
    const hasSheet = fs.existsSync(sheetF(r.id));
    if (hasSheet) pdf.image(sheetF(r.id), 0, 0, { width: Wd, height: Ht });
    else pdf.font(F.head).fontSize(17).fillColor('#1d1d1f').text(r.title, M, M, { width: Wd - 2 * M, lineBreak: false });
    const top = M + 28;
    const legW = 62 * MM, mapW = Wd - 2 * M - legW - 10, mapH = Ht - top - M - 14;
    if (!hasSheet && r.has_preview && fs.existsSync(prev(r.id))) {
      const im = pdf.openImage(prev(r.id)); const sc = Math.min(mapW / im.width, mapH / im.height); const w = im.width * sc, h = im.height * sc;
      pdf.image(prev(r.id), M, top, { width: w, height: h }); pdf.save().lineWidth(.5).strokeColor('#bbbbbb').rect(M, top, w, h).stroke().restore();
    } else if (!hasSheet) pdf.font(F.reg).fontSize(10).fillColor('#888').text('Noch kein Kartenbild gespeichert. Karte im Editor öffnen und speichern.', M, top);
    let y = top; const x = Wd - M - legW;
    if (!hasSheet) pdf.font(F.bold).fontSize(10).fillColor('#1d1d1f').text('Legende', x, y); y += 18;
    const layers = new Map(v.state.layers.map(l => [l.id, l]));
    let nPin = 0; const lines = [];
    v.state.items.forEach(it => { const l = layers.get(it.layer); if (l && !l.visible) return;
      if (it.t === 'pin') { nPin++; lines.push([it.color, 'pin', `${nPin} ${it.label || 'Markierung'}`]); }
      else if (it.t === 'line') lines.push([it.color, it.dash ? 'dash' : 'line', `${it.label || 'Strecke'}: ${fmtM(lengthM(it.pts))}`]);
      else if (it.t === 'area') lines.push([it.color, 'area', `${it.label || 'Fläche'}: ${fmtA(areaM2(it.pts))}`]);
      else if (it.t === 'circle') lines.push([it.color, 'area', `${it.label || 'Radius'}: ${Math.round(it.r)} m`]); });
    const mat = mapTable(v.state, 'map_material'); const strk = mapTable(v.state, 'map_strecken');
    const sc = new Map(); v.state.items.forEach(i => { const l = layers.get(i.layer); if (i.t === 'sym' && !(l && !l.visible)) { const e = sc.get(i.sym) || { n: symName(i.sym), q: 0, c: (SYMS.find(x => x.k === i.sym) || {}).c || '#555' }; e.q++; sc.set(i.sym, e); } });
    sc.forEach(e => lines.push([e.c, 'pin', `${e.q} × ${e.n}`]));
    (hasSheet ? [] : lines.slice(0, 40)).forEach(([c, k, t]) => {
      if (y > Ht - M - 20) return;
      if (k === 'area' || k === 'pin') pdf.save().rect(x, y + 1, 12, 8).fill(c).restore(); else { pdf.save().lineWidth(2.4).strokeColor(c); if (k === 'dash') pdf.dash(3, { space: 2 }); pdf.moveTo(x, y + 5).lineTo(x + 12, y + 5).stroke().restore(); }
      pdf.font(F.reg).fontSize(8.6).fillColor('#1d1d1f'); const hh = pdf.heightOfString(t, { width: legW - 18 }); pdf.text(t, x + 18, y, { width: legW - 18 }); y += Math.max(13, hh + 4);
    });
    if (!hasSheet) pdf.font(F.reg).fontSize(7.5).fillColor('#888').text(`Kartendaten © OpenStreetMap-Mitwirkende · Stand ${new Date().toLocaleDateString('de-DE')}`, M, Ht - M - 4, { width: Wd - 2 * M, lineBreak: false });
    if (!hasSheet) brand.stamp(pdf, Wd - M, Ht - M - 6, { h: 8, align: 'right' });
    const addPage = (title, tb, w3) => {
      if (tb.type !== 'table') return; pdf.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
      pdf.font(F.head).fontSize(15).fillColor('#1d1d1f').text(r.title + ': ' + title, M, M, { lineBreak: false }); pdf.font(F.reg).fontSize(7.5).fillColor('#888').text([v.state.sheet.by, 'Kartendaten © OpenStreetMap-Mitwirkende', 'Stand ' + new Date().toLocaleDateString('de-DE')].filter(Boolean).join(' · '), M, Ht - M - 4, { width: Wd - 2 * M, lineBreak: false }); let yy = M + 30; const cw = w3 || [60, 190, Wd - 2 * M - 250];
      const colX = (i) => M + cw.slice(0, i).reduce((a, b) => a + b, 0);
      pdf.font(F.bold).fontSize(9); tb.cols.forEach((c, i) => pdf.fillColor('#555').text(c, colX(i), yy, { width: cw[i] - 8, lineBreak: false })); yy += 16; pdf.save().lineWidth(.6).strokeColor('#999').moveTo(M, yy - 3).lineTo(Wd - M, yy - 3).stroke().restore();
      tb.rows.forEach(r => { if (yy > Ht - M - 20) return; let hmax = 12; pdf.font(F.reg).fontSize(9.4).fillColor('#1d1d1f'); r.forEach((c, i) => { const hh = pdf.heightOfString(String(c), { width: cw[i] - 8 }); hmax = Math.max(hmax, hh); pdf.text(String(c), colX(i), yy, { width: cw[i] - 8 }); }); yy += hmax + 6; pdf.save().lineWidth(.3).strokeColor('#ddd').moveTo(M, yy - 3).lineTo(Wd - M, yy - 3).stroke().restore(); });
      brand.stamp(pdf, Wd - M, Ht - M - 6, { h: 8, align: 'right' });
    };
    sheetsOf(r.id).forEach(f => { pdf.addPage({ size: 'A4', layout: 'landscape', margin: 0 }); pdf.image(f, 0, 0, { width: Wd, height: Ht }); });
    addPage('Materialliste', mat); addPage('Strecken', strk, [220, 100, Wd - 2 * M - 320]);
    pdf.end(); await done;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(app.exportName({ project: r.project_id, scope: 'map:' + r.id, title: r.title, art: 'Karte', ext: 'pdf', bump: !!req.query.download }).name)}`);
    res.end(Buffer.concat(chunks));
  }));
}
module.exports = { register, cleanState, lengthM, areaM2, mapTable };
