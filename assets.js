// Bestandswert und Auswertungen (seit 3.330): Anschaffungspreis, Kaufdatum und Nutzungsdauer je Artikel,
// lineare Abschreibung mit Restwert, Ausleihen und Mietumsatz je Artikel sowie interne Reports für die Statistik.
// Die Nutzungsdauer ist nur ein Rechenwert für die interne Übersicht, keine steuerliche AfA; Jahre klärt der Steuerberater.
function register(app, { getDb, logger }) {
  const db = getDb();
  ['purchase_cents INTEGER', 'purchase_date TEXT', 'life_years REAL'].forEach(c => { try { db.exec('ALTER TABLE items ADD COLUMN ' + c); } catch (e) {} });
  db.exec('CREATE TABLE IF NOT EXISTS asset_cfg (k TEXT PRIMARY KEY, v TEXT)');

  const bad = (m, s = 400) => { throw Object.assign(new Error(m), { status: s }); };
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Bestandswert] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler: ' + e.message }); } };
  const moneyOk = req => !!(req.permLevel && req.permLevel(['documents', 'billing-stats', 'finances', 'prices']) >= 1);
  const needMoney = req => { if (!moneyOk(req)) bad('Dafür fehlt das Recht auf Preise oder Statistik.', 403); };
  const safe = (f, d) => { try { return f(); } catch (e) { return d; } };
  const day = d => d.toISOString().slice(0, 10);
  const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
  const DAY = 864e5, today = () => day(new Date());
  const span = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY));

  function cfg() {
    const o = { default_years: 5, cat_years: {} };
    db.prepare('SELECT k, v FROM asset_cfg').all().forEach(r => { try { o[r.k] = JSON.parse(r.v); } catch (e) {} });
    o.default_years = Math.min(50, Math.max(1, +o.default_years || 5));
    if (!o.cat_years || typeof o.cat_years !== 'object') o.cat_years = {};
    return o;
  }
  // Lineare Abschreibung auf 0 über die Nutzungsdauer, ab Kaufdatum (sonst Anlagedatum im Programm)
  function value(it, c, t = today()) {
    if (it.purchase_cents == null) return null;
    const start = isDay(it.purchase_date) ? it.purchase_date : String(it.created_at || t).slice(0, 10);
    const own = +it.life_years > 0, cat = it.category_id && +c.cat_years[it.category_id] > 0;
    const years = own ? +it.life_years : cat ? +c.cat_years[it.category_id] : c.default_years;
    const frac = Math.min(1, Math.max(0, span(start, t) / 365.25 / years));
    return { start, years, years_src: own ? 'Artikel' : cat ? 'Kategorie' : 'Standard', frac, residual_cents: Math.round(it.purchase_cents * (1 - frac)), per_year_cents: Math.round(it.purchase_cents / years) };
  }
  const finalInv = "d.type IN ('invoice','cancellation') AND d.status != 'draft'";

  app.get('/api/assets/cfg', wrap((req, res) => {
    needMoney(req); const c = cfg();
    res.json({ ...c, categories: db.prepare('SELECT id, name, icon FROM categories ORDER BY name COLLATE NOCASE').all() });
  }));
  app.put('/api/assets/cfg', wrap((req, res) => {
    needMoney(req); const b = req.body || {}, ins = db.prepare('INSERT INTO asset_cfg (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v');
    if (b.default_years != null) ins.run('default_years', JSON.stringify(Math.min(50, Math.max(1, +b.default_years || 5))));
    if (b.cat_years && typeof b.cat_years === 'object') {
      const o = {}; Object.keys(b.cat_years).forEach(k => { const y = +b.cat_years[k]; if (y > 0 && y <= 50 && /^[\w-]{1,60}$/.test(k)) o[k] = y; });
      ins.run('cat_years', JSON.stringify(o));
    }
    res.json({ ok: true, ...cfg() });
  }));

  app.get('/api/assets/item/:id', wrap((req, res) => {
    needMoney(req);
    const it = db.prepare('SELECT id, name, category_id, created_at, purchase_cents, purchase_date, life_years, replacement_cents FROM items WHERE id = ?').get(req.params.id);
    if (!it) bad('Artikel nicht gefunden', 404);
    const c = cfg(), v = value(it, c);
    const rentals = db.prepare("SELECT COUNT(*) c FROM checkouts WHERE item_id = ? AND action = 'checkout'").get(it.id).c;
    const revenue = safe(() => db.prepare(`SELECT COALESCE(SUM(ROUND(l.total_cents * (1 - COALESCE(l.discount_pct, 0) / 100.0))), 0) s FROM document_lines l JOIN documents d ON d.id = l.document_id WHERE l.kind = 'item' AND l.ref_id = ? AND ${finalInv}`).get(it.id).s, null);
    res.json({
      purchase_cents: it.purchase_cents, purchase_date: it.purchase_date || null, life_years: it.life_years || null, replacement_cents: it.replacement_cents,
      default_years: c.default_years, ...(v ? { years: v.years, years_src: v.years_src, start: v.start, dep_pct: Math.round(v.frac * 100), residual_cents: v.residual_cents, per_year_cents: v.per_year_cents } : {}),
      rentals, revenue_cents: revenue,
      amortization: it.purchase_cents && revenue != null ? revenue / it.purchase_cents : null,
      per_use_cents: it.purchase_cents && rentals ? Math.round(it.purchase_cents / rentals) : null
    });
  }));
  app.put('/api/assets/item/:id', wrap((req, res) => {
    needMoney(req);
    const it = db.prepare('SELECT id, product_id FROM items WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!it) bad('Artikel nicht gefunden', 404);
    const b = req.body || {}, cents = v => (v === null || v === '' || v === undefined ? null : Math.max(0, Math.round(+v)));
    const pc = cents(b.purchase_cents), ly = b.life_years === null || b.life_years === '' || b.life_years === undefined ? null : +b.life_years;
    if (pc != null && !Number.isFinite(pc)) bad('Bitte einen gültigen Anschaffungspreis eintragen.');
    if (ly != null && !(ly > 0 && ly <= 50)) bad('Die Nutzungsdauer liegt zwischen 1 und 50 Jahren.');
    if (b.purchase_date && !isDay(b.purchase_date)) bad('Bitte ein gültiges Kaufdatum wählen.');
    db.prepare('UPDATE items SET purchase_date = ? WHERE id = ?').run(b.purchase_date || null, it.id);
    // Preis und Nutzungsdauer gelten für alle Exemplare eines Produkts (wie die Mietpreise)
    if (it.product_id) db.prepare('UPDATE items SET purchase_cents = ?, life_years = ? WHERE product_id = ?').run(pc, ly, it.product_id);
    else db.prepare('UPDATE items SET purchase_cents = ?, life_years = ? WHERE id = ?').run(pc, ly, it.id);
    res.json({ ok: true });
  }));

  // ─── Interne Reports (Statistik → Bestand & Auslastung) ───
  app.get('/api/assets/report', wrap((req, res) => {
    const money = moneyOk(req), t = today();
    let from = isDay(req.query.from) ? req.query.from : t.slice(0, 4) + '-01-01', to = isDay(req.query.to) ? req.query.to : t;
    if (to < from) [from, to] = [to, from];
    const days = span(from, to) + 1, pTo = day(new Date(Date.parse(from) - DAY)), pFrom = day(new Date(Date.parse(from) - days * DAY));
    const c = cfg();
    const items = db.prepare(`SELECT i.id, i.name, i.category_id, i.created_at, i.condition, i.purchase_cents, i.purchase_date, i.life_years, i.replacement_cents, i.checked_out_by,
        COALESCE(cat.name, 'Ohne Kategorie') AS cat FROM items i LEFT JOIN categories cat ON cat.id = i.category_id
        WHERE i.deleted_at IS NULL AND COALESCE(i.is_external, 0) = 0 AND COALESCE(i.is_fixed_installed, 0) = 0`).all();
    const byId = new Map(items.map(i => [i.id, { ...i, out: 0, moves: 0 }]));
    // Ausleihen und Tage draußen im Zeitraum aus Buchung/Rückgabe-Paaren
    const ev = db.prepare("SELECT item_id, action, created_at FROM checkouts WHERE item_id IS NOT NULL AND created_at <= ? ORDER BY item_id, created_at").all(to + ' 23:59:59');
    const openSince = new Map(); let movesPrev = 0, moves = 0; const perMonth = {};
    const clip = (a, b) => Math.max(0, Math.round((Math.min(Date.parse(b), Date.parse(to + 'T23:59:59')) - Math.max(Date.parse(a), Date.parse(from))) / DAY * 10) / 10);
    ev.forEach(e => {
      const d = String(e.created_at).slice(0, 10), o = byId.get(e.item_id);
      if (e.action === 'checkout') {
        if (d >= from && d <= to) { moves++; if (o) o.moves++; const m = d.slice(0, 7); perMonth[m] = (perMonth[m] || 0) + 1; }
        else if (d >= pFrom && d <= pTo) movesPrev++;
        openSince.set(e.item_id, e.created_at.replace(' ', 'T'));
      } else if (e.action === 'return' && openSince.has(e.item_id)) {
        if (o) o.out += clip(openSince.get(e.item_id), e.created_at.replace(' ', 'T'));
        openSince.delete(e.item_id);
      }
    });
    openSince.forEach((a, id) => { const o = byId.get(id); if (o) o.out += clip(a, t + 'T23:59:59'); });

    const list = [...byId.values()], rows = list.map(i => ({ ...i, v: value(i, c, to) }));
    const cats = {}; rows.forEach(i => {
      const k = cats[i.cat] = cats[i.cat] || { name: i.cat, count: 0, moves: 0, out: 0, purchase_cents: 0, residual_cents: 0 };
      k.count++; k.moves += i.moves; k.out += i.out;
      if (money && i.v) { k.purchase_cents += i.purchase_cents; k.residual_cents += i.v.residual_cents; }
    });
    const fresh = rows.filter(i => String(i.created_at).slice(0, 10) <= from);
    const idle = fresh.filter(i => !i.moves && i.condition !== 'defekt');
    const top = [...rows].filter(i => i.out > 0).sort((a, b) => b.out - a.out).slice(0, 12)
      .map(i => ({ id: i.id, name: i.name, cat: i.cat, out: Math.round(i.out * 10) / 10, moves: i.moves, util: Math.min(1, i.out / days) }));
    const defects = rows.filter(i => i.condition === 'defekt').map(i => ({ id: i.id, name: i.name, cat: i.cat }));

    const out = {
      from, to, days, prev: { from: pFrom, to: pTo }, money, today: t,
      stock: { count: rows.length, out_now: rows.filter(i => i.checked_out_by).length, defective: defects.length, idle: idle.length },
      moves: { total: moves, prev: movesPrev, per_month: perMonth, per_day: Math.round(moves / days * 10) / 10 },
      avg_util: rows.length ? Math.min(1, rows.reduce((a, i) => a + i.out, 0) / days / rows.length) : 0,
      top, categories: Object.values(cats).sort((a, b) => b.moves - a.moves || b.count - a.count),
      idle: idle.sort((a, b) => (b.purchase_cents || 0) - (a.purchase_cents || 0) || String(a.created_at).localeCompare(String(b.created_at))).slice(0, 15).map(i => ({ id: i.id, name: i.name, cat: i.cat, since: String(i.created_at).slice(0, 10), ...(money ? { purchase_cents: i.purchase_cents } : {}) })),
      defects: defects.slice(0, 15),
      projects: safe(() => {
        const p = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(julianday(MIN(COALESCE(end_date, start_date), ?)) - julianday(MAX(start_date, ?)) + 1), 0) d FROM projects WHERE deleted_at IS NULL AND start_date IS NOT NULL AND start_date <= ? AND COALESCE(end_date, start_date) >= ?").get(to, from, to, from);
        return { count: p.n, days: Math.round(p.d) };
      }, { count: 0, days: 0 }),
      people: safe(() => {
        const hrs = db.prepare("SELECT user_name, start_at, end_at, break_min FROM time_entries WHERE end_at IS NOT NULL AND start_at >= ? AND start_at <= ?").all(from, to + 'T23:59:59');
        const by = {}; let tot = 0;
        hrs.forEach(h => { const m = Math.max(0, (Date.parse(h.end_at) - Date.parse(h.start_at)) / 60000 - (h.break_min || 0)); tot += m; by[h.user_name || '?'] = (by[h.user_name || '?'] || 0) + m; });
        return { hours: Math.round(tot / 6) / 10, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, m]) => ({ name: n, hours: Math.round(m / 6) / 10 })) };
      }, { hours: 0, top: [] })
    };
    if (money) {
      const w = rows.filter(i => i.v);
      out.value = { with_price: w.length, without_price: rows.length - w.length, purchase_cents: w.reduce((a, i) => a + i.purchase_cents, 0), residual_cents: w.reduce((a, i) => a + i.v.residual_cents, 0),
        replacement_cents: rows.reduce((a, i) => a + (i.replacement_cents || 0), 0), dep_period_cents: w.reduce((a, i) => a + Math.round(i.purchase_cents / i.v.years * Math.min(1, days / 365.25)), 0) };
      out.revenue = safe(() => {
        const q = (a, b) => db.prepare(`SELECT COALESCE(SUM(d.net_cents), 0) s, COUNT(*) n FROM documents d WHERE ${finalInv} AND d.doc_date >= ? AND d.doc_date <= ?`).get(a, b);
        const cur = q(from, to), prv = q(pFrom, pTo);
        return { net_cents: cur.s, count: cur.n, prev_net_cents: prv.s };
      }, null);
    }
    res.json(out);
  }));

  // Kabel & Kleinmaterial (geschätzt) für Angebote: Plan-Meter × Satz je Kabelart, Rückfall Prozent der Gerätemiete, oder Pauschale.
  const CAB_TYPES = { strom: 'Strom', audio: 'Audio', dmx: 'DMX', netz: 'Netzwerk', video: 'Video' };
  const CAB_DEF = { mode: 'auto', pct: 8, flat_cents: 0, rates: { strom: 120, audio: 90, dmx: 80, netz: 70, video: 150 } }; // Satz in Cent je Meter (Einsatzpreis, nicht Einkauf)
  const cabCfg = () => { const r = safe(() => db.prepare("SELECT v FROM asset_cfg WHERE k = 'cable'").get(), null); let c = {}; try { c = JSON.parse(r && r.v || '{}'); } catch (e) {} return Object.assign({}, CAB_DEF, c, { rates: Object.assign({}, CAB_DEF.rates, c.rates || {}) }); };
  const planMeters = pid => { const out = {}; let plans = 0;
    safe(() => db.prepare("SELECT data FROM project_plans WHERE project_id = ? AND kind = 'site'").all(pid), []).forEach(r => { let d; try { d = JSON.parse(r.data); } catch (e) { return; } plans++;
      const res = ((d.settings && d.settings.reserve) != null ? d.settings.reserve : 10);
      (d.cables || []).forEach(c => { const p = c.pts || []; let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); L += (c.vs || []).reduce((a, v) => a + Math.abs(v.m || 0), 0);
        L *= 1 + (c.reserve != null ? c.reserve : res) / 100; if (L > 0) out[c.type || 'dmx'] = (out[c.type || 'dmx'] || 0) + L; }); });
    return { meters: out, plans }; };
  app.get('/api/assets/cable-cfg', wrap((req, res) => { needMoney(req); res.json(Object.assign({ types: CAB_TYPES }, cabCfg())); }));
  app.put('/api/assets/cable-cfg', wrap((req, res) => { needMoney(req); const b = req.body || {}, c = cabCfg();
    if (['auto', 'plan', 'pct', 'flat'].includes(b.mode)) c.mode = b.mode;
    if (b.pct != null) c.pct = Math.max(0, Math.min(100, Number(b.pct) || 0));
    if (b.flat_cents != null) c.flat_cents = Math.max(0, Math.round(Number(b.flat_cents) || 0));
    if (b.rates) Object.keys(CAB_TYPES).forEach(k => { if (b.rates[k] != null) c.rates[k] = Math.max(0, Math.round(Number(b.rates[k]) || 0)); });
    db.prepare("INSERT INTO asset_cfg (k, v) VALUES ('cable', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(JSON.stringify(c)); res.json(c); }));
  app.get('/api/assets/cable-estimate', wrap((req, res) => { needMoney(req); const c = cabCfg(), base = Math.max(0, parseInt(req.query.base_cents) || 0), pid = req.query.project_id;
    const pm = pid ? planMeters(pid) : { meters: {}, plans: 0 }, tot = Object.values(pm.meters).reduce((a, b) => a + b, 0);
    const planCents = Math.round(Object.entries(pm.meters).reduce((a, [k, m]) => a + m * (c.rates[k] || 0), 0)), pctCents = Math.round(base * c.pct / 100);
    let mode = c.mode; if (mode === 'auto') mode = tot > 0 ? 'plan' : 'pct';
    if (mode === 'plan' && !tot) mode = 'pct';
    const cents = mode === 'plan' ? planCents : mode === 'flat' ? c.flat_cents : pctCents;
    const lines = mode === 'plan' ? Object.entries(pm.meters).map(([k, m]) => `${Math.round(m)} m ${CAB_TYPES[k] || k}`).join(', ') : mode === 'pct' ? `${String(c.pct).replace('.', ',')} % der Gerätemiete` : 'Pauschale';
    res.json({ mode, cents: Math.round(cents / 100) * 100 === cents ? cents : Math.round(cents / 100) * 100, basis: lines, meters: pm.meters, plans: pm.plans, plan_cents: planCents, pct_cents: pctCents }); }));
}
module.exports = { register };
