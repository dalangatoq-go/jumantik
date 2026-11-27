/* Service worker Jumantik Warakas — naikkan VERSION setiap rilis agar cache lama dibuang */
const VERSION="jw-v1.0.0";
const CORE=["/","/index.html","/offline.html","/manifest.webmanifest","/pwa.css","/pwa.js","/config.js",
 "/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/apple-touch-icon.png"];

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("message",e=>{if(e.data&&e.data.type==="SKIP_WAITING")self.skipWaiting()});

self.addEventListener("fetch",e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==location.origin)return;      /* API & pihak ketiga: langsung ke jaringan */
  if(url.pathname.startsWith("/.well-known/")||url.pathname==="/sw.js")return;

  if(req.mode==="navigate"){                                        /* halaman: jaringan dulu, cadangan cache */
    e.respondWith(fetch(req).then(r=>{
      if(r&&r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put("/index.html",cp))}
      return r;
    }).catch(()=>caches.match("/index.html").then(r=>r||caches.match("/offline.html"))));
    return;
  }
  e.respondWith(caches.match(req).then(hit=>{                       /* aset: cache dulu, perbarui di latar */
    const net=fetch(req).then(r=>{
      if(r&&r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put(req,cp))}
      return r;
    }).catch(()=>hit);
    return hit||net;
  }));
});
