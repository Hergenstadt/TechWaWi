// ═══════════════════════════════════════════════════════════════════════════════
// Vorprüfung & Kapazität (seit 3.411.21). Werte: VStättVO Baden-Württemberg, Fassung der Verordnung vom 12.06.2025 (GBl. 2025 Nr. 53), in Kraft
// seit 28.06.2025, gelesen in der Vorschriftensammlung der Gewerbeaufsicht BW im Dezember 2026. Die Dokumentstufen 1 bis 3 sind eine
// eigene Einschätzung und in der Oberfläche als solche gekennzeichnet. Verbindlich ist immer die Behörde.
// ═══════════════════════════════════════════════════════════════════════════════
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 && n < 1e6 ? n : NaN; };
const STAND = 'VStättVO Baden-Württemberg, Stand 28. Juni 2025';
const PLACES = { room: 'Halle oder Saal', other: 'Raum, der sonst anders genutzt wird', open: 'Freie Fläche', built: 'Freifläche mit Zaun, Tribüne oder Podesten', tent: 'Zelt' };
const KINDS = { steh: { name: 'Stehplätze', f: 2 }, reihe: { name: 'Sitzplätze in Reihen', f: 2 }, tisch: { name: 'Sitzplätze an Tischen', f: 1 }, stufe: { name: 'Stehplätze auf Stufen', f: 2, m: 1 }, ausst: { name: 'Ausstellung', f: 1 } };
const FLAGS = ['public', 'first', 'street', 'tent', 'alcohol', 'food', 'music', 'live', 'fire', 'crowd', 'risk'];
const inside = p => p === 'room' || p === 'other' || p === 'tent';

function calc(d) {
  const inn = inside(d.place), per = inn ? 100 : 300, areas = d.areas.map(a => { const k = KINDS[a.kind], net = Math.max(0, a.size - a.minus); return { ...a, net, people: Math.floor(net * k.f + 1e-9), f: k.f, m: !!k.m }; });
  const byArea = areas.reduce((s, a) => s + a.people, 0), floor = areas.filter(a => !a.m).reduce((s, a) => s + a.size, 0);
  const exits = d.exits.map(x => { const st = x.cm >= 120 ? Math.floor(x.cm / 60 + 1e-9) : 0; return { ...x, usable: st * 60, people: st * per * x.n, small: st === 0 && inn && x.cm >= 90 }; });
  const cntE = exits.reduce((s, x) => s + x.n, 0), wide = exits.reduce((s, x) => s + x.people, 0), hasSmall = exits.some(x => x.small), byExit = Math.max(wide, hasSmall ? 200 : 0);
  const ready = areas.length && exits.length, max = ready ? Math.min(byArea, byExit) : null, warn = [];
  if (ready) {
    const big = Math.max(...exits.map(x => x.people / x.n), 0), rest = cntE > 1 ? Math.max(wide - big, hasSmall ? 200 : 0) : 0;
    if (cntE < 2 && (!inn || floor > 100)) warn.push({ l: 2, t: inn ? 'Über 100 m² braucht ein Raum mindestens zwei Ausgänge, möglichst weit auseinander (§ 6 Abs. 5).' : 'Es gibt nur einen Ausgang. Plant mindestens zwei, möglichst weit auseinander.' });
    else if (cntE >= 2 && rest < max) warn.push({ l: 1, t: `Fällt der breiteste Ausgang aus, reichen die übrigen nur für ${rest} Personen. Das ist keine Vorschrift, aber gut zu wissen.` });
    if (exits.some(x => !x.people && !x.small)) warn.push({ l: 1, t: `Ausgänge unter ${inn ? '90 cm' : '120 cm'} zählen nicht mit.` });
    if (hasSmall && Math.min(byArea, wide) > 200) warn.push({ l: 1, t: 'Ausgänge unter 120 cm sind nur in Räumen mit höchstens 200 Plätzen erlaubt und zählen hier nicht mit (§ 7 Abs. 4).' });
    if (d.visitors && d.visitors > max) warn.push({ l: 2, t: `Ihr erwartet ${d.visitors} Personen. Das sind ${d.visitors - max} zu viel.` });
  }
  const limit = d.height > 5 ? Math.min(60, 30 + Math.floor((d.height - 5) / 2.5 + 1e-9) * 5) : 30; if (inn && d.way && d.way > limit) warn.push({ l: 2, t: `Der längste Weg zum Ausgang hat ${String(d.way).replace('.', ',')} m, erlaubt sind hier ${limit} m (§ 7 Abs. 1).` });
  const n = Math.min(d.visitors || Infinity, max == null ? Infinity : max), wc = Number.isFinite(n) && n > 0 ? toilets(n) : null;
  return { areas, exits, byArea, byExit, max, by: max == null ? null : byArea <= byExit ? 'area' : 'exit', warn, per, limit, inside: inn, wc, wheel: inn && max ? Math.max(2, Math.ceil(max / 100)) : null, fits: byArea };
}
// § 12 Abs. 1: je 100 Plätze gestaffelt, am Ende aufgerundet
function toilets(n) { const a = Math.min(n, 1000) / 100, b = Math.max(0, Math.min(n, 20000) - 1000) / 100, c = Math.max(0, n - 20000) / 100, up = x => Math.ceil(x - 1e-9); return { n, d: up(a * 1.5 + b + c * 0.5), h: up(a * 0.5 + b * 0.3 + c * 0.2), u: up(a * 1.2 + b * 0.6 + c * 0.5) }; }

function check(d, c) {
  if (!d.place || !d.visitors) return null;
  const v = d.visitors, on = new Set(d.on), inn = d.place === 'room' || d.place === 'other', fits = c.fits || 0, seen = Math.max(v, inn ? fits : 0), tent = d.place === 'tent', st = d.stage || 0;
  const law = inn ? seen > 200 : d.place === 'built' && st > 0 && seen > 1000, why = [];
  if (law) why.push(inn ? `Der Raum fasst mehr als 200 Personen. Damit gilt die Versammlungsstättenverordnung (§ 1 Abs. 1 Nr. 1).` : 'Bühne, bauliche Anlagen und mehr als 1.000 Besucher: Damit gilt die Versammlungsstättenverordnung (§ 1 Abs. 1 Nr. 2).');
  if (v > 5000) why.push('Mehr als 5.000 Besucher'); if (on.has('risk')) why.push('Besondere Gefährdung angegeben'); if (on.has('crowd')) why.push('Dichtes Gedränge erwartet'); if (on.has('fire')) why.push('Feuer oder Pyrotechnik'); if (on.has('street')) why.push('Auf Straße oder öffentlichem Platz'); if (tent || on.has('tent')) why.push('Zelt, Bühne oder Tribüne'); if (on.has('first')) why.push('Findet zum ersten Mal statt');
  const pts = ['crowd', 'risk', 'fire', 'street', 'first', 'alcohol'].filter(k => on.has(k)).length + (tent || on.has('tent') ? 1 : 0), hot = on.has('crowd') || on.has('risk');
  const level = v > 5000 || (v > 1000 && (hot || pts >= 3)) || (on.has('risk') && v > 500) ? 3 : law || v > 500 || (v > 200 && (hot || on.has('fire') || on.has('street') || pts >= 3)) ? 2 : 1;
  const D = [], add = (k, t, w, src) => D.push({ k, t, why: w, src: src || null, done: !!d.docs[k] });
  add('plan', 'Lageplan', 'Mit Aufbauten, Ausgängen, Zufahrt für Feuerwehr und Rettungsdienst, Sammelplatz.');
  if (law) add('seat', 'Bestuhlungs- und Rettungswegeplan', 'Maßstab mindestens 1:200, genehmigt, am Haupteingang ausgehängt. Hat die Halle schon einen passenden Plan, frag dort danach.', '§ 32, § 44 Abs. 5 VStättVO');
  if (level === 2) add('concept', 'Kurzes Sicherheitskonzept', 'Wer entscheidet, wie wird geräumt, wer informiert die Gäste. Wenige Seiten reichen meist.', law ? '§ 43 Abs. 1 VStättVO, wenn die Art der Veranstaltung es erfordert' : null);
  if (level === 3) add('concept', 'Ausführliches Sicherheitskonzept', 'Früh mit Gemeinde, Polizei, Feuerwehr und Rettungsdienst abstimmen.', law && v > 5000 ? '§ 43 Abs. 2 VStättVO' : null);
  if (level > 1) add('order', 'Ordnungsdienst mit Leitung', 'Anzahl und Aufgaben festlegen, die Leitung namentlich bestimmen.', law ? '§ 43 Abs. 1 und 3 VStättVO, wenn die Art der Veranstaltung es erfordert' : null);
  if (v > 5000) add('rescue', 'Anzeige bei der Behörde für Sanitäts- und Rettungsdienst', 'Bei voraussichtlich mehr als 5.000 Besuchern.', law ? '§ 41 Abs. 3 VStättVO' : null); else if (level > 1) add('rescue', 'Sanitätsdienst klären', 'Umfang mit einer Hilfsorganisation abstimmen.');
  if (law && st > 200) { add('master', 'Verantwortliche für Veranstaltungstechnik', 'Für Aufbau, Probe und Veranstaltung. Während der Veranstaltung je eine Person für Bühne und für Licht.', '§ 40 Abs. 2 und 3 VStättVO'); add('fw', 'Brandsicherheitswache der Feuerwehr', 'Bei Szenenflächen über 200 m².', '§ 41 Abs. 2 VStättVO'); add('probe', 'Technische Probe anzeigen', 'Mindestens 24 Stunden vorher bei der Baurechtsbehörde.', '§ 40 Abs. 6 VStättVO'); }
  else if (law && st > 100) add('master', 'Fachkraft für Veranstaltungstechnik', 'Mit Berufsabschluss und mindestens drei Jahren Erfahrung, für Auf- und Abbau und Veranstaltung.', '§ 40 Abs. 4 VStättVO');
  if (on.has('fire') && !(law && st > 200)) add('fw', 'Brandsicherheitswache klären', 'Bei erhöhter Brandgefahr nötig. Frag früh bei der Feuerwehr.', law ? '§ 41 Abs. 1 VStättVO' : null);
  if (d.place === 'other') add('use', 'Baurechtsbehörde fragen', 'Scheune, Werkstatt oder Lager sind meist nicht als Versammlungsraum genehmigt. Klär das vor allem anderen.');
  if (tent || on.has('tent')) add('book', 'Prüfbuch für Zelt, Bühne oder Tribüne', 'Fliegende Bauten vor der Aufstellung anzeigen. Für das Zelt gelten die Angaben im Prüfbuch.', '§ 69 LBO');
  add('risk', 'Gefährdungsbeurteilung für Auf- und Abbau', 'Pflicht, sobald ihr Leute beschäftigt. Für Ehrenamtliche ebenso sinnvoll.', '§ 5 ArbSchG');
  if (on.has('street')) add('road', 'Verkehrsrechtliche Anordnung', 'Mit Sperr- und Umleitungsplan.');
  if (on.has('alcohol')) add('bar', 'Anzeige des Ausschanks', 'Spätestens zwei Wochen vorher bei der Gemeinde. Vereine nur bei Alkohol.', '§ 2 Abs. 2 LGastG');
  if (on.has('music') || on.has('live')) add('gema', 'GEMA-Anmeldung', 'Zuständig ist der Veranstalter.');
  if (on.has('public')) add('ins', 'Nachweis der Veranstalterhaftpflicht', 'Aufbau, Technik und Gäste müssen abgedeckt sein.');
  return { law, level, why, docs: D, title: ['Lageplan und Checkliste', 'Kurzes Sicherheitskonzept', 'Ausführliches Sicherheitskonzept'][level - 1], early: level === 3, on: [...FLAGS.filter(k => on.has(k) && k !== 'crowd' && k !== 'risk'), ...(tent && !on.has('tent') ? ['tent'] : []), ...(level > 1 ? ['big'] : [])] };
}
const dataOf = (db, pid) => { const r = db.prepare('SELECT data FROM project_safety WHERE project_id = ?').get(pid), d = r ? J(r.data, {}) : {}; return { place: null, visitors: null, stage: null, height: null, way: null, on: [], areas: [], exits: [], docs: {}, ...d }; };
const summary = (db, pid) => { const d = dataOf(db, pid), c = calc(d); return { max: c.max, visitors: d.visitors, check: check(d, c), warn: c.warn }; };

function register(app, { getDb, logger }) {
  getDb().exec('CREATE TABLE IF NOT EXISTS project_safety (project_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT)');
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Vorprüfung] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const view = (db, p) => { const d = dataOf(db, p.id), c = calc(d); return { project: p, data: d, calc: c, check: check(d, c), places: PLACES, kinds: KINDS, stand: STAND }; };
  app.get('/api/projects/:id/safety', wrap((req, res, db, p) => res.json(view(db, p))));
  app.put('/api/projects/:id/safety', wrap((req, res, db, p) => {
    const b = req.body || {}, d = dataOf(db, p.id), N = (k, label, max) => { if (!(k in b)) return; const n = num(b[k]); if (Number.isNaN(n) || n > max) throw err(`${label}: Bitte eine gültige Zahl eintragen.`); d[k] = n || null; };
    if ('place' in b) { if (!PLACES[b.place]) throw err('Bitte einen Ort wählen.'); d.place = b.place; }
    N('visitors', 'Besucher', 500000); if (d.visitors) d.visitors = Math.round(d.visitors); N('stage', 'Bühnenfläche', 20000); N('height', 'Raumhöhe', 100); N('way', 'Weg zum Ausgang', 2000);
    if (Array.isArray(b.on)) d.on = FLAGS.filter(k => b.on.includes(k));
    if (Array.isArray(b.areas)) d.areas = b.areas.slice(0, 40).map(a => { const s = num(a.size), m = num(a.minus) || 0; if (!KINDS[a.kind]) throw err('Bitte die Art der Plätze wählen.'); if (!(s > 0)) throw err('Bitte die Größe eintragen.'); if (Number.isNaN(num(a.minus)) || m >= s) throw err('Die gesperrte Fläche muss kleiner sein als die ganze.'); return { name: cut(a.name, 60) || KINDS[a.kind].name, kind: a.kind, size: s, minus: m }; });
    if (Array.isArray(b.exits)) d.exits = b.exits.slice(0, 40).map((x, i) => { const w = num(x.cm), n = num(x.n) || 1; if (!(w >= 30 && w <= 5000)) throw err('Bitte die Breite in Zentimetern eintragen, zum Beispiel 120.'); if (n > 50) throw err('Bitte die Anzahl prüfen.'); return { name: cut(x.name, 60) || 'Ausgang ' + (i + 1), cm: Math.floor(w), n: Math.round(n) }; });
    if (b.doc) d.docs = { ...d.docs, [cut(b.doc.k, 20)]: b.doc.on ? 1 : 0 };
    db.prepare('INSERT OR REPLACE INTO project_safety (project_id, data, updated_at) VALUES (?, ?, ?)').run(p.id, JSON.stringify(d), new Date().toISOString()); res.json(view(db, p));
  }));
}
module.exports = { register, calc, check, toilets, summary };
