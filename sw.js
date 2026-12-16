// Service Worker：缓存外壳资源，让已安装的 PWA 离线也能打开界面。
// 策略：先网络后缓存（同源 GET），保证更新能第一时间拿到；失败时退回缓存。
const CACHE = 'posecam-shell-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './js/main.js',
  './js/camera.js',
  './js/lineart.js',
  './js/transform.js',
  './js/store.js',
  './js/sampleLibrary.js',
  './samples/manifest.json',
  './samples/pose-01.png',
  './samples/pose-02.png',
  './samples/pose-03.png',
  './samples/pose-04.png',
  './samples/pose-05.png',
  './samples/pose-06.png',
  './samples/pose-07.png',
  './samples/pose-08.png',
  './samples/pose-09.png',
  './samples/pose-10.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
