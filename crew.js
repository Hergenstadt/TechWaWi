// ═══════════════════════════════════════════════════════════════════════════════
// Zusagen und „Mein Tag“ (seit 3.411.17). Zustand je Einteilung in event_shift_persons.state:
//   NULL = fest eingeteilt, ask = Antwort offen, yes = zugesagt, no = abgesagt (zählt nicht mehr als besetzt, bleibt aber sichtbar)
// Helfer antworten über ihre persönliche Seite, Leute mit Zugang auch unter „Mein Tag“. Uhrzeiten gelten für Europe/Berlin.
// ═══════════════════════════════════════════════════════════════════════════════
const { addDays, today, de } = require('./checks');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const berlinNow = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
const cols = (db) => [['event_shift_persons', 'state TEXT'], ['event_shift_persons', 'at TEXT'], ['event_shift_persons', 'note TEXT'], ['event_shift_persons', 'self INTEGER NOT NULL DEFAULT 0'], ['event_shifts', 'min_need INTEGER'], ['event_shifts', 'reply_by TEXT'],
  ['event_shifts', 'confirm INTEGER NOT NULL DEFAULT 0'], ['event_shifts', 'signup INTEGER NOT NULL DEFAULT 0'], ['event_settings', 'show_run INTEGER NOT NULL DEFAULT 0'], ['people', 'user_id TEXT']].forEach(([t, c]) => { try { db.exec(`ALTER TABLE ${t} ADD COLUMN ${c}`); } catch (e) { /* schon da */ } });

const started = s => !s.day || `${s.day} ${s.t_from || '23:59'}` <= berlinNow();
// Zeitfenster in Minuten, über Mitternacht wird verlängert
const span = s => { const m = t => +t.slice(0, 2) * 60 + +t.slice(3), base = Date.parse(s.day + 'T00:00:00Z') / 6e4, a = base + (s.t_from ? m(s.t_from) : 0); let b = s.t_from ? (s.t_to ? base + m(s.t_to) : a + 60) : base + 1440; if (b <= a) b += 1440; return [a, b]; };
const overlaps = (a, b) => { if (!a.day || !b.day) return false; const [x, y] = span(a), [u, v] = span(b); return x < v && u < y; };
const taken = (db, sid) => db.prepare("SELECT COUNT(*) n FROM event_shift_persons WHERE shift_id = ? AND COALESCE(state, '') != 'no'").get(sid).n;
const free = (db, s) => s.need == null ? Infinity : Math.max(0, s.need - taken(db, s.id));

// Personen einer Schicht speichern, ohne vorhandene Antworten zu verlieren. Bei neuer Zeit müssen Zusagen noch einmal bestätigt werden.
function savePersons(db, s, ids, old) {
  const now = new Date().toISOString(), have = new Map(db.prepare('SELECT * FROM event_shift_persons WHERE shift_id = ?').all(s.id).map(r => [r.person_id, r]));
  const want = ids ? new Set(ids.filter(x => db.prepare("SELECT 1 FROM event_persons WHERE id = ? AND project_id = ? AND status != 'rejected'").get(x, s.project_id))) : null, set = db.prepare('UPDATE event_shift_persons SET state = ?, at = ?, note = NULL WHERE shift_id = ? AND person_id = ?');
  if (want) {
    have.forEach((r, id) => { if (!want.has(id) && r.state !== 'no') { db.prepare('DELETE FROM event_shift_persons WHERE shift_id = ? AND person_id = ?').run(s.id, id); have.delete(id); } });
    want.forEach(id => { const r = have.get(id), st = s.confirm ? 'ask' : null; if (!r) { db.prepare('INSERT INTO event_shift_persons (shift_id, person_id, state, at) VALUES (?, ?, ?, ?)').run(s.id, id, st, now); have.set(id, { state: st, neu: 1 }); } else if (r.state === 'no') { set.run(st, now, s.id, id); r.state = st; } });
  }
  let again = 0; const moved = old && (old.day !== s.day || old.t_from !== s.t_from || old.t_to !== s.t_to);
  have.forEach((r, id) => {
    if (r.state === 'yes' && moved) { set.run('ask', now, s.id, id); again++; }
    else if (r.state == null && s.confirm && old && !old.confirm) set.run('ask', now, s.id, id);
    else if (r.state === 'ask' && !s.confirm && old && old.confirm) set.run(null, now, s.id, id);
  });
  return again;
}
const dayOk = (p, d) => { const L = String(p.days || p.group_days || '').split(',').filter(Boolean); return !L.length || L.includes(d); };
const personOf = (db, id) => db.prepare('SELECT p.*, g.days AS group_days FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.id = ?').get(id);
const pub = (s, r) => ({ id: s.id, name: s.name, day: s.day, t_from: s.t_from, t_to: s.t_to, place: s.place, note: s.note, state: r ? r.state || 'fix' : null, reply_by: s.reply_by, can: !started(s) });
const mineOf = (db, pid) => db.prepare('SELECT s.*, x.state FROM event_shift_persons x JOIN event_shifts s ON s.id = x.shift_id WHERE x.person_id = ? ORDER BY s.day, s.t_from, s.name').all(pid);
// Freie Schichten zum Selbsteintragen: passende Gruppe, gültiger Tag, Platz frei, Frist nicht vorbei
function openFor(db, p) {
  const mine = mineOf(db, p.id), has = new Set(mine.map(s => s.id)), t = today();
  return db.prepare('SELECT * FROM event_shifts WHERE project_id = ? AND signup = 1 AND day IS NOT NULL ORDER BY day, t_from, name').all(p.project_id)
    .filter(s => !has.has(s.id) && !started(s) && (!s.group_id || s.group_id === p.group_id) && dayOk(p, s.day) && (!s.reply_by || s.reply_by >= t)).map(s => ({ ...pub(s), free: free(db, s), clash: (mine.find(m => m.state !== 'no' && overlaps(m, s)) || {}).name || null })).filter(s => s.free > 0).map(s => ({ ...s, free: Number.isFinite(s.free) ? s.free : null }));
}
function answer(db, p, sid, b) {
  const s = db.prepare('SELECT * FROM event_shifts WHERE id = ? AND project_id = ?').get(sid, p.project_id); if (!s) throw err('Diese Schicht gibt es nicht mehr.', 404);
  if (started(s)) throw err('Diese Schicht hat schon begonnen. Bitte melde dich direkt beim Team.', 409);
  const r = db.prepare('SELECT * FROM event_shift_persons WHERE shift_id = ? AND person_id = ?').get(sid, p.id), now = new Date().toISOString(), a = (b || {}).answer;
  if (a === 'yes') {
    if (!r && !openFor(db, p).some(x => x.id === sid)) throw err('Der Platz ist leider nicht mehr frei.', 409);
    if (r && r.state === 'no' && free(db, s) <= 0) throw err('Der Platz ist inzwischen vergeben.', 409);
    const c = mineOf(db, p.id).find(m => m.id !== sid && ['yes', '', 'fix'].includes(m.state || '') && overlaps(m, s)); if (c && !(b || {}).clash_ok) throw Object.assign(err(`Zur gleichen Zeit bist du schon bei „${c.name}“ eingetragen.`, 409), { code: 'clash' });
    if (r) db.prepare('UPDATE event_shift_persons SET state = ?, at = ?, note = NULL WHERE shift_id = ? AND person_id = ?').run('yes', now, sid, p.id); else db.prepare("INSERT INTO event_shift_persons (shift_id, person_id, state, at, self) VALUES (?, ?, 'yes', ?, 1)").run(sid, p.id, now);
  } else if (a === 'no') { if (!r) throw err('Du bist für diese Schicht nicht eingetragen.', 404); db.prepare("UPDATE event_shift_persons SET state = 'no', at = ?, note = ? WHERE shift_id = ? AND person_id = ?").run(now, cut((b || {}).note, 200) || null, sid, p.id); }
  else throw err('Bitte zusagen oder absagen.');
}
// Einträge in Personenlisten, die zu einem Zugang gehören: fest verknüpft oder gleiche E-Mail-Adresse
const personsOfUser = (db, u) => db.prepare(`SELECT ep.id FROM event_persons ep JOIN projects p ON p.id = ep.project_id AND p.deleted_at IS NULL AND p.status = 'active' JOIN event_settings es ON es.project_id = p.id AND es.enabled = 1 LEFT JOIN people g ON g.id = ep.global_id
  WHERE ep.status = 'approved' AND (g.user_id = ? OR (g.user_id IS NULL AND ? != '' AND LOWER(TRIM(COALESCE(ep.email, ''))) = ?))`).all(u.id, ...Array(2).fill(String(u.email || '').trim().toLowerCase())).map(r => r.id);
const shiftsOfUser = (db, u) => personsOfUser(db, u).flatMap(id => mineOf(db, id).map(s => ({ ...pub(s, s), project_id: s.project_id, project_name: db.prepare('SELECT name FROM projects WHERE id = ?').get(s.project_id).name }))).filter(s => s.day);

// Was die Planung wissen muss: Absagen, offene Antworten nach Frist, zu wenig Leute
function warnings(db) {
  const t = today(), out = [];
  db.prepare(`SELECT s.*, p.name AS pn FROM event_shifts s JOIN projects p ON p.id = s.project_id JOIN event_settings es ON es.project_id = p.id AND es.enabled = 1 WHERE p.deleted_at IS NULL AND p.status = 'active' AND s.day >= ? AND s.day <= ? ORDER BY s.day, s.t_from`).all(t, addDays(t, 60)).forEach(s => {
    if (started(s)) return;
    const L = db.prepare('SELECT x.*, e.name FROM event_shift_persons x JOIN event_persons e ON e.id = x.person_id WHERE x.shift_id = ?').all(s.id), sure = L.filter(x => x.state !== 'no' && x.state !== 'ask').length, ask = L.filter(x => x.state === 'ask'), no = L.filter(x => x.state === 'no'), min = s.min_need || s.need || 0, parts = [];
    if (no.length && sure + ask.length < (s.need || 0)) parts.push(`abgesagt: ${no.map(x => x.name).join(', ')}`);
    if (ask.length && ((s.reply_by && s.reply_by < t) || s.day <= addDays(t, 3))) parts.push(`keine Antwort: ${ask.map(x => x.name).join(', ')}`);
    if (min && sure < min && s.day <= addDays(t, 7)) parts.push(`sicher ${sure} von ${min}`);
    if (parts.length) out.push({ id: s.id, key: `shift:${s.id}:${sure}:${ask.map(x => x.person_id).sort().join('.')}:${no.map(x => x.person_id).sort().join('.')}`, text: `${s.name}, ${de(s.day)}${s.t_from ? ' ' + s.t_from : ''}`, sub: `${s.pn}, ${parts.join('; ')}`, href: `/event.html?id=${s.project_id}&tab=shifts` });
  });
  return out;
}

function register(app, { getDb, logger }) {
  cols(getDb());
  const wrap = fn => (req, res) => { try { const db = getDb(), u = db.prepare('SELECT id, name, last_name, email, role FROM users WHERE id = ?').get(req.user.userId || req.user.id); if (!u) throw err('Nutzer nicht gefunden', 404); fn(req, res, db, u); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message, code: e.code }); logger.error('[Mein Tag] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  app.get('/api/my-day', wrap((req, res, db, u) => {
    const t = today(), day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') ? req.query.day : t, see = req.user.role === 'admin' || (req.permLevel && req.permLevel(['projects', 'calendar', 'dashboard']) >= 1);
    const S = shiftsOfUser(db, u), P = see ? db.prepare("SELECT id, name, start_date AS s, COALESCE(NULLIF(end_date, ''), start_date) AS e FROM projects WHERE deleted_at IS NULL AND status = 'active'").all() : [];
    const own = p => { const m = new Set([...S.filter(s => s.project_id === p.id && s.state !== 'no').map(s => s.day)]); return m; };
    const run = db.prepare('SELECT DISTINCT day FROM schedule_items WHERE project_id = ? UNION SELECT DISTINCT date FROM events WHERE project_id = ?'), D = new Map(P.map(p => [p.id, new Set([...run.all(p.id, p.id).map(r => r.day), ...own(p)])]));
    const on = (p, d) => D.get(p.id).has(d) || (p.s && p.s <= d && p.e >= d && p.e <= addDays(p.s, 14)), days = []; for (let i = 0; i <= 30; i++) { const d = addDays(t, i); if (i === 0 || S.some(s => s.day === d && s.state !== 'no') || P.some(p => on(p, d))) days.push(d); }
    const nm = new Set([u.name, [u.name, u.last_name].filter(Boolean).join(' ')].map(x => x.toLowerCase())), me = who => String(who || '').split(/[,;/]/).some(x => nm.has(x.trim().toLowerCase()));
    const sch = require('./schedule'), projects = P.filter(p => on(p, day)).map(p => ({ id: p.id, name: p.name, live_open: day === t ? require('./live').openCount(db, p.id) : 0, rows: sch.merged(db, p.id).filter(r => r.day === day && r.src !== 'shift').map(r => ({ ...r, me: me(r.who) })), equipment: !!db.prepare('SELECT 1 FROM project_items WHERE project_id = ?').get(p.id), live: (() => { try { return !!db.prepare("SELECT 1 FROM project_modules WHERE project_id = ? AND module = 'live' AND COALESCE(removed, 0) = 0").get(p.id); } catch (e) { return false; } })(), wx: (() => { try { return require('./weather').short(db, p, day); } catch (e) { return null; } })() }));
    res.json({ day, today: t, days, see, shifts: S.filter(s => s.day === day && s.state !== 'no'), asks: S.filter(s => s.state === 'ask' && s.can), projects, tasks: require('./tasks').mine(db, u.id).filter(x => x.due && x.due <= (day > t ? day : addDays(t, 3))).map(x => ({ id: x.id, title: x.title, due: x.due, project_id: x.project_id, project_name: x.project_name })), loans: personsOfUser(db, u).flatMap(id => require('./loans').openOf(db, id)) });
  }));
  app.post('/api/my-day/shift/:sid', wrap((req, res, db, u) => {
    const r = personsOfUser(db, u).map(id => personOf(db, id)).find(p => db.prepare('SELECT 1 FROM event_shift_persons WHERE shift_id = ? AND person_id = ?').get(req.params.sid, p.id)); if (!r) throw err('Du bist für diese Schicht nicht eingetragen.', 404);
    answer(db, r, req.params.sid, req.body); res.json({ success: true });
  }));
}
module.exports = { register, cols, savePersons, openFor, answer, mineOf, pub, personOf, shiftsOfUser, warnings, overlaps };
