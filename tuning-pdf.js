const brand = require('./brand');
// Messprotokoll Einmessen als PDF (A4 quer): Kennzahlen, Kurven je Abschnitt, Tabellen.
const fs = require('fs');
const path = require('path');
const FONT_DIR = path.join(__dirname, 'billing', 'fonts');
const FONTS = { reg: ['WaWi-Regular', 'LiberationSans-Regular.ttf', 'Helvetica'], bold: ['WaWi-Bold', 'LiberationSans-Bold.ttf', 'Helvetica-Bold'], ital: ['WaWi-Italic', 'LiberationSans-Italic.ttf', 'Helvetica-Oblique'] };
const safe = s => String(s == null ? '' : s).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '').replace(/−/g, '-').trim();
const num = (v, d = 1) => (v == null || v === '' || isNaN(v)) ? '-' : (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d });

async function buildReport(b, ctx) {
  let PDFDocument; try { PDFDocument = require('pdfkit'); } catch (e) { throw Object.assign(new Error('Die PDF-Komponente ist auf dem Server nicht installiert.'), { status: 503 }); }
  const pdf = new PDFDocument({ size: 'A4', layout: 'landscape', margins: { top: 40, bottom: 0, left: 40, right: 40 }, bufferPages: true, info: { Title: safe('Messprotokoll ' + (b.plan || '')), Creator: 'TechWaWi', Producer: 'TechWaWi' } });
  const F = {}, have = Object.values(FONTS).every(f => fs.existsSync(path.join(FONT_DIR, f[1])));
  for (const [k, f] of Object.entries(FONTS)) { if (have) { pdf.registerFont(f[0], path.join(FONT_DIR, f[1])); F[k] = f[0]; } else F[k] = f[2]; }
  const chunks = []; pdf.on('data', c => chunks.push(c)); const done = new Promise((res, rej) => { pdf.on('end', () => res(Buffer.concat(chunks))); pdf.on('error', rej); });
  const ACC = (/^#[0-9a-f]{6}$/i.test(ctx.accent || '') ? ctx.accent : '#ff6b35'), INK = '#1d1d1f', GREY = '#6e6e73', LINE = '#d2d2d7', X = 40, W = 841.89 - 80, BOT = 595.28 - 44;
  const T = (t, o = {}) => pdf.font(o.b ? F.bold : o.i ? F.ital : F.reg).fontSize(o.s || 9).fillColor(o.c || INK).text(safe(t), o.x != null ? o.x : X, o.y != null ? o.y : pdf.y, { width: o.w != null ? o.w : W, align: o.a || 'left', lineBreak: o.lb !== false });
  const H = (t, o = {}) => { pdf.font(o.b ? F.bold : F.reg).fontSize(o.s || 9); return pdf.heightOfString(safe(t) || ' ', { width: o.w || W }); };
  const logoImg = (x, y, w, h, al) => { if (!ctx.logo) return false; try { pdf.image(ctx.logo, x, y, { fit: [w, h], align: al || 'right', valign: 'center' }); return true; } catch (e) { return false; } };
  const head = (t) => { brand.stamp(pdf, X, 14, { h: 9, color: '#8e8e93', powered: true }); logoImg(X + W - 110, 34, 110, 26); pdf.rect(X, 40, 4, 18).fill(ACC); T(t, { b: 1, s: 16, x: X + 12, y: 41, w: W - 12 }); pdf.moveTo(X, 66).lineTo(X + W, 66).lineWidth(.5).strokeColor(LINE).stroke(); pdf.y = 76; };

  // Seite 1: Titel und Kennzahlen
  brand.cover(pdf, { w: 841.89, h: 595.28 }, { title: 'Messprotokoll Einmessen', subtitle: safe([b.project, b.plan].filter(Boolean).join(' · ')), titleSize: 36, margin: 40, logo: ctx.logo,
    meta: [['Projekt', safe(b.project || '')], ['Plan', safe(b.plan || '')], ['Stand', b.date || ''], ['Ersteller', safe(ctx.user || '')], ['Firma', safe(ctx.company || '')]] });
  pdf.addPage(); head('Kennzahlen');
  pdf.y = 96;
  const kp = b.kpi || [], bw = (W - 3 * 12) / 4;
  kp.slice(0, 8).forEach((k, i) => { const x = X + (i % 4) * (bw + 12), y = 96 + Math.floor(i / 4) * 66; pdf.roundedRect(x, y, bw, 56, 6).lineWidth(.7).strokeColor(LINE).stroke(); T(k.v, { b: 1, s: 20, x: x + 10, y: y + 9, w: bw - 20 }); T(k.l, { s: 8.5, c: GREY, x: x + 10, y: y + 36, w: bw - 20 }); });
  pdf.y = 96 + Math.ceil(Math.min(8, kp.length) / 4) * 66 + 10;
  (b.intro || []).forEach(l => { T(l, { s: 9.5 }); pdf.y += 4; });

  const chart = (c, x, y, w, h) => {
    const f1 = 20, f2 = 20000, lx = f => x + 34 + (Math.log(f / f1) / Math.log(f2 / f1)) * (w - 40), ys = c.series.flatMap(s => s.pts.map(p => p[1])).filter(v => isFinite(v));
    if (!ys.length) return; let lo = c.lo != null ? c.lo : Math.floor(Math.min(...ys) / 5) * 5, hi = c.hi != null ? c.hi : Math.ceil(Math.max(...ys) / 5) * 5; if (hi - lo < 10) { hi += 5; lo -= 5; }
    const ly = v => y + 6 + (1 - (v - lo) / (hi - lo)) * (h - 26);
    pdf.rect(x + 34, y + 6, w - 40, h - 26).lineWidth(.5).strokeColor(LINE).stroke();
    for (let v = lo; v <= hi; v += (hi - lo) > 40 ? 10 : 5) { pdf.moveTo(x + 34, ly(v)).lineTo(x + w - 6, ly(v)).lineWidth(.25).strokeColor('#e5e5ea').stroke(); T(String(v), { s: 7, c: GREY, x, y: ly(v) - 4, w: 30, a: 'right' }); }
    [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach(f => { pdf.moveTo(lx(f), y + 6).lineTo(lx(f), y + h - 20).lineWidth(.25).strokeColor('#e5e5ea').stroke(); T(f >= 1000 ? (f / 1000) + 'k' : String(f), { s: 7, c: GREY, x: lx(f) - 15, y: y + h - 15, w: 30, a: 'center' }); });
    c.series.forEach(s => { pdf.lineWidth(s.w || 1).strokeColor(s.color || '#888'); if (s.dash) pdf.dash(3, { space: 2 }); let st = false; s.pts.forEach(p => { if (!isFinite(p[1])) return; const px = lx(p[0]), py = Math.max(y + 6, Math.min(y + h - 20, ly(p[1]))); if (!st) { pdf.moveTo(px, py); st = true; } else pdf.lineTo(px, py); }); pdf.stroke(); if (s.dash) pdf.undash(); });
    let lxp = x + 40; c.series.forEach(s => { if (!s.name) return; pdf.rect(lxp, y + h + 1, 10, 3).fill(s.color || '#888'); T(s.name, { s: 7.5, x: lxp + 13, y: y - 1 + h - 0, w: 150 }); lxp += 20 + Math.min(150, s.name.length * 4.2); });
  };
  const cols = c => { const t = c.reduce((a, q) => a + q.w, 0); return c.map(q => q.w / t * W); };
  (b.sections || []).forEach(sec => {
    pdf.addPage(); head(sec.title);
    (sec.lines || []).forEach(l => { T(l, { s: 9.5 }); pdf.y += 3; });
    (sec.charts || []).forEach(c => { if (pdf.y + 190 > BOT) { pdf.addPage(); head(sec.title); } if (c.title) { T(c.title, { b: 1, s: 9.5 }); pdf.y += 2; } const y = pdf.y; chart(c, X, y, W, 170); pdf.y = y + 192; });
    const tb = sec.table; if (tb) {
      const cw = cols(tb.cols), rowH = (cells, bold) => Math.max(...cells.map((t, i) => H(String(t), { w: cw[i] - 8, s: 8, b: bold }))) + 8;
      const row = (cells, o = {}) => { const rh = rowH(cells, o.hd); if (pdf.y + rh > BOT) { pdf.addPage(); head(sec.title); row(tb.cols.map(c => c.t), { hd: 1 }); } const y = pdf.y; if (o.hd) pdf.rect(X, y, W, rh).fill('#ececf1'); else if (o.z) pdf.rect(X, y, W, rh).fill('#f7f7fa'); let x = X; cells.forEach((t, i) => { T(String(t), { s: 8, b: o.hd, x: x + 4, y: y + 4, w: cw[i] - 8, a: tb.cols[i].a || 'left' }); x += cw[i]; }); pdf.y = y + rh; };
      row(tb.cols.map(c => c.t), { hd: 1 }); tb.rows.forEach((r, i) => row(r, { z: i % 2 })); pdf.y += 6;
    }
    (sec.notes || []).forEach(n => { if (pdf.y + H(n, { s: 8.5 }) > BOT) { pdf.addPage(); head(sec.title); } T(n, { s: 8.5, c: GREY }); pdf.y += 3; });
  });
  const n = pdf.bufferedPageRange().count;
  for (let i = 0; i < n; i++) { pdf.switchToPage(i); if (i === 0) continue; pdf.moveTo(X, BOT + 10).lineTo(X + W, BOT + 10).lineWidth(.4).strokeColor(LINE).stroke(); pdf.font(F.reg).fontSize(7.5).fillColor(GREY).text(safe(`${b.project || ''} · ${b.plan || ''} · Messprotokoll`), X, BOT + 16, { width: W / 2 - 60, ellipsis: true, lineBreak: false }); pdf.text(`${i + 1} / ${n}`, X + W - 50, BOT + 16, { width: 50, align: 'right', lineBreak: false }); }
  pdf.end(); return done;
}
module.exports = { buildReport };
