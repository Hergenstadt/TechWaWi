// ═══════════════════════════════════════════════════════════════════════════════
// Passt das zusammen? (seit 3.411.27): prüft die Packliste auf Dinge, die ohne einander nicht funktionieren, zum Beispiel passive Boxen
// ohne Endstufe oder ein EF-Objektiv an einer RF-Kamera ohne Adapter. Grundlage sind Kategorie, Name, Modell und Beschreibung.
// Grundsatz: Ist etwas nicht sicher erkennbar, schweigt die Prüfung. Dazu kommen eigene Regeln und die Regeln aus „Gehört dazu“.
// ═══════════════════════════════════════════════════════════════════════════════
const { v4: uuidv4 } = require('uuid');
const err = (m, status = 400) => Object.assign(new Error(m), { status });
const keyOf = i => i.product_id || i.id, uniq = a => [...new Set(a)];

// ── Erkennen ──
function mountIn(t) {   // Bajonett aus einem Text, nur eindeutige Schreibweisen
  if (/\bEF[- ]?M\b/i.test(t)) return 'EF-M'; if (/\bRF(-S)?\b/.test(t)) return 'RF'; if (/\bEF[- ]S\b/i.test(t)) return 'EF-S'; if (/\bEF\b/.test(t)) return 'EF'; if (/\bM42\b/i.test(t)) return 'M42';
  if (/\b(MFT|Micro[- ]?Four[- ]?Thirds)\b/i.test(t)) return 'MFT'; const m = t.match(/\b(E|Z|F|X|L)[- ](?:Mount|Bajonett)\b/); return m ? m[1] : /\bNIKKOR Z\b/i.test(t) ? 'Z' : /\bFE \d/.test(t) ? 'E' : null;
}
function cameraMount(n, d) {
  if (/\bEOS[ -]?M\d/i.test(n)) return 'EF-M'; if (/\bEOS[ -]?R/i.test(n)) return 'RF'; const c = n.match(/\bEOS[ -]?(\d+)D/i); if (c) return +c[1] < 7 ? 'EF' : 'EF-S';
  if (/\b(ILCE|Alpha ?\d|A7|A6\d00|FX3|FX30|ZV-E)/i.test(n) && /sony/i.test(n)) return 'E'; if (/nikon/i.test(n)) { if (/\bZ ?\d/.test(n)) return 'Z'; if (/\bD\d/.test(n)) return 'F'; } if (/fuji/i.test(n) && /\bX-/i.test(n)) return 'X';
  return mountIn(d);
}
const EOS = { 'EOS M': 'EF-M', 'EF-M': 'EF-M', EOSM: 'EF-M', 'EOS R': 'RF', EOSR: 'RF', RF: 'RF', EOS: 'EF', EF: 'EF', M42: 'M42', 'E-MOUNT': 'E', NEX: 'E', MFT: 'MFT' };
function adapter(n, d) { const T = '(EF-M|EOS ?M|EOS ?R|EF|RF|EOS|M42|E-Mount|NEX|MFT)', m = `${n} | ${d}`.match(new RegExp(`\\b${T}(?:/EF-S)?(?:\\s*(?:-|–|→|auf|zu|to|an)\\s*)${T}(?=\\b|\\d)`, 'i')); const k = x => EOS[x.toUpperCase().replace(/^EOS ?([MR])$/, 'EOS $1')]; return m && k(m[1]) !== k(m[2]) ? { from: k(m[1]), to: k(m[2]) } : null; }
const lensOn = (l, c) => l === c || (l === 'EF' && c === 'EF-S'), viaAdapter = (a, l) => a.from === l || (a.from === 'EF' && l === 'EF-S');

// Merkmale eines Artikels. top = Oberkategorie, cat = Kategorie
function traits(i) {
  const cat = `${i.top || ''} ${i.cat || ''}`, n = `${i.manufacturer || ''} ${i.name || ''} ${i.model || ''}`, d = String(i.description || ''), head = d.split(/\. |, |\(/)[0], s = n + ' | ' + head, t = new Set(), C = r => r.test(cat), S = r => r.test(s), x = { t };
  const ctrl = /controller|daw/i.test(s) && !/mischpult.*eing/i.test(head) || /x-touch|nano ?kontrol|nano ?control|midi ?mix|stream deck/i.test(n), acc = /stativ|halter|tasche|koffer|hülle|kabel|ständer|wandh/i.test(n);
  if (acc) { if (/kabel/i.test(n)) t.add('cable'); if (/lautsprecherkabel/i.test(n)) t.add('cable'); return x; }
  if ((C(/kopfhörer/i) || S(/kopfhörer/i))) return x;
  const amp = !C(/lautsprecher|subwoofer/i) && (C(/verstärker|endstufe/i) || /endstufe|power ?amp/i.test(n)); if (amp) t.add('amp');
  if (!amp && (C(/lautsprecher|subwoofer|\bPA\b|topteil/i) || S(/lautsprecher|subwoofer|topteil/i)) && !/soundbar|bluetooth-?(box|lautsprecher)/i.test(n + ' ' + d) && !C(/monitor|fernseher|kamera|mikrofon|\bIT\b/i)) {
    t.add('speaker'); t.add(/\bsub\b|subwoofer|\bbass(box)?\b/i.test(n) || /^(\S+\s+){0,5}\S*subwoofer/i.test(head) ? 'sub' : 'full');
    if (/\bpassiv/i.test(d) || /\bpassiv/i.test(n)) t.add('passive'); else if (/\baktiv|integrierter .{0,20}endstufe|powered/i.test(d + n)) t.add('active');
  }
  if (!ctrl && (C(/mischpult/i) || S(/mischpult|mixing console|digitalmixer|audiomixer/i)) && !C(/licht/i)) t.add('mixer');
  if (/audio.{0,15}interface/i.test(n + ' ' + d) && !t.has('mixer')) t.add('interface');
  if (S(/\b(cd|mp3)\S{0,12}player|media ?player|plattenspieler|dj-?controller|cdj|zuspieler|kassettendeck/i) || C(/zuspieler|\bPC\b|laptop|notebook/i) || /\b(laptop|macbook|mac book|notebook|ipad|tablet)\b/i.test(n)) t.add('player');
  if (C(/mikrofon|funk/i) || S(/mikrofon|funkstrecke/i)) { if (!t.has('mixer') && !t.has('interface') && !C(/kamera|video|monitor/i)) { const w = /drahtlos|funk|wireless|kabellos/i.test(s), tx = /handsender|taschensender|bodypack/i.test(s), rx = /empfänger|receiver|funkstrecke|\bset\b/i.test(n + ' ' + d); if (tx && !rx) t.add('tx'); else if (rx && w) t.add('rx'); else if (!w && !/empfänger|receiver/i.test(n)) t.add('mic'); } }
  if (/empfänger|receiver/i.test(n) && !t.has('mixer')) t.add('rx');
  if (C(/moving/i) || S(/moving[ -]?(head|light)|kopfbewegte/i)) t.add('moving');
  if (C(/licht/i) || C(/beleuchtung/i)) t.add('light');
  if (C(/licht.*pult|lichtsteuer/i) || S(/lichtpult|dmx[- ]?(pult|controller|interface|konsole)|dmx.{0,12}usb|usb.{0,12}dmx|art-?net[- ]?(node|interface)|lichtsteuer|lichtkonsole/i)) { t.add('dmx'); t.delete('moving'); }
  if (/\bswitch\b/i.test(s + ' ' + d) && /\bpoe\b|power over ethernet/i.test(d + n) || /poe[- ]?(injektor|injector|adapter|netzteil)/i.test(n)) t.add('poe');
  else if (/access[- ]?point|\bUAP\b|\bAP\b/i.test(s) && /\bpoe\b|power over ethernet/i.test(d + n)) t.add('needpoe');
  if (C(/kamera/i) && !C(/action/i) && !C(/objektiv/i) || (C(/video/i) && S(/systemkamera|spiegelreflex/i))) { const fixed = /action|drohne|webcam|camcorder|festes objektiv|360/i.test(s), m = cameraMount(n, d); if (!fixed && !/stativ|adapter/i.test(n)) { t.add('camera'); x.mount = m; } }
  if (C(/objektiv/i) || /objektiv/i.test(n)) { t.delete('camera'); const a = /adapter/i.test(s) || !/\d ?mm/i.test(n) ? adapter(n, d) : null; if (a) { t.add('ladapter'); x.ad = a; } else { t.add('lens'); x.mount = /adapter/i.test(s) ? null : mountIn(n) || mountIn(d); } }
  return x;
}

// ── Eingebaute Regeln ──
const RULES = [
  ['lens', 'Objektiv und Kamera', 'Hat jede Kamera ein passendes Objektiv und jedes Objektiv eine passende Kamera oder einen Adapter?'],
  ['passive', 'Passive Boxen', 'Passive Lautsprecher brauchen eine Endstufe.'],
  ['sub', 'Subwoofer und Tops', 'Ein Subwoofer allein gibt nur Bass wieder.'],
  ['source', 'Lautsprecher und Zuspieler', 'Woher kommt der Ton? Mischpult, Audio-Interface oder Abspielgerät.'],
  ['mic', 'Mikrofon und Eingang', 'Kabelmikrofone brauchen ein Mischpult, ein Audio-Interface oder eine Aktivbox.'],
  ['radio', 'Funksender und Empfänger', 'Handsender und Taschensender brauchen ihren Empfänger.'],
  ['dmx', 'Moving Heads und Steuerung', 'Moving Heads brauchen ein Lichtpult oder ein DMX-Interface.'],
  ['poe', 'WLAN und Strom übers Netzwerkkabel', 'Access Points mit PoE brauchen einen PoE-Switch oder Injektor.'],
  ['cable', 'Kabel', 'Ton oder Licht ist dabei, aber noch kein einziges Kabel geplant.'],
  ['links', 'Gehört dazu', 'Was am Artikel als „immer“ hinterlegt ist, muss in der richtigen Stückzahl dabei sein.']
];

const SQL = `SELECT i.id, i.name, i.product_id, i.bulk, i.manufacturer, i.model, i.description, i.condition, i.is_fixed_installed, i.case_id, i.category_id, c.name AS cat, c.parent_id, p.name AS top FROM items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN categories p ON p.id = c.parent_id`;
function stock(db) {   // Beschreibung gilt für alle Exemplare gleichen Namens
  const L = db.prepare(SQL + ' WHERE i.deleted_at IS NULL').all(), D = new Map(), k = i => String(i.name).trim().toLowerCase(); L.forEach(i => { if (i.description && String(i.description).length > String(D.get(k(i)) || '').length) D.set(k(i), i.description); }); const T = new Map();
  L.forEach(i => { if (!i.description) i.description = D.get(k(i)); const q = keyOf(i) + '|' + k(i); if (!T.has(q)) T.set(q, traits(i)); i.x = T.get(q); }); return L;
}
function inProject(db, pid, S) {
  const by = new Map(S.map(i => [i.id, i])), M = new Map(), seen = new Set(), add = (i, n) => { if (!i) return; const k = keyOf(i), h = M.get(k); if (h) h.n += n; else M.set(k, { i, n, x: i.x, name: i.name }); };
  const P = db.prepare("SELECT item_id, case_id, qty FROM project_items WHERE project_id = ?").all(pid);
  P.filter(r => r.item_id).forEach(r => { const i = by.get(r.item_id); if (i && !seen.has(i.id)) { seen.add(i.id); add(i, i.bulk ? r.qty || 1 : 1); } });
  P.filter(r => !r.item_id && r.case_id).forEach(r => { S.filter(i => i.case_id === r.case_id && !i.bulk && !seen.has(i.id)).forEach(i => { seen.add(i.id); add(i, 1); }); db.prepare('SELECT item_id, qty FROM case_bulk WHERE case_id = ?').all(r.case_id).forEach(b => add(by.get(b.item_id), b.qty)); });
  // Freie Positionen zählen mit: „Lichtpult von Tom“ erfüllt die Regel. Ohne Kategorie wird nur ihr Name gelesen
  const E = db.prepare("SELECT title, body, qty FROM project_entries WHERE project_id = ? AND kind = 'material'").all(pid); E.forEach((e, n) => { const i = { id: 'e' + n, name: e.title, free: true }; i.x = traits(i); M.set('e' + n, { i, n: Math.max(1, e.qty || 1), x: i.x, name: e.title, free: true }); });
  return { L: [...M.values()], ids: seen, cables: !!db.prepare('SELECT 1 FROM project_cable_plan WHERE project_id = ? AND qty > 0').get(pid) || !!db.prepare("SELECT 1 FROM cable_moves WHERE project_id = ? AND action = 'out'").get(pid) };
}

const catTree = db => { const C = db.prepare('SELECT id, name, parent_id FROM categories').all(); return { C, has: (root, id) => { for (let n = 0; id && n < 9; n++) { if (id === root) return true; const c = C.find(x => x.id === id); id = c && c.parent_id; } return false; } }; };
const ownRules = db => db.prepare('SELECT * FROM plaus_rules ORDER BY created_at').all();
const refName = (db, k, ref, tree) => k === 'cat' ? ((tree || catTree(db)).C.find(c => c.id === ref) || {}).name : (db.prepare('SELECT name FROM items WHERE deleted_at IS NULL AND (product_id = ? OR id = ?) LIMIT 1').get(ref, ref) || {}).name;

function check(db, pid) {
  const proj = db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(pid); if (!proj) throw err('Projekt nicht gefunden', 404);
  if (!db.prepare('SELECT 1 FROM project_items WHERE project_id = ?').get(pid)) return { hints: [], hidden: 0 };
  const S = stock(db), P = inProject(db, pid, S), off = new Set(db.prepare('SELECT rule FROM plaus_off').all().map(r => r.rule)), okd = new Set(db.prepare('SELECT hkey FROM plaus_ok WHERE project_id = ?').all(pid).map(r => r.hkey)), out = [];
  const shortage = require('./shortage'), busyMemo = new Map(), busy = i => { if (!busyMemo.has(i.id)) { let b = false; try { b = shortage.check(db, { targets: [{ item_id: i.id, qty: 1 }], start: proj.start_date, end: proj.end_date, project_id: pid }).length > 0; } catch (e) { /* ohne Zeitraum */ } busyMemo.set(i.id, b); } return busyMemo.get(i.id); };
  // Was aus dem Bestand würde helfen? Höchstens drei, nur im Zeitraum freie
  const help = f => { const seen = new Set(), R = []; for (const i of S) { if (R.length >= 3) break; const k = keyOf(i); if (seen.has(k) || i.is_fixed_installed || i.condition === 'defekt' || (!i.bulk && P.ids.has(i.id)) || !f(i) || busy(i)) continue; seen.add(k); R.push({ item_id: i.id, name: i.name, bulk: !!i.bulk }); } return R; };
  const has = t => P.L.filter(r => r.x.t.has(t)), names = L => uniq(L.map(r => r.name)), say = L => { const N = names(L); return N.length > 3 ? N.slice(0, 3).join(', ') + ` und ${N.length - 3} weitere` : N.length > 1 ? N.slice(0, -1).join(', ') + ' und ' + N[N.length - 1] : N[0]; };
  const push = (rule, subj, text, f) => { const hkey = rule + ':' + names(subj).sort().join('|').toLowerCase(); out.push({ key: hkey.slice(0, 400), rule, title: say(subj), text, help: f ? help(f) : [] }); };
  const on = r => !off.has(r), T = t => i => i.x.t.has(t);

  if (on('lens')) {
    const cams = has('camera'), lens = has('lens'), ads = has('ladapter'), unknown = lens.some(l => !l.x.mount) || cams.some(c => !c.x.mount), fits = (l, c) => lensOn(l, c) || ads.some(a => a.x.ad.to === c && viaAdapter(a.x.ad, l));
    if (!unknown && cams.length) {   // ein unbekanntes Teil könnte der Adapter sein, dann lieber nichts sagen
      cams.filter(c => !lens.some(l => fits(l.x.mount, c.x.mount))).forEach(c => push('lens', [c], lens.length ? `Keines der Objektive im Projekt passt an diese Kamera (Bajonett ${c.x.mount}).` : 'Es ist noch kein Objektiv dabei.', i => (i.x.t.has('lens') && i.x.mount && fits(i.x.mount, c.x.mount)) || (i.x.t.has('ladapter') && i.x.ad.to === c.x.mount && lens.some(l => viaAdapter(i.x.ad, l.x.mount)))));
      lens.filter(l => !cams.some(c => fits(l.x.mount, c.x.mount))).forEach(l => push('lens', [l], `Passt an keine Kamera im Projekt (Bajonett ${l.x.mount}). Ein Adapter fehlt.`, i => i.x.t.has('ladapter') && viaAdapter(i.x.ad, l.x.mount) && cams.some(c => c.x.mount === i.x.ad.to)));
    }
  }
  const spk = has('speaker'), amps = has('amp'), src = [...has('mixer'), ...has('interface'), ...has('player')];
  if (on('passive')) { const p = spk.filter(r => r.x.t.has('passive')); if (p.length && !amps.length) push('passive', p, 'Passiv, braucht eine Endstufe. Es ist keine dabei.', T('amp')); }
  if (on('sub') && has('sub').length && !has('full').length) push('sub', has('sub'), 'Nur Subwoofer, es fehlen Tops für Stimme und Höhen.', T('full'));
  if (on('source') && spk.length && !src.length) push('source', spk, 'Es ist kein Mischpult und kein Abspielgerät dabei.', T('mixer'));
  if (on('mic') && has('mic').length && !has('mixer').length && !has('interface').length && !spk.some(r => r.x.t.has('active'))) push('mic', has('mic'), 'Es ist kein Mischpult und kein Audio-Interface dabei.', i => i.x.t.has('mixer') || i.x.t.has('interface'));
  if (on('radio') && has('tx').length && !has('rx').length) push('radio', has('tx'), 'Der passende Empfänger ist nicht dabei.', T('rx'));
  if (on('dmx') && has('moving').length && !has('dmx').length) push('dmx', has('moving'), 'Es ist kein Lichtpult und kein DMX-Interface dabei.', T('dmx'));
  if (on('poe') && has('needpoe').length && !has('poe').length) push('poe', has('needpoe'), 'Bekommt Strom über das Netzwerkkabel. Es ist kein PoE-Switch oder Injektor dabei.', T('poe'));
  if (on('cable') && !P.cables && !has('cable').length) { const g = [...spk, ...has('mixer'), ...has('light')]; if (g.length) out.push({ key: 'cable', rule: 'cable', title: 'Kabel', text: 'Ton oder Licht ist dabei, aber noch kein Kabel geplant.', help: [], cable: true }); }
  if (on('links')) {
    const need = new Map(); P.L.filter(r => !r.free).forEach(r => db.prepare("SELECT target_key, qty FROM item_links WHERE owner_key IN (?, ?) AND mode = 'must'").all(keyOf(r.i), r.i.id).forEach(l => { const m = S.find(i => i.id === l.target_key || i.product_id === l.target_key); if (!m) return; const k = keyOf(m), h = need.get(k) || { m, n: 0, by: [] }; h.n += l.qty * r.n; h.by.push(r); need.set(k, h); }));
    need.forEach((h, k) => { const n = P.L.filter(r => !r.free && keyOf(r.i) === k).reduce((a, r) => a + r.n, 0); if (n < h.n) out.push({ key: `links:${k}:${h.n}`, rule: 'links', title: h.m.name, text: `${n} von ${h.n} dabei, gebraucht für ${say(h.by)}.`, help: help(i => keyOf(i) === k).map(x => x.bulk ? { ...x, qty: h.n - n } : x) }); });
  }
  const tree = catTree(db);
  ownRules(db).filter(r => r.active).forEach(r => {
    const hit = (kind, ref) => i => kind === 'cat' ? tree.has(ref, i.category_id) : keyOf(i) === ref || i.id === ref, T2 = hit(r.then_kind, r.then_ref), a = P.L.filter(x => !x.free && hit(r.if_kind, r.if_ref)(x.i) && !T2(x.i)); if (!a.length) return;   // „Zu Ton gehört Tonstative“: das Stativ selbst löst nichts aus
    const th = refName(db, r.then_kind, r.then_ref, tree); if (!th) return; const b = P.L.filter(x => x.free ? String(x.name).toLowerCase().includes(th.toLowerCase()) : T2(x.i)), n = b.reduce((s, x) => s + x.n, 0), want = r.each ? a.reduce((s, x) => s + x.n, 0) : 1, note = r.note ? ' ' + r.note : '', K = `own:${r.id}:${names(a).sort().join('|').toLowerCase()}`.slice(0, 400);
    if (r.mode === 'not') { if (b.length) out.push({ key: K, rule: 'own', title: say(a), text: `Verträgt sich laut eurer Regel nicht mit ${say(b)}.${note}`, help: [] }); }
    else if (n < want) out.push({ key: K + ':' + want, rule: 'own', title: say(a), text: (want > 1 ? `Eure Regel verlangt ${want}× „${th}“, dabei ${n === 1 ? 'ist 1' : 'sind ' + n}.` : `Laut eurer Regel fehlt „${th}“.`) + note, help: help(T2) });
  });
  return { hints: out.filter(h => !okd.has(h.key)), hidden: out.filter(h => okd.has(h.key)).length };
}

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS plaus_rules (id TEXT PRIMARY KEY, if_kind TEXT NOT NULL, if_ref TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'must', then_kind TEXT NOT NULL, then_ref TEXT NOT NULL, each INTEGER NOT NULL DEFAULT 0, note TEXT, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS plaus_off (rule TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS plaus_ok (project_id TEXT NOT NULL, hkey TEXT NOT NULL, user_id TEXT, created_at TEXT NOT NULL, PRIMARY KEY (project_id, hkey))`);
  const wrap = fn => (req, res) => { try { fn(req, res, getDb()); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Passt zusammen] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const all = db => { const off = new Set(db.prepare('SELECT rule FROM plaus_off').all().map(r => r.rule)), tree = catTree(db); return { builtin: RULES.map(([key, name, text]) => ({ key, name, text, on: !off.has(key) })), own: ownRules(db).map(r => ({ ...r, active: !!r.active, each: !!r.each, if_name: refName(db, r.if_kind, r.if_ref, tree) || null, then_name: refName(db, r.then_kind, r.then_ref, tree) || null })) }; };
  const clean = (db, b) => {
    const end = (k, ref, was) => { ref = String(ref || ''); if (!['cat', 'item'].includes(k) || !refName(db, k, ref)) throw err(was); if (k === 'item') { const i = db.prepare('SELECT id, product_id FROM items WHERE deleted_at IS NULL AND (product_id = ? OR id = ?) LIMIT 1').get(ref, ref); return keyOf(i); } return ref; };
    const a = end(b.if_kind, b.if_ref, 'Bitte wählen, worum es geht.'), c = end(b.then_kind, b.then_ref, 'Bitte wählen, was dazugehört.'); if (a === c) throw err('Beide Seiten sind gleich.');
    return [b.if_kind, a, b.mode === 'not' ? 'not' : 'must', b.then_kind, c, b.each && b.mode !== 'not' ? 1 : 0, String(b.note || '').trim().slice(0, 200), b.active === false ? 0 : 1];
  };
  app.get('/api/plaus', wrap((req, res, db) => res.json(all(db))));
  app.put('/api/plaus/builtin/:key', wrap((req, res, db) => { const k = req.params.key; if (!RULES.some(r => r[0] === k)) throw err('Regel nicht gefunden', 404); if ((req.body || {}).on) db.prepare('DELETE FROM plaus_off WHERE rule = ?').run(k); else db.prepare('INSERT OR IGNORE INTO plaus_off (rule) VALUES (?)').run(k); res.json(all(db)); }));
  app.post('/api/plaus/rules', wrap((req, res, db) => { db.prepare('INSERT INTO plaus_rules (id, if_kind, if_ref, mode, then_kind, then_ref, each, note, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(uuidv4(), ...clean(db, req.body || {}), new Date().toISOString()); res.json(all(db)); }));
  app.put('/api/plaus/rules/:id', wrap((req, res, db) => { if (!db.prepare('SELECT 1 FROM plaus_rules WHERE id = ?').get(req.params.id)) throw err('Regel nicht gefunden', 404); db.prepare('UPDATE plaus_rules SET if_kind = ?, if_ref = ?, mode = ?, then_kind = ?, then_ref = ?, each = ?, note = ?, active = ? WHERE id = ?').run(...clean(db, req.body || {}), req.params.id); res.json(all(db)); }));
  app.delete('/api/plaus/rules/:id', wrap((req, res, db) => { db.prepare('DELETE FROM plaus_rules WHERE id = ?').run(req.params.id); res.json(all(db)); }));
  app.get('/api/projects/:id/plaus', wrap((req, res, db) => res.json(check(db, req.params.id))));
  app.post('/api/projects/:id/plaus/ok', wrap((req, res, db) => { const k = String((req.body || {}).key || '').slice(0, 420), pid = req.params.id; check(db, pid); if ((req.body || {}).all === false) db.prepare('DELETE FROM plaus_ok WHERE project_id = ?').run(pid); else { if (!k) throw err('Hinweis fehlt'); db.prepare('INSERT OR IGNORE INTO plaus_ok (project_id, hkey, user_id, created_at) VALUES (?, ?, ?, ?)').run(pid, k, req.user.userId, new Date().toISOString()); } res.json(check(db, pid)); }));
}
module.exports = { register, check, traits, stock, inProject };
