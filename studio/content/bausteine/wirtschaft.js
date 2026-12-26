'use strict';
// Bausteine der Domäne „Wirtschaft und Wirkung“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'wi_effekte', dom: 'wirtschaft', title: 'Regionalwirtschaftliche Effekte', desc: 'Direkte, indirekte und induzierte Effekte, Image, Infrastruktur',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Bedeutung für die Region'),
      T('Musikfestivals sind besonders in ländlichen Regionen ein eigenständiger Wirtschaftsfaktor. Gäste und Crew geben Geld bei Übernachtung, Gastronomie und Einzelhandel aus, Veranstalter beauftragen Dienstleister aus der Region und zahlen Pacht. Hinzu kommen Image- und Bekanntheitseffekte.'),
      TB(['Effekt', 'Beschreibung', 'Beispiel'], [['Direkt', 'Umsätze dort, wo die Nachfrage entsteht', 'Übernachtung, Gastronomie, Einzelhandel, Pacht'], ['Indirekt', 'Vorleistungen der beauftragten Betriebe', 'Lieferanten, Handwerk, Technik, Entsorgung'], ['Induziert', 'Konsum aus den entstandenen Einkommen', 'Privatausgaben von Beschäftigten in der Region'], ['Image und Bekanntheit', 'Wahrnehmung der Region nach außen', 'Tourismus, Ansiedlung, Identifikation'], ['Infrastruktur', 'Ausbau, der dauerhaft bleibt', 'Strom, Internet, Wege']]),
      N('Festivals können einzelne Bereiche wie Strom oder Internet verbessern, die Ausdünnung von Nahversorgung, Ärzten oder ÖPNV aber nicht aufhalten. Beschäftigungseffekte sind meist saisonal, viele Festivals arbeiten mit Ehrenamtlichen.')
    ] },

  { key: 'wi_kennzahlen', dom: 'wirtschaft', title: 'Orientierungswerte aus Studien', desc: 'Anteile am Umsatz, Tourismus, Pacht je Gast',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_bauer_naber_2022'],
    blocks: [
      H('Orientierungswerte'),
      T('Eine Befragung von Veranstaltern, Gemeinden und Landkreisen in ländlichen Regionen ergab folgende Einschätzungen. Die Werte sind Selbsteinschätzungen mit hoher Streuung und kleiner Stichprobe (Erhebung in der Coronazeit 2021), über alle Branchen im Mittel rund 14,1 %. Sie eignen sich nur zur Einordnung.'),
      TB(['Kennzahl', 'Studienwert'], [['Anteil am Jahresumsatz der Übernachtungsbranche', 'Ø rund 23 %'], ['Anteil Gastronomie inkl. Catering', 'Ø rund 13 %'], ['Anteil Einzelhandel', 'Ø rund 11 %'], ['Anteil Ver- und Entsorgung', 'Ø rund 9 %'], ['Anteil Sicherheitsdienst', 'Ø rund 8 %'], ['Anteil des Festivaltourismus am Tourismus der Gemeinde', 'Ø rund 34 %, in Einzelfällen bis 100 %'], ['Pacht je Gast', 'Ø 0,56 EUR (0,01 bis 5,00 EUR)'], ['Gemeinden und Landkreise mit Ausbau der Stromversorgung wegen des Festivals', '40 % (Internet 26,7 %, Verkehrswege 13,3 %)'], ['Gemeinden und Landkreise mit positiver Image-Einschätzung', '20 von 24']]),
      T('Ein Beispiel aus Österreich: Für ein Musiklabel mit Eventgeschäft ergab ein Input-Output-Modell eine Wertschöpfung von 8,5 Mio. EUR in der Region, gut doppelt so viel wie die direkten Effekte, und rund 95 Vollzeitstellen.'),
      N('Grundlage: Studien zum Festivalmanagement (Bauer/Naber u. a., IST-Hochschule für Management, utzverlag 2022 bis 2026). Zahlen stammen aus Stichproben und dienen der Einordnung, sie ersetzen keine eigene Erhebung.')
    ] },

  { key: 'wi_erhebung', dom: 'wirtschaft', title: 'Eigene Erhebung der Effekte', desc: 'Datenquellen und Erhebungsbogen für Gemeinde und Veranstalter',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_bauer_naber_2022'],
    hilfe: 'Befragung vor Ort: mindestens einige hundert Antworten, verteilt über Tage und Uhrzeiten, damit die Werte belastbar sind. Vergleichswoche ohne Festival bei Betrieben gleich abfragen.\nStudienwerte zur Einordnung: Pacht je Gast im Mittel 0,56 EUR, Festivaltourismus im Mittel etwa ein Drittel des Tourismus der Gemeinde.',
    blocks: [
      H('Erhebung für {{projekt}}'),
      T('Statistische Ämter und Verbände liefern meist keine Daten in dieser Tiefe. Belastbare Werte entstehen nur durch eigene Erhebung bei Veranstalter, Gemeinde, Betrieben und Gästen.'),
      TB(['Angabe', 'Wert', 'Quelle'], [['Gäste gesamt / davon von außerhalb', '[Zahl]', '[Ticketing, PLZ-Auswertung]'], ['Übernachtungen in der Region', '[Zahl]', '[Gastgeber, Tourismusamt]'], ['Durchschnittliche Ausgaben je Gast und Tag', '[EUR]', '[Befragung]'], ['Aufträge an Betriebe aus der Region', '[EUR, Anzahl Betriebe]', '[Veranstalter]'], ['Pacht und Gebühren an Gemeinde und Grundbesitzer', '[EUR]', '[Veranstalter]'], ['Beschäftigte und Ehrenamtliche aus der Region', '[Zahl]', '[Veranstalter, Vereine]'], ['Einnahmen von Vereinen (Stände, Ordner)', '[EUR]', '[Vereine]'], ['Infrastrukturverbesserungen', '[Art]', '[Gemeinde]'], ['Kosten der Gemeinde (Bauhof, Ordnungsamt, Reinigung)', '[EUR]', '[Gemeinde]']]),
      L(['Gäste vor Ort kurz befragen: Herkunft, Übernachtung, Ausgaben.', 'Betriebe vor Ort zu Umsatz in Festivalwoche und Vergleichswoche befragen.', 'Gemeinde und Landkreis getrennt befragen, weil der Effekt vor allem im engeren Umkreis spürbar ist.', 'Ergebnisse für Gemeinderat, Förderanträge und Öffentlichkeitsarbeit nutzen.'])
    ] },

  { key: 'wi_ausgaben', dom: 'wirtschaft', title: 'Ausgaben je Gast und Rechenschema', desc: 'Referenzwerte und Annahmen für die Wertschöpfung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_barth_2022', 'q_festival_thaller_2025', 'q_festival_hutzel_2025'],
    hilfe: 'Alle Werte sind Fremdstudien und je Festival sehr unterschiedlich. Eigene Annahmen offenlegen und nur gerundet kommunizieren. Zahlen aus dem Werte-Register (z. B. Wertschöpfung Österreich) hier nicht doppelt führen.',
    blocks: [
      H('Ausgaben je Gast'),
      TB(['Kennwert', 'Studienwert, Stichprobe'], [['Gastronomie auf Festivals in Deutschland 2015: Ø 45,10 EUR je Person', 'REPUCOM 2016, zitiert'], ['Gesamtausgaben Ø 160,75 EUR je Person', 'Festivalfire 2019, zitiert'], ['Tagesgast rund 26 EUR, Übernachtungsgast rund 110 EUR', 'Zeiner/Harrer, zitiert'], ['Ausgaben auf dem Gelände Ø 131 EUR', 'n=641, 2013'], ['Die Hypothese von rund 80 EUR je Tag war nicht prüfbar', 'nur 2 Veranstalter antworteten']]),
      T('Rechenschema der österreichischen Studie: Die Bruttowertschöpfung wird in direkte, indirekte und induzierte Effekte zerlegt. Annahmen: Übernachtung ab etwa 200 km einfacher Strecke, zwei Personen je Auto, zwei Drittel Anreise per Auto, Hotelpreis nach Ortsniveau; ergänzend Mobilfunk-Bewegungsdaten und persönliche Befragungen.'),
      L(['Effekte sind überwiegend lokal: Hotels im Umkreis von rund 20 km sind ausgebucht.', 'Beschäftigung ist saisonal; ein erheblicher Teil der Festivals arbeitet nur mit Ehrenamtlichen oder gemischt.', 'Daten von Statistikämtern oder Verbänden liegen nicht auf Festivalebene vor; Betriebe direkt befragen, feste Antwortoptionen vorgeben, Schwerpunkt Gemeinde.', 'Ergebnisse gegenüber Kommune und Politik für Genehmigung, Pacht und Infrastruktur nutzen.']),
      N('Befragung zur Wirkung: 33 Festivals mit ihren Gemeinden und Landkreisen, 28 vollständige Antworten (Studienwert, Stichprobe, Erhebung Februar bis März 2021, also in der Corona-Zeit). Antworten der Veranstalter zum Image wurden wegen sozialer Erwünschtheit ausgeschlossen.')
    ] }
];
