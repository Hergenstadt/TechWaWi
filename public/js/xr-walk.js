/*
 * XRWalk – VR-Begehung fuer three.js r147 (UMD-Build, globales THREE, kein ES-Modul).
 * Getestet gegen die r147-API: renderer.xr.getController / getControllerGrip,
 * getReferenceSpace / setReferenceSpace, setReferenceSpaceType, setFramebufferScaleFactor.
 *
 * Einbindung:
 *   <script src="three.min.js"></script>   (r147)
 *   <script src="vr-snippet.js"></script>
 *
 *   const vr = XRWalk.attach(renderer, scene, camera, {
 *     getFloors: () => [bodenMesh1, bodenMesh2],   // begehbare Flaechen (Mesh oder Group)
 *     start: { x: 0, z: 5, yaw: 0 },                // Startpunkt (Blickrichtung yaw in rad, 0 = -Z)
 *     floorY: 0,                                    // Hoehe des Bodens am Startpunkt
 *     onSessionStart: () => { cancelAnimationFrame(rafId); renderer.setAnimationLoop(loop); },
 *     onSessionEnd:   () => { renderer.setAnimationLoop(null); rafId = requestAnimationFrame(desktopLoop); }
 *   });
 *   document.body.appendChild(vr.button);
 *   function loop(t, frame) { vr.update(t, frame); renderer.render(scene, camera); }
 *
 * Hinweis: Im VR-Modus MUSS renderer.setAnimationLoop benutzt werden (90 Hz der Brille),
 * window.requestAnimationFrame laeuft waehrend einer XR-Session nicht/zu langsam.
 */
(function (global) {
  'use strict';

  var T = null; // THREE wird erst beim attach() gebraucht (die App lädt three.js bei Bedarf nach)

  var DEG = Math.PI / 180;

  function attach(renderer, scene, camera, opts) {
    T = global.THREE; if (!T) throw new Error('THREE fehlt');
    opts = opts || {};
    var cfg = {
      getFloors: opts.getFloors || function () { return []; },
      snapAngle: (opts.snapAngle != null ? opts.snapAngle : 30) * DEG,
      arcSpeed: opts.arcSpeed || 7,          // m/s Abwurfgeschwindigkeit der Parabel
      gravity: opts.gravity || 9.81,
      arcSegments: opts.arcSegments || 48,
      arcStep: opts.arcStep || 0.04,         // s pro Segment -> ~1.9 s Flugzeit
      maxSlope: opts.maxSlope != null ? opts.maxSlope : 0.7, // Mindest-normal.y (ca. 45 Grad)
      fade: opts.fade !== false,
      fadeTime: opts.fadeTime || 0.12,       // s je Richtung
      framebufferScale: opts.framebufferScale || 1.0,
      eyeHeight: opts.eyeHeight || 1.65,     // nur Fallback, falls 'local-floor' fehlt
      rayLength: opts.rayLength || 3,
      colorOk: opts.colorOk != null ? opts.colorOk : 0x33ccff,
      colorBad: opts.colorBad != null ? opts.colorBad : 0xff4444,
      onSessionStart: opts.onSessionStart || function () {},
      onSessionEnd: opts.onSessionEnd || function () {}
    };

    var start = { x: 0, z: 0, yaw: 0, y: opts.floorY || 0 };
    if (opts.start) setStart(opts.start.x, opts.start.z, opts.start.yaw, opts.start.y);

    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');

    // ---------- Zustand ----------
    var session = null;
    var baseSpace = null;               // Referenzraum direkt nach Session-Start
    var rig = new T.Matrix4();          // Welt <- Basisraum (Position + Drehung des "Spielers")
    var extraY = 0;                     // Augenhoehe, falls nur 'local' verfuegbar
    var needRecenter = false;           // beim ersten gueltigen Pose-Frame Kopf auf Startpunkt
    var lastTime = 0;

    var tmpM = new T.Matrix4(), tmpM2 = new T.Matrix4();
    var tmpV = new T.Vector3(), tmpV2 = new T.Vector3(), tmpQ = new T.Quaternion(), tmpS = new T.Vector3();
    var raycaster = new T.Raycaster();

    // ---------- Visuals ----------
    var arcPositions = new Float32Array((cfg.arcSegments + 1) * 3);
    var arcGeom = new T.BufferGeometry();
    arcGeom.setAttribute('position', new T.BufferAttribute(arcPositions, 3));
    var arcMat = new T.LineBasicMaterial({ color: cfg.colorOk, transparent: true, opacity: 0.9, depthTest: false });
    var arcLine = new T.Line(arcGeom, arcMat);
    arcLine.frustumCulled = false;
    arcLine.renderOrder = 998;
    arcLine.visible = false;
    scene.add(arcLine);

    var marker = new T.Group();
    var ringMat = new T.MeshBasicMaterial({ color: cfg.colorOk, transparent: true, opacity: 0.85, depthTest: false, side: T.DoubleSide });
    var ring = new T.Mesh(new T.RingGeometry(0.22, 0.3, 40).rotateX(-Math.PI / 2), ringMat);
    var dot = new T.Mesh(new T.CircleGeometry(0.05, 16).rotateX(-Math.PI / 2), ringMat);
    ring.renderOrder = dot.renderOrder = 999;
    marker.add(ring); marker.add(dot);
    marker.visible = false;
    scene.add(marker);

    var fadeMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: T.BackSide });
    var fadeSphere = new T.Mesh(new T.SphereGeometry(0.4, 16, 8), fadeMat);
    fadeSphere.renderOrder = 1000;
    fadeSphere.frustumCulled = false;
    fadeSphere.visible = false;
    scene.add(fadeSphere);
    var fade = { phase: 0, t: 0, action: null }; // phase 0=aus,1=abdunkeln,2=aufhellen

    function makeRay() {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0, -1], 3));
      g.setAttribute('color', new T.Float32BufferAttribute([0.8, 0.9, 1, 0, 0, 0], 3));
      var l = new T.Line(g, new T.LineBasicMaterial({ vertexColors: true, blending: T.AdditiveBlending, transparent: true }));
      l.name = 'xrwalk-ray';
      l.scale.z = cfg.rayLength;
      return l;
    }
    function makeGripStub() {
      // einfacher Platzhalter statt heruntergeladenem Controller-Modell
      var m = new T.Mesh(new T.CylinderGeometry(0.018, 0.024, 0.16, 12).rotateX(Math.PI / 2).translate(0, 0, 0.05),
        new T.MeshBasicMaterial({ color: 0x444a55 }));
      m.name = 'xrwalk-grip';
      return m;
    }

    // ---------- Controller ----------
    var hands = [0, 1].map(function (i) {
      var ctrl = renderer.xr.getController(i);       // Zielstrahl-Raum (targetRaySpace)
      var grip = renderer.xr.getControllerGrip(i);   // Griff-Raum
      var h = {
        index: i, ctrl: ctrl, grip: grip, source: null, gamepad: null, handedness: '',
        ray: null, aiming: false, aimBy: null, hit: null, snapLatch: false, padWasPressed: false
      };
      ctrl.addEventListener('connected', function (e) {
        h.source = e.data; h.gamepad = e.data.gamepad || null; h.handedness = e.data.handedness || '';
        if (e.data.targetRayMode === 'tracked-pointer' && !h.ray) { h.ray = makeRay(); ctrl.add(h.ray); }
        if (opts.gripStub !== false && !grip.getObjectByName('xrwalk-grip')) grip.add(makeGripStub());
      });
      ctrl.addEventListener('disconnected', function () {
        if (h.ray) { ctrl.remove(h.ray); h.ray = null; }
        var s = grip.getObjectByName('xrwalk-grip'); if (s) grip.remove(s);
        h.source = h.gamepad = null; h.aiming = false;
      });
      // Trigger = 'select' bei Vive (selectComponentId = xr-standard-trigger)
      ctrl.addEventListener('selectstart', function () { beginAim(h, 'trigger'); });
      ctrl.addEventListener('selectend', function () { if (h.aimBy === 'trigger') endAim(h); });
      scene.add(ctrl); scene.add(grip);
      return h;
    });

    function beginAim(h, by) {
      if (h.aiming) return;
      hands.forEach(function (o) { if (o !== h) o.aiming = false; });
      h.aiming = true; h.aimBy = by; h.hit = null;
    }
    function endAim(h) {
      var hit = h.aiming ? h.hit : null;
      h.aiming = false; h.aimBy = null; h.hit = null;
      arcLine.visible = marker.visible = false;
      if (hit) teleportHeadTo(hit.x, hit.y, hit.z);
    }

    // ---------- Referenzraum ----------
    function applyRig() {
      if (!baseSpace || typeof XRRigidTransform === 'undefined') return;
      // Welt = rig * Basis  ->  Offset-Raum braucht inverse(rig)  (vgl. Beispiel: offset = -INTERSECTION)
      tmpM.copy(rig).invert();
      tmpM.decompose(tmpV, tmpQ, tmpS);
      var t = new XRRigidTransform({ x: tmpV.x, y: tmpV.y, z: tmpV.z, w: 1 },
        { x: tmpQ.x, y: tmpQ.y, z: tmpQ.z, w: tmpQ.w });
      renderer.xr.setReferenceSpace(baseSpace.getOffsetReferenceSpace(t));
    }

    // Kopfposition im Basisraum (aus aktuellem Frame, sonst aus XR-Kamera)
    function headInBase(frame, out) {
      frame = frame || renderer.xr.getFrame();
      if (frame && baseSpace) {
        var pose = frame.getViewerPose(baseSpace);
        if (pose) { var p = pose.transform.position; return out.set(p.x, p.y, p.z); }
      }
      var cam = renderer.xr.getCamera();
      out.setFromMatrixPosition(cam.matrixWorld);
      return out.applyMatrix4(tmpM2.copy(rig).invert());
    }
    function headWorld(out) { headInBase(null, out); return out.applyMatrix4(rig); }

    function rigYaw() { tmpM.copy(rig).decompose(tmpV2, tmpQ, tmpS); var e = new T.Euler().setFromQuaternion(tmpQ, 'YXZ'); return e.y; }

    // Kopf (horizontal) an Zielpunkt bringen, Boden auf Zielhoehe
    function doTeleport(x, y, z, yawAbs) {
      var hb = headInBase(null, new T.Vector3());
      var yaw = yawAbs != null ? yawAbs : rigYaw();
      var R = new T.Matrix4().makeRotationY(yaw);
      var hr = new T.Vector3(hb.x, 0, hb.z).applyMatrix4(R);
      rig.makeTranslation(x - hr.x, y + extraY, z - hr.z).multiply(R);
      applyRig();
    }
    function teleportHeadTo(x, y, z, yawAbs) {
      if (cfg.fade) startFade(function () { doTeleport(x, y, z, yawAbs); });
      else doTeleport(x, y, z, yawAbs);
    }
    function snapTurn(dir) { // dir: +1 links, -1 rechts
      var h = headWorld(new T.Vector3());
      var m = new T.Matrix4().makeTranslation(h.x, 0, h.z)
        .multiply(new T.Matrix4().makeRotationY(dir * cfg.snapAngle))
        .multiply(new T.Matrix4().makeTranslation(-h.x, 0, -h.z));
      rig.premultiply(m);
      applyRig();
    }

    function startFade(action) {
      if (fade.phase === 1) { fade.action = action; return; }
      fade.phase = 1; fade.t = 0; fade.action = action; fadeSphere.visible = true;
    }
    function updateFade(dt) {
      if (fade.phase === 0) return;
      fade.t += dt;
      var k = Math.min(1, fade.t / cfg.fadeTime);
      if (fade.phase === 1) {
        fadeMat.opacity = k;
        if (k >= 1) { if (fade.action) fade.action(); fade.action = null; fade.phase = 2; fade.t = 0; }
      } else {
        fadeMat.opacity = 1 - k;
        if (k >= 1) { fade.phase = 0; fadeSphere.visible = false; }
      }
      headWorld(fadeSphere.position);
    }

    // ---------- Parabel ----------
    var pA = new T.Vector3(), pB = new T.Vector3(), vel = new T.Vector3(), seg = new T.Vector3(), nrm = new T.Vector3(), nMat = new T.Matrix3();
    function computeArc(h) {
      var c = h.ctrl;
      c.updateMatrixWorld(true); // Pose dieses Frames (sonst 1 Frame Verzug)
      pA.setFromMatrixPosition(c.matrixWorld);
      vel.set(0, 0, -1).transformDirection(c.matrixWorld).multiplyScalar(cfg.arcSpeed);
      var floors = cfg.getFloors() || [];
      var n = 0, hit = null, g = cfg.gravity, dt = cfg.arcStep;
      arcPositions[0] = pA.x; arcPositions[1] = pA.y; arcPositions[2] = pA.z;
      var o = pA.clone();
      for (var i = 1; i <= cfg.arcSegments; i++) {
        var t = i * dt;
        pB.set(o.x + vel.x * t, o.y + vel.y * t - 0.5 * g * t * t, o.z + vel.z * t);
        seg.subVectors(pB, pA); var len = seg.length();
        if (len > 1e-6 && floors.length) {
          raycaster.set(pA, seg.divideScalar(len)); raycaster.near = 0; raycaster.far = len;
          var hits = raycaster.intersectObjects(floors, true);
          if (hits.length) {
            var it = hits[0], ok = true;
            if (it.face) { nMat.getNormalMatrix(it.object.matrixWorld); nrm.copy(it.face.normal).applyMatrix3(nMat).normalize(); ok = nrm.y >= cfg.maxSlope; }
            hit = { point: it.point.clone(), ok: ok };
            n = i; arcPositions[i * 3] = it.point.x; arcPositions[i * 3 + 1] = it.point.y; arcPositions[i * 3 + 2] = it.point.z;
            break;
          }
        }
        arcPositions[i * 3] = pB.x; arcPositions[i * 3 + 1] = pB.y; arcPositions[i * 3 + 2] = pB.z;
        n = i; pA.copy(pB);
      }
      arcGeom.setDrawRange(0, n + 1);
      arcGeom.attributes.position.needsUpdate = true;
      arcGeom.computeBoundingSphere();
      return hit;
    }

    // ---------- Gamepad (Vive-Trackpad, Thumbsticks) ----------
    function readPad(h) {
      var gp = h.source && h.source.gamepad; // Referenz pro Frame neu holen
      if (!gp) return;
      var b = gp.buttons || [], a = gp.axes || [];
      // xr-standard: axes[0/1] = Touchpad, axes[2/3] = Thumbstick; buttons[2] = Touchpad-Klick, [3] = Stick-Klick
      var padX = a.length > 0 ? a[0] : 0, padY = a.length > 1 ? a[1] : 0;
      var stickX = a.length > 2 ? a[2] : 0;
      var padPressed = !!(b[2] && b[2].pressed);
      var hasStick = a.length >= 4 && Math.abs(stickX) + Math.abs(a[3]) > 0.0001;

      // Trackpad-Klick links/rechts -> Snap-Turn, Mitte/oben/unten -> Teleport-Zielen
      if (padPressed && !h.padWasPressed) {
        if (padX < -0.5) snapTurn(+1);
        else if (padX > 0.5) snapTurn(-1);
        else beginAim(h, 'pad');
      }
      if (!padPressed && h.padWasPressed && h.aimBy === 'pad') endAim(h);
      h.padWasPressed = padPressed;

      // Thumbstick (Index/Touch/WMR): links/rechts kippen = Snap-Turn, nach vorn = Zielen
      if (hasStick) {
        var sy = a[3];
        if (!h.snapLatch && Math.abs(stickX) > 0.7) { snapTurn(stickX < 0 ? +1 : -1); h.snapLatch = true; }
        if (h.snapLatch && Math.abs(stickX) < 0.3) h.snapLatch = false;
        if (sy < -0.7 && !h.aiming) beginAim(h, 'stick');
        if (h.aimBy === 'stick' && sy > -0.3) endAim(h);
      }
      void padY;
    }

    // ---------- pro Frame ----------
    function update(time, frame) {
      if (!renderer.xr.isPresenting) return;
      var now = (time != null ? time : performance.now()) / 1000;
      var dt = lastTime ? Math.min(0.1, now - lastTime) : 0; lastTime = now;

      if (needRecenter) {
        frame = frame || renderer.xr.getFrame();
        if (frame && baseSpace && frame.getViewerPose(baseSpace)) {
          needRecenter = false;
          doTeleport(start.x, start.y, start.z, start.yaw);
        }
      }

      var active = null;
      hands.forEach(function (h) { readPad(h); if (h.aiming) active = h; });
      hands.forEach(function (h) { if (h.ray) h.ray.visible = !h.aiming; });

      if (active) {
        var hit = computeArc(active);
        arcLine.visible = true;
        var col = hit && hit.ok ? cfg.colorOk : cfg.colorBad;
        arcMat.color.setHex(col); ringMat.color.setHex(col);
        if (hit) { marker.position.copy(hit.point); marker.position.y += 0.01; marker.visible = true; }
        else marker.visible = false;
        active.hit = hit && hit.ok ? hit.point : null;
      } else { arcLine.visible = false; marker.visible = false; }

      updateFade(dt);
    }

    // ---------- Startpunkt ----------
    function setStart(x, z, yaw, y) {
      start.x = x || 0; start.z = z || 0; start.yaw = yaw || 0;
      if (y != null) start.y = y;
      if (session && baseSpace) doTeleport(start.x, start.y, start.z, start.yaw);
    }

    // ---------- Session ----------
    function onSessionEnded() {
      if (session) session.removeEventListener('end', onSessionEnded);
      session = null; baseSpace = null; lastTime = 0;
      hands.forEach(function (h) { h.aiming = false; });
      arcLine.visible = marker.visible = fadeSphere.visible = false; fade.phase = 0;
      setLabel('In VR ansehen', true);
      try { cfg.onSessionEnd(); } catch (e) { console.error(e); }
    }

    function enter() {
      if (session) { session.end(); return; }
      if (!navigator.xr) return;
      var init = { optionalFeatures: ['local-floor', 'bounded-floor'] };
      setLabel('VR wird gestartet …', false);
      navigator.xr.requestSession('immersive-vr', init).then(function (s) {
        // Fallback, falls Laufzeit kein 'local-floor' liefert (enabledFeatures ab Chrome ~116)
        var feats = s.enabledFeatures;
        var floorOk = !feats || feats.indexOf('local-floor') !== -1;
        renderer.xr.setReferenceSpaceType(floorOk ? 'local-floor' : 'local');
        extraY = floorOk ? 0 : cfg.eyeHeight;
        renderer.xr.setFramebufferScaleFactor(cfg.framebufferScale);
        session = s;
        s.addEventListener('end', onSessionEnded);
        return renderer.xr.setSession(s).then(function () {
          baseSpace = renderer.xr.getReferenceSpace(); // ungeoffsetter Raum
          rig.identity();
          needRecenter = true;
          if (baseSpace.addEventListener) baseSpace.addEventListener('reset', function () { applyRig(); });
          setLabel('VR beenden', true);
          try { cfg.onSessionStart(s); } catch (e) { console.error(e); }
        });
      }).catch(function (err) {
        console.warn('XRWalk: requestSession fehlgeschlagen', err);
        session = null;
        setLabel('Keine VR-Brille gefunden – SteamVR starten', true);
      });
    }

    // ---------- Button ----------
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'XRWalkButton';
    var bs = button.style;
    bs.position = 'absolute'; bs.bottom = '20px'; bs.left = '50%'; bs.transform = 'translateX(-50%)';
    bs.padding = '12px 18px'; bs.border = '1px solid #fff'; bs.borderRadius = '6px';
    bs.background = 'rgba(0,0,0,0.45)'; bs.color = '#fff'; bs.font = '600 14px system-ui, sans-serif';
    bs.zIndex = '999'; bs.maxWidth = 'calc(100% - 32px)';
    function setLabel(txt, clickable) { button.textContent = txt; button.disabled = !clickable; bs.cursor = clickable ? 'pointer' : 'default'; bs.opacity = clickable ? '1' : '0.7'; }

    var supported = false;
    function check() {
      if (session) return;
      if (global.isSecureContext === false) { setLabel('VR braucht HTTPS oder localhost', false); return; }
      if (!navigator.xr) { setLabel('Browser ohne WebXR – Chrome oder Edge nutzen', false); return; }
      navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
        supported = ok;
        if (session) return;
        if (ok) setLabel('In VR ansehen', true);
        else setLabel('Keine VR-Brille gefunden – SteamVR starten', true); // klickbar = erneut pruefen
      }).catch(function (e) {
        console.warn('XRWalk: isSessionSupported', e);
        setLabel('VR nicht erlaubt (Berechtigung/Policy)', false);
      });
    }
    button.addEventListener('click', function () {
      if (session) { session.end(); return; }
      if (!supported) { check(); return; }
      enter();
    });
    check();
    if (navigator.xr && navigator.xr.addEventListener) navigator.xr.addEventListener('devicechange', check);
    var pollId = setInterval(function () { if (!supported && !session) check(); }, 4000);

    return {
      button: button,
      update: update,
      setStart: setStart,
      teleportTo: function (x, y, z, yaw) { if (session) teleportHeadTo(x, y, z, yaw); },
      snapTurn: snapTurn,
      enter: enter,
      exit: function () { if (session) session.end(); },
      isPresenting: function () { return !!session; },
      dispose: function () {
        clearInterval(pollId);
        [arcLine, marker, fadeSphere].forEach(function (o) { scene.remove(o); });
        hands.forEach(function (h) { scene.remove(h.ctrl); scene.remove(h.grip); });
        if (button.parentNode) button.parentNode.removeChild(button);
      }
    };
  }

  global.XRWalk = { attach: attach, version: '1.0.0-r147' };
})(typeof window !== 'undefined' ? window : this);
