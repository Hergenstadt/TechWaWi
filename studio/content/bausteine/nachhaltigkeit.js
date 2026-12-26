'use strict';
// Bausteine der Domäne „Nachhaltigkeit“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'na_ziele', dom: 'nachhaltigkeit', title: 'Nachhaltigkeitsziele', desc: 'Handlungsfelder, SMART-Ziele, Verantwortliche',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Kennzahlen zur Orientierung: Restmüll in kg je Gast und Tag, Anteil ÖPNV- und Radanreise in %, Dieselverbrauch in Liter, Strom in kWh je Gast. Vorjahreswerte als Basis erheben, Ziele daran messen.',
    blocks: [
      H('Nachhaltigkeitsziele'),
      T('Nachhaltigkeit wirkt nur glaubwürdig, wenn sie ganzheitlich angelegt ist. Einzelne Aktionen ohne Gesamtkonzept erreichen wenig. Ziele werden spezifisch, messbar, attraktiv, realistisch und terminiert formuliert.'),
      TB(['Handlungsfeld', 'Ziel', 'Kennzahl', 'Bis'], [['Anreise', '[z. B. Anteil ÖPNV-Anreise um 30 % steigern]', '[Kombiticket-Quote, Befragung]', '[Jahr]'], ['Abfall', '[z. B. Einwegbecher vollständig ersetzen]', '[kg Restmüll je Gast]', '[Jahr]'], ['Gastronomie', '[z. B. regionale und vegetarische Angebote]', '[Anteil]', '[Jahr]'], ['Energie', '[z. B. Netzstrom statt Aggregat]', '[kWh, Liter Diesel]', '[Jahr]'], ['Sanitär', '[z. B. Trockentoiletten]', '[Anzahl]', '[Jahr]'], ['Merchandise', '[z. B. fair produziert]', '[Anteil]', '[Jahr]']]),
      K([['Verantwortlich Nachhaltigkeit', '[Name]']])
    ] },

  { key: 'na_nudging', dom: 'nachhaltigkeit', title: 'Nudging statt Verbote', desc: 'Prozessmodell in vier Phasen, zwölf Schritte',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Verhalten anstoßen statt verbieten'),
      T('Festivals sind emotionale, wertebasierte Orte. Sanfte Anstöße, sogenannte Nudges, eignen sich hier besonders, weil sie die Wahlfreiheit lassen und spielerisch wirken. Sie ergänzen Regeln, ersetzen sie aber nicht.'),
      TB(['Phase', 'Schritte'], [['Ist-Analyse', '1. Bedürfnisse der Gäste und ökologische Handlungsfelder verstehen · 2. Rahmenbedingungen prüfen (Ressourcen, Radwege, Bahnanbindung) · 3. SMART-Ziel festlegen'], ['Planung', '4. Beispiele guter Praxis recherchieren · 5. Passenden Wirkmechanismus wählen (Voreinstellung, soziale Norm, Vereinfachung) · 6. Gäste beteiligen (Workshop, Umfrage) · 7. Partner einbinden (Verkehrsbetriebe, Lieferanten, Social-Media-Team)'], ['Umsetzung', '8. Spielerisch verpacken · 9. Botschafter einsetzen (Artists, Influencer) · 10. Zeitnah umsetzen, Nutzen und vermeidbare Verluste kommunizieren'], ['Erfolgskontrolle', '11. Wirkung beobachten, Feedback einholen · 12. Weiterentwickeln, verwerfen oder anpassen']]),
      H('Beispiele', 2),
      L(['Voreinstellung im Ticketshop: Ticket mit ÖPNV-Anteil oder Nachhaltigkeitspass, abwählbar.', 'Belohnung für nachhaltige Anreise, etwa ein besonders schöner Campingplatz.', 'Gut sichtbare Anzeigetafel, wie viel Einwegmüll durch Mehrweg schon gespart wurde. Das stärkt das Gefühl, gemeinsam etwas zu bewirken.', 'Eingängige Slogans an Rückgabestellen, die zur Stimmung passen.', 'Nachhaltigkeitsbotschafter auf dem Campingplatz, Wettbewerb um den saubersten Platz.']),
      N('Materielle Anreize können Fehlanreize setzen. Beim Müllpfand wird manchmal absichtlich mehr Müll produziert. Wirkung beobachten und nachsteuern.', 'warn')
    ] },

  { key: 'na_erfolg', dom: 'nachhaltigkeit', title: 'Erfolgsfaktoren und Kommunikation', desc: '16 Erfolgsfaktoren, soziale Ansteckung, Spillover',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Erfolgsfaktoren'),
      TB(['Faktor', 'Faktor'], [['Lebensweltbezug', 'Partizipation'], ['Kontextsensibilität', 'Reflexivität'], ['Transparenz', 'Grad der Freiwilligkeit'], ['Kreativität', 'Attraktivität'], ['Einfachheit und Bequemlichkeit', 'Folgenabschätzung'], ['Erkennbarer Mehrwert', 'Interne und externe Vernetzung'], ['Erfahrungsaustausch', 'Maßnahmen bündeln'], ['Künstler einbinden', 'Kontinuität']]),
      L(['Menschen orientieren sich am Verhalten der Mehrheit. Sichtbar umweltbewusstes Verhalten steckt an, sichtbares Fehlverhalten aber auch. Sauberkeit und regelmäßiges Reinigen senken die Hemmschwelle, Müll liegen zu lassen.', 'Positive, aktivierende Botschaften wirken besser als Verbote.', 'Kommunikation nahbar und glaubwürdig, auch auf Social Media und im Newsletter.', 'Ziel ist, dass Gäste das Verhalten in ihren Alltag mitnehmen.'])
    ] },

  { key: 'na_massnahmen', dom: 'nachhaltigkeit', title: 'Maßnahmen nach Handlungsfeldern', desc: 'Anreise, Abfall, Gastronomie, Bildung',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Maßnahmen'),
      C(['ÖPNV-Kombiticket, Sonderfahrten, Shuttle vom Bahnhof, abgestimmte Fahrpläne', 'Fahrradverleih, sichere Radwege und Fahrradparkplätze, Carsharing', 'Mehrweggeschirr und Becher mit Pfand, keine Einwegverpackungen', 'Genug Müllstationen, regelmäßige Reinigung durch Personal', 'Regionale und Bio-Lebensmittel', 'Langlebige statt kurzlebiger Werbegeschenke', 'Infostand zu Nachhaltigkeit, Kooperation mit Umweltinitiativen', 'Mitarbeitende zu Nachhaltigkeit informieren']),
      N('Grundlage: Studien zum Festivalmanagement (Bauer/Naber u. a., IST-Hochschule für Management, utzverlag 2022 bis 2026). Zahlen stammen aus Stichproben und dienen der Einordnung, sie ersetzen keine eigene Erhebung.')
    ] },

  { key: 'na_recht', dom: 'nachhaltigkeit', title: 'Mehrwegpflicht und Pfandsysteme', desc: 'Rechtsrahmen, Systemwahl, Fehlanreize',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_festival_seppelfricke_2025', 'q_festival_assmann_2022'],
    hilfe: 'Die Schwellenwerte der Mehrwegangebotspflicht aktuell prüfen und mit dem Pfandsystem-Anbieter klären, ob die Gastro-Betriebe unter die Pflicht fallen.',
    blocks: [
      H('Mehrweg und Pfand'),
      L(['Seit 1.1.2023 gilt die Mehrwegangebotspflicht für To-go-Speisen und -Getränke; kleine Betriebe sind ausgenommen, müssen aber mitgebrachte Behälter befüllen und darauf hinweisen. Rahmen: EU-Einwegkunststoff-Richtlinie von 2019.', 'Mehrwegbehälter erreichen laut Studie bis zu rund 1.000 Nutzungen.', 'Mischsysteme aus Einweg und Mehrweg sind fragwürdig, weil sie das Verhalten verwässern.', 'Pfand kann Fehlanreize setzen: Ein Festival verzichtet bewusst auf Müllpfand, weil Gäste Müll von anderen einsammelten oder wegwarfen.', 'Verhaltensänderung braucht Zeit: sechs Phasen nach Matthies; soziale Ansteckung, gemeinsame Selbstwirksamkeit und ein Kipppunkt helfen.', 'Give-aways und Alkohol als Belohnung können Müll und Konsum erhöhen und sind deshalb ungeeignet.']),
      N('Mengenbezug: Ein sehr großes Metal-Festival erzeugte rund 590 Tonnen Abfall pro Ausgabe (Studienwert, Fallangabe 2019, ein Festival).')
    ] }
];
