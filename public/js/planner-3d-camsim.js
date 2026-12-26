// Kamera-Simulation: Sensorformat + Brennweite ergeben den Bildwinkel. In 3D zeigt ein Fenster das Bild aus Sicht der Kamera, optional mit Schwenk.
// Die Werte hängen an der Kamera (cf Format, cmm Brennweite, cas Bildformat, cpa Schwenk ± in Grad, cpt Schwenkdauer in s) und gelten in 2D (Sichtkegel) und 3D gleich.
(function () {
  'use strict';
  const FMT = {
    ff: { n: 'Vollformat (36 mm)', w: 36, def: 35, pre: [14, 24, 35, 50, 85, 135] },
    apsc: { n: 'APS-C (Crop 1,5×)', w: 23.6, def: 24, pre: [10, 16, 24, 35, 56] },
    apscc: { n: 'APS-C Canon (Crop 1,6×)', w: 22.3, def: 24, pre: [10, 16, 24, 35, 56] },
    mft: { n: 'Micro Four Thirds (Crop 2×)', w: 17.3, def: 20, pre: [12, 20, 25, 42] },
    s35: { n: 'Super 35 (Cine)', w: 24.9, def: 35, pre: [18, 25, 35, 50, 75] },
    iph: { n: 'iPhone (äquivalente mm)', w: 36, def: 24, pre: [13, 24, 48, 77, 120] }
  };
  const ASP = { '16:9': 16 / 9, '3:2': 3 / 2, '4:3': 4 / 3, '1:1': 1 };
  const CAMRE = /^(cam|camS|camP|camE|ptzCeil|gopro|goproM|osmo|mirrorless|cine|tripodCam|phoneCam|tripodPhone|tripodMirror|tripodCine|gimbalCam|webcam)$/;
  const isCam = (o, l) => !!o && (CAMRE.test(o.lib) || (l && l.base && CAMRE.test(l.base)));
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  function spec(o) {
    const fm = FMT[cfOf(o)] || FMT.ff, f = Math.max(1, +o.cmm || fm.def), asp = ASP[o.cas] || ASP['16:9'], h = 2 * Math.atan(fm.w / (2 * f)), v = 2 * Math.atan(Math.tan(h / 2) / asp);
    return { fm, f, asp, h: deg(h), v: deg(v), eq: f * 36 / fm.w };
  }
  const fmtDeg = x => Math.round(x) + '°';
  window.PL = window.PL || {}; window.PL.camsim = { FMT, ASP, isCam, spec };

  // ─── 3D ───
  const css = document.createElement('style'); css.textContent = `.pl3-cam{position:absolute;left:12px;bottom:44px;width:min(440px,46%);background:transparent;color:var(--text,#1d1d1f);border:2px solid var(--surface,#fff);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.22);z-index:9;font:12px/1.3 Inter,system-ui,sans-serif;overflow:hidden}
.pl3-cam header,.pl3-cam .mv label{display:flex;align-items:center;gap:6px;flex:1}.pl3-cam .mv input[type=range]{flex:1;padding:0;border:0}.pl3-cam .mv input[type=number]{width:64px}.pl3-cam .r{background:var(--surface,#fff)}.pl3-cam header{display:flex;align-items:center;gap:6px;padding:6px 8px;font-weight:600}.pl3-cam header span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pl3-cam header small{font-weight:400;opacity:.7}
.pl3-cam .v{margin:0;aspect-ratio:16/9;background:transparent}
.pl3-cam .r{display:flex;flex-wrap:wrap;gap:6px;padding:7px 8px;align-items:center}.pl3-cam select,.pl3-cam input{font:inherit;padding:3px 5px;border:1px solid var(--border,#d4d7dd);border-radius:6px;background:var(--surface,#fff);color:inherit;min-width:0}.pl3-cam input{width:56px}
.pl3-cam button{font:inherit;padding:4px 9px;border:1px solid var(--border,#d4d7dd);border-radius:6px;background:var(--surface,#fff);color:inherit;cursor:pointer}.pl3-cam button.on{background:#2563eb;color:#fff;border-color:#2563eb}`;
  document.head.appendChild(css);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function kill(S) { if (S.cs && S.cs.hidUi) S.cs.hidUi.forEach(c => { c.style.visibility = ''; }); if (S.cs && S.cs.el) S.cs.el.remove(); S.cs = null; }
  const cfOf = o => o.cf || (/^(phoneCam|tripodPhone)$/.test(o.lib) ? 'iph' : 'ff'); // Handys: Standard-Sensorformat iPhone
  const nrm = v => { v = (((+v || 0) % 360) + 540) % 360 - 180; return Math.round(v * 10) / 10; };
  function sweep(o, t) { const A = +o.cpa || 0, T = Math.max(1, +o.cpt || 8); return A ? A * Math.sin(2 * Math.PI * t / T) : 0; }
  function pose(S, it, t) {
    const g = S.groups.get(it.o.id); if (!g) return null; const o = it.o, d = it.d, lens = g.position.y + (d.h || .5) * ((d.h || 0) > .8 ? .92 : .5), r = rad((+o.r || 0) + sweep(o, t)), p = rad(+o.tilt || 0);
    return { pos: [g.position.x, lens, g.position.z], dir: [Math.sin(r) * Math.cos(p), Math.sin(p), -Math.cos(r) * Math.cos(p)] };
  }
  function show(S, id) {
    const it = S.items.get(id); if (!it || !isCam(it.o, it.l)) return; if (S.cs && S.cs.id === id) return; kill(S);
    const st = S.cs = { id, play: false, t0: 0, off: new Set(S.csOff || []) }, el = st.el = document.createElement('div'); el.className = 'pl3-cam'; S.wrap.appendChild(el);
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'contextmenu', 'keydown'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
    const draw = () => {
      const o = S.items.get(id) && S.items.get(id).o; if (!o) return; const sp = spec(o), nm = (S.C.MAP[o.lib] || {}).name || 'Kamera';
      el.innerHTML = `<header><span>${esc(o.label || nm)} <small>${esc(sp.fm.n.replace(/ \(.*/, ''))} · ${Math.round(sp.f)} mm${sp.fm.w !== 36 ? ' (≙ ' + Math.round(sp.eq) + ' mm KB)' : ''} · ${fmtDeg(sp.h)} × ${fmtDeg(sp.v)}</small></span><button data-a="x" title="Schließen">✕</button></header><div class="v" style="aspect-ratio:${sp.asp}"></div>
      <div class="r"><select data-k="cf" title="Sensorformat">${Object.keys(FMT).map(k => `<option value="${k}" ${k === cfOf(o) ? 'selected' : ''}>${esc(FMT[k].n)}</option>`).join('')}</select><label>mm <input data-k="cmm" type="number" min="2" max="800" step="1" value="${Math.round(sp.f)}"></label><select data-k="cas" title="Bildformat">${Object.keys(ASP).map(k => `<option ${k === (o.cas || '16:9') ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="r mv"><label title="Kamera nach links und rechts drehen (Stativkopf), in 0,1°-Schritten..">Schwenken <input data-s="r" type="range" min="-180" max="180" step="0.1" value="${nrm(o.r)}"><input data-sn="r" type="number" min="-180" max="180" step="0.1" value="${nrm(o.r)}">°</label></div>
      <div class="r mv"><label title="Kamera nach oben und unten neigen (Stativkopf), in 0,1°-Schritten..">Neigen <input data-s="tilt" type="range" min="-180" max="180" step="0.1" value="${+o.tilt || 0}"><input data-sn="tilt" type="number" min="-180" max="180" step="0.1" value="${+o.tilt || 0}">°</label><button data-a="lvl" title="Waagerecht stellen">0°</button></div>
      <div class="r"><label>Schwenk ± <input data-k="cpa" type="number" min="0" max="170" step="5" value="${+o.cpa || 0}">°</label><label><input data-k="cpt" type="number" min="2" max="60" step="1" value="${+o.cpt || 8}"> s</label><button data-a="play" class="${st.play ? 'on' : ''}">${st.play ? '■ Stopp' : '▶ Schwenk'}</button><button data-a="png" title="Aktuelles Kamerabild als PNG speichern">Standbild</button></div>`;
      el.querySelector('[data-a=x]').onclick = () => { S.csOff = (S.csOff || []).concat([id]); kill(S); S.need = 2; };
      el.querySelector('[data-a=play]').onclick = () => { st.play = !st.play; st.t0 = performance.now(); draw(); S.need = 2; };
      el.querySelector('[data-a=lvl]').onclick = () => { S.C.edit(() => { delete o.tilt; }); draw(); S.need = 2; };
      const live = (k, v) => { v = Math.round(v * 10) / 10; o[k] = k === 'r' ? ((v % 360) + 360) % 360 : v; const g = S.groups.get(id); if (g) { if (k === 'r') g.rotation.y = -o.r * Math.PI / 180; else g.traverse(c => { if (c.userData && c.userData.camHead) c.rotation.x = v * Math.PI / 180; }); } S.need = 2; };
      el.querySelectorAll('[data-s]').forEach(inp => { const k = inp.dataset.s, nb = el.querySelector('[data-sn=' + k + ']');
        inp.oninput = () => { nb.value = inp.value; live(k, +inp.value); };
        inp.onchange = () => { const v = Math.round(+inp.value * 10) / 10; S.C.edit(() => { if (k === 'r') { o.r = ((v % 360) + 360) % 360; if (!o.r) delete o.r; } else if (v) o.tilt = v; else delete o.tilt; }); };
        nb.onchange = () => { const mx = 180, v = Math.max(-mx, Math.min(mx, Math.round((+nb.value || 0) * 10) / 10)); inp.value = v; nb.value = v; S.C.edit(() => { if (k === 'r') { o.r = ((v % 360) + 360) % 360; if (!o.r) delete o.r; } else if (v) o.tilt = v; else delete o.tilt; }); S.need = 2; }; });
      el.querySelector('[data-a=png]').onclick = () => still(S);
      el.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => { const k = inp.dataset.k, v = inp.type === 'number' ? (+inp.value || 0) : inp.value; S.C.edit(() => { if (k === 'cf' || k === 'cas') { o[k] = v; if (k === 'cf') delete o.cmm; } else if (k === 'cmm') { o.cmm = Math.max(2, v); } else if (v) o[k] = v; else delete o[k]; }); if (S.cs === st) draw(); S.need = 2; });
    };
    st.draw = draw; draw(); S.need = 2;
  }
  async function still(S) {
    const st = S.cs; if (!st) return; const it = S.items.get(st.id); if (!it || !PL3D.exp || !PL3D.exp.renderTo) return; const sp = spec(it.o), T = S.THREE, w = 1920, h = Math.round(w / sp.asp), cam = mkcam(S, it, sp), t = st.play ? (performance.now() - st.t0) / 1000 : 0;
    aim(cam, pose(S, it, t), sp); const g = S.groups.get(st.id), vis = g.visible; g.visible = false; const restore = PL3D.exp.hideHelpers ? PL3D.exp.hideHelpers(S, true) : () => {};
    try { const c = PL3D.exp.renderTo(S, cam, w, h); c.toBlob(async b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); const pid = new URLSearchParams(location.search).get('id') || ''; a.download = typeof exportName === 'function' ? await exportName({ plan: pid, art: 'Kamerabild', ext: 'png' }, 'Kamerabild') : 'Kamerabild.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }, 'image/png'); } finally { g.visible = vis; restore(); S.need = 2; }
    void T;
  }
  function mkcam(S, it, sp) { const cam = new S.THREE.PerspectiveCamera(sp.v, sp.asp, .05, 3000); return cam; }
  function aim(cam, ps, sp) { if (!ps) return; cam.fov = sp.v; cam.aspect = sp.asp; cam.position.set(ps.pos[0], ps.pos[1], ps.pos[2]); cam.up.set(0, 1, 0); cam.lookAt(ps.pos[0] + ps.dir[0], ps.pos[1] + ps.dir[1], ps.pos[2] + ps.dir[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); }
  const mod = {
    tick(S) {
      if (!S.C || !S.C.sel) return; const sel = [...S.C.sel]; let id = null;
      if (S.cs && S.cs.forced) id = S.cs.id; else if (sel.length === 1) { const it = S.items.get(sel[0]); if (it && isCam(it.o, it.l) && !(S.csOff || []).includes(sel[0])) id = sel[0]; }
      if (!id && !(S.cs && S.cs.forced)) { if (S.cs) kill(S); if (!sel.length) S.csOff = []; return; }
      if (id && (!S.cs || S.cs.id !== id)) show(S, id);
      if (S.cs && S.cs.play) S.need = Math.max(S.need || 0, 2);
    },
    after(S) {
      const st = S.cs; if (!st) return; const it = S.items.get(st.id), v = st.el && st.el.querySelector('.v'); if (!it || !v) return;
      const sp = spec(it.o), R = S.renderer, wr = S.wrap.getBoundingClientRect(), r = v.getBoundingClientRect(); if (r.width < 10) return;
      const cam = st.cam || (st.cam = mkcam(S, it, sp)), t = st.play ? (performance.now() - st.t0) / 1000 : 0; aim(cam, pose(S, it, t), sp);
      // Oberfläche der 3D-Ansicht (Beschriftungen, Griffe, Leisten, Würfel) nicht durch das Kamerabild scheinen lassen
      { const ov = [...S.wrap.children].filter(c => /pl3-(labels|bar|wallpad|cube|hgrip|selbar)/.test(c.className)).flatMap(c => c.classList.contains('pl3-labels') ? [...c.children] : [c]); st.hidUi = st.hidUi || new Set();
        ov.forEach(c => { const q = c.getBoundingClientRect(), hit = q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; if (hit) { c.style.visibility = 'hidden'; st.hidUi.add(c); } else if (st.hidUi.has(c)) { c.style.visibility = ''; st.hidUi.delete(c); } }); }
      const g = S.groups.get(st.id), vis = g && g.visible; if (g) g.visible = false;
      const hid = []; (S.selBoxes || []).concat(S.aids || [], S.grid ? [S.grid] : []).forEach(o => { if (o && o.visible) { o.visible = false; hid.push(o); } }); // Kamerabild ohne Oberfläche: Auswahlrahmen, Hilfen und Raster aus
      const x = r.left - wr.left, y = wr.bottom - r.bottom, oa = R.autoClear; R.autoClear = false; R.setScissorTest(true); R.setScissor(x, y, r.width, r.height); R.setViewport(x, y, r.width, r.height); R.clear(); R.render(S.scene, cam); R.setScissorTest(false); R.setViewport(0, 0, wr.width, wr.height); R.autoClear = oa; if (g) g.visible = vis; hid.forEach(o => { o.visible = true; });
    },
    close(S) { kill(S); }
  };
  if (window.PL3D) PL3D.use(mod);
  // Kamerabild einer Kamera als JPEG-Daten (für den PDF-Bericht), ohne das Fenster zu öffnen
  function shotUrl(S, id, w) {
    const it = S.items.get(id); if (!it || !PL3D.exp || !PL3D.exp.renderTo) return null; const sp = spec(it.o), h = Math.round(w / sp.asp), cam = mkcam(S, it, sp);
    aim(cam, pose(S, it, 0), sp); const g = S.groups.get(id), vis = g.visible; g.visible = false; const restore = PL3D.exp.hideHelpers ? PL3D.exp.hideHelpers(S, true) : () => {};
    try { return { url: PL3D.exp.renderTo(S, cam, w, h).toDataURL('image/jpeg', .88), sp, asp: sp.asp }; } finally { g.visible = vis; restore(); S.need = 2; }
  }
  // Für den Export „3D-Bilder“: Kameras des Plans als Ansichten (gleicher Bildwinkel waagerecht, beliebiges Seitenverhältnis)
  function camList(S) { const out = []; S.items.forEach((it, id) => { if (!isCam(it.o, it.l) || it.o.h3) return; const sp = spec(it.o), nm = it.o.label || (S.C.MAP[it.o.lib] || {}).name || 'Kamera'; out.push({ id, title: nm + ' (Kamerabild)', note: sp.fm.n.replace(/ \(.*/, '') + ' · ' + Math.round(sp.f) + ' mm · ' + fmtDeg(sp.h) + ' × ' + fmtDeg(sp.v) }); }); const cnt = {}; out.forEach(c => { cnt[c.title] = (cnt[c.title] || 0) + 1; }); const k = {}; out.forEach(c => { if (cnt[c.title] > 1) { k[c.title] = (k[c.title] || 0) + 1; c.title = c.title.replace(' (Kamerabild)', ' ' + k[c.title] + ' (Kamerabild)'); } }); return out; }
  function camView(S, id, a) { const it = S.items.get(id); if (!it) return null; const sp = spec(it.o), cam = mkcam(S, it, sp); aim(cam, pose(S, it, 0), sp); cam.aspect = a; cam.fov = deg(2 * Math.atan(Math.tan(rad(sp.h) / 2) / a)); cam.updateProjectionMatrix(); return cam; }
  if (window.PL3D) PL3D.camsim = { camList, camView, shotUrl, open(S, id) { S.csOff = []; kill(S); show(S, id); if (S.cs) S.cs.forced = false; S.need = 3; } };
})();
