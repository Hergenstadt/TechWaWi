'use strict';
// Bausteine der Domäne „Sicherheit und Ordnung“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'vs_ordnung', dom: 'sicherheit', title: 'Ordnungsdienstkonzept und Akkreditierung', desc: 'Leitung, Aufgaben, Zutritt, Hausrecht',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxiswert'],
    hilfe: 'Der Dienstleister braucht die Erlaubnis nach § 34a GewO, die Kräfte mindestens die Unterrichtung. {{w:ordnungsdienst.sachkunde_grossveranstaltung}}\nPositionen: jeder Ein- und Ausgang, Bühnengraben bei Konzerten (Richtwert 1 Kraft je 3 bis 5 m Barriere), Rettungswege, Sanitärbereiche.\nTragen Sie Nachweise (Erlaubnis, Haftpflicht, Unterrichtungsnachweise der Kräfte) vor der Veranstaltung ein und lassen Sie sich eine Namensliste geben.',
    beispiel: 'Ordnungsdienstleiter Herr Muster (Sicherheit GmbH, Erlaubnis § 34a GewO vom 03.2024), 24 Kräfte, davon 6 am Haupteingang mit Taschenkontrolle, 8 im Bühnengraben und Vorfeld, 6 an Rettungswegen und Zufahrt, 4 Springer. Hausrecht übertragen für das gesamte umfriedete Gelände.',
    blocks: [
      H('Leitung und Akkreditierung des Ordnungsdienstes'),
      L(['Der Ordnungsdienst steht unter der Leitung eines vom Veranstalter schriftlich beauftragten, fachlich und persönlich geeigneten Ordnungsdienstleiters, der dem Veranstaltungsleiter untersteht. Der Umfang des übertragenen Hausrechts wird in der Beauftragung geregelt.', 'Aufgaben des Ordnungsdienstleiters und seiner Kräfte: Durchsetzung von Hausordnung und Sicherheitsvorschriften, Überwachung der Zutrittsberechtigungen, Einlasskontrollen, Freihalten von Flucht- und Rettungswegen und Flächen für Einsatzfahrzeuge, Vermeidung zu hoher Besucherdichten und geordnete Räumung im Gefahrenfall.', 'Anzahl, Positionierung, Aufgaben, Ausstattung und Befähigung der Kräfte werden dokumentiert. Bewachungstätigkeiten richten sich nach den gewerberechtlichen Vorschriften (§ 34a GewO).', 'Bei erhöhtem Risiko entsteht ein Akkreditierungskonzept mit Zutritts- und Sicherheitsbereichen, Berechtigungsstufen, einem Zutrittssystem und dem Akkreditierungsverfahren, möglichst mit der Polizei abgestimmt.']),
      TB(['Bereich', 'Position', 'Kräfte', 'Aufgabe'], [['[Haupteingang]', '[Plan A3]', '[Anzahl]', 'Einlasskontrolle'], ['[Bühnenbereich]', '[Plan A3]', '[Anzahl]', 'Besucherdichte, Abschrankung'], ['[Rettungsweg]', '[Plan A3]', '[Anzahl]', 'Freihalten, Räumung']]),
      K([['Ordnungsdienstleiter/in', '[Name, Telefon]'], ['Dienstleister', '[Firma, Nachweis § 34a]'], ['Akkreditierung', '[Stufen, Verfahren]']])
    ] },

  { key: 'st_sk_schluessel', dom: 'sicherheit', title: 'Sicherheitskräfteschlüssel', desc: 'Bewertung in fünf Merkmalen, Schlüssel nach Punkten und Rechnung der Kräfte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_leitfaden_landesverwaltungsamt_sachsen', 'q_praxiswert'],
    hilfe: 'Ordnen Sie jede der fünf Zeilen einer Kategorie zu (I gering = 1 Punkt, II mittel = 2, III hoch = 3). Im Zweifel wählen Sie die höhere Kategorie und begründen sie. Die Summe liegt zwischen 5 und 15 Punkten.\nBeispiel für die Rechnung: Summe 11 Punkte ergibt 1 Kraft je 200 Besucher, bei 2.500 gleichzeitig Anwesenden sind das 2.500 ÷ 200 = 12,5, also 13 Kräfte (aufrunden).\nDer Schlüssel ist eine Empfehlung. Einlass, Rettungswege, Zufahrten und Bühnengraben werden unabhängig vom Ergebnis zusätzlich betrachtet ({{w:ordnungsdienst.mindestbesetzung}}). Stimmen Sie das Ergebnis mit Polizei und Behörde ab.',
    beispiel: 'Stadtfest am Samstag: Veranstaltungsart II (Stadtteilfest), Publikum I (Familien), Tageszeit II (Abend bis 22 Uhr), Alkohol II (mittel), Gelände I (übersichtlich) = 8 Punkte, Schlüssel 1 Kraft je 400 Besucher. Bei 3.000 gleichzeitig Anwesenden ergeben sich 8 Kräfte, dazu 4 Kräfte für Einlass und Rettungswege.',
    blocks: [
      H('Sicherheitskräfteschlüssel'),
      T('Der Sicherheitskräfteschlüssel ermittelt aus fünf Merkmalen der Veranstaltung eine Punktzahl und daraus die Zahl der Sicherheitskräfte je Besucher. Je Zeile wird die zutreffende Kategorie markiert.'),
      { type: 'matrix', cols: ['', 'Kategorie I (1 Punkt)', 'Kategorie II (2 Punkte)', 'Kategorie III (3 Punkte)'], rows: [['Veranstaltungsart', 'Markt, Informationsveranstaltung, Sport- oder Familienfest', 'Volksfest, Schlagerkonzert, Stadtteilfest', 'Disco oder discoähnlich, Rock- oder Techno-Konzert'], ['Publikumsstruktur', 'Familien, jede Altersgruppe vertreten', 'Erwachsene (Alter von Mitte/Ende 20 bis 60)', 'Jugendliche (Alter bis Mitte 20)'], ['Tag / Nachtzeit', 'Tagesveranstaltung', 'Abendveranstaltung (bis 22:00 Uhr)', 'Nachtveranstaltung'], ['Alkoholkonsum', '0 bis gering', 'mittel', 'hoch'], ['Übersichtlichkeit des Veranstaltungsgeländes einschließlich genutzter baulicher Anlagen', 'gut', 'mittelmäßig', 'schwer überschaubar, verwinkelt']], fills: {  }, marks: [] },
      H('Schlüssel', 2),
      { type: 'matrix', cols: ['Errechnete Punkte', 'Sicherheitskräfteschlüssel'], rows: [['5 bis 6', 'Mindestbesetzung: keine zusätzliche Verstärkung nach Schlüssel, Einlass, Rettungswege und eine Ansprechperson bleiben besetzt'], ['7 bis 9', '1 Sicherheitskraft pro 400 Besucher'], ['10 bis 12', '1 Sicherheitskraft pro 200 Besucher'], ['13 bis 15', '1 Sicherheitskraft pro 100 Besucher']], fills: {  }, marks: [] },
      T('Die Besucherzahlen beziehen sich auf die jeweils gleichzeitig anwesenden Besucher.'),
      H('Rechnung', 2),
      K([['Errechnete Punktzahl', '[Summe]'], ['Sicherheitskräfteschlüssel', '[1 Kraft je Besucher]'], ['Gleichzeitig anwesende Besucher', '[Zahl]'], ['Sicherheitskräfte nach Schlüssel', '[Zahl, aufgerundet]'], ['davon Zufahrtsüberwachung', '[Zahl]'], ['Zusätzlich besetzte Positionen', '[Einlass, Rettungswege, Bühnengraben]']]),
      N('Die Bewertung und der Schlüssel beziehen sich auf Referenzwerte der Publikation „Sicherheitskonzepte für Großveranstaltungen, Leitfaden für die kommunale Praxis“ (Stand Juli 2019), herausgegeben durch das Landesverwaltungsamt Sachsen-Anhalt, Stabsstelle Kommunikation. Es handelt sich um eine Empfehlung.')
    ] }
];
