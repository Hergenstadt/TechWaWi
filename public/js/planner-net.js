/* Netzwerk: ein Switch-Symbol und ein Access-Point-Symbol, das genaue Modell wird in den Eigenschaften gewählt.
   Switches haben eine Port-Rückseite (Patchen wie beim Mischpult). Access Points sind mit der Funkplanung der Beschallung verknüpft. */
(function () {
  const PLb = window.PL; if (!PLb || !PLb.desk) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // [id, Name, Gruppe, Ports (RJ45), PoE, SFP, WAN-Port]
  const SW = [
    ['nn5', 'Switch 5-Port', 'Standard', 5, 0, 0], ['nn8', 'Switch 8-Port', 'Standard', 8, 0, 0], ['nn16', 'Switch 16-Port', 'Standard', 16, 0, 0], ['nn24', 'Switch 24-Port', 'Standard', 24, 0, 0], ['nn48', 'Switch 48-Port', 'Standard', 48, 0, 0],
    ['u5', 'UniFi Switch 5 (Flex Mini)', 'UniFi', 5, 0, 0], ['uf25', 'UniFi Switch Flex 2.5G 5', 'UniFi', 5, 0, 0], ['uf25p', 'UniFi Switch Flex 2.5G 8 PoE', 'UniFi', 8, 1, 1], ['uflex', 'UniFi Switch Flex (5 PoE)', 'UniFi', 5, 1, 0],
    ['uul', 'UniFi Switch Ultra (8 PoE)', 'UniFi', 8, 1, 0], ['u8', 'UniFi Switch 8 PoE', 'UniFi', 8, 1, 0], ['u16', 'UniFi Switch 16 PoE', 'UniFi', 16, 1, 2], ['u24', 'UniFi Switch 24 PoE+', 'UniFi', 24, 1, 2], ['u48', 'UniFi Switch 48 PoE+', 'UniFi', 48, 1, 4],
    ['up24', 'UniFi Switch Pro 24 PoE', 'UniFi', 24, 1, 2], ['up48', 'UniFi Switch Pro 48 PoE', 'UniFi', 48, 1, 4], ['upm16', 'UniFi Switch Pro Max 16 PoE', 'UniFi', 16, 1, 2], ['upm24', 'UniFi Switch Pro Max 24 PoE', 'UniFi', 24, 1, 2], ['upm48', 'UniFi Switch Pro Max 48 PoE', 'UniFi', 48, 1, 4],
    ['ue8', 'UniFi Switch Enterprise 8 PoE', 'UniFi', 8, 1, 2], ['ue24', 'UniFi Switch Enterprise 24 PoE', 'UniFi', 24, 1, 2], ['ue48', 'UniFi Switch Enterprise 48 PoE', 'UniFi', 48, 1, 4], ['uagg', 'UniFi Switch Aggregation (8 SFP+)', 'UniFi', 0, 0, 8]
  ];
  const RT = [
    ['rt1', 'Router (Standard)', 'Standard', 4, 0, 0, 1],
    ['udm', 'UniFi Dream Machine', 'UniFi', 4, 0, 0, 1], ['udmp', 'UniFi Dream Machine Pro', 'UniFi', 8, 0, 2, 1], ['udmse', 'UniFi Dream Machine SE', 'UniFi', 8, 1, 2, 1], ['udmpm', 'UniFi Dream Machine Pro Max', 'UniFi', 8, 1, 2, 1],
    ['udr', 'UniFi Dream Router', 'UniFi', 4, 1, 0, 1], ['udr7', 'UniFi Dream Router 7', 'UniFi', 4, 1, 0, 1], ['ucgu', 'UniFi Cloud Gateway Ultra', 'UniFi', 4, 0, 0, 1], ['ucgm', 'UniFi Cloud Gateway Max', 'UniFi', 4, 0, 0, 1],
    ['uxgl', 'UniFi Gateway Lite', 'UniFi', 1, 0, 0, 1], ['uxgp', 'UniFi Gateway Pro', 'UniFi', 2, 0, 2, 1], ['usg', 'UniFi Security Gateway', 'UniFi', 1, 0, 0, 1]
  ];
  const AP = [['std', 'Standard (ohne Modell)'], ['UniFi AC Lite'], ['UniFi AC LR'], ['UniFi AC Pro'], ['UniFi AC Mesh'], ['UniFi AC In-Wall'], ['UniFi nanoHD'], ['UniFi FlexHD'], ['UniFi U6 Lite'], ['UniFi U6+'], ['UniFi U6 LR'], ['UniFi U6 Pro'], ['UniFi U6 Mesh'], ['UniFi U6 In-Wall'], ['UniFi U6 Enterprise'], ['UniFi U6 Extender'],
    ['UniFi U7 Lite'], ['UniFi U7 Pro'], ['UniFi U7 Pro Max'], ['UniFi U7 Pro Wall'], ['UniFi U7 In-Wall'], ['UniFi U7 Outdoor'], ['UniFi U7 Pro XG'], ['UniFi U7 Enterprise']];
  const swm = id => SW.find(m => m[0] === id) || SW[1], rtm = id => RT.find(m => m[0] === id) || RT[0], cache = {};
  const P = (id, l, k, d, x) => ({ id, l, k, d, x: x ? 1 : 0 });
  const mk = (m, lib) => {
    const key = lib + m[0]; if (cache[key]) return cache[key];
    const n = m[3], cols = Math.max(1, n <= 8 ? n : n / 2), rows = n <= 8 ? 1 : 2, px = 52, py = 62, secs = [];
    if (n) secs.push({ t: 'LAN' + (m[4] ? ' · PoE' : ''), ports: Array.from({ length: n }, (_, i) => P('p' + (i + 1), String(i + 1), 'rj45', 'io')), x: 44, y: 62, cols, px, py });
    const extra = []; if (m[6]) extra.push(P('wan', 'WAN', 'rj45', 'io', 1));
    for (let i = 1; i <= m[5]; i++) extra.push(P('sfp' + i, 'SFP+ ' + i, 'sfp', 'io', 1));
    extra.push(P('iec', 'Netz', 'iec', 'in', 1));
    const y2 = n ? 62 + rows * py + 8 : 20; secs.push({ t: 'Uplink / Strom', ports: extra, x: 44, y: y2 + 10, cols: Math.min(extra.length, 8), px: 60, py: 62 });
    const W = Math.max(44 + cols * px + 30, 44 + Math.min(extra.length, 8) * 60 + 30), H = y2 + 10 + 56 + (Math.ceil(extra.length / 8) - 1) * 62;
    const d = { name: m[1], lib, W, H, secs }; d.all = secs.flatMap(s => s.ports.map(p => Object.assign(p, { s: s.t.replace(/ ·.*$/, '') }))); return cache[key] = d;
  };
  PLb.desk.DESKS.sw = { name: 'Switch', lib: 'switch', dyn: o => mk(swm(o && o.mdl || 'nn8'), 'switch'), W: 0, H: 0, secs: [], all: [] };
  PLb.desk.DESKS.rt = { name: 'Router', lib: 'router', dyn: o => mk(rtm(o && o.mdl || 'rt1'), 'router'), W: 0, H: 0, secs: [], all: [] };
  PLb.desk.byLib.switch = 'sw'; PLb.desk.byLib.router = 'rt';

  // Router-Symbol (ein Symbol, Modell in den Eigenschaften)
  const { R, C, L, OL } = PLb.h;
  const low = a => a.map(m => String(m[1] || m[0]).toLowerCase().replace(/^unifi /, '')).concat(a.map(m => String(m[1] || m[0]).toLowerCase()));
  PLb.add('router', 'Router', 'Strom & Netz', 'netzwerk', 0.35, 0.22, (w, h) => R(-w / 2, -h / 2, w, h, `fill="url(#gWhite)" ${OL} rx=".02"`) + C(-w * 0.28, 0, h * 0.2, 'fill="none" stroke="#2f7bf5" stroke-width=".02"') + L(-w * 0.28 - h * 0.2, 0, -w * 0.28 + h * 0.2, 0, 'stroke="#2f7bf5" stroke-width=".015"') + [0, 1, 2, 3].map(i => R(w * 0.05 + i * w * 0.14, -h * 0.12, w * 0.09, h * 0.24, 'fill="#14161a"')).join(''), { kw: ['router', 'gateway', 'firewall'] });
  PLb.reindex();
  // Suche nach Modellnamen findet das allgemeine Symbol
  const kws = { switch: ['switch', 'netzwerk', 'poe', 'unifi switch', 'usw'].concat(low(SW)), router: ['router', 'gateway', 'firewall', 'unifi', 'udm', 'dream'].concat(low(RT)), ap: ['wlan', 'access', 'wifi', 'ubiquiti', 'unifi', 'access point', 'ap'].concat(low(AP.slice(1))) };
  Object.keys(kws).forEach(k => { if (PLb.MAP[k]) PLb.MAP[k].kw = [...new Set((PLb.MAP[k].kw || []).concat(kws[k]).map(x => x.toLowerCase()))]; });
  // Inventar: Gerätenamen den Symbolen zuordnen
  const orig = PLb.classify, RX = [[/dream ?machine|udm|dream ?router|udr|cloud ?gateway|ucg|uxg|security ?gateway|usg|router|firewall/, 'router'], [/access ?point|u[67][ -]|nano ?hd|flex ?hd|ac[ -](lite|lr|pro|mesh|in)|wlan|wifi/, 'ap'], [/flex ?mini|usw|unifi.*switch|switch.*(poe|port)|switch/, 'switch']];
  PLb.classify = (name, cat) => { const t = String(name || '').toLowerCase(), h = RX.find(r => r[0].test(t)); return h ? { base: h[1], auto: true, matched: true } : orig(name, cat); };
  PLb.reindex();

  const optsOf = (list, cur) => ['Standard', 'UniFi'].filter(g => list.some(m => m[2] === g)).map(g => `<optgroup label="${g}">${list.filter(m => m[2] === g).map(m => `<option value="${m[0]}" ${m[0] === cur ? 'selected' : ''}>${esc(m[1])}</option>`).join('')}</optgroup>`).join('');
  const apList = () => { const f = PLb.net && PLb.net.apModels && PLb.net.apModels(); return f && f.length ? [AP[0]].concat(f.map(n => [n])) : AP.slice(0, 9); };
  const optsAp = cur => { const l = apList(); if (cur && !l.some(m => m[0] === cur)) l.push([cur]); return l.map(m => `<option value="${esc(m[0])}" ${m[0] === cur ? 'selected' : ''}>${esc(m[1] || m[0])}</option>`).join(''); };
  const optsAp_old = cur => AP.map(m => `<option value="${esc(m[0])}" ${m[0] === cur ? 'selected' : ''}>${esc(m[1] || m[0])}</option>`).join('');
  const nm = m => m[1] || m[0];
  PLb.net = {
    SW, RT, AP, swm,
    sel: o => { const pl = (list, get, def) => { const m = get(o.mdl || def); return `<label>Modell<select class="form-input" id="pr-mdl">${optsOf(list, o.mdl || def)}</select></label><div class="pl-hint">${m[3]} Ports${m[4] ? ', PoE' : ''}${m[6] ? ', WAN' : ''}. Patchen über „Patch &amp; Rückseite“.</div>`; };
      return o.lib === 'switch' ? pl(SW, swm, 'nn8') : o.lib === 'router' ? pl(RT, rtm, 'rt1')
        : o.lib === 'ap' ? `<label>Modell<select class="form-input" id="pr-mdl">${optsAp(o.mdl || 'std')}</select></label><div class="pl-hint">Verknüpft mit der Funkplanung in der Beschallung (WLAN-Abdeckung, Kanäle).</div>` : ''; },
    tag: o => o.lib === 'switch' ? (o.mdl ? nm(swm(o.mdl)) : '') : o.lib === 'router' ? (o.mdl ? nm(rtm(o.mdl)) : '') : o.lib === 'ap' ? (o.mdl && o.mdl !== 'std' ? o.mdl : '') : ''
  };
})();
