// ═══════════════════════════════════════════════════════════════════════════════
// Kleiner SMTP-Versand ohne Zusatzpaket (seit 3.411.13). Verschlüsselung: tls (Port 465), starttls (587) oder none (nur für ein
// Relay im eigenen Netz, dann ohne Anmeldung). Zertifikate werden geprüft, Zugangsdaten gehen nie unverschlüsselt raus.
// ═══════════════════════════════════════════════════════════════════════════════
const net = require('net'), tls = require('tls'), os = require('os'), crypto = require('crypto');
const b64 = s => Buffer.from(s, 'utf8').toString('base64'), wrap76 = s => s.replace(/.{76}(?=.)/g, '$&\r\n');
const word = s => /^[\x20-\x7e]*$/.test(s) ? s : (Array.from(s).reduce((a, c) => { const l = a[a.length - 1]; if (Buffer.byteLength(l + c) > 42) a.push(c); else a[a.length - 1] = l + c; return a; }, ['']).map(x => `=?UTF-8?B?${b64(x)}?=`).join('\r\n '));
const isMail = a => typeof a === 'string' && a.length < 255 && /^[^\s<>@"(),:;\\[\]\x00-\x1f\x7f-\uffff]+@[^\s<>@"(),:;\\[\]\x00-\x1f\x7f-\uffff]+\.[A-Za-z0-9-]{2,}$/.test(a);

function build({ from, to, subject, text, html }) {
  const clean = s => String(s || '').replace(/[\r\n]+/g, ' '), bd = 'tw' + crypto.randomBytes(12).toString('hex'), dom = from.split('@')[1];
  const part = (t, s) => `--${bd}\r\nContent-Type: ${t}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(b64(s))}\r\n`;
  return [`From: TechWaWi <${from}>`, `To: <${to}>`, `Subject: ${word(clean(subject))}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${crypto.randomUUID()}@${dom}>`,
    'MIME-Version: 1.0', 'Auto-Submitted: auto-generated', `Content-Type: multipart/alternative; boundary="${bd}"`, '', part('text/plain', text) + part('text/html', html) + `--${bd}--`, ''].join('\r\n');
}
const nice = e => ({ ENOTFOUND: 'Der Mailserver wurde nicht gefunden.', EAI_AGAIN: 'Der Mailserver wurde nicht gefunden.', ECONNREFUSED: 'Der Mailserver nimmt an diesem Port keine Verbindung an.', ETIMEDOUT: 'Der Mailserver antwortet nicht.', EHOSTUNREACH: 'Der Mailserver ist nicht erreichbar.' }[e.code]
  || (/certificate|self.signed|altname/i.test(e.message) ? 'Das Zertifikat des Mailservers ist ungültig.' : /wrong version|SSL|EPROTO/i.test(e.message + e.code) ? 'Verschlüsselung und Port passen nicht zusammen.' : e.message));

// Verschickt mehrere Mails über eine Verbindung; liefert je Mail null oder den Fehlertext
async function send(cfg, mails) {
  const host = String(cfg.host || ''), port = parseInt(cfg.port, 10), sec = cfg.security; let sock, buf = '', waiter = null, dead = null;
  const fail = e => { dead = dead || e; if (waiter) { const w = waiter; waiter = null; w.reject(dead); } };
  const lines = [];
  const onData = d => {
    buf += d; if (buf.length > 1e5) return fail(new Error('Unerwartete Antwort vom Mailserver.'));
    let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1); lines.push(l); if (/^\d{3}(?: |$)/.test(l) && waiter) { const w = waiter; waiter = null; w.resolve({ code: +l.slice(0, 3), text: lines.splice(0).join('\n') }); } }
  };
  const hook = s => { s.setEncoding('utf8'); s.setTimeout(20000, () => { fail(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })); s.destroy(); }); s.on('data', onData); s.on('error', fail); s.on('close', () => fail(new Error('Der Mailserver hat die Verbindung beendet.'))); };
  const reply = () => new Promise((resolve, reject) => { if (dead) return reject(dead); waiter = { resolve, reject }; });
  const cmd = async (line, ok, what) => { const p = reply(); sock.write(line + '\r\n'); const r = await p; if (!ok.includes(r.code)) throw Object.assign(new Error(`${what || 'Mailserver meldet'}: ${r.text.replace(/^\d{3}[ -]/gm, '').replace(/\s+/g, ' ').slice(0, 200)}`), { smtp: r.code }); return r; };
  const sni = net.isIP(host) ? {} : { servername: host };
  try {
    sock = sec === 'tls' ? tls.connect({ host, port, ...sni }) : net.connect({ host, port }); hook(sock);
    const hi = await reply(); if (hi.code !== 220) throw new Error('Der Mailserver lehnt die Verbindung ab.');
    const me = '[127.0.0.1]', ehlo = () => cmd('EHLO ' + me, [250]); let caps = (await ehlo()).text;
    if (sec === 'starttls') {
      if (!/STARTTLS/i.test(caps)) throw new Error('Der Mailserver bietet STARTTLS nicht an.');
      await cmd('STARTTLS', [220]); sock.removeAllListeners(); buf = ''; lines.length = 0;
      const raw = sock; raw.on('error', fail); sock = tls.connect({ socket: raw, host, ...sni }); hook(sock); await new Promise((r, j) => { sock.once('secureConnect', r); sock.once('error', j); }); caps = (await ehlo()).text;
    }
    if (cfg.user) {
      if (sec === 'none') throw new Error('Eine Anmeldung ohne Verschlüsselung ist nicht erlaubt.');
      if (/AUTH[ =][^\n]*PLAIN/i.test(caps)) await cmd('AUTH PLAIN ' + b64(`\0${cfg.user}\0${cfg.pass || ''}`), [235], 'Anmeldung am Mailserver fehlgeschlagen');
      else { await cmd('AUTH LOGIN', [334]); await cmd(b64(cfg.user), [334]); await cmd(b64(cfg.pass || ''), [235], 'Anmeldung am Mailserver fehlgeschlagen'); }
    }
    const out = [];
    for (const m of mails) {
      try {
        if (!isMail(m.to)) throw Object.assign(new Error('Ungültige E-Mail-Adresse.'), { smtp: 0 });
        await cmd(`MAIL FROM:<${cfg.from}>`, [250], 'Absender abgelehnt'); await cmd(`RCPT TO:<${m.to}>`, [250, 251], 'Empfänger abgelehnt'); await cmd('DATA', [354]);
        await cmd(build({ ...m, from: cfg.from }).replace(/^\./gm, '..') + '\r\n.', [250], 'Mail abgelehnt'); out.push(null);
      } catch (e) { if (e.smtp === undefined) throw e; out.push(e.message); await cmd('RSET', [250]).catch(() => {}); }
    }
    sock.write('QUIT\r\n'); return out;
  } catch (e) { throw new Error(nice(e)); } finally { if (sock) { sock.removeAllListeners('close'); sock.on('error', () => {}); sock.end(); setTimeout(() => sock.destroy(), 500).unref(); } }
}
module.exports = { send, isMail, build };
