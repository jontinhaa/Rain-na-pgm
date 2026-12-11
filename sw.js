// Service worker: deixa o app abrir offline e checa a chuva em segundo plano (Android).
importScripts('chuva.js');
var VERSAO = 'rain-pgm-v3';
var ARQUIVOS = ['./', 'index.html', 'app.js', 'chuva.js', 'demo.js', 'estilo.css', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSAO && k !== 'rain-estado'; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // a previsão vai direto pra rede
  e.respondWith(fetch(e.request).then(function (r) {
    var copia = r.clone();
    caches.open(VERSAO).then(function (c) { c.put(e.request, copia); });
    return r;
  }).catch(function () { return caches.match(e.request); }));
});

// Guarda qual foi o último aviso, pra não mandar o mesmo duas vezes
function jaAvisou(chave) {
  return caches.open('rain-estado').then(function (c) {
    return c.match('/ultimo-aviso').then(function (r) { return r ? r.text() : ''; });
  }).then(function (t) { return t === chave; });
}
function marcarAviso(chave) {
  return caches.open('rain-estado').then(function (c) { return c.put('/ultimo-aviso', new Response(chave)); });
}

function checarEAvisar() {
  return CHUVA.buscar().then(function (dados) {
    var a = CHUVA.analisar(dados);
    if (!a.alerta) return;
    return jaAvisou(a.chaveAviso).then(function (sim) {
      if (sim) return;
      return self.registration.showNotification('Vai chover em Paragominas 🌧️', {
        body: a.motivo + '. Leva o guarda-chuva!',
        icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'rain-pgm'
      }).then(function () { return marcarAviso(a.chaveAviso); });
    });
  }).catch(function () {});
}

self.addEventListener('periodicsync', function (e) {
  if (e.tag === 'checar-chuva') e.waitUntil(checarEAvisar());
});

self.addEventListener('message', function (e) {
  if (e.data === 'checar') e.waitUntil(checarEAvisar());
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (cs) {
    if (cs.length) return cs[0].focus();
    return self.clients.openWindow('./');
  }));
});
