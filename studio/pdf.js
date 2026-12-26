'use strict';
// Dokument-Studio: PDF aus Blöcken im Branding des Firmenprofils (Logo, Name, Adresse, Akzentfarbe).
const fs = require('fs');
const path = require('path');

const brand = require('../brand');
const { T, S, icon } = require('./design');
const DOMS = Object.fromEntries(require('./content/domaenen').map(d => [d.key, d]));
const BRAND_DIR = path.join(__dirname, 'brand');
const OUTFIT = { semi: path.join(__dirname, '..', 'public', 'fonts', 'outfit-latin-600-normal.woff'), light: path.join(__dirname, '..', 'public', 'fonts', 'outfit-latin-300-normal.woff') };
const MM = 2.834645669;
const A4 = { w: 595.28, h: 841.89 };
const L = 22 * MM, R = A4.w - 20 * MM, W = R - L;
const TOP = 30 * MM, BOTTOM = A4.h - 24 * MM;
const FONT_DIR = path.join(__dirname, '..', 'billing', 'fonts');
const INTER = path.join(__dirname, 'fonts');
const IFONTS = { reg: ['WaWi-Inter', 'Inter-Regular.otf'], med: ['WaWi-InterMed', 'Inter-Medium.otf'], bold: ['WaWi-InterSemi', 'Inter-SemiBold.otf'], head: ['WaWi-InterHead', 'InterDisplay-SemiBold.otf'], ital: ['WaWi-InterItalic', 'Inter-Italic.otf'] };
const FONTS = { reg: ['WaWi-Regular', 'LiberationSans-Regular.ttf'], bold: ['WaWi-Bold', 'LiberationSans-Bold.ttf'], ital: ['WaWi-Italic', 'LiberationSans-Italic.ttf'] };

const safe = (s) => String(s == null ? '' : s).replace(/−/g, '-').replace(/[​-‏﻿]/g, '').replace(/[^\u0009\u000a -ɏ‐-•…€„“”‘’]/g, '');
const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : d);
const mix = (c, t) => { const n = parseInt(c.slice(1), 16); const ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * t)); return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join(''); };
const dateDE = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };

// WOFF einmal zu SFNT entpacken und merken: spart bei jeder PDF-Erzeugung das Entpacken (wichtig für die Live-Vorschau)
const _woff = {};
function woffBuf(file) {
  if (_woff[file]) return _woff[file];
  const b = fs.readFileSync(file), zlib = require('zlib'), n = b.readUInt16BE(12), tabs = [];
  for (let i = 0; i < n; i++) { const o = 44 + i * 20; tabs.push({ tag: b.subarray(o, o + 4), off: b.readUInt32BE(o + 4), cl: b.readUInt32BE(o + 8), ol: b.readUInt32BE(o + 12), cs: b.readUInt32BE(o + 16) }); }
  tabs.sort((x, y) => x.tag.compare(y.tag));
  let pos = 12 + 16 * n; const parts = [], dir = Buffer.alloc(12 + 16 * n);
  b.copy(dir, 0, 4, 8); dir.writeUInt16BE(n, 4); let e = 0; while ((1 << (e + 1)) <= n) e++; dir.writeUInt16BE((1 << e) * 16, 6); dir.writeUInt16BE(e, 8); dir.writeUInt16BE(n * 16 - (1 << e) * 16, 10);
  tabs.forEach((t, i) => { const raw = b.subarray(t.off, t.off + t.cl), data = t.cl < t.ol ? zlib.inflateSync(raw) : raw, o = 12 + i * 16; t.tag.copy(dir, o); dir.writeUInt32BE(t.cs, o + 4); dir.writeUInt32BE(pos, o + 8); dir.writeUInt32BE(t.ol, o + 12); parts.push(data); const pad = (4 - (data.length % 4)) % 4; if (pad) parts.push(Buffer.alloc(pad)); pos += data.length + pad; });
  return (_woff[file] = Buffer.concat([dir, ...parts]));
}

// Schriften und deren Text-Layout über alle PDF-Erzeugungen hinweg teilen (Live-Vorschau: fontkit-Parsen und Textmessung waren der Hauptkostenpunkt)
const _fk = {}, _png = {};
let _patched = false;
function patchFonts() {
  if (_patched) return; _patched = true;
  try {
    const PDFDocument = require('pdfkit'), d = new PDFDocument({ autoFirstPage: false });
    d.addPage(); d.font(path.join(INTER, IFONTS.reg[1]));
    // PNG-Dekodierung (Deckblatt, Logos) einmal pro Bild statt pro PDF
    try {
      const im = d.openImage(path.join(BRAND_DIR, 'standard-logo-dunkel.png')), ip = Object.getPrototypeOf(im), cr = require('crypto');
      if (ip && typeof ip.splitAlphaChannel === 'function') {
        const key = (o) => cr.createHash('md5').update(Buffer.from(o.image.imgData.buffer, o.image.imgData.byteOffset, o.image.imgData.length)).update(o.width + 'x' + o.height + ':' + o.image.bits).digest('hex');
        for (const nm of ['splitAlphaChannel', 'loadIndexedAlphaChannel', 'decodeData']) {
          const orig = ip[nm]; if (typeof orig !== 'function') continue;
          ip[nm] = function () {
            let k; try { k = nm + key(this); } catch (e) { return orig.call(this); }
            const c = _png[k]; if (c) { this.imgData = c.i; this.alphaChannel = c.a; return this.finalize(); }
            const fin = this.finalize; const self = this;
            this.finalize = function () { _png[k] = { i: self.imgData, a: self.alphaChannel }; self.finalize = fin; if (Object.keys(_png).length > 40) { for (const x in _png) { delete _png[x]; break; } } return fin.call(self); };
            return orig.call(this);
          };
        }
      }
    } catch (e) {}
    const proto = Object.getPrototypeOf(d._font);
    if (typeof proto.layoutCached === 'function') {
      proto.layoutCached = function (text) {
        const f = this.font, c = f.__lc || (f.__lc = Object.create(null));
        let r = c[text]; if (r) return r;
        r = this.layoutRun(text);
        if (Object.keys(c).length > 60000) { for (const k in c) delete c[k]; }
        return (c[text] = r);
      };
    }
  } catch (e) {}
}
function rf(pdf, name, src) {
  patchFonts();
  const key = typeof src === 'string' ? src : name;
  try {
    if (!_fk[key]) _fk[key] = require('fontkit').create(typeof src === 'string' ? fs.readFileSync(src) : src);
    pdf.registerFont(name, _fk[key]);
  } catch (e) { pdf.registerFont(name, src); }
}

function build(doc, co, opts, pageMap) {
  const PDFDocument = require('pdfkit');
  const accent = hex(co.studio_accent, T.petrol);
  const tint = mix(accent, 0.92), line = T.line, gray = T.gray, ink = T.ink, LG = 3.3;
  const pdf = new PDFDocument({ size: 'A4', margins: { top: TOP, bottom: 0, left: L, right: A4.w - R }, bufferPages: true, autoFirstPage: false,
    info: { Title: safe(doc.title), Author: safe(co.company_name || ''), Creator: 'TechWaWi' } });
  let F = { reg: 'Helvetica', med: 'Helvetica', bold: 'Helvetica-Bold', head: 'Helvetica-Bold', ital: 'Helvetica-Oblique' };
  if (Object.values(IFONTS).every(([, f]) => fs.existsSync(path.join(INTER, f)))) {
    Object.values(IFONTS).forEach(([n, f]) => rf(pdf, n, path.join(INTER, f)));
    F = { reg: IFONTS.reg[0], med: IFONTS.med[0], bold: IFONTS.bold[0], head: IFONTS.head[0], ital: IFONTS.ital[0] };
  } else if (Object.values(FONTS).every(([, f]) => fs.existsSync(path.join(FONT_DIR, f)))) {
    Object.values(FONTS).forEach(([n, f]) => rf(pdf, n, path.join(FONT_DIR, f)));
    F = { reg: FONTS.reg[0], med: FONTS.reg[0], bold: FONTS.bold[0], head: FONTS.bold[0], ital: FONTS.ital[0] };
  }
  // Überschriften in Outfit (Marke), Fließtext in Inter
  if (Object.values(OUTFIT).every(f => fs.existsSync(f))) { try { rf(pdf, 'SD-Outfit', woffBuf(OUTFIT.semi)); rf(pdf, 'SD-OutfitL', woffBuf(OUTFIT.light)); F.head = 'SD-Outfit'; F.light = 'SD-OutfitL'; } catch (e) {} }
  F.light = F.light || F.reg;
  const chunks = [];
  pdf.on('data', c => chunks.push(c));
  const done = new Promise((res, rej) => { pdf.on('end', () => res(Buffer.concat(chunks))); pdf.on('error', rej); });

  // Logo: eigenes Logo aus dem Dokument; ohne Logo-Dateien in studio/brand bleibt es leer
  let logo = null, logoCover = null;
  if (co.studio_logo && opts.studioDir) { const p = path.join(opts.studioDir, path.basename(co.studio_logo)); if (fs.existsSync(p)) logo = logoCover = p; }
  else if (!co.studio_nologo) { const d = path.join(BRAND_DIR, 'standard-logo-dunkel.png'), w = path.join(BRAND_DIR, 'standard-logo-weiss.png'); if (fs.existsSync(d)) logo = d; if (fs.existsSync(w)) logoCover = w; }
  const name = safe(co.company_name || co.owner_name || '');
  const stamp = dateDE(doc.updated_at || new Date().toISOString());
  const sub = [name, safe(doc.title), doc.version ? `Version ${safe(doc.version)}` : '', stamp ? `Stand ${stamp}` : ''].filter(Boolean).join('  ·  ');
  const hasCover = !!doc.cover;
  const numbered = (doc.blocks || []).some(b => b.type === 'toc');
  // Gliederung (Nummer + Text) unabhängig vom Seitenumbruch
  const outline = []; { let a = 0, c = 0; (doc.blocks || []).forEach(b => { if (b.type !== 'heading' || !String(b.text).trim()) return; if (b.level === 2) { c++; outline.push({ level: 2, label: numbered ? `${a}.${c}  ${safe(b.text)}` : safe(b.text) }); } else { a++; c = 0; outline.push({ level: 1, label: numbered ? `${a}  ${safe(b.text)}` : safe(b.text) }); } }); }
  let hi = 0; const pages = [];
  const curPage = () => pdf.bufferedPageRange().count - (hasCover ? 1 : 0);
  let y = TOP;

  // blk: Anfang des gerade gezeichneten Blocks. Bricht die Seite um, bevor er etwas gezeichnet hat, beginnt er auf der neuen Seite (für die Seitenlage im Editor).
  let blk = null;
  const newPage = () => { const fresh = blk && y === blk.y0 && blk.p0 === pdf.bufferedPageRange().count - 1; pdf.addPage(); y = TOP; if (fresh) { blk.p0 = pdf.bufferedPageRange().count - 1; blk.y0 = TOP; } };
  const ensure = (h) => { if (y + h > BOTTOM) newPage(); };
  const txt = (s, o = {}) => safe(s);
  const hOf = (s, w, size, font, gap = LG) => { pdf.font(font).fontSize(size); return pdf.heightOfString(safe(s) || ' ', { width: w, lineGap: gap }); };

  // ── Deckblatt: dunkles Feld mit Lichtkegeln, Marke, Titel; darunter Eckdaten ──
  const status = doc.status || 'Entwurf';
  const stColor = status === 'Freigegeben' ? T.ok : status === 'In Abstimmung' ? T.warn : T.muted;
  const drawCover = () => {
  if (hasCover) {
    pdf.addPage();
    // Dunkles Feld mit feinen Lichtstrahlen (reine Vektorlinien, keine überlagerten Flächen), darunter die Eckdaten
    const band = 165 * MM, tile = doc.tile || {}, tc = tile.color || T.petrol;
    pdf.save().rect(0, 0, A4.w, band).fill(T.night).restore();
    let img = false; if (opts.coverImg) { try { pdf.image(opts.coverImg, 0, 0, { width: A4.w, height: band }); img = true; } catch (e) {} }
    if (!img) { pdf.save().rect(0, 0, A4.w, band).clip();
    // zwei Lichtkegel aus feinen Linien (Amber und Cyan wie in der TechWaWi-Marke), rechts, ohne den Titel zu kreuzen
    [[A4.w * 0.74, T.amber, 0.56, 0.86], [A4.w * 0.93, T.cyan, 0.80, 1.10]].forEach(([sx, col, a0, a1]) => {
      for (let k = 0; k < 22; k++) { const t = k / 21, ex = A4.w * (a0 + (a1 - a0) * t), op = 0.06 + 0.22 * Math.sin(t * Math.PI);
        pdf.save().lineWidth(0.55).strokeOpacity(op).strokeColor(col).moveTo(sx, -2).lineTo(ex, band).stroke().restore(); }
      pdf.save().fillOpacity(0.9).fillColor(col).circle(sx, 0, 3.2).fill().restore();
    });
    pdf.restore(); }
    pdf.save().rect(0, band, A4.w * 0.5, 2.4).fill(T.petrol).rect(A4.w * 0.5, band, A4.w * 0.5, 2.4).fill(T.amber).restore();
    if (logoCover) { try { pdf.image(logoCover, L, 20 * MM, { fit: [58 * MM, 20 * MM] }); } catch (e) {} }
    else if (name) pdf.font(F.head).fontSize(14).fillColor('#ffffff').text(safe(name), L, 24 * MM, { width: W, lineBreak: false });
    const kind = safe(doc.template_name && doc.template_name !== 'Freies Dokument' ? doc.template_name.replace(/^Eigene Vorlage: /, '') : (doc.subtitle || ''));
    pdf.font(F.head).fontSize(S.coverTitle);
    const th = pdf.heightOfString(safe(doc.title), { width: W - 12 * MM, lineGap: 2 });
    const subH = doc.subtitle && doc.subtitle !== kind ? hOf(doc.subtitle, W - 12 * MM, S.coverSub, F.light, 2) + 8 : 0;
    let ty = band - 24 * MM - th - subH;
    // Kachel der Dokumentart (Icon in der Farbe des Fachbereichs) und Art des Dokuments
    const ts = 15 * MM, tyT = ty - ts - (kind ? 30 : 16);
    pdf.save().roundedRect(L, tyT, ts, ts, 4.2 * MM).fill(tc).restore();
    if (!icon(pdf, tile.icon || 'document', L + ts * 0.22, tyT + ts * 0.22, ts * 0.56, '#ffffff', 1.9)) pdf.font(F.head).fontSize(16).fillColor('#ffffff').text('•', L, tyT + ts / 2 - 9, { width: ts, align: 'center' });
    if (kind) pdf.font(F.head).fontSize(10.5).fillColor('#9FD6DE').text(kind, L, ty - 20, { width: W, lineBreak: false, characterSpacing: 0.3 });
    pdf.font(F.head).fontSize(S.coverTitle).fillColor('#ffffff').text(safe(doc.title), L, ty, { width: W - 12 * MM, lineGap: 2 });
    ty += th + 8;
    if (subH) pdf.font(F.light).fontSize(S.coverSub).fillColor('#C9D3D8').text(safe(doc.subtitle), L, ty, { width: W - 12 * MM, lineGap: 2 });
    // Eckdaten in drei Spalten
    const cust = doc.customer && !String(doc.customer).startsWith('[') ? doc.customer : '';
    const meta = [['Projekt', doc.project_name], ['Veranstaltung am', doc.event_date], ['Veranstalter', cust], ['Version', doc.version], ['Stand', stamp], ['Status', status], ['Erstellt von', name]].filter(r => r[1]);
    let my = band + 16 * MM; const gap = 8 * MM, cw = (W - 2 * gap) / 3;
    meta.forEach(([k, v], idx) => {
      const cx = L + (idx % 3) * (cw + gap); if (idx && idx % 3 === 0) my += 16 * MM;
      pdf.font(F.reg).fontSize(S.label).fillColor(T.muted).text(safe(k), cx, my, { width: cw, lineBreak: false });
      if (k === 'Status') { pdf.font(F.bold).fontSize(9.5); const sw = pdf.widthOfString(safe(v)) + 16; pdf.save().roundedRect(cx, my + 11, sw, 16, 8).fill(stColor).restore(); pdf.fillColor('#ffffff').text(safe(v), cx + 8, my + 14.5, { lineBreak: false }); }
      else pdf.font(F.head).fontSize(11.5).fillColor(ink).text(safe(v), cx, my + 11, { width: cw, lineBreak: false, ellipsis: true });
      pdf.save().lineWidth(0.5).strokeColor(line).moveTo(cx, my + 33).lineTo(cx + cw, my + 33).stroke().restore();
    });
    // Logo des Auftraggebers (optional, je Dokument): eigene Zeile unter den Eckdaten
    if (co.studio_client_logo && opts.studioDir) { const cl = path.join(opts.studioDir, path.basename(co.studio_client_logo));
      if (fs.existsSync(cl)) { my += 16 * MM; pdf.font(F.reg).fontSize(S.label).fillColor(T.muted).text('Im Auftrag von', L, my, { lineBreak: false });
        try { pdf.image(cl, L, my + 12, { fit: [52 * MM, 18 * MM], align: 'left', valign: 'center' }); } catch (e) {}
        if (cust) pdf.font(F.head).fontSize(11.5).fillColor(ink).text(safe(cust), L + 58 * MM, my + 12 + 9 * MM - 7, { width: W - 58 * MM, lineBreak: false, ellipsis: true });
        my += 18 * MM; } }
    const m2 = doc.meta || {};
    if (m2.freigabe_name || m2.freigabe_datum) { my += 15 * MM + 6; pdf.font(F.reg).fontSize(S.label).fillColor(T.muted).text('Freigabe', L, my, { lineBreak: false }); pdf.font(F.reg).fontSize(10).fillColor(ink).text(safe([m2.freigabe_name, dateDE(m2.freigabe_datum)].filter(Boolean).join(', ')), L, my + 12, { width: W, lineBreak: false }); }
    const addr = [name, [co.street, [co.zip, co.city].filter(Boolean).join(' ')].filter(Boolean).join(', '), co.phone, co.email, co.website].filter(Boolean).join('   ·   ');
    pdf.font(F.reg).fontSize(7.8).fillColor(gray).text(safe(addr), L, A4.h - 22 * MM, { width: W, lineBreak: false, ellipsis: true });
    brand.stamp(pdf, L, A4.h - 15 * MM, { h: 8, color: '#9AA1A6', powered: true });
    newPage();
    // Dokumentinformation: Verteiler, Änderungsverzeichnis, Freigabe (nur wenn gepflegt)
    const hist = [...(m2.historie || []), { version: doc.version, datum: String(doc.updated_at || '').slice(0, 10), status, aenderung: m2.aenderung || '' }].filter(h => h.aenderung || (m2.historie || []).length);
    if ((m2.verteiler || []).length || hist.length) {
      pdf.font(F.head).fontSize(S.h1).fillColor(ink).text('Dokumentinformation', L, y, { width: W }); y += 30;
      if (hist.length) {
        pdf.font(F.head).fontSize(S.h2).fillColor(ink).text('Änderungsverzeichnis', L, y); y += 20;
        grid(['Version', 'Datum', 'Status', 'Änderung'], hist.map(h => [safe(h.version), dateDE(h.datum), safe(h.status || ''), safe(h.aenderung || '–')]), [W * 0.12, W * 0.16, W * 0.18, W * 0.54], true);
      }
      if ((m2.verteiler || []).length) { pdf.font(F.head).fontSize(S.h2).fillColor(ink).text('Verteiler', L, y); y += 20; list({ items: m2.verteiler }); }
      y += 6; pdf.font(F.head).fontSize(S.h2).fillColor(ink).text('Freigabe', L, y); y += 26;
      const sw2 = (W - 12 * MM) / 2;
      [['Erstellt', name], ['Freigegeben', m2.freigabe_name || '']].forEach(([k, v], idx) => { const x0 = L + idx * (sw2 + 12 * MM);
        pdf.save().lineWidth(0.6).strokeColor(T.gray).moveTo(x0, y + 22).lineTo(x0 + sw2, y + 22).stroke().restore();
        pdf.font(F.reg).fontSize(S.label).fillColor(T.muted).text(`${k}: ${safe(v)}   Datum, Unterschrift`, x0, y + 27, { width: sw2, lineBreak: false }); });
      newPage();
    }
  } else newPage();
  };

  // ── Blöcke ──
  const splitNum = (label) => { const m = /^([\d.]+)\s{2}(.*)$/.exec(label); return m ? [m[1], m[2]] : ['', label]; };
  // Überschrift nie allein am Seitenende: folgt eine Tabelle, Matrix, Eckdaten oder ein Bild, muss auch dessen Anfang noch auf die Seite
  const heading = (b, nx) => {
    const extra = nx && /^(table|matrix|kv|image|kpi)$/.test(nx.type) ? 70 : 0;
    const lvl = b.level === 2 ? 2 : 1, size = lvl === 1 ? S.h1 : S.h2;
    const o = String(b.text).trim() ? outline[hi++] : null;
    const [num, txt] = splitNum(o ? o.label : safe(b.text));
    if (lvl === 1) {
      // Kapitelband: Farbe und Icon der Domäne, Nummer und Titel
      const d = DOMS[b.dom] || null, dc = d ? d.color : accent, bandH = Math.max(30, hOf(txt, W - 64, size, F.head, 1) + 16);
      ensure(bandH + 70 + extra);
      if (o) pages.push(curPage());
      y += 16;
      pdf.save().rect(L, y, W, bandH).fill(mix(dc, 0.9)).rect(L, y, 3.2, bandH).fill(dc).restore();
      const ic = 20, icx = L + 12, icy = y + (bandH - ic) / 2;
      pdf.save().circle(icx + ic / 2, icy + ic / 2, ic / 2 + 3).fill(dc).restore();
      if (!(d && icon(pdf, d.icon, icx + 3, icy + 3, ic - 6, '#ffffff', 2))) pdf.font(F.head).fontSize(9).fillColor('#ffffff').text('•', icx, icy + 4.5, { width: ic, align: 'center', lineBreak: false });
      const tx = icx + ic + 12;
      if (num) { pdf.font(F.head).fontSize(size).fillColor(dc).text(num, tx, y + (bandH - size) / 2 - 1, { lineBreak: false }); }
      const nw = num ? (pdf.font(F.head).fontSize(size), pdf.widthOfString(num) + 8) : 0;
      pdf.font(F.head).fontSize(size).fillColor(ink).text(txt, tx + nw, y + 8, { width: R - tx - nw - 8, lineGap: 1 });
      if (d) pdf.font(F.reg).fontSize(S.label).fillColor(T.gray).text(safe(d.name), R - 120, y - 10, { width: 120, align: 'right', lineBreak: false });
      y += bandH + 12;
      return;
    }
    const ind = num ? (lvl === 1 ? 26 : 30) : 0;
    const h = hOf(txt, W - ind, size, F.head, 1.5);
    ensure(h + (lvl === 1 ? 80 : 56) + extra);
    if (o) pages.push(curPage());
    y += lvl === 1 ? 20 : 12;
    if (num) pdf.font(F.head).fontSize(size).fillColor(accent).text(num, L, y, { width: ind, lineBreak: false });
    pdf.font(F.head).fontSize(size).fillColor(ink).text(txt, L + ind, y, { width: W - ind, lineGap: 1.5 });
    y += h + (lvl === 1 ? 7 : 3);
    if (lvl === 1) { pdf.save().lineWidth(0.5).strokeColor(line).moveTo(L, y).lineTo(R, y).stroke().lineWidth(1.6).strokeColor(accent).moveTo(L, y).lineTo(L + ind - 6, y).stroke().restore(); y += 11; } else y += 3;
  };
  const para = (s, x = L, w = W, color = ink, size = 9.8, font = F.reg) => {
    const h = hOf(s, w, size, font);
    ensure(Math.min(h, 40));
    pdf.font(font).fontSize(size).fillColor(color);
    const lines = safe(s).split('\n');
    lines.forEach(ln => {
      const lh = hOf(ln, w, size, font);
      ensure(lh);
      pdf.text(ln || ' ', x, y, { width: w, lineGap: LG });
      y += lh + 1;
    });
  };
  const list = (b) => {
    (b.items || []).filter(i => String(i).trim()).forEach((it, i) => {
      const w = W - 18, h = hOf(it, w, 9.8, F.reg);
      ensure(h + 4);
      if (b.ordered) pdf.font(F.med).fontSize(9.2).fillColor(accent).text(`${i + 1}.`, L, y, { width: 14, lineBreak: false });
      else pdf.save().circle(L + 4, y + 6.4, 1.5).fill(accent).restore();
      pdf.font(F.reg).fontSize(9.8).fillColor(ink).text(safe(it), L + 18, y, { width: w, lineGap: LG });
      y += h + 3.5;
    });
    y += 6;
  };
  const check = (b) => {
    (b.items || []).filter(i => String(i).trim()).forEach(it => {
      const w = W - 22, h = Math.max(14, hOf(it, w, 9.8, F.reg));
      ensure(h + 4);
      pdf.save().lineWidth(0.9).strokeColor('#9b9ba3').roundedRect(L + 1, y + 1.6, 9, 9, 2).stroke().restore();
      pdf.font(F.reg).fontSize(9.8).fillColor(ink).text(safe(it), L + 22, y, { width: w, lineGap: LG });
      y += h + 3.5;
    });
    y += 6;
  };
  const NOTE = { info: ['Hinweis', T.info, T.infoTint, 'info'], warn: ['Wichtig', T.warn, T.warnTint, 'warning'], must: ['Pflicht', T.bad, T.badTint, 'alert'] };
  const note = (b) => {
    const [lab, bar, bg, ic] = NOTE[b.tone] || NOTE.info;
    const w = W - 44, h = hOf(b.text, w, 9.3, F.reg) + 30;
    ensure(Math.min(h, 120) + 8);
    y += 4;
    pdf.save().rect(L, y, W, h).fill(bg).rect(L, y, 3, h).fill(bar).restore();
    if (!icon(pdf, ic, L + 12, y + 9, 13, bar, 2)) pdf.save().circle(L + 18.5, y + 15.5, 4).fill(bar).restore();
    pdf.font(F.head).fontSize(8.6).fillColor(bar).text(lab, L + 32, y + 10, { lineBreak: false });
    pdf.font(F.reg).fontSize(9.3).fillColor(ink).text(safe(b.text), L + 32, y + 24, { width: w, lineGap: LG });
    y += h + 12;
  };
  // Kennzahlen-Kacheln
  const kpi = (b) => {
    const it = (b.items || []).filter(x => x && (String(x.value).trim() || String(x.label).trim())); if (!it.length) return;
    const gap = 8, n = it.length, cw = (W - gap * (n - 1)) / n, tc = { ok: T.ok, warn: T.warn, bad: T.bad };
    const lh = Math.max(...it.map(x => hOf(x.label, cw - 20, S.kpiLabel, F.reg, 1.5))), h = 34 + lh;
    ensure(h + 14); y += 4;
    it.forEach((x, k) => { const cx = L + k * (cw + gap), c = tc[x.tone] || accent;
      pdf.save().rect(cx, y, cw, h).fill(x.tone ? mix(c, 0.9) : tint).rect(cx, y, cw, 2.4).fill(c).restore();
      pdf.font(F.head).fontSize(n > 4 ? 16 : S.kpi).fillColor(c).text(safe(x.value || '–'), cx + 10, y + 9, { width: cw - 20, lineBreak: false, ellipsis: true });
      pdf.font(F.reg).fontSize(S.kpiLabel).fillColor(T.gray).text(safe(x.label), cx + 10, y + 32, { width: cw - 20, lineGap: 1.5 }); });
    y += h + 14;
  };
  const MXC = { g: '#c9ebd0', l: '#e6f0b0', y: '#fbe9a6', o: '#f8c795', r: '#f2a6a6', v: '#d9b3e6', b: '#bcd6f5', x: '#dcdce0' };
  const grid = (cols, rows, widths, headerRow, labelCol, mx) => {
    const size = 9.1, padV = 6, padX = 7;
    const px = (i) => (i === 0 ? 1 : padX);
    const cw = (i) => widths[i] - px(i) - padX;
    const fontOf = (isHead, i) => (isHead ? F.bold : (labelCol && i === 0 ? F.bold : F.reg));
    const rowH = (cells, isHead) => Math.max(...cells.map((c, i) => hOf(c, cw(i), size, fontOf(isHead, i), 2.4))) + padV * 2;
    const drawRow = (cells, isHead, last, ri) => {
      const h = rowH(cells, isHead);
      let x = L;
      cells.forEach((c, i) => {
        if (isHead) pdf.save().rect(x, y, widths[i], h).fill(tint).restore();
        const k = ri + '.' + i, fc = mx && !isHead && mx.fills[k] ? MXC[mx.fills[k]] : null, mk = mx && !isHead && mx.marks.includes(k);
        if (fc) pdf.save().rect(x, y, widths[i], h).fill(fc).restore();
        if (mx) pdf.save().lineWidth(0.5).strokeColor(line).rect(x, y, widths[i], h).stroke().restore();
        if (mk) pdf.save().lineWidth(2.2).strokeColor(ink).rect(x + 1.6, y + 1.6, widths[i] - 3.2, h - 3.2).stroke().restore();
        pdf.font(mk ? F.bold : fontOf(isHead, i)).fontSize(size).fillColor(isHead ? ink : (labelCol && i === 0 ? '#3a3a40' : ink)).text(safe(c), x + px(i), y + padV, { width: cw(i), lineGap: 2.4, align: mx && mx.center[i] ? 'center' : 'left' });
        x += widths[i];
      });
      pdf.save().lineWidth(isHead ? 1 : 0.5).strokeColor(isHead ? accent : line).moveTo(L, y + h).lineTo(R, y + h).stroke().restore();
      y += h;
    };
    if (headerRow) { ensure(rowH(cols, true) + rowH((rows[0] || cols).map(String), false) + 6); drawRow(cols, true); }
    else { pdf.save().lineWidth(0.5).strokeColor(line).moveTo(L, y).lineTo(R, y).stroke().restore(); }
    rows.forEach((r, ri) => {
      const cells = cols.map((_, i) => String(r[i] == null ? '' : r[i]));
      if (y + rowH(cells, false) > BOTTOM) { newPage(); if (headerRow) drawRow(cols, true); }
      drawRow(cells, false, false, ri);
    });
    y += 14;
  };
  const table = (b) => {
    const cols = (b.cols && b.cols.length ? b.cols : ['']).map(String);
    const n = cols.length;
    // Spaltenbreite nach Inhalt: lange Texte bekommen mehr Platz, kurze Angaben bleiben schmal
    const rows = b.rows || [];
    const wt = cols.map((c, i) => { const lens = rows.map(r => String((r || [])[i] == null ? '' : r[i]).length).concat(String(c).length); const avg = lens.reduce((a, v) => a + v, 0) / lens.length; return Math.pow(Math.min(70, Math.max(7, avg)), 0.8); });
    // kein Wort darf mitten im Wort umbrechen: Mindestbreite = längstes Wort + Innenabstand
    const wordW = (t, font) => { pdf.font(font).fontSize(9.1); return Math.max(0, ...String(t).split(/\s+/).map(w => pdf.widthOfString(w))); };
    const minW = cols.map((c, i) => Math.min(W * 0.4, Math.max(wordW(c, F.bold), ...rows.map(r => wordW((r || [])[i] == null ? '' : r[i], F.reg))) + 16));
    const sum = wt.reduce((a, v) => a + v, 0);
    let widths = wt.map(v => W * v / sum);
    for (let it = 0; it < 6; it++) {
      const fixed = widths.map((w, i) => w < minW[i]);
      const need = widths.reduce((a, w, i) => a + (fixed[i] ? minW[i] - w : 0), 0);
      if (!need) break;
      const free = widths.reduce((a, w, i) => a + (fixed[i] ? 0 : w), 0);
      widths = widths.map((w, i) => (fixed[i] ? minW[i] : Math.max(minW[i], w - need * w / free)));
    }
    const tot = widths.reduce((a, v) => a + v, 0); widths = widths.map(v => v * W / tot);
    grid(cols, b.rows || [], widths, true, b.type === 'matrix', b.type === 'matrix' ? { fills: b.fills || {}, marks: b.marks || [], center: cols.map((_, i) => i > 0 && rows.every(r => String((r || [])[i] || '').length <= 16)) } : null);
  };
  const kv = (b) => {
    const rows = (b.rows || []).filter(r => r && (r[0] || r[1]));
    if (rows.length) grid(['', ''], rows, [W * 0.3, W * 0.7], false, true);
  };
  const image = (b) => {
    if (!b.file || !opts.studioDir) return;
    const p = path.join(opts.studioDir, path.basename(b.file));
    if (!fs.existsSync(p)) return;
    try {
      const im = pdf.openImage(p);
      const maxW = b.size === 'half' ? W / 2 : W;
      const maxH = BOTTOM - TOP - 40;
      const sc = Math.min(maxW / im.width, maxH / im.height, 1.6);
      const w = im.width * sc, h = im.height * sc;
      ensure(h + 28);
      y += 4;
      const ix = L + (W - w) / 2;
      pdf.image(p, ix, y, { width: w, height: h });
      pdf.save().lineWidth(0.5).strokeColor(line).rect(ix, y, w, h).stroke().restore();
      y += h + 6;
      if (b.caption) { const ch = hOf(b.caption, W, 8.3, F.ital, 2); pdf.font(F.ital).fontSize(8.3).fillColor(gray).text(safe(b.caption), L, y, { width: W, align: 'center', lineGap: 2 }); y += ch + 4; }
      y += 10;
    } catch (e) { /* Bild defekt: überspringen */ }
  };

  const toc = (b) => {
    ensure(60);
    y += 20;
    pdf.font(F.head).fontSize(16.5).fillColor(ink).text(safe(b.title || 'Inhaltsverzeichnis'), L, y, { width: W });
    y += 30;
    pdf.save().lineWidth(0.5).strokeColor(line).moveTo(L, y).lineTo(R, y).stroke().lineWidth(1.6).strokeColor(accent).moveTo(L, y).lineTo(L + 20, y).stroke().restore(); y += 14;
    outline.forEach((o, i) => {
      const l2 = o.level === 2, ind = l2 ? 30 : 0, size = l2 ? 9.6 : 10.3;
      const [num, txt] = splitNum(o.label);
      ensure(20);
      if (!l2 && i) y += 5;
      const pg = pageMap && pageMap[i] != null ? String(pageMap[i]) : '';
      const nx = L + (l2 ? 4 : 0), tx = L + 30;
      pdf.font(l2 ? F.reg : F.bold).fontSize(size).fillColor(l2 ? gray : accent).text(num, nx, y, { width: 28, lineBreak: false });
      pdf.font(l2 ? F.reg : F.bold).fontSize(size).fillColor(ink);
      const avW = W - 30 - 34 - (l2 ? 0 : 0);
      const tw = Math.min(pdf.widthOfString(txt), avW);
      pdf.text(txt, tx, y, { width: avW, lineBreak: false, ellipsis: true });
      pdf.font(F.reg).fontSize(size).fillColor('#b4b4bb');
      const dw = pdf.widthOfString('.  '), avail = W - 30 - tw - 34;
      if (avail > dw * 2) pdf.text('.  '.repeat(Math.floor(avail / dw)), tx + tw + 6, y, { width: avail, lineBreak: false });
      pdf.font(F.med).fontSize(size).fillColor(ink).text(pg, R - 30, y, { width: 30, align: 'right', lineBreak: false });
      y += l2 ? 17 : 19;
    });
    newPage();
  };

  drawCover();
  const vis = (x) => x && !(x.type === 'note' && (x.tone === 'help' || x.tone === 'intern'));
  (doc.blocks || []).forEach((b, i, all) => {
    blk = { p0: pdf.bufferedPageRange().count - 1, y0: y };
    switch (b.type) {
      case 'heading': { let k = i + 1; while (k < all.length && !vis(all[k])) k++; heading(b, all[k]); break; }
      case 'text': para(b.text); y += 6; break;
      case 'list': list(b); break;
      case 'check': check(b); break;
      case 'note': if (b.tone !== 'help' && b.tone !== 'intern') note(b); break;
      case 'kpi': kpi(b); break;
      case 'table': case 'matrix': table(b); break;
      case 'kv': kv(b); break;
      case 'image': image(b); break;
      case 'pagebreak': newPage(); break;
      case 'toc': toc(b); break;
      default: break;
    }
    if (opts.mapSink) opts.mapSink.push({ i: b._src != null ? b._src : i, p0: blk.p0, y0: blk.y0, p1: pdf.bufferedPageRange().count - 1, y1: y });
  });

  // ── Kopf- und Fußzeilen (Seitenzahl x von y) ──
  const range = pdf.bufferedPageRange();
  const body = range.count - (hasCover ? 1 : 0);
  for (let i = hasCover ? 1 : 0; i < range.count; i++) {
    pdf.switchToPage(i);
    if (logo) { try { pdf.image(logo, L, 10.5 * MM, { fit: [27 * MM, 7.5 * MM] }); } catch (e) {} }
    else if (name) pdf.font(F.bold).fontSize(8.5).fillColor(ink).text(safe(name), L, 12.5 * MM, { width: 80 * MM, lineBreak: false });
    const stW = status === 'Freigegeben' ? 0 : (pdf.font(F.bold).fontSize(7), pdf.widthOfString(status) + 12);
    pdf.font(F.reg).fontSize(8).fillColor(gray).text(safe(doc.title), L + 36 * MM, 12.6 * MM, { width: W - 36 * MM - (stW ? stW + 6 : 0), align: 'right', lineBreak: false, ellipsis: true });
    if (stW) { pdf.save().roundedRect(R - stW, 12 * MM, stW, 12, 6).fill(stColor).restore(); pdf.font(F.bold).fontSize(7).fillColor('#ffffff').text(status, R - stW + 6, 12 * MM + 3, { lineBreak: false }); }
    pdf.save().lineWidth(0.5).strokeColor(line).moveTo(L, 21 * MM).lineTo(R, 21 * MM).stroke().lineWidth(1.4).strokeColor(accent).moveTo(L, 21 * MM).lineTo(L + 12 * MM, 21 * MM).stroke().restore();
    pdf.save().lineWidth(0.5).strokeColor(line).moveTo(L, A4.h - 18 * MM).lineTo(R, A4.h - 18 * MM).stroke().restore();
    pdf.font(F.reg).fontSize(7.8).fillColor(gray);
    pdf.text(sub, L, A4.h - 14.5 * MM, { width: W - 70, lineBreak: false, ellipsis: true });
    pdf.font(F.med).text(`Seite ${i + 1 - (hasCover ? 1 : 0)} von ${body}`, R - 70, A4.h - 14.5 * MM, { width: 70, align: 'right', lineBreak: false });
    brand.stamp(pdf, L, A4.h - 10.5 * MM, { h: 7, color: '#a1a1a6', powered: true });
  }
  if (opts.hashSink) { try { const cr = require('crypto'); (pdf._pageBuffer || []).forEach(pg => { const c = pg.content && pg.content.buffer; opts.hashSink.push(cr.createHash('md5').update(Array.isArray(c) ? Buffer.concat(c.map(x => Buffer.isBuffer(x) ? x : Buffer.from(String(x)))) : '').update(String(Object.keys(pg.resources && pg.resources.data && pg.resources.data.XObject || {}))).digest('hex').slice(0, 10)); }); } catch (e) {} }
  pdf.end();
  return done.then(buf => ({ buf, pages }));
}

// Mit Inhaltsverzeichnis in zwei Durchgängen: erst die Seiten der Überschriften ermitteln, dann final setzen
async function render(doc, co, opts = {}) {
  // Deckblatt-Hintergrund: eigenes Bild des Dokuments, sonst das Motiv der Dokumentart (freie Dokumente: Standardmotiv)
  if (doc.cover && !opts.coverImg) {
    const cdir = path.join(opts.studioDir || path.join(opts.dataDir || '.', 'studio'), 'covers');
    try {
      const own = co.studio_cover && opts.studioDir ? path.join(opts.studioDir, path.basename(co.studio_cover)) : null;
      if (own && fs.existsSync(own)) opts.coverImg = await require('./covers').customCover(own, cdir);
      else if (!co.studio_nocoverimg) opts.coverImg = await require('./covers').coverImage(doc.tile_key || 'blank', doc.tile || { icon: 'document', color: '#3E3E3C' }, require('./design').ICONS, cdir);
    } catch (e) { opts.coverImg = null; }
  }
  const sink = () => { const m = []; return Object.assign({}, opts, { mapSink: m, hashSink: [] }); };
  const o1 = sink(); const first = await build(doc, co, o1, null);
  if (!(doc.blocks || []).some(b => b.type === 'toc')) { if (opts.mapOut) opts.mapOut.push(...o1.mapSink); if (opts.hashOut) opts.hashOut.push(...o1.hashSink); return first.buf; }
  const o2 = sink(); const second = await build(doc, co, o2, first.pages);
  if (opts.mapOut) opts.mapOut.push(...o2.mapSink); if (opts.hashOut) opts.hashOut.push(...o2.hashSink);
  return second.buf;
}

function fonts(pdf) {
  let F = { reg: 'Helvetica', med: 'Helvetica', bold: 'Helvetica-Bold', head: 'Helvetica-Bold', ital: 'Helvetica-Oblique' };
  if (Object.values(IFONTS).every(([, f]) => fs.existsSync(path.join(INTER, f)))) {
    Object.values(IFONTS).forEach(([n, f]) => rf(pdf, n, path.join(INTER, f)));
    F = { reg: IFONTS.reg[0], med: IFONTS.med[0], bold: IFONTS.bold[0], head: IFONTS.head[0], ital: IFONTS.ital[0] };
  }
  return F;
}
// Für den Worker-Pool: PDF plus Block-Karte und Seiten-Hashes in einem Ergebnis
async function renderMap(doc, co, opts = {}) { const map = [], hash = []; const buf = await render(doc, co, Object.assign({}, opts, { mapOut: map, hashOut: hash })); return { pdf: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), map, hash }; }
async function warm(dataDir) { try { await render({ title: 'Warmup', subtitle: '', version: '', cover: true, blocks: [{ type: 'heading', text: 'Warmup' }, { type: 'text', text: 'Warmup Text' }], status: 'Entwurf', meta: {}, tile: { icon: 'document', color: '#3E3E3C' }, tile_key: 'blank' }, {}, { dataDir }); } catch (e) {} return true; }
module.exports = { render, renderMap, warm, fonts };
