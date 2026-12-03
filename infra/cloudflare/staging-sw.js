// Staging only. No CacheStorage writes, no cached app/API content.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('adp-shell-'))await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||request.mode!=='navigate'||url.pathname==='/api'||url.pathname.startsWith('/api/'))return;
  event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><h1>Private staging locked</h1><p>Reconnect and reload to verify access.</p>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}}
  )));
});

// Push has no app/API access and never populates the offline cache.
const notificationsPath = '/#notifications';
function notificationURL(path) {
  try {
    const url = new URL(typeof path === 'string' ? path : notificationsPath, self.location.origin);
    if (url.origin === self.location.origin && url.pathname === '/' && !url.search &&
        !url.username && !url.password) return url;
  } catch {}
  return new URL(notificationsPath, self.location.origin);
}
self.addEventListener('push', event => {
  let message;
  try { message = event.data?.json(); } catch {}
  event.waitUntil(self.registration.showNotification(
    typeof message?.title === 'string' && message.title || 'ADP One',
    {
      body: typeof message?.body === 'string' && message.body || 'Open ADP One for details.',
      icon: '/icon-192.png',
      tag: typeof message?.tag === 'string' && message.tag || 'adp-reminder',
      silent: message?.silent === true,
      data: {url: notificationURL(message?.url).href},
    },
  ));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = notificationURL(event.notification.data?.url);
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const client of windows) {
      if (new URL(client.url).origin !== url.origin) continue;
      try {
        const updated = client.url === url.href ? client : await client.navigate(url.href);
        if (updated) return await updated.focus();
      } catch {}
    }
    return self.clients.openWindow(url.href);
  })());
});
