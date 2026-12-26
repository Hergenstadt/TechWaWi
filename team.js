// ═══════════════════════════════════════════════════════════════════════════════
// Team-Kasse (seit 3.411.30): wer hat was bezahlt, wem gehört welches Gerät, wer bekommt nach einer Veranstaltung wie viel.
// Jede Buchung verändert den Bestand der Kasse (cash) und die Stände der Mitglieder (lines, in Cent; plus = bekommt noch Geld).
// Was der Gemeinschaft frei gehört, ist immer: Bestand minus Summe aller Stände. Buchungen werden nie geändert, nur storniert.
// Reine Übersicht unter Freunden: schreibt nichts in Finanzen oder Belege.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n), now = () => new Date().toISOString(), today = () => new Date().toLocaleDateString('sv-SE');
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d)) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d, J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
function cents(v, what = 'Betrag') { let s = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); if (!/^\d+(\.\d+)?$/.test(s) || +s > 1e7) throw err(`Bitte einen gültigen ${what} eintragen.`); return Math.round(parseFloat(s) * 100); }
const T = (db, sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } };

// total nach Gewichten aufteilen, auf den Cent genau: Restcents gehen an die größten Bruchteile
function split(total, weights) {
  const L = Object.entries(weights).filter(([, w]) => w > 0), sum = L.reduce((a, [, w]) => a + w, 0); if (!sum) return {};
  const sign = total < 0 ? -1 : 1, abs = Math.abs(total), R = L.map(([k, w]) => { const x = abs * w / sum; return { k, c: Math.floor(x + 1e-9), f: x - Math.floor(x + 1e-9) }; }); let rest = abs - R.reduce((a, r) => a + r.c, 0);
  [...R].sort((a, b) => b.f - a.f || a.k.localeCompare(b.k)).forEach(r => { if (rest > 0) { r.c++; rest--; } }); return Object.fromEntries(R.map(r => [r.k, sign * r.c]));
}
// Wer zahlt wem? Schulden zuerst direkt untereinander, der Rest über die Kasse
function plan(bal, cash) {
  const plus = Object.entries(bal).filter(([, c]) => c > 0).map(([id, c]) => ({ id, c })), minus = Object.entries(bal).filter(([, c]) => c < 0).map(([id, c]) => ({ id, c: -c })), out = [], by = (a, b) => b.c - a.c || a.id.localeCompare(b.id);
  while (plus.length && minus.length) { plus.sort(by); minus.sort(by); const c = Math.min(plus[0].c, minus[0].c); out.push({ from: minus[0].id, to: plus[0].id, cents: c }); [plus, minus].forEach(L => { L[0].c -= c; if (!L[0].c) L.shift(); }); }
  let left = cash; plus.sort(by).forEach(p => { const c = Math.min(p.c, Math.max(0, left)); if (c) out.push({ from: 'kasse', to: p.id, cents: c }); left -= c; if (p.c - c) out.push({ from: null, to: p.id, cents: p.c - c }); }); minus.forEach(m => out.push({ from: m.id, to: 'kasse', cents: m.c }));
  return out;
}

const cfgOf = db => { const c = J((db.prepare("SELECT v FROM team_cfg WHERE k = 'share'").get() || {}).v, null) || {}; return { kasse: c.kasse ?? 20, work: c.work ?? 40, gear: c.gear ?? 40 }; };
const members = db => T(db, 'SELECT m.user_id AS id, COALESCE(u.name, m.name) AS name, m.active, u.id IS NULL AS gone FROM team_members m LEFT JOIN users u ON u.id = m.user_id ORDER BY m.active DESC, 2 COLLATE NOCASE').map(m => ({ ...m, id: String(m.id), active: !!m.active && !m.gone }));
function totals(db) { const bal = {}; let cash = 0; db.prepare('SELECT cash, lines FROM team_entries WHERE void_at IS NULL').all().forEach(e => { cash += e.cash; Object.entries(J(e.lines, {})).forEach(([k, c]) => { bal[k] = (bal[k] || 0) + c; }); }); return { bal, cash, free: cash - Object.values(bal).reduce((a, c) => a + c, 0) }; }

// Besitz: item_owners.shares = { user_id: Prozent }, Rest gehört der Gemeinschaft
const owners = db => new Map(db.prepare('SELECT item_id, shares FROM item_owners').all().map(r => [r.item_id, J(r.shares, {})]));
function gearOf(db, pid) {
  const O = owners(db), W = {}, seen = new Set(), noVal = new Set(); let sum = 0, n = 0, unowned = 0;
  const add = (i, q) => { if (!i || i.is_external || (!i.bulk && seen.has(i.id))) return; seen.add(i.id); n += q; const v = (i.purchase_cents || i.replacement_cents || 0) * q; if (!v) { noVal.add(i.name); return; } sum += v; const s = O.get(i.id), pct = s ? Object.values(s).reduce((a, x) => a + x, 0) : 0; if (!s) unowned += q; Object.entries(s || {}).forEach(([u, p]) => { W[u] = (W[u] || 0) + v * p / 100; }); W.kasse = (W.kasse || 0) + v * (100 - pct) / 100; };
  const get = db.prepare('SELECT * FROM items WHERE id = ?'); db.prepare('SELECT item_id, case_id, qty FROM project_items WHERE project_id = ?').all(pid).forEach(r => { if (r.item_id) { const i = get.get(r.item_id); add(i, i && i.bulk ? r.qty || 1 : 1); } else if (r.case_id) { db.prepare('SELECT * FROM items WHERE case_id = ? AND deleted_at IS NULL AND COALESCE(bulk, 0) = 0').all(r.case_id).forEach(i => add(i, 1)); T(db, 'SELECT item_id, qty FROM case_bulk WHERE case_id = ?', r.case_id).forEach(b => add(get.get(b.item_id), b.qty)); } });
  return { weights: W, value: sum, n, unowned, noval: [...noVal].slice(0, 20), novalN: noVal.size };
}
const hoursOf = (db, pid) => { const H = {}; T(db, 'SELECT user_id, start_at, end_at, break_min FROM time_entries WHERE project_id = ? AND end_at IS NOT NULL', pid).forEach(t => { const m = Math.max(0, (Date.parse(t.end_at) - Date.parse(t.start_at)) / 60000 - (t.break_min || 0)); H[String(t.user_id)] = (H[String(t.user_id)] || 0) + m; }); return Object.fromEntries(Object.entries(H).map(([k, m]) => [k, Math.round(m / 6) / 10])); };
const settled = (db, pid) => db.prepare("SELECT * FROM team_entries WHERE project_id = ? AND kind = 'project' AND void_at IS NULL").get(pid);

// Zahlen eines Projekts zusammentragen, noch ohne etwas zu buchen
function gather(db, p) {
  const inv = T(db, "SELECT COALESCE(SUM(net_cents), 0) s, COUNT(*) n FROM documents WHERE project_id = ? AND type = 'invoice' AND status != 'draft' AND cancelled_by_document_id IS NULL", p.id)[0] || { s: 0, n: 0 };
  const ex = T(db, "SELECT id, user_id, user_name, text, amount_cents, status FROM project_expenses WHERE project_id = ? AND status != 'declined' ORDER BY day", p.id).map(e => ({ ...e, user_id: String(e.user_id) }));
  const other = T(db, 'SELECT COALESCE(SUM(amount_cents), 0) s FROM proj_costs WHERE project_id = ? AND planned = 0', p.id).reduce((a, r) => a + r.s, 0) + T(db, "SELECT COALESCE(SUM(price_cents), 0) s FROM cater_items WHERE project_id = ? AND status = 'gekauft'", p.id).reduce((a, r) => a + r.s, 0);
  return { id: p.id, name: p.name, revenue: inv.s, invoices: inv.n, expenses: ex, open: ex.filter(e => e.status === 'open').reduce((a, e) => a + e.amount_cents, 0), repaid: ex.filter(e => e.status === 'paid').reduce((a, e) => a + e.amount_cents, 0), other, hours: hoursOf(db, p.id), gear: gearOf(db, p.id) };
}
// Vorschlag: Überschuss nach Kasse, Arbeit und Material aufteilen. Anteile, für die es keine Grundlage gibt, bleiben in der Kasse
function propose(g, o) {
  const profit = o.revenue - g.open - g.repaid - o.other, parts = split(Math.max(0, profit), { kasse: o.share.kasse, work: o.share.work, gear: o.share.gear }), pay = {}, why = {}; const add = (u, c, k) => { if (!o.ids.has(u)) return false; pay[u] = (pay[u] || 0) + c; (why[u] = why[u] || {})[k] = c; return true; };
  const hours = Object.fromEntries(Object.entries(o.hours).filter(([u, h]) => h > 0 && o.ids.has(u))); Object.entries(split(parts.work || 0, hours)).forEach(([u, c]) => add(u, c, 'work')); Object.entries(split(parts.gear || 0, g.gear.weights)).forEach(([u, c]) => { if (u !== 'kasse') add(u, c, 'gear'); });
  const out = Object.values(pay).reduce((a, c) => a + c, 0); return { profit, parts: { kasse: parts.kasse || 0, work: parts.work || 0, gear: parts.gear || 0 }, pay, why, keep: profit - out };
}

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS team_members (user_id TEXT PRIMARY KEY, name TEXT, active INTEGER NOT NULL DEFAULT 1, added_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS team_entries (id TEXT PRIMARY KEY, cid TEXT UNIQUE, day TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, amount INTEGER NOT NULL, cash INTEGER NOT NULL DEFAULT 0, lines TEXT NOT NULL, info TEXT, project_id TEXT, user_id TEXT, user_name TEXT, created_at TEXT NOT NULL, void_at TEXT, void_name TEXT, void_why TEXT);
    CREATE INDEX IF NOT EXISTS idx_team_entries ON team_entries(day);
    CREATE TABLE IF NOT EXISTS team_cfg (k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS item_owners (item_id TEXT PRIMARY KEY, shares TEXT NOT NULL);
    CREATE TRIGGER IF NOT EXISTS trg_owner_gone AFTER DELETE ON items BEGIN DELETE FROM item_owners WHERE item_id = OLD.id; END;`);
  const wrap = (fn, boss) => (req, res) => { try {
    const db = getDb(), id = String(req.user.userId || req.user.id), lv = req.user.role === 'admin' ? 2 : req.permLevel ? req.permLevel(['finances']) : 0, mem = members(db), me = mem.find(m => m.id === id && m.active), u = { id, name: req.user.name || '', boss: lv >= 2, see: lv >= 1 || !!me, me: !!me };
    if (!u.see) throw err('Die Team-Kasse sehen nur ihre Mitglieder.', 403); if (boss && !u.boss) throw err('Dafür brauchst du das Recht auf Finanzen.', 403); fn(req, res, db, u, mem);
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message, code: e.code }); logger.error('[Team-Kasse] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const proj = (db, id) => { const p = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(id); if (!p) throw err('Projekt nicht gefunden', 404); return p; };
  const insert = (db, u, e) => { const x = { cid: null, cash: 0, info: null, project_id: null, ...e }, L = Object.fromEntries(Object.entries(x.lines).filter(([, c]) => c)); if (x.cid && db.prepare('SELECT 1 FROM team_entries WHERE cid = ?').get(x.cid)) return; db.prepare('INSERT INTO team_entries (id, cid, day, kind, text, amount, cash, lines, info, project_id, user_id, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), x.cid, x.day, x.kind, x.text, x.amount, x.cash, JSON.stringify(L), x.info ? JSON.stringify(x.info) : null, x.project_id, u.id, u.name, now()); };
  function view(db, u) {
    const t = totals(db), M = members(db).map(m => ({ ...m, bal: t.bal[m.id] || 0 })).filter(m => m.active || m.bal), E = db.prepare('SELECT e.*, p.name AS pname FROM team_entries e LEFT JOIN projects p ON p.id = e.project_id ORDER BY e.day DESC, e.created_at DESC, e.rowid DESC LIMIT 400').all().map(({ cid, ...e }) => ({ ...e, lines: J(e.lines, {}), info: J(e.info, null), can: !e.void_at && (u.boss || (e.user_id === u.id && e.kind !== 'project')) }));
    const t0 = today(), P = !u.boss ? [] : db.prepare(`SELECT id, name, end_date, start_date FROM projects p WHERE deleted_at IS NULL AND COALESCE(NULLIF(end_date, ''), start_date, '') != '' AND substr(COALESCE(NULLIF(end_date, ''), start_date), 1, 10) <= ? AND NOT EXISTS (SELECT 1 FROM team_entries e WHERE e.project_id = p.id AND e.kind = 'project' AND e.void_at IS NULL) ORDER BY COALESCE(NULLIF(end_date, ''), start_date) DESC LIMIT 60`).all(t0).map(p => { const g = T(db, "SELECT COALESCE(SUM(net_cents), 0) s FROM documents WHERE project_id = ? AND type = 'invoice' AND status != 'draft' AND cancelled_by_document_id IS NULL", p.id)[0], x = T(db, "SELECT COALESCE(SUM(amount_cents), 0) s FROM project_expenses WHERE project_id = ? AND status = 'open'", p.id)[0]; return { id: p.id, name: p.name, day: String(p.end_date || p.start_date).slice(0, 10), revenue: g ? g.s : 0, open: x ? x.s : 0 }; });
    return { me: u.id, boss: u.boss, member: u.me, members: M, cash: t.cash, free: t.free, entries: E, plan: plan(t.bal, t.cash), cfg: cfgOf(db), projects: P, today: t0, users: u.boss ? db.prepare('SELECT id, name FROM users ORDER BY name COLLATE NOCASE').all().map(x => ({ id: String(x.id), name: x.name })) : undefined };
  }
  app.get('/api/team', wrap((req, res, db, u) => res.json(view(db, u))));
  app.get('/api/team/me', (req, res) => { try { const db = getDb(), id = String(req.user.userId || req.user.id), m = members(db).find(x => x.id === id && x.active); res.json(m ? { member: true, bal: totals(db).bal[id] || 0 } : { member: false }); } catch (e) { res.json({ member: false }); } });
  app.put('/api/team/members', wrap((req, res, db, u) => {
    const ids = [...new Set((Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(String))], t = totals(db), old = members(db); if (ids.length < 2) throw err('Bitte mindestens zwei Personen wählen.');
    old.filter(m => m.active && !ids.includes(m.id) && t.bal[m.id]).forEach(m => { throw err(`${m.name} hat noch einen offenen Stand. Bitte erst ausgleichen.`, 409); });
    db.transaction(() => { db.prepare('UPDATE team_members SET active = 0').run(); ids.forEach(i => { const x = db.prepare('SELECT name FROM users WHERE id = ?').get(i); if (!x) throw err('Nutzer nicht gefunden', 404); db.prepare('INSERT INTO team_members (user_id, name, active, added_at) VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO UPDATE SET active = 1, name = excluded.name').run(i, x.name, now()); }); })(); res.json(view(db, { ...u, me: ids.includes(u.id) }));
  }, true));

  app.post('/api/team/entries', wrap((req, res, db, u, mem) => {
    const b = req.body || {}, act = new Set(mem.filter(m => m.active).map(m => m.id)), day = String(b.day || ''), amount = cents(b.amount), text = cut(b.text, 160), cid = cut(b.cid, 60) || null; if (!u.me && !u.boss) throw err('Dafür musst du Mitglied sein.', 403); if (!isDay(day)) throw err('Bitte ein gültiges Datum angeben.'); if (day > today()) throw err('Das Datum liegt in der Zukunft.'); if (!amount) throw err('Bitte einen Betrag eintragen.');
    const who = (x, what) => { x = String(x || ''); if (x !== 'kasse' && !act.has(x)) throw err(`Bitte wählen, ${what}.`); return x; }, lines = {}; let cash = 0; const put = (a, c) => { if (a === 'kasse') cash += c; else lines[a] = (lines[a] || 0) + c; };
    if (b.kind === 'expense') { const by = who(b.by, 'wer bezahlt hat'), S = [...new Set((Array.isArray(b.for) ? b.for : []).map(String))]; if (!text) throw err('Bitte eintragen, wofür das war.'); if (by === 'kasse') cash -= amount; else put(by, amount);
      if (!b.team) { if (!S.length || S.some(x => !act.has(x))) throw err('Bitte wählen, für wen das war.'); Object.entries(split(amount, Object.fromEntries(S.map(x => [x, 1])))).forEach(([x, c]) => put(x, -c)); } insert(db, u, { cid, day, kind: 'expense', text, amount, cash, lines, info: { by, for: b.team ? 'kasse' : S } }); }
    else if (b.kind === 'pay') { const f = who(b.from, 'wer gezahlt hat'), t = who(b.to, 'wer das Geld bekommen hat'); if (f === t) throw err('Beide Seiten sind gleich.'); if (f === 'kasse') { cash -= amount; put(t, -amount); } else if (t === 'kasse') { cash += amount; put(f, amount); } else { put(f, amount); put(t, -amount); } insert(db, u, { cid, day, kind: 'pay', text: text || 'Zahlung', amount, cash, lines, info: { from: f, to: t } }); }
    else if (b.kind === 'income') { if (!text) throw err('Bitte eintragen, woher das Geld kommt.'); const t = who(b.to || 'kasse', 'wer das Geld hat'); if (t === 'kasse') cash += amount; else put(t, -amount); insert(db, u, { cid, day, kind: 'income', text, amount, cash, lines, info: { to: t } }); }
    else throw err('Unbekannte Buchung'); res.json(view(db, u));
  }));
  app.post('/api/team/entries/:id/void', wrap((req, res, db, u) => {
    const e = db.prepare('SELECT * FROM team_entries WHERE id = ?').get(req.params.id); if (!e) throw err('Buchung nicht gefunden', 404); if (e.void_at) throw err('Die Buchung ist schon storniert.', 409); if (!u.boss && (e.user_id !== u.id || e.kind === 'project')) throw err('Stornieren kann, wer es eingetragen hat oder Finanzen bearbeiten darf.', 403);
    db.transaction(() => { db.prepare('UPDATE team_entries SET void_at = ?, void_name = ?, void_why = ? WHERE id = ?').run(now(), u.name, cut((req.body || {}).why, 200) || null, e.id); (J(e.info, {}).expense_ids || []).forEach(i => db.prepare("UPDATE project_expenses SET status = 'open', paid_at = NULL, paid_name = NULL WHERE id = ? AND status = 'paid'").run(i)); })(); res.json(view(db, u));   // Auslagen, die über die Abrechnung erstattet galten, sind wieder offen
  }));

  // ── Projekt abrechnen ──
  const input = (db, g, b, mem) => { const c = cfgOf(db), pc = (v, d) => { const n = v === undefined || v === '' ? d : Number(String(v).replace(',', '.')); if (!(n >= 0 && n <= 100)) throw err('Die Anteile liegen zwischen 0 und 100 %.'); return n; }, s = b.share || {}, share = { kasse: pc(s.kasse, c.kasse), work: pc(s.work, c.work), gear: pc(s.gear, c.gear) }; if (Math.abs(share.kasse + share.work + share.gear - 100) > 0.001) throw err('Die drei Anteile müssen zusammen 100 % ergeben.');
    const ids = new Set(mem.filter(m => m.active).map(m => m.id)), H = b.hours && typeof b.hours === 'object' ? Object.fromEntries(Object.entries(b.hours).map(([k, v]) => { const n = v === '' || v == null ? 0 : Number(String(v).replace(',', '.')); if (!(n >= 0 && n < 1000)) throw err('Bitte gültige Stunden eintragen.'); return [k, n]; })) : g.hours;
    return { share, ids, hours: H, revenue: b.revenue === undefined ? g.revenue : cents(b.revenue || '0'), other: b.other === undefined ? g.other : cents(b.other || '0') }; };
  const calc = (db, p, b, mem) => { const g = gather(db, p), o = input(db, g, b, mem), r = propose(g, o); return { g, o, r }; };
  const strangers = (g, ids) => [...new Set(g.expenses.filter(e => e.status === 'open' && !ids.has(e.user_id)).map(e => e.user_name || '?'))];
  const shape = (db, p, x, mem) => ({ ...x.g, revenue: x.o.revenue, other: x.o.other, hours: x.o.hours, share: x.o.share, ...x.r, strangers: strangers(x.g, x.o.ids), done: !!settled(db, p.id), members: mem.filter(m => m.active) });
  app.post('/api/team/project/:pid/preview', wrap((req, res, db, u, mem) => { const p = proj(db, req.params.pid); res.json(shape(db, p, calc(db, p, req.body || {}, mem), mem)); }, true));
  app.post('/api/team/project/:pid', wrap((req, res, db, u, mem) => {
    const p = proj(db, req.params.pid), b = req.body || {}, x = calc(db, p, b, mem), day = String(b.day || today()); if (settled(db, p.id)) throw err('Dieses Projekt ist schon abgerechnet.', 409); if (!isDay(day) || day > today()) throw err('Bitte ein gültiges Datum angeben.');
    const st = strangers(x.g, x.o.ids); if (st.length) throw err(`Offene Auslagen von ${st.join(', ')}: Diese Personen sind nicht in der Team-Kasse. Bitte erst am Projekt erstatten.`, 409); if (b.open !== undefined && b.open !== x.g.open) throw err('Die Auslagen haben sich inzwischen geändert. Bitte neu öffnen.', 409);
    const pay = {}; Object.entries(b.pay && typeof b.pay === 'object' ? b.pay : Object.fromEntries(Object.entries(x.r.pay).map(([k, c]) => [k, (c / 100).toFixed(2)]))).forEach(([k, v]) => { if (!x.o.ids.has(k)) throw err('Unbekannte Person'); const c = v === '' || v == null ? 0 : cents(v); if (c) pay[k] = c; });
    const to = String(b.to || 'kasse'); if (to !== 'kasse' && !x.o.ids.has(to)) throw err('Bitte wählen, wer das Geld bekommen hat.');
    const lines = { ...pay }, back = {}; let cash = 0; x.g.expenses.filter(e => e.status === 'open').forEach(e => { lines[e.user_id] = (lines[e.user_id] || 0) + e.amount_cents; back[e.user_id] = (back[e.user_id] || 0) + e.amount_cents; }); if (to === 'kasse') cash += x.o.revenue; else lines[to] = (lines[to] || 0) - x.o.revenue;
    // Weitere Kosten und früher Erstattetes: Wer hat das bezahlt? „done“ = steht schon als eigene Buchung in der Kasse
    const by = String(b.costs_by || 'kasse'), rest = x.o.other + x.g.repaid; if (!['kasse', 'done'].includes(by) && !x.o.ids.has(by)) throw err('Bitte wählen, wer die weiteren Kosten bezahlt hat.'); if (by === 'kasse') cash -= rest; else if (by !== 'done') lines[by] = (lines[by] || 0) + rest;
    const out = Object.values(pay).reduce((a, c) => a + c, 0), keep = x.r.profit - out; if (keep < 0 && !b.minus_ok) throw Object.assign(err(`Es würden ${(-keep / 100).toFixed(2).replace('.', ',')} € mehr verteilt, als übrig ist. Die Kasse müsste zuschießen.`, 409), { code: 'minus' });
    if (!x.o.revenue && !out && !Object.keys(back).length) throw err('Es gibt nichts abzurechnen.');
    db.transaction(() => { const ids = x.g.expenses.filter(e => e.status === 'open').map(e => e.id); ids.forEach(i => db.prepare("UPDATE project_expenses SET status = 'paid', paid_at = ?, paid_name = ? WHERE id = ? AND status = 'open'").run(now(), 'Team-Kasse', i)); insert(db, u, { cid: cut(b.cid, 60) || null, day, kind: 'project', text: p.name, amount: x.o.revenue, cash, lines, project_id: p.id, info: { to, pay, back, expense_ids: ids, repaid: x.g.repaid, other: x.o.other, costs_by: rest ? by : null, profit: x.r.profit, keep, share: x.o.share, hours: x.o.hours } }); db.prepare("INSERT INTO team_cfg (k, v) VALUES ('share', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(JSON.stringify(x.o.share)); })(); res.json(view(db, u));
  }, true));

  // ── Wem gehört was? ──
  const gear = db => { const O = owners(db); return { items: db.prepare("SELECT i.id, i.name, i.unit_label, i.bulk, i.qty_total, i.purchase_cents, i.replacement_cents, COALESCE(l.name, 'Ohne Lagerort') AS place, l.owner_user_id AS lo FROM items i LEFT JOIN cases c ON c.id = i.case_id LEFT JOIN locations l ON l.id = COALESCE(i.location_id, c.location_id) WHERE i.deleted_at IS NULL AND COALESCE(i.is_external, 0) = 0 ORDER BY 7 COLLATE NOCASE, i.name COLLATE NOCASE, i.unit_label").all().map(i => ({ id: i.id, name: i.name, unit: i.unit_label || '', place: i.place, qty: i.bulk ? i.qty_total || 0 : 1, value: i.purchase_cents || i.replacement_cents || 0, shares: O.get(i.id) || null })), members: members(db).filter(m => m.active) }; };
  app.get('/api/team/gear', wrap((req, res, db) => res.json(gear(db))));
  app.put('/api/team/gear', wrap((req, res, db, u, mem) => {
    const b = req.body || {}, ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 5000), s = b.shares && typeof b.shares === 'object' ? b.shares : null; if (!ids.length) throw err('Bitte mindestens ein Gerät wählen.'); let o = null;
    if (s) { const act = new Set(mem.filter(m => m.active).map(m => m.id)); o = {}; Object.entries(s).forEach(([k, v]) => { const n = Number(String(v).replace(',', '.')); if (!act.has(k)) throw err('Unbekannte Person'); if (!(n >= 0 && n <= 100)) throw err('Die Anteile liegen zwischen 0 und 100 %.'); if (n) o[k] = Math.round(n * 100) / 100; }); if (Object.values(o).reduce((a, n) => a + n, 0) > 100.01) throw err('Zusammen sind das mehr als 100 %.'); }
    db.transaction(() => ids.forEach(i => { if (!db.prepare('SELECT 1 FROM items WHERE id = ?').get(i)) return; if (!s) db.prepare('DELETE FROM item_owners WHERE item_id = ?').run(i); else db.prepare('INSERT INTO item_owners (item_id, shares) VALUES (?, ?) ON CONFLICT(item_id) DO UPDATE SET shares = excluded.shares').run(i, JSON.stringify(o)); }))(); res.json(gear(db));
  }, true));
}
module.exports = { register, split, plan, propose, totals };
