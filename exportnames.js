// Einheitliche Dateinamen für ALLE Exporte (Regel gilt überall, auch Client-seitig erzeugte Dateien):
//   Projekt – Plan/Kontext – Titel – Art – Zusatz – v3 – 2026-11-21.ext   (nover: ohne v, z. B. Kalender-Feeds, die oft abgerufen werden)
// v = wie oft diese Art für denselben Plan/Projekt/Kontext schon exportiert wurde (Zähler in der Datenbank) → nie zwei gleiche Namen.
// Ausnahme "stable": Dokumente, die durch eine eigene Nummer eindeutig sind (Rechnung, QR-Code eines Artikels) behalten einen
// festen Namen ohne v und Datum; derselbe Inhalt heißt dann immer gleich.
function register(app, { getDb }) {
  const db = getDb();
  db.exec('CREATE TABLE IF NOT EXISTS export_counter (scope TEXT NOT NULL, art TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, last_at DATETIME, PRIMARY KEY (scope, art))');
  const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  const clean = (s, max = 60) => { let t = String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '').replace(/\s+/g, ' ').trim().slice(0, max).trim().replace(/[. ]+$/, ''); if (RESERVED.test(t)) t += '_'; return t; };
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const MAXBASE = 140;
  // o: { plan?, project?, ctx?, title?, art, after?, ext, scope?, bump?, stable? }  → { name, n }
  app.exportName = (o) => {
    let pr = '', pl = '', scope = '';
    if (o.plan) { const r = db.prepare('SELECT p.name pn, j.name jn FROM project_plans p LEFT JOIN projects j ON j.id = p.project_id WHERE p.id = ?').get(o.plan); if (r) { pl = r.pn; pr = r.jn; scope = 'plan:' + o.plan; } }
    else if (o.project) { const r = db.prepare('SELECT name FROM projects WHERE id = ?').get(o.project); if (r) { pr = r.name; scope = 'project:' + o.project; } }
    if (!scope) scope = 'misc:' + (o.scope || clean(o.ctx || '-', 80));
    const art = clean(o.art) || 'Export'; let n = 1;
    const ext = String(o.ext || 'pdf').replace(/^\./, '').replace(/[^\w.]/g, '') || 'pdf';
    if (!o.stable && !o.nover && o.bump !== false) {
      db.prepare("INSERT INTO export_counter (scope, art, n, last_at) VALUES (?, ?, 1, CURRENT_TIMESTAMP) ON CONFLICT(scope, art) DO UPDATE SET n = n + 1, last_at = CURRENT_TIMESTAMP").run(scope, art);
      n = db.prepare('SELECT n FROM export_counter WHERE scope = ? AND art = ?').get(scope, art).n;
    }
    // gleiche Teile nicht doppelt nennen (z. B. Plan heißt wie das Projekt, Titel steckt schon in der Art)
    const parts = []; for (const x of [clean(pr), clean(pl), clean(o.ctx, 80), clean(o.title, 80), art, clean(o.after, 80)]) { if (x && !parts.some(y => y.toLowerCase() === x.toLowerCase())) parts.push(x); }
    const tail = o.stable ? '' : o.nover ? ` – ${today()}` : ` – v${n} – ${today()}`;
    let base = parts.join(' – ');
    if (base.length + tail.length > MAXBASE) base = base.slice(0, Math.max(20, MAXBASE - tail.length)).replace(/[ –.]+$/, '');
    return { name: `${base}${tail}.${ext}`, n };
  };
  app.post('/api/export-name', (req, res) => {
    try { const b = req.body || {}; if (!b.art) return res.status(400).json({ error: 'Art fehlt' }); res.json(app.exportName({ plan: b.plan, project: b.project, art: b.art, ext: b.ext, title: b.title, ctx: b.ctx, after: b.after, scope: b.scope, stable: !!b.stable, nover: !!b.nover, bump: b.bump })); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });

  // Zentrale Export-Übersicht eines Projekts: alles, was die gebuchten Module an Berichten und Listen hergeben.
  // kind 'file' = direkt ladbar (url, optional method/body), 'time' = wird im Browser erzeugt, 'link' = Export im jeweiligen Plan (href)
  app.get('/api/projects/:id/exports', (req, res) => {
    try {
      const pid = req.params.id, pr = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(pid);
      if (!pr) return res.status(404).json({ error: 'Projekt nicht gefunden' });
      const mods = new Set(db.prepare('SELECT module FROM project_modules WHERE project_id = ? AND removed = 0').all(pid).map(r => r.module));
      const all = (sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } };
      const g = [], add = (module, title, items) => { if (items.length) g.push({ module, title, items }); };
      const E = encodeURIComponent;
      add('project', 'Projekt', [{ kind: 'file', title: 'Projektbericht', sub: 'Übersicht, Zeitplan, Packliste, Material, Notizen, Links, Dateiliste', ext: 'pdf', url: `/api/projects/${E(pid)}/export`, method: 'POST', body: { sections: ['overview', 'schedule', 'packlist', 'material', 'notes', 'links', 'files'] } }]);
      const plans = all('SELECT id, name, kind, data FROM project_plans WHERE project_id = ? ORDER BY created_at', pid);
      if (mods.has('plans')) add('plans', 'Pläne', plans.map(p => ({ kind: 'link', title: p.name, sub: (p.kind === 'truss' ? 'Truss-Plan' : 'Site-Plan') + ' · Plot, Bericht, Belegung, SVG', href: `/planner.html?id=${E(p.id)}&export=1` })));
      if (mods.has('acoustics')) add('acoustics', 'Beschallung', all('SELECT p.id, p.name FROM plan_acoustics a JOIN project_plans p ON p.id = a.plan_id WHERE p.project_id = ?', pid).map(p => ({ kind: 'link', title: p.name, sub: 'Bericht (PDF), Lautsprecherliste, Varianten', href: `/acoustics.html?id=${E(p.id)}&export=1` })));
      if (mods.has('light')) add('light', 'Licht', plans.filter(p => p.kind !== 'truss' && (p.data.includes('"uni":') || p.data.includes('"light":{'))).map(p => ({ kind: 'link', title: p.name, sub: 'Lichtplan, Patchliste, CSV, Lichtpult', href: `/lighting.html?id=${E(p.id)}&export=1` })));
      if (mods.has('tuning')) add('tuning', 'Einmessen', all('SELECT p.id, p.name FROM plan_tuning a JOIN project_plans p ON p.id = a.plan_id WHERE p.project_id = ?', pid).map(p => ({ kind: 'link', title: p.name, sub: 'Messprotokoll (PDF)', href: `/tuning.html?id=${E(p.id)}&export=1` })));
      if (mods.has('studio')) {
        add('studio', 'Dokument-Studio', all('SELECT id, title, version FROM studio_docs WHERE project_id = ? ORDER BY updated_at DESC', pid).map(d => ({ kind: 'file', title: d.title, sub: d.version ? 'Version ' + d.version : 'Dokument', ext: 'pdf', url: `/api/studio/docs/${E(d.id)}/pdf?download=1` })));
      }
      if (mods.has('maps')) {
        const items = []; all('SELECT id, title FROM studio_maps WHERE project_id = ? ORDER BY title', pid).forEach(m => { items.push({ kind: 'file', title: m.title, sub: 'Karte (PDF)', ext: 'pdf', url: `/api/studio/maps/${E(m.id)}/pdf?download=1` }); items.push({ kind: 'file', title: m.title, sub: 'Materialliste (CSV)', ext: 'csv', url: `/api/studio/maps/${E(m.id)}/material.csv` }); });
        add('maps', 'Karten', items);
      }
      if (mods.has('time')) add('time', 'Zeiterfassung', [{ kind: 'time', title: 'Zeiten', sub: 'Alle Einträge des Projekts (CSV)', ext: 'csv' }]);
      if (mods.has('handover')) add('handover', 'Übergabe', all('SELECT id, nr, kind, partner, status FROM handovers WHERE project_id = ? ORDER BY nr', pid).map(h => ({ kind: 'file', title: 'Übergabe Nr. ' + h.nr + (h.partner ? ' · ' + h.partner : ''), sub: h.status === 'unterschrieben' ? 'unterschrieben' : 'offen', ext: 'pdf', url: `/api/handover/item/${E(h.id)}/pdf` })));
      if (mods.has('event')) add('event', 'Personen & Zutritt', [['persons', 'Personenliste'], ['scans', 'Scan-Protokoll'], ['meals', 'Verpflegung'], ['shifts', 'Schichtplan']].map(([k, t]) => ({ kind: 'file', title: t, sub: 'CSV', ext: 'csv', url: `/api/ev/${E(pid)}/export/${k}` })));
      // Bereits erstellte Berichte aus den Projektordnern (werden beim Export dort abgelegt)
      const pf = db.prepare('SELECT id FROM file_folders WHERE project_id = ? AND owner_id IS NULL').get(pid);
      if (pf) {
        const arch = [];
        for (const sub of ['Projektbericht', 'Pläne', 'Licht', 'Beschallung', 'Einmessen']) {
          const fo = db.prepare('SELECT id FROM file_folders WHERE parent_id = ? AND owner_id IS NULL AND lower(name) = lower(?)').get(pf.id, sub);
          if (!fo) continue;
          all('SELECT id, name, size, created_at FROM files WHERE folder_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 30', fo.id).forEach(f => arch.push({ kind: 'file', title: f.name, sub: sub + ' · ' + String(f.created_at || '').slice(0, 16).replace('T', ' '), ext: (f.name.split('.').pop() || 'pdf'), url: `/api/files/${E(f.id)}/download` }));
        }
        if (arch.length) g.unshift({ module: 'archiv', title: 'Bereits erstellt', items: arch });
      }
      res.json({ project: pr, groups: g });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
}
module.exports = { register };
