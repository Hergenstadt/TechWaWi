// Projekt-Module: Der Kern (Kopf, Zeitplan, Equipment) ist immer da, alles andere wird pro Projekt dazugebucht.
// Entfernen blendet ein Modul nur aus – die Daten bleiben erhalten.
const MODULES = [
  { key: 'equipment', name: 'Equipment', tagline: 'Geräte und Cases packen, ausgeben, zurückbuchen.', features: ['Packliste mit Scanner', 'Teilrückgabe und Nachträge', 'Material und Kabel inklusive'], color: '#0a84ff', group: 'Ausrüstung' },
  { key: 'tasks', name: 'Aufgaben & Fristen', tagline: 'Wer macht was bis wann, mit Vorschlägen für Genehmigungen.', features: ['Eine verantwortliche Person je Aufgabe', 'Fristen rückwärts vom Veranstaltungstag', 'Erinnerung per E-Mail'], color: '#30b0c7', group: 'Organisation' },
  { key: 'safety', name: 'Vorprüfung & Kapazität', tagline: 'Welche Unterlagen braucht ihr, und wie viele Personen passen hinein?', features: ['Unterlagen mit Paragraf und Haken', 'Fläche gegen Rettungswege nach VStättVO', 'Toiletten und Rollstuhlplätze'], color: '#ff453a', group: 'Planung' },
  { key: 'live', name: 'Live-Tag', tagline: 'Tagebuch am Veranstaltungstag, schnell getippt am Handy.', features: ['Vorfälle bleiben offen, bis sie erledigt sind', 'Besucher am Eingang per Handy zählen', 'Wartet ohne Netz im Gerät'], color: '#ff375f', group: 'Planung' },
  { key: 'patch', name: 'Kanalliste', tagline: 'Eingänge und Monitorwege, vorgeschlagen aus dem Bühnenplan.', features: ['Schlagzeug und Co. werden zu Kanälen', 'Linecheck mit Haken für Bühne und Pult', 'Link für die Band'], color: '#bf5af2', group: 'Planung' },
  { key: 'timer', name: 'Bühnen-Timer', tagline: 'Restzeit groß auf der Bühne, gesteuert vom Handy.', features: ['Zeiten kommen aus dem Ablauf', 'Nachricht auf den Bildschirm', 'Zählt auch bei Netzausfall weiter'], color: '#ff9500', group: 'Planung' },
  { key: 'signal', name: 'Verkabelung', tagline: 'Was steckt wo drin? Ton, Licht, Bild, Netzwerk und Strom in einem Plan.', features: ['Vorschlag aus der Packliste', 'Prüft, ob die Anschlüsse passen', 'Kabelliste mit eurem Bestand'], color: '#30b0c7', group: 'Planung' },
  { key: 'power', name: 'Strom-Check', tagline: 'Reicht der Strom? Watt aus der Packliste, verteilt auf Anschlüsse und Phasen.', features: ['Vorschlag, welcher Anschluss reicht', 'Weitere Verbraucher wie Catering', 'Watt einmal eintragen, gilt überall'], color: '#ffb300', group: 'Planung' },
  { key: 'weather', name: 'Wetter & Wind', tagline: 'Vorhersage und DWD-Warnungen gegen die Windgrenze eurer Aufbauten.', features: ['Grenze aus dem Prüfbuch, Stufen automatisch', 'Wer misst, was passiert, wohin', 'Windprotokoll am Handy'], color: '#32ade6', group: 'Planung' },
  { key: 'expenses', name: 'Auslagen & Fahrten', tagline: 'Beleg fotografieren, Kilometer eintragen, Geld zurückbekommen.', features: ['Jeder trägt seine eigenen Auslagen ein', 'Erstattet oder abgelehnt auf einen Blick', 'Fließt ins Controlling'], color: '#34c759', group: 'Geld' },
  { key: 'files', name: 'Dateien', tagline: 'Alle Unterlagen des Projekts an einem Ort.', features: ['Verträge, Pläne, Fotos', 'Eigener Ordner in der Dateiablage', 'Drag & Drop'], color: '#ff9f0a', group: 'Planung' },
  { key: 'notes', name: 'Notizen & Links', tagline: 'Absprachen, Ansprechpartner und wichtige Webseiten an einer Stelle.', features: ['Notizen, die alle im Team sehen', 'Links zu Cloud-Ordnern, Tickets und Locations', 'Ein Klick öffnet den Link'], color: '#ffd60a', group: 'Planung' },
  { key: 'catering', name: 'Crew-Verpflegung', tagline: 'Essen und Trinken beim langen Aufbau selbst organisieren.', features: ['Wünsche sammeln, Daumen hoch', 'Einkaufsliste: wer kauft was', 'Ideen passend zu Kühlschrank und Mikrowelle', 'Kassenbuch mit Ausgleich'], color: '#ff9f0a', group: 'Planung' },
  { key: 'advancing', name: 'Advancing', tagline: 'Künstler und Dienstleister tragen ihre Angaben per Link selbst ein.', features: ['Eigener Link pro Act, ohne Anmeldung', 'Kontakt, Anreise, Technik und Catering abfragen', 'Status offen, eingegangen, geprüft'], color: '#bf5af2', group: 'Planung' },
  { key: 'handover', name: 'Übergabe', tagline: 'Ausleih- und Übergabelisten mit Unterschrift auf dem iPad.', features: ['Leihe, Verleih, Rückgabe, Abnahme', 'Unterschrift mit Apple Pencil oder Finger', 'PDF als Nachweis, danach gesperrt'], color: '#5e5ce6', group: 'Planung' },
  { key: 'contracts', name: 'Verträge', tagline: 'Miet- und Dienstleistungsverträge aus Vorlagen, digital unterschrieben.', features: ['Vorlagen mit Platzhaltern, frei bearbeitbar', 'Kunde, Zeitraum, Geräte und Summe aus dem Beleg', 'Unterschrift auf dem iPad, PDF zum Versenden'], color: '#30b350', group: 'Planung' },
  { key: 'time', name: 'Zeiterfassung', tagline: 'Arbeitszeiten pro Projekt per Stempeluhr oder Nachtrag.', features: ['Start/Stopp per Tipp, auch am Handy', 'Aufbau, Abbau, Show, Fahrt', 'Stunden und Kosten pro Person'], color: '#ff375f', group: 'Planung' },
  { key: 'studio', name: 'Dokument-Studio', tagline: 'Technical Rider und mehr als PDF im Firmen-Branding.', features: ['Vorlagen und Bausteine zu Technik und Sicherheit', 'Logo und Farben aus dem Firmenprofil', 'Eigene Bausteine speichern'], color: '#5856d6', group: 'Planung', beta: true },
  { key: 'maps', name: 'Karten', tagline: 'Streckenpläne und Lagepläne auf OpenStreetMap.', features: ['Umzugsstrecken, Sperrungen und Umleitungen zeichnen', 'Längen und Flächen automatisch', 'PDF und Einbindung in Dokumente'], color: '#ff2d92', group: 'Planung', beta: true },
  { key: 'plans', name: 'Pläne', tagline: 'Site-Plan und Truss-Plan direkt im Projekt zeichnen.', features: ['Geräte und Kabel platzieren', 'Locations als Vorlage speichern', 'Belegung für Licht und Ton'], color: '#34c759', group: 'Planung', beta: true },
  { key: 'acoustics', name: 'Beschallung', tagline: 'Pegel, Abdeckung und optimale Einstellungen für PA, Delay und Monitore berechnen.', features: ['Pegelkarte nach Frequenzband, Halle leer oder voll', 'Optimierer liefert Winkel, Delay, Pegel und Frequenzweiche', 'PDF-Bericht, CSV und JSON-Export'], color: '#ff6b35', group: 'Planung', beta: true, requires: 'plans' },
  { key: 'light', name: 'Licht', tagline: 'Leuchten adressieren, patchen und als Plan mit Adressen und Patchliste ausgeben.', features: ['Auto-Adressvergabe, Kanäle aus der Leuchtendatenbank', 'Plan mit Adressen an den Geräten', 'Patchliste als PDF und CSV'], color: '#ffcc00', group: 'Planung', beta: true },
  { key: 'tuning', name: 'Einmessen', tagline: 'Anlage mit Messmikrofon einmessen: Laufzeiten, Sub-Abgleich, EQ und Raum – abgeglichen mit dem Beschallungsplan.', features: ['Sweep-Messung mit Impulsantwort, Frequenzgang, Nachhall und STI', 'Delay, Polarität und EQ-Vorschlag aus dem Wissen über Anlage und Raum', 'Ergebnisse zurück in die Beschallung, Messprotokoll als PDF'], color: '#30b0c7', group: 'Planung', beta: true, requires: 'acoustics' },
  { key: 'docs', name: 'Belege', tagline: 'Angebote, Auftragsbestätigungen und Rechnungen zum Projekt.', features: ['Beleg per Klick aus dem Equipment', 'Status und Beträge im Blick'], color: '#af52de', group: 'Geld', needs_invoice: true },
  { key: 'controlling', name: 'Controlling', tagline: 'Was bleibt übrig? Erlöse gegen Kosten pro Projekt.', features: ['Rechnungen und Plan aus Angebot oder Auftrag', 'Arbeitszeit mal Stundensatz', 'Fremdkosten erfassen, Deckungsbeitrag in Prozent'], color: '#30d158', group: 'Geld', needs_invoice: true },
  { key: 'event', name: 'Personen, Schichten & Zutritt', tagline: 'Alle Beteiligten, Schichtplan, Zonen, Badges und Einlass-Kontrolle an einem Ort.', features: ['Personen mit Foto, Firma, Rolle, in Gruppen', 'Schichtplan, Helfer sehen ihren Plan per Link auf dem Handy', 'Badges gestalten und drucken, Schnittkontur für den Plotter', 'Zonen pro Gruppe, Einlass per QR-Scan auch ohne Netz', 'Import und Export per CSV'], color: '#ff375f', group: 'Planung' },
  { key: 'export', name: 'Export', tagline: 'Alle Berichte und Listen des Projekts an einer Stelle holen.', features: ['Eine Seite für alles, was die gebuchten Module ausgeben', 'Einheitliche Dateinamen mit Version und Datum', 'Mehrere Dateien auf einmal als ZIP'], color: '#64748b', group: 'Planung' },
];

// Ausführliche Infos für die Detailansicht in der Galerie
const MORE = {
  equipment: { about: 'Das Herzstück jedes Projekts: Du legst fest, welche Geräte und Cases mitgenommen werden, und buchst sie per Scanner raus und wieder zurück. So weißt du jederzeit, was noch unterwegs ist und wer es hat.', tips: ['Teilrückgaben sind möglich – nur einen Teil zurückbuchen.', 'Zusätzlich Mitgenommenes lässt sich als Nachtrag erfassen und später abrechnen.', 'Material ohne QR-Code und Kabel gehören dazu.', 'Ohne dieses Modul entfallen auch der „nächste Schritt“ und der Scanner im Projekt.'] },
  files: { about: 'Jedes Projekt bekommt einen eigenen Ordner in der Dateiablage. Alles, was zum Projekt gehört, liegt dort: Verträge, Pläne, Fotos, Technical Riders.', tips: ['Dateien per Drag & Drop hochladen.', 'Der Ordner ist auch in der Dateiablage zu finden.', 'Beim Löschen des Moduls landen die Dateien im Papierkorb der Dateiablage.'] },
  notes: { about: 'Kurze Texte und Webadressen, die alle im Team sehen sollen: Ansprechpartner vor Ort, Parkplatz, Absprachen, dazu Links zu Cloud-Ordnern, Tickets oder der Location.', tips: ['Mehrere Notizen mit Titel möglich.', 'Notizen erscheinen auch im PDF-Export des Projekts.'] },
  links: { about: 'Alles, was im Netz liegt, an einer Stelle: Cloud-Ordner, Location-Seite, Ticket, Karte, Ablaufplan.', tips: ['Ein Klick öffnet den Link in einem neuen Tab.', 'Jeder Link kann eine eigene Beschreibung haben.'] },
  advancing: { about: 'Statt Rider und Ansprechpartner per Mail zusammenzusuchen: Lege für jeden Künstler, Redner oder Dienstleister einen Eintrag an und schicke den persönlichen Link. Dort trägt er Kontakt, Anreise, Auftritt, Technik und Verpflegung selbst ein und schickt die Angaben ab. Du siehst im Projekt sofort, wer noch offen ist, und markierst geprüfte Angaben.', tips: ['Der Link braucht keine Anmeldung. Wer ihn kennt, kann die Angaben sehen und ändern, also nur an den Act schicken.', 'Ein neuer Link macht den alten ungültig.', 'Den Rider als Cloud-Link eintragen lassen, Dateien werden nicht hochgeladen.', 'Geprüfte Angaben kann der Act nicht mehr selbst ändern.'] },
  handover: { about: 'Wenn Material von einem anderen Lager kommt oder verliehen wird: Liste anlegen (aus den Projektgeräten oder frei), Gegenstelle eintragen, beide Seiten unterschreiben auf dem iPad. Das Protokoll wird gesperrt und lässt sich als PDF ablegen.', how: ['Neues Protokoll, Art wählen', 'Positionen aus dem Projekt übernehmen oder eintragen', 'Beide unterschreiben, Abschließen, PDF'] },
  contracts: { about: 'Für alles, was ihr extern vermietet: Vorlage wählen (Mietvertrag, Dienstleistung, Leihe, Selbstauskunft, Mietbedingungen), Kunde, Zeitraum, Geräteliste und Summe werden aus Projekt und Beleg eingesetzt. Du passt den Text an, beide Seiten unterschreiben auf dem iPad, der Vertrag wird gesperrt und als PDF verschickt.', how: ['Vertrag anlegen, Vorlage wählen', 'Text prüfen und anpassen', 'Beide unterschreiben, Abschließen, PDF per Mail senden'], tips: ['Vorlagen pflegst du unter „Vorlagen“ und sie gelten für alle Projekte.', 'Die mitgelieferten Texte sind Muster, bitte einmal rechtlich prüfen lassen.'] },
  catering: { about: 'Wenn der Aufbau länger dauert und es kein Catering gibt: Alle tragen Essens- und Getränkewünsche ein, andere stimmen mit Daumen hoch, daraus wird die Einkaufsliste mit Zuständigen. Die Ausstattung vor Ort (Kühlschrank, Mikrowelle, was wir mitbringen) bestimmt, welche Ideen aus der Bibliothek passen. Im Kassenbuch sieht man, wer was ausgelegt hat.', tips: ['Auf dem Handy im Laden abhaken.', 'Ideen aus der Bibliothek mit einem Tipp als Wunsch übernehmen.', 'Im Kassenbuch den Ausgleich pro Person ablesen.'] },
  time: { about: 'Wer hat wie lange am Projekt gearbeitet? Starte die Stempeluhr beim Aufbau, stoppe sie danach, oder trage Zeiten nachträglich ein. Das Modul zählt Stunden pro Person und Tätigkeit und rechnet mit dem Stundensatz die Kosten aus.', tips: ['Auf der Seite „Zeiten“ siehst du deine Woche und alle Projekte.', 'Stundensätze und Kosten sehen nur Admins.', 'Pro Person läuft immer nur eine Uhr – eine neue stoppt die alte.', 'Export als CSV für die Abrechnung.'] },
  studio: { about: 'Erstelle Technical Riders, Infoblätter und andere Dokumente aus Blöcken und fertigen Textbausteinen. Projektname, Datum und Ansprechpartner werden eingesetzt, Logo, Firmenname und Farbe kommen aus dem Firmenprofil. Das Ergebnis ist ein PDF mit Deckblatt, Kopf- und Fußzeile.', tips: ['Angaben in [eckigen Klammern] sind noch auszufüllen – der Editor zählt sie mit.', 'Bausteine zu Strom, Rigging, Lärm und Sicherheit sind Vorschläge und keine Rechtsberatung: Landesrecht und Auflagen der Location prüfen.', 'Jeden Block kannst du als eigenen Baustein speichern und in anderen Dokumenten wiederverwenden.', '„Als neue Version“ kopiert ein Dokument mit höherer Versionsnummer.'] },
  plans: { about: 'Zeichne Bühnen- und Gelände-Pläne (Site-Plan) oder Traversen-Pläne direkt im Projekt, platziere Geräte und Kabel und lass dir die Belegung für Licht und Ton ausgeben.', tips: ['Locations lassen sich als Vorlage speichern und später wiederverwenden.', 'Pläne können als PDF exportiert werden.', 'Noch in der Beta-Phase.'] },
  light: { about: 'Das Licht-Modul arbeitet auf dem Hallenplan: Es zeigt nur die Leuchten, vergibt Universum und Startadresse automatisch oder von Hand, kennt Kanalzahlen aus der Leuchtendatenbank und gibt Lichtplan und Patchliste aus. Es wird automatisch dazugebucht, sobald du es zum ersten Mal öffnest.', tips: ['Gleiche Geräte werden im Plan zu Blöcken zusammengefasst.', 'Feste Adressen bleiben beim Neuverteilen erhalten.'] },
  tuning: { about: 'Schließe ein Messmikrofon an, lass die Anlage einen Sweep spielen und messe an mehreren Punkten im Publikum. Die Software kennt Lautsprecher, Raum und Zielkurve aus der Beschallung und schlägt Laufzeiten, Sub-Abgleich, EQ und Pegel vor.', tips: ['Messmikrofon mit Kalibrator (94 dB) einmessen, sonst sind Pegel nur relativ.', 'Für den EQ an mindestens 4 Orten im Publikum messen, die Software mittelt räumlich.', 'Immer leise anfangen, der Sweep reicht bis 20 kHz.'] },
  acoustics: { about: 'Platziere Lautsprecher im Hallenplan, lass Pegel und Abdeckung berechnen und den Optimierer Winkel, Delay, Pegel und Trennfrequenzen vorschlagen. Die Berechnung läuft erst auf Knopfdruck.', tips: ['Lautsprecher lassen sich kopieren und einfügen, auch in andere Pläne.', 'Halle leer oder voll ändert Nachhall und Publikumsdämpfung.', 'Planungsnäherung, ersetzt keine Messung vor Ort.'] },
  docs: { about: 'Erstelle aus dem Equipment des Projekts direkt ein Angebot oder eine Rechnung und sieh alle Belege des Projekts auf einen Blick – mit Status und Betrag.', tips: ['Nur für Nutzer mit Rechnungsrecht sichtbar.', 'Belege bleiben aus Buchhaltungsgründen immer erhalten, auch wenn du das Modul abwählst.'] },
  controlling: { about: 'Zeigt pro Projekt, was übrig bleibt: Erlöse aus den abgeschlossenen Rechnungen (netto, ohne stornierte), solange noch keine Rechnung da ist der Wert aus Auftragsbestätigung oder Angebot. Dagegen stehen die erfassten Arbeitszeiten mal Stundensatz, die gekaufte Crew-Verpflegung und Fremdkosten wie Fremdmiete, Subunternehmer oder Transport, die du hier einträgst.', tips: ['Stundensätze legst du in der Zeiterfassung fest. Personen ohne Satz werden markiert.', 'Geplante Kosten zählen schon mit und werden mit „Angefallen“ zu echten Kosten.', 'Nur sichtbar für Nutzer mit Rechten für Belege oder Finanzen.'] },
  event: { about: 'Die Grundlage für Veranstaltungen mit vielen Beteiligten: Crew, Helfer, Künstler und Gäste als Personen mit Foto, Firma und Rolle, sortiert in Gruppen.', tips: ['Personen lassen sich per CSV importieren und exportieren.', 'Freigabe-Status: Anmeldungen können geprüft werden.', 'Beim Abwählen mit Löschen verschwinden auch Schichten, Zonen, Badges und Scans.'] },
  event_signup: { about: 'Jede Gruppe bekommt einen eigenen Link, über den sie ihre Leute selbst anmeldet – mit Kontingent, Anmeldeschluss und Hinweistext. Du gibst nur noch frei.', tips: ['Gruppen sehen und bearbeiten wahlweise nur ihre eigenen Personen.', 'Anmeldungen lassen sich automatisch freigeben.', 'Beim Abwählen mit Löschen werden die Links abgeschaltet.'] },
  event_zones: { about: 'Lege Bereiche wie Bühne, Backstage oder Catering fest und bestimme pro Gruppe, wer wohin darf – auch eingeschränkt auf Tage und Uhrzeiten.', tips: ['Zeitfenster gelten je Zone.', 'Wirkt zusammen mit der Zutrittskontrolle.'] },
  event_check: { about: 'Scanne Badges am Einlass und Auslass. Das System prüft sofort Status, Tag, Zone und Zeitfenster und zeigt Grün oder Rot. Mit mehreren Scannern gleichzeitig, auch ohne Netz.', tips: ['Offline-Modus: Scans werden gesammelt und später abgeglichen.', 'Jeder Scanner kann einen eigenen Namen haben.', 'Prüfen-Modus zeigt nur an, ohne zu buchen.'] },
  event_badges: { about: 'Gestalte die Badges mit Farben, Hintergrundbild und Logo, drucke sie als A4-Bogen, doppelseitig oder als Schmetterling zum Falten und lade die Schnittkontur als SVG für den Schneidplotter.', tips: ['Vorlage für das Hintergrundbild mit Pixelmaßen zum Download.', 'Optionales Lanyard-Loch, rund oder als Schlitz.', 'Jede Gruppe kann ein eigenes Design bekommen.'] },
  event_shifts: { about: 'Plane Schichten mit Zeiten, Ort und Personenbedarf. Jede Person bekommt einen Link mit ihrem persönlichen Plan, ihren Zonen und der Verpflegung – bequem auf dem Handy.', tips: ['Schichten pro Gruppe oder für alle.', 'Der Helfer-Link braucht keine Anmeldung.'] },
  event_meals: { about: 'Lege Mahlzeiten und Getränkemarken fest, wer sie wie oft bekommt, und gib sie per Scan aus. Das System zählt mit und stoppt bei erreichtem Limit.', tips: ['Limit pro Person und Tag.', 'Zuordnung pro Gruppe.', 'Die Ausgaben erscheinen in der Auswertung.'] },
  event_docs: { about: 'Gib einzelne Dateien aus dem Projektordner gezielt für Gruppen frei – zum Beispiel den Ablaufplan für die Crew und den Lageplan für Gäste.', tips: ['Gruppen laden die Dateien über ihren Portal-Link herunter.', 'Braucht das Modul „Anmeldeportal“, damit die Gruppe den Link bekommt.'] },
  export: { about: 'Eine zentrale Seite für alles, was das Projekt an Berichten und Listen hergibt: Projektbericht, Dokumente, Karten, Übergabeprotokolle, Zeiten, Personenlisten – und Sprungmarken zu den Plan-Exporten. Alle Dateien heißen gleich aufgebaut: Projekt – Plan – Art – Version – Datum.', tips: ['Die Version zählt hoch, wie oft diese Art schon exportiert wurde.', 'Mehrere Dateien lassen sich als ZIP auf einmal laden.', 'Es zeigt nur, was die gebuchten Module hergeben.'] },
  event_stats: { about: 'Sieh live, wie viele Personen da sind, wie viele Scans abgelehnt wurden und wie viele Mahlzeiten ausgegeben sind. Alles lässt sich als CSV für die Abrechnung exportieren.', tips: ['Zahlen je Tag und Gruppe.', 'CSV öffnet direkt in Excel.'] }
};
MODULES.forEach(m => Object.assign(m, MORE[m.key] || {}));
const KEYS = MODULES.map(m => m.key);
const REQ = Object.fromEntries(MODULES.filter(m => m.requires).map(m => [m.key, m.requires]));
// Zusammengefasste Module: Teilfunktionen, die intern weiter einzeln geprüft werden (Oberfläche fragt "hm('event_zones')" usw.)
const IMPLIES = { notes: ['links'], event: ['event_shifts', 'event_zones', 'event_check', 'event_badges'] };
const EVENT_SUBS = ['event_signup', 'event_zones', 'event_check', 'event_badges', 'event_shifts', 'event_meals', 'event_docs', 'event_stats'];
// Vorlagen beim Anlegen eines Projekts
const TEMPLATES = { small: [], standard: ['equipment', 'tasks', 'files', 'notes'], event: ['equipment', 'tasks', 'files', 'notes', 'plans', 'event'] };

function register(app, { getDb, logger }) {
  const db = getDb();
  const fresh = !db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='project_modules'").get();
  db.exec(`CREATE TABLE IF NOT EXISTS project_modules (
    project_id TEXT NOT NULL, module TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP, added_by TEXT, PRIMARY KEY (project_id, module))`);
  const has = (sql, pid) => { try { return !!db.prepare(sql).get(pid); } catch (e) { return false; } };
  if (fresh) { // Altbestand: bisher Sichtbares bleibt sichtbar
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    db.prepare('SELECT id FROM projects').all().forEach(p => {
      ins.run(p.id, 'files'); ins.run(p.id, 'notes');
      if (has('SELECT 1 FROM project_plans WHERE project_id = ?', p.id)) ins.run(p.id, 'plans');
      if (has('SELECT 1 FROM event_settings WHERE project_id = ? AND enabled = 1', p.id)) ins.run(p.id, 'event');
    });
    logger.info('[Module] Altbestand übernommen');
  }

  // Schritt 2 (3.127): Links und Event-Teile wurden eigene Module – wer vorher Notizen bzw. das Event hatte, behält alles
  if (!db.prepare("SELECT 1 FROM project_modules WHERE project_id = '__meta__' AND module = 'v2'").get()) {
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    db.prepare("SELECT project_id FROM project_modules WHERE module = 'notes' AND removed = 0").all().forEach(r => ins.run(r.project_id, 'links'));
    db.prepare("SELECT project_id FROM project_modules WHERE module = 'event' AND removed = 0").all().forEach(r => EVENT_SUBS.forEach(k => ins.run(r.project_id, k)));
    db.prepare("SELECT DISTINCT project_id FROM documents WHERE project_id IS NOT NULL").all().forEach(r => { if (db.prepare('SELECT 1 FROM projects WHERE id = ?').get(r.project_id)) ins.run(r.project_id, 'docs'); });
    ins.run('__meta__', 'v2');
  }

  // Schritt 3 (3.127): Equipment ist ebenfalls ein Modul – bestehende Projekte behalten es
  if (!db.prepare("SELECT 1 FROM project_modules WHERE project_id = '__meta__' AND module = 'v3'").get()) {
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    db.prepare('SELECT id FROM projects').all().forEach(p => ins.run(p.id, 'equipment'));
    ins.run('__meta__', 'v3');
  }

  // Schritt 4 (3.128): Großevent feiner geteilt – wer Zugang/Event hatte, behält die zugehörigen Teile
  if (!db.prepare("SELECT 1 FROM project_modules WHERE project_id = '__meta__' AND module = 'v4'").get()) {
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    db.prepare("SELECT project_id FROM project_modules WHERE module = 'event' AND removed = 0").all().forEach(r => ['event_signup', 'event_docs'].forEach(k => ins.run(r.project_id, k)));
    db.prepare("SELECT project_id FROM project_modules WHERE module = 'event_access' AND removed = 0").all().forEach(r => ['event_zones', 'event_check'].forEach(k => ins.run(r.project_id, k)));
    ins.run('__meta__', 'v4');
  }

  // Schritt 5 (3.164): Beschallung ist ein eigenes Modul – wer schon Daten hat, behält es
  if (!db.prepare("SELECT 1 FROM project_modules WHERE project_id = '__meta__' AND module = 'v5'").get()) {
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    try { db.prepare('SELECT DISTINCT p.project_id FROM plan_acoustics a JOIN project_plans p ON p.id = a.plan_id').all().forEach(r => ins.run(r.project_id, 'acoustics')); } catch (e) { /* Tabelle noch leer */ }
    ins.run('__meta__', 'v5');
  }

  // Schritt 6 (3.217): Zutritt, Zonen, Badges zu „Zutritt & Badges“ zusammengefasst; Anmeldeportal und Schichten gehören jetzt zu „Personen & Schichten“
  if (!db.prepare("SELECT 1 FROM project_modules WHERE project_id = '__meta__' AND module = 'v6'").get()) {
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    db.prepare("SELECT DISTINCT project_id FROM project_modules WHERE module IN ('event_zones', 'event_check', 'event_badges') AND removed = 0").all().forEach(r => { ins.run(r.project_id, 'event'); ins.run(r.project_id, 'event_access'); });
    ins.run('__meta__', 'v6');
  }
  // Belege: sobald zu einem Projekt ein Beleg entsteht, ist das Modul automatisch da
  try {
    db.exec(`CREATE TRIGGER IF NOT EXISTS trg_doc_project_mod_i AFTER INSERT ON documents WHEN NEW.project_id IS NOT NULL BEGIN INSERT INTO project_modules (project_id, module) VALUES (NEW.project_id, 'docs') ON CONFLICT(project_id, module) DO UPDATE SET removed = 0; END;
      CREATE TRIGGER IF NOT EXISTS trg_doc_project_mod_u AFTER UPDATE OF project_id ON documents WHEN NEW.project_id IS NOT NULL AND NEW.project_id IS NOT OLD.project_id BEGIN INSERT INTO project_modules (project_id, module) VALUES (NEW.project_id, 'docs') ON CONFLICT(project_id, module) DO UPDATE SET removed = 0; END;`);
  } catch (e) { logger.warn('[Module] Beleg-Trigger nicht angelegt: ' + e.message); }

  // Schritt 7 (3.218): Links sind Teil von „Notizen & Links“
  if (!db.prepare("SELECT 1 FROM project_modules WHERE project_id = '__meta__' AND module = 'v7'").get()) {
    const ins = db.prepare('INSERT OR IGNORE INTO project_modules (project_id, module) VALUES (?, ?)');
    db.prepare("SELECT DISTINCT project_id FROM project_modules WHERE module = 'links' AND removed = 0").all().forEach(r => ins.run(r.project_id, 'notes'));
    db.prepare("SELECT DISTINCT project_id FROM project_entries WHERE kind = 'link'").all().forEach(r => { if (db.prepare('SELECT 1 FROM projects WHERE id = ?').get(r.project_id)) ins.run(r.project_id, 'notes'); });
    ins.run('__meta__', 'v7');
  }

  function book(pid, key, userId) {
    if (!KEYS.includes(key)) throw Object.assign(new Error('Unbekanntes Modul.'), { status: 400 });
    if (REQ[key]) book(pid, REQ[key], userId);
    if (key === 'event' && app.evEnable) app.evEnable(pid);
    db.prepare('INSERT INTO project_modules (project_id, module, removed, added_by) VALUES (?, ?, 0, ?) ON CONFLICT(project_id, module) DO UPDATE SET removed = 0').run(pid, key, userId || null);
  }
  app.bookModule = book;
  app.applyProjectTemplate = (pid, tpl, userId) => { (TEMPLATES[tpl] || TEMPLATES.standard).forEach(k => book(pid, k, userId)); };
  const booked = pid => { const l = db.prepare('SELECT module FROM project_modules WHERE project_id = ? AND removed = 0').all(pid).map(r => r.module); const ok = l.filter(k => KEYS.includes(k) && (!REQ[k] || l.includes(REQ[k]))); return ok.concat(ok.flatMap(k => IMPLIES[k] || [])); };
  const exists = pid => db.prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL').get(pid);
  const fail = (res, e) => res.status(e.status || 500).json({ error: e.message });


  // Was steckt schon in einem Modul? (für die Rückfrage beim Abwählen) und: alles dazu löschen
  const n = (sql, ...a) => { try { return db.prepare(sql).get(...a).n; } catch (e) { return 0; } };
  const pl = (c, one, many) => `${c} ${c === 1 ? one : many}`;
  function folderIds(pid) {
    const top = db.prepare('SELECT id FROM file_folders WHERE project_id = ?').get(pid); if (!top) return [];
    const out = [top.id]; for (let i = 0; i < out.length && i < 500; i++) db.prepare('SELECT id FROM file_folders WHERE parent_id = ?').all(out[i]).forEach(r => out.push(r.id));
    return out;
  }
  const inList = l => l.map(() => '?').join(',') || "''";
  const USAGE = {
    equipment: pid => { const c = n('SELECT COUNT(*) n FROM project_items WHERE project_id = ?', pid), mt = n("SELECT COUNT(*) n FROM project_entries WHERE project_id = ? AND kind = 'material'", pid); return { count: c + mt, text: [c && pl(c, 'Gerät bzw. Case', 'Geräte und Cases'), mt && pl(mt, 'freie Position', 'freie Positionen')].filter(Boolean).join(' und ') }; },
    files: pid => { const f = folderIds(pid), c = f.length ? n(`SELECT COUNT(*) n FROM files WHERE folder_id IN (${inList(f)}) AND deleted_at IS NULL`, ...f) : 0; return { count: c, text: pl(c, 'Datei', 'Dateien') }; },
    notes: pid => { const c = n("SELECT COUNT(*) n FROM project_entries WHERE project_id = ? AND kind IN ('note', 'link')", pid); return { count: c, text: pl(c, 'Notiz oder Link', 'Notizen und Links') }; },
    links: pid => { const c = n("SELECT COUNT(*) n FROM project_entries WHERE project_id = ? AND kind = 'link'", pid); return { count: c, text: pl(c, 'Link', 'Links') }; },
    safety: pid => { const c = n('SELECT COUNT(*) n FROM project_safety WHERE project_id = ?', pid); return { count: c, text: c ? 'Vorprüfung und Kapazität' : '' }; },
    live: pid => { const c = n('SELECT COUNT(*) n FROM live_log WHERE project_id = ?', pid), z = n('SELECT COUNT(*) n FROM live_count WHERE project_id = ?', pid); return { count: c + z, text: [c ? pl(c, 'Eintrag im Tagebuch', 'Einträge im Tagebuch') : '', z ? 'Besucherzählung' : ''].filter(Boolean).join(', ') }; },
    patch: pid => { const c = n('SELECT COUNT(*) n FROM patch_channels WHERE project_id = ?', pid); return { count: c, text: c ? pl(c, 'Kanal', 'Kanäle') : '' }; },
    signal: pid => { const c = n('SELECT COUNT(*) n FROM signal_links WHERE project_id = ?', pid); return { count: c, text: c ? pl(c, 'Verbindung', 'Verbindungen') : '' }; },
    power: pid => { const c = n('SELECT COUNT(*) n FROM project_power WHERE project_id = ?', pid); return { count: c, text: c ? 'Anschlüsse und Verbraucher' : '' }; },
    weather: pid => { const c = n('SELECT COUNT(*) n FROM wind_log WHERE project_id = ?', pid), w = n('SELECT COUNT(*) n FROM project_weather WHERE project_id = ?', pid); return { count: c + w, text: c ? pl(c, 'Messung', 'Messungen') : w ? 'Ort und Windgrenzen' : '' }; },
    expenses: pid => { const c = n('SELECT COUNT(*) n FROM project_expenses WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Auslage', 'Auslagen') }; },
    tasks: pid => { const c = n('SELECT COUNT(*) n FROM project_tasks WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Aufgabe', 'Aufgaben') }; },
    contracts: pid => { const c = n("SELECT COUNT(*) n FROM contracts WHERE project_id = ?", pid); return { count: c, text: pl(c, 'Vertrag', 'Verträge') }; },
    handover: pid => { const c = n("SELECT COUNT(*) n FROM handovers WHERE project_id = ?", pid); return { count: c, text: pl(c, 'Protokoll', 'Protokolle') }; },
    controlling: pid => { const c = n("SELECT COUNT(*) n FROM proj_costs WHERE project_id = ?", pid); return { count: c, text: pl(c, 'Kostenposten', 'Kostenposten') }; },
    advancing: pid => { const c = n("SELECT COUNT(*) n FROM adv_acts WHERE project_id = ?", pid); return { count: c, text: pl(c, 'Act', 'Acts') }; },
    catering: pid => { const c = n("SELECT COUNT(*) n FROM cater_items WHERE project_id = ?", pid); return { count: c, text: pl(c, 'Eintrag', 'Einträge') }; },
    export: () => ({ count: 0, text: '' }),
    time: pid => { const r = db.prepare("SELECT COUNT(*) c, COALESCE(SUM(CAST((julianday(end_at) - julianday(start_at)) * 1440 AS INTEGER) - break_min), 0) m FROM time_entries WHERE project_id = ? AND end_at IS NOT NULL").get(pid); return { count: r.c, text: r.c ? pl(r.c, 'Zeiteintrag', 'Zeiteinträge') + ' (' + (Math.round(r.m / 6) / 10) + ' Std.)' : '' }; },
    studio: pid => { const c = n('SELECT COUNT(*) n FROM studio_docs WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Dokument', 'Dokumente') }; },
    plans: pid => { const c = n('SELECT COUNT(*) n FROM project_plans WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Plan', 'Pläne') }; },
    acoustics: pid => { const c = n('SELECT COUNT(*) n FROM plan_acoustics WHERE plan_id IN (SELECT id FROM project_plans WHERE project_id = ?)', pid); return { count: c, text: pl(c, 'Beschallungsplan', 'Beschallungspläne') }; },
    light: pid => { const c = n("SELECT COUNT(*) n FROM project_plans WHERE project_id = ? AND (instr(data, '\"uni\":') > 0 OR instr(data, '\"light\":{') > 0)", pid); return { count: c, text: pl(c, 'Lichtplan', 'Lichtpläne') }; },
    tuning: pid => { const c = n('SELECT COUNT(*) n FROM plan_tuning WHERE plan_id IN (SELECT id FROM project_plans WHERE project_id = ?)', pid); return { count: c, text: pl(c, 'Einmessung', 'Einmessungen') }; },
    docs: pid => { const c = n('SELECT COUNT(*) n FROM documents WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Beleg', 'Belege'), keep_only: true, note: 'Belege bleiben aus Buchhaltungsgründen immer erhalten.' }; },
    event: pid => { const c = n('SELECT COUNT(*) n FROM event_persons WHERE project_id = ?', pid), g = n('SELECT COUNT(*) n FROM event_groups WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Person', 'Personen') + (c ? '' : g > 4 ? ' und ' + pl(g, 'Gruppe', 'Gruppen') : ''), note: 'Löschen entfernt auch alle Event-Teile mit ihren Daten.' }; },
    event_signup: pid => { const c = n('SELECT COUNT(*) n FROM event_groups WHERE project_id = ? AND link_token IS NOT NULL', pid); return { count: c, text: pl(c, 'aktiver Anmeldelink', 'aktive Anmeldelinks') }; },
    event_zones: pid => { const c = n('SELECT COUNT(*) n FROM event_zones WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Zone', 'Zonen') }; },
    event_check: pid => { const c = n('SELECT COUNT(*) n FROM event_scans WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Scan', 'Scans') }; },
    event_badges: pid => { const r = db.prepare('SELECT template FROM event_settings WHERE project_id = ?').get(pid); const c = r && r.template ? 1 : 0; return { count: c, text: 'ein gestaltetes Badge-Layout' }; },
    event_shifts: pid => { const c = n('SELECT COUNT(*) n FROM event_shifts WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Schicht', 'Schichten') }; },
    event_meals: pid => { const c = n('SELECT COUNT(*) n FROM event_meals WHERE project_id = ?', pid); return { count: c, text: pl(c, 'Verpflegungsart', 'Verpflegungsarten') }; },
    event_docs: pid => { const c = n('SELECT COUNT(*) n FROM event_group_files WHERE group_id IN (SELECT id FROM event_groups WHERE project_id = ?)', pid); return { count: c, text: pl(c, 'freigegebene Datei', 'freigegebene Dateien') }; },
    event_stats: () => ({ count: 0, text: '' })
  };
  const bad = (msg, status = 409) => { throw Object.assign(new Error(msg), { status }); };
  const PURGE = {
    equipment: pid => {
      if (n('SELECT COUNT(*) n FROM project_items pi LEFT JOIN items i ON i.id = pi.item_id LEFT JOIN cases c ON c.id = pi.case_id WHERE pi.project_id = ? AND pi.return_status = \'pending\' AND (i.checked_out_by IS NOT NULL OR c.checked_out_by IS NOT NULL)', pid)) bad('Es sind noch Geräte unterwegs. Bitte erst zurückbuchen, dann kann das Equipment gelöscht werden.');
      if (n("SELECT COUNT(*) n FROM project_entries WHERE project_id = ? AND kind = 'material' AND state = 'out'", pid)) bad('Es sind noch freie Positionen unterwegs. Bitte erst zurückbuchen, dann kann das Equipment gelöscht werden.');
      db.prepare('DELETE FROM project_items WHERE project_id = ?').run(pid);
      try { db.prepare('DELETE FROM project_cable_plan WHERE project_id = ?').run(pid); } catch (e) {}
      db.prepare("DELETE FROM project_entries WHERE project_id = ? AND kind = 'material'").run(pid);
    },
    files: pid => { const f = folderIds(pid); if (f.length) db.prepare(`UPDATE files SET deleted_at = CURRENT_TIMESTAMP WHERE folder_id IN (${inList(f)}) AND deleted_at IS NULL`).run(...f); }, // landet im Papierkorb der Dateiablage
    notes: pid => db.prepare("DELETE FROM project_entries WHERE project_id = ? AND kind IN ('note', 'link')").run(pid),
    safety: pid => db.prepare('DELETE FROM project_safety WHERE project_id = ?').run(pid),
    live: pid => ['live_log', 'live_count', 'live_counter'].forEach(t => db.prepare(`DELETE FROM ${t} WHERE project_id = ?`).run(pid)),
    patch: pid => ['patch_channels', 'patch_links'].forEach(t => db.prepare(`DELETE FROM ${t} WHERE project_id = ?`).run(pid)),
    timer: pid => db.prepare('DELETE FROM stage_timer WHERE project_id = ?').run(pid),
    signal: pid => db.prepare('DELETE FROM signal_links WHERE project_id = ?').run(pid),
    power: pid => db.prepare('DELETE FROM project_power WHERE project_id = ?').run(pid),
    weather: pid => ['project_weather', 'wind_log'].forEach(t => db.prepare(`DELETE FROM ${t} WHERE project_id = ?`).run(pid)),
    expenses: pid => { if (n("SELECT COUNT(*) n FROM project_expenses WHERE project_id = ? AND status = 'open'", pid)) bad('Es gibt noch Auslagen, die nicht erstattet sind.'); db.prepare('SELECT file FROM project_expenses WHERE project_id = ?').all(pid).forEach(r => require('./expenses').unlink(r.file)); db.prepare('DELETE FROM project_expenses WHERE project_id = ?').run(pid); },
    tasks: pid => db.prepare('DELETE FROM project_tasks WHERE project_id = ?').run(pid),
    links: pid => db.prepare("DELETE FROM project_entries WHERE project_id = ? AND kind = 'link'").run(pid),
    time: pid => db.prepare('DELETE FROM time_entries WHERE project_id = ?').run(pid),
    contracts: pid => { db.prepare('DELETE FROM contracts WHERE project_id = ?').run(pid); },
    handover: pid => { db.prepare('DELETE FROM handovers WHERE project_id = ?').run(pid); },
    controlling: pid => db.prepare('DELETE FROM proj_costs WHERE project_id = ?').run(pid),
    advancing: pid => db.prepare('DELETE FROM adv_acts WHERE project_id = ?').run(pid),
    catering: pid => { db.prepare('DELETE FROM cater_items WHERE project_id = ?').run(pid); db.prepare('DELETE FROM cater_cfg WHERE project_id = ?').run(pid); },
    studio: pid => db.prepare('DELETE FROM studio_docs WHERE project_id = ?').run(pid),
    acoustics: pid => db.prepare('DELETE FROM plan_acoustics WHERE plan_id IN (SELECT id FROM project_plans WHERE project_id = ?)').run(pid),
    light: pid => { /* Lichtdaten liegen im Plan und bleiben erhalten */ },
    tuning: pid => db.prepare('DELETE FROM plan_tuning WHERE plan_id IN (SELECT id FROM project_plans WHERE project_id = ?)').run(pid),
    plans: pid => { PURGE.tuning(pid); PURGE.acoustics(pid); db.prepare('DELETE FROM project_plans WHERE project_id = ?').run(pid); },
    event_signup: pid => db.prepare('UPDATE event_groups SET link_token = NULL WHERE project_id = ?').run(pid),
    event_zones: pid => { db.prepare('DELETE FROM event_group_zones WHERE zone_id IN (SELECT id FROM event_zones WHERE project_id = ?)').run(pid); db.prepare('DELETE FROM event_zones WHERE project_id = ?').run(pid); },
    event_check: pid => db.prepare('DELETE FROM event_scans WHERE project_id = ?').run(pid),
    event_badges: pid => db.prepare('UPDATE event_settings SET template = NULL WHERE project_id = ?').run(pid),
    event_shifts: pid => { db.prepare('DELETE FROM event_shift_persons WHERE shift_id IN (SELECT id FROM event_shifts WHERE project_id = ?)').run(pid); db.prepare('DELETE FROM event_shifts WHERE project_id = ?').run(pid); },
    event_meals: pid => { db.prepare('DELETE FROM event_meal_groups WHERE meal_id IN (SELECT id FROM event_meals WHERE project_id = ?)').run(pid); db.prepare('DELETE FROM event_meals WHERE project_id = ?').run(pid); },
    event_docs: pid => db.prepare('DELETE FROM event_group_files WHERE group_id IN (SELECT id FROM event_groups WHERE project_id = ?)').run(pid),
    event: pid => {
      EVENT_SUBS.forEach(k => PURGE[k] && PURGE[k](pid));
      db.prepare('DELETE FROM event_passes WHERE project_id = ?').run(pid);
      db.prepare('DELETE FROM event_persons WHERE project_id = ?').run(pid);
      db.prepare('DELETE FROM event_groups WHERE project_id = ?').run(pid);
      db.prepare('UPDATE event_settings SET enabled = 0 WHERE project_id = ?').run(pid);
    }
  };
  app.get('/api/projects/:id/modules/:key/usage', (req, res) => {
    if (!exists(req.params.id) || !USAGE[req.params.key]) return res.status(404).json({ error: 'Nicht gefunden' });
    res.json(USAGE[req.params.key](req.params.id));
  });

  app.get('/api/projects/:id/modules', (req, res) => {
    if (!exists(req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
    res.json({ registry: MODULES, booked: booked(req.params.id) });
  });
  app.post('/api/projects/:id/modules', (req, res) => {
    try {
      if (!exists(req.params.id)) return res.status(404).json({ error: 'Projekt nicht gefunden' });
      book(req.params.id, String((req.body || {}).module || ''), req.user && req.user.userId);
      res.json({ registry: MODULES, booked: booked(req.params.id) });
    } catch (e) { fail(res, e); }
  });
  app.delete('/api/projects/:id/modules/:key', (req, res) => {
    try {
      const pid = req.params.id, key = req.params.key;
      if (!exists(pid) || !KEYS.includes(key)) return res.status(404).json({ error: 'Nicht gefunden' });
      const purge = req.query.purge === '1' && PURGE[key] && !(USAGE[key] && USAGE[key](pid).keep_only);
      db.transaction(() => {
        if (purge) PURGE[key](pid);
        db.prepare('INSERT INTO project_modules (project_id, module, removed) VALUES (?, ?, 1) ON CONFLICT(project_id, module) DO UPDATE SET removed = 1').run(pid, key);
        if (purge && key === 'event') EVENT_SUBS.forEach(k => db.prepare('INSERT INTO project_modules (project_id, module, removed) VALUES (?, ?, 1) ON CONFLICT(project_id, module) DO UPDATE SET removed = 1').run(pid, k));
      })();
      res.json({ registry: MODULES, booked: booked(pid) });
    } catch (e) { fail(res, e); }
  });
}
module.exports = { register, MODULES, TEMPLATES };
