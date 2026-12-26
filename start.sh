# TechWaWi – Starten & Installieren

echo "🚀 TechWaWi Setup"
echo "=================="

# Node.js installieren falls nicht vorhanden
if ! command -v node &> /dev/null; then
  echo "❌ Node.js nicht gefunden!"
  echo ""
  echo "Bitte Node.js installieren:"
  echo "  → macOS:  brew install node"
  echo "  → Ubuntu: sudo apt install nodejs npm"
  echo "  → Andere: https://nodejs.org/en/download"
  exit 1
fi

echo "✅ Node.js $(node --version) gefunden"
echo "📦 Pakete werden installiert..."
npm install

echo ""
echo "✅ Fertig! TechWaWi wird gestartet..."
echo "   → Öffne http://localhost:3000 im Browser"
echo "   → Im Netzwerk: http://$(hostname -I | awk '{print $1}' 2>/dev/null || echo '<deine-IP>'):3000"
echo ""

node server.js
