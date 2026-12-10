/* 쇼카드 프린터 서비스워커 — 341번: **network-first**
   새로고침 없이도 항상 최신판이 뜨게 한다. 인터넷이 끊겼을 때만 캐시로 대신한다. */
const CACHE = 'showcard-v12';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './recognizer.js',
  './ocr.js',
  './vendor/jsbarcode.min.js',
  './vendor/zxing.min.js',
  './vendor/html2canvas.min.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS).catch(() => { })).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 네비게이션(주소로 열기)까지 포함해 모든 GET을 네트워크에서 먼저 받는다.
   성공하면 조용히 캐시에 갱신해 두고, 실패했을 때만 캐시로 내려간다. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // CDN(OCR) 등은 그대로 네트워크

  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => { });
      }
      return res;
    }).catch(() => {
      return caches.match(req).then((hit) => {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
