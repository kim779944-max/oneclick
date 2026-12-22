/* KTS 전자명함 · 매물장 — 오프라인에서도 명함이 열리게 (네트워크 우선, 없으면 캐시) */
var CACHE = 'kts-namecard-20261223a';
var SHELL = ['./', './index.html', '../bizcard/app.css', '../bizcard/app.js', '../bizcard/parse.js', '../bizcard/gongbu.js',
  '../bizcard/premium.js', '../bizcard/terrain.js', '../bizcard/realtx.js', '../bizcard/seal.js', '../bizcard/vendor/qrcode.js',
  '../bizcard/assistant.js', '../bizcard/guest.js', '../bizcard/shorturl.js', '../shared/profile-sync.js', '../shared/parcel-info.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './img/sample_person.jpg', './img/sample_land.jpg', './img/sample_house.jpg', './img/og_card.jpg', './img/bldg.jpg', '../shared/back.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL) }).then(function () { return self.skipWaiting() }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^kts-namecard-/.test(k) && k !== CACHE }).map(function (k) { return caches.delete(k) }));
  }).then(function () { return self.clients.claim() }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u;
  try { u = new URL(req.url) } catch (err) { return }
  if (u.origin !== location.origin) return;      /* 브이월드·공공데이터는 그대로 네트워크로 */
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var cp = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp) });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) {
        return r || caches.match('./index.html');
      });
    })
  );
});
