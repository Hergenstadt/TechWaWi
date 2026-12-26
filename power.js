// ═══════════════════════════════════════════════════════════════════════════════
// Strom-Schnellcheck (seit 3.411.19): Watt aus der Packliste, Verteilung auf Anschlüsse und Phasen, Vorschlag für den kleinsten Anschluss.
// Grobe Planung mit 230 V und cos φ = 1. Fehlende Angaben werden gezählt und nie als null gerechnet.
// ═══════════════════════════════════════════════════════════════════════════════
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
// soft = Dauerlast, bis zu der die Ampel grün bleibt. Schuko: 10 A Dauerlast als übliche Praxisgrenze, CEE: 80 %.
const FEEDS = { schuko: { name: 'Schuko 16 A', ph: 1, amp: 16, soft: 2300 }, cee16: { name: 'CEE 16 A', ph: 3, amp: 16 }, cee32: { name: 'CEE 32 A', ph: 3, amp: 32 }, cee63: { name: 'CEE 63 A', ph: 3, amp: 63 }, cee125: { name: 'CEE 125 A', ph: 3, amp: 125 } };
const cap = f => f.amp * 230, soft = f => f.soft || cap(f) * 0.8;
const wattOf = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); if (!Number.isFinite(n) || n < 0 || n > 200000) throw err('Bitte die Leistung in Watt angeben.'); return Math.round(n); };
// Nur Angaben zur Aufnahme zählen. „Leistung 1000 W“ ist bei Lautsprechern und Endstufen die Abgabe und wird nicht übernommen.
const LABEL = /leistungsaufnahme|stromverbrauch|energieverbrauch|max\.?\s*verbrauch|power consumption|anschlussleistung/i;
function parseWatts(s) { let best = null; for (const m of String(s || '').matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(kW|kVA|W|VA|Watt)(?![\wh])/gi)) { const raw = /^\d{1,3}(\.\d{3})+$/.test(m[1]) ? m[1].replace(/\./g, '') : m[1].replace(',', '.'), n = parseFloat(raw) * (/^k/i.test(m[2]) ? 1000 : 1); if (n > 0 && n < 200000 && (best == null || n > best)) best = n; } return best == null ? null : Math.round(best); }
function specWatts(json) {
  const j = J(json, null); let hit = null;
  const take = (l, v) => { if (typeof l === 'string' && LABEL.test(l) && !/standby|bereitschaft/i.test(l) && v != null && typeof v !== 'object') { const w = parseWatts(/^\s*[\d.,]+\s*$/.test(String(v)) && /\(W\)|in Watt/i.test(l) ? v + ' W' : v); if (w && (hit == null || w > hit)) hit = w; } };
  const walk = x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { if (x.length === 2) take(x[0], x[1]); return x.forEach(walk); } take(x.label || x.name || x.key, x.value); for (const [k, v] of Object.entries(x)) { if (typeof v === 'object') walk(v); else take(k, v); } };
  walk(j); return hit;
}
const NONE = /stativ|travers|truss|kabel|koffer|tasche|mikrofon|mikro\b|klemme|haken|schelle|safety|podest|bühnenelement|molton|tisch|leiter|adapter|gaffa|objektiv|akku/i;
const cfgOf = (db, pid) => { const r = db.prepare('SELECT * FROM project_power WHERE project_id = ?').get(pid) || {}; return { feeds: J(r.feeds, []), extra: J(r.extra, []), pins: J(r.pins, {}), free: J(r.free, {}), factor: r.factor || 100 }; };

function loads(db, pid, c) {
  const fx = new Map(); try { db.prepare('SELECT manufacturer, model, watts FROM light_fixtures WHERE watts > 0').all().forEach(f => { fx.set(`${f.manufacturer || ''} ${f.model}`.trim().toLowerCase(), f.watts); }); } catch (e) { /* keine Leuchtendatenbank */ }
  const M = new Map(), add = (i, n, inCase) => {
    const key = i.product_id ? 'p:' + i.product_id : 'i:' + i.id; let r = M.get(key);
    if (!r) { const sw = i.watts == null ? specWatts(i.specs_json) : null, fw = i.watts == null && !sw ? fx.get(`${i.manufacturer || ''} ${i.model || ''}`.trim().toLowerCase()) || fx.get(String(i.name).trim().toLowerCase()) || null : null;
      const w = i.watts != null ? i.watts : sw || fw; r = { key, id: i.id, name: i.name, n: 0, cases: new Set(), watts: w == null ? null : Math.round(w), src: i.watts != null ? 'own' : sw ? 'spec' : fw ? 'light' : null, none: i.watts == null && !sw && !fw && NONE.test(`${i.cat || ''} ${i.name}`) }; M.set(key, r); }
    r.n += n; if (inCase) r.cases.add(inCase);
  };
  const F = 'i.id, i.name, i.product_id, i.watts, i.specs_json, i.manufacturer, i.model, cat.name AS cat', seen = new Set();
  const PI = db.prepare(`SELECT pi.qty, pi.item_id, pi.case_id, i.bulk, c.name AS cname, ${F} FROM project_items pi LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id LEFT JOIN categories cat ON cat.id = i.category_id WHERE pi.project_id = ?`).all(pid);
  PI.filter(r => r.item_id && r.id).forEach(r => { seen.add(r.id); add(r, r.bulk ? r.qty || 1 : 1); });
  PI.filter(r => !r.item_id && r.case_id && r.cname != null).forEach(r => { // Inhalt von Cases; einzeln aufgeführte Geräte nicht doppelt zählen
    db.prepare(`SELECT ${F} FROM items i LEFT JOIN categories cat ON cat.id = i.category_id WHERE i.case_id = ? AND i.deleted_at IS NULL AND COALESCE(i.bulk, 0) = 0`).all(r.case_id).forEach(i => { if (!seen.has(i.id)) { seen.add(i.id); add(i, 1, r.cname); } });
    db.prepare(`SELECT cb.qty, ${F} FROM case_bulk cb JOIN items i ON i.id = cb.item_id LEFT JOIN categories cat ON cat.id = i.category_id WHERE cb.case_id = ? AND i.deleted_at IS NULL`).all(r.case_id).forEach(i => add(i, i.qty, r.cname));
  });
  db.prepare("SELECT title, COALESCE(SUM(MAX(COALESCE(qty, 1), 1)), 1) n FROM project_entries WHERE project_id = ? AND kind = 'material' GROUP BY LOWER(title)").all(pid).forEach(e => { const k = 't:' + e.title.toLowerCase(), w = c.free[k]; M.set(k, { key: k, name: e.title, n: e.n, cases: new Set(), watts: w == null ? null : w, src: w == null ? null : 'own', none: w == null && NONE.test(e.title) }); });
  c.extra.forEach((x, i) => M.set('x:' + i, { key: 'x:' + i, name: x.name, n: x.n, cases: new Set(), watts: x.w, src: 'extra', none: false }));
  return [...M.values()].map(r => ({ ...r, cases: [...r.cases].slice(0, 5) })).sort((a, b) => (b.watts || 0) * b.n - (a.watts || 0) * a.n || a.name.localeCompare(b.name, 'de'));
}
// Größte Geräte zuerst, jeweils auf die am wenigsten ausgelastete Phase. Zu groß für eine Phase: gleichmäßig auf eine CEE-Dose (als Drehstromgerät angenommen).
function distribute(L, feeds, factor, pins = {}) {
  const C = []; feeds.forEach(f => { const t = FEEDS[f.type]; for (let k = 0; k < f.qty; k++) C.push({ feed: f.type, name: t.name + (f.qty > 1 ? ` Nr. ${k + 1}` : ''), t, phases: Array.from({ length: t.ph }, () => ({ w: 0, items: new Map() })) }); });
  const units = [], split = new Set(), lost = [];
  L.filter(r => r.watts > 0).forEach(r => { const g = Math.max(1, Math.ceil(r.n / 200)); for (let left = r.n; left > 0; left -= g) units.push({ r, w: r.watts * Math.min(g, left) * factor / 100, one: r.watts, n: Math.min(g, left) }); });
  units.sort((a, b) => b.w - a.w).forEach(u => {
    const pin = pins[u.r.key], T = pin && C.some(c => c.feed === pin) ? C.filter(c => c.feed === pin) : C, put = (p, w) => { p.w += w; const o = p.items.get(u.r.key) || { name: u.r.name, n: 0 }; o.n += u.n; p.items.set(u.r.key, o); };
    let best = null; T.forEach(c => { if (u.one <= cap(c.t)) c.phases.forEach(p => { const s = (p.w + u.w) / soft(c.t) + (p.w + u.w > cap(c.t) ? 1000 : 0); if (!best || s < best.s - 1e-9) best = { s, p }; }); });
    if (best) return put(best.p, u.w);
    let b3 = null; T.filter(c => c.t.ph === 3 && u.one / 3 <= cap(c.t)).forEach(c => { const s = Math.max(...c.phases.map(p => p.w + u.w / 3)) / soft(c.t); if (!b3 || s < b3.s) b3 = { s, c }; });
    if (b3) { split.add(u.r.name); return b3.c.phases.forEach(p => put(p, u.w / 3)); }
    lost.push(u.r.name);
  });
  const circuits = C.map(c => ({ feed: c.feed, name: c.name, amp: c.t.amp, phases: c.phases.map(p => ({ w: Math.round(p.w), a: Math.round(p.w / 23) / 10, pct: Math.round(p.w / cap(c.t) * 100), level: p.w > cap(c.t) + 0.5 ? 2 : p.w > soft(c.t) + 0.5 ? 1 : 0, items: [...p.items.values()].map(o => ({ name: o.name, n: Math.round(o.n * 10) / 10 })) })) }));
  return { circuits, split: [...split], lost: [...new Set(lost)], level: lost.length ? 2 : Math.max(0, ...circuits.flatMap(c => c.phases.map(p => p.level))) };
}
const recommend = (L, factor) => { if (!L.some(r => r.watts > 0)) return null; for (const f of [['schuko', 1], ['schuko', 2], ['schuko', 3], ['cee16', 1], ['cee32', 1], ['cee63', 1], ['cee125', 1]]) if (distribute(L, [{ type: f[0], qty: f[1] }], factor).level === 0) return { type: f[0], qty: f[1], name: (f[1] > 1 ? f[1] + ' × ' : '') + FEEDS[f[0]].name }; return { type: null, name: 'mehr als eine CEE 125 A' }; };
function view(db, p) {
  const c = cfgOf(db, p.id), L = loads(db, p.id, c), W = L.reduce((a, r) => a + (r.watts || 0) * r.n, 0), sum = Math.round(W * c.factor / 100), open = L.filter(r => r.watts == null && !r.none);
  return { project: { id: p.id, name: p.name }, cfg: c, rows: L, types: Object.entries(FEEDS).map(([k, f]) => ({ key: k, name: f.name, w: cap(f) * f.ph })), total: W, sum, open: open.reduce((a, r) => a + r.n, 0), maybe: L.filter(r => r.none).reduce((a, r) => a + r.n, 0), best: recommend(L, c.factor), plan: c.feeds.length ? distribute(L, c.feeds, c.factor, c.pins) : null, kva: sum ? Math.ceil(sum / 0.8 * 1.25 / 1000) : 0 };
}
function register(app, { getDb, logger }) {
  const d0 = getDb(); try { d0.exec('ALTER TABLE items ADD COLUMN watts REAL'); } catch (e) { /* schon da */ }
  d0.exec('CREATE TABLE IF NOT EXISTS project_power (project_id TEXT PRIMARY KEY, feeds TEXT, extra TEXT, pins TEXT, free TEXT, factor INTEGER)');
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Strom] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const store = (db, pid, c) => db.prepare('INSERT OR REPLACE INTO project_power (project_id, feeds, extra, pins, free, factor) VALUES (?, ?, ?, ?, ?, ?)').run(pid, JSON.stringify(c.feeds), JSON.stringify(c.extra), JSON.stringify(c.pins), JSON.stringify(c.free), c.factor);
  app.get('/api/projects/:id/power', wrap((req, res, db, p) => res.json(view(db, p))));
  app.put('/api/projects/:id/power', wrap((req, res, db, p) => {
    const b = req.body || {}, c = cfgOf(db, p.id);
    if (b.feeds !== undefined) c.feeds = (Array.isArray(b.feeds) ? b.feeds : []).filter(f => f && FEEDS[f.type]).map(f => ({ type: f.type, qty: Math.max(0, Math.min(20, parseInt(f.qty, 10) || 0)) })).filter((f, i, A) => f.qty && A.findIndex(x => x.type === f.type) === i);
    if (b.extra !== undefined) c.extra = (Array.isArray(b.extra) ? b.extra : []).slice(0, 40).map(x => ({ name: cut(x.name, 80), w: wattOf(x.w), n: Math.max(1, Math.min(999, parseInt(x.n, 10) || 1)) })).map(x => { if (!x.name || !x.w) throw err('Bitte bei weiteren Verbrauchern Name und Watt eintragen.'); return x; });
    if (b.factor !== undefined) { const f = parseInt(b.factor, 10); if (!(f >= 30 && f <= 100)) throw err('Gleichzeitig laufen 30 bis 100 %.'); c.factor = f; }
    if (b.pin) { const k = cut(b.pin.key, 120); if (b.pin.feed && FEEDS[b.pin.feed]) c.pins[k] = b.pin.feed; else delete c.pins[k]; }
    if (b.extra !== undefined) Object.keys(c.pins).filter(k => k.startsWith('x:') && !c.extra[+k.slice(2)]).forEach(k => delete c.pins[k]);
    store(db, p.id, c); res.json(view(db, p));
  }));
  // Watt je Stück; gilt für alle Exemplare. 0 = braucht keinen Strom, leer = Angabe entfernen
  app.put('/api/projects/:id/power/watts', wrap((req, res, db, p) => {
    const b = req.body || {}, w = wattOf(b.watts), c = cfgOf(db, p.id), keys = (Array.isArray(b.keys) ? b.keys : [b.key]).map(String).slice(0, 300), L = new Map(loads(db, p.id, c).map(r => [r.key, r]));
    if (!keys.length || keys.some(k => !L.has(k) || k.startsWith('x:'))) throw err('Diese Position gibt es nicht mehr.', 404);
    db.transaction(() => keys.forEach(k => { if (k.startsWith('p:')) db.prepare('UPDATE items SET watts = ? WHERE product_id = ?').run(w, k.slice(2)); else if (k.startsWith('i:')) db.prepare('UPDATE items SET watts = ? WHERE id = ?').run(w, k.slice(2)); else if (w == null) delete c.free[k]; else c.free[k] = w; }))(); store(db, p.id, c); res.json(view(db, p));
  }));
}
module.exports = { register, parseWatts, specWatts, distribute, recommend, view };
