// ═══════════════════════════════════════════════════════════════════════════════
// Bühnen-Timer (seit 3.411.22): eine Uhr je Projekt. Gespeichert wird das Ende als Zeitpunkt, nicht die laufende Restzeit. So zeigen alle
// Geräte dasselbe, und die Anzeige zählt auch bei Netzausfall weiter. Der Anzeige-Link /t/<token> ist ohne Anmeldung lesbar.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), { merged } = require('./schedule'), pkg = require('./package.json');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const TZ = 'Europe/Berlin', key = t => (+t.slice(0, 2) * 60 + +t.slice(3) - 300 + 1440) % 1440, hmNow = () => new Date().toLocaleTimeString('sv-SE', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }), dayNow = () => new Date(Date.now() - 5 * 36e5).toLocaleDateString('sv-SE', { timeZone: TZ });
function items(db, pid) {
  const L = merged(db, pid).filter(r => r.day === dayNow() && r.src !== 'shift' && r.t_from);
  return L.map((r, i) => { const nx = L.slice(i + 1).find(x => key(x.t_from) > key(r.t_from)), to = r.t_to || (nx && nx.t_from) || null; return { id: r.src + ':' + r.id, title: r.title, t_from: r.t_from, t_to: to, min: to ? (key(to) - key(r.t_from) + 1440) % 1440 : null, next: nx ? `${nx.t_from} ${nx.title}` : '' }; });
}
function register(app, { getDb, logger }) {
  getDb().exec('CREATE TABLE IF NOT EXISTS stage_timer (project_id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, title TEXT, next TEXT, item TEXT, dur INTEGER NOT NULL DEFAULT 1200, ends_at INTEGER, left INTEGER, mode TEXT NOT NULL DEFAULT \'timer\', msg TEXT, warn INTEGER NOT NULL DEFAULT 180, stop INTEGER NOT NULL DEFAULT 60)');
  const get = (db, pid) => { let t = db.prepare('SELECT * FROM stage_timer WHERE project_id = ?').get(pid); if (!t) { db.prepare('INSERT INTO stage_timer (project_id, token, left) VALUES (?, ?, 1200)').run(pid, crypto.randomBytes(12).toString('base64url')); t = db.prepare('SELECT * FROM stage_timer WHERE project_id = ?').get(pid); } return t; };
  const pub = t => ({ now: Date.now(), title: t.title || '', next: t.next || '', dur: t.dur, ends_at: t.ends_at, left: t.left, mode: t.mode, msg: t.msg || '', warn: t.warn, stop: t.stop });
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Bühnen-Timer] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const send = (res, db, p) => { const t = get(db, p.id); res.json({ project: p, token: t.token, item: t.item, t: pub(t), items: items(db, p.id) }); };
  app.get('/api/projects/:id/timer', wrap((req, res, db, p) => send(res, db, p)));
  app.post('/api/projects/:id/timer', wrap((req, res, db, p) => {
    const t = get(db, p.id), b = req.body || {}, n = Date.now(), rest = t.ends_at ? Math.round((t.ends_at - n) / 1000) : t.left, S = o => { const k = Object.keys(o); db.prepare(`UPDATE stage_timer SET ${k.map(x => x + ' = ?').join(', ')} WHERE project_id = ?`).run(...k.map(x => o[x]), p.id); };
    const secs = v => { const m = Number(String(v).replace(',', '.')); if (!(m > 0 && m <= 720)) throw err('Bitte die Dauer in Minuten eintragen, höchstens 720.'); return Math.round(m * 60); };
    if (b.a === 'start') { if (!t.ends_at) S({ ends_at: n + rest * 1000, left: null, mode: 'timer' }); }
    else if (b.a === 'pause') { if (t.ends_at) S({ ends_at: null, left: rest }); }
    else if (b.a === 'reset') S({ ends_at: null, left: t.dur });
    else if (b.a === 'add') { const d = Math.round(Number(b.sec)); if (!d || Math.abs(d) > 3600) throw err('Ungültige Zeit'); S(t.ends_at ? { ends_at: t.ends_at + d * 1000 } : { left: rest + d }); }
    else if (b.a === 'set') { const s = secs(b.min); S({ dur: s, ends_at: null, left: s, title: cut(b.title, 80) || null, next: null, item: null, mode: 'timer' }); }
    else if (b.a === 'item') { // Programmpunkt: volle Länge oder bis zum geplanten Ende
      const it = items(db, p.id).find(x => x.id === b.item); if (!it) throw err('Diesen Programmpunkt gibt es heute nicht mehr.', 404); if (!it.min) throw err('Dieser Punkt hat kein Ende. Trag die Dauer unten von Hand ein.');
      let s = it.min * 60; if (b.end) { const d = key(it.t_to) * 60 - (key(hmNow()) * 60 + new Date().getSeconds()); s = d > 0 && d < 12 * 3600 ? d : 0; if (!s) throw err('Das geplante Ende ist schon vorbei.'); } S({ dur: s, ends_at: n + s * 1000, left: null, title: it.title, next: it.next || null, item: it.id, mode: 'timer' }); }
    else if (b.a === 'msg') S({ msg: cut(b.msg, 120) || null });
    else if (b.a === 'mode') S({ mode: ['timer', 'clock', 'black'].includes(b.mode) ? b.mode : 'timer' });
    else if (b.a === 'warn') { const w = secs(b.warn), s = secs(b.stop); if (s >= w) throw err('Rot muss später kommen als Gelb.'); S({ warn: w, stop: s }); }
    else if (b.a === 'link') S({ token: crypto.randomBytes(12).toString('base64url') });
    else throw err('Unbekannte Aktion'); send(res, db, p);
  }));
  const by = tk => getDb().prepare('SELECT t.* FROM stage_timer t JOIN projects p ON p.id = t.project_id WHERE t.token = ? AND p.deleted_at IS NULL').get(String(tk || '')), HD = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' };
  app.get('/t/:token/state', (req, res) => { const t = by(req.params.token); res.set(HD); t ? res.json(pub(t)) : res.status(404).json({ error: 'Link nicht gültig' }); });
  app.get('/t/:token', (req, res) => { const t = by(req.params.token); res.status(t ? 200 : 404).set({ ...HD, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'" }).send(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#000000"><title>Bühnen-Timer</title><style>*{box-sizing:border-box}html,body{height:100%;margin:0;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none}body{display:flex;flex-direction:column;padding:max(2.5vmin,env(safe-area-inset-top)) max(3vmin,env(safe-area-inset-right)) max(2.5vmin,env(safe-area-inset-bottom)) max(3vmin,env(safe-area-inset-left))}.r{display:flex;justify-content:space-between;gap:4vmin;font-size:max(16px,4.4vmin);min-height:1.3em}.r span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#n{color:#a1a1a6}#c{font-variant-numeric:tabular-nums;flex:none}#z{flex:1;display:flex;align-items:center;justify-content:center;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em;line-height:1;min-height:0;white-space:nowrap}#m{display:none;background:#fff;color:#000;font-weight:700;font-size:max(20px,8vmin);line-height:1.15;text-align:center;border-radius:2vmin;padding:2.5vmin 3vmin;margin-bottom:2vmin;overflow-wrap:anywhere}.w #z{color:#ffd60a}.s #z{color:#ff453a}.o{background:#7a0c06}.o #z{color:#fff}.b>*{visibility:hidden}#o{color:#ffd60a;display:none;flex:none}</style></head><body>${t ? '<div class="r"><span id="t"></span><span id="c"></span></div><div id="z"></div><div id="m"></div><div class="r"><span id="n"></span><span id="o">Keine Verbindung, Uhr läuft weiter</span></div><script src="/js/stage.js?v=' + encodeURIComponent(pkg.version) + '"></script>' : '<div id="z" style="font-size:5vmin">Dieser Link gilt nicht mehr</div>'}</body></html>`); });
}
module.exports = { register, items };
