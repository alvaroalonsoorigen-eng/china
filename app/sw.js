/* Service worker de la app: sirve todo desde lo guardado y lo refresca por detrás.
   La descarga completa la hace la página (con progreso) en la caché china27-app-<versión>.
   Lo genera build_app.py; d7eb2e915ed7 cambia con cada montaje. */
var VERSION = 'd7eb2e915ed7', CACHE = 'china27-app-' + VERSION;
var BASICO = ['./', 'index.html', 'app.js?v=' + VERSION, 'app.css?v=' + VERSION, 'viaje.json', 'mapa-ruta.json', 'img/indice.json', 'manifest.webmanifest', 'dm-sans-latin.woff2'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BASICO); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\.mp4$/.test(u.pathname) || /precache\.json$/.test(u.pathname)) return;
  var clave = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(clave, { ignoreSearch: e.request.mode === 'navigate' }).then(function (g) {
      if (g) return g;
      return caches.match(e.request).then(function (otra) {           // de otra versión anterior
        var red = fetch(e.request).then(function (r) {
          if (r && r.ok && r.type === 'basic' && !/-l\.avif$/.test(u.pathname)) c.put(clave, r.clone());
          else if (r && r.ok && /-l\.avif$/.test(u.pathname)) caches.open('china27-grandes').then(function (cg) { cg.put(e.request, r.clone()); });
          return r;
        });
        return otra ? otra : red.catch(function () { return caches.match(e.request, { cacheName: 'china27-grandes' }); });
      });
    });
  }));
});
