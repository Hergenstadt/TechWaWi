// Interne Reports in der Statistik (seit 3.330): Bestand, Auslastung, Ladenhüter, Defekte, Bestandswert, Projekte, Personal.
// Zeitraum wählbar; Geldzahlen nur mit Preis- oder Statistikrecht (der Server liefert sie sonst nicht aus).
const StatReports = (() => {
  const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const pad = (n) => String(n).padStart(2, '0'), dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} };
  const MN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const NOW = new Date();
  let range = { lv: LS('wawi_rep_lv') || 'year', y: +(LS('wawi_rep_y') || NOW.getFullYear()), m: +(LS('wawi_rep_m') || NOW.getMonth()), from: LS('wawi_rep_from') || '', to: LS('wawi_rep_to') || '' }, data = null, cfg = null;
  const save = () => { LS('wawi_rep_lv', range.lv); LS('wawi_rep_y', range.y); LS('wawi_rep_m', range.m); LS('wawi_rep_from', range.from); LS('wawi_rep_to', range.to); };
  function resolve() {
    const { lv, y, m } = range;
    if (lv === 'month') return [dstr(new Date(y, m, 1)), dstr(new Date(y, m + 1, 0))];
    if (lv === 'custom' && range.from && range.to) return [range.from, range.to];
    return [`${y}-01-01`, `${y}-12-31`];
  }
  const N = (x) => Number(x || 0).toLocaleString('de-DE');
  const pct = (x) => Math.round((x || 0) * 100) + ' %';
  const delta = (cur, prev) => { if (!prev) return ''; const r = Math.round((cur - prev) / Math.abs(prev) * 100); return `<span class="${r >= 0 ? 'up' : 'down'}">${r >= 0 ? '+' : '−'}${Math.abs(r)} %</span> zur Vorperiode`; };
  const D = (s) => formatDate(s);

  async function show(el) {
    el.innerHTML = '<div class="loading-overlay"><div class="loading-spinner"></div> Auswertung wird berechnet …</div>';
    const [from, to] = resolve();
    try {
      data = await api.get(`/api/assets/report?from=${from}&to=${to}`);
      cfg = null;
      paint(el);
    } catch (e) { el.innerHTML = `<div class="empty-inline">${esc(e.message)}</div>`; }
  }
  function paint(el) {
    const d = data, S = d.stock, M = (c) => Billing.money(c);
    const maxMonth = Math.max(1, ...Object.values(d.moves.per_month));
    const months = []; for (let t = new Date(d.from + 'T00:00:00'), end = new Date(d.to + 'T00:00:00'); t <= end && months.length < 36; t = new Date(t.getFullYear(), t.getMonth() + 1, 1)) months.push(`${t.getFullYear()}-${pad(t.getMonth() + 1)}`);
    const bars = months.length > 1 ? `<div class="rank-list">${months.map(m => `<div class="rank-row"><span class="rank-name">${MONTHS[+m.slice(5) - 1]} ${m.slice(2, 4)}</span><span class="rank-val">${d.moves.per_month[m] || 0}</span><div class="meter"><span style="width:${(d.moves.per_month[m] || 0) / maxMonth * 100}%"></span></div></div>`).join('')}</div>` : '<div class="empty-inline">Für einen Monat gibt es keine Verlaufsdarstellung.</div>';
    const maxOut = Math.max(1, ...d.top.map(x => x.out));
    const link = (id, n) => `<a href="/item-detail.html?id=${esc(id)}">${esc(n)}</a>`;
    el.innerHTML = `
      <div class="chip-row" id="rep-p" style="margin-bottom:12px;align-items:center">
        ${[['month', 'Monat'], ['year', 'Jahr'], ['custom', 'Frei']].map(([k, l]) => `<button type="button" class="chip${range.lv === k ? ' active' : ''}" data-lv="${k}">${l}</button>`).join('')}
        ${range.lv === 'custom' ? `<input type="date" class="form-input" id="rep-f" value="${esc(d.from)}" style="width:auto"><input type="date" class="form-input" id="rep-t" value="${esc(d.to)}" style="width:auto">` : `
        ${range.lv === 'month' ? `<select class="filter-select" id="rep-m">${MN.map((n, i) => `<option value="${i}"${i === range.m ? ' selected' : ''}>${n}</option>`).join('')}</select>` : ''}
        <select class="filter-select" id="rep-y">${Array.from({ length: 8 }, (_, i) => NOW.getFullYear() - i).map(y => `<option${y === range.y ? ' selected' : ''}>${y}</option>`).join('')}</select>`}
        <span style="flex:1"></span><button type="button" class="btn btn-secondary btn-sm" id="rep-wrap">Jahresrückblick</button><button type="button" class="btn btn-ghost btn-sm" id="rep-csv">CSV</button><button type="button" class="btn btn-ghost btn-sm" onclick="window.print()">Drucken</button></div>
      <p class="form-hint" style="margin:0 0 14px">${D(d.from)} bis ${D(d.to)} (${d.days} Tage), verglichen mit ${D(d.prev.from)} bis ${D(d.prev.to)}. Ausleihen zählen einzelne Artikel; was im Case ausgeliehen wird, zählt über den Case.</p>
      <div class="kpi-row">
        <div class="kpi"><div class="kpi-label">Artikel im Bestand</div><div class="kpi-value">${N(S.count)}</div><div class="kpi-sub">${N(S.out_now)} gerade draußen</div></div>
        <div class="kpi"><div class="kpi-label">Ausleihen</div><div class="kpi-value">${N(d.moves.total)}</div><div class="kpi-sub">${delta(d.moves.total, d.moves.prev) || 'Ø ' + String(d.moves.per_day).replace('.', ',') + ' pro Tag'}</div></div>
        <div class="kpi"><div class="kpi-label">Ø Auslastung</div><div class="kpi-value">${pct(d.avg_util)}</div><div class="kpi-sub">Tage draußen je Artikel</div></div>
        <div class="kpi"><div class="kpi-label">Ladenhüter</div><div class="kpi-value">${N(S.idle)}</div><div class="kpi-sub">im Zeitraum nie ausgeliehen</div></div>
        <div class="kpi"><div class="kpi-label">Defekt</div><div class="kpi-value" style="color:${S.defective ? 'var(--red-text)' : 'inherit'}">${N(S.defective)}</div><div class="kpi-sub">${S.count ? pct(S.defective / S.count) : '–'} des Bestands</div></div>
        <div class="kpi"><div class="kpi-label">Projekte</div><div class="kpi-value">${N(d.projects.count)}</div><div class="kpi-sub">${N(d.projects.days)} Projekttage${d.people.hours ? ` · ${N(d.people.hours)} Std erfasst` : ''}</div></div>
      </div>
      ${d.money && d.value ? `<section class="card" style="margin:16px 0"><div class="card-header"><h2 class="card-title"><i data-icon="euro"></i> Bestandswert</h2></div>
        <div class="kpi-row" style="margin:0">
          <div class="kpi"><div class="kpi-label">Anschaffung</div><div class="kpi-value">${M(d.value.purchase_cents)}</div><div class="kpi-sub">${N(d.value.with_price)} Artikel mit Preis</div></div>
          <div class="kpi"><div class="kpi-label">Wiederbeschaffung</div><div class="kpi-value">${M(d.value.replacement_cents)}</div><div class="kpi-sub">laut Preisliste</div></div>
          ${d.revenue ? `<div class="kpi"><div class="kpi-label">Umsatz netto</div><div class="kpi-value">${M(d.revenue.net_cents)}</div><div class="kpi-sub">${delta(d.revenue.net_cents, d.revenue.prev_net_cents) || N(d.revenue.count) + ' Rechnungen'}</div></div>` : ''}
        </div>
        ${d.value.without_price ? `<div class="form-hint" style="margin-top:10px">${N(d.value.without_price)} Artikel haben noch keinen Anschaffungspreis. Auf der Artikelseite unter „Vermietung“ eintragen.</div>` : ''}</section>` : ''}
      <div class="grid-2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;margin-top:16px">
        <section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="chart"></i> Meistgenutzt</h2></div>
          ${d.top.length ? `<div class="rank-list">${d.top.map(x => `<div class="rank-row"><span class="rank-name">${link(x.id, x.name)}</span><span class="rank-val">${String(x.out).replace('.', ',')} Tage</span><div class="meter"><span style="width:${x.out / maxOut * 100}%"></span></div><span class="muted" style="font-size:12px;grid-column:1/-1">${esc(x.cat)} · ${x.moves}× ausgeliehen · ${pct(x.util)} Auslastung</span></div>`).join('')}</div>` : '<div class="empty-inline">Im Zeitraum wurde nichts ausgeliehen.</div>'}</section>
        <section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="calendar"></i> Ausleihen pro Monat</h2></div>${bars}</section>
        <section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="tag"></i> Nach Kategorie</h2></div>
          <div class="rank-list">${d.categories.map(c => `<div class="rank-row"><span class="rank-name">${esc(c.name)}</span><span class="rank-val">${N(c.moves)}×</span><span class="muted" style="font-size:12px;grid-column:1/-1">${N(c.count)} Artikel · ${String(Math.round(c.out * 10) / 10).replace('.', ',')} Tage draußen${d.money && c.purchase_cents ? ` · Anschaffung ${M(c.purchase_cents)}` : ''}</span></div>`).join('')}</div></section>
        <section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="clock"></i> Ladenhüter</h2></div>
          <p class="form-hint" style="margin-bottom:10px">Vor dem Zeitraum angelegt, im Zeitraum nie ausgeliehen, nicht defekt.</p>
          ${d.idle.length ? `<div class="rank-list">${d.idle.map(x => `<div class="rank-row"><span class="rank-name">${link(x.id, x.name)}</span><span class="rank-val">${x.purchase_cents ? M(x.purchase_cents) : ''}</span><span class="muted" style="font-size:12px;grid-column:1/-1">${esc(x.cat)} · seit ${D(x.since)}</span></div>`).join('')}</div>` : '<div class="empty-inline">Keine Ladenhüter.</div>'}</section>
        <section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="wrench"></i> Defekt</h2></div>
          ${d.defects.length ? `<div class="rank-list">${d.defects.map(x => `<div class="rank-row"><span class="rank-name">${link(x.id, x.name)}</span><span class="muted" style="font-size:12px;grid-column:1/-1">${esc(x.cat)}</span></div>`).join('')}</div>` : '<div class="empty-inline">Nichts defekt.</div>'}</section>
        ${d.people.top.length ? `<section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="users"></i> Erfasste Arbeitszeit</h2></div><div class="rank-list">${d.people.top.map(p => `<div class="rank-row"><span class="rank-name">${esc(p.name)}</span><span class="rank-val">${String(p.hours).replace('.', ',')} Std</span></div>`).join('')}</div></section>` : ''}
      </div>`;
    if (window.hydrateIcons) hydrateIcons(el);
    el.querySelector('#rep-p').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (!b) return; range.lv = b.dataset.lv; save(); show(el); });
    const on = (sel, fn) => { const i = el.querySelector(sel); if (i) i.addEventListener('change', fn); };
    on('#rep-y', e => { range.y = +e.target.value; save(); show(el); }); on('#rep-m', e => { range.m = +e.target.value; save(); show(el); });
    ['#rep-f', '#rep-t'].forEach(sl => on(sl, () => { range.from = el.querySelector('#rep-f').value; range.to = el.querySelector('#rep-t').value; save(); if (range.from && range.to) show(el); }));
    el.querySelector('#rep-wrap').addEventListener('click', () => wrapped(range.lv === 'year' || range.lv === 'month' ? range.y : NOW.getFullYear()));
    el.querySelector('#rep-csv').addEventListener('click', csv);
  }

  // Jahresrückblick im Story-Format (Tippen/Pfeiltasten zum Weiterblättern)
  async function wrapped(year) {
    let r, prev; const M = (c) => Billing.money(c);
    try { [r, prev] = await Promise.all([api.get(`/api/assets/report?from=${year}-01-01&to=${year}-12-31`), api.get(`/api/assets/report?from=${year - 1}-01-01&to=${year - 1}-12-31`)]); } catch (e) { showToast(e.message, 'error'); return; }
    const pm = Object.entries(r.moves.per_month).sort((a, b) => b[1] - a[1])[0], top = r.top.slice(0, 3), cat = r.categories.slice().sort((a, b) => b.moves - a.moves)[0];
    const sl = [];
    sl.push(['Dein Equipment-Jahr', String(year), 'Ein Rückblick auf euer Lager. Tippe, um weiterzublättern.']);
    sl.push(['Ausgeliehen', N(r.moves.total) + '×', prev.moves.total ? `${r.moves.total >= prev.moves.total ? 'Das sind ' + Math.round((r.moves.total - prev.moves.total) / prev.moves.total * 100) + ' % mehr' : 'Das sind ' + Math.round((prev.moves.total - r.moves.total) / prev.moves.total * 100) + ' % weniger'} als ${year - 1}.` : `Im Schnitt ${String(r.moves.per_day).replace('.', ',')} pro Tag.`]);
    if (pm && pm[1]) sl.push(['Stärkster Monat', MN[+pm[0].slice(5) - 1], `${pm[1]} Ausleihen, da war richtig Betrieb.`]);
    if (top.length) sl.push(['Dein Spitzenreiter', top[0].name, `${String(top[0].out).replace('.', ',')} Tage draußen, ${top[0].moves}× unterwegs.` + (top[1] ? ` Dahinter: ${top.slice(1).map(x => x.name).join(', ')}.` : '')]);
    if (cat && cat.moves) sl.push(['Lieblingskategorie', cat.name, `${N(cat.moves)} Ausleihen aus ${N(cat.count)} Artikeln.`]);
    if (r.projects.count) sl.push(['Projekte', N(r.projects.count), `${N(r.projects.days)} Projekttage, in denen euer Equipment gearbeitet hat.`]);
    if (r.people.hours) sl.push(['Arbeitszeit', N(r.people.hours) + ' Std', r.people.top[0] ? `Die meiste Zeit hat ${r.people.top[0].name} erfasst: ${String(r.people.top[0].hours).replace('.', ',')} Std.` : 'erfasst']);
    if (r.stock.idle) sl.push(['Verschlafen', N(r.stock.idle), `Geräte wurden ${year} nie ausgeliehen` + (r.idle.length ? `, zum Beispiel ${r.idle.slice(0, 2).map(x => x.name).join(' und ')}.` : '.')]);
    if (r.money && r.revenue) sl.push(['Umsatz netto', M(r.revenue.net_cents), prev.revenue && prev.revenue.net_cents ? `${r.revenue.net_cents >= prev.revenue.net_cents ? '+' : '−'}${Math.abs(Math.round((r.revenue.net_cents - prev.revenue.net_cents) / prev.revenue.net_cents * 100))} % zu ${year - 1}.` : `${N(r.revenue.count)} Rechnungen.`]);
    sl.push(['Auf ein starkes ' + (year + 1), '→', 'Danke für ' + year + '.']);
    const ov = document.createElement('div'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Jahresrückblick');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2000;background:#0b0d12;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;cursor:pointer;user-select:none';
    document.body.appendChild(ov); let i = 0;
    const draw = () => { const [k, big, sub] = sl[i], tone = i % 3;
      ov.style.background = ['radial-gradient(120% 90% at 20% 10%,#16358a,#0b0d12 70%)', 'radial-gradient(120% 90% at 80% 20%,#0f5c4d,#0b0d12 70%)', 'radial-gradient(120% 90% at 50% 90%,#6a2a7e,#0b0d12 70%)'][tone];
      ov.innerHTML = `<div style="position:absolute;top:18px;left:18px;right:18px;display:flex;gap:4px">${sl.map((_, j) => `<span style="flex:1;height:3px;border-radius:2px;background:${j <= i ? '#fff' : 'rgba(255,255,255,.25)'}"></span>`).join('')}</div>
        <button type="button" data-x aria-label="Schließen" style="position:absolute;top:34px;right:18px;background:none;border:0;color:#fff;font-size:26px;cursor:pointer">×</button>
        <div style="font-size:clamp(16px,2.2vw,22px);opacity:.8;margin-bottom:14px">${esc(k)}</div>
        <div style="font-size:clamp(44px,10vw,120px);font-weight:800;line-height:1.02;letter-spacing:-.03em;max-width:90vw;word-break:break-word">${esc(big)}</div>
        <div style="font-size:clamp(15px,2vw,22px);opacity:.85;margin-top:18px;max-width:34em;line-height:1.4">${esc(sub)}</div>`; };
    const close = () => { ov.remove(); removeEventListener('keydown', key); };
    const go = (d) => { i += d; if (i >= sl.length) return close(); if (i < 0) i = 0; draw(); };
    const key = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' || e.key === ' ') go(1); else if (e.key === 'ArrowLeft') go(-1); };
    ov.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) return close(); go(e.clientX < innerWidth / 3 ? -1 : 1); });
    addEventListener('keydown', key); draw();
  }
  async function csv() {
    const d = data, q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', e = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
    const rows = [['Report Bestand & Auslastung', d.from, d.to], [], ['Kategorie', 'Artikel', 'Ausleihen', 'Tage draußen', ...(d.money ? ['Anschaffung €', 'Restwert €'] : [])]];
    d.categories.forEach(c => rows.push([c.name, c.count, c.moves, String(Math.round(c.out * 10) / 10).replace('.', ','), ...(d.money ? [e(c.purchase_cents), e(c.residual_cents)] : [])]));
    rows.push([], ['Meistgenutzt', 'Kategorie', 'Ausleihen', 'Tage draußen', 'Auslastung %']);
    d.top.forEach(x => rows.push([x.name, x.cat, x.moves, String(x.out).replace('.', ','), Math.round(x.util * 100)]));
    rows.push([], ['Ladenhüter', 'Kategorie', 'Angelegt']); d.idle.forEach(x => rows.push([x.name, x.cat, x.since]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(q).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = await exportName({ scope: 'report-bestand', art: `Report Bestand ${d.from} bis ${d.to}`, ext: 'csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return { show };
})();
