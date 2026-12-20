/* Service worker de la guía: la guarda en el móvil para usarla sin conexión.
   Lo genera build.py; a94db5ad3221 es el hash de index.html. */
var CACHE = 'china27-a94db5ad3221';
var BASICO = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'calendario.ics'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BASICO); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('china27-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  /* fuera de la propia web (GitHub, OpenStreetMap) y el vídeo: directo a la red */
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\.mp4$/.test(u.pathname) || u.pathname.indexOf('/app/') >= 0) return;
  var clave = e.request.mode === 'navigate' ? 'index.html' : e.request;
  /* primero lo guardado (abre al instante y sin red); por detrás se refresca */
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(clave, { ignoreSearch: true }).then(function (guardado) {
      var red = fetch(e.request).then(function (r) {
        if (r && r.ok && r.type === 'basic') c.put(clave, r.clone());
        return r;
      }).catch(function () { return guardado; });
      /* la página: primero la red (siempre la última versión), lo guardado si no hay red o tarda más de 4 s */
      if (e.request.mode === 'navigate') return Promise.race([red, new Promise(function (ok) { setTimeout(function () { ok(guardado || red); }, 4000); })]).then(function (r) { return r || guardado; });
      return guardado || red;
    });
  }));
});
