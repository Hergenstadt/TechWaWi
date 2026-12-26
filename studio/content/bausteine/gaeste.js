'use strict';
// Bausteine der Domäne „Gäste und Teilhabe“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'aw_zweck', dom: 'gaeste', title: 'Zweck und Haltung', desc: 'Warum das Konzept, öffentliche Haltung, realistischer Anspruch',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Es gibt keinen Normwert. Wichtig ist eine namentlich benannte Verantwortliche Person mit Entscheidungsbefugnis. Externe Partner (z. B. Initiative Awareness, regionale Fachstellen) früh anfragen, Vorlauf {{w:awareness.vorlauf_partner}}.\nDie Haltung sollte öffentlich sichtbar sein (Website, Programm), damit Gäste und Crew wissen, was gilt.',
    beispiel: 'Verantwortlich für Awareness: Lisa Beispiel, Telefon 0151 0000 000. Externer Partner: regionale Fachstelle für Gewaltprävention, im Januar 2027 angefragt.',
    blocks: [
      H('Zweck und Haltung'),
      T('Grenzüberschreitungen, Diskriminierung und sexualisierte Gewalt kommen überall vor, auch auf {{projekt}}. Sie gehen in der Regel nicht vom Veranstalter aus, er trägt aber Verantwortung für das, was auf seinem Gelände geschieht. Dieses Konzept legt fest, wie wir vorbeugen, wie Betroffene Hilfe bekommen und wie alle Beteiligten zusammenarbeiten.'),
      T('Wir versprechen keinen vollständig diskriminierungsfreien Raum, sondern einen diskriminierungsfreieren Raum mit klaren Anlaufstellen. Diese ehrliche Formulierung vermeidet falsche Erwartungen und macht deutlich, dass alle Gäste, Crews und Artists mitverantwortlich sind.'),
      K([['Veranstaltung', '{{projekt}}'], ['Datum', '{{datum}}'], ['Veranstalter', '{{kunde}}'], ['Verantwortlich für Awareness', '[Name, Telefon]'], ['Externer Partner', '[Awareness-Organisation, falls beauftragt]']]),
      N('Awareness ist Teil des Sicherheitskonzepts und kein Plakat. Ein Konzept, das nur aufgehängt, aber nicht gelebt wird, kann im Ernstfall zu Überforderung führen.', 'warn')
    ] },

  { key: 'aw_prinzipien', dom: 'gaeste', title: 'Grundsätze der Awareness-Arbeit', desc: 'Konsens, Definitionsmacht, Parteilichkeit, kollektive Verantwortung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Die fünf Grundsätze sind Haltung und nicht verhandelbar. Kürzen ist möglich, die Begriffe sollten aber in Schulung und Kommunikation dieselben bleiben. Wird das Konzept ausdrücklich „Awareness“ genannt, müssen diese Grundsätze eingehalten werden.',
    beispiel: 'Definitionsmacht: Wir fragen nicht nach, ob etwas „wirklich so schlimm“ war. Die betroffene Person entscheidet, was als Nächstes passiert.',
    blocks: [
      H('Grundsätze'),
      TB(['Grundsatz', 'Bedeutung für die Praxis'], [['Konsens', 'Jede Handlung zwischen Menschen braucht das Einverständnis aller Beteiligten. Persönliche Grenzen sind individuell. Bekanntheit oder Prominenz ist kein Freibrief, auch gegenüber Artists darf Nein gesagt werden.'], ['Definitionsmacht', 'Die betroffene Person entscheidet, was sie als Grenzüberschreitung erlebt hat. Das Team bewertet und relativiert nicht und spricht nicht von „Opfer“.'], ['Parteilichkeit', 'Das Team steht auf der Seite der betroffenen Person, stabilisiert sie und richtet das weitere Vorgehen nach ihren Wünschen.'], ['Kollektive Verantwortung', 'Gäste, Personal, Security, Gastronomie, Technik und Artists achten gemeinsam aufeinander und wissen, wohin sie Betroffene vermitteln.'], ['Selbstreflexion', 'Veranstalter und Team kennen ihre eigene Rolle, Machtposition und Privilegien und prüfen eigene Strukturen, etwa Booking, Bildsprache oder Teamzusammensetzung.']]),
      T('Werden Maßnahmen ausdrücklich als Awareness bezeichnet, müssen diese Grundsätze eingehalten werden. Entscheidend ist, dass das Konzept wirkt, nicht wie es heißt.')
    ] },

  { key: 'aw_lage', dom: 'gaeste', title: 'Ausgangslage und Bedarf', desc: 'Kennzahlen aus Studien zum Sicherheitsgefühl auf Festivals',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_bauer_naber_studien_zum_festivalmanage'],
    hilfe: 'Die Studienwerte sind Stichproben und keine Grenzwerte. Eigene Zahlen aus den Vorjahren immer zuerst nennen, weil sie die Lage vor Ort zeigen. Studienwerte mit Quelle und Jahr angeben und nicht als Prognose für die eigene Veranstaltung darstellen.',
    beispiel: 'Im Vorjahr suchten 38 Personen den Awareness-Point auf, 9 davon wegen Grenzüberschreitungen. Das Publikum ist überwiegend zwischen 18 und 35 Jahre alt, es wird gecampt.',
    blocks: [
      H('Ausgangslage'),
      T('Befragungen von Festivalgästen zeigen, dass sich die meisten auf Festivals eher sicher fühlen, nachts aber deutlich weniger. Am stärksten senkt die Sorge vor sexueller Belästigung das Sicherheitsgefühl, gefolgt von Gewalt durch Dritte und emotionaler Überforderung oder Panik.'),
      TB(['Befund', 'Studienwert'], [['Frauen, die in fünf Jahren sexuelle Belästigung oder Übergriffe auf Festivals erlebt haben', 'rund 14 % (14,2 %; Männer 2,6 %)'], ['Betroffenheit von Frauen im Vergleich zu Männern', 'mehr als fünfmal so häufig'], ['Gäste, die schon von Awareness-Konzepten gehört haben', 'knapp 69 % (n = 818)'], ['Befragte, die sich mit Awareness-Team sicherer fühlen würden', 'über 90 % (n = 114, Teilnehmende haben sich selbst gemeldet)'], ['Weibliche Festivalgäste mit Übergriffserfahrung in Studien aus England, Finnland und den USA', '30 bis 55 %']]),
      L(['Frauen meiden nachts deutlich häufiger dunkle Bereiche und fremde Personen, gehen seltener allein über das Gelände und meiden manche Festivals ganz.', 'Wer Awareness-Konzepte kennt, fühlt sich auf Festivals sicherer. Ein vorhandenes Konzept allein steigerte das Sicherheitsgefühl in einer weiteren Studie (n = 210) nicht messbar. Entscheidend dürften Sichtbarkeit und Umsetzung sein; das ist eine Deutung, kein Studienergebnis.', 'Diebstahl beunruhigt viele Gäste stark, Schließfächer und Hinweise auf Taschendiebstahl helfen.', 'Sanitärbereiche sind ein Problemfeld: mangelnde Privatsphäre, fehlende eigene Bereiche für Frauen und bekannt gewordene Fälle versteckter Kameras.', 'Das Auftreten von Sicherheitskräften trägt bei manchen Gästen eher zum Unsicherheitsgefühl bei, Schulung und Auswahl sind wichtig.']),
      K([['Eigene Erfahrungen der Vorjahre', '[Anzahl Kontakte Awareness-Team, Art der Anliegen]'], ['Besonderheiten des Publikums', '[Genre, Alter, Camping, Konsumverhalten]']]),
      N('Grundlage: Studien zum Festivalmanagement (Bauer/Naber u. a., IST-Hochschule für Management, utzverlag 2022 bis 2026). Zahlen stammen aus Stichproben und dienen der Einordnung, sie ersetzen keine eigene Erhebung.')
    ] },

  { key: 'aw_kodex', dom: 'gaeste', title: 'Werte- und Verhaltenskodex', desc: 'Regeln, Konsequenzen, Zustimmung über AGB oder Ticket',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Den Kodex in die AGB oder Ticketbedingungen aufnehmen, damit bei einem Verweis vom Gelände eine Grundlage besteht. Den genauen Wortlaut der AGB prüft der Veranstalter selbst oder lässt ihn rechtlich prüfen.',
    beispiel: 'Verankert in den Ticketbedingungen Ziffer 7. Veröffentlicht auf der Website unter „Awareness“, per Aushang an allen Eingängen.',
    blocks: [
      H('Werte- und Verhaltenskodex'),
      T('Der Kodex hält fest, welches Verhalten wir erwarten und was bei Verstößen passiert. Er gilt für Gäste, Crew, Dienstleister und Artists gleichermaßen und wird vor und während der Veranstaltung auf allen Kanälen veröffentlicht.'),
      L(['Wir achten die Grenzen anderer. Ohne Zustimmung keine Berührung, kein Bedrängen, kein Filmen gegen den Willen.', 'Wir dulden keine Diskriminierung, etwa wegen Herkunft, Hautfarbe, Geschlecht, sexueller Orientierung, Religion, Behinderung oder Alter.', 'Wer eine Grenzüberschreitung beobachtet, greift ein, wenn es sicher möglich ist, oder holt Hilfe beim Awareness-Team, an der Bar oder bei der Security.', 'Wer gegen den Kodex verstößt, wird angesprochen. Bei schweren oder wiederholten Verstößen erfolgt der Verweis vom Gelände.', '[Weitere Regeln, z. B. zu Fotos, Oberkörperfreiheit, Konsum]']),
      K([['Verankert in', '[AGB / Ticketbedingungen / Hausordnung]'], ['Veröffentlicht auf', '[Website, App, Social Media, Aushang Einlass]'], ['Stand', '{{datum}}']]),
      N('Kodex klar und ohne Interpretationsspielraum formulieren, in einfacher und diskriminierungssensibler Sprache, möglichst mehrsprachig. Die aktive Zustimmung beim Ticketkauf erhöht die Verbindlichkeit.')
    ] },

  { key: 'aw_team', dom: 'gaeste', title: 'Awareness-Team, Rollen und Befugnisse', desc: 'Struktur, Schichten, Zuständigkeiten, Erkennungsmerkmale',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Es gibt keine gesetzliche Mindeststärke. Orientierung aus der Praxis:\nTeams immer zu zweit. Je Bühne bzw. Hauptbereich ein mobiles Team, Camping zusätzlich nachts. Ab etwa 10.000 Gästen mehr als einen Awareness-Point.\nSchichten mit Pausen planen, Awareness-Arbeit ist emotional belastend.\nErkennbarkeit: einheitliche, auffällige Kleidung, nachts mit Licht (z. B. LED-Armband).',
    beispiel: 'Hauptansprechperson: Lisa Beispiel, Funk Kanal 4. Drei mobile Teams zu je zwei Personen (Bühne, Camping, Sanitär), ein Awareness-Point am Haupteingang, Einsatzzeit 14:00 bis 04:00 Uhr, Erkennungsmerkmal gelbe Weste mit leuchtendem Armband.',
    blocks: [
      H('Awareness-Team'),
      T('Das Team arbeitet hierarchiearm, aber mit klaren Ansprechpersonen. Es ist mobil und gut erkennbar auf dem ganzen Gelände unterwegs, auch auf den Campingflächen. Gearbeitet wird zu zweit, damit sich die Teammitglieder gegenseitig stützen und ablösen können.'),
      TB(['Rolle', 'Name', 'Erreichbarkeit', 'Aufgabe'], [['Hauptansprechperson Awareness', '[Name]', '[Telefon, Funkkanal]', 'Schnittstelle zu Veranstaltungsleitung, Security, Sanität, Polizei'], ['Schichtleitung', '[Name]', '[Funkkanal]', 'Einsatzplanung, Übergaben, Nachsorge im Team'], ['Mobile Teams', '[Anzahl Teams à 2 Personen]', '[Funk]', 'Streifen in festgelegten Bereichen, proaktive Ansprache'], ['Awareness-Point / Safer Space', '[Anzahl Personen]', '[Standort]', 'Betreuung, Gespräche, Weitervermittlung']]),
      K([['Erkennungsmerkmal', '[z. B. farbige Weste, T-Shirt mit Aufdruck, leuchtendes Armband]'], ['Einsatzzeiten', '[von Einlass bis Ende Camping, auch nachts]'], ['Bereiche der Teams', '[Bühnen, Camping, Sanitär, Ein- und Ausgänge]']]),
      H('Befugnisse', 2),
      L(['Das Team darf eigenständig entscheiden, Betroffene vom Ort des Geschehens wegzubringen und Hilfe zu organisieren.', 'Es kann den Verweis einer Person vom Gelände über die Security veranlassen. [Kriterien festlegen]', 'Vorab ist geregelt, wie vorgegangen wird, wenn die gewaltausübende Person zur Crew gehört, eine wichtige Position hat oder Artist ist.', 'Das Team wird nicht zur Strafverfolgung eingesetzt und gibt keine Daten ohne Zustimmung der betroffenen Person weiter.']),
      N('Studien zeigen, dass oft nur ein bis zwei Teams und ein Awareness-Punkt für zehntausende Gäste geplant werden. Anzahl an Fläche, Besucherzahl und Camping ausrichten.', 'warn')
    ] },

  { key: 'aw_auswahl', dom: 'gaeste', title: 'Auswahl und Schulung des Teams', desc: 'Anforderungen, Fragebogen, Schulungsinhalte, Selbstfürsorge',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Schulung vor dem ersten Einsatz, Richtwert mindestens ein Tag, mit Rollenspielen. Auffrischung jährlich. Nachbesprechung nach jeder Schicht.',
    beispiel: 'Schulung durch eine externe Fachstelle am 04.06.2027, ein Tag mit Rollenspielen. Teilnahmenachweis als Liste im Anhang, Nachbesprechung nach jeder Schicht.',
    blocks: [
      H('Auswahl und Schulung'),
      T('Nicht jede Person ist für Awareness-Arbeit geeignet, die Arbeit ist fordernd und belastend. Gäste bemängeln in Befragungen, dass Teams teils zufällig zusammengestellt und unzureichend geschult wirken. Deshalb gibt es feste Anforderungen und eine verbindliche Schulung.'),
      H('Anforderungen und Auswahl', 2),
      C(['Empathie, Gesprächsführung und Ruhe unter Stress', 'Bewusstsein für eigene Rolle, Machtposition und Privilegien', 'Kurzer Fragebogen vorab: Motivation, Vorerfahrung, eigene Grenzen, Einschätzung der eigenen gesellschaftlichen Position', 'Persönliches Gespräch mit der Teamleitung', 'Möglichst vielfältige Zusammensetzung, damit Betroffene eine passende Ansprechperson finden']),
      H('Schulungsinhalte', 2),
      C(['Grundsätze Konsens, Definitionsmacht, Parteilichkeit', 'Formen von Diskriminierung und Intersektionalität, LGBTQ+-Themen, Behinderung, kulturelle Sensibilität', 'Geschlechtsspezifische Verwundbarkeit und Stereotype', 'Bystander-Effekt und wie Umstehende zum Eingreifen ermutigt werden', 'Deeskalation und proaktive Ansprache, geübt in Rollenspielen', 'Ablauf bei Vorfällen, Dokumentation, Weitervermittlung, Datenschutz', 'Substanzkonsum und Notfälle, Abgrenzung zum Sanitätsdienst', 'Selbstfürsorge, eigene Grenzen, Nachbesprechung']),
      K([['Schulung durch', '[eigene Leitung / externe Fachstelle]'], ['Termin', '[Datum, Dauer]'], ['Teilnahmenachweis', '[Liste im Anhang]']])
    ] },

  { key: 'aw_schnitt', dom: 'gaeste', title: 'Zusammenarbeit mit Security, Sanität und Polizei', desc: 'Abgrenzung der Zuständigkeiten, Weiterleitung, Funk',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_bauer_naber_studien_zum_festivalmanage'],
    hilfe: 'Funk: eigener Kanal oder fester Rufname auf dem Sicherheitskanal. Weiterleitungen schriftlich im Briefing aller Dienste festlegen.',
    beispiel: 'Funk: Awareness nutzt Kanal 4, Security Kanal 1. Bei Verdacht auf Intoxikation übergibt Awareness an die Sanität (Kanal 2) und bleibt auf Wunsch bei der Person.',
    blocks: [
      H('Schnittstellen'),
      T('Awareness wirkt nur, wenn es fest im Sicherheitskonzept verankert ist. Laut einer britischen Studie zu Harm Reduction (nicht zu deutschen Awareness-Teams) ging es bei rund 95 % der Kontakte um Auskünfte, Alkohol oder wetterbedingte Beschwerden. Klare Zuständigkeiten sorgen dafür, dass solche Anliegen schnell beim richtigen Dienst landen und das Team für seine eigentliche Aufgabe frei bleibt.'),
      TB(['Anliegen', 'Zuständig', 'Weg der Übergabe'], [['Grenzüberschreitung, Diskriminierung, Belästigung', 'Awareness-Team', 'direkt oder über Funk [Kanal]'], ['Medizinischer Notfall, Intoxikation, Hitze', 'Sanitätsdienst', 'Funk [Kanal], Awareness begleitet auf Wunsch'], ['Akute Gewalt, Gefahr für andere', 'Security, ggf. Polizei', 'Funk [Kanal], Notruf 110'], ['Verweis vom Gelände', 'Security auf Veranlassung', '[Ablauf]'], ['Strafanzeige', 'Polizei, nur auf Wunsch der betroffenen Person', 'Awareness vermittelt und begleitet'], ['Allgemeine Fragen, Fundsachen', 'Infopoint', 'Verweis']]),
      L(['Wendet sich eine Person, die erkennbar Drogen konsumiert hat, an Polizei oder Security und verlangt das Awareness-Team, wird sie ohne weitere Maßnahmen weitergeleitet. Sonst verliert das Team das Vertrauen der Gäste.', 'Alle Dienste wissen, dass es das Team gibt, wo der Awareness-Point ist und wie man das Team erreicht.', 'Security und Ordner werden wiederholt geschult, nicht nur einmalig. Der Einsatz weiblicher Sicherheitskräfte kann das Sicherheitsgefühl stärken.']),
      N('Die Zusammenarbeit mit der Polizei wird von manchen Gästen kritisch gesehen. Rollen deshalb vorab mit der Polizei abstimmen und nach außen klar kommunizieren.', 'warn')
    ] },

  { key: 'aw_orte', dom: 'gaeste', title: 'Anlaufstellen und Safer Space', desc: 'Standorte, Ausstattung, Kennzeichnung, Kontaktwege',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Awareness-Point: an stark frequentiertem Ort, gut beleuchtet, ausgeschildert, im Geländeplan.\nSafer Space: ruhig, sichtgeschützt, wettergeschützt, beheizt oder beschattet, mit Sitz- und Liegeplätzen. Erreichbarkeit rund um die Uhr, wenn gecampt wird.',
    beispiel: 'Awareness-Point am Haupteingang, täglich 14:00 bis 04:00 Uhr, gelbe Fahne mit Licht. Safer Space im Zelt hinter der Bühne 2, ausgeschildert, mit Sitzplätzen und Decken. Telefonnummer 0151 0000 000.',
    blocks: [
      H('Anlaufstellen und Safer Space'),
      T('Infostellen liegen gut sichtbar an stark frequentierten Orten. Der Rückzugsort liegt bewusst etwas abseits, ist ruhig, reizarm und gut temperiert. Wer hin möchte, wird begleitet oder bekommt einen Geländeplan.'),
      TB(['Ort', 'Standort', 'Öffnungszeit', 'Kennzeichnung'], [['Awareness-Point', '[Lage]', '[Zeit]', '[Schild, Licht, Fahne]'], ['Safer Space / Rückzugsort', '[Lage]', '[Zeit]', '[Schild]'], ['Weitere Kontaktstellen', '[Infopoint, Haupttresen, Festivalbüro]', '[Zeit]', '[Aushang]']]),
      K([['Telefonnummer', '[Nummer, rund um die Uhr]'], ['App oder Notruffunktion', '[falls vorhanden]'], ['E-Mail für Rückmeldungen', '[Adresse]']]),
      H('Ausstattung des Safer Space', 2),
      C(['Sitz- und Liegemöglichkeiten, Decken', 'Erste-Hilfe-Material', 'Wasser, Traubenzucker, Taschentücher, kleine Snacks', 'Hygieneartikel, Ohrstöpsel, Ladekabel', 'Informationen zur Wirkung von Substanzen', 'Liste mit Beratungsstellen, Gewaltschutzambulanz, Notfallapotheke, Taxi, Übernachtung, möglichst mehrsprachig', 'Zugang zur „Pille danach“ klären (Apotheke, Ärztin, Ärztlicher Dienst)']),
      { type: 'image', file: '', caption: '[Geländeplan mit Awareness-Point, Safer Space und Kontaktstellen einfügen]', size: 'full' }
    ] },

  { key: 'aw_gelaende', dom: 'gaeste', title: 'Gelände, Licht und Sanitärbereiche', desc: 'Dunkle Ecken vermeiden, Kamerakontrollen, eigene Bereiche',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_en_1838_asr_a3_4_7', 'q_praxiswert'],
    hilfe: 'Beleuchtung auf Wegen und Camping nachts als Richtwert {{w:beleuchtung.awareness_wege}} (Orientierung: Rettungswege mindestens {{w:beleuchtung.rettungsweg}}), an Sanitäranlagen heller.\nKamerakontrollen in Toiletten und Duschen: vor Öffnung und mehrmals täglich, dokumentieren.',
    beispiel: 'Kontrollen der Sanitärbereiche durch das Reinigungsteam vor Öffnung und alle 3 Stunden, Protokoll am Awareness-Point. Zuständig für Beleuchtung: Max Muster.',
    blocks: [
      H('Gestaltung des Geländes'),
      T('Viele Gefahrenorte lassen sich in der Produktionsplanung vermeiden. Die Produktion wird deshalb von Anfang an in das Awareness-Konzept einbezogen.'),
      C(['Enge, abgelegene und unbeobachtete Bereiche vermeiden oder absperren', 'Wege, Camping und Sanitärbereiche nachts ausreichend beleuchten', 'Eigene Sanitär- und Duschbereiche für Frauen und FLINTA*-Personen sowie genderneutrale Kabinen', 'Toiletten, Duschen und Umkleiden vor und während der Veranstaltung regelmäßig auf versteckte Kameras prüfen, auch ungewöhnliche Gegenstände', 'Schließfächer gegen Diebstahl anbieten', 'Schutzbereiche und Rückzugsorte im Geländeplan eintragen', 'Wege zu Awareness-Point, Sanität und Ausgängen ausschildern']),
      K([['Kontrollen der Sanitärbereiche', '[wer, wie oft]'], ['Zuständig Beleuchtung', '[Name]']])
    ] },

  { key: 'aw_ablauf', dom: 'gaeste', title: 'Ablauf bei einem Vorfall', desc: 'Schritte von der Ansprache bis zur Nachsorge',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Dokumentation ohne Namen, nur mit Einwilligung personenbezogen (DSGVO). Aufbewahrung festlegen.',
    beispiel: 'Dokumentation: 23:40 Uhr, Camping Nord, Belästigung, Person begleitet zum Safer Space und mit Freundinnen zusammengeführt, kein Verweis nötig. Team B.',
    blocks: [
      H('Ablauf bei einem Vorfall'),
      L(['Ansprechen oder angesprochen werden. Bei einem Codewort wird nicht nach Gründen gefragt, sondern nur, wie geholfen werden kann.', 'Die Person aus der Situation holen und an einen ruhigen Ort bringen, auf Wunsch in den Safer Space.', 'Bedürfnisse klären: Ruhe, Gespräch, Begleitung, Freunde finden, Heimweg, medizinische Hilfe, Anzeige.', 'Nichts bewerten oder relativieren. Die betroffene Person entscheidet über jeden weiteren Schritt.', 'Bei Bedarf Sanität, Security oder Polizei hinzuziehen, nur mit Zustimmung der betroffenen Person, außer bei akuter Gefahr.', 'Auf Wunsch die gewaltausübende Person ansprechen oder über die Security verweisen lassen.', 'Vorfall anonym dokumentieren: Zeit, Ort, Art, getroffene Maßnahmen, keine Namen ohne Zustimmung.', 'Nachbesprechung im Team, Belastung ansprechen, ggf. Ablösung.'], true),
      TB(['Zeit', 'Ort', 'Art des Anliegens', 'Maßnahme', 'Team'], [['[Uhrzeit]', '[Bereich]', '[Kategorie]', '[Maßnahme]', '[Kürzel]'], ['', '', '', '', '']])
    ] },

  { key: 'aw_dgp', dom: 'gaeste', title: 'Umgang mit gewaltausübenden Personen', desc: 'Gespräch, Verweis, Crew und Artists',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Das Vorgehen vor der Veranstaltung mit Veranstaltungsleitung und Security abstimmen, besonders bei Crew und Artists: Wer entscheidet über einen Verweis, wer informiert die Leitung. Diese Zuständigkeit muss schriftlich feststehen, bevor der erste Fall eintritt.',
    beispiel: 'Gehört die Person zur Crew, entscheidet die Veranstaltungsleitung gemeinsam mit der Hauptansprechperson. Die Security führt den Verweis aus, die Betroffene wird nicht beteiligt.',
    blocks: [
      H('Umgang mit diskriminierenden oder gewaltausübenden Personen'),
      T('Ziel ist nicht Strafe, sondern dass sich das Verhalten nicht wiederholt. In unklaren Situationen kann ein Hinweis auf das Verhalten genügen und wird oft verständnisvoll aufgenommen. Bei klaren Übergriffen wird die Person in Zusammenarbeit mit der Security vom Gelände verwiesen.'),
      TB(['Verhalten', 'Reaktion'], [['Unbedachte Grenzüberschreitung', 'Ansprechen, Verhalten erklären'], ['Wiederholte oder bewusste Grenzüberschreitung', 'Verwarnung, Beobachtung, ggf. Verweis'], ['Übergriff, Gewalt, schwere Diskriminierung', 'Verweis vom Gelände, Polizei auf Wunsch der betroffenen Person'], ['Person gehört zur Crew oder ist Artist', '[Vorgehen, Entscheidungsbefugnis, Information der Veranstaltungsleitung]']]),
      N('Das Gespräch mit der gewaltausübenden Person führen andere Teammitglieder als die, die die betroffene Person betreuen.')
    ] },

  { key: 'aw_codewort', dom: 'gaeste', title: 'Codewort und niedrigschwellige Hilfe', desc: 'Wahl des Codeworts, Rechte, Einbindung aller Dienste',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Vor Verwendung prüfen, ob das Konzept lizenziert ist und welche Bedingungen gelten. Nach Möglichkeit ein bereits bekanntes Codewort der Region nutzen.',
    beispiel: 'Codewort: „Ist Luisa hier?“. Reagieren Bars, Security, Info und Sanität. Erkennbar am blauen Armband. Hinweise auf allen Toiletten und an den Bars.',
    blocks: [
      H('Codewort'),
      T('Ein Codewort ermöglicht es, unauffällig um Hilfe zu bitten. Auf Festivals bewährt sich, wenn möglichst viele Mitarbeitende eingebunden sind, etwa Security, Bars, Sanität und Veranstalterteam, und an einem Armband erkennbar sind. So ist überall jemand ansprechbar.'),
      K([['Unser Codewort', '[Codewort oder Frage]'], ['Wer reagiert darauf', '[Bars, Security, Info, Sanität, Awareness]'], ['Erkennungszeichen der Beteiligten', '[Armband, Aufkleber]'], ['Hinweise darauf', '[Toiletten, Bars, Leinwände, App]']]),
      L(['Es gibt viele unterschiedliche Codewörter. Das erschwert die Orientierung, besonders unter Stress. Möglichst ein bereits bekanntes Konzept verwenden, statt ein eigenes zu erfinden.', 'Manche Konzepte sind geschützt oder lizenziert. Nutzungsbedingungen vorab beim Rechteinhaber klären.', 'Mitarbeitende, die das Codewort annehmen, werden vorab gebrieft und erklären mit dem Armband ihre Bereitschaft. Sie holen die Person aus der Situation und übergeben an das Awareness-Team.', 'Codewörter greifen erst, wenn schon etwas passiert ist. Sie ersetzen keine Prävention.'])
    ] },

  { key: 'aw_komm', dom: 'gaeste', title: 'Kommunikation vor, während und nach der Veranstaltung', desc: 'Kanäle, Inhalte, Wiederholung, Artists als Multiplikatoren',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Aufklärung wirkt erst, wenn sie wiederholt wird. Mindestens drei Berührungspunkte planen: vorher (Website, Social Media), vor Ort (Schilder, Durchsagen, Bühne) und nachher (Rückblick, Feedback). Einfache, diskriminierungssensible Sprache verwenden.',
    beispiel: 'Vorher: Unterseite „Awareness“ und drei Beiträge im Social-Media-Kanal. Vor Ort: Plakate an Toiletten und Bars, Statement der Headliner. Nachher: Rückblick im Newsletter mit Umfrage.',
    blocks: [
      H('Kommunikation'),
      T('Aufklärung wirkt erst, wenn sie wiederholt wird. Einzelne Beiträge reichen nicht. Kommuniziert wird über alle Kanäle, angepasst an Kanal und Zielgruppe, mit inklusiver Sprache und Bildern, in denen sich unterschiedliche Menschen wiederfinden.'),
      TB(['Phase', 'Kanal', 'Inhalt'], [['Vorher', 'Website (eigene Unterseite, FAQ), Newsletter', 'Haltung, Kodex, Team, Erkennungsmerkmale, Erreichbarkeit, Lage von Awareness-Point und Safer Space, Geländeplan, Lautstärke, Licht und Barrierefreiheit'], ['Vorher', 'Social Media, App', 'Kurze Videos oder Grafiken zu Situationen und hilfreichem Eingreifen, angepinnte Beiträge, gemeinsame Beiträge mit Awareness-Organisationen'], ['Vor Ort', 'Plakate, Schilder, Leinwände, Programmheft, Durchsagen', 'Wo gibt es Hilfe, Codewort, Kodex'], ['Vor Ort', 'Bühne', 'Kurze Statements von Artists oder Moderation zu Respekt und Hilfe'], ['Nachher', 'Website, Newsletter, Umfrage', 'Rückblick auf die Arbeit des Teams, Dank, Feedback einholen, offener Umgang mit Fehlern']]),
      L(['Ein Beispielclip: Eine Person wird beim Tanzen bedrängt, wirkt zunehmend angespannt, eine umstehende Person spricht die bedrängende Person an, die Situation entspannt sich. Solche Modelle zeigen, wie Eingreifen aussieht, und senken den Bystander-Effekt.', 'Artists und Bands erreichen ihre Fans direkt und können vorab und auf der Bühne Stellung beziehen.', 'Ein vielfältigeres Line-up und ein reflektiertes Booking beeinflussen, wer sich auf dem Festival wohlfühlt.'])
    ] },

  { key: 'aw_briefing', dom: 'gaeste', title: 'Briefing für alle Mitarbeitenden', desc: 'Was Bars, Security, Technik und Helfer wissen müssen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Das Briefing für alle Gewerke und Fremdfirmen halten, auch für Kurzzeitkräfte. Dauer {{w:awareness.briefing}}, die Inhalte stehen zusätzlich auf einer Karte zum Mitnehmen.',
    beispiel: 'Briefing am 12.07.2027 um 12:30 Uhr durch die Hauptansprechperson, 12 Minuten. Teilnehmerliste im Anhang, Karte mit Codewort und Funkkanal am Armband.',
    blocks: [
      H('Awareness im Personalbriefing'),
      T('Grenzüberschreitungen können überall passieren. Darum gehört Awareness in jedes Briefing, auch für Gastronomie, Technik, Auf- und Abbau, Einlass und externe Dienstleister.'),
      C(['Es gibt ein Awareness-Team. So sieht es aus, so ist es erreichbar: [Merkmal, Funk, Telefon]', 'Lage von Awareness-Point und Safer Space, Geländeplan zum Mitnehmen', 'Codewort und was zu tun ist: nicht nachfragen, aus der Situation holen, Team rufen', 'Betroffenen glauben, nicht bewerten, nicht allein lassen', 'Bei akuter Gefahr Security und Notruf', 'Auch Mitarbeitende und Artists können Betroffene sein: [interne Ansprechperson]', 'Unser Verhaltenskodex gilt auch für die Crew']),
      K([['Briefing durchgeführt am', '[Datum]'], ['Durch', '[Name]'], ['Teilnehmerliste', '[Anhang]']])
    ] },

  { key: 'aw_auswertung', dom: 'gaeste', title: 'Feedback und Weiterentwicklung', desc: 'Rückmeldewege, Auswertung, Fortschreibung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Auswertung innerhalb von {{w:awareness.auswertung}} nach der Veranstaltung, solange Erinnerung und Team verfügbar sind. Anonym halten; Zahlen mit den Vorjahren vergleichen.',
    beispiel: 'Auswertung bis 20.08.2027 durch Lisa Beispiel. Eingänge: 12 Rückmeldungen per E-Mail, 5 anonyme Meldungen, Umfrage mit 240 Teilnehmenden.',
    blocks: [
      H('Feedback und Weiterentwicklung'),
      T('Awareness ist ein Prozess. Rückmeldungen von Gästen, besonders von Betroffenen, fließen in Schulung, Teamzusammensetzung und Konzept ein. Fehler werden offen benannt und aufgearbeitet.'),
      C(['Eigene E-Mail-Adresse für Feedback, vor Ort und online bekannt gemacht', 'Anonyme Meldemöglichkeit', 'Umfrage zur Awareness-Arbeit nach der Veranstaltung', 'Anonyme Auswertung der Einsatzdokumentation', 'Nachbesprechung mit Security, Sanität und Polizei', 'Konzept fortschreiben, neue Themen aufnehmen [z. B. eigenes Team für bestimmte Diskriminierungsformen]']),
      K([['Auswertung bis', '[Datum]'], ['Verantwortlich', '[Name]']])
    ] },

  { key: 'aw_check', dom: 'gaeste', title: 'Checkliste Awareness', desc: 'Kurzprüfung vor der Veranstaltung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Vor der Veranstaltung abhaken. Offene Punkte mit Verantwortlichem und Datum versehen, ungeklärte Punkte nicht abhaken.',
    beispiel: 'Offen: Kamerakontrollen der Sanitärbereiche (Max Muster, bis 10.07.2027).',
    blocks: [
      H('Checkliste Awareness'),
      C(['Konzept ist Teil des Sicherheitskonzepts und mit Behörden und Diensten abgestimmt', 'Werte- und Verhaltenskodex veröffentlicht und in den Ticketbedingungen verankert', 'Team ausgewählt, geschult, Schichtplan steht, Anzahl passt zu Fläche und Besuchern', 'Hauptansprechperson und Befugnisse festgelegt, auch für Fälle mit Crew oder Artists', 'Awareness-Point, Safer Space und Kontaktwege eingerichtet und ausgeschildert', 'Codewort geklärt, beteiligte Mitarbeitende gebrieft', 'Beleuchtung, Sanitärbereiche und Kamerakontrollen organisiert', 'Kommunikation vorab, vor Ort und danach geplant', 'Dokumentation und Feedbackwege bereit']),
      N('Grundlage: Studien zum Festivalmanagement (Bauer/Naber u. a., IST-Hochschule für Management, utzverlag 2022 bis 2026). Zahlen stammen aus Stichproben und dienen der Einordnung, sie ersetzen keine eigene Erhebung.')
    ] },

  { key: 'bf_grundlagen', dom: 'gaeste', title: 'Ziel und rechtlicher Rahmen', desc: 'UN-BRK, BGG, DIN 18040-1, Versammlungsstättenrecht, BFSG und digitale Standards',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_18040_1', 'q_mvstaettvo_13_din_18040_1', 'q_bfsg', 'q_en_301_549', 'q_wcag_2_2', 'q_bitv_bgg', 'q_un_brk'],
    hilfe: 'Zuerst klären, welche Pflichten für Ihre Veranstaltung wirklich gelten: Das Gelände unterliegt dem Baurecht und der Versammlungsstättenverordnung (nur bei Versammlungsstätten), der Online-Ticketverkauf dem BFSG, kommunale Veranstalter zusätzlich dem Behindertengleichstellungsrecht.\nBFSG seit {{w:bfsg.stichtag}}: Wer Tickets online an Verbraucher verkauft, muss Shop, Bezahlstrecke und Bestätigungen barrierefrei anbieten und auf der Website eine Erklärung zur Barrierefreiheit veröffentlichen. Ausgenommen sind Kleinstunternehmen ({{w:bfsg.kleinstunternehmen}}). Bußgeld {{w:bfsg.bussgeld}}; auch Abmahnungen sind möglich. Die Prüfung im Einzelfall gehört zur rechtlichen Beratung.\nStandard: Über die EN 301 549 gilt derzeit WCAG 2.1 Stufe AA als Maßstab. WCAG 2.2 AA ist als Ziel sinnvoll, weil es absehbar nachzieht.\nKeine Pflicht auf dem Gelände heißt nicht, nichts zu tun: Kleine Schritte (Wege, Plätze, Information) kosten wenig.',
    beispiel: 'Der Ticketshop wird über einen Dienstleister betrieben, der WCAG 2.1 AA vertraglich zusichert und eine Erklärung zur Barrierefreiheit bereitstellt. Auf dem Gelände gibt es eine Rampe zum Podest, zwei Rollstuhlplätze und ein barrierefreies WC; Begleitpersonen mit Merkzeichen B erhalten ein kostenloses Ticket.',
    blocks: [
      H('Ziel und Rahmen'),
      T('{{projekt}} soll für möglichst alle Menschen selbstständig besuchbar sein. Barrierefreiheit umfasst Infrastruktur, Veranstaltungsflächen, Information und Krisenmanagement gleichermaßen. Sie erleichtert nachweislich auch die Abläufe für Crew und alle anderen Gäste.'),
      TB(['Grundlage', 'Bedeutung'], [['UN-Behindertenrechtskonvention', 'Gleichberechtigte Teilhabe am kulturellen Leben'], ['Behindertengleichstellungsgesetz, Landesgesetze', 'Vorgaben vor allem für öffentliche Stellen, bei kommunalen Veranstaltungen relevant'], ['DIN 18040-1', 'Planungsgrundlage für barrierefreie öffentlich zugängliche Bereiche'], ['Versammlungsstättenverordnung des Landes', 'u. a. Rollstuhlplätze, barrierefreie Sanitäranlagen und Stellplätze in Versammlungsstätten'], ['Barrierefreiheitsstärkungsgesetz (BFSG)', 'Seit {{w:bfsg.stichtag}} Pflicht für Online-Ticketverkauf und Buchungsstrecken an Verbraucher, einschließlich Apps und Erklärung zur Barrierefreiheit. Kleinstunternehmen sind bei Dienstleistungen ausgenommen ({{w:bfsg.kleinstunternehmen}}).'], ['EN 301 549, WCAG', 'Technischer Maßstab für Websites und Apps: WCAG 2.1 Stufe AA, empfohlen WCAG 2.2 AA'], ['BITV 2.0', 'Barrierefreie Informationstechnik für öffentliche Stellen und deren Veranstaltungsseiten'], ['Merkzeichen B im Schwerbehindertenausweis', 'Notwendige Begleitung. Ein kostenloses Begleitticket ist freiwillig, aber üblich.']]),
      N('Für Open-Air-Gelände gelten viele Vorgaben formal nicht. Fehlende Pflicht ist kein Grund, auf Maßnahmen zu verzichten. Auch kleine, günstige Schritte verbessern die Zugänglichkeit deutlich. Die digitalen Pflichten (Ticketshop, Website) gelten unabhängig davon, ob die Veranstaltung drinnen oder draußen stattfindet.')
    ] },

  { key: 'bf_zielgruppen', dom: 'gaeste', title: 'Zielgruppen und typische Barrieren', desc: 'Gehen, Sehen, Hören, Kognition, chronische Erkrankungen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Die Tabelle ist eine Denkhilfe: Für jede Zeile die Maßnahme eintragen oder begründen, warum sie hier entfällt. Menschen mit Behinderung bei der Planung einbeziehen (Beirat, Verband, Begehung), statt nur über sie zu planen.',
    beispiel: 'Gehbehinderung: befestigte Wege aus Bodenplatten, Rampe zum Podest, Shuttle vom Parkplatz. Blind und sehbehindert: Begleitservice am Eingang, vorlesbare Programmseite.',
    blocks: [
      H('Zielgruppen und Barrieren'),
      TB(['Zielgruppe', 'Typische Barrieren auf Festivals', 'Geplante Maßnahmen'], [['Gehbehinderung, Rollstuhl, Rollator', 'Unebener Boden, Sand, Wiese, Matsch, Schwellen, Steigungen, weite Wege, Gedränge', '[Maßnahmen]'], ['Blind und sehbehindert', 'Unbekanntes Gelände, Dunkelheit, Lärm, Gedränge, fehlende Leitsysteme, nicht auffindbare Stände, Stroboskope, schlecht beleuchtete und kontrastarme Toiletten, nicht nutzbare Ticketshops', '[Maßnahmen]'], ['Gehörlos und schwerhörig', 'Durchsagen und Warnungen nur akustisch, Lautstärke', '[Maßnahmen]'], ['Kognitive und psychische Beeinträchtigung', 'Reizüberflutung, komplexe Informationen, fehlende Rückzugsorte', '[Maßnahmen]'], ['Chronische Erkrankungen', 'Medikamente kühlen, Pflege, Ruhephasen', '[Maßnahmen]']]),
      T('Menschen mit Sehbehinderung werden bisher selten als Zielgruppe wahrgenommen, weil ihre Bedürfnisse nicht sofort sichtbar sind. Viele Angebote beziehen sich nur auf Rollstuhlnutzende.')
    ] },

  { key: 'bf_info', dom: 'gaeste', title: 'Information und Kontakt vorab', desc: 'Eigene Rubrik, Kontaktweg, Geländebeschreibung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Barrierefreiheitsinformationen mindestens 8 bis 12 Wochen vor der Veranstaltung veröffentlichen, damit Anreise, Begleitung und Unterkunft geplant werden können.',
    beispiel: 'Rubrik „Barrierefreiheit“ auf der Startseite seit 01.04.2027. Ansprechperson: Eva Beispiel, barrierefrei@beispiel.de, Telefon 0151 0000 000. Geländebeschreibung mit Entfernungen und Bodenbelag als PDF und Text.',
    blocks: [
      H('Information vorab'),
      T('Die schönsten Maßnahmen nützen nichts, wenn niemand davon weiß. Menschen mit Behinderung müssen sich vorab informieren können, ob und wie sie das Festival besuchen können.'),
      C(['Eigene, leicht auffindbare Rubrik „Barrierefreiheit“ auf Website und in der App', 'Fester Kontaktweg: E-Mail, Telefon, Formular, Ansprechperson mit Namen', 'Beschreibung von Gelände, Wegen, Bodenbeschaffenheit, Entfernungen und Steigungen', 'Barrierefreie Angebote: Plätze, Toiletten, Parken, Camping, Verleih, Begleitservice', 'Hinweise zu Lautstärke, Licht- und Stroboskopeffekten, Gedränge', 'Kontrastreicher Geländeplan mit Textbeschreibung', 'Hinweise zu Assistenzhunden (Lautstärke und Menge sind für Tiere belastend)', 'Austausch mit Gästen mit Behinderung über Bedarf und bestehende Barrieren']),
      K([['Ansprechperson Barrierefreiheit', '[Name, E-Mail, Telefon]'], ['Rubrik online seit', '[Datum]']])
    ] },

  { key: 'bf_digital', dom: 'gaeste', title: 'Barrierefreie Website, App und Social Media', desc: 'Screenreader, Alternativtexte, Kontraste, Ticketshop',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_wcag_2_1_aa', 'q_wcag_2_2', 'q_bfsg', 'q_en_301_549'],
    hilfe: 'Rechtlicher Maßstab für Ticketshops ist über die EN 301 549 derzeit WCAG 2.1 Stufe AA, als Ziel sinnvoll ist WCAG 2.2 AA. Textkontrast mindestens 4,5 : 1, große Schrift 3 : 1. Prüfwerkzeuge: WAVE, Lighthouse, Screenreader-Test mit NVDA oder VoiceOver. Eine automatische Prüfung findet nur einen Teil der Fehler, ein Test mit Betroffenen gehört dazu.\nDen Ticketdienstleister vertraglich auf Barrierefreiheit verpflichten und die Erklärung zur Barrierefreiheit auf der Website veröffentlichen (BFSG).',
    beispiel: 'Die Website wurde mit WAVE und mit dem Screenreader NVDA geprüft. Auf der Ticketseite wurden fehlende Alternativtexte und ein zu geringer Kontrast behoben. Die Erklärung zur Barrierefreiheit ist im Footer verlinkt.',
    blocks: [
      H('Digitale Barrierefreiheit'),
      T('Eine Untersuchung der Websites großer Metal-Festivals fand bei keinem eine vollständige Zugänglichkeit. Häufig fehlen Alternativtexte, ausreichende Kontraste, Sprachkennzeichnung und eine Stopp-Funktion für automatisch ablaufende Medien. Diese Grundlagen sind mit vertretbarem Aufwand machbar.'),
      C(['Keine Texte, Überschriften oder Menüs als Grafik', 'Alternativtexte für Bilder: wer oder was ist zu sehen, welche Stimmung, enthaltener Text', 'Eindeutige Linkbeschreibungen statt „hier klicken“', 'Ausreichender Kontrast von Text und Hintergrund', 'Sprache der Seite gekennzeichnet', 'Automatisch ablaufende Videos und Slider lassen sich stoppen', 'Ticketshop und Begleitticket-Anfrage mit Screenreader nutzbar', 'App ebenfalls barrierefrei', 'Social Media: Alternativtexte selbst schreiben, Hashtags in Binnenmajuskeln (#FestivalsFürAlle)', 'Gendern so, dass Screenreader es gut vorlesen: ausgeschriebene oder neutrale Formen', 'Prüfung mit einem Testwerkzeug wie WAVE und mit Betroffenen']),
      N('Hilfreich sind ein Programmheft und Speisekarten als vorlesbare Webseite per QR-Code oder NFC. Ein Festival hat damit gute Erfahrungen gemacht, weil Gäste selbstständig auswählen konnten, statt immer nachfragen zu müssen.')
    ] },

  { key: 'bf_ticket', dom: 'gaeste', title: 'Tickets, Begleitpersonen und Anreise', desc: 'Begleitticket, Begleitservice, Parken, Shuttle',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_13_din_18040_1'],
    hilfe: 'Begleitperson: Das Merkzeichen B im Schwerbehindertenausweis belegt, dass eine Begleitung nötig ist. Ein Freiticket für die Begleitperson ist eine freiwillige Leistung des Veranstalters, aber üblich.\nBarrierefreie Stellplätze: Orientierung MVStättVO § 13 mindestens halb so viele wie Rollstuhlplätze, Größe 3,50 × 5,00 m, möglichst nah am Eingang (Richtwert unter 100 m). Landesrecht und Auflagen der Behörde gehen vor.',
    beispiel: 'Begleitperson mit Merkzeichen B: kostenloses Ticket auf Anfrage per E-Mail bis 14 Tage vor Beginn, Nachweis Ausweis. Barrierefreie Parkplätze: 6 direkt am Eingang, Entfernung 40 m. Shuttle zwischen Bahnhof und Gelände alle 30 Minuten.',
    blocks: [
      H('Tickets und Anreise'),
      TB(['Thema', 'Regelung'], [['Begleitperson (Merkzeichen B)', '[kostenlos / ermäßigt], Anfrage über [Weg], Nachweis [Ausweis]'], ['Ermäßigung für Gäste mit Behinderung', '[ja / nein]'], ['Begleitservice durch das Festival', '[Angebot, Anmeldung bis]'], ['Barrierefreie Parkplätze', '[Anzahl, Lage, Entfernung zum Eingang]'], ['Shuttle oder Transfer', '[zwischen Parkplatz, Bahnhof, Camping und Gelände]'], ['Eigener Eingang', '[ja / nein, Lage]'], ['Barrierearmer Campingbereich', '[Lage, Stromanschluss, Nähe zu WC]']]),
      L(['Das Angebot für Begleitpersonen gilt nicht nur für Mobilitätseinschränkungen und wird klar kommuniziert.', 'Bei schnell ausverkauften Festivals benachteiligen lange Buchungsprozesse Menschen mit Sehbehinderung. Kontingent oder Vorab-Anfrage einplanen.', 'Begleitpersonen sind auch für Orientierung und Räumung wichtig.'])
    ] },

  { key: 'bf_gelaende', dom: 'gaeste', title: 'Wege, Plätze und Infrastruktur', desc: 'Bodenplatten, Rampen, Podeste, WCs, Sitzplätze, Theken',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_10_abs_7', 'q_din_18040_1', 'q_dguv_regel_115_002', 'q_mvstaettvo_12'],
    hilfe: 'Rampen: Steigung höchstens 6 %, ohne Quergefälle, nach höchstens 6 m Länge ein Zwischenpodest von 1,50 m, Breite mindestens 1,20 m, Radabweiser 10 cm, Handläufe beidseitig (DIN 18040-1).\nWege: mindestens 1,50 m breit für Begegnung, Spalten in Bodenplatten höchstens 2 cm, Schwellen höchstens 2 cm.\nRollstuhlplätze: mindestens 1 % der Besucherplätze, mindestens zwei; Platz je {{w:bestuhlung.rollstuhlplatz_mass}}, Begleitsitz daneben. Podeste mit Rampe und Absturzsicherung.\nToiletten: mindestens eine barrierefreie je 10 Rollstuhlplätze, Bewegungsfläche {{w:bf.bewegungsflaeche_wc}} vor WC und Waschbecken.\nTheken: abgesenkter Bereich höchstens 0,80 m hoch und unterfahrbar.',
    beispiel: 'Rollstuhlpodest vor der Hauptbühne mit 12 Plätzen und Begleitsitzen, erreichbar über eine Rampe (5 %). Zwei barrierefreie WCs am Podest, abgesenkte Theke an der Bar Nord. Bodenplatten: 180 m, gemietet bei Muster Eventservice.',
    blocks: [
      H('Gelände und Infrastruktur'),
      C(['Befestigte Wege durch Bodenplatten, Matten oder Holzbohlen zu Bühnen, Gastronomie, Toiletten und Ausgängen', 'Rampen ohne Schwellen und Spalten, mit Geländer', 'Podest oder Tribüne für Rollstuhlnutzende mit Sicht auf die Bühne, eigenem Zugang und Plätzen für Begleitpersonen', 'Barrierefreie Toiletten in ausreichender Zahl, kurze Wege, regelmäßige Reinigung', 'Abgesenkte Theken oder Bedienung an der Seite', 'Ausreichend Sitzgelegenheiten, auch mit Lehne', 'Rückzugsraum, Kühlschrank für Medikamente, Stromanschluss für E-Rollstühle', 'Pflegedienst oder Ansprechperson vor Ort', 'Gute Beleuchtung und Kontraste an Wegen, Stufen und in Toiletten', 'Beschilderung nach dem Zwei-Sinne-Prinzip, z. B. sichtbar und tastbar oder sichtbar und hörbar', 'Induktive Höranlage oder Gebärdensprachdolmetschung bei Moderation und Durchsagen, wenn möglich']),
      K([['Rollstuhlplätze', '[Anzahl, Lage]'], ['Barrierefreie WCs', '[Anzahl, Lage]'], ['Bodenplatten', '[Meter, Verleiher]']]),
      { type: 'image', file: '', caption: '[Geländeplan mit barrierefreien Wegen, Podest, WCs und Parkplätzen einfügen]', size: 'full' },
      N('Barrierefreies Mietmaterial ist knapp und teuer. Früh reservieren, Zustand prüfen und mit anderen Veranstaltern gemeinsam beschaffen.', 'warn')
    ] },

  { key: 'bf_strand', dom: 'gaeste', title: 'Strand und Sandflächen', desc: 'Stege, Strandmatten, Strandbuggys, Podeste an der Wasserkante',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    when: a => a.bf_strand,
    hilfe: 'Sand ist die größte Hürde. Mit Tourismusorganisation und Gemeinde früh Material, Kosten und Wege abstimmen. Strandmatten und Stege müssen ohne Spalten verlegt und sicher befestigt sein.',
    beispiel: 'Holzsteg von der Promenade zur Bühne (60 m) mit Strandmatten, mobile Rampen an den Übergängen. Zwei Strandbuggys im Verleih am Infostand.',
    blocks: [
      H('Strand und Sandflächen'),
      T('Sand ist die größte Hürde. Vorhandene Infrastruktur wie Stege, Holzbohlen und Seebrücken wird in die Planung einbezogen und ergänzt.'),
      C(['Stege und Holzbohlen von der Promenade auf das Gelände verlängern, mit Strandmatten oder Vlies', 'Wege quer durch das Veranstaltungsgelände', 'Mobile Rampen an Übergängen', 'Podeste vor der Bühne und bei Wassersport an der Wasserkante, jeweils mit Zuwegung', 'Verleih von Strandbuggys mit Ballonreifen und Strandrollstühlen an einem zentralen Punkt mit geschultem Personal', 'Blick von Seebrücke oder Promenade ermöglichen, wo der Strand nicht erreichbar ist', 'Abstimmung mit Tourismusorganisation und Gemeinde über Material und Kosten'])
    ] },

  { key: 'bf_sehen', dom: 'gaeste', title: 'Maßnahmen für blinde und sehbehinderte Gäste', desc: 'Orientierung, digitale Karten, Begleitung, Effekte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_32975', 'q_din_1450_sinngemaess', 'q_wcag_2_3_1_sinngemaess'],
    hilfe: 'Kontrast: Leuchtdichtekontrast mindestens 0,4, für Warnungen und Schrift mindestens 0,7 (DIN 32975).\nSchrift auf Schildern: Höhe etwa 1/30 des Leseabstands, also rund 10 cm bei 3 m. Serifenlose Schrift, keine Großbuchstaben-Texte.\nStroboskop: Hinweis in der Vorab-Info, Blitzfrequenz über 3 Hz kann bei Fotosensibilität Anfälle auslösen.',
    beispiel: 'Begleitservice auf Anmeldung, Treffpunkt am Haupteingang. Programm als vorlesbare Webseite per QR-Code, Hinweis auf Stroboskopeffekte in der Vorab-Info.',
    blocks: [
      H('Blinde und sehbehinderte Gäste'),
      C(['Detaillierte Geländebeschreibung zum Vorab-Lesen, kontrastreicher Plan', 'Vorlesbare digitale Programm- und Speisekarten per QR-Code', 'Begleitservice auf Anmeldung, Treffpunkt am Eingang', 'Klare, gut beleuchtete Wegeführung, Hindernisse vermeiden oder markieren', 'Ruhige Plätze mit etwas Abstand zur Menge', 'Hinweis auf Stroboskop- und Lichteffekte', 'Kontrastreiche Gestaltung und regelmäßige Reinigung der Toiletten', 'Personal am Einlass, an Bars und bei der Security ist informiert und hilft aktiv']),
      N('Brailledruck des Programms ist teuer und wegen der Druckfristen schwer umsetzbar. Digitale, vorlesbare Lösungen sind meist realistischer.')
    ] },

  { key: 'bf_personal', dom: 'gaeste', title: 'Personal und Notfall', desc: 'Schulung, Evakuierung von Menschen mit Behinderung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Räumung: für jeden Rollstuhlplatzbereich eine benannte Person mit Weg, die Rollstuhlnutzende begleitet. Evakuierung über Rampen, nie über Treppen planen.',
    beispiel: 'Verantwortlich Barrierefreiheit vor Ort: Eva Beispiel, Funk Kanal 5. Räumung Rollstuhlpodest: Ausgang Nord über die Rampe, zwei Ordner benannt.',
    blocks: [
      H('Personal und Notfall'),
      L(['Einlass, Gastronomie, Security und Info sind oft erste Ansprechpartner. Sie kennen die Angebote und sind im Umgang mit Gästen mit Behinderung sensibilisiert.', 'Auch externe Dienstleister mit kurzer Einsatzzeit werden kurz eingewiesen.', 'Im Räumungskonzept ist geregelt, wie Menschen mit Behinderung das Gelände verlassen: Begleitung, eigene Wege, Sammelstellen, Hilfe durch Ordner.', 'Warnungen erfolgen über mehrere Sinne: Durchsage und Leinwand oder Lichtsignal.', 'Standorte von Rollstuhlpodest und barrierefreiem Camping sind Sanität und Feuerwehr bekannt.']),
      K([['Verantwortlich Barrierefreiheit vor Ort', '[Name, Funk]'], ['Räumung Rollstuhlpodest', '[Weg, Ordner]']])
    ] },

  { key: 'bf_auswertung', dom: 'gaeste', title: 'Evaluation und Finanzierung', desc: 'Begehung mit Betroffenen, Feedback, Förderung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Jede Maßnahme mit Kosten und Finanzierung eintragen, damit Förderanträge möglich sind. Förderung kommt je nach Land und Programm aus Mitteln der Kommune, des Landes, der Behindertenbeauftragten oder von Stiftungen; früh beim Landesbehindertenbeauftragten oder bei der Kommune nachfragen.',
    beispiel: 'Maßnahme Bodenplatten, Kosten 2.400 EUR, Finanzierung Förderung der Stadt, Umsetzung bis 01.07.2027. Begehung mit der Behindertenbeauftragten am 20.06.2027.',
    blocks: [
      H('Evaluation und Finanzierung'),
      T('Maßnahmen werden schriftlich festgehalten, damit alle Beteiligten die Umsetzung prüfen können. Bewährt hat sich, eine Person oder Partnerorganisation fest zu benennen, die das Thema vorantreibt. Nebenbei geschieht es sonst nicht.'),
      C(['Begehung vor Eröffnung mit Menschen mit unterschiedlichen Behinderungen', 'Zusammenarbeit mit Lebenshilfe, Behindertenbeauftragten oder Fachorganisationen', 'Feedbackweg für Gäste, Auswertung nach der Veranstaltung', 'Mehrjahresplan mit Schwerpunkten [z. B. Jahr 1 Mobilität, Jahr 2 Sehen]', 'Kosten ermitteln und Fördermittel bei Kommune, Land oder Stiftungen beantragen']),
      TB(['Maßnahme', 'Kosten', 'Finanzierung', 'Umsetzung bis'], [['[Maßnahme]', '[EUR]', '[Eigenmittel / Förderung]', '[Datum]'], ['', '', '', '']]),
      N('Grundlage: Studien zum Festivalmanagement (Bauer/Naber u. a., IST-Hochschule für Management, utzverlag 2022 bis 2026). Zahlen stammen aus Stichproben und dienen der Einordnung, sie ersetzen keine eigene Erhebung.')
    ] },

  { key: 'bs_vorab', dom: 'gaeste', title: 'Besucherinformation vor der Veranstaltung', desc: 'Website-Inhalte, Line-up, Einlassregeln',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Line-up möglichst 6 bis 9 Monate vorher veröffentlichen, Zeitplan 2 bis 4 Wochen vorher, Geländeplan und Sicherheitsinfos spätestens 1 Woche vorher.',
    beispiel: 'Line-up veröffentlicht am 15.01.2027, Zeitplan am 20.06.2027, Geländeplan mit Rettungswegen am 05.07.2027 auf der Startseite.',
    blocks: [
      H('Information vor der Veranstaltung'),
      T('Klare und frühe Information gehört zu den wichtigsten Faktoren für die Zufriedenheit und damit für die Treue der Gäste. Die Website ist die zentrale Anlaufstelle und schnell zu durchsuchen.'),
      C(['Tickets, Preisstufen und Ticketarten', 'Line-up früh bekanntgeben, Spielzeiten, Bühnen', 'Anreise mit ÖPNV, Shuttle, Parken, Camping', 'Einlassbedingungen, erlaubte und verbotene Gegenstände', 'Bezahlmöglichkeiten', 'Sicherheitshinweise, Verhalten bei Unwetter, Geländeplan mit Rettungswegen', 'Awareness, Barrierefreiheit, Lautstärke und Lichteffekte', 'FAQ und Kontakt']),
      K([['Website', '[Adresse]'], ['Line-up veröffentlicht bis', '[Datum]']])
    ] },

  { key: 'bs_kanaele', dom: 'gaeste', title: 'Kanäle, App und Mobilfunk', desc: 'Social Media, Push, offline nutzbar, analoge Info',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Mobilfunk auf großen Geländen mit dem Netzbetreiber früh besprechen; temporäre Sender oder WLAN-Hotspots brauchen Vorlauf. Die App muss offline funktionieren, wichtige Informationen zusätzlich aushängen.',
    beispiel: 'Festival-App mit Zeitplan und Karte, offline nutzbar. Mobilfunkverstärkung durch den Netzbetreiber (mobiler Sendemast) am 11. bis 14.07.2027, WLAN an Infopoint und Presse.',
    blocks: [
      H('Kanäle vor Ort'),
      L(['Social Media für kurzfristige Änderungen und Vorfreude, Reels mit Verhaltenstipps für Extremfälle.', 'Festival-App mit Zeitplan, persönlichem Plan mit Erinnerung, Karte und Push-Nachrichten. Die App funktioniert auch offline.', 'Mobilfunk ist auf großen Geländen oft überlastet. Temporäre Sender oder WLAN-Hotspots prüfen.', 'Nicht alle Gäste haben ein Smartphone dabei: Infotafeln, Infostände mit Personal, gedrucktes Programm und Durchsagen bleiben nötig.']),
      K([['Mobilfunkverstärkung', '[Anbieter, Zeitraum]'], ['WLAN-Hotspots', '[Standorte]']])
    ] },

  { key: 'bs_orientierung', dom: 'gaeste', title: 'Orientierung und Beschilderung', desc: 'Schilder, Standnummern, Sie-sind-hier-Pläne',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Beschilderung nach dem Zwei-Sinne-Prinzip (sichtbar und tastbar oder hörbar) und mit ausreichendem Kontrast. Pläne mit „Sie sind hier“-Markierung an jeder Wegkreuzung, Standnummern in Plan und App gleich.',
    beispiel: 'Je ein Plan mit „Sie sind hier“ an den vier Wegkreuzungen, Standnummern 1 bis 48 in Plan und App.',
    blocks: [
      H('Orientierung'),
      C(['Gut sichtbare Schilder zu Ausgängen, Bühnen, Toiletten, Sanität, Info und Awareness', 'Nummerierte Stände, Nummern in Papier- und App-Plänen', 'Lagepläne mit „Sie sind hier“-Markierung an Wegkreuzungen', 'Infostände mit geschultem Personal an zentralen Orten', 'Wichtige Anlaufstellen auch nachts erkennbar']),
      { type: 'image', file: '', caption: '[Geländeplan für Besucher einfügen]', size: 'full' }
    ] },

  { key: 'bs_programm', dom: 'gaeste', title: 'Programm, Bühnen und Laufwege', desc: 'Running Order, Bühnenabstand, Massenwanderungen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Programmplanung und Besucherströme zusammen denken: Wechselzeiten zwischen den Bühnen (Gehzeit) und Auslauf nach dem Headliner im Rettungswegekonzept berücksichtigen.',
    beispiel: 'Headliner um 21:30 auf der Hauptbühne. Bühne 2 pausiert 15 Minuten vorher, damit der Strom zur Hauptbühne gestaffelt wird.',
    blocks: [
      H('Programm und Bühnen'),
      L(['Headliner und beliebte Acts später am Tag platzieren.', 'Bekannte Acts desselben Genres nicht parallel auf verschiedenen Bühnen planen. Hilfreich sind Umfragen, Vorjahres-Feedback und Hörer-Überschneidungen aus Streamingdiensten.', 'Bühnen nicht zu weit auseinander legen und ähnliche Acts hintereinander auf derselben Bühne spielen lassen, um Massenwanderungen zu vermeiden.', 'Große Acts auf große Bühnen mit großem Zuschauerraum, damit es nicht zu Überfüllung kommt.', 'Geländegröße passend wählen: zu klein wird eng und gefährlich, zu groß wirkt leer mit langen Wegen.', 'Pausen mit Side-Acts, Walking-Acts oder Mitmachaktionen füllen.', 'Gründlicher Soundcheck, Lautsprecher so platzieren, dass der Klang im ganzen Publikumsbereich gut ankommt.'])
    ] },

  { key: 'bs_komfort', dom: 'gaeste', title: 'Komfort und Grundversorgung', desc: 'Schatten, Chill-Areas, Trinkwasser, Sanitär, Schließfächer',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_12'],
    hilfe: 'Toiletten als Orientierung nach MVStättVO § 12 (je 100 Besucher bis 1.000: 1,2 Damen-WC, 0,8 Herren-WC, 1,2 Urinale), bei Camping und Alkohol deutlich mehr. Reinigung mehrmals täglich, nachts Kontrollrunde.\nTrinkwasser: an heißen Tagen rechnen Gäste mit mehreren Litern pro Person, mehrere Stellen ohne Wartezeit.\nSchatten: an heißen Tagen für einen relevanten Teil der Gäste gleichzeitig.',
    beispiel: 'Zelt mit 400 Sitzplätzen als Schatten- und Regenschutz, vier Wasserstellen mit je zwei Zapfhähnen, 60 Schließfächer am Eingang, Toiletten alle 2 Stunden gereinigt.',
    blocks: [
      H('Komfort und Grundversorgung'),
      TB(['Angebot', 'Umsetzung'], [['Schutz vor Regen und Hitze', '[Zelte, Pavillons, Schattenflächen mit Sitzplätzen]'], ['Chill-Areas abseits der Bühnen', '[Lage]'], ['Kostenloses Trinkwasser', '[Anzahl Stellen, Lage]'], ['Sanitäranlagen', '[Anzahl, Reinigungsplan, Reaktion bei Störungen]'], ['Schließfächer', '[Anzahl, Lage]'], ['Sonnencreme, Hüte an heißen Tagen', '[Ausgabe]'], ['Parken, Park-and-Ride, Shuttle', '[Kapazität, Takt]']]),
      N('Komfort ist auch Sicherheit. Schatten, Wasser und Ruhezonen beugen Hitzeschäden und Überforderung vor.')
    ] },

  { key: 'bs_gastro', dom: 'gaeste', title: 'Gastronomie', desc: 'Vielfalt, Allergene, alkoholfrei, Verteilung der Stände',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_lmiv_anhang_ii', 'q_6_gastg'],
    hilfe: 'Alkoholfreie Getränke: Mindestens ein alkoholfreies Getränk darf nicht teurer sein als das billigste alkoholische (Vergleich je Liter), Rechtsgrundlage § 6 GastG beziehungsweise Landesgaststättengesetz, Landesrecht prüfen.\nAllergenkennzeichnung der 14 Hauptallergene an jedem Stand. Jugendschutz: Aushang und Alterskontrolle (Aushang des Jugendschutzgesetzes).',
    beispiel: '28 Stände (18 Essen, 10 Getränke), Verteilung auf vier Zonen. Mehrweg-Becher mit 2 EUR Pfand, vegane und glutenfreie Optionen an mindestens fünf Ständen.',
    blocks: [
      H('Gastronomie'),
      C(['Vielfältiges Angebot mit gesunden, vegetarischen, veganen und glutenfreien Alternativen', 'Allergenkennzeichnung an allen Ständen', 'Mindestens ein alkoholfreies Getränk ist nicht teurer als das billigste alkoholische (Vergleich je Liter, Landesrecht prüfen)', 'Genug Stände, gleichmäßig über das Gelände verteilt, um Schlangen zu vermeiden', 'Regelmäßige Qualitätskontrollen', 'Mehrweggeschirr mit Pfand']),
      K([['Anzahl Stände', '[Essen / Getränke]'], ['Kontrollen durch', '[Name]']])
    ] },

  { key: 'bs_personal', dom: 'gaeste', title: 'Personal und Briefing', desc: 'Strukturierte Einweisung, tägliches Briefing, Reserve',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    beispiel: 'Briefing täglich um 12:00 Uhr (10 Minuten), Reserveliste mit 12 Personen. Alle Mitarbeitenden erhalten einen Geländeplan und eine Karte mit Notrufnummern.',
    blocks: [
      H('Personal'),
      L(['Alle Mitarbeitenden kennen ihre Aufgaben, den Lageplan, Infopoints, Ausgänge und Sanitätsstellen.', 'Sicherheits- und Notfallschulung durch ausgebildetes Personal von Sicherheits- und Sanitätsdienst.', 'Kurzes Briefing zu Beginn jedes Tages mit Änderungen und offenen Fragen.', 'Reserveliste für Ausfälle.', 'Auswahl nach fachlicher Eignung, Freundlichkeit, Teamfähigkeit und Belastbarkeit. Faire Bezahlung, Verpflegung und Unterkunft helfen bei der Gewinnung.', 'Sicherheitskräfte treten freundlich und gut erkennbar auf und setzen Regeln gegen Gewalt, Diskriminierung und Sexismus konsequent durch.'])
    ] },

  { key: 'bs_feedback', dom: 'gaeste', title: 'Preise, Feedback und Besucherbindung', desc: 'Preistransparenz, Feedback-System, Stärken ausbauen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    beispiel: 'Online-Umfrage nach der Veranstaltung mit Bewertung von 1 bis 5 je Bereich. Häufigste Kritik 2026: lange Wartezeiten an den Bars, Maßnahme 2027: zwei zusätzliche Ausschankstellen.',
    blocks: [
      H('Preise und Feedback'),
      L(['Preiserhöhungen offen begründen, etwa mit höheren Kosten für Technik, Gagen oder Sicherheit.', 'Preis und Erlebnis müssen zueinander passen.', 'Preisstufen (Early Bird, Vorverkauf, Abendkasse) und Ticketarten anbieten.', 'Ein Feedbacksystem einrichten und positives wie negatives Feedback auswerten.', 'Wer ein gutes Niveau erreicht hat, muss es halten. Viele Gäste kommen jedes Jahr und erwarten, dass Kritik ernst genommen wird.']),
      TB(['Bereich', 'Bewertung (1 bis 5)', 'Häufigste Kritik', 'Maßnahme'], [['Organisation und Information', '', '', ''], ['Programm', '', '', ''], ['Sicherheit', '', '', ''], ['Komfort und Sanitär', '', '', ''], ['Gastronomie', '', '', ''], ['Preise', '', '', ''], ['Personal', '', '', '']]),
      N('Grundlage: Studien zum Festivalmanagement (Bauer/Naber u. a., IST-Hochschule für Management, utzverlag 2022 bis 2026). Zahlen stammen aus Stichproben und dienen der Einordnung, sie ersetzen keine eigene Erhebung.')
    ] },

  { key: 'sk_awareness', dom: 'gaeste', title: 'Awareness im Sicherheitskonzept', desc: 'Kurzfassung für das Sicherheitskonzept mit Verweisen auf das Awareness-Konzept',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Der Baustein enthält keine eigenen Angaben: Alle Namen, Standorte, Funkkanäle und Zeiten stehen im ausführlichen Awareness-Konzept (Bausteine Awareness-Team, Anlaufstellen, Codewort). Hier nur die Fundstelle eintragen, damit sich nichts widerspricht.\nWird das ausführliche Konzept nicht beigelegt, die Eckdaten aus den genannten Bausteinen in die rechte Spalte übernehmen.',
    beispiel: 'Awareness-Team: Kapitel 8.2 des Awareness-Konzepts (Anlage A9). Awareness-Point und Safer Space: Kapitel 8.4, Standorte auf dem Lageplan A1.',
    blocks: [
      H('Awareness'),
      T('Zum Schutz vor Grenzüberschreitungen, Diskriminierung und sexualisierter Gewalt ist ein Awareness-Konzept Teil dieses Sicherheitskonzepts. Es gehört zu den Schutzpflichten des Veranstalters gegenüber den Gästen. Die Einzelheiten stehen im Awareness-Konzept [Anlage].'),
      TB(['Thema', 'Fundstelle im Awareness-Konzept'], [['Awareness-Team: Anzahl, Einsatzzeiten, Erkennungsmerkmal', 'Awareness-Team, Rollen und Befugnisse [Kapitel]'], ['Hauptansprechperson und Funkkanal', 'Awareness-Team, Rollen und Befugnisse [Kapitel]'], ['Awareness-Point und Safer Space mit Standorten', 'Anlaufstellen und Safer Space [Kapitel], Lageplan [Anlage]'], ['Codewort', 'Codewort und niedrigschwellige Hilfe [Kapitel]'], ['Verhaltenskodex', 'Werte- und Verhaltenskodex [Kapitel], verankert in [AGB / Ticketbedingungen]'], ['Zusammenarbeit mit Security, Sanität und Polizei', 'Zusammenarbeit mit Security, Sanität und Polizei [Kapitel]']]),
      L(['Zuständigkeiten zwischen Awareness, Security, Sanität und Polizei sind abgegrenzt, Weiterleitungen geregelt.', 'Alle Mitarbeitenden werden im Briefing über Team, Standorte und Codewort informiert.', 'Dunkle Bereiche werden beleuchtet, Sanitärbereiche regelmäßig auf versteckte Kameras geprüft.'])
    ] },

  { key: 'aw_wirkung', dom: 'gaeste', title: 'Wirkung und Sichtbarkeit von Awareness', desc: 'Was Studien zeigen, Framing, Washing, zehn Kommunikationspunkte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_scariot_2024', 'q_festival_butke_2026', 'q_festival_perzinger_2026'],
    hilfe: 'Als Begründung im Konzept nutzen, nicht als Garantie. Die Studien sind klein oder selbstselektiert (siehe Stichproben), die Richtung ist aber stimmig.',
    blocks: [
      H('Wirkung und Sichtbarkeit'),
      TB(['Befund', 'Studienwert, Stichprobe'], [['Ein vorhandenes Konzept allein verändert das Sicherheitsgefühl nicht messbar; ein Awareness-Text senkte die allgemeine Sicherheitseinschätzung leicht (Framing)', 'Experiment, n=210, 2023'], ['Begriff bekannt, Angebot aber nur von knapp der Hälfte tatsächlich bemerkt, meist vor Ort', 'Befragung, n=114, 2024, selbstselektiert'], ['Mit Team vor Ort: mehr Gäste allein unterwegs, mehr würden eingreifen; manche fühlen sich beobachtet', 'n=114, 2024'], ['Awareness-Konzepte bekannt: leicht höheres Sicherheitsgefühl', 'Befragung, n=818, 2023']]),
      L(['Hilfe betonen statt Gefahren: Kommunikation so formulieren, dass sie Angebote nennt und nicht Risiken ausmalt.', 'Awareness nicht auf Plakate reduzieren (Awareness-Washing): Team, Meldewege und Auswertung müssen real existieren.', 'Auch Crew und Personal einbeziehen, auch außerhalb der Festivaltage.', 'Konzept an die konkrete Veranstaltung anpassen, nicht schematisch übernehmen.'], false),
      T('Zehn Kommunikationspunkte aus einer Medienanalyse der größten Open-Airs: durchgängige Strategie; Wiederholung und angepinnte Beiträge; anonyme Meldewege; einheitliche Symbole; Artists als Multiplikatoren; langfristige externe Partner; laufende Schulung der Security; App mit Notruf samt Standort; mehr Teams und Anlaufpunkte, auch auf dem Camping; Reflexion hinter den Kulissen.')
    ] },

  { key: 'aw_praxis', dom: 'gaeste', title: 'Awareness: Organisation, Vergütung und Schutzräume', desc: 'Getrennt oder integriert, Bezahlung, Einlass, Räume, Kameras',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_abt_2026', 'q_festival_perzinger_2026', 'q_festival_butke_2026', 'q_festival_wiegand_2026'],
    hilfe: 'Zusätzlich zu den Bausteinen Team, Orte und Gelände. Frauenzonen und Kameras je nach Festival prüfen und mit Rechtsberatung klären.',
    blocks: [
      H('Organisation und Schutzräume'),
      L(['Awareness und Security getrennt oder integriert führen, jeweils mit klarer Abstimmung und gemeinsamem Briefing (Schweizer Clubkultur: beide Modelle, Abstimmung entscheidend).', 'Faire Vergütung budgetieren; die Arbeit ist emotional fordernd und wird sonst oft prekär bezahlt. Einheitliche Standardschulung gibt es nicht, Workshops werden geschätzt.', 'Gäste am Einlass freundlich auf Hilfeangebote hinweisen; weibliche und diverse Einlasskräfte einsetzen.', 'Raumgestaltung: ausreichend Licht, Sitzplätze, Rückzugsorte; Line-up und Playlist mit Blick auf Vielfalt.', 'Schutzräume nach Bedarf: Frauen- oder FLINTA-Bereiche und eigene Camps (Beispiele: Glastonbury, Donauinselfest, Nova Rock).', 'Duschen und Sanitärbereiche auf versteckte Kameras prüfen; es gab dokumentierte Fälle auf mehreren Festivals.', 'Öffentliche Nachbetrachtung: Zahl und Art der Vorfälle sowie Konsequenzen veröffentlichen.']),
      N('Veranstalter haben Obhuts- und Schutzpflichten gegenüber ihren Gästen; eine gesetzliche Pflicht zu einem Awareness-Konzept gibt es nach der Studie nicht, wird aber diskutiert.'),
      N('Gästewünsche aus Freitexten (Studienwert, Stichprobe: n=818): kompetente Security, Safe Spaces, Drug-Checking, mehr Frauentoiletten, kostenloses Trinkwasser, strengere Einlasskontrollen, Brandschutz auf dem Camping.')
    ] },

  { key: 'bf_kommune', dom: 'gaeste', title: 'Kommunale Verankerung von Barrierefreiheit', desc: 'Anforderungskatalog, Aktionsplan, Zuständigkeit, Budget',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_prange_2023'],
    hilfe: 'Gedacht für Kommunen und Veranstalter in kommunaler Trägerschaft. Mit Selbsthilfeverbänden gemeinsam erarbeiten.',
    blocks: [
      H('Verankerung in der Kommune'),
      L(['Anforderungskatalog der Kommune für externe Veranstalter, gemeinsam mit Betroffenen und Veranstaltern erarbeitet.', 'Einbettung in einen Aktionsplan Inklusion.', 'Beauftragte Person als feste Ansprechstelle.', 'Jährliches Mindestbudget, politisch beschlossen.', 'Pilotprojekt starten und die Erfahrungen auf weitere Veranstaltungen übertragen.']),
      K([['Beauftragte Person', '[Name]'], ['Anforderungskatalog beschlossen am', '[Datum]'], ['Jahresbudget', '[EUR]']]),
      N('Grundlage: Interviews zu Strandveranstaltungen (Studienwert, Stichprobe: 11 Interviews mit Tourismusorten und Agenturen, 5.000 bis 40.000 Gäste).')
    ] },

  { key: 'bf_ticketshop', dom: 'gaeste', title: 'Ticketshop, Website und Sprache', desc: 'CAPTCHA, Drittanbieter, BFSG, Textzoom, Gendern',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_diefenbach_2023', 'q_festival_diefenbach_2025'],
    hilfe: 'Realistisches Ziel ist WCAG 2.1 AA. Den Ticketdienstleister vertraglich auf Barrierefreiheit verpflichten. Das BFSG gilt seit Juni 2025 für Online-Handel; im Einzelfall rechtlich prüfen.',
    blocks: [
      H('Ticketshop und Website'),
      L(['Keine CAPTCHAs ohne barrierefreie Alternative; Formulare und PDFs mit Screenreader bedienbar.', 'Drittanbieter-Shops prüfen und vertraglich auf Barrierefreiheit verpflichten.', 'Text bis 200 Prozent vergrößerbar, Bedienung per Tastatur, sichtbarer Fokus, saubere Überschriftenstruktur.', 'Alt-Texte für alle Bilder inklusive Sponsorenlogos; Hinweise wie "ausverkauft" nicht als Bild.', 'Seite zur Barrierefreiheit höchstens einen Klick von der Startseite entfernt.', 'Geschlechtergerechte Sprache: Der Blinden- und Sehbehindertenverband empfiehlt den Stern vor dem Doppelpunkt, alternativ neutrale Formulierungen.', 'Begleittickets zählen: Sie geben einen groben Anhaltspunkt, wie viele Gäste mit Behinderung kommen.']),
      N('Befunde (Studienwert, Stichprobe): Von den 26 geprüften Kriterien erfüllten Metal-Festival-Websites 14 bis 17 (fünf Festivals); laut WebAIM 2023 weisen 96,3 Prozent der meistbesuchten Startseiten Fehler auf.')
    ] },

  { key: 'bf_gelaende_plus', dom: 'gaeste', title: 'Kabelbrücken, Podeste und Symbolik', desc: 'Details zu Barrieren im Gelände und in der Ansprache',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_prange_2023', 'q_festival_diefenbach_2023'],
    hilfe: 'Ergänzt den Baustein zu Wegen und Plätzen. Auf Strandveranstaltungen zusätzlich Bauhof, DLRG und Naturschutzbehörde einbinden.',
    blocks: [
      H('Weitere Details im Gelände'),
      L(['Kabelbrücken können selbst Barrieren sein: lieber zwei kleine, flache Brücken statt einer hohen; Überkopfbrücken hoch genug für den Rettungsdienst.', 'Podest: Wendekreis für Elektrorollstühle, Servicepersonal, Sitzplätze, Transfer zwischen Bereichen und zum Parkplatz.', 'Podeste möglichst nah an der Bühne, damit auch Gäste mit Restsehvermögen etwas sehen.', 'Brandschutzauflagen so umsetzen, dass Gäste nicht gegen ihren Wunsch auf das Podest verwiesen werden.', 'Rollstuhlsymbol allein wirkt auf andere Gruppen ausgrenzend; Bereich einladend benennen.', 'Toiletten kontrastreich gestalten und sauber halten; Langstock-Nutzer brauchen freie Wege.', 'Strand: Geräte und Stege vom Bauhof, Baderollstühle von der DLRG, normale Leihrollstühle als Ersatz; verankerte Stege brauchen eine Genehmigung der Naturschutzbehörde.', 'Fremdpersonal (mehrere Tausend Kräfte) per Kurzmodul und Ansprechperson briefen.']),
      N('Hinweis: Eine Ermäßigung oder ein Freiticket für Begleitpersonen ist eine freiwillige Leistung des Veranstalters; aus dem Merkzeichen B folgt kein Rechtsanspruch auf Gratis-Eintritt.', 'warn')
    ] },

  { key: 'bs_qualitaet', dom: 'gaeste', title: 'Was Zufriedenheit und Loyalität treibt', desc: 'Rangfolge der Einflussfaktoren, Einlass und Ströme',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_michel_2024'],
    hilfe: 'Als Prioritätenliste für Budget und Personal nutzen: zuerst Organisation und Kommunikation, dann Programm. Die Studie stützt sich überwiegend auf ein einzelnes großes Rockfestival.',
    blocks: [
      H('Einflussfaktoren der Zufriedenheit'),
      TB(['Faktor', 'Einfluss (Beta)'], [['Organisation und Kommunikation', '0,34'], ['Programm', '0,21'], ['Sicherheit', '0,11'], ['Komfort', '0,09'], ['Preise', '0,08'], ['Gastronomie', '0,07'], ['Personal', '0,06'], ['Merchandise', 'nicht signifikant']]),
      N('Studienwert, Stichprobe: Befragung von 3.503 Gästen (von 6.411 begonnenen), 113 Festivals, davon 69 Prozent bezogen auf Rock am Ring. Zufriedenheit wirkt signifikant auf die Loyalität.'),
      L(['Mehrere Einlassbereiche, Wellenbrecher und eine Personenstromsimulation einplanen.', 'Ticketzahl je Bereich begrenzen, Rettungszufahrten freihalten, nur gültige Tickets zulassen.', 'Mitbringregeln begründen (Müll, Sicherheit); ÖPNV-Kombiticket mit Verlosung anbieten.', 'Merchandise: Größen, Bestand und Qualität sichern, auch wenn der Einfluss auf die Zufriedenheit gering ist.'])
    ] },

  { key: 'bs_zielgruppe', dom: 'gaeste', title: 'Zielgruppenprofil Festivalgäste', desc: 'Alter, Ausgaben, Prioritäten, Verhalten',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_rose_2025', 'q_festival_hutzel_2025'],
    hilfe: 'Eigene Besucherdaten haben Vorrang; die Studienwerte dienen als Vergleich. Die Hutzel-Erhebung ist von 2013 und stammt von einem einzigen Festival.',
    blocks: [
      H('Zielgruppenprofil'),
      TB(['Kennwert', 'Studienwert, Stichprobe'], [['Metal-Fans: Ø 38 Jahre, 65 % männlich, etwa 40 % Bachelor, Ø 8 Konzerte und 1 bis 2 Festivals pro Jahr', 'Befragung, n>6.000'], ['Festivalgäste Summer Breeze 2013: Ø 25,5 Jahre, 69 % Wiederkehrer', 'Befragung, n=641'], ['Ausgaben auf dem Gelände Ø 131 EUR, 89 % bis 200 EUR', 'n=641, 2013'], ['Wichtigkeit: Musik vor Freunden, dann Kommunikation, Trinken, Essen', 'n=641, 2013'], ['Getrunken wird überwiegend auf dem Campingplatz', 'n=641, 2013']]),
      L(['Kurze Wege, faire Preise, ausreichend Sanitäranlagen und ernst genommene Beschwerden prägen die Zufriedenheit.', 'Ein erreichtes Niveau halten: Gäste bemerken Verschlechterungen schnell.', 'Security und Polizei stärken das Sicherheitsgefühl.', 'Blind Ticketing (Verkauf vor Bekanntgabe des Line-ups) setzt hohes Vertrauen in das Festival voraus.'])
    ] }
];
