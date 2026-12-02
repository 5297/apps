// מקבל את התראות העונות ומציג אותן; לחיצה פותחת את דף העונות
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'תזכורת עונות', {
    body: d.body || '', tag: d.tag || 'veset', icon: '../icon-192.png', badge: '../icon-192.png', dir: 'rtl', lang: 'he',
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.includes('/veset/')) return c.focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
