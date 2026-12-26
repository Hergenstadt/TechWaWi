// TechWaWi-Marke als SVG für Pläne und PDFs (Bildmarke plus Wortmarke als Pfade, damit sie ohne Schrift identisch erscheint).
// Wortmarke: Outfit Light "Tech" + Outfit SemiBold "WaWi" (SIL OFL), Brand-Guide Kapitel Logo.
(function () {
  var TECH = 'M279 0V-621H37V-688H595V-621H353V0ZM920 10Q849 10 793 -22Q737 -54 704.5 -110Q672 -166 672 -236Q672 -305 704 -360.5Q736 -416 791 -448Q846 -480 914 -480Q978 -480 1027.5 -451Q1077 -422 1105.5 -370.5Q1134 -319 1134 -252Q1134 -244 1133 -233.5Q1132 -223 1129 -209H744Q748 -173 765 -143Q787 -102 827.5 -79Q868 -56 921 -56Q964 -56 1000 -71.5Q1036 -87 1061 -118L1106 -72Q1073 -33 1024.5 -11.5Q976 10 920 10ZM744 -269H1066Q1063 -307 1049 -337Q1030 -374 995.5 -394.5Q961 -415 912 -415Q861 -415 823 -393Q785 -371 764 -332Q748 -304 744 -269ZM1455 10Q1386 10 1330.5 -22.5Q1275 -55 1242.5 -111Q1210 -167 1210 -236Q1210 -305 1242.5 -360.5Q1275 -416 1330.5 -448Q1386 -480 1455 -480Q1508 -480 1554 -460Q1600 -440 1632 -404L1586 -357Q1562 -384 1528 -398.5Q1494 -413 1455 -413Q1405 -413 1366 -390Q1327 -367 1305 -327.5Q1283 -288 1283 -236Q1283 -185 1305 -144.5Q1327 -104 1366 -81Q1405 -58 1455 -58Q1495 -58 1529 -72.5Q1563 -87 1587 -114L1634 -67Q1601 -30 1554.5 -10Q1508 10 1455 10ZM2074 0V-276Q2074 -338 2037.5 -376.5Q2001 -415 1941 -415Q1900 -415 1869 -397Q1838 -379 1820 -348Q1802 -317 1802 -277V0H1732V-708H1802V-401Q1826 -435 1863 -456Q1905 -480 1960 -480Q2014 -480 2056 -455.5Q2098 -431 2121.5 -388Q2145 -345 2145 -288V0Z', TECH_W = 2205, WAWI = 'M250 0 22 -703H156L302 -235L446 -703H547L690 -236L837 -703H971L742 0H641L496 -469L352 0ZM1252 10Q1186 10 1133 -23Q1080 -56 1050 -113Q1020 -170 1020 -241Q1020 -313 1050 -370Q1080 -427 1133 -460Q1186 -493 1252 -493Q1304 -493 1345 -472Q1372 -458 1392 -437V-483H1522V0H1392V-47Q1372 -26 1345 -12Q1304 10 1252 10ZM1276 -111Q1331 -111 1365 -147.5Q1399 -184 1399 -242Q1399 -280 1383.5 -309.5Q1368 -339 1340.5 -355.5Q1313 -372 1276 -372Q1240 -372 1212.5 -355.5Q1185 -339 1169.5 -309.5Q1154 -280 1154 -242Q1154 -203 1169.5 -173.5Q1185 -144 1212.5 -127.5Q1240 -111 1276 -111ZM1830 0 1602 -703H1736L1882 -235L2026 -703H2127L2270 -236L2417 -703H2551L2322 0H2221L2076 -469L1932 0ZM2630 0V-483H2762V0ZM2696 -561Q2664 -561 2643 -582.5Q2622 -604 2622 -636Q2622 -667 2643 -689Q2664 -711 2696 -711Q2729 -711 2749.5 -689Q2770 -667 2770 -636Q2770 -604 2749.5 -582.5Q2729 -561 2696 -561Z', WAWI_W = 2820;
  // x,y = linke obere Ecke (anchor 'end': rechte obere Ecke), h = Höhe der Bildmarke in Zeichnungseinheiten.
  function svg(x, y, h, o) {
    o = o || {}; var c = o.color || '#8e8e93', mono = !!o.mono, op = o.opacity == null ? 0.5 : o.opacity, k = h / 47.4, s = h * 0.95, f = s / 1000;
    var mw = h * 52 / 47.4, gap = h * 0.35, tw = (TECH_W + WAWI_W) * f, pw = 0, total = mw + gap + tw + pw;
    var x0 = o.anchor === 'end' ? x - total : o.anchor === 'middle' ? x - total / 2 : x;
    var P = function (u, v) { return ((x0 + (u - 6) * k)).toFixed(2) + ',' + ((y + (v - 8) * k)).toFixed(2); };
    var base = (y + h / 2 + 0.35 * s).toFixed(2), tx = x0 + mw + gap;
    var out = '<g class="tw-brand">'
      + '<polygon class="tw-c1" points="' + P(22, 52) + ' ' + P(6, 8) + ' ' + P(38, 8) + '" fill="' + (mono ? c : '#FFB020') + '" fill-opacity="' + (mono ? 0.45 : op) + '"/>'
      + '<polygon class="tw-c2" points="' + P(42, 52) + ' ' + P(26, 8) + ' ' + P(58, 8) + '" fill="' + (mono ? c : '#22D3EE') + '" fill-opacity="' + (mono ? 0.7 : op) + '"/>'
      + '<polygon points="' + P(32, 24.5) + ' ' + P(38, 8) + ' ' + P(26, 8) + '" fill="' + (mono ? c : '#0E1726') + '" fill-opacity="' + (mono ? 1 : Math.min(1, op + 0.3)) + '"/>'
      + '<circle class="tw-d" cx="' + P(22, 52).split(',')[0] + '" cy="' + P(22, 52).split(',')[1] + '" r="' + (3.4 * k).toFixed(2) + '" fill="' + (mono ? c : '#0E1726') + '" fill-opacity="' + (mono ? 1 : Math.min(1, op + 0.4)) + '"/>'
      + '<circle class="tw-d" cx="' + P(42, 52).split(',')[0] + '" cy="' + P(42, 52).split(',')[1] + '" r="' + (3.4 * k).toFixed(2) + '" fill="' + (mono ? c : '#0E1726') + '" fill-opacity="' + (mono ? 1 : Math.min(1, op + 0.4)) + '"/>'
      + '<path class="tw-w" fill="' + c + '" transform="translate(' + tx.toFixed(2) + ' ' + base + ') scale(' + f.toFixed(5) + ')" d="' + TECH + '"/>'
      + '<path class="tw-w" fill="' + c + '" transform="translate(' + (tx + TECH_W * f).toFixed(2) + ' ' + base + ') scale(' + f.toFixed(5) + ')" d="' + WAWI + '"/>'
      + ''
    return { svg: out, w: total };
  }
  // Setzt die Marke klein unten rechts in den äußeren Rand einer fertigen Seite (viewBox in mm). Mehrfachaufruf ist unschädlich.
  function stamp(str) {
    if (!str || str.indexOf('tw-brand') >= 0) return str;
    var m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(str); if (!m) return str;
    var pw = +m[1], ph = +m[2], i = str.lastIndexOf('</svg>'); if (i < 0) return str;
    return str.slice(0, i) + svg(pw - 10, ph - 6.2, 3.4, { anchor: 'end' }).svg + str.slice(i);
  }
  function inline(hMm, o) { var r = svg(0, 0, 10, o); return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + r.w.toFixed(2) + ' 10" height="' + hMm + 'mm" style="vertical-align:middle" aria-label="TechWaWi">' + r.svg + '</svg>'; }
  // Animiertes Logo (Einblenden: Punkte, Lichtkegel nacheinander, Wortmarke), danach ruhiges Atmen. Farbe der Wortmarke per c.
  function animated(hPx, c) { var r = svg(0, 0, 10, { color: c || '#fff', opacity: .85, powered: false }); return '<svg class="tw-anim" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + r.w.toFixed(2) + ' 10" width="' + (hPx * r.w / 10).toFixed(1) + '" height="' + hPx + '" aria-label="TechWaWi">' + r.svg + '</svg>'; }
  window.TWBrand = { animated: animated, inline: inline, stamp: stamp, svg: function (x, y, h, o) { return svg(x, y, h, o).svg; }, width: function (h) { return svg(0, 0, h).w; } };
})();
