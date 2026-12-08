// Service worker mínimo para que el sitio se pueda instalar como app (PWA).
// Estrategia «red primero»: siempre se pide la versión fresca; la copia en caché solo se usa sin conexión.
// Solo toca peticiones GET del propio origen: los CSV de Sheets, Drive y Analytics van directos a la red.
const CACHE = 'torneo-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'img/logo-192.png', 'img/logo-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit
        || (req.mode === 'navigate' ? caches.match('index.html') : undefined)
        || Response.error())),
  );
});
