/* ═══════════════════════════════════════════════════════════════════════════
   TechWaWi – Rundgang / Einführung (seit 3.59)
   Spotlight-Rundgang über die Übersicht: hebt nacheinander die wichtigsten
   Bereiche hervor und erklärt sie in einer kleinen Karte daneben.
   Auf dem Handy wird dafür das „Mehr“-Menü automatisch geöffnet.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  const isMobile = () => window.matchMedia('(max-width: 900px)').matches;
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CLs = () => { try { return CL(); } catch (e) { return { s: 'Case', p: 'Cases' }; } };

  function steps() {
    const u = getCurrentUser() || {};
    const admin = u.role === 'admin';
    const cl = CLs();
    return [
      { brand: true, title: `Willkommen, ${u.name || ''}!`, text: 'In gut zwei Minuten zeigen wir dir, wo du was findest: Artikel, ' + cl.p + ', Projekte, Kalender, den Scanner und dein Konto. Mit „Weiter“ oder der Pfeiltaste geht es voran.', icon: 'sparkles' },
      { target: '#nav-dashboard', drawer: true, title: 'Übersicht', text: 'Dein Startpunkt. Hier siehst du auf einen Blick, wie viel verfügbar ist, was gerade unterwegs ist, die nächsten Termine, laufende Projekte und was Aufmerksamkeit braucht (z. B. Defektes).' },
      { target: 'button[title="Übersicht anpassen"]', title: 'Übersicht anpassen', text: 'Über dieses Symbol stellst du dir die Übersicht selbst zusammen: Für jeden Platz wählst du aus, welche Zahl oder Liste dort stehen soll. Das gilt nur für dich.' },
      { target: '#nav-items', drawer: true, title: 'Artikel', text: 'Alles Equipment. Suchen, nach Status, Kategorie und Lagerort filtern und zwischen Kachel-, Listen- und Tabellenansicht wechseln. Mit „+ Artikel“ legst du Neues an – der QR-Code entsteht automatisch. In jedem Artikel siehst du Zustand, Zubehör, Verlauf und kannst das Etikett drucken.' },
      { target: '#nav-cases', drawer: true, title: cl.p, text: `Ein ${cl.s} fasst mehrere Artikel zusammen (z. B. ein Mikrofon-Koffer). Wird der ${cl.s} gescannt, kannst du ihn mit allem Inhalt auf einmal aus- und zurückbuchen.` },
      { target: '#nav-projects', drawer: true, title: 'Projekte', text: 'Für Veranstaltungen und Produktionen: Zeitraum festlegen, Equipment hinzufügen und mit „Packen & Zurück“ per Scanner ein- und ausbuchen. Ganz unten prüfst du zum Schluss, ob alles wieder da ist, und schließt das Projekt ab.' },
      { target: '#nav-calendar', drawer: true, title: 'Kalender', text: 'Termine (z. B. Aufbau, Show, Abbau) und Vormerkungen. Mit einer Vormerkung reservierst du Equipment für einen Zeitraum – so sieht jeder, dass es dann nicht frei ist.' },
      ...(getPerm('cables') > 0 ? [{ target: '#nav-cables', drawer: true, title: 'Kabel & Material', text: 'Kabel und Material werden als Menge geführt, nicht einzeln: Kabelart und Länge anlegen, in Kisten einbuchen, mit „−“ und „+“ entnehmen. Unter „Unterwegs“ siehst du, was draußen ist, Packlisten buchen alles fürs Projekt auf einmal aus. Kabel-Etiketten druckst du direkt aus der Seite.' }] : []),
      ...(getPerm('files') > 0 ? [{ target: '#nav-files', drawer: true, title: 'Dateien', text: 'Eine Ablage wie eine kleine Cloud für Presets, gespeicherte Shows und Cheatsheets. Dateien einfach auf die Seite ziehen oder auf einen Ordner, PDFs und Bilder direkt ansehen. Gelöschtes landet im Papierkorb.' }] : []),
      { target: isMobile() ? '.mobile-nav-scan' : '#nav-scan', drawer: false, title: 'Scanner: Aus- und Einchecken', text: 'Der schnellste Weg: QR-Code am Gerät mit der Kamera scannen (oder Namen eintippen). Ist der Artikel frei, buchst du ihn mit einem Tipp auf deinen Namen aus – optional gleich für ein Projekt. Ist er ausgeliehen, erscheint „Zurückgeben“. Fertig.' },
      { target: '#nav-history', drawer: true, title: 'Verlauf', text: 'Wer hat wann was ausgeliehen und zurückgegeben – zum Nachschauen, wenn mal etwas fehlt.' },
      { target: '#nav-trash', drawer: true, title: 'Papierkorb', text: 'Versehentlich gelöscht? Artikel, Projekte, Dateien und mehr bleiben hier 30 Tage und lassen sich wiederherstellen.' },
      ...(admin ? [{ target: '#nav-settings', drawer: true, title: 'Einstellungen (nur Admins)', text: 'Nutzer, Rollen & Rechte, Lagerorte, Kategorien, Sicherungen, Updates und das Feedback-Board. Hier kannst du auch festlegen, dass jemand diese Einführung verpflichtend machen muss.' }] : []),
      { target: '.sidebar-user button[title="Passwort ändern"]', drawer: true, title: 'Passwort ändern', text: 'Über den Schlüssel neben deinem Namen änderst du jederzeit dein Passwort. Bitte nutze eins, das du nirgendwo sonst verwendest.' },
      { target: '.sidebar-user button[title="Abmelden"]', drawer: true, title: 'Abmelden', text: 'Hier meldest du dich ab – wichtig auf fremden oder geteilten Geräten. Nach längerer Inaktivität meldet TechWaWi dich zur Sicherheit automatisch ab.' },
      { target: '.sidebar .theme-switch', drawer: true, title: 'Hell oder dunkel', text: 'Darstellung wie das System, immer hell oder immer dunkel – ganz wie du magst.' },
      { target: '#nav-help', drawer: true, title: 'Hilfe & Einführung', text: 'Alles hier noch einmal zum Nachlesen, mit kurzen Anleitungen zu Scannen, Projekten und Co. Dort kannst du diesen Rundgang auch jederzeit wiederholen.' },
      { title: 'Geschafft!', text: 'Das waren die Grundlagen. Tipp für den Alltag: Am Handy einfach unten auf „Scanner“ tippen, Code scannen, fertig. Bei Fragen hilft die Seite „Hilfe & Einführung“.', icon: 'check', final: true }
    ];
  }

  let st = null; // laufender Rundgang

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

  function setDrawer(open) {
    const sb = document.getElementById('sidebar');
    if (!sb) return;
    sb.classList.toggle('open', open);
    document.body.classList.toggle('sidebar-open', open);
  }

  function visible(t) {
    if (!t) return false;
    const r = t.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(t).visibility !== 'hidden';
  }

  function resolve(step) {
    if (!step.target) return null;
    return document.querySelector(step.target);
  }

  function start(opts = {}) {
    if (st) return;
    const all = steps();
    const mandatory = !!opts.mandatory;
    const root = el('div', 'tour-root' + (reduce() ? ' no-motion' : ''));
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Rundgang durch TechWaWi');
    const block = el('div', 'tour-block');
    const hole = el('div', 'tour-hole');
    const pop = el('div', 'tour-pop');
    root.append(block, hole, pop);
    document.body.appendChild(root);
    document.body.classList.add('tour-open');
    st = { all, i: 0, mandatory, root, hole, pop, onDone: opts.onDone };
    // Pflicht: Klicks außerhalb der Karte gehen ins Leere
    block.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); pop.classList.remove('nudge'); void pop.offsetWidth; pop.classList.add('nudge'); });
    window.addEventListener('resize', place);
    window.addEventListener('keydown', onKey, true);
    show(0);
  }

  function onKey(e) {
    if (!st) return;
    if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest('.tour-pop input'))) { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (!st.mandatory) finish(false); }
    else if (e.key === 'Tab') { // Fokus in der Karte halten
      const f = [...st.pop.querySelectorAll('button, input, a')];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }

  function show(i) {
    const { all } = st;
    // Schritte ohne sichtbares Ziel (fehlende Rechte o. Ä.) überspringen
    let dir = i >= st.i ? 1 : -1;
    while (i > 0 && i < all.length - 1 && all[i].target) {
      const s = all[i];
      if (isMobile() && s.drawer) setDrawer(true);
      if (resolve(s)) break;
      i += dir;
    }
    st.i = Math.max(0, Math.min(all.length - 1, i));
    const s = all[st.i];
    if (isMobile()) setDrawer(!!(s.target && s.drawer));
    const total = all.length;
    const isLast = st.i === total - 1;
    const dots = all.map((_, k) => `<span class="${k === st.i ? 'on' : k < st.i ? 'past' : ''}"></span>`).join('');
    st.pop.innerHTML = `
      ${s.brand ? '<div class="tour-brand"><img src="/icons/logo.svg?v=4" alt=""><span class="wordmark"><i>Tech</i><b>WaWi</b></span></div>' : ''}
      ${s.icon ? `<div class="tour-icon">${icon(s.icon)}</div>` : ''}
      <div class="tour-step">Schritt ${st.i + 1} von ${total}</div>
      <h2 class="tour-title" id="tour-title">${esc(s.title)}</h2>
      <p class="tour-text">${esc(s.text)}</p>
      ${isLast && st.mandatory ? '<label class="check-row tour-ack"><input type="checkbox" id="tour-ack" /> <span>Ich habe die Einführung gelesen und verstanden.</span></label>' : ''}
      <div class="tour-dots" aria-hidden="true">${dots}</div>
      <div class="tour-actions">
        ${!st.mandatory && !isLast ? '<button type="button" class="btn btn-ghost btn-sm tour-skip" data-a="skip">Überspringen</button>' : '<span></span>'}
        <div class="tour-nav">
          ${st.i > 0 ? '<button type="button" class="btn btn-secondary btn-sm" data-a="prev">Zurück</button>' : ''}
          ${isLast ? `<a class="btn btn-secondary btn-sm" href="/help.html" data-a="help">Zur Hilfe</a><button type="button" class="btn btn-primary btn-sm" data-a="done" ${st.mandatory ? 'disabled' : ''}>Los geht's</button>` : `<button type="button" class="btn btn-primary btn-sm" data-a="next">${st.i === 0 ? 'Rundgang starten' : 'Weiter'}</button>`}
        </div>
      </div>`;
    st.pop.setAttribute('aria-labelledby', 'tour-title');
    st.pop.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', (e) => {
      const a = b.dataset.a;
      if (a === 'next') next(); else if (a === 'prev') prev(); else if (a === 'skip') finish(false);
      else if (a === 'done') finish(true);
      else if (a === 'help') { e.preventDefault(); finish(true, '/help.html'); }
    }));
    const ack = st.pop.querySelector('#tour-ack');
    if (ack) ack.addEventListener('change', () => { st.pop.querySelector('[data-a=done]').disabled = !ack.checked; const h = st.pop.querySelector('[data-a=help]'); if (h) h.classList.toggle('disabled', !ack.checked); });
    if (ack) { const h = st.pop.querySelector('[data-a=help]'); h.classList.add('disabled'); }
    // Ziel ins Bild holen, dann platzieren (Drawer braucht kurz für die Animation)
    const t = resolve(s);
    if (t) t.scrollIntoView({ block: 'nearest', behavior: reduce() ? 'auto' : 'smooth' });
    place();
    setTimeout(place, reduce() ? 0 : 320);
    setTimeout(() => { const b = st && st.pop.querySelector('[data-a=next], [data-a=done]:not([disabled]), #tour-ack'); if (b) b.focus({ preventScroll: true }); }, 50);
  }

  function place() {
    if (!st) return;
    const s = st.all[st.i];
    const t = resolve(s);
    const vw = window.innerWidth, vh = window.innerHeight;
    const pop = st.pop, hole = st.hole;
    pop.classList.toggle('centered', !t || !visible(t));
    if (!t || !visible(t)) {
      hole.classList.add('none');
      hole.style.cssText = `top:${vh / 2}px;left:${vw / 2}px;width:0;height:0`;
      pop.style.cssText = '';
      return;
    }
    hole.classList.remove('none');
    const r = t.getBoundingClientRect(), pad = 6;
    hole.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px;opacity:1`;
    const pw = Math.min(360, vw - 24), ph = pop.offsetHeight || 220, gap = 14;
    let left, top;
    if (r.right + gap + pw <= vw - 12) { left = r.right + gap; top = r.top + r.height / 2 - ph / 2; }          // rechts
    else if (r.left - gap - pw >= 12) { left = r.left - gap - pw; top = r.top + r.height / 2 - ph / 2; }    // links
    else if (r.bottom + gap + ph <= vh - 12) { top = r.bottom + gap; left = r.left + r.width / 2 - pw / 2; } // unten
    else { top = r.top - gap - ph; left = r.left + r.width / 2 - pw / 2; }                                 // oben
    left = Math.max(12, Math.min(left, vw - pw - 12));
    top = Math.max(12, Math.min(top, vh - ph - 12));
    pop.style.cssText = `left:${left}px;top:${top}px;width:${pw}px`;
  }

  function next() { if (st && st.i < st.all.length - 1) show(st.i + 1); else if (st && !st.mandatory) finish(true); }
  function prev() { if (st && st.i > 0) show(st.i - 1); }

  async function finish(done, goto) {
    if (!st) return;
    if (done && st.mandatory) { const ack = st.pop.querySelector('#tour-ack'); if (ack && !ack.checked) return; }
    const cur = st;
    st = null;
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    cur.root.classList.add('closing');
    document.body.classList.remove('tour-open');
    if (isMobile()) setDrawer(false);
    setTimeout(() => cur.root.remove(), reduce() ? 0 : 200);
    try { await api.post('/api/me/onboarding', { state: done ? 'done' : 'skipped' }); } catch (e) {}
    if (done) showToast('Einführung abgeschlossen – viel Spaß mit TechWaWi!', 'success');
    else showToast('Rundgang übersprungen. Du findest ihn jederzeit unter „Hilfe & Einführung“.', 'info');
    if (cur.onDone) cur.onDone(done);
    if (goto) location.href = goto;
  }

  // Beim allerersten Öffnen: freundliches Angebot statt sofortigem Start
  function offer() {
    if (st || document.getElementById('tour-offer')) return;
    const u = getCurrentUser() || {};
    const box = el('div', 'tour-offer');
    box.id = 'tour-offer';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Rundgang anbieten');
    box.innerHTML = `
      <div class="tour-offer-icon">${icon('sparkles')}</div>
      <div class="tour-offer-body">
        <div class="tour-offer-title">Neu hier, ${esc(u.name || '')}?</div>
        <div class="tour-offer-text">Ein kurzer Rundgang (ca. 2 Minuten) zeigt dir, wo was ist und wie das Ausleihen per QR-Code funktioniert.</div>
        <div class="tour-offer-actions"><button type="button" class="btn btn-ghost btn-sm" data-a="later">Später</button><button type="button" class="btn btn-primary btn-sm" data-a="go">Rundgang starten</button></div>
      </div>`;
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('in'));
    const close = () => { box.classList.remove('in'); setTimeout(() => box.remove(), 220); };
    box.querySelector('[data-a=later]').addEventListener('click', async () => {
      close();
      try { await api.post('/api/me/onboarding', { state: 'skipped' }); } catch (e) {}
      showToast('Kein Problem – der Rundgang wartet unter „Hilfe & Einführung“.', 'info');
    });
    box.querySelector('[data-a=go]').addEventListener('click', () => { close(); start({}); });
  }

  window.WawiTour = { start, offer };
})();
