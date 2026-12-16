// Service Worker：缓存外壳资源，让已安装的 PWA 离线也能打开界面。
// 策略：
// - 页面/JS/CSS/JSON 走「网络优先，成功就用最新并更新缓存」，避免部署新版后手机还拿到旧代码；
// - 图片等静态资源走「缓存优先」，二次打开更快。
const VERSION = 'posecam-shell-v3';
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
  './samples/pose-user.png',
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

const NETWORK_FIRST = /\.(html|js|css|json)$|\/$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const networkFirst = NETWORK_FIRST.test(url.pathname);

  if (networkFirst) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match('./index.html'))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
