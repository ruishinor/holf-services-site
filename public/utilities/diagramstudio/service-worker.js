/* Diagramstudio only: never read/delete/intercept another Holf.Services cache or route. */
const CACHE_PREFIX = 'holf-diagramstudio-';
const CACHE_NAME = CACHE_PREFIX + 'v10-unified-editor';
const ASSETS = [
  './', './en/', './app.js', './extensions.js', './editor-enhancements.js', './manifest.webmanifest'
];
const SCOPE_URL = new URL(self.registration.scope);
const ALLOWED = new Set(ASSETS.map(path => new URL(path, SCOPE_URL).pathname));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if(request.method !== 'GET') return;
  const url = new URL(request.url);
  if(url.origin !== self.location.origin || !ALLOWED.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if(request.mode === 'navigate') {
      try { return await fetch(request); }
      catch { return (await cache.match(url.pathname.endsWith('/en/') ? './en/' : './')) || Response.error(); }
    }
    // Network-first for version-sensitive app assets. A release or rollback refreshes
    // cached JS/CSS on the next online access even if the SW script is unchanged.
    try {
      const response = await fetch(request, { cache: 'no-store' });
      if(response.ok && response.type !== 'opaque') await cache.put(request, response.clone());
      return response;
    } catch {
      return (await cache.match(request)) || Response.error();
    }
  })());
});
