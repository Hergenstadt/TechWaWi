'use strict';
// Bausteine der Domäne „Grundlagen“. Pflegeregeln: studio/content/README.md
// Zahlen und Grenzwerte stehen in werte.js und werden hier mit {{w:schluessel}} eingesetzt.
const { H, T, L, C, N, K, TB, IMG } = require('../helfer');

module.exports = [
  { key: 'intro', dom: 'grundlagen', title: 'Vorbemerkung', desc: 'Zweck und Gültigkeit des Dokuments',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Zwei bis vier Sätze genügen: wofür das Dokument da ist, für welche Veranstaltung und welchen Termin es gilt, wer es lesen soll. Keine Details, die später im Text stehen.',
    beispiel: 'Dieses Dokument beschreibt die technischen Anforderungen für das Sommerfest am 12.07.2027 auf dem Marktplatz. Es dient der Abstimmung zwischen Technikfirma, Veranstalter und allen Gewerken. Abweichungen stimmen wir bis zum Aufbaubeginn ab.',
    blocks: [
      H('Vorbemerkung'),
      T('Dieses Dokument beschreibt die technischen Anforderungen und Rahmenbedingungen für „{{projekt}}“ am {{datum}}. Es dient der Abstimmung zwischen {{firma}}, dem Veranstalter und allen beteiligten Gewerken.'),
      T('Abweichungen bitten wir rechtzeitig vor dem Aufbau abzustimmen. Maßgeblich ist jeweils die zuletzt freigegebene Version.')
    ] },

  { key: 'contacts', dom: 'grundlagen', title: 'Ansprechpartner und Kommunikationsliste', desc: 'Funktion, Name, Telefon, Funk, Stabsmitglied ja/nein',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dsgvo'],
    hilfe: 'Nur Zeilen stehen lassen, die für diese Veranstaltung gebraucht werden (bei Technik-Unterlagen genügen meist Veranstalter, Veranstaltungsleitung, Technische Leitung und Technik der Location).\nJede Funktion braucht eine Nummer, die während der gesamten Veranstaltung besetzt ist, und eine Vertretung. Bei Funk den Kanal und den Rufnamen eintragen.\nSpalte „Stab“: ja für alle, die im Störfall zum Stab gehören (siehe Baustein Störfallstab). Die Mitglieder des Stabs im Ausdruck fett markieren.\nDie Liste enthält personenbezogene Daten: Betroffene vorab informieren, nur an Beteiligte weitergeben, nach der Veranstaltung löschen.',
    beispiel: 'Veranstaltungsleitung: Anna Beispiel, 0151 0000 000, Funk Kanal 1 „Leitung“, Stab ja. Ordnungsdienstleitung: Ben Muster, 0160 0000 000, Funk Kanal 1 „Ordner 1“, Stab ja.',
    blocks: [
      H('Ansprechpartner und Kommunikationsliste'),
      T('Die Liste nennt alle Personen, die vor und während der Veranstaltung erreichbar sein müssen. Mitglieder des Stabs sind in der Spalte „Stab“ mit „ja“ gekennzeichnet. Sie werden bei einer Störung von der Veranstaltungsleitung zusammengerufen.'),
      TB(['Funktion', 'Name', 'Telefon', 'Funk (Kanal, Rufname)', 'Stab'], [
        ['Veranstalter', '{{kunde}}', '[Telefon]', 'entfällt', '[ja / nein]'],
        ['Veranstaltungsleitung', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'ja'],
        ['Stellvertretung der Veranstaltungsleitung', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'ja'],
        ['Technische Leitung', '{{ansprechpartner}}', '{{telefon}}', '[Kanal, Rufname]', '[ja / nein]'],
        ['Verantwortliche/r für Veranstaltungstechnik', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'ja'],
        ['Technik der Location', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'nein'],
        ['Ordnungsdienstleitung', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'ja'],
        ['Sanitätsdienstleitung', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'ja'],
        ['Feuerwehr / Brandsicherheitswache', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'ja'],
        ['Polizei (Ansprechpartner)', '[Name]', '[Telefon]', 'entfällt', 'ja'],
        ['Ordnungsamt / Genehmigungsbehörde', '[Name]', '[Telefon]', 'entfällt', 'nein'],
        ['Gastronomie und Verkauf', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'nein'],
        ['Künstler und Produktion', '[Name]', '[Telefon]', '[Kanal, Rufname]', 'nein']]),
      K([['Notruf', '112 (Feuerwehr, Rettungsdienst), 110 (Polizei)'], ['Treffpunkt des Stabs', '[Ort]']]),
      N('Die Liste enthält personenbezogene Daten. Sie geht nur an Beteiligte, die sie für ihre Aufgabe brauchen, und wird nach der Veranstaltung gelöscht oder vernichtet, soweit keine Aufbewahrungspflicht besteht.')
    ] },

  { key: 'close', dom: 'grundlagen', title: 'Schlussklausel', desc: 'Änderungen, Rückfragen',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Steht am Ende des Dokuments. Die Kontaktdaten kommen aus dem Projekt; bei Rückfragen der Behörde muss die genannte Person tatsächlich erreichbar sein.',
    beispiel: 'Änderungen teilen wir rechtzeitig mit. Rückfragen beantwortet die Technische Leitung unter der im Projekt hinterlegten Nummer.',
    blocks: [
      H('Schlussbemerkung'),
      T('Änderungen am Programm, an der Besetzung oder an der Technik teilen wir rechtzeitig mit. Dieses Dokument ersetzt frühere Fassungen. Rückfragen beantwortet {{ansprechpartner}} unter {{telefon}} oder {{email}}.')
    ] },

  { key: 'toc', dom: 'grundlagen', title: 'Inhaltsverzeichnis', desc: 'Mit Nummerierung und Seitenzahlen, automatisch',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Wird beim Erzeugen des PDFs automatisch aus den Überschriften gebildet. Ab etwa zehn Seiten sinnvoll, bei Behördenunterlagen immer.',
    blocks: [
      { type: 'toc', title: 'Inhaltsverzeichnis' }
    ] },

  { key: 'history', dom: 'grundlagen', title: 'Änderungshistorie', desc: 'Versionen und Bearbeiter',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Jede Fassung, die an Dritte (Behörde, Dienste, Veranstalter) gegangen ist, bekommt eine eigene Zeile. Entwürfe zählen 0.x, die abgestimmte Fassung 1.0. Nach der Unterzeichnung des Einvernehmens nur noch mit neuer Versionsnummer ändern.',
    beispiel: '1.1 | 14.05.2027 | Rettungswegeplan an Auflage der Feuerwehr angepasst, Kapitel 4 geändert | A. Beispiel',
    blocks: [
      H('Änderungshistorie'),
      TB(['Version', 'Datum', 'Änderung', 'Bearbeiter'], [['0.1', '[Datum]', 'Entwurf', '{{ansprechpartner}}'], ['1.0', '[Datum]', 'Erstfassung', '{{ansprechpartner}}']])
    ] },

  { key: 'sign', dom: 'grundlagen', title: 'Einvernehmen und Unterschriften', desc: 'Kenntnisnahme und Einvernehmen von Veranstalter, Behörde, Polizei, Feuerwehr und Rettungsdienst',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_43_mvstaettvo_vasi_ri_23'],
    hilfe: 'Rollen löschen, die nicht beteiligt sind (bei reinen Technik-Unterlagen genügen Veranstalter und Technische Leitung). Behörden und Dienste unterschreiben nur für ihren eigenen Zuständigkeitsbereich; manche bestätigen das Einvernehmen per Protokoll oder E-Mail statt per Unterschrift, das Protokoll dann als Anlage beifügen.\nVersion und Datum der Fassung vor der Unterschrift eintragen. Wird danach etwas geändert, braucht es ein neues Einvernehmen.\nBei Sicherheitskonzepten ist die Erklärung des Einvernehmens Teil des Mindestinhalts (Sicherheitskonzept Pflicht ab der Schwelle {{w:schwelle.sicherheitskonzept}}).',
    beispiel: 'Das Sicherheitskonzept in der Fassung 1.0 vom 02.06.2027 lag allen Unterzeichnenden zur Prüfung vor. Die Feuerwehr bestätigt das Einvernehmen für den Brandschutz und die Zufahrten.',
    blocks: [
      H('Einvernehmen'),
      T('Dieses Dokument wurde im Auftrag von {{kunde}} erstellt und mit den für Sicherheit und Ordnung zuständigen Stellen und den übrigen Beteiligten abgestimmt. Mit ihrer Unterschrift bestätigen die Unterzeichnenden, dass ihnen die Fassung [Version, Datum] vorlag, dass sie den Inhalt zur Kenntnis genommen haben und dass die beschriebenen Maßnahmen aus ihrer Sicht im Rahmen ihrer Zuständigkeit und ihres Fachbereichs tragfähig sind. Jede Stelle bestätigt nur den eigenen Bereich.'),
      TB(['Funktion', 'Stelle / Organisation', 'Name', 'Datum', 'Unterschrift'], [
        ['Veranstalter', '{{kunde}}', '[Name]', '', ''],
        ['Veranstaltungsleitung', '[Organisation]', '[Name]', '', ''],
        ['Technische Leitung, Verfasser', '{{firma}}', '{{ansprechpartner}}', '', ''],
        ['Ordnungs- und Genehmigungsbehörde', '[Dienststelle]', '[Name]', '', ''],
        ['Polizei', '[Dienststelle]', '[Name]', '', ''],
        ['Feuerwehr / Brandschutzdienststelle', '[Dienststelle]', '[Name]', '', ''],
        ['Rettungs- und Sanitätsdienst', '[Organisation]', '[Name]', '', '']]),
      N('Das Einvernehmen ersetzt weder die Genehmigung noch Auflagen der Behörde. Die gesetzlichen Zuständigkeiten der beteiligten Stellen bleiben unberührt.')
    ] },

  { key: 'briefing', dom: 'grundlagen', title: 'Briefing und Call Sheet', desc: 'Call Time, Treffpunkt, Ausrüstung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_laermvibrationsarbschv_6', 'q_12_arbschg_dguv_v1', 'q_din_en_iso_20345'],
    hilfe: 'Persönliche Schutzausrüstung: Sicherheitsschuhe S3 (in Hallen S1P), Handschuhe, Helm bei Arbeiten unter hängenden Lasten, Gehörschutz ab 80 dB(A) bereitstellen, ab 85 dB(A) tragen (LärmVibrationsArbSchV).\nUnterweisung: vor Arbeitsbeginn, bei Änderungen und mindestens jährlich, mit Unterschrift dokumentieren (§ 12 ArbSchG).\nCall Time so wählen, dass nach der Unterweisung noch Zeit für den Aufbau bleibt; Fremdfirmen und Kurzzeitkräfte gehören zum Briefing.',
    beispiel: 'Call Time 07:00, Treffpunkt Bühneneingang. Briefing und Sicherheitsunterweisung 07:15 im Aufenthaltsraum. Ausrüstung: Sicherheitsschuhe, Arbeitshandschuhe, Gehörschutz. Erste Hilfe: Sanitätsraum Halle 2, Tel. 0151 0000 000.',
    blocks: [
      H('Briefing'),
      K([['Call Time', '[hh:mm]'], ['Treffpunkt', '[Ort]'], ['Ausrüstung', 'Sicherheitsschuhe, Arbeitshandschuhe, Gehörschutz, [weiteres]'], ['Briefing / Sicherheitsunterweisung', '[hh:mm], [Ort]'], ['Erste Hilfe / Notfallkontakt', '[Name, Telefon]'], ['Verpflegung', '[Zeit, Ort]']]),
      N('Wer an der Veranstaltung mitarbeitet, nimmt an der Sicherheitsunterweisung teil. Die Teilnahme wird mit Unterschrift festgehalten.')
    ] },

  { key: 'sk_org', dom: 'grundlagen', title: 'Organisation und Zuständigkeiten', desc: 'Rollen, Organigramm und Meldewege von Veranstalter, Diensten, Polizei und Behörden',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_38', 'q_39_40_mvstaettvo', 'q_40_abs_5_mvstaettvo'],
    hilfe: 'Jede Rolle mit Name und Nummer besetzen und eine Vertretung benennen. Zeilen löschen, die es nicht gibt, und die Meldewege dem tatsächlichen Aufbau anpassen.\nVeranstaltungsleitung: während der gesamten Veranstaltung anwesend, erreichbar und weisungsbefugt (§ 38 MVStättVO).\nVerantwortliche für Veranstaltungstechnik: bei Großbühnen und Szenenflächen über 200 m² vorgeschrieben, bei Szenenflächen {{w:vt.szenenflaeche_fachkraft}} genügt eine Fachkraft als Aufsicht (§§ 39, 40 MVStättVO). Landesverordnung und Auflagen gehen vor.\nPolizei: den Ansprechpartner und die geplante Präsenz vorab mit der Dienststelle klären; wird keine dauerhafte Präsenz zugesagt, ist das bei der Zahl der Ordnungskräfte zu berücksichtigen.\nOrganigramm als Bild einfügen, die Tabelle darunter bleibt als barrierefreie Fassung.',
    beispiel: 'Veranstalter ist der Stadtmarketing e. V., vertreten durch Frau Beispiel, die zugleich die Veranstaltungsleitung übernimmt. Polizeilicher Ansprechpartner ist POK Muster vom Revier Mitte. Die Sicherheitszentrale liegt im Rathaus, Zimmer 12, besetzt von 10:00 bis 24:00 Uhr.',
    blocks: [
      H('Organisation und Zuständigkeiten'),
      T('Der Veranstalter trägt die Gesamtverantwortung. Er benennt eine Veranstaltungsleitung, die während der gesamten Veranstaltung erreichbar und entscheidungsbefugt ist, und stellt sicher, dass dieses Dokument umgesetzt wird.'),
      TB(['Funktion', 'Name', 'Erreichbarkeit', 'Aufgabe'], [
        ['Veranstalter', '{{kunde}}', '[Telefon]', 'Gesamtverantwortung'],
        ['Veranstaltungsleitung (§ 38 MVStättV)', '[Name]', '[Telefon]', 'Leitung, Einhaltung der Vorschriften'],
        ['Verantwortliche/r Veranstaltungstechnik (§ 39 MVStättV)', '{{ansprechpartner}}', '{{telefon}}', 'Aufbau, Betrieb, technische Sicherheit'],
        ['Sicherheitsverantwortliche/r', '[Name]', '[Telefon]', 'Koordination der Dienste'],
        ['Ordnungsdienst', '[Firma]', '[Telefon]', 'Einlass, Ordnung'],
        ['Sanitätsdienst', '[Organisation]', '[Telefon]', 'Erste Hilfe, Rettungsmittel'],
        ['Feuerwehr / Brandsicherheitswache', '[Dienststelle]', '[Telefon]', 'Brandschutz, Abstimmung der Zufahrten'],
        ['Polizei', '[Dienststelle, Ansprechpartner]', '[Telefon]', 'Gefahrenabwehr und Strafverfolgung in eigener Zuständigkeit'],
        ['Ordnungsamt', '[Dienststelle]', '[Telefon]', 'Abstimmung, Auflagen']]),
      H('Hierarchie und Meldewege', 2),
      TB(['Ebene', 'Funktion', 'Meldeweg'], [
        ['Zentrale', 'Veranstaltungsleitung', 'Verbunden mit Veranstalter, Feuerwehr, Polizei und Rettungsdienst'],
        ['Partner', 'Veranstalter, Feuerwehr, Polizei, Rettungsdienst', 'Melden an die Veranstaltungsleitung und stimmen sich mit ihr ab'],
        ['Fachbereich', 'Verantwortliche/r Veranstaltungstechnik', 'Bauliche und technische Sicherheit, technisches Personal'],
        ['Fachbereich', 'Ordnungsdienstleitung', 'Ordner, Einlass'],
        ['Fachbereich', 'Sanitätsdienstleitung', 'Sanitäter'],
        ['Fachbereich', 'Gastronomie und Künstler', 'Melden Auffälligkeiten an die Veranstaltungsleitung']]),
      IMG('Organigramm'),
      N('Polizei und Feuerwehr führen ihre Einsätze in eigener Zuständigkeit. Im Einsatzfall ist die zuständige Behörde weisungsbefugt, der Veranstalter bleibt für die Veranstaltung verantwortlich und arbeitet eng mit der Einsatzleitung zusammen.'),
      N('Die Sicherheitszentrale befindet sich bei [Standort] und ist während der gesamten Veranstaltung besetzt.')
    ] },

  { key: 'sk_anlagen', dom: 'grundlagen', title: 'Anlagenverzeichnis', desc: 'Pläne, Listen und Nachweise mit Nummer und Stand',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Die Nummern müssen mit den Anlagen im Dokument übereinstimmen. Anlagen löschen, die nicht zutreffen, und die Nummern danach fortlaufend neu vergeben.\nTrägt ein Baustein im Dokument die Überschrift „Anlage“ (z. B. Durchsagen, Szenarien), hier den Titel übernehmen.\nVertrauliche Anlagen (Zufahrtsschutz, Schwachstellen) nur an Behörden und Dienste geben, nicht an alle Beteiligten.',
    beispiel: 'A1 Lageplan mit Rettungswegen, Stand 02.06.2027. A2 Kommunikationsliste, Stand 20.06.2027. A3 Zufahrtsschutzkonzept (vertraulich), nur für Behörden.',
    blocks: [
      H('Anlagenverzeichnis'),
      TB(['Nr.', 'Anlage', 'Stand', 'Hinweis'], [
        ['A1', 'Lageplan und Flächennutzungsplan', '[Datum]', ''],
        ['A2', 'Rettungswege- und Evakuierungsplan', '[Datum]', ''],
        ['A3', 'Ablauf und Spielzeiten', '[Datum]', ''],
        ['A4', 'Kommunikationsliste mit Stabsmitgliedern', '[Datum]', 'enthält personenbezogene Daten'],
        ['A5', 'Verkehrs- und Parkraumkonzept, Sperrplan', '[Datum]', ''],
        ['A6', 'Durchsagevorlagen und Szenarien', '[Datum]', ''],
        ['A7', 'Brandschutzordnung', '[Datum]', ''],
        ['A8', 'Verträge mit Ordnungs- und Sanitätsdienst', '[Datum]', ''],
        ['A9', 'Nachweis der Haftpflichtversicherung', '[Datum]', ''],
        ['A10', 'Zufahrtsschutzkonzept', '[Datum]', 'vertraulich, nur für Behörden']])
    ] },

  { key: 'zs_urheber', dom: 'grundlagen', title: 'Hinweis zu Urheberrecht und Haftung', desc: 'Vertraulichkeit, Weitergabe, Haftungsausschluss',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    hilfe: 'Gehört ans Ende oder auf die Rückseite des Deckblatts. Bei Konzepten mit Zufahrtsschutz oder Schwachstellenbeschreibung nicht streichen, weil die Weitergabe sonst unkontrolliert ist.',
    blocks: [
      N('Dieses Konzept ist urheberrechtlich geschützt. Es ist ausschließlich für den Veranstalter und die beteiligten Behörden und Organisationen bestimmt und darf ohne Zustimmung des Verfassers nicht vervielfältigt oder weitergegeben werden. Teile des Konzepts (Zufahrtsschutz, Schwachstellen) sind vertraulich zu behandeln.', 'warn'),
      N('Das Konzept ersetzt keine behördlichen Entscheidungen. Es beruht auf den bei der Erstellung bekannten Angaben und Einschätzungen. Eine Gewähr für Vollständigkeit besteht nicht, die Verantwortung des Veranstalters bleibt unberührt.')
    ] },

  { key: 'zs_komm', dom: 'grundlagen', title: 'Kommunikation und Meldewege', desc: 'Vor und während der Veranstaltung, Datenschutz',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_dsgvo'],
    hilfe: 'Funkkanäle mit Namen eintragen (z. B. Kanal 1 Leitung, Kanal 2 Ordnung, Kanal 3 Sanität) und prüfen, ob die Dienste einen eigenen Kanal mitbringen. Meldewege müssen mit dem Organigramm im Baustein Organisation übereinstimmen.\nDurchsagetexte als Anlage vorbereiten und der Moderation als Karte geben.',
    beispiel: 'Funk: Kanal 1 Veranstaltungsleitung und Ordnungsdienst, Kanal 2 Sanität, Kanal 3 Technik. Meldeweg: Jede Beobachtung geht an die Veranstaltungsleitung, diese informiert nach Lage Polizei, Rettungsdienst und Feuerwehr.',
    blocks: [
      H('Kommunikation'),
      H('Vor der Veranstaltung', 2),
      L(['Information der Anwohner, Anlieger und Betriebe über Sperrungen und Zufahrtsregelungen', 'Hinweise auf Veranstaltungsseite und Presse: An- und Abreise, Mitnahmeverbote, Zugänge', 'Abstimmungstermine mit Polizei, Feuerwehr, Rettungsdienst und Ordnungsamt']),
      H('Während der Veranstaltung', 2),
      L(['Funknetz für Veranstaltungsleitung, Ordnungsdienst, Sanitätsdienst und Zufahrtsposten, Kanalbelegung: [Kanäle]', 'Beschallung und Durchsagen: Zuständigkeit bei der Veranstaltungsleitung, Textvorlagen siehe Anlage', 'Meldeweg: jeder Hinweis geht an die Veranstaltungsleitung, diese informiert nach Lage Polizei, Rettungsdienst und Feuerwehr', 'Notruf 112 (Feuerwehr, Rettungsdienst) und 110 (Polizei)']),
      H('Datenschutz', 2),
      T('Personenbezogene Daten (Ansprechpartnerlisten, Zufahrtsberechtigungen) werden nur im erforderlichen Umfang verarbeitet und nach der Veranstaltung gelöscht, soweit keine Aufbewahrungspflicht besteht.')
    ] },

  { key: 'vs_personen', dom: 'grundlagen', title: 'Verantwortliche für Veranstaltungstechnik', desc: 'Qualifikation nach Größe und Gefährdung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_39_40_mvstaettvo', 'q_40_abs_5_mvstaettvo', 'q_40_mvstaettvo'],
    hilfe: 'Verantwortliche für Veranstaltungstechnik: Meister/in für Veranstaltungstechnik, Ingenieur/in mit Berufserfahrung oder vergleichbar qualifiziert (§ 39 MVStättVO). Bei Szenenflächen {{w:vt.szenenflaeche_fachkraft}} genügt eine Fachkraft für Veranstaltungstechnik als Aufsicht, mit {{w:vt.fachkraft_erfahrung}} Berufserfahrung.\nTechnische Probe: bei neuen Aufbauten vor der ersten Veranstaltung, rechtzeitig der Behörde anzeigen.\nQualifikationsnachweis (Zeugnis, Befähigungsschein) als Kopie in die Anlagen legen.',
    beispiel: 'Verantwortlich für Energie und Licht: Max Muster, Meister für Veranstaltungstechnik. Verantwortlich für Mechanik und Tragwerke: Eva Beispiel, Ingenieurin. Technische Probe am 11.07.2027 um 16:00 Uhr.',
    blocks: [
      H('Fachpersonal für Veranstaltungstechnik'),
      T('Auf- und Abbau und Betrieb bühnen-, studio- und beleuchtungstechnischer Einrichtungen werden je nach Größe und Gefährdung von unterschiedlich qualifizierten Personen geleitet. Verantwortliche für Veranstaltungstechnik sind Ingenieure und geprüfte Meister für Veranstaltungstechnik sowie Inhaber eines landesrechtlichen Befähigungszeugnisses.'),
      TB(['Veranstaltung', 'Erforderliche Leitung und Aufsicht'], [['Szenenfläche über 200 m², mehr als 5.000 Besucherplätze oder erhebliche Gefährdung durch Aufbauten', 'Verantwortliche für Veranstaltungstechnik; mindestens zwei anwesend, eine/r für Energie und Beleuchtung, eine/r für Mechanik, Aufhängungen und Tragwerke'], ['Szenenfläche {{w:vt.szenenflaeche_fachkraft}}, keine erhöhte Gefährdung', 'Fachkraft für Veranstaltungstechnik (mit {{w:vt.fachkraft_erfahrung}} Berufserfahrung, wenn Aufbauten vorher von einem Verantwortlichen geprüft wurden)'], ['Einfache Aufbauten, einfacher Betrieb', 'Befähigte aufsichtführende Person, die mit den Einrichtungen vertraut ist; Begründung in der Gefährdungsbeurteilung dokumentieren']]),
      L(['Vor der Veranstaltung findet eine technische Probe statt, wenn Aufbauten szenisch verfahren werden oder durch Effekte Gefährdungen entstehen können.', 'Bei Auf- und Abbau sowie Betrieb beauftragt der Veranstalter qualifizierte Personen mit Leitung und Aufsicht.']),
      K([['Verantwortliche/r Energie und Licht', '[Name, Qualifikation]'], ['Verantwortliche/r Mechanik und Tragwerke', '[Name, Qualifikation]'], ['Technische Probe', '[Datum, Uhrzeit]']]),
      N('Die Inhalte beruhen auf den genannten Richtlinien und Leitfäden und sind keine Rechtsberatung. Landesrecht und Auflagen der Behörde vor Ort gehen vor.')
    ] },

  { key: 'vs_leiter', dom: 'grundlagen', title: 'Veranstaltungsleitung und Sicherheitsbesprechung', desc: 'Beauftragung, Pflichten, Abbruch',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_38'],
    hilfe: 'Die Veranstaltungsleitung muss schriftlich beauftragt, während der Veranstaltung ständig anwesend und weisungsbefugt sein. Sicherheitsbesprechung vor Beginn mit allen Diensten, Teilnehmer dokumentieren.\nAuch eine Vertretung schriftlich benennen, falls die Leitung ausfällt oder Pausen braucht.',
    beispiel: 'Beauftragt am 15.05.2027 durch den Veranstalter, Gegenzeichnung liegt vor. Sicherheitsbesprechung am 12.07.2027 um 09:00 Uhr mit Ordnungsdienst, Sanität, Feuerwehr und Polizei, Teilnehmerliste in Anlage A4.',
    blocks: [
      H('Veranstaltungsleitung'),
      L(['Der Veranstalter ist für die Sicherheit der Veranstaltung verantwortlich. Während der Veranstaltung ist er oder ein beauftragter, fachlich und persönlich geeigneter Veranstaltungsleiter ständig anwesend.', 'Die Beauftragung erfolgt schriftlich mit Verantwortungsbereichen, Pflichten und Rechten und wird vom Veranstaltungsleiter gegengezeichnet.', 'Der Veranstaltungsleiter stellt die Zusammenarbeit von Ordnungsdienst, Sanitätsdienst und Brandschutz mit Polizei, Rettungsdienst und Feuerwehr sicher.', 'Bei erhöhtem Gefährdungspotenzial findet rechtzeitig vor Beginn eine gemeinsame Sicherheitsbesprechung mit allen Beteiligten und den Vertretern der Gefahrenabwehr statt. Ablauf, besondere Gefährdungen, Maßnahmen und Vorgehen bei Störfällen werden besprochen, Verlauf und Absprachen dokumentiert.', 'Beschäftigte, Beauftragte und Einsatzkräfte werden vor der Veranstaltung vollständig und dokumentiert über Vorschriften, Aufgaben und Verhalten im Gefahrenfall unterwiesen.', 'Veranstalter und Veranstaltungsleiter sind verpflichtet, die Veranstaltung abzusagen, einzuschränken, zu unterbrechen oder abzubrechen, wenn Anforderungen nicht erfüllt werden können oder eine konkrete Gefahr für Leben, Gesundheit oder öffentliche Sicherheit besteht.']),
      K([['Veranstaltungsleiter/in', '[Name, Telefon]'], ['Vertretung', '[Name, Telefon]'], ['Beauftragt am', '[Datum, Gegenzeichnung liegt vor: ja / nein]'], ['Sicherheitsbesprechung', '[Datum, Teilnehmer]']])
    ] },

  { key: 'vs_stab', dom: 'grundlagen', title: 'Störfallstab', desc: 'Besetzung, Auslösekriterien, Arbeitsweise',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_vasi_ri_laut_text'],
    hilfe: 'Die Mitglieder müssen identisch mit der Spalte „Stab“ der Kommunikationsliste sein. Für jede Rolle eine Vertretung benennen.\nAuslösekriterien konkret festlegen, damit niemand zögert: Unwetterwarnung ab Warnstufe [Stufe], Bedrohungslage, mehr als [Zahl] Verletzte, Räumung eines Bereichs.\nSchwelle für den Stab im Regelbetrieb: {{w:schwelle.stab_regelbetrieb}}.',
    beispiel: 'Auslösekriterien: Unwetterwarnung des DWD für den Veranstaltungsort, Massenanfall von Verletzten, Räumung eines Bereichs, Bedrohungslage. Treffpunkt: Sicherheitszentrale im Rathaus, Zimmer 12.',
    blocks: [
      H('Störfallstab'),
      T('Bei einer sicherheitsrelevanten Störung unterstützt ein Störfallstab den Veranstaltungsleiter, solange die Leitung nicht von Polizei oder Feuerwehr übernommen wird. Bei großen Veranstaltungen (Schwelle: {{w:schwelle.stab_regelbetrieb}}) oder wenn es die Art der Veranstaltung erfordert, arbeitet der Stab schon im Regelbetrieb als Veranstaltungsstab zusammen.'),
      TB(['Funktion im Stab', 'Name', 'Erreichbarkeit'], [['Veranstaltungsleitung (Stabsleitung)', '[Name]', '[Telefon, Funk]'], ['Ordnungsdienstleiter', '[Name]', '[Telefon, Funk]'], ['Einsatzleiter Brandsicherheitsdienst', '[Name]', '[Telefon, Funk]'], ['Sanitätsdienst (Einsatzleiter oder Verbindungskraft)', '[Name]', '[Telefon, Funk]'], ['Verantwortliche/r Veranstaltungstechnik', '[Name]', '[Telefon, Funk]'], ['Verbindungskräfte Polizei, Feuerwehr, Rettungsdienst, Behörde', '[Name]', '[Telefon, Funk]']]),
      K([['Auslösekriterien', '[z. B. Unwetterwarnung, Bedrohung, Massenanfall von Verletzten, Räumung]'], ['Treffpunkt', '[Einsatzzentrale, Ort]'], ['Aufgabenverteilung und Abläufe', '[Anlage Störfallplan]'], ['Ausstattung', '[Führungs-, Dokumentations- und Kommunikationsmittel]']]),
      N('Der Stab hält Lage, Entscheidungen und Zeitpunkte fortlaufend schriftlich fest.')
    ] },

  { key: 'vst_betrieb', dom: 'grundlagen', title: 'Betreiber- und Veranstalterpflichten (Versammlungsstätte)', desc: 'Pflichten nach VStättV, Brandsicherheitswache, Unterweisung',
    stand: '2026-11', pruefen: '2027-11', quellen: ['q_mvstaettvo_38', 'q_43_mvstaettvo_vasi_ri_23', 'q_41_mvstaettvo', 'q_mvstaettvo_42', 'q_12_arbschg_dguv_v1', 'q_vstaettvo_bw'],
    hilfe: 'Gilt für Versammlungsstätten: Räume (Schwelle: {{w:schwelle.vstaettvo_raum}}) und im Freien Szenenflächen (Schwelle: {{w:schwelle.vstaettvo_freien}}), Landesrecht prüfen. Wer Betreiber ist (Eigentümer, Pächter, Veranstalter), im Mietvertrag klären und die Übertragung der Pflichten schriftlich festhalten.\nBrandsicherheitswache: bei Szenenfläche über 200 m² und auf Großbühnen durch die Feuerwehr, sonst nach Absprache mit der Brandschutzdienststelle.',
    beispiel: 'Betreiber: Stadthalle GmbH. Die Pflichten für den Veranstaltungstag sind am 03.05.2027 schriftlich auf den Veranstalter übertragen. Brandsicherheitswache: Freiwillige Feuerwehr, Bestätigung vom 10.06.2027 liegt vor.',
    blocks: [
      H('Pflichten nach Versammlungsstättenverordnung'),
      L(['Der Betreiber ist für die Sicherheit der Veranstaltung und die Einhaltung der Vorschriften verantwortlich. Er oder ein beauftragter Veranstaltungsleiter ist während des Betriebs ständig anwesend. Die Pflichten lassen sich schriftlich auf den Veranstalter übertragen, wenn dieser oder sein Veranstaltungsleiter die Versammlungsstätte kennt. Die Verantwortung des Betreibers bleibt bestehen.', 'Der Betreiber stellt den Betrieb ein, wenn sicherheitsnotwendige Anlagen nicht funktionieren oder Betriebsvorschriften nicht eingehalten werden können.', 'Bei erhöhten Brandgefahren richtet der Betreiber eine Brandsicherheitswache ein. Bei Szenenflächen über 200 m² und auf Großbühnen ist eine Brandsicherheitswache der Feuerwehr anwesend, es sei denn, die Dienststelle bestätigt, dass ausreichend ausgebildete eigene Kräfte vorhanden sind.', 'Im Einvernehmen mit der Brandschutzdienststelle gibt es eine Brandschutzordnung mit Aushang und Feuerwehrpläne. Das Betriebspersonal wird bei Beginn und danach mindestens jährlich zu Löscheinrichtungen, Alarmierung, Brandschutzordnung und Betriebsvorschriften unterwiesen, darüber gibt es eine Niederschrift.', 'Ein Sicherheitskonzept mit Ordnungsdienst ist aufzustellen, wenn es die Art der Veranstaltung erfordert, und ab der Schwelle {{w:schwelle.sicherheitskonzept}} immer. Es legt die Zahl der Ordnungskräfte nach Besucherzahl und Gefährdungsgrad, Sicherheitsmaßnahmen und Durchsagen fest.', 'Der Verlauf der Rettungswege im Freien, die Zufahrten und die Aufstell- und Bewegungsflächen für die Feuerwehr sind in Plänen darzustellen.']),
      K([['Betreiber', '[Name, Telefon]'], ['Pflichtenübertragung an Veranstalter', '[schriftlich am, Datum]'], ['Brandsicherheitswache', '[Feuerwehr / eigene Kräfte, Bestätigung]'], ['Brandschutzordnung', '[Stand, abgestimmt mit Dienststelle]']]),
      N('Hinweis: Die Verordnung der Länder weicht im Detail ab. Hier sind die Regelungen der Muster-Versammlungsstättenverordnung und der baden-württembergischen Fassung sinngemäß zusammengefasst. Bitte die aktuelle Landesverordnung prüfen.')
    ] },

  { key: 'fs_quellen', dom: 'grundlagen', title: 'Quellen Festivalstudien', desc: 'Literaturangaben der fünf Studienbände',
    stand: '2026-11', pruefen: '2027-11', quellen: [],
    blocks: [
      H('Quellen', 2),
      L(['Bauer, M. J., Naber, T. (Hrsg.) (2022): Musikfestivals und Open-Air-Veranstaltungen: Wirtschaftsfaktor – Krisenkommunikation – Nachhaltigkeit (Studien zum Festivalmanagement, 1). München: utzverlag.', 'Bauer, M. J., Naber, T. (Hrsg.) (2023): Barrierefreie Open-Air-Veranstaltungen: Studien zur Teilhabe auf Festivals für Menschen mit Sehbeeinträchtigung und mit körperlicher Beeinträchtigung (Studien zum Festivalmanagement, 2). München: utzverlag.', 'Bauer, M. J., Naber, T. (Hrsg.) (2024): Sicherheit und Vertrauen: Aspekte von Risikomanagement, Markenloyalität, Awareness und der Gefahr rechtsextremer Ideologien auf Festivals und Open-Air-Veranstaltungen (Studien zum Festivalmanagement, 3). München: utzverlag.', 'Bauer, M. J., Naber, T. (Hrsg.) (2025): Menschen, Marken, Moshpits: Wirtschaftliche und kommunikative Aspekte von Open-Air-Veranstaltungen am Beispiel von Metal-Festivals in Deutschland (Studien zum Festivalmanagement, 4). München: utzverlag.', 'Bauer, M. J., Naber, T. (Hrsg.) (2026): Sicherheitsgefühl und Awareness auf Musikfestivals: Wahrnehmung, Kommunikation und Schutzkonzepte für FLINTA*-Personen in Festival- und Clubkultur (Studien zum Festivalmanagement, 5). München: utzverlag.', 'Alle Bände frei abrufbar über SSOAR (ssoar.info).'])
    ] },

  // ── Einleitung und Schlussbemerkung je Dokumentart (seit 3.371) ──
  // Ton: sachlich, wie in Konzepten der Branche üblich, aus Sicht des Verfassers („wir“). Keine Floskeln, keine Wiederholung dessen, was später im Text steht.
  ...[
    ['rider', 'Technical Rider', [
      'Dieser Technical Rider beschreibt, was wir für „{{projekt}}“ am {{datum}} technisch benötigen und was wir selbst mitbringen. Er richtet sich an {{kunde}}, die Location und alle Gewerke, die mit uns auf derselben Fläche arbeiten.',
      'Die Angaben beruhen auf dem Planungsstand vom [Datum] und auf den Informationen, die uns bis dahin vorlagen. Wo noch Klammern stehen, fehlen uns Angaben der Location oder des Veranstalters.',
      'Der Rider ist Bestandteil der Vereinbarung. Lässt sich ein Punkt vor Ort nicht umsetzen, stimmen wir vorher eine gleichwertige Lösung ab und nicht erst beim Get-in.'], [
      'Wir planen mit diesem Stand. Änderungen an Bühne, Strom, Zeiten oder Zufahrt benötigen wir spätestens [Anzahl] Tage vor dem Aufbau, damit Material und Personal noch angepasst werden können.',
      'Rückfragen beantwortet {{ansprechpartner}} unter {{telefon}} oder {{email}}. Am Veranstaltungstag ist unsere Technische Leitung vor Ort erste Ansprechperson für alle Gewerke.',
      'Es gilt die zuletzt freigegebene Fassung dieses Riders. Ältere Fassungen bitte nicht mehr verwenden.']],
    ['ablauf', 'Ablaufplan und Crew-Info', [
      'Diese Crew-Info fasst zusammen, was alle Beteiligten für „{{projekt}}“ am {{datum}} wissen müssen: wann was passiert, wer wofür zuständig ist und worauf wir vor Ort achten.',
      'Bitte vor dem ersten Einsatztag einmal vollständig lesen. Die Gewerkeverantwortlichen haben den Ablaufplan ausgedruckt dabei, die aktuelle Fassung liegt zusätzlich bei der Produktionsleitung.'], [
      'Zeiten können sich am Veranstaltungstag noch verschieben. Verbindlich ist, was die Produktionsleitung im Briefing oder über Funk durchgibt.',
      'Wer Fragen hat oder merkt, dass etwas nicht passt, meldet sich direkt bei {{ansprechpartner}} unter {{telefon}}. Lieber einmal mehr nachfragen als auf Verdacht handeln.',
      'Treffpunkt zum Briefing: [Ort] um [Uhrzeit].']],
    ['gbu', 'Gefährdungsbeurteilung', [
      'Mit dieser Gefährdungsbeurteilung ermitteln wir die Gefährdungen bei Aufbau, Betrieb und Abbau der Veranstaltungstechnik für „{{projekt}}“ am {{datum}} und legen die erforderlichen Schutzmaßnahmen fest. Grundlage ist § 5 Arbeitsschutzgesetz.',
      'Sie gilt für das Personal von {{firma}} und für alle, die in unserem Auftrag arbeiten. Mit anderen Arbeitgebern auf derselben Fläche stimmen wir uns nach § 8 Arbeitsschutzgesetz ab.',
      'Bewertet wird der Planungsstand vom [Datum]. Ändern sich Ort, Aufbau oder Ablauf, passen wir die Beurteilung an, bevor die betroffenen Arbeiten beginnen.'], [
      'Die festgelegten Maßnahmen werden vor Arbeitsbeginn umgesetzt und in der Unterweisung erklärt. Ob sie wirken, prüft die verantwortliche Person vor Ort während des Aufbaus und vor der Abnahme.',
      'Neue Gefährdungen, Beinaheunfälle und Unfälle werden sofort an [Funktion, Name] gemeldet. Sie fließen in die nächste Fassung dieser Beurteilung ein.',
      'Die Gefährdungsbeurteilung wird zusammen mit den Unterweisungsnachweisen aufbewahrt und auf Verlangen der Aufsichtsbehörde oder der Berufsgenossenschaft vorgelegt.']],
    ['sicherheit', 'Sicherheitskonzept', [
      'Dieses Sicherheitskonzept beschreibt, wie bei „{{projekt}}“ am {{datum}} die Sicherheit der Besucherinnen und Besucher, der Mitwirkenden und der Beschäftigten gewährleistet wird. Erstellt wurde es von {{firma}} im Auftrag von {{kunde}}.',
      'Es legt Organisation, Zuständigkeiten, Kommunikationswege und Maßnahmen für den Regelbetrieb und für Störungen fest. Es richtet sich an die Genehmigungsbehörde, Polizei, Feuerwehr, Rettungsdienst und an alle Stellen, die am Ablauf beteiligt sind.',
      'Grundlage sind die Angaben des Veranstalters, die Ortsbegehung am [Datum] und die Abstimmungen mit Behörden und Diensten. Offene Punkte sind im Text gekennzeichnet.'], [
      'Das Konzept ist für alle Beteiligten verbindlich. Die Veranstaltungsleitung sorgt dafür, dass Ordnungsdienst, Technik und Mitwirkende die für sie relevanten Teile kennen und im Briefing besprochen haben.',
      'Ändern sich Besucherzahl, Fläche, Programm oder Lage, wird das Konzept fortgeschrieben und die Änderung den beteiligten Stellen mitgeteilt. Nach der Veranstaltung werten wir Einsatz und Ereignisse aus und übernehmen die Erkenntnisse in die nächste Fassung.',
      'Ansprechperson für dieses Konzept ist {{ansprechpartner}}, {{telefon}}, {{email}}.']],
    ['bso', 'Brandschutzordnung', [
      'Diese Brandschutzordnung gilt für „{{projekt}}“ am {{datum}} am Veranstaltungsort [Ort]. Sie ist nach DIN 14096 gegliedert: Teil A richtet sich an alle Personen auf dem Gelände, Teil B an alle, die dort arbeiten, Teil C an die Personen mit besonderen Aufgaben im Brandschutz.',
      'Sie ergänzt die Brandschutzregelungen der Location und das Sicherheitskonzept der Veranstaltung. Hat der Ort eine eigene Brandschutzordnung, gilt diese vorrangig.'], [
      'Teil A wird gut sichtbar ausgehängt, Teil B erhalten alle Beschäftigten und Helfer vor ihrem Einsatz, Teil C die benannten Personen. Die Kenntnisnahme wird schriftlich bestätigt.',
      'Die Brandschutzordnung wird überprüft, sobald sich Aufbau, Nutzung oder Zuständigkeiten ändern. Verantwortlich dafür ist [Funktion, Name].']],
    ['antrag', 'Genehmigungsunterlagen', [
      'Mit diesen Unterlagen beantragen wir im Auftrag von {{kunde}} die erforderlichen Genehmigungen für „{{projekt}}“ am {{datum}}. Sie fassen die Eckdaten der Veranstaltung zusammen und führen auf, welche Nachweise beiliegen und welche nachgereicht werden.',
      'Fehlen aus Ihrer Sicht Angaben oder Unterlagen, bitten wir um eine kurze Nachricht. Je früher wir davon wissen, desto zügiger können wir sie beibringen.'], [
      'Für Rückfragen und eine Abstimmung vor Ort stehen wir gern zur Verfügung: {{ansprechpartner}}, {{telefon}}, {{email}}.',
      'Nachgereichte Unterlagen senden wir mit Bezug auf diesen Antrag und mit Datum, damit die Zuordnung eindeutig bleibt.']],
    ['hygiene', 'Hygienekonzept', [
      'Dieses Hygienekonzept regelt den Umgang mit Lebensmitteln und Getränken bei „{{projekt}}“ am {{datum}}. Es gilt für alle Stände, Ausgaben und Küchenbereiche, die vom Veranstalter oder in seinem Auftrag betrieben werden.',
      'Ziel ist, dass niemand durch verdorbene oder verunreinigte Speisen krank wird. Dafür ist festgelegt, wer verantwortlich ist, wie Waren angenommen, gelagert und zubereitet werden und wie das Personal belehrt wird.',
      'Gastronomiebetriebe mit eigener Gewerbeerlaubnis arbeiten nach ihrem eigenen Hygienekonzept und bestätigen dem Veranstalter vorab, dass es vorliegt.'], [
      'Verantwortlich für die Lebensmittelhygiene ist [Name], erreichbar unter [Telefon]. Vor der Öffnung wird jeder Stand anhand der Checkliste kontrolliert.',
      'Auffälligkeiten wie Probleme bei der Kühlung, Erkrankungen im Personal oder Beschwerden von Gästen werden sofort gemeldet und im Protokoll festgehalten.',
      'Bei einer Kontrolle durch die Lebensmittelüberwachung legen wir dieses Konzept, die Temperaturprotokolle und die Belehrungsnachweise vor.']],
    ['zufahrtskonzept', 'Zufahrtsschutzkonzept', [
      'Dieses Zufahrtsschutzkonzept beschreibt, wie die Veranstaltungsflächen von „{{projekt}}“ am {{datum}} gegen das unbefugte Einfahren von Fahrzeugen geschützt werden, absichtlich wie unbeabsichtigt. Erstellt wurde es von {{firma}} im Auftrag von {{kunde}} und abgestimmt mit [Polizei, Ordnungsamt].',
      'Grundlage sind die Bewertung jeder einzelnen Zufahrt, die örtlichen Gegebenheiten und das Vorgehen nach DIN SPEC 91414-2. Maßnahmen, Produkte und Standorte gelten für diese Veranstaltung und lassen sich nicht ungeprüft auf andere Orte übertragen.',
      'Rettungswege und Zufahrten für Einsatzfahrzeuge bleiben jederzeit nutzbar. Wie das sichergestellt wird, ist bei jeder Zufahrt beschrieben.'], [
      'Die Zufahrtsschutzpunkte werden vor Einlassbeginn aufgebaut, von [Funktion] abgenommen und bis zum Ende der Veranstaltung gehalten. Abweichungen vor Ort werden dokumentiert und mit der Polizei abgestimmt.',
      'Das Konzept wird fortgeschrieben, wenn sich Fläche, Programm oder Lagebild ändern. Erkenntnisse aus dem Betrieb übernehmen wir in die Risikomanagementakte.',
      'Angaben zu Schwachstellen und Standorten sind nur für die beteiligten Stellen bestimmt und werden nicht veröffentlicht.']],
    ['risiko', 'Risikoanalyse', [
      'In dieser Risikoanalyse bewerten wir, welche Ereignisse bei „{{projekt}}“ am {{datum}} Menschen oder den Ablauf gefährden können, wie wahrscheinlich sie sind und wie schwer die Folgen wären. Daraus ergibt sich, welche Maßnahmen nötig sind und welches Restrisiko bewusst getragen wird.',
      'Das Vorgehen folgt dem Prozess nach DIN ISO 31000. Die Einstufung stützt sich auf Erfahrungen aus vergleichbaren Veranstaltungen, die Angaben des Veranstalters und die Hinweise von Polizei, Feuerwehr und Rettungsdienst.'], [
      'Die Bewertung ist eine begründete Einschätzung zum Stand vom [Datum]. Sie wird überprüft, sobald sich Lage, Programm oder Rahmenbedingungen ändern.',
      'Die festgelegten Maßnahmen fließen in das Sicherheitskonzept ein. Für jede Maßnahme ist eine verantwortliche Stelle mit Frist benannt, die Umsetzung kontrolliert [Funktion, Name].']],
    ['rigging', 'Riggingkonzept', [
      'Dieses Riggingkonzept beschreibt, wie bei „{{projekt}}“ am {{datum}} Lasten angeschlagen, gehoben und über Personen betrieben werden und wie Arbeiten in der Höhe gesichert sind. Es ist zugleich die Gefährdungsbeurteilung für Rigging und Absturzsicherung.',
      'Grundlage sind die Lastangaben der Location, die Freigabe der Anschlagpunkte vom [Datum] und die Planung der Gewerke. Verantwortlich für die Umsetzung vor Ort ist [Name, Qualifikation].'], [
      'Vor dem Anheben jeder Last prüft die verantwortliche Person, ob Anschlagpunkte, Material und Lastverteilung diesem Konzept entsprechen. Abweichungen werden vorher abgestimmt und dokumentiert, nicht vor Ort improvisiert.',
      'Prüfnachweise, Lastberechnung und Unterweisungsnachweise liegen während Aufbau und Betrieb bei [Funktion] vor und werden auf Verlangen vorgelegt.']],
    ['laiencheck', 'Sicherheitscheck', [
      'Dieser Sicherheitscheck hilft, die Technik bei „{{projekt}}“ am {{datum}} sicher aufzubauen und zu betreiben, auch wenn keine Fachfirma die ganze Zeit vor Ort ist. Er geht Strom, Licht, Ton, Bühne und Catering der Reihe nach durch.',
      'Die Punkte sind bewusst einfach gehalten. Wo eine Elektrofachkraft oder eine andere Fachkraft nötig ist, steht das ausdrücklich dabei. Im Zweifel vorher nachfragen: {{ansprechpartner}}, {{telefon}}.'], [
      'Den Check vor der Öffnung einmal vollständig durchgehen und abhaken, am besten zu zweit. Was nicht erfüllt ist, wird behoben oder der betroffene Bereich bleibt geschlossen.',
      'Den ausgefüllten Check zu den Unterlagen der Veranstaltung nehmen. Er belegt, dass sorgfältig geprüft wurde.']],
    ['drohne', 'Drohnenflug-Antrag', [
      'Wir beantragen die Zustimmung zum Betrieb eines unbemannten Luftfahrzeugs in geografischen Gebieten nach § 21h LuftVO für „{{projekt}}“ am {{datum}}. Die Flüge dienen [Zweck, z. B. Foto- und Videoaufnahmen der Veranstaltung].',
      'Auf den folgenden Seiten prüfen wir die betroffenen Gebiete und beschreiben Flugablauf, eingesetzte Geräte, Fernpilot und Sicherheitsmaßnahmen. Geflogen wird ausschließlich im beantragten Zeitraum und Gebiet.'], [
      'Wir halten die Auflagen der Zustimmung und die Weisungen von Polizei und Veranstaltungsleitung vor Ort ein. Bei unklarer Lage im Gebiet oder ungeeignetem Wetter findet kein Flug statt.',
      'Für Rückfragen steht {{ansprechpartner}} zur Verfügung: {{telefon}}, {{email}}. Für eine Rückmeldung bis [Datum] wären wir dankbar, damit wir die Planung abschließen können.']],
    ['umzug', 'Umzugsplanung', [
      'Diese Unterlage beschreibt die Planung des Umzugs „{{projekt}}“ am {{datum}}: Strecke, Zeitplan, Aufstellung, Teilnehmende, Ordnerdienst und Absicherung. Sie richtet sich an die Genehmigungsbehörde, Polizei, Feuerwehr, Rettungsdienst und an die Zugleitung.',
      'Ein Umzug ist eine Veranstaltung in Bewegung. Zuschauerinnen und Zuschauer stehen dicht an der Strecke, Fahrzeuge fahren durch Menschenmengen. Deshalb gelten für Festwagen, Fahrer und Wagenbegleiter eigene Regeln, die in den Teilnahmebedingungen stehen.'], [
      'Alle Gruppen erhalten vorab die Teilnahmebedingungen und bestätigen sie schriftlich. Vor dem Start nimmt die Zugleitung jeden Wagen anhand der Prüfliste ab. Wer nicht abgenommen ist, fährt nicht mit.',
      'Während des Umzugs entscheidet die Zugleitung in Abstimmung mit der Polizei über Halt, Umleitung oder Abbruch. Die Erfahrungen aus diesem Umzug fließen in die Planung für das nächste Jahr ein.']],
    ['vorlage', 'Sicherheitskonzept mit Zufahrtsschutz', [
      'Dieses Sicherheitskonzept beschreibt die Maßnahmen für einen sicheren Ablauf von „{{projekt}}“ am {{datum}}. Neben Organisation, Zuständigkeiten und Räumung umfasst es den Schutz der Veranstaltungsflächen gegen Überfahrten und die Handlungsanweisungen für Störungen in den Anlagen.',
      'Erstellt wurde es von {{firma}} im Auftrag von {{kunde}}. Grundlage sind Ortsbegehung, Gefährdungsbewertung und die Abstimmungen mit Ordnungsamt, Polizei, Feuerwehr und Rettungsdienst. Die Anlagen sind für den Einsatz vor Ort gedacht und können einzeln ausgedruckt werden.'], [
      'Das Konzept ist für alle Beteiligten verbindlich. Die Veranstaltungsleitung stellt sicher, dass Ordnungsdienst, Zufahrtsschutz, Technik und Mitwirkende die für sie relevanten Teile und Anlagen kennen.',
      'Ändern sich Besucherzahl, Fläche, Programm oder Lagebild, wird das Konzept fortgeschrieben und den beteiligten Stellen erneut vorgelegt. Angaben zu Schwachstellen und Standorten des Zufahrtsschutzes sind nur für die beteiligten Stellen bestimmt.',
      'Ansprechperson für dieses Konzept ist {{ansprechpartner}}, {{telefon}}, {{email}}.']],
    ['awareness', 'Awareness-Konzept', [
      'Dieses Awareness-Konzept beschreibt, wie wir bei „{{projekt}}“ am {{datum}} dafür sorgen, dass sich Gäste und Mitwirkende sicher und respektiert fühlen, und wie wir reagieren, wenn jemand Grenzüberschreitungen, Diskriminierung oder Belästigung erlebt.',
      'Es legt fest, wer im Awareness-Team ansprechbar ist, wo es Anlaufstellen gibt, wie Fälle aufgenommen werden und wie das Team mit Ordnungsdienst, Sanität und Veranstaltungsleitung zusammenarbeitet. Grundsatz ist: Die betroffene Person entscheidet, was passiert.'], [
      'Awareness wirkt nur, wenn alle Beteiligten das Konzept kennen. Deshalb wird es im Briefing für Ordnungsdienst, Bar, Technik und Helfer vorgestellt, die wichtigsten Punkte hängen an den Anlaufstellen aus.',
      'Nach der Veranstaltung wertet das Team die Fälle anonymisiert aus und übernimmt die Erkenntnisse in die nächste Fassung. Ansprechperson: [Name], [Telefon].']],
    ['barrierefrei', 'Barrierefreiheitskonzept', [
      'Dieses Barrierefreiheitskonzept beschreibt, wie Menschen mit Behinderungen und Menschen mit eingeschränkter Mobilität „{{projekt}}“ am {{datum}} besuchen und gleichberechtigt teilnehmen können. Es betrifft Information, Anreise, Gelände, Sanitäranlagen, Programm und den Notfall.',
      'Gemeint sind Rollstuhlnutzende ebenso wie blinde und sehbehinderte, gehörlose und schwerhörige Menschen, Menschen mit Lernschwierigkeiten und ältere Gäste. Was noch nicht barrierefrei ist, benennen wir offen, damit sich Gäste darauf einstellen können.'], [
      'Die Angaben zur Barrierefreiheit veröffentlichen wir vorab auf [Website, Ticketshop], damit Gäste ihren Besuch planen können. Fragen beantwortet [Name] unter [Telefon, E-Mail].',
      'Rückmeldungen von Gästen mit Behinderung nutzen wir für die nächste Veranstaltung. Bei der Planung beziehen wir die Betroffenen und örtliche Verbände frühzeitig ein.']],
    ['krisenkomm', 'Krisenkommunikationsplan', [
      'Dieser Krisenkommunikationsplan legt fest, wer bei „{{projekt}}“ am {{datum}} im Ereignisfall was an wen kommuniziert: an Gäste vor Ort, an Einsatzkräfte, an Mitwirkende, an die Presse und über die eigenen Kanäle.',
      'In einer Krise fehlt die Zeit, Zuständigkeiten und Formulierungen erst zu klären. Deshalb sind Wege, Freigaben und Textvorlagen hier vorbereitet. Sprecherin oder Sprecher nach außen ist [Name, Funktion], die Abstimmung mit der Polizei läuft über den Störfallstab.'], [
      'Der Plan wird allen Mitgliedern des Störfallstabs vor der Veranstaltung ausgehändigt und im Briefing besprochen. Kontaktlisten und Zugänge zu den Kanälen werden am Veranstaltungstag noch einmal geprüft.',
      'Im Ereignisfall gilt: erst die Lage klären, dann gesichert informieren, keine Vermutungen. Nach der Veranstaltung werten wir aus, was funktioniert hat und was nicht.']],
    ['besucher', 'Besucherkonzept', [
      'Dieses Besucherkonzept beschreibt, wie die Gäste von „{{projekt}}“ am {{datum}} vor und während der Veranstaltung informiert, gelenkt und betreut werden, vom Ticketkauf über Anreise und Orientierung auf dem Gelände bis zur Rückmeldung nach dem Besuch.',
      'Gute Information sorgt für einen ruhigeren Ablauf. Wer weiß, wann Einlass ist, wo die Toiletten sind und wie er nach Hause kommt, staut sich weniger und fragt seltener nach.'], [
      'Alle Informationen für Gäste laufen über [Funktion, Name] zusammen, damit Website, Social Media, Beschilderung und Durchsagen dasselbe sagen. Änderungen am Veranstaltungstag werden zuerst intern abgestimmt und dann auf allen Kanälen gleichzeitig veröffentlicht.',
      'Nach der Veranstaltung werten wir Rückmeldungen, Beschwerden und Zahlen aus und übernehmen die Ergebnisse in die nächste Planung.']],
    ['nachhaltig', 'Nachhaltigkeitskonzept', [
      'Dieses Nachhaltigkeitskonzept beschreibt, wie „{{projekt}}“ am {{datum}} Ressourcen schont, Abfall vermeidet und Emissionen verringert. Es konzentriert sich auf die Handlungsfelder mit dem größten Einfluss: [z. B. Anreise, Energie, Gastronomie, Abfall].',
      'Die Ziele sind so gewählt, dass sie messbar und mit dem vorhandenen Budget erreichbar sind. Wenige Maßnahmen, die wirklich umgesetzt werden, bringen mehr als eine lange Liste.'], [
      'Verantwortlich für die Umsetzung ist [Name, Funktion]. Zu jedem Ziel erheben wir die vereinbarten Kennzahlen und vergleichen sie nach der Veranstaltung mit dem Vorjahr bzw. mit unserer Schätzung.',
      'Die Ergebnisse teilen wir mit Partnern, Dienstleistern und Gästen, auch dort, wo wir unsere Ziele noch nicht erreicht haben.']],
    ['wirtschaft', 'Regionale Wertschöpfung', [
      'Diese Unterlage schätzt ab, welche wirtschaftlichen Effekte „{{projekt}}“ für die Region hat: Ausgaben der Gäste vor Ort, Aufträge an regionale Unternehmen und Umsätze in Gastronomie, Handel und Beherbergung.',
      'Die Zahlen sind Orientierungswerte aus Studien und eigene Erhebungen. Sie ersetzen keine wissenschaftliche Untersuchung, geben aber eine belastbare Größenordnung für Gespräche mit Kommune, Förderern und Sponsoren.'], [
      'Die Berechnung beruht auf den genannten Besucherzahlen und Ausgabewerten. Ändern sich diese, ändert sich das Ergebnis entsprechend. Alle Annahmen stehen im Text, damit die Rechnung nachvollziehbar bleibt.',
      'Für eine genauere Aussage empfehlen wir eine Befragung der Gäste während der Veranstaltung nach dem beschriebenen Schema.']],
    ['allg', 'Dokument', [
      'Dieses Dokument behandelt [Thema] für „{{projekt}}“ am {{datum}}. Es wurde von {{firma}} im Auftrag von {{kunde}} erstellt und richtet sich an [Adressaten].',
      'Grundlage ist der Planungsstand vom [Datum]. Offene Punkte sind im Text gekennzeichnet.'], [
      'Änderungen am Programm, an der Besetzung oder an den Rahmenbedingungen teilen wir rechtzeitig mit. Es gilt die zuletzt freigegebene Fassung.',
      'Rückfragen beantwortet {{ansprechpartner}} unter {{telefon}} oder {{email}}.']]
  ].flatMap(([k, art, ein, aus]) => [
    { key: 'ein_' + k, dom: 'grundlagen', icon: 'info', title: 'Einleitung' + (k === 'allg' ? '' : ': ' + art), desc: 'Anlass, Zweck, Adressaten, Planungsstand',
      stand: '2026-12', pruefen: '2027-12', quellen: [],
      hilfe: 'Die Einleitung lesen Behörde und Partner zuerst. Drei bis sechs Sätze genügen: Anlass, Zweck, für wen das Dokument gedacht ist und auf welchem Stand es beruht. Klammern ersetzen, Sätze, die nicht passen, streichen. Schreib so, wie du es auch am Telefon erklären würdest.',
      blocks: [H('Einleitung'), ...ein.map(T)] },
    { key: 'ende_' + k, dom: 'grundlagen', icon: 'pen', title: 'Schlussbemerkung' + (k === 'allg' ? '' : ': ' + art), desc: 'Verbindlichkeit, Fortschreibung, Ansprechperson',
      stand: '2026-12', pruefen: '2027-12', quellen: [],
      hilfe: 'Der Schluss sagt, was mit dem Dokument passiert: wer es kennen muss, wann es fortgeschrieben wird und wer bei Rückfragen erreichbar ist. Die genannte Person muss tatsächlich erreichbar sein. Kein Fazit, das den Inhalt wiederholt.',
      blocks: [H('Schlussbemerkung'), ...aus.map(T)] }
  ])

];
