// Service worker mínimo: deixa o jogo instalável (Android/iOS) e mostra o menu mesmo sem rede.
// Rede primeiro (sempre a versão mais nova); o cache só serve de reserva. Não mexe em /api nem em WebSocket.
const C = 'war-shell-v1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/ws/')) return;
  e.respondWith(
    fetch(r)
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const cp = res.clone();
          caches.open(C).then((c) => c.put(r, cp));
        }
        return res;
      })
      .catch(() => caches.match(r).then((m) => m || (r.mode === 'navigate' ? caches.match('/') : Response.error()))),
  );
});
