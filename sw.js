/* Eskalys : fonctionnement hors connexion. Seuls les fichiers de l'appli sont mis en cache ;
 * les données personnelles et les photos ne passent jamais par ce cache. */
const VERSION = 'escale-v2.21.3';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/fonts.css', 'css/dark.css', 'css/dark-extra.css', 'icons/logo.svg', 'icons/app-icon-192.png', 'js/theme.js', 'js/opening.js', 'js/config.js', 'js/native.js', 'js/world.js', 'js/ref.js', 'js/countries-all.js', 'js/places.js', 'js/conseils.js', 'js/conseils-monde.js', 'js/combo.js', 'js/calendrier.js', 'js/store.js', 'js/ui.js', 'js/conseil-ui.js', 'js/board.js', 'js/scan.js', 'js/missions.js', 'js/monde.js', 'js/prix.js', 'js/conseils-villes.js', 'js/villes-monde.js', 'js/plats.js', 'js/pratique.js', 'js/infos-pays.js', 'js/mot.js', 'js/simu.js', 'js/surprise.js', 'js/comptes.js', 'js/stats.js', 'js/stats-pro.js', 'js/pieces.js', 'js/social.js', 'js/recos.js', 'js/parrain.js', 'js/defis-plus.js', 'js/deco.js', 'js/journal.js', 'js/carnet-plus.js', 'js/modeles.js', 'js/carnet-paper.js', 'js/cartes.js', 'js/dossier3d.js', 'js/stories.js', 'js/messages.js', 'js/shelf.js', 'js/gestes.js', 'js/plus.js', 'js/tour.js', 'js/guide.js', 'js/avis.js', 'js/push.js', 'js/export.js', 'js/pro-limites.js', 'js/groupe.js', 'js/cout.js', 'js/passeport.js', 'js/invite.js', 'js/auth.js', 'vendor/supabase.js', 'vendor/gsap.min.js', 'vendor/d3.min.js', 'vendor/topojson-client.min.js', 'vendor/jszip.min.js', 'manifest.webmanifest', 'icons/icon-192.png', 'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2', 'fonts/inter-latin-700-normal.woff2', 'fonts/playfair-display-latin-500-normal.woff2', 'js/i18n.js', 'js/langue.js', 'en.html', 'manifest-en.webmanifest', 'js-en/theme.js', 'js-en/opening.js', 'js-en/config.js', 'js-en/native.js', 'js-en/world.js', 'js-en/ref.js', 'js-en/countries-all.js', 'js-en/places.js', 'js-en/conseils.js', 'js-en/conseils-monde.js', 'js-en/combo.js', 'js-en/calendrier.js', 'js-en/store.js', 'js-en/ui.js', 'js-en/conseil-ui.js', 'js-en/board.js', 'js-en/scan.js', 'js-en/missions.js', 'js-en/monde.js', 'js-en/prix.js', 'js-en/conseils-villes.js', 'js-en/villes-monde.js', 'js-en/plats.js', 'js-en/pratique.js', 'js-en/infos-pays.js', 'js-en/mot.js', 'js-en/simu.js', 'js-en/surprise.js', 'js-en/comptes.js', 'js-en/stats.js', 'js-en/stats-pro.js', 'js-en/pieces.js', 'js-en/social.js', 'js-en/recos.js', 'js-en/parrain.js', 'js-en/defis-plus.js', 'js-en/deco.js', 'js-en/journal.js', 'js-en/carnet-plus.js', 'js-en/modeles.js', 'js-en/carnet-paper.js', 'js-en/cartes.js', 'js-en/dossier3d.js', 'js-en/stories.js', 'js-en/messages.js', 'js-en/shelf.js', 'js-en/gestes.js', 'js-en/plus.js', 'js-en/tour.js', 'js-en/guide.js', 'js-en/avis.js', 'js-en/push.js', 'js-en/export.js', 'js-en/pro-limites.js', 'js-en/groupe.js', 'js-en/cout.js', 'js-en/passeport.js', 'js-en/invite.js', 'js-en/auth.js', 'js-en/i18n.js', 'js-en/langue.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // API Supabase, photos : jamais en cache
  if (e.request.mode === 'navigate') { const en = /\/en(\.html)?$/.test(u.pathname), app = en || u.pathname === '/' || u.pathname.endsWith('/index.html'); // seules les pages de l'appli remplacent la copie hors connexion
    e.respondWith(fetch(e.request).then(r => { if (app && r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(en ? 'en.html' : 'index.html', c)); } return r; }).catch(() => app ? caches.match(en ? 'en.html' : 'index.html') : caches.match(e.request).then(m => m || caches.match('index.html')))); return; }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok && !u.pathname.startsWith('/legal/')) { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); } return r; })));
});

/* notifications sur le téléphone : le message arrive chiffré, seul ce téléphone peut le lire */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Eskalys', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag, renotify: !!d.tag, data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).origin === self.location.origin);
    if (c) { c.postMessage({ type: 'open', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
