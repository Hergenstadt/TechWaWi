// Schnelles Sortieren: localeCompare mit Sprache/Optionen baut sonst bei JEDEM Vergleich einen neuen Collator
// (3000 Artikel sortieren: ~130 ms statt ~4 ms). Gleiches Ergebnis, nur mit wiederverwendetem Intl.Collator.
(function () {
  const orig = String.prototype.localeCompare, cache = new Map();
  if (orig.__wawiFast || typeof Intl === 'undefined') return;
  const fast = function (that, loc, opt) {
    if (loc === undefined && opt === undefined) return orig.call(this, that);
    let k = Array.isArray(loc) ? loc.join(',') : String(loc || '');
    if (opt) for (const n in opt) k += '|' + n + '=' + opt[n];
    let c = cache.get(k); if (!c) { try { c = new Intl.Collator(loc, opt); } catch (e) { return orig.call(this, that, loc, opt); } cache.set(k, c); }
    return c.compare(String(this), String(that));
  };
  fast.__wawiFast = true;
  Object.defineProperty(String.prototype, 'localeCompare', { value: fast, writable: true, configurable: true });
})();
// Menü-Skalierung: bis ca. 2000 px Breite (alle üblichen Mac-Displays) unverändert, nur auf sehr großen Displays bis 125 %
(function () { let last = 1; const f = () => { const u = innerWidth >= 2200 ? Math.min(1.25, innerWidth / 2000) : 1; if (u === last) return; last = u; document.documentElement.style.setProperty('--ui', u.toFixed(3)); }; f(); addEventListener('resize', f); })();
// ═══════════════════════════════════════════════════════════════════════════════
// TechWaWi – gemeinsame Hilfsfunktionen für alle Seiten
// ═══════════════════════════════════════════════════════════════════════════════

const APP_NAME = 'TechWaWi';

// ─── ICONS ────────────────────────────────────────────────────────────────────
// Schlichte Linien-Icons (24×24, Strichstärke 1.8) statt Emojis in der Bedienung.
// Emojis bleiben dort, wo Nutzer sie selbst wählen (Kategorien, Cases, Avatare).

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  case: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  project: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 12h8"/>',
  qr: '<rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><path d="M14.5 14.5h2v2h-2zM18.5 18.5h2v2h-2zM14.5 18.5h2M18.5 14.5h2"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4h6v3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5"/><path d="M5 4h14"/>',
  edit: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14 7 3 3"/>',
  inventory: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 14l2 2 4-4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alert: '<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4M12 17.5v.01"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  arrowOut: '<path d="M7 17 17 7M9 7h8v8"/>',
  arrowIn: '<path d="M17 7 7 17M15 17H7V9"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21Z"/><circle cx="12" cy="10" r="2.3"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3 9"/><path d="M3 4v5h5M4 13a8 8 0 0 0 14.5 4.5L21 15"/><path d="M21 20v-5h-5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.7-8.7M16 6l3 3M18.5 3.5l2 2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  database: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  euro: '<path d="M17.5 6.5A7 7 0 1 0 17.5 17.5"/><path d="M4 10h9M4 14h9"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7.5" y="11" width="3" height="6" rx="1"/><rect x="12.5" y="7" width="3" height="10" rx="1"/><rect x="17.5" y="13" width="2.5" height="4" rx="1"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  speaker: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7.5" r="1"/>',
  sliders: '<path d="M5 3v18M12 3v18M19 3v18"/><rect x="3" y="8" width="4" height="3" rx="1"/><rect x="10" y="14" width="4" height="3" rx="1"/><rect x="17" y="6" width="4" height="3" rx="1"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0V8Z"/><path d="M12 17v4"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3M7 10v4M11 10v4"/>',
  tripod: '<rect x="9" y="3" width="6" height="4" rx="1"/><path d="M12 7v5M12 12 6 21M12 12l6 9M12 12v9"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.6 1.7-1.6H16a5 5 0 0 0 5-5c0-4-4-7.3-9-7.3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  wifi: '<path d="M2.5 9a15 15 0 0 1 19 0M5.5 12.5a10 10 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5v.01"/>',
  drone: '<circle cx="5" cy="5" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><rect x="9" y="9" width="6" height="6" rx="1.5"/><path d="m7 7 2 2M17 7l-2 2M7 17l2-2M17 17l-2-2"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
// --- Erweiterte Kategorie-Symbole (Lucide, ISC-Lizenz, plus eigene) ---
  cable: '<path d="M17 21v-2a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1"/><path d="M19 15V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V9"/><path d="M21 21v-2h-4"/><path d="M3 5h4V3"/><path d="M7 5a1 1 0 0 1 1 1v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1V3"/>',
  hdmi: '<path d="M22 9a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h1l2 2h12l2-2h1a1 1 0 0 0 1-1Z"/><path d="M7.5 12h9"/>',
  displayport: '<path d="M3 7h18v7l-3 3H3Z"/><path d="M7 10.5v2M10.5 10.5v2M14 10.5v2"/>',
  xlr: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/><circle cx="12" cy="15" r="1"/>',
  usb: '<circle cx="10" cy="7" r="1"/><circle cx="4" cy="20" r="1"/><path d="M4.7 19.3 19 5"/><path d="m21 3-3 1 2 2Z"/><path d="M9.26 7.68 5 12l2 5"/><path d="m10 14 5 2 3.5-3.5"/><path d="m18 12 1-1 1 1-1 1Z"/>',
  ethernet: '<path d="m15 20 3-3h2a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2l3 3z"/><path d="M6 8v1"/><path d="M10 8v1"/><path d="M14 8v1"/><path d="M18 8v1"/>',
  bnc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
  klinke: '<rect x="2" y="9" width="5" height="6" rx="1"/><path d="M7 10.5h9l3 1.5-3 1.5H7M10 10.5v3M13 10.5v3"/>',
  schuko: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M12 3v3M12 18v3"/>',
  adapter: '<rect x="2" y="9" width="6" height="6" rx="1"/><rect x="16" y="9" width="6" height="6" rx="1"/><path d="M8 12h8"/>',
  kabeltrommel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
  steckdose: '<rect x="2" y="8" width="20" height="8" rx="2"/><circle cx="7" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="17" cy="12" r="1.3"/>',
  stagebox: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="6.5" cy="10" r="1.3"/><circle cx="11" cy="10" r="1.3"/><circle cx="15.5" cy="10" r="1.3"/><circle cx="6.5" cy="14.5" r="1.3"/><circle cx="11" cy="14.5" r="1.3"/><circle cx="15.5" cy="14.5" r="1.3"/>',
  kaltgeraet: '<path d="M4 4h16v10l-4 6H8l-4-6Z"/><circle cx="8.5" cy="9" r="1"/><circle cx="15.5" cy="9" r="1"/><circle cx="12" cy="14" r="1"/>',
  vga: '<path d="M3 6h18l-2 12H5Z"/><path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8.5 12.5h.01M11.5 12.5h.01M14.5 12.5h.01M7 15h.01M10 15h.01M13 15h.01M16 15h.01"/>',
  dvi: '<path d="M3 7h18v8l-2 2H5l-2-2Z"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M6 13h.01M9 13h.01M12 13h.01M15 13h.01M18 9v5"/>',
  cinch: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r=".6"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  usbc: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M8 12h8"/>',
  microusb: '<path d="M4 8h16v5l-2.5 3h-11L4 13Z"/><path d="M8 11.5h8"/>',
  usbb: '<path d="M5 7l2-3h10l2 3v13H5Z"/><rect x="9" y="11" width="6" height="4" rx=".5"/>',
  usbb3: '<path d="M5 9l2-3h10l2 3v11H5Z"/><rect x="9" y="12" width="6" height="4" rx=".5"/><path d="M8 3h8v3H8Z"/>',
  pcie: '<path d="M2 7h20v9H2Z"/><path d="M5 10h5M12 10h7"/><path d="M5 16v4M8 16v4M11 16v4M14 16v4M17 16v4"/>',
  sata: '<path d="M3 5h18v6h-8v8H3Z"/><path d="M6 9v6M9 9v6M16 8v0"/>',
  eurostecker: '<path d="M5 10h14l-1 8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z"/><path d="M9 3v7M15 3v7"/>',
  powercon: '<circle cx="12" cy="12" r="8.5"/><rect x="8" y="8" width="8" height="8" rx="1.5"/><path d="M10 12h4M12 3.5V6"/>',
  c19: '<path d="M3 5h18v9l-3 5H6l-3-5Z"/><path d="M7.5 8.5v4M12 8.5v4M16.5 8.5v4"/>',
  c6: '<circle cx="8" cy="9" r="3.5"/><circle cx="16" cy="9" r="3.5"/><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M9.5 15v1.5M14.5 15v1.5"/>',
  barrel: '<rect x="2" y="8.5" width="12" height="7" rx="1"/><path d="M14 11h8v2h-8"/><circle cx="8" cy="12" r="1.2"/>',
  magsafe: '<rect x="2" y="9" width="20" height="6" rx="3"/><path d="M7 12h.01M10.5 12h.01M14 12h.01M17.5 12h.01"/>',
  coax: '<path d="M12 2.5l8 4.5v10l-8 4.5-8-4.5V7Z"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r=".6"/>',
  scat: '<rect x="2" y="8" width="7" height="8" rx="1"/><path d="M4.5 11v2M6.5 11v2M9 12h3c2 0 2-4 4-4s2 8 4 8h2"/>',
  spdif: '<rect x="3" y="7" width="11" height="10" rx="1"/><circle cx="8.5" cy="12" r="2"/><path d="M14 12h2.5M20 8.5l-3 1.8M20 15.5l-3-1.8"/>',
  navcables: '<path d="M9 2v5"/><path d="M15 2v5"/><path d="M6 7h12v4a6 6 0 0 1-12 0Z"/><path d="M12 17v2a2 2 0 0 0 2 2h5"/>',
  par: '<path d="M7 3h10l2 9H5Z"/><path d="M8 16l-2 5M12 16v5M16 16l2 5"/>',
  movinghead: '<rect x="4.5" y="18.5" width="15" height="3.5" rx="1.2"/><path d="M12 16.5v2"/><path d="M5.5 8.5V15a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5"/><circle cx="12" cy="9" r="4.6"/><circle cx="12" cy="9" r="2"/><path d="M5.5 9h1.9M16.6 9h1.9"/>',
  it: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="m7 9 3 3-3 3M13 15h4M9 21h6"/>',
  traverse: '<path d="M2 11h15v8H2z"/><path d="M2 11l5-5h15v8l-5 5"/><path d="M17 11l5-5"/><path d="M2 19l7.5-8L17 19"/>',
  dmx: '<circle cx="12" cy="12" r="9"/><circle cx="7" cy="12" r=".9"/><circle cx="8.5" cy="8.5" r=".9"/><circle cx="12" cy="7" r=".9"/><circle cx="15.5" cy="8.5" r=".9"/><circle cx="17" cy="12" r=".9"/><path d="M10 17h4"/>',
  ledbar: '<rect x="2" y="9" width="20" height="6" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01M5 15v3M19 15v3M8 4.5v2M12 3.5v3M16 4.5v2"/>',
  stromverteilung: '<rect x="2" y="9" width="20" height="12" rx="2"/><circle cx="7" cy="15" r="1.6"/><circle cx="12" cy="15" r="1.6"/><circle cx="17" cy="15" r="1.6"/><path d="M13 2 9.5 6.5h3L11.5 9"/>',
  netzteil: '<rect x="4" y="7" width="12" height="11" rx="2"/><path d="M8 7V4M12 7V4M16 12.5h2.5a2 2 0 0 1 2 2V21"/><path d="m10.5 10.5-1.3 3h1.8l-1 2.5"/>',
  pc: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><circle cx="12" cy="8" r="1.8"/><path d="M9 13h6M9 16h6"/>',
  peripherie: '<rect x="2" y="12" width="13" height="8" rx="1.5"/><path d="M5 15h.01M8 15h.01M11 15h.01M5.5 17.5h6"/><rect x="17" y="6" width="5" height="9" rx="2.5"/><path d="M19.5 6v3"/>',
  netzwerk: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  ledpanel: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r=".7"/><circle cx="12" cy="10" r=".7"/><circle cx="16" cy="10" r=".7"/><circle cx="8" cy="14" r=".7"/><circle cx="12" cy="14" r=".7"/><circle cx="16" cy="14" r=".7"/>',
  fresnel: '<path d="M3 8h5v8H3z"/><path d="M8 9l8-4v14l-8-4"/><path d="M19 9l2-1M19 12h2M19 15l2 1"/>',
  lichtstativ: '<rect x="7" y="3" width="10" height="6" rx="1.5"/><path d="M12 9v12M8 21h8M12 15l-4 6M12 15l4 6"/>',
  laser: '<circle cx="5" cy="12" r="2"/><path d="M8 12h14M8 12l13-6M8 12l13 6"/>',
  truss: '<path d="M3 6h18M3 18h18M3 6l4.5 12L12 6l4.5 12L21 6"/>',
  spiegelkugel: '<circle cx="12" cy="13" r="7"/><path d="M12 3v3M5 13h14M7.5 8.5c3 1.5 6 1.5 9 0M7.5 17.5c3-1.5 6-1.5 9 0M12 6v14"/>',
  dimmer: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="4"/><path d="M12 8v2"/>',
  strobe: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  nebel: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7"/><path d="M17 21H9"/>',
  lampe: '<path d="M8 2h8l4 10H4L8 2Z"/><path d="M12 12v6"/><path d="M8 22v-2c0-1.1.9-2 2-2h4a2 2 0 0 1 2 2v2H8Z"/>',
  taschenlampe: '<path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><line x1="6" x2="18" y1="6" y2="6"/><line x1="12" x2="12" y1="12" y2="12"/>',
  sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  subwoofer: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="14" r="4.5"/><circle cx="12" cy="14" r="1.5"/><circle cx="12" cy="6.5" r=".8"/>',
  topteil: '<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="8" r="2.3"/><circle cx="12" cy="16" r="3.3"/>',
  lineArray: '<rect x="6" y="2" width="12" height="4" rx="1"/><rect x="6.5" y="7" width="11" height="4" rx="1"/><rect x="7" y="12" width="10" height="4" rx="1"/><rect x="7.5" y="17" width="9" height="4" rx="1"/>',
  wedge: '<path d="M3 19l3-10h12l3 10z"/><circle cx="12" cy="15" r="2.3"/>',
  amp: '<rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="7" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><path d="M16 12h3"/>',
  mixer: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
  gesangmikro: '<path d="m11 7.601-5.994 8.19a1 1 0 0 0 .1 1.298l.817.818a1 1 0 0 0 1.314.087L15.09 12"/><path d="M16.5 21.174C15.5 20.5 14.372 20 13 20c-2.058 0-3.928 2.356-6 2-2.072-.356-2.775-3.369-1.5-4.5"/><circle cx="16" cy="7" r="5"/>',
  funkmikro: '<rect x="9" y="2" width="6" height="9" rx="3"/><path d="M12 11v11M5 6a9 9 0 0 0 0 4M19 6a9 9 0 0 1 0 4"/>',
  mikrostativ: '<rect x="9" y="2" width="6" height="8" rx="3"/><path d="M12 10v12M7 22h10M12 14l-6 8M12 14l6 8"/>',
  headset: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
  dj: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3a9 9 0 0 1 9 9"/>',
  funk: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  antenne: '<path d="M2 12 7 2"/><path d="m7 12 5-10"/><path d="m12 12 5-10"/><path d="m17 12 5-10"/><path d="M4.5 7h15"/><path d="M12 16v6"/>',
  musik: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  gitarre: '<path d="m11.9 12.1 4.514-4.514"/><path d="M20.1 2.3a1 1 0 0 0-1.4 0l-1.114 1.114A2 2 0 0 0 17 4.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 17.828 7h1.344a2 2 0 0 0 1.414-.586L21.7 5.3a1 1 0 0 0 0-1.4z"/><path d="m6 16 2 2"/><path d="M8.2 9.9C8.7 8.8 9.8 8 11 8c2.8 0 5 2.2 5 5 0 1.2-.8 2.3-1.9 2.8l-.9.4A2 2 0 0 0 12 18a4 4 0 0 1-4 4c-3.3 0-6-2.7-6-6a4 4 0 0 1 4-4 2 2 0 0 0 1.8-1.2z"/><circle cx="11.5" cy="12.5" r=".5" fill="currentColor"/>',
  klavier: '<path d="M18.5 8c-1.4 0-2.6-.8-3.2-2A6.87 6.87 0 0 0 2 9v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-8.5C22 9.6 20.4 8 18.5 8"/><path d="M2 14h20"/><path d="M6 14v4"/><path d="M10 14v4"/><path d="M14 14v4"/><path d="M18 14v4"/>',
  wellenform: '<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>',
  rack: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M4 8h16M4 14h16M7 5h.01M7 11h.01M7 17.5h.01M11 11h6"/>',
  objektiv: '<path d="M2 8.5h3v7H2z"/><path d="M5 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5z"/><path d="M9 6v12M12 6v12"/><path d="M17 9h4.5v6H17z"/>',
  actioncam: '<rect x="3" y="4" width="18" height="15" rx="3"/><circle cx="10.5" cy="11" r="4"/><circle cx="10.5" cy="11" r="1.3"/><rect x="16.5" y="7" width="2.5" height="2.5" rx=".6"/><path d="M8 19v3M16 19v3"/>',
  frontlinse: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2"/>',
  gimbal: '<path d="M9 21h6v-7H9z"/><path d="M12 14V8M7 8h10M7 8v4M17 8v4"/><circle cx="12" cy="5" r="2"/>',
  bildmischer: '<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="3" height="3"/><rect x="10.5" y="8" width="3" height="3"/><rect x="16" y="8" width="3" height="3"/><path d="M5 15h14"/>',
  ledwand: '<rect x="2" y="4" width="20" height="14" rx="1"/><path d="M8.7 4v14M15.3 4v14M2 11h20M8 21h8"/>',
  projector: '<path d="M5 7 3 5"/><path d="M9 6V3"/><path d="m13 7 2-2"/><circle cx="9" cy="13" r="3"/><path d="M11.83 12H20a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h2.17"/><path d="M16 16h2"/>',
  presentation: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
  tv: '<rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/>',
  webcam: '<circle cx="12" cy="10" r="8"/><circle cx="12" cy="10" r="3"/><path d="M7 22h10"/><path d="M12 22v-4"/>',
  cctv: '<path d="M16.75 12h3.632a1 1 0 0 1 .894 1.447l-2.034 4.069a1 1 0 0 1-1.708.134l-2.124-2.97"/><path d="M17.106 9.053a1 1 0 0 1 .447 1.341l-3.106 6.211a1 1 0 0 1-1.342.447L3.61 12.3a2.92 2.92 0 0 1-1.3-3.91L3.69 5.6a2.92 2.92 0 0 1 3.92-1.3z"/><path d="M2 19h3.76a2 2 0 0 0 1.8-1.1L9 15"/><path d="M2 21v-4"/><path d="M7 9h.01"/>',
  clapper: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  blende: '<circle cx="12" cy="12" r="10"/><path d="m14.31 8 5.74 9.94"/><path d="M9.69 8h11.48"/><path d="m7.38 12 5.74-9.94"/><path d="M9.69 16 3.95 6.06"/><path d="M14.31 16H2.83"/><path d="m16.62 12-5.74 9.94"/>',
  fokus: '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>',
  desktop: '<rect width="14" height="8" x="5" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 18h2"/><path d="M12 18h6"/>',
  tablet: '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/>',
  keyboard: '<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
  mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  server: '<rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
  harddrive: '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  stick: '<path d="M6 19v-3"/><path d="M10 19v-3"/><path d="M14 19v-3"/><path d="M18 19v-3"/><path d="M8 11V9"/><path d="M16 11V9"/><path d="M12 11V9"/><path d="M2 15h20"/><path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1.1a2 2 0 0 0 0 3.837V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5.1a2 2 0 0 0 0-3.837Z"/>',
  sdkarte: '<path d="M7 2h8l4 4v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path d="M9 6v3M12 6v3M15 6v3"/>',
  cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  router: '<rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6.01 18H6"/><path d="M10.01 18H10"/><path d="M15 10v4"/><path d="M17.84 7.17a4 4 0 0 0-5.66 0"/><path d="M20.66 4.34a8 8 0 0 0-11.31 0"/>',
  bluetooth: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>',
  gamepad: '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
  laden: '<path d="M15 7h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2"/><path d="M6 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h1"/><path d="m11 7-3 5h4l-3 5"/><line x1="22" x2="22" y1="11" y2="13"/>',
  power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  stecker2: '<path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="m2 22 3-3"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m18 3-4 4h6l-4 4"/>',
  fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
  thermo: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  scanner: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 7v10"/><path d="M12 7v10"/><path d="M17 7v10"/>',
  boxes: '<path d="M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z"/><path d="m7 16.5-4.74-2.85"/><path d="m7 16.5 5-3"/><path d="M7 16.5v5.17"/><path d="M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z"/><path d="m17 16.5-5-3"/><path d="m17 16.5 4.74-2.85"/><path d="M17 16.5v5.17"/><path d="M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z"/><path d="M12 8 7.26 5.15"/><path d="m12 8 4.74-2.85"/><path d="M12 13.5V8"/>',
  paket: '<path d="M12 22v-9"/><path d="M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z"/><path d="M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13"/><path d="M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.636 1.636 0 0 0 1.63 0z"/>',
  koffer: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  hammer: '<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>',
  drill: '<path d="M10 18a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H5a3 3 0 0 1-3-3 1 1 0 0 1 1-1z"/><path d="M13 10H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1l-.81 3.242a1 1 0 0 1-.97.758H8"/><path d="M14 4h3a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-3"/><path d="M18 6h4"/><path d="m5 10-2 8"/><path d="m7 18 2-8"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  tape: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  leiter: '<path d="M7 2v20M17 2v20M7 6h10M7 11h10M7 16h10"/>',
  vorhang: '<path d="M3 3h18M5 3c0 8 1 14-1 18M9 3c0 6 0 12 1 18M15 3c0 6 0 12-1 18M19 3c0 8-1 14 1 18"/>',
  podium: '<path d="M2 19h20v2H2zM4 19v-5h16v5"/><path d="M8 14V9h8v5"/>',
  absperrung: '<path d="M3 6h18M3 12h18M6 3v18M18 3v18"/>',
  zelt: '<path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/>',
  theater: '<path d="M2 10s3-3 3-8"/><path d="M22 10s-3-3-3-8"/><path d="M10 2c0 4.4-3.6 8-8 8"/><path d="M14 2c0 4.4 3.6 8 8 8"/><path d="M2 10s2 2 2 5"/><path d="M22 10s-2 2-2 5"/><path d="M8 15h8"/><path d="M2 22v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"/><path d="M14 22v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"/>',
  sessel: '<path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3"/><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M5 18v2"/><path d="M19 18v2"/>',
  tisch: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  schirm: '<path d="M22 12a10.06 10.06 1 0 0-20 0Z"/><path d="M12 12v8a2 2 0 0 0 4 0"/><path d="M12 2v1"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
};

// Kategorie-Symbole: auswählbare Icons (statt Emojis); alte Emoji-Werte werden automatisch zugeordnet
// Zubehör je Bereich: das Symbol des Bereichs klein, mit Plus-Marke unten rechts
const accessoryIcon = (base) => `<g transform="translate(1.4 1.4) scale(.66)" stroke-width="2.7">${ICONS[base]}</g><circle cx="18.2" cy="18.2" r="4.6"/><path d="M18.2 16v4.4M16 18.2h4.4"/>`;
Object.assign(ICONS, { zub_ton: accessoryIcon('xlr'), zub_licht: accessoryIcon('bulb'), zub_video: accessoryIcon('camera'), zub_buehne: accessoryIcon('truss'), zub_it: accessoryIcon('usb') });

// Anschluss-Symbole (Kabel & Adapter, Einstellungen → Kabel-Anschlüsse)
Object.assign(ICONS, {
  klinke635: '<rect x="2" y="9" width="6" height="6" rx="1.2"/><path d="M8 10.5h9.5l3 1.5-3 1.5H8"/><path d="M12 9v6"/>',
  klinke35: '<rect x="2" y="10.2" width="5" height="3.6" rx="1"/><path d="M7 11h8.5l2.5 1-2.5 1H7"/><path d="M10.5 10.2v3.6"/>',
  speakon: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/><circle cx="9" cy="14.5" r="1"/><circle cx="15" cy="14.5" r="1"/>',
  cee: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="8" r="1.1"/><circle cx="8" cy="15" r="1.1"/><circle cx="16" cy="15" r="1.1"/>',
  usba: '<path d="M3 8h18v8H3Z"/><path d="M6 11h12v2H6Z"/>',
  toslink: '<rect x="3" y="9" width="14" height="6" rx="1"/><path d="M17 10l4 2-4 2"/>',
  minihdmi: '<path d="M11 8.5h10v4l-2 2.5h-6l-2-2.5Z"/><path d="M13.5 11.3h5"/><path d="M11 9.5H4.2A1.2 1.2 0 0 0 3 10.7v2.6a1.2 1.2 0 0 0 1.2 1.2H11"/>',
  microhdmi: '<path d="M14 9.2h7v3.3l-1.6 2.1h-3.8L14 12.5Z"/><path d="M16.2 11.4h2.6"/><path d="M14 8.4H4.4A1.4 1.4 0 0 0 3 9.8v4.4a1.4 1.4 0 0 0 1.4 1.4H14"/>',
  vga: '<path d="M3 7.5h18l-1.7 10H4.7Z"/><path d="M7 10.4h.01M9.5 10.4h.01M12 10.4h.01M14.5 10.4h.01M17 10.4h.01M7.8 12.9h.01M10.3 12.9h.01M12.8 12.9h.01M15.3 12.9h.01M17.8 12.9h.01M7 15.4h.01M9.5 15.4h.01M12 15.4h.01M14.5 15.4h.01M17 15.4h.01" stroke-width="2"/>',
  lightning: '<rect x="2" y="8" width="8" height="8" rx="2"/><path d="M10 10h9.5a2 2 0 0 1 0 4H10"/><path d="M13.5 11.4v1.2M15.8 11.4v1.2M18 11.4v1.2"/>',
  sata: '<path d="M3 7h11v4h7v6H3Z"/><path d="M6 13.2v1.8M8.5 13.2v1.8M11 13.2v1.8M13.5 13.2v1.8M16 13.2v1.8M18.5 13.2v1.8"/>',
  kaltgeraet: '<path d="M4 5.5h16v8.5l-3.5 5h-9L4 14Z"/><path d="M8.5 8.5v3M15.5 8.5v3M12 14v2.5"/>',
  c19: '<path d="M3.5 8h6V5.5h5V8h6v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/><path d="M7 11.2h3M14 11.2h3M10.5 15h3" stroke-width="2.6"/>',
  barrel: '<rect x="5.5" y="8" width="7" height="8" rx="2"/><rect x="12.5" y="9.5" width="5" height="5" rx=".8"/><path d="M2 12h3.5M17.5 12H22"/>',
  rj11: '<path d="M5.5 8.5h13V19h-13Z"/><path d="M9 8.5V5h6v3.5"/><path d="M8.7 13v3.5M11.2 13v3.5M13.7 13v3.5M16 13v3.5"/>',
  fiber_lc: '<rect x="3" y="8" width="18" height="8" rx="1.5"/><rect x="6" y="10.5" width="4" height="3" rx=".6"/><rect x="14" y="10.5" width="4" height="3" rx=".6"/>',
  fiber_sc: '<rect x="5" y="5" width="14" height="14" rx="1.5"/><circle cx="12" cy="12" r="3"/><path d="M12 5v2.5"/>',
  fiber_st: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5V6M3.5 12H6"/>',
  fiber_mpo: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M5 12h.01M8 12h.01M11 12h.01M14 12h.01M17 12h.01M19.5 12h.01" stroke-width="2.6"/>',
});
Object.assign(ICONS, {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M10.6 5.1A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 4M6.6 6.7A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
});
if (ICONS.ethernet) ICONS.rj45 = ICONS.ethernet; // RJ45 nutzt das Netzwerk-Symbol
// Weitere Anschlüsse (3.91): eigene Symbole oder verwandte Grundsymbole
ICONS.navfiles = '<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8.5a4.5 4.5 0 0 1 .5 9Z"/><path d="M12 11v6M9.5 13.5 12 11l2.5 2.5"/>';
ICONS.file = ICONS.file || '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>';
ICONS.cart = '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2.5l2.2 11h10.3l2-8H6.5"/>';
ICONS.midi = '<circle cx="12" cy="12" r="8.5"/><circle cx="7.6" cy="12" r="1"/><circle cx="9" cy="8.2" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="15" cy="8.2" r="1"/><circle cx="16.4" cy="12" r="1"/><path d="M10 18.5h4"/>';
ICONS.banana = '<path d="M9 3h6v5H9Z"/><path d="M12 8v13"/><path d="M10 12l2 2 2-2"/>';
ICONS.scart = '<path d="M3 8h18v8H3Z"/><path d="M6 11h12M6 13.5h12"/>';
ICONS.svideo = '<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="12" cy="8.6" r="1"/><circle cx="12" cy="15.4" r="1"/>';
ICONS.rs232 = '<path d="M3 8h18l-2 8H5Z"/><path d="M7 11h.01M10 11h.01M13 11h.01M16 11h.01M8.5 13.5h.01M11.5 13.5h.01M14.5 13.5h.01"/>';
ICONS.xlr5 = ICONS.xlr; ICONS.minixlr = ICONS.xlr; ICONS.klinke25 = ICONS.klinke35;
ICONS.minidp = ICONS.displayport; ICONS.ethercon = ICONS.ethernet; ICONS.usbmini = ICONS.usba; ICONS.firewire = ICONS.usba; ICONS.esata = ICONS.sata;
// Strom (3.92): jeder Steckertyp mit eigenem, unterscheidbarem Symbol
Object.assign(ICONS, {
  schuko: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><path d="M10 3.4h4M10 20.6h4"/>',
  eurostecker: '<rect x="5.5" y="4" width="13" height="16" rx="6"/><circle cx="9.5" cy="10" r="1.2"/><circle cx="14.5" cy="10" r="1.2"/><path d="M9.5 15h5"/>',
  c7: '<circle cx="8.5" cy="12" r="4.8"/><circle cx="15.5" cy="12" r="4.8"/><circle cx="8.5" cy="12" r=".9"/><circle cx="15.5" cy="12" r=".9"/>',
  c5: '<path d="M12 4l8 14H4Z"/><circle cx="12" cy="9.8" r="1"/><circle cx="8.6" cy="15" r="1"/><circle cx="15.4" cy="15" r="1"/>',
  cee: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.8" r="1.2"/><circle cx="8" cy="14.8" r="1.2"/><circle cx="16" cy="14.8" r="1.2"/>',
  cee32: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7" r="1.1"/><circle cx="7.4" cy="11.5" r="1.1"/><circle cx="16.6" cy="11.5" r="1.1"/><circle cx="9.2" cy="16.5" r="1.1"/><circle cx="14.8" cy="16.5" r="1.1"/>',
  cee63: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.6"/><circle cx="12" cy="8" r="1"/><circle cx="8.2" cy="12" r="1"/><circle cx="15.8" cy="12" r="1"/><circle cx="9.8" cy="15.8" r="1"/><circle cx="14.2" cy="15.8" r="1"/>',
  powercon: '<circle cx="12" cy="12" r="8.5"/><rect x="8" y="8" width="8" height="8" rx="1.5"/><path d="M10 12h4M12 3.5V6"/>',
  true1: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5V6.5M4.6 16.2l2.7-1.5M19.4 16.2l-2.7-1.5"/>',
});
ICONS.fiber_fc = ICONS.fiber_sc; ICONS.fiber_e2000 = ICONS.fiber_sc;
// Stecker und Buchse (3.343): Powercon, True1 und Kaltgerät mit eigenem Symbol je Seite
Object.assign(ICONS, {
  powercon_m: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.8"/><path d="M12 3v2.6"/><path d="M12 9.2h.01M9.6 13.4h.01M14.4 13.4h.01" stroke-width="2.8"/>',
  powercon_f: '<circle cx="12" cy="12" r="9"/><rect x="6.4" y="6.4" width="11.2" height="11.2" rx="3.6"/><path d="M12 3v3.4M9.6 10.2h4.8M12 13.4v2.4M9.4 13.6h.01M14.6 13.6h.01" stroke-width="1.7"/>',
  true1_m: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M5.2 7.2l2.3 1.3M18.8 7.2l-2.3 1.3M12 18.2v2.6"/><path d="M12 9.6h.01M10 13.4h.01M14 13.4h.01" stroke-width="2.8"/>',
  true1_f: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M5.2 7.2l2.3 1.3M18.8 7.2l-2.3 1.3M12 18.2v2.6"/><path d="M10.6 10h2.8M9.4 13.2h1.8M12.8 13.2h1.8" stroke-width="1.7"/>',
  kaltgeraet_m: '<path d="M5 9h14v6l-3.2 4H8.2L5 15Z"/><path d="M8.5 3.5V9M12 3.5V9M15.5 3.5V9" stroke-width="2"/>',
  kaltgeraet_f: '<path d="M4 5.5h16v8.5l-3.6 5H7.6L4 14Z"/><path d="M8.5 8.6v3.2M15.5 8.6v3.2M12 13.6v2.6" stroke-width="2"/>',
});


const CAT_ICON_GROUPS = [{"label":"Kabel & Anschlüsse","keys":["cable","klinke635","klinke35","speakon","cee","usba","lightning","toslink","minihdmi","microhdmi","fiber_lc","fiber_sc","fiber_st","fiber_mpo","hdmi","displayport","xlr","dmx","usb","ethernet","bnc","klinke","schuko","plug","adapter","kabeltrommel","steckdose","stagebox","kaltgeraet","vga","dvi","cinch","usbc","microusb","usbb","usbb3","pcie","sata","eurostecker","powercon","powercon_m","powercon_f","true1","true1_m","true1_f","kaltgeraet_m","kaltgeraet_f","cee32","cee63","c7","c5","c19","c6","barrel","magsafe","coax","scat","spdif","rj11"]},{"label":"Licht","keys":["bulb","par","movinghead","ledpanel","ledbar","fresnel","lichtstativ","laser","truss","spiegelkugel","dimmer","strobe","nebel","lampe","taschenlampe","sonne"]},{"label":"Ton","keys":["speaker","subwoofer","topteil","lineArray","wedge","amp","mixer","mic","gesangmikro","funkmikro","mikrostativ","headphones","headset","dj","funk","antenne","musik","gitarre","klavier","wellenform","rack"]},{"label":"Video & Bild","keys":["camera","video","actioncam","objektiv","frontlinse","gimbal","tripod","bildmischer","ledwand","projector","presentation","tv","webcam","cctv","clapper","film","blende","fokus","image"]},{"label":"IT & Computer","keys":["it","monitor","pc","desktop","laptop","tablet","phone","keyboard","peripherie","mouse","server","harddrive","stick","sdkarte","cpu","router","netzwerk","wifi","bluetooth","gamepad","printer","drone","sliders"]},{"label":"Strom & Technik","keys":["battery","stromverteilung","netzteil","laden","power","stecker2","fan","thermo","refresh","scanner"]},{"label":"Zubehör nach Bereich","keys":["zub_ton","zub_licht","zub_video","zub_buehne","zub_it"]},{"label":"Bühne & Transport","keys":["traverse","case","box","archive","boxes","paket","koffer","truck","wrench","hammer","drill","scissors","ruler","tape","leiter","vorhang","podium","absperrung","zelt","theater","sessel","tisch","schirm","shirt","tag","key"]}];
const CAT_ICON_CHOICES = CAT_ICON_GROUPS.flatMap(g => g.keys);
const CAT_ICON_LABELS = {"cable":"Kabel","hdmi":"HDMI","displayport":"DisplayPort","xlr":"XLR","usb":"USB","ethernet":"Netzwerk LAN","bnc":"SDI BNC","klinke":"Klinke Audio","klinke635":"Großklinke 6,3","klinke35":"Kleinklinke 3,5","speakon":"Speakon","cee":"CEE 16 A","usba":"USB-A","lightning":"Lightning","toslink":"Toslink","minihdmi":"Mini-HDMI","fiber_lc":"LC Glasfaser","fiber_sc":"SC Glasfaser","fiber_st":"ST Glasfaser","fiber_mpo":"MPO MTP Glasfaser","schuko":"Schuko Strom","plug":"Stecker","adapter":"Adapter","kabeltrommel":"Kabeltrommel","steckdose":"Mehrfachsteckdose","stagebox":"Stagebox Multicore","bulb":"Licht","par":"Scheinwerfer PAR","movinghead":"Moving Head","ledpanel":"LED Panel","fresnel":"Fresnel Stufenlinse","lichtstativ":"Lichtstativ","laser":"Laser","truss":"Traverse Truss","spiegelkugel":"Discokugel","dimmer":"Dimmer","strobe":"Strobe Blinder","nebel":"Nebelmaschine","lampe":"Lampe","taschenlampe":"Taschenlampe","sonne":"Sonne","speaker":"Lautsprecher","subwoofer":"Subwoofer","topteil":"Topteil PA","lineArray":"Line Array","wedge":"Monitor Wedge","amp":"Verstärker","mixer":"Mischpult","mic":"Mikrofon","gesangmikro":"Gesangsmikrofon","funkmikro":"Funkmikrofon","mikrostativ":"Mikrofonstativ","headphones":"Kopfhörer","headset":"Headset","dj":"DJ Plattenteller","funk":"Funkgerät","antenne":"Antenne","musik":"Musik","gitarre":"Gitarre","klavier":"Klavier Keyboard","wellenform":"Audio Signal","rack":"Rack","camera":"Kamera","video":"Videokamera","actioncam":"Action Cam GoPro","objektiv":"Objektiv","frontlinse":"Linse Filter","gimbal":"Gimbal Stabilisator","tripod":"Stativ","bildmischer":"Bildmischer","ledwand":"LED Wand","projector":"Beamer","presentation":"Leinwand","tv":"Fernseher","webcam":"Webcam","cctv":"Überwachungskamera","clapper":"Filmklappe","film":"Film","blende":"Blende","fokus":"Fokus","image":"Bild","monitor":"Monitor","desktop":"PC Computer","laptop":"Laptop","tablet":"Tablet","phone":"Smartphone","keyboard":"Tastatur","mouse":"Maus","server":"Server","harddrive":"Festplatte","stick":"USB Stick Speicher","sdkarte":"SD Karte","cpu":"Prozessor","router":"Router","wifi":"WLAN","bluetooth":"Bluetooth","gamepad":"Controller","printer":"Drucker","drone":"Drohne","sliders":"Regler","battery":"Akku","laden":"Laden","power":"Ein/Aus","stecker2":"Strom Stecker","fan":"Lüfter","thermo":"Temperatur","refresh":"Wechsel","scanner":"Scanner","case":"Case","box":"Kiste","archive":"Archiv","boxes":"Kisten Lager","paket":"Paket offen","koffer":"Aktenkoffer","truck":"Transporter","wrench":"Werkzeug","hammer":"Hammer","drill":"Bohrmaschine","scissors":"Schere","ruler":"Lineal Maß","tape":"Gaffa Klebeband","leiter":"Leiter","vorhang":"Vorhang Molton","podium":"Podest Bühne","absperrung":"Absperrung","zelt":"Zelt","theater":"Theater","sessel":"Möbel Sessel","tisch":"Tisch","schirm":"Schirm","shirt":"Textilien","tag":"Etikett","key":"Schlüssel","ledbar":"LED Bar Lichtleiste","stromverteilung":"Stromverteilung Verteiler","netzteil":"Netzteil","pc":"PC Tower Computer","peripherie":"Peripherie Tastatur Maus","netzwerk":"Netzwerk","zub_ton":"Zubehör Ton","zub_licht":"Zubehör Licht","zub_video":"Zubehör Video","zub_buehne":"Zubehör Bühne","zub_it":"Zubehör IT","it":"IT allgemein","traverse":"Traverse Traversen Truss","dmx":"DMX 5-polig","barrel":"DC-Hohlstecker Netzteil","microhdmi":"Micro-HDMI","rj11":"RJ11 Telefon","sata":"SATA Daten","kaltgeraet":"Kaltgerät C13 C14","c19":"C19 C20","powercon_m":"Powercon Stecker","powercon_f":"Powercon Buchse","true1":"Powercon True1","true1_m":"True1 Stecker","true1_f":"True1 Buchse","kaltgeraet_m":"Kaltgerät Stecker (C14)","kaltgeraet_f":"Kaltgerät Buchse (C13)","cee32":"CEE 32 A","cee63":"CEE 63 A","c7":"C7 Euro 8","c5":"C5 Kleeblatt"};
const EMOJI_ICON = { '🔌': 'plug', '📷': 'camera', '📸': 'camera', '🔄': 'refresh', '🎙': 'mic', '🎤': 'mic', '💡': 'bulb', '📐': 'tripod', '🔋': 'battery', '📦': 'box', '🎥': 'video', '📹': 'video', '🎬': 'video', '🎧': 'headphones', '🔊': 'speaker', '💻': 'laptop', '🖥': 'monitor', '📺': 'monitor', '📱': 'phone', '📡': 'wifi', '🚁': 'drone', '🔧': 'wrench', '🛠': 'wrench', '🎛': 'sliders', '🎒': 'case', '🧳': 'case', '🖨': 'printer', '🔑': 'key' };
function catIconKey(v) {
  v = String(v || '').replace(/\uFE0F/g, '').trim();
  if (ICONS[v]) return v;
  return EMOJI_ICON[v] || 'box';
}
function catIcon(v, cls = '') { return icon(catIconKey(v), cls); }

// Kategorien mit Unterkategorien (2 Ebenen, parent_id)
function catTops(cats) { return cats.filter(c => !c.parent_id); }
function catKids(cats, id) { return cats.filter(c => c.parent_id === id); }
// IDs der Kategorie selbst plus aller Unterkategorien
function catSelfAndKids(cats, id) { return new Set([id, ...catKids(cats, id).map(c => c.id)]); }
function catLabel(cats, c) {
  if (!c) return '';
  const p = c.parent_id && cats.find(x => x.id === c.parent_id);
  return p ? `${p.name} › ${c.name}` : c.name;
}
// <option>-Liste: Oberkategorien mit Unterkategorien als Gruppe
function categoryOptionsHtml(cats, selectedId, esc_ = esc) {
  const opt = (c, label) => `<option value="${esc_(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${esc_(label)}</option>`;
  return catTops(cats).map(t => {
    const kids = catKids(cats, t.id);
    return kids.length
      ? `<optgroup label="${esc_(t.name)}">${opt(t, t.name + ' (allgemein)')}${kids.map(k => opt(k, k.name)).join('')}</optgroup>`
      : opt(t, t.name);
  }).join('');
}

// Kategorie-Auswahl (seit 3.33): ersetzt das lange Dropdown. Oberkategorien links, beim Darüberfahren öffnen sich rechts die Unterkategorien.
// Das ursprüngliche <select> bleibt (versteckt) erhalten, damit .value und change-Ereignisse wie bisher funktionieren.
function enhanceCategorySelect(sel, cats) {
  if (!sel || sel._pk) return;
  sel.dataset.catPicker = '1';
  if (!sel.querySelector('option[value=""]')) sel.insertAdjacentHTML('afterbegin', '<option value="">Keine Kategorie</option>');
  pickerCache.category = Object.fromEntries((cats || []).map(c => [c.id, { item_count: null, ...(pickerCache.category && pickerCache.category[c.id] || {}), ...c }]));
  pickerCache.at.category = Date.now();
  enhancePicker(sel, 'category');
  return { refresh: () => sel.dispatchEvent(new Event('change')) };
}

function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.box;
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// Farbfelder: neben der Farbauswahl ein Textfeld für Hex (#RRGGBB, #RGB) oder RGB (255, 0, 0)
function parseColorText(t) {
  t = String(t || '').trim().toLowerCase();
  let m = /^#?([0-9a-f]{6})$/.exec(t); if (m) return '#' + m[1];
  m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t); if (m) return '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
  m = /^(?:rgb\()?\s*(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*\)?$/.exec(t);
  if (m && [m[1], m[2], m[3]].every(n => +n <= 255)) return '#' + [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('');
  return null;
}
function enhanceColorInputs(root) {
  (root || document).querySelectorAll('input[type=color]:not([data-hex])').forEach(c => {
    c.setAttribute('data-hex', '1');
    const txt = document.createElement('input');
    txt.type = 'text'; txt.className = 'form-input color-hex'; txt.maxLength = 20; txt.autocomplete = 'off'; txt.spellcheck = false;
    txt.placeholder = '#RRGGBB oder R, G, B'; txt.setAttribute('aria-label', 'Farbwert als Hex oder RGB');
    txt.style.cssText = 'flex:1;min-width:0;font-family:ui-monospace,Menlo,monospace;text-transform:uppercase';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;gap:8px;align-items:center';
    c.parentNode.insertBefore(wrap, c); wrap.appendChild(c); wrap.appendChild(txt);
    if (c.classList.contains('form-input')) c.style.width = '64px';
    c.style.flex = '0 0 auto';
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const show = () => { txt.value = d.get.call(c).toUpperCase(); txt.style.borderColor = ''; };
    Object.defineProperty(c, 'value', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); show(); }, configurable: true });
    show();
    c.addEventListener('input', show);
    txt.addEventListener('input', () => {
      const hex = parseColorText(txt.value);
      txt.style.borderColor = hex || !txt.value.trim() ? '' : 'var(--danger, #ff453a)';
      if (!hex) return;
      d.set.call(c, hex);
      c.removeEventListener('input', show); c.dispatchEvent(new Event('input', { bubbles: true })); c.addEventListener('input', show);
    });
    txt.addEventListener('blur', show);
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => enhanceColorInputs());
  if (typeof MutationObserver !== 'undefined' && document.documentElement) new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('input[type=color]') || n.querySelector('input[type=color]'))) enhanceColorInputs(n.parentNode || n);
  }).observe(document.documentElement, { childList: true, subtree: true });
}

// <i data-icon="printer"></i> wird automatisch zum SVG – auch in nachgeladenem HTML
function hydrateIcons(root) {
  (root || document).querySelectorAll('i[data-icon]:not([data-done])').forEach(el => {
    el.innerHTML = icon(el.getAttribute('data-icon'));
    el.setAttribute('data-done', '1');
  });
}
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.documentElement) {
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) hydrateIcons(n.parentNode || n);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => hydrateIcons());
}

// ─── HELL / DUNKEL ────────────────────────────────────────────────────────────

function getThemePref() {
  try { return localStorage.getItem('wawi_theme') || 'system'; } catch (e) { return 'system'; }
}

function resolveTheme(pref) {
  if (pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(pref, animate = true) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add('theme-switching');
    setTimeout(() => root.classList.remove('theme-switching'), 320);
  }
  root.setAttribute('data-theme', resolveTheme(pref));
  applyAccent();
  document.querySelectorAll('[data-theme-option]').forEach(b => b.classList.toggle('active', b.dataset.themeOption === pref));
}

function setTheme(pref) {
  setPref('theme', pref);
}

if (typeof window !== 'undefined' && window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (getThemePref() === 'system') applyTheme('system', true);
  });
}

function themeSwitchHtml() {
  const pref = getThemePref();
  const opt = (val, ic, label) => `<button type="button" class="segmented-item ${pref === val ? 'active' : ''}" data-theme-option="${val}" onclick="setTheme('${val}')" title="${label}" aria-label="${label}">${icon(ic)}</button>`;
  return `<div class="segmented theme-switch" role="group" aria-label="Darstellung">${opt('system', 'monitor', 'Wie System')}${opt('light', 'sun', 'Hell')}${opt('dark', 'moon', 'Dunkel')}</div>`;
}

// Produktbild oder Kategorie-Emoji als kleines Vorschaubild
// ─── PRODUKTGRUPPEN (seit 3.8) ───────────────────────────────────────────────
// Gleiche Artikel (z. B. „B-Hype 1…4“) werden zu einem Produkt zusammengefasst:
// gleicher Hersteller + Modell, sonst gleicher Name ohne laufende Nummer.
function itemBaseName(n) { return String(n || '').trim().replace(/\s+(#|Nr\.?\s*)?\d+$/i, '').trim() || String(n || '').trim(); }
function itemGroupKey(i) {
  if (i && i.bulk) return 'b:' + i.id; // Mengenartikel stehen für sich: ein Datensatz, ein QR-Code
  if (i.product_id) return 'p:' + i.product_id; // seit 3.32: feste Produktzuordnung
  const m = String(i.model || '').trim();
  return (m ? `m:${String(i.manufacturer || '').trim()}|${m}` : `n:${itemBaseName(i.name)}`).toLowerCase();
}
const bulkAvail = (i) => Math.max(0, (i.qty_total || 0) - (i.qty_out || 0) - (i.qty_defect || 0));
function groupItems(items) {
  const map = new Map();
  items.forEach(i => { const k = itemGroupKey(i); if (!map.has(k)) map.set(k, []); map.get(k).push(i); });
  return [...map.entries()].map(([key, list]) => {
    list.sort((a, b) => String(a.name).localeCompare(String(b.name), 'de', { numeric: true }) || String(a.unit_label || a.serial_number || '').localeCompare(String(b.unit_label || b.serial_number || ''), 'de', { numeric: true }));
    const bk = list.length === 1 && list[0].bulk ? list[0] : null;
    const avail = bk ? bulkAvail(bk) : list.filter(i => !i.checked_out_by && !i.is_fixed_installed).length;
    return { key, items: list, count: bk ? (bk.qty_total || 0) : list.length, avail, out: bk ? (bk.qty_out || 0) : list.filter(i => i.checked_out_by).length,
      name: list.length === 1 || new Set(list.map(i => String(i.name).trim().toLowerCase())).size === 1 ? list[0].name
        : new Set(list.map(i => itemBaseName(i.name).toLowerCase())).size === 1 ? itemBaseName(list[0].name)
        : [list[0].manufacturer, list[0].model].filter(Boolean).join(' ') || itemBaseName(list[0].name),
      rep: list.find(i => i.image_path) || list[0] };
  });
}

// Woran man ein Exemplar erkennt: Kennzeichnung, sonst Seriennummer
function unitText(i) { return i && (i.unit_label || (i.serial_number ? 'SN ' + i.serial_number : '')) || ''; }

function itemThumb(item, cls = 'thumb') {
  if (item && item.image_path) return `<span class="${cls}"><img src="${esc(item.image_path)}" alt="" loading="lazy" /></span>`;
  if (item && !item.category_icon && item.name) {
    const ini = String(item.name).split(/[\s\-_/]+/).filter(w => /[A-Za-z0-9ÄÖÜäöüß]/.test(w)).slice(0, 2).map(w => w.replace(/[^A-Za-z0-9ÄÖÜäöüß]/g, '').charAt(0)).join('').toUpperCase();
    if (ini) return `<span class="${cls} placeholder" aria-hidden="true"><i class="ini">${esc(ini)}</i></span>`;
  }
  return `<span class="${cls} placeholder">${catIcon(item && item.category_icon)}</span>`;
}

// ─── ESCAPING ─────────────────────────────────────────────────────────────────
// esc():   Text sicher in HTML einsetzen (Namen mit <, >, & oder Anführungszeichen)
// jsStr(): Wert sicher als JS-Argument in onclick="..." einsetzen
//          (vorher brachen z. B. "Kims Akku" oder 1/4" Adapter die Buttons)

function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsStr(value) {
  return esc(JSON.stringify(value === null || value === undefined ? '' : String(value)));
}

// ─── DATUM ────────────────────────────────────────────────────────────────────
// SQLite liefert Zeitstempel als "YYYY-MM-DD HH:MM:SS" in UTC ohne Zeitzone.
// Ohne Korrektur zeigte z. B. "vor 2 Std." für eine gerade erfolgte Ausleihe.

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(str)) {
    return new Date(str.replace(' ', 'T') + 'Z');
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d); // reines Datum = lokaler Tag
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

function timeAgo(dateStr) {
  const date = parseDate(dateStr);
  if (!date) return '';
  const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diff < 60) return 'gerade eben';
  if (diff < 3600) return `vor ${Math.floor(diff / 60)} Min.`;
  if (diff < 86400) return `vor ${Math.floor(diff / 3600)} Std.`;
  const days = Math.floor(diff / 86400);
  return days === 1 ? 'vor 1 Tag' : `vor ${days} Tagen`;
}

function formatDate(dateStr) {
  const d = parseDate(dateStr);
  return d ? d.toLocaleDateString('de-DE') : '–';
}

function formatDateTime(dateStr) {
  const d = parseDate(dateStr);
  return d
    ? d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '–';
}

// ─── API MIT ANMELDUNG ────────────────────────────────────────────────────────

function getToken() {
  try { return localStorage.getItem('wawi_token'); } catch (e) { return null; }
}

function getAuthHeader() {
  const token = getToken();
  if (!token) return {};
  // Nur wenn gerade wirklich jemand am Gerät arbeitet, verlängert die Anfrage die Sitzung
  return isUserActive() ? { 'x-auth-token': token, 'x-wawi-activity': '1' } : { 'x-auth-token': token };
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('wawi_user'));
  } catch (e) {
    return null;
  }
}

function isLoginPage() {
  return location.pathname.endsWith('login.html') || location.pathname === '/login';
}

// reason: 'idle' (Inaktivität) oder leer. Die aktuelle Seite wird gemerkt, damit man
// nach dem erneuten Anmelden genau dort weitermacht.
function redirectToLogin(reason) {
  try {
    const u = getCurrentUser();
    localStorage.removeItem('wawi_token');
    localStorage.removeItem('wawi_user');
    if (reason === 'idle') localStorage.setItem('wawi_logout_reason', 'idle');
  } catch (e) {}
  if (!isLoginPage()) {
    const next = location.pathname + location.search;
    const qs = new URLSearchParams();
    if (next && next !== '/' && !/^\/index(\.html)?$/.test(location.pathname)) qs.set('next', next);
    if (reason === 'idle') qs.set('reason', 'idle');
    location.href = '/login.html' + (qs.toString() ? '?' + qs : '');
  }
}

// ─── ABMELDUNG BEI INAKTIVITÄT (seit 3.1) ─────────────────────────────────────
// Letzte echte Aktivität (Maus, Tastatur, Touch, Scannen) – geteilt über alle Tabs.
// Der Server meldet nach der eingestellten Zeit ab; hier gibt es vorher eine Warnung.
const IDLE = { minutes: null, warnSeconds: 60, lastWrite: 0, lastHeartbeat: 0, timer: null, warned: false };

function lastActivity() {
  try { return Number(localStorage.getItem('wawi_last_activity')) || 0; } catch (e) { return 0; }
}
function markActivity() {
  const now = Date.now();
  if (now - IDLE.lastWrite < 5000) return;
  IDLE.lastWrite = now;
  try { localStorage.setItem('wawi_last_activity', String(now)); } catch (e) {}
  if (IDLE.warned) hideIdleWarning();
}
function isUserActive() { return Date.now() - lastActivity() < 60 * 1000; }

function idleMinutes() {
  if (IDLE.minutes !== null) return IDLE.minutes;
  try { const v = localStorage.getItem('wawi_idle_minutes'); return v === null ? 30 : Number(v); } catch (e) { return 30; }
}
function setIdleMinutes(n) {
  if (n === undefined || n === null) return;
  IDLE.minutes = Number(n);
  try { localStorage.setItem('wawi_idle_minutes', String(n)); } catch (e) {}
}

function showIdleWarning(secondsLeft) {
  let el = document.getElementById('idle-warning');
  if (!el) {
    el = document.createElement('div');
    el.className = 'modal-overlay';
    el.id = 'idle-warning';
    el.innerHTML = `
      <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" style="max-width:400px;text-align:center">
        <div class="modal-title" id="idle-title" style="margin-bottom:8px">Noch da?</div>
        <p style="font-size:14px;color:var(--text-muted);line-height:1.5;margin-bottom:16px">Aus Sicherheitsgründen wirst du wegen Inaktivität in <strong id="idle-count"></strong> abgemeldet.</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary" onclick="logout()">Jetzt abmelden</button>
          <button type="button" class="btn btn-primary" id="idle-stay">Angemeldet bleiben</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#idle-stay').addEventListener('click', () => { IDLE.lastWrite = 0; markActivity(); sendHeartbeat(true); hideIdleWarning(); });
  }
  el.querySelector('#idle-count').textContent = secondsLeft > 59 ? '1 Minute' : `${secondsLeft} Sekunden`;
  el.classList.add('open');
  IDLE.warned = true;
}
function hideIdleWarning() {
  const el = document.getElementById('idle-warning');
  if (el) el.classList.remove('open');
  IDLE.warned = false;
}

async function sendHeartbeat(force) {
  if (!getToken()) return;
  const now = Date.now();
  if (!force && now - IDLE.lastHeartbeat < 2 * 60 * 1000) return;
  IDLE.lastHeartbeat = now;
  try {
    const r = await fetch('/api/auth/heartbeat', { method: 'POST', headers: { ...getAuthHeader(), 'x-wawi-activity': '1' } });
    if (r.status === 401) { const j = await r.json().catch(() => ({})); redirectToLogin(j.reason); return; }
    const j = await r.json().catch(() => null);
    if (j) setIdleMinutes(j.idle_minutes);
  } catch (e) { /* offline – nächster Versuch beim nächsten Takt */ }
}

// Seiten können sich vor der Abmeldung einhängen (z. B. Entwurf speichern)
const beforeIdleLogout = [];
function onBeforeIdleLogout(fn) { beforeIdleLogout.push(fn); }

async function idleLogout() {
  clearInterval(IDLE.timer);
  hideIdleWarning();
  try {
    await Promise.race([Promise.allSettled(beforeIdleLogout.map(fn => fn())), new Promise(r => setTimeout(r, 4000))]);
  } catch (e) {}
  try { await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-auth-token': getToken() || '' } }); } catch (e) {}
  redirectToLogin('idle');
}

function idleTick() {
  if (!getToken() || isLoginPage()) return;
  const limit = idleMinutes() * 60 * 1000;
  if (!limit) return;
  const idleFor = Date.now() - lastActivity();
  if (idleFor < 2 * 60 * 1000) sendHeartbeat(false); // wer arbeitet, bleibt angemeldet – auch ohne Speichern
  const left = Math.ceil((limit - idleFor) / 1000);
  if (left <= 0) idleLogout();
  else if (left <= IDLE.warnSeconds) showIdleWarning(left);
  else if (IDLE.warned) hideIdleWarning();
}

function initIdleLogout() {
  if (typeof window === 'undefined' || isLoginPage() || IDLE.timer) return;
  if (!lastActivity()) markActivity();
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input'].forEach(ev => window.addEventListener(ev, markActivity, { passive: true, capture: true }));
  let lastMove = 0;
  window.addEventListener('mousemove', () => { const n = Date.now(); if (n - lastMove > 15000) { lastMove = n; markActivity(); } }, { passive: true });
  // In einem anderen Tab gearbeitet oder abgemeldet?
  window.addEventListener('storage', (e) => {
    if (e.key === 'wawi_last_activity' && IDLE.warned) hideIdleWarning();
    if (e.key === 'wawi_token' && !e.newValue) redirectToLogin(localStorage.getItem('wawi_logout_reason') || undefined);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) idleTick(); });
  IDLE.timer = setInterval(idleTick, 5000);
}

async function apiRequest(method, path, body, isForm = false) {
  const opts = { method, headers: { ...getAuthHeader() } };
  if (body !== undefined && body !== null) {
    if (isForm) {
      opts.body = body;
    } else {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
  }

  let r;
  try {
    r = await fetch(path, opts);
  } catch (e) {
    throw new Error('Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.');
  }

  if (r.status === 401 && !isLoginPage()) {
    let reason = null;
    try { reason = (await r.clone().json()).reason; } catch (e) {}
    redirectToLogin(reason);
    // Die Seite wird gerade verlassen – nicht mehr auflösen, damit keine Fehlermeldung aufblitzt
    return new Promise(() => {});
  }

  let data = null;
  const text = await r.text();
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }

  if (!r.ok) {
    const er = new Error((data && data.error) || `Fehler ${r.status}`); er.data = data; er.status = r.status; throw er;
  }
  return data;
}

const api = {
  get: (path) => apiRequest('GET', path),
  post: async (path, body) => {
    try { return await apiRequest('POST', path, body || {}); }
    catch (e) {
      // Defektes ausbuchen: einmal nachfragen, dann mit Bestätigung erneut senden (seit 3.411.12)
      if (/\/checkout$/.test(path) && /^DEFEKT:/.test(e.message || '') && !(body && body.confirm_defect)) {
        const all = (e.data || {}).defect || [], li = L => L.map(x => `• ${x.name}${x.text ? ': ' + x.text.split('\n')[0] : ''}`).join('\n'), bad = all.filter(x => !x.late), late = all.filter(x => x.late);
        const head = [bad.length ? `Als defekt gemeldet:\n${li(bad)}` : '', late.length ? `Prüfung abgelaufen:\n${li(late)}` : ''].filter(Boolean).join('\n');
        if (!(await askConfirm(`${head}\n\nNur ausbuchen, wenn es bewusst mitgeht, zum Beispiel zur Reparatur${late.length ? ' oder Prüfung' : ''}.`, { label: 'Trotzdem ausbuchen' }))) throw new Error('Nicht ausgeliehen.');
        return api.post(path, { ...(body || {}), confirm_defect: true });
      }
      // Case ausleihen, obwohl Artikel darin schon ausgeliehen sind: einmal nachfragen, dann mit Bestätigung erneut senden
      if (!/\/checkout$/.test(path) || !/^FEHLT:/.test(e.message || '') || (body && body.confirm_missing)) throw e;
      const names = e.message.replace(/^FEHLT:\s*/, '').split(', ');
      if (!(await askMissingInCase(names))) throw new Error('Nicht ausgeliehen.');
      return api.post(path, { ...(body || {}), confirm_missing: true });
    }
  },
  put: (path, body) => apiRequest('PUT', path, body || {}),
  del: (path, body) => apiRequest('DELETE', path, body),
  upload: (path, formData) => apiRequest('POST', path, formData, true)
};

// Lädt eine geschützte Datei mit Anmeldung herunter (CSV, Logs, Backups)
async function downloadFile(path, fallbackName) {
  try {
    const r = await fetch(path, { headers: { ...getAuthHeader() } });
    if (r.status === 401) { redirectToLogin(); return; }
    if (!r.ok) throw new Error(`Download fehlgeschlagen (${r.status})`);
    const blob = await r.blob();
    const disposition = r.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = match ? match[1] : fallbackName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  } catch (e) {
    showToast(e.message, 'error');
  }
}


// ─── BESTÄTIGEN (ersetzt das Browser-Fenster) ───────────────────────────────
function askConfirm(msg, opts = {}) {
  return new Promise(resolve => {
    const text = String(msg);
    const del = opts.danger === undefined ? /lösch|entfern|papierkorb|ungültig/i.test(text) : opts.danger;
    const label = opts.label || (/papierkorb/i.test(text) ? 'In den Papierkorb' : /lösch/i.test(text) ? 'Löschen' : /entfern/i.test(text) ? 'Entfernen' : 'OK');
    const [head, ...rest] = text.split('\n\n');
    const el = document.createElement('div');
    el.className = 'modal-overlay';
    el.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" style="max-width:420px">
      <p style="font-size:16px;font-weight:600;line-height:1.4;margin:0 0 ${rest.length ? 8 : 20}px;white-space:pre-line"></p>
      ${rest.length ? '<p style="font-size:14px;color:var(--text-muted);line-height:1.5;margin:0 0 20px;white-space:pre-line"></p>' : ''}
      <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
        <button type="button" class="btn btn-secondary" data-no>${esc(opts.no || 'Abbrechen')}</button>
        <button type="button" class="btn ${del ? 'btn-danger' : 'btn-primary'}" data-yes></button>
      </div></div>`;
    const ps = el.querySelectorAll('p'); ps[0].textContent = head; if (ps[1]) ps[1].textContent = rest.join('\n\n');
    el.querySelector('[data-yes]').textContent = label;
    const done = (v) => { document.removeEventListener('keydown', key, true); el.classList.remove('open'); setTimeout(() => el.remove(), 260); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); } };
    el.addEventListener('click', e => { if (e.target === el) done(false); });
    el.querySelector('[data-no]').addEventListener('click', () => done(false));
    el.querySelector('[data-yes]').addEventListener('click', () => done(true));
    document.addEventListener('keydown', key, true);
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.classList.add('open'); el.querySelector('[data-yes]').focus(); });
  });
}

function askChoice(msg, options, opts = {}) { // Auswahl aus einer Liste; liefert den Index oder null (Abbrechen)
  return new Promise(resolve => {
    const el = document.createElement('div'); el.className = 'modal-overlay';
    el.innerHTML = `<div class="modal" role="dialog" aria-modal="true" style="max-width:440px"><p style="font-size:16px;font-weight:600;line-height:1.4;margin:0 0 12px;white-space:pre-line" data-t></p><div data-l style="display:flex;flex-direction:column;gap:6px;max-height:50vh;overflow:auto;margin-bottom:14px"></div><div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-secondary" data-no>${opts.cancel || 'Überspringen'}</button></div></div>`;
    el.querySelector('[data-t]').textContent = msg;
    const done = v => { document.removeEventListener('keydown', key, true); el.classList.remove('open'); setTimeout(() => el.remove(), 260); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    const l = el.querySelector('[data-l]'); options.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary'; b.style.textAlign = 'left'; b.textContent = o; b.addEventListener('click', () => done(i)); l.appendChild(b); });
    el.addEventListener('mousedown', e => { if (e.target === el) done(null); }); el.querySelector('[data-no]').addEventListener('click', () => done(null));
    document.addEventListener('keydown', key, true); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('open'));
  });
}
function askPrompt(msg, def = '', opts = {}) {
  return new Promise(resolve => {
    const [head, ...rest] = String(msg).split('\n\n');
    const el = document.createElement('div');
    el.className = 'modal-overlay';
    el.innerHTML = `<form class="modal" role="dialog" aria-modal="true" style="max-width:440px">
      <p style="font-size:16px;font-weight:600;line-height:1.4;margin:0 0 ${rest.length ? 6 : 12}px;white-space:pre-line"></p>
      ${rest.length ? '<p style="font-size:14px;color:var(--text-muted);line-height:1.5;margin:0 0 12px;white-space:pre-line"></p>' : ''}
      <input class="form-input" data-in autocomplete="off" style="width:100%;margin-bottom:18px">
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn btn-secondary" data-no>Abbrechen</button><button type="submit" class="btn btn-primary">${opts.label || (/papierkorb/i.test(String(msg)) ? 'In den Papierkorb' : 'OK')}</button></div></form>`;
    const ps = el.querySelectorAll('p'); ps[0].textContent = head; if (ps[1]) ps[1].textContent = rest.join('\n\n');
    const inp = el.querySelector('[data-in]'); inp.value = def == null ? '' : def; if (opts.type) inp.type = opts.type; if (opts.placeholder) inp.placeholder = opts.placeholder;
    const done = (v) => { document.removeEventListener('keydown', key, true); el.classList.remove('open'); setTimeout(() => el.remove(), 260); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    el.addEventListener('mousedown', e => { if (e.target === el) done(null); });
    el.querySelector('[data-no]').addEventListener('click', () => done(null));
    el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); done(inp.value); });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.classList.add('open'); inp.focus(); inp.select(); });
  });
}

// ─── TOAST ────────────────────────────────────────────────────────────────────

function showToast(msg, type = 'info', duration = 3200) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const icons = { success: '✓', error: '!', info: 'i', warning: '!' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = document.createElement('span');
  icon.className = 'toast-icon';
  icon.textContent = icons[type] || 'i';
  const text = document.createElement('span');
  text.className = 'toast-text';
  text.textContent = String(msg).replace(/^(?:✅|❌|⚠️|⚠|ℹ️)\s*/u, '');
  toast.append(icon, text);
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 250);
  }, duration);
}

// ─── STATUS ───────────────────────────────────────────────────────────────────

function getItemStatus(item, short) { // short: Artikelübersicht kürzt „Fest verbaut“ mit FV ab
  if (item.deleted_at) return { label: 'Im Papierkorb', cls: 'status-checkedout' };
  if (item.bulk) { const a = bulkAvail(item), t = item.qty_total || 0; return { label: `${a} von ${t} verfügbar`, cls: a === 0 ? 'status-checkedout' : a < t ? 'status-partial' : 'status-available' }; }
  if (item.is_fixed_installed && !item.checked_out_by) return { label: `${short ? '<abbr title="Fest verbaut">FV</abbr>' : 'Fest verbaut'} / Privat${short ? (item.installed_contact_name ? ' · ' + esc(item.installed_contact_name) : '') : (item.location_name || item.installed_location ? ' · ' + esc(item.location_name || item.installed_location) : '')}`, cls: 'status-fixed' };
  if (item.checked_out_by) return { label: `${item.checked_out_project_name ? esc(item.checked_out_project_name) + ' · ' : ''}${esc(item.checked_out_by_name)}${item.is_fixed_installed ? ' · entnommen' : ''}`, cls: 'status-checkedout' };
  if (item.condition === 'defekt') return { label: 'Defekt', cls: 'status-defect' };
  if (item.case_id) return { label: `Im ${CL().s}`, cls: 'status-incase' };
  return { label: 'Verfügbar', cls: 'status-available' };
}

function getCaseStatus(c) {
  if (c.checked_out_by) return { label: `${c.checked_out_project_name ? esc(c.checked_out_project_name) + ' · ' : ''}${esc(c.checked_out_by_name)}`, cls: 'status-checkedout' };
  return { label: 'Verfügbar', cls: 'status-available' };
}

function conditionLabel(condition) {
  const map = { neu: 'Neu', gut: 'Gut', okay: 'Okay', defekt: 'Defekt' };
  return map[condition] || esc(condition || '–');
}

// Zustand wählen (seit 3.46): Segment-Leiste mit Farbpunkt statt Emoji-Dropdown; das <select> bleibt versteckt die Quelle
function enhanceConditionSelect(sel) {
  if (!sel) return;
  if (!sel.dataset.condPicker) {
    sel.dataset.condPicker = '1';
    const bar = document.createElement('div'); bar.className = 'cond-seg'; bar.setAttribute('role', 'radiogroup'); bar.setAttribute('aria-label', 'Zustand');
    [...sel.options].forEach(o => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.v = o.value; b.setAttribute('role', 'radio');
      b.innerHTML = `<span class="condition-badge condition-${esc(o.value)}">${esc(conditionLabel(o.value))}</span>`;
      b.addEventListener('click', () => { if (sel.disabled) return; sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); });
      bar.appendChild(b);
    });
    sel.style.display = 'none'; sel.parentNode.insertBefore(bar, sel.nextSibling);
    sel.addEventListener('change', () => conditionSync(sel));
  }
  conditionSync(sel);
}
function conditionSync(sel) {
  const bar = sel.nextSibling; if (!bar || !bar.classList || !bar.classList.contains('cond-seg')) return;
  bar.querySelectorAll('button').forEach(b => { const on = b.dataset.v === sel.value; b.classList.toggle('active', on); b.setAttribute('aria-checked', on); });
}

function conditionBadge(condition) {
  return `<span class="condition-badge condition-${esc(condition || 'gut')}">${conditionLabel(condition)}</span>`;
}

// ─── NAVIGATION ───────────────────────────────────────────────────────────────
// Eine einzige Quelle für alle Menüs – vorher hatte jede Seite ihre eigene,
// teils unterschiedliche Tab-Leiste.

// Bezeichnung für „Case“ (in den Einstellungen änderbar, z. B. „Koffer“); kommt mit der Anmeldung bzw. /api/auth/me
function CL() {
  try { const l = JSON.parse(localStorage.getItem('wawi_labels')); if (l && l.s && l.p) return l; } catch (e) {}
  return { s: 'Case', p: 'Cases' };
}
function setLabels(l) {
  if (!l) return;
  try { localStorage.setItem('wawi_labels', JSON.stringify({ s: l.case_singular || 'Case', p: l.case_plural || 'Cases' })); } catch (e) {}
}

// Case-Symbol: eigenes Emoji oder – ohne Icon – das Standard-Symbol
const caseIconHtml = (c) => (c && c.image_path ? `<img class="case-img" src="${esc(c.image_path)}" alt="" loading="lazy" />` : c && c.icon ? esc(c.icon) : icon('case'));
// Statische Texte mit <el data-cl-tpl="Kein {s}">: {s} = Einzahl, {p} = Mehrzahl
function applyCaseLabels() {
  const l = CL();
  document.querySelectorAll('[data-cl-tpl]').forEach(el => { el.textContent = el.dataset.clTpl.replace(/\{s\}/g, l.s).replace(/\{p\}/g, l.p); });
}
document.addEventListener('DOMContentLoaded', applyCaseLabels);

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Übersicht', href: '/index.html', icon: 'grid' },
  { id: 'my-day', label: 'Mein Tag', href: '/my-day.html', icon: 'clock', always: true },
  { id: 'items', label: 'Artikel', href: '/items.html', icon: 'tag' },
  { id: 'cases', get label() { return CL().p; }, href: '/cases.html', icon: 'case' },
  { id: 'cables', label: 'Kabel & Material', short: 'Kabel', href: '/cables.html', icon: 'navcables' },
  { id: 'projects', label: 'Projekte', href: '/projects.html', icon: 'project' },
  { id: 'calendar', label: 'Kalender', href: '/calendar.html', icon: 'calendar' },
  { id: 'files', label: 'Dateien', href: '/files.html', icon: 'navfiles' },
  // Vermietung & Rechnungen – nur mit dem Recht „Darf Rechnungen schreiben“
  { id: 'billing-stats', label: 'Statistik', href: '/billing-stats.html', icon: 'chart', invoice: true, section: 'Geschäft' },
  { id: 'documents', label: 'Belege', href: '/documents.html', icon: 'receipt', invoice: true },
  { id: 'customers', label: 'Kunden', href: '/customers.html', icon: 'users', invoice: true },
  { id: 'prices', label: 'Preisliste', href: '/prices.html', icon: 'euro', invoice: true },
  { id: 'finances', label: 'Finanzen', href: '/finances.html', icon: 'wallet', invoice: true, sectionEnd: true },
  { id: 'scan', label: 'Scanner', href: '/scan.html', icon: 'scan' },
  { id: 'history', label: 'Verlauf', href: '/history.html', icon: 'history' },
  { id: 'trash', label: 'Papierkorb', href: '/trash.html', icon: 'trash' },
  { id: 'settings', label: 'Einstellungen', href: '/settings.html', icon: 'settings', adminOnly: true },
  { id: 'help', label: 'Hilfe & Einführung', href: '/help.html', icon: 'info', always: true }
];

// ─── RECHTE PRO TAB (seit 3.4) ─ 0 keine, 1 lesen, 2 bearbeiten ───────────────
function getPerm(tab) {
  const u = getCurrentUser();
  if (!u) return 0;
  if (u.role === 'admin') return 2;
  return (u.perms && u.perms[tab]) || 0;
}
const canWrite = (tab) => getPerm(tab) >= 2;

// Lese-Modus: Schaltflächen zum Anlegen/Bearbeiten/Löschen ausblenden (der Server lehnt Schreibzugriffe ohnehin ab)
const RO_TEXT = /bearbeit|lösch|entfern|speicher|hinzufüg|anlegen|erstell|\bneu|ausgeb|zurückgeb|rücknahme|importier|abschließ|freigeb|stornier|mahn|bezahlt|buchen|übernehmen|wiederherstell|leeren|duplizier|archivier|vormerk|reservier/i;
function applyReadOnly() {
  const hide = (el) => { if (!el.closest('#sidebar, .mobile-nav, .modal-overlay.keep')) el.setAttribute('hidden', ''), el.style.display = 'none'; };
  const scan = (root) => {
    const els = [...root.querySelectorAll('button, a.btn, [data-write]')]; if (root.matches && root.matches('button, a.btn, [data-write]')) els.push(root);
    els.forEach(el => {
      if (el.id === 'mobile-more' || el.closest('#sidebar, .mobile-nav, .topbar-user, #idle-modal') || el.dataset.keep !== undefined) return;
      if (el.hasAttribute('data-write') || el.matches('.btn-primary, .btn-danger, .btn-success, .btn-warning') || RO_TEXT.test((el.textContent || '') + ' ' + (el.title || '') + ' ' + (el.getAttribute('aria-label') || ''))) hide(el);
    });
  };
  scan(document);
  // nur neu eingefügte Teile prüfen statt bei jeder Änderung die ganze Seite
  new MutationObserver(ms => { const seen = new Set(); for (const m of ms) { const t = m.target; if (t.nodeType === 1 && !seen.has(t)) { seen.add(t); scan(t); } } }).observe(document.body, { childList: true, subtree: true });
}

const TAB_PERM_IDS = NAV_ITEMS.filter(n => !n.adminOnly && !n.always && !n.perm).map(n => n.id);
const MOBILE_TABS = ['items', 'cables', 'scan', 'projects'];

// Nutzer haben keine Emojis: Profilbild oder farbiger Kreis mit Initiale
function userInitial(u) {
  const n = String((u && (u.name || u.user_name)) || '?').trim();
  return esc((n.charAt(0) || '?').toUpperCase());
}

function renderAvatar(user, size = 28) {
  if (!user) return '';
  if (user.profile_picture) {
    return `<img src="${esc(user.profile_picture)}" alt="" class="avatar-img" style="width:${size}px;height:${size}px" />`;
  }
  return `<span class="avatar-emoji" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px;color:${esc(user.color || '#636366')};background:${esc(user.color || '#636366')}26">${userInitial(user)}</span>`;
}

function initPrintMark() {
  if (document.querySelector('.tw-printfoot')) return;
  const el = document.createElement('div'); el.className = 'tw-printfoot'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<img src="/icons/logo.svg" alt=""><span class="wordmark"><i>Tech</i><b>WaWi</b></span>';
  document.body.appendChild(el);
}
if (document.body) initPrintMark(); else document.addEventListener('DOMContentLoaded', initPrintMark);

function initSidebar(activePage) {
  const user = getCurrentUser();

  if (!user || !getToken()) {
    redirectToLogin();
    // Seiteninhalt nicht mehr anzeigen, bis die Anmeldeseite geladen ist
    document.documentElement.style.visibility = 'hidden';
    return;
  }

  if (activePage === 'settings' && user.role !== 'admin') {
    location.replace('/index.html?hinweis=admin'); // ohne Browser-Dialog; die Übersicht zeigt den Hinweis
    return;
  }

  // Keine Berechtigung für diesen Tab → zur ersten erlaubten Seite
  if (activePage !== 'settings' && TAB_PERM_IDS.includes(activePage) && getPerm(activePage) < 1) {
    const first = NAV_ITEMS.find(n => !n.adminOnly && !n.always && !n.perm && getPerm(n.id) >= 1);
    if (first && first.href !== location.pathname) { location.replace(first.href); }
    else { document.body.innerHTML = '<div style="padding:60px 20px;text-align:center;font-family:system-ui">Für dich ist noch kein Bereich freigeschaltet. Bitte einen Admin um Rechte bitten.<br><br><a href="#" onclick="logout();return false">Abmelden</a></div>'; }
    return;
  }
  const nav = NAV_ITEMS.filter(n => n.always || ((!n.adminOnly || user.role === 'admin') && (n.adminOnly || getPerm(n.perm || n.id) >= 1)));
  if (TAB_PERM_IDS.includes(activePage) && getPerm(activePage) === 1 && !document.body.classList.contains('ro')) {
    document.body.classList.add('ro');
    applyReadOnly();
  }
  const mainEl = document.querySelector('main.main-content');
  if (mainEl && !mainEl.querySelector('.brandline')) {
    mainEl.insertAdjacentHTML('afterbegin', '<a class="brandline" href="/index.html" aria-label="TechWaWi Übersicht"><img src="/icons/logo.svg?v=4" alt=""><span class="wordmark"><i>Tech</i><b>WaWi</b></span></a>');
  }
  setTimeout(() => { // Version dezent unter dem Namen
    const sub = document.querySelector('.sidebar .logo-sub'); if (!sub || sub.querySelector('.logo-ver')) return;
    fetch('/api/system/ping', { headers: getAuthHeader() }).then(r => r.json()).then(d => { if (d && d.version) sub.insertAdjacentHTML('beforeend', '<span class="logo-ver">Version ' + String(d.version).replace(/[<>&"]/g, '') + '</span>'); }).catch(() => {});
  }, 0);
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const hamburger = document.getElementById('hamburger');

  if (sidebar) {
    sidebar.innerHTML = `
      <div class="sidebar-logo">
        <a href="/index.html" class="logo-mark">
          <img class="logo-icon" src="/icons/logo.svg" alt="">
          <div>
            <div class="logo-text wordmark"><i>Tech</i><b>WaWi</b></div>
            <div class="logo-sub">Equipment-Verwaltung</div>
          </div>
        </a>
      </div>
      <nav class="sidebar-nav" aria-label="Hauptnavigation">
        ${nav.map((n, i) => `${n.section ? `<div class="nav-label">${esc(n.section)}</div>` : ''}${i && nav[i - 1].sectionEnd ? '<div class="nav-label" aria-hidden="true" style="padding:10px 0 0"></div>' : ''}
          <a href="${n.href}" class="nav-item ${n.id === activePage ? 'active' : ''}" id="nav-${n.id}" ${n.id === activePage ? 'aria-current="page"' : ''}>
            <span class="nav-icon">${icon(n.icon)}</span>
            <span>${n.label}</span>
          </a>
        `).join('')}
      </nav>
      <div class="sidebar-bottom">
        <button type="button" class="sidebar-user user-btn" id="user-btn" aria-haspopup="menu" aria-expanded="false" onclick="toggleUserMenu(event)">
          ${renderAvatar(user, 32)}
          <span class="sidebar-user-text">
            <span class="sidebar-user-name">${esc(user.name)}</span>
            <span class="sidebar-user-role">${user.role === 'admin' ? 'Admin' : 'Nutzer'}</span>
          </span>
          <span class="user-btn-ic">${icon('sliders')}</span>
        </button>
      </div>
    `;
    // Scrollstand der Menüliste über Seitenwechsel behalten (kein Zurückspringen)
    try {
      const nv = sidebar.querySelector('.sidebar-nav'), y = +sessionStorage.getItem('wawi_nav_y') || 0;
      if (nv) { nv.scrollTop = y; if (!window.__navY) { window.__navY = 1; addEventListener('pagehide', () => { try { const n = document.querySelector('.sidebar-nav'); if (n) sessionStorage.setItem('wawi_nav_y', n.scrollTop); } catch (e) { } }); } }
    } catch (e) { }
  }

  // Tab-Leiste für Smartphones (einheitlich auf allen Seiten)
  document.querySelectorAll('.mobile-nav').forEach(el => el.remove());
  const mobileNav = document.createElement('nav');
  mobileNav.className = 'mobile-nav';
  mobileNav.setAttribute('aria-label', 'Schnellnavigation');
  const tabs = MOBILE_TABS.map(id => NAV_ITEMS.find(n => n.id === id));
  const activeInTabs = MOBILE_TABS.includes(activePage);
  mobileNav.innerHTML = tabs.map(n => `
      <a href="${n.href}" class="mobile-nav-item ${n.id === 'scan' ? 'mobile-nav-scan' : ''} ${n.id === activePage ? 'active' : ''}">
        <span class="nav-icon">${icon(n.icon)}</span><span class="mobile-nav-label">${n.short || n.label}</span>
      </a>`).join('') + `
      <button type="button" class="mobile-nav-item ${activeInTabs ? '' : 'active'}" id="mobile-more">
        <span class="nav-icon">${icon('menu')}</span><span class="mobile-nav-label">Mehr</span>
      </button>`;
  document.body.appendChild(mobileNav);

  const openSidebar = () => { sidebar && sidebar.classList.add('open'); document.body.classList.add('sidebar-open'); };
  const closeSidebar = () => { sidebar && sidebar.classList.remove('open'); document.body.classList.remove('sidebar-open'); };

  document.getElementById('mobile-more').addEventListener('click', openSidebar);
  if (hamburger) hamburger.addEventListener('click', () => (sidebar && sidebar.classList.contains('open') ? closeSidebar() : openSidebar()));
  if (overlay) overlay.addEventListener('click', closeSidebar);

  // Nutzerdaten im Hintergrund aktualisieren (z. B. geänderte Rolle oder Profilbild)
  refreshCurrentUser(activePage);
  initIdleLogout();
}

async function refreshCurrentUser(activePage) {
  try {
    const r = await fetch('/api/auth/me', { headers: { ...getAuthHeader() } });
    if (r.status === 401) { const j = await r.json().catch(() => ({})); redirectToLogin(j.reason); return; }
    if (!r.ok) return;
    const data = await r.json();
    if (!data || !data.user) return;
    setIdleMinutes(data.idle_minutes);
    setLabels(data.labels);
    if (data.accent !== undefined) cacheAccent(data.accent);
    if (data.prefs !== undefined) mergeServerPrefs(data.prefs);
    const before = getCurrentUser() || {};
    localStorage.setItem('wawi_user', JSON.stringify(data.user));
    const changed = before.role !== data.user.role || before.name !== data.user.name ||
      before.profile_picture !== data.user.profile_picture || before.avatar !== data.user.avatar ||
      !!before.can_invoice !== !!data.user.can_invoice || JSON.stringify(before.perms) !== JSON.stringify(data.user.perms);
    if (changed && document.getElementById('sidebar')) initSidebar(activePage);
    checkOnboarding(activePage);
  } catch (e) { /* offline – kein Problem */ }
}

// ─── EINFÜHRUNG / ONBOARDING (seit 3.59) ─────────────────────────────────────
// Pflicht-Einführung (vom Admin gesetzt) startet auf der Übersicht und lässt sich nicht überspringen.
// Beim allerersten Öffnen wird der Rundgang einmal angeboten. Wiederholen: Hilfe & Einführung.
let onboardingChecked = false;
function loadTourScript() {
  if (window.WawiTour) return Promise.resolve(window.WawiTour);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/js/tour.js?v=' + encodeURIComponent(APP_VERSION_TAG || '1');
    s.onload = () => resolve(window.WawiTour); s.onerror = reject;
    document.head.appendChild(s);
  });
}
var APP_VERSION_TAG = '3.59';
function startTour(opts = {}) {
  if (!/^\/(index\.html)?$/.test(location.pathname)) { location.href = '/index.html?tour=1'; return; }
  loadTourScript().then(T => T.start(opts)).catch(() => showToast('Rundgang konnte nicht geladen werden.', 'error'));
}
async function checkOnboarding(activePage) {
  if (onboardingChecked) return;
  onboardingChecked = true;
  const params = new URLSearchParams(location.search);
  let st = null;
  try { const r = await fetch('/api/me/onboarding', { headers: { ...getAuthHeader() } }); if (r.ok) st = await r.json(); } catch (e) {}
  const isDash = activePage === 'dashboard';
  const clean = () => { if (params.has('tour')) history.replaceState(null, '', location.pathname); };
  if (st && st.required && st.state !== 'done') {
    if (!isDash) { location.replace('/index.html?tour=1'); return; }
    clean(); setTimeout(() => startTour({ mandatory: true }), 400);
    return;
  }
  if (isDash && params.has('tour')) { clean(); setTimeout(() => startTour({}), 300); return; }
  if (isDash && st && !st.state) setTimeout(() => loadTourScript().then(T => T.offer()).catch(() => {}), 700);
}

async function logout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', headers: { ...getAuthHeader() } });
  } catch (e) {}
  try { localStorage.removeItem('wawi_logout_reason'); Object.keys(localStorage).filter(k => /^wawi_(load|livec)_/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {} // gemerkte Listen weg, wartende Einträge bleiben
  redirectToLogin();
}

// ─── EIGENES PASSWORT ÄNDERN (für alle Nutzer, seit 3.1) ─────────────────────
function openPasswordDialog() {
  let el = document.getElementById('pw-dialog');
  if (!el) {
    el = document.createElement('div');
    el.className = 'modal-overlay';
    el.id = 'pw-dialog';
    el.addEventListener('click', (e) => { if (e.target === el) el.classList.remove('open'); });
    el.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="pw-title" style="max-width:420px">
        <div class="modal-header"><div class="modal-title" id="pw-title">Passwort ändern</div><button class="modal-close" aria-label="Schließen" type="button" data-close>×</button></div>
        <form class="modal-form" id="pw-form">
          <div class="form-group"><label class="form-label" for="pw-old">Bisheriges Passwort</label><input class="form-input" type="password" id="pw-old" autocomplete="current-password" required /></div>
          <div class="form-group"><label class="form-label" for="pw-new">Neues Passwort</label><input class="form-input" type="password" id="pw-new" autocomplete="new-password" minlength="8" required /><div class="form-hint">Mindestens 8 Zeichen. Andere angemeldete Geräte werden danach abgemeldet.</div></div>
          <div class="form-group"><label class="form-label" for="pw-new2">Neues Passwort wiederholen</label><input class="form-input" type="password" id="pw-new2" autocomplete="new-password" required /></div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button type="submit" class="btn btn-primary">Ändern</button></div>
        </form>
      </div>`;
    document.body.appendChild(el);
    el.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => el.classList.remove('open')));
    el.querySelector('#pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const n1 = el.querySelector('#pw-new').value, n2 = el.querySelector('#pw-new2').value;
      if (n1 !== n2) { showToast('Die neuen Passwörter stimmen nicht überein.', 'error'); return; }
      const me = getCurrentUser() || {};
      try {
        await api.put(`/api/users/${encodeURIComponent(me.userId)}/password`, { password: n1, current_password: el.querySelector('#pw-old').value });
        el.classList.remove('open');
        showToast('Passwort geändert', 'success');
      } catch (err) { showToast(err.message, 'error'); }
    });
  }
  el.querySelectorAll('input').forEach(i => { i.value = ''; });
  el.classList.add('open');
  setTimeout(() => el.querySelector('#pw-old').focus(), 60);
}

// ─── MODALS ───────────────────────────────────────────────────────────────────

function closeTopModal() {
  const open = document.querySelectorAll('.modal-overlay.open');
  if (open.length) open[open.length - 1].classList.remove('open');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeTopModal();
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');
    document.body.classList.remove('sidebar-open');
  }
});

// Ausbuchen eines Artikels: liegt er in einem Case, wird gefragt, ob einzeln oder das ganze Case ausgebucht wird.
// Ergebnis: 'item' | 'case' | null (abgebrochen)
function askItemOrCase(itemName, caseName) {
  return new Promise(resolve => {
    let done = false;
    const { m, close } = overlayModal(`
      <div class="modal-header"><div class="modal-title">${esc(itemName)} liegt in „${esc(caseName)}“</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form">
        <p class="form-hint" style="margin:0 0 14px">Was möchtest du ausbuchen?</p>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button type="button" class="btn btn-primary" data-pick="case">Ganzes Case ausbuchen</button>
          <button type="button" class="btn btn-secondary" data-pick="item">Nur diesen Artikel einzeln ausbuchen</button>
        </div>
        <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button></div>
      </div>`);
    m.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { done = true; close(); resolve(b.dataset.pick); }));
    const mo = new MutationObserver(() => { if (!document.body.contains(m) && !done) { done = true; mo.disconnect(); resolve(null); } });
    mo.observe(document.body, { childList: true, subtree: true });
    m.addEventListener('click', e => { if (e.target.closest('[data-close]') && !done) { done = true; resolve(null); } });
  });
}
// Warnung beim Case-Ausbuchen: einzelne Artikel des Cases sind schon woanders. Ergebnis: true = trotzdem ausbuchen
function askMissingInCase(names) {
  return new Promise(resolve => {
    let done = false;
    const { m, close } = overlayModal(`
      <div class="modal-header"><div class="modal-title">Im ${esc(CL().s)} fehlt etwas</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form">
        <p class="form-hint" style="margin:0 0 10px">Diese Artikel sind bereits ausgebucht und nicht im ${esc(CL().s)}:</p>
        <ul style="margin:0 0 14px;padding-left:20px;font-size:14px">${names.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button type="button" class="btn btn-primary" data-pick="yes">Trotzdem ausbuchen</button>
          <button type="button" class="btn btn-secondary" data-pick="no">Abbrechen</button>
        </div>
      </div>`);
    m.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { done = true; close(); resolve(b.dataset.pick === 'yes'); }));
    const mo = new MutationObserver(() => { if (!document.body.contains(m) && !done) { done = true; mo.disconnect(); resolve(false); } });
    mo.observe(document.body, { childList: true, subtree: true });
    m.addEventListener('click', e => { if (e.target.closest('[data-close]') && !done) { done = true; resolve(false); } });
  });
}
// Kompletter Ablauf für „Ausleihen“ eines Artikels (Rückfrage bei Case, Personenauswahl, Buchung)
async function checkoutItemFlow(itemId, name, onDone) {
  let item = null;
  try { item = await api.get(`/api/items/${itemId}`); } catch (e) { showToast(e.message, 'error'); return; }
  let mode = 'item';
  if (item.case_id && !item.checked_out_by && !item.is_fixed_installed) {
    mode = await askItemOrCase(name, item.case_name || CL().s);
    if (!mode) return;
  }
  const label = mode === 'case' ? (item.case_name || CL().s) : name;
  openCheckoutModal(label, async (userId) => {
    try {
      await api.post(mode === 'case' ? `/api/cases/${item.case_id}/checkout` : `/api/items/${itemId}/checkout`, { user_id: userId });
      showToast(mode === 'case' ? `„${label}“ komplett ausgeliehen` : `„${name}“ ausgeliehen`, 'success');
      onDone && onDone();
    } catch (e) { showToast(e.message, 'error'); }
  });
}

function openCheckoutModal(itemName, onSelect) {
  let modal = document.getElementById('checkout-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'checkout-modal';
    modal.className = 'modal-overlay';
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" style="max-width:440px">
      <div class="modal-header">
        <div class="modal-title">Ausleihen: ${esc(itemName)}</div>
        <button class="modal-close" aria-label="Schließen" onclick="document.getElementById('checkout-modal').classList.remove('open')">×</button>
      </div>
      <div class="modal-form">
        <div class="form-group">
          <label class="form-label">Wer leiht das Equipment aus?</label>
          <div id="modal-users-list" class="user-select-grid">
            <div class="loading-overlay" style="padding:20px;grid-column:1/-1"><div class="loading-spinner"></div></div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" onclick="document.getElementById('checkout-modal').classList.remove('open')">Abbrechen</button>
        </div>
      </div>
    </div>
  `;

  // Nächster Frame, damit die Einblend-Animation greift
  requestAnimationFrame(() => modal.classList.add('open'));

  api.get('/api/users').then(users => {
    const list = document.getElementById('modal-users-list');
    list.innerHTML = users.map(u => `
      <button type="button" class="user-select-btn" data-user="${esc(u.id)}" style="--user-color:${esc(u.color)}">
        ${renderAvatar(u, 44)}
        <span>${esc(u.name)}</span>
      </button>
    `).join('');
    list.querySelectorAll('.user-select-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.classList.remove('open');
        onSelect(btn.dataset.user);
      });
    });
  }).catch(e => showToast(e.message, 'error'));
}

// ─── NUTZER-DARSTELLUNG ───────────────────────────────────────────────────────

function renderUserAvatar(user, sizeClass = 'user-avatar') {
  if (user.profile_picture) {
    return `<img src="${esc(user.profile_picture)}" alt="" class="${sizeClass}" style="border-radius:50%;object-fit:cover;" />`;
  }
  return `<span class="${sizeClass}" style="background:${esc(user.color)}22;color:${esc(user.color)};font-weight:700">${userInitial(user)}</span>`;
}

function renderUserChip(u) {
  if (!u || !u.name) return '<span class="user-chip">–</span>';
  const av = u.profile_picture
    ? `<img src="${esc(u.profile_picture)}" alt="" style="width:18px;height:18px;border-radius:50%;object-fit:cover;flex-shrink:0;">`
    : `<span class="chip-ini" style="color:${esc(u.color || '#8e8e93')};background:${esc(u.color || '#8e8e93')}26">${userInitial(u)}</span>`;
  return `<span class="user-chip" style="--chip-color:${esc(u.color || '#8e8e93')}">${av}<span>${esc(u.name)}</span></span>`;
}

// Für Datensätze mit Präfix (z. B. checked_out_by_name, user_name)
function userFrom(row, prefix) {
  if (!row || !row[prefix + 'name']) return null;
  return {
    name: row[prefix + 'name'],
    color: row[prefix + 'color'],
    avatar: row[prefix + 'avatar'],
    profile_picture: row[prefix + 'profile_picture']
  };
}


// ─── ZUBEHÖR OHNE QR-CODE + RÜCKGABE-PRÜFUNG (seit 3.10) ─────────────────────────────────

const partLabel = (p) => `${esc(p.name)}${p.qty > 1 ? ` <span class="part-qty">×${p.qty}</span>` : ''}`;

// Dokumente & Links für Artikel (gelten für alle Exemplare) und Cases. Seite setzt DocsUI.reload = Funktion zum Neuladen.
const DocsUI = {
  reload: () => location.reload(),
  size: n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB',
  card(owner, ownerId, docs, opts = {}) {
    const o = jsStr(owner), id = jsStr(ownerId);
    const host = d => { try { return new URL(d.url).hostname.replace(/^www\./, ''); } catch (e) { return 'Link'; } };
    return `
      <div class="card parts-card" id="docs-card">
        <div class="section-header" style="margin-bottom:6px"><div class="section-title">Dokumente, Links &amp; Bemerkungen (${docs.length})</div></div>
        <p class="form-hint" style="margin:0 0 10px">${esc(opts.hint || 'Handbücher, Datenblätter, Bedienungsanleitungen oder Links zum Hersteller.')}</p>
        ${docs.length ? `<div class="parts-list">${docs.map(d => d.kind === 'note' ? `
          <div class="part-row" style="align-items:flex-start">
            <span class="part-name" style="display:flex;gap:8px;min-width:0;flex:1">
              <span style="margin-top:2px">${icon('edit')}</span>
              <span style="min-width:0"><span style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px">${esc(d.body || d.title)}</span>
              <span style="display:block;font-size:11.5px;color:var(--text-muted)">${d.created_by_name ? esc(d.created_by_name) + ' · ' : ''}${esc(formatDateTime(d.created_at))}</span></span>
            </span>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="DocsUI.editNote(${o}, ${id}, ${jsStr(d.id)}, ${jsStr(d.body || d.title)})" title="Bemerkung bearbeiten" aria-label="Bemerkung bearbeiten">${icon('edit')}</button>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="DocsUI.remove(${o}, ${id}, ${jsStr(d.id)}, ${jsStr(d.title)})" title="Entfernen" aria-label="Bemerkung entfernen">${icon('x')}</button>
          </div>` : `
          <div class="part-row">
            <span class="part-name" style="display:flex;align-items:center;gap:8px;min-width:0">
              ${icon(d.kind === 'link' ? 'external' : 'file')}
              <a class="link" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" target="_blank" rel="noopener" href="${esc(d.kind === 'link' ? d.url : d.file_path)}" ${d.kind === 'file' ? `download="${esc(d.file_name || d.title)}"` : ''}>${esc(d.title)}</a>
              <span style="font-size:11.5px;color:var(--text-muted);white-space:nowrap" title="${d.created_by_name ? 'Hinzugefügt von ' + esc(d.created_by_name) : ''}">${d.kind === 'link' ? esc(host(d)) : esc(DocsUI.size(d.file_size))}</span>
            </span>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="DocsUI.rename(${o}, ${id}, ${jsStr(d.id)}, ${jsStr(d.title)})" title="Umbenennen" aria-label="${esc(d.title)} umbenennen">${icon('edit')}</button>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="DocsUI.remove(${o}, ${id}, ${jsStr(d.id)}, ${jsStr(d.title)})" title="Entfernen" aria-label="${esc(d.title)} entfernen">${icon('x')}</button>
          </div>`).join('')}</div>` : '<div class="empty-inline">Noch nichts abgelegt.</div>'}
        <form class="parts-add" data-write onsubmit="DocsUI.addLink(event, ${o}, ${id})">
          <input class="form-input" name="url" placeholder="Link einfügen (https://…)" aria-label="Link" required />
          <input class="form-input" name="title" maxlength="150" placeholder="Titel (optional)" aria-label="Titel" style="flex:0 1 180px" />
          <button type="submit" class="btn btn-secondary" data-write>+ Link</button>
          <button type="button" class="btn btn-secondary" data-write onclick="document.getElementById('doc-file-input').click()">${icon('upload')} Datei</button>
          <button type="button" class="btn btn-secondary" data-write onclick="DocsUI.addNote(${o}, ${id})">+ Bemerkung</button>
          <input type="file" id="doc-file-input" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.zip" onchange="DocsUI.upload(${o}, ${id}, this.files); this.value=''" />
        </form>
      </div>`;
  },
  base: (owner, id) => `/api/${owner}s/${encodeURIComponent(id)}/docs`,
  async addLink(e, owner, id) {
    e.preventDefault(); const f = e.target;
    try { await api.post(DocsUI.base(owner, id), { url: f.url.value, title: f.title.value }); showToast('Link gespeichert', 'success'); DocsUI.reload(); }
    catch (err) { showToast(err.message, 'error'); }
  },
  async upload(owner, id, fileList) {
    const files = [...fileList]; if (!files.length) return;
    const fd = new FormData(); files.forEach(f => fd.append('files', f));
    showToast(`${files.length === 1 ? 'Datei wird' : 'Dateien werden'} hochgeladen …`, 'info', 2000);
    try {
      const r = await fetch(DocsUI.base(owner, id) + '/files', { method: 'POST', headers: { 'x-auth-token': localStorage.getItem('wawi_token') || '' }, body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Upload fehlgeschlagen');
      if (j.rejected && j.rejected.length) showToast(`${j.added} gespeichert, nicht übernommen: ${j.rejected.join('; ')}`, 'warning', 8000);
      else showToast(`${j.added} ${j.added === 1 ? 'Datei' : 'Dateien'} gespeichert`, 'success');
      DocsUI.reload();
    } catch (err) { showToast(err.message, 'error'); }
  },
  // Bemerkung (Freitext) anlegen oder bearbeiten
  noteModal(title, old, onSave) {
    const { m, close } = overlayModal(`
      <div class="modal-header"><div class="modal-title">${esc(title)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <form class="modal-form"><div class="form-group"><textarea class="form-textarea" id="note-text" rows="6" maxlength="4000" required placeholder="Freitext, z. B. Besonderheiten, Einstellungen, Hinweise …">${esc(old || '')}</textarea></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button type="submit" class="btn btn-primary">Speichern</button></div></form>`);
    m.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); try { await onSave(m.querySelector('#note-text').value); close(); DocsUI.reload(); } catch (err) { showToast(err.message, 'error'); } });
    setTimeout(() => m.querySelector('#note-text').focus(), 50);
  },
  addNote(owner, id) { DocsUI.noteModal('Bemerkung hinzufügen', '', t => api.post(DocsUI.base(owner, id), { kind: 'note', body: t })); },
  editNote(owner, id, did, old) { DocsUI.noteModal('Bemerkung bearbeiten', old, t => api.put(`${DocsUI.base(owner, id)}/${encodeURIComponent(did)}`, { body: t })); },
  async rename(owner, id, did, old) {
    const t = await askPrompt('Neue Bezeichnung', old); if (t === null || !t.trim()) return;
    try { await api.put(`${DocsUI.base(owner, id)}/${encodeURIComponent(did)}`, { title: t }); DocsUI.reload(); } catch (err) { showToast(err.message, 'error'); }
  },
  async remove(owner, id, did, name) {
    if (!await askConfirm(`„${name}“ entfernen?`)) return;
    try { await api.del(`${DocsUI.base(owner, id)}/${encodeURIComponent(did)}`); DocsUI.reload(); } catch (err) { showToast(err.message, 'error'); }
  }
};

// Verlauf: Ausleihen/Rückgaben und Änderungen (mit Benutzer) in einer Liste, neueste zuerst
function verlaufHtml(history, changes, emptyText) {
  const rows = [
    ...(history || []).map(h => ({ t: h.created_at, h })),
    ...(changes || []).map(c => ({ t: c.created_at, c }))
  ].sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 40);
  if (!rows.length) return `<div class="empty-state" style="padding:20px"><div class="empty-icon"><i data-icon="history"></i></div><div class="empty-text">${esc(emptyText || 'Noch nichts passiert')}</div></div>`;
  // Die neuesten 6 sofort, ältere aufklappbar (lange Verläufe schoben sonst alles andere weit nach unten)
  const SHOW = 6;
  const one = r => r.h ? `
    <div class="list-row">
      <span class="list-row-icon" style="color:${r.h.action === 'checkout' ? 'var(--orange-text)' : 'var(--green-text)'}">${icon(r.h.action === 'checkout' ? 'arrowOut' : 'arrowIn')}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:14px;font-weight:500">${r.h.action === 'checkout' ? 'Ausgeliehen' : 'Zurückgegeben'}</div>
        <div style="font-size:12px;color:var(--text-muted)">${formatDateTime(r.h.created_at)}${r.h.notes ? ' · ' + esc(r.h.notes) : ''}</div>
      </div>
      ${renderUserChip(userFrom(r.h, 'user_'))}
    </div>` : `
    <div class="list-row">
      <span class="list-row-icon" style="color:var(--text-muted)">${icon('edit')}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:14px;font-weight:500">${esc(r.c.text)}</div>
        <div style="font-size:12px;color:var(--text-muted)">${formatDateTime(r.c.created_at)}</div>
      </div>
      ${r.c.user_name ? renderUserChip(userFrom(r.c, 'user_')) : ''}
    </div>`;
  const rest = rows.slice(SHOW);
  return `<div class="list-group">${rows.slice(0, SHOW).map(one).join('')}</div>${rest.length ? `<details class="verlauf-more"><summary>${rest.length} ältere Einträge anzeigen</summary><div class="list-group">${rest.map(one).join('')}</div></details>` : ''}`;
}

// Karte „Zubehör“ für einen Artikel oder Case. owner: 'item' | 'case'. Seite setzt PartsUI.reload = Funktion zum Neuladen.
const PartsUI = {
  reload: () => location.reload(),
  card(owner, ownerId, parts, opts = {}) {
    const missing = parts.filter(p => p.missing).length;
    return `
      <div class="card parts-card" id="parts-card">
        <div class="section-header" style="margin-bottom:6px">
          <div class="section-title">${esc(opts.title || 'Zubehör')} (${parts.length})</div>
          ${missing ? `<span class="badge badge-warning">${missing} fehlt</span>` : ''}
        </div>
        <p class="form-hint" style="margin:0 0 10px">${esc(opts.hint || 'Ohne eigenen QR-Code, geht immer mit raus und wird bei der Rückgabe geprüft.')}</p>
        ${parts.length ? `<div class="parts-list">${parts.map(p => `
          <div class="part-row ${p.missing ? 'is-missing' : ''}">
            ${p.image_path ? `<button type="button" class="part-thumb" onclick="PartsUI.preview(${jsStr(p.id)}, ${jsStr(p.image_path)})" aria-label="Foto von ${esc(p.name)} anzeigen"><img src="${esc(p.image_path)}" alt="" loading="lazy" /></button>` : ''}
            <span class="part-name">${partLabel(p)}</span>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="PartsUI.photo(${jsStr(p.id)})" title="${p.image_path ? 'Foto ersetzen' : 'Foto hinzufügen'}" aria-label="Foto von ${esc(p.name)} ${p.image_path ? 'ersetzen' : 'hinzufügen'}">${icon('camera')}</button>
            ${p.missing ? `<span class="badge badge-warning">fehlt</span><button type="button" class="btn btn-secondary btn-sm" data-write onclick="PartsUI.found(${jsStr(p.id)})">Wieder da</button>` : ''}
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="PartsUI.edit(this, ${jsStr(p.id)}, ${jsStr(p.name)}, ${p.qty || 1})" title="Bearbeiten" aria-label="${esc(p.name)} bearbeiten">${icon('edit')}</button>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" data-write onclick="PartsUI.remove(${jsStr(p.id)})" title="Entfernen" aria-label="${esc(p.name)} entfernen">${icon('x')}</button>
          </div>`).join('')}</div>` : '<div class="empty-inline">Noch kein Zubehör eingetragen.</div>'}
        <form class="parts-add" data-write onsubmit="PartsUI.add(event, ${jsStr(owner)}, ${jsStr(ownerId)})">
          <input class="form-input" name="name" maxlength="120" placeholder="${esc(opts.placeholder || 'z. B. Tasche, Klemme')}" aria-label="Zubehör" required />
          <input class="form-input parts-qty" name="qty" type="number" min="1" max="999" value="1" aria-label="Anzahl" />
          <button type="submit" class="btn btn-secondary" data-write>+ Hinzufügen</button>
        </form>
      </div>`;
  },
  // Foto zu einem Zubehörteil: Datei wählen, auf dem Server verkleinern lassen
  photo(partId) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp';
    inp.onchange = async () => {
      const file = inp.files && inp.files[0]; if (!file) return;
      const fd = new FormData(); fd.append('file', file);
      try {
        const r = await fetch('/api/parts/' + encodeURIComponent(partId) + '/image', { method: 'POST', body: fd, credentials: 'same-origin', headers: getAuthHeader() });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'Foto konnte nicht gespeichert werden');
        showToast('Foto gespeichert', 'success'); PartsUI.reload();
      } catch (err) { showToast(err.message, 'error'); }
    };
    inp.click();
  },
  preview(partId, src) {
    const { m, close } = overlayModal(`
      <div class="modal-header"><div class="modal-title">Foto</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form" style="text-align:center"><img src="${esc(src)}" alt="" style="max-width:100%;max-height:70vh;border-radius:8px" />
        <div class="modal-footer" style="justify-content:space-between"><button type="button" class="btn btn-ghost" id="pp-del">Foto entfernen</button><button type="button" class="btn btn-secondary" data-close>Schließen</button></div></div>`);
    m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
    m.querySelector('#pp-del').addEventListener('click', async () => {
      if (!await askConfirm('Foto entfernen?')) return;
      close();
      try { await api.del('/api/parts/' + encodeURIComponent(partId) + '/image'); showToast('Foto entfernt', 'success'); PartsUI.reload(); } catch (err) { showToast(err.message, 'error'); }
    });
  },
  async add(e, owner, ownerId) {
    e.preventDefault();
    const f = e.target;
    const body = { [owner + '_id']: ownerId, name: f.name.value, qty: f.qty.value };
    try {
      // Gibt es mehrere gleiche Artikel (Exemplare)? Dann fragen, ob das Zubehör für alle angelegt werden soll.
      if (owner === 'item') {
        const me0 = await api.get('/api/items/' + encodeURIComponent(ownerId)).catch(() => null);
        const all = me0 && me0.product_id ? await api.get('/api/items?product_id=' + encodeURIComponent(me0.product_id)) : await api.get('/api/items');
        const me = all.find(i => i.id === ownerId);
        const sibs = me ? all.filter(i => i.id !== ownerId && itemGroupKey(i) === itemGroupKey(me)) : [];
        if (sibs.length) {
          const choice = await PartsUI.askAll(f.name.value.trim(), sibs.length);
          if (!choice) return;
          if (choice === 'all') body.also_items = sibs.map(i => i.id);
        }
      }
      const r = await api.post('/api/parts', body);
      if (r.also) showToast(`Zubehör für ${r.also + 1} Exemplare angelegt`, 'success');
      PartsUI.reload();
    } catch (err) { showToast(err.message, 'error'); }
  },
  askAll(name, n) {
    return new Promise(resolve => {
      const { m, close } = overlayModal(`
        <div class="modal-header"><div class="modal-title">Zubehör für alle anlegen?</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
        <div class="modal-form">
          <p style="font-size:14px;margin:0 0 14px">Es gibt noch <strong>${n}</strong> weitere${n === 1 ? 's' : ''} Exemplar${n === 1 ? '' : 'e'} dieses Artikels. Soll „${esc(name)}“ auch dort angelegt werden?</p>
          <div class="modal-footer" style="flex-wrap:wrap">
            <button type="button" class="btn btn-secondary" data-close>Abbrechen</button>
            <button type="button" class="btn btn-secondary" id="pa-one">Nur für dieses</button>
            <button type="button" class="btn btn-primary" id="pa-all">Für alle ${n + 1} anlegen</button>
          </div>
        </div>`);
      let done = false;
      const fin = (v) => { if (done) return; done = true; close(); resolve(v); };
      m.querySelector('#pa-one').addEventListener('click', () => fin('one'));
      m.querySelector('#pa-all').addEventListener('click', () => fin('all'));
      m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => fin(null)));
      m.addEventListener('click', e => { if (e.target === m) fin(null); });
    });
  },
  // Zubehör direkt in der Zeile bearbeiten (Name und Anzahl)
  edit(btn, id, name, qty) {
    const row = btn.closest('.part-row');
    if (!row) return;
    row.innerHTML = `<form class="parts-add" style="flex:1;flex-wrap:nowrap" onsubmit="PartsUI.saveEdit(event, ${jsStr(id)})">
      <input class="form-input" name="name" maxlength="120" value="${esc(name)}" aria-label="Zubehör" required style="flex:1;min-width:0" />
      <input class="form-input parts-qty" name="qty" type="number" min="1" max="999" value="${esc(qty)}" aria-label="Anzahl" />
      <button type="submit" class="btn btn-primary btn-sm">Speichern</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="PartsUI.reload()">Abbrechen</button>
    </form>`;
    row.querySelector('input[name=name]').focus();
  },
  async saveEdit(e, id) {
    e.preventDefault();
    const f = e.target;
    try { await api.put(`/api/parts/${id}`, { name: f.name.value, qty: f.qty.value }); PartsUI.reload(); }
    catch (err) { showToast(err.message, 'error'); }
  },
  async remove(id) { try { await api.del(`/api/parts/${id}`); PartsUI.reload(); } catch (e) { showToast(e.message, 'error'); } },
  async found(id) { try { await api.put(`/api/parts/${id}`, { missing: 0 }); PartsUI.reload(); } catch (e) { showToast(e.message, 'error'); } }
};

// Checkliste vor der Rückgabe. Gibt { missing_items, missing_parts, notes } zurück oder null bei Abbruch.
function openReturnCheck(name, cl) {
  return new Promise(resolve => {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    const partRow = (p, nested) => `<label class="rc-row ${nested ? 'rc-nested' : ''}"><input type="checkbox" data-part="${esc(p.id)}" ${p.missing ? '' : 'checked'} /> <span>${partLabel(p)}</span>${p.missing ? ' <span class="badge badge-warning">war als fehlend markiert</span>' : ''}</label>`;
    const itemBlocks = (cl.items || []).map(i => `
      <div class="rc-group" data-item-block="${esc(i.id)}">
        <label class="rc-row rc-item"><input type="checkbox" data-item="${esc(i.id)}" checked /> <strong>${esc(i.name)}</strong>${i.serial_number ? ` <span class="part-qty">SN ${esc(i.serial_number)}</span>` : ''}</label>
        ${i.parts.map(p => partRow(p, true)).join('')}
      </div>`).join('');
    const own = (cl.parts || []).length ? `<div class="rc-group"><div class="rc-title">${(cl.items || []).length ? 'Zubehör im ' + esc(CL().s) : 'Zubehör'}</div>${cl.parts.map(p => partRow(p, false)).join('')}</div>` : '';
    modal.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" style="max-width:520px">
        <div class="modal-header"><div class="modal-title">Rückgabe prüfen: ${esc(name)}</div><button class="modal-close" aria-label="Schließen" data-cancel>×</button></div>
        <div class="modal-form">
          <p class="form-hint" style="margin:0 0 10px">Haken = ist da. Was fehlt, abwählen – Fehlendes wird markiert und im Verlauf notiert.</p>
          <div class="rc-list">${itemBlocks}${own}</div>
          <div class="form-group" style="margin-top:12px"><input class="form-input" id="rc-notes" placeholder="Notiz (optional)" maxlength="300" /></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-cancel>Abbrechen</button>
            <button type="button" class="btn btn-success" id="rc-ok">Zurückgeben</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    requestAnimationFrame(() => modal.classList.add('open'));
    const done = (v) => { modal.classList.remove('open'); setTimeout(() => modal.remove(), 200); resolve(v); };
    const refresh = () => {
      modal.querySelectorAll('[data-item]').forEach(cb => {
        modal.querySelectorAll(`[data-item-block="${cb.dataset.item}"] [data-part]`).forEach(p => { p.disabled = !cb.checked; });
      });
      const n = modal.querySelectorAll('input[type=checkbox]:not(:checked)').length;
      modal.querySelectorAll('.rc-row').forEach(r => r.classList.toggle('rc-missing', !r.querySelector('input').checked));
      modal.querySelector('#rc-ok').textContent = n ? `Zurückgeben (${n} fehlt)` : 'Zurückgeben';
    };
    modal.addEventListener('change', refresh);
    modal.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', () => done(null)));
    modal.addEventListener('click', e => { if (e.target === modal) done(null); });
    modal.querySelector('#rc-ok').addEventListener('click', () => {
      const missingItems = [...modal.querySelectorAll('[data-item]:not(:checked)')].map(c => c.dataset.item);
      const missingParts = [...modal.querySelectorAll('[data-part]:not(:checked):not(:disabled)')].map(c => c.dataset.part);
      done({ missing_items: missingItems, missing_parts: missingParts, notes: modal.querySelector('#rc-notes').value.trim() });
    });
    refresh();
  });
}

// Zurückgeben mit Vollständigkeitsprüfung (nur wenn es etwas zu prüfen gibt). true = zurückgegeben, false = abgebrochen.
function askBulkMissing(caseName, rows) {
  return new Promise(res => {
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Mengen prüfen: ${esc(caseName)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <form class="modal-form"><div class="form-hint">Es ist alles zurück, wenn du nichts änderst. Trag ein, wie viele fehlen.</div>
      ${rows.map(r => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--border)"><div style="min-width:0;overflow-wrap:anywhere"><b>${esc(r.name)}</b><div class="muted" style="font-size:12px">${r.out_for_case} sollten zurück sein</div></div><label class="muted" style="font-size:12px;display:flex;align-items:center;gap:6px">fehlen<input class="form-input" data-m="${esc(r.item_id)}" type="number" inputmode="numeric" min="0" max="${r.out_for_case}" value="0" style="width:72px;text-align:center"></label></div>`).join('')}
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" type="submit">Zurückgeben</button></div></form>`);
    let done = false;
    m.querySelector('form').addEventListener('submit', e => { e.preventDefault(); done = true; const o = {}; m.querySelectorAll('[data-m]').forEach(i => { const n = Math.max(0, parseInt(i.value, 10) || 0); if (n) o[i.dataset.m] = n; }); close(); res(o); });
    m.addEventListener('click', () => { if (!done) setTimeout(() => { if (!document.body.contains(m)) res(null); }, 300); });
  });
}

async function returnWithCheck(type, id, name) {
  const cl = await api.get(`/api/${type}s/${id}/checklist`);
  let body = {};
  if (cl.count > 0) {
    body = await openReturnCheck(name || '', cl);
    if (!body) return false;
  }
  if (type === 'case') {   // Mengenartikel im Case: fehlen Stücke?
    let rows = []; try { rows = (await api.get(`/api/cases/${id}/bulk`)).filter(b => b.out_for_case > 0); } catch (e) { /* ohne Menge */ }
    if (rows.length) { const mb = await askBulkMissing(name || '', rows); if (!mb) return false; if (Object.keys(mb).length) body = Object.assign({}, body, { missing_bulk: mb }); }
  }
  const r = await api.post(`/api/${type}s/${id}/return`, body);
  if (r && r.missing && r.missing.length) showToast(`Zurückgegeben – es fehlt: ${r.missing.join(', ')}`, 'info', 7000);
  return true;
}


// ─── FEST VERBAUT: NOTFALL-ENTNAHME + WEITERES EXEMPLAR (seit 3.11) ──────────────────────────

const fixedWhere = (i) => [i.location_name, i.installed_location].filter(Boolean).join(' · ') || 'ohne Standortangabe';

// Vor dem Buchen auf Überschneidungen hinweisen; true = trotzdem buchen / nichts gefunden
// Gehört dazu (seit 3.411.14): fehlendes Zubehör zur Auswahl anbieten. Liefert zusätzliche Einträge, [] = ohne, null = abgebrochen
async function pickCompanions(projectId, items) {
  // Oft dabei (seit 3.411.26): was in früheren Projekten meist mitkam. Einmal abgelehnt, fragt es in diesem Projekt nicht noch einmal
  const sk = 'wawi_often_' + projectId; let skip = [], rows = [], often = []; try { skip = JSON.parse(localStorage.getItem(sk)) || []; } catch (e) { /* leer */ }
  try { const r = await api.post(`/api/projects/${encodeURIComponent(projectId)}/companions`, { items, skip }); often = r.often || []; rows = [...r.rows, ...often]; } catch (e) { return []; }
  if (!rows.length) return []; const nMust = rows.length - often.length;
  return new Promise(done => {
    const max = r => r.bulk ? 9999 : r.case_id ? 1 : r.units.length, val = r => r.mode === 'must' ? Math.min(r.need, max(r)) : 0;
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${nMust ? 'Gehört dazu' : 'Oft dabei'}</div><button class="modal-close" aria-label="Schließen" data-x>×</button></div>
      <div class="modal-body">${nMust ? '' : '<div class="form-hint" style="margin:0 0 4px">Das habt ihr in früheren Projekten meist zusammen mitgenommen.</div>'}${rows.map((r, i) => `${nMust && i === nMust ? '<div class="form-label" style="margin:16px 0 0">Oft dabei</div>' : ''}<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)"><div style="min-width:0;overflow-wrap:anywhere"><b>${esc(r.name)}</b><div class="form-hint" style="margin:0">${r.mode === 'often' ? `in ${r.hit} von ${r.of} Projekten${r.usual > 1 ? `, meist ${r.usual} Stück` : ''}` : `${r.need} für ${esc(r.for)}`}${r.mode !== 'often' && !r.bulk && r.free < r.need ? `, <span style="color:var(--red-text)">nur ${r.free} frei</span>` : ''}</div></div>
        <span style="flex:none;display:flex;gap:6px;align-items:center"><button type="button" class="btn btn-secondary btn-icon" data-s="-1" data-i="${i}" aria-label="Eines weniger">−</button><input class="form-input" type="number" inputmode="numeric" min="0" max="${max(r)}" value="${val(r)}" data-v="${i}" aria-label="Anzahl ${esc(r.name)}" style="width:62px;text-align:center;padding:4px"><button type="button" class="btn btn-secondary btn-icon" data-s="1" data-i="${i}" aria-label="Eines mehr">+</button></span></div>`).join('')}</div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-none>Ohne</button><button type="button" class="btn btn-primary" data-ok>Mitnehmen</button></div>`);
    let fin = false; const end = v => { if (fin) return; fin = true; if (v && often.length) try { localStorage.setItem(sk, JSON.stringify([...new Set([...skip, ...often.map(r => r.key)])].slice(-200))); } catch (e) { /* egal */ } clearInterval(t); done(v); if (m.isConnected) close(); }, inp = i => m.querySelector(`[data-v="${i}"]`), num = i => Math.max(0, Math.min(max(rows[i]), parseInt(inp(i).value, 10) || 0));
    const t = setInterval(() => { if (!m.isConnected) end(null); }, 300);
    m.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { inp(b.dataset.i).value = Math.max(0, Math.min(max(rows[b.dataset.i]), num(b.dataset.i) + +b.dataset.s)); return; } if (e.target.closest('[data-x]')) end(null); else if (e.target.closest('[data-none]')) end([]); });
    m.querySelector('[data-ok]').addEventListener('click', () => end(rows.flatMap((r, i) => { const n = num(i); return !n ? [] : r.case_id ? [{ case_id: r.case_id }] : r.bulk ? [{ item_id: r.item_id, qty: n, more: true }] : r.units.slice(0, n).map(id => ({ item_id: id })); })));
  });
}
// Karte „Gehört dazu“ auf der Artikelseite: Regeln ansehen und pflegen
async function showLinksCard(el, itemId) {
  if (!el) return; let L; try { L = (await api.get(`/api/items/${encodeURIComponent(itemId)}/links`)).links; } catch (e) { return; }
  const may = canWrite('items'); if (!L.length && !may) { el.innerHTML = ''; return; }
  const save = async n => { try { L = (await api.put(`/api/items/${encodeURIComponent(itemId)}/links`, { links: n })).links; draw(); } catch (e) { showToast(e.message, 'error'); draw(); } };
  const draw = () => {
    el.innerHTML = `<div class="card" style="margin-bottom:20px"><div class="section-header"><h2 class="section-title">Gehört dazu</h2>${may ? `<button type="button" class="btn btn-secondary btn-sm" data-add>${icon('plus')} Artikel</button>` : ''}</div>
      ${L.length ? L.map((l, i) => `<div style="display:flex;gap:8px 10px;align-items:center;flex-wrap:wrap;padding:8px 0"><a class="link-plain" style="flex:1 1 150px;min-width:0;overflow-wrap:anywhere" href="/item-detail.html?id=${esc(l.target)}">${esc(l.name)}</a>${may ? `<span style="display:flex;gap:6px;align-items:center"><input class="form-input" type="number" inputmode="numeric" min="1" max="999" value="${l.qty}" data-q="${i}" aria-label="Stück je Artikel" style="width:62px;text-align:center"><select class="form-select" data-m="${i}" aria-label="Art" style="width:auto"><option value="must">immer</option><option value="ask" ${l.mode === 'ask' ? 'selected' : ''}>anbieten</option></select><button type="button" class="btn btn-ghost btn-icon btn-sm" data-d="${i}" aria-label="Entfernen">${icon('trash')}</button></span>` : `<span class="muted">${l.qty} Stück${l.mode === 'ask' ? ', optional' : ''}</span>`}</div>`).join('') : '<div class="form-hint" style="margin:0">Was braucht dieser Artikel immer? Zum Beispiel Klemme, Sicherungsseil und Kabel. Beim Einplanen kommt es dann gleich mit auf die Packliste.</div>'}</div>`;
    const cp = () => L.map(l => ({ ...l }));
    el.querySelectorAll('[data-q]').forEach(x => x.addEventListener('change', () => { const n = cp(); n[x.dataset.q].qty = x.value; save(n); })); el.querySelectorAll('[data-m]').forEach(x => x.addEventListener('change', () => { const n = cp(); n[x.dataset.m].mode = x.value; save(n); })); el.querySelectorAll('[data-d]').forEach(x => x.addEventListener('click', () => save(cp().filter((_, i) => i !== +x.dataset.d))));
    const a = el.querySelector('[data-add]'); if (a) a.addEventListener('click', () => pickLinkTarget(itemId, L, t => save([...cp(), { target: t, qty: 1, mode: 'must' }])));
  };
  draw();
}
// Kurzanleitung am Artikel, Produkt oder Case (seit 3.411.19)
async function showGuideCard(el, kind, id) {
  if (!el) return; let d; try { d = await api.get(`/api/guides/for/${kind}/${encodeURIComponent(id)}`); } catch (e) { return; }
  const may = canWrite(kind === 'case' ? 'cases' : 'items'), g = d.guide; if (!g && !may) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="card" style="margin-bottom:20px"><div class="section-header"><h2 class="section-title">Kurzanleitung</h2>${g ? `<a class="btn btn-secondary btn-sm" href="/guide.html?id=${esc(g.id)}">Öffnen</a>` : ''}</div>${g ? `<div style="font-weight:600;overflow-wrap:anywhere">${esc(g.title)}</div><div class="form-hint" style="margin:2px 0 0">${g.public ? 'Per QR-Code ohne Anmeldung lesbar' : 'Nur für angemeldete Nutzer sichtbar'}</div>` : `<div class="form-hint" style="margin:0 0 10px">Aufbau, typische Fehler, Abbau. Helfer lesen sie per QR-Code am Gerät.</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-secondary btn-sm" data-new>Anlegen</button>${d.any ? '<button type="button" class="btn btn-ghost btn-sm" data-use>Vorhandene verwenden</button>' : ''}</div>`}</div>`;
  const n = el.querySelector('[data-new]'), u = el.querySelector('[data-use]');
  if (n) n.addEventListener('click', async () => { try { const r = await api.post('/api/guides', { kind, target: id }); location.href = '/guide.html?id=' + r.id; } catch (e) { showToast(e.message, 'error'); } });
  if (u) u.addEventListener('click', async () => { let L; try { L = (await api.get('/api/guides')).guides; } catch (e) { return showToast(e.message, 'error'); } const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Welche Anleitung?</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div style="display:grid;gap:8px;max-height:60vh;overflow:auto">${L.map(g => `<button type="button" class="btn btn-secondary" style="white-space:normal;height:auto" data-g="${esc(g.id)}">${esc(g.title)}</button>`).join('')}</div>`); m.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', async () => { try { await api.post(`/api/guides/${b.dataset.g}/targets`, { kind, target: id }); close(); showGuideCard(el, kind, id); } catch (e) { showToast(e.message, 'error'); } })); });
}
async function pickLinkTarget(itemId, L, onPick) {
  let I; try { I = await api.get('/api/items'); I = I.items || I; } catch (e) { return showToast(e.message, 'error'); }
  const me = I.find(i => i.id === itemId) || {}, skip = new Set([itemId, ...L.map(l => l.target)]), seen = new Set(), R = [];
  const used = new Set(I.filter(i => skip.has(i.id) && i.product_id).map(i => i.product_id)); if (me.product_id) used.add(me.product_id);
  I.forEach(i => { if (skip.has(i.id) || (i.product_id && (used.has(i.product_id) || seen.has(i.product_id)))) return; if (i.product_id) seen.add(i.product_id); R.push(i); });
  const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Was gehört dazu?</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div class="modal-body"><input class="form-input" type="search" placeholder="Artikel suchen" aria-label="Artikel suchen"><div data-l style="margin-top:8px;max-height:50vh;overflow:auto"></div></div>`);
  const q = m.querySelector('input'), l = m.querySelector('[data-l]'), draw = () => { const s = q.value.trim().toLowerCase(), F = R.filter(i => !s || `${i.name} ${i.manufacturer || ''} ${i.category_name || ''}`.toLowerCase().includes(s)); l.innerHTML = F.slice(0, 60).map(i => `<button type="button" class="btn btn-ghost btn-full" style="justify-content:flex-start;text-align:left;white-space:normal" data-t="${esc(i.id)}">${esc(i.name)}</button>`).join('') || '<div class="form-hint">Nichts gefunden.</div>'; };
  draw(); q.addEventListener('input', draw); l.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { close(); onPick(b.dataset.t); } }); setTimeout(() => q.focus(), 60);
}
async function confirmBooking(targets, start, end, extra) {
  let r;
  try { r = await api.post('/api/check-booking', Object.assign({ targets, start, end }, extra || {})); } catch (e) { return true; }
  const c = (r && r.conflicts) || [];
  if (!c.length) return true;
  const lines = c.slice(0, 8).map(x => `• ${x.name}: ${x.label}`);
  if (c.length > 8) lines.push(`… und ${c.length - 8} weitere`);
  return await askConfirm('Bitte prüfen:\n' + lines.join('\n') + '\n\nTrotzdem buchen?');
}

function overlayModal(html) {
  const m = document.createElement('div');
  m.className = 'modal-overlay';
  m.innerHTML = `<div class="modal" role="dialog" aria-modal="true" style="max-width:460px">${html}</div>`;
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('open'));
  const close = () => { m.classList.remove('open'); setTimeout(() => m.remove(), 200); };
  m.addEventListener('click', e => { if (e.target === m) close(); });
  m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  return { m, close };
}

// Defekt melden mit Beschreibung und Foto (seit 3.411.12): Scanner, Artikelseite und Reparaturliste
function openDefectDialog(item, onDone, opts = {}) {
  const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Defekt melden: ${esc(item.name)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <form class="modal-form">
      ${item.bulk ? `<div class="form-group"><label class="form-label" for="dd-q">Wie viele Stück?</label><input class="form-input" id="dd-q" type="number" inputmode="numeric" min="1" max="${opts.max || 9999}" value="1"></div>` : ''}
      <div class="form-group"><label class="form-label" for="dd-t">Was ist kaputt?</label><textarea class="form-input" id="dd-t" rows="3" maxlength="1000" placeholder="z. B. Wackelkontakt am XLR-Ausgang"></textarea></div>
      <div class="form-group"><label class="btn btn-secondary btn-full" style="cursor:pointer">${icon('camera')} <span id="dd-n">Foto hinzufügen</span><input type="file" id="dd-f" accept="image/*" multiple hidden></label></div>
      <div class="form-hint">Der Artikel wird als defekt markiert. Beim Ausbuchen und Einplanen wird dann gewarnt.</div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-danger" type="submit">Defekt melden</button></div></form>`);
  const f = m.querySelector('#dd-f'), ok = m.querySelector('[type=submit]');
  f.addEventListener('change', () => { m.querySelector('#dd-n').textContent = f.files.length ? `${f.files.length} ${f.files.length === 1 ? 'Foto' : 'Fotos'} gewählt` : 'Foto hinzufügen'; });
  m.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); ok.disabled = true;
    try {
      const r = await api.post('/api/repairs', { item_id: item.id, text: m.querySelector('#dd-t').value, qty: item.bulk ? m.querySelector('#dd-q').value : undefined });
      const bad = await uploadRepairPhotos(r.id, f.files);
      close(); showToast(bad ? 'Defekt gemeldet, aber ein Foto wurde nicht gespeichert: ' + bad : 'Defekt gemeldet', bad ? 'info' : 'success', bad ? 7000 : undefined); if (onDone) onDone();
    } catch (x) { showToast(x.message, 'error'); ok.disabled = false; }
  });
}
// Hinweis auf offene und frühere Schäden am Artikel
async function showRepairNote(el, itemId) {
  if (!el) return; let d; try { d = await api.get('/api/repairs?item_id=' + encodeURIComponent(itemId)); } catch (e) { return; }
  const href = '/repairs.html?item=' + encodeURIComponent(itemId), n = d.closed.length;
  el.innerHTML = d.open.length ? `<div class="notice notice-danger" style="margin-bottom:16px">${d.open.map(r => `<div style="overflow-wrap:anywhere"><b>${r.qty > 1 ? r.qty + '× ' : ''}${r.status === 'repair' ? 'In Reparatur' : 'Defekt gemeldet'}</b>${r.place ? ' bei ' + esc(r.place) : ''}${r.text ? ': ' + esc(r.text) : ''}</div>`).join('')}<a class="link" href="${href}">Zur Reparaturliste</a></div>`
    : n ? `<div class="form-hint" style="margin-bottom:12px"><a class="link" href="${href}">${n === 1 ? '1 frühere Reparatur' : n + ' frühere Reparaturen'}</a></div>` : '';
}
// Prüfungen am Artikel: Stand je Plan, eintragen und Verlauf (seit 3.411.13)
async function showCheckNote(el, itemId) {
  if (!el) return; let d; try { d = await api.get('/api/checks?item_id=' + encodeURIComponent(itemId)); } catch (e) { return; }
  const dd = x => x.split('-').reverse().join('.');
  if (!d.rows.length && !d.log.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="card" style="margin-bottom:20px"><div class="section-header"><h2 class="section-title">Prüfungen</h2></div>
    ${d.rows.map((r, i) => `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 0;flex-wrap:wrap"><div style="min-width:0;overflow-wrap:anywhere"><b>${esc(r.plan)}</b><div class="form-hint" style="margin:0">${r.last_at ? 'zuletzt ' + dd(r.last_at) : ''}</div></div><div style="display:flex;gap:8px;align-items:center">${checkBadge(r)}${canWrite('items') ? `<button type="button" class="btn btn-secondary btn-sm" data-ck="${i}">Geprüft</button>` : ''}</div></div>`).join('')}
    ${d.log.length ? `<details style="margin-top:8px"><summary class="form-label" style="cursor:pointer">Verlauf (${d.log.length})</summary>${d.log.map(l => `<div class="form-hint" style="overflow-wrap:anywhere">${dd(l.at)} · ${esc(l.plan_name)} · ${l.result === 'ok' ? 'bestanden' : '<span style="color:var(--red-text)">nicht bestanden</span>'}${l.user_name ? ' · ' + esc(l.user_name) : ''}${l.note ? ' · ' + esc(l.note) : ''}</div>`).join('')}</details>` : ''}</div>`;
  el.querySelectorAll('[data-ck]').forEach(b => b.addEventListener('click', () => openCheckDialog([d.rows[b.dataset.ck]], () => { if (typeof loadItem === 'function') loadItem(); else showCheckNote(el, itemId); })));
}
function checkBadge(r) {
  const dd = r.next_at ? r.next_at.split('-').reverse().join('.') : '';
  return r.state === 'never' ? '<span class="badge badge-subtle">Noch nicht geprüft</span>' : r.state === 'late' ? `<span class="badge badge-danger">Überfällig seit ${dd}</span>` : r.state === 'soon' ? `<span class="badge badge-warning">Fällig ${dd}</span>` : `<span class="badge badge-success">Bis ${dd}</span>`;
}
function openCheckDialog(rows, onDone) {
  const one = rows.length === 1, t = new Date().toLocaleDateString('sv-SE');
  const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Prüfung eintragen</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <form class="modal-form"><p style="margin:0 0 14px;overflow-wrap:anywhere">${one ? `<b>${esc(rows[0].name)}</b><br><span class="muted">${esc(rows[0].plan)}</span>` : `<b>${rows.length} Prüfungen</b>`}</p>
      <div class="form-group"><label class="form-label" for="ck-d">Geprüft am</label><input class="form-input" id="ck-d" type="date" max="${t}" value="${t}" required></div>
      <div class="form-group"><label class="form-label" for="ck-n">Bemerkung (optional)</label><input class="form-input" id="ck-n" maxlength="500" placeholder="z. B. Messwerte, Prüfer, Plakette"></div>
      ${one && rows[0].bulk ? '<div class="form-group"><label class="form-label" for="ck-q">Falls nicht bestanden: wie viele Stück?</label><input class="form-input" id="ck-q" type="number" inputmode="numeric" min="1" value="1"></div>' : ''}
      <div class="form-hint">Bei „Nicht bestanden“ ${one ? 'wird der Artikel' : 'werden die Artikel'} als defekt gemeldet.</div>
      <div class="modal-footer"><button type="submit" value="fail" class="btn btn-danger">Nicht bestanden</button><button type="submit" value="ok" class="btn btn-success">Bestanden</button></div></form>`);
  m.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); const res = (e.submitter && e.submitter.value) || 'ok', bs = m.querySelectorAll('[type=submit]'); bs.forEach(b => { b.disabled = true; });
    try { await api.post('/api/checks/done', { entries: rows.map(r => ({ plan_id: r.plan_id, item_id: r.item_id })), at: m.querySelector('#ck-d').value, note: m.querySelector('#ck-n').value, result: res, qty: (m.querySelector('#ck-q') || {}).value }); close(); showToast(res === 'ok' ? 'Prüfung eingetragen' : 'Eingetragen und als defekt gemeldet', 'success'); if (onDone) onDone(); }
    catch (x) { showToast(x.message, 'error'); bs.forEach(b => { b.disabled = false; }); }
  });
}
async function uploadRepairPhotos(id, files) {
  let bad = ''; for (const x of [...files].slice(0, 6)) { const d = new FormData(); d.append('file', x); try { await api.upload(`/api/repairs/${id}/photo`, d); } catch (e) { bad = e.message; } } return bad;
}

// Notfall-Entnahme eines fest verbauten Artikels: Ansprechpartner sichtbar, Grund Pflicht, Entnehmer wählen
async function openEmergencyModal(item, onDone) {
  const { m, close } = overlayModal(`
    <div class="modal-header"><div class="modal-title">Notfall-Entnahme: ${esc(item.name)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <div class="modal-form">
      <div class="notice notice-danger" style="margin-bottom:12px">
        <div class="notice-title">Fest verbaut / Privatgerät: ${esc(fixedWhere(item))}</div>
        <div class="notice-text">${item.installed_contact_name ? `Ansprechpartner: <strong>${esc(item.installed_contact_name)}</strong> – bitte vorher Bescheid geben.` : 'Es ist noch kein Ansprechpartner eingetragen.'}</div>
      </div>
      <div class="form-group"><label class="form-label" for="em-reason">Grund *</label><input class="form-input" id="em-reason" maxlength="200" placeholder="z. B. Ersatz für defekte Kamera bei Dreh X" /></div>
      <div class="form-group"><label class="form-label">Wer entnimmt es?</label><div class="user-select-grid" id="em-users"><div class="loading-spinner"></div></div></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button></div>
    </div>`);
  try {
    const users = await api.get('/api/users');
    const cur = getCurrentUser();
    m.querySelector('#em-users').innerHTML = users.map(u => `<button type="button" class="user-select-btn" data-user="${esc(u.id)}" style="--user-color:${esc(u.color)}">${renderAvatar(u, 44)}<span>${esc(u.name)}</span></button>`).join('');
    m.querySelectorAll('.user-select-btn').forEach(btn => btn.addEventListener('click', async () => {
      const reason = m.querySelector('#em-reason').value.trim();
      if (reason.length < 3) { showToast('Bitte zuerst den Grund angeben.', 'error'); m.querySelector('#em-reason').focus(); return; }
      try {
        await api.post(`/api/items/${item.id}/checkout`, { user_id: btn.dataset.user, emergency: true, notes: reason });
        close(); showToast('Entnommen – nach der Rückgabe bitte wieder einbauen', 'success'); onDone && onDone();
      } catch (e) { showToast(e.message, 'error'); }
    }));
  } catch (e) { showToast(e.message, 'error'); }
}

// + Exemplar: weiteres Exemplar eines vorhandenen Artikels mit neuem QR-Code. onDone(items) mit den neuen Artikeln.
function openAddUnitModal(itemId, name, onDone) {
  const { m, close } = overlayModal(`
    <div class="modal-header"><div class="modal-title">Weiteres Exemplar: ${esc(name)}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <form class="modal-form" id="unit-form">
      <p class="form-hint" style="margin:0 0 12px">Das Exemplar gehört zum selben Produkt: Name, Produktdaten, Bilder und Preise sind gemeinsam, jedes Exemplar bekommt einen eigenen QR-Code.</p>
      <div class="form-grid">
        <div class="form-group"><label class="form-label" for="unit-count">Anzahl</label><input class="form-input" id="unit-count" type="number" min="1" max="20" value="1" /></div>
        <div class="form-group" id="unit-serial-wrap"><label class="form-label" for="unit-serial">Seriennummer (optional)</label><input class="form-input" id="unit-serial" maxlength="80" /></div>
        <div class="form-group" id="unit-label-wrap"><label class="form-label" for="unit-label">Kennzeichnung (optional)</label><input class="form-input" id="unit-label" maxlength="40" placeholder="z. B. Nr. 3, links" /></div>
      </div>
      <label class="check-row" style="font-size:13.5px"><input type="checkbox" id="unit-parts" checked /> Zubehör übernehmen</label>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button type="submit" class="btn btn-primary">Anlegen</button></div>
    </form>`);
  const cnt = m.querySelector('#unit-count');
  cnt.addEventListener('input', () => { m.querySelector('#unit-serial-wrap').style.display = m.querySelector('#unit-label-wrap').style.display = (parseInt(cnt.value, 10) || 1) > 1 ? 'none' : ''; });
  m.querySelector('#unit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api.post(`/api/items/${itemId}/duplicate`, { count: cnt.value, serial_number: m.querySelector('#unit-serial').value, unit_label: m.querySelector('#unit-label').value, copy_parts: m.querySelector('#unit-parts').checked });
      close();
      showToast(r.items.length > 1 ? `${r.items.length} Exemplare angelegt` : 'Exemplar angelegt', 'success');
      onDone && onDone(r.items);
    } catch (err) { showToast(err.message, 'error'); }
  });
  setTimeout(() => cnt.focus(), 50);
}


// ── Termine (seit 3.13): gemeinsames Formular für Kalender und Projektseite ──
// opts: { event?: bestehender Termin, project_id?: vorbelegt, date?: Vorgabe, onDone: fn }
async function openEventModal(opts = {}) {
  const ev = opts.event || opts.prefill || {};
  let projects = [];
  try { projects = (await api.get('/api/projects')).filter(p => p.status !== 'archived'); } catch (e) {}
  const pid = opts.event ? ev.project_id : (opts.project_id || '');
  const proj = projects.find(p => p.id === pid);
  const today = new Date().toLocaleDateString('sv-SE');
  const date = ev.date || opts.date || (proj && proj.start_date && proj.start_date > today ? proj.start_date : today);
  const kind = opts.event ? ev.kind : opts.kind, isPhase = kind === 'setup' || kind === 'teardown';
  const heading = opts.event ? (kind === 'setup' ? 'Aufbau bearbeiten' : kind === 'teardown' ? 'Abbau bearbeiten' : 'Termin bearbeiten') : (kind === 'setup' ? 'Aufbautag eintragen' : kind === 'teardown' ? 'Abbautag eintragen' : 'Termin eintragen');
  const { m, close } = overlayModal(`
    <div class="modal-header"><div><div class="modal-title">${heading}</div><div class="form-hint" style="margin:3px 0 0">${isPhase ? 'Auf- und Abbautage erscheinen im Zeitplan gebündelt.' : 'Erscheint im Zeitplan des Projekts und im Kalender.'}</div></div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <form class="modal-form ev-form" id="ev-form">
      <div class="form-group"><label class="form-label" for="ev-title">Titel *</label><input class="form-input" id="ev-title" maxlength="150" required placeholder="z. B. Aufbau, Show, Abbau" value="${esc(ev.title || (opts.kind === 'setup' ? 'Aufbau' : opts.kind === 'teardown' ? 'Abbau' : ''))}" /></div>
      <div class="form-group"><label class="form-label" for="ev-project">Projekt</label>
        <select class="form-select" id="ev-project"><option value="">Kein Projekt</option><option value="__new__">+ Neues Projekt anlegen …</option>${projects.map(p => `<option value="${esc(p.id)}" ${p.id === pid ? 'selected' : ''}>${esc(p.name)}${p.start_date ? ' (' + esc(formatDate(p.start_date)) + (p.end_date && p.end_date !== p.start_date ? '–' + esc(formatDate(p.end_date)) : '') + ')' : ''}</option>`).join('')}</select>
        <input class="form-input" id="ev-newproj" maxlength="150" placeholder="Name des neuen Projekts" style="display:none;margin-top:8px" />
        <div id="ev-extend-row" style="display:none;font-size:12.5px;margin-top:6px;color:var(--accent-text)"><span id="ev-hint"></span></div></div>
      <div class="ev-when">
        <div class="form-group"><label class="form-label" for="ev-date">Datum *</label><input type="date" class="form-input" id="ev-date" required value="${esc(date)}" /></div>
        <div class="${isPhase ? 'form-grid' : 'form-grid-3'}">
          ${isPhase ? `<div class="form-group"><label class="form-label" for="ev-start">Von</label><input type="time" class="form-input" id="ev-start" value="${esc(ev.start_time || '')}" /></div>`
            : `<div class="form-group"><label class="form-label" for="ev-meet">Treffen ab</label><input type="time" class="form-input" id="ev-meet" value="${esc(ev.meet_time || '')}" /></div>
          <div class="form-group"><label class="form-label" for="ev-official">Eventbeginn</label><input type="time" class="form-input" id="ev-official" value="${esc(ev.official_start || ev.start_time || '')}" /></div>`}
          <div class="form-group"><label class="form-label" for="ev-end">${isPhase ? 'Bis' : 'Ende'}</label><input type="time" class="form-input" id="ev-end" value="${esc(ev.end_time || '')}" /></div>
        </div>
        <div class="form-hint">${isPhase ? 'Ohne Uhrzeit steht der Tag im Kalender-Abo ganztägig, ohne Ende dauert er 2 Stunden.' : 'Treffen ab: wann ihr da sein müsst. Eventbeginn: offizieller Start. Ohne Uhrzeit ganztägig im Kalender-Abo, ohne Ende 2 Stunden.'}</div>
        <div class="ev-nd" id="ev-nd" hidden>Endet nach Mitternacht, also am Folgetag.</div>
      </div>
      <div class="form-group"><label class="form-label" for="ev-people">Personen</label><input class="form-input" id="ev-people" maxlength="300" placeholder="z. B. Alex, Kim, Techniker vor Ort" value="${esc(ev.people || '')}" /><div class="ev-quick" id="ev-quick" aria-label="Schnellauswahl Personen"></div></div>
      <div class="form-group"><label class="form-label" for="ev-notes">Bemerkung</label><textarea class="form-textarea" id="ev-notes" maxlength="2000" rows="3" placeholder="Optional">${esc(ev.notes || '')}</textarea></div>
      <div class="switch-row ev-feedrow"><div class="switch-row-text"><div class="switch-row-title">Im Kalender-Abo anzeigen</div><div class="switch-row-sub">Wirkt, wenn das Projekt im Kalender-Abo ist.</div></div><label class="switch"><input type="checkbox" id="ev-feed" ${ev.in_feed === 0 ? '' : 'checked'}><span></span></label></div>
      <div class="modal-footer ev-foot">
        ${opts.event ? '<button type="button" class="btn btn-ghost" id="ev-del" style="margin-right:auto;color:var(--danger)">Löschen</button>' : ''}
        <button type="button" class="btn btn-secondary" data-close>Abbrechen</button>
        <button type="submit" class="btn btn-primary">Speichern</button>
      </div>
    </form>`);
  m.querySelector('.modal').style.maxWidth = '540px';
  const $ = id => m.querySelector('#' + id);
  const ndUpd = () => { const st = ($('ev-start') || $('ev-official') || {}).value || ($('ev-meet') || {}).value || '', en = $('ev-end').value; $('ev-nd').hidden = !(st && en && en < st); };
  ['ev-start', 'ev-meet', 'ev-official', 'ev-end'].forEach(i => $(i) && $(i).addEventListener('input', ndUpd)); ndUpd();
  const outside = () => {
    const p = projects.find(x => x.id === $('ev-project').value), d = $('ev-date').value;
    return p && p.start_date && d && (d < p.start_date || (p.end_date && d > p.end_date)) ? p : null;
  };
  const hint = () => {
    $('ev-newproj').style.display = $('ev-project').value === '__new__' ? '' : 'none';
    const p = outside();
    $('ev-extend-row').style.display = p ? '' : 'none';
    $('ev-hint').textContent = p ? 'Das Datum liegt außerhalb des Projekt-Zeitraums – der Zeitraum wird beim Speichern automatisch angepasst.' : '';
  };
  $('ev-project').addEventListener('change', hint); $('ev-date').addEventListener('change', hint); hint();
  // Schnellauswahl: hinterlegte Nutzer und Personen, die in Terminen dieses Projekts schon vorkommen
  (async () => {
    try {
      const names = [];
      const add = n => { n = String(n || '').trim(); if (n && !names.some(x => x.toLowerCase() === n.toLowerCase())) names.push(n); };
      try { (typeof currentProject !== 'undefined' && currentProject && currentProject.events || []).forEach(x => String(x.people || '').split(/[,;]/).forEach(add)); } catch (e) { }
      (await api.get('/api/users')).forEach(u => add(u.name));
      const inp = $('ev-people'), box = $('ev-quick'); if (!inp || !box) return;
      const cur = () => inp.value.split(/[,;]/).map(s => s.trim()).filter(Boolean);
      const draw = () => { const sel = cur().map(s => s.toLowerCase()); box.innerHTML = names.map(n => `<button type="button" class="ev-q ${sel.includes(n.toLowerCase()) ? 'on' : ''}" data-n="${esc(n)}">${esc(n)}</button>`).join(''); };
      box.addEventListener('click', e => { const b = e.target.closest('.ev-q'); if (!b) return; const n = b.dataset.n, l = cur(), i = l.findIndex(x => x.toLowerCase() === n.toLowerCase()); if (i >= 0) l.splice(i, 1); else l.push(n); inp.value = l.join(', '); draw(); });
      inp.addEventListener('input', draw); draw();
    } catch (e) { }
  })();
  m.querySelector('#ev-form').addEventListener('submit', async e => {
    e.preventDefault();
    const body = { title: $('ev-title').value, project_id: $('ev-project').value || null, date: $('ev-date').value,
      start_time: $('ev-start') ? $('ev-start').value : ($('ev-official') ? $('ev-official').value : ''), end_time: $('ev-end').value, people: $('ev-people').value, notes: $('ev-notes').value, in_feed: $('ev-feed') && !$('ev-feed').checked ? 0 : 1, meet_time: $('ev-meet') ? $('ev-meet').value : '', official_start: $('ev-official') ? $('ev-official').value : '' };
    if (!opts.event && opts.kind) body.kind = opts.kind;
    try {
      if (body.project_id === '__new__') {
        const nm = $('ev-newproj').value.trim();
        if (!nm) { $('ev-newproj').focus(); return showToast('Bitte einen Projektnamen eingeben.', 'warning'); }
        const np = await api.post('/api/projects', { name: nm, start_date: body.date, end_date: body.date });
        body.project_id = np.id;
      }
      const saved = opts.event ? await api.put('/api/events/' + ev.id, body) : await api.post('/api/events', body);
      close();
      const x = saved && saved.project_extended;
      showToast(x ? `Termin gespeichert – Projektzeitraum angepasst (${formatDate(x.start_date)} – ${formatDate(x.end_date)})` : 'Termin gespeichert', 'success', x ? 5000 : 3200);
      if (opts.onDone) opts.onDone();
    } catch (err) { showToast(err.message, 'error'); }
  });
  const del = m.querySelector('#ev-del');
  if (del) del.addEventListener('click', async () => {
    if (!await askConfirm('Termin löschen?')) return;
    try { await api.del('/api/events/' + ev.id); close(); showToast('Termin gelöscht', 'success'); if (opts.onDone) opts.onDone(); }
    catch (err) { showToast(err.message, 'error'); }
  });
}

function eventTimeText(e) {
  return e.start_time ? e.start_time + (e.end_time ? '–' + e.end_time + (e.end_time < e.start_time ? ' (+1 Tag)' : '') : '') + ' Uhr' : '';
}


// iCal-Download (Anmeldung per Header, deshalb als Blob statt Link)
// Einheitliche Export-Dateinamen: "Projekt – Plan – Art – v3 – 2026-11-21.ext" (Zähler und Namen kommen vom Server)
// Optionen: plan/project (Zuordnung), ctx (freier Kontext, z. B. "Case Rack 3"), title, art, after, ext, scope; stable: fester Name ohne v/Datum
// (nur für Dinge mit eigener Nummer); nover: ohne Zähler. Fällt der Server aus, kommt Datum + Uhrzeit in den Namen, damit nichts kollidiert.
async function exportName(o, fallback) {
  try { const r = await api.post('/api/export-name', o); if (r && r.name) return r.name; } catch (e) {}
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const base = [o.ctx, o.title, o.art || fallback, o.after].filter(Boolean).join(' – ') || fallback || 'Export';
  return `${String(base).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').slice(0, 120)} – ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${o.ext || 'pdf'}`;
}
// Fester Name für Dinge, die durch ihre Nummer eindeutig sind (QR-Code eines Artikels): sofort, ohne Server
function exportStable(ext, ...parts) {
  const t = parts.map(x => String(x || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60)).filter((x, i, a) => x && a.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i);
  return (t.join(' – ') || 'Export') + '.' + String(ext || 'png').replace(/^\./, '');
}
function saveBlobAs(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

// Kalender-Abo (3.398.29): Adresse für Apple Kalender & Co.
// Hinweise, warum ein Abo leer bleibt: nichts im Abo markiert, oder Adresse für Apple nicht erreichbar
function calFeedWarn(f) {
  const out = []; let h = ''; try { h = new URL(f.url).hostname; } catch (e) {}
  if (!f.projects) out.push('Kein Projekt ist im Abo. Setze im Projekt-Zeitplan den Haken „Im Kalender-Abo“, sonst bleibt der Kalender leer.');
  else out.push(`Aktuell im Abo: ${f.projects} Projekt${f.projects === 1 ? '' : 'e'}, ${f.events} Kalendereintr${f.events === 1 ? 'ag' : 'äge'}.`);
  const priv = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)|\.(local|lan|home|internal|fritz\.box)$|^[^.]+$/i.test(h), plain = /^http:/i.test(f.url);
  if (priv || plain) out.push('Achtung: ' + (priv ? 'Diese Adresse ist nur in deinem Netz erreichbar. ' : '') + (plain ? 'Sie ist nicht per HTTPS gesichert. ' : '') + 'Ein in iCloud angelegtes Abo wird von Apples Servern abgerufen und bleibt dann leer. Wähle beim Abonnieren „Auf meinem Mac“ (dann holt der Mac selbst ab, und das iPhone bekommt nichts) oder stelle TechWaWi unter einer öffentlichen HTTPS-Adresse bereit.');
  return `<div class="form-hint" style="margin-top:10px">${out.map(esc).join('<br>')}</div>`;
}
async function openCalendarFeed() {
  let f; try { f = await api.get('/api/calendar/feed'); } catch (e) { return showToast(e.message, 'error'); }
  const { m, close } = overlayModal(`
    <div class="modal-header"><div><div class="modal-title">Kalender-Abo</div><div class="form-hint" style="margin:2px 0 0">Projekte mit gesetztem Haken „Im Kalender-Abo“ erscheinen automatisch in deinem Kalender.</div></div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <div class="modal-form">
      <a class="btn btn-primary" id="cf-open" href="${esc(f.webcal)}">In Apple Kalender öffnen</a>
      <div class="form-group" style="margin-top:14px"><label class="form-label" for="cf-url">Oder Adresse kopieren</label><input class="form-input" id="cf-url" readonly value="${esc(f.url)}" onfocus="this.select()"></div>
      ${calFeedWarn(f)}
      <div class="form-hint" id="cf-chk" style="margin-top:6px">Erreichbarkeit wird geprüft …</div>
      <div class="form-hint">In Apple Kalender: Ablage → Neues Kalenderabonnement. Das iPhone übernimmt das Abo über iCloud. Der Kalender ist nur lesbar und aktualisiert sich ungefähr stündlich. Die Adresse ist geheim, wer sie kennt, sieht die Projekttermine.</div>
      <div class="modal-footer"><button type="button" class="btn btn-ghost" id="cf-copy">Adresse kopieren</button><button type="button" class="btn btn-ghost" id="cf-reset" style="margin-right:auto;color:var(--danger)">Adresse erneuern</button><button type="button" class="btn btn-secondary" data-close>Schließen</button></div>
    </div>`);
  // Selbsttest: Adresse ohne Anmeldung abrufen, so wie Apple es tut. Liefert sie kein iCalendar, steht ein Login davor (z. B. ein vorgeschalteter Zusatz-Login am Proxy).
  (async () => { const el = m.querySelector('#cf-chk'); if (!el) return; try {
      const r = await fetch(f.url, { credentials: 'omit', redirect: 'manual', cache: 'no-store' }); const t = r.type === 'opaqueredirect' ? '' : await r.text();
      if (r.ok && /^BEGIN:VCALENDAR/.test(t)) { el.textContent = 'Geprüft: Die Adresse liefert den Kalender auch ohne Anmeldung.'; el.style.color = 'var(--green-text)'; }
      else { el.textContent = 'Achtung: Ohne Anmeldung kommt hier kein Kalender an' + (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403 || /<html/i.test(t) ? ' (Weiterleitung zu einer Anmeldeseite). Steht vor TechWaWi ein Zusatz-Login, muss der Pfad /cal/ davon ausgenommen werden, sonst bleibt das Abo in Apple Kalender leer.' : ` (Antwort ${r.status}).`); el.style.color = 'var(--orange-text)'; }
    } catch (e) { el.textContent = 'Erreichbarkeit nicht prüfbar (' + (e.message || 'Netzwerkfehler') + '). Steht ein Zusatz-Login vor TechWaWi, muss /cal/ davon ausgenommen sein.'; } })();
  m.querySelector('#cf-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(m.querySelector('#cf-url').value); showToast('Adresse kopiert', 'success'); } catch (e) { m.querySelector('#cf-url').select(); } });
  m.querySelector('#cf-reset').addEventListener('click', async (ev) => {
    const b = ev.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Wirklich erneuern? Die alte Adresse hört auf zu funktionieren'; return; }
    try { const n = await api.post('/api/calendar/feed/reset', {}); m.querySelector('#cf-url').value = n.url; m.querySelector('#cf-open').href = n.webcal; b.dataset.sure = ''; b.textContent = 'Adresse erneuern'; showToast('Neue Adresse erstellt. Das alte Abo ist ungültig.', 'success', 5000); } catch (e) { showToast(e.message, 'error'); }
  });
}
async function downloadIcs(path) {
  try {
    const r = await fetch(path, { headers: { 'x-auth-token': localStorage.getItem('wawi_token') || '' } });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Download fehlgeschlagen');
    const cd = r.headers.get('content-disposition') || '';
    let name = 'termin.ics';
    const star = cd.match(/filename\*=UTF-8''([^;]+)/i);
    if (star) { try { name = decodeURIComponent(star[1]); } catch (e) {} } else { const m = cd.match(/filename="([^"]+)"/); if (m) name = m[1]; }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (e) { showToast(e.message, 'error'); }
}

// ─── Lagerort- & Case-Auswahl mit Suche und Gruppen (seit 3.63) ─────────────
// Legt sich über die vorhandenen <select>-Felder: Die Liste bleibt (unsichtbar) die Quelle der Wahrheit –
// Wert setzen, Speichern, Sperren und Pflichtfeld funktionieren wie bisher.
const PICKER_IDS = {
  location: ['item-location', 'edit-location', 'ue-loc', 'qe-loc', 'bl-loc', 'case-location', 'ret-loc', 'cx-loc'],
  case: ['item-case', 'edit-case', 'ue-case']
};
const pickerCache = { location: null, case: null, category: null, at: {} };
async function pickerData(type, fresh) {
  if (type === 'generic') return {};
  if (!fresh && pickerCache[type] && Date.now() - pickerCache.at[type] < 60000) return pickerCache[type];
  try {
    const list = await api.get(type === 'location' ? '/api/locations' : type === 'category' ? '/api/categories' : '/api/cases');
    pickerCache[type] = Object.fromEntries((Array.isArray(list) ? list : []).map(x => [x.id, x]));
    pickerCache.at[type] = Date.now();
  } catch (e) { pickerCache[type] = pickerCache[type] || {}; }
  return pickerCache[type];
}
const PK_VALUE = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
function enhancePicker(sel, type) {
  if (sel._pk) return;
  sel._pk = true;
  const trig = document.createElement('button');
  trig.type = 'button';
  trig.className = 'pk-trigger';
  trig.setAttribute('aria-haspopup', 'listbox');
  sel.classList.add('pk-native');
  sel.tabIndex = -1;
  sel.after(trig);
  const caseColor = (c) => esc(c && c.color || 'var(--accent)');
  const paint = () => {
    const d = pickerCache[type] || {};
    const o = sel.selectedOptions && sel.selectedOptions[0];
    const v = o ? o.value : '';
    trig.disabled = sel.disabled;
    trig.title = sel.title || '';
    if (sel.id) trig.setAttribute('aria-label', (document.querySelector(`label[for="${sel.id}"]`) || {}).textContent || (type === 'location' ? 'Lagerort' : type === 'category' ? 'Kategorie' : 'Case'));
    if (type === 'generic') { trig.innerHTML = `<span class="pk-tx"${v ? '' : ' style="color:var(--text-muted)"'}>${esc(o ? o.textContent.trim() : 'Bitte wählen')}</span>${icon('chevron')}`; return; }
    if (!v) { trig.innerHTML = `<span class="pk-ph">${esc(o ? o.textContent : 'Bitte wählen')}</span>${icon('chevron')}`; return; }
    const x = d[v];
    if (type === 'category') {
      const par = x && x.parent_id && d[x.parent_id];
      trig.innerHTML = `<span class="pk-ic" style="color:${esc(x && x.color || 'var(--accent)')}">${catIcon(x && x.icon)}</span><span class="pk-tx">${esc(x ? (par ? par.name + ' › ' : '') + x.name : o.textContent.trim())}</span>${icon('chevron')}`;
    } else if (type === 'location') {
      trig.innerHTML = `<span class="pk-ic" style="color:${esc(x && x.owner_color || 'var(--text-muted)')}">${icon('pin')}</span><span class="pk-tx">${esc(x ? x.name : o.textContent)}</span>${x && x.owner_name ? `<span class="pk-meta">${esc(x.owner_name)}</span>` : ''}${icon('chevron')}`;
    } else {
      trig.innerHTML = `<span class="pk-sq" style="background:${caseColor(x)}">${icon('case')}</span><span class="pk-tx">${esc(x ? x.name : o.textContent.trim())}</span>${x && x.location_name ? `<span class="pk-meta">${esc(x.location_name)}</span>` : ''}${icon('chevron')}`;
    }
  };
  Object.defineProperty(sel, 'value', { configurable: true, get() { return PK_VALUE.get.call(this); }, set(v) { PK_VALUE.set.call(this, v); paint(); } });
  new MutationObserver(paint).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected', 'title'] });
  sel.addEventListener('change', () => { trig.classList.remove('pk-invalid'); paint(); });
  sel.addEventListener('focus', () => trig.focus());
  sel.addEventListener('invalid', () => { trig.classList.add('pk-invalid'); trig.focus(); });
  trig.addEventListener('click', () => openPicker(sel, trig, type));
  trig.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(sel, trig, type); } });
  paint();
  pickerData(type).then(paint);
}

async function openPicker(sel, trig, type) {
  if (sel.disabled || document.querySelector('.pk-pop')) return;
  const d = await pickerData(type);
  const me = getCurrentUser() || {}, meId = me.userId || me.id;
  const cur = sel.value;
  const opts = [...sel.options].filter(o => !o.hidden).map(o => ({ value: o.value, text: o.textContent.trim(), disabled: o.disabled, x: d[o.value], g: o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '' }));
  const sheet = window.matchMedia('(max-width: 600px)').matches;
  const back = document.createElement('div'); back.className = 'pk-back' + (sheet ? ' sheet' : '');
  const pop = document.createElement('div'); pop.className = 'pk-pop' + (sheet ? ' sheet' : '');
  const ph = type === 'generic' ? 'Suchen …' : type === 'location' ? 'Lagerort oder Person suchen …' : type === 'category' ? 'Kategorie suchen …' : 'Case suchen – Name, Inhalt, Lagerort …';
  pop.innerHTML = `${sheet ? `<div class="pk-sheet-head"><b>${type === 'generic' ? esc(sel.dataset.pkTitle || 'Auswählen') : type === 'location' ? 'Lagerort wählen' : type === 'category' ? 'Kategorie wählen' : 'Case wählen'}</b><button type="button" class="modal-close" aria-label="Schließen">×</button></div>` : ''}
    <div class="pk-search">${icon('search')}<input type="search" placeholder="${ph}" autocomplete="off" aria-label="Suchen" /></div>
    <div class="pk-list" role="listbox"></div>`;
  document.body.append(back, pop);
  const input = pop.querySelector('input'), listEl = pop.querySelector('.pk-list');

  // Gruppen: Lagerorte nach Ansprechpartner (eigene zuerst), Cases nach Lagerort
  const gOrder = {};
  const groupOf = (o) => {
    if (!o.value) return null;
    if (type === 'generic') { const k = o.g || ''; if (!(k in gOrder)) gOrder[k] = Object.keys(gOrder).length; return { key: 'g' + k, label: k, sort: String(100 + gOrder[k]) }; }
    if (type === 'category') {
      const x = o.x || {}, top = x.parent_id ? d[x.parent_id] : x;
      const kids = top && top.id ? Object.values(d).some(c => c.parent_id === top.id) : false;
      return kids ? { key: 't' + top.id, label: top.name, color: null, icon: null, sort: '1' + top.name.toLowerCase() } : { key: '~', label: 'Weitere Kategorien', sort: '2' };
    }
    if (type === 'location') {
      const x = o.x || {};
      if (!x.owner_user_id) return { key: '~', label: 'Ohne Ansprechpartner', sort: '2' };
      return { key: x.owner_user_id, label: x.owner_user_id === meId ? `Bei mir · ${x.owner_name}` : x.owner_name, color: x.owner_color, sort: (x.owner_user_id === meId ? '0' : '1') + (x.owner_name || '').toLowerCase() };
    }
    const x = o.x || {};
    return x.location_name ? { key: 'l' + x.location_id, label: x.location_name, icon: 'pin', sort: '1' + x.location_name.toLowerCase() } : { key: '~', label: 'Ohne Lagerort', sort: '2' };
  };
  const hay = (o) => {
    const x = o.x || {};
    return (o.text + ' ' + (type === 'category' ? [x.parent_id && d[x.parent_id] && d[x.parent_id].name] : type === 'location' ? [x.owner_name, x.description] : [x.product_name, x.location_name, x.description, x.parts_text]).filter(Boolean).join(' ')).toLowerCase();
  };
  const row = (o) => {
    const x = o.x || {}, on = o.value === cur;
    let lead, meta = '';
    if (!o.value) lead = `<span class="pk-ic muted">${icon('x')}</span>`;
    else if (type === 'category') { lead = `<span class="pk-ic" style="color:${esc(x.color || 'var(--accent)')}">${catIcon(x.icon)}</span>`; meta = x.item_count != null ? `${x.item_count} Artikel` : ''; }
    else if (type === 'generic') { lead = ''; }
    else if (type === 'location') { lead = `<span class="pk-ic" style="color:${esc(x.owner_color || 'var(--text-muted)')}">${icon('pin')}</span>`; meta = x.item_count != null ? `${x.item_count} Artikel` : ''; }
    else { lead = `<span class="pk-sq" style="background:${esc(x.color || 'var(--accent)')}">${icon('case')}</span>`; meta = [x.product_name, x.item_count != null ? `${x.item_count} Artikel` : '', x.checked_out_by ? 'unterwegs' : ''].filter(Boolean).join(' · '); }
    return `<div class="pk-row${on ? ' on' : ''}${o.disabled ? ' dis' : ''}" role="option" aria-selected="${on}" data-v="${esc(o.value)}">${lead}<span class="pk-rt"><span class="pk-name">${esc(type === 'category' && x.name && !x.parent_id && Object.values(d).some(c => c.parent_id === x.id) ? x.name + ' (allgemein)' : x.name || o.text)}</span>${meta ? `<span class="pk-sub">${esc(meta)}</span>` : ''}</span>${on ? `<span class="pk-check">${icon('check')}</span>` : ''}</div>`;
  };
  const draw = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = opts.filter(o => !words.length || (o.value && words.every(w => hay(o).includes(w))));
    const empties = hits.filter(o => !o.value), groups = {};
    hits.filter(o => o.value).forEach(o => { const g = groupOf(o); (groups[g.key] = groups[g.key] || { ...g, items: [] }).items.push(o); });
    const gs = Object.values(groups).sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
    const nm = (o) => (type === 'category' && o.x && o.x.parent_id ? '1' : '0') + (o.x && o.x.name || o.text);
    if (type !== 'generic') gs.forEach(g => g.items.sort((a, b) => nm(a).localeCompare(nm(b), 'de')));
    const head = (g) => !g.label ? "" : `<div class="pk-group">${g.color ? `<span class="pk-av" style="background:${esc(g.color)}">${esc((g.label.replace(/^Bei mir · /, '')[0] || '?').toUpperCase())}</span>` : g.icon ? icon(g.icon) : ''}<span>${esc(g.label)}</span><em>${g.items.length}</em></div>`;
    listEl.innerHTML = empties.map(row).join('') + gs.map(g => head(g) + g.items.map(row).join('')).join('') || `<div class="pk-empty">Nichts gefunden.</div>`;
    active = -1;
    const on = listEl.querySelector('.pk-row.on'); if (on && !words.length) { on.scrollIntoView({ block: 'nearest' }); }
  };
  let active = -1;
  const rows = () => [...listEl.querySelectorAll('.pk-row:not(.dis)')];
  const mark = (i) => { const r = rows(); r.forEach(x => x.classList.remove('act')); if (r[i]) { r[i].classList.add('act'); r[i].scrollIntoView({ block: 'nearest' }); } active = i; };
  const close = () => { back.remove(); pop.remove(); window.removeEventListener('resize', close); document.removeEventListener('scroll', onScroll, true); };
  const choose = (v) => { PK_VALUE.set.call(sel, v); sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); close(); trig.focus(); };
  const onScroll = (e) => { if (!pop.contains(e.target)) place(); };
  listEl.addEventListener('click', (e) => { const r = e.target.closest('.pk-row'); if (r && !r.classList.contains('dis')) choose(r.dataset.v); });
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => {
    const r = rows();
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(r.length - 1, active + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, active - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); const t = r[active] || (input.value.trim() && r.find(x => x.dataset.v)); if (t) choose(t.dataset.v); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); trig.focus(); }
  });
  back.addEventListener('pointerdown', close);
  const x = pop.querySelector('.modal-close'); if (x) x.addEventListener('click', close);
  // Am Feld ausrichten (unten, sonst oben) – wandert beim Scrollen mit
  let side = null;
  function place() {
    if (sheet) return;
    const rc = trig.getBoundingClientRect();
    if (rc.bottom < 0 || rc.top > innerHeight) { close(); return; }
    const w = Math.max(rc.width, 320), below = innerHeight - rc.bottom - 12, above = rc.top - 12;
    if (!side) side = below >= 280 || below >= above ? 'down' : 'up';
    pop.style.width = w + 'px';
    pop.style.left = Math.max(8, Math.min(rc.left, innerWidth - w - 8)) + 'px';
    if (side === 'down') { pop.style.top = rc.bottom + 4 + 'px'; pop.style.bottom = ''; pop.style.maxHeight = Math.max(160, Math.min(440, below)) + 'px'; }
    else { pop.style.bottom = innerHeight - rc.top + 4 + 'px'; pop.style.top = ''; pop.style.maxHeight = Math.max(160, Math.min(440, above)) + 'px'; }
  }
  if (!sheet) {
    trig.scrollIntoView({ block: 'nearest' });
    place();
    window.addEventListener('resize', close);
    document.addEventListener('scroll', onScroll, true);
  }
  draw();
  if (!window.matchMedia('(pointer: coarse)').matches) input.focus();
}

// Felder automatisch aufwerten – auch in später geöffneten Dialogen
(function autoPickers() {
  const scan = () => Object.entries(PICKER_IDS).forEach(([type, ids]) => ids.forEach(id => { const el = document.getElementById(id); if (el && el.tagName === 'SELECT' && !el._pk) enhancePicker(el, type); }));
  let raf = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; scan(); }); };
  const start = () => { scan(); new MutationObserver(kick).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

// Als App geöffnet (Homescreen)? → html.standalone für App-Verhalten (kein Zoom/Gummiband, keine Textauswahl in der Bedienung)
(function standaloneFlag() {
  try {
    const on = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    document.documentElement.classList.toggle('standalone', !!on);
  } catch (e) {}
})();


// ─── EIGENE DESIGNFARBE (seit 3.68) ──────────────────────────────────────────
// Eine Wunschfarbe → daraus werden Akzent, Hover, Textfarbe und Hintergrund für Hell UND Dunkel berechnet (gut lesbar).
function cachedAccent() { try { return localStorage.getItem('wawi_accent') || ''; } catch (e) { return ''; } }
function cacheAccent(hex) { try { hex ? localStorage.setItem('wawi_accent', hex) : localStorage.removeItem('wawi_accent'); } catch (e) {} applyAccent(); }
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m].map(v => Math.round(v * 255));
}
const rgbHex = (a) => '#' + a.map(v => v.toString(16).padStart(2, '0')).join('');
function lumOf(a) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(a[0]) + 0.7152 * f(a[1]) + 0.0722 * f(a[2]); }
function applyAccent(hex) {
  const root = document.documentElement, v = hex === undefined ? cachedAccent() : hex;
  const keys = ['--accent', '--accent-hover', '--accent-text', '--accent-soft', '--on-accent'];
  if (!/^#[0-9a-f]{6}$/i.test(v || '')) { keys.forEach(k => root.style.removeProperty(k)); return; }
  const dark = root.getAttribute('data-theme') !== 'light';
  let [h, s, l] = hexToHsl(v);
  s = Math.min(1, Math.max(0.35, s));
  const L = dark ? Math.min(0.66, Math.max(0.5, l)) : Math.min(0.5, Math.max(0.36, l));
  const acc = hslToRgb(h, s, L), hov = hslToRgb(h, s, dark ? Math.min(0.78, L + 0.1) : Math.max(0.25, L - 0.09)), txt = hslToRgb(h, s, dark ? Math.max(0.72, L + 0.1) : Math.min(0.4, L));
  const on = lumOf(acc) > 0.4 ? '#000000' : '#ffffff';
  root.style.setProperty('--accent', rgbHex(acc)); root.style.setProperty('--accent-hover', rgbHex(hov)); root.style.setProperty('--accent-text', rgbHex(txt));
  root.style.setProperty('--accent-soft', `rgba(${acc.join(',')},${dark ? 0.18 : 0.12})`); root.style.setProperty('--on-accent', on);
}
applyAccent();

const ACCENT_PRESETS = [['Blau', ''], ['Indigo', '#5e5ce6'], ['Violett', '#af52de'], ['Pink', '#ff375f'], ['Rot', '#ff453a'], ['Orange', '#ff9f0a'], ['Gelb', '#e6b800'], ['Grün', '#30d158'], ['Türkis', '#00b8a9'], ['Graphit', '#8e8e93']];
function openAccentDialog() {
  const cur = cachedAccent();
  const { m, close } = overlayModal(`
    <div class="modal-header"><div class="modal-title">Designfarbe</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <p class="muted" style="margin:0 0 14px;font-size:13.5px">Nur für dich: Knöpfe, Menü und Hervorhebungen. Auf allen deinen Geräten gleich.</p>
    <div class="ac-grid" role="radiogroup" aria-label="Designfarbe">${ACCENT_PRESETS.map(([n, c]) => `<button type="button" class="ac-sw${(cur || '') === c ? ' on' : ''}" role="radio" aria-checked="${(cur || '') === c}" data-c="${c}" title="${n}" style="--c:${c || '#0a84ff'}"><span class="ac-dot">${icon('check')}</span><span class="ac-n">${n}</span></button>`).join('')}</div>
    <div class="form-group" style="margin-top:14px"><label class="form-label">Eigene Farbe</label><input type="color" class="form-input" id="ac-custom" value="${cur || '#0a84ff'}" /></div>
    <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Fertig</button></div>`);
  m.querySelector('.modal').style.maxWidth = '420px';
  const save = async (c) => {
    cacheAccent(c);
    m.querySelectorAll('.ac-sw').forEach(b => { const on = (b.dataset.c || '') === (c || ''); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    try { await api.put('/api/me/accent', { color: c || null }); } catch (e) { showToast(e.message, 'error'); }
  };
  m.querySelectorAll('.ac-sw').forEach(b => b.addEventListener('click', () => { const c = b.dataset.c; if (c) m.querySelector('#ac-custom').value = c; else m.querySelector('#ac-custom').value = '#0a84ff'; save(c); }));
  let t; m.querySelector('#ac-custom').addEventListener('input', (e) => { cacheAccent(e.target.value); clearTimeout(t); t = setTimeout(() => save(e.target.value), 350); });
}

// Hintergrund nicht mitscrollen lassen, solange ein Fenster oder Auswahlblatt offen ist (3.96)
(function scrollLock() {
  let locked = false, y = 0, queued = false;
  const want = () => !!document.querySelector('.modal-overlay.open, .pk-back');
  function apply() {
    queued = false;
    const w = want();
    if (w === locked) return;
    const b = document.body;
    if (w) {
      y = window.scrollY || document.documentElement.scrollTop || 0;
      b.style.top = `-${y}px`; b.classList.add('scroll-locked');
    } else {
      b.classList.remove('scroll-locked'); b.style.top = '';
      window.scrollTo(0, y);
    }
    locked = w;
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
  const start = () => new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

// Ein Klick neben ein Fenster schließt es nicht mehr – nur × oder Abbrechen (3.97)
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t && t.classList && t.classList.contains('modal-overlay')) { e.stopPropagation(); e.preventDefault(); }
}, true);

// Bild groß anzeigen: Klick auf das Bild in der Detailansicht von Artikel, Case und Produkt (3.130)
document.addEventListener('click', (e) => {
  const img = e.target && e.target.closest && e.target.closest('.detail-type-icon img');
  if (!img || !img.src) return;
  e.preventDefault(); e.stopPropagation();
  const ov = document.createElement('div');
  ov.className = 'img-zoom';
  ov.setAttribute('role', 'dialog');
  ov.innerHTML = `<img src="${esc(img.getAttribute('src'))}" alt="" /><button type="button" class="img-zoom-x" aria-label="Schließen">×</button>`;
  // Original (volle Auflösung) nachladen und austauschen, sobald es da ist; bis dahin die schnelle Fassung
  const base = (img.getAttribute('src') || '').split('?')[0];
  if (/^\/uploads\/(items|cases|parts)\//.test(base)) { const big = new Image(); big.onload = () => { const z = ov.querySelector('img'); if (z) z.src = big.src; }; big.src = base + '?full=1'; }
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } };
  ov.addEventListener('click', close);
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(ov);
}, true);

// Links mit data-up führen "nach oben" (Projekt, Projektliste): kam man von genau dieser Seite, geht es im Verlauf zurück, sonst ersetzt die Seite den aktuellen Eintrag. So entstehen keine Schleifen.
// Links mit data-go ersetzen den aktuellen Eintrag (Wechsel zwischen Werkzeugen eines Plans).
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[data-up],a[data-go]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button || !a.href) return;
  e.preventDefault();
  const up = a.hasAttribute('data-up'); let same = false;
  try { const t = new URL(a.href), r = new URL(document.referrer); same = r.origin === t.origin && r.pathname === t.pathname && r.search === t.search; } catch (err) {}
  if (up && same && history.length > 1) history.back(); else location.replace(a.href);
});
// „Zurück“-Links: in den Verlauf zurückgehen, wenn man von einer Seite dieser App kam (Reiter, Scrollposition und Eingaben bleiben erhalten)
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('[data-back]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  try { if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back(); } } catch (err) {}
});

// ── Bilder nach und nach laden: erst kleine Vorschau (schnell, gecacht), dann nur bei Bedarf größer ──
(function progressiveImages() {
  const RE = /^\/uploads\/(items|cases|parts)\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); upgrade(e.target); } }), { rootMargin: '200px' }) : null;
  function upgrade(img) {
    const need = Math.ceil(img.clientWidth * (window.devicePixelRatio || 1) * 0.9);
    const cur = +img.dataset.w || 240; if (!img.clientWidth || need <= cur) return;
    const next = need <= 480 ? 480 : need <= 800 ? 800 : 0, url = next ? img.dataset.full + '?w=' + next : img.dataset.full;
    const pre = new Image(); pre.onload = () => { img.src = url; img.dataset.w = next || 9999; }; pre.src = url;
  }
  function prep(img) {
    if (img.dataset.prog || img.hasAttribute('data-nofull')) return;
    const src = img.getAttribute('src') || ''; if (!RE.test(src)) return;
    img.dataset.prog = '1'; img.dataset.full = src; img.dataset.w = 240; img.src = src + '?w=240';
    img.addEventListener('load', () => { if (io) io.observe(img); else upgrade(img); }, { once: true });
  }
  function scan(root) { if (root.nodeType !== 1) return; if (root.tagName === 'IMG') prep(root); else root.querySelectorAll && root.querySelectorAll('img[src^="/uploads/"]').forEach(prep); }
  new MutationObserver(ms => ms.forEach(m => { m.addedNodes.forEach(scan); if (m.type === 'attributes' && m.target.tagName === 'IMG') { const t = m.target; if (t.dataset.prog && t.getAttribute('src') && !/\?w=/.test(t.getAttribute('src')) && t.getAttribute('src') !== t.dataset.full) { delete t.dataset.prog; } prep(t); } }))
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  document.addEventListener('DOMContentLoaded', () => scan(document.body));
})();

// Startbild nur in der installierten App und einmal je Sitzung; Verbindungshinweis bei Netzverlust
(function () {
  function splash() {
    try {
      const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
      if (!standalone || sessionStorage.getItem('tw_splash') || !document.body) return;
      sessionStorage.setItem('tw_splash', '1');
      const el = document.createElement('div'); el.id = 'tw-splash'; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<img src="/icons/logo.svg?v=4" alt=""><div class="wordmark"><i>Tech</i><b>WaWi</b></div><span class="loading-spinner"></span>';
      document.body.appendChild(el);
      const up = () => { try { if (window.TWBrand && window.TWBrand.animated && el.isConnected) el.innerHTML = TWBrand.animated(72, '#fff'); } catch (e) {} };
      if (window.TWBrand) up(); else { const sc = document.createElement('script'); sc.src = '/js/brand.js'; sc.onload = up; document.head.appendChild(sc); }
      const t0 = Date.now(), done = () => setTimeout(() => { el.classList.add('off'); setTimeout(() => el.remove(), 400); }, Math.max(0, 1500 - (Date.now() - t0)));
      if (document.readyState === 'complete') done(); else addEventListener('load', done, { once: true });
    } catch (e) {}
  }
  function net() {
    const el = document.createElement('div'); el.className = 'tw-offline'; el.hidden = true; el.setAttribute('role', 'status');
    el.innerHTML = '<span class="loading-spinner"></span><span>Keine Verbindung zum Server. TechWaWi versucht es weiter.</span>';
    document.body.appendChild(el);
    const upd = () => { el.hidden = navigator.onLine !== false; };
    addEventListener('offline', upd); addEventListener('online', () => { el.hidden = true; }); upd();
  }
  function go() { splash(); net(); }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();

// Hinweis nach Umleitung (statt Browser-Dialog)
document.addEventListener('DOMContentLoaded', () => {
  const h = new URLSearchParams(location.search).get('hinweis');
  if (h === 'admin') { setTimeout(() => showToast('Der Bereich „Einstellungen“ ist Administratoren vorbehalten.', 'error'), 300); const u = new URL(location.href); u.searchParams.delete('hinweis'); history.replaceState(null, '', u); }
});


// ─── PERSONALISIEREN (seit 4.0) ──────────────────────────────────────────────
// Ein Menü unten links: Darstellung (Modus, Farbe), Anzeige (Dichte, Ecken, Bewegung), Sprache. Alles gilt nur für dich und folgt dir auf jedes Gerät.
ICONS.globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z"/>';
function getPrefs() { try { return JSON.parse(localStorage.getItem('wawi_prefs') || '{}') || {}; } catch (e) { return {}; } }
function setPref(k, v, quiet) {
  const p = getPrefs(); p[k] = v;
  try { localStorage.setItem('wawi_prefs', JSON.stringify(p)); if (k === 'theme') localStorage.setItem('wawi_theme', v); } catch (e) {}
  if (k === 'theme') applyTheme(v, true); else if (window.WAWI_PREFS_APPLY) window.WAWI_PREFS_APPLY(p);
  const done = () => { if (k === 'lang' && !quiet) location.reload(); };
  api.put('/api/me/prefs', { [k]: v }).then(done, (e) => { showToast(e.message, 'error'); done(); });
}
// Server-Stand übernehmen; hat der Server noch nichts (bestehende Nutzer), wandert der Geräte-Stand einmal hoch
function mergeServerPrefs(sp) {
  const loc = getPrefs(), th = getThemePref();
  if (!sp || !Object.keys(sp).length) {
    const up = { ...loc }; if (th !== 'system') up.theme = th;
    if (Object.keys(up).length) api.put('/api/me/prefs', up).catch(() => {});
    return;
  }
  const next = { ...sp }; let reload = false;
  if (sp.lang && sp.lang !== (window.WAWI_LANG || 'de')) reload = true;
  try { localStorage.setItem('wawi_prefs', JSON.stringify(next)); if (sp.theme) localStorage.setItem('wawi_theme', sp.theme); } catch (e) {}
  if (sp.theme && sp.theme !== th) applyTheme(sp.theme, false);
  if (window.WAWI_PREFS_APPLY) window.WAWI_PREFS_APPLY(next);
  if (reload) location.reload();
}
function closeUserMenu() { const m = document.getElementById('user-menu'); if (m) m.remove(); const b = document.getElementById('user-btn'); if (b) b.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', onUserMenuAway, true); document.removeEventListener('keydown', onUserMenuKey, true); }
function onUserMenuAway(e) { const m = document.getElementById('user-menu'); if (m && !m.contains(e.target) && !e.target.closest('#user-btn')) closeUserMenu(); }
function onUserMenuKey(e) { if (e.key === 'Escape') { closeUserMenu(); const b = document.getElementById('user-btn'); b && b.focus(); } }
function toggleUserMenu(ev) {
  if (document.getElementById('user-menu')) { closeUserMenu(); return; }
  const btn = document.getElementById('user-btn'); if (!btn) return;
  const user = getCurrentUser() || {};
  const m = document.createElement('div'); m.id = 'user-menu'; m.className = 'user-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `
    <div class="um-head"><span class="um-label">Darstellung</span>${themeSwitchHtml()}</div>
    <button type="button" class="um-item" role="menuitem" data-um="pers">${icon('palette')}<span>Personalisieren</span></button>
    <button type="button" class="um-item" role="menuitem" data-um="lang">${icon('globe')}<span>Sprache</span><span class="um-val">${(window.WAWI_LANG || 'de') === 'en' ? 'English' : 'Deutsch'}</span></button>
    <button type="button" class="um-item" role="menuitem" data-um="pw">${icon('key')}<span>Passwort ändern</span></button>
    <div class="um-sep"></div>
    <button type="button" class="um-item um-out" role="menuitem" data-um="out">${icon('logout')}<span>Abmelden</span></button>`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(), mw = Math.min(280, window.innerWidth - 16);
  m.style.width = mw + 'px'; m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - mw - 8)) + 'px'; m.style.bottom = Math.max(8, window.innerHeight - r.top + 8) + 'px';
  btn.setAttribute('aria-expanded', 'true');
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-um]'); if (!b) return;
    const k = b.dataset.um; closeUserMenu();
    if (k === 'pers') openPersonalize('look'); else if (k === 'lang') openPersonalize('lang'); else if (k === 'pw') openPasswordDialog(); else logout();
  });
  setTimeout(() => { document.addEventListener('click', onUserMenuAway, true); document.addEventListener('keydown', onUserMenuKey, true); }, 0);
  const f = m.querySelector('.um-item'); f && f.focus();
}
function openPersonalize(tab) {
  const P = () => getPrefs(), th = () => getThemePref(), acc = () => cachedAccent();
  const TABS = [['look', 'Darstellung', 'palette'], ['view', 'Anzeige', 'sliders'], ['lang', 'Sprache', 'wifi']];
  const seg = (key, cur, opts) => `<div class="pz-seg" role="radiogroup" data-k="${key}">${opts.map(([v, l, extra]) => `<button type="button" role="radio" aria-checked="${cur === v}" class="${cur === v ? 'on' : ''}" data-v="${v}">${extra || ''}<span>${l}</span></button>`).join('')}</div>`;
  const modeCard = (v, l) => `<button type="button" role="radio" aria-checked="${th() === v}" class="pz-mode${th() === v ? ' on' : ''}" data-v="${v}"><span class="pz-pv pz-pv-${v}"><i></i><b></b><b></b></span><span>${l}</span></button>`;
  const pane = {
    look: () => `
      <div class="pz-h">Modus</div>
      <div class="pz-modes" role="radiogroup" data-k="theme">${modeCard('system', 'Wie System')}${modeCard('light', 'Hell')}${modeCard('dark', 'Dunkel')}</div>
      <div class="pz-h">Akzentfarbe</div>
      <div class="ac-grid" role="radiogroup" aria-label="Akzentfarbe">${ACCENT_PRESETS.map(([n, c]) => `<button type="button" class="ac-sw${(acc() || '') === c ? ' on' : ''}" role="radio" aria-checked="${(acc() || '') === c}" data-c="${c}" title="${n}" style="--c:${c || '#0a84ff'}"><span class="ac-dot">${icon('check')}</span><span class="ac-n">${n}</span></button>`).join('')}</div>
      <div class="pz-row"><label for="ac-custom">Eigene Farbe</label><input type="color" id="ac-custom" value="${acc() || '#0a84ff'}" /></div>`,
    view: () => `
      <div class="pz-h">Dichte</div>
      ${seg('density', P().density === 'compact' ? 'compact' : 'normal', [['normal', 'Komfortabel'], ['compact', 'Kompakt']])}
      <p class="pz-hint">Kompakt rückt Listen, Tabellen und Knöpfe enger zusammen – mehr Inhalt auf dem Bildschirm.</p>
      <div class="pz-h">Ecken</div>
      ${seg('radius', P().radius === 'square' || P().radius === 'round' ? P().radius : 'normal', [['square', 'Eckig', '<i class="pz-sh pz-sh-s"></i>'], ['normal', 'Standard', '<i class="pz-sh pz-sh-n"></i>'], ['round', 'Rund', '<i class="pz-sh pz-sh-r"></i>']])}
      <div class="pz-h">Bewegung</div>
      ${seg('motion', P().motion === 'reduced' ? 'reduced' : 'normal', [['normal', 'Animationen an'], ['reduced', 'Reduziert']])}
      <p class="pz-hint">Reduziert schaltet Übergänge und Einblendungen ab. Hilfreich bei langsamen Geräten oder wenn Bewegung stört.</p>
      <div class="pz-foot-l"><button type="button" class="btn btn-ghost btn-sm" id="pz-reset">Anzeige zurücksetzen</button></div>`,
    lang: () => `
      <div class="pz-h">Sprache der Oberfläche</div>
      <div class="pz-langs" role="radiogroup" data-k="lang">${[['de', 'Deutsch', 'Standard'], ['en', 'English', 'Beta']].map(([v, l, n]) => `<button type="button" role="radio" aria-checked="${(window.WAWI_LANG || 'de') === v}" class="pz-lang${(window.WAWI_LANG || 'de') === v ? ' on' : ''}" data-v="${v}"><b>${l}</b><small>${n === 'Beta' ? 'Menüs, Dialoge und Meldungen' : 'Originalsprache'}</small></button>`).join('')}</div>
      <p class="pz-hint">Beim Wechsel lädt die Seite neu. Datum und Zahlen folgen der Sprache. PDFs, Etiketten und Exporte bleiben deutsch.</p>`
  };
  let cur = TABS.some(t => t[0] === tab) ? tab : 'look';
  const { m, close } = overlayModal(`
    <div class="modal-header"><div class="modal-title">Personalisieren</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
    <p class="muted" style="margin:0 0 12px;font-size:13.5px">Nur für dich. Gilt auf allen deinen Geräten.</p>
    <div class="pz"><div class="pz-tabs" role="tablist">${TABS.map(([k, l, ic]) => `<button type="button" role="tab" class="pz-tab" data-t="${k}">${icon(ic)}<span>${l}</span></button>`).join('')}</div><div class="pz-pane" id="pz-pane"></div></div>
    <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Fertig</button></div>`);
  m.querySelector('.modal').style.maxWidth = '560px';
  const paint = () => {
    m.querySelectorAll('.pz-tab').forEach(b => { const on = b.dataset.t === cur; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    m.querySelector('#pz-pane').innerHTML = pane[cur]();
    const cu = m.querySelector('#ac-custom');
    if (cu) { let t; cu.addEventListener('input', (e) => { cacheAccent(e.target.value); clearTimeout(t); t = setTimeout(() => saveAccent(e.target.value), 350); }); }
    if (window.WAWI_I18N_REFRESH) window.WAWI_I18N_REFRESH(m);
  };
  const saveAccent = async (c) => { cacheAccent(c); try { await api.put('/api/me/accent', { color: c || null }); } catch (e) { showToast(e.message, 'error'); } };
  m.addEventListener('click', (e) => {
    const t = e.target.closest('.pz-tab'); if (t) { cur = t.dataset.t; paint(); return; }
    const sw = e.target.closest('.ac-sw'); if (sw) { const c = sw.dataset.c; saveAccent(c); paint(); return; }
    if (e.target.closest('#pz-reset')) { ['density', 'radius', 'motion'].forEach(k => setPref(k, k === 'density' ? 'normal' : k === 'radius' ? 'normal' : 'normal', true)); paint(); return; }
    const o = e.target.closest('[data-k] [data-v]'); if (!o) return;
    const k = o.closest('[data-k]').dataset.k, v = o.dataset.v;
    if (k === 'lang' && v === (window.WAWI_LANG || 'de')) return;
    setPref(k, v); if (k !== 'lang') paint();
  });
  m.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = e.target.closest('.pz-tab'); if (!t) return; const i = TABS.findIndex(x => x[0] === cur), n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]; cur = n; paint(); const nt = m.querySelector('.pz-tab.on'); nt && nt.focus(); } });
  paint();
}
