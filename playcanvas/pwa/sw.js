// Wards of Millbrook: what makes the installed game open without a network. Written by playcanvas/pwa.mjs, which fills in the
// version and the list of files with their hashes. Everything a version needs is fetched together, checked, and kept together;
// a version is never made of parts of two. A new one waits until the player says so, or until the game is next opened alone.
const VERSION = '__VERSION__', FILES = __FILES__, CACHE = 'wards-of-millbrook-' + VERSION, MINE = /^wards-of-millbrook-/;
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE); try {
    await Promise.all(Object.entries(FILES).map(async ([path, sum]) => {
      const r = await fetch(new Request(path, { cache: 'no-cache' })); if (!r.ok) throw new Error(path + ': HTTP ' + r.status); const body = await r.arrayBuffer();
      if (hex(await crypto.subtle.digest('SHA-256', body)) !== sum) throw new Error(path + ' is not the file this version was made with');
      const h = new Headers(r.headers); h.delete('content-encoding'); h.delete('content-length'); await c.put(new Request(new URL(path, self.registration.scope)), new Response(body, { status: 200, headers: h }));
    })); } catch (err) { await caches.delete(CACHE); throw err; }   // half a version is no version: the old one stays
})()));
// Old versions' files go only once this one is in charge. Saves are not here (they are in the browser's local storage) and are never touched.
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (MINE.test(k) && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'use-now') self.skipWaiting(); else if (e.data === 'version') e.source?.postMessage({ version: VERSION }); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await c.match(new URL('index.html', self.registration.scope)) : null);
    return hit ?? fetch(e.request);
  })());
});
