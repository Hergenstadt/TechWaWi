// Event-Modul (Beta): Personen, Gruppen, Pässe/Badges, Zonen, Zugangskontrolle, Zeitfenster, Verpflegung, Schichten, Auswertung, Dokumente.
// Wird pro Projekt zugeschaltet. Admin-API: /api/ev/:pid/…  |  Öffentlich (Link/Token): /api/evp/…
const crypto = require('crypto');
const QRCode = require('qrcode');
const { v4: uuid } = require('uuid');
const fs = require('fs');
const path = require('path');

const DEFAULT_TPL = {
  w: 90, h: 55, bg: '#ffffff', fg: '#111111', band: 'top', bandSize: 14, bandText: 'group', useGroupColor: true, accent: '#1d1d1f',
  align: 'left', font: 'sans', radius: 3, logo: '', eventName: '', back: '', bgImg: '', bgBack: '', shade: 0, hole: 'none', holeY: 5,
  show: { logo: true, photo: true, name: true, company: true, role: true, group: true, zones: true, qr: true, event: true },
  size: { name: 15, company: 8, role: 8, band: 9 }
};

function register(app, { getDb, logger }) {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS event_settings (project_id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, template TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS event_groups (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, color TEXT DEFAULT '#007aff',
      quota INTEGER, link_token TEXT, reg_until TEXT, auto_approve INTEGER NOT NULL DEFAULT 0, notice TEXT,
      p_add INTEGER NOT NULL DEFAULT 1, p_edit INTEGER NOT NULL DEFAULT 0, p_see_all INTEGER NOT NULL DEFAULT 0, p_badges INTEGER NOT NULL DEFAULT 0,
      tpl TEXT, sort INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS event_zones (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, short TEXT, color TEXT DEFAULT '#8e8e93', sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS event_group_zones (group_id TEXT NOT NULL, zone_id TEXT NOT NULL, PRIMARY KEY (group_id, zone_id));
    CREATE TABLE IF NOT EXISTS event_persons (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, group_id TEXT, name TEXT NOT NULL, role TEXT, company TEXT, email TEXT, phone TEXT,
      photo TEXT, note TEXT, status TEXT NOT NULL DEFAULT 'pending', presence TEXT NOT NULL DEFAULT 'none', consent INTEGER NOT NULL DEFAULT 0,
      source TEXT DEFAULT 'admin', created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS event_passes (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, person_id TEXT NOT NULL, token TEXT UNIQUE NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, printed_at TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS event_scans (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, person_id TEXT, zone_id TEXT, direction TEXT, result TEXT, reason TEXT, user_id TEXT, at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS event_meals (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, per_day INTEGER DEFAULT 1, color TEXT DEFAULT '#ff9500', sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS event_meal_groups (meal_id TEXT NOT NULL, group_id TEXT NOT NULL, PRIMARY KEY (meal_id, group_id));
    CREATE TABLE IF NOT EXISTS event_shifts (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, name TEXT NOT NULL, day TEXT, t_from TEXT, t_to TEXT, need INTEGER, place TEXT, note TEXT, group_id TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS event_shift_persons (shift_id TEXT NOT NULL, person_id TEXT NOT NULL, PRIMARY KEY (shift_id, person_id));
    CREATE TABLE IF NOT EXISTS event_group_files (group_id TEXT NOT NULL, file_id TEXT NOT NULL, PRIMARY KEY (group_id, file_id));
    CREATE INDEX IF NOT EXISTS idx_evp_proj ON event_persons(project_id);
    CREATE INDEX IF NOT EXISTS idx_evpass_person ON event_passes(person_id);
  `);

  db.exec(`CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, role TEXT, company TEXT, email TEXT, phone TEXT, photo TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP); CREATE INDEX IF NOT EXISTS idx_people_key ON people(name_key);`);
  [['event_persons', 'global_id TEXT'], ['event_settings', 'plan_token TEXT'], ['event_zones', 'days TEXT'], ['event_zones', 't_from TEXT'], ['event_zones', 't_to TEXT'], ['event_groups', 'days TEXT'], ['event_persons', 'days TEXT'],
   ['event_scans', 'device TEXT'], ['event_scans', 'meal_id TEXT'], ['event_scans', 'day TEXT']].forEach(([t, c]) => { try { db.exec(`ALTER TABLE ${t} ADD COLUMN ${c}`); } catch (e) {} });
  try { db.exec('UPDATE event_scans SET day = substr(at, 1, 10) WHERE day IS NULL'); } catch (e) {}

  const crew = require('./crew'); crew.cols(db); // Zusagen (seit 3.411.17)
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (!e.status) logger.error('[Event] ' + e.message); res.status(e.status || 500).json({ error: e.message, code: e.code }); } };
  const bad = (m, s) => { const e = new Error(m); e.status = s || 400; throw e; };
  const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 200);
  const color = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : null;
  const tok = () => crypto.randomBytes(6).toString('base64url');
  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
  const photoOk = p => (typeof p === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p) && p.length < 90000) ? p : null;

  const berlin = d => { const f = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d); return { day: f.slice(0, 10), time: f.slice(11, 16) }; };
  const dayList = v => (Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x).trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort().filter((x, i, a) => a.indexOf(x) === i);
  const daysStr = v => dayList(v).join(',') || null;
  const hhmm = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : null;
  const fmtD = d => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';

  function project(pid) { const p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(pid); if (!p) bad('Projekt nicht gefunden', 404); return p; }
  function settings(pid) {
    const r = db.prepare('SELECT * FROM event_settings WHERE project_id = ?').get(pid);
    const t = parse(r && r.template, {});
    return { enabled: !!(r && r.enabled), template: { ...DEFAULT_TPL, ...t, show: { ...DEFAULT_TPL.show, ...(t.show || {}) }, size: { ...DEFAULT_TPL.size, ...(t.size || {}) } } };
  }
  function cleanTpl(t) {
    t = t || {}; const o = {};
    const n = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
    o.w = n(t.w, 30, 300, 90); o.h = n(t.h, 20, 300, 55); o.bg = color(t.bg) || '#ffffff'; o.fg = color(t.fg) || '#111111'; o.accent = color(t.accent) || '#1d1d1f';
    o.band = ['top', 'left', 'bottom', 'none'].includes(t.band) ? t.band : 'top'; o.bandSize = n(t.bandSize, 4, 60, 14);
    o.bandText = ['group', 'role', 'event', 'none'].includes(t.bandText) ? t.bandText : 'group'; o.useGroupColor = t.useGroupColor !== false;
    o.align = t.align === 'center' ? 'center' : 'left'; o.font = ['sans', 'serif', 'condensed'].includes(t.font) ? t.font : 'sans'; o.radius = n(t.radius, 0, 12, 3);
    o.logo = (typeof t.logo === 'string' && (t.logo === '' || (/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(t.logo) && t.logo.length < 400000))) ? t.logo : '';
    const bgOk = v => (typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 420000) ? v : '';
    o.bgImg = bgOk(t.bgImg); o.bgBack = bgOk(t.bgBack); o.shade = n(t.shade, 0, 90, 0); o.hole = ['none', 'round', 'slot'].includes(t.hole) ? t.hole : 'none'; o.holeY = n(t.holeY, 2, 60, 5);
    o.eventName = str(t.eventName, 80); o.back = str(t.back, 600);
    o.show = {}; Object.keys(DEFAULT_TPL.show).forEach(k => { o.show[k] = t.show ? t.show[k] !== false : true; });
    o.size = {}; Object.keys(DEFAULT_TPL.size).forEach(k => { o.size[k] = n(t.size && t.size[k], 5, 40, DEFAULT_TPL.size[k]); });
    return o;
  }

  function groupRow(g) {
    const zones = db.prepare('SELECT zone_id FROM event_group_zones WHERE group_id = ?').all(g.id).map(x => x.zone_id);
    const used = db.prepare("SELECT COUNT(*) n FROM event_persons WHERE group_id = ? AND status != 'rejected'").get(g.id).n;
    const files = db.prepare('SELECT file_id FROM event_group_files WHERE group_id = ?').all(g.id).map(x => x.file_id);
    return { ...g, tpl: parse(g.tpl, null), zones, files, used };
  }
  function personRows(pid, where = '', args = []) {
    return db.prepare(`SELECT p.*, g.name AS group_name, g.color AS group_color,
        (SELECT token FROM event_passes WHERE person_id = p.id AND revoked = 0 ORDER BY created_at DESC LIMIT 1) AS token
      FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.project_id = ? ${where} ORDER BY p.name COLLATE NOCASE`).all(pid, ...args);
  }
  function ensurePass(p) {
    const ex = db.prepare('SELECT token FROM event_passes WHERE person_id = ? AND revoked = 0').get(p.id);
    if (ex) return ex.token;
    let t; do { t = tok(); } while (db.prepare('SELECT 1 FROM event_passes WHERE token = ?').get(t));
    db.prepare('INSERT INTO event_passes (id, project_id, person_id, token) VALUES (?, ?, ?, ?)').run(uuid(), p.project_id, p.id, t);
    return t;
  }
  function setStatus(id, status) {
    const p = db.prepare('SELECT * FROM event_persons WHERE id = ?').get(id); if (!p) return;
    db.prepare('UPDATE event_persons SET status = ? WHERE id = ?').run(status, id);
    if (status === 'approved') ensurePass(p);
    else db.prepare('UPDATE event_passes SET revoked = 1 WHERE person_id = ?').run(id);
  }
  function personInput(b, base) {
    const name = str(b.name, 100); if (!name) bad('Bitte einen Namen eintragen.');
    return { name, role: str(b.role, 80), company: str(b.company, 80), email: str(b.email, 120), phone: str(b.phone, 40), note: str(b.note, 300), photo: b.photo === '' || b.photo === null ? null : (photoOk(b.photo) || (base && base.photo) || null) };
  }

  // ── Globales Personenverzeichnis: gleiche Person in mehreren Projekten = ein Datensatz ──
  const nkey = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const lc = v => String(v || '').trim().toLowerCase();
  function findPeople(name, email) {
    const out = new Map(), k = nkey(name);
    if (k) db.prepare('SELECT * FROM people WHERE name_key = ?').all(k).forEach(r => out.set(r.id, r));
    if (lc(email)) db.prepare("SELECT * FROM people WHERE LOWER(email) = ? AND email != ''").all(lc(email)).forEach(r => out.set(r.id, r));
    return [...out.values()];
  }
  // Person mit dem Verzeichnis verknüpfen (vorhandene Person nutzen oder neu anlegen); leere Felder werden aus dem Verzeichnis ergänzt
  function linkGlobal(personId, forceId) {
    const p = db.prepare('SELECT * FROM event_persons WHERE id = ?').get(personId); if (!p) return;
    let g = forceId ? db.prepare('SELECT * FROM people WHERE id = ?').get(forceId) : (p.global_id ? db.prepare('SELECT * FROM people WHERE id = ?').get(p.global_id) : findPeople(p.name, p.email)[0]);
    if (!g) {
      const id = uuid(); db.prepare('INSERT INTO people (id, name, name_key, role, company, email, phone, photo) VALUES (?,?,?,?,?,?,?,?)').run(id, p.name, nkey(p.name), p.role, p.company, p.email, p.phone, p.photo);
      db.prepare('UPDATE event_persons SET global_id = ? WHERE id = ?').run(id, p.id); return;
    }
    const pick = (a, b) => (a && String(a).trim()) ? a : b;
    db.prepare('UPDATE event_persons SET global_id = ?, role = ?, company = ?, email = ?, phone = ?, photo = ? WHERE id = ?').run(g.id, pick(p.role, g.role), pick(p.company, g.company), pick(p.email, g.email), pick(p.phone, g.phone), pick(p.photo, g.photo), p.id);
  }
  function linkUser(personId, uid) { // Zugang gehört zur Person, gilt also in allen Projekten; je Zugang genau eine Person
    if (uid === undefined) return; const g = (db.prepare('SELECT global_id FROM event_persons WHERE id = ?').get(personId) || {}).global_id; if (!g) return;
    const u = uid && db.prepare('SELECT id FROM users WHERE id = ?').get(uid) ? uid : null; if (u) db.prepare('UPDATE people SET user_id = NULL WHERE user_id = ? AND id != ?').run(u, g); db.prepare('UPDATE people SET user_id = ? WHERE id = ?').run(u, g);
  }
  function pushGlobal(personId) { // geänderte Angaben ins Verzeichnis übernehmen
    const p = db.prepare('SELECT * FROM event_persons WHERE id = ?').get(personId); if (!p || !p.global_id) return;
    db.prepare('UPDATE people SET name = ?, name_key = ?, role = ?, company = ?, email = ?, phone = ?, photo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(p.name, nkey(p.name), p.role, p.company, p.email, p.phone, p.photo, p.global_id);
  }
  try { db.prepare('SELECT id FROM event_persons WHERE global_id IS NULL').all().forEach(r => linkGlobal(r.id)); } catch (e) { /* Altbestand wird beim nächsten Start nachgezogen */ }

  function mealRows(pid) {
    return db.prepare('SELECT * FROM event_meals WHERE project_id = ? ORDER BY sort, name COLLATE NOCASE').all(pid).map(m => ({ ...m, groups: db.prepare('SELECT group_id FROM event_meal_groups WHERE meal_id = ?').all(m.id).map(x => x.group_id) }));
  }
  function shiftRows(pid) {
    return db.prepare('SELECT * FROM event_shifts WHERE project_id = ? ORDER BY day, t_from, name COLLATE NOCASE').all(pid).map(x => { const L = db.prepare('SELECT person_id, state, note, self FROM event_shift_persons WHERE shift_id = ?').all(x.id), on = L.filter(y => y.state !== 'no');
      return { ...x, person_ids: on.map(y => y.person_id), states: Object.fromEntries(on.filter(y => y.state).map(y => [y.person_id, y.state])), declined: L.filter(y => y.state === 'no').map(y => ({ id: y.person_id, note: y.note })) }; });
  }

  // ═══ Admin ═══════════════════════════════════════════════════════════
  app.get('/api/ev/:pid', wrap((req, res) => {
    const pr = project(req.params.pid), st = settings(pr.id);
    if (!st.enabled) return res.json({ project: pr, enabled: false });
    const persons = personRows(pr.id), groups = db.prepare('SELECT * FROM event_groups WHERE project_id = ? ORDER BY sort, name COLLATE NOCASE').all(pr.id).map(groupRow);
    const zones = db.prepare('SELECT * FROM event_zones WHERE project_id = ? ORDER BY sort, name COLLATE NOCASE').all(pr.id);
    res.json({ project: pr, enabled: true, template: st.template, groups, zones, persons: persons.map(p => ({ ...p, user_id: (p.global_id && (db.prepare('SELECT user_id FROM people WHERE id = ?').get(p.global_id) || {}).user_id) || null })), meals: mealRows(pr.id), shifts: shiftRows(pr.id), show_run: !!(db.prepare('SELECT show_run FROM event_settings WHERE project_id = ?').get(pr.id) || {}).show_run });
  }));
  // Zuschalten (auch aus dem Modul-System): Standardgruppen anlegen
  app.evEnable = pid => {
    db.prepare('INSERT INTO event_settings (project_id, enabled) VALUES (?, 1) ON CONFLICT(project_id) DO UPDATE SET enabled = 1').run(pid);
    if (!db.prepare('SELECT 1 FROM event_groups WHERE project_id = ?').get(pid)) {
      [['Crew', '#1d1d1f'], ['Helfer', '#34c759'], ['Künstler', '#af52de'], ['Gäste', '#ff9500']].forEach(([n, c], i) => db.prepare('INSERT INTO event_groups (id, project_id, name, color, sort) VALUES (?, ?, ?, ?, ?)').run(uuid(), pid, n, c, i));
    }
  };
  app.post('/api/ev/:pid/enable', wrap((req, res) => {
    const pr = project(req.params.pid), on = req.body && req.body.enabled ? 1 : 0;
    if (on) { app.evEnable(pr.id); if (app.bookModule) app.bookModule(pr.id, 'event', req.user && req.user.userId); }
    else db.prepare('INSERT INTO event_settings (project_id, enabled) VALUES (?, 0) ON CONFLICT(project_id) DO UPDATE SET enabled = 0').run(pr.id);
    res.json({ success: true });
  }));
  app.put('/api/ev/:pid/template', wrap((req, res) => {
    const pr = project(req.params.pid); settings(pr.id);
    db.prepare('INSERT INTO event_settings (project_id, enabled, template) VALUES (?, 1, ?) ON CONFLICT(project_id) DO UPDATE SET template = excluded.template').run(pr.id, JSON.stringify(cleanTpl(req.body)));
    res.json({ success: true });
  }));

  // Gruppen
  const groupFields = b => ({
    name: str(b.name, 60), color: color(b.color) || '#007aff', quota: b.quota === '' || b.quota == null ? null : Math.max(0, parseInt(b.quota, 10) || 0),
    reg_until: /^\d{4}-\d{2}-\d{2}$/.test(b.reg_until || '') ? b.reg_until : null, auto_approve: b.auto_approve ? 1 : 0, notice: str(b.notice, 500) || null,
    p_add: b.p_add ? 1 : 0, p_edit: b.p_edit ? 1 : 0, p_see_all: b.p_see_all ? 1 : 0, p_badges: b.p_badges ? 1 : 0,
    tpl: b.tpl ? JSON.stringify(cleanTpl(b.tpl)) : null, days: daysStr(b.days)
  });
  function saveFiles(gid, pid, ids) {
    db.prepare('DELETE FROM event_group_files WHERE group_id = ?').run(gid);
    const fo = db.prepare('SELECT id FROM file_folders WHERE project_id = ?').get(pid);
    (Array.isArray(ids) ? ids : []).forEach(id => { if (fo && db.prepare('SELECT 1 FROM files WHERE id = ? AND folder_id = ?').get(id, fo.id)) db.prepare('INSERT OR IGNORE INTO event_group_files (group_id, file_id) VALUES (?, ?)').run(gid, id); });
  }
  function saveZones(gid, pid, zones) {
    db.prepare('DELETE FROM event_group_zones WHERE group_id = ?').run(gid);
    (Array.isArray(zones) ? zones : []).forEach(z => { if (db.prepare('SELECT 1 FROM event_zones WHERE id = ? AND project_id = ?').get(z, pid)) db.prepare('INSERT OR IGNORE INTO event_group_zones (group_id, zone_id) VALUES (?, ?)').run(gid, z); });
  }
  app.post('/api/ev/:pid/groups', wrap((req, res) => {
    const pr = project(req.params.pid), f = groupFields(req.body || {}); if (!f.name) bad('Bitte einen Gruppennamen eintragen.');
    const id = uuid();
    db.prepare('INSERT INTO event_groups (id, project_id, name, color, quota, reg_until, auto_approve, notice, p_add, p_edit, p_see_all, p_badges, tpl, days, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,99)').run(id, pr.id, f.name, f.color, f.quota, f.reg_until, f.auto_approve, f.notice, f.p_add, f.p_edit, f.p_see_all, f.p_badges, f.tpl, f.days);
    saveZones(id, pr.id, (req.body || {}).zones); saveFiles(id, pr.id, (req.body || {}).files);
    res.json({ success: true, id });
  }));
  app.put('/api/ev/:pid/groups/:gid', wrap((req, res) => {
    const g = db.prepare('SELECT * FROM event_groups WHERE id = ? AND project_id = ?').get(req.params.gid, req.params.pid); if (!g) bad('Gruppe nicht gefunden', 404);
    const f = groupFields(req.body || {}); if (!f.name) bad('Bitte einen Gruppennamen eintragen.');
    db.prepare('UPDATE event_groups SET name=?, color=?, quota=?, reg_until=?, auto_approve=?, notice=?, p_add=?, p_edit=?, p_see_all=?, p_badges=?, tpl=?, days=? WHERE id = ?').run(f.name, f.color, f.quota, f.reg_until, f.auto_approve, f.notice, f.p_add, f.p_edit, f.p_see_all, f.p_badges, f.tpl, f.days, g.id);
    if ((req.body || {}).zones) saveZones(g.id, g.project_id, req.body.zones);
    if ((req.body || {}).files) saveFiles(g.id, g.project_id, req.body.files);
    res.json({ success: true });
  }));
  app.delete('/api/ev/:pid/groups/:gid', wrap((req, res) => {
    if (db.prepare('SELECT 1 FROM event_persons WHERE group_id = ?').get(req.params.gid)) bad('In dieser Gruppe sind noch Personen. Erst verschieben oder entfernen.');
    db.prepare('DELETE FROM event_group_zones WHERE group_id = ?').run(req.params.gid);
    db.prepare('DELETE FROM event_group_files WHERE group_id = ?').run(req.params.gid);
    db.prepare('DELETE FROM event_meal_groups WHERE group_id = ?').run(req.params.gid);
    db.prepare('DELETE FROM event_groups WHERE id = ? AND project_id = ?').run(req.params.gid, req.params.pid);
    res.json({ success: true });
  }));

  // Zonen
  app.post('/api/ev/:pid/zones', wrap((req, res) => {
    const pr = project(req.params.pid), name = str((req.body || {}).name, 50); if (!name) bad('Bitte einen Namen eintragen.');
    const id = uuid(); db.prepare('INSERT INTO event_zones (id, project_id, name, short, color, sort, days, t_from, t_to) VALUES (?,?,?,?,?,99,?,?,?)').run(id, pr.id, name, str(req.body.short, 3) || name.slice(0, 2).toUpperCase(), color(req.body.color) || '#8e8e93', daysStr(req.body.days), hhmm(req.body.t_from), hhmm(req.body.t_to));
    res.json({ success: true, id });
  }));
  app.put('/api/ev/:pid/zones/:zid', wrap((req, res) => {
    const name = str((req.body || {}).name, 50); if (!name) bad('Bitte einen Namen eintragen.');
    db.prepare('UPDATE event_zones SET name=?, short=?, color=?, days=?, t_from=?, t_to=? WHERE id = ? AND project_id = ?').run(name, str(req.body.short, 3) || name.slice(0, 2).toUpperCase(), color(req.body.color) || '#8e8e93', daysStr(req.body.days), hhmm(req.body.t_from), hhmm(req.body.t_to), req.params.zid, req.params.pid);
    res.json({ success: true });
  }));
  app.delete('/api/ev/:pid/zones/:zid', wrap((req, res) => {
    db.prepare('DELETE FROM event_group_zones WHERE zone_id = ?').run(req.params.zid);
    db.prepare('DELETE FROM event_zones WHERE id = ? AND project_id = ?').run(req.params.zid, req.params.pid);
    res.json({ success: true });
  }));

  // Personen
  app.get('/api/ev/people/search', wrap((req, res) => {
    const q = String(req.query.q || '').trim(), k = nkey(q); if (k.length < 2) return res.json({ people: [] });
    const like = '%' + k.replace(/[%_]/g, '') + '%';
    res.json({ people: db.prepare('SELECT id, name, role, company, email, phone, photo FROM people WHERE name_key LIKE ? OR LOWER(company) LIKE ? ORDER BY updated_at DESC LIMIT 8').all(like, like) });
  }));
  app.post('/api/ev/:pid/persons', wrap((req, res) => {
    const pr = project(req.params.pid), b = req.body || {}, f = personInput(b), id = uuid();
    const gid = b.group_id && db.prepare('SELECT 1 FROM event_groups WHERE id = ? AND project_id = ?').get(b.group_id, pr.id) ? b.group_id : null;
    let glob = b.global_id ? db.prepare('SELECT * FROM people WHERE id = ?').get(b.global_id) : null;
    if (!glob && b.team && b.user_id) glob = db.prepare('SELECT * FROM people WHERE user_id = ?').get(b.user_id) || db.prepare('SELECT * FROM people WHERE name_key = ? AND user_id IS NULL ORDER BY updated_at DESC').get(nkey(f.name)) || null;   // eigene Leute: bekannte Person weiterverwenden
    if (!glob && !b.allow_new) { // gibt es die Person schon?
      const dup = findPeople(f.name, f.email); if (dup.length) return res.status(409).json({ error: 'Diese Person gibt es schon.', duplicates: dup.map(d => ({ id: d.id, name: d.name, role: d.role, company: d.company, email: d.email, phone: d.phone })) });
    }
    if (glob && db.prepare('SELECT 1 FROM event_persons WHERE project_id = ? AND global_id = ?').get(pr.id, glob.id)) bad(`„${glob.name}“ ist in diesem Projekt schon eingetragen.`);
    db.prepare('INSERT INTO event_persons (id, project_id, group_id, name, role, company, email, phone, photo, note, status, consent, source) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)').run(id, pr.id, gid, f.name, f.role, f.company, f.email, f.phone, f.photo, f.note, 'approved', 'admin');
    db.prepare('UPDATE event_persons SET days = ? WHERE id = ?').run(daysStr(b.days), id);
    if (glob) linkGlobal(id, glob.id); else { db.prepare('UPDATE event_persons SET global_id = NULL WHERE id = ?').run(id); if (b.allow_new) { const nid = uuid(); db.prepare('INSERT INTO people (id, name, name_key, role, company, email, phone, photo) VALUES (?,?,?,?,?,?,?,?)').run(nid, f.name, nkey(f.name), f.role, f.company, f.email, f.phone, f.photo); db.prepare('UPDATE event_persons SET global_id = ? WHERE id = ?').run(nid, id); } else linkGlobal(id); }
    pushGlobal(id); linkUser(id, b.user_id);
    setStatus(id, 'approved'); res.json({ success: true, id });
  }));
  app.post('/api/ev/:pid/persons/import', wrap((req, res) => {
    const pr = project(req.params.pid), rows = Array.isArray((req.body || {}).rows) ? req.body.rows.slice(0, 500) : [];
    const groups = db.prepare('SELECT id, name FROM event_groups WHERE project_id = ?').all(pr.id);
    let n = 0, dup = 0;
    db.transaction(() => rows.forEach(r => {
      const name = str(r.name, 100); if (!name) return;
      const g = groups.find(x => x.name.toLowerCase() === str(r.group, 60).toLowerCase());
      const id = uuid();
      db.prepare('INSERT INTO event_persons (id, project_id, group_id, name, role, company, email, phone, status, consent, source) VALUES (?,?,?,?,?,?,?,?,?,1,?)').run(id, pr.id, g ? g.id : null, name, str(r.role, 80), str(r.company, 80), str(r.email, 120), str(r.phone, 40), 'approved', 'import');
      if (!db.prepare('SELECT 1 FROM event_persons WHERE project_id = ? AND global_id IN (SELECT id FROM people WHERE name_key = ?)').get(pr.id, nkey(name))) { linkGlobal(id); pushGlobal(id); } else { db.prepare('DELETE FROM event_persons WHERE id = ?').run(id); dup++; return; }
      setStatus(id, 'approved'); n++;
    }))();
    res.json({ success: true, count: n, skipped: dup });
  }));
  app.put('/api/ev/:pid/persons/:id', wrap((req, res) => {
    const p = db.prepare('SELECT * FROM event_persons WHERE id = ? AND project_id = ?').get(req.params.id, req.params.pid); if (!p) bad('Person nicht gefunden', 404);
    const b = req.body || {}, f = personInput(b, p);
    const gid = b.group_id && db.prepare('SELECT 1 FROM event_groups WHERE id = ? AND project_id = ?').get(b.group_id, p.project_id) ? b.group_id : null;
    db.prepare('UPDATE event_persons SET name=?, role=?, company=?, email=?, phone=?, note=?, photo=?, group_id=?, days=? WHERE id = ?').run(f.name, f.role, f.company, f.email, f.phone, f.note, f.photo, gid, b.days === undefined ? p.days : daysStr(b.days), p.id);
    pushGlobal(p.id); linkUser(p.id, b.user_id);
    res.json({ success: true });
  }));
  app.post('/api/ev/:pid/persons/:id/status', wrap((req, res) => {
    const s = (req.body || {}).status; if (!['pending', 'approved', 'rejected'].includes(s)) bad('Ungültiger Status');
    if (!db.prepare('SELECT 1 FROM event_persons WHERE id = ? AND project_id = ?').get(req.params.id, req.params.pid)) bad('Person nicht gefunden', 404);
    setStatus(req.params.id, s); res.json({ success: true });
  }));
  app.post('/api/ev/:pid/persons/:id/reissue', wrap((req, res) => {
    const p = db.prepare('SELECT * FROM event_persons WHERE id = ? AND project_id = ?').get(req.params.id, req.params.pid); if (!p) bad('Person nicht gefunden', 404);
    db.prepare('UPDATE event_passes SET revoked = 1 WHERE person_id = ?').run(p.id);
    res.json({ success: true, token: ensurePass(p) });
  }));
  app.delete('/api/ev/:pid/persons/:id', wrap((req, res) => {
    const lo = require('./loans').openOf(db, req.params.id); if (lo.length) bad(`Diese Person hat noch ${lo.map(l => l.label).slice(0, 3).join(', ')}. Bitte erst unter „Ausgabe“ zurückbuchen.`, 409);
    db.prepare('DELETE FROM event_passes WHERE person_id = ?').run(req.params.id);
    db.prepare('DELETE FROM event_shift_persons WHERE person_id = ?').run(req.params.id);
    db.prepare('DELETE FROM event_persons WHERE id = ? AND project_id = ?').run(req.params.id, req.params.pid);
    res.json({ success: true });
  }));
  app.post('/api/ev/:pid/printed', wrap((req, res) => {
    const ids = Array.isArray((req.body || {}).ids) ? req.body.ids : [];
    ids.forEach(id => db.prepare("UPDATE event_passes SET printed_at = datetime('now') WHERE person_id = ? AND revoked = 0 AND project_id = ?").run(id, req.params.pid));
    res.json({ success: true });
  }));

  // Kontrolle (Scan): code = Pass-Token (mit oder ohne „EVP:“). Prüft Pass, Status, Tage, Zone (inkl. Zeitfenster) und Verpflegung.
  function runScan(pr, b, userId) {
    const code = str(b.code, 60).replace(/^EVP:/i, '');
    const zone = b.zone_id ? db.prepare('SELECT * FROM event_zones WHERE id = ? AND project_id = ?').get(b.zone_id, pr.id) : null;
    const meal = b.meal_id ? db.prepare('SELECT * FROM event_meals WHERE id = ? AND project_id = ?').get(b.meal_id, pr.id) : null;
    const dir = meal ? 'meal' : (['in', 'out', 'check'].includes(b.direction) ? b.direction : 'check');
    let at = b.at && !isNaN(Date.parse(b.at)) ? new Date(b.at) : new Date(); if (at.getTime() > Date.now()) at = new Date();
    const { day, time } = berlin(at), device = str(b.device, 40);
    const pass = db.prepare('SELECT * FROM event_passes WHERE token = ? AND project_id = ?').get(code, pr.id);
    const p = pass ? db.prepare('SELECT p.*, g.name group_name, g.color group_color, g.days group_days FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.id = ?').get(pass.person_id) : null;
    let ok = true, reason = '', mealInfo = null;
    const eff = p ? (dayList(p.days).length ? dayList(p.days) : dayList(p.group_days)) : [];
    if (!pass || !p) { ok = false; reason = 'Unbekannter Pass'; }
    else if (pass.revoked) { ok = false; reason = 'Pass gesperrt oder ersetzt'; }
    else if (p.status !== 'approved') { ok = false; reason = 'Person nicht freigegeben'; }
    else if (eff.length && !eff.includes(day)) { ok = false; reason = `Heute nicht gültig (gültig: ${eff.map(fmtD).join(', ')})`; }
    else if (zone && !db.prepare('SELECT 1 FROM event_group_zones WHERE group_id = ? AND zone_id = ?').get(p.group_id, zone.id)) { ok = false; reason = `Kein Zutritt: ${zone.name}`; }
    else if (zone && dayList(zone.days).length && !dayList(zone.days).includes(day)) { ok = false; reason = `${zone.name} nur am ${dayList(zone.days).map(fmtD).join(', ')}`; }
    else if (zone && zone.t_from && zone.t_to && (zone.t_from <= zone.t_to ? (time < zone.t_from || time > zone.t_to) : (time < zone.t_from && time > zone.t_to))) { ok = false; reason = `${zone.name} nur ${zone.t_from}–${zone.t_to} Uhr`; }
    else if (meal) {
      const only = db.prepare('SELECT group_id FROM event_meal_groups WHERE meal_id = ?').all(meal.id).map(x => x.group_id);
      const used = db.prepare("SELECT COUNT(*) n FROM event_scans WHERE person_id = ? AND meal_id = ? AND result = 'ok' AND day = ?").get(p.id, meal.id, day).n;
      if (only.length && !only.includes(p.group_id)) { ok = false; reason = `${meal.name}: nicht für diese Gruppe`; }
      else if (meal.per_day && used >= meal.per_day) { ok = false; reason = `${meal.name}: schon eingelöst (${used}/${meal.per_day})`; }
      mealInfo = { name: meal.name, used: used + (ok ? 1 : 0), per_day: meal.per_day };
    }
    else if (dir === 'in' && p.presence === 'in' && !zone) { reason = 'Bereits eingecheckt'; }
    if (ok && p && (dir === 'in' || dir === 'out') && !zone) db.prepare('UPDATE event_persons SET presence = ? WHERE id = ?').run(dir === 'in' ? 'in' : 'out', p.id);
    db.prepare('INSERT INTO event_scans (id, project_id, person_id, zone_id, direction, result, reason, user_id, at, device, meal_id, day) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(uuid(), pr.id, p ? p.id : null, zone ? zone.id : null, dir, ok ? 'ok' : 'denied', reason, userId || null, at.toISOString().slice(0, 19).replace('T', ' '), device, meal ? meal.id : null, day);
    return { ok, reason, direction: dir, zone: zone && zone.name, meal: mealInfo, person: p && { id: p.id, name: p.name, role: p.role, company: p.company, group_name: p.group_name, group_color: p.group_color, photo: p.photo, presence: ok && (dir === 'in' || dir === 'out') && !zone ? (dir === 'in' ? 'in' : 'out') : p.presence } };
  }
  app.post('/api/ev/:pid/scan', wrap((req, res) => { res.json(runScan(project(req.params.pid), req.body || {}, req.user && req.user.userId)); }));
  // Nachträglich übertragene Offline-Scans (älteste zuerst)
  app.post('/api/ev/:pid/scan/batch', wrap((req, res) => {
    const pr = project(req.params.pid), list = Array.isArray((req.body || {}).scans) ? req.body.scans.slice(0, 500) : [];
    const out = db.transaction(() => list.map(b => { try { const r = runScan(pr, b, req.user && req.user.userId); return { ok: r.ok, reason: r.reason }; } catch (e) { return { ok: false, reason: e.message }; } }))();
    res.json({ success: true, results: out });
  }));
  // Daten für die Kontrolle ohne Netz (kein Foto, nur das Nötigste)
  app.get('/api/ev/:pid/offline', wrap((req, res) => {
    const pr = project(req.params.pid), { day } = berlin(new Date());
    const persons = db.prepare(`SELECT pa.token, p.id, p.name, p.role, p.company, p.group_id, p.days, p.presence, g.name group_name, g.color group_color, g.days group_days
      FROM event_passes pa JOIN event_persons p ON p.id = pa.person_id LEFT JOIN event_groups g ON g.id = p.group_id WHERE pa.project_id = ? AND pa.revoked = 0 AND p.status = 'approved'`).all(pr.id);
    const gz = db.prepare('SELECT x.group_id, x.zone_id FROM event_group_zones x JOIN event_groups g ON g.id = x.group_id WHERE g.project_id = ?').all(pr.id);
    const used = db.prepare("SELECT person_id, meal_id, COUNT(*) n FROM event_scans WHERE project_id = ? AND day = ? AND meal_id IS NOT NULL AND result = 'ok' GROUP BY person_id, meal_id").all(pr.id, day);
    res.json({ at: new Date().toISOString(), persons, group_zones: gz, zones: db.prepare('SELECT * FROM event_zones WHERE project_id = ?').all(pr.id), meals: mealRows(pr.id), used });
  }));
  app.get('/api/ev/:pid/scans', wrap((req, res) => {
    res.json(db.prepare(`SELECT s.*, p.name person_name, z.name zone_name, m.name meal_name FROM event_scans s LEFT JOIN event_persons p ON p.id = s.person_id LEFT JOIN event_zones z ON z.id = s.zone_id LEFT JOIN event_meals m ON m.id = s.meal_id WHERE s.project_id = ? ORDER BY s.at DESC LIMIT 100`).all(req.params.pid));
  }));

  // Verpflegung
  const mealIn = b => ({ name: str(b.name, 50), per_day: b.per_day === '' || b.per_day == null ? null : Math.max(1, Math.min(20, parseInt(b.per_day, 10) || 1)), color: color(b.color) || '#ff9500' });
  const saveMealGroups = (id, pid, ids) => { db.prepare('DELETE FROM event_meal_groups WHERE meal_id = ?').run(id); (Array.isArray(ids) ? ids : []).forEach(g => { if (db.prepare('SELECT 1 FROM event_groups WHERE id = ? AND project_id = ?').get(g, pid)) db.prepare('INSERT OR IGNORE INTO event_meal_groups (meal_id, group_id) VALUES (?, ?)').run(id, g); }); };
  app.post('/api/ev/:pid/meals', wrap((req, res) => {
    const pr = project(req.params.pid), m = mealIn(req.body || {}); if (!m.name) bad('Bitte einen Namen eintragen (z. B. Catering).');
    const id = uuid(); db.prepare('INSERT INTO event_meals (id, project_id, name, per_day, color, sort) VALUES (?,?,?,?,?,99)').run(id, pr.id, m.name, m.per_day, m.color);
    saveMealGroups(id, pr.id, req.body.groups); res.json({ success: true, id });
  }));
  app.put('/api/ev/:pid/meals/:id', wrap((req, res) => {
    const m = mealIn(req.body || {}); if (!m.name) bad('Bitte einen Namen eintragen.');
    db.prepare('UPDATE event_meals SET name=?, per_day=?, color=? WHERE id = ? AND project_id = ?').run(m.name, m.per_day, m.color, req.params.id, req.params.pid);
    saveMealGroups(req.params.id, req.params.pid, req.body.groups); res.json({ success: true });
  }));
  app.delete('/api/ev/:pid/meals/:id', wrap((req, res) => {
    db.prepare('DELETE FROM event_meal_groups WHERE meal_id = ?').run(req.params.id);
    db.prepare('DELETE FROM event_meals WHERE id = ? AND project_id = ?').run(req.params.id, req.params.pid); res.json({ success: true });
  }));

  // Schichten
  const shiftIn = b => ({ name: str(b.name, 60), day: /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : null, t_from: hhmm(b.t_from), t_to: hhmm(b.t_to), need: b.need === '' || b.need == null ? null : Math.max(0, parseInt(b.need, 10) || 0), place: str(b.place, 60), note: str(b.note, 300) });
  const extra = (b, o) => { const n = (k, d) => b[k] === undefined ? d : b[k], m = n('min_need', o.min_need), r = n('reply_by', o.reply_by); return { min_need: m === '' || m == null ? null : Math.max(0, parseInt(m, 10) || 0), reply_by: /^\d{4}-\d{2}-\d{2}$/.test(r || '') ? r : null, confirm: n('confirm', o.confirm) ? 1 : 0, signup: n('signup', o.signup) ? 1 : 0 }; };
  const saveExtra = (id, e) => db.prepare('UPDATE event_shifts SET min_need = ?, reply_by = ?, confirm = ?, signup = ? WHERE id = ?').run(e.min_need, e.reply_by, e.confirm, e.signup, id);
  const shiftOf = (id, pid) => db.prepare('SELECT * FROM event_shifts WHERE id = ? AND project_id = ?').get(id, pid);
  const checkMin = (f, e) => { if (e.min_need && f.need != null && e.min_need > f.need) bad('„Mindestens“ darf nicht größer sein als „Personen gebraucht“.'); };
  const grp = (v, pid) => v && db.prepare('SELECT 1 FROM event_groups WHERE id = ? AND project_id = ?').get(v, pid) ? v : null;
  app.post('/api/ev/:pid/shifts', wrap((req, res) => {
    const pr = project(req.params.pid), b = req.body || {}, f = shiftIn(b), ex = extra(b, {}); if (!f.name) bad('Bitte einen Namen eintragen (z. B. Einlass Nord).'); checkMin(f, ex);
    const id = uuid(); db.prepare('INSERT INTO event_shifts (id, project_id, name, day, t_from, t_to, need, place, note, group_id) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, pr.id, f.name, f.day, f.t_from, f.t_to, f.need, f.place, f.note, grp(b.group_id, pr.id));
    saveExtra(id, ex); crew.savePersons(db, shiftOf(id, pr.id), Array.isArray(b.person_ids) ? b.person_ids : []); res.json({ success: true, id });
  }));
  app.put('/api/ev/:pid/shifts/:id', wrap((req, res) => {
    const b = req.body || {}, f = shiftIn(b), old = shiftOf(req.params.id, req.params.pid); if (!f.name) bad('Bitte einen Namen eintragen.'); if (!old) bad('Schicht nicht gefunden', 404);
    const ex = extra(b, old); checkMin(f, ex);
    db.prepare('UPDATE event_shifts SET name=?, day=?, t_from=?, t_to=?, need=?, place=?, note=?, group_id=? WHERE id = ? AND project_id = ?').run(f.name, f.day, f.t_from, f.t_to, f.need, f.place, f.note, grp(b.group_id, req.params.pid), req.params.id, req.params.pid);
    saveExtra(old.id, ex); const again = crew.savePersons(db, shiftOf(old.id, old.project_id), Array.isArray(b.person_ids) ? b.person_ids : null, old); res.json({ success: true, again });
  }));
  app.delete('/api/ev/:pid/shifts/:id', wrap((req, res) => {
    db.prepare('DELETE FROM event_shift_persons WHERE shift_id = ?').run(req.params.id);
    db.prepare('DELETE FROM event_shifts WHERE id = ? AND project_id = ?').run(req.params.id, req.params.pid); res.json({ success: true });
  }));

  // Dateien aus dem Projektordner der Dateiablage (für die Freigabe je Gruppe)
  app.get('/api/ev/:pid/files', wrap((req, res) => {
    const fo = db.prepare('SELECT id FROM file_folders WHERE project_id = ?').get(req.params.pid);
    res.json({ folder_id: fo ? fo.id : null, files: fo ? db.prepare('SELECT id, name, size FROM files WHERE folder_id = ? ORDER BY name COLLATE NOCASE').all(fo.id) : [] });
  }));

  // Auswertung & Export
  app.get('/api/ev/:pid/stats', wrap((req, res) => {
    const pr = project(req.params.pid), id = pr.id, q = (sql, ...a) => db.prepare(sql).all(id, ...a);
    const persons = q('SELECT status, presence, COUNT(*) n FROM event_persons WHERE project_id = ? GROUP BY status, presence');
    const sum = (f) => persons.filter(f).reduce((a, x) => a + x.n, 0);
    const groups = q(`SELECT g.id, g.name, g.color, g.quota,
        (SELECT COUNT(*) FROM event_persons p WHERE p.group_id = g.id AND p.status != 'rejected') AS total,
        (SELECT COUNT(*) FROM event_persons p WHERE p.group_id = g.id AND p.status = 'approved') AS approved,
        (SELECT COUNT(*) FROM event_persons p WHERE p.group_id = g.id AND p.status = 'pending') AS pending,
        (SELECT COUNT(*) FROM event_persons p WHERE p.group_id = g.id AND p.presence = 'in') AS inside,
        (SELECT COUNT(DISTINCT s.person_id) FROM event_scans s JOIN event_persons p ON p.id = s.person_id WHERE p.group_id = g.id AND s.result = 'ok' AND s.direction = 'in') AS came
      FROM event_groups g WHERE g.project_id = ? ORDER BY g.sort, g.name COLLATE NOCASE`);
    const days = q("SELECT day, SUM(direction='in' AND result='ok') AS entries, COUNT(DISTINCT CASE WHEN direction='in' AND result='ok' THEN person_id END) AS people, SUM(result='denied') AS denied FROM event_scans WHERE project_id = ? AND day IS NOT NULL GROUP BY day ORDER BY day");
    const zones = q("SELECT z.name, SUM(s.result='ok') AS ok, SUM(s.result='denied') AS denied FROM event_scans s JOIN event_zones z ON z.id = s.zone_id WHERE s.project_id = ? GROUP BY z.id ORDER BY z.name");
    const meals = q("SELECT m.name, s.day, COUNT(*) AS n FROM event_scans s JOIN event_meals m ON m.id = s.meal_id WHERE s.project_id = ? AND s.result = 'ok' GROUP BY m.id, s.day ORDER BY s.day, m.name");
    const devices = q("SELECT COALESCE(NULLIF(device,''),'(ohne Name)') AS device, COUNT(*) AS n, SUM(result='denied') AS denied FROM event_scans WHERE project_id = ? GROUP BY 1 ORDER BY n DESC");
    const denied = q("SELECT reason, COUNT(*) AS n FROM event_scans WHERE project_id = ? AND result = 'denied' GROUP BY reason ORDER BY n DESC LIMIT 8");
    const noShow = db.prepare("SELECT COUNT(*) n FROM event_persons p WHERE p.project_id = ? AND p.status = 'approved' AND NOT EXISTS (SELECT 1 FROM event_scans s WHERE s.person_id = p.id AND s.direction = 'in' AND s.result = 'ok')").get(id).n;
    const shifts = shiftRows(id), open = shifts.reduce((a, x) => a + Math.max(0, (x.need || 0) - x.person_ids.length), 0);
    res.json({ approved: sum(x => x.status === 'approved'), pending: sum(x => x.status === 'pending'), inside: sum(x => x.status === 'approved' && x.presence === 'in'), noShow, scans: db.prepare('SELECT COUNT(*) n FROM event_scans WHERE project_id = ?').get(id).n, groups, days, zones, meals, devices, denied, shifts: { count: shifts.length, open } });
  }));
  const csv = rows => '﻿' + rows.map(r => r.map(v => { v = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n');
  app.get('/api/ev/:pid/export/:what', wrap((req, res) => {
    const pr = project(req.params.pid), id = pr.id, w = req.params.what; let rows;
    const stat = { pending: 'wartet', approved: 'freigegeben', rejected: 'abgelehnt' };
    if (w === 'persons') {
      rows = [['Name', 'Gruppe', 'Funktion', 'Firma', 'E-Mail', 'Telefon', 'Status', 'Gültige Tage', 'Vor Ort', 'Pass gedruckt', 'Anmeldung']];
      db.prepare(`SELECT p.*, g.name gname, (SELECT printed_at FROM event_passes WHERE person_id = p.id AND revoked = 0 LIMIT 1) printed FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.project_id = ? ORDER BY p.name COLLATE NOCASE`).all(id)
        .forEach(p => rows.push([p.name, p.gname, p.role, p.company, p.email, p.phone, stat[p.status], dayList(p.days).map(fmtD).join(' '), p.presence === 'in' ? 'ja' : '', p.printed ? 'ja' : '', p.source === 'self' ? 'selbst' : p.source]));
    } else if (w === 'scans') {
      rows = [['Zeit (UTC)', 'Tag', 'Person', 'Aktion', 'Zone', 'Verpflegung', 'Ergebnis', 'Grund', 'Scanner']];
      db.prepare(`SELECT s.*, p.name pn, z.name zn, m.name mn FROM event_scans s LEFT JOIN event_persons p ON p.id = s.person_id LEFT JOIN event_zones z ON z.id = s.zone_id LEFT JOIN event_meals m ON m.id = s.meal_id WHERE s.project_id = ? ORDER BY s.at`).all(id)
        .forEach(s => rows.push([s.at, s.day, s.pn || 'Unbekannt', { in: 'Einlass', out: 'Auslass', check: 'Prüfung', meal: 'Verpflegung' }[s.direction] || s.direction, s.zn, s.mn, s.result === 'ok' ? 'ok' : 'abgelehnt', s.reason, s.device]));
    } else if (w === 'meals') {
      rows = [['Tag', 'Verpflegung', 'Person', 'Gruppe', 'Uhrzeit (UTC)']];
      db.prepare(`SELECT s.day, m.name mn, p.name pn, g.name gn, s.at FROM event_scans s JOIN event_meals m ON m.id = s.meal_id LEFT JOIN event_persons p ON p.id = s.person_id LEFT JOIN event_groups g ON g.id = p.group_id WHERE s.project_id = ? AND s.result = 'ok' ORDER BY s.day, m.name, s.at`).all(id)
        .forEach(s => rows.push([s.day, s.mn, s.pn, s.gn, String(s.at).slice(11, 16)]));
    } else if (w === 'shifts') {
      rows = [['Tag', 'Von', 'Bis', 'Schicht', 'Ort', 'Person', 'Gruppe', 'Telefon', 'Bedarf', 'Zusage']];
      shiftRows(id).forEach(x => { const ps = x.person_ids.map(pid => db.prepare('SELECT p.id, p.name, p.phone, g.name gn FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.id = ?').get(pid)).filter(Boolean);
        if (!ps.length) rows.push([x.day, x.t_from, x.t_to, x.name, x.place, '(offen)', '', '', x.need]); else ps.forEach(p => rows.push([x.day, x.t_from, x.t_to, x.name, x.place, p.name, p.gn, p.phone, x.need, { ask: 'offen', yes: 'zugesagt' }[x.states[p.id]] || 'fest eingeteilt'])); x.declined.forEach(d => { const n = db.prepare('SELECT name FROM event_persons WHERE id = ?').get(d.id); if (n) rows.push([x.day, x.t_from, x.t_to, x.name, x.place, n.name, '', '', x.need, 'abgesagt' + (d.note ? ': ' + d.note : '')]); }); });
    } else bad('Unbekannter Export', 404);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ project: id, art: ({ persons: 'Personenliste', scans: 'Scan-Protokoll', meals: 'Verpflegung', shifts: 'Schichtplan' })[w], ext: 'csv' }).name)}`);
    res.send(csv(rows));
  }));

  // QR als SVG (nur für existierende Pässe)
  const qrRoute = async (req, res) => {
    try {
      const p = db.prepare('SELECT 1 FROM event_passes WHERE token = ?').get(req.params.token); if (!p) return res.status(404).end();
      res.setHeader('Content-Type', 'image/svg+xml'); res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(await QRCode.toString('EVP:' + req.params.token, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } }));
    } catch (e) { res.status(500).end(); }
  };
  app.get('/api/evp/qr/:token', qrRoute);

  // ═══ Öffentlich per Link: Schichtplan und persönliche Helferseite ═══
  // Schichtplan teilen: Link ohne Anmeldung (nur Namen, keine Telefonnummern); Link lässt sich widerrufen
  app.post('/api/ev/:pid/plan-link', wrap((req, res) => {
    const pr = project(req.params.pid); settings(pr.id);
    const t = req.body && req.body.off ? null : (db.prepare('SELECT plan_token FROM event_settings WHERE project_id = ?').get(pr.id) || {}).plan_token || crypto.randomBytes(14).toString('base64url');
    db.prepare('INSERT INTO event_settings (project_id, enabled, plan_token) VALUES (?, 1, ?) ON CONFLICT(project_id) DO UPDATE SET plan_token = excluded.plan_token').run(pr.id, t);
    res.json({ token: t });
  }));
  app.put('/api/ev/:pid/show-run', wrap((req, res) => { const pr = project(req.params.pid); db.prepare('UPDATE event_settings SET show_run = ? WHERE project_id = ?').run((req.body || {}).on ? 1 : 0, pr.id); res.json({ success: true }); }));
  app.get('/api/ev/:pid/plan-link', wrap((req, res) => { const pr = project(req.params.pid); res.json({ token: (db.prepare('SELECT plan_token FROM event_settings WHERE project_id = ?').get(pr.id) || {}).plan_token || null }); }));
  app.get('/api/evp/plan/:t', wrap((req, res) => {
    const st = db.prepare('SELECT project_id FROM event_settings WHERE plan_token = ? AND enabled = 1').get(req.params.t); if (!st) bad('Dieser Schichtplan-Link ist ungültig oder wurde widerrufen.', 404);
    const pr = project(st.project_id), nm = id => db.prepare('SELECT p.name, g.name gn FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.id = ?').get(id);
    res.json({ event: { name: pr.name, start: pr.start_date, end: pr.end_date }, shifts: shiftRows(pr.id).map(x => ({ id: x.id, name: x.name, day: x.day, t_from: x.t_from, t_to: x.t_to, place: x.place, need: x.need, note: x.note, people: x.person_ids.map(nm).filter(Boolean).map(p => ({ name: p.name, group: p.gn })) })) });
  }));
  // Helferansicht: persönliche Seite per Pass-Code (QR, Zonen, Tage, Schichten, Verpflegung)
  app.get('/api/evp/p/:token', wrap((req, res) => {
    const pass = db.prepare('SELECT * FROM event_passes WHERE token = ? AND revoked = 0').get(req.params.token); if (!pass) bad('Dieser Pass ist ungültig oder wurde ersetzt.', 404);
    const st = settings(pass.project_id); if (!st.enabled) bad('Dieser Link ist nicht mehr aktiv.', 404);
    const pr = project(pass.project_id), p = db.prepare('SELECT p.*, g.name group_name, g.color group_color, g.days group_days FROM event_persons p LEFT JOIN event_groups g ON g.id = p.group_id WHERE p.id = ?').get(pass.person_id);
    if (!p || p.status !== 'approved') bad('Diese Person ist nicht freigegeben.', 403);
    const { day } = berlin(new Date());
    const zones = db.prepare('SELECT z.name, z.short, z.color, z.days, z.t_from, z.t_to FROM event_zones z JOIN event_group_zones x ON x.zone_id = z.id WHERE x.group_id = ? ORDER BY z.sort, z.name').all(p.group_id || '');
    const meals = mealRows(pr.id).filter(m => !m.groups.length || m.groups.includes(p.group_id)).map(m => ({ name: m.name, per_day: m.per_day, used: db.prepare("SELECT COUNT(*) n FROM event_scans WHERE person_id = ? AND meal_id = ? AND result = 'ok' AND day = ?").get(p.id, m.id, day).n }));
    const shifts = crew.mineOf(db, p.id).map(x => crew.pub(x, x)), run = (db.prepare('SELECT show_run FROM event_settings WHERE project_id = ?').get(pr.id) || {}).show_run ? require('./schedule').merged(db, pr.id, { external: true, onlyRun: true }).filter(r => r.day >= day) : [];
    res.json({ event: { name: pr.name, start: pr.start_date, end: pr.end_date }, person: { name: p.name, role: p.role, company: p.company, photo: p.photo, group_name: p.group_name, group_color: p.group_color }, token: pass.token,
      days: dayList(p.days).length ? dayList(p.days) : dayList(p.group_days), today: day, zones, meals, shifts, open: crew.openFor(db, p), run, loans: require('./loans').openOf(db, p.id) });
  }));
  app.post('/api/evp/p/:token/shift/:sid', wrap((req, res) => {
    const pass = db.prepare('SELECT * FROM event_passes WHERE token = ? AND revoked = 0').get(req.params.token); if (!pass || !settings(pass.project_id).enabled) bad('Dieser Link ist nicht mehr aktiv.', 404); project(pass.project_id);
    const p = crew.personOf(db, pass.person_id); if (!p || p.status !== 'approved') bad('Diese Person ist nicht freigegeben.', 403);
    crew.answer(db, p, req.params.sid, req.body); res.json({ success: true });
  }));
}

module.exports = { register, DEFAULT_TPL };
