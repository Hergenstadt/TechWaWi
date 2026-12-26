const crypto = require('crypto');

// ─── PASSWÖRTER ────────────────────────────────────────────────────────────────
// Neues Format: pbkdf2$<iterationen>$<salt>$<hash>
// Altes Format (bis v2.0.1): <salt>:<hash> mit 1000 Iterationen – wird weiterhin
// akzeptiert und beim nächsten erfolgreichen Login automatisch umgeschlüsselt.

const PBKDF2_ITERATIONS = 210000;
const LEGACY_ITERATIONS = 1000;
const KEY_LENGTH = 64;
const DIGEST = 'sha512';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(String(password), salt, PBKDF2_ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  password = String(password);

  if (storedHash.startsWith('pbkdf2$')) {
    const [, iterStr, salt, originalHash] = storedHash.split('$');
    const iterations = parseInt(iterStr, 10);
    if (!iterations || !salt || !originalHash) return false;
    const hash = crypto.pbkdf2Sync(password, salt, iterations, KEY_LENGTH, DIGEST).toString('hex');
    return safeEqualHex(hash, originalHash);
  }

  if (storedHash.includes(':')) {
    const [salt, originalHash] = storedHash.split(':');
    const hash = crypto.pbkdf2Sync(password, salt, LEGACY_ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
    return safeEqualHex(hash, originalHash);
  }

  // Klartext-Altlast: nur exakt dieses Passwort ist gültig
  return password === storedHash;
}

// Mindestanforderung für neue Passwörter (seit 3.1)
const WEAK = new Set(['12345678', '123456789', '1234567890', 'passwort', 'password', 'qwertz123', 'qwerty123', 'abcdefgh', '11111111', '00000000']);
function passwordProblem(password) {
  const p = String(password || '');
  if (p.length < 8) return 'Das Passwort muss mindestens 8 Zeichen lang sein.';
  if (p.length > 200) return 'Das Passwort ist zu lang.';
  if (WEAK.has(p.toLowerCase()) || /^(.)\1+$/.test(p)) return 'Dieses Passwort ist zu leicht zu erraten.';
  return null;
}

function needsRehash(storedHash) {
  if (!storedHash || !storedHash.startsWith('pbkdf2$')) return true;
  const iterations = parseInt(storedHash.split('$')[1], 10);
  return iterations < PBKDF2_ITERATIONS;
}

// ─── SITZUNGEN (persistent in der Datenbank) ───────────────────────────────────
// Sitzungen überleben dadurch Neustarts und Updates. In der DB liegt nur ein
// SHA-256-Hash des Tokens, nie das Token selbst.

const SESSION_DAYS = 30;

function db() {
  // Lazy require, weil database.js seinerseits auth.js benötigt
  return require('./database').getDb();
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

// ─── ABMELDUNG BEI INAKTIVITÄT (seit 3.1) ──────────────────────────────────────
// Zählt nur echte Nutzeraktivität (Klicks, Tippen, Scannen). Der Browser markiert
// solche Anfragen mit dem Header „x-wawi-activity: 1“ und schickt bei längerem
// Arbeiten ohne Serveranfrage (z. B. Tippen im Rechnungseditor) einen Herzschlag.
// Hintergrundabfragen (Statusabfragen, Bilder, PDF-Links) verlängern die Sitzung nicht.
const DEFAULT_IDLE_MINUTES = 30;
const ACTIVITY_WRITE_INTERVAL_MS = 30 * 1000; // DB höchstens alle 30 s aktualisieren
let idleMinutesProvider = () => DEFAULT_IDLE_MINUTES;

function setIdleMinutesProvider(fn) { idleMinutesProvider = fn; }

function getIdleMinutes() {
  const n = Number(idleMinutesProvider());
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 24 * 60) : DEFAULT_IDLE_MINUTES;
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db().prepare('INSERT INTO sessions (token_hash, user_id, expires_at, last_activity_at) VALUES (?, ?, ?, ?)')
    .run(tokenHash(token), user.id, expiresAt, new Date().toISOString());
  return { token, session: sessionFromUser(user, expiresAt) };
}

function sessionFromUser(user, expiresAt) {
  const permsMod = require('./perms');
  const perms = permsMod.effective(db(), user);
  return {
    userId: user.id,
    name: user.name,
    role: user.role || 'user',
    avatar: user.avatar,
    color: user.color,
    profile_picture: user.profile_picture || null,
    can_invoice: permsMod.anyBilling(perms), // Kompatibilität: Zugriff auf Vermietung/Finanzen
    perms,
    expiresAt
  };
}

// Liefert immer die aktuellen Nutzerdaten (Rolle, Name) – Änderungen an einem
// Nutzer wirken also sofort, gelöschte Nutzer verlieren sofort den Zugang.
// Ergebnis: { session } oder { session: null, reason: 'expired' | 'idle' | 'unknown' }
function resolveSession(token, opts = {}) {
  if (!token) return { session: null, reason: 'unknown' };
  const hash = tokenHash(token);
  const row = db().prepare(`
    SELECT s.expires_at, s.last_activity_at, u.*
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hash);
  if (!row) return { session: null, reason: 'unknown' };
  const now = Date.now();
  if (new Date(row.expires_at).getTime() < now) {
    destroySession(token);
    return { session: null, reason: 'expired' };
  }
  const idleMin = getIdleMinutes();
  if (!row.last_activity_at) {
    // Sitzung von vor 3.1: ab jetzt zählen statt sofort abzumelden
    db().prepare('UPDATE sessions SET last_activity_at = ? WHERE token_hash = ?').run(new Date(now).toISOString(), hash);
    return { session: sessionFromUser(row, row.expires_at) };
  }
  const last = new Date(row.last_activity_at).getTime() || now;
  if (idleMin > 0 && now - last > idleMin * 60 * 1000) {
    destroySession(token);
    return { session: null, reason: 'idle' };
  }
  if (opts.activity && now - last > ACTIVITY_WRITE_INTERVAL_MS) {
    db().prepare('UPDATE sessions SET last_activity_at = ? WHERE token_hash = ?').run(new Date(now).toISOString(), hash);
  }
  return { session: sessionFromUser(row, row.expires_at) };
}

function getSession(token, opts) {
  return resolveSession(token, opts).session;
}

function destroySession(token) {
  if (!token) return;
  db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash(token));
}

function destroyUserSessions(userId, exceptToken = null) {
  if (exceptToken) {
    db().prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, tokenHash(exceptToken));
  } else {
    db().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }
}

function cleanupExpiredSessions() {
  try {
    db().prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString());
  } catch (e) { /* Tabelle evtl. noch nicht vorhanden */ }
}

// ─── LOGIN-SCHUTZ (Brute-Force-Bremse) ────────────────────────────────────────

const loginAttempts = new Map(); // key -> { count, firstAt }
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

// Zusätzlich je Nutzername über alle IPs hinweg (gegen verteiltes Raten), seit 3.1
const MAX_ATTEMPTS_PER_USER = 30;
function userKey(key) { return 'user|' + String(key).split('|').slice(1).join('|'); }

function blocked(k, max) {
  const entry = loginAttempts.get(k);
  if (!entry) return false;
  if (Date.now() - entry.firstAt > WINDOW_MS) { loginAttempts.delete(k); return false; }
  return entry.count >= max;
}

function isLoginBlocked(key) {
  return blocked(key, MAX_ATTEMPTS) || blocked(userKey(key), MAX_ATTEMPTS_PER_USER);
}

function bump(k) {
  const entry = loginAttempts.get(k);
  if (!entry || Date.now() - entry.firstAt > WINDOW_MS) loginAttempts.set(k, { count: 1, firstAt: Date.now() });
  else entry.count++;
}

function registerFailedLogin(key) {
  bump(key);
  bump(userKey(key));
  if (loginAttempts.size > 5000) { // Speicher begrenzen
    const cutoff = Date.now() - WINDOW_MS;
    for (const [k, v] of loginAttempts) if (v.firstAt < cutoff) loginAttempts.delete(k);
  }
}

function resetLoginAttempts(key) {
  loginAttempts.delete(key);
}

function activeSessionsByUser() {
  return db().prepare(`SELECT u.id, u.name, COUNT(s.token_hash) AS sessions, MAX(s.last_activity_at) AS last_activity
    FROM users u LEFT JOIN sessions s ON s.user_id = u.id AND s.expires_at > ? GROUP BY u.id ORDER BY u.name COLLATE NOCASE`).all(new Date().toISOString());
}

module.exports = {
  hashPassword,
  verifyPassword,
  needsRehash,
  createSession,
  getSession,
  resolveSession,
  setIdleMinutesProvider,
  getIdleMinutes,
  DEFAULT_IDLE_MINUTES,
  destroySession,
  destroyUserSessions,
  cleanupExpiredSessions,
  isLoginBlocked,
  passwordProblem,
  activeSessionsByUser,
  registerFailedLogin,
  resetLoginAttempts
};
