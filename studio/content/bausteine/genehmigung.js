'use strict';
// Bausteine der Domäne „Genehmigung und Recht“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'safety', dom: 'genehmigung', title: 'Sicherheit und Genehmigungen', desc: 'Kurzfassung für Rider und Technikunterlagen: Verantwortliche, Rettungswege, Dekoration, Anzeigen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_7', 'q_39_40_mvstaettvo', 'q_mvstaettvo_38'],
    hilfe: 'Kurzfassung für Rider, Technikunterlagen und Gewerke. Sie enthält keine eigenen Regeln, sondern verweist auf das, was gilt. Bei Veranstaltungen mit Sicherheitskonzept stattdessen die ausführlichen Bausteine verwenden.\nIntern: Mindestbreite von Rettungswegen {{w:rettungsweg.breite_min}} (§ 7 MVStättVO). Ein Sicherheitskonzept ist ab der Schwelle {{w:schwelle.sicherheitskonzept}} Pflicht (§ 43 MVStättVO, VaSi-Ri).\nDekoration: Der Begriff „B1“ stammt aus der alten DIN 4102; heute gilt die Einstufung nach DIN EN 13501-1. Im Zweifel das Prüfzeugnis oder das Datenblatt des Herstellers vorlegen lassen.',
    beispiel: 'Veranstaltungsleitung ist Anna Beispiel, Verantwortlicher für Veranstaltungstechnik Max Muster. Alle Dekorationsstoffe sind schwer entflammbar und mit Prüfzeugnis nachgewiesen. Eine Pyrotechnik-Anzeige liegt der Behörde seit dem 20.05.2027 vor.',
    blocks: [
      H('Sicherheit und Genehmigungen'),
      T('Diese Kurzfassung fasst die wichtigsten Punkte für alle Gewerke zusammen. Die verbindlichen Regeln stehen im Sicherheitskonzept, in den Auflagen der Genehmigungsbehörde und in der Hausordnung der Location. Im Zweifel gelten diese.'),
      L(['Die Veranstaltungsleitung und die Verantwortlichen für Veranstaltungstechnik sind benannt (siehe Ansprechpartner).', 'Rettungswege, Notausgänge und Feuerwehrzufahrten bleiben jederzeit frei und unverstellt. Rettungswege sind mindestens {{w:rettungsweg.breite_min}} breit.', 'Die genehmigte Besucherzahl und die genehmigten Bestuhlungs- und Rettungswegepläne werden eingehalten.', 'Dekoration und Ausstattung sind mindestens schwer entflammbar, in Rettungswegen nichtbrennbar. Die Nachweise (Prüfzeugnis, Datenblatt) liegen vor.', 'Pyrotechnik, Laser, Drohnen und Fliegende Bauten werden vorab angezeigt oder genehmigt. Die Nachweise werden am Veranstaltungsort vorgelegt.', 'Es gilt ein Rauchverbot einschließlich E-Zigaretten, wenn die Location nichts anderes regelt.']),
      N('Rechtliche Hinweise sind Bausteine und keine Rechtsberatung. Maßgeblich sind das Landesrecht (Versammlungsstättenverordnung des Bundeslandes), die Auflagen der Genehmigungsbehörde und die Hausordnung der Location.')
    ] },

  { key: 'sk_versich', dom: 'genehmigung', title: 'Haftpflichtversicherung', desc: 'Nachweis, Deckungssumme und Geltungsbereich',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Deckungssumme der Veranstalterhaftpflicht üblich {{w:versicherung.deckung}} pauschal für Personen- und Sachschäden (Praxiswert, kein gesetzlicher Wert). Vorgaben von Location und Behörde prüfen.\nGemietete Sachen, Bühnen, Pyrotechnik, Drohnen und Fliegende Bauten sind oft nur mit Zusatzvereinbarung oder gesonderter Police versichert. Die Police muss die konkrete Veranstaltung und den Zeitraum einschließen, nicht nur den Normalbetrieb.\nDen Versicherungsschein als Kopie in die Anlagen legen.',
    beispiel: 'Versicherer: Muster Versicherung AG, Versicherungsnummer 12345678, Deckungssumme 5 Mio. EUR pauschal. Gültig für Veranstaltungen im Jahr 2027, Technik und Bühne eingeschlossen.',
    blocks: [
      H('Haftpflichtversicherung'),
      K([['Versicherer', '[Name]'], ['Versicherungsnummer', '[Nummer]'], ['Deckungssumme', '[EUR, pauschal für Personen- und Sachschäden]'], ['Gültig für', '[Veranstaltung / Zeitraum]'], ['Eingeschlossen', '[z. B. Bühne, Technik, Pyrotechnik, gemietete Sachen]']]),
      N('Der Nachweis liegt als Anlage bei. Weitere Versicherungen (z. B. Veranstaltungsausfall, Drohne) sind gesondert aufgeführt, falls vorhanden.')
    ] },

  { key: 'antrag_docs', dom: 'genehmigung', title: 'Antragsunterlagen', desc: 'Prüfliste der Unterlagen und Nachweise für die Genehmigungsbehörde, nach Veranstaltungsart gegliedert',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis_kommunal', 'q_mbo_78', 'q_gema', 'q_23_1_sprengv', 'q_ostrv_tros_laserstrahlung', 'q_43_mvstaettvo_vasi_ri_23'],
    hilfe: 'Welche Unterlagen verlangt werden, entscheidet die Behörde im Einzelfall: Zuerst das Merkblatt oder Antragsformular der Kommune holen und die Liste daran ausrichten. Abschnitte streichen, die nicht zutreffen.\nVorlauf (Richtwerte, Praxis): Antrag auf Genehmigung je nach Kommune {{w:genehmigung.antrag_vorlauf}}. Verkehrsrechtliche Anordnung {{w:verkehr.vra_vorlauf}} vorher, Anzeige des Sanitätsdienstes {{w:sanitaet.anzeige_vorlauf}} vorher, Abstimmung mit der Lebensmittelüberwachung {{w:hygiene.vorlauf_behoerde}} vorher.\nSicherheitskonzept: Pflicht ab der Schwelle {{w:schwelle.sicherheitskonzept}}, darunter auf Anforderung der Behörde.\nPyrotechnik: Das Abbrennen der Kategorien T2 und F4 wird mindestens zwei Wochen vorher angezeigt. Laser der Klassen 3R, 3B und 4 sind anzeigepflichtig, der Weg ist je nach Land verschieden.\nGEMA: Die Anmeldung muss vor der Veranstaltung erfolgen, nicht erst danach.',
    beispiel: 'Stadtfest mit Open-Air-Bühne und Festzelt: Immer, Versammlungsstätte, Open Air, Fliegende Bauten, Gastronomie und Musik/GEMA bleiben stehen, Pyrotechnik, Laser und Umzug werden gestrichen.',
    blocks: [
      H('Unterlagen für den Antrag'),
      T('Welche Unterlagen die Behörde verlangt, entscheidet sie im Einzelfall. Diese Prüfliste fasst die üblichen Unterlagen zusammen. Abschnitte und Zeilen, die nicht zutreffen, werden gestrichen.'),
      H('Immer', 2),
      C(['Antragsformular der Behörde', 'Veranstaltungsbeschreibung mit Programm und Zeitplan', 'Lageplan', 'Nachweis der Veranstaltungsleitung und der Verantwortlichen für Veranstaltungstechnik', 'Kommunikationsliste mit Ansprechpartnern', 'Haftpflichtversicherung']),
      H('Musik und GEMA', 2),
      C(['Anmeldung der Veranstaltung bei der GEMA vor Beginn (bei öffentlicher Musikwiedergabe, live oder von Tonträgern)', 'Musikfolge oder Programm für die Meldung nach der Veranstaltung']),
      H('Versammlungsstätte und größere Veranstaltungen', 2),
      C(['Bestuhlungs- und Rettungswegeplan', 'Sicherheitskonzept (Pflicht ab {{w:schwelle.sicherheitskonzept}}, darunter auf Anforderung; Mindestinhalt siehe Anhang)', 'Brandschutzordnung', 'Sanitätskonzept und Anzeige beim Sanitäts- und Rettungsdienst', 'Räumungskonzept mit Durchsagetexten']),
      H('Open Air', 2),
      C(['Verkehrs- und Parkraumkonzept mit Sperr- und Umleitungsplan', 'Verkehrsrechtliche Anordnung und Sondernutzungserlaubnis für öffentliche Flächen', 'Lärmschutz: Angaben zu Beschallung, Ende der Veranstaltung und Anwohnerinformation', 'Wetter- und Räumungskonzept, bei größeren Veranstaltungen Prüfung des Blitzschutzes der Aufbauten (Schwelle: {{w:schwelle.blitzschutz_pruefung}})', 'Toiletten-, Wasser- und Abfallkonzept']),
      H('Fliegende Bauten (Zelt, Bühne, Tribüne)', 2),
      C(['Ausführungsgenehmigung mit Prüfbuch des Fliegenden Baus', 'Gebrauchsabnahme durch die Bauaufsicht vor der ersten Nutzung am Standort', 'Standsicherheitsnachweis und Windlastangaben, Verankerungsplan', 'Nachweis der Verantwortlichen für Aufbau und Abbau']),
      H('Pyrotechnik und offenes Feuer', 2),
      C(['Anzeige oder Erlaubnis nach Sprengstoffrecht bei der zuständigen Behörde', 'Nachweis der Befähigung des Pyrotechnikers (Erlaubnis oder Befähigungsschein)', 'Abbrennplan mit Sicherheitsabständen, Lagerung und Transport', 'Abstimmung mit der Feuerwehr']),
      H('Laser', 2),
      C(['Anzeige bei der zuständigen Behörde (Laserklassen 3R, 3B und 4)', 'Gefährdungsbeurteilung und Benennung des Laserschutzbeauftragten', 'Leistungs- und Strahlverlaufsangaben, Absicherung des Publikumsbereichs']),
      H('Umzug und Festzug', 2),
      C(['Streckenplan und Aufstellungsplan', 'Sperrplan mit Schutz der Querstraßen vor Überfahrten', 'Nachweise der Fahrzeuge (Zulassung, Wagenbegleiter, Aufbauten)', 'Verkehrsrechtliche Anordnung']),
      H('Gastronomie', 2),
      C(['Anzeige des Ausschanks (Baden-Württemberg, spätestens zwei Wochen vorher) oder Gestattung (andere Länder)', 'Anmeldung bei der Lebensmittelüberwachung mit Standliste und Speisenangebot', 'Hygiene- und Allergenkonzept der Stände', 'Aushang Jugendschutz']),
      H('Drohnen', 2),
      C(['Unterlagen zum Drohnenflug und Zustimmungen der zuständigen Stellen (siehe Drohnenbausteine)'])
    ] },

  { key: 'vs_inhalt', dom: 'genehmigung', title: 'Mindestinhalt eines Sicherheitskonzepts', desc: 'Prüfliste (Anhang): Bestandteile und Anlass nach VaSi-Ri § 23, mit Fundstelle im Dokument',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_43_mvstaettvo_vasi_ri_23'],
    hilfe: 'Als Anhang vor der Abgabe nutzen: In der Spalte „Fundstelle“ das Kapitel oder die Seite eintragen. Fehlt ein Punkt, entweder ergänzen oder begründen, warum er hier entfällt.\nAnlass: Ein Sicherheitskonzept ist ab der Schwelle {{w:schwelle.sicherheitskonzept}} erforderlich, außerdem auf Anforderung der Behörde und bei erhöhtem Gefährdungspotenzial (z. B. Besucher im Verhältnis zur Einwohnerzahl, besondere Risiken). Es entsteht im Einvernehmen mit den Stellen der Gefahrenabwehr.',
    beispiel: 'Kommunikationsliste: Fundstelle Kapitel 2.3, Anlage A4. Räumungskonzept: Kapitel 7 mit Durchsagetexten in Anlage A6.',
    blocks: [
      H('Anhang: Mindestinhalt eines Sicherheitskonzepts'),
      T('Ein Sicherheitskonzept wird auf Anforderung der Genehmigungsbehörde erstellt, ab einer Besucherzahl über der Schwelle {{w:schwelle.sicherheitskonzept}} und bei erhöhtem Gefährdungspotenzial. Es entsteht im Einvernehmen mit den Stellen der öffentlichen Gefahrenabwehr und wird bei Bedarf fortgeschrieben. Es erfasst die Gefährdungen systematisch und legt vorbeugende und reaktive Maßnahmen fest, damit das Restrisiko auf ein allgemein akzeptiertes Maß sinkt. Die folgende Liste zeigt, wo die Bestandteile in diesem Dokument zu finden sind.'),
      TB(['Bestandteil', 'Baustein im Dokument', 'Fundstelle'], [
        ['Veranstalter und Betreiber mit Erreichbarkeit vor und während der Veranstaltung', 'Eckdaten, Organisation und Zuständigkeiten', '[Kapitel, Seite]'],
        ['Verantwortliche Personen, insbesondere Veranstaltungsleitung, mit Erreichbarkeit', 'Organisation und Zuständigkeiten, Veranstaltungsleitung', '[Kapitel, Seite]'],
        ['Kommunikationsliste mit Name, Funktion und Erreichbarkeit aller Beteiligten, dazu Organigramm', 'Ansprechpartner und Kommunikationsliste, Organisation', '[Kapitel, Seite]'],
        ['Beschreibung des Regelzustands und des geplanten Ablaufs mit Übersichts- und Detailplänen, Flucht- und Rettungswegeplänen, Verkehrslenkungsplänen, Feuerwehrplänen und Ablaufplänen', 'Veranstaltungsbeschreibung, Ablaufplan, Anlagen', '[Kapitel, Seite]'],
        ['Gefährdungen und Schutzmaßnahmen mit Verantwortlichen', 'Kapitel Risikoanalyse und Maßnahmen', '[Kapitel, Seite]'],
        ['Störfallpläne', 'Störfallstab, Szenarien', '[Kapitel, Seite]'],
        ['Brandschutzordnung und gegebenenfalls Brandschutzkonzept', 'Kapitel Brandschutz', '[Kapitel, Seite]'],
        ['Ordnungsdienstkonzept', 'Kapitel Ordnungsdienst', '[Kapitel, Seite]'],
        ['Sanitäts- und Rettungsdienstkonzept', 'Kapitel Sanitätsdienst', '[Kapitel, Seite]'],
        ['Hygienekonzept, falls erforderlich', 'Kapitel Hygiene', '[Kapitel, Seite]'],
        ['Räumungskonzept mit Sicherheitsdurchsagen', 'Kapitel Räumung, Anlage Durchsagen', '[Kapitel, Seite]'],
        ['Erklärung des Einvernehmens der beteiligten Stellen', 'Einvernehmen und Unterschriften', '[Kapitel, Seite]']]),
      T('Der Veranstalter ist für die Umsetzung verantwortlich: Beauftragung geeigneter Dienstleister, Unterweisung der Beteiligten, Auswahl zuverlässiger Führungskräfte und laufende Kontrolle der Schutzmaßnahmen im Sinne eines kontinuierlichen Verbesserungsprozesses.')
    ] },

  { key: 'dh_anschreiben', dom: 'genehmigung', title: 'Anschreiben Drohnenflug', desc: 'Anlass, Zeitraum, Höhe, Bitte um Zustimmung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dvo_eu_2019_947'],
    hilfe: 'Das Anschreiben geht an die Stelle, die nach § 21h LuftVO zustimmen muss (Betreiber, Behörde, Flugleitung, Naturschutzbehörde). Je Gebiet ein Anschreiben oder je Gebiet ein Abschnitt, wenn dieselbe Stelle zuständig ist.\nHöhe: in der offenen Kategorie höchstens {{w:drohne.hoehe_max}}. Als Anlagen Flugbeschreibung, Gerätenachweise und Versicherung beilegen. Zustimmungen schriftlich einholen, mündliche Zusagen reichen nicht für die Dokumentation.',
    beispiel: 'Sehr geehrte Damen und Herren, im Rahmen des Sommerfests am 12.07.2027 möchte ich mit einer Drohne die Veranstaltung dokumentieren. Die Flughöhe liegt zwischen 30 und 60 Metern. Ich bitte um Zustimmung für den Betrieb in der Nähe der Bundesstraße.',
    blocks: [
      H('Antrag auf Zustimmung zum Betrieb eines unbemannten Fluggeräts'),
      K([['Empfänger', '[Name, Behörde / Betreiber]'], ['Anlass', '{{projekt}}'], ['Datum und Uhrzeit', '{{datum}}, von [Uhrzeit] bis [Uhrzeit] Uhr'], ['Einsatzort', '[Ort, Strecke oder Fläche]']]),
      T('Sehr geehrte Damen und Herren,'),
      T('im Rahmen von {{projekt}} am {{datum}} möchte ich mit einer Drohne [Zweck, z. B. die Veranstaltung begleiten und dokumentieren]. Die Flughöhe liegt voraussichtlich zwischen [Höhe] und [Höhe] Metern und überschreitet {{w:drohne.hoehe_max}} nicht.'),
      T('Der Einsatzort berührt Gebiete, in denen der Betrieb nach § 21h Luftverkehrs-Ordnung nur mit Zustimmung oder unter Auflagen zulässig ist. Ich bitte um Ihre Zustimmung. Die betroffenen Gebiete und die vorgesehenen Maßnahmen sind auf den folgenden Seiten beschrieben.'),
      T('Bei Rückfragen erreichen Sie mich unter {{telefon}} oder {{email}}.')
    ] },

  { key: 'dh_gebiete', dom: 'genehmigung', title: 'Prüfung der Gebiete (Übersicht)', desc: 'Welche Beschränkungen am Einsatzort gelten',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo', 'q_luftvo_dipul'],
    hilfe: 'Vor dem Antrag das Einsatzgebiet in den Karten prüfen (DFS-Drohnenkarte, Geoportale der Länder, die Plattform dipul des Bundes) und nur die zutreffenden Gebiete weiterführen. Die Abstände stammen aus § 21h LuftVO, Stand der Prüfung November 2026. Abstand zum Flugplatz: {{w:drohne.flugplatz_abstand}}; seitlicher Abstand zu geschützten Objekten: {{w:drohne.abstand_100m}}.',
    beispiel: 'Zutreffend: Bundesstraße 150 m nördlich, Wohngrundstücke im Umfeld, Veranstaltung mit Menschenansammlung. Nicht zutreffend: Flugplatz, Kontrollzone, Naturschutz.',
    blocks: [
      H('Prüfung der Gebiete am Einsatzort'),
      T('Vor dem Antrag wird geprüft, welche Beschränkungen am Einsatzort gelten. Hilfsmittel sind die Karten der Luftfahrtbehörden und der Flugsicherung (z. B. Drohnen-Karte der DFS, Plattform dipul des Bundes) und die Geodaten der Länder.'),
      TB(['Gebiet', 'Abstand / Regel', 'Trifft zu'], [['Flugplatz, Flughafen', 'Flugplatz {{w:drohne.flugplatz_abstand}}, Flughafen {{w:drohne.flughafen_abstand}}', '[ja / nein]'], ['Kontrollzone', 'Freigabe der Flugsicherung', '[ja / nein]'], ['Industrie-, Energie-, Vollzugs-, militärische Anlage', 'unter {{w:drohne.abstand_100m}} seitlich', '[ja / nein]'], ['Behörde, Polizei, diplomatische Vertretung', 'unter {{w:drohne.abstand_100m}} seitlich', '[ja / nein]'], ['Bundesfernstraße, Wasserstraße, Bahnanlage', 'unter {{w:drohne.abstand_100m}} seitlich', '[ja / nein]'], ['Naturschutzgebiet, Nationalpark', 'im Gebiet', '[ja / nein]'], ['Wohngrundstücke', 'darüber', '[ja / nein]'], ['Krankenhaus', 'unter {{w:drohne.abstand_100m}} seitlich', '[ja / nein]'], ['Freibad, Badestrand', 'während der Öffnungszeiten', '[ja / nein]'], ['Einsatzort von Polizei, Feuerwehr, Rettung', 'unter {{w:drohne.abstand_100m}} seitlich', '[ja / nein]'], ['Menschenansammlung, Veranstaltung', 'Überflug in A1 unzulässig', '[ja / nein]'], ['Sonstige (Flugbeschränkungsgebiet, Allgemeinverfügung, Landesrecht)', 'nach Grundlage', '[ja / nein]']]),
      N('Die Abstände und Voraussetzungen sind sinngemäß aus § 21h der Luftverkehrs-Ordnung zusammengefasst. Bitte den aktuellen Wortlaut prüfen.')
    ] },

  { key: 'dh_flugplatz', dom: 'genehmigung', title: 'Gebiet: Flugplatz oder Flughafen', desc: 'Flugplatz 1,5 km, Flughafen 1 km seitlich sowie Verlängerung der Bahnmittellinie',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_flugplatz,
    hilfe: 'Flugplatz (ohne Flughafen): Abstand {{w:drohne.flugplatz_abstand}}, Betrieb zulässig in der Kategorie „speziell“ oder mit Zustimmung von Luftaufsicht, Flugleitung oder Betreiber. Flughafen: {{w:drohne.flughafen_abstand}}, nur in der Kategorie „speziell“. Abstand in der Karte messen und dokumentieren.',
    beispiel: 'Verkehrslandeplatz Beispielstadt, geringster Abstand 1,2 km. Zustimmung der Flugleitung per E-Mail vom 03.06.2027 liegt vor, der Flug wird bei Platzrunden unterbrochen.',
    blocks: [
      H('Flugplatz oder Flughafen'),
      T('Der Betrieb findet im Umkreis eines Flugplatzes oder Flughafens statt.'),
      K([['Objekt / Gebiet', '[Name des Flugplatzes]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'Flugplatz {{w:drohne.flugplatz_abstand}}; Flughafen {{w:drohne.flughafen_abstand}}; geringster Abstand [m]'], ['Zustimmung durch', 'Luftaufsichtsstelle, Flugleitung oder Betreiber des Flugplatzes (alternativ Kategorie „speziell“); am Flughafen nur Kategorie „speziell“'], ['Maßnahmen', 'Absprache mit der Flugleitung, Funkkontakt oder Telefon bereithalten, Flug bei Luftverkehr sofort beenden']]),
      N('Bei Flugplätzen (ohne Flughäfen) im Abstand unter 1,5 km ist der Betrieb in der Kategorie „speziell“ oder mit Zustimmung der Luftaufsicht, der Flugleitung oder des Betreibers zulässig. Bei Flughäfen ist er nur in der Kategorie „speziell“ zulässig.')
    ] },

  { key: 'dh_kontroll', dom: 'genehmigung', title: 'Gebiet: Kontrollzone', desc: 'innerhalb der Kontrollzone',
    stand: '2026-11', pruefen: '2027-05', quellen: ['q_21h_luftvo', 'q_dfs_nfl_2026'],
    when: a => a.dq_kontroll,
    hilfe: 'Der Betrieb in Kontrollzonen braucht eine Flugverkehrskontrollfreigabe der Flugsicherung, bevor geflogen wird. Seit 06.08.2026 gelten für die Kontrollzonen mehrerer Flughäfen neue Verfahren der DFS (NfL 2026-1-3960): in bestimmten Zonen kann unter Auflagen eine allgemeine Freigabe genügen, in der innersten Zone ist immer eine individuelle Freigabe nötig. Die Höhen- und Zonenwerte stehen in der aktuellen NfL und ändern sich, deshalb vor jedem Flug nachlesen.',
    beispiel: 'Kontrollzone Beispielstadt, Zone 3. Allgemeine Freigabe mit Auflagen, maximale Höhe 45 m, Flug am 12.07.2027 zwischen 14:00 und 16:00 Uhr.',
    blocks: [
      H('Kontrollzone'),
      T('Der Betrieb findet in einer Kontrollzone statt.'),
      K([['Objekt / Gebiet', '[Kontrollzone / Flughafen]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'innerhalb der Kontrollzone, geringster Abstand [m]'], ['Zustimmung durch', 'Flugverkehrskontrollfreigabe der zuständigen Flugsicherung (DFS bzw. Tower)'], ['Maßnahmen', 'Freigabe liegt vor Flugbeginn vor, Bedingungen der Freigabe (Höhe, Zeit, Bereich) werden eingehalten']]),
      N('In Kontrollzonen ist vor dem Flug eine Freigabe der Flugsicherung nötig. Für einige Kontrollzonen gibt es seit August 2026 neue Verfahren der DFS (allgemeine Freigabe in bestimmten Zonen unter Auflagen, in der innersten Zone individuelle Freigabe). Bitte die aktuelle Veröffentlichung der DFS prüfen.')
    ] },

  { key: 'dh_anlagen_geb', dom: 'genehmigung', title: 'Gebiet: Industrie-, Energie-, Vollzugs- oder militärische Anlage', desc: 'weniger als 100 m seitlich',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_anlagen,
    hilfe: 'Hierzu zählen auch Einrichtungen der Biostoffklasse 4 (Hochsicherheitslabore). Zustimmung durch den Betreiber der Anlage einholen, bei militärischen Anlagen durch die zuständige Dienststelle.',
    beispiel: 'Umspannwerk 80 m östlich der Wiese. Der Betreiber stimmt dem Flug unter der Bedingung zu, dass das Anlagengelände nicht überflogen wird.',
    blocks: [
      H('Industrie-, Energie-, Vollzugs- oder militärische Anlage'),
      T('Der Betrieb findet in der Nähe einer Anlage statt, die besonders geschützt ist (Industrieanlage, Anlage zentraler Energieerzeugung oder -verteilung, Justizvollzug, Maßregelvollzug, militärische Anlage).'),
      K([['Objekt / Gebiet', '[Anlage, z. B. Kraftwerk, Umspannwerk, Werk]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'weniger als {{w:drohne.abstand_100m}} seitlich, geringster Abstand [m]'], ['Zustimmung durch', 'zuständige Stelle oder Betreiber der Anlage'], ['Maßnahmen', 'Kein Überflug des Anlagengeländes, keine Aufnahmen der Anlage, Mindestabstand [m]']]),
      N('Auch Einrichtungen der Biostoffklasse 4 gehören dazu. Dezentrale Erzeugungsanlagen im Sinne des Energiewirtschaftsgesetzes (z. B. einzelne Photovoltaikanlagen) zählen nicht dazu.')
    ] },

  { key: 'dh_behoerden', dom: 'genehmigung', title: 'Gebiet: Behörde, Polizei oder diplomatische Vertretung', desc: 'weniger als 100 m seitlich',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_behoerden,
    hilfe: 'Gilt auch für Sicherheitsbehörden und Polizeiliegenschaften. Ohne ausdrückliche Zustimmung ist der Betrieb in diesem Bereich nicht zulässig. Ansprechpartner bei der Dienststelle früh anfragen.',
    beispiel: 'Polizeirevier Mitte, 60 m westlich des Startplatzes. Zustimmung des Revierleiters vom 10.06.2027, Flug nur östlich der Hauptstraße.',
    blocks: [
      H('Behörde, Polizei oder diplomatische Vertretung'),
      T('Der Betrieb findet in der Nähe einer geschützten Liegenschaft statt (Verfassungsorgane, oberste und obere Behörden, diplomatische Vertretungen, internationale Organisationen, Polizei und Sicherheitsbehörden).'),
      K([['Objekt / Gebiet', '[Liegenschaft, Adresse]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'weniger als {{w:drohne.abstand_100m}} seitlich, geringster Abstand [m]'], ['Zustimmung durch', 'zuständige Stelle oder Betreiber der Liegenschaft'], ['Maßnahmen', 'Kein Überflug des Geländes, Rücksprache mit der Dienststelle vor dem Start, Flug wird bei Einsatzlage sofort unterbrochen']]),
      N('Der Betrieb ist nur mit ausdrücklicher Zustimmung zulässig.')
    ] },

  { key: 'dh_verkehrsweg', dom: 'genehmigung', title: 'Gebiet: Bundesfernstraße, Wasserstraße oder Bahnanlage', desc: 'weniger als 100 m seitlich',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_verkehr,
    hilfe: 'Gilt für Bundesfernstraßen (Autobahnen und Bundesstraßen), Bundeswasserstraßen und Bahnanlagen, nicht für Landes- und Kreisstraßen. Wenn die Flughöhe stets kleiner als der seitliche Abstand ist (und der Abstand über 10 m liegt), ist keine Zustimmung nötig. Abstände in der Karte messen und dokumentieren.',
    beispiel: 'Bundesstraße 292, geringster seitlicher Abstand 70 m, Flughöhe maximal 40 m und damit stets unter dem Abstand. Keine Zustimmung nötig, Flug wird bei Verkehrsstau unterbrochen.',
    blocks: [
      H('Bundesfernstraße, Wasserstraße oder Bahnanlage'),
      T('Der Betrieb findet in der Nähe eines Verkehrsweges des Bundes statt (Bundesfernstraße, Bundeswasserstraße, Bahnanlage).'),
      K([['Objekt / Gebiet', '[Straße, Wasserstraße oder Strecke]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'weniger als {{w:drohne.abstand_100m}} seitlich, geringster Abstand [m]'], ['Zustimmung durch', 'zuständige Stelle oder Betreiber (z. B. Straßenbaulastträger, Wasserstraßen- und Schifffahrtsverwaltung, Bahnbetreiber)'], ['Maßnahmen', 'Kein Flug über fließendem Verkehr, Zügen oder Schiffen, Blendung und Ablenkung ausgeschlossen']]),
      N('Zulässig sind ein Überflug in der Kategorie „speziell“ mit passender Risikobewertung, der Betrieb mit ausdrücklicher Zustimmung, oder ein Betrieb, bei dem die Flughöhe stets unter dem seitlichen Abstand liegt (und dieser über 10 m beträgt). Über Wasserstraßen gelten zusätzliche Bedingungen.')
    ] },

  { key: 'dh_natur', dom: 'genehmigung', title: 'Gebiet: Schutzgebiet', desc: 'im Gebiet bzw. darüber',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_natur,
    hilfe: 'Schutzstatus und Verordnung des Gebiets bei der Naturschutzbehörde erfragen. Brut- und Setzzeiten beachten. Ohne Zustimmung gelten strenge Bedingungen (u. a. nicht freizeitliche Nutzung, Flughöhe über 100 m, zwingende Notwendigkeit).',
    beispiel: 'Naturschutzgebiet „Beispielwiese“. Die Naturschutzbehörde stimmt dem Flug am 12.07.2027 unter der Auflage zu, einen Abstand von 200 m zu den Brutplätzen einzuhalten.',
    blocks: [
      H('Schutzgebiet'),
      T('Der Betrieb findet in oder über einem Schutzgebiet statt (Naturschutzgebiet, Nationalpark, weitere Schutzgebiete nach Naturschutzrecht).'),
      K([['Objekt / Gebiet', '[Gebiet, Schutzstatus]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'im Gebiet bzw. darüber, geringster Abstand [m]'], ['Zustimmung durch', 'zuständige Naturschutzbehörde; weitere Regeln nach Landesrecht'], ['Maßnahmen', 'Keine Störung von Tieren, Mindestabstand zu Brut- und Rastplätzen, kein Flug während der Brutzeit ohne Freigabe']]),
      N('Ohne Zustimmung gelten strenge Bedingungen (z. B. keine Freizeitnutzung, Mindesthöhe, nur wenn unumgänglich). Landesrechtliche Regelungen und Gebietsverordnungen können abweichen.')
    ] },

  { key: 'dh_wohn', dom: 'genehmigung', title: 'Gebiet: Wohngrundstücke', desc: 'über dem Grundstück',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_wohn,
    hilfe: 'Zustimmung der Eigentümer und Nutzungsberechtigten, bei vielen Betroffenen ersatzweise Vorabinformation und Zustimmung per Aushang. Ohne Zustimmung nur bei Geräten bis 0,25 kg ohne Aufnahmefähigkeit oder bei hoher Flughöhe (mindestens 100 m) unter weiteren Bedingungen; nicht zwischen 22:00 und 6:00 Uhr.',
    beispiel: 'Wohngebiet Nord, 30 Haushalte. Information per Einwurf am 01.07.2027, Flug nur zwischen 14:00 und 16:00 Uhr, keine Aufnahmen privater Bereiche.',
    blocks: [
      H('Wohngrundstücke'),
      T('Der Betrieb findet über oder in der Nähe von Wohngrundstücken statt.'),
      K([['Objekt / Gebiet', '[Straße, Bereich]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'über dem Grundstück, geringster Abstand [m]'], ['Zustimmung durch', 'Eigentümer oder Nutzungsberechtigte'], ['Maßnahmen', 'Vorabinformation der Anwohner, keine Flüge in der Nachtruhe, keine Aufnahmen privater Bereiche']]),
      N('Ohne Zustimmung nur bei Geräten bis 250 g ohne Kamera oder Datenübertragung, oder bei einer Flughöhe von mindestens 100 m unter weiteren Bedingungen (u. a. Erforderlichkeit, Vorabinformation, keine Flüge zwischen 22:00 und 6:00 Uhr, Lärmrichtwerte).')
    ] },

  { key: 'dh_klinik', dom: 'genehmigung', title: 'Gebiet: Krankenhaus', desc: 'weniger als 100 m seitlich',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_klinik,
    hilfe: 'Nur mit ausdrücklicher Zustimmung des Betreibers zulässig. Landeplätze und Anflugwege für Hubschrauber müssen frei bleiben; die Klinikleitung kennt die Zeiten und Wege.',
    beispiel: 'Kreiskrankenhaus, 90 m südlich. Zustimmung der Verwaltungsleitung vom 07.06.2027, Hubschrauberlandeplatz wird nicht überflogen.',
    blocks: [
      H('Krankenhaus'),
      T('Der Betrieb findet in der Nähe eines Krankenhauses statt.'),
      K([['Objekt / Gebiet', '[Krankenhaus]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'weniger als {{w:drohne.abstand_100m}} seitlich, geringster Abstand [m]'], ['Zustimmung durch', 'Betreiber des Krankenhauses'], ['Maßnahmen', 'Kein Flug über Landeplätzen und Zufahrten für den Rettungsdienst, Hubschrauberanflug hat Vorrang']]),
      N('Nur mit ausdrücklicher Zustimmung des Betreibers zulässig.')
    ] },

  { key: 'dh_bad', dom: 'genehmigung', title: 'Gebiet: Freibad oder Badestrand', desc: 'über der Anlage',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_bad,
    hilfe: 'Der Betrieb über Freibädern und Badestränden ist nur außerhalb der Betriebs- und Badezeiten zulässig. Öffnungszeiten beim Betreiber erfragen und die Flugzeit darauf abstimmen.',
    beispiel: 'Freibad Beispielstadt, geöffnet bis 20:00 Uhr. Flug am 12.07.2027 erst ab 20:30 Uhr, Absprache mit dem Betreiber.',
    blocks: [
      H('Freibad oder Badestrand'),
      T('Der Betrieb findet über einem Freibad oder Badestrand statt.'),
      K([['Objekt / Gebiet', '[Bad / Strand]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'über der Anlage, geringster Abstand [m]'], ['Zustimmung durch', 'Betreiber (außerhalb der Betriebs- und Badezeiten zulässig)'], ['Maßnahmen', 'Flug nur außerhalb der Betriebszeiten, Absprache mit dem Betreiber']]),
      N('Zu Betriebs- und Badezeiten ist der Betrieb nicht zulässig, außerhalb davon möglich.')
    ] },

  { key: 'dh_einsatz', dom: 'genehmigung', title: 'Gebiet: Einsatzort von Behörden oder Rettungskräften', desc: 'weniger als 100 m seitlich',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_einsatz,
    hilfe: 'Hier geht es um Einsatz- und Unfallorte in der Nähe, nicht um Veranstaltungen. Der Einsatzleiter vor Ort muss zustimmen; sinnvoll ist, den Startplatz mit Feuerwehr und Rettungsdienst vorab abzusprechen.',
    beispiel: 'Feuerwehr und Rettungsdienst sind vor Ort. Bei einem Einsatz im Umfeld wird der Flug sofort beendet und die Drohne landet am Startplatz.',
    blocks: [
      H('Einsatzort von Behörden oder Rettungskräften'),
      T('Es ist denkbar, dass der Betrieb in der Nähe eines Einsatz- oder Unfallortes von Polizei, Feuerwehr oder Rettungsdienst stattfindet.'),
      K([['Objekt / Gebiet', '[Einsatzort / Wache]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'weniger als {{w:drohne.abstand_100m}} seitlich, geringster Abstand [m]'], ['Zustimmung durch', 'Einsatzleiter vor Ort'], ['Maßnahmen', 'Flug sofort abbrechen, wenn sich ein Einsatz abzeichnet, Gerät landen und Einsatzkräfte nicht behindern']]),
      N('Über Einsatzorten gilt ein Betriebsverbot ohne Zustimmung des Einsatzleiters.')
    ] },

  { key: 'dh_menschen', dom: 'genehmigung', title: 'Gebiet: Menschenansammlung oder Veranstaltung', desc: 'über oder neben Personen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo', 'q_dvo_eu_2019_947'],
    when: a => a.dq_menschen,
    hilfe: 'In der offenen Kategorie A1 darf eine Menschenansammlung nicht überflogen werden; für den Überflug braucht es die Kategorie „speziell“ mit Risikobewertung. Mitwirkende, die informiert sind und zugestimmt haben, gelten nicht als unbeteiligt. Start- und Landeplatz absperren.',
    beispiel: 'Stadtfest, bis zu 1.800 Besucher. Der Flug erfolgt seitlich neben der Fläche. Der Startplatz hinter der Bühne ist abgesperrt, ein Beobachter achtet auf Unbeteiligte.',
    blocks: [
      H('Menschenansammlung oder Veranstaltung'),
      T('Der Flug findet im Umfeld einer Veranstaltung oder Menschenansammlung statt.'),
      K([['Objekt / Gebiet', '[Veranstaltung, erwartete Personenzahl]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', 'über oder neben Personen, geringster Abstand [m]'], ['Zustimmung durch', 'Veranstalter und Ordnungsbehörde'], ['Maßnahmen', 'Betrieb seitlich neben den Personen, Startplatz abgesperrt, Flug wird bei Annäherung Unbeteiligter abgebrochen, Hinweis auf Aufnahmen an den Zugängen']]),
      N('In der offenen Kategorie A1 ist der Überflug von Menschenansammlungen nicht zulässig. Mitwirkende, die informiert sind und dem Flug zugestimmt haben, gelten als beteiligt. Für den Überflug von Menschenansammlungen ist die Kategorie „speziell“ nötig.')
    ] },

  { key: 'dh_sonstige', dom: 'genehmigung', title: 'Gebiet: Sonstige Beschränkung', desc: '[Abstand / Bereich]',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_21h_luftvo'],
    when: a => a.dq_sonstige,
    hilfe: 'Hier gehören zum Beispiel Flugbeschränkungsgebiete, Allgemeinverfügungen der Kommune und Landesrecht hin. Rechtsgrundlage genau nennen, damit die zuständige Stelle den Antrag zuordnen kann.',
    beispiel: 'Allgemeinverfügung der Stadt vom 01.03.2027: Drohnenverbot im Stadtgebiet während des Stadtfests. Ausnahme beantragt beim Ordnungsamt.',
    blocks: [
      H('Sonstige Beschränkung'),
      T('Für den Einsatzort gilt eine weitere Beschränkung (z. B. Flugbeschränkungsgebiet, Allgemeinverfügung der Kommune, Betriebsverbot bei Veranstaltung, Landesrecht).'),
      K([['Objekt / Gebiet', '[Gebiet, Rechtsgrundlage]'], ['Betreiber / Ansprechpartner', '[Name, Kontakt]'], ['Abstand / Lage', '[Abstand / Bereich], geringster Abstand [m]'], ['Zustimmung durch', '[zuständige Stelle]'], ['Maßnahmen', '[Maßnahmen]']]),
      N('Die zuständige Stelle und die Voraussetzungen ergeben sich aus der jeweiligen Rechtsgrundlage.')
    ] },

  { key: 'dh_flug', dom: 'genehmigung', title: 'Flugbeschreibung', desc: 'Ort, Zeit, Höhe, Sichtflug, Startplatz',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dvo_eu_2019_947'],
    hilfe: 'Flughöhe: in der offenen Kategorie höchstens {{w:drohne.hoehe_max}}.\nMenschenansammlungen dürfen in der offenen Kategorie A1 nicht überflogen werden. Abstand zu unbeteiligten Personen in A2 mindestens 30 m (5 m im Langsamflug), in A3 mindestens 150 m zu Wohn-, Gewerbe- und Erholungsgebieten.\nSichtflug: Drohne immer mit bloßem Auge sehen. Karte mit Fluggebiet, Startplatz und Abständen beifügen.',
    beispiel: 'Dokumentation des Stadtfests, 12.07.2027, 14:00 bis 16:00 Uhr, Marktplatz, Flughöhe 30 bis 60 m, Startplatz hinter der Bühne, Fernpilot und Beobachter benannt.',
    blocks: [
      H('Beschreibung des Fluges'),
      K([['Zweck', '[Zweck des Fluges]'], ['Datum', '{{datum}}'], ['Zeitraum', 'von [Uhrzeit] bis [Uhrzeit] Uhr'], ['Einsatzort', '[Ort, Koordinaten]'], ['Flughöhe', '[von] bis [bis] m über Grund, maximal {{w:drohne.hoehe_max}}'], ['Betriebsart', 'Sichtflug, Drohne bleibt ständig im Blick'], ['Startplatz', '[Ort]'], ['Besatzung', 'Fernpilot [Name], Beobachter [Name]'], ['Erreichbarkeit', '{{ansprechpartner}}, {{telefon}}, {{email}}'], ['Gewerblich', '[nein / ja]']]),
      T('Das Fluggebiet ist auf der Karte dargestellt.'),
      { type: 'image', file: '', caption: '[Karte mit Fluggebiet, Startplatz und Abständen einfügen]', size: 'full' }
    ] },

  { key: 'dh_geraete', dom: 'genehmigung', title: 'Geräte, Nachweise und Versicherung', desc: 'Drohne, Klasse, Kategorie, e-ID, Kompetenznachweis, Versicherung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dvo_eu_2019_947', 'q_delvo_eu_2019_945'],
    hilfe: 'Registrierung als Betreiber beim Luftfahrt-Bundesamt (LBA) ab 250 g Startmasse oder bei Kamera; die e-ID gehört sichtbar ans Gerät. Kompetenznachweis A1/A3 (Online-Prüfung) bzw. Fernpiloten-Zeugnis A2. Eine Haftpflichtversicherung ist Pflicht.\nKlassen: C0 unter 250 g (A1), C1 unter 900 g (A1), C2 unter 4 kg (A2), C3 und C4 unter 25 kg (A3). Drohnen ohne Klassenkennzeichen fallen seit 2024 unter Übergangsregeln nach Startmasse; im Zweifel beim Hersteller oder beim LBA nachfragen.',
    beispiel: 'Gerät: Muster Air 3, Klasse C1, Startmasse 720 g, Kategorie offen A1. Betreiber-e-ID DEU-OP-xxxx, Kompetenznachweis A1/A3 gültig bis 03.2030, Versicherung Muster AG.',
    blocks: [
      H('Geräte, Nachweise und Versicherung'),
      TB(['Gerät', 'Klasse', 'Kategorie', 'Startmasse'], [['[Hersteller, Modell]', '[C0 bis C4 / ohne]', '[offen A1 / A2 / A3, speziell]', '[g]'], ['[weiteres Gerät]', '', '', '']]),
      K([['Betreiber / Fernpilot', '{{ansprechpartner}}'], ['Betreiber-e-ID', '[e-ID]'], ['Fernpilot-ID', '[ID]'], ['Kompetenznachweis', '[Nachweis, Nummer, gültig bis]'], ['Versicherung', '[Versicherer]'], ['Versicherungsnummer', '[Nummer]']]),
      N('Die Betreiber-e-ID muss am Gerät angebracht sein. Die Haftpflichtversicherung muss den Betrieb der Drohne abdecken (Deckungssumme und Einsatzzweck prüfen).')
    ] },

  { key: 'dh_recht', dom: 'genehmigung', title: 'Rechtsgrundlagen und Pflichten (Drohnen)', desc: 'EU-Betriebsregeln, LuftVO, Datenschutz, Versicherung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dvo_eu_2019_947'],
    hilfe: 'Übersicht der Rechtsgrundlagen für den Antrag. Landesrecht und Allgemeinverfügungen vor Ort ergänzen. Für Fragen ist die Luftfahrtbehörde des Landes oder die Landesluftfahrtbehörde zuständig.',
    beispiel: 'Zusätzlich beachtet: Allgemeinverfügung der Stadt zum Drohnenbetrieb während des Stadtfests vom 01.03.2027.',
    blocks: [
      H('Rechtsgrundlagen'),
      TB(['Grundlage', 'Inhalt'], [['Durchführungsverordnung (EU) 2019/947', 'Betriebsregeln für unbemannte Luftfahrzeuge: Kategorien offen, speziell und zulassungspflichtig, Registrierung der Betreiber, Kompetenznachweise, Betrieb in Sichtweite, maximal 120 m Höhe in der offenen Kategorie'], ['Delegierte Verordnung (EU) 2019/945', 'Anforderungen an die Geräte und Klassenkennzeichnung C0 bis C4'], ['Luftverkehrs-Ordnung (§ 21h und weitere)', 'Nationale Betriebsbeschränkungen in geografischen Gebieten, Flugverbote und Zustimmungen'], ['Luftverkehrsgesetz', 'Haftung und Versicherungspflicht für den Betrieb von Luftfahrzeugen'], ['Datenschutz (DSGVO, BDSG, Kunsturhebergesetz)', 'Aufnahmen von Personen: Rechtsgrundlage, Informationspflichten, Recht am eigenen Bild'], ['Naturschutz- und Landesrecht', 'Schutzgebiete, Brutzeiten, Verordnungen der Länder und Kommunen'], ['Flugsicherung (DFS)', 'Kontrollzonen, Flugbeschränkungsgebiete, Luftraumbeschränkungen und Informationen für Drohnenpiloten'], ['Versammlungs- und Sondernutzungsrecht', 'Veranstaltungen, Sondernutzung öffentlicher Flächen, Auflagen der Ordnungsbehörde']]),
      N('Diese Übersicht ist keine Rechtsberatung. Bitte aktuellen Stand und Landesrecht prüfen und im Zweifel die zuständige Behörde fragen.', 'warn')
    ] },

  { key: 'dh_risiko', dom: 'genehmigung', title: 'Sicherheitsmaßnahmen beim Flug', desc: 'Abbruch, Notlandung, Wetter, Abstimmung, Datenschutz',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Maßnahmen auf die tatsächliche Flugstrecke zuschneiden. Mindestabstand zu Personen, Fahrzeugen und Gebäuden in Metern eintragen (Praxis: mindestens die Flughöhe), Zweck der Aufnahmen und Löschfrist für den Datenschutz festlegen.',
    beispiel: 'Mindestabstand 30 m zu Personen. Aufnahmen werden nur für die Dokumentation des Stadtfests verwendet und nach 6 Monaten gelöscht.',
    blocks: [
      H('Sicherheitsmaßnahmen'),
      L(['Vor dem Start: Gerätecheck, Akkustand, GPS-Fix, Rückkehrhöhe, Geofencing-Freigaben, Wetter und Wind.', 'Ein Beobachter unterstützt den Fernpiloten und achtet auf Unbeteiligte und andere Luftfahrzeuge.', 'Der Flug wird sofort abgebrochen bei Annäherung Unbeteiligter, Einsatzlage von Polizei, Feuerwehr oder Rettung, technischer Störung, Wetterverschlechterung oder Aufforderung durch die Behörde.', 'Notfallverfahren: Landeplatz abseits von Personen, Rückkehrfunktion mit ausreichender Höhe, Verhalten bei Verbindungsverlust.', 'Hubschrauber und andere bemannte Luftfahrzeuge haben Vorrang. Bei Annäherung sofort landen.', 'Mindestens [m] Abstand zu Personen, Fahrzeugen und Gebäuden.', 'Datenschutz: Aufnahmen werden nur für [Zweck] verwendet, Personen werden nicht erkennbar herausgestellt, Löschfristen sind festgelegt.'])
    ] },

  { key: 'dh_zustimmung', dom: 'genehmigung', title: 'Zustimmung der zuständigen Stelle', desc: 'Antwortblock mit Auflagen und Unterschrift',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Dieser Block geht mit dem Anschreiben an die zuständige Stelle zurück. Auflagen so eintragen lassen, dass sie sich im Flugplan umsetzen lassen; die unterschriebene Fassung in die Anlagen legen.',
    beispiel: 'Zustimmung mit Auflagen: Flug nur zwischen 14:00 und 16:00 Uhr, Mindestabstand 100 m zur Bahnstrecke. Name, Dienststelle, Datum und Unterschrift der Sachbearbeiterin.',
    blocks: [
      H('Zustimmung'),
      T('Hiermit stimme ich dem beschriebenen Betrieb im oben genannten Gebiet zu.'),
      C(['Zustimmung ohne Auflagen', 'Zustimmung mit den folgenden Auflagen', 'Keine Zustimmung']),
      K([['Auflagen', ''], ['Name', ''], ['Dienststelle / Betreiber', ''], ['Datum, Unterschrift', '']])
    ] }
];
