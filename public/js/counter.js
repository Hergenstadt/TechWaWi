// Besucherzähler für Helfer (seit 3.411.24): Tipps landen sofort im Gerät und gehen gebündelt zum Server, auch nach einem Netzausfall.
(function () {
  var $ = function (i) { return document.getElementById(i); }, T = location.pathname.replace(/\/$/, ''), K = 'wawi_z_' + T, mem = null, S = null, busy = false, fail = 0, last = null, cur = null, dead = false;
  function get() { try { return JSON.parse(localStorage.getItem(K)) || mem || {}; } catch (e) { return mem || {}; } }
  function put(o) { mem = o; try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* bleibt im Speicher */ } }
  var M = get(); M.q = M.q || []; var today = new Date(Date.now() - 5 * 36e5).toDateString(); if (M.day !== today) { M.day = today; M.ins = 0; M.outs = 0; }
  var sel = $('g'); if (M.gate) for (var j = 0; j < sel.options.length; j++) if (sel.options[j].value === M.gate) sel.value = M.gate;
  function open() { return M.q.reduce(function (s, r) { return s + r.ins - r.outs; }, 0); }
  function draw() {
    var v = S ? Math.max(0, S.value + open()) : null, z = $('z'); $('n').textContent = v == null ? '–' : v.toLocaleString('de-DE'); $('s').textContent = S && S.limit ? 'von höchstens ' + S.limit.toLocaleString('de-DE') : 'sind gerade da';
    z.className = 'z' + (S && S.limit && v >= S.limit ? ' v' : S && S.limit && v >= S.limit * 0.9 ? ' f' : ''); $('ic').textContent = (M.ins || 0) + ' an diesem Handy'; $('xc').textContent = (M.outs || 0) + ' an diesem Handy'; $('u').style.visibility = last ? 'visible' : 'hidden';
    $('o').textContent = dead ? 'Dieser Link gilt nicht mehr. Bitte frag nach einem neuen.' : S && S.limit && v >= S.limit ? 'Voll! Lass bitte niemanden mehr hinein und sag der Leitung Bescheid.' : fail > 1 ? 'Keine Verbindung. Tipp einfach weiter, es wird nachgeschickt. Lass die Seite offen.' : '';
  }
  function tap(k) {
    if (dead) return; if (!sel.value) { sel.focus(); $('o').textContent = 'Wähl zuerst deinen Eingang.'; return; }
    if (!cur || cur.gate !== sel.value || Date.now() - cur.t > 3000 || M.q.indexOf(cur) < 0 || cur.sent) { cur = { cid: Date.now().toString(36) + Math.random().toString(36).slice(2, 12), gate: sel.value, ins: 0, outs: 0, t: Date.now() }; M.q.push(cur); }
    cur[k]++; M[k] = (M[k] || 0) + 1; last = { r: cur, k: k }; put(M); if (navigator.vibrate) navigator.vibrate(k === 'ins' ? 25 : [20, 40, 20]); draw();
  }
  $('i').addEventListener('click', function () { tap('ins'); }); $('x').addEventListener('click', function () { tap('outs'); });
  // Schon gesendet: Gegenbuchung statt Löschen, damit nichts doppelt oder verloren geht
  $('u').addEventListener('click', function () { if (!last) return; var l = last, o = l.k === 'ins' ? 'outs' : 'ins'; last = null; M[l.k] = Math.max(0, M[l.k] - 1); if (M.q.indexOf(l.r) >= 0 && !l.r.sent) { l.r[l.k]--; if (!l.r.ins && !l.r.outs) M.q.splice(M.q.indexOf(l.r), 1); } else { var c = { cid: Date.now().toString(36) + Math.random().toString(36).slice(2, 12), gate: l.r.gate, ins: 0, outs: 0, t: Date.now() }; c[o] = 1; M.q.push(c); } cur = null; put(M); draw(); });
  sel.addEventListener('change', function () { M.gate = sel.value; cur = null; put(M); draw(); });
  function sync() {
    if (busy || dead) return; busy = true; var n = Date.now(), L = M.q.filter(function (r) { return n - r.t > 1500 || r.sent; }).slice(0, 200); L.forEach(function (r) { r.sent = 1; });
    var ab = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ab) ab.abort(); }, 8000), o = { cache: 'no-store', signal: ab ? ab.signal : undefined }; if (L.length) { put(M); o.method = 'POST'; o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify({ rows: L.map(function (r) { return { cid: r.cid, gate: r.gate, ins: r.ins, outs: r.outs, age: n - r.t }; }) }); }
    fetch(T + '/state', o).then(function (r) { if (r.status === 404) { dead = true; throw 0; } if (!r.ok) throw 0; return r.json(); }).then(function (j) { S = j; fail = 0; M.q = M.q.filter(function (r) { return L.indexOf(r) < 0; }); put(M); }).catch(function () { fail++; }).then(function () { clearTimeout(to); busy = false; draw(); });
  }
  function wake() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(function () {}); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { wake(); sync(); } }); addEventListener('online', sync); document.addEventListener('click', wake, { once: true }); wake(); draw(); sync(); setInterval(sync, 2000);
})();
