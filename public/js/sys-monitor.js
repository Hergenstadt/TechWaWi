// System-Monitor in den Einstellungen (seit 3.376). Lädt nur Daten, solange der Bereich sichtbar ist.
(() => {
  const root = document.getElementById('sysmon'); if (!root) return;
  const S = { range: 'live', live: [], cur: {}, cores: [], full: null, timers: [], on: false, frac: null };
  const RANGES = [['live', 'Live'], ['1h', '1 Std.'], ['6h', '6 Std.'], ['24h', '24 Std.'], ['7d', '7 Tage'], ['14d', '14 Tage']];
  const MB = b => b / 1048576, n0 = v => Math.round(v).toLocaleString('de-DE'), n1 = v => (Math.round(v * 10) / 10).toLocaleString('de-DE');
  const dur = s => { s = Math.round(s); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d} T ${h} Std.` : h ? `${h} Std. ${m} Min.` : `${m} Min.`; };
  const tm = (t, long) => new Date(t).toLocaleString('de-DE', long ? { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
  const MBs = v => v >= 1024 ? n1(v / 1024) + ' GB' : n0(v) + ' MB';

  const CHARTS = [
    { id: 'cpu', title: 'Prozessor', note: 'Prozess: 100 % = ein voller Kern. System: Mittel aller Kerne.', series: [['cpu', 'TechWaWi', 'var(--accent)', v => n0(v) + ' %'], ['sys_cpu', 'System gesamt', 'var(--orange)', v => n0(v) + ' %']], min0: 100 },
    { id: 'mem', title: 'Arbeitsspeicher', note: 'Belegter Speicher des Prozesses (RSS) und davon genutzter JavaScript-Heap.', series: [['rss', 'Prozess', 'var(--accent)', v => MBs(MB(v))], ['heap', 'Heap', 'var(--green)', v => MBs(MB(v))]], div: 1048576, unit: 'MB' },
    { id: 'lat', title: 'Antwortzeit', note: 'Ø: Durchschnitt aller API-Anfragen. P95: 95 % waren schneller.', series: [['avg_ms', 'Ø', 'var(--green)', v => n0(v) + ' ms'], ['p95_ms', 'P95', 'var(--orange)', v => n0(v) + ' ms']], unit: 'ms' },
    { id: 'req', title: 'Anfragen pro Minute', note: 'API-Aufrufe. Rot: Serverfehler (5xx).', series: [['rpm', 'Anfragen', 'var(--accent)', v => n1(v)], ['epm', 'Fehler', 'var(--red)', v => n1(v)]], bars: true },
    { id: 'lag', title: 'Reaktionsfähigkeit', note: 'Wie lange der Server blockiert war (Event-Loop) und Zeit in der Speicherbereinigung. Hohe Werte = Ruckeln für alle.', series: [['lag_p99', 'Blockade P99', 'var(--red)', v => n0(v) + ' ms'], ['gc_ms', 'Speicherbereinigung', 'var(--orange)', v => n0(v) + ' ms']], unit: 'ms' },
    { id: 'db', title: 'Datenbank', note: 'Größe der Datenbankdatei und des Journals (WAL).', series: [['db_bytes', 'Datenbank', 'var(--accent)', v => MBs(MB(v))], ['wal_bytes', 'Journal', 'var(--orange)', v => MBs(MB(v))]], div: 1048576, unit: 'MB' },
    { id: 'load', title: 'Systemlast', note: 'Load-Average der letzten Minute. Über der Kernzahl = mehr Arbeit als Rechenleistung.', series: [['load1', 'Last', 'var(--accent)', v => n1(v)]], cores: true }
  ];

  const css = document.createElement('style');
  css.textContent = `#sysmon .sm-top { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 14px; }
  #sysmon .sm-ranges { display: flex; flex-wrap: wrap; gap: 6px; } #sysmon .sm-ranges button { border: 1px solid var(--border); background: var(--surface2); color: inherit; font: inherit; font-size: 13px; padding: 6px 12px; min-height: 36px; border-radius: 99px; cursor: pointer; } #sysmon .sm-ranges button.on { background: var(--accent); color: #fff; border-color: transparent; }
  #sysmon .sm-kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin-bottom: 16px; }
  #sysmon .sm-k { background: var(--surface2); border-radius: 12px; padding: 10px 12px; min-width: 0; } #sysmon .sm-k small { display: block; font-size: 12px; color: var(--text-muted); } #sysmon .sm-k b { display: block; font-size: 21px; font-variant-numeric: tabular-nums; margin: 2px 0; } #sysmon .sm-k span { font-size: 12px; color: var(--text-muted); }
  #sysmon .sm-k.warn b { color: var(--orange-text, #b45309); } #sysmon .sm-k.crit b { color: var(--red-text, #b91c1c); } #sysmon .sm-k.ok b { color: var(--green-text, #15803d); }
  #sysmon .sm-cores { display: flex; gap: 4px; align-items: flex-end; height: 34px; margin: 6px 0 2px; } #sysmon .sm-cores i { flex: 1; background: var(--accent-soft); border-radius: 3px; position: relative; min-width: 4px; height: 100%; overflow: hidden; } #sysmon .sm-cores i s { position: absolute; left: 0; right: 0; bottom: 0; background: var(--accent); }
  #sysmon h3 { font-size: 15px; margin: 22px 0 8px; }
  #sysmon .sm-ins { display: flex; flex-direction: column; gap: 8px; } #sysmon .sm-i { border-left: 4px solid var(--border-hover); background: var(--surface2); border-radius: 0 10px 10px 0; padding: 10px 12px; } #sysmon .sm-i b { display: block; font-size: 14px; margin-bottom: 2px; } #sysmon .sm-i p { margin: 0; font-size: 13px; line-height: 1.5; color: var(--text-muted); }
  #sysmon .sm-i.crit { border-color: var(--red); } #sysmon .sm-i.warn { border-color: var(--orange); } #sysmon .sm-i.ok { border-color: var(--green); } #sysmon .sm-i.info { border-color: var(--accent); }
  #sysmon .sm-charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; }
  #sysmon .sm-c { background: var(--surface2); border-radius: 12px; padding: 10px 12px 8px; min-width: 0; } #sysmon .sm-c h4 { margin: 0; font-size: 14px; } #sysmon .sm-c .sm-n { font-size: 12px; color: var(--text-muted); margin: 2px 0 6px; line-height: 1.35; }
  #sysmon .sm-rd { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12.5px; margin-bottom: 4px; font-variant-numeric: tabular-nums; } #sysmon .sm-rd span::before { content: ''; display: inline-block; width: 9px; height: 9px; border-radius: 3px; background: var(--c); margin-right: 5px; }
  #sysmon .sm-pl { position: relative; height: 110px; cursor: crosshair; touch-action: pan-y; } #sysmon .sm-pl svg { width: 100%; height: 100%; display: block; overflow: visible; }
  #sysmon .sm-pl .gl { stroke: var(--border); stroke-width: 1; vector-effect: non-scaling-stroke; } #sysmon .sm-pl .ln { fill: none; stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; }
  #sysmon .sm-pl .cur { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--text-muted); pointer-events: none; display: none; }
  #sysmon .sm-pl .mx { position: absolute; left: 0; top: -2px; font-size: 11px; color: var(--text-muted); pointer-events: none; }
  #sysmon .sm-pl .ev { position: absolute; bottom: -3px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; pointer-events: none; } #sysmon .ev.warn { background: var(--orange); } #sysmon .ev.crit { background: var(--red); }
  #sysmon .sm-ax { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-muted); margin-top: 6px; }
  #sysmon table { width: 100%; border-collapse: collapse; font-size: 13px; } #sysmon th, #sysmon td { text-align: right; padding: 6px 8px; border-bottom: 1px solid var(--border); font-variant-numeric: tabular-nums; } #sysmon th:first-child, #sysmon td:first-child { text-align: left; overflow-wrap: anywhere; } #sysmon th { font-size: 12px; color: var(--text-muted); font-weight: 600; }
  #sysmon .sm-ev { display: flex; flex-direction: column; } #sysmon .sm-e { display: flex; gap: 10px; padding: 7px 2px; border-bottom: 1px solid var(--border); font-size: 13px; align-items: baseline; } #sysmon .sm-e time { flex: none; width: 92px; color: var(--text-muted); font-variant-numeric: tabular-nums; font-size: 12px; } #sysmon .sm-e i { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--accent); align-self: center; } #sysmon .sm-e i.warn { background: var(--orange); } #sysmon .sm-e i.crit { background: var(--red); }
  #sysmon .sm-k { position: relative; overflow: hidden; } #sysmon .sm-k svg.sp { position: absolute; right: 0; bottom: 0; width: 46%; height: 34px; opacity: .55; pointer-events: none; } #sysmon .sm-k svg.sp polyline { fill: none; stroke: currentColor; stroke-width: 1.6; vector-effect: non-scaling-stroke; stroke-linejoin: round; } #sysmon .sm-k.ok svg.sp { color: var(--green); } #sysmon .sm-k.warn svg.sp { color: var(--orange); } #sysmon .sm-k.crit svg.sp { color: var(--red); } #sysmon .sm-k svg.sp { color: var(--accent); }
  #sysmon .sm-pl .yl { position: absolute; left: 0; font-size: 10.5px; line-height: 1; color: var(--text-muted); pointer-events: none; background: color-mix(in srgb, var(--surface2) 80%, transparent); padding: 0 3px 0 0; font-variant-numeric: tabular-nums; }
  #sysmon .sm-pl .ar { stroke: none; opacity: .13; }
  #sysmon .sm-ax { position: relative; height: 14px; } #sysmon .sm-ax span { position: absolute; transform: translateX(-50%); white-space: nowrap; } #sysmon .sm-ax span:first-child { transform: none; } #sysmon .sm-ax span:last-child { transform: translateX(-100%); }
  #sysmon.sm-busy #sm-full, #sysmon.sm-busy .sm-kpis { opacity: .55; transition: opacity .15s; }
  #sysmon .sm-stamp { display: inline-flex; align-items: center; gap: 6px; } #sysmon .sm-stamp i { width: 8px; height: 8px; border-radius: 50%; background: var(--green); } #sysmon .sm-stamp.off i { background: var(--red); } #sysmon .sm-stamp.off { color: var(--red-text, #b91c1c); }
  #sysmon .sm-fl { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 6px; } #sysmon .sm-fl button { border: 1px solid var(--border); background: var(--surface2); color: inherit; font: inherit; font-size: 12.5px; padding: 4px 11px; border-radius: 99px; cursor: pointer; } #sysmon .sm-fl button.on { background: var(--accent); color: #fff; border-color: transparent; }
  #sysmon .sm-scroll table { min-width: 560px; } #sysmon .sm-scroll th:first-child, #sysmon .sm-scroll td:first-child { min-width: 220px; }
  #sysmon .sm-scroll { overflow-x: auto; } #sysmon .sm-foot { font-size: 12px; color: var(--text-muted); margin-top: 14px; line-height: 1.5; }`;
  document.head.appendChild(css);

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Zeilen in einheitliche Form bringen (Live: 10-s-Takt, sonst Minuten-/Gruppenwerte)
  function rowsOf() {
    if (S.range === 'live') return S.live.map(r => ({ ...r, ts: r.t, rpm: r.req * 6, epm: r.err5 * 6, gc_ms: r.gc_ms * 6 }));
    return ((S.full && S.full.series) || []).map(r => { const m = (r.step || 60000) / 60000; return { ...r, rpm: r.req / m, epm: r.err5 / m, gc_ms: r.gc_ms / m }; });
  }

  const spark = (key) => { const a = S.live.slice(-60).map(r => +r[key] || 0); if (a.length < 3) return ''; const lo = Math.min(...a), hi = Math.max(...a), d = hi - lo || 1; return `<svg class="sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${a.map((v, i) => (i / (a.length - 1) * 100).toFixed(1) + ',' + (28 - (v - lo) / d * 26).toFixed(1)).join(' ')}"/></svg>`; };
  function kpi(label, val, sub, cls, key) { return `<div class="sm-k ${cls || ''}"><small>${label}</small><b>${val}</b><span>${sub || '&nbsp;'}</span>${key ? spark(key) : ''}</div>`; }
  function renderKpis() {
    const c = S.cur, el = document.getElementById('sm-kpis'); if (!el) return;
    if (!c.t) { el.innerHTML = '<div class="text-muted" style="font-size:13px">Erste Messwerte in wenigen Sekunden …</div>'; return; }
    const F = S.full || {}, cores = F.cores || S.cores.length || 1, lv = c.load1 / cores;
    const lvl = (v, w, k) => v >= k ? 'crit' : v >= w ? 'warn' : 'ok';
    el.innerHTML = kpi('Prozessor (TechWaWi)', n0(c.cpu) + ' %', `System Ø ${n0(c.sys_cpu)} % · ${cores} Kerne`, lvl(c.cpu, 70, 95), 'cpu')
      + kpi('Systemlast', n1(c.load1), `${n1(lv * 100)} % der Kerne`, lvl(lv, 0.8, 1.2), 'load1')
      + kpi('Speicher (Prozess)', MBs(MB(c.rss)), `Heap ${MBs(MB(c.heap))}`, '', 'rss')
      + kpi('Speicher (System frei)', MBs(MB(c.sys_free)), F.total_mem ? `von ${MBs(MB(F.total_mem))}` : '', F.total_mem ? lvl(1 - c.sys_free / F.total_mem, 0.85, 0.93) : '')
      + kpi('Blockade (P99)', n0(c.lag_p99) + ' ms', `Spitze ${n0(c.lag_max)} ms`, lvl(c.lag_p99, 100, 400), 'lag_p99')
      + kpi('Antwortzeit (P95)', n0(c.p95_ms) + ' ms', `Ø ${n0(c.avg_ms)} ms`, lvl(c.p95_ms, 800, 2500), 'p95_ms')
      + kpi('Anfragen / Minute', n0(c.req * 6), c.err5 ? `${c.err5} Fehler (5xx)` : 'keine Fehler', c.err5 ? 'crit' : '', 'req')
      + kpi('Datenbank', MBs(MB(c.db_bytes)), `Journal ${MBs(MB(c.wal_bytes))}`)
      + kpi('Laufzeit', F.uptime_s ? dur(F.uptime_s + (Date.now() - (F.to || Date.now())) / 1000) : '–', F.host_uptime_s ? `Rechner ${dur(F.host_uptime_s)}` : '');
    const pc = document.getElementById('sm-cores');
    if (pc) pc.innerHTML = S.cores.map((v, i) => `<i title="Kern ${i + 1}: ${v} %"><s style="height:${Math.max(2, v)}%"></s></i>`).join('');
  }

  function renderCharts() {
    const rows = rowsOf(), el = document.getElementById('sm-charts'); if (!el) return;
    const cs = S.range + '|' + rows.length + '|' + (rows.length ? rows[rows.length - 1].ts : 0) + '|' + (S.full ? S.full.to : 0);
    if (el.dataset.sig === cs && el.firstChild) return; el.dataset.sig = cs;
    if (rows.length < 2) { el.innerHTML = '<div class="text-muted" style="font-size:13px">Noch zu wenige Messpunkte. Der Verlauf füllt sich minütlich.</div>'; return; }
    const t0 = rows[0].ts, t1 = rows[rows.length - 1].ts, W = t1 - t0 || 1, evs = S.range === 'live' ? [] : ((S.full && S.full.events) || []).filter(e => e.level !== 'info' && e.ts >= t0 && e.ts <= t1);
    el.innerHTML = CHARTS.map(ch => {
      const div = ch.div || 1;
      let mx = Math.max(ch.min0 || 0, ch.cores ? (S.full ? S.full.cores : S.cores.length) * 1.2 : 0, ...ch.series.flatMap(([k]) => rows.map(r => (r[k] || 0) / div))) || 1;
      mx = mx * 1.08;
      const X = r => ((r.ts - t0) / W * 100), Y = v => 40 - (v / div / mx) * 38 - 1;
      let paths = '';
      if (ch.bars) {
        const bw = Math.min(1.6, Math.max(0.4, 100 / rows.length * 0.7));
        paths = ch.series.map(([k, , col], si) => rows.map(r => { const v = r[k] || 0; if (!v) return ''; const h = v / mx * 38; return `<rect x="${X(r) - bw / 2}" y="${40 - h - 1}" width="${bw}" height="${h}" fill="${col}" opacity="${si ? 1 : 0.75}"/>`; }).join('')).join('');
      } else paths = ch.series.map(([k, , col], si) => { const pts = rows.map(r => X(r).toFixed(2) + ',' + Y(r[k] || 0).toFixed(2)).join(' '); return (si === 0 ? `<polygon class="ar" fill="${col}" points="0,39 ${pts} 100,39"/>` : '') + `<polyline class="ln" stroke="${col}" points="${pts}"/>`; }).join('');
      const fy = (v) => ch.unit === 'MB' ? MBs(v) : ch.unit === 'ms' ? n0(v) + ' ms' : ch.id === 'req' ? n0(v) + ' / Min.' : ch.id === 'cpu' ? n0(v) + ' %' : n1(v);
      const ticks = Array.from({ length: 5 }, (_, i) => t0 + W * i / 4);
      const coreLine = ch.cores ? `<line class="gl" x1="0" x2="100" y1="${40 - (((S.full ? S.full.cores : S.cores.length) || 1) / mx) * 38 - 1}" y2="${40 - (((S.full ? S.full.cores : S.cores.length) || 1) / mx) * 38 - 1}" stroke-dasharray="3 3" style="stroke:var(--text-muted)"/>` : '';
      const last = rows[rows.length - 1];
      return `<div class="sm-c" data-ch="${ch.id}"><h4>${ch.title}</h4><div class="sm-n">${ch.note}</div>
        <div class="sm-rd" data-rd>${ch.series.map(([k, l, col, f]) => `<span style="--c:${col}">${l} <b>${f(last[k] || 0)}</b></span>`).join('')}</div>
        <div class="sm-pl" role="img" aria-label="${ch.title}, Verlauf"><svg viewBox="0 0 100 40" preserveAspectRatio="none"><line class="gl" x1="0" x2="100" y1="39" y2="39"/><line class="gl" x1="0" x2="100" y1="20" y2="20" stroke-dasharray="2 4"/>${coreLine}${paths}</svg>
          <span class="yl" style="top:-2px">${fy(mx)}</span><span class="yl" style="top:calc(50% - 12px)">${fy(mx / 2)}</span>
          ${evs.map(e => `<i class="ev ${e.level}" style="left:${(e.ts - t0) / W * 100}%" title="${esc(e.msg)}"></i>`).join('')}<div class="cur"></div></div>
        <div class="sm-ax">${ticks.map((t, i) => `<span style="left:${i * 25}%">${tm(t, S.range !== 'live' && W > 20 * 3600e3)}</span>`).join('')}</div></div>`;
    }).join('');
    el.querySelectorAll('.sm-pl').forEach(pl => {
      const move = (e) => { const b = pl.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX), f = Math.min(1, Math.max(0, (cx - b.left) / b.width)); cursor(f, rows, t0, W); };
      pl.addEventListener('mousemove', move); pl.addEventListener('touchmove', move, { passive: true }); pl.addEventListener('touchstart', move, { passive: true });
      pl.addEventListener('mouseenter', () => { S.hover = true; }); pl.addEventListener('mouseleave', () => { S.hover = false; cursor(null, rows, t0, W); }); pl.addEventListener('touchend', () => cursor(null, rows, t0, W));
    });
  }

  // Ein gemeinsamer Zeit-Cursor über alle Diagramme: so sieht man Zusammenhänge auf einen Blick
  function cursor(f, rows, t0, W) {
    const el = document.getElementById('sm-charts'); if (!el) return;
    const idx = f == null ? rows.length - 1 : rows.reduce((b, r, i) => Math.abs(r.ts - (t0 + f * W)) < Math.abs(rows[b].ts - (t0 + f * W)) ? i : b, 0), r = rows[idx];
    el.querySelectorAll('.sm-c').forEach(c => {
      const ch = CHARTS.find(x => x.id === c.dataset.ch), line = c.querySelector('.cur');
      line.style.display = f == null ? 'none' : 'block'; if (f != null) line.style.left = ((r.ts - t0) / W * 100) + '%';
      c.querySelector('[data-rd]').innerHTML = (f == null ? '' : `<span style="--c:transparent;font-weight:600">${tm(r.ts, W > 20 * 3600e3)}</span>`) + ch.series.map(([k, l, col, fm]) => `<span style="--c:${col}">${l} <b>${fm(r[k] || 0)}</b></span>`).join('');
    });
  }

  const sig = {}; // zuletzt gezeichneter Stand je Bereich: unveränderte Bereiche werden nicht neu aufgebaut (kein Flackern, Scrollposition bleibt)
  const put = (id, html) => { const el = document.getElementById(id); if (!el) return false; if (sig[id] === html) return false; sig[id] = html; el.innerHTML = html; return true; };
  const LV = { crit: 0, warn: 1, info: 2, ok: 3 };
  function renderEvents() {
    const F = S.full; if (!F) return;
    const all = F.events.filter(e => !S.evWarn || e.level !== 'info'), lim = S.evAll ? 200 : 8, list = all.slice(0, lim);
    put('sm-ev', `<div class="sm-fl"><button type="button" data-evf="all" class="${S.evWarn ? '' : 'on'}">Alle</button><button type="button" data-evf="warn" class="${S.evWarn ? 'on' : ''}">Nur Warnungen und Fehler</button></div><div class="sm-ev">${list.map(e => `<div class="sm-e"><time>${tm(e.ts, true)}</time><i class="${e.level}"></i><span>${esc(e.msg)}</span></div>`).join('') || '<div class="text-muted" style="font-size:13px">Keine Ereignisse im Zeitraum.</div>'}</div>${all.length > lim ? `<button type="button" class="btn btn-ghost btn-sm" data-evmore style="margin-top:6px">${all.length - lim} weitere anzeigen</button>` : ''}`);
  }
  function renderFull() {
    const F = S.full, el = document.getElementById('sm-full'); if (!F || !el) return;
    if (!el.firstChild) {
      el.innerHTML = `<h3>Auswertung</h3><div id="sm-ins" class="sm-ins"></div><h3>Verläufe</h3><div id="sm-charts" class="sm-charts"></div>
        <h3>Langsamste Routen <span class="text-muted" style="font-weight:400;font-size:12px">· nach Gesamtzeit im Zeitraum</span></h3><div id="sm-rt"></div>
        <h3>Ereignisse</h3><div id="sm-ev"></div><p class="sm-foot" id="sm-foot"></p><button class="btn btn-ghost btn-sm" id="sm-reset" style="margin-top:8px">Monitor-Daten zurücksetzen</button>`;
      el.onclick = (e) => {
        const f = e.target.closest('[data-evf]'); if (f) { S.evWarn = f.dataset.evf === 'warn'; S.evAll = false; return renderEvents(); }
        if (e.target.closest('[data-evmore]')) { S.evAll = true; return renderEvents(); }
        if (e.target.closest('#sm-reset')) reset();
      };
    }
    const ins = [...F.insights].sort((a, b) => (LV[a.level] ?? 9) - (LV[b.level] ?? 9));
    put('sm-ins', ins.map(i => `<div class="sm-i ${i.level}"><b>${esc(i.title)}</b><p>${esc(i.text)}</p></div>`).join('') || '<div class="text-muted" style="font-size:13px">Keine Auswertung möglich.</div>');
    put('sm-rt', F.routes.length ? `<div class="sm-scroll"><table><thead><tr><th>Route</th><th>Aufrufe</th><th>Ø ms</th><th>Max ms</th><th>Anteil</th><th>Fehler</th></tr></thead><tbody>${F.routes.slice(0, 12).map(r => `<tr><td>${esc(r.route)}</td><td>${n0(r.n)}</td><td>${n0(r.avg_ms)}</td><td>${n0(r.max_ms)}</td><td>${F.total_ms ? n0(r.sum_ms / F.total_ms * 100) + ' %' : '–'}</td><td${r.err ? ' style="color:var(--red-text,#b91c1c)"' : ''}>${n0(r.err)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="text-muted" style="font-size:13px">Noch keine Anfragen aufgezeichnet.</div>');
    renderEvents();
    put('sm-foot', `${esc(F.cpu_model)} · ${F.cores} Kerne · Threadpool ${F.threadpool} · ${MBs(MB(F.total_mem))} RAM · Node ${esc(F.node)} · TechWaWi ${esc(F.version)}<br>Der Monitor misst alle 10 Sekunden, speichert eine Zeile pro Minute und bewahrt 14 Tage auf. Seine eigenen Abfragen zählen nicht mit. Außerhalb dieses Bereichs läuft nichts im Hintergrund außer der Messung selbst.`);
    renderCharts();
  }
  async function reset() {
    if (!await askConfirm('Alle Monitor-Daten löschen?\n\nVerläufe, Ereignisse und Routen-Statistik gehen verloren.', { label: 'Löschen' })) return;
    try { await api.del('/api/admin/monitor'); S.live = []; Object.keys(sig).forEach(k => delete sig[k]); showToast('Zurückgesetzt', 'success'); loadFull(); } catch (e) { showToast(e.message, 'error'); }
  }

  function shell() {
    root.innerHTML = `<div class="sm-top"><div class="sm-ranges" role="tablist">${RANGES.map(([k, t]) => `<button type="button" data-r="${k}" class="${k === S.range ? 'on' : ''}">${t}</button>`).join('')}</div><span class="text-muted sm-stamp" id="sm-stamp" style="font-size:12px"></span></div>
      <div class="sm-kpis" id="sm-kpis"></div><div style="font-size:12px;color:var(--text-muted)">Auslastung je Kern (live)</div><div class="sm-cores" id="sm-cores"></div><div id="sm-full"></div>`;
    root.querySelector('.sm-ranges').onclick = (e) => { const b = e.target.closest('[data-r]'); if (!b || b.dataset.r === S.range) return; S.range = b.dataset.r; root.querySelectorAll('.sm-ranges button').forEach(x => x.classList.toggle('on', x === b)); loadFull(true); };
  }

  async function pollLive() {
    try {
      const d = await api.get('/api/admin/monitor/live?n=180');
      S.cur = d.cur; S.cores = d.per_core || []; S.live = d.live || [];
      renderKpis();
      const st = document.getElementById('sm-stamp'); if (st) { st.classList.remove('off'); st.innerHTML = '<i></i>Stand ' + new Date(d.now).toLocaleTimeString('de-DE'); }
      if (S.range === 'live' && !S.hover) renderCharts(); // zeichnet nur, wenn ein neuer Messpunkt (alle 10 s) da ist
    } catch (e) {
      if (/403|Zugriff/.test(e.message || '')) { root.closest('.card').style.display = 'none'; stop(); return; }
      const st = document.getElementById('sm-stamp'); if (st) { st.classList.add('off'); st.innerHTML = '<i></i>Keine Verbindung zum Server'; }
    }
  }
  async function loadFull(busy) {
    if (busy) root.classList.add('sm-busy');
    try { S.full = await api.get('/api/admin/monitor?range=' + (S.range === 'live' ? '1h' : S.range)); const c = document.getElementById('sm-charts'); if (busy && c) delete c.dataset.sig; renderFull(); renderKpis(); } catch (e) { /* nächster Versuch beim nächsten Takt */ }
    root.classList.remove('sm-busy');
  }
  function start() { if (S.on) return; S.on = true; if (!root.firstChild) shell(); pollLive(); loadFull(); S.timers = [setInterval(() => { if (!document.hidden) pollLive(); }, 5000), setInterval(() => { if (!document.hidden) loadFull(); }, 60000)]; }
  function stop() { S.on = false; S.timers.forEach(clearInterval); S.timers = []; }

  // nur laufen, solange der Bereich auf dem Schirm ist (Tab „Monitor“ aktiv)
  new IntersectionObserver((en) => { en[0].isIntersecting ? start() : stop(); }).observe(root);
})();
