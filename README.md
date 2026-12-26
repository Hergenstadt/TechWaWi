# TechWaWi

**Warenwirtschaft für Veranstaltungstechnik, Foto/Video und alles, was man verleiht** – selbst gehostet, im Browser und am Handy.
Artikel mit QR-Code, Packlisten, Projekte, Kalender, Angebote und Rechnungen, Bühnen- und Traversenpläne.

![Übersicht](docs/screenshots/d-01-dashboard.jpg)

## Was es kann

- **Bestand:** Artikel mit Exemplaren, Cases, Sets, Kabel und Material, Lagerorte, Zubehör, Defekte und Reparaturen, Prüfungen
- **Unterwegs:** QR-Scanner im Browser, Ausleihen und Zurückgeben, Ladelisten, Etikettendruck
- **Projekte:** Equipment planen, Zeitplan, Crew und Schichten, Zeiterfassung, Catering, Übergaben, Personen und Ausweise für Veranstaltungen
- **Planen:** Hallen- und Geländepläne, Traversenpläne, Strom, Licht, Beschallung, Wetter, Karten
- **Geschäft:** Kunden, Preisliste, Angebote, Rechnungen inkl. E-Rechnung, Finanzen, Bankabgleich (FinTS)
- **Drumherum:** Rollen und Rechte, Sicherungen, Deutsch/Englisch, OIDC-Login, KI-Funktionen mit eigenem API-Schlüssel, Anbindung für KI-Assistenten (MCP, Ordner `mcp/`)

## Screenshots

| | |
|---|---|
| ![Artikel](docs/screenshots/d-02-artikel.jpg) Artikel | ![Artikel im Detail](docs/screenshots/d-03-artikel-detail.jpg) Exemplare mit QR-Code |
| ![Projekte](docs/screenshots/d-05-projekte.jpg) Projekte | ![Projekt](docs/screenshots/d-06-projekt.jpg) Packliste mit Hinweisen |
| ![Hallenplan](docs/screenshots/d-14-site-planner.jpg) Geländeplan | ![Traversenplan](docs/screenshots/d-15-traversen.jpg) Traversenplan |
| ![Kabel](docs/screenshots/d-09-kabel.jpg) Kabel und Material | ![Cases](docs/screenshots/d-04-cases.jpg) Cases |
| ![Kalender](docs/screenshots/d-07-kalender.jpg) Kalender | ![Belege](docs/screenshots/d-10-dokumente.jpg) Belege |
| ![Kunden](docs/screenshots/d-11-kunden.jpg) Kunden | ![Mein Tag](docs/screenshots/d-12-mein-tag.jpg) Mein Tag |
| ![Scanner](docs/screenshots/d-08-scannen.jpg) Scanner | ![Einstellungen](docs/screenshots/d-13-einstellungen.jpg) Einstellungen |

### Am Handy

<p>
<img src="docs/screenshots/m-01-dashboard.jpg" width="240" alt="Übersicht am Handy">
<img src="docs/screenshots/m-02-artikel.jpg" width="240" alt="Artikel am Handy">
<img src="docs/screenshots/m-06-projekt.jpg" width="240" alt="Projekt am Handy">
</p>

Alle Namen und Daten in den Bildern sind erfunden.

## Installation

Voraussetzung: ein Rechner, Mini-PC oder eine VM mit **Node.js 20 oder 22** (LTS).

```bash
git clone https://github.com/Hergenstadt/TechWaWi.git
cd TechWaWi
npm install
npm start
```

Dann `http://localhost:3000` öffnen (im Netzwerk `http://<IP-des-Servers>:3000`).

**Erste Anmeldung:** Benutzer `Admin`, Passwort `1234`. **Sofort ändern** und auch beim zweiten Konto `Nutzer` (oder es löschen).

### Dauerhaft laufen lassen (Linux)

```bash
sudo npm install -g pm2
pm2 start server.js --name wawi
pm2 save
pm2 startup
```

### Kamera-Scanner am Handy

Browser erlauben die Kamera nur über HTTPS. Der Server bietet dafür zusätzlich `https://<IP>:3443` an, wenn er ein Zertifikat erzeugen konnte (dafür muss `openssl` installiert sein); die Zertifikatswarnung einmal bestätigen. Besser ist ein Reverse-Proxy mit eigenem Zertifikat.

### Daten, Sicherung, Update

- Alles liegt im Ordner `data/`. Diesen Ordner regelmäßig sichern, zusätzlich zur eingebauten Sicherung.
- Update: sichern, `git pull`, `npm install`, neu starten (`pm2 restart wawi`).

## Sicherheit

Bitte [SECURITY.md](SECURITY.md) lesen, bevor du den Server erreichbar machst. Nicht ohne Schutz ins Internet stellen.

## Lizenz und Hinweise

Privates Hobbyprojekt, mit keinem anderen Dienst oder Anbieter verbunden. Nutzung auf eigene Verantwortung.

[PolyForm Noncommercial 1.0.0](LICENSE) © 2026 Hergenstadt. Private und andere nicht kommerzielle Nutzung ist erlaubt (laut Lizenz auch durch gemeinnützige, Bildungs- und staatliche Einrichtungen). **Kommerzielle Nutzung nur mit vorheriger schriftlicher Zustimmung.** Anfragen bitte als Issue. Maßgeblich ist der englische Lizenztext.

Siehe auch [Haftung](HAFTUNG.md), [externe Dienste](DATENQUELLEN.md), [Bestandteile Dritter](NOTICE) und [Mitmachen](CONTRIBUTING.md).
