// ═══════════════════════════════════════════════════════════════════════════════
// PDF-Erzeugung für Angebote, Auftragsbestätigungen, Rechnungen, Stornos und
// Zahlungserinnerungen. Layout angelehnt an DIN 5008 Form B (Fensterkuvert DL/C5).
// ═══════════════════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { formatCents, formatNumber, centsToDecimal } = require('./money');

let PDFDocument = null, QRCode = null;
function loadLibs() {
  if (!PDFDocument) {
    try { PDFDocument = require('pdfkit'); } catch (e) {
      const err = new Error('Die PDF-Komponente ist auf dem Server nicht installiert. Bitte im Programmordner „npm install“ ausführen.');
      err.status = 503; throw err;
    }
  }
  if (!QRCode) { try { QRCode = require('qrcode'); } catch (e) { QRCode = null; } }
}
function pdfAvailable() { try { loadLibs(); return true; } catch (e) { return false; } }

// Eingebettete Schrift (Liberation Sans, metrisch gleich zu Helvetica/Arial, SIL OFL).
// PDF/A verlangt eingebettete Schriften – ohne die Dateien wird auf Helvetica zurückgefallen.
const FONT_DIR = path.join(__dirname, 'fonts');
const FONT_FILES = { 'WaWi-Regular': 'LiberationSans-Regular.ttf', 'WaWi-Bold': 'LiberationSans-Bold.ttf', 'WaWi-Italic': 'LiberationSans-Italic.ttf' };
function fontsAvailable() { return Object.values(FONT_FILES).every(f => fs.existsSync(path.join(FONT_DIR, f))); }
function registerFonts(pdf) {
  if (!fontsAvailable()) return false;
  Object.entries(FONT_FILES).forEach(([name, file]) => pdf.registerFont(name, path.join(FONT_DIR, file)));
  return true;
}
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const MM = 2.834645669;
const A4 = { w: 595.28, h: 841.89 };
const L = 25 * MM, R = A4.w - 20 * MM;
const FOOTER_TOP = A4.h - 30 * MM;
const BODY_BOTTOM = FOOTER_TOP - 8 * MM;

// Standardschriften (Helvetica) kennen das Minuszeichen U+2212 nicht
const safe = (s) => String(s === null || s === undefined ? '' : s).replace(/−/g, '-').replace(/[​-‍﻿]/g, '')
  .replace(/[^\u0000-ÿ€„“”‚‘’–—…•·§]/g, '');
const money = (c) => safe(formatCents(c));
const dateDE = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
};

function hexOrDefault(c, def) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : def; }

function companyName(co) { return co.company_name || co.owner_name || ''; }

function senderLine(co) {
  return [companyName(co), co.street, [co.zip, co.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}

// EPC-QR (GiroCode) – Version 002, UTF-8, SEPA-Überweisung
function epcPayload({ name, iban, bic, amountCents, reference }) {
  const amount = amountCents > 0 ? `EUR${centsToDecimal(amountCents, '.')}` : '';
  return ['BCD', '002', '1', 'SCT', bic || '', String(name || '').slice(0, 70), String(iban || '').replace(/\s+/g, ''), amount, '', '', String(reference || '').slice(0, 140)].join('\n');
}

const TITLES = { offer: 'Angebot', order: 'Auftragsbestätigung', invoice: 'Rechnung', cancellation: 'Stornorechnung', reminder: 'Zahlungserinnerung' };

/**
 * @param doc  vollständiger Beleg aus core.loadDocument()
 * @param opts { dataDir, draft (bool), reminder: { level, new_due_date, sent_on, open_cents } , smallBusinessNotice }
 * @returns Promise<Buffer>
 */
async function renderDocumentPdf(doc, opts = {}) {
  loadLibs();
  const co = doc.company || {};
  const cu = doc.customer || {};
  const accent = hexOrDefault(co.accent_color, '#1d1d1f');
  const isReminder = !!opts.reminder;
  const kind = isReminder ? 'reminder' : doc.type;
  const draft = !!opts.draft;
  const isSmall = doc.tax_mode === 'kleinunternehmer';
  const num = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const logoLeft = co.logo_pos === 'left', logoW = num(co.logo_width_mm, 20, 100, 60) * MM, showSalutation = co.show_salutation == null || Number(co.show_salutation) !== 0, smallNumber = co.title_number === 'small' && kind !== 'invoice' && kind !== 'cancellation', showQr = co.show_qr == null || Number(co.show_qr) !== 0, qrMM = num(co.qr_size_mm, 15, 50, 26);

  let qrBuffer = null;
  const payable = showQr && (doc.type === 'invoice' || isReminder) && co.iban && (isReminder ? opts.reminder.open_cents : doc.open_cents ?? doc.gross_cents) > 0;
  if (payable && QRCode) {
    try {
      qrBuffer = await QRCode.toBuffer(epcPayload({
        name: co.account_holder || companyName(co), iban: co.iban, bic: co.bic,
        amountCents: isReminder ? opts.reminder.open_cents : (doc.open_cents ?? doc.gross_cents),
        reference: doc.number || ''
      }), { errorCorrectionLevel: 'M', margin: 0, width: 240 });
    } catch (e) { qrBuffer = null; }
  }

  let logo = null;
  if (co.logo_path && opts.dataDir) {
    const p = path.join(opts.dataDir, 'billing', path.basename(co.logo_path));
    if (fs.existsSync(p)) logo = p;
  }

  // E-Rechnung (ZUGFeRD): PDF/A-3b mit eingebetteter factur-x.xml
  const einvoice = opts.einvoice && opts.einvoice.xml && fontsAvailable() ? opts.einvoice : null;
  const pdf = new PDFDocument({
    size: 'A4', margin: 0, ...(fontsAvailable() ? { font: path.join(FONT_DIR, FONT_FILES['WaWi-Regular']) } : {}), bufferPages: true, autoFirstPage: false, lang: 'de-DE',
    ...(einvoice ? { pdfVersion: '1.7', subset: 'PDF/A-3b' } : {}),
    info: {
      Title: safe(`${TITLES[kind]} ${doc.number || (draft ? 'Entwurf' : '')}`.trim()),
      Author: safe(companyName(co)), Creator: 'TechWaWi', Producer: 'TechWaWi'
    }
  });
  // Schriftnamen: eingebettete Liberation Sans, sonst die PDF-Standardschrift Helvetica
  const F = registerFonts(pdf)
    ? { reg: 'WaWi-Regular', bold: 'WaWi-Bold', ital: 'WaWi-Italic' }
    : { reg: 'Helvetica', bold: 'Helvetica-Bold', ital: 'Helvetica-Oblique' };
  if (einvoice) {
    // XMP-Metadaten müssen gültiges XML sein (z. B. „&“ im Firmennamen)
    const addInfo = pdf._addInfo;
    pdf._addInfo = function () {
      const keep = { ...this.info };
      ['Title', 'Author', 'Subject', 'Creator', 'Producer', 'Keywords'].forEach(k => { if (this.info[k]) this.info[k] = xmlEsc(this.info[k]); });
      addInfo.call(this);
      Object.assign(this.info, keep);
    };
  }
  const chunks = [];
  pdf.on('data', c => chunks.push(c));
  const done = new Promise((resolve, reject) => { pdf.on('end', () => resolve(Buffer.concat(chunks))); pdf.on('error', reject); });

  const grey = '#6e6e73', line = '#d2d2d7';
  let pageNo = 0;

  function drawPageChrome(first) {
    pdf.addPage({ size: 'A4', margin: 0 });
    pageNo++;
    // Falz- und Lochmarken
    pdf.save().lineWidth(0.4).strokeColor('#b0b0b5');
    pdf.moveTo(4 * MM, 105 * MM).lineTo(9 * MM, 105 * MM).stroke();
    pdf.moveTo(4 * MM, 148.5 * MM).lineTo(7 * MM, 148.5 * MM).stroke();
    pdf.moveTo(4 * MM, 210 * MM).lineTo(9 * MM, 210 * MM).stroke();
    pdf.restore();

    if (draft) {
      pdf.save().rotate(-35, { origin: [A4.w / 2, A4.h / 2] }).font(F.bold).fontSize(90).fillColor('#000', 0.06)
        .text('ENTWURF', 0, A4.h / 2 - 50, { width: A4.w, align: 'center' }).restore();
      pdf.fillOpacity(1);
    }

    // Kopf: Logo rechts, sonst Firmenname
    if (logo) {
      try { pdf.image(logo, logoLeft ? L : R - logoW, 12 * MM, { fit: [logoW, 22 * MM], align: logoLeft ? 'left' : 'right', valign: 'top' }); }
      catch (e) { logo = null; }
    }
    if (!logo) {
      pdf.font(F.bold).fontSize(15).fillColor(accent).text(safe(companyName(co)), L, 16 * MM, { width: R - L, align: logoLeft ? 'left' : 'right' });
      if (co.owner_name && co.company_name) pdf.font(F.reg).fontSize(9).fillColor(grey).text(safe(co.owner_name), L, pdf.y + 1, { width: R - L, align: logoLeft ? 'left' : 'right' });
    }
    if (!first) {
      pdf.font(F.reg).fontSize(9).fillColor(grey)
        .text(safe(`${TITLES[kind]} ${doc.number || ''} · Seite ${pageNo}`), logoLeft ? R - 110 * MM : L, 20 * MM, { width: 110 * MM, align: logoLeft ? 'right' : 'left' });
    }
  }

  function drawFooters() {
    const range = pdf.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      pdf.switchToPage(i);
      const colW = (R - L) / 3 - 4;
      pdf.save().lineWidth(0.5).strokeColor(line).moveTo(L, FOOTER_TOP).lineTo(R, FOOTER_TOP).stroke().restore();
      pdf.font(F.reg).fontSize(7.5).fillColor(grey);
      const col1 = [companyName(co), co.company_name && co.owner_name ? `Inhaber: ${co.owner_name}` : null, co.street, [co.zip, co.city].filter(Boolean).join(' ')].filter(Boolean);
      const col2 = [co.phone ? `Tel. ${co.phone}` : null, co.email, co.website, co.tax_number ? `Steuernr. ${co.tax_number}` : null, co.vat_id ? `USt-IdNr. ${co.vat_id}` : null].filter(Boolean);
      const col3 = [co.bank_name, co.iban ? `IBAN ${String(co.iban).replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()}` : null, co.bic ? `BIC ${co.bic}` : null, co.account_holder && co.account_holder !== companyName(co) ? `Inhaber: ${co.account_holder}` : null].filter(Boolean);
      [col1, col2, col3].forEach((col, idx) => pdf.text(safe(col.join('\n')), L + idx * ((R - L) / 3), FOOTER_TOP + 3 * MM, { width: colW, lineGap: 1 }));
      if (co.text_footer) pdf.fontSize(7).text(safe(co.text_footer), L, A4.h - 11 * MM, { width: R - L - 25 * MM, height: 8 * MM, ellipsis: true });
      pdf.fontSize(7.5).text(`Seite ${i - range.start + 1} von ${range.count}`, R - 25 * MM, A4.h - 11 * MM, { width: 25 * MM, align: 'right' });
    }
  }

  // ── Seite 1: Anschrift & Infoblock ───────────────────────────────────────
  drawPageChrome(true);
  pdf.font(F.reg).fontSize(7).fillColor(grey).text(safe(senderLine(co)), L, 50 * MM, { width: 85 * MM, underline: false, lineBreak: false, ellipsis: true });
  pdf.save().lineWidth(0.4).strokeColor(line).moveTo(L, 53.5 * MM).lineTo(L + 85 * MM, 53.5 * MM).stroke().restore();

  const addr = require('./core').customerAddressLines(cu);
  pdf.font(F.reg).fontSize(10.5).fillColor('#1d1d1f').text(safe(addr.join('\n')), L, 58 * MM, { width: 85 * MM, lineGap: 1.5 });

  const info = [];
  const numLabel = { offer: 'Angebotsnr.', order: 'Auftragsnr.', invoice: 'Rechnungsnr.', cancellation: 'Storno-Nr.', reminder: 'Rechnungsnr.' }[kind];
  if (!smallNumber) info.push([numLabel, doc.number || (draft ? 'Entwurf' : '–')]);
  info.push([isReminder ? 'Datum' : { offer: 'Angebotsdatum', order: 'Datum', invoice: 'Rechnungsdatum', cancellation: 'Datum' }[kind],
    dateDE(isReminder ? opts.reminder.sent_on : doc.doc_date)]);
  if (isReminder) info.push(['Rechnung vom', dateDE(doc.doc_date)]);
  if (cu && cu.number) info.push(['Kundennr.', cu.number]);
  if (doc.type === 'cancellation' && doc.related) {
    const orig = (doc.related || []).find(r => r.id === doc.cancels_document_id);
    if (orig) info.push(['zu Rechnung', orig.number]);
  }
  if (doc.service_from && !isReminder) {
    const same = !doc.service_to || doc.service_to === doc.service_from;
    info.push([doc.type === 'offer' ? 'Mietzeitraum' : 'Leistungszeitraum', same ? dateDE(doc.service_from) : `${dateDE(doc.service_from)} – ${dateDE(doc.service_to)}`]);
  }
  if (doc.type === 'offer' && doc.valid_until) info.push(['Gültig bis', dateDE(doc.valid_until)]);
  if (doc.type === 'invoice' && doc.due_date && !isReminder) info.push(['Fällig am', dateDE(doc.due_date)]);
  if (isReminder && opts.reminder.new_due_date) info.push(['Zahlbar bis', dateDE(opts.reminder.new_due_date)]);
  if (cu && cu.vat_id && !isReminder) info.push(['Ihre USt-IdNr.', cu.vat_id]);
  if (cu && cu.buyer_reference && !isReminder) info.push(['Ihre Referenz', cu.buyer_reference]);

  let iy = 50 * MM;
  const ix = 125 * MM, iw = R - ix;
  info.forEach(([k, v]) => {
    pdf.font(F.reg).fontSize(8.5).fillColor(grey).text(safe(k), ix, iy, { width: iw * 0.48 });
    pdf.font(F.reg).fontSize(8.5).fillColor('#1d1d1f').text(safe(v), ix + iw * 0.48, iy, { width: iw * 0.52, align: 'right' });
    iy += 12;
  });

  // ── Titel & Einleitung ───────────────────────────────────────────────────
  let y = Math.max(103 * MM, iy + 8 * MM);
  const title = `${TITLES[kind]}${!smallNumber && !isReminder && doc.number ? ' ' + doc.number : ''}${isReminder && opts.reminder.level > 1 ? ` (${opts.reminder.level}. Erinnerung)` : ''}`;
  if (smallNumber) { pdf.font(F.reg).fontSize(8.5).fillColor(grey).text(safe(doc.number || (draft ? 'Entwurf' : '')), L, y, { width: R - L }); y = pdf.y + 1.5 * MM; }
  pdf.font(F.bold).fontSize(16).fillColor('#1d1d1f').text(safe(title), L, y, { width: R - L });
  if (doc.title && !isReminder) pdf.font(F.reg).fontSize(10.5).fillColor(grey).text(safe(doc.title), L, pdf.y + 2, { width: R - L });
  y = pdf.y + 5 * MM;

  const salutation = (() => {
    if (cu && cu.kind === 'privat' && cu.last_name) {
      if (cu.salutation === 'Frau') return `Sehr geehrte Frau ${cu.last_name},`;
      if (cu.salutation === 'Herr') return `Sehr geehrter Herr ${cu.last_name},`;
      return `Guten Tag ${[cu.first_name, cu.last_name].filter(Boolean).join(' ')},`;
    }
    return 'Sehr geehrte Damen und Herren,';
  })();

  const bodyText = (txt, size = 10) => {
    if (!txt) return;
    pdf.font(F.reg).fontSize(size).fillColor('#1d1d1f');
    const h = pdf.heightOfString(safe(txt), { width: R - L, lineGap: 2 });
    if (y + h > BODY_BOTTOM) { drawPageChrome(false); y = 42 * MM; }
    pdf.text(safe(txt), L, y, { width: R - L, lineGap: 2 });
    y = pdf.y + 3 * MM;
  };

  if (isReminder) {
    const lvl = opts.reminder.level || 1;
    if (showSalutation) bodyText(salutation);
    bodyText(lvl === 1
      ? `sicher ist es Ihrer Aufmerksamkeit entgangen: Für die Rechnung ${doc.number} vom ${dateDE(doc.doc_date)} konnten wir bis heute keinen vollständigen Zahlungseingang feststellen.`
      : `leider konnten wir für die Rechnung ${doc.number} vom ${dateDE(doc.doc_date)} trotz unserer Erinnerung noch keinen vollständigen Zahlungseingang feststellen.`);
  } else {
    if (showSalutation) bodyText(salutation);
    bodyText(doc.intro_text);
  }

  // ── Positionstabelle ─────────────────────────────────────────────────────
  const showTaxCol = !isSmall && new Set((doc.lines || []).filter(l => l.kind !== 'text').map(l => Number(l.tax_rate))).size > 1;
  const anyRental = (doc.lines || []).some(l => l.days);
  const cols = (() => {
    const c = [{ key: 'pos', label: 'Pos.', w: 10 * MM, align: 'left' }];
    c.push({ key: 'title', label: 'Bezeichnung', w: 0, align: 'left' });
    c.push({ key: 'qty', label: 'Menge', w: 17 * MM, align: 'right' });
    if (anyRental) c.push({ key: 'days', label: 'Tage', w: 13 * MM, align: 'right' });
    c.push({ key: 'unit', label: anyRental ? 'Preis/Tag' : 'Einzelpreis', w: 22 * MM, align: 'right' });
    if (showTaxCol) c.push({ key: 'tax', label: 'USt.', w: 11 * MM, align: 'right' });
    c.push({ key: 'total', label: 'Gesamt', w: 24 * MM, align: 'right' });
    const fixed = c.reduce((s, x) => s + x.w, 0);
    c.find(x => x.key === 'title').w = (R - L) - fixed;
    let x = L; c.forEach(col => { col.x = x; x += col.w; });
    return c;
  })();

  const drawTableHeader = () => {
    pdf.font(F.bold).fontSize(8.5).fillColor(grey);
    cols.forEach(c => pdf.text(c.label, c.x + (c.align === 'right' ? 0 : 0), y, { width: c.w - (c.align === 'right' ? 0 : 3), align: c.align }));
    y += 13;
    pdf.save().lineWidth(0.8).strokeColor(accent).moveTo(L, y - 2).lineTo(R, y - 2).stroke().restore();
    y += 4;
  };

  let running = 0;
  const { packsOf, pickLines, computeTotals } = require('./core'), packs = doc.type === 'offer' ? packsOf(doc.lines) : [], counted = new Set(pickLines(doc.lines || []));
  if (!isReminder) {
    if (y + 40 > BODY_BOTTOM) { drawPageChrome(false); y = 42 * MM; }
    drawTableHeader();
    let posNo = 0;
    (doc.lines || []).forEach(l => {
      const isText = l.kind === 'text';
      if (!isText) posNo++;
      const titleW = cols.find(c => c.key === 'title').w - 4;
      const descParts = [];
      if (l.choice === 'opt') descParts.push('Auf Wunsch, nicht in der Summe');
      else if (l.choice) descParts.push(`Paket „${l.choice.slice(5)}“${counted.has(l) ? '' : ', nicht in der Summe'}`);
      if (l.description) descParts.push(l.description);
      if (l.days && Number(l.factor) !== Number(l.days)) descParts.push(`Mietfaktor ${formatNumber(l.factor, 3)}`);
      if (Number(l.discount_pct)) descParts.push(`abzgl. ${formatNumber(l.discount_pct)} % Rabatt`);
      const desc = descParts.join(' · ');
      pdf.font(isText ? F.ital : F.bold).fontSize(9.5);
      const hTitle = pdf.heightOfString(safe(l.title), { width: isText ? R - L - 10 * MM : titleW });
      pdf.font(F.reg).fontSize(8.5);
      const hDesc = desc ? pdf.heightOfString(safe(desc), { width: titleW }) + 1 : 0;
      const rowH = Math.max(13, hTitle + hDesc) + 6;

      if (y + rowH > BODY_BOTTOM - 14) {
        // Übertrag
        pdf.font(F.reg).fontSize(8.5).fillColor(grey).text(`Zwischensumme (Übertrag)`, L, y + 2, { width: R - L - 26 * MM, align: 'right' });
        pdf.text(money(running), R - 26 * MM, y + 2, { width: 26 * MM, align: 'right' });
        drawPageChrome(false); y = 42 * MM;
        drawTableHeader();
        pdf.font(F.reg).fontSize(8.5).fillColor(grey).text('Übertrag', L, y, { width: R - L - 26 * MM, align: 'right' });
        pdf.text(money(running), R - 26 * MM, y, { width: 26 * MM, align: 'right' });
        y += 15;
      }

      if (isText) {
        pdf.font(F.ital).fontSize(9.5).fillColor('#3a3a3c').text(safe(l.title), L + 10 * MM, y, { width: R - L - 10 * MM });
        y += rowH;
        return;
      }
      if (counted.has(l)) running += l.total_cents;
      const values = {
        pos: String(posNo),
        qty: `${formatNumber(l.quantity)} ${l.unit || ''}`.trim(),
        days: l.days ? formatNumber(l.days) : '',
        unit: money(l.unit_price_cents),
        tax: `${formatNumber(l.tax_rate)} %`,
        total: money(l.total_cents)
      };
      cols.forEach(c => {
        if (c.key === 'title') {
          pdf.font(F.bold).fontSize(9.5).fillColor('#1d1d1f').text(safe(l.title), c.x, y, { width: titleW });
          if (desc) pdf.font(F.reg).fontSize(8.5).fillColor(grey).text(safe(desc), c.x, y + hTitle + 1, { width: titleW });
        } else {
          pdf.font(F.reg).fontSize(9.5).fillColor('#1d1d1f').text(safe(values[c.key]), c.x, y, { width: c.w, align: c.align });
        }
      });
      y += rowH;
      pdf.save().lineWidth(0.4).strokeColor(line).moveTo(L, y - 3).lineTo(R, y - 3).stroke().restore();
    });

    // ── Summen ─────────────────────────────────────────────────────────────
    const t = doc.totals || { breakdown: [], net_cents: doc.net_cents, tax_cents: doc.tax_cents, gross_cents: doc.gross_cents, lines_cents: doc.net_cents, discount_cents: 0 };
    const rows = [];
    if (t.discount_cents) {
      rows.push(['Summe Positionen', money(t.lines_cents)]);
      rows.push([`Rabatt ${formatNumber(doc.discount_pct)} %`, money(-t.discount_cents)]);
    }
    if (!isSmall) {
      rows.push(['Nettobetrag', money(t.net_cents)]);
      (t.breakdown || []).forEach(g => rows.push([`zzgl. ${formatNumber(g.rate)} % USt. auf ${money(g.net_cents)}`, money(g.tax_cents)]));
    }
    const totalLabel = doc.type === 'cancellation' ? 'Stornobetrag' : (doc.type === 'invoice' ? 'Rechnungsbetrag' : packs.length > 1 ? `Gesamt, Paket „${packs[0].length > 22 ? packs[0].slice(0, 21) + '…' : packs[0]}“` : 'Gesamtbetrag');
    const blockH = rows.length * 14 + 26;
    if (y + blockH > BODY_BOTTOM) { drawPageChrome(false); y = 42 * MM; }
    y += 4;
    const sx = R - 90 * MM;
    rows.forEach(([k, v]) => {
      pdf.font(F.reg).fontSize(9.5).fillColor('#3a3a3c').text(safe(k), sx, y, { width: 64 * MM });
      pdf.text(v, R - 26 * MM, y, { width: 26 * MM, align: 'right' });
      y += 14;
    });
    pdf.save().lineWidth(0.8).strokeColor(accent).moveTo(sx, y).lineTo(R, y).stroke().restore();
    y += 5;
    pdf.font(F.bold).fontSize(11).fillColor('#1d1d1f').text(totalLabel, sx, y, { width: 60 * MM });
    pdf.text(money(t.gross_cents), R - 32 * MM, y, { width: 32 * MM, align: 'right' });
    y = pdf.y + 7 * MM;

    // Pflicht- und Zusatzhinweise
    const notes = [];
    if (packs.length > 1) notes.push('Pakete zur Wahl: ' + packs.map(p => `„${p}“ ${money(computeTotals(pickLines(doc.lines, { pack: p, opts: [] }), doc.tax_mode, doc.discount_pct).gross_cents)}`).join(', ') + '. Bitte wählen Sie eines davon.');
    if (isSmall) notes.push(opts.smallBusinessNotice || 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
    if (doc.type === 'invoice' && !doc.service_from) notes.push('Das Leistungsdatum entspricht dem Rechnungsdatum.');
    if (doc.type === 'cancellation') {
      const orig = (doc.related || []).find(r => r.id === doc.cancels_document_id);
      notes.push(`Diese Stornorechnung hebt die Rechnung ${orig ? orig.number : ''} auf.`.replace('  ', ' '));
    }
    if (doc.type === 'invoice') {
      notes.push(`Bitte überweisen Sie ${money(doc.gross_cents)} bis zum ${dateDE(doc.due_date)} unter Angabe der Rechnungsnummer ${doc.number || ''}.`.trim());
      if (doc.b2c_notice) notes.push('Hinweis: Sie kommen spätestens 30 Tage nach Fälligkeit und Zugang dieser Rechnung in Verzug, ohne dass es einer Mahnung bedarf (§ 286 Abs. 3 BGB).');
    }
    notes.forEach(n => bodyText(n, 9));
  } else {
    // ── Zahlungserinnerung: offene Beträge ─────────────────────────────────
    const r = opts.reminder;
    const rows = [['Rechnungsbetrag', money(doc.gross_cents)]];
    if (doc.paid_cents) rows.push(['bereits bezahlt', money(-doc.paid_cents)]);
    const sx = R - 90 * MM;
    y += 2;
    rows.forEach(([k, v]) => {
      pdf.font(F.reg).fontSize(10).fillColor('#3a3a3c').text(k, sx, y, { width: 60 * MM });
      pdf.text(v, R - 30 * MM, y, { width: 30 * MM, align: 'right' }); y += 15;
    });
    pdf.save().lineWidth(0.8).strokeColor(accent).moveTo(sx, y).lineTo(R, y).stroke().restore();
    y += 5;
    pdf.font(F.bold).fontSize(11).fillColor('#1d1d1f').text('Offener Betrag', sx, y, { width: 60 * MM });
    pdf.text(money(r.open_cents), R - 32 * MM, y, { width: 32 * MM, align: 'right' });
    y = pdf.y + 7 * MM;
    bodyText(`Bitte überweisen Sie den offenen Betrag bis zum ${dateDE(r.new_due_date)} unter Angabe der Rechnungsnummer ${doc.number}. Sollten Sie die Zahlung inzwischen veranlasst haben, betrachten Sie dieses Schreiben bitte als gegenstandslos.`);
  }

  // GiroCode
  if (qrBuffer) {
    const size = qrMM * MM;
    if (y + size + 6 > BODY_BOTTOM) { drawPageChrome(false); y = 42 * MM; }
    pdf.image(qrBuffer, L, y, { width: size, height: size });
    pdf.font(F.bold).fontSize(9).fillColor('#1d1d1f').text('Bequem bezahlen per GiroCode', L + size + 5 * MM, y + 4, { width: 90 * MM });
    pdf.font(F.reg).fontSize(8.5).fillColor(grey).text('Code mit der Banking-App scannen – Empfänger, IBAN, Betrag und Verwendungszweck werden automatisch übernommen.', L + size + 5 * MM, pdf.y + 2, { width: 90 * MM });
    y += size + 6 * MM;
  }

  if (!isReminder) bodyText(doc.outro_text);
  bodyText('Mit freundlichen Grüßen');
  bodyText(companyName(co));

  drawFooters();
  if (einvoice) {
    const now = new Date();
    pdf.file(Buffer.from(einvoice.xml, 'utf8'), {
      name: 'factur-x.xml', type: 'text/xml', relationship: 'Alternative',
      description: 'Rechnungsdaten (ZUGFeRD / Factur-X, EN 16931)', creationDate: now, modifiedDate: now
    });
    pdf.appendXML(einvoice.xmp);
  }
  pdf.end();
  return done;
}

// Archiviert ein PDF einmalig (festgeschriebener Beleg) – bestehende Dateien werden nie überschrieben
function archivePdf(dataDir, doc, buffer) {
  const year = String(doc.doc_date || '').slice(0, 4) || 'ohne-jahr';
  const dir = path.join(dataDir, 'documents', year);
  fs.mkdirSync(dir, { recursive: true });
  const base = `${String(doc.number || doc.id).replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;
  let file = path.join(dir, base);
  if (fs.existsSync(file)) {
    const existing = fs.readFileSync(file);
    if (Buffer.compare(existing, buffer) === 0) return { relPath: path.relative(dataDir, file), sha256: sha256(existing) };
    file = path.join(dir, base.replace(/\.pdf$/, `_${Date.now()}.pdf`));
  }
  fs.writeFileSync(file, buffer, { flag: 'wx' });
  try { fs.chmodSync(file, 0o444); } catch (e) {}
  return { relPath: path.relative(dataDir, file), sha256: sha256(buffer) };
}

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

module.exports = { renderDocumentPdf, archivePdf, sha256, pdfAvailable, epcPayload, fontsAvailable };
