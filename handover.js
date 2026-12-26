// Übergabeprotokolle: Listen (Ausleihe, Rückgabe, Übergabe) mit Unterschriften vom iPad, PDF-Export.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const KINDS = { leih_ein: 'Leihe von extern (Einbuchung)', leih_aus: 'Verleih an extern (Ausgabe)', rueck: 'Rückgabe', uebergabe: 'Übergabe / Abnahme' };
const FD = path.join(__dirname, 'billing', 'fonts');
const brand = require('./brand');

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS handovers (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, nr INTEGER, kind TEXT NOT NULL DEFAULT 'leih_ein', partner TEXT, lines TEXT NOT NULL DEFAULT '[]', note TEXT,
    a_name TEXT, a_sig TEXT, b_name TEXT, b_sig TEXT, status TEXT NOT NULL DEFAULT 'offen', signed_at DATETIME,
    created_by TEXT, created_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_handover_project ON handovers(project_id)`);
  ['a_at', 'b_at', 'planned_date', 'planned_time'].forEach(c => { try { getDb().exec('ALTER TABLE handovers ADD COLUMN ' + c + ' TEXT'); } catch (e) {} });
  const stamp = s => s ? new Date(s).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
  const bad = (m, s = 400) => { throw Object.assign(new Error(m), { status: s }); };
  const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error(`[Handover] ${req.method} ${req.originalUrl}`, e); res.status(500).json({ error: 'Interner Fehler: ' + e.message }); } };
  const pday = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null), ptime = v => (/^\d{2}:\d{2}$/.test(String(v || '')) ? String(v) : null);
  const txt = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
  const sig = v => (typeof v === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 600000 ? v : null);
  const need = pid => {
    const db = getDb(); if (!db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) bad('Projekt nicht gefunden', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'handover'").get(pid);
    if (!m || m.removed) bad('Das Modul Übergabe ist in diesem Projekt nicht aktiviert.');
  };
  const rowOf = id => { const r = getDb().prepare('SELECT * FROM handovers WHERE id = ?').get(id); if (!r) bad('Protokoll nicht gefunden', 404); need(r.project_id); return r; };
  const lines = v => (Array.isArray(v) ? v : []).slice(0, 300).map(l => ({ name: txt(l && l.name, 160), qty: txt(l && l.qty, 20) || '1', note: txt(l && l.note, 200), ok: !!(l && l.ok) })).filter(l => l.name);
  const dto = (r, full) => ({ id: r.id, project_id: r.project_id, nr: r.nr, kind: r.kind, kind_label: KINDS[r.kind], partner: r.partner, lines: JSON.parse(r.lines || '[]'), note: r.note, a_name: r.a_name, b_name: r.b_name,
    has_a: !!r.a_sig, has_b: !!r.b_sig, status: r.status, signed_at: r.signed_at, created_name: r.created_name, created_at: r.created_at, a_at: r.a_at, b_at: r.b_at, planned_date: r.planned_date || null, planned_time: r.planned_time || null, ...(full ? { a_sig: r.a_sig, b_sig: r.b_sig } : {}) });

  app.get('/api/handover/:pid', wrap((req, res) => { need(req.params.pid);
    res.json({ items: getDb().prepare('SELECT * FROM handovers WHERE project_id = ? ORDER BY nr DESC').all(req.params.pid).map(r => dto(r)), kinds: KINDS }); }));
  app.get('/api/handover/item/:id', wrap((req, res) => res.json({ item: dto(rowOf(req.params.id), true) })));
  app.post('/api/handover/:pid', wrap((req, res) => { need(req.params.pid); const b = req.body || {}, db = getDb(), id = crypto.randomUUID();
    const nr = (db.prepare('SELECT MAX(nr) m FROM handovers WHERE project_id = ?').get(req.params.pid).m || 0) + 1;
    db.prepare('INSERT INTO handovers (id, project_id, nr, kind, partner, lines, note, created_by, created_name, planned_date, planned_time) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, req.params.pid, nr, KINDS[b.kind] ? b.kind : 'leih_ein', txt(b.partner, 160), JSON.stringify(lines(b.lines)), txt(b.note, 1000), String(req.user.userId || req.user.id), req.user.name, pday(b.planned_date), ptime(b.planned_time));
    res.json({ item: dto(db.prepare('SELECT * FROM handovers WHERE id = ?').get(id), true) }); }));
  app.put('/api/handover/item/:id', wrap((req, res) => { const r = rowOf(req.params.id), b = req.body || {};
    if (r.status === 'unterschrieben') bad('Das Protokoll ist unterschrieben und gesperrt.', 409);
    const kind = b.kind !== undefined ? (KINDS[b.kind] ? b.kind : r.kind) : r.kind, a = b.a_sig !== undefined ? sig(b.a_sig) : r.a_sig, bb = b.b_sig !== undefined ? sig(b.b_sig) : r.b_sig;
    const an = b.a_name !== undefined ? txt(b.a_name, 100) : r.a_name, bn = b.b_name !== undefined ? txt(b.b_name, 100) : r.b_name;
    const lock = b.finish === true; if (lock && !(a && bb && an && bn)) bad('Zum Abschließen fehlen Name und Unterschrift beider Seiten.');
    getDb().prepare('UPDATE handovers SET kind=?, partner=?, lines=?, note=?, a_name=?, a_sig=?, b_name=?, b_sig=?, a_at=?, b_at=?, status=?, signed_at=?, planned_date=?, planned_time=? WHERE id=?')
      .run(kind, b.partner !== undefined ? txt(b.partner, 160) : r.partner, b.lines !== undefined ? JSON.stringify(lines(b.lines)) : r.lines, b.note !== undefined ? txt(b.note, 1000) : r.note, an, a, bn, bb, a === r.a_sig ? r.a_at : (a ? new Date().toISOString() : null), bb === r.b_sig ? r.b_at : (bb ? new Date().toISOString() : null),
        lock ? 'unterschrieben' : 'offen', lock ? new Date().toISOString() : null, b.planned_date !== undefined ? pday(b.planned_date) : r.planned_date, b.planned_time !== undefined ? ptime(b.planned_time) : r.planned_time, r.id);
    res.json({ item: dto(getDb().prepare('SELECT * FROM handovers WHERE id = ?').get(r.id), true) }); }));
  app.delete('/api/handover/item/:id', wrap((req, res) => { const r = rowOf(req.params.id);
    if (r.status === 'unterschrieben') logger.warn(`[Handover] Unterschriebenes Protokoll Nr. ${r.nr} (${r.id}) gelöscht von ${req.user && req.user.name}`);
    getDb().prepare('DELETE FROM handovers WHERE id = ?').run(r.id); res.json({ ok: true }); }));

  app.get('/api/handover/item/:id/pdf', wrap(async (req, res) => {
    const r = rowOf(req.params.id), d = dto(r, true), p = getDb().prepare('SELECT name FROM projects WHERE id = ?').get(r.project_id);
    const PDF = require('pdfkit'), ok = fs.existsSync(path.join(FD, 'LiberationSans-Regular.ttf'));
    const pdf = new PDF({ size: 'A4', margins: { top: 48, bottom: 56, left: 48, right: 48 }, info: { Title: `Übergabeprotokoll ${d.nr}`, Creator: 'TechWaWi' } });
    let R = 'Helvetica', B = 'Helvetica-Bold'; if (ok) { pdf.registerFont('R', path.join(FD, 'LiberationSans-Regular.ttf')); pdf.registerFont('B', path.join(FD, 'LiberationSans-Bold.ttf')); R = 'R'; B = 'B'; }
    const chunks = []; pdf.on('data', c => chunks.push(c)); const done = new Promise(ok2 => pdf.on('end', () => ok2(Buffer.concat(chunks))));
    pdf.rect(0, 0, 595.28, 46).fill('#0E1726'); pdf.rect(0, 46, 297.64, 2.5).fill('#FFB020'); pdf.rect(297.64, 46, 297.64, 2.5).fill('#22D3EE');
    brand.stamp(pdf, 48, 15, { h: 16, size: 16, color: '#ffffff', ink: '#ffffff', opacity: 0.85, powered: true });
    pdf.on('pageAdded', () => brand.pageHeader(pdf, 48, 22, 499, `Übergabeprotokoll Nr. ${d.nr}`));
    const dt = s => s ? new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z').toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' }) : '';
    const X = 48, W = 499; pdf.font(B).fontSize(18).fillColor('#1d1d1f').text(`Übergabeprotokoll Nr. ${d.nr}`, X, 76, { width: W });
    pdf.font(R).fontSize(10.5).fillColor('#6e6e73').text(`${d.kind_label} · Projekt ${p ? p.name : ''}`).moveDown(0.6);
    pdf.fillColor('#1d1d1f').text(`Gegenstelle: ${d.partner || '-'}`).text(`Erstellt: ${dt(d.created_at)} von ${d.created_name || ''}`);
    if (d.signed_at) pdf.text(`Unterschrieben: ${dt(d.signed_at)}`); pdf.moveDown(0.8);
    const row = (a, b, c, y, bold) => { pdf.font(bold ? B : R).fontSize(10).fillColor('#1d1d1f'); pdf.text(a, X, y, { width: 30 }); pdf.text(b, X + 34, y, { width: 290 }); pdf.text(c, X + 330, y, { width: 40 }); };
    let y = pdf.y; pdf.rect(X, y - 3, W, 18).fill('#f5f5f7'); row('Nr.', 'Position', 'Menge', y, true); pdf.text('Bemerkung', X + 376, y, { width: 123 }); y += 20;
    d.lines.forEach((l, i) => { const h = Math.max(pdf.font(R).fontSize(10).heightOfString(l.name, { width: 290 }), pdf.heightOfString(l.note || ' ', { width: 123 })) + 6;
      if (y + h > 740) { pdf.addPage(); y = 48; } row(String(i + 1), l.name, l.qty, y); pdf.font(R).fontSize(10).fillColor('#6e6e73').text(l.note || '', X + 376, y, { width: 123 });
      pdf.moveTo(X, y + h - 2).lineTo(X + W, y + h - 2).strokeColor('#e5e5ea').lineWidth(0.5).stroke(); y += h; });
    pdf.fillColor('#1d1d1f'); if (d.note) { y += 6; pdf.font(B).text('Hinweise', X, y); pdf.font(R).text(d.note, X, pdf.y, { width: W }); y = pdf.y; }
    y += 20; if (y + 130 > 780) { pdf.addPage(); y = 48; }
    const box = (x, label, name, s, at) => { pdf.font(B).fontSize(10).fillColor('#6e6e73').text(label, x, y, { width: 230 }); pdf.rect(x, y + 14, 230, 70).strokeColor('#d2d2d7').lineWidth(0.7).stroke();
      if (s) try { pdf.image(Buffer.from(s.split(',')[1], 'base64'), x + 4, y + 16, { fit: [222, 66], align: 'center', valign: 'center' }); } catch (e) {}
      pdf.font(R).fontSize(10).fillColor('#1d1d1f').text(name || '', x, y + 88, { width: 230 }); if (at) pdf.font(R).fontSize(8.5).fillColor('#6e6e73').text(stamp(at), x, y + 102, { width: 230 }); };
    box(X, d.kind === 'leih_ein' || d.kind === 'rueck' ? 'Übergeben durch' : 'Übergeben durch (wir)', d.a_name, d.a_sig, d.a_at); box(X + 269, 'Empfangen durch', d.b_name, d.b_sig, d.b_at);
    pdf.end(); const buf = await done;
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ project: d.project_id, scope: 'handover:' + d.id, art: 'Übergabe Nr ' + d.nr, ext: 'pdf' }).name)}` }).send(buf); }));
}
module.exports = { register };
