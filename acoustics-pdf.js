const brand = require('./brand');
// Beschallungs-Bericht als PDF (A4 quer): Zusammenfassung, Pegelkarten, Einstelltabelle, Geräteliste, Annahmen.
const fs = require('fs');
const path = require('path');
const FONT_DIR = path.join(__dirname, 'billing', 'fonts');
const FONTS = { reg: ['WaWi-Regular', 'LiberationSans-Regular.ttf', 'Helvetica'], bold: ['WaWi-Bold', 'LiberationSans-Bold.ttf', 'Helvetica-Bold'], ital: ['WaWi-Italic', 'LiberationSans-Italic.ttf', 'Helvetica-Oblique'] };
const safe = s => String(s == null ? '' : s).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '').replace(/−/g, '-').trim();
const num = (v, d = 1) => (v == null || v === '' || isNaN(v)) ? '-' : (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d });

async function buildReport(b, ctx) {
  let PDFDocument; try { PDFDocument = require('pdfkit'); } catch (e) { throw Object.assign(new Error('Die PDF-Komponente ist auf dem Server nicht installiert.'), { status: 503 }); }
  const pdf = new PDFDocument({ size: 'A4', layout: 'landscape', margins: { top: 40, bottom: 0, left: 40, right: 40 }, bufferPages: true, info: { Title: safe('Beschallung ' + (b.plan || '')), Creator: 'TechWaWi', Producer: 'TechWaWi' } });
  const F = {}, have = Object.values(FONTS).every(f => fs.existsSync(path.join(FONT_DIR, f[1])));
  for (const [k, f] of Object.entries(FONTS)) { if (have) { pdf.registerFont(f[0], path.join(FONT_DIR, f[1])); F[k] = f[0]; } else F[k] = f[2]; }
  const chunks = []; pdf.on('data', c => chunks.push(c)); const done = new Promise((res, rej) => { pdf.on('end', () => res(Buffer.concat(chunks))); pdf.on('error', rej); });
  const ACC = (/^#[0-9a-f]{6}$/i.test(ctx.accent || '') ? ctx.accent : '#ff6b35'), INK = '#1d1d1f', GREY = '#6e6e73', LINE = '#d2d2d7', X = 40, W = 841.89 - 80, BOT = 595.28 - 44;
  const T = (t, o = {}) => pdf.font(o.b ? F.bold : o.i ? F.ital : F.reg).fontSize(o.s || 9).fillColor(o.c || INK).text(safe(t), o.x != null ? o.x : X, o.y != null ? o.y : pdf.y, { width: o.w != null ? o.w : W, align: o.a || 'left', lineBreak: o.lb !== false });
  const H = (t, o = {}) => { pdf.font(o.b ? F.bold : F.reg).fontSize(o.s || 9); return pdf.heightOfString(safe(t) || ' ', { width: o.w || W }); };
  const logoImg = (x, y, w, h, al) => { if (!ctx.logo) return false; try { pdf.image(ctx.logo, x, y, { fit: [w, h], align: al || 'right', valign: 'center' }); return true; } catch (e) { return false; } };
  const head = (t) => { brand.stamp(pdf, X, 14, { h: 9, color: '#8e8e93', powered: true }); logoImg(X + W - 110, 34, 110, 26); pdf.rect(X, 40, 4, 18).fill(ACC); T(t, { b: 1, s: 16, x: X + 12, y: 41, w: W - 12 }); pdf.moveTo(X, 66).lineTo(X + W, 66).lineWidth(.5).strokeColor(LINE).stroke(); pdf.y = 76; };

  // Seite 1: Titel und Kennzahlen
  brand.cover(pdf, { w: 841.89, h: 595.28 }, { title: 'Beschallungskonzept', subtitle: safe([b.project, b.plan].filter(Boolean).join(' · ')), titleSize: 36, margin: 40, logo: ctx.logo,
    meta: [['Projekt', safe(b.project || '')], ['Plan', safe(b.plan || '')], ['Stand', b.date || ''], ['Ersteller', safe(ctx.user || '')], ['Firma', safe(ctx.company || '')]] });
  pdf.addPage(); head('Kennzahlen und Annahmen');
  pdf.y = 96;
  const kp = b.kpi || [], bw = (W - 3 * 12) / 4;
  kp.slice(0, 8).forEach((k, i) => { const x = X + (i % 4) * (bw + 12), y = 96 + Math.floor(i / 4) * 66; pdf.roundedRect(x, y, bw, 56, 6).lineWidth(.7).strokeColor(LINE).stroke(); T(k.v, { b: 1, s: 20, x: x + 10, y: y + 8, w: bw - 20 }); T(k.l, { s: 8.5, c: GREY, x: x + 10, y: y + 36, w: bw - 20 }); });
  pdf.y = 96 + Math.ceil(Math.min(8, kp.length) / 4) * 66 + 10;
  const col = (title, lines, x, w) => { let y = pdf.y; T(title, { b: 1, s: 10.5, x, y, w }); y += 16; lines.forEach(l => { T(l, { x, y, w, s: 9 }); y += H(l, { w, s: 9 }) + 3; }); return y; };
  const y0 = pdf.y, h1 = col('Annahmen', b.assume || [], X, W / 2 - 10), h2 = col('Hinweise zur Berechnung', b.notes || [], X + W / 2 + 10, W / 2 - 10);
  pdf.y = Math.max(h1, h2);

  // Kartenseiten
  (b.images || []).forEach(im => {
    pdf.addPage(); head(im.title);
    try {
      const buf = Buffer.from(String(im.data).replace(/^data:image\/\w+;base64,/, ''), 'base64'), mw = W, mh = BOT - 120;
      pdf.image(buf, X, 78, { fit: [mw, mh], align: 'center', valign: 'top' });
    } catch (e) { T('Bild konnte nicht eingebettet werden.', { c: GREY }); }
    if (im.cap) T(im.cap, { s: 8.5, c: GREY, x: X, y: BOT - 26, w: W });
  });

  // Einstelltabelle
  const cols = b.cols || [], tot = cols.reduce((a, c) => a + c.w, 0), cw = cols.map(c => c.w / tot * W);
  const rowH = (cells, bold) => Math.max(...cells.map((t, i) => H(t, { w: cw[i] - 8, s: 8, b: bold }))) + 8;
  const drawRow = (cells, o = {}) => {
    const rh = rowH(cells, o.hd); if (pdf.y + rh > BOT) { pdf.addPage(); head(b.tableTitle || 'Einstellungen'); drawRow(cols.map(c => c.t), { hd: 1 }); }
    const y = pdf.y; if (o.hd) pdf.rect(X, y, W, rh).fill('#ececf1'); else if (o.z) pdf.rect(X, y, W, rh).fill('#f7f7fa');
    let x = X; cells.forEach((t, i) => { T(t, { s: 8, b: o.hd || (cols[i].b && !o.hd), x: x + 4, y: y + 4, w: cw[i] - 8, a: cols[i].a || 'left', c: o.c }); x += cw[i]; }); pdf.y = y + rh;
  };
  const sk = b.skip || {};
  if ((b.rows || []).length && !sk.table) { pdf.addPage(); head(b.tableTitle || 'Einstellungen'); drawRow(cols.map(c => c.t), { hd: 1 }); b.rows.forEach((r, i) => drawRow(r, { z: i % 2 })); pdf.y += 8;
    (b.rowNotes || []).forEach(n => { if (pdf.y + H(n) > BOT) { pdf.addPage(); head('Hinweise'); } T(n, { s: 8.5, c: GREY }); pdf.y += 3; }); }

  // freie Tabelle mit Seitenumbruch
  const gtab = (title, heads, ws, rows) => {
    const tw = ws.reduce((a, c) => a + c, 0), w = ws.map(c => c / tw * W);
    const rh = (cells, bold) => Math.max(...cells.map((t, i) => H(String(t), { w: w[i] - 8, s: 8, b: bold }))) + 8;
    const draw = (cells, o = {}) => { const h = rh(cells, o.hd); if (pdf.y + h > BOT) { pdf.addPage(); head(title); if (!o.hd) draw(heads, { hd: 1 }); } const y = pdf.y; if (o.hd) pdf.rect(X, y, W, h).fill('#ececf1'); else if (o.z) pdf.rect(X, y, W, h).fill('#f7f7fa'); let x = X; cells.forEach((t, i) => { T(String(t), { s: 8, b: o.hd, x: x + 4, y: y + 4, w: w[i] - 8 }); x += w[i]; }); pdf.y = y + h; };
    draw(heads, { hd: 1 }); rows.forEach((r, i) => draw(r, { z: i % 2 })); pdf.y += 8;
  };
  const note = (t, tt) => { if (pdf.y + H(t) > BOT) { pdf.addPage(); head(tt); } T(t, { s: 8.5, c: GREY }); pdf.y += 3; };
  if (b.dist && (b.dist.rows || []).length) {
    pdf.addPage(); head('Abstände zur ersten Reihe');
    T(`Bezug: ${b.dist.ref}, Tiefe senkrecht zur Bühne (Blickrichtung ${b.dist.axis}°). Tiefe 0 m ist die vorderste Reihe, seitlich ist der Versatz zur Mitte dieser Reihe.`, { s: 9 }); pdf.y += 6;
    gtab('Abstände zur ersten Reihe', ['Nr', 'Gerät', 'Rolle', 'Tiefe (m)', 'Seitlich (m)', 'Laufzeit (ms)'], [4, 9, 5, 3, 3, 3], b.dist.rows);
    note('Laufzeit = Tiefe geteilt durch 343 m/s. Soll die erste Reihe zeitgleich mit einer weiter hinten stehenden Box ankommen, wird die erste Reihe um deren Laufzeit verzögert.', 'Abstände zur ersten Reihe');
  }
  if (b.mon && (b.mon.rows || []).length) {
    pdf.addPage(); head('Monitorwege und Delay');
    T('Monitore mit gleichem Namen bilden einen Weg (eine Mischung). Der Abstand gilt von der Mitte des Wegs zur Mitte der Bühnenzone (Wirkort) in 1,6 m Kopfhöhe. Wege mit gleichem Wirkort werden auf den entferntesten Weg angeglichen, dieser bekommt 0 ms.', { s: 9 }); pdf.y += 6;
    gtab('Monitorwege und Delay', ['Weg', 'Geräte', 'Wirkort', 'Abstand (m)', 'Laufzeit (ms)', 'Delay (ms)'], [3, 8, 4, 3, 3, 3], b.mon.rows);
    note(b.mon.multi ? 'Das Delay im Mischpult oder Controller am Ausgang des jeweiligen Wegs einstellen (Ausgangs-Delay). Unter 1 ms ist der Unterschied praktisch nicht hörbar, dann besser weglassen. Monitore werden nicht gegen die Hauptanlage verzögert.' : 'Jeder Weg hat einen eigenen Wirkort, es ist kein Delay zwischen den Monitorwegen nötig.', 'Monitorwege und Delay');
  }
  if (b.rf) {
    const rfx = b.rf; pdf.addPage(); head('Funkplanung');
    T(rfx.ok ? 'Alle geforderten Kanäle sind störungsfrei vergeben.' : 'Nicht alle geforderten Kanäle konnten störungsfrei vergeben werden.', { b: 1, s: 11 }); pdf.y += 6;
    if (rfx.plan) { try { const buf = Buffer.from(String(rfx.plan).replace(/^data:image\/\w+;base64,/, ''), 'base64'); pdf.image(buf, X, pdf.y, { fit: [W, 250], align: 'center', valign: 'top' }); pdf.y += 258; } catch (e) {} }
    if ((rfx.devices || []).length) { T('Geräte', { b: 1, s: 10 }); pdf.y += 3; gtab('Funkplanung', ['Name', 'Modell', 'Einstellung', 'Position x / y (m)'], [4, 5, 5, 3], rfx.devices); }
    gtab('Funkplanung', ['Gruppe', 'Kanäle', 'Frequenzen (MHz)'], [4, 2, 14], rfx.groups || []);
    (rfx.charts || []).forEach(im => { try { if (pdf.y + 190 > BOT) { pdf.addPage(); head('Funkplanung'); } T(im.title, { s: 9, b: 1 }); pdf.y += 2; const buf = Buffer.from(String(im.data).replace(/^data:image\/\w+;base64,/, ''), 'base64'); pdf.image(buf, X, pdf.y, { fit: [W, 170] }); pdf.y += 178; } catch (e) {} });
    if ((rfx.blocked || []).length) { T('Sperrbereiche', { b: 1, s: 10 }); pdf.y += 3; gtab('Funkplanung', ['Bezeichnung', 'Bereich'], [6, 8], rfx.blocked); }
    if ((rfx.links || []).length) { T('Funkstrecken', { b: 1, s: 10 }); pdf.y += 3; gtab('Funkplanung', ['Von', 'Zu', 'Gruppe', 'Weg', 'Pegel', 'Reserve'], [3, 3, 3, 3, 2, 3], rfx.links); }
    if ((rfx.intf || []).length) { T('Störer am Empfänger', { b: 1, s: 10 }); pdf.y += 3; gtab('Funkplanung', ['Quelle', 'Empfänger', 'Frequenz', 'Abstand', 'Pegel', 'Bewertung'], [3, 3, 3, 2, 2, 4], rfx.intf); }
    if ((rfx.advice || []).length) { T('Access Points: Kanalempfehlung', { b: 1, s: 10 }); pdf.y += 3; gtab('Funkplanung', ['Access Point', 'Aktuell', 'Bewertung', 'Empfehlung'], [3, 2, 3, 4], rfx.advice); }
    (rfx.notes || []).forEach(n => note(n, 'Funkplanung'));
  }

  // Geräteliste und Methodik
  if (!sk.bom || !sk.method) {
  pdf.addPage(); head(sk.bom ? 'Methodik und Grenzen' : 'Geräteliste');
  const bc = [{ t: 'Gerät', w: 5 }, { t: 'Stück', w: 1, a: 'right' }, { t: 'Gewicht gesamt', w: 2, a: 'right' }, { t: 'Leistung gesamt', w: 2, a: 'right' }], bt = bc.reduce((a, c) => a + c.w, 0);
  const brow = (cells, o = {}) => { const y = pdf.y, rh = 20; if (o.hd) pdf.rect(X, y, W, rh).fill('#ececf1'); let x = X; cells.forEach((t, i) => { const w = bc[i].w / bt * W; T(t, { s: 9, b: o.hd || o.b, x: x + 4, y: y + 5, w: w - 8, a: bc[i].a }); x += w; }); pdf.y = y + rh; };
  if (!sk.bom) { brow(bc.map(c => c.t), { hd: 1 }); (b.bom || []).forEach(r => brow(r)); if (b.bomTotal) brow(b.bomTotal, { b: 1 }); pdf.y += 18; }
  if (!sk.method) { if (!sk.bom) { T('Methodik und Grenzen', { b: 1, s: 11 }); pdf.y += 4; } (b.method || []).forEach(m => { T(m, { s: 8.5 }); pdf.y += 3; }); }
  }
  // Fußzeile
  const n = pdf.bufferedPageRange().count;
  for (let i = 0; i < n; i++) { pdf.switchToPage(i); if (i === 0) continue; pdf.moveTo(X, BOT + 10).lineTo(X + W, BOT + 10).lineWidth(.4).strokeColor(LINE).stroke(); pdf.font(F.reg).fontSize(7.5).fillColor(GREY).text(safe(`${b.project || ''} · ${b.plan || ''} · Beschallung`), X, BOT + 16, { width: W / 2 - 60, ellipsis: true, lineBreak: false }); pdf.text(`Seite ${i + 1} von ${n}`, X + W - 80, BOT + 16, { width: 80, align: 'right', lineBreak: false }); }
  pdf.end(); return done;
}
module.exports = { buildReport };
