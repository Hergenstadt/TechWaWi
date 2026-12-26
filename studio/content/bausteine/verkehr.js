'use strict';
// Bausteine der Domäne „Verkehr und Zufahrtsschutz“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'logistics', dom: 'verkehr', title: 'Anlieferung und Parken', desc: 'Zufahrt, Ladezone, Personal',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_stvzo_32', 'q_praxis'],
    hilfe: 'Fahrzeuge: Sattelzug bis 40 t, 4,00 m hoch, 2,55 m breit, 16,50 m lang. 7,5-t-Lkw etwa 3,5 m hoch. Wendekreis Sattelzug etwa 25 m.\nLadezone: Fläche für Rampe oder Hebebühne hinter dem Fahrzeug mindestens 5 m.\nFeuerwehrzufahrten dürfen nicht zum Be- und Entladen genutzt werden.',
    beispiel: 'Zufahrt über die Hauptstraße, Einfahrt 4,20 m breit, max. 7,5 t. Ladezone am Hintereingang, Entladen bis 14 Uhr. 10 Crewstellplätze auf dem Parkplatz Nord, Stapler vorhanden, 4 Helfer von 8 bis 12 Uhr.',
    blocks: [
      H('Anlieferung und Parken'),
      K([['Zufahrt', '[Adresse, Einfahrt, max. Höhe / Gewicht]'], ['Ladezone', '[Ort, Dauer]'], ['Stellplätze Crew', '[Anzahl]'], ['Lastenaufzug / Stapler', '[vorhanden / nicht vorhanden]'], ['Helfer beim Aufbau', '[Anzahl, Zeitraum]']]),
      N('Feuerwehrzufahrten und Rettungswege sind auch während der Anlieferung freizuhalten.'),
      { type: 'image', file: '', caption: '[Karte Anfahrt und Parken einfügen]', size: 'full' }
    ] },

  { key: 'sk_versorgung', dom: 'verkehr', title: 'Versorgung und Entsorgung', desc: 'Wasser, Sanitär, Abfall, Strom',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_12'],
    hilfe: 'Toiletten als Orientierung (MVStättVO § 12): {{w:sanitaer.wc_kurz}}. Bei Alkohol und langer Dauer mehr einplanen.\nBarrierefreie Toiletten: {{w:sanitaer.wc_bf_kurz}}.\nTrinkwasser: kostenlose Entnahmestellen, an heißen Tagen deutlich mehr.\nNotstrom für Sicherheitsbeleuchtung und Durchsage einplanen.',
    beispiel: '2.000 Besucher: 24 Damen-WC, 16 Herren-WC, 24 Urinale, davon 2 barrierefrei. 3 Trinkwasserzapfstellen, 20 Abfallbehälter mit Leerung alle 3 Stunden, Notstrom über Aggregat für Sicherheitsbeleuchtung.',
    blocks: [
      H('Versorgung und Entsorgung'),
      K([['Trinkwasser', '[Anzahl Entnahmestellen]'], ['Toiletten', '[Anzahl, davon barrierefrei]'], ['Catering', '[Anbieter, Standorte]'], ['Abfall', '[Container, Reinigung]'], ['Strom / Notstrom', '[Einspeisung, Notbeleuchtung]']])
    ] },

  { key: 'zs_verkehr', dom: 'verkehr', title: 'Verkehrskonzept', desc: 'Sperrungen, Umleitung, Anlieferung, Rettungszufahrt',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis_kommunal', 'q_bverwg_3_c_25_16_2018'],
    hilfe: 'Verkehrsrechtliche Anordnung {{w:verkehr.vra_vorlauf}} vorher beantragen. Halteverbotsschilder: {{w:verkehr.halteverbot_kurz}}, damit abgeschleppt werden kann (Rechtsprechung, Gemeinde fragen).\nParkbedarf: {{w:verkehr.parken_kurz}}.',
    beispiel: 'Marktplatz und Hauptstraße gesperrt von Samstag 6:00 bis Sonntag 2:00 Uhr, Umleitung über die Umgehungsstraße. Anlieger mit Berechtigungskarte, Rettungszufahrt über die Kirchgasse. Anordnung beantragt am 12.03.',
    blocks: [
      H('Verkehrskonzept'),
      T('Das Verkehrskonzept regelt Sperrungen, Umleitungen, Anlieferung, Parken und die Erreichbarkeit für Einsatzkräfte. Es wird mit der Verkehrsbehörde und der Polizei abgestimmt (verkehrsrechtliche Anordnung).'),
      TB(['Straße / Bereich', 'Maßnahme', 'Zeitraum', 'Zuständig'], [['[Straße]', 'Vollsperrung', '[von bis]', '[Name]'], ['[Straße]', 'Zufahrt nur für Berechtigte', '[von bis]', '[Name]'], ['[Straße]', 'Umleitung', '[von bis]', '[Name]']]),
      L(['Anlieferung und Anlieger: Zeitfenster und Berechtigungsnachweis (siehe Zufahrtsschutzkonzept)', 'Parkplätze und Shuttle: [Standorte]', 'Beschilderung und Absperrungen werden vor Veranstaltungsbeginn kontrolliert']),
      { type: 'image', file: '', caption: '[Sperr- und Umleitungsplan einfügen]', size: 'full' }
    ] },

  { key: 'zf_vorpruef', dom: 'verkehr', title: 'Vorprüfung und Beteiligte', desc: 'Ob Zufahrtsschutz erforderlich ist, wer mitwirkt',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Die Vorprüfung klärt, ob ein Zufahrtsschutz nötig ist. Anhaltspunkte: viele Menschen im öffentlichen Raum, Gefährdungsraster der Polizei, Lage mit Zufahrten für Fahrzeuge. Das Ergebnis (auch ein „nicht erforderlich“) mit Begründung dokumentieren und mit Behörde und Polizei abstimmen.',
    beispiel: 'Vorprüfung am 14.02. mit Ordnungsamt und Polizei. Ergebnis: Zufahrtsschutz erforderlich, weil bis zu 4.000 Besucher gleichzeitig auf dem Marktplatz sind und drei Straßen münden. Umsetzung durch mobile Sperren.',
    blocks: [
      H('Vorprüfung und Beteiligte'),
      T('Am Anfang steht die Frage, ob für die Veranstaltung ein Zufahrtsschutz erforderlich ist. Bei Veranstaltungen, bei denen sich viele Menschen im öffentlichen Raum aufhalten, ist dies regelmäßig zu prüfen. Die Entscheidung trifft der Veranstalter gemeinsam mit der Behörde und der Polizei.'),
      K([['Vorprüfung durchgeführt am', '[Datum]'], ['Ergebnis', '[Zufahrtsschutz erforderlich / nicht erforderlich, Begründung]'], ['Verantwortliche', '[Veranstalter, Stadt / Gemeinde]'], ['Zufahrtsschutzkonzept erstellt von', '{{firma}}, {{ansprechpartner}}']]),
      H('Zu beteiligende Stellen', 2),
      L(['Ordnungsamt, Verkehrsamt und Bauamt der Stadt', 'Polizei (Gefährdungslage, Einschätzung des Risikos)', 'Feuerwehr und Rettungsdienst (Rettungszufahrten, Öffnung der Sperren)', 'Veranstalter, Aussteller und Sicherheits- bzw. Einweisungspersonal', 'Anwohner und Anlieger, z. B. Firmen mit Lieferverkehr', 'Zufahrtsschutz- und Sicherheitsexperten'])
    ] },

  { key: 'zf_sg', dom: 'verkehr', title: 'Sicherungsgrade SG0 bis SG4', desc: 'Stufen, Maßnahmen und Matrix je Zufahrt',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_spec_91414_2_2022', 'q_polizei_ueberfahrtaten'],
    hilfe: 'Vorgehen: Für jede Zufahrt das Schadensausmaß (1 bis 5) und die Eintrittswahrscheinlichkeit (1 bis 5) festlegen, in der Matrix den Sicherungsgrad ablesen und in der Tabelle je Zufahrt eintragen. Die Einschätzung der Wahrscheinlichkeit erfolgt mit der Polizei.\nSG0 und SG1 sind mit dem Ordnungsamt zu klären, ab SG2 sollte eine unabhängige Expertise mitwirken, ab SG3 prüft sie das Konzept.\nEs gibt nur SG0 bis SG4. Eine fünfte Stufe ist nicht vorgesehen, die Spitze der Matrix ist SG4.',
    beispiel: 'Hauptzufahrt Marktstraße: Schadensausmaß 4 (sehr hoch), Wahrscheinlichkeit 3 (wahrscheinlich), daraus SG3. Nebengasse Kirchgasse: Schaden 3, Wahrscheinlichkeit 2, daraus SG2. Konzept und Umsetzung der Hauptzufahrt werden durch einen unabhängigen Sachverständigen geprüft.',
    blocks: [
      H('Sicherungsgrade'),
      T('Zufahrtsschutzkonzepte werden auf Basis von Sicherungsgraden erstellt. Der Sicherungsgrad ergibt sich aus der Risikomatrix (Schadensausmaß und Eintrittswahrscheinlichkeit) und bestimmt, wie aufwendig Konzept, Umsetzung und Prüfung sein müssen.'),
      TB(['Sicherungsgrad', 'Bezeichnung', 'Maßnahmen'], [['SG0', 'Zufahrtsschutz prüfen', 'Gegebenenfalls Maßnahmen im Rahmen des alltäglichen Verwaltungshandelns'], ['SG1', 'Einfacher Zufahrtsschutz', 'Unabhängiges Zufahrtsschutzkonzept und Umsetzung'], ['SG2', 'Allgemeiner Zufahrtsschutz', 'Unabhängiges Zufahrtsschutzkonzept, möglichst Begleitung der Umsetzung durch eine unabhängige Expertise'], ['SG3', 'Besonderer Zufahrtsschutz', 'Unabhängiges Konzept, Überprüfung des Konzepts und Begleitung der Umsetzung durch eine unabhängige Expertise; bei mobilen Fahrzeugsicherheitsbarrieren zusätzlich Überprüfung der Umsetzung'], ['SG4', 'Höchste Anforderungen', 'Wie SG3, dazu weitere Schutzmaßnahmen (z. B. personelle), Absage oder Verlegung der Veranstaltung prüfen']]),
      T('Die Klassen für Schadensausmaß (1 gering bis 5 katastrophal) und Eintrittswahrscheinlichkeit (1 sehr unwahrscheinlich bis 5 sehr wahrscheinlich) stehen im Baustein zur Risikoanalyse.'),
      H('Risikomatrix', 2),
      TB(['Schadensausmaß', '1 sehr unwahrscheinlich', '2 unwahrscheinlich', '3 wahrscheinlich', '4 erhöht wahrscheinlich', '5 sehr wahrscheinlich'], [['5 katastrophal', 'SG3', 'SG3', 'SG4', 'SG4', 'SG4'], ['4 sehr hoch', 'SG2', 'SG3', 'SG3', 'SG4', 'SG4'], ['3 hoch', 'SG1', 'SG2', 'SG3', 'SG3', 'SG4'], ['2 mittel', 'SG1', 'SG1', 'SG2', 'SG2', 'SG2'], ['1 gering', 'SG0', 'SG0', 'SG1', 'SG1', 'SG1']]),
      N('Die Matrix ist eine Planungshilfe auf Grundlage des Vorgehens in DIN SPEC 91414-2 und im Leitfaden der Polizei. Die verbindliche Einstufung legt das Konzept gemeinsam mit Behörde und Polizei fest. Es gibt nur die Stufen SG0 bis SG4.', 'warn'),
      H('Einstufung je Zufahrt', 2),
      TB(['Zufahrt', 'Schadensausmaß (1 bis 5)', 'Wahrscheinlichkeit (1 bis 5)', 'Sicherungsgrad'], [['[Straße 1]', '[Stufe]', '[Stufe]', '[SG0 bis SG4]'], ['[Straße 2]', '[Stufe]', '[Stufe]', '[SG0 bis SG4]'], ['[Straße 3]', '[Stufe]', '[Stufe]', '[SG0 bis SG4]']]),
      K([['Höchster Sicherungsgrad der Veranstaltung', '[SG]'], ['Unabhängige Expertise erforderlich', '[ja / nein, wer]']])
    ] },

  { key: 'zf_ziel', dom: 'verkehr', title: 'Schutzziel Zufahrtsschutz', desc: 'Schutzgüter, Schutzzone, Sicherungsgrad',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Schutzzone aus dem Lageplan übernehmen und benennen. Der Sicherungsgrad stammt aus der Matrix im Baustein Sicherungsgrade.',
    beispiel: 'Schutzzone ist der Marktplatz einschließlich Gastronomieflächen (siehe Plan). Sicherungsgrad SG3 für die Hauptzufahrt, SG2 für Nebenzufahrten.',
    blocks: [
      H('Schutzziel Zufahrtsschutz'),
      K([['Schutzgüter', 'Leben und Gesundheit der Besucher, Mitwirkenden und Einsatzkräfte'], ['Schutzzone', '[Bereich, in dem Menschen geschützt werden, siehe Plan]'], ['Sicherungsgrad', '[SG aus der Risikobewertung]'], ['Weitere Ziele', 'Sicherheitsempfinden der Besucher, Verträglichkeit mit dem Stadtbild, Erreichbarkeit für Rettungskräfte']]),
      T('Das Schutzziel ist erreicht, wenn ein Fahrzeug der betrachteten Klasse die Schutzzone nach dem Stand der Technik nicht erreichen kann, ohne dass Rettungs- und Zulieferverkehr unzumutbar behindert werden.')
    ] },

  { key: 'zf_zonen', dom: 'verkehr', title: 'Zonen und Zufahrtsschutzpunkte', desc: 'Schutzzone, Gefahrenbereich, Schutzbereich',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Zufahrtsschutzpunkte nummerieren (ZP1, ZP2 ...) und im Plan und in der Bewertungstabelle gleich benennen. Der Schutzbereich muss mindestens so tief sein wie die Eindringtiefe der Sperre.',
    beispiel: 'ZP1 Marktstraße Nord, ZP2 Kirchgasse, ZP3 Gehweg am Rathaus (Absenkung). Schutzbereich bis zur Zone: ZP1 8 m, ZP2 5 m, ZP3 4 m.',
    blocks: [
      H('Schutzzone, Gefahrenbereich und Zufahrtsschutzpunkte'),
      L(['Schutzzone: der Bereich, in dem sich Personen aufhalten und der vor Überfahrt geschützt wird.', 'Schutzbereich: die Fläche zwischen Zufahrtsschutzpunkt und Schutzzone, in der ein Fahrzeug abgebremst oder gestoppt werden soll. Er muss ausreichend tief sein, damit Fahrzeug und Trümmer die Schutzzone nicht erreichen.', 'Gefahrenbereich: der Bereich vor der Sperre, aus dem sich ein Fahrzeug nähern kann.', 'Zufahrtsschutzpunkte: Stellen, an denen Fahrzeuge in die Schutzzone gelangen könnten (Straßeneinmündungen, Zufahrten, Einfahrten, Gehwegübergänge). Jeder Punkt wird einzeln betrachtet und gesichert.']),
      N('Lageplan mit Schutzzone, Schutzbereich und Zufahrtsschutzpunkten als Anlage beifügen.'),
      { type: 'image', file: '', caption: '[Karte der Schutzzone einfügen]', size: 'full' }
    ] },

  { key: 'zf_punkte', dom: 'verkehr', title: 'Zufahrtsschutzpunkte und Risikobewertung je Zufahrt', desc: 'Anfahrt, Fahrzeug, Geschwindigkeit, Energie, SG und Schutzmittel je Zufahrt',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_leitfaden_polizei', 'q_polizei_ueberfahrtaten', 'q_din_iso_22343', 'q_din_spec_91414_1', 'q_rechenwert'],
    hilfe: 'Jede Zufahrt einzeln beschreiben, auch Gehwege, Rasen, Hofflächen oder Arkaden, über die ein Fahrzeug fahren könnte. Parkende Autos, kleine Straßenbäume, Laternen und Glasfassaden bieten keinen Schutz.\nFahrzeugklasse realistisch wählen: {{w:zufahrtsschutz.fahrzeug_kurz}}. Geschwindigkeit aus der Anlaufstrecke ableiten: {{w:zufahrtsschutz.beschleunigung_kurz}}.\nAnprallenergie E = 1/2 · m · v² (m in kg, v in m/s, Ergebnis in Joule). Orientierungswerte: {{w:zufahrtsschutz.energie_tabelle}}.\nSchutzmittel nach geprüfter Leistung wählen: {{w:norm.iso_22343}}, mobile Sperren zusätzlich {{w:norm.din_spec_91414}}. Die Prüfenergie der Sperre muss über der berechneten Anprallenergie liegen.',
    beispiel: 'Marktstraße Nord: gerade Anlaufstrecke 80 m, Lkw 7,5 t mit 50 km/h angenommen, Anprallenergie rund 720 kJ. Schaden 4, Wahrscheinlichkeit 3, daraus SG3. Schutzmittel: mobile Fahrzeugsicherheitsbarriere, Prüfung für 7,5 t und 50 km/h, Eindringtiefe 1,2 m bei 6 m Schutzbereich.',
    blocks: [
      H('Bewertung der Zufahrtsschutzpunkte'),
      T('Für jede Zufahrt wird das Risiko einer Hochgeschwindigkeits-Überfahrt bewertet und ein Sicherungsgrad bestimmt. Die Anprallenergie ergibt sich aus der Masse des Tatfahrzeugs und der erreichbaren Geschwindigkeit. Sie muss unter der geprüften Leistung der gewählten Sperre liegen.'),
      H('Anfahrt je Zufahrt', 2),
      TB(['Merkmal', 'Zufahrt 1', 'Zufahrt 2'], [['Art (Funktion, Spuren)', '[Angabe]', '[Angabe]'], ['Struktur (gerade, Kurven, Steigung, Gefälle, Belag)', '[Angabe]', '[Angabe]'], ['Erreichbarkeit für mehrspurige Fahrzeuge', '[Angabe]', '[Angabe]'], ['Anfahrtswinkel', '[Angabe]', '[Angabe]'], ['Beschleunigungsweg (lang über 50 m, kurz unter 50 m)', '[Angabe]', '[Angabe]'], ['Hindernisse (Verkehrsinseln, Versätze)', '[Angabe]', '[Angabe]']]),
      H('Bewertung und Schutzmittel', 2),
      TB(['Zufahrt', 'Fahrzeug, Geschwindigkeit', 'Anprallenergie', 'Schaden, Wahrscheinlichkeit, SG', 'Schutzmittel'], [['[Straße 1]', '[z. B. Lkw 7,5 t, 50 km/h]', '[kJ]', '[4, 3, SG3]', '[Poller / Barriere / Sperre mit Prüfnachweis]'], ['[Straße 2]', '[Fahrzeugklasse, km/h]', '[kJ]', '[Stufen, SG]', '[Schutzmittel]'], ['[Straße 3]', '[Fahrzeugklasse, km/h]', '[kJ]', '[Stufen, SG]', '[Schutzmittel]']]),
      T('Die Einstufung beruht auf der Ortsbegehung und der Einschätzung der Polizei. [Hinweise zu Anlaufstrecken, Gefälle, Kurvenradien.]'),
      H('Referenzwerte', 2),
      TB(['Thema', 'Wert', 'Quelle'], [['Typische Tatfahrzeuge', '{{w:zufahrtsschutz.fahrzeug_kurz}}', 'Leitfaden der Polizei'], ['Beschleunigung', '{{w:zufahrtsschutz.beschleunigung_kurz}}', 'Faustwert, vor Ort prüfen'], ['Anprallenergie nach E = 1/2 · m · v²', '{{w:zufahrtsschutz.energie_tabelle}}', 'Rechenwert'], ['Prüfnormen', '{{w:norm.iso_22343}}; {{w:norm.din_spec_91414}}', 'DIN, ISO']]),
      { type: 'image', file: '', caption: '[Karte der Zufahrtsschutzpunkte einfügen]', size: 'full' }
    ] },

  { key: 'zf_schwach', dom: 'verkehr', title: 'Schwachstellenanalyse vor Ort', desc: 'Fahrzeugdynamik, Umgehung, Rettungswege',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Bei der Begehung Fotos und Maße je Schwachstelle ablegen. Auf Umfahrungen über Gehwege, Bordsteinabsenkungen, Grünflächen und Parkplätze achten, außerdem auf Schächte, Leitungen und Tiefgaragen unter dem geplanten Aufstellort.',
    beispiel: 'Bordsteinabsenkung am Rathaus (ZP3): Fahrzeug könnte über den Gehweg einfahren. Maßnahme: zusätzliche Barriere. Tiefgarage unter dem Aufstellort Marktstraße: Aufstellort 3 m nach Norden verlegt, Lastverteilung geprüft.',
    blocks: [
      H('Schwachstellenanalyse'),
      T('Bei der Ortsbegehung wird geprüft, auf welchen Wegen ein Fahrzeug die Schutzzone erreichen könnte. Betrachtet werden die fahrzeugdynamischen Verhältnisse: erreichbare Geschwindigkeit, Aufprallwinkel, Masse, Bodenbeschaffenheit, Bordsteine, Grünflächen, Fußwege.'),
      C(['Alle Zufahrten, Einmündungen und Zugänge zur Schutzzone erfasst', 'Anlauflängen und mögliche Geschwindigkeiten je Zufahrt abgeschätzt', 'Umfahrungen über Gehwege, Grünflächen, Parkplätze und Nebenstraßen geprüft', 'Rettungs- und Zulieferzufahrten betrachtet, Öffnung der Sperren im Notfall geklärt', 'Verdeckte Schwachstellen (Lücken zwischen Sperren, Bordsteinabsenkungen) erfasst', 'Untergrund und Verankerung der Schutzmittel geprüft (Leitungen, Kanäle, Tiefgaragen)']),
      TB(['Ort', 'Schwachstelle', 'Maßnahme'], [['[Ort]', '[Schwachstelle]', '[Maßnahme]'], ['[Ort]', '[Schwachstelle]', '[Maßnahme]']])
    ] },

  { key: 'zf_systeme', dom: 'verkehr', title: 'Schutzsysteme und Produktkombinationen', desc: 'Auswahl der Fahrzeugsicherheitsbarrieren',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Prüfnachweis lesen: Fahrzeugmasse in kg, Fahrzeugklasse, Geschwindigkeit in km/h, Anprallwinkel, Eindringtiefe in m. Die Eindringtiefe muss kleiner sein als der Abstand zur geschützten Fläche. Nachweis nach {{w:norm.iso_22343}} bzw. {{w:norm.din_spec_91414}}.\nFreie Durchfahrt für Rettungsfahrzeuge {{w:zufahrtsschutz.durchfahrt_rettung}}, Öffnung im Notfall in wenigen Minuten.',
    beispiel: 'ZP1: 4 mobile Barrieren (Hersteller [Name], Typ [..]), Nachweis nach ISO 22343-1 für 7,5 t bei 50 km/h, Eindringtiefe 1,2 m, mit Durchfahrt 3,50 m für Rettungsfahrzeuge. Aufbau durch den Hersteller mit Protokoll.',
    blocks: [
      H('Schutzsysteme'),
      T('Die Auswahl der Schutzsysteme richtet sich nach Sicherungsgrad, Fahrzeugklasse, Geschwindigkeit und örtlichen Gegebenheiten. Bei mobilen Fahrzeugsicherheitsbarrieren ist auf einen Nachweis nach DIN SPEC 91414-1 oder ISO 22343-1 zu achten (Hinweise zur Anwendung: ISO 22343-2). Dabei werden unter anderem die Eindringtiefe des Prüffahrzeugs, die Trümmerflug-Weite und der Manipulationswiderstand betrachtet.'),
      TB(['Zufahrt', 'Schutzsystem', 'Prüfnachweis', 'Anzahl'], [['[Straße 1]', '[Hersteller, Typ, mobile Barriere / Poller]', '[Norm, Klasse, Eindringtiefe]', '[Stück]'], ['[Straße 2]', '[Hersteller, Typ]', '[Nachweis]', '[Stück]']]),
      L(['Abstände der Sperren so wählen, dass Fahrzeuge nicht hindurchfahren, aber Fußgänger und Rettungskräfte passieren können (Richtwert für Fluchtöffnungen: [Maß] m, mit Feuerwehr und Behörde abstimmen).', 'Für Rettungsfahrzeuge eine schnell zu öffnende Durchfahrt vorsehen und mit der Feuerwehr abstimmen.', 'Produktkombinationen (z. B. Barriere mit Fahrzeug oder Pflanzkübel) nur mit Nachweis der Wirksamkeit einsetzen.']),
      N('Maßangaben und Produkte sind Planungsbeispiele ohne Gewähr. Die Eignung ist für den konkreten Standort durch eine fachkundige Stelle zu bestätigen.', 'warn')
    ] },

  { key: 'zf_betrieb', dom: 'verkehr', title: 'Betrieb, Zufahrtsberechtigung und Rettungszufahrt', desc: 'Aufbau, Posten, Berechtigungen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Aufbau vor Beginn der Besucherzulassung abschließen, Abbau erst nach Leerung. Öffnung für Einsatzfahrzeuge innerhalb weniger Minuten sicherstellen, Schlüssel und Posten benennen.',
    beispiel: 'Aufbau durch Firma [Name] bis 6:00 Uhr, Abnahme durch Herrn Muster mit Protokoll. An ZP1 und ZP2 je ein Posten, Öffnung für Rettungsfahrzeuge innerhalb von 3 Minuten durch den Posten auf Funkkanal 2, Schlüssel bei der Einsatzleitung.',
    blocks: [
      H('Betrieb des Zufahrtsschutzes'),
      L(['Aufbau der Sperren durch [Firma] bis [Uhrzeit], Abnahme durch [Name] mit Protokoll', 'Zufahrtsposten an jeder Sperre während der Veranstaltung, Besetzung siehe Sicherheitskräfteschlüssel', 'Zufahrtsberechtigungen: Ausweis oder Karte für Anlieger, Lieferanten, Einsatzkräfte, Zeitfenster [von bis]', 'Öffnung der Sperren für Rettungsfahrzeuge: Verantwortlicher [Name], Funkkanal [Kanal]', 'Kontrolle der Sperren zu Beginn und in regelmäßigen Abständen, Verstellen oder Manipulieren wird verhindert', 'Abbau nach Freigabe der Veranstaltungsleitung']),
      TB(['Zufahrt', 'Posten', 'Berechtigte', 'Öffnung durch'], [['[Straße 1]', '[Anzahl]', '[Anlieger, Lieferanten]', '[Name]'], ['[Straße 2]', '[Anzahl]', '[Einsatzkräfte]', '[Name]']])
    ] },

  { key: 'zf_check', dom: 'verkehr', title: 'Checkliste Zufahrtsschutz in sechs Schritten', desc: 'Vom Gefährdungsbild bis zur Umsetzung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Die sechs Schritte folgen der Checkliste „Schutz vor Überfahrtaten“ der Polizeilichen Kriminalprävention: Zufahrtsschutz vorbereiten, Gefahren analysieren, Schutzziel definieren, Schwachstellen identifizieren, Konzept erstellen, Produkte auswählen. Jeden Schritt abhaken und das Datum notieren.',
    beispiel: 'Schritte 1 bis 3 am 14.02. mit Polizei erledigt, Schritt 4 und 5 am 03.03. (Ortsbegehung), Konzept am 20.03. fertig und mit Ordnungsamt abgestimmt.',
    blocks: [
      H('Checkliste Zufahrtsschutz'),
      C(['1. Ob Zufahrtsschutz nötig ist, geprüft und mit Behörde und Polizei abgestimmt', '2. Beteiligte benannt und eingebunden', '3. Gefährdungs- und Risikoanalyse durchgeführt, Sicherungsgrad festgelegt', '4. Schutzziel und Schutzzone definiert', '5. Schwachstellenanalyse vor Ort durchgeführt, geeignete Schutzsysteme gewählt', '6. Zufahrtsschutzkonzept erstellt, abgestimmt, umgesetzt, abgenommen und dokumentiert', 'Betriebskonzept (Posten, Berechtigungen, Öffnung für Rettungskräfte) liegt vor', 'Überprüfung durch unabhängige Expertise, soweit der Sicherungsgrad es verlangt'])
    ] },

  { key: 'vs_besucher', dom: 'verkehr', title: 'Besucherzahl, Rettungswege und Zufahrten', desc: 'Kapazität nach Fläche, Rettungswegbreiten, Zufahrten für Einsatzkräfte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_vasi_ri_laut_text', 'q_mvstaettvo_1_abs_2', 'q_mvstaettvo_6_vasi_ri', 'q_mvstaettvo_7_abs_4', 'q_mvstaettvo_7', 'q_muster_richtlinie_flaechen_fuer_die_fe'],
    hilfe: 'Rechenweg: Nettofläche für Besucher in m² (ohne Bühne, Technik, Toiletten, Wege der Einsatzkräfte, Sperrbereiche) mal Dichte. Dichten: {{w:kapazitaet.dichte_kurz}}.\nRettungswegbreite: {{w:rettungsweg.rechnung}}. Beispiel: 3.000 Personen im Freien brauchen 3.000 ÷ 600 × 1,20 m = 6,00 m Gesamtbreite, verteilt auf mindestens zwei Wege mit je mindestens {{w:rettungsweg.breite_min}}.\nLänge der Rettungswege: {{w:rettungsweg.laenge_kurz}}.\nFeuerwehrzufahrt: {{w:feuerwehr.zufahrt_kurz}}. Zufahrten und Aufstellflächen unabhängig von den Rettungswegen: {{w:schwelle.zufahrt_einsatz_getrennt}}.\nLandesrecht und Auflagen der Behörde gehen vor.',
    beispiel: 'Festwiese: Bruttofläche 4.200 m², abzüglich Bühne, Technik und Wege der Einsatzkräfte 600 m², Besucherfläche 3.600 m², Stehplätze mit 2 Personen/m², zulässig 7.200. Geplant 6.500 Gäste. Rettungswege: 3 Ausgänge je 4,80 m, Gesamtbreite 14,40 m (erforderlich 6.500 ÷ 600 × 1,20 = 13,00 m).',
    blocks: [
      H('Zulässige Besucherzahl und Rettungswege'),
      T('Die Besucherzahl wird nach der den Besuchern zur Verfügung stehenden Fläche bemessen, sofern das Landesrecht nichts anderes regelt. Nicht zugängliche Bereiche zählen nicht mit.'),
      TB(['Bereich', 'Richtwert', 'Hinweis'], [['Gebäude und umfriedete Flächen, stehend', '{{w:kapazitaet.dichte_stehend}}', 'Landesrecht prüfen'], ['Sitzplätze an Tischen', '{{w:kapazitaet.dichte_tische}}', 'gilt nur für Bereiche mit Tischen'], ['Sitzplätze in Reihen', '{{w:kapazitaet.dichte_sitzreihen}}', 'Zahl der Sitze laut Bestuhlungsplan maßgeblich'], ['Umfriedete Fläche im Freien', '{{w:kapazitaet.dichte_freien_nachweis}}', 'nur mit rechnerischem Nachweis der Räumung und Zustimmung der Behörde. Planungsobergrenze, nicht Normalwert'], ['Öffentliche Plätze und Wege', '{{w:kapazitaet.dichte_oeffentlich}}', 'Besucherzahl überwachen und lenken, bei Umzügen gilt die gesamte Strecke als Fläche']]),
      TB(['Anforderung', 'Wert'], [['Unabhängige Flucht- und Rettungswege', '{{w:rettungsweg.anzahl_kurz}} bis zur öffentlichen Straße oder zum Platz'], ['Breite der Rettungswege', '{{w:rettungsweg.rechnung}}'], ['Länge der Rettungswege', '{{w:rettungsweg.laenge_kurz}}'], ['Zufahrt für Einsatzfahrzeuge', '{{w:feuerwehr.zufahrt_kurz}}'], ['Zufahrten und Aufstellflächen unabhängig von den Rettungswegen', '{{w:schwelle.zufahrt_einsatz_getrennt}}, mit den Behörden abgestimmt']]),
      L(['Flucht- und Rettungswege, Zufahrten und Aufstellflächen werden ständig freigehalten, gut sichtbar gekennzeichnet und auch bei Dunkelheit erkennbar gemacht.', 'Flächen und Pläne mit allen Aufbauten, Abschrankungen, Besucherplätzen, Rettungswegen, Zufahrten und Aufstellflächen werden im geeigneten Maßstab dokumentiert und den Stellen der Gefahrenabwehr zur Verfügung gestellt.']),
      K([['Bruttofläche', '[m²]'], ['Abzüge (Bühne, Technik, Sperrbereiche, Wege)', '[m²]'], ['Nettofläche für Besucher', '[m²]'], ['Zulässige Besucherzahl', '[Nettofläche × Dichte = Anzahl]'], ['Erwartete Besucher (gleichzeitig / gesamt)', '[Anzahl]'], ['Aufstellflächen Einsatzkräfte', '[Position]']]),
      H('Rettungswege je Ausgang', 2),
      TB(['Nr.', 'Lage', 'Breite', 'zugeordnete Personen', 'erforderliche Breite'], [['1', '[Ausgang / Weg]', '[m]', '[Anzahl]', '[m]'], ['2', '[Ausgang / Weg]', '[m]', '[Anzahl]', '[m]'], ['3', '[Ausgang / Weg]', '[m]', '[Anzahl]', '[m]']]),
      N('Die Inhalte beruhen auf den genannten Richtlinien und Leitfäden und sind keine Rechtsberatung. Landesrecht und Auflagen der Behörde vor Ort gehen vor.'),
      { type: 'image', file: '', caption: '[Plan mit Besucherflächen, Rettungswegen und Aufstellflächen einfügen]', size: 'full' }
    ] },

  { key: 'vs_bestuhlung', dom: 'verkehr', title: 'Bestuhlung, Stehplätze und Abschrankungen', desc: 'Reihen, Gänge, Rollstuhlplätze, Wellenbrecher',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_29', 'q_mvstaettvo_10', 'q_mvstaettvo_10_laut_text', 'q_mvstaettvo_10_abs_7', 'q_din_18040_1', 'q_mvstaettvo_28_29'],
    hilfe: 'Rollstuhlplätze: {{w:bestuhlung.rollstuhl_kurz}} (§ 10 MVStättVO). Platzbedarf je Rollstuhlplatz {{w:bestuhlung.rollstuhlplatz_mass}} plus Platz für die Begleitperson.\nAbschrankungen vor Bühnen: {{w:abschrankung.kurz}}. Belastbar für den erwarteten Personendruck, Nachweis des Herstellers für die Horizontallast je Meter beilegen.\nWellenbrecher: {{w:bestuhlung.wellenbrecher_kurz}}.',
    beispiel: 'Bestuhlung 480 Sitze in 16 Reihen, Reihenabstand lichte 0,45 m, Gänge 1,20 m. 6 Rollstuhlplätze (1,25 %) im Bereich Mitte rechts mit Begleitplätzen. Barrierengitter vor der Bühne 1,10 m hoch mit Herstellernachweis (Horizontallast), Gang dahinter 2,00 m.',
    blocks: [
      H('Bestuhlung, Stehplätze und Abschrankungen'),
      L(['Stühle in Reihen werden in den Reihen fest miteinander verbunden. Lichte Durchgangsbreite zwischen den Reihen: {{w:bestuhlung.reihenabstand}}.', 'Sitzplätze liegen in Blöcken, die dahinter und dazwischen durch Gänge getrennt sind. {{w:bestuhlung.block_kurz}}. {{w:bestuhlung.plaetze_gang_kurz}}.', 'An Tischen gilt: {{w:bestuhlung.tisch_kurz}}.', 'Rollstuhlplätze: {{w:bestuhlung.rollstuhl_kurz}}. Barrierefrei erreichbar, mit Plätzen für Begleitpersonen daneben.', 'Stehplätze vor Szenenflächen sind durch eine Abschrankung abgetrennt: {{w:abschrankung.kurz}}. Der Gang dient Ordnungsdienst und Rettungskräften.', 'Wellenbrecher: {{w:bestuhlung.wellenbrecher_kurz}}, sodass nur von den Seiten zugängliche Bereiche entstehen.', 'Abschrankungen halten dem erwarteten Personendruck stand und verletzen Besucher in Drucksituationen nicht.']),
      K([['Bestuhlungsplan', '[Anlage, genehmigt am]'], ['Rollstuhlplätze', '[Anzahl]'], ['Abschrankungen', '[Art, Höhe, Position]']]),
      H('Referenzwerte', 2),
      TB(['Thema', 'Wert', 'Quelle'], [['Reihenabstand lichte Durchgangsbreite', '{{w:bestuhlung.reihenabstand}}', 'MVStättVO § 10'], ['Blockgröße, Gänge', '{{w:bestuhlung.block_kurz}}', 'MVStättVO § 10'], ['Plätze seitlich eines Ganges', '{{w:bestuhlung.plaetze_gang_kurz}}', 'MVStättVO § 10'], ['Rollstuhlplätze', '{{w:bestuhlung.rollstuhl_kurz}}', 'MVStättVO § 10 Abs. 7, DIN 18040-1'], ['Abschrankung', '{{w:abschrankung.kurz}}', 'MVStättVO § 29'], ['Wellenbrecher', '{{w:bestuhlung.wellenbrecher_kurz}}', 'MVStättVO § 29']]),
      N('Die Inhalte beruhen auf den genannten Richtlinien und Leitfäden und sind keine Rechtsberatung. Landesrecht und Auflagen der Behörde vor Ort gehen vor.')
    ] },

  { key: 'vs_technik', dom: 'verkehr', title: 'Sicherheitstechnik und Einsatzzentrale', desc: 'Sicherheitsbeleuchtung, Durchsageanlage, Blitzschutz',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_vasi_ri_laut_text', 'q_din_en_1838_asr_a3_4_7'],
    hilfe: '{{w:sicherheitstechnik.kurz}}. Landesrecht prüfen. Blitzschutz durch befähigte Person prüfen lassen.',
    beispiel: 'Sicherheitsbeleuchtung 1 lx auf allen Rettungswegen, Batterieanlage 3 Stunden. Durchsageanlage mit Notstromversorgung 1 Stunde, Sprecher Frau Muster, Texte in der Anlage. Blitzschutz geprüft durch befähigte Person am 02.05.',
    blocks: [
      H('Sicherheitstechnische Anlagen'),
      L(['Sicherheitsbeleuchtung, wenn keine ausreichende natürliche Beleuchtung vorhanden ist. Sie ermöglicht auch bei Stromausfall, Arbeitsvorgänge sicher abzuschließen und den Weg zu öffentlichen Verkehrsflächen zu finden, und läuft bei Ausfall der Hauptversorgung noch 180 Minuten.', 'Bei mehr als 1.000 Besuchern: Durchsageanlage, mit der im Gefahrfall alarmiert und angewiesen werden kann. Die Texte sind vorab dokumentiert und mit den Behörden abgestimmt, mindestens ein verantwortlicher Sprecher ist benannt, vorgefertigte Aufzeichnungen sind zulässig. Die Anlage funktioniert bei Stromausfall mindestens eine Stunde weiter.', 'Schalt- und Verteilanlagen sind für Besucher nicht zugänglich. Temporäre Stromversorgung planen und errichten nur befähigte Personen.', 'Im Freien bei mehr als 5.000 Besuchern prüft eine befähigte Person, ob für Aufbauten ein dauerhafter Blitzschutz nötig ist.', 'Bei erhöhtem Gefährdungspotenzial richtet der Veranstalter auf Anforderung der Behörden eine Einsatzzentrale für Einsatzleiter und Verbindungskräfte von Polizei, Feuerwehr, Ordnungs-, Sanitäts- und Rettungsdienst ein. Dort lässt sich die Durchsageanlage besprechen.']),
      K([['Sicherheitsbeleuchtung', '[Art, Dauer]'], ['Durchsageanlage / Sprecher', '[System, Name]'], ['Einsatzzentrale', '[Ort, Ausstattung]'], ['Blitzschutz geprüft von', '[Name, Datum]']])
    ] },

  { key: 'zf_rollen', dom: 'verkehr', title: 'Rollen im Zufahrtsschutz-Prozess', desc: 'Risikoverantwortlicher, Risikomanager, Polizei, Planer, Errichter, Betreiber',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Namen und Dienststellen eintragen. Der Risikoverantwortliche entscheidet über das Restrisiko, diese Verantwortung wird nicht weitergegeben.',
    beispiel: 'Risikoverantwortlich: Bürgermeister Beispiel. Risikomanagerin: Frau Muster (externe Beratung). Polizei: Polizeirevier Beispielstadt, Prävention. Errichter: Firma Sperrtechnik GmbH.',
    blocks: [
      H('Rollen und Verantwortlichkeiten'),
      T('Für ein funktionierendes Zufahrtsschutzkonzept sind Personen und Aufgaben klar festgelegt. Der Prozess orientiert sich an der DIN ISO 31000. Der Personenkreis ist nicht abgeschlossen und lässt sich bei Bedarf erweitern.'),
      TB(['Rolle', 'Aufgabe', 'Besetzung'], [['Risikoverantwortlicher', 'Gesamtverantwortung, in der Regel Kommune oder Veranstalter. Entscheidet über Ressourcen, definiert das Risiko mit den Behörden, stellt die Akzeptanz des Restrisikos sicher und beauftragt den Risikomanager. Die Verantwortung wird nicht weitergegeben.', '[Name]'], ['Risikomanager', 'Qualifiziert, unterstützt bei Identifikation, Analyse, Bewertung und Bewältigung des Risikos, moderiert den Prozess, führt die Risikomanagementakte', '[Name]'], ['Polizei', 'Beratung zu Gefährdungslage, Kriminalitätslage, einsatzorganisatorischen Belangen und technischen Standards, möglichst früh beteiligen', '[Dienststelle]'], ['Planer', 'Fachplanung, Architektur, Ingenieurbüro: planen das Konzept auf Grundlage von Planungs- und Baurecht, erstellen Leistungsverzeichnis und Kostenplan und koordinieren die Ausführung', '[Büro]'], ['Errichter', 'Qualifizierte Fachfirma, verantwortlich für fachgerechte Installation, Inbetriebsetzung und Einweisung der Betreiber', '[Firma]'], ['Betreiber und Instandhalter', 'Betrieb und Instandhaltung (Wartung, Inspektion, Instandsetzung) der Schutzmaßnahmen, Meldung von Ausfällen, Manipulationen und Beschädigungen', '[Name, Firma]'], ['Weitere Beteiligte', 'Anlieger und Betroffene des Ziel- und Quellverkehrs, Veranstalter; Workshops haben sich bewährt', '[Namen]']]),
      N('Quelle: Informationen der Polizei, „Schutz vor Überfahrtaten – Leitfaden mit Checkliste für Kommunalverantwortliche“, sinngemäß zusammengefasst.')
    ] },

  { key: 'zf_raster', dom: 'verkehr', title: 'Gefährdungsbewertungsraster', desc: 'Anlassbezogen, räumlich, weitere Sicherheitsbelange',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Pro Schutzraum ein Raster ausfüllen. Das Ergebnis lautet kein, geringes oder erhöhtes Risiko. Die Einschätzung der Gefährdungslage kommt von der Polizei.',
    beispiel: 'Gefährdungslage: „Eine Überfahrtat ist unwahrscheinlich.“ Besucherzahl bis 4.000 (Zählung der Vorjahre), Marktplatz als zentraler Ort, keine bekannten Gefährdungspotenziale laut Polizei. Ergebnis: geringes Risiko, Konzept mit SG2.',
    blocks: [
      H('Gefährdungsbewertungsraster'),
      T('Das Raster systematisiert die Gefährdungsanalyse. Es wird für jeden zu schützenden Raum getrennt ausgefüllt. Die Entscheidung über die Erforderlichkeit eines Schutzkonzepts treffen die politisch Verantwortlichen. Ergebnis ist ein kein, geringes oder erhöhtes Risiko.'),
      H('Anlassbezogene Belange', 2),
      TB(['Merkmal', 'Angabe'], [['Art und Intensität der Nutzung (Veranstaltung, Markt, Alltag)', '[Beschreibung]'], ['Besucherzahl (Zählung, Schätzung der Polizei, rechnerisch)', '[Zahl]'], ['Veranstaltungszeitraum und Wiederkehr', '[Zeitraum]'], ['Teilnahme von Personen mit besonderem Schutzbedarf', '[ja / nein]'], ['Sonstige Besonderheiten', '[Beschreibung]']]),
      H('Räumliche Belange', 2),
      TB(['Merkmal', 'Angabe'], [['Stadträumliche Funktion (Verwaltungssitz, Einzelhandel, Kultur, Gastronomie)', '[Beschreibung]'], ['Verkehrliche Funktion (Knoten oder abgeschottete Lage)', '[Beschreibung]'], ['Bebauung, Denkmäler, gestalterische Elemente, Übersichtlichkeit', '[Beschreibung]'], ['Umliegende Gebäude mit besonderer Gefährdungseinschätzung', '[ja / nein, welche]'], ['Vorhandene baulich-technische Sicherungen (zertifiziert, tatsächliche Wirkung)', '[Beschreibung]'], ['Topografie (Hang, Gräben)', '[Beschreibung]'], ['Lokale Fluchtmöglichkeiten, Fluchtwegekonzept vorhanden', '[ja / nein]']]),
      H('Weitere Sicherheitsbelange', 2),
      TB(['Merkmal', 'Angabe'], [['Bedeutung des Raums (Symbolkraft, Tourismus, Identifikationsort, Reichweite lokal bis international)', '[Beschreibung]'], ['Personelle Sicherung (Polizei, Ordnungsamt, privater Sicherheitsdienst)', '[Beschreibung]'], ['Tätermotivierte Gefährdungspotenziale in Gemeinde oder Landkreis (Einschätzung der Polizei)', '[Beschreibung]']]),
      K([['Zusammenfassung der Gefährdungslage', '[Ergebnis, z. B. „Eine Überfahrtat ist unwahrscheinlich.“]'], ['Risiko', '[kein / geringes / erhöhtes Risiko]']])
    ] },

  { key: 'zf_varianten', dom: 'verkehr', title: 'Varianten von Schutzmaßnahmen', desc: 'Mobil, fest eingebaut, städtebaulich, Geschwindigkeit senken',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    beispiel: 'Gewählt: mobile Fahrzeugsicherheitsbarrieren an ZP1 und ZP2, Hubpoller für den Anlieger an ZP3. Eine dauerhafte Lösung wird beim Umbau des Marktplatzes im nächsten Jahr geprüft.',
    blocks: [
      H('Varianten von Schutzmaßnahmen'),
      TB(['Variante', 'Einsatz', 'Beispiele'], [['Mobile Sperren', 'temporär bei Veranstaltungen: Sportevents, Feste, Umzüge', 'mobile Fahrzeugsicherheitsbarrieren, schwere Sperren mit Maschinen bewegt, leichtere Sperren mit Bewachung'], ['Fest eingebaute Sperren', 'dauerhaft in Fußgängerzonen oder bei wiederkehrenden Veranstaltungen', 'Poller, Hubpoller, Steckpoller, Schranken'], ['Städtebauliche Schutzlösungen', 'dauerhaft bei Umbau oder Umgestaltung eines Platzes', 'geprüfte Stadtmöblierung mit Anprallschutz (Pflanzkübel, Sitzbank, Fahrradständer, Beleuchtungskörper, Infotafel, Haltestelle), Verkehrsverschwenkung, topografische Barrieren, Pflanzungen, Wasserflächen']]),
      L(['Soll eine Zufahrt ständig ausgeschlossen sein, sind fest eingebaute Maßnahmen sinnvoll. Für Berechtigte eignen sich aktive Sperren wie Hub- oder Steckpoller.', 'Vor Sperren senken Verkehrsinseln, Versätze der Fahrgassen, Bremskurven oder Schikanen die Anprallenergie. Dabei bedenken: Ein Fahrzeug könnte langsam einfahren und innerhalb des Schutzbereichs beschleunigen.', 'Trotz Sperren bleiben Flucht- und Rettungswege offen, Sammelpunkte und Verletztensammelstellen werden berücksichtigt. Eine längere Interventionszeit der Einsatzkräfte ist einzuplanen.', 'Zufahrt für besondere Gruppen weiter ermöglichen: Polizei, Justiz, Ver- und Entsorger, Sicherheitsdienste, Lieferverkehr, Handwerker, Hotelgäste, Besucher von Altenheimen und Arztpraxen.', 'Sperren ohne ausreichende Schutzwirkung, die nur beruhigen sollen, sind zu vermeiden. Sie können selbst zur Gefahrenquelle werden.', 'Fahrzeugsperren beachten außerdem die Lage von Trümmerflug und Splitterfeld beim Anprall.'])
    ] },

  { key: 'zf_normen', dom: 'verkehr', title: 'Prüfnormen und Anwendungsrichtlinien', desc: 'ISO 22343, DIN SPEC 91414, Leistungsbewertung lesen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_iso_22343', 'q_din_spec_91414_1', 'q_din_spec_91414_2_2022', 'q_polizei_ueberfahrtaten'],
    hilfe: 'Neue Produkte werden nach {{w:norm.iso_22343}} geprüft. Zertifikate nach IWA 14-1 oder PAS 68 sind Altnachweise: sie können noch vorgelegt werden, neue Konzepte sollen auf die ISO 22343 Bezug nehmen.\nIm Zertifikat prüfen: Prüfnorm, Fahrzeugmasse und Fahrzeugklasse, Geschwindigkeit, Anprallwinkel, Eindringtiefe. Die Eindringtiefe muss kleiner sein als der Schutzbereich.',
    beispiel: 'Gewählt wird eine mobile Barriere mit Prüfung nach ISO 22343-1:2023 (Fahrzeug 7.500 kg, 50 km/h, 90 Grad, Eindringtiefe 1,2 m). Schutzbereich hinter der Barriere 6 m. Zertifikat und Aufbauanleitung liegen bei.',
    blocks: [
      H('Prüfnormen und Richtlinien'),
      TB(['Regelwerk', 'Inhalt', 'Stand'], [['ISO 22343-1:2023 (DIN ISO 22343-1)', 'Fahrzeugsicherheitsbarrieren, Teil 1: Anforderungen, Prüfverfahren für den Fahrzeuganprall und Leistungsbewertung. Ersetzt IWA 14-1:2013', 'DIN-Ausgabe 2025-04'], ['ISO 22343-2:2023 (DIN ISO 22343-2)', 'Teil 2: Anwendung. Hilfen zur Auswahl, zum Aufbau und zur Anwendung, Erstellung von Betriebsanforderungen. Ersetzt IWA 14-2', 'DIN-Ausgabe 2025-04'], ['DIN SPEC 91414-1', 'Mobile Fahrzeugsicherheitsbarrieren: Anforderungen, Prüfverfahren und Leistungsbewertung (Anprall-, Manipulations- und Verschiebeprüfung). Schutz der Personen in der Schutzzone, nicht der Fahrzeuginsassen', '2021-04'], ['DIN SPEC 91414-2', 'Anforderungen an die Planung des Zufahrtsschutzes bei Verwendung geprüfter Fahrzeugsicherheitsbarrieren: Vorgehen, Risikobewertung, Konzepte, Anhang zur kriminalpräventiven Raumgestaltung', '2022-11'], ['Technische Richtlinie Mobile Fahrzeugsperren (Polizei)', 'Beschaffungsrichtlinie der Polizeien für mobile Sperren', 'laut Herausgeber'], ['Leitfaden „Schutz vor Überfahrtaten“ (Polizeiliche Kriminalprävention)', 'Handreichung mit Checkliste und Gefährdungsbewertungsraster für Kommunalverantwortliche', 'laut Herausgeber'], ['IWA 14-1 und BS PAS 68', 'Frühere Prüfregeln für Fahrzeugsperren, ersetzt durch ISO 22343-1; nur noch als Altnachweis', 'abgelöst'], ['IWA 14-2 und BS PAS 69', 'Frühere Anleitung zur Anwendung, ersetzt durch ISO 22343-2', 'abgelöst'], ['ASTM F2656', 'Vergleichbarer Anpralltest aus den USA, als Nachweis möglich', 'laut Herausgeber']]),
      T('Empfohlen werden ausschließlich geprüfte und zertifizierte Produkte. Zu prüfen ist, ob Prüfzertifikate vorliegen, die Sperren regelgerecht aufgebaut sind, das Schutzziel erreicht wird und das Restrisiko tolerierbar ist.'),
      H('Leistungsbewertung einer Fahrzeugsperre lesen', 2),
      T('Die Prüfergebnisse stehen im Zertifikat des Herstellers als Prüfcode. Das genaue Format gibt die jeweilige Norm vor. Folgende Angaben müssen daraus ablesbar sein:'),
      TB(['Bestandteil', 'Bedeutung'], [['Prüfnorm und Ausgabe', 'z. B. ISO 22343-1:2023. Ältere Nachweise nennen IWA 14-1:2013 oder PAS 68'], ['Prüfgegenstand', 'Poller, Sperre, mobile Barriere'], ['Prüffahrzeugmasse', 'in kg'], ['Fahrzeugklasse', 'z. B. Pkw, Transporter, Lkw nach Angabe im Zertifikat'], ['Geschwindigkeit', 'in km/h unmittelbar vor dem Anprall'], ['Prüfwinkel', 'in Grad'], ['Eindringtiefe', 'in m, Abstand der Bezugspunkte von Fahrzeug und Sperre nach dem Anprall']]),
      N('Bei einem Lkw liegt der Bezugspunkt am Beginn der Ladefläche hinter der Fahrerkabine. Die tatsächliche Eindringtiefe ist deshalb häufig größer als angegeben. Der Schutzbereich muss dies berücksichtigen.', 'warn'),
      N('Normtexte sind urheberrechtlich geschützt. Hier stehen nur Titel und Kernaussagen. Für die Anwendung ist der aktuelle Normtext maßgeblich.')
    ] },

  { key: 'zf_akte', dom: 'verkehr', title: 'Risikomanagementakte und Betriebsbuch', desc: 'Dokumentation, Instandhaltung, laufende Prüfung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    beispiel: 'Risikomanagementakte führt Frau Muster (Stadtverwaltung), Betriebsbuch liegt beim Bauhof. Wartung der Barrieren jährlich durch den Hersteller, Eintrag nach jeder Veranstaltung.',
    blocks: [
      H('Dokumentation und Instandhaltung'),
      L(['Der Risikomanager führt eine fortlaufende, aktuelle Risikomanagementakte mit allen relevanten Informationen und erstellt Risikomanagementberichte.', 'Für den Betrieb des Zufahrtsschutzes gibt es ein Betriebsbuch. Betreiber und Nutzer tragen Unregelmäßigkeiten ein (technische und personelle Ausfälle, Fehlfunktionen, Manipulationen, Beschädigungen).', 'Der Betreiber informiert den Instandhalter und die risikoaktenführende Stelle umgehend schriftlich über besondere Vorkommnisse.', 'Wartungsverträge sichern die dauerhafte Funktionsfähigkeit. Die Produkte werden auf dem Stand der Technik gehalten.', 'Alle Informationen mit Einfluss auf das Konzept werden laufend geprüft und bewertet, z. B. neue Gefahrensituationen, unvorhergesehene Vorkommnisse oder bauliche Veränderungen.']),
      K([['Risikomanagementakte geführt von', '[Name, Stelle]'], ['Betriebsbuch', '[Ort der Aufbewahrung]'], ['Instandhalter', '[Firma, Wartungsintervall]']])
    ] },

  { key: 'um_basis', dom: 'verkehr', title: 'Eckdaten des Umzugs', desc: 'Datum, Zeiten, Länge, Teilnehmer, Zuschauer, Verantwortliche',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Dauer überschlagen: Streckenlänge in km ÷ 2 bis 3 km/h, plus Haltezeiten. Erwartete Zuschauer mit Polizei und Ordnungsamt abstimmen.',
    beispiel: 'Faschingsumzug am 14.02., Aufstellung 12:30 Uhr Festplatz, Start 14:00 Uhr, Zugende 16:00 Uhr Marktplatz. Strecke 2,4 km, 18 Wagen, 12 Fußgruppen, 4 Musikgruppen mit rund 900 Personen, erwartet 6.000 Zuschauer.',
    blocks: [
      H('Eckdaten des Umzugs'),
      TB(['Angabe', 'Inhalt'], [['Veranstaltung', '{{projekt}}'], ['Datum', '{{datum}}'], ['Veranstalter', '{{kunde}}'], ['Zugleiter', '[Name, Telefon]'], ['Aufstellung', '[Uhrzeit, Ort]'], ['Zugstart', '[Uhrzeit, Ort]'], ['Zugende und Auflösung', '[Uhrzeit, Ort]'], ['Länge der Strecke', '[km]'], ['Dauer des Zuges', '[Stunden] bei Schrittgeschwindigkeit'], ['Teilnehmer', '[Zahl] Wagen, [Zahl] Fußgruppen, [Zahl] Musikgruppen, [Zahl] Personen'], ['Erwartete Zuschauer', '[Zahl]'], ['Zufahrt Rettungsdienst', '[Rettungspunkte laut Plan]']])
    ] },

  { key: 'um_strecke', dom: 'verkehr', title: 'Streckenführung und Streckenplan', desc: 'Abschnittstabelle mit Straßen, Längen und Besonderheiten, Platz für den Plan',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    beispiel: 'Abschnitt 1 Festplatz (Aufstellung, 150 m, breite Fläche), 2 Hauptstraße (900 m, Engstelle bei Hausnummer 40), 3 Bahnhofstraße (700 m, Kreuzung mit Querstraße gesperrt), 4 Marktplatz (Auflösung).',
    blocks: [
      H('Streckenführung'),
      T('Der Zug folgt der im Plan dargestellten Strecke. Die Strecke ist so gewählt, dass Engstellen, Steigungen, enge Kurven und sensible Bereiche vermieden oder besonders gesichert werden. Der Streckenplan ist Bestandteil dieses Konzepts.'),
      TB(['Abschnitt', 'Straße', 'Länge', 'Besonderheit'], [['1 Aufstellung', '[Straße]', '[m]', '[Aufstellfläche, Breite]'], ['2', '[Straße]', '[m]', '[Engstelle, Steigung, Kurve]'], ['3', '[Straße]', '[m]', '[Kreuzung, Haltestelle]'], ['4 Zugende', '[Straße]', '[m]', '[Auflösung]']]),
      { type: 'image', file: '', caption: '[Streckenplan mit Aufstellung, Strecke, Rettungspunkten und Absperrungen einfügen]', size: 'full' },
      N('Den Plan aus einem anderen Programm (z. B. Karten- oder Planungssoftware) als PNG oder JPG exportieren und hier hochladen. Alternativ im Bildblock „Karte erstellen“ wählen.')
    ] },

  { key: 'um_zeit', dom: 'verkehr', title: 'Zeitplan und Zuggeschwindigkeit', desc: 'Zeitfolge von Aufbau bis Straßenreinigung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_bverwg_3_c_25_16_2018', 'q_praxis'],
    hilfe: 'Zuggeschwindigkeit: {{w:umzug.geschw_kurz}}. Halteverbote: {{w:verkehr.halteverbot_kurz}}.',
    beispiel: 'Streckenlänge 2,4 km, Planwert 3 km/h inklusive Pausen, Dauer 0:50 Std. Zeitplan: 11:00 Aufbau der Absperrungen, 12:00 Sperrung, 13:00 Aufstellung, 14:00 Start, 16:00 Zugende, 17:00 Straßenreinigung.',
    blocks: [
      H('Zeitplan'),
      T('Der Zug bewegt sich in Schrittgeschwindigkeit. Bei der Planung wird für die gesamte Strecke mit einer durchschnittlichen Geschwindigkeit von etwa [3] km/h gerechnet, inklusive Pausen. Die Zugleitung kann den Takt anpassen, ein Aufholen von Lücken durch erhöhte Geschwindigkeit ist nicht zulässig.'),
      TB(['Zeit', 'Ereignis', 'Verantwortlich'], [['[Uhrzeit]', 'Aufbau der Absperrungen, Sperrfahrzeuge in Position', '[Name]'], ['[Uhrzeit]', 'Beginn der Straßensperrung', '[Ordnungsamt / Veranstalter]'], ['[Uhrzeit]', 'Aufstellung, Zugabnahme', '[Zugleiter]'], ['[Uhrzeit]', 'Zugstart', '[Zugleiter]'], ['[Uhrzeit]', 'Zugende, Auflösung', '[Zugleiter]'], ['[Uhrzeit]', 'Straßenreinigung, Aufhebung der Sperrung', '[Bauhof]']])
    ] },

  { key: 'um_aufstellung', dom: 'verkehr', title: 'Aufstellung und Auflösung', desc: 'Aufstellraum, Reihenfolge, Abfahrt, Abbau',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Aufstellung und Auflösung'),
      T('Die Teilnehmer treffen sich zur festgelegten Zeit im Aufstellraum und werden von Ordnern in ihre Position gewiesen. Wagen und Gruppen stellen sich in der Reihenfolge der Zugliste auf. Vor dem Start prüft die Zugleitung, ob alle Wagen abgenommen sind und die Begleiter vollständig sind.'),
      L(['Anfahrt der Wagen nur über die festgelegten Zufahrten und zu den genannten Zeiten', 'Aufstellfläche ist ausgeschildert und gegen Zuschauer abgegrenzt', 'Rettungsweg im Aufstellraum bleibt frei', 'Am Zugende werden Wagen zügig aus dem Zugweg gefahren, Zuschauer dürfen nicht zwischen die Wagen laufen', 'Abbau und Rückbau außerhalb des Zugweges, Wurfmaterial und Abfall werden vor Abfahrt entfernt']),
      { type: 'image', file: '', caption: '[Plan des Aufstellraums und der Auflösung einfügen]', size: 'full' }
    ] },

  { key: 'um_zugordnung', dom: 'verkehr', title: 'Zugordnung und Zugliste', desc: 'Reihenfolge, Abstände, Zugspitze und Zugende',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Abstand zwischen Gruppen: so klein, dass keine Zuschauer durchlaufen, so groß, dass Wagen sicher bremsen können. Üblich {{w:umzug.abstand_gruppen}}. Lücken durch Ordner schließen.',
    beispiel: 'Zugspitze: Führungsfahrzeug der Zugleitung. Zwischen den Wagen 15 m, Querungslücke für den Rettungsdienst nach jedem fünften Wagen. Schlussfahrzeug mit Sanitäter.',
    blocks: [
      H('Zugordnung'),
      T('Die Zugspitze bildet ein Führungsfahrzeug oder eine Gruppe der Zugleitung, das Zugende ein Schlussfahrzeug. Zwischen Wagen und Fußgruppen wird ein Abstand eingehalten, damit der Zug im Notfall angehalten werden kann und Einsatzkräfte queren können. Lücken werden durch die Zugleitung geschlossen.'),
      TB(['Nr.', 'Teilnehmer', 'Art', 'Begleiter'], [['0', 'Zugleitung, Führungsfahrzeug', 'Fahrzeug', '[Zahl]'], ['1', '[Name]', '[Wagen / Fußgruppe / Musik]', '[Zahl]'], ['2', '[Name]', '[Art]', '[Zahl]'], ['3', '[Name]', '[Art]', '[Zahl]'], ['Ende', 'Schlussfahrzeug, Sanitätsfahrzeug', 'Fahrzeug', '[Zahl]']]),
      L(['Abstand zwischen zwei Wagen: [m]', 'Querungslücke für Rettungsdienst alle [Zahl] Wagen', 'Musikgruppen werden zwischen den Wagen eingeplant, um Lücken zu vermeiden'])
    ] },

  { key: 'um_wagen', dom: 'verkehr', title: 'Anforderungen an Festwagen', desc: 'Abnahme, Maße, Absturz- und Unterfahrschutz, Technik, Fahrer',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_merkblatt_brauchtumsveranstaltungen', 'q_stvzo_32', 'q_merkblatt_brauchtumsveranstaltungen_bm'],
    when: a => a.um_wagen,
    hilfe: 'Maße nach StVZO: {{w:umzug.masse_kurz}}. Abweichungen nur mit Ausnahmegenehmigung.\nMerkblatt für Brauchtumsveranstaltungen: Geschwindigkeit: {{w:umzug.anfahrt_kurz}}. Brüstungen für Personen auf Wagen: {{w:umzug.bruestung_kurz}}. Dazu Sitze oder Haltegriffe, Betriebserlaubnis und Gutachten. Die Länder regeln Einzelheiten unterschiedlich, die örtliche Straßenverkehrsbehörde entscheidet.',
    beispiel: 'Wagen 7 (Zugmaschine mit Anhänger): Breite 2,50 m, Höhe 3,80 m, Länge 14 m. Geländer 1,10 m, Räder seitlich verkleidet, Feuerlöscher 6 kg, Hauptuntersuchung gültig bis 08/2027, 12 Personen auf dem Wagen (gesicherte Sitze).',
    blocks: [
      H('Anforderungen an Festwagen'),
      T('Zugmaschinen und Anhänger sind verkehrssicher und für den Betrieb im Zug vorgesehen. Aufbauten und Ausschmückung dürfen die Verkehrssicherheit nicht beeinträchtigen. Die Anforderungen aus den Vorgaben des Landes für Brauchtumsveranstaltungen und der Genehmigung sind Teil der Teilnahmebedingungen.'),
      TB(['Thema', 'Anforderung'], [['Zulassung', 'Gültige Zulassung und Hauptuntersuchung von Zugfahrzeug und Anhänger; erforderliche Ausnahmegenehmigungen liegen vor'], ['Maße', 'Höhe, Breite und Länge im Rahmen der Genehmigung ([Höhe], [Breite], [Länge]); Durchfahrtshöhen auf der Strecke geprüft'], ['Fahrer', 'Gültige Fahrerlaubnis für das Gespann, nüchtern, eingewiesen, kein Alkohol vor und während des Zuges'], ['Absturzsicherung', 'Umlaufende Geländer an begehbaren Aufbauten, ausreichende Höhe, rutschfeste Flächen, Zugang gesichert'], ['Unterfahrschutz', 'Räder und Achsen sind seitlich verkleidet, damit niemand unter den Wagen geraten kann'], ['Kupplung und Bremsen', 'Kupplung gesichert, Bremsanlage geprüft, Anhänger mit Bremswirkung bei Gefälle'], ['Brandschutz', 'Feuerlöscher am Wagen, Dekoration schwer entflammbar, Generatoren sicher aufgestellt'], ['Strom und Licht', 'Elektrik fachgerecht, Anlagen geprüft, Kabel gesichert, Beleuchtung blendfrei'], ['Lautstärke', 'Beschallung ohne Schmerzgrenze, Absprache der Lautstärke mit Zugleitung'], ['Personen auf dem Wagen', 'Höchstzahl festgelegt, nur gesicherte Plätze, keine Personen auf Dach oder Deichsel']]),
      N('Hinweis: Die genauen Voraussetzungen (Ausnahmegenehmigungen, zulässige Geschwindigkeit und Personenbeförderung auf Anhängern) richten sich nach Landesrecht und der Entscheidung der Behörde. Vor Einreichung abstimmen.', 'warn')
    ] },

  { key: 'um_begleiter', dom: 'verkehr', title: 'Wagenbegleiter und Zugordner', desc: 'Anzahl, Aufgaben, Ausstattung, Einweisung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis_merkblatt'],
    hilfe: 'Wagenbegleiter: Anzahl nach Auflage der Genehmigungsbehörde, das Merkblatt der Länder nennt keine feste Zahl. Als Orientierung üblich: je Seite mindestens eine Person bei Zugmaschine mit Anhänger, zusätzlich eine Person am Heck. Begleiter nüchtern, volljährig, mit Warnweste, Sichtkontakt zum Fahrer. Technische Sicherungen oder Begleiter verhindern, dass Personen zwischen Zugfahrzeug und Anhänger geraten.',
    beispiel: 'Je Wagen 4 Begleiter (je Seite 2) plus Heckposten, Zugordner 1 je 4 Wagen. Einweisung 12:15 Uhr am Festplatz durch die Zugleitung, Teilnahme in der Liste vermerkt.',
    blocks: [
      H('Wagenbegleiter und Zugordner'),
      T('Jeder Wagen wird durch Begleiter gesichert, die neben dem Fahrzeug gehen. Sie halten Zuschauer vom Fahrzeug fern, achten auf Kinder beim Aufsammeln von Wurfmaterial und geben dem Fahrer Zeichen. Die Anzahl ergibt sich aus der Genehmigung oder dem Konzept.'),
      L(['Mindestens [Zahl] Begleiter je Wagen, je Seite mindestens [Zahl], zusätzlich ein Begleiter am Heck', 'Begleiter sind volljährig, nüchtern und tragen Warnweste', 'Begleiter kennen die Zeichen zum Anhalten und die Telefonnummer der Zugleitung', 'Einweisung vor dem Start durch die Zugleitung, Teilnahme wird dokumentiert', 'Begleiter bleiben während der gesamten Strecke am Wagen und verlassen ihn nicht']),
      TB(['Funktion', 'Aufgabe', 'Anzahl'], [['Zugleiter', 'Gesamtleitung, Funk, Entscheidung über Halt', '1'], ['Zugordner', 'Lückenschluss, Zugabstand, Zuschauerlenkung', '[Zahl]'], ['Wagenbegleiter', 'Absicherung des Wagens, Zeichen an Fahrer', '[Zahl je Wagen]'], ['Sanitäter', 'Erste Hilfe am Zugweg', '[Zahl]']])
    ] },

  { key: 'um_wurf', dom: 'verkehr', title: 'Wurfmaterial und Verteilung', desc: 'Regeln für Kamelle, Süßwaren, Kinder, Verbote',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Festlegen, wer Wurfmaterial verteilt und wo. Keine Gegenstände, die Kinder verschlucken oder die verletzen können. Vorab Verteilung am Wagenrand mit Begleitern vereinbaren.',
    beispiel: 'Es wird nur verpacktes Wurfmaterial verteilt. Ab dem 12. Wagen gibt es Verteilung am Wagenrand durch Begleiter, keine Würfe in die Menge, Verbot von Glas und Dosen.',
    blocks: [
      H('Wurfmaterial und Verteilung'),
      T('Süßwaren und Wurfmaterial werden so verteilt, dass niemand verletzt wird. Verteilt wird aus sicherer Position und mit Blickkontakt. Das Aufsammeln durch Kinder unmittelbar neben fahrenden Rädern wird durch Begleiter verhindert.'),
      L(['Nur verpackte, ungefährliche Ware; keine harten oder schweren Gegenstände', 'Nicht auf Personen werfen, nicht in die Menge schießen', 'Kleine Gegenstände, an denen sich Kinder verschlucken können, werden nicht geworfen', 'Keine Flaschen, Gläser oder Dosen als Wurfmaterial', 'Begleiter rufen Kinder aus dem Gefahrenbereich der Räder zurück', 'Alternativ Verteilung an der Seite durch Begleiter'])
    ] },

  { key: 'um_alkohol', dom: 'verkehr', title: 'Alkohol, Jugendschutz und Glas', desc: 'Regeln für Fahrer, Begleiter, Zuschauer, Verkauf',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    beispiel: 'Alkoholverbot für Fahrer und Begleiter (Kontrolle bei der Abnahme). Ausschank an Wagen nur in Bechern, Abgabe von Spirituosen nur an Volljährige. Glasverbot auf der gesamten Strecke durch Aushang.',
    blocks: [
      H('Alkohol, Jugendschutz und Glas'),
      L(['Für Fahrer und Begleiter gilt ein absolutes Alkoholverbot vor und während des Zuges', 'Der Ausschank an Wagen wird durch den Veranstalter geregelt, Abgabe an Minderjährige ist ausgeschlossen', 'Auf dem Zugweg werden Getränke nur in Bechern oder Kunststoffflaschen abgegeben', 'Glasverbot im Bereich der Strecke und der Aufstellung, Hinweis durch Beschilderung', 'Der Ordnungsdienst achtet auf Einhaltung des Jugendschutzes', 'Bei erkennbarer Alkoholisierung wird ein Teilnehmer aus dem Zug genommen'])
    ] },

  { key: 'um_absperr', dom: 'verkehr', title: 'Absperrung und Zuschauerbereiche', desc: 'Absperrmaterial, Engstellen, Zuschauerlenkung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Absperrgitter an Engstellen und Kurven, Abstand der Zuschauer zum Wagen {{w:umzug.abstand_zuschauer}}. Bei Kindern an der Strecke Kurven besonders sichern.',
    beispiel: 'Hauptstraße: Absperrgitter an der Engstelle (Hausnummer 40) beidseitig, 2 Ordner. Kreuzung Bahnhofstraße: Querverkehr gesperrt durch Sperrfahrzeug und 2 Ordner. Rettungsgasse mindestens 3 m.',
    blocks: [
      H('Absperrung und Zuschauerbereiche'),
      T('Die Strecke wird so abgegrenzt, dass Zuschauer nicht in den Zugweg geraten, der Zug aber gut sichtbar ist. An Engstellen, Kurven und Kreuzungen sind zusätzliche Ordner eingesetzt. Zuschauer werden nicht in Bereiche gelenkt, in denen kein Platz für Rettung bleibt.'),
      TB(['Bereich', 'Maßnahme', 'Material', 'Personal'], [['Strecke allgemein', 'Absperrung nach Bedarf, Zuschauer am Rand', '[Absperrgitter, Flatterband]', '[Zahl] Ordner'], ['Engstelle', 'Zuschauerzahl begrenzen, Absperrung beidseitig', '[Material]', '[Zahl]'], ['Kreuzung', 'Querverkehr gesperrt, Ordner stoppen Zuschauer', '[Material]', '[Zahl]'], ['Aufstellung', 'Abgrenzung gegen Zuschauer', '[Material]', '[Zahl]'], ['Zugende', 'Zügige Auflösung, kein Gegenstrom', '[Material]', '[Zahl]']]),
      L(['Mindestbreite der Fahrbahn für Zug und Rettung: [m]', 'Rettungsgassen sind freizuhalten', 'Ausgänge aus Zuschauerbereichen bleiben frei'])
    ] },

  { key: 'um_ueberfahrt', dom: 'verkehr', title: 'Schutz vor Überfahrtaten am Umzug', desc: 'Zufahrtsstellen, Sperrfahrzeuge, Querstraßen, Aufgabenverteilung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    when: a => a.um_ueber,
    hilfe: 'Jede Querstraße und Zufahrt auf die Strecke einzeln erfassen. Das Sperrfahrzeug gilt nur als Sperre, wenn es nachweislich ausreichend schwer ist. Für ein tieferes Konzept die Bausteine zu Sicherungsgraden, Zufahrtsschutzpunkten und Schutzsystemen ergänzen.',
    beispiel: 'Querstraße 1: Sperrfahrzeug 18 t quer, Fahrer in Bereitschaft. Querstraße 2: mobile Barriere mit Prüfnachweis, 2 Ordner. Rettungspunkt: schnell zu öffnende Sperre, Schlüssel bei der Zugleitung.',
    blocks: [
      H('Schutz vor Überfahrten'),
      T('Ein Umzug zieht viele Menschen auf einer Fahrbahn zusammen. Alle Querstraßen und Zufahrten, über die ein Fahrzeug auf die Strecke oder in den Zuschauerbereich gelangen kann, werden gesichert. Die Absicherung verhindert versehentliche und gezielte Einfahrten und lässt zugleich Rettungswege offen.'),
      TB(['Zufahrt', 'Sicherung', 'Fahrzeug / Mittel', 'Verantwortlich'], [['[Querstraße 1]', 'Sperrfahrzeug quer, besetzt', '[Fahrzeug, Gewicht]', '[Name]'], ['[Querstraße 2]', 'Absperrung mit Barrieren, Ordner', '[Material]', '[Name]'], ['[Einmündung 3]', '[Sperre]', '[Mittel]', '[Name]'], ['Rettungspunkt', 'Sperre schnell zu öffnen, Schlüssel bei Zugleitung', '[Mittel]', '[Name]']]),
      L(['Sperrfahrzeuge sind schwer und stehen quer; Motor läuft, Fahrer nicht im Fahrzeug außerhalb der Sperrzeit', 'Alle Sperren werden vor dem Zug in Stellung gebracht und nach dem Zug zurückgebaut', 'Funkverbindung zwischen Zugleitung und allen Sperrposten', 'Jede Sperre ist im Plan nummeriert und in der Ansprechpartnerliste benannt', 'Zusätzliche Sicherung durch Barrieren, wo ein Sperrfahrzeug nicht möglich ist']),
      N('Für ein vertieftes Schutzkonzept (Sicherungsgrad, Schutzsysteme) können die Bausteine aus „Zufahrtsschutz“ ergänzt werden.')
    ] },

  { key: 'um_rettung', dom: 'verkehr', title: 'Rettungswege und Sanitätsdienst', desc: 'Rettungspunkte, Querungen, Standorte, Halt des Zuges',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Rettungspunkte mit der Feuerwehr festlegen, im Plan nummerieren und am Zug kennzeichnen. Zugstopp ist ein klar abgesprochenes Zeichen mit Vorrang vor allen Meldungen.',
    beispiel: 'Rettungspunkte: RP1 am Festplatz, RP2 an der Kreuzung Bahnhofstraße, RP3 am Marktplatz. Sanitätsstation am Marktplatz (2 Sanitäter, 1 Notarzt auf Abruf), Sanitätsfahrzeug am Zugende.',
    blocks: [
      H('Rettungswege und Sanitätsdienst'),
      T('Entlang der Strecke sind Rettungspunkte festgelegt, an denen Rettungsfahrzeuge die Strecke erreichen. Die Querungslücken im Zug ermöglichen, dass Einsatzkräfte die Strecke queren. Ein Sanitätsdienst ist am Zugweg und am Zugende eingesetzt.'),
      TB(['Standort', 'Aufgabe', 'Ausstattung'], [['[Rettungspunkt 1]', 'Zufahrt Rettungsdienst, Treffpunkt', 'Fahrzeug, Funk'], ['[Sanitätsstation]', 'Erste Hilfe, Behandlung', '[Zelt, Personal]'], ['[Rettungspunkt 2]', 'Zufahrt Feuerwehr', '[Fahrzeug]']]),
      T('Zugstopp: Auf Anweisung der Zugleitung oder der Einsatzleitung hält der Zug an. Das Signal wird per Funk und mit Zeichen bis zum Ende weitergegeben. Wagen stoppen sofort und bleiben stehen, bis die Zugleitung freigibt.'),
      { type: 'image', file: '', caption: '[Plan mit Rettungspunkten und Sanitätsstationen einfügen]', size: 'full' }
    ] },

  { key: 'um_funk', dom: 'verkehr', title: 'Kommunikation und Zugstopp-Verfahren', desc: 'Funk, Meldewege, Ansprechpartner, Signal Zug halt',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Nummern und Funkkanäle der Zugleitung, Sperrposten und Sanitäter in einer Liste, die alle Beteiligten vor dem Start erhalten. Notruf 112 und 110 stehen immer in der Liste.',
    beispiel: 'Zugleiter Max Muster, Funkkanal 1, Telefon 0170 0000000. Zugstopp wird auf Kanal 1 durchgegeben und von jedem Wagen wiederholt. Sanitätsdienst Kanal 2.',
    blocks: [
      H('Kommunikation'),
      T('Die Zugleitung ist über Funk oder Telefon mit Zugordnern, Sperrposten, Sanitätsdienst, Polizei und Feuerwehr verbunden. Alle Beteiligten kennen die Nummer der Zugleitung. Das Signal „Zug halt“ hat Vorrang vor allen anderen Meldungen.'),
      TB(['Funktion', 'Name', 'Telefon', 'Funkkanal'], [['Zugleiter', '[Name]', '[Nummer]', '[Kanal]'], ['Stellvertretung', '[Name]', '[Nummer]', '[Kanal]'], ['Sanitätsdienst', '[Name]', '[Nummer]', '[Kanal]'], ['Ordnungsdienst', '[Name]', '[Nummer]', '[Kanal]'], ['Polizei', '[Dienststelle]', '[Nummer]', '–'], ['Feuerwehr', '[Name]', '[Nummer]', '–'], ['Ordnungsamt', '[Name]', '[Nummer]', '–'], ['Notruf', 'Feuerwehr und Rettung', '112', '–'], ['Notruf', 'Polizei', '110', '–']])
    ] },

  { key: 'um_szen', dom: 'verkehr', title: 'Zwischenfälle beim Umzug', desc: 'Wagenpanne, Unfall am Wagen, Verletzte, Panik, Kind vermisst',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Pro Zwischenfall Sofortmaßnahme und zuständige Person festlegen. Vor dem Start mit Zugleitung, Sanitätsdienst und Polizei durchsprechen.',
    beispiel: 'Wagen bleibt liegen: Zug hinter dem Wagen hält, Sperrposten sichern, Abschleppdienst Müller (Rufnummer im Plan) bringt den Wagen aus dem Zugweg. Zugleitung entscheidet über Fortsetzung.',
    blocks: [
      H('Zwischenfälle'),
      TB(['Zwischenfall', 'Sofortmaßnahme', 'Zuständig'], [['Wagen bleibt liegen', 'Zug hinter dem Wagen halten, Strecke sichern, Wagen abschleppen oder umfahren', 'Zugleitung'], ['Person gerät unter einen Wagen', 'Zugstopp per Funk, Rettungsdienst über 112, Wagen nicht bewegen, Unfallstelle absperren', 'Wagenbegleiter, Zugleitung'], ['Fahrzeug fährt in die Strecke', 'Zugstopp, Notruf 110/112, Personen aus Gefahrenbereich leiten, Meldung an Einsatzleitung', 'Sperrposten, Zugleitung'], ['Medizinischer Notfall', 'Sanitäter rufen, Rettungsweg freihalten, Zug bei Bedarf anhalten', 'Sanitätsdienst'], ['Panik oder Gedränge', 'Zugstopp, Durchsagen, Zuschauer lenken, Rettungsgasse öffnen', 'Zugleitung, Ordnungsdienst'], ['Kind oder Person vermisst', 'Sammelpunkt, Meldung an Ordner, Durchsage, Polizei verständigen', 'Ordnungsdienst'], ['Feuer am Wagen', 'Zugstopp, Löschversuch mit Feuerlöscher, Notruf 112, Personen vom Wagen', 'Wagenbegleiter']])
    ] },

  { key: 'um_reinigung', dom: 'verkehr', title: 'Müll, Toiletten und Straßenreinigung', desc: 'Abfall, Wurfmaterial, Sanitäranlagen, Reinigung nach dem Zug',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Mit Bauhof oder Reinigungsdienst Zeitpunkt der Reinigung nach dem Zugende vereinbaren, die Sperrung erst nach Reinigung aufheben.',
    beispiel: 'Abfallbehälter alle 100 m an der Strecke, 2 mobile Toiletten am Festplatz. Reinigung durch den Bauhof ab 16:30 Uhr, Aufhebung der Sperrung gegen 18:00 Uhr nach Abnahme durch das Ordnungsamt.',
    blocks: [
      H('Müll, Toiletten und Reinigung'),
      L(['Abfallbehälter entlang der Strecke und an Aufstellung und Zugende', 'Sanitäranlagen an [Orte], mobile Toiletten bei Bedarf', 'Reinigung der Strecke unmittelbar nach dem Zug durch [Bauhof / Dienstleister]', 'Verbot von Glas verringert Scherben, Wurfmaterial wird eingesammelt', 'Sperrung wird erst nach Reinigung und Rückbau der Absperrungen aufgehoben'])
    ] },

  { key: 'um_teilnahme', dom: 'verkehr', title: 'Teilnahmebedingungen für Gruppen und Wagen', desc: 'Merkblatt mit Bestätigung der Teilnehmer',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Das Merkblatt mit den Teilnahmebedingungen vor der Anmeldung an alle Gruppen schicken und die unterschriebene Bestätigung vor dem Start einsammeln.',
    beispiel: 'Die Teilnahmebedingungen werden mit der Anmeldebestätigung verschickt. Die unterschriebene Bestätigung (Wagen 7, Herr Muster) liegt der Zugleitung am 14.02. um 12:30 Uhr vor.',
    blocks: [
      H('Teilnahmebedingungen'),
      L(['Anmeldung mit Angaben zu Fahrzeug, Fahrer, Aufbauten und Begleitern bis [Datum]', 'Abnahme des Wagens am Aufstellplatz vor dem Start; ohne Abnahme keine Teilnahme', 'Weisungen von Zugleitung, Ordnern, Polizei und Rettungskräften sind zu befolgen', 'Alkoholverbot für Fahrer und Begleiter', 'Verteilung von Wurfmaterial nach den Regeln des Veranstalters', 'Zugreihenfolge und Abstände einhalten, nicht überholen', 'Für Schäden haftet der Teilnehmer, ein Versicherungsnachweis ist vorzulegen']),
      T('Hiermit bestätigen wir die Teilnahmebedingungen und dass unser Wagen, die Besatzung und die Begleiter den Anforderungen entsprechen.'),
      K([['Gruppe / Wagen', '[Name]'], ['Verantwortlicher', '[Name]'], ['Telefon', '[Nummer]'], ['Datum, Unterschrift', '']])
    ] },

  { key: 'um_abnahme', dom: 'verkehr', title: 'Prüfliste Zugabnahme', desc: 'Kontrollpunkte am Aufstellplatz je Wagen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Abnahme am Aufstellplatz vor dem Start, Ergebnis mit Namen der prüfenden Person festhalten. Wagen ohne Abnahme starten nicht.',
    beispiel: 'Wagen 7: Zulassung gültig, Fahrer nüchtern, Geländer 1,10 m, Unterfahrschutz vorhanden, Feuerlöscher geprüft. Ergebnis: zugelassen, geprüft von Frau Muster um 13:10 Uhr.',
    blocks: [
      H('Prüfliste Zugabnahme'),
      T('Die Zugleitung oder ein Beauftragter prüft jeden Wagen vor dem Start. Wagen mit Mängeln werden nicht zugelassen.'),
      C(['Zulassung und Hauptuntersuchung des Fahrzeugs', 'Fahrerlaubnis und Nüchternheit des Fahrers', 'Aufbauhöhe und Breite eingehalten', 'Absturzsicherung und Geländer vorhanden', 'Unterfahrschutz an Rädern und Achsen', 'Feuerlöscher am Wagen, geprüft', 'Elektrik und Generator sicher', 'Anzahl der Begleiter vollständig, Warnwesten', 'Personenzahl auf dem Wagen im zulässigen Rahmen', 'Wurfmaterial ungefährlich', 'Versicherungsnachweis liegt vor']),
      K([['Wagen / Gruppe', '[Name]'], ['Geprüft durch', '[Name]'], ['Ergebnis', '[zugelassen / Nachbesserung]']])
    ] },

  { key: 'sk_dimice', dom: 'verkehr', title: 'Crowd Management mit DIM-ICE-Matrix', desc: 'Design, Information, Management je Phase',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_1_abs_2', 'q_praxis_still_u_a', 'q_praxiswert'],
    hilfe: 'Personendichte: {{w:crowd.dichte_kurz}}.\nEinlass: {{w:crowd.einlass_kurz}}.',
    beispiel: 'Hauptbühne 20:00 Uhr: Einlassfläche vor Bühne entlastet (Design), Anzeigen für Bereichsstände (Information), Ordner an den Zugängen mit Zählung, Zulaufstopp bei vier Personen/m² durch die Einsatzleitung (Management).',
    blocks: [
      H('Crowd Management'),
      T('Crowd Management plant Bewegung und Aufenthalt von Menschenmengen vorbeugend: Geländeplanung, maximale Besucherzahl, erwartetes Verhalten, An- und Abreise, Einlass und Rettungswege. Viele Planungen scheitern an falschen Annahmen über Gelände und Bewegungsmuster. Deshalb werden Besuchergruppen und ihre Wege über den Tag dargestellt. Stauungen sowie Kreuzungs- und Gegenverkehr sind zu vermeiden.'),
      T('Die DIM-ICE-Matrix ordnet Maßnahmen nach Gestaltung (Design), Information und Management in den Phasen Anreise und Einlass, Aufenthalt sowie Auslass und Abreise. Sie wird für den Normalbetrieb und für Notfälle erstellt, Felder können nach Risiko farbig markiert werden.'),
      TB(['Normalbetrieb', 'Anreise / Einlass', 'Aufenthalt', 'Auslass / Abreise'], [['Design (Gelände, Wege)', '[Maßnahmen]', '[Maßnahmen]', '[Maßnahmen]'], ['Information (Schilder, Durchsagen)', '[Maßnahmen]', '[Maßnahmen]', '[Maßnahmen]'], ['Management (Personal, Steuerung)', '[Maßnahmen]', '[Maßnahmen]', '[Maßnahmen]']]),
      TB(['Notfall', 'Anreise / Einlass', 'Aufenthalt', 'Auslass / Abreise'], [['Design', '[Maßnahmen]', '[Maßnahmen]', '[Maßnahmen]'], ['Information', '[Maßnahmen]', '[Maßnahmen]', '[Maßnahmen]'], ['Management', '[Maßnahmen]', '[Maßnahmen]', '[Maßnahmen]']]),
      K([['Faustwert Platzbedarf stehend', '0,5 m² je Person (2 Personen je m²) auf der Nettofläche ohne Wege, Aufbauten und Sicherheitsbereiche'], ['Maximale Ticketzahl', '[Berechnung]']]),
      N('Die Methode empfiehlt auch der Leitfaden BaSiGo (Bausteine für die Sicherheit von Großveranstaltungen).')
    ] }
];
