// Beamer in 3D: projiziert ein Bild (WaWi-Hintergrund) auf die Wand oder Leinwand vor dem Objektiv.
// Einstellbar im Beamer: Zoom, Trapezkorrektur (senkrecht/waagerecht), Lens-Shift, Format, an/aus.
(function () {
  'use strict';
  const ASP = { '16:9': 16 / 9, '16:10': 1.6, '4:3': 4 / 3 };
  function clear(S) { (S.projs || []).forEach(m => { if (m.parent) m.parent.remove(m); if (m.geometry) m.geometry.dispose(); }); S.projs = []; }
  function build(S) {
    clear(S); const T = S.THREE; if (!T || !S.items || !S.scene) return;
    const base = PL3D.lib && PL3D.lib.wawiScreen && PL3D.lib.wawiScreen(T); if (!base) return;
    const tex = base.map, targets = [], scrOf = new Map();
    S.items.forEach((it, id) => { if (it.d.kind === 'wall' || it.d.dev === 'projscreen' || /^(projscreen)$/.test(it.o.lib)) { const g = S.groups.get(id); if (g && g.visible !== false) g.traverse(m => { if (m.isMesh && !m.userData.beam) { targets.push(m); if (it.d.dev === 'projscreen' || it.o.lib === 'projscreen') scrOf.set(m, g); } }); } });
    if (!targets.length) return;
    S.items.forEach((it, id) => {
      if (it.d.kind !== 'dev' || it.d.dev !== 'proj' || it.o.pj === false) return; const g = S.groups.get(id); if (!g) return;
      g.updateMatrixWorld(true); const pv = g.children.find(c => c.userData && c.userData.tiltPv) || g, y0 = pv === g ? 0 : pv.position.y;
      const w = it.w, dp = it.dp, h = it.d.h, org = pv.localToWorld(new T.Vector3(w * .12, h * .5 - y0, -dp / 2 - .05)), dir = new T.Vector3(0, 0, -1).transformDirection(pv.matrixWorld).normalize();
      let hit = new T.Raycaster(org, dir, .05, 60).intersectObjects(targets, false)[0];
      // Steht der Beamer tiefer oder höher als die Leinwand (z. B. am Boden), trifft der waagerechte Strahl nur die Beine oder nichts.
      // Dann zielt er auf die Mitte der nächsten Leinwand vor dem Objektiv (wie ein geneigter Beamer), höchstens 40° seitlich.
      const low = (h) => { const g0 = scrOf.get(h.object); if (!g0) return false; const bb0 = new T.Box3().setFromObject(g0); return h.point.y < bb0.min.y + (bb0.max.y - bb0.min.y) * .35; };
      if (!hit || !hit.face || !scrOf.get(hit.object) || low(hit)) { let best = null; const hz = dir.clone().setY(0).normalize();
        S.items.forEach((sc, sid) => { if (!(sc.d.dev === 'projscreen' || /^(projscreen)$/.test(sc.o.lib))) return; const sg2 = S.groups.get(sid); if (!sg2 || sg2.visible === false) return;
          const c = new T.Box3().setFromObject(sg2).getCenter(new T.Vector3()); c.y = Math.max(c.y, new T.Box3().setFromObject(sg2).max.y * .62); const v = c.clone().sub(org), d = v.length(); if (d < .3 || d > 60) return;
          const vh = v.clone().setY(0); if (vh.lengthSq() < 1e-4 || vh.normalize().dot(hz) < Math.cos(40 * Math.PI / 180)) return;
          const h2 = new T.Raycaster(org, v.normalize(), .05, 60).intersectObjects(targets, false)[0]; if (h2 && h2.face && (!best || h2.distance < best.distance)) best = h2; });
        if (best) hit = best; }
      if (!hit || !hit.face) return;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize(); if (n.dot(dir) > 0) n.negate();
      const up = new T.Vector3(0, 1, 0); let t = new T.Vector3().crossVectors(up, n); if (t.lengthSq() < 1e-4) return; t.normalize(); const rg = new T.Vector3().crossVectors(dir, up).normalize(); if (t.dot(rg) < 0) t.negate();
      const zoom = Math.max(.3, Math.min(3, +it.o.pz || 1)), W = Math.max(.2, Math.min(30, hit.distance / 1.5 * zoom)), asp = ASP[it.o.pa] || ASP['16:9'], H = W / asp;
      const kv = Math.max(-40, Math.min(40, +it.o.pkv || 0)) / 100, kh = Math.max(-40, Math.min(40, +it.o.pkh || 0)) / 100, ls = (Math.max(-100, Math.min(100, +it.o.pls || 0)) / 100) * H;
      let Wf = W, Hf = H, ctr = null; const sg = scrOf.get(hit.object); if (sg) { const bb = new T.Box3().setFromObject(hit.object), sz = bb.getSize(new T.Vector3()), bw = Math.max(sz.x, sz.z), bh = sz.y, f = Math.min(1, .94 * bw / W, .88 * bh / H); Wf = W * f; Hf = H * f; ctr = bb.getCenter(new T.Vector3()); const dd = hit.point.clone().sub(ctr).dot(n); ctr.addScaledVector(n, dd); }
      const lh = (Math.max(-100, Math.min(100, +it.o.plh || 0)) / 100) * Wf, C = (ctr || hit.point).clone().add(n.clone().multiplyScalar(.012)).add(up.clone().multiplyScalar(ls * Hf / H)).add(t.clone().multiplyScalar(lh));
      const hl = Hf / 2 * (1 - kh), hr = Hf / 2 * (1 + kh), wt = Wf / 2 * (1 - kv), wb = Wf / 2 * (1 + kv);
      const P = (sx, uy) => C.clone().add(t.clone().multiplyScalar(sx)).add(up.clone().multiplyScalar(uy));
      const pts = [P(-wb, -hl), P(wb, -hr), P(wt, hr), P(-wt, hl)], geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts.flatMap(p => [p.x, p.y, p.z]), 3)); geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: .93, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false }));
      m.userData.proj = id; m.renderOrder = 3; S.scene.add(m); S.projs.push(m);
      { // Bildmaße (Breite × Höhe in m, eine Nachkommastelle) klein oben rechts im Bild
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48; const cx = cv.getContext('2d'); cx.font = '600 34px Helvetica,Arial,sans-serif'; cx.textAlign = 'right'; cx.textBaseline = 'middle'; cx.fillStyle = 'rgba(255,255,255,.88)'; cx.shadowColor = 'rgba(0,0,0,.7)'; cx.shadowBlur = 4; cx.fillText(Wf.toFixed(1).replace('.', ',') + ' × ' + Hf.toFixed(1).replace('.', ',') + ' m', 250, 26);
        const tx = new T.CanvasTexture(cv), lh2 = Math.max(.05, Math.min(.14, Hf * .045)), lw = lh2 * 256 / 48, tr = new T.Mesh(new T.PlaneGeometry(lw, lh2), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
        const uy = up.clone().addScaledVector(t, -up.dot(t)).normalize(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(t, uy, new T.Vector3().crossVectors(t, uy))); tr.quaternion.copy(q);
        tr.position.copy(P(wt, hr)).addScaledVector(t, -(lw / 2 + Wf * .015)).addScaledVector(up, -(lh2 / 2 + Hf * .015)).addScaledVector(n, .004); tr.renderOrder = 4; tr.userData.proj = id; S.scene.add(tr); S.projs.push(tr); }
    });
    S.need = 2;
  }
  PL3D.use({ build, open(S) { build(S); }, close(S) { clear(S); }, tick(S) { if (!S.projs) return; const hide = !!(S.drag && S.drag.moved); if (hide) { S.projs.forEach(m => { m.visible = false; }); S._pjHid = true; } else if (S._pjHid) { S._pjHid = false; build(S); } } });
})();
