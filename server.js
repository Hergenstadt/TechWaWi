// Ressourcen: alle Kerne für Datei-/Bildarbeit (libuv, sharp), großzügiger Arbeitsspeicher (60 % des RAM, max. 16 GB)
if (!process.env.UV_THREADPOOL_SIZE) process.env.UV_THREADPOOL_SIZE = String(Math.max(4, Math.min(32, require('os').cpus().length)));
try { require('v8').setFlagsFromString('--max-old-space-size=' + Math.max(1024, Math.min(16384, Math.floor(require('os').totalmem() / 1048576 * 0.6)))); } catch (e) {}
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
// Alle Datumsgrenzen (heute, fällig, Nachtlauf, Erinnerungsmail) in deutscher Zeit, auch wenn der Server auf UTC steht (seit 3.411.23)
if (!process.env.TZ) process.env.TZ = 'Europe/Berlin';
const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { exec } = require('child_process');
const multer = require('multer');
const AdmZip = require('adm-zip');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const db_module = require('./database');
const { getDb } = db_module;
const logger = require('./logger');
const backup = require('./backup');
{ const _cb = backup.createBackup; backup.createBackup = async (label, ...a) => { try { require('./monitor').event('info', 'backup', `Sicherung gestartet (${label || 'manuell'})`); } catch (e) {} const t = Date.now(); const r = await _cb.call(backup, label, ...a); try { require('./monitor').event('info', 'backup_done', `Sicherung fertig nach ${((Date.now() - t) / 1000).toFixed(1)} s`); } catch (e) {} return r; }; }
const codeSnap = require('./snapshot');
const updater = require('./updater');
const auth = require('./auth');
const specs = require('./specs');
const images = require('./images');
const billing = require('./billing/routes');
const oidc = require('./oidc');
const PKG = require('./package.json');
const APP_VERSION = PKG.version;

const app = express();
const sdRelay = require('./sd-relay');
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
// Läuft hinter einem Reverse Proxy (HTTPS). Nur Proxys im eigenen Netz/auf dem eigenen Rechner
// dürfen die Client-IP mitteilen – sonst könnte jeder per „X-Forwarded-For“ eine falsche IP
// vortäuschen und die Sperre nach Fehlversuchen umgehen. Anpassbar per TRUST_PROXY.
app.set('trust proxy', process.env.TRUST_PROXY
  ? (/^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY)
  : 'loopback, linklocal, uniquelocal');
app.use('/api/plans/:pid/acoustics/report', express.json({ limit: '30mb' }));
app.use('/api/acoustics/grid', express.json({ limit: '20mb' }));
const monitor = require('./monitor');
const bulk = require('./bulk');
const shortage = require('./shortage'), repairs = require('./repairs'); // seit 3.411.12
const checks = require('./checks'); // Prüffristen, seit 3.411.13
const scanundo = require('./scanundo'), itemLinks = require('./links'), itemSets = require('./sets'), plaus = require('./plaus'), dispo = require('./dispo'), itemfile = require('./itemfile'), team = require('./team'); // seit 3.411.14 / .26
const lateChecks = (db, ids) => { try { return checks.late(db, ids).map(r => ({ name: r.name, text: r.label, late: true })); } catch (e) { return []; } };
app.use(monitor.middleware); // System-Monitor (seit 3.376): zählt API-Anfragen, Dauer, Fehler
// Antworten komprimieren (HTML/JS/CSS/JSON/SVG): die Einstellungsseite allein hat >100 KB. Eigenbau mit zlib, keine neue Abhängigkeit.
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.headers.range || !/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return next();
  const zlib = require('zlib'), ow = res.write, oe = res.end;
  let gz = null, decided = false;
  const decide = () => {
    if (decided) return; decided = true;
    const ct = String(res.getHeader('Content-Type') || ''), len = Number(res.getHeader('Content-Length') || 0);
    if (res.statusCode !== 200 || res.getHeader('Content-Encoding') || !/text\/|json|javascript|svg|xml|manifest/.test(ct) || /event-stream/.test(ct) || (len && len < 1024)) return;
    gz = zlib.createGzip({ level: 5 });
    res.setHeader('Content-Encoding', 'gzip'); res.removeHeader('Content-Length'); res.setHeader('Vary', 'Accept-Encoding');
    gz.on('data', c => ow.call(res, c)); gz.on('drain', () => res.emit('drain'));
  };
  res.write = function (c, enc, cb) { decide(); return gz ? gz.write(c, enc, cb) : ow.call(res, c, enc, cb); };
  res.end = function (c, enc, cb) {
    decide(); if (!gz) return oe.call(res, c, enc, cb);
    if (typeof c === 'function') { cb = c; c = null; } else if (typeof enc === 'function') { cb = enc; enc = undefined; }
    if (c) gz.write(c, enc);
    gz.on('end', () => oe.call(res, undefined, undefined, cb)); gz.end(); return res;
  };
  next();
});
app.use(express.json({ limit: '2mb' }));

// Grundlegende Sicherheits-Header
// Content-Security-Policy: Skripte, Bilder und Verbindungen nur vom eigenen Server
// (seit 3.1 ist auch die Scanner-Komponente lokal). Inline-Skripte bleiben erlaubt,
// weil die Seiten sie nutzen; fremde Quellen sind damit trotzdem ausgeschlossen.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "font-src 'self' data:",
  "connect-src 'self' ws://127.0.0.1:47820 ws://localhost:47820", // Stream-Deck-Plugin auf demselben Rechner
  "frame-src 'self' blob:",
  "object-src 'self' blob:", // PDF-Anzeige im Browser
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

// Kompression (seit 3.374): Skripte, Stile und Seiten gehen als Brotli/gzip raus (rund ein Viertel der Größe), große API-Antworten als gzip.
// Komprimiert wird einmal pro Dateiversion und dann aus dem Speicher geliefert.
const zlibC = require('zlib');
const ZC = new Map();
const pickEnc = (req) => { const a = String(req.headers['accept-encoding'] || ''); return /\bbr\b/.test(a) ? 'br' : /\bgzip\b/.test(a) ? 'gzip' : null; };
const zipBuf = (raw, enc) => enc === 'br' ? zlibC.brotliCompressSync(raw, { params: { [zlibC.constants.BROTLI_PARAM_QUALITY]: 6, [zlibC.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }) : zlibC.gzipSync(raw, { level: 6 });
app.use((req, res, next) => {
  if (req.method !== 'GET' || !/\.(js|css|svg|json|txt|xml)$/.test(req.path) || req.path.startsWith('/api/')) return next();
  const enc = pickEnc(req); if (!enc) return next();
  let f; try { f = path.normalize(path.join(path.join(__dirname, 'public'), decodeURIComponent(req.path))); } catch (e) { return next(); }
  if (!f.startsWith(path.join(__dirname, 'public') + path.sep)) return next();
  try {
    const st = fs.statSync(f); if (!st.isFile() || st.size < 1400 || st.size > 8 * 1048576) return next();
    const key = f + '|' + enc; let c = ZC.get(key);
    if (!c || c.t !== st.mtimeMs) { const raw = fs.readFileSync(f); c = { t: st.mtimeMs, body: zipBuf(raw, enc), etag: `"${st.mtimeMs.toString(36)}-${raw.length.toString(36)}-${enc}"` }; ZC.set(key, c); }
    res.setHeader('Vary', 'Accept-Encoding'); res.setHeader('ETag', c.etag);
    res.setHeader('Cache-Control', /\.(js|css)$/.test(f) && req.query && req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache');
    if (req.headers['if-none-match'] === c.etag) return res.status(304).end();
    res.type(path.extname(f)); res.setHeader('Content-Encoding', enc); res.setHeader('Content-Length', c.body.length); res.end(c.body);
  } catch (e) { next(); }
});
app.use('/api', (req, res, next) => {
  if (!/\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) return next();
  const orig = res.json.bind(res);
  res.json = (obj) => {
    let body; try { body = JSON.stringify(obj); } catch (e) { return orig(obj); }
    if (body === undefined || body.length < 1400 || res.headersSent) return orig(obj);
    zlibC.gzip(body, { level: 4 }, (err, buf) => {
      if (err) return orig(obj);
      res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Vary', 'Accept-Encoding'); res.setHeader('Content-Encoding', 'gzip'); res.setHeader('Content-Length', buf.length); res.end(buf);
    });
    return res;
  };
  next();
});

// Artikel-, Case- und Zubehörbilder: Dateinamen sind UUIDs (ändern sich bei neuem Bild), daher lange cachen.
// Mit ?w=120|240|480|800 kommt eine kleine WebP-Vorschau (einmal erzeugt, dann aus data/cache/thumbs).
const THUMB_DIR = path.join(__dirname, 'data', 'cache', 'thumbs');
const thumbBusy = new Map();
app.get(/^\/uploads\/(items|cases|parts|repairs)\/([A-Za-z0-9._-]+)$/, async (req, res, next) => {
  const w = parseInt(req.query.w, 10), src = path.join(__dirname, 'public', 'uploads', req.params[0], req.params[1]);
  res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
  if (req.query.full) { const o = images.findOriginal(req.params[0], req.params[1]); if (o) return res.sendFile(o); } // Original nur beim Vergrößern
  if (![120, 240, 480, 800].includes(w) || !fs.existsSync(src) || !/\.(jpe?g|png|webp)$/i.test(src)) return next();
  const out = path.join(THUMB_DIR, `${w}-${req.params[0]}-${req.params[1].replace(/\.[^.]+$/, '')}.webp`);
  try {
    if (!fs.existsSync(out)) {
      let job = thumbBusy.get(out);
      if (!job) { job = (async () => { const sharp = require('sharp'); fs.mkdirSync(THUMB_DIR, { recursive: true }); const buf = await sharp(src, { failOn: 'none' }).rotate().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true }).webp({ quality: w <= 240 ? 60 : 72 }).toBuffer(); fs.writeFileSync(out + '.tmp', buf); fs.renameSync(out + '.tmp', out); })().finally(() => thumbBusy.delete(out)); thumbBusy.set(out, job); }
      await job;
    }
    res.type('image/webp'); fs.createReadStream(out).pipe(res);
  } catch (e) { next(); }
});

// Ladezeit: Skripte und Stile in den Seiten bekommen eine Versionsnummer (?v=…). Mit ihr dürfen sie ein Jahr im Browser bleiben,
// ohne dass bei jedem Seitenaufruf nachgefragt wird. Nach einem Update oder Neustart ändert sich die Nummer, dann lädt jeder neu.
// Die Seiten selbst (HTML) werden weiter bei jedem Aufruf geprüft, damit Updates sofort ankommen.
const ASSET_V = (require('./package.json').version || '0') + '-' + Date.now().toString(36);
const PUB_DIR = path.join(__dirname, 'public'), HTML_MEMO = new Map();
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  let p = req.path; if (p === '/') p = '/index.html'; else if (!/\.[A-Za-z0-9]+$/.test(p)) p += '.html';
  if (!/\.html$/.test(p)) return next();
  let f; try { f = path.normalize(path.join(PUB_DIR, decodeURIComponent(p))); } catch (e) { return next(); }
  if (!f.startsWith(PUB_DIR + path.sep)) return next();
  try {
    const st = fs.statSync(f); if (!st.isFile()) return next();
    let m = HTML_MEMO.get(f);
    if (!m || m.t !== st.mtimeMs) { m = { t: st.mtimeMs, body: fs.readFileSync(f, 'utf8').replace(/((?:src|href)=")(\/(?:js|css)\/[^"?#]+\.(?:js|css))(")/g, `$1$2?v=${ASSET_V}$3`) }; HTML_MEMO.set(f, m); }
    res.setHeader('Cache-Control', 'no-cache'); res.type('html');
    const enc = pickEnc(req);
    if (enc && m.body.length > 1400) { m[enc] = m[enc] || zipBuf(Buffer.from(m.body), enc); res.setHeader('Vary', 'Accept-Encoding'); res.setHeader('Content-Encoding', enc); res.setHeader('Content-Length', m[enc].length); return res.end(m[enc]); }
    res.send(m.body);
  } catch (e) { next(); }
});

// HTML/JS/CSS nicht dauerhaft cachen, damit Updates sofort bei allen ankommen
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html', 'htm'],
  setHeaders: (res, filePath) => {
    if (/\.(js|css)$/.test(filePath) && res.req && res.req.query && res.req.query.v) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // Datei mit Versionsnummer ändert sich nie unter derselben Adresse
    } else if (/\.(html|js|css)$/.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// Request Logging Middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api/')) {
      const safeUrl = req.originalUrl.replace(/([?&]token=)[^&]+/, '$1***');
      const logMsg = `${req.method} ${safeUrl} -> ${res.statusCode} (${duration}ms)${req.user ? ' [' + req.user.name + ']' : ''}`;
      if (res.statusCode >= 400) {
        logger.warn(logMsg);
      } else {
        logger.info(logMsg);
      }
    }
  });
  next();
});

// Seit 3.1 nur noch per Header – Tokens in der Adresse (?token=) landen sonst in
// Browser-Verlauf und Proxy-Logs. Downloads holt der Browser per fetch mit Header.
function getRequestToken(req) {
  return req.headers['x-auth-token'] ||
    (req.headers.authorization && /^Bearer\s+/i.test(req.headers.authorization) && req.headers.authorization.split(' ')[1]) ||
    null;
}

// Auth middleware to attach req.user from token
// Abmeldung bei Inaktivität: Minuten aus den Einstellungen (0 = aus)
auth.setIdleMinutesProvider(() => {
  const v = cachedSettings().security_idle_minutes;
  return v === undefined || v === null ? auth.DEFAULT_IDLE_MINUTES : v;
});

app.use((req, res, next) => {
  const token = getRequestToken(req);
  if (token) {
    try {
      // Nur echte Nutzeraktionen (vom Browser markiert) halten die Sitzung wach
      const activity = req.get('x-wawi-activity') === '1' || req.path === '/api/auth/heartbeat';
      const { session, reason } = auth.resolveSession(token, { activity });
      if (session) {
        req.user = session;
        req.authToken = token;
      } else {
        req.sessionEndReason = reason;
        if (reason === 'idle') logger.info(`Sitzung wegen Inaktivität beendet (${req.method} ${req.path})`);
      }
    } catch (e) {
      logger.error('Fehler beim Prüfen der Sitzung', e);
    }
  }
  next();
});

function unauthorized(req, res) {
  const idle = req.sessionEndReason === 'idle';
  return res.status(401).json({
    error: idle ? 'Du wurdest wegen Inaktivität abgemeldet. Bitte melde dich neu an.' : 'Nicht angemeldet. Bitte melde dich an.',
    reason: req.sessionEndReason || null
  });
}

// ─── ZUGRIFFSSCHUTZ ───────────────────────────────────────────────────────────
// Bis v2.0.1 waren viele API-Routen ohne Anmeldung erreichbar. Jetzt gilt:
// Alles unter /api/ erfordert eine Anmeldung – außer diesen öffentlichen Routen.
const PUBLIC_API = [
  { method: 'GET', pattern: /^\/api\/tls\/(cert|info)$/ },
  { method: 'POST', pattern: /^\/api\/auth\/login$/ },
  { method: 'POST', pattern: /^\/api\/auth\/logout$/ },
  { method: 'GET', pattern: /^\/api\/auth\/me$/ },
  { method: 'GET', pattern: /^\/api\/system\/ping$/ },
  // Anmeldung mit Pocket ID (OIDC)
  { method: 'GET', pattern: /^\/api\/auth\/oidc\/(config|start|callback)$/ },
  // QR-Bilder werden per <img src> geladen und enthalten nur die Code-ID
  { method: 'GET', pattern: /^\/api\/qr\/[^/]+(\/png|\/matrix)?$/ },
  // Event-Modul: Gruppenportal für Externe (Zugriff nur mit geheimem Link-Token)
  { method: 'GET', pattern: /^\/api\/evp\// }, { method: 'POST', pattern: /^\/api\/evp\// }, { method: 'PUT', pattern: /^\/api\/evp\// }, { method: 'DELETE', pattern: /^\/api\/evp\// }
];

app.use('/api', (req, res, next) => {
  const fullPath = req.baseUrl + req.path;
  const isPublic = PUBLIC_API.some(r => r.method === req.method && r.pattern.test(fullPath));
  if (isPublic || req.user) return next();
  return unauthorized(req, res);
});

// Rechte pro Tab (seit 3.4): jede API-Anfrage wird gegen die Stufe des Tabs geprüft
const perms = require('./perms');
app.use('/api', perms.middleware(getDb));
app.use('/api', require('./activity').middleware(getDb)); // Verlauf: Änderungen an Artikeln, Cases, Kabeln dauerhaft protokollieren

function requireAuth(req, res, next) {
  if (!req.user) return unauthorized(req, res);
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return unauthorized(req, res);
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Zugriff verweigert. Nur Administratoren haben Zugriff auf diese Funktion.' });
  }
  next();
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function generateQrCode(id, type) {
  return `${type.toUpperCase()}-${id}`;
}

// Sammelt die Bildpfade von Artikeln (vor dem Löschen aufrufen, danach entfernen)
function collectItemImages(ids) {
  if (!ids.length) return [];
  const db = getDb();
  const ph = ids.map(() => '?').join(',');
  const paths = db.prepare(`SELECT image_path FROM items WHERE id IN (${ph}) AND image_path IS NOT NULL`).all(...ids).map(r => r.image_path);
  db.prepare(`SELECT images_json FROM items WHERE id IN (${ph}) AND images_json IS NOT NULL`).all(...ids)
    .forEach(r => { try { JSON.parse(r.images_json).forEach(p => paths.push(p)); } catch (e) {} });
  db.prepare(`SELECT images_json FROM spec_suggestions WHERE item_id IN (${ph})`).all(...ids)
    .forEach(r => { try { JSON.parse(r.images_json || '[]').forEach(i => paths.push(i.path || i)); } catch (e) {} });
  // Bilder, die andere (verbleibende) Exemplare desselben Produkts noch nutzen, bleiben erhalten
  const used = new Set();
  db.prepare(`SELECT image_path, images_json FROM items WHERE id NOT IN (${ph})`).all(...ids).forEach(r => {
    if (r.image_path) used.add(r.image_path);
    try { JSON.parse(r.images_json || '[]').forEach(p => used.add(p)); } catch (e) {}
  });
  return paths.filter(p => !used.has(p));
}

// "HDMI-Kabel 3" → "HDMI-Kabel" (Serien aus dem Mehrfach-Anlegen erkennen)
function baseName(name) {
  return String(name || '').trim().replace(/\s+\d+$/, '');
}

// Produktbilder eines Artikels (erstes = Hauptbild); ältere Artikel haben nur image_path
function itemImageList(item) {
  let l = [];
  try { l = JSON.parse(item.images_json || '[]'); } catch (e) {}
  if (!Array.isArray(l)) l = [];
  if (!l.length && item.image_path) l = [item.image_path];
  return l;
}
const touchInfo = (db, id, req, text) => { if (!id) return; db.prepare('UPDATE items SET info_updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id); if (text) logChange(db, req, { item_id: id, text }); };
function saveImageList(db, id, list) {
  db.prepare('UPDATE items SET images_json = ?, image_path = ? WHERE id = ?').run(list.length ? JSON.stringify(list) : null, list[0] || null, id);
}

function userExists(db, userId) {
  return !!db.prepare('SELECT 1 FROM users WHERE id = ?').get(userId);
}

// Übernimmt nur Felder, die im Request tatsächlich mitgeschickt wurden
function pick(body, existing, field, fallback = null) {
  if (body && Object.prototype.hasOwnProperty.call(body, field)) {
    const v = body[field];
    return v === undefined ? fallback : v;
  }
  return existing[field];
}

// ─── AUTHENTICATION ────────────────────────────────────────────────────────────

app.post('/api/auth/login', (req, res) => {
  const db = getDb();
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Benutzername und Passwort erforderlich.' });
  }

  const limitKey = `${req.ip}|${String(username).toLowerCase()}`;
  if (auth.isLoginBlocked(limitKey)) {
    logger.warn(`Login gesperrt (zu viele Versuche): ${username} von ${req.ip}`);
    return res.status(429).json({ error: 'Zu viele Fehlversuche. Bitte warte 15 Minuten und versuche es dann erneut.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE LOWER(name) = LOWER(?)').get(username);
  if (!user || !auth.verifyPassword(password, user.password_hash)) {
    auth.registerFailedLogin(limitKey);
    logger.warn(`Fehlgeschlagener Login für "${username}" von ${req.ip}`);
    return res.status(401).json({ error: 'Ungültiger Benutzername oder Passwort.' });
  }

  auth.resetLoginAttempts(limitKey);

  // Alte, schwächere Passwort-Hashes beim Login automatisch modernisieren
  if (auth.needsRehash(user.password_hash)) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hashPassword(password), user.id);
  }

  const { token, session } = auth.createSession(user);
  logger.info(`Anmeldung erfolgreich: ${user.name} (${user.role})`);
  res.json({ success: true, token, user: session, idle_minutes: auth.getIdleMinutes(), labels: caseLabels() });
});

app.post('/api/auth/logout', (req, res) => {
  auth.destroySession(getRequestToken(req));
  res.json({ success: true });
});

// Zertifikat des eigenen HTTPS-Zugangs zum Herunterladen: einmal auf dem VR-PC als vertrauenswürdig installieren, dann läuft VR ohne Warnung.
// Das Zertifikat ist öffentlich (kein Schlüssel), deshalb ohne Anmeldung. Port für die Anleitung kommt mit.
app.get('/api/tls/cert', (req, res) => {
  const crt = path.join(__dirname, 'data', 'tls', 'cert.pem'); if (!fs.existsSync(crt)) return res.status(404).json({ error: 'HTTPS ist auf diesem Server nicht eingerichtet.' });
  res.setHeader('Content-Type', 'application/x-x509-ca-cert'); res.setHeader('Content-Disposition', 'attachment; filename="TechWaWi.crt"'); res.send(fs.readFileSync(crt));
});
app.get('/api/tls/info', (req, res) => { const p = process.env.HTTPS_PORT != null ? +process.env.HTTPS_PORT : 3443; res.json({ https_port: p || null, cert: fs.existsSync(path.join(__dirname, 'data', 'tls', 'cert.pem')) }); });
app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ authenticated: false, reason: req.sessionEndReason || null });
  }
  let accent = null; try { const r = getDb().prepare('SELECT accent_color FROM users WHERE id = ?').get(req.user.userId); accent = r && r.accent_color || null; } catch (e) {}
  let prefs = null; try { const r = getDb().prepare('SELECT prefs FROM users WHERE id = ?').get(req.user.userId); prefs = r && r.prefs ? JSON.parse(r.prefs) : null; } catch (e) {}
  res.json({ authenticated: true, user: req.user, idle_minutes: auth.getIdleMinutes(), labels: caseLabels(), accent, prefs });
});

// Herzschlag: hält die Sitzung wach, solange im Browser wirklich gearbeitet wird
app.post('/api/auth/heartbeat', requireAuth, (req, res) => {
  res.json({ ok: true, idle_minutes: auth.getIdleMinutes() });
});

app.put('/api/users/:id/password', requireAuth, (req, res) => {
  const db = getDb();
  const { password } = req.body || {};
  const pwError = auth.passwordProblem(password);
  if (pwError) return res.status(400).json({ error: pwError });

  if (req.user.role !== 'admin' && req.user.userId !== req.params.id) {
    return res.status(403).json({ error: 'Keine Berechtigung zum Ändern dieses Passworts.' });
  }
  // Das eigene Passwort nur mit dem bisherigen ändern (schützt bei offen gelassenem Gerät)
  if (req.user.userId === req.params.id) {
    const own = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.params.id);
    if (!own || !auth.verifyPassword((req.body || {}).current_password || '', own.password_hash)) {
      return res.status(400).json({ error: 'Das bisherige Passwort stimmt nicht.' });
    }
  }

  const target = db.prepare('SELECT id, name FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'Nutzer nicht gefunden.' });

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hashPassword(password), req.params.id);
  // Andere Sitzungen dieses Nutzers abmelden (die eigene bleibt bestehen)
  auth.destroyUserSessions(req.params.id, req.user.userId === req.params.id ? req.authToken : null);
  logger.info(`Passwort geändert für ${target.name} durch ${req.user.name}`);
  res.json({ success: true, message: 'Passwort erfolgreich geändert!' });
});

// ─── USERS ──────────────────────────────────────────────────────────────────────

const PROFILE_DIR = path.join(__dirname, 'public', 'uploads', 'profiles');
try { fs.mkdirSync(PROFILE_DIR, { recursive: true }); } catch (e) {}

const profileUpload = multer({
  storage: multer.diskStorage({
    destination: PROFILE_DIR,
    filename: (req, file, cb) => {
      const ext = (path.extname(file.originalname || '').toLowerCase().match(/^\.(jpe?g|png|gif|webp|heic)$/) || ['.jpg'])[0];
      cb(null, `${uuidv4()}${ext}`);
    }
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype)) return cb(null, true);
    cb(new Error('Nur Bilddateien sind als Profilbild erlaubt.'));
  }
});

const USER_FIELDS = 'id, name, last_name, color, avatar, role, profile_picture, can_invoice, email, onboarding_state, onboarding_done_at, onboarding_required';

app.get('/api/users', (req, res) => {
  const db = getDb();
  res.json(db.prepare(`SELECT ${USER_FIELDS} FROM users ORDER BY name COLLATE NOCASE`).all()
    .map(u => (req.user && req.user.role === 'admin' ? { ...u, role_ids: perms.userRoleIds(db, u.id) } : u)));
});

app.post('/api/users/:id/avatar', requireAdmin, (req, res) => {
  profileUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'Kein Bild hochgeladen' });
    const db = getDb();
    const user = db.prepare('SELECT profile_picture FROM users WHERE id = ?').get(req.params.id);
    if (!user) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
      return res.status(404).json({ error: 'Nutzer nicht gefunden' });
    }
    const filename = '/uploads/profiles/' + req.file.filename;
    db.prepare('UPDATE users SET profile_picture = ? WHERE id = ?').run(filename, req.params.id);
    // Altes Profilbild aufräumen
    if (user.profile_picture && user.profile_picture.startsWith('/uploads/profiles/')) {
      try { fs.unlinkSync(path.join(PROFILE_DIR, path.basename(user.profile_picture))); } catch (e) {}
    }
    res.json({ success: true, profile_picture: filename });
  });
});

app.get('/api/users/me', requireAuth, (req, res) => {
  res.json(req.user);
});

// E-Mail (für die Anmeldung mit Pocket ID): gültig und eindeutig
function userEmailProblem(db, email, exceptId) {
  const e = String(email || '').trim();
  if (!e) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Die E-Mail-Adresse sieht ungültig aus.';
  const other = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(e);
  return other && other.id !== exceptId ? 'Diese E-Mail ist schon bei einem anderen Nutzer hinterlegt.' : null;
}

function nameTaken(db, name, exceptId = null) {
  const row = db.prepare('SELECT id FROM users WHERE LOWER(name) = LOWER(?)').get(name);
  return row && row.id !== exceptId;
}

app.post('/api/users', requireAdmin, (req, res) => {
  const db = getDb();
  const { color, avatar, role, password } = req.body || {};
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  if (nameTaken(db, name)) return res.status(409).json({ error: `Es gibt bereits einen Nutzer namens "${name}".` });
  const id = uuidv4();
  const pwError = auth.passwordProblem(password);
  if (pwError) return res.status(400).json({ error: `Startpasswort: ${pwError}` });
  const hash = auth.hashPassword(password);
  const emailErr = userEmailProblem(db, (req.body || {}).email, null);
  if (emailErr) return res.status(400).json({ error: emailErr });
  db.prepare('INSERT INTO users (id, name, last_name, color, avatar, role, password_hash, can_invoice, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, name, String((req.body || {}).last_name || '').trim().slice(0, 60) || null, color || '#6366f1', avatar || '👤', role === 'admin' ? 'admin' : 'user', hash,
    (req.body || {}).can_invoice !== undefined ? ((req.body || {}).can_invoice ? 1 : 0) : (role === 'admin' ? 1 : 0),
    String((req.body || {}).email || '').trim() || null
  );
  db.prepare('UPDATE users SET onboarding_required = ? WHERE id = ?').run((req.body || {}).onboarding_required === false ? 0 : 1, id);
  if (Array.isArray((req.body || {}).role_ids)) perms.setUserRoles(db, id, req.body.role_ids);
  logger.info(`Nutzer angelegt: ${name} durch ${req.user.name}`);
  res.json(db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id = ?`).get(id));
});

app.put('/api/users/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const { color, avatar, role } = req.body || {};
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Nutzer nicht gefunden' });

  const name = String((req.body || {}).name || existing.name).trim();
  if (nameTaken(db, name, existing.id)) return res.status(409).json({ error: `Es gibt bereits einen Nutzer namens "${name}".` });

  const finalRole = role === 'admin' || role === 'user' ? role : existing.role;
  if (existing.role === 'admin' && finalRole !== 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get().c;
    if (admins <= 1) return res.status(400).json({ error: 'Es muss mindestens einen Admin geben.' });
  }

  const canInvoice = (req.body || {}).can_invoice !== undefined ? ((req.body || {}).can_invoice ? 1 : 0) : (existing.can_invoice ? 1 : 0);
  let email = existing.email || null;
  if ((req.body || {}).email !== undefined) {
    const emailErr = userEmailProblem(db, req.body.email, existing.id);
    if (emailErr) return res.status(400).json({ error: emailErr });
    email = String(req.body.email || '').trim() || null;
  }
  db.prepare('UPDATE users SET name = ?, last_name = ?, color = ?, avatar = ?, role = ?, can_invoice = ?, email = ? WHERE id = ?').run(
    name, (req.body || {}).last_name !== undefined ? (String(req.body.last_name || '').trim().slice(0, 60) || null) : (existing.last_name || null), color || existing.color, avatar || existing.avatar, finalRole, canInvoice, email, req.params.id
  );
  if ((req.body || {}).onboarding_required !== undefined) {
    const reqd = req.body.onboarding_required ? 1 : 0;
    // Neu verpflichtend → beim nächsten Öffnen startet die Einführung erneut
    if (reqd && !existing.onboarding_required) db.prepare('UPDATE users SET onboarding_required = 1, onboarding_state = NULL WHERE id = ?').run(req.params.id);
    else db.prepare('UPDATE users SET onboarding_required = ? WHERE id = ?').run(reqd, req.params.id);
  }
  if (Array.isArray((req.body || {}).role_ids)) {
    perms.setUserRoles(db, req.params.id, req.body.role_ids);
    logger.info(`Rollen von ${name} geändert durch ${req.user.name}`);
  }
  res.json(db.prepare(`SELECT ${USER_FIELDS} FROM users WHERE id = ?`).get(req.params.id));
});

app.delete('/api/users/:id', requireAdmin, (req, res) => {
  const db = getDb();
  if (req.user.userId === req.params.id) {
    return res.status(400).json({ error: 'Du kannst deinen eigenen Nutzer nicht löschen.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Nutzer nicht gefunden' });
  if (user.role === 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get().c;
    if (admins <= 1) return res.status(400).json({ error: 'Der letzte Admin kann nicht gelöscht werden.' });
  }

  db.transaction(() => {
    db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE checked_out_by = ?').run(req.params.id);
    db.prepare('UPDATE cases SET checked_out_by = NULL, checked_out_at = NULL WHERE checked_out_by = ?').run(req.params.id);
    db.prepare('UPDATE locations SET owner_user_id = NULL WHERE owner_user_id = ?').run(req.params.id);
    db.prepare('DELETE FROM reservations WHERE user_id = ?').run(req.params.id);
    db.prepare('DELETE FROM checkouts WHERE user_id = ?').run(req.params.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.params.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  })();
  logger.info(`Nutzer gelöscht: ${user.name} (ID: ${req.params.id}) durch ${req.user.name}`);
  res.json({ success: true });
});

// ─── CATEGORIES ───────────────────────────────────────────────────────────────

// Anzeigename einer Kategorie: bei Unterkategorien „Oberkategorie › Unterkategorie“ (Alias cat muss die Kategorie sein)
const CAT_LABEL_SQL = "(CASE WHEN cat.parent_id IS NULL THEN cat.name ELSE (SELECT pc.name FROM categories pc WHERE pc.id = cat.parent_id) || ' › ' || cat.name END)";

// Prüft Oberkategorie-Angabe: höchstens 2 Ebenen, keine Selbstbezüge
function checkParentCategory(db, id, parentId) {
  if (!parentId) return null;
  if (id && parentId === id) return 'Eine Kategorie kann nicht ihre eigene Oberkategorie sein.';
  const p = db.prepare('SELECT * FROM categories WHERE id = ?').get(parentId);
  if (!p) return 'Oberkategorie nicht gefunden.';
  if (p.parent_id) return 'Es gibt nur zwei Ebenen: Unterkategorien können keine eigenen Unterkategorien haben.';
  if (id && db.prepare('SELECT COUNT(*) c FROM categories WHERE parent_id = ?').get(id).c) return 'Diese Kategorie hat selbst Unterkategorien und kann deshalb nicht untergeordnet werden.';
  return null;
}

app.get('/api/categories', (req, res) => {
  const db = getDb();
  // Artikel einmal je Kategorie zählen, Oberkategorien addieren ihre Unterkategorien (vorher: pro Kategorie alle Artikel durchsucht)
  res.json(db.prepare(`WITH n AS (SELECT category_id, COUNT(*) AS k FROM items WHERE deleted_at IS NULL GROUP BY category_id)
    SELECT c.*, COALESCE((SELECT k FROM n WHERE category_id = c.id), 0) + COALESCE((SELECT SUM(k) FROM n WHERE category_id IN (SELECT id FROM categories WHERE parent_id = c.id)), 0) AS item_count
    FROM categories c ORDER BY c.name COLLATE NOCASE`).all());
});

app.post('/api/categories', (req, res) => {
  const db = getDb();
  const { icon, color, parent_id } = req.body || {};
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  const perr = checkParentCategory(db, null, parent_id);
  if (perr) return res.status(400).json({ error: perr });
  const parent = parent_id ? db.prepare('SELECT * FROM categories WHERE id = ?').get(parent_id) : null;
  const id = uuidv4();
  db.prepare('INSERT INTO categories (id, name, icon, color, parent_id) VALUES (?, ?, ?, ?, ?)').run(
    id, name, icon || (parent && parent.icon) || 'box', parent ? parent.color : (color || '#6366f1'), parent_id || null
  );
  res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(id));
});

app.put('/api/categories/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const c = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Kategorie nicht gefunden' });
  const body = req.body || {};
  const name = String(pick(body, c, 'name') || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  const parentId = pick(body, c, 'parent_id') || null;
  const perr = checkParentCategory(db, c.id, parentId);
  if (perr) return res.status(400).json({ error: perr });
  // Unterkategorien haben immer die Farbe ihrer Hauptkategorie
  const parentRow = parentId ? db.prepare('SELECT color FROM categories WHERE id = ?').get(parentId) : null;
  const newColor = parentRow ? parentRow.color : (pick(body, c, 'color') || c.color);
  db.prepare('UPDATE categories SET name = ?, icon = ?, color = ?, parent_id = ? WHERE id = ?').run(name, pick(body, c, 'icon') || c.icon, newColor, parentId, c.id);
  if (!parentId) db.prepare('UPDATE categories SET color = ? WHERE parent_id = ?').run(newColor, c.id);
  res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(c.id));
});

app.delete('/api/categories/:id', requireAdmin, (req, res) => {
  const db = getDb();
  // Eine Oberkategorie wird samt ihren Unterkategorien gelöscht – aber nur, wenn kein Artikel mehr darin liegt
  const ids = [req.params.id, ...db.prepare('SELECT id FROM categories WHERE parent_id = ?').all(req.params.id).map(r => r.id)];
  const ph = ids.map(() => '?').join(',');
  const used = db.prepare(`SELECT COUNT(*) as c FROM items WHERE category_id IN (${ph}) AND deleted_at IS NULL`).get(...ids).c;
  if (used > 0) return res.status(409).json({ error: `In dieser Kategorie${ids.length > 1 ? ' und ihren Unterkategorien' : ''} liegen noch ${used} Artikel. Bitte zuerst die Artikel umsortieren oder löschen.` });
  // Artikel im Papierkorb verlieren nur die Kategorie-Zuordnung
  db.transaction(() => {
    db.prepare(`UPDATE items SET category_id = NULL WHERE category_id IN (${ph})`).run(...ids);
    db.prepare(`DELETE FROM categories WHERE id IN (${ph}) AND id != ?`).run(...ids, req.params.id);
    db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  })();
  res.json({ success: true, deleted: ids.length });
});

// ─── CASES ────────────────────────────────────────────────────────────────────

app.get('/api/cases', (req, res) => {
  const db = getDb();
  const cases = db.prepare(`
    SELECT c.*,
      (SELECT name FROM projects WHERE id = c.checked_out_project_id) as checked_out_project_name,
      u.name as checked_out_by_name,
      u.color as checked_out_by_color,
      u.avatar as checked_out_by_avatar, u.profile_picture as checked_out_by_profile_picture,
      (SELECT name FROM locations WHERE id = c.location_id) as location_name,
      ((SELECT COUNT(*) FROM items WHERE case_id = c.id AND deleted_at IS NULL) + COALESCE((SELECT SUM(qty) FROM case_bulk WHERE case_id = c.id), 0)) as item_count,
      (SELECT COUNT(*) FROM parts WHERE missing = 1 AND (case_id = c.id OR item_id IN (SELECT id FROM items WHERE case_id = c.id AND deleted_at IS NULL))) as missing_count,
      (SELECT group_concat(name, ' | ') FROM parts WHERE case_id = c.id OR item_id IN (SELECT id FROM items WHERE case_id = c.id AND deleted_at IS NULL)) as parts_text
    FROM cases c
    LEFT JOIN users u ON c.checked_out_by = u.id
    ORDER BY c.created_at DESC
  `).all();
  res.json(cases);
});

app.get('/api/cases/:id', (req, res) => {
  const db = getDb();
  const c = db.prepare(`
    SELECT c.*,
      (SELECT name FROM locations WHERE id = c.location_id) as location_name,
      (SELECT name FROM projects WHERE id = c.checked_out_project_id) as checked_out_project_name,
      u.name as checked_out_by_name,
      u.color as checked_out_by_color,
      u.avatar as checked_out_by_avatar, u.profile_picture as checked_out_by_profile_picture
    FROM cases c
    LEFT JOIN users u ON c.checked_out_by = u.id
    WHERE c.id = ?
  `).get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Nicht gefunden' });

  c.items = db.prepare(`
    SELECT i.*,
      ${CAT_LABEL_SQL} as category_name, cat.icon as category_icon, cat.color as category_color,
      (SELECT name FROM projects WHERE id = i.checked_out_project_id) as checked_out_project_name,
      u.name as checked_out_by_name, u.color as checked_out_by_color, u.avatar as checked_out_by_avatar, u.profile_picture as checked_out_by_profile_picture
    FROM items i
    LEFT JOIN categories cat ON i.category_id = cat.id
    LEFT JOIN users u ON i.checked_out_by = u.id
    WHERE i.case_id = ? AND i.deleted_at IS NULL
    ORDER BY i.name COLLATE NOCASE
  `).all(req.params.id);
  c.items.forEach(i => { i.parts = partsOfItem(db, i.id); });
  c.bulk_items = bulk.caseRows(db, c.id);
  c.parts = partsOfCase(db, c.id);
  c.docs = caseDocs(db, c.id);
  c.changes = caseChanges(db, c.id);
  c.history = db.prepare(`SELECT ch.*, u.name as user_name, u.color as user_color, u.avatar as user_avatar, u.profile_picture as user_profile_picture FROM checkouts ch LEFT JOIN users u ON ch.user_id = u.id WHERE ch.case_id = ? ORDER BY ch.created_at DESC LIMIT 20`).all(c.id);

  res.json(c);
});

// Außenmaße eines Cases in cm (leer = keine Angabe)
function saveCaseDims(db, id, body) {
  if (!body || (body.dim_l === undefined && body.dim_b === undefined && body.dim_h === undefined)) return;
  const v = x => { if (x === '' || x == null) return null; const n = parseInt(x, 10); return n > 0 ? Math.min(400, Math.max(10, n)) : null; };
  db.prepare('UPDATE cases SET dim_l = ?, dim_b = ?, dim_h = ? WHERE id = ?').run(v(body.dim_l), v(body.dim_b), v(body.dim_h), id);
}
app.post('/api/cases', (req, res) => {
  const db = getDb();
  const { description, color, icon, product_name, location_id } = req.body || {};
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  const id = uuidv4();
  const qr_code = generateQrCode(id, 'case');
  db.prepare('INSERT INTO cases (id, name, description, color, icon, qr_code, product_name, location_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, name, description || '', color || '#6366f1', String(icon || '').trim().slice(0, 8), qr_code, String(product_name || '').trim().slice(0, 120) || null, location_id || null
  );
  { const ru = Math.min(60, Math.max(0, parseInt((req.body || {}).rack_u, 10) || 0)) || null, rd = Math.min(200, Math.max(0, parseInt((req.body || {}).rack_depth, 10) || 0)) || null; if (ru) db.prepare('UPDATE cases SET rack_u = ?, rack_depth = ? WHERE id = ?').run(ru, rd, id); }
  saveCaseDims(db, id, req.body);
  res.json(db.prepare('SELECT * FROM cases WHERE id = ?').get(id));
});

// Foto für ein Case (ersetzt das Symbol), wird wie Produktbilder verkleinert
const CASE_IMG_DIR = path.join(__dirname, 'public', 'uploads', 'cases');
try { fs.mkdirSync(CASE_IMG_DIR, { recursive: true }); } catch (e) {}
const removeCaseImage = (p) => { if (p && p.startsWith('/uploads/cases/')) { try { fs.unlinkSync(path.join(CASE_IMG_DIR, path.basename(p))); } catch (e) {} images.removeOriginal('cases', path.basename(p)); } };
const caseImageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
app.post('/api/cases/:id/image', (req, res, next) => caseImageUpload.single('file')(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Bild ist größer als 25 MB.' : err.message }) : next()), async (req, res) => {
  try {
    const db = getDb();
    const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
    if (!c) return res.status(404).json({ error: 'Nicht gefunden' });
    if (!req.file) return res.status(400).json({ error: 'Keine Datei empfangen.' });
    const kind = images.sniffExt(req.file.buffer);
    if (!['.jpg', '.png', '.webp'].includes(kind)) return res.status(400).json({ error: 'Nur JPG-, PNG- oder WebP-Bilder sind erlaubt.' });
    const out = await images.compress(req.file.buffer, kind);
    const name = `${uuidv4()}${out.ext}`;
    fs.writeFileSync(path.join(CASE_IMG_DIR, name), out.buf); images.saveOriginal('cases', name, req.file.buffer, kind);
    db.prepare('UPDATE cases SET image_path = ? WHERE id = ?').run(`/uploads/cases/${name}`, c.id);
    removeCaseImage(c.image_path);
    res.json({ success: true, image_path: `/uploads/cases/${name}` });
  } catch (e) { res.status(500).json({ error: 'Bild konnte nicht gespeichert werden: ' + e.message }); }
});
app.delete('/api/cases/:id/image', (req, res) => {
  const db = getDb();
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Nicht gefunden' });
  db.prepare('UPDATE cases SET image_path = NULL WHERE id = ?').run(c.id);
  removeCaseImage(c.image_path);
  res.json({ success: true });
});

app.put('/api/cases/:id', (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Case nicht gefunden' });
  const body = req.body || {};
  const name = String(pick(body, existing, 'name') || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  db.prepare('UPDATE cases SET name = ?, description = ?, color = ?, icon = ?, product_name = ?, location_id = ? WHERE id = ?').run(
    name,
    pick(body, existing, 'description', '') || '',
    pick(body, existing, 'color') || existing.color,
    String(pick(body, existing, 'icon') || '').trim().slice(0, 8),
    String(pick(body, existing, 'product_name') || '').trim().slice(0, 120) || null,
    pick(body, existing, 'location_id') || null,
    req.params.id
  );
  if (body.rack_u !== undefined || body.rack_depth !== undefined) {
    const ru = body.rack_u === '' || body.rack_u == null ? null : Math.min(60, Math.max(1, parseInt(body.rack_u, 10) || 0)) || null, rd = body.rack_depth === '' || body.rack_depth == null ? null : Math.min(200, Math.max(10, parseInt(body.rack_depth, 10) || 0)) || null;
    db.prepare('UPDATE cases SET rack_u = ?, rack_depth = ? WHERE id = ?').run(ru, ru ? rd : null, req.params.id);
  }
  saveCaseDims(db, req.params.id, body);
  db_module.applyCaseLocation(req.params.id); // Artikel im Case ziehen mit
  { const nc = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id); const ch = [['name', 'Name'], ['product_name', 'Bauart'], ['location_id', 'Lagerort'], ['description', 'Beschreibung'], ['color', 'Farbe'], ['icon', 'Symbol']].filter(([k]) => (existing[k] || '') !== (nc[k] || '')).map(x => x[1]); if (ch.length) logChange(db, req, { case_id: nc.id, text: 'Daten geändert: ' + ch.join(', ') }); }
  res.json(db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id));
});

app.delete('/api/cases/:id', (req, res) => {
  const db = getDb();
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  // Verweise lösen, sonst verhindert die Fremdschlüssel-Prüfung das Löschen
  db.transaction(() => {
    // Artikel, die mit dem Case ausgeliehen waren, bleiben beim Nutzer ausgeliehen
    db.prepare('UPDATE items SET case_id = NULL WHERE case_id = ?').run(req.params.id);
    db.prepare('UPDATE checkouts SET case_id = NULL WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM project_items WHERE case_id = ? AND item_id IS NULL').run(req.params.id);
    db.prepare('UPDATE project_items SET case_id = NULL WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM reservations WHERE case_id = ? AND item_id IS NULL').run(req.params.id);
    db.prepare('UPDATE reservations SET case_id = NULL WHERE case_id = ?').run(req.params.id);
    db.prepare('SELECT file_path FROM case_docs WHERE case_id = ?').all(req.params.id).forEach(r => removeDocFile(r.file_path));
    db.prepare('DELETE FROM case_labels WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM case_slots WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM case_bulk WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM case_docs WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM change_log WHERE case_id = ?').run(req.params.id);
    db.prepare('DELETE FROM cases WHERE id = ?').run(req.params.id);
  })();
  removeCaseImage(c.image_path);
  logger.info(`Case gelöscht: ${c.name}`);
  res.json({ success: true });
});

app.post('/api/cases/:id/checkout', (req, res) => {
  const db = getDb();
  const { user_id, notes } = req.body || {};
  if (!user_id) return res.status(400).json({ error: 'Bitte wähle aus, wer den Case ausleiht.' });
  if (!userExists(db, user_id)) return res.status(400).json({ error: 'Unbekannter Nutzer.' });

  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  if (c.checked_out_by) return res.status(400).json({ error: 'Dieser Case ist bereits ausgeliehen.' });
  // Artikel im Case, die schon ausgebucht sind, fehlen beim Ausleihen: vorher bestätigen lassen
  if (!req.body.confirm_missing) {
    const missing = db.prepare(`SELECT i.name, u.name AS holder FROM items i LEFT JOIN users u ON u.id = i.checked_out_by
      WHERE i.case_id = ? AND i.checked_out_by IS NOT NULL AND i.deleted_at IS NULL AND (i.is_fixed_installed = 0 OR i.is_fixed_installed IS NULL)`).all(req.params.id);
    if (missing.length) return res.status(409).json({ error: 'FEHLT: ' + missing.map(m => `${m.name}${m.holder ? ' (bei ' + m.holder + ')' : ''}`).join(', '), missing: missing.map(m => m.name) });
  }
  const project = (req.body || {}).project_id ? db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.body.project_id) : null;
  let gate = null;
  if (project) {
    gate = projectPackGate(db, project, null, c, !!req.body.add_extra, user_id);
    if (gate.ask) return res.status(409).json({ error: `NACHTRAG: Steht nicht auf der Packliste von „${project.name}“.` });
  }
  const badInside = db.prepare("SELECT i.name, (SELECT text FROM repairs r WHERE r.item_id = i.id AND r.status IN ('open','repair') LIMIT 1) AS text FROM items i WHERE i.case_id = ? AND i.condition = 'defekt' AND i.checked_out_by IS NULL AND i.deleted_at IS NULL").all(req.params.id);
  badInside.push(...lateChecks(db, db.prepare('SELECT id FROM items WHERE case_id = ? AND checked_out_by IS NULL AND deleted_at IS NULL UNION SELECT item_id FROM case_bulk WHERE case_id = ?').all(req.params.id, req.params.id).map(x => x.id)));
  if (badInside.length && !req.body.confirm_defect) return res.status(409).json({ error: 'DEFEKT: ' + badInside.map(x => x.name).join(', '), defect: badInside });

  const now = new Date().toISOString();
  let shortBulk = [];
  db.transaction(() => {
    // Alle Artikel im Case mitnehmen, die nicht einzeln ausgeliehen oder fest verbaut sind
    db.prepare(`
      UPDATE items SET checked_out_by = ?, checked_out_at = ?
      WHERE case_id = ? AND checked_out_by IS NULL AND deleted_at IS NULL
        AND (is_fixed_installed = 0 OR is_fixed_installed IS NULL)
    `).run(user_id, now, req.params.id);
    db.prepare('UPDATE cases SET checked_out_by = ?, checked_out_at = ? WHERE id = ?').run(user_id, now, req.params.id);
    shortBulk = bulk.caseOut(db, req.params.id, user_id, project ? project.id : null);
    db.prepare('INSERT INTO checkouts (id, case_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(
      uuidv4(), req.params.id, user_id, 'checkout', ((notes || '') + (badInside.length ? ' [Trotz Defekt mitgenommen: ' + badInside.map(x => x.name).join(', ') + ']' : '') + (shortBulk.length ? ' [Menge unvollständig: ' + shortBulk.join(', ') + ']' : '')).trim(), project ? project.id : null
    );
    if (project) markPacked(db, project.id, gate.entry, db.prepare('SELECT id FROM items WHERE case_id = ? AND checked_out_by = ? AND deleted_at IS NULL').all(req.params.id, user_id).map(r => r.id), req.params.id, user_id);
  })();

  res.json({ success: true, short: shortBulk });
});

app.post('/api/cases/:id/return', (req, res) => {
  const db = getDb();
  const { notes } = req.body || {};
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  if (!c.checked_out_by) return res.status(400).json({ error: 'Dieser Case ist gerade nicht ausgeliehen.' });

  const userId = c.checked_out_by;
  const b = req.body || {};
  const missingItems = new Set(Array.isArray(b.missing_items) ? b.missing_items : []);
  let lost = [];
  db.transaction(() => {
    // Fehlende Artikel bleiben beim Ausleiher ausgeliehen, alles andere kommt zurück
    const inCase = db.prepare('SELECT id, name FROM items WHERE case_id = ? AND checked_out_by = ?').all(req.params.id, userId);
    inCase.filter(i => !missingItems.has(i.id))
      .forEach(i => db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(i.id));
    lost = [
      ...inCase.filter(i => missingItems.has(i.id)).map(i => i.name),
      ...applyPartsCheck(db, 'case_id = ? OR item_id IN (SELECT id FROM items WHERE case_id = ?)', [req.params.id, req.params.id], b.missing_parts)
    ];
    lost.push(...bulk.caseReturn(db, req.params.id, userId, b.missing_bulk || {}));
    db.prepare('UPDATE cases SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(req.params.id);
    db.prepare('INSERT INTO checkouts (id, case_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(
      uuidv4(), req.params.id, userId, 'return', returnNote(notes, lost), c.checked_out_project_id || null
    );
    if (c.checked_out_project_id) markReturned(db, inCase.filter(i => !missingItems.has(i.id)).map(i => i.id), req.params.id);
  })();
  if (lost.length) logger.warn(`Rückgabe "${c.name}": fehlt ${lost.join(', ')}`);
  res.json({ success: true, missing: lost });
});

// ─── ZUBEHÖR OHNE QR-CODE (seit 3.10) ─────────────────────────────────────────

// Bezeichnung für „Case“ (einstellbar, z. B. „Koffer“)
function caseLabels() {
  const s = cachedSettings();
  return { case_singular: s.case_label_singular || 'Case', case_plural: s.case_label_plural || 'Cases' };
}
const partsOfItem = (db, id) => db.prepare('SELECT id, name, qty, missing, image_path FROM parts WHERE item_id = ? ORDER BY created_at, name COLLATE NOCASE').all(id);
const partsOfCase = (db, id) => db.prepare('SELECT id, name, qty, missing, image_path FROM parts WHERE case_id = ? ORDER BY created_at, name COLLATE NOCASE').all(id);
const partLine = (p) => `${p.name}${p.qty > 1 ? ' ×' + p.qty : ''}`;

app.post('/api/parts', (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 120);
  if (!name) return res.status(400).json({ error: 'Bitte einen Namen für das Zubehör eingeben.' });
  const qty = Math.max(1, Math.min(999, parseInt(b.qty, 10) || 1));
  if (!!b.item_id === !!b.case_id) return res.status(400).json({ error: 'Zubehör gehört entweder zu einem Artikel oder zu einem Case.' });
  if (b.item_id && !db.prepare('SELECT 1 FROM items WHERE id = ? AND deleted_at IS NULL').get(b.item_id)) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  if (b.case_id && !db.prepare('SELECT 1 FROM cases WHERE id = ?').get(b.case_id)) return res.status(404).json({ error: 'Case nicht gefunden' });
  const id = uuidv4();
  let also = 0;
  db.transaction(() => {
    db.prepare('INSERT INTO parts (id, item_id, case_id, name, qty) VALUES (?, ?, ?, ?, ?)').run(id, b.item_id || null, b.case_id || null, name, qty);
    // Zubehör auch für gleiche Artikel (Exemplare) anlegen; ein bereits vorhandenes gleichnamiges Zubehör wird nicht verdoppelt
    if (b.item_id && Array.isArray(b.also_items)) {
      [...new Set(b.also_items)].filter(x => x !== b.item_id).slice(0, 50).forEach(itemId => {
        if (!db.prepare('SELECT 1 FROM items WHERE id = ? AND deleted_at IS NULL').get(itemId)) return;
        if (db.prepare('SELECT 1 FROM parts WHERE item_id = ? AND name = ? COLLATE NOCASE').get(itemId, name)) return;
        db.prepare('INSERT INTO parts (id, item_id, name, qty) VALUES (?, ?, ?, ?)').run(uuidv4(), itemId, name, qty);
        also++;
      });
    }
  })();
  if (b.item_id) touchInfo(db, b.item_id, req, `Zubehör hinzugefügt: ${name}`);
  else logChange(db, req, { case_id: b.case_id, text: `Zubehör hinzugefügt: ${name}` });
  res.json({ ...db.prepare('SELECT id, name, qty, missing FROM parts WHERE id = ?').get(id), also });
});

app.put('/api/parts/:id', (req, res) => {
  const db = getDb();
  const p = db.prepare('SELECT * FROM parts WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Zubehör nicht gefunden' });
  const b = req.body || {};
  const name = String(pick(b, p, 'name') || '').trim().slice(0, 120);
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  db.prepare('UPDATE parts SET name = ?, qty = ?, missing = ? WHERE id = ?').run(
    name, Math.max(1, Math.min(999, parseInt(pick(b, p, 'qty'), 10) || 1)), pick(b, p, 'missing') ? 1 : 0, p.id);
  if (p.missing && !pick(b, p, 'missing')) { if (p.item_id) touchInfo(db, p.item_id, req, `Zubehör wieder da: ${p.name}`); else logChange(db, req, { case_id: p.case_id, text: `Zubehör wieder da: ${p.name}` }); }
  { const np = db.prepare('SELECT * FROM parts WHERE id = ?').get(p.id);
    if (np.name !== p.name || np.qty !== p.qty) { const t = `Zubehör geändert: ${p.name}${p.qty > 1 ? ' ×' + p.qty : ''} → ${np.name}${np.qty > 1 ? ' ×' + np.qty : ''}`; if (p.item_id) touchInfo(db, p.item_id, req, t); else logChange(db, req, { case_id: p.case_id, text: t }); } }
  res.json(db.prepare('SELECT id, name, qty, missing FROM parts WHERE id = ?').get(p.id));
});

// Foto je Zubehör (seit 3.151): verkleinert gespeichert, wie bei Artikelbildern
const PART_IMG_DIR = path.join(__dirname, 'public', 'uploads', 'parts');
fs.mkdirSync(PART_IMG_DIR, { recursive: true });
const removePartImage = (p) => { if (p && p.startsWith('/uploads/parts/')) { try { fs.unlinkSync(path.join(PART_IMG_DIR, path.basename(p))); } catch (e) {} images.removeOriginal('parts', path.basename(p)); } };
const partImageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
app.post('/api/parts/:id/image', (req, res, next) => partImageUpload.single('file')(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Bild ist größer als 25 MB.' : err.message }) : next()), async (req, res) => {
  try {
    const db = getDb();
    const p = db.prepare('SELECT * FROM parts WHERE id = ?').get(req.params.id);
    if (!p) return res.status(404).json({ error: 'Zubehör nicht gefunden' });
    if (!req.file) return res.status(400).json({ error: 'Keine Datei empfangen.' });
    const kind = images.sniffExt(req.file.buffer);
    if (!['.jpg', '.png', '.webp'].includes(kind)) return res.status(400).json({ error: 'Nur JPG-, PNG- oder WebP-Bilder sind erlaubt.' });
    const out = await images.compress(req.file.buffer, kind);
    const name = `${uuidv4()}${out.ext}`;
    fs.writeFileSync(path.join(PART_IMG_DIR, name), out.buf); images.saveOriginal('parts', name, req.file.buffer, kind);
    db.prepare('UPDATE parts SET image_path = ? WHERE id = ?').run(`/uploads/parts/${name}`, p.id);
    removePartImage(p.image_path);
    if (p.item_id) touchInfo(db, p.item_id, req, `Foto bei Zubehör: ${p.name}`);
    res.json({ success: true, image_path: `/uploads/parts/${name}` });
  } catch (e) { res.status(500).json({ error: 'Bild konnte nicht gespeichert werden: ' + e.message }); }
});
app.delete('/api/parts/:id/image', (req, res) => {
  const db = getDb();
  const p = db.prepare('SELECT * FROM parts WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Zubehör nicht gefunden' });
  db.prepare('UPDATE parts SET image_path = NULL WHERE id = ?').run(p.id);
  removePartImage(p.image_path);
  res.json({ success: true });
});

// Plan-Grundlage: Bild oder PDF (erste Seite) hochladen, als JPG verkleinert speichern
const PLAN_IMG_DIR = path.join(__dirname, 'public', 'uploads', 'plans');
fs.mkdirSync(PLAN_IMG_DIR, { recursive: true });
const planImageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024 } });
app.post('/api/plans/:pid/image', (req, res, next) => planImageUpload.single('file')(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Datei ist größer als 40 MB.' : err.message }) : next()), async (req, res) => {
  const tmpBase = path.join(require('os').tmpdir(), 'plan-' + uuidv4());
  try {
    if (!getDb().prepare('SELECT 1 FROM project_plans WHERE id = ?').get(req.params.pid)) return res.status(404).json({ error: 'Plan nicht gefunden' });
    if (!req.file) return res.status(400).json({ error: 'Keine Datei empfangen.' });
    if (!sharpLib) return res.status(500).json({ error: 'Bildverarbeitung ist nicht verfügbar.' });
    let buf = req.file.buffer;
    if (buf.slice(0, 4).toString() === '%PDF') {
      fs.writeFileSync(tmpBase + '.pdf', buf);
      await new Promise((resolve, reject) => require('child_process').execFile('pdftoppm', ['-png', '-r', '150', '-f', '1', '-l', '1', '-singlefile', tmpBase + '.pdf', tmpBase], err => err ? reject(err) : resolve()))
        .catch(err => { throw Object.assign(new Error(err.code === 'ENOENT' ? 'PDF-Import braucht Poppler (pdftoppm). Auf dem Mac: brew install poppler' : 'PDF konnte nicht gelesen werden.'), { status: 422 }); });
      buf = fs.readFileSync(tmpBase + '.png');
    }
    const out = await sharpLib(buf).rotate().resize({ width: 3000, withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
    const meta = await sharpLib(out).metadata();
    const name = uuidv4() + '.jpg';
    fs.writeFileSync(path.join(PLAN_IMG_DIR, name), out);
    res.json({ src: '/uploads/plans/' + name, w: meta.width, h: meta.height });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.status ? e.message : e.code === 'EACCES' || e.code === 'EPERM' ? 'Der Server darf nicht in den Ordner public/uploads/plans schreiben. Dem Benutzer, unter dem TechWaWi läuft, Schreibrechte auf diesen Ordner geben.' : 'Bild konnte nicht verarbeitet werden: ' + e.message });
  } finally {
    for (const ext of ['.pdf', '.png']) { try { fs.unlinkSync(tmpBase + ext); } catch (e) {} }
  }
});

// KI-Plan-Erkennung: liest einen importierten Plan (Flucht- und Rettungsplan, Grundriss) und liefert Wände, Türen, Fenster, Symbole und Maßangaben
// Koordinaten kommen in Pixeln des gespeicherten Plan-Bildes zurück; Maßstab wird im Editor aus Bemaßungen/Maßstab abgeleitet.
const TRACE_PROMPT = `Du liest einen Gebäudeplan (z. B. Flucht- und Rettungsplan, Grundriss) und überträgst ihn in Daten. Das Bild ist ${'${W}'} x ${'${H}'} Pixel groß, Ursprung oben links, x nach rechts, y nach unten. Alle Koordinaten sind Pixel dieses Bildes.

Antworte NUR mit JSON in genau dieser Form (leere Listen, wenn nichts da ist):
{
 "scale": {
  "ratio": Zahl oder null,          // Maßstab 1:N, wenn im Plan angegeben (z. B. 200 bei "M 1:200")
  "measures": [ {"p1":[x,y], "p2":[x,y], "meters": Zahl} ],   // Maßketten/Bemaßungen: Endpunkte der Maßlinie und der gelesene Wert in Metern (Zentimeter/Millimeter umrechnen)
  "bar": {"p1":[x,y], "p2":[x,y], "meters": Zahl} oder null    // Maßstabsbalken
 },
 "walls": [ {"a":[x,y], "b":[x,y], "t": Dicke in Pixeln, "kind":"wall"|"glass"} ],
 "doors": [ {"at":[x,y], "w": Breite in Pixeln, "kind":"single"|"double"|"sliding"|"gate"} ],
 "windows": [ {"at":[x,y], "w": Breite in Pixeln} ],
 "symbols": [ {"type":"exit"|"extinguisher"|"firstaid"|"assembly"|"aed"|"alarm"|"hydrant", "at":[x,y]} ],
 "rooms": [ {"name":"Text", "at":[x,y]} ],
 "notes": "Kurz: was unsicher oder unleserlich war"
}

Regeln:
- Wände als gerade Mittellinien. Durchgehende Wände in möglichst wenige Segmente zusammenfassen. Wanddicke t in Pixeln so, wie sie gezeichnet ist (bei reinen Linien ca. 3). Glaswände/Glasfronten als kind "glass".
- Türen und Fenster liegen IN einer Wand: "at" ist die Mitte der Öffnung auf der Wandlinie, "w" die Breite der Öffnung entlang der Wand.
- Notausgänge (grünes Schild mit laufender Person/Tür) als Symbol "exit" an der Stelle des Schildes oder der Tür. Feuerlöscher rot, Erste Hilfe grünes Kreuz, Sammelplatz grün mit Personen, AED Herz mit Blitz, Brandmelder roter Druckknopf, Wandhydrant.
- Lies Maße genau ab. Nimm nur Bemaßungen, bei denen du beide Endpunkte der Maßlinie und den Zahlenwert sicher erkennst. Trage mehrere unabhängige Maße ein (am besten lange Strecken in beiden Richtungen).
- Ignoriere Legende, Titelfeld, Rahmen, Pfeile der Fluchtwege und Außenanlagen. Erfinde nichts. Bei Unsicherheit weglassen und in "notes" erwähnen.
- Gib Koordinaten als ganze Pixel an.`;
app.post('/api/plans/:pid/trace', async (req, res) => {
  const cfg = specs.getConfig();
  if (!cfg.apiKey) return res.status(400).json({ error: 'Dafür wird der Claude-API-Schlüssel gebraucht (Einstellungen → Produktdaten).' });
  if (!sharpLib) return res.status(500).json({ error: 'Bildverarbeitung (sharp) fehlt auf dem Server.' });
  const src = String((req.body || {}).src || ''), m = src.match(/^\/uploads\/plans\/([\w-]+\.jpg)$/);
  if (!m) return res.status(400).json({ error: 'Plan-Bild fehlt' });
  try {
    const file = path.join(PLAN_IMG_DIR, m[1]); if (!fs.existsSync(file)) return res.status(404).json({ error: 'Plan-Bild nicht gefunden' });
    const meta = await sharpLib(file).metadata();
    const send = await sharpLib(file).resize({ width: 1900, height: 1900, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
    const W = send.info.width, H = send.info.height, f = meta.width / W;
    const content = [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: send.data.toString('base64') } }, { type: 'text', text: TRACE_PROMPT.replace('${W}', W).replace('${H}', H) + (req.body.hint ? '\n\nHinweis des Nutzers: ' + String(req.body.hint).slice(0, 300) : '') }];
    const out = await claudeMsg(cfg, content, cfg.model, 16000, 300000);
    const d = specs._internal.extractJson(out.txt);
    if (!d || typeof d !== 'object') return res.status(502).json({ error: 'Die KI hat keine lesbare Antwort geliefert. Bitte nochmal versuchen.' });
    const num = v => (Number.isFinite(+v) ? +v : null), pt = a => (Array.isArray(a) && num(a[0]) != null && num(a[1]) != null ? [Math.round(a[0] * f), Math.round(a[1] * f)] : null);
    const cap = (a, n) => (Array.isArray(a) ? a.slice(0, n) : []);
    const walls = cap(d.walls, 800).map(w => ({ a: pt(w.a), b: pt(w.b), t: num(w.t) != null ? Math.max(1, w.t * f) : null, kind: w.kind === 'glass' ? 'glass' : 'wall' })).filter(w => w.a && w.b);
    const doors = cap(d.doors, 300).map(o => ({ at: pt(o.at), w: num(o.w) != null ? o.w * f : null, kind: ['single', 'double', 'sliding', 'gate'].includes(o.kind) ? o.kind : 'single' })).filter(o => o.at);
    const windows = cap(d.windows, 300).map(o => ({ at: pt(o.at), w: num(o.w) != null ? o.w * f : null })).filter(o => o.at);
    const TYPES = ['exit', 'extinguisher', 'firstaid', 'assembly', 'aed', 'alarm', 'hydrant'];
    const symbols = cap(d.symbols, 300).map(o => ({ type: TYPES.includes(o.type) ? o.type : null, at: pt(o.at) })).filter(o => o.type && o.at);
    const rooms = cap(d.rooms, 150).map(o => ({ name: String(o.name || '').slice(0, 60), at: pt(o.at) })).filter(o => o.name && o.at);
    const sc = d.scale || {}, meas = x => { const p1 = pt(x && x.p1), p2 = pt(x && x.p2), mt = num(x && x.meters); return p1 && p2 && mt > 0 ? { p1, p2, meters: mt } : null; };
    const scale = { ratio: num(sc.ratio) > 0 ? +sc.ratio : null, measures: cap(sc.measures, 60).map(meas).filter(Boolean), bar: meas(sc.bar) };
    res.json({ walls, doors, windows, symbols, rooms, scale, notes: String(d.notes || '').slice(0, 600), w: meta.width, h: meta.height });
  } catch (e) { console.error('Plan-Erkennung:', e); res.status(502).json({ error: e.message || 'Plan-Erkennung fehlgeschlagen' }); }
});
app.delete('/api/parts/:id', (req, res) => {
  const db = getDb();
  const pr = db.prepare('SELECT item_id, case_id, name, image_path FROM parts WHERE id = ?').get(req.params.id);
  const r = db.prepare('DELETE FROM parts WHERE id = ?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Zubehör nicht gefunden' });
  if (pr) removePartImage(pr.image_path);
  if (pr && pr.item_id) touchInfo(db, pr.item_id, req, `Zubehör entfernt: ${pr.name}`);
  else if (pr) logChange(db, req, { case_id: pr.case_id, text: `Zubehör entfernt: ${pr.name}` });
  res.json({ success: true });
});

// Rückgabe-Prüfung: Zubehör der Auswahl als fehlend/vorhanden markieren. `scopeWhere` bestimmt, welches Zubehör zur Rückgabe gehört.
function applyPartsCheck(db, scopeSql, scopeArgs, missingIds) {
  const missing = new Set(Array.isArray(missingIds) ? missingIds : []);
  const lost = [];
  db.prepare(`SELECT id, name, qty FROM parts WHERE ${scopeSql}`).all(...scopeArgs).forEach(p => {
    const m = missing.has(p.id);
    db.prepare('UPDATE parts SET missing = ? WHERE id = ?').run(m ? 1 : 0, p.id);
    if (m) lost.push(partLine(p));
  });
  return lost;
}
const returnNote = (notes, lost) => [String(notes || '').trim(), lost.length ? 'Fehlt: ' + lost.join(', ') : ''].filter(Boolean).join(' · ');

app.get('/api/items/:id/checklist', (req, res) => {
  const db = getDb();
  const parts = partsOfItem(db, req.params.id);
  res.json({ count: parts.length, parts });
});
// Rack-Belegung: Slots (Position in HE von oben, Höhe, Seite vorne/hinten/durchgehend)
const drawerCfg = c => { if (!c || typeof c !== 'object') return null; const k = v => Math.round(Math.min(1, Math.max(0, +v || 0)) * 10000) / 10000; const cuts = (Array.isArray(c.cuts) ? c.cuts : []).slice(0, 60).map(q => ({ x: k(q.x), y: k(q.y), w: Math.max(0.01, k(q.w)), h: Math.max(0.01, k(q.h)), s: ['rect', 'round'].includes(q.s) ? q.s : 'rect', l: String(q.l || '').slice(0, 40), ...(['hm', 'bp', 'lav', 'cl', 'ws', 'rt', 'sw', 'rx', 'coil', 'bag', 'bat', 'ant', 'psu', 'box'].includes(q.k) ? { k: q.k, o: q.o === 0 || q.o === false ? 0 : 1 } : {}), ...(q.r ? { r: 1 } : {}), ...(typeof q.ref === 'string' && /^[ip]:[A-Za-z0-9_-]{1,60}$/.test(q.ref) ? { ref: q.ref } : {}), ...(typeof q.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(q.c) ? { c: q.c } : {}), ...(q.z > 0 ? { z: Math.min(300, Math.round(+q.z)) } : {}) })); const bg = typeof c.bg === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(c.bg) && c.bg.length < 400000 ? c.bg : undefined; return JSON.stringify({ f: c.f === 'raster' ? 'raster' : 'cut', cuts, ...(bg ? { bg } : {}) }); };
const SLOT_TYPES = ['device', 'drawer', 'power', 'blank', 'fan', 'brush', 'text', 'panel'];
const PANEL_CONN = ['', 'xlrf', 'xlrm', 'pcb', 'pcg', 'pct', 'spk', 'eth', 'trs', 'bnc', 'usb'];
const panelCfg = c => { if (!c || typeof c !== 'object') return null; const n = Math.min(16, Math.max(1, parseInt(c.n, 10) || 12)); return JSON.stringify({ n, c: Array.from({ length: n }, (_, i) => PANEL_CONN.includes((c.c || [])[i]) ? c.c[i] : '') }); };
app.get('/api/cases/:id/slots', (req, res) => {
  const db = getDb(), c = db.prepare('SELECT id, name, rack_u, rack_depth, rack_wheels, color FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  res.json({ case: c, slots: db.prepare('SELECT * FROM case_slots WHERE case_id = ? ORDER BY pos').all(c.id) });
});
// Rack-Maße: HE, Nutztiefe, Rollen (HE nicht kleiner als die belegte Höhe)
app.put('/api/cases/:id/rack', (req, res) => {
  const db = getDb(), c = db.prepare('SELECT id FROM cases WHERE id = ?').get(req.params.id), b = req.body || {};
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  const ru = Math.min(60, Math.max(0, parseInt(b.rack_u, 10) || 0)), rd = Math.min(200, Math.max(0, parseInt(b.rack_depth, 10) || 0));
  if (!ru) return res.status(400).json({ error: 'Bitte die Höhe in HE angeben.' });
  if (!rd) return res.status(400).json({ error: 'Bitte die Nutztiefe in cm angeben.' });
  const used = db.prepare('SELECT MAX(pos + u - 1) AS m FROM case_slots WHERE case_id = ?').get(c.id).m || 0;
  if (ru < used) return res.status(400).json({ error: `Belegt sind bereits ${used} HE – erst Geräte entfernen.` });
  db.prepare('UPDATE cases SET rack_u = ?, rack_depth = ?, rack_wheels = ? WHERE id = ?').run(ru, rd, b.rack_wheels ? 1 : 0, c.id);
  res.json({ success: true });
});
app.put('/api/cases/:id/slots', (req, res) => {
  const db = getDb(), c = db.prepare('SELECT id, rack_u, rack_depth FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  if (!c.rack_u) return res.status(400).json({ error: 'Dieses Case hat keine Höheneinheiten (HE).' });
  const list = Array.isArray((req.body || {}).slots) ? req.body.slots.slice(0, 200) : [], out = [];
  const items = new Set(db.prepare('SELECT id FROM items WHERE case_id = ? AND deleted_at IS NULL').all(c.id).map(r => r.id));
  for (const s of list) {
    const side = ['front', 'rear', 'both'].includes(s.side) ? s.side : 'both', u = Math.round(Math.min(c.rack_u, Math.max(0.5, +s.u || 1)) * 2) / 2, pos = Math.round(Math.max(1, +s.pos || 1) * 2) / 2;
    if (pos + u - 1 > c.rack_u + 1e-6) return res.status(400).json({ error: `„${s.label || 'Eintrag'}“ passt nicht mehr ins Rack (${c.rack_u} HE).` });
    out.push({ id: String(s.id || uuidv4()).slice(0, 60), side, pos, u, type: SLOT_TYPES.includes(s.type) ? s.type : 'device', item_id: s.item_id && items.has(s.item_id) ? s.item_id : null, label: String(s.label || '').trim().slice(0, 80), color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : null, note: String(s.note || '').trim().slice(0, 200), cfg: s.type === 'panel' ? panelCfg(s.cfg) : s.type === 'drawer' ? drawerCfg(s.cfg) : s.type === 'device' && s.cfg && +s.cfg.depth >= 20 && +s.cfg.depth <= 1000 ? JSON.stringify({ depth: Math.round(+s.cfg.depth) }) : null });
  }
  const DEP = (c.rack_depth || 45) * 10, dOf = (s) => { try { const o = typeof s.cfg === 'string' ? JSON.parse(s.cfg) : s.cfg; return s.type === 'device' && o && +o.depth > 0 ? +o.depth : 0; } catch (e) { return 0; } };
  const room = (a, b) => a.side === 'both' && a.type === 'device' && b.side === 'rear' && dOf(a) > 0 && (b.type === 'device' ? dOf(b) : b.type === 'power' ? 45 : b.type === 'drawer' ? 0 : 60) > 0 && dOf(a) + (b.type === 'device' ? dOf(b) : b.type === 'power' ? 45 : 60) <= DEP;
  const hit = (a, b) => a.pos < b.pos + b.u - 1e-6 && b.pos < a.pos + a.u - 1e-6 && (a.side === 'both' || b.side === 'both' || a.side === b.side) && !room(a, b) && !room(b, a);
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) if (hit(out[i], out[j])) return res.status(400).json({ error: `„${out[i].label || 'Eintrag'}“ und „${out[j].label || 'Eintrag'}“ überlappen sich.` });
  db.transaction(() => {
    db.prepare('DELETE FROM case_slots WHERE case_id = ?').run(c.id);
    const ins = db.prepare('INSERT INTO case_slots (id, case_id, side, pos, u, type, item_id, label, color, note, sort, cfg) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    out.forEach((s, i) => ins.run(s.id, c.id, s.side, s.pos, s.u, s.type, s.item_id, s.label, s.color, s.note, i, s.cfg));
  })();
  res.json({ success: true });
});
// Tour-Label: gespeicherte Einstellungen pro Case (Größe, Texte, Inhalt, Farben)
app.get('/api/cases/:id/label', (req, res) => {
  const r = getDb().prepare('SELECT cfg FROM case_labels WHERE case_id = ?').get(req.params.id);
  let cfg = {}; try { cfg = r ? JSON.parse(r.cfg) : {}; } catch (e) {}
  res.json({ cfg });
});
app.put('/api/cases/:id/label', (req, res) => {
  const db = getDb(); if (!db.prepare('SELECT 1 FROM cases WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'Case nicht gefunden' });
  const cfg = JSON.stringify((req.body && req.body.cfg) || {}); if (cfg.length > 20000) return res.status(400).json({ error: 'Zu groß' });
  db.prepare('INSERT INTO case_labels (case_id, cfg, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(case_id) DO UPDATE SET cfg = excluded.cfg, updated_at = CURRENT_TIMESTAMP').run(req.params.id, cfg);
  res.json({ success: true });
});
app.get('/api/cases/:id/checklist', (req, res) => {
  const db = getDb();
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case nicht gefunden' });
  const items = db.prepare('SELECT id, name, serial_number FROM items WHERE case_id = ? AND checked_out_by = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE').all(c.id, c.checked_out_by || '')
    .map(i => ({ ...i, parts: partsOfItem(db, i.id) }));
  const parts = partsOfCase(db, c.id);
  res.json({ count: items.length + parts.length + items.reduce((n, i) => n + i.parts.length, 0), items, parts });
});

// ─── ITEMS ────────────────────────────────────────────────────────────────────

app.get('/api/items', (req, res) => {
  const db = getDb();
  const { search, category, status, location, fixed, condition, product_id, bulk } = req.query;

  let query = `
    SELECT i.*,
      ${CAT_LABEL_SQL} as category_name, cat.icon as category_icon, cat.color as category_color,
      c.name as case_name, c.icon as case_icon,
      loc.name as location_name,
      (SELECT group_concat(name, ' | ') FROM parts WHERE item_id = i.id) as parts_text,
      uc.name as installed_contact_name, uc.color as installed_contact_color, uc.avatar as installed_contact_avatar, uc.profile_picture as installed_contact_profile_picture,
      (SELECT name FROM projects WHERE id = i.checked_out_project_id) as checked_out_project_name,
      u.name as checked_out_by_name, u.color as checked_out_by_color, u.avatar as checked_out_by_avatar, u.profile_picture as checked_out_by_profile_picture
    FROM items i
    LEFT JOIN categories cat ON i.category_id = cat.id
    LEFT JOIN cases c ON i.case_id = c.id
    LEFT JOIN locations loc ON i.location_id = loc.id
    LEFT JOIN users u ON i.checked_out_by = u.id
    LEFT JOIN users uc ON i.installed_contact_id = uc.id
    WHERE i.deleted_at IS NULL
  `;
  const params = [];

  if (search) {
    query += ' AND (i.name LIKE ? OR i.description LIKE ? OR i.serial_number LIKE ? OR i.installed_location LIKE ? OR i.manufacturer LIKE ? OR i.model LIKE ? OR i.ean LIKE ? OR EXISTS (SELECT 1 FROM parts p WHERE p.item_id = i.id AND p.name LIKE ?))';
    params.push(...Array(8).fill(`%${search}%`));
  }
  if (category) {
    query += ' AND (i.category_id = ? OR i.category_id IN (SELECT id FROM categories WHERE parent_id = ?))';
    params.push(category, category);
  }
  if (location) {
    query += ' AND i.location_id = ?';
    params.push(location);
  }
  if (condition) {
    query += ' AND i.condition = ?';
    params.push(condition);
  }
  if (fixed === '1') {
    query += ' AND i.is_fixed_installed = 1';
  } else if (fixed === '0') {
    query += ' AND (i.is_fixed_installed = 0 OR i.is_fixed_installed IS NULL)';
  }
  if (product_id) { query += ' AND i.product_id = ?'; params.push(String(product_id)); } // Exemplare eines Produkts (Artikelseite, Produktseite)
  if (bulk === '1') query += ' AND i.bulk = 1';
  if (status === 'available') {
    query += ' AND i.checked_out_by IS NULL AND (i.is_fixed_installed = 0 OR i.is_fixed_installed IS NULL)';
  } else if (status === 'checkedout') {
    query += ' AND i.checked_out_by IS NOT NULL';
  }

  query += ' ORDER BY i.name COLLATE NOCASE';
  res.json(db.prepare(query).all(...params));
});

// Belegungsplan: Projekte, Vormerkungen und aktuelle Ausleihe eines Geräts (auch über seinen Koffer)
// Vorab-Prüfung vor dem Buchen: Überschneidungen mit anderen Projekten, Vormerkungen und aktueller Ausleihe
app.post('/api/check-booking', (req, res) => {
  const b = req.body || {};
  res.json({ conflicts: shortage.check(getDb(), { targets: b.targets, start: b.start, end: b.end, project_id: b.project_id, reservation_id: b.reservation_id }) });
});
// Was an einem Projekt nicht aufgeht: Fehlmengen, Defektes, doppelt Verplantes (seit 3.411.12)
app.get('/api/projects/:id/shortages', (req, res) => res.json({ problems: shortage.project(getDb(), req.params.id) }));

// Zeitleiste: welches Gerät ist wann in welchem Projekt gebucht (je Produkt eine Zeile, Cases eigene Zeilen)
app.get('/api/timeline', (req, res) => {
  const db = getDb();
  const day = d => d.toISOString().slice(0, 10);
  const ok = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  const from = ok(req.query.from) ? req.query.from : day(new Date(Date.now() - 7 * 864e5));
  const to = ok(req.query.to) ? req.query.to : day(new Date(Date.now() + 90 * 864e5));
  const rows = new Map();
  const row = (key, label, kind) => { if (!rows.has(key)) rows.set(key, { key, label, kind, units: new Set(), bars: new Map() }); return rows.get(key); };
  const add = (r, unit, b, q) => {
    const k = [b.type, b.id, b.start, b.end].join('|');
    r.units.add(unit);
    if (q != null) { r.total = q.total; const y = r.bars.get(k); if (y) y.q += q.n; else r.bars.set(k, { ...b, units: new Set([unit]), q: q.n }); return; }
    const x = r.bars.get(k); if (x) x.units.add(unit); else r.bars.set(k, { ...b, units: new Set([unit]) });
  };
  db.prepare(`SELECT p.id pid, p.name pname, p.start_date, p.end_date, pi.item_id, pi.case_id, pi.qty piqty, i.name iname, i.product_id, i.bulk ibulk, i.qty_total iqt, c.name cname
      FROM project_items pi JOIN projects p ON p.id = pi.project_id
      LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id
      WHERE p.status = 'active' AND p.deleted_at IS NULL AND pi.return_status != 'returned'
        AND p.start_date IS NOT NULL AND p.start_date != '' AND (i.id IS NULL OR i.deleted_at IS NULL)`).all().forEach(x => {
    const s = x.start_date.slice(0, 10), e = (x.end_date || x.start_date).slice(0, 10);
    if (e < from || s > to) return;
    if (x.ibulk) { add(row('i:' + x.item_id, x.iname, 'item'), x.item_id, { type: 'project', id: x.pid, label: x.pname, start: s, end: e }, { n: x.piqty || 1, total: x.iqt || 0 }); return; }
    const r = x.item_id ? row(x.product_id ? 'p:' + x.product_id : 'i:' + x.item_id, x.iname, 'item') : x.case_id ? row('c:' + x.case_id, x.cname || 'Case', 'case') : null;
    if (r) add(r, x.item_id || x.case_id, { type: 'project', id: x.pid, label: x.pname, start: s, end: e });
  });
  db.prepare(`SELECT r.id, r.title, r.start_date, r.end_date, r.item_id, r.case_id, r.qty rqty, i.name iname, i.product_id, i.bulk ibulk, i.qty_total iqt, c.name cname
      FROM reservations r LEFT JOIN items i ON i.id = r.item_id LEFT JOIN cases c ON c.id = r.case_id
      WHERE r.start_date != '' AND (r.item_id IS NOT NULL OR r.case_id IS NOT NULL) AND ${require('./holds').COUNTS}`).all().forEach(x => {
    const s = x.start_date.slice(0, 10), e = (x.end_date || x.start_date).slice(0, 10);
    if (e < from || s > to) return;
    if (x.ibulk) { add(row('i:' + x.item_id, x.iname, 'item'), x.item_id, { type: 'reservation', id: x.id, label: x.title || 'Vormerkung', start: s, end: e }, { n: x.rqty || 1, total: x.iqt || 0 }); return; }
    const r = x.item_id ? row(x.product_id ? 'p:' + x.product_id : 'i:' + x.item_id, x.iname, 'item') : row('c:' + x.case_id, x.cname || 'Case', 'case');
    add(r, x.item_id || x.case_id, { type: 'reservation', id: x.id, label: x.title || 'Vormerkung', start: s, end: e });
  });
  const out = [...rows.values()].map(r => {
    const total = r.total != null ? r.total : r.kind === 'item' && r.key.startsWith('p:') ? db.prepare('SELECT COUNT(*) n FROM items WHERE product_id = ? AND deleted_at IS NULL').get(r.key.slice(2)).n : 1;
    const bars = [...r.bars.values()].map(b => ({ type: b.type, id: b.id, label: b.label, start: b.start, end: b.end, qty: b.q != null ? b.q : b.units.size })).sort((a, b) => a.start.localeCompare(b.start));
    const conflict = bars.some(a => bars.some(b => b !== a && b.start <= a.end && b.end >= a.start && a.qty + b.qty > total));
    return { key: r.key, label: r.label, kind: r.kind, total, bars, conflict };
  }).sort((a, b) => a.label.localeCompare(b.label, 'de'));
  res.json({ from, to, today: day(new Date()), rows: out });
});

app.get('/api/items/:id/occupancy', (req, res) => {
  const db = getDb();
  const it = db.prepare('SELECT id, case_id, checked_out_by, checked_out_at, checked_out_project_id FROM items WHERE id = ?').get(req.params.id);
  if (!it) return res.status(404).json({ error: 'Nicht gefunden' });
  const day = d => d.toISOString().slice(0, 10);
  const today = day(new Date());
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : day(new Date(Date.now() - 7 * 864e5));
  const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : day(new Date(Date.now() + 84 * 864e5));
  const bars = [];
  db.prepare(`SELECT p.id, p.name, p.start_date, p.end_date, pi.case_id, pi.item_id, c.name as case_name
      FROM project_items pi JOIN projects p ON p.id = pi.project_id LEFT JOIN cases c ON c.id = pi.case_id
      WHERE (pi.item_id = ? OR (pi.item_id IS NULL AND pi.case_id = ? AND ? IS NOT NULL))
        AND p.status = 'active' AND p.deleted_at IS NULL AND pi.return_status != 'returned'
        AND p.start_date IS NOT NULL AND p.start_date != ''`).all(it.id, it.case_id, it.case_id).forEach(p => {
    const s = p.start_date.slice(0, 10), e = (p.end_date || p.start_date).slice(0, 10);
    if (e >= from && s <= to) bars.push({ type: 'project', id: p.id, label: p.name, start: s, end: e, via: p.item_id ? null : p.case_name });
  });
  db.prepare(`SELECT r.id, r.title, r.start_date, r.end_date, u.name as user_name
      FROM reservations r LEFT JOIN users u ON u.id = r.user_id
      WHERE (r.item_id = ? OR (r.case_id = ? AND ? IS NOT NULL)) AND r.start_date != '' AND ${require('./holds').COUNTS}`).all(it.id, it.case_id, it.case_id).forEach(r => {
    const s = r.start_date.slice(0, 10), e = (r.end_date || r.start_date).slice(0, 10);
    if (e >= from && s <= to) bars.push({ type: 'reservation', id: r.id, label: r.title || 'Vormerkung', who: r.user_name, start: s, end: e });
  });
  if (it.checked_out_by && it.checked_out_at) {
    const s = it.checked_out_at.slice(0, 10);
    const pr = it.checked_out_project_id ? db.prepare('SELECT id, name FROM projects WHERE id = ?').get(it.checked_out_project_id) : null;
    if (today >= from && s <= to) bars.push({ type: 'out', id: pr ? pr.id : null, label: pr ? pr.name : 'Ausgeliehen', start: s < from ? from : s, end: today });
  }
  const real = bars.filter(b => b.type !== 'out');
  real.forEach(a => { a.conflict = real.some(b => b !== a && b.start <= a.end && b.end >= a.start); });
  bars.sort((a, b) => a.start.localeCompare(b.start));
  res.json({ from, to, today, bars });
});

// Dubletten-Erkennung beim Anlegen: gleiche EAN, gleiches Hersteller+Modell, gleicher oder sehr ähnlicher Name
const dupNorm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');
function dupBigrams(s) { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; }
function dupDice(a, b) {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const A = dupBigrams(a), B = dupBigrams(b); let hit = 0;
  A.forEach((n, g) => { hit += Math.min(n, B.get(g) || 0); });
  return (2 * hit) / (a.length - 1 + b.length - 1);
}
function similarList(db, q) {
  const name = dupNorm(q.name), mf = dupNorm(q.manufacturer), md = dupNorm(q.model), ean = String(q.ean || '').replace(/\s+/g, '');
  if (name.length < 3 && !ean && !md) return [];
  const groups = new Map();
  db.prepare('SELECT id, name, manufacturer, model, ean, product_id FROM items WHERE deleted_at IS NULL').all().forEach(r => {
    let score = 0, why = '';
    const rn = dupNorm(r.name);
    if (ean && r.ean && String(r.ean).replace(/\s+/g, '') === ean) { score = 1; why = 'Gleiche EAN'; }
    else if (md && r.model && dupNorm(r.model) === md && (!mf || !r.manufacturer || dupNorm(r.manufacturer) === mf)) { score = 0.95; why = 'Gleiches Modell'; }
    else if (name.length >= 3) {
      const base = dupNorm(baseName(r.name)), mine = dupNorm(baseName(q.name));
      if (rn === name || base === mine) { score = 0.92; why = 'Gleicher Name'; }
      else if (name.length >= 5 && rn.length >= 5 && (rn.includes(name) || name.includes(rn))) { score = 0.8; why = 'Ähnlicher Name'; }
      else { const d = dupDice(rn, name); if (d >= 0.78) { score = d; why = 'Ähnlicher Name'; } }
    }
    if (!score) return;
    const key = r.product_id || r.id, g = groups.get(key);
    if (g) { g.count++; if (score > g.score) { g.score = score; g.why = why; } }
    else groups.set(key, { product_id: r.product_id || null, id: r.id, name: r.name, manufacturer: r.manufacturer, model: r.model, count: 1, score, why });
  });
  return [...groups.values()].sort((a, b) => b.score - a.score).slice(0, 5);
}
app.get('/api/items/similar', (req, res) => res.json(similarList(getDb(), req.query)));

app.get('/api/items/:id', (req, res) => {
  const db = getDb();
  const item = db.prepare(`
    SELECT i.*,
      ${CAT_LABEL_SQL} as category_name, cat.icon as category_icon, cat.color as category_color,
      c.name as case_name, c.icon as case_icon, c.id as case_id_ref,
      loc.name as location_name,
      lo.name as location_owner_name, lo.avatar as location_owner_avatar,
      uc.name as installed_contact_name, uc.color as installed_contact_color, uc.avatar as installed_contact_avatar, uc.profile_picture as installed_contact_profile_picture,
      (SELECT name FROM projects WHERE id = i.checked_out_project_id) as checked_out_project_name,
      u.name as checked_out_by_name, u.color as checked_out_by_color, u.avatar as checked_out_by_avatar, u.profile_picture as checked_out_by_profile_picture
    FROM items i
    LEFT JOIN categories cat ON i.category_id = cat.id
    LEFT JOIN cases c ON i.case_id = c.id
    LEFT JOIN locations loc ON i.location_id = loc.id
    LEFT JOIN users lo ON loc.owner_user_id = lo.id
    LEFT JOIN users u ON i.checked_out_by = u.id
    LEFT JOIN users uc ON i.installed_contact_id = uc.id
    WHERE i.id = ? AND i.deleted_at IS NULL
  `).get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Nicht gefunden oder im Papierkorb' });

  try { item.specs = item.specs_json ? JSON.parse(item.specs_json) : null; } catch (e) { item.specs = null; }
  item.images = itemImageList(item);
  item.spec_suggestion = getSuggestion(db, item.id);
  item.parts = partsOfItem(db, item.id);
  item.docs = itemDocs(db, item);
  item.changes = itemChanges(db, item);
  { const mem = groupMemberIds(db, item); item.docs_group_size = db.prepare(`SELECT COUNT(*) n FROM items WHERE deleted_at IS NULL AND id IN (${inPh(mem)})`).get(...mem).n; }
  item.info_updated = [item.info_updated_at, item.created_at, ...item.docs.map(x => x.created_at), ...db.prepare('SELECT created_at FROM parts WHERE item_id = ?').all(item.id).map(x => x.created_at)].filter(Boolean).sort().pop();
  item.similar_without_specs = similarItems(db, item).length;

  item.history = db.prepare(`
    SELECT ch.*, u.name as user_name, u.color as user_color, u.avatar as user_avatar, u.profile_picture as user_profile_picture
    FROM checkouts ch
    LEFT JOIN users u ON ch.user_id = u.id
    WHERE ch.item_id = ?
    ORDER BY ch.created_at DESC
    LIMIT 20
  `).all(req.params.id);

  res.json(item);
});

// Fest verbaut (seit 3.11): Ansprechpartner (Nutzer) ist Pflicht; ein Lagerort ist optional, muss aber – wenn gewählt – in der Liste existieren
function fixedProblem(db, locationId, contactId) {
  if (locationId && !db.prepare('SELECT 1 FROM locations WHERE id = ?').get(locationId)) return 'Fest verbaut / Privatgerät: Der gewählte Lagerort existiert nicht.';
  if (!contactId || !userExists(db, contactId)) return 'Fest verbaut / Privatgerät: Bitte einen Ansprechpartner wählen – jemand muss für den Artikel zuständig sein.';
  return null;
}

app.post('/api/items', (req, res) => {
  const db = getDb();
  const { category_id, case_id, location_id, description, serial_number, condition, is_fixed_installed, installed_location, installed_contact_id, manufacturer, model, ean, lookup_specs, parts, product_id, unit_label, is_external, external_owner } = req.body || {};
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  if (is_fixed_installed) { const pr = fixedProblem(db, location_id, installed_contact_id); if (pr) return res.status(400).json({ error: pr }); }
  // Doppelte oder ähnliche Artikel: erst nach ausdrücklicher Bestätigung (allow_duplicate) anlegen; als Exemplar eines vorhandenen Artikels (product_id) ist erlaubt
  if (!(req.body || {}).allow_duplicate && !(req.body || {}).product_id) {
    const dups = similarList(db, { name, manufacturer, model, ean });
    if (dups.length) return res.status(409).json({ error: `„${dups[0].name}“ gibt es schon.`, duplicates: dups });
  }
  const id = uuidv4();
  const qr_code = generateQrCode(id, 'item');
  db.prepare(`
    INSERT INTO items (id, name, category_id, case_id, location_id, description, serial_number, condition, qr_code, is_fixed_installed, installed_location, installed_contact_id, manufacturer, model, ean)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, name, category_id || null, case_id || null, location_id || null,
    description || '', serial_number || '', condition || 'gut', qr_code,
    is_fixed_installed ? 1 : 0, installed_location || '', is_fixed_installed ? installed_contact_id : null,
    String(manufacturer || '').trim() || null, String(model || '').trim() || null, String(ean || '').replace(/\s+/g, '') || null
  );
  if ((req.body || {}).rentable === 0 || (req.body || {}).rentable === false) db.prepare('UPDATE items SET rentable = 0 WHERE id = ?').run(id);
  if (is_external) db.prepare('UPDATE items SET is_external = 1, external_owner = ?, rentable = 0 WHERE id = ?').run(String(external_owner || '').trim().slice(0, 120) || null, id); // Fremdbestand wird nie vermietet
  db_module.applyCaseLocation(case_id || null);
  // Produktzuordnung (seit 3.32): mit product_id wird das Exemplar einem vorhandenen Produkt zugeordnet und übernimmt dessen Stammdaten
  let joined = false;
  const sib = product_id ? db.prepare('SELECT id, product_id FROM items WHERE product_id = ? AND deleted_at IS NULL LIMIT 1').get(String(product_id)) : null;
  if (sib) {
    db.prepare('UPDATE items SET product_id = ? WHERE id = ?').run(sib.product_id, id);
    const cols = db_module.sharedCols();
    const src = db.prepare('SELECT * FROM items WHERE id = ?').get(sib.id);
    db.prepare(`UPDATE items SET ${cols.map(c => c + ' = ?').join(', ')} WHERE id = ?`).run(...cols.map(c => src[c]), id);
    joined = true;
  } else {
    db.prepare('UPDATE items SET product_id = ? WHERE id = ?').run(String(product_id || uuidv4()), id);
  }
  if ((req.body || {}).bulk) {   // Mengenartikel (seit 3.378): ein Datensatz, ein QR-Code, Bestand statt Exemplare
    const stockIn = (Array.isArray((req.body || {}).stock) ? req.body.stock : []).map(x => ({ loc: x.location_id ? String(x.location_id) : '', q: Math.max(0, parseInt(x.qty, 10) || 0) })).filter(x => x.q > 0);
    const n = stockIn.length ? Math.min(99999, stockIn.reduce((s, x) => s + x.q, 0)) : Math.max(1, Math.min(99999, parseInt((req.body || {}).qty, 10) || 1));
    db.prepare("UPDATE items SET bulk = 1, qty_total = ?, qty_out = 0, qty_defect = 0, case_id = NULL, serial_number = '', condition = 'gut', is_fixed_installed = 0 WHERE id = ?").run(n, id);
    db.prepare('INSERT INTO item_moves (id, item_id, action, qty, user_id, note, location_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(uuidv4(), id, 'in', n, (req.user && (req.user.userId || req.user.id)) || null, 'Erstbestand', (req.body && req.body.location_id) || null);
    if (stockIn.length) {   // Bestand gleich auf mehrere Lager verteilt
      db.prepare('DELETE FROM item_moves WHERE item_id = ? AND note = ?').run(id, 'Erstbestand');
      stockIn.forEach(x => {
        db.prepare('INSERT INTO item_stock (item_id, location_id, qty, out, defect) VALUES (?, ?, ?, 0, 0) ON CONFLICT(item_id, location_id) DO UPDATE SET qty = qty + excluded.qty').run(id, x.loc, x.q);
        db.prepare('INSERT INTO item_moves (id, item_id, action, qty, user_id, note, location_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(uuidv4(), id, 'in', x.q, (req.user && (req.user.userId || req.user.id)) || null, 'Erstbestand', x.loc || null);
      });
    }
    if (case_id) db.prepare('INSERT OR REPLACE INTO case_bulk (case_id, item_id, qty) VALUES (?, ?, ?)').run(case_id, id, n);
  }
  if (unit_label) db.prepare('UPDATE items SET unit_label = ? WHERE id = ?').run(String(unit_label).trim().slice(0, 40) || null, id);
  // Zubehör ohne QR-Code gleich mit anlegen
  (Array.isArray(parts) ? parts : []).slice(0, 30).forEach(p => {
    const pn = String((p && p.name) || '').trim().slice(0, 120);
    if (pn) db.prepare('INSERT INTO parts (id, item_id, name, qty) VALUES (?, ?, ?, ?)').run(uuidv4(), id, pn, Math.max(1, Math.min(999, parseInt(p.qty, 10) || 1)));
  });
  // Produktdaten automatisch im Hintergrund suchen (als Vorschlag)
  if (!joined && lookup_specs !== false && specs.getConfig().autoLookup) {
    try { specs.enqueue(id); } catch (e) { logger.warn('[Specs] Konnte Suche nicht starten', e.message); }
  }
  res.json(db.prepare('SELECT * FROM items WHERE id = ?').get(id));
});

app.put('/api/items/:id', (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  const body = req.body || {};
  const name = String(pick(body, existing, 'name') || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  const fixed = pick(body, existing, 'is_fixed_installed', 0) ? 1 : 0;
  if (fixed && !existing.is_fixed_installed && existing.checked_out_by) {
    return res.status(400).json({ error: 'Ein ausgeliehener Artikel kann nicht als fest verbaut markiert werden. Bitte zuerst zurückgeben.' });
  }
  const locationId = pick(body, existing, 'location_id') || null;
  const contactId = fixed ? (pick(body, existing, 'installed_contact_id') || null) : null;
  // Pflichtangaben nur beim neuen Verbauen – bereits verbaute Artikel ohne Ansprechpartner bleiben bearbeitbar
  if (fixed && !existing.is_fixed_installed) { const pr = fixedProblem(db, locationId, contactId); if (pr) return res.status(400).json({ error: pr }); }

  db.prepare(`
    UPDATE items
    SET name = ?, category_id = ?, case_id = ?, location_id = ?, description = ?, serial_number = ?, condition = ?, is_fixed_installed = ?, installed_location = ?, installed_contact_id = ?,
        manufacturer = ?, model = ?, ean = ?
    WHERE id = ?
  `).run(
    name,
    pick(body, existing, 'category_id') || null,
    pick(body, existing, 'case_id') || null,
    pick(body, existing, 'location_id') || null,
    pick(body, existing, 'description', '') || '',
    pick(body, existing, 'serial_number', '') || '',
    pick(body, existing, 'condition') || 'gut',
    fixed,
    fixed ? (pick(body, existing, 'installed_location', '') || '') : '',
    contactId,
    String(pick(body, existing, 'manufacturer') || '').trim() || null,
    String(pick(body, existing, 'model') || '').trim() || null,
    String(pick(body, existing, 'ean') || '').replace(/\s+/g, '') || null,
    req.params.id
  );
  db_module.applyCaseLocation(pick(body, existing, 'case_id') || null); // Artikel im Case: Lagerort des Cases
  if (Object.prototype.hasOwnProperty.call(body, 'unit_label')) db.prepare('UPDATE items SET unit_label = ? WHERE id = ?').run(String(body.unit_label || '').trim().slice(0, 40) || null, req.params.id);
  if (Object.prototype.hasOwnProperty.call(body, 'rentable')) db.prepare('UPDATE items SET rentable = ? WHERE id = ?').run(body.rentable ? 1 : 0, req.params.id);
  if (Object.prototype.hasOwnProperty.call(body, 'is_external') || Object.prototype.hasOwnProperty.call(body, 'external_owner')) {
    const ext = pick(body, existing, 'is_external', 0) ? 1 : 0;
    db.prepare('UPDATE items SET is_external = ?, external_owner = ? WHERE id = ?').run(ext, ext ? (String(pick(body, existing, 'external_owner', '') || '').trim().slice(0, 120) || null) : null, req.params.id);
    if (ext) db.prepare('UPDATE items SET rentable = 0 WHERE id = ?').run(req.params.id); // Fremdbestand wird nie vermietet
    else if (existing.is_external) db.prepare('UPDATE items SET rentable = 1 WHERE id = ?').run(req.params.id);
  }
  const synced = db_module.syncProduct(req.params.id);
  repairs.sync(db, req.params.id, { user_id: req.user && (req.user.userId || req.user.id) });
  const nx = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  const FL = { name: 'Name', category_id: 'Kategorie', description: 'Beschreibung', serial_number: 'Seriennummer', manufacturer: 'Hersteller', model: 'Modell', ean: 'EAN' };
  const chg = Object.keys(FL).filter(k => (existing[k] || null) !== (nx[k] || null)).map(k => FL[k]);
  const other = [];
  if (existing.condition !== nx.condition) other.push(`Zustand: ${existing.condition || '–'} → ${nx.condition || '–'}`);
  if ((existing.location_id || null) !== (nx.location_id || null)) other.push('Lagerort');
  if ((existing.case_id || null) !== (nx.case_id || null)) other.push('Case-Zuordnung');
  if (!!existing.is_fixed_installed !== !!nx.is_fixed_installed) other.push('Fest verbaut');
  const all = [...chg, ...other];
  if (chg.length) touchInfo(db, req.params.id, req, 'Daten geändert: ' + all.join(', '));
  else if (all.length) logChange(db, req, { item_id: req.params.id, text: 'Daten geändert: ' + all.join(', ') });
  res.json(nx);
});

// Weiteres Exemplar eines vorhandenen Artikels (seit 3.11): kopiert Produktdaten, Bilder, Preise und Zubehör, erzeugt neuen QR-Code
app.post('/api/items/:id/duplicate', (req, res) => {
  const db = getDb();
  const src = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!src) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  const b = req.body || {};
  const count = Math.max(1, Math.min(20, parseInt(b.count, 10) || 1));
  const serial = count === 1 ? String(b.serial_number || '').trim() : '';
  // Namen weiterzählen: „B-Hype“ → „B-Hype 5“ (höchste vorhandene Nummer der Serie + 1)
  // Seit 3.32: Exemplare heißen gleich und gehören zum selben Produkt (product_id)
  if (!src.product_id) { src.product_id = uuidv4(); db.prepare('UPDATE items SET product_id = ? WHERE id = ?').run(src.product_id, src.id); }
  const label = String(b.unit_label || '').trim().slice(0, 40);
  const skip = new Set(['id', 'unit_label', 'qr_code', 'serial_number', 'case_id', 'checked_out_by', 'checked_out_at', 'is_fixed_installed', 'installed_location', 'installed_contact_id', 'deleted_at', 'delete_reason', 'created_at']);
  const cols = db.prepare('PRAGMA table_info(items)').all().map(c => c.name).filter(n => !skip.has(n));
  const created = [];
  db.transaction(() => {
    // Automatische Nummern (seit 3.45): „Nr. 1“, „Nr. 2“ … – das erste Exemplar wird beim ersten Duplizieren zu „Nr. 1“
    let num = unitNumberMax(db, src.product_id);
    if (!num && !src.unit_label && db.prepare("SELECT COUNT(*) n FROM items WHERE product_id = ? AND deleted_at IS NULL AND COALESCE(unit_label, '') = ''").get(src.product_id).n === 1) {
      db.prepare("UPDATE items SET unit_label = 'Nr. 1' WHERE id = ?").run(src.id); num = 1;
    }
    for (let k = 1; k <= count; k++) {
      const id = uuidv4();
      const name = src.name;
      const ul = count === 1 && label ? label : (num ? `Nr. ${++num}` : null);
      db.prepare(`INSERT INTO items (id, unit_label, qr_code, serial_number, ${cols.join(', ')}) VALUES (?, ?, ?, ?, ${cols.map(() => '?').join(', ')})`)
        .run(id, ul, generateQrCode(id, 'item'), serial, ...cols.map(c => src[c]));
      if (b.copy_parts !== false) {
        db.prepare('SELECT name, qty FROM parts WHERE item_id = ?').all(src.id)
          .forEach(p => db.prepare('INSERT INTO parts (id, item_id, name, qty) VALUES (?, ?, ?, ?)').run(uuidv4(), id, p.name, p.qty));
      }
      created.push({ id, name, qr_code: db.prepare('SELECT qr_code FROM items WHERE id = ?').get(id).qr_code });
    }
  })();
  logger.info(`${count} weitere(s) Exemplar(e) von "${src.name}" angelegt durch ${req.user.name}`);
  res.json({ success: true, items: created });
});

// Höchste „Nr. n“ eines Produkts (0 = noch keine Nummern)
function unitNumberMax(db, productId) {
  return db.prepare('SELECT unit_label FROM items WHERE product_id = ? AND deleted_at IS NULL').all(productId)
    .reduce((m, r) => { const x = /^nr\.?\s*(\d+)$/i.exec(String(r.unit_label || '').trim()); return x ? Math.max(m, parseInt(x[1], 10)) : m; }, 0);
}
// Durchnummerieren: Exemplare ohne Kennzeichnung bekommen fortlaufende Nummern (älteste zuerst)
app.post('/api/products/:pid/number', (req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT id FROM items WHERE product_id = ? AND deleted_at IS NULL AND COALESCE(unit_label, '') = '' ORDER BY created_at, rowid").all(req.params.pid);
  let num = unitNumberMax(db, req.params.pid);
  db.transaction(() => rows.forEach(r => db.prepare('UPDATE items SET unit_label = ? WHERE id = ?').run(`Nr. ${++num}`, r.id)))();
  res.json({ success: true, numbered: rows.length });
});

// ─── PRODUKTDATEN (SPECS & BILDER) ────────────────────────────────────────────

// Gleichnamige Artikel (Serie wie "Funkstrecke 1…4") ohne eigene Produktdaten
function similarItems(db, item) {
  const base = baseName(item.name);
  if (!base) return [];
  return db.prepare(`
    SELECT id, name FROM items
    WHERE deleted_at IS NULL AND id != ? AND specs_json IS NULL AND (name = ? OR name LIKE ?)
  `).all(item.id, base, base + ' %').filter(r => baseName(r.name) === base);
}

function getSuggestion(db, itemId) {
  const row = db.prepare('SELECT * FROM spec_suggestions WHERE item_id = ?').get(itemId);
  if (!row) return null;
  let data = null, images = [];
  try { data = row.data_json ? JSON.parse(row.data_json) : null; } catch (e) {}
  try { images = row.images_json ? JSON.parse(row.images_json) : []; } catch (e) {}
  return { status: row.status, source: row.source, data, images, error: row.error, cost_cents: row.cost_cents, updated_at: row.updated_at };
}

app.get('/api/items/:id/specs', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT id, specs_json, image_path, manufacturer, model, ean, specs_source FROM items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  let accepted = null;
  try { accepted = item.specs_json ? JSON.parse(item.specs_json) : null; } catch (e) {}
  res.json({ accepted, image_path: item.image_path, suggestion: getSuggestion(db, item.id) });
});

app.post('/api/items/:id/specs/lookup', (req, res) => {
  // Referenz-Link (Produktseite oder PDF) für alte Geräte: mitgeschickt = setzen/leeren, sonst gespeicherten behalten
  if (req.body && req.body.ref_url !== undefined) {
    const raw = String(req.body.ref_url || '').trim();
    const urls = specs.parseRefUrls(raw);
    if (raw && !urls.length) return res.status(400).json({ error: 'Das ist kein gültiger Link (er muss mit http:// oder https:// beginnen).' });
    getDb().prepare('UPDATE items SET spec_ref_url = ? WHERE id = ?').run(urls.length ? urls.join('\n') : null, req.params.id);
  }
  const ok = specs.enqueue(req.params.id, { force: true });
  if (!ok) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  res.json({ success: true, status: 'queued' });
});

app.post('/api/items/:id/specs/accept', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  const sug = getSuggestion(db, item.id);
  if (!sug || sug.status !== 'pending' || !sug.data) return res.status(400).json({ error: 'Kein offener Vorschlag vorhanden.' });

  const body = req.body || {};
  const d = sug.data;
  // Mehrere Bilder per Haken wählbar (body.images, Reihenfolge = Reihenfolge der Haken; erstes = Hauptbild)
  const wanted = Array.isArray(body.images) ? body.images : (body.image === null ? [] : (body.image ? [body.image] : [sug.images[0] && sug.images[0].path]));
  const chosen = [...new Set(wanted)].map(p => sug.images.find(i => i.path === p)).filter(Boolean);
  const oldImages = itemImageList(item);

  const specsDoc = {
    product_name: d.product_name || null,
    short_description: d.short_description || null,
    specs: d.specs || [],
    product_url: d.product_url || null,
    sources: d.sources || [],
    fetched_at: new Date().toISOString()
  };

  db.transaction(() => {
    touchInfo(db, item.id, req, 'Produktdaten übernommen');
    db.prepare(`
      UPDATE items SET
        specs_json = ?, specs_source = ?,
        manufacturer = COALESCE(NULLIF(manufacturer, ''), ?),
        model = COALESCE(NULLIF(model, ''), ?),
        ean = COALESCE(NULLIF(ean, ''), ?),
        description = CASE WHEN ? = 1 AND (description IS NULL OR description = '') THEN ? ELSE description END,
        image_path = image_path
      WHERE id = ?
    `).run(
      JSON.stringify(specsDoc), sug.source || null,
      d.manufacturer || null, d.model || null, d.ean || null,
      body.use_description === false ? 0 : 1, d.short_description || '',
      item.id
    );
    if (chosen.length) saveImageList(db, item.id, chosen.map(c => c.path));
    db.prepare("UPDATE spec_suggestions SET status = 'accepted', images_json = ?, updated_at = CURRENT_TIMESTAMP WHERE item_id = ?")
      .run(JSON.stringify(chosen), item.id);
  })();

  db_module.syncProduct(item.id);
  // Nicht gewählte Bilder und ersetzte alte Bilder aufräumen
  specs.removeImages(sug.images.filter(i => !chosen.some(c => c.path === i.path)));
  if (chosen.length) specs.removeImages(oldImages.filter(p => !chosen.some(c => c.path === p)));

  let copied = 0;
  if (body.apply_to_similar) {
    const updated = db.prepare('SELECT * FROM items WHERE id = ?').get(item.id);
    const siblings = similarItems(db, updated);
    const upd = db.prepare(`
      UPDATE items SET specs_json = ?, specs_source = ?, image_path = COALESCE(image_path, ?), images_json = COALESCE(images_json, ?),
        manufacturer = COALESCE(NULLIF(manufacturer, ''), ?), model = COALESCE(NULLIF(model, ''), ?),
        ean = COALESCE(NULLIF(ean, ''), ?),
        description = CASE WHEN description IS NULL OR description = '' THEN ? ELSE description END
      WHERE id = ?`);
    db.transaction(() => {
      siblings.forEach(sib => {
        upd.run(updated.specs_json, updated.specs_source, updated.image_path, updated.images_json, updated.manufacturer, updated.model, updated.ean, updated.description || '', sib.id);
        // Offene Suchen der Geschwister sind damit erledigt
        db.prepare("UPDATE spec_suggestions SET status = 'accepted', images_json = '[]' WHERE item_id = ? AND status IN ('queued','notfound','failed','rejected')").run(sib.id);
        copied++;
      });
    })();
  }

  logger.info(`[Specs] Vorschlag für "${item.name}" übernommen von ${req.user.name}${copied ? ` (+${copied} gleichnamige)` : ''}`);
  res.json({ success: true, copied });
});

app.post('/api/items/:id/specs/reject', (req, res) => {
  const db = getDb();
  const sug = getSuggestion(db, req.params.id);
  if (!sug) return res.status(404).json({ error: 'Kein Vorschlag vorhanden' });
  specs.removeImages(sug.images);
  db.prepare("UPDATE spec_suggestions SET status = 'rejected', images_json = '[]', updated_at = CURRENT_TIMESTAMP WHERE item_id = ?").run(req.params.id);
  res.json({ success: true });
});

// Manuell bearbeiten (seit 3.5): Name, Beschreibung und Specs von Hand eintragen/ändern
app.put('/api/items/:id/specs', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  const b = req.body || {};
  const list = (Array.isArray(b.specs) ? b.specs : [])
    .map(s => ({ label: String((s && s.label) || '').trim().slice(0, 80), value: String((s && s.value) || '').trim().slice(0, 300) }))
    .filter(s => s.label && s.value).slice(0, 40);
  let old = {};
  try { old = item.specs_json ? JSON.parse(item.specs_json) : {}; } catch (e) {}
  const doc = {
    ...old,
    product_name: String(b.product_name || '').trim().slice(0, 200) || null,
    short_description: String(b.short_description || '').trim().slice(0, 1000) || null,
    specs: list,
    edited_at: new Date().toISOString()
  };
  db.prepare('UPDATE items SET specs_json = ?, specs_source = COALESCE(specs_source, ?) WHERE id = ?').run(JSON.stringify(doc), 'manuell', item.id);
  db_module.syncProduct(item.id);
  touchInfo(db, item.id, req, 'Produktdaten bearbeitet');
  logger.info(`[Specs] Produktdaten von "${item.name}" manuell bearbeitet von ${req.user.name}`);
  res.json({ success: true });
});

// ─── Dokumente & Links (Artikel: gelten für alle Exemplare eines Produkts; Cases: je Case) ───
const DOC_DIR = path.join(__dirname, 'public', 'uploads', 'item-docs');
try { fs.mkdirSync(DOC_DIR, { recursive: true }); } catch (e) {}
const DOC_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.txt', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.zip']);
const docUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024, files: 10 } });
const removeDocFile = p => { if (p && p.startsWith('/uploads/item-docs/')) { try { fs.unlinkSync(path.join(DOC_DIR, path.basename(p))); } catch (e) {} } };
// gleiche Regel wie itemGroupKey() in der Oberfläche: Hersteller + Modell, sonst Name ohne laufende Nummer
const groupKeyOf = i => { const m = String(i.model || '').trim(); const base = String(i.name || '').trim().replace(/\s+(#|Nr\.?\s*)?\d+$/i, '').trim() || String(i.name || '').trim(); return (m ? `m:${String(i.manufacturer || '').trim()}|${m}` : `n:${base}`).toLowerCase(); };
const groupMemberIds = (db, item) => { if (item.product_id) return db.prepare('SELECT id FROM items WHERE product_id = ?').all(item.product_id).map(x => x.id); const k = groupKeyOf(item); return db.prepare('SELECT id, name, manufacturer, model FROM items').all().filter(x => groupKeyOf(x) === k).map(x => x.id); };
const inPh = a => a.map(() => '?').join(',');
const DOC_SELECT = 'd.id, d.kind, d.title, d.body, d.url, d.file_path, d.file_name, d.file_size, d.created_at, u.name AS created_by_name';
const itemDocs = (db, item) => { const ids = groupMemberIds(db, item); return db.prepare(`SELECT ${DOC_SELECT} FROM item_docs d LEFT JOIN users u ON u.id = d.created_by WHERE d.item_id IN (${inPh(ids)}) ORDER BY d.created_at, d.title COLLATE NOCASE`).all(...ids); };
const caseDocs = (db, id) => db.prepare(`SELECT ${DOC_SELECT} FROM case_docs d LEFT JOIN users u ON u.id = d.created_by WHERE d.case_id = ? ORDER BY d.created_at, d.title COLLATE NOCASE`).all(id);

// Änderungsverlauf: wer hat wann was geändert (Infos, Specs, Dokumente, Zubehör)
function logChange(db, req, { item_id = null, case_id = null, text, shared = 0 }) {
  try { db.prepare('INSERT INTO change_log (id, item_id, case_id, user_id, text, shared) VALUES (?,?,?,?,?,?)').run(uuidv4(), item_id, case_id, req && req.user ? req.user.userId : null, String(text).slice(0, 300), shared ? 1 : 0); } catch (e) {}
}
const CHANGE_SELECT = `SELECT cl.id, cl.text, cl.created_at, cl.user_id, u.name as user_name, u.color as user_color, u.avatar as user_avatar, u.profile_picture as user_profile_picture FROM change_log cl LEFT JOIN users u ON u.id = cl.user_id`;
const itemChanges = (db, item) => { const ids = groupMemberIds(db, item); return db.prepare(`${CHANGE_SELECT} WHERE cl.item_id = ? OR (cl.shared = 1 AND cl.item_id IN (${inPh(ids)})) ORDER BY cl.created_at DESC, cl.rowid DESC LIMIT 40`).all(item.id, ...ids); };
const caseChanges = (db, id) => db.prepare(`${CHANGE_SELECT} WHERE cl.case_id = ? ORDER BY cl.created_at DESC, cl.rowid DESC LIMIT 40`).all(id);

// owner 'item' | 'case' – gleiche Routen für beide
function docRoutes(owner) {
  const base = `/api/${owner}s/:id/docs`;
  const tbl = owner === 'item' ? 'item_docs' : 'case_docs', col = owner + '_id';
  const load = (db, id) => owner === 'item' ? db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(id) : db.prepare('SELECT * FROM cases WHERE id = ?').get(id);
  const findDoc = (db, o, did) => owner === 'item'
    ? db.prepare(`SELECT * FROM item_docs WHERE id = ? AND item_id IN (${inPh(groupMemberIds(db, o))})`).get(did, ...groupMemberIds(db, o))
    : db.prepare('SELECT * FROM case_docs WHERE id = ? AND case_id = ?').get(did, o.id);
  const log = (db, req, o, text) => { logChange(db, req, { [col]: o.id, text, shared: owner === 'item' }); if (owner === 'item') db.prepare('UPDATE items SET info_updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(o.id); };
  const nf = owner === 'item' ? 'Artikel nicht gefunden' : 'Case nicht gefunden';

  app.post(base, (req, res) => {
    const db = getDb(); const o = load(db, req.params.id);
    if (!o) return res.status(404).json({ error: nf });
    if ((req.body || {}).kind === 'note') { // Bemerkung (Freitext)
      const text = String((req.body || {}).body || '').trim().slice(0, 4000);
      if (!text) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
      const title = text.split('\n')[0].slice(0, 80);
      const nid = uuidv4();
      db.prepare(`INSERT INTO ${tbl} (id, ${col}, kind, title, body, created_by) VALUES (?,?,?,?,?,?)`).run(nid, o.id, 'note', title, text, req.user && req.user.userId || null);
      log(db, req, o, `Bemerkung hinzugefügt: ${title}`);
      return res.json({ success: true, id: nid });
    }
    let url = String((req.body || {}).url || '').trim().slice(0, 1000);
    if (url && !/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\/\S+$/i.test(url)) return res.status(400).json({ error: 'Bitte einen gültigen Link (http/https) eingeben.' });
    let title = String((req.body || {}).title || '').trim().slice(0, 150);
    if (!title) { try { title = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { title = url.slice(0, 60); } }
    const id = uuidv4();
    db.prepare(`INSERT INTO ${tbl} (id, ${col}, kind, title, url, created_by) VALUES (?,?,?,?,?,?)`).run(id, o.id, 'link', title, url, req.user && req.user.userId || null);
    log(db, req, o, `Link hinzugefügt: ${title}`);
    res.json({ success: true, id });
  });

  app.post(base + '/files', (req, res, next) => docUpload.array('files', 10)(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Eine Datei ist größer als 40 MB.' : err.message }) : next()), (req, res) => {
    const db = getDb(); const o = load(db, req.params.id);
    if (!o) return res.status(404).json({ error: nf });
    let added = 0; const rejected = [], names = [];
    for (const f of (req.files || [])) {
      const origName = Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 150);
      const ext = path.extname(origName).toLowerCase();
      if (!DOC_EXT.has(ext)) { rejected.push(`${origName} (Dateityp nicht erlaubt)`); continue; }
      if (ext === '.pdf' && f.buffer.slice(0, 4).toString() !== '%PDF') { rejected.push(`${origName} (kein gültiges PDF)`); continue; }
      const stored = `${uuidv4()}${ext === '.jpeg' ? '.jpg' : ext}`;
      try {
        fs.writeFileSync(path.join(DOC_DIR, stored), f.buffer);
        const title = origName.replace(/\.[^.]+$/, '');
        db.prepare(`INSERT INTO ${tbl} (id, ${col}, kind, title, file_path, file_name, file_size, created_by) VALUES (?,?,?,?,?,?,?,?)`)
          .run(uuidv4(), o.id, 'file', title, `/uploads/item-docs/${stored}`, origName, f.buffer.length, req.user && req.user.userId || null);
        added++; names.push(title);
      } catch (e) { rejected.push(`${origName} (${e.message})`); }
    }
    if (added) log(db, req, o, `Dokument hinzugefügt: ${names.join(', ')}`);
    res.json({ success: true, added, rejected });
  });

  app.put(base + '/:did', (req, res) => {
    const db = getDb(); const o = load(db, req.params.id);
    if (!o) return res.status(404).json({ error: nf });
    const d = findDoc(db, o, req.params.did);
    if (!d) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
    if (d.kind === 'note') {
      const text = String((req.body || {}).body || '').trim().slice(0, 4000);
      if (!text) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
      db.prepare(`UPDATE ${tbl} SET body = ?, title = ? WHERE id = ?`).run(text, text.split('\n')[0].slice(0, 80), d.id);
      log(db, req, o, `Bemerkung geändert: ${text.split('\n')[0].slice(0, 80)}`);
      return res.json({ success: true });
    }
    const title = String((req.body || {}).title || '').trim().slice(0, 150);
    if (!title) return res.status(400).json({ error: 'Bitte eine Bezeichnung eingeben.' });
    db.prepare(`UPDATE ${tbl} SET title = ? WHERE id = ?`).run(title, d.id);
    log(db, req, o, `Dokument umbenannt: ${d.title} → ${title}`);
    res.json({ success: true });
  });

  app.delete(base + '/:did', (req, res) => {
    const db = getDb(); const o = load(db, req.params.id);
    if (!o) return res.status(404).json({ error: nf });
    const d = findDoc(db, o, req.params.did);
    if (!d) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
    db.prepare(`DELETE FROM ${tbl} WHERE id = ?`).run(d.id);
    removeDocFile(d.file_path);
    log(db, req, o, `${d.kind === 'link' ? 'Link' : 'Dokument'} entfernt: ${d.title}`);
    res.json({ success: true });
  });
}
docRoutes('item'); docRoutes('case');

// Produktbild hochladen oder entfernen (seit 3.5)
const itemImageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
app.post('/api/items/:id/image', (req, res, next) => itemImageUpload.single('file')(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Bild ist größer als 25 MB.' : err.message }) : next()), async (req, res) => {
  try {
    const db = getDb();
    const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
    if (!req.file) return res.status(400).json({ error: 'Keine Datei empfangen.' });
    const kind = images.sniffExt(req.file.buffer);
    if (!['.jpg', '.png', '.webp'].includes(kind)) return res.status(400).json({ error: 'Nur JPG-, PNG- oder WebP-Bilder sind erlaubt.' });
    const list = itemImageList(item);
    if (list.length >= 8) return res.status(400).json({ error: 'Maximal 8 Bilder pro Artikel.' });
    const out = await images.compress(req.file.buffer, kind); // verkleinern, nie Originalgröße speichern
    const name = `${uuidv4()}${out.ext}`;
    fs.writeFileSync(path.join(specs.IMAGE_DIR, name), out.buf); images.saveOriginal('items', name, req.file.buffer, kind);
    const rel = `/uploads/items/${name}`;
    list.push(rel);
    saveImageList(db, item.id, list);
    db_module.syncProduct(item.id);
    touchInfo(db, item.id, req, 'Bild hinzugefügt');
    logger.info(`[Specs] Bild von "${item.name}" hochgeladen von ${req.user.name} (${Math.round(req.file.buffer.length / 1024)} → ${Math.round(out.buf.length / 1024)} KB)`);
    res.json({ success: true, image_path: list[0], images: list });
  } catch (e) { res.status(500).json({ error: 'Bild konnte nicht gespeichert werden: ' + e.message }); }
});

// Bilder neu ordnen / entfernen: images = Teilmenge der vorhandenen Pfade, erstes = Hauptbild
app.put('/api/items/:id/images', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  const old = itemImageList(item);
  const next = [...new Set(Array.isArray((req.body || {}).images) ? req.body.images : [])].filter(p => old.includes(p));
  saveImageList(db, item.id, next);
  db_module.syncProduct(item.id);
  touchInfo(db, item.id, req, 'Bilder geändert');
  specs.removeImages(old.filter(p => !next.includes(p)));
  res.json({ success: true, image_path: next[0] || null, images: next });
});

app.delete('/api/items/:id/specs', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  const imgs = collectItemImages([item.id]);
  db.prepare('UPDATE items SET specs_json = NULL, specs_source = NULL, image_path = NULL, images_json = NULL WHERE id = ?').run(item.id);
  db_module.syncProduct(item.id);
  touchInfo(db, item.id);
  db.prepare('DELETE FROM spec_suggestions WHERE item_id = ?').run(item.id);
  specs.removeImages(imgs);
  res.json({ success: true });
});

app.get('/api/specs/status', (req, res) => {
  const db = getDb();
  const pending = db.prepare(`
    SELECT i.id, i.name, s.images_json, s.data_json, s.updated_at
    FROM spec_suggestions s JOIN items i ON i.id = s.item_id
    WHERE s.status = 'pending' AND i.deleted_at IS NULL
    ORDER BY s.updated_at DESC LIMIT 50
  `).all().map(r => {
    let img = null, product = null;
    try { img = (JSON.parse(r.images_json || '[]')[0] || {}).path || null; } catch (e) {}
    try { product = JSON.parse(r.data_json || '{}').product_name || null; } catch (e) {}
    return { id: r.id, name: r.name, image: img, product_name: product };
  });
  const cfg = specs.getConfig();
  res.json({ ...specs.queueStatus(), pending, hasApiKey: !!cfg.apiKey, autoLookup: cfg.autoLookup, images: { ...images.dirStats(specs.IMAGE_DIR), compression: images.available(), max_edge: images.MAX_EDGE } });
});

// Verbindungstest für die KI-Anbindung (Button in den Einstellungen)
app.post('/api/specs/test', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const apiKey = typeof b.api_key === 'string' && b.api_key.trim() ? b.api_key.trim() : undefined;
  if (apiKey && !/^sk-ant-[A-Za-z0-9_-]{10,}$/.test(apiKey)) return res.status(400).json({ error: 'Das sieht nicht nach einem Anthropic-API-Schlüssel aus (beginnt mit „sk-ant-“).' });
  const model = ALLOWED_MODELS.includes(b.model) ? b.model : undefined;
  try {
    const result = await specs.testConnection({ apiKey, model, withSearch: !!b.with_search });
    logger.info(`[Specs] Verbindungstest durch ${req.user.name}: ${result.steps.map(s => `${s.label}=${s.ok === true ? 'ok' : s.ok === false ? 'FEHLER' : '–'}`).join(', ')}`);
    res.json(result);
  } catch (e) {
    logger.error('[Specs] Verbindungstest fehlgeschlagen', e);
    res.status(500).json({ error: 'Der Test konnte nicht ausgeführt werden: ' + e.message });
  }
});

// Vorhandene Produktbilder nachträglich verkleinern (Format bleibt, Pfade ändern sich nicht)
let compressing = false;
app.post('/api/specs/compress-images', requireAdmin, async (req, res) => {
  if (!images.available()) return res.status(400).json({ error: 'Die Bildkomprimierung ist auf diesem Server nicht installiert (Paket „sharp“). Bitte npm install ausführen.' });
  if (compressing) return res.status(409).json({ error: 'Die Komprimierung läuft bereits.' });
  compressing = true;
  try {
    const before = images.dirStats(specs.IMAGE_DIR);
    let changed = 0, saved = 0;
    for (const f of fs.readdirSync(specs.IMAGE_DIR)) {
      const s = await images.recompressInPlace(path.join(specs.IMAGE_DIR, f));
      if (s > 0) { changed++; saved += s; }
    }
    logger.info(`[Specs] ${changed} von ${before.files} Bildern verkleinert, ${Math.round(saved / 1024)} KB gespart (${req.user.name})`);
    res.json({ success: true, changed, files: before.files, saved_bytes: saved });
  } catch (e) { res.status(500).json({ error: e.message }); } finally { compressing = false; }
});

app.post('/api/specs/backfill', requireAdmin, (req, res) => {
  const db = getDb();
  const ids = db.prepare(`
    SELECT i.id FROM items i
    LEFT JOIN spec_suggestions s ON s.item_id = i.id
    WHERE i.deleted_at IS NULL AND i.specs_json IS NULL
      AND (s.status IS NULL OR s.status IN ('notfound', 'failed'))
    ORDER BY i.created_at
  `).all().map(r => r.id);
  let count = 0;
  ids.forEach(id => { if (specs.enqueue(id, { force: true })) count++; });
  logger.info(`[Specs] ${count} Artikel zur Suche eingereiht durch ${req.user.name}`);
  res.json({ success: true, count });
});

// Soft Delete (In Papierkorb verschieben)
app.delete('/api/items/:id', (req, res) => {
  const db = getDb();
  const { reason } = req.body || {};
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  if (item.bulk && item.qty_out > 0) return res.status(400).json({ error: `Es sind noch ${item.qty_out} Stück unterwegs. Erst zurückbuchen.` });

  db.prepare(`
    UPDATE items 
    SET deleted_at = CURRENT_TIMESTAMP, 
        delete_reason = ?, 
        checked_out_by = NULL, 
        checked_out_at = NULL 
    WHERE id = ?
  `).run(reason || null, req.params.id);
  logger.info(`[Papierkorb] Artikel "${item.name}" (ID: ${item.id}) in Papierkorb verschoben. Grund: ${reason || 'Kein Grund angegeben'}`);
  res.json({ success: true, message: `Artikel "${item.name}" wurde in den Papierkorb verschoben.` });
});

// ─── TRASH (PAPIERKORB) ───────────────────────────────────────────────────────

app.get('/api/trash', (req, res) => {
  const db = getDb();
  const items = db.prepare(`
    SELECT i.*,
      ${CAT_LABEL_SQL} as category_name, cat.icon as category_icon, cat.color as category_color,
      c.name as case_name,
      CAST(ROUND(30 - (julianday('now') - julianday(i.deleted_at))) AS INTEGER) as days_left
    FROM items i
    LEFT JOIN categories cat ON i.category_id = cat.id
    LEFT JOIN cases c ON i.case_id = c.id
    WHERE i.deleted_at IS NOT NULL
    ORDER BY i.deleted_at DESC
  `).all();

  const projects = db.prepare(`
    SELECT p.*,
      CAST(ROUND(30 - (julianday('now') - julianday(p.deleted_at))) AS INTEGER) as days_left
    FROM projects p
    WHERE p.deleted_at IS NOT NULL
    ORDER BY p.deleted_at DESC
  `).all();

  res.json({ items, projects });
});

app.post('/api/trash/:id/restore', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel im Papierkorb nicht gefunden' });

  db.prepare('UPDATE items SET deleted_at = NULL, delete_reason = NULL WHERE id = ?').run(req.params.id);
  logger.info(`[Papierkorb] Artikel "${item.name}" wiederhergestellt.`);
  res.json({ success: true, message: `Artikel "${item.name}" wurde wiederhergestellt!` });
});

// Endgültiges Löschen nur durch Admins (seit 3.1) – in den Papierkorb legen dürfen alle
app.delete('/api/trash/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel im Papierkorb nicht gefunden' });

  const imgs = collectItemImages([req.params.id]);
  db_module.purgeItems([req.params.id]);
  specs.removeImages(imgs);
  logger.info(`[Papierkorb] Artikel "${item.name}" endgültig gelöscht.`);
  res.json({ success: true, message: `Artikel "${item.name}" wurde endgültig gelöscht.` });
});

app.post('/api/trash/projects/:id/restore', (req, res) => {
  const db = getDb();
  const proj = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Projekt im Papierkorb nicht gefunden' });

  db.prepare('UPDATE projects SET deleted_at = NULL, delete_reason = NULL WHERE id = ?').run(req.params.id);
  logger.info(`[Papierkorb] Projekt "${proj.name}" wiederhergestellt.`);
  res.json({ success: true, message: `Projekt "${proj.name}" wurde wiederhergestellt!` });
});

app.delete('/api/trash/projects/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const proj = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Projekt im Papierkorb nicht gefunden' });

  db_module.purgeProjects([req.params.id]);
  logger.info(`[Papierkorb] Projekt "${proj.name}" endgültig gelöscht.`);
  res.json({ success: true, message: `Projekt "${proj.name}" wurde endgültig gelöscht.` });
});

app.delete('/api/trash', requireAdmin, (req, res) => {
  const db = getDb();
  // Items
  const trashedItems = db.prepare('SELECT id FROM items WHERE deleted_at IS NOT NULL').all();
  const imgs = collectItemImages(trashedItems.map(i => i.id));
  db_module.purgeItems(trashedItems.map(i => i.id));
  specs.removeImages(imgs);

  // Projects
  const trashedProjects = db.prepare('SELECT id FROM projects WHERE deleted_at IS NOT NULL').all();
  db_module.purgeProjects(trashedProjects.map(p => p.id));

  try { db.prepare('DELETE FROM billing_trash').run(); } catch (e) {}
  logger.info(`[Papierkorb] Papierkorb komplett geleert.`);
  res.json({ success: true, count: trashedItems.length + trashedProjects.length });
});

// ─── LOCATIONS (LAGERORTE) ────────────────────────────────────────────────────

// ─── LAGER-STATION (seit 3.39): Schnell ein-/ausbuchen per Scan, QR-Code je Lager ─────────────
app.get('/api/locations/:id/station', (req, res) => {
  const db = getDb();
  const l = db.prepare('SELECT l.*, u.name AS owner_name FROM locations l LEFT JOIN users u ON u.id = l.owner_user_id WHERE l.id = ?').get(req.params.id);
  if (!l) return res.status(404).json({ error: 'Lagerort nicht gefunden' });
  l.qr_code = 'LOCATION-' + l.id;
  l.in_stock = db.prepare('SELECT COUNT(*) n FROM items WHERE location_id = ? AND deleted_at IS NULL AND checked_out_by IS NULL').get(l.id).n;
  l.item_count = db.prepare('SELECT COUNT(*) n FROM items WHERE location_id = ? AND deleted_at IS NULL').get(l.id).n;
  res.json(l);
});

// Projekt-Buchung (seit 3.42): Packen = Ausbuchen auf ein Projekt, Zurückbuchen = Einbuchen in ein frei gewähltes Lager
function projectPackGate(db, project, item, cs, addExtra, uid) {
  // liefert null = alles gut, sonst eine fertige Antwort (Rückfrage Nachtrag)
  const onList = item
    ? db.prepare('SELECT id FROM project_items WHERE project_id = ? AND (item_id = ? OR (item_id IS NULL AND case_id = ? AND ? IS NOT NULL))').get(project.id, item.id, item.case_id || '', item.case_id || null)
    : db.prepare('SELECT id FROM project_items WHERE project_id = ? AND case_id = ? AND item_id IS NULL').get(project.id, cs.id);
  if (onList) return { entry: onList.id, extra: false };
  if (!addExtra) return { ask: true };
  const id = uuidv4();
  db.prepare('INSERT INTO project_items (id, project_id, item_id, case_id, return_status, is_extra, extra_by, extra_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)')
    .run(id, project.id, item ? item.id : null, item ? null : cs.id, 'pending', uid, new Date().toISOString());
  return { entry: id, extra: true };
}
function projectOtherWarn(db, project, item, cs) {
  // Steht der Artikel in einem anderen, zeitlich überschneidenden Projekt?
  try {
    const rows = db.prepare(`SELECT p.name FROM project_items pi JOIN projects p ON p.id = pi.project_id
      WHERE p.id != ? AND p.deleted_at IS NULL AND p.status = 'active' AND pi.return_status = 'pending'
        AND ${item ? '(pi.item_id = ?)' : '(pi.case_id = ? AND pi.item_id IS NULL)'}
        AND (p.start_date IS NULL OR ? IS NULL OR p.start_date <= COALESCE(?, ?)) AND (p.end_date IS NULL OR ? IS NULL OR p.end_date >= ?)`)
      .all(project.id, item ? item.id : cs.id, project.start_date, project.end_date, project.start_date, project.start_date, project.start_date);
    return rows.length ? `Steht auch im Projekt „${rows[0].name}“.` : '';
  } catch (e) { return ''; }
}
function markPacked(db, projectId, entryId, itemIds, caseId, uid) {
  const now = new Date().toISOString();
  db.prepare("UPDATE project_items SET packed_at = ?, returned_at = NULL, return_status = 'pending' WHERE id = ?").run(now, entryId);
  if (itemIds.length) db.prepare(`UPDATE items SET checked_out_project_id = ? WHERE id IN (${itemIds.map(() => '?').join(',')})`).run(projectId, ...itemIds);
  if (caseId) db.prepare('UPDATE cases SET checked_out_project_id = ? WHERE id = ?').run(projectId, caseId);
}
function markReturned(db, itemIds, caseId) {
  const now = new Date().toISOString();
  if (itemIds.length) {
    const ph = itemIds.map(() => '?').join(',');
    db.prepare(`UPDATE project_items SET return_status = 'returned', returned_at = ? WHERE item_id IN (${ph}) AND return_status != 'returned' AND packed_at IS NOT NULL`).run(now, ...itemIds);
    db.prepare(`UPDATE items SET checked_out_project_id = NULL WHERE id IN (${ph})`).run(...itemIds);
  }
  if (caseId) {
    db.prepare("UPDATE project_items SET return_status = 'returned', returned_at = ? WHERE case_id = ? AND item_id IS NULL AND return_status != 'returned' AND packed_at IS NOT NULL").run(now, caseId);
    db.prepare('UPDATE cases SET checked_out_project_id = NULL WHERE id = ?').run(caseId);
  }
}

// Letzte Buchung der Lager-Station zurücknehmen (seit 3.411.14)
app.post('/api/locations/:id/station/undo', (req, res) => {
  try {
    const u = scanundo.undo(getDb(), String((req.body || {}).undo || ''), req.user.userId);
    logChange(getDb(), req, { ...(u.caseId ? { case_id: u.caseId } : { item_id: u.ids[0] }), text: 'Scan zurückgenommen (Lager-Station)' });
    res.json({ success: true, title: u.label });
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Station] Zurücknehmen', e); res.status(500).json({ error: 'Interner Fehler' }); }
});

app.post('/api/locations/:id/station', (req, res) => {
  const db = getDb();
  // id „_“ = ohne feste Station (Projekt-Seite): Ausbuchen braucht kein Lager, Einbuchen ein gewähltes
  let loc = req.params.id === '_'
    ? ((req.body || {}).location_id ? db.prepare('SELECT * FROM locations WHERE id = ?').get(req.body.location_id) : ((req.body || {}).mode === 'in' ? null : { id: null, name: 'Projekt' }))
    : db.prepare('SELECT * FROM locations WHERE id = ?').get(req.params.id);
  if (!loc) return res.status(req.params.id === '_' ? 400 : 404).json({ error: req.params.id === '_' ? 'Bitte zuerst ein Lager wählen, in das eingebucht wird.' : 'Lagerort nicht gefunden' });
  const project = (req.body || {}).project_id ? db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.body.project_id) : null;
  if ((req.body || {}).project_id && !project) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const addExtra = !!(req.body || {}).add_extra;
  const mode = (req.body || {}).mode === 'in' ? 'in' : 'out';
  let code = String((req.body || {}).code || '').trim();
  const urlM = /station\.html\?loc=/.test(code); if (urlM) return res.json({ level: 'error', title: 'Lager-QR', message: 'Das ist ein Lager-Code, kein Artikel.' });
  if (!code) return res.status(400).json({ error: 'Kein Code' });
  const uid = req.user.userId, me = req.user.name;
  const note = `Lager-Station „${loc.name}“ (${me})`;
  let item = db.prepare('SELECT * FROM items WHERE qr_code = ? AND deleted_at IS NULL').get(code);
  let cs = item ? null : db.prepare('SELECT * FROM cases WHERE qr_code = ?').get(code);
  if (!item && !cs) { // Seriennummer als Ausweichlösung, nur wenn eindeutig
    const m = db.prepare('SELECT * FROM items WHERE deleted_at IS NULL AND serial_number != \'\' AND lower(serial_number) = lower(?)').all(code);
    if (m.length === 1) item = m[0];
    else return res.json({ level: 'error', title: code, message: m.length > 1 ? 'Seriennummer nicht eindeutig – bitte QR-Code scannen.' : 'Code nicht erkannt.' });
  }
  const placeName = id => id ? ((db.prepare('SELECT name FROM locations WHERE id = ?').get(id) || {}).name || null) : null;
  const who = id => (db.prepare('SELECT name FROM users WHERE id = ?').get(id) || {}).name || 'jemand';
  let undoB = null; // Stand vor der Buchung, damit sich ein Fehlscan zurücknehmen lässt
  const out = (level, title, message, extra = {}) => res.json({ level, title, message, ...extra, ...(undoB && extra.id ? { undo: scanundo.commit(db, undoB, uid, title) } : {}) });
  const okDefect = !!(req.body || {}).confirm_defect;
  const nowIso = new Date().toISOString();

  if (item) {
    const label = unitLabelOf(item);
    if (item.is_fixed_installed) return out('error', label, 'Fest verbaut / Privatgerät – hier nicht buchbar.');
    if (item.bulk) { // Mengenartikel: Stückzahl erfragen, dann über dieselbe Stelle buchen wie auf der Artikelseite
      const sum = bulk.summary(db, item.id), entry = project && db.prepare('SELECT qty FROM project_items WHERE project_id = ? AND item_id = ?').get(project.id, item.id), packed = project ? bulk.outForRef(db, item.id, project.id) : 0;
      let ref = project ? project.id : 'u:' + uid, max = sum.available, value = 1, info = `${max} verfügbar.`, h = null;
      if (mode === 'out') {
        if (!max) return out('error', label, 'Nichts verfügbar.');
        if (project && !entry && !addExtra) return out('ask', label, `Steht nicht auf der Packliste von „${project.name}“. Als Nachtrag mitnehmen?`, { code, confirm: 'add_extra' });
        if (entry) { value = Math.max(1, Math.min(max, entry.qty - packed)); info = `${packed} von ${entry.qty} gepackt, ${max} verfügbar.`; }
        const l = lateChecks(db, [item.id]); if (l.length && !okDefect) return out('ask', label, l.map(x => x.text).join('\n') + '\nTrotzdem mitnehmen?', { code, confirm: 'confirm_defect' });
      } else {
        h = sum.holders.filter(x => !project || x.ref === project.id).sort((a, b) => b.qty - a.qty)[0]; if (!h) return out('warn', label, 'Davon ist nichts unterwegs.');
        ref = h.ref; max = value = h.qty; info = `${h.qty} unterwegs${h.project ? ` für „${h.project}“` : h.who ? ' bei ' + h.who : ''}.`;
      }
      const q = parseInt((req.body || {}).qty, 10); if (!(q >= 1)) return out('qty', label, info, { code, max, value });
      if (q > max) return out('error', label, `Höchstens ${max} Stück. ${info}`);
      undoB = scanundo.begin(db, item, null);
      const pid = project ? project.id : (h && h.project_id && !String(ref).includes(':') ? h.project_id : null);
      try {
        db.transaction(() => { bulk.move(db, item.id, mode === 'out' ? 'out' : 'return', { qty: q, ref, project_id: pid, case_id: h && String(ref || '').startsWith('case:') ? String(ref).slice(5) : null, user_id: uid, holder_id: mode === 'out' ? uid : null, note, to_location_id: mode === 'in' ? loc.id : undefined }); if (pid) bulk.syncProject(db, item.id, pid); })();
      } catch (e) { undoB = null; if (e.status) return out('error', label, e.message); throw e; }
      return out('ok', label, `${q} Stück ${mode === 'out' ? (project ? `gepackt für „${project.name}“` : 'ausgebucht') : 'eingebucht'}.`, { image: item.image_path, id: item.id, kind: 'item', packed: !!project });
    }
    if (mode === 'out') {
      if (item.checked_out_by && project && item.checked_out_project_id === project.id) return out('warn', label, 'Schon für dieses Projekt gepackt.');
      if (item.checked_out_by) return out('warn', label, `Schon ausgeliehen von ${who(item.checked_out_by)}.`);
      let warn = !project && item.location_id && loc.id && item.location_id !== loc.id ? `Lag eigentlich in „${placeName(item.location_id)}“.` : (item.case_id && !project ? `Lag im ${caseLabels().case_singular}.` : '');
      let gate = null;
      const bad = [...(item.condition === 'defekt' ? ['Als defekt gemeldet' + (r => r && r.text ? ': ' + r.text.split('\n')[0] : '.')(db.prepare("SELECT text FROM repairs WHERE item_id = ? AND status IN ('open','repair')").get(item.id))] : []), ...lateChecks(db, [item.id]).map(x => x.text)];
      if (bad.length && !okDefect) return out('ask', label, bad.join('\n') + '\nTrotzdem mitnehmen?', { code, confirm: 'confirm_defect' });
      const undoPre = scanundo.begin(db, item, null);
      if (project) {
        gate = projectPackGate(db, project, item, null, addExtra, uid);
        if (gate.ask) return out('ask', label, `Steht nicht auf der Packliste von „${project.name}“. Als Nachtrag mitnehmen?`, { code, image: item.image_path, confirm: 'add_extra' });
        warn = [gate.extra ? 'Als Nachtrag ergänzt.' : '', projectOtherWarn(db, project, item, null), item.case_id ? `Lag im ${caseLabels().case_singular}.` : ''].filter(Boolean).join(' ');
      }
      undoB = undoPre;
      db.transaction(() => {
        db.prepare('UPDATE items SET checked_out_by = ?, checked_out_at = ? WHERE id = ?').run(uid, nowIso, item.id);
        db.prepare('INSERT INTO checkouts (id, item_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(uuidv4(), item.id, uid, 'checkout', project ? `Projekt „${project.name}“ (${me})` : note, project ? project.id : null);
        if (project) markPacked(db, project.id, gate.entry, [item.id], null, uid);
      })();
      return out(warn ? 'warn' : 'ok', label, (project ? `Gepackt für „${project.name}“.` : 'Ausgebucht.') + (warn ? ' ' + warn : ''), { image: item.image_path, id: item.id, kind: 'item', packed: !!project });
    }
    // einbuchen
    const inCase = !!item.case_id;
    let msg; undoB = scanundo.begin(db, item, null);
    db.transaction(() => {
      if (item.checked_out_by) {
        db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(item.id);
        db.prepare('INSERT INTO checkouts (id, item_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(uuidv4(), item.id, item.checked_out_by, 'return', note, item.checked_out_project_id || null);
        msg = `Eingebucht (zurück von ${who(item.checked_out_by)}).`;
      }
      if (item.checked_out_project_id) markReturned(db, [item.id], null);
      if (!inCase && item.location_id !== loc.id) {
        db.prepare('UPDATE items SET location_id = ? WHERE id = ?').run(loc.id, item.id);
        msg = (msg || 'Umgelagert.') + (item.location_id ? ` Vorher: „${placeName(item.location_id)}“.` : '');
        logChange(db, req, { item_id: item.id, text: `Lagerort geändert (Lager-Station): ${placeName(item.location_id) || '–'} → ${loc.name}` });
      }
    })();
    if (!msg) return out('warn', label, inCase ? `Liegt im ${caseLabels().case_singular} – bitte das ${caseLabels().case_singular} scannen.` : 'Schon im Lager eingebucht.');
    return out(inCase ? 'warn' : 'ok', label, msg + (inCase ? ` Lagerort folgt dem ${caseLabels().case_singular}.` : ''), { image: item.image_path, id: item.id, kind: 'item' });
  }

  // Case
  const clabel = `${cs.icon ? cs.icon + ' ' : ''}${cs.name}`;
  if (mode === 'out') {
    if (cs.checked_out_by && project && cs.checked_out_project_id === project.id) return out('warn', clabel, 'Schon für dieses Projekt gepackt.');
    if (cs.checked_out_by) return out('warn', clabel, `Schon ausgeliehen von ${who(cs.checked_out_by)}.`);
    const n = db.prepare('SELECT COUNT(*) n FROM items WHERE case_id = ? AND checked_out_by IS NULL AND deleted_at IS NULL AND (is_fixed_installed = 0 OR is_fixed_installed IS NULL)').get(cs.id).n;
    let cgate = null, cwarn = '';
    const bad = db.prepare("SELECT name FROM items WHERE case_id = ? AND condition = 'defekt' AND checked_out_by IS NULL AND deleted_at IS NULL").all(cs.id).map(x => `${x.name}: als defekt gemeldet`)
      .concat(lateChecks(db, db.prepare('SELECT id FROM items WHERE case_id = ? AND checked_out_by IS NULL AND deleted_at IS NULL UNION SELECT item_id FROM case_bulk WHERE case_id = ?').all(cs.id, cs.id).map(x => x.id)).map(x => `${x.name}: ${x.text}`));
    if (bad.length && !okDefect) return out('ask', clabel, bad.slice(0, 8).join('\n') + '\nTrotzdem mitnehmen?', { code, confirm: 'confirm_defect' });
    const gone = db.prepare('SELECT name FROM items WHERE case_id = ? AND checked_out_by IS NOT NULL AND deleted_at IS NULL').all(cs.id).map(x => x.name); let shortBulk = [];
    undoB = scanundo.begin(db, null, cs);
    if (project) {
      cgate = projectPackGate(db, project, null, cs, addExtra, uid);
      if (cgate.ask) return out('ask', clabel, `Steht nicht auf der Packliste von „${project.name}“. Als Nachtrag mitnehmen?`, { code, confirm: 'add_extra' });
      cwarn = [cgate.extra ? 'Als Nachtrag ergänzt.' : '', projectOtherWarn(db, project, null, cs)].filter(Boolean).join(' ');
    }
    db.transaction(() => {
      db.prepare('UPDATE items SET checked_out_by = ?, checked_out_at = ? WHERE case_id = ? AND checked_out_by IS NULL AND deleted_at IS NULL AND (is_fixed_installed = 0 OR is_fixed_installed IS NULL)').run(uid, nowIso, cs.id);
      db.prepare('UPDATE cases SET checked_out_by = ?, checked_out_at = ? WHERE id = ?').run(uid, nowIso, cs.id);
      shortBulk = bulk.caseOut(db, cs.id, uid, project ? project.id : null);
      db.prepare('INSERT INTO checkouts (id, case_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(uuidv4(), cs.id, uid, 'checkout', project ? `Projekt „${project.name}“ (${me})` : note, project ? project.id : null);
      if (project) {
        const inIds = db.prepare('SELECT id FROM items WHERE case_id = ? AND checked_out_by = ? AND deleted_at IS NULL').all(cs.id, uid).map(r => r.id);
        markPacked(db, project.id, cgate.entry, inIds, cs.id, uid);
      }
    })();
    cwarn = [cwarn, gone.length ? 'Fehlt, ist schon ausgeliehen: ' + gone.join(', ') + '.' : '', shortBulk.length ? 'Menge unvollständig: ' + shortBulk.join(', ') + '.' : ''].filter(Boolean).join(' ');
    return out(cwarn ? 'warn' : 'ok', clabel, `${project ? `Gepackt für „${project.name}“` : 'Ausgebucht'} mit ${n} Artikel${n === 1 ? '' : 'n'}.${cwarn ? ' ' + cwarn : ''}`, { kind: 'case', id: cs.id, image: cs.image_path, packed: !!project });
  }
  let msg; undoB = scanundo.begin(db, null, cs);
  db.transaction(() => {
    if (cs.checked_out_by) {
      bulk.caseReturn(db, cs.id, uid, {});
      db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE case_id = ? AND checked_out_by = ?').run(cs.id, cs.checked_out_by);
      db.prepare('UPDATE cases SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(cs.id);
      db.prepare('INSERT INTO checkouts (id, case_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(uuidv4(), cs.id, cs.checked_out_by, 'return', note, cs.checked_out_project_id || null);
      msg = `Eingebucht (zurück von ${who(cs.checked_out_by)}).`;
    }
    if (cs.checked_out_project_id || cs.checked_out_by) markReturned(db, db.prepare('SELECT id FROM items WHERE case_id = ?').all(cs.id).map(r => r.id), cs.id);
    if (cs.location_id !== loc.id) {
      db.prepare('UPDATE cases SET location_id = ? WHERE id = ?').run(loc.id, cs.id);
      db_module.applyCaseLocation(cs.id);
      msg = (msg || 'Umgelagert.') + (cs.location_id ? ` Vorher: „${placeName(cs.location_id)}“.` : '');
      logChange(db, req, { case_id: cs.id, text: `Lagerort geändert (Lager-Station): ${placeName(cs.location_id) || '–'} → ${loc.name}` });
    }
  })();
  if (!msg) return out('warn', clabel, 'Schon im Lager eingebucht.');
  return out('ok', clabel, msg, { kind: 'case', id: cs.id, image: cs.image_path });
});
function unitLabelOf(i) { return i.unit_label ? `${i.name} · ${i.unit_label}` : i.name; }

app.get('/api/locations', (req, res) => {
  const db = getDb();
  const locations = db.prepare(`
    SELECT l.*, 
      u.name as owner_name, u.avatar as owner_avatar, u.color as owner_color,
      (SELECT COUNT(*) FROM items WHERE location_id = l.id AND deleted_at IS NULL) as item_count
    FROM locations l
    LEFT JOIN users u ON l.owner_user_id = u.id
    ORDER BY l.name ASC
  `).all();
  res.json(locations);
});

app.post('/api/locations', requireAdmin, (req, res) => {
  const db = getDb();
  const { description, owner_user_id } = req.body || {};
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });

  const id = uuidv4();
  db.prepare('INSERT INTO locations (id, name, description, owner_user_id) VALUES (?, ?, ?, ?)').run(
    id, name, description || '', owner_user_id || null
  );
  logger.info(`Lagerort angelegt: ${name}`);
  res.json(db.prepare('SELECT * FROM locations WHERE id = ?').get(id));
});

app.put('/api/locations/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM locations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Lagerort nicht gefunden' });
  const body = req.body || {};
  const name = String(pick(body, existing, 'name') || '').trim();
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  db.prepare('UPDATE locations SET name = ?, description = ?, owner_user_id = ? WHERE id = ?').run(
    name, pick(body, existing, 'description', '') || '', pick(body, existing, 'owner_user_id') || null, req.params.id
  );
  res.json(db.prepare('SELECT * FROM locations WHERE id = ?').get(req.params.id));
});

app.delete('/api/locations/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const used = db.prepare('SELECT COUNT(*) as c FROM items WHERE location_id = ? AND deleted_at IS NULL').get(req.params.id).c;
  if (used > 0) return res.status(409).json({ error: `Lagerort wird noch von ${used} Artikel(n) verwendet. Bitte zuerst die Artikel umziehen oder löschen.` });
  // Artikel im Papierkorb verlieren nur die Lagerort-Zuordnung
  db.prepare('UPDATE items SET location_id = NULL WHERE location_id = ?').run(req.params.id);
  db.prepare('DELETE FROM locations WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── PROJECTS (PROJEKTE) ──────────────────────────────────────────────────────

app.get('/api/projects', (req, res) => {
  const db = getDb();
  const { status } = req.query;
  let query = `
    SELECT p.*,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) as total_items,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND return_status = 'returned') as returned_items,
      (SELECT COUNT(*) FROM events WHERE project_id = p.id) as event_count,
      (SELECT COUNT(*) FROM project_entries WHERE project_id = p.id AND kind = 'file') as file_count,
      CASE 
        WHEN p.end_date < date('now') THEN 'ended'
        WHEN p.start_date <= date('now') AND p.end_date >= date('now') THEN 'active'
        ELSE 'upcoming'
      END as time_status
    FROM projects p
  `;
  if (status) {
    query += ` WHERE p.status = ? AND p.deleted_at IS NULL`;
  } else {
    query += ` WHERE p.status != 'archived' AND p.deleted_at IS NULL`;
  }
  query += ` ORDER BY CASE WHEN p.start_date IS NULL THEN 2 WHEN COALESCE(p.end_date, p.start_date) < date('now') THEN 1 ELSE 0 END, CASE WHEN COALESCE(p.end_date, p.start_date) < date('now') THEN NULL ELSE p.start_date END ASC, p.start_date DESC, p.name COLLATE NOCASE`;

  const projects = status ? db.prepare(query).all(status) : db.prepare(query).all();
  res.json(projects);
});

// ─── Lichtdatenbank (Fixtures: Modes, Kanäle, Leistung, Gewicht) ────────────
(function seedFixtures() {
  try {
    const db = getDb(); db.exec('CREATE TABLE IF NOT EXISTS seeds (key TEXT PRIMARY KEY)');
    if (db.prepare('SELECT 1 FROM seeds WHERE key = ?').get('light-fixtures-1')) return;
    const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'light-fixtures-seed.json'), 'utf8'));
    const ins = db.prepare('INSERT INTO light_fixtures (id, manufacturer, model, type, watts, kg, w, h, modes_json, notes, source, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    seed.forEach(f => ins.run(uuidv4(), f.manufacturer || '', f.model, f.type || '', f.watts || null, f.kg || null, f.w || null, f.h || null, JSON.stringify(f.modes || []), f.notes || '', 'vorlage', 'Vorlage'));
    db.prepare('INSERT INTO seeds (key) VALUES (?)').run('light-fixtures-1');
  } catch (e) { console.error('Lichtdatenbank-Vorlage:', e.message); }
})();
const fxRow = r => { let modes = []; try { modes = JSON.parse(r.modes_json || '[]'); } catch (e) {} return { id: r.id, manufacturer: r.manufacturer || '', model: r.model, type: r.type || '', watts: r.watts, kg: r.kg, w: r.w, h: r.h, modes, notes: r.notes || '', source: r.source || '' }; };
function fxClean(b) {
  const model = String(b.model || '').trim().slice(0, 120); if (!model) return { error: 'Modell fehlt' };
  const n = v => (Number(v) > 0 ? Math.round(Number(v) * 1000) / 1000 : null);
  const modes = (Array.isArray(b.modes) ? b.modes : []).map(m => ({ name: String(m.name || '').trim().slice(0, 60), ch: Math.min(512, Math.max(1, parseInt(m.ch) || 0)) })).filter(m => m.name && m.ch).slice(0, 20);
  if (!modes.length) return { error: 'Mindestens ein Mode (Name + Kanäle) nötig' };
  return { v: [String(b.manufacturer || '').trim().slice(0, 80), model, String(b.type || '').trim().slice(0, 30), n(b.watts), n(b.kg), n(b.w), n(b.h), JSON.stringify(modes), String(b.notes || '').slice(0, 300), String(b.source || '').slice(0, 30)] };
}
app.get('/api/light-fixtures', (req, res) => res.json(getDb().prepare('SELECT * FROM light_fixtures ORDER BY manufacturer COLLATE NOCASE, model COLLATE NOCASE').all().map(fxRow)));
app.post('/api/light-fixtures', (req, res) => {
  const c = fxClean(req.body || {}); if (c.error) return res.status(400).json({ error: c.error });
  const id = uuidv4(); getDb().prepare('INSERT INTO light_fixtures (id, manufacturer, model, type, watts, kg, modes_json, w, h, notes, source, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, c.v[0], c.v[1], c.v[2], c.v[3], c.v[4], c.v[7], c.v[5], c.v[6], c.v[8], c.v[9], planUser(req));
  res.json({ id });
});
app.put('/api/light-fixtures/:id', (req, res) => {
  const c = fxClean(req.body || {}); if (c.error) return res.status(400).json({ error: c.error });
  const r = getDb().prepare("UPDATE light_fixtures SET manufacturer = ?, model = ?, type = ?, watts = ?, kg = ?, w = ?, h = ?, modes_json = ?, notes = ?, source = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(...c.v, req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Nicht gefunden' }); res.json({ success: true });
});
app.delete('/api/light-fixtures/:id', (req, res) => { getDb().prepare('DELETE FROM light_fixtures WHERE id = ?').run(req.params.id); res.json({ success: true }); });
// Per Claude (mit Websuche) die Daten eines Scheinwerfers nachschlagen – liefert nur einen Vorschlag
app.post('/api/light-fixtures/lookup', async (req, res) => {
  const cfg = specs.getConfig();
  if (!cfg.apiKey) return res.status(400).json({ error: 'Dafür wird der Claude-API-Schlüssel gebraucht (Einstellungen → Produktdaten).' });
  const q = String((req.body || {}).query || '').trim().slice(0, 150); if (!q) return res.status(400).json({ error: 'Name fehlt' });
  const prompt = `Suche die technischen Daten dieses Bühnenscheinwerfers im Netz (Hersteller-Datenblatt/DMX-Chart bevorzugt): "${q}"\n\nAntworte NUR mit JSON:\n{"found":true|false,"manufacturer":"","model":"","type":"par|bar|spot|wash|beam|hybrid|strobe|blinder|haze|dimmer|pixel|other","watts":Zahl (max. Leistungsaufnahme in W),"kg":Zahl,"modes":[{"name":"Mode-Name laut Hersteller","ch":Anzahl DMX-Kanäle}],"notes":"Quelle/Hinweis in einem Satz"}\nAlle DMX-Modes angeben, die der Hersteller nennt (max. 8). Erfinde nichts: wenn du Werte nicht findest, "found": false oder Feld weglassen.`;
  try {
    const r = await fetch(`${process.env.WAWI_ANTHROPIC_URL || 'https://api.anthropic.com'}/v1/messages`, { method: 'POST', headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: cfg.model, max_tokens: 3000, messages: [{ role: 'user', content: prompt }], tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4, user_location: { type: 'approximate', country: 'DE', timezone: 'Europe/Berlin' } }] }), signal: AbortSignal.timeout(120000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || `Claude-API: HTTP ${r.status}` });
    const d = specs._internal.extractJson((j.content || []).filter(c => c.type === 'text').map(c => c.text).join('')) || {};
    if (d.found === false || !Array.isArray(d.modes) || !d.modes.length) return res.json({ found: false });
    res.json({ found: true, manufacturer: d.manufacturer || '', model: d.model || q, type: d.type || '', watts: d.watts || null, kg: d.kg || null, modes: d.modes, notes: d.notes || '', source: 'ki' });
  } catch (e) { res.status(502).json({ error: 'Claude nicht erreichbar: ' + e.message }); }
});
// ─── PLÄNE (Beta): Site-Plan & Truss-Builder pro Projekt ─────────────────────
const planUser = req => (req.user && (req.user.name || req.user.id)) || null;
app.get('/api/projects/:id/plans', (req, res) => {
  const rows = getDb().prepare('SELECT id, kind, name, rev, updated_at, updated_by, length(data) AS size, EXISTS(SELECT 1 FROM plan_acoustics a WHERE a.plan_id = project_plans.id) AS ac, (instr(data, \'"uni":\') > 0 OR instr(data, \'"light":{\') > 0) AS lx, EXISTS(SELECT 1 FROM plan_tuning t WHERE t.plan_id = project_plans.id) AS tn FROM project_plans WHERE project_id = ? ORDER BY updated_at DESC').all(req.params.id);
  res.json(rows);
});
app.post('/api/projects/:id/plans', (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const kind = (req.body || {}).kind === 'truss' ? 'truss' : 'site';
  const name = String((req.body || {}).name || '').trim().slice(0, 80) || (kind === 'truss' ? 'Truss-Plan' : 'Site-Plan');
  const id = uuidv4();
  let data = '{}', nm = name;
  const pr = (req.body || {}).preset_id && db.prepare('SELECT name, kind, data FROM plan_presets WHERE id = ?').get(req.body.preset_id);
  if (pr) { data = pr.data; if (!(req.body || {}).name) nm = pr.name.slice(0, 80); }
  db.prepare('INSERT INTO project_plans (id, project_id, kind, name, data, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, req.params.id, pr ? pr.kind : kind, nm, data, planUser(req), planUser(req));
  res.json({ id, kind: pr ? pr.kind : kind, name: nm });
});
// Location-Presets: wiederverwendbare Plan-Vorlagen (Hallen, Gelände, Standardaufbauten)
const presetData = d => { const o = d && typeof d === 'object' ? d : {}; return JSON.stringify({ objects: Array.isArray(o.objects) ? o.objects : [], cables: Array.isArray(o.cables) ? o.cables : [], dims: Array.isArray(o.dims) ? o.dims : [] }); };
app.get('/api/plan-presets', (req, res) => {
  const rows = getDb().prepare('SELECT id, name, kind, data, created_by, updated_at FROM plan_presets ORDER BY name COLLATE NOCASE').all();
  res.json(rows.map(r => { let d = {}; try { d = JSON.parse(r.data); } catch (e) {} return { id: r.id, name: r.name, kind: r.kind, created_by: r.created_by, updated_at: r.updated_at, objects: (d.objects || []).length, cables: (d.cables || []).length }; }));
});
app.get('/api/plan-presets/:id', (req, res) => {
  const r = getDb().prepare('SELECT * FROM plan_presets WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Preset nicht gefunden' });
  let d = {}; try { d = JSON.parse(r.data); } catch (e) {}
  res.json({ id: r.id, name: r.name, kind: r.kind, data: d });
});
app.post('/api/plan-presets', (req, res) => {
  const db = getDb(), b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Name erforderlich' });
  const kind = b.kind === 'truss' ? 'truss' : 'site', json = presetData(b.data);
  if (json.length > 4 * 1024 * 1024) return res.status(413).json({ error: 'Preset ist zu groß.' });
  const ex = db.prepare('SELECT id FROM plan_presets WHERE lower(name) = lower(?) AND kind = ?').get(name, kind);
  if (ex) { if (!b.overwrite) return res.status(409).json({ error: 'Ein Preset mit diesem Namen gibt es schon.', exists: true }); db.prepare('UPDATE plan_presets SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(json, ex.id); return res.json({ id: ex.id, updated: true }); }
  const id = uuidv4();
  db.prepare('INSERT INTO plan_presets (id, name, kind, data, created_by) VALUES (?, ?, ?, ?, ?)').run(id, name, kind, json, planUser(req));
  res.json({ id });
});
app.delete('/api/plan-presets/:id', (req, res) => { getDb().prepare('DELETE FROM plan_presets WHERE id = ?').run(req.params.id); res.json({ success: true }); });
// Symbol-Zuordnung: Inventar-Artikel -> Plan-Symbol (Pipeline "Artikel im Plan-Stil")
app.get('/api/plan-symbols', (req, res) => res.json(getDb().prepare('SELECT key, base, w, h, svg FROM plan_symbols').all()));
function cleanSvg(raw) {
  // nur einfache Vektorformen zulassen (kein Script, keine externen Verweise)
  let s = String(raw || '').slice(0, 60000);
  if (!/<svg[\s>]/i.test(s)) return null;
  const inner = s.replace(/^[\s\S]*?<svg[^>]*>/i, '').replace(/<\/svg>[\s\S]*$/i, '');
  if (/<\s*(script|foreignObject|image|use|iframe|style|a)\b/i.test(inner) || /\son\w+\s*=|javascript:|href\s*=|url\(\s*['"]?(?!#)/i.test(inner)) return null;
  const vb = (s.match(/viewBox\s*=\s*"([^"]+)"/i) || [])[1];
  const nums = vb ? vb.trim().split(/[\s,]+/).map(Number) : null;
  if (!nums || nums.length !== 4 || nums.some(n => !isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) return null;
  return JSON.stringify({ vb: nums, inner });
}
app.put('/api/plan-symbols/:key', (req, res) => {
  const b = req.body || {}, key = String(req.params.key).slice(0, 80);
  if (!/^[pic]:[\w-]+$/.test(key)) return res.status(400).json({ error: 'Ungültiger Schlüssel' });
  let svg = null;
  if (b.keepSvg) { const ex = getDb().prepare('SELECT svg FROM plan_symbols WHERE key = ?').get(key); svg = ex ? ex.svg : null; }
  if (b.svg) { svg = cleanSvg(b.svg); if (!svg) return res.status(400).json({ error: 'SVG nicht verwendbar (nur einfache Formen mit viewBox, ohne Skripte/Bilder).' }); }
  const base = String(b.base || '').slice(0, 60); if (!base && !svg) return res.status(400).json({ error: 'Symbol fehlt' });
  const num = v => (Number(v) > 0 ? Math.min(60, Math.max(0.03, Number(v))) : null), w = num(b.w), h = num(b.h);
  getDb().prepare("INSERT INTO plan_symbols (key, base, w, h, svg, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET base=excluded.base, w=excluded.w, h=excluded.h, svg=excluded.svg, updated_by=excluded.updated_by, updated_at=CURRENT_TIMESTAMP").run(key, base || 'gBox', w, h, svg, planUser(req));
  res.json({ success: true });
});
// KI-Symbol: Claude zeichnet ein passendes Plan-Symbol (Draufsicht) für einen Artikel / Case
// Ablauf: Stilvorlage + Fotos -> Entwurf -> (optional) Entwurf rendern, mit Foto vergleichen, verbessern
let sharpLib = null; try { sharpLib = require('sharp'); } catch (e) { sharpLib = null; }
async function claudeMsg(cfg, content, model, maxTokens, timeoutMs) {
  const r = await fetch(`${process.env.WAWI_ANTHROPIC_URL || 'https://api.anthropic.com'}/v1/messages`, {
    method: 'POST', headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: maxTokens || 6000, messages: [{ role: 'user', content }] }), signal: AbortSignal.timeout(timeoutMs || 120000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || `Claude-API: HTTP ${r.status}`);
  return { txt: (j.content || []).map(c => c.text || '').join(''), stop: j.stop_reason };
}
function sanitizeAiSvg(txt, W, H) {
  const m = txt.match(/<svg[\s\S]*<\/svg>/i); let raw = m ? m[0] : ''; if (!raw) return null;
  raw = raw.replace(/<\s*(script|foreignObject|image|use|iframe|style|a|title|desc|metadata)\b[\s\S]*?<\/\s*\1\s*>/gi, '').replace(/<\s*(script|foreignObject|image|use|iframe|style|a)\b[^>]*\/>/gi, '')
    .replace(/\s(on\w+|href|xlink:href)\s*=\s*("[^"]*"|'[^']*')/gi, '').replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none').replace(/<\?xml[^>]*>/g, '');
  if (!/viewBox\s*=/i.test(raw)) { const wd = +((raw.match(/<svg[^>]*\swidth="([\d.]+)/i) || [])[1]), ht = +((raw.match(/<svg[^>]*\sheight="([\d.]+)/i) || [])[1]); raw = raw.replace(/<svg/i, `<svg viewBox="0 0 ${wd > 0 ? wd : W} ${ht > 0 ? ht : H}"`); }
  const cleaned = cleanSvg(raw); return cleaned ? { raw, cleaned } : null;
}
app.post('/api/plan-symbols/:key/ai', async (req, res) => {
  const key = String(req.params.key).slice(0, 80);
  if (!/^[pic]:[\w-]+$/.test(key)) return res.status(400).json({ error: 'Ungültiger Schlüssel' });
  const cfg = specs.getConfig();
  if (!cfg.apiKey) return res.status(400).json({ error: 'Dafür wird der Claude-API-Schlüssel gebraucht (Einstellungen → Produktdaten).' });
  const b = req.body || {}, name = String(b.name || '').slice(0, 120), cat = String(b.cat || '').slice(0, 60), hint = String(b.hint || '').slice(0, 200), ref = String(b.ref || '').slice(0, 5000);
  if (!name) return res.status(400).json({ error: 'Artikelname fehlt' });
  const W = 100, H = Math.min(200, Math.max(25, Math.round(W * (Number(b.h) > 0 && Number(b.w) > 0 ? Number(b.h) / Number(b.w) : 1))));
  // Produktfotos aus der Datenbank (max. 2) + Stammdaten
  const imgs = []; let meta = '';
  try {
    const db = getDb(), id = key.slice(2), cols = 'name, description, image_path';
    let row = null;
    if (key[0] === 'c') row = db.prepare(`SELECT ${cols} FROM cases WHERE id = ?`).get(id);
    else if (key[0] === 'p') row = db.prepare(`SELECT ${cols}, manufacturer, model, images_json FROM items WHERE product_id = ? AND (images_json IS NOT NULL OR image_path IS NOT NULL) LIMIT 1`).get(id) || db.prepare(`SELECT ${cols}, manufacturer, model, images_json FROM items WHERE product_id = ? LIMIT 1`).get(id);
    else row = db.prepare(`SELECT ${cols}, manufacturer, model, images_json FROM items WHERE id = ?`).get(id);
    if (row) {
      meta = [row.manufacturer && 'Hersteller: ' + row.manufacturer, row.model && 'Modell: ' + row.model, row.description && 'Beschreibung: ' + String(row.description).slice(0, 300)].filter(Boolean).join('\n');
      let list = []; try { list = JSON.parse(row.images_json || '[]'); } catch (e) {}
      if (!list.length && row.image_path) list = [row.image_path];
      const root = path.join(__dirname, 'public', 'uploads') + path.sep;
      for (const p of list) {
        if (imgs.length >= 2) break;
        const f = path.join(__dirname, 'public', String(p).replace(/^\/+/, '')), mt = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }[path.extname(f).toLowerCase()];
        if (!mt || !f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).size > 4 * 1024 * 1024) continue;
        imgs.push({ type: 'image', source: { type: 'base64', media_type: mt, data: fs.readFileSync(f).toString('base64') } });
      }
    }
  } catch (e) { /* ohne Fotos weiter */ }
  const model = 'claude-sonnet-5-5';
  const rules = `Regeln für das SVG:\n- Genau ein <svg>-Element, viewBox="0 0 ${W} ${H}", Symbol füllt die Fläche (Rand 3), Seitenverhältnis ${W}:${H}.\n- Nur path, rect, circle, ellipse, line, polyline, polygon, g. Keine Texte, Bilder, style, Verläufe.\n- Technischer CAD-Stil: Konturen stroke="#1b1d22" (stroke-width 1.5–2.5, stroke-linejoin="round"), Flächen fill="#ffffff", "#e6e8ec" oder "#9aa1ab", maximal 6–10 Elemente, klare Geometrie, keine Schnörkel.\n- Draufsicht = Blick senkrecht von oben. Vorne/Bedienseite zeigt nach unten, Anschlüsse/Rückseite nach oben.`;
  const refTxt = ref ? `\n\nStilvorlage – so sehen unsere vorhandenen Plan-Symbole aus (Strichstärke, Detailgrad, Grautöne; nur als Stilbeispiel, nicht kopieren):\n${ref}` : '';
  const photoTxt = imgs.length ? '\n\nDie angehängten Fotos zeigen das echte Produkt (meist von vorn/schräg). Erkenne Proportionen, Form und typische Merkmale (Linse, Display, Regler, Anschlüsse, Lüfter, Griffe …) und übersetze sie in die Ansicht VON OBEN. Zeichne kein Foto nach und keine Frontansicht.' : '';
  const task = `Du erstellst ein Symbol für einen Veranstaltungstechnik-Bauplan (wie Vectorworks/Capture).\nArtikel: ${name}\nKategorie: ${cat || '–'}${meta ? '\n' + meta : ''}${hint ? '\nHinweis des Nutzers: ' + hint : ''}${photoTxt}${refTxt}\n\nDenke zuerst kurz nach (2–3 Sätze in <plan>…</plan>): Was ist das genau, wie sieht es von oben aus, welche 3–4 Merkmale müssen erkennbar sein? Danach nur das SVG.\n\n${rules}`;
  try {
    const r1 = await claudeMsg(cfg, imgs.length ? [...imgs, { type: 'text', text: task }] : task, model, 6000);
    let best = sanitizeAiSvg(r1.txt, W, H);
    if (!best) { console.error('KI-Symbol unbrauchbar:', r1.stop, r1.txt.slice(0, 300)); return res.status(502).json({ error: 'Claude lieferte kein verwendbares SVG' + (r1.stop === 'max_tokens' ? ' (Antwort abgeschnitten)' : r1.txt ? ' (Antwort: „' + r1.txt.replace(/\s+/g, ' ').slice(0, 80) + '…“)' : ' (leere Antwort)') + '.' }); }
    if (b.refine !== false && sharpLib) {
      try {
        const png = await sharpLib(Buffer.from(best.raw.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"').replace(/xmlns="http:\/\/www.w3.org\/2000\/svg"\s+xmlns="http:\/\/www.w3.org\/2000\/svg"/i, 'xmlns="http://www.w3.org/2000/svg"'))).resize({ width: 480, height: 480, fit: 'inside' }).flatten({ background: '#ffffff' }).png().toBuffer();
        const critique = `Hier ist dein Entwurf als Bild (letztes Bild) für: ${name} (${cat || '–'})${hint ? ', Hinweis: ' + hint : ''}.${imgs.length ? ' Die Bilder davor sind Fotos des echten Produkts.' : ''}\nPrüfe streng wie ein Plan-Zeichner: (1) Ist es als Draufsicht genau dieses Geräts erkennbar und nicht nur ein generischer Kasten? (2) Stimmen Proportionen und die Lage der Merkmale? (3) Ist es sauber, ohne Überlappungsfehler, nichts abgeschnitten, nicht überladen? (4) Passt der Stil zu technischen CAD-Plänen?\nWenn alles passt, antworte nur mit: OK\nSonst antworte mit einem verbesserten, vollständigen SVG (gleiche Regeln).\n\n${rules}`;
        const r2 = await claudeMsg(cfg, [...imgs, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: png.toString('base64') } }, { type: 'text', text: critique }], model, 6000);
        const better = !/^\s*OK\b/i.test(r2.txt) && sanitizeAiSvg(r2.txt, W, H); if (better) best = better;
      } catch (e) { console.error('KI-Symbol Prüfung übersprungen:', e.message); }
    }
    const num = v => (Number(v) > 0 ? Math.min(60, Math.max(0.03, Number(v))) : null);
    getDb().prepare("INSERT INTO plan_symbols (key, base, w, h, svg, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET base=excluded.base, w=excluded.w, h=excluded.h, svg=excluded.svg, updated_by=excluded.updated_by, updated_at=CURRENT_TIMESTAMP").run(key, String(b.base || 'gBox').slice(0, 60), num(b.w), num(b.h), best.cleaned, planUser(req));
    res.json({ success: true });
  } catch (e) { res.status(502).json({ error: e.message && /^Claude-API|rate|overloaded|credit|invalid/i.test(e.message) ? e.message : 'Claude nicht erreichbar: ' + e.message }); }
});
app.delete('/api/plan-symbols/:key', (req, res) => { getDb().prepare('DELETE FROM plan_symbols WHERE key = ?').run(req.params.key); res.json({ success: true }); });
app.get('/api/plans/:pid', (req, res) => {
  const db = getDb();
  const p = db.prepare('SELECT p.*, pr.name AS project_name, pr.start_date, pr.end_date FROM project_plans p JOIN projects pr ON pr.id = p.project_id WHERE p.id = ?').get(req.params.pid);
  if (!p) return res.status(404).json({ error: 'Plan nicht gefunden' });
  let data = {}; try { data = JSON.parse(p.data || '{}'); } catch (e) {}
  res.json({ id: p.id, project_id: p.project_id, project_name: p.project_name, kind: p.kind, name: p.name, rev: p.rev, updated_at: p.updated_at, updated_by: p.updated_by, data });
});
app.put('/api/plans/:pid', (req, res) => {
  const db = getDb();
  const p = db.prepare('SELECT id, rev FROM project_plans WHERE id = ?').get(req.params.pid);
  if (!p) return res.status(404).json({ error: 'Plan nicht gefunden' });
  const b = req.body || {};
  if (b.rev != null && Number(b.rev) !== p.rev) return res.status(409).json({ error: 'Der Plan wurde zwischenzeitlich woanders geändert.', rev: p.rev });
  const json = b.data !== undefined ? JSON.stringify(b.data) : null;
  if (json && json.length > 8 * 1024 * 1024) return res.status(413).json({ error: 'Plan ist zu groß.' });
  const name = b.name !== undefined ? String(b.name).trim().slice(0, 80) : null;
  db.prepare("UPDATE project_plans SET data = COALESCE(?, data), name = COALESCE(NULLIF(?, ''), name), rev = rev + 1, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(json, name, planUser(req), p.id);
  res.json({ success: true, rev: p.rev + 1 });
});
// Licht-Modul: ändert nur Licht-Felder an Objekten (Adresse, Kanäle, Gerät, Bestand) und die Licht-Einstellungen, der Rest des Plans bleibt unberührt
app.put('/api/plans/:pid/light', (req, res) => {
  const db = getDb(), p = db.prepare('SELECT id, rev, data FROM project_plans WHERE id = ?').get(req.params.pid);
  if (!p) return res.status(404).json({ error: 'Plan nicht gefunden' });
  let d = {}; try { d = JSON.parse(p.data || '{}'); } catch (e) { return res.status(500).json({ error: 'Plan nicht lesbar' }); }
  const KEYS = ['label', 'ch', 'uni', 'addr', 'afix', 'bst', 'fxd', 'fm', 'lnote', 'pw', 'kgo'], ch = (req.body && req.body.objects) || {};
  (d.objects || []).forEach(o => { const c = ch[o.id]; if (!c) return; if (typeof o.fx === 'string') delete o.fx; KEYS.forEach(k => { if (!(k in c)) return; if (c[k] === null || c[k] === '' || c[k] === false) delete o[k]; else o[k] = c[k]; }); });
  if (req.body && req.body.light && typeof req.body.light === 'object') d.light = req.body.light;
  db.prepare('UPDATE project_plans SET data = ?, rev = rev + 1, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(JSON.stringify(d), planUser(req), p.id);
  res.json({ success: true, rev: p.rev + 1 });
});
// Beschallungsplanung (Plugin „Beschallung“): Lautsprecher, Publikumsflächen und Einstellungen je Plan
app.get('/api/plans/:pid/acoustics', (req, res) => {
  const r = getDb().prepare('SELECT data, updated_at, updated_by FROM plan_acoustics WHERE plan_id = ?').get(req.params.pid);
  let data = {}; try { data = JSON.parse((r && r.data) || '{}'); } catch (e) {}
  res.json({ data, updated_at: r ? r.updated_at : null, updated_by: r ? r.updated_by : null });
});
app.put('/api/plans/:pid/acoustics', (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT id FROM project_plans WHERE id = ?').get(req.params.pid)) return res.status(404).json({ error: 'Plan nicht gefunden' });
  const json = JSON.stringify((req.body || {}).data || {});
  if (json.length > 2 * 1024 * 1024) return res.status(413).json({ error: 'Zu groß.' });
  db.prepare("INSERT INTO plan_acoustics (plan_id, data, updated_by, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(plan_id) DO UPDATE SET data = excluded.data, updated_by = excluded.updated_by, updated_at = CURRENT_TIMESTAMP").run(req.params.pid, json, planUser(req));
  res.json({ success: true });
});
// Einmessen (Plugin „Einmessen“): Messpunkte, Messungen und Ergebnisse je Plan
app.get('/api/plans/:pid/tuning', (req, res) => {
  const r = getDb().prepare('SELECT data, updated_at FROM plan_tuning WHERE plan_id = ?').get(req.params.pid);
  let data = {}; try { data = JSON.parse((r && r.data) || '{}'); } catch (e) {}
  res.json({ data, updated_at: r ? r.updated_at : null });
});
app.put('/api/plans/:pid/tuning', (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT id FROM project_plans WHERE id = ?').get(req.params.pid)) return res.status(404).json({ error: 'Plan nicht gefunden' });
  const json = JSON.stringify((req.body || {}).data || {});
  if (json.length > 12 * 1024 * 1024) return res.status(413).json({ error: 'Zu groß.' });
  db.prepare("INSERT INTO plan_tuning (plan_id, data, updated_by, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(plan_id) DO UPDATE SET data = excluded.data, updated_by = excluded.updated_by, updated_at = CURRENT_TIMESTAMP").run(req.params.pid, json, planUser(req));
  res.json({ success: true });
});
app.get('/api/company-logo', (req, res) => {
  try {
    const prof = getDb().prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at ASC LIMIT 1').get() || {};
    if (!prof.logo_path) return res.status(404).end();
    const lp = path.join(__dirname, 'data', 'billing', path.basename(prof.logo_path));
    if (!fs.existsSync(lp)) return res.status(404).end();
    res.sendFile(lp);
  } catch (e) { res.status(404).end(); }
});
app.post('/api/plans/:pid/tuning/report', async (req, res) => {
  try {
    const db = getDb(), pl = db.prepare('SELECT id, name, project_id FROM project_plans WHERE id = ?').get(req.params.pid);
    if (!pl) return res.status(404).json({ error: 'Plan nicht gefunden' });
    const prof = db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at ASC LIMIT 1').get() || {};
    let logo = null; if (prof.logo_path) { const lp = path.join(__dirname, 'data', 'billing', path.basename(prof.logo_path)); if (fs.existsSync(lp)) logo = lp; }
    const pdf = await require('./workpool').callBuf(path.join(__dirname, 'tuning-pdf.js'), 'buildReport', [req.body || {}, { user: req.user && req.user.name, logo, company: prof.company_name || prof.owner_name || '', accent: prof.accent_color }]);
    const xn = app.exportName({ plan: pl.id, art: 'Messprotokoll', ext: 'pdf' }).name, hdr = { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length, 'X-File-Name': encodeURIComponent(xn), 'Access-Control-Expose-Headers': 'X-File-Name, X-Saved-As' };
    try { const sv = app.saveProjectFile(pl.project_id, { folder: 'Einmessen', name: xn, buf: pdf, userId: req.user && req.user.userId }); hdr['X-Saved-As'] = encodeURIComponent(sv.where + ' › ' + sv.name); } catch (e) { logger.warn('[Einmessen] Protokoll nicht im Projekt abgelegt: ' + e.message); }
    res.set(hdr).end(pdf);
  } catch (e) { logger.error('[Einmessen] ' + e.message); res.status(e.status || 500).json({ error: e.message }); }
});
app.post('/api/acoustics/grid', async (req, res) => {
  try {
    const wp = require('./workpool'), b = req.body || {}, g = b.g || {}, rows = +g.rows, cols = +g.cols;
    if (!Array.isArray(b.spk) || !(rows > 0) || !(cols > 0) || rows * cols > 400000) return res.status(400).json({ error: 'Ungültige Rasterdaten' });
    const N = Math.max(1, Math.min(wp.SIZE, Math.floor(rows / 8))), K = 21, mod = path.join(__dirname, 'acoustics-grid.js'), full = new Float32Array(rows * cols * K);
    await Promise.all(Array.from({ length: N }, async (_, q) => {
      const j0 = Math.round(q * rows / N), j1 = Math.round((q + 1) * rows / N), r = await wp.call(mod, 'gridChunk', [b.spk, b.cfg, Object.assign({}, g, { j0, j1 })]), n = (j1 - j0) * cols;
      for (let k = 0; k < K; k++) full.set(r.subarray(k * n, (k + 1) * n), k * rows * cols + j0 * cols);
    }));
    res.set('Content-Type', 'application/octet-stream').end(Buffer.from(full.buffer));
  } catch (e) { logger.error('[Beschallung] Raster: ' + e.message); res.status(500).json({ error: e.message }); }
});
app.post('/api/plans/:pid/acoustics/report', async (req, res) => {
  try {
    const db = getDb(), pl = db.prepare('SELECT id, name, project_id FROM project_plans WHERE id = ?').get(req.params.pid);
    if (!pl) return res.status(404).json({ error: 'Plan nicht gefunden' });
    const prof = db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at ASC LIMIT 1').get() || {};
    let logo = null; if (prof.logo_path) { const lp = path.join(__dirname, 'data', 'billing', path.basename(prof.logo_path)); if (fs.existsSync(lp)) logo = lp; }
    const pdf = await require('./workpool').callBuf(path.join(__dirname, 'acoustics-pdf.js'), 'buildReport', [req.body || {}, { user: req.user && req.user.name, logo, company: prof.company_name || prof.owner_name || '', accent: prof.accent_color }]);
    const xn = app.exportName({ plan: pl.id, art: 'Beschallung Bericht', ext: 'pdf' }).name, hdr = { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length, 'X-File-Name': encodeURIComponent(xn), 'Access-Control-Expose-Headers': 'X-File-Name, X-Saved-As' };
    try { const sv = app.saveProjectFile(pl.project_id, { folder: 'Beschallung', name: xn, buf: pdf, userId: req.user && req.user.userId }); hdr['X-Saved-As'] = encodeURIComponent(sv.where + ' › ' + sv.name); } catch (e) { logger.warn('[Beschallung] Bericht nicht im Projekt abgelegt: ' + e.message); }
    res.set(hdr); res.end(pdf);
  } catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : 'Bericht konnte nicht erstellt werden: ' + e.message }); }
});
// Live-Zusammenarbeit: Anwesenheit (Mauszeiger) im Speicher, Polling
const planPresence = new Map(); // pid -> Map(clientId -> {name,color,x,y,sel,tool,floor,t})
const PEER_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];
app.post('/api/plans/:pid/sync', (req, res) => {
  const b = req.body || {}, pid = req.params.pid, now = Date.now();
  const p = getDb().prepare('SELECT rev, updated_by FROM project_plans WHERE id = ?').get(pid);
  if (!p) return res.status(404).json({ error: 'Plan nicht gefunden' });
  let m = planPresence.get(pid); if (!m) { m = new Map(); planPresence.set(pid, m); }
  const cid = String(b.cid || '').slice(0, 24); if (!cid) return res.status(400).json({ error: 'cid fehlt' });
  let me = m.get(cid);
  if (!me) { const used = new Set([...m.values()].map(v => v.color)); me = { color: PEER_COLORS.find(c => !used.has(c)) || PEER_COLORS[m.size % PEER_COLORS.length] }; m.set(cid, me); }
  const pr = b.p || {};
  const fresh = me.ct && now - me.ct < 1500; // läuft der Cursor-Stream, zählt dessen Position, nicht die ältere aus dem Sync
  Object.assign(me, { name: planUser(req) || 'Gast', x: fresh ? me.x : Number(pr.x) || 0, y: fresh ? me.y : Number(pr.y) || 0, sel: Array.isArray(pr.sel) ? pr.sel.slice(0, 50).map(String) : [], tool: String(pr.tool || '').slice(0, 12), floor: String(pr.floor || '').slice(0, 24), on: fresh ? me.on : !!pr.on, t: now });
  for (const [k, v] of m) if (now - v.t > 8000) m.delete(k);
  if (b.leave) m.delete(cid);
  res.json({ rev: p.rev, updated_by: p.updated_by, color: me.color, peers: [...m.entries()].filter(([k]) => k !== cid).map(([k, v]) => ({ id: k, name: v.name, color: v.color, x: v.x, y: v.y, sel: v.sel, tool: v.tool, floor: v.floor, on: v.on })) });
});
// Mauszeiger in Echtzeit (~30/s): Stream (Server-Sent Events per fetch, weil der Token nur im Header geht) + schlanke POSTs
const planStreams = new Map(); // pid -> Set({ res, cid })
app.get('/api/plans/:pid/stream', (req, res) => {
  const pid = req.params.pid, cid = String(req.query.cid || '').slice(0, 24);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write(': ok\n\n');
  let set = planStreams.get(pid); if (!set) { set = new Set(); planStreams.set(pid, set); }
  const cl = { res, cid }; set.add(cl);
  const ka = setInterval(() => { try { res.write(': ka\n\n'); } catch (e) {} }, 15000);
  req.on('close', () => { clearInterval(ka); set.delete(cl); if (!set.size) planStreams.delete(pid); });
});
app.post('/api/plans/:pid/cursor', (req, res) => {
  const b = req.body || {}, pid = req.params.pid, cid = String(b.cid || '').slice(0, 24), m = planPresence.get(pid), me = m && m.get(cid);
  if (!me) return res.status(204).end();
  const n = Number(b.n) || 0; if (n && me.n && n <= me.n && me.n - n < 1000) return res.status(204).end(); // veraltete (überholte) Meldung verwerfen
  me.n = n; me.x = Number(b.x) || 0; me.y = Number(b.y) || 0; me.on = !!b.on; me.t = me.ct = Date.now();
  const set = planStreams.get(pid);
  if (set && set.size) { const msg = 'data: ' + JSON.stringify({ c: cid, x: me.x, y: me.y, on: me.on }) + '\n\n'; for (const cl of set) if (cl.cid !== cid) { try { cl.res.write(msg); } catch (e) {} } }
  res.status(204).end();
});
app.post('/api/plans/:pid/duplicate', (req, res) => {
  const db = getDb();
  const p = db.prepare('SELECT * FROM project_plans WHERE id = ?').get(req.params.pid);
  if (!p) return res.status(404).json({ error: 'Plan nicht gefunden' });
  const id = uuidv4();
  db.prepare('INSERT INTO project_plans (id, project_id, kind, name, data, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, p.project_id, p.kind, (p.name + ' (Kopie)').slice(0, 80), p.data, planUser(req), planUser(req));
  res.json({ id });
});
app.delete('/api/plans/:pid', (req, res) => {
  getDb().prepare('DELETE FROM project_plans WHERE id = ?').run(req.params.pid);
  res.json({ success: true });
});

app.get('/api/projects/:id', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  project.customer_name = null;
  if (project.customer_id) {
    try {
      const c = db.prepare('SELECT company, first_name, last_name FROM customers WHERE id = ?').get(project.customer_id);
      project.customer_name = c ? (c.company || [c.first_name, c.last_name].filter(Boolean).join(' ') || null) : null;
      if (!c) project.customer_id = null;
    } catch (e) {}
  }

  project.entries = db.prepare('SELECT e.*, (SELECT name FROM users WHERE id = e.packed_by) AS packed_by_name, TRIM(u.name || \' \' || COALESCE(u.last_name, \'\')) AS assigned_user_name FROM project_entries e LEFT JOIN users u ON u.id = e.assigned_user_id WHERE e.project_id = ? ORDER BY e.created_at, e.rowid').all(req.params.id);
  project.events = db.prepare('SELECT * FROM events WHERE project_id = ? ORDER BY date, start_time').all(req.params.id);
  project.items = db.prepare(`
    SELECT pi.*,
      i.name as item_name, i.product_id as item_product_id, i.serial_number, i.qr_code as item_qr, i.is_external, i.external_owner,
      i.location_id, i.bulk AS item_bulk,
      cat.icon as category_icon, ${CAT_LABEL_SQL} as category_name,
      c.name as case_name, c.icon as case_icon, i.image_path AS item_image, c.image_path AS case_image,
      loc.name as location_name,
      (SELECT name FROM users WHERE id = pi.extra_by) AS extra_by_name,
      COALESCE(i.checked_out_by, c.checked_out_by) AS out_by, COALESCE(i.checked_out_project_id, c.checked_out_project_id) AS out_project,
      (SELECT name FROM users WHERE id = COALESCE(i.checked_out_by, c.checked_out_by)) AS out_by_name
    FROM project_items pi
    LEFT JOIN items i ON pi.item_id = i.id
    LEFT JOIN cases c ON pi.case_id = c.id
    LEFT JOIN categories cat ON i.category_id = cat.id
    LEFT JOIN locations loc ON i.location_id = loc.id
    WHERE pi.project_id = ?
  `).all(req.params.id);
  project.items.forEach(pi => { if (pi.item_bulk) { pi.packed_qty = bulk.outForRef(db, pi.item_id, project.id); pi.qty = Math.max(pi.qty || 1, pi.packed_qty); const it = db.prepare('SELECT qty_total FROM items WHERE id = ?').get(pi.item_id) || {}; pi.qty_total = it.qty_total || 0; } });

  res.json(project);
});

// Projekt-Export als PDF (Abschnitte frei wählbar)
app.post('/api/projects/:id/export', async (req, res) => {
  try {
    const db = getDb();
    const project = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!project) return res.status(404).json({ error: 'Projekt nicht gefunden' });
    const sections = Array.isArray((req.body || {}).sections) ? req.body.sections : [];
    if (!sections.length) return res.status(400).json({ error: 'Bitte mindestens einen Abschnitt auswählen.' });
    project.customer_name = null;
    if (project.customer_id) {
      try { const c = db.prepare('SELECT company, first_name, last_name FROM customers WHERE id = ?').get(project.customer_id); project.customer_name = c ? (c.company || [c.first_name, c.last_name].filter(Boolean).join(' ') || null) : null; } catch (e) {}
    }
    const entries = db.prepare('SELECT e.*, (SELECT name FROM users WHERE id = e.packed_by) AS packed_by_name, TRIM(u.name || \' \' || COALESCE(u.last_name, \'\')) AS assigned_user_name FROM project_entries e LEFT JOIN users u ON u.id = e.assigned_user_id WHERE e.project_id = ? ORDER BY e.created_at, e.rowid').all(project.id);
    entries.push(...(app.projectFolderImages ? app.projectFolderImages(db, project.id) : []));
    const events = db.prepare('SELECT * FROM events WHERE project_id = ? ORDER BY date, start_time').all(project.id);
    const items = db.prepare(`
      SELECT pi.*, i.name as item_name, i.serial_number, i.is_external, i.external_owner, ${CAT_LABEL_SQL} as category_name, c.name as case_name, loc.name as location_name
      FROM project_items pi
      LEFT JOIN items i ON pi.item_id = i.id
      LEFT JOIN cases c ON pi.case_id = c.id
      LEFT JOIN categories cat ON i.category_id = cat.id
      LEFT JOIN locations loc ON i.location_id = loc.id
      WHERE pi.project_id = ?`).all(project.id);
    const cases = {};
    items.forEach(pi => {
      if (pi.item_id) pi.parts = partsOfItem(db, pi.item_id);
      if (pi.case_id && !cases[pi.case_id]) {
        cases[pi.case_id] = {
          items: db.prepare('SELECT name FROM items WHERE case_id = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE').all(pi.case_id),
          parts: partsOfCase(db, pi.case_id)
        };
      }
    });
    const pdf = await require('./workpool').callBuf(path.join(__dirname, 'project-pdf.js'), 'buildProjectPdf', [{ project, events, items, cases, entries }, sections, { publicDir: path.join(__dirname, 'public'), user: req.user && req.user.name, company: (() => { try { const pr = getDb().prepare('SELECT company_name, owner_name FROM company_profiles ORDER BY is_default DESC, created_at ASC LIMIT 1').get() || {}; return pr.company_name || pr.owner_name || ''; } catch (e) { return ''; } })() }]);
    const fname = app.exportName({ project: project.id, art: 'Projektbericht', ext: 'pdf' }).name;
    try { app.saveProjectFile(project.id, { folder: 'Projektbericht', name: fname, buf: pdf, userId: req.user && req.user.userId }); } catch (e) { logger.warn('[Projekt] PDF nicht im Projekt abgelegt: ' + e.message); }
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="projekt.pdf"; filename*=UTF-8''${encodeURIComponent(fname)}`, 'Content-Length': pdf.length });
    res.end(pdf);
    logger.info(`[Projekt] PDF-Export von "${project.name}" (${sections.join(', ')}) durch ${req.user && req.user.name}`);
  } catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : 'PDF konnte nicht erstellt werden: ' + e.message }); }
});

app.post('/api/projects', (req, res) => {
  const db = getDb();
  const { description, start_date, end_date } = req.body || {}; const lead = String((req.body || {}).lead || '').trim().slice(0, 80) || null;
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'Projektname erforderlich' });
  const customerId = (req.body || {}).customer_id || null;
  if (customerId) { try { if (!db.prepare('SELECT 1 FROM customers WHERE id = ?').get(customerId)) return res.status(400).json({ error: 'Kunde nicht gefunden.' }); } catch (e) {} }
  if (start_date && end_date && end_date < start_date) {
    return res.status(400).json({ error: 'Das Enddatum liegt vor dem Startdatum.' });
  }

  const id = uuidv4();
  db.prepare('INSERT INTO projects (id, name, description, start_date, end_date, status, customer_id, lead) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, name, description || '', start_date || null, end_date || null, 'active', customerId, lead
  );
  try { if (app.applyProjectTemplate) app.applyProjectTemplate(id, (req.body || {}).template || 'standard', req.user && req.user.userId); } catch (e) { logger.warn('[Module] Vorlage nicht angewendet: ' + e.message); }
  logger.info(`Projekt angelegt: ${name} (${start_date} bis ${end_date})`);
  res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
});

app.put('/api/projects/:id', (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const body = req.body || {};
  const name = String(pick(body, existing, 'name') || '').trim();
  if (!name) return res.status(400).json({ error: 'Projektname erforderlich' });
  const start = pick(body, existing, 'start_date') || null;
  const end = pick(body, existing, 'end_date') || null;
  if (start && end && end < start) return res.status(400).json({ error: 'Das Enddatum liegt vor dem Startdatum.' });
  const status = pick(body, existing, 'status') || 'active';
  if (!['active', 'completed', 'archived'].includes(status)) return res.status(400).json({ error: 'Ungültiger Status' });

  let customerId = existing.customer_id || null;
  if (body.customer_id !== undefined) {
    customerId = body.customer_id || null;
    if (customerId) { try { if (!db.prepare('SELECT 1 FROM customers WHERE id = ?').get(customerId)) return res.status(400).json({ error: 'Kunde nicht gefunden.' }); } catch (e) {} }
  }
  db.prepare('UPDATE projects SET name = ?, description = ?, start_date = ?, end_date = ?, status = ?, customer_id = ?, lead = ? WHERE id = ?').run(
    name, pick(body, existing, 'description', '') || '', start, end, status, customerId, body.lead !== undefined ? (String(body.lead || '').trim().slice(0, 80) || null) : (existing.lead || null), req.params.id
  );
  res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id));
});

app.delete('/api/projects/:id', (req, res) => {
  const db = getDb();
  const { reason } = req.body || {};
  const proj = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  db.prepare('UPDATE projects SET deleted_at = CURRENT_TIMESTAMP, delete_reason = ? WHERE id = ?').run(reason || '', req.params.id);
  logger.info(`[Papierkorb] Projekt "${proj.name}" in den Papierkorb verschoben.`);
  res.json({ success: true });
});

app.put('/api/projects/:id/items/:piId/qty', (req, res) => {
  const db = getDb(), q = Math.max(1, Math.min(99999, parseInt((req.body || {}).qty, 10) || 0));
  const pi = db.prepare('SELECT pi.id, pi.item_id FROM project_items pi JOIN items i ON i.id = pi.item_id AND i.bulk = 1 WHERE pi.id = ? AND pi.project_id = ?').get(req.params.piId, req.params.id);
  if (!pi) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  const packed = bulk.outForRef(db, pi.item_id, req.params.id);
  if (q < packed) return res.status(400).json({ error: `Es sind schon ${packed} gepackt, das Soll kann nicht darunter liegen.` });
  db.prepare('UPDATE project_items SET qty = ? WHERE id = ?').run(q, pi.id);
  res.json({ success: true });
});

app.post('/api/projects/:id/items', (req, res) => {
  const db = getDb();
  const { item_id, case_id } = req.body || {};
  if (!item_id && !case_id) return res.status(400).json({ error: 'Bitte einen Artikel oder Case auswählen.' });

  const proj = db.prepare('SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Projekt nicht gefunden' });

  if (item_id) {
    const item = db.prepare('SELECT id, is_fixed_installed, installed_location FROM items WHERE id = ? AND deleted_at IS NULL').get(item_id);
    if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
    if (db.prepare('SELECT 1 FROM project_items WHERE project_id = ? AND item_id = ?').get(req.params.id, item_id)) {
      if (db.prepare('SELECT 1 FROM items WHERE id = ? AND bulk = 1').get(item_id)) {   // Mengenartikel: Soll erhöhen statt Dublette
        db.prepare('UPDATE project_items SET qty = COALESCE(qty,1) + ? WHERE project_id = ? AND item_id = ?').run(Math.max(1, parseInt((req.body || {}).qty, 10) || 1), req.params.id, item_id);
        return res.json({ success: true, merged: true });
      }
      return res.status(409).json({ error: 'Dieser Artikel ist bereits im Projekt.' });
    }
  }
  if (case_id) {
    if (!db.prepare('SELECT 1 FROM cases WHERE id = ?').get(case_id)) return res.status(404).json({ error: 'Case nicht gefunden' });
    if (!item_id && db.prepare('SELECT 1 FROM project_items WHERE project_id = ? AND case_id = ? AND item_id IS NULL').get(req.params.id, case_id)) {
      return res.status(409).json({ error: 'Dieser Case ist bereits im Projekt.' });
    }
  }

  const id = uuidv4();
  const bq = item_id && db.prepare('SELECT 1 FROM items WHERE id = ? AND bulk = 1').get(item_id) ? Math.max(1, Math.min(99999, parseInt((req.body || {}).qty, 10) || 1)) : 1;
  db.prepare('INSERT INTO project_items (id, project_id, item_id, case_id, return_status, qty) VALUES (?, ?, ?, ?, ?, ?)').run(
    id, req.params.id, item_id || null, case_id || null, 'pending', bq
  );
  res.json({ success: true, id });
});

// Mehrere Artikel/Cases auf einmal: items = [{ item_id } | { case_id }]; Doppelte und fest Verbaute werden übersprungen
app.post('/api/projects/:id/items/bulk', (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const list = Array.isArray((req.body || {}).items) ? req.body.items.slice(0, 300) : [];
  const extra = !!(req.body || {}).extra, extraNote = String((req.body || {}).note || '').trim().slice(0, 200) || null; // Nachtrag
  let added = 0; const skipped = [];
  db.transaction(() => list.forEach(x => {
    const iid = x && x.item_id, cid = x && x.case_id;
    if (iid) {
      const it = db.prepare('SELECT name, is_fixed_installed, bulk FROM items WHERE id = ? AND deleted_at IS NULL').get(iid);
      if (!it) return;
      if (it.bulk && x.more && db.prepare("UPDATE project_items SET qty = COALESCE(qty, 1) + ?, return_status = 'pending' WHERE project_id = ? AND item_id = ?").run(Math.max(1, Math.min(99999, parseInt(x.qty, 10) || 1)), req.params.id, iid).changes) { added++; return; } // Gehört dazu: Menge aufstocken statt überspringen
      if (db.prepare('SELECT 1 FROM project_items WHERE project_id = ? AND item_id = ?').get(req.params.id, iid)) { skipped.push(`${it.name} (schon im Projekt)`); return; }
      const inCase = db.prepare('SELECT c.name FROM items i JOIN cases c ON c.id = i.case_id WHERE i.id = ? AND EXISTS (SELECT 1 FROM project_items pc WHERE pc.project_id = ? AND pc.case_id = i.case_id AND pc.item_id IS NULL)').get(iid, req.params.id);
      if (inCase) { skipped.push(`${it.name} (schon im Case „${inCase.name}“ im Projekt)`); return; }
    } else if (cid) {
      const c = db.prepare('SELECT name FROM cases WHERE id = ?').get(cid);
      if (!c) return;
      if (db.prepare('SELECT 1 FROM project_items WHERE project_id = ? AND case_id = ? AND item_id IS NULL').get(req.params.id, cid)) { skipped.push(`${c.name} (schon im Projekt)`); return; }
    } else return;
    db.prepare('INSERT INTO project_items (id, project_id, item_id, case_id, return_status, is_extra, extra_by, extra_at, extra_note, qty) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(uuidv4(), req.params.id, iid || null, iid ? null : cid, 'pending', extra ? 1 : 0, extra ? req.user.userId : null, extra ? new Date().toISOString() : null, extra ? extraNote : null,
      iid && x.qty && db.prepare('SELECT 1 FROM items WHERE id = ? AND bulk = 1').get(iid) ? Math.max(1, Math.min(99999, parseInt(x.qty, 10) || 1)) : 1);
    added++;
  }))();
  res.json({ success: true, added, skipped });
});

// ── Projekt-Einträge (seit 3.15): Notiz, Link, Material ohne QR, Dateien/Bilder ──
const PROJ_FILE_DIR = path.join(__dirname, 'public', 'uploads', 'projects');
try { fs.mkdirSync(PROJ_FILE_DIR, { recursive: true }); } catch (e) {}
const PROJ_FILE_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.txt', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.dwg', '.dxf', '.zip']);
const projFileUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024, files: 12 } });
const removeProjFile = p => { if (p && p.startsWith('/uploads/projects/')) { try { fs.unlinkSync(path.join(PROJ_FILE_DIR, path.basename(p))); } catch (e) {} } };
const projectExists = (db, id) => db.prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL').get(id);

app.post('/api/projects/:id/entries', (req, res) => {
  const db = getDb();
  if (!projectExists(db, req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const b = req.body || {};
  const kind = String(b.kind || '');
  const title = String(b.title || '').trim().slice(0, 150), body = String(b.body || '').trim().slice(0, 5000);
  let url = String(b.url || '').trim().slice(0, 1000);
  if (kind === 'note' && !body && !title && !b.blank) return res.status(400).json({ error: 'Bitte einen Text eingeben.' });
  if (kind === 'material' && !title) return res.status(400).json({ error: 'Bitte eine Bezeichnung eingeben.' });
  if (kind === 'link') {
    if (url && !/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\/\S+$/i.test(url)) return res.status(400).json({ error: 'Bitte einen gültigen Link (http/https) eingeben.' });
  }
  if (!['note', 'link', 'material'].includes(kind)) return res.status(400).json({ error: 'Unbekannte Art.' });
  const id = uuidv4();
  const assignee = kind === 'material' && b.assigned_user_id ? String(b.assigned_user_id) : null;
  if (assignee && !userExists(db, assignee)) return res.status(400).json({ error: 'Die gewählte Person existiert nicht.' });
  db.prepare('INSERT INTO project_entries (id, project_id, kind, title, body, url, qty, assigned_user_id, is_extra) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id, req.params.id, kind, title, body, kind === 'link' ? url : '', kind === 'material' ? Math.max(1, Math.min(9999, parseInt(b.qty, 10) || 1)) : 1, assignee, kind === 'material' && b.extra ? 1 : 0);
  res.json(db.prepare('SELECT * FROM project_entries WHERE id = ?').get(id));
});

app.post('/api/projects/:id/files', (req, res, next) => projFileUpload.array('files', 12)(req, res, err => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Eine Datei ist größer als 40 MB.' : err.message }) : next()), async (req, res) => {
  const db = getDb();
  if (!projectExists(db, req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const added = [], rejected = [];
  for (const f of (req.files || [])) {
    const origName = Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 150);
    const ext = path.extname(origName).toLowerCase();
    if (!PROJ_FILE_EXT.has(ext)) { rejected.push(`${origName} (Dateityp nicht erlaubt)`); continue; }
    try {
      let buf = f.buffer, outExt = ext, isImage = 0;
      const sniff = images.sniffExt(buf);
      if (sniff && ['.jpg', '.png', '.webp', '.gif'].includes(sniff) && ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) {
        const out = await images.compress(buf, sniff);
        buf = out.buf; outExt = out.ext; isImage = 1;
      } else if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic'].includes(ext)) {
        if (ext !== '.heic') { rejected.push(`${origName} (kein gültiges Bild)`); continue; }
      } else if (ext === '.pdf' && buf.slice(0, 4).toString() !== '%PDF') { rejected.push(`${origName} (kein gültiges PDF)`); continue; }
      const stored = `${uuidv4()}${outExt === '.jpeg' ? '.jpg' : outExt}`;
      fs.writeFileSync(path.join(PROJ_FILE_DIR, stored), buf);
      const id = uuidv4();
      db.prepare('INSERT INTO project_entries (id, project_id, kind, title, file_path, file_name, file_size, is_image) VALUES (?,?,?,?,?,?,?,?)')
        .run(id, req.params.id, 'file', origName.replace(/\.[^.]+$/, ''), `/uploads/projects/${stored}`, isImage && outExt !== ext ? origName.replace(/\.[^.]+$/, '') + outExt : origName, buf.length, isImage);
      added.push(id);
    } catch (e) { rejected.push(`${origName} (${e.message})`); }
  }
  res.json({ success: true, added: added.length, rejected });
});

app.put('/api/projects/:id/entries/:eid', (req, res) => {
  const db = getDb();
  const e = db.prepare('SELECT * FROM project_entries WHERE id = ? AND project_id = ?').get(req.params.eid, req.params.id);
  if (!e) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  const b = req.body || {};
  const title = b.title !== undefined ? String(b.title).trim().slice(0, 150) : e.title;
  const body = b.body !== undefined ? String(b.body).trim().slice(0, 5000) : e.body;
  let url = b.url !== undefined ? String(b.url).trim().slice(0, 1000) : e.url;
  if (e.kind === 'link') {
    if (url && !/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\/\S+$/i.test(url)) return res.status(400).json({ error: 'Bitte einen gültigen Link (http/https) eingeben.' });
  }
  if (e.kind === 'material' && !title) return res.status(400).json({ error: 'Bitte eine Bezeichnung eingeben.' });
  const qty = e.kind === 'material' && b.qty !== undefined ? Math.max(1, Math.min(9999, parseInt(b.qty, 10) || 1)) : e.qty;
  let assignee = e.assigned_user_id || null;
  if (e.kind === 'material' && b.assigned_user_id !== undefined) {
    assignee = b.assigned_user_id ? String(b.assigned_user_id) : null;
    if (assignee && !userExists(db, assignee)) return res.status(400).json({ error: 'Die gewählte Person existiert nicht.' });
  }
  db.prepare('UPDATE project_entries SET title=?, body=?, url=?, qty=?, assigned_user_id=? WHERE id=?').run(title, body, url, qty, assignee, e.id);
  res.json(db.prepare('SELECT * FROM project_entries WHERE id = ?').get(e.id));
});

// Freie Position (nicht als Artikel im System): packen, zurückbuchen oder abschließen
const ENTRY_STATES = ['open', 'out', 'returned', 'missing', 'damaged', 'used'];
function setEntryState(db, projectId, entryId, state, note, uid) {
  const e = db.prepare("SELECT * FROM project_entries WHERE id = ? AND project_id = ? AND kind = 'material'").get(entryId, projectId);
  if (!e) return false;
  const now = new Date().toISOString(), n = note !== undefined ? String(note || '').trim().slice(0, 300) || null : e.state_note;
  if (state === 'open') db.prepare('UPDATE project_entries SET state = NULL, state_note = ?, packed_at = NULL, packed_by = NULL, returned_at = NULL WHERE id = ?').run(n, e.id);
  else if (state === 'out') db.prepare("UPDATE project_entries SET state = 'out', state_note = ?, packed_at = COALESCE(packed_at, ?), packed_by = COALESCE(packed_by, ?), returned_at = NULL WHERE id = ?").run(n, now, uid || null, e.id);
  else db.prepare('UPDATE project_entries SET state = ?, state_note = ?, returned_at = ? WHERE id = ?').run(state, n, now, e.id);
  return true;
}
app.post('/api/projects/:id/entries/:eid/state', (req, res) => {
  const db = getDb(), b = req.body || {};
  if (!projectExists(db, req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  if (!ENTRY_STATES.includes(b.state)) return res.status(400).json({ error: 'Ungültiger Status' });
  if (!setEntryState(db, req.params.id, req.params.eid, b.state, b.note, req.user && (req.user.userId || req.user.id))) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  res.json({ success: true });
});

app.delete('/api/projects/:id/entries/:eid', (req, res) => {
  const db = getDb();
  const e = db.prepare('SELECT * FROM project_entries WHERE id = ? AND project_id = ?').get(req.params.eid, req.params.id);
  if (!e) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  db.prepare('DELETE FROM project_entries WHERE id = ?').run(e.id);
  removeProjFile(e.file_path);
  res.json({ success: true });
});

// :itemId darf die ID des Projekt-Eintrags, des Artikels oder des Cases sein
// (bis v2.0.1 schickte die Oberfläche die Eintrags-ID, die der Server ignorierte –
// "Entfernen" hatte deshalb keine Wirkung).
app.delete('/api/projects/:id/items/:itemId', (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM project_items WHERE project_id = ? AND (id = ? OR item_id = ? OR case_id = ?)').run(
    req.params.id, req.params.itemId, req.params.itemId, req.params.itemId
  );
  if (result.changes === 0) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  res.json({ success: true });
});

// Beim Abschließen „Zurückgegeben“ gewählt: was noch für dieses Projekt ausgebucht ist, wird auch wirklich eingebucht (seit 3.411.31)
function bookBack(db, projectId, entryId) {
  const pi = db.prepare('SELECT item_id, case_id FROM project_items WHERE id = ? AND project_id = ?').get(entryId, projectId); if (!pi) return;
  const NOTE = 'Beim Abschließen des Projekts zurückgebucht', ins = (itemId, caseId, uid) => db.prepare("INSERT INTO checkouts (id, item_id, case_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, 'return', ?, ?)").run(uuidv4(), itemId, caseId, uid, NOTE, projectId);
  if (pi.item_id) {
    const i = db.prepare('SELECT id, checked_out_by FROM items WHERE id = ? AND checked_out_project_id = ? AND checked_out_by IS NOT NULL AND COALESCE(bulk, 0) = 0').get(pi.item_id, projectId); if (!i) return;
    db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(i.id); ins(i.id, null, i.checked_out_by); markReturned(db, [i.id], null);
  } else if (pi.case_id) {
    const c = db.prepare('SELECT id, checked_out_by FROM cases WHERE id = ? AND checked_out_project_id = ? AND checked_out_by IS NOT NULL').get(pi.case_id, projectId); if (!c) return;
    const inner = db.prepare('SELECT id FROM items WHERE case_id = ? AND checked_out_by = ?').all(c.id, c.checked_out_by).map(x => x.id);
    inner.forEach(id => db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(id)); bulk.caseReturn(db, c.id, c.checked_out_by, {});
    db.prepare('UPDATE cases SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(c.id); ins(null, c.id, c.checked_out_by); markReturned(db, inner, c.id);
  }
}
app.post('/api/projects/:id/return', (req, res) => {
  const db = getDb();
  const { items_status, entries_status } = req.body || {};
  if (!Array.isArray(items_status)) return res.status(400).json({ error: 'items_status Array erforderlich' });
  const proj = db.prepare('SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Projekt nicht gefunden' });

  const allowed = ['returned', 'missing', 'damaged', 'pending'];
  const openCount = () => db.prepare("SELECT (SELECT COUNT(*) FROM project_items WHERE project_id = ? AND return_status = 'pending') + (SELECT COUNT(*) FROM project_entries WHERE project_id = ? AND kind = 'material' AND state = 'out') n").get(req.params.id, req.params.id).n;
  db.transaction(() => {
    items_status.forEach(entry => {
      const status = allowed.includes(entry.return_status) ? entry.return_status : 'returned';
      if (status !== 'pending') { try { bulk.projectClose(db, entry.id, status, req.user && (req.user.userId || req.user.id), entry.return_notes); } catch (e) { logger.warn('[Menge] Projektrückgabe: ' + e.message); } }
      db.prepare('UPDATE project_items SET return_status = ?, return_notes = ? WHERE id = ? AND project_id = ?').run(
        status, entry.return_notes || '', entry.id, req.params.id
      );
      if (status === 'returned' || status === 'damaged') bookBack(db, req.params.id, entry.id);
      if (status === 'damaged' && !db.prepare('SELECT 1 FROM items WHERE id = (SELECT item_id FROM project_items WHERE id = ?) AND bulk = 1').get(entry.id)) {
        const pi = db.prepare('SELECT item_id FROM project_items WHERE id = ? AND project_id = ?').get(entry.id, req.params.id);
        if (pi && pi.item_id) {
          repairs.report(db, pi.item_id, { note: entry.return_notes, project_id: req.params.id, user_id: req.user && (req.user.userId || req.user.id) });
        }
      }
    });
    (Array.isArray(entries_status) ? entries_status : []).forEach(x => { // freie Positionen; „Noch nicht zurück“ = bleibt unterwegs
      const st = x.state === 'pending' ? 'out' : ENTRY_STATES.includes(x.state) ? x.state : 'returned';
      setEntryState(db, req.params.id, String(x.id), st, x.note || '', req.user && (req.user.userId || req.user.id));
    });
    const open = openCount();
    if (!open) db.prepare("UPDATE projects SET status = 'completed' WHERE id = ?").run(req.params.id);
  })();
  const stillOpen = openCount();

  logger.info(`Projekt-Rückgabe durchgeführt für Projekt-ID: ${req.params.id}${stillOpen ? ' (Teilrückgabe, ' + stillOpen + ' offen)' : ''}`);
  res.json({ success: true, partial: stillOpen > 0, open: stillOpen, message: stillOpen ? `Teilrückgabe erfasst – ${stillOpen} ${stillOpen === 1 ? 'Position steht' : 'Positionen stehen'} noch aus, das Projekt bleibt offen.` : 'Projekt-Rückgabe erfolgreich erfasst!' });
});

// ─── RESERVATIONS & CALENDAR ──────────────────────────────────────────────────

app.get('/api/reservations', (req, res) => {
  const db = getDb();
  // Optional: ?item_id= / ?case_id= (nur diese) und ?from=YYYY-MM-DD (nur was an dem Tag oder später noch läuft)
  const q = { item_id: req.query.item_id ? String(req.query.item_id) : null, case_id: req.query.case_id ? String(req.query.case_id) : null, from: /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.from || '')) ? String(req.query.from) : null };
  const reservations = db.prepare(`
    SELECT r.*,
      u.name as user_name, u.avatar as user_avatar, u.profile_picture as user_profile_picture, u.color as user_color,
      i.name as item_name, i.qr_code as item_qr,
      c.name as case_name, c.qr_code as case_qr
    FROM reservations r
    LEFT JOIN users u ON r.user_id = u.id
    LEFT JOIN items i ON r.item_id = i.id
    LEFT JOIN cases c ON r.case_id = c.id
    WHERE (? IS NULL OR r.item_id = ?) AND (? IS NULL OR r.case_id = ?)
      AND (? IS NULL OR r.end_date IS NULL OR r.end_date = '' OR r.end_date >= ?)
    ORDER BY r.start_date ASC
  `).all(...[q.item_id, q.item_id, q.case_id, q.case_id, q.from, q.from]);
  if (q.item_id || q.case_id) return res.json({ reservations, projectBlocks: [] }); // am Artikel: nur dessen Vormerkungen

  const projectBlocks = db.prepare(`
    SELECT 
      'project-' || p.id as id,
      'Projekt: ' || p.name as title,
      p.start_date,
      p.end_date,
      p.description as notes,
      'project' as type
    FROM projects p
    WHERE p.status = 'active' AND p.start_date IS NOT NULL AND p.deleted_at IS NULL
  `).all();

  res.json({ reservations, projectBlocks });
});

app.post('/api/reservations', (req, res) => {
  const db = getDb();
  let { item_id, case_id, user_id, start_date, end_date, notes } = req.body || {};
  const bulkIt = item_id ? db.prepare('SELECT qty_total FROM items WHERE id = ? AND bulk = 1').get(item_id) : null;
  const rqty = bulkIt ? Math.max(1, Math.min(99999, parseInt((req.body || {}).qty, 10) || 1)) : 1;
  const title = String((req.body || {}).title || '').trim();
  if (!title) return res.status(400).json({ error: 'Titel erforderlich.' });
  const dated = !!(start_date || end_date);
  if (dated) { start_date = start_date || end_date; end_date = end_date || start_date; }
  if (dated && end_date < start_date) {
    return res.status(400).json({ error: 'Das Enddatum liegt vor dem Startdatum.' });
  }
  const finalUser = user_id || req.user.userId;
  if (!userExists(db, finalUser)) return res.status(400).json({ error: 'Unbekannter Nutzer.' });

  // Überschneidungen mit anderen Vormerkungen für denselben Artikel/Case finden
  let conflicts = [];
  if (dated && (item_id || case_id)) {
    conflicts = db.prepare(`
      SELECT r.title, r.start_date, r.end_date, u.name AS user_name
      FROM reservations r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE ((? IS NOT NULL AND r.item_id = ?) OR (? IS NOT NULL AND r.case_id = ?))
        AND r.start_date <= ? AND r.end_date >= ?
    `).all(item_id || null, item_id || null, case_id || null, case_id || null, end_date, start_date);
    if (bulkIt) {   // Menge: nur Konflikt, wenn die Summe im Zeitraum den Bestand übersteigt
      const rs = db.prepare("SELECT COALESCE(SUM(r.qty),0) n FROM reservations r WHERE r.item_id = ? AND r.start_date <= ? AND r.end_date >= ? AND r.start_date != '' AND " + require('./holds').COUNTS).get(item_id, end_date, start_date).n;
      const ps = db.prepare("SELECT COALESCE(SUM(pi.qty),0) n FROM project_items pi JOIN projects p ON p.id = pi.project_id WHERE pi.item_id = ? AND p.status = 'active' AND p.deleted_at IS NULL AND pi.return_status != 'returned' AND p.start_date IS NOT NULL AND p.start_date != '' AND p.start_date <= ? AND COALESCE(NULLIF(p.end_date,''), p.start_date) >= ?").get(item_id, end_date, start_date).n;
      if (rs + ps + rqty > (bulkIt.qty_total || 0)) conflicts = conflicts.length ? conflicts : [{ title: `Nur ${Math.max(0, (bulkIt.qty_total || 0) - rs - ps)} von ${bulkIt.qty_total || 0} frei`, start_date, end_date, user_name: '' }];
      else conflicts = [];
      const rl = (req.body || {}).location_id;   // Vormerkung für ein bestimmtes Lager: dort muss genug liegen
      if (rl != null && rl !== '') {
        const st = db.prepare('SELECT qty, defect FROM item_stock WHERE item_id = ? AND location_id = ?').get(item_id, rl) || { qty: 0, defect: 0 };
        const used = db.prepare("SELECT COALESCE(SUM(qty),0) n FROM reservations WHERE item_id = ? AND location_id = ? AND start_date <= ? AND end_date >= ? AND start_date != ''").get(item_id, rl, end_date, start_date).n;
        if (used + rqty > st.qty - st.defect) conflicts = [{ title: `Im gewählten Lager nur ${Math.max(0, st.qty - st.defect - used)} frei`, start_date, end_date, user_name: '' }].concat(conflicts);
      }
    }
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO reservations (id, title, item_id, case_id, user_id, start_date, end_date, notes, qty, location_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, title, item_id || null, case_id || null, finalUser, dated ? start_date : '', dated ? end_date : '', notes || '', rqty, bulkIt && (req.body || {}).location_id ? String(req.body.location_id) : null);

  logger.info(`Vormerkung angelegt: ${title} (${start_date} – ${end_date})`);
  res.json({ success: true, id, conflicts });
});

// ── Termine (seit 3.13): Veranstaltung mit Uhrzeit, Personen, Bemerkung; optional einem Projekt zugeordnet ──
const EVENT_SQL = `
  SELECT e.*, p.name AS project_name, p.start_date AS project_start, p.end_date AS project_end
  FROM events e
  LEFT JOIN projects p ON e.project_id = p.id AND p.deleted_at IS NULL`;

try { getDb().exec('ALTER TABLE events ADD COLUMN meet_time TEXT'); } catch (e) {}
try { getDb().exec('ALTER TABLE events ADD COLUMN official_start TEXT'); } catch (e) {} // 3.398.30: Treffen ab / offizieller Eventbeginn
try { getDb().exec('ALTER TABLE events ADD COLUMN in_feed INTEGER DEFAULT 1'); } catch (e) {} // 3.398.32: Termin im Kalender-Abo (Standard: ja)
function eventInput(db, body, res) {
  const b = body || {};
  const title = String(b.title || '').trim().slice(0, 150);
  const date = String(b.date || '').slice(0, 10);
  const t = v => { v = String(v || '').trim(); return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''; };
  const start_time = t(b.start_time), end_time = t(b.end_time), meet_time = t(b.meet_time), official_start = t(b.official_start);
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { res.status(400).json({ error: 'Titel und Datum erforderlich.' }); return null; }
  let project_id = b.project_id || null;
  if (project_id && !db.prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL').get(project_id)) {
    res.status(400).json({ error: 'Projekt nicht gefunden.' }); return null;
  }
  const kind = ['setup', 'teardown'].includes(b.kind) ? b.kind : null;
  return { title, date, start_time, end_time, meet_time, official_start, project_id, kind, in_feed: b.in_feed === 0 || b.in_feed === false || b.in_feed === '0' ? 0 : 1,
    people: String(b.people || '').trim().slice(0, 300), notes: String(b.notes || '').trim().slice(0, 2000) };
}

app.get('/api/events', (req, res) => {
  const db = getDb();
  const pid = req.query.project_id;
  const rows = pid
    ? db.prepare(EVENT_SQL + ' WHERE e.project_id = ? ORDER BY e.date, e.start_time').all(pid)
    : db.prepare(EVENT_SQL + ' ORDER BY e.date, e.start_time').all();
  res.json(rows);
});

// Liegt ein Termin außerhalb des Projekt-Zeitraums, wird der Zeitraum automatisch angepasst
function fitProjectToEvent(db, projectId, date) {
  if (!projectId) return null;
  const p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(projectId);
  if (!p) return null;
  const start = !p.start_date || date < p.start_date ? date : p.start_date;
  const end = !p.end_date || date > p.end_date ? (p.end_date && p.end_date > date ? p.end_date : date) : p.end_date;
  if (start === p.start_date && end === p.end_date) return null;
  db.prepare('UPDATE projects SET start_date = ?, end_date = ? WHERE id = ?').run(start, end, p.id);
  return { start_date: start, end_date: end };
}

app.post('/api/events', (req, res) => {
  const db = getDb();
  const d = eventInput(db, req.body, res); if (!d) return;
  const id = uuidv4();
  db.prepare('INSERT INTO events (id, project_id, title, date, start_time, end_time, people, notes, created_by, kind, meet_time, official_start, in_feed) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(id, d.project_id, d.title, d.date, d.start_time, d.end_time, d.people, d.notes, req.user.userId, d.kind, d.meet_time, d.official_start, d.in_feed);
  const extended = fitProjectToEvent(db, d.project_id, d.date);
  res.json({ ...db.prepare(EVENT_SQL + ' WHERE e.id = ?').get(id), project_extended: extended });
});

app.put('/api/events/:id', (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM events WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'Termin nicht gefunden' });
  const d = eventInput(db, req.body, res); if (!d) return;
  db.prepare('UPDATE events SET project_id=?, title=?, date=?, start_time=?, end_time=?, people=?, notes=?, meet_time=?, official_start=?, in_feed=? WHERE id=?')
    .run(d.project_id, d.title, d.date, d.start_time, d.end_time, d.people, d.notes, d.meet_time, d.official_start, d.in_feed, req.params.id);
  const extended = fitProjectToEvent(db, d.project_id, d.date);
  res.json({ ...db.prepare(EVENT_SQL + ' WHERE e.id = ?').get(req.params.id), project_extended: extended });
});

// ── iCal-Export (seit 3.14): ein Termin / eine Vormerkung / ein Projekt als .ics ──
function icsText(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
function icsFold(line) { const out = []; let l = line; while (Buffer.byteLength(l) > 74) { let n = 74; while (Buffer.byteLength(l.slice(0, n)) > 74) n--; out.push(l.slice(0, n)); l = ' ' + l.slice(n); } out.push(l); return out.join('\r\n'); }
const ICS_TZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'X-LIC-LOCATION:Europe/Berlin',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
function icsDay(d, plus = 0) { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + plus); return t.toISOString().slice(0, 10).replace(/-/g, ''); }
function icsEvent(uid, o) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.start || ''))) return null; // ungültiges Datum darf nie das ganze Abo zerstören
  if (o.end && !/^\d{4}-\d{2}-\d{2}$/.test(String(o.end))) o.end = o.start;
  for (const k of ['meetTime', 'startTime', 'endTime', 'officialStart']) if (o[k] && !/^\d{2}:\d{2}$/.test(String(o[k]))) o[k] = null;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VEVENT', `UID:${uid}@techwawi`, `DTSTAMP:${stamp}`];
  const first = o.meetTime || o.startTime || o.officialStart; // der Kalendereintrag beginnt beim Treffen, der offizielle Beginn steht in der Beschreibung
  if (o.meetTime || o.officialStart) o.description = [o.meetTime && `Treffen / anwesend ab: ${o.meetTime}`, o.officialStart && `Offizieller Beginn: ${o.officialStart}`, o.description].filter(Boolean).join('\n');
  if (first) {
    const hm = v => v.replace(':', '') + '00';
    // Ohne Endzeit dauert der Termin 2 Stunden ab Beginn (über Mitternacht hinaus am Folgetag)
    let endDay = o.start, end = o.endTime;
    const nextDay = () => new Date(new Date(o.start + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
    if (end && end < first) endDay = nextDay(); // Ende nach Mitternacht: gilt die eingetragene Endzeit am Folgetag
    else if (!end || end === first) { const m = (+first.slice(0, 2)) * 60 + (+first.slice(3, 5)) + 120; end = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); if (m >= 1440) endDay = nextDay(); }
    L.push(`DTSTART;TZID=Europe/Berlin:${icsDay(o.start)}T${hm(first)}`, `DTEND;TZID=Europe/Berlin:${icsDay(endDay)}T${hm(end)}`);
  } else {
    L.push(`DTSTART;VALUE=DATE:${icsDay(o.start)}`, `DTEND;VALUE=DATE:${icsDay(o.end || o.start, 1)}`);
  }
  L.push(`SUMMARY:${icsText(o.title)}`);
  if (o.location) L.push(`LOCATION:${icsText(o.location)}`);
  if (o.description) L.push(`DESCRIPTION:${icsText(o.description)}`);
  L.push('END:VEVENT');
  return L;
}
// events: Liste von icsEvent-Zeilen; Dateiname mit Umlauten korrekt (RFC 5987), Inhalt UTF-8
function sendIcs(res, name, events, calName) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TechWaWi//Kalender//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-TIMEZONE:Europe/Berlin'];
  if (calName) L.push(`X-WR-CALNAME:${icsText(calName)}`);
  L.push(...ICS_TZ);
  events.filter(Boolean).forEach(e => L.push(...e));
  L.push('END:VCALENDAR');
  const base = app.exportName({ scope: 'ics', art: 'Kalender ' + String(name || 'Termin'), ext: 'ics', nover: true }).name.replace(/\.ics$/, '');
  const ascii = base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^\w.-]+/g, '_') || 'termin';
  res.set({ 'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': `attachment; filename="${ascii}.ics"; filename*=UTF-8''${encodeURIComponent(base)}.ics`,
    'Access-Control-Expose-Headers': 'Content-Disposition' });
  // UTF-8-BOM: damit auch Outlook & Co. Umlaute sicher als UTF-8 erkennen
  res.send('\ufeff' + L.map(icsFold).join('\r\n') + '\r\n');
}

app.icsEvent = icsEvent; app.sendIcs = sendIcs; // für die Freigabeseite (projshare.js)
app.get('/api/events/:id/ics', (req, res) => {
  const e = getDb().prepare(EVENT_SQL + ' WHERE e.id = ?').get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Termin nicht gefunden' });
  const desc = [e.project_name && `Projekt: ${e.project_name}`, e.people && `Personen: ${e.people}`, e.notes].filter(Boolean).join('\n');
  sendIcs(res, e.title, [icsEvent('event-' + e.id, { start: e.date, startTime: e.start_time, endTime: e.end_time, meetTime: e.meet_time, officialStart: e.official_start, title: e.title, description: desc })]);
});

app.get('/api/reservations/:id/ics', (req, res) => {
  const r = getDb().prepare(`SELECT r.*, i.name AS item_name, c.name AS case_name, u.name AS user_name FROM reservations r
    LEFT JOIN items i ON r.item_id = i.id LEFT JOIN cases c ON r.case_id = c.id LEFT JOIN users u ON r.user_id = u.id WHERE r.id = ?`).get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Vormerkung nicht gefunden' });
  if (!r.start_date) return res.status(400).json({ error: 'Diese Vormerkung hat noch kein Datum.' });
  const desc = [(r.item_name || r.case_name) && `Vorgemerkt: ${r.item_name || r.case_name}`, r.user_name && `Von: ${r.user_name}`, r.notes].filter(Boolean).join('\n');
  sendIcs(res, 'Vormerkung ' + r.title, [icsEvent('res-' + r.id, { start: r.start_date, end: r.end_date, title: 'Vormerkung: ' + r.title, description: desc })]);
});

// Projekt: alle Termine des Projekts in einer Datei; ohne Termine der Projekt-Zeitraum als ganztägiger Eintrag
// Auf- und Abbau: feste Felder am Projekt, daraus entstehen automatisch Termine (Art „setup“ / „teardown“)
try { getDb().exec('ALTER TABLE events ADD COLUMN kind TEXT'); } catch (e) {}
app.post('/api/projects/:id/phases', (req, res) => {
  const db = getDb(), pid = req.params.id, b = req.body || {};
  if (!projectExists(db, pid)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const tm = v => /^\d{2}:\d{2}$/.test(v || '') ? v : null;
  const LAB = { setup: 'Aufbau', teardown: 'Abbau' };
  db.transaction(() => {
    ['setup', 'teardown'].forEach(k => {
      if (!(k in b)) return;
      const v = b[k], ex = db.prepare('SELECT id FROM events WHERE project_id = ? AND kind = ?').get(pid, k);
      if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v.date || '')) { if (ex) db.prepare('DELETE FROM events WHERE id = ?').run(ex.id); return; }
      const notes = String(v.notes || '').slice(0, 500), people = String(v.people || '').slice(0, 200);
      if (ex) db.prepare('UPDATE events SET date=?, start_time=?, end_time=?, notes=?, people=? WHERE id=?').run(v.date, tm(v.start_time), tm(v.end_time), notes, people, ex.id);
      else db.prepare('INSERT INTO events (id, project_id, title, date, start_time, end_time, people, notes, created_by, kind) VALUES (?,?,?,?,?,?,?,?,?,?)').run(uuidv4(), pid, LAB[k], v.date, tm(v.start_time), tm(v.end_time), people, notes, req.user.userId, k);
      fitProjectToEvent(db, pid, v.date);
    });
  })();
  res.json({ success: true });
});

// ── Kalender-Abo (3.398.29): persönliche Abo-Adresse, enthält die Projekte mit gesetztem Haken „Im Kalender-Abo“ ──
try { getDb().exec('ALTER TABLE projects ADD COLUMN in_calendar INTEGER DEFAULT 0'); } catch (e) {}
try { getDb().exec('CREATE TABLE IF NOT EXISTS calendar_feed (user_id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)'); } catch (e) {}
const feedUrl = (req, token) => { const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim(), host = req.get('x-forwarded-host') || req.get('host'); return { url: `${proto}://${host}/cal/${token}.ics`, webcal: `webcal://${host}/cal/${token}.ics` }; };
const feedToken = (db, uid, reset) => { let r = db.prepare('SELECT token FROM calendar_feed WHERE user_id = ?').get(uid); if (!r || reset) { const t = require('crypto').randomBytes(24).toString('hex'); db.prepare('INSERT INTO calendar_feed (user_id, token) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET token = excluded.token, created_at = CURRENT_TIMESTAMP').run(uid, t); return t; } return r.token; };
app.get('/api/calendar/feed', (req, res) => { const db = getDb(); let c = { list: [], projects: 0 }; try { c = buildFeed(db); } catch (e) {} res.json(Object.assign(feedUrl(req, feedToken(db, String(req.user.userId || req.user.id))), { projects: c.projects, events: c.list.length })); });
app.post('/api/calendar/feed/reset', (req, res) => { const db = getDb(); res.json(feedUrl(req, feedToken(db, String(req.user.userId || req.user.id), true))); });
app.put('/api/projects/:id/calendar', (req, res) => {
  const db = getDb(); if (!projectExists(db, req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  db.prepare('UPDATE projects SET in_calendar = ? WHERE id = ?').run((req.body || {}).on ? 1 : 0, req.params.id); res.json({ success: true, in_calendar: (req.body || {}).on ? 1 : 0 });
});
// Öffentlich (nur mit geheimem Schlüssel in der Adresse): Apple Kalender & Co. können sich nicht anmelden
function buildFeed(db) {
  const list = [], DM = 864e5, dn = s => Math.round(new Date(s + 'T12:00:00Z').getTime() / DM);
  const dlab = s => new Date(s + 'T00:00:00Z').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
  db.prepare("SELECT * FROM projects WHERE in_calendar = 1 AND deleted_at IS NULL AND status != 'archived'").all().forEach(p => {
    if (p.start_date) list.push(icsEvent('project-' + p.id, { start: p.start_date, end: p.end_date || p.start_date, title: p.name, description: p.description || '' }));
    const evs = db.prepare('SELECT * FROM events WHERE project_id = ? AND COALESCE(in_feed, 1) = 1 ORDER BY date, start_time').all(p.id), used = new Set();
    ['setup', 'teardown'].forEach(kind => { // aufeinanderfolgende Auf-/Abbautage als ein mehrtägiger Eintrag
      let run = null; const runs = [];
      evs.filter(e => e.kind === kind).forEach(e => { if (run && dn(e.date) - dn(run.to) <= 1) { run.to = e.date; run.evs.push(e); } else { run = { from: e.date, to: e.date, evs: [e] }; runs.push(run); } });
      runs.filter(r => new Set(r.evs.map(e => e.date)).size > 1).forEach(r => {
        r.evs.forEach(e => used.add(e.id));
        const lines = r.evs.map(e => `${dlab(e.date)}: ${e.start_time ? e.start_time + (e.end_time ? '–' + e.end_time : '') : 'ganztägig'}${e.people ? ' · ' + e.people : ''}`);
        list.push(icsEvent('run-' + r.evs[0].id, { start: r.from, end: r.to, title: `${p.name}: ${kind === 'setup' ? 'Aufbau' : 'Abbau'}`, description: [`Projekt: ${p.name}`, ...lines].join('\n') }));
      });
    });
    evs.filter(e => !used.has(e.id)).forEach(e => list.push(icsEvent('event-' + e.id, { start: e.date, startTime: e.start_time, endTime: e.end_time, meetTime: e.meet_time, officialStart: e.official_start, title: `${p.name}: ${e.title}`, description: [`Projekt: ${p.name}`, e.people && `Personen: ${e.people}`, e.notes].filter(Boolean).join('\n') })));
  });
  const projects = db.prepare("SELECT COUNT(*) n FROM projects WHERE in_calendar = 1 AND deleted_at IS NULL AND status != 'archived'").get().n;
  return { list: list.filter(Boolean), projects };
}
app.get(/^\/cal\/([a-f0-9]{48})\.ics$/, (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM calendar_feed WHERE token = ?').get(req.params[0])) return res.status(404).type('text/plain').send('Nicht gefunden');
  let list; try { list = buildFeed(db).list; } catch (e) { console.error('Kalender-Abo:', e); return res.status(500).type('text/plain').send('Fehler'); }
  // Reihenfolge nach RFC 5545: erst Kalender-Eigenschaften, dann Komponenten (VTIMEZONE, VEVENT)
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TechWaWi//Kalender//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:TechWaWi Projekte', 'X-WR-TIMEZONE:Europe/Berlin', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...ICS_TZ];
  list.forEach(e => L.push(...e)); L.push('END:VCALENDAR');
  res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="techwawi.ics"', 'Cache-Control': 'no-cache' }); res.send(L.map(icsFold).join('\r\n') + '\r\n');
});

// Gesamt-iCal: alle Termine, Vormerkungen und Projekte ohne eigene Termine in einer Datei
app.get('/api/calendar/ics', (req, res) => {
  const db = getDb(), list = [];
  db.prepare('SELECT e.*, p.name AS pname FROM events e LEFT JOIN projects p ON p.id = e.project_id AND p.deleted_at IS NULL ORDER BY e.date').all().forEach(e => list.push(icsEvent('event-' + e.id, { start: e.date, startTime: e.start_time, endTime: e.end_time, meetTime: e.meet_time, officialStart: e.official_start, title: e.pname ? `${e.pname}: ${e.title}` : e.title, description: [e.pname && `Projekt: ${e.pname}`, e.people && `Personen: ${e.people}`, e.notes].filter(Boolean).join('\n') })));
  db.prepare("SELECT * FROM projects WHERE deleted_at IS NULL AND status = 'active' AND start_date IS NOT NULL AND start_date != '' AND id NOT IN (SELECT project_id FROM events WHERE project_id IS NOT NULL)").all().forEach(p => list.push(icsEvent('project-' + p.id, { start: p.start_date, end: p.end_date || p.start_date, title: p.name, description: p.description })));
  db.prepare("SELECT * FROM reservations WHERE start_date IS NOT NULL AND start_date != '' AND item_id IS NULL AND case_id IS NULL").all().forEach(r => list.push(icsEvent('res-' + r.id, { start: r.start_date, end: r.end_date, title: 'Vormerkung: ' + r.title, description: r.notes })));
  if (!list.length) return res.status(400).json({ error: 'Es gibt noch keine Termine.' });
  sendIcs(res, 'TechWaWi-Kalender', list, 'TechWaWi');
});

app.get('/api/projects/:id/ics', (req, res) => {
  const db = getDb();
  const p = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Projekt nicht gefunden' });
  const evs = db.prepare('SELECT * FROM events WHERE project_id = ? ORDER BY date, start_time').all(p.id);
  let list = evs.map(e => icsEvent('event-' + e.id, { start: e.date, startTime: e.start_time, endTime: e.end_time, meetTime: e.meet_time, officialStart: e.official_start, title: `${p.name}: ${e.title}`,
    description: [`Projekt: ${p.name}`, e.people && `Personen: ${e.people}`, e.notes].filter(Boolean).join('\n') }));
  if (!list.length) {
    if (!p.start_date) return res.status(400).json({ error: 'Das Projekt hat weder Termine noch einen Zeitraum.' });
    list = [icsEvent('project-' + p.id, { start: p.start_date, end: p.end_date || p.start_date, title: p.name, description: p.description })];
  }
  sendIcs(res, p.name, list, p.name);
});

app.delete('/api/events/:id', (req, res) => {
  const r = getDb().prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  if (r.changes === 0) return res.status(404).json({ error: 'Termin nicht gefunden' });
  res.json({ success: true });
});

app.delete('/api/reservations/:id', (req, res) => {
  const db = getDb();
  const result = db.prepare('DELETE FROM reservations WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Vormerkung nicht gefunden' });
  res.json({ success: true });
});

app.post('/api/items/:id/checkout', (req, res) => {
  const db = getDb();
  const { user_id, emergency } = req.body || {};
  let notes = (req.body || {}).notes;
  if (!user_id) return res.status(400).json({ error: 'Bitte wähle aus, wer den Artikel ausleiht.' });
  if (!userExists(db, user_id)) return res.status(400).json({ error: 'Unbekannter Nutzer.' });

  const item = db.prepare(`SELECT i.*, loc.name AS location_name, uc.name AS contact_name FROM items i
    LEFT JOIN locations loc ON loc.id = i.location_id LEFT JOIN users uc ON uc.id = i.installed_contact_id WHERE i.id = ? AND i.deleted_at IS NULL`).get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  if (item.is_fixed_installed === 1) {
    // Fest verbaut: nur als Notfall-Entnahme mit Grund; der Ansprechpartner steht im Verlauf
    const where = [item.location_name, item.installed_location].filter(Boolean).join(', ') || 'ohne Standortangabe';
    if (!emergency) return res.status(400).json({ error: `Dieser Artikel ist fest verbaut (${where}${item.contact_name ? ', Ansprechpartner ' + item.contact_name : ''}). Nur als Notfall-Entnahme möglich.` });
    if (String(notes || '').trim().length < 3) return res.status(400).json({ error: 'Bitte den Grund für die Notfall-Entnahme angeben.' });
    notes = `Notfall-Entnahme aus festem Einbau (${where}${item.contact_name ? ', Ansprechpartner ' + item.contact_name : ''}): ${String(notes).trim()}`;
    logger.warn(`Notfall-Entnahme "${item.name}" (${where})`);
  }
  if (item.bulk) return res.status(400).json({ error: 'Das ist ein Mengenartikel. Bitte über „Ausgeben“ mit Menge buchen.' });
  if (item.checked_out_by) return res.status(400).json({ error: 'Dieser Artikel ist bereits ausgeliehen.' });
  const project = (req.body || {}).project_id ? db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.body.project_id) : null;
  let gate = null;
  if (project) {
    gate = projectPackGate(db, project, item, null, !!req.body.add_extra, user_id);
    if (gate.ask) return res.status(409).json({ error: `NACHTRAG: Steht nicht auf der Packliste von „${project.name}“.` });
  }
  const lateCk = lateChecks(db, [item.id]); // abgelaufene Prüfung: ebenfalls einmal bestätigen
  if (lateCk.length && !req.body.confirm_defect) { const r = item.condition === 'defekt' ? db.prepare("SELECT text FROM repairs WHERE item_id = ? AND status IN ('open','repair')").get(item.id) : null; return res.status(409).json({ error: `DEFEKT: ${item.name}`, defect: [...(item.condition === 'defekt' ? [{ name: item.name, text: (r && r.text) || '' }] : []), ...lateCk] }); }
  if (lateCk.length) notes = [notes, 'Trotz überfälliger Prüfung ausgebucht'].filter(Boolean).join(' · ');
  // Defektes geht nicht versehentlich raus: einmal bestätigen (z. B. auf dem Weg zur Reparatur)
  if (item.condition === 'defekt') {
    if (!req.body.confirm_defect) { const r = db.prepare("SELECT text FROM repairs WHERE item_id = ? AND status IN ('open','repair')").get(item.id); return res.status(409).json({ error: `DEFEKT: ${item.name}`, defect: [{ name: item.name, text: (r && r.text) || '' }] }); }
    notes = [notes, 'Trotz Defekt ausgebucht'].filter(Boolean).join(' · ');
  }

  db.transaction(() => {
    db.prepare('UPDATE items SET checked_out_by = ?, checked_out_at = ? WHERE id = ?').run(
      user_id, new Date().toISOString(), req.params.id
    );
    db.prepare('INSERT INTO checkouts (id, item_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(
      uuidv4(), req.params.id, user_id, 'checkout', notes || '', project ? project.id : null
    );
    if (project) markPacked(db, project.id, gate.entry, [req.params.id], null, user_id);
  })();
  res.json({ success: true });
});

app.post('/api/items/:id/return', (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Artikel nicht gefunden' });
  if (item.bulk) return res.status(400).json({ error: 'Das ist ein Mengenartikel. Bitte über „Zurück“ mit Menge buchen.' });
  if (!item.checked_out_by) return res.status(400).json({ error: 'Dieser Artikel ist gerade nicht ausgeliehen.' });

  const userId = item.checked_out_by;
  const b = req.body || {};
  let lost = [];
  db.transaction(() => {
    lost = applyPartsCheck(db, 'item_id = ?', [req.params.id], b.missing_parts);
    db.prepare('UPDATE items SET checked_out_by = NULL, checked_out_at = NULL WHERE id = ?').run(req.params.id);
    db.prepare('INSERT INTO checkouts (id, item_id, user_id, action, notes, project_id) VALUES (?, ?, ?, ?, ?, ?)').run(
      uuidv4(), req.params.id, userId, 'return', returnNote(b.notes, lost), item.checked_out_project_id || null
    );
    if (item.checked_out_project_id) markReturned(db, [req.params.id], null);
  })();
  if (lost.length) logger.warn(`Rückgabe "${item.name}": fehlt ${lost.join(', ')}`);
  res.json({ success: true, missing: lost });
});

// ─── RESOLVE QR CODE ──────────────────────────────────────────────────────────

app.get('/api/resolve/:qrCode', (req, res) => {
  const db = getDb();
  const qr = req.params.qrCode;

  const item = db.prepare('SELECT id FROM items WHERE qr_code = ? AND deleted_at IS NULL').get(qr);
  if (item) return res.json({ type: 'item', id: item.id });

  const c = db.prepare('SELECT id FROM cases WHERE qr_code = ?').get(qr);
  if (c) return res.json({ type: 'case', id: c.id });

  const lm = /^LOCATION-(.+)$/.exec(qr);
  if (lm && db.prepare('SELECT 1 FROM locations WHERE id = ?').get(lm[1])) return res.json({ type: 'location', id: lm[1] });
  const km = /^KBOX-(.+)$/.exec(qr);
  if (km && db.prepare('SELECT 1 FROM cable_boxes WHERE id = ? AND archived = 0').get(km[1])) return res.json({ type: 'cablebox', id: km[1] });

  res.status(404).json({ error: 'QR-Code nicht gefunden' });
});

// ─── QR CODE IMAGE ────────────────────────────────────────────────────────────

// Lager-QR-Codes enthalten einen Link zur Lager-Station, damit auch die normale Handy-Kamera sie öffnet
function qrPayload(code, req) {
  const kb = /^KBOX-(.+)$/.exec(code);
  const m = /^LOCATION-(.+)$/.exec(code) || kb;
  if (!m) return code;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol).split(',')[0].trim();
  return kb ? `${proto}://${req.get('host')}/cables.html?box=${encodeURIComponent(m[1])}` : `${proto}://${req.get('host')}/station.html?loc=${encodeURIComponent(m[1])}`;
}
app.get('/api/qr/:qrCode', async (req, res) => {
  try {
    const svg = await QRCode.toString(qrPayload(req.params.qrCode, req), { type: 'svg', width: 300, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// QR-Code als Modul-Matrix (für den Direktdruck auf Etikettendrucker: punktgenau statt skaliertem Bild)
app.get('/api/qr/:qrCode/matrix', (req, res) => {
  try {
    const q = QRCode.create(qrPayload(req.params.qrCode, req), { errorCorrectionLevel: 'M' });
    res.json({ size: q.modules.size, data: Array.from(q.modules.data, b => (b ? '1' : '0')).join('') });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get('/api/qr/:qrCode/png', async (req, res) => {
  try {
    const buf = await QRCode.toBuffer(qrPayload(req.params.qrCode, req), { width: 300, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } });
    res.setHeader('Content-Type', 'image/png');
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── HISTORY ──────────────────────────────────────────────────────────────────

// Gesamtverlauf: Ausleihen/Rückgaben, Kabelbewegungen, Änderungen an Artikeln/Cases/Kabeln und Notizen – alles in einer Liste.
// Filter: user (wer), type (ausleihe | aenderung | kabel | notiz), q (Suche im Namen und in Details). Anzeige: höchstens die letzten 1000 Einträge.
app.get('/api/history', (req, res) => {
  const db = getDb();
  require('./activity').ensure(db);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 100));
  const offset = Math.max(0, Math.min(1000 - 1, parseInt(req.query.offset, 10) || 0));
  const cap = Math.max(0, 1000 - offset);
  const where = []; const args = [];
  if (req.query.user) { where.push('h.actor_id = ?'); args.push(String(req.query.user)); }
  if (req.query.type) { where.push('h.kind = ?'); args.push(String(req.query.type)); }
  if (req.query.action) { where.push("(h.kind || ':' || h.action) = ?"); args.push(String(req.query.action)); }
  if (req.query.proj) { where.push('h.project_id = ?'); args.push(String(req.query.proj)); }
  // Von/Bis (Datum, inklusiv)
  const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
  if (day(req.query.from)) { where.push('date(h.at) >= ?'); args.push(day(req.query.from)); }
  if (day(req.query.to)) { where.push('date(h.at) <= ?'); args.push(day(req.query.to)); }
  // Suche: jedes Wort muss irgendwo vorkommen (Name, Notiz, Projekt, Person, Kiste, Art)
  const terms = String(req.query.q || '').trim().split(/\s+/).filter(Boolean).slice(0, 6);
  terms.forEach(t => {
    const like = '%' + t + '%';
    where.push('(h.name LIKE ? OR h.detail LIKE ? OR p.name LIKE ? OR u.name LIKE ? OR cat.name LIKE ?)');
    args.push(like, like, like, like, like);
  });
  const U = `
    SELECT 'ausleihe' AS kind, ch.created_at AS at, ch.user_id AS actor_id, ch.action AS action,
      COALESCE(i.name, c.name, 'Gelöschter Eintrag') AS name, ch.notes AS detail,
      ch.item_id AS item_id, ch.case_id AS case_id, NULL AS cable_id, NULL AS box_id,
      ch.project_id AS project_id, ch.id AS src_id
    FROM checkouts ch LEFT JOIN items i ON ch.item_id = i.id LEFT JOIN cases c ON ch.case_id = c.id
    UNION ALL
    SELECT 'kabel', m.created_at, m.user_id, m.action,
      COALESCE(ci.kind || CASE WHEN ci.variant IS NOT NULL AND ci.variant != '' THEN ' ' || ci.variant ELSE '' END, 'Kabel') || CASE WHEN ci.length_m IS NOT NULL THEN ' · ' || ci.length_m || ' m' ELSE '' END,
      'Menge ' || m.qty || COALESCE(' · ' || b.name, '') || COALESCE(' · ' || u.name, '') || COALESCE(' · ' || m.note, ''),
      NULL, NULL, m.item_id, m.box_id, m.project_id, m.id
    FROM cable_moves m LEFT JOIN cable_items ci ON ci.id = m.item_id LEFT JOIN cable_boxes b ON b.id = m.box_id LEFT JOIN users u ON u.id = m.holder_id
    UNION ALL
    SELECT 'aenderung', a.created_at, a.user_id, a.action, a.entity_name, a.detail,
      CASE WHEN a.entity_type = 'Artikel' THEN a.entity_id END, CASE WHEN a.entity_type = 'Case' THEN a.entity_id END,
      CASE WHEN a.entity_type = 'Kabel' THEN a.entity_id END, CASE WHEN a.entity_type = 'Kiste' THEN a.entity_id END, NULL, a.id
    FROM activity_log a
    UNION ALL
    SELECT 'notiz', cl.created_at, cl.user_id, 'Notiz', COALESCE(i.name, c.name, 'Eintrag'), cl.text,
      cl.item_id, cl.case_id, NULL, NULL, NULL, cl.id
    FROM change_log cl LEFT JOIN items i ON cl.item_id = i.id LEFT JOIN cases c ON cl.case_id = c.id`;
  // Ohne Filter reichen je Quelle die neuesten Einträge: erst begrenzen, dann zusammenführen (sonst sortiert SQLite den ganzen Verlauf)
  const pre = where.length ? 0 : Math.min(1000, offset + limit);
  const union = pre ? U.split(/\n\s*UNION ALL\n/).map(b => { const dc = (b.match(/^\s*SELECT\s+(?:'[^']*'\s+AS\s+kind,\s*|'[^']*',\s*)([a-z]+\.created_at)/) || [])[1]; return dc ? `SELECT * FROM (${b} ORDER BY ${dc} DESC, ${dc.split('.')[0]}.id DESC LIMIT ${pre})` : b; }).join('\n UNION ALL \n') : U;
  const sql = `SELECT h.*, u.name AS user_name, u.color AS user_color, u.avatar AS user_avatar, u.profile_picture AS user_profile_picture,
      p.name AS project_name, cat.icon AS category_icon, i2.qr_code AS item_qr, c2.qr_code AS case_qr
    FROM (${union}) h
    LEFT JOIN users u ON u.id = h.actor_id
    LEFT JOIN projects p ON p.id = h.project_id
    LEFT JOIN items i2 ON i2.id = h.item_id LEFT JOIN categories cat ON cat.id = i2.category_id
    LEFT JOIN cases c2 ON c2.id = h.case_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY h.at DESC, h.src_id DESC LIMIT ? OFFSET ?`; // feste Reihenfolge auch bei gleicher Uhrzeit (sonst springen Einträge beim Blättern)
  const rows = db.prepare(sql).all(...args, Math.min(limit, cap), offset);
  res.json(rows.map(r => ({ ...r, user_id: r.actor_id, created_at: r.at })));
});

// ─── STATS ────────────────────────────────────────────────────────────────────

app.get('/api/stats', (req, res) => {
  const db = getDb();
  const totalItems = db.prepare('SELECT (SELECT COUNT(*) FROM items WHERE deleted_at IS NULL AND COALESCE(bulk,0) = 0) + (SELECT COALESCE(SUM(qty_total), 0) FROM items WHERE bulk = 1 AND deleted_at IS NULL) as c').get().c;
  const checkedOut = db.prepare('SELECT (SELECT COUNT(*) FROM items WHERE checked_out_by IS NOT NULL AND deleted_at IS NULL) + (SELECT COALESCE(SUM(qty_out), 0) FROM items WHERE bulk = 1 AND deleted_at IS NULL) AS c').get().c;
  const available = db.prepare('SELECT (SELECT COUNT(*) FROM items WHERE checked_out_by IS NULL AND COALESCE(bulk,0) = 0 AND (is_fixed_installed = 0 OR is_fixed_installed IS NULL) AND deleted_at IS NULL) + (SELECT COALESCE(SUM(MAX(0, qty_total - qty_out - qty_defect)), 0) FROM items WHERE bulk = 1 AND deleted_at IS NULL) AS c').get().c;
  const fixedInstalled = db.prepare('SELECT COUNT(*) as c FROM items WHERE is_fixed_installed = 1 AND deleted_at IS NULL').get().c;
  const totalCases = db.prepare('SELECT COUNT(*) as c FROM cases').get().c;
  const casesOut = db.prepare('SELECT COUNT(*) as c FROM cases WHERE checked_out_by IS NOT NULL').get().c;
  const activeProjects = db.prepare("SELECT COUNT(*) as c FROM projects WHERE status = 'active' AND deleted_at IS NULL").get().c;
  const totalLocations = db.prepare('SELECT COUNT(*) as c FROM locations').get().c;

  const byUser = db.prepare(`
    SELECT u.id, u.name, u.color, u.avatar, u.profile_picture,
      (SELECT COUNT(*) FROM items WHERE checked_out_by = u.id AND deleted_at IS NULL) as item_count,
      (SELECT COUNT(*) FROM cases WHERE checked_out_by = u.id) as case_count
    FROM users u
  `).all();

  res.json({ totalItems, checkedOut, available, fixedInstalled, totalCases, casesOut, activeProjects, totalLocations, byUser });
});

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
// Alles für die Übersicht in einer Anfrage

app.get('/api/dashboard', (req, res) => {
  const db = getDb();
  const uid = req.user.userId;
  const one = (sql, ...p) => db.prepare(sql).get(...p).c;

  const stats = {
    totalItems: one('SELECT (SELECT COUNT(*) FROM items WHERE deleted_at IS NULL AND COALESCE(bulk,0) = 0) + (SELECT COALESCE(SUM(qty_total), 0) FROM items WHERE bulk = 1 AND deleted_at IS NULL) c'), // Mengenartikel zählen mit ihren Stücken (sonst „102 % verfügbar“)
    available: one('SELECT (SELECT COUNT(*) FROM items WHERE deleted_at IS NULL AND checked_out_by IS NULL AND COALESCE(bulk,0) = 0 AND (is_fixed_installed = 0 OR is_fixed_installed IS NULL)) + (SELECT COALESCE(SUM(MAX(0, qty_total - qty_out - qty_defect)), 0) FROM items WHERE bulk = 1 AND deleted_at IS NULL) c'),
    checkedOut: one('SELECT (SELECT COUNT(*) FROM items WHERE deleted_at IS NULL AND checked_out_by IS NOT NULL) + (SELECT COALESCE(SUM(qty_out), 0) FROM items WHERE bulk = 1 AND deleted_at IS NULL) c'),
    fixedInstalled: one('SELECT COUNT(*) c FROM items WHERE deleted_at IS NULL AND is_fixed_installed = 1'),
    defective: one("SELECT COUNT(*) c FROM items WHERE deleted_at IS NULL AND condition = 'defekt'"),
    totalCases: one('SELECT COUNT(*) c FROM cases'),
    casesOut: one('SELECT COUNT(*) c FROM cases WHERE checked_out_by IS NOT NULL'),
    activeProjects: one("SELECT COUNT(*) c FROM projects WHERE status = 'active' AND deleted_at IS NULL AND start_date <= date('now', 'localtime') AND COALESCE(end_date, start_date) >= date('now', 'localtime')"),
    soonProjects: one("SELECT COUNT(*) c FROM projects WHERE status = 'active' AND deleted_at IS NULL AND start_date > date('now', 'localtime')")
  };

  const myItems = db.prepare(`
    SELECT i.id, i.name, i.checked_out_at, i.image_path, i.case_id, cat.icon AS category_icon, c.name AS case_name
    FROM items i
    LEFT JOIN categories cat ON cat.id = i.category_id
    LEFT JOIN cases c ON c.id = i.case_id
    WHERE i.deleted_at IS NULL AND i.checked_out_by = ?
    ORDER BY i.checked_out_at ASC
  `).all(uid);
  const myCases = db.prepare(`
    SELECT c.id, c.name, c.icon, c.color, c.checked_out_at,
      (SELECT COUNT(*) FROM items WHERE case_id = c.id AND deleted_at IS NULL) AS item_count
    FROM cases c WHERE c.checked_out_by = ? ORDER BY c.checked_out_at ASC
  `).all(uid);

  // Die nächsten Termine, egal wie weit weg (Kalender-Termine + datierte Vormerkungen), nach Tag sortiert
  const agenda = [
    ...db.prepare(`
      SELECT 'event' AS type, e.id, e.title, e.date AS day, e.start_time, e.end_time, e.people,
        e.project_id, p.name AS project_name
      FROM events e LEFT JOIN projects p ON p.id = e.project_id AND p.deleted_at IS NULL
      WHERE e.date >= date('now', 'localtime') 
    `).all(),
    ...db.prepare(`
      SELECT 'reservation' AS type, r.id, r.title, MAX(r.start_date, date('now', 'localtime')) AS day, r.start_date, r.end_date,
        COALESCE(i.name, c.name) AS target, u.name AS user_name
      FROM reservations r
      LEFT JOIN items i ON i.id = r.item_id
      LEFT JOIN cases c ON c.id = r.case_id
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.start_date != '' AND r.end_date >= date('now', 'localtime') AND r.item_id IS NULL AND r.case_id IS NULL
    `).all()
  ].sort((a, b) => String(a.day).localeCompare(String(b.day)) || String(a.start_time || '').localeCompare(String(b.start_time || ''))).slice(0, 10);

  // Laufende und bald startende Projekte mit Rückgabe-Fortschritt
  const projects = db.prepare(`
    SELECT p.id, p.name, p.start_date, p.end_date,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) AS total_items,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND return_status = 'returned') AS returned_items,
      (SELECT COUNT(*) FROM events WHERE project_id = p.id) AS event_count
    FROM projects p
    WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.start_date IS NOT NULL
      AND COALESCE(p.end_date, p.start_date) >= date('now', 'localtime')
    ORDER BY p.start_date ASC LIMIT 8
  `).all();
  // Alle Projekte zum Anheften auf der Übersicht (einzelne Projekt-Karten)
  const projectAll = db.prepare(`
    SELECT p.id, p.name, p.description, p.start_date, p.end_date, p.status,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) AS total_items,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND return_status = 'returned') AS returned_items,
      (SELECT COUNT(*) FROM events WHERE project_id = p.id) AS event_count
    FROM projects p WHERE p.deleted_at IS NULL
    ORDER BY CASE WHEN p.status = 'active' THEN 0 ELSE 1 END, COALESCE(p.end_date, p.start_date, '9999') DESC LIMIT 80
  `).all();
  // Beendete Projekte, bei denen noch Equipment nicht zurückgemeldet ist
  const endedOpen = db.prepare(`
    SELECT p.id, p.name, p.end_date,
      (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) - (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND return_status = 'returned') AS open_items
    FROM projects p
    WHERE p.deleted_at IS NULL AND p.status = 'active' AND COALESCE(p.end_date, p.start_date) < date('now', 'localtime')
    GROUP BY p.id HAVING open_items > 0 ORDER BY p.end_date DESC LIMIT 6
  `).all();

  const defective = db.prepare(`
    SELECT i.id, i.name, cat.icon AS category_icon FROM items i
    LEFT JOIN categories cat ON cat.id = i.category_id
    WHERE i.deleted_at IS NULL AND i.condition = 'defekt' ORDER BY i.name COLLATE NOCASE LIMIT 6
  `).all();
  const overdue = db.prepare(`
    SELECT i.id, i.name, i.checked_out_at, u.name AS user_name, u.avatar AS user_avatar, u.color AS user_color, u.profile_picture AS user_profile_picture
    FROM items i JOIN users u ON u.id = i.checked_out_by
    WHERE i.deleted_at IS NULL AND i.checked_out_at < ?
    ORDER BY i.checked_out_at ASC LIMIT 6
  `).all(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString());
  let lateChecksN = 0; try { lateChecksN = checks.list(db).filter(r => r.state === 'late').length; } catch (e) { /* nur Hinweis */ }
  const pendingSpecs = one("SELECT COUNT(*) c FROM spec_suggestions s JOIN items i ON i.id = s.item_id WHERE s.status = 'pending' AND i.deleted_at IS NULL");

  const byCategory = db.prepare(`
    SELECT COALESCE(cat.name, 'Ohne Kategorie') AS name, cat.color, cat.icon, COUNT(*) AS count,
      SUM(CASE WHEN i.checked_out_by IS NOT NULL THEN 1 ELSE 0 END) AS out
    FROM items i
    LEFT JOIN categories sub ON sub.id = i.category_id
    LEFT JOIN categories cat ON cat.id = COALESCE(sub.parent_id, sub.id)
    WHERE i.deleted_at IS NULL
    GROUP BY cat.id ORDER BY count DESC LIMIT 8
  `).all();

  const byUser = db.prepare(`
    SELECT u.id, u.name, u.color, u.avatar, u.profile_picture,
      (SELECT COUNT(*) FROM items WHERE checked_out_by = u.id AND deleted_at IS NULL) AS item_count,
      (SELECT COUNT(*) FROM cases WHERE checked_out_by = u.id) AS case_count
    FROM users u ORDER BY u.name COLLATE NOCASE
  `).all();

  const recent = db.prepare(`
    SELECT ch.id, ch.action, ch.created_at, ch.item_id, ch.case_id,
      u.name AS user_name, u.color AS user_color, u.avatar AS user_avatar, u.profile_picture AS user_profile_picture,
      i.name AS item_name, c.name AS case_name, cat.icon AS category_icon
    FROM checkouts ch
    LEFT JOIN users u ON ch.user_id = u.id
    LEFT JOIN items i ON ch.item_id = i.id
    LEFT JOIN cases c ON ch.case_id = c.id
    LEFT JOIN categories cat ON i.category_id = cat.id
    ORDER BY ch.created_at DESC LIMIT 10
  `).all();

  // ─── Zusätzliche Daten für personalisierbare Widgets (seit 3.57) ───
  const today = new Date().toLocaleDateString('sv-SE');
  const in7 = new Date(Date.now() + 7 * 86400000).toLocaleDateString('sv-SE');
  const safe = (f, d) => { try { return f(); } catch (e) { return d; } };
  Object.assign(stats, {
    casesTotal: stats.totalCases,
    external: safe(() => one('SELECT COUNT(*) c FROM items WHERE deleted_at IS NULL AND is_external = 1'), 0),
    myOut: myItems.filter(i => !myCases.some(c => c.id === i.case_id)).length + myCases.length,
    reservationsActive: safe(() => one("SELECT COUNT(*) c FROM reservations WHERE start_date != '' AND start_date <= ? AND end_date >= ?", today, today), 0),
    eventsWeek: safe(() => one('SELECT COUNT(*) c FROM events WHERE date >= ? AND date <= ?', today, in7), 0),
    openTickets: safe(() => one("SELECT COUNT(*) c FROM feedback_items WHERE COALESCE(status, 'open') NOT IN ('done', 'idea')"), 0),
    myTickets: safe(() => one("SELECT COUNT(*) c FROM feedback_items WHERE COALESCE(status, 'open') NOT IN ('done', 'idea') AND assigned_to = ?", uid), 0),
    overdueCount: safe(() => one('SELECT COUNT(*) c FROM items WHERE deleted_at IS NULL AND checked_out_at < ?', new Date(Date.now() - 14 * 86400000).toISOString()), 0),
    newThisMonth: safe(() => one("SELECT COUNT(*) c FROM items WHERE deleted_at IS NULL AND created_at >= date('now', 'start of month')"), 0),
    locations: safe(() => one('SELECT COUNT(*) c FROM locations'), 0)
  });
  const tickets = safe(() => db.prepare(`SELECT id, number, text, priority, status, assigned_to FROM feedback_items
    WHERE COALESCE(status, 'open') NOT IN ('done', 'idea') ORDER BY (assigned_to = ?) DESC, COALESCE(priority, 1) DESC, number DESC LIMIT 12`).all(uid), []);
  // Mehrere Einzel-Vormerkungen mit demselben Starttag erscheinen als eine Zeile „Ausleihe · 5 Artikel“
  const reservations = safe(() => {
    const rows = db.prepare(`
      SELECT r.id, r.title, r.start_date, r.end_date, COALESCE(i.name, c.name) AS target, u.name AS user_name
      FROM reservations r LEFT JOIN items i ON i.id = r.item_id LEFT JOIN cases c ON c.id = r.case_id LEFT JOIN users u ON u.id = r.user_id
      WHERE r.start_date != '' AND r.end_date >= ? ORDER BY r.start_date, r.title LIMIT 400`).all(today);
    const g = new Map();
    rows.forEach(r => { const k = r.start_date; const x = g.get(k); if (x) { x.n++; if (r.end_date > x.end_date) x.end_date = r.end_date; } else g.set(k, { ...r, n: 1 }); });
    return [...g.values()].map(x => x.n > 1 ? { ...x, title: 'Ausleihe', user_name: null, target: x.n + ' Artikel' } : x).slice(0, 12);
  }, []);
  const newItems = db.prepare(`
    SELECT i.id, i.name, i.image_path, i.created_at, cat.icon AS category_icon FROM items i LEFT JOIN categories cat ON cat.id = i.category_id
    WHERE i.deleted_at IS NULL ORDER BY i.created_at DESC LIMIT 12`).all();
  const byLocation = safe(() => db.prepare(`
    SELECT l.id, l.name, COUNT(i.id) AS count, SUM(CASE WHEN i.checked_out_by IS NOT NULL THEN 1 ELSE 0 END) AS out
    FROM locations l LEFT JOIN items i ON i.location_id = l.id AND i.deleted_at IS NULL
    GROUP BY l.id ORDER BY count DESC LIMIT 8`).all(), []);
  const defectiveList = db.prepare(`
    SELECT i.id, i.name, i.image_path, cat.icon AS category_icon FROM items i LEFT JOIN categories cat ON cat.id = i.category_id
    WHERE i.deleted_at IS NULL AND i.condition = 'defekt' ORDER BY i.name COLLATE NOCASE LIMIT 12`).all();
  let filesDash = null;
  if (dashFilesOk(req)) filesDash = safe(() => {
    const vis = "deleted_at IS NULL AND (owner_id IS NULL OR owner_id = ?)", g = (sql, ...p) => db.prepare(sql).get(...p);
    const team = g("SELECT COUNT(*) n, COALESCE(SUM(size),0) b FROM files WHERE deleted_at IS NULL AND owner_id IS NULL"), mine = g("SELECT COUNT(*) n, COALESCE(SUM(size),0) b FROM files WHERE deleted_at IS NULL AND owner_id = ?", uid);
    const q = g('SELECT files_quota FROM users WHERE id = ?', uid), used = g('SELECT COALESCE(SUM(size),0) b FROM files WHERE owner_id = ?', uid).b;
    return { team: team.n, mine: mine.n, bytes: team.b + mine.b, myBytes: used, quota: q && q.files_quota != null ? q.files_quota : 2147483648, week: g("SELECT COUNT(*) n FROM files WHERE " + vis + " AND created_at >= datetime('now','-7 days')", uid).n, links: g("SELECT COUNT(*) n FROM file_shares WHERE expires_at IS NULL OR expires_at > datetime('now')").n };
  }, null);
  let billing = null;
  if (dashMoneyOk(req)) {
    billing = safe(() => {
      const month = today.slice(0, 7), year = today.slice(0, 4);
      const finalInv = "type IN ('invoice','cancellation') AND status != 'draft'";
      const open = db.prepare(`SELECT d.id, d.number, d.due_date, d.customer_snapshot_json,
          d.gross_cents - COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.document_id = d.id), 0) AS open_cents
        FROM documents d WHERE d.type = 'invoice' AND d.status = 'final' AND d.cancelled_by_document_id IS NULL`).all()
        .filter(r => r.open_cents > 0)
        .map(r => { let cn = ''; try { const c = JSON.parse(r.customer_snapshot_json || '{}'); cn = c.kind === 'privat' ? [c.first_name, c.last_name].filter(Boolean).join(' ') || c.company || '' : c.company || [c.first_name, c.last_name].filter(Boolean).join(' '); } catch (e) {}
          return { id: r.id, number: r.number, due_date: r.due_date, open_cents: r.open_cents, overdue: !!(r.due_date && r.due_date < today), customer_name: cn }; })
        .sort((a, b) => String(a.due_date || '').localeCompare(String(b.due_date || '')));
      return {
        openCents: open.reduce((s, r) => s + r.open_cents, 0), openCount: open.length,
        overdueCount: open.filter(r => r.overdue).length,
        revenueMonth: db.prepare(`SELECT COALESCE(SUM(net_cents), 0) v FROM documents WHERE ${finalInv} AND substr(doc_date, 1, 7) = ?`).get(month).v,
        revenueYear: db.prepare(`SELECT COALESCE(SUM(net_cents), 0) v FROM documents WHERE ${finalInv} AND substr(doc_date, 1, 4) = ?`).get(year).v,
        drafts: db.prepare("SELECT COUNT(*) c FROM documents WHERE status = 'draft'").get().c,
        openOffers: db.prepare("SELECT COUNT(*) c FROM documents WHERE type = 'offer' AND status = 'final'").get().c,
        openList: open.slice(0, 12)
      };
    }, null);
  }

  // ─── Finanz-Widgets (3.69): nur mit Recht auf den Reiter Finanzen ───
  let fin = null;
  if (dashFinOk(req)) {
    fin = safe(() => {
      const s = require('./finance')._internal.summary(db, today.slice(0, 4));
      const mi = Number(today.slice(5, 7)) - 1;
      return { year: s.year, month: mi + 1, totals: s.totals, prev: s.prev, locked: s.locked, missingReceipts: s.missingReceipts,
        months: s.months.map(m => ({ month: m.month, einnahme: m.einnahme, ausgabe: m.ausgabe })),
        thisMonth: { einnahme: s.months[mi].einnahme, ausgabe: s.months[mi].ausgabe, gewinn: s.months[mi].gewinn },
        cats: s.byCategory.filter(c => c.type === 'ausgabe').slice(0, 5).map(c => ({ name: c.name, s: c.s, n: c.n })) };
    }, null);
  }

  // ─── Dynamische Widgets (3.61) ───
  const dyn = safe(() => {
    const ld = (off) => { const x = new Date(); x.setDate(x.getDate() + off); return x.toLocaleDateString('sv-SE'); };
    const mv = {}; db.prepare(`SELECT date(created_at, 'localtime') d, SUM(CASE WHEN action = 'return' THEN 0 ELSE 1 END) o, SUM(CASE WHEN action = 'return' THEN 1 ELSE 0 END) b
      FROM checkouts WHERE created_at >= datetime('now', '-31 days') GROUP BY d`).all().forEach(r => { mv[r.d] = r; });
    const moves = []; for (let k = -29; k <= 0; k++) { const d = ld(k); moves.push({ d, out: (mv[d] && mv[d].o) || 0, back: (mv[d] && mv[d].b) || 0 }); }
    const d0 = ld(0), d13 = ld(13);
    const pr = db.prepare(`SELECT p.start_date s, COALESCE(p.end_date, p.start_date) e, (SELECT COUNT(*) FROM project_items pi WHERE pi.project_id = p.id) n
      FROM projects p WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.start_date IS NOT NULL AND p.start_date <= ? AND COALESCE(p.end_date, p.start_date) >= ?`).all(d13, d0);
    const rs = db.prepare("SELECT start_date s, COALESCE(NULLIF(end_date, ''), start_date) e FROM reservations WHERE start_date != '' AND start_date <= ? AND COALESCE(NULLIF(end_date, ''), start_date) >= ?").all(d13, d0);
    const load = []; for (let k = 0; k < 14; k++) { const d = ld(k); load.push({ d, items: pr.filter(x => x.s <= d && x.e >= d).reduce((a, x) => a + x.n, 0), res: rs.filter(x => x.s <= d && x.e >= d).length, projects: pr.filter(x => x.s <= d && x.e >= d).length }); }
    const np = db.prepare(`SELECT p.id, p.name, p.start_date, COALESCE(p.end_date, p.start_date) end_date,
        (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) total,
        (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND packed_at IS NOT NULL) packed,
        (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND return_status = 'returned') returned,
        (SELECT MIN(start_time) FROM events WHERE project_id = p.id AND date = p.start_date AND start_time IS NOT NULL AND start_time != '') first_time
      FROM projects p WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.start_date IS NOT NULL AND COALESCE(p.end_date, p.start_date) >= ?
      ORDER BY (p.start_date <= ?) DESC, p.start_date ASC LIMIT 1`).get(d0, d0) || null;
    const ne = db.prepare(`SELECT e.title, e.date, e.start_time, p.name project_name FROM events e LEFT JOIN projects p ON p.id = e.project_id
      WHERE (e.date > ? OR (e.date = ? AND COALESCE(e.start_time, '') >= ?)) ORDER BY e.date, COALESCE(e.start_time, '') LIMIT 1`).get(d0, d0, new Date().toTimeString().slice(0, 5)) || null;
    const top = db.prepare(`SELECT i.name, MAX(cat.icon) icon, COUNT(*) c FROM checkouts ch JOIN items i ON i.id = ch.item_id
      LEFT JOIN categories cat ON cat.id = i.category_id
      WHERE ch.action != 'return' AND ch.created_at >= datetime('now', '-90 days') AND i.deleted_at IS NULL
      GROUP BY i.name ORDER BY c DESC, i.name LIMIT 8`).all();
    let revenue = null;
    if (billing) {
      const fi = "type IN ('invoice','cancellation') AND status != 'draft'";
      const rm = {}; db.prepare(`SELECT substr(doc_date, 1, 7) m, SUM(net_cents) v FROM documents WHERE ${fi} AND doc_date >= ? GROUP BY m`).all(ld(-760).slice(0, 7) + '-01').forEach(r => { rm[r.m] = r.v; });
      revenue = []; const now = new Date();
      for (let k = 11; k >= 0; k--) { const x = new Date(now.getFullYear(), now.getMonth() - k, 1); const m = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); const pm = (x.getFullYear() - 1) + '-' + String(x.getMonth() + 1).padStart(2, '0'); revenue.push({ m, cur: rm[m] || 0, prev: rm[pm] || 0 }); }
    }
    // Mengenartikel zählen mit ihren Stücken (wie die Kennzahlen oben), sonst passen Ring und Kacheln nicht zusammen
    const mix = db.prepare(`SELECT
        SUM(CASE WHEN bulk = 1 THEN MAX(0, COALESCE(qty_total,0) - COALESCE(qty_out,0) - COALESCE(qty_defect,0)) WHEN checked_out_by IS NULL AND COALESCE(is_fixed_installed, 0) = 0 AND COALESCE(condition, '') != 'defekt' THEN 1 ELSE 0 END) avail,
        SUM(CASE WHEN bulk = 1 THEN COALESCE(qty_out,0) WHEN checked_out_by IS NOT NULL THEN 1 ELSE 0 END) out,
        SUM(CASE WHEN bulk = 1 THEN COALESCE(qty_defect,0) WHEN checked_out_by IS NULL AND COALESCE(is_fixed_installed, 0) = 0 AND condition = 'defekt' THEN 1 ELSE 0 END) def,
        SUM(CASE WHEN COALESCE(bulk,0) = 0 AND checked_out_by IS NULL AND is_fixed_installed = 1 THEN 1 ELSE 0 END) fv
      FROM items WHERE deleted_at IS NULL`).get();
    return { moves, load, next: np, nextEvent: ne, top, revenue, mix };
  }, null);

  // ─── Spaß-Statistiken (3.95) ───
  const fun = safe(() => {
    const cab = safe(() => ({
      meters: db.prepare("SELECT COALESCE(SUM(s.qty * i.length_m), 0) v FROM cable_stock s JOIN cable_items i ON i.id = s.item_id WHERE i.class = 'cable' AND i.length_m IS NOT NULL AND i.archived = 0").get().v,
      pieces: db.prepare("SELECT COALESCE(SUM(s.qty), 0) v FROM cable_stock s JOIN cable_items i ON i.id = s.item_id WHERE i.class = 'cable' AND i.archived = 0").get().v,
      adapters: db.prepare("SELECT COALESCE(SUM(s.qty), 0) v FROM cable_stock s JOIN cable_items i ON i.id = s.item_id WHERE i.class = 'adapter' AND i.archived = 0").get().v
    }), { meters: 0, pieces: 0, adapters: 0 });
    const heroes = db.prepare(`SELECT u.name, u.color, u.avatar, COUNT(*) c FROM checkouts ch JOIN users u ON u.id = ch.user_id
      WHERE ch.created_at >= datetime('now', '-30 days') GROUP BY u.id ORDER BY c DESC, u.name LIMIT 3`).all();
    const weekday = [0, 0, 0, 0, 0, 0, 0];
    db.prepare("SELECT CAST(strftime('%w', created_at, 'localtime') AS INTEGER) w, COUNT(*) c FROM checkouts WHERE created_at >= datetime('now', '-180 days') GROUP BY w").all().forEach(r => { weekday[r.w] = r.c; });
    const night = db.prepare("SELECT COUNT(*) c FROM checkouts WHERE created_at >= datetime('now', '-90 days') AND (CAST(strftime('%H', created_at, 'localtime') AS INTEGER) >= 22 OR CAST(strftime('%H', created_at, 'localtime') AS INTEGER) < 5)").get().c;
    const out = db.prepare('SELECT name, checked_out_at t FROM items WHERE deleted_at IS NULL AND checked_out_by IS NOT NULL AND checked_out_at IS NOT NULL ORDER BY checked_out_at LIMIT 800').all();
    const oldest = db.prepare('SELECT name, created_at FROM items WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1').get() || null;
    const pool = db.prepare(`SELECT i.name, cat.icon FROM items i LEFT JOIN categories cat ON cat.id = i.category_id WHERE i.deleted_at IS NULL ORDER BY random() LIMIT 30`).all();
    const early = safe(() => db.prepare("SELECT COUNT(*) c FROM checkouts WHERE created_at >= datetime('now', '-90 days') AND CAST(strftime('%H', created_at, 'localtime') AS INTEGER) BETWEEN 4 AND 6").get().c, 0);
    const projectDays = safe(() => { const y = new Date().getFullYear(); return db.prepare("SELECT COALESCE(SUM(MAX(0, julianday(MIN(COALESCE(end_date, start_date), ?)) - julianday(MAX(start_date, ?)) + 1)), 0) d FROM projects WHERE deleted_at IS NULL AND start_date IS NOT NULL").get(y + '-12-31', y + '-01-01').d; }, 0);
    return { cable: cab, heroes, weekday, night, early, projectDays, out: out.map(r => r.t), longest: out[0] ? { name: out[0].name, t: out[0].t } : null, oldest, pool };
  }, null);

  // Offene Vorgänge (seit 3.327): Teilrückgaben, Advancing, Übergaben, Abwesenheiten
  const ops = safe(() => {
    const tryAll = (sql, ...p) => safe(() => db.prepare(sql).all(...p), []);
    const partial = tryAll(`SELECT p.id, p.name,
        (SELECT COUNT(*) FROM project_items WHERE project_id = p.id AND return_status = 'pending') AS open_n,
        (SELECT COUNT(*) FROM project_items WHERE project_id = p.id) AS total_n
      FROM projects p WHERE p.deleted_at IS NULL AND p.status = 'active'
        AND EXISTS (SELECT 1 FROM project_items WHERE project_id = p.id AND return_status = 'returned')
        AND EXISTS (SELECT 1 FROM project_items WHERE project_id = p.id AND return_status = 'pending')
      ORDER BY COALESCE(p.end_date, p.start_date, '9999') LIMIT 8`);
    const adv = tryAll(`SELECT a.id, a.name, a.day, p.id AS project_id, p.name AS project_name FROM adv_acts a JOIN projects p ON p.id = a.project_id
      WHERE p.deleted_at IS NULL AND p.status = 'active' AND a.status = 'offen' ORDER BY COALESCE(a.day, '9999'), a.name LIMIT 8`);
    const handover = tryAll(`SELECT h.id, h.nr, h.partner, p.id AS project_id, p.name AS project_name FROM handovers h JOIN projects p ON p.id = h.project_id
      WHERE p.deleted_at IS NULL AND h.status = 'offen' ORDER BY h.created_at DESC LIMIT 8`);
    const abs = tryAll(`SELECT name, kind, d_from, d_to FROM absences WHERE d_to >= date('now', 'localtime') AND d_from <= date('now', 'localtime', '+7 days') ORDER BY d_from, name LIMIT 12`);
    const today = new Date().toLocaleDateString('sv-SE');
    return { partial, adv, handover, abs, absToday: abs.filter(a => a.d_from <= today).length,
      counts: { partial: partial.length, adv: safe(() => db.prepare("SELECT COUNT(*) c FROM adv_acts a JOIN projects p ON p.id = a.project_id WHERE p.deleted_at IS NULL AND p.status = 'active' AND a.status = 'offen'").get().c, 0),
        handover: safe(() => db.prepare("SELECT COUNT(*) c FROM handovers h JOIN projects p ON p.id = h.project_id WHERE p.deleted_at IS NULL AND h.status = 'offen'").get().c, 0) } };
  }, null);

  res.json({ stats, myItems, myCases, agenda, projects, projectAll, attention: { live: (() => { try { return req.permLevel && req.permLevel(['projects']) >= 1 ? require('./live').openList(db) : []; } catch (e) { return []; } })(), defective, overdue, pendingSpecs, endedOpen, lateChecks: lateChecksN, offers: (() => { try { return req.permLevel && req.permLevel(['documents']) >= 1 ? require('./offerlink').fresh(db).slice(0, 6) : []; } catch (e) { return []; } })(), reports: (() => { try { return require('./guides').openReports(db).length; } catch (e) { return 0; } })(), asks: (() => { try { const u = db.prepare('SELECT id, email FROM users WHERE id = ?').get(req.user.userId || req.user.id); return require('./crew').shiftsOfUser(db, u).filter(s => s.state === 'ask' && s.can).length; } catch (e) { return 0; } })(), tasks: (() => { try { const lim = checks.addDays(checks.today(), 7); return require('./tasks').mine(db, req.user.userId || req.user.id).filter(t => t.due && t.due <= lim).slice(0, 8).map(t => ({ id: t.id, title: t.title, due: t.due, late: t.due < checks.today(), project_id: t.project_id, project_name: t.project_name })); } catch (e) { return []; } })() }, byCategory, byUser, recent,
    tickets, reservations, newItems, byLocation, defectiveList, billing, fin, files: filesDash, dyn, fun, ops, shop: safe(() => require('./cables').shopRows(db), []) });
});

// ─── Einführung / Onboarding (seit 3.59) ───
app.get('/api/me/onboarding', (req, res) => {
  const u = getDb().prepare('SELECT onboarding_state, onboarding_done_at, onboarding_required FROM users WHERE id = ?').get(req.user.userId) || {};
  res.json({ state: u.onboarding_state || null, done_at: u.onboarding_done_at || null, required: !!u.onboarding_required });
});
app.post('/api/me/onboarding', (req, res) => {
  const db = getDb();
  const state = (req.body || {}).state;
  const u = db.prepare('SELECT onboarding_required FROM users WHERE id = ?').get(req.user.userId) || {};
  if (state === 'done') {
    db.prepare("UPDATE users SET onboarding_state = 'done', onboarding_done_at = ?, onboarding_required = 0 WHERE id = ?").run(new Date().toISOString(), req.user.userId);
    logger.info(`Einführung abgeschlossen: ${req.user.name}`);
  } else if (state === 'skipped') {
    if (u.onboarding_required) return res.status(400).json({ error: 'Die Einführung ist für dich verpflichtend.' });
    db.prepare("UPDATE users SET onboarding_state = COALESCE(onboarding_state, 'skipped') WHERE id = ?").run(req.user.userId);
  } else return res.status(400).json({ error: 'Unbekannter Status' });
  res.json({ success: true });
});
// Admin: Einführung eines einzelnen Nutzers zurücksetzen – Rundgang startet beim nächsten Öffnen erneut (Pflicht)
app.post('/api/users/:id/onboarding-reset', requireAdmin, (req, res) => {
  const db = getDb();
  const u = db.prepare('SELECT id, name FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'Nutzer nicht gefunden' });
  db.prepare('UPDATE users SET onboarding_required = 1, onboarding_state = NULL, onboarding_done_at = NULL WHERE id = ?').run(u.id);
  logger.info(`Einführung von ${u.name} zurückgesetzt durch ${req.user.name}`);
  res.json({ success: true });
});

// Persönliches Dashboard-Layout (welche Kachel in welchem Platz) – je Nutzer
const DASH_SLOTS = { small: 5, large: 3, medium: 15 };
// Widgets mit Geldbeträgen – nur mit Recht auf Belege, Statistik oder Finanzen (seit 3.63)
const DASH_MONEY = new Set(['bill_open', 'bill_overdue', 'bill_month', 'bill_year', 'bill_drafts', 'invoices', 'revenue', 'revenue_chart']);
const DASH_FIN = new Set(['fin_profit_year', 'fin_income_year', 'fin_expense_year', 'fin_profit_month', 'fin_receipts', 'fin_chart', 'fin_cats', 'fin_summary']);
function dashFinOk(req) { return !!(req.permLevel && req.permLevel(['finances']) >= 1); }
function dashMoneyOk(req) { return !!(req.permLevel && req.permLevel(['documents', 'billing-stats', 'finances']) >= 1); }
function dashFilesOk(req) { return !!(req.permLevel && req.permLevel(['files']) >= 1); }
const DASH_FILES = new Set(['fl_count', 'fl_mine', 'fl_quota', 'fl_size', 'fl_new', 'fl_links']);
function dashSanitize(layout, req) {
  if (!layout || (dashMoneyOk(req) && dashFinOk(req) && dashFilesOk(req))) return layout;
  const out = {}, noMoney = !dashMoneyOk(req), noFin = !dashFinOk(req), noFiles = !dashFilesOk(req);
  for (const k of Object.keys(DASH_SLOTS)) out[k] = (Array.isArray(layout[k]) ? layout[k] : []).map(x => ((noMoney && DASH_MONEY.has(x)) || (noFin && DASH_FIN.has(x)) || (noFiles && DASH_FILES.has(x)) ? '' : x));
  return out;
}
// Persönliche Designfarbe (Akzentfarbe der Oberfläche)
app.put('/api/me/accent', (req, res) => {
  const c = String((req.body || {}).color || '').trim().toLowerCase();
  const val = /^#[0-9a-f]{6}$/.test(c) ? c : null;
  getDb().prepare('UPDATE users SET accent_color = ? WHERE id = ?').run(val, req.user.userId);
  res.json({ success: true, accent: val });
});
// Persönliche Darstellung (seit 4.0): Modus, Dichte, Ecken, Bewegung, Sprache – folgt dem Nutzer auf alle Geräte
const PREF_VALUES = { theme: ['system', 'light', 'dark'], density: ['normal', 'compact'], radius: ['square', 'normal', 'round'], motion: ['normal', 'reduced'], lang: ['de', 'en'] };
app.put('/api/me/prefs', (req, res) => {
  const db = getDb(), b = req.body || {};
  let cur = {}; try { const r = db.prepare('SELECT prefs FROM users WHERE id = ?').get(req.user.userId); cur = r && r.prefs ? JSON.parse(r.prefs) : {}; } catch (e) {}
  for (const k of Object.keys(PREF_VALUES)) if (b[k] !== undefined) { if (PREF_VALUES[k].includes(b[k])) cur[k] = b[k]; else return res.status(400).json({ error: 'Ungültiger Wert für ' + k }); }
  db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(cur), req.user.userId);
  res.json({ success: true, prefs: cur });
});
app.get('/api/me/dashboard', (req, res) => {
  const row = getDb().prepare('SELECT dashboard_layout FROM users WHERE id = ?').get(req.user.userId);
  let layout = null; try { layout = row && row.dashboard_layout ? JSON.parse(row.dashboard_layout) : null; } catch (e) {}
  res.json({ layout: dashSanitize(layout, req), money: dashMoneyOk(req) });
});
app.put('/api/me/dashboard', (req, res) => {
  const b = (req.body || {}).layout;
  let val = null;
  if (b) {
    val = {};
    for (const [k, n] of Object.entries(DASH_SLOTS)) {
      const arr = Array.isArray(b[k]) ? b[k] : [];
      val[k] = arr.slice(0, n).map(x => String(x || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 60));
    }
    val = dashSanitize(val, req);
  }
  getDb().prepare('UPDATE users SET dashboard_layout = ? WHERE id = ?').run(val ? JSON.stringify(val) : null, req.user.userId);
  res.json({ success: true, layout: val });
});

// ─── SYSTEM & UPDATES ──────────────────────────────────────────────────────────

const updateUpload = multer({ dest: os.tmpdir(), limits: { fileSize: 100 * 1024 * 1024 } });
const dbUpload = multer({ dest: os.tmpdir(), limits: { fileSize: 500 * 1024 * 1024 } });

function readPackageJson() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  } catch (e) {
    return { version: APP_VERSION };
  }
}

// Öffentlich: nur für den "Server wieder online?"-Check nach einem Update
// ─── FEEDBACK & WÜNSCHE / TICKETS (seit 3.51) ─────────────────────────────────
const fbPriority = (v, def) => { const n = Number(v); return n === 0 || n === 1 || n === 2 ? n : def; }; // 0 niedrig · 1 mittel · 2 hoch
// Zuweisen dürfen nur Nutzer, die die Ticket-Seite (Einstellungen) öffnen dürfen = Admins; ein bereits zugewiesener Nutzer bleibt unverändert erlaubt
const fbAssignee = (db, id, keep) => (id && (id === keep || db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'admin'").get(id))) ? id : null;
const FB_STATUS = ['idea', 'open', 'progress', 'review', 'talk', 'done'];
app.get('/api/feedback', (req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM feedback_items ORDER BY COALESCE(priority, 1) DESC, number DESC').all();
  const notes = db.prepare('SELECT * FROM feedback_notes ORDER BY created_at, rowid').all();
  const by = {}; notes.forEach(n => (by[n.feedback_id] = by[n.feedback_id] || []).push(n));
  const votes = {}; db.prepare('SELECT feedback_id, user_id FROM feedback_votes').all().forEach(v => (votes[v.feedback_id] = votes[v.feedback_id] || []).push(v.user_id));
  const files = {}; db.prepare('SELECT id, feedback_id, name, size, created_by_name, created_at FROM feedback_files ORDER BY created_at, rowid').all().forEach(f => (files[f.feedback_id] = files[f.feedback_id] || []).push(f));
  rows.forEach(r => { r.notes = by[r.id] || []; r.status = r.status || (r.done ? 'done' : 'open'); r.votes = votes[r.id] || []; r.files = files[r.id] || []; });
  res.json(rows);
});
app.post('/api/feedback', (req, res) => {
  const db = getDb(); const b = req.body || {};
  const text = String(b.text || '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ error: 'Bitte einen Titel eintragen.' });
  const id = uuidv4();
  const idea = !!b.idea; // Ideenwand: noch kein Ticket, keine Nummer
  db.prepare(`INSERT INTO feedback_items (id, text, details, priority, assigned_to, status, number, created_by, created_by_name) VALUES (?, ?, ?, ?, ?, ?, ${idea ? 'NULL' : '(SELECT COALESCE(MAX(number), 0) + 1 FROM feedback_items)'}, ?, ?)`)
    .run(id, text, String(b.details || '').trim().slice(0, 4000) || null, fbPriority(b.priority, 1), idea ? null : fbAssignee(db, b.assigned_to), idea ? 'idea' : 'open', req.user && (req.user.userId || req.user.id) || null, req.user && req.user.name || null);
  res.json({ success: true, id });
});
app.put('/api/feedback/:id', (req, res) => {
  const db = getDb();
  const it = db.prepare('SELECT * FROM feedback_items WHERE id = ?').get(req.params.id);
  if (!it) return res.status(404).json({ error: 'Ticket nicht gefunden' });
  const b = req.body || {}; const has = k => Object.prototype.hasOwnProperty.call(b, k);
  if (has('text')) {
    const text = String(b.text || '').trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: 'Der Titel darf nicht leer sein.' });
    db.prepare('UPDATE feedback_items SET text = ? WHERE id = ?').run(text, req.params.id);
  }
  if (has('details')) db.prepare('UPDATE feedback_items SET details = ? WHERE id = ?').run(String(b.details || '').trim().slice(0, 4000) || null, req.params.id);
  if (has('assigned_to')) db.prepare('UPDATE feedback_items SET assigned_to = ? WHERE id = ?').run(fbAssignee(db, b.assigned_to, it.assigned_to), req.params.id);
  if (has('priority')) db.prepare('UPDATE feedback_items SET priority = ? WHERE id = ?').run(fbPriority(b.priority, 1), req.params.id);
  const status = has('status') ? (FB_STATUS.includes(b.status) ? b.status : null) : (has('done') ? (b.done ? 'done' : 'open') : null);
  if (status && status !== 'idea' && it.number == null) db.prepare('UPDATE feedback_items SET number = (SELECT COALESCE(MAX(number), 0) + 1 FROM feedback_items) WHERE id = ?').run(req.params.id); // Idee wird Ticket
  if (status) {
    if (status === 'done') db.prepare("UPDATE feedback_items SET status = 'done', done = 1, done_at = CURRENT_TIMESTAMP, done_by_name = ? WHERE id = ?").run(req.user && req.user.name || null, req.params.id);
    else db.prepare('UPDATE feedback_items SET status = ?, done = 0, done_at = NULL, done_by_name = NULL WHERE id = ?').run(status, req.params.id);
  }
  res.json({ success: true });
});
app.post('/api/feedback/:id/vote', (req, res) => {
  const db = getDb(); const uid = req.user.userId || req.user.id;
  if (!db.prepare('SELECT 1 FROM feedback_items WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  const has = db.prepare('SELECT 1 FROM feedback_votes WHERE feedback_id = ? AND user_id = ?').get(req.params.id, uid);
  if (has) db.prepare('DELETE FROM feedback_votes WHERE feedback_id = ? AND user_id = ?').run(req.params.id, uid);
  else db.prepare('INSERT INTO feedback_votes (feedback_id, user_id) VALUES (?, ?)').run(req.params.id, uid);
  res.json({ success: true, voted: !has });
});
app.post('/api/feedback/:id/notes', (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM feedback_items WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'Ticket nicht gefunden' });
  const text = String((req.body || {}).text || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: 'Bitte einen Kommentar eintragen.' });
  db.prepare('INSERT INTO feedback_notes (id, feedback_id, text, author_name) VALUES (?, ?, ?, ?)').run(uuidv4(), req.params.id, text, req.user && req.user.name || null);
  res.json({ success: true });
});
app.delete('/api/feedback/:id/notes/:nid', requireAdmin, (req, res) => {
  getDb().prepare('DELETE FROM feedback_notes WHERE id = ? AND feedback_id = ?').run(req.params.nid, req.params.id);
  res.json({ success: true });
});
// Bilder und Screenshots an Tickets: werden auf 2400 px begrenzt, dazu eine kleine Vorschau; Abruf nur angemeldet
const FB_DIR = path.join(__dirname, 'data', 'feedback');
const fbUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 8 } });
const FB_MAX_FILES = 20;
app.post('/api/feedback/:id/files', fbUpload.array('files', 8), async (req, res) => {
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM feedback_items WHERE id = ?').get(req.params.id)) return res.status(404).json({ error: 'Ticket nicht gefunden' });
  const list = req.files || []; if (!list.length) return res.status(400).json({ error: 'Kein Bild gewählt.' });
  if (!sharpLib) return res.status(500).json({ error: 'Bildverarbeitung (sharp) ist auf diesem Server nicht verfügbar.' });
  const have = db.prepare('SELECT COUNT(*) n FROM feedback_files WHERE feedback_id = ?').get(req.params.id).n;
  if (have + list.length > FB_MAX_FILES) return res.status(400).json({ error: `Pro Ticket sind höchstens ${FB_MAX_FILES} Bilder möglich.` });
  fs.mkdirSync(FB_DIR, { recursive: true });
  const added = [], failed = [];
  for (const f of list) {
    try {
      const meta = await sharpLib(f.buffer, { failOn: 'none', animated: false }).metadata();
      if (!['jpeg', 'png', 'webp', 'gif', 'heif', 'avif'].includes(meta.format)) throw new Error('kein Bild');
      const id = uuidv4(), png = meta.format === 'png' || meta.format === 'gif';
      const pipe = sharpLib(f.buffer, { failOn: 'none' }).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true });
      const main = png ? await pipe.png({ compressionLevel: 8 }).toBuffer() : await pipe.jpeg({ quality: 86, mozjpeg: true }).toBuffer();
      const thumb = await sharpLib(main).resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true }).webp({ quality: 70 }).toBuffer();
      const ext = png ? 'png' : 'jpg';
      fs.writeFileSync(path.join(FB_DIR, id + '.' + ext), main); fs.writeFileSync(path.join(FB_DIR, id + '.t.webp'), thumb);
      const name = String(f.originalname || 'Bild').replace(/[\/\\:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120);
      db.prepare('INSERT INTO feedback_files (id, feedback_id, name, ext, size, created_by, created_by_name) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, req.params.id, name, ext, main.length, req.user && (req.user.userId || req.user.id) || null, req.user && req.user.name || null);
      added.push(id);
    } catch (e) { failed.push(f.originalname || 'Bild'); }
  }
  if (!added.length) return res.status(400).json({ error: 'Das ist kein Bild, das ich lesen kann (JPG, PNG, WebP, GIF, HEIC).' });
  res.json({ success: true, added, failed });
});
app.get('/api/feedback/files/:fid', (req, res) => {
  const f = getDb().prepare('SELECT id, ext FROM feedback_files WHERE id = ?').get(req.params.fid);
  if (!f) return res.status(404).json({ error: 'Bild nicht gefunden' });
  const thumb = req.query.t === '1', file = path.join(FB_DIR, f.id + (thumb ? '.t.webp' : '.' + f.ext));
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Bilddatei fehlt' });
  res.set('Cache-Control', 'private, max-age=3600'); res.type(thumb ? 'image/webp' : (f.ext === 'png' ? 'image/png' : 'image/jpeg')); res.sendFile(file);
});
app.delete('/api/feedback/files/:fid', (req, res) => {
  const db = getDb(), f = db.prepare('SELECT * FROM feedback_files WHERE id = ?').get(req.params.fid);
  if (!f) return res.json({ success: true });
  const uid = req.user && (req.user.userId || req.user.id);
  if (!(req.user && req.user.role === 'admin') && !(f.created_by && f.created_by === uid)) return res.status(403).json({ error: 'Nur der Ersteller oder ein Admin kann das Bild löschen.' });
  db.prepare('DELETE FROM feedback_files WHERE id = ?').run(f.id);
  [f.id + '.' + f.ext, f.id + '.t.webp'].forEach(n => { try { fs.unlinkSync(path.join(FB_DIR, n)); } catch (e) {} });
  res.json({ success: true });
});
app.delete('/api/feedback/:id', requireAdmin, (req, res) => {
  const db = getDb();
  db.prepare('SELECT id, ext FROM feedback_files WHERE feedback_id = ?').all(req.params.id).forEach(f => [f.id + '.' + f.ext, f.id + '.t.webp'].forEach(n => { try { fs.unlinkSync(path.join(FB_DIR, n)); } catch (e) {} }));
  db.prepare('DELETE FROM feedback_files WHERE feedback_id = ?').run(req.params.id);
  db.prepare('DELETE FROM feedback_notes WHERE feedback_id = ?').run(req.params.id);
  db.prepare('DELETE FROM feedback_votes WHERE feedback_id = ?').run(req.params.id);
  db.prepare('DELETE FROM feedback_items WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

app.get('/api/system/ping', (req, res) => {
  res.json({ ok: true, version: readPackageJson().version });
});

app.get('/api/system/info', (req, res) => {
  res.json({
    version: readPackageJson().version,
    nodeVersion: process.version,
    platform: process.platform,
    uptime: Math.floor(process.uptime())
  });
});

app.get('/api/system/logs', requireAdmin, (req, res) => {
  const type = req.query.type || 'all';
  res.json({ logs: logger.getLogs(type) });
});

app.get('/api/system/logs/download', requireAdmin, (req, res) => {
  const file = logger.APP_LOG_FILE;
  if (fs.existsSync(file)) {
    res.download(file, app.exportName({ scope: 'system', art: 'System-Log', ext: 'log' }).name);
  } else {
    res.status(404).send('Keine Log-Datei vorhanden.');
  }
});

app.delete('/api/system/logs', requireAdmin, (req, res) => {
  if (logger.clearLogs()) {
    logger.info(`System-Logs wurden von ${req.user.name} zurückgesetzt.`);
    res.json({ success: true });
  } else {
    res.status(500).json({ error: 'Fehler beim Löschen der Logs.' });
  }
});

// ─── BACKUP & CSV EXPORT ────────────────────────────────────────────────────────

app.get('/api/system/export/csv', requireAdmin, (req, res) => {
  try {
    const csvContent = backup.generateCsvExport();
    const dateStr = new Date().toISOString().substring(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ scope: 'system', art: 'WaWi Gesamtexport', ext: 'csv' }).name)}`);
    res.send(csvContent);
  } catch (err) {
    logger.error('CSV-Export Fehler', err);
    res.status(500).json({ error: 'Fehler beim Erstellen des CSV-Exports: ' + err.message });
  }
});

app.post('/api/system/backup', requireAdmin, async (req, res) => {
  try {
    const result = await backup.createBackup('manual');
    res.json({ success: true, backup: result });
  } catch (err) {
    res.status(500).json({ error: 'Backup-Erstellung fehlgeschlagen: ' + err.message });
  }
});

app.get('/api/system/backups', requireAdmin, (req, res) => {
  res.json({ backups: backup.listBackups() });
});

app.get('/api/system/backup/download/:filename', requireAdmin, (req, res) => {
  const safeFilename = path.basename(req.params.filename);
  const filePath = path.join(backup.BACKUP_DIR, safeFilename);
  if (fs.existsSync(filePath)) {
    res.download(filePath, safeFilename);
  } else {
    res.status(404).send('Backup-Datei nicht gefunden.');
  }
});

app.post('/api/system/backup/restore', requireAdmin, dbUpload.single('backupFile'), async (req, res) => {
  let restorePath = null;
  if (req.file) {
    restorePath = req.file.path;
  } else if (req.body && req.body.filename) {
    restorePath = path.join(backup.BACKUP_DIR, path.basename(req.body.filename));
  }

  const cleanup = () => { if (req.file) { try { fs.unlinkSync(req.file.path); } catch (e) {} } };

  if (!restorePath || !fs.existsSync(restorePath)) {
    cleanup();
    return res.status(400).json({ error: 'Keine gültige Backup-Datei angegeben.' });
  }

  try {
    await backup.restoreBackup(restorePath);
    cleanup();
    logger.info(`Datenbank wiederhergestellt durch ${req.user.name}`);
    res.json({ success: true, message: 'Datenbank erfolgreich wiederhergestellt!' });
  } catch (err) {
    cleanup();
    res.status(500).json({ error: 'Wiederherstellung fehlgeschlagen: ' + err.message });
  }
});

const SETTINGS_FILE = path.join(__dirname, 'data', 'settings.json');
const ALLOWED_SETTINGS = ['network_backup_path', 'anthropic_api_key', 'specs_auto_lookup', 'specs_model', 'specs_free_source', 'specs_prompt', 'security_idle_minutes',
  'backup_local_days', 'backup_local_max', 'backup_network_days', 'backup_network_max',
  'oidc_enabled', 'oidc_issuer', 'oidc_client_id', 'oidc_client_secret', 'oidc_label', 'oidc_public_url', 'case_label_singular', 'case_label_plural'];
const IDLE_OPTIONS = [0, 10, 15, 30, 60, 120, 240, 480];
const KEEP_DAYS_OPTIONS = [0, 7, 14, 30, 60, 90, 180, 365];
const KEEP_MAX_OPTIONS = [0, 3, 7, 14, 30, 60, 100, 200];
const BACKUP_DEFAULTS = { backup_local_days: 0, backup_local_max: 14, backup_network_days: 0, backup_network_max: 0 };
const ALLOWED_MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5'];
function loadSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')); } catch (e) { return {}; }
}
function saveSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
  try { fs.chmodSync(SETTINGS_FILE, 0o600); } catch (e) {}
  settingsCache = null;
}
// Kurzzeit-Cache, weil die Inaktivitätsprüfung bei jeder Anfrage die Einstellung braucht
let settingsCache = null;
function cachedSettings() {
  if (!settingsCache || Date.now() - settingsCache.at > 5000) settingsCache = { at: Date.now(), data: loadSettings() };
  return settingsCache.data;
}

// Der API-Schlüssel verlässt den Server nie – die Oberfläche sieht nur, ob einer hinterlegt ist
function publicSettings(s) {
  const { anthropic_api_key, oidc_client_secret, mail, ...rest } = s;
  return {
    ...rest,
    has_oidc_secret: !!oidc_client_secret,
    oidc_enabled: !!rest.oidc_enabled,
    has_api_key: !!anthropic_api_key,
    api_key_hint: anthropic_api_key ? `…${String(anthropic_api_key).slice(-4)}` : null,
    specs_auto_lookup: rest.specs_auto_lookup !== false,
    specs_free_source: rest.specs_free_source !== false,
    specs_model: rest.specs_model || specs.DEFAULT_MODEL,
    specs_prompt: rest.specs_prompt || '',
    specs_prompt_default: specs.DEFAULT_INSTRUCTIONS,
    specs_prompt_fixed: specs.FIXED_FORMAT,
    security_idle_minutes: rest.security_idle_minutes === undefined || rest.security_idle_minutes === null ? auth.DEFAULT_IDLE_MINUTES : rest.security_idle_minutes,
    idle_options: IDLE_OPTIONS,
    ...Object.fromEntries(Object.keys(BACKUP_DEFAULTS).map(k => [k, rest[k] === undefined || rest[k] === null ? BACKUP_DEFAULTS[k] : rest[k]])),
    keep_days_options: KEEP_DAYS_OPTIONS,
    keep_max_options: KEEP_MAX_OPTIONS
  };
}

app.get('/api/system/settings', requireAdmin, (req, res) => {
  res.json(publicSettings(loadSettings()));
});

app.put('/api/system/settings', requireAdmin, (req, res) => {
  const current = loadSettings();
  const updated = { ...current };
  ALLOWED_SETTINGS.forEach(key => {
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) updated[key] = req.body[key];
  });
  if (typeof updated.anthropic_api_key === 'string') updated.anthropic_api_key = updated.anthropic_api_key.trim() || null;
  if (updated.anthropic_api_key && !/^sk-ant-/.test(updated.anthropic_api_key)) {
    return res.status(400).json({ error: 'Das sieht nicht nach einem Anthropic-API-Schlüssel aus (beginnt mit „sk-ant-“).' });
  }
  if (updated.specs_model && !ALLOWED_MODELS.includes(updated.specs_model)) updated.specs_model = specs.DEFAULT_MODEL;
  ['specs_auto_lookup', 'specs_free_source'].forEach(k => { if (k in updated) updated[k] = !!updated[k]; });
  ['oidc_issuer', 'oidc_client_id', 'oidc_label', 'oidc_public_url', 'oidc_client_secret'].forEach(k => {
    if (k in updated) updated[k] = String(updated[k] || '').trim().slice(0, 500) || null;
  });
  if (req.body && 'oidc_client_secret' in req.body && !String(req.body.oidc_client_secret || '').trim() && !req.body.oidc_clear_secret) updated.oidc_client_secret = current.oidc_client_secret || null; // leer = unverändert
  if ('oidc_enabled' in updated) updated.oidc_enabled = !!updated.oidc_enabled;
  for (const k of ['oidc_issuer', 'oidc_public_url']) {
    if (updated[k] && !/^https?:\/\/[^\s]+$/.test(updated[k])) return res.status(400).json({ error: 'Bitte eine vollständige Adresse mit https:// angeben.' });
  }
  ['case_label_singular', 'case_label_plural'].forEach(k => {
    if (k in updated) updated[k] = String(updated[k] || '').trim().slice(0, 30) || null;
  });
  if (updated.oidc_enabled && !(updated.oidc_issuer && updated.oidc_client_id)) return res.status(400).json({ error: 'Für Pocket ID bitte Adresse und Client-ID eintragen.' });
  if ('security_idle_minutes' in updated) {
    const n = parseInt(updated.security_idle_minutes, 10);
    if (!IDLE_OPTIONS.includes(n)) return res.status(400).json({ error: 'Ungültige Zeit für die automatische Abmeldung.' });
    if (n !== current.security_idle_minutes) logger.info(`Automatische Abmeldung: ${n ? n + ' Minuten' : 'aus'} (geändert von ${req.user.name})`);
    updated.security_idle_minutes = n;
  }
  for (const k of Object.keys(BACKUP_DEFAULTS)) {
    if (k in updated) {
      const n = parseInt(updated[k], 10);
      if (!(k.endsWith('_days') ? KEEP_DAYS_OPTIONS : KEEP_MAX_OPTIONS).includes(n)) return res.status(400).json({ error: 'Ungültige Aufbewahrungs-Einstellung.' });
      updated[k] = n;
    }
  }
  if ('specs_prompt' in updated) {
    const p = String(updated.specs_prompt || '').replace(/\r\n/g, '\n').trim();
    if (p.length > 6000) return res.status(400).json({ error: 'Der Rechercheauftrag ist zu lang (höchstens 6000 Zeichen).' });
    // Leer oder identisch mit dem Standard = Standard verwenden
    updated.specs_prompt = p && p !== specs.DEFAULT_INSTRUCTIONS.trim() ? p : null;
  }
  saveSettings(updated);
  res.json({ success: true, settings: publicSettings(updated) });
});

// ─── SICHERHEITSÜBERSICHT (Admins, seit 3.1) ──────────────────────────────────
const weakPwCache = new Map();
app.get('/api/system/security', requireAdmin, async (req, res) => { try {
  const db = getDb();
  const checks = [];
  const add = (level, title, detail) => checks.push({ level, title, detail });

  // Standard- und Trivialpasswörter erkennen (Prüfung gegen den Hash, nichts wird gespeichert)
  const users = db.prepare('SELECT id, name, role, password_hash FROM users ORDER BY name COLLATE NOCASE').all();
  // Ergebnis je Hash merken: die Prüfung ist absichtlich langsam (PBKDF2). Nach jedem Vergleich kommen andere Anfragen dran (seit 3.411.28)
  for (const u of users) {
    if (weakPwCache.has(u.password_hash)) continue; let bad = false;
    for (const pw of ['1234', '12345678', String(u.name || '').toLowerCase()]) { if (auth.verifyPassword(pw, u.password_hash)) { bad = true; break; } await new Promise(r => setImmediate(r)); }
    weakPwCache.set(u.password_hash, bad);
  }
  const weak = users.filter(u => weakPwCache.get(u.password_hash));
  if (weak.length) add('error', `${weak.length === 1 ? 'Ein Nutzer hat' : weak.length + ' Nutzer haben'} noch ein Standard- oder Trivialpasswort: ${weak.map(u => u.name).join(', ')}`, 'Bitte unten bei „Nutzer“ über den Schlüssel ein neues Passwort vergeben (mindestens 8 Zeichen) – jeder kann sein Passwort auch selbst über den Schlüssel unten in der Seitenleiste ändern.');
  else add('ok', 'Keine Standardpasswörter mehr im Einsatz', null);

  const idle = auth.getIdleMinutes();
  if (!idle) add('warn', 'Automatische Abmeldung ist ausgeschaltet', 'Auf gemeinsam genutzten oder verlorenen Geräten bleibt man dann bis zu 30 Tage angemeldet.');
  else add('ok', `Automatische Abmeldung nach ${idle} Minuten Inaktivität`, null);

  const https = req.secure || req.get('x-forwarded-proto') === 'https';
  if (https) add('ok', 'Verbindung ist verschlüsselt (HTTPS)', null);
  else add('warn', 'Diese Verbindung ist nicht verschlüsselt (kein HTTPS)', 'Im Heimnetz unkritisch – von außen nur über HTTPS erreichbar machen.');

  const admins = users.filter(u => u.role === 'admin').map(u => u.name);
  add('info', `Admins: ${admins.join(', ') || '–'}`, 'Admins können Updates einspielen, Sicherungen wiederherstellen und Nutzer verwalten.');
  const inv = users.filter(u => u.role !== 'admin' && perms.anyBilling(perms.effective(db, u))).map(u => u.name);
  add('info', `Rechnungsrecht: ${inv.join(', ') || 'niemand'}`, null);

  const sessions = auth.activeSessionsByUser().filter(u => u.sessions > 0);
  add('info', `Angemeldete Geräte: ${sessions.map(u => `${u.name} (${u.sessions})`).join(', ') || 'keine'}`, 'Mit „Alle anderen Geräte abmelden“ werden alle Sitzungen außer deiner aktuellen beendet.');

  const major = parseInt(process.versions.node.split('.')[0], 10);
  if (major < 20) add('warn', `Node.js ${process.version} ist veraltet`, 'Für Sicherheitsupdates mindestens Node.js 20 LTS (besser 22) auf dem Server installieren.');
  else add('ok', `Node.js ${process.version}`, null);

  const backups = backup.listBackups();
  const lastBackup = backups[0] ? new Date(backups[0].mtime) : null;
  if (!lastBackup) add('warn', 'Noch keine Sicherung vorhanden', 'Unter „Sicherung & Export“ eine Sicherung anlegen; nachts um 2 Uhr wird automatisch gesichert, solange der Server läuft.');
  else if (Date.now() - lastBackup.getTime() > 3 * 86400000) add('warn', `Letzte Sicherung vom ${lastBackup.toLocaleDateString('de-DE')}`, 'Älter als 3 Tage – läuft der Server nachts?');
  else add('ok', `Letzte Sicherung: ${lastBackup.toLocaleString('de-DE')}`, loadSettings().network_backup_path ? 'Wird zusätzlich auf den Netzwerkpfad kopiert.' : 'Tipp: einen Netzwerkpfad für eine Kopie außerhalb des Servers eintragen.');

  res.json({ checks, idle_minutes: idle, https });
} catch (e) { logger.error('[Sicherheitsprüfung]', e); if (!res.headersSent) res.status(500).json({ error: 'Interner Fehler' }); } });

app.post('/api/system/security/logout-others', requireAdmin, (req, res) => {
  const r = getDb().prepare('DELETE FROM sessions WHERE token_hash != ?').run(require('crypto').createHash('sha256').update(String(req.authToken)).digest('hex'));
  logger.info(`Alle anderen Sitzungen beendet durch ${req.user.name} (${r.changes})`);
  res.json({ success: true, ended: r.changes });
});

// Aufbewahrung: jetzt aufräumen (sonst passiert es automatisch nach jeder Sicherung)
app.post('/api/system/backup/prune', requireAdmin, (req, res) => {
  const local = backup.pruneAutoBackups();
  const net = backup.pruneNetworkBackups(loadSettings().network_backup_path);
  logger.info(`Sicherungen aufgeräumt durch ${req.user.name}: lokal ${local}, Netzwerk ${net}`);
  res.json({ success: true, local, network: net, network_count: backup.networkBackupCount(loadSettings().network_backup_path), local_count: backup.listBackups().length });
});

app.post('/api/system/backup/network', requireAdmin, async (req, res) => {
  const networkPath = loadSettings().network_backup_path;
  if (!networkPath) return res.status(400).json({ error: 'Kein Netzwerkpfad in den Einstellungen hinterlegt.' });
  try {
    const result = await backup.createNetworkBackup(networkPath);
    res.json({ success: true, message: `Backup auf Netzwerkpfad erstellt: ${result.networkDestination}`, ...result });
  } catch (err) {
    res.status(500).json({ error: 'Netzwerk-Backup fehlgeschlagen: ' + err.message });
  }
});

backup.setPolicyProvider(() => {
  const s = cachedSettings();
  const v = (k) => (s[k] === undefined || s[k] === null ? BACKUP_DEFAULTS[k] : s[k]);
  return { local: { days: v('backup_local_days'), max: v('backup_local_max') }, network: { days: v('backup_network_days'), max: v('backup_network_max') } };
});

// ─── NÄCHTLICHE WARTUNG (02:00 Uhr) ─────────────────────────────────────────────
// Läuft genau einmal pro Nacht: lokale Sicherung, optional Kopie auf den
// Netzwerkpfad, Papierkorb/Archiv aufräumen und abgelaufene Sitzungen löschen.
let lastNightlyRun = null;
setInterval(async () => {
  const now = new Date();
  const today = now.toISOString().substring(0, 10);
  if (now.getHours() !== 2 || lastNightlyRun === today) return;
  lastNightlyRun = today;

  try {
    const networkPath = loadSettings().network_backup_path;
    if (networkPath) {
      await backup.createNetworkBackup(networkPath);
      logger.info('[Nachtlauf] Netzwerk-Backup erfolgreich.');
    } else {
      await backup.createBackup('nightly');
      logger.info('[Nachtlauf] Lokales Backup erfolgreich.');
    }
  } catch (err) {
    logger.error('[Nachtlauf] Backup fehlgeschlagen', err);
  }

  try {
    db_module.runMaintenance();
    auth.cleanupExpiredSessions();
    specs.sweepOrphanImages();
  } catch (err) {
    logger.error('[Nachtlauf] Wartung fehlgeschlagen', err);
  }
}, 60 * 1000);

// ─── UPDATE PER ZIP (Drag & Drop in den Einstellungen) ─────────────────────────

app.post('/api/system/update', requireAdmin, updateUpload.single('updateFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Keine ZIP-Update-Datei hochgeladen' });
  }

  const tempFilePath = req.file.path;
  const fail = (status, message) => {
    try { fs.unlinkSync(tempFilePath); } catch (e) {}
    return res.status(status).json({ error: message });
  };

  try {
    const zip = new AdmZip(tempFilePath);
    const zipEntries = zip.getEntries();
    if (!zipEntries || zipEntries.length === 0) return fail(400, 'Die hochgeladene ZIP-Datei ist leer.');

    // macOS-Metadaten und versteckte Systemdateien ignorieren
    const validEntries = zipEntries.filter(e => {
      const name = e.entryName;
      return !name.startsWith('__MACOSX/') &&
             !name.startsWith('__MACOSX\\') &&
             !name.endsWith('.DS_Store') &&
             !path.basename(name).startsWith('._');
    });
    if (validEntries.length === 0) return fail(400, 'Keine gültigen Dateien im ZIP-Archiv gefunden.');

    // Gemeinsamen Ordner im ZIP erkennen (z. B. wawi/ oder wawi-update/)
    let prefix = '';
    const topFolder = validEntries[0].entryName.split('/')[0];
    if (topFolder && validEntries.every(e => e.entryName.startsWith(topFolder + '/') || e.entryName === topFolder)) {
      prefix = topFolder + '/';
    }

    // Muss ein TechWaWi-Paket sein: package.json im Hauptordner mit passendem Namen
    const pkgEntry = validEntries.find(e => !e.isDirectory && e.entryName === prefix + 'package.json');
    if (!pkgEntry) return fail(400, 'Ungültige Update-Datei! Keine package.json gefunden. Bitte lade die korrekte Update-ZIP hoch.');
    let newPkg;
    try {
      newPkg = JSON.parse(zip.readAsText(pkgEntry));
    } catch (e) {
      return fail(400, 'Ungültige Update-Datei! Die package.json ist beschädigt.');
    }
    if (newPkg.name !== 'wawi-tech') {
      return fail(400, `Ungültige Update-Datei! (package.name = "${newPkg.name}", erwartet: "wawi-tech")`);
    }
    const mEntry = validEntries.find(e => !e.isDirectory && e.entryName === prefix + updater.MANIFEST);
    if (!mEntry && !validEntries.some(e => e.entryName === prefix + 'server.js')) {
      return fail(400, 'Ungültige Update-Datei! server.js fehlt im Paket.');
    }

    const oldPkg = readPackageJson();
    const depsChanged = JSON.stringify(oldPkg.dependencies || {}) !== JSON.stringify(newPkg.dependencies || {});

    const preBackups = async () => {
      // Sicherung vor dem Einspielen
      try {
        await backup.createBackup('auto-pre-update', { files: false }); // nur die Datenbank: ein Update fasst Nutzerdateien nie an
      } catch (bErr) {
        logger.warn('[Update] Automatisches Backup vor dem Update fehlgeschlagen', bErr.message);
      }

      // Programmcode sichern, damit sich die vorige Version per „bash wawi.sh rollback“ herstellen lässt
      try {
        const snapFile = codeSnap.createSnapshot();
        logger.info('[Update] Code-Sicherung angelegt: ' + path.basename(snapFile));
      } catch (sErr) {
        logger.warn('[Update] Code-Sicherung fehlgeschlagen', sErr.message);
      }

    };
    const finish = (stats) => {
      const { filesUpdated, filesSame, removedN } = stats;
      try { fs.unlinkSync(tempFilePath); } catch (e) {}
      logger.info(`[Update] ${oldPkg.version} → ${newPkg.version}: ${filesUpdated} Dateien aktualisiert, ${filesSame} unverändert${removedN ? ', ' + removedN + ' entfernt' : ''}, durch ${req.user.name}.`);
      res.json({ success: true, message: `Update auf Version ${newPkg.version} erfolgreich! ${filesUpdated} Dateien geändert (${filesSame} unverändert${removedN ? ', ' + removedN + ' entfernt' : ''}). Der Server startet in Kürze neu...`, filesUpdated, filesRemoved: removedN || 0, version: newPkg.version });
      const restart = () => codeSnap.restartSelf(logger);
      try { monitor.event('info', 'update', 'Update eingespielt, Server startet neu'); } catch (e) {}
      if (depsChanged) {
        logger.info('[Update] Abhängigkeiten haben sich geändert – npm install läuft...');
        exec('npm install --omit=dev', { cwd: __dirname, timeout: 10 * 60 * 1000 }, (err, stdout, stderr) => {
          if (err) logger.error('[Update] npm install fehlgeschlagen', stderr || err.message);
          else logger.info('[Update] npm install erfolgreich abgeschlossen.');
          restart();
        });
      } else { setTimeout(restart, 300); }
    };
    if (mEntry) {   // Manifest-Paket (Voll oder Delta): gegen die Festplatte prüfen, dann über Zwischenordner einspielen
      let m;
      try { m = JSON.parse(zip.readAsText(mEntry)); } catch (e) { return fail(400, 'Das Manifest im Paket ist beschädigt.'); }
      if (m.format !== 1 || m.name !== 'wawi-tech' || m.version !== newPkg.version || !m.files) return fail(400, 'Das Manifest passt nicht zur package.json des Pakets.');
      const byName = new Map();
      validEntries.forEach(e => { if (e.isDirectory) return; let r = e.entryName; if (prefix && r.startsWith(prefix)) r = r.slice(prefix.length); byName.set(r, e); });
      const getData = rel => { const e = byName.get(rel); return e ? e.getData() : null; };
      const pl = updater.plan(__dirname, m, getData);
      if (pl.bad.length) return fail(400, `Das Paket ist beschädigt (Prüfsumme falsch bei ${pl.bad.length} Datei${pl.bad.length === 1 ? '' : 'en'}, z. B. ${pl.bad[0]}). Bitte neu herunterladen.`);
      if (pl.missing.length) return fail(409, `Dieses Delta passt nicht zur installierten Version ${oldPkg.version}: ${pl.missing.length} Datei${pl.missing.length === 1 ? '' : 'en'} fehlen im Paket (z. B. ${pl.missing.slice(0, 3).join(', ')}). Bitte erst die Zwischenversionen einspielen oder ein Paket mit „--since ${oldPkg.version}“ bzw. das Voll-Paket verwenden. Es wurde nichts geändert.`);
      if (req.query.dry) { try { fs.unlinkSync(tempFilePath); } catch (e) {} return res.json({ dry: true, version: newPkg.version, from: oldPkg.version, update: pl.need.length, same: pl.same.length, remove: pl.remove, files: pl.need.slice(0, 80) }); }
      await preBackups();
      let applied;
      try { applied = updater.apply(__dirname, pl, getData, path.join(__dirname, 'data', 'update-staging'), m); }
      catch (e) { logger.error('[Update] Einspielen fehlgeschlagen, alter Stand wurde wiederhergestellt', e); return fail(500, 'Das Einspielen ist fehlgeschlagen, der alte Stand wurde wiederhergestellt: ' + e.message); }
      applied.cleanup();
      return finish({ filesUpdated: pl.need.length, filesSame: pl.same.length, removedN: pl.remove.length });
    }

    await preBackups();

    const targetDir = __dirname;
    let filesUpdated = 0, filesSame = 0;

    validEntries.forEach(entry => {
      if (entry.isDirectory) return;
      let relativePath = entry.entryName;
      if (prefix && relativePath.startsWith(prefix)) relativePath = relativePath.slice(prefix.length);
      if (!relativePath) return;

      // Datenbank, Nutzerdaten und Uploads niemals überschreiben
      if (
        relativePath.startsWith('data/') ||
        relativePath.startsWith('data\\') ||
        relativePath.startsWith('public/uploads/') ||
        /\.db(-journal|-wal|-shm)?$/.test(relativePath) ||
        relativePath.startsWith('node_modules/') ||
        relativePath === '.env'
      ) {
        return;
      }

      const fullPath = path.resolve(targetDir, relativePath);
      if (!fullPath.startsWith(targetDir + path.sep)) {
        logger.warn(`[Update] Ungültiger Pfad blockiert: ${entry.entryName}`);
        return;
      }

      // Unveränderte Dateien nicht neu schreiben (schneller, schont die Platte)
      const data = entry.getData();
      try { const st = fs.statSync(fullPath); if (st.isFile() && st.size === data.length && fs.readFileSync(fullPath).equals(data)) { filesSame++; return; } } catch (e) { /* neu */ }
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, data);
      if (/\.sh$/.test(fullPath)) { try { fs.chmodSync(fullPath, 0o755); } catch (e) {} }
      filesUpdated++;
    });

    try { fs.unlinkSync(tempFilePath); } catch (e) {}
    logger.info(`[Update] ${oldPkg.version} → ${newPkg.version}: ${filesUpdated} Dateien aktualisiert, ${filesSame} unverändert, durch ${req.user.name}.`);

    res.json({
      success: true,
      message: `Update auf Version ${newPkg.version} erfolgreich! ${filesUpdated} Dateien geändert (${filesSame} unverändert). Der Server startet in Kürze neu...`,
      filesUpdated,
      version: newPkg.version
    });

    const restart = () => codeSnap.restartSelf(logger);

    try { monitor.event('info', 'update', 'Update eingespielt, Server startet neu'); } catch (e) {}
    if (depsChanged) {
      // Neue Abhängigkeiten erst vollständig installieren, dann neu starten
      logger.info('[Update] Abhängigkeiten haben sich geändert – npm install läuft...');
      exec('npm install --omit=dev', { cwd: targetDir, timeout: 10 * 60 * 1000 }, (err, stdout, stderr) => {
        if (err) logger.error('[Update] npm install fehlgeschlagen', stderr || err.message);
        else logger.info('[Update] npm install erfolgreich abgeschlossen.');
        restart();
      });
    } else {
      setTimeout(restart, 300);
    }
  } catch (err) {
    logger.error('[Update] Fehler beim Entpacken', err);
    return fail(500, 'Fehler beim Entpacken des Updates: ' + err.message);
  }
});

// ─── ANMELDUNG MIT POCKET ID / OIDC (seit 3.2, optional) ─────────────────────
oidc.register(app, {
  getDb, auth, logger,
  getConfig: () => {
    const s = cachedSettings();
    return { enabled: !!s.oidc_enabled, issuer: s.oidc_issuer || '', clientId: s.oidc_client_id || '', clientSecret: s.oidc_client_secret || '', label: s.oidc_label || '', publicUrl: s.oidc_public_url || '' };
  }
});

// ─── ROLLEN & RECHTE (seit 3.4) ───────────────────────────────────────────────
perms.register(app, { getDb, logger, requireAdmin });

// ─── VERMIETUNG & RECHNUNGEN (seit 3.0) ───────────────────────────────────────
// Eigenes Modul in billing/ – alle Routen unter /api/billing, Recht „Darf Rechnungen schreiben“
try {
  billing.register(app, { getDb, logger, dataDir: path.join(__dirname, 'data') });
  try { db_module.migrateCaseLocations(); } catch (e) { logger.error('[Cases] Lagerort-Übernahme fehlgeschlagen: ' + e.message); }
  try { const n = db_module.migrateProducts(); if (n) logger.info(`[Produkte] ${n} Artikel Produkten zugeordnet`); } catch (e) { logger.error('[Produkte] Übernahme fehlgeschlagen: ' + e.message); }
} catch (e) {
  logger.error('Rechnungsmodul konnte nicht geladen werden', e);
}

// ─── FINANZEN / EINNAHMEN-ÜBERSCHUSS-RECHNUNG (seit 3.3) ─────────────────────
try {
  require('./cables').register(app, { getDb, logger });
  require('./events').register(app, { getDb, logger });
  require('./bulk').register(app, { getDb, logger });
  repairs.register(app, { getDb, logger });
  checks.register(app, { getDb, logger });
  itemLinks.register(app, { getDb, logger });
  itemSets.register(app, { getDb, logger });
  plaus.register(app, { getDb, logger });
  dispo.register(app, { getDb, logger });
  itemfile.register(app, { getDb, logger });
  team.register(app, { getDb, logger });
  require('./loading').register(app, { getDb, logger });
  require('./loans').register(app, { getDb, logger });
  require('./schedule').register(app, { getDb, logger });
  require('./tasks').register(app, { getDb, logger });
  require('./crew').register(app, { getDb, logger });
  ['weather', 'expenses', 'followup', 'insurance', 'power', 'guides', 'offerlink', 'safety', 'live', 'counter', 'patch', 'timer', 'signal'].forEach(m => require('./' + m).register(app, { getDb, logger })); // seit 3.411.18
  require('./reminders').register(app, { getDb, logger, requireAdmin, loadSettings, saveSettings });
  require('./modules').register(app, { getDb, logger });
  require('./assistant').register(app, { getDb, logger }); // seit 3.411.34
  monitor.register(app, { getDb, logger, requireAdmin });
  require('./timetrack').register(app, { getDb, logger });
  require('./catering').register(app, { getDb, logger });
  require('./advancing').register(app, { getDb, logger });
  require('./controlling').register(app, { getDb, logger });
  require('./assets').register(app, { getDb, logger });
  require('./absences').register(app, { getDb, logger });
  require('./handover').register(app, { getDb, logger });
  require('./contracts').register(app, { getDb, logger });
  require('./projcables').register(app, { getDb, logger });
  require('./studio/routes').register(app, { getDb, logger, dataDir: path.join(__dirname, 'data') });
  require('./inventory').register(app, { getDb, logger });
  require('./exportnames').register(app, { getDb });
  require('./files').register(app, { getDb, logger, dataDir: path.join(__dirname, 'data') });
  require('./projshare').register(app, { getDb, logger, dataDir: path.join(__dirname, 'data') });
  require('./finance').register(app, { getDb, logger, dataDir: path.join(__dirname, 'data') });
} catch (e) {
  logger.error('Finanzmodul konnte nicht geladen werden', e);
}

// Fehler aus Uploads & Co. als JSON statt HTML-Fehlerseite zurückgeben
app.use('/api', (err, req, res, next) => {
  if (err) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : (err.status || 500);
    if (status >= 500) logger.error(`Fehler bei ${req.method} ${req.originalUrl}`, err);
    return res.status(status).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Die Datei ist zu groß.' : (err.message || 'Interner Fehler') });
  }
  next();
});

app.get('/sd/plugin/:deck', sdRelay.pluginDownload); // geschützt über den Schlüssel in der Adresse

// ─── HTML FALLBACK ROUTING ────────────────────────────────────────────────────

app.get('*', (req, res, next) => {
  if (req.method === 'GET' && req.accepts('html') && !req.path.startsWith('/api/')) {
    const cleanPath = req.path.replace(/^\/+|\/+$/g, '');
    const targetFile = cleanPath === '' ? 'index.html' : `${cleanPath}.html`;
    const fullPath = path.join(__dirname, 'public', targetFile);
    if (fs.existsSync(fullPath)) {
      return res.sendFile(fullPath);
    }
    // Unbekannte Seite: gebrandete 404-Seite statt stillschweigend die Übersicht (Dateien mit Endung laufen weiter wie bisher)
    const nf = path.join(__dirname, 'public', '404.html');
    if (cleanPath && !/\.[A-Za-z0-9]{1,6}$/.test(cleanPath) && fs.existsSync(nf)) return res.status(404).sendFile(nf);
    const indexPath = path.join(__dirname, 'public', 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
  }
  next();
});

// ─── START ────────────────────────────────────────────────────────────────────

// Unbekannte API-Routen sauber mit 404 beantworten
app.get('/api/sd/info', requireAuth, (req, res) => res.json({ key: sdRelay.relayKey() }));
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API-Route nicht gefunden' });
});

// Wartung beim Start
try {
  db_module.runMaintenance();
  auth.cleanupExpiredSessions();
  specs.sweepOrphanImages();
  specs.resumeQueue();
} catch (e) {
  logger.error('Wartung beim Start fehlgeschlagen', e);
}

// Einmalig: Testprojekt mit Musterplänen (Site + Truss) anlegen
try {
  const db = getDb();
  db.exec('CREATE TABLE IF NOT EXISTS seeds (key TEXT PRIMARY KEY)');
  if (!db.prepare('SELECT 1 FROM seeds WHERE key = ?').get('demo-plans-3112')) {
    const demo = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'demo-plans.json'), 'utf8'));
    const pid = uuidv4();
    db.prepare('INSERT INTO projects (id, name, description) VALUES (?, ?, ?)').run(pid, demo.name, demo.description);
    demo.plans.forEach(pl => db.prepare('INSERT INTO project_plans (id, project_id, kind, name, data, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(uuidv4(), pid, pl.kind, pl.name, JSON.stringify(pl.data), 'Muster', 'Muster'));
    db.prepare('INSERT INTO seeds (key) VALUES (?)').run('demo-plans-3112');
  }
} catch (e) { console.error('Demo-Pläne:', e.message); }
const httpServer = app.listen(PORT, '0.0.0.0', () => {
  setTimeout(() => { try { const n = db_module.cleanOrphans(); if (n) logger.info(`[Aufräumen] ${n} Reste endgültig gelöschter Projekte entfernt.`); } catch (e) { logger.error('[Aufräumen]', e); } }, 15000).unref();
  logger.info(`🚀 TechWaWi v${APP_VERSION} gestartet auf Port ${PORT}`);
  console.log(`\n🚀 WaWi läuft auf http://0.0.0.0:${PORT}`);
  console.log(`   Lokal: http://localhost:${PORT}`);
  console.log(`   Im Netzwerk: http://<VM-IP>:${PORT}\n`);
});
sdRelay.attach(httpServer);
// Hinter einem Reverse-Proxy (nginx, Nginx Proxy Manager, Cloudflare) muss Node Verbindungen länger offen halten als der Proxy.
// Sonst schließt Node eine Keep-Alive-Verbindung (Standard 5 s), während der Proxy sie gerade wiederverwendet: Ergebnis sporadisch 502.
httpServer.keepAliveTimeout = 65000; httpServer.headersTimeout = 66000;
// HTTPS zusätzlich (für Mikrofon/Messung im Browser: getUserMedia braucht einen sicheren Kontext).
// Selbst signiertes Zertifikat wird beim ersten Start mit openssl erzeugt (data/tls). Abschalten: HTTPS_PORT=0
(() => {
  const HTTPS_PORT = process.env.HTTPS_PORT != null ? +process.env.HTTPS_PORT : 3443; if (!HTTPS_PORT) return;
  try {
    const dir = path.join(__dirname, 'data', 'tls'), key = path.join(dir, 'key.pem'), crt = path.join(dir, 'cert.pem');
    if (!fs.existsSync(key) || !fs.existsSync(crt)) {
      fs.mkdirSync(dir, { recursive: true });
      const ips = Object.values(require('os').networkInterfaces()).flat().filter(i => i && i.family === 'IPv4').map(i => 'IP:' + i.address);
      require('child_process').execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '3650', '-keyout', key, '-out', crt, '-subj', '/CN=TechWaWi', '-addext', 'subjectAltName=' + ['DNS:localhost', 'DNS:techwawi.local', ...ips].join(',')], { stdio: 'ignore' });
    }
    const httpsServer = require('https').createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(crt) }, app); httpsServer.keepAliveTimeout = 65000; httpsServer.headersTimeout = 66000; sdRelay.attach(httpsServer); httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => console.log(`   Gesichert (Mikrofon/Messung): https://<VM-IP>:${HTTPS_PORT}  (Zertifikatswarnung einmal bestätigen)\n`));
  } catch (e) { logger.warn('HTTPS nicht gestartet (openssl fehlt?): ' + e.message); }
})();
