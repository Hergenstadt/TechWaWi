// 3D-Ansicht: Export. Bild (PNG, 2×/4×, mit Marke), Bildmappe (4 Ansichten zum Drucken/als PDF), 3D-Modell als GLB und OBJ,
// USDZ für AR auf iPhone/iPad und 360°-Panorama vom aktuellen Standpunkt. Exporter werden erst bei Bedarf geladen.
(function () {
  if (!window.PL3D) return;
  const JS = {}; const loadJs = src => JS[src] || (JS[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.dataset.j = src; s.onload = res; s.onerror = () => { delete JS[src]; rej(new Error('Konnte ' + src + ' nicht laden')); }; document.head.appendChild(s); }));
  const planName = () => ((document.getElementById('pl-name') || {}).value || 'Plan').trim() || 'Plan';
  const fileBase = () => planName().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
  const today = () => new Date().toLocaleDateString('de-DE');
  const planId = () => new URLSearchParams(location.search).get('id') || '';
  // Name kommt aus der zentralen Export-Regel (Projekt – Plan – Art – vN – Datum), nicht mehr aus dem Planname allein
  async function download(blob, art, ext) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = typeof exportName === 'function' ? await exportName({ plan: planId(), art, ext }, fileBase() + ' – ' + art) : `${fileBase()} – ${art}.${ext}`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  const busy = (S, on, t) => { S.wrap.classList.toggle('pl3-busy', !!on); if (on) PL3D.hint(t || 'Export läuft …'); else PL3D.hint(''); };

  // Hilfsobjekte (Auswahlrahmen, Fangflächen, Maßband, Raster) für Bilder ausblenden
  function hideHelpers(S, hideGrid) {
    PL3D.xrOff && PL3D.xrOff();
    const hid = []; S.scene.traverse(o => { if ((o.userData.selbox || (S.aids || []).includes(o) || (hideGrid && o === S.grid)) && o.visible) { o.visible = false; hid.push(o); } });
    S.groups.forEach(g => g.traverse(m => { if (m.isMesh && m.material && m.material.emissive) { const ud = m.material.userData || {}; m.material.emissive.setHex(ud.eh || 0); m.material.emissiveIntensity = ud.ei || 0; } }));
    return () => { hid.forEach(o => { o.visible = true; }); PL3D.syncSel(); };
  }
  // Für Modelle und Bildmappe: Wände in voller Höhe, alle Öffnungen sichtbar, danach zurück
  function wallsFull(S) { const st = S.walls.map(w => [w, w.g.scale.y, w.g.visible]); S.walls.forEach(w => { w.g.scale.y = 1; w.g.visible = true; }); return () => st.forEach(([w, y, v]) => { w.g.scale.y = y; w.g.visible = v; w.cur = null; }); }
  // Szene mit einer Kamera in Wunschgröße rendern und als Canvas zurückgeben
  function renderTo(S, cam, w, h) {
    const T = S.THREE, R = S.renderer, rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false }); rt.depthTexture = new T.DepthTexture(w, h, R.capabilities.isWebGL2 ? T.FloatType : T.UnsignedIntType); const old = R.getRenderTarget();
    // Tiefenbereich eng um den Plan legen: Render-Ziele haben auf manchen Geräten nur 16 Bit Tiefe (sonst Treppenmuster an Kanten)
    if (cam.isPerspectiveCamera && S.box) { const b = S.box, c = new T.Vector3((b.x1 + b.x2) / 2, b.top / 2, (b.y1 + b.y2) / 2), diag = Math.hypot(b.x2 - b.x1, b.y2 - b.y1, b.top) + 4, d = cam.position.distanceTo(c); cam.far = d + diag * 1.5; cam.near = Math.max(.05, Math.min(d - diag, cam.far / 3000), cam.far / 3000); cam.updateProjectionMatrix(); }
    R.setRenderTarget(rt); R.clear(); R.render(S.scene, cam); const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(rt, 0, 0, w, h, px); R.setRenderTarget(old); rt.dispose();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h);
    for (let y = 0; y < h; y++) id.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(id, 0, 0); return c;
  }
  // Marke unten rechts, Plan und Datum unten links
  function stamp(c, S) {
    return new Promise(res => {
      const g = c.getContext('2d'), u = Math.max(1, c.height / 900), pad = 18 * u, dark = S.opt.show || S.dark, col = dark ? '#ffffff' : '#1d1d1f';
      g.font = `500 ${13 * u}px Inter, system-ui, sans-serif`; g.fillStyle = dark ? 'rgba(255,255,255,.75)' : 'rgba(29,29,31,.7)'; g.textBaseline = 'bottom'; g.fillText(planName() + ' · 3D-Ansicht · ' + today(), pad, c.height - pad);
      if (!window.TWBrand) return res(c);
      const r = { svg: TWBrand.svg(0, 0, 10, { color: col, opacity: .75 }), w: TWBrand.width(10) }, sv = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.5 -0.5 ${r.w + 1} 11">${r.svg}</svg>`, img = new Image(), hh = 22 * u;
      img.onload = () => { const ww = hh * (r.w + 1) / 11; g.drawImage(img, c.width - pad - ww, c.height - pad - hh, ww, hh); res(c); }; img.onerror = () => res(c);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sv);
    });
  }
  async function exportPng(S, k) {
    busy(S, true, 'Bild wird gerechnet …'); await new Promise(r => setTimeout(r, 30));
    const restore = hideHelpers(S, false), r = S.wrap.getBoundingClientRect(), mx = Math.min(8192, S.renderer.capabilities.maxTextureSize || 4096), kk = Math.min(k, mx / Math.max(r.width, r.height)), w = Math.round(r.width * kk), h = Math.round(r.height * kk), cam = S.camera.clone();
    if (cam.isPerspectiveCamera) { cam.aspect = w / h; cam.updateProjectionMatrix(); } else { const a = w / h, hh = (cam.top - cam.bottom) / 2; cam.left = -hh * a; cam.right = hh * a; cam.updateProjectionMatrix(); }
    try { const c = await stamp(renderTo(S, cam, w, h), S); c.toBlob(b => { download(b, '3D-Ansicht', 'png'); PL3D.sfx('ok'); }, 'image/png'); } catch (e) { PL3D.toast('Bild ging nicht: ' + e.message, 'error'); } finally { restore(); busy(S, false); }
  }

  // Isometrie: echte Parallelperspektive (45° gedreht, 35,26° geneigt), Maßstab überall gleich – passend für Präsentationen und Pläne
  async function exportIso(S, k) {
    if (!S.box) return; busy(S, true, 'Isometrie wird gerechnet …'); await new Promise(r => setTimeout(r, 30));
    const T = S.THREE, restore = hideHelpers(S, false), restoreW = wallsFull ? wallsFull(S) : () => {}, bx = S.box, top = Math.max(bx.top || 3, 3), cx = (bx.x1 + bx.x2) / 2, cz = (bx.y1 + bx.y2) / 2;
    try {
      const e = Math.atan(1 / Math.SQRT2), dir = new T.Vector3(Math.cos(e) * Math.SQRT1_2, Math.sin(e), Math.cos(e) * Math.SQRT1_2), ctr = new T.Vector3(cx, top / 3, cz), cam = new T.OrthographicCamera(-1, 1, 1, -1, -2000, 4000);
      cam.position.copy(ctr).addScaledVector(dir, 400); cam.up.set(0, 1, 0); cam.lookAt(ctr); cam.updateMatrixWorld(true);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; [bx.x1, bx.x2].forEach(x => [bx.y1, bx.y2].forEach(z => [0, top].forEach(y => { const v = new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); })));
      const pw = (x1 - x0) * 1.08 + .6, ph = (y1 - y0) * 1.08 + .6, mx = Math.min(8192, S.renderer.capabilities.maxTextureSize || 4096), long = Math.min(mx, 1800 * k), w = pw >= ph ? long : Math.round(long * pw / ph), h = pw >= ph ? Math.round(long * ph / pw) : long;
      const mcx = (x0 + x1) / 2, mcy = (y0 + y1) / 2; cam.left = mcx - pw / 2; cam.right = mcx + pw / 2; cam.top = mcy + ph / 2; cam.bottom = mcy - ph / 2; cam.updateProjectionMatrix();
      const c = await stamp(renderTo(S, cam, w, h), S); c.toBlob(b => { download(b, 'Isometrie', 'png'); PL3D.sfx('ok'); }, 'image/png');
    } catch (err) { PL3D.toast('Isometrie ging nicht: ' + err.message, 'error'); } finally { restoreW(); restore(); busy(S, false); }
  }
  // Ansichten für die Bildmappe: feste Kameras passend zum Plan
  function viewCam(S, kind, w, h) {
    const T = S.THREE, b = S.box, cx = (b.x1 + b.x2) / 2, cz = (b.y1 + b.y2) / 2, W = b.x2 - b.x1 + 2, D = b.y2 - b.y1 + 2, top = Math.max(b.top, 3), a = w / h;
    if (kind === 'top' || kind === 'front') {
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, -500, 2000); let hw, hh;
      if (kind === 'top') { hw = Math.max(W, D * a) / 2; hh = hw / a; cam.position.set(cx, 100, cz + .001); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); }
      else { hw = Math.max(W, (top + 1) * a) / 2; hh = hw / a; cam.position.set(cx, top / 2, cz + 200); cam.lookAt(cx, top / 2, cz); }
      cam.left = -hw * 1.05; cam.right = hw * 1.05; cam.top = hh * 1.05; cam.bottom = -hh * 1.05; cam.updateProjectionMatrix(); return cam;
    }
    const cam = new T.PerspectiveCamera(40, a, .05, 4000), r = Math.max(W, D, top, 4);
    if (kind === 'iso') { cam.position.set(cx + r * .5, r * .62, cz + r * .82); cam.lookAt(cx, top * .2, cz); }
    else { let best = null; S.items.forEach(it => { if (it.d.kind === 'area' && it.l.layer === 'buehne' && it.d.h >= .2 && (!best || it.w * it.dp > best.w * best.dp)) best = it; }); const sx = best ? best.o.x : cx, sz = best ? best.o.y : b.y1, sy = best ? best.d.z + best.d.h : 0; const dir = new T.Vector3(cx - sx, 0, cz - sz); if (dir.lengthSq() < .01) dir.set(0, 0, 1); dir.normalize(); const p = new T.Vector3(sx, 0, sz).addScaledVector(dir, Math.max(6, r * .5)); cam.position.set(p.x, 1.7, p.z); cam.lookAt(sx, sy + 1.4, sz); }
    cam.updateProjectionMatrix(); return cam;
  }
  async function exportSheet(S) {
    const win = window.open('', '_blank'); if (win) win.document.write('<p style="font:14px sans-serif;padding:20px">Bildmappe wird vorbereitet …</p>');
    busy(S, true, 'Bildmappe wird vorbereitet …'); await new Promise(r => setTimeout(r, 30));
    const restore = hideHelpers(S, true), wallsMode = S.opt.walls, shots = [];
    // Für die Mappe Wände absenken, damit man hineinsieht (wie „Wände unten“), danach zurück
    S.walls.forEach(w => { if (!w.open) w.g.scale.y = Math.min(1, .3 / w.h); else w.g.visible = false; });
    try {
      for (const [k, t] of [['iso', 'Übersicht'], ['top', 'Draufsicht'], ['front', 'Ansicht von vorne'], ['aud', 'Publikumssicht']]) { const c = renderTo(S, viewCam(S, k, 1500, 1000), 1500, 1000); shots.push([t, c.toDataURL('image/jpeg', .9)]); }
    } finally { S.walls.forEach(w => { w.g.visible = true; w.cur = null; }); restore(); busy(S, false); void wallsMode; }
    const brand = window.TWBrand ? (() => { const r = { svg: TWBrand.svg(0, 0, 10, { color: '#1d1d1f', opacity: .8 }), w: TWBrand.width(10) }; return `<svg viewBox="-0.5 -0.5 ${r.w + 1} 11" style="height:6mm">${r.svg}</svg>`; })() : 'TechWaWi';
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(planName())} – 3D-Bildmappe</title><link rel="stylesheet" href="/css/fonts.css"><style>
      @page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{margin:0;font:11px Inter,system-ui,sans-serif;color:#1d1d1f}
      .g{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.f{border:.3mm solid #d2d2d7;border-radius:2mm;overflow:hidden}.f img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover}.f b{display:block;padding:1.6mm 2.5mm;font-weight:600;font-size:10px;border-top:.3mm solid #e5e5ea}
      .h{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:4mm}.h h1{font:600 16px Outfit,Inter,sans-serif;margin:0}.h small{color:#6e6e73}.ft{margin-top:3mm;color:#8e8e93;font-size:9px}
      .bar{position:fixed;top:8px;right:8px}@media print{.bar{display:none}}</style></head><body>
      <div class="bar"><button onclick="print()">Drucken / als PDF sichern</button></div>
      <div class="h"><div><h1>${esc(planName())}</h1><small>3D-Bildmappe · Stand ${today()}</small></div>${brand}</div>
      <div class="g">${shots.map(([t, u]) => `<div class="f"><img src="${u}" alt=""><b>${t}</b></div>`).join('')}</div>
      <div class="ft">Ansichten aus dem Site-Planner. Maße und Höhen gelten wie im Plan.</div></body></html>`;
    const w = win; if (!w) { PL3D.toast('Bitte Pop-ups für diese Seite erlauben', 'error'); return; }
    w.document.open(); w.document.write(html); w.document.close(); PL3D.sfx('ok');
  }

  // Szene für Modell-Exporte „backen“: alles in Weltkoordinaten, Instanzen aufgelöst, gespiegelte Teile mit richtiger Flächenrichtung
  function bake(S, opts) {
    const T = S.THREE, root = new T.Group(); root.name = planName(); const back = wallsFull(S); S.scene.updateMatrixWorld(true);
    const matCache = new Map(), mat = m => { if (matCache.has(m)) return matCache.get(m); const c = m.color ? m.color.clone() : new T.Color('#888'); const n = new T.MeshStandardMaterial({ color: c, roughness: m.roughness != null ? m.roughness : .7, metalness: m.metalness != null ? m.metalness : 0, transparent: !!m.transparent && m.opacity < 1, opacity: m.opacity != null ? m.opacity : 1 }); const ud = m.userData || {}; if (ud.eh) { n.emissive = new T.Color(ud.eh); n.emissiveIntensity = ud.ei || .5; } if (m.side === T.DoubleSide && !opts.noMaps) n.side = T.DoubleSide; if (m.map && !opts.noMaps) n.map = m.map; matCache.set(m, n); return n; };
    const add = (geo, m4, material, name) => { let g = geo.clone(); g.applyMatrix4(m4); if (m4.determinant() < 0) { if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } g.index.needsUpdate = true; } else { g = g.toNonIndexed(); const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } } g.computeVertexNormals(); }
      const me = new T.Mesh(g, mat(Array.isArray(material) ? material[0] : material)); me.name = name || ''; root.add(me); };
    const groups = [...S.groups.entries()]; if (S.paGroup) groups.push(['PA', S.paGroup]);
    groups.forEach(([id, g]) => {
      if (!g.visible) return; const it = S.items.get(id), name = it ? (it.o.label || it.l.name || it.o.lib) : 'PA';
      g.traverse(o => {
        if (!o.isMesh || !o.visible || o.userData.beam && !opts.beams) return; if (o.material && o.material.visible === false) return;
        if (o.isInstancedMesh) { const m = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); add(o.geometry, new T.Matrix4().multiplyMatrices(o.matrixWorld, m), o.material, name); } }
        else add(o.geometry, o.matrixWorld, o.material, name);
      });
    });
    back(); S.scene.updateMatrixWorld(true);
    if (opts.floor && S.floor) { const b = S.box, fl = new T.Mesh(new T.PlaneGeometry(b.x2 - b.x1 + 4, b.y2 - b.y1 + 4).rotateX(-Math.PI / 2).translate((b.x1 + b.x2) / 2, 0, (b.y1 + b.y2) / 2), new T.MeshStandardMaterial({ color: 0xe6e8ec, roughness: .95 })); fl.name = 'Boden'; root.add(fl); }
    return root;
  }
  async function exportModel(S, kind) {
    busy(S, true, kind === 'usdz' ? 'AR-Datei wird erstellt …' : '3D-Modell wird erstellt …'); await new Promise(r => setTimeout(r, 30));
    try {
      const THREE = S.THREE;
      if (kind === 'glb') {
        await loadJs('/js/vendor/three-gltf-exporter.js'); const root = bake(S, { floor: true });
        const out = await new Promise((res, rej) => new THREE.GLTFExporter().parse(root, res, rej, { binary: true }));
        download(new Blob([out], { type: 'model/gltf-binary' }), '3D-Modell GLB', 'glb');
      } else if (kind === 'obj') {
        await loadJs('/js/vendor/three-obj-exporter.js'); const root = bake(S, { floor: true, noMaps: true });
        download(new Blob([new THREE.OBJExporter().parse(root)], { type: 'text/plain' }), '3D-Modell OBJ', 'obj');
      } else if (kind === 'usdz') {
        await loadJs('/js/vendor/fflate.min.js'); await loadJs('/js/vendor/three-usdz-exporter.js');
        // AR erwartet ein handliches Modell: auf dem Tisch ca. 1:50, Ursprung in der Mitte
        const root = bake(S, { floor: true, noMaps: true }), b = S.box, sc = new THREE.Group(); root.position.set(-(b.x1 + b.x2) / 2, 0, -(b.y1 + b.y2) / 2); sc.add(root); sc.scale.setScalar(.02); sc.updateMatrixWorld(true);
        root.traverse(o => { if (o.material) o.material.side = THREE.FrontSide; });
        const data = await new THREE.USDZExporter().parse(sc); download(new Blob([data], { type: 'model/vnd.usdz+zip' }), 'AR-Modell', 'usdz');
      }
      PL3D.sfx('ok');
    } catch (e) { console.error(e); PL3D.toast('Export ging nicht: ' + e.message, 'error'); } finally { busy(S, false); }
  }

  // 360°-Panorama (2:1, equirektangular) vom aktuellen Standpunkt: Würfelkamera, dann per Shader abwickeln
  async function exportPano(S) {
    busy(S, true, '360°-Panorama wird gerechnet …'); await new Promise(r => setTimeout(r, 30));
    const T = S.THREE, R = S.renderer, restore = hideHelpers(S, false);
    try {
      const size = 2048, crt = new T.WebGLCubeRenderTarget(size, { generateMipmaps: false }), cc = new T.CubeCamera(.05, 3000, crt), pos = S.walk ? S.walk.pos.clone() : S.camera.position.clone();
      if (!S.walk && pos.y > 4) { const t = S.controls.target; pos.set(t.x, 1.7, t.z); }
      cc.position.copy(pos); S.scene.add(cc); cc.update(R, S.scene); S.scene.remove(cc);
      const W = 4096, H = 2048, rt = new T.WebGLRenderTarget(W, H), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const m = new T.ShaderMaterial({ uniforms: { map: { value: crt.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform samplerCube map; varying vec2 vUv; void main(){ float lon = (vUv.x - 0.5) * 6.28318530718; float lat = (vUv.y - 0.5) * 3.14159265359; vec3 d = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat)); gl_FragColor = textureCube(map, d); }' });
      sc.add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); const cp = R.clippingPlanes; R.clippingPlanes = [];
      R.setRenderTarget(rt); R.render(sc, cam); const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); R.setRenderTarget(null); R.clippingPlanes = cp;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), id = g.createImageData(W, H); for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(id, 0, 0);
      crt.dispose(); rt.dispose(); m.dispose();
      c.toBlob(b => { download(b, '360-Panorama', 'jpg'); PL3D.sfx('ok'); }, 'image/jpeg', .92);
    } catch (e) { console.error(e); PL3D.toast('Panorama ging nicht: ' + e.message, 'error'); } finally { restore(); busy(S, false); }
  }


  // Rundflug-Video: Kamera kreist 12 s um den Plan, Aufnahme direkt aus der 3D-Fläche (MP4, wo der Browser es kann, sonst WebM)
  async function exportVideo(S) {
    const cv = S.renderer.domElement; if (!cv.captureStream || !window.MediaRecorder) { PL3D.toast('Dieser Browser kann keine Videos aufnehmen', 'error'); return; }
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], type = types.find(t => MediaRecorder.isTypeSupported(t)) || ''; const ext = /mp4/.test(type) ? 'mp4' : 'webm';
    const T = S.THREE, b = S.box, c = new T.Vector3((b.x1 + b.x2) / 2, Math.min(b.top, 3) * .3, (b.y1 + b.y2) / 2), r = Math.max(b.x2 - b.x1, b.y2 - b.y1, 6) * .95, hgt = r * .55, dur = 12;
    const restore = hideHelpers(S, false), wasEnabled = S.controls.enabled; S.controls.enabled = false; S.fly = null; if (S.walk) PL3D.nav.stopWalk(S);
    const rec = new MediaRecorder(cv.captureStream(30), Object.assign({ videoBitsPerSecond: 8e6 }, type ? { mimeType: type } : {})), parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(res => { rec.onstop = res; }); busy(S, true, 'Rundflug wird aufgenommen … (12 s)'); S.wrap.classList.remove('pl3-busy');
    const a0 = Math.atan2(S.camera.position.z - c.z, S.camera.position.x - c.x), t0 = performance.now(); S.recording = true; rec.start(250);
    await new Promise(res => { const step = () => { const t = Math.min(1, (performance.now() - t0) / (dur * 1000)), a = a0 + t * Math.PI * 2, k = .5 - .5 * Math.cos(t * Math.PI * 2); S.camera.position.set(c.x + Math.cos(a) * r, hgt * (1 - .25 * k), c.z + Math.sin(a) * r); S.controls.target.copy(c); S.camera.lookAt(c); S.need = 2; if (t < 1 && PL3D.S() === S) requestAnimationFrame(step); else res(); }; step(); });
    rec.stop(); await done; S.recording = false; S.controls.enabled = wasEnabled; restore(); busy(S, false);
    download(new Blob(parts, { type: type || 'video/webm' }), 'Rundflug', ext); PL3D.sfx('ok'); PL3D.quest && PL3D.quest('export');
  }
  PL3D.exportMenu = (S, btn, menu) => menu(S, btn, `<div class="pl3-mh">Bild</div>
      <button type="button" data-v="png2"><b>Bild (PNG)</b><small>doppelte Bildschirmauflösung, mit Marke</small></button>
      <button type="button" data-v="png4"><b>Bild groß (PNG)</b><small>vierfache Auflösung für Druck und Präsentation</small></button>
      <button type="button" data-v="iso"><b>Isometrie (PNG)</b><small>Parallelperspektive ohne Verzerrung, ganzer Plan</small></button>
      <button type="button" data-v="sheet"><b>Bildmappe</b><small>4 Ansichten auf A4 quer, drucken oder als PDF</small></button>
      <button type="button" data-v="video"><b>Rundflug-Video</b><small>12 s um den Plan herum, MP4 oder WebM</small></button>
      <button type="button" data-v="pano"><b>360°-Panorama</b><small>vom aktuellen Standpunkt, z. B. im Rundgang</small></button>
      <div class="pl3-mh">3D-Modell</div>
      <button type="button" data-v="glb"><b>GLB (glTF)</b><small>Blender, SketchUp, Vectorworks, Capture</small></button>
      <button type="button" data-v="obj"><b>OBJ</b><small>für CAD-Programme</small></button>
      <button type="button" data-v="usdz"><b>USDZ für AR</b><small>auf iPhone/iPad öffnen und auf den Tisch stellen (1:50)</small></button>`,
  v => { if (v === 'png2') exportPng(S, 2); else if (v === 'png4') exportPng(S, 4); else if (v === 'iso') exportIso(S, 2); else if (v === 'sheet') exportSheet(S); else if (v === 'pano') exportPano(S); else if (v === 'video') exportVideo(S); else exportModel(S, v); PL3D.quest && PL3D.quest('export'); });
  PL3D.exp = { viewCam, download, loadJs, renderTo, hideHelpers, exportIso, exportPng, exportSheet, exportModel, exportPano, exportVideo, bake };
})();
