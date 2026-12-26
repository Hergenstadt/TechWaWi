// Übersicht: Begrüßungssprüche je nach Tageszeit, Wochentag und Projektlage (3.398.26)
// Platzhalter: {name} = Vorname, {p} = Projektname, {n} = Anzahl laufender Projekte
(function () {
  const T = {
    nacht: [ // 0–4 Uhr
      'Noch wach, {name}? Die Technik schläft auch nie wirklich.',
      'Mitten in der Nacht, {name}. Hoffentlich ist das ein Abbau und kein Fehler im Plan.',
      'Nachtschicht, {name}. Kabel rollen sich im Dunkeln bekanntlich am schönsten selbst.',
      'Um die Zeit sind nur Techniker und Füchse unterwegs, {name}.',
      'Schlaf wird überbewertet, {name}. Das Case-Inventar jedoch nicht.',
      'Es ist verdächtig still, {name}. Entweder alles läuft, oder keiner merkt es noch.',
      'Gute Nacht, {name}. Oder guten Morgen. Die Grenze ist gerade fließend.',
      'Die beste Zeit für Soundcheck: niemand redet dazwischen.',
      'Wer jetzt noch Gaffa zählt, hat ein Hobby gefunden, {name}.',
      'Nacht, {name}. Das Licht ist aus, aber die Arbeit brennt noch.',
      'Wer um diese Zeit die Liste prüft, hat meistens morgen Showtime.',
      'Nachtruhe, {name}. Außer für Techniker und Katzen.',
      'Kaffee ist keine Mahlzeit, {name}. Aber um diese Zeit ein guter Freund.',
      'Heute schon Feierabend gemacht? Nein? Dann gestern bitte auch nicht abgeben.'
    ],
    frueh: [ // 5–6 Uhr
      'Früher Vogel, {name}. Der Wurm war bestimmt ein Netzwerkkabel.',
      'Vor sechs Uhr ist die Welt noch leise, {name}. Gute Zeit zum Verladen.',
      'Guten Morgen, {name}. Der Truck steht bestimmt schon vor der Halle.',
      'Aufbau-Wetter, {name}. Und wenn nicht, dann trotzdem Aufbau.',
      'Es ist früh, {name}. Dafür gibt es noch keine Probleme. Nur Aufgaben.',
      'Die Hallen sind noch kalt, {name}. Das Equipment auch.',
      'Guten Morgen, {name}. Das Lieferfenster ist offen, das Hirn noch nicht ganz.',
      'Der Tag hat gerade erst die Stecker gezogen, {name}. Los geht’s.',
      'Guten Morgen, {name}. Erst Kaffee, dann Case.',
      'Frühschicht, {name}. Der Sonnenaufgang ist das einzige Licht ohne Fixture.',
      'Wer früh lädt, findet später alles wieder, {name}.',
      'So früh? Respekt, {name}. Die Rollen der Cases quietschen heute besonders motiviert.'
    ],
    morgen: [ // 7–10 Uhr
      'Guten Morgen, {name}. Alles dabei, nichts vergessen? Doch? Dann in die Liste damit.',
      'Moin {name}. Der Tag ist jung und die Akkus sind geladen. Hoffentlich.',
      'Guten Morgen, {name}. Heute wird gut, spätestens ab dem zweiten Kaffee.',
      'Morgen, {name}. Das Lager wartet, die Scanner auch.',
      'Neuer Tag, neue Checkliste, {name}.',
      'Guten Morgen, {name}. Eine Sache nach der anderen, dann passt es auch in den Transporter.',
      'Moin {name}. Heute alles zurück in die richtigen Cases, bitte.',
      'Guten Morgen, {name}. Was heute nicht scannt, existiert nicht.',
      'Frisch und munter, {name}. Und wenn nicht, gibt es Kaffee.',
      'Ein guter Morgen beginnt mit einem leeren Fehlerprotokoll, {name}.',
      'Morgen, {name}. Ein Blick in die Übersicht und der Plan steht.',
      'Guten Morgen, {name}. Das Inventar ist vollzählig. Zumindest auf dem Papier.',
      'Hallo {name}. Der Tag gehört dir, das Material der Datenbank.',
      'Auf geht’s, {name}. Jeder Tag ist Ladetag.'
    ],
    mittag: [ // 11–13 Uhr
      'Mahlzeit, {name}. Technik läuft besser mit Essen.',
      'Mittag, {name}. Zeit für eine Pause, bevor die Kabel Streit anfangen.',
      'Halbzeit, {name}. Erst essen, dann weiter verkabeln.',
      'Hallo {name}. Wer vor der Pause noch einen Case packt, bekommt Pluspunkte.',
      'Mittagszeit, {name}. Das Kantinenessen hat Spielraum nach oben, die Kabelverwaltung auch.',
      'Gleich Mittag, {name}. Danach ist alles wieder leichter.',
      'Mahlzeit. Die Übersicht läuft nicht weg, {name}.',
      'Mitten am Tag, {name}. Alles im Plan? Falls nicht: tief durchatmen, dann Gaffa.',
      'Hunger? Der Kühlschrank ist nicht im Inventar, {name}. Leider.',
      'Es ist Mittag, {name}. Der perfekte Moment, um Abgehaktes abzuhaken.'
    ],
    nachmittag: [ // 14–17 Uhr
      'Guten Tag, {name}. Das Nachmittagstief gibt es nur für Menschen. Das Equipment läuft weiter.',
      'Nachmittag, {name}. Noch ein bisschen Konzentration, dann ist Feierabend in Sicht.',
      'Hallo {name}. Der Tag hat noch Reserven, genau wie das Netzteil.',
      'Weiter geht’s, {name}. Es ist erst Nachmittag und schon ziemlich viel geschafft.',
      'Guten Tag, {name}. Wer jetzt scannt, muss später nicht suchen.',
      'Kaffee Nummer drei, {name}? Dann läuft’s.',
      'Hallo {name}. Heute noch zurückgeben, was zurück muss.',
      'Der Nachmittag gehört den Übergaben, {name}.',
      'Noch ein Case, {name}. Dann ist der Tag auch ordentlich.',
      'Servus {name}. Wer zählt, gewinnt. Meistens.',
      'Hallo {name}. Zwischen Mittag und Feierabend passiert erstaunlich viel Logistik.'
    ],
    abend: [ // 18–21 Uhr
      'Guten Abend, {name}. Die Bühne gehört jetzt den anderen, die Planung noch dir.',
      'Abend, {name}. Showtime! Oder zumindest Abbau.',
      'Guten Abend, {name}. Das Licht dimmt, die Arbeit nicht.',
      'Feierabend in Sicht, {name}. Fast.',
      'Guten Abend, {name}. Heute noch was einlagern oder schon einlagern lassen?',
      'Abendstimmung, {name}. Gute Zeit für den Wrap-up.',
      'Hallo {name}. Die Spätschicht der Technik hat begonnen.',
      'Guten Abend, {name}. Alles zurück an seinen Platz, dann schläft es sich besser.',
      'Es wird dunkel, {name}. Perfektes Licht für Fixtures.',
      'Guten Abend, {name}. Der Tag war lang, die Liste hoffentlich kürzer.',
      'Abend, {name}. Das war ein Tag, der nach Applaus klingt.'
    ],
    spaet: [ // 22–23 Uhr
      'Schon spät, {name}. Die Lichter gehen aus, das Inventar bleibt.',
      'Späte Stunde, {name}. Letzter Scan, dann ab ins Bett.',
      'Guten Abend, {name}. Wer jetzt noch plant, ist entweder fleißig oder im Projektstress.',
      'Nacht naht, {name}. Das Equipment ruht, du solltest bald auch.',
      'Spätschicht, {name}. Strom bleibt an, Kopf darf aus.',
      'Fast Mitternacht, {name}. Eine letzte Rückgabe noch?',
      'Es ist spät, {name}. Morgen ist auch noch ein Aufbau.',
      'Gute Nacht kommt bald, {name}. Erst noch die Übersicht schließen.'
    ]
  };

  const W = { // Wochentage (0 = Sonntag)
    1: [
      'Montag, {name}. Das Wochenende war schön, jetzt werden Cases gepackt.',
      'Montagmorgen-Gefühl, {name}. Jeder Case ist ein Neuanfang.',
      'Neue Woche, {name}. Die Kabelrollen sind bereit.',
      'Montag ist der Tag, an dem alles zurückkommt. Außer das fehlende Teil.'
    ],
    2: ['Dienstag, {name}. Der Tag nach dem Montag, schon halb gewonnen.', 'Dienstag. Die Woche hat ihren Rhythmus gefunden, {name}.'],
    3: ['Mittwoch, {name}. Halbzeit der Woche, Zeit für ein Zwischenfazit.', 'Wochenmitte, {name}. Bergfest für Kabel und Menschen.'],
    4: ['Donnerstag, {name}. Fast geschafft, noch ein Tag bis zur Show.', 'Donnerstag. Der kleine Freitag, {name}.'],
    5: [
      'Freitag, {name}. Alles aufladen, bevor das Wochenende kommt.',
      'Freitag, {name}. Das Wochenende fängt mit einem sauberen Rückgabeschein an.',
      'Endlich Freitag. Oder Aufbautag, je nachdem.',
      'Freitag, {name}. Wer heute zurückgibt, muss am Montag nicht suchen.'
    ],
    6: [
      'Samstag, {name}. Hochzeit der Veranstaltungstechnik.',
      'Samstag. Während andere schlafen, rollt das Equipment, {name}.',
      'Wochenende, {name}. Für uns heißt das: Show.',
      'Samstag, {name}. Das Licht ist an, die Bühne ist voll.'
    ],
    0: [
      'Sonntag, {name}. Zeit zum Aufräumen oder gar nichts.',
      'Ruhiger Sonntag, {name}. Zumindest, wenn kein Abbau ansteht.',
      'Sonntag, {name}. Wer nicht muss, lässt die Kabel liegen.',
      'Sonntag, {name}. Selbst der Gaffa braucht mal Pause.'
    ]
  };

  const P = {
    eins: [ // genau ein Projekt läuft
      'Heute läuft „{p}“, {name}. Alles im Griff?',
      '„{p}“ läuft. Viel Erfolg heute, {name}.',
      'Showtime für „{p}“, {name}. Break a cable.',
      'Aktuell im Einsatz: „{p}“. Gutes Gelingen, {name}.',
      '„{p}“ ist live. Das Equipment gibt sein Bestes, {name}.',
      'Heute dreht sich alles um „{p}“, {name}. Viel Spaß.',
      '„{p}“ ist im Gange. Möge der Strom mit dir sein, {name}.',
      'Zeit für „{p}“, {name}. Das Material ist bereit, du auch.',
      'Läuft bei dir: „{p}“. Und wenn nicht, ist es ein Wartungsfenster.',
      '„{p}“ hat gerade Priorität, {name}. Alles andere hat Wartezeit.',
      '„{p}“ läuft gerade. Hoffentlich alles scanbar, {name}.',
      'Volle Konzentration auf „{p}“, {name}. Der Rest kann warten.'
    ],
    mehr: [ // mehrere laufen
      '{n} Projekte laufen gerade, {name}. Gut, dass du zählen kannst.',
      '{n} Projekte parallel, {name}. Das Lager hat Respekt.',
      'Heute läuft einiges: {n} Projekte, {name}.',
      '{n} Projekte gleichzeitig. Mut zur Lücke, {name}, aber bitte nicht im Inventar.',
      'Volles Haus, {name}: {n} Projekte sind aktiv.',
      '{n} laufende Projekte, {name}. Das ist Logistik auf Hochleistung.'
    ],
    morgen: [ // morgen startet eins
      'Morgen startet „{p}“, {name}. Heute noch alles prüfen.',
      '„{p}“ beginnt morgen. Genügend Gaffa eingepackt, {name}?',
      'Letzte Vorbereitungen für „{p}“, {name}. Morgen geht’s los.',
      'Morgen wird es ernst: „{p}“, {name}.',
      'Tag vor dem Start von „{p}“, {name}. Alles geladen?'
    ],
    keins: [ // nichts läuft
      'Gerade läuft kein Projekt, {name}. Zeit fürs Aufräumen.',
      'Ruhe im Lager, {name}. Gute Gelegenheit für die Inventur.',
      'Heute kein Projekt, {name}. Die Akkus freuen sich.',
      'Freie Bahn, {name}. Perfekt, um Cases zu sortieren.',
      'Nichts los, {name}? Dann ist jetzt Zeit für das, was liegen geblieben ist.',
      'Kein Einsatz, {name}. Die Kabel können mal durchatmen.'
    ]
  };

  const G = [ // zeitlos
    'Ordnung ist das halbe Leben, die andere Hälfte ist Gaffa.',
    'Kein Case ist so schwer wie der, den man nicht findet, {name}.',
    'Wer sucht, der scannt, {name}.',
    'Ein Stecker, der passt, ist ein guter Stecker.',
    'Bühne frei für deine Übersicht, {name}.',
    'Alles unter Kontrolle, {name}. Zumindest in der Datenbank.',
    'Ein sauber gerolltes Kabel ist ein glücklicher Tag.',
    'Die Welt ist ein Rack, {name}. Man muss nur die richtige Höheneinheit finden.',
    'Dein Lager, deine Regeln, {name}.',
    'Wer Ordnung hält, ist nur zu faul zum Suchen. Und genau das ist klug.',
    'Heute schon etwas ausgeliehen, das du zurückgeben musst, {name}?',
    'Technik funktioniert, bis sie vorgeführt wird. Dann erst recht nicht. Gut, dass wir testen.',
    'Check, Check, eins, zwei. Alles läuft, {name}.',
    'Jeder Artikel hat ein Zuhause, {name}. Manche wissen es nur noch nicht.',
    'Ein Fader hoch, ein Problem weniger, {name}.',
    'Das Wichtigste ist nicht der Plan, sondern dass der Strom da ist.',
    'Ein Techniker ohne Taschenlampe ist wie ein Case ohne Rollen.',
    'Murphys Gesetz gilt auch fürs Lager. Wir haben Backups.',
    'Der Soundcheck ist gemacht, {name}. Jetzt der Datencheck.',
    'Genug geredet, {name}: Es gibt Cases zu packen.',
    'Klare Sicht, klare Liste, klares Gewissen, {name}.',
    'Ordentlich gelagert, schnell gefunden, {name}.',
    'Wer Kabel liebt, rollt sie über-unter, {name}.',
    'Das Licht, das du suchst, ist im dritten Case von links.',
    'Heute wird nichts verlegt, {name}. Außer Kabel.',
    'Gaffa verbindet. Und wenn nicht, dann doppelt.',
    'Erst Strom, dann Ton, dann Licht. Und dann ein Kaffee, {name}.',
    'Ein gutes Inventar ist wie guter Sound: Man merkt es erst, wenn es fehlt.',
    'Kein Stress, {name}. Wir haben ein System dafür.',
    'Der Scanner piept, also bist du richtig, {name}.'
  ];
  // Englische Begrüßungen (Sprache English): kleinerer eigener Satz statt Übersetzung aller deutschen Sprüche
  const EN = {
    T: {
      nacht: ['Still up, {name}? The gear never really sleeps either.', 'Night shift, {name}. Cables coil best in the dark.', 'Nobody talks during a night soundcheck, {name}.'],
      frueh: ['Early bird, {name}. The worm was probably a network cable.', 'Good morning, {name}. The truck is surely already outside.', 'Coffee first, then cases, {name}.'],
      morgen: ['Good morning, {name}. Nothing forgotten? Then onto the list.', 'Morning, {name}. The storage is waiting, so are the scanners.', 'New day, new checklist, {name}.'],
      mittag: ['Lunch time, {name}. Tech runs better with food.', 'Halftime, {name}. Eat first, then keep cabling.', 'Midday, {name}. The overview will not run away.'],
      nachmittag: ['Good afternoon, {name}. Whoever scans now will not have to search later.', 'Afternoon, {name}. Return what has to go back today.', 'One more case, {name}. Then the day is tidy.'],
      abend: ['Good evening, {name}. The light dims, the work does not.', 'Evening, {name}. Showtime! Or at least teardown.', 'Everything back in its place, {name}, then you sleep better.'],
      spaet: ['Late one, {name}. Whoever checks the list now usually has showtime tomorrow.', 'Good night soon, {name}. The data is saved.', 'Quiet now, {name}. Only technicians and cats are awake.']
    },
    W: { 1: ['Monday, {name}. New week, the cable reels are ready.'], 5: ['Friday, {name}. Whoever returns today does not have to search on Monday.'], 6: ['Saturday, {name}. Peak season for event tech.'], 0: ['Sunday, {name}. Even the gaffa tape needs a break.'] },
    G: ['Order is half of life, the other half is gaffa tape.', 'Whoever searches, scans, {name}.', 'A plug that fits is a good plug.', 'Everything under control, {name}. At least in the database.', 'A neatly coiled cable is a happy day.', 'Every item has a home, {name}. Some just do not know it yet.', 'Murphy’s law applies to storage too. We have backups.', 'The scanner beeps, so you are in the right place, {name}.'],
    eins: ['“{p}” is running today, {name}. All under control?', 'Showtime for “{p}”, {name}. Break a cable.', '“{p}” is live. The gear is giving its best, {name}.'],
    mehr: ['{n} projects are running right now, {name}. Good thing you can count.', 'Full house, {name}: {n} projects are active.'],
    morgen: ['“{p}” starts tomorrow, {name}. Check everything today.', 'Last preparations for “{p}”, {name}. Tomorrow it starts.'],
    keins: ['No project is running right now, {name}. Time to tidy up.', 'Quiet in the storage, {name}. Good time for a stocktake.']
  };
  const slot = h => h < 5 ? 'nacht' : h < 7 ? 'frueh' : h < 11 ? 'morgen' : h < 14 ? 'mittag' : h < 18 ? 'nachmittag' : h < 22 ? 'abend' : 'spaet';
  const first = n => String(n || '').trim().split(/\s+/)[0] || 'du';

  // ctx: { name, projects: [{name,start_date,end_date,status}], now }
  function pick(ctx) {
    const now = ctx.now || new Date(), h = now.getHours();
    const t = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const m = new Date(now.getTime() + 864e5), tm = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0');
    const act = (ctx.projects || []).filter(p => !p.status || p.status === 'active');
    const run = act.filter(p => p.start_date && p.start_date <= t && (!p.end_date || p.end_date >= t));
    const tom = act.filter(p => p.start_date === tm);
    const L = window.WAWI_LANG === 'en' ? EN : { T, W, G, eins: P.eins, mehr: P.mehr, morgen: P.morgen, keins: P.keins };
    let pool = [].concat(L.T[slot(h)], L.T[slot(h)], L.W[now.getDay()] || [], L.G);
    let pn = '';
    if (run.length === 1) { pool = pool.concat(L.eins, L.eins, L.eins); pn = run[0].name; }
    else if (run.length > 1) { pool = pool.concat(L.mehr, L.mehr, L.mehr); pn = run[0].name; }
    else pool = pool.concat(L.keins);
    if (tom.length && !run.length) { pool = pool.concat(L.morgen, L.morgen, L.morgen); pn = tom[0].name; }
    else if (tom.length) { pool = pool.concat(L.morgen); if (!pn) pn = tom[0].name; }
    let last = ''; try { last = localStorage.getItem('wawi_greet_last') || ''; } catch (e) { }
    let s, tries = 0;
    do { s = pool[Math.floor(Math.random() * pool.length)]; tries++; } while (s === last && tries < 8 && pool.length > 1);
    // Projektsprüche brauchen den passenden Namen: bei morgen-Spruch den Namen des morgigen Projekts
    if (L.morgen.includes(s) && tom.length) pn = tom[0].name; else if ((L.eins.includes(s) || L.mehr.includes(s)) && run.length) pn = run[0].name;
    try { localStorage.setItem('wawi_greet_last', s); } catch (e) { }
    return s.replace(/\{name\}/g, first(ctx.name)).replace(/\{p\}/g, pn).replace(/\{n\}/g, String(run.length));
  }
  window.WAWI_GREET = { pick, size: () => Object.values(T).concat(Object.values(W), Object.values(P), [G]).reduce((a, x) => a + x.length, 0) };
})();
