/* LiveCard notifications (Web Push) */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { t: 'LiveCard', b: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.t || 'LiveCard', {
    body: d.b || '', icon: '/studio/lc-push-icon.png', badge: '/studio/lc-push-badge.png', tag: 'lc' + (d.id || ''),
    data: { u: d.u || '/studio/' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var u = new URL((e.notification.data && e.notification.data.u) || '/studio/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if (cs[i].url.indexOf('/studio/') > -1 && 'navigate' in cs[i]) { cs[i].focus(); return cs[i].navigate(u); } }
    return self.clients.openWindow(u);
  }));
});
