// ═══════════════════════════════════════════════════════════════════════════════
// Anmeldung per OpenID Connect (z. B. Pocket ID) – zusätzlich zur Passwort-Anmeldung
// Ablauf: Authorization Code + PKCE (S256), state und nonce einmalig, ID-Token wird
// per JWKS-Signatur, iss, aud, exp und nonce geprüft. Danach normale TechWaWi-Sitzung.
// Zuordnung: nur über die bestätigte E-Mail (email_verified) – Nutzer werden nie automatisch angelegt.
// ═══════════════════════════════════════════════════════════════════════════════

const crypto = require('crypto');

const PENDING = new Map(); // state -> { verifier, nonce, next, at }
const PENDING_MS = 10 * 60 * 1000;
let discoveryCache = { issuer: null, at: 0, doc: null, jwks: null, jwksAt: 0 };

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function normIssuer(i) { return String(i || '').trim().replace(/\/+$/, ''); }

async function discover(issuer, force) {
  issuer = normIssuer(issuer);
  if (!/^https?:\/\//.test(issuer)) throw new Error('Bitte die Adresse des Anbieters mit https:// angeben.');
  if (!force && discoveryCache.issuer === issuer && Date.now() - discoveryCache.at < 3600 * 1000) return discoveryCache.doc;
  const r = await fetch(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Anbieter antwortet mit Fehler ${r.status} (stimmt die Adresse?)`);
  const doc = await r.json();
  if (normIssuer(doc.issuer) !== issuer) throw new Error(`Issuer passt nicht: Anbieter meldet „${doc.issuer}“.`);
  discoveryCache = { issuer, at: Date.now(), doc, jwks: null, jwksAt: 0 };
  return doc;
}

async function jwks(doc, force) {
  if (!force && discoveryCache.jwks && Date.now() - discoveryCache.jwksAt < 3600 * 1000) return discoveryCache.jwks;
  const r = await fetch(doc.jwks_uri, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('Schlüssel des Anbieters (JWKS) nicht abrufbar.');
  discoveryCache.jwks = (await r.json()).keys || [];
  discoveryCache.jwksAt = Date.now();
  return discoveryCache.jwks;
}

const ALGS = {
  RS256: { hash: 'sha256' }, RS384: { hash: 'sha384' }, RS512: { hash: 'sha512' },
  PS256: { hash: 'sha256', padding: crypto.constants.RSA_PKCS1_PSS_PADDING },
  ES256: { hash: 'sha256', dsaEncoding: 'ieee-p1363' }, ES384: { hash: 'sha384', dsaEncoding: 'ieee-p1363' },
  EdDSA: { hash: null }
};

async function verifyIdToken(idToken, doc, cfg, nonce) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Ungültiges ID-Token.');
  const header = JSON.parse(fromB64url(parts[0]).toString('utf8'));
  const claims = JSON.parse(fromB64url(parts[1]).toString('utf8'));
  const alg = ALGS[header.alg];
  if (!alg) throw new Error(`Signaturverfahren ${header.alg} wird nicht unterstützt.`);
  let keys = await jwks(doc);
  let jwk = keys.find(k => (!header.kid || k.kid === header.kid) && (!k.use || k.use === 'sig'));
  if (!jwk) { keys = await jwks(doc, true); jwk = keys.find(k => !header.kid || k.kid === header.kid); } // Schlüsselwechsel
  if (!jwk) throw new Error('Passender Schlüssel des Anbieters nicht gefunden.');
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const data = Buffer.from(`${parts[0]}.${parts[1]}`);
  const sig = fromB64url(parts[2]);
  const ok = alg.hash === null
    ? crypto.verify(null, data, key, sig)
    : crypto.verify(alg.hash, data, { key, padding: alg.padding, dsaEncoding: alg.dsaEncoding }, sig);
  if (!ok) throw new Error('Signatur des ID-Tokens ist ungültig.');
  const now = Math.floor(Date.now() / 1000);
  if (normIssuer(claims.iss) !== normIssuer(cfg.issuer)) throw new Error('ID-Token stammt von einem anderen Anbieter.');
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(cfg.clientId)) throw new Error('ID-Token ist nicht für TechWaWi ausgestellt.');
  if (!claims.exp || claims.exp < now - 60) throw new Error('ID-Token ist abgelaufen.');
  if (claims.nonce !== nonce) throw new Error('Anmeldung konnte nicht zugeordnet werden (nonce).');
  return claims;
}

function cleanup() {
  const cut = Date.now() - PENDING_MS;
  for (const [k, v] of PENDING) if (v.at < cut) PENDING.delete(k);
}

function safeNext(n) {
  n = String(n || '');
  return /^\/(?!\/)[^\\]*$/.test(n) && !/^\/login/.test(n) ? n : '/index.html';
}

/**
 * @param app Express-App
 * @param ctx { getDb, auth, logger, getConfig: () => ({enabled, issuer, clientId, clientSecret, label, publicUrl}) }
 */
function register(app, ctx) {
  const { getDb, auth, logger, getConfig } = ctx;
  try { getDb().exec('ALTER TABLE users ADD COLUMN oidc_sub TEXT'); } catch (e) { /* vorhanden */ }

  const redirectUri = (req, cfg) => `${(cfg.publicUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '')}/api/auth/oidc/callback`;
  const fail = (res, msg) => res.redirect(`/login.html?oidc_error=${encodeURIComponent(msg)}`);

  // Öffentlich: Soll die Login-Seite den Button zeigen?
  app.get('/api/auth/oidc/config', (req, res) => {
    const cfg = getConfig();
    res.json({ enabled: !!(cfg.enabled && cfg.issuer && cfg.clientId), label: cfg.label || 'Mit Pocket ID anmelden' });
  });

  app.get('/api/auth/oidc/start', async (req, res) => {
    const cfg = getConfig();
    if (!(cfg.enabled && cfg.issuer && cfg.clientId)) return fail(res, 'Die Anmeldung mit Pocket ID ist nicht eingerichtet.');
    try {
      const doc = await discover(cfg.issuer);
      cleanup();
      const state = b64url(crypto.randomBytes(24));
      const nonce = b64url(crypto.randomBytes(24));
      const verifier = b64url(crypto.randomBytes(32));
      PENDING.set(state, { verifier, nonce, next: safeNext(req.query.next), at: Date.now() });
      const u = new URL(doc.authorization_endpoint);
      u.search = new URLSearchParams({
        response_type: 'code', client_id: cfg.clientId, redirect_uri: redirectUri(req, cfg), scope: 'openid email profile',
        state, nonce, code_challenge: b64url(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256'
      }).toString();
      res.redirect(u.toString());
    } catch (e) {
      logger.warn('[OIDC] Start fehlgeschlagen', e.message);
      fail(res, `Pocket ID nicht erreichbar: ${e.message}`);
    }
  });

  app.get('/api/auth/oidc/callback', async (req, res) => {
    const cfg = getConfig();
    const p = PENDING.get(String(req.query.state || ''));
    if (p) PENDING.delete(String(req.query.state));
    if (req.query.error) return fail(res, `Pocket ID meldet: ${req.query.error_description || req.query.error}`);
    if (!p || Date.now() - p.at > PENDING_MS) return fail(res, 'Die Anmeldung ist abgelaufen – bitte noch einmal versuchen.');
    try {
      const doc = await discover(cfg.issuer);
      const body = new URLSearchParams({ grant_type: 'authorization_code', code: String(req.query.code || ''), redirect_uri: redirectUri(req, cfg), client_id: cfg.clientId, code_verifier: p.verifier });
      const headers = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' };
      if (cfg.clientSecret) headers.authorization = 'Basic ' + Buffer.from(`${encodeURIComponent(cfg.clientId)}:${encodeURIComponent(cfg.clientSecret)}`).toString('base64');
      const r = await fetch(doc.token_endpoint, { method: 'POST', headers, body, signal: AbortSignal.timeout(15000) });
      const tok = await r.json().catch(() => ({}));
      if (!r.ok || !tok.id_token) throw new Error(tok.error_description || tok.error || `Token-Abruf fehlgeschlagen (${r.status})`);
      const claims = await verifyIdToken(tok.id_token, doc, cfg, p.nonce);

      const db = getDb();
      // Zuordnung ausschließlich über die bestätigte E-Mail – keine Neuanlage von Nutzern
      const email = String(claims.email || '').trim();
      const verified = claims.email_verified === true || claims.email_verified === 'true';
      if (!email || !verified) return fail(res, 'Pocket ID hat keine bestätigte E-Mail-Adresse übermittelt.');
      const user = db.prepare('SELECT * FROM users WHERE email IS NOT NULL AND LOWER(email) = LOWER(?)').get(email);
      if (!user) {
        logger.warn(`[OIDC] Kein TechWaWi-Nutzer mit E-Mail ${email}`);
        return fail(res, `Zu „${email}“ gibt es keinen TechWaWi-Nutzer. Ein Admin muss die E-Mail beim Nutzer hinterlegen.`);
      }
      const { token, session } = auth.createSession(user);
      logger.info(`Anmeldung erfolgreich (Pocket ID): ${user.name}`);
      // Token nur im Seiteninhalt übergeben – nie in der Adresse
      res.setHeader('Cache-Control', 'no-store');
      res.type('html').send(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Anmeldung …</title></head><body><script>
try{localStorage.setItem('wawi_token',${JSON.stringify(token)});localStorage.setItem('wawi_user',${JSON.stringify(JSON.stringify(session)).replace(/</g, '\\u003c')});
localStorage.setItem('wawi_last_activity',String(Date.now()));localStorage.setItem('wawi_idle_minutes',${JSON.stringify(String(auth.getIdleMinutes()))});localStorage.removeItem('wawi_logout_reason');}catch(e){}
location.replace(${JSON.stringify(p.next).replace(/</g, '\\u003c')});</script></body></html>`);
    } catch (e) {
      logger.warn('[OIDC] Anmeldung fehlgeschlagen', e.message);
      fail(res, `Anmeldung mit Pocket ID fehlgeschlagen: ${e.message}`);
    }
  });

  // Admin: Einstellungen prüfen (Discovery + JWKS)
  app.post('/api/auth/oidc/test', async (req, res) => {
    if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Nur für Admins.' });
    const cfg = { ...getConfig(), ...(req.body && req.body.issuer ? { issuer: req.body.issuer } : {}) };
    try {
      const doc = await discover(cfg.issuer, true);
      const keys = await jwks(doc, true);
      res.json({ ok: true, issuer: doc.issuer, keys: keys.length, pkce: (doc.code_challenge_methods_supported || []).includes('S256'), redirect_uri: redirectUri(req, cfg) });
    } catch (e) { res.json({ ok: false, error: e.message, redirect_uri: redirectUri(req, cfg) }); }
  });

}

module.exports = { register, _internal: { verifyIdToken, safeNext } };
