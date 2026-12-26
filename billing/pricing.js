// ═══════════════════════════════════════════════════════════════════════════════
// Mietpreis-Berechnung
//
// Grundidee (üblich im Veranstaltungstechnik-Verleih): Der Tagespreis wird mit
// einem Mietfaktor multipliziert, der mit der Mietdauer langsamer wächst als die
// Zahl der Tage. Standard-Staffel (in den Einstellungen änderbar):
//   1 Tag = 1,0 · 2 Tage = 1,5 · 3 Tage = 2,0 · 4 Tage = 2,5 · 5 Tage = 3,0
//   6 Tage = 3,5 · 7 Tage = 4,0 · jeder weitere Tag + 0,5
// Dazu optional:
//   • Wochenendpauschale: Abholung Fr/Sa, Rückgabe So/Mo (max. 4 Kalendertage)
//   • Wochenpreis: volle Wochen zum Wochenpreis, Rest per Staffel (günstigere Variante gewinnt)
// ═══════════════════════════════════════════════════════════════════════════════

const { roundHalfUp } = require('./money');

const DEFAULT_FACTORS = { 1: 1, 2: 1.5, 3: 2, 4: 2.5, 5: 3, 6: 3.5, 7: 4 };
const DEFAULT_EXTRA_PER_DAY = 0.5;

function parseDateOnly(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return isNaN(d.getTime()) ? null : d;
}

// Kalendertage inklusive Start- und Endtag (Fr–So = 3)
function rentalDays(from, to) {
  const a = parseDateOnly(from), b = parseDateOnly(to);
  if (!a || !b || b < a) return null;
  return Math.round((b - a) / 86400000) + 1;
}

function isWeekendRental(from, to) {
  const a = parseDateOnly(from), b = parseDateOnly(to);
  if (!a || !b) return false;
  const days = rentalDays(from, to);
  if (days === null || days > 4) return false;
  const startDow = a.getUTCDay(); // 5 = Fr, 6 = Sa
  const endDow = b.getUTCDay();   // 0 = So, 1 = Mo
  return (startDow === 5 || startDow === 6) && (endDow === 0 || endDow === 1);
}

function normalizeConfig(cfg = {}) {
  const factors = {};
  const src = cfg.factors && typeof cfg.factors === 'object' ? cfg.factors : DEFAULT_FACTORS;
  Object.keys(src).forEach(k => {
    const d = parseInt(k, 10), f = Number(src[k]);
    if (d >= 1 && Number.isFinite(f) && f > 0) factors[d] = f;
  });
  if (!factors[1]) factors[1] = 1;
  const extra = Number(cfg.extraPerDay);
  return {
    factors,
    extraPerDay: Number.isFinite(extra) && extra >= 0 ? extra : DEFAULT_EXTRA_PER_DAY,
    weekendEnabled: cfg.weekendEnabled !== false
  };
}

// Mietfaktor für n Tage (ganzzahlig aufgerundet)
function factorForDays(n, cfg) {
  const c = normalizeConfig(cfg);
  const days = Math.max(1, Math.ceil(Number(n) || 1));
  if (c.factors[days] !== undefined) return c.factors[days];
  const known = Object.keys(c.factors).map(Number).sort((a, b) => a - b);
  const below = known.filter(d => d < days).pop();
  if (below === undefined) return days; // sollte durch factors[1] nie passieren
  return Math.round((c.factors[below] + (days - below) * c.extraPerDay) * 1000) / 1000;
}

/**
 * Berechnet den Mietpreis für einen Artikel/Case.
 * @param {object} p  { day_cents, weekend_cents, week_cents }
 * @param {object} period { from, to } (YYYY-MM-DD) oder { days }
 * @param {object} cfg Staffel-Konfiguration
 * @returns {{ days, factor, unitCents, totalCents, rule, note }}
 *   totalCents = Preis für 1 Stück; factor * unitCents ≈ totalCents
 */
function priceRental(p, period, cfg) {
  const c = normalizeConfig(cfg);
  const day = Number(p && p.day_cents) || 0;
  const days = period && period.days ? Math.max(1, Math.ceil(Number(period.days))) : rentalDays(period && period.from, period && period.to);
  if (!days) return { days: null, factor: 1, unitCents: day, totalCents: day, rule: 'single', note: '' };

  const options = [];
  const f = factorForDays(days, c);
  options.push({ rule: 'factor', factor: f, totalCents: roundHalfUp(day * f), note: `${days} ${days === 1 ? 'Tag' : 'Tage'}, Faktor ${String(f).replace('.', ',')}` });

  if (c.weekendEnabled && p && p.weekend_cents && period && period.from && isWeekendRental(period.from, period.to)) {
    options.push({ rule: 'weekend', factor: day ? Math.round((p.weekend_cents / day) * 1000) / 1000 : 1, totalCents: p.weekend_cents, note: 'Wochenendpauschale' });
  }

  if (p && p.week_cents && days >= 5) {
    const weeks = Math.floor(days / 7);
    const rest = days - weeks * 7;
    const restCents = rest ? Math.min(roundHalfUp(day * factorForDays(rest, c)), p.week_cents) : 0;
    const total = (weeks || 1) * p.week_cents + (weeks ? restCents : 0);
    options.push({ rule: 'week', factor: day ? Math.round((total / day) * 1000) / 1000 : 1, totalCents: total, note: weeks > 1 || rest ? `${weeks || 1} × Wochenpreis${weeks && rest ? ` + ${rest} ${rest === 1 ? 'Tag' : 'Tage'}` : ''}` : 'Wochenpreis' });
  }

  const best = options.reduce((a, b) => (b.totalCents < a.totalCents ? b : a));
  return { days, factor: best.factor, unitCents: day, totalCents: best.totalCents, rule: best.rule, note: best.note };
}

module.exports = { DEFAULT_FACTORS, DEFAULT_EXTRA_PER_DAY, rentalDays, isWeekendRental, factorForDays, priceRental, normalizeConfig, parseDateOnly };
