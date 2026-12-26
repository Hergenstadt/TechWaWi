// ═══════════════════════════════════════════════════════════════════════════════
// Ablauf (seit 3.411.16): Programmpunkte je Tag. Termine (Zeitplan) und Schichten werden nur mitgelesen, nichts wird doppelt gepflegt.
// merged() ist die gemeinsame Quelle für Ablaufseite, Freigabelink und später „Mein Tag“. Ein Tag läuft von 5 bis 5 Uhr.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d)) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const hm = v => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(v || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? m[1].padStart(2, '0') + ':' + m[2] : null; };
const CUT = 300, key = t => t ? (+t.slice(0, 2) * 60 + +t.slice(3) - CUT + 1440) % 1440 : -1, unkey = k => { const x = (k + CUT) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const T = (db, sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } };

function merged(db, pid, o = {}) {
  const L = [
    ...T(db, 'SELECT * FROM schedule_items WHERE project_id = ?', pid).filter(r => !o.external || !r.internal).map(r => ({ src: 'run', id: r.id, day: r.day, t_from: r.t_from, t_to: r.t_to, title: r.title, place: r.place || '', who: r.who || '', note: r.note || '', internal: !!r.internal })),
    ...(o.onlyRun ? [] : T(db, 'SELECT * FROM events WHERE project_id = ?', pid).map(e => ({ src: 'event', id: e.id, day: e.date, t_from: hm(e.meet_time) || hm(e.start_time), t_to: hm(e.end_time), title: e.title, place: '', who: e.people || '', note: [e.meet_time && e.start_time ? 'Treffen, los geht es um ' + e.start_time : '', e.official_start ? 'Offizieller Beginn ' + e.official_start : '', o.external ? '' : e.notes].filter(Boolean).join('\n') }))),
    ...(o.onlyRun || o.external ? [] : T(db, 'SELECT s.*, (SELECT COUNT(*) FROM event_shift_persons x WHERE x.shift_id = s.id AND COALESCE(x.state, \'\') != \'no\') AS n FROM event_shifts s WHERE s.project_id = ? AND s.day IS NOT NULL', pid).map(s => ({ src: 'shift', id: s.id, day: s.day, t_from: s.t_from, t_to: s.t_to, title: s.name, place: s.place || '', who: s.need ? `${s.n} von ${s.need} besetzt` : s.n ? `${s.n} eingeteilt` : '', note: s.note || '' })))
  ];
  return L.sort((a, b) => a.day.localeCompare(b.day) || key(a.t_from) - key(b.t_from) || (a.src === 'event' ? 0 : 1) - (b.src === 'event' ? 0 : 1) || a.title.localeCompare(b.title, 'de'));
}
// Zeilen aus Excel, Mail oder Word: „18:00–18:30 Soundcheck“, „18 Uhr Einlass“ oder Spalten Zeit | Was | Ort | Wer
function parseText(text) {
  const out = [], skipped = [];
  String(text || '').split(/\r?\n/).slice(0, 400).forEach(raw => {
    const line = raw.replace(/\u00a0/g, ' ').trim(); if (!line) return;
    const m = /^(?:ab\s+|ca\.?\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr|h)?(?:\s*(?:-|–|—|bis|\t)\s*(\d{1,2})[:.](\d{2})\s*(?:uhr|h)?)?(?=[\s:|;,–-]|$)[\s:|;,–-]*/i.exec(line);
    const ok = m && +m[1] < 24 && (m[2] !== undefined || /^\S*\s*\d{1,2}\s*(uhr|h)\b/i.test(line)), rest = ok ? line.slice(m[0].length) : '';
    if (!ok || !rest) { const l = out[out.length - 1]; if (l && !m && /^[-•*]\s/.test(line)) l.note = (l.note ? l.note + '\n' : '') + line.replace(/^[-•*]\s*/, ''); else skipped.push(line.slice(0, 120)); return; }
    const c = rest.split(/\t|;|\s\|\s|\|/).map(x => x.trim());
    out.push({ t_from: hm(`${m[1]}:${m[2] || '00'}`), t_to: m[3] ? hm(`${m[3]}:${m[4]}`) : null, title: cut(c[0], 150), place: cut(c[1], 80), who: cut(c[2], 120), note: cut(c.slice(3).filter(Boolean).join(', '), 500) });
  });
  return { rows: out.filter(r => r.t_from && r.title), skipped };
}
function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS schedule_items (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, day TEXT NOT NULL, t_from TEXT, t_to TEXT, title TEXT NOT NULL, place TEXT, who TEXT, note TEXT, internal INTEGER NOT NULL DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_schedule_p ON schedule_items(project_id, day);`);
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Ablauf] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const input = b => { const f = { day: String(b.day || ''), t_from: b.t_from ? hm(b.t_from) : null, t_to: b.t_to ? hm(b.t_to) : null, title: cut(b.title, 150), place: cut(b.place, 80), who: cut(b.who, 120), note: cut(b.note, 1000), internal: b.internal ? 1 : 0 };
    if (!isDay(f.day)) throw err('Bitte einen gültigen Tag angeben.'); if (!f.title) throw err('Bitte eintragen, was passiert.'); if ((b.t_from && !f.t_from) || (b.t_to && !f.t_to)) throw err('Ungültige Uhrzeit'); if (f.t_to && !f.t_from) throw err('Bitte auch den Beginn angeben.'); return f; };
  const ins = (db, pid, f) => { const id = crypto.randomUUID(); db.prepare('INSERT INTO schedule_items (id, project_id, day, t_from, t_to, title, place, who, note, internal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, pid, f.day, f.t_from, f.t_to, f.title, f.place || null, f.who || null, f.note || null, f.internal); return id; };
  const own = (db, p, id) => { const r = db.prepare('SELECT * FROM schedule_items WHERE id = ? AND project_id = ?').get(id, p.id); if (!r) throw err('Programmpunkt nicht gefunden', 404); return r; };
  const send = (res, db, p) => res.json({ project: p, rows: merged(db, p.id) });
  app.get('/api/projects/:id/schedule', wrap((req, res, db, p) => send(res, db, p)));
  app.post('/api/projects/:id/schedule', wrap((req, res, db, p) => { ins(db, p.id, input(req.body || {})); send(res, db, p); }));
  app.post('/api/projects/:id/schedule/parse', wrap((req, res) => res.json(parseText((req.body || {}).text))));
  app.post('/api/projects/:id/schedule/import', wrap((req, res, db, p) => { const b = req.body || {}, L = (Array.isArray(b.rows) ? b.rows : []).slice(0, 400).map(r => input({ ...r, day: b.day })); if (!L.length) throw err('Nichts zum Übernehmen gefunden.'); db.transaction(() => L.forEach(f => ins(db, p.id, f)))(); send(res, db, p); }));
  // Alles ab einem Punkt um Minuten verschieben, z. B. weil der Soundcheck länger dauert
  app.post('/api/projects/:id/schedule/shift', wrap((req, res, db, p) => {
    const b = req.body || {}, r = own(db, p, String(b.from_id || '')), n = parseInt(b.minutes, 10); if (!n || Math.abs(n) > 720) throw err('Bitte Minuten zwischen 1 und 720 angeben.'); if (!r.t_from) throw err('Dieser Punkt hat keine Uhrzeit.');
    const L = db.prepare('SELECT * FROM schedule_items WHERE project_id = ? AND day = ? AND t_from IS NOT NULL').all(p.id, r.day).filter(x => key(x.t_from) >= key(r.t_from)), mv = t => { const k = key(t) + n; if (k < 0 || k > 1439) throw err('Damit läge ein Punkt außerhalb des Tages.'); return unkey(k); };
    db.transaction(() => L.forEach(x => db.prepare('UPDATE schedule_items SET t_from = ?, t_to = ? WHERE id = ?').run(mv(x.t_from), x.t_to ? mv(x.t_to) : null, x.id)))(); send(res, db, p);
  }));
  app.put('/api/projects/:id/schedule/:sid', wrap((req, res, db, p) => { const r = own(db, p, req.params.sid), f = input(req.body || {}); db.prepare('UPDATE schedule_items SET day = ?, t_from = ?, t_to = ?, title = ?, place = ?, who = ?, note = ?, internal = ? WHERE id = ?').run(f.day, f.t_from, f.t_to, f.title, f.place || null, f.who || null, f.note || null, f.internal, r.id); send(res, db, p); }));
  app.delete('/api/projects/:id/schedule/:sid', wrap((req, res, db, p) => { db.prepare('DELETE FROM schedule_items WHERE id = ?').run(own(db, p, req.params.sid).id); send(res, db, p); }));
}
module.exports = { register, merged, parseText, key };
