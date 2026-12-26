// TechWaWi-Marke für PDFs: Bildmarke (zwei Lichtkegel als W) plus Wortmarke, klein und dezent.
// Siehe Brand-Guide: Outfit Light + SemiBold, Amber/Cyan, Mindesthöhe 24 px bei Bildschirm, im Druck 4 mm.
const fs = require('fs'), path = require('path');
const FD = path.join(__dirname, 'public', 'fonts');
const FILES = { 'TW-Light': 'outfit-latin-300-normal.woff', 'TW-Semi': 'outfit-latin-600-normal.woff' };
const have = Object.values(FILES).every(f => fs.existsSync(path.join(FD, f)));

function fonts(pdf) {
  if (!have) return null;
  if (!pdf.__twFonts) { try { for (const [n, f] of Object.entries(FILES)) pdf.registerFont(n, path.join(FD, f)); pdf.__twFonts = true; } catch (e) { return null; } }
  return pdf.__twFonts ? { l: 'TW-Light', s: 'TW-Semi' } : null;
}

// Zeichnet die Bildmarke. (x, y) = linke obere Ecke, h = Höhe in pt.
function mark(pdf, x, y, h, o = {}) {
  const k = h / 47.4, X = (u) => x + (u - 6) * k, Y = (v) => y + (v - 8) * k;
  const amber = o.amber || '#FFB020', cyan = o.cyan || '#22D3EE', ink = o.ink || '#0E1726', op = o.opacity == null ? 0.5 : o.opacity;
  pdf.save();
  pdf.fillOpacity(op).fillColor(amber).polygon([X(22), Y(52)], [X(6), Y(8)], [X(38), Y(8)]).fill();
  pdf.fillOpacity(op).fillColor(cyan).polygon([X(42), Y(52)], [X(26), Y(8)], [X(58), Y(8)]).fill();
  pdf.fillOpacity(Math.min(1, op + 0.3)).fillColor(ink).polygon([X(32), Y(24.5)], [X(38), Y(8)], [X(26), Y(8)]).fill();
  pdf.fillOpacity(Math.min(1, op + 0.4)).fillColor(ink).circle(X(22), Y(52), 3.4 * k).fill().circle(X(42), Y(52), 3.4 * k).fill();
  pdf.restore();
}

// Marke + Name in einer Zeile. align: 'left' | 'center' | 'right' relativ zu x. Gibt die Breite zurück.
function stamp(pdf, x, y, o = {}) {
  const h = o.h || 9, size = o.size || h * 0.95, color = o.color || '#8e8e93', F = fonts(pdf), gap = h * 0.35;
  const mw = h * (52 / 47.4);
  let tw;
  const pf = pdf._font, ps = pdf._fontSize, m = pdf.page.margins.bottom; pdf.page.margins.bottom = 0; // sonst legt pdfkit unterhalb des Randes eine neue Seite an
  pdf.save();
  if (F) { pdf.font(F.l).fontSize(size); tw = pdf.widthOfString('Tech'); pdf.font(F.s).fontSize(size); tw += pdf.widthOfString('WaWi'); }
  else { pdf.font('Helvetica-Bold').fontSize(size); tw = pdf.widthOfString('TechWaWi'); }
  let total = mw + gap + tw; const x0 = o.align === 'right' ? x - total : o.align === 'center' ? x - total / 2 : x;
  mark(pdf, x0, y, h, o);
  const ty = y + (h - size) / 2 + size * 0.04;
  pdf.fillOpacity(1).fillColor(color);
  if (F) { pdf.font(F.l).fontSize(size).text('Tech', x0 + mw + gap, ty, { lineBreak: false, continued: true }); pdf.font(F.s).text('WaWi', { lineBreak: false }); }
  else pdf.text('TechWaWi', x0 + mw + gap, ty, { lineBreak: false });
  pdf.restore(); pdf.page.margins.bottom = m; if (pf) { pdf._font = pf; pdf._fontSize = ps; } // Schrift des Aufrufers beibehalten
  return total;
}
// Deckblatt: dunkles Band oben mit Lichtkegeln, Wortmarke, Titel; darunter Metadaten. pg = {w,h}; o = {title, subtitle, meta:[[k,v]], logo}
function cover(pdf, pg, o = {}) {
  const F = fonts(pdf), W = pg.w, H = pg.h, band = Math.round(H * 0.46), M = o.margin || 48;
  const mb = pdf.page.margins.bottom, py = pdf.y; pdf.page.margins.bottom = 0;
  pdf.save();
  pdf.rect(0, 0, W, band).fill('#0E1726');
  pdf.rect(0, band, W, 3).fill('#FFB020'); pdf.rect(W * 0.5, band, W * 0.5, 3).fill('#22D3EE');
  pdf.restore();
  mark(pdf, W - band * 0.95, band * 0.12, band * 0.8, { opacity: 0.3, ink: '#0E1726' });
  stamp(pdf, M, 40, { h: 16, size: 17, color: '#ffffff', ink: '#ffffff', opacity: 0.85, powered: true });
  const tf = F ? F.s : 'Helvetica-Bold', lf = F ? F.l : 'Helvetica';
  const tw = W - 2 * M - 40;
  pdf.fillColor('#ffffff').font(tf).fontSize(o.titleSize || 34);
  const th = pdf.heightOfString(o.title || '', { width: tw });
  const sh = o.subtitle ? (pdf.font(lf).fontSize(18), pdf.heightOfString(o.subtitle, { width: tw })) : 0;
  let y = band - 34 - th - (sh ? sh + 8 : 0);
  pdf.font(tf).fontSize(o.titleSize || 34).fillColor('#ffffff').text(o.title || '', M, y, { width: tw, lineBreak: true }); y += th + 8;
  if (o.subtitle) pdf.font(lf).fontSize(18).fillColor('#cbd5e1').text(o.subtitle, M, y, { width: tw });
  y = band + 40;
  (o.meta || []).filter(m => m && m[1]).forEach(([k, v]) => {
    pdf.font(lf).fontSize(9).fillColor('#8e8e93').text(k, M, y, { width: 110, lineBreak: false });
    pdf.font(tf).fontSize(11).fillColor('#1d1d1f'); const hh = pdf.heightOfString(String(v), { width: W - 2 * M - 130 });
    pdf.text(String(v), M + 120, y - 1, { width: W - 2 * M - 130 }); y += Math.max(18, hh + 6);
  });
  if (o.logo) { try { pdf.image(o.logo, W - M - 150, H - 130, { fit: [150, 70], align: 'right', valign: 'bottom' }); } catch (e) {} }
  pdf.page.margins.bottom = mb; pdf.y = py;
}

// Kopfzeile für Folgeseiten: Marke links, Dokumentart und Projekt rechts.
function pageHeader(pdf, x, y, w, label) {
  const F = fonts(pdf), m = pdf.page.margins.bottom, py = pdf.y; pdf.page.margins.bottom = 0;
  stamp(pdf, x, y, { h: 9, color: '#8e8e93', powered: true });
  if (label) { pdf.save(); pdf.font(F ? F.l : 'Helvetica').fontSize(8.5).fillColor('#6e6e73').text(label, x + 200, y + 1.5, { width: w - 200, height: 10, align: 'right', lineBreak: false, ellipsis: true }); pdf.restore(); }
  pdf.moveTo(x, y + 15).lineTo(x + w, y + 15).lineWidth(0.5).strokeColor('#d2d2d7').stroke();
  pdf.page.margins.bottom = m; pdf.y = py;
}
module.exports = { stamp, mark, fonts, cover, pageHeader };
