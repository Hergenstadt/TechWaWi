'use strict';
// Bausteine der Domäne „Brandschutz“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'sk_brand', dom: 'brandschutz', title: 'Brandschutz', desc: 'Feuerwehr, Wache, Löschmittel',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_41_mvstaettvo', 'q_asr_a2_2', 'q_richtwert_ohne_quelle'],
    hilfe: 'Feuerlöscher: an jeder Bühne, jedem Verteiler, jedem Aggregat und Gastrostand; Richtwert 6 kg / 6 l mit mindestens 6 Löschmitteleinheiten. An Fritteusen zusätzlich Fettbrandlöscher Klasse F.\nBrandsicherheitswache: bei Großbühnen immer, bei Szenenflächen über 200 m² und bei erhöhter Brandgefahr nach Entscheidung der Feuerwehr (§ 41 MVStättVO).\nGrill und Fritteuse mit Abstand zu Zeltwänden (Richtwert 1 m, Auflagen prüfen), Gasflaschen außerhalb von Zelten.',
    blocks: [
      H('Brandschutz'),
      L(['Zuständige Feuerwehr: [Dienststelle]. Eine Brandsicherheitswache wird [gestellt / nicht gefordert].', 'Feuerlöscher stehen an [Standorte], die Rettungswege und Feuerwehrzufahrten bleiben frei.', 'Pyrotechnik, Gas und offenes Feuer werden angezeigt und genehmigt.', 'Die Brandschutzordnung ist beigefügt und wird dem Personal bekannt gemacht.']),
      { type: 'image', file: '', caption: '[Feuerwehrplan mit Aufstellflächen einfügen]', size: 'full' }
    ] },

  { key: 'bso_a', dom: 'brandschutz', title: 'Brandschutzordnung Teil A', desc: 'Aushang für alle Personen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_14096'],
    hilfe: 'Teil A nach DIN 14096: Aushang an gut sichtbaren Stellen, mindestens DIN A4, mit Notruf 112, interner Notrufnummer und Lage des Sammelplatzes.',
    blocks: [
      H('Brandschutzordnung Teil A: Aushang'),
      H('Brand melden', 2),
      L(['Notruf 112 wählen oder den nächsten Brandmelder betätigen.', 'Melden: Wer meldet? Was ist passiert? Wo brennt es? Wie viele Personen sind gefährdet? Auf Rückfragen warten.']),
      H('In Sicherheit bringen', 2),
      L(['Gefährdete Personen warnen und mitnehmen.', 'Türen schließen, nicht abschließen. Keine Aufzüge benutzen.', 'Den gekennzeichneten Rettungswegen folgen. Sammelplatz: [Ort], dort die Vollzähligkeit prüfen.']),
      H('Löschversuch unternehmen', 2),
      L(['Nur ohne Eigengefährdung. Feuerlöscher, Wandhydrant oder Löschdecke nutzen: [Standorte].', 'Bei erfolglosem Löschversuch das Gebäude verlassen und der Feuerwehr den Weg zeigen.']),
      N('Ruhe bewahren und überlegt handeln.'),
      K([['Notruf', '112'], ['Interne Notrufnummer', '[Telefon]']])
    ] },

  { key: 'bso_b', dom: 'brandschutz', title: 'Brandschutzordnung Teil B', desc: 'Für dauerhaft Anwesende',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_asr_a2_2_din_14406_4', 'q_asr_a2_2'],
    hilfe: 'Feuerlöscher-Standorte im Plan kennzeichnen, Greifhöhe 0,80 bis 1,20 m. Prüfung der Löscher alle 2 Jahre.\nErste-Hilfe-Material: Verbandkasten DIN 13157 (kleiner Betrieb) bzw. DIN 13169 (groß).',
    blocks: [
      H('Brandschutzordnung Teil B: Personal und Crew'),
      H('Brandverhütung', 2),
      L(['Rauchen, Feuer und offenes Licht sind außerhalb ausgewiesener Bereiche verboten.', 'Elektrische Geräte werden nur geprüft und bestimmungsgemäß betrieben. Mängel sind sofort zu melden.', 'Brandlasten und Verpackungsmaterial werden nicht in Rettungswegen gelagert.']),
      H('Flucht- und Rettungswege', 2),
      L(['Rettungswege und Notausgänge bleiben frei und benutzbar, Feuerwehrflächen bleiben frei.']),
      H('Melde- und Löscheinrichtungen', 2),
      K([['Brandmelder / Handfeuermelder', '[Standorte]'], ['Feuerlöscher', '[Standorte]'], ['Erste-Hilfe-Material', '[Standort]']]),
      H('Verhalten im Brandfall', 2),
      T('Es gilt Teil A. Alarmsignale und Anweisungen des Personals sind zu befolgen.'),
      H('Besondere Verhaltensregeln', 2),
      L(['Bei Gasgeruch: keine Zündquellen, keine elektrischen Schalter, lüften, Bereich verlassen.', 'Bei Stromunfällen: zuerst Strom abschalten, dann Erste Hilfe leisten.'])
    ] },

  { key: 'bso_c', dom: 'brandschutz', title: 'Brandschutzordnung Teil C', desc: 'Für Personen mit Brandschutzaufgaben',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_asr_a2_2'],
    hilfe: 'Brandschutzhelfer: mindestens 5 % der Beschäftigten (ASR A2.2), bei erhöhter Brandgefahr mehr. Ausbildung alle 3 bis 5 Jahre auffrischen.',
    blocks: [
      H('Brandschutzordnung Teil C: Brandschutzaufgaben'),
      TB(['Aufgabe', 'Verantwortlich', 'Hinweis'], [['Brandverhütung, Freihalten der Rettungswege', '[Name]', 'Kontrolle vor Einlass'], ['Alarmierung von Feuerwehr, Rettungsdienst, Polizei', '[Name]', 'Notrufnummern bereithalten'], ['Räumung, Betreuung hilfebedürftiger Personen', '[Name]', 'Sammelplatz [Ort]'], ['Löschmaßnahmen der Selbsthilfekräfte', '[Name]', 'Einsatz nur ohne Eigengefährdung'], ['Einweisung der Feuerwehr, Zufahrt und Schlüssel', '[Name]', 'Lotsen am Eingang']]),
      N('Die Brandschutzordnung folgt DIN 14096. Vor der Veröffentlichung wird sie mit der zuständigen Brandschutzdienststelle abgestimmt.')
    ] },

  { key: 'st_s7', dom: 'brandschutz', title: 'Anlage 6.7: Brand / Explosion', desc: 'Meldeangaben, Ablauf Feuerwehr, Koordinierungsgruppe',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Anlage 6.7: Brand / Explosion', 2),
      TB(['Szenario / Gefahrenquelle inkl. Maßnahmen', 'Brand / Explosion'], [['Wo ist es passiert? (genaue Beschreibung)', ''], ['Wer hat gemeldet? (Adresse / Telefonnummer)', ''], ['Was ist passiert? (was brennt)', ''], ['Wie viele Verletzte? (Anzahl)', ''], ['Meldung', 'Der Empfänger der Meldung ruft unverzüglich 112 an und teilt die Informationen zudem an nachfolgende Personen weiter.'], ['Ablauf Feuerwehr / Polizei', '• Einsatzleiter Feuerwehr informiert die Koordinierungsgruppe über die Anfahrtswege und notwendige Sperrmaßnahmen\n• Feuerwehr und Polizei führen in eigener Zuständigkeit erforderliche Maßnahmen (Absperrungen etc.) durch und informieren die Koordinierungsgruppe über mögliche Einschränkungen der Veranstaltung\n• Evakuierung des Gefahrenbereichs unter Hinzuziehung des Sicherheits- und Ordnungsdienstes'], ['Ablauf Koordinierungsgruppe / Veranstaltungsleiter (nach Information durch Feuerwehr / Polizei)', '• Entscheidung, ob Ansagen zur Lenkung von Besuchern in den Bühnenbereichen erforderlich sind oder nicht\n• Ansagetext (siehe Sicherheitsdurchsagen) für ggf. notwendige Räumung festlegen\n• Abstimmung über Mitteilung zur Information der Medien\n• Veranstaltungsleiter entscheidet nach Rücksprache mit der Feuerwehr über die Möglichkeit der Fortführung der Veranstaltung (nach einer Räumung / Teilräumung) und legt den entsprechenden Ansagetext fest']]),
      N('Hinweis: Explosionen und Großbrände führen stets zur Einberufung der Koordinierungsgruppe!', 'warn')
    ] }
];
