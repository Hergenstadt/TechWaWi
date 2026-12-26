/* Rechenkern im Hintergrund, damit die Oberfläche nicht hängt */
importScripts('/js/acoustics-lib.js');
onmessage = e => {
  const d = e.data;
  try {
    if (d.type === 'grid') { const r = AC.grid(AC.prep(d.spk, d.cfg), d.g); postMessage({ type: 'grid', fields: r.fields, dfields: r.dfields, dr: r.dr }); }
    else if (d.type === 'opt') { const r = AC.optimize(d.inp, (p, m) => postMessage({ type: 'prog', p, m })); postMessage({ type: 'opt', r }); }
  } catch (err) { postMessage({ type: 'err', msg: err.message || String(err) }); }
};
