// Zwei-Finger-Zoom und -Verschieben für Plan-Ansichten (Hallenplan, Beschallung). view = { x, y, z }: Bildschirm = Welt · z + (x, y)
window.TouchNav = function (el, get, apply, opts) {
  opts = opts || {}; const tp = new Map(); let pin = null;
  const two = () => [...tp.values()].slice(0, 2);
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; tp.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tp.size === 2) { const [a, b] = two(), r = el.getBoundingClientRect(), v = get(); pin = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top, x: v.x, y: v.y, z: v.z }; if (opts.start) opts.start(); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  el.addEventListener('pointermove', e => {
    if (!tp.has(e.pointerId)) return; tp.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!pin || tp.size < 2) return;
    e.stopImmediatePropagation(); const [a, b] = two(), r = el.getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
    const z = Math.max(opts.min || 2, Math.min(opts.max || 500, pin.z * d / pin.d)), wx = (pin.cx - pin.x) / pin.z, wy = (pin.cy - pin.y) / pin.z;
    apply({ x: cx - wx * z, y: cy - wy * z, z });
  }, true);
  const up = e => { if (!tp.delete(e.pointerId)) return; if (pin && tp.size < 2) { pin = null; e.stopImmediatePropagation(); if (opts.end) opts.end(); } };
  el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true);
};
