// ═══════════════════════════════════════════════════════════════════════════════
// Projekt-Export als PDF: Eckdaten, Zeitplan, Packliste, Material, Notizen, Links,
// Dateien und eingebettete Bilder – die Abschnitte wählt der Nutzer vor dem Export.
// ═══════════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

const FONT_DIR = path.join(__dirname, 'billing', 'fonts');
const FONTS = { reg: ['WaWi-Regular', 'LiberationSans-Regular.ttf', 'Helvetica'], bold: ['WaWi-Bold', 'LiberationSans-Bold.ttf', 'Helvetica-Bold'], ital: ['WaWi-Italic', 'LiberationSans-Italic.ttf', 'Helvetica-Oblique'] };

const SECTIONS = ['overview', 'schedule', 'packlist', 'material', 'notes', 'links', 'files', 'images'];

// Emojis und andere Zeichen, die die eingebettete Schrift nicht kennt, entfernen
const safe = (s) => String(s === null || s === undefined ? '' : s)
  .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}​-‍﻿]/gu, '').replace(/−/g, '-').trim();
const dateDE = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
const weekday = (s) => { const d = new Date(String(s).slice(0, 10) + 'T12:00:00'); return isNaN(d) ? '' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]; };
const sizeStr = (n) => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB';

const brand = require('./brand');
async function buildProjectPdf(data, sections, opts = {}) {
  let PDFDocument;
  try { PDFDocument = require('pdfkit'); } catch (e) {
    const err = new Error('Die PDF-Komponente ist auf dem Server nicht installiert. Bitte im Programmordner „npm install“ ausführen.'); err.status = 503; throw err;
  }
  let sharp = null; try { sharp = require('sharp'); } catch (e) {}
  const want = new Set(sections.filter(s => SECTIONS.includes(s)));
  const { project: p, events, items, cases, entries } = data;

  const pdf = new PDFDocument({ size: 'A4', margins: { top: 48, bottom: 56, left: 48, right: 48 }, bufferPages: true, lang: 'de-DE',
    info: { Title: safe(`Projekt ${p.name}`), Creator: 'TechWaWi', Producer: 'TechWaWi' } });
  const F = {};
  const haveFonts = Object.values(FONTS).every(f => fs.existsSync(path.join(FONT_DIR, f[1])));
  for (const [k, f] of Object.entries(FONTS)) { if (haveFonts) { pdf.registerFont(f[0], path.join(FONT_DIR, f[1])); F[k] = f[0]; } else F[k] = f[2]; }
  const chunks = []; pdf.on('data', c => chunks.push(c));
  const done = new Promise((res, rej) => { pdf.on('end', () => res(Buffer.concat(chunks))); pdf.on('error', rej); });

  const ACC = '#0a6cff', INK = '#1d1d1f', GREY = '#6e6e73', LINE = '#d2d2d7', ZEBRA = '#f5f5f7';
  const X = 48, W = 595.28 - 96, BOTTOM = 841.89 - 56;
  const ensure = (h) => { if (pdf.y + h > BOTTOM) pdf.addPage(); };
  const text = (t, o = {}) => pdf.font(o.bold ? F.bold : o.ital ? F.ital : F.reg).fontSize(o.size || 10).fillColor(o.color || INK).text(safe(t), o.x ?? X, o.y ?? pdf.y, { width: o.width ?? W, ...(o.opts || {}) });
  const h = (t, o = {}) => { pdf.font(o.bold ? F.bold : F.reg).fontSize(o.size || 10); return pdf.heightOfString(safe(t) || ' ', { width: o.width ?? W }); };

  function section(title, count) {
    ensure(60); pdf.moveDown(0.8);
    const y = pdf.y;
    pdf.rect(X, y + 1, 3, 15).fill(ACC);
    text(title, { bold: true, size: 14, x: X + 10, y, width: W - 10 });
    if (count !== undefined) text(String(count), { size: 10, color: GREY, x: X, y: y + 3, width: W, opts: { align: 'right' } });
    pdf.y = y + 22;
    pdf.moveTo(X, pdf.y).lineTo(X + W, pdf.y).lineWidth(0.5).strokeColor(LINE).stroke(); pdf.y += 6;
  }
  // Tabellenzeile: cols = [{w, t, bold, color, size, align, check}]
  let zebra = false;
  function row(cols, o = {}) {
    const pad = 4;
    const hs = cols.map(c => c.check ? 10 : h(c.t, { bold: c.bold, size: c.size, width: c.w - 2 * pad }) + (c.sub ? h(c.sub, { size: 8, width: c.w - 2 * pad }) + 1 : 0));
    const rh = Math.max(...hs) + 2 * pad;
    if (pdf.y + rh > BOTTOM) { pdf.addPage(); zebra = false; if (o.head) row(o.head.cols, { header: true }); }
    const y = pdf.y; let x = X;
    if (o.header) pdf.rect(X, y, W, rh).fill('#e9e9ee'); else if (zebra) pdf.rect(X, y, W, rh).fill(ZEBRA);
    if (!o.header) zebra = !zebra;
    cols.forEach(c => {
      if (c.check) { pdf.rect(x + pad + 1, y + pad + 1, 9, 9).lineWidth(0.8).strokeColor(GREY).stroke(); }
      else {
        text(c.t, { bold: c.bold || o.header, size: o.header ? 8.5 : c.size, color: o.header ? GREY : c.color, x: x + pad, y: y + pad, width: c.w - 2 * pad, opts: { align: c.align || 'left' } });
        if (c.sub) text(c.sub, { size: 8, color: GREY, x: x + pad, y: y + pad + h(c.t, { bold: c.bold, size: c.size, width: c.w - 2 * pad }) + 1, width: c.w - 2 * pad });
      }
      x += c.w;
    });
    pdf.y = y + rh;
  }
  const table = (head, rows) => { zebra = false; const hd = { cols: head }; row(head, { header: true }); rows.forEach(r => row(r, { head: hd })); pdf.y += 4; };
  const empty = (t) => { text(t, { ital: true, color: GREY }); pdf.moveDown(0.5); };

  // ── Deckblatt + Kopfzeile ──
  const statusLabel = p.status === 'completed' ? 'Abgeschlossen' : p.status === 'archived' ? 'Archiviert' : 'Aktiv';
  const period = p.start_date ? dateDE(p.start_date) + (p.end_date && p.end_date !== p.start_date ? ' – ' + dateDE(p.end_date) : '') : '';
  brand.cover(pdf, { w: 595.28, h: 841.89 }, { title: safe(p.name), subtitle: 'Projektbericht', titleSize: 32,
    meta: [['Kunde', safe(p.customer_name || '')], ['Zeitraum', period], ['Status', statusLabel], ['Erstellt am', new Date().toLocaleDateString('de-DE')], ['Ersteller', safe(opts.user || '')], ['Firma', safe(opts.company || '')]] });
  pdf.addPage(); pdf.y = 48;
  brand.pageHeader(pdf, X, 26, W, safe(`Projektbericht · ${p.name}`)); pdf.on('pageAdded', () => brand.pageHeader(pdf, X, 26, W, safe(`Projektbericht · ${p.name}`)));
  pdf.y = 56;

  if (want.has('overview')) {
    section('Übersicht');
    if (p.description) { text(p.description, { size: 10.5 }); pdf.moveDown(0.6); }
    const facts = [
      ['Zeitraum', p.start_date ? dateDE(p.start_date) + (p.end_date && p.end_date !== p.start_date ? ' – ' + dateDE(p.end_date) : '') : 'nicht festgelegt'],
      ['Kunde', p.customer_name || '–'],
      ['Status', statusLabel],
      ['Equipment', `${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'}`],
      ['Material', `${entries.filter(e => e.kind === 'material').length}`],
      ['Termine', `${events.length}`],
      ['Dateien', `${entries.filter(e => e.kind === 'file').length}`]
    ];
    facts.forEach(([k, v]) => { const y = pdf.y; text(k, { size: 10, color: GREY, width: 110 }); text(v, { size: 10, x: X + 120, y, width: W - 120 }); pdf.y = Math.max(pdf.y, y + 14); });
    pdf.moveDown(0.4);
  }

  if (want.has('schedule')) {
    section('Zeitplan', events.length || undefined);
    if (!events.length) empty('Keine Termine im Projekt.');
    else {
      let lastDate = '';
      events.forEach(e => {
        if (e.date !== lastDate) { lastDate = e.date; ensure(40); pdf.y += 4; text(`${weekday(e.date)}, ${dateDE(e.date)}`, { bold: true, size: 11, color: ACC }); pdf.y += 1; }
        const time = [e.start_time, e.end_time].filter(Boolean).join(' – ') || 'ganztägig';
        const det = [e.people ? 'Personen: ' + e.people : '', e.notes].filter(Boolean).join('\n');
        row([{ w: 92, t: time, color: GREY }, { w: W - 92, t: e.title, bold: true, sub: det || undefined }]);
      });
      pdf.y += 4;
    }
  }

  if (want.has('packlist')) {
    section('Packliste', items.length || undefined);
    if (!items.length) empty('Keine Artikel oder Cases im Projekt.');
    else {
      const groups = new Map();
      items.forEach(pi => { const k = pi.case_id ? 'Cases' : (pi.location_name || 'Kein Lagerort'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(pi); });
      [...groups.entries()].sort(([a], [b]) => a === 'Cases' ? -1 : b === 'Cases' ? 1 : a.localeCompare(b, 'de')).forEach(([loc, list]) => {
        ensure(60); text(loc, { bold: true, size: 11 }); pdf.y += 3;
        const rows = [];
        list.sort((a, b) => String(a.item_name || a.case_name).localeCompare(String(b.item_name || b.case_name), 'de', { numeric: true })).forEach(pi => {
          const parts = (pi.parts || []).map(x => x.name + (x.qty > 1 ? ' ×' + x.qty : '')).join(', ');
          if (pi.case_id) {
            const cs = cases[pi.case_id] || { items: [], parts: [] };
            const inside = cs.items.map(i => i.name).join(', ');
            const cparts = cs.parts.map(x => x.name + (x.qty > 1 ? ' ×' + x.qty : '')).join(', ');
            rows.push([{ check: true, w: 24 }, { w: 230, t: (pi.case_name || 'Case') + (pi.is_extra ? '  (Nachtrag)' : ''), bold: true, sub: [inside ? 'Inhalt: ' + inside : '', cparts ? 'Zubehör: ' + cparts : ''].filter(Boolean).join('\n') || undefined }, { w: 140, t: 'Case', color: GREY }, { w: W - 394, t: '' }]);
          } else rows.push([{ check: true, w: 24 }, { w: 230, t: (pi.item_name || 'Artikel') + (pi.is_extra ? '  (Nachtrag)' : ''), bold: true, sub: [pi.is_external ? 'Fremdbestand' + (pi.external_owner ? ' · ' + pi.external_owner : '') : '', parts ? 'Zubehör: ' + parts : ''].filter(Boolean).join(' · ') || undefined }, { w: 140, t: pi.category_name || '–', color: GREY }, { w: W - 394, t: pi.serial_number ? 'SN ' + pi.serial_number : '', color: GREY, size: 9 }]);
        });
        table([{ w: 24, t: '' }, { w: 230, t: 'Artikel' }, { w: 140, t: 'Kategorie' }, { w: W - 394, t: 'Seriennummer' }], rows);
      });
    }
  }

  const mats = entries.filter(e => e.kind === 'material');
  if (want.has('material')) {
    section('Freie Positionen (nicht im System)', mats.length || undefined);
    if (!mats.length) empty('Keine freien Positionen im Projekt.');
    else table([{ w: 24, t: '' }, { w: 230, t: 'Bezeichnung' }, { w: 50, t: 'Anzahl' }, { w: 110, t: 'Verantwortlich' }, { w: W - 414, t: 'Hinweis' }],
      mats.map(m => [{ check: true, w: 24 }, { w: 230, t: m.title, bold: true }, { w: 50, t: m.qty + '×' }, { w: 110, t: m.assigned_user_name || '', color: GREY }, { w: W - 414, t: m.body || '', color: GREY, size: 9 }]));
  }

  const notes = entries.filter(e => e.kind === 'note');
  if (want.has('notes')) {
    section('Notizen', notes.length || undefined);
    if (!notes.length) empty('Keine Notizen im Projekt.');
    notes.forEach(n => {
      const hh = (n.title ? h(n.title, { bold: true, size: 11 }) + 2 : 0) + h(n.body || ' ', { size: 10 }) + 10;
      ensure(Math.min(hh, 120));
      if (n.title) text(n.title, { bold: true, size: 11 });
      if (n.body) text(n.body, { size: 10 });
      pdf.y += 8;
    });
  }

  const links = entries.filter(e => e.kind === 'link');
  if (want.has('links')) {
    section('Links', links.length || undefined);
    if (!links.length) empty('Keine Links im Projekt.');
    links.forEach(l => {
      ensure(34);
      if (l.title) text(l.title, { bold: true, size: 10.5 });
      pdf.font(F.reg).fontSize(9).fillColor(ACC).text(safe(l.url), X, pdf.y, { width: W, link: l.url, underline: true });
      pdf.y += 6;
    });
  }

  const files = entries.filter(e => e.kind === 'file');
  if (want.has('files')) {
    section('Dateien', files.length || undefined);
    if (!files.length) empty('Keine Dateien im Projekt.');
    else table([{ w: W - 130, t: 'Datei' }, { w: 60, t: 'Typ' }, { w: 70, t: 'Größe', align: 'right' }],
      files.map(f => [{ w: W - 130, t: f.title || f.file_name, bold: true, sub: f.file_name && f.file_name !== f.title ? f.file_name : undefined },
        { w: 60, t: (path.extname(f.file_name || '').slice(1) || 'Datei').toUpperCase(), color: GREY }, { w: 70, t: sizeStr(f.file_size), color: GREY, align: 'right' }]));
  }

  if (want.has('images')) {
    const imgs = files.filter(f => f.is_image && (f.file_path || f._abs));
    // Bilder parallel verkleinern (alle Kerne), danach der Reihe nach einsetzen
    const prep = async f => {
      let buf = null;
      try {
        const abs = f._abs || path.join(opts.publicDir, f.file_path);
        if (!f._abs && !abs.startsWith(path.join(opts.publicDir, 'uploads'))) return null;
        buf = await fs.promises.readFile(abs);
        const ext = path.extname(abs).toLowerCase();
        if (sharp) buf = await sharp(buf).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
        else if (!['.jpg', '.jpeg', '.png'].includes(ext)) buf = null;
      } catch (e) { buf = null; }
      return buf;
    };
    const bufs = new Array(imgs.length); let nx = 0;
    await Promise.all(Array.from({ length: Math.min(imgs.length, require('os').cpus().length + 1) }, async () => { while (nx < imgs.length) { const i = nx++; bufs[i] = await prep(imgs[i]); } }));
    for (let ii = 0; ii < imgs.length; ii++) {
      const f = imgs[ii], buf = bufs[ii]; bufs[ii] = null;
      if (!buf) continue;
      pdf.addPage();
      text(f.title || f.file_name || 'Bild', { bold: true, size: 12 });
      pdf.y += 6;
      try { pdf.image(buf, X, pdf.y, { fit: [W, BOTTOM - pdf.y - 10], align: 'center' }); } catch (e) { empty('Bild konnte nicht eingebettet werden.'); }
    }
  }

  // ── Fußzeile auf allen Seiten ──
  const range = pdf.bufferedPageRange();
  const stamp = new Date().toLocaleDateString('de-DE');
  for (let i = range.start + 1; i < range.start + range.count; i++) {
    pdf.switchToPage(i);
    const m = pdf.page.margins.bottom; pdf.page.margins.bottom = 0; // sonst legt pdfkit beim Schreiben unterhalb des Randes eine neue Seite an
    pdf.moveTo(X, 841.89 - 42).lineTo(X + W, 841.89 - 42).lineWidth(0.5).strokeColor(LINE).stroke();
    pdf.font(F.reg).fontSize(8).fillColor(GREY);
    pdf.text(safe(`${p.name} · erstellt am ${stamp}`), X, 841.89 - 34, { width: W / 2 - 50, lineBreak: false, ellipsis: true });
    pdf.text(`Seite ${i - range.start} von ${range.count - 1}`, X + W - 80, 841.89 - 34, { width: 80, align: 'right', lineBreak: false });
    pdf.page.margins.bottom = m;
  }
  pdf.end();
  return done;
}

module.exports = { buildProjectPdf, SECTIONS };
