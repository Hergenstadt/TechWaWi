// ═══════════════════════════════════════════════════════════════════════════════
// Verkabelung (seit 3.411.33): Was steckt wo drin? Verbindungen zwischen den Geräten der Packliste, als Vorschlag oder von Hand,
// mit Prüfung der Anschlüsse, DMX-Adressen und Kabelliste gegen den Bestand. Grundlage sind die Merkmale aus plaus.js.
// Geräte hängen am Produkt plus Nummer (nicht am Exemplar), damit der Tausch eines Exemplars nichts zerreißt.
// ═══════════════════════════════════════════════════════════════════════════════
const crypto = require('crypto'), plaus = require('./plaus'), power = require('./power');
const err = (m, status = 400) => Object.assign(new Error(m), { status }), cut = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const T = (db, sql, ...a) => { try { return db.prepare(sql).all(...a); } catch (e) { return []; } };
const KINDS = {
  audio: { name: 'Ton', plugs: ['XLR', 'Klinke', 'Cinch', 'Speakon', 'LAN', 'Sonstiges'], len: 10 }, speaker: { name: 'Lautsprecher', plugs: ['Speakon', 'Klinke', 'Sonstiges'], len: 10 },
  dmx: { name: 'DMX', plugs: ['DMX', 'XLR', 'LAN', 'Sonstiges'], len: 5 }, net: { name: 'Netzwerk', plugs: ['LAN', 'Sonstiges'], len: 10 }, video: { name: 'Video', plugs: ['HDMI', 'DisplayPort', 'SDI', 'USB', 'Sonstiges'], len: 5 },
  usb: { name: 'USB', plugs: ['USB', 'Sonstiges'], len: 2 }, power: { name: 'Strom', plugs: ['Strom', 'Powercon', 'Sonstiges'], len: 5 }
};
const ORDER = Object.keys(KINDS), MAXLEN = { dmx: 300, net: 90, video: 10, usb: 5 };

// ── Geräte ──
function role(x, i) {
  const t = x.t, n = `${i.manufacturer || ''} ${i.name || ''} ${i.model || ''}`, d = String(i.description || ''), cat = `${i.top || ''} ${i.cat || ''}`;
  if (t.has('cable')) return null; if (t.has('amp')) return 'amp'; if (t.has('speaker')) return 'speaker'; if (t.has('mixer')) return 'mixer'; if (t.has('interface')) return 'interface'; if (t.has('dmx')) return 'dmx'; if (t.has('light')) return 'light';
  if (/\bDI[- ]?(box|\d)|\bpocket di\b/i.test(n) || /^\S+(\s\S+){0,4}\s?DI-Box/i.test(d)) return 'di'; if (t.has('rx')) return 'rx'; if (t.has('tx')) return null; if (t.has('mic')) return 'mic';
  if (/stativ|halter|tasche|koffer|hülle|\bcase\b/i.test(n)) return null;
  if (t.has('player')) return 'player'; if (t.has('poe') || (/netzwerk/i.test(cat) && /switch|router/i.test(n + ' ' + d)) || /\bswitch\b/i.test(n)) return 'switch'; if (t.has('needpoe') || /access[- ]?point|\bUAP\b/i.test(n)) return 'ap';
  if (/monitor|fernseher|beamer|projektor/i.test(cat) || /beamer|projektor/i.test(n)) return 'screen'; if (t.has('camera')) return 'camera'; return 'other';
}
const PCISH = i => /laptop|notebook|mac ?book|\bPC\b|\bimac\b|mac ?mini/i.test(`${i.name} ${i.cat || ''}`);
function chansOf(db, i) {   // DMX-Kanäle: Leuchtendatenbank (größter Modus), sonst eindeutige Angabe in der Beschreibung
  const k = [`${i.manufacturer || ''} ${i.model || ''}`, i.name].map(s => String(s).trim().toLowerCase()), f = T(db, 'SELECT manufacturer, model, modes_json FROM light_fixtures').find(f => k.includes(`${f.manufacturer || ''} ${f.model}`.trim().toLowerCase()) || k.includes(String(f.model).trim().toLowerCase()));
  if (f) { try { const m = JSON.parse(f.modes_json || '[]').map(x => +x.ch).filter(x => x > 0); if (m.length) return Math.max(...m); } catch (e) { /* unlesbar */ } }
  const D = [...String(i.description || '').matchAll(/(\d{1,3})[- ](?:DMX-)?(?:Kanäle|Kanal|Kanälen)\b/gi)].map(m => +m[1]).filter(x => x > 0 && x <= 512); return D.length === 1 ? D[0] : null;
}
function nodes(db, pid) {
  const P = plaus.inProject(db, pid, plaus.stock(db)).L, out = [], count = new Map();
  P.forEach(r => { const ro = role(r.x, r.i); if (!ro) return; const base = r.free ? 'f:' + String(r.name).trim().toLowerCase() : 'p:' + (r.i.product_id || r.i.id), n = Math.min(24, r.n || 1);
    const t = r.x.t, act = t.has('passive') ? 'passive' : t.has('active') ? 'active' : null, dm = ro === 'light' && (t.has('moving') || /\bDMX\b/i.test(`${r.i.name} ${r.i.description || ''}`));
    for (let k = 1; k <= n; k++) { count.set(r.name, (count.get(r.name) || 0) + 1); out.push({ key: `${base}#${k}`, name: r.name, nr: count.get(r.name), role: ro, act, sub: t.has('sub'), dmx: dm, chans: ro === 'light' ? chansOf(db, r.i) : null, pc: PCISH(r.i) }); } });
  out.forEach(o => { o.label = count.get(o.name) > 1 ? `${o.name} (${o.nr})` : o.name; delete o.nr; });
  return out.sort((a, b) => a.label.localeCompare(b.label, 'de', { numeric: true }));
}
// Eigene Geräte („x:Pult vom Haus“) und Stromquellen („pw:CEE 32 A“) tragen ihren Namen im Schlüssel
const freeKey = k => /^(x|pw):/.test(k), nameOf = k => k.replace(/^(x|pw):/, '');
const links = (db, pid) => db.prepare('SELECT * FROM signal_links WHERE project_id = ? ORDER BY pos, created_at, rowid').all(pid).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.pos - b.pos);

// ── Vorschlag ──
function suggest(db, pid, N, L) {
  const out = [], used = new Set(L.flatMap(l => [`${l.kind}>${l.b}`, `${l.kind}<${l.a}`])), fed = n => used.has('audio>' + n.key) || used.has('speaker>' + n.key), by = (r, f = () => true) => N.filter(n => n.role === r && f(n));
  const add = (kind, a, b, x = {}) => { if (!a || !b || a.key === b.key) return; out.push({ sid: `${kind}|${a.key}|${b.key}|${x.bp || ''}`, kind, a: a.key, b: b.key, a_name: a.label, b_name: b.label, plug: x.plug || KINDS[kind].plugs[0], len: x.len || KINDS[kind].len, a_port: x.ap || '', b_port: x.bp || '', note: x.note || '', addr: null, chans: x.chans || null, uni: kind === 'dmx' ? 1 : null }); used.add(`${kind}>${b.key}`); used.add(`${kind}<${a.key}`); };
  // Ton: Quellen ins Pult, vom Pult zu Subs und Tops, passive Boxen über die Endstufe
  const desk = by('mixer')[0] || by('interface')[0] || null, spk = by('speaker'), amps = by('amp'), S = spk.map(n => ({ n, act: n.act || (amps.length ? 'passive' : 'active'), sure: !!n.act })), act = S.filter(s => s.act === 'active'), pas = S.filter(s => s.act === 'passive');
  const srcs = [...by('mic'), ...by('rx'), ...by('player', n => n !== desk)], DI = by('di', n => !used.has('audio<' + n.key)), firstBox = (act[0] || {}).n, into = desk || firstBox;
  if (into) srcs.filter(n => !used.has('audio<' + n.key)).forEach(n => { const di = desk && n.role === 'player' ? DI.shift() : null; if (di) { add('audio', n, di, { plug: 'Klinke', len: 3 }); add('audio', di, desk, { plug: 'XLR', len: 10 }); } else add('audio', n, into, n.role === 'player' ? { plug: 'Klinke', len: 5 } : {}); });
  const root = desk || (act.length || amps.length ? by('player')[0] : null) || null;
  if (root) {
    const side = k => (k % 2 ? 'Main rechts' : 'Main links'), subs = act.filter(s => s.n.sub), tops = act.filter(s => !s.n.sub), many = act.length > 1 || pas.length > 1;
    subs.forEach((s, i) => { if (!fed(s.n)) i < 2 ? add('audio', root, s.n, { len: 15, ap: many ? side(i) : '' }) : add('audio', subs[i - 2].n, s.n, { len: 5, ap: 'Durchgang' }); });
    tops.forEach((s, i) => { if (fed(s.n)) return; const via = subs.length ? (i < subs.length ? subs[i] : tops[i - subs.length]).n : null; via ? add('audio', via, s.n, { len: 5, ap: 'Durchgang' }) : i < 2 ? add('audio', root, s.n, { len: 15, ap: many ? side(i) : '' }) : add('audio', tops[i - 2].n, s.n, { len: 10, ap: 'Durchgang' }); });
    if (amps.length && pas.length) {   // Subs und Tops auf getrennte Endstufen, wenn es mehrere gibt; sonst abwechselnd auf Kanal A und B
      const ps = pas.filter(s => s.n.sub), pt = pas.filter(s => !s.n.sub), split = amps.length > 1 && ps.length && pt.length, A = split ? [amps.slice(0, 1), amps.slice(1)] : [amps], G = split ? [ps, pt] : [[...pt, ...ps]];
      G.forEach((g, k) => g.forEach((s, i) => { if (fed(s.n)) return; const am = A[k][Math.floor(i / 2) % A[k].length]; add('speaker', am, s.n, { ap: 'Kanal ' + (i % 2 ? 'B' : 'A'), note: s.sure ? '' : 'Aktiv oder passiv? Bitte prüfen' }); }));
      amps.forEach(a => { if (out.some(o => o.kind === 'speaker' && o.a === a.key) && !used.has('audio>' + a.key)) [...new Set(out.filter(o => o.kind === 'speaker' && o.a === a.key).map(o => o.a_port))].sort().forEach(ch => add('audio', root, a, { len: 5, ap: ch === 'Kanal B' ? 'Main rechts' : 'Main links', bp: ch })); });
    }
  }
  // Licht: eine Kette ab Pult oder Interface
  const ctrl = by('dmx')[0]; if (ctrl) { let prev = ctrl; const last = L.filter(l => l.kind === 'dmx'); if (last.length) { let k = ctrl.key, g = 0; for (;;) { const nx = last.find(l => l.a === k); if (!nx || ++g > 600) break; k = nx.b; } prev = N.find(n => n.key === k) || ctrl; } by('light', n => n.dmx && !used.has('dmx>' + n.key)).forEach(n => { add('dmx', prev, n, { len: prev === ctrl ? 15 : 5, chans: n.chans }); prev = n; }); }
  // Netzwerk und Bild
  const sw = by('switch')[0]; if (sw) by('ap').filter(n => !used.has('net>' + n.key)).forEach(n => add('net', sw, n, { len: 20 }));
  const pcs = by('player', n => n.pc && !used.has('video<' + n.key)), scr = by('screen', n => !used.has('video>' + n.key)); scr.slice(0, pcs.length).forEach((s, i) => add('video', pcs[i], s));
  // Strom aus dem Strom-Check; ohne Angabe der Anschlüsse eine allgemeine Quelle
  let plan = null; try { plan = power.view(db, { id: pid, name: '' }).plan; } catch (e) { /* ohne Strom-Check */ }
  const where = new Map(); if (plan) plan.circuits.forEach(c => c.phases.forEach((p, i) => p.items.forEach(it => { const A = where.get(it.name) || []; for (let k = 0; k < Math.max(1, Math.round(it.n)); k++) A.push(c.name + (c.phases.length > 1 ? ` L${i + 1}` : '')); where.set(it.name, A); })));
  N.filter(n => (['mixer', 'amp', 'light', 'dmx', 'screen', 'switch', 'rx'].includes(n.role) || (n.role === 'speaker' && n.act === 'active') || (where.get(n.name) || []).length) && !used.has('power>' + n.key)).forEach(n => { const s = (where.get(n.name) || []).shift() || (plan ? plan.circuits[0].name : 'Steckdose'); add('power', { key: 'pw:' + s, label: s }, n); });
  return out;
}

// ── Prüfung: schweigt, wenn etwas nicht sicher erkennbar ist ──
function check(N, L) {
  const by = new Map(N.map(n => [n.key, n])), out = [], say = (level, title, text, link) => out.push({ level, title, text, link: link || null }), inn = {}, outg = {};
  L.forEach(l => { (inn[`${l.kind}>${l.b}`] = inn[`${l.kind}>${l.b}`] || []).push(l); (outg[`${l.kind}<${l.a}`] = outg[`${l.kind}<${l.a}`] || []).push(l); });
  L.forEach(l => {
    const a = by.get(l.a), b = by.get(l.b), way = `${l.a_name} → ${l.b_name}`; if (!a && !freeKey(l.a)) say(1, l.a_name, 'Nicht mehr in der Packliste, aber noch verkabelt.', l.id); if (!b && !freeKey(l.b)) say(1, l.b_name, 'Nicht mehr in der Packliste, aber noch verkabelt.', l.id);
    if (b && b.role === 'speaker' && l.kind === 'speaker' && b.act === 'active') say(2, way, 'Aktive Box an einem Lautsprecherausgang, das kann sie zerstören. Sie braucht ein Line-Signal vom Pult.', l.id);
    if (a && a.role === 'amp' && b && b.role === 'speaker' && l.kind === 'audio' && b.act === 'passive') say(1, way, 'Von der Endstufe zur Box gehört ein Lautsprecherkabel, kein Tonkabel.', l.id); else if (b && b.role === 'speaker' && l.kind === 'audio' && b.act === 'passive') say(2, way, 'Passive Box ohne Endstufe dazwischen, so bleibt sie stumm.', l.id);
    if (a && l.kind === 'speaker' && a.role !== 'amp' && a.role !== 'speaker' && a.role !== 'other') say(2, way, 'Ein Lautsprecherkabel kommt aus einer Endstufe, nicht von hier.', l.id);
    if (a && b && a.role === 'mic' && l.kind === 'audio' && b.role === 'amp') say(1, way, 'Mikrofon direkt an der Endstufe ist viel zu leise. Es braucht ein Pult dazwischen.', l.id);
    if (b && l.kind === 'dmx' && ['speaker', 'amp', 'mic', 'screen'].includes(b.role)) say(1, way, 'DMX steuert Licht. Dieses Gerät gehört wohl nicht in die Kette.', l.id);
    if (MAXLEN[l.kind] && l.len > MAXLEN[l.kind]) say(1, way, { net: 'Netzwerkkabel über 90 m sind unsicher, dazwischen gehört ein Switch.', video: 'HDMI über 10 m braucht ein aktives Kabel oder SDI.', usb: 'USB über 5 m braucht eine aktive Verlängerung.', dmx: 'Über 300 m braucht DMX einen Verstärker.' }[l.kind], l.id);
  });
  // Derselbe Ausgang oder Eingang zweimal vergeben (nur, wenn er genau benannt ist)
  [['a', 'Ausgang'], ['b', 'Eingang']].forEach(([s, w]) => { const G = new Map(); L.filter(l => ['audio', 'speaker', 'dmx', 'net', 'video', 'usb'].includes(l.kind) && l[s + '_port']).forEach(l => { const k = l.kind + l[s] + l[s + '_port'].toLowerCase(); G.set(k, [...(G.get(k) || []), l]); });
    G.forEach(A => { if (A.length > 1) say(1, A[0][s + '_name'], s === 'a' ? `${w} „${A[0].a_port}“ ist ${A.length}-mal belegt: ${A.map(l => l.b_name).join(', ')}. Das geht mit Y-Kabel oder einem zweiten Ausgang.` : `${w} „${A[0].b_port}“ ist ${A.length}-mal belegt.`, A[1].id); }); });
  Object.entries(inn).forEach(([k, A]) => { const b = by.get(A[0].b), kind = A[0].kind; if (A.length < 2) return; if (kind === 'dmx') say(2, A[0].b_name, 'Bekommt DMX von zwei Seiten. Ein Gerät hat immer nur einen Eingang.', A[1].id); if (kind === 'speaker' && b && b.role === 'speaker' && new Set(A.map(l => l.a)).size > 1) say(2, A[0].b_name, 'Hängt an zwei Endstufen gleichzeitig, das kann sie zerstören.', A[1].id); });
  Object.values(outg).forEach(A => { const a = by.get(A[0].a); if (A[0].kind === 'dmx' && A.length > 1 && a && a.role === 'light') say(1, A[0].a_name, 'Verzweigt die DMX-Kette. Dafür braucht es einen Splitter, sonst flackert es.', A[1].id); });
  ['audio', 'speaker', 'dmx', 'net', 'video'].forEach(kind => {   // Kreise
    const G = new Map(); L.filter(l => l.kind === kind).forEach(l => G.set(l.a, [...(G.get(l.a) || []), l])); const st = new Map(); let hit = null;
    const go = k => { st.set(k, 1); for (const l of G.get(k) || []) { if (hit) return; if (st.get(l.b) === 1) { hit = l; return; } if (!st.has(l.b)) go(l.b); } st.set(k, 2); }; [...G.keys()].forEach(k => { if (!st.has(k) && !hit) go(k); });
    if (hit) say(kind === 'net' ? 1 : 2, `${hit.a_name} → ${hit.b_name}`, `Hier schließt sich ein Kreis. ${KINDS[kind].name} läuft immer nur in eine Richtung.`, hit.id);
  });
  // DMX: Ketten, Länge, Adressen
  const D = L.filter(l => l.kind === 'dmx'), starts = D.filter(l => !D.some(x => x.b === l.a));
  starts.forEach(s => { let k = s, n = 0, len = 0; const seen = new Set(); while (k && !seen.has(k.id)) { seen.add(k.id); n++; len += k.len || 0; k = D.find(x => x.a === k.b); } if (n > 32) say(2, s.a_name, `${n} Geräte an einer DMX-Linie. Erlaubt sind höchstens 32, dann braucht es einen Splitter.`, s.id); else if (len > 300 && !(s.len > 300)) say(1, s.a_name, `Die DMX-Linie ist ${Math.round(len)} m lang. Über 300 m braucht es einen Verstärker.`, s.id); });
  const Ad = D.filter(l => l.addr); Ad.forEach(l => { if (l.addr + (l.chans || 1) - 1 > 512) say(2, l.b_name, `Adresse ${l.addr} plus ${l.chans} Kanäle geht über 512 hinaus.`, l.id); });
  Ad.sort((a, b) => (a.uni || 1) - (b.uni || 1) || a.addr - b.addr); Ad.forEach((l, i) => { for (let j = i + 1; j < Ad.length; j++) { const m = Ad[j]; if ((m.uni || 1) !== (l.uni || 1) || m.addr >= l.addr + (l.chans || 1)) break; if (m.addr === l.addr && m.b_name.replace(/ \(\d+\)$/, '') === l.b_name.replace(/ \(\d+\)$/, '')) continue; say(1, `${l.b_name} und ${m.b_name}`, `Teilen sich DMX-Adressen ab ${m.addr}. Das eine Gerät reagiert dann auf das andere.`, m.id); break; } });   // gleiche Geräte auf gleicher Adresse sind meist Absicht
  // Was hängt noch in der Luft? Nur, wenn die Art überhaupt schon verkabelt ist
  const has = k => L.some(l => l.kind === k), on = (n, ...K) => K.some(k => inn[`${k}>${n.key}`]), off = (n, k) => outg[`${k}<${n.key}`], miss = (L2, t) => { if (L2.length) say(0, L2.length > 3 ? `${L2.slice(0, 3).map(n => n.label).join(', ')} und ${L2.length - 3} weitere` : L2.map(n => n.label).join(', '), t); };
  if (has('audio') || has('speaker')) { miss(N.filter(n => n.role === 'speaker' && !on(n, 'audio', 'speaker')), 'Bekommt noch kein Tonsignal.'); miss(N.filter(n => n.role === 'amp' && off(n, 'speaker') && !on(n, 'audio')), 'Treibt Boxen, bekommt aber selbst kein Signal.'); miss(N.filter(n => ['mic', 'rx'].includes(n.role) && !off(n, 'audio')), 'Geht noch nirgends hinein.'); }
  if (has('dmx')) miss(N.filter(n => n.role === 'light' && n.dmx && !on(n, 'dmx')), 'Hängt noch nicht in der DMX-Kette.');
  return out.sort((a, b) => b.level - a.level);
}

// ── Kabelliste gegen den Bestand: das kürzeste passende Kabel zuerst, lange Strecken zuerst bedient ──
function cables(db, pid, L) {
  const S = T(db, 'SELECT i.id, i.kind, i.length_m, i.variant, i.ends_sfx, COALESCE((SELECT SUM(qty) FROM cable_stock s WHERE s.item_id = i.id), 0) AS stock FROM cable_items i WHERE i.archived = 0 AND COALESCE(i.class, \'cable\') = \'cable\'').map(i => ({ ...i, left: i.stock })), label = i => require('./cables')._internal.itemLabel(i);
  const planned = new Map(T(db, 'SELECT item_id, qty FROM project_cable_plan WHERE project_id = ?', pid).map(r => [r.item_id, r.qty])), full = new Map(T(db, 'SELECT * FROM cable_items').map(i => [i.id, i]));
  const need = new Map(); L.forEach(l => { const k = `${l.plug}|${l.len || 0}`, r = need.get(k) || { plug: l.plug, len: l.len || 0, n: 0, take: new Map(), miss: 0 }; r.n++; need.set(k, r); });
  const R = [...need.values()].sort((a, b) => b.len - a.len); R.forEach(r => { for (let k = 0; k < r.n; k++) { const c = S.filter(i => String(i.kind).toLowerCase() === r.plug.toLowerCase() && i.left > 0 && (i.length_m || 0) >= r.len && !i.ends_sfx).sort((a, b) => (a.length_m || 0) - (b.length_m || 0))[0]; if (!c) { r.miss++; continue; } c.left--; r.take.set(c.id, (r.take.get(c.id) || 0) + 1); } });
  const plan = new Map(); R.forEach(r => r.take.forEach((n, id) => plan.set(id, (plan.get(id) || 0) + n)));
  return { rows: R.sort((a, b) => a.plug.localeCompare(b.plug, 'de') || a.len - b.len).map(r => ({ plug: r.plug, len: r.len, n: r.n, miss: r.miss, take: [...r.take].map(([id, n]) => ({ id, n, label: label(full.get(id)) })) })), plan: [...plan].map(([item_id, qty]) => ({ item_id, qty })), todo: [...plan].filter(([id, n]) => (planned.get(id) || 0) < n).length, stock: S.length };
}
function view(db, p) {
  const N = nodes(db, p.id), L = links(db, p.id), S = suggest(db, p.id, N, L);
  return { project: { id: p.id, name: p.name }, kinds: Object.entries(KINDS).map(([key, k]) => ({ key, name: k.name, plugs: k.plugs, len: k.len })), nodes: N, links: L, hints: check(N, L), suggest: S, cables: cables(db, p.id, L) };
}
const brief = (db, pid) => { const N = nodes(db, pid), L = links(db, pid), H = check(N, L); return { n: L.length, done: L.filter(l => l.done_at).length, bad: H.filter(h => h.level === 2).length, warn: H.filter(h => h.level === 1).length, open: suggest(db, pid, N, L).filter(s => s.kind !== 'power').length }; };

function register(app, { getDb, logger }) {
  getDb().exec(`CREATE TABLE IF NOT EXISTS signal_links (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL, a_name TEXT NOT NULL, b_name TEXT NOT NULL, a_port TEXT, b_port TEXT, plug TEXT NOT NULL, len REAL, note TEXT, addr INTEGER, chans INTEGER, uni INTEGER, pos INTEGER NOT NULL DEFAULT 0, done_at TEXT, done_name TEXT, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_signal_links ON signal_links(project_id)`);
  const wrap = fn => (req, res) => { try { const db = getDb(), p = db.prepare('SELECT id, name FROM projects WHERE id = ? AND deleted_at IS NULL').get(req.params.id); if (!p) throw err('Projekt nicht gefunden', 404); fn(req, res, db, p); } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); logger.error('[Verkabelung] ' + req.originalUrl, e); res.status(500).json({ error: 'Interner Fehler' }); } };
  const send = (res, db, p) => res.json(view(db, p)), own = (db, p, id) => { const r = db.prepare('SELECT * FROM signal_links WHERE id = ? AND project_id = ?').get(id, p.id); if (!r) throw err('Verbindung nicht gefunden', 404); return r; };
  const int = (v, lo, hi, m) => { if (v === '' || v == null) return null; const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw err(m); return n; };
  const ins = (db, pid, r) => { const pos = (db.prepare('SELECT MAX(pos) m FROM signal_links WHERE project_id = ?').get(pid).m || 0) + 1; db.prepare('INSERT INTO signal_links (id, project_id, kind, a, b, a_name, b_name, a_port, b_port, plug, len, note, addr, chans, uni, pos, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), pid, r.kind, r.a, r.b, r.a_name, r.b_name, r.a_port || null, r.b_port || null, r.plug, r.len, r.note || null, r.addr || null, r.chans || null, r.uni || null, pos, new Date().toISOString()); };
  function read(db, p, b, old) {
    const N = new Map(nodes(db, p.id).map(n => [n.key, n.label])), end = (k, was, w) => { k = cut(k, 160); if (freeKey(k)) { const n = cut(nameOf(k), 60); if (!n) throw err(`Bitte wählen, ${w}.`); return [k.slice(0, k.indexOf(':') + 1) + n, n]; } if (N.has(k)) return [k, N.get(k)]; if (old && old[was] === k) return [k, old[was + '_name']]; throw err(`Bitte wählen, ${w}.`); };
    if (!KINDS[b.kind]) throw err('Bitte die Art der Verbindung wählen.'); const [a, an] = end(b.a, 'a', 'wo das Kabel anfängt'), [c, cn] = end(b.b, 'b', 'wo das Kabel hinführt'); if (a === c) throw err('Anfang und Ende sind dasselbe Gerät.');
    const len = b.len === '' || b.len == null ? null : parseFloat(String(b.len).replace(',', '.')); if (len != null && !(len > 0 && len <= 1000)) throw err('Bitte eine Länge bis 1000 m eintragen.'); const dmx = b.kind === 'dmx';
    return { kind: b.kind, a, b: c, a_name: an, b_name: cn, a_port: cut(b.a_port, 40), b_port: cut(b.b_port, 40), plug: KINDS[b.kind].plugs.includes(b.plug) ? b.plug : KINDS[b.kind].plugs[0], len: len == null ? null : Math.round(len * 10) / 10, note: cut(b.note, 200), addr: dmx ? int(b.addr, 1, 512, 'DMX-Adressen gehen von 1 bis 512.') : null, chans: dmx ? int(b.chans, 1, 512, 'Bitte 1 bis 512 Kanäle eintragen.') : null, uni: dmx ? int(b.uni, 1, 64, 'Bitte ein Universum von 1 bis 64 eintragen.') || 1 : null };
  }
  const U = '/api/projects/:id/signal';
  app.get(U, wrap((req, res, db, p) => send(res, db, p)));
  app.post(U, wrap((req, res, db, p) => { if (links(db, p.id).length >= 600) throw err('Mehr als 600 Verbindungen gehen nicht.'); ins(db, p.id, read(db, p, req.body || {})); send(res, db, p); }));
  app.post(U + '/apply', wrap((req, res, db, p) => { const want = new Set(Array.isArray((req.body || {}).sid) ? req.body.sid.map(String) : []), S = suggest(db, p.id, nodes(db, p.id), links(db, p.id)).filter(s => want.has(s.sid)); if (!S.length) throw err('Bitte mindestens eine Verbindung wählen.'); db.transaction(() => S.forEach(s => ins(db, p.id, s)))(); send(res, db, p); }));
  // Adressen der Reihe nach vergeben. Vorhandene bleiben, wenn all nicht gesetzt ist
  app.post(U + '/address', wrap((req, res, db, p) => {
    const all = !!(req.body || {}).all, D = links(db, p.id).filter(l => l.kind === 'dmx' && (all || !l.addr)); if (!D.length) throw err('Es gibt nichts zu adressieren.'); if (D.some(l => !l.chans)) throw err('Bei einem Gerät fehlt die Kanalzahl. Tipp die Verbindung an und trag sie ein.');
    db.transaction(() => { const busy = new Map(); if (!all) links(db, p.id).filter(l => l.kind === 'dmx' && l.addr).forEach(l => busy.set(l.uni || 1, [...(busy.get(l.uni || 1) || []), [l.addr, l.addr + (l.chans || 1) - 1]]));
      D.forEach(l => { const u = l.uni || 1, B = busy.get(u) || []; let a = 1; for (;;) { const hit = B.find(([s, e]) => a <= e && a + l.chans - 1 >= s); if (!hit) break; a = hit[1] + 1; } if (a + l.chans - 1 > 512) throw err(`Universum ${u} ist voll. Leg einen Teil der Geräte auf Universum ${u + 1}.`); B.push([a, a + l.chans - 1]); busy.set(u, B); db.prepare('UPDATE signal_links SET addr = ? WHERE id = ?').run(a, l.id); }); })(); send(res, db, p);
  }));
  app.post(U + '/cables', wrap((req, res, db, p) => { const c = cables(db, p.id, links(db, p.id)); if (!c.plan.length) throw err('Im Bestand ist kein passendes Kabel.'); const q = db.prepare('INSERT INTO project_cable_plan (project_id, item_id, qty) VALUES (?, ?, ?) ON CONFLICT(project_id, item_id) DO UPDATE SET qty = MAX(qty, excluded.qty)'); db.transaction(() => c.plan.forEach(r => q.run(p.id, r.item_id, r.qty)))(); send(res, db, p); }));
  app.post(U + '/clear', wrap((req, res, db, p) => { if ((req.body || {}).what === 'ticks') db.prepare('UPDATE signal_links SET done_at = NULL, done_name = NULL WHERE project_id = ?').run(p.id); else db.prepare('DELETE FROM signal_links WHERE project_id = ?').run(p.id); send(res, db, p); }));
  app.put(U + '/:lid', wrap((req, res, db, p) => { const o = own(db, p, req.params.lid), r = read(db, p, req.body || {}, o), same = r.a === o.a && r.b === o.b && r.kind === o.kind; db.prepare('UPDATE signal_links SET kind = ?, a = ?, b = ?, a_name = ?, b_name = ?, a_port = ?, b_port = ?, plug = ?, len = ?, note = ?, addr = ?, chans = ?, uni = ?, done_at = ?, done_name = ? WHERE id = ?').run(r.kind, r.a, r.b, r.a_name, r.b_name, r.a_port || null, r.b_port || null, r.plug, r.len, r.note || null, r.addr, r.chans, r.uni, same ? o.done_at : null, same ? o.done_name : null, o.id); if (r.kind === 'dmx' && r.chans) { const bare = s => s.replace(/ \(\d+\)$/, ''); links(db, p.id).filter(l => l.kind === 'dmx' && !l.chans && bare(l.b_name) === bare(r.b_name)).forEach(l => db.prepare('UPDATE signal_links SET chans = ? WHERE id = ?').run(r.chans, l.id)); } send(res, db, p); }));
  app.delete(U + '/:lid', wrap((req, res, db, p) => { db.prepare('DELETE FROM signal_links WHERE id = ?').run(own(db, p, req.params.lid).id); send(res, db, p); }));
  app.post(U + '/:lid/check', wrap((req, res, db, p) => { const o = own(db, p, req.params.lid), on = !!(req.body || {}).on; db.prepare('UPDATE signal_links SET done_at = ?, done_name = ? WHERE id = ?').run(on ? new Date().toISOString() : null, on ? req.user.name || '' : null, o.id); send(res, db, p); }));   // Abhaken darf, wer das Projekt sieht
  app.get('/api/projects/:id/signal-brief', wrap((req, res, db, p) => res.json(brief(db, p.id))));
}
module.exports = { register, suggest, check, nodes, role, KINDS };
