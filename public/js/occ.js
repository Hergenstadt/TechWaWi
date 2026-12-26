// Belegung / Zeitleiste für ein Gerät (Exemplar oder ganzes Produkt)
const Occ = (() => {
  const S = {};
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  function render(id) {
    const el = document.getElementById(id), st = S[id];
    if (!el || !st || !st.data) return;
    const occData = st.data, occRange = st.range;
    const DAY = 864e5, t0 = new Date(occData.today + 'T00:00:00').getTime();
    const start = t0 - 7 * DAY * (occRange > 60 ? 1 : 0.5), end = t0 + occRange * DAY, span = end - start;
    const ts = x => new Date(x + 'T00:00:00').getTime();
    const bars = occData.bars.filter(b => ts(b.end) + DAY > start && ts(b.start) < end);
    const hasAny = occData.bars.length > 0;
    // Spuren verteilen
    const lanes = [];
    bars.forEach(b => {
      const wDays = Math.max(1, (ts(b.end) - ts(b.start)) / DAY + 1);
      b.out = wDays / occRange < 0.22;   // kurzer Balken: Beschriftung rechts daneben
      const need = b.out ? Math.min(b.label.length, 22) * 6.5 / Math.max(240, el.clientWidth - 44) * occRange : 0;
      let l = lanes.findIndex(last => last < ts(b.start));
      if (l < 0) { l = lanes.length; lanes.push(0); }
      lanes[l] = ts(b.end) + (need + 2) * DAY; b.lane = l;
    });
    const pct = x => Math.max(0, Math.min(100, (x - start) / span * 100));
    // Achse: Wochen bzw. Monate
    let ticks = '';
    if (occRange <= 90) {
      const first = new Date(start); first.setHours(0, 0, 0, 0); first.setDate(first.getDate() + ((8 - first.getDay()) % 7));
      const step = el.clientWidth < 420 ? 14 : 7;
      for (let x = first.getTime(); x < end; x += step * DAY) { const dd = new Date(x); ticks += `<span class="occ-tick" style="left:${pct(x)}%">${dd.getDate()}.${dd.getMonth() + 1}.</span>`; }
    } else {
      const f = new Date(start); f.setDate(1); f.setMonth(f.getMonth() + 1);
      for (let x = f.getTime(); x < end; f.setMonth(f.getMonth() + 1), x = f.getTime()) ticks += `<span class="occ-tick" style="left:${pct(x)}%">${f.toLocaleDateString('de-DE', { month: 'short' })}</span>`;
    }
    const nLanes = Math.max(1, lanes.length);
    const out = bars.find(b => b.type === 'out');
    const next = bars.filter(b => b.type !== 'out' && ts(b.start) > t0).sort((a, b) => a.start.localeCompare(b.start))[0];
    const now = bars.find(b => b.type !== 'out' && ts(b.start) <= t0 && ts(b.end) >= t0);
    const status = out ? 'Gerade ausgeliehen' : now ? 'Heute gebucht' : next ? `Frei bis ${formatDate(next.start)}` : 'Frei im gewählten Zeitraum';
    const conflict = bars.some(b => b.conflict);
    const typeName = { project: 'Projekt', reservation: 'Vormerkung', out: 'Ausgeliehen' };
    const barHtml = bars.map(b => {
      const l = pct(ts(b.start)), r = pct(ts(b.end) + DAY), w = Math.max(r - l, 0.8);
      const tip = `${typeName[b.type]}: ${b.label}${b.via ? ' (über ' + b.via + ')' : ''}${b.who ? ' · ' + b.who : ''} · ${formatDate(b.start)}${b.end !== b.start ? ' – ' + formatDate(b.end) : ''}`;
      const href = b.type === 'project' || (b.type === 'out' && b.id) ? `/project-detail.html?id=${encodeURIComponent(b.id)}` : (b.type === 'reservation' ? '/calendar.html' : '');
      return `<${href ? 'a href="' + href + '"' : 'div'} class="occ-bar occ-${b.type}${b.conflict ? ' occ-conflict' : ''}${b.out ? ' occ-short' : ''}" style="left:${l}%;width:${w}%;top:${b.lane * 26}px" title="${esc(tip)}"><span>${b.out ? '' : esc(b.label)}</span>${b.out ? `<em>${esc(b.label)}</em>` : ''}</${href ? 'a' : 'div'}>`;
    }).join('');
    const chip = (n, t) => `<button class="occ-chip${occRange === n ? ' on' : ''}" onclick="Occ.range('${id}', ${n})">${t}</button>`;
    el.innerHTML = `<div class="card occ" style="margin-bottom:20px">
      <div class="occ-head">
        <div><div class="section-title" style="margin:0">Belegung</div>
          <div class="occ-status">${esc(status)}${conflict ? ' · <span class="occ-warn">Überschneidung</span>' : ''}</div></div>
        <div class="occ-chips">${chip(42, '6 Wo.')}${chip(84, '12 Wo.')}${chip(182, '6 Mon.')}</div>
      </div>
      <div class="occ-plot" style="height:${nLanes * 26 + 20}px">
        <div class="occ-lanes" style="height:${nLanes * 26}px">${barHtml}${bars.length ? '' : '<div class="occ-none">Frei</div>'}<div class="occ-today" style="left:${pct(t0 + DAY / 2)}%"></div></div>
        <div class="occ-axis">${ticks}</div>
      </div>
    </div>`;
  }
  async function mount(id, ids) {
    const el = document.getElementById(id); if (!el) return;
    try {
      const all = await Promise.all((Array.isArray(ids) ? ids : [ids]).map(i => api.get(`/api/items/${i}/occupancy?from=${day(-7)}&to=${day(190)}`)));
      const map = new Map();
      all.forEach(d => d.bars.forEach(b => {
        const k = [b.type, b.id, b.start, b.end].join('|'), x = map.get(k);
        if (x) { x.n++; x.conflict = x.conflict || b.conflict; } else map.set(k, { ...b, n: 1 });
      }));
      const bars = [...map.values()].map(b => b.n > 1 ? { ...b, label: b.label + ' ×' + b.n } : b).sort((a, b) => a.start.localeCompare(b.start));
      S[id] = { data: { today: all[0].today, bars }, range: (S[id] && S[id].range) || 84 };
      render(id);
    } catch (e) { el.innerHTML = ''; }
  }
  function range(id, n) { S[id].range = n; render(id); }
  return { mount, range };
})();
