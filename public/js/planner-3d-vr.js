// 3D-Ansicht: VR-Begehung (WebXR über SteamVR, z. B. HTC Vive Pro). Kopf drehen = umschauen, Trigger oder Trackpad zielen und loslassen = springen,
// Trackpad links/rechts = 30° drehen, Griff-Taste = nächster Startpunkt (Publikum, Bühne, Raummitte, Türen, FOH).
// Baut auf xr-walk.js auf. Läuft nur über HTTPS oder localhost; der Server liefert sein Zertifikat unter /api/tls/cert.
(function () {
  if (!window.PL3D) return;
  const ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 015.5 6h13A2.5 2.5 0 0121 8.5v6a2.5 2.5 0 01-2.5 2.5h-3.2l-1.8-2.6a1.8 1.8 0 00-3 0L8.7 17H5.5A2.5 2.5 0 013 14.5z"/><circle cx="8" cy="11.5" r="1.6"/><circle cx="16" cy="11.5" r="1.6"/></svg>';

  // Startpunkte aus dem Plan: Publikum (Blick zur Bühne), auf der Bühne (Blick in den Saal), Raummitte, Türen (Blick hinein), FOH
  function points(S) {
    const T = S.THREE, b = S.box, c = { x: (b.x1 + b.x2) / 2, z: (b.y1 + b.y2) / 2 }, out = [], yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
    let st = null; S.items.forEach(it => { if (it.d.kind === 'area' && it.l.layer === 'buehne' && it.d.h >= .2 && (!st || it.w * it.dp > st.w * st.dp)) st = it; });
    if (st) {
      const top = st.d.z + st.d.h, dir = new T.Vector2(c.x - st.o.x, c.z - st.o.y); if (dir.lengthSq() < .01) dir.set(0, 1); dir.normalize();
      const d = Math.max(6, Math.max(st.w, st.dp) * 1.4), px = st.o.x + dir.x * d, pz = st.o.y + dir.y * d;
      out.push({ name: 'Publikum', x: px, y: 0, z: pz, yaw: yawTo(px, pz, st.o.x, st.o.y) });
      out.push({ name: 'Bühne', x: st.o.x, y: top, z: st.o.y, yaw: yawTo(st.o.x, st.o.y, c.x + dir.x * 10, c.z + dir.y * 10) });
    }
    out.push({ name: 'Raummitte', x: c.x, y: 0, z: c.z, yaw: st ? yawTo(c.x, c.z, st.o.x, st.o.y) : 0 });
    S.items.forEach(it => { if (it.o.lib === 'foh') out.push({ name: 'FOH', x: it.o.x, y: 0, z: it.o.y, yaw: st ? yawTo(it.o.x, it.o.y, st.o.x, st.o.y) : 0 }); });
    S.items.forEach(it => { if (it.d.kind !== 'open' || !/door|double|slide|garage/.test((PL3D.lib.OPEN[it.o.lib] || {}).k || '')) return; const a = ((it.o.r || 0) * Math.PI) / 180, nx = -Math.sin(a), nz = Math.cos(a), sgn = ((c.x - it.o.x) * nx + (c.z - it.o.y) * nz) > 0 ? 1 : -1, px = it.o.x + nx * sgn * 1.2, pz = it.o.y + nz * sgn * 1.2; out.push({ name: 'Tür', x: px, y: 0, z: pz, yaw: yawTo(px, pz, c.x, c.z) }); });
    // Innerhalb der Halle bleiben (mind. 1 m Abstand zu den Außenkanten), Blick bleibt aufs Ziel gerichtet
    const cl = (v, a, z) => Math.min(Math.max(v, a), z); out.forEach(p => { const nx = cl(p.x, b.x1 + 1, b.x2 - 1), nz = cl(p.z, b.y1 + 1, b.y2 - 1); p.x = nx; p.z = nz; });
    return out.slice(0, 12);
  }

  // Kurzes Schild vor den Augen (Name des Startpunkts), blendet nach 1,6 s aus
  function sign(S, text) {
    const T = S.THREE, R = S.renderer; if (S.vrSign) { S.scene.remove(S.vrSign); S.vrSign.material.map.dispose(); S.vrSign.material.dispose(); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(14,23,38,.95)'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, 512, 128, 28) : g.rect(0, 0, 512, 128); g.fill(); g.fillStyle = '#fff'; g.font = '600 54px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
    const tex = new T.CanvasTexture(c), sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false })); sp.scale.set(.6, .15, 1); sp.renderOrder = 999;
    const cam = R.xr.getCamera(), p = new T.Vector3().setFromMatrixPosition(cam.matrixWorld), d = new T.Vector3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; d.normalize();
    sp.position.copy(p).addScaledVector(d, 1.6); sp.position.y -= .15; S.scene.add(sp); S.vrSign = sp; S.vrSignT = performance.now();
  }
  // Begehbare Flächen für den Teleport-Bogen: Hallenboden, Bühne, Podeste, Treppen, Tribünen
  function floors(S) { const f = [S.floor]; S.items.forEach((it, id) => { if ((it.d.kind === 'area' && it.d.h < 2.5) || it.d.kind === 'stairs') { const g = S.groups.get(id); if (g) f.push(g); } }); return f; }

  function setup(S) {
    if (S.vr || !window.XRWalk) return;
    const R = S.renderer, cam = S.camera.isPerspectiveCamera ? S.camera : (S.persp || S.camera);
    let pts = [], pi = 0, saved = null;
    const vr = XRWalk.attach(R, S.scene, cam, {
      getFloors: () => floors(S), framebufferScale: 1, eyeHeight: 1.7,
      onSessionStart() {
        S.xr = true; saved = { p: S.camera.position.clone(), t: S.controls.target.clone(), ortho: S.camera.isOrthographicCamera };
        if (saved.ortho && PL3D.nav) PL3D.nav.setOrtho(S, false);
        S.controls.enabled = false; PL3D.xrOff && PL3D.xrOff(); (S.selBoxes || []).forEach(h => { h.visible = false; });
        S.walls.forEach(w => { w.g.scale.y = 1; w.g.visible = true; }); if (S.labelEl) S.labelEl.hidden = true;
        pts = points(S); pi = 0; const p = pts[0]; if (p) vr.setStart(p.x, p.z, p.yaw, p.y);
        S.vrShadow = R.shadowMap.enabled; R.shadowMap.enabled = false;
        R.setAnimationLoop((t, frame) => { vr.update(t, frame); if (S.vrSign && performance.now() - S.vrSignT > 1600) { S.vrSign.material.opacity = Math.max(0, 1 - (performance.now() - S.vrSignT - 1600) / 400); if (S.vrSign.material.opacity <= 0) { S.scene.remove(S.vrSign); S.vrSign = null; } } R.render(S.scene, S.camera); });
        setTimeout(() => S.xr && pts[0] && sign(S, pts[0].name), 600);
        PL3D.hint('VR läuft · Kopf drehen schaut · Trigger zielen und loslassen springt · Trackpad links/rechts dreht · Griff-Taste: nächster Startpunkt'); refresh();
        PL3D.quest && PL3D.quest('walk');
      },
      onSessionEnd() {
        R.setAnimationLoop(null); S.xr = false; R.shadowMap.enabled = !!S.vrShadow; if (S.vrSign) { S.scene.remove(S.vrSign); S.vrSign = null; } S.controls.enabled = true; if (S.labelEl) S.labelEl.hidden = false;
        if (saved) { S.camera.position.copy(saved.p); S.controls.target.copy(saved.t); S.camera.updateProjectionMatrix(); S.controls.update(); if (saved.ortho && PL3D.nav) PL3D.nav.setOrtho(S, true); }
        S.walls.forEach(w => { w.cur = null; }); PL3D.syncSel(); S.need = 3; PL3D.hint(''); refresh();
      }
    });
    // Griff-Taste: der Reihe nach durch die Startpunkte springen
    [0, 1].forEach(i => R.xr.getController(i).addEventListener('squeezestart', () => { if (!pts.length) return; pi = (pi + 1) % pts.length; const p = pts[pi]; vr.teleportTo(p.x, p.y, p.z, p.yaw); setTimeout(() => S.xr && sign(S, p.name), 450); }));
    S.vr = vr; S.vrBtn = vr.button;
    const refresh = () => { const b = S.bar && S.bar.querySelector('[data-b="vr"]'); if (b) { b.classList.toggle('on', !!S.xr); b.querySelector('span').textContent = S.xr ? 'VR beenden' : 'VR'; } };
  }

  // Hilfe, wenn VR nicht startet: was fehlt, und wie man es behebt (SteamVR, HTTPS, Zertifikat)
  async function vrMenu(S, btn) {
    const secure = window.isSecureContext, xr = !!navigator.xr; let ok = false; try { ok = xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { ok = false; }
    if (ok && secure) { S.vr.enter(); return; }
    let info = {}; try { info = await (await fetch('/api/tls/info')).json(); } catch (e) { /* egal */ }
    const httpsUrl = info.https_port ? `https://${location.hostname}:${info.https_port}${location.pathname}${location.search}` : '';
    const st = (good, t) => `<div class="pl3-vrst ${good ? 'good' : 'bad'}"><i>${good ? '✓' : '!'}</i><span>${t}</span></div>`;
    PL3D.nav.menu(S, btn, `<div class="pl3-mh">VR-Begehung (SteamVR)</div>` +
      st(secure, secure ? 'Sichere Verbindung' : 'Diese Seite läuft ohne HTTPS. VR geht nur über HTTPS.') +
      st(xr, xr ? 'Browser kann WebXR' : 'Browser ohne WebXR: Chrome oder Edge unter Windows nutzen') +
      st(ok, ok ? 'VR-Brille gefunden' : 'Keine VR-Brille gefunden: SteamVR starten, Brille an') +
      (!secure && httpsUrl ? `<button type="button" data-v="https"><b>Sichere Adresse öffnen</b><small>${httpsUrl.replace(/^https:\/\//, '').slice(0, 60)}</small></button><button type="button" data-v="cert"><b>Zertifikat herunterladen</b><small>einmal auf dem VR-PC installieren, dann keine Warnung</small></button>` : '') +
      `<div class="pl3-vrhelp"><b>Einmalig auf dem VR-PC</b><ol><li>SteamVR starten, in SteamVR unter Einstellungen → OpenXR „SteamVR als OpenXR-Laufzeit“ setzen.</li><li>Zertifikat herunterladen, doppelklicken, „Zertifikat installieren“ → Lokaler Computer → „Vertrauenswürdige Stammzertifizierungsstellen“.</li><li>TechWaWi in Chrome oder Edge über die sichere Adresse öffnen, Plan in 3D, dann „VR“.</li></ol><b>In der Brille</b><ul><li>Kopf drehen: umschauen</li><li>Trigger oder Trackpad gedrückt halten: zielen, loslassen: springen</li><li>Trackpad links/rechts klicken: 30° drehen</li><li>Griff-Taste: nächster Startpunkt</li></ul></div>` +
      (ok && !secure ? '' : ok ? '<button type="button" data-v="go"><b>VR starten</b></button>' : '<button type="button" data-v="retry" data-keep="1"><b>Erneut prüfen</b></button>'),
    v => { if (v === 'https') location.href = httpsUrl; else if (v === 'cert') location.href = '/api/tls/cert'; else if (v === 'go') S.vr.enter(); else if (v === 'retry') { PL3D.nav.closeMenu(S); vrMenu(S, btn); } });
  }

  PL3D.use({
    open(S) {
      const g = document.createElement('div'); g.className = 'pl3-grp'; g.innerHTML = `<button type="button" data-b="vr" title="In VR ansehen (SteamVR, z. B. HTC Vive Pro)">${ICON}<span>VR</span></button>`;
      S.bar && S.bar.appendChild(g);
      g.addEventListener('click', e => { e.stopPropagation(); if (S.xr) { S.vr && S.vr.exit(); return; } try { setup(S); } catch (err) { console.error(err); PL3D.toast('VR konnte nicht vorbereitet werden: ' + err.message, 'error'); return; } if (S.menuBtn && S.menuBtn.dataset.b === 'vr') return PL3D.nav.closeMenu(S); vrMenu(S, e.target.closest('button')); });
    },
    close(S) { if (S.vr) { try { S.vr.exit(); S.vr.dispose(); } catch (e) { /* egal */ } S.renderer.setAnimationLoop(null); } }
  });
  PL3D.vrPoints = points;
})();
