// Einstellungen für „Kabel schätzen“ im Beleg (Belege-Einstellungen → Allgemein).
const CableCfg = (() => {
  async function mount(el) {
    let cab; try { cab = await api.get('/api/assets/cable-cfg'); } catch (e) { return; }
    const eu = (c) => (c / 100).toFixed(2).replace('.', ','), n = (v) => parseFloat(String(v).replace(',', '.')) || 0;
    el.innerHTML = `<section class="card"><div class="card-header"><h2 class="card-title"><i data-icon="cable"></i> Kabel in Angeboten</h2></div>
      <p class="form-hint" style="margin-bottom:10px">Der Button „Kabel schätzen“ im Beleg fügt die Position „Kabel &amp; Kleinmaterial (geschätzt)“ ein. Automatisch: Meter aus dem Lageplan des Projekts mal Satz, ohne Plan Prozent der Gerätemiete. Die Position bleibt frei änderbar.</p>
      <div class="form-grid">
        <div class="form-group"><label class="form-label">Berechnung</label><select class="form-input" id="cb-mode">${[['auto', 'Automatisch (Plan, sonst Prozent)'], ['plan', 'Nur Plan'], ['pct', 'Nur Prozent'], ['flat', 'Pauschale']].map(([k, l]) => `<option value="${k}"${cab.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Prozent der Gerätemiete</label><input class="form-input" id="cb-pct" inputmode="decimal" value="${cab.pct}"></div>
        <div class="form-group"><label class="form-label">Pauschale (€)</label><input class="form-input" id="cb-flat" inputmode="decimal" value="${eu(cab.flat_cents)}"></div>
      </div>
      <div class="form-label" style="margin-top:12px">Satz je Meter (€, Verkaufspreis inkl. Marge)</div>
      <div class="form-grid">${Object.entries(cab.types).map(([k, t]) => `<div class="form-group"><label class="form-label">${esc(t)}</label><input class="form-input" data-cb="${k}" inputmode="decimal" value="${eu(cab.rates[k])}"></div>`).join('')}</div>
      <div class="modal-footer" style="padding:0;margin-top:16px;border:none"><button class="btn btn-primary" id="cb-save">Speichern</button></div></section>`;
    if (window.hydrateIcons) hydrateIcons(el);
    el.querySelector('#cb-save').addEventListener('click', async () => {
      const rates = {}; el.querySelectorAll('[data-cb]').forEach(i => { rates[i.dataset.cb] = Math.round(n(i.value) * 100); });
      try { await api.put('/api/assets/cable-cfg', { mode: el.querySelector('#cb-mode').value, pct: n(el.querySelector('#cb-pct').value), flat_cents: Math.round(n(el.querySelector('#cb-flat').value) * 100), rates }); showToast('Gespeichert', 'success'); } catch (e) { showToast(e.message, 'error'); }
    });
  }
  return { mount };
})();
