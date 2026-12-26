// ═══════════════════════════════════════════════════════════════════════════════
// Projekt-Assistent (seit 3.411.34): ein paar Angaben zur Veranstaltung, daraus ein Vorschlag für Module, Packliste, Fristen und Ablauf.
// Vorgeschlagen wird nur, was im Bestand liegt und im Zeitraum frei ist. Fehlendes wird zur Aufgabe, nie stillschweigend weggelassen.
// Ob eine Anlage für die Besucherzahl reicht, beurteilt der Assistent bewusst nicht: Dafür fehlen verlässliche Angaben zu den Geräten.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), plaus = require('./plaus'), signal = require('./signal'), shortage = require('./shortage'), tasks = require('./tasks'), safety = require('./safety'), sets = require('./sets'), { MODULES } = require('./modules'), { addDays, today } = require('./checks');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), pickOf = (v, L) => (Array.isArray(v) ? L.filter(k => v.includes(k)) : []);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d)) && addDays(d, 0) === d, hm = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : null), min = t => +t.slice(0, 2) * 60 + +t.slice(3), tm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const KINDS = [   // Vorauswahl je Art, alles bleibt änderbar
  { key: 'fest', name: 'Fest', tech: ['voice', 'music', 'light'], on: ['public', 'alcohol', 'food', 'music'], place: 'open', helpers: true },
  { key: 'party', name: 'Party', tech: ['music', 'light'], on: ['alcohol', 'music'], place: 'room' },
  { key: 'konzert', name: 'Konzert', tech: ['voice', 'band', 'light'], on: ['public', 'alcohol', 'music', 'live'], place: 'room', helpers: true },
  { key: 'vortrag', name: 'Vortrag oder Versammlung', tech: ['voice'], on: [], place: 'room' },
  { key: 'feier', name: 'Private Feier', tech: ['voice', 'music', 'light'], on: [], place: 'room' },
  { key: 'dreh', name: 'Film oder Foto', tech: ['video'], on: [], place: '' },
  { key: 'sonst', name: 'Etwas anderes', tech: [], on: [], place: '' }
];
const TECH = [['voice', 'Ansagen und Reden'], ['music', 'Musik vom Gerät oder DJ'], ['band', 'Live-Band'], ['light', 'Licht'], ['video', 'Kamera']];
const ON = [['public', 'Öffentliche Veranstaltung'], ['first', 'Findet zum ersten Mal statt'], ['street', 'Auf Straße oder öffentlichem Platz'], ['tent', 'Zelt, Bühne oder Tribüne'], ['alcohol', 'Ausschank von Alkohol'], ['food', 'Speisen werden verkauft'], ['music', 'Musik'], ['live', 'Davon Livemusik'], ['fire', 'Feuerwerk oder Pyrotechnik']];
const PLACES = [['room', 'Halle oder Saal'], ['other', 'Raum, der sonst anders genutzt wird'], ['open', 'Freie Fläche'], ['tent', 'Zelt']];

function read(b) {
  const kind = KINDS.some(k => k.key === b.kind) ? b.kind : 'sonst', start = b.start ? String(b.start) : '', end = b.end ? String(b.end) : start;
  if ((start && !isDay(start)) || (end && !isDay(end))) throw err('Bitte ein gültiges Datum angeben.'); if (end && !start) throw err('Bitte auch den ersten Tag angeben.'); if (start && end < start) throw err('Das Enddatum liegt vor dem Startdatum.');
  const v = b.visitors === '' || b.visitors == null ? null : Number(b.visitors); if (v != null && (!Number.isInteger(v) || v < 1 || v > 500000)) throw err('Besucher: Bitte eine gültige Zahl eintragen.');
  const from = b.from ? hm(b.from) : null, to = b.to ? hm(b.to) : null; if ((b.from && !from) || (b.to && !to)) throw err('Ungültige Uhrzeit');
  const place = PLACES.some(p => p[0] === b.place) ? b.place : null, on = pickOf(b.on, ON.map(x => x[0])); if (on.includes('live') && !on.includes('music')) on.push('music'); if (place === 'tent' && !on.includes('tent')) on.push('tent');
  return { name: cut(b.name, 120), kind, start, end, from, to, visitors: v, place, tech: pickOf(b.tech, TECH.map(x => x[0])), on, helpers: !!b.helpers, client: !!b.client };
}

// ── Bestand im Zeitraum, je Produkt eine Gruppe mit freien Stücken ──
function stock(db, d) {
  const G = new Map(); plaus.stock(db).forEach(i => { if (i.is_fixed_installed || i.condition === 'defekt') return; const role = signal.role(i.x, i), k = i.product_id || i.id, g = G.get(k) || { ref: k, name: i.name, desc: i.description || '', cat: `${i.top || ''} ${i.cat || ''}`, role, x: i.x.t, bulk: !!i.bulk, ids: [], item: i }; g.ids.push({ id: i.id, inCase: !!i.case_id }); if (!g.desc && i.description) g.desc = i.description; G.set(k, g); });
  const from = d.start || today(), to = d.end || from, memo = new Map();
  const load = g => { if (memo.has(g.ref)) return memo.get(g.ref); let r; if (g.bulk) r = { n: shortage.bulkFree(db, g.item.id, from, to).free }; else { const ids = g.ids.filter(u => { const near = from <= addDays(today(), 3), out = near && db.prepare('SELECT checked_out_by c FROM items WHERE id = ?').get(u.id).c; return !out && !shortage.check(db, { targets: [{ item_id: u.id }], start: from, end: to }).some(p => p.kind === 'project' || p.kind === 'reservation' || p.kind === 'defect'); }).sort((a, b) => a.inCase - b.inCase).map(u => u.id); r = { n: ids.length, ids }; } memo.set(g.ref, r); return r; };
  return { groups: [...G.values()], load };
}
const DOUBT = /nicht\W+(?:\w+\W+){0,3}verlassen|unzuverlässig|wackelkontakt|kaputt/i, channels = g => { const m = `${g.name} ${g.desc}`.match(/(\d{1,2})[- ]?(?:Kanal|Kanäle|channel|processing channels)/i); return /X-?32|M32|SQ-?\d|\bQu-?\d/i.test(g.name) ? 32 : m ? +m[1] : 0; };

function needs(db, d) {
  const S = stock(db, d), T = new Set(d.tech), sound = T.has('voice') || T.has('music') || T.has('band'), out = [], gaps = [];
  // f = passt, rank = klein zuerst; opt: nicht vorausgewählt; dep: nur mit passiven Boxen
  const need = (key, label, qty, f, rank = () => 0, o = {}) => {
    const L = S.groups.filter(f).map(g => ({ g, s: S.load(g) })).filter(x => x.s.n >= (o.pair ? 2 : 1)).sort((a, b) => (DOUBT.test(a.g.desc) - DOUBT.test(b.g.desc)) || rank(a.g) - rank(b.g) || (b.s.n >= qty) - (a.s.n >= qty) || a.g.name.localeCompare(b.g.name, 'de'));
    if (!L.length) { if (!o.opt) gaps.push({ key, label, qty, dep: o.dep || null, owned: S.groups.some(f), text: o.gap || '' }); return; }
    const all = L.reduce((s, x) => s + x.s.n, 0); if (all < qty && !o.opt && !o.dep && !o.soft) gaps.push({ key, label, qty: qty - all, dep: null, owned: true, part: all, text: '' });   // ein Teil ist da, der Rest fehlt
    out.push({ key, label, qty: Math.min(qty, L[0].s.n), want: qty, on: !o.opt, dep: o.dep || null, why: o.why || '', options: L.slice(0, 12).map(x => ({ ref: x.g.ref, name: x.g.name, free: x.s.n, passive: x.g.x.has('passive'), doubt: DOUBT.test(x.g.desc) })) });
  };
  if (sound) {
    const studio = g => /nahfeld|studiomonitor|studio und misch/i.test(g.desc) ? 1 : 0, spk = g => g.role === 'speaker';
    need('top', 'Boxen', 2, g => spk(g) && !g.x.has('sub'), g => studio(g) * 4 + (g.x.has('passive') ? 1 : 0), { pair: true, why: 'links und rechts' });
    if (T.has('music') || T.has('band')) need('sub', 'Subwoofer', 2, g => spk(g) && g.x.has('sub'), g => (g.x.has('passive') ? 1 : 0), { why: 'für Musik mit Bass', soft: true });
    need('amp', 'Endstufe', 1, g => g.role === 'amp', () => 0, { dep: 'passive', why: 'für passive Boxen' });
    need('mixer', 'Mischpult', 1, g => g.role === 'mixer', T.has('band') ? g => -channels(g) : g => (channels(g) || 99), { why: T.has('band') ? 'möglichst viele Eingänge für die Band' : '' });
    const vocal = g => /gesang|sprach/i.test(g.desc) || /SM ?58|Beta ?58|\be ?8[1-4]5\b/i.test(g.name), big = g => /großmembran/i.test(g.desc) ? 2 : 0, mv = T.has('band') ? 3 : T.has('voice') ? 2 : 0;
    if (mv) need('vocal', 'Gesangs- und Sprachmikrofone', mv, g => (g.role === 'mic' || (g.role === 'rx' && !/\bmini\b|kamera/i.test(g.name + g.desc))), g => (vocal(g) ? 0 : 1) + big(g) + (/instrument|bassdrum/i.test(g.desc) ? 1 : 0));
    if (T.has('band')) need('inst', 'Instrumentenmikrofone', 4, g => g.role === 'mic' && !/SM ?58|Beta ?58/i.test(g.name), g => big(g));
    if (mv) need('stand', 'Mikrofonstative', T.has('band') ? 6 : mv, g => /mikrofon.{0,3}st[aä]nd|mikrofonstativ|mikrofonständer|galgenstativ|tischstativ/i.test(g.name) && !/monitor/i.test(g.name));
    if (T.has('music')) need('player', 'Zuspieler für die Musik', 1, g => g.role === 'player', g => (/laptop|notebook|mac ?book/i.test(g.name) ? 0 : 1));
    if (T.has('music') || T.has('band')) need('di', 'DI-Box', T.has('band') ? 2 : 1, g => g.role === 'di', () => 0, { opt: !T.has('band'), why: 'gegen Brummen bei Laptop und Instrument' });
    need('polestand', 'Boxenstative', 2, g => /(box|lautsprecher|speaker).{0,14}st(ativ|änder)|distanzstange|hochständer/i.test(`${g.name} ${g.desc.split('.')[0]}`) && !g.x.size && !/monitor|nahfeld/i.test(g.name + g.desc));
  }
  if (T.has('light')) {
    const L = S.groups.filter(g => g.role === 'light').map(g => ({ g, s: S.load(g) })).filter(x => x.s.n > 0).sort((a, b) => b.g.x.has('moving') - a.g.x.has('moving') || b.s.n - a.s.n);
    if (!L.length) gaps.push({ key: 'light', label: 'Scheinwerfer', qty: 1, dep: null, owned: S.groups.some(g => g.role === 'light'), text: '' });
    L.slice(0, 12).forEach((x, i) => out.push({ key: 'light:' + x.g.ref, label: x.g.x.has('moving') ? 'Moving Heads' : 'Licht', qty: x.s.n, want: x.s.n, on: i < 3, dep: null, why: '', options: [{ ref: x.g.ref, name: x.g.name, free: x.s.n, passive: false, doubt: DOUBT.test(x.g.desc) }] }));
    if (L.length) need('dmx', 'Lichtpult oder DMX-Interface', 1, g => g.role === 'dmx', () => 0, { gap: 'Ohne Steuerung laufen die Lampen nur im Automatik- oder Musikprogramm.' });
  }
  if (T.has('video')) { need('camera', 'Kamera', 1, g => g.role === 'camera' && g.x.has('camera')); need('tripod', 'Kamerastativ', 1, g => /stativ|tripod/i.test(g.name) && !/mikrofon|monitor|box|lautsprecher|licht/i.test(g.name) && !/ton|licht/i.test(g.cat), () => 0, { opt: true }); }
  return { needs: out, gaps: gaps.filter(g => !g.dep) , ampGap: gaps.some(g => g.key === 'amp') };
}

function modules(d) {
  const T = new Set(d.tech), O = new Set(d.on), sound = T.has('voice') || T.has('music') || T.has('band'), out = [], add = (key, why, on = true) => { const m = MODULES.find(x => x.key === key); if (m && !out.some(x => x.key === key)) out.push({ key, name: m.name, why, on }); };
  add('equipment', 'Packliste'); add('tasks', 'Wer macht was bis wann'); add('files', 'Unterlagen an einer Stelle'); add('notes', 'Absprachen und Links');
  if (O.has('public') || O.has('tent') || O.has('street') || (d.visitors || 0) > 200) add('safety', 'Öffentlich, Aufbauten oder viele Gäste: Unterlagen und Personenzahl');
  if (sound || T.has('light')) { add('signal', 'Zeigt, was wo eingesteckt wird'); add('power', 'Reicht der Strom vor Ort?'); }
  if (T.has('band')) { add('patch', 'Eingänge und Linecheck für die Band'); add('advancing', 'Die Band trägt ihre Technik selbst ein', false); }
  if (d.place === 'open' || d.place === 'tent' || O.has('street') || O.has('tent')) add('weather', 'Draußen: Wind und Warnungen im Blick');
  if (O.has('public')) add('live', 'Tagebuch am Veranstaltungstag');
  if (d.kind === 'vortrag') add('timer', 'Restzeit für Redner auf der Bühne');
  if (d.helpers) add('event', 'Schichten, Helfer sagen per Link zu'); if (d.client) add('docs', 'Angebot und Rechnung zum Projekt');
  if (T.has('light') && (d.place !== 'other')) add('plans', 'Bühne und Licht zeichnen', false); return out;
}
// Zeiten sind Anhaltspunkte; alles vor dem Einlass ist intern
function run(d) {
  if (!d.start || !d.from) return []; const T = new Set(d.tech), b = min(d.from), out = [], big = T.has('band') || T.has('light') || d.on.includes('tent'), add = (t, title, o = {}) => out.push({ t_from: tm(((t % 1440) + 1440) % 1440), t_to: o.to || null, title, internal: o.internal ? 1 : 0 });
  const up = b - (big ? 300 : 180); if (T.size) { const s = Math.max(up, 360); if (s <= b - 60) add(s, 'Aufbau', { internal: true }); } if (T.has('band') && b - 120 >= 420) add(b - 120, 'Soundcheck', { internal: true }); else if ((T.has('voice') || T.has('music')) && b - 60 >= 420) add(b - 75, 'Technik testen', { internal: true });
  if (d.on.includes('public') || ['konzert', 'vortrag', 'party'].includes(d.kind)) { const e = b - (d.kind === 'vortrag' ? 30 : 60); if (e >= 300) add(e, 'Einlass'); } add(b, 'Beginn', {}); if (d.to) { add(min(d.to), 'Ende'); if (T.size) add(min(d.to) + 15, 'Abbau', { internal: true }); } return out;
}
function plan(db, d) {
  const N = needs(db, d), chk = d.place && d.visitors ? safety.check({ place: d.place, visitors: d.visitors, on: d.on, areas: [], exits: [], docs: {} }, { fits: 0 }) : null, on = chk ? chk.on : d.on, tk = d.start ? tasks.suggest(d.start, on).map(t => ({ ...t, on: true, late: t.due < today() })) : [];
  let st = []; try { st = db.prepare('SELECT id, name, note, rows FROM item_sets ORDER BY name COLLATE NOCASE').all().map(s => ({ id: s.id, name: s.name, note: s.note || '', n: JSON.parse(s.rows).reduce((a, r) => a + (r.qty || 1), 0) })); } catch (e) { /* noch keine Sets */ }
  return { input: d, modules: modules(d), needs: N.needs, gaps: N.gaps, ampGap: N.ampGap, sets: st, tasks: tk, run: run(d), level: chk ? { title: chk.title, law: chk.law, early: chk.early } : null };
}

function register(app, { getDb, logger }) {
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Assistent] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  app.get('/api/assistant', wrap((req, res) => res.json({ kinds: KINDS, tech: TECH, on: ON, places: PLACES })));
  app.post('/api/assistant/plan', wrap((req, res, db) => res.json(plan(db, read(req.body || {})))));
  app.post('/api/assistant/create', wrap((req, res, db) => {   // rechnet neu und nimmt nur, was auch vorgeschlagen war
    const b = req.body || {}, d = read(b), uid = req.user.userId || req.user.id, A = v => (Array.isArray(v) ? v : []); if (!d.name) throw err('Bitte dem Projekt einen Namen geben.'); const P = plan(db, d), S = stock(db, d), id = crypto.randomUUID(), now = new Date().toISOString(), left = []; let packed = 0;
    db.transaction(() => {
      db.prepare("INSERT INTO projects (id, name, description, start_date, end_date, status) VALUES (?, ?, '', ?, ?, 'active')").run(id, d.name, d.start || null, d.end || null);
      const M = new Set(A(b.modules)); P.modules.filter(m => M.has(m.key)).forEach(m => app.bookModule(id, m.key, uid));
      const put = (item, kase, qty) => { db.prepare("INSERT INTO project_items (id, project_id, item_id, case_id, return_status, qty) VALUES (?, ?, ?, ?, 'pending', ?)").run(crypto.randomUUID(), id, item, kase, qty); packed++; };
      if (M.has('equipment')) {
        const sum = new Map(); A(b.picks).slice(0, 60).filter(Boolean).forEach(p => { const n = P.needs.find(x => x.key === p.key), o = n && n.options.find(x => x.ref === p.ref), q = Math.max(1, Math.min(999, parseInt(p.qty, 10) || 1)); if (o) sum.set(o.ref, (sum.get(o.ref) || 0) + q); });
        sum.forEach((q, ref) => { const g = S.groups.find(x => x.ref === ref), s = S.load(g); if (g.bulk) { const n = Math.min(q, s.n); if (n) put(g.item.id, null, n); if (n < q) left.push(`${q - n}× ${g.name}`); } else { s.ids.slice(0, q).forEach(i => put(i, null, 1)); if (s.ids.length < q) left.push(`${q - s.ids.length}× ${g.name}`); } });
        const want = A(b.sets).filter(x => P.sets.some(s => s.id === x)); if (want.length) { const r = sets.resolve(db, id, want.map(x => ({ id: x, n: 1 })), [], []); r.items.forEach(x => { if (x.item_id && x.more) { const o = db.prepare('SELECT id FROM project_items WHERE project_id = ? AND item_id = ?').get(id, x.item_id); if (o) db.prepare('UPDATE project_items SET qty = COALESCE(qty, 1) + ? WHERE id = ?').run(x.qty, o.id); else put(x.item_id, null, x.qty); } else put(x.item_id || null, x.case_id || null, 1); }); r.missing.forEach(m => left.push(`${m.qty}× ${m.name}`)); r.free.forEach(f => db.prepare("INSERT INTO project_entries (id, project_id, kind, title, qty) VALUES (?, ?, 'material', ?, ?)").run(crypto.randomUUID(), id, f.name, f.qty)); }
      }
      if (M.has('tasks')) {
        const K = new Set(A(b.tasks)), t = (title, note, due, rule, law) => db.prepare('INSERT INTO project_tasks (id, project_id, title, note, due, rule, law, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), id, title, note || null, due, rule || null, law || null, uid, now); P.tasks.filter(x => K.has(x.key)).forEach(x => t(x.title, x.note, x.due, x.key, x.law));
        const G = new Set(A(b.gaps)), due = d.start ? [addDays(d.start, -14), today()].sort().pop() : null; [...P.gaps, ...(P.ampGap ? [{ key: 'amp', label: 'Endstufe', qty: 1, text: 'Passive Boxen brauchen eine.' }] : [])].filter(g => G.has(g.key)).forEach(g => t(`${g.qty > 1 ? g.qty + '× ' : ''}${g.label} besorgen oder leihen`, g.text, due && due > d.start ? d.start : due));
      }
      const R = new Set(A(b.run).map(Number)); P.run.forEach((r, i) => { if (R.has(i)) db.prepare('INSERT INTO schedule_items (id, project_id, day, t_from, t_to, title, internal) VALUES (?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), id, d.start, r.t_from, r.t_to, r.title, r.internal); });
      if (M.has('safety') && (d.place || d.visitors || d.on.length)) db.prepare('INSERT OR REPLACE INTO project_safety (project_id, data, updated_at) VALUES (?, ?, ?)').run(id, JSON.stringify({ place: d.place, visitors: d.visitors, on: d.on }), now);
    })();
    logger.info(`Projekt mit Assistent angelegt: ${d.name}`); res.json({ id, name: d.name, packed, left });
  }));
}
module.exports = { register, plan, read };
