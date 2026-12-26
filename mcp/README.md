# TechWaWi MCP-Server

Lokaler Connector für Claude Desktop. Keine Installation von Paketen nötig, nur Node 18+.

## Einrichten
1. Im WaWi einen eigenen Benutzer „claude" anlegen, nur mit den Rechten, die Claude haben soll.
2. Claude Desktop → Einstellungen → Entwickler → Konfiguration bearbeiten (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "techwawi": {
      "command": "node",
      "args": ["/PFAD/ZU/wawi/mcp/wawi-mcp.js"],
      "env": {
        "WAWI_URL": "http://192.168.1.20:3000",
        "WAWI_USER": "claude",
        "WAWI_PASSWORD": "…"
      }
    }
  }
}
```
3. Claude Desktop neu starten. Der Mac muss den WaWi-Server im Netz erreichen. Bei selbstsigniertem HTTPS zusätzlich `"WAWI_INSECURE": "1"`.

## Funktionen
Artikel suchen/lesen/anlegen/ändern, Kategorien, Lagerorte, Cases, Projekte lesen/anlegen/ändern, Artikel und Cases zum Projekt hinzufügen/entfernen, Kunden suchen, Beschaffungsliste lesen/ergänzen.
Löschen ist bewusst nicht enthalten. Es gelten die Rechte des WaWi-Benutzers.
