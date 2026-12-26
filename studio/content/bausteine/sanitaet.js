'use strict';
// Bausteine der Domäne „Sanität und Hygiene“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB } = require('../helfer');

module.exports = [
  { key: 'hy_basis', dom: 'sanitaet', title: 'Verantwortung und Rechtsgrundlagen', desc: 'Wer haftet, welche Vorschriften gelten',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_praxis'],
    hilfe: 'Lebensmittelhygiene: VO (EG) 852/2004 und LMHV. Personen, die gewerbsmäßig mit leicht verderblichen Lebensmitteln umgehen, brauchen die Erstbelehrung nach § 43 IfSG vom Gesundheitsamt. Vereinsfeste mit Ehrenamtlichen: Belehrung durch den Verein dokumentieren.\nRechtzeitig mit der Lebensmittelüberwachung abstimmen, meist 2 bis 4 Wochen vorher.',
    blocks: [
      H('Verantwortung und Rechtsgrundlagen'),
      T('Wer Lebensmittel herstellt, behandelt oder abgibt, trägt die Verantwortung für deren Sicherheit und haftet zivil- und strafrechtlich. Das gilt auch für ehrenamtliche Veranstalter und für Veranstaltungen ohne Gewinnerzielung.'),
      L(['Grundlagen: Verordnung (EG) Nr. 178/2002 (Basisverordnung), Verordnung (EG) Nr. 852/2004 (Lebensmittelhygiene), Lebensmittelhygiene-Verordnung (LMHV), Infektionsschutzgesetz (§§ 42, 43) und Lebensmittelinformationsverordnung (EU) Nr. 1169/2011.', 'Für gelegentliche Veranstaltungen im kleinen Rahmen, insbesondere zu gemeinnützigen Zwecken, bestehen Ausnahmen bei Hygiene und Kennzeichnung. Ob sie gelten, klärt die untere Lebensmittelüberwachungsbehörde.', 'Kriterien dafür sind Regelmäßigkeit und Organisationsgrad, Dauer, Besucherzahl, Bewerbung, Gemeinnützigkeit und ob Privatpersonen oder Ehrenamtliche die Speisen zubereiten.', 'Die Basisverordnung, die LMHV und die Produkthaftung gelten immer.']),
      K([['Hygieneverantwortliche/r', '[Name, Telefon]'], ['Untere Lebensmittelüberwachungsbehörde', '[Dienststelle, Telefon]'], ['Gesundheitsamt', '[Dienststelle, Telefon]'], ['Behörde informiert / Ausnahme bestätigt', '[ja / nein, Datum]']]),
      N('Die Inhalte orientieren sich an den Leitfäden der Landesbehörden (u. a. Baden-Württemberg) und sind keine Rechtsberatung. Landesrecht und Auflagen der Behörde vor Ort sind maßgeblich.')
    ] },

  { key: 'hy_stand', dom: 'sanitaet', title: 'Verkaufsstand und Zubereitungsbereich', desc: 'Boden, Dach, Handwaschplatz, Kühlung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_leitfaden_bw'],
    hilfe: 'Handwaschplatz mit fließendem warmem Wasser, Seife und Einmalhandtüchern an jedem Stand mit offenen Lebensmitteln.\nUntergrund befestigt oder abgedeckt, Spuckschutz zur Kundenseite.',
    blocks: [
      H('Verkaufsstand und Zubereitungsbereich'),
      K([['Standort / Untergrund', '[befestigt, sauber zu halten]'], ['Überdachung / Abschirmung', '[Zelt, Seitenwände, Spuckschutz]'], ['Handwaschplatz', '[Standort, Warmwasser ja / nein]'], ['Kühlung', '[Geräte, Standort ohne direkte Sonne]']]),
      L(['Der Boden ist befestigt und sauber zu halten. Stände sind überdacht und seitlich und rückwärtig geschützt, damit Staub, Gerüche, Insekten, Wetter, Rauch und Abfälle die Lebensmittel nicht verunreinigen.', 'Offene Lebensmittel sind zum Publikum hin abgeschirmt (Spuckschutz) oder ausreichend weit entfernt, idealerweise mehr als 1,5 m.', 'Wände und Arbeitsflächen sind glatt, abwaschbar, korrosionsfest und nicht giftig, bei leicht verderblichen Lebensmitteln auch desinfizierbar.', 'Eine leicht erreichbare Handwaschgelegenheit mit Trinkwasser, Flüssigseife und Einmalhandtüchern ist vorhanden, bei leicht verderblichen Lebensmitteln möglichst mit Warmwasser.', 'Kühlgeräte stehen so, dass sie ausreichend kühlen. Geräte mit Schauglas stehen nicht in der prallen Sonne.', 'Verpackungspapier ist sauber und farbecht und auf der Lebensmittelseite weder beschrieben noch bedruckt. Zeitungspapier und gebrauchte Kartons sind nicht zulässig.']),
      { type: 'image', file: '', caption: '[Standplan einfügen]', size: 'full' }
    ] },

  { key: 'hy_wasser', dom: 'sanitaet', title: 'Trinkwasser, Abwasser, Abfall, Toiletten', desc: 'Versorgung und Entsorgung am Stand',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_leitfaden'],
    blocks: [
      H('Trinkwasser, Abwasser, Abfall und Toiletten'),
      L(['Wasser für Lebensmittel, Händewaschen und Reinigung hat Trinkwasserqualität und stammt möglichst aus einer an die öffentliche Versorgung angeschlossenen Entnahmestelle. Eine zeitweilige Wasserverteilung wird dem Gesundheitsamt so früh wie möglich schriftlich mitgeteilt.', 'Schläuche und Behälter sind für Trinkwasser zugelassen (Kennzeichnung DVGW W 270, KTW). Gartenschläuche sind nicht zulässig. Leitungen werden vor dem ersten Gebrauch mindestens 5 Minuten gespült.', 'Abwasser wird in das öffentliche Netz eingeleitet oder in geschlossenen Behältern bis zum Abtransport verwahrt. Ausnahmen bedürfen der Genehmigung.', 'Abfälle werden rasch von den Lebensmitteln getrennt, dichte Behälter stehen so, dass Geruch die Lebensmittel nicht beeinträchtigt. Speiseabfälle gehören nicht in die Biotonne.', 'Toiletten sind in ausreichender Zahl leicht erreichbar, mit Handwaschgelegenheit, Flüssigseife und Einmalhandtüchern. Ohne feste Toiletten werden Toilettenwagen empfohlen.']),
      K([['Trinkwasseranschluss', '[Standort]'], ['Abwasser', '[Einleitung / Behälter]'], ['Abfallbehälter / Entsorger', '[Anzahl, Firma]'], ['Toiletten', '[Anzahl, Standort]']])
    ] },

  { key: 'hy_geschirr', dom: 'sanitaet', title: 'Geschirr und Spülen', desc: 'Maschine oder zwei Spülbecken',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Geschirr und Spülen'),
      L(['Geschirr und Gläser werden bevorzugt maschinell gespült. Von Hand wird mit zwei Becken gearbeitet: heißes Wasser mit Spülmittel und sauberes, warmes Nachspülwasser.', 'Spülwasser, Spüllappen und Trockentücher werden regelmäßig gewechselt. Beim Fest werden Einwegtücher empfohlen.', 'Feuchtes Geschirr wird nicht gestapelt. Sauberes Geschirr wird getrennt vom Schmutzgeschirr gelagert und vor Verschmutzung geschützt.', 'Beschädigte oder gesplitterte Behältnisse werden nicht verwendet. Für den Lebensmittelkontakt geeignete Gegenstände tragen die Aufschrift „Für Lebensmittel“ oder das Glas-Gabel-Zeichen.', 'Mehrweggeschirr wird empfohlen, für Speisen zum Mitnehmen sind saubere, geeignete Behältnisse bereitzuhalten.'])
    ] },

  { key: 'hy_umgang', dom: 'sanitaet', title: 'Umgang mit Lebensmitteln', desc: 'Trennen, Kühlen, Durcherhitzen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_10508'],
    blocks: [
      H('Umgang mit Lebensmitteln'),
      L(['Nicht verpackte Lebensmittel werden nur abgedeckt in sauberen, lebensmittelgeeigneten Behältern transportiert. Die Kühlkette wird eingehalten.', 'Rohe Lebensmittel (Fleisch, Fisch, Ei) werden strikt getrennt von gegarten und verzehrfertigen gelagert und verarbeitet, auch im Kühlschrank.', 'Unsaubere Tätigkeiten (Putzen, Spülen, Umgang mit rohen Lebensmitteln, Verpackungen, Geld) und saubere Tätigkeiten (Umgang mit verzehrfertigen Speisen) werden getrennt oder mit Handwäsche dazwischen ausgeführt.', 'Zu garende Speisen werden bis in den Kern durcherhitzt, warme Speisen bis zur Abgabe durchgehend über 65 °C heiß gehalten.', 'Speisen mit rohen Eianteilen, die nicht durcherhitzt werden, werden nicht abgegeben (Salmonellen). Verzehrfertige Lebensmittel werden mit Besteck oder Zange angefasst.', 'Einmalhandschuhe werden regelmäßig gewechselt, spätestens nach Kontakt mit Verpackung, Abfall oder Geld.', 'Tiere sind von Zubereitung und Ausgabe fernzuhalten. Rauchen und Dampfen sind im Lebensmittelbereich nicht erlaubt.'])
    ] },

  { key: 'hy_grill', dom: 'sanitaet', title: 'Grill, Fleisch und Fritteuse', desc: 'Rohes Fleisch, Hackfleisch, Frittieren',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_10508', 'q_din_10508_leitfaden', 'q_acrylamid_minimierung'],
    when: a => a.kochen,
    hilfe: 'Kerntemperatur mindestens 70 °C für 2 Minuten, Geflügel und Hackfleisch durchgaren. Warmhalten über 65 °C.\nFritteuse: Öl höchstens 175 °C, Löscher Klasse F und Löschdecke bereithalten.',
    blocks: [
      H('Grill, rohes Fleisch und Fritteuse'),
      L(['Für frisches Geflügel und nicht durchgegartes Fleisch (z. B. mariniert, Spieße) gibt es einen getrennten Bereich mit eigenen Arbeitsgeräten und Schneidebrettern und getrennter Ableitung des Auftauwassers.', 'Hackfleischerzeugnisse (rohe Bratwurst, Frikadellen, Hamburger, Cevapcici, Döner) werden nur mit Fachkunde und fachbetriebsähnlicher Ausstattung hergestellt und nur durcherhitzt abgegeben.', 'Fritteusen werden auf höchstens 175 °C eingestellt. Fett wird bei Schäumen, Geruchsveränderung oder dunkler Verfärbung sofort gewechselt, Reste und Schwebstoffe werden regelmäßig entfernt.', 'Salate und Soßen als Beilage werden gekühlt aufbewahrt und mit geeignetem Besteck ausgegeben.']),
      K([['Verantwortlich Grill', '[Name]'], ['Kerntemperatur Grillgut', '[mindestens 70 °C, 2 Minuten]'], ['Trennung roh / gegart', '[Bereiche, Geräte]']])
    ] },

  { key: 'hy_temp', dom: 'sanitaet', title: 'Temperaturen', desc: 'Richtwerte für Kühlen, Heißhalten, Erhitzen',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_tier_lmhv_sinngemaess', 'q_leitfaden_landesbehoerden', 'q_tlmv', 'q_din_10508', 'q_din_10508_leitfaden', 'q_acrylamid_minimierung'],
    hilfe: 'Kühlgeräte täglich vor Beginn und mehrmals während der Ausgabe messen und protokollieren. Kühlung im Schatten aufstellen.',
    blocks: [
      H('Temperaturen'),
      TB(['Bereich', 'Richtwert', 'Hinweis'], [['Geflügel, Hackfleischerzeugnisse', 'höchstens 4 °C', 'Lagerung gekühlt'], ['Frischfleisch, Fleischerzeugnisse, Kremtorten, Salate', 'höchstens 7 °C', 'auch beim Transport'], ['Milchprodukte', 'höchstens 10 °C', ''], ['Tiefkühlware', 'durchgehend -18 °C', 'Abweichung höchstens 3 °C'], ['Warmhalten', 'über 65 °C', 'bis zur Abgabe durchgängig'], ['Durcherhitzen', '70 °C im Kern, 2 Minuten', 'auch beim Wiedererwärmen'], ['Frittieren', 'höchstens 175 °C', 'wegen Acrylamid']]),
      N('Weicht die Temperatur gekühlter oder tiefgekühlter Ware bei der Annahme um mehr als 3 °C ab, wird sie nicht angenommen. Abweichungen werden im Protokoll vermerkt.')
    ] },

  { key: 'hy_speisen', dom: 'sanitaet', title: 'Geeignete Speisen und Spenden', desc: 'Was Privatpersonen mitbringen dürfen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    when: a => a.spenden,
    blocks: [
      H('Geeignete Speisen und Spenden'),
      T('Speisen von Privatpersonen ohne Fachkunde sollen nicht anfällig für Verderb sein oder vollständig durcherhitzt werden. Als fachkundig gelten Personen mit Ausbildung in einem Lebensmittelberuf oder in der Hauswirtschaft.'),
      TB(['Gruppe', 'Geeignet (Spende)', 'Nur Fachkundige / Fachbetriebe', 'Nicht empfehlenswert'], [['Fleisch, Wurst, Geflügel', 'Schinkenbrötchen, Wurstkonserven', 'Grillfleisch, vorgebrühte Würstchen, gegarte Frikadellen', 'Speisen mit rohem oder nicht durchgegartem Hackfleisch (z. B. Mett)'], ['Fisch, Meeresfrüchte', 'pasteurisierte oder gekochte Fischwaren', 'frischer Fisch, Räucherware', 'roher Fisch, rohe Muscheln, Sushi'], ['Salate', 'Kartoffel- und Nudelsalat ohne rohes Ei, Blattsalat mit separatem Dressing', 'Feinkostsalate mit industrieller Mayonnaise', 'Salate mit selbst gemachter Mayonnaise aus rohem Ei'], ['Backwaren', 'durchgebackene Kuchen, herzhafte Backwaren', 'Torten mit nicht durchgebackener Füllung', 'Füllungen oder Glasuren mit rohem Ei'], ['Desserts, Speiseeis', 'Rote Grütze, Pudding, Quarkspeise ohne rohes Ei', 'Speiseeis ohne rohe Eibestandteile', 'Tiramisu, Mousse au Chocolat mit rohem Ei'], ['Milchprodukte', 'pasteurisierte Milch, Joghurt, Frischkäse, Hartkäse', 'Weichkäse aus pasteurisierter Milch', 'Rohmilch und Rohmilchweichkäse']]),
      K([['Liste der Spenden', '[Name, Speise, Zubereitung am, Allergene]']])
    ] },

  { key: 'hy_ware', dom: 'sanitaet', title: 'Wareneingang und Transport', desc: 'Annahme, Kühlkette, Rückweisung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_leitfaden_landesbehoerden', 'q_tlmv', 'q_din_10508'],
    blocks: [
      H('Wareneingang und Transport'),
      L(['Alle Lebensmittel sind rundum verpackt, in lebensmittelechten, sauberen Behältern und ohne Bodenkontakt, auch im Fahrzeug. Fahrzeuge sind sauber, Tiere und Fußraum scheiden aus.', 'Gekühlte Speisen werden höchstens bis 7 °C transportiert, Tiefkühlware bei -18 °C, warme Speisen über 65 °C.', 'Bei der Annahme werden Mindesthaltbarkeits- und Verbrauchsdatum, Verpackung und Temperatur geprüft. Auffällige Ware wird zurückgewiesen und mit Grund notiert.', 'Speisen werden möglichst erst am Veranstaltungstag zubereitet. Größere Mengen heißer Speisen werden zum schnellen Abkühlen in flache Gefäße umgefüllt, abgedeckt und kühl gestellt.']),
      TB(['Datum / Uhrzeit', 'Ware / Lieferant', 'Temperatur', 'Angenommen', 'Kürzel'], [['[Datum]', '[Ware]', '[°C]', '[ja / nein]', ''], ['[Datum]', '[Ware]', '[°C]', '[ja / nein]', '']])
    ] },

  { key: 'hy_log', dom: 'sanitaet', title: 'Temperaturprotokoll', desc: 'Eigenkontrolle während der Veranstaltung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_leitfaden_landesbehoerden', 'q_din_10508', 'q_din_10508_leitfaden'],
    blocks: [
      H('Temperaturprotokoll'),
      TB(['Datum / Uhrzeit', 'Gerät / Speise', 'Soll', 'Ist', 'Maßnahme / Kürzel'], [['[Datum, Uhrzeit]', 'Kühlschrank', '≤ 7 °C', '[°C]', ''], ['[Datum, Uhrzeit]', 'Kühlschrank', '≤ 7 °C', '[°C]', ''], ['[Datum, Uhrzeit]', 'Warmhaltung', '> 65 °C', '[°C]', ''], ['[Datum, Uhrzeit]', 'Grillgut Kern', '≥ 70 °C', '[°C]', ''], ['[Datum, Uhrzeit]', '[Gerät / Speise]', '[Soll]', '[°C]', '']])
    ] },

  { key: 'hy_personal', dom: 'sanitaet', title: 'Personalhygiene und Infektionsschutz', desc: 'Tätigkeitsverbote, Handhygiene',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Personalhygiene und Infektionsschutz'),
      L(['Tätigkeitsverbot nach § 42 Infektionsschutzgesetz: Wer an akutem Durchfall (ggf. mit Erbrechen und Fieber), Typhus, Paratyphus, Virushepatitis A oder E oder an infizierten Wunden oder Hautkrankheiten leidet oder Ausscheider von Salmonellen, Shigellen, EHEC oder Choleravibrionen ist, darf mit Lebensmitteln nicht umgehen. Schon der Verdacht genügt.', 'Wunden sind verdächtig, wenn sie gerötet, schmierig belegt, nässend, eitrig oder geschwollen sind. Kleine Wunden an Händen und Armen werden wasserdicht abgedeckt.', 'Krankheitszeichen wie Durchfall, Erbrechen, Fieber oder Hautausschlag werden sofort der Hygieneverantwortlichen Person gemeldet.', 'Hände werden vor Arbeitsbeginn, nach jedem Toilettenbesuch, nach rohem Fleisch, Fisch, Geflügel und Eiern und nach jedem neuen Arbeitsgang mit Seife unter fließendem Wasser gewaschen und mit Einmalhandtüchern getrocknet.', 'Schmuck, Ringe und Armbanduhr werden abgelegt, Arbeitskleidung ist sauber, bei offenen Lebensmitteln wird eine Kopfbedeckung empfohlen.', 'Nicht auf Speisen husten oder niesen.', 'Wer gewerblich mit bestimmten Lebensmitteln umgeht, benötigt nach § 43 Infektionsschutzgesetz vor Beginn eine Belehrung durch das Gesundheitsamt.'])
    ] },

  { key: 'hy_unterweisung', dom: 'sanitaet', title: 'Hygieneunterweisung der Helfer', desc: 'Teilnehmerliste als Nachweis',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Hygieneunterweisung der Helfer'),
      K([['Datum / Ort', '[Datum, Ort]'], ['Durchgeführt von', '{{ansprechpartner}}'], ['Inhalte', 'Tätigkeitsverbote (§ 42 IfSG), Handhygiene, Trennung roh und gekocht, Temperaturen, Allergenauskunft']]),
      TB(['Name', 'Einsatzbereich', 'Datum', 'Unterschrift'], [['[Name]', '[z. B. Grill]', '', ''], ['[Name]', '[z. B. Ausgabe]', '', ''], ['[Name]', '[z. B. Spülen]', '', ''], ['[Name]', '[z. B. Kasse]', '', '']])
    ] },

  { key: 'hy_kennz', dom: 'sanitaet', title: 'Kennzeichnung, Allergene und Preise', desc: 'Allergenliste, Zusatzstoffe, Preisaushang',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_lmiv_anhang_ii', 'q_6_gastg'],
    hilfe: 'Die 14 Hauptallergene kennzeichnen: glutenhaltiges Getreide, Krebstiere, Eier, Fisch, Erdnüsse, Soja, Milch, Schalenfrüchte, Sellerie, Senf, Sesam, Sulfite ab 10 mg/kg, Lupinen, Weichtiere.\nPreise inklusive Mehrwertsteuer, Pfand getrennt angeben.',
    blocks: [
      H('Kennzeichnung, Allergene und Preise'),
      L(['Auch für lose Ware sind Bezeichnung, Allergene und Zusatzstoffe kenntlich zu machen: auf einem Schild am Stand, einem Aushang oder einer ausliegenden Liste, mündlich nur mit Aushang, geschultem Personal und vorliegender Dokumentation. Bei Ausnahme für gelegentliche Veranstaltungen im kleinen Rahmen gilt das nicht, eine freiwillige Kennzeichnung ist als Service möglich.', 'Allergene sind: glutenhaltiges Getreide, Krebstiere, Weichtiere und Fisch, Eier, Erdnüsse, Schalenfrüchte, Sesam, Soja, Milch (inklusive Laktose), Lupine, Sellerie, Senf sowie Schwefeldioxid und Sulfite.', 'Zusatzstoffe wie Farbstoffe, Konservierungsstoffe, Geschmacksverstärker, Phosphate sowie Koffein und Chinin in Getränken werden angegeben.', 'Preise stehen gut sichtbar und lesbar am Stand, bei Getränken mit der Abgabemenge. Wird Alkohol ausgeschenkt, wird auf Verlangen auch ein alkoholfreies Getränk angeboten, das nicht teurer ist als das günstigste alkoholische (Preis je Liter).']),
      TB(['Speise / Getränk', 'Allergene', 'Zusatzstoffe', 'Preis'], [['[Speise]', '[z. B. Gluten, Milch]', '[ggf.]', '[EUR]'], ['[Speise]', '', '', '[EUR]'], ['[Getränk, Menge]', '[z. B. Sulfite]', '', '[EUR]']])
    ] },

  { key: 'hy_getraenke', dom: 'sanitaet', title: 'Getränke und Schankanlage', desc: 'Reinigung, Eis, Zitrusfrüchte',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_din_6650_6', 'q_6_gastg'],
    when: a => a.schank,
    hilfe: 'Schankanlage nach DIN 6650 betreiben und vor Inbetriebnahme reinigen. Reinigung bei Dauerbetrieb nach Herstellerangabe, Richtwert spätestens alle 7 Tage, bei Fruchtsäften und alkoholfreien Getränken häufiger.\nMindestens ein alkoholfreies Getränk muss billiger sein als das billigste alkoholische bei gleicher Menge (§ 6 GastG).',
    blocks: [
      H('Getränke und Schankanlage'),
      L(['Es werden verwendungsfertige, transportable Schankanlagen eingesetzt. Verleiher und Nutzer sind für Betriebssicherheit (Prüfung durch befähigte Person) und Hygiene verantwortlich. Die Reinigungsanleitung und der Reinigungsnachweis liegen vor.', 'Eis, das mit Lebensmitteln oder Getränken in Berührung kommt, besteht aus Trinkwasser und wird nicht mit bloßer Hand angefasst. Behälter sind sauber.', 'Zitrusfrüchte, die ungeschält in Getränke gegeben werden, sind unbehandelt.', 'Für den Ausschank alkoholischer Getränke wird bei der zuständigen Behörde geklärt, ob eine Gaststättenerlaubnis oder -gestattung beantragt werden muss.']),
      K([['Schankanlage / Verleiher', '[Firma, Telefon]'], ['Reinigung durch', '[Name, Intervall]']])
    ] },

  { key: 'hy_check', dom: 'sanitaet', title: 'Checkliste Hygiene-Organisation', desc: 'Vor dem Fest erledigen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Checkliste Hygiene-Organisation'),
      C(['Standorte, Stände und Kühlmöglichkeiten geklärt', 'Trinkwasseranschluss, Trinkwasserschläuche und Abwasser organisiert', 'Strom und Kapazität für Kühlung und Küche gesichert', 'Handwaschplätze mit Seife und Einmalhandtüchern eingerichtet', 'Abfallbehälter und Entsorgung für Speiseabfälle geregelt', 'Toiletten in ausreichender Zahl vorhanden', 'Schankanlage organisiert, Reinigungsnachweis vorhanden', 'Ausschank bei der Gemeinde angezeigt (Baden-Württemberg: spätestens zwei Wochen vorher, für Vereine nur bei Alkohol) oder Gestattung geklärt (andere Länder)', 'Lebensmittelüberwachung informiert, Ausnahmen bestätigt', 'Helfer eingeteilt und zur Hygiene unterwiesen, Liste unterschrieben', 'Spendenliste geführt, geeignete Speisen ausgewählt', 'Allergen- und Preisaushang erstellt', 'Thermometer und Temperaturprotokoll bereit'])
    ] },

  { key: 'vs_sani', dom: 'sanitaet', title: 'Sanitätsdienst: Prüfung und Abstimmung', desc: 'Erste Hilfe, Sanitätsdienst, Anzeigepflicht',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_41_mvstaettvo_text_41_vstaettv_bw', 'q_praxis'],
    hilfe: 'Erforderlichkeit und Umfang mit Maurer-Schema oder Kölner Algorithmus ermitteln. Anzeige an Rettungsdienstbehörde je nach Land, meist 4 Wochen vorher.',
    blocks: [
      H('Bedarfsprüfung und Anzeige des Sanitätsdienstes'),
      L(['Der Veranstalter sorgt von Aufbaubeginn bis Abbauende für Erste Hilfe: Ersthelfer sind anwesend, geeignetes Material liegt bereit.', 'Ob und in welchem Umfang ein Sanitätsdienst nötig ist, prüft der Veranstalter bei jeder Veranstaltung nach anerkannten Methoden und unter Berücksichtigung von Rettungsdienst und Krankenhäusern vor Ort. Bei mehr als 5.000 Besuchern geschieht die Prüfung gemeinsam mit den Stellen der Gefahrenabwehr.', 'Der Träger des Rettungsdienstes kann verbindliche Vorgaben zu Personalstärke, Ausbildung, Ausstattung und Organisation machen. Der Veranstalter setzt sie bei der Beauftragung um.', 'Veranstaltungen mit voraussichtlich mehr als 5.000 Besuchern werden der für Sanitäts- und Rettungsdienst zuständigen Behörde rechtzeitig angezeigt (z. B. nach § 41 VStättV BW).', 'Jede Erste-Hilfe-Leistung wird dokumentiert.']),
      K([['Ergebnis der Prüfung', '[Sanitätsdienst erforderlich: ja / nein, Umfang]'], ['Dienstleister', '[Organisation, Kräfte, Standorte]'], ['Anzeige erfolgt am', '[Datum, Behörde]']])
    ] }
];
