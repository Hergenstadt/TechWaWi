'use strict';
// Advancing: Künstler und Dienstleister bekommen einen Link und tragen ihre Angaben selbst ein
// (Kontakt, Anreise, Auftritt, Technik, Catering). Status: offen → eingegangen → geprüft.
const crypto = require('crypto');

const STATUS = ['offen', 'eingegangen', 'geprüft'];
// Formular: Abschnitte und Felder (type: text | area | num | time | yesno), hint = Ausfüllhilfe unter dem Feld
const FORM = [
  { key: 'kontakt', title: 'Ansprechpartner', fields: [
    { key: 'k_name', label: 'Name (Tour-/Stagemanager)', type: 'text' },
    { key: 'k_tel', label: 'Telefon (am Veranstaltungstag erreichbar)', type: 'text' },
    { key: 'k_mail', label: 'E-Mail', type: 'text' } ] },
  { key: 'anreise', title: 'Anreise', fields: [
    { key: 'a_pers', label: 'Personen insgesamt (Band, Crew, Begleitung)', type: 'num' },
    { key: 'a_zeit', label: 'Geplante Ankunft', type: 'time' },
    { key: 'a_fzg', label: 'Fahrzeuge (Art, Länge, Anzahl)', type: 'text', hint: 'Wichtig für Zufahrt und Parkplätze, besonders bei Nightlinern und Anhängern.' },
    { key: 'a_hotel', label: 'Übernachtung gewünscht?', type: 'yesno' } ] },
  { key: 'auftritt', title: 'Auftritt', fields: [
    { key: 'p_dauer', label: 'Länge des Sets in Minuten', type: 'num' },
    { key: 'p_aufbau', label: 'Aufbauzeit auf der Bühne in Minuten', type: 'num', hint: 'Vom ersten Gerät auf der Bühne bis spielbereit.' },
    { key: 'p_sound', label: 'Soundcheck nötig?', type: 'yesno' },
    { key: 'p_wunsch', label: 'Wünsche zum Ablauf', type: 'area' } ] },
  { key: 'technik', title: 'Technik', fields: [
    { key: 't_rider', label: 'Link zum Technical Rider (Cloud, PDF)', type: 'text', hint: 'Bitte einen Link einfügen, zum Beispiel aus Dropbox, Drive oder der eigenen Webseite.' },
    { key: 't_input', label: 'Input-Liste (Kanäle, Mikrofone, DI-Boxen)', type: 'area' },
    { key: 't_mon', label: 'Monitoring (Wedges, In-Ear, Mixe)', type: 'area' },
    { key: 't_back', label: 'Backline: was bringt ihr mit, was braucht ihr?', type: 'area' },
    { key: 't_licht', label: 'Licht und Video (eigenes Pult, Wünsche, Effekte)', type: 'area' },
    { key: 't_strom', label: 'Strombedarf und Besonderheiten', type: 'area', hint: 'Zum Beispiel Rack, Verstärker oder Nebel. Angabe in Watt oder Ampere hilft bei der Verteilung.' },
    { key: 't_effekt', label: 'Pyro, Nebel, Laser oder Konfetti geplant?', type: 'yesno', hint: 'Meldepflichtig. Bitte Details im Wunschfeld nennen.' } ] },
  { key: 'catering', title: 'Verpflegung', fields: [
    { key: 'c_pers', label: 'Personen für die Verpflegung', type: 'num' },
    { key: 'c_diet', label: 'Ernährung und Unverträglichkeiten', type: 'area', hint: 'Zum Beispiel vegan, vegetarisch, glutenfrei, Nüsse. Mit Anzahl der Personen.' },
    { key: 'c_wunsch', label: 'Sonstige Wünsche (Getränke, Handtücher, Garderobe)', type: 'area' } ] },
  { key: 'sonst', title: 'Sonstiges', fields: [
    { key: 's_note', label: 'Was wir noch wissen sollten', type: 'area' } ] }
];
const KEYS = FORM.flatMap(s => s.fields.map(f => f.key));
const TYPE = Object.fromEntries(FORM.flatMap(s => s.fields.map(f => [f.key, f.type])));

function register(app, { getDb, logger }) {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS adv_acts (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, day TEXT, slot TEXT, token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'offen', data TEXT NOT NULL DEFAULT '{}', note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, submitted_at DATETIME, checked_at DATETIME
    );
    CREATE INDEX IF NOT EXISTS idx_adv_project ON adv_acts(project_id);
  `);
  const bad = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error(`[Advancing] ${req.method} ${req.path}: ${e.message}`); res.status(500).json({ error: 'Serverfehler' }); } };
  const txt = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
  const dto = r => ({ id: r.id, name: r.name, day: r.day, slot: r.slot, token: r.token, status: r.status, data: JSON.parse(r.data || '{}'), note: r.note, submitted_at: r.submitted_at, checked_at: r.checked_at });

  function need(pid) {
    if (!db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) bad('Projekt nicht gefunden', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'advancing'").get(pid);
    if (!m || m.removed) bad('Advancing ist in diesem Projekt nicht aktiviert.');
  }
  const actOf = id => { const r = db.prepare('SELECT * FROM adv_acts WHERE id = ?').get(id); if (!r) bad('Eintrag nicht gefunden', 404); return r; };
  // Fehlende Pflichtangaben: Kontakt, Ankunft, Setlänge, Rider-Link oder Input-Liste
  const MUST = ['k_name', 'k_tel', 'a_zeit', 'p_dauer'];
  const missing = d => MUST.filter(k => !String(d[k] == null ? '' : d[k]).trim());
  const clean = (b, cur) => {
    const o = { ...cur };
    KEYS.forEach(k => {
      if (!b || b[k] === undefined) return;
      const t = TYPE[k], v = b[k];
      if (t === 'num') { const n = parseInt(v, 10); o[k] = isNaN(n) ? '' : Math.max(0, Math.min(9999, n)); }
      else if (t === 'yesno') o[k] = v === 'ja' || v === 'nein' ? v : '';
      else if (t === 'time') o[k] = /^\d{1,2}:\d{2}$/.test(String(v)) ? String(v) : '';
      else o[k] = txt(v, t === 'area' ? 2000 : 300);
    });
    return o;
  };

  // ─── Intern (angemeldet) ───
  app.get('/api/adv/:pid', wrap((req, res) => {
    need(req.params.pid);
    res.json({ acts: db.prepare('SELECT * FROM adv_acts WHERE project_id = ? ORDER BY COALESCE(day, \'9999\'), COALESCE(slot, \'99:99\'), name').all(req.params.pid).map(dto), form: FORM, statuses: STATUS, must: MUST });
  }));
  app.post('/api/adv/:pid/acts', wrap((req, res) => {
    need(req.params.pid); const b = req.body || {}, name = txt(b.name, 120);
    if (!name) bad('Bitte den Namen des Acts eintragen.');
    const id = crypto.randomUUID(), token = crypto.randomBytes(14).toString('base64url');
    db.prepare('INSERT INTO adv_acts (id, project_id, name, day, slot, token) VALUES (?,?,?,?,?,?)').run(id, req.params.pid, name, /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : null, /^\d{1,2}:\d{2}$/.test(b.slot || '') ? b.slot : null, token);
    res.json({ act: dto(actOf(id)) });
  }));
  app.put('/api/adv/acts/:id', wrap((req, res) => {
    const r = actOf(req.params.id); need(r.project_id); const b = req.body || {};
    const name = b.name !== undefined ? txt(b.name, 120) : r.name; if (!name) bad('Bitte den Namen des Acts eintragen.');
    const day = b.day !== undefined ? (/^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : null) : r.day;
    const slot = b.slot !== undefined ? (/^\d{1,2}:\d{2}$/.test(b.slot || '') ? b.slot : null) : r.slot;
    const status = b.status !== undefined && STATUS.includes(b.status) ? b.status : r.status;
    const data = b.data ? JSON.stringify(clean(b.data, JSON.parse(r.data || '{}'))) : r.data;
    const checked = status === 'geprüft' && r.status !== 'geprüft' ? new Date().toISOString() : status === 'geprüft' ? r.checked_at : null;
    db.prepare('UPDATE adv_acts SET name=?, day=?, slot=?, status=?, data=?, note=?, checked_at=? WHERE id=?').run(name, day, slot, status, data, b.note !== undefined ? (txt(b.note, 1000) || null) : r.note, checked, r.id);
    res.json({ act: dto(actOf(r.id)) });
  }));
  app.post('/api/adv/acts/:id/newlink', wrap((req, res) => {
    const r = actOf(req.params.id); need(r.project_id);
    db.prepare('UPDATE adv_acts SET token = ? WHERE id = ?').run(crypto.randomBytes(14).toString('base64url'), r.id);
    res.json({ act: dto(actOf(r.id)) });
  }));
  app.delete('/api/adv/acts/:id', wrap((req, res) => { const r = actOf(req.params.id); need(r.project_id); db.prepare('DELETE FROM adv_acts WHERE id = ?').run(r.id); res.json({ ok: true }); }));

  // ─── Öffentlich per Link (Token) ───
  const byToken = t => {
    const r = db.prepare('SELECT * FROM adv_acts WHERE token = ?').get(String(t || '')); if (!r) bad('Dieser Link ist ungültig oder wurde ersetzt.', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'advancing'").get(r.project_id); if (!m || m.removed) bad('Dieser Link ist nicht mehr aktiv.', 404);
    return r;
  };
  app.get('/api/evp/adv/:token', wrap((req, res) => {
    const r = byToken(req.params.token), pr = db.prepare('SELECT name, start_date, end_date FROM projects WHERE id = ?').get(r.project_id) || {};
    res.json({ event: { name: pr.name, start: pr.start_date, end: pr.end_date }, act: { name: r.name, day: r.day, slot: r.slot, status: r.status, data: JSON.parse(r.data || '{}') }, form: FORM, must: MUST });
  }));
  app.put('/api/evp/adv/:token', wrap((req, res) => {
    const r = byToken(req.params.token); if (r.status === 'geprüft') bad('Die Angaben wurden bereits geprüft. Bitte meldet Änderungen direkt beim Veranstalter.', 403);
    const data = clean(req.body && req.body.data, JSON.parse(r.data || '{}')), submit = !!(req.body && req.body.submit);
    const miss = submit ? missing(data) : [];
    if (miss.length) return res.status(400).json({ error: 'Bitte noch ausfüllen: ' + miss.map(k => FORM.flatMap(s => s.fields).find(f => f.key === k).label).join('; '), missing: miss });
    db.prepare('UPDATE adv_acts SET data = ?, status = ?, submitted_at = ? WHERE id = ?').run(JSON.stringify(data), submit ? 'eingegangen' : r.status, submit ? new Date().toISOString() : r.submitted_at, r.id);
    res.json({ ok: true, status: submit ? 'eingegangen' : r.status });
  }));
}
module.exports = { register, FORM };
