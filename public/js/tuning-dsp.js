/* Einmessen: Signalverarbeitung (läuft im Browser und in Node).
   Messprinzip: exponentieller Sinus-Sweep (Farina) mit Inversfilter -> Impulsantwort. Daraus Laufzeit, Frequenzgang, Nachhallzeit, Klarheit, STI (aus der Impulsantwort),
   Pegel (rosa Rauschen, kalibriertes Mikrofon), Sub-/Top-Abgleich, Fill-Laufzeit und EQ-Vorschlag (parametrisch, mit Zielkurve und Streuung über mehrere Messorte). */
(function (root) {
  const PI = Math.PI, lg = Math.log10, BANDS = [125, 250, 500, 1000, 2000, 4000, 8000], pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };

  function fft(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = 2 * PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < h; k++) { const a = i + k, b = a + h, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  function conv(a, b) { const n = pow2(a.length + b.length), ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n); ar.set(a); br.set(b); fft(ar, ai); fft(br, bi); for (let i = 0; i < n; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; } fft(ar, ai, true); return ar; }

  // ---------- Sweep und Entfaltung ----------
  function sweep(o) {
    const fs = o.fs, f1 = o.f1 || 20, f2 = o.f2 || Math.min(20000, fs * .45), T = o.T || 6, N = Math.round(T * fs), w1 = 2 * PI * f1, w2 = 2 * PI * f2, L = T / Math.log(w2 / w1), K = T * w1 / Math.log(w2 / w1);
    const x = new Float32Array(N), fi = Math.round(.02 * fs), fo = Math.round(.01 * fs);
    for (let i = 0; i < N; i++) { let v = Math.sin(K * (Math.exp(i / fs / L) - 1)); if (i < fi) v *= .5 - .5 * Math.cos(PI * i / fi); if (i > N - fo) v *= .5 - .5 * Math.cos(PI * (N - i) / fo); x[i] = v; }
    const inv = new Float32Array(N); for (let k = 0; k < N; k++) inv[k] = x[N - 1 - k] * Math.exp(-k / fs / L);
    const c = conv(x, inv); let P = 0; for (let i = N - 20; i < N + 20; i++) P = Math.max(P, Math.abs(c[i]));
    return { fs, f1, f2, T, N, x, inv, P };
  }
  // Aufnahme -> Impulsantwort. Zeit 0 = Start der Aufnahme; pre = Vorlauf (Samples) vor Zeit 0 (Oberwellen liegen dort)
  function deconv(rec, sw, pre) {
    pre = pre != null ? pre : Math.round(.05 * sw.fs); const c = conv(rec, sw.inv), start = sw.N - 1 - pre, n = Math.max(1, rec.length + pre - 1), h = new Float32Array(n);
    for (let i = 0; i < n; i++) h[i] = (c[start + i] || 0) / sw.P; return { h, pre, fs: sw.fs };
  }

  // ---------- Analyse der Impulsantwort ----------
  function peakOf(ir) { const h = ir.h, a = Math.max(0, ir.pre - Math.round(.001 * ir.fs)); let v = 0; for (let i = a; i < h.length; i++) v = Math.max(v, Math.abs(h[i])); let i0 = a; while (i0 < h.length && Math.abs(h[i0]) < .5 * v) i0++; let p = i0, w = Math.round(.001 * ir.fs); for (let i = i0; i < Math.min(h.length, i0 + w); i++) if (Math.abs(h[i]) > Math.abs(h[p])) p = i; return p; }
  const octMask = (f, fc) => { const x = Math.log2(f / fc); return Math.abs(x) >= 1 ? 0 : Math.pow(Math.cos(PI / 2 * x), 2); };
  function bandIR(seg, fs, fc) { const n = pow2(seg.length), re = new Float64Array(n), im = new Float64Array(n); re.set(seg); fft(re, im); for (let k = 0; k < n; k++) { const f = (k <= n / 2 ? k : n - k) * fs / n, w = f > 0 ? Math.sqrt(octMask(f, fc)) : 0; re[k] *= w; im[k] *= w; } fft(re, im, true); return re.subarray(0, seg.length); }
  const LOGF = Array.from({ length: Math.floor(24 * Math.log2(1000)) + 1 }, (_, i) => 20 * Math.pow(2, i / 24));

  function analyse(ir, o) {
    o = o || {}; const fs = ir.fs, h = ir.h, p = peakOf(ir), peak = Math.abs(h[p]), gate = Math.round((o.gate || .25) * fs), out = { t0: (p - ir.pre) / fs * 1000 };
    // Rauschen: letzte 15 % der Aufnahme
    const nTail = Math.max(256, Math.round((h.length - p) * .15)); let ne = 0; for (let i = h.length - nTail; i < h.length; i++) ne += h[i] * h[i]; ne /= nTail; out.snr = 20 * lg(peak / Math.sqrt(ne + 1e-30)); out.noise = ne;
    // Frequenzgang (gefenstert um den Hauptimpuls)
    const s = Math.max(0, p - Math.round(.002 * fs)), n = pow2(Math.max(65536, gate * 2)), re = new Float64Array(n), im = new Float64Array(n), W = Math.min(gate, h.length - s);
    for (let i = 0; i < W; i++) { let w = 1; if (i < .0005 * fs) w = i / (.0005 * fs); if (i > W * .5) w = .5 + .5 * Math.cos(PI * (i - W * .5) / (W * .5)); re[i] = h[s + i] * w; }
    fft(re, im); const df = fs / n, tS = (s - p) / fs, mag = [], ph = [];
    // Phase relativ zum Hauptimpuls (Zeitbezug = Peak); Laufzeit steht in t0
    const bin = f => f / df, g = LOGF.map(f => {
      const half = Math.pow(2, 1 / 12), lo = Math.max(1, Math.floor(bin(f / half))), hi = Math.min(n / 2 - 1, Math.ceil(bin(f * half))); let e = 0, c = 0; for (let k = lo; k <= Math.max(lo, hi); k++) { e += re[k] * re[k] + im[k] * im[k]; c++; }
      const kk = Math.min(n / 2 - 1, Math.round(bin(f))), a = -2 * PI * kk * df * tS; // Segmentstart liegt tS vor dem Peak
      const pr = Math.atan2(im[kk], re[kk]) + a; return [10 * lg(e / c + 1e-30), pr];
    });
    let un = 0, last = null; g.forEach(([m, pr]) => { let q = pr; if (last != null) { let d = q - last; while (d > PI) { q -= 2 * PI; d -= 2 * PI; } while (d < -PI) { q += 2 * PI; d += 2 * PI; } } last = q; mag.push(m); ph.push(q); });
    out.f = LOGF.map(f => Math.round(f * 10) / 10); out.m = mag.map(v => Math.round(v * 10) / 10); out.p = ph.map(v => Math.round(v * 1000) / 1000);
    // Nachhall, Klarheit, STI je Oktavband
    const avail = h.length - p, T = Math.min(avail, Math.round(4 * fs)); out.rt = {}; out.edt = {}; out.c50 = {}; out.c80 = {}; out.d50 = {}; out.mtf = {};
    if (T > .3 * fs && out.snr > 20) BANDS.forEach(fc => {
      const b = bandIR(h.subarray(p, p + T), fs, fc), e = new Float64Array(T); for (let i = 0; i < T; i++) e[i] = b[i] * b[i];
      const nz = (() => { const a = Math.floor(T * .9); let s2 = 0; for (let i = a; i < T; i++) s2 += e[i]; return s2 / (T - a); })();
      // Ende: Energie (10-ms-Mittel) erreicht Rauschen + 5 dB
      const w = Math.max(8, Math.round(.01 * fs)); let end = T - 1, acc = 0; for (let i = 0; i < T; i++) { acc += e[i]; if (i >= w) acc -= e[i - w]; if (i > 2 * w && acc / w < nz * 3.2) { end = i; break; } }
      const et = new Float64Array(end + 1); for (let i = 0; i <= end; i++) et[i] = Math.max(0, e[i] - nz);
      let sm = 0; const sch = new Float64Array(end + 1); for (let i = end; i >= 0; i--) { sm += et[i]; sch[i] = sm; }
      const tot = sch[0] || 1e-30, db = i => 10 * lg(sch[i] / tot + 1e-30), reg = (a, b2) => { let i1 = -1, i2 = -1; for (let i = 0; i <= end; i++) { const d = db(i); if (i1 < 0 && d <= a) i1 = i; if (d <= b2) { i2 = i; break; } } if (i1 < 0 || i2 < 0 || i2 - i1 < 8) return null; let sx = 0, sy = 0, sxx = 0, sxy = 0, c = 0; for (let i = i1; i <= i2; i++) { const x = i / fs, y = db(i); sx += x; sy += y; sxx += x * x; sxy += x * y; c++; } const sl = (c * sxy - sx * sy) / (c * sxx - sx * sx); return sl < 0 ? -60 / sl : null; };
      out.rt[fc] = reg(-5, -25) || reg(-5, -15) || null; out.edt[fc] = reg(0, -10);
      const k50 = Math.round(.05 * fs), k80 = Math.round(.08 * fs); let a50 = 0, a80 = 0, all = 0; for (let i = 0; i < T; i++) { const v = Math.max(0, e[i] - nz); all += v; if (i < k50) a50 += v; if (i < k80) a80 += v; }
      out.c50[fc] = 10 * lg(a50 / Math.max(1e-30, all - a50) + 1e-12); out.c80[fc] = 10 * lg(a80 / Math.max(1e-30, all - a80) + 1e-12); out.d50[fc] = a50 / Math.max(1e-30, all);
      // Modulationsübertragung (STI), 14 Modulationsfrequenzen
      out.mtf[fc] = MODF.map(F => { let cr = 0, ci = 0; for (let i = 0; i < T; i += 2) { const v = Math.max(0, e[i] - nz), ph2 = 2 * PI * F * i / fs; cr += v * Math.cos(ph2); ci += v * Math.sin(ph2); } return Math.hypot(cr, ci) / (all / 2 + 1e-30); });
    });
    out.sti = stiOf(out.mtf, o.snr != null ? o.snr : 25); out.rt1k = out.rt[1000] || out.rt[500] || null;
    return out;
  }
  const MODF = [.63, .8, 1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10, 12.5], ALPHA = [.085, .127, .230, .233, .309, .224, .173], BETA = [.085, .078, .065, .011, .047, .095];
  // STI nach IEC 60268-16 (Näherung ohne Maskierung), snr = Signal zu Störpegel je Band in dB (Annahme für alle Bänder)
  function stiOf(mtf, snr) {
    if (!mtf || !BANDS.every(b => mtf[b])) return null; const mti = BANDS.map(b => { const v = mtf[b].map(m => { const mm = Math.min(.9999, Math.max(1e-4, m / (1 + Math.pow(10, -snr / 10)))), s = Math.max(-15, Math.min(15, 10 * lg(mm / (1 - mm)))); return (s + 15) / 30; }); return v.reduce((a, c) => a + c, 0) / v.length; });
    let s = 0; mti.forEach((m, i) => s += ALPHA[i] * m); for (let i = 0; i < 6; i++) s -= BETA[i] * Math.sqrt(mti[i] * mti[i + 1]); return Math.max(0, Math.min(1, s));
  }
  const stiText = v => v == null ? '–' : v >= .75 ? 'ausgezeichnet' : v >= .6 ? 'gut' : v >= .45 ? 'ausreichend' : v >= .3 ? 'schwach' : 'schlecht';

  // ---------- Pegel (rosa Rauschen, kalibriertes Mikrofon) ----------
  function pink(n, seed) { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, s = seed || 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 * 2 - 1, o = new Float32Array(n); for (let i = 0; i < n; i++) { const w = rnd(); b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; o[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; } return o; }
  const aW = f => { const f2 = f * f, a = 12194 * 12194 * f2 * f2 / ((f2 + 20.6 * 20.6) * Math.sqrt((f2 + 107.7 * 107.7) * (f2 + 737.9 * 737.9)) * (f2 + 12194 * 12194)); return 20 * lg(a) + 2.0; };
  // Welch-Spektrum: Oktavbandpegel (dB re Vollaussteuerung) und A-bewerteter Gesamtpegel
  function levels(x, fs, offset) {
    const N = 16384, win = new Float64Array(N); let sw = 0; for (let i = 0; i < N; i++) { win[i] = .5 - .5 * Math.cos(2 * PI * i / N); sw += win[i] * win[i]; }
    const acc = new Float64Array(N / 2); let cnt = 0; for (let s = 0; s + N <= x.length; s += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[s + i] * win[i]; fft(re, im); for (let k = 1; k < N / 2; k++) acc[k] += 2 * (re[k] * re[k] + im[k] * im[k]) / (fs * sw); cnt++; }
    if (!cnt) return null; const df = fs / N, out = { band: {}, a: 0 }; let ta = 0; [63, ...BANDS, 16000].forEach(fc => { let e = 0; for (let k = 1; k < N / 2; k++) { const f = k * df; if (f >= fc / Math.SQRT2 && f < fc * Math.SQRT2) e += acc[k] / cnt * df; } out.band[fc] = 10 * lg(e + 1e-30) + (offset || 0); });
    for (let k = 1; k < N / 2; k++) { const f = k * df; if (f >= 20 && f <= 20000) ta += acc[k] / cnt * df * Math.pow(10, aW(f) / 10); } out.a = 10 * lg(ta + 1e-30) + (offset || 0); out.z = 10 * lg(Object.values(out.band).reduce((a, v) => a + Math.pow(10, (v - (offset || 0)) / 10), 0) + 1e-30) + (offset || 0); return out;
  }

  // ---------- Filter, Zielkurve, EQ-Vorschlag ----------
  function peqMag(b, f, fs) {
    fs = fs || 48000; const A = Math.pow(10, b.g / 40), w0 = 2 * PI * b.f / fs, al = Math.sin(w0) / (2 * b.q), c = Math.cos(w0), w = 2 * PI * f / fs;
    const num = [1 + al * A, -2 * c, 1 - al * A], den = [1 + al / A, -2 * c, 1 - al / A], ev = a => { const re = a[0] + a[1] * Math.cos(w) + a[2] * Math.cos(2 * w), im = -(a[1] * Math.sin(w) + a[2] * Math.sin(2 * w)); return re * re + im * im; };
    return 10 * lg(ev(num) / ev(den));
  }
  const eqGain = (eq, f) => (eq || []).reduce((a, b) => a + peqMag(b, f), 0);
  // Zielkurve (dB, relativ) für die Verwendung: speech | music | mixed. lf = Bassanhebung (dB), tilt = Höhenabfall je Oktave ab 2 kHz
  function target(use, o) {
    o = o || {}; const lf = o.lf != null ? o.lf : use === 'music' ? 4 : use === 'speech' ? 0 : 2, tilt = o.tilt != null ? o.tilt : use === 'speech' ? .5 : 1;
    return LOGF.map(f => { let v = lf / (1 + Math.pow(f / 110, 4)); if (f > 2000) v -= tilt * Math.log2(f / 2000); if (use === 'speech') { v -= 10 * lg(1 + Math.pow(110 / f, 4)); v += 1.5 * Math.exp(-Math.pow(Math.log2(f / 3000) / .9, 2)); } return v; });
  }
  const smoothArr = (a, w) => a.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(a.length - 1, i + w); k++) { s += a[k]; c++; } return s / c; });
  // m: gemessene Kurve (dB, LOGF), t: Zielkurve, sd: Streuung über Messorte (dB) – dort wird nicht korrigiert. o: { fLo, fHi, maxBoost, maxCut, maxBands }
  function fitPEQ(m, t, sd, o) {
    o = o || {}; const fLo = o.fLo || 50, fHi = o.fHi || 12000, mb = o.maxBoost != null ? o.maxBoost : 3, mc = o.maxCut != null ? o.maxCut : 12, nb = o.maxBands || 8, lo = LOGF.findIndex(f => f >= fLo), hi = LOGF.findIndex(f => f > fHi), H = hi < 0 ? LOGF.length : hi;
    // Gesamtpegel: Mittelwert 200 Hz bis 4 kHz angleichen
    const rf = o.ref || [200, 4000]; let i1 = LOGF.findIndex(f => f >= rf[0]), i2 = LOGF.findIndex(f => f > rf[1]), sum = 0, c = 0; for (let i = i1; i < i2; i++) { sum += t[i] - m[i]; c++; } const shift = sum / c, cur = m.map(v => v + shift), bands = [], used = [];
    for (let it = 0; it < nb; it++) {
      const err = smoothArr(t.map((v, i) => v - cur[i]), 2); let bi = -1, bv = 0;
      for (let i = lo; i < H; i++) { if (sd && sd[i] > 4.5) continue; if (used.some(u => Math.abs(i - u) < 8)) continue; const cl = LOGF[i] < 100 ? Math.min(mc, 6) : mc, lim = err[i] > 0 ? mb : cl, v = Math.max(-cl, Math.min(lim, err[i])); if (Math.abs(v) > Math.abs(bv)) { bv = v; bi = i; } }
      if (bi < 0 || Math.abs(bv) < 1.2) break; let l = bi, r = bi; while (l > lo && Math.abs(err[l]) > Math.abs(err[bi]) / 2 && err[l] * err[bi] > 0) l--; while (r < H - 1 && Math.abs(err[r]) > Math.abs(err[bi]) / 2 && err[r] * err[bi] > 0) r++;
      const bw = Math.max(.25, (r - l) / 24), q = Math.max(.7, Math.min(8, 1 / (2 * Math.sinh(Math.LN2 / 2 * bw)))), b = { f: Math.round(LOGF[bi]), g: Math.round(bv * 2) / 2, q: Math.round(q * 10) / 10 }; if (!b.g) break; bands.push(b); used.push(bi);
      for (let i = 0; i < cur.length; i++) cur[i] += peqMag(b, LOGF[i]);
    }
    return { shift, bands: bands.sort((a, b) => a.f - b.f), after: cur };
  }
  // Mittelung mehrerer Messorte: Energiemittel je Frequenz und Streuung (dB)
  function spatial(list) {
    const n = LOGF.length, avg = [], sd = []; for (let i = 0; i < n; i++) { const v = list.map(q => q.m[i]); const e = v.reduce((a, x) => a + Math.pow(10, x / 10), 0) / v.length, m = v.reduce((a, x) => a + x, 0) / v.length; avg.push(10 * lg(e)); sd.push(Math.sqrt(v.reduce((a, x) => a + (x - m) * (x - m), 0) / v.length)); }
    return { avg, sd };
  }
  // Sub zu Top: bestes Delay/Polarität für den Übergangsbereich fx. top, sub: { m, p, t0 } auf LOGF
  function alignSub(top, sub, fx) {
    const idx = []; LOGF.forEach((f, i) => { if (f >= fx / 1.6 && f <= fx * 1.6) idx.push(i); }); if (idx.length < 6) return null;
    const H = (q, i) => { const a = Math.pow(10, q.m[i] / 20), th = q.p[i] - 2 * PI * LOGF[i] * q.t0 / 1000; return [a * Math.cos(th), a * Math.sin(th)]; };
    const T = idx.map(i => H(top, i)), S = idx.map(i => H(sub, i)), sc = (d, pol) => { let s = 0; idx.forEach((i, k) => { const th = -2 * PI * LOGF[i] * d / 1000, c = Math.cos(th), si = Math.sin(th), re = T[k][0] + pol * (S[k][0] * c - S[k][1] * si), im = T[k][1] + pol * (S[k][0] * si + S[k][1] * c); s += 10 * lg(re * re + im * im + 1e-30); }); return s / idx.length; };
    let best = { d: 0, pol: 1, v: -1e9 }; for (let d = -20; d <= 20; d += .05) for (const pol of [1, -1]) { const v = sc(d, pol) - .02 * Math.abs(d); if (v > best.v) best = { d, pol, v }; }
    const base = sc(0, 1), mt = idx.reduce((a, i) => a + top.m[i], 0) / idx.length, ms = idx.reduce((a, i) => a + sub.m[i], 0) / idx.length;
    const curve = d => LOGF.map((f, i) => { const a = Math.pow(10, top.m[i] / 20), th = top.p[i] - 2 * PI * f * top.t0 / 1000, a2 = Math.pow(10, sub.m[i] / 20), th2 = sub.p[i] - 2 * PI * f * sub.t0 / 1000 - 2 * PI * f * d.d / 1000, re = a * Math.cos(th) + d.pol * a2 * Math.cos(th2), im = a * Math.sin(th) + d.pol * a2 * Math.sin(th2); return 10 * lg(re * re + im * im + 1e-30); });
    const bd = Math.round(best.d * 20) / 20; return { delay: bd, pol: best.pol, gain: base, after: best.v + .02 * Math.abs(best.d), before: base, trim: mt - ms, curve: curve({ d: bd, pol: best.pol }), fx };
  }
  const alignFill = (main, fill) => ({ delta: Math.round((main.t0 - fill.t0) * 100) / 100 });

  // ---------- Simulation (zum Ausprobieren ohne Hardware und für Tests) ----------
  function simIR(o) {
    const fs = o.fs, n = Math.round((o.len || 2) * fs), re = new Float64Array(pow2(n)), im = new Float64Array(pow2(n)), N = re.length; let s = 987654321; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 * 2 - 1);
    const d = Math.round((o.delay || 20) / 1000 * fs); re[d] = 1; const rt = o.rt || 1.5, dr = o.dr != null ? o.dr : 6, tail = Math.pow(10, -dr / 20) * 0.08;
    for (let i = d + Math.round(.004 * fs); i < n; i++) re[i] += tail * rnd() * 1.7 * Math.exp(-6.91 * (i - d) / fs / rt);
    fft(re, im); for (let k = 0; k < N; k++) { const f = (k <= N / 2 ? k : N - k) * fs / N; let g = 0; (o.peaks || []).forEach(b => g += f > 0 ? peqMag(b, f, fs) : 0); const hp = f > 0 ? 1 / Math.sqrt(1 + Math.pow((o.lowcut || 40) / f, 4)) : 0, lp = 1 / Math.sqrt(1 + Math.pow(f / (o.highcut || 18000), 6)), a = Math.pow(10, g / 20) * hp * lp; re[k] *= a; im[k] *= a; } fft(re, im, true); return Float32Array.from(re.subarray(0, n));
  }
  function simRecord(sw, ir, o) { o = o || {}; const lat = Math.round((o.latency || 30) / 1000 * sw.fs), c = conv(sw.x, ir), out = new Float32Array(Math.round(sw.N + sw.fs * 2.5)); let s = 55555; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 * 2 - 1), nz = Math.pow(10, (o.noise != null ? o.noise : -80) / 20) * (o.gain != null ? 1 : 1), g = o.gain != null ? o.gain : .2; for (let i = 0; i < out.length; i++) out[i] = g * (c[i - lat] || 0) + nz * rnd(); return out; }

  const api = { fft, conv, sweep, deconv, analyse, stiOf, stiText, pink, levels, peqMag, eqGain, target, fitPEQ, spatial, alignSub, alignFill, simIR, simRecord, LOGF, BANDS, aW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TN = api;
})(typeof window !== 'undefined' ? window : globalThis);
