/* Handy: Aktionen der Planer (Beschallung, Licht) wandern in eine untere Leiste, damit nichts außerhalb des Bildschirms liegt. */
(function () {
  if (window.PLVIEW) return; // Handy: eigene Leiste der reinen Ansicht
  const mq = window.matchMedia('(max-width: 700px)');
  const IDS = ['ac-tog-l', 'ac-tog-r', 'ac-fit', 'ac-undo', 'ac-rf', 'ac-tune', 'ac-rep', 'ac-plan', 'lx-auto', 'lx-db', 'lx-exp', 'lx-plan'];
  let bar = null; const home = new Map();
  function apply() {
    if (mq.matches) {
      if (!bar) { bar = document.createElement('nav'); bar.className = 'mb-bar'; bar.setAttribute('aria-label', 'Aktionen'); document.body.appendChild(bar); }
      IDS.forEach(id => { const b = document.getElementById(id); if (!b || b.parentNode === bar) return; home.set(id, { p: b.parentNode, n: b.nextSibling }); if (b.dataset.short && !b.children.length) { b.dataset.long = b.textContent; b.textContent = b.dataset.short; } bar.appendChild(b); });
      document.body.classList.add('has-mb');
    } else {
      IDS.forEach(id => { const b = document.getElementById(id), h = home.get(id); if (b && b.dataset.long) { b.textContent = b.dataset.long; delete b.dataset.long; } if (b && h && b.parentNode === bar) h.p.insertBefore(b, h.n && h.n.parentNode === h.p ? h.n : null); });
      home.clear(); if (bar) { bar.remove(); bar = null; } document.body.classList.remove('has-mb');
    }
  }
  // Tippen auf die Zeichenfläche schließt geöffnete Panels
  document.addEventListener('pointerdown', e => { if (mq.matches && e.target.closest && e.target.closest('#pl-stage, .pl-stage')) document.body.classList.remove('pl-show-l', 'pl-show-r'); }, true);
  const go = () => setTimeout(apply, 0);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  window.addEventListener('load', apply);
  (mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply));
})();
