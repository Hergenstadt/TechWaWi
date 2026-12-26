/* Einmessen (Modul): Messungen mit Mikrofon, Auswertung gegen das Modell der Beschallung, Rückgabe der Einstellungen. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), AC = window.AC, TN = window.TN, PID = new URLSearchParams(location.search).get('id');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const de = (v, d = 1) => v == null || isNaN(v) ? '–' : (+v).toLocaleString('de-DE', { maximumFractionDigits: d });
  const uid = () => Math.random().toString(36).slice(2, 10), rad = d => d * Math.PI / 180, C = 343;
  const DEF = () => ({ cal: { spl: null, lat: 0 }, io: { inp: '', out: '', gain: -30 }, pts: [], meas: [], sim: false, eq: {}, sel: null, src: 'all', st: 'alle', applied: [], tab: 'prep' });
  let plan, pdata, ac, T = DEF(), saveT = 0, tab = 'prep', busy = false, stopFlag = false, last = null, calc = {};
  const USE = { speech: 'Sprache', music: 'Musik', mixed: 'Gemischt' };

  // ---------- Laden und Speichern ----------
  async function load() {
    plan = await api.get('/api/plans/' + PID); pdata = Object.assign({ objects: [], floors: [{ id: 'f0', name: 'EG' }] }, plan.data || {});
    try { const mods = await api.get('/api/projects/' + plan.project_id + '/modules'); if (!(mods.booked || []).includes('tuning')) { try { await api.post('/api/projects/' + plan.project_id + '/modules', { module: 'tuning' }); showToast('Modul „Einmessen“ wurde dem Projekt hinzugefügt', 'success'); } catch (e) { return notBooked(); } } } catch (e) { /* ohne Prüfung weiter */ }
    ac = (await api.get('/api/plans/' + PID + '/acoustics')).data || {};
    if (!ac.spk || !ac.spk.length) { $('#tn-banner').hidden = false; $('#tn-banner').textContent = 'In diesem Plan sind noch keine Lautsprecher platziert. Zuerst in der Beschallung planen, dann einmessen.'; ac = Object.assign({ spk: [], aud: [], set: {}, hall: { st: 'empty', rt: 2, h: 8 }, tgt: { use: 'mixed', haas: 8, lf: 2 } }, ac); }
    ac.set = ac.set || {}; ac.hall = Object.assign({ st: 'empty', rt: 2, h: 8 }, ac.hall); ac.tgt = Object.assign({ use: 'mixed', haas: 8, lf: 2, crest: 12 }, ac.tgt); ac.aud = ac.aud || [];
    const r = await api.get('/api/plans/' + PID + '/tuning'); T = Object.assign(DEF(), r.data || {}); T.cal = Object.assign({ spl: null, lat: 0 }, T.cal); T.io = Object.assign(DEF().io, T.io); tab = T.tab || 'prep';
    $('#tn-name').textContent = 'Einmessen – ' + (plan.name || 'Plan'); document.title = 'Einmessen – ' + (plan.name || 'Plan'); $('#tn-back').href = '/acoustics.html?id=' + encodeURIComponent(PID);
    WorkNav.mount($('#wn'), { pid: PID, projectId: plan.project_id, projectName: plan.project_name, name: plan.name, here: 'tuning', beforeLeave: async () => { clearTimeout(saveT); try { await putNow(); } catch (e) { } } });
    if (!T.pts.length && ac.aud.some(a => a.t !== 'stage')) suggest(true);
    drawMap(); renderTabs(); render();
  }
  function notBooked() { $('.tn-main').innerHTML = `<div class="card" style="padding:30px;grid-column:1/-1;text-align:center"><h3>Das Modul „Einmessen“ ist für dieses Projekt nicht gebucht.</h3><p><button class="btn btn-primary" id="tn-book">Modul hinzufügen</button></p></div>`; $('#tn-book').onclick = async () => { try { await api.post('/api/projects/' + plan.project_id + '/modules', { module: 'tuning' }); location.reload(); } catch (e) { showToast(e.message || 'Fehler', 'error'); } }; }
  const mark = t => { $('#tn-save').textContent = t; };
  function save() { clearTimeout(saveT); mark('Ungespeichert …'); saveT = setTimeout(async () => { try { T.tab = tab; await api.put('/api/plans/' + PID + '/tuning', { data: T }); mark('Gespeichert'); } catch (e) { mark('Fehler beim Speichern'); } }, 800); }

  // ---------- Modell aus der Beschallung ----------
  const floorId = () => ac.set.floor || pdata.floors[0].id, ze = () => +ac.set.ear || 1.7, roleOf = s => AC.roleOf(s);
  const onFl = o => (o.fl || pdata.floors[0].id) === floorId();
  function wallList() { const out = []; (pdata.objects || []).filter(o => onFl(o) && (o.lib === 'wall' || o.lib === 'glasswall')).forEach(o => { const al = o.w >= o.h, L = al ? o.w : o.h, a = rad((o.r || 0) + (al ? 0 : 90)), c = Math.cos(a) * L / 2, sn = Math.sin(a) * L / 2; out.push({ ax: o.x - c, ay: o.y - sn, bx: o.x + c, by: o.y + sn, tl: o.lib === 'glasswall' ? 22 : 30 }); }); return out; }
  function hallBounds() { let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; wallList().forEach(w => { x1 = Math.min(x1, w.ax, w.bx); y1 = Math.min(y1, w.ay, w.by); x2 = Math.max(x2, w.ax, w.bx); y2 = Math.max(y2, w.ay, w.by); }); return x1 > x2 ? null : { x1, y1, x2, y2 }; }
  const audZ = () => ac.aud.filter(a => a.t !== 'stage');
  function hallCfg() { const b = hallBounds(), area = +ac.hall.area > 0 ? +ac.hall.area : b ? Math.round((b.x2 - b.x1) * (b.y2 - b.y1) * .85) : 400; return { st: ac.hall.st, rt: +ac.hall.rt || 2, h: +ac.hall.h || 8, area, aud: audZ().reduce((a, z) => a + AC.zoneArea(z), 0) }; }
  const cfg = () => ({ cal: ac.cal, walls: wallList(), hallRect: hallBounds(), g: 0, crest: +ac.tgt.crest || 12, coh: ac.set.coh === 'auto' ? undefined : ac.set.coh, hall: hallCfg() });
  const spkName = s => { const m = AC.byId(s.m); return s.name || (m ? m.name.replace('Ingenia ', '').replace('DVX ', '') : '?'); };
  const active = () => ac.spk.filter(s => !s.mute && roleOf(s) !== 'mon');
  function groupSpk(src) { if (!src || src === 'all') return active(); if (['main', 'sub', 'fill'].includes(src)) return active().filter(s => roleOf(s) === src); const s = ac.spk.find(q => q.id === src); return s ? [s] : []; }
  const srcName = src => src === 'all' ? 'Alle Lautsprecher' : src === 'main' ? 'Main' : src === 'sub' ? 'Subs' : src === 'fill' ? 'Fill / Delay' : (() => { const s = ac.spk.find(q => q.id === src); return s ? spkName(s) : 'Lautsprecher'; })();
  const eqTargets = src => src === 'all' ? active().filter(s => roleOf(s) !== 'sub') : groupSpk(src);
  const ptById = id => T.pts.find(p => p.id === id);
  // Vorhersage für Messpunkt und Quelle: Pegel je Band, erste Ankunft, Direkt zu Hall
  function pred(pt, src) {
    const g = groupSpk(src); if (!g.length || !pt) return null; const P = AC.prep(g, cfg()), z = pt.z != null ? pt.z : ze(), L = {}; AC.BANDS.forEach(f => L[f] = AC.levelP(P, pt.x, pt.y, z, f)); const dr = AC.levelP.dr;
    let arr = 1e9, dist = 0; g.forEach(s => { const sp = AC.stackPos(s, ac.spk), d = Math.hypot(sp[0] - pt.x, sp[1] - pt.y, (sp[2] != null ? sp[2] : 3) - z), t = d / C * 1000 + (s.d || 0); if (t < arr) { arr = t; dist = d; } });
    return { L, arr, dist, dr };
  }

  // ---------- Karte ----------
  let mv = { x: 0, y: 0, w: 30, h: 20 };
  function mapBounds() { const xs = [], ys = [], add = (x, y) => { xs.push(x); ys.push(y); }; ac.aud.forEach(a => { (a.pts || [[a.x, a.y], [a.x + a.w, a.y + a.h]]).forEach(p => add(p[0], p[1])); }); ac.spk.forEach(s => add(s.x, s.y)); T.pts.forEach(p => add(p.x, p.y)); wallList().forEach(w => { add(w.ax, w.ay); add(w.bx, w.by); }); if (!xs.length) return { x: 0, y: 0, w: 30, h: 20 }; const x1 = Math.min(...xs) - 2, y1 = Math.min(...ys) - 2, x2 = Math.max(...xs) + 2, y2 = Math.max(...ys) + 2; return { x: x1, y: y1, w: Math.max(5, x2 - x1), h: Math.max(5, y2 - y1) }; }
  const ROLE_C = { main: '#ff6b35', fill: '#ff9f0a', sub: '#af52de', mon: '#8e8e93' };
  function drawMap() {
    mv = mapBounds(); const svg = $('#tn-svg'), st = mv.w / 100; svg.setAttribute('viewBox', `${mv.x} ${mv.y} ${mv.w} ${mv.h}`);
    let h = wallList().map(w => `<line x1="${w.ax}" y1="${w.ay}" x2="${w.bx}" y2="${w.by}" stroke="#888" stroke-width="${.25}"/>`).join('');
    ac.aud.forEach(a => { const pts = (a.pts && a.pts.length > 2 ? a.pts : [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]]).map(p => p.join(',')).join(' '); h += `<polygon points="${pts}" fill="${a.t === 'stage' ? 'rgba(255,159,10,.25)' : 'rgba(48,176,199,.18)'}" stroke="${a.t === 'stage' ? '#ff9f0a' : '#30b0c7'}" stroke-width=".2"/>`; });
    ac.spk.forEach(s => { const m = AC.byId(s.m); if (m) h += `<g transform="translate(${s.x} ${s.y}) rotate(${s.r || 0})"><circle r=".5" fill="${ROLE_C[roleOf(s)] || '#888'}"/><path d="M0 0 L0 -1.6" stroke="${ROLE_C[roleOf(s)] || '#888'}" stroke-width=".25"/></g>`; });
    T.pts.forEach((p, i) => { const on = p.id === T.sel, n = T.meas.filter(q => q.pt === p.id).length; h += `<g data-p="${p.id}" style="cursor:pointer"><circle cx="${p.x}" cy="${p.y}" r="${on ? 1.1 : .85}" fill="${n ? '#34c759' : '#fff'}" stroke="${on ? '#ff453a' : '#30b0c7'}" stroke-width=".3"/><text x="${p.x}" y="${p.y}" font-size="1" text-anchor="middle" dominant-baseline="central" fill="#111" pointer-events="none">${i + 1}</text></g>`; });
    svg.innerHTML = h; svg.querySelectorAll('[data-p]').forEach(g => g.onclick = e => { e.stopPropagation(); T.sel = g.dataset.p; save(); drawMap(); renderPts(); render(); });
    renderPts();
  }
  $('#tn-svg').addEventListener('click', e => { const svg = $('#tn-svg'), r = svg.getBoundingClientRect(), sc = Math.min(r.width / mv.w, r.height / mv.h), ox = (r.width - mv.w * sc) / 2, oy = (r.height - mv.h * sc) / 2, x = mv.x + (e.clientX - r.left - ox) / sc, y = mv.y + (e.clientY - r.top - oy) / sc; if (x < mv.x || y < mv.y || x > mv.x + mv.w || y > mv.y + mv.h) return; const p = { id: uid(), name: 'Messpunkt ' + (T.pts.length + 1), x: +x.toFixed(2), y: +y.toFixed(2), z: ze() }; T.pts.push(p); T.sel = p.id; save(); drawMap(); render(); });
  function renderPts() { $('#tn-pts').innerHTML = T.pts.length ? T.pts.map((p, i) => `<div class="tn-pt ${p.id === T.sel ? 'on' : ''}" data-s="${p.id}"><b>${i + 1}</b><span>${esc(p.name)}</span><span class="n">${T.meas.filter(q => q.pt === p.id).length} Messungen</span><button class="btn btn-ghost btn-sm" data-x="${p.id}" title="Punkt entfernen">✕</button></div>`).join('') : '<p class="tn-note">Noch kein Messpunkt. In den Plan klicken oder „Vorschlagen“.</p>';
    $('#tn-pts').querySelectorAll('[data-s]').forEach(d => d.onclick = () => { T.sel = d.dataset.s; save(); drawMap(); render(); });
    $('#tn-pts').querySelectorAll('[data-x]').forEach(b => b.onclick = async e => { e.stopPropagation(); const id = b.dataset.x, n = T.meas.filter(q => q.pt === id).length; if (n && !await askConfirm('Der Punkt hat ' + n + ' Messungen. Punkt und Messungen löschen?')) return; T.pts = T.pts.filter(p => p.id !== id); T.meas = T.meas.filter(q => q.pt !== id); if (T.sel === id) T.sel = null; save(); drawMap(); render(); }); }
  const pip = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
  async function suggest(quiet) {
    const zs = audZ(); if (!zs.length) { if (!quiet) showToast('Keine Publikumsfläche im Plan', 'error'); return; }
    if (T.pts.length && !quiet && !await askConfirm('Vorhandene Messpunkte ersetzen?\n\nDie bisherigen Messungen gehen verloren.', { label: 'Ersetzen' })) return;
    const z = zs.slice().sort((a, b) => AC.zoneArea(b) - AC.zoneArea(a))[0], poly = z.pts && z.pts.length > 2 ? z.pts : [[z.x, z.y], [z.x + z.w, z.y], [z.x + z.w, z.y + z.h], [z.x, z.y + z.h]], xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
    const spots = [[.5, .5], [.25, .3], [.75, .3], [.25, .75], [.75, .75], [.5, .12]], out = []; spots.forEach(([a, b]) => { let x = x1 + (x2 - x1) * a, y = y1 + (y2 - y1) * b; if (!pip(poly, x, y)) { const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2; for (let k = 1; k <= 10 && !pip(poly, x, y); k++) { x += (cx - x) * .15; y += (cy - y) * .15; } } if (pip(poly, x, y)) out.push({ id: uid(), name: 'Messpunkt ' + (out.length + 1), x: +x.toFixed(2), y: +y.toFixed(2), z: ze() }); });
    T.pts = out; T.meas = quiet ? T.meas : []; T.sel = out[0] && out[0].id; save(); drawMap(); render();
  }
  $('#tn-suggest').onclick = () => suggest(false);

  // ---------- Audio ----------
  let actx = null, stream = null;
  const getCtx = () => { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); return actx; };
  const secure = () => window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
  async function openMic() {
    if (!secure()) throw new Error('Das Mikrofon geht nur über https oder localhost. Seite über die gesicherte Adresse öffnen.');
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: T.io.inp ? { exact: T.io.inp } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    const c = getCtx(); if (c.state === 'suspended') await c.resume(); if (T.io.out && c.setSinkId) { try { await c.setSinkId(T.io.out); } catch (e) { /* Standardausgabe */ } }
  }
  // Spielt buf (Float32) ab und nimmt gleichzeitig auf. Liefert { rec, fs, off } mit off = Abstand Aufnahmestart zu Abspielstart in s
  function playRec(sig, secs, gainDb, onLevel) {
    return new Promise((resolve, reject) => {
      const c = getCtx(), fs = c.sampleRate, src = c.createMediaStreamSource(stream), proc = c.createScriptProcessor(4096, 1, 1), mute = c.createGain(); mute.gain.value = 0;
      const blocks = []; let t00 = null, n = 0, total = Math.round(secs * fs), peak = 0;
      const ab = c.createBuffer(1, sig.length, fs); ab.copyToChannel(sig, 0); const ps = c.createBufferSource(); ps.buffer = ab; const g = c.createGain(); g.gain.value = Math.pow(10, gainDb / 20); ps.connect(g); g.connect(c.destination);
      const ts = c.currentTime + .4; let fin = false;
      const done = (err) => { if (fin) return; fin = true; try { ps.stop(); } catch (e) {} try { proc.disconnect(); src.disconnect(); mute.disconnect(); } catch (e) {} if (err) return reject(err); const rec = new Float32Array(total); let o = 0; blocks.forEach(b => { const m = Math.min(b.length, total - o); if (m > 0) rec.set(b.subarray(0, m), o); o += b.length; }); resolve({ rec, fs, off: ts - t00, peak }); };
      proc.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); if (t00 == null) t00 = e.playbackTime - d.length / fs; const b = new Float32Array(d); blocks.push(b); n += b.length; let m = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > m) m = v; } peak = Math.max(peak, m); if (onLevel) onLevel(m); if (stopFlag) done(new Error('Abgebrochen')); else if (n >= total) done(); };
      src.connect(proc); proc.connect(mute); mute.connect(c.destination); ps.start(ts);
    });
  }
  const meter = v => { const el = $('#tn-lvl'); if (el) el.style.width = Math.min(100, Math.max(0, (20 * Math.log10(v + 1e-6) + 60) / 60 * 100)) + '%'; if (el) el.style.background = v > .95 ? '#ff453a' : v > .5 ? '#ff9f0a' : '#34c759'; };
  const status = t => { const el = $('#tn-stat'); if (el) el.textContent = t; };
  async function safety() { if (T.io.warned) return true; if (!confirm('Achtung: Die Anlage spielt gleich einen lauten Sweep. Lautstärke vorher am Pult auf sicheren Wert stellen, Publikum und Ohren schützen. Mit „Stopp“ lässt sich jederzeit abbrechen. Fortfahren?')) return false; T.io.warned = true; save(); return true; }

  // ---------- Simulation: erzeugt Messwerte aus dem Modell ----------
  const rnd = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
  const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  function simSweep(pt, src, fs) {
    const p = pred(pt, src); if (!p) throw new Error('Kein Lautsprecher in der Quelle'); const r = rnd(hash(pt.id + src)), isSub = src === 'sub' || (ac.spk.find(s => s.id === src) && roleOf(ac.spk.find(s => s.id === src)) === 'sub');
    const rs = rnd(hash(src + 'sys')), peaks = [{ f: 250 + rs() * 400, g: -4 - rs() * 3, q: 1.5 }, { f: 2500 + rs() * 2500, g: 4 + rs() * 3, q: 2 }, { f: 70 + rs() * 50, g: 3 + rs() * 3, q: 3 }, { f: 400 + r() * 6000, g: (r() - .5) * 4, q: 4 }];
    const sw = TN.sweep({ fs, T: 4 }), ir = TN.simIR({ fs, delay: p.arr + (T.cal.lat || 0), len: 2.5, rt: (+ac.hall.rt || 1.8) * (.9 + .2 * r()), dr: p.dr > 40 ? 30 : p.dr, peaks, lowcut: isSub ? 30 : 70, highcut: isSub ? 150 : 17000 });
    return { sw, rec: TN.simRecord(sw, ir, { latency: 25, noise: -75, gain: .2 }), fs, off: .025, sim: true };
  }
  function simPink(pt, src) { const p = pred(pt, src), r = rnd(hash(pt.id + src + 'p')), band = {}; let drive = 80; AC.BANDS.forEach(f => band[f] = (p ? p.L[f] : 60) + drive - 90 + (r() - .5) * 4 + (f <= 125 ? 1.5 : 0)); return { band, a: 0 + (band[1000] + 3), z: band[1000] + 6 }; }

  // ---------- Messungen ----------
  const sweepOf = fs => (calc.sw && calc.sw.fs === fs) ? calc.sw : (calc.sw = TN.sweep({ fs, T: 5, f1: 20, f2: 20000 }));
  async function runBusy(fn, label) {
    if (busy) return; busy = true; stopFlag = false; renderBtns(); status(label || 'Läuft …'); try { await fn(); } catch (e) { status(e.message === 'Abgebrochen' ? 'Abgebrochen' : ''); if (e.message !== 'Abgebrochen') showToast(e.message || 'Messung fehlgeschlagen', 'error'); } finally { busy = false; meter(0); renderBtns(); }
  }
  const renderBtns = () => document.querySelectorAll('[data-busy]').forEach(b => b.disabled = busy);
  async function measSweep(opt) {
    opt = opt || {}; const pt = ptById(T.sel), src = T.src || 'all'; if (!opt.noPt && !pt) throw new Error('Zuerst einen Messpunkt wählen'); let r, fs;
    if (T.sim) { fs = 48000; status('Simulation …'); await new Promise(z => setTimeout(z, 50)); r = simSweep(pt, src, fs); }
    else { if (!(await safety())) throw new Error('Abgebrochen'); await openMic(); fs = getCtx().sampleRate; const sw = sweepOf(fs); status('Sweep läuft … (' + sw.T + ' s)'); const x = await playRec(sw.x, sw.T + 3, +T.io.gain, meter); r = { sw, rec: x.rec, fs, off: x.off, peak: x.peak }; }
    status('Werte ich aus …'); await new Promise(z => setTimeout(z, 20)); const h = TN.deconv(r.rec, r.sw), a = TN.analyse(h), t0 = a.t0 - r.off * 1000 - (opt.noLat ? 0 : (T.cal.lat || 0));
    return { a, t0, peak: r.peak || 0, sim: !!r.sim };
  }
  async function doSweep() {
    await runBusy(async () => {
      const pt = ptById(T.sel), x = await measSweep(), a = x.a, m = { id: uid(), kind: 'sweep', pt: pt.id, src: T.src || 'all', at: Date.now(), st: T.st === 'nach' ? 'nach' : 'vor', sim: x.sim, gdb: +T.io.gain, t0: +x.t0.toFixed(2), snr: +a.snr.toFixed(0), clip: x.peak > .98, f: null, m: a.m, p: a.p.map(v => +v.toFixed(2)), rt: a.rt, c50: a.c50, d50: a.d50, mtf: a.mtf, sti: a.sti, edt: a.edt };
      delete m.f; T.meas.push(m); last = m; save(); drawMap(); status(m.clip ? 'Übersteuert! Pegel am Mikrofonvorverstärker oder Ausgangspegel senken.' : m.snr < 25 ? 'Rauschabstand nur ' + m.snr + ' dB, Ausgangspegel erhöhen.' : 'Fertig: Rauschabstand ' + m.snr + ' dB'); render();
    }, 'Messe …');
  }
  async function doPink() {
    await runBusy(async () => {
      const pt = ptById(T.sel); if (!pt) throw new Error('Zuerst einen Messpunkt wählen'); const src = T.src || 'all'; let lv, sim = false;
      if (T.sim) { lv = simPink(pt, src); sim = true; await new Promise(z => setTimeout(z, 200)); }
      else { if (!(await safety())) throw new Error('Abgebrochen'); await openMic(); const fs = getCtx().sampleRate, secs = 10, x = await playRec(TN.pink(Math.round(secs * fs), 7), secs + .8, +T.io.gain, meter); lv = TN.levels(x.rec.subarray(Math.round(fs * 1.2)), fs, T.cal.spl || 0); if (!lv) throw new Error('Aufnahme zu kurz'); lv.clip = x.peak > .98; }
      const m = { id: uid(), kind: 'pink', pt: pt.id, src, at: Date.now(), st: T.st === 'nach' ? 'nach' : 'vor', sim, abs: T.cal.spl != null || sim, lvl: { band: lv.band, a: lv.a }, clip: !!lv.clip };
      T.meas.push(m); last = m; save(); drawMap(); status('Pegel ' + de(lv.a) + ' dB(A)' + (m.abs ? '' : ' (nicht kalibriert, relativ)')); render();
    }, 'Messe Pegel …');
  }
  async function doCalib() {
    await runBusy(async () => {
      if (T.sim) throw new Error('Simulation: Kalibrierung nicht nötig'); await openMic(); const fs = getCtx().sampleRate; status('Kalibrator läuft? Nehme 5 s auf …');
      const c = getCtx(), src = c.createMediaStreamSource(stream), proc = c.createScriptProcessor(4096, 1, 1), mute = c.createGain(); mute.gain.value = 0; const blocks = []; let n = 0;
      await new Promise(res => { proc.onaudioprocess = e => { const d = new Float32Array(e.inputBuffer.getChannelData(0)); blocks.push(d); n += d.length; let m = 0; d.forEach(v => m = Math.max(m, Math.abs(v))); meter(m); if (n >= 5 * fs || stopFlag) res(); }; src.connect(proc); proc.connect(mute); mute.connect(c.destination); });
      src.disconnect(); proc.disconnect(); const x = new Float32Array(n); let o = 0; blocks.forEach(b => { x.set(b, o); o += b.length; }); const lv = TN.levels(x.subarray(fs), fs, 0); if (!lv) throw new Error('Aufnahme zu kurz');
      const b1k = lv.band[1000]; if (b1k < -80) throw new Error('Kein Signal. Kalibrator aufstecken und einschalten (1 kHz, 94 dB).');
      T.cal.spl = +(94 - b1k).toFixed(1); save(); status('Kalibriert: Versatz ' + de(T.cal.spl) + ' dB'); render();
    }, 'Kalibriere …');
  }
  async function doLatency() {
    await runBusy(async () => {
      if (T.sim) throw new Error('Simulation: Latenzmessung nicht nötig'); if (!await askConfirm('Latenz messen\n\nAusgang des Interfaces direkt mit dem Eingang verbinden (Kabel, ohne Lautsprecher) und den Eingangspegel auf niedrig stellen.', { label: 'Messen' })) throw new Error('Abgebrochen');
      await openMic(); const fs = getCtx().sampleRate, sw = sweepOf(fs); status('Messe Latenz …'); const x = await playRec(sw.x, sw.T + 1, -30, meter), a = TN.analyse(TN.deconv(x.rec, sw)); T.cal.lat = +(a.t0 - x.off * 1000).toFixed(2); save(); status('Latenz ' + de(T.cal.lat, 2) + ' ms (wird von allen Laufzeiten abgezogen)'); render();
    }, 'Messe Latenz …');
  }
  async function devices() {
    try { await openMic(); } catch (e) { showToast(e.message, 'error'); return; } const d = await navigator.mediaDevices.enumerateDevices(), opt = (k, sel) => d.filter(x => x.kind === k).map(x => `<option value="${esc(x.deviceId)}" ${x.deviceId === sel ? 'selected' : ''}>${esc(x.label || k)}</option>`).join('');
    $('#tn-inp').innerHTML = '<option value="">Standard</option>' + opt('audioinput', T.io.inp); $('#tn-out').innerHTML = '<option value="">Standard</option>' + opt('audiooutput', T.io.out); status('Geräte geladen');
  }

  // ---------- Auswertung ----------
  const sweeps = (src, st) => T.meas.filter(m => m.kind === 'sweep' && (!src || m.src === src) && (!st || st === 'alle' || m.st === st) && ptById(m.pt));
  const latest = (pt, src, st) => sweeps(src, st).filter(m => m.pt === pt).sort((a, b) => b.at - a.at)[0];
  const bandVal = (m, f) => { const i = TN.LOGF.findIndex(x => x >= f); return m.m[i]; };
  const smooth = (a, w) => a.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(a.length - 1, i + w); k++) { s += a[k]; c++; } return s / c; });
  function targetFor(src) { const sub = src === 'sub' || (groupSpk(src)[0] && groupSpk(src).every(s => roleOf(s) === 'sub')); const t = sub ? TN.LOGF.map(() => 0) : TN.target(ac.tgt.use || 'mixed', { lf: +ac.tgt.lf }); return { t, sub }; }
  function evalGroup(src, st) {
    const list = sweeps(src, st); if (!list.length) return null; const { t, sub } = targetFor(src), ref = sub ? [40, 110] : [200, 4000], nm = list.map(m => norm(m.m, ref)), sp = TN.spatial(nm.map(m => ({ m }))), opt = sub ? { fLo: 30, fHi: 160, ref: [40, 110], maxBoost: 3 } : { fLo: 63, fHi: 12000, ref: [200, 4000], maxBoost: 3 };
    const fit = TN.fitPEQ(sp.avg, t, sp.sd, Object.assign(opt, T.eqOpt || {})), after = TN.LOGF.map((f, i) => sp.avg[i] + fit.shift + TN.eqGain(fit.bands, f));
    return { list, nm, avg: sp.avg, sd: sp.sd, t, fit, after, sub, shift: fit.shift };
  }
  function drawChart(cv, series, o) {
    o = o || {}; const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 600, H = cv.clientHeight || 260; cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr); const dark = document.documentElement.getAttribute('data-theme') !== 'light', fg = dark ? '#aaa' : '#555', gr = dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.1)';
    const vals = series.flatMap(s => s.y).filter(isFinite), f1 = o.f1 || 20, f2 = o.f2 || 20000; let lo = o.lo != null ? o.lo : Math.floor(Math.min(...vals) / 5) * 5, hi = o.hi != null ? o.hi : Math.ceil(Math.max(...vals) / 5) * 5; if (!isFinite(lo)) { lo = 0; hi = 10; } if (hi - lo < 15) { hi += 5; lo -= 5; }
    const L = 34, R = 8, Tp = 8, B = 20, px = f => L + Math.log(f / f1) / Math.log(f2 / f1) * (W - L - R), py = v => Tp + (1 - (v - lo) / (hi - lo)) * (H - Tp - B); g.font = '10px sans-serif'; g.fillStyle = fg; g.strokeStyle = gr; g.lineWidth = 1;
    for (let v = lo; v <= hi; v += (hi - lo) > 40 ? 10 : 5) { g.beginPath(); g.moveTo(L, py(v)); g.lineTo(W - R, py(v)); g.stroke(); g.textAlign = 'right'; g.fillText(v, L - 4, py(v) + 3); }
    [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach(f => { if (f < f1 || f > f2) return; g.beginPath(); g.moveTo(px(f), Tp); g.lineTo(px(f), H - B); g.stroke(); g.textAlign = 'center'; g.fillText(f >= 1000 ? f / 1000 + 'k' : f, px(f), H - 6); });
    series.forEach(s => { g.beginPath(); g.strokeStyle = s.c; g.lineWidth = s.w || 1.5; g.setLineDash(s.dash ? [5, 4] : []); g.globalAlpha = s.a || 1; let st = false; TN.LOGF.forEach((f, i) => { if (f < f1 || f > f2 || !isFinite(s.y[i])) return; const x = px(f), y = Math.max(Tp, Math.min(H - B, py(s.y[i]))); if (!st) { g.moveTo(x, y); st = true; } else g.lineTo(x, y); }); g.stroke(); }); g.globalAlpha = 1; g.setLineDash([]);
    let lx = L + 6; g.textAlign = 'left'; series.filter(s => s.n).forEach(s => { g.fillStyle = s.c; g.fillRect(lx, Tp + 3, 12, 3); g.fillStyle = fg; g.fillText(s.n, lx + 16, Tp + 8); lx += 24 + g.measureText(s.n).width; });
  }
  const norm = (arr, ref) => { const i1 = TN.LOGF.findIndex(f => f >= (ref ? ref[0] : 200)), i2 = TN.LOGF.findIndex(f => f > (ref ? ref[1] : 4000)); let s = 0; for (let i = i1; i < i2; i++) s += arr[i]; return arr.map(v => v - s / (i2 - i1)); };
  const rtAvg = list => { const o = {}; TN.BANDS.forEach(f => { const v = list.map(m => m.rt && m.rt[f]).filter(x => x); o[f] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }); return o; };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  // Sub zu Tops: je Punkt mit beiden Messungen
  function subAlign(fx) {
    const res = []; T.pts.forEach(p => { const tp = latest(p.id, 'main', 'vor') || latest(p.id, 'all', 'vor'), sb = latest(p.id, 'sub', 'vor'); if (!tp || !sb || tp.sim !== sb.sim) return; const q = x => ({ m: x.m, p: x.p, t0: x.t0 }), r = TN.alignSub(q(tp), q(sb), fx); if (r) res.push(Object.assign(r, { pt: p })); });
    return res;
  }
  function fillAlign() {
    const res = []; const haas = +ac.tgt.haas || 0; T.pts.forEach(p => { const fl = latest(p.id, 'fill', 'vor'), mn = latest(p.id, 'main', 'vor'); if (!fl || !mn) return; res.push({ pt: p, delta: TN.alignFill({ t0: mn.t0 }, { t0: fl.t0 }).delta + haas, main: mn.t0, fill: fl.t0 }); });
    return res;
  }
  const xoDefault = () => { const s = active().find(q => roleOf(q) === 'sub'); return Math.round(s && (s.lp || (AC.byId(s.m) || {}).xo) || 100); };

  // ---------- Änderungsvorschläge ----------
  function proposals() {
    const out = [];
    ['all', 'main', 'fill', 'sub'].concat(ac.spk.filter(s => T.meas.some(m => m.src === s.id && m.kind === 'sweep')).map(s => s.id)).forEach(src => { const e = evalGroup(src, 'vor'); if (!e || !e.fit.bands.length || e.list.length < 1) return; const tg = eqTargets(src); if (!tg.length) return; out.push({ id: 'eq:' + src, kind: 'eq', src, title: 'EQ ' + srcName(src), detail: e.fit.bands.map(b => `${b.f} Hz ${b.g > 0 ? '+' : ''}${de(b.g)} dB Q ${de(b.q)}`).join(' · '), n: e.list.length, apply: () => tg.forEach(s => { s.eq = e.fit.bands.map(b => Object.assign({}, b)); }), warn: e.list.length < 3 ? 'Nur ' + e.list.length + ' Messort(e). Für den EQ mindestens 4 Orte messen.' : '' }); });
    const sa = subAlign(xoDefault()); if (sa.length) { const dl = sa.map(r => r.delay).sort((a, b) => a - b), md = dl[dl.length >> 1], pol = sa.filter(r => r.pol < 0).length > sa.length / 2 ? -1 : 1; const subs = active().filter(s => roleOf(s) === 'sub'), tops = active().filter(s => roleOf(s) !== 'sub');
      const flip = pol < 0, nd = Math.round(md * 20) / 20; out.push({ id: 'sub', kind: 'sub', title: 'Sub zu Top', detail: `Delay Sub ${nd >= 0 ? '+' : ''}${de(nd, 2)} ms${flip ? ', Polarität drehen' : ''} (Summe im Übergang ${de(avg(sa.map(r => r.before)))} → ${de(avg(sa.map(r => r.after)))} dB)`, n: sa.length, apply: () => { let lack = 0; subs.forEach(s => { const n = (s.d || 0) + nd; lack = Math.max(lack, -n); s.d = Math.max(0, +n.toFixed(2)); }); if (lack > 0) tops.forEach(s => { s.d = +((s.d || 0) + lack).toFixed(2); }); if (flip) subs.forEach(s => { s.pol = !s.pol; }); }, warn: sa.length < 2 ? 'Nur ein Messort mit Sub und Top.' : '' }); }
    const fa = fillAlign(); if (fa.length) { const dd = avg(fa.map(r => r.delta)), fills = active().filter(s => roleOf(s) === 'fill'); out.push({ id: 'fill', kind: 'fill', title: 'Fill-Delay', detail: `Delay ${dd >= 0 ? '+' : ''}${de(dd, 2)} ms (Fill kommt ${de(+ac.tgt.haas || 0, 0)} ms nach Main an)`, n: fa.length, apply: () => fills.forEach(s => { s.d = Math.max(0, +((s.d || 0) + dd).toFixed(2)); }) }); }
    const rts = rtAvg(sweeps(null, 'vor')), rt = avg([rts[500], rts[1000], rts[2000]].filter(x => x)); if (rt) out.push({ id: 'rt', kind: 'rt', title: 'Nachhallzeit Raum', detail: `Gemessen ${de(rt, 2)} s (Modell ${de(+ac.hall.rt, 2)} s, Halle ${({ free: 'frei', empty: 'leer', half: 'halb', full: 'voll' })[ac.hall.st] || ac.hall.st})`, n: sweeps(null, 'vor').length, apply: () => { ac.hall.rt = +rt.toFixed(2); }, warn: ac.hall.st !== 'empty' ? 'Nachhallzeit im Modell gilt für die leere Halle. Gemessen wurde im Zustand „' + ({ half: 'halb besetzt', full: 'voll besetzt', free: 'frei' }[ac.hall.st] || ac.hall.st) + '“, Wert wird trotzdem eingetragen.' : '' });
    const cal = bandCal(); if (cal) out.push({ id: 'cal', kind: 'cal', title: 'Pegelkorrektur Modell je Band', detail: Object.keys(cal.v).map(f => f + ' Hz ' + (cal.v[f] > 0 ? '+' : '') + de(cal.v[f])).join(' · '), n: cal.n, apply: () => { ac.cal = cal.v; } });
    return out;
  }
  // Abweichung Modell gegen Messung je Band (rosa Rauschen), Pegelniveau (Drive) herausgerechnet
  function bandCal() {
    const ms = T.meas.filter(m => m.kind === 'pink' && ptById(m.pt) && !m.sim === !T.sim), dev = {}; if (ms.length < 3) return null; const per = ms.map(m => { const p = pred(ptById(m.pt), m.src); if (!p) return null; const d = {}; AC.BANDS.forEach(f => { d[f] = m.lvl.band[f] - (ac.cal && ac.cal[f] ? ac.cal[f] : 0) - p.L[f]; }); const ref = avg([250, 500, 1000, 2000, 4000].map(f => d[f])); AC.BANDS.forEach(f => d[f] -= ref); return d; }).filter(Boolean); if (per.length < 3) return null;
    const v = {}; AC.BANDS.forEach(f => { v[f] = Math.round(Math.max(-6, Math.min(6, avg(per.map(d => d[f])))) * 2) / 2; }); return Object.values(v).every(x => !x) ? null : { v, n: per.length };
  }

  // ---------- Oberfläche ----------
  function renderTabs() { document.querySelectorAll('#tn-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === tab); b.onclick = () => { tab = b.dataset.t; T.tab = tab; renderTabs(); render(); save(); }; }); }
  function render() { const el = $('#tn-body'); ({ prep: rPrep, meas: rMeas, eval: rEval, apply: rApply })[tab](el); renderBtns(); }
  const srcOpts = sel => ['all', 'main', 'fill', 'sub'].filter(k => k === 'all' || active().some(s => roleOf(s) === k)).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${srcName(k)}</option>`).join('') + '<optgroup label="Einzeln">' + active().map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(spkName(s))}</option>`).join('') + '</optgroup>';
  function rPrep(el) {
    const roles = ['main', 'fill', 'sub'].map(k => active().filter(s => roleOf(s) === k).length ? `${active().filter(s => roleOf(s) === k).length}× ${srcName(k)}` : '').filter(Boolean).join(', ');
    el.innerHTML = `
    <div class="tn-card"><h3>Was die Software schon weiß</h3><p>${roles || 'Keine Lautsprecher'} · Halle ${({ free: 'Freifeld', empty: 'leer', half: 'halb besetzt', full: 'voll besetzt' })[ac.hall.st] || ac.hall.st}, Nachhall im Modell ${de(+ac.hall.rt, 1)} s · Verwendung ${USE[ac.tgt.use || 'mixed']} (Zielkurve passt sich an) · ${wallList().length} Wände, ${audZ().length} Publikumsflächen · Fill-Versatz ${de(+ac.tgt.haas || 0, 0)} ms.</p><p>Daraus entstehen die erwarteten Laufzeiten je Messpunkt, die Zielkurve, die Pegelprognose und die Grenzen für Korrekturen.</p></div>
    <div class="tn-card"><h3>Messkette</h3>
      <div class="tn-row"><label><input type="checkbox" id="tn-sim" ${T.sim ? 'checked' : ''}> Simulation (ohne Hardware, Werte aus dem Modell erzeugt)</label></div>
      <div class="tn-row"><label>Eingang <select id="tn-inp"><option value="">Standard</option></select></label><label>Ausgang <select id="tn-out"><option value="">Standard</option></select></label><button class="btn btn-secondary btn-sm" id="tn-dev" data-busy>Geräte suchen</button></div>
      <div class="tn-row"><label>Ausgangspegel <input type="range" id="tn-gain" min="-60" max="-6" step="1" value="${T.io.gain}"> <b id="tn-gv">${T.io.gain} dBFS</b></label></div>
      <p class="tn-note">Immer leise beginnen und erhöhen, bis der Rauschabstand über 30 dB liegt. Messmikrofon über Interface anschließen, Phantomspeisung nach Bedarf, Messpegel nicht übersteuern. Browser-Mikrofon nur über https oder localhost.${secure() ? '' : ' <b class="tn-warn">Hier nicht verfügbar (kein sicherer Kontext).</b>'}</p></div>
    <div class="tn-card"><h3>Mikrofon kalibrieren</h3><p>Kalibrator (94 dB, 1 kHz) aufs Mikrofon setzen, einschalten, starten. Ohne Kalibrierung sind Pegel nur relativ, Frequenzgang, Laufzeit und Nachhall bleiben davon unberührt.</p>
      <div class="tn-row"><button class="btn btn-secondary btn-sm" id="tn-cal" data-busy>Kalibrator messen (5 s)</button><span>Versatz: <b>${T.cal.spl == null ? 'nicht kalibriert' : de(T.cal.spl) + ' dB'}</b></span><label>manuell <input type="number" id="tn-calv" step="0.1" style="width:80px" value="${T.cal.spl == null ? '' : T.cal.spl}"></label></div></div>
    <div class="tn-card"><h3>Systemlatenz (optional)</h3><p>Für absolute Laufzeiten: Ausgang und Eingang direkt verbinden und messen. Ohne Wert zählen nur Laufzeitunterschiede zwischen Messungen, das reicht für Fill- und Sub-Abgleich.</p>
      <div class="tn-row"><button class="btn btn-secondary btn-sm" id="tn-lat" data-busy>Latenz messen</button><span>Aktuell: <b>${de(T.cal.lat, 2)} ms</b></span></div></div>
    <div class="tn-row"><div class="tn-meter"><i id="tn-lvl"></i></div><span class="tn-note" id="tn-stat"></span><button class="btn btn-ghost btn-sm" id="tn-stop">Stopp</button></div>`;
    $('#tn-sim').onchange = e => { T.sim = e.target.checked; save(); if (T.sim) showToast('Simulation: Werte kommen aus dem Modell, nicht von der Anlage', 'info'); render(); };
    $('#tn-gain').oninput = e => { T.io.gain = +e.target.value; $('#tn-gv').textContent = T.io.gain + ' dBFS'; save(); };
    $('#tn-inp').onchange = e => { T.io.inp = e.target.value; save(); }; $('#tn-out').onchange = e => { T.io.out = e.target.value; save(); };
    $('#tn-dev').onclick = devices; $('#tn-cal').onclick = doCalib; $('#tn-lat').onclick = doLatency; $('#tn-stop').onclick = () => { stopFlag = true; };
    $('#tn-calv').onchange = e => { T.cal.spl = e.target.value === '' ? null : +e.target.value; save(); render(); };
  }
  function rMeas(el) {
    const pt = ptById(T.sel), ms = T.meas.slice().sort((a, b) => b.at - a.at), p = pt && pred(pt, T.src || 'all');
    el.innerHTML = `
    <div class="tn-card"><h3>Messung</h3>
      <div class="tn-row"><label>Messpunkt <select id="tn-pt">${T.pts.map((q, i) => `<option value="${q.id}" ${q.id === T.sel ? 'selected' : ''}>${i + 1} ${esc(q.name)}</option>`).join('')}</select></label><label>Quelle <select id="tn-src">${srcOpts(T.src || 'all')}</select></label><label>Zustand <select id="tn-st"><option value="vor" ${T.st !== 'nach' ? 'selected' : ''}>Vor Korrektur</option><option value="nach" ${T.st === 'nach' ? 'selected' : ''}>Nach Korrektur</option></select></label></div>
      <p class="tn-note">${p ? `Erwartung aus dem Modell: Abstand ${de(p.dist)} m, erste Ankunft ${de(p.arr)} ms, Direkt zu Hall ${p.dr > 40 ? '–' : de(p.dr) + ' dB'}.` : 'Messpunkt und Quelle wählen.'} Nur die gewählte Quelle darf spielen, alle anderen am Pult stummschalten.</p>
      <div class="tn-row"><button class="btn btn-primary btn-sm" id="tn-sw" data-busy ${pt ? '' : 'disabled'}>Sweep messen (≈ 9 s)</button><button class="btn btn-secondary btn-sm" id="tn-pk" data-busy ${pt ? '' : 'disabled'}>Pegel mit rosa Rauschen (10 s)</button><button class="btn btn-ghost btn-sm" id="tn-stop">Stopp</button></div>
      <div class="tn-row"><div class="tn-meter"><i id="tn-lvl"></i></div><span class="tn-note" id="tn-stat"></span></div></div>
    ${last && last.kind === 'sweep' && ptById(last.pt) ? lastCard(last) : ''}
    <div class="tn-card"><h3>Alle Messungen (${ms.length})</h3>${ms.length ? `<table class="tn-tab"><tr><th>Zeit</th><th>Punkt</th><th>Quelle</th><th>Art</th><th class="r">Laufzeit</th><th class="r">Δ Modell</th><th class="r">SNR</th><th></th></tr>${ms.map(m => { const q = ptById(m.pt), pr = q && pred(q, m.src), dl = m.kind === 'sweep' && pr ? m.t0 - pr.arr : null; return `<tr><td>${new Date(m.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</td><td>${q ? T.pts.indexOf(q) + 1 : '?'}</td><td>${esc(srcName(m.src))}</td><td>${m.kind === 'sweep' ? 'Sweep' : 'Pegel'} ${m.st === 'nach' ? '(nach)' : ''}${m.sim ? ' <i>Sim.</i>' : ''}</td><td class="r">${m.kind === 'sweep' ? de(m.t0, 2) + ' ms' : de(m.lvl.a) + ' dB(A)'}</td><td class="r ${dl == null ? '' : Math.abs(dl) < 1 ? 'tn-ok' : Math.abs(dl) < 3 ? 'tn-warn' : 'tn-bad'}">${dl == null ? '' : (dl > 0 ? '+' : '') + de(dl, 1) + ' ms'}</td><td class="r ${m.snr < 25 ? 'tn-warn' : ''}">${m.snr != null ? m.snr + ' dB' : ''}${m.clip ? ' <b class="tn-bad">übersteuert</b>' : ''}</td><td><button class="btn btn-ghost btn-sm" data-d="${m.id}">✕</button></td></tr>`; }).join('')}</table>` : '<p class="tn-note">Noch keine Messung.</p>'}</div>`;
    $('#tn-pt').onchange = e => { T.sel = e.target.value; save(); drawMap(); render(); }; $('#tn-src').onchange = e => { T.src = e.target.value; save(); render(); }; $('#tn-st').onchange = e => { T.st = e.target.value; save(); };
    $('#tn-sw').onclick = doSweep; $('#tn-pk').onclick = doPink; $('#tn-stop').onclick = () => { stopFlag = true; };
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { T.meas = T.meas.filter(m => m.id !== b.dataset.d); if (last && last.id === b.dataset.d) last = null; save(); drawMap(); render(); });
    const cv = $('#tn-cv1'); if (cv) drawChart(cv, [{ y: smooth(last.m, 2), c: '#30b0c7', n: 'Messung (geglättet)', w: 2 }]);
  }
  function lastCard(m) { const rt = m.rt && (m.rt[1000] || m.rt[500]), sti = m.sti; return `<div class="tn-card"><h3>Letzte Messung</h3><div class="tn-kpi"><div><b>${de(m.t0, 2)} ms</b>Laufzeit</div><div><b>${m.snr} dB</b>Rauschabstand</div><div><b>${rt ? de(rt, 2) + ' s' : '–'}</b>Nachhall 1 kHz</div><div><b>${m.c50 && m.c50[1000] != null ? de(m.c50[1000]) + ' dB' : '–'}</b>C50 (1 kHz)</div><div><b>${sti != null ? de(sti, 2) : '–'}</b>STI ${sti != null ? '(' + TN.stiText(sti) + ')' : ''}</div></div><canvas class="tn-cv" id="tn-cv1"></canvas><p class="tn-note">STI aus der Impulsantwort ohne Störpegel gerechnet (Näherung nach IEC 60268-16), keine Prüfung nach Norm.</p></div>`; }

  function rEval(el) {
    const srcs = [...new Set(T.meas.filter(m => m.kind === 'sweep').map(m => m.src))]; if (!srcs.length) { el.innerHTML = '<div class="tn-card"><p>Noch keine Sweep-Messung. Im Schritt 2 an mehreren Punkten messen.</p></div>'; return; }
    if (!srcs.includes(T.src)) T.src = srcs[0]; const st = T.evSt || 'vor', e = evalGroup(T.src, st), xo = +T.xo || xoDefault();
    el.innerHTML = `<div class="tn-card"><div class="tn-row"><label>Quelle <select id="tn-es">${srcs.map(s => `<option value="${s}" ${s === T.src ? 'selected' : ''}>${esc(srcName(s))}</option>`).join('')}</select></label><label>Zustand <select id="tn-ev"><option value="vor" ${st === 'vor' ? 'selected' : ''}>Vor Korrektur</option><option value="nach" ${st === 'nach' ? 'selected' : ''}>Nach Korrektur</option><option value="alle" ${st === 'alle' ? 'selected' : ''}>Alle</option></select></label></div></div>
    ${e ? `<div class="tn-card"><h3>Frequenzgang ${esc(srcName(T.src))} (${e.list.length} Messorte)</h3><canvas class="tn-cv" id="tn-cv2"></canvas><p class="tn-note">Grau: einzelne Orte, Türkis: räumlicher Mittelwert, Orange gestrichelt: Zielkurve (${USE[ac.tgt.use || 'mixed']}), Grün: Mittelwert mit EQ-Vorschlag. Stellen mit großer Streuung zwischen den Orten (über 4,5 dB) werden nicht entzerrt, weil sie vom Ort abhängen und kein Anlagenfehler sind.</p>
      <table class="tn-tab"><tr><th>EQ-Band</th><th class="r">Frequenz</th><th class="r">Gain</th><th class="r">Q</th></tr>${e.fit.bands.map((b, i) => `<tr><td>${i + 1}</td><td class="r">${b.f} Hz</td><td class="r">${b.g > 0 ? '+' : ''}${de(b.g)} dB</td><td class="r">${de(b.q)}</td></tr>`).join('') || '<tr><td colspan="4">Kein Eingriff nötig (Abweichung unter 1,2 dB).</td></tr>'}</table>
      <div class="tn-row"><label>Max. Anhebung <input type="number" id="tn-mb" min="0" max="6" step="0.5" style="width:70px" value="${(T.eqOpt && T.eqOpt.maxBoost) != null ? T.eqOpt.maxBoost : 3}"> dB</label><label>Bänder <input type="number" id="tn-nb" min="1" max="12" style="width:60px" value="${(T.eqOpt && T.eqOpt.maxBands) || 8}"></label></div></div>` : ''}
    ${arrivalCard()}${subCard(xo)}${fillCard()}${roomCard()}${levelCard()}`;
    $('#tn-es').onchange = ev => { T.src = ev.target.value; save(); render(); }; $('#tn-ev').onchange = ev => { T.evSt = ev.target.value; save(); render(); };
    if (e) { const sh = e.shift; drawChart($('#tn-cv2'), [].concat(e.nm.map(m => ({ y: smooth(m, 3).map(v => v + sh), c: '#8e8e93', w: 1, a: .5 })), [{ y: smooth(e.avg, 2).map(v => v + sh), c: '#30b0c7', w: 2.5, n: 'Mittelwert' }, { y: e.t, c: '#ff9f0a', w: 1.5, dash: 1, n: 'Ziel' }, { y: smooth(e.after, 2), c: '#34c759', w: 2, n: 'mit EQ' }]), { f1: e.sub ? 20 : 20, f2: e.sub ? 400 : 20000, lo: -25, hi: 15 });
      $('#tn-mb').onchange = ev => { T.eqOpt = Object.assign(T.eqOpt || {}, { maxBoost: +ev.target.value }); save(); render(); }; $('#tn-nb').onchange = ev => { T.eqOpt = Object.assign(T.eqOpt || {}, { maxBands: +ev.target.value }); save(); render(); }; }
    const xi = $('#tn-xo'); if (xi) xi.onchange = ev => { T.xo = +ev.target.value; save(); render(); };
    const cv3 = $('#tn-cv3'); if (cv3) { const r = subAlign(xo)[0]; if (r) { const t = latest(r.pt.id, 'main', 'vor') || latest(r.pt.id, 'all', 'vor'), sb = latest(r.pt.id, 'sub', 'vor'), z = TN.alignSub({ m: t.m, p: t.p, t0: t.t0 }, { m: sb.m, p: sb.p, t0: sb.t0 }, xo); const before = TN.LOGF.map((f, i) => { const a = Math.pow(10, t.m[i] / 20), th = t.p[i] - 2 * Math.PI * f * t.t0 / 1000, a2 = Math.pow(10, sb.m[i] / 20), th2 = sb.p[i] - 2 * Math.PI * f * sb.t0 / 1000, re = a * Math.cos(th) + a2 * Math.cos(th2), im = a * Math.sin(th) + a2 * Math.sin(th2); return 10 * Math.log10(re * re + im * im + 1e-30); }); drawChart(cv3, [{ y: before, c: '#ff453a', n: 'Summe jetzt', w: 2 }, { y: z.curve, c: '#34c759', n: 'Summe mit Vorschlag', w: 2 }, { y: t.m, c: '#8e8e93', n: 'Top', w: 1 }, { y: sb.m, c: '#af52de', n: 'Sub', w: 1 }], { f1: 25, f2: 500 }); } }
  }
  function arrivalCard() {
    const ms = sweeps(T.src, T.evSt || 'vor'); if (!ms.length) return '';
    return `<div class="tn-card"><h3>Laufzeiten: Messung gegen Modell</h3><table class="tn-tab"><tr><th>Punkt</th><th class="r">Abstand</th><th class="r">Erwartet</th><th class="r">Gemessen</th><th class="r">Differenz</th></tr>${T.pts.map((p, i) => { const m = latest(p.id, T.src, T.evSt || 'vor'); if (!m) return ''; const pr = pred(p, T.src), d = pr ? m.t0 - pr.arr : null; return `<tr><td>${i + 1}</td><td class="r">${pr ? de(pr.dist) + ' m' : '–'}</td><td class="r">${pr ? de(pr.arr) + ' ms' : '–'}</td><td class="r">${de(m.t0, 2)} ms</td><td class="r ${d == null ? '' : Math.abs(d) < 1 ? 'tn-ok' : Math.abs(d) < 3 ? 'tn-warn' : 'tn-bad'}">${d == null ? '–' : (d > .05 ? '+' : '') + de(d, 1) + ' ms'}</td></tr>`; }).join('')}</table><p class="tn-note">Ohne Latenzmessung kommt die Systemlatenz der Soundkarte hinzu, dann ist die Differenz bei allen Punkten ähnlich. Große Unterschiede zwischen Punkten deuten auf falschen Abstand im Plan, falsche Delay-Einstellung oder Reflexion hin.</p></div>`;
  }
  function subCard(xo) {
    const r = subAlign(xo); if (!r.length) return `<div class="tn-card"><h3>Sub zu Top</h3><p class="tn-note">Für den Abgleich an einem Punkt erst die Tops (Quelle Main oder Alle), dann nur die Subs messen.</p></div>`;
    return `<div class="tn-card"><h3>Sub zu Top</h3><div class="tn-row"><label>Trennfrequenz <input type="number" id="tn-xo" style="width:70px" value="${xo}"> Hz</label></div><canvas class="tn-cv" id="tn-cv3"></canvas><table class="tn-tab"><tr><th>Punkt</th><th class="r">Delay Sub</th><th class="r">Polarität</th><th class="r">Summe jetzt</th><th class="r">Summe danach</th></tr>${r.map(x => `<tr><td>${T.pts.indexOf(x.pt) + 1}</td><td class="r">${x.delay >= 0 ? '+' : ''}${de(x.delay, 2)} ms</td><td class="r">${x.pol < 0 ? 'drehen' : 'bleibt'}</td><td class="r">${de(x.before)} dB</td><td class="r">${de(x.after)} dB</td></tr>`).join('')}</table><p class="tn-note">Verglichen werden Betrag und Phase um die Trennfrequenz. Gesucht wird die Einstellung mit dem höchsten Pegel in der Summe. Bei mehreren Punkten gilt der mittlere Wert.</p></div>`;
  }
  function fillCard() {
    const r = fillAlign(); if (!r.length) return ''; return `<div class="tn-card"><h3>Fill-Delay</h3><table class="tn-tab"><tr><th>Punkt</th><th class="r">Main</th><th class="r">Fill</th><th class="r">Zusatz-Delay Fill</th></tr>${r.map(x => `<tr><td>${T.pts.indexOf(x.pt) + 1}</td><td class="r">${de(x.main, 2)} ms</td><td class="r">${de(x.fill, 2)} ms</td><td class="r">${x.delta >= 0 ? '+' : ''}${de(x.delta, 2)} ms</td></tr>`).join('')}</table><p class="tn-note">Die Fill soll ${de(+ac.tgt.haas || 0, 0)} ms nach dem Main ankommen, damit die Ortung auf der Bühne bleibt (Haas-Effekt).</p></div>`;
  }
  // Prognose mit Publikum: gemessener Nachhall (Zustand der Halle bei der Messung) -> halb/voll besetzt, nach Sabine mit der Absorption der Publikumsfläche aus dem Modell
  function audPred(rt) {
    const hc = hallCfg(), V = Math.max(50, (hc.area || 400) * (hc.h || 8)), aud = hc.aud || 0, Fm = AC.FILL[hc.st] || 0; if (!aud) return null;
    const row = st => TN.BANDS.map(f => { if (!rt[f]) return null; const Am = .161 * V / rt[f], Ae = Am - Fm * aud * AC.AUDA[f], As = Ae + (AC.FILL[st]) * aud * AC.AUDA[f]; return { rt: .161 * V / As, dl: 10 * Math.log10(Am / As) }; });
    return { half: row('half'), full: row('full'), meas: hc.st === 'free' ? 'leer' : ({ empty: 'leer', half: 'halb besetzt', full: 'voll besetzt' })[hc.st] };
  }
  function roomCard() {
    const ms = sweeps(null, 'vor'); if (!ms.length) return ''; const rt = rtAvg(ms), sti = avg(ms.map(m => m.sti).filter(x => x != null)), hc = hallCfg();
    return `<div class="tn-card"><h3>Raum</h3><table class="tn-tab"><tr><th></th>${TN.BANDS.map(f => `<th class="r">${f}</th>`).join('')}</tr><tr><td>Nachhall gemessen (s)</td>${TN.BANDS.map(f => `<td class="r">${rt[f] ? de(rt[f], 2) : '–'}</td>`).join('')}</tr><tr><td>Nachhall Modell (s)</td>${TN.BANDS.map(f => `<td class="r">${de(AC.hallRT(hc, f), 2)}</td>`).join('')}</tr><tr><td>C50 (dB)</td>${TN.BANDS.map(f => `<td class="r">${avg(ms.map(m => m.c50 && m.c50[f]).filter(x => x != null)) == null ? '–' : de(avg(ms.map(m => m.c50 && m.c50[f]).filter(x => x != null)))}</td>`).join('')}</tr>${(() => { const q = audPred(rt); if (!q) return ''; const c = (k, w) => TN.BANDS.map((f, i) => `<td class="r">${q[k][i] ? de(q[k][i][w], w === 'rt' ? 2 : 1) : '–'}</td>`).join(''); return `<tr><td>Prognose halb besetzt (s)</td>${c('half', 'rt')}</tr><tr><td>Prognose voll besetzt (s)</td>${c('full', 'rt')}</tr><tr><td>Hallfeld voll besetzt (dB)</td>${c('full', 'dl')}</tr>`; })()}</table>${audPred(rt) ? `<p class="tn-note">Prognose mit Publikum aus der gemessenen Halle (${audPred(rt).meas}) und der Publikumsfläche im Plan. Das Hallfeld sinkt vor allem in den Höhen, der Direktschall bleibt gleich. Den EQ deshalb nicht auf das Publikum nachregeln, sondern im leeren Raum einmessen und bei Sprache im Zweifel die Höhen um 1 bis 2 dB anheben.</p>` : ''}<p class="tn-note">Mittel aus ${ms.length} Messungen. STI im Mittel: <b>${sti != null ? de(sti, 2) + ' (' + TN.stiText(sti) + ')' : '–'}</b>${(ac.tgt.use === 'speech' && sti != null && sti < .5) ? ' <b class="tn-warn">Für Sprache zu niedrig. Mehr Direktschall (Ausrichtung, Fill) und weniger Pegel auf Wänden.</b>' : ''}</p></div>`;
  }
  function levelCard() {
    const ms = T.meas.filter(m => m.kind === 'pink' && ptById(m.pt)); if (!ms.length) return '';
    return `<div class="tn-card"><h3>Pegel: Messung gegen Modell</h3><table class="tn-tab"><tr><th>Punkt</th><th>Quelle</th><th class="r">dB(A)</th>${AC.BANDS.map(f => `<th class="r">${f}</th>`).join('')}</tr>${ms.slice(-8).map(m => { const p = ptById(m.pt), pr = pred(p, m.src); const ref = pr ? avg([250, 500, 1000, 2000, 4000].map(f => m.lvl.band[f] - pr.L[f])) : 0; return `<tr><td>${T.pts.indexOf(p) + 1}</td><td>${esc(srcName(m.src))}</td><td class="r">${de(m.lvl.a)}</td>${AC.BANDS.map(f => { const d = pr ? m.lvl.band[f] - pr.L[f] - ref : null; return `<td class="r ${d == null ? '' : Math.abs(d) < 3 ? '' : 'tn-warn'}">${d == null ? '–' : (d > 0 ? '+' : '') + de(d)}</td>`; }).join('')}</tr>`; }).join('')}</table><p class="tn-note">Abweichung vom Modell je Oktavband in dB, das Gesamtniveau (hängt vom Pult ab) ist herausgerechnet. Systematische Abweichungen erscheinen im Schritt 4 als Pegelkorrektur für das Modell.${T.cal.spl == null ? ' Mikrofon nicht kalibriert: absolute Pegel stimmen nicht.' : ''}</p></div>`;
  }
  function rApply(el) {
    const pr = proposals(); const ap = T.applied || [];
    el.innerHTML = `<div class="tn-card"><h3>Vorschläge für die Beschallung</h3>${pr.length ? pr.map(p => `<label class="tn-row" style="align-items:flex-start"><input type="checkbox" data-ap="${p.id}" checked> <span><b>${esc(p.title)}</b> <span class="tn-note">(${p.n} Messungen)</span><br><span class="tn-note">${esc(p.detail)}</span>${p.warn ? `<br><span class="tn-warn" style="font-size:12px">${esc(p.warn)}</span>` : ''}</span></label>`).join('') : '<p class="tn-note">Noch keine Vorschläge. Messungen im Schritt 2 anlegen (Sweep, bei Bedarf auch Pegel mit rosa Rauschen).</p>'}
      ${pr.length ? '<div class="tn-row"><button class="btn btn-primary btn-sm" id="tn-go">In Beschallung übernehmen</button></div><p class="tn-note">Die Werte landen in den Lautsprechern des Plans (EQ, Delay, Polarität) und in der Raumannahme. Anschließend neu messen (Zustand „Nach Korrektur“) und prüfen. Die Einstellungen am Pult oder Controller müssen von Hand nachgezogen werden.</p>' : ''}</div>
    ${ap.length ? `<div class="tn-card"><h3>Bisher übernommen</h3>${ap.slice().reverse().map(a => `<p class="tn-note">${new Date(a.at).toLocaleString('de-DE')}: ${esc(a.items.join(', '))}</p>`).join('')}</div>` : ''}
    <div class="tn-row"><a class="btn btn-secondary btn-sm" data-go href="/acoustics.html?id=${encodeURIComponent(PID)}">Beschallung öffnen und neu optimieren</a></div>`;
    const go = $('#tn-go'); if (go) go.onclick = async () => {
      const sel = pr.filter(p => el.querySelector(`[data-ap="${p.id}"]`).checked); if (!sel.length) return; go.disabled = true;
      try { const fresh = (await api.get('/api/plans/' + PID + '/acoustics')).data || {}; if (JSON.stringify(fresh.spk || []).length !== JSON.stringify(ac.spk || []).length && !await askConfirm('Die Beschallung wurde seit dem Laden geändert.\n\nMit den aktuellen Lautsprechern fortfahren?', { label: 'Fortfahren' })) { go.disabled = false; return; }
        ac.spk = fresh.spk || ac.spk; ac.hall = Object.assign({}, fresh.hall || ac.hall); ac.cal = fresh.cal; const prs = proposals().filter(p => sel.some(q => q.id === p.id)); prs.forEach(p => p.apply()); const out = Object.assign({}, fresh, { spk: ac.spk, hall: ac.hall, cal: ac.cal }); await api.put('/api/plans/' + PID + '/acoustics', { data: out });
        T.applied = (T.applied || []).concat([{ at: Date.now(), items: prs.map(p => p.title) }]); T.st = 'nach'; save(); showToast('Übernommen. Jetzt „Nach Korrektur“ messen.', 'success'); render(); } catch (e) { showToast(e.message || 'Fehler', 'error'); go.disabled = false; } };
  }

  // ---------- Protokoll ----------
  async function report() {
    const btn = $('#tn-rep'), old = btn.textContent; btn.disabled = true; btn.textContent = 'Erzeuge PDF …';
    try {
      const ms = sweeps(null, 'alle'); if (!ms.length && !T.meas.length) throw new Error('Noch keine Messung vorhanden');
      const sections = [], sw = T.meas.filter(m => m.kind === 'sweep'), rt = rtAvg(sw), sti = avg(sw.map(m => m.sti).filter(x => x != null)), srcs = [...new Set(sw.map(m => m.src))];
      const ser = (arr, c, n, w, dash) => ({ name: n, color: c, w, dash, pts: TN.LOGF.map((f, i) => [f, arr[i]]) });
      srcs.forEach(src => { const sts = ['vor', 'nach'].filter(s => sweeps(src, s).length); const series = [], tab = []; sts.forEach(s => { const e = evalGroup(src, s); if (!e) return; const sh = e.shift; series.push(ser(smooth(e.avg, 2).map(v => v + sh), s === 'vor' ? '#30b0c7' : '#34c759', (s === 'vor' ? 'Mittelwert vor Korrektur' : 'Mittelwert nach Korrektur') + ' (' + e.list.length + ' Orte)', 1.8)); if (s === sts[0]) { series.push(ser(e.t, '#ff9f0a', 'Zielkurve ' + USE[ac.tgt.use || 'mixed'], 1.2, true)); if (e.fit.bands.length) series.push(ser(smooth(e.after, 2), '#1c8c3c', 'Vorschlag mit EQ', 1.2, true)); e.fit.bands.forEach((b, i) => tab.push([String(i + 1), b.f + ' Hz', (b.g > 0 ? '+' : '') + de(b.g) + ' dB', de(b.q)])); } });
        const sub = src === 'sub'; if (series.length) sections.push({ title: 'Frequenzgang ' + srcName(src), lines: ['Räumlich gemittelt über ' + sweeps(src, 'alle').map(m => m.pt).filter((v, i, a) => a.indexOf(v) === i).length + ' Messorte, Pegel auf den Bereich 200 Hz bis 4 kHz normiert.'], charts: [{ series, lo: -25, hi: 15 }], table: tab.length ? { cols: [{ t: 'EQ-Band', w: 1 }, { t: 'Frequenz', w: 2, a: 'right' }, { t: 'Gain', w: 2, a: 'right' }, { t: 'Q', w: 1, a: 'right' }], rows: tab } : null, notes: sub ? [] : ['Stellen mit über 4,5 dB Streuung zwischen den Orten wurden nicht entzerrt.'] }); });
      const rows = T.pts.map((p, i) => { const m = latest(p.id, 'all') || sweeps(null, 'alle').filter(x => x.pt === p.id).sort((a, b) => b.at - a.at)[0]; if (!m) return null; const pr = pred(p, m.src); return [String(i + 1), srcName(m.src), pr ? de(pr.arr) + ' ms' : '–', de(m.t0, 2) + ' ms', pr ? ((m.t0 - pr.arr) > 0 ? '+' : '') + de(m.t0 - pr.arr, 1) + ' ms' : '–', m.snr + ' dB', m.sti != null ? de(m.sti, 2) : '–']; }).filter(Boolean);
      sections.push({ title: 'Laufzeiten und Raum', table: { cols: [{ t: 'Punkt', w: 1 }, { t: 'Quelle', w: 3 }, { t: 'Erwartet', w: 2, a: 'right' }, { t: 'Gemessen', w: 2, a: 'right' }, { t: 'Differenz', w: 2, a: 'right' }, { t: 'SNR', w: 1, a: 'right' }, { t: 'STI', w: 1, a: 'right' }], rows }, notes: ['Nachhall gemessen (s): ' + TN.BANDS.map(f => f + ' Hz ' + (rt[f] ? de(rt[f], 2) : '–')).join(' · '), 'STI aus der Impulsantwort (Näherung nach IEC 60268-16, ohne Störpegel), kein Normnachweis.'].concat((() => { const q = audPred(rt); return q ? ['Prognose Nachhall mit Publikum (s), halb besetzt: ' + TN.BANDS.map((f, i) => f + ' Hz ' + (q.half[i] ? de(q.half[i].rt, 2) : '–')).join(' · '), 'voll besetzt: ' + TN.BANDS.map((f, i) => f + ' Hz ' + (q.full[i] ? de(q.full[i].rt, 2) : '–')).join(' · '), 'Hallfeld voll besetzt gegenüber der Messung (' + q.meas + ') in dB: ' + TN.BANDS.map((f, i) => f + ' Hz ' + (q.full[i] ? de(q.full[i].dl, 1) : '–')).join(' · ') + '. Der Direktschall bleibt gleich, deshalb wird der EQ nicht auf das Publikum nachgeregelt.'] : []; })()) });
      const pr = proposals(); const sa = subAlign(xoDefault()), fa = fillAlign(); const rows2 = pr.map(p => [p.title, p.detail, String(p.n)]);
      if (rows2.length || (T.applied || []).length) sections.push({ title: 'Korrekturen', table: rows2.length ? { cols: [{ t: 'Maßnahme', w: 3 }, { t: 'Wert', w: 8 }, { t: 'Messungen', w: 1.5, a: 'right' }], rows: rows2 } : null, notes: (T.applied || []).map(a => 'Übernommen ' + new Date(a.at).toLocaleString('de-DE') + ': ' + a.items.join(', ')) });
      void sa; void fa;
      const log = T.meas.slice().sort((a, b) => a.at - b.at).map(m => [new Date(m.at).toLocaleString('de-DE'), String(T.pts.indexOf(ptById(m.pt)) + 1), srcName(m.src), (m.kind === 'sweep' ? 'Sweep' : 'Pegel') + (m.st === 'nach' ? ' nach' : ' vor') + (m.sim ? ' (Simulation)' : ''), m.kind === 'sweep' ? de(m.t0, 2) + ' ms' : de(m.lvl.a) + ' dB(A)', m.snr != null ? m.snr + ' dB' : '–']);
      sections.push({ title: 'Messprotokoll', table: { cols: [{ t: 'Zeit', w: 3 }, { t: 'Punkt', w: 1 }, { t: 'Quelle', w: 3 }, { t: 'Art', w: 3 }, { t: 'Wert', w: 2, a: 'right' }, { t: 'SNR', w: 1, a: 'right' }], rows: log }, notes: ['Mikrofonkalibrierung: ' + (T.cal.spl == null ? 'keine (Pegel relativ)' : 'Versatz ' + de(T.cal.spl) + ' dB (Kalibrator 94 dB)'), 'Systemlatenz: ' + de(T.cal.lat, 2) + ' ms', 'Messung: exponentieller Sinus-Sweep 20 Hz bis 20 kHz, Entfaltung mit Inversfilter (Farina).'] });
      const body = { project: plan.project_name, plan: plan.name, date: new Date().toLocaleDateString('de-DE'), kpi: [{ v: String(T.pts.length), l: 'Messpunkte' }, { v: String(T.meas.length), l: 'Messungen' }, { v: sti != null ? de(sti, 2) : '–', l: 'STI im Mittel' }, { v: avg([rt[500], rt[1000], rt[2000]].filter(x => x)) ? de(avg([rt[500], rt[1000], rt[2000]].filter(x => x)), 2) + ' s' : '–', l: 'Nachhall 0,5–2 kHz' }], intro: ['Verwendung: ' + USE[ac.tgt.use || 'mixed'] + '. Zielkurve und Gewichtung stammen aus dem Beschallungsplan.'].concat(T.meas.some(m => m.sim) ? ['Enthält simulierte Messungen (aus dem Modell erzeugt, nicht gemessen).'] : []), sections };
      const res = await fetch('/api/plans/' + encodeURIComponent(PID) + '/tuning/report', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('wawi_token') }, body: JSON.stringify(body) });
      if (!res.ok) { let msg = 'PDF fehlgeschlagen'; try { msg = (await res.json()).error || msg; } catch (e) {} throw new Error(msg); }
      const sv = res.headers.get('X-Saved-As'), blob = await res.blob(), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = decodeURIComponent(res.headers.get('X-File-Name') || '') || ((plan.name || 'Plan') + ' Messprotokoll.pdf'); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); if (sv) showToast('Im Projekt gespeichert: ' + decodeURIComponent(sv), 'success', 4000);
    } catch (e) { showToast(e.message || 'PDF fehlgeschlagen', 'error'); } finally { btn.disabled = false; btn.textContent = old; }
  }
  $('#tn-rep').onclick = report;
  window.__tn = { T: () => T, ac: () => ac, pred, proposals, evalGroup, subAlign, fillAlign, setTab: t => { tab = t; renderTabs(); render(); }, doSweep, doPink, set: (k, v) => { T[k] = v; }, report };
  load().then(() => { if (/[?&]export=1/.test(location.search)) setTimeout(() => $('#tn-rep') && $('#tn-rep').click(), 400); }).catch(e => { const b = $('#tn-banner'); b.hidden = false; b.textContent = 'Plan konnte nicht geladen werden: ' + (e.message || e); });
})();
