// Projekt teilen (seit 3.410.55): Link für Externe (z. B. Stagehands) mit Ansehen oder Mitarbeiten, befristet oder bis Projektende.
// Verwaltung unter /api/projects/:id/shares (Rechte wie Projekte), die Seite für Externe liegt unter /p/<Token> (ohne Anmeldung).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const SECTIONS = ['events', 'run', 'items', 'notes', 'files'];
const HOURS = { 1: 24, 3: 72, 7: 168, 30: 720 }; // Auswahl in Tagen → Stunden
const HIDDEN_FOLDERS = ['rechnungen und angebote', 'projektbericht']; // diese Ordner im Projektordner sieht man über den Link nie
const EXT_OK = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.txt', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.dwg', '.dxf', '.zip']);
const IMG = /^image\/(png|jpe?g|gif|webp)$/;
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', txt: 'text/plain' };
const H = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const deDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
const deShort = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}.${m[2]}.` : ''; };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const wday = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? WD[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : ''; };
const fsz = (b) => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : (b || 0) + ' B';
const stamp = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function register(app, { getDb, logger, dataDir }) {
  const db0 = getDb();
  const filesRoot = path.join(dataDir, 'files'), thumbs = path.join(filesRoot, '.thumbs');
  const legacyDir = path.join(__dirname, 'public', 'uploads', 'projects');
  let sharp = null; try { sharp = require('sharp'); } catch (e) {}
  db0.exec(`CREATE TABLE IF NOT EXISTS project_shares (
    token TEXT PRIMARY KEY, project_id TEXT NOT NULL, label TEXT, mode TEXT NOT NULL DEFAULT 'view',
    expires_at TEXT, until_end INTEGER NOT NULL DEFAULT 0, sections TEXT NOT NULL DEFAULT 'events,items,notes,files',
    created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, last_seen_at TEXT, views INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS idx_project_shares_project ON project_shares(project_id);`);

  const projectOf = (db, id) => db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(String(id || ''));
  // Gültigkeit: bis zu einem Zeitpunkt, bis zum Ende des Projekts (dynamisch, folgt Terminänderungen) oder unbegrenzt
  function state(sh, pr) {
    if (!pr) return { valid: false, text: 'Projekt nicht mehr vorhanden' };
    if (sh.until_end) {
      const end = String(pr.end_date || pr.start_date || '').slice(0, 10);
      if (!end) return { valid: true, text: 'bis zum Projektende (noch kein Enddatum)' };
      return todayStr() <= end ? { valid: true, text: 'bis Projektende (' + deDate(end) + ')' } : { valid: false, text: 'Projekt beendet am ' + deDate(end) };
    }
    if (sh.expires_at) {
      const t = Date.parse(sh.expires_at);
      return t > Date.now() ? { valid: true, text: 'bis ' + stamp(sh.expires_at) } : { valid: false, text: 'abgelaufen am ' + stamp(sh.expires_at) };
    }
    return { valid: true, text: 'bis du ihn beendest' };
  }
  const cleanSections = (a) => { const l = (Array.isArray(a) ? a : String(a || '').split(',')).map(String).filter(x => SECTIONS.includes(x)); return SECTIONS.filter(s => l.includes(s)).join(','); };
  const cleanLabel = (s) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);
  const expiry = (v, pr) => { // v: 'end' | Tage (1/3/7/30) | 0/leer = unbegrenzt
    if (v === 'end') {
      if (!pr || !(pr.end_date || pr.start_date)) { const e = new Error('Das Projekt hat noch kein Datum. Trage zuerst Start oder Ende ein oder wähle eine andere Dauer.'); e.status = 400; throw e; }
      return { until_end: 1, expires_at: null };
    }
    const d = parseInt(v, 10);
    if (!d) return { until_end: 0, expires_at: null };
    if (!HOURS[d]) { const e = new Error('Unbekannte Dauer.'); e.status = 400; throw e; }
    return { until_end: 0, expires_at: new Date(Date.now() + HOURS[d] * 3600000).toISOString() };
  };
  const wrap = (fn) => (req, res) => { try { fn(req, res); } catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : 'Fehler: ' + e.message }); if (!e.status) logger.error('[Teilen]', e); } };
  const names = (db) => Object.fromEntries(db.prepare('SELECT id, name FROM users').all().map(u => [u.id, u.name]));
  const row = (r, pr, u) => { const s = state(r, pr); return { token: r.token, label: r.label || '', mode: r.mode, sections: r.sections ? r.sections.split(',') : [], until_end: !!r.until_end, expires_at: r.expires_at, valid: s.valid, until: s.text, views: r.views, last_seen_at: r.last_seen_at, created_at: r.created_at, created_name: u[r.created_by] || '' }; };

  // ── Verwaltung (angemeldet) ──
  app.get('/api/projects/:id/shares', wrap((req, res) => {
    const db = getDb(), pr = projectOf(db, req.params.id); if (!pr) { const e = new Error('Projekt nicht gefunden'); e.status = 404; throw e; }
    const u = names(db);
    res.json({ has_dates: !!(pr.end_date || pr.start_date), shares: db.prepare('SELECT * FROM project_shares WHERE project_id = ? ORDER BY created_at DESC').all(pr.id).map(r => row(r, pr, u)) });
  }));
  app.post('/api/projects/:id/shares', wrap((req, res) => {
    const db = getDb(), pr = projectOf(db, req.params.id), b = req.body || {}; if (!pr) { const e = new Error('Projekt nicht gefunden'); e.status = 404; throw e; }
    if (db.prepare('SELECT COUNT(*) n FROM project_shares WHERE project_id = ?').get(pr.id).n >= 30) { const e = new Error('Mehr als 30 Links pro Projekt sind nicht möglich. Beende nicht mehr gebrauchte Links.'); e.status = 400; throw e; }
    const ex = expiry(b.expires, pr), sec = cleanSections(b.sections === undefined ? SECTIONS : b.sections), token = crypto.randomBytes(18).toString('base64url');
    db.prepare('INSERT INTO project_shares (token, project_id, label, mode, expires_at, until_end, sections, created_by) VALUES (?,?,?,?,?,?,?,?)')
      .run(token, pr.id, cleanLabel(b.label), b.mode === 'edit' ? 'edit' : 'view', ex.expires_at, ex.until_end, sec, (req.user || {}).userId || null);
    logger.info(`[Teilen] ${(req.user || {}).name || '?'} teilt „${pr.name}“ (${b.mode === 'edit' ? 'Mitarbeiten' : 'Ansehen'}, ${state({ ...ex }, pr).text})`);
    res.json({ success: true, token });
  }));
  app.put('/api/projects/:id/shares/:token', wrap((req, res) => {
    const db = getDb(), pr = projectOf(db, req.params.id), b = req.body || {};
    const sh = db.prepare('SELECT * FROM project_shares WHERE token = ? AND project_id = ?').get(req.params.token, req.params.id);
    if (!pr || !sh) { const e = new Error('Link nicht gefunden'); e.status = 404; throw e; }
    const ex = b.expires === undefined ? { until_end: sh.until_end, expires_at: sh.expires_at } : expiry(b.expires, pr);
    db.prepare('UPDATE project_shares SET label = ?, mode = ?, expires_at = ?, until_end = ?, sections = ? WHERE token = ?')
      .run(b.label === undefined ? sh.label : cleanLabel(b.label), b.mode === undefined ? sh.mode : (b.mode === 'edit' ? 'edit' : 'view'), ex.expires_at, ex.until_end, b.sections === undefined ? sh.sections : cleanSections(b.sections), sh.token);
    res.json({ success: true });
  }));
  app.delete('/api/projects/:id/shares/:token', wrap((req, res) => {
    const r = getDb().prepare('DELETE FROM project_shares WHERE token = ? AND project_id = ?').run(req.params.token, req.params.id);
    if (r.changes) logger.info(`[Teilen] ${(req.user || {}).name || '?'} hat einen Projekt-Link beendet`);
    res.json({ success: true });
  }));
  // Aufräumen: Links zu gelöschten Projekten und seit über 30 Tagen abgelaufene Links
  const purge = () => { try {
    const db = getDb();
    db.prepare("DELETE FROM project_shares WHERE project_id NOT IN (SELECT id FROM projects WHERE deleted_at IS NULL)").run();
    db.prepare("DELETE FROM project_shares WHERE until_end = 0 AND expires_at IS NOT NULL AND expires_at < ?").run(new Date(Date.now() - 30 * 86400000).toISOString());
  } catch (e) { logger.error('[Teilen] aufräumen', e); } };
  purge(); setInterval(purge, 6 * 3600000).unref();

  // ── Inhalt für Externe ──
  const hits = new Map();
  const limited = (req, max) => { const k = req.ip + '|' + max, now = Date.now(), h = (hits.get(k) || []).filter(t => now - t < 60000); h.push(now); hits.set(k, h); if (hits.size > 3000) hits.clear(); return h.length > max; };
  const shareOf = (db, token) => {
    const sh = db.prepare('SELECT * FROM project_shares WHERE token = ?').get(String(token || '')); if (!sh) return null;
    const pr = projectOf(db, sh.project_id); const s = state(sh, pr);
    return s.valid ? { sh, pr, s } : { dead: s.text };
  };
  // Dateien des Projekts: Projektordner samt Unterordnern (ohne Rechnungen/Berichte) + alte Projekt-Anhänge
  function projectFiles(db, pid) {
    const top = db.prepare('SELECT id FROM file_folders WHERE project_id = ?').get(pid), out = [];
    if (top) {
      const walk = (fid, trail, depth) => {
        db.prepare('SELECT id, name, mime, size, created_at FROM files WHERE folder_id = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE').all(fid)
          .forEach(f => out.push({ kind: 'file', id: f.id, name: f.name, mime: f.mime || '', size: f.size, folder: trail.join(' › '), created_at: f.created_at }));
        if (depth < 6) db.prepare('SELECT id, name FROM file_folders WHERE parent_id = ? AND owner_id IS NULL ORDER BY name COLLATE NOCASE').all(fid)
          .filter(s => !(depth === 0 && HIDDEN_FOLDERS.includes(String(s.name).toLowerCase())))
          .forEach(s => walk(s.id, trail.concat(s.name), depth + 1));
      };
      walk(top.id, [], 0);
    }
    db.prepare("SELECT id, file_name, title, file_size, is_image, file_path, created_at FROM project_entries WHERE project_id = ? AND kind = 'file' ORDER BY created_at").all(pid).forEach(e => {
      const nm = e.file_name || e.title || 'Datei', ext = (nm.split('.').pop() || '').toLowerCase();
      out.push({ kind: 'entry', id: e.id, name: nm, mime: e.is_image ? (MIME[ext] || 'image/jpeg') : (MIME[ext] || ''), size: e.file_size || 0, folder: '', created_at: e.created_at });
    });
    return out;
  }
  const fileInfo = (db, pid, kind, id) => projectFiles(db, pid).find(f => f.kind === kind && f.id === id);
  const diskPath = (f) => f.kind === 'file' ? path.join(filesRoot, f.id) : (() => { const e = getDb().prepare('SELECT file_path FROM project_entries WHERE id = ?').get(f.id); return e && e.file_path ? path.join(legacyDir, path.basename(e.file_path)) : null; })();

  const css = `:root{color-scheme:light dark;--bg:#f5f5f7;--card:#fff;--tx:#1d1d1f;--mu:#6e6e73;--bd:#e3e3e8;--ac:#0071e3;--ok:#1f8a4c;--warn:#b25e00}@media(prefers-color-scheme:dark){:root{--bg:#111113;--card:#1c1c1e;--tx:#f5f5f7;--mu:#98989d;--bd:#2c2c2e;--ac:#2997ff;--ok:#4cc27d;--warn:#f0a040}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:20px 14px 40px}main{max-width:720px;margin:0 auto}
h1{font-size:24px;margin:0 0 4px;overflow-wrap:anywhere}h2{font-size:13px;font-weight:600;color:var(--mu);margin:26px 0 8px;letter-spacing:.02em}.sub{color:var(--mu);font-size:14px;margin:0 0 6px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:14px;overflow:hidden}.row{display:flex;align-items:flex-start;gap:12px;padding:12px 16px;border-bottom:1px solid var(--bd);text-decoration:none;color:inherit}.row:last-child{border-bottom:0}.row b{display:block;font-weight:600;overflow-wrap:anywhere}.row small{color:var(--mu);display:block;overflow-wrap:anywhere}.grow{flex:1;min-width:0}
.when{min-width:78px;font-variant-numeric:tabular-nums;color:var(--mu);font-size:14px}.when b{color:var(--tx);font-size:15px}
.btn{display:inline-block;background:var(--ac);color:#fff;text-decoration:none;padding:9px 16px;border-radius:10px;font-weight:600;font-size:15px;border:0;cursor:pointer;font-family:inherit}.btn.s{padding:6px 12px;font-size:14px}
.chip{display:inline-block;font-size:12.5px;font-weight:600;padding:2px 9px;border-radius:99px;border:1px solid var(--bd);color:var(--mu);vertical-align:middle}.chip.e{color:var(--ok);border-color:currentColor}
.note{white-space:pre-wrap;overflow-wrap:anywhere;margin:2px 0 0}.pad{padding:14px 16px}.empty{padding:14px 16px;color:var(--mu);font-size:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;padding:12px}.grid a{display:block;border-radius:10px;overflow:hidden;border:1px solid var(--bd);background:var(--bg);aspect-ratio:4/3}.grid img{width:100%;height:100%;object-fit:cover;display:block}
form{display:grid;gap:10px;padding:14px 16px}input[type=text],textarea{width:100%;font:inherit;color:inherit;background:var(--bg);border:1px solid var(--bd);border-radius:10px;padding:10px 12px}textarea{min-height:84px;resize:vertical}input[type=file]{font:inherit;max-width:100%}label{font-size:13.5px;color:var(--mu);display:grid;gap:4px}
.ok{background:color-mix(in srgb,var(--ok) 14%,transparent);color:var(--ok);border-radius:10px;padding:10px 14px;margin:14px 0;font-weight:600}.bad{background:color-mix(in srgb,#d33 14%,transparent);color:#d33;border-radius:10px;padding:10px 14px;margin:14px 0;font-weight:600}
.foot{color:var(--mu);font-size:12.5px;text-align:center;margin-top:28px}.big{padding:26px 18px;text-align:center}`;
  const page = (res, status, title, body) => res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'" })
    .send(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${H(title)}</title><style>${css}</style></head><body><main>${body}<p class="foot">Geteilt über TechWaWi</p></main></body></html>`);
  const gone = (res, why) => page(res, 404, 'Link nicht gültig', `<div class="card big"><h1>Dieser Link gilt nicht mehr</h1><p class="sub">${why ? H(why) + '. ' : ''}Frag bitte die Person, die ihn dir geschickt hat, nach einem neuen.</p></div>`);
  const tooMany = (res) => page(res, 429, 'Zu viele Anfragen', '<div class="card big"><h1>Bitte kurz warten</h1><p class="sub">Es gab zu viele Anfragen. Versuche es in einer Minute noch einmal.</p></div>');
  const cookie = (req, k) => { const m = new RegExp('(?:^|; )' + k + '=([^;]*)').exec(req.headers.cookie || ''); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } };

  function render(db, req, res, ctx, msg) {
    const { sh, pr, s } = ctx, sec = new Set((sh.sections || '').split(',')), tok = encodeURIComponent(sh.token), edit = sh.mode === 'edit';
    let h = `<h1>${H(pr.name)}</h1>`;
    const span = pr.start_date ? (deDate(pr.start_date) + (pr.end_date && pr.end_date !== pr.start_date ? ' – ' + deDate(pr.end_date) : '')) : '';
    h += `<p class="sub">${span ? H(span) + ' · ' : ''}<span class="chip${edit ? ' e' : ''}">${edit ? 'Mitarbeiten' : 'Nur ansehen'}</span></p>`;
    h += `<p class="sub">Link gültig ${H(s.text)}</p>`;
    if (msg) h += `<div class="${msg.bad ? 'bad' : 'ok'}">${H(msg.text)}</div>`;
    if (pr.lead || pr.description) h += `<h2>Infos</h2><div class="card pad">${pr.lead ? `<p class="sub" style="margin:0 0 6px">Ansprechperson: <b style="color:var(--tx)">${H(pr.lead)}</b></p>` : ''}${pr.description ? `<p class="note" style="margin:0">${H(pr.description)}</p>` : ''}</div>`;
    if (sec.has('events')) {
      const ev = db.prepare('SELECT * FROM events WHERE project_id = ? ORDER BY date, COALESCE(meet_time, start_time, \'\')').all(pr.id);
      h += `<h2>Termine</h2>${ev.length > 1 ? `<p style="margin:0 0 8px"><a class="btn s" href="/p/${tok}/ics">Alle ${ev.length} Termine als Kalenderdatei</a></p>` : ''}<div class="card">${ev.length ? ev.map(e => {
        const t = e.meet_time ? `Treffen ${H(e.meet_time)}${e.official_start ? ', Beginn ' + H(e.official_start) : ''}` : e.start_time ? `${H(e.start_time)}${e.end_time ? ' – ' + H(e.end_time) : ''}` : 'ganztägig';
        return `<div class="row"><div class="when"><b>${H(wday(e.date))} ${H(deShort(e.date))}</b><br>${t}</div><div class="grow"><b>${H(e.title)}</b>${e.people ? `<small>${H(e.people)}</small>` : ''}${e.notes ? `<p class="note">${H(e.notes)}</p>` : ''}</div><a class="btn s" href="/p/${tok}/ics/${encodeURIComponent(e.id)}" title="In den Kalender übernehmen">Kalender</a></div>`;
      }).join('') : '<div class="empty">Noch keine Termine eingetragen.</div>'}</div>`;
    }
    if (sec.has('run')) { // Ablauf ohne interne Punkte (seit 3.411.16)
      const R = require('./schedule').merged(db, pr.id, { external: true, onlyRun: true }), days = [...new Set(R.map(r => r.day))];
      if (R.length) h += `<h2>Ablauf</h2>${days.map(d => `<p class="sub" style="margin:12px 2px 6px">${H(wday(d))} ${H(deShort(d))}</p><div class="card">${R.filter(r => r.day === d).map(r => `<div class="row"><div class="when"><b>${H(r.t_from || '')}</b>${r.t_to ? `<br>bis ${H(r.t_to)}` : ''}</div><div class="grow"><b>${H(r.title)}</b>${r.place || r.who ? `<small>${H([r.place, r.who].filter(Boolean).join(' · '))}</small>` : ''}${r.note ? `<p class="note">${H(r.note)}</p>` : ''}</div></div>`).join('')}</div>`).join('')}`;
    }
    if (sec.has('items')) {
      const it = db.prepare('SELECT pi.qty, i.name iname, c.name cname, (SELECT COUNT(*) FROM items x WHERE x.case_id = c.id AND x.deleted_at IS NULL) cn FROM project_items pi LEFT JOIN items i ON pi.item_id = i.id LEFT JOIN cases c ON pi.case_id = c.id WHERE pi.project_id = ?').all(pr.id);
      const map = new Map(); it.forEach(r => { const key = r.cname ? 'c:' + r.cname : 'i:' + (r.iname || '?'); const o = map.get(key) || { name: r.cname || r.iname || '?', isCase: !!r.cname, n: 0, cn: r.cn }; o.n += Math.max(1, r.qty || 1); map.set(key, o); });
      const list = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
      h += `<h2>Geräte und Material</h2><div class="card">${list.length ? list.map(o => `<div class="row"><div class="grow"><b>${o.n > 1 ? o.n + '× ' : ''}${H(o.name)}</b>${o.isCase && o.cn ? `<small>Case mit ${o.cn} Teil${o.cn === 1 ? '' : 'en'}</small>` : ''}</div></div>`).join('') : '<div class="empty">Noch nichts eingetragen.</div>'}</div>`;
    }
    if (sec.has('notes')) {
      const en = db.prepare("SELECT e.*, TRIM(u.name || ' ' || COALESCE(u.last_name, '')) AS who FROM project_entries e LEFT JOIN users u ON u.id = e.assigned_user_id WHERE e.project_id = ? AND e.kind IN ('note','link','material') ORDER BY e.created_at, e.rowid").all(pr.id);
      const notes = en.filter(e => e.kind === 'note'), links = en.filter(e => e.kind === 'link'), mat = en.filter(e => e.kind === 'material');
      if (notes.length || edit) h += `<h2>Notizen</h2><div class="card">${notes.length ? notes.map(e => `<div class="row"><div class="grow">${e.title ? `<b>${H(e.title)}</b>` : ''}<p class="note">${H(e.body)}</p><small>${H(stamp(e.created_at.replace(' ', 'T') + 'Z'))}</small></div></div>`).join('') : '<div class="empty">Noch keine Notizen.</div>'}</div>`;
      if (links.length) h += `<h2>Links</h2><div class="card">${links.filter(e => /^https?:\/\//i.test(e.url || '')).map(e => `<a class="row" href="${H(e.url)}" target="_blank" rel="noopener noreferrer nofollow"><span class="grow"><b>${H(e.title || e.url)}</b><small>${H(e.url)}</small></span></a>`).join('')}</div>`;
      if (mat.length) h += `<h2>Sonstiges Material</h2><div class="card">${mat.map(e => `<div class="row"><div class="grow"><b>${e.qty > 1 ? e.qty + '× ' : ''}${H(e.title)}</b>${e.who ? `<small>${H(e.who)}</small>` : ''}${e.body ? `<p class="note">${H(e.body)}</p>` : ''}</div></div>`).join('')}</div>`;
    }
    if (sec.has('files')) {
      const fl = projectFiles(db, pr.id), imgs = fl.filter(f => IMG.test(f.mime)), rest = fl.filter(f => !IMG.test(f.mime));
      const url = (f) => `/p/${tok}/${f.kind === 'file' ? 'f' : 'e'}/${encodeURIComponent(f.id)}`;
      h += `<h2>Pläne und Dateien</h2>`;
      if (!fl.length) h += '<div class="card"><div class="empty">Noch keine Dateien.</div></div>';
      const groups = new Map(); rest.forEach(f => { const g = groups.get(f.folder) || []; g.push(f); groups.set(f.folder, g); });
      [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], 'de')).forEach(([folder, arr]) => {
        h += `${folder ? `<p class="sub" style="margin:12px 2px 6px">${H(folder)}</p>` : ''}<div class="card">${arr.map(f => `<div class="row"><div class="grow"><b>${H(f.name)}</b><small>${fsz(f.size)}</small></div><a class="btn s" href="${url(f)}">${f.mime === 'application/pdf' ? 'Öffnen' : 'Laden'}</a></div>`).join('')}</div>`;
      });
      if (imgs.length) h += `<p class="sub" style="margin:12px 2px 6px">Fotos</p><div class="card"><div class="grid">${imgs.map(f => `<a href="${url(f)}" title="${H(f.name)}"><img loading="lazy" alt="${H(f.name)}" src="${url(f)}/t"></a>`).join('')}</div></div>`;
    }
    if (edit) {
      const who = cookie(req, 'pshare_name');
      h += `<h2>Beitragen</h2><div class="card"><form method="post" action="/p/${tok}/note"><label>Dein Name<input type="text" name="who" maxlength="40" required value="${H(who)}"></label><label>Notiz<textarea name="text" maxlength="2000" required placeholder="z. B. Stromverteiler steht links neben der Bühne"></textarea></label><button class="btn" type="submit">Notiz speichern</button></form></div>`;
      h += `<div class="card" style="margin-top:12px"><form method="post" action="/p/${tok}/upload" enctype="multipart/form-data"><label>Dein Name<input type="text" name="who" maxlength="40" required value="${H(who)}"></label><label>Foto oder Datei (bis 25 MB)<input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.dwg,.dxf,.zip"></label><button class="btn" type="submit">Hochladen</button></form></div>`;
    }
    page(res, 200, pr.name, h);
  }
  const seen = (db, sh) => db.prepare("UPDATE project_shares SET views = views + 1, last_seen_at = ? WHERE token = ?").run(new Date().toISOString(), sh.token);

  app.get('/p/:token', (req, res) => {
    try {
      if (limited(req, 120)) return tooMany(res);
      const db = getDb(), ctx = shareOf(db, req.params.token); if (!ctx) return gone(res); if (ctx.dead) return gone(res, ctx.dead);
      seen(db, ctx.sh);
      render(db, req, res, ctx, req.query.ok ? { text: req.query.ok === 'n' ? 'Notiz gespeichert.' : 'Datei hochgeladen.' } : req.query.err ? { bad: true, text: String(req.query.err).slice(0, 120) } : null);
    } catch (e) { logger.error('[Teilen] Seite', e); gone(res); }
  });
  // Termine als Kalenderdatei (.ics): einzeln oder alle – nur bei gültigem Link und freigegebenen Terminen
  const icsFor = (pr, e) => app.icsEvent('share-' + e.id, { start: e.date, startTime: e.start_time, endTime: e.end_time, meetTime: e.meet_time, officialStart: e.official_start, title: e.title,
    description: ['Projekt: ' + pr.name, e.people && 'Personen: ' + e.people, e.notes].filter(Boolean).join('\n') });
  const icsRoute = (one) => (req, res) => {
    try {
      if (limited(req, 60)) return tooMany(res);
      const db = getDb(), ctx = shareOf(db, req.params.token); if (!ctx) return gone(res); if (ctx.dead) return gone(res, ctx.dead);
      if (!(ctx.sh.sections || '').split(',').includes('events')) return gone(res);
      const ev = one ? db.prepare('SELECT * FROM events WHERE id = ? AND project_id = ?').all(req.params.eid, ctx.pr.id)
        : db.prepare('SELECT * FROM events WHERE project_id = ? ORDER BY date, COALESCE(meet_time, start_time, \'\')').all(ctx.pr.id);
      if (!ev.length) return gone(res);
      res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      app.sendIcs(res, one ? ev[0].title : ctx.pr.name + ' Termine', ev.map(e => icsFor(ctx.pr, e)), one ? ev[0].title : ctx.pr.name);
    } catch (e) { logger.error('[Teilen] iCal', e); gone(res); }
  };
  app.get('/p/:token/ics', icsRoute(false));
  app.get('/p/:token/ics/:eid', icsRoute(true));
  // Eigene Auslieferung (Typ & Dateiname setzen) – Bilder und PDFs im Browser, alles andere als Download
  const serve = (kind, thumb) => (req, res) => {
    try {
      if (limited(req, 300)) return res.status(429).type('text/plain').send('Zu viele Anfragen. Bitte kurz warten.');
      const db = getDb(), ctx = shareOf(db, req.params.token); if (!ctx || ctx.dead || !(ctx.sh.sections || '').split(',').includes('files')) return gone(res, ctx && ctx.dead);
      const f = fileInfo(db, ctx.pr.id, kind, req.params.id); if (!f) return gone(res);
      const file = diskPath(f); if (!file || !fs.existsSync(file)) return gone(res);
      const hdr = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300', 'Referrer-Policy': 'no-referrer' };
      if (thumb) {
        if (!sharp || !IMG.test(f.mime)) return gone(res);
        const out = path.join(thumbs, `ps-${f.id}-360.jpg`);
        const go = () => { res.set({ ...hdr, 'Content-Type': 'image/jpeg' }); res.sendFile(out, { dotfiles: 'allow' }); };
        if (fs.existsSync(out)) return go();
        fs.mkdirSync(thumbs, { recursive: true });
        return sharp(file, { failOn: 'none', limitInputPixels: 268402689 }).rotate().resize({ width: 360, height: 360, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 76 }).toFile(out).then(go, () => gone(res));
      }
      const inline = IMG.test(f.mime) || f.mime === 'application/pdf';
      res.set({ ...hdr, 'Content-Type': inline ? f.mime : 'application/octet-stream', 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Content-Length': String(fs.statSync(file).size) });
      if (!inline) res.set('Content-Security-Policy', "default-src 'none'; sandbox");
      res.sendFile(file, { dotfiles: 'allow' });
    } catch (e) { logger.error('[Teilen] Datei', e); gone(res); }
  };
  app.get('/p/:token/f/:id', serve('file', false));
  app.get('/p/:token/f/:id/t', serve('file', true));
  app.get('/p/:token/e/:id', serve('entry', false));
  app.get('/p/:token/e/:id/t', serve('entry', true));

  // ── Mitarbeiten: Notiz und Datei ergänzen ──
  const form = require('express').urlencoded({ extended: false, limit: '20kb' });
  const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 4, parts: 8 } });
  const back = (res, token, k, v) => res.redirect(303, `/p/${encodeURIComponent(token)}?${k}=${encodeURIComponent(v)}`);
  const guestName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
  const setName = (res, who) => res.append('Set-Cookie', `pshare_name=${encodeURIComponent(who)}; Path=/p; Max-Age=31536000; SameSite=Lax; HttpOnly`);
  const editable = (req, res) => {
    if (limited(req, 20)) { tooMany(res); return null; }
    const db = getDb(), ctx = shareOf(db, req.params.token); if (!ctx || ctx.dead) { gone(res, ctx && ctx.dead); return null; }
    if (ctx.sh.mode !== 'edit') { res.status(403); page(res, 403, 'Nur ansehen', '<div class="card big"><h1>Dieser Link ist nur zum Ansehen</h1></div>'); return null; }
    return { db, ctx };
  };
  app.post('/p/:token/note', form, (req, res) => {
    try {
      const e = editable(req, res); if (!e) return;
      const who = guestName(req.body.who), text = String(req.body.text || '').replace(/\u0000/g, '').trim().slice(0, 2000);
      if (!who || !text) return back(res, req.params.token, 'err', 'Bitte Name und Notiz ausfüllen.');
      e.db.prepare('INSERT INTO project_entries (id, project_id, kind, title, body, url, qty) VALUES (?,?,?,?,?,?,1)').run(crypto.randomUUID(), e.ctx.pr.id, 'note', `${who} (extern)`, text, '');
      logger.info(`[Teilen] Notiz von „${who}“ im Projekt „${e.ctx.pr.name}“`);
      setName(res, who); back(res, req.params.token, 'ok', 'n');
    } catch (er) { logger.error('[Teilen] Notiz', er); back(res, req.params.token, 'err', 'Das hat nicht geklappt.'); }
  });
  app.post('/p/:token/upload', (req, res, next) => up.single('file')(req, res, err => err ? back(res, req.params.token, 'err', err.code === 'LIMIT_FILE_SIZE' ? 'Die Datei ist größer als 25 MB.' : 'Upload fehlgeschlagen.') : next()), (req, res) => {
    try {
      const e = editable(req, res); if (!e) return;
      const who = guestName(req.body && req.body.who), f = req.file;
      if (!who || !f) return back(res, req.params.token, 'err', 'Bitte Name eintragen und eine Datei wählen.');
      const orig = Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 150), ext = path.extname(orig).toLowerCase();
      if (!EXT_OK.has(ext)) return back(res, req.params.token, 'err', 'Dieser Dateityp ist nicht erlaubt.');
      const b = f.buffer, head = b.slice(0, 12);
      const okMagic = ext === '.pdf' ? head.slice(0, 4).toString() === '%PDF'
        : ['.jpg', '.jpeg'].includes(ext) ? head[0] === 0xff && head[1] === 0xd8
        : ext === '.png' ? head.slice(1, 4).toString() === 'PNG'
        : ext === '.gif' ? head.slice(0, 3).toString() === 'GIF'
        : ext === '.webp' ? head.slice(0, 4).toString() === 'RIFF' && head.slice(8, 12).toString() === 'WEBP' : true;
      if (!okMagic) return back(res, req.params.token, 'err', 'Die Datei ist kein gültiges ' + ext.slice(1).toUpperCase() + '.');
      const sv = app.saveProjectFile(e.ctx.pr.id, { folder: 'Von Externen', name: orig, buf: b, userId: null });
      try { e.db.prepare('UPDATE files SET note = ?, mime = ? WHERE id = ?').run(`Hochgeladen von ${who} (extern)`, MIME[ext.slice(1)] || 'application/octet-stream', sv.id); } catch (er) {}
      logger.info(`[Teilen] Datei „${orig}“ von „${who}“ im Projekt „${e.ctx.pr.name}“`);
      setName(res, who); back(res, req.params.token, 'ok', 'f');
    } catch (er) { logger.error('[Teilen] Upload', er); back(res, req.params.token, 'err', 'Das hat nicht geklappt.'); }
  });
}

module.exports = { register };
