// ═══════════════════════════════════════════════════════════════════════════════
// Live-Tag (seit 3.411.21): Veranstaltungstagebuch mit offenen Vorfällen und Besucherzahl. Einträge werden nie gelöscht, nur gestrichen,
// damit das Tagebuch als Nachweis taugt. Ohne Netz wartet ein Eintrag im Gerät und kommt mit seiner Uhrzeit nach (cid verhindert Doppelte).
// Ein Tag läuft wie im Ablauf von 5 bis 5 Uhr deutscher Zeit, egal wie der Server steht.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), { merged } = require('./schedule'), { addDays } = require('./checks');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const KINDS = { note: 'Notiz', incident: 'Vorfall', medic: 'Sanität', tech: 'Technik', count: 'Besucher' }, OPEN = new Set(['incident', 'medic', 'tech']);
const TZ = 'Europe/Berlin', local = iso => { const d = new Date(iso); return { day: d.toLocaleDateString('sv-SE', { timeZone: TZ }), hm: d.toLocaleTimeString('sv-SE', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) }; }, dayOf = iso => { const l = local(iso); return l.hm < '05:00' ? addDays(l.day, -1) : l.day; };
const T = (db, sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } }, iso = s => /Z$|[+-]\d\d:?\d\d$/.test(s) ? s : String(s).replace(' ', 'T') + 'Z';

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS live_log (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, cid TEXT, at TEXT NOT NULL, saved_at TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, place TEXT, value INTEGER, user_id TEXT, user_name TEXT, done_at TEXT, done_name TEXT, done_note TEXT, void_at TEXT, void_name TEXT, void_note TEXT);
    CREATE INDEX IF NOT EXISTS idx_live_log ON live_log(project_id, at); CREATE UNIQUE INDEX IF NOT EXISTS idx_live_cid ON live_log(project_id, cid);`);
  require('./counter').ensure(getDb());
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); const u = db.prepare('SELECT id, name, last_name FROM users WHERE id = ?').get(req.user.userId || req.user.id) || {}; fn(req, res, db, p, { id: u.id || null, name: [u.name, u.last_name].filter(Boolean).join(' ') || req.user.name || '' }); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Live-Tag] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  function view(db, p, want, u, admin) {
    const now = new Date().toISOString(), today = dayOf(now), all = db.prepare('SELECT * FROM live_log WHERE project_id = ? ORDER BY at DESC, saved_at DESC').all(p.id), sch = merged(db, p.id);
    const days = [...new Set([...all.map(r => dayOf(r.at)), ...sch.map(r => r.day), ...T(db, 'SELECT DISTINCT day FROM live_count WHERE project_id = ?', p.id).map(r => r.day), today].concat(p.start_date ? [p.start_date] : []))].filter(d => d <= today).sort(), day = days.includes(want) ? want : today;
    const auto = [
      ...T(db, 'SELECT id, at, kmh, stage, place, user_name FROM wind_log WHERE project_id = ?', p.id).map(r => ({ id: 'w' + r.id, at: r.at, text: `Wind ${String(r.kmh).replace('.', ',')} km/h${r.stage ? `, Stufe „${r.stage}“` : ''}`, place: r.place, user_name: r.user_name, src: 'Windprotokoll' })),
      ...T(db, 'SELECT id, created_at, item_name, text, reported_by FROM repairs WHERE project_id = ?', p.id).map(r => ({ id: 'r' + r.id, at: iso(r.created_at), text: `Defekt gemeldet: ${r.item_name || 'Gerät'}${r.text ? ', ' + r.text : ''}`, user_name: r.reported_by, src: 'Werkstatt' })),
      ...T(db, "SELECT t.id, t.done_at, t.title, TRIM(u.name || ' ' || COALESCE(u.last_name, '')) nm FROM project_tasks t LEFT JOIN users u ON u.id = t.done_by WHERE t.project_id = ? AND t.done_at IS NOT NULL", p.id).map(r => ({ id: 't' + r.id, at: iso(r.done_at), text: `Aufgabe erledigt: ${r.title}`, user_name: r.nm, src: 'Aufgaben' }))
    ].map(r => ({ ...r, kind: 'auto' }));
    const mine = r => r.user_id && r.user_id === u.id, rows = [...all.filter(r => dayOf(r.at) === day).map(({ cid, ...r }) => ({ ...r, late: new Date(r.saved_at) - new Date(r.at) > 5 * 60000, can_void: !r.void_at && (admin || mine(r)) })), ...auto.filter(r => !isNaN(new Date(r.at)) && dayOf(r.at) === day)].map(r => ({ ...r, hm: local(r.at).hm })).sort((a, b) => b.at.localeCompare(a.at));
    const run = sch.filter(r => r.day === today && r.src !== 'shift' && r.t_from), key = t => (+t.slice(0, 2) * 60 + +t.slice(3) - 300 + 1440) % 1440, k = key(local(now).hm); let cur = null, next = null; run.forEach((r, i) => { const nx = run.slice(i + 1).find(x => key(x.t_from) > key(r.t_from)), end = r.t_to ? (key(r.t_to) > key(r.t_from) ? key(r.t_to) : 1440) : nx ? key(nx.t_from) : 1440; if (key(r.t_from) <= k && k < end) cur = r; else if (key(r.t_from) > k && !next) next = r; });
    const slim = r => r && { t_from: r.t_from, t_to: r.t_to, title: r.title, place: r.place, who: r.who }, counter = require('./counter'); let limit = null; try { limit = require('./safety').summary(db, p.id).max; } catch (e) { /* Modul fehlt */ }
    const cs = counter.summary(db, p.id, day, today, dayOf, limit), cc = counter.cfg(db, p.id);
    return { project: p, today, day, days, kinds: KINDS, rows, open: all.filter(r => OPEN.has(r.kind) && !r.done_at && !r.void_at).map(({ cid, ...r }) => ({ ...r, hm: local(r.at).hm, day: dayOf(r.at) })), now: slim(cur), next: slim(next), count: cs ? { ...cs, hm: local(cs.at).hm, peak: cs.peak && { value: cs.peak.value, hm: local(cs.peak.at).hm } } : null, counter: cc, limit, user: u.name };
  }
  const send = (req, res, db, p, u, x) => res.json({ ...view(db, p, (req.query.day || (req.body || {}).day), u, req.user.role === 'admin'), ...x });
  const own = (db, p, id) => { const r = db.prepare('SELECT * FROM live_log WHERE id = ? AND project_id = ?').get(id, p.id); if (!r) throw err('Eintrag nicht gefunden', 404); if (r.void_at) throw err('Der Eintrag ist schon gestrichen.', 409); return r; };
  app.get('/api/projects/:id/live', wrap((req, res, db, p, u) => send(req, res, db, p, u)));
  app.post('/api/projects/:id/live', wrap((req, res, db, p, u) => {
    const b = req.body || {}, kind = KINDS[b.kind] ? b.kind : 'note', now = new Date(), cid = cut(b.cid, 60) || crypto.randomUUID(); let text = cut(b.text, 2000), value = null;
    if (kind === 'count') { value = Number(b.value); if (b.value === '' || b.value == null || !Number.isInteger(value) || value < 0 || value > 500000) throw err('Bitte die Besucherzahl eintragen.'); text = text || `${value.toLocaleString('de-DE')} Besucher`; } if (!text) throw err('Bitte etwas eintragen.');
    let at = b.at ? new Date(b.at) : now; if (isNaN(at) || at - now > 2 * 60000 || now - at > 7 * 864e5) throw err('Die Uhrzeit muss in den letzten sieben Tagen liegen.'); if (at > now) at = now;
    const ex = db.prepare('SELECT 1 FROM live_log WHERE project_id = ? AND cid = ?').get(p.id, cid); if (!ex) db.prepare('INSERT INTO live_log (id, project_id, cid, at, saved_at, kind, text, place, value, user_id, user_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), p.id, cid, at.toISOString(), now.toISOString(), kind, text, cut(b.place, 80) || null, value, u.id, u.name); send(req, res, db, p, u, { double: !!ex });
  }));
  app.post('/api/projects/:id/live/:lid/done', wrap((req, res, db, p, u) => { const r = own(db, p, req.params.lid); if (!OPEN.has(r.kind)) throw err('Dieser Eintrag hat keinen offenen Zustand.'); if (r.done_at) throw err('Das ist schon erledigt.', 409); db.prepare('UPDATE live_log SET done_at = ?, done_name = ?, done_note = ? WHERE id = ?').run(new Date().toISOString(), u.name, cut((req.body || {}).note, 500) || null, r.id); send(req, res, db, p, u); }));
  app.post('/api/projects/:id/live/:lid/void', wrap((req, res, db, p, u) => { const r = own(db, p, req.params.lid), n = cut((req.body || {}).note, 300); if (r.user_id !== u.id && req.user.role !== 'admin') throw err('Streichen kann nur, wer den Eintrag geschrieben hat.', 403); if (!n) throw err('Bitte kurz den Grund angeben.'); db.prepare('UPDATE live_log SET void_at = ?, void_name = ?, void_note = ? WHERE id = ?').run(new Date().toISOString(), u.name, n, r.id); send(req, res, db, p, u); }));
}
const openCount = (db, pid) => { try { return db.prepare("SELECT COUNT(*) n FROM live_log WHERE project_id = ? AND kind IN ('incident', 'medic', 'tech') AND done_at IS NULL AND void_at IS NULL").get(pid).n; } catch (e) { return 0; } };
// Offene Vorfälle laufender Projekte für die Startseite, Zahl je Projekt für „Mein Tag“ (seit 3.411.32)
const OPENSQL = "l.kind IN ('incident', 'medic', 'tech') AND l.done_at IS NULL AND l.void_at IS NULL";
const openList = db => T(db, `SELECT l.id, l.project_id, l.kind, l.text, l.at, p.name AS project FROM live_log l JOIN projects p ON p.id = l.project_id WHERE ${OPENSQL} AND p.deleted_at IS NULL AND p.status = 'active' ORDER BY l.at DESC LIMIT 6`).map(r => ({ ...r, label: KINDS[r.kind] }));
module.exports = { register, openCount, dayOf, openList };
