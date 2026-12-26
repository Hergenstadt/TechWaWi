// Baut com.techwawi.siteplanner.sdPlugin und packt es als .streamDeckPlugin
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { CMDS, key, listIcon } = require('./src/icons');
const MINI = process.argv.includes('--mini'), SMALL = process.argv.includes('--deck15'), PN = MINI ? 'TechWaWi Site-Planner Mini' : SMALL ? 'TechWaWi Site-Planner 15' : 'TechWaWi Site-Planner';
const VERSION = '1.0.0.0', UUID = 'com.techwawi.siteplanner', OUT = path.join(__dirname, 'out'), DIR = path.join(OUT, UUID + '.sdPlugin');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(DIR, 'bin'), { recursive: true });
execSync(`npx esbuild src/plugin.js --bundle --platform=node --target=node20 --format=cjs --external:bufferutil --external:utf-8-validate --outfile=${DIR}/bin/plugin.js`, { cwd: __dirname, stdio: 'inherit' });

const BRAND = `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 0 288 288"><rect width="288" height="288" rx="56" fill="#0E1726"/>
<polygon points="96,212 40,66 152,66" fill="#F59E0B" opacity=".9"/><polygon points="166,212 110,66 222,66" fill="#0EA5E9" opacity=".85"/><circle cx="96" cy="216" r="16" fill="#fff"/><circle cx="166" cy="216" r="16" fill="#fff"/></svg>`;
const CAT = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 288 288"><polygon points="96,212 40,66 152,66" fill="#ffffff" opacity=".9"/><polygon points="166,212 110,66 222,66" fill="#ffffff" opacity=".6"/><circle cx="96" cy="222" r="18" fill="#fff"/><circle cx="166" cy="222" r="18" fill="#fff"/></svg>`;

(async () => {
  const { chromium } = require('playwright'); const b = await chromium.launch(); const p = await b.newPage();
  const png = async (svg, file, w, h) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/width="\d+" height="\d+"/, `width="${w}" height="${h}"`)}</body></html>`); fs.mkdirSync(path.dirname(file), { recursive: true }); await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } }); };
  await png(BRAND, path.join(DIR, 'imgs/plugin/marketplace.png'), 144, 144); await png(BRAND, path.join(DIR, 'imgs/plugin/marketplace@2x.png'), 288, 288);
  await png(CAT, path.join(DIR, 'imgs/plugin/category-icon.png'), 28, 28); await png(CAT, path.join(DIR, 'imgs/plugin/category-icon@2x.png'), 56, 56);
  for (const c of CMDS) {
    const d = path.join(DIR, 'imgs/actions', c[0]), k = key(c[0], c[0] === 'toggle3d' ? { big: '3D' } : {});
    await png(k, path.join(d, 'key.png'), 72, 72); await png(k, path.join(d, 'key@2x.png'), 144, 144);
    await png(listIcon(c[0]), path.join(d, 'icon.png'), 20, 20); await png(listIcon(c[0]), path.join(d, 'icon@2x.png'), 40, 40);
  }
  // Vorschau aller Tasten für die Prüfung
  await p.setViewportSize({ width: 8 * 150, height: Math.ceil(CMDS.length / 8) * 150 }); await p.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(8,150px)">${CMDS.map(c => `<div style="padding:3px">${key(c[0], c[0] === 'toggle3d' ? { big: '3D', on: true, sub: 'zu 2D' } : c[0] === 'walls' ? { sub: 'Schnitt', on: true } : c[0] === 'beams' ? { on: true } : c[0] === 'dup' ? { off: true, sub: 'nichts gewählt' } : {})}</div>`).join('')}</body>`);
  await p.screenshot({ path: path.join(__dirname, 'preview.png') }); await b.close();

  const manifest = {
    Name: 'TechWaWi Site-Planner', Version: VERSION, Author: 'TechWaWi', UUID, SDKVersion: 2,
    Description: 'Steuert den Site-Planner von TechWaWi im Browser: Ansichten, 3D, Wände, Licht, Bearbeiten und Export. Tasten zeigen den Zustand an.',
    Category: 'TechWaWi Site-Planner', CategoryIcon: 'imgs/plugin/category-icon', Icon: 'imgs/plugin/marketplace', CodePath: 'bin/plugin.js', URL: 'https://example.org',
    Software: { MinimumVersion: '6.5' }, OS: [{ Platform: 'mac', MinimumVersion: '12' }, { Platform: 'windows', MinimumVersion: '10' }], Nodejs: { Version: '20', Debug: 'disabled' },
    Actions: CMDS.map(c => ({ Name: c[1], UUID: UUID + '.' + c[0], Icon: `imgs/actions/${c[0]}/icon`, Tooltip: c[4], Controllers: ['Keypad'], SupportedInMultiActions: true, States: [{ Image: `imgs/actions/${c[0]}/key`, ShowTitle: false, TitleAlignment: 'bottom' }] }))
  };
  const prof = path.join(__dirname, 'profile', PN + '.streamDeckProfile');
  if (fs.existsSync(prof)) { fs.copyFileSync(prof, path.join(DIR, PN + '.streamDeckProfile')); manifest.Profiles = [{ Name: PN, DeviceType: MINI ? 1 : SMALL ? 0 : 2, Readonly: false, DontAutoSwitchWhenInstalled: false, AutoInstall: true }]; }
  fs.writeFileSync(path.join(DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  execSync(`cd "${OUT}" && rm -f ${UUID}.streamDeckPlugin && zip -qr ${UUID}.streamDeckPlugin ${UUID}.sdPlugin`);
  fs.copyFileSync(path.join(OUT, UUID + '.streamDeckPlugin'), path.join(__dirname, MINI ? 'TechWaWi-Site-Planner-Mini.streamDeckPlugin' : SMALL ? 'TechWaWi-Site-Planner-15.streamDeckPlugin' : 'TechWaWi-Site-Planner-XL.streamDeckPlugin'));
  console.log('fertig', fs.statSync(path.join(OUT, UUID + '.streamDeckPlugin')).size);
})();
