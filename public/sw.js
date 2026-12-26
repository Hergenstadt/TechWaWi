// Ohne Netz öffnen (seit 3.411.22): nur Laden, Ladeplan und Live-Tag. Alle anderen Seiten und die Schnittstelle laufen unverändert am Browser vorbei.
// Mit Verbindung kommt die Seite immer frisch vom Server, der Zwischenspeicher springt nur ein, wenn das nicht klappt.
const NAME = 'wawi-off-1', PAGE = /^\/(load|loadplan|live)(\.html)?$/, ASSET = /^\/(js|css|icons|fonts)\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('wawi-off-') && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const pkey = p => '/' + p.replace(/^\/|\.html$/g, '') + '.html', wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('zu langsam')), ms))]);
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'keep') return;
  e.waitUntil(caches.open(NAME).then(async c => {
    const have = await c.keys(); for (const u of e.data.urls.slice(0, 80)) { const x = new URL(u, location.origin); if (x.origin !== location.origin) continue; const page = PAGE.test(x.pathname); if (!page && !ASSET.test(x.pathname) && x.pathname !== '/manifest.webmanifest') continue;
      try { if (!page && await c.match(x.href)) continue; const r = await fetch(page ? pkey(x.pathname) : x.href); if (!r.ok) continue; await c.put(page ? pkey(x.pathname) : x.href, r); if (!page) for (const k of have) { const y = new URL(k.url); if (y.pathname === x.pathname && y.href !== x.href) await c.delete(k); } } catch (er) { /* nächstes Mal */ } }
  }));
});
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET') return; const u = new URL(q.url); if (u.origin !== location.origin) return;
  if (q.mode === 'navigate' && PAGE.test(u.pathname)) { e.respondWith(wait(fetch(q), 6000).catch(async er => (await (await caches.open(NAME)).match(pkey(u.pathname))) || fetch(q))); return; }
  if (ASSET.test(u.pathname)) e.respondWith(fetch(q).catch(async er => { const c = await caches.open(NAME), r = await c.match(q.url) || await c.match(q.url, { ignoreSearch: true }); if (r) return r; throw er; }));
});
