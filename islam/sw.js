/* Offline shell for موقع مؤمن الإسلامي. Media (mp3/mp4) is never cached. */
var CACHE = 'moemn-islam-v5';
var SHELL = [
  './', 'index.html', 'prayer.html', 'quran.html', 'athkar.html', 'duas.html',
  'names.html', 'tasbih.html', 'downloads.html', 'offline.html',
  'qibla.html', 'ruqya.html', 'hadith.html', 'tafsir.html', 'qisas.html', 'rare.html', 'radio.html',
  'app.css', 'app.js', 'player.js', 'player.css', 'site-data.js',
  'athkar-data.js', 'duas-data.js', 'names-data.js', 'ruqya-data.js', 'hadith-data.js',
  'qisas-data.js', 'rare-data.js',
  'icons/icon-32.png', 'icons/icon-192.png', 'manifest.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;            // mp3quran / everyayah: straight to network
  if (/\.(mp3|mp4)$/i.test(url.pathname)) return;        // never cache audio or video
  if (req.mode === 'navigate' || /\.(html|webmanifest)$/i.test(url.pathname) || url.pathname.endsWith('/')) {
    e.respondWith(fetch(new Request(req, { cache: 'reload' })).then(function (r) {
      var copy = r.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return r;
    }).catch(function () {
      return caches.match(req).then(function (m) { return m || caches.match('offline.html'); });
    }));
    return;
  }
  var isCode = /\.(js|css)$/i.test(url.pathname);
  if (isCode) {
    e.respondWith(fetch(req).then(function (r) {
      var copy = r.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return r;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (m) {
    return m || fetch(req).then(function (r) {
      var copy = r.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return r;
    });
  }));
});
