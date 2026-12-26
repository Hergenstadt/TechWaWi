// Schichtplan als Tabelle: je Tag Bereiche (Bar, Küche …) als Zeilen, Zeitfenster als Spalten, in den Feldern die Namen.
// Wird im Event-Bereich (bearbeitbar) und auf der geteilten Seite (nur lesen, druckbar) benutzt.
window.ShiftPlan = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dlong = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const slot = x => x.t_from ? x.t_from + (x.t_to ? '–' + x.t_to : '') : 'ganztägig';
  // shifts: [{id,name,day,t_from,t_to,place,need,people:[{name,group}]}]; opts.edit = true macht Felder anklickbar (shiftForm)
  function html(shifts, opts) {
    opts = opts || {};
    if (!shifts.length) return '<div class="sp-empty">Noch keine Schichten.</div>';
    const days = [...new Set(shifts.map(x => x.day || ''))].sort();
    return days.map(d => {
      const L = shifts.filter(x => (x.day || '') === d);
      const slots = [...new Set(L.map(slot))].sort((a, b) => (a === 'ganztägig' ? '' : a).localeCompare(b === 'ganztägig' ? '' : b));
      const names = [...new Set(L.slice().sort((a, b) => (a.t_from || '').localeCompare(b.t_from || '') || a.name.localeCompare(b.name, 'de')).map(x => x.name))];
      const place = n => (L.find(x => x.name === n && x.place) || {}).place || '';
      const cell = (n, sl) => {
        const c = L.filter(x => x.name === n && slot(x) === sl);
        if (!c.length) return '<td class="sp-none"></td>';
        return '<td>' + c.map(x => {
          const free = Math.max(0, (x.need || 0) - x.people.length);
          const chips = x.people.map(p => `<span class="sp-p${p.state === 'ask' ? ' sp-ask' : ''}"${p.state === 'ask' ? ' title="Antwort steht noch aus"' : p.state === 'yes' ? ' title="Hat zugesagt"' : ''}>${esc(p.name)}${p.state === 'ask' ? ' ?' : p.state === 'yes' ? ' ✓' : ''}</span>`).join('') + (free ? `<span class="sp-f">${free} frei</span>` : '') + (x.declined || []).map(p => `<span class="sp-no" title="Hat abgesagt">${esc(p.name)} abgesagt${p.note ? ': ' + esc(p.note) : ''}</span>`).join('');
          return `<div class="sp-c ${free ? 'sp-low' : ''}" ${opts.edit ? `role="button" tabindex="0" onclick="shiftForm('${x.id}')"` : ''}>${chips || '<span class="sp-f">leer</span>'}</div>`;
        }).join('') + '</td>';
      };
      return `<div class="sp-day">${d ? esc(dlong(d)) : 'Ohne Tag'}</div><div class="sp-wrap"><table class="sp-t"><thead><tr><th>Bereich</th>${slots.map(s => `<th>${esc(s)}${s !== 'ganztägig' ? ' Uhr' : ''}</th>`).join('')}</tr></thead><tbody>${names.map(n => `<tr><th>${esc(n)}${place(n) ? `<small>${esc(place(n))}</small>` : ''}</th>${slots.map(s => cell(n, s)).join('')}</tr>`).join('')}</tbody></table></div>`;
    }).join('');
  }
  const css = `.sp-ask{border:1px dashed currentColor;background:none!important;opacity:.85}.sp-no{display:block;font-size:12px;color:var(--red-text,#c00);margin-top:3px;overflow-wrap:anywhere}.sp-day{font-weight:700;font-size:15px;margin:18px 0 6px}.sp-wrap{overflow-x:auto}.sp-t{border-collapse:collapse;width:100%;font-size:14px}.sp-t th,.sp-t td{border:1px solid var(--border,#d2d2d7);padding:6px 8px;vertical-align:top;text-align:left}.sp-t thead th{background:var(--fill,#f5f5f7);white-space:nowrap}.sp-t tbody th{white-space:nowrap;background:var(--fill,#f5f5f7)}.sp-t tbody th small{display:block;font-weight:400;color:var(--text-muted,#6e6e73)}.sp-c{display:flex;flex-wrap:wrap;gap:4px;min-height:28px;border-radius:8px;padding:2px}.sp-c[role=button]{cursor:pointer}.sp-c[role=button]:hover{background:var(--fill,#f5f5f7)}.sp-p{background:#0a84ff1f;border-radius:999px;padding:3px 10px;white-space:nowrap}.sp-f{border:1px dashed #ff9f0a;color:#b36b00;border-radius:999px;padding:2px 9px;font-size:12.5px;white-space:nowrap}.sp-none{background:repeating-linear-gradient(45deg,transparent 0 6px,rgba(128,128,128,.08) 6px 12px)}.sp-empty{padding:14px 4px;color:var(--text-muted,#6e6e73)}`;
  return { html, css };
})();
