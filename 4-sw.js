const V = 'pos-v1.0.1';
const FILES = ['./', 'index.html', 'styles.css', 'config.js', 'core.js', 'license.js', 'ui.js', 'pos.js', 'catalog.js', 'reports.js', 'settings.js', 'main.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/Cairo-Regular.ttf', 'fonts/Cairo-Bold.ttf', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  /* الصفحة نفسها: الشبكة الأول عشان أي تحديث يوصل من غير ما المستخدم يمسح الكاش، ولو مفيش نت نرجع للنسخة المحفوظة */
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put('index.html', cp)); } return res; }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); return res; }).catch(() => caches.match('index.html'))));
});
