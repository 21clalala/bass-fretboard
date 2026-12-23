// 온라인이면 항상 최신 파일, 오프라인이거나 느리면 저장해 둔 파일을 쓴다.
// 네트워크 우선이라 index.html을 고칠 때 이 파일은 건드리지 않아도 된다.
const PREFIX = 'bass-fretboard-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const TIMEOUT = 3000;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  // 같은 주소(github.io)를 쓰는 다른 사이트의 캐시는 지우지 않도록 접두어로 구분
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // 페이지는 어떤 주소(?v=…, index.html)로 열어도 './' 하나로 저장
  const key = req.mode === 'navigate' ? './' : req;
  // no-cache: GitHub Pages의 10분 브라우저 캐시를 건너뛰고 새 버전인지 확인
  const fromNetwork = fetch(req.url, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fromNetwork.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return fromNetwork;
    const slow = new Promise((r) => setTimeout(r, TIMEOUT, saved.clone()));
    return Promise.race([fromNetwork.catch(() => saved), slow]);
  })());
});
