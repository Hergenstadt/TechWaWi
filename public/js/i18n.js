/* Sprache und Darstellungs-Einstellungen, früh geladen (kein Aufblitzen).
   Deutsch ist die Grundsprache der App. Für Englisch lädt dieses Skript /js/i18n-en.js (Wörterbuch) und übersetzt Texte, Platzhalter,
   Hinweise und Meldungen direkt im Browser. Was nicht im Wörterbuch steht, bleibt deutsch. */
(function () {
  var root = document.documentElement, P = {};
  try { P = JSON.parse(localStorage.getItem('wawi_prefs') || '{}') || {}; } catch (e) { P = {}; }
  // Ohne gespeicherte Wahl entscheidet die Browsersprache: Deutsch für deutsche Browser, sonst Englisch.
  var lang = P.lang === 'en' || P.lang === 'de' ? P.lang : (/^de/i.test(navigator.language || '') ? 'de' : 'en');
  function apply(p) {
    root.setAttribute('data-density', p.density === 'compact' ? 'compact' : 'normal');
    root.setAttribute('data-radius', p.radius === 'square' || p.radius === 'round' ? p.radius : 'normal');
    root.setAttribute('data-motion', p.motion === 'reduced' ? 'reduced' : 'normal');
  }
  apply(P);
  root.lang = lang;
  window.WAWI_LANG = lang; window.WAWI_PREFS_APPLY = apply;
  if (lang === 'en') {
    document.write('<script src="/js/i18n-en.js?v=' + (window.WAWI_BUILD || '4') + '"><\/script>');
  }
})();
