// Modul-Galerie ("Marketplace") und Abwählen mit Rückfrage – gemeinsam für Projektseite und Event-Seite
const ModulesUI = (() => {
  const IC = {
    equipment: '<path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z"/><path d="m4 7 8 4 8-4M12 11v10"/>',
    files: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    notes: '<path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>',
    links: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    time: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5M12 3v3"/>',
    maps: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 7 9 4Z"/><path d="M9 4v13M15 7v12.5"/>',
    studio: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/><path d="m9 16 1.5-1.5L15 10l1.5 1.5-4.5 4.5L9 17v-1Z"/>',
    plans: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z"/><path d="M9 4v13.5M15 6.5V20"/>',
    tuning: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7"/>',
    acoustics: '<path d="M4 9v6h3.5L12 19V5L7.5 9H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    export: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
    controlling: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    advancing: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>',
    contracts: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 17c1.2-2 2-2 3 0s1.8 1 3-1"/>',
    handover: '<path d="M5 4h10l4 4v12H5z"/><path d="M8 16c1.5-2 2.5 1 4-1s2 0 3-1"/>',
    safety: '<path d="M12 3 5 5.8v5.4c0 4.4 2.9 7.8 7 9.8 4.1-2 7-5.4 7-9.8V5.8L12 3Z"/><path d="m8.8 12 2.3 2.3 4.1-4.6"/>',
    live: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3M4 7h3M4 12h3M4 17h3"/>',
    signal: '<circle cx="5" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 6h3a3 3 0 0 1 3 3 3 3 0 0 0 3 3h1M7 18h3a3 3 0 0 0 3-3 3 3 0 0 1 3-3"/>',
    patch: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5M12 3v3"/>',
    power: '<path d="M13 3 5 13.5h6L10 21l9-11h-6.5L13 3Z"/>',
    weather: '<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7a2 2 0 1 1-2 2"/>',
    expenses: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M14.5 8.5a3 3 0 1 0 0 5M8.5 10.2h4M8.5 12h4"/>',
    tasks: '<path d="m4 6 1.5 1.5L8 5M4 13l1.5 1.5L8 12M4 20l1.5 1.5L8 19M12 6.5h8M12 13.5h8M12 20.5h8"/>',
    catering: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M17 3c-2 1.5-3 4-3 7 0 1.5 1 2 3 2V3ZM17 12v9"/>',
    light: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.1h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z"/>',
    docs: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9.5 8h5M9.5 12h5"/>',
    event: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.6.3 4.5 2.4 4.5 5.3"/>',
  };
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ''}</svg>`;
  const tile = (m, cls = '') => `<span class="mk-ic ${cls}" style="--c:${e(m.color || '#007aff')}">${svg(m.key)}</span>`;
  const base = pid => `/api/projects/${encodeURIComponent(pid)}/modules`;

  // Abwählen: hat das Modul schon Inhalte, wird gefragt, ob sie bleiben oder gelöscht werden. Ergebnis: { purge } oder null (abgebrochen)
  async function askRemove(pid, m) {
    let u = { count: 0 };
    try { u = await api.get(`${base(pid)}/${m.key}/usage`); } catch (err) { /* ohne Info einfach ausblenden */ }
    if (!u.count) return { purge: false };
    return new Promise(resolve => {
      let done = false, armed = false;
      const fin = v => { if (done) return; done = true; obs.disconnect(); resolve(v); };
      const { m: ov, close } = overlayModal(`<div class="modal-header"><div class="modal-title">„${e(m.name)}“ abwählen</div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
        <div class="modal-form"><p style="margin:0 0 6px;font-size:14px">In diesem Modul steckt schon etwas: <b>${e(u.text)}</b>.</p>
          <p class="form-hint" style="margin:0 0 14px">Was soll damit passieren?${u.note ? ' ' + e(u.note) : ''}${m.key === 'files' ? ' Gelöschte Dateien landen im Papierkorb der Dateiablage.' : ''}</p>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button type="button" class="btn btn-primary" id="rm-keep" style="justify-content:center">Nur ausblenden – Daten behalten</button>
            ${u.keep_only ? '' : '<button type="button" class="btn btn-secondary" id="rm-purge" style="justify-content:center;color:var(--danger)">Alles löschen</button>'}
            <button type="button" class="btn btn-ghost" data-close style="justify-content:center">Abbrechen</button></div></div>`);
      ov.querySelector('.modal').style.maxWidth = '440px';
      const obs = new MutationObserver(() => { if (!document.body.contains(ov)) fin(null); });
      obs.observe(document.body, { childList: true, subtree: true });
      ov.querySelector('#rm-keep').addEventListener('click', () => { fin({ purge: false }); close(); });
      const pg = ov.querySelector('#rm-purge');
      if (pg) pg.addEventListener('click', () => {
        if (!armed) { armed = true; pg.textContent = `Ja, ${u.text} endgültig löschen`; pg.className = 'btn btn-primary'; pg.style.cssText = 'justify-content:center;background:var(--danger);border-color:var(--danger);color:#fff'; return; }
        fin({ purge: true }); close();
      });
    });
  }
  async function remove(pid, m) {
    const r = await askRemove(pid, m); if (!r) return null;
    return api.del(`${base(pid)}/${m.key}${r.purge ? '?purge=1' : ''}`);
  }
  const add = (pid, key) => api.post(base(pid), { module: key });

  // Die Galerie
  function openStore(ctx) {
    // ctx: { pid, info(), set(info), canInvoice, category?, onChange() }
    let cat = ctx.category || 'Alle', q = '', det = null;
    const cats = ['Alle', 'Ausrüstung', 'Planung', 'Geld'];
    const { m: ov, close } = overlayModal(`<div class="modal-header"><div><div class="modal-title">Module</div><div class="form-hint" style="margin:2px 0 0">Stelle dein Projekt so zusammen, wie du es brauchst.</div></div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="modal-form"><div class="mk-bar"><input type="search" class="form-input" id="mk-q" placeholder="Module suchen …" aria-label="Module suchen"><div class="mk-cats" id="mk-cats"></div></div><div id="mk-body"></div></div>`);
    ov.querySelector('.modal').classList.add('mk-modal');
    const $ = s => ov.querySelector(s);
    const has = k => ctx.info().booked.includes(k);
    const list = () => ctx.info().registry.filter(x => (!x.needs_invoice || ctx.canInvoice) && (cat === 'Alle' || x.group === cat) && (!q || (x.name + ' ' + x.tagline + ' ' + x.features.join(' ')).toLowerCase().includes(q)));
    const card = x => {
      const on = has(x.key), req = x.requires && !has(x.requires) ? ctx.info().registry.find(y => y.key === x.requires) : null;
      return `<div class="mk-card ${on ? 'is-on' : ''}" data-det="${x.key}" tabindex="0" role="button" aria-label="${e(x.name)} – Details" onkeydown="if(event.key==='Enter'&&event.target===this)this.click()">
        <div class="mk-head">${tile(x)}<div style="min-width:0;flex:1"><div class="mk-name">${e(x.name)}${x.beta ? ' <span class="pj-beta">Beta</span>' : ''}</div><div class="mk-sub">${e(x.tagline)}</div></div></div>
        <ul class="mk-feat">${x.features.map(f => `<li>${e(f)}</li>`).join('')}</ul>
        <div class="mk-foot"><span class="mk-more">Mehr erfahren ›</span>${on ? `<span class="mk-state">✓ Aktiv</span><button class="btn btn-ghost btn-sm" data-rm="${x.key}">Abwählen</button>` : `<button class="btn btn-primary btn-sm" data-add="${x.key}">Hinzufügen</button>${req ? `<span class="mk-req">bringt „${e(req.name)}“ mit</span>` : ''}`}</div></div>`;
    };
    const detail = x => {
      const on = has(x.key), req = x.requires ? ctx.info().registry.find(y => y.key === x.requires) : null, needs = req && !has(req.key);
      return `<button type="button" class="btn btn-ghost btn-sm" data-back="1" style="margin:-4px 0 10px">‹ Alle Module</button>
        <div class="mk-det"><div class="mk-dhead">${tile(x, 'lg')}<div style="min-width:0;flex:1"><div class="mk-dname">${e(x.name)}${x.beta ? ' <span class="pj-beta">Beta</span>' : ''}</div><div class="mk-sub" style="font-size:14px">${e(x.tagline)}</div><div class="mk-dcat">${e(x.group)}</div></div>
          <div class="mk-dact">${on ? `<span class="mk-state" style="margin:0 8px 0 0">✓ Aktiv</span><button class="btn btn-secondary" data-rm="${x.key}">Abwählen</button>` : `<button class="btn btn-primary" data-add="${x.key}">Hinzufügen</button>`}</div></div>
          <p class="mk-about">${e(x.about || x.tagline)}</p>
          <div class="mk-cols"><div><div class="mk-h">Das bekommst du</div><ul class="mk-feat">${x.features.map(f => `<li>${e(f)}</li>`).join('')}</ul></div>
          <div><div class="mk-h">Gut zu wissen</div><ul class="mk-feat mk-tips">${(x.tips || []).map(f => `<li>${e(f)}</li>`).join('')}${req ? `<li>Baut auf „${e(req.name)}“ auf${needs ? ' – wird beim Hinzufügen automatisch mitgebucht' : ' (bereits aktiv)'}.</li>` : ''}</ul></div></div></div>`;
    };
    const draw = () => {
      if (det) { $('.mk-bar').hidden = true; const x = ctx.info().registry.find(y => y.key === det); $('#mk-body').innerHTML = x ? detail(x) : ''; return; }
      $('.mk-bar').hidden = false;
      $('#mk-cats').innerHTML = cats.map(c => `<button type="button" class="mk-cat ${c === cat ? 'on' : ''}" data-cat="${c}">${c}</button>`).join('');
      const L = list();
      $('#mk-body').innerHTML = L.length ? `<div class="mk-grid">${L.map(card).join('')}</div>` : '<div class="pj-empty">Kein Modul gefunden.</div>';
    };
    const apply = info => { ctx.set(info); draw(); if (ctx.onChange) ctx.onChange(); };
    ov.addEventListener('click', async ev => {
      const t = ev.target.closest('[data-cat],[data-add],[data-rm],[data-all],[data-back],[data-det]'); if (!t) return;
      try {
        if (t.dataset.back) { det = null; draw(); }
        else if (t.dataset.det) { det = t.dataset.det; draw(); $('.modal').scrollTop = 0; }
        else if (t.dataset.cat) { cat = t.dataset.cat; draw(); }
        else if (t.dataset.add) apply(await add(ctx.pid, t.dataset.add));
        else if (t.dataset.rm) { const info = await remove(ctx.pid, ctx.info().registry.find(x => x.key === t.dataset.rm)); if (info) apply(info); }
      } catch (err) { showToast(err.message, 'error'); }
    });
    $('#mk-q').addEventListener('input', ev => { q = ev.target.value.trim().toLowerCase(); draw(); });
    draw();
  }
  return { tile, svg, add, remove, openStore, askRemove };
})();
