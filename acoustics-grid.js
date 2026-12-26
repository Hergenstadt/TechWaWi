// Beschallungsraster auf dem Server (läuft im Worker-Pool). Liefert alle Felder in einem Float32Array:
// [Felder 0,63..16000][Direktfelder 0,63..16000][D/R], je (j1-j0)*cols Werte.
const AC = require('./public/js/acoustics-lib.js');
exports.gridChunk = (spk, cfg, g) => {
  if (cfg && cfg.room && cfg.room.maskB64) cfg.room.mask = new Uint8Array(Buffer.from(cfg.room.maskB64, 'base64'));
  const r = AC.grid(AC.prep(spk, cfg), g), keys = [0].concat(AC.BANDS), n = r.dr.length, out = new Float32Array(n * (keys.length * 2 + 1));
  keys.forEach((k, i) => { out.set(r.fields[k], i * n); out.set(r.dfields[k], (keys.length + i) * n); });
  out.set(r.dr, keys.length * 2 * n);
  return out;
};
