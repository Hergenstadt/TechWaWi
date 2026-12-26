'use strict';
// Deckblatt-Hintergründe (seit 3.371): je Dokumentart ein eigenes Motiv, alle in derselben Bildsprache.
// Bildsprache: Nachtszene einer Veranstaltung, Licht in der Farbe des Fachbereichs plus Amber/Cyan aus der Marke,
// darüber das Symbol der Dokumentart als große, leuchtende Linienzeichnung. Links bleibt es dunkel für Logo und Titel.
// Die Bilder werden als SVG gebaut und einmal mit sharp in JPG gerechnet (Cache in data/studio/covers).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const W = 2000, H = 1560; // entspricht 210 × 165 mm Deckblattfeld
const VERSION = 'c4';

// Szene je Dokumentart: truss (Bühne, Technik), plan (Lageplan, Behörde), crowd (Publikum), land (Landschaft), road (Strecke, Zufahrt)
const SCENE = {
  rider: 'truss', ablauf: 'truss', gbu: 'truss', rigging: 'truss', laiencheck: 'truss',
  sicherheit: 'crowd', vorlage: 'road', zufahrtskonzept: 'road', risiko: 'plan', bso: 'plan', antrag: 'plan', hygiene: 'plan', krisenkomm: 'crowd', drohne: 'plan',
  umzug: 'road', awareness: 'crowd', barrierefrei: 'crowd', besucher: 'crowd', nachhaltig: 'land', wirtschaft: 'land', blank: 'truss', own: 'truss'
};

const hex = (c) => { const n = parseInt(String(c || '#2590A0').slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mixW = (c, t) => '#' + hex(c).map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');
// fester Zufall je Dokumentart, damit das Bild immer gleich aussieht
const rnd = (seed) => { let h = crypto.createHash('md5').update(seed).digest().readUInt32LE(0); return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; };

function scene(kind, c, R) {
  const out = [];
  if (kind === 'truss') {
    // Traverse oben quer, darunter Scheinwerfer mit Lichtkegeln, Bühnenkante mit Bodenraster
    const ty = 150; out.push(`<g stroke="#9AA6AE" stroke-opacity=".28" stroke-width="3" fill="none"><path d="M-20 ${ty}H${W + 20}M-20 ${ty + 46}H${W + 20}"/>${Array.from({ length: 42 }, (_, i) => `<path d="M${i * 50 - 20} ${ty}l25 46l25 -46"/>`).join('')}</g>`);
    [0.42, 0.55, 0.68, 0.81, 0.94].forEach((x, i) => { const px = W * x, col = i % 2 ? c : (i === 2 ? '#F59E0B' : '#0EA5E9'), sp = 170 + R() * 120, to = W * (x - 0.1 + R() * 0.2);
      out.push(`<path d="M${px - 14} ${ty + 70}L${to - sp} ${H}H${to + sp}L${px + 14} ${ty + 70}Z" fill="url(#beam)" style="mix-blend-mode:screen" opacity="${0.5 + R() * 0.35}" filter="url(#soft)" transform="translate(0,0)" />`);
      out.push(`<rect x="${px - 22}" y="${ty + 40}" width="44" height="40" rx="8" fill="#2A3640"/><circle cx="${px}" cy="${ty + 74}" r="12" fill="${mixW(col, 0.35)}" filter="url(#glow)"/>`); });
    out.push(`<g stroke="#ffffff" stroke-opacity=".07" stroke-width="2">${Array.from({ length: 26 }, (_, i) => `<path d="M${W * 0.62} ${H * 0.62}L${-W * 0.4 + i * W * 0.11} ${H}"/>`).join('')}${Array.from({ length: 7 }, (_, i) => { const y = H * 0.62 + Math.pow(i / 6, 1.8) * H * 0.38; return `<path d="M0 ${y}H${W}"/>`; }).join('')}</g>`);
  }
  if (kind === 'plan') {
    // Lageplan: feines Raster, Höhenlinien, Wege, Markierungen
    out.push(`<g stroke="#ffffff" stroke-opacity=".05" stroke-width="2">${Array.from({ length: 41 }, (_, i) => `<path d="M${i * 50} 0V${H}"/>`).join('')}${Array.from({ length: 32 }, (_, i) => `<path d="M0 ${i * 50}H${W}"/>`).join('')}</g>`);
    for (let k = 0; k < 9; k++) { const cx = W * (0.7 + R() * 0.15), cy = H * (0.45 + R() * 0.1), rx = 140 + k * 95, ry = 90 + k * 70; out.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${-18 + R() * 10} ${cx} ${cy})" fill="none" stroke="${k % 3 ? '#9FD6DE' : c}" stroke-opacity="${0.10 + (k % 3 ? 0 : 0.12)}" stroke-width="${k % 3 ? 2 : 3}"/>`); }
    out.push(`<path d="M${W * 0.38} ${H}C${W * 0.5} ${H * 0.7} ${W * 0.62} ${H * 0.72} ${W * 0.72} ${H * 0.45}S${W * 0.92} ${H * 0.1} ${W + 40} ${H * 0.05}" fill="none" stroke="#F59E0B" stroke-opacity=".35" stroke-width="7" stroke-dasharray="26 18"/>`);
    [[0.58, 0.3], [0.86, 0.66], [0.74, 0.86], [0.93, 0.28]].forEach(([x, y], i) => out.push(`<circle cx="${W * x}" cy="${H * y}" r="20" fill="${i % 2 ? '#0EA5E9' : c}" filter="url(#glow)"/><circle cx="${W * x}" cy="${H * y}" r="46" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3"/>`));
  }
  if (kind === 'crowd') {
    // Bühnenlicht von hinten, davor Publikum als Silhouetten
    out.push(`<ellipse cx="${W * 0.72}" cy="${H * 0.55}" rx="${W * 0.42}" ry="${H * 0.28}" fill="${c}" opacity=".35" filter="url(#blur)"/>`);
    [0.55, 0.68, 0.8, 0.92].forEach((x, i) => out.push(`<path d="M${W * x} ${H * 0.18}L${W * (x - 0.16)} ${H}H${W * (x + 0.06)}Z" fill="url(#beam)" opacity="${0.35 + i * 0.08}" filter="url(#soft)"/>`));
    for (let row = 0; row < 3; row++) { const y = H * (0.72 + row * 0.1), sz = 58 + row * 30, n = Math.ceil(W / (sz * 1.7)) + 2;
      let p = ''; for (let i = 0; i < n; i++) { const x = W * 0.42 + i * sz * 1.7 + (row % 2) * sz * 0.8 + R() * 18 - 9, yy = y + R() * 22 - 11, hd = sz * (0.42 + R() * 0.08);
        p += `M${x - sz * 0.75} ${H + 10}C${x - sz * 0.75} ${yy + sz * 0.5} ${x - sz * 0.5} ${yy + hd * 1.1} ${x} ${yy + hd * 1.1}S${x + sz * 0.75} ${yy + sz * 0.5} ${x + sz * 0.75} ${H + 10}Z M${x + hd} ${yy}a${hd} ${hd} 0 1 0 ${-2 * hd} 0a${hd} ${hd} 0 1 0 ${2 * hd} 0Z`;
        if (R() < 0.07) p += `M${x + sz * 0.3} ${yy}L${x + sz * 0.6} ${yy - sz * 1.4}l${sz * 0.25} ${sz * 0.1}L${x + sz * 0.55} ${yy + 4}Z`; }
      out.push(`<path d="${p}" fill="${['#18222A', '#121A20', '#0C1216'][row]}"/>`); }
  }
  if (kind === 'road') {
    // Straße in Perspektive mit Sperren (Zufahrtsschutz, Umzug)
    const vx = W * 0.72, vy = H * 0.42;
    out.push(`<path d="M${vx - 30} ${vy}L${W * 0.18} ${H}H${W * 1.26}L${vx + 30} ${vy}Z" fill="#2A3640" opacity=".75"/>`);
    out.push(`<path d="M${vx} ${vy}L${W * 0.72} ${H}" stroke="#F59E0B" stroke-opacity=".55" stroke-width="10" stroke-dasharray="60 50"/>`);
    [0.62, 0.74, 0.88].forEach((t, i) => { const y = vy + (H - vy) * t, half = 30 + (W * 0.54) * t, bw = 26 + t * 90;
      for (let k = -2; k <= 2; k++) { const x = vx + (k / 2.3) * half; out.push(`<rect x="${x - bw / 2}" y="${y - bw * 0.55}" width="${bw}" height="${bw * 0.55}" rx="${bw * 0.08}" fill="#D9DEE2" opacity="${0.55 - i * 0.08}"/><rect x="${x - bw / 2}" y="${y - bw * 0.42}" width="${bw}" height="${bw * 0.12}" fill="#C9372C" opacity=".8"/>`); } });
    out.push(`<ellipse cx="${vx}" cy="${vy}" rx="380" ry="160" fill="${c}" opacity=".45" filter="url(#blur)"/>`);
    out.push(`<g stroke="#fff" stroke-opacity=".08" stroke-width="2">${Array.from({ length: 9 }, (_, i) => `<path d="M${vx} ${vy}L${W * (0.1 + i * 0.13)} 0"/>`).join('')}</g>`);
  }
  if (kind === 'land') {
    // Landschaft: weiche Hügel, Sonne bzw. Licht, feine Linien
    out.push(`<circle cx="${W * 0.93}" cy="${H * 0.16}" r="210" fill="#F59E0B" opacity=".5" filter="url(#blur)"/><circle cx="${W * 0.93}" cy="${H * 0.16}" r="110" fill="${mixW('#F59E0B', 0.3)}" opacity=".7"/>`);
    [0.55, 0.64, 0.73, 0.84].forEach((y, i) => { const a = H * y; out.push(`<path d="M-20 ${a + 60}C${W * 0.2} ${a - 80 + i * 20} ${W * 0.45} ${a + 90} ${W * 0.7} ${a - 30}S${W * 0.95} ${a + 40} ${W + 20} ${a - 20}V${H}H-20Z" fill="${['#25343E', '#1E2B34', '#17222A', '#10181E'][i]}" opacity=".95"/>`);
      out.push(`<path d="M-20 ${a + 60}C${W * 0.2} ${a - 80 + i * 20} ${W * 0.45} ${a + 90} ${W * 0.7} ${a - 30}S${W * 0.95} ${a + 40} ${W + 20} ${a - 20}" fill="none" stroke="${i % 2 ? c : '#9FD6DE'}" stroke-opacity=".35" stroke-width="3"/>`); });
  }
  return out.join('');
}

function svgFor(key, tile, icons) {
  const c = tile.color || '#2590A0', R = rnd(key + VERSION), kind = SCENE[key] || (String(key).startsWith('own') ? 'truss' : 'truss');
  const ic = (icons && (icons[tile.icon] || icons.document)) || '', S = 640 / 24, ix = W * 0.74 - 320, iy = H * 0.38 - 320;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#121B22"/><stop offset="1" stop-color="#1F2A33"/></linearGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".55" stop-color="${mixW(c, 0.5)}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#121B22" stop-opacity=".96"/><stop offset=".42" stop-color="#121B22" stop-opacity=".78"/><stop offset=".7" stop-color="#121B22" stop-opacity="0"/></linearGradient>
    <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#121B22" stop-opacity="0"/><stop offset="1" stop-color="#121B22" stop-opacity=".75"/></linearGradient>
    <radialGradient id="g1" cx=".78" cy=".22" r=".55"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx=".98" cy=".9" r=".45"><stop offset="0" stop-color="#0EA5E9" stop-opacity=".28"/><stop offset="1" stop-color="#0EA5E9" stop-opacity="0"/></radialGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>
    <filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="iglow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#g1)"/><rect width="${W}" height="${H}" fill="url(#g2)"/>
  ${scene(kind, c, R)}
  <g transform="translate(${ix} ${iy}) scale(${S})" fill="none" stroke="${mixW(c, 0.55)}" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round" opacity=".55" filter="url(#iglow)">${ic.replace(/fill="currentColor"/g, `fill="${mixW(c, 0.55)}"`)}</g>
  <rect width="${W}" height="${H}" fill="url(#shade)"/><rect width="${W}" height="${H}" fill="url(#foot)"/>
</svg>`;
}

// JPG für eine Dokumentart (gecacht); null, wenn sharp fehlt
async function coverImage(key, tile, icons, cacheDir) {
  let sharp; try { sharp = require('sharp'); } catch (e) { return null; }
  const id = crypto.createHash('md5').update([VERSION, key, tile.icon, tile.color].join('|')).digest('hex').slice(0, 12);
  const f = path.join(cacheDir, `cover-${String(key).replace(/[^\w-]/g, '_')}-${id}.jpg`);
  if (fs.existsSync(f)) return f;
  fs.mkdirSync(cacheDir, { recursive: true });
  const buf = await sharp(Buffer.from(svgFor(key, tile, icons))).jpeg({ quality: 84, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
  fs.writeFileSync(f, buf); return f;
}
// Eigenes Bild (Upload) als Hintergrund: zugeschnitten, abgedunkelt, links dunkler für den Titel
async function customCover(src, cacheDir) {
  let sharp; try { sharp = require('sharp'); } catch (e) { return src; }
  const st = fs.statSync(src), f = path.join(cacheDir, 'own-' + path.basename(src).replace(/\.\w+$/, '') + '-' + Math.round(st.mtimeMs) + '.jpg');
  if (fs.existsSync(f)) return f;
  fs.mkdirSync(cacheDir, { recursive: true });
  const shade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#121B22" stop-opacity=".9"/><stop offset=".5" stop-color="#121B22" stop-opacity=".6"/><stop offset="1" stop-color="#121B22" stop-opacity=".25"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#121B22" stop-opacity="0"/><stop offset="1" stop-color="#121B22" stop-opacity=".7"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/><rect width="${W}" height="${H}" fill="url(#f)"/></svg>`);
  const buf = await sharp(src).rotate().resize(W, H, { fit: 'cover', position: 'attention' }).modulate({ saturation: 0.85 }).composite([{ input: shade }]).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  fs.writeFileSync(f, buf); return f;
}

module.exports = { coverImage, customCover, svgFor, SCENE, W, H };
