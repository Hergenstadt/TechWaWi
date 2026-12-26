'use strict';
// Bausteine der Domäne „Ablauf und Organisation“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'facts', dom: 'ablauf', title: 'Eckdaten der Veranstaltung', desc: 'Name, Termine, Ort, Fläche, Besucher, Verfasser, Fassung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_1', 'q_43_mvstaettvo_vasi_ri_23', 'q_praxiswert'],
    hilfe: 'Besucher: immer beide Zahlen nennen. „Gleichzeitig“ ist die Höchstzahl der Personen, die zur selben Zeit auf der Fläche sind; sie bestimmt Rettungswege und Dienste. „Gesamt“ ist die Summe über den ganzen Tag oder alle Tage. Nicht die Tagessumme als gleichzeitige Zahl eintragen.\nFläche: nutzbare Veranstaltungsfläche ohne Bühne, Technik und gesperrte Bereiche (Nettofläche), die Gesamtfläche kann in der Bemerkung stehen.\nSchwellen: Die Versammlungsstättenverordnung gilt für Räume (Schwelle: {{w:schwelle.vstaettvo_raum}}) und im Freien für Szenenflächen (Schwelle: {{w:schwelle.vstaettvo_freien}}). Ein Sicherheitskonzept ist in Versammlungsstätten ab der Schwelle {{w:schwelle.sicherheitskonzept}} Pflicht (§ 43 MVStättVO). Für Open Airs außerhalb von Versammlungsstätten gilt Landesrecht, z. B. Rheinland-Pfalz ab 15.000 gleichzeitig oder 30.000 pro Tag, NRW im Einzelfall. Landesrecht und Auflagen der Behörde gehen vor.\nEinlass: üblich 30 bis 60 Minuten vor Beginn, bei großen Open Airs 2 bis 3 Stunden.\nFassung: bei jeder Weitergabe an Dritte Version und Datum anpassen (siehe Änderungshistorie).',
    beispiel: 'Sommerfest Marktplatz, 12.07.2027, Aufbau am 10. und 11.07., Abbau am 13.07. Fläche 3.200 m², erwartet 1.800 Besucher gleichzeitig, 6.500 gesamt. Parallelveranstaltung: Wochenmarkt bis 14:00 Uhr. Verfasser: Technikfirma Muster, Fassung 1.0 vom 02.06.2027.',
    blocks: [
      H('Eckdaten'),
      K([['Veranstaltung', '{{projekt}}'], ['Art der Veranstaltung', '[z. B. Konzert, Stadtfest, Firmenevent]'], ['Datum', '{{datum}}'], ['Aufbau', '[Datum, Uhrzeit]'], ['Abbau', '[Datum, Uhrzeit]'], ['Veranstaltungsort', '[Location, Adresse]'], ['Innen / Open Air', '[Innen / Open Air]'], ['Veranstaltungsfläche', '[m², Nettofläche]'], ['Veranstalter', '{{kunde}}'], ['Verfasser', '{{firma}}, {{ansprechpartner}}'], ['Fassung', '[Version, Datum]'], ['Einlass', '[Uhrzeit]'], ['Beginn und Ende', 'von [Uhrzeit] bis [Uhrzeit]'], ['Erwartete Besucher gleichzeitig', '[Anzahl, Höchstzahl zur selben Zeit]'], ['Erwartete Besucher gesamt', '[Anzahl, über die gesamte Dauer]'], ['Parallelveranstaltungen', '[keine / Angabe]']])
    ] },

  { key: 'ros', dom: 'ablauf', title: 'Ablaufplan (Run of Show)', desc: 'Zeit, Dauer, Programmpunkt, Verantwortliche; von Anlieferung bis Abbau',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxiswert'],
    hilfe: 'Alle Zeiten sind Startzeiten. Anlieferung, Aufbau, Proben, Einlass, Show und Abbau gehören in dieselbe Tabelle, damit alle Gewerke denselben Plan lesen.\nPuffer einplanen: nach Soundcheck und Lichtprobe vor dem Einlass etwa 30 Minuten (Praxiswert), zwischen Umbauten die Zeit, die der Aufbauplan der Bühne verlangt.\nEinlass: üblich 30 bis 60 Minuten vor Beginn, bei großen Open Airs 2 bis 3 Stunden.\nBei Veranstaltungen im Freien eine feste Zeit für die Wetterentscheidung vor Einlass eintragen.',
    beispiel: '07:00 Anlieferung (60 min), 08:00 Aufbau (240 min), 13:00 Soundcheck und Lichtprobe (90 min), 15:00 Einlass, 16:00 Begrüßung (10 min), 16:10 Band 1 (45 min), 22:30 Ende, 22:45 Abbau erst nach Freigabe der Veranstaltungsleitung.',
    blocks: [
      H('Ablaufplan'),
      TB(['Zeit', 'Dauer', 'Programmpunkt', 'Verantwortlich / Cue'], [
        ['[hh:mm]', '[min]', 'Anlieferung / Load-in', '[Name]'],
        ['[hh:mm]', '[min]', 'Aufbau', '[Name]'],
        ['[hh:mm]', '[min]', 'Soundcheck / Lichtprobe', '[Name]'],
        ['[hh:mm]', '[min]', 'Einlass', '[Name]'],
        ['[hh:mm]', '[min]', 'Begrüßung', '[Name]'],
        ['[hh:mm]', '[min]', '[Programmpunkt]', '[Name]'],
        ['[hh:mm]', '[min]', 'Pause', ''],
        ['[hh:mm]', '[min]', '[Programmpunkt]', '[Name]'],
        ['[hh:mm]', '[min]', 'Ende / Verabschiedung', '[Name]'],
        ['[hh:mm]', '[min]', 'Abbau / Load-out', '[Name]']]),
      N('Alle Zeiten sind Startzeiten. Zeitfenster sind verbindlich, damit Aufbau, Proben und Einlass ineinandergreifen. Verschiebungen meldet die Technische Leitung sofort an alle Gewerke. Der Abbau beginnt erst nach Freigabe durch die Veranstaltungsleitung.')
    ] },

  { key: 'ros_data', dom: 'ablauf', title: 'Termine aus dem Projekt', desc: 'Übernimmt Auf-/Abbau und Termine automatisch',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Die Tabelle wird beim Erzeugen aus den Terminen des Projekts gefüllt. Ist sie leer, zuerst die Termine im Projekt eintragen. Sie ersetzt keinen Ablaufplan mit Programmpunkten.',
    blocks: [
      H('Terminübersicht'),
      { type: 'data', source: 'schedule', title: '' }
    ] },

  { key: 'cues', dom: 'ablauf', title: 'Cue-Liste', desc: 'Stichworte und Aktionen je Gewerk',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Ein Cue ist ein eindeutiges Stichwort, bei dem ein Gewerk etwas auslöst. Stichworte so wählen, dass sie nicht mit Text oder Ansagen verwechselt werden. Wer gibt das Kommando (Regie, Moderation, Showcaller), gehört in die Spalte Aktion.',
    beispiel: 'Cue 12 | „Vorhang auf“ | Licht | Hausbeleuchtung aus, Bühne Szene 1, 3 Sekunden Blende',
    blocks: [
      H('Cue-Liste'),
      TB(['Cue', 'Stichwort', 'Gewerk', 'Aktion'], [['1', '[Stichwort]', 'Licht', '[Aktion]'], ['2', '[Stichwort]', 'Ton', '[Aktion]'], ['3', '[Stichwort]', 'Video', '[Aktion]']])
    ] },

  { key: 'zs_ziel', dom: 'ablauf', title: 'Schutzziel', desc: 'Was geschützt werden soll',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Das Schutzziel bleibt kurz und gilt für das ganze Konzept: Alle späteren Maßnahmen müssen sich darauf zurückführen lassen. Die Schutzzone mit dem Plan abgleichen (Zufahrtsschutzkonzept).',
    beispiel: 'Schutzgut ist die körperliche Unversehrtheit aller Personen auf dem Marktplatz und in den angrenzenden Straßen. Die Schutzzone umfasst die Fläche zwischen den Sperrstellen A bis D.',
    blocks: [
      H('Schutzziel'),
      T('Ziel ist, Besucher, Mitwirkende und Einsatzkräfte vor Gefahren durch die Veranstaltung selbst und durch Einwirkungen von außen zu schützen. Besonders berücksichtigt wird der Schutz vor einer Überfahrt durch Fahrzeuge, sei es vorsätzlich oder unabsichtlich.'),
      L(['Schutzgut: Leben und Gesundheit der Besucher und Beteiligten', 'Schutzzone: der Bereich, in dem sich Personen aufhalten und der geschützt werden soll (siehe Zufahrtsschutzkonzept)', 'Erreichbarkeit der Veranstaltung für Rettungs- und Einsatzkräfte bleibt jederzeit gewährleistet', 'Das Sicherheitsempfinden der Besucher und das Stadtbild werden nicht mehr als nötig beeinträchtigt'])
    ] },

  { key: 'zs_ablauf', dom: 'ablauf', title: 'Veranstaltungsbeschreibung und Erfahrungen', desc: 'Programm, Zielgruppe, Ablauf, Erfahrungen aus Vorjahren, Parallelveranstaltungen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Kurzbeschreibung: Anlass, Programm und Mitwirkende in wenigen Sätzen, so dass Behörde und Dienste die Veranstaltung einschätzen können.\nKonfliktpotenzial ehrlich begründen (z. B. Alkohol, Rivalitäten, Gegenveranstaltung). Eine Einschätzung „gering“ ohne Begründung hilft den Diensten nicht.\nErfahrungen aus Vorjahren: Besucherzahlen, Einsatzstatistik von Sanität, Polizei und Feuerwehr, besondere Vorkommnisse; bei neuen Veranstaltungen vergleichbare Veranstaltungen nennen.\nParallelveranstaltungen: Veranstaltungen im Umfeld am selben Tag und ihre Auswirkungen auf Verkehr, Rettungswege und Besucherströme; bei Bedarf beim Ordnungsamt nachfragen.',
    beispiel: 'Das Stadtfest findet seit 2015 statt und bietet Livemusik auf zwei Bühnen. 2026 kamen etwa 1.800 Besucher gleichzeitig, der Sanitätsdienst zählte 14 Einsätze, die Polizei keine besonderen Vorkommnisse. Am selben Tag findet im Stadion ein Heimspiel statt, die Anreise der Gäste liegt vor 15:00 Uhr.',
    blocks: [
      H('Veranstaltungsbeschreibung'),
      T('[Kurzbeschreibung: Art der Veranstaltung, Programm, Zielgruppe, Veranstaltungsfläche.]'),
      K([['Zielgruppe und Alter', '[Angabe]'], ['Anreise', '[ÖPNV / Pkw / zu Fuß]'], ['Alkoholausschank', '[ja / nein, Jugendschutz]'], ['Konfliktpotenzial', '[gering / mittel / hoch, Begründung]']]),
      H('Ablauf', 2),
      TB(['Datum / Zeit', 'Programmpunkt', 'Ort', 'Besucher'], [['[Datum, Uhrzeit]', 'Aufbau', '[Ort]', 'entfällt'], ['[Datum, Uhrzeit]', '[Programmpunkt]', '[Ort]', '[Anzahl]'], ['[Datum, Uhrzeit]', 'Abbau', '[Ort]', 'entfällt']]),
      H('Erfahrungen aus Vorjahren', 2),
      T('[Besucherzahlen, besondere Vorkommnisse, Einsatzstatistik von Sanitätsdienst, Polizei und Feuerwehr in den Vorjahren.]'),
      H('Parallelveranstaltungen', 2),
      T('[Weitere Veranstaltungen im Umfeld am selben Tag, mögliche Auswirkungen auf Verkehr, Rettungswege und Besucherströme.]')
    ] }
];
