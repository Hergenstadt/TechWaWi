// Anzeige des Bühnen-Timers (seit 3.411.22): fragt jede Sekunde nach, zählt bei Netzausfall mit der letzten bekannten Zeit weiter.
(function () {
  var $ = function (i) { return document.getElementById(i); }, S = null, off = 0, fail = 0, last = '', B = document.body, busy = false;
  function z(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(s) { var a = Math.abs(s), h = Math.floor(a / 3600), m = Math.floor(a % 3600 / 60); return (s < 0 ? '+' : '') + (h ? h + ':' + z(m) : m) + ':' + z(a % 60); }
  function fit() { var e = $('z'), n = e.textContent.length || 5, w = innerWidth * 0.94 / (n * 0.56), h = innerHeight * ($('m').textContent ? 0.45 : 0.68); e.style.fontSize = Math.min(w, h) + 'px'; }
  function draw() {
    if (!S) return; var now = new Date(Date.now() + off), clock = now.toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }), left = S.ends_at ? Math.ceil((S.ends_at - now.getTime()) / 1000) : S.left, run = !!S.ends_at, c = S.mode === 'clock', txt = c ? clock : fmt(left);
    B.className = S.mode === 'black' ? 'b' : c ? '' : left < 0 ? 'o' : left <= S.stop ? 's' : left <= S.warn ? 'w' : '';
    $('t').textContent = S.title; $('c').textContent = c ? '' : clock; $('n').textContent = !run && !c ? 'Angehalten' : S.next ? 'Danach: ' + S.next : ''; $('m').textContent = S.msg; $('m').style.display = S.msg ? 'block' : 'none'; $('o').style.display = fail > 2 ? 'block' : 'none';
    if (txt !== last) { last = txt; $('z').textContent = txt; } fit();
  }
  function poll() {
    if (busy) return; busy = true; var t0 = Date.now(), ab = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ab) ab.abort(); }, 4000);
    fetch(location.pathname.replace(/\/$/, '') + '/state', { cache: 'no-store', signal: ab ? ab.signal : undefined }).then(function (r) { if (r.status === 404) { location.reload(); throw 0; } if (!r.ok) throw 0; return r.json(); }).then(function (j) { off = j.now - (t0 + Date.now()) / 2; S = j; fail = 0; }).catch(function () { fail++; }).then(function () { clearTimeout(to); busy = false; draw(); });
  }
  var lock = null; function wake() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {}); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { wake(); poll(); } }); addEventListener('resize', fit);
  document.addEventListener('click', function () { wake(); var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(function () {}); });
  wake(); poll(); setInterval(poll, 1000); setInterval(draw, 200);
})();
