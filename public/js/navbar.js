// Navigation in Planer, Beschallung und Einmessen: Programm verlassen, zurück ins Projekt, zwischen Plänen und Werkzeugen springen.
// Sprünge ersetzen den aktuellen Verlaufseintrag (replace), dadurch wächst der Browser-Verlauf nicht und es gibt keine Schleifen.
window.WorkNav = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMES = { plan: 'Hallenplan', truss: 'Truss-Plan', acoustics: 'Beschallung', light: 'Licht', tuning: 'Einmessen' };
  const I = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'
  };
  let ctx = null, host = null, menu = null, plans = null;
  const projUrl = () => '/project-detail.html?id=' + encodeURIComponent(ctx.projectId);
  const url = { plan: id => '/planner.html?id=' + encodeURIComponent(id), acoustics: id => '/acoustics.html?id=' + encodeURIComponent(id), light: id => '/lighting.html?id=' + encodeURIComponent(id), tuning: id => '/tuning.html?id=' + encodeURIComponent(id) };
  const sameAsReferrer = u => { try { const a = new URL(u, location.href), r = new URL(document.referrer); return r.origin === a.origin && r.pathname === a.pathname && r.search === a.search; } catch (e) { return false; } };

  async function go(u, up) {
    close();
    try { if (ctx && ctx.beforeLeave) await ctx.beforeLeave(); } catch (e) { }
    if (up && history.length > 1 && sameAsReferrer(u)) history.back(); else location.replace(u);
  }
  function close() { if (menu) { menu.remove(); menu = null; } host && host.querySelector('.wn-go') && host.querySelector('.wn-go').classList.remove('on'); }

  async function items() {
    const here = ctx.here, out = [];
    const cur = k => k === here;
    if (here === 'truss') {
      if (ctx.sp) out.push({ t: 'Site-Plan', s: 'zurück zum übergeordneten Plan', u: url.plan(ctx.sp) });
      out.push({ t: 'Truss-Plan', s: ctx.name || '', cur: true });
    } else {
      out.push({ h: 'Dieser Plan' });
      out.push({ t: 'Hallenplan', s: 'Aufbau, Bestuhlung, Technik', u: url.plan(ctx.pid), cur: cur('plan') });
      out.push({ t: 'Beschallung', s: 'Lautsprecher berechnen', u: url.acoustics(ctx.pid), cur: cur('acoustics') });
      out.push({ t: 'Licht', s: 'Patch, Adressen, Export', u: url.light(ctx.pid), cur: cur('light') });
      out.push({ t: 'Einmessen', s: 'Anlage mit Messmikrofon', u: url.tuning(ctx.pid), cur: cur('tuning') });
    }
    try {
      if (!plans) plans = await api.get('/api/projects/' + encodeURIComponent(ctx.projectId) + '/plans');
      const rest = (plans || []).filter(p => p.id !== ctx.pid && p.id !== ctx.sp);
      if (rest.length) { out.push({ h: 'Weitere Pläne im Projekt' }); rest.slice(0, 12).forEach(p => out.push({ t: p.name || 'Plan', s: p.kind === 'truss' ? 'Truss' : 'Site-Plan', u: url.plan(p.id) })); if (rest.length > 12) out.push({ t: 'Alle ' + rest.length + ' Pläne im Projekt …', u: projUrl(), up: true }); }
    } catch (e) { }
    out.push({ h: 'Verlassen' });
    out.push({ t: 'Projekt „' + (ctx.projectName || '') + '“', s: 'Projektübersicht', u: projUrl(), up: true });
    out.push({ t: 'Alle Projekte', u: '/projects.html' });
    out.push({ t: 'Programm-Übersicht', s: 'Warenwirtschaft', u: '/' });
    return out;
  }

  async function open(btn) {
    if (menu) return close();
    btn.classList.add('on');
    const m = document.createElement('div'); m.className = 'wn-menu'; m.setAttribute('role', 'menu'); m.innerHTML = '<div class="wn-h">Lade …</div>'; document.body.appendChild(m); menu = m;
    const r = btn.getBoundingClientRect(); m.style.left = Math.min(r.left, innerWidth - 300) + 'px'; m.style.top = (r.bottom + 6) + 'px';
    const list = await items(); if (menu !== m) return;
    m.innerHTML = list.map((x, i) => x.h ? `<div class="wn-h">${esc(x.h)}</div>` : `<button type="button" class="wn-i ${x.cur ? 'cur' : ''}" role="menuitem" data-i="${i}" ${x.cur ? 'aria-current="page"' : ''}><span>${esc(x.t)}</span>${x.s ? `<small>${esc(x.s)}</small>` : ''}</button>`).join('');
    m.addEventListener('click', e => { const b = e.target.closest('.wn-i'); if (!b) return; const x = list[+b.dataset.i]; if (x.cur) return close(); go(x.u, x.up); });
    const r2 = m.getBoundingClientRect(); if (r2.bottom > innerHeight - 8) m.style.maxHeight = (innerHeight - r2.top - 12) + 'px';
  }

  function mount(el, c) {
    ctx = c; host = el; plans = null; close();
    el.classList.add('wn');
    el.innerHTML = `<a class="wn-b wn-home" href="/" title="Zur Programm-Übersicht" aria-label="Zur Programm-Übersicht">${I.home}</a>` +
      `<button type="button" class="wn-b wn-proj" title="Zurück zum Projekt${c.projectName ? ' „' + esc(c.projectName) + '“' : ''}">${I.back}<span>${esc(c.projectName || 'Projekt')}</span></button>` +
      `<button type="button" class="wn-b wn-go" aria-haspopup="menu" title="Zu anderem Plan oder Werkzeug springen"><span>${esc(NAMES[c.here] || '')}</span>${I.chev}</button>`;
    el.querySelector('.wn-home').addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go('/'); });
    el.querySelector('.wn-proj').addEventListener('click', () => go(projUrl(), true));
    el.querySelector('.wn-go').addEventListener('click', e => { e.stopPropagation(); open(e.currentTarget); });
  }
  document.addEventListener('click', e => { if (menu && !e.target.closest('.wn-menu')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu) close(); });
  window.addEventListener('resize', close);
  return { mount, go, url, setName: n => { if (ctx) ctx.name = n; } };
})();
