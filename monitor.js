// ═══════════════════════════════════════════════════════════════════════════════
// System-Monitor (seit 3.376): protokolliert Auslastung und Ereignisse im Hintergrund, nur für Admins.
// Leicht gehalten: ein Messpunkt alle 10 s (ein paar Mikrosekunden), eine Zeile pro Minute in die DB,
// Aufbewahrung 14 Tage. Die Auswertung („Insights“) läuft nur, wenn ein Admin die Seite offen hat.
// ═══════════════════════════════════════════════════════════════════════════════
const os = require('os');
const fs = require('fs');
const path = require('path');
const { monitorEventLoopDelay, PerformanceObserver } = require('perf_hooks');

const TICK = 10000, KEEP_DAYS = 14, LIVE_N = 180;
const DB_FILE = path.join(__dirname, 'data', 'wawi.db');
const VERSION = (() => { try { return require('./package.json').version; } catch (e) { return ''; } })();
const COLS = ['cpu', 'cpu_max', 'sys_cpu', 'load1', 'rss', 'rss_max', 'heap', 'sys_free', 'lag_mean', 'lag_p99', 'lag_max', 'gc_ms', 'req', 'err5', 'avg_ms', 'p95_ms', 'max_ms', 'inflight', 'db_bytes', 'wal_bytes'];

let db = null, logger = console, timer = null, started = false;
const loop = monitorEventLoopDelay({ resolution: 20 }); loop.enable();
let gcMs = 0;
const lagMs = (ns) => Math.max(0, (ns / 1e6 || 0) - 20); // das Histogramm enthält die 20 ms Timer-Auflösung als Grundwert
try { new PerformanceObserver(l => { for (const e of l.getEntries()) gcMs += e.duration; }).observe({ entryTypes: ['gc'] }); } catch (e) { /* GC-Messung optional */ }

// ── Zähler pro Messintervall ──
let w = { n: 0, e5: 0, sum: 0, max: 0, dur: [], inflight: 0, maxInflight: 0 };
const routes = new Map();            // seit der letzten Minute geänderte Routen
const slowSeen = new Map();          // Route → letzter Zeitpunkt eines Slow-Events
let lastCpu = process.cpuUsage(), lastT = Date.now(), lastCores = os.cpus().map(c => ({ ...c.times }));
const live = [];                     // letzte 30 Minuten, 10-s-Takt
let perCore = [], cur = {}, minuteBuf = [];
const cool = {};                     // Ereignis-Sperrzeiten

const norm = (u) => u.split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id').replace(/\/\d+(?=\/|$)/g, '/:n').replace(/\/[A-Za-z0-9_-]{16,}(?=\/|$)/g, '/:id').slice(0, 90);

function middleware(req, res, next) {
  if (!req.url.startsWith('/api/')) return next();
  const t0 = process.hrtime.bigint(); w.inflight++; if (w.inflight > w.maxInflight) w.maxInflight = w.inflight;
  let done = false;
  const fin = () => {
    if (done) return; done = true; w.inflight = Math.max(0, w.inflight - 1);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (req.url.startsWith('/api/admin/monitor')) return;       // der Monitor misst sich nicht selbst
    w.n++; w.sum += ms; if (ms > w.max) w.max = ms; if (w.dur.length < 2000) w.dur.push(ms);
    const err = res.statusCode >= 500; if (err) w.e5++;
    const key = req.method + ' ' + norm(req.url), r = routes.get(key) || { n: 0, sum: 0, max: 0, err: 0 };
    r.n++; r.sum += ms; if (ms > r.max) r.max = ms; if (err) r.err++; routes.set(key, r);
    if (ms > 3000) {
      const now = Date.now();
      if (now - (slowSeen.get(key) || 0) > 5 * 60000) { slowSeen.set(key, now); event('warn', 'slow_request', `Langsame Anfrage: ${key} brauchte ${Math.round(ms)} ms`, { route: key, ms: Math.round(ms) }); }
    }
  };
  res.on('finish', fin); res.on('close', fin);
  next();
}

function event(level, type, msg, data) {
  try { if (db) db.prepare('INSERT INTO sys_events (ts, level, type, msg, data) VALUES (?,?,?,?,?)').run(Date.now(), level, type, String(msg).slice(0, 300), data ? JSON.stringify(data) : null); } catch (e) { /* nie den Betrieb stören */ }
}
function eventCool(key, mins, level, type, msg, data) { const n = Date.now(); if (n - (cool[key] || 0) < mins * 60000) return; cool[key] = n; event(level, type, msg, data); }

const fsize = (f) => { try { return fs.statSync(f).size; } catch (e) { return 0; } };
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

function sample() {
  const now = Date.now(), dt = Math.max(1, now - lastT) / 1000;
  const cu = process.cpuUsage(lastCpu); lastCpu = process.cpuUsage(); lastT = now;
  const cpu = (cu.user + cu.system) / 1e6 / dt * 100;
  const cores = os.cpus().map(c => ({ ...c.times }));
  perCore = cores.map((c, i) => { const p = lastCores[i] || c, tot = Object.keys(c).reduce((s, k) => s + c[k] - (p[k] || 0), 0), idle = c.idle - (p.idle || 0); return tot > 0 ? Math.round((1 - idle / tot) * 100) : 0; });
  lastCores = cores;
  const mem = process.memoryUsage(), dur = w.dur.slice().sort((a, b) => a - b);
  const s = {
    t: now, cpu: Math.round(cpu * 10) / 10, sys_cpu: Math.round(avg(perCore) * 10) / 10, load1: Math.round(os.loadavg()[0] * 100) / 100,
    rss: mem.rss, heap: mem.heapUsed, sys_free: os.freemem(),
    lag_mean: lagMs(loop.mean), lag_p99: lagMs(loop.percentile(99)), lag_max: lagMs(loop.max),
    gc_ms: gcMs, req: w.n, err5: w.e5, avg_ms: w.n ? w.sum / w.n : 0, p95_ms: dur.length ? dur[Math.min(dur.length - 1, Math.floor(dur.length * 0.95))] : 0, max_ms: w.max,
    inflight: w.maxInflight, db_bytes: fsize(DB_FILE), wal_bytes: fsize(DB_FILE + '-wal')
  };
  loop.reset(); gcMs = 0; w = { n: 0, e5: 0, sum: 0, max: 0, dur: [], inflight: w.inflight, maxInflight: w.inflight };
  cur = s; live.push(s); if (live.length > LIVE_N) live.shift(); minuteBuf.push(s);

  // Ereignisse mit Sperrzeit, damit ein Dauerzustand nicht das Protokoll flutet
  const tail = live.slice(-3);
  if (tail.length === 3 && tail.every(x => x.cpu > 85)) eventCool('cpu', 10, 'warn', 'cpu_high', `Prozessor-Last über 30 s bei ${Math.round(avg(tail.map(x => x.cpu)))} % (eine Kern-Last = 100 %)`);
  if (s.lag_p99 > 250) eventCool('lag', 5, s.lag_p99 > 1000 ? 'crit' : 'warn', 'loop_lag', `Server reagierte zeitweise verzögert (Event-Loop bis ${Math.round(s.lag_max)} ms blockiert)`, { max: Math.round(s.lag_max) });
  if (s.err5 >= 5) eventCool('err', 5, 'crit', 'errors', `${s.err5} Serverfehler (5xx) in 10 Sekunden`);
  if (s.sys_free / os.totalmem() < 0.08) eventCool('mem', 30, 'warn', 'mem_low', `Wenig freier Arbeitsspeicher im System (${Math.round(s.sys_free / 1048576)} MB frei)`);
  if (s.wal_bytes > 150 * 1048576) eventCool('wal', 60, 'warn', 'wal_big', `Die Datenbank-Journaldatei ist ${Math.round(s.wal_bytes / 1048576)} MB groß (Checkpoint hängt?)`);
  if (minuteBuf.length >= 6) flush();
}

// Eine Zeile pro Minute: Mittelwerte bzw. Spitzenwerte aus den letzten Messpunkten
function flush() {
  const b = minuteBuf; minuteBuf = []; if (!b.length || !db) return;
  const sum = (k) => b.reduce((x, y) => x + y[k], 0), mx = (k) => Math.max(...b.map(y => y[k]));
  const reqN = sum('req'), wavg = reqN ? b.reduce((x, y) => x + y.avg_ms * y.req, 0) / reqN : 0;
  const row = {
    ts: Math.floor(b[b.length - 1].t / 60000) * 60000, cpu: avg(b.map(x => x.cpu)), cpu_max: mx('cpu'), sys_cpu: avg(b.map(x => x.sys_cpu)), load1: b[b.length - 1].load1,
    rss: avg(b.map(x => x.rss)), rss_max: mx('rss'), heap: avg(b.map(x => x.heap)), sys_free: b[b.length - 1].sys_free,
    lag_mean: avg(b.map(x => x.lag_mean)), lag_p99: mx('lag_p99'), lag_max: mx('lag_max'), gc_ms: sum('gc_ms'),
    req: reqN, err5: sum('err5'), avg_ms: wavg, p95_ms: mx('p95_ms'), max_ms: mx('max_ms'), inflight: mx('inflight'), db_bytes: b[b.length - 1].db_bytes, wal_bytes: b[b.length - 1].wal_bytes
  };
  try {
    db.transaction(() => {
      db.prepare(`INSERT OR REPLACE INTO sys_metrics (ts, ${COLS.join(',')}) VALUES (?, ${COLS.map(() => '?').join(',')})`).run(row.ts, ...COLS.map(c => Math.round(row[c] * 100) / 100));
      const hour = Math.floor(row.ts / 3600000) * 3600000, up = db.prepare('INSERT INTO sys_routes (hour, route, n, sum_ms, max_ms, err) VALUES (?,?,?,?,?,?) ON CONFLICT(hour, route) DO UPDATE SET n = n + excluded.n, sum_ms = sum_ms + excluded.sum_ms, max_ms = MAX(max_ms, excluded.max_ms), err = err + excluded.err');
      for (const [k, r] of routes) up.run(hour, k, r.n, Math.round(r.sum), Math.round(r.max), r.err);
    })();
    routes.clear();
    if (row.ts % 3600000 < 60000) prune();
  } catch (e) { logger.warn && logger.warn('Monitor: Speichern fehlgeschlagen: ' + e.message); }
}
function prune() {
  const cut = Date.now() - KEEP_DAYS * 864e5;
  try { db.prepare('DELETE FROM sys_metrics WHERE ts < ?').run(cut); db.prepare('DELETE FROM sys_routes WHERE hour < ?').run(cut); db.prepare('DELETE FROM sys_events WHERE ts < ?').run(cut); } catch (e) { /* egal */ }
}

// ── Auswertung ─────────────────────────────────────────────────────────────────
function pearson(a, b) {
  const n = a.length; if (n < 12) return null;
  const ma = avg(a), mb = avg(b); let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null;
}
function slope(xs, ys) { // Steigung und R² einer Regressionsgeraden
  const n = xs.length; if (n < 4) return null;
  const mx = avg(xs), my = avg(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx > 0 ? { k: sxy / sxx, r2: syy > 0 ? sxy * sxy / (sxx * syy) : 0 } : null;
}
const MB = (b) => Math.round(b / 1048576), f1 = (n) => (Math.round(n * 10) / 10).toLocaleString('de-DE');

function insights(rows, evs, rts, spanMs) {
  const out = [], add = (level, title, text) => out.push({ level, title, text });
  const cores = os.cpus().length;
  if (rows.length < 15) { add('info', 'Noch wenige Daten', `Erst ${rows.length} Minuten aufgezeichnet. Die Auswertung wird mit jeder Stunde aussagekräftiger; Zusammenhänge brauchen etwa eine Stunde Betrieb mit Nutzung.`); }
  const act = rows.filter(r => r.req > 0);
  const totalReq = rows.reduce((s, r) => s + r.req, 0), totalErr = rows.reduce((s, r) => s + r.err5, 0);

  // 1) Gesamtlage
  const slowMin = act.filter(r => r.p95_ms > 1000).length;
  if (act.length >= 10) {
    const share = slowMin / act.length;
    if (share > 0.2) add('warn', 'Oft langsam', `In ${Math.round(share * 100)} % der Minuten mit Nutzung lag die langsamste Antwortgruppe (95. Perzentil) über 1 Sekunde. Das ist spürbar für Nutzer.`);
    else add('ok', 'Antwortzeiten unauffällig', `Im Mittel ${f1(avg(act.map(r => r.avg_ms)))} ms je Anfrage, nur ${slowMin} von ${act.length} aktiven Minuten mit Ausreißern über 1 s.`);
  }
  if (totalReq > 50 && totalErr / totalReq > 0.01) add('crit', 'Serverfehler', `${totalErr} von ${totalReq} Anfragen (${f1(totalErr / totalReq * 100)} %) endeten mit einem Serverfehler. Details stehen unter Ereignisse und in den Logs.`);

  // 2) Was korreliert mit Langsamkeit?
  if (act.length >= 20) {
    const lat = act.map(r => r.p95_ms), cands = [
      ['Prozessor-Last', act.map(r => r.cpu), 'Rechenintensive Anfragen bremsen sich gegenseitig. Typisch für PDF-/Bild-Erzeugung, große Listen oder Sicherungen.'],
      ['Event-Loop-Verzögerung', act.map(r => r.lag_p99), 'Der Server war zeitweise blockiert. Meist lange synchrone Datenbankabfragen oder große JSON-Antworten, während alle anderen warten.'],
      ['Speicherbereinigung (GC)', act.map(r => r.gc_ms), 'Viel Garbage Collection deutet auf hohen Speicherdruck hin: große Datenmengen werden oft erzeugt und verworfen.'],
      ['Anfragen pro Minute', act.map(r => r.req), 'Je mehr gleichzeitig los ist, desto langsamer. Dann hilft vor allem, einzelne teure Routen zu entschärfen.'],
      ['gleichzeitige Anfragen', act.map(r => r.inflight), 'Anfragen stauen sich. Ein Hinweis auf eine einzelne langsame Route, die andere aufhält.'],
      ['Datenbank-Journal (WAL)', act.map(r => r.wal_bytes), 'Ein großes Journal verlangsamt Lesezugriffe. Ein Checkpoint oder Neustart hilft meist.']
    ].map(([n, a, t]) => ({ n, r: pearson(lat, a), t })).filter(c => c.r != null).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
    const top = cands[0];
    if (top && top.r >= 0.5) add('info', `Langsamkeit hängt mit „${top.n}“ zusammen`, `Zusammenhang r = ${f1(top.r)} über ${act.length} Minuten. ${top.t} Das ist ein Hinweis, kein Beweis: Zwei Werte können auch gemeinsam von einer dritten Ursache abhängen.`);
    else if (top) add('ok', 'Keine klare Ursache für Verzögerungen', `Kein Messwert (stärkster: ${top.n}, r = ${f1(top.r)}) erklärt die Antwortzeiten deutlich. Einzelne Ausreißer gehen eher auf einzelne Routen zurück, siehe Tabelle.`);
  }

  // 3) Blockiert oder rechnet der Server?
  const lagRows = rows.filter(r => r.lag_p99 > 150);
  if (lagRows.length >= 3) {
    const busy = avg(lagRows.map(r => r.cpu));
    out.push({ level: 'warn', title: `Server war in ${lagRows.length} Minuten zeitweise blockiert`, text: busy < 60
      ? `Dabei lag die Prozessor-Last nur bei ${Math.round(busy)} %. Der Server hat nicht gerechnet, sondern gewartet: auf synchrone Datenbankabfragen oder Dateizugriffe. Langsame Platte oder große Abfragen sind der Hauptverdächtige.`
      : `Dabei war der Prozessor mit ${Math.round(busy)} % ausgelastet. Der Server hat in diesen Momenten gerechnet (z. B. PDF, Bilder, Komprimierung) und währenddessen niemanden bedient.` });
  }

  // 4) Speicher-Trend
  const hrs = rows.filter((r, i) => i % 5 === 0);
  if (spanMs >= 3 * 3600000 && hrs.length >= 12) {
    const s = slope(hrs.map(r => r.ts / 3600000), hrs.map(r => r.rss / 1048576));
    if (s && s.k > 15 && s.r2 > 0.6) {
      const room = os.totalmem() * 0.8 / 1048576 - hrs[hrs.length - 1].rss / 1048576, h = room / s.k;
      add('warn', 'Arbeitsspeicher wächst stetig', `Der Prozess belegt etwa ${f1(s.k)} MB mehr pro Stunde (R² ${f1(s.r2)}). Bei gleichem Verlauf sind 80 % des Systemspeichers in ca. ${h > 48 ? Math.round(h / 24) + ' Tagen' : Math.round(h) + ' Stunden'} erreicht. Das spricht für ein Speicherleck oder einen unbegrenzten Cache. Regelmäßige Neustarts (Updates) verdecken es.`);
    } else add('ok', 'Arbeitsspeicher stabil', `Belegung aktuell ${MB(rows[rows.length - 1].rss)} MB, im Zeitraum ohne klaren Aufwärtstrend.`);
  }
  const last = rows[rows.length - 1];
  if (last && last.sys_free / os.totalmem() < 0.1) add('warn', 'Systemspeicher knapp', `Nur ${MB(last.sys_free)} MB von ${MB(os.totalmem())} MB sind frei. Fängt das System an auszulagern, wird alles langsam. Mehr RAM für die VM wäre die einfachste Hilfe.`);

  // 5) Last im Verhältnis zu den Kernen
  const hi = rows.filter(r => r.load1 / cores > 1);
  if (rows.length >= 15 && hi.length / rows.length > 0.15) add('warn', 'Rechner zeitweise überlastet', `In ${Math.round(hi.length / rows.length * 100)} % der Zeit war die Systemlast höher als die Zahl der Kerne (${cores}). Es gibt also mehr Arbeit als Rechenleistung. Eventuell konkurrieren andere Programme auf derselben VM.`);
  const outsiders = rows.filter(r => r.sys_cpu - r.cpu / cores > 35);
  if (rows.length >= 15 && outsiders.length / rows.length > 0.2) add('info', 'Andere Prozesse verbrauchen Rechenzeit', `Die Gesamt-CPU des Systems liegt oft deutlich über dem, was TechWaWi selbst verbraucht. Etwas anderes auf dem Rechner (Backup-Job, andere Dienste) belastet ihn mit.`);

  // 6) Teure Routen
  const totalMs = rts.reduce((s, r) => s + r.sum_ms, 0);
  const heavy = rts.filter(r => r.n >= 5).sort((a, b) => b.sum_ms - a.sum_ms).slice(0, 3).filter(r => totalMs > 0 && r.sum_ms / totalMs > 0.2);
  for (const r of heavy) add('info', `Teure Route: ${r.route}`, `Diese Route beansprucht ${Math.round(r.sum_ms / totalMs * 100)} % der gesamten Bearbeitungszeit (${r.n}× aufgerufen, Ø ${Math.round(r.sum_ms / r.n)} ms, langsamster Aufruf ${Math.round(r.max_ms)} ms). Hier lohnt sich Optimierung am meisten.`);
  const bad = rts.filter(r => r.n >= 5 && r.err / r.n >= 0.05).sort((a, b) => b.err - a.err).slice(0, 2);
  for (const r of bad) add('crit', `Fehlerhafte Route: ${r.route}`, `${r.err} von ${r.n} Aufrufen (${Math.round(r.err / r.n * 100)} %) endeten mit Serverfehler.`);

  // 7) Neustarts
  const starts = evs.filter(e => e.type === 'start'), unclean = evs.filter(e => e.type === 'unclean');
  if (unclean.length) add(unclean.length >= 3 ? 'crit' : 'warn', `${unclean.length}× unsauberer Neustart`, `Der Server wurde beendet, ohne sich abzumelden (Absturz, Stromausfall oder hart beendet). Zuletzt: ${new Date(unclean[0].ts).toLocaleString('de-DE')}. Ein Blick in die Fehler-Logs lohnt sich.`);
  else if (starts.length >= 4) add('info', `${starts.length} Neustarts im Zeitraum`, 'Häufige Neustarts erklären Lücken in den Verläufen. Meist sind es Updates, gelegentlich Abstürze.');

  // 8) Datenbank
  const first = rows[0];
  if (first && last && spanMs >= 24 * 3600000 && last.db_bytes > first.db_bytes) {
    const days = (last.ts - first.ts) / 864e5, perDay = (last.db_bytes - first.db_bytes) / days;
    if (perDay > 5 * 1048576) add('info', 'Datenbank wächst schnell', `Etwa ${f1(perDay / 1048576)} MB pro Tag (jetzt ${MB(last.db_bytes)} MB). Prüfe, ob Bilder, Signaturen oder Logs in der Datenbank landen.`);
  }
  if (last && last.wal_bytes > 64 * 1048576) add('warn', 'Datenbank-Journal groß', `Das Journal (WAL) ist ${MB(last.wal_bytes)} MB groß. Normalerweise bleibt es klein. Ein Neustart räumt es auf.`);

  // 9) Zusammentreffen mit Sicherung/Update
  const marks = evs.filter(e => e.type === 'backup' || e.type === 'update');
  if (marks.length && lagRows.length) {
    const hit = marks.filter(m => lagRows.some(r => Math.abs(r.ts - m.ts) < 180000 || (r.ts > m.ts && r.ts - m.ts < 5 * 60000)));
    if (hit.length) add('info', 'Verzögerungen fielen mit einer Sicherung/einem Update zusammen', `${hit.length} von ${marks.length} Sicherungs-/Update-Läufen wurden von Blockaden begleitet. Läuft die nächtliche Sicherung zu einer Zeit mit Nutzung, lieber verschieben.`);
  }

  // 10) Stoßzeiten
  if (spanMs >= 24 * 3600000 && act.length > 60) {
    const byH = Array.from({ length: 24 }, () => ({ n: 0, lat: [] }));
    for (const r of act) { const h = new Date(r.ts).getHours(); byH[h].n += r.req; byH[h].lat.push(r.avg_ms); }
    const busy = byH.map((x, h) => ({ h, n: x.n })).sort((a, b) => b.n - a.n)[0];
    if (busy.n > 0) add('info', 'Stoßzeit', `Am meisten ist gegen ${busy.h}:00 bis ${busy.h + 1}:00 Uhr los (${busy.n} Anfragen im Zeitraum). Wartungsarbeiten und Sicherungen gehören außerhalb dieser Zeit.`);
  }

  if (!out.some(o => o.level !== 'ok' && o.level !== 'info') && rows.length >= 15) out.unshift({ level: 'ok', title: 'Alles im grünen Bereich', text: 'Keine Auffälligkeiten bei Last, Speicher, Antwortzeiten und Fehlern.' });
  const order = { crit: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

const RANGES = { '1h': 3600e3, '6h': 6 * 3600e3, '24h': 24 * 3600e3, '7d': 7 * 864e5, '14d': 14 * 864e5 };
function bucketed(rows, from, to, max = 240) {
  const span = to - from, step = Math.max(60000, Math.ceil(span / max / 60000) * 60000); if (step === 60000) return rows;
  const m = new Map();
  for (const r of rows) { const k = Math.floor(r.ts / step) * step; (m.get(k) || m.set(k, []).get(k)).push(r); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([ts, g]) => {
    const o = { ts }, A = (k) => avg(g.map(x => x[k])), M = (k) => Math.max(...g.map(x => x[k])), S = (k) => g.reduce((x, y) => x + y[k], 0);
    for (const c of COLS) o[c] = ['cpu_max', 'rss_max', 'lag_p99', 'lag_max', 'p95_ms', 'max_ms', 'inflight'].includes(c) ? M(c) : ['req', 'err5', 'gc_ms'].includes(c) ? S(c) : (c === 'avg_ms' ? (S('req') ? g.reduce((x, y) => x + y.avg_ms * y.req, 0) / S('req') : 0) : ['load1', 'sys_free', 'db_bytes', 'wal_bytes'].includes(c) ? g[g.length - 1][c] : A(c));
    o.step = step; return o;
  });
}

function register(app, ctx) {
  db = ctx.getDb(); logger = ctx.logger || console;
  const requireAdmin = ctx.requireAdmin;
  db.exec(`CREATE TABLE IF NOT EXISTS sys_metrics (ts INTEGER PRIMARY KEY, ${COLS.map(c => c + ' REAL').join(', ')});
    CREATE TABLE IF NOT EXISTS sys_routes (hour INTEGER NOT NULL, route TEXT NOT NULL, n INTEGER, sum_ms INTEGER, max_ms INTEGER, err INTEGER, PRIMARY KEY (hour, route));
    CREATE TABLE IF NOT EXISTS sys_events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, level TEXT, type TEXT, msg TEXT, data TEXT);
    CREATE INDEX IF NOT EXISTS idx_sys_events_ts ON sys_events(ts);`);
  if (!started) {
    started = true;
    // Unsauberes Ende erkennen: letztes Start/Stop-Ereignis war ein Start
    try {
      const l = db.prepare("SELECT type, ts FROM sys_events WHERE type IN ('start','stop','unclean') ORDER BY id DESC LIMIT 1").get();
      if (l && l.type === 'start') event('crit', 'unclean', `Vorheriger Lauf endete ohne sauberes Beenden (zuletzt gestartet ${new Date(l.ts).toLocaleString('de-DE')})`);
    } catch (e) { /* egal */ }
    event('info', 'start', `Server gestartet (Version ${VERSION}, Node ${process.version}, ${os.cpus().length} Kerne, ${MB(os.totalmem())} MB RAM)`);
    // Sauber beenden bei Stopp durch Dienst-Manager, Docker oder Strg+C – sonst meldet der nächste Start fälschlich einen Absturz
    for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) if (!process.listenerCount(sig)) process.on(sig, () => process.exit(0));
    process.on('exit', () => { try { flush(); event('info', 'stop', 'Server beendet'); } catch (e) { /* egal */ } });
    timer = setInterval(sample, TICK); timer.unref();
  }

  app.get('/api/admin/monitor/live', requireAdmin, (req, res) => {
    res.json({ now: Date.now(), cur, per_core: perCore, live: live.slice(-(Math.min(LIVE_N, +req.query.n || 90))) });
  });
  app.get('/api/admin/monitor', requireAdmin, (req, res) => {
    try {
      const span = RANGES[req.query.range] || RANGES['1h'], to = Date.now(), from = to - span;
      flush();                      // aktuellste Minute einbeziehen
      const rows = db.prepare('SELECT * FROM sys_metrics WHERE ts >= ? ORDER BY ts').all(from);
      const hours = Math.floor(from / 3600000) * 3600000;
      const rts = db.prepare('SELECT route, SUM(n) n, SUM(sum_ms) sum_ms, MAX(max_ms) max_ms, SUM(err) err FROM sys_routes WHERE hour >= ? GROUP BY route').all(hours);
      const evs = db.prepare('SELECT id, ts, level, type, msg FROM sys_events WHERE ts >= ? ORDER BY ts DESC LIMIT 200').all(from);
      const first = rows.length ? rows[0].ts : to;
      res.json({
        from, to, cores: os.cpus().length, cpu_model: (os.cpus()[0] || {}).model || '', total_mem: os.totalmem(), threadpool: +process.env.UV_THREADPOOL_SIZE || 4,
        node: process.version, version: VERSION, uptime_s: Math.round(process.uptime()), platform: os.platform() + ' ' + os.release(), host_uptime_s: Math.round(os.uptime()),
        series: bucketed(rows, from, to), events: evs,
        routes: rts.filter(r => r.n > 0).map(r => ({ ...r, avg_ms: Math.round(r.sum_ms / r.n) })).sort((a, b) => b.sum_ms - a.sum_ms).slice(0, 25),
        total_ms: rts.reduce((s, r) => s + r.sum_ms, 0),
        insights: insights(rows, evs, rts, to - first)
      });
    } catch (e) { logger.error && logger.error('Monitor: ' + e.message); res.status(500).json({ error: 'Monitor-Auswertung fehlgeschlagen' }); }
  });
  app.delete('/api/admin/monitor', requireAdmin, (req, res) => {
    try { db.exec('DELETE FROM sys_metrics; DELETE FROM sys_routes; DELETE FROM sys_events;'); event('info', 'reset', 'Monitor-Daten wurden zurückgesetzt'); res.json({ ok: true }); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });
}

module.exports = { middleware, register, event };
