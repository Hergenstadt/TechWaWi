'use strict';
// Bausteine der Domäne „Risikoanalyse“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'ra_kontext', dom: 'risiko', title: 'Risikoanalyse: Vorgehen und Kontext', desc: 'Prozess, Anwendungsbereich, Kriterien',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Legen Sie zuerst fest, was betrachtet wird (Fläche, Zeitraum, Szenarien) und wer beteiligt ist. Beziehen Sie Polizei, Feuerwehr, Rettungsdienst und Behörde früh ein, sie kennen die Gefährdungslage vor Ort. Die Risikokriterien sind die Klassen und die Matrix in den folgenden Bausteinen.',
    beispiel: 'Betrachtungsgegenstand Stadtfest Musterstadt am 12.07., Marktplatz mit Zufahrten Nord und Süd, Betrachtungszeitraum Aufbau ab 06:00 Uhr bis Abbau am Folgetag 12:00 Uhr, Beteiligte Ordnungsamt, Polizeirevier, Feuerwehr, DRK.',
    blocks: [
      H('Risikoanalyse'),
      T('Die Risikobeurteilung folgt dem Prozess der DIN ISO 31000 in drei Phasen: Risikoidentifikation, Risikoanalyse und Risikobewertung. Sie wird begleitet von Kommunikation und Beratung sowie von Überwachung und Überprüfung. Anschließend werden Maßnahmen zur Risikobehandlung festgelegt.'),
      H('Anwendungsbereich und Kontext', 2),
      K([['Betrachtungsgegenstand', '{{projekt}}, {{datum}}'], ['Ort / Gebiet', '[Veranstaltungsfläche, Zufahrten, Umfeld]'], ['Beteiligte', '[Veranstalter, Behörde, Polizei, Feuerwehr, Rettungsdienst, Fachplaner]'], ['Betrachtungszeitraum', '[Aufbau bis Abbau]'], ['Grundlagen', 'Programm, Lageplan, Besucherzahlen, Erfahrungen, Gefährdungslage der Polizei'], ['Risikokriterien', 'Schadensausmaß und Eintrittswahrscheinlichkeit nach den Tabellen unten']])
    ] },

  { key: 'ra_analyse', dom: 'risiko', title: 'Schadensausmaß und Eintrittswahrscheinlichkeit', desc: 'Klassen für die Bewertung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_spec_91414_2'],
    hilfe: 'Stufen Sie Schadensausmaß und Wahrscheinlichkeit je Gefährdung ein und lesen Sie in der Risikomatrix die Risikostufe ab. Notieren Sie die Begründung in einem Satz, z. B. Erfahrungen aus Vorjahren, Lagebild der Polizei, Lage der Zufahrten.\nZum Schadensausmaß zählen auch Sachschäden, Imageschäden und das Sicherheitsgefühl. Die Klassen unten orientieren sich am Personenschaden, der die Einstufung bestimmt.',
    beispiel: 'Gedränge am Haupteingang bei Programmstart: Schadensausmaß 3 (leichte und schwere Personenschäden), Wahrscheinlichkeit 3 (durchaus möglich, enge Zugänge). Begründung: Vorjahr mit Rückstau bis zur Straße.',
    blocks: [
      T('Für jede Gefährdung werden Schadensausmaß und Eintrittswahrscheinlichkeit nach folgenden Klassen eingeschätzt. Die Einstufung ist eine begründete Einschätzung und wird mit der Polizei abgestimmt.'),
      H('Schadensausmaß', 2),
      TB(['Klasse', 'Bezeichnung', 'Beispiel Personenschäden'], [['1', 'gering', 'leichte Personenschäden'], ['2', 'mittel', 'schwere Personenschäden'], ['3', 'hoch', 'leichte und schwere Personenschäden und Todesfälle'], ['4', 'sehr hoch', 'hohe Anzahl von Personenschäden und Todesfällen'], ['5', 'katastrophal', 'nicht abschätzbare Anzahl von Personenschäden und Todesfällen']]),
      H('Eintrittswahrscheinlichkeit', 2),
      TB(['Klasse', 'Bezeichnung', 'Beschreibung'], [['1', 'sehr unwahrscheinlich', 'praktisch unmöglich'], ['2', 'unwahrscheinlich', 'vorstellbar'], ['3', 'wahrscheinlich', 'durchaus möglich'], ['4', 'erhöht wahrscheinlich', 'zu erwarten'], ['5', 'sehr wahrscheinlich', 'fast gewiss']])
    ] },

  { key: 'ra_bewertung', dom: 'risiko', title: 'Risikobewertung und Risikomatrix', desc: 'Allgemeine Matrix mit Risikostufen gering bis sehr hoch',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_spec_91414_2', 'q_praxis'],
    hilfe: 'Risikozahl = Schadensausmaß (1 bis 5) mal Wahrscheinlichkeit (1 bis 5). Einteilung: {{w:risiko.stufen_5x5}}.\nBei Schadensausmaß 5 wird auch bei Wahrscheinlichkeit 1 geprüft, ob zumutbare Maßnahmen möglich sind. Im Zweifel die höhere Klasse wählen und in einem Satz begründen.\nDie Matrix gilt für alle Gefährdungen. Sicherungsgrade (SG0 bis SG4) gehören nur zum Zufahrtsschutz und werden dort eigenständig bestimmt.',
    beispiel: 'Gewitter am Nachmittag: Schadensausmaß 4, Wahrscheinlichkeit 3, Risikozahl 12, Stufe hoch. Nach den Maßnahmen (Wetterbeobachtung, Räumungsplan, Windlimit laut Statik) Wahrscheinlichkeit 2, Risikozahl 8, Stufe mittel.',
    blocks: [
      H('Risikobewertung', 2),
      T('Aus Schadensausmaß und Eintrittswahrscheinlichkeit ergibt sich in der Risikomatrix die Risikostufe. Die Zeilen zeigen das Schadensausmaß (1 bis 5), die Spalten die Eintrittswahrscheinlichkeit (1 bis 5) nach den Tabellen oben. Das Risiko ist umso höher, je weiter rechts oben das Ergebnis liegt.'),
      { type: 'matrix', cols: ['Schaden / Wahrsch.', '1', '2', '3', '4', '5'], rows: [['5 katastrophal', 'mittel', 'hoch', 'hoch', 'sehr hoch', 'sehr hoch'], ['4 sehr hoch', 'gering', 'mittel', 'hoch', 'sehr hoch', 'sehr hoch'], ['3 hoch', 'gering', 'mittel', 'mittel', 'hoch', 'hoch'], ['2 mittel', 'gering', 'gering', 'mittel', 'mittel', 'hoch'], ['1 gering', 'gering', 'gering', 'gering', 'gering', 'mittel']], fills: { '0.1': 'y', '0.2': 'o', '0.3': 'o', '0.4': 'r', '0.5': 'r', '1.1': 'g', '1.2': 'y', '1.3': 'o', '1.4': 'r', '1.5': 'r', '2.1': 'g', '2.2': 'y', '2.3': 'y', '2.4': 'o', '2.5': 'o', '3.1': 'g', '3.2': 'g', '3.3': 'y', '3.4': 'y', '3.5': 'o', '4.1': 'g', '4.2': 'g', '4.3': 'g', '4.4': 'g', '4.5': 'y' }, marks: [] },
      TB(['Risikostufe', 'Risikozahl', 'Bedeutung', 'Handlungsbedarf'], [['gering', '1 bis 4', 'hinnehmbar', 'Beobachten, übliche Vorkehrungen genügen'], ['mittel', '5 bis 9', 'Maßnahmen nötig', 'Maßnahmen mit Verantwortlichen und Fristen festlegen, Restrisiko begründen'], ['hoch', '10 bis 15', 'nicht ohne weitere Maßnahmen hinnehmbar', 'Maßnahmen vor Beginn umsetzen, mit Behörden und Einsatzkräften abstimmen'], ['sehr hoch', '16 bis 25', 'nicht hinnehmbar', 'Konzept, Fläche oder Programm ändern, Absage oder Verlegung prüfen']]),
      N('Die Matrix ist ein Vorschlag. Behörden können eigene Matrizen vorgeben, dann gilt deren Zuordnung. Die Einstufung wird begründet und mit den Beteiligten abgestimmt.'),
      N('Sicherungsgrade (SG0 bis SG4) des Zufahrtsschutzes sind ein eigenes Verfahren nach DIN SPEC 91414-2 und werden im Zufahrtsschutzkonzept bestimmt. Sie dürfen nicht mit der Risikostufe gleichgesetzt werden.', 'warn'),
      H('Ergebnis der Bewertung', 2),
      TB(['Gefährdung', 'Schadensausmaß (1-5)', 'Wahrscheinlichkeit (1-5)', 'Risikozahl', 'Risikostufe'], [['Überfahrt vorsätzlich', '[1-5]', '[1-5]', '[Zahl]', '[Stufe]'], ['Überfahrt unabsichtlich', '[1-5]', '[1-5]', '[Zahl]', '[Stufe]'], ['Gedränge', '[1-5]', '[1-5]', '[Zahl]', '[Stufe]'], ['Brand, Explosion', '[1-5]', '[1-5]', '[Zahl]', '[Stufe]'], ['Unwetter', '[1-5]', '[1-5]', '[Zahl]', '[Stufe]']])
    ] },

  { key: 'ra_behandlung', dom: 'risiko', title: 'Risikobehandlung und Überwachung', desc: 'Maßnahmen, Restrisiko, Überprüfung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Senken Sie das Restrisiko so weit, wie es vernünftigerweise praktikabel ist (ALARP, as low as reasonably practicable). Jede Maßnahme erhält eine verantwortliche Person und eine Frist. Prüfen Sie die Wirksamkeit nach der Veranstaltung.\nRestrisiken der Stufe hoch oder sehr hoch sind nicht hinnehmbar, dort sind weitere Maßnahmen oder Änderungen am Konzept nötig.',
    beispiel: 'Gefährdung Gedränge Haupteingang: Maßnahme zweite Einlassspur und Wellenbrecher bis 10.07., verantwortlich Ordnungsdienstleiter, Restrisiko mittel, bewusst getragen mit Zulaufstopp als Notmaßnahme.',
    blocks: [
      H('Risikobehandlung', 2),
      T('Für Risiken, die nicht hinnehmbar sind, werden Maßnahmen festgelegt: vermeiden, vermindern, verlagern oder bewusst tragen. Verbleibende Restrisiken werden benannt.'),
      TB(['Gefährdung', 'Maßnahme', 'Verantwortlich, Frist', 'Restrisiko'], [['[Gefährdung]', '[Maßnahme]', '[Name, Datum]', '[gering / mittel / hoch]'], ['[Gefährdung]', '[Maßnahme]', '[Name, Datum]', '[gering / mittel / hoch]']]),
      K([['Akzeptanz der Restrisiken durch', '[Name, Funktion]']]),
      H('Kommunikation, Überwachung und Überprüfung', 2),
      L(['Das Ergebnis wird mit Polizei, Feuerwehr, Rettungsdienst und Behörde besprochen und dokumentiert.', 'Die Risikobeurteilung wird bei veränderter Lage, nach der Veranstaltung und mindestens jährlich überprüft.', 'Erkenntnisse aus Einsätzen und Beinaheunfällen fließen in die nächste Fassung ein.'])
    ] },

  { key: 'vs_gefpot', dom: 'risiko', title: 'Erhöhtes Gefährdungspotenzial prüfen', desc: 'Kriterien für Gefährdung, Brandgefahr, Brandbekämpfung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_vasi_ri_laut_text', 'q_landesrettungsdienstgesetze'],
    hilfe: 'Ein einziges zutreffendes Kriterium genügt für erhöhtes Gefährdungspotenzial. Zur Einwohnerzahl: Maßgeblich ist, ob die Besucherzahl über einem Drittel der Einwohner liegt ({{w:schwelle.gefpot_einwohner}}). Tragen Sie bei „ja“ immer eine kurze Begründung in die Spalte Anmerkung ein.',
    beispiel: 'Kriterium „Gefährdung durch Wetter“: ja, Open Air im Juli, Gewitter möglich. Kriterium „Besucherzahl über ein Drittel der Einwohner“: nein, 3.000 Besucher bei 25.000 Einwohnern.',
    blocks: [
      H('Gefährdungspotenzial der Veranstaltung'),
      T('Ein erhöhtes Gefährdungspotenzial liegt vor, wenn mindestens eines der folgenden Kriterien zutrifft. Die Einschätzung bestimmt, wie umfangreich Sicherheitskonzept, Ordnungsdienst und Abstimmung mit den Behörden ausfallen.'),
      TB(['Kriterium', 'Trifft zu', 'Anmerkung'], [['Hohe Personendichte auf dem Gelände oder auf Zu- und Abgangswegen erwartet', '[ja / nein]', ''], ['Besondere Konflikte nach Erfahrung oder Erkenntnissen der Behörden zu erwarten', '[ja / nein]', ''], ['Gestaltung oder Inhalt weckt besondere Begehrlichkeiten (z. B. knappe Eintrittskarten, Gratisaktionen)', '[ja / nein]', ''], ['Gelände mit Mängeln bei Lage, Beschaffenheit oder Erschließung', '[ja / nein]', ''], ['Außergewöhnlich umfangreiche Aufbauten und Anlagen', '[ja / nein]', ''], ['Gefährdung durch Wetter nicht auszuschließen (Gewitter, Sturm, Hitze, Kälte, Glatteis)', '[ja / nein]', ''], ['Gleichzeitig weitere Veranstaltungen im Einflussbereich', '[ja / nein]', ''], ['Besucherzahl übersteigt ein Drittel der Einwohnerzahl der Kommune', '[ja / nein]', ''], ['Teilnahme besonders gefährdeter Personen (Schutzstufe der Polizei)', '[ja / nein]', '']]),
      H('Erhöhte Brandgefahr und erschwerte Brandbekämpfung', 2),
      L(['Erhöhte Brandgefahr bei offenem Feuer (auch zum Kochen und Warmhalten), brennbaren Flüssigkeiten und Gasen, Pyrotechnik, Showlasern der Klasse 4 oder umfangreichen Brandlasten, die nicht mindestens schwer entflammbar sind.', 'Erschwerte Brandbekämpfung bei unübersichtlichen Aufbauten, unzureichender Löschwasserversorgung, schwieriger Zuwegung, Explosionsgefahr durch Druckbehälter oder Gase und wenn die Hilfsfrist der Feuerwehr voraussichtlich nicht eingehalten wird.']),
      K([['Ergebnis', '[erhöhtes Gefährdungspotenzial: ja / nein; erhöhte Brandgefahr: ja / nein]']])
    ] },

  { key: 'vs_risiken', dom: 'risiko', title: 'Zu bewertende Risikofelder', desc: 'Neun Felder der Gefährdungsanalyse mit Bewertung vorher und nachher',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_vasi_ri_laut_text'],
    hilfe: 'Gehen Sie jedes Feld durch, auch wenn es „nicht relevant“ ist (kurz begründen). Bewerten Sie das Risiko vor den Maßnahmen und danach: Risikozahl = Schadensausmaß mal Wahrscheinlichkeit, Stufe aus der Risikomatrix. Das Risiko nach den Maßnahmen soll mindestens eine Stufe niedriger liegen.\nQuellen für die Identifikation: Ortsbegehung, Erfahrungen aus Vorjahren, Hinweise der Polizei, Programm und Besucherstruktur.',
    beispiel: 'Natur und Wetter: Gewitter am Nachmittag. Vorher 4 × 3 = 12 hoch. Maßnahmen: DWD-Warnungen durch [Name] beobachtet, Räumungsplan, Windlimit laut Statik, Durchsagen D2 bis D4. Nachher 4 × 2 = 8 mittel. Zuständig: Veranstaltungsleitung, bis 10.07.',
    blocks: [
      H('Risikofelder'),
      T('Im Sicherheitskonzept werden mindestens die folgenden Felder bewertet. Zuerst werden die möglichen Gefährdungen erfasst, ohne sie zu bewerten, dann wird jede nach Schadensausmaß und Wahrscheinlichkeit eingestuft, jeweils vor und nach den Maßnahmen. Für jede Gefährdung werden Maßnahmen zum Schutz von Personen und der öffentlichen Sicherheit festgelegt.'),
      TB(['Risikofeld und Gefährdung', 'Risiko vorher (S × W = Stufe)', 'Maßnahmen', 'Zuständig, Frist', 'Risiko nachher'], [['Brand und Explosion: offenes Feuer, Gas, Pyrotechnik, Dekoration', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Darbietung und Besucherstruktur: viele Kinder, ältere oder bewegungseingeschränkte Gäste', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Räumliche Anlage: schwierige Zuwegung, Fluchtwegsituation', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Fehlverhalten des Publikums: Störer, Aggression, Überfüllung und Gedränge, Alkohol, Personendruck', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Angriff und Bedrohung: Bombendrohung, Hacking, Datendiebstahl, Attentat, verbotene Gegenstände, vorsätzliche Überfahrt', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Infrastruktur: Ausfall von Strom, Wasser, ÖPNV', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Technik und Unfälle: Einsturz oder Absturz technischer Einrichtungen', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Natur und Wetter: Gewitter, Sturm, Hitze', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['Einwirkungen von außen: Störfallbetriebe in der Nähe, unabsichtliche Überfahrt (Fahrfehler, medizinischer Notfall, Anlieferverkehr)', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]'], ['[weitere Gefährdung]', '[S × W = Stufe]', '[Maßnahmen]', '[Name, Datum]', '[S × W = Stufe]']])
    ] },

  { key: 'sk_terror', dom: 'risiko', title: 'Sicherheitsmaßnahmen und Erlebnis', desc: 'Terrorwahrnehmung, Maß der Maßnahmen, gestaltete Sperren',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_dugrillon_2024'],
    hilfe: 'Wählen Sie Maßnahmen nach Größe, Ort und Publikum und begründen Sie, warum jede nötig ist. Für gestaltete Zufahrtssperren (Pflanzkübel, Sitzelemente) gelten dieselben Wirkungsanforderungen wie für technische Sperren, sie müssen vom Konzept erfasst sein.',
    beispiel: 'Stadtfest mit 3.000 Besuchern: Taschenkontrolle nur an den zwei Hauptzugängen, Zufahrtsschutz durch verankerte Pflanzkübel mit Sitzfläche, Ordnungskräfte in Warnwesten statt schwerer Ausrüstung, gut sichtbare Sanitätsstelle.',
    blocks: [
      H('Sicherheit sichtbar, aber nicht bedrückend'),
      T('Gäste fürchten auf Veranstaltungen vor allem Diebstahl, Gedränge und Gewalt. Terror wird als geringeres, aber reales Risiko wahrgenommen, bei Weihnachtsmärkten, politischen und religiösen Veranstaltungen deutlich stärker. Frauen haben mehr Angst als Männer. Die meisten lassen sich davon nicht abhalten, erwarten aber ein unbeschwertes Erlebnis.'),
      L(['Taschen- und Personenkontrollen sowie Zufahrtssperren werden als hilfreich bewertet. In der Befragung (n = 153) wurden Zufahrtssperren aber signifikant weniger wichtig eingestuft als Personen- und Taschenkontrollen.', 'Auf offenen Stadtfesten sind Taschenkontrollen oft nicht umsetzbar; in Bayern werden sie teils als Auflage verlangt. Vorab mit der Behörde klären.', 'Zu viele oder martialisch wirkende Maßnahmen, etwa sehr präsente schwer bewaffnete Kräfte, können Unsicherheit auslösen und das Erlebnis mindern.', 'Maßnahmen deshalb nach Größe, Ort und Publikum auswählen und auf ihre Notwendigkeit prüfen.', 'Zufahrtsschutz möglichst gestalterisch einbinden, etwa durch massive Pflanzkübel, Sitzelemente oder Skulpturen.', 'Notausgangsschilder und gut sichtbare Sanitätsstellen tragen auch zum Sicherheitsgefühl bei.'])
    ] },

  { key: 'sk_eskalation', dom: 'risiko', title: 'Eskalationsstufen und Entscheidungswege', desc: 'Von der Störung bis zum Abbruch, Test-Event, Puffer',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_dugrillon_2024'],
    hilfe: 'Für jede Stufe festlegen, wer entscheidet, wen er informiert und welche Durchsage folgt. Behörden sprechen Abbruchempfehlungen ungern schriftlich aus, also die Entscheidungsbefugnis im Konzept eindeutig dem Veranstalter oder der Einsatzleitung zuweisen.',
    blocks: [
      H('Eskalationsstufen'),
      TB(['Stufe', 'Beispiel', 'Entscheidet', 'Maßnahme'], [['1 Störung', 'Kleiner Vorfall, Wartezeit am Einlass', '[Name]', 'Beobachten, Personal verstärken'], ['2 Gefährdung', 'Dichte steigt, Unwetter naht', '[Name]', 'Einlass anhalten, Durchsage, Krisenstab alarmieren'], ['3 Unterbrechung', 'Gefahr im Gelände', '[Name]', 'Programm unterbrechen, Schutzräume öffnen'], ['4 Räumung oder Abbruch', 'Akute Gefahr', '[Name]', 'Räumungskonzept auslösen']]),
      L(['Zu viele Einzelmaßnahmen können das Personal verunsichern. Lieber wenige klar geregelte Stufen als viele Sonderfälle.', 'Test-Event oder Probelauf vor dem Festival, um Abläufe und Funk zu prüfen.', 'Weniger Tickets verkaufen als genehmigt, damit ein Puffer für Besucherspitzen bleibt.', 'Eingang und Ausgang möglichst weit auseinanderlegen und Batterien für Megafone vorhalten.', 'Ein festes Programmende zu einer Uhrzeit lässt alle gleichzeitig abreisen; Abreise zeitlich entzerren und mit dem ÖPNV abstimmen.']),
      N('Die Hinweise stammen aus Interviews mit 9 Veranstaltern (Studienwert, Stichprobe: 9 Veranstalter in NRW und Rheinland-Pfalz, 1.500 bis 600.000 Gäste).')
    ] },

  { key: 'sk_recht_land', dom: 'risiko', title: 'Landesrechtliche Schwellen für Sicherheitskonzepte', desc: 'Rheinland-Pfalz, NRW, Last Mile',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_pog_rp_26', 'q_nrw_orientierungsrahmen'],
    hilfe: 'Immer die aktuelle Fassung des Landesrechts prüfen und die Schwellen mit der Genehmigungsbehörde klären; die Angaben beruhen auf dem Stand der Studie (2024).',
    blocks: [
      H('Landesrecht für Open-Air-Veranstaltungen'),
      T('Außerhalb von Versammlungsstätten richten sich die Anforderungen an das Sicherheitskonzept nach Landesrecht und nach der Genehmigungsbehörde. Die Länder gehen unterschiedlich vor.'),
      TB(['Land', 'Regelung (Stand der Studie)', 'Folge'], [['Rheinland-Pfalz', 'Großveranstaltung nach § 26 POG: ab 15.000 Gästen gleichzeitig oder 30.000 pro Tag', 'Sicherheitskonzept ist Pflicht; ab etwa 1.000 Gästen kann die Behörde eines verlangen und tut das in der Praxis meist'], ['Nordrhein-Westfalen', 'Orientierungsrahmen (2012, zweite Auflage 2021), Einzelfallbetrachtung', 'Ordnungsamt stimmt das Konzept mit den Behörden und Organisationen mit Sicherheitsaufgaben (BOS) ab']]),
      N('Der NRW-Orientierungsrahmen bezieht die "Last Mile" ein, also den Weg zum und vom Gelände. Das Konzept sollte An- und Abreise bis zum Bahnhof oder Parkplatz mitbetrachten.'),
      K([['Zuständige Behörde', '[Name]'], ['Einschlägige Landesregelung', '[Fundstelle]'], ['Einvernehmen der BOS eingeholt am', '[Datum]']])
    ] },

  { key: 'sk_extremismus', dom: 'risiko', title: 'Extremismus, Symbole und Booking-Prüfung', desc: 'Umgang mit rechtsoffenen Acts und verbotenen Zeichen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_wenzel_2024', 'q_festival_wiegand_2026'],
    hilfe: 'Die Studie gibt hier keine eigene Empfehlung; die Vorschläge sind Ableitungen. Rechtliche Einordnung (Strafbarkeit von Kennzeichen) mit Ordnungsamt oder Polizei klären.',
    blocks: [
      H('Extremismus und Symbole'),
      T('In Teilen der Szene gibt es Grauzonen zu rechtsoffenen Acts; Konzerte wurden deshalb schon abgesagt. Gäste nennen wahrgenommene rechte Einstellungen von Besuchern oder Security als Grund, ein Festival zu meiden (Studienwert, Stichprobe: Freitexte aus der Befragung mit 818 Personen).'),
      C(['Booking: Acts und Merch vor Vertragsabschluss prüfen, Umgang mit Zweifelsfällen festlegen', 'Verbotene Kennzeichen und Hausregeln im Kodex benennen', 'Security und Awareness-Team zu Symbolen und Ansprache schulen', 'Meldeweg für Gäste und klare Konsequenzen (Verweis, Hausverbot)', 'Absprache mit Polizei zu Szenelage und Zuständigkeit'])
    ] }
];
