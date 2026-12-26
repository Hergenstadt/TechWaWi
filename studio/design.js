'use strict';
// Report-Design (seit 3.289): Farben, Schriften und Maße der Studio-PDFs an einer Stelle.
// Leitfarben Petrol und Anthrazit, Akzente aus der TechWaWi-Marke (Amber, Cyan).
const fs = require('fs');
const path = require('path');

const T = {
  ink: '#1D2327', text: '#2B3136', gray: '#646B71', muted: '#8B9297', line: '#DCE1E4', paper: '#FFFFFF',
  petrol: '#2590A0', petrolDark: '#1B6E7A', petrolTint: '#E9F4F6', anthrazit: '#3E3E3C', night: '#1F2A33',
  amber: '#F59E0B', cyan: '#0EA5E9',
  ok: '#2E8B57', okTint: '#E8F4EC', warn: '#C98A00', warnTint: '#FDF4DF', bad: '#C9372C', badTint: '#FBEAE8', info: '#2590A0', infoTint: '#E9F4F6'
};
// Schriftgrößen in pt
const S = { coverTitle: 30, coverSub: 13.5, h1: 15, h2: 11.5, body: 9.8, small: 8.3, table: 9.1, kpi: 20, kpiLabel: 8.2, label: 7.6 };

// Icons (24er-Raster, Linien) als SVG-Elemente; werden in pdfkit als Pfade gezeichnet
let ICONS = {};
try { ICONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', 'icons.json'), 'utf8')); } catch (e) { ICONS = {}; }

// Einfache SVG-Elemente in Pfadbefehle übersetzen (path, line, polyline, polygon, circle, rect)
function shapes(svg) {
  const out = [], attr = (s, k) => { const m = new RegExp('\\s' + k + '="([^"]*)"').exec(s); return m ? m[1] : null; };
  const re = /<(path|line|polyline|polygon|circle|rect|ellipse)\b([^>]*)\/?>/g; let m;
  while ((m = re.exec(svg || ''))) {
    const [, tag, a] = m, n = (k) => parseFloat(attr(a, k) || '0');
    if (tag === 'path') out.push({ d: attr(a, 'd') || '' });
    else if (tag === 'line') out.push({ d: `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}` });
    else if (tag === 'polyline' || tag === 'polygon') { const p = (attr(a, 'points') || '').trim().split(/[\s,]+/).map(Number); let d = ''; for (let i = 0; i + 1 < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + p[i + 1]; out.push({ d: d + (tag === 'polygon' ? 'Z' : '') }); }
    else if (tag === 'circle' || tag === 'ellipse') { const cx = n('cx'), cy = n('cy'), rx = tag === 'circle' ? n('r') : n('rx'), ry = tag === 'circle' ? n('r') : n('ry'); out.push({ d: `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`, fill: /fill="(?!none)/.test(a) }); }
    else if (tag === 'rect') { const x = n('x'), y = n('y'), w = n('width'), h = n('height'), r = Math.min(n('rx'), w / 2, h / 2); out.push({ d: r ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z` }); }
  }
  return out;
}
const cache = {};
// Icon zeichnen: (x, y) linke obere Ecke, size in pt
function icon(pdf, name, x, y, size, color, width = 1.75) {
  const svg = ICONS[name]; if (!svg) return false;
  const sh = cache[name] || (cache[name] = shapes(svg)); const k = size / 24;
  pdf.save().translate(x, y).scale(k).lineWidth(width).lineCap('round').lineJoin('round').strokeColor(color).fillColor(color);
  sh.forEach(s => { try { s.fill ? pdf.path(s.d).fill() : pdf.path(s.d).stroke(); } catch (e) {} });
  pdf.restore(); return true;
}

module.exports = { T, S, icon, ICONS };
