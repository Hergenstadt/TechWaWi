// Stream-Deck-Vermittler: Plugin (am Mac) und Planer-Seite (im Browser) verbinden sich beide ausgehend mit diesem Server (wss://…/sd-relay).
// So brauchen weder Browser noch Plugin eine Verbindung auf 127.0.0.1, und alles läuft verschlüsselt über dieselbe Adresse wie das WaWi.
// Ohne Zusatzpaket: kleiner eigener WebSocket-Server (nur Textnachrichten).
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const AdmZip = require('adm-zip');

const FILE = path.join(__dirname, 'data', 'sd-relay.json');
function relayKey() {
  try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); if (j.key && j.key.length >= 20) return j.key; } catch (e) { /* neu anlegen */ }
  const key = crypto.randomBytes(18).toString('base64url');
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify({ key }), { mode: 0o600 }); } catch (e) { /* egal */ }
  return key;
}
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// ── WebSocket-Grundlagen ──
function frame(op, payload) {
  const p = Buffer.isBuffer(payload) ? payload : Buffer.from(payload || '');
  const h = p.length < 126 ? Buffer.from([0x80 | op, p.length]) : p.length < 65536 ? Buffer.from([0x80 | op, 126, p.length >> 8, p.length & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(p.length), 2); return b; })();
  return Buffer.concat([h, p]);
}
function wrap(socket) {
  const c = { alive: true, open: true, onmessage: null, onclose: null };
  let buf = Buffer.alloc(0), msg = [];
  c.send = s => { if (c.open) { try { socket.write(frame(1, s)); } catch (e) { /* weg */ } } };
  c.ping = () => { if (c.open) { try { socket.write(frame(9)); } catch (e) { /* weg */ } } };
  c.close = () => { if (c.open) { try { socket.write(frame(8)); } catch (e) { /* weg */ } socket.end(); } };
  const done = () => { if (c.open) { c.open = false; if (c.onclose) c.onclose(); } };
  socket.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let len = buf[1] & 127, o = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); o = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); o = 10; }
      if (len > 1 << 20 || !masked) { socket.destroy(); return; }
      if (buf.length < o + 4 + len) return;
      const mask = buf.subarray(o, o + 4), data = Buffer.from(buf.subarray(o + 4, o + 4 + len)); for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(o + 4 + len);
      if (op === 8) { c.close(); done(); return; }
      if (op === 9) { socket.write(frame(10, data)); continue; }
      if (op === 10) { c.alive = true; continue; }
      msg.push(data); if (!fin) continue; const text = Buffer.concat(msg).toString('utf8'); msg = [];
      c.alive = true; if (c.onmessage) c.onmessage(text);
    }
  });
  socket.on('close', done); socket.on('error', () => { socket.destroy(); done(); });
  return c;
}

// ── Vermittlung ──
const plugins = new Set(), pages = new Map(); let seq = 0;
function handle(req, socket) {
  const u = new URL(req.url, 'http://x'), role = u.searchParams.get('role');
  if (!same(u.searchParams.get('key') || '', relayKey()) || (role !== 'page' && role !== 'plugin') || !/websocket/i.test(req.headers.upgrade || '') || !req.headers['sec-websocket-key']) {
    socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); socket.destroy(); return;
  }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  const c = wrap(socket), json = (o) => JSON.stringify(o);
  c.alive = true; c.timer = setInterval(() => { if (!c.alive) { socket.destroy(); return; } c.alive = false; c.ping(); }, 25000);
  const prevClose = () => clearInterval(c.timer);
  if (role === 'page') {
    const pid = ++seq; pages.set(pid, c);
    plugins.forEach(p => p.send(json({ t: 'open', pid })));
    c.onmessage = text => plugins.forEach(p => p.send(json({ t: 'msg', pid, m: text })));
    c.onclose = () => { prevClose(); pages.delete(pid); plugins.forEach(p => p.send(json({ t: 'close', pid }))); };
  } else {
    plugins.add(c); pages.forEach((_, pid) => c.send(json({ t: 'open', pid })));
    c.onmessage = text => { let m; try { m = JSON.parse(text); } catch (e) { return; } const pg = pages.get(m.pid); if (pg && m.m != null) pg.send(m.m); };
    c.onclose = () => { prevClose(); plugins.delete(c); };
  }
}
function attach(server) { relayKey(); server.on('upgrade', (req, socket) => { if ((req.url || '').split('?')[0] === '/sd-relay') handle(req, socket); }); }

// ── Plugin-Download mit eingebauter Adresse und Schlüssel ──
const FILES = { xl: 'TechWaWi-Site-Planner-XL.streamDeckPlugin', '15': 'TechWaWi-Site-Planner-15.streamDeckPlugin', mini: 'TechWaWi-Site-Planner-Mini.streamDeckPlugin' };
function pluginDownload(req, res) {
  const f = FILES[req.params.deck];
  if (!f || !same(req.query.key || '', relayKey())) return res.status(404).send('Nicht gefunden');
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim(), host = req.get('x-forwarded-host') || req.get('host');
  const zip = new AdmZip(path.join(__dirname, 'public', 'downloads', f));
  zip.addFile('com.techwawi.siteplanner.sdPlugin/config.json', Buffer.from(JSON.stringify({ url: (proto === 'https' ? 'wss://' : 'ws://') + host + '/sd-relay', key: relayKey() }, null, 2)));
  res.set({ 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename="' + f + '"', 'Cache-Control': 'no-store' });
  res.send(zip.toBuffer());
}
module.exports = { attach, relayKey, pluginDownload };
