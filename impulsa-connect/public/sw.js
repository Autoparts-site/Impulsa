self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil(self.registration.showNotification(data.title || 'Impulsa Connect', {
    body: data.body || 'Você tem uma novidade do seu estabelecimento.',
    icon: '/icon-192.png', badge: '/icon-192.png', data: { url: data.url || '/' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const match = list.find(c => c.url === target);
    if (match) return match.focus();
    return clients.openWindow(target);
  }));
});
