const release='3.3.1';
const prefix='pocket-shelf:'+self.registration.scope+':',version=prefix+release;
const assets=['./','./index.html','./maintenance.js','./reader.js','./pdf.min.mjs','./pdf.worker.min.mjs','./shelf.js','./manifest.webmanifest','./180.png','./192.png','./512.png'];
const urls=assets.map(a=>new URL(a,self.registration.scope).href);
async function fill(){
 const cache=await caches.open(version);
 // Cache.addAll is atomic: a missing file leaves the previous set intact.
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
}
async function inspect(){
 const cache=await caches.open(version),missing=[];
 for(const url of urls){
  const r=await cache.match(url);
  const type=r?.headers.get('content-type')||'';
  if(!r?.ok || (/\.m?js$/.test(url)&&!/javascript|ecmascript/i.test(type)) ||
     (/\.png$/.test(url)&&!type.startsWith('image/')) ||
     (/webmanifest$/.test(url)&&!/json/i.test(type)) ||
     (/\/(index\.html)?$/.test(url)&&!(await r.text()).includes('id="versionNumber">'+release+'<'))){
   missing.push(url.slice(self.registration.scope.length)||'/');
  }
 }
 return {release,total:urls.length,missing};
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 await fill();
 if((await inspect()).missing.length)throw Error('Invalid launcher files');
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{
 if(e.data==='activate')e.waitUntil(self.skipWaiting());
 if(['inspect','repair'].includes(e.data)&&e.ports[0])e.waitUntil((async()=>{
  try{
   if(e.data==='repair'){
    const page=await fetch(urls[1],{cache:'no-store'});
    if(!page.ok||!(await page.text()).includes('id="versionNumber">'+release+'<'))throw Error('Check for updates before repairing.');
    await fill();
   }
   e.ports[0].postMessage(await inspect());
  }catch(err){e.ports[0].postMessage({error:err.message})}
 })());
});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.mode==='navigate')url.search='';
 if(e.request.method==='GET'&&urls.includes(url.href))
  e.respondWith(caches.open(version).then(c=>c.match(url.href)).then(r=>r||fetch(e.request)));
});
