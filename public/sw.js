// Service worker mínimo: deixa o jogo instalável (Android/iOS) e mostra o menu mesmo sem rede.
// Rede primeiro (sempre a versão mais nova); o cache só serve de reserva. Não mexe em /api nem em WebSocket.
const C = 'war-shell-v2';
const MAXC = 120; // limite de entradas: o cache é só reserva offline e não deve crescer sem fim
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
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/ws/') || u.pathname.endsWith('.mp3')) return; // áudio pede em pedaços (206), que o cache não aceita
  e.respondWith(
    fetch(r)
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const cp = res.clone();
          caches.open(C).then((c) =>
            c
              .put(r, cp)
              .then(() => c.keys())
              .then((ks) => ks.length > MAXC && Promise.all(ks.slice(0, ks.length - MAXC).map((k) => c.delete(k)))),
          );
        }
        return res;
      })
      .catch(() => caches.match(r).then((m) => m || (r.mode === 'navigate' ? caches.match('/') : Response.error()))),
  );
});
