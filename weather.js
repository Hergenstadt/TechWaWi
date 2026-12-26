// ═══════════════════════════════════════════════════════════════════════════════
// Wetter und Wind je Projekt (seit 3.411.18). Vorhersage und amtliche Warnungen vom DWD über Bright Sky (kein Schlüssel nötig).
// Grenzwerte trägt der Nutzer aus Prüfbuch oder Statik ein, das Programm erfindet keine. Der schwächste Aufbau bestimmt die Stufen.
// Übertragen werden nur gerundete Koordinaten des Veranstaltungsorts und der Zeitraum.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'); const { addDays, today, de } = require('./checks');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const HORIZON = 9; // so viele Tage voraus liefert der DWD brauchbare Stundenwerte
const base = () => process.env.WEATHER_API || 'https://api.brightsky.dev';
const STAGES = [
  { pct: 70, name: 'Beobachten', text: 'Wind laufend messen, Team informieren, lose Teile sichern.' },
  { pct: 85, name: 'Vorbereiten', text: 'Arbeiten in der Höhe beenden, Räumung und Maßnahmen aus dem Prüfbuch vorbereiten.' },
  { pct: 95, name: 'Räumen', text: 'Betrieb einstellen, Bereich räumen, Aufbau nach Prüfbuch sichern.' }
];
const J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
function cfg(db, pid) {
  const r = db.prepare('SELECT * FROM project_weather WHERE project_id = ?').get(pid) || {}, parts = J(r.parts, []), t = J(r.texts, []);
  const weak = parts.filter(p => p.kmh > 0).sort((a, b) => a.kmh - b.kmh)[0] || null;
  return { place: r.place || '', lat: r.lat == null ? null : r.lat, lon: r.lon == null ? null : r.lon, watch: r.watch || '', deputy: r.deputy || '', signal: r.signal || '', shelter: r.shelter || '', parts, weak, stages: STAGES.map((s, i) => ({ ...s, text: t[i] || s.text, kmh: weak ? Math.floor(weak.kmh * s.pct / 100) : null })) };
}
const levelOf = (c, kmh) => kmh == null || !c.weak ? 0 : c.stages.filter(s => kmh >= s.kmh).length;
function daysOf(db, p) {
  const S = new Set(db.prepare('SELECT DISTINCT date d FROM events WHERE project_id = ? AND date IS NOT NULL').all(p.id).map(r => r.d));
  if (p.start_date) for (let d = p.start_date, n = 0; d <= (p.end_date || p.start_date) && n < 21; d = addDays(d, 1), n++) S.add(d);
  return [...S].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
}
const windowOf = days => { const t = today(), L = days.filter(d => d >= t && d <= addDays(t, HORIZON)); return L.length ? L : null; };
const keyOf = c => `${c.lat.toFixed(2)},${c.lon.toFixed(2)}`;
async function getJson(url) {
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'TechWaWi' } }); } catch (e) { throw err('Der Wetterdienst ist nicht erreichbar.', 502); }
  if (r.status === 404) return null; if (!r.ok) throw err(`Der Wetterdienst antwortet mit Fehler ${r.status}.`, 502);
  try { return await r.json(); } catch (e) { throw err('Der Wetterdienst liefert unlesbare Daten.', 502); }
}
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
async function load(db, c) {
  const t = today(), q = `lat=${c.lat.toFixed(2)}&lon=${c.lon.toFixed(2)}&tz=Europe%2FBerlin`;
  const [w, a] = await Promise.all([getJson(`${base()}/weather?${q}&date=${t}&last_date=${addDays(t, HORIZON + 1)}`), getJson(`${base()}/alerts?${q}`)]);
  const src = new Map(((w || {}).sources || []).map(s => [s.id, s]));
  const hours = ((w || {}).weather || []).filter(h => typeof h.timestamp === 'string').map(h => ({ t: h.timestamp.slice(0, 16), gust: num(h.wind_gust_speed), wind: num(h.wind_speed), rain: num(h.precipitation), prob: num(h.precipitation_probability), temp: num(h.temperature), cond: h.condition || null }));
  const s0 = ((w || {}).weather || []).map(h => src.get(h.source_id)).filter(Boolean).pop();
  const alerts = ((a || {}).alerts || []).filter(x => x.status !== 'test').map(x => ({ id: String(x.alert_id || x.id), event: cut(x.event_de || x.event_en, 80), head: cut(x.headline_de || x.headline_en, 200), text: cut(x.description_de, 1200), severity: x.severity || null, from: x.onset || x.effective || null, to: x.expires || null }));
  const data = { hours, alerts, station: s0 ? { name: cut(s0.station_name, 80), km: s0.distance == null ? null : Math.round(s0.distance / 100) / 10 } : null, area: ((a || {}).location || {}).name || null };
  db.prepare('INSERT OR REPLACE INTO weather_cache (k, data, at) VALUES (?, ?, ?)').run(keyOf(c), JSON.stringify(data), Date.now()); return { ...data, at: Date.now() };
}
const cached = (db, c) => { if (c.lat == null) return null; const r = db.prepare('SELECT * FROM weather_cache WHERE k = ?').get(keyOf(c)); return r ? { ...J(r.data, {}), at: r.at } : null; };
// Tageswerte: höchste Böe samt Uhrzeit. Fehlt die Böe in einer Stunde, zählt sie als Lücke, nicht als windstill.
function perDay(c, f, days) {
  return days.map(d => {
    const H = f.hours.filter(h => h.t.slice(0, 10) === d), G = H.filter(h => h.gust != null), m = G.reduce((a, h) => !a || h.gust > a.gust ? h : a, null), first = c.weak ? G.find(h => levelOf(c, h.gust) > 0) : null, r = H.filter(h => h.rain != null), T = H.filter(h => h.temp != null).map(h => h.temp), P = H.filter(h => h.prob != null).map(h => h.prob);
    return { day: d, n: H.length, gaps: H.length - G.length, gust: m ? Math.round(m.gust) : null, at: m ? m.t.slice(11) : null, level: m ? levelOf(c, m.gust) : 0, over: !!(m && c.weak && m.gust >= c.weak.kmh), first: first ? first.t.slice(11) : null, rain: r.length ? Math.round(r.reduce((a, h) => a + h.rain, 0) * 10) / 10 : null, prob: P.length ? Math.max(...P) : null, min: T.length ? Math.round(Math.min(...T)) : null, max: T.length ? Math.round(Math.max(...T)) : null, storm: H.some(h => h.cond === 'thunderstorm'),
      hours: H.map(h => ({ h: h.t.slice(11), gust: h.gust == null ? null : Math.round(h.gust), wind: h.wind == null ? null : Math.round(h.wind), rain: h.rain, prob: h.prob, level: levelOf(c, h.gust) })) };
  });
}
const activeAlerts = f => (f.alerts || []).filter(a => !a.to || Date.parse(a.to) > Date.now());
const P = db => db.prepare(`SELECT p.id, p.name, p.start_date, p.end_date FROM projects p JOIN project_weather w ON w.project_id = p.id JOIN project_modules m ON m.project_id = p.id AND m.module = 'weather' AND COALESCE(m.removed, 0) = 0 WHERE p.deleted_at IS NULL AND p.status = 'active' AND w.lat IS NOT NULL`).all();
// Für Erinnerung und „Mein Tag“: nur aus dem Zwischenspeicher, höchstens sechs Stunden alt
function short(db, p, day) { const c = cfg(db, p.id), f = cached(db, c); if (!f || Date.now() - f.at > 6 * 3600e3) return null; const d = perDay(c, f, [day])[0]; return d.gust == null && !activeAlerts(f).length ? null : { ...d, hours: undefined, stage: d.level ? c.stages[d.level - 1].name : null, weak: c.weak, alerts: activeAlerts(f).map(a => a.event) }; }
function warnings(db) {
  const t = today(), out = [];
  P(db).forEach(p => {
    const c = cfg(db, p.id), days = daysOf(db, p).filter(d => d >= t && d <= addDays(t, 3)), f = cached(db, c); if (!days.length || !f || Date.now() - f.at > 6 * 3600e3) return;
    const href = '/weather.html?project=' + p.id;
    perDay(c, f, days).filter(d => d.level).forEach(d => out.push({ key: `wind:${p.id}:${d.day}:${d.level}`, text: `${p.name}: Böen bis ${d.gust} km/h am ${de(d.day)}`, sub: `Stufe „${c.stages[d.level - 1].name}“ ab ${d.first} Uhr, Grenze ${c.weak.name} ${c.weak.kmh} km/h`, href }));
    activeAlerts(f).filter(a => { const x = String(a.from || '').slice(0, 10), y = String(a.to || a.from || '').slice(0, 10); return days.some(d => d >= x && d <= y); }).forEach(a => out.push({ key: `dwd:${p.id}:${a.event}:${String(a.from).slice(0, 10)}`, text: `${p.name}: Warnung ${a.event}`, sub: a.head, href }));
  });
  return out;
}
function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS project_weather (project_id TEXT PRIMARY KEY, place TEXT, lat REAL, lon REAL, parts TEXT, texts TEXT, watch TEXT, deputy TEXT, signal TEXT, shelter TEXT);
    CREATE TABLE IF NOT EXISTS weather_cache (k TEXT PRIMARY KEY, data TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS wind_log (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, at TEXT NOT NULL, kmh REAL NOT NULL, level INTEGER NOT NULL DEFAULT 0, stage TEXT, place TEXT, note TEXT, user_name TEXT); CREATE INDEX IF NOT EXISTS idx_wind_log ON wind_log(project_id, at);`);
  const wrap = fn => async (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name, start_date, end_date FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); await fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Wetter] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const kmh = (v, u) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); if (!(n >= 0)) return null; const k = Math.round((u === 'ms' ? n * 3.6 : n) * 10) / 10; return k <= 400 ? k : null; };
  async function view(db, p, force) {
    const c = cfg(db, p.id), days = daysOf(db, p), win = windowOf(days), out = { project: p, cfg: c, days, horizon: HORIZON, fc: null, error: null, log: db.prepare('SELECT * FROM wind_log WHERE project_id = ? ORDER BY at DESC LIMIT 200').all(p.id) };
    if (c.lat == null || !win) { out.first = days.find(d => d >= today()) || null; return out; }
    let f = cached(db, c); if (!f || Date.now() - f.at > (force ? 5 : 45) * 60000) { try { f = await load(db, c); } catch (e) { if (!e.status) throw e; out.error = e.message; } }
    if (f) out.fc = { at: new Date(f.at).toISOString(), station: f.station, area: f.area, alerts: activeAlerts(f), days: perDay(c, f, win).filter(d => d.n) }; return out;
  }
  app.get('/api/projects/:id/weather', wrap(async (req, res, db, p) => res.json(await view(db, p, req.query.fresh === '1'))));
  app.put('/api/projects/:id/weather', wrap(async (req, res, db, p) => {
    const b = req.body || {}, la = b.lat == null || b.lat === '' ? null : +b.lat, lo = b.lon == null || b.lon === '' ? null : +b.lon; if ((la == null) !== (lo == null) || (la != null && !(Math.abs(la) <= 90 && Math.abs(lo) <= 180))) throw err('Ungültiger Ort');
    const parts = (Array.isArray(b.parts) ? b.parts : []).slice(0, 20).map(x => ({ name: cut(x.name, 80), kmh: kmh(x.value, x.unit), src: cut(x.src, 80) })).filter(x => x.name || x.kmh); if (parts.some(x => !x.name || !(x.kmh > 0))) throw err('Bitte je Aufbau einen Namen und den zulässigen Wind eintragen.');
    db.prepare('INSERT OR REPLACE INTO project_weather (project_id, place, lat, lon, parts, texts, watch, deputy, signal, shelter) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(p.id, cut(b.place, 200) || null, la, lo, JSON.stringify(parts), JSON.stringify(STAGES.map((_, i) => cut((b.texts || [])[i], 400))), cut(b.watch, 120) || null, cut(b.deputy, 120) || null, cut(b.signal, 200) || null, cut(b.shelter, 200) || null); res.json(await view(db, p));
  }));
  app.post('/api/projects/:id/weather/log', wrap(async (req, res, db, p) => {
    const b = req.body || {}, v = kmh(b.value, b.unit), c = cfg(db, p.id); if (v == null) throw err('Bitte einen Messwert eintragen.'); const l = levelOf(c, v);
    db.prepare('INSERT INTO wind_log (id, project_id, at, kmh, level, stage, place, note, user_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), p.id, new Date().toISOString(), v, l, l ? c.stages[l - 1].name : null, cut(b.place, 80) || null, cut(b.note, 300) || null, req.user.name || ''); res.json({ level: l, stage: l ? c.stages[l - 1] : null, over: !!(c.weak && v >= c.weak.kmh), ...(await view(db, p)) });
  }));
  app.delete('/api/projects/:id/weather/log/:lid', wrap(async (req, res, db, p) => { db.prepare('DELETE FROM wind_log WHERE id = ? AND project_id = ?').run(req.params.lid, p.id); res.json(await view(db, p)); }));
  // Im Hintergrund nachladen, damit Erinnerungsmail und „Mein Tag“ aktuelle Werte haben
  let busy = false; async function refresh() { if (busy) return; busy = true; try { const db = getDb(), t = today(); for (const p of P(db)) { const c = cfg(db, p.id), f = cached(db, c); if (!daysOf(db, p).some(d => d >= t && d <= addDays(t, 3)) || (f && Date.now() - f.at < 50 * 60000)) continue; try { await load(db, c); } catch (e) { logger.warn ? logger.warn('[Wetter] ' + e.message) : logger.info('[Wetter] ' + e.message); break; } } db.prepare('DELETE FROM weather_cache WHERE at < ?').run(Date.now() - 14 * 864e5); } catch (e) { logger.error('[Wetter] Nachladen', e); } finally { busy = false; } }
  setTimeout(refresh, 20000).unref(); setInterval(refresh, 30 * 60000).unref();
}
module.exports = { register, warnings, short, cfg, levelOf };
