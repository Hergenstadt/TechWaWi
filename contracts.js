// Verträge und Formulare (seit 3.332): bearbeitbare Vorlagen mit Platzhaltern, am Projekt anlegen,
// Unterschrift beider Seiten auf dem iPad, PDF zum Versenden. Die mitgelieferten Texte sind Muster ohne Rechtsgewähr.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const FD = path.join(__dirname, 'billing', 'fonts');
const brand = require('./brand');

const HINT = 'Mustertext. Bitte einmal von einer Rechtsberatung prüfen lassen, bevor er eingesetzt wird.';
const SIGN = '\n\n{{ort}}, den {{datum}}\n';
const BUILTIN = [
  { key: 'miete', title: 'Mietvertrag Veranstaltungstechnik', body:
`Mietvertrag

zwischen
{{vermieter}}, {{vermieter_anschrift}}
(nachfolgend „Vermieter“)

und
{{kunde}}, {{kunde_anschrift}}
(nachfolgend „Mieter“)

Projekt / Veranstaltung: {{projekt}}

§ 1 Mietsache
Der Vermieter überlässt dem Mieter die in der Anlage „Gerätelisten“ aufgeführte Technik zur Nutzung für den vereinbarten Zeitraum:

{{geraeteliste}}

§ 2 Mietzeit
Die Mietzeit beginnt am {{von}} und endet am {{bis}}. Die Rückgabe erfolgt spätestens am letzten Miettag zur vereinbarten Zeit. Bei verspäteter Rückgabe wird jeder weitere Tag nach der Preisliste berechnet.

§ 3 Miete und Zahlung
Die Miete beträgt {{summe_netto}} netto ({{summe_brutto}} brutto). Sie ist, soweit nicht anders vereinbart, innerhalb von 14 Tagen nach Rechnungsstellung ohne Abzug zu zahlen. Eine Kaution in Höhe von {{kaution}} ist bei Übergabe zu hinterlegen und wird nach ordnungsgemäßer Rückgabe erstattet.

§ 4 Übergabe und Rückgabe
Übergabe und Rückgabe werden in einem gemeinsamen Protokoll festgehalten. Mängel, die bei Übergabe nicht gerügt werden, gelten als nicht vorhanden. Die Mietsache ist gereinigt, vollständig und mit allem Zubehör zurückzugeben.

§ 5 Pflichten des Mieters
Der Mieter nutzt die Technik sachgemäß und nur für den vereinbarten Zweck. Er beachtet die Bedienungshinweise, die Herstellerangaben und die einschlägigen Sicherheitsvorschriften (z. B. Elektro-, Rigging- und Lastvorgaben). Die Technik darf nicht untervermietet, verliehen oder an Dritte weitergegeben werden und nur durch fachkundiges Personal bedient werden. Veränderungen und Reparaturen sind nicht erlaubt. Schäden, Defekte und Diebstahl sind dem Vermieter unverzüglich zu melden.

§ 6 Haftung des Mieters
Der Mieter haftet für Verlust, Diebstahl und Beschädigung der Mietsache ab Übergabe bis zur Rückgabe, auch ohne eigenes Verschulden, außer bei normalem Verschleiß. Er ersetzt die Reparaturkosten oder, bei Totalschaden und Verlust, den Wiederbeschaffungswert. Für Folgeschäden und Ausfallzeiten (z. B. Mietausfall) kann der Vermieter Ersatz verlangen. Der Mieter versichert, dass für die Mietsache ein ausreichender Versicherungsschutz besteht oder er das Risiko selbst trägt.

§ 7 Haftung des Vermieters
Der Vermieter haftet bei Vorsatz und grober Fahrlässigkeit unbeschränkt, bei einfacher Fahrlässigkeit nur für die Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren, typischen Schaden. Die Haftung für Schäden aus der Verletzung des Lebens, des Körpers und der Gesundheit bleibt unberührt. Ein Anspruch auf Ersatz entgangener Einnahmen aus der Veranstaltung ist ausgeschlossen, soweit gesetzlich zulässig.

§ 8 Stornierung
Bis 14 Tage vor Mietbeginn ist die Stornierung kostenfrei. Danach werden 50 %, ab 3 Tage vor Mietbeginn 100 % der vereinbarten Miete berechnet, sofern der Vermieter die Technik nicht anderweitig vermieten kann.

§ 9 Schlussbestimmungen
Änderungen und Ergänzungen bedürfen der Textform. Sollte eine Bestimmung unwirksam sein, bleibt der Vertrag im Übrigen wirksam. Es gilt deutsches Recht. Gerichtsstand ist, soweit zulässig, der Sitz des Vermieters.${SIGN}` },
  { key: 'dienst', title: 'Dienstleistungsvertrag Veranstaltungstechnik (mit Personal)', body:
`Dienstleistungsvertrag

zwischen
{{vermieter}}, {{vermieter_anschrift}}
(nachfolgend „Auftragnehmer“)

und
{{kunde}}, {{kunde_anschrift}}
(nachfolgend „Auftraggeber“)

Projekt / Veranstaltung: {{projekt}}

§ 1 Leistung
Der Auftragnehmer erbringt für die Veranstaltung die vereinbarten technischen Leistungen (Auf- und Abbau, Betreuung und Bedienung) mit folgender Technik und Personal:

{{geraeteliste}}

§ 2 Zeitraum und Ort
Leistungszeitraum: {{von}} bis {{bis}}. Auf- und Abbauzeiten sowie Einsatzort werden gesondert abgestimmt. Der Auftraggeber stellt rechtzeitig Zugang, Strom, Stellflächen und Ansprechpartner bereit.

§ 3 Vergütung
Die Vergütung beträgt {{summe_netto}} netto ({{summe_brutto}} brutto). Mehrstunden, Nacht-, Sonntags- und Feiertagseinsätze werden nach dem vereinbarten Stundensatz berechnet. Die Zahlung ist innerhalb von 14 Tagen nach Rechnungsstellung fällig.

§ 4 Mitwirkung
Der Auftraggeber stellt sicher, dass die örtlichen Voraussetzungen (Tragfähigkeit, Stromanschlüsse, Genehmigungen, Sicherheitskonzept) vorliegen. Verzögerungen, die er zu vertreten hat, gehen zu seinen Lasten.

§ 5 Haftung
Der Auftragnehmer haftet bei Vorsatz und grober Fahrlässigkeit unbeschränkt, bei einfacher Fahrlässigkeit nur bei Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren Schaden. Für vom Auftraggeber oder Dritten verursachte Schäden an der überlassenen Technik haftet der Auftraggeber.

§ 6 Höhere Gewalt und Absage
Bei Ereignissen höherer Gewalt (z. B. Unwetter, behördliche Untersagung) sind beide Seiten für die Dauer des Ereignisses von ihren Leistungspflichten befreit. Bereits entstandene Kosten und bestellte Leistungen werden erstattet. Bei Absage durch den Auftraggeber gelten 50 % der Vergütung bis 14 Tage und 100 % ab 3 Tage vor Beginn.

§ 7 Schlussbestimmungen
Änderungen bedürfen der Textform. Unwirksame Bestimmungen berühren die übrigen nicht. Es gilt deutsches Recht.${SIGN}` },
  { key: 'leihe', title: 'Leihvertrag (unentgeltlich)', body:
`Leihvertrag

zwischen
{{vermieter}}, {{vermieter_anschrift}}
(nachfolgend „Verleiher“)

und
{{kunde}}, {{kunde_anschrift}}
(nachfolgend „Entleiher“)

Anlass: {{projekt}}

§ 1 Leihgegenstand
Der Verleiher überlässt dem Entleiher unentgeltlich:

{{geraeteliste}}

§ 2 Leihdauer
Von {{von}} bis {{bis}}. Der Entleiher gibt die Gegenstände spätestens am Ende der Leihdauer vollständig, sauber und funktionsfähig zurück.

§ 3 Pflichten
Der Entleiher geht sorgsam mit den Gegenständen um, nutzt sie nur zum vereinbarten Zweck und gibt sie nicht an Dritte weiter. Schäden und Verlust meldet er unverzüglich.

§ 4 Haftung
Der Entleiher haftet für Verlust und Beschädigung während der Leihdauer, auch ohne Verschulden, außer bei normalem Verschleiß. Bei Verlust oder Totalschaden ersetzt er den Wiederbeschaffungswert.

§ 5 Schlussbestimmungen
Änderungen bedürfen der Textform. Es gilt deutsches Recht.${SIGN}` },
  { key: 'selbstauskunft', title: 'Selbstauskunft und Haftungserklärung Mieter', body:
`Selbstauskunft und Haftungserklärung

Mieter: {{kunde}}
Anschrift: {{kunde_anschrift}}
Projekt / Veranstaltung: {{projekt}}
Zeitraum: {{zeitraum}}

Ausweisnummer / Art des Ausweises (bei Übergabe geprüft): ______________________

Mit meiner Unterschrift bestätige ich:
1. Meine Angaben sind richtig und vollständig.
2. Ich habe die gemieteten Geräte (siehe Gerätelisten) gesehen, auf Vollständigkeit geprüft und in einwandfreiem Zustand übernommen, außer wie im Übergabeprotokoll vermerkt.
3. Ich bin über die sichere Verwendung der Technik (Strom, Last, Aufbau) informiert und setze nur fachkundiges Personal ein.
4. Ich hafte für Verlust und Beschädigung der Geräte ab Übernahme bis zur Rückgabe.

{{geraeteliste}}${SIGN}` },
  { key: 'angebot_bedingungen', title: 'Allgemeine Mietbedingungen (Anlage)', body:
`Allgemeine Mietbedingungen

Diese Bedingungen gelten für alle Vermietungen von {{vermieter}} (nachfolgend „Vermieter“) an {{kunde}} (nachfolgend „Mieter“) für das Projekt {{projekt}}.

1. Angebote sind freibleibend. Ein Vertrag kommt durch Bestätigung in Textform oder Unterschrift zustande.
2. Die Miete richtet sich nach der aktuellen Preisliste oder dem Angebot. Alle Preise verstehen sich netto zuzüglich gesetzlicher Umsatzsteuer.
3. Der Mieter prüft die Mietsache bei Übergabe und rügt Mängel sofort.
4. Der Mieter haftet für Beschädigung, Verlust und Diebstahl ab Übergabe bis zur Rückgabe. Normale Abnutzung ist ausgenommen.
5. Eine Untervermietung oder Weitergabe ist ohne Zustimmung des Vermieters nicht erlaubt.
6. Rückgabe gereinigt und vollständig. Fehlende oder verschmutzte Teile werden berechnet.
7. Stornierung: kostenfrei bis 14 Tage vor Mietbeginn, danach 50 %, ab 3 Tage vorher 100 % der Miete.
8. Der Vermieter haftet bei Vorsatz und grober Fahrlässigkeit unbeschränkt, sonst nur für wesentliche Vertragspflichten und typische, vorhersehbare Schäden.
9. Es gilt deutsches Recht. Gerichtsstand ist, soweit zulässig, der Sitz des Vermieters.${SIGN}` },
];
const PLACEHOLDERS = [['vermieter', 'Unsere Firma'], ['vermieter_anschrift', 'Unsere Anschrift'], ['kunde', 'Kunde'], ['kunde_anschrift', 'Anschrift des Kunden'], ['projekt', 'Projektname'],
  ['von', 'Beginn'], ['bis', 'Ende'], ['zeitraum', 'Von bis'], ['geraeteliste', 'Liste der Geräte'], ['summe_netto', 'Summe netto'], ['summe_brutto', 'Summe brutto'], ['kaution', 'Kaution'], ['datum', 'Heutiges Datum'], ['ort', 'Ort']];

function register(app, { getDb, logger }) {
  const db = getDb();
  db.exec(`CREATE TABLE IF NOT EXISTS contract_templates (id TEXT PRIMARY KEY, key TEXT, title TEXT NOT NULL, body TEXT NOT NULL, builtin INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS contracts (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, nr INTEGER, template_id TEXT, title TEXT NOT NULL, body TEXT NOT NULL, partner TEXT, a_name TEXT, a_sig TEXT, b_name TEXT, b_sig TEXT,
      status TEXT NOT NULL DEFAULT 'offen', signed_at DATETIME, created_by TEXT, created_name TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_contracts_project ON contracts(project_id)`);
  BUILTIN.forEach((t, i) => { if (!db.prepare('SELECT id FROM contract_templates WHERE key = ?').get(t.key)) db.prepare('INSERT INTO contract_templates (id, key, title, body, builtin, sort) VALUES (?,?,?,?,1,?)').run(crypto.randomUUID(), t.key, t.title, t.body, i); });

  ['a_at', 'b_at'].forEach(c => { try { db.exec('ALTER TABLE contracts ADD COLUMN ' + c + ' TEXT'); } catch (e) {} });
  const stamp = s => s ? new Date(s).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
  const bad = (m, s = 400) => { throw Object.assign(new Error(m), { status: s }); };
  const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error(`[Verträge] ${req.method} ${req.originalUrl}`, e); res.status(500).json({ error: 'Interner Fehler: ' + e.message }); } };
  const txt = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
  const sig = v => (typeof v === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 600000 ? v : null);
  const need = pid => {
    if (!db.prepare('SELECT id FROM projects WHERE id = ?').get(pid)) bad('Projekt nicht gefunden', 404);
    const m = db.prepare("SELECT removed FROM project_modules WHERE project_id = ? AND module = 'contracts'").get(pid);
    if (!m || m.removed) bad('Das Modul Verträge ist in diesem Projekt nicht aktiviert.');
  };
  const rowOf = id => { const r = db.prepare('SELECT * FROM contracts WHERE id = ?').get(id); if (!r) bad('Vertrag nicht gefunden', 404); need(r.project_id); return r; };
  const dto = (r, full) => ({ id: r.id, project_id: r.project_id, nr: r.nr, title: r.title, partner: r.partner, body: r.body, a_name: r.a_name, b_name: r.b_name, has_a: !!r.a_sig, has_b: !!r.b_sig,
    status: r.status, signed_at: r.signed_at, a_at: r.a_at, b_at: r.b_at, created_name: r.created_name, created_at: r.created_at, ...(full ? { a_sig: r.a_sig, b_sig: r.b_sig } : {}) });
  const eur = c => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const dde = s => { if (!s) return ''; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}.${m[2]}.${m[1]}` : s; };

  // Platzhalter aus Projekt, Kunde, Beleg und Firmendaten füllen; Unbekanntes bleibt als Linie zum Ausfüllen stehen.
  function context(pid, over) {
    const p = db.prepare('SELECT * FROM projects WHERE id = ?').get(pid) || {};
    const prof = db.prepare('SELECT * FROM company_profiles ORDER BY is_default DESC, created_at LIMIT 1').get() || {};
    const doc = db.prepare("SELECT * FROM documents WHERE project_id = ? AND type IN ('offer','order','invoice') ORDER BY (status != 'draft') DESC, created_at DESC LIMIT 1").get(pid);
    const cid = (doc && doc.customer_id) || p.customer_id, cu = cid ? db.prepare('SELECT * FROM customers WHERE id = ?').get(cid) : null;
    const cname = cu ? (cu.company || [cu.first_name, cu.last_name].filter(Boolean).join(' ')) : '';
    const caddr = cu ? [cu.street, [cu.zip, cu.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
    const von = (doc && doc.service_from) || p.start_date || '', bis = (doc && doc.service_to) || p.end_date || von;
    let list = '';
    if (doc) list = db.prepare("SELECT title, quantity, unit, days FROM document_lines WHERE document_id = ? AND kind IN ('item','case','free') AND COALESCE(choice, '') != 'opt' ORDER BY position").all(doc.id)
      .map(l => `- ${l.quantity != null ? String(l.quantity).replace('.', ',') + (l.unit ? ' ' + l.unit : '×') + ' ' : ''}${l.title}${l.days > 1 ? ` (${l.days} Tage)` : ''}`).join('\n');
    if (!list) { const m = {}; db.prepare('SELECT i.name n FROM project_items pi JOIN items i ON i.id = pi.item_id WHERE pi.project_id = ?').all(pid).forEach(x => { m[x.n] = (m[x.n] || 0) + 1; });
      const cs = db.prepare('SELECT c.name n FROM project_items pi JOIN cases c ON c.id = pi.case_id WHERE pi.project_id = ?').all(pid); cs.forEach(x => { m[x.n + ' (Case)'] = (m[x.n + ' (Case)'] || 0) + 1; });
      db.prepare("SELECT title, qty FROM project_entries WHERE project_id = ? AND kind = 'material' ORDER BY created_at, rowid").all(pid).forEach(x => { m[x.title] = (m[x.title] || 0) + (x.qty || 1); });
      list = Object.keys(m).map(n => `- ${m[n]}× ${n}`).join('\n'); }
    const today = new Date().toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
    const v = { vermieter: prof.company_name || '', vermieter_anschrift: [prof.street, [prof.zip, prof.city].filter(Boolean).join(' ')].filter(Boolean).join(', '), kunde: cname, kunde_anschrift: caddr, projekt: p.name || '',
      von: dde(von), bis: dde(bis), zeitraum: von ? (bis && bis !== von ? `${dde(von)} bis ${dde(bis)}` : dde(von)) : '', geraeteliste: list,
      summe_netto: doc ? eur(doc.net_cents || 0) : '', summe_brutto: doc ? eur(doc.gross_cents || 0) : '', kaution: '', datum: today, ort: prof.city || '' };
    return { v: Object.assign(v, over || {}), partner: cname };
  }
  const fill = (body, v) => String(body).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => (v[k] != null && v[k] !== '' ? v[k] : (k in v ? '________' : m)));

  // Vorlagen
  app.get('/api/contracts/templates', wrap((req, res) => res.json({ templates: db.prepare('SELECT id, key, title, body, builtin, updated_at FROM contract_templates WHERE archived = 0 ORDER BY sort, title').all(), placeholders: PLACEHOLDERS, hint: HINT })));
  app.post('/api/contracts/templates', wrap((req, res) => { const b = req.body || {}, t = txt(b.title, 160); if (!t) bad('Bitte einen Titel angeben.');
    const id = crypto.randomUUID(); db.prepare('INSERT INTO contract_templates (id, title, body, sort) VALUES (?,?,?,100)').run(id, t, String(b.body || '').slice(0, 60000)); res.json({ id }); }));
  app.put('/api/contracts/templates/:id', wrap((req, res) => { const b = req.body || {}, r = db.prepare('SELECT * FROM contract_templates WHERE id = ?').get(req.params.id); if (!r) bad('Vorlage nicht gefunden', 404);
    if (b.reset === true) { const o = BUILTIN.find(x => x.key === r.key); if (!o) bad('Nur mitgelieferte Vorlagen lassen sich zurücksetzen.'); db.prepare('UPDATE contract_templates SET title = ?, body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(o.title, o.body, r.id); return res.json({ ok: true }); }
    db.prepare('UPDATE contract_templates SET title = ?, body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(txt(b.title, 160) || r.title, b.body != null ? String(b.body).slice(0, 60000) : r.body, r.id); res.json({ ok: true }); }));
  app.delete('/api/contracts/templates/:id', wrap((req, res) => { db.prepare('UPDATE contract_templates SET archived = 1 WHERE id = ?').run(req.params.id); res.json({ ok: true }); }));

  // Verträge am Projekt
  app.get('/api/contracts/project/:pid', wrap((req, res) => { need(req.params.pid); res.json({ items: db.prepare('SELECT * FROM contracts WHERE project_id = ? ORDER BY nr DESC').all(req.params.pid).map(r => dto(r)) }); }));
  app.get('/api/contracts/item/:id', wrap((req, res) => res.json({ item: dto(rowOf(req.params.id), true), placeholders: PLACEHOLDERS })));
  app.post('/api/contracts/project/:pid', wrap((req, res) => { need(req.params.pid); const b = req.body || {}, t = db.prepare('SELECT * FROM contract_templates WHERE id = ?').get(b.template_id); if (!t) bad('Vorlage nicht gefunden', 404);
    const c = context(req.params.pid, b.values), id = crypto.randomUUID(), nr = (db.prepare('SELECT MAX(nr) m FROM contracts WHERE project_id = ?').get(req.params.pid).m || 0) + 1;
    db.prepare('INSERT INTO contracts (id, project_id, nr, template_id, title, body, partner, created_by, created_name) VALUES (?,?,?,?,?,?,?,?,?)').run(id, req.params.pid, nr, t.id, t.title, fill(t.body, c.v), c.partner, String(req.user.userId || req.user.id), req.user.name);
    res.json({ item: dto(db.prepare('SELECT * FROM contracts WHERE id = ?').get(id), true) }); }));
  app.put('/api/contracts/item/:id', wrap((req, res) => { const r = rowOf(req.params.id), b = req.body || {};
    if (r.status === 'unterschrieben') bad('Der Vertrag ist unterschrieben und gesperrt.', 409);
    const a = b.a_sig !== undefined ? sig(b.a_sig) : r.a_sig, bb = b.b_sig !== undefined ? sig(b.b_sig) : r.b_sig, an = b.a_name !== undefined ? txt(b.a_name, 100) : r.a_name, bn = b.b_name !== undefined ? txt(b.b_name, 100) : r.b_name;
    const lock = b.finish === true; if (lock && !(a && bb && an && bn)) bad('Zum Abschließen fehlen Name und Unterschrift beider Seiten.');
    db.prepare('UPDATE contracts SET title=?, body=?, partner=?, a_name=?, a_sig=?, b_name=?, b_sig=?, a_at=?, b_at=?, status=?, signed_at=? WHERE id=?')
      .run(b.title !== undefined ? txt(b.title, 160) || r.title : r.title, b.body !== undefined ? String(b.body).slice(0, 80000) : r.body, b.partner !== undefined ? txt(b.partner, 160) : r.partner, an, a, bn, bb, a === r.a_sig ? r.a_at : (a ? new Date().toISOString() : null), bb === r.b_sig ? r.b_at : (bb ? new Date().toISOString() : null), lock ? 'unterschrieben' : 'offen', lock ? new Date().toISOString() : null, r.id);
    res.json({ item: dto(db.prepare('SELECT * FROM contracts WHERE id = ?').get(r.id), true) }); }));
  app.post('/api/contracts/item/:id/refill', wrap((req, res) => { const r = rowOf(req.params.id); if (r.status === 'unterschrieben') bad('Der Vertrag ist gesperrt.', 409);
    const t = db.prepare('SELECT * FROM contract_templates WHERE id = ?').get(r.template_id); if (!t) bad('Die Vorlage gibt es nicht mehr.');
    db.prepare('UPDATE contracts SET body = ? WHERE id = ?').run(fill(t.body, context(r.project_id).v), r.id); res.json({ item: dto(db.prepare('SELECT * FROM contracts WHERE id = ?').get(r.id), true) }); }));
  app.delete('/api/contracts/item/:id', wrap((req, res) => { const r = rowOf(req.params.id); if (r.status === 'unterschrieben') bad('Unterschriebene Verträge bleiben als Nachweis erhalten.', 409); db.prepare('DELETE FROM contracts WHERE id = ?').run(r.id); res.json({ ok: true }); }));

  app.get('/api/contracts/item/:id/pdf', wrap(async (req, res) => {
    const r = rowOf(req.params.id), d = dto(r, true), p = db.prepare('SELECT name FROM projects WHERE id = ?').get(r.project_id);
    const PDF = require('pdfkit'), ok = fs.existsSync(path.join(FD, 'LiberationSans-Regular.ttf'));
    const pdf = new PDF({ size: 'A4', margins: { top: 56, bottom: 60, left: 56, right: 56 }, bufferPages: true, info: { Title: `${d.title}`, Creator: 'TechWaWi' } });
    let R = 'Helvetica', B = 'Helvetica-Bold'; if (ok) { pdf.registerFont('R', path.join(FD, 'LiberationSans-Regular.ttf')); pdf.registerFont('B', path.join(FD, 'LiberationSans-Bold.ttf')); R = 'R'; B = 'B'; }
    const chunks = []; pdf.on('data', c => chunks.push(c)); const done = new Promise(ok2 => pdf.on('end', () => ok2(Buffer.concat(chunks))));
    const X = 56, W = 483;
    pdf.font(B).fontSize(18).fillColor('#1d1d1f').text(d.title, X, 56, { width: W }); pdf.moveDown(0.3);
    pdf.font(R).fontSize(9.5).fillColor('#6e6e73').text(`Vertrag Nr. ${d.nr} · Projekt ${p ? p.name : ''}`); pdf.moveDown(0.8);
    const lines0 = d.body.split('\n'); if (lines0[0] && lines0[0].length < 50 && !lines0[0].includes(':')) lines0.shift();
    lines0.forEach(line => { const head = /^(§ \d+ |\d+\. )/.test(line) && line.length < 70 || /^[A-ZÄÖÜ][^.]{2,60}$/.test(line) && !line.includes(':') && line.length < 60 && line === line.trim() && /^(Mietvertrag|Dienstleistungsvertrag|Leihvertrag|Selbstauskunft|Allgemeine)/.test(line);
      if (!line.trim()) { pdf.moveDown(0.5); return; }
      pdf.font(head && /^§/.test(line) ? B : R).fontSize(10.5).fillColor('#1d1d1f').text(line, X, undefined, { width: W, lineGap: 2 }); });
    let y = pdf.y + 24; if (y + 130 > 780) { pdf.addPage(); y = 56; }
    const box = (x, label, name, s, at) => { pdf.font(B).fontSize(10).fillColor('#6e6e73').text(label, x, y, { width: 230 }); pdf.rect(x, y + 14, 230, 70).strokeColor('#d2d2d7').lineWidth(0.7).stroke();
      if (s) try { pdf.image(Buffer.from(s.split(',')[1], 'base64'), x + 4, y + 16, { fit: [222, 66], align: 'center', valign: 'center' }); } catch (e) {}
      pdf.font(R).fontSize(10).fillColor('#1d1d1f').text(name || '', x, y + 88, { width: 230 }); if (at) pdf.font(R).fontSize(8.5).fillColor('#6e6e73').text(stamp(at), x, y + 102, { width: 230 }); };
    box(X, 'Für uns', d.a_name, d.a_sig, d.a_at); box(X + 253, 'Gegenseite', d.b_name, d.b_sig, d.b_at);
    if (d.signed_at) pdf.font(R).fontSize(9).fillColor('#6e6e73').text('Abgeschlossen: ' + stamp(d.signed_at), X, y + 124, { width: W });
    const n = pdf.bufferedPageRange().count; for (let i = 0; i < n; i++) { pdf.switchToPage(i); pdf.page.margins.bottom = 0; pdf.font(R).fontSize(8.5).fillColor('#8e8e93').text(`${d.title} · Seite ${i + 1} von ${n}`, X, 800, { width: W, align: 'center', lineBreak: false }); }
    pdf.end(); const buf = await done;
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(app.exportName({ project: d.project_id, scope: 'contract:' + d.id, art: 'Vertrag Nr ' + d.nr, ext: 'pdf' }).name)}` }).send(buf); }));
}
module.exports = { register };
