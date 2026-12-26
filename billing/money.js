// ═══════════════════════════════════════════════════════════════════════════════
// Geldbeträge – intern IMMER als ganze Cent (Integer), nie als Kommazahl.
// Gerundet wird kaufmännisch (ab ,5 aufrunden, symmetrisch für negative Werte).
// ═══════════════════════════════════════════════════════════════════════════════

function roundHalfUp(x) {
  // Vorher auf 6 Nachkommastellen glätten, damit 2.675 * 100 = 267.49999… nicht falsch rundet
  const v = Math.round(x * 1e6) / 1e6;
  return Math.sign(v) * Math.round(Math.abs(v));
}

// "12,50" | "12.50" | 12.5 | "1.234,56" → 1250 / 123456
function parseEuroToCents(input) {
  if (input === null || input === undefined || input === '') return null;
  if (typeof input === 'number') return Number.isFinite(input) ? roundHalfUp(input * 100) : null;
  let s = String(input).trim().replace(/[€\s]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? roundHalfUp(n * 100) : null;
}

function formatCents(cents, withSymbol = true) {
  if (cents === null || cents === undefined) return '';
  const neg = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const euros = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const ct = String(abs % 100).padStart(2, '0');
  return `${neg ? '−' : ''}${euros},${ct}${withSymbol ? ' €' : ''}`;
}

// Für Datenexporte (CSV, EPC-QR): 1234,56 bzw. 1234.56 ohne Tausenderpunkt
function centsToDecimal(cents, sep = ',') {
  const neg = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  return `${neg ? '-' : ''}${Math.floor(abs / 100)}${sep}${String(abs % 100).padStart(2, '0')}`;
}

// Mengen/Faktoren hübsch: 1 → "1", 1.5 → "1,5"
function formatNumber(n, maxDecimals = 2) {
  if (n === null || n === undefined || n === '') return '';
  return Number(n).toLocaleString('de-DE', { maximumFractionDigits: maxDecimals });
}

module.exports = { roundHalfUp, parseEuroToCents, formatCents, centsToDecimal, formatNumber };
