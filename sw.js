// App updates never write to localStorage or IndexedDB.
const CACHE='dictation-buddy-v0.6.4';
const SHELL=[
  './index.html','./manual.html','./styles.css?v=0.6.4','./app.js?v=0.6.4',
  './core.js?v=0.6.4','./ocr-utils.js','./version-utils.js','./audio-store.js?v=0.6.4',
  './music-engine.js?v=0.6.4','./speech-engine.js?v=0.6.4','./manifest.webmanifest',
  './assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png',
  './assets/audio/Dir_OP.mp3','./assets/audio/Dir_EP.mp3'
];
const shellUrls=new Set(SHELL.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(SHELL.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('message', e=>{
  if(e.data?.type==='SKIP_WAITING')e.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>/^dictation-buddy-v\d+\.\d+\.\d+$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  const url=new URL(req.url);
  if(url.pathname.endsWith('/version.json')||url.pathname.endsWith('/sw.js')){
    event.respondWith(fetch(req,{cache:'no-store'}));return;
  }
  if(req.mode==='navigate'){
    const path=url.pathname.endsWith('/manual.html')?'./manual.html':'./index.html';
    event.respondWith((async()=>{
      try{
        const res=await fetch(req,{cache:'no-store'});
        if(res.ok)return res;
      }catch{}
      return (await (await caches.open(CACHE)).match(path))||Response.error();
    })());
    return;
  }
  if(shellUrls.has(req.url)){
    event.respondWith((async()=> (await (await caches.open(CACHE)).match(req))||fetch(req))());
  }
});
