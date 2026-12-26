'use strict';
// Bausteine der Domäne „Technik und Gewerke“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'stage', dom: 'technik', title: 'Bühne', desc: 'Maße, Höhe, Belastung, Zugang',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dwd', 'q_din_en_1991_1_1_herstellerangabe', 'q_asr_a2_1_dguv_v17', 'q_asr_a2_1', 'q_din_en_17879'],
    hilfe: 'Belastbarkeit: Wert des Podest- oder Bühnensystems aus Typenprüfung oder Herstellerangabe übernehmen. Richtwert für Bühnenpodeste: {{w:buehne.last_kurz}}. Für Tanz oder springendes Publikum auf Podesten höhere Werte prüfen.\nHöhe: Absturzsicherung ab {{w:absturz.hoehe}} Absturzhöhe an allen Kanten außer zur Publikumsseite (dort Abstand oder Kantenmarkierung). Geländer: {{w:absturz.gelaender_kurz}}.\nTreppen: Handlauf, gleichmäßige Stufen, Kanten kontrastreich markiert, nachts beleuchtet.\nDach und Wind: Windlimit aus Statik oder Prüfbuch des Bühnendachs übernehmen, nicht schätzen. Umrechnung: {{w:wetter.beaufort_kurz}}.\nFliegender Bau: Bühnen und Dächer mit Ausführungsgenehmigung brauchen eine Gebrauchsabnahme vor Ort. Maßgebliche Norm für Event-Strukturen: {{w:norm.event_strukturen}}.',
    beispiel: 'Bühne 8 x 6 m, Höhe 1,00 m, Podestsystem mit Typenprüfung (Belastbarkeit 5 kN/m²), Dach mit Windlimit 60 km/h laut Prüfbuch. Zwei Treppen seitlich hinten mit Handlauf, Bodenbelag Siebdruckplatten, Gebrauchsabnahme am Aufbautag.',
    blocks: [
      H('Bühne'),
      K([['Maße (B x T x H)', '[z. B. 8 x 6 x 1,0 m]'], ['Belastbarkeit', '[kN/m² laut Hersteller oder Typenprüfung]'], ['Dach / Wetterschutz', '[ja / nein, Windlimit in km/h laut Statik]'], ['Zugang / Treppen', '[Anzahl, Position]'], ['Bodenbelag', '[Art]'], ['Gebrauchsabnahme / Prüfbuch', '[Fliegender Bau: ja / nein, Datum]']]),
      L(['Bühne und Podeste müssen standsicher sein, auch bei dynamischer Belastung.', 'Absturzkanten sind nach den geltenden Vorschriften zu sichern.', 'Bühnenbeläge, Vorhänge und Dekoration erfüllen die Brandschutzanforderungen der Versammlungsstättenverordnung (mindestens schwer entflammbar, B1).', 'Aufbau und Betrieb leitet eine Person, die mit den Einrichtungen vertraut ist. Fehlt die Fachkunde im Team, wird die Leitung Fachkräften für Veranstaltungstechnik übertragen.']),
      H('Referenzwerte', 2),
      TB(['Thema', 'Richtwert', 'Quelle'], [['Belastbarkeit Podeste', '{{w:buehne.last_kurz}}', 'DIN EN 1991-1-1 und Herstellerangabe'], ['Absturzsicherung', 'ab {{w:absturz.hoehe}} Absturzhöhe', 'ASR A2.1, DGUV Vorschrift 17/18'], ['Geländer', '{{w:absturz.gelaender_kurz}}', 'ASR A2.1'], ['Windlimit Dach und Aufbauten', 'Wert aus Statik oder Prüfbuch; Orientierung {{w:wetter.beaufort_kurz}}', 'Typenprüfung, DWD'], ['Norm Bühnendächer, Podien, LED-Türme', '{{w:norm.event_strukturen}}', 'DIN']]),
      N('Für Bühnendächer, Bühnenpodien und Türme gilt inzwischen die Europäische Norm für Event-Strukturen. Ältere Typenprüfungen und Prüfbücher nach früheren Regeln bleiben gültig, solange die Genehmigung es zulässt. Neue Aufbauten werden nach der aktuellen Norm bemessen und dokumentiert.')
    ] },

  { key: 'audio', dom: 'technik', title: 'Ton', desc: 'PA, FOH, Monitoring, Kanalliste',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_15905_5', 'q_bnetza_allgemeinzuteilung', 'q_praxis'],
    hilfe: 'FOH-Platz: mittig vor der Bühne, Faustregel: {{w:ton.foh_kurz}}. Freie Sicht auf die Bühne.\nFunkstrecken: in Deutschland nutzbar u. a. {{w:funk.kurz}} (lokal belegte TV-Kanäle meiden, Allgemeinzuteilung der Bundesnetzagentur und aktuelle Frequenzvergabe prüfen). Frequenzplan vorab mit anderen Gewerken abstimmen.\nPegel: Grenzwerte und Messung stehen im Baustein Lärm und Gehörschutz, hier nur die Ausstattung angeben.',
    beispiel: 'Line-Array 2 x 8 Tops, 6 Subs, FOH 25 m vor der Bühne mit digitalem Pult (48 Kanäle). Monitoring über 6 Wedges und 4 In-Ear-Strecken, 8 Funkstrecken im Bereich 470 bis 694 MHz, Frequenzplan liegt vor.',
    blocks: [
      H('Tontechnik'),
      K([['PA', '[System, Anzahl Boxen / Subs]'], ['FOH-Platz', '[Position, Entfernung zur Bühne]'], ['Mischpult', '[Modell, Kanäle]'], ['Monitoring', '[Wedges / In-Ear, Wege]'], ['Funkstrecken', '[Anzahl, Frequenzbereich]'], ['Pegelüberwachung', '[Messgerät, Messort, verantwortliche Person]']]),
      H('Kanalliste', 2),
      TB(['Kanal', 'Quelle', 'Mikrofon / DI', 'Hinweis'], [['1', '[Quelle]', '[Mikrofon]', ''], ['2', '[Quelle]', '[Mikrofon]', ''], ['3', '[Quelle]', '[Mikrofon]', '']]),
      N('Die Beschallung wird so betrieben, dass die Pegelgrenzen für Publikum, Personal und Nachbarschaft eingehalten werden (siehe Lärm und Gehörschutz). Die Messung wird dokumentiert.'),
      TB(['Thema', 'Richtwert', 'Quelle'], [['FOH-Position', '{{w:ton.foh_kurz}}', 'Praxiswert'], ['Funkmikrofon-Bereiche', '{{w:funk.kurz}}', 'BNetzA Allgemeinzuteilung, Stand prüfen']])
    ] },

  { key: 'light', dom: 'technik', title: 'Licht und Video', desc: 'Fixtures, Steuerung, Effekte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_ansi_e1_11_praxis', 'q_ostrv_tros_laserstrahlung', 'q_faustregel', 'q_dguv_vorschrift_3_dguv_information_203'],
    hilfe: 'Universen: {{w:dmx.kurz}}.\nVideo / LED: {{w:video.pixelpitch_kurz}}.\nBedienplatz: Licht und Ton gemeinsam am FOH, Sichtachse zur Bühne frei halten.\nSicherung: Scheinwerfer und Projektoren über Personen mit zwei voneinander unabhängigen Vorrichtungen gegen Herabfallen sichern (Safety).',
    beispiel: 'Lichtpult mit Art-Net, 2 Universen, 24 LED-Washes, 12 Spots, 6 Blinder. Videowand 4 x 2,5 m (Pixelpitch 3,9 mm) mit Zuspieler am FOH. Hazer an der Bühnenkante, Bedienplatz am FOH. Alle Geräte mit Safety gesichert.',
    blocks: [
      H('Licht und Video'),
      K([['Lichtsteuerung', '[Pult, DMX / Art-Net, Universen]'], ['Scheinwerfer', '[Typen und Anzahl]'], ['Bedienplatz', '[Position]'], ['Video / LED', '[Fläche, Auflösung, Zuspieler]']]),
      L(['Scheinwerfer werden deutlich heißer als Haushaltslampen. Sie werden regelmäßig von einer Elektrofachkraft geprüft, mit ausreichendem Abstand zu brennbaren Materialien aufgestellt und über Personen durch zwei voneinander unabhängige Vorrichtungen gegen Herabfallen gesichert. Stative sind standsicher, notfalls mit Gewichten am Fuß.', 'Blendung durch Stroboskop und helle Lichtquellen kann zum Stolpern führen. Blaulicht und UV-Anteile erfordern Mindestabstände und begrenzte Einwirkdauer nach Herstellerangabe. Für Gäste mit Fotosensibilität wird auf Blitzlichtsequenzen hingewiesen.', 'Projektionsleinwände stehen mit voll ausgebreiteten Stativbeinen, mit Gewichten, hängen oder sind abgespannt. Projektoren über Personen haben zugelassene Aufhängungen mit Sicherungsseil. Geräte stehen nicht im Fluchtweg.', 'Nebelmaschinen: heiße Oberflächen, Sicht- und Rutschgefahr, Reizung der Atemwege. Es wird nur das zum Gerät passende Fluid verwendet, entzündliche Fluide sind in Räumen verboten.', 'Lautsprecher und Scheinwerfer auf Stativen sind kopflastig. Besser sind Standmodule oder gehängte Systeme mit eigensicheren Anschlagpunkten und Sicherungsseil.']),
      N('Nebel- und Hazer, Laser, offenes Feuer und Pyrotechnik sind vorab bei der Veranstaltungsleitung anzuzeigen. Pyrotechnik und Laser der Klassen 3R, 3B und 4 sind zusätzlich genehmigungs- bzw. nachweispflichtig.', 'warn'),
      TB(['Thema', 'Richtwert', 'Quelle'], [['DMX-Linie', '{{w:dmx.kurz}}', 'ANSI E1.11 und Praxis'], ['Betrachtungsabstand LED', '{{w:video.pixelpitch_kurz}}', 'Faustregel'], ['Prüfung Betriebsmittel', '{{w:pruefung.elektro_kurz}}', 'DGUV Vorschrift 3']])
    ] },

  { key: 'backline', dom: 'technik', title: 'Backline', desc: 'Instrumente und Zubehör',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Pro Zeile angeben, wer das Gerät stellt (Künstler oder Veranstalter). Verstärker und Netzteile gehören zu den elektrischen Betriebsmitteln und brauchen einen gültigen Prüfnachweis.',
    beispiel: 'Drums: Schlagzeug 5-teilig mit Hardware, stellt der Veranstalter. Bass: Verstärker 500 W mit 4x10-Box, stellt der Künstler. Keys: Stage-Piano mit Ständer, stellt der Künstler.',
    blocks: [
      H('Backline'),
      TB(['Position', 'Gerät', 'Stellt', 'Hinweis'], [['[Drums]', '[Modell]', '[Künstler / Veranstalter]', ''], ['[Bass]', '[Modell]', '[Künstler / Veranstalter]', ''], ['[Keys]', '[Modell]', '[Künstler / Veranstalter]', '']])
    ] },

  { key: 'power', dom: 'technik', title: 'Strom', desc: 'Anschlüsse, Absicherung, Prüfung, Open Air, einfache Veranstaltungen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis', 'q_rechenwert', 'q_din_vde_0100_711', 'q_din_vde_0100_711_2020', 'q_dguv_vorschrift_3_dguv_information_203', 'q_dguv_regel_115_002', 'q_dguv_information_215_310'],
    hilfe: 'Anschlussleistung: Schuko 16 A {{w:strom.schuko_kurz}}. {{w:strom.cee_kurz}}.\nTon und Licht nach Möglichkeit getrennt einspeisen, Phasen gleichmäßig belasten.\nAbsicherung: Endstromkreise bis 32 A mit Fehlerstromschutz 30 mA ({{w:norm.vde_711}}).\nOpen Air: Verteiler und Steckverbindungen im Freien {{w:strom.schutz_kurz}}. Aggregat: {{w:strom.aggregat_kurz}}.\nPrüffristen: {{w:pruefung.elektro_kurz}}.\nEinfache Veranstaltungen (Verein, Gemeinde): Verlängerungen: {{w:kabel.typ_kurz}}. Kabeltrommel: {{w:kabel.trommel_kurz}}.',
    beispiel: 'Ton CEE 16 A (3-phasig) und Licht CEE 32 A getrennt vom Hausanschluss, Video Schuko über RCD-Verteiler. Alle Betriebsmittel nach DGUV V3 geprüft (Plaketten Mai 2026). Open Air: Aggregat 60 kVA mit Auffangwanne, Betankung nur bei Stillstand durch die Technik.',
    blocks: [
      H('Stromversorgung'),
      TB(['Verbraucher', 'Anschluss', 'Absicherung', 'Hinweis'], [['Ton', '[z. B. CEE 16 A, 3-phasig]', '[A]', 'getrennt von Licht'], ['Licht', '[z. B. CEE 32 A]', '[A]', ''], ['Video', '[Anschluss]', '[A]', ''], ['Sonstiges', '[Anschluss]', '[A]', '']]),
      L(['Ton, Licht und Video erhalten getrennte Stromkreise, um Brummschleifen und Ausfälle zu vermeiden.', 'Alle mitgebrachten elektrischen Betriebsmittel sind nach DGUV Vorschrift 3 geprüft. Prüfnachweise werden auf Verlangen vorgelegt (Fristen siehe Referenzwerte).', 'Verteiler und Anschlüsse der Location bedient nur deren Fachpersonal.', 'Kabel werden so verlegt, dass keine Stolperstellen und keine gefährliche Erwärmung entstehen. Kabelbrücken sind einzusetzen.', 'Elektrische Anlagen für die Veranstaltung werden von einer Elektrofachkraft errichtet und vor Inbetriebnahme geprüft.']),
      H('Open Air: Netzanschluss oder Aggregat', 2),
      T('Dieser Abschnitt gilt für Veranstaltungen im Freien und wird sonst gestrichen.'),
      K([['Einspeisung', '[Netzanschluss / Aggregat]'], ['Leistung', '[kVA]'], ['Verteilung', '[Standort, Schutzart IP]'], ['Betankung / Wartung', '[Zuständig]']]),
      L(['Außenanlagen nur mit Fehlerstromschutz und spritzwassergeschützten Verbindungen (mindestens IP44, bei Verlegung am Boden oder Regen besser IP54 und höher).', 'Aggregate stehen mit Auffangwanne und Löschmittel in Reichweite. Betankung nur bei Stillstand.', 'Kabeltrassen sind gegen Überfahren (Kabelbrücken) und Zuschauerkontakt gesichert.']),
      H('Einfache Veranstaltungen (Vereine, Gemeinden)', 2),
      L(['Elektrische Geräte werden nur an Steckdosen angeschlossen, die regelmäßig von einer Elektrofachkraft geprüft wurden, an Stromkreisen mit Fehlerstromschutzschalter (RCD, 30 mA) und an Schukosteckdosen bis 16 A. Ohne Fehlerstromschutz werden Kleinverteiler mit RCD eingesetzt, bei Feuchtigkeit PRCD-S. Bei Dimmern und Lichtsteuerungen wird eine Elektrofachkraft einbezogen.', 'Kabeltrommeln werden ganz abgerollt. Aufgerollt dürfen sie nur gering belastet werden (siehe Referenzwerte). Trommeln haben eine thermische Überlastsicherung.', 'Verlängerungen haben mindestens den Typ H07RN-F, im Freien Schutzart IP44. Haushaltsleitungen und einfache Steckdosenleisten reichen oft nicht, Steckdosenleisten werden nicht hintereinander gesteckt.', 'Leitungen für Strom, Ton und Video verlaufen abseits der Durchgangswege und sind fixiert. Wo Wege gekreuzt werden, helfen Kabelbrücken oder Hochhängen.', 'Metallische Teile, die Spannung annehmen können (Traversen, Tribünen, Geländer), werden mit dem Schutzleiter des Hausnetzes verbunden, im Freien gemeinsam mit dem Blitzschutz und immer mit dem Elektriker abgestimmt.', 'Mitgebrachte Tonanlagen unbekannten Zustands werden nur über RCD-geschützte Steckdosen, Kleinverteiler oder Schutz-Trenntrafo angeschlossen.']),
      K([['Geprüft von', '[Elektrofachkraft, Datum]'], ['Verteiler mit RCD', '[Anzahl, Standort]']]),
      H('Referenzwerte', 2),
      TB(['Thema', 'Richtwert', 'Quelle'], [['Schuko 16 A', '{{w:strom.schuko_kurz}}', 'Rechenwert'], ['CEE 400 V', '{{w:strom.cee_kurz}}', 'Rechenwert'], ['Fehlerstromschutz Endstromkreise', '{{w:strom.rcd_kurz}}', '{{w:norm.vde_711}}'], ['Schutzart im Freien', '{{w:strom.schutz_kurz}}', 'DIN VDE 0100-711 und Praxis'], ['Aggregat', '{{w:strom.aggregat_kurz}}', 'Rechenwert'], ['Verlängerungsleitung', '{{w:kabel.typ_kurz}}', 'DGUV Information 215-310'], ['Aufgerollte Kabeltrommel', '{{w:kabel.trommel_kurz}}', 'Herstellerangabe'], ['Prüffristen', '{{w:pruefung.elektro_kurz}}', 'DGUV Vorschrift 3, DGUV Information 203-071']])
    ] },

  { key: 'rigging', dom: 'technik', title: 'Rigging', desc: 'Anschlagpunkte, Lasten, Rettung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_igvw_sq_p2', 'q_igvw', 'q_betrsichv_dguv_regel_109_017'],
    hilfe: 'Anschlagpunkte: zulässige Last je Punkt vom Betreiber der Halle schriftlich geben lassen (Lastenplan).\nHebezeuge: über Personen nur {{w:rigging.kettenzug_kurz}}. Prüfung: {{w:rigging.pruefung_kurz}}. Prüfbuch mitführen.\nTraversen: Belastungstabelle des Herstellers für die tatsächliche Spannweite und Lastverteilung nutzen.\nQualifikation: Verantwortliche/n benennen: {{w:rigging.qualifikation_kurz}}.\nRettung: Hängetrauma: {{w:absturz.haengetrauma_kurz}}.',
    beispiel: 'Vier Anschlagpunkte je 500 kg laut Lastenplan der Halle, Gesamtlast 1.200 kg (Traverse mit 8 Scheinwerfern). Zwei Kettenzüge D8+, Prüfung 03/2026. Verantwortlich: Max Muster, Rigger mit igvw SQ Q2. Rettungskonzept liegt bei, Rettungszeit unter 20 Minuten.',
    blocks: [
      H('Rigging und Abhängungen'),
      K([['Anschlagpunkte', '[Position, Anzahl]'], ['Gesamtlast', '[kg]'], ['Traversen / Hebezeuge', '[Typ, Anzahl]'], ['Verantwortlich für Rigging', '[Name, Qualifikation]']]),
      L(['Abhängungen führt nur qualifiziertes Fachpersonal aus (Sachkunde nach igvw SQ Q2 oder gleichwertig).', 'Der Riggingplan mit Anschlagpunkten und Lasten liegt vor dem Aufbau vor. Angaben zur Belastbarkeit der Location werden nicht überschritten.', 'Vor dem Rigging liegen eine Gefährdungsbeurteilung und ein Rettungskonzept vor. Während Auf- und Abbau ist ein Ersthelfer mit Kenntnis zum Hängetrauma vor Ort.', 'Keine Arbeiten auf übereinanderliegenden Ebenen und keine Alleinarbeit bei gefährlichen Arbeiten.']),
      TB(['Thema', 'Richtwert', 'Quelle'], [['Kettenzüge über Personen', '{{w:rigging.kettenzug_kurz}}', 'DGUV Regel 109-017'], ['Prüffristen', '{{w:rigging.pruefung_kurz}}', 'BetrSichV, DGUV Regel 109-017'], ['Hängetrauma', '{{w:absturz.haengetrauma_kurz}}', 'DGUV Regel 112-198'], ['Qualifikation', '{{w:rigging.qualifikation_kurz}}', 'igvw']])
    ] },

  { key: 'noise', dom: 'technik', title: 'Lärm und Gehörschutz', desc: 'Pegel für Publikum, Personal und Nachbarschaft, Messung, Gehörschutz',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_15905_5', 'q_laermvibrationsarbschv_6', 'q_lai_freizeitlaerm_2015'],
    hilfe: 'Publikum: {{w:laerm.publikum_kurz}}.\nPersonal: untere Auslösewerte {{w:laerm.az_untere}} (Gehörschutz bereitstellen), obere Auslösewerte {{w:laerm.az_obere}} (Tragepflicht, Bereich kennzeichnen).\nNachbarschaft: Beurteilung nach Freizeitlärm-Richtlinie, nicht nach TA Lärm. Maßgeblich ist die Gebietsart am Immissionsort (Bebauungsplan oder Auskunft der Gemeinde). Seltene Veranstaltungen: {{w:laerm.freizeit_seltene}}.\nMessung: Messort im Publikum (meist am FOH oder am lautesten Besucherbereich), Messgerät der Klasse 1 oder 2, Protokoll aufbewahren.',
    beispiel: 'Open-Air-Konzert, Immissionsort allgemeines Wohngebiet in 250 m Entfernung. Pegelgrenze am FOH 99 dB(A) in 30 Minuten, Peak 135 dB(C), Messung durch den Tonmeister mit Protokoll. Gehörschutz kostenlos am Infostand und an der Bar. Ende der Musik 22:30 Uhr laut Auflage, Nachbarschaft informiert.',
    blocks: [
      H('Lärm und Gehörschutz'),
      H('Publikum', 2),
      L(['Pegelgrenzen nach DIN 15905-5: {{w:laerm.publikum_pegel}}. Der Pegel wird am Messort im Publikum gemessen und dokumentiert.', 'Ab 85 dB(A) werden die Gäste über das Risiko für das Gehör informiert (Aushang, Durchsage, Hinweis in den Teilnahmeinformationen).', 'Ab 95 dB(A) wird Gehörschutz angeboten, kostenlos oder gegen geringen Preis und gut sichtbar. Für Kinder gibt es passenden Kinder-Gehörschutz oder eine niedrigere Pegelgrenze.', 'Ein Pegelbegrenzer oder eine laufende Anzeige am FOH hilft, die Grenzen einzuhalten. Es ist festgelegt, wer bei Überschreitung eingreift.']),
      H('Beschäftigte und Crew', 2),
      L(['Ab dem unteren Auslösewert wird Gehörschutz bereitgestellt, ab dem oberen Auslösewert besteht Tragepflicht und der Bereich wird gekennzeichnet. Bei Musik wird der Tages-Lärmexpositionspegel über die tatsächliche Aufenthaltsdauer ermittelt.', 'Gehörschutz wird an die Tätigkeit angepasst (z. B. Otoplastiken oder Pegel-lineare Stöpsel für Musiker und Techniker). In-Ear-Monitoring begrenzt der Nutzer auf einen unbedenklichen Pegel.', 'Beschäftigte werden unterwiesen, bei Bedarf arbeitsmedizinisch beraten.']),
      TB(['Auslösewert', 'Tages-Lärmexpositionspegel', 'Spitzenschalldruckpegel', 'Folge'], [['Untere Auslösewerte', '80 dB(A)', '135 dB(C)', 'Gehörschutz bereitstellen, Unterweisung, Beratung'], ['Obere Auslösewerte', '85 dB(A)', '137 dB(C)', 'Tragepflicht, Lärmbereich kennzeichnen, Minderung']]),
      N('Bei der Anwendung der Auslösewerte bleibt die Dämmwirkung des Gehörschutzes unberücksichtigt. Die Expositionsgrenzwerte gelten am Ohr unter Berücksichtigung des Gehörschutzes.'),
      H('Nachbarschaft', 2),
      T('Lärm von Veranstaltungen im Freien wird nach der Freizeitlärm-Richtlinie der Länder (LAI) beurteilt, nicht nach der TA Lärm. Die Länder haben die Richtlinie teils abweichend übernommen. Maßgeblich sind die Auflagen der Genehmigungsbehörde.'),
      TB(['Gebietsart', 'Tags werktags', 'Tags Ruhezeit und Sonn- und Feiertage', 'Nachts'], [['Industriegebiet', '70 dB(A)', '70 dB(A)', '70 dB(A)'], ['Gewerbegebiet', '65 dB(A)', '60 dB(A)', '50 dB(A)'], ['Kern-, Dorf- und Mischgebiet', '60 dB(A)', '55 dB(A)', '45 dB(A)'], ['Allgemeines Wohn- und Kleinsiedlungsgebiet', '55 dB(A)', '50 dB(A)', '40 dB(A)'], ['Reines Wohngebiet', '50 dB(A)', '45 dB(A)', '35 dB(A)'], ['Kurgebiet, Krankenhaus, Pflegeanstalt', '45 dB(A)', '45 dB(A)', '35 dB(A)']]),
      L(['Seltene Veranstaltungen: Außen vor dem Fenster sind tags 70 dB(A) und nachts 55 dB(A) die Orientierung, ab der die Zumutbarkeit begründet werden muss. Geräuschspitzen bleiben tags unter 90 dB(A) und nachts unter 65 dB(A). Höchstens 18 Tage (24-Stunden-Zeiträume) im Kalenderjahr. Nach 24 Uhr werden über 55 dB(A) nach Möglichkeit vermieden.', 'Kurzzeitige Geräuschspitzen dürfen die Richtwerte außen tags um höchstens 30 dB(A) und nachts um höchstens 20 dB(A) überschreiten.', 'Die Nachbarschaft wird vorab informiert. Eine Ansprechperson für Beschwerden ist während der Veranstaltung erreichbar.']),
      K([['Immissionsort / Gebietsart', '[Adresse, Gebietsart laut Bebauungsplan]'], ['Pegelgrenze am FOH', '[dB(A), aus Prognose oder Auflage]'], ['Musikende', '[Uhrzeit laut Auflage]'], ['Ansprechperson Lärm', '[Name, Telefon]']]),
      H('Referenzwerte', 2),
      TB(['Thema', 'Wert', 'Quelle'], [['Publikum', '{{w:laerm.publikum_kurz}}', 'DIN 15905-5'], ['Untere Auslösewerte Personal', '{{w:laerm.az_untere}}', 'LärmVibrationsArbSchV § 6'], ['Obere Auslösewerte Personal', '{{w:laerm.az_obere}}', 'LärmVibrationsArbSchV § 6'], ['Seltene Veranstaltungen', '{{w:laerm.freizeit_seltene}}', 'LAI Freizeitlärm-Richtlinie 2015'], ['Geräuschspitzen', '{{w:laerm.freizeit_spitzen}}', 'LAI Freizeitlärm-Richtlinie 2015']])
    ] },

  { key: 'hospitality', dom: 'technik', title: 'Hospitality', desc: 'Catering, Garderobe, Backstage',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Zahl der Personen aus der Künstler- und Crewliste übernehmen. Unverträglichkeiten und Diäten früh abfragen. Backstage braucht Trinkwasser, Toiletten, eine abschließbare Garderobe und einen Platz zum Aufwärmen oder Rückzug.',
    beispiel: '12 Personen (Band 5, Crew 7). Warme Mahlzeit um 17:30 Uhr, Getränke: Wasser, Softgetränke, Kaffee. Eine Person vegan, eine glutenfrei. Garderobe im Nebenraum mit Spiegel, abschließbar, WLAN vorhanden.',
    blocks: [
      H('Hospitality'),
      K([['Personen', '[Anzahl Künstler / Crew]'], ['Verpflegung', '[Mahlzeit, Uhrzeit]'], ['Getränke', '[Art und Menge]'], ['Unverträglichkeiten / Diäten', '[Angaben]'], ['Garderobe / Backstage', '[Räume, Ausstattung]'], ['Weiteres', '[Handtücher, WLAN, Dusche]']])
    ] },

  { key: 'equip', dom: 'technik', title: 'Materialliste aus dem Projekt', desc: 'Übernimmt das Equipment des Projekts',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Die Liste wird aus dem Projekt gezogen. Fehlt Material, zuerst im Projekt ergänzen, dann das Dokument neu laden.',
    blocks: [
      H('Materialliste'),
      { type: 'data', source: 'equipment', title: '' }
    ] },

  { key: 'pyro', dom: 'technik', title: 'Pyrotechnik und offenes Feuer', desc: 'Anzeige, Genehmigung, Sicherheitsabstände',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_23_1_sprengv', 'q_sprengg_1_sprengv'],
    when: a => a.pyro,
    hilfe: 'Kategorien: {{w:pyro.kategorien_kurz}}. T2 und F4 nur mit Erlaubnis nach § 7 oder Befähigungsschein nach § 20 SprengG.\nAnzeige: Abbrennen von T2 und F4 {{w:pyro.anzeige_kurz}} (§ 23 1. SprengV), Feuerwehr informieren.\nSicherheitsabstände: aus der Gebrauchsanweisung des jeweiligen Artikels übernehmen, nicht schätzen. In Versammlungsstätten zusätzlich Zustimmung des Betreibers und ggf. Brandsicherheitswache.\nOffenes Feuer: Abstand zu brennbaren Materialien, Feuerlöscher und Löschdecke bereit.',
    beispiel: 'Bühnenpyrotechnik T1, 6 Flammeneffekte am Bühnenrand, Abstand zum Publikum 8 m laut Gebrauchsanweisung. Verantwortlich: Pyrotechniker mit Befähigungsschein nach § 20 SprengG. Anzeige bei der Stadt am 05.05., Brandsicherheitswache der Feuerwehr angefordert.',
    blocks: [
      H('Pyrotechnik und offenes Feuer'),
      K([['Effekte', '[Art, Anzahl, Position]'], ['Verantwortliche/r Pyrotechniker/in', '[Name, Erlaubnis / Befähigungsschein]'], ['Anzeige / Genehmigung', '[Behörde, Datum]'], ['Sicherheitsabstände', '[m zum Publikum und zu Aufbauten]']]),
      L(['Pyrotechnik wird bei der zuständigen Behörde angezeigt, die Genehmigung liegt vor Ort vor.', 'Feuerwehr und Veranstaltungsleitung werden vorab informiert, eine Brandsicherheitswache wird bei Bedarf gestellt.', 'Löschmittel sind am Einsatzort vorzuhalten, der Gefahrenbereich ist abgesperrt.']),
      TB(['Thema', 'Richtwert', 'Quelle'], [['Kategorien', '{{w:pyro.kategorien_kurz}}', 'SprengG, 1. SprengV'], ['Anzeige Abbrennen T2 / F4', '{{w:pyro.anzeige_kurz}}', '§ 23 1. SprengV']])
    ] },

  { key: 'laser', dom: 'technik', title: 'Laser', desc: 'Klassen, Anzeige, Laserschutz',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_ostrv_tros_laserstrahlung'],
    when: a => a.laser,
    hilfe: 'Für {{w:laser.klassen_kurz}}: Laserschutzbeauftragte/r mit Fachkunde schriftlich bestellen (OStrV, TROS Laserstrahlung).\nPublikumsbestrahlung nur, wenn die maximal zulässige Bestrahlung (MZB) im Publikumsbereich nachweislich eingehalten wird. Sonst Strahlen mit ausreichendem Abstand über und neben dem Publikum führen, Abstände nach DGUV Information 203-036.\nAnzeige: je nach Bundesland bei Arbeitsschutzbehörde oder Ordnungsamt vor der Veranstaltung. Hilfreich: DGUV Information 203-036 (Laser für Show- und Projektionszwecke).',
    beispiel: 'Show-Laser Klasse 4 (8 W), Strahlen mindestens 3 m über den Köpfen des Publikums. Laserschutzbeauftragte: Erika Muster (Fachkunde bis 2028). Anzeige beim Gewerbeaufsichtsamt am 02.06., Not-Aus am FOH.',
    blocks: [
      H('Laser'),
      K([['Geräte / Klasse', '[Typ, Laserklasse]'], ['Laserschutzbeauftragte/r', '[Name, Nachweis]'], ['Anzeige / Genehmigung', '[Behörde, Datum]']]),
      L(['Laser der Klassen 3R, 3B und 4 sind anzeigepflichtig, der Betrieb erfolgt nach den Vorgaben der OStrV.', 'Strahlen werden oberhalb der Köpfe des Publikums geführt, ein Not-Aus ist am Bedienplatz erreichbar.', 'Laserpointer werden nie auf Personen gerichtet. Im Freien wird auf Luftfahrt und Flugverkehr Rücksicht genommen, bei Strahlen in den Luftraum ist die Luftfahrtbehörde einzubinden.'])
    ] },

  { key: 'dr_catering', dom: 'technik', title: 'Strom und Gas für Catering', desc: 'Leistungsaufnahme, Stromkreise, Gasgeräte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis', 'q_dguv_regel_110_010_sinngemaess'],
    hilfe: 'Faustregel: an einem 16-A-Stromkreis gleichzeitig höchstens 3.600 W. Wasserkocher, Kaffeemaschine und Waffeleisen deshalb auf verschiedene Stromkreise verteilen.\nGas: Flaschen stehend, außerhalb von Zelten, Schlauchleitungen mit Prüfdatum, Flüssiggasanlage: {{w:gas.pruefung_kurz}}.',
    beispiel: 'Imbissstand mit Fritteuse (3.500 W), Wurstwärmer (2.000 W) und Kühlschrank (150 W) auf drei getrennten Stromkreisen 16 A mit RCD. Grill mit Propan (11 kg), Flaschen stehend außerhalb des Zelts, Flüssiggasprüfung 09/2025.',
    blocks: [
      H('Strom und Gas für Bewirtung'),
      TB(['Gerät', 'Typische Leistung'], [['Wasserkocher', '1.800 bis 3.000 W'], ['Kaffeemaschine, Vollautomat', '1.400 bis 2.300 W'], ['Waffeleisen', '700 bis 2.200 W'], ['Crêpes-Maker', '900 bis 3.000 W'], ['Wurstwärmer', 'etwa 2.000 W']]),
      L(['Genügend unabhängige Stromkreise mit RCD, mit der Elektrofachkraft abgestimmt. Keine Stromkreise, an denen auch die Beleuchtung hängt.', 'Verteiler mit Deckel, offene Verteiler sind ungeeignet, weil Flüssigkeiten und Teig hineingeraten können. Je länger die Zuleitung, desto größer der Querschnitt.', 'Heiße Geräte stets beaufsichtigen, damit sich besonders Kinder nicht verbrühen.', 'Gasgeräte nur unter Aufsicht, mit Flammenüberwachung, geprüfter Flüssiggasanlage ({{w:gas.pruefung_kurz}}), wirksamer Belüftung der Flaschen, möglichst Sicherheitsdruckregler und Schlauchbruchsicherung. In Gebäuden nur zugelassene Geräte mit ausreichender Lüftung. Mindestabstände zu brennbaren Materialien nach Herstellerangabe einhalten.', 'Löschmittel bereithalten: Löschdecke oder Fettbrandlöscher für kleine Fettbrände, ABC-Pulverlöscher bei Gas.'])
    ] }
];
