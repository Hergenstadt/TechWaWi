'use strict';
// Projekt-Controlling: Erlöse aus Belegen gegen Kosten (Arbeitszeit × Stundensatz, Crew-Verpflegung, erfasste Fremdkosten).
const crypto = require('crypto');

const CATS = ['Fremdmiete', 'Subunternehmer', 'Personal extern', 'Transport', 'Reise & Hotel', 'Material', 'Sonstiges'];

function register(app, { getDb, logger }) {
  const db = getDb();
  db.exec(`CREATE TABLE IF NOT EXISTS proj_costs (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, cat TEXT NOT NULL DEFAULT 'Sonstiges', text TEXT NOT NULL,
    amount_cents INTEGER NOT NULL, planned INTEGER NOT NULL DEFAULT 0, date TEXT,
    created_by TEXT, created_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_pcost_project ON proj_costs(project_id);`);
  const bad = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
  const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error(`[Controlling] ${req.method} ${req.path}: ${e.message}`); res.status(500).json({ error: 'Serverfehler' }); } };
  const has = t => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
  const txt = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
  // „1.234,50“ und „1234.50“ verstehen
  const cents = v => { let s = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const x = Math.round(parseFloat(s) * 100); return isNaN(x) ? null : x; };

  function need(pid) {
    const p = db.prepare('SELECT id, name FROM projects WHERE id = ?').get(pid); if (!p) bad('Projekt nicht gefunden', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'controlling'").get(pid);
    if (!m || m.removed) bad('Controlling ist in diesem Projekt nicht aktiviert.');
    return p;
  }

  function summary(pid) {
    // Erlöse: abgeschlossene Rechnungen ohne Storno (netto); Plan: Auftragsbestätigungen, sonst nicht abgelehnte Angebote
    const docs = has('documents') ? db.prepare("SELECT id, type, number, title, status, net_cents, gross_cents, doc_date, cancelled_by_document_id FROM documents WHERE project_id = ? AND status != 'draft' AND type IN ('offer','order','invoice') ORDER BY doc_date").all(pid) : [];
    const paidOf = id => has('payments') ? db.prepare('SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE document_id = ?').get(id).s : 0;
    const inv = docs.filter(d => d.type === 'invoice' && !d.cancelled_by_document_id).map(d => ({ ...d, paid_cents: paidOf(d.id) }));
    const orders = docs.filter(d => d.type === 'order'), offers = docs.filter(d => d.type === 'offer' && d.status !== 'declined');
    const plan = orders.length ? orders : offers;
    const revenue = inv.reduce((a, d) => a + d.net_cents, 0), paid = inv.reduce((a, d) => a + d.paid_cents, 0), planRevenue = plan.reduce((a, d) => a + d.net_cents, 0);

    // Arbeitszeit × Satz je Person
    const staff = [];
    if (has('time_entries')) {
      const rates = has('time_rates') ? Object.fromEntries(db.prepare('SELECT user_id, rate_cents FROM time_rates').all().map(r => [String(r.user_id), r.rate_cents])) : {};
      const by = {};
      db.prepare('SELECT user_id, user_name, start_at, end_at, break_min FROM time_entries WHERE project_id = ? AND end_at IS NOT NULL').all(pid).forEach(t => {
        const min = Math.max(0, (Date.parse(t.end_at) - Date.parse(t.start_at)) / 60000 - (t.break_min || 0));
        const k = String(t.user_id); (by[k] = by[k] || { user_id: k, name: t.user_name || '?', min: 0 }).min += min;
      });
      Object.values(by).forEach(x => { const r = rates[x.user_id] || 0; staff.push({ name: x.name, hours: Math.round(x.min / 6) / 10, rate_cents: r, cost_cents: Math.round(x.min / 60 * r) }); });
      staff.sort((a, b) => b.cost_cents - a.cost_cents);
    }
    const catering = has('cater_items') ? db.prepare("SELECT COALESCE(SUM(price_cents),0) s FROM cater_items WHERE project_id = ? AND status = 'gekauft'").get(pid).s : 0;
    const costs = db.prepare('SELECT * FROM proj_costs WHERE project_id = ? ORDER BY planned, COALESCE(date, created_at)').all(pid);
    const staffCost = staff.reduce((a, x) => a + x.cost_cents, 0);
    const extra = costs.filter(c => !c.planned).reduce((a, c) => a + c.amount_cents, 0), extraPlan = costs.filter(c => c.planned).reduce((a, c) => a + c.amount_cents, 0);
    const ex = require('./expenses').sumOf(db, pid); // Auslagen und Fahrten der Leute (seit 3.411.18)
    const cost = staffCost + catering + extra + extraPlan + ex.s; // geplante Fremdkosten zählen mit, bis sie gelöscht oder gebucht sind
    const base = revenue || planRevenue, margin = base - cost;
    return {
      revenue_cents: revenue, paid_cents: paid, plan_revenue_cents: planRevenue, plan_source: orders.length ? 'Auftragsbestätigung' : offers.length ? 'Angebot' : '',
      invoices: inv.map(d => ({ id: d.id, number: d.number, title: d.title, net_cents: d.net_cents, paid_cents: d.paid_cents, date: d.doc_date })),
      staff, staff_cost_cents: staffCost, no_rate: staff.filter(x => !x.rate_cents).map(x => x.name),
      catering_cents: catering, expenses_cents: ex.s, expenses_n: ex.n, costs, extra_cents: extra, extra_plan_cents: extraPlan,
      cost_cents: cost, margin_cents: margin, margin_pct: base ? Math.round(margin / base * 1000) / 10 : null, basis: revenue ? 'Rechnungen' : planRevenue ? 'Plan' : '',
      cats: CATS
    };
  }

  app.get('/api/controlling/:pid', wrap((req, res) => { need(req.params.pid); res.json(summary(req.params.pid)); }));
  app.post('/api/controlling/:pid/costs', wrap((req, res) => {
    need(req.params.pid); const b = req.body || {}, t = txt(b.text, 160), c = cents(b.amount);
    if (!t) bad('Bitte eine Bezeichnung eintragen.'); if (c == null) bad('Bitte einen Betrag eintragen.');
    db.prepare('INSERT INTO proj_costs (id, project_id, cat, text, amount_cents, planned, date, created_by, created_name) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(crypto.randomUUID(), req.params.pid, CATS.includes(b.cat) ? b.cat : 'Sonstiges', t, c, b.planned ? 1 : 0, /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : null, String(req.user.userId || req.user.id || ''), req.user.name || '');
    res.json(summary(req.params.pid));
  }));
  app.put('/api/controlling/costs/:id', wrap((req, res) => {
    const r = db.prepare('SELECT * FROM proj_costs WHERE id = ?').get(req.params.id); if (!r) bad('Eintrag nicht gefunden', 404); need(r.project_id); const b = req.body || {};
    const c = b.amount !== undefined ? cents(b.amount) : r.amount_cents; if (c == null) bad('Bitte einen Betrag eintragen.');
    db.prepare('UPDATE proj_costs SET cat=?, text=?, amount_cents=?, planned=?, date=? WHERE id=?').run(b.cat !== undefined && CATS.includes(b.cat) ? b.cat : r.cat, b.text !== undefined ? (txt(b.text, 160) || r.text) : r.text, c, b.planned !== undefined ? (b.planned ? 1 : 0) : r.planned, b.date !== undefined ? (/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : null) : r.date, r.id);
    res.json(summary(r.project_id));
  }));
  app.delete('/api/controlling/costs/:id', wrap((req, res) => {
    const r = db.prepare('SELECT * FROM proj_costs WHERE id = ?').get(req.params.id); if (!r) bad('Eintrag nicht gefunden', 404); need(r.project_id);
    db.prepare('DELETE FROM proj_costs WHERE id = ?').run(r.id); res.json(summary(r.project_id));
  }));
}
module.exports = { register };
