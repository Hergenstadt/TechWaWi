// TechWaWi Site-Planner für das Elgato Stream Deck.
// Zwei Verbindungen: (1) zur Stream-Deck-Software (Tastendrücke, Tastenbilder), (2) ausgehend zum WaWi-Server (wss://…/sd-relay),
// über den sich geöffnete Planer-Seiten melden. Tastendruck → Befehl an die zuletzt aktive Seite; Seite meldet Zustand → Tasten zeigen an/aus.
const WebSocket = require('ws');
const { CMDS, key } = require('./icons');
const { LAYOUTS } = require('./layouts');
const PREFIX = 'com.techwawi.siteplanner.';

// Startargumente der Stream-Deck-Software: -port, -pluginUUID, -registerEvent, -info
const arg = n => { const i = process.argv.indexOf('-' + n); return i > 0 ? process.argv[i + 1] : null; };
const sdPort = arg('port'), pluginUUID = arg('pluginUUID'), registerEvent = arg('registerEvent');

// ───────── Seiten (Browser-Tabs mit dem Planer), über den WaWi-Server vermittelt ─────────
// Das Plugin verbindet sich ausgehend mit wss://<wawi>/sd-relay (Adresse und Schlüssel stehen in config.json, die der Server beim Download einbaut).
// Der Server meldet jede offene Planer-Seite als „pid“; für den Rest des Plugins verhält sich eine Seite wie vorher.
const fs = require('fs'), path = require('path');
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8')); } catch (e) { /* ohne Konfiguration: Hinweis unten */ }
const pages = new Set(); let seq = 0, relay = null, relayRetry = 1000, insecure = false, relayState = cfg.url ? 'verbindet' : 'keine Konfiguration';
const best = () => { let b = null; pages.forEach(p => { if (!b || (p.focus && !b.focus) || (p.focus === b.focus && p.at > b.at)) b = p; }); return b; };
const waiting = new Map();
function onPage(p, m) {
  if (m.t === 'hello') { p.focus = !!m.focus; p.at = Date.now(); }
  else if (m.t === 'focus') { p.focus = !!m.focus; if (m.focus) p.at = Date.now(); paint(); }
  else if (m.t === 'state') { p.state = m.s; p.at = p.focus ? Date.now() : p.at; paint(); }
  else if (m.t === 'ack') { const c = waiting.get(m.id); if (c) { waiting.delete(m.id); sd({ event: m.ok ? 'showOk' : 'showAlert', context: c }); } }
}
function connectRelay() {
  if (!cfg.url || !cfg.key) { log('Keine Verbindungsdaten: Plugin bitte neu aus dem WaWi laden (Planer → Ansicht → Stream Deck einrichten)'); return; }
  let ws; const dead = () => { pages.clear(); paint(); setTimeout(connectRelay, relayRetry); relayRetry = Math.min(30000, relayRetry * 1.6); };
  try { ws = new WebSocket(cfg.url + '?role=plugin&key=' + encodeURIComponent(cfg.key), { rejectUnauthorized: !insecure }); } catch (e) { relayState = 'Fehler: ' + e.message; return dead(); }
  relay = ws; let closed = false;
  const byPid = new Map();
  ws.on('open', () => { relayRetry = 1000; relayState = 'verbunden'; log('Mit WaWi verbunden (' + cfg.url + ')'); });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'open') { const p = { pid: m.pid, focus: false, at: Date.now(), state: null, ws: { readyState: 1, send: s => { if (ws.readyState === 1) ws.send(JSON.stringify({ pid: m.pid, m: s })); } } }; byPid.set(m.pid, p); pages.add(p); }
    else if (m.t === 'close') { const p = byPid.get(m.pid); if (p) { pages.delete(p); byPid.delete(m.pid); paint(); } }
    else if (m.t === 'msg') { const p = byPid.get(m.pid); let x; try { x = JSON.parse(m.m); } catch (e) { return; } if (p && x) onPage(p, x); }
  });
  ws.on('error', e => {
    relayState = 'Fehler: ' + (e.code || e.message);
    if (!insecure && /CERT|SELF_SIGNED|UNABLE_TO|ISSUER|HOSTNAME/i.test(String(e.code || e.message))) { insecure = true; log('Zertifikat nicht vertrauenswürdig, verbinde ohne Prüfung (Schlüssel schützt den Zugang)'); }
  });
  ws.on('close', () => { if (closed) return; closed = true; relayState = 'getrennt'; dead(); });
}

// ───────── Stream Deck ─────────
let sdws = null; const contexts = new Map(); // context → { cmd, slot, dev, col, row }
function sd(m) { if (sdws && sdws.readyState === 1) sdws.send(JSON.stringify(m)); }
function log(msg) { sd({ event: 'logMessage', payload: { message: 'TechWaWi: ' + msg } }); }
const svgUrl = s => 'data:image/svg+xml;charset=utf8,' + encodeURIComponent(s);
const WALL = { up: 'oben', cut: 'Schnitt', down: 'unten', glass: 'Glas' };
const imgCache = new Map();
function look(cmd, st) {
  if (!st) return { off: true, sub: cmd === 'toggle3d' ? null : 'kein Plan', big: cmd === 'toggle3d' ? '3D' : null };
  const map = { beams: st.beams, show: st.show, labels: st.labels, doors: st.doors, walk: st.walk, ortho: st.ortho, focus: st.focus, measure: st.measure, vr: st.xr };
  if (cmd === 'toggle3d') return { big: st.v3 ? '3D' : '2D', on: st.v3, sub: st.v3 ? 'zu 2D' : 'zu 3D' };
  if (cmd === 'walls') return { sub: st.v3 ? WALL[st.walls] || st.walls : '3D öffnet', on: st.v3 && st.walls !== 'up' };
  if (cmd === 'ortho') return { glyph: st.ortho ? 'ortho' : 'persp', label: st.ortho ? 'Parallel' : 'Perspektive', on: st.ortho };
  if (cmd === 'check') return st.hints == null ? { sub: '3D öffnet' } : { sub: st.hints ? st.hints + ' Hinweis' + (st.hints > 1 ? 'e' : '') : 'alles ok', on: !st.hints };
  const TOOLS = { tsel: 'select', thand: 'hand', twall: 'wall', tcable: 'cable', tdim: 'dim', ttext: 'text' };
  if (cmd in TOOLS) return st.tool === TOOLS[cmd] ? { on: true } : {};
  if (cmd === 'grid') return { on: !!st.grid, sub: st.grid ? 'an' : 'aus' };
  if (cmd === 'snap') return { on: !!st.snap, sub: st.snap ? 'an' : 'aus' };
  if (/^(rotl|rotr|rot90|up|down|flip|dup|del|copy|group|ungroup|front|back)$/.test(cmd)) return st.sel ? { sub: st.sel > 1 ? st.sel + ' gewählt' : null } : { off: true, sub: 'nichts gewählt' };
  if (cmd in map) return { on: !!map[cmd] };
  return {};
}
// Geräte: Größe (Spalten × Reihen) und aktuelle Seite je Gerät. Tasten mit der Aktion „slot“ bekommen ihre Funktion aus der Seite.
const devSize = new Map(), devPage = new Map();
const sizeOf = dev => {
  if (devSize.has(dev)) return devSize.get(dev);
  let c = 0, r = 0; contexts.forEach(x => { if (x.dev === dev) { c = Math.max(c, x.col + 1); r = Math.max(r, x.row + 1); } });
  return c >= 8 ? '8x4' : c >= 5 ? '5x3' : '3x2';
};
const layoutOf = dev => LAYOUTS[sizeOf(dev)] || LAYOUTS['8x4'];
function cmdOf(x) {
  if (!x.slot) return x.cmd;
  const L = layoutOf(x.dev), pg = L[(devPage.get(x.dev) || 0) % L.length];
  return (pg.rows[x.row] || [])[x.col] || null;
}
function paint() {
  const st = (best() || {}).state || null;
  contexts.forEach((x, ctx) => {
    const cmd = cmdOf(x); if (!cmd) { if (imgCache.get(ctx) !== 'leer') { imgCache.set(ctx, 'leer'); sd({ event: 'setImage', context: ctx, payload: { image: svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144"><rect width="144" height="144" fill="#04070d"/></svg>'), target: 0 } }); } return; }
    let o = look(cmd, st);
    if (cmd === 'page') { const L = layoutOf(x.dev), i = (devPage.get(x.dev) || 0) % L.length, nx = L[(i + 1) % L.length]; o = { col: L[i].col, label: L[i].name, sub: '→ ' + nx.name, dots: [L.length, i], glyph: 'page' }; }
    const k = cmd + JSON.stringify(o); if (imgCache.get(ctx) === k) return; imgCache.set(ctx, k);
    sd({ event: 'setImage', context: ctx, payload: { image: svgUrl(key(cmd, o)), target: 0 } });
  });
}

function start() {
  connectRelay();
  try { const inf = JSON.parse(arg('info') || '{}'); (inf.devices || []).forEach(d => { if (d.id && d.size) devSize.set(d.id, d.size.columns + 'x' + d.size.rows); }); } catch (e) { /* Größe wird aus den Tasten abgeleitet */ }
  if (!sdPort) { console.log('Ohne Stream Deck gestartet, nur die Verbindung zum WaWi'); return; }
  sdws = new WebSocket('ws://127.0.0.1:' + sdPort);
  sdws.on('open', () => { sd({ event: registerEvent, uuid: pluginUUID }); log('Plugin gestartet'); });
  sdws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const cmd = m.action && m.action.startsWith(PREFIX) ? m.action.slice(PREFIX.length) : null;
    if (m.event === 'deviceDidConnect' && m.device && m.deviceInfo && m.deviceInfo.size) { devSize.set(m.device, m.deviceInfo.size.columns + 'x' + m.deviceInfo.size.rows); paint(); }
    else if (m.event === 'willAppear' && cmd) { const c = (m.payload && m.payload.coordinates) || { column: 0, row: 0 }; contexts.set(m.context, { cmd, slot: cmd === 'slot', dev: m.device, col: c.column, row: c.row }); imgCache.delete(m.context); paint(); }
    else if (m.event === 'willDisappear') { contexts.delete(m.context); imgCache.delete(m.context); }
    else if (m.event === 'keyDown' && cmd) {
      const x = contexts.get(m.context) || { cmd, slot: false, dev: m.device }, c = cmdOf(x);
      if (!c) return;
      if (c === 'page') { const L = layoutOf(x.dev); devPage.set(x.dev, ((devPage.get(x.dev) || 0) + 1) % L.length); paint(); return; }
      const p = best(); if (!p) { sd({ event: 'showAlert', context: m.context }); log('Kein Planer offen oder „Stream Deck verbinden“ ist im Planer aus (Verbindung zum WaWi: ' + relayState + ')'); return; }
      const id = ++seq; waiting.set(id, m.context); setTimeout(() => waiting.delete(id), 8000); p.ws.send(JSON.stringify({ t: 'cmd', c, id }));
    }
    else if (m.event === 'systemDidWakeUp') paint();
  });
  sdws.on('close', () => process.exit(0));
}
start();
module.exports = { look, CMDS };
