// Dateiablage (seit 3.100): Ordner und Dateien wie in einer kleinen Cloud – Presets, Shows, Cheatsheets …
// Dateien liegen unter data/files (Name = ID), Metadaten in SQLite. Downloads laufen über die Anmeldung.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const multer = require('multer');
const { v4: uuid } = require('uuid');

const MAX_FILE = 500 * 1024 * 1024;
const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|text\/plain|audio\/[\w.+-]+|video\/(mp4|webm|quicktime))$/;
const DEFAULT_FOLDERS = ['Presets', 'Shows', 'Cheatsheets', 'Sonstiges'];
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', txt: 'text/plain', md: 'text/plain', csv: 'text/plain', json: 'text/plain', log: 'text/plain', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };

class FileError extends Error { constructor(m, status) { super(m); this.status = status || 400; } }

function register(app, { getDb, logger, dataDir }) {
  const db0 = getDb();
  const root = path.join(dataDir, 'files'), tmp = path.join(root, '.tmp');
  const thumbs = path.join(root, '.thumbs');
  fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(thumbs, { recursive: true });
  try { fs.readdirSync(tmp).forEach(n => { try { fs.unlinkSync(path.join(tmp, n)); } catch (e) {} }); } catch (e) {} // abgebrochene Uploads aufräumen
  let sharp = null; try { sharp = require('sharp'); } catch (e) {}
  const THUMB_MIME = /^image\/(png|jpeg|gif|webp|avif)$/;
  db0.exec(`
    CREATE TABLE IF NOT EXISTS file_folders (id TEXT PRIMARY KEY, parent_id TEXT, name TEXT NOT NULL, created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, folder_id TEXT, name TEXT NOT NULL, mime TEXT, size INTEGER NOT NULL DEFAULT 0, note TEXT, created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_files_folder ON files(folder_id);
    CREATE TABLE IF NOT EXISTS system_flags (key TEXT PRIMARY KEY, value TEXT);
  `);
  try { db0.exec('ALTER TABLE files ADD COLUMN deleted_at DATETIME'); } catch (e) {}
  try { db0.exec('ALTER TABLE files ADD COLUMN deleted_by TEXT'); } catch (e) {}
  try { db0.exec('ALTER TABLE files ADD COLUMN modified_at DATETIME'); } catch (e) {}
  try { db0.exec('ALTER TABLE files ADD COLUMN modified_by TEXT'); } catch (e) {}
  try { db0.exec('ALTER TABLE files ADD COLUMN owner_id TEXT'); } catch (e) {}
  try { db0.exec('ALTER TABLE file_folders ADD COLUMN owner_id TEXT'); } catch (e) {}
  try { db0.exec('ALTER TABLE file_folders ADD COLUMN color TEXT'); } catch (e) {}
  try { db0.exec('ALTER TABLE users ADD COLUMN files_quota INTEGER'); } catch (e) {}
  db0.exec("CREATE TABLE IF NOT EXISTS file_shares (token TEXT PRIMARY KEY, kind TEXT NOT NULL, target_id TEXT NOT NULL, created_by TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, expires_at DATETIME, downloads INTEGER NOT NULL DEFAULT 0)");
  db0.exec('CREATE INDEX IF NOT EXISTS idx_file_shares_target ON file_shares(target_id)');
  // Einmalig: Standardordner und Zugriff für die Rolle „Standard“ (neue Seite, bestehende Nutzer sollen sie sehen)
  try {
    if (!db0.prepare("SELECT 1 FROM system_flags WHERE key = 'files_seeded_1'").get()) {
      if (!db0.prepare('SELECT 1 FROM file_folders').get()) DEFAULT_FOLDERS.forEach(n => db0.prepare('INSERT INTO file_folders (id, parent_id, name) VALUES (?, NULL, ?)').run(uuid(), n));
      const std = db0.prepare("SELECT id FROM roles WHERE name = 'Standard' COLLATE NOCASE").get();
      if (std) db0.prepare('INSERT OR IGNORE INTO role_perms (role_id, tab, level) VALUES (?, ?, 2)').run(std.id, 'files');
      db0.prepare("INSERT INTO system_flags (key, value) VALUES ('files_seeded_1', '1')").run();
    }
  } catch (e) { logger.warn('[Dateien] Einrichtung übersprungen: ' + e.message); }

  // Stream-Deck-Plugins (seit 3.282): öffentlicher Ordner „Stream Deck“ in der gemeinsamen Dateiablage, wird bei geänderten Plugin-Dateien aktualisiert
  try {
    const dl = path.join(__dirname, 'public', 'downloads'), names = ['TechWaWi-Site-Planner-XL.streamDeckPlugin', 'TechWaWi-Site-Planner-15.streamDeckPlugin', 'TechWaWi-Site-Planner-Mini.streamDeckPlugin'].filter(n => fs.existsSync(path.join(dl, n)));
    const sig = names.map(n => n + fs.statSync(path.join(dl, n)).size + ':' + crypto.createHash('md5').update(fs.readFileSync(path.join(dl, n))).digest('hex')).join('|'), flag = 'streamdeck_files';
    const cur = db0.prepare('SELECT value FROM system_flags WHERE key = ?').get(flag);
    if (names.length && (!cur || cur.value !== sig)) {
      let fo = db0.prepare("SELECT id FROM file_folders WHERE parent_id IS NULL AND owner_id IS NULL AND name = 'Stream Deck' COLLATE NOCASE").get();
      if (!fo) { fo = { id: uuid() }; db0.prepare("INSERT INTO file_folders (id, parent_id, name) VALUES (?, NULL, 'Stream Deck')").run(fo.id); }
      names.forEach(n => {
        const src = path.join(dl, n), size = fs.statSync(src).size, ex = db0.prepare('SELECT id FROM files WHERE folder_id = ? AND name = ? AND deleted_at IS NULL').get(fo.id, n);
        if (ex) { fs.copyFileSync(src, path.join(root, ex.id)); db0.prepare("UPDATE files SET size = ?, modified_at = datetime('now') WHERE id = ?").run(size, ex.id); }
        else { const id = uuid(); fs.copyFileSync(src, path.join(root, id)); db0.prepare('INSERT INTO files (id, folder_id, name, mime, size, note) VALUES (?, ?, ?, ?, ?, ?)').run(id, fo.id, n, 'application/octet-stream', size, n.includes('-XL') ? 'Für das Stream Deck XL (32 Tasten), Doppelklick installiert' : n.includes('-Mini') ? 'Für das Stream Deck Mini (6 Tasten), Doppelklick installiert' : 'Für das normale Stream Deck (15 Tasten), Doppelklick installiert'); }
      });
      if (!db0.prepare('SELECT 1 FROM file_shares WHERE target_id = ?').get(fo.id)) db0.prepare("INSERT INTO file_shares (token, kind, target_id, expires_at) VALUES (?, 'folder', ?, NULL)").run(crypto.randomBytes(18).toString('base64url'), fo.id);
      db0.prepare('INSERT OR REPLACE INTO system_flags (key, value) VALUES (?, ?)').run(flag, sig);
    }
  } catch (e) { logger.warn('[Dateien] Stream-Deck-Ordner übersprungen: ' + e.message); }

  // Marke (seit 3.410.42): Logo-Guideline als PDF im gemeinsamen Ordner „Marke“, wird bei geänderter Datei aktualisiert (nicht öffentlich geteilt)
  try {
    const src = path.join(__dirname, 'public', 'downloads', 'TechWaWi-Logo-Guideline.pdf'), n = 'TechWaWi-Logo-Guideline.pdf', flag = 'brand_files';
    if (fs.existsSync(src)) {
      const size = fs.statSync(src).size, sig = n + size + ':' + crypto.createHash('md5').update(fs.readFileSync(src)).digest('hex'), cur = db0.prepare('SELECT value FROM system_flags WHERE key = ?').get(flag);
      if (!cur || cur.value !== sig) {
        let fo = db0.prepare("SELECT id FROM file_folders WHERE parent_id IS NULL AND owner_id IS NULL AND name = 'Marke' COLLATE NOCASE").get();
        if (!fo) { fo = { id: uuid() }; db0.prepare("INSERT INTO file_folders (id, parent_id, name) VALUES (?, NULL, 'Marke')").run(fo.id); }
        const ex = db0.prepare('SELECT id FROM files WHERE folder_id = ? AND name = ? AND deleted_at IS NULL').get(fo.id, n);
        if (ex) { fs.copyFileSync(src, path.join(root, ex.id)); db0.prepare("UPDATE files SET size = ?, modified_at = datetime('now') WHERE id = ?").run(size, ex.id); }
        else { const id = uuid(); fs.copyFileSync(src, path.join(root, id)); db0.prepare('INSERT INTO files (id, folder_id, name, mime, size, note) VALUES (?, ?, ?, ?, ?, ?)').run(id, fo.id, n, 'application/pdf', size, 'Logo-Guideline: Logo, Farben, Schrift, Muster, Einsatz'); }
        db0.prepare('INSERT OR REPLACE INTO system_flags (key, value) VALUES (?, ?)').run(flag, sig);
      }
    }
  } catch (e) { logger.warn('[Dateien] Marken-Ordner übersprungen: ' + e.message); }

  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      if (e instanceof FileError || e.status) return res.status(e.status || 400).json({ error: e.message });
      logger.error(`[Dateien] ${req.method} ${req.originalUrl}`, e);
      res.status(500).json({ error: 'Interner Fehler: ' + e.message });
    }
  };
  const clean = (s, max = 120) => String(s || '').replace(/[\\/\u0000-\u001f]/g, '').trim().slice(0, max);
  const fixName = (n) => { try { const u = Buffer.from(n, 'latin1').toString('utf8'); return /�/.test(u) ? n : u; } catch (e) { return n; } }; // multer liefert UTF-8-Namen als Latin-1
  const folderOf = (db, id) => id ? db.prepare('SELECT * FROM file_folders WHERE id = ?').get(id) : null;
  const crumbs = (db, id) => { const out = []; let f = folderOf(db, id), n = 0; while (f && n++ < 20) { out.unshift({ id: f.id, name: f.name }); f = folderOf(db, f.parent_id); } return out; };
  // Bereiche: „Gemeinsam“ (owner_id leer, für alle mit Zugriff auf Dateien) und „Privat“ (owner_id = Besitzer, nur für ihn sichtbar)
  const meId = (req) => (req.user || {}).userId || null;
  const mine = (row, req) => !row.owner_id || row.owner_id === meId(req);
  const getFile = (db, req, id, trashed) => { const f = db.prepare('SELECT * FROM files WHERE id = ? AND deleted_at IS ' + (trashed ? 'NOT NULL' : 'NULL')).get(id); if (!f || !mine(f, req)) throw new FileError(trashed ? 'Datei im Papierkorb nicht gefunden.' : 'Datei nicht gefunden.', 404); return f; };
  const getFolder = (db, req, id, msg) => { const f = folderOf(db, id); if (!f || !mine(f, req)) throw new FileError(msg || 'Ordner nicht gefunden.', 404); return f; };
  // Ziel auflösen: Ordner-ID, '@me' = privat (Hauptebene), leer = gemeinsam (Hauptebene)
  const target = (db, req, raw) => { if (raw === '@me') { if (!meId(req)) throw new FileError('Nicht angemeldet.', 401); return { id: null, owner: meId(req) }; } if (!raw) return { id: null, owner: null }; const f = getFolder(db, req, String(raw), 'Zielordner nicht gefunden.'); return { id: f.id, owner: f.owner_id || null }; };
  // Privater Speicher: Standard 2 GB je Nutzer, Admins können das je Nutzer ändern (Papierkorb zählt mit, bis er geleert ist)
  const DEFAULT_QUOTA = 2 * 1024 * 1024 * 1024;
  const quotaOf = (db, uid) => { const r = db.prepare('SELECT files_quota FROM users WHERE id = ?').get(uid); return r && r.files_quota != null ? r.files_quota : DEFAULT_QUOTA; };
  const usedOf = (db, uid) => db.prepare('SELECT COALESCE(SUM(size), 0) b FROM files WHERE owner_id = ?').get(uid).b;
  const fmtB = (b) => b >= 1073741824 ? (b / 1073741824).toFixed(1).replace('.', ',') + ' GB' : (b >= 1048576 ? Math.round(b / 1048576) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const checkQuota = (db, uid, add) => { if (!uid || !add) return; const lim = quotaOf(db, uid), used = usedOf(db, uid); if (used + add > lim) throw new FileError(`Dein privater Speicher ist voll (${fmtB(used)} von ${fmtB(lim)} belegt). Lösche Dateien, leere den Papierkorb oder bitte einen Admin um mehr Platz.`, 413); };
  const treeSize = (db, folderId) => { let n = 0; const st = [folderId]; let g = 0; while (st.length && g++ < 5000) { const id = st.pop(); n += db.prepare('SELECT COALESCE(SUM(size), 0) b FROM files WHERE folder_id = ? AND deleted_at IS NULL').get(id).b; db.prepare('SELECT id FROM file_folders WHERE parent_id = ?').all(id).forEach(r => st.push(r.id)); } return n; };
  const spaceOwner = (req, space) => space === 'me' ? meId(req) : null;
  const setOwnerTree = (db, folderId, owner) => { const st = [folderId]; let n = 0; while (st.length && n++ < 5000) { const id = st.pop(); db.prepare('UPDATE file_folders SET owner_id = ? WHERE id = ?').run(owner, id); db.prepare('UPDATE files SET owner_id = ? WHERE folder_id = ?').run(owner, id); db.prepare('SELECT id FROM file_folders WHERE parent_id = ?').all(id).forEach(r => st.push(r.id)); } };
  const uniqueName = (db, folder, name, selfId, owner) => {
    const ex = new Set(db.prepare('SELECT name FROM files WHERE deleted_at IS NULL AND COALESCE(folder_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? AND id != ?').all(folder || '', owner || '', selfId || '').map(r => r.name.toLowerCase()));
    if (!ex.has(name.toLowerCase())) return name;
    const dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    for (let i = 2; i < 500; i++) { const c = `${base} (${i})${ext}`; if (!ex.has(c.toLowerCase())) return c; }
    return `${base} (${Date.now()})${ext}`;
  };
  const mimeFor = (name, given) => { const ext = (name.split('.').pop() || '').toLowerCase(); return MIME[ext] || (given && given !== 'application/octet-stream' && !/html|svg|xml|javascript/i.test(given) ? given : 'application/octet-stream'); };
  const users = (db) => Object.fromEntries(db.prepare('SELECT id, name FROM users').all().map(u => [u.id, u.name]));
  const sharedSet = (db) => new Set(db.prepare("SELECT target_id FROM file_shares WHERE expires_at IS NULL OR expires_at > datetime('now')").all().map(r => r.target_id));
  const allFolders = (db, req) => {
    const rows = db.prepare('SELECT id, parent_id, name, owner_id FROM file_folders WHERE owner_id IS NULL OR owner_id = ?').all(meId(req) || ''), by = Object.fromEntries(rows.map(r => [r.id, r]));
    const label = (r) => { const p = []; let x = r, n = 0; while (x && n++ < 20) { p.unshift(x.name); x = by[x.parent_id]; } return p.join(' › '); };
    return rows.map(r => ({ id: r.id, parent_id: r.parent_id, name: r.name, space: r.owner_id ? 'me' : 'team', path: label(r) })).sort((a, b) => a.path.localeCompare(b.path, 'de'));
  };

  // ── Projektordner (seit 3.119): Dateien eines Projekts liegen in der Dateiablage unter „Projekte › <Projektname>“ ──
  try { db0.exec('ALTER TABLE file_folders ADD COLUMN project_id TEXT'); } catch (e) {}
  const projDir = path.join(__dirname, 'public', 'uploads', 'projects');
  function projectFolder(db, pid, req) {
    const pr = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(pid);
    if (!pr) throw new FileError('Projekt nicht gefunden', 404);
    let top = db.prepare("SELECT id FROM file_folders WHERE parent_id IS NULL AND owner_id IS NULL AND name = 'Projekte' COLLATE NOCASE").get();
    if (!top) { const id = uuid(); db.prepare("INSERT INTO file_folders (id, parent_id, name, created_by) VALUES (?, NULL, 'Projekte', ?)").run(id, (req.user || {}).userId || null); top = { id }; }
    const want = clean(pr.name, 60) || 'Projekt';
    let f = db.prepare('SELECT * FROM file_folders WHERE project_id = ?').get(pid);
    const taken = (n, self) => db.prepare('SELECT 1 FROM file_folders WHERE parent_id = ? AND lower(name) = lower(?) AND id != ?').get(top.id, n, self || '');
    const free = (self) => { let n = want, i = 2; while (taken(n, self)) n = `${want} (${i++})`; return n; };
    if (!f) { const id = uuid(); db.prepare('INSERT INTO file_folders (id, parent_id, name, created_by, project_id) VALUES (?, ?, ?, ?, ?)').run(id, top.id, free(), (req.user || {}).userId || null, pid); f = { id, name: want }; }
    else if (f.name !== want && !f.name.startsWith(want + ' (')) db.prepare('UPDATE file_folders SET name = ?, parent_id = ? WHERE id = ?').run(free(f.id), top.id, f.id);
    return f.id;
  }
  app.get('/api/projects/:id/folder', wrap((req, res) => {
    const db = getDb(), id = projectFolder(db, req.params.id, req);
    const legacy = db.prepare("SELECT COUNT(*) n FROM project_entries WHERE project_id = ? AND kind = 'file'").get(req.params.id).n;
    res.json({ id, legacy });
  }));
  // Alte Projektdateien (aus der früheren Projektablage) in den Projektordner übernehmen
  app.post('/api/projects/:id/folder/migrate', wrap((req, res) => {
    const db = getDb(), fid = projectFolder(db, req.params.id, req); let n = 0;
    db.prepare("SELECT * FROM project_entries WHERE project_id = ? AND kind = 'file'").all(req.params.id).forEach(e => {
      const src = path.join(projDir, path.basename(e.file_path || '')); if (!e.file_path || !fs.existsSync(src)) { db.prepare('DELETE FROM project_entries WHERE id = ?').run(e.id); return; }
      const id = uuid(), name = uniqueName(db, fid, clean(e.file_name || e.title || 'Datei', 160) || 'Datei', null, null);
      fs.copyFileSync(src, path.join(root, id));
      db.prepare('INSERT INTO files (id, folder_id, name, mime, size, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(id, fid, name, mimeFor(name, ''), fs.statSync(path.join(root, id)).size, (req.user || {}).userId || null);
      db.prepare('DELETE FROM project_entries WHERE id = ?').run(e.id); try { fs.unlinkSync(src); } catch (er) {} n++;
    });
    res.json({ success: true, count: n });
  }));
  // Erzeugte Dateien (PDF-Berichte, Pläne, Belege) im Projektordner ablegen: Unterordner nach Bereich, bei jedem Export neue Version (_v2, _v3 …).
  // o: { folder: 'Beschallung', base: 'Plan Bericht', ext, buf, userId, key } – key = gleicher Stand wird nicht doppelt abgelegt.
  app.saveProjectFile = (pid, o) => {
    const db = getDb(), top = projectFolder(db, pid, { user: { userId: o.userId || null } }); let parent = top;
    for (const part of String(o.folder || '').split('/').map(x => clean(x, 60)).filter(Boolean)) {
      let f = db.prepare('SELECT id FROM file_folders WHERE parent_id = ? AND owner_id IS NULL AND lower(name) = lower(?)').get(parent, part);
      if (!f) { const id = uuid(); db.prepare('INSERT INTO file_folders (id, parent_id, name, created_by) VALUES (?, ?, ?, ?)').run(id, parent, part, o.userId || null); f = { id }; }
      parent = f.id;
    }
    const ext = o.ext || '.pdf', base = clean(o.base || '', 100) || 'Dokument', where = o.folder ? 'Projekt › ' + o.folder : 'Projekt';
    if (o.name) { // fester Name (einheitliche Export-Benennung, Version steckt schon drin)
      const nm = clean(o.name, 160), ex = db.prepare('SELECT id FROM files WHERE folder_id = ? AND deleted_at IS NULL AND name = ?').get(parent, nm);
      const id = uuid(); fs.writeFileSync(path.join(root, id), o.buf);
      db.prepare('INSERT INTO files (id, folder_id, name, mime, size, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, parent, ex ? nm.replace(/(\.[^.]+)$/, ' (2)$1') : nm, mimeFor(nm, ''), o.buf.length, null, o.userId || null);
      try { db.prepare("INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, 'files')").run(pid); } catch (e) {}
      return { id, name: nm, folder: o.folder, where };
    }
    if (o.key) { const ex = db.prepare('SELECT id, name FROM files WHERE folder_id = ? AND deleted_at IS NULL AND note = ?').get(parent, o.key); if (ex) return { id: ex.id, name: ex.name, folder: o.folder, where, skipped: true }; }
    const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('^' + esc(base) + '_v(\\d+)' + esc(ext) + '$', 'i');
    let n = 0; db.prepare('SELECT name FROM files WHERE folder_id = ?').all(parent).forEach(r => { const m = re.exec(r.name); if (m) n = Math.max(n, +m[1]); }); n++;
    const name = `${base}_v${n}${ext}`, id = uuid();
    fs.writeFileSync(path.join(root, id), o.buf);
    db.prepare('INSERT INTO files (id, folder_id, name, mime, size, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, parent, name, mimeFor(name, ''), o.buf.length, o.key || null, o.userId || null);
    try { db.prepare("INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, 'files')").run(pid); } catch (e) {}
    return { id, name, version: n, folder: o.folder, where };
  };
  // Client-seitig erzeugte PDFs (z. B. Plot/Druck) ablegen: POST /api/plans/:pid/archive-pdf?folder=&base= mit dem PDF als Body
  app.post('/api/plans/:pid/archive-pdf', require('express').raw({ type: '*/*', limit: '80mb' }), wrap((req, res) => {
    const db = getDb(), p = db.prepare('SELECT name, project_id FROM project_plans WHERE id = ?').get(req.params.pid); if (!p) throw new FileError('Plan nicht gefunden', 404);
    if (!Buffer.isBuffer(req.body) || req.body.slice(0, 4).toString() !== '%PDF') throw new FileError('Kein gültiges PDF.');
    res.json(app.saveProjectFile(p.project_id, { folder: clean(req.query.folder || 'Pläne', 60), base: clean(req.query.base || p.name, 100), name: req.query.name ? String(req.query.name) : undefined, buf: req.body, userId: (req.user || {}).userId }));
  }));
  // Für den PDF-Export: Bilder aus dem Projektordner (Pfad auf der Platte)
  app.projectFolderImages = (db, pid) => {
    const f = db.prepare('SELECT id FROM file_folders WHERE project_id = ?').get(pid); if (!f) return [];
    return db.prepare("SELECT id, name, size FROM files WHERE folder_id = ? AND deleted_at IS NULL AND mime LIKE 'image/%' ORDER BY name").all(f.id).map(x => ({ kind: 'file', title: x.name.replace(/\.[^.]+$/, ''), file_name: x.name, file_size: x.size, is_image: 1, _abs: path.join(root, x.id) }));
  };


  app.get('/api/files', wrap((req, res) => {
    const db = getDb(), q = String(req.query.q || '').trim().toLowerCase(), fid = req.query.folder ? String(req.query.folder) : '';
    const cur = fid ? getFolder(db, req, fid) : null, space = cur ? (cur.owner_id ? 'me' : 'team') : req.query.space === 'me' ? 'me' : 'team', own = space === 'me' ? meId(req) || '' : '';
    const shared = sharedSet(db), u = users(db), folders = allFolders(db, req), fpath = Object.fromEntries(folders.map(f => [f.id, f.path]));
    const fmt = (r) => ({ id: r.id, name: r.name, mime: r.mime, size: r.size, note: r.note, folder_id: r.folder_id, folder_path: r.folder_id ? fpath[r.folder_id] || '' : '', created_at: r.created_at, created_name: u[r.created_by] || '', modified_at: r.modified_at || r.created_at, modified_name: u[r.modified_by || r.created_by] || '', shared: shared.has(r.id) });
    let files, subs = [];
    if (q) files = db.prepare('SELECT * FROM files WHERE deleted_at IS NULL AND COALESCE(owner_id, \'\') = ? AND (lower(name) LIKE ? OR lower(COALESCE(note, \'\')) LIKE ?) ORDER BY name COLLATE NOCASE LIMIT 300').all(own, `%${q}%`, `%${q}%`).map(fmt);
    else {
      files = db.prepare('SELECT * FROM files WHERE deleted_at IS NULL AND COALESCE(folder_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? ORDER BY name COLLATE NOCASE').all(fid, own).map(fmt);
      subs = db.prepare('SELECT * FROM file_folders WHERE COALESCE(parent_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? ORDER BY name COLLATE NOCASE').all(fid, own).map(f => ({ id: f.id, name: f.name, color: f.color || '', created_at: f.created_at, created_name: u[f.created_by] || '', shared: shared.has(f.id),
        files: db.prepare('SELECT COUNT(*) c FROM files WHERE deleted_at IS NULL AND folder_id = ?').get(f.id).c, folders: db.prepare('SELECT COUNT(*) c FROM file_folders WHERE parent_id = ?').get(f.id).c }));
    }
    const use = db.prepare('SELECT COUNT(*) n, COALESCE(SUM(size), 0) b FROM files WHERE deleted_at IS NULL AND (owner_id IS NULL OR owner_id = ?)').get(meId(req) || '');
    let free = null; try { const s = fs.statfsSync(root); free = s.bavail * s.bsize; } catch (e) {}
    const me = meId(req); res.json({ space, mine: me ? { bytes: usedOf(db, me), limit: quotaOf(db, me) } : null, folder: fid || null, path: crumbs(db, fid), folders: subs, files, all_folders: folders, usage: { files: use.n, bytes: use.b, free }, search: q || null });
  }));

  const hexColor = (c) => /^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? String(c).toLowerCase() : null;
  app.post('/api/files/folders', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, name = clean(b.name, 60); if (!name) throw new FileError('Bitte einen Namen angeben.');
    const pf = b.parent_id ? getFolder(db, req, String(b.parent_id), 'Übergeordneter Ordner nicht gefunden.') : null, parent = pf ? pf.id : null, owner = pf ? pf.owner_id || null : spaceOwner(req, b.space);
    if (db.prepare('SELECT 1 FROM file_folders WHERE COALESCE(parent_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? AND lower(name) = lower(?)').get(parent || '', owner || '', name)) throw new FileError('Diesen Ordner gibt es hier schon.', 409);
    const id = uuid(); db.prepare('INSERT INTO file_folders (id, parent_id, name, created_by, owner_id, color) VALUES (?, ?, ?, ?, ?, ?)').run(id, parent, name, (req.user || {}).userId || null, owner, hexColor(b.color));
    res.json({ success: true, id });
  }));
  app.put('/api/files/folders/:id', wrap((req, res) => {
    const db = getDb(), f = getFolder(db, req, req.params.id), b = req.body || {};
    const name = b.name !== undefined ? clean(b.name, 60) || f.name : f.name;
    const t = b.parent_id !== undefined ? target(db, req, b.parent_id) : { id: f.parent_id, owner: f.owner_id || null };
    if (t.id && crumbs(db, t.id).some(c => c.id === f.id)) throw new FileError('Ein Ordner lässt sich nicht in sich selbst verschieben.');
    if (t.owner && (f.owner_id || null) !== t.owner) checkQuota(db, t.owner, treeSize(db, f.id));
    if (db.prepare('SELECT 1 FROM file_folders WHERE COALESCE(parent_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? AND lower(name) = lower(?) AND id != ?').get(t.id || '', t.owner || '', name, f.id)) throw new FileError('Diesen Ordner gibt es dort schon.', 409);
    db.prepare('UPDATE file_folders SET name = ?, parent_id = ?, color = ? WHERE id = ?').run(name, t.id, b.color !== undefined ? hexColor(b.color) : (f.color || null), f.id);
    if ((f.owner_id || null) !== t.owner) setOwnerTree(db, f.id, t.owner);
    res.json({ success: true });
  }));
  app.delete('/api/files/folders/:id', wrap((req, res) => {
    const db = getDb(), f = getFolder(db, req, req.params.id);
    const nf = db.prepare('SELECT COUNT(*) c FROM files WHERE deleted_at IS NULL AND folder_id = ?').get(f.id).c, ns = db.prepare('SELECT COUNT(*) c FROM file_folders WHERE parent_id = ?').get(f.id).c;
    if (nf || ns) throw new FileError('Der Ordner ist nicht leer. Zuerst Dateien und Unterordner verschieben oder löschen.', 409);
    db.prepare('DELETE FROM file_folders WHERE id = ?').run(f.id); db.prepare('DELETE FROM file_shares WHERE target_id = ?').run(f.id);
    res.json({ success: true });
  }));

  const upload = multer({ dest: tmp, limits: { fileSize: MAX_FILE, files: 20 } });
  app.post('/api/files/upload', (req, res, next) => upload.array('files', 20)(req, res, (err) => {
    if (err) return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Datei ist größer als 500 MB.' : 'Upload fehlgeschlagen: ' + err.message });
    next();
  }), wrap((req, res) => {
    const db = getDb(), list = req.files || [];
    const drop = () => list.forEach(f => { try { fs.unlinkSync(f.path); } catch (e) {} });
    let fid = null, owner = null;
    try { const t = req.body.folder_id ? { id: String(req.body.folder_id), owner: getFolder(db, req, String(req.body.folder_id)).owner_id || null } : { id: null, owner: spaceOwner(req, req.body.space) }; fid = t.id; owner = t.owner; } catch (e) { drop(); throw e; }
    if (!list.length) throw new FileError('Keine Datei empfangen.');
    try { if (owner) checkQuota(db, owner, list.reduce((n, f) => n + f.size, 0)); } catch (e) { drop(); throw e; }
    const ids = [];
    list.forEach(f => {
      const name = uniqueName(db, fid, clean(fixName(f.originalname), 160) || 'Datei', null, owner);
      const id = uuid(); fs.renameSync(f.path, path.join(root, id));
      db.prepare('INSERT INTO files (id, folder_id, name, mime, size, created_by, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, fid, name, mimeFor(name, f.mimetype), f.size, (req.user || {}).userId || null, owner);
      ids.push(id);
    });
    logger.info(`[Dateien] ${(req.user || {}).name || '?'}: ${list.length} Datei(en) hochgeladen`);
    res.json({ success: true, ids });
  }));

  // ── Privater Speicher je Nutzer (nur Admins) ──
  app.get('/api/files/quotas', wrap((req, res) => {
    adminReq(req); const db = getDb();
    res.json({ default_bytes: DEFAULT_QUOTA, users: db.prepare('SELECT id, name, files_quota FROM users ORDER BY name COLLATE NOCASE').all().map(u => ({ id: u.id, name: u.name, used: usedOf(db, u.id), limit: u.files_quota != null ? u.files_quota : DEFAULT_QUOTA, custom: u.files_quota != null })) });
  }));
  app.put('/api/files/quotas/:id', wrap((req, res) => {
    adminReq(req); const db = getDb(), gb = req.body && req.body.gb;
    if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(req.params.id)) throw new FileError('Nutzer nicht gefunden.', 404);
    let bytes = null; if (gb !== null && gb !== '' && gb !== undefined) { const n = Number(String(gb).replace(',', '.')); if (!isFinite(n) || n < 0 || n > 100000) throw new FileError('Bitte eine Zahl in GB angeben (0 bis 100000).'); bytes = Math.round(n * 1073741824); }
    db.prepare('UPDATE users SET files_quota = ? WHERE id = ?').run(bytes, req.params.id);
    logger.info(`[Dateien] ${(req.user || {}).name || '?'}: privater Speicher geändert (${bytes === null ? 'Standard' : fmtB(bytes)})`);
    res.json({ success: true });
  }));

  // ── Papierkorb: gelöschte Dateien bleiben 30 Tage und lassen sich wiederherstellen ──
  const purgeFile = (db, f) => {
    try { fs.unlinkSync(path.join(root, f.id)); } catch (e) {}
    try { fs.readdirSync(thumbs).filter(n => n.startsWith(f.id)).forEach(n => fs.unlinkSync(path.join(thumbs, n))); } catch (e) {}
    db.prepare('DELETE FROM files WHERE id = ?').run(f.id); db.prepare('DELETE FROM file_shares WHERE target_id = ?').run(f.id);
  };
  const purgeOld = () => { try { const db = getDb(); db.prepare("SELECT * FROM files WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')").all().forEach(f => purgeFile(db, f)); } catch (e) {} };
  const purgeShares = () => { try { const r = getDb().prepare("DELETE FROM file_shares WHERE expires_at IS NOT NULL AND expires_at <= datetime('now')").run(); if (r.changes) logger.info(`[Dateien] ${r.changes} abgelaufene(r) Freigabe-Link(s) entfernt`); } catch (e) { logger.error('[Dateien] Links aufräumen', e); } };
  purgeShares(); setInterval(purgeShares, 3600 * 1000).unref();
  purgeOld(); setInterval(purgeOld, 6 * 3600 * 1000).unref();
  const adminReq = (req) => { if (!req.user || req.user.role !== 'admin') throw new FileError('Endgültig löschen dürfen nur Admins.', 403); };
  app.get('/api/files/trash', wrap((req, res) => {
    const db = getDb(), u = users(db), fl = Object.fromEntries(allFolders(db, req).map(f => [f.id, f.path]));
    res.json(db.prepare("SELECT *, CAST(ROUND(30 - (julianday('now') - julianday(deleted_at))) AS INTEGER) AS days_left FROM files WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC").all().filter(f => mine(f, req))
      .map(f => ({ id: f.id, name: f.name, mime: f.mime, size: f.size, folder_path: f.folder_id ? fl[f.folder_id] || '' : '', deleted_at: f.deleted_at, deleted_name: u[f.deleted_by] || '', days_left: f.days_left })));
  }));
  app.post('/api/files/trash/:id/restore', wrap((req, res) => {
    const db = getDb(), f = getFile(db, req, req.params.id, true);
    const folder = f.folder_id && folderOf(db, f.folder_id) ? f.folder_id : null, name = uniqueName(db, folder, f.name, f.id, f.owner_id);
    db.prepare('UPDATE files SET deleted_at = NULL, deleted_by = NULL, folder_id = ?, name = ? WHERE id = ?').run(folder, name, f.id);
    res.json({ success: true });
  }));
  app.delete('/api/files/trash/:id', wrap((req, res) => {
    adminReq(req); const db = getDb(), f = getFile(db, req, req.params.id, true);
    purgeFile(db, f); res.json({ success: true });
  }));
  app.delete('/api/files/trash', wrap((req, res) => {
    adminReq(req); const db = getDb(), all = db.prepare('SELECT * FROM files WHERE deleted_at IS NOT NULL').all().filter(f => mine(f, req)); all.forEach(f => purgeFile(db, f)); res.json({ success: true, count: all.length });
  }));

  // ── Vorschau-Links: kurzlebige Adresse je Datei, damit der Browser Bilder, PDFs, Audio und Video direkt (mit Teil-Abrufen) streamt statt erst alles zu laden ──
  const viewTix = new Map();
  app.post('/api/files/:id/ticket', wrap((req, res) => {
    const f = getFile(getDb(), req, req.params.id), now = Date.now();
    viewTix.forEach((v, k) => { if (v.exp < now) viewTix.delete(k); });
    const t = crypto.randomBytes(18).toString('base64url'); viewTix.set(t, { fileId: f.id, userId: meId(req), exp: now + 20 * 60000 });
    res.json({ url: '/f/' + t, expires_in: 1200 });
  }));
  app.get('/f/:token', (req, res) => {
    try {
      const t = viewTix.get(req.params.token); if (!t || t.exp < Date.now()) return res.status(410).type('text/plain; charset=utf-8').send('Link abgelaufen.');
      const db = getDb(), f = getFile(db, { user: { userId: t.userId } }, t.fileId), file = path.join(root, f.id);
      if (!fs.existsSync(file)) return res.status(404).type('text/plain').send('Datei fehlt.');
      const inline = INLINE.test(f.mime || '');
      res.set({ 'Content-Type': inline ? f.mime : 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=600', 'Content-Security-Policy': "default-src 'none'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'unsafe-inline'; sandbox", 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}` });
      res.sendFile(file, { dotfiles: 'allow' });
    } catch (e) { res.status(404).type('text/plain').send('Nicht gefunden.'); }
  });

  // ── Mehrere Dateien oder ganze Ordner als ZIP herunterladen (gestreamt, ohne Komprimierung) ──
  const CRCT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const dosOf = (d) => { d = d instanceof Date && !isNaN(d) ? d : new Date(); const y = Math.max(1980, d.getFullYear()); return { t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), d: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; };
  const sqlDate = (s) => { const d = new Date(String(s || '').replace(' ', 'T') + 'Z'); return isNaN(d) ? new Date() : d; };
  const ZIP_MAX = 3.8e9, ZIP_ENTRIES = 20000;
  const collect = (db, req, fileIds, folderIds) => {
    const entries = [], used = new Set(), uniq = (n, dir) => { let c = n, i = 2; while (used.has(c.toLowerCase())) c = dir ? `${n} (${i++})` : (() => { const d = n.lastIndexOf('.'), b = d > 0 ? n.slice(0, d) : n, e = d > 0 ? n.slice(d) : ''; return `${b} (${i++})${e}`; })(); used.add(c.toLowerCase()); return c; };
    const walk = (f, prefix, depth) => {
      if (depth > 30 || entries.length > ZIP_ENTRIES) return;
      entries.push({ dir: true, path: prefix, mtime: sqlDate(f.created_at), size: 0 });
      db.prepare('SELECT * FROM files WHERE folder_id = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE').all(f.id).filter(x => mine(x, req)).forEach(x => entries.push({ path: prefix + x.name, file: path.join(root, x.id), mtime: sqlDate(x.modified_at || x.created_at), size: x.size }));
      db.prepare('SELECT * FROM file_folders WHERE parent_id = ? ORDER BY name COLLATE NOCASE').all(f.id).filter(x => mine(x, req)).forEach(x => walk(x, prefix + x.name + '/', depth + 1));
    };
    let single = null;
    folderIds.forEach(id => { const f = getFolder(db, req, id); single = f.name; walk(f, uniq(f.name, true) + '/', 0); });
    fileIds.forEach(id => { const f = getFile(db, req, id); entries.push({ path: uniq(f.name, false), file: path.join(root, f.id), mtime: sqlDate(f.modified_at || f.created_at), size: f.size }); });
    if (entries.length > ZIP_ENTRIES) throw new FileError('Zu viele Dateien auf einmal (mehr als 20.000).', 413);
    const size = entries.reduce((n, e) => n + e.size, 0);
    if (size > ZIP_MAX) throw new FileError('Die Auswahl ist größer als 3,8 GB. Bitte in kleineren Teilen herunterladen.', 413);
    const total = entries.reduce((n, e) => n + 30 + Buffer.byteLength(e.path) + e.size + 16 + 46 + Buffer.byteLength(e.path), 22);
    const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { entries, total, single, stamp };
  };
  const streamZip = async (res, entries) => {
    let off = 0, dead = false; const cen = []; res.on('close', () => { dead = true; });
    const put = (b) => { off += b.length; return res.write(b) ? null : new Promise(ok => res.once('drain', ok)); };
    const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; }, u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
    for (const e of entries) {
      if (dead) return;
      const nm = Buffer.from(e.path, 'utf8'), dt = dosOf(e.mtime), at = off;
      await put(Buffer.concat([u32(0x04034b50), u16(20), u16(0x0808), u16(0), u16(dt.t), u16(dt.d), u32(0), u32(0), u32(0), u16(nm.length), u16(0), nm]));
      let crc = 0xFFFFFFFF, n = 0;
      if (!e.dir) for await (const ch of fs.createReadStream(e.file)) { if (dead) return; for (let i = 0; i < ch.length; i++) crc = CRCT[(crc ^ ch[i]) & 0xFF] ^ (crc >>> 8); n += ch.length; const w = put(ch); if (w) await w; }
      crc = (crc ^ 0xFFFFFFFF) >>> 0; if (e.dir) crc = 0;
      await put(Buffer.concat([u32(0x08074b50), u32(crc), u32(n), u32(n)]));
      cen.push({ nm, dt, crc, n, at });
    }
    const cs = off;
    for (const c of cen) await put(Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(0x0808), u16(0), u16(c.dt.t), u16(c.dt.d), u32(c.crc), u32(c.n), u32(c.n), u16(c.nm.length), u16(0), u16(0), u16(0), u16(0), u32(c.nm[c.nm.length - 1] === 47 ? 0x10 : 0), u32(c.at), c.nm]));
    await put(Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(cen.length), u16(cen.length), u32(off - cs), u32(cs), u16(0)]));
    res.end();
  };
  const tickets = new Map();
  // Kopieren und Verschieben (seit 3.369): Dateien und Ordner (samt Inhalt) in einen Zielordner, auch zwischen „Gemeinsam“ und „Privat“
  app.post('/api/files/transfer', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, copy = b.mode === 'copy', ids = (a) => [...new Set((Array.isArray(a) ? a : []).map(String))].slice(0, 500);
    const fids = ids(b.files), dids = ids(b.folders); if (!fids.length && !dids.length) throw new FileError('Nichts ausgewählt.');
    const t = target(db, req, b.target), me = meId(req);
    const files = fids.map(id => getFile(db, req, id)), folders = dids.map(id => getFolder(db, req, id));
    const trail = t.id ? crumbs(db, t.id) : [];
    folders.forEach(f => { if (t.id && (t.id === f.id || trail.some(c => c.id === f.id))) throw new FileError(`„${f.name}“ lässt sich nicht in sich selbst ablegen.`); });
    if (t.owner) { let add = 0; files.forEach(f => { if (copy || f.owner_id !== t.owner) add += f.size; }); folders.forEach(f => { if (copy || (f.owner_id || null) !== t.owner) add += treeSize(db, f.id); }); checkQuota(db, t.owner, add); }
    const freeFolderName = (parent, owner, name) => { const taken = (n) => db.prepare('SELECT 1 FROM file_folders WHERE COALESCE(parent_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? AND lower(name) = lower(?)').get(parent || '', owner || '', n); if (!taken(name)) return name; for (let i = 1; i < 200; i++) { const c = (name.slice(0, 50) + ' Kopie' + (i > 1 ? ' ' + i : '')); if (!taken(c)) return c; } return name.slice(0, 40) + ' ' + Date.now(); };
    const made = []; let nFiles = 0, nFolders = 0, guard = 0;
    const copyFile = (f, folder, owner) => {
      if (++guard > 5000) throw new FileError('Zu viele Dateien auf einmal (höchstens 5000).');
      const src = path.join(root, f.id); if (!fs.existsSync(src)) throw new FileError(`„${f.name}“ fehlt auf dem Speicher und lässt sich nicht kopieren.`, 410);
      const id = uuid(), dst = path.join(root, id); fs.copyFileSync(src, dst); made.push(dst);
      db.prepare('INSERT INTO files (id, folder_id, name, mime, size, note, created_by, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, folder, uniqueName(db, folder, f.name, null, owner), f.mime, f.size, f.note || null, me, owner);
      nFiles++;
    };
    const copyTree = (f, parent, owner, depth) => {
      if (depth > 20) throw new FileError('Ordner zu tief verschachtelt.');
      const id = uuid(); db.prepare('INSERT INTO file_folders (id, parent_id, name, created_by, owner_id, color) VALUES (?, ?, ?, ?, ?, ?)').run(id, parent, freeFolderName(parent, owner, f.name), me, owner, f.color || null); nFolders++;
      db.prepare('SELECT * FROM files WHERE folder_id = ? AND deleted_at IS NULL').all(f.id).forEach(x => copyFile(x, id, owner));
      db.prepare('SELECT * FROM file_folders WHERE parent_id = ?').all(f.id).forEach(x => copyTree(x, id, owner, depth + 1));
    };
    try {
      db.transaction(() => {
        files.forEach(f => {
          if (copy) return copyFile(f, t.id, t.owner);
          if ((f.folder_id || null) === t.id && (f.owner_id || null) === t.owner) return; // liegt schon dort
          db.prepare("UPDATE files SET owner_id = ?, folder_id = ?, name = ?, modified_at = datetime('now'), modified_by = ? WHERE id = ?").run(t.owner, t.id, uniqueName(db, t.id, f.name, f.id, t.owner), me, f.id); nFiles++;
        });
        folders.forEach(f => {
          if (copy) return copyTree(f, t.id, t.owner, 0);
          if ((f.parent_id || null) === t.id && (f.owner_id || null) === t.owner) return;
          if (db.prepare('SELECT 1 FROM file_folders WHERE COALESCE(parent_id, \'\') = ? AND COALESCE(owner_id, \'\') = ? AND lower(name) = lower(?) AND id != ?').get(t.id || '', t.owner || '', f.name, f.id)) throw new FileError(`Einen Ordner „${f.name}“ gibt es dort schon.`, 409);
          db.prepare('UPDATE file_folders SET parent_id = ? WHERE id = ?').run(t.id, f.id);
          if ((f.owner_id || null) !== t.owner) setOwnerTree(db, f.id, t.owner);
          nFolders++;
        });
      })();
    } catch (e) { made.forEach(x => { try { fs.unlinkSync(x); } catch (er) {} }); throw e; }
    logger.info(`[Dateien] ${(req.user || {}).name || '?'}: ${copy ? 'kopiert' : 'verschoben'} – ${nFiles} Datei(en), ${nFolders} Ordner`);
    res.json({ success: true, files: nFiles, folders: nFolders });
  }));
  app.post('/api/files/zip', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, ids = (a) => (Array.isArray(a) ? a : []).map(String).slice(0, 2000);
    const fileIds = ids(b.files), folderIds = ids(b.folders); if (!fileIds.length && !folderIds.length) throw new FileError('Nichts ausgewählt.');
    const z = collect(db, req, fileIds, folderIds), ticket = crypto.randomBytes(18).toString('base64url'), now = Date.now();
    z.name = app.exportName(z.single && folderIds.length === 1 && !fileIds.length ? { scope: 'files', ctx: z.single, art: 'Ordner', ext: 'zip' } : { scope: 'files', art: 'Dateiauswahl', ext: 'zip' }).name;
    tickets.forEach((v, k) => { if (v.exp < now) tickets.delete(k); });
    tickets.set(ticket, { user: { userId: meId(req) }, fileIds, folderIds, name: z.name, exp: now + 120000 });
    res.json({ success: true, ticket, name: z.name, size: z.total, count: z.entries.filter(e => !e.dir).length });
  }));
  // Einmal-Link für den Browser-Download (der Browser zeigt selbst Fortschritt und Restzeit)
  app.get('/dl/:ticket', async (req, res) => {
    const t = tickets.get(req.params.ticket); tickets.delete(req.params.ticket);
    if (!t || t.exp < Date.now()) return res.status(410).type('text/plain; charset=utf-8').send('Dieser Download-Link ist abgelaufen. Bitte in TechWaWi erneut starten.');
    try {
      const z = collect(getDb(), { user: t.user }, t.fileIds, t.folderIds); z.name = t.name || 'Dateien.zip';
      logger.info(`[Dateien] ZIP-Download „${z.name}“ (${z.entries.filter(e => !e.dir).length} Dateien)`);
      res.set({ 'Content-Type': 'application/zip', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Length': String(z.total), 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(z.name)}` });
      await streamZip(res, z.entries);
    } catch (e) { logger.error('[Dateien] ZIP', e); if (!res.headersSent) res.status(e.status || 500).type('text/plain; charset=utf-8').send(e.message); else res.destroy(); }
  });

  // ── Öffentliche Links: Dateien oder Ordner ohne Anmeldung herunterladen ──
  const shareCols = (r, u) => ({ token: r.token, kind: r.kind, target_id: r.target_id, created_at: r.created_at, expires_at: r.expires_at, downloads: r.downloads, created_name: u[r.created_by] || '' });
  app.get('/api/files/shares', wrap((req, res) => {
    const db = getDb(), u = users(db), tid = String(req.query.id || ''), tf = db.prepare('SELECT owner_id FROM files WHERE id = ?').get(tid) || folderOf(db, tid);
    if (!tf || !mine(tf, req)) return res.json([]);
    res.json(db.prepare("SELECT * FROM file_shares WHERE target_id = ? AND (expires_at IS NULL OR expires_at > datetime('now')) ORDER BY created_at DESC").all(String(req.query.id || '')).map(r => shareCols(r, u)));
  }));
  app.post('/api/files/shares', wrap((req, res) => {
    const db = getDb(), b = req.body || {}, kind = b.kind === 'folder' ? 'folder' : 'file', id = String(b.id || '');
    if (kind === 'folder') getFolder(db, req, id, 'Nicht gefunden.'); else getFile(db, req, id);
    const days = Math.min(365, Math.max(0, parseInt(b.days, 10) || 0));
    db.prepare("DELETE FROM file_shares WHERE target_id = ? AND expires_at IS NOT NULL AND expires_at <= datetime('now')").run(id);
    const ex = db.prepare('SELECT token FROM file_shares WHERE target_id = ? ORDER BY created_at DESC').get(id);
    let token;
    if (ex) { // Es gibt immer nur einen Link je Datei/Ordner: nur die Gültigkeit wird angepasst
      token = ex.token;
      db.prepare('UPDATE file_shares SET expires_at = ' + (days ? "datetime('now', ?)" : 'NULL') + ' WHERE token = ?').run(...(days ? ['+' + days + ' days', token] : [token]));
    } else {
      token = crypto.randomBytes(18).toString('base64url');
      db.prepare("INSERT INTO file_shares (token, kind, target_id, created_by, expires_at) VALUES (?, ?, ?, ?, " + (days ? "datetime('now', ?)" : 'NULL') + ')').run(...[token, kind, id, (req.user || {}).userId || null].concat(days ? ['+' + days + ' days'] : []));
    }
    logger.info(`[Dateien] ${(req.user || {}).name || '?'}: öffentlicher Link für ${kind === 'folder' ? 'Ordner' : 'Datei'} ${ex ? 'verlängert' : 'erstellt'}${days ? ' (' + days + ' Tage)' : ' (unbegrenzt)'}`);
    res.json({ success: true, token });
  }));
  app.delete('/api/files/shares/:token', wrap((req, res) => {
    getDb().prepare('DELETE FROM file_shares WHERE token = ?').run(req.params.token); res.json({ success: true });
  }));
  // Öffentliche Seiten (ohne Anmeldung, nur mit dem geheimen Link)
  const hits = new Map();
  const limited = (req) => { const k = req.ip, now = Date.now(), h = (hits.get(k) || []).filter(t => now - t < 60000); h.push(now); hits.set(k, h); if (hits.size > 2000) hits.clear(); return h.length > 120; };
  const shareOf = (db, token) => db.prepare("SELECT * FROM file_shares WHERE token = ? AND (expires_at IS NULL OR expires_at > datetime('now'))").get(String(token || ''));
  const inside = (db, folderId, rootId) => { let f = folderOf(db, folderId), n = 0; while (f && n++ < 30) { if (f.id === rootId) return true; f = folderOf(db, f.parent_id); } return false; };
  const H = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fsz = (b) => b >= 1073741824 ? (b / 1073741824).toFixed(1).replace('.', ',') + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
  const page = (res, status, title, body) => {
    res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" }).send(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${H(title)}</title><style>
:root{color-scheme:light dark;--bg:#f5f5f7;--card:#fff;--tx:#1d1d1f;--mu:#6e6e73;--bd:#e3e3e8;--ac:#0071e3}@media(prefers-color-scheme:dark){:root{--bg:#111113;--card:#1c1c1e;--tx:#f5f5f7;--mu:#98989d;--bd:#2c2c2e;--ac:#2997ff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:24px 16px}main{max-width:640px;margin:0 auto}h1{font-size:22px;margin:0 0 4px;overflow-wrap:anywhere}.sub{color:var(--mu);font-size:14px;margin:0 0 18px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:14px;overflow:hidden}.row{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--bd);text-decoration:none;color:inherit}.row:last-child{border-bottom:0}.row b{display:block;overflow-wrap:anywhere;font-weight:600}.row small{color:var(--mu)}.grow{flex:1;min-width:0}
.btn{display:inline-block;background:var(--ac);color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600;font-size:15px}.btn.s{padding:7px 12px;font-size:14px}a.row:hover{background:color-mix(in srgb,var(--ac) 8%,transparent)}.crumbs{font-size:14px;margin:0 0 12px}.crumbs a{color:var(--ac);text-decoration:none}.foot{color:var(--mu);font-size:12.5px;text-align:center;margin-top:22px}.big{padding:22px 18px;text-align:center}
</style></head><body><main>${body}<p class="foot">Geteilt über TechWaWi</p></main></body></html>`);
  };
  const gone = (res) => page(res, 404, 'Link nicht gültig', '<div class="card big"><h1>Dieser Link ist nicht mehr gültig</h1><p class="sub">Er wurde beendet oder ist abgelaufen. Frag bitte die Person, die ihn dir geschickt hat, nach einem neuen.</p></div>');
  app.get('/s/:token', (req, res) => {
    try {
      if (limited(req)) return page(res, 429, 'Zu viele Anfragen', '<div class="card big"><h1>Bitte kurz warten</h1><p class="sub">Es gab zu viele Anfragen. Versuche es in einer Minute noch einmal.</p></div>');
      const db = getDb(), sh = shareOf(db, req.params.token); if (!sh) return gone(res);
      const tok = encodeURIComponent(sh.token);
      if (sh.kind === 'file') {
        const f = db.prepare('SELECT * FROM files WHERE id = ? AND deleted_at IS NULL').get(sh.target_id); if (!f) return gone(res);
        return page(res, 200, f.name, `<h1>${H(f.name)}</h1><p class="sub">${fsz(f.size)}</p><div class="card big"><a class="btn" href="/s/${tok}/d/${encodeURIComponent(f.id)}">Herunterladen</a></div>`);
      }
      const root = folderOf(db, sh.target_id); if (!root) return gone(res);
      const cur = req.query.f && inside(db, String(req.query.f), root.id) ? folderOf(db, String(req.query.f)) : root;
      const subs = db.prepare('SELECT * FROM file_folders WHERE parent_id = ? ORDER BY name COLLATE NOCASE').all(cur.id);
      const fl = db.prepare('SELECT * FROM files WHERE folder_id = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE').all(cur.id);
      const trail = []; let c = cur, n = 0; while (c && n++ < 30) { trail.unshift(c); if (c.id === root.id) break; c = folderOf(db, c.parent_id); }
      const crumbs = trail.length > 1 ? `<p class="crumbs">${trail.map((t, i) => i === trail.length - 1 ? H(t.name) : `<a href="/s/${tok}${t.id === root.id ? '' : '?f=' + encodeURIComponent(t.id)}">${H(t.name)}</a>`).join(' › ')}</p>` : '';
      const rows = subs.map(f => `<a class="row" href="/s/${tok}?f=${encodeURIComponent(f.id)}"><span class="grow"><b>📁 ${H(f.name)}</b></span></a>`).join('') +
        fl.map(f => `<div class="row"><span class="grow"><b>${H(f.name)}</b><small>${fsz(f.size)}</small></span><a class="btn s" href="/s/${tok}/d/${encodeURIComponent(f.id)}">Herunterladen</a></div>`).join('');
      page(res, 200, root.name, `<h1>${H(cur.name)}</h1><p class="sub">${fl.length} Datei${fl.length === 1 ? '' : 'en'}${subs.length ? ' · ' + subs.length + ' Ordner' : ''}</p>${crumbs}<div class="card">${rows || '<div class="big"><p class="sub">Dieser Ordner ist leer.</p></div>'}</div>`);
    } catch (e) { logger.error('[Dateien] öffentliche Seite', e); gone(res); }
  });
  app.get('/s/:token/d/:id', (req, res) => {
    try {
      if (limited(req)) return res.status(429).type('text/plain').send('Zu viele Anfragen. Bitte kurz warten.');
      const db = getDb(), sh = shareOf(db, req.params.token); if (!sh) return gone(res);
      const f = db.prepare('SELECT * FROM files WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!f) return gone(res);
      if (sh.kind === 'file' ? sh.target_id !== f.id : !(f.folder_id && inside(db, f.folder_id, sh.target_id))) return gone(res);
      const file = path.join(root, f.id); if (!fs.existsSync(file)) return gone(res);
      db.prepare('UPDATE file_shares SET downloads = downloads + 1 WHERE token = ?').run(sh.token);
      logger.info(`[Dateien] Öffentlicher Download: „${f.name}“`);
      res.set({ 'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Length': String(fs.statSync(file).size), 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}` });
      res.sendFile(file, { dotfiles: 'allow' });
    } catch (e) { logger.error('[Dateien] öffentlicher Download', e); gone(res); }
  });

  app.put('/api/files/:id', wrap((req, res) => {
    const db = getDb(), f = getFile(db, req, req.params.id), b = req.body || {};
    const t = b.folder_id !== undefined ? target(db, req, b.folder_id) : { id: f.folder_id, owner: f.owner_id || null }, folder = t.id;
    if (t.owner && f.owner_id !== t.owner) checkQuota(db, t.owner, f.size);
    const name = uniqueName(db, folder, b.name !== undefined ? (clean(b.name, 160) || f.name) : f.name, f.id, t.owner);
    db.prepare("UPDATE files SET owner_id = ?, name = ?, folder_id = ?, note = ?, mime = ?, modified_at = datetime('now'), modified_by = ? WHERE id = ?").run(t.owner, name, folder, b.note !== undefined ? String(b.note || '').slice(0, 300) || null : f.note, mimeFor(name, f.mime), (req.user || {}).userId || null, f.id);
    res.json({ success: true });
  }));
  app.delete('/api/files/:id', wrap((req, res) => {
    const db = getDb(), f = getFile(db, req, req.params.id);
    db.prepare("UPDATE files SET deleted_at = datetime('now'), deleted_by = ? WHERE id = ?").run((req.user || {}).userId || null, f.id);
    logger.info(`[Dateien] ${(req.user || {}).name || '?'}: „${f.name}“ in den Papierkorb gelegt`);
    res.json({ success: true });
  }));
  app.get('/api/files/:id/thumb', wrap(async (req, res) => {
    const db = getDb(), f = getFile(db, req, req.params.id);
    if (!sharp || !THUMB_MIME.test(f.mime || '')) throw new FileError('Keine Vorschau.', 404);
    const w = Math.min(2000, Math.max(80, parseInt(req.query.w, 10) || 320)), out = path.join(thumbs, `${f.id}-${w}.jpg`);
    if (!fs.existsSync(out)) {
      const src = path.join(root, f.id); if (!fs.existsSync(src)) throw new FileError('Die Datei fehlt auf dem Server.', 404);
      try { await sharp(src, { failOn: 'none', limitInputPixels: 268402689 }).rotate().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 78 }).toFile(out); }
      catch (e) { throw new FileError('Keine Vorschau.', 404); }
    }
    res.setHeader('Content-Type', 'image/jpeg'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(out, { dotfiles: 'allow' });
  }));
  app.get('/api/files/:id/download', wrap((req, res) => {
    const db = getDb(), f = getFile(db, req, req.params.id);
    const file = path.join(root, f.id); if (!fs.existsSync(file)) throw new FileError('Die Datei fehlt auf dem Server.', 404);
    const inline = req.query.inline === '1' && INLINE.test(f.mime || '');
    res.setHeader('Content-Type', inline ? f.mime : 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'unsafe-inline'; sandbox");
    res.setHeader('Content-Length', String(fs.statSync(file).size));
    res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    res.sendFile(file, { dotfiles: 'allow' });
  }));
}

module.exports = { register };
