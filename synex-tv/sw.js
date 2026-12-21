const CACHE='synex-tv-v16';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).pathname.includes('/api/'))return;
 const page=event.request.mode==='navigate'||event.request.destination==='document';
 if(page){event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const fresh=await fetch(event.request,{cache:'no-store'});if(fresh.ok)await cache.put('./index.html',fresh.clone());return fresh;}catch{return (await cache.match(event.request))||(await cache.match('./index.html'));}})());return;}
 event.respondWith((async()=>{const cached=await caches.match(event.request);if(cached)return cached;const fresh=await fetch(event.request);if(fresh.ok){const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());}return fresh;})());
});
