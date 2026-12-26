#!/bin/bash
# ==============================================================================
# TechWaWi – Update-Paket bauen (ab 3.382 als Delta)
#   bash make-update.sh                  Delta gegen die vorige Version (Voll-Paket, falls keine bekannt)
#   bash make-update.sh --full           immer Voll-Paket
#   bash make-update.sh --since 3.381.0  Delta gegen eine ältere Version (wenn Updates übersprungen wurden)
# Erstellt ../wawi-update-<version>.zip zum Einspielen unter Einstellungen → System & Update (Drag & Drop).
# ==============================================================================
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR" || exit 1
node tools/release.js "$@" || { echo "❌ Fehler beim Erstellen des Pakets!"; exit 1; }
echo "👉 In TechWaWi unter Einstellungen → System & Update hineinziehen."
