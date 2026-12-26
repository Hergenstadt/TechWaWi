/* Mischpulte: Bibliothekssymbole und Rückseiten (Anschlüsse) für Patch-Plan. Anschlussdaten nach Datenblättern, im Planer korrigierbar. */
(function () {
  const PLb = window.PL, { add } = PLb, { R, C, L, OL } = PLb.h;
  const n = (c, f) => Array.from({ length: c }, (_, i) => f(i + 1));
  const sec = (t, ports, x, y, cols, px = 56, py = 70) => ({ t, ports, x, y, cols: cols || ports.length, px, py });
  const P = (id, l, k, d, x) => ({ id, l, k, d, x: x ? 1 : 0 });
  const xlrIn = (c, p = 'in') => n(c, i => P(p + i, String(i), 'xlr', 'in'));
  const lbl = (c, f) => n(c, f);
  const rearDeco = (W, name, brand, yA, yB) => {
    let v = ''; for (let x = 44; x < W - 40; x += 10) v += `M${x} 12V26`;
    const f = 'font-family="Inter,Helvetica,Arial,sans-serif"';
    return `<path d="${v}" stroke="#3b3e43" stroke-width="3.5" fill="none"/><text x="36" y="56" font-size="20" font-weight="700" fill="#d5d8dd" ${f}>${name}</text><text x="${W - 36}" y="56" font-size="14" font-weight="700" text-anchor="end" fill="#d5d8dd" letter-spacing="1" ${f}>${brand}</text>` +
      `<text x="${W - 14}" y="${yA + 4}" font-size="12" font-weight="700" text-anchor="middle" fill="#d5d8dd" ${f}>In</text><text x="${W - 14}" y="${yB + 4}" font-size="12" font-weight="700" text-anchor="middle" fill="#d5d8dd" ${f}>Out</text>`;
  };
  const sqDeco = W => rearDeco(W, 'SQ-5', 'ALLEN&amp;HEATH', 96, 176);
  const mixOut = () => [P('out16', '16/R', 'xlr', 'out'), P('out15', '15/L', 'xlr', 'out')].concat(n(14, i => P('out' + (15 - i), String(15 - i), 'xlr', 'out')));
  const siMic = c => n(c, i => P('in' + (c + 1 - i), String(c + 1 - i), 'xlr', 'in'));
  const x32rDeco = W => {
    const f = 'font-family="Inter,Helvetica,Arial,sans-serif"', ln = '#d3d6dc';
    const fr = (x, y, w, h, t, tx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#0000001a" stroke="${ln}" stroke-width="1.6"/>` + (t ? `<text x="${tx == null ? x + 12 : tx}" y="${y + 13}" font-size="10.5" font-weight="700" fill="#e9ebef" letter-spacing=".6" ${f}>${t}</text>` : '');
    let o = fr(6, 12, 188, 90, 'TALKBACK  /  MONITOR') + fr(200, 12, 390, 90, 'AUX IN') + fr(200, 108, 390, 88, 'AUX OUT') + fr(6, 204, 520, 88, 'OUT') + fr(604, 12, 532, 158, 'LOCAL IN') + fr(6, 300, 146, 84, 'AC INPUT') + fr(158, 300, 368, 84, 'EXPANSION SLOT') + fr(536, 300, 500, 84, 'REMOTE  /  MIDI  /  ULTRANET  /  AES50');
    o += `<text x="${W - 75}" y="346" font-size="19" font-weight="700" fill="#eceef2" text-anchor="middle" ${f}>behringer</text><path d="M${W - 75} 308l-14 21h28z" fill="none" stroke="#eceef2" stroke-width="2"/>`;
    return o + `<text x="${W - 75}" y="366" font-size="10" fill="#cfd2d8" text-anchor="middle" letter-spacing="1.2" ${f}>X32 RACK</text>`;
  };
  const abDeco = W => {
    const f = 'font-family="Inter,Helvetica,Arial,sans-serif"', ln = '#c9ccd2', fr = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${ln}" stroke-width="1.2"/>`;
    return fr(44, 69, 648, 47) + fr(734, 69, 316, 46) + fr(45, 358, 647, 47) + fr(734, 357, 316, 46) +
      `<text x="69" y="48" font-size="27" font-weight="800" fill="#e6e8ec" textLength="152" lengthAdjust="spacingAndGlyphs" ${f}>ALLEN&amp;HEATH</text><text x="1031" y="48" font-size="25" font-weight="800" fill="#e6e8ec" text-anchor="end" ${f}>AB168 <tspan font-size="15">AudioRack</tspan></text>` +
      `<path d="M45 236H340M395 236H692M734 235H870M925 235H1050" stroke="${ln}" stroke-width="1.2"/><text x="368" y="241" font-size="13" font-weight="700" text-anchor="middle" fill="#e6e8ec" ${f}>Inputs</text><text x="897" y="240" font-size="13" font-weight="700" text-anchor="middle" fill="#e6e8ec" ${f}>Outputs</text>` +
      `<text x="714" y="122" font-size="9" font-weight="700" text-anchor="middle" fill="#e6e8ec" ${f}>Power</text><circle cx="714" cy="136" r="5" fill="#3b82f6"/><text x="714" y="244" font-size="9" font-weight="700" text-anchor="middle" fill="#e6e8ec" ${f}>Ready</text><circle cx="714" cy="258" r="3.5" fill="#6b7280"/>` +
      `<path d="M20 472H${W - 20}" stroke="#4b4f56" stroke-width="1.2" stroke-dasharray="4 4"/><text x="24" y="492" font-size="10" fill="#9aa0a8" ${f}>Rückseite</text>`;
  };
  const DESKS = {
    sq5: { name: 'Allen & Heath SQ-5', lib: 'sq5', W: 1120, H: 310, dark: 1, noT: 1, deco: W => sqDeco(W), secs: [
      // Spalten wie am Original (Rückansicht): Talkback, 16 … 1; darunter Ausgänge 12/R … 1 in denselben Spalten
      sec('Mic/Line In', [P('tb', 'Talkback', 'xlr', 'in')].concat(n(16, i => P('in' + (17 - i), String(17 - i), 'xlr', 'in'))), 50, 96, 17, 62),
      sec('Stereo / Monitor', [P('st2', 'ST2 In', 'trs', 'in'), P('st1', 'ST1 In', 'trs', 'in'), P('foot', 'Footswitch', 'trs', 'in'), P('aes', 'AES Out', 'xlr', 'out'), P('aout', 'A Out', 'trs', 'out')], 50, 176, 5, 62),
      sec('Line Out', [P('out12', '12/R', 'xlr', 'out'), P('out11', '11/L', 'xlr', 'out')].concat(n(10, i => P('out' + (11 - i), String(11 - i), 'xlr', 'out'))), 360, 176, 12, 62),
      sec('Alt Out', [P('bout', 'B Out', 'trs', 'out')], 298, 246),
      sec('Strom', [P('iec', 'Netz', 'iec', 'in')], 170, 246),
      sec('I/O-Port', [P('card', 'I/O-Port', 'slot', 'io')], 688, 246),
      sec('Netzwerk', [P('usb', 'USB-B', 'usb', 'io'), P('net', 'Netzwerk', 'rj45', 'io'), P('slink', 'SLink', 'rj45', 'io')], 885, 246, 3, 62)
    ] },
    si16: { name: 'Soundcraft Si Compact 16', lib: 'si16', W: 1060, H: 320, dark: 1, noT: 1, deco: W => rearDeco(W, 'Si COMPACT 16', 'Soundcraft', 96, 176), secs: [
      sec('Mic/Line In', siMic(16), 52, 96, 16, 62),
      sec('Outputs', mixOut(), 52, 176, 16, 62),
      sec('Option', [P('card', 'Option', 'slot', 'io')], 110, 256),
      sec('Netzwerk', [P('net', 'HiQnet', 'rj45', 'io')], 230, 256),
      sec('AES', [P('aesout', 'AES Out', 'xlr', 'out'), P('aesin', 'AES In', 'xlr', 'in')], 300, 256, 2, 60),
      sec('Stereo In', [P('st2l', 'ST2 L', 'trs', 'in'), P('st2r', 'ST2 R', 'trs', 'in'), P('st1l', 'ST1 L', 'trs', 'in'), P('st1r', 'ST1 R', 'trs', 'in')], 430, 256, 4, 62),
      sec('Sync / MIDI', [P('wc', 'Word Clock', 'bnc', 'in'), P('midiin', 'MIDI In', 'din', 'in'), P('midiout', 'MIDI Out', 'din', 'out')], 690, 256, 3, 66),
      sec('Strom', [P('iec', 'Netz', 'iec', 'in')], 940, 256)
    ] },
    si24: { name: 'Soundcraft Si Compact 24', lib: 'si24', W: 1150, H: 320, dark: 1, noT: 1, deco: W => rearDeco(W, 'Si COMPACT 24', 'Soundcraft', 96, 176), secs: [
      sec('Mic/Line In', siMic(24), 60, 96, 24, 43),
      sec('Outputs', mixOut(), 404, 176, 16, 43),
      sec('Option', [P('card', 'Option', 'slot', 'io')], 80, 256),
      sec('Insert Return', n(4, i => P('rt' + i, 'Rtn ' + i, 'trs', 'in', 1)), 190, 256, 4, 46),
      sec('Insert Send', n(4, i => P('sd' + i, 'Send ' + i, 'trs', 'out', 1)), 370, 256, 4, 46),
      sec('Netzwerk', [P('net', 'HiQnet', 'rj45', 'io')], 560, 256),
      sec('AES', [P('aesout', 'AES Out', 'xlr', 'out'), P('aesin', 'AES In', 'xlr', 'in')], 615, 256, 2, 52),
      sec('Stereo In', [P('st2l', 'ST2 L', 'trs', 'in'), P('st2r', 'ST2 R', 'trs', 'in'), P('st1l', 'ST1 L', 'trs', 'in'), P('st1r', 'ST1 R', 'trs', 'in')], 725, 256, 4, 50),
      sec('Sync / MIDI', [P('wc', 'Word Clock', 'bnc', 'in'), P('midiin', 'MIDI In', 'din', 'in'), P('midiout', 'MIDI Out', 'din', 'out')], 935, 256, 3, 56),
      sec('Strom', [P('iec', 'Netz', 'iec', 'in')], 1100, 256)
    ] },
    x32: { name: 'Behringer X32', lib: 'x32', W: 1200, H: 350, secs: [
      sec('Local In 1–32 (XLR)', xlrIn(32), 34, 56, 16, 36, 62),
      sec('Out 1–16 (XLR)', n(16, i => P('out' + i, String(i), 'xlr', 'out')), 34, 206, 16, 36, 62),
      sec('Aux In', n(6, i => P('aux' + i, 'Aux ' + i, 'trs', 'in')), 640, 56, 3, 46),
      sec('Aux Out', n(6, i => P('auxo' + i, 'Aux ' + i, 'trs', 'out')), 800, 56, 3, 46),
      sec('Monitor Out', [P('monxl', 'Mon L', 'xlr', 'out', 1), P('monxr', 'Mon R', 'xlr', 'out', 1), P('montl', 'Mon L', 'trs', 'out', 1), P('montr', 'Mon R', 'trs', 'out', 1)], 640, 206, 4, 50),
      sec('', [P('aesa', 'AES50 A', 'rj45', 'io'), P('aesb', 'AES50 B', 'rj45', 'io'), P('p16', 'P16', 'rj45', 'out', 1), P('aesout', 'AES/EBU', 'xlr', 'out', 1)], 860, 206, 4, 54),
      sec('', [P('midiin', 'MIDI In', 'din', 'in', 1), P('midiout', 'MIDI Out', 'din', 'out', 1), P('usb', 'USB', 'usb', 'io', 1), P('net', 'Ethernet', 'rj45', 'io')], 960, 56, 2, 60),
      sec('', [P('card', 'Karte', 'slot', 'io', 1)], 1000, 290),
      sec('', [P('iec', 'Netz', 'iec', 'in')], 1130, 290)
    ] },
    x32rack: { name: 'Behringer X32 Rack', lib: 'x32rack', W: 1180, H: 396, dark: 1, noT: 1, flat: 1, bg: '#53545b', deco: W => x32rDeco(W), secs: [
      // Rückansicht wie am Gerät: oben IN 8…1, darunter IN 16…9; links Talkback/Monitor, Aux, Out 8…1
      sec('Local In (XLR)', n(8, i => P('in' + (9 - i), String(9 - i), 'xlr', 'in')).concat(n(8, i => P('in' + (17 - i), String(17 - i), 'xlr', 'in'))), 636, 54, 8, 66, 66),
      sec('Talkback / Monitor', [P('tb', 'Talkback', 'xlr', 'in', 1), P('montl', 'Mon L', 'trs', 'out', 1), P('montr', 'Mon R', 'trs', 'out', 1)], 40, 54, 3, 60),
      sec('Aux In', [P('aux6', 'Aux 6', 'trs', 'in'), P('aux6r', '6 R', 'rca', 'in'), P('aux5l', '5 L', 'rca', 'in'), P('aux5', 'Aux 5', 'trs', 'in')].concat(n(4, i => P('aux' + (5 - i), 'Aux ' + (5 - i), 'trs', 'in'))), 232, 54, 8, 46),
      sec('Aux Out', [P('auxo6', 'Aux 6', 'trs', 'out'), P('auxo6r', '6 R', 'rca', 'out'), P('auxo5l', '5 L', 'rca', 'out'), P('auxo5', 'Aux 5', 'trs', 'out')].concat(n(4, i => P('auxo' + (5 - i), 'Aux ' + (5 - i), 'trs', 'out'))), 232, 148, 8, 46),
      sec('Out 8–1 (XLR)', n(8, i => P('out' + (9 - i), String(9 - i), 'xlr', 'out')), 42, 244, 8, 64),
      sec('', [P('card', 'X-USB / Karte', 'slot', 'io', 1)], 340, 340),
      sec('', [P('iec', 'Netz', 'iec', 'in')], 78, 340),
      sec('', [P('net', 'Remote', 'rj45', 'io', 1), P('midiin', 'MIDI In', 'din', 'in', 1), P('midiout', 'MIDI Out', 'din', 'out', 1), P('p16', 'Ultranet', 'rj45', 'out', 1), P('aesb', 'AES50 B', 'rj45', 'io'), P('aesa', 'AES50 A', 'rj45', 'io')], 582, 340, 6, 82)
    ] },
    ab168: { name: 'Allen & Heath AB168', lib: 'ab168', W: 1100, H: 560, dark: 1, noT: 1, deco: W => abDeco(W), secs: [
      // Lage der Buchsen maßstäblich nach Frontfoto (Frontplatte 1100 × 472, Raster 82,8)
      sec('Inputs 1–16', n(16, i => P('in' + i, String(i), 'xlr', 'in')), 79, 174, 8, 82.8, 124),
      sec('Outputs 1–8', n(8, i => P('out' + i, String(i), 'xlr', 'out')), 772, 174, 4, 82.8, 124),
      sec('Strom', [P('iec', 'Netz', 'iec', 'in')], 120, 505),
      sec('Netzwerk', [P('exp', 'Expander', 'rj45', 'io'), P('dsnake', 'dSNAKE', 'rj45', 'io')], 300, 505, 2, 90)
    ] },
    itwo: { name: 'PreSonus AudioBox iTwo', lib: 'itwo', W: 480, H: 230, secs: [
      sec('Eingänge (Front)', [P('c1', 'Mic/Line 1', 'combo', 'in', 1), P('c2', 'Mic/Line 2', 'combo', 'in', 1)], 40, 52, 2, 66),
      sec('Kopfhörer (Front)', [P('ph', 'Phones', 'trs', 'out', 1)], 200, 52),
      sec('Main Out', [P('mainr', 'Main R', 'trs', 'out'), P('mainl', 'Main L', 'trs', 'out')], 40, 150, 2, 66),
      sec('MIDI', [P('midiin', 'MIDI In', 'din', 'in', 1), P('midiout', 'MIDI Out', 'din', 'out', 1)], 190, 150, 2, 60),
      sec('USB', [P('usb', 'USB PC/Mac', 'usb', 'io'), P('usbdev', 'USB Device', 'usba', 'io', 1)], 340, 150, 2, 66)
    ] },
    saffire6: { name: 'Focusrite Saffire 6 USB', lib: 'saffire6', W: 560, H: 230, secs: [
      sec('Eingänge (Front)', [P('c1', 'Mic/Line 1', 'combo', 'in', 1), P('c2', 'Mic/Line 2', 'combo', 'in', 1)], 40, 52, 2, 66),
      sec('Kopfhörer (Front)', [P('ph', 'Phones', 'trs', 'out', 1)], 200, 52),
      sec('Line Out (Klinke)', [P('out1', 'Out 1', 'trs', 'out'), P('out2', 'Out 2', 'trs', 'out')], 40, 150, 2, 66),
      sec('Line Out (Cinch)', n(4, i => P('rca' + i, 'Out ' + i, 'rca', 'out')), 190, 150, 4, 56),
      sec('MIDI', [P('midiin', 'MIDI In', 'din', 'in', 1), P('midiout', 'MIDI Out', 'din', 'out', 1)], 430, 52, 2, 60),
      sec('USB', [P('usb', 'USB 2.0', 'usb', 'io')], 430, 150)
    ] },
    xen1202: { name: 'Behringer Xenyx 1202', lib: 'xen1202', W: 560, H: 370, secs: [
      sec('Mic 1–4 (XLR)', n(4, i => P('mic' + i, 'Mic ' + i, 'xlr', 'in')), 40, 52, 4, 56),
      sec('Line 1–4 (Klinke)', n(4, i => P('line' + i, 'Line ' + i, 'trs', 'in')), 40, 132, 4, 56),
      sec('Stereo-Kanäle (L/R)', n(8, i => P('st' + i, 'St ' + Math.ceil(i / 2) + (i % 2 ? ' L' : ' R'), 'trs', 'in')), 40, 212, 8, 56),
      sec('Ausgänge', [P('mainl', 'Main L', 'trs', 'out'), P('mainr', 'Main R', 'trs', 'out'), P('ctll', 'Ctrl L', 'trs', 'out', 1), P('ctlr', 'Ctrl R', 'trs', 'out', 1), P('fx', 'FX Send', 'trs', 'out', 1), P('ph', 'Phones', 'trs', 'out', 1)], 40, 292, 6, 56),
      sec('Tape', [P('tpinl', 'In L', 'rca', 'in', 1), P('tpinr', 'In R', 'rca', 'in', 1), P('tpoutl', 'Out L', 'rca', 'out', 1), P('tpoutr', 'Out R', 'rca', 'out', 1)], 430, 52, 2, 56, 70),
      sec('', [P('dc', 'Netzteil', 'iec', 'in')], 480, 292)
    ] }
  };
  Object.values(DESKS).forEach(d => { d.all = d.secs.flatMap(s => s.ports.map(p => Object.assign(p, { s: (s.t || '').replace(/( \(| \d).*$/, '') }))); });
  const byLib = {}; Object.entries(DESKS).forEach(([k, d]) => { byLib[d.lib] = k; });
  const KL = { xlr: 'XLR', combo: 'Combo', trs: 'Klinke', rca: 'Cinch', rj45: 'RJ45/etherCON', sfp: 'SFP/SFP+', bnc: 'BNC', din: 'MIDI', usb: 'USB-B', usba: 'USB-A', iec: 'Netz', slot: 'Karten-Slot' };

  // ───── Zeichnung der Rückseite ─────
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function glyph(k, cx, cy, dk, lb) {
    const st = dk ? 'fill="#c3c7cd" stroke="#8a8f97" stroke-width="1.4"' : 'fill="#fff" stroke="#333" stroke-width="1.4"';
    if (dk) {
      const bk = '#15171a', sv = '#c3c7cd';
      switch (k) {
        case 'xlr': return `<circle cx="${cx}" cy="${cy}" r="13" ${st}/><circle cx="${cx}" cy="${cy}" r="9.5" fill="${bk}"/><circle cx="${cx - 4.5}" cy="${cy + 3}" r="1.9" fill="${sv}"/><circle cx="${cx + 4.5}" cy="${cy + 3}" r="1.9" fill="${sv}"/><circle cx="${cx}" cy="${cy - 4.5}" r="1.9" fill="${sv}"/>`;
        case 'trs': return `<circle cx="${cx}" cy="${cy}" r="10" ${st}/><circle cx="${cx}" cy="${cy}" r="4.5" fill="${bk}"/>`;
        case 'rca': { const rc = / R$/.test(lb || '') ? '#d8352f' : / L$/.test(lb || '') ? '#f2f2f2' : '#c9a24a'; return `<circle cx="${cx}" cy="${cy}" r="10.5" fill="${rc}" stroke="#0e0f10" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="7" fill="#15171a"/><circle cx="${cx}" cy="${cy}" r="4" fill="#8a8f97"/><circle cx="${cx}" cy="${cy}" r="1.6" fill="#15171a"/>`; }
        case 'rj45': return `<rect x="${cx - 12}" y="${cy - 9}" width="24" height="18" rx="2" ${st}/><rect x="${cx - 8}" y="${cy - 5}" width="16" height="10" fill="${bk}"/>`;
        case 'usb': return `<path d="M${cx - 10} ${cy + 9}V${cy - 6}L${cx - 6} ${cy - 10}H${cx + 6}L${cx + 10} ${cy - 6}V${cy + 9}Z" ${st}/><path d="M${cx - 7} ${cy + 6}V${cy - 4}L${cx - 4.5} ${cy - 7}H${cx + 4.5}L${cx + 7} ${cy - 4}V${cy + 6}Z" fill="${bk}"/><rect x="${cx - 3.5}" y="${cy - 2}" width="7" height="4" fill="#d8d5cc"/>`;
        case 'usba': return `<rect x="${cx - 12}" y="${cy - 6}" width="24" height="12" rx="1.5" ${st}/><rect x="${cx - 9}" y="${cy - 3.5}" width="18" height="7" fill="${bk}"/><rect x="${cx - 8}" y="${cy - .5}" width="16" height="2.4" fill="#d8d5cc"/>`;
        case 'iec': return `<rect x="${cx - 18}" y="${cy - 12}" width="36" height="24" rx="3" fill="${bk}" stroke="${sv}" stroke-width="1.4"/><rect x="${cx - 9}" y="${cy - 6}" width="18" height="12" rx="1.5" fill="none" stroke="${sv}"/>`;
        case 'bnc': return `<circle cx="${cx}" cy="${cy}" r="10" ${st}/><circle cx="${cx}" cy="${cy}" r="4" fill="${bk}"/><circle cx="${cx}" cy="${cy}" r="1.2" fill="${sv}"/>`;
        case 'din': return `<circle cx="${cx}" cy="${cy}" r="11" ${st}/><circle cx="${cx}" cy="${cy}" r="7.5" fill="${bk}"/>` + [-5, -2.5, 0, 2.5, 5].map(i => `<circle cx="${cx + i}" cy="${cy - Math.abs(i) / 3}" r="1.1" fill="${sv}"/>`).join('');
        case 'slot': return `<rect x="${cx - 30}" y="${cy - 14}" width="60" height="28" rx="2" fill="${bk}" stroke="${sv}" stroke-width="1.4"/><path d="M${cx - 22} ${cy} H${cx + 22}" stroke="#555"/>`;
      }
    }
    switch (k) {
      case 'xlr': return `<circle cx="${cx}" cy="${cy}" r="13" ${st}/><circle cx="${cx - 5}" cy="${cy + 3}" r="1.8" fill="#333"/><circle cx="${cx + 5}" cy="${cy + 3}" r="1.8" fill="#333"/><circle cx="${cx}" cy="${cy - 5}" r="1.8" fill="#333"/>`;
      case 'combo': return `<circle cx="${cx}" cy="${cy}" r="13" ${st}/><circle cx="${cx}" cy="${cy}" r="5" fill="none" stroke="#333"/>`;
      case 'trs': return `<circle cx="${cx}" cy="${cy}" r="9" ${st}/><circle cx="${cx}" cy="${cy}" r="3.2" fill="#333"/>`;
      case 'rca': return `<circle cx="${cx}" cy="${cy}" r="8" ${st}/><circle cx="${cx}" cy="${cy}" r="3" fill="none" stroke="#333"/>`;
      case 'rj45': return `<rect x="${cx - 12}" y="${cy - 9}" width="24" height="18" rx="2" ${st}/><rect x="${cx - 6}" y="${cy + 2}" width="12" height="4" fill="#333"/>`;
      case 'sfp': return `<rect x="${cx - 11}" y="${cy - 8}" width="22" height="16" rx="1.5" ${st}/><rect x="${cx - 7}" y="${cy - 3}" width="14" height="6" fill="#f0a800" stroke="#333" stroke-width=".8"/>`;
      case 'bnc': return `<circle cx="${cx}" cy="${cy}" r="9" ${st}/><circle cx="${cx}" cy="${cy}" r="3.5" fill="none" stroke="#333"/><circle cx="${cx}" cy="${cy}" r="1" fill="#333"/>`;
      case 'din': return `<circle cx="${cx}" cy="${cy}" r="10" ${st}/>` + [-6, -3, 0, 3, 6].map(i => `<circle cx="${cx + i}" cy="${cy - Math.abs(i) / 3 - 2}" r="1.2" fill="#333"/>`).join('');
      case 'usb': return `<path d="M${cx - 10} ${cy + 9}V${cy - 6}L${cx - 6} ${cy - 10}H${cx + 6}L${cx + 10} ${cy - 6}V${cy + 9}Z" ${st}/><path d="M${cx - 6.5} ${cy + 5.5}V${cy - 4}L${cx - 4} ${cy - 6.5}H${cx + 4}L${cx + 6.5} ${cy - 4}V${cy + 5.5}Z" fill="#333"/><rect x="${cx - 3.5}" y="${cy - 2}" width="7" height="3.5" fill="#bbb"/>`;
      case 'usba': return `<rect x="${cx - 12}" y="${cy - 6}" width="24" height="12" rx="1.5" ${st}/><rect x="${cx - 8}" y="${cy - 3}" width="16" height="6" fill="#333"/><rect x="${cx - 7}" y="${cy - .5}" width="14" height="2" fill="#bbb"/>`;
      case 'iec': return `<rect x="${cx - 18}" y="${cy - 12}" width="36" height="24" rx="3" ${st}/><rect x="${cx - 9}" y="${cy - 6}" width="18" height="12" rx="1.5" fill="none" stroke="#333"/>`;
      case 'slot': return `<rect x="${cx - 30}" y="${cy - 14}" width="60" height="28" rx="2" fill="#e8ebf0" stroke="#333" stroke-width="1.4"/><path d="M${cx - 22} ${cy} H${cx + 22}" stroke="#555"/>`;
    }
    return '';
  }
  // patch: { portId: {label, cable, to, note} }, hide: [portId], extra: [ports]
  function panelSvg(key, o, cols) {
    const d = defOf(key, o); if (!d) return '';
    const patch = o.patch || {}, hide = new Set(o.phide || []), W = d.W, ex = (o.pextra || []).filter(p => !hide.has(p.id));
    const H = d.H + (ex.length ? 70 : 0);
    const dk = !!d.dark, F = dk ? 'font-family="Inter,Helvetica,Arial,sans-serif"' : '';
    let out = `<rect x="2" y="2" width="${W - 4}" height="${d.H - 4}" rx="${dk ? 6 : 10}" fill="${d.bg || (dk ? '#26282b' : '#e9ebee')}" stroke="${dk ? '#0e0f10' : '#6b7280'}" stroke-width="2"/>` + (d.deco ? d.deco(W) : '');
    const cell = (p, cx, cy) => {
      const pt = patch[p.id], on = pt && (pt.label || pt.cable || pt.to), tint = dk ? (p.d === 'out' ? '#5a4636' : p.d === 'in' ? '#34455f' : '#41434b') : (p.d === 'out' ? '#fde8d4' : p.d === 'in' ? '#dbe8fb' : '#e6e6ee'), wide = p.k === 'slot' ? 36 : p.k === 'iec' ? 26 : 22;
      const rc = (cols && cols[p.id]) || (dk ? '#4ade80' : '#1f9d4a'), ring = on ? `<circle cx="${cx}" cy="${cy}" r="${p.k === 'slot' || p.k === 'iec' ? 0 : 17}" fill="none" stroke="${rc}" stroke-width="3.2"/><circle cx="${cx + (wide > 24 ? 22 : 15)}" cy="${cy - 17}" r="4.5" fill="${rc}" stroke="#fff" stroke-width="1.2"/>` : '';
      return `<g class="pd-port ${on ? 'on' : ''}" data-port="${esc(p.id)}" style="cursor:pointer"><rect x="${cx - wide - 3}" y="${cy - 24}" width="${wide * 2 + 6}" height="64" rx="6" fill="${on ? (dk ? '#1f6b34' : '#d6f2dd') : tint}" opacity="${on ? 1 : d.flat ? 0 : .6}"/>${glyph(p.k, cx, cy, dk, p.l)}${ring}` +
        `<text x="${cx}" y="${cy + 25}" font-size="9" text-anchor="middle" fill="${dk ? '#e8eaed' : '#222'}" font-family="Inter,Helvetica,Arial,sans-serif">${esc(p.l.length > 10 ? p.l.slice(0, 9) + '…' : p.l)}</text>` +
        (on ? `<text x="${cx}" y="${cy + 35}" font-size="8.5" text-anchor="middle" font-weight="700" fill="${dk ? '#8be6a2' : '#15692d'}" font-family="Inter,Helvetica,Arial,sans-serif">${esc(((pt.label || pt.to || '') + '').slice(0, 11))}</text>` : '') + '</g>';
    };
    d.secs.forEach(s => {
      const ps = s.ports.filter(p => !hide.has(p.id)), cols = Math.min(s.cols, ps.length || 1);
      if (s.t && !d.noT) out += `<text x="${s.x - 14}" y="${s.y - 32}" font-size="10.5" font-weight="600" fill="#4b5563" font-family="Inter,Helvetica,Arial,sans-serif">${esc(s.t)}</text>`;
      ps.forEach((p, i) => { out += cell(p, s.x + (i % cols) * s.px, s.y + Math.floor(i / cols) * s.py); });
    });
    ex.forEach((p, i) => { out += (i === 0 ? `<text x="30" y="${d.H + 14}" font-size="10.5" font-weight="600" fill="#4b5563" font-family="Inter,Helvetica,Arial,sans-serif">Eigene Anschlüsse</text>` : '') + cell(p, 50 + i * 60, d.H + 40); });
    return `<svg class="pd-svg" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
  }
  const defOf = (key, o) => { const d = DESKS[key]; return d && d.dyn ? d.dyn(o || {}) : d; };
  const nameOf = (key, o) => { const d = defOf(key, o); return d ? d.name : ''; };
  const portsOf = (key, o) => defOf(key, o).all.filter(p => !(o.phide || []).includes(p.id)).concat(o.pextra || []);

  // ───── Symbole ─────
  // Pult-Symbol (Draufsicht, Bediener unten): Kanalzüge links mit Display, Drehgebern und Fader-Schlitzen, rechts Screen, Processing und Master
  const desk = (id, name, w, h, faders, kg, kw) => { const k0 = PLb.LIB.findIndex(l => l.id === id), old = k0 >= 0 ? PLb.LIB.splice(k0, 1)[0] : null; add(id, name, 'Ton', 'ton', w, h, id === 'sq5' && old ? old.draw : (W, H) => {
    let o = R(-W / 2, -H / 2, W, H, `fill="url(#gGrey)" ${OL} rx=".02"`);
    if (!faders) return o + R(-W * 0.44, -H * 0.3, W * 0.88, H * 0.5, 'fill="#fff" stroke="#444" stroke-width=".006"');
    const mw = W > 0.4 ? Math.min(0.22, W * 0.3) : 0, x0 = -W / 2 + 0.02, pitch = (W - mw - 0.03) / faders, tw = Math.max(0.004, pitch * 0.5);
    for (let i = 0; i < faders; i++) { const x = x0 + (i + 0.5) * pitch;
      o += R(x - pitch * 0.4, -H * 0.43, pitch * 0.8, H * 0.05, 'fill="#cbd5e1" stroke="#555" stroke-width=".003"') + C(x, -H * 0.26, Math.min(0.009, pitch * 0.28), 'fill="#fff" stroke="#555" stroke-width=".004"') + C(x, -H * 0.17, Math.min(0.008, pitch * 0.25), 'fill="#fff" stroke="#555" stroke-width=".004"') +
        R(x - tw / 2, H * 0.05, tw, H * 0.36, 'fill="#fff" stroke="#555" stroke-width=".003"') + R(x - tw * 0.8, H * 0.12 + (i * 7 % 5) * H * 0.04, tw * 1.6, H * 0.05, 'fill="#9aa0a8" stroke="#333" stroke-width=".003"'); }
    if (mw) { const mx = W / 2 - mw + 0.012; o += R(mx, -H * 0.43, mw - 0.03, H * 0.22, 'fill="#1b3a66" stroke="#0a1220" stroke-width=".005"');
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) o += C(mx + 0.02 + c * (mw - 0.07) / 3, -H * 0.1 + r * H * 0.1, 0.009, 'fill="#fff" stroke="#555" stroke-width=".004"');
      [0, 1].forEach(m => { o += R(mx + (mw - 0.03) * (0.3 + m * 0.4) - 0.004, H * 0.07, 0.008, H * 0.34, 'fill="#fff" stroke="#555" stroke-width=".003"') + R(mx + (mw - 0.03) * (0.3 + m * 0.4) - 0.012, H * 0.2, 0.024, H * 0.05, 'fill="#9aa0a8" stroke="#333" stroke-width=".003"'); }); }
    return o;
  }, { cls: 'fix', ic: ['mischpult', 'audio'], hz: 0.2, kg, desk: true, kw }); };
  desk('sq5', 'Allen & Heath SQ-5', 0.44, 0.515, 16, 11.9, ['sq-5', 'sq5', 'allen', 'heath', 'mischpult']);
  desk('si16', 'Soundcraft Si Compact 16', 0.63, 0.54, 16, 19, ['si compact 16', 'soundcraft', 'si16', 'mischpult']);
  desk('si24', 'Soundcraft Si Compact 24', 0.744, 0.54, 24, 22, ['si compact 24', 'soundcraft', 'si24', 'mischpult']);
  desk('x32', 'Behringer X32', 0.92, 0.62, 25, 19, ['x32', 'behringer', 'mischpult']);
  desk('x32rack', 'Behringer X32 Rack', 0.48, 0.15, 0, 7, ['x32 rack', 'behringer', 'mischpult']);
  desk('xen1202', 'Behringer Xenyx 1202', 0.26, 0.32, 8, 2, ['xenyx', '1202', 'behringer', 'mischpult']);

  // Einfaches Mikrofon (Handmikro/Kabelmikro ohne Stativ, Draufsicht)
  add('micHand', 'Mikrofon (einfach)', 'Ton', 'ton', 0.2, 0.05, (w, h) => R(-w / 2, -h * 0.3, w * 0.7, h * 0.6, `fill="url(#gBlack)" ${OL} rx=".015"`) + C(w * 0.34, 0, h * 0.5, 'fill="url(#gCone)" stroke="#444" stroke-width=".008"') + R(-w * 0.05, -h * 0.32, w * 0.05, h * 0.64, 'fill="#c0392b"'), { cls: 'fix', ic: ['mikrofon', 'audio'], hz: 0.05, kg: 0.3, kw: ['mikro', 'mikrofon', 'mic', 'sm58', 'sm57', 'handmikro', 'e835'] });
  // Lautsprecher aus der Beschallungsberechnung (gleiche Maße und Daten wie dort)
  if (window.AC && AC.SPK) AC.SPK.forEach(m => { const d3 = m.dim.split('×').map(parseFloat), w = Math.max(.2, d3[0] / 1000), h = Math.max(.2, d3[2] / 1000), col = m.t === 'sub' ? '#7c3aed' : m.t === 'mon' ? '#d97706' : '#1f2937';
    add('spk_' + m.id, m.name, 'Ton', 'ton', +w.toFixed(3), +h.toFixed(3), (W, H) => R(-W / 2, -H / 2, W, H, `fill="${col}" stroke="#fff" stroke-width=".012" rx=".02"`) + `<path d="M${-W / 2} ${-H / 2} L0 ${-H / 2 - Math.max(.12, W * .3)} L${W / 2} ${-H / 2}Z" fill="${col}" stroke="#fff" stroke-width=".01"/>` + (m.t === 'sub' ? C(0, 0, Math.min(W, H) * .36, 'fill="none" stroke="#fff" stroke-width=".015"') : C(0, H * .1, Math.min(W, H) * .24, 'fill="none" stroke="#fff" stroke-width=".012"')),
      { cls: 'fix', ic: ['lautsprecher', 'audio', m.t === 'sub' ? 'subwoofer' : m.t === 'mon' ? 'monitor' : 'top'], hz: (d3[1] || 500) / 1000, kg: m.w || 0, kw: [m.name.toLowerCase(), m.id, 'lautsprecher', 'pa', m.t === 'sub' ? 'subwoofer' : m.t === 'mon' ? 'monitor' : 'top'] }); });
  add('ab168', 'Allen & Heath AB168', 'Ton', 'ton', 0.411, 0.189, (w, h) => PLb.h.box(w, h, 'url(#gGrey)') + PLb.h.sockets(w * 0.85, h * 1.5) + PLb.h.sockets(w * 0.85, h * 0.2), { cls: 'fix', ic: ['mischpult', 'audio', 'audio-interface'], hz: 0.182, kg: 4.8, desk: true, kw: ['ab168', 'ab 168', 'audiorack', 'allen', 'heath', 'stagebox'] });
  desk('itwo', 'PreSonus AudioBox iTwo', 0.19, 0.14, 0, 0.62, ['audiobox', 'itwo', 'presonus', 'interface']);
  desk('saffire6', 'Focusrite Saffire 6 USB', 0.22, 0.15, 0, 1, ['saffire', 'focusrite', 'interface']);

  const orig = PLb.classify, RX = [[/\bab ?168\b|audiorack/, 'ab168'], [/audiobox|\bitwo\b/, 'itwo'], [/saffire/, 'saffire6'], [/si ?compact ?(16|1[0-9]\b)|\bsi ?16\b/, 'si16'], [/si ?compact ?(24|2[0-9]\b|32)|\bsi ?24\b/, 'si24'], [/sq-?5\b|\bsq ?5\b/, 'sq5'], [/xenyx.*1202|1202.*xenyx|\bq1202/, 'xen1202'], [/x32.*rack|rack.*x32/, 'x32rack'], [/\bx32\b/, 'x32']];
  PLb.classify = (name, cat) => { const t = String(name || '').toLowerCase(), h = RX.find(r => r[0].test(t)); return h ? { base: h[1], auto: true, matched: true } : orig(name, cat); };
  PLb.reindex();
  PLb.desk = { DESKS, byLib, panelSvg, portsOf, KL, defOf, nameOf };
})();
