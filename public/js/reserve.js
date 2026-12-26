/* Vormerken direkt am Artikel / Case (ohne Projekt). Nutzt die Vormerkungen aus dem Kalender. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fd = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
  const range = r => !r.start_date ? 'Zeitraum offen' : (r.end_date && r.end_date !== r.start_date ? fd(r.start_date) + ' – ' + fd(r.end_date) : fd(r.start_date));
  window.openReserve = function (target, done) {
    const ov = document.createElement('div'); ov.className = 'modal-overlay open';
    ov.innerHTML = `<div class="modal"><div class="modal-header"><div class="modal-title">Vormerken · ${esc(target.name)}</div><button class="modal-close" type="button" data-x>×</button></div>
      <form class="modal-form"><div class="form-group"><label class="form-label" for="rv-t">Zweck *</label><input class="form-input" id="rv-t" required placeholder="z. B. Dreh, Messe, Kunde …" /></div>
      <div class="form-grid"><div class="form-group"><label class="form-label" for="rv-s">Von</label><input type="date" class="form-input" id="rv-s" /></div><div class="form-group"><label class="form-label" for="rv-e">Bis</label><input type="date" class="form-input" id="rv-e" /></div></div>
      ${target.bulk ? `<div class="form-grid"><div class="form-group"><label class="form-label" for="rv-q">Menge</label><input type="number" inputmode="numeric" min="1" class="form-input" id="rv-q" value="1" /></div><div class="form-group" id="rv-lg" hidden><label class="form-label" for="rv-l">Aus Lager</label><select class="form-input" id="rv-l"><option value="">Egal</option></select></div></div>` : ''}
      <div class="form-group"><label class="form-label" for="rv-n">Notiz</label><input class="form-input" id="rv-n" placeholder="Optional" /></div>
      <div class="modal-footer"><button type="button" class="btn btn-secondary" data-x>Abbrechen</button><button class="btn btn-primary">Vormerken</button></div></form></div>`;
    document.body.appendChild(ov); const q = s => ov.querySelector(s), close = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov || e.target.hasAttribute('data-x')) close(); });
    if (target.bulk && target.item_id) api.get('/api/items/' + encodeURIComponent(target.item_id) + '/bulk').then(d => { if (d.locations && d.locations.length > 1) { q('#rv-l').innerHTML += d.locations.map(l => `<option value="${esc(l.location_id)}">${esc(l.name)} (${l.available} frei)</option>`).join(''); q('#rv-lg').hidden = false; } }).catch(() => {});
    setTimeout(() => q('#rv-t').focus(), 30);
    q('form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const r = await api.post('/api/reservations', { title: q('#rv-t').value, item_id: target.item_id || null, case_id: target.case_id || null, start_date: q('#rv-s').value, end_date: q('#rv-e').value, notes: q('#rv-n').value, qty: q('#rv-q') ? q('#rv-q').value : undefined, location_id: q('#rv-l') && q('#rv-l').value ? q('#rv-l').value : undefined });
        close();
        if (r.conflicts && r.conflicts.length) { const c = r.conflicts[0]; showToast(`Vorgemerkt – Achtung: überschneidet sich mit „${c.title}“ (${fd(c.start_date)}–${fd(c.end_date)}${c.user_name ? ', ' + c.user_name : ''})`, 'warning', 7000); }
        else showToast('Vormerkung eingetragen', 'success');
        done && done();
      } catch (err) { showToast(err.message, 'error'); }
    });
  };
  // Liste der Vormerkungen dieses Artikels/Cases in ein Element zeichnen (nur wenn welche bestehen)
  window.drawReservations = async function (el, kind, id, done) {
    if (!el) return;
    try {
      const today = new Date().toISOString().slice(0, 10), all = (await api.get('/api/reservations?' + kind + '_id=' + encodeURIComponent(id) + '&from=' + today)).reservations || [];
      const mine = all.filter(r => r[kind + '_id'] === id && (!r.end_date || r.end_date >= today));
      el.innerHTML = mine.length ? `<div class="card" style="margin-bottom:20px"><div class="section-title" style="margin-bottom:8px">Vormerkungen</div>${mine.map(r => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--border)"><div style="flex:1;min-width:0"><b>${r.qty > 1 ? r.qty + "× " : ""}${esc(r.title)}</b><div class="muted" style="font-size:12.5px">${range(r)}${r.user_name ? ' · ' + esc(r.user_name) : ''}${r.notes ? ' · ' + esc(r.notes) : ''}</div></div><button class="btn btn-ghost btn-sm" data-rid="${esc(r.id)}" aria-label="Vormerkung löschen">×</button></div>`).join('')}</div>` : '';
      el.querySelectorAll('[data-rid]').forEach(b => b.addEventListener('click', async () => { if (!await askConfirm('Vormerkung löschen?')) return; try { await api.del('/api/reservations/' + encodeURIComponent(b.dataset.rid)); drawReservations(el, kind, id, done); } catch (e) { showToast(e.message, 'error'); } }));
    } catch (e) { el.innerHTML = ''; }
  };
})();
