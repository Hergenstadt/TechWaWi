// TechWaWi – Direktdruck auf Supvan/Katasymbol-Etikettendrucker der T50/T80-Reihe (z. B. T50M Pro), seit 3.62
// Bluetooth LE (Web Bluetooth) oder USB (WebHID) – Chrome/Edge am Mac/PC, Chrome auf Android.
// Protokoll portiert aus github.com/khromov/supvan-katasymbol-printer-web-ui (MIT) bzw. heeen/supvan-cups (MIT),
// die es aus der Katasymbol-App rekonstruiert haben. Lizenztexte: /js/vendor/supvan-LICENSE.txt
const LabelPrinter = (() => {
  // ═══ Grundlagen ═════════════════════════════════════════════════════════
  class PrinterError extends Error { constructor(msg, code = 'error') { super(msg); this.code = code; } }
  // Protokoll für die Fehlersuche („Protokoll kopieren“ im Druckfenster)
  const LOG = [];
  const hex = (u, n = 24) => Array.from(u.subarray ? u.subarray(0, n) : u.slice(0, n)).map(b => b.toString(16).padStart(2, '0')).join(' ') + (u.length > n ? ` … (${u.length} B)` : '');
  const dbg = (...a) => { LOG.push(new Date().toISOString().slice(11, 23) + ' ' + a.join(' ')); if (LOG.length > 500) LOG.shift(); };
  const sleep = (ms, signal) => new Promise((res, rej) => {
    if (signal && signal.aborted) return rej(new PrinterError('Abgebrochen', 'cancelled'));
    const t = setTimeout(res, ms);
    if (signal) signal.addEventListener('abort', () => { clearTimeout(t); rej(new PrinterError('Abgebrochen', 'cancelled')); }, { once: true });
  });
  const CMD = { BUF_FULL: 0x10, INQUIRY_STA: 0x11, CHECK_DEVICE: 0x12, START_PRINT: 0x13, STOP_PRINT: 0x14, RETURN_MAT: 0x30, NEXTFRM_BULK: 0x5c };
  const BUF_LENGTH = 4096;
  const DPMM = 8, HEAD_DOTS = 384;
  // Etiketten, die quer zum Druckkopf laufen (PaperDirection 0) bzw. um 180° gedreht gedruckt werden (offizieller Katalog)
  const PD0 = new Set('111,112,113,114,115,116,117,118,127,5301,5302,5303,5304,5305,5306,5307,5308,5309,5310,5311,5312,5349,5350,5351,5352,5353,5354,5355,5356,5357,5358,5359,5360,5361,5362,5363,5364,5365,5375,5377,5378,5385,5403,5429,5444,5445,5447,5448,5451,5452,5453,5454,5455,5456,5459,5476,5477,5478,5479,5480,5481,5482,5483,5484,5485,5486,5487,5518,5519,5520,5521,5522,5551,5556,5559,5560,5561,5562,5563,5564,5573,5574,5575,5584,5585,5586,5619,5625,5626'.split(','));
  const ROT180 = new Set('5414,5415,5349,5350,5351,5352,5353,5354,5355,5356,5357,5358,5359,5360,5476,5477,5478,5479,5480,5481,5482,5483,5484,5485,5486,5487'.split(','));

  // ═══ Raster (1 Byte je Punkt, 1 = schwarz) ═════════════════════════════
  function rotate(g, deg) {
    const { rows: h, cols: w, data } = g, out = new Uint8Array(w * h);
    if (deg === 90) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out[i * h + j] = data[(h - j - 1) * w + i]; return { rows: w, cols: h, data: out }; }
    if (deg === 180) { for (let i = 0, n = w * h; i < n; i++) out[i] = data[n - 1 - i]; return { rows: h, cols: w, data: out }; }
    if (deg === -90) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out[i * h + j] = data[j * w + (w - i - 1)]; return { rows: w, cols: h, data: out }; }
    return g;
  }
  function cropRowsCentered(g, max) {
    if (g.rows <= max) return g;
    const off = Math.floor((g.rows - max) / 2);
    return { rows: max, cols: g.cols, data: g.data.slice(off * g.cols, (off + max) * g.cols) };
  }
  function packColumns(g) {
    const bpc = Math.ceil(g.rows / 8), bytes = new Uint8Array(bpc * g.cols);
    for (let c = 0; c < g.cols; c++) for (let r = 0; r < g.rows; r++) if (g.data[r * g.cols + c]) bytes[c * bpc + (r >> 3)] |= 1 << (r & 7);
    return { bytes, bpc };
  }
  function rgbaToBitmap(rgba, width, height, threshold = 180) {
    const data = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      if (rgba[i * 4 + 3] <= threshold) continue;
      if (rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11 < threshold) data[i] = 1;
    }
    return { width, height, data };
  }

  // ═══ Druckpuffer der T50/T80-Reihe ═════════════════════════════════════
  function parseStatus(r) {
    const b = r.subarray(1, 9);
    const chain = [[b[2] & 0x08, 'Die Etikettenklappe ist offen.', 1], [b[0] & 0x10, 'Die Etikettenrolle sitzt nicht richtig.', 1], [b[0] & 0x02, 'Kein Etikett erkannt.', 1],
      [b[0] & 0x08, 'Etikett nicht erkannt.', 0], [b[0] & 0x04, 'Keine Etiketten mehr.', 1], [b[0] & 0x40, 'Akku schwach, bitte laden.', 0], [b[0] & 0x20, 'Restliche Etiketten prüfen.', 0], [b[1] & 0x08, 'Der Druckkopf ist zu heiß.', 1]];
    const hit = chain.find(c => c[0]);
    return { raw: r, bufferFull: !!(b[0] & 0x01), busy: !!(b[1] & 0x04), printing: !!(b[2] & 0x40), pagesPrinted: b[4] | (b[5] << 8),
      errors: hit && hit[2] ? [hit[1]] : [], warnings: hit && !hit[2] ? [hit[1]] : [], lowBattery: !!(b[0] & 0x40) };
  }
  function pageRegister(start, end, printEnd, density, mat) {
    let b0 = 0; if (start) b0 |= 2; if (end) b0 |= 4; if (printEnd) b0 |= 8;
    return [b0 & 0x0f, ((mat << 6) | (density << 2)) & 0xff];
  }
  function raster(page, label) {
    let g = { rows: page.height, cols: page.width, data: page.data };
    if (ROT180.has(label.id)) g = rotate(g, 180);
    g = rotate(g, -90);
    if (label.paperDirection === 0) g = rotate(g, 90);
    return cropRowsCentered(g, HEAD_DOTS);
  }
  function buildBuffers(page, label, density, printEnd) {
    const g = raster(page, label);
    const { bytes, bpc } = packColumns(g);
    const columns = g.cols, maxCols = Math.floor((BUF_LENGTH - 22) / bpc), count = Math.ceil(columns / maxCols), buffers = [];
    for (let i = 0; i < count; i++) {
      const last = i === count - 1, cols = last ? columns - maxCols * i : maxCols, buf = new Uint8Array(BUF_LENGTH);
      const reg = pageRegister(i === 0, last, last && printEnd, density, label.paperType);
      buf[2] = reg[0]; buf[3] = reg[1]; buf[4] = cols & 0xff; buf[5] = (cols >> 8) & 0xff; buf[6] = bpc & 0xff; buf[8] = 1; buf[10] = 1;
      buf.set(bytes.subarray(maxCols * i * bpc, (maxCols * i + cols) * bpc), 14);
      const len = cols * bpc + 14; let sum = 0;
      for (let j = 2; j < 14; j++) sum += buf[j];
      for (let k = 0; k < Math.floor(len / 256); k++) sum += buf[(k + 1) * 256 - 1];
      buf[0] = sum & 0xff; buf[1] = (sum >> 8) & 0xff;
      buffers.push(buf);
    }
    return buffers;
  }
  const compress = (buf) => Uint8Array.from(window.SupvanLZMA.compress(buf, 9), b => b & 0xff);
  const concat = (bufs) => { const a = new Uint8Array(BUF_LENGTH * bufs.length); bufs.forEach((b, i) => a.set(b, i * BUF_LENGTH)); return a; };
  // Bluetooth: bis zu 8 Puffer je LZMA-Strom (≤ 4096 Byte), Tempo aus dem ersten Strom
  function btChunks(buffers) {
    const chunks = []; let firstN = 0;
    for (let i = 0; i < buffers.length;) {
      let n = Math.min(8, buffers.length - i), s = compress(concat(buffers.slice(i, i + n)));
      while (s.length > BUF_LENGTH && n > 1) { n--; s = compress(concat(buffers.slice(i, i + n))); }
      if (!chunks.length) firstN = n;
      chunks.push(s); i += n;
    }
    return { chunks, speed: firstN >= buffers.length ? 51 : firstN * 6 + 3 };
  }
  // USB: kleine Seiten als ein Strom, große je Puffer
  function usbChunks(buffers) {
    const sep = buffers.map(compress);
    if (sep.reduce((n, c) => n + c.length, 0) <= 4000) { const comb = compress(concat(buffers)); if (comb.length <= BUF_LENGTH) return [comb]; }
    return sep;
  }
  function readMediaAt(at) {
    const labelId = at(16) | (at(17) << 8), gap = at(21);
    return { labelId, paperType: at(18), lengthMm: at(19), widthMm: at(20), gap: gap > 8 ? 3 : gap };
  }

  // ═══ Bluetooth LE ══════════════════════════════════════════════════════
  const BLE = { service: '0000e0ff-3c17-d293-8e48-14fe2e4da212', write: '0000ffe9-0000-1000-8000-00805f9b34fb', notify: '0000ffe1-0000-1000-8000-00805f9b34fb' };
  const sum16 = (b, from, to) => { let s = 0; for (let i = from; i < to; i++) s += b[i]; return s & 0xffff; };
  function btFrame(cmd, a = 0, b = 0) {
    const f = new Uint8Array(16);
    f.set([0x7e, 0x5a, 0x0c, 0x00, 0x10, 0x01, 0xaa, cmd & 0xff, 0, 0, 0x00, 0x01, a & 0xff, (a >> 8) & 0xff, b & 0xff, (b >> 8) & 0xff]);
    const s = sum16(f, 10, 16); f[8] = s & 0xff; f[9] = s >> 8;
    return f;
  }
  function btDataFrames(stream) {
    const count = Math.ceil(stream.length / 500), frames = [];
    for (let i = 0; i < count; i++) {
      const f = new Uint8Array(512);
      f.set([0x7e, 0x5a, 0xfc, 0x01, 0x10, 0x02, 0xaa, 0xbb]); f[10] = i & 0xff; f[11] = count & 0xff;
      f.set(stream.subarray(i * 500, Math.min(stream.length, (i + 1) * 500)), 12);
      const s = sum16(f, 10, 512); f[8] = s & 0xff; f[9] = s >> 8;
      frames.push(f);
    }
    return frames;
  }
  class BleLink {
    static async request() {
      try { return await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'T0' }], optionalServices: [BLE.service, 0xffe0, 0xfee7, 0xff00] }); }
      catch (e) { dbg('requestDevice:', e.name, e.message); if (e.name === 'NotFoundError' && !/globally disabled|adapter/i.test(e.message)) e.cancelled = true; throw e; }
    }
    static async open(device) {
      dbg('Gerät', device.name || '?', device.id ? '' : '');
      const server = await device.gatt.connect(); dbg('GATT verbunden');
      let svc;
      try { svc = await server.getPrimaryService(BLE.service); }
      catch (e) {
        let found = '';
        try { found = (await server.getPrimaryServices()).map(x => x.uuid).join(', '); } catch (e2) { /* nicht freigegeben */ }
        dbg('Dienst fehlt:', e.message, '| gefunden:', found || '–');
        try { server.disconnect(); } catch (e3) {}
        throw new PrinterError('Der Drucker meldet über Bluetooth nicht den erwarteten Druckdienst' + (found ? ' (gefunden: ' + found + ')' : '') + '. Bitte „Protokoll kopieren“ und an den Entwickler senden – oder per USB-Kabel drucken.', 'service');
      }
      dbg('Dienst gefunden');
      let w, n;
      try { w = await svc.getCharacteristic(BLE.write); n = await svc.getCharacteristic(BLE.notify); }
      catch (e) {
        let cs = ''; try { cs = (await svc.getCharacteristics()).map(c => c.uuid.slice(4, 8) + '[' + Object.keys(c.properties).filter(k => c.properties[k]).join('/') + ']').join(', '); } catch (e2) {}
        dbg('Merkmal fehlt:', e.message, '| vorhanden:', cs || '–');
        try { server.disconnect(); } catch (e3) {}
        throw new PrinterError('Der Drucker hat nicht die erwarteten Bluetooth-Kanäle' + (cs ? ' (vorhanden: ' + cs + ')' : '') + '. Bitte „Protokoll kopieren“ und an den Entwickler senden – oder per USB-Kabel drucken.', 'service');
      }
      dbg('Merkmale: write props', JSON.stringify(w.properties), 'notify props', JSON.stringify(n.properties));
      await n.startNotifications(); dbg('Benachrichtigungen an');
      return new BleLink(device, w, n);
    }
    constructor(device, w, n) {
      this.device = device; this.w = w; this.n = n; this.listeners = new Set();
      this.noResp = !w.properties.write && w.properties.writeWithoutResponse;
      this.onNotify = (e) => { const v = e.target.value; if (!v) return; const c = new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); dbg('◀', hex(c)); this.listeners.forEach(l => l(c)); };
      n.addEventListener('characteristicvaluechanged', this.onNotify);
    }
    async write(data) { dbg('▶', hex(data)); for (let o = 0; o < data.length; o += 128) { const p = data.slice(o, o + 128); if (this.noResp) await this.w.writeValueWithoutResponse(p); else await this.w.writeValueWithResponse(p); } }
    onData(l) { this.listeners.add(l); return () => this.listeners.delete(l); }
    async close() { this.listeners.clear(); this.n.removeEventListener('characteristicvaluechanged', this.onNotify); await this.n.stopNotifications().catch(() => {}); if (this.device.gatt.connected) this.device.gatt.disconnect(); }
  }
  // Antworten sind „7E 5A“-Rahmen (Länge u16 LE an [2..3] + 4), zugeordnet über das zurückgesendete Kommando an [7]
  class FrameChannel {
    constructor(link) { this.link = link; this.pending = new Uint8Array(0); this.frames = []; this.wake = null; this.queue = Promise.resolve(); this.timeout = 4000; link.onData(c => this.receive(c)); }
    receive(chunk) {
      const buf = new Uint8Array(this.pending.length + chunk.length); buf.set(this.pending); buf.set(chunk, this.pending.length);
      let i = 0;
      for (;;) {
        while (i + 1 < buf.length && !(buf[i] === 0x7e && buf[i + 1] === 0x5a)) i++;
        if (i + 4 > buf.length) break;
        const total = (buf[i + 2] | (buf[i + 3] << 8)) + 4;
        if (total < 8 || total > 2048) { i++; continue; }
        if (i + total > buf.length) break;
        this.frames.push(buf.slice(i, i + total)); i += total;
      }
      this.pending = buf.slice(i);
      if (this.wake) this.wake();
    }
    clear() { this.frames = []; this.pending = new Uint8Array(0); }
    async next(match, ms) {
      const end = Date.now() + ms;
      for (;;) {
        while (this.frames.length) { const f = this.frames.shift(); if (match(f)) return f; }
        const left = end - Date.now(); if (left <= 0) return null;
        await new Promise(r => { const t = setTimeout(() => { this.wake = null; r(); }, left); this.wake = () => { clearTimeout(t); this.wake = null; r(); }; });
      }
    }
    serial(run) { const p = this.queue.then(run, run); this.queue = p.catch(() => {}); return p; }
    command(cmd, a = 0, b = 0, ms = this.timeout, retry = true) {
      return this.serial(async () => {
        for (let k = 0; k < (retry ? 2 : 1); k++) {
          this.clear(); await this.link.write(btFrame(cmd, a, b)); await sleep(10);
          const r = await this.next(f => f[7] === cmd, ms); if (r) return r;
        }
        dbg('Keine Antwort auf Kommando', '0x' + cmd.toString(16)); throw new PrinterError('Der Drucker antwortet nicht über Bluetooth. Ist er an, in der Nähe und nicht mit der Katasymbol-App verbunden?', 'timeout');
      });
    }
    sendChunk(stream, signal) {
      return this.serial(async () => {
        const frames = btDataFrames(stream);
        this.clear(); await this.link.write(btFrame(CMD.NEXTFRM_BULK, 512, frames.length)); await sleep(10);
        await this.next(f => f[7] === CMD.NEXTFRM_BULK, this.timeout);
        for (const f of frames) {
          if (signal && signal.aborted) throw new PrinterError('Abgebrochen', 'cancelled');
          this.clear();
          for (let o = 0; o < f.length; o += 128) { await this.link.write(f.subarray(o, o + 128)); await sleep(10); }
        }
      });
    }
  }
  const asUsbReport = (f) => { const r = new Uint8Array(64); r.set(f.subarray(14, 22), 1); return r; };
  class BtDriver {
    constructor(link) { this.link = link; this.ch = new FrameChannel(link); this.kind = 'Bluetooth'; }
    async status() {
      const f = await this.ch.command(CMD.INQUIRY_STA); const s = parseStatus(asUsbReport(f));
      if (f.length >= 26) { const v = (f[24] | (f[25] << 8)) / 1000; if (v > 0) s.battery = [3.7, 3.8, 3.9, 3.95].filter(x => v > x).length; }
      return s;
    }
    async handshake() {
      let last;
      for (let i = 0; i < 6; i++) { try { return parseStatus(asUsbReport(await this.ch.command(CMD.INQUIRY_STA, 0, 0, 1500, false))); } catch (e) { last = e; await sleep(300); } }
      throw last;
    }
    async media() { const f = await this.ch.command(CMD.RETURN_MAT, 0, 0, undefined, false); return readMediaAt(o => f[o + 21] || 0); }
    printable(s) {
      const b = s.raw.subarray(1, 9);
      const e = (b[1] & 0x08) ? 'Der Druckkopf ist zu heiß.' : (b[2] & 0x08) ? 'Die Etikettenklappe ist offen.' : (b[0] & 0x10) ? 'Die Etikettenrolle sitzt nicht richtig.' : (b[0] & 0x20) ? 'Restliche Etiketten prüfen.' : (b[0] & 0x02) ? 'Kein Etikett erkannt.' : (b[0] & 0x08) ? 'Etikett nicht erkannt – bitte Original-Etiketten mit Chip verwenden.' : (b[0] & 0x04) ? 'Keine Etiketten mehr.' : null;
      if (e) throw new PrinterError(e, 'device');
    }
    async print(pages, label, { density, copies, signal, progress }) {
      const total = pages.length * copies, seq = [];
      for (let c = 0; c < copies; c++) for (let p = 0; p < pages.length; p++) seq.push(btChunks(buildBuffers(pages[p], label, density, c === copies - 1 && p === pages.length - 1)));
      dbg('Druck:', pages.length, 'Etikett(en) ×', copies, '· Stärke', density);
      progress('Drucker wird geprüft …');
      await this.ch.command(CMD.CHECK_DEVICE);
      let s;
      for (let t = 0; ; t++) { await sleep(100, signal); s = await this.status(); if (s.printing) throw new PrinterError('Der Drucker druckt gerade – bitte kurz warten.', 'busy'); if (!s.busy) break; if (t >= 60) throw new PrinterError('Der Drucker bleibt beschäftigt.', 'timeout'); }
      this.printable(s);
      await this.ch.command(CMD.START_PRINT, 0);
      try {
        for (let t = 0; ; t++) { await sleep(100, signal); s = await this.status(); this.printable(s); if (s.printing) break; if (t >= 60) throw new PrinterError('Der Drucker startet nicht.', 'timeout'); }
        for (let p = 0; p < seq.length; p++) {
          progress(`Sende Etikett ${p + 1} von ${total} …`);
          for (const chunk of seq[p].chunks) {
            for (;;) { s = await this.status(); this.printable(s); if (!s.printing && !s.busy && !s.lowBattery) throw new PrinterError('Der Druck wurde am Gerät abgebrochen.', 'stopped'); if (!s.bufferFull) break; await sleep(20, signal); }
            await this.ch.sendChunk(chunk, signal); await sleep(20, signal);
            await this.ch.command(CMD.BUF_FULL, chunk.length, seq[p].speed);
          }
        }
        progress('Druckt …');
        for (let t = 0; t < 1200; t++) { await sleep(100, signal); s = await this.status(); this.printable(s); if (!s.printing && !s.busy) break; }
      } catch (e) { await this.stop().catch(() => {}); throw e; }
    }
    async stop() { let s = await this.status(); if (!s.printing) return; await this.ch.command(CMD.STOP_PRINT); for (let i = 0; i < 50 && s.printing; i++) { await sleep(20); s = await this.status(); } }
    close() { return this.link.close(); }
  }

  // ═══ USB (WebHID, 64-Byte-Berichte, „C0 40“-Rahmen) ═════════════════════
  function vendorCmd(command, value = 0, extra) {
    const d = new Uint8Array(64);
    d.set([0xc0, 0x40, (value >> 8) & 0xff, value & 0xff, command & 0xff, 0x00, 0x08, 0x00]);
    if (extra !== undefined) { d[8] = (extra >> 8) & 0xff; d[9] = extra & 0xff; }
    return d;
  }
  class UsbDriver {
    static async request() {
      const list = await navigator.hid.requestDevice({ filters: [{ vendorId: 0x1820, usagePage: 0xff00 }, { vendorId: 0x1820 }] });
      return list.find(d => d.collections.some(c => c.usagePage === 0xff00)) || list[0];
    }
    constructor(dev) {
      this.dev = dev; this.kind = 'USB'; this.waiter = null; this.queue = Promise.resolve(); this.drain = false;
      this.onReport = (e) => { const d = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength).slice(); const w = this.waiter; this.waiter = null; if (w) w(d); };
      dev.addEventListener('inputreport', this.onReport);
    }
    request(reports, ms = 5000) {
      const run = async () => {
        if (this.drain) { this.drain = false; await sleep(300); }
        let timer;
        const resp = new Promise((res, rej) => { timer = setTimeout(() => { this.waiter = null; this.drain = true; rej(new PrinterError('Der Drucker antwortet nicht über USB.', 'timeout')); }, ms); this.waiter = (d) => { clearTimeout(timer); res(d); }; });
        try { for (const r of reports) await this.dev.sendReport(0, r); } catch (e) { clearTimeout(timer); this.waiter = null; resp.catch(() => {}); throw e; }
        return resp;
      };
      const p = this.queue.then(run, run); this.queue = p.catch(() => {}); return p;
    }
    cmd(c, v = 0, x) { return this.request([vendorCmd(c, v, x)]); }
    async status() { return parseStatus(await this.cmd(CMD.INQUIRY_STA)); }
    async handshake() { return this.status(); }
    async media() { const r = await this.cmd(CMD.RETURN_MAT); return readMediaAt(o => r[o] || 0); }
    ok(s) { if (s.errors.length) throw new PrinterError(s.errors.join(' '), 'device'); }
    async print(pages, label, { density, copies, signal, progress }) {
      const total = pages.length * copies, seq = [];
      for (let c = 0; c < copies; c++) for (let p = 0; p < pages.length; p++) seq.push(usbChunks(buildBuffers(pages[p], label, density, c === copies - 1 && p === pages.length - 1)));
      progress('Drucker wird geprüft …');
      await this.cmd(CMD.CHECK_DEVICE);
      let s;
      for (let t = 20; ; t--) { await sleep(500, signal); s = await this.status(); if (!s.busy) break; if (t <= 0) throw new PrinterError('Der Drucker bleibt beschäftigt.', 'timeout'); }
      this.ok(s);
      if (s.printing) throw new PrinterError('Der Drucker druckt gerade – bitte kurz warten.', 'busy');
      await this.cmd(CMD.START_PRINT, 1);
      try {
        for (let p = 0; p < seq.length; p++) {
          const chunks = seq[p], speed = chunks.length > 1 ? 20 : 60;
          progress(`Sende Etikett ${p + 1} von ${total} …`);
          if (p > 0) for (;;) { s = await this.status(); this.ok(s); if (!s.bufferFull) break; if (!s.printing) throw new PrinterError('Der Druck wurde am Gerät abgebrochen.', 'stopped'); await sleep(50, signal); }
          for (const chunk of chunks) {
            for (let t = 400; ; t--) { s = await this.status(); this.ok(s); if (!s.bufferFull) break; if (t <= 0) throw new PrinterError('Der Druckerpuffer bleibt voll.', 'timeout'); await sleep(20, signal); }
            await this.cmd(CMD.NEXTFRM_BULK, chunk.length); await sleep(100, signal);
            const reps = []; for (let i = 0; i < chunk.length; i += 64) { const r = new Uint8Array(64); r.set(chunk.subarray(i, i + 64)); reps.push(r); }
            await this.request(reps, 10000); await sleep(100, signal);
            await this.cmd(CMD.BUF_FULL, chunk.length, speed); await sleep(100, signal);
          }
        }
        progress('Druckt …');
        for (let t = 0; t < 240; t++) { s = await this.status(); this.ok(s); if (!s.printing) break; await sleep(500, signal); }
      } catch (e) { await this.stop().catch(() => {}); throw e; }
    }
    async stop() { let s = await this.status(); if (!s.printing) return; await this.cmd(CMD.STOP_PRINT); for (let i = 0; i < 20 && s.printing; i++) { await sleep(200); s = await this.status(); } }
    async close() { this.dev.removeEventListener('inputreport', this.onReport); if (this.dev.opened) await this.dev.close(); }
  }

  // ═══ Verbindung (bleibt bestehen, solange die Seite offen ist) ══════════
  const st = { driver: null, name: '', media: null, battery: null, busy: false };
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const support = () => ({ ble: !!navigator.bluetooth, usb: !!navigator.hid });
  function friendly(e) {
    const m = String((e && e.message) || e || '');
    if (e && e.cancelled) return null; // Auswahl abgebrochen
    dbg('Fehler:', (e && e.name) || '', m);
    if (/User cancelled|chooser/i.test(m)) return null;
    if (e instanceof PrinterError) return m;
    if (/Unsupported device/i.test(m)) return 'Der Mac hat den Drucker als Tastatur gekoppelt und blockiert ihn dadurch für den Browser. Lösung: Systemeinstellungen → Bluetooth → Drucker (T0…) → ⓘ → „Dieses Gerät ignorieren“ bzw. „Entfernen“. Drucker aus- und einschalten, dann hier erneut „Bluetooth verbinden“ (ohne Kopplung im System).';
    if (/globally disabled|Bluetooth adapter/i.test(m)) return 'Chrome darf Bluetooth hier nicht nutzen. Prüfe am Mac: Systemeinstellungen → Datenschutz & Sicherheit → Bluetooth → Google Chrome einschalten (danach Chrome ganz beenden und neu starten), und dass Bluetooth am Mac an ist. Bei einem Firmen-Mac kann Bluetooth im Browser gesperrt sein – dann hilft das USB-Kabel.';
    if (/GATT|NetworkError|disconnected|Connection failed/i.test(m)) return 'Bluetooth-Verbindung fehlgeschlagen. Ist der Drucker an, in der Nähe und nicht schon mit dem Handy/der Katasymbol-App verbunden?';
    if (/Failed to open|access denied/i.test(m)) return 'Der Drucker ist belegt. Schließe die Katasymbol-App und andere Tabs mit TechWaWi.';
    return m || 'Unbekannter Fehler';
  }
  async function attach(driver, name) {
    dbg('Handshake …');
    try { await driver.handshake(); dbg('Handshake ok'); } catch (e) { await driver.close().catch(() => {}); throw e; }
    st.driver = driver; st.name = name;
    await refresh();
  }
  async function refresh() {
    if (!st.driver) return;
    try { st.media = await st.driver.media(); } catch (e) { st.media = null; }
    try { const s = await st.driver.status(); st.battery = s.battery ?? null; st.warn = (s.errors[0] || s.warnings[0] || ''); } catch (e) {}
  }
  async function connectBle() {
    const device = await BleLink.request();
    const link = await BleLink.open(device);
    device.addEventListener('gattserverdisconnected', () => { if (st.driver && st.driver.link === link) { st.driver = null; st.media = null; render && render(); } });
    await attach(new BtDriver(link), device.name || 'Katasymbol');
    LS('wawi_lp_link', 'ble');
  }
  async function openUsb(dev) {
    if (!dev.opened) await dev.open();
    await attach(new UsbDriver(dev), dev.productName || 'Katasymbol USB');
    LS('wawi_lp_link', 'usb');
  }
  async function connectUsb() { const dev = await UsbDriver.request(); if (!dev) throw new PrinterError('Kein Drucker gewählt.'); await openUsb(dev); }
  // Bereits freigegebene Drucker ohne Auswahlfenster wieder verbinden (USB zuverlässig, Bluetooth wo der Browser es erlaubt)
  async function autoConnect() {
    if (st.driver) return;
    try {
      if (navigator.hid) { const d = (await navigator.hid.getDevices()).find(x => x.vendorId === 0x1820 && x.collections.some(c => c.usagePage === 0xff00)); if (d) return await openUsb(d); }
      if (navigator.bluetooth && navigator.bluetooth.getDevices && LS('wawi_lp_link') === 'ble') {
        const d = (await navigator.bluetooth.getDevices()).find(x => (x.name || '').startsWith('T0'));
        if (d) { const link = await Promise.race([BleLink.open(d), sleep(6000).then(() => { throw new Error('timeout'); })]); await attach(new BtDriver(link), d.name); }
      }
    } catch (e) { /* still – dann eben per Knopf */ }
  }
  async function disconnect() { const d = st.driver; st.driver = null; st.media = null; if (d) await d.close().catch(() => {}); }

  // ═══ Etikett gestalten ═════════════════════════════════════════════════
  const qrCache = {};
  async function qrMatrix(code) {
    if (!qrCache[code]) qrCache[code] = await api.get('/api/qr/' + encodeURIComponent(code) + '/matrix');
    return qrCache[code];
  }
  // Etikettenmaß: vom Drucker gemeldet (RFID) oder von Hand gewählt; Standard 30 × 20 mm (T53008/T53108)
  let cableMode = false; // Kabel-Etikett: eigene Größenwahl (Standard 42 × 30 mm), gemerkt getrennt von Artikel-Etiketten
  // Logo für Kabel-Etiketten: vom Server geladen, 90°-Schritte
  let logo = null; // { img, rot, pos: { s, x, y } }
  let cgeom = null; // Geometrie des zuletzt gezeichneten Kabel-Etiketts (für Ziehen in der Vorschau)
  const LOGO_POS0 = { s: 1, x: 0, y: 0 };
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Bild konnte nicht gelesen werden.')); i.src = src; });
  async function loadLogo() {
    logo = null;
    try { const r = await api.get('/api/cables/logo'); if (r && r.data) logo = { rot: r.rot || 0, pos: r.pos || { s: 1, x: 0, y: 0 }, img: await loadImg(r.data) }; } catch (e) {}
  }
  function labelSpec() {
    const pick = cableMode ? (LS('wawi_cb_size') || '42x30') : (LS('wawi_lp_size') || 'auto'), m = st.media;
    if (pick === 'auto' && m && m.lengthMm && m.widthMm) {
      const id = String(m.labelId || '');
      return { id, lengthMm: m.lengthMm, widthMm: m.widthMm, paperType: m.paperType || 1, paperDirection: PD0.has(id) ? 0 : 1, detected: true };
    }
    const [l, w] = (pick === 'auto' ? '30x20' : pick).split('x').map(Number);
    return { id: '', lengthMm: l, widthMm: w, paperType: 1, paperDirection: 1, detected: false };
  }
  function wrap(ctx, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean), lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) { cur = t; continue; }
      if (cur) lines.push(cur);
      cur = w;
      while (ctx.measureText(cur).width > maxW && cur.length > 1) { let k = cur.length - 1; while (k > 1 && ctx.measureText(cur.slice(0, k)).width > maxW) k--; lines.push(cur.slice(0, k)); cur = cur.slice(k); lines.broke = true; }
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines.cut = true; lines.length = maxLines; let l = lines[maxLines - 1]; while (l.length > 1 && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1); lines[maxLines - 1] = l + '…'; }
    return lines;
  }
  const FONT = '-apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';
  // Darstellungsoptionen (werden im Browser gemerkt)
  const WEIGHTS = { thin: [400, 500, 400], normal: [700, 800, 600], bold: [900, 900, 800] };
  const QRFRAC = { s: 0.45, l: 0.63 };
  function readOpts() {
    const text = ['0', 'none'].includes(LS('wawi_lp_text')) ? 'none' : 'all';
    const w = LS('wawi_lp_weight'), q = LS('wawi_lp_qr'), o = LS('wawi_lp_orient');
    return { text, weight: WEIGHTS[w] ? w : 'normal', qr: QRFRAC[q] ? q : 'l', orient: ['land', 'port'].includes(o) ? o : 'auto' , code: false, invert: LS('wawi_lp_invert') === '1' };
  }
  // Kabel-Etikett (selbstlaminierend): Der weiße Teil liegt an einem Ende, die Schrift läuft entlang der kurzen Seite (also entlang des Kabels)
  const clampN = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  // Text-Lage der Kabel-Etiketten: Größe, Versatz (Anteil der Etikettmaße), Drehung in 90°-Schritten. Standard: längs zum Kabel.
  const TXT0 = { s: 1, x: 0, y: 0, rot: -90 };
  let txt = { ...TXT0 };
  function loadTxt() {
    try { const j = JSON.parse(LS('wawi_cb_txt') || '{}'); txt = { s: clampN(j.s, 0.4, 1.6, 1), x: clampN(j.x, -0.5, 0.5, 0), y: clampN(j.y, -0.5, 0.5, 0), rot: [-90, 0, 90, 180].includes(j.rot) ? j.rot : -90 }; }
    catch (e) { txt = { ...TXT0 }; }
  }
  function renderCable(lbl, spec) {
    const PW = Math.round(spec.lengthMm * DPMM), PH = Math.round(spec.widthMm * DPMM);
    const wMm = Math.max(8, Math.min(spec.lengthMm, parseFloat(LS('wawi_cb_white')) || 21)), WW = Math.round(wMm * DPMM);
    const right = LS('wawi_cb_side') === 'right';
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH); c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const lines = (lbl.lines || []).filter(Boolean);
    const rx = right ? 0 : WW, rw = PW - WW, pad = 1.2 * DPMM;
    cgeom = { PW, PH, rw, pad, text: null, logo: null };
    // Logo in den freien Teil, Drehung in 90°-Schritten, Graustufen mit mehr Kontrast
    if (logo && logo.img) {
      const nw = logo.img.naturalWidth, nh = logo.img.naturalHeight;
      const quer = logo.rot % 180 !== 0, bw = rw - 2 * pad, bh = PH - 2 * pad;
      const P = logo.pos || { s: 1, x: 0, y: 0 };
      const sc = (quer ? Math.min(bw / nh, bh / nw) : Math.min(bw / nw, bh / nh)) * P.s;
      const lcx = rx + rw / 2 + P.x * Math.max(0, rw / 2 - pad), lcy = PH / 2 + P.y * Math.max(0, PH / 2 - pad);
      cgeom.logo = { cx: lcx, cy: lcy, w: (quer ? nh : nw) * sc, h: (quer ? nw : nh) * sc };
      c.save(); c.filter = 'grayscale(1) contrast(1.3)'; c.translate(lcx, lcy); c.rotate(logo.rot * Math.PI / 180);
      c.drawImage(logo.img, -nw * sc / 2, -nh * sc / 2, nw * sc, nh * sc); c.restore();
    }
    const vert = txt.rot === -90 || txt.rot === 90;
    const maxW = vert ? PH - 3 * DPMM : WW - 2 * DPMM, maxH = vert ? WW - 2 * DPMM : PH - 2 * DPMM;
    let fs = Math.floor(maxH / Math.max(1, lines.length) * 0.84);
    const font = (f) => `800 ${f}px ${FONT}`;
    c.font = font(fs); while (fs > 8 && Math.max(0, ...lines.map(t => c.measureText(t).width)) > maxW) { fs--; c.font = font(fs); }
    fs = Math.max(6, Math.round(fs * txt.s)); c.font = font(fs);
    const lh = fs * 1.08, tw = Math.max(0, ...lines.map(t => c.measureText(t).width)), th = lines.length * lh;
    const tcx = (right ? PW - WW / 2 : WW / 2) + txt.x * PW, tcy = PH / 2 + txt.y * PH;
    cgeom.text = { cx: tcx, cy: tcy, w: vert ? th : tw, h: vert ? tw : th };
    c.save(); c.translate(tcx, tcy); c.rotate(txt.rot * Math.PI / 180);
    lines.forEach((t, i) => c.fillText(t, 0, (i - (lines.length - 1) / 2) * lh));
    c.restore();
    return rgbaToBitmap(c.getImageData(0, 0, PW, PH).data, PW, PH);
  }
  async function renderLabel(lbl, spec, o) {
    if (lbl.lines) return renderCable(lbl, spec);
    o = o || readOpts();
    const PW = Math.round(spec.lengthMm * DPMM), PH = Math.round(spec.widthMm * DPMM);
    // Ausrichtung: gezeichnet wird auf einer „logischen“ Fläche, bei Bedarf um 90° auf das echte Etikett gedreht
    const longS = Math.max(PW, PH), shortS = Math.min(PW, PH);
    const W = o.orient === 'land' ? longS : o.orient === 'port' ? shortS : PW, H = o.orient === 'land' ? shortS : o.orient === 'port' ? longS : PH;
    const rot = W !== PW;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#000';
    const pad = 12, gap = 8, land = W >= H;
    const wt = WEIGHTS[o.weight];
    const showName = o.text === 'all' || o.text === 'name' || (o.text === 'nr' && !lbl.nr);
    const showNr = (o.text === 'all' || o.text === 'nr') && !!lbl.nr;
    const showSub = o.text === 'all' && !!lbl.sub;
    const withText = o.text !== 'none' && (showName || showNr || showSub);
    const q = await qrMatrix(lbl.code);
    const codeH = o.code ? 12 : 0, codeB = codeH ? codeH + 2 : 0;
    const frac = QRFRAC[o.qr];
    const qrBox = land
      ? Math.min(H - 2 * pad - codeB, withText ? W * frac : W - 2 * pad)
      : Math.min(W - 2 * pad, withText ? H * frac - codeB : H - 2 * pad - codeB);
    const ms = Math.max(1, Math.floor(qrBox / (q.size + 2))), qs = ms * (q.size + 2);
    const qx = withText && land ? pad : Math.round((W - qs) / 2);
    const qy = withText && !land ? pad : Math.round((H - qs - codeB) / 2);
    for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) if (q.data.charCodeAt(r * q.size + c) === 49) ctx.fillRect(qx + (c + 1) * ms, qy + (r + 1) * ms, ms, ms);
    if (codeH) {
      const MONO = 'ui-monospace, Menlo, Consolas, monospace';
      let fs = 12; ctx.font = `700 ${fs}px ${MONO}`;
      while (fs > 8 && ctx.measureText(lbl.code).width > qs) { fs--; ctx.font = `700 ${fs}px ${MONO}`; }
      let t = String(lbl.code); while (t.length > 3 && ctx.measureText(t).width > qs) t = t.slice(0, -2) + '…';
      ctx.textBaseline = 'top'; ctx.textAlign = 'center'; ctx.fillText(t, qx + qs / 2, qy + qs); ctx.textAlign = 'left';
    }
    if (withText) {
      const tx = land ? qx + qs + gap : pad, ty = land ? pad : qy + qs + codeB + 4, tw = land ? W - tx - pad : W - 2 * pad, th = land ? H - 2 * pad : H - ty - pad;
      ctx.textBaseline = 'top';
      const subH = showSub ? 13 : 0;
      const fit = (t, weight, max, min) => { let f = max; ctx.font = `${weight} ${f}px ${FONT}`; while (f > min && ctx.measureText(t).width > tw) { f--; ctx.font = `${weight} ${f}px ${FONT}`; } return f; };
      let nrH = 0;
      if (showNr) nrH = showName ? Math.min(34, Math.max(20, Math.round(th * 0.34))) : Math.min(th - (subH ? subH + 3 : 0), 64);
      if (showNr && !showName) nrH = fit(lbl.nr, wt[1], nrH, 14);
      const nameSpace = th - (nrH ? nrH + 4 : 0) - (subH ? subH + 3 : 0);
      let fs = 20, lines = [];
      if (showName) {
        for (; fs >= 13; fs--) { ctx.font = `${wt[0]} ${fs}px ${FONT}`; const maxL = Math.max(1, Math.floor(nameSpace / (fs * 1.12))); lines = wrap(ctx, lbl.title, tw, maxL); if (lines.length * fs * 1.12 <= nameSpace && !lines.cut && !lines.broke) break; }
        ctx.font = `${wt[0]} ${fs}px ${FONT}`;
      }
      const block = lines.length * fs * 1.12 + (nrH ? nrH + (showName ? 4 : 0) : 0) + (subH ? subH + 3 : 0);
      let y = land ? ty + Math.max(0, Math.round((th - block) / 2)) : ty;
      if (showName) { ctx.font = `${wt[0]} ${fs}px ${FONT}`; lines.forEach(l => { ctx.fillText(l, tx, y); y += fs * 1.12; }); }
      if (nrH) { ctx.font = `${wt[1]} ${nrH}px ${FONT}`; let t = lbl.nr; while (t.length > 1 && ctx.measureText(t).width > tw) t = t.slice(0, -1); ctx.fillText(t, tx, y + (showName ? 4 : 0)); y += nrH + (showName ? 4 : 0); }
      if (subH) { ctx.font = `${wt[2]} ${subH}px ${FONT}`; let t = lbl.sub; while (t.length > 1 && ctx.measureText(t).width > tw) t = t.slice(0, -1); ctx.fillText(t, tx, y + 3); }
    }
    if (o.invert) { // Schwarzes Etikett: alles außer dem QR-Feld (inklusive Ruhezone) wird invertiert, der Code bleibt normal lesbar
      ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillRect(qx, qy, qs, qs); ctx.globalCompositeOperation = 'source-over';
    }
    let out = cv;
    if (rot) {
      out = document.createElement('canvas'); out.width = PW; out.height = PH;
      const c2 = out.getContext('2d'); c2.fillStyle = '#fff'; c2.fillRect(0, 0, PW, PH);
      c2.translate(PW, 0); c2.rotate(Math.PI / 2); c2.drawImage(cv, 0, 0);
    }
    return rgbaToBitmap(out.getContext('2d').getImageData(0, 0, PW, PH).data, PW, PH);
  }
  // Vorschau: genau die Punkte, die gedruckt werden
  function bitmapCanvas(bm, scale) {
    const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(bm.width, bm.height);
    for (let i = 0; i < bm.data.length; i++) { const v = bm.data[i] ? 20 : 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    if (scale) { cv.style.width = bm.width * scale + 'px'; cv.style.height = bm.height * scale + 'px'; }
    return cv;
  }
  function loadLzma() {
    if (window.SupvanLZMA) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/js/vendor/supvan-lzma.js'; s.onload = res; s.onerror = () => rej(new PrinterError('Druckmodul konnte nicht geladen werden.')); document.head.appendChild(s); });
  }

  // ═══ Druckfenster ══════════════════════════════════════════════════════
  let render = null;
  async function open(labels, opts = {}) {
    labels = (labels || []).filter(l => l && l.code);
    if (!labels.length) return;
    const cable = opts.cable || null; cableMode = !!cable;
    if (cable) await loadLogo();
    const sup = support();
    const { m, close } = overlayModal(`
      <div class="modal-header"><div><div class="modal-title">${cable ? 'Kabel-Etiketten drucken' : labels.length === 1 ? 'Etikett drucken' : labels.length + ' Etiketten drucken'}</div><div class="lp-sub">Katasymbol / Supvan T50-Reihe · direkt aus TechWaWi</div></div><button class="modal-close" aria-label="Schließen" data-close>×</button></div>
      <div class="lp-printer" id="lp-printer"></div>
      <div class="lp-preview" id="lp-preview" aria-label="Vorschau"></div>
      ${cable ? `<div class="lp-cbx">
        <div class="lp-cbx-hint">Logo und Text lassen sich in der Vorschau verschieben.</div>
        <div class="lp-cbx-row">
          <label class="form-group"><span class="form-label">Text</span><input class="form-input" id="lp-cb-pre" autocomplete="off" /></label>
          <label class="form-group"><span class="form-label">Längen (mehrere mit Komma)</span><input class="form-input" id="lp-cb-len" placeholder="z. B. 5, 10, 20" autocomplete="off" /></label>
        </div>
        <div class="lp-tools">
          <div class="lp-tool"><span class="lp-tool-n">Text</span><span class="lp-seg"><button type="button" class="btn btn-secondary btn-sm" id="lp-t-minus" aria-label="Text kleiner">A−</button><button type="button" class="btn btn-secondary btn-sm" id="lp-t-plus" aria-label="Text größer">A+</button><button type="button" class="btn btn-secondary btn-sm" id="lp-t-rot">${icon('refresh')} 90°</button></span></div>
          <div class="lp-tool"><span class="lp-tool-n">Logo</span><span class="lp-logo-prev" id="lp-logo-prev"></span><span class="lp-seg"><button type="button" class="btn btn-secondary btn-sm" id="lp-logo-up">Hochladen</button><button type="button" class="btn btn-secondary btn-sm" id="lp-logo-minus" aria-label="Logo kleiner">−</button><button type="button" class="btn btn-secondary btn-sm" id="lp-logo-plus" aria-label="Logo größer">+</button><button type="button" class="btn btn-secondary btn-sm" id="lp-logo-rot">${icon('refresh')} 90°</button><button type="button" class="btn btn-ghost btn-sm" id="lp-logo-del">Entfernen</button></span><input type="file" accept="image/png,image/jpeg,image/webp" id="lp-logo-file" hidden /></div>
          <div><button type="button" class="btn btn-ghost btn-sm" id="lp-lay-reset">Anordnung zurücksetzen</button></div>
        </div>
        <details class="lp-more-d"><summary>Etikett und Druck</summary><div class="lp-opts"><label class="form-group"><span class="form-label">Etikett</span><select class="form-select" id="lp-size"><option value="auto">Automatisch</option><option value="30x20">30 × 20 mm (quer)</option><option value="20x30">20 × 30 mm (hoch)</option><option value="40x30">40 × 30 mm</option><option value="50x30">50 × 30 mm</option><option value="42x30">42 × 30 mm (Kabel)</option></select></label> <label class="form-group"><span class="form-label">Kopien je Etikett</span><input class="form-input" type="number" id="lp-copies" min="1" max="20" value="1" inputmode="numeric" /></label> <label class="form-group"><span class="form-label">Druckstärke</span><select class="form-select" id="lp-density">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<option value="${d}">${d}${d === 4 ? ' (Standard)' : d === 1 ? ' (hell)' : d === 9 ? ' (dunkel)' : ''}</option>`).join('')}</select></label> <label class="form-group"><span class="form-label">Weißer Teil (mm)</span><input class="form-input" type="number" min="8" max="42" id="lp-cb-white" inputmode="numeric" /></label><label class="form-group"><span class="form-label">Weiß liegt</span><select class="form-select" id="lp-cb-side"><option value="left">Am Anfang</option><option value="right">Am Ende</option></select></label></div></details>
      </div>` : `<div class="lp-opts">
        <label class="form-group"><span class="form-label">Etikett</span><select class="form-select" id="lp-size"><option value="auto">Automatisch</option><option value="30x20">30 × 20 mm (quer)</option><option value="20x30">20 × 30 mm (hoch)</option><option value="40x30">40 × 30 mm</option><option value="50x30">50 × 30 mm</option><option value="42x30">42 × 30 mm (Kabel)</option></select></label>
        <label class="form-group"><span class="form-label">Kopien je Etikett</span><input class="form-input" type="number" id="lp-copies" min="1" max="20" value="1" inputmode="numeric" /></label>
        <label class="form-group"><span class="form-label">Druckstärke</span><select class="form-select" id="lp-density">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<option value="${d}">${d}${d === 4 ? ' (Standard)' : d === 1 ? ' (hell)' : d === 9 ? ' (dunkel)' : ''}</option>`).join('')}</select></label>
        <label class="form-group lp-nc"><span class="form-label">Ausrichtung</span><select class="form-select" id="lp-orient"><option value="auto">Wie Etikett</option><option value="land">Quer</option><option value="port">Hoch</option></select></label>
        <label class="form-group lp-nc"><span class="form-label">Schrift</span><select class="form-select" id="lp-weight"><option value="thin">Dünn</option><option value="normal">Normal</option><option value="bold">Dick</option></select></label>
        <label class="form-group lp-nc"><span class="form-label">QR-Code-Größe</span><select class="form-select" id="lp-qr"><option value="s">Klein</option><option value="l">Groß</option></select></label>
        <label class="check-row lp-text lp-nc"><input type="checkbox" id="lp-invert" /> <span>Schwarzes Etikett: Fläche und Text schwarz, QR-Code weiß hinterlegt (für dunkle Stative und Cases). Druckstärke eher niedriger wählen.</span></label>
        <label class="check-row lp-text lp-nc"><input type="checkbox" id="lp-withtext" /> <span>Text (Name, Nummer, Zusatz) neben bzw. unter den QR-Code drucken</span></label>
      </div>`}
      <div class="lp-status" id="lp-status" role="status" aria-live="polite"></div>
      <div class="modal-footer lp-foot">
        <button type="button" class="btn btn-ghost" id="lp-png">${icon('download')} Als Bild</button>
        ${opts.legacy ? `<button type="button" class="btn btn-ghost" id="lp-legacy">${icon('printer')} Browser-Druck</button>` : ''}
        ${sup.ble ? `<button type="button" class="btn btn-ghost" id="lp-log" title="Hilft bei der Fehlersuche">Protokoll kopieren</button>` : ''}
        <span style="flex:1"></span>
        <button type="button" class="btn btn-secondary" data-close>Schließen</button>
        <button type="button" class="btn btn-primary" id="lp-print" disabled>${icon('printer')} Drucken</button>
      </div>`);
    const modal = m.querySelector('.modal'); modal.style.maxWidth = '560px'; modal.classList.add('lp-modal');
    if (opts.sticky) m.addEventListener('click', e => { if (e.target === m) e.stopImmediatePropagation(); }, true);
    const $ = (s) => m.querySelector(s);
    if (cable) $('#lp-preview').classList.add('lp-cable');
    $('#lp-size').value = cable ? (LS('wawi_cb_size') || '42x30') : (LS('wawi_lp_size') || 'auto');
    $('#lp-density').value = LS('wawi_lp_density') || '4';
    if (!cable) { const o = readOpts(); $('#lp-orient').value = o.orient; $('#lp-withtext').checked = o.text !== 'none'; $('#lp-invert').checked = o.invert; $('#lp-weight').value = o.weight; $('#lp-qr').value = o.qr; }
    let pages = [], abort = null;
    m.querySelectorAll('.lp-cb').forEach(e => { e.style.display = cable ? '' : 'none'; });
    m.querySelectorAll('.lp-nc').forEach(e => { if (cable) e.style.display = 'none'; });
    const cableLabels = () => {
      const pre = ($('#lp-cb-pre').value || '').trim();
      const lens = $('#lp-cb-len').value.split(/[;,\s]+/).map(x => x.trim()).filter(Boolean).map(x => (/m$/i.test(x) ? x : x + ' m').replace('.', ','));
      labels = (lens.length ? lens : ['']).map(l => ({ code: 'cable', title: [pre, l].filter(Boolean).join(' ') || 'Etikett', lines: [pre, l] }));
    };
    if (cable) {
      $('#lp-cb-len').value = cable.lengths || ''; $('#lp-cb-pre').value = LS('wawi_cb_pre') || cable.prefix || 'TechWaWi';
      $('#lp-cb-white').value = LS('wawi_cb_white') || '21'; $('#lp-cb-side').value = LS('wawi_cb_side') || 'left';
      cableLabels();
    }
    const setStatus = (html, kind = '') => { const el = $('#lp-status'); el.className = 'lp-status ' + kind; el.innerHTML = html; };

    const drawPrinter = () => {
      const box = $('#lp-printer');
      if (!sup.ble && !sup.usb) {
        box.innerHTML = `<div class="lp-hint">${icon('info')}<div><b>Direktdruck geht in diesem Browser nicht.</b><br>Öffne TechWaWi in <b>Chrome</b> oder <b>Edge</b> am Mac/PC (Bluetooth oder USB-Kabel) oder in Chrome auf Android. Auf iPhone/iPad geht es mit der App <b>Bluefy</b>. Alternativ „Als Bild“ speichern und in der Katasymbol-App drucken.</div></div>`;
        return;
      }
      if (!st.driver) {
        box.innerHTML = `<div class="lp-conn"><span class="lp-dot off"></span><div class="lp-conn-t"><b>Kein Drucker verbunden</b><span>Drucker einschalten. Er darf nicht gleichzeitig mit der Katasymbol-App verbunden sein.</span></div></div>
          <div class="lp-conn-btns">${sup.ble ? `<button type="button" class="btn btn-primary btn-sm" id="lp-ble">${icon('wifi')} Bluetooth verbinden</button>` : ''}${sup.usb ? `<button type="button" class="btn btn-secondary btn-sm" id="lp-usb">${icon('plug')} Per USB-Kabel</button>` : ''}</div>`;
        const go = (fn, what) => async () => {
          setStatus(`<span class="lp-spin"></span>${what} …`);
          try { await fn(); setStatus(''); } catch (e) { const t = friendly(e); setStatus(t ? esc(t) : '', t ? 'err' : ''); }
          drawPrinter(); await drawPreview();
        };
        if ($('#lp-ble')) $('#lp-ble').onclick = go(connectBle, 'Verbinde per Bluetooth');
        if ($('#lp-usb')) $('#lp-usb').onclick = go(connectUsb, 'Verbinde per USB');
      } else {
        const md = st.media, bat = st.battery;
        box.innerHTML = `<div class="lp-conn"><span class="lp-dot on"></span><div class="lp-conn-t"><b>${esc(st.name)} <span class="muted">· ${st.driver.kind}</span></b>
          <span>${md && md.lengthMm ? `Eingelegt: ${md.lengthMm} × ${md.widthMm} mm${md.labelId ? ' (Nr. ' + md.labelId + ')' : ''}` : 'Etikett nicht erkannt – Größe unten wählen'}${bat != null ? ` · Akku ${'▮'.repeat(bat)}${'▯'.repeat(4 - bat)}` : ''}${st.warn ? ` · <span class="lp-warn">${esc(st.warn)}</span>` : ''}</span></div></div>
          <div class="lp-conn-btns"><button type="button" class="btn btn-ghost btn-sm" id="lp-refresh" title="Etikett neu erkennen">${icon('refresh')}</button><button type="button" class="btn btn-ghost btn-sm" id="lp-disc">Trennen</button></div>`;
        $('#lp-disc').onclick = async () => { await disconnect(); drawPrinter(); drawPreview(); };
        $('#lp-refresh').onclick = async () => { await refresh(); drawPrinter(); drawPreview(); };
      }
      $('#lp-print').disabled = !st.driver || st.busy;
    };
    const drawPreview = async () => {
      if (cable) cableLabels();
      const spec = labelSpec(), o = readOpts();
      const box = $('#lp-preview');
      try {
        pages = [];
        for (const l of labels) pages.push(await renderLabel(l, spec, o));
      } catch (e) { box.innerHTML = `<div class="empty-inline">Vorschau nicht möglich: ${esc(e.message)}</div>`; return; }
      box.innerHTML = '';
      const scale = cable ? (pages.length > 1 ? Math.min(2.2, 215 / pages[0].width, 150 / pages[0].height) : Math.min(3.2, 400 / pages[0].width, 250 / pages[0].height)) : Math.min(2, 220 / pages[0].width, 200 / pages[0].height);
      pages.slice(0, 6).forEach((bm, i) => { const f = document.createElement('figure'); f.className = 'lp-label'; f.appendChild(bitmapCanvas(bm, scale)); const c = document.createElement('figcaption'); c.textContent = labels[i].title; f.appendChild(c); box.appendChild(f); });
      if (pages.length > 6) { const more = document.createElement('div'); more.className = 'lp-more'; more.textContent = '+ ' + (pages.length - 6) + ' weitere'; box.appendChild(more); }
      const cap = document.createElement('div'); cap.className = 'lp-cap'; cap.textContent = `${spec.lengthMm} × ${spec.widthMm} mm · ${pages[0].width} × ${pages[0].height} Punkte (203 dpi)${spec.detected ? ' · vom Drucker erkannt' : ''}`; box.appendChild(cap);
    };
    render = () => { if (document.body.contains(m)) { drawPrinter(); drawPreview(); } };

    if (cable) {
      loadTxt();
      const saveTxt = () => LS('wawi_cb_txt', JSON.stringify(txt));
      $('#lp-cb-len').oninput = () => drawPreview();
      $('#lp-cb-pre').oninput = () => { LS('wawi_cb_pre', $('#lp-cb-pre').value); drawPreview(); };
      $('#lp-cb-white').oninput = () => { LS('wawi_cb_white', $('#lp-cb-white').value); drawPreview(); };
      $('#lp-cb-side').onchange = () => { LS('wawi_cb_side', $('#lp-cb-side').value); drawPreview(); };
      const paintLogo = () => {
        $('#lp-logo-prev').innerHTML = logo ? `<img src="${logo.img.src}" alt="" style="transform:rotate(${logo.rot}deg)">` : '<span class="cb-mut" style="font-size:11px">kein</span>';
        ['lp-logo-rot', 'lp-logo-del', 'lp-logo-minus', 'lp-logo-plus'].forEach(id => { $('#' + id).disabled = !logo; });
      };
      paintLogo();
      const savePos = async () => { if (!logo) return; try { await api.put('/api/cables/logo', { pos: logo.pos }); } catch (err) { showToast(err.message, 'error'); } };
      $('#lp-logo-up').onclick = () => $('#lp-logo-file').click();
      $('#lp-logo-file').onchange = async (e) => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        try {
          const img = await loadImg(URL.createObjectURL(f));
          const k = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight));
          const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
          const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
          const data = cv.toDataURL('image/png');
          await api.put('/api/cables/logo', { data });
          logo = { rot: 0, pos: { ...LOGO_POS0 }, img: await loadImg(data) }; paintLogo(); drawPreview();
        } catch (err) { showToast(err.message, 'error'); }
      };
      $('#lp-logo-rot').onclick = async () => {
        if (!logo) return; const rot = (logo.rot + 90) % 360;
        try { await api.put('/api/cables/logo', { rot }); logo.rot = rot; paintLogo(); drawPreview(); } catch (err) { showToast(err.message, 'error'); }
      };
      $('#lp-logo-del').onclick = async () => {
        try { await api.del('/api/cables/logo'); logo = null; paintLogo(); drawPreview(); } catch (err) { showToast(err.message, 'error'); }
      };
      const logoSize = async (d) => { if (!logo) return; const P = logo.pos || LOGO_POS0; logo.pos = { ...P, s: Math.round(clampN((P.s || 1) + d, 0.3, 2, 1) * 100) / 100 }; drawPreview(); await savePos(); };
      $('#lp-logo-minus').onclick = () => logoSize(-0.1); $('#lp-logo-plus').onclick = () => logoSize(0.1);
      const textSize = (d) => { txt.s = Math.round(clampN(txt.s + d, 0.4, 1.6, 1) * 100) / 100; saveTxt(); drawPreview(); };
      $('#lp-t-minus').onclick = () => textSize(-0.1); $('#lp-t-plus').onclick = () => textSize(0.1);
      $('#lp-t-rot').onclick = () => { const o = [-90, 0, 90, 180]; txt.rot = o[(o.indexOf(txt.rot) + 1) % 4]; saveTxt(); drawPreview(); };
      $('#lp-lay-reset').onclick = async () => { txt = { ...TXT0 }; saveTxt(); if (logo) logo.pos = { ...LOGO_POS0 }; drawPreview(); await savePos(); };
      // Logo und Text in der Vorschau mit Finger oder Maus verschieben (was unter dem Finger liegt, sonst das nächste)
      const prev = $('#lp-preview'); let drag = null;
      prev.style.touchAction = 'none';
      prev.onpointerdown = (e) => {
        const cv = e.target.closest && e.target.closest('canvas'); if (!cv || !cgeom) return;
        const r = cv.getBoundingClientRect(), k = cv.width / r.width, px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
        const hit = (b, mg) => b && Math.abs(px - b.cx) <= b.w / 2 + mg && Math.abs(py - b.cy) <= b.h / 2 + mg;
        let who = hit(cgeom.text, 10) ? 'text' : hit(cgeom.logo, 6) ? 'logo' : null;
        if (!who) { const d = (b) => b ? Math.hypot(px - b.cx, py - b.cy) : 1e9; who = d(cgeom.text) <= d(cgeom.logo) ? 'text' : 'logo'; }
        if (who === 'logo' && !logo) who = 'text';
        drag = { who, x: e.clientX, y: e.clientY, k, T: { ...txt }, P: { ...(logo && logo.pos || LOGO_POS0) } };
        prev.setPointerCapture(e.pointerId); prev.classList.add('lp-dragging');
      };
      prev.onpointermove = (e) => {
        if (!drag || !cgeom) return;
        const dx = (e.clientX - drag.x) * drag.k, dy = (e.clientY - drag.y) * drag.k;
        if (drag.who === 'text') { txt.x = clampN(drag.T.x + dx / cgeom.PW, -0.5, 0.5, 0); txt.y = clampN(drag.T.y + dy / cgeom.PH, -0.5, 0.5, 0); }
        else logo.pos = { ...logo.pos, x: clampN(drag.P.x + dx / Math.max(1, cgeom.rw / 2 - cgeom.pad), -1, 1, 0), y: clampN(drag.P.y + dy / Math.max(1, cgeom.PH / 2 - cgeom.pad), -1, 1, 0) };
        drawPreview();
      };
      const endDrag = async () => { if (!drag) return; const w = drag.who; drag = null; prev.classList.remove('lp-dragging'); if (w === 'text') saveTxt(); else await savePos(); };
      prev.onpointerup = endDrag; prev.onpointercancel = endDrag;
    }
    $('#lp-size').onchange = () => { LS(cable ? 'wawi_cb_size' : 'wawi_lp_size', $('#lp-size').value); drawPreview(); };
    $('#lp-density').onchange = () => LS('wawi_lp_density', $('#lp-density').value);
    if (!cable) {
      [['orient', 'lp-orient'], ['weight', 'lp-weight'], ['qr', 'lp-qr']].forEach(([k, id]) => { $('#' + id).onchange = () => { LS('wawi_lp_' + k, $('#' + id).value); drawPreview(); }; });
      $('#lp-invert').onchange = () => { LS('wawi_lp_invert', $('#lp-invert').checked ? '1' : '0'); drawPreview(); };
      $('#lp-withtext').onchange = () => { LS('wawi_lp_text', $('#lp-withtext').checked ? 'all' : 'none'); drawPreview(); };
    }
    if ($('#lp-log')) $('#lp-log').onclick = async () => {
      const txt = `TechWaWi Etikettendruck – Protokoll\n${navigator.userAgent}\nVerbindung: ${st.driver ? st.driver.kind : 'keine'}\n\n` + (LOG.join('\n') || '(noch keine Einträge)');
      try { await navigator.clipboard.writeText(txt); setStatus(`${icon('check')} Protokoll kopiert – bitte einfügen und senden.`, 'ok'); }
      catch (e) { const a = document.createElement('a'); a.download = await exportName({ scope: 'labelprinter', art: 'Etikettendruck Protokoll', ext: 'txt' }); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); document.body.appendChild(a); a.click(); a.remove(); setStatus('Protokoll als Datei gespeichert.', 'ok'); }
    };
    if ($('#lp-legacy')) $('#lp-legacy').onclick = () => { close(); opts.legacy(); };
    $('#lp-png').onclick = async () => {
      if (!pages.length) await drawPreview();
      for (let i = 0; i < pages.length; i++) {
        const cv = bitmapCanvas(pages[i]);
        const a = document.createElement('a'); a.download = await exportName({ scope: 'etikett', title: String(labels[i].title || labels[i].code || ''), art: 'Etikett' + (labels[i].nr ? ' ' + String(labels[i].nr).replace(/[^\w.-]+/g, '') : ''), ext: 'png' });
        a.href = cv.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove();
        await sleep(250);
      }
    };
    $('#lp-print').onclick = async () => {
      if (!st.driver) return;
      if (st.busy) { if (abort) abort.abort(); return; }
      const copies = Math.min(20, Math.max(1, parseInt($('#lp-copies').value, 10) || 1)), density = +$('#lp-density').value;
      st.busy = true; abort = new AbortController();
      const btn = $('#lp-print'); btn.disabled = false; btn.innerHTML = 'Abbrechen'; btn.classList.replace('btn-primary', 'btn-secondary');
      try {
        setStatus('<span class="lp-spin"></span>Bereite vor …');
        await loadLzma();
        await refresh(); drawPrinter(); btn.disabled = false;
        await drawPreview();
        const spec = labelSpec();
        await st.driver.print(pages, spec, { density, copies, signal: abort.signal, progress: (t) => setStatus(`<span class="lp-spin"></span>${esc(t)}`) });
        setStatus(`${icon('check')} ${pages.length * copies === 1 ? 'Etikett gedruckt.' : pages.length * copies + ' Etiketten gedruckt.'}`, 'ok');
        if (opts.onPrinted) opts.onPrinted();
      } catch (e) {
        const t = e.code === 'cancelled' ? 'Druck abgebrochen.' : friendly(e);
        setStatus(esc(t || 'Abgebrochen.'), e.code === 'cancelled' ? '' : 'err');
        if (e.code === 'timeout') { await disconnect(); }
      } finally {
        st.busy = false; abort = null;
        btn.innerHTML = `${icon('printer')} Drucken`; btn.classList.replace('btn-secondary', 'btn-primary');
        await refresh().catch(() => {}); drawPrinter();
      }
    };
    drawPrinter();
    await drawPreview();
    if (!st.driver && (sup.ble || sup.usb)) { setStatus('<span class="lp-spin"></span>Suche bekannten Drucker …'); await autoConnect(); setStatus(''); drawPrinter(); if (st.driver) drawPreview(); }
  }

  return { open, renderLabel, labelSpec, _internals: { buildBuffers, btChunks, usbChunks, btFrame, btDataFrames, parseStatus, raster, loadLzma } };
})();
