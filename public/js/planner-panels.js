// Planer: Bibliothek (links) und Bedienfelder (rechts) lassen sich vom Rand lösen, frei verschieben,
// rasten an Fensterrändern ein und docken wieder an, wenn man sie an den Rand der Fläche zieht. Breite ist ziehbar.
(function () {
  const wide = () => innerWidth > 1000, KEY = document.body.dataset.pk || 'pl_panels', SNAP = 14, ZONE = 70;
  let st = { l: { f: 0, w: +document.body.dataset.lw || 250, x: 80, y: 120, fw: 280, fh: 520 }, r: { f: 0, w: +document.body.dataset.rw || 300, x: 0, y: 120, fw: +document.body.dataset.rw || 300, fh: 520 } };
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { st.l = Object.assign(st.l, j.l); st.r = Object.assign(st.r, j.r); } } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
  const Z = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uz')) || 1; // Anzeige-Skalierung (CSS), Breiten werden in Basis-Pixeln gespeichert
  const body = document.body, el = { l: document.getElementById('pl-left'), r: document.getElementById('pl-right') };
  if (!el.l || !el.r) return;
  const editor = document.querySelector('.pl-editor'), hint = document.getElementById('pl-dockhint');
  const NAME = { l: (el.l.querySelector('.pl-ph') || {}).dataset ? el.l.querySelector('.pl-ph').dataset.title || 'Bibliothek' : 'Bibliothek', r: (el.r.querySelector('.pl-ph') || {}).dataset ? el.r.querySelector('.pl-ph').dataset.title || 'Bedienfelder' : 'Bedienfelder' };
  const ICON = {
    float: '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="14" height="12" rx="2"/><path d="M3 9v10a2 2 0 002 2h10"/></svg>',
    dock: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>',
    hide: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  const relayout = () => requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));

  function head(k) {
    const h = el[k].querySelector('.pl-ph'), f = st[k].f;
    h.innerHTML = `<span class="pl-grip" aria-hidden="true">${'<i></i>'.repeat(6)}</span><b>${NAME[k]}</b><span class="pl-sp"></span>` +
      `<button type="button" class="pl-pbtn" data-pa="${f ? 'dock' : 'float'}" title="${f ? 'Wieder andocken' : 'Vom Rand lösen (frei verschieben)'}" aria-label="${f ? 'Wieder andocken' : 'Vom Rand lösen'}">${f ? ICON.dock : ICON.float}</button>` +
      `<button type="button" class="pl-pbtn" data-pa="hide" title="Ausblenden" aria-label="Ausblenden">${ICON.hide}</button>`;
  }
  function clampPos(k) {
    const s = st[k]; s.fw = Math.max(240, Math.min(s.fw, innerWidth - 40));
    s.x = Math.max(0, Math.min(s.x, innerWidth - 80)); s.y = Math.max(46, Math.min(s.y, innerHeight - 140));
    s.fh = Math.max(200, Math.min(s.fh, innerHeight - s.y - 8));
  }
  const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  ['l', 'r'].forEach(k => EDGES.forEach(d => { const h = document.createElement('div'); h.className = 'pl-fe'; h.dataset.fe = d; h.dataset.k = k; el[k].appendChild(h); }));
  let fe = null;
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest('.pl-fe'); if (!h || !wide() || e.button) return; const k = h.dataset.k, s = st[k];
    fe = { k, d: h.dataset.fe, x0: e.clientX, y0: e.clientY, x: s.x, y: s.y, w: s.fw, h: s.fh }; h.setPointerCapture(e.pointerId); e.preventDefault(); body.classList.add('pl-resizing');
  });
  document.addEventListener('pointermove', e => {
    if (!fe) return; const { k, d } = fe, s = st[k], dx = e.clientX - fe.x0, dy = e.clientY - fe.y0, MINW = 240, MINH = 200;
    let x = fe.x, y = fe.y, w = fe.w, h = fe.h;
    if (d.includes('e')) w = fe.w + dx; if (d.includes('s')) h = fe.h + dy;
    if (d.includes('w')) { w = Math.max(MINW, fe.w - dx); x = fe.x + fe.w - w; } if (d.includes('n')) { h = Math.max(MINH, fe.h - dy); y = Math.max(46, fe.y + fe.h - h); h = fe.y + fe.h - y; }
    s.x = x; s.y = y; s.fw = Math.max(MINW, w); s.fh = Math.max(MINH, h); apply();
  });
  const feEnd = () => { if (!fe) return; fe = null; body.classList.remove('pl-resizing'); save(); relayout(); };
  document.addEventListener('pointerup', feEnd); document.addEventListener('pointercancel', feEnd);

  function apply() {
    const on = wide();
    ['l', 'r'].forEach(k => {
      const f = on && st[k].f;
      el[k].classList.toggle('is-float', !!f); body.classList.toggle('pl-fl-' + k, !!f);
      if (f) { clampPos(k); Object.assign(el[k].style, { left: st[k].x + 'px', top: st[k].y + 'px', width: st[k].fw + 'px', height: st[k].fh + 'px' }); }
      else { ['left', 'top', 'width', 'height'].forEach(p => el[k].style.removeProperty(p)); }
      head(k);
    });
    editor.style.setProperty('--lw', st.l.w * Z() + 'px'); editor.style.setProperty('--rw', st.r.w * Z() + 'px');
  }
  function float(k, x, y) {
    const r = el[k].getBoundingClientRect(), s = st[k];
    s.f = 1; s.fw = Math.max(240, Math.round(r.width)); s.fh = Math.max(240, Math.min(Math.round(r.height), innerHeight - 120));
    s.x = x != null ? x : Math.round(r.left + (k === 'l' ? 24 : -24)); s.y = y != null ? y : Math.round(r.top + 16);
    apply(); save(); relayout();
  }
  function dock(k) { st[k].f = 0; body.classList.remove('pl-hide-' + k); apply(); save(); relayout(); }

  // Knöpfe im Kopf
  document.addEventListener('click', e => {
    const b = e.target.closest('.pl-pbtn'); if (!b) return; const k = b.closest('[data-pn]').dataset.pn, a = b.dataset.pa;
    if (a === 'float') float(k); else if (a === 'dock') dock(k);
    else { if (st[k].f) { st[k].f = 0; apply(); save(); } body.classList.add('pl-hide-' + k); relayout(); }
  });
  document.addEventListener('dblclick', e => { const h = e.target.closest('.pl-ph'); if (!h || e.target.closest('button') || !wide()) return; const k = h.closest('[data-pn]').dataset.pn; st[k].f ? dock(k) : float(k); });

  // Kopf ziehen: lösen, verschieben, einrasten, andocken
  let drag = null;
  const zoneOf = (k, x) => { const sr = document.getElementById('pl-stage').getBoundingClientRect(); return k === 'l' ? x < sr.left + ZONE : x > sr.right - ZONE; };
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest('.pl-ph'); if (!h || e.target.closest('button') || !wide() || e.button) return;
    const k = h.closest('[data-pn]').dataset.pn, r = el[k].getBoundingClientRect();
    drag = { k, dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moved: false, w: r.width, hh: r.height };
    h.setPointerCapture(e.pointerId); e.preventDefault();
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return; const { k } = drag;
    if (!drag.moved) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return; drag.moved = true; if (!st[k].f) { float(k, e.clientX - drag.dx, e.clientY - drag.dy); } }
    let x = e.clientX - drag.dx, y = e.clientY - drag.dy; const s = st[k], w = s.fw, h = s.fh;
    // Einrasten an Fensterrändern, Werkzeugleiste und der anderen Palette
    const xs = [0, innerWidth - w], ys = [46, innerHeight - h];
    const rail = document.getElementById('pl-rail').getBoundingClientRect(); xs.push(rail.right + 8);
    const o = el[k === 'l' ? 'r' : 'l']; if (o.classList.contains('is-float')) { const or = o.getBoundingClientRect(); xs.push(or.right + 6, or.left - w - 6); ys.push(or.top); }
    const ctrl = document.getElementById('pl-tools').getBoundingClientRect(); ys.push(ctrl.bottom + 8);
    xs.forEach(v => { if (Math.abs(x - v) < SNAP) x = v; }); ys.forEach(v => { if (Math.abs(y - v) < SNAP) y = v; });
    s.x = x; s.y = y; clampPos(k); el[k].style.left = s.x + 'px'; el[k].style.top = s.y + 'px';
    const z = zoneOf(k, e.clientX), sr = document.getElementById('pl-stage').getBoundingClientRect();
    hint.hidden = !z; if (z) { hint.style.top = sr.top + 'px'; hint.style.height = sr.height + 'px'; hint.style.width = (k === 'l' ? st.l.w : st.r.w) * Z() + 'px'; hint.style.left = (k === 'l' ? sr.left : sr.right - st[k].w) + 'px'; hint.dataset.t = NAME[k]; }
    drag.z = z;
  });
  const end = e => { if (!drag) return; const d = drag; drag = null; hint.hidden = true; if (!d.moved) return; if (d.z) dock(d.k); else { save(); relayout(); } };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);

  // Breite ziehen (angedockt) bzw. Größe merken (frei)
  let rz = null;
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest('.pl-rz'); if (!g || !wide()) return; const k = g.dataset.rz;
    rz = { k, x0: e.clientX, w0: st[k].w }; g.setPointerCapture(e.pointerId); e.preventDefault(); body.classList.add('pl-resizing');
  });
  document.addEventListener('pointermove', e => {
    if (!rz) return; const { k } = rz; if (st[k].f) return;
    const dx = (e.clientX - rz.x0) / Z() * (k === 'l' ? 1 : -1); st[k].w = Math.max(200, Math.min(+document.body.dataset.rmax || 520, Math.round(rz.w0 + dx)));
    editor.style.setProperty('--' + k + 'w', st[k].w * Z() + 'px');
  });
  document.addEventListener('pointerup', () => { if (!rz) return; rz = null; body.classList.remove('pl-resizing'); save(); relayout(); });
  window.addEventListener('resize', apply);
  apply();
  window.PLPanels = {
    shown: k => !body.classList.contains('pl-hide-' + k), floating: k => !!st[k].f && wide(),
    toggle: k => { body.classList.toggle('pl-hide-' + k); relayout(); },
    dockAll: () => { ['l', 'r'].forEach(k => { st[k].f = 0; body.classList.remove('pl-hide-' + k); }); apply(); save(); relayout(); },
    reset: () => { st.l = { f: 0, w: 250, x: 80, y: 120, fw: 280, fh: 520 }; st.r = { f: 0, w: +document.body.dataset.rw || 300, x: 0, y: 120, fw: +document.body.dataset.rw || 300, fh: 520 }; ['l', 'r'].forEach(k => body.classList.remove('pl-hide-' + k)); apply(); save(); relayout(); }
  };
})();
