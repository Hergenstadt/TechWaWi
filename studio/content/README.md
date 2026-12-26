# Dokument-Studio: Inhalte pflegen

Dieses Verzeichnis ist die einzige Quelle für alle Texte, Werte und Vorlagen des Dokument-Studios.
Es ist so aufgebaut, dass neues Wissen dazukommen kann, ohne dass Texte doppelt entstehen oder veralten.

## Aufbau

| Datei | Inhalt | Regel |
|---|---|---|
| `domaenen.js` | Fachbereiche (Sicherheit, Brandschutz, Gäste …) mit Farbe und Icon | Neue Domäne nur, wenn mindestens fünf Bausteine dazugehören |
| `werte.js` | Werte-Register: jede Zahl, jeder Grenz- und Richtwert genau einmal | Texte verweisen mit `{{w:schluessel}}`, nie die Zahl abschreiben |
| `quellen.js` | Quellen-Register: Normen, Gesetze, Leitfäden, Studien mit Stand | Bausteine nennen Quellen über ihren Schlüssel |
| `bausteine/<domaene>.js` | Die Bausteine einer Domäne | Ein Thema = ein Baustein. Vorlagen setzen Bausteine nur zusammen |
| `vorlagen.js` | Dokumentvorlagen (Reihenfolge der Bausteine, Fragen) | Nur Schlüssel, keine Texte |

## Baustein-Felder

```js
{ key: 'sk_rettungswege',          // eindeutig, klein, mit Domänen-Kürzel
  dom: 'sicherheit',               // Domäne aus domaenen.js
  title: 'Rettungswege', desc: 'Breiten, Kennzeichnung, Freihaltung',
  stand: '2026-11', pruefen: '2027-11',   // fachlich geprüft am / nächste Prüfung
  quellen: ['mvstaettvo', 'vstaettvo_bw'],
  hilfe: 'Ausfüllhilfe mit {{w:rettungsweg.breite_min}} …',   // nur im Editor, nie im PDF
  beispiel: 'Ausgefülltes Muster',                            // nur im Editor
  when: a => a.setting === 'open',  // optional: nur bei passenden Antworten
  blocks: [ H('Rettungswege'), T('…'), ... ] }
```

Kastenarten in Blöcken: `N(text)` Info, `N(text, 'warn')` Wichtig, `N(text, 'must')` Pflicht (alle im PDF);
`help` und `intern` erscheinen nur im Editor.

## Neues Wissen aufnehmen (Ablauf)

1. **Erst suchen:** `node studio/lint.js --suche "Stichwort"` zeigt, ob es das Thema schon gibt. Wenn ja, den bestehenden Baustein ergänzen, keinen neuen anlegen.
2. **Zahlen ins Register:** jeden neuen Wert in `werte.js` eintragen (mit Quelle und Stand) und im Text als `{{w:…}}` verwenden. Gibt es den Wert schon mit anderem Betrag, den Widerspruch klären statt einen zweiten Wert anzulegen.
3. **Quelle eintragen:** neue Quelle in `quellen.js`, im Baustein unter `quellen` verweisen.
4. **Eigene Worte:** sinngemäß zusammenfassen, keine längeren Zitate. Studienzahlen als Studienwert mit Stichprobe kennzeichnen.
5. **Stand setzen:** `stand` auf den aktuellen Monat, `pruefen` in der Regel zwölf Monate später (Normen, Gesetze) oder 24 Monate (Grundlagen).
6. **Prüfen:** `node studio/lint.js` muss ohne Fehler durchlaufen. Warnungen (z. B. ähnliche Texte) ansehen und auflösen.
7. **Changelog:** die Änderung im CHANGELOG.md vermerken.

## Aktualität

- `node studio/lint.js` listet Bausteine und Werte, deren Prüfdatum erreicht ist.
- Im Programm zeigt „Dokument-Studio → Bausteinpflege“ dieselbe Liste für Admins.
- Bei Normänderungen: Wert in `werte.js` ändern, `stand` anpassen. Alle Bausteine und Ausfüllhilfen übernehmen ihn automatisch. Bestehende Dokumente bleiben unverändert, neue Dokumente bekommen den neuen Wert.

## Was nicht hierher gehört

- Projektdaten (Name, Datum, Kontakte) kommen über `{{projekt}}`, `{{datum}}`, `{{kunde}}`, `{{ansprechpartner}}`, `{{telefon}}`, `{{email}}`, `{{firma}}`.
- Angaben, die der Nutzer ergänzen muss, stehen in `[eckigen Klammern]` und werden im Editor gezählt.
