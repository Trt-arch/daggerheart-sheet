const CACHE = 'daggerheart-app-v1';
const BASE = new URL('./', self.location).pathname;
const ENTRY = BASE;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(ENTRY);
    if (!response.ok) throw new Error('Could not cache the app entry page.');
    await cache.put(ENTRY, response.clone());
    const html = await response.text();
    const paths = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((path) => /\.(?:js|css|webmanifest|svg)$/.test(path))
      .map((path) => new URL(path, self.location.origin).href)
      .filter((url) => new URL(url).origin === self.location.origin);
    await Promise.all(paths.map(async (url) => {
      try { const asset = await fetch(url); if (asset.ok) await cache.put(url, asset); }
      catch { /* A later online visit can cache optional assets. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('daggerheart-') && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && url.pathname.startsWith(BASE)) await cache.put(request, response.clone());
      return response;
    } catch {
      const saved = await cache.match(request);
      if (saved) return saved;
      if (request.mode === 'navigate') {
        const entry = await cache.match(ENTRY);
        if (entry) return entry;
      }
      return new Response('This resource is not cached yet.', { status: 503 });
    }
  })());
});