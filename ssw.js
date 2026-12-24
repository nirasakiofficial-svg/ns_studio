// NS Studio অফলাইন সাপোর্ট — এই ফাইলটি HTML ফাইলের পাশে রাখুন
const CACHE = 'ns-studio-v1';
const CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys())
    if (k.startsWith('ns-studio-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
  // প্রথমবার খোলা পেজটিও সেভ করে রাখা
  const cache = await caches.open(CACHE);
  for (const c of await self.clients.matchAll({ type: 'window' }))
    await cache.add(c.url.split('#')[0]).catch(() => {});
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin !== location.origin && !CDN.includes(url.hostname)) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const save = res => {
      if (res.ok || res.type === 'opaque') e.waitUntil(cache.put(req, res.clone()).catch(() => {}));
      return res;
    };
    // অ্যাপের পেজ: আগে নেটওয়ার্ক (আপডেট পেতে), না পেলে সেভ করা কপি
    if (req.mode === 'navigate') {
      try { return save(await fetch(req)); }
      catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    }
    // ফন্ট ও অন্যান্য ফাইল: সেভ করা থাকলে সেটাই, পেছনে আপডেট
    const hit = await cache.match(req);
    const net = fetch(req).then(save);
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
