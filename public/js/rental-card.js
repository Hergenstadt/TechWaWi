// ═══════════════════════════════════════════════════════════════════════════════
// Karte „Vermietung“ für Artikel-, Produkt- und Case-Seiten (seit 3.0, neu gefasst in 3.373)
// Eine einzige Karte: Mietpreise, wie oft vermietet und ob sich der Artikel schon bezahlt gemacht hat.
// Keine Abschreibung, nur der grobe Blick „Mietumsatz im Verhältnis zur Anschaffung“.
// Bearbeitet wird in einem Dialog. Benötigt app.js und billing.js.
// ═══════════════════════════════════════════════════════════════════════════════
const RentalCard = (() => {
  const st = { data: null, asset: null, kind: null, id: null, el: null, loading: false };
  const allowed = () => getPerm('prices') >= 1;
  const canAsset = () => ['prices', 'billing-stats', 'documents', 'finances'].some(t => getPerm(t) >= 1);
  const canEdit = () => ['prices', 'items'].some(t => getPerm(t) >= 2);
  const M = (c) => (c ? Billing.money(c) : '<span class="muted">–</span>');
  const row = (k, v) => `<div class="info-row"><span class="info-key">${esc(k)}</span><span class="info-val">${v}</span></div>`;

  // Einspielstand: Basis ist der Anschaffungspreis, ohne den der Wiederbeschaffungswert
  function payback() {
    const d = st.data || {}, a = st.asset || {};
    if (st.kind === 'case') return null;
    const buy = a.purchase_cents || 0, basis = buy || d.replacement_cents || 0;
    if (!basis) return { none: true };
    const rev = a.revenue_cents != null ? a.revenue_cents : ((d.stats || {}).net_cents || 0), rentals = a.rentals || (d.stats || {}).rentals || 0;
    const left = Math.max(0, basis - rev), pct = Math.min(100, Math.round(rev / basis * 100));
    const perRental = rentals && rev > 0 ? rev / rentals : 0;
    let more = '';
    if (left > 0) {
      if (perRental) more = `Bei ${Billing.money(Math.round(perRental))} je Vermietung noch etwa ${Math.max(1, Math.ceil(left / perRental))} weitere.`;
      else if (d.price_day_cents) more = `Etwa ${Math.max(1, Math.ceil(left / d.price_day_cents))} Miettage zum Tagespreis.`;
    }
    return { basis, buy: !!buy, rev, left, pct, more, done: left === 0 };
  }

  function render() {
    const el = document.getElementById(st.el); if (!el) return;
    const d = st.data; if (!d) { el.innerHTML = ''; return; }
    const isCase = st.kind === 'case', s = d.stats || {}, a = st.asset, p = payback();
    const multi = d.unit_count > 1;
    const head = `<div class="rc-head"><div class="section-title">Vermietung</div>${canEdit() ? `<button class="btn btn-ghost btn-sm" onclick="RentalCard.edit()"><i data-icon="edit"></i> Bearbeiten</button>` : ''}</div>`;
    let body = '';
    if (p && p.none) {
      body += `<div class="rc-empty">Noch kein Anschaffungspreis. Trag ihn ein, dann siehst du hier, ob sich der Artikel schon gelohnt hat.${canEdit() ? ` <a href="#" onclick="RentalCard.edit();return false">Preis eintragen</a>` : ''}</div>`;
    } else if (p) {
      body += `<div class="rc-pay ${p.done ? 'ok' : ''}">
        <div class="rc-pay-t">${p.done ? 'Hat sich bezahlt gemacht' : 'Noch nicht eingespielt'}</div>
        <div class="rc-pay-v"><b>${Billing.money(p.rev)}</b> <span class="muted">von ${Billing.money(p.basis)} ${p.buy ? 'Anschaffung' : 'Wiederbeschaffung'}</span></div>
        <div class="meter" style="margin:8px 0 6px" title="${p.pct} % eingespielt"><span style="width:${p.pct}%"></span></div>
        <div class="rc-pay-s">${p.done ? (p.rev > p.basis ? `${Billing.money(p.rev - p.basis)} darüber.` : 'Genau eingespielt.') : `Es fehlen noch ${Billing.money(p.left)} (${p.pct} %). ${esc(p.more)}`}</div>
      </div>`;
    }
    body += `<div class="info-list">
      ${!isCase && d.units_rentable === 0 ? row('Status', 'nicht vermietbar') : ''}
      ${!isCase && multi && d.units_rentable > 0 && d.units_rentable < d.unit_count ? row('Vermietbar', `${d.units_rentable} von ${d.unit_count} Exemplaren`) : ''}
      ${row(isCase ? 'Pauschale / Tag' : 'Tagespreis', isCase && !d.price_day_cents ? `${M(d.content_day_cents)} <span class="muted">(Summe Inhalt)</span>` : M(d.price_day_cents))}
      ${d.price_weekend_cents ? row('Wochenende', M(d.price_weekend_cents)) : ''}
      ${d.price_week_cents ? row('Woche', M(d.price_week_cents)) : ''}
      ${row('Vermietet', s.rentals || (a && a.rentals) ? `${s.rentals || a.rentals}× <span class="muted">· ${Billing.money(s.net_cents || 0)} netto berechnet</span>` : '<span class="muted">noch nie</span>')}
      ${a && a.per_use_cents ? row('Anschaffung pro Einsatz', `${M(a.per_use_cents)}`) : ''}
    </div>${multi ? `<div class="form-hint" style="margin-top:8px">Preise gelten für alle ${d.unit_count} Exemplare dieses Produkts.</div>` : ''}`;
    el.innerHTML = `<div class="card rc">${head}${body}</div>`;
  }

  async function load() {
    if (st.loading) return; st.loading = true;
    try { st.data = await api.get(`/api/billing/prices/${st.kind}/${encodeURIComponent(st.id)}`); } catch (e) { st.data = null; }
    st.asset = null;
    if (st.kind === 'item' && canAsset()) { try { st.asset = await api.get('/api/assets/item/' + encodeURIComponent(st.id)); } catch (e) { st.asset = null; } }
    st.loading = false; render();
  }

  function edit() {
    const d = st.data, a = st.asset || {}, isCase = st.kind === 'case', withAsset = st.kind === 'item' && !!st.asset;
    const f = (k, label, ph, hint) => `<div class="form-group"><label class="form-label" for="rc-${k}">${label}</label><input class="form-input" id="rc-${k}" data-rk="${k}" inputmode="decimal" value="${esc(Billing.moneyInput(d[k]))}" placeholder="${esc(ph || '–')}">${hint ? `<div class="form-hint">${hint}</div>` : ''}</div>`;
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Vermietung bearbeiten</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <form class="modal-form" id="rc-form" style="display:flex;flex-direction:column;gap:6px">
        ${d.unit_count > 1 ? `<div class="form-hint">Gilt für alle ${d.unit_count} Exemplare dieses Produkts.</div>` : ''}
        <div class="rc-sec">Mietpreise (netto)</div>
        <div class="rc-grid">${f('price_day_cents', isCase ? 'Pauschale pro Tag (€)' : 'Tagespreis (€)', isCase ? 'Inhalt ' + Billing.moneyInput(d.content_day_cents) : '')}${f('price_weekend_cents', 'Wochenende (€)')}${f('price_week_cents', 'Woche (€)')}</div>
        ${isCase ? '' : `<div class="rc-sec">Wert</div>
        <div class="rc-grid">${f('replacement_cents', 'Wiederbeschaffung (€)', '', 'Neupreis heute')}
          ${withAsset ? `<div class="form-group"><label class="form-label" for="rc-buy">Anschaffungspreis netto (€)</label><input class="form-input" id="rc-buy" inputmode="decimal" value="${esc(Billing.moneyInput(a.purchase_cents))}" placeholder="–"><div class="form-hint">Damit rechnet die Karte den Einspielstand</div></div>` : ''}</div>`}
        <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Abbrechen</button><button type="submit" class="btn btn-primary">Speichern</button></div>
      </form>`);
    m.querySelector('.modal').style.maxWidth = '540px';
    m.querySelector('#rc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = { kind: st.kind, id: st.id }; let bad = false;
      m.querySelectorAll('[data-rk]').forEach(inp => {
        const v = inp.value.trim() === '' ? null : Billing.parseEuro(inp.value);
        if (inp.value.trim() !== '' && v === null) { bad = true; inp.style.borderColor = 'var(--red)'; } else inp.style.borderColor = '';
        u[inp.dataset.rk] = v;
      });
      const buyEl = m.querySelector('#rc-buy'); let buy = null;
      if (buyEl && buyEl.value.trim() !== '') { buy = Billing.parseEuro(buyEl.value); if (buy === null) { bad = true; buyEl.style.borderColor = 'var(--red)'; } }
      if (bad) return showToast('Bitte gültige Beträge eingeben.', 'error');
      try {
        await api.put('/api/billing/prices', { updates: [u] });
        if (buyEl) await api.put('/api/assets/item/' + encodeURIComponent(st.id), { purchase_cents: buy, purchase_date: a.purchase_date || null, life_years: a.life_years || null });
        close(); showToast('Gespeichert', 'success'); load();
      } catch (err) { showToast(err.message, 'error'); }
    });
    setTimeout(() => { const i = m.querySelector('#rc-price_day_cents'); if (i && matchMedia('(pointer:fine)').matches) i.focus(); }, 60);
  }

  if (!document.getElementById('rc-css')) {
    const c = document.createElement('style'); c.id = 'rc-css';
    c.textContent = `.rc-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; } .rc-head .btn { flex: none; }
      .rc-pay { background: var(--surface2); border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; }
      .rc-pay-t { font-size: 12px; font-weight: 600; color: var(--orange-text, #b45309); margin-bottom: 2px; } .rc-pay.ok .rc-pay-t { color: var(--green-text, #15803d); }
      .rc-pay-v { font-size: 15px; overflow-wrap: anywhere; } .rc-pay-s { font-size: 12.5px; color: var(--text-muted); line-height: 1.4; }
      .rc-empty { font-size: 13px; color: var(--text-muted); background: var(--surface2); border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; line-height: 1.45; }
      .rc-sec { font-size: 12px; font-weight: 600; color: var(--text-muted); margin: 8px 0 0; } .rc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
      .rc .info-row { gap: 12px; } .rc .info-val { text-align: right; overflow-wrap: anywhere; min-width: 0; }`;
    document.head.appendChild(c);
  }

  return {
    mount(elId, kind, id) {
      if (!allowed() && !canAsset()) return;
      const first = st.id !== id;
      Object.assign(st, { el: elId, kind, id });
      if (first || !st.data) load(); else render();
    },
    edit
  };
})();
