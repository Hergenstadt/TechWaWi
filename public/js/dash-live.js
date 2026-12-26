// TechWaWi – dynamische Widgets & Widget-Galerie für die Übersicht (seit 3.61)
// Diagramme als SVG/HTML ohne Fremdbibliothek, animiert per CSS, Hover-Tooltips,
// Countdown und Live-Feed tickend. Respektiert „Bewegung reduzieren“.
const DL = (() => {
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {};
  const day = (s) => new Date(s + 'T00:00:00');
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const fmtDay = (s) => { const d = day(s); return `${WD[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
  const niceMax = (v) => { if (v <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= m * p) return m * p; return 10 * p; };
  const num = (n) => Number(n || 0).toLocaleString('de-DE');
  const euro = (c) => ((c || 0) / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const euroK = (c) => { const v = (c || 0) / 100; return v >= 1000 ? (v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' T€' : Math.round(v) + ' €'; };
  const empty = (t) => `<div class="empty-inline">${t}</div>`;
  const legend = (items) => `<div class="dl-legend">${items.map(([cls, label]) => `<span><i class="dl-key ${cls}"></i>${label}</span>`).join('')}</div>`;

  // ── Bestand live (Ring) ──────────────────────────────────────────────
  function pulse(d) {
    const m = (d.dyn && d.dyn.mix) || {};
    const segs = [['avail', 'Verfügbar', m.avail], ['out', 'Ausgeliehen', m.out], ['def', 'Defekt', m.def], ['fv', 'FV / Privat', m.fv]].filter(s => s[2] > 0);
    const total = segs.reduce((a, s) => a + s[2], 0);
    if (!total) return empty('Noch keine Artikel.');
    let cum = 0;
    const arcs = segs.map(([k, label, v], i) => {
      const len = (v / total) * 100, gap = segs.length > 1 && len > 2 ? 1.2 : 0;
      const arc = `<circle class="dl-seg dl-c-${k}" r="15.9155" cx="21" cy="21" pathLength="100" stroke-dasharray="${(len - gap).toFixed(2)} ${(100 - len + gap).toFixed(2)}" stroke-dashoffset="${(25 - cum).toFixed(2)}" style="--i:${i}" data-l="${esc(label)}" data-v="${v}"><title>${esc(label)}: ${v}</title></circle>`;
      cum += len; return arc;
    }).join('');
    const pct = (v) => Math.round((v / total) * 100);
    return `<div class="dl-chart dl-pulse">
      <div class="dl-donut">
        <svg viewBox="0 0 42 42" aria-hidden="true"><circle class="dl-track" r="15.9155" cx="21" cy="21"/>${arcs}</svg>
        <div class="dl-donut-c"><b data-count="${total}"${String(total).length > 3 ? ` style="font-size:${String(total).length > 4 ? 18 : 22}px"` : ''}>${total}</b><span>im Bestand</span></div>
      </div>
      <div class="dl-pulse-legend">${segs.map(([k, label, v]) => `<div class="dl-pl" title="${esc(label)}: ${pct(v)} %"><i class="dl-key dl-c-${k}"></i><span>${esc(label)}</span><b>${num(v)}</b><em>${pct(v)} %</em></div>`).join('')}</div>
    </div>`;
  }

  // ── Bewegungen 30 Tage (Linie/Fläche) ────────────────────────────────
  function activity(d) {
    const mv = (d.dyn && d.dyn.moves) || [];
    if (!mv.length) return empty('Noch keine Bewegungen.');
    const n = mv.length, max = niceMax(Math.max(1, ...mv.map(x => Math.max(x.out, x.back))));
    const xy = (i, v) => `${((i / (n - 1)) * 100).toFixed(2)},${(100 - (v / max) * 100).toFixed(2)}`;
    const line = (k) => 'M' + mv.map((x, i) => xy(i, x[k])).join(' L');
    const totOut = mv.reduce((a, x) => a + x.out, 0), totBack = mv.reduce((a, x) => a + x.back, 0);
    const id = 'dlact';
    store[id] = { n, mode: 'line', tip: (i) => `<b>${fmtDay(mv[i].d)}</b><span><i class="dl-key dl-s1"></i>Ausgeliehen ${mv[i].out}</span><span><i class="dl-key dl-s2"></i>Zurück ${mv[i].back}</span>`,
      dots: (i) => [['dl-s1', mv[i].out / max], ['dl-s2', mv[i].back / max]] };
    return `<div class="dl-chart">
      <div class="dl-head"><div class="dl-kpi"><b data-count="${totOut}">${totOut}</b><span>ausgeliehen</span></div><div class="dl-kpi"><b data-count="${totBack}">${totBack}</b><span>zurück</span></div>${legend([['dl-s1 line', 'Ausgeliehen'], ['dl-s2 line', 'Zurück']])}</div>
      <div class="dl-plot dl-hover" data-c="${id}">
        <span class="dl-ymax">${max}</span><span class="dl-ymid">${max / 2}</span>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Ausleihen und Rückgaben der letzten 30 Tage">
          <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--chart-1)" stop-opacity=".22"/><stop offset="1" stop-color="var(--chart-1)" stop-opacity="0"/></linearGradient></defs>
          <line class="dl-grid" x1="0" x2="100" y1="0" y2="0"/><line class="dl-grid" x1="0" x2="100" y1="50" y2="50"/><line class="dl-base" x1="0" x2="100" y1="100" y2="100"/>
          <path class="dl-area" d="${line('out')} L100,100 L0,100 Z" fill="url(#${id}g)"/>
          <path class="dl-line dl-s2" d="${line('back')}" pathLength="1"/>
          <path class="dl-line dl-s1" d="${line('out')}" pathLength="1"/>
        </svg>
      </div>
      <div class="dl-x"><span>${fmtDay(mv[0].d)}</span><span>${fmtDay(mv[Math.floor(n / 2)].d)}</span><span>Heute</span></div>
    </div>`;
  }

  // ── Belegung 14 Tage (Säulen) ────────────────────────────────────────
  function load(d) {
    const ld = (d.dyn && d.dyn.load) || [];
    if (!ld.length) return empty('Keine Daten.');
    const max = niceMax(Math.max(1, ...ld.map(x => x.items)));
    const id = 'dlload';
    store[id] = { n: ld.length, mode: 'band', tip: (i) => `<b>${i === 0 ? 'Heute' : fmtDay(ld[i].d)}</b><span><i class="dl-key dl-s1"></i>${ld[i].items} Geräte in ${ld[i].projects} Projekt${ld[i].projects === 1 ? '' : 'en'}</span><span><i class="dl-key dl-s2 dot"></i>${ld[i].res} Vormerkung${ld[i].res === 1 ? '' : 'en'}</span>` };
    return `<div class="dl-chart">
      <div class="dl-head"><div class="dl-kpi"><b data-count="${ld[0].items}">${ld[0].items}</b><span>heute gebunden</span></div>${legend([['dl-s1', 'Geräte in Projekten'], ['dl-s2 dot', 'Vormerkungen']])}</div>
      <div class="dl-plot dl-hover" data-c="${id}">
        <span class="dl-ymax">${max}</span><span class="dl-ymid">${max / 2}</span><i class="dl-gl" style="bottom:100%"></i><i class="dl-gl" style="bottom:50%"></i>
        <div class="dl-cols">${ld.map((x, i) => {
          const we = [0, 6].includes(day(x.d).getDay());
          return `<div class="dl-col${i === 0 ? ' today' : ''}${we ? ' we' : ''}">${x.res ? `<div class="dl-dots">${'<i></i>'.repeat(Math.min(3, x.res))}</div>` : ''}<div class="dl-bar dl-s1" style="height:${(x.items / max) * 100}%;--i:${i}"></div></div>`;
        }).join('')}</div>
      </div>
      <div class="dl-x cols">${ld.map((x, i) => `<span class="${i === 0 ? 'today' : ''}" ${i === 0 ? 'title="Heute"' : ''}>${WD[day(x.d).getDay()]}<br>${day(x.d).getDate()}</span>`).join('')}</div>
    </div>`;
  }

  // ── Countdown nächstes Projekt ───────────────────────────────────────
  function ring(p, label) {
    const v = Math.max(0, Math.min(100, p));
    return `<div class="dl-ring"><svg viewBox="0 0 42 42" aria-hidden="true"><circle class="dl-track" r="15.9155" cx="21" cy="21"/><circle class="dl-seg dl-c-avail" r="15.9155" cx="21" cy="21" pathLength="100" stroke-dasharray="${v} ${100 - v}" stroke-dashoffset="25"/></svg><div class="dl-ring-c"><b>${Math.round(v)} %</b><span>${label}</span></div></div>`;
  }
  function cdBoxes(target, withDays = true) {
    return `<div class="dl-cd" data-cd="${target}">${(withDays ? ['d', 'h', 'm', 's'] : ['h', 'm', 's']).map(u => `<div class="dl-cd-u"><b data-u="${u}">–</b><span>${{ d: 'Tage', h: 'Std', m: 'Min', s: 'Sek' }[u]}</span></div>`).join('')}</div>`;
  }
  function countdown(d) {
    const p = d.dyn && d.dyn.next, ev = d.dyn && d.dyn.nextEvent;
    const t = today();
    const evLine = ev ? `<div class="dl-ev">${icon('clock')}<span><b>${esc(ev.title)}</b>${ev.project_name ? ' · ' + esc(ev.project_name) : ''}<br>${ev.date === t ? 'Heute' : fmtDay(ev.date)}${ev.start_time ? ', ' + esc(ev.start_time) + ' Uhr' : ''} · <span data-cdtext="${ev.date}T${ev.start_time || '00:00'}"></span></span></div>` : '';
    if (!p) return ev ? `<div class="dl-countdown"><div class="dl-cd-title">Nächster Termin</div>${cdBoxes(`${ev.date}T${ev.start_time || '00:00'}`)}${evLine}</div>` : empty('Kein Projekt geplant. <a class="link" href="/projects.html">Projekt anlegen</a>');
    const running = p.start_date <= t;
    const total = p.total || 0, packedPct = total ? (p.packed / total) * 100 : 0;
    const dayN = Math.round((day(t) - day(p.start_date)) / 86400000) + 1, dayT = Math.round((day(p.end_date) - day(p.start_date)) / 86400000) + 1;
    const target = running ? `${p.end_date}T23:59` : `${p.start_date}T${p.first_time || '00:00'}`;
    return `<div class="dl-countdown">
      <a class="dl-cd-title" href="/project-detail.html?id=${esc(p.id)}"><span class="dl-cd-state">${running ? `<span class="dl-live-dot"></span>Läuft · Tag ${dayN} von ${dayT}` : 'Startet in'}</span><b>${esc(p.name)}</b></a>
      ${cdBoxes(target)}
      <div class="dl-cd-foot">
        ${total ? ring(running ? (p.returned / total) * 100 : packedPct, running ? 'zurück' : 'gepackt') : ''}
        <div class="dl-cd-meta">${total ? `<div><b>${p.packed}</b> von ${total} gepackt</div><div><b>${p.returned}</b> zurück</div>` : '<div>Noch kein Equipment zugeordnet.</div>'}<div class="muted">${running ? 'Ende' : 'Start'}: ${fmtDay(running ? p.end_date : p.start_date)}${!running && p.first_time ? ', ' + esc(p.first_time) + ' Uhr' : ''}</div></div>
      </div>
      ${evLine}
    </div>`;
  }

  // ── Live-Aktivität ───────────────────────────────────────────────────
  const seen = new Set(); let feedInit = false;
  function live(d) {
    const list = d.recent || [];
    const fresh = feedInit ? list.filter(h => !seen.has(h.id)).map(h => h.id) : [];
    list.forEach(h => seen.add(h.id)); feedInit = true;
    const rows = list.slice(0, 12).map(h => {
      const name = h.item_name || h.case_name || 'Gelöschter Eintrag', out = h.action !== 'return';
      const href = h.item_id ? `/item-detail.html?id=${esc(h.item_id)}` : (h.case_id ? `/case-detail.html?id=${esc(h.case_id)}` : '/history.html');
      const u = { name: h.user_name, color: h.user_color, profile_picture: h.user_profile_picture };
      return `<a class="list-row dl-feed-row${fresh.includes(h.id) ? ' dl-new' : ''}" href="${href}">
        <span class="dl-feed-av">${renderAvatar(u, 26)}<i class="${out ? 'out' : 'back'}">${icon(out ? 'arrowOut' : 'arrowIn')}</i></span>
        <div class="list-row-main"><div class="list-row-title">${esc(name)}</div><div class="list-row-sub">${esc(h.user_name || 'Unbekannt')} · ${out ? 'ausgeliehen' : 'zurückgegeben'}</div></div>
        <span class="dl-ago" data-ago="${esc(h.created_at)}">${timeAgo(h.created_at)}</span>
      </a>`;
    });
    return `<div class="dl-live"><span class="dl-live-dot"></span>Live <span class="muted">· aktualisiert sich alle 30 Sekunden</span></div>${rows.length ? `<div class="list-group flush">${rows.join('')}</div>` : empty('Noch keine Aktivitäten.')}`;
  }

  // ── Meistgenutzt 90 Tage ─────────────────────────────────────────────
  function top(d) {
    const list = (d.dyn && d.dyn.top) || [];
    if (!list.length) return empty('In den letzten 90 Tagen wurde noch nichts ausgeliehen.');
    const max = Math.max(...list.map(x => x.c));
    return `<div class="dl-top">${list.map((x, i) => `<div class="dl-top-row" title="${esc(x.name)}: ${x.c}× ausgeliehen">
      <span class="dl-top-name">${catIcon(x.icon)} ${esc(x.name)}</span><b>${x.c}×</b>
      <div class="dl-top-track"><div class="dl-top-fill" style="width:${(x.c / max) * 100}%;--i:${i}"></div></div></div>`).join('')}</div>`;
  }

  // ── Umsatz 12 Monate ─────────────────────────────────────────────────
  function revenue(d) {
    const r = d.dyn && d.dyn.revenue;
    if (!r) return empty('Keine Berechtigung.');
    if (!r.some(x => x.cur || x.prev)) return empty('Noch keine festgeschriebenen Rechnungen in den letzten 24 Monaten.');
    const max = niceMax(Math.max(100, ...r.map(x => Math.max(x.cur, x.prev))) / 100) * 100;
    const sum = r.reduce((a, x) => a + x.cur, 0), psum = r.reduce((a, x) => a + x.prev, 0);
    const id = 'dlrev';
    const mlabel = (m) => MON[Number(m.slice(5)) - 1] + ' ' + m.slice(2, 4);
    store[id] = { n: r.length, mode: 'band', tip: (i) => `<b>${MON[Number(r[i].m.slice(5)) - 1]} ${r[i].m.slice(0, 4)}</b><span><i class="dl-key dl-s1"></i>${euro(r[i].cur)}</span><span><i class="dl-key dl-s2 line"></i>Vorjahr ${euro(r[i].prev)}</span>` };
    const diff = psum ? Math.round(((sum - psum) / psum) * 100) : null;
    return `<div class="dl-chart">
      <div class="dl-head"><div class="dl-kpi"><b>${euro(sum)}</b><span>12 Monate netto${diff !== null ? ` · <em class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '+' : ''}${diff} %</em>` : ''}</span></div>${legend([['dl-s1', 'Umsatz'], ['dl-s2 line', 'Vorjahr']])}</div>
      <div class="dl-plot dl-hover" data-c="${id}">
        <span class="dl-ymax">${euroK(max)}</span><i class="dl-gl" style="bottom:100%"></i><i class="dl-gl" style="bottom:50%"></i>
        <div class="dl-cols">${r.map((x, i) => `<div class="dl-col${i === r.length - 1 ? ' today' : ''}"><div class="dl-bar dl-s1" style="height:${(x.cur / max) * 100}%;--i:${i}"></div>${x.prev ? `<i class="dl-mark" style="bottom:${(x.prev / max) * 100}%"></i>` : ''}</div>`).join('')}</div>
      </div>
      <div class="dl-x cols">${r.map((x, i) => `<span class="${i === r.length - 1 ? 'today' : ''}">${i % 2 === r.length % 2 || i === r.length - 1 ? mlabel(x.m).split(' ')[0] : ''}</span>`).join('')}</div>
    </div>`;
  }

  // ── Finanzen: Einnahmen & Ausgaben je Monat ──────────────────────────
  function finChart(d) {
    const f = d.fin;
    if (!f) return empty('Keine Berechtigung.');
    const ms = f.months;
    if (!ms.some(m => m.einnahme || m.ausgabe)) return empty('Noch keine Buchungen in diesem Jahr. <a class="link" href="/finances.html">Zu den Finanzen</a>');
    const max = niceMax(Math.max(100, ...ms.map(m => Math.max(m.einnahme, m.ausgabe))) / 100) * 100;
    const t = f.totals, id = 'dlfin';
    const diff = f.prev.einnahme ? Math.round(((t.einnahme - f.prev.einnahme) / f.prev.einnahme) * 100) : null;
    store[id] = { n: 12, mode: 'band', tip: (i) => `<b>${MON[i]} ${f.year}</b><span><i class="dl-key dl-s1"></i>Einnahmen ${euro(ms[i].einnahme)}</span><span><i class="dl-key dl-s2"></i>Ausgaben ${euro(ms[i].ausgabe)}</span><span>Gewinn <b>${euro(ms[i].einnahme - ms[i].ausgabe)}</b></span>` };
    return `<div class="dl-chart">
      <div class="dl-head"><div class="dl-kpi"><b class="${t.gewinn < 0 ? 'neg' : ''}">${euro(t.gewinn)}</b><span>Gewinn ${f.year}${diff !== null ? ` · Einnahmen <em class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '+' : ''}${diff} %</em> zum Vorjahr` : ''}</span></div>${legend([['dl-s1', 'Einnahmen'], ['dl-s2', 'Ausgaben']])}</div>
      <div class="dl-plot dl-hover" data-c="${id}">
        <span class="dl-ymax">${euroK(max)}</span><i class="dl-gl" style="bottom:100%"></i><i class="dl-gl" style="bottom:50%"></i>
        <div class="dl-cols">${ms.map((m, i) => `<div class="dl-col${m.month === f.month ? ' today' : ''}"><div class="dl-pair"><div class="dl-bar dl-s1" style="height:${(m.einnahme / max) * 100}%;--i:${i}"></div><div class="dl-bar dl-s2" style="height:${(m.ausgabe / max) * 100}%;--i:${i}"></div></div></div>`).join('')}</div>
      </div>
      <div class="dl-x cols">${ms.map((m, i) => `<span class="${m.month === f.month ? 'today' : ''}">${MON[i].slice(0, 1)}</span>`).join('')}</div>
    </div>`;
  }

  // ── Finanzen: größte Ausgaben-Kategorien ─────────────────────────────
  function finCats(d) {
    const f = d.fin;
    if (!f) return empty('Keine Berechtigung.');
    if (!f.cats.length) return empty('Noch keine Ausgaben in diesem Jahr.');
    const max = Math.max(...f.cats.map(c => c.s)), tot = f.totals.ausgabe || 1;
    return `<div class="dl-top">${f.cats.map((c, i) => `<a class="dl-top-row" href="/finances.html" title="${esc(c.name)}: ${euro(c.s)} in ${c.n} Buchung${c.n === 1 ? '' : 'en'}">
      <span class="dl-top-name">${esc(c.name)}</span><b>${euro(c.s)} <em class="muted">${Math.round((c.s / tot) * 100)} %</em></b>
      <div class="dl-top-track"><div class="dl-top-fill dl-s2" style="width:${(c.s / max) * 100}%;--i:${i}"></div></div></a>`).join('')}</div>`;
  }

  // ── Mini-Verlaufskurve für Zahlen-Kacheln ────────────────────────────
  function spark(values) {
    const n = values.length, max = Math.max(1, ...values);
    const pts = values.map((v, i) => `${((i / (n - 1)) * 100).toFixed(1)},${(28 - (v / max) * 24).toFixed(1)}`).join(' ');
    return `<svg class="dl-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" pathLength="1"/></svg>`;
  }

  // ── Hover / Tooltip ──────────────────────────────────────────────────
  function bind(root) {
    root.querySelectorAll('.dl-hover:not([data-b])').forEach(el => {
      el.dataset.b = '1';
      const tip = document.createElement('div'); tip.className = 'dl-tip'; el.appendChild(tip);
      const guide = document.createElement('i'); guide.className = 'dl-guide'; el.appendChild(guide);
      const dotsBox = document.createElement('div'); dotsBox.className = 'dl-hdots'; el.appendChild(dotsBox);
      const move = (e) => {
        const s = store[el.dataset.c]; if (!s) return;
        const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(r.width, e.clientX - r.left));
        const i = s.mode === 'line' ? Math.round((x / r.width) * (s.n - 1)) : Math.min(s.n - 1, Math.floor((x / r.width) * s.n));
        const px = s.mode === 'line' ? (i / (s.n - 1)) * 100 : ((i + 0.5) / s.n) * 100;
        el.classList.add('hovering');
        guide.style.left = px + '%';
        tip.innerHTML = s.tip(i);
        dotsBox.innerHTML = s.dots ? s.dots(i).map(([c, v]) => `<i class="${c}" style="left:${px}%;top:${(1 - v) * 100}%"></i>`).join('') : '';
        const tw = tip.offsetWidth, left = (px / 100) * r.width;
        tip.style.left = Math.max(0, Math.min(r.width - tw, left + (left > r.width / 2 ? -tw - 12 : 12))) + 'px';
        el.querySelectorAll('.dl-col').forEach((c, k) => c.classList.toggle('hl', k === i));
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerdown', move);
      el.addEventListener('pointerleave', () => { el.classList.remove('hovering'); el.querySelectorAll('.dl-col.hl').forEach(c => c.classList.remove('hl')); });
    });
    // Ring: Segment hervorheben, Mitte zeigt Wert
    root.querySelectorAll('.dl-pulse:not([data-b])').forEach(el => {
      el.dataset.b = '1';
      const c = el.querySelector('.dl-donut-c'), def = c.innerHTML;
      el.querySelectorAll('.dl-seg').forEach(s => {
        s.addEventListener('pointerenter', () => { el.classList.add('seg-hl'); s.classList.add('on'); c.innerHTML = `<b>${s.dataset.v}</b><span>${s.dataset.l}</span>`; });
        s.addEventListener('pointerleave', () => { el.classList.remove('seg-hl'); s.classList.remove('on'); c.innerHTML = def; });
      });
    });
  }

  // ── Hochzählen ───────────────────────────────────────────────────────
  const prev = {};
  function countUp(el, key) {
    const to = Number(el.dataset.count != null ? el.dataset.count : el.textContent.replace(/\./g, ''));
    if (!Number.isFinite(to) || !/^\s*[\d.]+\s*$/.test(el.textContent)) return;
    const from = prev[key] != null ? prev[key] : 0; prev[key] = to;
    if (from === to || reduce()) { el.textContent = num(to); return; }
    const t0 = performance.now(), dur = 700;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = num(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ── Ticker: Countdown jede Sekunde, „vor x Min“ alle 15 s ───────────
  const pad = (n) => String(n).padStart(2, '0');
  function tick() {
    const now = Date.now();
    document.querySelectorAll('[data-cd]').forEach(el => {
      let ms = new Date(el.dataset.cd).getTime() - now;
      if (ms <= 0) { el.classList.add('done'); ms = 0; }
      const v = { d: Math.floor(ms / 86400000), h: Math.floor(ms / 3600000) % 24, m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60 };
      if (!el.querySelector('[data-u="d"]')) v.h += v.d * 24;
      el.querySelectorAll('[data-u]').forEach(b => { const t = b.dataset.u === 'd' ? String(v.d) : pad(v[b.dataset.u]); if (b.textContent !== t) { b.textContent = t; if (!reduce()) { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); } } });
    });
    document.querySelectorAll('[data-cdtext]').forEach(el => {
      const ms = new Date(el.dataset.cdtext).getTime() - now, mins = Math.round(ms / 60000);
      el.textContent = ms <= 0 ? 'jetzt' : mins < 60 ? `in ${mins} Min` : mins < 48 * 60 ? `in ${Math.round(mins / 60)} Std` : `in ${Math.round(mins / 1440)} Tagen`;
    });
  }
  setInterval(tick, 1000);
  setInterval(() => document.querySelectorAll('[data-ago]').forEach(el => { el.textContent = timeAgo(el.dataset.ago); }), 15000);

  // ── Vorschaubilder für die Galerie ───────────────────────────────────
  const PREV = {
    donut: '<svg viewBox="0 0 64 40"><circle cx="20" cy="20" r="12" fill="none" stroke="var(--surface3)" stroke-width="6"/><circle cx="20" cy="20" r="12" fill="none" stroke="var(--green)" stroke-width="6" stroke-dasharray="44 32" transform="rotate(-90 20 20)"/><circle cx="20" cy="20" r="12" fill="none" stroke="var(--orange)" stroke-width="6" stroke-dasharray="18 58" stroke-dashoffset="-46" transform="rotate(-90 20 20)"/><rect x="40" y="10" width="18" height="4" rx="2" fill="var(--surface3)"/><rect x="40" y="18" width="14" height="4" rx="2" fill="var(--surface3)"/><rect x="40" y="26" width="16" height="4" rx="2" fill="var(--surface3)"/></svg>',
    line: '<svg viewBox="0 0 64 40"><path d="M4 30 L14 24 L24 27 L34 14 L44 18 L54 8 L60 11" fill="none" stroke="var(--chart-1)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 33 L14 30 L24 22 L34 25 L44 20 L54 19 L60 15" fill="none" stroke="var(--chart-2)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bars: '<svg viewBox="0 0 64 40">' + [10, 18, 14, 26, 22, 30, 16, 12].map((h, i) => `<rect x="${4 + i * 7.5}" y="${36 - h}" width="5" height="${h}" rx="1.5" fill="var(--chart-1)" opacity="${i === 0 ? 1 : .55}"/>`).join('') + '</svg>',
    hbars: '<svg viewBox="0 0 64 40">' + [46, 36, 28, 18].map((w, i) => `<rect x="4" y="${5 + i * 8.5}" width="${w}" height="5" rx="2.5" fill="var(--chart-1)" opacity="${1 - i * .18}"/>`).join('') + '</svg>',
    countdown: '<svg viewBox="0 0 64 40">' + [0, 1, 2, 3].map(i => `<rect x="${3 + i * 15}" y="9" width="12" height="16" rx="3" fill="var(--surface3)"/><rect x="${6 + i * 15}" y="15" width="6" height="4" rx="1" fill="var(--text-muted)"/>`).join('') + '<rect x="3" y="30" width="58" height="3" rx="1.5" fill="var(--surface3)"/><rect x="3" y="30" width="34" height="3" rx="1.5" fill="var(--green)"/></svg>',
    feed: '<svg viewBox="0 0 64 40"><circle cx="8" cy="8" r="3" fill="var(--red)"/>' + [16, 25, 34].map((y, i) => `<circle cx="8" cy="${y - 1}" r="3.5" fill="var(--surface3)"/><rect x="15" y="${y - 3}" width="${34 - i * 6}" height="4" rx="2" fill="var(--surface3)"/>`).join('') + '<rect x="15" y="6" width="16" height="4" rx="2" fill="var(--surface3)"/></svg>',
    list: '<svg viewBox="0 0 64 40">' + [8, 19, 30].map(y => `<rect x="4" y="${y - 4}" width="8" height="8" rx="2" fill="var(--surface3)"/><rect x="16" y="${y - 3}" width="30" height="3" rx="1.5" fill="var(--text-muted)" opacity=".5"/><rect x="16" y="${y + 1.5}" width="20" height="2.5" rx="1.25" fill="var(--surface3)"/>`).join('') + '</svg>',
    chips: '<svg viewBox="0 0 64 40">' + [[4, 8, 24], [32, 8, 26], [4, 20, 30], [38, 20, 20], [4, 32, 20]].map(([x, y, w]) => `<rect x="${x}" y="${y - 4}" width="${w}" height="8" rx="4" fill="var(--surface3)"/>`).join('') + '</svg>',
    grid: '<svg viewBox="0 0 64 40">' + [[6, 4], [34, 4], [6, 22], [34, 22]].map(([x, y]) => `<rect x="${x}" y="${y}" width="24" height="14" rx="3" fill="var(--surface3)"/>`).join('') + '</svg>',
    stack: '<svg viewBox="0 0 64 40">' + [[4, 46, 20], [4, 30, 14], [4, 38, 10]].map(([x, w, o], i) => `<rect x="${x}" y="${6 + i * 11}" width="${w}" height="5" rx="2.5" fill="var(--chart-1)" opacity=".5"/><rect x="${x + w - o}" y="${6 + i * 11}" width="${o}" height="5" rx="2.5" fill="var(--chart-2)"/>`).join('') + '</svg>'
  };

  return { pulse, activity, load, countdown, live, top, revenue, finChart, finCats, spark, bind, countUp, tick, PREV };
})();
