// ═══════════════════════════════════════════════════════════════════════════════
// Kanalliste (seit 3.411.22): Eingänge und Monitorwege, vorgeschlagen aus den Bühnenplänen des Projekts, mit getrenntem Haken für Bühne und Pult.
// Der Plan wird nur gelesen. Was schon übernommen ist, erkennt src (Plan:Objekt:Nummer) und wird nie doppelt vorgeschlagen.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), { CSS, H } = require('./guides');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), now = () => new Date().toISOString();
// [Name, Abnahme, 48 V, Stativ]
const V = { gal: 'Galgenstativ', klein: 'kleines Galgenstativ', gerade: 'gerades Stativ', clip: 'Clip' };
const DRUMS = [['Kick', 'Bassdrum-Mikrofon', 0, V.klein], ['Snare oben', 'dynamisches Mikrofon', 0, V.klein], ['Snare unten', 'dynamisches Mikrofon', 0, V.klein], ['Hi-Hat', 'Kleinmembran', 1, V.gal], ['Tom 1', 'Tom-Mikrofon', 0, V.clip], ['Tom 2', 'Tom-Mikrofon', 0, V.clip], ['Standtom', 'Tom-Mikrofon', 0, V.clip], ['Overhead links', 'Kleinmembran', 1, V.gal], ['Overhead rechts', 'Kleinmembran', 1, V.gal]];
const LR = (n, mic, p = 0, st = '') => [[n + ' links', mic, p, st], [n + ' rechts', mic, p, st]], VOX = n => [[n, 'Gesangsmikrofon', 0, V.gal]];
const IN = { drums: () => DRUMS, micSet: () => DRUMS, mic: () => VOX('Mikrofon'), micStandB: () => VOX('Mikrofon'), micHand: () => VOX('Mikrofon'), micSolo: () => VOX('Mikrofon'), micShock: () => [['Mikrofon', 'Großmembran', 1, V.gal]], micDesk: () => [['Tischmikrofon', 'Tischmikrofon', 1, '']], lectern: () => [['Rednerpult', 'Schwanenhals', 1, '']], di: () => [['DI', 'DI-Box', 0, '']], guitar: () => [['Gitarre', 'dynamisches Mikrofon', 0, V.klein]], bass: () => [['Bass', 'DI-Box', 0, '']], keys: () => LR('Keyboard', 'DI-Box'), epiano: () => LR('E-Piano', 'DI-Box'), piano: () => LR('Flügel', 'Kleinmembran', 1, V.gal), upright: () => LR('Klavier', 'Kleinmembran', 1, V.gal), perc: () => LR('Percussion', 'Kleinmembran', 1, V.gal), dj: () => LR('DJ', 'DI-Box'), wlrack: () => [['Funk 1', 'Funkmikrofon', 0, ''], ['Funk 2', 'Funkmikrofon', 0, '']] };
// übliche Reihenfolge am Pult: Schlagzeug, Bass, Gitarre, Tasten, Rest, Gesang zuletzt
const RANK = ['drums', 'micSet', 'perc', 'bass', 'guitar', 'keys', 'epiano', 'piano', 'upright', 'dj', 'di', 'wlrack', 'mic', 'micStandB', 'micHand', 'micSolo', 'micShock', 'micDesk', 'lectern'];
const OUT = { wedge: 'Monitor', floorM: 'Monitor', iem: 'In-Ear', side: 'Sidefill' };
const J = s => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };
function suggest(db, pid) {
  const have = new Set(db.prepare('SELECT src FROM patch_channels WHERE project_id = ? AND src IS NOT NULL').all(pid).map(r => r.src)), out = []; let plans = []; try { plans = db.prepare('SELECT id, name, data FROM project_plans WHERE project_id = ? ORDER BY created_at').all(pid); } catch (e) { /* Pläne fehlen */ }
  plans.forEach(p => {
    const O = J(p.data).objects || [], by = (a, b) => (+a.ach || 9999) - (+b.ach || 9999) || RANK.indexOf(a.lib) - RANK.indexOf(b.lib) || (a.x || 0) - (b.x || 0), rows = [];
    const count = {}; O.filter(o => IN[o.lib]).forEach(o => { count[o.lib] = (count[o.lib] || 0) + 1; }); const nr = {};
    O.filter(o => IN[o.lib]).sort(by).forEach(o => {
      const own = o.asrc || o.amic, T = own ? [[o.asrc || o.label || IN[o.lib]()[0][0], o.amic || IN[o.lib]()[0][1], o.aph ? 1 : 0, '']] : IN[o.lib](), n = count[o.lib] > 1 ? (nr[o.lib] = (nr[o.lib] || 0) + 1) : 0;
      T.forEach((t, i) => rows.push({ src: `${p.id}:${o.id}:${i}`, kind: 'in', ch: T.length === 1 && +o.ach > 0 ? +o.ach : null, name: cut(own ? t[0] : o.label ? (T.length > 1 ? `${o.label} ${t[0].split(' ').pop() === 'links' || t[0].split(' ').pop() === 'rechts' ? t[0].split(' ').pop() : t[0]}` : o.label) : t[0] + (n ? ' ' + n : ''), 60), mic: t[1], p48: o.aph && T.length === 1 ? 1 : t[2], stand: t[3], box: T.length === 1 ? cut(o.abox, 30) : '' }));
    });
    let m = 0; O.filter(o => OUT[o.lib]).sort((a, b) => (a.x || 0) - (b.x || 0)).forEach(o => { m++; rows.push({ src: `${p.id}:${o.id}:o`, kind: 'out', ch: null, name: cut(o.label || `${OUT[o.lib]} ${m}`, 60), mic: '', p48: 0, stand: '', box: cut(o.aout, 30) }); });
    const L = rows.filter(r => !have.has(r.src)); if (L.length) out.push({ id: p.id, name: p.name, rows: L });
  });
  return out;
}
const list = (db, pid) => db.prepare('SELECT * FROM patch_channels WHERE project_id = ? ORDER BY kind, ch').all(pid);
// Was gebraucht wird: Mikrofone, DI, Stative
function kit(L) { const c = {}, add = k => { if (k) c[k] = (c[k] || 0) + 1; }; L.filter(r => r.kind === 'in').forEach(r => { add(r.mic); add(r.stand); }); return Object.entries(c).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'de')); }

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS patch_channels (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'in', ch INTEGER NOT NULL, name TEXT NOT NULL, mic TEXT, p48 INTEGER NOT NULL DEFAULT 0, stand TEXT, box TEXT, note TEXT, src TEXT, stage_at TEXT, stage_name TEXT, desk_at TEXT, desk_name TEXT, trouble TEXT);
    CREATE INDEX IF NOT EXISTS idx_patch_channels ON patch_channels(project_id, kind, ch); CREATE TABLE IF NOT EXISTS patch_links (project_id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);`);
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name, start_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Kanalliste] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const send = (res, db, p) => { const L = list(db, p.id), l = db.prepare('SELECT token FROM patch_links WHERE project_id = ?').get(p.id); res.json({ project: p, rows: L, kit: kit(L), plan: suggest(db, p.id), token: l ? l.token : null }); };
  const own = (db, p, id) => { const r = db.prepare('SELECT * FROM patch_channels WHERE id = ? AND project_id = ?').get(id, p.id); if (!r) throw err('Kanal nicht gefunden', 404); return r; };
  const free = (db, pid, kind) => { const S = new Set(db.prepare('SELECT ch FROM patch_channels WHERE project_id = ? AND kind = ?').all(pid, kind).map(r => r.ch)); let n = 1; while (S.has(n)) n++; return n; }, last = (db, pid, kind) => (db.prepare('SELECT MAX(ch) m FROM patch_channels WHERE project_id = ? AND kind = ?').get(pid, kind).m || 0) + 1;
  const read = b => { const name = cut(b.name, 60); if (!name) throw err('Bitte den Namen eintragen.'); return { name, mic: cut(b.mic, 60) || null, p48: b.p48 ? 1 : 0, stand: cut(b.stand, 60) || null, box: cut(b.box, 30) || null, note: cut(b.note, 300) || null }; };
  const num = v => { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 512) throw err('Bitte eine Kanalnummer von 1 bis 512 eintragen.'); return n; };
  const ins = (db, pid, kind, ch, r, src) => db.prepare('INSERT INTO patch_channels (id, project_id, kind, ch, name, mic, p48, stand, box, note, src) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), pid, kind, ch, r.name, r.mic || null, r.p48 ? 1 : 0, r.stand || null, r.box || null, r.note || null, src || null);
  app.get('/api/projects/:id/patch', wrap((req, res, db, p) => send(res, db, p)));
  app.post('/api/projects/:id/patch', wrap((req, res, db, p) => { const b = req.body || {}, kind = b.kind === 'out' ? 'out' : 'in', r = read(b), ch = b.ch === '' || b.ch == null ? last(db, p.id, kind) : num(b.ch); if (list(db, p.id).length >= 512) throw err('Mehr als 512 Zeilen gehen nicht.'); db.transaction(() => { const o = db.prepare('SELECT id FROM patch_channels WHERE project_id = ? AND kind = ? AND ch = ?').get(p.id, kind, ch); if (o) throw err(`Nummer ${ch} ist schon belegt.`, 409); ins(db, p.id, kind, ch, r); })(); send(res, db, p); }));
  app.post('/api/projects/:id/patch/plan', wrap((req, res, db, p) => { // aus dem Bühnenplan übernehmen
    const want = new Set(Array.isArray((req.body || {}).src) ? req.body.src : []), L = suggest(db, p.id).flatMap(x => x.rows).filter(r => want.has(r.src)); if (!L.length) throw err('Bitte mindestens einen Kanal wählen.');
    db.transaction(() => { const used = k => new Set(db.prepare('SELECT ch FROM patch_channels WHERE project_id = ? AND kind = ?').all(p.id, k).map(r => r.ch)); L.filter(r => r.ch && !used(r.kind).has(r.ch)).forEach(r => { if (!used(r.kind).has(r.ch)) { ins(db, p.id, r.kind, r.ch, r, r.src); r.ok = 1; } }); L.filter(r => !r.ok).forEach(r => ins(db, p.id, r.kind, free(db, p.id, r.kind), r, r.src)); })(); send(res, db, p);
  }));
  app.post('/api/projects/:id/patch/renumber', wrap((req, res, db, p) => { db.transaction(() => ['in', 'out'].forEach(k => list(db, p.id).filter(r => r.kind === k).forEach((r, i) => db.prepare('UPDATE patch_channels SET ch = ? WHERE id = ?').run(i + 1, r.id))))(); send(res, db, p); }));
  app.post('/api/projects/:id/patch/reset', wrap((req, res, db, p) => { db.prepare('UPDATE patch_channels SET stage_at = NULL, stage_name = NULL, desk_at = NULL, desk_name = NULL, trouble = NULL WHERE project_id = ?').run(p.id); send(res, db, p); }));
  app.post('/api/projects/:id/patch/link', wrap((req, res, db, p) => { if ((req.body || {}).on === false) db.prepare('DELETE FROM patch_links WHERE project_id = ?').run(p.id); else db.prepare('INSERT OR IGNORE INTO patch_links (project_id, token, created_at) VALUES (?, ?, ?)').run(p.id, crypto.randomBytes(12).toString('base64url'), now()); send(res, db, p); }));
  app.put('/api/projects/:id/patch/:cid', wrap((req, res, db, p) => { // belegte Nummer: die beiden Kanäle tauschen
    const o = own(db, p, req.params.cid), b = req.body || {}, r = read(b), ch = num(b.ch); db.transaction(() => { db.prepare('UPDATE patch_channels SET ch = ? WHERE project_id = ? AND kind = ? AND ch = ? AND id != ?').run(o.ch, p.id, o.kind, ch, o.id); db.prepare('UPDATE patch_channels SET ch = ?, name = ?, mic = ?, p48 = ?, stand = ?, box = ?, note = ? WHERE id = ?').run(ch, r.name, r.mic, r.p48, r.stand, r.box, r.note, o.id); })(); send(res, db, p);
  }));
  app.delete('/api/projects/:id/patch/:cid', wrap((req, res, db, p) => { db.prepare('DELETE FROM patch_channels WHERE id = ?').run(own(db, p, req.params.cid).id); send(res, db, p); }));
  app.post('/api/projects/:id/patch/:cid/check', wrap((req, res, db, p) => { // Linecheck: jeder, der das Projekt sieht
    const r = own(db, p, req.params.cid), b = req.body || {}, u = req.user.name || ''; if ('trouble' in b) db.prepare('UPDATE patch_channels SET trouble = ? WHERE id = ?').run(cut(b.trouble, 200) || null, r.id);
    ['stage', 'desk'].forEach(k => { if (k in b) db.prepare(`UPDATE patch_channels SET ${k}_at = ?, ${k}_name = ? WHERE id = ?`).run(b[k] ? now() : null, b[k] ? u : null, r.id); }); send(res, db, p);
  }));
  // Öffentliche Ansicht für Band und Bühne: nur lesen, ohne Haken und Namen aus dem Team
  const hits = new Map(), css = CSS + 'table{width:100%;border-collapse:collapse}td{padding:9px 0;border-bottom:1px solid var(--l);vertical-align:top}tr:last-child td{border-bottom:0}td:first-child{width:44px;font-weight:700;font-variant-numeric:tabular-nums}';
  app.get('/k/:token', (req, res) => {
    const t = Date.now(), h = (hits.get(req.ip) || []).filter(x => t - x < 60000); h.push(t); hits.set(req.ip, h); if (hits.size > 3000) hits.clear();
    const db = getDb(), l = h.length > 60 ? null : db.prepare('SELECT p.id, p.name, p.start_date FROM patch_links l JOIN projects p ON p.id = l.project_id WHERE l.token = ? AND p.deleted_at IS NULL').get(String(req.params.token)), L = l ? list(db, l.id) : [], tb = k => L.filter(r => r.kind === k).map(r => `<tr><td>${r.ch}</td><td>${H(r.name)}<div class="m">${[r.mic, r.p48 ? '48 V' : '', r.stand, r.box, r.note].filter(Boolean).map(H).join(', ')}</div></td></tr>`).join('');
    res.status(l ? 200 : h.length > 60 ? 429 : 404).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }).send(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Kanalliste</title><style>${css}</style></head><body><main>${l ? `<h1>Kanalliste</h1><p class="m">${H(l.name)}</p>${tb('in') ? `<div class="c"><h2>Eingänge</h2><table>${tb('in')}</table></div>` : '<div class="c">Hier steht noch nichts.</div>'}${tb('out') ? `<div class="c"><h2>Monitorwege</h2><table>${tb('out')}</table></div>` : ''}` : '<div class="c"><h2>Dieser Link gilt nicht mehr</h2>Bitte frag nach einem neuen.</div>'}</main></body></html>`);
  });
}
module.exports = { register, suggest };
