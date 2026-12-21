// Read only the static pages explicitly downloaded by the reader. Account,
// sign-in, admin, third-party and non-GET requests go directly to the network.
const prefix = 'epbm-book-v1-';
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function cached(path) {
  const names = (await caches.keys()).filter(k => k.startsWith(prefix));
  for (const cacheName of names.reverse()) {
    const hit = await caches.match(path, { cacheName });
    if (hit) return hit;
  }
}

async function read(request, path) {
  try {
    const response = await fetch(request);
    if (response.status < 500) return response;
    return (await cached(path)) || response;
  } catch {
    const hit = await cached(path);
    if (hit) return hit;
    if (request.mode !== 'navigate' || path === '/shelf/') return Response.error();
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Offline · EPBM Library</title>
      <main style="margin:14vh auto;padding:24px;max-width:34em;font:18px/1.65 system-ui">
      <h1 style="font:500 32px Georgia">This page needs a connection</h1>
      <p>Reconnect to open this page, or choose a book you saved earlier.</p>
      <a style="color:#1f5f4a" href="/shelf/#offline">Open offline books</a></main></html>`,
      { status: 503, headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (/^\/(api|signin|readers|editor)(\/|$)/.test(path)) return;
  const asset = /^\/_astro\/[\w.-]+\.(css|js)$/.test(path) || path === '/favicon.svg';
  const page = req.mode === 'navigate' && /^\/(?:[a-z0-9-]+\/){0,2}$/.test(path);
  if (page || asset) event.respondWith(read(req, path));
});
