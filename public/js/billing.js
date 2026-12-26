// ═══════════════════════════════════════════════════════════════════════════════
// TechWaWi – Hilfsfunktionen für das Rechnungsmodul (Frontend)
// Rechnet exakt wie der Server (billing/core.js), damit die Vorschau stimmt.
// ═══════════════════════════════════════════════════════════════════════════════

const Billing = (() => {
  const TYPE_LABEL = { offer: 'Angebot', order: 'Auftragsbestätigung', invoice: 'Rechnung', cancellation: 'Stornorechnung' };
  const TYPE_SHORT = { offer: 'Angebot', order: 'Auftrag', invoice: 'Rechnung', cancellation: 'Storno' };
  const STATE_LABEL = {
    draft: 'Entwurf', open: 'Offen', partial: 'Teilbezahlt', overdue: 'Überfällig', partial_overdue: 'Teilbezahlt · überfällig',
    paid: 'Bezahlt', cancelled: 'Storniert', final: 'Festgeschrieben', accepted: 'Angenommen', declined: 'Abgelehnt',
    expired: 'Abgelaufen', invoiced: 'Berechnet'
  };

  function roundHalfUp(x) {
    const v = Math.round(x * 1e6) / 1e6;
    return Math.sign(v) * Math.round(Math.abs(v));
  }

  function parseEuro(input) {
    if (input === null || input === undefined || input === '') return null;
    if (typeof input === 'number') return Number.isFinite(input) ? roundHalfUp(input * 100) : null;
    let s = String(input).trim().replace(/[€\s]/g, '');
    if (!s) return null;
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? roundHalfUp(n * 100) : null;
  }

  function parseNum(input, def = 0) {
    if (input === null || input === undefined || input === '') return def;
    const n = Number(String(input).replace(/\s/g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : def;
  }

  function money(cents, withSymbol = true) {
    if (cents === null || cents === undefined || cents === '') return '';
    const neg = cents < 0;
    const abs = Math.abs(Math.trunc(cents));
    const euros = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${neg ? '−' : ''}${euros},${String(abs % 100).padStart(2, '0')}${withSymbol ? ' €' : ''}`;
  }

  // Für Eingabefelder: 1234,5 statt 1.234,50 €
  function moneyInput(cents) {
    if (cents === null || cents === undefined) return '';
    const neg = cents < 0, abs = Math.abs(cents);
    return `${neg ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
  }

  function compactMoney(cents) {
    const e = cents / 100;
    if (Math.abs(e) >= 1e6) return `${(e / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mio. €`;
    if (Math.abs(e) >= 1e4) return `${(e / 1e3).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Tsd. €`;
    return money(cents);
  }

  function num(n, max = 2) {
    if (n === null || n === undefined || n === '') return '';
    return Number(n).toLocaleString('de-DE', { maximumFractionDigits: max });
  }

  function computeLine(l, taxMode) {
    if (l.kind === 'text') return { ...l, total_cents: 0 };
    const disc = Math.min(100, Math.max(0, Number(l.discount_pct) || 0));
    const total = roundHalfUp((Number(l.quantity) || 0) * (Number(l.factor) || 1) * (Number(l.unit_price_cents) || 0) * (1 - disc / 100));
    return { ...l, total_cents: total, tax_rate: taxMode === 'kleinunternehmer' ? 0 : Number(l.tax_rate) || 0 };
  }

  function computeTotals(lines, taxMode, discountPct) {
    const disc = Math.min(100, Math.max(0, Number(discountPct) || 0));
    const groups = new Map();
    lines.forEach(l => {
      if (l.kind === 'text') return;
      const rate = taxMode === 'kleinunternehmer' ? 0 : Number(l.tax_rate) || 0;
      groups.set(rate, (groups.get(rate) || 0) + l.total_cents);
    });
    const breakdown = [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([rate, sum]) => {
      const discount = roundHalfUp(sum * disc / 100);
      const net = sum - discount;
      return { rate, lines_cents: sum, discount_cents: discount, net_cents: net, tax_cents: taxMode === 'kleinunternehmer' ? 0 : roundHalfUp(net * rate / 100) };
    });
    const net = breakdown.reduce((s, g) => s + g.net_cents, 0);
    const tax = breakdown.reduce((s, g) => s + g.tax_cents, 0);
    const linesSum = breakdown.reduce((s, g) => s + g.lines_cents, 0);
    return { lines_cents: linesSum, discount_cents: linesSum - net, net_cents: net, tax_cents: tax, gross_cents: net + tax, breakdown };
  }

  const packsOf = lines => [...new Set(lines.filter(l => String(l.choice || '').startsWith('pack:')).map(l => l.choice.slice(5)))];
  const pickLines = (lines, pick) => { const p = pick ? pick.pack : packsOf(lines)[0], o = new Set((pick && pick.opts) || []); return lines.filter(l => !l.choice || (l.choice === 'opt' ? o.has(l.id) : l.choice === 'pack:' + p)); };

  function stateBadge(state) {
    return `<span class="state state-${esc(state)}">${esc(STATE_LABEL[state] || state)}</span>`;
  }

  function customerName(c) {
    if (!c) return '';
    const person = [c.first_name, c.last_name].filter(Boolean).join(' ');
    return c.kind === 'privat' ? (person || c.company || '') : (c.company || person || '');
  }

  function dateDE(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? `${m[3]}.${m[2]}.${m[1]}` : '–';
  }

  function periodDE(from, to) {
    if (!from) return '';
    return !to || to === from ? dateDE(from) : `${dateDE(from)} – ${dateDE(to)}`;
  }

  function today() { return new Date().toLocaleDateString('sv-SE'); }

  function rentalDays(from, to) {
    const p = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
    const a = p(from), b = p(to || from);
    if (a === null || b === null || b < a) return null;
    return Math.round((b - a) / 86400000) + 1;
  }

  // Pfade zu geschützten Dateien (ohne Token in der Adresse – seit 3.1)
  function pdfPath(docId, download) {
    return `/api/billing/documents/${encodeURIComponent(docId)}/pdf${download ? '?download=1' : ''}`;
  }

  function filenameFrom(res, fallback) {
    const d = res.headers.get('Content-Disposition') || '';
    const star = /filename\*=UTF-8''([^;]+)/i.exec(d);
    if (star) { try { return decodeURIComponent(star[1]); } catch (e) {} }
    const plain = /filename="?([^";]+)"?/i.exec(d);
    return plain ? plain[1] : fallback;
  }

  // Holt eine geschützte Datei mit Anmeldung (Header) und öffnet sie im neuen Tab
  // bzw. lädt sie herunter. targetWindow: vorher synchron geöffnetes Fenster
  // (sonst blockiert der Browser das Pop-up).
  async function openFile(path, opts = {}) {
    const win = opts.download ? null : (opts.targetWindow || window.open('about:blank', '_blank'));
    try {
      const r = await fetch(path, { headers: { ...getAuthHeader() } });
      if (r.status === 401) { if (win) win.close(); const j = await r.json().catch(() => ({})); redirectToLogin(j.reason); return false; }
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `Fehler ${r.status}`); }
      const blob = await r.blob();
      const href = URL.createObjectURL(blob);
      if (win) win.location.href = href;
      else {
        const a = document.createElement('a');
        a.href = href; a.download = filenameFrom(r, opts.name || 'Datei');
        document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(href), 120000);
      return true;
    } catch (e) {
      if (win) win.close();
      showToast(e.message, 'error', 6000);
      return false;
    }
  }

  function openPdf(docId, download) { return openFile(pdfPath(docId, download), { download, name: 'Beleg.pdf' }); }

  // Bild (z. B. Logo) mit Anmeldung laden und als blob:-Adresse in ein <img> setzen
  async function loadImage(img, path) {
    try {
      const r = await fetch(path, { headers: { ...getAuthHeader() } });
      if (!r.ok) return;
      img.src = URL.createObjectURL(await r.blob());
    } catch (e) {}
  }

  // Kleines Dropdown-Menü (schließt bei Klick außerhalb / Escape)
  function bindMenu(button, menu) {
    const close = () => { menu.classList.remove('open'); button.setAttribute('aria-expanded', 'false'); };
    button.setAttribute('aria-haspopup', 'menu');
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !menu.classList.contains('open');
      document.querySelectorAll('.menu.open').forEach(m => m.classList.remove('open'));
      menu.classList.toggle('open', open);
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.addEventListener('click', () => close());
    document.addEventListener('click', (e) => { if (!menu.contains(e.target) && e.target !== button) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  async function ensureAccess() {
    try {
      const me = await api.get('/api/billing/me');
      if (!me.can_invoice) {
        document.querySelector('main').innerHTML = `
          <div class="empty-state" style="margin-top:60px">
            <div class="empty-icon"><i data-icon="lock"></i></div>
            <div class="empty-title">Kein Zugriff auf Rechnungen</div>
            <div class="empty-text">Ein Admin kann dir unter Einstellungen → Nutzer das Recht „Darf Rechnungen schreiben“ geben.</div>
            <a class="btn btn-secondary" href="/index.html">Zur Übersicht</a>
          </div>`;
        return null;
      }
      if (!me.pdf_available && !document.getElementById('pdf-missing')) {
        const topbar = document.querySelector('main .topbar');
        if (topbar) topbar.insertAdjacentHTML('afterend', `<div class="notice notice-warning" id="pdf-missing" style="margin-bottom:16px">
          <div class="notice-title">PDF-Erzeugung noch nicht verfügbar</div>
          <div class="notice-text">Die PDF-Komponente wurde beim Update nicht installiert (keine Internetverbindung beim „npm install“?). Belege können angelegt, aber noch nicht festgeschrieben werden. Bitte im Programmordner auf dem Server einmal <span class="mono">npm install</span> ausführen und neu starten.</div>
        </div>`);
      }
      return me;
    } catch (e) { showToast(e.message, 'error'); return null; }
  }

  // ─── Kunden-Editor (Modal, wird bei Bedarf erzeugt) ──────────────────────
  // onSaved(customer) wird nach erfolgreichem Speichern aufgerufen.
  function openCustomerEditor(c, onSaved) {
    c = c || { kind: 'firma', country: 'Deutschland' };
    let el = document.getElementById('cust-editor');
    if (!el) {
      el = document.createElement('div');
      el.className = 'modal-overlay';
      el.id = 'cust-editor';
      // Kein Schließen per Klick neben das Fenster – sonst gehen eingetippte Kundendaten verloren (nur „Abbrechen“ / ×)
      document.body.appendChild(el);
    }
    const v = (k) => esc(c[k] === null || c[k] === undefined ? '' : c[k]);
    el.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" style="max-width:640px">
        <div class="modal-header">
          <div class="modal-title">${c.id ? `Kunde ${esc(c.number || '')} bearbeiten` : 'Neuer Kunde'}</div>
          <button class="modal-close" aria-label="Schließen" data-close>×</button>
        </div>
        <form class="modal-form" novalidate>
          <div class="form-group" style="max-width:240px"><label class="form-label">Kundennummer</label><input class="form-input" name="number" value="${v('number')}" maxlength="30" placeholder="automatisch" /></div>
          <div class="segmented" data-kind style="align-self:flex-start">
            <button type="button" class="segmented-item ${c.kind !== 'privat' ? 'active' : ''}" data-k="firma">Firma / Verein</button>
            <button type="button" class="segmented-item ${c.kind === 'privat' ? 'active' : ''}" data-k="privat">Privatperson</button>
          </div>
          <div class="form-group" data-firm><label class="form-label">Firma / Verein *</label><input class="form-input" name="company" value="${v('company')}" /></div>
          <div class="form-grid" style="grid-template-columns:110px 1fr 1fr">
            <div class="form-group"><label class="form-label">Anrede</label>
              <select class="form-select" name="salutation">${['', 'Frau', 'Herr', 'Divers'].map(o => `<option ${String(c.salutation || '') === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
            <div class="form-group"><label class="form-label">Vorname</label><input class="form-input" name="first_name" value="${v('first_name')}" /></div>
            <div class="form-group"><label class="form-label">Nachname <span data-req></span></label><input class="form-input" name="last_name" value="${v('last_name')}" /></div>
          </div>
          <div class="form-group" data-firm><label class="form-label">Ansprechpartner</label><input class="form-input" name="contact_person" value="${v('contact_person')}" placeholder="falls abweichend" /></div>
          <div class="form-group"><label class="form-label">Straße und Hausnummer</label><input class="form-input" name="street" value="${v('street')}" /></div>
          <div class="form-grid" style="grid-template-columns:110px 1fr 1fr">
            <div class="form-group"><label class="form-label">PLZ</label><input class="form-input" name="zip" value="${v('zip')}" inputmode="numeric" /></div>
            <div class="form-group"><label class="form-label">Ort</label><input class="form-input" name="city" value="${v('city')}" /></div>
            <div class="form-group"><label class="form-label">Land</label><input class="form-input" name="country" value="${v('country')}" /></div>
          </div>
          <div class="form-grid">
            <div class="form-group"><label class="form-label">E-Mail</label><input class="form-input" type="email" name="email" value="${v('email')}" /></div>
            <div class="form-group"><label class="form-label">Telefon</label><input class="form-input" type="tel" name="phone" value="${v('phone')}" /></div>
          </div>
          <details ${c.vat_id || c.buyer_reference || c.payment_terms_days || c.discount_pct || c.delivery_address ? 'open' : ''}>
            <summary class="form-label" style="cursor:pointer;margin-bottom:10px">Rechnungsdetails</summary>
            <div class="form-grid">
              <div class="form-group" data-firm><label class="form-label">USt-IdNr.</label><input class="form-input" name="vat_id" value="${v('vat_id')}" placeholder="DE123456789" /></div>
              <div class="form-group" data-firm><label class="form-label">Bestellnummer / Leitweg-ID</label><input class="form-input" name="buyer_reference" value="${v('buyer_reference')}" /></div>
              <div class="form-group"><label class="form-label">Zahlungsziel (Tage)</label><input class="form-input" name="payment_terms_days" value="${v('payment_terms_days')}" inputmode="numeric" placeholder="Standard" /></div>
              <div class="form-group"><label class="form-label">Stammrabatt (%)</label><input class="form-input" name="discount_pct" value="${c.discount_pct ? esc(num(c.discount_pct)) : ''}" inputmode="decimal" placeholder="0" /></div>
            </div>
            <div class="form-group" style="margin-top:12px"><label class="form-label">Abweichende Liefer-/Veranstaltungsadresse</label><textarea class="form-textarea" name="delivery_address" rows="2">${v('delivery_address')}</textarea></div>
          </details>
          <div class="form-group"><label class="form-label">Notizen</label><textarea class="form-textarea" name="notes" rows="2">${v('notes')}</textarea></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-close>Abbrechen</button>
            <button type="submit" class="btn btn-primary">${c.id ? 'Speichern' : 'Kunde anlegen'}</button>
          </div>
        </form>
      </div>`;
    let kind = c.kind === 'privat' ? 'privat' : 'firma';
    const applyKind = () => {
      el.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('active', b.dataset.k === kind));
      el.querySelectorAll('[data-firm]').forEach(x => { x.style.display = kind === 'firma' ? '' : 'none'; });
      el.querySelector('[data-req]').textContent = kind === 'privat' ? '*' : '';
    };
    el.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { kind = b.dataset.k; applyKind(); }));
    el.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => el.classList.remove('open')));
    applyKind();
    el.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = { kind };
      el.querySelectorAll('[name]').forEach(i => { data[i.name] = i.value.trim(); });
      if (kind === 'privat') { data.company = ''; }
      try {
        const saved = c.id ? await api.put(`/api/billing/customers/${encodeURIComponent(c.id)}`, data) : await api.post('/api/billing/customers', data);
        el.classList.remove('open');
        showToast(c.id ? 'Kunde gespeichert' : `Kunde ${saved.number} angelegt`, 'success');
        if (onSaved) onSaved(saved);
      } catch (err) { showToast(err.message, 'error'); }
    });
    el.classList.add('open');
    if (typeof hydrateIcons === 'function') hydrateIcons(el);
    setTimeout(() => { const f = el.querySelector(kind === 'firma' ? '[name="company"]' : '[name="first_name"]'); if (f) f.focus(); }, 60);
  }

  return { openCustomerEditor, TYPE_LABEL, TYPE_SHORT, STATE_LABEL, roundHalfUp, parseEuro, parseNum, money, moneyInput, compactMoney, num, computeLine, computeTotals, packsOf, pickLines, stateBadge, customerName, dateDE, periodDE, today, rentalDays, pdfPath, openFile, openPdf, loadImage, bindMenu, ensureAccess };
})();


// Grund bei verlorenem Angebot (seit 3.411.18)
function askLost(reasons = ['Zu teuer', 'Anderer Anbieter', 'Termin passt nicht', 'Veranstaltung abgesagt', 'Keine Antwort', 'Sonstiges']) {
  return new Promise(resolve => {
    const { m, close } = overlayModal(`<div class="modal-header"><div class="modal-title">Woran lag es?</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div><div style="display:grid;gap:8px">${reasons.map(r => `<button type="button" class="btn btn-secondary" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div>`);
    let v = null; m.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { v = b.dataset.r; close(); resolve(v); }));
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) resolve(v); });
    const key = e => { if (e.key === 'Escape') { document.removeEventListener('keydown', key); resolve(v); } }; document.addEventListener('keydown', key);
  });
}
