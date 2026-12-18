/* Service worker compartilhado. Troque VERSAO quando mudar a lista de arquivos. */
const VERSAO = 'acessos-sw-v2';
const BASE = self.registration.scope;
const SHELL = ['./', 'index.html', 'app.js', 'manifest.webmanifest', '../shared/css/base.css', '../shared/js/core.js', '../shared/js/pub.js', '../shared/js/notas.js', '../shared/js/pwa.js', '../shared/js/popup.js', '../shared/js/stories.js', '../shared/js/convite.js', '../shared/icons/icon-192.png'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSAO).then(c => Promise.all(SHELL.map(u => c.add(new URL(u, BASE).href).catch(() => null)))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  const rede = r.mode === 'navigate' || /\/data\/(versao|catalogo)\.json$/.test(u.pathname);
  if (rede) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(VERSAO).then(ca => ca.put(r, c)); } return res; }).catch(() => caches.match(r, { ignoreSearch: rede && r.mode !== 'navigate' ? false : true }).then(m => m || Promise.reject('offline'))));
    return;
  }
  e.respondWith(caches.open(VERSAO).then(ca => ca.match(r).then(m => {
    const net = fetch(r).then(res => { if (res.ok) ca.put(r, res.clone()); return res; }).catch(() => m);
    return m || net;
  })));
});
