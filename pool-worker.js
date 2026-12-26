const { parentPort } = require('worker_threads');
parentPort.on('message', async m => {
  try {
    const f = require(m.mod)[m.fn]; let r = await f(...m.args); if (Buffer.isBuffer(r)) r = new Uint8Array(r);
    parentPort.postMessage({ res: r }, r && r.buffer && !r.buffer.shared ? [r.buffer] : []);
  } catch (e) { parentPort.postMessage({ err: e.message || String(e), status: e.status }); }
});
