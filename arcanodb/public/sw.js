const C = 'arcanodb-v5', SHELL = ['./', 'index.html', 'app.js', 'tooltip.js', 'data.js', 'i18n.js', 'builder.js', 'pages.js', 'ab.js', 'ab-ui.js', 'style.css', 'icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).pathname.startsWith('/api/')) return; // dati sempre dal server
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
