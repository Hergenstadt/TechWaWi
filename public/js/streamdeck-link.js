// Verbindung zum TechWaWi-Plugin für das Elgato Stream Deck. Seite und Plugin verbinden sich beide mit dem WaWi-Server (wss://<wawi>/sd-relay), der die Nachrichten weiterreicht.
// Die Seite meldet sich dort an, nimmt Befehle entgegen (Tasten auf dem Stream Deck) und schickt ihren Zustand zurück (Tasten zeigen an/aus).
// Einschalten pro Gerät über Planer → Ansicht → „Stream Deck verbinden“. Ohne Plugin passiert nichts (leise Wiederholversuche).
(function () {
  const KEY = 'wawi_sd';
  let ws = null, timer = null, retry = 1000, last = '', stateT = null;
  const on = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const S3 = () => (window.PL3D && PL3D.S && PL3D.S()) || null;
  const send = m => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); } catch (e) { /* egal */ } };
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t || 'info'); };

  // Tastendruck wie von der Tastatur (die 2D- und 3D-Tastenkürzel greifen dann ganz normal)
  function key(k, o) { o = o || {}; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ctrlKey: !!o.ctrl, metaKey: false, shiftKey: !!o.shift, altKey: false })); document.body.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); }
  // Befehle, die nur in 3D gehen: 3D öffnen und warten, bis die Ansicht steht
  function need3D() {
    return new Promise((res, rej) => {
      if (!window.PLAPI) return rej(new Error('Kein Plan geöffnet')); if (S3()) return res(S3());
      PLAPI.set3D(true); let n = 0; const t = setInterval(() => { const s = S3(); if (s && s.bar) { clearInterval(t); setTimeout(() => res(s), 250); } else if (++n > 60) { clearInterval(t); rej(new Error('3D-Ansicht startet nicht')); } }, 100);
    });
  }
  // Zoom per Taste: 2D wie die Zoomtasten des Planers, 3D näher an das Ziel bzw. weiter weg (f < 1 = näher)
  function zoom(f) {
    const S = S3(); if (!S || !PLAPI.is3D()) return PLAPI.zoom2D(1 / f);
    const c = S.camera, t = S.controls.target; if (c.isOrthographicCamera) c.zoom = Math.max(.05, Math.min(40, c.zoom / f)); else c.position.sub(t).multiplyScalar(f).add(t);
    S.fly = null; S.controls.update(); S.need = 2; if (c.isOrthographicCamera && PL3D.nav && PL3D.nav.syncOrtho) PL3D.nav.syncOrtho(S);
  }
  const preset = i => need3D().then(S => PL3D.nav.PRESETS[i][3](S));
  const CMD = {
    toggle3d: () => PLAPI.set3D(!PLAPI.is3D()),
    fit: () => PLAPI.fit(),
    top: () => (PLAPI.is3D() ? need3D().then(S => PL3D.nav.viewDir(S, [0, 1, 0])) : PLAPI.fit()),
    iso: () => preset(5), audience: () => preset(6), stage: () => preset(7),
    home: () => need3D().then(S => PL3D.nav.viewDir(S, [1, .9, 1])),
    ortho: () => need3D().then(() => key('p')),
    focus: () => (S3() ? key('h') : PLAPI.panels()),
    walls: () => need3D().then(() => key('u')),
    beams: () => need3D().then(S => PL3D.setOpt('beams', !S.opt.beams)),
    show: () => need3D().then(S => { if (!S.opt.show) S.opt.beams = true; PL3D.setOpt('show', !S.opt.show); }),
    labels: () => need3D().then(S => PL3D.setOpt('labels', !S.opt.labels)),
    doors: () => need3D().then(S => PL3D.setOpt('doors', !S.opt.doors)),
    walk: () => need3D().then(S => (S.walk ? PL3D.nav.stopWalk(S) : PL3D.nav.startWalk(S))),
    vr: () => need3D().then(S => { const b = S.bar && S.bar.querySelector('[data-b="vr"]'); if (b) b.click(); }),
    measure: () => need3D().then(S => PL3D.nav.setTool(S, S.tool === 'measure' ? 'select' : 'measure')),
    rotl: () => PLAPI.rotate(-15), rotr: () => PLAPI.rotate(15), rot90: () => PLAPI.rotate(90),
    up: () => (S3() ? key('PageUp') : PLAPI.lift(.1)), down: () => (S3() ? key('PageDown') : PLAPI.lift(-.1)),
    flip: () => PLAPI.flip('fx'), dup: () => PLAPI.dup(), del: () => PLAPI.del(), undo: () => PLAPI.undo(), redo: () => PLAPI.redo(),
    deselect: () => PLAPI.deselect(),
    tsel: () => PLAPI.tool('select'), thand: () => PLAPI.tool('hand'), twall: () => PLAPI.tool('wall'), tcable: () => PLAPI.tool('cable'), tdim: () => PLAPI.tool('dim'), ttext: () => PLAPI.tool('text'),
    grid: () => PLAPI.act('gridtog'), snap: () => PLAPI.act('snaptog'),
    zin: () => zoom(0.8), zout: () => zoom(1.25),
    copy: () => PLAPI.act('copy'), paste: () => PLAPI.act('paste'), group: () => PLAPI.act('group'), ungroup: () => PLAPI.act('ungroup'), selall: () => PLAPI.act('selall'), front: () => PLAPI.act('front'), back: () => PLAPI.act('back'),
    check: () => need3D().then(S => { const b = S.bar && S.bar.querySelector('[data-b="check"]'); if (b) b.click(); }),
    png: () => need3D().then(S => PL3D.exp.exportPng(S, 2)),
    sheet: () => need3D().then(S => PL3D.exp.exportSheet(S)),
    video: () => need3D().then(S => PL3D.exp.exportVideo(S))
  };
  const NEEDS_SEL = new Set(['rotl', 'rotr', 'rot90', 'up', 'down', 'flip', 'dup', 'del', 'copy', 'group', 'ungroup', 'front', 'back']);

  async function run(c) {
    const f = CMD[c]; if (!f) return { ok: false, msg: 'Unbekannter Befehl' };
    if (!window.PLAPI) return { ok: false, msg: 'Kein Plan geöffnet' };
    if (NEEDS_SEL.has(c) && !PLAPI.selCount()) { toast('Erst ein Objekt auswählen'); return { ok: false, msg: 'Nichts ausgewählt' }; }
    try { await f(); return { ok: true }; } catch (e) { toast(e.message, 'error'); return { ok: false, msg: e.message }; } finally { pushState(true); }
  }

  // Zustand für die Tastenanzeige
  function state() {
    const S = S3(), o = (S && S.opt) || {};
    return { v3: !!(window.PLAPI && PLAPI.is3D()), walls: o.walls || 'cut', beams: !!o.beams, show: !!o.show, labels: !!o.labels, doors: !!o.doors, walk: !!(S && S.walk), ortho: !!(S && S.camera && S.camera.isOrthographicCamera),
      focus: document.body.classList.contains('pl-hide-l') && document.body.classList.contains('pl-hide-r'), measure: !!(S && S.tool === 'measure'), tool: window.PLAPI ? PLAPI.toolName() : '', grid: !!(window.PLAPI && PLAPI.grid()), snap: !!(window.PLAPI && PLAPI.snap()), xr: !!(S && S.xr), sel: window.PLAPI ? PLAPI.selCount() : 0,
      hints: S && S.check ? S.check.filter(c => c.ids.length).length : null, plan: window.PLAPI ? PLAPI.name() : '' };
  }
  function pushState(force) { const s = JSON.stringify(state()); if (force || s !== last) { last = s; send({ t: 'state', s: JSON.parse(s) }); } }

  let relayKey = null;
  async function getKey() { if (relayKey) return relayKey; const r = await api.get('/api/sd/info'); relayKey = r && r.key; return relayKey; }
  async function connect() {
    clearTimeout(timer); if (!on() || ws) return;
    let k; try { k = await getKey(); } catch (e) { return later(); } if (!k || !on() || ws) return;
    try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/sd-relay?role=page&key=' + encodeURIComponent(k)); } catch (e) { ws = null; return later(); }
    ws.onopen = () => { retry = 1000; send({ t: 'hello', page: 'planner', title: document.title, focus: document.hasFocus() }); pushState(true); clearInterval(stateT); stateT = setInterval(() => pushState(false), 400); };
    ws.onmessage = async ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.t === 'cmd') { const r = await run(m.c); send({ t: 'ack', id: m.id, c: m.c, ok: r.ok, msg: r.msg }); } else if (m.t === 'ping') send({ t: 'pong' }); };
    ws.onclose = () => { clearInterval(stateT); ws = null; later(); };
    ws.onerror = () => { /* leise: ohne Plugin gibt es hier eben keinen Partner */ };
  }
  function later() { if (!on()) return; clearTimeout(timer); timer = setTimeout(connect, retry); retry = Math.min(15000, retry * 1.6); }
  ['focus', 'blur'].forEach(ev => window.addEventListener(ev, () => send({ t: 'focus', focus: ev === 'focus' })));
  document.addEventListener('visibilitychange', () => send({ t: 'focus', focus: document.visibilityState === 'visible' && document.hasFocus() }));

  window.SDLink = {
    enabled: on,
    enable(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* egal */ } if (v) { retry = 1000; connect(); toast('Stream Deck: verbunden mit dem WaWi. Das Plugin muss mit der Adresse aus „Stream Deck einrichten“ geladen sein.'); } else { clearTimeout(timer); if (ws) ws.close(); } },
    connected: () => !!(ws && ws.readyState === 1), run, commands: Object.keys(CMD)
  };
  if (on()) setTimeout(connect, 800);
})();
