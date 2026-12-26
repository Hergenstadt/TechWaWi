// Badge-Darstellung (Vorder-/Rückseite) und Druck – genutzt vom Event-Editor und vom Gruppenportal
const EvBadge = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FONTS = { sans: '-apple-system,"Helvetica Neue",Arial,sans-serif', serif: 'Georgia,"Times New Roman",serif', condensed: '"Arial Narrow","Roboto Condensed",Arial,sans-serif' };
  const FORMATS = [
    { id: 'card', label: 'Karte 90 × 55 mm', w: 90, h: 55 }, { id: 'a7', label: 'Lanyard A7 quer 105 × 74 mm', w: 105, h: 74 },
    { id: 'a7h', label: 'Lanyard A7 hoch 74 × 105 mm', w: 74, h: 105 }, { id: 'a6h', label: 'A6 hoch 105 × 148 mm', w: 105, h: 148 },
    { id: 'cc', label: 'Kreditkarte 86 × 54 mm', w: 86, h: 54 }, { id: 'lab', label: 'Etikett 100 × 62 mm', w: 100, h: 62 },
    { id: 'lab2', label: 'Etikett 62 × 100 mm', w: 62, h: 100 }, { id: 'custom', label: 'Eigene Größe …', w: 0, h: 0 }
  ];
  const fmtId = t => (FORMATS.find(f => f.w === t.w && f.h === t.h) || FORMATS[FORMATS.length - 1]).id;
  const lum = c => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

  // person: {name, role, company, photo, token, group_name, group_color}; zones: [{short,name,color}]
  function front(p, t, zones, o = {}) {
    const col = t.useGroupColor && p.group_color ? p.group_color : t.accent, bandFg = lum(col) > 0.62 ? '#111' : '#fff';
    const bandTxt = t.bandText === 'group' ? p.group_name : t.bandText === 'role' ? p.role : t.bandText === 'event' ? t.eventName : '';
    const bs = t.band === 'none' ? 0 : t.bandSize, s = t.size, sc = o.scale || 1;
    // Lanyard-Loch oben: Inhalte (Bandtext bzw. Text) rücken darunter
    const hb = !o.fold && t.hole && t.hole !== 'none' ? t.holeY + HOLE[t.hole][1] / 2 + 1 : 0;
    const bandCss = t.band === 'top' ? `left:0;right:0;top:0;height:${bs}mm;padding-top:${Math.min(hb, bs - 4 > 0 ? bs - 4 : 0)}mm;box-sizing:border-box` : t.band === 'bottom' ? `left:0;right:0;bottom:0;height:${bs}mm` : `left:0;top:0;bottom:0;width:${bs}mm`;
    const band = t.band === 'none' ? '' : `<div class="evb-band" style="${bandCss};background:${col};color:${bandFg};font-size:${s.band}pt">${t.band === 'left' ? `<span style="writing-mode:vertical-rl;transform:rotate(180deg)">${esc(bandTxt || '')}</span>` : `<span>${esc(bandTxt || '')}</span>`}</div>`;
    const pad = `${Math.max(t.band === 'top' ? bs : 0, hb)}mm ${0}mm ${t.band === 'bottom' ? bs : 0}mm ${t.band === 'left' ? bs : 0}mm`;
    const qrSize = Math.max(12, Math.min(26, Math.min(t.w, t.h) * 0.36));
    const photoSize = Math.max(14, Math.min(28, Math.min(t.w, t.h) * 0.36));
    const al = t.align === 'center' ? 'center' : 'left';
    const zhtml = t.show.zones && zones && zones.length ? `<div class="evb-zones">${zones.map(z => `<i style="background:${esc(z.color)};color:${lum(z.color) > 0.62 ? '#111' : '#fff'}" title="${esc(z.name)}">${esc(z.short || z.name.slice(0, 2))}</i>`).join('')}</div>` : '';
    const right = (t.show.logo && t.logo ? `<img class="evb-logo" src="${esc(t.logo)}" alt="">` : '<span></span>') + (t.show.qr && p.token ? `<img class="evb-qr" style="width:${qrSize}mm;height:${qrSize}mm" src="/api/evp/qr/${encodeURIComponent(p.token)}" alt="">` : '');
    return `<div class="evb" style="width:${t.w}mm;height:${t.h}mm;background:${t.bg};color:${t.fg};border-radius:${t.radius}mm;font-family:${FONTS[t.font] || FONTS.sans}">
      ${bgLayer(t.bgImg, t)}${band}${o.holeMark ? holeMark(t) : ''}
      <div class="evb-body" style="inset:0;padding:${pad}">
        <div class="evb-in" style="padding:2.5mm;gap:2.5mm">
          ${t.show.photo && p.photo ? `<img class="evb-photo" style="width:${photoSize}mm;height:${photoSize}mm" src="${esc(p.photo)}" alt="">` : ''}
          <div class="evb-txt" style="text-align:${al};align-items:${al === 'center' ? 'center' : 'flex-start'}">
            ${t.show.event && t.eventName ? `<div class="evb-ev" style="font-size:${Math.max(5, s.company - 1.5)}pt">${esc(t.eventName)}</div>` : ''}
            ${t.show.name ? `<div class="evb-name" style="font-size:${s.name}pt">${esc(p.name)}</div>` : ''}
            ${t.show.company && p.company ? `<div style="font-size:${s.company}pt;font-weight:600">${esc(p.company)}</div>` : ''}
            ${t.show.role && p.role ? `<div style="font-size:${s.role}pt;opacity:.75">${esc(p.role)}</div>` : ''}
            ${t.show.group && t.band === 'none' && p.group_name ? `<div class="evb-grp" style="background:${col};color:${bandFg}">${esc(p.group_name)}</div>` : ''}
            ${zhtml}
          </div>
          <div class="evb-right">${right}</div>
        </div>
      </div></div>`;
  }
  // Lochmarkierung (nur Vorschau): runde Öffnung Ø 5 mm bzw. Schlitz 12 × 3 mm
  const HOLE = { round: [5, 5], slot: [12, 3] };
  const holeMark = t => { if (!t.hole || t.hole === 'none') return ''; const [hw, hh] = HOLE[t.hole]; return `<i style="position:absolute;left:${t.w / 2 - hw / 2}mm;top:${t.holeY - hh / 2}mm;width:${hw}mm;height:${hh}mm;border-radius:${hh / 2}mm;border:.25mm dashed rgba(255,59,48,.9);background:rgba(255,255,255,.55);box-sizing:border-box"></i>`; };
  const bgLayer = (img, t) => img ? `<div class="evb-img" style="background-image:url('${img}')"></div>${t.shade ? `<div class="evb-img" style="background:${t.bg};opacity:${t.shade / 100}"></div>` : ''}` : '';
  function back(t) { return `<div class="evb evb-back" style="width:${t.w}mm;height:${t.h}mm;background:${t.bg};color:${t.fg};border-radius:${t.radius}mm;font-family:${FONTS[t.font] || FONTS.sans}">${bgLayer(t.bgBack, t)}<div class="evb-backtxt" style="position:relative">${esc(t.back).replace(/\n/g, '<br>')}</div></div>`; }

  const CSS = `.evb{position:relative;overflow:hidden;box-sizing:border-box;border:.2mm solid rgba(0,0,0,.18);line-height:1.15}
  .evb-img{position:absolute;inset:0;background-size:cover;background-position:center}
  .evb-band{position:absolute;display:flex;align-items:center;justify-content:center;font-weight:700;letter-spacing:.04em;text-transform:uppercase;overflow:hidden;white-space:nowrap}
  .evb-body{position:absolute;box-sizing:border-box}.evb-in{box-sizing:border-box;height:100%;display:flex;align-items:center}
  .evb-txt{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:.7mm;overflow:hidden}
  .evb-name{font-weight:800;line-height:1.1;overflow-wrap:anywhere}.evb-ev{opacity:.6;text-transform:uppercase;letter-spacing:.05em}
  .evb-photo{object-fit:cover;border-radius:1.5mm;flex:none}.evb-right{align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end;flex:none}
  .evb-logo{max-width:20mm;max-height:10mm;object-fit:contain}.evb-qr{background:#fff;display:block}
  .evb-zones{display:flex;gap:.8mm;flex-wrap:wrap;margin-top:.8mm}.evb-zones i{font-style:normal;font-size:6.5pt;font-weight:700;padding:.3mm 1.2mm;border-radius:1mm}
  .evb-grp{font-size:6.5pt;font-weight:700;padding:.4mm 1.5mm;border-radius:1mm;text-transform:uppercase}
  .evb-back{display:flex;align-items:center;justify-content:center;text-align:center}.evb-backtxt{padding:4mm;font-size:8pt}`;

  // items: [{p, t, zones}]  mode: 'single' (je Badge eine Seite in Badge-Größe) | 'sheet' (A4-Bogen) | 'fold' (Schmetterling: Rückseite + Vorderseite in einem Stück)
  // withBack: bei 'single' folgt auf jede Vorderseite die Rückseite (Duplex), bei 'sheet' werden die Rückseiten gespiegelt auf die Bogen-Rückseite gesetzt.
  const A4 = { w: 194, h: 281, gap: 3 };   // bedruckbar (8 mm Rand), Abstand zwischen Badges
  const gridOf = (w, h) => ({ cols: Math.max(1, Math.floor((A4.w + A4.gap) / (w + A4.gap))), rows: Math.max(1, Math.floor((A4.h + A4.gap) / (h + A4.gap))) });
  function print(items, mode, withBack) {
    if (!items.length) return;
    const t0 = items[0].t, same = items.every(i => i.t.w === t0.w && i.t.h === t0.h);
    if ((mode === 'fold' || (mode === 'sheet' && withBack)) && !same) { showToast('Für doppelseitigen Bogen und Schmetterling müssen alle Badges dasselbe Format haben. Bitte je Gruppe getrennt drucken.', 'error'); return; }
    const w = window.open('', '_blank'); if (!w) { showToast('Bitte Pop-ups erlauben, damit der Druck geöffnet werden kann.', 'error'); return; }
    let body = '', page = '', extra = '';
    const hasBack = t => t.back || t.bgBack;
    if (mode === 'single') {
      page = `@page{size:${t0.w}mm ${t0.h}mm;margin:0}`;
      body = items.map(i => `<div class="pg" style="width:${i.t.w}mm;height:${i.t.h}mm">${front(i.p, i.t, i.zones)}</div>` + (withBack && hasBack(i.t) ? `<div class="pg" style="width:${i.t.w}mm;height:${i.t.h}mm">${back(i.t)}</div>` : '')).join('');
    } else if (mode === 'fold') {
      page = '@page{size:A4;margin:8mm}';
      const { cols, rows } = gridOf(t0.w, t0.h * 2), per = cols * rows;
      for (let k = 0; k < items.length; k += per) body += `<div class="grid" style="grid-template-columns:repeat(${cols},${t0.w}mm)">${items.slice(k, k + per).map(i =>
        `<div class="fold" style="width:${i.t.w}mm;height:${i.t.h * 2}mm"><div class="rot" style="height:${i.t.h}mm">${back(i.t)}</div>${front(i.p, i.t, i.zones, { fold: true })}<b class="tk l" style="top:${i.t.h}mm"></b><b class="tk r" style="top:${i.t.h}mm"></b></div>`).join('')}</div>`;
      extra = '.fold{position:relative}.fold .rot{transform:rotate(180deg)}.tk{position:absolute;width:2.5mm;border-top:.2mm solid #888}.tk.l{left:-3mm}.tk.r{right:-3mm}';
    } else if (withBack) {
      page = '@page{size:A4;margin:8mm}';
      const { cols, rows } = gridOf(t0.w, t0.h), per = cols * rows;
      for (let k = 0; k < items.length; k += per) {
        const ch = items.slice(k, k + per);
        body += `<div class="grid" style="grid-template-columns:repeat(${cols},${t0.w}mm)">${ch.map(i => `<div>${front(i.p, i.t, i.zones)}</div>`).join('')}</div>`;
        const mir = []; for (let r = 0; r < rows; r++) { const row = ch.slice(r * cols, r * cols + cols); for (let c = cols - 1; c >= 0; c--) mir.push(row[c] || null); }
        body += `<div class="grid" style="grid-template-columns:repeat(${cols},${t0.w}mm)">${mir.map(i => i ? `<div>${back(i.t)}</div>` : '<div></div>').join('')}</div>`;
      }
    } else {
      page = '@page{size:A4;margin:8mm}';
      body = `<div class="sheet">${items.map(i => `<div class="cell" style="width:${i.t.w}mm;height:${i.t.h}mm">${front(i.p, i.t, i.zones)}</div>`).join('')}</div>`;
    }
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Badges</title><style>${page}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:#fff}${CSS}
      .pg{page-break-after:always;overflow:hidden}.pg .evb{border:0}.sheet{display:flex;flex-wrap:wrap;gap:3mm;align-content:flex-start}.cell{break-inside:avoid}
      .grid{display:grid;gap:3mm;justify-content:start;align-content:start;page-break-after:always}.grid:last-child{page-break-after:auto}${extra}
      @media screen{body{padding:10px;background:#ddd}.pg{background:#fff;margin:0 0 8px;box-shadow:0 1px 4px rgba(0,0,0,.3)}.grid{background:#fff;padding:8mm;margin:0 0 8px;width:194mm}}</style>${body}`);
    w.document.close();
    const go = () => setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 250);
    const imgs = [...w.document.images]; let n = imgs.length;
    if (!n) return go();
    const done = () => { if (--n <= 0) go(); };
    imgs.forEach(im => im.complete ? done() : (im.onload = im.onerror = done));
  }
  // Schnittkontur für Schneidplotter (SVG in mm): rote Linie = Schnitt, blaue gestrichelte = Falz. Runde Ecken wie im Design, optional Lanyard-Loch.
  // mode: 'single' | 'sheet' (A4-Bogen, gleiche Aufteilung wie der Druck) | 'fold' | 'foldsheet'
  function cutSvg(t, mode) {
    const f = n => +n.toFixed(3), fold = mode === 'fold' || mode === 'foldsheet', sheet = mode === 'sheet' || mode === 'foldsheet';
    const bw = t.w, bh = fold ? t.h * 2 : t.h, r = Math.min(Math.max(0, t.radius || 0), bw / 2, bh / 2);
    const rrect = (x, y, w, h, r) => r <= 0 ? `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z` : `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
    const one = (x, y) => {
      let d = rrect(x, y, bw, bh, r), fl = '';
      if (t.hole && t.hole !== 'none') { const [hw, hh] = HOLE[t.hole], cy = y + (fold ? t.h : t.holeY); d += rrect(x + bw / 2 - hw / 2, cy - hh / 2, hw, hh, hh / 2); }
      if (fold) fl = `M${f(x)} ${f(y + t.h)}H${f(x + bw)}`;
      return { d, fl };
    };
    let cut = '', falz = '', W = bw, H = bh;
    if (!sheet) { const o = one(0, 0); cut = o.d; falz = o.fl; }
    else {
      W = 210; H = 297; const { cols, rows } = gridOf(bw, bh);
      for (let rI = 0; rI < rows; rI++) for (let c = 0; c < cols; c++) { const o = one(8 + c * (bw + A4.gap), 8 + rI * (bh + A4.gap)); cut += o.d; falz += o.fl; }
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n  <g id="schnitt" fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${cut}"/></g>\n${falz ? `  <g id="falz" fill="none" stroke="#0000ff" stroke-width="0.1" stroke-dasharray="1.5 1"><path d="${falz}"/></g>\n` : ''}</svg>\n`;
  }
  // Foto verkleinern (quadratisch zugeschnitten, ~15 KB) → data-URL
  function photo(file, size = 240) {
    return new Promise((res, rej) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; const m = Math.min(im.width, im.height);
        c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, size, size); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.8)); };
      im.onerror = () => rej(new Error('Das Bild konnte nicht gelesen werden.')); im.src = u;
    });
  }
  function logo(file) {
    return new Promise((res, rej) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => { const k = Math.min(1, 400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/png')); };
      im.onerror = () => rej(new Error('Das Bild konnte nicht gelesen werden.')); im.src = u;
    });
  }
  // Pixelmaße für den Druck (300 dpi) bzw. Mindestmaß (150 dpi)
  const px = (mm, dpi = 300) => Math.round(mm / 25.4 * dpi);
  // Hintergrundbild: auf Badge-Seitenverhältnis zuschneiden (cover), max. 300 dpi, JPEG unter ~300 KB
  function bgImage(file, t) {
    return new Promise((res, rej) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => {
        const W = px(t.w), H = px(t.h), k = Math.min(1, 1800 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h; const sc = Math.max(w / im.width, h / im.height), dw = im.width * sc, dh = im.height * sc;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); URL.revokeObjectURL(u);
        let q = 0.9, out = c.toDataURL('image/jpeg', q); while (out.length > 400000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        if (out.length > 400000) return rej(new Error('Das Bild ist zu groß. Bitte kleiner exportieren (JPG).'));
        res({ data: out, small: im.width < px(t.w, 150) * 0.95 || im.height < px(t.h, 150) * 0.95, w: im.width, h: im.height });
      };
      im.onerror = () => rej(new Error('Das Bild konnte nicht gelesen werden.')); im.src = u;
    });
  }
  // Vorlage als PNG (300 dpi) mit Hilfslinien: zeigt, wo Band, Foto, Text, Logo und QR-Code später liegen
  function guide(t) {
    const W = px(t.w), H = px(t.h), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), m = px(1);
    x.fillStyle = '#f2f2f7'; x.fillRect(0, 0, W, H);
    const bs = t.band === 'none' ? 0 : px(t.bandSize); x.fillStyle = 'rgba(0,122,255,.18)';
    const bx = t.band === 'top' ? [0, 0, W, bs] : t.band === 'bottom' ? [0, H - bs, W, bs] : t.band === 'left' ? [0, 0, bs, H] : null;
    const box = (rx, ry, rw, rh, label, col) => { x.fillStyle = col; x.fillRect(rx, ry, rw, rh); x.strokeStyle = 'rgba(0,0,0,.35)'; x.setLineDash([m * 2, m]); x.lineWidth = Math.max(2, m * .3); x.strokeRect(rx, ry, rw, rh); x.setLineDash([]); x.fillStyle = 'rgba(0,0,0,.65)'; x.font = `${Math.round(m * 3)}px sans-serif`; x.fillText(label, rx + m, ry + m * 4); };
    if (bx) box(bx[0], bx[1], bx[2], bx[3], `Farbband ${t.bandSize} mm`, 'rgba(0,122,255,.18)');
    const ox = t.band === 'left' ? bs : 0, oy = t.band === 'top' ? bs : 0, ow = W - ox, oh = H - oy - (t.band === 'bottom' ? bs : 0), pad = px(2.5);
    const qr = px(Math.max(12, Math.min(26, Math.min(t.w, t.h) * .36))), ph = qr;
    let tx = ox + pad;
    if (t.show.photo) { box(tx, oy + (oh - ph) / 2, ph, ph, 'Foto', 'rgba(52,199,89,.2)'); tx += ph + pad; }
    box(tx, oy + pad, ox + ow - pad - qr - pad - tx, oh - 2 * pad, 'Name, Firma, Funktion, Zonen', 'rgba(255,149,0,.15)');
    if (t.show.qr) box(ox + ow - pad - qr, oy + oh - pad - qr, qr, qr, 'QR-Code', 'rgba(255,59,48,.2)');
    if (t.show.logo) box(ox + ow - pad - px(20), oy + pad, px(20), px(10), 'Logo', 'rgba(175,82,222,.2)');
    x.strokeStyle = 'rgba(255,59,48,.8)'; x.setLineDash([m * 3, m * 2]); x.strokeRect(px(3), px(3), W - 2 * px(3), H - 2 * px(3)); x.setLineDash([]);
    const fs = Math.round(m * 2.6), l1 = `${W} × ${H} px · ${t.w} × ${t.h} mm · 300 dpi`, l2 = 'Roter Rahmen = 3 mm Sicherheitsrand';
    x.font = `bold ${fs}px sans-serif`; const bw = Math.max(x.measureText(l1).width, x.measureText(l2).width) + m * 4, by = H - px(3) - fs * 2.9;
    x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(px(3) + m, by, bw, fs * 2.6); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillText(l1, px(3) + m * 3, by + fs * 1.05); x.fillText(l2, px(3) + m * 3, by + fs * 2.2);
    return c.toDataURL('image/png');
  }
  return { front, back, print, cutSvg, CSS, FORMATS, fmtId, esc, photo, logo, px, bgImage, guide, gridOf };
})();
