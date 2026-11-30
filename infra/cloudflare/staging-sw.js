// Staging only. No CacheStorage writes, no cached app/API content, no push.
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
