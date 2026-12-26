// Merkt diese Seite für den Fall ohne Netz (seit 3.411.22). Braucht HTTPS, sonst passiert nichts.
window.Offline = {
  can: 'serviceWorker' in navigator && window.isSecureContext,
  keep: async function (more) { if (!this.can) return false; try { await navigator.serviceWorker.register('/sw.js'); const reg = await navigator.serviceWorker.ready, L = [location.pathname, ...performance.getEntriesByType('resource').map(x => x.name).filter(x => x.startsWith(location.origin) && !x.includes('/api/')), ...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x => x.src || x.href), ...(more || [])]; reg.active.postMessage({ type: 'keep', urls: [...new Set(L)] }); return true; } catch (e) { return false; } }
};
