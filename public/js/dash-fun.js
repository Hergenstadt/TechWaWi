// TechWaWi – Spaß-Widgets für die Übersicht (seit 3.95): nicht nützlich, aber schön anzusehen.
const DF = (() => {
  const num = (n) => Number(n || 0).toLocaleString('de-DE');
  const dec = (n, k = 1) => Number(n || 0).toLocaleString('de-DE', { maximumFractionDigits: k });
  const empty = (t) => `<div class="empty-inline">${t}</div>`;
  const ts = (s) => { if (!s) return NaN; const x = String(s); return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(x) ? x : x.replace(' ', 'T') + 'Z'); };
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const WD2 = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const fun = (d) => d.fun || null;

  // ── Lager-Laune ────────────────────────────────────────────────────
  function mood(d) {
    const s = d.stats || {};
    if (!s.totalItems) return empty('Noch keine Artikel – das Lager schläft.');
    const outR = s.checkedOut / s.totalItems, defR = s.defective / s.totalItems, late = Math.min(1, (s.overdueCount || 0) / Math.max(3, s.totalItems / 10));
    const stress = Math.min(1, outR * 0.9 + defR * 3 + late * 0.5);
    const L = [[.15, '😴', 'Totenstille', 'Hier könnte man ein Nickerchen machen.'], [.35, '😎', 'Entspannt', 'Alles im Griff, Kaffee ist noch warm.'], [.55, '🙂', 'Geschäftig', 'Es läuft – und zwar rund.'], [.75, '😬', 'Leichte Panik', 'Irgendwer sucht gerade ein Kabel.'], [1.01, '🔥', 'Es brennt', 'Alle packen, niemand weiß wo was ist.']];
    const [, em, t, sub] = L.find(x => stress < x[0]);
    return `<div class="df-mood"><div class="df-emoji" aria-hidden="true">${em}</div>
      <div class="df-mood-t"><b>${t}</b><span>${sub}</span></div>
      <div class="df-gauge" role="img" aria-label="Stress ${Math.round(stress * 100)} Prozent"><i style="left:${Math.round(stress * 100)}%"></i></div>
      <div class="df-gauge-l"><span>Chillig</span><span>Chaos</span></div></div>`;
  }

  // ── Kabel-Vergleich ────────────────────────────────────────────────
  function cable(d) {
    const f = fun(d), m = f && f.cable ? Number(f.cable.meters) : 0;
    if (!m) return empty('Noch keine Kabel mit Länge im Lager.');
    const refs = [['Fußballfeld', 105, '⚽'], ['Eiffelturm', 330, '🗼'], ['Burj Khalifa', 828, '🏙️'], ['Zugspitze', 2962, '🏔️']];
    const rows = refs.map(([n, h, e]) => { const r = m / h; return `<div class="df-ref"><span class="df-ref-n">${e} ${n}</span><div class="df-bar"><i style="width:${Math.min(100, r * 100).toFixed(1)}%"></i></div><b>${r >= 10 ? num(Math.round(r)) : dec(r, r < 1 ? 2 : 1)}×</b></div>`; }).join('');
    return `<div class="df-cable"><div class="df-big"><b data-count="${Math.round(m)}">${num(Math.round(m))}</b><span>Meter Kabel im Lager${f.cable.pieces ? ` · ${num(f.cable.pieces)} Stück` : ''}</span></div>${rows}</div>`;
  }

  // ── Ausleih-Zähler (tickt live) ────────────────────────────────────
  function clock(d) {
    const f = fun(d), list = f && f.out ? f.out.map(ts).filter(Number.isFinite) : [];
    if (!list.length) return empty('Alles ist zu Hause – niemand ist draußen.');
    const l = f.longest;
    return `<div class="df-clock" data-fun-since="${list.join(',')}">
      <div class="df-clock-n"><b>${num(list.length)}</b> Gerät${list.length === 1 ? '' : 'e'} unterwegs, zusammen schon</div>
      <div class="df-digits"><span><b data-u="d">0</b>Tage</span><span><b data-u="h">00</b>Std</span><span><b data-u="m">00</b>Min</span><span><b data-u="s">00</b>Sek</span></div>
      ${l ? `<div class="df-clock-l">Längster Ausflug: <b>${esc(l.name)}</b> · <span data-fun-ago="${ts(l.t)}"></span></div>` : ''}</div>`;
  }

  // ── Podium ─────────────────────────────────────────────────────────
  function podium(d) {
    const h = (fun(d) || {}).heroes || [];
    if (!h.length) return empty('Noch niemand hat etwas bewegt.');
    const order = h.length === 3 ? [1, 0, 2] : h.map((_, i) => i), max = Math.max(...h.map(x => x.c));
    const medal = ['🥇', '🥈', '🥉'];
    return `<div class="df-podium">${order.map(i => { const u = h[i]; return `<div class="df-pod p${i + 1}"><span class="df-pod-m">${medal[i]}</span><span class="df-pod-a" style="background:${esc(u.color || '#888')}">${esc(u.avatar || '👤')}</span><b>${esc(u.name)}</b><div class="df-pod-b" style="height:${Math.max(22, Math.round(u.c / max * 70))}px"><i>${num(u.c)}</i></div></div>`; }).join('')}</div><div class="df-sub">Meiste Buchungen · letzte 30 Tage</div>`;
  }

  // ── Chaos-Wochentag ────────────────────────────────────────────────
  function week(d) {
    const w = (fun(d) || {}).weekday || [], max = Math.max(0, ...w);
    if (!max) return empty('Noch zu wenig Bewegung für eine Chaos-Prognose.');
    const top = w.indexOf(max), order = [1, 2, 3, 4, 5, 6, 0];
    return `<div class="df-week"><div class="df-cols">${order.map(i => `<div class="df-col${i === top ? ' top' : ''}" title="${WD[i]}: ${num(w[i])} Buchungen"><i style="height:${Math.max(4, Math.round(w[i] / max * 100))}%"></i><span>${WD2[i]}</span></div>`).join('')}</div>
      <div class="df-sub">${WD[top]} ist euer Chaos-Tag – ${num(w[top])} Buchungen in 6 Monaten.</div></div>`;
  }

  // ── Würfel-Gerät ───────────────────────────────────────────────────
  const QUIPS = ['Heute mal wieder anschauen?', 'Hat sich lange nicht beschwert.', 'Wird bestimmt gleich gebraucht.', 'Zufällig ausgewählt, absolut unvoreingenommen.', 'Vielleicht mal abstauben?', 'Verdient heute Aufmerksamkeit.', 'Glückskind des Tages.'];
  function dice(d) {
    const p = (fun(d) || {}).pool || [];
    if (!p.length) return empty('Noch keine Artikel zum Würfeln.');
    const day = Math.floor(Date.now() / 86400000), it = p[day % p.length];
    return `<div class="df-dice" data-fun-dice='${esc(JSON.stringify(p.map(x => [x.name, x.icon || ''])))}'>
      <button type="button" class="df-die" data-fun-roll aria-label="Nochmal würfeln">🎲</button>
      <div class="df-dice-t"><b data-fun-name>${esc(it.name)}</b><span data-fun-quip>${QUIPS[day % QUIPS.length]}</span></div></div>`;
  }

  // ── Kleine Kacheln ─────────────────────────────────────────────────
  const days = (t) => { const x = ts(t); return Number.isFinite(x) ? Math.max(0, Math.floor((Date.now() - x) / 86400000)) : 0; };
  function streak(d) { const mv = (d.dyn && d.dyn.moves) || []; let n = 0; for (let i = mv.length - 1; i >= 0; i--) { if (mv[i].out + mv[i].back > 0) n++; else if (i !== mv.length - 1) break; } return n; }

  // ── Ticker ────────────────────────────────────────────────────────
  function tick() {
    const now = Date.now();
    document.querySelectorAll('[data-fun-since]').forEach(el => {
      const list = el._l || (el._l = el.dataset.funSince.split(',').map(Number));
      const ms = list.reduce((a, t) => a + Math.max(0, now - t), 0);
      const v = { d: Math.floor(ms / 86400000), h: Math.floor(ms / 3600000) % 24, m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60 };
      el.querySelectorAll('[data-u]').forEach(b => { const u = b.dataset.u, t = u === 'd' ? num(v.d) : String(v[u]).padStart(2, '0'); if (b.textContent !== t) b.textContent = t; });
    });
    document.querySelectorAll('[data-fun-ago]').forEach(el => { const n = Math.floor((now - Number(el.dataset.funAgo)) / 86400000); el.textContent = Number.isFinite(n) ? `seit ${num(n)} Tag${n === 1 ? '' : 'en'} weg` : ''; });
  }
  setInterval(tick, 1000);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fun-roll]'); if (!b) return;
    const box = b.closest('[data-fun-dice]'); let pool = []; try { pool = JSON.parse(box.dataset.funDice); } catch (x) {}
    if (!pool.length) return;
    b.classList.remove('roll'); void b.offsetWidth; b.classList.add('roll');
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setTimeout(() => { box.querySelector('[data-fun-name]').textContent = pick[0]; box.querySelector('[data-fun-quip]').textContent = QUIPS[Math.floor(Math.random() * QUIPS.length)]; }, 220);
  });

  return { mood, cable, clock, podium, week, dice, days, streak, tick };
})();
