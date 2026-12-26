// TechWaWi – Merkliste (Einkauf & Wünsche) als Übersichts-Karte (seit 3.99)
const DS = (() => {
  let items = [];
  const LIMIT = 12;
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'Link'; } };
  const PRIO = { need: 'Brauchen', nice: 'Wär schön' };
  const row = (r) => `<li class="ds-row${r.done ? ' done' : ''}" data-id="${esc(r.id)}">
    <button type="button" class="ds-chk" data-ds="done" aria-label="${r.done ? 'Wieder offen' : 'Abhaken'}">${r.done ? icon('check') : ''}</button>
    <div class="ds-t"><span class="ds-name">${r.qty > 1 ? `<b>${r.qty}×</b> ` : ''}${esc(r.text)}</span>
      ${r.done ? `<span class="ds-sub">${esc(r.done_name || '')} hat's besorgt</span>` : `<button type="button" class="ds-prio ${r.prio}" data-ds="prio" title="Dringlichkeit ändern">${PRIO[r.prio] || PRIO.need}</button>${r.created_name ? `<span class="ds-sub">${esc(r.created_name)}</span>` : ''}`}</div>
    ${r.url ? `<a class="ds-link" href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.url)}" aria-label="Link öffnen">${icon('external')}<span>${esc(host(r.url))}</span></a>` : ''}
    <button type="button" class="ds-del" data-ds="del" aria-label="Löschen">×</button></li>`;
  function inner(all) {
    const open = items.filter(r => !r.done), done = items.filter(r => r.done);
    const shown = all ? open : open.slice(0, LIMIT);
    return `<form class="ds-add" data-ds-form autocomplete="off"><input class="form-input" name="t" placeholder="Was fehlt? Z. B. „2x Gaffer schwarz“ oder Link einfügen" aria-label="Neuer Eintrag" /><button class="btn btn-primary btn-sm" type="submit" aria-label="Hinzufügen">${icon('plus')}</button></form>
      ${open.length ? `<ul class="ds-list">${shown.map(row).join('')}</ul>` : '<div class="empty-inline">Nichts auf der Liste – alles da.</div>'}
      ${!all && open.length > LIMIT ? `<button type="button" class="btn btn-ghost btn-sm ds-more" data-ds="all">+ ${open.length - LIMIT} weitere anzeigen</button>` : ''}
      ${done.length ? `<details class="ds-done"${all ? ' open' : ''}><summary>Erledigt (${done.length})</summary><ul class="ds-list">${done.map(row).join('')}</ul></details>` : ''}`;
  }
  function render(d) { items = Array.isArray(d.shop) ? d.shop : []; return `<div class="ds-root">${inner(false)}</div>`; }
  const paint = () => document.querySelectorAll('.ds-root').forEach(el => { const all = el.dataset.all === '1'; const keep = el.querySelector('input[name=t]'); const v = keep ? keep.value : ''; el.innerHTML = inner(all); const n = el.querySelector('input[name=t]'); if (n && v) n.value = v; });
  async function refresh() { try { items = await api.get('/api/cables/shopping'); } catch (e) {} paint(); }
  // „2x Gaffer“, „3 Kabelbinder“ und eingefügte Links erkennen
  function parse(raw) {
    let t = raw.trim(), url = '', qty = 1;
    const m = t.match(/https?:\/\/\S+/i); if (m) { url = m[0]; t = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).trim(); }
    const q = t.match(/^(\d{1,3})\s*[x×]?\s+(.+)$/i); if (q) { qty = +q[1]; t = q[2]; }
    if (!t && url) t = host(url);
    return { text: t, qty, url };
  }
  async function add(raw) {
    const b = parse(raw); if (!b.text) return;
    try { await api.post('/api/cables/shopping', b); await refresh(); } catch (e) { showToast(e.message, 'error'); }
  }
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-ds-form]'); if (!f) return; e.preventDefault();
    const i = f.querySelector('input[name=t]'), v = i.value; i.value = ''; add(v).then(() => { const n = document.querySelector('.ds-root input[name=t]'); if (n && !document.querySelector('.modal-overlay.open')) n.focus(); });
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ds]'); if (!b) return;
    const li = b.closest('.ds-row'), id = li && li.dataset.id, r = items.find(x => x.id === id);
    try {
      if (b.dataset.ds === 'done' && r) { await api.put('/api/cables/shopping/' + id, { done: !r.done }); await refresh(); }
      else if (b.dataset.ds === 'prio' && r) { await api.put('/api/cables/shopping/' + id, { prio: r.prio === 'nice' ? 'need' : 'nice' }); await refresh(); }
      else if (b.dataset.ds === 'del' && r) { await api.del('/api/cables/shopping/' + id); await refresh(); }
      else if (b.dataset.ds === 'all') {
        const { m } = overlayModal(`<div class="modal-header"><div class="modal-title">Merkliste</div><button class="modal-close" data-close aria-label="Schließen">×</button></div><div class="ds-root" data-all="1">${inner(true)}</div>`);
        m.querySelector('.modal').style.maxWidth = '560px';
      }
    } catch (err) { showToast(err.message, 'error'); }
  });
  // Aus anderen Seiten (z. B. Kabel): schnell etwas auf die Liste setzen
  async function quickAdd(text, qty) { await api.post('/api/cables/shopping', { text, qty: qty || 1 }); }
  return { render, quickAdd, refresh };
})();
