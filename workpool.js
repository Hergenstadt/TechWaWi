// Worker-Pool: schwere Rechenarbeit (PDF, Beschallungsraster) läuft auf allen Kernen, der Server bleibt reaktionsschnell.
const { Worker } = require('worker_threads');
const os = require('os');
const path = require('path');
const SIZE = Math.max(2, parseInt(process.env.WAWI_WORKERS, 10) || os.cpus().length);
const idle = [], queue = [], busy = new Map(); let seq = 0, total = 0;

function spawn() {
  const w = new Worker(path.join(__dirname, 'pool-worker.js'), { resourceLimits: { maxOldGenerationSizeMb: Math.max(512, Math.min(8192, Math.floor(os.totalmem() / 1048576 * 0.5 / SIZE))) } });
  total++;
  w.on('message', m => { const job = busy.get(w); busy.delete(w); if (job) (m.err ? job.rej(Object.assign(new Error(m.err), { status: m.status })) : job.res(m.res)); next(w); });
  w.on('error', e => { const job = busy.get(w); busy.delete(w); total--; if (job) job.rej(e); });
  w.on('exit', () => { const i = idle.indexOf(w); if (i >= 0) idle.splice(i, 1); const job = busy.get(w); if (job) { busy.delete(w); job.rej(new Error('Worker beendet')); } if (total < SIZE && queue.length) spawn_ready(); });
  return w;
}
function spawn_ready() { next(spawn()); }
function next(w) {
  const job = queue.shift();
  if (!job) { idle.push(w); return; }
  busy.set(w, job); w.postMessage(job.msg, job.transfer || []);
}
// call(Modul, Funktion, Argumente): Ergebnis zurück; Buffer/TypedArrays kommen als Uint8Array/…Array an
function call(mod, fn, args, transfer) {
  return new Promise((res, rej) => {
    const job = { msg: { id: ++seq, mod, fn, args }, res, rej, transfer };
    const w = idle.pop();
    if (w) { busy.set(w, job); w.postMessage(job.msg, job.transfer || []); }
    else { queue.push(job); if (total < SIZE) spawn_ready(); }
  });
}
const callBuf = async (mod, fn, args) => { const r = await call(mod, fn, args); return Buffer.from(r.buffer, r.byteOffset, r.byteLength); };
module.exports = { call, callBuf, SIZE };
