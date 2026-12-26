#!/usr/bin/env node
// TechWaWi MCP-Server (stdio, ohne Abhängigkeiten). Läuft lokal neben Claude Desktop und arbeitet über die normale WaWi-Schnittstelle
// mit den Rechten des angegebenen Benutzers. Löschen ist bewusst nicht dabei.
// Umgebung: WAWI_URL (z. B. http://<server-ip>:3000), WAWI_USER, WAWI_PASSWORD, optional WAWI_INSECURE=1 bei selbstsigniertem HTTPS.
'use strict';
// Zugangsdaten: Umgebungsvariablen oder Datei ~/.techwawi.json  {"url":"http://<server-ip>:3000","user":"claude","password":"…"}
try { const f = JSON.parse(require('fs').readFileSync(require('path').join(require('os').homedir(), '.techwawi.json'), 'utf8')); process.env.WAWI_URL = process.env.WAWI_URL || f.url; process.env.WAWI_USER = process.env.WAWI_USER || f.user; process.env.WAWI_PASSWORD = process.env.WAWI_PASSWORD || f.password; if (f.insecure) process.env.WAWI_INSECURE = process.env.WAWI_INSECURE || '1'; } catch (e) {}
let BASE = String(process.env.WAWI_URL || 'http://localhost:3000').trim().replace(/\/+$/, '').replace(/\/(login\.html|index\.html|api)$/i, '');
if (!/^https?:\/\//i.test(BASE)) BASE = 'http://' + BASE;
if (/^(1|true)$/i.test(process.env.WAWI_INSECURE || '')) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
let token = null;

async function call(path, opt) {
  try { return await fetch(BASE + path, { ...opt, signal: AbortSignal.timeout(20000) }); }
  catch (e) {
    const code = (e.cause && e.cause.code) || e.name;
    if (/CERT|SELF_SIGNED/i.test(code)) throw new Error('Das Zertifikat von ' + BASE + ' ist selbstsigniert. In der Erweiterung bei „Selbstsigniertes HTTPS“ eine 1 eintragen.');
    throw new Error('WaWi unter ' + BASE + ' nicht erreichbar (' + code + '). Ist der Rechner im Heimnetz oder per VPN verbunden, und stimmen Adresse und Port?');
  }
}
async function login() {
  if (!process.env.WAWI_USER || !process.env.WAWI_PASSWORD) throw new Error('Benutzername oder Passwort fehlt. In Claude Desktop unter Einstellungen → Erweiterungen → TechWaWi eintragen.');
  const r = await call('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: process.env.WAWI_USER, password: process.env.WAWI_PASSWORD }) });
  const j = await r.json().catch(() => null);
  if (!j) throw new Error('Unter ' + BASE + ' antwortet nicht die WaWi-Schnittstelle (Status ' + r.status + '). Meist sitzt ein Zusatz-Login davor: die interne Adresse verwenden, z. B. http://192.0.2.10:3000.');
  if (!r.ok || !j.token) throw new Error('Anmeldung als „' + process.env.WAWI_USER + '“ fehlgeschlagen: ' + (j.error || r.status));
  token = j.token;
}
async function api(method, path, body, retry = true) {
  if (!token) await login();
  const r = await call(path, { method, headers: { 'content-type': 'application/json', 'x-auth-token': token }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (r.status === 401 && retry) { token = null; return api(method, path, body, false); }
  const t = await r.text(); let j; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { raw: t }; }
  if (!r.ok) { const e = new Error(r.status === 403 ? 'Dem WaWi-Benutzer fehlt dafür das Recht. ' + (j.error || '') : j.error || ('Fehler ' + r.status)); e.data = j; throw e; }
  return j;
}
const qs = o => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); }); const s = p.toString(); return s ? '?' + s : ''; };
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o && o[k] !== undefined && o[k] !== null && o[k] !== '').map(k => [k, o[k]]));
const S = (description, extra) => ({ type: 'string', description, ...(extra || {}) });

const ITEM_KEYS = ['id', 'name', 'category_name', 'category_id', 'location_name', 'location_id', 'case_name', 'case_id', 'condition', 'serial_number', 'manufacturer', 'model', 'description', 'checked_out_by', 'is_external', 'external_owner'];
const TOOLS = [
  { name: 'wawi_check_connection', description: 'Verbindung zum WaWi prüfen: zeigt Adresse, angemeldeten Benutzer und seine Rechte je Bereich.', schema: { type: 'object', properties: {} },
    run: async () => { token = null; const me = await api('GET', '/api/auth/me'); return { ok: true, url: BASE, user: me.user }; } },
  { name: 'wawi_search_items', description: 'Artikel im Lager suchen (Name, Seriennummer, Hersteller). Liefert eine Kurzliste. stueck_gesamt ist die Stückzahl wie in der WaWi-Übersicht (Mengenartikel zählen mit ihrer Menge), eintraege die Zahl der Datensätze.', schema: { type: 'object', properties: { query: S('Suchbegriff'), category_id: S('Kategorie-ID'), location_id: S('Lagerort-ID'), status: S('available (im Lager) oder checkedout (ausgebucht)', { enum: ['available', 'checkedout'] }), limit: { type: 'number', description: 'Maximal so viele Treffer, Standard 25' } } },
    run: async a => {
      const get = async extra => { const l = await api('GET', '/api/items' + qs({ search: a.query, category: a.category_id, location: a.location_id, ...extra })); return Array.isArray(l) ? l : (l.items || []); };
      let arr = await get({ status: a.status });
      // Mengenartikel haben kein „ausgebucht von“, sondern eine ausgebuchte Stückzahl
      if (a.status === 'checkedout') arr = arr.filter(i => !i.bulk).concat((await get({ bulk: '1' })).filter(i => i.qty_out > 0));
      const stueck = i => !i.bulk ? 1 : a.status === 'checkedout' ? i.qty_out || 0 : a.status === 'available' ? Math.max(0, (i.qty_total || 0) - (i.qty_out || 0) - (i.qty_defect || 0)) : i.qty_total || 0;
      return { eintraege: arr.length, stueck_gesamt: arr.reduce((n, i) => n + stueck(i), 0), mengenartikel: arr.filter(i => i.bulk).length,
        items: arr.slice(0, a.limit || 25).map(i => ({ ...pick(i, ITEM_KEYS), ...(i.bulk ? { mengenartikel: true, ...pick(i, ['qty_total', 'qty_out', 'qty_defect']) } : {}) })) }; } },
  { name: 'wawi_get_item', description: 'Einen Artikel mit allen Angaben lesen.', schema: { type: 'object', required: ['id'], properties: { id: S('Artikel-ID') } }, run: a => api('GET', '/api/items/' + encodeURIComponent(a.id)) },
  { name: 'wawi_create_item', description: 'Neuen Artikel anlegen. Kategorie und Lagerort als ID (vorher wawi_list_categories / wawi_list_locations). Gibt es einen ähnlichen Artikel, kommt eine Rückfrage; mit allow_duplicate=true trotzdem anlegen.',
    schema: { type: 'object', required: ['name'], properties: { name: S('Bezeichnung'), category_id: S('Kategorie-ID'), location_id: S('Lagerort-ID'), case_id: S('Case-ID, wenn der Artikel in einem Case liegt'), description: S('Beschreibung'), serial_number: S('Seriennummer'), condition: S('Zustand', { enum: ['neu', 'gut', 'okay', 'defekt'] }), manufacturer: S('Hersteller'), model: S('Modell'), ean: S('EAN'), allow_duplicate: { type: 'boolean' } } }, run: a => api('POST', '/api/items', a) },
  { name: 'wawi_update_item', description: 'Angaben eines Artikels ändern (nur die übergebenen Felder werden geändert).', schema: { type: 'object', required: ['id'], properties: { id: S('Artikel-ID'), name: S('Bezeichnung'), category_id: S('Kategorie-ID'), location_id: S('Lagerort-ID'), description: S('Beschreibung'), serial_number: S('Seriennummer'), condition: S('Zustand', { enum: ['neu', 'gut', 'okay', 'defekt'] }), manufacturer: S('Hersteller'), model: S('Modell') } },
    run: async a => { const cur = await api('GET', '/api/items/' + encodeURIComponent(a.id)); const { id, ...ch } = a; return api('PUT', '/api/items/' + encodeURIComponent(id), { ...pick(cur, ['name', 'category_id', 'case_id', 'location_id', 'description', 'serial_number', 'condition', 'manufacturer', 'model', 'is_fixed_installed', 'installed_location', 'installed_contact_id', 'is_external', 'external_owner']), ...ch }); } },
  { name: 'wawi_list_categories', description: 'Alle Artikel-Kategorien mit ID.', schema: { type: 'object', properties: {} }, run: async () => (await api('GET', '/api/categories')).map(c => pick(c, ['id', 'name', 'parent_id', 'item_count'])) },
  { name: 'wawi_list_locations', description: 'Alle Lagerorte mit ID.', schema: { type: 'object', properties: {} }, run: async () => { const l = await api('GET', '/api/locations'); return (Array.isArray(l) ? l : l.locations || []).map(x => pick(x, ['id', 'name', 'description', 'owner_name'])); } },
  { name: 'wawi_list_cases', description: 'Alle Cases mit ID.', schema: { type: 'object', properties: {} }, run: async () => { const l = await api('GET', '/api/cases'); return (Array.isArray(l) ? l : l.cases || []).map(x => pick(x, ['id', 'name', 'description', 'checked_out_by'])); } },
  { name: 'wawi_list_projects', description: 'Projekte auflisten. status: active, completed oder archived.', schema: { type: 'object', properties: { status: S('active, completed oder archived') } }, run: async a => { const l = await api('GET', '/api/projects' + qs({ status: a.status })); return (Array.isArray(l) ? l : l.projects || []).map(p => pick(p, ['id', 'name', 'status', 'start_date', 'end_date', 'lead', 'total_items', 'description'])); } },
  { name: 'wawi_get_project', description: 'Ein Projekt mit Geräteliste lesen.', schema: { type: 'object', required: ['id'], properties: { id: S('Projekt-ID') } }, run: a => api('GET', '/api/projects/' + encodeURIComponent(a.id)) },
  { name: 'wawi_create_project', description: 'Neues Projekt anlegen. Datum als JJJJ-MM-TT.', schema: { type: 'object', required: ['name'], properties: { name: S('Projektname'), description: S('Beschreibung'), start_date: S('Beginn JJJJ-MM-TT'), end_date: S('Ende JJJJ-MM-TT'), lead: S('Projektleitung'), customer_id: S('Kunden-ID') } }, run: a => api('POST', '/api/projects', a) },
  { name: 'wawi_update_project', description: 'Projekt ändern (Name, Beschreibung, Zeitraum, Status active/completed/archived, Leitung).', schema: { type: 'object', required: ['id'], properties: { id: S('Projekt-ID'), name: S('Name'), description: S('Beschreibung'), start_date: S('Beginn'), end_date: S('Ende'), status: S('active, completed oder archived'), lead: S('Projektleitung'), customer_id: S('Kunden-ID') } }, run: a => { const { id, ...b } = a; return api('PUT', '/api/projects/' + encodeURIComponent(id), b); } },
  { name: 'wawi_add_to_project', description: 'Einen Artikel oder Case zum Projekt hinzufügen (Equipment-Liste).', schema: { type: 'object', required: ['project_id'], properties: { project_id: S('Projekt-ID'), item_id: S('Artikel-ID'), case_id: S('Case-ID') } }, run: a => api('POST', '/api/projects/' + encodeURIComponent(a.project_id) + '/items', pick(a, ['item_id', 'case_id'])) },
  { name: 'wawi_remove_from_project', description: 'Einen Artikel oder Case aus der Equipment-Liste eines Projekts nehmen (löscht nichts im Lager).', schema: { type: 'object', required: ['project_id', 'item_id'], properties: { project_id: S('Projekt-ID'), item_id: S('Artikel- oder Case-ID') } }, run: a => api('DELETE', '/api/projects/' + encodeURIComponent(a.project_id) + '/items/' + encodeURIComponent(a.item_id)) },
  { name: 'wawi_search_customers', description: 'Kunden suchen (für Projekte und Belege).', schema: { type: 'object', properties: { query: S('Name, Firma oder Ort') } }, run: async a => { const l = await api('GET', '/api/billing/customers' + qs({ search: a.query })); return (Array.isArray(l) ? l : l.customers || []).slice(0, 25).map(c => pick(c, ['id', 'number', 'company', 'first_name', 'last_name', 'city', 'email'])); } },
  { name: 'wawi_list_ideas', description: 'Die Ideenwand lesen (Vorschläge, die noch keine Tickets sind). Vor dem Anlegen prüfen, was schon da steht.', schema: { type: 'object', properties: {} }, run: async () => (await api('GET', '/api/feedback')).filter(x => x.status === 'idea').map(x => ({ id: x.id, titel: x.text, details: x.details, stimmen: x.votes.length, von: x.created_by_name })) },
  { name: 'wawi_create_idea', description: 'Eine neue Idee auf die Ideenwand setzen (kein Ticket). Gleicher Titel wird nicht doppelt angelegt.', schema: { type: 'object', required: ['title'], properties: { title: S('Kurzer Titel'), details: S('Beschreibung') } }, run: async a => { const t = String(a.title || '').trim(); const dup = (await api('GET', '/api/feedback')).find(x => x.status === 'idea' && x.text.trim().toLowerCase() === t.toLowerCase()); return dup ? { angelegt: false, hinweis: 'Gibt es schon', id: dup.id } : api('POST', '/api/feedback', { text: t, details: a.details, idea: true }); } },
];

const send = o => process.stdout.write(JSON.stringify(o) + '\n');
async function handle(m) {
  const { id, method, params } = m;
  try {
    if (method === 'initialize') return send({ jsonrpc: '2.0', id, result: { protocolVersion: (params && params.protocolVersion) || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'techwawi', version: '1.3.0' } } });
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.schema })) } });
    if (method === 'tools/call') {
      const t = TOOLS.find(x => x.name === params.name); if (!t) return send({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Unbekanntes Werkzeug ' + params.name } });
      try { const out = await t.run(params.arguments || {}); return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } }); }
      catch (e) { return send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: 'WaWi: ' + e.message + (e.data && e.data.duplicates ? ' Ähnliche Artikel: ' + JSON.stringify(e.data.duplicates.map(d => pick(d, ['id', 'name']))) : '') }] } }); }
    }
    if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Methode nicht unterstützt: ' + method } });
  } catch (e) { if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32603, message: e.message } }); }
}
let buf = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) { try { handle(JSON.parse(line)); } catch (e) {} } } });
process.stdin.on('end', () => process.exit(0));
