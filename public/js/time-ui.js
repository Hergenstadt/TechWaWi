// Zeiterfassung: gemeinsame Bausteine für die Projektkarte und die Seite „Zeiten“
const TimeUI = (() => {
  const pad = n => String(n).padStart(2, '0');
  const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const dur = m => (m == null ? '–' : `${Math.floor(m / 60)}:${pad(m % 60)}`);
  const hours = m => (Math.round(m / 6) / 10).toLocaleString('de-DE') + ' Std.';
  const dayLabel = d => `${DAYS[d.getDay()]}, ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
  const money = c => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const elapsed = e => Math.max(0, Math.floor((Date.now() - Date.parse(e.start_at)) / 60000));
  const cost = (e, rates) => (e.minutes != null && rates && rates[e.user_id] ? Math.round(e.minutes / 60 * rates[e.user_id]) : 0);
  const KINDS = ['Aufbau', 'Abbau', 'Show', 'Fahrt', 'Planung', 'Sonstiges'];
  const kindOpts = sel => KINDS.map(k => `<option ${k === sel ? 'selected' : ''}>${k}</option>`).join('');

  // Laufende Uhren live weiterzählen
  setInterval(() => {
    document.querySelectorAll('[data-tt-start]').forEach(el => { el.textContent = dur(elapsed({ start_at: el.dataset.ttStart })) + ' h'; });
  }, 15000);

  function row(e, o = {}) {
    const s = new Date(e.start_at), en = e.end_at ? new Date(e.end_at) : null;
    const mine = o.me && e.user_id === o.me.id;
    const editable = o.canAll || mine;
    const sub = [o.showProject ? esc(e.project_name || '') : '', o.showUser ? esc(e.user_name || '') : '', esc(e.kind), e.break_min ? `${e.break_min} Min. Pause` : '', e.note ? esc(e.note) : ''].filter(Boolean).join(' · ');
    return `<div class="tt-row" data-id="${esc(e.id)}">
      <div class="tt-time"><b>${hm(s)}${en ? ' – ' + hm(en) : ''}</b><span>${o.showDate ? dayLabel(s) : ''}</span></div>
      <div class="tt-main"><div class="tt-sub">${sub}</div></div>
      <div class="tt-dur">${e.running ? `<span class="tt-live" data-tt-start="${esc(e.start_at)}">${dur(elapsed(e))} h</span>` : dur(e.minutes) + ' h'}</div>
      ${editable ? `<div class="tt-act">${e.running ? '' : `<button class="btn btn-ghost btn-sm" data-tt-edit="${esc(e.id)}">Ändern</button>`}<button class="btn btn-ghost btn-sm" data-tt-del="${esc(e.id)}" aria-label="Löschen">×</button></div>` : '<div class="tt-act"></div>'}
    </div>`;
  }

  // Zeile anklicken → Eintrag finden; Aktionen verdrahten
  function wire(root, entries, o, reload) {
    root.querySelectorAll('[data-tt-edit]').forEach(b => b.addEventListener('click', () => {
      const e = entries.find(x => x.id === b.dataset.ttEdit);
      if (e) openEntry({ ...o, entry: e, onDone: reload });
    }));
    root.querySelectorAll('[data-tt-del]').forEach(b => b.addEventListener('click', async () => {
      if (!await askConfirm('Diesen Zeiteintrag löschen?')) return;
      try { await api.del('/api/time/entries/' + b.dataset.ttDel); reload(); } catch (err) { showToast(err.message, 'error'); }
    }));
  }

  // Eintrag nachtragen oder ändern
  async function openEntry(o) {
    const e = o.entry;
    const now = new Date();
    const s = e ? new Date(e.start_at) : new Date(now.getTime() - 3600000), en = e ? new Date(e.end_at) : now;
    let people = null;
    if (o.admin) { try { people = await api.get('/api/time/people'); } catch (x) {} }
    const projects = o.projects || [];
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">${e ? 'Zeit ändern' : 'Zeit nachtragen'}</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form">
        ${o.projectId || e ? '' : `<div class="form-group"><label class="form-label">Projekt</label><select class="form-select" id="tt-p">${projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>`}
        ${people && !e ? `<div class="form-group"><label class="form-label">Person</label><select class="form-select" id="tt-u">${people.map(p => `<option value="${esc(p.id)}" ${o.me && p.id === o.me.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>` : ''}
        <div class="form-group"><label class="form-label">Tätigkeit</label><select class="form-select" id="tt-k">${kindOpts(e ? e.kind : 'Aufbau')}</select></div>
        <div style="display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:8px">
          <div class="form-group"><label class="form-label">Datum</label><input class="form-input" type="date" id="tt-d" value="${dkey(s)}"></div>
          <div class="form-group"><label class="form-label">Von</label><input class="form-input" type="time" id="tt-s" value="${hm(s)}"></div>
          <div class="form-group"><label class="form-label">Bis</label><input class="form-input" type="time" id="tt-e" value="${hm(en)}"></div>
        </div>
        <div class="form-group"><label class="form-label">Pause (Minuten)</label><input class="form-input" type="number" min="0" step="5" id="tt-b" value="${e ? e.break_min || 0 : 0}" inputmode="numeric"></div>
        <div class="form-group"><label class="form-label">Notiz</label><input class="form-input" id="tt-n" maxlength="300" value="${esc(e && e.note || '')}"></div>
        <div class="form-hint" id="tt-sum" style="margin:0 0 12px"></div>
        <div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="tt-save">Speichern</button></div>
      </div>`);
    const $ = id => m.querySelector('#' + id);
    const times = () => {
      const start = new Date(`${$('tt-d').value}T${$('tt-s').value}`);
      let end = new Date(`${$('tt-d').value}T${$('tt-e').value}`);
      if (!isNaN(start) && !isNaN(end) && end <= start) end = new Date(end.getTime() + 86400000);   // über Mitternacht
      return { start, end };
    };
    const sum = () => {
      const { start, end } = times();
      if (isNaN(start) || isNaN(end)) { $('tt-sum').textContent = ''; return; }
      const mins = Math.round((end - start) / 60000) - (parseInt($('tt-b').value, 10) || 0);
      $('tt-sum').textContent = `Dauer: ${dur(Math.max(0, mins))} h${end.getDate() !== start.getDate() ? ' (über Mitternacht)' : ''}`;
    };
    m.querySelectorAll('input').forEach(i => i.addEventListener('input', sum)); sum();
    $('tt-save').addEventListener('click', async () => {
      const { start, end } = times();
      if (isNaN(start) || isNaN(end)) return showToast('Bitte Datum und Zeiten angeben.', 'error');
      const body = { kind: $('tt-k').value, start: start.toISOString(), end: end.toISOString(), break_min: parseInt($('tt-b').value, 10) || 0, note: $('tt-n').value.trim() };
      try {
        if (e) await api.put('/api/time/entries/' + e.id, body);
        else await api.post('/api/time/entries', { ...body, project_id: o.projectId || $('tt-p').value, user_id: $('tt-u') ? $('tt-u').value : undefined });
        close(); showToast('Gespeichert', 'success', 1800); if (o.onDone) o.onDone();
      } catch (err) { showToast(err.message, 'error'); }
    });
  }

  async function csv(entries, rates, name, ret) {
    const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const lines = [['Datum', 'Von', 'Bis', 'Person', 'Projekt', 'Tätigkeit', 'Pause (Min.)', 'Dauer (Std.)', 'Notiz'].concat(rates ? ['Kosten (EUR)'] : [])];
    [...entries].filter(e => e.end_at).sort((a, b) => a.start_at.localeCompare(b.start_at)).forEach(e => {
      const s = new Date(e.start_at), en = new Date(e.end_at);
      const r = [dkey(s), hm(s), hm(en), e.user_name, e.project_name || '', e.kind, e.break_min || 0, (e.minutes / 60).toFixed(2).replace('.', ','), e.note || ''];
      if (rates) r.push((cost(e, rates) / 100).toFixed(2).replace('.', ','));
      lines.push(r);
    });
    const blob = new Blob(['﻿' + lines.map(l => l.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const fn = await exportName({ art: name || 'Zeiten', ext: 'csv', scope: 'time' }, name || 'Zeiten');
    if (ret) return { blob, name: fn };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fn;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // Stundensätze (Admin)
  async function openRates(onDone) {
    let people;
    try { people = await api.get('/api/time/people'); } catch (e) { return showToast(e.message, 'error'); }
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Stundensätze</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form"><p class="form-hint" style="margin-top:0">Brutto-Kosten pro Stunde für die Auswertung. Nur Admins sehen die Beträge. Leer lassen = keine Kosten.</p>
      ${people.map(p => `<div class="form-group" style="display:flex;align-items:center;gap:10px"><label class="form-label" style="flex:1;margin:0">${esc(p.name)}</label><input class="form-input" style="max-width:120px" data-u="${esc(p.id)}" inputmode="decimal" placeholder="€ / Std." value="${p.rate_cents ? (p.rate_cents / 100).toString().replace('.', ',') : ''}"></div>`).join('')}
      <div class="modal-footer"><button class="btn btn-secondary" data-close>Abbrechen</button><button class="btn btn-primary" id="rt-save">Speichern</button></div></div>`);
    m.querySelector('#rt-save').addEventListener('click', async () => {
      const rates = {};
      m.querySelectorAll('[data-u]').forEach(i => { rates[i.dataset.u] = Math.round((parseFloat(String(i.value).replace(',', '.')) || 0) * 100); });
      try { await api.put('/api/time/rates', { rates }); close(); showToast('Gespeichert', 'success', 1800); if (onDone) onDone(); } catch (e) { showToast(e.message, 'error'); }
    });
  }

  return { pad, dkey, hm, dur, hours, dayLabel, money, elapsed, cost, KINDS, kindOpts, row, wire, openEntry, csv, openRates };
})();
