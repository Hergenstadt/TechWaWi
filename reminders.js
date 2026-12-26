// ═══════════════════════════════════════════════════════════════════════════════
// Erinnerungen per E-Mail (seit 3.411.13): höchstens eine Mail am Tag und Nutzer. Verschickt wird nur, wenn etwas Neues dazugekommen
// ist; montags kommt alles Offene noch einmal. Jeder sieht nur, was seine Rechte hergeben. Einstellungen: settings.json, Schlüssel „mail“.
// ═══════════════════════════════════════════════════════════════════════════════
const checks = require('./checks'), mailer = require('./mailer'), perms = require('./perms'), bulk = require('./bulk');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const { today, addDays, de } = checks, when = d => d === today() ? 'heute' : d === addDays(today(), 1) ? 'morgen' : 'am ' + de(d);

function collect(db, user) {
  const p = perms.effective(db, user), can = (t, l) => user.role === 'admin' || (p[t] || 0) >= l, t = today(), out = [];
  const add = (title, rows) => { if (rows.length) out.push({ title, rows }); };
  const safe = fn => { try { return fn(); } catch (e) { require('./logger').error('[E-Mail] Abfrage', e); return []; } };
  add('Noch bei dir', safe(() => db.prepare(`SELECT i.id, i.name, i.checked_out_at, p.name AS pn, COALESCE(NULLIF(p.end_date, ''), p.start_date) AS pe FROM items i LEFT JOIN projects p ON p.id = i.checked_out_project_id
      WHERE i.deleted_at IS NULL AND i.checked_out_by = ? AND (COALESCE(NULLIF(p.end_date, ''), NULLIF(p.start_date, '')) < ? OR (p.id IS NULL AND i.checked_out_at < ?)) ORDER BY i.checked_out_at`).all(user.id, t, new Date(Date.now() - 14 * 864e5).toISOString()))
    .map(r => ({ key: `out:${r.id}:${r.checked_out_at}`, text: r.name, sub: r.pn ? `Projekt „${r.pn}“ endete am ${de(r.pe)}` : `seit ${de(String(r.checked_out_at).slice(0, 10))} ausgeliehen`, href: '/item-detail.html?id=' + r.id })));
  add('Deine Aufgaben', safe(() => require('./tasks').mine(db, user.id)).filter(r => r.due && r.due <= addDays(t, 3)).map(r => ({ key: `task:${r.id}:${r.due < t ? 'late' : 'soon'}:${r.due}`, text: r.title, sub: `${r.project_name}, ${r.due < t ? 'überfällig seit ' + de(r.due) : 'fällig ' + when(r.due)}`, href: '/project-detail.html?id=' + r.project_id })));
  add('Deine Schichten', safe(() => require('./crew').shiftsOfUser(db, user)).filter(s => s.can && (s.state === 'ask' || (s.state !== 'no' && s.day <= addDays(t, 1)))).map(s => ({ key: `myshift:${s.id}:${s.state}:${s.day}`, text: s.name, sub: `${s.project_name}, ${when(s.day)}${s.t_from ? ' ' + s.t_from : ''}${s.state === 'ask' ? ', Antwort offen' + (s.reply_by ? ' bis ' + de(s.reply_by) : '') : ''}`, href: '/my-day.html?day=' + s.day })));
  if (can('projects', 2)) add('Wetter und Wind', safe(() => require('./weather').warnings(db)));
  if (can('documents', 1)) add('Antworten auf Angebote', safe(() => require('./offerlink').fresh(db)).map(o => ({ key: `oa:${o.id}:${o.at}`, text: `${o.customer} ${require('./offerlink').WORD[o.state]}`, sub: o.number || '', href: '/document.html?id=' + o.id })));
  if (can('documents', 2)) add('Angebote ohne Antwort', safe(() => require('./followup').due(db)).filter(o => !o.past).map(o => ({ key: `offer:${o.id}:${o.due}`, text: `${o.number || 'Angebot'}, ${o.name}`, sub: `vom ${de(o.doc_date || t)}${o.valid_until ? ', gültig bis ' + de(o.valid_until) : ''}${o.n ? `, ${o.n}× nachgefasst` : ''}`, href: '/documents.html?follow=1' })));
  if (can('finances', 2) || can('documents', 2)) add('Auslagen warten auf Erstattung', safe(() => require('./expenses').waiting(db)).map(r => ({ key: `exp:${r.pid}:${r.user_id}:${r.n}`, text: `${r.user_name || '?'}: ${(r.s / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}`, sub: `${r.pn}, ${r.n === 1 ? '1 Eintrag' : r.n + ' Einträge'}`, href: '/project-detail.html?id=' + r.pid })));
  if (can('items', 2)) add('Probleme gemeldet', safe(() => require('./guides').openReports(db)).map(r => ({ key: 'greport:' + r.id, text: r.title, sub: r.text.slice(0, 140), href: '/repairs.html' })));
  if (can('items', 2)) add('Versicherungen laufen ab', safe(() => require('./insurance').expiring(db)).map(p => ({ key: `policy:${p.id}:${p.until}`, text: p.name, sub: `${p.until < t ? 'abgelaufen am' : 'läuft bis'} ${de(p.until)}`, href: '/insurance.html' })));
  if (can('projects', 2)) add('Schichten brauchen dich', safe(() => require('./crew').warnings(db)));
  if (can('projects', 1)) {
    // Offene Positionen eines Projekts: noch zu packen bzw. gepackt und noch nicht zurück
    const state = id => db.prepare(`SELECT pi.item_id, pi.qty, pi.packed_at, i.bulk, COALESCE(i.checked_out_by, c.checked_out_by) AS o FROM project_items pi LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id
        WHERE pi.project_id = ? AND pi.return_status = 'pending'`).all(id).reduce((n, r) => { const out = r.bulk ? bulk.outForRef(db, r.item_id, id) : r.packed_at || r.o ? 1 : 0; if (out < (r.bulk ? r.qty || 1 : 1)) n.pack++; if (out > 0) n.back++; return n; }, { pack: 0, back: 0 });
    add('Startet bald, noch nicht gepackt', safe(() => db.prepare(`SELECT p.id, p.name, p.start_date FROM projects p WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.start_date >= ? AND p.start_date <= ? ORDER BY p.start_date`).all(t, addDays(t, 2)).map(r => ({ ...r, n: state(r.id).pack }))).filter(r => r.n > 0)
      .map(r => ({ key: `pack:${r.id}:${r.start_date}`, text: r.name, sub: `startet ${when(r.start_date)}, ${r.n} ${r.n === 1 ? 'Position' : 'Positionen'} offen`, href: '/project-detail.html?id=' + r.id })));
    add('Rückgabe offen', safe(() => db.prepare(`SELECT p.id, p.name, COALESCE(NULLIF(p.end_date, ''), p.start_date) AS e
        FROM projects p WHERE p.deleted_at IS NULL AND p.status = 'active' AND COALESCE(NULLIF(p.end_date, ''), NULLIF(p.start_date, '')) < ? ORDER BY e DESC LIMIT 30`).all(t).map(r => ({ ...r, n: state(r.id).back }))).filter(r => r.n > 0)
      .map(r => ({ key: `back:${r.id}:${r.e}`, text: r.name, sub: `endete am ${de(r.e)}, ${r.n} ${r.n === 1 ? 'Position' : 'Positionen'} noch nicht zurück`, href: '/project-detail.html?id=' + r.id })));
  }
  if (can('projects', 1)) add('Noch bei Helfern', safe(() => db.prepare(`SELECT p.id, p.name, COUNT(*) AS n, GROUP_CONCAT(DISTINCT l.person_name) AS who FROM event_loans l JOIN projects p ON p.id = l.project_id WHERE l.back_at IS NULL AND p.deleted_at IS NULL AND COALESCE(NULLIF(p.end_date, ''), NULLIF(p.start_date, '')) < ? GROUP BY p.id ORDER BY p.end_date DESC LIMIT 20`).all(t))
    .map(r => ({ key: `loan:${r.id}:${r.n}`, text: r.name, sub: `${r.n} ${r.n === 1 ? 'Teil' : 'Teile'} bei ${String(r.who).split(',').slice(0, 4).join(', ')}`, href: '/event.html?id=' + r.id + '&tab=loans' })));
  if (can('items', 2)) {
    safe(() => checks.syncCategories(db)); const L = safe(() => checks.list(db)), m = r => ({ text: r.name + (r.unit_label ? ' · ' + r.unit_label : ''), href: '/item-detail.html?id=' + r.item_id });
    add('Prüfung überfällig', L.filter(r => r.state === 'late').map(r => ({ ...m(r), key: `late:${r.plan_id}:${r.item_id}:${r.next_at}`, sub: `${r.plan}, fällig seit ${de(r.next_at)}` })));
    add('Prüfung bald fällig', L.filter(r => r.state === 'soon').map(r => ({ ...m(r), key: `soon:${r.plan_id}:${r.item_id}:${r.next_at}`, sub: `${r.plan}, fällig ${when(r.next_at)}` })));
    add('Garantie läuft ab', safe(() => require('./itemfile').ending(db, t, addDays(t, 30))).map(r => ({ key: `war:${r.id}:${r.warranty_until}`, text: r.name + (r.unit_label ? ' · ' + r.unit_label : ''), sub: `${when(r.warranty_until)}, Mängel vorher melden`, href: '/device-file.html?id=' + r.id })));
    add('Reparatur sollte zurück sein', safe(() => db.prepare("SELECT r.id, r.item_id, COALESCE(i.name, r.item_name) AS name, r.place, r.due FROM repairs r LEFT JOIN items i ON i.id = r.item_id WHERE r.status IN ('open','repair') AND r.due < ? ORDER BY r.due").all(t))
      .map(r => ({ key: `rep:${r.id}:${r.due}`, text: r.name, sub: `erwartet am ${de(r.due)}${r.place ? ', bei ' + r.place : ''}`, href: '/repairs.html?item=' + r.item_id })));
  }
  add('Deine offenen Tickets', safe(() => db.prepare("SELECT id, number, text FROM feedback_items WHERE COALESCE(status, 'open') NOT IN ('done', 'idea') AND assigned_to = ? ORDER BY number").all(user.id))
    .map(r => ({ key: `tick:${r.id}`, text: `#${r.number} ${String(r.text).split('\n')[0].slice(0, 120)}`, sub: '', href: '/settings.html#feedback' })));
  return out;
}
function compose(user, sections, base) {
  const MAX = 15, n = sections.reduce((a, s) => a + s.rows.length, 0), link = h => base ? base.replace(/\/+$/, '') + h : '';
  const text = [`Hallo ${user.name},`, '', ...sections.flatMap(s => [s.title, ...s.rows.slice(0, MAX).map(r => `- ${r.text}${r.sub ? ' (' + r.sub + ')' : ''}`), ...(s.rows.length > MAX ? [`  und ${s.rows.length - MAX} weitere`] : []), '']), ...(base ? [base] : [])].join('\n');
  const html = `<!doctype html><html lang="de"><body style="margin:0;padding:24px 12px;background:#f2f2f7;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1c1c1e"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:22px 24px">
<p style="margin:0 0 4px;font-size:16px">Hallo ${esc(user.name)},</p><p style="margin:0 0 8px;font-size:14px;color:#6b6b70">das steht im TechWaWi an.</p>
${sections.map(s => `<h2 style="font-size:16px;margin:20px 0 6px">${esc(s.title)}</h2>${s.rows.slice(0, MAX).map(r => `<div style="padding:8px 0;border-top:1px solid #e5e5ea;font-size:15px">${base ? `<a href="${esc(link(r.href))}" style="color:#0a66d6;text-decoration:none">${esc(r.text)}</a>` : esc(r.text)}${r.sub ? `<div style="font-size:13px;color:#6b6b70">${esc(r.sub)}</div>` : ''}</div>`).join('')}${s.rows.length > MAX ? `<div style="font-size:13px;color:#6b6b70;padding-top:6px">und ${s.rows.length - MAX} weitere</div>` : ''}`).join('\n')}
<p style="margin:22px 0 0;font-size:12px;color:#6b6b70">Wer diese Mail bekommt, stellt ein Admin unter Einstellungen, System ein.</p></div></body></html>`;
  return { to: user.email, subject: n === 1 ? `TechWaWi: ${sections[0].title}` : `TechWaWi: ${n} offene Punkte`, text, html };
}

function register(app, { getDb, logger, requireAdmin, loadSettings, saveSettings }) {
  getDb().exec('CREATE TABLE IF NOT EXISTS mail_sent (user_id TEXT NOT NULL, key TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (user_id, key))');
  const DEF = { enabled: false, host: '', port: 587, security: 'starttls', user: '', from: '', hour: 7, users: [] };
  const cfg = () => ({ ...DEF, ...(loadSettings().mail || {}) });
  const flag = { get: k => { try { return JSON.parse(getDb().prepare('SELECT value FROM system_flags WHERE key = ?').get(k).value); } catch (e) { return null; } }, set: (k, v) => getDb().prepare('INSERT INTO system_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, JSON.stringify(v)) };
  const base = c => loadSettings().oidc_public_url || c.origin || '';
  const people = db => db.prepare('SELECT id, name, email, role FROM users ORDER BY name COLLATE NOCASE').all();

  async function run(force) {
    const db = getDb(), c = cfg(), monday = new Date().getDay() === 1, jobs = [];
    for (const u of people(db).filter(u => c.users.includes(u.id) && mailer.isMail(u.email))) {
      const s = collect(db, u), keys = s.flatMap(x => x.rows.map(r => r.key)), sent = new Set(db.prepare('SELECT key FROM mail_sent WHERE user_id = ?').all(u.id).map(r => r.key));
      const cur = new Set(keys); [...sent].filter(k => !cur.has(k)).forEach(k => db.prepare('DELETE FROM mail_sent WHERE user_id = ? AND key = ?').run(u.id, k)); // erledigt: darf später wieder melden
      if (keys.length && (force || monday || keys.some(k => !sent.has(k)))) jobs.push({ u, keys, mail: compose(u, s, base(c)) });
    }
    if (!jobs.length) return { sent: 0, errors: [] };
    const r = await mailer.send(c, jobs.map(j => j.mail)), errors = [];
    jobs.forEach((j, i) => { if (r[i]) return errors.push(`${j.u.name}: ${r[i]}`); db.transaction(() => j.keys.forEach(k => db.prepare('INSERT OR REPLACE INTO mail_sent (user_id, key, at) VALUES (?, ?, ?)').run(j.u.id, k, new Date().toISOString())))(); });
    logger.info(`[E-Mail] ${jobs.length - errors.length} Erinnerungen verschickt`); return { sent: jobs.length - errors.length, errors };
  }
  let busy = false;
  async function tick() {
    const c = cfg(), d = new Date(), t = today(); if (busy || !c.enabled || !c.host || d.getHours() < c.hour) return;
    const st = flag.get('mail_run') || {}; if (st.day === t && (st.done || st.tries >= 3 || Date.now() - st.ts < 3600e3)) return;
    busy = true; const tries = st.day === t ? st.tries + 1 : 1;
    try { const r = await run(false); flag.set('mail_run', { day: t, done: true, tries, ts: Date.now(), error: r.errors.join('; ') || null }); if (r.errors.length) logger.error('[E-Mail] ' + r.errors.join('; ')); }
    catch (e) { flag.set('mail_run', { day: t, done: false, tries, ts: Date.now(), error: e.message }); logger.error('[E-Mail] Erinnerungen nicht verschickt: ' + e.message); }
    finally { busy = false; }
  }
  setInterval(tick, 5 * 60000).unref();

  const view = () => { const { pass, ...c } = cfg(), r = flag.get('mail_run'); return { ...c, has_pass: !!pass, last: r ? { day: r.day, ok: !!r.done && !r.error, error: r.error } : null, people: people(getDb()).map(u => ({ id: u.id, name: u.name, email: u.email || '', valid: mailer.isMail(u.email) })) }; };
  function parse(b, old) {
    const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n), c = { ...old, host: s(b.host, 200), port: parseInt(b.port, 10), security: b.security, user: s(b.user, 200), from: s(b.from, 200), hour: parseInt(b.hour, 10), users: (Array.isArray(b.users) ? b.users : []).map(String).slice(0, 500), enabled: !!b.enabled };
    if (/^https?:\/\/[^\s"<>]+$/.test(b.origin || '')) c.origin = b.origin;
    const moved = c.host !== old.host || c.user !== old.user; if (b.pass) c.pass = String(b.pass).slice(0, 500); else if (moved || !c.user) delete c.pass; // Passwort nie an einen anderen Server schicken
    const bad = !/^[A-Za-z0-9.:-]+$/.test(c.host) ? 'Bitte den Mailserver angeben, z. B. smtp.example.de.' : !(c.port > 0 && c.port < 65536) ? 'Ungültiger Port' : !['tls', 'starttls', 'none'].includes(c.security) ? 'Ungültige Verschlüsselung' : !mailer.isMail(c.from) ? 'Bitte eine gültige Absenderadresse angeben.'
      : !(c.hour >= 0 && c.hour <= 23) ? 'Ungültige Uhrzeit' : c.user && c.security === 'none' ? 'Mit Anmeldung ist eine Verschlüsselung nötig.' : c.user && !c.pass ? 'Bitte das Passwort eingeben.' : '';
    if (bad) throw new Error(bad); return c;
  }
  app.get('/api/system/mail', requireAdmin, (req, res) => res.json(view()));
  app.put('/api/system/mail', requireAdmin, (req, res) => {
    const b = req.body || {}, old = cfg(); let c;
    if (!b.enabled && !String(b.host || '').trim()) c = { ...DEF, users: old.users }; else try { c = parse(b, old); } catch (e) { return res.status(400).json({ error: e.message }); }
    saveSettings({ ...loadSettings(), mail: c });
    if (c.enabled && !old.enabled && new Date().getHours() >= c.hour) flag.set('mail_run', { day: today(), done: true, tries: 0, ts: Date.now(), error: null }); // frisch eingeschaltet: erste Mail morgen
    logger.info(`[E-Mail] Einstellungen gespeichert durch ${req.user.name}`); res.json(view());
  });
  // Testmail an die eigene Adresse, mit den eigenen offenen Punkten; zählt nicht als verschickt
  app.post('/api/system/mail/test', requireAdmin, async (req, res) => {
    try {
      const c = parse({ ...(req.body || {}), enabled: true }, cfg()), db = getDb(), u = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(req.user.userId || req.user.id);
      if (!u || !mailer.isMail(u.email)) return res.status(400).json({ error: 'Bei deinem Nutzer ist keine gültige E-Mail-Adresse hinterlegt.' });
      const s = collect(db, u), m = compose(u, s.length ? s : [{ title: 'Alles erledigt', rows: [{ text: 'Der Versand funktioniert. Zurzeit steht für dich nichts an.', sub: '', href: '/' }] }], base(c)); m.subject = 'Test: ' + m.subject;
      const [e] = await mailer.send(c, [m]); if (e) throw new Error(e); res.json({ success: true, to: u.email });
    } catch (e) { res.status(400).json({ error: e.message }); }
  });
  return { run, tick, collect };
}
module.exports = { register, collect, compose };
