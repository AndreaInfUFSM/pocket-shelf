const prefix='pocket-shelf:'+self.registration.scope+':',version=prefix+'3.1.0';
const assets=["./reader.js","./pdf.min.mjs","./pdf.worker.min.mjs",'./','./index.html','./shelf.js','./manifest.webmanifest','./180.png','./192.png','./512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(a=>new Request(new URL(a,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&assets.some(a=>new URL(a,self.registration.scope).href===e.request.url))
 e.respondWith(caches.open(version).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});
