// Tastenbilder für das TechWaWi-Stream-Deck-Plugin: ein Symbol, darunter die Beschriftung. Als SVG erzeugt;
// beim Bauen zu PNG gerendert (Aktionsliste, Grundbild), zur Laufzeit als SVG gesetzt (an/aus, Wand-Modus, Hinweise).
const G = { // 24er-Raster, Linien
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  top: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8.5 12.5 12 16l3.5-3.5"/>',
  iso: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  audience: '<circle cx="7" cy="8" r="2.2"/><circle cx="17" cy="8" r="2.2"/><circle cx="12" cy="10" r="2.4"/><path d="M3 18c.5-3 2-4.5 4-4.5s3.5 1.5 4 4.5M13 18c.5-3 2-4.5 4-4.5s3.5 1.5 4 4.5M8 20c.6-3.2 2-4.8 4-4.8s3.4 1.6 4 4.8"/>',
  stage: '<path d="M3 15h18v4H3z"/><path d="M5 15l2-9M19 15l-2-9M7 6h10"/><circle cx="12" cy="10" r="1.6"/>',
  ortho: '<rect x="4" y="4" width="16" height="16"/><path d="M9.3 4v16M14.7 4v16"/>',
  persp: '<path d="M4 6l16-2v16L4 18z"/><path d="M9 5.4v13.2M14 4.8v14.4"/>',
  focus: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  walls: '<path d="M3 20V9l9-5 9 5v11"/><path d="M3 20h18M8 20v-6h8v6"/>',
  beams: '<path d="M9 3h6l-1 3h-4z"/><path d="M10 6 5 20h14L14 6"/><path d="M5 20h14" stroke-dasharray="2 2"/>',
  show: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M17 3l.6 1.6L19 5l-1.4.4L17 7l-.6-1.6L15 5l1.4-.4z"/>',
  labels: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
  doors: '<path d="M5 21V3h10v18"/><path d="M15 21H5"/><path d="M15 5l5 2v14l-5-2"/><circle cx="12.5" cy="12" r=".9"/>',
  walk: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6l-3 7M12 13l3 7M8 10l4-2 4 2"/>',
  vr: '<path d="M3 8.5A2.5 2.5 0 015.5 6h13A2.5 2.5 0 0121 8.5v6a2.5 2.5 0 01-2.5 2.5h-3.2l-1.8-2.6a1.8 1.8 0 00-3 0L8.7 17H5.5A2.5 2.5 0 013 14.5z"/><circle cx="8" cy="11.5" r="1.6"/><circle cx="16" cy="11.5" r="1.6"/>',
  measure: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  rotl: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/>',
  rotr: '<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>',
  rot90: '<path d="M5 19V9a4 4 0 0 1 4-4h10"/><path d="M15 1.5 19 5l-4 3.5"/><path d="M5 19h4"/>',
  up: '<path d="M12 20V5M6 11l6-6 6 6"/><path d="M4 21h16"/>',
  down: '<path d="M12 4v15M6 13l6 6 6-6"/><path d="M4 3h16"/>',
  flip: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L3 17h6zM15 7l6 10h-6z"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.7 2.7L16.5 9"/>',
  png: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
  sheet: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><rect x="8.5" y="10" width="3.5" height="3"/><rect x="13" y="10" width="3.5" height="3"/><rect x="8.5" y="14.5" width="3.5" height="3"/><rect x="13" y="14.5" width="3.5" height="3"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  deselect: '<path d="M5 3l11 7-5 1.3L8.3 17z"/><path d="M15 15l5 5M20 15l-5 5"/>',
  tsel: '<path d="M5 3l11 7-5 1.3L8.3 17z"/>',
  thand: '<path d="M8 13V6.5a1.5 1.5 0 013 0V11M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7.5c0 4-2.2 7-6 7-3 0-4.4-1.6-5.8-4L4.3 13.5a1.5 1.5 0 012.5-1.6L8 13.5"/>',
  twall: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 10h18M3 14h18M9 6v4M15 10v4M9 14v4"/>',
  tcable: '<path d="M4 19c0-7 4.5-4.5 6.5-9S14 4 20 4"/><circle cx="4" cy="19" r="1.7"/><circle cx="20" cy="4" r="1.7"/>',
  tdim: '<path d="M3 6v12M21 6v12M3 12h18M6 9.3 3 12l3 2.7M18 9.3 21 12l-3 2.7"/>',
  ttext: '<path d="M5 7V4.5h14V7M12 4.5v15M9 19.5h6"/>',
  grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  snap: '<path d="M5 4v8a7 7 0 0014 0V4h-4v8a3 3 0 01-6 0V4z"/><path d="M5 8h4M15 8h4"/>',
  zin: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/>',
  zout: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.5 10.5h6"/>',
  copy: '<path d="M9 3h8l3 3v11H9z"/><path d="M15 3v4h5M5.5 7v14H16"/>',
  paste: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 12h6M9 16h4"/>',
  group: '<rect x="2.5" y="2.5" width="19" height="19" rx="3" stroke-dasharray="2.5 2.5"/><rect x="6" y="6" width="5" height="5" rx="1"/><rect x="13" y="13" width="5" height="5" rx="1"/>',
  ungroup: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M13.5 5h5.5v5.5M10.5 19H5v-5.5" stroke-dasharray="2 2"/>',
  selall: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2.5"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  front: '<rect x="3" y="9" width="12" height="12" rx="1.5" stroke-dasharray="2 2"/><rect x="9" y="3" width="12" height="12" rx="1.5"/>',
  back: '<rect x="9" y="3" width="12" height="12" rx="1.5" stroke-dasharray="2 2"/><rect x="3" y="9" width="12" height="12" rx="1.5"/>',
  page: '<rect x="7.5" y="3" width="13" height="15" rx="2"/><path d="M4 7.5V19a2 2 0 002 2h10.5"/>'
};
// Befehle: id, Beschriftung, Symbol, Gruppe (Farbleiste), Hilfetext
const CMDS = [
  ['toggle3d', '2D / 3D', null, 'view', 'Zwischen 2D-Plan und 3D-Ansicht wechseln'],
  ['fit', 'Alles', 'fit', 'view', 'Alles zeigen (F)'],
  ['top', 'Draufsicht', 'top', 'view', 'Von oben (3D) bzw. Plan einpassen (2D)'],
  ['iso', 'Iso', 'iso', 'view', 'Schräge Übersicht'],
  ['audience', 'Publikum', 'audience', 'view', 'Blick aus dem Publikum auf die Bühne'],
  ['stage', 'Bühne', 'stage', 'view', 'Blick von der Bühne in den Saal'],
  ['ortho', 'Parallel', 'ortho', 'view', 'Perspektive / Parallelprojektion'],
  ['focus', 'Fokus', 'focus', 'view', 'Seitenleisten aus, mehr Arbeitsfläche'],
  ['walls', 'Wände', 'walls', 'show', 'Wand-Modus durchschalten: oben, Schnitt, unten, durchsichtig'],
  ['beams', 'Lichtkegel', 'beams', 'show', 'Lichtkegel ein/aus'],
  ['show', 'Show', 'show', 'show', 'Show-Modus: Halle dunkel, Licht wirkt'],
  ['labels', 'Namen', 'labels', 'show', 'Beschriftungen ein/aus'],
  ['doors', 'Türen', 'doors', 'show', 'Türen offen/zu'],
  ['walk', 'Rundgang', 'walk', 'show', 'Rundgang in Augenhöhe (W A S D)'],
  ['vr', 'VR', 'vr', 'show', 'In VR ansehen (SteamVR)'],
  ['measure', 'Maßband', 'measure', 'show', 'Maßband: zwei Punkte anklicken'],
  ['rotl', '15° links', 'rotl', 'edit', 'Auswahl 15° gegen den Uhrzeigersinn'],
  ['rotr', '15° rechts', 'rotr', 'edit', 'Auswahl 15° im Uhrzeigersinn'],
  ['rot90', '90°', 'rot90', 'edit', 'Auswahl um 90° drehen'],
  ['up', 'Höhe +', 'up', 'edit', 'Auswahl 10 cm höher'],
  ['down', 'Höhe −', 'down', 'edit', 'Auswahl 10 cm tiefer'],
  ['flip', 'Spiegeln', 'flip', 'edit', 'Auswahl spiegeln (Türen: Anschlag)'],
  ['dup', 'Kopie', 'dup', 'edit', 'Auswahl duplizieren'],
  ['del', 'Löschen', 'del', 'danger', 'Auswahl löschen'],
  ['undo', 'Zurück', 'undo', 'hist', 'Rückgängig'],
  ['redo', 'Vor', 'redo', 'hist', 'Wiederholen'],
  ['home', 'Start', 'home', 'view', 'Startansicht in 3D'],
  ['check', 'Plan-Check', 'check', 'hist', 'Plan-Check öffnen'],
  ['png', 'Bild', 'png', 'out', 'Bild (PNG) aus der 3D-Ansicht'],
  ['sheet', 'Bildmappe', 'sheet', 'out', 'Bildmappe mit 4 Ansichten'],
  ['video', 'Video', 'video', 'out', 'Rundflug-Video (12 s)'],
  ['deselect', 'Abwählen', 'deselect', 'hist', 'Auswahl aufheben'],
  ['tsel', 'Auswahl', 'tsel', 'tool', 'Werkzeug Auswählen (V)'],
  ['thand', 'Hand', 'thand', 'tool', 'Werkzeug Verschieben (H)'],
  ['twall', 'Wand', 'twall', 'tool', 'Werkzeug Wand (W), wechselt in die 2D-Ansicht'],
  ['tcable', 'Kabel', 'tcable', 'tool', 'Werkzeug Kabel (K), wechselt in die 2D-Ansicht'],
  ['tdim', 'Maß', 'tdim', 'tool', 'Werkzeug Bemaßen (M), wechselt in die 2D-Ansicht'],
  ['ttext', 'Text', 'ttext', 'tool', 'Werkzeug Text (T), wechselt in die 2D-Ansicht'],
  ['grid', 'Raster', 'grid', 'tool', 'Raster ein/aus'],
  ['snap', 'Einrasten', 'snap', 'tool', 'Einrasten ein/aus'],
  ['zin', 'Zoom +', 'zin', 'view', 'Näher heran'],
  ['zout', 'Zoom −', 'zout', 'view', 'Weiter weg'],
  ['copy', 'Kopieren', 'copy', 'edit', 'Auswahl kopieren'],
  ['paste', 'Einfügen', 'paste', 'edit', 'Einfügen'],
  ['group', 'Gruppe', 'group', 'edit', 'Auswahl gruppieren'],
  ['ungroup', 'Lösen', 'ungroup', 'edit', 'Gruppe lösen'],
  ['selall', 'Alle wählen', 'selall', 'hist', 'Alles auswählen'],
  ['front', 'Nach vorn', 'front', 'edit', 'In den Vordergrund'],
  ['back', 'Nach hinten', 'back', 'edit', 'In den Hintergrund'],
  ['page', 'Seite', 'page', 'page', 'Zur nächsten Tastenseite blättern (Ansicht, Bau)'],
  ['slot', 'Taste (Seiten)', 'page', 'page', 'Taste, deren Funktion von der aktuellen Seite abhängt. Wird vom mitgelieferten Profil belegt.']
];
const GROUP = { view: '#38bdf8', show: '#fbbf24', edit: '#cbd5e1', danger: '#fb7185', hist: '#a78bfa', out: '#34d399', tool: '#2dd4bf', page: '#f472b6' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Ein Tastenbild 144×144. on = Zustand aktiv, sub = kleine Zusatzzeile (z. B. Wand-Modus), big = großer Text statt Symbol,
// col = Farbe überschreiben (Seitentaste), dots = [Anzahl, aktuelle] Seitenpunkte
function key(id, o) {
  o = o || {}; const c = CMDS.find(x => x[0] === id) || [id, id, null, 'edit'], col = o.col || GROUP[c[3]] || '#e5e7eb', on = !!o.on, off = !!o.off;
  const fg = off ? '#5b6472' : (on ? '#ffffff' : '#e8ecf2'), ic0 = off ? '#5b6472' : (on ? col : '#e8ecf2'), glyph = o.glyph || c[2], label = o.label || c[1], u = String(id).replace(/\W/g, '');
  const ic = o.big ? `<text x="72" y="74" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${o.big.length > 3 ? 34 : 46}" fill="${on ? col : fg}">${esc(o.big)}</text>`
    : `<g transform="translate(42 20) scale(2.5)" fill="none" stroke="${ic0}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${G[glyph] || ''}</g>`;
  const dots = o.dots ? Array.from({ length: o.dots[0] }, (_, i) => `<circle cx="${72 + (i - (o.dots[0] - 1) / 2) * 14}" cy="${o.sub ? 134 : 134}" r="${i === o.dots[1] ? 3.6 : 2.6}" fill="${i === o.dots[1] ? col : '#475569'}"/>`).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><defs>
<linearGradient id="g${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${off ? .07 : on ? .4 : .2}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
<radialGradient id="r${u}" cx="72" cy="52" r="52" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${col}" stop-opacity="${off ? .05 : on ? .34 : .15}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs>
<rect width="144" height="144" fill="#04070d"/><rect x="4" y="4" width="136" height="136" rx="22" fill="#0c1424"/><rect x="4" y="4" width="136" height="136" rx="22" fill="url(#g${u})"/><rect x="4" y="4" width="136" height="136" rx="22" fill="url(#r${u})"/>
<path d="M26 5.5h92" stroke="#ffffff" stroke-opacity=".14" stroke-width="1.5" stroke-linecap="round"/>
${on ? `<rect x="5.5" y="5.5" width="133" height="133" rx="21" fill="none" stroke="${col}" stroke-width="3.5"/>` : ''}
<rect x="54" y="11" width="36" height="4" rx="2" fill="${col}" opacity="${off ? .3 : on ? 1 : .75}"/>
${ic}
<text x="72" y="${o.sub ? 111 : o.dots ? 118 : 123}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${label.length > 9 ? 17 : 20}" fill="${fg}">${esc(label)}</text>
${o.sub ? `<text x="72" y="130" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="${off ? '#5b6472' : col}">${esc(o.sub)}</text>` : ''}${dots}
</svg>`;
}
// Kleines Symbol für die Aktionsliste (20×20 bzw. 40×40, weiß auf transparent)
function listIcon(id) { const c = CMDS.find(x => x[0] === id); const g = c && c[2]; return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${g ? G[g] : '<text x="12" y="16" text-anchor="middle" font-family="Arial" font-weight="700" font-size="10" fill="#fff" stroke="none">3D</text>'}</svg>`; }
module.exports = { CMDS, G, GROUP, key, listIcon };
