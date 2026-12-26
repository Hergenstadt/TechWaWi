// Symbolbibliothek für Karten: Verkehrszeichen, Absperrmaterial, Fahrzeuge, Rettung, Umzug, Infrastruktur.
// Schematische Darstellungen in Anlehnung an StVO und RSA; sie ersetzen keine verkehrsrechtliche Anordnung.
// s: SVG-Inhalt im Raster vb (Standard 48 x 48), px: längste Kante in Kartenpixeln bei Größe 1,
// rot: lässt sich drehen, perp: wird beim Setzen entlang einer Strecke quer gestellt, c: Farbe für Listen und Legende.
(function () {
  const RED = '#d6231c', BLU = '#0a58c8', GRN = '#17894a', YEL = '#ffc40d', BLK = '#1a1a1a', WHT = '#ffffff', ORG = '#ff6b00', GRY = '#9aa0a8';
  const TX = (t, fs, fill, y = 25) => `<text x="24" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${fs}" fill="${fill}">${t}</text>`;
  const G = (inner, sc = 1, tx = 0, ty = 0) => `<g transform="translate(${24 + tx} ${24 + ty}) scale(${sc}) translate(-24 -24)">${inner}</g>`;
  const PED = (c, x = 0) => `<circle cx="${24 + x}" cy="11.5" r="3.6" fill="${c}"/><path d="M${24 + x} 17v11M${24 + x} 20l-6.5 6.5M${24 + x} 20l6.5 5.5M${24 + x} 28l-5.5 11M${24 + x} 28l5.5 11" stroke="${c}" stroke-width="3.2" stroke-linecap="round" fill="none"/>`;
  const ARROW = (c, w = 4.5) => `<path d="M9 24h28M27 14l11 10-11 10" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const RING = (inner, ring = RED, fill = WHT) => `<circle cx="24" cy="24" r="21.5" fill="${fill}" stroke="${ring}" stroke-width="5.5"/>${inner}`;
  const BLUE = (inner) => `<circle cx="24" cy="24" r="22" fill="${BLU}" stroke="${WHT}" stroke-width="2"/><circle cx="24" cy="24" r="22" fill="none" stroke="#0a3c8f" stroke-width="1"/>${inner}`;
  const TRI = (inner) => `<path d="M24 4.5 44.5 40.5H3.5Z" fill="${WHT}" stroke="${RED}" stroke-width="5" stroke-linejoin="round"/>${inner}`;
  const SQ = (bg, inner, st = WHT) => `<rect x="3" y="3" width="42" height="42" rx="6" fill="${bg}" stroke="${st}" stroke-width="2"/><rect x="3" y="3" width="42" height="42" rx="6" fill="none" stroke="#00000033"/>${inner}`;
  const DISC = (bg, inner, st = WHT) => `<circle cx="24" cy="24" r="22" fill="${bg}" stroke="${st}" stroke-width="2.2"/><circle cx="24" cy="24" r="22" fill="none" stroke="#00000033"/>${inner}`;
  const STRIPE = (id, a = RED, b = WHT) => `<defs><pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="14" fill="${a}"/><rect x="7" width="7" height="14" fill="${b}"/></pattern></defs>`;
  const CROSS = (c, s = 1) => G(`<path d="M24 11v26M11 24h26" stroke="${c}" stroke-width="8" stroke-linecap="butt"/>`, s);
  const WHEELS = (xs, y, r = 3.2) => xs.map(x => `<circle cx="${x}" cy="${y}" r="${r}" fill="#222"/>`).join('');

  const L = [];
  const S = (k, n, g, c, s, o = {}) => L.push(Object.assign({ k, n, g, c, s, vb: [48, 48], px: 38 }, o));

  // ── Verkehrszeichen ──
  const VZ = 'Verkehrszeichen';
  S('z250', 'Verbot für Fahrzeuge aller Art (Z 250)', VZ, RED, RING(''));
  S('noentry', 'Verbot der Einfahrt (Z 267)', VZ, RED, `<circle cx="24" cy="24" r="22" fill="${RED}" stroke="${WHT}" stroke-width="2"/><rect x="9" y="19.5" width="30" height="9" fill="${WHT}"/>`);
  S('z253', 'Verbot für Lkw über 3,5 t (Z 253)', VZ, RED, RING(`<path d="M12 19h15v11H12zM27 22h6l4 4.5V30H27z" fill="${BLK}"/>${WHEELS([17, 32], 31.5, 2.6)}`));
  S('nostop', 'Absolutes Halteverbot (Z 283)', VZ, BLU, `<circle cx="24" cy="24" r="21.5" fill="${BLU}" stroke="${RED}" stroke-width="5.5"/><path d="M13 13l22 22M35 13 13 35" stroke="${RED}" stroke-width="5.5"/>`);
  S('z286', 'Eingeschränktes Halteverbot (Z 286)', VZ, BLU, `<circle cx="24" cy="24" r="21.5" fill="${BLU}" stroke="${RED}" stroke-width="5.5"/><path d="M13 35 35 13" stroke="${RED}" stroke-width="5.5"/>`);
  S('z274', 'Höchstgeschwindigkeit 30 (Z 274)', VZ, RED, RING(TX('30', 21, BLK)));
  S('z2745', 'Höchstgeschwindigkeit 10', VZ, RED, RING(TX('10', 21, BLK)));
  S('oneway', 'Vorgeschriebene Fahrtrichtung (Z 209)', VZ, BLU, BLUE(`<path d="M10 24h27M27 14l11 10-11 10" fill="none" stroke="${WHT}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`), { rot: 1 });
  S('z220', 'Einbahnstraße (Z 220)', VZ, BLU, `<rect x="2" y="9" width="44" height="30" rx="4" fill="${BLU}" stroke="${WHT}" stroke-width="2"/>${G(ARROW(WHT, 5), .9)}`, { rot: 1 });
  S('z306', 'Vorfahrtstraße (Z 306)', VZ, YEL, `<path d="M24 2 46 24 24 46 2 24Z" fill="${WHT}" stroke="#222" stroke-width="2"/><path d="M24 7.5 40.5 24 24 40.5 7.5 24Z" fill="${YEL}"/>`);
  S('z205', 'Vorfahrt gewähren (Z 205)', VZ, RED, `<path d="M3.5 7.5h41L24 43.5Z" fill="${WHT}" stroke="${RED}" stroke-width="5" stroke-linejoin="round"/>`);
  S('z206', 'Halt, Vorfahrt gewähren (Z 206)', VZ, RED, `<path d="M15 3h18l12 12v18L33 45H15L3 33V15Z" fill="${RED}" stroke="${WHT}" stroke-width="2.2"/>${TX('STOP', 11.5, WHT)}`);
  S('z101', 'Gefahrstelle (Z 101)', VZ, RED, TRI(`<path d="M24 16v13" stroke="${BLK}" stroke-width="4.2" stroke-linecap="round"/><circle cx="24" cy="34" r="2.6" fill="${BLK}"/>`));
  S('z123', 'Arbeitsstelle (Z 123)', VZ, RED, TRI(G(`<circle cx="21" cy="18" r="3" fill="${BLK}"/><path d="M21 22v8M21 24l-5 5M21 24l5 2M21 30l-4 7M21 30l5 7M26 26l7-3" stroke="${BLK}" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M29 36l6-7 4 4Z" fill="${BLK}"/>`, .62, 1, 7)));
  S('z133', 'Fußgänger (Z 133)', VZ, RED, TRI(G(PED(BLK), .52, 0, 7)));
  S('z136', 'Kinder (Z 136)', VZ, RED, TRI(G(PED(BLK, -7) + G(PED(BLK, 7), .8, 0, 5), .46, 0, 9)));
  S('z239', 'Gehweg (Z 239)', VZ, BLU, SQ(BLU, G(PED(WHT), .8)));
  S('z2421', 'Fußgängerzone (Z 242.1)', VZ, BLU, SQ(BLU, G(PED(WHT, -6) + G(PED(WHT, 8), .78, 0, 6), .7)));
  S('z237', 'Radweg (Z 237)', VZ, BLU, BLUE(`<circle cx="15" cy="30" r="6.5" fill="none" stroke="${WHT}" stroke-width="2.6"/><circle cx="33" cy="30" r="6.5" fill="none" stroke="${WHT}" stroke-width="2.6"/><path d="M15 30l7-11h8l3 11M22 19l-2-3h-4M25 24h9" fill="none" stroke="${WHT}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`));
  S('z314', 'Parken (Z 314)', VZ, BLU, SQ(BLU, TX('P', 32, WHT, 26)));
  S('z224', 'Haltestelle (Z 224)', VZ, YEL, DISC(YEL, TX('H', 28, GRN, 26), '#222'));
  S('detour', 'Umleitungsweiser (Z 454)', VZ, YEL, `<rect x="2" y="11" width="44" height="26" rx="3" fill="${YEL}" stroke="${BLK}" stroke-width="2"/>${G(ARROW(BLK, 4.5), .78)}`, { rot: 1 });

  // ── Absperrung und Verkehrsleiteinrichtungen ──
  const AB = 'Absperrung';
  S('barrier', 'Absperrschranke (Bake)', AB, RED, `${STRIPE('pb1')}<rect x="2" y="7" width="92" height="15" fill="url(#pb1)" stroke="#333" stroke-width="2"/><path d="M14 22v9M82 22v9" stroke="#333" stroke-width="3.2"/><rect x="2" y="7" width="92" height="15" fill="none" stroke="#333" stroke-width="2"/>`, { vb: [96, 34], px: 54, rot: 1, perp: 1 });
  S('beacon', 'Leitbake', AB, RED, `${STRIPE('pb2')}<rect x="4" y="3" width="16" height="58" rx="2" fill="url(#pb2)" stroke="#333" stroke-width="2"/><circle cx="12" cy="9" r="3.2" fill="${YEL}" stroke="#333"/>`, { vb: [24, 64], px: 42, rot: 1, perp: 1 });
  S('cone', 'Leitkegel (Pylone)', AB, ORG, `<rect x="5" y="5" width="38" height="38" rx="4" fill="#2a2a2a"/><circle cx="24" cy="24" r="15" fill="${ORG}"/><circle cx="24" cy="24" r="9.5" fill="${WHT}"/><circle cx="24" cy="24" r="4.6" fill="${ORG}"/>`, { px: 22 });
  S('lamp', 'Warnleuchte', AB, YEL, `<circle cx="24" cy="24" r="21" fill="#fff4" /><circle cx="24" cy="24" r="12" fill="${YEL}" stroke="#333" stroke-width="2"/><path d="M24 2v6M24 40v6M2 24h6M40 24h6M8.5 8.5l4.2 4.2M35.3 35.3l4.2 4.2M39.5 8.5l-4.2 4.2M12.7 35.3 8.5 39.5" stroke="${ORG}" stroke-width="2.6" stroke-linecap="round"/>`, { px: 24 });
  S('fence', 'Absperrgitter (Mobilzaun)', AB, '#111111', `<rect x="2" y="5" width="92" height="14" rx="1.5" fill="#f1f3f5" stroke="#333" stroke-width="2"/>${Array.from({ length: 10 }, (_, i) => `<path d="M${12 + i * 8.4} 5v14" stroke="#444" stroke-width="1.6"/>`).join('')}<path d="M2 12h92" stroke="#444" stroke-width="1.6"/><path d="M10 19v7M86 19v7" stroke="#333" stroke-width="3"/>`, { vb: [96, 30], px: 54, rot: 1, perp: 1 });
  S('bauzaun', 'Bauzaun', AB, '#555555', `<rect x="2" y="3" width="92" height="22" fill="#e9ecef" stroke="#333" stroke-width="2"/><path d="M2 3l92 22M94 3 2 25" stroke="#8a8f98" stroke-width="1.4"/><path d="M2 14h92" stroke="#8a8f98" stroke-width="1.4"/><path d="M12 25v5M84 25v5" stroke="#333" stroke-width="3"/>`, { vb: [96, 32], px: 54, rot: 1, perp: 1 });
  S('wall', 'Betonschutzwand', AB, '#6b6f76', `<rect x="2" y="5" width="92" height="22" rx="4" fill="#b7bbc2" stroke="#5d6169" stroke-width="2"/><path d="M2 16h92M24 5v22M48 5v22M72 5v22" stroke="#8d9199" stroke-width="1.6"/>`, { vb: [96, 32], px: 60, rot: 1, perp: 1 });
  S('block', 'Betonblock (Sperrblock)', AB, '#6b6f76', `<rect x="3" y="3" width="42" height="42" rx="4" fill="#b7bbc2" stroke="#5d6169" stroke-width="2.4"/><path d="M3 3l42 42M45 3 3 45" stroke="#9097a0" stroke-width="1.6"/><rect x="12" y="12" width="24" height="24" fill="none" stroke="#8d9199" stroke-width="1.6"/>`, { px: 30, rot: 1 });
  S('water', 'Wassergefüllte Barriere', AB, RED, `<rect x="2" y="5" width="92" height="24" rx="8" fill="${RED}" stroke="#7c1410" stroke-width="2"/><rect x="2" y="13" width="92" height="8" fill="${WHT}"/><circle cx="14" cy="17" r="3" fill="#7c1410"/><circle cx="82" cy="17" r="3" fill="#7c1410"/>`, { vb: [96, 34], px: 58, rot: 1, perp: 1 });
  S('vsperre', 'Fahrzeugsperre (zertifiziert)', AB, '#3a3f47', `<path d="M15 3h18l12 12v18L33 45H15L3 33V15Z" fill="#4a505a" stroke="#1d2026" stroke-width="2.4"/><path d="M18 11h12l7 7v12l-7 7H18l-7-7V18Z" fill="${YEL}" stroke="#1d2026" stroke-width="1.6"/><path d="M18 11l19 19M30 11 11 30" stroke="#1d2026" stroke-width="3"/>`, { px: 34, rot: 1 });
  S('bollard', 'Poller', AB, '#555555', `<circle cx="24" cy="24" r="20" fill="#d9dce0" stroke="#4a4f57" stroke-width="3"/><circle cx="24" cy="24" r="10" fill="#6b7078" stroke="#33373d" stroke-width="2"/><circle cx="24" cy="24" r="3.5" fill="${YEL}"/>`, { px: 22 });
  S('pfosten', 'Umlegbarer Sperrpfosten', AB, '#555555', `<circle cx="24" cy="24" r="20" fill="${WHT}" stroke="${RED}" stroke-width="5"/><circle cx="24" cy="24" r="9" fill="#6b7078" stroke="#33373d" stroke-width="2"/>`, { px: 22 });
  S('stone', 'Findling', AB, '#7a7f87', `<path d="M8 30c-4-9 2-20 13-23 9-2 19 2 22 10 3 9-3 21-14 23C19 42 11 38 8 30Z" fill="#a9aeb6" stroke="#5d6169" stroke-width="2.4"/><path d="M16 18c4-4 10-5 15-2M14 28c3 4 9 6 14 4" fill="none" stroke="#7d828a" stroke-width="1.8" stroke-linecap="round"/>`, { px: 28 });
  S('straw', 'Strohballen', AB, '#c9a227', `<rect x="3" y="8" width="42" height="32" rx="4" fill="#e3c25a" stroke="#8d6f12" stroke-width="2.2"/><path d="M15 8v32M33 8v32" stroke="#8d6f12" stroke-width="2.2"/><path d="M7 16h6M7 24h6M7 32h6M36 16h6M36 24h6M36 32h6M19 14h10M19 22h10M19 30h10" stroke="#b08d1f" stroke-width="1.4" stroke-linecap="round"/>`, { px: 28, rot: 1, perp: 1 });
  S('ampel', 'Baustellenampel', AB, '#222222', `<rect x="12" y="2" width="24" height="44" rx="6" fill="#26292e" stroke="#000" stroke-width="2"/><circle cx="24" cy="12" r="5.5" fill="${RED}"/><circle cx="24" cy="24" r="5.5" fill="${YEL}"/><circle cx="24" cy="36" r="5.5" fill="#2ec866"/>`, { px: 34 });
  S('tape', 'Absperrband (Pfosten)', AB, RED, `<path d="M3 30 45 18" stroke="${RED}" stroke-width="5"/><path d="M3 30 45 18" stroke="${WHT}" stroke-width="5" stroke-dasharray="5 5"/><circle cx="6" cy="31" r="4.2" fill="#333"/><circle cx="42" cy="19" r="4.2" fill="#333"/>`, { px: 30, rot: 1 });

  // ── Fahrzeuge ──
  const FZ = 'Fahrzeuge';
  S('truck', 'Sperrfahrzeug (Lkw)', FZ, '#7a3fc4', `<rect x="2" y="6" width="62" height="28" rx="3" fill="#e8eaef" stroke="#444" stroke-width="2.2"/><path d="M10 6v28M20 6v28M30 6v28M40 6v28M50 6v28" stroke="#c4c8cf" stroke-width="1.2"/><path d="M66 9h18a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H66Z" fill="#444" stroke="#222" stroke-width="2"/><path d="M80 12h5a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-5Z" fill="#9fc6e8"/><rect x="2" y="6" width="9" height="28" rx="2" fill="${ORG}" opacity=".85"/>`, { vb: [96, 40], px: 70, rot: 1, perp: 1 });
  S('pkw', 'Sperrfahrzeug (Pkw)', FZ, '#7a3fc4', `<rect x="2" y="3" width="60" height="26" rx="10" fill="#d9dde3" stroke="#444" stroke-width="2.2"/><path d="M18 7h20a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5Z" fill="#8fb4d6" stroke="#444" stroke-width="1.6"/><path d="M45 9v14M12 9v14" stroke="#444" stroke-width="1.4"/>`, { vb: [64, 32], px: 46, rot: 1, perp: 1 });
  S('rtw', 'Rettungswagen', FZ, '#d33a2c', `<rect x="2" y="4" width="64" height="26" rx="5" fill="${WHT}" stroke="#444" stroke-width="2.2"/><path d="M2 19h64" stroke="${RED}" stroke-width="5"/><path d="M70 7h6a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7h-6Z" fill="${WHT}" stroke="#444" stroke-width="2.2"/><path d="M76 11h2a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-2Z" fill="#8fb4d6"/><path d="M34 8v8M30 12h8" stroke="${RED}" stroke-width="3"/>`, { vb: [88, 36], px: 62, rot: 1 });
  S('fwfz', 'Feuerwehrfahrzeug', FZ, RED, `<rect x="2" y="4" width="64" height="26" rx="5" fill="${RED}" stroke="#444" stroke-width="2.2"/><path d="M2 18h64" stroke="${WHT}" stroke-width="2.4"/><path d="M70 7h6a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7h-6Z" fill="${RED}" stroke="#444" stroke-width="2.2"/><path d="M76 11h2a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-2Z" fill="#8fb4d6"/><path d="M14 8h40" stroke="#ccc" stroke-width="3" stroke-linecap="round"/>`, { vb: [88, 36], px: 62, rot: 1 });
  S('polfz', 'Polizeifahrzeug', FZ, BLU, `<rect x="2" y="3" width="60" height="26" rx="10" fill="${WHT}" stroke="#444" stroke-width="2.2"/><path d="M2 14h60M2 18h60" stroke="${BLU}" stroke-width="3"/><path d="M18 7h20a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5Z" fill="#8fb4d6" stroke="#444" stroke-width="1.6" opacity=".9"/><circle cx="30" cy="16" r="3" fill="${BLU}"/>`, { vb: [64, 32], px: 46, rot: 1 });

  // ── Rettung und Sicherheit ──
  const RS = 'Rettung und Sicherheit';
  S('medic', 'Erste Hilfe / Sanitätsstation', RS, GRN, SQ(GRN, CROSS(WHT, .72)));
  S('sani', 'Sanitätsdienst', RS, RED, SQ(WHT, CROSS(RED, .72), RED));
  S('aed', 'Defibrillator (AED)', RS, GRN, SQ(GRN, `<path d="M24 38C10 28 9 18 14.5 14.5 19 12 22.5 14 24 17c1.500-3 5-5 9.500-2.500C39 18 38 28 24 38Z" fill="${WHT}"/><path d="M26 15l-5 9h6l-5 9" fill="none" stroke="${GRN}" stroke-width="2.6" stroke-linejoin="round"/>`));
  S('exit', 'Notausgang', RS, GRN, SQ(GRN, `<circle cx="29" cy="12" r="3.2" fill="${WHT}"/><path d="M28 17l-6 8 6 4 1 9M22 25l-6-2-3 5M28 29l-8 2M30 19l6 6" fill="none" stroke="${WHT}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`));
  S('rescue', 'Rettungspunkt', RS, GRN, SQ(GRN, TX('RP', 18, WHT)));
  S('assembly', 'Sammelplatz', RS, GRN, SQ(GRN, `<path d="M24 6v11M24 42V31M6 24h11M42 24H31" stroke="${WHT}" stroke-width="3.2" stroke-linecap="round"/><path d="M20 11l4 6 4-6M20 37l4-6 4 6M11 20l6 4-6 4M37 20l-6 4 6 4" fill="none" stroke="${WHT}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`));
  S('fire', 'Feuerwehr', RS, RED, SQ(RED, TX('FW', 18, WHT)));
  S('extinguisher', 'Feuerlöscher', RS, RED, SQ(RED, `<rect x="18" y="19" width="14" height="21" rx="3.5" fill="${WHT}"/><path d="M22 19v-5h8l4-3M22 14h-3" fill="none" stroke="${WHT}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`));
  S('hydrant', 'Hydrant', RS, RED, DISC(RED, TX('H', 27, WHT, 26)));
  S('police', 'Polizei', RS, BLU, SQ(BLU, TX('POL', 14, WHT)));
  S('elw', 'Einsatzleitung', RS, BLU, SQ(BLU, TX('EL', 20, WHT)));
  S('marshal', 'Verkehrsposten', RS, '#e6a800', DISC('#ffd60a', G(PED(BLK), .78, 0, 1), '#222'));
  S('steward', 'Ordner', RS, '#7a3fc4', DISC('#ffd60a', `<circle cx="24" cy="15" r="5" fill="${BLK}"/><path d="M12 38c0-9 5-13 12-13s12 4 12 13Z" fill="${BLK}"/><path d="M19 25l5 13 5-13" fill="none" stroke="#ffd60a" stroke-width="2.4"/>`, '#222'));
  S('security', 'Sicherheitsdienst', RS, '#333333', DISC('#2b2f36', `<circle cx="24" cy="15" r="5" fill="${WHT}"/><path d="M12 38c0-9 5-13 12-13s12 4 12 13Z" fill="${WHT}"/>`, '#fff'));

  // ── Umzug ──
  const UZ = 'Umzug';
  S('lead', 'Zugspitze', UZ, GRN, DISC(GRN, ARROW(WHT, 5.5)), { rot: 1 });
  S('float', 'Festwagen', UZ, '#e8590c', `<rect x="2" y="5" width="60" height="32" rx="3" fill="#ffe3cc" stroke="#e8590c" stroke-width="2.4"/><path d="M14 5v32M26 5v32M38 5v32M50 5v32" stroke="#f8b27c" stroke-width="1.4"/><path d="M66 10h14a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H66Z" fill="#e8590c" stroke="#8a3205" stroke-width="2"/><path d="M8 11l8 6-8 6" fill="none" stroke="#e8590c" stroke-width="2.6"/>`, { vb: [88, 42], px: 66, rot: 1 });
  S('group', 'Fußgruppe', UZ, BLU, DISC('#e7f0fc', G(PED(BLU, -8) + PED(BLU, 8) + G(PED(BLU, 0), .85, 0, 4), .62, 0, 3), BLU));
  S('band', 'Musikkapelle', UZ, '#7a3fc4', DISC('#f2e9fb', `<path d="M19 33a4.5 4.5 0 1 1-.01 0M19 33V12l15-3v21" fill="none" stroke="#7a3fc4" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31" cy="31" r="4.5" fill="none" stroke="#7a3fc4" stroke-width="3"/>`, '#7a3fc4'));
  S('assemblyz', 'Aufstellung', UZ, BLU, SQ(BLU, TX('A', 30, WHT, 26)));
  S('dissolve', 'Auflösung', UZ, '#555555', SQ('#555555', TX('AL', 20, WHT)));
  S('end', 'Zugende', UZ, '#c0392b', DISC(RED, `<path d="M14 40V9M14 10h22l-5 7 5 7H14" fill="${WHT}" stroke="${WHT}" stroke-width="3" stroke-linejoin="round"/>`));
  S('tribune', 'Tribüne', UZ, '#7a3fc4', `<rect x="3" y="3" width="42" height="42" rx="6" fill="#efe7f9" stroke="#7a3fc4" stroke-width="2.4"/><path d="M8 38h32M8 31h26M8 24h20M8 17h14" stroke="#7a3fc4" stroke-width="3.2" stroke-linecap="round"/>`);

  // ── Infrastruktur ──
  const IN = 'Infrastruktur';
  S('wc', 'Toilette', IN, BLU, SQ(BLU, TX('WC', 20, WHT)));
  S('info', 'Zentrale / Info', IN, BLU, SQ(BLU, TX('i', 36, WHT, 26)));
  S('power', 'Stromanschluss', IN, '#d9a800', SQ(YEL, `<path d="M27 8 14 27h9l-3 13 14-20h-9Z" fill="${BLK}"/>`, '#222'));
  S('water2', 'Wasseranschluss', IN, BLU, SQ(BLU, `<path d="M24 8C16 19 12 24 12 30a12 12 0 0 0 24 0c0-6-4-11-12-22Z" fill="${WHT}"/>`));
  S('stage', 'Bühne', IN, '#7a3fc4', `<rect x="3" y="8" width="42" height="32" rx="4" fill="#2b2f36" stroke="#111" stroke-width="2"/><path d="M3 8c8 0 10 12 4 32M45 8c-8 0-10 12-4 32" fill="#c0392b" stroke="#7c1410" stroke-width="1.6"/><path d="M12 36h24" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`);
  S('stand', 'Verkaufsstand', IN, '#e8590c', `<rect x="4" y="18" width="40" height="24" rx="2" fill="#fff2e6" stroke="#8a3205" stroke-width="2"/><path d="M2 8h44l-3 12H5Z" fill="${WHT}" stroke="#8a3205" stroke-width="2"/><path d="M10 8l-1.800 12M18 8l-1 12M26 8v12M34 8l1 12M42 8l1.800 12" stroke="${RED}" stroke-width="4"/><rect x="12" y="26" width="24" height="7" fill="#8a3205" opacity=".25"/>`);
  S('tent', 'Zelt', IN, '#555555', `<path d="M4 38 24 8l20 30Z" fill="#f1f3f5" stroke="#444" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 8v30M24 38l-8-12M24 38l8-12" stroke="#8a8f98" stroke-width="1.8"/>`);
  S('bin', 'Müllcontainer', IN, '#555555', SQ('#4b5563', `<path d="M14 15h20l-2 23H16ZM11 15h26M20 11h8v4h-8Z" fill="none" stroke="${WHT}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`));
  S('enter', 'Eingang', IN, GRN, SQ(GRN, `<path d="M6 24h19M18 15l9 9-9 9M30 8h10v32H30" fill="none" stroke="${WHT}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`));
  S('leave', 'Ausgang', IN, GRN, SQ(GRN, `<path d="M26 24h18M37 15l9 9-9 9M18 8H8v32h10" fill="none" stroke="${WHT}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(-4 0)"/>`));
  S('cash', 'Kasse / Ticket', IN, '#555555', SQ('#fff7d6', `<rect x="9" y="15" width="30" height="18" rx="3" fill="none" stroke="#333" stroke-width="3"/><circle cx="24" cy="24" r="4.5" fill="none" stroke="#333" stroke-width="2.6"/>`, '#333'));

  const MAP_SYMBOLS = L;
  if (typeof module !== 'undefined') module.exports = MAP_SYMBOLS;
  if (typeof window !== 'undefined') window.MAP_SYMBOLS = MAP_SYMBOLS;
})();
